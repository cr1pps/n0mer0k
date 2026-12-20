-- Economy 2.0: new rewards only; preserve balances, earned achievements and owned assets.
alter table public.players alter column coins set default 50000;
create or replace function public.spin_prices()
returns jsonb language sql stable set search_path='' as $$
 select jsonb_object_agg(rarity,jsonb_build_object('cost',cost,'base',base))
 from (values
 ('common',4500,450),('uncommon',16000,2000),('rare',45000,8000),
 ('superrare',100000,20000),('epic',180000,32000),
 ('legendary',900000,170000),('mythic',2400000,500000)
 ) p(rarity,cost,base)
$$;
update public.car_container_prices set coins=case rarity when 'common' then 120000 when 'rare' then 650000 when 'epic' then 3000000 when 'legendary' then 12000000 else coins end;
do $patch$
declare src text; v text; f regprocedure; old_rewards jsonb;
begin
 f:='public.generate_player_plates(bigint,integer,text,text,text,text[])'::regprocedure;
 select pg_get_functiondef(f) into strict src;
 if strpos(src,'array[70,18,7,3,1.5,0.45,0.05]')=0 or strpos(src,'coins = coins + 30000')=0 or strpos(src,'xp_rewards integer[] := array[5,10,20,35,60,120,250]')=0 then raise exception 'Unexpected generator'; end if;
 src:=replace(src,'array[70,18,7,3,1.5,0.45,0.05]','array[82,13,3.8,0.9,0.25,0.045,0.005]');
 src:=replace(src,'coins = coins + 30000','coins = coins + 18000');
 -- Make free-play progression proportional to investment, retaining existing XP and levels.
 src:=replace(src,'xp_rewards integer[] := array[5,10,20,35,60,120,250]','xp_rewards integer[] := array[5,8,15,25,40,75,150]');
 execute src;
 for f,v in select * from (values ('public.claim_daily_bonus(bigint)'::regprocedure,'50000:30000'),('public.claim_four_hour_bonus(bigint)'::regprocedure,'150000:15000')) q(f,v) loop
  select pg_get_functiondef(f) into strict src;
  if strpos(src,'reward_amount bigint := '||split_part(v,':',1)||';')=0 then raise exception 'Unexpected bonus function %',f; end if;
  execute replace(src,'reward_amount bigint := '||split_part(v,':',1)||';','reward_amount bigint := '||split_part(v,':',2)||';');
 end loop;
 f:='public.apply_player_progress(bigint,bigint,bigint,bigint,text[])'::regprocedure;
 select pg_get_functiondef(f) into strict src;
 if strpos(src,'* 25000;')=0 or strpos(src,'"first_roll":10000')=0 then raise exception 'Unexpected progression'; end if;
 src:=replace(src,'* 25000;','* 8000;');
 src:=replace(src,'Every level crossed grants 25,000 coins.','Every level crossed grants 8,000 coins.');
 old_rewards:='{"first_roll":10000,"collector_10":25000,"collector_100":100000,"rare_find":15000,"epic_find":50000,"legendary_find":150000,"mythic_find":500000,"millionaire":100000,"level_5":50000,"garage_10":30000}'::jsonb;
 for v in select jsonb_object_keys(old_rewards) loop
  if strpos(src,'"'||v||'":'||(old_rewards->>v))=0 then raise exception 'Unexpected achievement %',v; end if;
  src:=replace(src,'"'||v||'":'||(old_rewards->>v),'"'||v||'":'||round((old_rewards->>v)::numeric*.6)::bigint);
 end loop;
 execute src;
 f:='public.player_achievement_snapshot(bigint)'::regprocedure;
 select pg_get_functiondef(f) into strict src;
 if strpos(src,') as t(id,category,title,description,metric,target,reward,icon,legacy)')=0 then raise exception 'Unexpected achievement catalog'; end if;
 src:=replace(src,'reward_total:=reward_total+row_goal.reward;','reward_total:=reward_total+round(row_goal.reward::numeric*.6)::bigint;');
 src:=replace(src,'''reward'',row_goal.reward,','''reward'',round(row_goal.reward::numeric*.6)::bigint,');
 execute src;
 -- Keep the currently advertised daily task unchanged; rebalance future tasks.
 f:='public.daily_task_definition(date)'::regprocedure;
 select pg_get_functiondef(f) into strict src;
 if strpos(src,'select case mod(mod(p_day-date ''2026-12-20'',7)+7,7)')=0 then raise exception 'Unexpected daily task rotation'; end if;
 -- Preserve the existing seven task IDs and targets; adjust rewards after rollout day.
 src:=replace(src,'select case mod(mod(p_day-date ''2026-12-20'',7)+7,7)','with original as (select case mod(mod(p_day-date ''2026-12-20'',7)+7,7)');
 src:=replace(src,chr(10)||' end'||chr(10),chr(10)||' end as task)'||chr(10)||' select case when p_day<=date ''2026-12-20'' then task else task||jsonb_build_object(''reward'',case task->>''id'' when ''spin5'' then 20000 when ''bonus1'' then 10000 when ''xp40'' then 25000 when ''spin10'' then 35000 when ''login'' then 10000 when ''xp75'' then 35000 else 20000 end) end from original'||chr(10));
 if strpos(src,'from original')=0 then raise exception 'Daily task patch incomplete'; end if;
 execute src;
end; $patch$;
