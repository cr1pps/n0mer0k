-- One daily task for all players, UTC day. Only server-observed actions count.
create table public.player_daily_tasks(
 player_id bigint not null references public.players(id) on delete cascade,
 task_day date not null,
 spins bigint not null default 0 check(spins>=0),
 earned_xp bigint not null default 0 check(earned_xp>=0),
 bonuses integer not null default 0 check(bonuses>=0),
 claimed_at timestamptz,
 primary key(player_id,task_day)
);
alter table public.player_daily_tasks enable row level security;
revoke all on public.player_daily_tasks from public,anon,authenticated;
grant select,insert,update on public.player_daily_tasks to service_role;
create function public.daily_task_definition(p_day date)
returns jsonb language sql immutable security invoker set search_path='' as $$
 select case mod(mod(p_day-date '2026-12-20',7)+7,7)
 when 0 then jsonb_build_object('id','spin5','title','Первые открытия','description','Сгенерируй 5 номеров сегодня','metric','spins','target',5,'reward',25000)
 when 1 then jsonb_build_object('id','bonus1','title','Бонус дня','description','Получи бесплатный бонус за 4 часа','metric','bonuses','target',1,'reward',15000)
 when 2 then jsonb_build_object('id','xp40','title','Шаг вперёд','description','Заработай 40 XP за день','metric','xp','target',40,'reward',35000)
 when 3 then jsonb_build_object('id','spin10','title','Десятка','description','Сгенерируй 10 номеров сегодня','metric','spins','target',10,'reward',50000)
 when 4 then jsonb_build_object('id','login','title','Добро пожаловать','description','Зайди в игру сегодня','metric','login','target',1,'reward',15000)
 when 5 then jsonb_build_object('id','xp75','title','Новый опыт','description','Заработай 75 XP за день','metric','xp','target',75,'reward',50000)
 else jsonb_build_object('id','bonus2','title','Бесплатные подарки','description','Получи 2 бесплатных бонуса за 4 часа','metric','bonuses','target',2,'reward',30000)
 end
$$;
create function public.track_daily_task_progress()
returns trigger language plpgsql security invoker set search_path='' as $$
declare
 d date:=(now() at time zone 'UTC')::date;
 s bigint:=greatest(new.total_plates-old.total_plates,0);
 x bigint:=greatest(new.xp-old.xp,0);
 b integer:=case when new.four_hour_bonus_at is distinct from old.four_hour_bonus_at and new.four_hour_bonus_at is not null and (new.four_hour_bonus_at at time zone 'UTC')::date=d then 1 else 0 end;
begin
 if s>0 or x>0 or b>0 then
  insert into public.player_daily_tasks as t(player_id,task_day,spins,earned_xp,bonuses)
  values(new.id,d,s,x,b)
  on conflict(player_id,task_day) do update set spins=t.spins+excluded.spins,earned_xp=t.earned_xp+excluded.earned_xp,bonuses=t.bonuses+excluded.bonuses;
 end if;
 return new;
end; $$;
create trigger daily_task_progress after update of total_plates,xp,four_hour_bonus_at on public.players for each row execute function public.track_daily_task_progress();
create function public.daily_task_state(p_player_id bigint)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare
 d date:=(now() at time zone 'UTC')::date;
 definition jsonb:=public.daily_task_definition(d);
 t public.player_daily_tasks%rowtype;
 n bigint;
begin
 select * into t from public.player_daily_tasks where player_id=p_player_id and task_day=d;
 n:=case definition->>'metric' when 'spins' then coalesce(t.spins,0) when 'xp' then coalesce(t.earned_xp,0) when 'bonuses' then coalesce(t.bonuses,0) else 1 end;
 return definition||jsonb_build_object('day',d,'progress',least(n,(definition->>'target')::bigint),'claimed',t.claimed_at is not null,'reset_at',(d+1)::timestamp at time zone 'UTC');
end; $$;
create function public.claim_daily_task(p_player_id bigint,p_day date)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 d date:=(now() at time zone 'UTC')::date;
 task jsonb;
 balance bigint;
 paid bigint:=0;
begin
 if p_day is distinct from d then raise exception 'Daily task expired'; end if;
 select coins into strict balance from public.players where id=p_player_id for update;
 task:=public.daily_task_state(p_player_id);
 if (task->>'progress')::bigint<(task->>'target')::bigint then raise exception 'Daily task incomplete'; end if;
 insert into public.player_daily_tasks(player_id,task_day) values(p_player_id,d) on conflict do nothing;
 update public.player_daily_tasks set claimed_at=now() where player_id=p_player_id and task_day=d and claimed_at is null;
 if found then
  paid:=(task->>'reward')::bigint;
  update public.players set coins=coins+paid where id=p_player_id returning coins into balance;
 end if;
 return jsonb_build_object('task',public.daily_task_state(p_player_id),'coins',balance,'paid',paid);
end; $$;
revoke all on function public.daily_task_definition(date),public.track_daily_task_progress(),public.daily_task_state(bigint),public.claim_daily_task(bigint,date) from public,anon,authenticated;
grant execute on function public.daily_task_definition(date),public.track_daily_task_progress(),public.daily_task_state(bigint),public.claim_daily_task(bigint,date) to service_role;
