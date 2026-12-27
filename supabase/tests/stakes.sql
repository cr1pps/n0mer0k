begin;
-- Run inside a transaction and roll back. No Telegram calls.
do $$
declare c uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); j uuid:=gen_random_uuid(); k uuid:=gen_random_uuid();
 a jsonb:=jsonb_build_object('carId',c,'ticket',j);b jsonb:=jsonb_build_object('carId',d,'ticket',k); x jsonb; tok text;
begin
 insert into public.players(id,telegram_id,coins) overriding system value values(-904021,-904021,900000),(-904022,-904022,0);
 insert into public.player_car_containers(id,player_id,rarity,car_id,opened_at) values(c,-904021,'common','lada_niva',now()),(d,-904022,'common','uaz_bukhanka',now());
 update public.players set coins=200000 where id in(-904021,-904022);
 a:=a||'{"price":10000}'; b:=b||'{"price":50000}';
 perform public.drag_service(-904021,'drag_join',a);
 perform public.drag_service(-904022,'drag_join',b);
 assert public.drag_service(-904021,'drag_poll',a)->>'waiting'='true';
 perform public.drag_service(-904022,'drag_leave',b);
 assert (select coins=200000 from public.players where id=-904022);
 for i in 1..6 loop
  j:=gen_random_uuid();k:=gen_random_uuid();
  a:=a||jsonb_build_object('ticket',j); b:=b||jsonb_build_object('ticket',k,'price',10000);
  perform public.drag_service(-904021,'drag_join',a);
  perform public.drag_service(-904022,'drag_join',b);
  perform public.drag_service(-904021,'drag_poll',a);
  if i=6 then
   update public.players set coins=0 where id=-904021;
   begin
    perform public.drag_service(-904022,'drag_poll',b);
    assert false;
   exception when raise_exception then assert sqlerrm like 'Одному%'; end;
   assert not exists(select from public.drag_pots where left_ticket=k);
   exit;
  end if;
  x:=public.drag_service(-904022,'drag_poll',b);
  assert (x->>'tick')::int<0;
  assert (select sum(coins)=380000 from public.players where id in(-904021,-904022));
  assert (select public.drag_crossing(jsonb_populate_record(l,'{"spec":{"engine":2,"turbo":1,"gearbox":3},"inputs":[25,145,300,510,720,970],"nitro_at":400}'::jsonb))=1382 from public.drag_lanes l where ticket=j);
  if i=1 then
   x:=public.drag_service(-904021,'drag_poll',a||'{"event":"press","seq":0}');
   assert x->>'paid'='0';
  elsif i=2 then
   perform public.drag_service(-904022,'drag_leave',b);
   assert public.drag_service(-904021,'drag_poll',a)->>'paid'='20000';
  elsif i=3 then
   update public.drag_lanes set green_at=clock_timestamp()-interval '43 seconds' where owner in(-904021,-904022);
   perform public.drag_resolve(j);
   assert public.drag_service(-904021,'drag_poll',a)->>'paid'='10000';
  else
   update public.drag_lanes set green_at=clock_timestamp()-interval '1 second' where owner in(-904021,-904022);
   perform public.drag_service(-904021,'drag_poll',a||'{"event":"press","seq":0}');
   assert (select crossing between 3100 and 3500 from public.drag_lanes where ticket=j);
   if i=5 then update public.drag_lanes set crossing=(select crossing from public.drag_lanes where ticket=j) where ticket=k; end if;
   update public.drag_lanes set green_at=clock_timestamp()-interval '36 seconds' where owner in(-904021,-904022);
   x:=public.drag_service(-904022,'drag_poll',b);
   assert (x->>'paid')::int=case when i=4 then 0 else 10000 end;
  end if;
  perform public.drag_service(-904021,'drag_leave',a);
  perform public.drag_service(-904022,'drag_poll',b);
  assert (select sum(coins)=400000 from public.players where id in(-904021,-904022));
 end loop;
end $$;
rollback;
