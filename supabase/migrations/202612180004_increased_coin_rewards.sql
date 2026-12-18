-- One-time coin rewards for newly unlocked achievements and every new level.
create or replace function public.apply_player_progress(
  p_player_id bigint,
  p_coins_delta bigint default 0,
  p_xp_delta bigint default 0,
  p_plates_delta bigint default 0,
  p_found_rarities text[] default '{}'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_player public.players%rowtype;
  next_coins bigint;
  next_xp bigint;
  next_plates bigint;
  next_level integer;
  next_achievements jsonb;
  achievement_rewards jsonb := '{
    "first_roll":10000,
    "collector_10":25000,
    "collector_100":100000,
    "rare_find":15000,
    "epic_find":50000,
    "legendary_find":150000,
    "mythic_find":500000,
    "millionaire":100000,
    "level_5":50000
    ,"garage_10":30000
  }'::jsonb;
  achievement_key text;
  reward_coins bigint := 0;
  level_reward bigint := 0;
begin
  select * into current_player
  from public.players
  where id = p_player_id
  for update;

  if not found then raise exception 'Player not found'; end if;

  next_coins := current_player.coins + coalesce(p_coins_delta, 0);
  if next_coins < 0 then raise exception 'Insufficient balance'; end if;

  next_xp := current_player.xp + greatest(coalesce(p_xp_delta, 0), 0);
  next_plates := current_player.total_plates + greatest(coalesce(p_plates_delta, 0), 0);
  next_level := greatest(1, floor(next_xp::numeric / 100)::integer + 1);
  next_achievements := coalesce(current_player.achievements, '{}'::jsonb);

  if next_plates >= 1 then next_achievements := next_achievements || '{"first_roll":true}'::jsonb; end if;
  if next_plates >= 10 then next_achievements := next_achievements || '{"collector_10":true}'::jsonb; end if;
  if next_plates >= 100 then next_achievements := next_achievements || '{"collector_100":true}'::jsonb; end if;
  if next_level >= 5 then next_achievements := next_achievements || '{"level_5":true}'::jsonb; end if;
  if next_coins >= 1000000 then next_achievements := next_achievements || '{"millionaire":true}'::jsonb; end if;
  if coalesce(p_found_rarities, '{}') && array['uncommon','rare','superrare','epic','legendary','mythic'] then
    next_achievements := next_achievements || '{"rare_find":true}'::jsonb;
  end if;
  if coalesce(p_found_rarities, '{}') && array['epic','legendary','mythic'] then
    next_achievements := next_achievements || '{"epic_find":true}'::jsonb;
  end if;
  if coalesce(p_found_rarities, '{}') && array['legendary','mythic'] then
    next_achievements := next_achievements || '{"legendary_find":true}'::jsonb;
  end if;
  if 'mythic' = any(coalesce(p_found_rarities, '{}'::text[])) then
    next_achievements := next_achievements || '{"mythic_find":true}'::jsonb;
  end if;

  -- Pay only achievements that changed from locked to unlocked in this transaction.
  for achievement_key in select jsonb_object_keys(achievement_rewards)
  loop
    if coalesce((current_player.achievements ->> achievement_key)::boolean, false) = false
       and coalesce((next_achievements ->> achievement_key)::boolean, false) = true then
      reward_coins := reward_coins + (achievement_rewards ->> achievement_key)::bigint;
    end if;
  end loop;

  -- Every level crossed grants 25,000 coins.
  if next_level > current_player.level then
    level_reward := (next_level - current_player.level) * 25000;
  end if;

  next_coins := next_coins + reward_coins + level_reward;

  update public.players
  set coins = next_coins,
      xp = next_xp,
      level = next_level,
      total_plates = next_plates,
      achievements = next_achievements
  where id = p_player_id;

  return jsonb_build_object(
    'id', current_player.id,
    'telegram_id', current_player.telegram_id,
    'username', current_player.username,
    'coins', next_coins,
    'xp', next_xp,
    'level', next_level,
    'total_plates', next_plates,
    'achievements', next_achievements,
    'achievement_reward', reward_coins,
    'level_reward', level_reward
  );
end;
$$;

revoke all on function public.apply_player_progress(bigint, bigint, bigint, bigint, text[]) from public, anon, authenticated;
grant execute on function public.apply_player_progress(bigint, bigint, bigint, bigint, text[]) to service_role;
