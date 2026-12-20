do $test$
declare p bigint; g bigint; sid bigint; n bigint:=8000000000000000+floor(random()*100000000)::bigint; b bigint; r jsonb; box uuid; paid_box uuid; car uuid; pool record;
begin
 if public.season_rollover() then raise exception 'Unexpected immediate reset'; end if;
 begin
 insert into public.players(telegram_id,username,coins,level,xp,vip_until) values(n,'season_smoke',900000,50,28420,now()+interval '30 days') returning id into p;
 select id into sid from public.game_seasons where closed_at is null;
 update public.players set total_plates=5 where id=p;
 r:=public.season_pass_claim(p,sid,1);
 if (r->>'paid')::bigint<>5000 or (public.season_pass_claim(p,sid,1)->>'paid')::bigint<>0 then raise exception 'Pass duplicate'; end if;
 r:=public.prestige_claim(p,0);
 if (r->'state'->>'rank')::int<>1 or (r->'player'->>'level')::int<>1 or (r->'player'->>'xp')::int<>0 then raise exception 'Prestige failed'; end if;
 r:=public.apply_player_progress(p,0,100,0,'{}');
 if (r->>'xp')::bigint<>103 then raise exception 'Prestige XP bonus failed'; end if;
 insert into public.garage(player_id,plate,rarity,reward,plate_kind) values(p,'SEASON-TEST-'||gen_random_uuid(),'rare',100000,'civilian') returning id into g;
 select coins into b from public.players where id=p;
 r:=public.sell_player_plate(p,g);
 if (r->>'coins')::bigint<>b+102000 then raise exception 'Prestige sale bonus failed'; end if;
 insert into public.garage(player_id,plate,rarity,reward,plate_kind) values(p,'SEASON-RESET-'||gen_random_uuid(),'mythic',900000000000,'civilian') returning id into g;
 insert into public.player_car_containers(player_id,rarity,pool_version) values(p,'common',3) returning id into box;
 insert into public.player_car_containers(player_id,rarity,pool_version) values(p,'common',3) returning id into paid_box;
 insert into public.car_star_orders(payload,player_id,telegram_id,rarity,amount,container_id,pool_version,status,paid_at,charge_id) values('car:'||gen_random_uuid(),p,n,'common',15,paid_box,3,'paid',now(),'test-charge-'||gen_random_uuid());
 select car_id,rarity,pool_version into pool from public.car_reward_pool where rarity='legendary' and pool_version=3 limit 1;
 insert into public.player_car_containers(player_id,rarity,pool_version,opened_at,car_id) values(p,pool.rarity,pool.pool_version,now(),pool.car_id) returning id into car;
 -- Simulate the deadline within a subtransaction: all live changes are rolled back.
 update public.game_seasons set starts_at=now()-interval '13 days',ends_at=now()-interval '1 second' where id=sid;
 if not public.season_rollover() then raise exception 'Rollover blocked'; end if;
 if exists(select 1 from public.garage where id=g) or exists(select 1 from public.player_car_containers where id=box) then raise exception 'Season cleanup incomplete'; end if;
 if not exists(select 1 from public.player_car_containers where id=paid_box) or not exists(select 1 from public.player_car_containers where id=car and trade_locked_until>now()+interval '47 hours') then raise exception 'Permanent car protection failed'; end if;
 if not exists(select 1 from public.players where id=p and coins=50000 and xp=0 and level=1 and prestige_rank=1 and vip_until>now()) then raise exception 'Season player preservation failed'; end if;
 if not exists(select 1 from public.season_hall where season_id=sid and player_id=p) then raise exception 'Hall of fame missing'; end if;
 raise exception using errcode='ZX001',message='Rollback test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
set local role service_role;
select public.season_state(0) is not null;
reset role;
