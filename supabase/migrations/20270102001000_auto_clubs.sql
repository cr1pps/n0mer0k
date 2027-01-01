set local lock_timeout='4s';
create table public.auto_clubs(
 id uuid primary key default gen_random_uuid(),
 code text unique not null default upper(left(replace(gen_random_uuid()::text,'-',''),10)),
 name text not null, listed boolean not null, created_at timestamptz not null default clock_timestamp(),
 archived boolean not null default false
);
create unique index active_auto_club_names on public.auto_clubs(lower(name)) where not archived;
create table public.auto_members(
 player_id bigint primary key references public.players(id) on delete cascade,
 club uuid not null references public.auto_clubs(id), joined timestamptz not null default clock_timestamp()
);
create index auto_members_by_club on public.auto_members(club,joined,player_id);
create table public.auto_contributions(
 club uuid not null references public.auto_clubs(id), day_key date not null,
 player_id bigint not null references public.players(id) on delete cascade,
 spins bigint not null check(spins>0), primary key(club,day_key,player_id)
);
create table public.auto_prizes(
 player_id bigint not null references public.players(id) on delete cascade,
 day_key date not null, tier int not null check(tier between 1 and 3),
 club uuid not null references public.auto_clubs(id), amount int not null,
 primary key(player_id,day_key,tier)
);
alter table public.auto_clubs enable row level security;
alter table public.auto_members enable row level security;
alter table public.auto_contributions enable row level security;
alter table public.auto_prizes enable row level security;
revoke all on public.auto_clubs,public.auto_members,public.auto_contributions,public.auto_prizes from public,anon,authenticated;
grant select,insert,update on public.auto_clubs,public.auto_contributions to service_role;
grant select,insert,delete on public.auto_members to service_role;
grant select,insert on public.auto_prizes to service_role;

-- Count only the positive delta observed by the existing daily task ledger.
create function public.auto_track_spins() returns trigger language plpgsql security definer set search_path='' as $$
declare added bigint:=new.spins-case when tg_op='INSERT' then 0 else old.spins end;
begin
 if added>0 then
   insert into public.auto_contributions as t(club,day_key,player_id,spins)
   select m.club,(now() at time zone 'Europe/Moscow')::date,m.player_id,added
   from public.auto_members m where m.player_id=new.player_id
   on conflict(club,day_key,player_id) do update set spins=t.spins+excluded.spins;
 end if;
 return new;
end $$;
revoke all on function public.auto_track_spins() from public,anon,authenticated;
create trigger auto_count_spins after insert or update of spins on public.player_daily_tasks
 for each row when (new.spins>0) execute function public.auto_track_spins();

create function public.auto_club_service(p bigint,op text,args jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
 c public.auto_clubs%rowtype; cl uuid; d date; tag text:=upper(trim(args->>'code'));
 label text:=regexp_replace(trim(args->>'name'),' +',' ','g'); q text:=left(lower(trim(coalesce(args->>'query',''))),24);
 total bigint; today bigint; mine bigint; active int; leader bigint; teams jsonb; people jsonb;
 targets int[]:=array[30,100,250]; personal int[]:=array[5,10,20]; rewards int[]:=array[10000,25000,50000];
 k int; paid int:=0; cash bigint; goals jsonb; stage int; size_now int;
begin
 if op is null or op not in ('state','create','join','leave','claim','privacy') then raise exception 'Неизвестное действие';end if;
 if op<>'state' then
   perform id from public.players where id=p for update;
   if not found then raise exception 'Игрок не найден';end if;
 end if;
 select club into cl from public.auto_members where player_id=p;
 if op in ('join','create') then
   if cl is not null then raise exception 'Ты уже в клубе';end if;
   if op='create' then
     if label is null or label !~ '^[А-Яа-яЁёA-Za-z0-9 _-]{3,24}$' or label !~ '[А-Яа-яЁёA-Za-z0-9]' then raise exception 'Название от 3 до 24 символов';end if;
     begin
       insert into public.auto_clubs(name,listed) values(label,coalesce((args->>'listed')::boolean,false)) returning * into c;
     exception when unique_violation then raise exception 'Это название уже занято';end;
   else
     select * into c from public.auto_clubs where code=tag and not archived for update;
     if not found then raise exception 'Проверь код клуба';end if;
     if (select count(*) from public.auto_members where club=c.id)>=20 then raise exception 'В клубе нет свободных мест';end if;
   end if;
   cl:=c.id;
   insert into public.auto_members(player_id,club) values(p,cl);
 elsif op<>'state' then
   select * into c from public.auto_clubs where id=cl and code=tag and not archived for update;
   if not found then raise exception 'Обнови данные клуба';end if;
   if op='leave' then
     delete from public.auto_members where player_id=p;
     if not exists(select from public.auto_members where club=cl) then
       update public.auto_clubs set archived=true where id=cl;
     end if;
     cl:=null;
   elsif op='privacy' then
     if (select player_id from public.auto_members where club=cl order by joined,player_id limit 1) is distinct from p then raise exception 'Доступно только главе клуба';end if;
     update public.auto_clubs set listed=not listed,code=case when listed then upper(left(replace(gen_random_uuid()::text,'-',''),10)) else code end where id=cl;
   end if;
 end if;
 d:=(clock_timestamp() at time zone 'Europe/Moscow')::date;
 if cl is null then
   select coalesce(jsonb_agg(to_jsonb(s)),'[]'::jsonb) into teams from (
    select a.name,a.code,count(m.player_id) as members from public.auto_clubs a join public.auto_members m on a.id=m.club
    where a.listed and not a.archived and strpos(lower(a.name),q)>0
    group by a.id having count(m.player_id)<20 order by count(m.player_id) desc,a.created_at desc limit 30
   ) s;
   return jsonb_build_object('teams',teams);
 end if;
 select * into c from public.auto_clubs where id=cl;
 select player_id into leader from public.auto_members where club=cl order by joined,player_id limit 1;
 select coalesce(sum(spins),0),coalesce(sum(spins) filter(where day_key=d),0),
   coalesce(sum(spins) filter(where day_key=d and player_id=p),0),count(*) filter(where day_key=d)
   into total,today,mine,active from public.auto_contributions where club=cl;
 if op='claim' then
   if (args->>'day') is distinct from d::text then raise exception 'Начался новый день. Обнови клуб';end if;
   k:=(args->>'tier')::int;
   if k is null or k not between 1 and 3 or today<targets[k] or mine<personal[k] or active<k then raise exception 'Задание пока не выполнено';end if;
   insert into public.auto_prizes(player_id,day_key,tier,club,amount) values(p,d,k,cl,rewards[k])
     on conflict do nothing returning amount into paid;
   if not found then raise exception 'Награда уже получена';end if;
   update public.players set coins=coins+paid, achievements=case when coins+paid>=1000000 then
     coalesce(achievements,'{}'::jsonb)||'{"millionaire":true}'::jsonb else achievements end where id=p returning coins into cash;
 end if;
 select jsonb_agg(jsonb_build_object('tier',i,'target',targets[i],'personal',personal[i],'prize',rewards[i],
   'claimed',exists(select from public.auto_prizes where player_id=p and day_key=d and tier=i)) order by i)
 into goals from generate_series(1,3) i;
 select count(*),jsonb_agg(jsonb_build_object('name',coalesce(nullif(u.username,''),'Игрок'),'self',u.id=p,'leader',u.id=leader,
  'spins',coalesce(v.spins,0)) order by coalesce(v.spins,0) desc,m.joined,m.player_id)
 into size_now,people from public.auto_members m join public.players u on u.id=m.player_id
 left join public.auto_contributions v on v.club=m.club and v.player_id=u.id and v.day_key=d where m.club=cl;
 stage:=1+total/500;
 return jsonb_build_object('club',jsonb_build_object('name',c.name,'code',c.code,'listed',c.listed,'leader',leader=p,'size',size_now,
 'level',stage,'total',total,'today',today,'mine',mine,'active',active,'members',people,'goals',goals,'day',d),
 'paid',paid,'coins',cash);
end $$;
revoke all on function public.auto_club_service(bigint,text,jsonb) from public,anon,authenticated;
grant execute on function public.auto_club_service(bigint,text,jsonb) to service_role;
