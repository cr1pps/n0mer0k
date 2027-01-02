-- Free wheel. Lock the player before checking the 24-hour cooldown.
create table public.fortune_spins (
 player_id bigint primary key references public.players(id) on delete cascade,
 spun_at timestamptz not null,
 sector smallint not null check (sector between 0 and 7)
);
alter table public.fortune_spins enable row level security;
revoke all on public.fortune_spins from public,anon,authenticated;
grant select,insert,update on public.fortune_spins to service_role;

create function public.fortune_wheel(p bigint, spin boolean default false)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  last_spin public.fortune_spins%rowtype;
  stamp timestamptz;
  result int;
  awarded boolean:=false;
  cash bigint;
  count_tickets int;
  prizes constant jsonb:='[{"coins":5000},{"tickets":1},{"coins":15000},{"box":"common"},{"coins":10000},{"tickets":3},{"coins":25000},{"coins":50000}]';
  prize jsonb;
begin
  if spin then
    perform pg_advisory_xact_lock_shared(20261220,1610);
    perform 1 from public.players where id=p for update;
    if not found then raise exception 'missing player'; end if;
  end if;
  select * into last_spin from public.fortune_spins where player_id=p;
  stamp:=clock_timestamp();
  if spin and (last_spin.spun_at is null or stamp>=last_spin.spun_at+interval '24 hours') then
    result:=floor(random()*8)::int;
    prize:=prizes->result;
    insert into public.fortune_spins(player_id,spun_at,sector) values(p,stamp,result)
      on conflict(player_id) do update set spun_at=excluded.spun_at,sector=excluded.sector
      returning * into last_spin;
    if prize ? 'box' then
      insert into public.player_car_containers(player_id,rarity,pool_version) values(p,'common',3);
    else
      update public.players set coins=coins+coalesce((prize->>'coins')::int,0),
        season_tickets=season_tickets+coalesce((prize->>'tickets')::int,0) where id=p;
    end if;
    awarded:=true;
  end if;
  select coins,season_tickets into strict cash,count_tickets from public.players where id=p;
  return jsonb_build_object('now',stamp,'next',last_spin.spun_at+interval '24 hours',
    'sector',last_spin.sector,'prizes',prizes,'awarded',awarded,'coins',cash,'tickets',count_tickets);
end $$;
revoke all on function public.fortune_wheel(bigint,boolean) from public,anon,authenticated;
grant execute on function public.fortune_wheel(bigint,boolean) to service_role;
