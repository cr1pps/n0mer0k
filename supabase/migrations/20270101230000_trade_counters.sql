set local lock_timeout='4s';
alter table public.plate_trade_offers
 add column cash_delta bigint not null default 0 check(cash_delta between -1000000 and 1000000),
 add column counter_of uuid;
-- Positive cash_delta is paid by the sender, negative by the recipient.
create unique index trade_one_counter on public.plate_trade_offers(counter_of) where counter_of is not null;

create or replace function public.social_state(p bigint)
returns jsonb language plpgsql set search_path='' as $$
declare s public.social_profiles%rowtype;
begin
 insert into public.social_profiles(player_id) values(p) on conflict do nothing;
 select * into strict s from public.social_profiles where player_id=p;
 return jsonb_build_object('code',s.code,'balance',s.referral_balance,
 'owner',(select telegram_id from public.players where id=p),
 'coins',(select coins from public.players where id=p),
 'referrals',(select count(*) from public.social_profiles where referrer_id=p),
 'friends',coalesce((select jsonb_agg(jsonb_build_object('code',sp.code,'username',coalesce(u.username,'Игрок'),'level',u.level,'status',f.status,'incoming',f.receiver=p) order by f.created_at desc)
 from public.friend_links f join public.players u on u.id=case when f.sender=p then f.receiver else f.sender end
 join public.social_profiles sp on sp.player_id=u.id where p in(f.sender,f.receiver) and f.status<>'declined'),'[]'::jsonb),
 'offers',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'give',o.give_plate,'want',o.want_plate,'incoming',o.receiver=p,
 'name',coalesce(u.username,'Игрок'),'status',o.status,'code',sp.code,'giveId',o.give_id,'wantId',o.want_id,
 'cash',o.cash_delta,'counter',o.counter_of is not null) order by o.created_at desc)
 from public.plate_trade_offers o join public.players u on u.id=case when o.sender=p then o.receiver else o.sender end
 left join public.social_profiles sp on sp.player_id=u.id where p in(o.sender,o.receiver) and o.status='pending'),'[]'::jsonb));
end $$;

create function public.open_trade_plates(p bigint)
returns table(id bigint,plate text,reward bigint) language sql stable set search_path='' as $$
 select g.id::bigint,g.plate::text,g.reward::bigint from public.garage g where player_id=p
 and not g.is_vault and g.seasonal_event_id is null
 and not exists(select from public.market_listings m where m.plate_id=g.id and m.status='active')
 and not exists(select from public.plate_auctions a where a.plate_id=g.id and a.status='active')
 and not exists(select from public.car_plate_links l where l.plate_id=g.id)
$$;

create or replace function public.social_trade_catalog(p bigint,c uuid,l uuid)
returns jsonb language plpgsql set search_path='' as $$
declare t bigint; partner uuid;
begin
 if l is not null then select seller_id into t from public.market_listings where id=l;
 else select player_id into t from public.social_profiles where code=c;end if;
 if t is null or t=p then raise exception 'Игрок не найден';end if;
 insert into public.social_profiles(player_id) values(t) on conflict do nothing;
 select code into partner from public.social_profiles where player_id=t;
 return jsonb_build_object('code',partner,'name',(select coalesce(username,'Игрок') from public.players where id=t),
 'owner',(select telegram_id from public.players where id=p),'coins',(select coins from public.players where id=p),
 'mine',coalesce((select jsonb_agg(to_jsonb(g)) from (select * from public.open_trade_plates(p) order by reward desc,id limit 200) g),'[]'::jsonb),
 'theirs',coalesce((select jsonb_agg(to_jsonb(g)) from (select * from public.open_trade_plates(t) order by reward desc,id limit 200) g),'[]'::jsonb));
end $$;

create function public.trade_propose(p bigint,c uuid,g bigint,w bigint,delta bigint,parent_id uuid)
returns jsonb language plpgsql set search_path='' as $$
declare t bigint; gp text; wp text; old public.plate_trade_offers%rowtype;
begin
 select player_id into t from public.social_profiles where code=c;
 if t is null or t=p or delta is null or delta not between -1000000 and 1000000 then raise exception 'Проверь игрока и доплату';end if;
 perform id from public.players where id in(p,t) order by id for update;
 if delta>0 and (select coins from public.players where id=p)<delta then raise exception 'Недостаточно денег для доплаты';end if;
 if parent_id is not null then
   select * into old from public.plate_trade_offers where id=parent_id and sender=t and receiver=p and status='pending' for update;
   if not found then raise exception 'Предложение уже закрыто';end if;
   if g=old.want_id and w=old.give_id and delta=-old.cash_delta then raise exception 'Измени номера или доплату';end if;
 end if;
 perform id from public.garage where id in(g,w) order by id for update;
 select plate into gp from public.open_trade_plates(p) where id=g;
 select plate into wp from public.open_trade_plates(t) where id=w;
 if gp is null or wp is null then raise exception 'Номер занят или недоступен';end if;
 if (select count(*) from public.plate_trade_offers where sender=p and status='pending')>=20 then raise exception 'Можно отправить до 20 активных предложений';end if;
 if exists(select from public.plate_trade_offers where sender=p and receiver=t and give_id=g and want_id=w and cash_delta=delta and status='pending') then raise exception 'Такое предложение уже отправлено';end if;
 insert into public.social_profiles(player_id) values(p) on conflict do nothing;
 if parent_id is not null then update public.plate_trade_offers set status='declined' where id=parent_id;end if;
 insert into public.plate_trade_offers(sender,receiver,give_id,want_id,give_plate,want_plate,cash_delta,counter_of)
 values(p,t,g,w,gp,wp,delta,parent_id);
 return public.social_state(p);
end $$;

create function public.trade_decide(p bigint,o uuid,op text,confirmed bigint)
returns jsonb language plpgsql set search_path='' as $$
declare x public.plate_trade_offers%rowtype;
begin
 select * into x from public.plate_trade_offers where id=o and p in(sender,receiver) and status='pending';
 if not found then raise exception 'Предложение уже закрыто';end if;
 perform id from public.players where id in(x.sender,x.receiver) order by id for update;
 select * into x from public.plate_trade_offers where id=o and status='pending' for update;
 if not found then raise exception 'Предложение уже закрыто';end if;
 if op='accept' and x.receiver=p then
   if confirmed is distinct from x.cash_delta then raise exception 'Обнови условия и подтверди доплату';end if;
   perform id from public.garage where id in(x.give_id,x.want_id) order by id for update;
   if not exists(select from public.open_trade_plates(x.sender) where id=x.give_id and plate=x.give_plate)
   or not exists(select from public.open_trade_plates(x.receiver) where id=x.want_id and plate=x.want_plate)
   then raise exception 'Номер занят или недоступен';end if;
   if x.cash_delta<>0 then
     if exists(select from public.players where id=case when x.cash_delta>0 then x.sender else x.receiver end
           and coins<abs(x.cash_delta)) then raise exception 'У плательщика недостаточно денег для доплаты';end if;
     update public.players set coins=coins+case when id=x.sender then -x.cash_delta else x.cash_delta end where id in(x.sender,x.receiver);
   end if;
   update public.garage set player_id=case when id=x.give_id then x.receiver else x.sender end where id in(x.give_id,x.want_id);
   update public.plate_trade_offers set status='accepted' where id=o;
   update public.plate_trade_offers set status='cancelled' where status='pending'
     and (give_id in(x.give_id,x.want_id) or want_id in(x.give_id,x.want_id));
 elsif op='decline' and x.receiver=p then update public.plate_trade_offers set status='declined' where id=o;
 elsif op='cancel' and x.sender=p then update public.plate_trade_offers set status='cancelled' where id=o;
 else raise exception 'Действие недоступно';end if;
 return public.social_state(p);
end $$;

-- Older clients may only confirm exchanges without cash.
create or replace function public.social_trade_offer(p bigint,c uuid,g bigint,w bigint)
returns jsonb language sql set search_path='' as $$ select public.trade_propose(p,c,g,w,0,null) $$;
create or replace function public.social_trade_reply(p bigint,o uuid,op text)
returns jsonb language sql set search_path='' as $$ select public.trade_decide(p,o,op,0) $$;
revoke all on function public.open_trade_plates(bigint), public.trade_propose(bigint,uuid,bigint,bigint,bigint,uuid), public.trade_decide(bigint,uuid,text,bigint) from public,anon,authenticated;
grant execute on function public.open_trade_plates(bigint), public.trade_propose(bigint,uuid,bigint,bigint,bigint,uuid), public.trade_decide(bigint,uuid,text,bigint) to service_role;
