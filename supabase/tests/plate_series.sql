begin;
do $test$
declare
 k text; x jsonb; res jsonb; v text; names text[]; found_one boolean; body text;
begin
 insert into public.players(id,telegram_id,coins) overriding system value values(-918821,-918821,99999999);
 perform set_config('n0merok.ticket_common_only','yes',true);
 foreach k in array array['civilian','taxi','police','military','motorcycle','trailer','transit','diplomatic','scooter','courier','tractor','soviet'] loop
  select array_agg(distinct case k
   when 'civilian' then left(a,1)||b||right(a,2)
   when 'taxi' then a||' '||b when 'police' then a||' '||b when 'trailer' then a||' '||b
   when 'transit' then 'Т '||b||' '||a when 'diplomatic' then b||' CD '||a
   when 'scooter' then '🛴 • '||b||a when 'courier' then '🎒 • '||b||a
   when 'soviet' then left(a,1)||' '||b||' '||right(a,2)
   else b||' '||a end) into names
   from (select (public.plate_series_parts(k,i))[1] a,(public.plate_series_parts(k,i))[2] b from generate_series(0,255)i) s;
  assert cardinality(names)=256,k;
  found_one:=false;
  for n in 1..12 loop
   res:=public.generate_player_plates(-918821,10,'common',k,'197',array['197']);
   assert jsonb_array_length(res->'items')=10;
   for x in select * from jsonb_array_elements(res->'items') loop
    v:=x->>'plate';
    assert x->>'kind'=k and (x->>'reward')::bigint>0;
    if k in ('courier','scooter') then body:=v;
    else assert right(v,4)=' 197',v; body:=left(v,-4); end if;
    if body=any(names) then found_one:=true; end if;
   end loop;
   exit when found_one;
  end loop;
  assert found_one,k;
 end loop;
 perform set_config('n0merok.daily_pattern','triple',true);
 res:=public.generate_player_plates(-918821,10,'common','civilian','*',array['77','197']);
 for x in select * from jsonb_array_elements(res->'items') loop
  assert x->>'plate' ~ '^.([0-9])\1\1.. (77|197)$',x::text;
 end loop;
end $test$;
select 'passed' as series;
rollback;
