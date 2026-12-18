-- Per-Telegram-player progress for N0MEROK.
alter table public.players
  add column if not exists xp bigint not null default 0,
  add column if not exists level integer not null default 1,
  add column if not exists total_plates bigint not null default 0,
  add column if not exists achievements jsonb not null default '{}'::jsonb;

-- Expand any older rarity check so all seven game rarity levels can be saved.
do $$
declare
  rarity_constraint record;
begin
  for rarity_constraint in
    select conname
    from pg_constraint
    where conrelid = 'public.garage'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%rarity%'
  loop
    execute format('alter table public.garage drop constraint %I', rarity_constraint.conname);
  end loop;
end;
$$;

alter table public.garage
  add constraint garage_rarity_check
  check (rarity in ('common', 'uncommon', 'rare', 'superrare', 'epic', 'legendary', 'mythic'));

-- Keep the existing balances; only new player rows receive this starting balance.
alter table public.players alter column coins set default 100000;

alter table public.garage
  add column if not exists reward bigint not null default 0,
  add column if not exists plate_kind text not null default 'civilian';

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
begin
  select * into current_player
  from public.players
  where id = p_player_id
  for update;

  if not found then
    raise exception 'Player not found';
  end if;

  next_coins := current_player.coins + coalesce(p_coins_delta, 0);
  if next_coins < 0 then
    raise exception 'Insufficient balance';
  end if;

  next_xp := current_player.xp + greatest(coalesce(p_xp_delta, 0), 0);
  next_plates := current_player.total_plates + greatest(coalesce(p_plates_delta, 0), 0);
  next_level := greatest(1, floor(next_xp::numeric / 100)::integer + 1);
  next_achievements := coalesce(current_player.achievements, '{}'::jsonb);

  if next_plates >= 1 then next_achievements := next_achievements || '{"first_roll":true}'::jsonb; end if;
  if next_plates >= 10 then next_achievements := next_achievements || '{"collector_10":true}'::jsonb; end if;
  if next_plates >= 100 then next_achievements := next_achievements || '{"collector_100":true}'::jsonb; end if;
  if next_level >= 5 then next_achievements := next_achievements || '{"level_5":true}'::jsonb; end if;
  if next_coins >= 1000000 then next_achievements := next_achievements || '{"millionaire":true}'::jsonb; end if;
  if p_found_rarities && array['uncommon','rare','superrare','epic','legendary','mythic'] then
    next_achievements := next_achievements || '{"rare_find":true}'::jsonb;
  end if;
  if p_found_rarities && array['epic','legendary','mythic'] then
    next_achievements := next_achievements || '{"epic_find":true}'::jsonb;
  end if;
  if p_found_rarities && array['legendary','mythic'] then
    next_achievements := next_achievements || '{"legendary_find":true}'::jsonb;
  end if;
  if 'mythic' = any(coalesce(p_found_rarities, '{}'::text[])) then
    next_achievements := next_achievements || '{"mythic_find":true}'::jsonb;
  end if;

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
    'achievements', next_achievements
  );
end;
$$;

revoke all on function public.apply_player_progress(bigint, bigint, bigint, bigint, text[]) from public, anon, authenticated;
grant execute on function public.apply_player_progress(bigint, bigint, bigint, bigint, text[]) to service_role;


-- Sell a saved number and credit its owner in one transaction.
create or replace function public.sell_player_plate(
  p_player_id bigint,
  p_plate_id bigint
)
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
  where id = p_plate_id and player_id = p_player_id
  returning reward into plate_reward;

  if not found then
    raise exception 'Saved number not found';
  end if;

  select * into current_player
  from public.players
  where id = p_player_id
  for update;

  if not found then
    raise exception 'Player not found';
  end if;

  next_coins := current_player.coins + greatest(coalesce(plate_reward, 0), 0);
  next_achievements := coalesce(current_player.achievements, '{}'::jsonb);
  if next_coins >= 1000000 then
    next_achievements := next_achievements || '{"millionaire":true}'::jsonb;
  end if;

  update public.players
  set coins = next_coins, achievements = next_achievements
  where id = p_player_id;

  return jsonb_build_object(
    'id', current_player.id,
    'telegram_id', current_player.telegram_id,
    'username', current_player.username,
    'coins', next_coins,
    'xp', current_player.xp,
    'level', current_player.level,
    'total_plates', current_player.total_plates,
    'achievements', next_achievements
  );
end;
$$;

revoke all on function public.sell_player_plate(bigint, bigint) from public, anon, authenticated;
grant execute on function public.sell_player_plate(bigint, bigint) to service_role;
