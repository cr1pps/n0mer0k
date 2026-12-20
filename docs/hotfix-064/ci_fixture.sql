-- Synthetic fixture only. NOT a clone of production or a deployable migration.
-- Run only in the disposable PostgreSQL CI service as its local administrator.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create table public.players(id bigint generated always as identity primary key,
 telegram_id bigint unique not null, username text, coins bigint not null default 50000,
 xp bigint not null default 0);
create table public.player_luck_progress(player_id bigint primary key references public.players(id),total_spins bigint not null default 0);
create table public.garage(id bigint generated always as identity primary key,player_id bigint references public.players(id),plate text);
alter table public.players enable row level security;
alter table public.player_luck_progress enable row level security;
alter table public.garage enable row level security;
grant usage on schema public to service_role;
grant select,insert,update on public.players,public.player_luck_progress,public.garage to service_role;
grant usage,select on all sequences in schema public to service_role;
create function public.spin_prices() returns jsonb language sql stable set search_path='' as $$
 select '{"common":{"cost":4500}}'::jsonb
$$;
create function public.generate_player_plates(p_player_id bigint,p_count integer,p_min_rarity text,p_plate_kind text,p_region text,p_regions text[])
returns jsonb language plpgsql set search_path='' as $$
declare c bigint; items jsonb:='[]'; new_id bigint; n int;
begin
 perform 1 from public.players where id=p_player_id for update;
 if not found then raise exception 'Player not found'; end if;
 c:=(public.spin_prices()->p_min_rarity->>'cost')::bigint*p_count;
 if c is null or c<=0 then raise exception 'Invalid generation settings'; end if;
 update public.players set coins=coins-c,xp=xp+p_count where id=p_player_id and coins>=c;
 if not found then raise exception 'Insufficient balance'; end if;
 insert into public.player_luck_progress(player_id,total_spins) values(p_player_id,p_count)
 on conflict(player_id) do update set total_spins=public.player_luck_progress.total_spins+excluded.total_spins;
 for n in 1..p_count loop
  insert into public.garage(player_id,plate) values(p_player_id,'TEST-'||n) returning id into new_id;
  items:=items||jsonb_build_array(jsonb_build_object('id',new_id,'plate','TEST-'||n));
 end loop;
 return jsonb_build_object('spent',c,'items',items);
end; $$;
create function public.generate_daily_theme(p_player_id bigint,p_count integer,p_min_rarity text,p_region text,p_regions text[],p_day date)
returns jsonb language plpgsql set search_path='' as $$
begin
 if p_day is distinct from (now() at time zone 'UTC')::date then raise exception 'Тема дня изменилась. Обнови игру.'; end if;
 return public.generate_player_plates(p_player_id,p_count,p_min_rarity,'civilian',p_region,p_regions);
end; $$;
revoke all on function public.spin_prices() from public,anon,authenticated;
revoke all on function public.generate_player_plates(bigint,integer,text,text,text,text[]) from public,anon,authenticated;
revoke all on function public.generate_daily_theme(bigint,integer,text,text,text[],date) from public,anon,authenticated;
grant execute on function public.spin_prices() to service_role;
grant execute on function public.generate_player_plates(bigint,integer,text,text,text,text[]) to service_role;
grant execute on function public.generate_daily_theme(bigint,integer,text,text,text[],date) to service_role;
