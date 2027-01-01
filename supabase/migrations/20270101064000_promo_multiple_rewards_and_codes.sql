alter table public.promo_codes add column rewards jsonb;
CREATE OR REPLACE FUNCTION public.promo_service(actor bigint, op text, args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare k text:=upper(trim(args->>'code')); c promo_codes; p players; n int; bundle jsonb; item record;
begin
 if op='promo_batch' then
  bundle:=args->'rewards';
  if jsonb_typeof(bundle) is distinct from 'object' or bundle='{}'::jsonb then raise exception 'Выбери награды'; end if;
  for item in select * from jsonb_each(bundle) loop
   if item.key not in ('coins','vip','tickets','common','rare','epic','legendary')
     or jsonb_typeof(item.value)<>'number' or item.value::text !~ '^[1-9][0-9]{0,7}$'
     or item.value::int > (case item.key when 'coins' then 10000000 when 'vip' then 365 when 'tickets' then 1000 else 10 end)
   then raise exception 'Проверь количество наград'; end if;
  end loop;
  if jsonb_typeof(args->'codes') is distinct from 'array' or jsonb_array_length(args->'codes') not between 1 and 100
     or coalesce((args->>'hours')::int,0) not between 1 and 8760 or coalesce((args->>'cap')::int,0) not between 1 and 100000
  then raise exception 'Проверь список, лимит и срок'; end if;
  select key into item from jsonb_each(bundle) order by key limit 1;
  for k in select upper(trim(value)) from jsonb_array_elements_text(args->'codes') order by 1 loop
   if k is null or k !~ '^[A-Z0-9_-]{4,32}$' then raise exception 'Недопустимый код'; end if;
   insert into promo_codes(code,kind,amount,cap,expires,creator,rewards)
   values(k,item.key,case when item.key in ('coins','tickets','vip') then (bundle->>item.key)::int else 1 end,
    (args->>'cap')::int,now()+make_interval(hours=>(args->>'hours')::int),actor,bundle)
   on conflict do nothing;
   if not found then raise exception 'Код % повторяется. Ничего не создано',k; end if;
  end loop;
 elsif op='promo_create' then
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
  bundle:=coalesce(c.rewards,jsonb_build_object(c.kind,c.amount));
  update players set coins=coins+coalesce((bundle->>'coins')::int,0),
    season_tickets=season_tickets+coalesce((bundle->>'tickets')::int,0),
    vip_until=case when bundle ? 'vip' then greatest(now(),vip_until)+make_interval(days=>(bundle->>'vip')::int) else vip_until end
   where telegram_id=actor returning * into strict p;
  insert into player_car_containers(player_id,rarity,pool_version)
   select p.id,r.key,3 from jsonb_each_text(bundle) r cross join lateral generate_series(1,case when r.key in ('common','rare','epic','legendary') then r.value::int else 0 end);
  insert into promo_claims(code,uid) values(k,actor);
  update promo_codes set used=used+1 where code=k;
  return jsonb_build_object('coins',p.coins,'tickets',p.season_tickets,'kind',c.kind,'amount',c.amount,'rewards',bundle);
 elsif op<>'promo_list' then raise exception 'Неверное действие';
 end if;
 return jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(x) order by created desc) from
 (select code,kind,amount,rewards,cap,used,expires,active,created from promo_codes) x),'[]'));
end $function$;
