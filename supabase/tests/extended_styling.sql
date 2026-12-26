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
 a:=a||'{"look":{"paint":1,"rim":3,"glass":2,"light":7,"spoiler":1,"kit":2,"vinyl":3,"lamps":1,"stance":2}}';
 begin
  perform public.drag_service(-904021,'drag_style',a||'{"price":0}');
  assert false;
 exception when raise_exception then assert sqlerrm like 'Цена%'; end;
 x:=public.drag_service(-904021,'drag_style',a||'{"price":250000}');
 assert x->>'coins'='450000' and jsonb_array_length(x->'owned')=9;
 x:=public.drag_service(-904021,'drag_style',a||'{"look":{"paint":0,"rim":0,"glass":0,"light":0},"price":0}');
 assert x->'look'->>'kit'='2';
 x:=public.drag_service(-904021,'drag_style',a||'{"look":{"paint":0,"rim":0,"glass":0,"light":0,"spoiler":0,"kit":0,"vinyl":0,"lamps":0,"stance":0},"price":0}');
 assert x->'look'->>'spoiler'='0';
 x:=public.drag_service(-904021,'drag_style',a||'{"price":0}');
 assert x->>'coins'='450000' and x->'look'->>'vinyl'='3';
 begin
  perform public.drag_service(-904021,'drag_style',jsonb_set(a,'{look,kit}','4')||'{"price":50000}');
  assert false;
 exception when raise_exception then assert sqlerrm like 'Проверь%'; end;
 perform public.drag_service(-904021,'drag_join',a);
 perform public.drag_service(-904022,'drag_join',b);
 perform public.drag_service(-904021,'drag_poll',a);
 x:=public.drag_service(-904022,'drag_poll',b);
 assert x->'peer'->'look'->>'lamps'='1';
 assert (x->>'tick')::int<0 and x->'peer'->>'model'='lada_niva';
 assert (select count(distinct green_at)=1 from public.drag_lanes where owner in (-904021,-904022));
 update public.drag_lanes set green_at=now()-interval '1 second' where owner in (-904021,-904022);
 perform public.drag_service(-904021,'drag_poll',a||'{"event":"press","seq":0}');
 x:=public.drag_service(-904022,'drag_poll',b);
 assert jsonb_array_length(x->'peer'->'inputs')=1;
end $$;
rollback;
