-- Keep live bonuses, ownership guards and season logic intact. Stop on drift.
do $economy$
declare patch record; source text;
begin
 for patch in select * from (values
  ('public.spin_prices()'::regprocedure,$old$('common',4500,1160)$old$,$new$('common',4000,1160)$new$),
  ('public.generate_player_plates(bigint,integer,text,text,text,text[])'::regprocedure,$old$rarity_weights numeric[] := array[87,10.6,1.92,0.36,0.113,0.0063,0.0007]$old$,$new$rarity_weights numeric[] := array[86,11.6,1.92,0.36,0.113,0.0063,0.0007]$new$),
  ('public.sell_owned_car(bigint,uuid,bigint)'::regprocedure,$old$coins::bigint*3/10 into payout$old$,$new$coins::bigint*(case rarity when 'common' then 35 when 'rare' then 32 else 30 end)/100 into payout$new$),
  ('public.drag_service(bigint,text,jsonb)'::regprocedure,$old$when 'light' then 8 else 3 end$old$,$new$when 'light' then 8 when 'vinyl' then 6 when 'lamps' then 5 else 3 end$new$)
 ) as edits(fn,original,replacement)
 loop
  source:=pg_get_functiondef(patch.fn);
  if array_length(string_to_array(source,patch.original),1)<>2 then
    raise exception 'Unexpected definition of %',patch.fn;
  end if;
  execute replace(source,patch.original,patch.replacement);
 end loop;
end $economy$;

