-- Social accounts use opaque invite codes, never Telegram IDs.
create table public.social_profiles(player_id bigint primary key references public.players(id) on delete cascade,code uuid not null unique default gen_random_uuid(),referrer_id bigint references public.players(id) on delete set null,referral_balance bigint not null default 0 check(referral_balance>=0));
create table public.friend_links(sender bigint not null references public.players(id) on delete cascade,receiver bigint not null references public.players(id) on delete cascade,status text not null default 'pending' check(status in ('pending','accepted','declined')),created_at timestamptz not null default now(),primary key(sender,receiver),check(sender<>receiver));
create unique index friend_pair_idx on public.friend_links(least(sender,receiver),greatest(sender,receiver));
create table public.plate_trade_offers(id uuid primary key default gen_random_uuid(),sender bigint not null references public.players(id) on delete cascade,receiver bigint not null references public.players(id) on delete cascade,give_id bigint not null,want_id bigint not null,give_plate text not null,want_plate text not null,status text not null default 'pending' check(status in ('pending','accepted','declined','cancelled')),created_at timestamptz not null default now(),check(sender<>receiver and give_id<>want_id));
alter table public.social_profiles enable row level security;
alter table public.friend_links enable row level security;
alter table public.plate_trade_offers enable row level security;
revoke all on public.social_profiles,public.friend_links,public.plate_trade_offers from public,anon,authenticated;
grant select,insert,update on public.social_profiles,public.friend_links,public.plate_trade_offers to service_role;
create function public.social_state(p bigint)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare s public.social_profiles%rowtype;
begin
 insert into public.social_profiles(player_id) values(p) on conflict do nothing;
 select * into strict s from public.social_profiles where player_id=p;
 return jsonb_build_object('code',s.code,'balance',s.referral_balance,'referrals',(select count(*) from public.social_profiles where referrer_id=p),'friends',coalesce((select jsonb_agg(jsonb_build_object('code',sp.code,'username',coalesce(u.username,'Игрок'),'level',u.level,'status',f.status,'incoming',f.receiver=p) order by f.created_at desc) from public.friend_links f join public.players u on u.id=case when f.sender=p then f.receiver else f.sender end join public.social_profiles sp on sp.player_id=u.id where p in(f.sender,f.receiver) and f.status<>'declined'),'[]'::jsonb),'offers',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'give',o.give_plate,'want',o.want_plate,'incoming',o.receiver=p,'name',coalesce(u.username,'Игрок'),'status',o.status) order by o.created_at desc) from public.plate_trade_offers o join public.players u on u.id=case when o.sender=p then o.receiver else o.sender end where p in(o.sender,o.receiver) and o.status='pending'),'[]'::jsonb));
end; $$;
create function public.social_friend(p bigint,c uuid,op text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare target bigint;
begin
 select player_id into strict target from public.social_profiles where code=c;
 if p=target then raise exception 'Нельзя добавить себя'; end if;
 insert into public.social_profiles(player_id) values(p) on conflict do nothing;
 if op='request' then
 insert into public.friend_links(sender,receiver) values(p,target) on conflict do nothing;
 elsif op in ('accept','decline') then
 update public.friend_links set status=case when op='accept' then 'accepted' else 'declined' end where sender=target and receiver=p and status='pending';
 if not found then raise exception 'Запрос не найден'; end if;
 else raise exception 'Unknown operation'; end if;
 return public.social_state(p);
end; $$;
create function public.social_refer(p bigint,c uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare target bigint;
begin
 select player_id into target from public.social_profiles where code=c;
 if target is null or target=p then return false; end if;
 perform 1 from public.players where id=p and total_plates=0 and created_at>now()-interval '24 hours' for update;
 if not found then return false; end if;
 insert into public.social_profiles(player_id,referrer_id) values(p,target) on conflict(player_id) do update set referrer_id=excluded.referrer_id where public.social_profiles.referrer_id is null;
 return found;
end; $$;
-- Referral commission: 10 in-game coins per verified roll, no debit from the friend.
create function public.social_referral_progress()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.total_plates>old.total_plates then
 update public.social_profiles set referral_balance=referral_balance+10*(new.total_plates-old.total_plates) where player_id=(select referrer_id from public.social_profiles where player_id=new.id);
 end if;
 return new;
end; $$;
create trigger social_referral_progress after update of total_plates on public.players for each row execute function public.social_referral_progress();
create function public.social_claim(p bigint)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare b bigint; v bigint;
begin
 perform 1 from public.players where id=p for update;
 select referral_balance into v from public.social_profiles where player_id=p for update;
 v:=coalesce(v,0);
 update public.social_profiles set referral_balance=0 where player_id=p;
 update public.players set coins=coins+v where id=p returning coins into b;
 return jsonb_build_object('coins',b,'paid',v,'state',public.social_state(p));
end; $$;
create function public.social_trade_catalog(p bigint,c uuid,l uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare t bigint; code uuid;
begin
 if l is not null then select seller_id into t from public.market_listings where id=l;
 else select player_id into t from public.social_profiles where social_profiles.code=c; end if;
 if t is null or t=p then raise exception 'Игрок не найден'; end if;
 insert into public.social_profiles(player_id) values(t) on conflict do nothing;
 select sp.code into code from public.social_profiles sp where player_id=t;
 return jsonb_build_object('code',code,'name',(select coalesce(username,'Игрок') from public.players where id=t),'mine',coalesce((select jsonb_agg(to_jsonb(g)) from (select id,plate,reward from public.garage g where player_id=p and not is_vault and seasonal_event_id is null and not exists(select 1 from public.market_listings m where m.plate_id=g.id and m.status='active') order by reward desc limit 200) g),'[]'::jsonb),'theirs',coalesce((select jsonb_agg(to_jsonb(g)) from (select id,plate,reward from public.garage g where player_id=t and not is_vault and seasonal_event_id is null and not exists(select 1 from public.market_listings m where m.plate_id=g.id and m.status='active') order by reward desc limit 200) g),'[]'::jsonb));
end; $$;
create function public.social_trade_offer(p bigint,c uuid,g bigint,w bigint)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare t bigint; gp public.garage%rowtype; wp public.garage%rowtype;
begin
 select player_id into strict t from public.social_profiles where code=c;
 if t=p then raise exception 'Invalid target'; end if;
 select * into strict gp from public.garage where id=g and player_id=p and not is_vault and seasonal_event_id is null;
 select * into strict wp from public.garage where id=w and player_id=t and not is_vault and seasonal_event_id is null;
 if exists(select 1 from public.market_listings where plate_id in(g,w) and status='active') then raise exception 'Номер на рынке'; end if;
 if (select count(*) from public.plate_trade_offers where sender=p and status='pending')>=20 then raise exception 'Слишком много предложений'; end if;
 insert into public.plate_trade_offers(sender,receiver,give_id,want_id,give_plate,want_plate) values(p,t,g,w,gp.plate,wp.plate);
 return public.social_state(p);
end; $$;
create function public.social_trade_reply(p bigint,o uuid,op text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare x public.plate_trade_offers%rowtype;
begin
 select * into strict x from public.plate_trade_offers where id=o and status='pending' for update;
 if op='accept' and x.receiver=p then
 perform id from public.players where id in(x.sender,x.receiver) order by id for update;
 perform id from public.garage where id in(x.give_id,x.want_id) order by id for update;
 if not exists(select 1 from public.garage where id=x.give_id and player_id=x.sender and not is_vault and seasonal_event_id is null) or not exists(select 1 from public.garage where id=x.want_id and player_id=x.receiver and not is_vault and seasonal_event_id is null) or exists(select 1 from public.market_listings where plate_id in(x.give_id,x.want_id) and status='active') then raise exception 'Предложение устарело'; end if;
 update public.garage set player_id=case when id=x.give_id then x.receiver else x.sender end where id in(x.give_id,x.want_id);
 update public.plate_trade_offers set status='accepted' where id=o;
 elsif op='decline' and x.receiver=p then update public.plate_trade_offers set status='declined' where id=o;
 elsif op='cancel' and x.sender=p then update public.plate_trade_offers set status='cancelled' where id=o;
 else raise exception 'Invalid action'; end if;
 return public.social_state(p);
end; $$;
revoke all on function public.social_state(bigint),public.social_friend(bigint,uuid,text),public.social_refer(bigint,uuid),public.social_referral_progress(),public.social_claim(bigint),public.social_trade_catalog(bigint,uuid,uuid),public.social_trade_offer(bigint,uuid,bigint,bigint),public.social_trade_reply(bigint,uuid,text) from public,anon,authenticated;
grant execute on function public.social_state(bigint),public.social_friend(bigint,uuid,text),public.social_refer(bigint,uuid),public.social_referral_progress(),public.social_claim(bigint),public.social_trade_catalog(bigint,uuid,uuid),public.social_trade_offer(bigint,uuid,bigint,bigint),public.social_trade_reply(bigint,uuid,text) to service_role;
