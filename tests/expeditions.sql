begin;
do $test$
declare p bigint:=-918823773; unit uuid:=gen_random_uuid(); a jsonb; j uuid; h int;
begin
 insert into public.players(id,telegram_id,coins,season_tickets) overriding system value values(p,p,1000,0);
 insert into public.player_car_containers(id,player_id,rarity,opened_at,car_id,pool_version)
 values(unit,p,'common',now(),'lada_2107',3);
 set local role service_role;
 a:=public.car_expedition(p,'state');
 if (a->>'trip') is not null or jsonb_array_length(a#>'{routes,legendary}')<>4 then raise exception 'state';end if;
 begin perform public.car_expedition(p,'start',unit,2);raise exception 'duration';exception when others then if sqlerrm<>'invalid_trip' then raise;end if;end;
 begin perform public.car_expedition(p,'start',gen_random_uuid(),1);raise exception 'invalid owner';exception when others then if sqlerrm<>'trip_unavailable' then raise;end if;end;
 foreach h in array array[1,4,8,12] loop
   a:=public.car_expedition(p,'start',unit,h);
   j:=(a#>>'{trip,id}')::uuid;
   if j is null or (a#>>'{trip,coins}')::int<>h*3000 then raise exception 'reward';end if;
   begin perform public.car_expedition(p,'start',unit,h);raise exception 'duplicate';exception when others then if sqlerrm<>'trip_exists' then raise;end if;end;
   begin perform public.car_expedition(p,'claim',j);raise exception 'early';exception when others then if sqlerrm<>'trip_early' then raise;end if;end;
   begin perform public.sell_owned_car(p,unit,42000);raise exception 'sale';exception when others then if sqlerrm<>'Машина в экспедиции' then raise;end if;end;
   begin insert into public.market_listings(seller_id,item_type,item_name,rarity,price,car_container_id,status) values(p,'car','Lada 2107','common',10000,unit,'active');raise exception 'listing';exception when others then if sqlerrm<>'Машина в экспедиции' then raise;end if;end;
   update public.car_expeditions set ends_at=now()-interval '1 second' where id=j;
   a:=public.car_expedition(p,'claim',j);
   if a->>'trip' is not null then raise exception 'not cleared'; end if;
   begin perform public.car_expedition(p,'claim',j);raise exception 'repeat';exception when others then if sqlerrm<>'trip_gone' then raise;end if;end;
 end loop;
 if (a#>>'{paid,coins}')::int is distinct from 76000 or (a#>>'{paid,tickets}')::int is distinct from 6 or
 (select count(*) from public.player_car_containers where player_id=p and opened_at is null and rarity='common')<>1 then raise exception 'bad payout %',a;end if;
 perform public.sell_owned_car(p,unit,42000);
end $test$;
rollback;
