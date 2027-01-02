begin;
do $test$
declare uid uuid:=gen_random_uuid(); p bigint:=-918823771; bal bigint;
begin
 insert into public.players(id,telegram_id,coins) overriding system value values(p,p,1000);
 insert into public.player_car_containers(id,player_id,rarity,opened_at,car_id,pool_version) values(uid,p,'common',now(),'lada_2107',3);
 set local role service_role;
 begin perform public.sell_owned_car(p-1,uid,42000);raise exception 'foreign sale';exception when others then if sqlerrm<>'unavailable' then raise;end if;end;
 begin perform public.sell_owned_car(p,uid,1);raise exception 'wrong amount';exception when others then if sqlerrm<>'price' then raise;end if;end;
 perform public.sell_owned_car(p,uid,42000);
 begin perform public.sell_owned_car(p,uid,42000);raise exception 'double sale';exception when others then if sqlerrm<>'unavailable' then raise;end if;end;
 select coins into bal from public.players where id=p;
 if bal is distinct from 43000 then raise exception 'bad balance %',bal;end if;
end $test$;
rollback;
