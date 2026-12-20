-- Season 1 starts at deployment. No immediate account reset.
create table public.game_seasons(id bigint generated always as identity primary key,starts_at timestamptz not null,ends_at timestamptz not null,closed_at timestamptz,check(ends_at>starts_at));
create unique index game_seasons_current_idx on public.game_seasons((1)) where closed_at is null;
insert into public.game_seasons(starts_at,ends_at) values(now(),now()+interval '12 days');
create table public.season_progress(season_id bigint not null references public.game_seasons(id),player_id bigint not null references public.players(id) on delete cascade,spins bigint not null default 0 check(spins>=0),primary key(season_id,player_id));
create table public.season_pass_claims(season_id bigint not null references public.game_seasons(id),player_id bigint not null references public.players(id) on delete cascade,tier integer not null check(tier between 1 and 6),claimed_at timestamptz not null default now(),primary key(season_id,player_id,tier));
create table public.season_hall(season_id bigint not null references public.game_seasons(id),place integer not null check(place between 1 and 3),player_id bigint not null references public.players(id),username text not null,plate text not null,reward bigint not null,primary key(season_id,place));
alter table public.players add column prestige_rank integer not null default 0 check(prestige_rank between 0 and 20);
alter table public.player_car_containers add column trade_locked_until timestamptz;
alter table public.game_seasons enable row level security;
alter table public.season_progress enable row level security;
alter table public.season_pass_claims enable row level security;
alter table public.season_hall enable row level security;
revoke all on public.game_seasons,public.season_progress,public.season_pass_claims,public.season_hall from public,anon,authenticated;
grant select on public.game_seasons,public.season_hall to service_role;
grant select,insert,update on public.season_progress,public.season_pass_claims to service_role;
create function public.season_track()
returns trigger language plpgsql security invoker set search_path='' as $$
declare s bigint;
begin
 if new.total_plates>old.total_plates then
 select id into s from public.game_seasons where closed_at is null;
 if s is not null then
 insert into public.season_progress as x(season_id,player_id,spins) values(s,new.id,new.total_plates-old.total_plates)
 on conflict(season_id,player_id) do update set spins=x.spins+excluded.spins;
 end if;
 end if;
 return new;
end; $$;
create trigger season_track after update of total_plates on public.players for each row execute function public.season_track();
create function public.season_pass_tiers()
returns table(tier integer,target integer,reward integer) language sql immutable security invoker set search_path='' as $$
 values(1,5,5000),(2,15,10000),(3,30,15000),(4,60,25000),(5,100,40000),(6,150,60000)
$$;
create function public.season_state(p bigint)
returns jsonb language sql stable security invoker set search_path='' as $$
 with s as (select * from public.game_seasons where closed_at is null), x as (select coalesce((select spins from public.season_progress where season_id=s.id and player_id=p),0) spins from s)
 select jsonb_build_object('id',s.id,'starts_at',s.starts_at,'ends_at',s.ends_at,'spins',x.spins,
 'tiers',(select jsonb_agg(jsonb_build_object('tier',t.tier,'target',t.target,'reward',t.reward,'claimed',exists(select 1 from public.season_pass_claims c where c.season_id=s.id and c.player_id=p and c.tier=t.tier)) order by t.tier) from public.season_pass_tiers() t),
 'hall',coalesce((select jsonb_agg(to_jsonb(h) order by h.season_id desc,h.place) from (select season_id,place,username,plate,reward,player_id=p mine from public.season_hall order by season_id desc,place limit 60) h),'[]'::jsonb)) from s cross join x
$$;
create function public.season_pass_claim(p bigint,sid bigint,t integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare amount integer; goal integer; b bigint; paid bigint:=0;
begin
 perform 1 from public.players where id=p for update;
 if not found or not exists(select 1 from public.game_seasons where id=sid and closed_at is null and ends_at>now()) then raise exception 'Сезон завершён'; end if;
 select target,reward into strict goal,amount from public.season_pass_tiers() where tier=t;
 if coalesce((select spins from public.season_progress where season_id=sid and player_id=p),0)<goal then raise exception 'Цель не выполнена'; end if;
 insert into public.season_pass_claims(season_id,player_id,tier) values(sid,p,t) on conflict do nothing;
 if found then paid:=amount; update public.players set coins=coins+paid where id=p; end if;
 select coins into b from public.players where id=p;
 return jsonb_build_object('state',public.season_state(p),'coins',b,'paid',paid);
end; $$;
create function public.prestige_state(p bigint)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('rank',prestige_rank,'level',level,'required',50+25*prestige_rank,'sale_bonus',2*prestige_rank,'xp_bonus',3*prestige_rank,'next_reward',100000+25000*prestige_rank,'eligible',prestige_rank<20 and level>=50+25*prestige_rank) from public.players where id=p
$$;
create function public.prestige_claim(p bigint,expected_rank integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare u public.players%rowtype;
begin
 select * into strict u from public.players where id=p for update;
 if u.prestige_rank<>expected_rank or u.prestige_rank>=20 or u.level<50+25*u.prestige_rank then raise exception 'Недостаточный уровень или ранг уже изменился'; end if;
 update public.players set prestige_rank=prestige_rank+1,xp=0,level=1,coins=coins+100000+25000*prestige_rank where id=p returning * into u;
 return jsonb_build_object('state',public.prestige_state(p),'player',jsonb_build_object('coins',u.coins,'xp',u.xp,'level',u.level,'achievements',u.achievements));
end; $$;
create function public.season_guard_car()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_table_name='market_listings' then
 if new.item_type='car' and new.status='active' and exists(select 1 from public.player_car_containers c where c.id=new.car_container_id and c.trade_locked_until>now()) then raise exception 'Машина защищена первые 48 часов сезона'; end if;
 else
 if new.player_id is distinct from old.player_id and old.trade_locked_until>now() then raise exception 'Машина защищена первые 48 часов сезона'; end if;
 end if;
 return new;
end; $$;
create trigger season_guard_car_listing before insert or update on public.market_listings for each row execute function public.season_guard_car();
create trigger season_guard_car_transfer before update of player_id on public.player_car_containers for each row execute function public.season_guard_car();
-- Only the database scheduler/owner can run destructive season rollover.
create function public.season_rollover()
returns boolean language plpgsql security invoker set search_path='' as $$
declare s public.game_seasons%rowtype;
begin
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
 where g.reward>0 and not g.is_vault and g.seasonal_event_id is null
 order by g.player_id,coalesce(a.old_reward,g.reward) desc,g.id
 ) b join public.players p on p.id=b.player_id order by b.reward desc,b.id limit 3;
 -- Cancel live trade listings. Keep order/charge records and Star wallets intact.
 update public.market_listings set status='cancelled',reserved_until=null,reservation=null where status='active';
 update public.plate_auctions set status='cancelled',closed_at=now() where status='active';
 update public.plate_trade_offers set status='cancelled' where status='pending';
 delete from public.garage;
 delete from public.issued_collectibles;
 -- Opened cars are permanent; unopened paid Star boxes (including linked payment records) are permanent.
 delete from public.player_car_containers c where opened_at is null and not exists(select 1 from public.car_star_orders o where o.container_id=c.id);
 update public.player_car_containers set trade_locked_until=now()+interval '48 hours' where opened_at is not null and rarity in ('epic','legendary');
 update public.players set coins=50000,xp=0,level=1,total_plates=0;
 update public.player_luck_progress set total_spins=0,updated_at=now();
 update public.player_car_progress set spin_remainder=0;
 update public.game_seasons set closed_at=now() where id=s.id;
 insert into public.game_seasons(starts_at,ends_at) values(now(),now()+interval '12 days');
 return true;
end; $$;
revoke all on function public.season_track(),public.season_pass_tiers(),public.season_state(bigint),public.season_pass_claim(bigint,bigint,integer),public.prestige_state(bigint),public.prestige_claim(bigint,integer),public.season_guard_car(),public.season_rollover() from public,anon,authenticated;
grant execute on function public.season_track(),public.season_pass_tiers(),public.season_state(bigint),public.season_pass_claim(bigint,bigint,integer),public.prestige_state(bigint),public.prestige_claim(bigint,integer),public.season_guard_car() to service_role;
-- Integrate the permanent sale and XP bonuses into the existing authoritative economy.
do $patch$
declare src text;
begin
 select pg_get_functiondef('public.apply_player_progress(bigint,bigint,bigint,bigint,text[])'::regprocedure) into strict src;
 if strpos(src,'next_xp := current_player.xp + greatest(coalesce(p_xp_delta, 0), 0);')=0 then raise exception 'Unexpected XP function'; end if;
 execute replace(src,'next_xp := current_player.xp + greatest(coalesce(p_xp_delta, 0), 0);','next_xp := current_player.xp + round(greatest(coalesce(p_xp_delta,0),0)::numeric*(1+current_player.prestige_rank*.03))::bigint;');
 select pg_get_functiondef('public.sell_player_plate(bigint,bigint)'::regprocedure) into strict src;
 if strpos(src,'next_coins := current_player.coins + greatest(coalesce(plate_reward, 0), 0);')=0 then raise exception 'Unexpected sale function'; end if;
 execute replace(src,'next_coins := current_player.coins + greatest(coalesce(plate_reward, 0), 0);','next_coins := current_player.coins + round(greatest(coalesce(plate_reward,0),0)::numeric*(1+current_player.prestige_rank*.02))::bigint;');
 select pg_get_functiondef('public.generate_player_plates(bigint,integer,text,text,text,text[])'::regprocedure) into strict src;
 if strpos(src,'auto_sale:=auto_sale+base_reward;')=0 then raise exception 'Unexpected generation sale'; end if;
 execute replace(src,'auto_sale:=auto_sale+base_reward;','auto_sale:=auto_sale+round(base_reward::numeric*(1+(select prestige_rank from public.players where id=p_player_id)*.02))::bigint;');
 select pg_get_functiondef('public.auction_create(bigint,bigint,bigint)'::regprocedure) into strict src;
 execute replace(src,'now()+interval ''24 hours''','least(now()+interval ''24 hours'',(select ends_at from public.game_seasons where closed_at is null))');
end; $patch$;
