-- Give players a sell-or-keep choice for any generated plate worth at least 1,000,000.
-- The generation RPC already stores pending plates in the garage and excludes them
-- from automatic sale; this changes only the server-side threshold.
do $$
declare
  function_definition text;
  old_rule text := 'auto_status := case when chosen_rarity in (''epic'',''legendary'',''mythic'') then ''pending'' else ''sold'' end;';
  new_rule text := 'auto_status := case when base_reward >= 1000000 then ''pending'' else ''sold'' end;';
begin
  function_definition := pg_get_functiondef(
    'public.generate_player_plates(bigint,integer,text,text,text,text[])'::regprocedure
  );

  if position(old_rule in function_definition) = 0 then
    raise exception 'Could not find the expected auto-sale rule in generate_player_plates';
  end if;

  if length(function_definition) - length(replace(function_definition, old_rule, '')) <> length(old_rule) then
    raise exception 'Expected exactly one auto-sale rule in generate_player_plates';
  end if;

  execute replace(function_definition, old_rule, new_rule);
end;
$$;
