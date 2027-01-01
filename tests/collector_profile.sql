begin;
set local role service_role;
do $$
declare
 a bigint:=-8887911; b bigint:=a-1; lot uuid; d jsonb;
begin
 insert into public.players(id,telegram_id,coins) overriding system value values(a,a,1000),(b,b,20);
 insert into public.garage(id,player_id,plate,plate_kind,rarity,reward,is_vault) overriding system value
 values(a,a,'А777МР 97','civilian','common',1700,false),(b,b,'О123ОО 77','civilian','common',800,false),
 (a-2,a,'К010КК 99','civilian','rare',5000,true),(a-3,a,'М123ОО 77','civilian','common',350,false);
 insert into public.player_car_containers(player_id,rarity,car_id,pool_version,opened_at) values(a,'common','lada_2107',3,now()),(a,'common','lada_2107',3,now());
 insert into public.market_listings(seller_id,item_type,item_name,rarity,plate_id,price)
 values(a,'plate','М123ОО 77','common',a-3,15000) returning id into lot;
 if public.market_get_profile(b,lot)->'showcase' is distinct from 'null'::jsonb then raise exception 'default public';end if;
 d:=public.market_get_profile(a,null)->'showcase';
 if d->>'plateSum' is distinct from '7050' or d->>'carSum' is distinct from '240000' or d->>'carsOwned'<>'2' or jsonb_array_length(d->'plates')<>2 then raise exception 'totals %',d;end if;
 begin perform public.save_collector_profile(a,null,array[b],'start',true);raise exception 'foreign' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform public.save_collector_profile(a,null,array[a-2],'start',true);raise exception 'vault' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform public.save_collector_profile(a,'onyx_gt',array[a],'start',true);raise exception 'car' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform public.save_collector_profile(a,null,array[a],'legend',true);raise exception 'title' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform public.save_collector_profile(a,null,array[a,a],'start',true);raise exception 'duplicates' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 d:=public.save_collector_profile(a,'lada_2107',array[a],'lucky',true)->'showcase';
 if d->>'car' is distinct from 'lada_2107' then raise exception 'save';end if;
 d:=public.market_get_profile(b,lot)->'showcase';
 if d->'featured'->0->>'plate' is distinct from 'А777МР 97' or d->>'title'<>'lucky' or d ?| array['plates','cars','xp','vaultCount','plateSum','carSum'] or (d->'featured'->0) ?| array['id','reward'] then raise exception 'privacy %',d;end if;
 update public.garage set is_vault=true where id=a;
 update public.player_car_containers set upgrade_consumed_at=now() where player_id=a;
 d:=public.market_get_profile(b,lot)->'showcase';
 if d->>'car' is not null or jsonb_array_length(d->'featured')<>0 or d->>'title'<>'start' then raise exception 'stale';end if;
 perform public.save_collector_profile(a,null,'{}','start',false);
 if public.market_get_profile(b,lot)->'showcase' is distinct from 'null'::jsonb then raise exception 'hide';end if;
end $$;
rollback;
