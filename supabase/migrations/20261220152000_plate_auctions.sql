-- Coin-only auctions. The winning bid is held in escrow. Stars are never used.
create table public.plate_auctions(
 id uuid primary key default gen_random_uuid(),seller bigint not null references public.players(id),plate_id bigint not null,plate text not null,rarity text not null,
 opening_price bigint not null check(opening_price between 1000 and 1000000000000),
 bidder bigint references public.players(id),bid bigint not null default 0 check(bid>=0),
 status text not null default 'active' check(status in ('active','sold','expired','cancelled')),
 created_at timestamptz not null default now(),ends_at timestamptz not null,closed_at timestamptz,
 check(seller is distinct from bidder),check((bidder is null and bid=0) or (bidder is not null and bid>=opening_price))
);
create unique index plate_auction_active_idx on public.plate_auctions(plate_id) where status='active';
create index plate_auction_due_idx on public.plate_auctions(ends_at) where status='active';
alter table public.plate_auctions enable row level security;
revoke all on public.plate_auctions from public,anon,authenticated;
grant select,insert,update on public.plate_auctions to service_role;
create function public.auction_protect_plate()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if exists(select 1 from public.plate_auctions a where a.plate_id=old.id and a.status='active') then raise exception 'Номер выставлен на аукцион'; end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end; $$;
create trigger auction_protect_plate before update or delete on public.garage for each row execute function public.auction_protect_plate();
create function public.auction_guard_market()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.item_type='plate' and new.status='active' and exists(select 1 from public.plate_auctions a where a.plate_id=new.plate_id and a.status='active') then raise exception 'Номер на аукционе'; end if;
 return new;
end; $$;
create trigger auction_guard_market before insert or update on public.market_listings for each row execute function public.auction_guard_market();
create function public.auction_create(p bigint,g bigint,price bigint)
returns uuid language plpgsql security invoker set search_path='' as $$
declare plate_row public.garage%rowtype; a uuid;
begin
 if price is null or price not between 1000 and 1000000000000 then raise exception 'Invalid starting price'; end if;
 select * into strict plate_row from public.garage where id=g and player_id=p and not is_vault and seasonal_event_id is null and reward>0 for update;
 if exists(select 1 from public.market_listings where plate_id=g and status='active') then raise exception 'Номер на рынке'; end if;
 insert into public.plate_auctions(seller,plate_id,plate,rarity,opening_price,ends_at) values(p,g,plate_row.plate,plate_row.rarity,price,now()+interval '24 hours') returning id into a;
 return a;
end; $$;
create function public.auction_bid(p bigint,a uuid,amount bigint)
returns boolean language plpgsql security invoker set search_path='' as $$
declare x public.plate_auctions%rowtype; need bigint; debit bigint;
begin
 select * into strict x from public.plate_auctions where id=a and status='active' for update;
 if x.ends_at<=now() or x.seller=p then raise exception 'Аукцион недоступен'; end if;
 need:=case when x.bid=0 then x.opening_price else x.bid+greatest(1000,ceil(x.bid::numeric*.05)::bigint) end;
 if amount is null or amount<need or amount>1000000000000 then raise exception 'Ставка слишком мала или велика'; end if;
 perform id from public.players where id in(p,x.bidder) order by id for update;
 debit:=amount-case when x.bidder=p then x.bid else 0 end;
 update public.players set coins=coins-debit where id=p and coins>=debit;
 if not found then raise exception 'Недостаточно монет'; end if;
 if x.bidder is not null and x.bidder<>p then update public.players set coins=coins+x.bid where id=x.bidder; end if;
 update public.plate_auctions set bidder=p,bid=amount where id=a;
 return true;
end; $$;
create function public.auction_cancel(p bigint,a uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 update public.plate_auctions set status='cancelled',closed_at=now() where id=a and seller=p and status='active' and bidder is null;
 if not found then raise exception 'Отмена невозможна после ставки'; end if;
 return true;
end; $$;
create function public.auction_settle()
returns integer language plpgsql security invoker set search_path='' as $$
declare x public.plate_auctions%rowtype; n integer:=0;
begin
 for x in select * from public.plate_auctions where status='active' and ends_at<=now() order by ends_at,id limit 100 for update skip locked loop
 if x.bidder is null then
 update public.plate_auctions set status='expired',closed_at=now() where id=x.id;
 else
 perform id from public.players where id in(x.seller,x.bidder) order by id for update;
 update public.plate_auctions set status='sold',closed_at=now() where id=x.id;
 update public.garage set player_id=x.bidder where id=x.plate_id and player_id=x.seller;
 if not found then
 update public.plate_auctions set status='cancelled' where id=x.id;
 update public.players set coins=coins+x.bid where id=x.bidder;
 else
 update public.players set coins=coins+x.bid-ceil(x.bid::numeric*.05)::bigint where id=x.seller;
 end if;
 end if;
 n:=n+1;
 end loop;
 return n;
end; $$;
create function public.auction_state(p bigint)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 perform public.auction_settle();
 return jsonb_build_object('coins',(select coins from public.players where id=p),
 'items',coalesce((select jsonb_agg(to_jsonb(x)) from (
 select a.id,a.plate,a.rarity,a.opening_price,a.bid,a.ends_at,a.status,a.seller=p mine,a.bidder=p leading,a.bidder is not null has_bid,coalesce(u.username,'Игрок') seller_name,
 case when a.bid=0 then a.opening_price else a.bid+greatest(1000,ceil(a.bid::numeric*.05)::bigint) end min_bid
 from public.plate_auctions a join public.players u on u.id=a.seller
 where a.status='active' or (p in(a.seller,a.bidder) and a.closed_at>now()-interval '7 days')
 order by (a.status='active') desc,a.ends_at asc limit 150
 ) x),'[]'::jsonb),
 'plates',coalesce((select jsonb_agg(to_jsonb(g)) from (select g.id,g.plate,g.reward from public.garage g where g.player_id=p and not g.is_vault and g.seasonal_event_id is null and g.reward>0 and not exists(select 1 from public.market_listings m where m.plate_id=g.id and m.status='active') and not exists(select 1 from public.plate_auctions a where a.plate_id=g.id and a.status='active') order by g.reward desc limit 200) g),'[]'::jsonb));
end; $$;
revoke all on function public.auction_protect_plate(),public.auction_guard_market(),public.auction_create(bigint,bigint,bigint),public.auction_bid(bigint,uuid,bigint),public.auction_cancel(bigint,uuid),public.auction_settle(),public.auction_state(bigint) from public,anon,authenticated;
grant execute on function public.auction_protect_plate(),public.auction_guard_market(),public.auction_create(bigint,bigint,bigint),public.auction_bid(bigint,uuid,bigint),public.auction_cancel(bigint,uuid),public.auction_settle(),public.auction_state(bigint) to service_role;
do $patch$
declare src text;
begin
 select pg_get_functiondef('public.plate_upgrade_state(bigint)'::regprocedure) into strict src;
 execute replace(src,'and not exists(select 1 from public.market_listings m where m.plate_id=g.id and m.status=''active'')','and not exists(select 1 from public.market_listings m where m.plate_id=g.id and m.status=''active'') and not exists(select 1 from public.plate_auctions a where a.plate_id=g.id and a.status=''active'')');
 select pg_get_functiondef('public.try_plate_upgrade(bigint,bigint,integer,uuid)'::regprocedure) into strict src;
 execute replace(src,'factor:=case p_chance','if exists(select 1 from public.plate_auctions a where a.plate_id=g.id and a.status=''active'') then raise exception ''Plate is on auction''; end if; factor:=case p_chance');
 select pg_get_functiondef('public.social_trade_catalog(bigint,uuid,uuid)'::regprocedure) into strict src;
 execute replace(src,'and not exists(select 1 from public.market_listings m where m.plate_id=g.id and m.status=''active'')','and not exists(select 1 from public.market_listings m where m.plate_id=g.id and m.status=''active'') and not exists(select 1 from public.plate_auctions a where a.plate_id=g.id and a.status=''active'')');
end; $patch$;
