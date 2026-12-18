-- New Year 2027 seasonal collection. Existing players, balances and garage rows are preserved.
alter table public.garage
  add column if not exists seasonal_event_id text;

create table if not exists public.player_seasonal_events (
  player_id bigint not null references public.players(id) on delete cascade,
  event_id text not null,
  claimed_at timestamptz not null default now(),
  primary key (player_id, event_id)
);
alter table public.player_seasonal_events enable row level security;

create or replace function public.claim_new_year_2027_event(p_player_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted_count integer;
  event_plates jsonb;
begin
  if now() < timestamptz '2026-12-18 00:00:00+00'
     or now() >= timestamptz '2027-01-08 00:00:00+00' then
    raise exception 'Новогоднее событие сейчас недоступно';
  end if;

  perform 1 from public.players where id = p_player_id for update;
  if not found then raise exception 'Player not found'; end if;

  insert into public.player_seasonal_events(player_id, event_id)
  values (p_player_id, 'new_year_2027')
  on conflict (player_id, event_id) do nothing;
  get diagnostics inserted_count = row_count;

  if inserted_count = 1 then
    insert into public.garage(player_id, plate, rarity, reward, plate_kind, seasonal_event_id)
    values
      (p_player_id, 'А202АА 77', 'mythic', 0, 'civilian', 'new_year_2027'),
      (p_player_id, 'М777ММ 77', 'mythic', 0, 'civilian', 'new_year_2027'),
      (p_player_id, 'Х001ХХ 77', 'mythic', 0, 'civilian', 'new_year_2027');
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'plate', plate, 'rarity', rarity, 'reward', reward,
    'plate_kind', plate_kind, 'created_at', created_at,
    'seasonal_event_id', seasonal_event_id
  ) order by plate), '[]'::jsonb)
  into event_plates
  from public.garage
  where player_id = p_player_id and seasonal_event_id = 'new_year_2027';

  return jsonb_build_object('claimed', inserted_count = 1, 'event_id', 'new_year_2027', 'plates', event_plates);
end;
$$;
revoke all on function public.claim_new_year_2027_event(bigint) from public, anon, authenticated;
grant execute on function public.claim_new_year_2027_event(bigint) to service_role;

-- Seasonal collectibles are permanent: never allow them to be sold through the RPC.
create or replace function public.sell_player_plate(p_player_id bigint, p_plate_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  plate_reward bigint;
  current_player public.players%rowtype;
  next_coins bigint;
  next_achievements jsonb;
begin
  delete from public.garage
  where id = p_plate_id and player_id = p_player_id and seasonal_event_id is null
  returning reward into plate_reward;

  if not found then
    if exists (select 1 from public.garage where id = p_plate_id and player_id = p_player_id and seasonal_event_id is not null) then
      raise exception 'Seasonal collectibles cannot be sold';
    end if;
    raise exception 'Saved number not found';
  end if;

  select * into current_player from public.players where id = p_player_id for update;
  if not found then raise exception 'Player not found'; end if;

  next_coins := current_player.coins + greatest(coalesce(plate_reward, 0), 0);
  next_achievements := coalesce(current_player.achievements, '{}'::jsonb);
  if next_coins >= 1000000 then next_achievements := next_achievements || '{"millionaire":true}'::jsonb; end if;

  update public.players set coins = next_coins, achievements = next_achievements where id = p_player_id;
  return jsonb_build_object(
    'id', current_player.id, 'telegram_id', current_player.telegram_id,
    'username', current_player.username, 'coins', next_coins, 'xp', current_player.xp,
    'level', current_player.level, 'total_plates', current_player.total_plates,
    'achievements', next_achievements
  );
end;
$$;
revoke all on function public.sell_player_plate(bigint, bigint) from public, anon, authenticated;
grant execute on function public.sell_player_plate(bigint, bigint) to service_role;
