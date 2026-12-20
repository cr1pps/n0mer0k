do $test$
declare p1 bigint;p2 bigint;g1 bigint;g2 bigint; p text:='RECYCLE-TEST-'||gen_random_uuid(); n bigint:=8000000000000000+floor(random()*100000000)::bigint; r jsonb; rq uuid:=gen_random_uuid(); s double precision; i integer;
begin
 begin
 insert into public.players(telegram_id,username) values(n,'recycle_smoke') returning id into p1;
 insert into public.players(telegram_id,username) values(n+100000001,'recycle_smoke_other') returning id into p2;
 insert into public.issued_collectibles(plate) values(p);
 insert into public.garage(player_id,plate,rarity,reward,plate_kind) values(p1,p,'mythic',4000000,'civilian') returning id into g1;
 -- A sale/transfer between accounts must not free a live combination.
 update public.garage set player_id=p2 where id=g1;
 if not exists(select 1 from public.issued_collectibles where plate=p) then raise exception 'Transfer released registry'; end if;
 update public.garage set player_id=p1 where id=g1;
 -- Deterministically choose a PRNG seed that produces a failed 7% roll.
 for i in 1..100 loop
  s:=i::double precision/100; perform setseed(s); exit when random()>=.07;
 end loop;
 perform setseed(s);
 r:=public.try_plate_upgrade(p1,g1,7,rq);
 if (r->>'success')::boolean or (r->>'new_reward')::bigint<>0 or exists(select 1 from public.garage where id=g1) or exists(select 1 from public.issued_collectibles where plate=p) then raise exception 'Failed upgrade not recycled'; end if;
 if public.try_plate_upgrade(p1,g1,7,rq) is distinct from r then raise exception 'Retry not idempotent'; end if;
 insert into public.issued_collectibles(plate) values(p);
 insert into public.garage(player_id,plate,rarity,reward,plate_kind) values(p2,p,'mythic',4000000,'civilian') returning id into g2;
 if not exists(select 1 from jsonb_array_elements(public.plate_upgrade_state(p2)->'plates') x where (x->>'id')::bigint=g2) then raise exception 'New instance cannot upgrade'; end if;
 perform public.sell_player_plate(p2,g2);
 if exists(select 1 from public.issued_collectibles where plate=p) then raise exception 'Sold plate not released'; end if;
 raise exception using errcode='ZX001',message='Rollback test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
