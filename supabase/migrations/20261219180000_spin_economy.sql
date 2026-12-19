-- Only future rolls are repriced. Deploy before updating game-api.
begin;
create or replace function public.spin_prices()
returns jsonb language sql immutable set search_path = public as $$
  select jsonb_object_agg(rarity, jsonb_build_object('cost',cost,'base',base))
  from (values
    ('common',     1000,     350),
    ('uncommon',   8000,    2000),
    ('rare',      35000,    8000),
    ('superrare', 75000,   20000),
    ('epic',     110000,   32000),
    ('legendary',650000,  170000),
    ('mythic',  2000000,  500000)
  ) prices(rarity,cost,base);
$$;
revoke all on function public.spin_prices() from public, anon, authenticated;
grant execute on function public.spin_prices() to service_role;

-- Preserve the existing generator, sale threshold and luck milestones.
-- Require the known pricing statements so a divergent database fails atomically.
do $migration$
declare
  definition text := pg_get_functiondef('public.generate_player_plates(bigint,integer,text,text,text,text[])'::regprocedure);
  entry record;
begin
  for entry in select * from (values
    ('rarity_rewards bigint[] := array[500,1500,5000,15000,50000,250000,1000000];',
     'prices jsonb := public.spin_prices();'),
    ('base_unit_cost := 1000;', 'base_unit_cost := (prices->p_min_rarity->>''cost'')::bigint;'),
    ('    unit_cost := 1000;', '    unit_cost := base_unit_cost;'),
    ('base_reward := round(rarity_rewards[rarity_index] * multiplier);',
     'base_reward := round((prices->chosen_rarity->>''base'')::numeric * (1 + 5 * multiplier / (20 + multiplier)));')
  ) patches(old_sql,new_sql) loop
    if length(definition) - length(replace(definition,entry.old_sql,'')) <> length(entry.old_sql) then
      raise exception 'Unexpected generator definition at %',entry.old_sql;
    end if;
    definition := replace(definition,entry.old_sql,entry.new_sql);
  end loop;
  execute definition;
end;
$migration$;
revoke all on function public.generate_player_plates(bigint,integer,text,text,text,text[]) from public, anon, authenticated;
grant execute on function public.generate_player_plates(bigint,integer,text,text,text,text[]) to service_role;
commit;
