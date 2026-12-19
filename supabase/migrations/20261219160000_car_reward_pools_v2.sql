-- Preserve purchased odds: legacy containers and outstanding invoices remain version 1.
-- New clients explicitly buy version 2. Old clients continue to receive version 1.
begin;
create table if not exists public.car_reward_pool (
 pool_version integer not null check(pool_version in (1,2)),
 rarity text not null references public.car_container_prices(rarity),
 car_id text not null,
 ordinal integer not null check(ordinal>0),
 primary key(pool_version,rarity,car_id),
 unique(pool_version,rarity,ordinal)
);
insert into public.car_reward_pool values
 (1,'common','lada_niva',1),
 (1,'common','uaz_bukhanka',2),
 (1,'rare','vw_transporter_t1',1),
 (1,'rare','bmw_e30',2),
 (1,'epic','ford_mustang_gt',1),
 (1,'epic','toyota_supra_mk4',2),
 (1,'legendary','tesla_cybertruck',1),
 (1,'legendary','chevrolet_impala_1967',2),
 (2,'common','lada_niva',1),
 (2,'common','uaz_bukhanka',2),
 (2,'common','toyota_corolla',3),
 (2,'common','vw_golf',4),
 (2,'common','lada_granta',5),
 (2,'rare','vw_transporter_t1',1),
 (2,'rare','bmw_e30',2),
 (2,'rare','mercedes_w124',3),
 (2,'rare','mazda_mx5_na',4),
 (2,'rare','audi_rs2',5),
 (2,'epic','ford_mustang_gt',1),
 (2,'epic','toyota_supra_mk4',2),
 (2,'epic','nissan_skyline_r34',3),
 (2,'epic','porsche_911_gt3_rs',4),
 (2,'epic','honda_nsx_na1',5),
 (2,'legendary','ferrari_f40',1),
 (2,'legendary','mclaren_f1',2),
 (2,'legendary','porsche_918',3)
on conflict do nothing;
alter table public.car_reward_pool enable row level security;
revoke all on public.car_reward_pool from public,anon,authenticated;
grant select on public.car_reward_pool to service_role;
alter table public.player_car_containers add column if not exists pool_version integer not null default 1 check(pool_version in (1,2));
alter table public.car_star_orders add column if not exists pool_version integer not null default 1 check(pool_version in (1,2));
-- Drop only the legacy combined reward check, not unrelated checks.
do $$
declare c record;
begin
 for c in select conname from pg_constraint where conrelid='public.player_car_containers'::regclass
 and contype='c' and pg_get_constraintdef(oid) like '%lada_niva%' and pg_get_constraintdef(oid) like '%opened_at%' loop
  execute format('alter table public.player_car_containers drop constraint %I',c.conname);
 end loop;
end $$;
alter table public.player_car_containers drop constraint if exists car_reward_state;
alter table public.player_car_containers add constraint car_reward_state check((opened_at is null and car_id is null) or (opened_at is not null and car_id is not null));
alter table public.player_car_containers drop constraint if exists car_reward_pool_fk;
alter table public.player_car_containers add constraint car_reward_pool_fk foreign key(pool_version,rarity,car_id)
 references public.car_reward_pool(pool_version,rarity,car_id);

create or replace function public.get_player_car_collection(p_player_id bigint)
returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
select jsonb_build_object(
 'catalog_version',2,
 'progress',0,
 'owned',coalesce((select jsonb_object_agg(car_id,quantity) from (
 select car_id,count(*) quantity from public.player_car_containers where player_id=p_player_id and opened_at is not null group by car_id) owned_rows),'{}'::jsonb),
 'boxes',coalesce((select jsonb_agg(jsonb_build_object('rarity',rarity,'count',quantity,'next_id',next_id) order by rarity) from (
 select rarity,count(*) quantity,(array_agg(id order by created_at,id))[1] next_id from public.player_car_containers where player_id=p_player_id and opened_at is null group by rarity) b),'[]'::jsonb),
 'box_pools',coalesce((select jsonb_agg(jsonb_build_object('rarity',rarity,'pool_version',pool_version,'count',quantity,'next_id',next_id) order by rarity,pool_version) from (
 select rarity,pool_version,count(*) quantity,(array_agg(id order by created_at,id))[1] next_id from public.player_car_containers where player_id=p_player_id and opened_at is null group by rarity,pool_version) b),'[]'::jsonb),
 'pools',(select jsonb_agg(jsonb_build_object('rarity',rarity,'version',pool_version,'cars',cars) order by pool_version,rarity) from (
 select rarity,pool_version,jsonb_agg(car_id order by ordinal) cars from public.car_reward_pool group by rarity,pool_version) p)
);
$$;

create or replace function public.open_player_car_container(p_player_id bigint,p_container_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare box public.player_car_containers%rowtype; choices text[]; reward text; replayed boolean;
begin
 select * into box from public.player_car_containers where id=p_container_id and player_id=p_player_id for update;
 if not found then return jsonb_build_object('ok',false,'error','Контейнер не найден'); end if;
 select array_agg(car_id order by ordinal) into choices from public.car_reward_pool where pool_version=box.pool_version and rarity=box.rarity;
 if coalesce(cardinality(choices),0)=0 then raise exception 'Missing reward pool'; end if;
 replayed:=box.opened_at is not null;
 if replayed then reward:=box.car_id;
 else
  reward:=choices[1+floor(random()*cardinality(choices))::integer];
  update public.player_car_containers set opened_at=now(),car_id=reward where id=box.id;
 end if;
 return jsonb_build_object('ok',true,'car_id',reward,'already_opened',replayed,'pool_version',box.pool_version,'pool',to_jsonb(choices),'collection',public.get_player_car_collection(p_player_id));
end;
$$;
create or replace function public.buy_car_container_coins_v2(p_player_id bigint,p_rarity text,p_request_id uuid)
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
  insert into public.player_car_containers(player_id,rarity,pool_version) values(p_player_id,p_rarity,2) returning id into new_box;
  insert into public.car_coin_orders(player_id,request_id,rarity,amount,container_id)
    values(p_player_id,p_request_id,p_rarity,price,new_box);
  return jsonb_build_object('ok',true,'coins',balance,'container_id',new_box,'collection',public.get_player_car_collection(p_player_id));
end;
$$;
create or replace function public.create_car_star_order_v2(p_player_id bigint,p_rarity text,p_payload text)
returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare price integer; tg_id bigint;
begin
  select stars into price from public.car_container_prices where rarity=p_rarity;
  if not found then raise exception 'Unknown rarity'; end if;
  select telegram_id into tg_id from public.players where id=p_player_id;
  if not found then raise exception 'Player not found'; end if;
  insert into public.car_star_orders(payload,player_id,telegram_id,rarity,amount,pool_version)
    values(p_payload,p_player_id,tg_id,p_rarity,price,2);
  return price;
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
  insert into public.player_car_containers(player_id,rarity,pool_version) values(o.player_id,o.rarity,o.pool_version) returning id into new_box;
  update public.car_star_orders set status='paid',charge_id=p_charge_id,container_id=new_box,paid_at=now() where payload=p_payload;
  return jsonb_build_object('ok',true,'container_id',new_box);
end;
$$;
revoke all on function public.buy_car_container_coins_v2(bigint,text,uuid),public.create_car_star_order_v2(bigint,text,text),public.complete_car_star_order(text,bigint,text,integer,text),public.get_player_car_collection(bigint),public.open_player_car_container(bigint,uuid) from public,anon,authenticated;
grant execute on function public.buy_car_container_coins_v2(bigint,text,uuid),public.create_car_star_order_v2(bigint,text,text),public.complete_car_star_order(text,bigint,text,integer,text),public.get_player_car_collection(bigint),public.open_player_car_container(bigint,uuid) to service_role;
commit;
