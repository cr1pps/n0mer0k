-- Additive, service-only store. No changes to existing player inventories.
create table public.shop_catalog (
 id text primary key, slot text not null, name text not null,
 price integer not null check(price>0), color text not null, icon text not null,
 description text not null, slots integer not null default 0 check(slots>=0),
 active boolean not null default true
);
insert into public.shop_catalog(id,slot,name,price,color,icon,description,slots) values
('frame-gold','frame','Золотая рамка',79,'#d4af37','✦','Декоративная рамка всех твоих номеров в игре и гараже.',0),
('frame-neon','frame','Неоновая рамка',59,'#00dcff','⚡','Декоративная рамка всех твоих номеров в игре и гараже.',0),
('frame-ruby','frame','Рубиновая рамка',89,'#f43f5e','♦','Декоративная рамка всех твоих номеров в игре и гараже.',0),
('frame-ice','frame','Ледяная рамка',69,'#a5e5ff','❄','Декоративная рамка всех твоих номеров в игре и гараже.',0),
('frame-emerald','frame','Изумрудная рамка',79,'#10b981','◆','Декоративная рамка всех твоих номеров в игре и гараже.',0),
('frame-space','frame','Космическая рамка',149,'#a855f7','✷','Декоративная рамка всех твоих номеров в игре и гараже.',0),
('frame-diamond','frame','Бриллиантовая рамка',199,'#e1e9fa','💎','Декоративная рамка всех твоих номеров в игре и гараже.',0),
('frame-fire','frame','Огненная рамка',129,'#ff7518','🔥','Декоративная рамка всех твоих номеров в игре и гараже.',0),
('effect-gold','effect','Золотой взрыв',99,'#f6c453','✦','Цветной световой эффект завершения прокрутки номера.',0),
('effect-electric','effect','Электрический разряд',129,'#38bdf8','⚡','Цветной световой эффект завершения прокрутки номера.',0),
('effect-fire','effect','Огненное выпадение',119,'#fb6235','🔥','Цветной световой эффект завершения прокрутки номера.',0),
('effect-space','effect','Космический портал',199,'#ad70ff','🌌','Цветной световой эффект завершения прокрутки номера.',0),
('effect-ice','effect','Ледяной взрыв',99,'#a5e5ff','❄','Цветной световой эффект завершения прокрутки номера.',0),
('effect-diamond','effect','Алмазный дождь',249,'#e1e9fa','💎','Цветной световой эффект завершения прокрутки номера.',0),
('garage-vip','garage','VIP-гараж',249,'#c49b4c','🏛','Цветовое оформление фона гаража.',0),
('garage-cyber','garage','Киберпанк',199,'#8756ff','🌆','Цветовое оформление фона гаража.',0),
('garage-tokyo','garage','Tokyo Garage',179,'#f43f5e','🏮','Цветовое оформление фона гаража.',0),
('garage-penthouse','garage','Пентхаус',349,'#60a5fa','🌃','Цветовое оформление фона гаража.',0),
('garage-bunker','garage','Секретный бункер',149,'#82966c','🛡','Цветовое оформление фона гаража.',0),
('garage-space','garage','Космический ангар',299,'#5278f8','🪐','Цветовое оформление фона гаража.',0),
('nick-gold','nick','Золотой никнейм',49,'#e9bd50','✦','Оформление имени в карточке профиля.',0),
('nick-gradient','nick','Градиентный никнейм',79,'#ad70ff','🌈','Оформление имени в карточке профиля.',0),
('nick-animated','nick','Анимированный никнейм',149,'#39d8ff','✨','Оформление имени в карточке профиля.',0),
('avatar-neon','avatar','Неоновая рамка аватара',59,'#00dcff','⚡','Декоративное кольцо аватара в карточке профиля.',0),
('avatar-diamond','avatar','Бриллиантовая рамка аватара',149,'#e1e9fa','💎','Декоративное кольцо аватара в карточке профиля.',0),
('profile-animated','profile','Анимированный фон профиля',199,'#a855f7','🌌','Цветной анимированный фон карточки профиля.',0),
('title-millionaire','title','Миллионер',99,'#e9bd50','💰','Титул в карточке профиля.',0),
('title-magnate','title','Автомагнат',149,'#fbbf24','🚘','Титул в карточке профиля.',0),
('title-king','title','Король дорог',199,'#f97316','👑','Титул в карточке профиля.',0),
('title-legend','title','Легенда',299,'#a855f7','🏆','Титул в карточке профиля.',0),
('badge-crown','badge','Значок короны',99,'#e9bd50','👑','Значок в карточке профиля.',0),
('badge-diamond','badge','Значок бриллианта',149,'#b5e7ff','💎','Значок в карточке профиля.',0),
('car-neon','car','Неоновая подсветка',79,'#d946ef','⚡','Визуальный фильтр изображений твоих автомобилей; модель не меняется.',0),
('car-gold','car','Золотая стилизация',199,'#e9bd50','✦','Визуальный фильтр изображений твоих автомобилей; модель не меняется.',0),
('car-carbon','car','Карбоновая стилизация',129,'#94a3b8','▧','Визуальный фильтр изображений твоих автомобилей; модель не меняется.',0),
('car-chameleon','car','Окрас хамелеон',149,'#49ddae','🌈','Визуальный фильтр изображений твоих автомобилей; модель не меняется.',0),
('vault-5','vault','+5 мест в сейфе',119,'#60a5fa','🔐','Постоянное увеличение вместимости сейфа. Можно покупать повторно.',5),
('vault-15','vault','+15 мест в сейфе',299,'#60a5fa','🔐','Постоянное увеличение вместимости сейфа. Можно покупать повторно.',15),
('vault-30','vault','+30 мест в сейфе',549,'#60a5fa','🔐','Постоянное увеличение вместимости сейфа. Можно покупать повторно.',30);
create table public.shop_owned (
 player_id bigint not null references public.players(id) on delete cascade,
 item_id text not null references public.shop_catalog(id),
 purchased_at timestamptz not null default now(), primary key(player_id,item_id)
);
create table public.shop_equipped (
 player_id bigint not null, slot text not null, item_id text not null,
 primary key(player_id,slot),
 foreign key(player_id,item_id) references public.shop_owned(player_id,item_id) on delete cascade
);
create table public.shop_orders (
 payload text primary key, player_id bigint not null references public.players(id) on delete cascade,
 telegram_id bigint not null, item_id text not null references public.shop_catalog(id),
 amount integer not null check(amount>0), slots integer not null check(slots>=0),
 status text not null default 'pending' check(status in ('pending','approved','paid','refunded')),
 checkout_id text unique, charge text unique,
 created_at timestamptz not null default now(), paid_at timestamptz
);
create index shop_orders_player_idx on public.shop_orders(player_id,created_at desc);
alter table public.shop_catalog enable row level security;
alter table public.shop_owned enable row level security;
alter table public.shop_equipped enable row level security;
alter table public.shop_orders enable row level security;
revoke all on public.shop_catalog,public.shop_owned,public.shop_equipped,public.shop_orders from public,anon,authenticated;
grant all on public.shop_catalog,public.shop_owned,public.shop_equipped,public.shop_orders to service_role;
create function public.shop_create_order(p_player_id bigint,p_item_id text,p_payload text)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare c public.shop_catalog%rowtype; tid bigint;
begin
 select telegram_id into tid from public.players where id=p_player_id for update;
 if not found then raise exception 'Player not found'; end if;
 select * into c from public.shop_catalog where id=p_item_id and active;
 if not found then raise exception 'Item not available'; end if;
 if c.slots=0 and exists(select 1 from public.shop_owned where player_id=p_player_id and item_id=c.id) then
  raise exception 'Item already owned';
 end if;
 insert into public.shop_orders(payload,player_id,telegram_id,item_id,amount,slots)
 values(p_payload,p_player_id,tid,c.id,c.price,c.slots);
 return jsonb_build_object('name',c.name,'description',c.description,'price',c.price);
end; $$;
create function public.shop_validate_order(p_payload text,p_telegram_id bigint,p_currency text,p_total_amount integer,p_checkout_id text)
returns boolean language plpgsql security invoker set search_path=public as $$
declare o public.shop_orders%rowtype;
begin
 select * into o from public.shop_orders where payload=p_payload for update;
 if not found or p_currency is distinct from 'XTR' or o.telegram_id is distinct from p_telegram_id or o.amount is distinct from p_total_amount or coalesce(p_checkout_id,'')='' then return false; end if;
 if o.status='approved' then return o.checkout_id=p_checkout_id; end if;
 if o.status<>'pending' or o.created_at<now()-interval '30 minutes' then return false; end if;
 perform 1 from public.players where id=o.player_id for update;
 if o.slots=0 and exists(select 1 from public.shop_owned where player_id=o.player_id and item_id=o.item_id) then return false; end if;
 update public.shop_orders set status='approved',checkout_id=p_checkout_id where payload=o.payload;
 return true;
end; $$;
create function public.shop_complete_order(p_payload text,p_telegram_id bigint,p_currency text,p_total_amount integer,p_charge_id text)
returns boolean language plpgsql security invoker set search_path=public as $$
declare o public.shop_orders%rowtype; inserted integer;
begin
 if coalesce(p_charge_id,'')='' then raise exception 'Missing charge ID'; end if;
 select * into o from public.shop_orders where payload=p_payload for update;
 if not found or p_currency is distinct from 'XTR' or o.telegram_id is distinct from p_telegram_id or o.amount is distinct from p_total_amount then return false; end if;
 if o.status='paid' then return o.charge=p_charge_id; end if;
 if o.status='refunded' then return false; end if;
 if o.status<>'approved' then return false; end if;
 perform 1 from public.players where id=o.player_id for update;
 if o.slots>0 then
  update public.players set vault_slots=vault_slots+o.slots where id=o.player_id;
 else
  insert into public.shop_owned(player_id,item_id) values(o.player_id,o.item_id) on conflict do nothing;
  get diagnostics inserted=row_count;
  if inserted=0 then
   update public.shop_orders set status='refunded',charge=p_charge_id where payload=o.payload;
   return false;
  end if;
 end if;
 update public.shop_orders set status='paid',charge=p_charge_id,paid_at=now() where payload=o.payload;
 return true;
end; $$;
create function public.shop_equip(p_player_id bigint,p_slot text,p_item_id text)
returns boolean language plpgsql security invoker set search_path=public as $$
begin
 if p_slot not in ('frame','effect','garage','nick','avatar','profile','title','badge','car') then return false; end if;
 if p_item_id is null then
  delete from public.shop_equipped where player_id=p_player_id and slot=p_slot;
  return true;
 end if;
 if not exists(select 1 from public.shop_owned o join public.shop_catalog c on c.id=o.item_id where o.player_id=p_player_id and c.id=p_item_id and c.slot=p_slot and c.slots=0) then return false; end if;
 insert into public.shop_equipped(player_id,slot,item_id) values(p_player_id,p_slot,p_item_id)
 on conflict(player_id,slot) do update set item_id=excluded.item_id;
 return true;
end; $$;
revoke all on function public.shop_create_order(bigint,text,text),public.shop_validate_order(text,bigint,text,integer,text),public.shop_complete_order(text,bigint,text,integer,text),public.shop_equip(bigint,text,text) from public,anon,authenticated;
grant execute on function public.shop_create_order(bigint,text,text),public.shop_validate_order(text,bigint,text,integer,text),public.shop_complete_order(text,bigint,text,integer,text),public.shop_equip(bigint,text,text) to service_role;
