-- Change only the 31-day New Year prize; preserve eligibility and protection.
do $patch$
declare src text; next_src text;
begin
 select pg_get_functiondef('public.claim_new_year_daily_reward(bigint,date)'::regprocedure) into strict src;
 if strpos(src,'new_year_2027_31days')=0 or (length(src)-length(replace(src,'Ё2027ЁЁ 77','')))/length('Ё2027ЁЁ 77')<>2 then
  raise exception 'Unexpected New Year prize function';
 end if;
 next_src:=replace(src,'Ё2027ЁЁ 77','НГ2027 77');
 execute next_src;
end; $patch$;
update public.garage set plate='НГ2027 77' where seasonal_event_id='new_year_2027_31days' and plate='Ё2027ЁЁ 77';
