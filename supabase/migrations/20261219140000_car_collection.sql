-- Additive, server-authoritative car collection. No retroactive rewards.
begin;
create table if not exists public.player_car_progress (
  player_id bigint primary key references public.players(id) on delete cascade,
  spin_remainder integer not null default 0 check (spin_remainder between 0 and 9)
);
create table if not exists public.player_car_containers (
  id uuid primary key default gen_random_uuid(),
  player_id bigint not null references public.players(id) on delete cascade,
  rarity text not null check (rarity in ('common','rare','epic','legendary')),
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  car_id text,
  check ((opened_at is null and car_id is null) or
    (opened_at is not null and car_id is not null and (
      (rarity='common' and car_id in ('lada_niva','uaz_bukhanka')) or
      (rarity='rare' and car_id in ('vw_transporter_t1','bmw_e30')) or
      (rarity='epic' and car_id in ('ford_mustang_gt','toyota_supra_mk4')) or
      (rarity='legendary' and car_id in ('tesla_cybertruck','chevrolet_impala_1967'))
    )))
);
create index if not exists player_car_containers_unopened_idx
  on public.player_car_containers(player_id,rarity,created_at,id) where opened_at is null;
create index if not exists player_car_containers_opened_idx
  on public.player_car_containers(player_id,car_id) where opened_at is not null;
alter table public.player_car_progress enable row level security;
alter table public.player_car_containers enable row level security;
revoke all on public.player_car_progress,public.player_car_containers from public,anon,authenticated;
grant all on public.player_car_progress,public.player_car_containers to service_role;

-- The existing generation RPC increments total_spins once per successful batch
-- in the same transaction. Count only new successful spins, not old history.
create or replace function public.award_car_containers_on_spin()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  delta bigint;
  accumulated bigint;
  roll double precision;
begin
  delta := new.total_spins-old.total_spins;
  if delta <= 0 then return new; end if;
  insert into public.player_car_progress(player_id) values(new.player_id)
    on conflict(player_id) do nothing;
  select spin_remainder + delta into accumulated
    from public.player_car_progress where player_id=new.player_id for update;
  while accumulated >= 10 loop
    roll := random();
    insert into public.player_car_containers(player_id,rarity)
      values(new.player_id,case when roll < 0.65 then 'common'
        when roll < 0.90 then 'rare' when roll < 0.98 then 'epic' else 'legendary' end);
    accumulated := accumulated-10;
  end loop;
  update public.player_car_progress set spin_remainder=accumulated::integer
    where player_id=new.player_id;
  return new;
end;
$$;
revoke all on function public.award_car_containers_on_spin() from public,anon,authenticated;
drop trigger if exists award_car_containers_on_spin on public.player_luck_progress;
create trigger award_car_containers_on_spin after update of total_spins on public.player_luck_progress
  for each row execute function public.award_car_containers_on_spin();

create or replace function public.get_player_car_collection(p_player_id bigint)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'progress', coalesce((select spin_remainder from public.player_car_progress where player_id=p_player_id),0),
    'owned', coalesce((select jsonb_object_agg(car_id,quantity) from (
      select car_id,count(*) as quantity from public.player_car_containers
        where player_id=p_player_id and opened_at is not null group by car_id
      ) owned_rows),'{}'::jsonb),
    'boxes', coalesce((select jsonb_agg(jsonb_build_object('rarity', rarity,'count',quantity,'next_id',next_id) order by rarity)
      from (select rarity,count(*) as quantity,(array_agg(id order by created_at,id))[1] as next_id
        from public.player_car_containers where player_id=p_player_id and opened_at is null group by rarity) box_rows),'[]'::jsonb)
  );
$$;

-- Row lock + persisted reward: retries on the same UUID return the same car.
-- The client cannot choose the rarity, car or owner.
create or replace function public.open_player_car_container(p_player_id bigint,p_container_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  box public.player_car_containers%rowtype;
  choices text[];
  reward text;
  replayed boolean;
begin
  select * into box from public.player_car_containers
    where id=p_container_id and player_id=p_player_id for update;
  if not found then return jsonb_build_object('ok',false,'error','Контейнер не найден'); end if;
  replayed := box.opened_at is not null;
  if replayed then reward := box.car_id;
  else
    choices := case box.rarity
      when 'common' then array['lada_niva','uaz_bukhanka']
      when 'rare' then array['vw_transporter_t1','bmw_e30']
      when 'epic' then array['ford_mustang_gt','toyota_supra_mk4']
      when 'legendary' then array['tesla_cybertruck','chevrolet_impala_1967'] end;
    reward := choices[1+floor(random()*2)::integer];
    update public.player_car_containers set opened_at=now(),car_id=reward where id=box.id;
  end if;
  return jsonb_build_object('ok',true,'car_id',reward,'already_opened',replayed,
    'collection',public.get_player_car_collection(p_player_id));
end;
$$;
revoke all on function public.get_player_car_collection(bigint) from public,anon,authenticated;
revoke all on function public.open_player_car_container(bigint,uuid) from public,anon,authenticated;
grant execute on function public.get_player_car_collection(bigint) to service_role;
grant execute on function public.open_player_car_container(bigint,uuid) to service_role;
commit;
