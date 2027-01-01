-- Extend the active pass without resetting progress or opening a new season.
set local lock_timeout='4s';
select pg_advisory_xact_lock(20261220,1610);
do $guard$
begin
 if not exists(select 1 from public.game_seasons where id=3 and closed_at is null and ends_at>now() for update)
 or exists(select from public.season_pass_claims where season_id=3)
 or exists(select from public.season_premium_orders where season_id=3)
 then raise exception 'Season changed, review migration'; end if;
end $guard$;
update public.game_seasons set ends_at=starts_at+interval '21 days' where id=3 and closed_at is null;

alter table public.player_car_containers drop constraint player_car_containers_pool_version_check, add constraint player_car_containers_pool_version_check check (pool_version in (1,2,3) or (pool_version=4 and rarity='legendary' and car_id='aurora_21' and opened_at is not null));
alter table public.car_reward_pool drop constraint car_reward_pool_pool_version_check, add constraint car_reward_pool_pool_version_check check (pool_version in (1,2,3) or (pool_version=4 and rarity='legendary' and car_id='aurora_21'));
alter table public.season_pass_claims drop constraint season_pass_claims_tier_check, add constraint season_pass_claims_tier_check check (tier between 1 and 30);
alter table public.season_reward_boxes drop constraint season_reward_boxes_tier_check, add constraint season_reward_boxes_tier_check check (tier in (3,5,6,10,15,20,25,30));
alter table public.season_premium_claims drop constraint season_premium_claims_tier_check, add constraint season_premium_claims_tier_check check (tier between 1 and 30);
insert into public.car_reward_pool(pool_version,rarity,car_id,ordinal,weight_bp) values(4,'legendary','aurora_21',1,10000);

CREATE OR REPLACE FUNCTION public.season_pass_tiers()
 RETURNS TABLE(tier integer, target integer, reward integer)
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 values (1,5,3000),
 (2,10,3000),
 (3,15,3000),
 (4,20,3000),
 (5,30,6000),
 (6,40,5000),
 (7,50,5000),
 (8,60,5000),
 (9,70,5000),
 (10,85,10000),
 (11,100,7000),
 (12,115,7000),
 (13,130,7000),
 (14,145,7000),
 (15,160,14000),
 (16,180,9000),
 (17,200,9000),
 (18,220,9000),
 (19,240,9000),
 (20,260,18000),
 (21,280,12000),
 (22,300,12000),
 (23,320,12000),
 (24,340,12000),
 (25,365,24000),
 (26,390,15000),
 (27,415,15000),
 (28,440,15000),
 (29,470,15000),
 (30,500,30000)
$function$;

CREATE OR REPLACE FUNCTION public.season_bonus_rewards(t integer)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 select jsonb_build_object('tickets',case when t%5=0 then 0 when t<=10 then 1 when t<=20 then 2 else 3 end,
 'box',case when t in (5,10) then 'silver' when t in (15,20) then 'gold' when t in (25,30) then 'final' end,
 'car',case when t=30 then 'aurora_21' end)
$function$;

CREATE OR REPLACE FUNCTION public.season_box_info(t integer)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 select case (case when t in (5,10) then 3 when t in (15,20) then 5 when t in (25,30) then 6 else t end)
 when 3 then jsonb_build_object('name','Серебряный ящик','plate_chance',80,'plate_rarity','rare','car_rarity','common')
 when 5 then jsonb_build_object('name','Золотой ящик','plate_chance',65,'plate_rarity','epic','car_rarity','rare')
 when 6 then jsonb_build_object('name','Финальный ящик','plate_chance',50,'plate_rarity','epic','car_rarity','epic')
 end
$function$
 ;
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
  if t=30 then
    insert into public.player_car_containers(player_id,rarity,pool_version,opened_at,car_id)
    values(p,'legendary',4,now(),'aurora_21');
  end if;
  if t%5=0 then insert into public.season_reward_boxes(season_id,player_id,tier) values(sid,p,t); end if;
 end if;
 select coins into b from public.players where id=p;
 return jsonb_build_object('state',public.season_state(p),'coins',b,'paid',paid,'tickets_paid',tickets);
end; $function$
 ;
CREATE OR REPLACE FUNCTION public.season_track()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare s bigint; factor integer;
begin
 if new.total_plates>old.total_plates then
 select id,case when now() >= ends_at-interval '3 days' then 2 else 1 end
 into s,factor from public.game_seasons where closed_at is null and ends_at>now();
 if s is not null then
 insert into public.season_progress as x(season_id,player_id,spins) values(s,new.id,(new.total_plates-old.total_plates)*factor)
 on conflict(season_id,player_id) do update set spins=x.spins+excluded.spins;
 end if;
 end if;
 return new;
end; $function$
 ;
CREATE OR REPLACE FUNCTION public.season_rollover()
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare s public.game_seasons%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(20261220,1610);
 select * into strict s from public.game_seasons where closed_at is null for update;
 if s.ends_at>now() then return false; end if;
 -- All mutations are atomic. If active gameplay holds a conflicting lock, retry on next cron run.
 perform set_config('lock_timeout','4s',true);
 lock table public.players,public.garage,public.market_listings,public.market_orders,public.plate_auctions,public.plate_trade_offers,public.player_car_containers,public.car_star_orders,public.car_coin_orders,public.issued_collectibles,public.player_luck_progress,public.player_car_progress in share row exclusive mode;
 if exists(select 1 from public.market_listings where status='active' and stars and reserved_until>now()) then return false; end if;
 -- Keep the pre-reset winners permanently, ranked by original drop price.
 insert into public.season_hall(season_id,place,player_id,username,plate,reward)
 select s.id,row_number() over(order by b.reward desc,b.id)::integer,b.player_id,coalesce(nullif(p.username,''),'Игрок'),b.plate,b.reward from (
 select distinct on(g.player_id) g.player_id,g.id,g.plate,coalesce(a.old_reward,g.reward) reward
 from public.garage g left join public.plate_upgrade_attempts a on a.plate_id=g.id
 where g.reward>0 and not g.upgrade_prize and not g.is_vault and g.seasonal_event_id is null
 order by g.player_id,coalesce(a.old_reward,g.reward) desc,g.id
 ) b join public.players p on p.id=b.player_id order by b.reward desc,b.id limit 3;
 -- Cancel live trade listings. Keep order/charge records and Star wallets intact.
 update public.market_listings set status='cancelled',reserved_until=null,reservation=null where status='active';
 update public.plate_auctions set status='cancelled',closed_at=now() where status='active';
 update public.plate_trade_offers set status='cancelled' where status='pending';
 delete from public.garage where is_vault is not true;
 delete from public.issued_collectibles i where not exists
 (select 1 from public.garage g where g.is_vault and g.plate=i.plate);
 -- Opened cars are permanent; unopened paid Star boxes (including linked payment records) are permanent.
 delete from public.player_car_containers c where opened_at is null and not exists(select 1 from public.car_star_orders o where o.container_id=c.id);
 update public.player_car_containers set trade_locked_until=now()+interval '48 hours' where opened_at is not null and rarity in ('epic','legendary');
 update public.players set coins=50000,xp=0,level=1,total_plates=0,season_tickets=0;
 update public.player_luck_progress set total_spins=0,updated_at=now();
 update public.player_car_progress set spin_remainder=0;
 update public.game_seasons set closed_at=now() where id=s.id;
 insert into public.game_seasons(starts_at,ends_at) values(now(),now()+interval '21 days');
 return true;
end; $function$
 ;
