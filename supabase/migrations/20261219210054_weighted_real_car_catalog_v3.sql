alter table public.player_car_containers drop constraint player_car_containers_pool_version_check, add constraint player_car_containers_pool_version_check check(pool_version in (1,2,3));
alter table public.car_star_orders drop constraint car_star_orders_pool_version_check, add constraint car_star_orders_pool_version_check check(pool_version in (1,2,3));
alter table public.car_reward_pool drop constraint car_reward_pool_pool_version_check, add constraint car_reward_pool_pool_version_check check(pool_version in (1,2,3));
alter table public.car_reward_pool add column weight_bp integer check(weight_bp between 1 and 10000), add constraint v3_weights check(pool_version<>3 or weight_bp is not null);
insert into public.car_reward_pool(pool_version,rarity,car_id,ordinal,weight_bp) values
(3,'common','lada_2107',1,1400),
(3,'common','lada_granta',2,1300),
(3,'common','kia_rio',3,1100),
(3,'common','hyundai_solaris',4,1000),
(3,'common','lada_vesta',5,900),
(3,'common','toyota_corolla',6,800),
(3,'common','volkswagen_polo',7,700),
(3,'common','renault_logan',8,600),
(3,'common','lada_niva',9,550),
(3,'common','lada_kalina',10,500),
(3,'common','renault_duster',11,400),
(3,'common','skoda_octavia',12,350),
(3,'common','uaz_bukhanka',13,250),
(3,'common','vw_golf',14,150),
(3,'rare','toyota_camry_xv70',1,1800),
(3,'rare','toyota_land_cruiser_100',2,1500),
(3,'rare','mercedes_w124',3,1200),
(3,'rare','bmw_e34',4,1000),
(3,'rare','toyota_mark_ii_jzx90',5,900),
(3,'rare','mercedes_benz_w140',6,800),
(3,'rare','bmw_e30',7,700),
(3,'rare','subaru_impreza_wrx',8,600),
(3,'rare','honda_civic_ek9',9,500),
(3,'rare','mazda_mx5_na',10,400),
(3,'rare','mitsubishi_lancer_evo_ix',11,300),
(3,'rare','vw_transporter_t1',12,200),
(3,'rare','mazda_rx_7_fd',13,70),
(3,'rare','audi_rs2',14,30),
(3,'epic','mercedes_amg_g63',1,1900),
(3,'epic','bmw_m5_f90',2,1600),
(3,'epic','ford_mustang_gt',3,1300),
(3,'epic','audi_rs6_c8',4,1100),
(3,'epic','nissan_gt_r_r35',5,900),
(3,'epic','dodge_challenger',6,800),
(3,'epic','bmw_m3_e46',7,700),
(3,'epic','audi_r8',8,600),
(3,'epic','chevrolet_corvette_c8',9,400),
(3,'epic','toyota_supra_mk4',10,300),
(3,'epic','nissan_skyline_r34',11,200),
(3,'epic','lamborghini_huracan',12,130),
(3,'epic','porsche_911_gt3_rs',13,50),
(3,'epic','honda_nsx_na1',14,20),
(3,'legendary','lamborghini_countach',1,2200),
(3,'legendary','ferrari_laferrari',2,1800),
(3,'legendary','porsche_918',3,1500),
(3,'legendary','bugatti_chiron',4,1200),
(3,'legendary','ferrari_f40',5,1000),
(3,'legendary','mclaren_p1',6,800),
(3,'legendary','mercedes_benz_300_sl',7,600),
(3,'legendary','porsche_carrera_gt',8,400),
(3,'legendary','lamborghini_miura',9,250),
(3,'legendary','koenigsegg_jesko',10,150),
(3,'legendary','pagani_zonda',11,80),
(3,'legendary','mclaren_f1',12,20);
do $$ begin if exists(select from public.car_reward_pool where pool_version=3 group by rarity having sum(weight_bp)<>10000) then raise exception 'Incorrect weight total';end if;end $$;
CREATE OR REPLACE FUNCTION public.get_player_car_collection(p_player_id bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
select jsonb_build_object(
 'catalog_version',3,
 'progress',0,
 'owned',coalesce((select jsonb_object_agg(car_id,quantity) from (
 select car_id,count(*) quantity from public.player_car_containers where player_id=p_player_id and opened_at is not null group by car_id) owned_rows),'{}'::jsonb),
 'boxes',coalesce((select jsonb_agg(jsonb_build_object('rarity',rarity,'count',quantity,'next_id',next_id) order by rarity) from (
 select rarity,count(*) quantity,(array_agg(id order by created_at,id))[1] next_id from public.player_car_containers where player_id=p_player_id and opened_at is null group by rarity) b),'[]'::jsonb),
 'box_pools',coalesce((select jsonb_agg(jsonb_build_object('rarity',rarity,'pool_version',pool_version,'count',quantity,'next_id',next_id) order by rarity,pool_version) from (
 select rarity,pool_version,count(*) quantity,(array_agg(id order by created_at,id))[1] next_id from public.player_car_containers where player_id=p_player_id and opened_at is null group by rarity,pool_version) b),'[]'::jsonb),
 'pools',(select jsonb_agg(jsonb_build_object('rarity',rarity,'version',pool_version,'cars',cars,'weights',weights) order by pool_version,rarity) from (
 select rarity,pool_version,jsonb_agg(car_id order by ordinal) cars,jsonb_object_agg(car_id,weight_bp) weights from public.car_reward_pool group by rarity,pool_version) p)
);
$function$
;
CREATE OR REPLACE FUNCTION public.open_player_car_container(p_player_id bigint, p_container_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare box public.player_car_containers%rowtype; choices text[]; reward text; replayed boolean; ticket integer;
begin
 select * into box from public.player_car_containers where id=p_container_id and player_id=p_player_id for update;
 if not found then return jsonb_build_object('ok',false,'error','Контейнер не найден'); end if;
 select array_agg(car_id order by ordinal) into choices from public.car_reward_pool where pool_version=box.pool_version and rarity=box.rarity;
 if coalesce(cardinality(choices),0)=0 then raise exception 'Missing reward pool'; end if;
 replayed:=box.opened_at is not null;
 if replayed then reward:=box.car_id;
 else
  if box.pool_version=3 then
   ticket:=floor(random()*10000)::integer;
   select car_id into strict reward from (
     select car_id,ordinal,sum(weight_bp) over(order by ordinal) upper_bound from public.car_reward_pool
     where rarity=box.rarity and pool_version=3
   ) w where upper_bound>ticket order by ordinal limit 1;
  else
   reward:=choices[1+floor(random()*cardinality(choices))::integer];
  end if;
  update public.player_car_containers set opened_at=now(),car_id=reward where id=box.id;
 end if;
 return jsonb_build_object('ok',true,'car_id',reward,'already_opened',replayed,'pool_version',box.pool_version,'pool',to_jsonb(choices),'collection',public.get_player_car_collection(p_player_id));
end;
$function$
;
CREATE OR REPLACE FUNCTION public.buy_car_container_coins_v3(p_player_id bigint, p_rarity text, p_request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
  insert into public.player_car_containers(player_id,rarity,pool_version) values(p_player_id,p_rarity,3) returning id into new_box;
  insert into public.car_coin_orders(player_id,request_id,rarity,amount,container_id)
    values(p_player_id,p_request_id,p_rarity,price,new_box);
  return jsonb_build_object('ok',true,'coins',balance,'container_id',new_box,'collection',public.get_player_car_collection(p_player_id));
end;
$function$
;
CREATE OR REPLACE FUNCTION public.create_car_star_order_v3(p_player_id bigint, p_rarity text, p_payload text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare price integer; tg_id bigint;
begin
  select stars into price from public.car_container_prices where rarity=p_rarity;
  if not found then raise exception 'Unknown rarity'; end if;
  select telegram_id into tg_id from public.players where id=p_player_id;
  if not found then raise exception 'Player not found'; end if;
  insert into public.car_star_orders(payload,player_id,telegram_id,rarity,amount,pool_version)
    values(p_payload,p_player_id,tg_id,p_rarity,price,3);
  return price;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.award_car_containers_on_spin()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  delta bigint;
  accumulated bigint;
  roll double precision;
begin
  delta := new.total_spins-old.total_spins;
  if delta <= 0 then return new; end if;
  insert into public.player_car_progress(player_id) values(new.player_id)
    on conflict(player_id) do nothing;
  select spin_remainder + delta into accumulated
    from public.player_car_progress where player_id=new.player_id for update;
  while accumulated >= 10 loop
    roll := random();
    insert into public.player_car_containers(player_id,pool_version,rarity)
      values(new.player_id,3,case when roll < 0.65 then 'common'
        when roll < 0.90 then 'rare' when roll < 0.98 then 'epic' else 'legendary' end);
    accumulated := accumulated-10;
  end loop;
  update public.player_car_progress set spin_remainder=accumulated::integer
    where player_id=new.player_id;
  return new;
end;
$function$
;
revoke all on function public.buy_car_container_coins_v3,public.create_car_star_order_v3 from public,anon,authenticated;
grant execute on function public.buy_car_container_coins_v3,public.create_car_star_order_v3 to service_role;