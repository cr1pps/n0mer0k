-- Level curve: each new level requires 20 more XP than the preceding level.
create function public.progress_level(p_xp bigint)
returns integer language sql immutable security invoker set search_path='' as $$
 select (floor((sqrt(81+greatest(p_xp,0)::numeric/2.5)-9)/2)+1)::integer
$$;
revoke all on function public.progress_level(bigint) from public,anon,authenticated;
grant execute on function public.progress_level(bigint) to service_role;
-- Convert the old XP units to the new curve, preserving both level and fractional progress.
-- Existing coins, achievements, collections and paid level rewards are untouched.
do $migration$
begin
 if exists(select 1 from public.players where level<>floor(xp::numeric/100)+1 or xp<0) then raise exception 'Unexpected legacy progress'; end if;
 update public.players set xp=10::bigint*(level-1)*(level+8) + floor((xp%100)::numeric*(100::bigint+20::bigint*(level-1))/100)::bigint;
 if exists(select 1 from public.players where level<>public.progress_level(xp)) then raise exception 'Level preservation check failed'; end if;
end; $migration$;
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
  next_level := public.progress_level(next_xp);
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

-- Service-only snapshot. Award each new milestone once while holding the player row lock.
create function public.player_achievement_snapshot(p_player_id bigint)
returns jsonb language plpgsql security invoker set search_path='' as $snapshot$
declare
 p public.players%rowtype;
 counts jsonb;
 row_goal record;
 progress_value bigint;
 complete boolean;
 flags jsonb;
 reward_total bigint:=0;
 result_rows jsonb:='[]'::jsonb;
 g bigint; rare_g bigint; epic_g bigint; mythic_g bigint; k bigint; v bigint;
 c bigint; uc bigint; b bigint; s bigint;
begin
 select * into strict p from public.players where id=p_player_id for update;
 flags:=coalesce(p.achievements,'{}'::jsonb);
 select count(*),count(*) filter(where rarity in ('rare','superrare','epic','legendary','mythic')),count(*) filter(where rarity in ('epic','legendary','mythic')),count(*) filter(where rarity='mythic'),count(distinct plate_kind),count(*) filter(where is_vault)
 into g,rare_g,epic_g,mythic_g,k,v from public.garage where player_id=p.id;
 select count(*),count(distinct car_id) into c,uc from public.player_car_containers where player_id=p.id and opened_at is not null and car_id is not null;
 select count(*) into b from public.market_listings where buyer_id=p.id and status='sold';
 select count(*) into s from public.market_listings where seller_id=p.id and status='sold';
 counts:=jsonb_build_object('spins',p.total_plates,'coins',p.coins,'level',p.level,'garage',g,'rare_garage',rare_g,'epic_garage',epic_g,'mythic_garage',mythic_g,'kinds',k,'vault',v,'cars',c,'unique_cars',uc,'buys',b,'sells',s);
 for row_goal in select * from (values
('first_roll','Генерация','Первый номер','Открой 1 номер','spins',1,10000,'🎲',true),
('collector_10','Генерация','Первые десять','Открой 10 номеров','spins',10,25000,'🔢',true),
('collector_100','Генерация','Фанат номеров','Открой 100 номеров','spins',100,100000,'🎯',true),
('collector_250','Генерация','Охотник','Открой 250 номеров','spins',250,150000,'🎯',false),
('collector_500','Генерация','Полтысячи','Открой 500 номеров','spins',500,250000,'🎰',false),
('collector_1000','Генерация','Тысяча открытий','Открой 1 000 номеров','spins',1000,500000,'🏅',false),
('collector_5000','Генерация','Мастер генерации','Открой 5 000 номеров','spins',5000,1500000,'🏆',false),
('collector_10000','Генерация','Марафонец','Открой 10 000 номеров','spins',10000,3000000,'👑',false),
('rare_find','Находки','Удачная находка','Открой необычный номер или выше','rare_find',1,15000,'💎',true),
('epic_find','Находки','Эпическая удача','Открой эпический номер или выше','epic_find',1,50000,'✨',true),
('legendary_find','Находки','Легенда','Открой легендарный номер или выше','legendary_find',1,150000,'👑',true),
('mythic_find','Находки','Миф','Открой мифический номер','mythic_find',1,500000,'🔥',true),
('rare_garage_5','Находки','Редкая коллекция','Собери 5 номеров редкости rare или выше в гараже','rare_garage',5,100000,'💎',false),
('epic_garage_5','Находки','Эпическая коллекция','Собери 5 эпических номеров или выше в гараже','epic_garage',5,250000,'✨',false),
('mythic_garage_1','Находки','Миф в гараже','Владей мифическим номером','mythic_garage',1,300000,'🔥',false),
('garage_10','Гараж','Своя коллекция','Сохрани 10 номеров в гараже','garage',10,30000,'🚘',true),
('garage_25','Гараж','Большой гараж','Владей 25 номерами','garage',25,75000,'🏠',false),
('garage_50','Гараж','Коллекционер','Владей 50 номерами','garage',50,150000,'🚗',false),
('garage_100','Гараж','Автомузей','Владей 100 номерами','garage',100,400000,'🏛',false),
('garage_kinds_6','Гараж','Разные форматы','Собери 6 типов номеров в гараже','kinds',6,200000,'🔤',false),
('garage_kinds_12','Гараж','Все форматы','Собери все 12 типов номеров','kinds',12,500000,'🏆',false),
('vault_3','Гараж','Под защитой','Храни 3 номера в сейфе','vault',3,50000,'🔒',false),
('cars_1','Автомобили','Первая машина','Владей 1 автомобилем','cars',1,25000,'🚗',false),
('cars_5','Автомобили','Автопарк','Владей 5 автомобилями','cars',5,100000,'🚘',false),
('cars_15','Автомобили','Автоколлекция','Владей 15 автомобилями','cars',15,250000,'🏎',false),
('cars_unique_10','Автомобили','Разнообразие','Владей 10 разными моделями','unique_cars',10,300000,'🏁',false),
('cars_unique_30','Автомобили','Музей машин','Владей 30 разными моделями','unique_cars',30,1000000,'🏛',false),
('millionaire','Капитал','Миллионер','Накопи 1 000 000 ₽','coins',1000000,100000,'💰',true),
('capital_10m','Капитал','Состоятельный игрок','Накопи 10 000 000 ₽','coins',10000000,250000,'💰',false),
('capital_50m','Капитал','Автомагнат','Накопи 50 000 000 ₽','coins',50000000,750000,'💸',false),
('capital_100m','Капитал','Империя','Накопи 100 000 000 ₽','coins',100000000,1500000,'🏦',false),
('market_buy_1','Торговля','Первая покупка','Купи 1 предмет на рынке','buys',1,20000,'🛒',false),
('market_sell_1','Торговля','Первая продажа','Продай 1 предмет на рынке','sells',1,20000,'🤝',false),
('market_sell_10','Торговля','Торговец','Продай 10 предметов на рынке','sells',10,100000,'📈',false),
('market_sell_50','Торговля','Мастер рынка','Продай 50 предметов на рынке','sells',50,400000,'🏪',false),
('level_5','Уровни','Пятый уровень','Достигни 5 уровня','level',5,50000,'🏅',true),
('level_10','Уровни','Уверенный старт','Достигни 10 уровня','level',10,100000,'🥉',false),
('level_25','Уровни','Эксперт','Достигни 25 уровня','level',25,250000,'🥈',false),
('level_50','Уровни','Автомагнат','Достигни 50 уровня','level',50,500000,'🥇',false),
('level_100','Уровни','Легендарный игрок','Достигни 100 уровня','level',100,1000000,'👑',false),
('level_250','Уровни','Элита','Достигни 250 уровня','level',250,2000000,'💎',false),
('level_500','Уровни','Абсолютный мастер','Достигни 500 уровня','level',500,4000000,'🏆',false)
 ) as t(id,category,title,description,metric,target,reward,icon,legacy)
 loop
  progress_value:=coalesce((counts->>row_goal.metric)::bigint,case when coalesce((flags->>row_goal.metric)::boolean,false) then 1 else 0 end);
  complete:=coalesce((flags->>row_goal.id)::boolean,false);
  if not complete and progress_value>=row_goal.target and not row_goal.legacy then
    flags:=flags||jsonb_build_object(row_goal.id,true);
    reward_total:=reward_total+row_goal.reward;
    complete:=true;
  end if;
  result_rows:=result_rows||jsonb_build_array(jsonb_build_object('id',row_goal.id,'category',row_goal.category,'title',row_goal.title,'description',row_goal.description,'target',row_goal.target,'progress',case when complete then row_goal.target else least(progress_value,row_goal.target) end,'reward',row_goal.reward,'icon',row_goal.icon,'unlocked',complete));
 end loop;
 if reward_total>0 then
  update public.players set coins=coins+reward_total,achievements=flags where id=p.id returning * into p;
 end if;
 return jsonb_build_object('items',result_rows,'reward',reward_total,'player',jsonb_build_object('coins',p.coins,'xp',p.xp,'level',p.level,'achievements',p.achievements));
end; $snapshot$;
revoke all on function public.player_achievement_snapshot(bigint) from public,anon,authenticated;
grant execute on function public.player_achievement_snapshot(bigint) to service_role;
