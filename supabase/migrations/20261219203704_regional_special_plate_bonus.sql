-- Game rules: pool all registration codes of the same region.
create function public.regional_plate_factor(kind text, letters text, region text)
returns integer language sql immutable parallel safe set search_path='' as $$
select case when kind='civilian' and case region
when '10' then letters in ('ТТТ')
when '11' then letters in ('ТТТ')
when '14' then letters in ('ААА','ОКО')
when '18' then letters in ('ААА')
when '29' then letters in ('РРР')
when '35' then letters in ('АОО')
when '39' then letters in ('ААЕ','РРР')
when '40' then letters in ('ААА')
when '43' then letters in ('АКО')
when '45' then letters in ('ТТТ')
when '53' then letters in ('ААА')
when '57' then letters in ('АОО')
when '62' then letters in ('АРО')
when '69' then letters in ('АТВ','АТО','ССС')
when '70' then letters in ('АТО','ОТО')
when '71' then letters in ('ЕКХ','ООО','ТТТ')
when '95' then letters in ('КРА','ААА','ЕЕЕ','КАР','ККР','ООО','РАМ','РЕО','УУУ','ХОС')
when '77' then letters in ('АММ','АМО','АМР','ЕКХ','ЕРЕ','МОО','СОО','ССС','ХКХ','КМР','МММ','ООО','СКР','АКР','АОО','АРМ','АТК','ВКР','ВМР','ВОО','ЕКР','ЕОО','ККК','ККР','ККХ','КММ','КОО','ММР','ОМО','ОМР','ОСС','РМР','САС','СМЕ','ТМР','УМР','УСУ')
when '97' then letters in ('АММ','АМО','АМР','ЕКХ','ЕРЕ','МОО','СОО','ССС','ХКХ','КМР','МММ','ООО','СКР','АКР','АОО','АРМ','АТК','ВКР','ВМР','ВОО','ЕКР','ЕОО','ККК','ККР','ККХ','КММ','КОО','ММР','ОМО','ОМР','ОСС','РМР','САС','СМЕ','ТМР','УМР','УСУ')
when '99' then letters in ('АММ','АМО','АМР','ЕКХ','ЕРЕ','МОО','СОО','ССС','ХКХ','КМР','МММ','ООО','СКР','АКР','АОО','АРМ','АТК','ВКР','ВМР','ВОО','ЕКР','ЕОО','ККК','ККР','ККХ','КММ','КОО','ММР','ОМО','ОМР','ОСС','РМР','САС','СМЕ','ТМР','УМР','УСУ')
when '177' then letters in ('АММ','АМО','АМР','ЕКХ','ЕРЕ','МОО','СОО','ССС','ХКХ','КМР','МММ','ООО','СКР','АКР','АОО','АРМ','АТК','ВКР','ВМР','ВОО','ЕКР','ЕОО','ККК','ККР','ККХ','КММ','КОО','ММР','ОМО','ОМР','ОСС','РМР','САС','СМЕ','ТМР','УМР','УСУ')
when '197' then letters in ('АММ','АМО','АМР','ЕКХ','ЕРЕ','МОО','СОО','ССС','ХКХ','КМР','МММ','ООО','СКР','АКР','АОО','АРМ','АТК','ВКР','ВМР','ВОО','ЕКР','ЕОО','ККК','ККР','ККХ','КММ','КОО','ММР','ОМО','ОМР','ОСС','РМР','САС','СМЕ','ТМР','УМР','УСУ')
when '199' then letters in ('АММ','АМО','АМР','ЕКХ','ЕРЕ','МОО','СОО','ССС','ХКХ','КМР','МММ','ООО','СКР','АКР','АОО','АРМ','АТК','ВКР','ВМР','ВОО','ЕКР','ЕОО','ККК','ККР','ККХ','КММ','КОО','ММР','ОМО','ОМР','ОСС','РМР','САС','СМЕ','ТМР','УМР','УСУ')
when '777' then letters in ('АММ','АМО','АМР','ЕКХ','ЕРЕ','МОО','СОО','ССС','ХКХ','КМР','МММ','ООО','СКР','АКР','АОО','АРМ','АТК','ВКР','ВМР','ВОО','ЕКР','ЕОО','ККК','ККР','ККХ','КММ','КОО','ММР','ОМО','ОМР','ОСС','РМР','САС','СМЕ','ТМР','УМР','УСУ')
when '797' then letters in ('АММ','АМО','АМР','ЕКХ','ЕРЕ','МОО','СОО','ССС','ХКХ','КМР','МММ','ООО','СКР','АКР','АОО','АРМ','АТК','ВКР','ВМР','ВОО','ЕКР','ЕОО','ККК','ККР','ККХ','КММ','КОО','ММР','ОМО','ОМР','ОСС','РМР','САС','СМЕ','ТМР','УМР','УСУ')
when '799' then letters in ('АММ','АМО','АМР','ЕКХ','ЕРЕ','МОО','СОО','ССС','ХКХ','КМР','МММ','ООО','СКР','АКР','АОО','АРМ','АТК','ВКР','ВМР','ВОО','ЕКР','ЕОО','ККК','ККР','ККХ','КММ','КОО','ММР','ОМО','ОМР','ОСС','РМР','САС','СМЕ','ТМР','УМР','УСУ')
when '977' then letters in ('АММ','АМО','АМР','ЕКХ','ЕРЕ','МОО','СОО','ССС','ХКХ','КМР','МММ','ООО','СКР','АКР','АОО','АРМ','АТК','ВКР','ВМР','ВОО','ЕКР','ЕОО','ККК','ККР','ККХ','КММ','КОО','ММР','ОМО','ОМР','ОСС','РМР','САС','СМЕ','ТМР','УМР','УСУ')
when '997' then letters in ('АММ','АМО','АМР','ЕКХ','ЕРЕ','МОО','СОО','ССС','ХКХ','КМР','МММ','ООО','СКР','АКР','АОО','АРМ','АТК','ВКР','ВМР','ВОО','ЕКР','ЕОО','ККК','ККР','ККХ','КММ','КОО','ММР','ОМО','ОМР','ОСС','РМР','САС','СМЕ','ТМР','УМР','УСУ')
when '50' then letters in ('АММ','АМО','АМР','ЕАН','МММ','ММР','УТО')
when '90' then letters in ('АММ','АМО','АМР','ЕАН','МММ','ММР','УТО')
when '150' then letters in ('АММ','АМО','АМР','ЕАН','МММ','ММР','УТО')
when '190' then letters in ('АММ','АМО','АМР','ЕАН','МММ','ММР','УТО')
when '250' then letters in ('АММ','АМО','АМР','ЕАН','МММ','ММР','УТО')
when '550' then letters in ('АММ','АМО','АМР','ЕАН','МММ','ММР','УТО')
when '750' then letters in ('АММ','АМО','АМР','ЕАН','МММ','ММР','УТО')
when '790' then letters in ('АММ','АМО','АМР','ЕАН','МММ','ММР','УТО')
when '78' then letters in ('ААА','НВВ','ОКО','ООО','ОСА','МММ','ОКС','ВВВ','ОВО','ОМР','ООА','ООН','ООС','ОРР','ОСК','ОСМ','ОТТ')
when '98' then letters in ('ААА','НВВ','ОКО','ООО','ОСА','МММ','ОКС','ВВВ','ОВО','ОМР','ООА','ООН','ООС','ОРР','ОСК','ОСМ','ОТТ')
when '178' then letters in ('ААА','НВВ','ОКО','ООО','ОСА','МММ','ОКС','ВВВ','ОВО','ОМР','ООА','ООН','ООС','ОРР','ОСК','ОСМ','ОТТ')
when '198' then letters in ('ААА','НВВ','ОКО','ООО','ОСА','МММ','ОКС','ВВВ','ОВО','ОМР','ООА','ООН','ООС','ОРР','ОСК','ОСМ','ОТТ')
when '778' then letters in ('ААА','НВВ','ОКО','ООО','ОСА','МММ','ОКС','ВВВ','ОВО','ОМР','ООА','ООН','ООС','ОРР','ОСК','ОСМ','ОТТ')
when '47' then letters in ('ОАО','ОМО','ООА')
when '147' then letters in ('ОАО','ОМО','ООА')
when '22' then letters in ('ООО')
when '122' then letters in ('ООО')
when '02' then letters in ('ААА','УУУ','АММ','РКС','РОО','СКС','ССС')
when '102' then letters in ('ААА','УУУ','АММ','РКС','РОО','СКС','ССС')
when '702' then letters in ('ААА','УУУ','АММ','РКС','РОО','СКС','ССС')
when '31' then letters in ('ААА')
when '131' then letters in ('ААА')
when '33' then letters in ('АВО')
when '133' then letters in ('АВО')
when '34' then letters in ('ААА','ААМ','РАА','УУУ')
when '134' then letters in ('ААА','ААМ','РАА','УУУ')
when '36' then letters in ('ААА','ВОА','МММ','ХХХ')
when '136' then letters in ('ААА','ВОА','МММ','ХХХ')
when '38' then letters in ('ААА')
when '138' then letters in ('ААА')
when '08' then letters in ('ААА','ООО')
when '23' then letters in ('ААВ','ААС','АСК','КАА','ККК','МОС','РРР','ССМ','ССС')
when '93' then letters in ('ААВ','ААС','АСК','КАА','ККК','МОС','РРР','ССМ','ССС')
when '123' then letters in ('ААВ','ААС','АСК','КАА','ККК','МОС','РРР','ССМ','ССС')
when '193' then letters in ('ААВ','ААС','АСК','КАА','ККК','МОС','РРР','ССМ','ССС')
when '323' then letters in ('ААВ','ААС','АСК','КАА','ККК','МОС','РРР','ССМ','ССС')
when '24' then letters in ('КРК','МКК','АОО','ВСР','РКК')
when '124' then letters in ('КРК','МКК','АОО','ВСР','РКК')
when '224' then letters in ('КРК','МКК','АОО','ВСР','РКК')
when '42' then letters in ('АКО','ООО','РРР','СКК','ТТТ')
when '142' then letters in ('АКО','ООО','РРР','СКК','ТТТ')
when '52' then letters in ('ААА','ННН','ООО','РРР','СНМ','ТКА','ТТТ','ССС')
when '152' then letters in ('ААА','ННН','ООО','РРР','СНМ','ТКА','ТТТ','ССС')
when '252' then letters in ('ААА','ННН','ООО','РРР','СНМ','ТКА','ТТТ','ССС')
when '54' then letters in ('АНО','ННН','ООО','ВВВ','АСК','НСО')
when '154' then letters in ('АНО','ННН','ООО','ВВВ','АСК','НСО')
when '59' then letters in ('АМР','МММ','ООО')
when '159' then letters in ('АМР','МММ','ООО')
when '25' then letters in ('ААА','ЕЕЕ','МВК','МММ','ННН','ООО','ССС','ТТТ','МОО')
when '125' then letters in ('ААА','ЕЕЕ','МВК','МММ','ННН','ООО','ССС','ТТТ','МОО')
when '04' then letters in ('ООО')
when '61' then letters in ('АРО','РОС','ААА','ККК','ННН')
when '161' then letters in ('АРО','РОС','ААА','ККК','ННН')
when '761' then letters in ('АРО','РОС','ААА','ККК','ННН')
when '63' then letters in ('ААР','РАА')
when '163' then letters in ('ААР','РАА')
when '763' then letters in ('ААР','РАА')
when '64' then letters in ('АСА','РРР')
when '164' then letters in ('АСА','РРР')
when '66' then letters in ('ААА','ЕАА','ОСВ','РРР')
when '96' then letters in ('ААА','ЕАА','ОСВ','РРР')
when '166' then letters in ('ААА','ЕАА','ОСВ','РРР')
when '196' then letters in ('ААА','ЕАА','ОСВ','РРР')
when '26' then letters in ('ТТТ')
when '126' then letters in ('ТТТ')
when '16' then letters in ('ВТМ','ОАА','НРО','НРС','ТОС','ВКМ','ВОВ','ВРМ','МММ','МРТ','РОА','РСК')
when '116' then letters in ('ВТМ','ОАА','НРО','НРС','ТОС','ВКМ','ВОВ','ВРМ','МММ','МРТ','РОА','РСК')
when '716' then letters in ('ВТМ','ОАА','НРО','НРС','ТОС','ВКМ','ВОВ','ВРМ','МММ','МРТ','РОА','РСК')
when '72' then letters in ('АТО','РТО','ААА','ВСС')
when '172' then letters in ('АТО','РТО','ААА','ВСС')
when '74' then letters in ('ООО','РРР','УУУ')
when '174' then letters in ('ООО','РРР','УУУ')
when '774' then letters in ('ООО','РРР','УУУ')
else false end then 3 else 1 end
$$;
revoke all on function public.regional_plate_factor(text,text,text) from public,anon,authenticated;
grant execute on function public.regional_plate_factor(text,text,text) to service_role;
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
    -- Reward depends on the generated letter and digit pattern for every plate type.
      letter_max := greatest((case when a=b then 2 else 1 end)+(case when c=a or c=b then 1 else 0 end),1);
      digit_max := greatest((case when d1=d2 then 2 else 1 end)+(case when d3=d1 or d3=d2 then 1 else 0 end),1);
      if letter_max>=3 then multiplier:=multiplier*4; elsif letter_max=2 then multiplier:=multiplier*1.8; end if;
      if digit_max>=3 then multiplier:=multiplier*3; elsif digit_max=2 then multiplier:=multiplier*1.5; end if;
      if d1=0 then multiplier:=multiplier*2; end if;
      if d2=d1+1 and d3=d2+1 then multiplier:=multiplier*2.5;
      elsif d2=d1-1 and d3=d2-1 then multiplier:=multiplier*2.5; end if;

    -- Additional server-side bonuses based on the exact generated combination.
    if length(digits) = 3 and digits = reverse(digits) then
      multiplier := multiplier * 2.5;
    end if;
    if digits in ('001','007','010','050','070','100','200','300','400','500','600','700','800','900','999') then
      multiplier := multiplier * 2.2;
    end if;
    -- Additional collector-style combinations valued by motorists.
    if digits in ('007','100','200','300','500','700','800','900') then
      multiplier := multiplier * 2.5;
    end if;
    if digits in ('100','200','300','400','500','600','700','800','900') then
      multiplier := multiplier * 1.8;
    end if;
    if digits in ('101','202','303','404','505','606','707','808','909') then
      multiplier := multiplier * 2.5;
    end if;
    if digits in ('123','234','345','456','567','678','789')
       or digits in ('987','876','765','654','543','432','321') then
      multiplier := multiplier * 2.5;
    end if;
    if (a = 'В' and position('8' in digits) > 0)
       or (a = 'Т' and position('7' in digits) > 0)
       or (a = 'О' and position('0' in digits) > 0)
       or (a = 'А' and position('4' in digits) > 0) then
      multiplier := multiplier * 1.5;
    end if;
    if a = c then
      multiplier := multiplier * 1.8;
    end if;
    if (a||b||c) in ('АМР','ЕКХ','САС','ССС','ООО','ААА','МММ','ХХХ','ВВВ','ТТТ','ААМ') then
      multiplier := multiplier * 2.0;
    end if;
    if (a||b||c) in ('АМР','ЕКХ','ХКХ','СКР') then
      multiplier := multiplier * 3.5;
    elsif (a||b||c) in ('АОО','ВОО','МОО','ЕОО','КОО','НОО','ТОО','УОО','ХОО','СОО','РМР','КМР') then
      multiplier := multiplier * 2.5;
    end if;
    if (a||b||c) in ('ААА','ВВВ','ЕЕЕ','ККК','МММ','ННН','ООО','РРР','ССС','ТТТ','УУУ','ХХХ','ВОВ','АВА','КОК','ТАТ','ХАХ') then
      multiplier := multiplier * 2.5;
    end if;
    if (a||b||c) in ('ВАУ','МУР') then
      multiplier := multiplier * 2.5;
    end if;
    if right(digits,2) = right(chosen_region,2) then
      multiplier := multiplier * 2.5;
    end if;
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