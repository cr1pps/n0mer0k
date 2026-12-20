do $test$
declare p1 bigint;p2 bigint; p text:='LEADER-TEST-'||gen_random_uuid(); n bigint:=8000000000000000+floor(random()*100000000)::bigint; result jsonb; mine jsonb;
begin
 begin
 insert into public.players(telegram_id,username) values(n,'leader_smoke_one') returning id into p1;
 insert into public.players(telegram_id,username) values(n+100000001,'leader_smoke_two') returning id into p2;
 insert into public.garage(player_id,plate,rarity,reward,plate_kind,is_vault) values
 (p1,p||'A','mythic',900000000000,'civilian',false),
 (p1,p||'B','mythic',999000000000,'civilian',true),
 (p1,p||'C','epic',1000000,'civilian',false),
 (p2,p||'D','mythic',800000000000,'civilian',false);
 result:=public.best_plate_leaderboard(p1);
 select x into mine from jsonb_array_elements(result->'items') x where (x->>'mine')::boolean;
 if mine->>'plate' is distinct from p||'A' or (mine->>'reward')::bigint<>900000000000 then raise exception 'Best owned or vault protection failed'; end if;
 if (select count(*) from jsonb_array_elements(result->'items') x where (x->>'mine')::boolean)<>1 then raise exception 'Duplicate player'; end if;
 if result->'items'->0 ? 'player_id' or result->'items'->0 ? 'telegram_id' then raise exception 'Private identifier exposed'; end if;
 delete from public.garage where player_id=p1 and plate=p||'A';
 result:=public.best_plate_leaderboard(p1);
 if exists(select 1 from jsonb_array_elements(result->'items') x where x->>'plate'=p||'A') then raise exception 'Deleted plate in leaderboard'; end if;
 raise exception using errcode='ZX001',message='Rollback test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
set local role service_role;
select public.best_plate_leaderboard(0) is not null as api_role_ok;
reset role;
