-- Premium pass: deterministic extra coin rewards, one paid entitlement per season.
create table public.season_premium_orders(
 payload text primary key check(payload like 'season:%'),
 player_id bigint not null references public.players(id),
 telegram_id bigint not null,
 season_id bigint not null references public.game_seasons(id),
 amount integer not null check(amount=149),
 status text not null default 'pending' check(status in ('pending','approved','paid','refunded')),
 checkout_id text,
 charge text unique,
 created_at timestamptz not null default now(),
 paid_at timestamptz
);
create unique index season_premium_paid_idx on public.season_premium_orders(player_id,season_id) where status='paid';
create table public.season_premium_claims(
 season_id bigint not null references public.game_seasons(id),
 player_id bigint not null references public.players(id),
 tier integer not null check(tier between 1 and 6),
 primary key(season_id,player_id,tier)
);
alter table public.season_premium_orders enable row level security;
alter table public.season_premium_claims enable row level security;
revoke all on public.season_premium_orders,public.season_premium_claims from public,anon,authenticated;
grant select,insert,update on public.season_premium_orders to service_role;
grant select,insert on public.season_premium_claims to service_role;
create function public.season_premium_create(p bigint,sid bigint,pl text)
returns integer language plpgsql security invoker set search_path='' as $$
declare tid bigint;
begin
 perform 1 from public.game_seasons where id=sid and closed_at is null and ends_at>now()+interval '24 hours' for share;
 if not found then raise exception 'Продажа пасса закрыта'; end if;
 select telegram_id into strict tid from public.players where id=p for update;
 if exists(select 1 from public.season_premium_orders where player_id=p and season_id=sid and status='paid') then raise exception 'Пасс уже куплен'; end if;
 insert into public.season_premium_orders(payload,player_id,telegram_id,season_id,amount) values(pl,p,tid,sid,149);
 return 149;
end; $$;
create function public.season_premium_validate(p_payload text,p_telegram_id bigint,p_currency text,p_total_amount integer,p_checkout_id text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare o public.season_premium_orders%rowtype;
begin
 select * into o from public.season_premium_orders where payload=p_payload for update;
 if not found or p_currency is distinct from 'XTR' or o.telegram_id is distinct from p_telegram_id or o.amount is distinct from p_total_amount or coalesce(p_checkout_id,'')='' then return false; end if;
 perform 1 from public.game_seasons where id=o.season_id and closed_at is null and ends_at>now()+interval '24 hours' for share;
 if not found then return false; end if;
 perform 1 from public.players where id=o.player_id for update;
 if exists(select 1 from public.season_premium_orders where player_id=o.player_id and season_id=o.season_id and status='paid') then return false; end if;
 if o.status='approved' then return o.checkout_id=p_checkout_id; end if;
 if o.status<>'pending' or o.created_at<now()-interval '30 minutes' then return false; end if;
 if exists(select 1 from public.season_premium_orders x where x.player_id=o.player_id and x.season_id=o.season_id and x.status='approved' and x.created_at>now()-interval '30 minutes') then return false; end if;
 update public.season_premium_orders set status='approved',checkout_id=p_checkout_id where payload=o.payload;
 return true;
end; $$;
create function public.season_premium_complete(p_payload text,p_telegram_id bigint,p_currency text,p_total_amount integer,p_charge_id text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare o public.season_premium_orders%rowtype;
begin
 select * into o from public.season_premium_orders where payload=p_payload for update;
 if not found or p_currency is distinct from 'XTR' or o.telegram_id is distinct from p_telegram_id or o.amount is distinct from p_total_amount or coalesce(p_charge_id,'')='' then return false; end if;
 if o.status='paid' then return o.charge=p_charge_id; end if;
 if o.status<>'approved' then return false; end if;
 perform 1 from public.game_seasons where id=o.season_id and closed_at is null and ends_at>now() for share;
 if not found then
  update public.season_premium_orders set status='refunded',charge=p_charge_id where payload=o.payload;
  return false;
 end if;
 perform 1 from public.players where id=o.player_id for update;
 if exists(select 1 from public.season_premium_orders where player_id=o.player_id and season_id=o.season_id and status='paid') then
  update public.season_premium_orders set status='refunded',charge=p_charge_id where payload=o.payload;
  return false;
 end if;
 update public.season_premium_orders set status='paid',charge=p_charge_id,paid_at=now() where payload=o.payload;
 return true;
end; $$;
create function public.season_premium_claim(p bigint,sid bigint,t integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare amount integer; goal integer; b bigint; paid bigint:=0;
begin
 perform 1 from public.game_seasons where id=sid and closed_at is null and ends_at>now() for share;
 if not found then raise exception 'Сезон завершён'; end if;
 perform 1 from public.players where id=p for update;
 if not exists(select 1 from public.season_premium_orders where player_id=p and season_id=sid and status='paid') then raise exception 'Premium не куплен'; end if;
 select target,reward into strict goal,amount from public.season_pass_tiers() where tier=t;
 if coalesce((select spins from public.season_progress where season_id=sid and player_id=p),0)<goal then raise exception 'Цель не выполнена'; end if;
 insert into public.season_premium_claims(season_id,player_id,tier) values(sid,p,t) on conflict do nothing;
 if found then paid:=amount; update public.players set coins=coins+paid where id=p; end if;
 select coins into b from public.players where id=p;
 return jsonb_build_object('state',public.season_state(p),'coins',b,'paid',paid);
end; $$;
do $patch$
declare src text;
begin
 select pg_get_functiondef('public.season_state(bigint)'::regprocedure) into strict src;
 if strpos(src,'''tickets'',coalesce((select season_tickets')=0 or strpos(src,')||public.season_bonus_rewards(t.tier)')=0 then raise exception 'Unexpected season state'; end if;
 src:=replace(src,'''tickets'',coalesce((select season_tickets','''premium'',exists(select 1 from public.season_premium_orders o where o.player_id=p and o.season_id=s.id and o.status=''paid''),''premium_price'',149,''premium_sale_open'',s.ends_at>now()+interval ''24 hours'',''tickets'',coalesce((select season_tickets');
 src:=replace(src,')||public.season_bonus_rewards(t.tier)',',''premium_claimed'',exists(select 1 from public.season_premium_claims pc where pc.player_id=p and pc.season_id=s.id and pc.tier=t.tier),''premium_reward'',t.reward)||public.season_bonus_rewards(t.tier)');
 execute src;
end; $patch$;
revoke all on function public.season_premium_create(bigint,bigint,text),public.season_premium_validate(text,bigint,text,integer,text),public.season_premium_complete(text,bigint,text,integer,text),public.season_premium_claim(bigint,bigint,integer) from public,anon,authenticated;
grant execute on function public.season_premium_create(bigint,bigint,text),public.season_premium_validate(text,bigint,text,integer,text),public.season_premium_complete(text,bigint,text,integer,text),public.season_premium_claim(bigint,bigint,integer) to service_role;
