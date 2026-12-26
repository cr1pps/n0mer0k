-- All calls originate in authenticated edge functions. A build belongs to one owner's car.
create table public.drag_builds(
 owner bigint references public.players(id) on delete cascade,
 car uuid references public.player_car_containers(id) on delete cascade,
 spec jsonb not null default '{"engine":0,"turbo":0,"gearbox":0}',
 look jsonb not null default '{"paint":0,"rim":0,"glass":0,"light":0}',
 owned text[] not null default '{}',primary key(owner,car));
create table public.drag_orders(
 payload text primary key, owner bigint not null, tg bigint not null, car uuid not null,
 part text not null, amount int not null, created timestamptz default now(), checkout text, charge text unique);
create table public.drag_fuel(owner bigint primary key references public.players(id) on delete cascade, remaining int not null default 0 check(remaining>=0));
create table public.drag_uses(owner bigint not null, run uuid not null, used timestamptz default now(), primary key(owner,run));
create table public.drag_lanes(
 owner bigint primary key references public.players(id) on delete cascade, ticket uuid unique not null, car uuid not null,
 model text not null, class text not null, spec jsonb not null, score int not null,
 seen timestamptz not null default now(), opponent uuid, green_at timestamptz, ready boolean default false,
 inputs int[] not null default '{}', nitro_at int, abandoned boolean default false);
create index drag_queue on public.drag_lanes(class,seen) where opponent is null;
alter table public.drag_builds enable row level security;
alter table public.drag_fuel enable row level security;
alter table public.drag_uses enable row level security;
alter table public.drag_orders enable row level security;
alter table public.drag_lanes enable row level security;
revoke all on public.drag_builds,public.drag_fuel,public.drag_uses,public.drag_orders,public.drag_lanes from public,anon,authenticated;
grant select,insert,update,delete on public.drag_builds,public.drag_fuel,public.drag_uses,public.drag_orders,public.drag_lanes to service_role;

create function public.drag_payment(p_payload text,p_telegram_id bigint,p_currency text,p_total_amount int,p_checkout_id text default null,p_charge_id text default null)
returns boolean language plpgsql set search_path='' as $$
declare o public.drag_orders; valid boolean;
begin
 select * into o from public.drag_orders where payload=p_payload for update;
 if not found or o.tg is distinct from p_telegram_id or p_currency is distinct from 'XTR' or o.amount is distinct from p_total_amount then return false; end if;
 if o.charge is not null then return o.charge is not distinct from p_charge_id; end if;
 perform 1 from public.players where id=o.owner and telegram_id=o.tg for update;
 if not found then return false; end if;
 valid:=o.part='nitro' or exists(select from public.player_car_containers c join public.drag_builds b on b.car=c.id and b.owner=c.player_id
 where c.id=o.car and c.player_id=o.owner and c.upgrade_consumed_at is null and b.spec->>o.part='2');
 if not valid then return false; end if;
 if p_charge_id is null then
  if nullif(p_checkout_id,'') is null or o.created<now()-interval '15 minutes' or (o.checkout is not null and o.checkout<>p_checkout_id) then return false; end if;
  update public.drag_orders set checkout=p_checkout_id where payload=p_payload;
  return true;
 end if;
 if o.checkout is null or p_charge_id='' then return false; end if;
 if o.part='nitro' then
  insert into public.drag_fuel values(o.owner,5) on conflict(owner) do update set remaining=public.drag_fuel.remaining+5;
 else
  update public.drag_builds set spec=spec||jsonb_build_object(o.part,3) where owner=o.owner and car=o.car and spec->>o.part='2';
  if not found then return false; end if;
 end if;
 update public.drag_orders set charge=p_charge_id where payload=p_payload;
 return true;
end $$;

create function public.drag_service(uid bigint,op text,args jsonb)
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
  if op='drag_leave' then
   update public.drag_lanes set abandoned=true where owner=p and ticket=j;
   return '{}'::jsonb;
  end if;
  if op='drag_poll' then
   select * into a from public.drag_lanes where owner=p and ticket=j and not abandoned;
   if not found or a.seen<nowt-interval '10 seconds' then raise exception 'Поиск завершён. Начни заново.'; end if;
   if a.opponent is null then
    update public.drag_lanes set seen=nowt where owner=p;
    return '{"waiting":true}'::jsonb;
   end if;
   select * into other from public.drag_lanes where ticket=a.opponent and opponent=j;
   if not found or other.abandoned or other.seen<nowt-interval '9 seconds' then raise exception 'Соперник вышел из заезда'; end if;
   if a.green_at is null and other.ready then
    a.green_at:=nowt+interval '5 seconds';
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
   update public.drag_lanes set seen=nowt,ready=true,inputs=a.inputs,nitro_at=a.nitro_at where owner=p;
   return jsonb_build_object('tick',t,'me',jsonb_build_object('model',a.model,'spec',a.spec,'inputs',a.inputs,'boost',a.nitro_at),
    'peer',jsonb_build_object('model',other.model,'spec',other.spec,'inputs',other.inputs,'boost',other.nitro_at),
    'class',a.class,'name',coalesce((select nullif(username,'') from public.players where id=other.owner),'Игрок'));
  end if;
 end if;
 select coins into balance from public.players where id=p for update;
 select * into v from public.player_car_containers where id=c and player_id=p and opened_at is not null and car_id is not null and upgrade_consumed_at is null for update;
 if not found or exists(select from public.market_listings where car_container_id=c and status='active') then raise exception 'Машина недоступна'; end if;
 insert into public.drag_builds(owner,car) values(p,c) on conflict do nothing;
 select * into b from public.drag_builds where owner=p and car=c for update;
 if op='drag_style' then
  foreach k in array array['paint','glass','rim','light'] loop
   n:=(args->'look'->>k)::int;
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
  rating:=(b.spec->>'engine')::int+(b.spec->>'turbo')::int+(b.spec->>'gearbox')::int;
  if exists(select from public.drag_lanes where owner=p and not abandoned and seen>nowt-interval '9 seconds' and opponent is not null) then raise exception 'Уже есть активный заезд'; end if;
  delete from public.drag_lanes where owner=p or seen<nowt-interval '2 minutes';
  select * into other from public.drag_lanes where class=v.rarity and opponent is null and not abandoned and seen>nowt-interval '5 seconds'
    order by abs(score-rating),seen limit 1;
  insert into public.drag_lanes(owner,ticket,car,model,class,spec,score,opponent) values(p,j,c,v.car_id,v.rarity,b.spec,rating,other.ticket);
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
revoke all on function public.drag_service(bigint,text,jsonb),public.drag_payment(text,bigint,text,int,text,text) from public,anon,authenticated;
grant execute on function public.drag_service(bigint,text,jsonb),public.drag_payment(text,bigint,text,int,text,text) to service_role;
