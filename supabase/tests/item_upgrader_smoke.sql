do $test$
declare p bigint; g bigint; g2 bigint; car uuid; car2 uuid; n bigint:=8000000000000000+floor(random()*100000000)::bigint; r jsonb; rq uuid:=gen_random_uuid(); s text:='NEW-UPGRADE-'||gen_random_uuid(); sw double precision; sl double precision; i integer; cid text;
begin
 begin
 insert into public.players(telegram_id,username,coins) values(n,'item_upgrade_smoke',10000) returning id into p;
 insert into public.issued_collectibles(plate) values(s||'A'),(s||'B');
 insert into public.garage(player_id,plate,rarity,reward,plate_kind) values(p,s||'A','rare',100000,'civilian') returning id into g;
 insert into public.garage(player_id,plate,rarity,reward,plate_kind) values(p,s||'B','rare',100000,'civilian') returning id into g2;
 insert into public.upgrade_plate_catalog(plate,plate_kind,rarity,reward) values(s||'C','civilian','epic',200000);
 select car_id into cid from public.car_reward_pool where rarity='common' and pool_version=3 limit 1;
 insert into public.player_car_containers(player_id,rarity,pool_version,opened_at,car_id) values(p,'common',3,now(),cid) returning id into car;
 insert into public.player_car_containers(player_id,rarity,pool_version,opened_at,car_id) values(p,'common',3,now(),cid) returning id into car2;
 execute 'set local role service_role';
 for i in 1..100 loop perform setseed(i::double precision/100); if random()<.08 then sw:=i::double precision/100; end if; perform setseed(i::double precision/100); if random()>=.55 then sl:=i::double precision/100; end if; exit when sw is not null and sl is not null; end loop;
 if sw is null or sl is null then raise exception 'Missing test seed'; end if;
 perform setseed(sw);
 r:=public.item_upgrader_try(p,'plate',g::text,40,rq);
 if not (r->>'success')::boolean or r->'prize'->>'name'<>s||'C' or exists(select 1 from public.garage where id=g) then raise exception 'Plate replacement failed %',r; end if;
 if public.item_upgrader_try(p,'plate',g::text,40,rq) is distinct from r then raise exception 'Replay failed'; end if;
 perform setseed(sl);r:=public.item_upgrader_try(p,'plate',g2::text,55,gen_random_uuid());
 if (r->>'success')::boolean or exists(select 1 from public.garage where id=g2) then raise exception 'Plate loss failed'; end if;
 perform setseed(sw);r:=public.item_upgrader_try(p,'car',car::text,8,gen_random_uuid());
 if not (r->>'success')::boolean or (r->>'paid')::bigint<>1200000 or not exists(select 1 from public.player_car_containers where id=car and upgrade_consumed_at is not null) then raise exception 'Car coin result failed %',r; end if;
 perform setseed(sl);r:=public.item_upgrader_try(p,'car',car2::text,55,gen_random_uuid());
 if (r->>'success')::boolean or jsonb_array_length(public.market_get_owned_cars(p))<>0 or public.get_player_car_collection(p)->'owned'<>'{}'::jsonb then raise exception 'Car loss failed'; end if;
 execute 'reset role';
 raise exception using errcode='ZX001',message='Rollback test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
