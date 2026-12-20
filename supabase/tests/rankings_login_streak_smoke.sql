do $test$
declare p bigint; g bigint; n bigint:=8000000000000000+floor(random()*100000000)::bigint; s text:='А777АА 77'; b jsonb; r jsonb; d date:=(now() at time zone 'UTC')::date;
begin
 begin
 insert into public.players(telegram_id,username) values(n,'spring_patch_smoke') returning id into p;
 insert into public.garage(player_id,plate,rarity,reward,plate_kind,is_vault) values(p,s,'mythic',900000000000,'civilian',false) returning id into g;
 insert into public.plate_upgrade_attempts(request_id,player_id,plate_id,plate,chance,success,old_reward,new_reward) values(gen_random_uuid(),p,g,s,7,true,180000000000,900000000000);
 b:=public.best_plate_leaderboard(p);
 if not exists(select 1 from jsonb_array_elements(b->'items') x where (x->>'mine')::boolean and (x->>'reward')::bigint=180000000000) then raise exception 'Original value mismatch'; end if;
 if not exists(select 1 from jsonb_array_elements(public.daily_beauty_leaderboard(p)->'items') x where (x->>'mine')::boolean) then raise exception 'Beauty ranking mismatch'; end if;
 r:=public.claim_login_streak(p,d);
 if (r->>'paid')::bigint<>5000 or (public.claim_login_streak(p,d)->>'paid')::bigint<>0 then raise exception 'Streak duplicate'; end if;
 update public.login_streaks set last_day=d-1 where player_id=p;
 if (public.login_streak_state(p)->>'streak')::int<>2 or (public.claim_login_streak(p,d)->>'paid')::bigint<>7000 then raise exception 'Streak growth'; end if;
 raise exception using errcode='ZX001',message='Rollback test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
set local role service_role;
select public.best_plate_leaderboard(0) is not null,public.daily_beauty_leaderboard(0) is not null,public.login_streak_state(0) is not null;
reset role;
