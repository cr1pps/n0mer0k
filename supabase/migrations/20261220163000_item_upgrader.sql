-- Item upgrader: game coins and existing items only; preserve payment receipts.
alter table public.player_car_containers add column upgrade_consumed_at timestamptz;
alter table public.garage add column upgrade_prize boolean not null default false;
create table public.item_upgrade_history(
 request_id uuid primary key,
 player_id bigint not null references public.players(id) on delete cascade,
 item_type text not null check(item_type in ('plate','car')),
 item_id text not null,
 chance integer not null check(chance between 8 and 55),
 result jsonb not null,
 created_at timestamptz not null default now(),
 unique(item_type,item_id)
);
create table public.upgrade_plate_catalog(
 plate text primary key,
 plate_kind text not null,
 rarity text not null,
 reward bigint not null check(reward>0)
);
alter table public.item_upgrade_history enable row level security;
alter table public.upgrade_plate_catalog enable row level security;
revoke all on public.item_upgrade_history,public.upgrade_plate_catalog from public,anon,authenticated;
grant select,insert on public.item_upgrade_history to service_role;
grant select,insert,update on public.upgrade_plate_catalog to service_role;
grant insert on public.issued_collectibles to service_role;
-- Catalog only records actual, originally collectible drops, not invented valuations.
insert into public.upgrade_plate_catalog(plate,plate_kind,rarity,reward)
select distinct on(g.plate) g.plate,g.plate_kind,g.rarity,coalesce(a.old_reward,g.reward)
from public.garage g left join public.plate_upgrade_attempts a on a.plate_id=g.id
where g.reward>0 and g.seasonal_event_id is null and exists(select 1 from public.issued_collectibles i where i.plate=g.plate)
order by g.plate,g.id
on conflict do nothing;
create function public.upgrade_capture_plate()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.reward>0 and new.seasonal_event_id is null and not new.upgrade_prize and exists(select 1 from public.issued_collectibles i where i.plate=new.plate) then
  insert into public.upgrade_plate_catalog(plate,plate_kind,rarity,reward) values(new.plate,new.plate_kind,new.rarity,new.reward) on conflict do nothing;
 end if;
 return new;
end; $$;
create trigger upgrade_capture_plate after insert on public.garage for each row execute function public.upgrade_capture_plate();
create function public.upgrade_multiplier(c integer)
returns numeric language sql immutable security invoker set search_path='' as $$
 select case c when 27 then 3 else round(80.0/c,2) end
$$;
create function public.item_upgrader_state(p bigint)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
 'plates',coalesce((select jsonb_agg(jsonb_build_object('id',g.id::text,'name',g.plate,'rarity',g.rarity,'value',g.reward) order by g.reward desc,g.id) from public.garage g
 where g.player_id=p and g.seasonal_event_id is null and not coalesce(g.is_vault,false) and g.reward between 1 and 200000000000 and not exists(select 1 from public.plate_upgrade_attempts a where a.plate_id=g.id)
 and not exists(select 1 from public.market_listings m where m.plate_id=g.id and m.status='active') and not exists(select 1 from public.plate_auctions a where a.plate_id=g.id and a.status='active')),'[]'::jsonb),
 'cars',coalesce((select jsonb_agg(jsonb_build_object('id',c.id::text,'name',c.car_id,'rarity',c.rarity,'value',v.coins) order by v.coins desc,c.id) from public.player_car_containers c join public.car_container_prices v on v.rarity=c.rarity
 where c.player_id=p and c.opened_at is not null and c.upgrade_consumed_at is null and (c.trade_locked_until is null or c.trade_locked_until<=now()) and not exists(select 1 from public.market_listings m where m.car_container_id=c.id and m.status='active')),'[]'::jsonb),
 'last',(select result from public.item_upgrade_history h where h.player_id=p order by created_at desc,request_id desc limit 1))
$$;
create function public.item_upgrader_try(p bigint,k text,item text,c integer,rq uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare prev public.item_upgrade_history%rowtype; g public.garage%rowtype; car public.player_car_containers%rowtype; candidate public.upgrade_plate_catalog%rowtype; base bigint; target bigint; paid bigint:=0; won boolean; prize jsonb:=null; result_json jsonb; balance bigint; old_name text; selected_car record; new_plate bigint; new_car uuid; reserved boolean;
begin
 if k not in ('plate','car') or c is null or c not between 8 and 55 or rq is null or item is null then raise exception 'Invalid upgrade'; end if;
 perform pg_catalog.pg_advisory_xact_lock_shared(20261220,1610);
 perform 1 from public.players where id=p for update;
 if not found then raise exception 'Player not found'; end if;
 select * into prev from public.item_upgrade_history where request_id=rq;
 if found then
  if prev.player_id<>p or prev.item_type<>k or prev.item_id<>item or prev.chance<>c then raise exception 'Invalid request ID'; end if;
  return prev.result;
 end if;
 if not exists(select 1 from public.game_seasons where closed_at is null and ends_at>now()) then raise exception 'Season ended'; end if;
 if k='plate' then
  select * into g from public.garage where id=item::bigint and player_id=p for update;
  if not found or g.seasonal_event_id is not null or coalesce(g.is_vault,false) or g.reward not between 1 and 200000000000 or exists(select 1 from public.plate_upgrade_attempts a where a.plate_id=g.id) or exists(select 1 from public.market_listings m where m.plate_id=g.id and m.status='active') or exists(select 1 from public.plate_auctions a where a.plate_id=g.id and a.status='active') then raise exception 'Item unavailable'; end if;
  base:=g.reward;old_name:=g.plate;
 else
  select * into car from public.player_car_containers where id=item::uuid and player_id=p for update;
  if not found or car.opened_at is null or car.upgrade_consumed_at is not null or car.trade_locked_until>now() or exists(select 1 from public.market_listings m where m.car_container_id=car.id and m.status='active') then raise exception 'Item unavailable'; end if;
  select coins into strict base from public.car_container_prices where rarity=car.rarity;
  old_name:=car.car_id;
 end if;
 if exists(select 1 from public.item_upgrade_history h where h.item_type=k and h.item_id=item) then raise exception 'Item unavailable'; end if;
 target:=floor(base*public.upgrade_multiplier(c))::bigint;
 won:=random()<c::numeric/100;
 if k='plate' then
  delete from public.garage where id=g.id and player_id=p;
 else
  update public.player_car_containers set upgrade_consumed_at=now() where id=car.id and player_id=p;
 end if;
 if won then
  if k='plate' then
   -- Find a real, released plate of the same format, close to the exact target.
   for candidate in select pc.* from public.upgrade_plate_catalog pc
    where pc.plate_kind=g.plate_kind and pc.plate<>g.plate and pc.reward>base and pc.reward<=target and pc.reward>=target*.90
      and not exists(select 1 from public.garage gg where gg.plate=pc.plate)
      and not exists(select 1 from public.issued_collectibles ii where ii.plate=pc.plate)
    order by pc.reward desc,pc.plate limit 20 loop
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(candidate.plate,29173));
    if exists(select 1 from public.garage gg where gg.plate=candidate.plate) then continue; end if;
    insert into public.issued_collectibles(plate) values(candidate.plate) on conflict do nothing;
    reserved:=found;
    if not reserved then continue; end if;
    insert into public.garage(player_id,plate,rarity,reward,plate_kind,upgrade_prize) values(p,candidate.plate,candidate.rarity,candidate.reward,candidate.plate_kind,true) returning id into new_plate;
    prize:=jsonb_build_object('kind','plate','id',new_plate::text,'name',candidate.plate,'rarity',candidate.rarity,'value',candidate.reward);
    paid:=target-candidate.reward;
    exit;
   end loop;
  else
   select v.rarity,v.coins,cp.car_id into selected_car from public.car_container_prices v
    join public.car_reward_pool cp on cp.rarity=v.rarity and cp.pool_version=3
    where v.coins>base and v.coins<=target and v.coins>=target*.90
    order by v.coins desc,random() limit 1;
   if found then
    insert into public.player_car_containers(player_id,rarity,pool_version,opened_at,car_id) values(p,selected_car.rarity,3,now(),selected_car.car_id) returning id into new_car;
    prize:=jsonb_build_object('kind','car','id',new_car::text,'name',selected_car.car_id,'rarity',selected_car.rarity,'value',selected_car.coins);
    paid:=target-selected_car.coins;
   end if;
  end if;
  if prize is null then paid:=target; end if;
 end if;
 update public.players set coins=coins+paid where id=p returning coins into balance;
 result_json:=jsonb_build_object('request_id',rq,'kind',k,'item_id',item,'name',old_name,'chance',c,'multiplier',public.upgrade_multiplier(c),'success',won,'old_value',base,'target',target,'paid',paid,'prize',prize,'coins',balance);
 insert into public.item_upgrade_history(request_id,player_id,item_type,item_id,chance,result) values(rq,p,k,item,c,result_json);
 return result_json;
end; $$;
-- Keep consumed vehicles out of every owned-car view and prevent stale listing or reopening.
create function public.upgrade_guard_consumed()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_table_name='market_listings' then
  if new.item_type='car' and new.status='active' and exists(select 1 from public.player_car_containers c where c.id=new.car_container_id and c.upgrade_consumed_at is not null) then raise exception 'Car consumed'; end if;
 else
  if old.upgrade_consumed_at is not null and (new.player_id is distinct from old.player_id or new.upgrade_consumed_at is distinct from old.upgrade_consumed_at or new.car_id is distinct from old.car_id or new.opened_at is distinct from old.opened_at) then raise exception 'Car consumed'; end if;
 end if;
 return new;
end; $$;
create trigger upgrade_guard_car_listing before insert or update on public.market_listings for each row execute function public.upgrade_guard_consumed();
create trigger upgrade_guard_car_transfer before update on public.player_car_containers for each row execute function public.upgrade_guard_consumed();
do $patch$
declare f regprocedure; src text; updated text;
begin
 for f in select unnest(array['public.market_get_owned_cars(bigint)'::regprocedure,'public.market_get_profile(bigint,uuid)'::regprocedure]) loop
  select pg_get_functiondef(f) into strict src;
  updated:=replace(src,'AND c.opened_at IS NOT NULL','AND c.upgrade_consumed_at IS NULL AND c.opened_at IS NOT NULL');
  if updated=src then raise exception 'Missing car filter %',f; end if; execute updated;
 end loop;
 select pg_get_functiondef('public.get_player_car_collection(bigint)'::regprocedure) into strict src;
 execute replace(src,'opened_at is not null group by car_id','opened_at is not null and upgrade_consumed_at is null group by car_id');
 select pg_get_functiondef('public.player_achievement_snapshot(bigint)'::regprocedure) into strict src;
 execute replace(src,'opened_at is not null and car_id is not null','opened_at is not null and upgrade_consumed_at is null and car_id is not null');
 select pg_get_functiondef('public.open_player_car_container(bigint,uuid)'::regprocedure) into strict src;
 execute replace(src,'if not found then return jsonb_build_object(''ok'',false','if not found or box.upgrade_consumed_at is not null then return jsonb_build_object(''ok'',false');
 for f in select unnest(array['public.best_plate_leaderboard(bigint)'::regprocedure,'public.daily_beauty_leaderboard(bigint)'::regprocedure,'public.season_rollover()'::regprocedure]) loop
  select pg_get_functiondef(f) into strict src;
  updated:=replace(src,'where g.reward>0 and not g.is_vault','where g.reward>0 and not g.upgrade_prize and not g.is_vault');
  updated:=replace(updated,'where g.reward>0 and not coalesce(g.is_vault,false)','where g.reward>0 and not g.upgrade_prize and not coalesce(g.is_vault,false)');
  if updated=src then raise exception 'Missing leaderboard guard %',f; end if; execute updated;
 end loop;
end; $patch$;
revoke all on function public.upgrade_capture_plate(),public.upgrade_multiplier(integer),public.item_upgrader_state(bigint),public.item_upgrader_try(bigint,text,text,integer,uuid),public.upgrade_guard_consumed() from public,anon,authenticated;
grant execute on function public.upgrade_capture_plate(),public.upgrade_multiplier(integer),public.item_upgrader_state(bigint),public.item_upgrader_try(bigint,text,text,integer,uuid),public.upgrade_guard_consumed() to service_role;
