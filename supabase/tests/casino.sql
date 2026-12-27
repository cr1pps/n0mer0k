begin;
do $$
declare x jsonb; y jsonb; a jsonb; g text;
begin
 insert into public.players(id,telegram_id,coins) overriding system value values(-914022,-914022,20000);
 assert public.casino_service(-914022,null)->'history'='[]'::jsonb;
 assert (select sum(public.casino_multiplier('wheel','red',array[i]))=36 and sum(public.casino_multiplier('wheel','black',array[i]))=36 and sum(public.casino_multiplier('wheel','zero',array[i]))=36 from generate_series(0,36)i);
 assert (select sum(public.casino_multiplier('dice','low',array[i,j]))=34.5 and sum(public.casino_multiplier('dice','seven',array[i,j]))=34.2 and sum(public.casino_multiplier('dice','high',array[i,j]))=34.5 from generate_series(1,6)i,generate_series(1,6)j);
 assert (select sum(public.casino_multiplier('slots','spin',array[i,j,k]))=120 from generate_series(0,4)i,generate_series(0,4)j,generate_series(0,4)k);
 foreach g in array array['wheel','dice','slots'] loop
  a:=jsonb_build_object('roundId',gen_random_uuid(),'game',g,'stake',1000,'choice',case g when 'wheel' then 'red' when 'dice' then 'low' else 'spin' end);
  x:=public.casino_service(-914022,a);
  y:=public.casino_service(-914022,a);
  assert x=y;
  begin perform public.casino_service(-914022,a||'{"stake":5000}'); assert false;
  exception when raise_exception then assert sqlerrm='Раунд уже сыгран'; end;
 end loop;
 assert (select count(*)=3 and sum(paid-stake)+20000=(x->>'coins')::bigint from public.casino_rounds where owner=-914022);
 update public.players set coins=0 where id=-914022;
 begin perform public.casino_service(-914022,a||jsonb_build_object('roundId',gen_random_uuid())); assert false;
 exception when raise_exception then assert sqlerrm='Недостаточно игровых рублей'; end;
 begin perform public.casino_service(-914022,a||'{"stake":-1000}'); assert false;
 exception when raise_exception then assert sqlerrm='Проверь игру и ставку'; end;
 assert not has_function_privilege('authenticated','public.casino_service(bigint,jsonb)','EXECUTE');
end $$;
select 'passed' as casino;
rollback;
