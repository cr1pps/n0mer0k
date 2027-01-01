CREATE OR REPLACE FUNCTION public.spin_prices()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select jsonb_object_agg(rarity,jsonb_build_object('cost',cost,'base',base))
 from (values
 ('common',4500,1160),('uncommon',16000,3750),('rare',45000,12100),
 ('superrare',100000,24800),('epic',180000,27200),
 ('legendary',900000,195000),('mythic',2400000,690000)
 ) p(rarity,cost,base)
$function$
;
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
      'collectible',collectible,'luck_candidates', candidate_count, 'spin_number', spin_total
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
