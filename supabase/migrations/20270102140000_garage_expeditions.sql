-- One pending reward per player. No scheduler required.
create table public.car_expeditions (
 id uuid primary key default gen_random_uuid(),
 owner_id bigint not null references public.players(id) on delete cascade,
 unit_id uuid not null, model text not null, tier text not null,
 hours int not null check(hours in (1,4,8,12)),
 started_at timestamptz not null, ends_at timestamptz not null,
 coins int not null check(coins>0), tickets int not null check(tickets>=0),
 box boolean not null, claimed_at timestamptz
);
create unique index car_trip_player on public.car_expeditions(owner_id) where claimed_at is null;
create unique index car_trip_unit on public.car_expeditions(unit_id) where claimed_at is null;
alter table public.car_expeditions enable row level security;
revoke all on public.car_expeditions from public,anon,authenticated;
grant select,insert,update on public.car_expeditions to service_role;

-- All prices and rewards come from this schedule, including the preview.
create function public.expedition_routes() returns jsonb
language sql immutable set search_path='' as $$
 select jsonb_object_agg(tier,routes) from (
  select tier,jsonb_agg(jsonb_build_object('hours',h,'coins',h*rate,
    'tickets',h/4,'box',h=12) order by h) routes
  from (values ('common',3000),('rare',4000),('epic',5000),('legendary',6000)) as t(tier,rate)
  cross join (values (1),(4),(8),(12)) as d(h) group by tier
 ) offers
$$;
revoke all on function public.expedition_routes() from public,anon,authenticated;
grant execute on function public.expedition_routes() to service_role;

create function public.car_expedition(p bigint, op text, target uuid default null, duration integer default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 trip public.car_expeditions%rowtype;
 car public.player_car_containers%rowtype;
 routes jsonb:=public.expedition_routes();
 offer jsonb;
 stamp timestamptz;
 paid jsonb;
begin
 if op is null or op not in ('state','start','claim') then raise exception 'invalid_trip'; end if;
 if op<>'state' then
   perform pg_advisory_xact_lock_shared(20261220,1610);
   if op='start' then perform pg_advisory_xact_lock(4022601); end if;
   perform 1 from public.players where id=p for update;
   if not found then raise exception 'invalid_trip'; end if;
 end if;
 select * into trip from public.car_expeditions where owner_id=p and claimed_at is null;
 stamp:=clock_timestamp();
 if op='start' then
   if trip.id is not null then raise exception 'trip_exists'; end if;
   select * into car from public.player_car_containers where id=target and player_id=p
     and opened_at is not null and car_id is not null and upgrade_consumed_at is null for update;
   if not found or exists(select from public.market_listings where car_container_id=target and status='active')
     then raise exception 'trip_unavailable'; end if;
   if exists(select from public.drag_lanes lane where lane.car=target and outcome is null and
     ((not abandoned and seen>stamp-interval '10 seconds') or (stake>0 and green_at is not null)))
     then raise exception 'trip_racing'; end if;
   select value into offer from jsonb_array_elements(routes->car.rarity)
     where (value->>'hours')::int=duration;
   if offer is null then raise exception 'invalid_trip'; end if;
   insert into public.car_expeditions(owner_id,unit_id,model,tier,hours,started_at,ends_at,coins,tickets,box)
     values(p,target,car.car_id,car.rarity,duration,stamp,stamp+make_interval(hours=>duration),
        (offer->>'coins')::int,(offer->>'tickets')::int,(offer->>'box')::boolean) returning * into trip;
 elsif op='claim' then
   if trip.id is null or trip.id is distinct from target then raise exception 'trip_gone'; end if;
   if trip.ends_at>stamp then raise exception 'trip_early'; end if;
   update public.car_expeditions set claimed_at=stamp where id=target and owner_id=p and claimed_at is null;
   if not found then raise exception 'trip_gone'; end if;
   update public.players set coins=coins+trip.coins,season_tickets=season_tickets+trip.tickets
     where id=p returning jsonb_build_object('coins',coins,'tickets',season_tickets) into strict paid;
   if trip.box then
     insert into public.player_car_containers(player_id,rarity,pool_version) values(p,'common',3);
   end if;
   trip:=null;
 end if;
 return jsonb_build_object('now',clock_timestamp(),'routes',routes,'trip',case when trip.id is not null then to_jsonb(trip)-'owner_id' end,'paid',paid);
end $$;
revoke all on function public.car_expedition(bigint,text,uuid,integer) from public,anon,authenticated;
grant execute on function public.car_expedition(bigint,text,uuid,integer) to service_role;

-- Existing sale/upgrade and market code lock the vehicle before changing it.
create function public.guard_car_expedition() returns trigger language plpgsql security definer set search_path='' as $$
declare unit uuid;
begin
 if tg_table_name='market_listings' then
   if new.item_type<>'car' or new.status<>'active' then return new; end if;
   unit:=new.car_container_id;
 elsif tg_table_name='drag_lanes' then unit:=new.car;
 else unit:=old.id;
 end if;
 if exists(select from public.car_expeditions where unit_id=unit and claimed_at is null and ends_at>clock_timestamp())
 then raise exception 'Машина в экспедиции'; end if;
 return new;
end $$;
revoke all on function public.guard_car_expedition() from public,anon,authenticated;
create trigger trip_vehicle before update of player_id,upgrade_consumed_at,car_id on public.player_car_containers
 for each row when (old.player_id is distinct from new.player_id or old.upgrade_consumed_at is distinct from new.upgrade_consumed_at or old.car_id is distinct from new.car_id)
 execute function public.guard_car_expedition();
create trigger trip_listing before insert or update of status,car_container_id on public.market_listings
 for each row execute function public.guard_car_expedition();
create trigger trip_race before insert on public.drag_lanes for each row execute function public.guard_car_expedition();
