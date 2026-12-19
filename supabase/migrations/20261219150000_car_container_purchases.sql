-- Paid containers only. Keep all existing inventory and opened rewards.
begin;
drop trigger if exists award_car_containers_on_spin on public.player_luck_progress;

create table if not exists public.car_container_prices (
  rarity text primary key check (rarity in ('common','rare','epic','legendary')),
  coins bigint not null check (coins>0),
  stars integer not null check (stars>0)
);
insert into public.car_container_prices values
 ('common',100000,15),('rare',500000,35),('epic',2500000,75),('legendary',10000000,149)
on conflict (rarity) do update set coins=excluded.coins,stars=excluded.stars;

create table if not exists public.car_coin_orders (
  player_id bigint not null references public.players(id) on delete cascade,
  request_id uuid not null,
  rarity text not null references public.car_container_prices(rarity),
  amount bigint not null check (amount>0),
  container_id uuid not null unique references public.player_car_containers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(player_id,request_id)
);
create table if not exists public.car_star_orders (
  payload text primary key check (payload like 'car:%'),
  player_id bigint not null references public.players(id) on delete cascade,
  telegram_id bigint not null,
  rarity text not null references public.car_container_prices(rarity),
  amount integer not null check(amount>0),
  status text not null default 'pending' check(status in ('pending','checkout','paid','cancelled')),
  checkout_id text,
  charge_id text unique,
  container_id uuid unique references public.player_car_containers(id),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
alter table public.car_container_prices enable row level security;
alter table public.car_coin_orders enable row level security;
alter table public.car_star_orders enable row level security;
revoke all on public.car_container_prices,public.car_coin_orders,public.car_star_orders from public,anon,authenticated;
grant all on public.car_container_prices,public.car_coin_orders,public.car_star_orders to service_role;

create or replace function public.buy_car_container_coins(p_player_id bigint,p_rarity text,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  balance bigint;
  price bigint;
  existing public.car_coin_orders%rowtype;
  new_box uuid;
begin
  if p_request_id is null then raise exception 'Missing request ID'; end if;
  select coins into balance from public.players where id=p_player_id for update;
  if not found then raise exception 'Player not found'; end if;
  select * into existing from public.car_coin_orders where player_id=p_player_id and request_id=p_request_id;
  if found then
    if existing.rarity<>p_rarity then return jsonb_build_object('ok',false,'error','Запрос уже использован'); end if;
    return jsonb_build_object('ok',true,'coins',balance,'container_id',existing.container_id,'collection',public.get_player_car_collection(p_player_id));
  end if;
  select coins into price from public.car_container_prices where rarity=p_rarity;
  if not found then return jsonb_build_object('ok',false,'error','Неизвестный контейнер'); end if;
  if balance<price then return jsonb_build_object('ok',false,'error','Недостаточно монет'); end if;
  update public.players set coins=coins-price where id=p_player_id returning coins into balance;
  insert into public.player_car_containers(player_id,rarity) values(p_player_id,p_rarity) returning id into new_box;
  insert into public.car_coin_orders(player_id,request_id,rarity,amount,container_id)
    values(p_player_id,p_request_id,p_rarity,price,new_box);
  return jsonb_build_object('ok',true,'coins',balance,'container_id',new_box,'collection',public.get_player_car_collection(p_player_id));
end;
$$;

create or replace function public.create_car_star_order(p_player_id bigint,p_rarity text,p_payload text)
returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare price integer; tg_id bigint;
begin
  select stars into price from public.car_container_prices where rarity=p_rarity;
  if not found then raise exception 'Unknown rarity'; end if;
  select telegram_id into tg_id from public.players where id=p_player_id;
  if not found then raise exception 'Player not found'; end if;
  insert into public.car_star_orders(payload,player_id,telegram_id,rarity,amount)
    values(p_payload,p_player_id,tg_id,p_rarity,price);
  return price;
end;
$$;

create or replace function public.validate_car_star_order(p_payload text,p_telegram_id bigint,p_currency text,p_total_amount integer,p_checkout_id text)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.car_star_orders%rowtype;
begin
  select * into o from public.car_star_orders where payload=p_payload for update;
  if not found or p_currency is distinct from 'XTR' or o.telegram_id is distinct from p_telegram_id
    or o.amount is distinct from p_total_amount or coalesce(p_checkout_id,'')='' then return false; end if;
  if o.status='checkout' then return o.checkout_id=p_checkout_id; end if;
  if o.status<>'pending' or o.created_at<now()-interval '30 minutes' then return false; end if;
  update public.car_star_orders set status='checkout',checkout_id=p_checkout_id where payload=p_payload;
  return true;
end;
$$;

create or replace function public.complete_car_star_order(p_payload text,p_telegram_id bigint,p_currency text,p_total_amount integer,p_charge_id text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.car_star_orders%rowtype; new_box uuid;
begin
  select * into o from public.car_star_orders where payload=p_payload for update;
  if not found or p_currency is distinct from 'XTR' or o.telegram_id is distinct from p_telegram_id
    or o.amount is distinct from p_total_amount or coalesce(p_charge_id,'')='' then raise exception 'Payment mismatch'; end if;
  if o.status='paid' then
    if o.charge_id=p_charge_id then return jsonb_build_object('ok',true,'already_processed',true); end if;
    raise exception 'Different charge for completed order';
  end if;
  if o.status<>'checkout' then raise exception 'Order not approved'; end if;
  if exists(select 1 from public.vault_star_orders where telegram_payment_charge_id=p_charge_id) then raise exception 'Charge already used for vault'; end if;
  insert into public.player_car_containers(player_id,rarity) values(o.player_id,o.rarity) returning id into new_box;
  update public.car_star_orders set status='paid',charge_id=p_charge_id,container_id=new_box,paid_at=now() where payload=p_payload;
  return jsonb_build_object('ok',true,'container_id',new_box);
end;
$$;

revoke all on function public.buy_car_container_coins(bigint,text,uuid),public.create_car_star_order(bigint,text,text),public.validate_car_star_order(text,bigint,text,integer,text),public.complete_car_star_order(text,bigint,text,integer,text) from public,anon,authenticated;
grant execute on function public.buy_car_container_coins(bigint,text,uuid),public.create_car_star_order(bigint,text,text),public.validate_car_star_order(text,bigint,text,integer,text),public.complete_car_star_order(text,bigint,text,integer,text) to service_role;
commit;
