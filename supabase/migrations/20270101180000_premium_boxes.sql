-- Move seasonal boxes to the paid track. Already granted boxes remain usable.
set local lock_timeout='4s';
select pg_advisory_xact_lock(20261220,1610);
CREATE OR REPLACE FUNCTION public.season_bonus_rewards(t integer)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 select jsonb_build_object(
 'tickets',case t when 5 then 4 when 10 then 6 when 15 then 8 when 20 then 8 when 25 then 10 when 30 then 12 else 0 end,
 'premium_box',case when t in (5,10) then 'silver' when t in (15,20) then 'gold' when t in (25,30) then 'final' end)
$function$;
CREATE OR REPLACE FUNCTION public.season_pass_claim(p bigint, sid bigint, t integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare amount integer; goal integer; b bigint; paid bigint:=0; tickets integer:=0;
begin
 perform 1 from public.players where id=p for update;
 if not found or not exists(select 1 from public.game_seasons where id=sid and closed_at is null and ends_at>now()) then raise exception 'Сезон завершён'; end if;
 select target,reward into strict goal,amount from public.season_pass_tiers() where tier=t;
 if coalesce((select spins from public.season_progress where season_id=sid and player_id=p),0)<goal then raise exception 'Цель не выполнена'; end if;
 insert into public.season_pass_claims(season_id,player_id,tier) values(sid,p,t) on conflict do nothing;
 if found then
  paid:=amount;tickets:=(public.season_bonus_rewards(t)->>'tickets')::int;
  update public.players set coins=coins+paid,season_tickets=season_tickets+tickets where id=p;

 end if;
 select coins into b from public.players where id=p;
 return jsonb_build_object('state',public.season_state(p),'coins',b,'paid',paid,'tickets_paid',tickets);
end; $function$
;
CREATE OR REPLACE FUNCTION public.season_premium_claim(p bigint, sid bigint, t integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare amount integer; goal integer; b bigint; paid bigint:=0;
begin
 perform pg_catalog.pg_advisory_xact_lock_shared(20261220,1610);
 perform 1 from public.game_seasons where id=sid and closed_at is null and ends_at>now();
 if not found then raise exception 'Сезон завершён'; end if;
 perform 1 from public.players where id=p for update;
 if not exists(select 1 from public.season_premium_orders where player_id=p and season_id=sid and status='paid') then raise exception 'Premium не куплен'; end if;
 select target,reward into strict goal,amount from public.season_pass_tiers() where tier=t;
 if coalesce((select spins from public.season_progress where season_id=sid and player_id=p),0)<goal then raise exception 'Цель не выполнена'; end if;
 insert into public.season_premium_claims(season_id,player_id,tier) values(sid,p,t) on conflict do nothing;
 if found then
  paid:=amount;
  update public.players set coins=coins+paid where id=p;
  if public.season_bonus_rewards(t)->>'premium_box' is not null then
   insert into public.season_reward_boxes(season_id,player_id,tier) values(sid,p,t)
   on conflict(season_id,player_id,tier) do nothing;
  end if;
 end if;
 select coins into b from public.players where id=p;
 return jsonb_build_object('state',public.season_state(p),'coins',b,'paid',paid);
end; $function$
;
-- Keep the promised car available to everyone, exactly on crossing the season goal.
CREATE OR REPLACE FUNCTION public.season_track()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare s bigint; factor integer; points bigint; gained bigint;
begin
 if new.total_plates>old.total_plates then
 select id,case when now() >= ends_at-interval '3 days' then 2 else 1 end
 into s,factor from public.game_seasons where closed_at is null and ends_at>now();
 if s is not null then
 gained:=(new.total_plates-old.total_plates)*factor;
 insert into public.season_progress as x(season_id,player_id,spins) values(s,new.id,gained)
 on conflict(season_id,player_id) do update set spins=x.spins+excluded.spins returning spins into points;
 if points>=500 and points-gained<500 then
  insert into public.player_car_containers(player_id,rarity,pool_version,opened_at,car_id)
  values(new.id,'legendary',4,now(),'aurora_21');
 end if;
 end if;
 end if;
 return new;
end; $function$
;
