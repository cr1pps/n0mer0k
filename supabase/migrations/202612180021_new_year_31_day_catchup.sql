-- Extend New Year rewards to 31 claimable day-slots and allow catch-up claims.
-- Existing player data and already claimed days are preserved.
alter table public.player_new_year_daily_progress
  add column if not exists thirty_one_day_reward_claimed boolean not null default false;

create or replace function public.get_new_year_daily_status(p_player_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  today_utc date := (now() at time zone 'UTC')::date;
  event_start date := date '2026-12-18';
  event_end date := date '2027-01-17';
  progress_row public.player_new_year_daily_progress%rowtype;
  claimed_today boolean := false;
  claimed_days jsonb;
  claimed_day_count integer := 0;
  day_index integer;
begin
  select * into progress_row from public.player_new_year_daily_progress where player_id = p_player_id;
  select exists (select 1 from public.player_new_year_daily_claims where player_id = p_player_id and event_day = today_utc) into claimed_today;
  select coalesce(jsonb_agg(to_char(event_day, 'YYYY-MM-DD') order by event_day), '[]'::jsonb), count(*)
    into claimed_days, claimed_day_count
    from public.player_new_year_daily_claims
    where player_id = p_player_id and event_day between event_start and event_end;
  day_index := case when today_utc between event_start and event_end then (today_utc - event_start) + 1 else 0 end;
  return jsonb_build_object(
    'current_day', to_char(today_utc, 'YYYY-MM-DD'),
    'day_index', day_index,
    'event_active', today_utc between event_start and event_end,
    'streak', coalesce(progress_row.streak, 0),
    'mini_event_streak', coalesce(progress_row.mini_event_streak, 0),
    'claimed_today', claimed_today,
    'claimed_days', coalesce(claimed_days, '[]'::jsonb),
    'claimed_day_count', claimed_day_count,
    'streak_reward_claimed', coalesce(progress_row.streak_reward_claimed, false),
    'twelve_day_reward_claimed', coalesce(progress_row.twelve_day_reward_claimed, false),
    'thirty_one_day_reward_claimed', coalesce(progress_row.thirty_one_day_reward_claimed, false)
  );
end;
$$;

revoke all on function public.get_new_year_daily_status(bigint) from public, anon, authenticated;
grant execute on function public.get_new_year_daily_status(bigint) to service_role;

-- The two-argument function accepts a requested calendar slot. It only permits
-- slots from the event start through today, so future rewards cannot be claimed.
create or replace function public.claim_new_year_daily_reward(p_player_id bigint, p_event_day date)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  today_utc date := (now() at time zone 'UTC')::date;
  event_start date := date '2026-12-18';
  event_end date := date '2027-01-17';
  claim_day date := coalesce(p_event_day, (now() at time zone 'UTC')::date);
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
  give_31_day_plate boolean := false;
  claimed_count integer := 0;
  new_plates jsonb := '[]'::jsonb;
  new_plate_id bigint;
begin
  if claim_day < event_start or claim_day > today_utc or claim_day > event_end then
    raise exception 'Этот подарок пока недоступен';
  end if;
  perform 1 from public.players where id = p_player_id for update;
  if not found then raise exception 'Player not found'; end if;

  insert into public.player_new_year_daily_progress(player_id) values (p_player_id)
  on conflict (player_id) do nothing;
  select * into progress_row from public.player_new_year_daily_progress where player_id = p_player_id for update;
  select * into player_row from public.players where id = p_player_id;

  if exists (select 1 from public.player_new_year_daily_claims where player_id = p_player_id and event_day = claim_day) then
    return jsonb_build_object('claimed', false, 'reward', 0, 'streak', progress_row.streak,
      'mini_event_streak', progress_row.mini_event_streak, 'streak_reward', false, 'twelve_day_reward', false,
      'thirty_one_day_reward', false, 'player', to_jsonb(player_row), 'plates', '[]'::jsonb,
      'status', public.get_new_year_daily_status(p_player_id));
  end if;

  day_index := (claim_day - event_start) + 1;
  event_key := case when day_index <= 14 then 'new_year_2027_advent'
    when day_index <= 26 then 'new_year_2027_12days' else 'new_year_2027_final_days' end;
  base_reward := case when day_index <= 14 then 5000 + day_index * 1000
    when day_index <= 26 then 12000 + (day_index - 14) * 2500
    else 42000 + (day_index - 26) * 5000 end;

  -- Catch-up rewards do not fake a consecutive login. Streak milestones only
  -- advance when claiming today's own slot.
  next_streak := progress_row.streak;
  next_mini_streak := progress_row.mini_event_streak;
  if claim_day = today_utc then
    next_streak := case when progress_row.last_claim_date = today_utc - 1 then progress_row.streak + 1 else 1 end;
    if today_utc between date '2027-01-01' and date '2027-01-12' then
      next_mini_streak := case when progress_row.last_claim_date = today_utc - 1
        and progress_row.last_claim_date >= date '2027-01-01' then progress_row.mini_event_streak + 1 else 1 end;
    elsif today_utc > date '2027-01-12' then
      next_mini_streak := progress_row.mini_event_streak;
    else
      next_mini_streak := 0;
    end if;
    give_streak_plate := not progress_row.streak_reward_claimed and next_streak >= 7;
    give_twelve_day_plate := not progress_row.twelve_day_reward_claimed and next_mini_streak >= 12;
  end if;

  insert into public.player_new_year_daily_claims(player_id, event_id, event_day, reward_coins, streak)
  values (p_player_id, event_key, claim_day, base_reward, next_streak);

  select count(*) into claimed_count from public.player_new_year_daily_claims
    where player_id = p_player_id and event_day between event_start and event_end;
  give_31_day_plate := claimed_count = 31 and not progress_row.thirty_one_day_reward_claimed;
  total_reward := base_reward
    + case when give_streak_plate then 25000 else 0 end
    + case when give_twelve_day_plate then 50000 else 0 end
    + case when give_31_day_plate then 100000 else 0 end;

  update public.player_new_year_daily_progress
  set streak = next_streak,
      mini_event_streak = next_mini_streak,
      last_claim_date = case when claim_day = today_utc then today_utc else last_claim_date end,
      streak_reward_claimed = progress_row.streak_reward_claimed or give_streak_plate,
      twelve_day_reward_claimed = progress_row.twelve_day_reward_claimed or give_twelve_day_plate,
      thirty_one_day_reward_claimed = progress_row.thirty_one_day_reward_claimed or give_31_day_plate,
      updated_at = now()
  where player_id = p_player_id;

  if give_streak_plate then
    insert into public.player_seasonal_events(player_id, event_id) values (p_player_id, 'new_year_2027_streak')
    on conflict (player_id, event_id) do nothing;
    insert into public.garage(player_id, plate, rarity, reward, plate_kind, seasonal_event_id)
    values (p_player_id, 'Ё777ЁЁ 77', 'mythic', 0, 'civilian', 'new_year_2027_streak')
    returning id into new_plate_id;
    new_plates := new_plates || jsonb_build_array(jsonb_build_object('id', new_plate_id, 'plate', 'Ё777ЁЁ 77',
      'rarity', 'mythic', 'reward', 0, 'plate_kind', 'civilian', 'seasonal_event_id', 'new_year_2027_streak'));
  end if;
  if give_twelve_day_plate then
    insert into public.player_seasonal_events(player_id, event_id) values (p_player_id, 'new_year_2027_12days')
    on conflict (player_id, event_id) do nothing;
    insert into public.garage(player_id, plate, rarity, reward, plate_kind, seasonal_event_id)
    values (p_player_id, 'Ё001ЁЁ 77', 'mythic', 0, 'civilian', 'new_year_2027_12days')
    returning id into new_plate_id;
    new_plates := new_plates || jsonb_build_array(jsonb_build_object('id', new_plate_id, 'plate', 'Ё001ЁЁ 77',
      'rarity', 'mythic', 'reward', 0, 'plate_kind', 'civilian', 'seasonal_event_id', 'new_year_2027_12days'));
  end if;
  if give_31_day_plate then
    insert into public.player_seasonal_events(player_id, event_id) values (p_player_id, 'new_year_2027_31days')
    on conflict (player_id, event_id) do nothing;
    insert into public.garage(player_id, plate, rarity, reward, plate_kind, seasonal_event_id)
    values (p_player_id, 'Ё2027ЁЁ 77', 'mythic', 0, 'civilian', 'new_year_2027_31days')
    returning id into new_plate_id;
    new_plates := new_plates || jsonb_build_array(jsonb_build_object('id', new_plate_id, 'plate', 'Ё2027ЁЁ 77',
      'rarity', 'mythic', 'reward', 0, 'plate_kind', 'civilian', 'seasonal_event_id', 'new_year_2027_31days'));
  end if;

  update public.players set coins = coins + total_reward where id = p_player_id returning * into player_row;
  return jsonb_build_object('claimed', true, 'reward', total_reward, 'streak', next_streak,
    'mini_event_streak', next_mini_streak, 'streak_reward', give_streak_plate,
    'twelve_day_reward', give_twelve_day_plate, 'thirty_one_day_reward', give_31_day_plate,
    'player', to_jsonb(player_row), 'plates', new_plates, 'status', public.get_new_year_daily_status(p_player_id));
end;
$$;

revoke all on function public.claim_new_year_daily_reward(bigint, date) from public, anon, authenticated;
grant execute on function public.claim_new_year_daily_reward(bigint, date) to service_role;

-- Preserve the existing one-argument Edge Function call for clients that have not
-- yet been updated, while routing it through the new server-side implementation.
create or replace function public.claim_new_year_daily_reward(p_player_id bigint)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select public.claim_new_year_daily_reward(p_player_id, (now() at time zone 'UTC')::date);
$$;

revoke all on function public.claim_new_year_daily_reward(bigint) from public, anon, authenticated;
grant execute on function public.claim_new_year_daily_reward(bigint) to service_role;
