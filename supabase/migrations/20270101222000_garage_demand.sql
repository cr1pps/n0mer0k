set local lock_timeout='4s';
-- Return the board and actual resale quotes, or settle one confirmed garage sale.
create function public.garage_demand(p bigint, item bigint default null, expected date default null, quote bigint default null)
returns jsonb language plpgsql set search_path='' as $$
declare
 today date; seed int; series text[]; regions text[]; offers jsonb; rate int;
 sale jsonb; extra bigint; balance bigint; badges jsonb; old_balance bigint;
begin
 if item is not null then
   select prestige_rank,coins into rate,old_balance from public.players where id=p for update;
   if not found then raise exception 'Игрок не найден'; end if;
   perform 1 from public.garage where id=item and player_id=p and seasonal_event_id is null and not coalesce(is_vault,false) for update;
   if not found then raise exception 'Номер защищён или уже недоступен'; end if;
 else
   select prestige_rank into rate from public.players where id=p;
 end if;
 today:=(clock_timestamp() at time zone 'Europe/Moscow')::date;
 seed:=today-date '2000-01-01';
 if item is not null and expected is distinct from today then raise exception 'Спрос изменился. Обнови цены';end if;
 -- Select one code from each independent pool. Only exact codes match.
 series:=array[
   (array['АМР','ЕКХ','САС','ССС','АОО','ВОО','МОО','СОО'])[1+seed%8],
   (array['ААА','ООО','ТТТ','РРР','МММ','ККК','ВВВ'])[1+seed%7],
   (array['ААМ','ВОВ','ХАМ','СЕМ','КОТ','ВОС','МУР','ОСА','ХХХ'])[1+seed%9]];
 regions:=array[
   (array['77','97','99','177','197','199','777','797','799','977','997'])[1+seed%11],
   (array['78','50','23','16','66','39','54','25','61','63','52','74','24'])[1+seed%13],
   (array['01','02','03','04','05','06','07','08','09','10','11','12','13','14','15','17','18','19','21','22','26','27','28','29','30','31','32','33','34','35','36','37','38','40','41','42','43','44','45','46','47','48','49','51','53','55','56','57','58','59','60','62','64','65','67','68','69','70','71','72','73','75','76','79','80','81','82','83','84','85','86','87','89','90','92','93','94','95','96','98','101','102','105','113','116','121','122','123','124','125','126','131','133','134','136','138','142','147','150','152','154','155','156','159','161','163','164','166','172','173','174','178','180','181','184','185','186','190','193','196','198','224','250','252','323','550','702','716','750','761','763','774','778','790'])[1+seed%134]];
 with candidates as (
  select g.id,g.plate,greatest(0,coalesce(g.reward,0))::numeric as base,
    case when g.plate_kind='civilian' and g.plate ~ '^[АВЕКМНОРСТУХ][0-9]{3}[АВЕКМНОРСТУХ]{2} [0-9]{2,3}$'
    then (case when (left(g.plate,1)||substr(g.plate,5,2))=any(series) then 20 else 0 end)
       + (case when split_part(g.plate,' ',2)=any(regions) then 10 else 0 end)
    else 0 end pct,
    not coalesce(g.is_vault,false)
    and not exists(select from public.car_plate_links l where l.plate_id=g.id)
    and not exists(select from public.market_listings m where m.plate_id=g.id and m.status='active')
    and not exists(select from public.plate_auctions a where a.plate_id=g.id and a.status='active')
    and not exists(select from public.plate_trade_offers o where o.status='pending' and g.id in (o.give_id,o.want_id)) as available
  from public.garage g where g.player_id=p and g.seasonal_event_id is null and (item is null or g.id=item)
 ), priced as (
   select *,least(50000,round(base*pct/100))::bigint bonus from candidates
 )
 select coalesce(jsonb_object_agg(id::text,jsonb_build_object('plate',plate,'available',available,
   'extra',bonus,'total',round(base*(1+coalesce(rate,0)*.02))::bigint+bonus)),'{}'::jsonb)
 into offers from priced;
 if item is null then
   return jsonb_build_object('day',today,'series',series,'regions',regions,'offers',offers,
     'ttl',extract(epoch from ((today+1)::timestamp at time zone 'Europe/Moscow')-clock_timestamp()));
 end if;
 if (offers->item::text->>'available')::boolean is not true or quote is null or
    (offers->item::text->>'total')::bigint is distinct from quote then
   raise exception 'Цена изменилась или номер занят. Обнови гараж';
 end if;
 extra:=(offers->item::text->>'extra')::bigint;
 sale:=public.sell_player_plate(p,item);
 if (sale->>'coins')::bigint-old_balance+extra is distinct from quote then raise exception 'Цена изменилась. Обнови гараж';end if;
 if extra>0 then
   update public.players set coins=coins+extra,achievements=case when coins+extra>=1000000
     then coalesce(achievements,'{}'::jsonb)||'{"millionaire":true}'::jsonb else achievements end
     where id=p returning coins,achievements into balance,badges;
   sale:=sale||jsonb_build_object('coins',balance,'achievements',badges);
 end if;
 return jsonb_build_object('player',sale,'paid',quote,'extra',extra);
end $$;
revoke all on function public.garage_demand(bigint,bigint,date,bigint) from public,anon,authenticated;
grant execute on function public.garage_demand(bigint,bigint,date,bigint) to service_role;
