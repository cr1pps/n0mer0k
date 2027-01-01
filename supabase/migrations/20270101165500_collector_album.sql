-- Album #1. Only server-generated results and verified inventory qualify.
create table public.album_sets(id smallint primary key, title text not null, reward integer not null, pairs text[] not null);
insert into public.album_sets values
(1,'АМР',50000,array['АМР 77','АМР 97']),
(2,'ЕКХ',120000,array['ЕКХ 77','ЕКХ 97','ЕКХ 99','ЕКХ 177']),
(3,'ССС',85000,array['ССС 77','ССС 97','ССС 99']),
(4,'Москва · 77',150000,array['САС 77','АОО 77','ВОО 77','МОО 77','СОО 77']),
(5,'Золотые тройки',60000,array['ААА 78','ООО 71','ТТТ 10']),
(6,'Маршрут по России',75000,array['РРР 39','АМР 59','ЕКХ 71']);
create table public.album_finds(
 player_id bigint references public.players(id) on delete cascade,
 pair text not null, plate text not null, found_at timestamptz not null default now(),
 primary key(player_id,pair));
create table public.album_awards(
 player_id bigint references public.players(id) on delete cascade,
 prize smallint not null, awarded_at timestamptz not null default now(),
 primary key(player_id,prize));
alter table public.album_sets enable row level security;
revoke all on public.album_sets from public,anon,authenticated;
grant select,insert on public.album_sets to service_role;
alter table public.album_finds enable row level security;
revoke all on public.album_finds from public,anon,authenticated;
grant select,insert on public.album_finds to service_role;
alter table public.album_awards enable row level security;
revoke all on public.album_awards from public,anon,authenticated;
grant select,insert on public.album_awards to service_role;
alter table public.car_reward_pool drop constraint car_reward_pool_pool_version_check, add constraint car_reward_pool_pool_version_check check (
 pool_version in (1,2,3) or (rarity='legendary' 
 and ((pool_version=4 and car_id='aurora_21') or (pool_version=5 and car_id='onyx_gt'))));
alter table public.player_car_containers drop constraint player_car_containers_pool_version_check, add constraint player_car_containers_pool_version_check check (
 pool_version in (1,2,3) or (rarity='legendary' and opened_at is not null
 and ((pool_version=4 and car_id='aurora_21') or (pool_version=5 and car_id='onyx_gt'))));
insert into public.car_reward_pool(pool_version,rarity,car_id,ordinal,weight_bp) values(5,'legendary','onyx_gt',1,10000);

create function public.album_record(uid bigint, value text) returns boolean
language plpgsql set search_path='' as $fn$
declare k text;
begin
 if value is null or value !~ '^[АВЕКМНОРСТУХ][0-9]{3}[АВЕКМНОРСТУХ]{2} [0-9]{2,3}$' then return false; end if;
 k:=left(value,1)||substr(value,5);
 insert into public.album_finds(player_id,pair,plate)
 select uid,k,value where exists(select from public.album_sets where k=any(pairs))
 on conflict do nothing;
 return found;
end $fn$;
revoke all on function public.album_record(bigint,text) from public,anon,authenticated;
grant execute on function public.album_record(bigint,text) to service_role;

CREATE OR REPLACE FUNCTION public.generate_player_plates(p_player_id bigint, p_count integer, p_min_rarity text, p_plate_kind text, p_region text, p_regions text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  rarity_names text[] := array['common','uncommon','rare','superrare','epic','legendary','mythic'];
  rarity_weights numeric[] := array[87,10.6,1.92,0.36,0.113,0.0063,0.0007];
  prices jsonb := public.spin_prices();
  xp_rewards integer[] := array[5,8,15,25,40,75,150];
  rarity_index integer;
  min_index integer;
  total_weight numeric;
  roll numeric;
  running numeric;
  chosen_rarity text;
  chosen_region text;
  letters text[] := array['А','В','Е','К','М','Н','О','Р','С','Т','У','Х'];
  a text; b text; c text;
  d1 integer; d2 integer; d3 integer; n integer;
  repeated_digit integer;
  repeated_letter text;
  pair_index integer;
  digits text;
  plate_text text;
  base_reward bigint;
  multiplier numeric;

  auto_status text;
  unit_cost bigint;
  base_unit_cost bigint;
  total_cost bigint;
  auto_sale bigint := 0;
  earned_xp bigint := 0;
  rarity_list text[] := '{}';
  album_new boolean:=false;
  result_items jsonb := '[]'::jsonb;
  saved_id bigint;
  player_result jsonb;
  garage_count bigint;
  next_coins bigint;
  next_achievements jsonb;
  i integer;
  spin_total bigint := 0;
  candidate_count integer := 1;
  candidate_index integer;
  collectible boolean;
  attempts integer;
  plate_key text;
  premium_draw numeric;
  extra_series text;
  extra_digits text; themed text[];
  theme_pattern text:=coalesce(current_setting('n0merok.daily_pattern',true),'');
  best_reward bigint;
  best_rarity text;
  best_plate_text text;
  best_region text;
  progress_100 integer;
  progress_500 integer;
begin
  if p_count is null or p_count < 1 or p_count > 10 then raise exception 'Invalid generation count'; end if;
  min_index := array_position(rarity_names, p_min_rarity);
  if min_index is null then raise exception 'Invalid minimum rarity'; end if;
  if p_plate_kind is null or p_plate_kind not in ('civilian','taxi','police','military','diplomatic','motorcycle','trailer','transit','scooter','courier','tractor','soviet') then
    raise exception 'Invalid plate type';
  end if;
  if p_region is null or (p_region <> '*' and
      (length(p_region) not in (2,3) or translate(p_region,'0123456789','') <> '')) then
    raise exception 'Invalid region';
  end if;
  if coalesce(array_length(p_regions,1),0) = 0
     or exists (
       select 1 from unnest(p_regions) as regions(region_code)
       where region_code is null
          or length(region_code) not in (2,3)
          or translate(region_code,'0123456789','') <> ''
     ) then
    raise exception 'Invalid selected regions';
  end if;

  base_unit_cost := case when current_setting('n0merok.free_roll',true)='yes' then 0 else (prices->p_min_rarity->>'cost')::bigint end;
  total_cost := 0;

  -- Lock the player row before calculating and charging the final server-side price.
  perform 1 from public.players where id = p_player_id for update;
  if not found then raise exception 'Player not found'; end if;

  insert into public.player_luck_progress(player_id)
  values (p_player_id)
  on conflict (player_id) do nothing;
  select total_spins into spin_total
  from public.player_luck_progress
  where player_id = p_player_id
  for update;

  for i in 1..p_count loop
    spin_total := spin_total + 1;
    premium_draw := random();
    candidate_count := case
      when mod(spin_total, 500) = 0 then 25
      when mod(spin_total, 100) = 0 then 5
      else 1
    end;
    attempts:=0;
    loop
    attempts:=attempts+1;
    if attempts>150 then raise exception 'No available plate'; end if;
    best_reward := -1;
    best_rarity := 'common';
    best_plate_text := '';
    best_region := '';
    for candidate_index in 1..candidate_count loop
    total_weight := 0;
    for rarity_index in min_index..7 loop total_weight := total_weight + rarity_weights[rarity_index]; end loop;
    roll := random() * total_weight;
    running := 0;
    chosen_rarity := rarity_names[7];
    for rarity_index in min_index..7 loop
      running := running + rarity_weights[rarity_index];
      if roll < running then chosen_rarity := rarity_names[rarity_index]; exit; end if;
    end loop;
    if current_setting('n0merok.ticket_common_only',true)='yes' then chosen_rarity:='common'; end if;
    rarity_index := array_position(rarity_names, chosen_rarity);

    -- Start with a fully random combination; higher rarities add random patterns,
    -- never fixed digits or a fixed letter combination.
    a := letters[1 + floor(random()*array_length(letters,1))::integer];
    b := letters[1 + floor(random()*array_length(letters,1))::integer];
    c := letters[1 + floor(random()*array_length(letters,1))::integer];
    d1 := floor(random()*10)::integer;
    d2 := floor(random()*10)::integer;
    d3 := floor(random()*10)::integer;

    -- Keep rarity progression, but vary the visual pattern instead of forcing
    -- every high-rarity plate into the same repeated-digit template.
    if chosen_rarity = 'mythic' then
      -- Mythic: choose one of several premium patterns at random.
      pair_index := 1 + floor(random()*4)::integer;
      if pair_index = 1 then
        repeated_digit := floor(random()*10)::integer;
        d1 := repeated_digit; d2 := repeated_digit; d3 := repeated_digit;
      elsif pair_index = 2 then
        repeated_letter := letters[1 + floor(random()*array_length(letters,1))::integer];
        a := repeated_letter; b := repeated_letter; c := repeated_letter;
      elsif pair_index = 3 then
        repeated_digit := floor(random()*10)::integer;
        repeated_letter := letters[1 + floor(random()*array_length(letters,1))::integer];
        d1 := repeated_digit; d2 := repeated_digit; d3 := repeated_digit;
        a := repeated_letter; b := repeated_letter; c := repeated_letter;
      else
        repeated_digit := floor(random()*10)::integer;
        d1 := repeated_digit; d3 := repeated_digit;
        b := a;
      end if;
    elsif chosen_rarity = 'legendary' then
      pair_index := 1 + floor(random()*3)::integer;
      if pair_index = 1 then
        repeated_digit := floor(random()*10)::integer;
        d1 := repeated_digit; d2 := repeated_digit; d3 := repeated_digit;
      elsif pair_index = 2 then
        repeated_letter := letters[1 + floor(random()*array_length(letters,1))::integer];
        a := repeated_letter; b := repeated_letter; c := repeated_letter;
      else
        repeated_digit := floor(random()*10)::integer;
        d1 := repeated_digit; d2 := repeated_digit;
        c := b;
      end if;
    elsif chosen_rarity = 'epic' then
      pair_index := 1 + floor(random()*3)::integer;
      if pair_index = 1 then
        repeated_digit := floor(random()*10)::integer;
        d1 := repeated_digit; d2 := repeated_digit; d3 := repeated_digit;
      elsif pair_index = 2 then
        repeated_letter := letters[1 + floor(random()*array_length(letters,1))::integer];
        a := repeated_letter; b := repeated_letter; c := repeated_letter;
      else
        repeated_digit := floor(random()*10)::integer;
        d2 := repeated_digit; d3 := repeated_digit;
        b := a;
      end if;
    elsif chosen_rarity = 'superrare' then
      pair_index := 1 + floor(random()*4)::integer;
      if pair_index = 1 then
        repeated_digit := floor(random()*10)::integer;
        d1 := repeated_digit; d2 := repeated_digit;
      elsif pair_index = 2 then
        repeated_digit := floor(random()*10)::integer;
        d2 := repeated_digit; d3 := repeated_digit;
      elsif pair_index = 3 then
        repeated_digit := floor(random()*10)::integer;
        d1 := repeated_digit; d3 := repeated_digit;
      else
        pair_index := 1 + floor(random()*3)::integer;
        if pair_index = 1 then b := a;
        elsif pair_index = 2 then c := a;
        else c := b;
        end if;
      end if;
    elsif chosen_rarity = 'rare' then
      -- Rare plates get a modest chance of a pair, otherwise stay mixed.
      if random() < 0.65 then
        pair_index := 1 + floor(random()*3)::integer;
        if pair_index = 1 then d1 := d2;
        elsif pair_index = 2 then d2 := d3;
        else d1 := d3;
        end if;
      end if;
    elsif chosen_rarity = 'uncommon' then
      pair_index := 1 + floor(random()*3)::integer;
      if pair_index = 1 then b := a;
      elsif pair_index = 2 then c := a;
      else c := b;
      end if;
    end if;

    -- Extra civilian plate layouts: varied pairs, mirrors, sequences and repeated symbols.
    if p_plate_kind = 'civilian' and random() < 0.55 then
      pair_index := 1 + floor(random()*12)::integer;
      case pair_index
        when 1 then d1 := d2; -- AAB
        when 2 then d2 := d3; -- ABB
        when 3 then d1 := d3; -- ABA
        when 4 then d1 := d2; d2 := d3; -- AAA
        when 5 then d1 := 0; -- leading zero
        when 6 then d1 := 0; d2 := 0; -- 00X
        when 7 then d2 := (d1 + 1) % 10; d3 := (d2 + 1) % 10;
        when 8 then d2 := (d1 + 9) % 10; d3 := (d2 + 9) % 10;
        when 9 then b := a; -- AAB letters
        when 10 then c := b; -- ABB letters
        when 11 then c := a; -- ABA letters
        when 12 then a := b; b := c; -- ABC letters rotated
      end case;
    end if;

    
    -- More varied fictional gaming series and numeric layouts; the full letter pool remains available.
    if p_plate_kind='civilian' and random()<.18 then
      case floor(random()*5)::integer
      when 0 then
        extra_series := (array['АВТ','АВК','АВР','ВЕК','ВЕР','ВЕТ','ЕКР','ЕВК','КАР','КАТ','КЕР','КРТ','МАК','МАТ','МЕК','МЕР','МТК','МТР','МХР','РАТ','РЕТ','РКТ','РМК','РТР','СВР','СВТ','СЕК','СЕТ','СКТ','СТА','СТК','СТР','ТВР','ТЕК','ТЕР','ТРК','АХР','ВХР','ЕХР','КХР','МХК','НХР','ОХР','РХК','СХР','ТХР','УХР','ХРТ'])[1+floor(random()*48)::integer];
        a:=substr(extra_series,1,1); b:=substr(extra_series,2,1); c:=substr(extra_series,3,1);
      when 1 then
        extra_digits := (array['101','202','303','404','505','606','707','808','909','112','223','334','445','556','667','778','889','990','221','332','443','554','665','776','887','998','009','011','022','033','044','055','066','077','088','099','110','220','330','440','550','660','770','880','013','014','017','021','025','027','031','042','047','052','069','071','073','081','091'])[1+floor(random()*59)::integer];
        d1:=substr(extra_digits,1,1)::integer; d2:=substr(extra_digits,2,1)::integer; d3:=substr(extra_digits,3,1)::integer;
      when 2 then b:=a; d3:=(d1+2)%10;
      when 3 then c:=a; d2:=(d1+5)%10;
      else d3:=d1; b:=c;
      end case;
    end if;
    if p_plate_kind='civilian' then
      case theme_pattern
      when 'mirror' then d3:=d1;
      when 'triple' then d2:=d1;d3:=d1;
      when 'letters' then c:=a;
      when 'sequence' then d1:=floor(random()*8)::integer;d2:=d1+1;d3:=d1+2;
      when 'pairs' then b:=a;d2:=d1;
      else null;
      end case;
    end if;
    digits := d1::text || d2::text || d3::text;
    chosen_region := case when p_region='*' then p_regions[1+floor(random()*array_length(p_regions,1))::integer] else p_region end;

    if theme_pattern='' and chosen_rarity in ('common','uncommon','rare','superrare') and random()<0.20 then
      themed:=public.plate_series_parts(p_plate_kind,floor(random()*256)::int);
      a:=substr(themed[1],1,1); b:=substr(themed[1],2,1); c:=substr(themed[1],3,1);
      digits:=themed[2];
    case p_plate_kind
      when 'taxi' then plate_text := a||b||' '||digits||' '||chosen_region;
      when 'police' then plate_text := a||' '||digits||' '||chosen_region;
      when 'military' then plate_text := digits||' '||a||b||' '||chosen_region;
      when 'motorcycle' then plate_text := digits||' '||a||b||' '||chosen_region;
      when 'trailer' then plate_text := a||b||' '||digits||' '||chosen_region;
      when 'transit' then plate_text := 'Т '||digits||' '||a||b||' '||chosen_region;
      when 'diplomatic' then plate_text := digits||' CD '||a||' '||chosen_region;
      when 'scooter' then plate_text := '🛴 • '||digits||a||b;
      when 'courier' then plate_text := '🎒 • '||digits||a||b;
      when 'tractor' then plate_text := digits||' '||a||b||' '||chosen_region;
      when 'soviet' then plate_text := a||' '||digits||' '||b||c||' '||chosen_region;
      else plate_text := a||digits||b||c||' '||chosen_region;
    end case;
    else
    case p_plate_kind
      when 'taxi' then plate_text := a||b||' '||digits||' '||chosen_region;
      when 'police' then plate_text := a||' '||digits||floor(random()*10)::integer::text||' '||chosen_region;
      when 'military' then plate_text := digits||floor(random()*10)::integer::text||' '||a||b||' '||chosen_region;
      when 'motorcycle' then plate_text := digits||floor(random()*10)::integer::text||' '||a||b||' '||chosen_region;
      when 'trailer' then plate_text := a||b||' '||digits||floor(random()*10)::integer::text||' '||chosen_region;
      when 'transit' then plate_text := 'Т '||digits||' '||a||b||' '||chosen_region;
      when 'diplomatic' then plate_text := (100+floor(random()*900)::integer)::text||' CD '||floor(random()*10)::integer::text||' '||chosen_region;
      when 'scooter' then plate_text := '🛴 • '||digits||a||b;
      when 'courier' then plate_text := '🎒 • '||digits||a||b;
      when 'tractor' then plate_text := digits||floor(random()*10)::integer::text||' '||a||b||' '||chosen_region;
      when 'soviet' then plate_text := a||' '||digits||' '||b||c||' '||chosen_region;
      else plate_text := a||digits||b||c||' '||chosen_region;
    end case;
    end if;

    multiplier := 1;
    if chosen_region in ('77','97','99','177','197','199','777','797','799','977','997') then multiplier:=multiplier*1.35;
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*1.25;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.15;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.1; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Only visible letters and digits count. Remove the region before scoring.
    multiplier := multiplier * case when p_plate_kind in ('scooter','courier')
      then public.plate_combo_score(plate_text,'',p_plate_kind)
      else public.plate_combo_score(left(plate_text,-1-length(chosen_region)),chosen_region,p_plate_kind) end;
    -- Discount the guaranteed pattern only in themed draws, before applying series.
    if theme_pattern <> '' then
      multiplier := greatest(1, multiplier / case theme_pattern
        when 'triple' then 4 when 'mirror' then 2.5 when 'sequence' then 3
        when 'letters' then 1.8 when 'pairs' then 2.7 else 1 end);
    end if;
    base_reward := round((prices->chosen_rarity->>'base')::numeric * (1 + 3 * multiplier / (20 + multiplier)));
    if p_plate_kind <> 'civilian' and chosen_rarity = 'epic' then
      base_reward := round(base_reward * 1.4);
    end if;
    base_reward := base_reward * public.regional_plate_factor(p_plate_kind,a||b||c,chosen_region);
    if public.premium_plate_allowed(chosen_rarity,base_reward,premium_draw) and base_reward > best_reward and not exists(select 1 from public.issued_collectibles where plate=plate_text) then
      best_reward := base_reward;
      best_rarity := chosen_rarity;
      best_plate_text := plate_text;
      best_region := chosen_region;
    end if;
    end loop;

    if best_reward<0 then continue; end if;
    collectible:=coalesce(current_setting('n0merok.keep_prize',true)='yes',false) or (best_reward>3000000 and best_rarity in ('legendary','mythic')) or public.is_collectible_plate(best_plate_text,p_plate_kind,best_reward);
    if collectible then
      insert into public.issued_collectibles(plate) values(best_plate_text) on conflict do nothing returning plate into plate_key;
      if not found then continue; end if;
    end if;
    exit;
    end loop;
    -- Charge once and persist only the most valuable generated candidate.
    unit_cost := base_unit_cost;
    total_cost := total_cost + unit_cost;
    chosen_rarity := best_rarity;
    plate_text := best_plate_text;
    chosen_region := best_region;
    base_reward := best_reward;
    if current_setting('n0merok.ticket_common_only',true)='yes' then chosen_rarity:='common'; end if;
    rarity_index := array_position(rarity_names, chosen_rarity);
    if p_plate_kind='civilian' then album_new:=public.album_record(p_player_id,plate_text); end if;
    auto_status := case when collectible then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+round(base_reward::numeric*(1+(select prestige_rank from public.players where id=p_player_id)*.02))::bigint; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    
    if chosen_rarity in ('legendary','mythic') or base_reward>3000000 then
     begin
      insert into public.live_events(actor,category,kind,label,rarity,amount)
      values(p_player_id,'plate',p_plate_kind,plate_text,chosen_rarity,base_reward);
     exception when others then raise warning 'LIVE roll %',sqlstate;
     end;
    end if;
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind,
      'album_new',album_new,'collectible',collectible,'luck_candidates', candidate_count, 'spin_number', spin_total
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  perform public.credit_referral(p_player_id,total_cost);
  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 18000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  update public.player_luck_progress
  set total_spins = spin_total, updated_at = now()
  where player_id = p_player_id;
  progress_100 := case when mod(spin_total, 100) = 0 then 100 else 100 - mod(spin_total, 100) end;
  progress_500 := case when mod(spin_total, 500) = 0 then 500 else 500 - mod(spin_total, 500) end;

  return jsonb_build_object(
    'items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale,
    'luck_progress', jsonb_build_object('total_spins',spin_total,'until_100',progress_100,'until_500',progress_500)
  );
end;
$function$
;

do $backfill$
declare r record;
begin
 for r in
   select player_id,plate from public.garage where plate_kind='civilian' and reward>0
   union select player_id,x->>'plate' from public.season_ticket_rolls cross join lateral jsonb_array_elements(result->'items') x where x->>'kind'='civilian'
   union select actor,label from public.live_events e join public.players p on p.id=e.actor where category='plate' and kind='civilian'
 loop perform public.album_record(r.player_id,r.plate); end loop;
end $backfill$;

CREATE OR REPLACE FUNCTION public.player_achievement_snapshot(p_player_id bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 p public.players%rowtype;
 counts jsonb;
 album_cards jsonb; album_paid bigint; album_car boolean;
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
 select count(*),count(distinct car_id) into c,uc from public.player_car_containers where player_id=p.id and opened_at is not null and upgrade_consumed_at is null and car_id is not null;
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
  if not complete and progress_value>=row_goal.target then
    flags:=flags||jsonb_build_object(row_goal.id,true);
    reward_total:=reward_total+round(row_goal.reward::numeric*.6)::bigint;
    complete:=true;
  end if;
  result_rows:=result_rows||jsonb_build_array(jsonb_build_object('id',row_goal.id,'category',row_goal.category,'title',row_goal.title,'description',row_goal.description,'target',row_goal.target,'progress',case when complete then row_goal.target else least(progress_value,row_goal.target) end,'reward',round(row_goal.reward::numeric*.6)::bigint,'icon',row_goal.icon,'unlocked',complete));
 end loop;
 select coalesce(jsonb_object_agg(pair,plate),'{}'::jsonb) into album_cards from public.album_finds where player_id=p.id;
 with awarded as (
   insert into public.album_awards(player_id,prize)
   select p.id,a.id from public.album_sets a where album_cards ?& a.pairs
   on conflict do nothing returning prize
 ) select coalesce(sum(a.reward),0) into album_paid from awarded w join public.album_sets a on a.id=w.prize;
 if not exists(select from public.album_sets a where not (album_cards ?& a.pairs)) then
   insert into public.album_awards(player_id,prize) values(p.id,0) on conflict do nothing;
   if found then
     insert into public.player_car_containers(player_id,rarity,pool_version,opened_at,car_id)
     values(p.id,'legendary',5,now(),'onyx_gt');
   end if;
 end if;
 select exists(select from public.album_awards where player_id=p.id and prize=0) into album_car;
 if reward_total+album_paid>0 then
  update public.players set coins=coins+reward_total+album_paid,achievements=flags where id=p.id returning * into p;
 end if;
 return jsonb_build_object('album',jsonb_build_object('cards',album_cards,'car',album_car,'sets',(select jsonb_agg(to_jsonb(a) order by a.id) from public.album_sets a)), 'items',result_rows,'reward',reward_total,'player',jsonb_build_object('coins',p.coins,'xp',p.xp,'level',p.level,'achievements',p.achievements));
end; $function$
;
