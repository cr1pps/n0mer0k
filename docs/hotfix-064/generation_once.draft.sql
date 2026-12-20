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
  primary key (player_id, request_id)
);

alter table public.generation_requests enable row level security;
revoke all on table public.generation_requests from public, anon, authenticated;
grant select, insert on table public.generation_requests to service_role;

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
commit;
