-- Keep container/order history. The existing consumption marker removes one
-- instance from every inventory and triggers car_plate_link_cleanup.
create table public.car_buybacks (
  car uuid primary key, seller bigint not null, model text not null,
  amount bigint not null check (amount > 0), sold_at timestamptz not null default now()
);
alter table public.car_buybacks enable row level security;
revoke all on public.car_buybacks from public, anon, authenticated;
grant insert on public.car_buybacks to service_role;

create function public.sell_owned_car(p bigint, unit uuid, expected bigint)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  c public.player_car_containers%rowtype;
  payout bigint;
  balance bigint;
begin
  perform pg_advisory_xact_lock_shared(20261220,1610);
  perform pg_advisory_xact_lock(4022601);
  perform 1 from public.players where id=p for update;
  select * into c from public.player_car_containers
    where id=unit and player_id=p and opened_at is not null and car_id is not null
      and upgrade_consumed_at is null for update;
  if not found then raise exception 'unavailable'; end if;
  if c.trade_locked_until>now() then raise exception 'locked'; end if;
  if exists(select from public.market_listings where car_container_id=unit and status='active')
    then raise exception 'listed'; end if;
  if exists(select from public.drag_lanes where car=unit and outcome is null and
    ((not abandoned and seen>now()-interval '10 seconds') or (stake>0 and green_at is not null)))
    then raise exception 'racing'; end if;
  select coins::bigint*3/10 into payout from public.car_container_prices where rarity=c.rarity for share;
  if payout is null or payout is distinct from expected then raise exception 'price'; end if;
  insert into public.car_buybacks(car,seller,model,amount) values(unit,p,c.car_id,payout);
  update public.player_car_containers set upgrade_consumed_at=now() where id=unit;
  update public.players set coins=coins+payout where id=p returning coins into strict balance;
  return jsonb_build_object('coins',balance,'amount',payout);
end $$;
revoke all on function public.sell_owned_car(bigint,uuid,bigint) from public,anon,authenticated;
grant execute on function public.sell_owned_car(bigint,uuid,bigint) to service_role;
