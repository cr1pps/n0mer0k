create table public.car_plate_links (
 car_id uuid primary key references public.player_car_containers(id) on delete cascade,
 plate_id bigint not null unique references public.garage(id) on delete cascade,
 player_id bigint not null references public.players(id) on delete cascade,
 created_at timestamptz not null default now()
);
alter table public.car_plate_links enable row level security;
revoke all on public.car_plate_links from public,anon,authenticated;
grant select,insert,update,delete on public.car_plate_links to service_role;
create index car_plate_links_player_idx on public.car_plate_links(player_id);
create or replace function public.car_plate_link_cleanup() returns trigger language plpgsql set search_path to '' as $$
begin
 if tg_table_name='garage' then
  if new.player_id is distinct from old.player_id or new.is_vault or new.plate is distinct from old.plate then
   delete from public.car_plate_links where plate_id=old.id;
  end if;
 else
  if new.player_id is distinct from old.player_id or new.upgrade_consumed_at is not null or new.car_id is distinct from old.car_id then
   delete from public.car_plate_links where car_id=old.id;
  end if;
 end if;
 return new;
end; $$;
create trigger car_plate_cleanup_plate after update on public.garage for each row execute function public.car_plate_link_cleanup();
create trigger car_plate_cleanup_car after update on public.player_car_containers for each row execute function public.car_plate_link_cleanup();
revoke all on function public.car_plate_link_cleanup() from public,anon,authenticated;
grant execute on function public.car_plate_link_cleanup() to service_role;
create or replace function public.car_plate_state(p bigint) returns jsonb language sql stable set search_path to '' as $$
 select jsonb_build_object(
 'cars',coalesce((select jsonb_agg(to_jsonb(x)) from (
 select c.id,c.car_id,c.rarity,g.id plate_id,g.plate,g.plate_kind,g.rarity plate_rarity,
 exists(select 1 from public.market_listings m where m.car_container_id=c.id and m.status='active') is_listed
 from public.player_car_containers c left join public.car_plate_links l on l.car_id=c.id and l.player_id=p
 left join public.garage g on g.id=l.plate_id and g.player_id=p
 where c.player_id=p and c.opened_at is not null and c.car_id is not null and c.upgrade_consumed_at is null
 order by c.created_at desc,c.id) x),'[]'::jsonb),
 'plates',coalesce((select jsonb_agg(to_jsonb(x)) from (
 select g.id,g.plate,g.plate_kind,g.rarity,g.reward,l.car_id attached_car
 from public.garage g left join public.car_plate_links l on l.plate_id=g.id
 where g.player_id=p and not g.is_vault
 and not exists(select 1 from public.market_listings m where m.plate_id=g.id and m.status='active')
 and not exists(select 1 from public.plate_auctions a where a.plate_id=g.id and a.status='active')
 order by g.reward desc,g.id) x),'[]'::jsonb))
$$;
create or replace function public.car_plate_set(p bigint,c uuid,g bigint) returns jsonb language plpgsql set search_path to '' as $$
begin
 perform pg_advisory_xact_lock_shared(20261220,1610);
 perform 1 from public.players where id=p for update;
 if not found then raise exception 'Player not found'; end if;
 perform 1 from public.player_car_containers where id=c and player_id=p and opened_at is not null and car_id is not null and upgrade_consumed_at is null for update;
 if not found then raise exception 'Машина недоступна'; end if;
 if g is null then
  delete from public.car_plate_links where car_id=c and player_id=p;
 else
  if exists(select 1 from public.market_listings where car_container_id=c and status='active') then raise exception 'Машина выставлена на рынке'; end if;
  perform 1 from public.garage where id=g and player_id=p and not is_vault for update;
  if not found then raise exception 'Номер недоступен'; end if;
  if exists(select 1 from public.market_listings where plate_id=g and status='active') or exists(select 1 from public.plate_auctions where plate_id=g and status='active') then raise exception 'Номер выставлен на продажу'; end if;
  if exists(select 1 from public.car_plate_links where plate_id=g and car_id<>c) then raise exception 'Номер уже установлен на другой машине'; end if;
  insert into public.car_plate_links(car_id,plate_id,player_id) values(c,g,p)
  on conflict(car_id) do update set plate_id=excluded.plate_id,player_id=excluded.player_id;
 end if;
 return public.car_plate_state(p);
end; $$;
revoke all on function public.car_plate_state(bigint),public.car_plate_set(bigint,uuid,bigint) from public,anon,authenticated;
grant execute on function public.car_plate_state(bigint),public.car_plate_set(bigint,uuid,bigint) to service_role;
