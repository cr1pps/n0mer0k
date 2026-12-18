-- Dynamic regional generation pricing based on the previous 24 hours.
create table if not exists public.region_spin_events (
  id bigint generated always as identity primary key,
  region_code text not null,
  created_at timestamptz not null default now()
);
create index if not exists region_spin_events_created_region_idx
  on public.region_spin_events (created_at desc, region_code);
alter table public.region_spin_events enable row level security;
revoke all on public.region_spin_events from public, anon, authenticated;
grant select, insert, delete on public.region_spin_events to service_role;
grant usage, select on sequence public.region_spin_events_id_seq to service_role;

create or replace function public.get_region_coefficients(p_regions text[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  result_rates jsonb;
  average_coefficient numeric;
begin
  if coalesce(array_length(p_regions, 1), 0) = 0
     or exists (select 1 from unnest(p_regions) r where r is null or length(r) not in (2,3) or translate(r,'0123456789','') <> '') then
    raise exception 'Invalid selected regions';
  end if;

  with recent as (
    select region_code, count(*)::numeric as spins
    from public.region_spin_events
    where created_at >= now() - interval '24 hours'
    group by region_code
  ),
  requested as (
    select distinct unnest(p_regions) as region_code
  ),
  average as (
    select coalesce(avg(coalesce(recent.spins, 0)), 0)::numeric as avg_spins
    from requested
    left join recent using (region_code)
  ),
  calculated as (
    select requested.region_code,
      case when average.avg_spins = 0 then 1::numeric
        else greatest(0.5::numeric, least(3::numeric,
          sqrt((average.avg_spins + 4) / (coalesce(recent.spins, 0) + 4))))
      end as coefficient
    from requested
    cross join average
    left join recent using (region_code)
  )
  select coalesce(jsonb_object_agg(region_code, round(coefficient, 2)), '{}'::jsonb),
         coalesce(round(avg(coefficient), 2), 1)
    into result_rates, average_coefficient
  from calculated;

  return jsonb_build_object('rates', result_rates, 'average', average_coefficient);
end;
$$;

revoke all on function public.get_region_coefficients(text[]) from public, anon, authenticated;
grant execute on function public.get_region_coefficients(text[]) to service_role;

-- Diversify plate patterns within rarity tiers while preserving rewards and player data.
-- Existing player balances, profiles, and garage rows are not modified.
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
  region_coefficient numeric;
  region_spin_count numeric;
  average_region_spins numeric;
  generated_regions text[] := '{}';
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

  base_unit_cost := case p_min_rarity
    when 'common' then 1000 when 'uncommon' then 8000 when 'rare' then 35000
    when 'superrare' then 75000 when 'epic' then 110000 when 'legendary' then 650000
    when 'mythic' then 2000000 end;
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

    -- Smooth inverse-popularity pricing: more spins in the last 24h lower the coefficient.
    select count(*)::numeric into region_spin_count
    from public.region_spin_events
    where region_code = chosen_region and created_at >= now() - interval '24 hours';
    select coalesce(avg(coalesce(recent.spins, 0)), 0)::numeric into average_region_spins
    from (select distinct unnest(p_regions) as region_code) requested
    left join (
      select region_code, count(*)::numeric as spins
      from public.region_spin_events
      where created_at >= now() - interval '24 hours'
      group by region_code
    ) recent using (region_code);
    if average_region_spins = 0 then
      region_coefficient := 1;
    else
      region_coefficient := greatest(0.5::numeric, least(3::numeric,
        sqrt((average_region_spins + 4) / (region_spin_count + 4))));
    end if;
    unit_cost := round(base_unit_cost * region_coefficient);
    total_cost := total_cost + unit_cost;
    generated_regions := array_append(generated_regions, chosen_region);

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

  if (select coins from public.players where id = p_player_id) < total_cost then
    raise exception 'Insufficient balance';
  end if;

  insert into public.region_spin_events (region_code)
  select region_code from unnest(generated_regions) as generated(region_code);
  delete from public.region_spin_events where created_at < now() - interval '24 hours';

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

revoke all on function public.generate_player_plates(bigint,integer,text,text,text,text[]) from public, anon, authenticated;
grant execute on function public.generate_player_plates(bigint,integer,text,text,text,text[]) to service_role;
