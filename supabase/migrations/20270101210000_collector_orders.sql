set local lock_timeout='4s';
create table public.collector_sales (
 player_id bigint not null references public.players(id) on delete cascade,
 day_key date not null, slot int not null check(slot between 1 and 3),
 plate_id bigint not null, amount bigint not null, extra bigint not null,
 sold_at timestamptz not null default now(),
 primary key(player_id,day_key,slot)
);
alter table public.collector_sales enable row level security;
revoke all on public.collector_sales from public,anon,authenticated;
grant select,insert on public.collector_sales to service_role;

create function public.collector_orders(p bigint, pick int default null, item bigint default null,
 expected date default null, quote bigint default null)
returns jsonb language plpgsql set search_path='' as $$
declare
 today date; seed int; digit text; initial_letter text; target text;
 rank_value int; board jsonb; chosen jsonb; extra bigint; sale jsonb; final_balance bigint;
begin
 if pick is not null then
   if pick not between 1 and 3 or item is null or quote is null then raise exception 'Проверь заказ'; end if;
   select coalesce(prestige_rank,0) into rank_value from public.players where id=p for update;
   if not found then raise exception 'Игрок не найден'; end if;
   perform 1 from public.garage where player_id=p and id=item for update;
   if not found then raise exception 'Номер уже недоступен'; end if;
 else
   select coalesce(prestige_rank,0) into rank_value from public.players where id=p;
 end if;
 today:=(clock_timestamp() at time zone 'Europe/Moscow')::date;
 if pick is not null and expected is distinct from today then raise exception 'Заказы обновились. Проверь новые условия'; end if;
 seed:=today-date '2000-01-01';
 digit:=(seed%10)::text;
 initial_letter:=substr('АВЕКМНОРСТУХ',seed%12+1,1);
 target:=(seed%3)::text;
 with tasks(n,title,pct,cap) as (values
   (1,'Последняя цифра перед буквами — '||digit,25,10000),
   (2,'Первая буква — '||initial_letter,50,25000),
   (3,case target when '0' then 'Зеркало · 121, 737, 909…' when '1' then 'Две первые цифры одинаковые' else 'Две последние цифры одинаковые' end,75,50000)
 ), inventory as materialized (
   select * from public.contract_inventory(p) where kind='civilian'
     and plate ~ '^[АВЕКМНОРСТУХ][0-9]{3}[АВЕКМНОРСТУХ]{2} [0-9]{2,3}$'
     and (pick is null or id=item)
 ), offers as (
   select t.n,g.id,g.plate,round(g.reward::numeric*(1+rank_value*.02))::bigint base,
     least(t.cap,greatest(1,round(g.reward::numeric*t.pct/100)))::bigint bonus
   from tasks t join inventory g on case t.n
     when 1 then substr(g.plate,4,1)=digit
     when 2 then left(g.plate,1)=initial_letter
     else case target when '0' then substr(g.plate,2,1)=substr(g.plate,4,1)
       when '1' then substr(g.plate,2,1)=substr(g.plate,3,1)
       else substr(g.plate,3,1)=substr(g.plate,4,1) end end
 )
 select jsonb_agg(jsonb_build_object('slot',t.n,'title',t.title,'pct',t.pct,'cap',t.cap,
   'paid',s.amount,'matches',case when s.amount is null then coalesce(
   (select jsonb_agg(jsonb_build_object('id',o.id,'plate',o.plate,'extra',o.bonus,'total',o.base+o.bonus)
     order by o.base,o.id) from offers o where o.n=t.n),'[]'::jsonb) else '[]'::jsonb end) order by t.n)
 into board from tasks t left join public.collector_sales s on s.player_id=p and s.day_key=today and s.slot=t.n;
 if pick is null then return jsonb_build_object('day',today,'orders',board); end if;
 chosen:=board->(pick-1)->'matches'->0;
 if chosen is null or (chosen->>'total')::bigint is distinct from quote then
   raise exception 'Заказ закрыт, цена изменилась или номер недоступен';
 end if;
 extra:=(chosen->>'extra')::bigint;
 insert into public.collector_sales(player_id,day_key,slot,plate_id,amount,extra)
 values(p,today,pick,item,quote,extra);
 sale:=public.sell_player_plate(p,item);
 update public.players set coins=coins+extra, achievements=case when coins+extra>=1000000
   then coalesce(achievements,'{}'::jsonb)||'{"millionaire":true}'::jsonb else achievements end
 where id=p returning coins into final_balance;
 return jsonb_build_object('paid',quote,'coins',final_balance,'extra',extra);
end $$;
revoke all on function public.collector_orders(bigint,int,bigint,date,bigint) from public,anon,authenticated;
grant execute on function public.collector_orders(bigint,int,bigint,date,bigint) to service_role;
