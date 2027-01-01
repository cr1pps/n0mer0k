create table public.promo_codes(
 code text primary key check(code ~ '^[A-Z0-9_-]{4,32}$'),
 kind text not null check(kind in ('coins','tickets','vip','common','rare','epic','legendary')),
 amount int not null check(amount between 1 and case kind when 'coins' then 10000000 when 'tickets' then 1000 when 'vip' then 365 else 1 end),
 cap int not null check(cap between 1 and 100000),
 used int not null default 0 check(used between 0 and cap),
 expires timestamptz not null, active boolean not null default true,
 created timestamptz not null default now(), creator bigint not null);
create table public.promo_claims(code text references public.promo_codes, uid bigint, claimed timestamptz default now(), primary key(code,uid));
create table public.promo_attempts(uid bigint primary key, since timestamptz, attempts int);
alter table public.promo_codes enable row level security;
alter table public.promo_claims enable row level security;
alter table public.promo_attempts enable row level security;
revoke all on public.promo_codes,public.promo_claims,public.promo_attempts from public,anon,authenticated;
create function public.promo_service(actor bigint,op text,args jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare k text:=upper(trim(args->>'code')); c promo_codes; p players; n int;
begin
 if op='promo_create' then
  if (args->>'hours')::int not between 1 and 8760 then raise exception 'Проверь срок действия'; end if;
  insert into promo_codes(code,kind,amount,cap,expires,creator)
  values(k,args->>'kind',(args->>'amount')::int,(args->>'cap')::int,now()+make_interval(hours=>(args->>'hours')::int),actor)
  on conflict do nothing;
  if not found then raise exception 'Код уже использовался'; end if;
 elsif op='promo_disable' then
  update promo_codes set active=false where code=k;
 elsif op='promo_redeem' then
  insert into promo_attempts values(actor,now(),1) on conflict(uid) do update set
   attempts=case when promo_attempts.since<=now()-interval '1 minute' then 1 else promo_attempts.attempts+1 end,
   since=case when promo_attempts.since<=now()-interval '1 minute' then now() else promo_attempts.since end returning attempts into n;
  if n>10 then return jsonb_build_object('message','Слишком много попыток. Подожди минуту'); end if;
  select * into c from promo_codes where code=k for update;
  if not found or not c.active or c.expires<=clock_timestamp() then return jsonb_build_object('message','Код не найден или срок истёк'); end if;
  if exists(select from promo_claims where uid=actor and code=k) then return jsonb_build_object('message','Ты уже получил эту награду'); end if;
  if c.used>=c.cap then return jsonb_build_object('message','Активации закончились'); end if;
  update players set coins=coins+case when c.kind='coins' then c.amount else 0 end,
    season_tickets=season_tickets+case when c.kind='tickets' then c.amount else 0 end,
    vip_until=case when c.kind='vip' then greatest(now(),vip_until)+make_interval(days=>c.amount) else vip_until end
   where telegram_id=actor returning * into strict p;
  if c.kind in ('common','rare','epic','legendary') then
   insert into player_car_containers(player_id,rarity,pool_version) values(p.id,c.kind,3);
  end if;
  insert into promo_claims(code,uid) values(k,actor);
  update promo_codes set used=used+1 where code=k;
  return jsonb_build_object('coins',p.coins,'tickets',p.season_tickets,'kind',c.kind,'amount',c.amount);
 elsif op<>'promo_list' then raise exception 'Неверное действие';
 end if;
 return jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(x) order by created desc) from
 (select code,kind,amount,cap,used,expires,active,created from promo_codes) x),'[]'));
end $$;
revoke all on function public.promo_service(bigint,text,jsonb) from public,anon,authenticated;
grant execute on function public.promo_service(bigint,text,jsonb) to service_role;
