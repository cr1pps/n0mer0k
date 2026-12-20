do $test$
declare pid bigint; d date:=(now() at time zone 'UTC')::date; t jsonb; r jsonb; initial_coins bigint; v bigint; 
begin
 if (select count(distinct public.daily_task_definition(date '2026-12-20'+i)->>'id') from generate_series(0,6)i)<>7 then raise exception 'Rotation incorrect'; end if;
 begin
  insert into public.players(telegram_id,username) values(8000000000000000+floor(random()*100000000)::bigint,'daily_task_smoke') returning id into pid;
  t:=public.daily_task_state(pid);
  if (t->>'metric')<>'login' then
   begin perform public.claim_daily_task(pid,d); raise exception using errcode='ZX002',message='Premature claim accepted'; exception when sqlstate 'P0001' then null; end;
  end if;
  perform public.apply_player_progress(pid,0,100,10,'{}');
  update public.players set four_hour_bonus_at=now() where id=pid;
  if not exists(select 1 from public.player_daily_tasks where player_id=pid and task_day=d and spins=10 and earned_xp=100 and bonuses=1) then raise exception 'Tracking failed'; end if;
  update public.players set four_hour_bonus_at=now()+interval '1 second' where id=pid;
  select coins into initial_coins from public.players where id=pid;
  r:=public.claim_daily_task(pid,d); v:=(r->>'paid')::bigint;
  if v<=0 or (r->>'coins')::bigint<>initial_coins+v or not (r->'task'->>'claimed')::boolean then raise exception 'Reward failed'; end if;
  r:=public.claim_daily_task(pid,d);
  if (r->>'paid')::bigint<>0 or (r->>'coins')::bigint<>initial_coins+v then raise exception 'Duplicate reward'; end if;
  begin perform public.claim_daily_task(pid,d-1); raise exception using errcode='ZX002',message='Expired claim accepted'; exception when sqlstate 'P0001' then null; end;
  raise exception using errcode='ZX001',message='Rollback test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
