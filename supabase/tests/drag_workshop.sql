begin;
-- Run inside a transaction and roll back. No Telegram calls.
do $$
declare c uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); j uuid:=gen_random_uuid(); k uuid:=gen_random_uuid();
 a jsonb:=jsonb_build_object('carId',c,'ticket',j);b jsonb:=jsonb_build_object('carId',d,'ticket',k); x jsonb; tok text;
begin
 insert into public.players(id,telegram_id,coins) overriding system value values(-904021,-904021,900000),(-904022,-904022,0);
 insert into public.player_car_containers(id,player_id,rarity,car_id,opened_at) values(c,-904021,'common','lada_niva',now()),(d,-904022,'common','uaz_bukhanka',now());
 x:=public.drag_service(-904021,'drag_style',a||'{"look":{"paint":1,"rim":3,"glass":2,"light":7},"price":200000}');
 assert x->>'coins'='700000';
 x:=public.drag_service(-904021,'drag_style',a||'{"look":{"paint":1,"rim":3,"glass":2,"light":7},"price":0}');
 assert x->>'coins'='700000';
 x:=public.drag_service(-904021,'drag_part',a||'{"part":"engine","level":1,"price":100000}');
 x:=public.drag_service(-904021,'drag_part',a||'{"part":"engine","level":2,"price":300000}');
 assert x->>'coins'='300000';
 tok:=public.drag_service(-904021,'drag_invoice',a||'{"part":"engine"}')->>'payload';
 assert not public.drag_payment(tok,-904022,'XTR',49,'test');
 assert not public.drag_payment(tok,-904021,'XTR',9,'test');
 assert public.drag_payment(tok,-904021,'XTR',49,'test');
 assert public.drag_payment(tok,-904021,'XTR',49,null,'test-1');
 assert public.drag_payment(tok,-904021,'XTR',49,null,'test-1');
 assert not public.drag_payment(tok,-904021,'XTR',49,null,'test-2');
 assert public.drag_service(-904021,'drag_info',a)->'spec'->>'engine'='3';
 tok:=public.drag_service(-904021,'drag_invoice',a||'{"part":"nitro"}')->>'payload';
 assert public.drag_payment(tok,-904021,'XTR',9,'test');
 assert public.drag_payment(tok,-904021,'XTR',9,null,'test-3');
 assert public.drag_payment(tok,-904021,'XTR',9,null,'test-3');
 assert public.drag_service(-904021,'drag_info',a)->>'fuel'='5';
 for i in 1..5 loop
  x:=jsonb_build_object('run',gen_random_uuid());
  perform public.drag_service(-904021,'drag_use',a||x);
  assert (public.drag_service(-904021,'drag_use',a||x)->>'fuel')::int=5-i;
 end loop;
 begin
  perform public.drag_service(-904021,'drag_use',a||jsonb_build_object('run',gen_random_uuid()));
  assert false;
 exception when raise_exception then assert sqlerrm='Нет нитро'; end;
 perform public.drag_service(-904021,'drag_join',a);
 perform public.drag_service(-904022,'drag_join',b);
 perform public.drag_service(-904021,'drag_poll',a);
 x:=public.drag_service(-904022,'drag_poll',b);
 assert (x->>'tick')::int<0 and x->'peer'->>'model'='lada_niva';
 assert (select count(distinct green_at)=1 from public.drag_lanes where owner in (-904021,-904022));
 update public.drag_lanes set green_at=now()-interval '1 second' where owner in (-904021,-904022);
 perform public.drag_service(-904021,'drag_poll',a||'{"event":"press","seq":0}');
 x:=public.drag_service(-904022,'drag_poll',b);
 assert jsonb_array_length(x->'peer'->'inputs')=1;
end $$;
rollback;
