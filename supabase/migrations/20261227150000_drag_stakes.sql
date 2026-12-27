-- price on drag_join is a stake in game coins. The server owns all timestamps.
alter table public.drag_lanes add column stake integer not null default 0 check(stake in (0,10000,50000,100000)),
 add column crossing int, add column outcome text, add column paid int;
create table public.drag_pots(
 left_ticket uuid primary key, right_ticket uuid unique not null,
 racer1 bigint not null, racer2 bigint not null, amount int not null check(amount in (10000,50000,100000)),
 started timestamptz not null, settled timestamptz, winner bigint, reason text,
 check(racer1<>racer2));
alter table public.drag_pots enable row level security;
revoke all on public.drag_pots from public,anon,authenticated;
grant select,insert,update on public.drag_pots to service_role;
create index drag_unpaid on public.drag_pots(started) where settled is null;

-- Mirror laneAt in src/lib/drag.ts once per accepted input, never per frame.
create function public.drag_crossing(l public.drag_lanes) returns int language plpgsql immutable set search_path='' as $$
declare
 lim float8[]:='{13,23,33,44,57,74}'; acc float8[]:='{7.6,6.2,4.9,3.9,3.1,2.4}';
 power float8:=case l.class when 'common' then .83 when 'epic' then 1.18 when 'legendary' then 1.38 else 1 end;
 engine int:=4*(l.spec->>'engine')::int; turbo int:=6*(l.spec->>'turbo')::int;
 box int:=(l.spec->>'gearbox')::int; speed float8:=0; metres float8:=0;
 gear int:=1; available int:=0; idx int:=2; boost_end int:=0; rpm float8; bonus int;
begin
 if l.inputs[1] is null or l.inputs[1]<0 then return null; end if;
 for i in l.inputs[1]+1..4200 loop
  if i>=available then
   bonus:=engine+case when gear>=3 then turbo else 0 end+case when i<=boost_end then 40 else 0 end;
   speed:=least(lim[gear],speed+power*(1+bonus/100::float8)*acc[gear]/100);
  end if;
  metres:=metres+speed/100;
  if metres>=402 then return i; end if;
  if l.inputs[idx]=i then
   idx:=idx+1;
   if i>=available and gear<6 then
    rpm:=speed/lim[gear];
    available:=i+round((case when rpm<.84 then 72 when rpm<=.97 then 10 else 48 end)*(1-.2*box))::int;
    gear:=gear+1;
   end if;
  end if;
  if i=l.nitro_at and gear>=3 then boost_end:=i+300; end if;
 end loop;
 return null;
end $$;

create function public.drag_resolve(j uuid, quit boolean default false) returns void language plpgsql set search_path='' as $$
declare a public.drag_lanes; b public.drag_lanes; t int; w bigint; why text; at_time timestamptz;
begin
 perform pg_advisory_xact_lock(4022601);
 select * into a from public.drag_lanes where ticket=j;
 if not found or a.green_at is null or a.stake=0 or a.outcome is not null then return; end if;
 select * into strict b from public.drag_lanes where ticket=a.opponent and opponent=j;
 at_time:=clock_timestamp();
 t:=floor(extract(epoch from (at_time-a.green_at))*100);
 if a.inputs[1]<0 or b.inputs[1]<0 then
  why:='Фальстарт'; w:=case when a.inputs[1]<0 then b.owner else a.owner end;
 elsif least(a.crossing,b.crossing)<=t then
  why:='Финиш';
  if a.crossing is distinct from b.crossing then
   w:=case when a.crossing=least(a.crossing,b.crossing) then a.owner else b.owner end;
  end if;
 elsif t>=4200 then why:='Время истекло';
 elsif quit then why:='Выход'; w:=b.owner;
 else return;
 end if;
 update public.drag_pots set settled=at_time,winner=w,reason=why
 where (left_ticket=j or right_ticket=j) and settled is null;
 if not found then raise exception 'Банк заезда недоступен'; end if;
 perform id from public.players where id in(a.owner,b.owner) order by id for update;
 update public.players set coins=coins+case when w is null then a.stake else 2*a.stake end
 where id in(a.owner,b.owner) and (w is null or id=w);
 update public.drag_lanes set paid=case when w is null then stake when owner=w then 2*stake else 0 end,
 outcome=case when w is null then 'Ничья' when owner=w then 'Победа' else 'Поражение' end||' · '||lower(why)
 where ticket in(j,a.opponent);
end $$;

create function public.drag_receipt(j uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('outcome',d.outcome,'paid',d.paid,'coins',p.coins)
 from public.drag_lanes d join public.players p on p.id=d.owner where d.ticket=j
$$;
revoke all on function public.drag_crossing(public.drag_lanes),public.drag_resolve(uuid,boolean),public.drag_receipt(uuid) from public,anon,authenticated;
grant execute on function public.drag_crossing(public.drag_lanes),public.drag_resolve(uuid,boolean),public.drag_receipt(uuid) to service_role;

-- Resolve even when both browsers disappear.
select cron.schedule('drag-stakes-cleanup','* * * * *',
 $job$select public.drag_resolve(left_ticket) from public.drag_pots where settled is null and started<=now()-interval '42 seconds'$job$);
create or replace function public.drag_service(uid bigint,op text,args jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare p bigint; balance bigint; c uuid:=(args->>'carId')::uuid; v public.player_car_containers; b public.drag_builds;
 k text:=args->>'part'; n int; cost int:=0; item text; token text; j uuid; a public.drag_lanes; other public.drag_lanes;
 nowt timestamptz; t int; fuel int; rating int; look jsonb:='{}'; target int;
begin
 select id into p from public.players where telegram_id=uid;
 if p is null then raise exception 'Профиль не найден'; end if;
 if op='drag_poll' or op='drag_leave' or op='drag_join' then
  j:=(args->>'ticket')::uuid;
  if j is null then raise exception 'Нет заявки'; end if;
  perform pg_advisory_xact_lock(4022601);
  nowt:=clock_timestamp();
  if op='drag_join' then
   cost:=coalesce((args->>'price')::int,0);
   if cost not in (0,10000,50000,100000) then raise exception 'Недоступная ставка'; end if;
   select * into a from public.drag_lanes where owner=p;
   if a.stake>0 and a.green_at is not null and a.outcome is null then
    perform public.drag_resolve(a.ticket);
    if exists(select from public.drag_lanes where owner=p and outcome is null) then raise exception 'Заезд ещё идёт'; end if;
   end if;
   if exists(select from public.drag_pots where left_ticket=j or right_ticket=j) then raise exception 'Заявка уже использована'; end if;
  elsif exists(select from public.drag_lanes where ticket=j and owner=p and stake>0 and green_at is not null) then
   perform public.drag_resolve(j,op='drag_leave');
   if exists(select from public.drag_lanes where ticket=j and outcome is not null) then return public.drag_receipt(j); end if;
  end if;
  if op='drag_leave' then
   update public.drag_lanes set abandoned=true where owner=p and ticket=j;
   return '{}'::jsonb;
  end if;
  if op='drag_poll' then
   select * into a from public.drag_lanes where owner=p and ticket=j and not abandoned;
   if not found or (a.green_at is null or a.stake=0) and a.seen<nowt-interval '10 seconds' then raise exception 'Поиск завершён. Начни заново.'; end if;
   if a.opponent is null then
    update public.drag_lanes set seen=nowt where owner=p;
    return '{"waiting":true}'::jsonb;
   end if;
   select * into other from public.drag_lanes where ticket=a.opponent and opponent=j;
   if not found or other.abandoned or (a.green_at is null or a.stake=0) and other.seen<nowt-interval '9 seconds' then raise exception 'Соперник вышел из заезда'; end if;
   if a.green_at is null and other.ready then
    if a.stake>0 then
     perform id from public.players where id in(p,other.owner) order by id for update;
     if (select min(coins) from public.players where id in(p,other.owner))<a.stake then raise exception 'Одному из игроков не хватает ₽. Ставки не списаны.'; end if;
     update public.players set coins=coins-a.stake where id in(p,other.owner);
    end if;
    nowt:=clock_timestamp();
    a.green_at:=nowt+interval '5 seconds';
    if a.stake>0 then
     insert into public.drag_pots(left_ticket,right_ticket,racer1,racer2,amount,started)
      values(j,a.opponent,p,other.owner,a.stake,a.green_at);
    end if;
    update public.drag_lanes set green_at=a.green_at where owner in (p,other.owner);
   end if;
   t:=floor(extract(epoch from (nowt-a.green_at))*100);
   if t>5000 then raise exception 'Время заезда истекло'; end if;
   if args->>'event'='press' and cardinality(a.inputs)<6 then
    if t is null then raise exception 'Дождись старта'; end if;
    if cardinality(a.inputs)=coalesce((args->>'seq')::int,-1) and (cardinality(a.inputs)=0 or t>=a.inputs[cardinality(a.inputs)]+4) then
     a.inputs:=array_append(a.inputs,t);
    end if;
   end if;
   if args->>'event'='boost' and a.inputs[1]>=0 and a.nitro_at is null and cardinality(a.inputs)>=3 and t between 0 and 3500 then
    insert into public.drag_uses(owner,run) values(p,j);
    update public.drag_fuel set remaining=remaining-1 where owner=p and remaining>0;
    if not found then raise exception 'Нет нитро'; end if;
    a.nitro_at:=t;
   end if;
   if a.stake>0 and args->>'event' in ('press','boost') then a.crossing:=public.drag_crossing(a); end if;
   update public.drag_lanes set seen=nowt,ready=true,inputs=a.inputs,nitro_at=a.nitro_at,crossing=a.crossing where owner=p;
   if a.stake>0 and args->>'event' is not null then
    perform public.drag_resolve(j);
    if exists(select from public.drag_lanes where ticket=j and outcome is not null) then return public.drag_receipt(j); end if;
   end if;
   return jsonb_build_object('tick',t,'coins',(select coins from public.players where id=p),'me',jsonb_build_object('model',a.model,'spec',a.spec,'inputs',a.inputs,'boost',a.nitro_at),
    'peer',jsonb_build_object('model',other.model,'look',(select d.look from public.drag_builds d where d.owner=other.owner and d.car=other.car),'spec',other.spec,'inputs',other.inputs,'boost',other.nitro_at),
    'class',a.class,'name',coalesce((select nullif(username,'') from public.players where id=other.owner),'Игрок'));
  end if;
 end if;
 select coins into balance from public.players where id=p for update;
 select * into v from public.player_car_containers where id=c and player_id=p and opened_at is not null and car_id is not null and upgrade_consumed_at is null for update;
 if not found or exists(select from public.market_listings where car_container_id=c and status='active') then raise exception 'Машина недоступна'; end if;
 insert into public.drag_builds(owner,car) values(p,c) on conflict do nothing;
 select * into b from public.drag_builds where owner=p and car=c for update;
 if op='drag_style' then
  foreach k in array array['paint','glass','rim','light','spoiler','kit','vinyl','lamps','stance'] loop
   -- An older client may only send the original four fields.
   if k in ('spoiler','kit','vinyl','lamps','stance') and not coalesce((args->'look') ? k,false) then
    n:=coalesce((b.look->>k)::int,0);
   else
    n:=(args->'look'->>k)::int;
   end if;
   if n is null or n<0 or n>(case k when 'paint' then 7 when 'light' then 8 else 3 end) then raise exception 'Проверь вариант'; end if;
   item:=k||n;
   if n>0 and not(item=any(b.owned)) then
    b.owned:=array_append(b.owned,item);cost:=cost+50000;
   end if;
   look:=look||jsonb_build_object(k,n);
  end loop;
  b.look:=look;
 elsif op='drag_part' then
  if k is null or k not in ('engine','turbo','gearbox') then raise exception 'Нет детали'; end if;
  target:=(args->>'level')::int;
  if target is null or target not in (1,2) or target<>(b.spec->>k)::int+1 then raise exception 'Обнови уровень детали'; end if;
  cost:=case target when 1 then 100000 else 300000 end;
  b.spec:=b.spec||jsonb_build_object(k,target);
 elsif op='drag_invoice' then
  if k is null or (k<>'nitro' and (k not in ('engine','turbo','gearbox') or b.spec->>k<>'2')) then raise exception 'Сначала купи уровень 2'; end if;
  token:='drag:'||gen_random_uuid();cost:=case k when 'nitro' then 9 else 49 end;
  insert into public.drag_orders(payload,owner,tg,car,part,amount) values(token,p,uid,c,k,cost);
  return jsonb_build_object('payload',token,'amount',cost,'model',v.car_id,'part',k);
 elsif op='drag_use' then
  insert into public.drag_uses(owner,run) values(p,(args->>'run')::uuid) on conflict do nothing;
  if found then
   update public.drag_fuel set remaining=remaining-1 where owner=p and remaining>0;
   if not found then raise exception 'Нет нитро'; end if;
  end if;
 elsif op='drag_join' then
  if balance<cost then raise exception 'Недостаточно игровых рублей'; end if;
  rating:=(b.spec->>'engine')::int+(b.spec->>'turbo')::int+(b.spec->>'gearbox')::int;
  if exists(select from public.drag_lanes where owner=p and outcome is null and not abandoned and seen>nowt-interval '9 seconds' and opponent is not null) then raise exception 'Уже есть активный заезд'; end if;
  delete from public.drag_lanes where owner=p or (seen<nowt-interval '2 minutes' and (stake=0 or green_at is null or outcome is not null));
  select * into other from public.drag_lanes where stake=cost and class=v.rarity and opponent is null and not abandoned and seen>nowt-interval '5 seconds'
    order by abs(score-rating),seen limit 1;
  insert into public.drag_lanes(owner,ticket,car,model,class,spec,score,opponent,stake) values(p,j,c,v.car_id,v.rarity,b.spec,rating,other.ticket,cost);
  if other.ticket is not null then update public.drag_lanes set opponent=j where ticket=other.ticket; end if;
  return '{"waiting":true}'::jsonb;
 elsif op<>'drag_info' then raise exception 'Нет операции';
 end if;
 if op in ('drag_part','drag_style') then
  if cost is distinct from (args->>'price')::int then raise exception 'Цена изменилась. Обнови мастерскую.'; end if;
  if cost>balance then raise exception 'Недостаточно игровых рублей'; end if;
  update public.players set coins=coins-cost where id=p returning coins into balance;
  update public.drag_builds as d set spec=b.spec,look=b.look,owned=b.owned where d.owner=p and d.car=c;
 end if;
 select remaining into fuel from public.drag_fuel where owner=p;
 return jsonb_build_object('coins',balance,'look',b.look,'owned',b.owned,'spec',b.spec,'fuel',coalesce(fuel,0));
end $$;
