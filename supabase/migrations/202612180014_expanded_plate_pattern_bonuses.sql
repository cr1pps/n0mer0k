-- Expand server-side plate pattern recognition and reward multipliers.
-- This replaces only the generation function; existing player and garage data is preserved.
-- Remove regional generation coefficients and rarity betting tiers.
-- All spins now cost 1,000 coins and roll from the full rarity table.
create or replace function public.generate_player_plates(
  p_player_id bigint,
  p_count integer,
  p_min_rarity text,
  p_plate_kind text,
  p_region text,
  p_regions text[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rarity_names text[] := array['common','uncommon','rare','superrare','epic','legendary','mythic'];
  rarity_weights numeric[] := array[70,18,7,3,1.5,0.45,0.05];
  rarity_rewards bigint[] := array[500,1500,5000,15000,50000,250000,1000000];
  xp_rewards integer[] := array[5,10,20,35,60,120,250];
  rarity_index integer;
  min_index integer;
  total_weight numeric;
  roll numeric;
  running numeric;
  chosen_rarity text;
  chosen_region text;
  letters text[] := array['А','В','Е','К','М','Н','О','Р','С','Т','У','Х'];
  a text; b text; c text;
  d1 integer; d2 integer; d3 integer; d4 integer; n integer;
  plate_digits text;
  plate_letters text;
  repeated_digit integer;
  repeated_letter text;
  pair_index integer;
  digits text;
  plate_text text;
  base_reward bigint;
  multiplier numeric;
  letter_max integer;
  digit_max integer;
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

  base_unit_cost := 1000;
  total_cost := 0;

  -- Lock the player row before calculating and charging the final server-side price.
  perform 1 from public.players where id = p_player_id for update;
  if not found then raise exception 'Player not found'; end if;

  for i in 1..p_count loop
    total_weight := 0;
    for rarity_index in min_index..7 loop total_weight := total_weight + rarity_weights[rarity_index]; end loop;
    roll := random() * total_weight;
    running := 0;
    chosen_rarity := rarity_names[7];
    for rarity_index in min_index..7 loop
      running := running + rarity_weights[rarity_index];
      if roll < running then chosen_rarity := rarity_names[rarity_index]; exit; end if;
    end loop;
    rarity_index := array_position(rarity_names, chosen_rarity);

    -- Start with a fully random combination; higher rarities add random patterns,
    -- never fixed digits or a fixed letter combination.
    a := letters[1 + floor(random()*array_length(letters,1))::integer];
    b := letters[1 + floor(random()*array_length(letters,1))::integer];
    c := letters[1 + floor(random()*array_length(letters,1))::integer];
    d1 := floor(random()*10)::integer;
    d2 := floor(random()*10)::integer;
    d3 := floor(random()*10)::integer;
    d4 := floor(random()*10)::integer;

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

    digits := d1::text || d2::text || d3::text;
    chosen_region := case when p_region='*' then p_regions[1+floor(random()*array_length(p_regions,1))::integer] else p_region end;

    -- One fixed generation price for every region and every random rarity.
    unit_cost := 1000;
    total_cost := total_cost + unit_cost;

    case p_plate_kind
      when 'taxi' then plate_text := a||b||' '||digits||' '||chosen_region;
      when 'police' then plate_text := a||' '||digits||d4::text||' '||chosen_region;
      when 'military' then plate_text := digits||d4::text||' '||a||b||' '||chosen_region;
      when 'motorcycle' then plate_text := digits||d4::text||' '||a||b||' '||chosen_region;
      when 'trailer' then plate_text := a||b||' '||digits||d4::text||' '||chosen_region;
      when 'transit' then plate_text := 'Т '||digits||' '||a||b||' '||chosen_region;
      when 'diplomatic' then n := 100+floor(random()*900)::integer; plate_text := n::text||' CD '||d4::text||' '||chosen_region;
      when 'scooter' then plate_text := '🛴 • '||digits||a||b;
      when 'courier' then plate_text := '🎒 • '||digits||a||b;
      when 'tractor' then plate_text := digits||d4::text||' '||a||b||' '||chosen_region;
      when 'soviet' then plate_text := a||' '||digits||' '||b||c||' '||chosen_region;
      else plate_text := a||digits||b||c||' '||chosen_region;
    end case;

    -- Analyze the actual generated plate body (exclude the region code).
    plate_digits := regexp_replace(
      regexp_replace(plate_text, '[[:space:]]+[0-9]{2,3}
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Reward depends on the generated letter and digit pattern for every plate type.
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;

      -- Leading zero, small/round numbers and memorable numeric patterns.
      if plate_digits ~ '^0[0-9]{2,3}
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
, ''),
      '[^0-9]', '', 'g'
    );
    plate_letters := regexp_replace(
      regexp_replace(plate_text, '[[:space:]]+[0-9]{2,3}
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Reward depends on the generated letter and digit pattern for every plate type.
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
, ''),
      '[^А-ЯЁ]', '', 'g'
    );

    multiplier := 1;
    if chosen_region in ('77','97','99','177','197','199','777','797','799','977','997') then multiplier:=multiplier*2.5;
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Reward depends on the generated letter and digit pattern for every plate type.
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
 then multiplier:=multiplier*1.6; end if;
      if plate_digits in ('001','007','010','050','070','100','500','700','1000','2000','3000','5000','7000','9000') then
        multiplier:=multiplier*2.2;
      end if;
      if length(plate_digits)>=3 and plate_digits=reverse(plate_digits) then
        multiplier:=multiplier*2.5;
      end if;
      if plate_digits ~ '^(012|123|234|345|456|567|678|789|0123|1234|2345|3456|4567|5678|6789)
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
, ''),
      '[^0-9]', '', 'g'
    );
    plate_letters := regexp_replace(
      regexp_replace(plate_text, '[[:space:]]+[0-9]{2,3}
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Reward depends on the generated letter and digit pattern for every plate type.
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
, ''),
      '[^А-ЯЁ]', '', 'g'
    );

    multiplier := 1;
    if chosen_region in ('77','97','99','177','197','199','777','797','799','977','997') then multiplier:=multiplier*2.5;
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Reward depends on the generated letter and digit pattern for every plate type.
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;

         or plate_digits ~ '^(987|876|765|654|543|432|321|210|9876|8765|7654|6543|5432|4321|3210)
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
, ''),
      '[^0-9]', '', 'g'
    );
    plate_letters := regexp_replace(
      regexp_replace(plate_text, '[[:space:]]+[0-9]{2,3}
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Reward depends on the generated letter and digit pattern for every plate type.
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
, ''),
      '[^А-ЯЁ]', '', 'g'
    );

    multiplier := 1;
    if chosen_region in ('77','97','99','177','197','199','777','797','799','977','997') then multiplier:=multiplier*2.5;
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Reward depends on the generated letter and digit pattern for every plate type.
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
 then
        multiplier:=multiplier*2.5;
      end if;
      -- Four-digit year-like combinations.
      if plate_digits ~ '^(19[0-9]{2}|20[0-2][0-9])
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
, ''),
      '[^0-9]', '', 'g'
    );
    plate_letters := regexp_replace(
      regexp_replace(plate_text, '[[:space:]]+[0-9]{2,3}
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Reward depends on the generated letter and digit pattern for every plate type.
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
, ''),
      '[^А-ЯЁ]', '', 'g'
    );

    multiplier := 1;
    if chosen_region in ('77','97','99','177','197','199','777','797','799','977','997') then multiplier:=multiplier*2.5;
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Reward depends on the generated letter and digit pattern for every plate type.
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
 then multiplier:=multiplier*2.0; end if;

      -- Letter palindromes and well-known special-series combinations.
      if length(plate_letters)>=3 and plate_letters=reverse(plate_letters) then
        multiplier:=multiplier*2.5;
      end if;
      if plate_letters in (
        'АМР','ЕКХ','САС','ССС','ООО','ААА','МММ','ВОВ','ХХХ','ТТТ',
        'ККК','РРР','АОО','ВОО','МОО','ННН','РРР','УУУ','ХХХ'
      ) then multiplier:=multiplier*3.0; end if;

      -- Matching three-digit number and region (for example 077 with region 77).
      if plate_digits ~ '^[0-9]{3,4}
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
, ''),
      '[^0-9]', '', 'g'
    );
    plate_letters := regexp_replace(
      regexp_replace(plate_text, '[[:space:]]+[0-9]{2,3}
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Reward depends on the generated letter and digit pattern for every plate type.
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
, ''),
      '[^А-ЯЁ]', '', 'g'
    );

    multiplier := 1;
    if chosen_region in ('77','97','99','177','197','199','777','797','799','977','997') then multiplier:=multiplier*2.5;
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Reward depends on the generated letter and digit pattern for every plate type.
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;

         and (right(plate_digits,3)=right(chosen_region,3)
              or ltrim(right(plate_digits,3),'0')=ltrim(chosen_region,'0')) then
        multiplier:=multiplier*2.5;
      end if;

      -- Visual similarity between letters and digits (В/8, Т/7, О/0, А/4).
      if (plate_letters ~ 'В' and plate_digits ~ '8')
         or (plate_letters ~ 'Т' and plate_digits ~ '7')
         or (plate_letters ~ 'О' and plate_digits ~ '0')
         or (plate_letters ~ 'А' and plate_digits ~ '4') then
        multiplier:=multiplier*1.5;
      end if;

      -- Extra premium for a visually unified plate such as В888ВВ or Т777ТТ.
      if plate_digits ~ '^(888|777|000)
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
, ''),
      '[^0-9]', '', 'g'
    );
    plate_letters := regexp_replace(
      regexp_replace(plate_text, '[[:space:]]+[0-9]{2,3}
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Reward depends on the generated letter and digit pattern for every plate type.
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
, ''),
      '[^А-ЯЁ]', '', 'g'
    );

    multiplier := 1;
    if chosen_region in ('77','97','99','177','197','199','777','797','799','977','997') then multiplier:=multiplier*2.5;
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Reward depends on the generated letter and digit pattern for every plate type.
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;

         and plate_letters in ('ВВВ','ТТТ','ООО') then
        multiplier:=multiplier*2.0;
      end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
, ''),
      '[^0-9]', '', 'g'
    );
    plate_letters := regexp_replace(
      regexp_replace(plate_text, '[[:space:]]+[0-9]{2,3}
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Reward depends on the generated letter and digit pattern for every plate type.
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
, ''),
      '[^А-ЯЁ]', '', 'g'
    );

    multiplier := 1;
    if chosen_region in ('77','97','99','177','197','199','777','797','799','977','997') then multiplier:=multiplier*2.5;
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Reward depends on the generated letter and digit pattern for every plate type.
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind
    ));
  end loop;

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  select count(*) into garage_count from public.garage where player_id = p_player_id;
  if garage_count >= 10
     and not coalesce((player_result->'achievements'->>'garage_10')::boolean, false) then
    update public.players
    set coins = coins + 30000,
        achievements = coalesce(achievements, '{}'::jsonb) || '{"garage_10":true}'::jsonb
    where id = p_player_id
    returning coins, achievements into next_coins, next_achievements;
    player_result := player_result || jsonb_build_object(
      'coins', next_coins,
      'achievements', next_achievements
    );
  end if;

  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;
