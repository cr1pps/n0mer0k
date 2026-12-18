-- Server-authoritative generation and economy. Existing player rows and garage rows are untouched.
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
  d1 integer; d2 integer; d3 integer; n integer;
  digits text;
  plate_text text;
  base_reward bigint;
  multiplier numeric;
  letter_max integer;
  digit_max integer;
  auto_status text;
  unit_cost bigint;
  total_cost bigint;
  auto_sale bigint := 0;
  earned_xp bigint := 0;
  rarity_list text[] := '{}';
  result_items jsonb := '[]'::jsonb;
  saved_id bigint;
  player_result jsonb;
  garage_count integer;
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

  unit_cost := case p_min_rarity
    when 'common' then 1000 when 'uncommon' then 8000 when 'rare' then 35000
    when 'superrare' then 75000 when 'epic' then 110000 when 'legendary' then 650000
    when 'mythic' then 2000000 end;
  total_cost := unit_cost * p_count;

  -- Lock the player row before checking funds; the progress RPC re-locks it in this transaction.
  perform 1 from public.players where id = p_player_id for update;
  if not found then raise exception 'Player not found'; end if;
  if (select coins from public.players where id=p_player_id) < total_cost then raise exception 'Insufficient balance'; end if;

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
    a := letters[1 + floor(random()*array_length(letters,1))::integer];
    b := letters[1 + floor(random()*array_length(letters,1))::integer];
    c := letters[1 + floor(random()*array_length(letters,1))::integer];
    d1 := floor(random()*10)::integer; d2 := floor(random()*10)::integer; d3 := floor(random()*10)::integer;
    if chosen_rarity='mythic' then a:='А'; b:='А'; c:='А'; d1:=0; d2:=0; d3:=0;
    elsif chosen_rarity='legendary' then d1:=7; d2:=7; d3:=7; c:=b;
    elsif chosen_rarity='epic' then d1:=7; d2:=7; d3:=7;
    elsif chosen_rarity='superrare' then d1:=0; d2:=7; d3:=7;
    elsif chosen_rarity='rare' then d2:=2; d3:=2;
    elsif chosen_rarity='uncommon' then c:=b;
    end if;
    digits := d1::text || d2::text || d3::text;
    chosen_region := case when p_region='*' then p_regions[1+floor(random()*array_length(p_regions,1))::integer] else p_region end;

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

    multiplier := 1;
    if chosen_region in ('77','97','99','177','197','199','777','797','799','977','997') then multiplier:=multiplier*2.5;
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Pattern bonuses use the standard six-character registration core.
    if p_plate_kind='civilian' or p_plate_kind='soviet' then
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') or base_reward>=unit_cost then 'garage' else 'sold' end;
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

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );

  -- Unlock and pay the garage achievement only from the server-verified garage count.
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

revoke all on function public.generate_player_plates(bigint,integer,text,text,text,text[]) from public, anon, authenticated;
grant execute on function public.generate_player_plates(bigint,integer,text,text,text,text[]) to service_role;
) then
    raise exception 'Invalid region';
  end if;
  if coalesce(array_length(p_regions,1),0) = 0
     or exists (select 1 from unnest(p_regions) as selected_region where selected_region is null or selected_region !~ '^[0-9]{2,3}

  unit_cost := case p_min_rarity
    when 'common' then 1000 when 'uncommon' then 8000 when 'rare' then 35000
    when 'superrare' then 75000 when 'epic' then 110000 when 'legendary' then 650000
    when 'mythic' then 2000000 end;
  total_cost := unit_cost * p_count;

  -- Lock the player row before checking funds; the progress RPC re-locks it in this transaction.
  perform 1 from public.players where id = p_player_id for update;
  if not found then raise exception 'Player not found'; end if;
  if (select coins from public.players where id=p_player_id) < total_cost then raise exception 'Insufficient balance'; end if;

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
    a := letters[1 + floor(random()*array_length(letters,1))::integer];
    b := letters[1 + floor(random()*array_length(letters,1))::integer];
    c := letters[1 + floor(random()*array_length(letters,1))::integer];
    d1 := floor(random()*10)::integer; d2 := floor(random()*10)::integer; d3 := floor(random()*10)::integer;
    if chosen_rarity='mythic' then a:='А'; b:='А'; c:='А'; d1:=0; d2:=0; d3:=0;
    elsif chosen_rarity='legendary' then d1:=7; d2:=7; d3:=7; c:=b;
    elsif chosen_rarity='epic' then d1:=7; d2:=7; d3:=7;
    elsif chosen_rarity='superrare' then d1:=0; d2:=7; d3:=7;
    elsif chosen_rarity='rare' then d2:=2; d3:=2;
    elsif chosen_rarity='uncommon' then c:=b;
    end if;
    digits := d1::text || d2::text || d3::text;
    chosen_region := case when p_region='*' then p_regions[1+floor(random()*array_length(p_regions,1))::integer] else p_region end;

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

    multiplier := 1;
    if chosen_region in ('77','97','99','177','197','199','777','797','799','977','997') then multiplier:=multiplier*2.5;
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Pattern bonuses use the standard six-character registration core.
    if p_plate_kind='civilian' or p_plate_kind='soviet' then
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') or base_reward>=unit_cost then 'garage' else 'sold' end;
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

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );
  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;

revoke all on function public.generate_player_plates(bigint,integer,text,text,text,text[]) from public, anon, authenticated;
grant execute on function public.generate_player_plates(bigint,integer,text,text,text,text[]) to service_role;
) then
    raise exception 'Invalid selected regions';
  end if;

  unit_cost := case p_min_rarity
    when 'common' then 1000 when 'uncommon' then 8000 when 'rare' then 35000
    when 'superrare' then 75000 when 'epic' then 110000 when 'legendary' then 650000
    when 'mythic' then 2000000 end;
  total_cost := unit_cost * p_count;

  -- Lock the player row before checking funds; the progress RPC re-locks it in this transaction.
  perform 1 from public.players where id = p_player_id for update;
  if not found then raise exception 'Player not found'; end if;
  if (select coins from public.players where id=p_player_id) < total_cost then raise exception 'Insufficient balance'; end if;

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
    a := letters[1 + floor(random()*array_length(letters,1))::integer];
    b := letters[1 + floor(random()*array_length(letters,1))::integer];
    c := letters[1 + floor(random()*array_length(letters,1))::integer];
    d1 := floor(random()*10)::integer; d2 := floor(random()*10)::integer; d3 := floor(random()*10)::integer;
    if chosen_rarity='mythic' then a:='А'; b:='А'; c:='А'; d1:=0; d2:=0; d3:=0;
    elsif chosen_rarity='legendary' then d1:=7; d2:=7; d3:=7; c:=b;
    elsif chosen_rarity='epic' then d1:=7; d2:=7; d3:=7;
    elsif chosen_rarity='superrare' then d1:=0; d2:=7; d3:=7;
    elsif chosen_rarity='rare' then d2:=2; d3:=2;
    elsif chosen_rarity='uncommon' then c:=b;
    end if;
    digits := d1::text || d2::text || d3::text;
    chosen_region := case when p_region='*' then p_regions[1+floor(random()*array_length(p_regions,1))::integer] else p_region end;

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

    multiplier := 1;
    if chosen_region in ('77','97','99','177','197','199','777','797','799','977','997') then multiplier:=multiplier*2.5;
    elsif chosen_region in ('78','98','178','198','778') then multiplier:=multiplier*2.2;
    elsif chosen_region in ('50','90','150','190','750','790') then multiplier:=multiplier*1.8;
    elsif chosen_region in ('23','93','123') then multiplier:=multiplier*1.5; end if;
    multiplier := multiplier * case p_plate_kind
      when 'diplomatic' then 3.5 when 'police' then 2 when 'military' then 1.8 when 'soviet' then 2.5
      when 'tractor' then 1.3 when 'motorcycle' then 1.2 when 'trailer' then 1.2 when 'taxi' then 1.2 when 'transit' then 1.2
      when 'scooter' then 0.8 when 'courier' then 0.8 else 1 end;
    -- Pattern bonuses use the standard six-character registration core.
    if p_plate_kind='civilian' or p_plate_kind='soviet' then
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;
    end if;
    base_reward := round(rarity_rewards[rarity_index] * multiplier);
    auto_status := case when chosen_rarity in ('epic','legendary','mythic') or base_reward>=unit_cost then 'garage' else 'sold' end;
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

  player_result := public.apply_player_progress(
    p_player_id, -total_cost + auto_sale, earned_xp, p_count, rarity_list
  );
  return jsonb_build_object('items',result_items,'player',player_result,'spent',total_cost,'auto_sale',auto_sale);
end;
$$;

revoke all on function public.generate_player_plates(bigint,integer,text,text,text,text[]) from public, anon, authenticated;
grant execute on function public.generate_player_plates(bigint,integer,text,text,text,text[]) to service_role;
