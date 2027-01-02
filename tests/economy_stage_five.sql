begin;
do $test$
declare p bigint:=-918827451; unit uuid:=gen_random_uuid(); r jsonb; opts jsonb;
begin
 insert into public.players(id,telegram_id,coins) overriding system value values(p,p,500000);
 insert into public.player_car_containers(id,player_id,rarity,opened_at,car_id,pool_version) values(unit,p,'common',now(),'lada_2107',3);
 set local role service_role;
 opts:=jsonb_build_object('carId',unit,'look','{"paint":0,"glass":0,"rim":0,"light":0,"vinyl":6,"lamps":5}'::jsonb,'price',100000);
 r:=public.drag_service(p,'drag_style',opts);
 if (r->>'coins')::bigint is distinct from 400000 then raise exception 'styling';end if;
 r:=public.drag_service(p,'drag_style',opts||'{"price":0}'::jsonb);
 if (r->>'coins')::bigint is distinct from 400000 then raise exception 'repeat';end if;
 r:=public.sell_owned_car(p,unit,42000);
 if (r->>'coins')::bigint is distinct from 442000 then raise exception 'buyback'; end if;
 r:=public.generate_player_plates(p,10,'common','civilian','*',array['77','78']);
 if (r->>'spent')::int is distinct from 40000 or jsonb_array_length(r->'items')<>10 then raise exception 'spin'; end if;
end $test$;
rollback;
