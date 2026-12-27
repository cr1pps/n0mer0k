-- Virtual coins only. Authoritative outcomes and immutable per-player receipts.
create table public.casino_rounds(
 owner bigint not null references public.players(id) on delete cascade,
 round_id uuid not null, game text not null, choice text not null,
 stake int not null, draw int[] not null, paid int not null,
 played_at timestamptz not null default clock_timestamp(),
 primary key(owner,round_id)
);
create index casino_history on public.casino_rounds(owner,played_at desc);
alter table public.casino_rounds enable row level security;
revoke all on public.casino_rounds from public,anon,authenticated;
grant select,insert on public.casino_rounds to service_role;

-- Rejection sampling avoids bias when 256 is not divisible by the range.
create function public.casino_pick(n int) returns int language plpgsql volatile set search_path='' as $$
declare v int;
begin
 if n is null or n not between 2 and 37 then raise exception 'Недопустимый диапазон'; end if;
 loop
  v:=get_byte(extensions.gen_random_bytes(1),0);
  if v<256-256%n then return v%n; end if;
 end loop;
end $$;

create function public.casino_multiplier(g text,c text,d int[]) returns numeric language sql immutable set search_path='' as $$
 select case g
  when 'wheel' then case
   when d[1]=0 then case when c='zero' then 36 else 0 end
   when d[1] in (1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36) then case when c='red' then 2 else 0 end
   when c='black' then 2 else 0 end
  when 'dice' then case when d[1]+d[2]=7 and c='seven' then 5.7
   when (d[1]+d[2]<7 and c='low') or (d[1]+d[2]>7 and c='high') then 2.3 else 0 end
  when 'slots' then case when d[1]=d[2] and d[2]=d[3] then 12
   when d[1]=d[2] or d[1]=d[3] or d[2]=d[3] then 1 else 0 end
 end
$$;
create function public.casino_service(uid bigint,req jsonb) returns jsonb language plpgsql set search_path='' as $$
declare p bigint; bal bigint; r public.casino_rounds; hist jsonb;
 g text:=req->>'game'; c text:=req->>'choice'; s int:=(req->>'stake')::int; j uuid:=(req->>'roundId')::uuid;
 d int[]; payout int;
begin
 select id,coins into p,bal from public.players where telegram_id=uid for update;
 if not found then raise exception 'Нет профиля'; end if;
 if req is not null then
  if j is null or s is null or s not in (1000,5000,10000,50000) or not coalesce(
   (g='wheel' and c in ('red','black','zero')) or
   (g='dice' and c in ('low','seven','high')) or (g='slots' and c='spin'),false)
   then raise exception 'Проверь игру и ставку'; end if;
  select * into r from public.casino_rounds where owner=p and round_id=j;
  if found then
   if (r.game,r.choice,r.stake) is distinct from (g,c,s) then raise exception 'Раунд уже сыгран'; end if;
  else
   if bal<s then raise exception 'Недостаточно игровых рублей'; end if;
   d:=case g when 'wheel' then array[public.casino_pick(37)]
      when 'dice' then array[1+public.casino_pick(6),1+public.casino_pick(6)]
      else array[public.casino_pick(5),public.casino_pick(5),public.casino_pick(5)] end;
   payout:=(s*public.casino_multiplier(g,c,d))::int;
   insert into public.casino_rounds(owner,round_id,game,choice,stake,draw,paid)
    values(p,j,g,c,s,d,payout) returning * into r;
   update public.players set coins=coins-s+payout where id=p returning coins into bal;
  end if;
 end if;
 select coalesce(jsonb_agg(h order by played_at desc),'[]') into hist from
  (select round_id,game,choice,stake,draw,paid,played_at from public.casino_rounds where owner=p order by played_at desc limit 5) h;
 return jsonb_build_object('coins',bal,'round',to_jsonb(r)-'owner','history',hist);
end $$;
revoke all on function public.casino_pick(int),public.casino_multiplier(text,text,int[]),public.casino_service(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.casino_pick(int),public.casino_multiplier(text,text,int[]),public.casino_service(bigint,jsonb) to service_role;
