-- Rank original drop values rather than upgraded values.
create or replace function public.best_plate_leaderboard(p_player_id bigint)
returns jsonb language sql stable security invoker set search_path='' as $$
 with best as (
 select distinct on(g.player_id) g.player_id,g.plate,g.rarity,coalesce(a.old_reward,g.reward) reward,g.plate_kind,g.id
 from public.garage g left join public.plate_upgrade_attempts a on a.plate_id=g.id
 where g.reward>0 and not coalesce(g.is_vault,false) and g.seasonal_event_id is null
 order by g.player_id,coalesce(a.old_reward,g.reward) desc,g.id
 ), ranked as (
 select row_number() over(order by b.reward desc,b.id) place,coalesce(nullif(left(trim(p.username),32),''),'Игрок') username,b.plate,b.rarity,b.reward,b.plate_kind,b.player_id=p_player_id mine
 from best b join public.players p on p.id=b.player_id
 )
 select jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(r) order by place) from ranked r where place<=100),'[]'::jsonb),'my_place',(select place from ranked where mine))
$$;
-- Daily beauty rating: score the visible combination, not the monetary upgrade.
create function public.daily_beauty_leaderboard(p_player_id bigint)
returns jsonb language sql stable security invoker set search_path='' as $$
 with scored as (
 select g.id,g.player_id,g.plate,g.rarity,g.plate_kind,coalesce(a.old_reward,g.reward) reward,
 public.plate_combo_score(case when g.plate_kind in ('scooter','courier') then g.plate else regexp_replace(g.plate,' [0-9]{2,3}$','') end,coalesce(substring(g.plate from ' ([0-9]{2,3})$'),''),g.plate_kind) beauty
 from public.garage g left join public.plate_upgrade_attempts a on a.plate_id=g.id
 where g.reward>0 and not coalesce(g.is_vault,false) and g.seasonal_event_id is null and g.created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'
 ), best as (
 select distinct on(player_id) * from scored order by player_id,beauty desc,reward desc,id
 ), ranked as (
 select row_number() over(order by b.beauty desc,b.reward desc,b.id) place,coalesce(nullif(left(trim(p.username),32),''),'Игрок') username,b.plate,b.rarity,b.reward,b.plate_kind,b.beauty,b.player_id=p_player_id mine from best b join public.players p on p.id=b.player_id
 )
 select jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(r) order by place) from ranked r where place<=100),'[]'::jsonb),'my_place',(select place from ranked where mine))
$$;
revoke all on function public.daily_beauty_leaderboard(bigint) from public,anon,authenticated;
grant execute on function public.daily_beauty_leaderboard(bigint) to service_role;
-- Login streak counts collected rewards on consecutive UTC days.
create table public.login_streaks(player_id bigint primary key references public.players(id) on delete cascade,last_day date not null,streak integer not null check(streak>0));
alter table public.login_streaks enable row level security;
revoke all on public.login_streaks from public,anon,authenticated;
grant select,insert,update on public.login_streaks to service_role;
create function public.login_streak_state(p_player_id bigint)
returns jsonb language sql stable security invoker set search_path='' as $$
 with d as (select (now() at time zone 'UTC')::date today),
 s as (select d.today,coalesce(l.last_day=d.today,false) claimed,case when l.last_day=d.today then l.streak when l.last_day=d.today-1 then l.streak+1 else 1 end day_number from d left join public.login_streaks l on l.player_id=p_player_id)
 select jsonb_build_object('day',today,'claimed',claimed,'streak',day_number,'reward',5000+least(day_number-1,11)*2000) from s
$$;
create function public.claim_login_streak(p_player_id bigint,p_day date)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare s jsonb; balance bigint; paid bigint:=0;
begin
 if p_day is distinct from (now() at time zone 'UTC')::date then raise exception 'Day expired'; end if;
 select coins into strict balance from public.players where id=p_player_id for update;
 s:=public.login_streak_state(p_player_id);
 if not (s->>'claimed')::boolean then
  paid:=(s->>'reward')::bigint;
  insert into public.login_streaks(player_id,last_day,streak) values(p_player_id,p_day,(s->>'streak')::integer)
  on conflict(player_id) do update set last_day=excluded.last_day,streak=excluded.streak;
  update public.players set coins=coins+paid where id=p_player_id returning coins into balance;
 end if;
 return jsonb_build_object('state',public.login_streak_state(p_player_id),'coins',balance,'paid',paid);
end; $$;
revoke all on function public.login_streak_state(bigint),public.claim_login_streak(bigint,date) from public,anon,authenticated;
grant execute on function public.login_streak_state(bigint),public.claim_login_streak(bigint,date) to service_role;
