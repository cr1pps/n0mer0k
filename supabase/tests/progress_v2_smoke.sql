do $test$
declare pid bigint; tid bigint:=8000000000000000+floor(random()*100000000)::bigint; first jsonb; second jsonb; r jsonb; before_coins bigint;
begin
 if public.progress_level(0)<>1 or public.progress_level(99)<>1 or public.progress_level(100)<>2 or public.progress_level(220)<>3 or public.progress_level(760)<>6 then raise exception 'Curve test failed'; end if;
 begin
  insert into public.players(telegram_id,username,total_plates,coins,xp,level) values(tid,'progress_v2_smoke',250,10000000,0,1) returning id,coins into pid,before_coins;
  first:=public.player_achievement_snapshot(pid);
  if (first->>'reward')::bigint<=0 or not coalesce((first->'player'->'achievements'->>'collector_250')::boolean,false) then raise exception 'Milestone not rewarded'; end if;
  second:=public.player_achievement_snapshot(pid);
  if (second->>'reward')::bigint<>0 then raise exception 'Duplicate milestone reward'; end if;
  r:=public.apply_player_progress(pid,0,100,0,'{}');
  if (r->>'level')::integer<>2 or (r->>'level_reward')::bigint<>25000 then raise exception 'Level reward incorrect'; end if;
  raise exception using errcode='ZX001',message='Rollback test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
