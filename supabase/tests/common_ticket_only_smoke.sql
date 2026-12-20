do $test$
declare p bigint; n bigint:=8000000000000000+floor(random()*100000000)::bigint; r jsonb; i integer;
begin
 begin
 insert into public.players(telegram_id,username,coins,season_tickets) values(n,'common_ticket_smoke',10000000,30) returning id into p;
 insert into public.player_luck_progress(player_id,total_spins) values(p,499) on conflict(player_id) do update set total_spins=499;
 for i in 1..30 loop
 r:=public.generate_ticket_plate(p,gen_random_uuid(),'civilian','77',array['77'],case when i%2=0 then (now() at time zone 'UTC')::date else null end);
 if r->'items'->0->>'rarity'<>'common' or (r->>'spent')::bigint<>0 then raise exception 'Ticket rarity/cost violation'; end if;
 end loop;
 if (select season_tickets from public.players where id=p)<>0 then raise exception 'Ticket balance mismatch'; end if;
 r:=public.generate_player_plates(p,1,'mythic','civilian','77',array['77']);
 if r->'items'->0->>'rarity'<>'mythic' or (r->>'spent')::bigint<=0 then raise exception 'Paid rarity changed'; end if;
 raise exception using errcode='ZX001',message='Rollback test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
