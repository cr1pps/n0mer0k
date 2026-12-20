-- DRAFT ONLY. Not an applied migration. Validate in isolated staging first.
-- Requires current public.players, spin_prices, generate_player_plates,
-- generate_daily_theme. Do not execute against production.
begin;

create table public.generation_requests (
  player_id bigint not null references public.players(id) on delete cascade,
  request_id uuid not null,
  parameters jsonb not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  primary key (player_id, request_id)
);

alter table public.generation_requests enable row level security;
revoke all on table public.generation_requests from public, anon, authenticated;
grant select, insert, update (acknowledged_at) on table public.generation_requests to service_role;
create unique index generation_one_unacknowledged_per_player
  on public.generation_requests(player_id) where acknowledged_at is null;
create index generation_history_by_player on public.generation_requests(player_id,created_at desc,request_id desc);

create function public.generate_paid_once(
  p_player_id bigint,
  p_request_id uuid,
  p_count integer,
  p_min_rarity text,
  p_plate_kind text,
  p_region text,
  p_regions text[],
  p_unit_cost bigint,
  p_theme_day date default null
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $fn$
declare
  fingerprint jsonb;
  previous public.generation_requests%rowtype;
  response jsonb;
  expected_cost bigint;
begin
  if p_request_id is null or p_count is null or p_count not between 1 and 10
     or p_min_rarity is null or p_plate_kind is null or p_region is null
     or p_regions is null or cardinality(p_regions) = 0
     or p_unit_cost is null or p_unit_cost <= 0 then
    raise exception using errcode = '22023', message = 'Invalid generation request';
  end if;

  fingerprint := jsonb_build_object(
    'count', p_count, 'rarity', p_min_rarity, 'kind', p_plate_kind,
    'region', p_region, 'regions', to_jsonb(p_regions),
    'unitCost', p_unit_cost, 'themeDay', p_theme_day
  );

  -- Serialize retries and distinct paid rolls for this player. The existing
  -- generator takes the same row lock; PostgreSQL permits re-locking it.
  perform 1 from public.players where id = p_player_id for update;
  if not found then raise exception 'Player not found'; end if;

  select * into previous from public.generation_requests
    where player_id = p_player_id and request_id = p_request_id;
  if found then
    if previous.parameters is distinct from fingerprint then
      raise exception using errcode = '22023', message = 'IDEMPOTENCY_CONFLICT';
    end if;
    return previous.result;
  end if;

  -- A second distinct paid intent must not overtake an unacknowledged result.
  -- Replays are checked first, and the player's lock serializes the check.
  if exists(select 1 from public.generation_requests
    where player_id=p_player_id and acknowledged_at is null) then
    raise exception using errcode='22023', message='PREVIOUS_UNACKNOWLEDGED';
  end if;

  -- Only validate current price/day for a new operation, not a replay.
  expected_cost := (public.spin_prices()->p_min_rarity->>'cost')::bigint;
  if expected_cost is null or p_unit_cost is distinct from expected_cost then
    raise exception using errcode = '22023', message = 'GENERATION_PRICE_CHANGED';
  end if;

  if p_theme_day is null then
    response := public.generate_player_plates(
      p_player_id, p_count, p_min_rarity, p_plate_kind, p_region, p_regions);
  else
    response := public.generate_daily_theme(
      p_player_id, p_count, p_min_rarity, p_region, p_regions, p_theme_day);
  end if;

  -- All effects and the replay record commit or roll back together.
  insert into public.generation_requests(player_id, request_id, parameters, result)
    values (p_player_id, p_request_id, fingerprint, response);
  return response;
end;
$fn$;

revoke all on function public.generate_paid_once(bigint,uuid,integer,text,text,text,text[],bigint,date) from public, anon, authenticated;
grant execute on function public.generate_paid_once(bigint,uuid,integer,text,text,text,text[],bigint,date) to service_role;
-- Read-only recent history: never generate, charge or return historical balance.
create function public.paid_generation_history(p_player_id bigint)
returns jsonb language sql stable security invoker set search_path = ''
as $history$
  select coalesce(jsonb_agg(jsonb_build_object(
    'requestId', h.request_id, 'createdAt', h.created_at,
    'acknowledged', h.acknowledged_at is not null,
    'spent', h.result->'spent', 'plates',
    (select coalesce(jsonb_agg(i.item->>'plate' order by i.ord),'[]'::jsonb)
     from jsonb_array_elements(h.result->'items') with ordinality as i(item,ord))
  ) order by h.created_at desc,h.request_id desc),'[]'::jsonb)
  from (select request_id,created_at,acknowledged_at,result
        from public.generation_requests where player_id=p_player_id
        order by (acknowledged_at is null) desc,created_at desc,request_id desc limit 20) h;
$history$;

create function public.ack_paid_generation(p_player_id bigint,p_request_id uuid)
returns boolean language plpgsql security invoker set search_path = ''
as $ack$
begin
  perform 1 from public.players where id=p_player_id for update;
  if not found then return false; end if;
  update public.generation_requests set acknowledged_at=coalesce(acknowledged_at,now())
    where player_id=p_player_id and request_id=p_request_id;
  return found;
end;
$ack$;

revoke all on function public.paid_generation_history(bigint) from public,anon,authenticated;
revoke all on function public.ack_paid_generation(bigint,uuid) from public,anon,authenticated;
grant execute on function public.paid_generation_history(bigint) to service_role;
grant execute on function public.ack_paid_generation(bigint,uuid) to service_role;
commit;
