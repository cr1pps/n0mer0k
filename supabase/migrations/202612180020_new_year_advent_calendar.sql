-- Daily Advent calendar and 12 Days of New Year rewards.
-- This migration preserves all existing players, balances, progress and garage entries.
alter table public.garage
  add column if not exists seasonal_event_id text;

create table if not exists public.player_seasonal_events (
  player_id bigint not null references public.players(id) on delete cascade,
  event_id text not null,
  claimed_at timestamptz not null default now(),
  primary key (player_id, event_id)
);

create table if not exists public.player_new_year_daily_progress (
  player_id bigint primary key references public.players(id) on delete cascade,
  streak integer not null default 0 check (streak >= 0),
  mini_event_streak integer not null default 0 check (mini_event_streak >= 0),
  last_claim_date date,
  streak_reward_claimed boolean not null default false,
  twelve_day_reward_claimed boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.player_new_year_daily_claims (
  player_id bigint not null references public.players(id) on delete cascade,
  event_id text not null,
  event_day date not null,
  reward_coins bigint not null default 0 check (reward_coins >= 0),
  streak integer not null default 0,
  claimed_at timestamptz not null default now(),
  primary key (player_id, event_id, event_day)
);

alter table public.player_seasonal_events enable row level security;
alter table public.player_new_year_daily_progress enable row level security;
alter table public.player_new_year_daily_claims enable row level security;

create or replace function public.get_new_year_daily_status(p_player_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  today_utc date := (now() at time zone 'UTC')::date;
  event_start date := date '2026-12-18';
  event_end date := date '2027-01-12';
  progress_row public.player_new_year_daily_progress%rowtype;
  claimed_today boolean := false;
  claimed_days jsonb;
  day_index integer;
begin
  select * into progress_row
  from public.player_new_year_daily_progress
  where player_id = p_player_id;

  select exists (
    select 1 from public.player_new_year_daily_claims
    where player_id = p_player_id and event_day = today_utc
  ) into claimed_today;

  select coalesce(
    jsonb_agg(to_char(event_day, 'YYYY-MM-DD') order by event_day),
    '[]'::jsonb
  )
  into claimed_days
  from public.player_new_year_daily_claims
  where player_id = p_player_id
    and event_day between event_start and event_end;

  day_index := case
    when today_utc between event_start and event_end then (today_utc - event_start) + 1
    else 0
  end;

  return jsonb_build_object(
    'current_day', to_char(today_utc, 'YYYY-MM-DD'),
    'day_index', day_index,
    'event_active', today_utc between event_start and event_end,
    'streak', coalesce(progress_row.streak, 0),
    'mini_event_streak', coalesce(progress_row.mini_event_streak, 0),
    'claimed_today', claimed_today,
    'claimed_days', coalesce(claimed_days, '[]'::jsonb),
    'streak_reward_claimed', coalesce(progress_row.streak_reward_claimed, false),
    'twelve_day_reward_claimed', coalesce(progress_row.twelve_day_reward_claimed, false)
  );
end;
$$;

revoke all on function public.get_new_year_daily_status(bigint) from public, anon, authenticated;
grant execute on function public.get_new_year_daily_status(bigint) to service_role;

create or replace function public.claim_new_year_daily_reward(p_player_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  today_utc date := (now() at time zone 'UTC')::date;
  event_start date := date '2026-12-18';
  event_end date := date '2027-01-12';
  day_index integer;
  event_key text;
  progress_row public.player_new_year_daily_progress%rowtype;
  player_row public.players%rowtype;
  next_streak integer;
  next_mini_streak integer;
  base_reward bigint;
  total_reward bigint;
  give_streak_plate boolean := false;
  give_twelve_day_plate boolean := false;
  new_plates jsonb := '[]'::jsonb;
  new_plate_id bigint;
begin
  if today_utc < event_start or today_utc > event_end then
    raise exception 'Новогодние ежедневные подарки сейчас недоступны';
  end if;

  -- Serialize all claims for this player before checking or updating the daily state.
  perform 1 from public.players where id = p_player_id for update;
  if not found then raise exception 'Player not found'; end if;

  insert into public.player_new_year_daily_progress(player_id)
  values (p_player_id)
  on conflict (player_id) do nothing;

  select * into progress_row
  from public.player_new_year_daily_progress
  where player_id = p_player_id
  for update;

  select * into player_row from public.players where id = p_player_id;

  if exists (
    select 1 from public.player_new_year_daily_claims
    where player_id = p_player_id and event_day = today_utc
  ) then
    return jsonb_build_object(
      'claimed', false,
      'reward', 0,
      'streak', progress_row.streak,
      'mini_event_streak', progress_row.mini_event_streak,
      'streak_reward', false,
      'twelve_day_reward', false,
      'player', to_jsonb(player_row),
      'plates', '[]'::jsonb,
      'status', public.get_new_year_daily_status(p_player_id)
    );
  end if;

  day_index := (today_utc - event_start) + 1;
  event_key := case when day_index <= 14
    then 'new_year_2027_advent'
    else 'new_year_2027_12days'
  end;

  next_streak := case
    when progress_row.last_claim_date = today_utc - 1 then progress_row.streak + 1
    else 1
  end;

  if today_utc >= date '2027-01-01' then
    next_mini_streak := case
      when progress_row.last_claim_date = today_utc - 1
        and progress_row.last_claim_date >= date '2027-01-01'
        then progress_row.mini_event_streak + 1
      else 1
    end;
  else
    next_mini_streak := 0;
  end if;

  base_reward := case
    when day_index <= 14 then 5000 + day_index * 1000
    else 12000 + (day_index - 14) * 2500
  end;

  give_streak_plate := not progress_row.streak_reward_claimed and next_streak >= 7;
  give_twelve_day_plate := not progress_row.twelve_day_reward_claimed and next_mini_streak >= 12;
  total_reward := base_reward
    + case when give_streak_plate then 25000 else 0 end
    + case when give_twelve_day_plate then 50000 else 0 end;

  insert into public.player_new_year_daily_claims(player_id, event_id, event_day, reward_coins, streak)
  values (p_player_id, event_key, today_utc, total_reward, next_streak);

  update public.player_new_year_daily_progress
  set streak = next_streak,
      mini_event_streak = next_mini_streak,
      last_claim_date = today_utc,
      streak_reward_claimed = progress_row.streak_reward_claimed or give_streak_plate,
      twelve_day_reward_claimed = progress_row.twelve_day_reward_claimed or give_twelve_day_plate,
      updated_at = now()
  where player_id = p_player_id;

  if give_streak_plate then
    insert into public.player_seasonal_events(player_id, event_id)
    values (p_player_id, 'new_year_2027_streak')
    on conflict (player_id, event_id) do nothing;

    insert into public.garage(player_id, plate, rarity, reward, plate_kind, seasonal_event_id)
    values (p_player_id, 'Ё777ЁЁ 77', 'mythic', 0, 'civilian', 'new_year_2027_streak')
    returning id into new_plate_id;

    new_plates := new_plates || jsonb_build_array(jsonb_build_object(
      'id', new_plate_id, 'plate', 'Ё777ЁЁ 77', 'rarity', 'mythic',
      'reward', 0, 'plate_kind', 'civilian', 'seasonal_event_id', 'new_year_2027_streak'
    ));
  end if;

  if give_twelve_day_plate then
    insert into public.player_seasonal_events(player_id, event_id)
    values (p_player_id, 'new_year_2027_12days')
    on conflict (player_id, event_id) do nothing;

    insert into public.garage(player_id, plate, rarity, reward, plate_kind, seasonal_event_id)
    values (p_player_id, 'Ё001ЁЁ 77', 'mythic', 0, 'civilian', 'new_year_2027_12days')
    returning id into new_plate_id;

    new_plates := new_plates || jsonb_build_array(jsonb_build_object(
      'id', new_plate_id, 'plate', 'Ё001ЁЁ 77', 'rarity', 'mythic',
      'reward', 0, 'plate_kind', 'civilian', 'seasonal_event_id', 'new_year_2027_12days'
    ));
  end if;

  update public.players
  set coins = coins + total_reward,
      achievements = case
        when coins + total_reward >= 1000000
          then coalesce(achievements, '{}'::jsonb) || '{"millionaire":true}'::jsonb
        else coalesce(achievements, '{}'::jsonb)
      end
  where id = p_player_id
  returning * into player_row;

  return jsonb_build_object(
    'claimed', true,
    'reward', total_reward,
    'streak', next_streak,
    'mini_event_streak', next_mini_streak,
    'streak_reward', give_streak_plate,
    'twelve_day_reward', give_twelve_day_plate,
    'player', to_jsonb(player_row),
    'plates', new_plates,
    'status', public.get_new_year_daily_status(p_player_id)
  );
end;
$$;

revoke all on function public.claim_new_year_daily_reward(bigint) from public, anon, authenticated;
grant execute on function public.claim_new_year_daily_reward(bigint) to service_role;
