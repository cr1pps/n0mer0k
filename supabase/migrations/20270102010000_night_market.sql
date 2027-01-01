set local lock_timeout='4s';
create table public.night_offers(
 period timestamp not null, position_no int not null check(position_no between 1 and 6),
 plate text not null, rarity text not null, reward bigint not null check(reward>0),
 discount int not null check(discount between 10 and 25), price bigint not null,
 buyer bigint, sold_at timestamptz, primary key(period,position_no),unique(period,plate),unique(period,buyer),
 check(price>reward*2.15),check((buyer is null)=(sold_at is null))
);
alter table public.night_offers enable row level security;
revoke all on public.night_offers from public,anon,authenticated;
-- A round is identified by its Moscow start, including the date after midnight.
create function public.night_window(moment timestamptz)
returns table(start_at timestamp,next_at timestamp) language sql stable set search_path='' as $$
 with t as (select moment at time zone 'Europe/Moscow' as ts),
 w as (select ts,case when ts::time>=time '22:00' or ts::time<time '06:00'
 then date_trunc('hour',ts)-interval '1 hour'*(extract(hour from ts)::int%2) end s from t)
 select s,coalesce(s+interval '2 hours',date_trunc('day',ts)+interval '22 hours') from w
$$;
revoke all on function public.night_window(timestamptz) from public,anon,authenticated;

create function public.night_market(p bigint, wanted int, expected text, item text, quote bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 t timestamp; boundary timestamp; key_text text; pick public.night_offers%rowtype;
 prices jsonb; seq int; i int; j int; idx int; r text; letters text; digits text; body text; full_code text;
 tier text; pct int; factor numeric; val bigint; left_coins bigint; got bigint; entries jsonb;
 codes text[]:=array['77','97','78','39','23','16','61','99','777','50','54','01','66','25','63','178','177','123','71','86','199','52','98'];
 syms text:='АВЕКМНОРСТУХ';
begin
 select start_at,next_at into t,boundary from public.night_window(clock_timestamp());
 if t is null then
   if wanted is not null then raise exception 'Ночной рынок закрыт';end if;
   return jsonb_build_object('open',false,'offers','[]'::jsonb,'seconds',extract(epoch from (boundary at time zone 'Europe/Moscow')-clock_timestamp()));
 end if;
 key_text:=to_char(t,'YYYYMMDDHH24');
 if wanted is not null and expected is distinct from key_text then raise exception 'Витрина обновилась. Выбери номер заново';end if;
 -- Build a common catalogue once per round, without reserving unsold plates.
 if not exists(select from public.night_offers where period=t) then
   perform pg_advisory_xact_lock(730287,hashtext(key_text));
   if not exists(select from public.night_offers where period=t) then
     seq:=((t::date-date '2000-01-01')*12+extract(hour from t)::int/2);
     prices:=public.spin_prices();
     for i in 1..6 loop
       tier:=(array['rare','rare','superrare','superrare','epic','legendary'])[i];
       pct:=(array[10,15,20,25])[1+(seq+i)%4];
       r:=codes[1+(seq+i*7)%cardinality(codes)];
       for j in 0..63 loop
         idx:=(seq*37+i*113+j*79)%1728;
         letters:=substr(syms,1+idx%12,1)||substr(syms,1+(idx/12)%12,1)||substr(syms,1+idx/144,1);
         if i=5 and j<10 then
           letters:=(array['АМР','ЕКХ','САС','ССС','МОО','АОО','ВОО','СОО','ААМ','ТТТ'])[1+(seq+j)%10];
         end if;
         digits:=case i when 1 then '007' when 2 then '001' when 3 then repeat((1+seq%9)::text,3)
           when 4 then (1+seq%9)::text||'00' when 5 then '555' else '777' end;
         body:=left(letters,1)||digits||right(letters,2);
         full_code:=body||' '||r;
         if exists(select from public.issued_collectibles where plate=full_code)
           or exists(select from public.garage where plate=full_code) then continue;end if;
         factor:=public.plate_combo_score(body,r,'civilian')*case
           when r in ('77','97','99','177','199','777') then 1.35 when r in ('78','98','178') then 1.25
           when r='50' then 1.15 when r in ('23','123') then 1.1 else 1 end;
         val:=round((prices->tier->>'base')::numeric*(1+3*factor/(20+factor))) * public.regional_plate_factor('civilian',letters,r);
         if tier='legendary' and val>3000000 then continue;end if;
         -- The catalogue rate is 3x base. Even 25% off exceeds maximum prestige plus collector markup.
         insert into public.night_offers(period,position_no,plate,rarity,reward,discount,price)
           values(t,i,full_code,tier,val,pct,ceil(val*3::numeric*(100-pct)/100));
         exit;
       end loop;
     end loop;
   end if;
 end if;
 if wanted is not null then
   select coins into left_coins from public.players where id=p for update;
   if not found then raise exception 'Игрок не найден';end if;
   select * into pick from public.night_offers where period=t and position_no=wanted for update;
   if not found or pick.plate is distinct from item or pick.price is distinct from quote then raise exception 'Проверь номер и цену';end if;
   if exists(select from public.night_offers where period=t and buyer=p) then raise exception 'Ты уже купил номер в этой подборке';end if;
   if pick.buyer is not null then raise exception 'Этот номер уже купили';end if;
   if left_coins<pick.price then raise exception 'Недостаточно денег для покупки';end if;
   insert into public.issued_collectibles(plate) values(pick.plate) on conflict do nothing;
   if not found or exists(select from public.garage where plate=pick.plate) then raise exception 'Номер уже недоступен';end if;
   if clock_timestamp() >= (boundary at time zone 'Europe/Moscow') then raise exception 'Время предложения истекло';end if;
   update public.night_offers set buyer=p,sold_at=clock_timestamp() where period=t and position_no=wanted;
   update public.players set coins=coins-pick.price where id=p returning coins into left_coins;
   insert into public.garage(player_id,plate,rarity,reward,plate_kind) values(p,pick.plate,pick.rarity,pick.reward,'civilian') returning id into got;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('slot',n.position_no,'plate',n.plate,'rarity',n.rarity,'price',n.price,
   'base',n.reward,'discount',n.discount,'mine',coalesce(n.buyer=p,false),'sold',n.buyer is not null,
   'taken',exists(select from public.issued_collectibles h where h.plate=n.plate)) order by n.position_no),'[]'::jsonb)
 into entries from public.night_offers n where n.period=t;
 return jsonb_build_object('open',true,'period',key_text,'offers',entries,'coins',left_coins,'garageId',got,
   'seconds',extract(epoch from (boundary at time zone 'Europe/Moscow')-clock_timestamp()));
end $$;
revoke all on function public.night_market(bigint,int,text,text,bigint) from public,anon,authenticated;
grant execute on function public.night_market(bigint,int,text,text,bigint) to service_role;
