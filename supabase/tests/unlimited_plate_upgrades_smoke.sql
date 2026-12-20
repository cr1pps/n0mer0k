do $test$
declare p bigint; g1 bigint; g2 bigint; s text:='UNLIMITED-TEST-'||gen_random_uuid(); q1 uuid:=gen_random_uuid(); q2 uuid:=gen_random_uuid(); r1 jsonb; r2 jsonb;
begin
 begin
 insert into public.players(telegram_id,username) values(8000000000000000+floor(random()*100000000)::bigint,'upgrade_unlimited_smoke') returning id into p;
 insert into public.issued_collectibles(plate) values(s||'A'),(s||'B');
 insert into public.garage(player_id,plate,rarity,reward,plate_kind) values(p,s||'A','mythic',4000000,'civilian') returning id into g1;
 insert into public.garage(player_id,plate,rarity,reward,plate_kind) values(p,s||'B','mythic',4000000,'civilian') returning id into g2;
 r1:=public.try_plate_upgrade(p,g1,40,q1);
 if not (public.plate_upgrade_state(p)->>'available')::boolean then raise exception 'First attempt blocked next attempt'; end if;
 r2:=public.try_plate_upgrade(p,g2,70,q2);
 if (select count(*) from public.plate_upgrade_attempts where player_id=p)<>2 then raise exception 'Two upgrades not recorded'; end if;
 if public.try_plate_upgrade(p,g1,40,q1) is distinct from r1 then raise exception 'Retry not idempotent'; end if;
 begin perform public.try_plate_upgrade(p,g1,40,gen_random_uuid()); raise exception using errcode='ZX002',message='Same instance accepted twice'; exception when sqlstate 'P0001' then null; end;
 if public.plate_upgrade_state(p)->'last' is null then raise exception 'Missing result'; end if;
 raise exception using errcode='ZX001',message='Rollback test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
