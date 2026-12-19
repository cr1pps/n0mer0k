create function public.plate_combo_score(body text, region text)
returns numeric language plpgsql immutable parallel safe set search_path='' as $$
declare
 d text:=regexp_replace(body,'[^0-9]','','g');
 l text:=regexp_replace(body,'[^АВЕКМНОРСТУХ]','','g');
 pair text:=l||d;
 score numeric:=1;
begin
  if d ~ '^([0-9])\1\1\1$' then score:=score*5; -- Четыре одинаковые цифры
  elsif d ~ '([0-9]).*\1.*\1' then score:=score*3; -- Три одинаковые цифры
  elsif d ~ '([0-9]).*\1' then score:=score*1.5; -- Две одинаковые цифры
  end if;
  if l ~ '^(.)\1\1$' then score:=score*4; -- Три одинаковые буквы
  elsif l ~ '(.).*\1' then score:=score*1.8; -- Две одинаковые буквы
  end if;
  if d ~ '^([0-9])([0-9])\2?\1$' then score:=score*2.5; -- Цифровой палиндром
  end if;
  if l ~ '^(.).\1$' then score:=score*1.8; -- Буквенный палиндром
  end if;
  if d ~ '^0[0-9]{2,3}$' then score:=score*2; -- Ведущий ноль
  end if;
  if d ~ '^(123|234|345|456|567|678|789|987|876|765|654|543|432|321)$' then score:=score*6.25; -- Цифры по порядку
  end if;
  if d ~ '^(012|210|0123|1234|2345|3456|4567|5678|6789|9876|8765|7654|6543|5432|4321|3210)$' then score:=score*2.5; -- Цифры по порядку
  end if;
  if d ~ '^(024|135|246|357|468|579|975|864|753|642|531|420)$' then score:=score*1.6; -- Шаг через цифру
  end if;
  if d ~ '^(001|007|010|050|070|[1-9]00|[1-9]000|999)$' then score:=score*2.2; -- Коллекционное число
  end if;
  if d ~ '^(007|[1235789]00)$' then score:=score*2.5; -- Автомобильный VIP-номер
  end if;
  if d ~ '^[1-9]00$' then score:=score*1.8; -- Круглая сотня
  end if;
  if d ~ '^([1-9])0\1$' then score:=score*2.5; -- Зеркало с нулём
  end if;
  if d ~ '^(19[0-9]{2}|20[0-2][0-9])$' then score:=score*2; -- Номер как год
  end if;
  if l ~ '^(АМР|ЕКХ|САС|ССС|ООО|ААА|МММ|ХХХ|ВВВ|ТТТ|ААМ)$' then score:=score*2; -- Особая серия
  end if;
  if l ~ '^(АМР|ЕКХ|ХКХ|СКР)$' then score:=score*3.5; -- Престижная серия
  end if;
  if l ~ '^(АОО|ВОО|МОО|ЕОО|КОО|НОО|ТОО|УОО|ХОО|СОО|РМР|КМР)$' then score:=score*2.5; -- Редкая серия
  end if;
  if l ~ '^(ААА|ВВВ|ЕЕЕ|ККК|МММ|ННН|ООО|РРР|ССС|ТТТ|УУУ|ХХХ|ВОВ|АВА|КОК|ТАТ|ХАХ)$' then score:=score*2.5; -- Коллекционные буквы
  end if;
  if l ~ '^(ВАУ|МУР)$' then score:=score*2.5; -- Визуальная серия
  end if;
  if pair ~ '^(ВВВ888|ТТТ777|ООО000|ААА444)$' then score:=score*2; -- Идеальное совпадение
  end if;
  if pair ~ '^[АВЕКМНОРСТУХ]*В[АВЕКМНОРСТУХ]*[0-9]*8|^[АВЕКМНОРСТУХ]*Т[АВЕКМНОРСТУХ]*[0-9]*7|^[АВЕКМНОРСТУХ]*О[АВЕКМНОРСТУХ]*[0-9]*0|^[АВЕКМНОРСТУХ]*А[АВЕКМНОРСТУХ]*[0-9]*4' then score:=score*1.5; -- Похожие буквы и цифры
  end if;
  if d ~ '^(.)(.)\1\2$' and left(d,1)<>substr(d,2,1) then score:=score*2; -- Повтор пары
  end if;
  if d ~ '^(.)\1(.)\2$' and left(d,1)<>right(d,1) then score:=score*1.8; -- Две пары
  end if;
  if d ~ '^(.).\1$' and l ~ '^(.).\1$' and left(l,1)<>substr(l,2,1) and left(d,1)<>substr(d,2,1) then score:=score*2; -- Двойное зеркало
  end if;
  if length(d)>=3 and region<>'' and right(d,2)=right(region,2) then score:=score*2.5; -- Концовка как у региона
  end if;
  return score;
end $$;
revoke all on function public.plate_combo_score(text,text) from public,anon,authenticated;
grant execute on function public.plate_combo_score(text,text) to service_role;
CREATE OR REPLACE FUNCTION public.generate_player_plates(p_player_id bigint, p_count integer, p_min_rarity text, p_plate_kind text, p_region text, p_regions text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  rarity_names text[] := array['common','uncommon','rare','superrare','epic','legendary','mythic'];
  rarity_weights numeric[] := array[70,18,7,3,1.5,0.45,0.05];
  prices jsonb := public.spin_prices();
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

  base_unit_cost := (prices->p_min_rarity->>'cost')::bigint;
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
    candidate_count := case
      when mod(spin_total, 500) = 0 then 25
      when mod(spin_total, 100) = 0 then 5
      else 1
    end;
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
    -- Only visible letters and digits count. Remove the region before scoring.
    multiplier := multiplier * case when p_plate_kind in ('scooter','courier')
      then public.plate_combo_score(plate_text,'')
      else public.plate_combo_score(left(plate_text,-1-length(chosen_region)),chosen_region) end;
    base_reward := round((prices->chosen_rarity->>'base')::numeric * (1 + 5 * multiplier / (20 + multiplier)));
    base_reward := base_reward * public.regional_plate_factor(p_plate_kind,a||b||c,chosen_region);
    if base_reward > best_reward then
      best_reward := base_reward;
      best_rarity := chosen_rarity;
      best_plate_text := plate_text;
      best_region := chosen_region;
    end if;
    end loop;

    -- Charge once and persist only the most valuable generated candidate.
    unit_cost := base_unit_cost;
    total_cost := total_cost + unit_cost;
    chosen_rarity := best_rarity;
    plate_text := best_plate_text;
    chosen_region := best_region;
    base_reward := best_reward;
    rarity_index := array_position(rarity_names, chosen_rarity);
    auto_status := case when base_reward >= 1000000 then 'pending' else 'sold' end;
    if auto_status='sold' then auto_sale:=auto_sale+base_reward; saved_id:=null;
    else
      insert into public.garage(player_id,plate,rarity,reward,plate_kind)
      values(p_player_id,plate_text,chosen_rarity,base_reward,p_plate_kind)
      returning id into saved_id;
    end if;
    earned_xp:=earned_xp+xp_rewards[rarity_index];
    rarity_list:=array_append(rarity_list,chosen_rarity);
    result_items:=result_items||jsonb_build_array(jsonb_build_object(
      'plate',plate_text,'rarity',chosen_rarity,'reward',base_reward,'status',auto_status,'id',saved_id,'kind',p_plate_kind,
      'luck_candidates', candidate_count, 'spin_number', spin_total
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