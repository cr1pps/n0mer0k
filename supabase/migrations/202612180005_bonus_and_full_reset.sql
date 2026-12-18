-- N0MEROK: daily and four-hour coin rewards. Existing accounts and progress are preserved.
begin;

alter table public.players
  add column if not exists daily_bonus_at timestamptz,
  add column if not exists four_hour_bonus_at timestamptz;

create or replace function public.claim_daily_bonus(p_player_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_player public.players%rowtype;
  reward_amount bigint := 50000;
begin
  select * into current_player from public.players where id = p_player_id for update;
  if not found then raise exception 'Player not found'; end if;
  if current_player.daily_bonus_at is not null
     and current_player.daily_bonus_at > now() - interval '24 hours' then
    return jsonb_build_object('claimed', false, 'reward', 0,
      'next_available_at', current_player.daily_bonus_at + interval '24 hours');
  end if;
  update public.players
    set coins = coins + reward_amount, daily_bonus_at = now()
    where id = p_player_id;
  return jsonb_build_object('claimed', true, 'reward', reward_amount,
    'next_available_at', now() + interval '24 hours');
end;
$$;

create or replace function public.claim_four_hour_bonus(p_player_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_player public.players%rowtype;
  reward_amount bigint := 150000;
begin
  select * into current_player from public.players where id = p_player_id for update;
  if not found then raise exception 'Player not found'; end if;
  if current_player.four_hour_bonus_at is not null
     and current_player.four_hour_bonus_at > now() - interval '4 hours' then
    return jsonb_build_object('claimed', false, 'reward', 0,
      'next_available_at', current_player.four_hour_bonus_at + interval '4 hours');
  end if;
  update public.players
    set coins = coins + reward_amount, four_hour_bonus_at = now()
    where id = p_player_id;
  return jsonb_build_object('claimed', true, 'reward', reward_amount,
    'next_available_at', now() + interval '4 hours');
end;
$$;

revoke all on function public.claim_daily_bonus(bigint) from public, anon, authenticated;
revoke all on function public.claim_four_hour_bonus(bigint) from public, anon, authenticated;
grant execute on function public.claim_daily_bonus(bigint) to service_role;
grant execute on function public.claim_four_hour_bonus(bigint) to service_role;

-- No player or garage data is deleted or reset.

commit;
