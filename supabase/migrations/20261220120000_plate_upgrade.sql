-- Free daily plate upgrade. No balance deductions, no Stars, no forfeiture.
create table public.plate_upgrade_attempts (
 request_id uuid primary key,
 player_id bigint not null references public.players(id) on delete cascade,
 plate_id bigint not null,
 plate text not null unique,
 attempt_day date not null default (now() at time zone 'UTC')::date,
 chance integer not null check(chance in (7,40,70)),
 success boolean not null,
 old_reward bigint not null check(old_reward>0),
 new_reward bigint not null check(new_reward>=old_reward),
 created_at timestamptz not null default now(),
 unique(player_id,attempt_day)
);
alter table public.plate_upgrade_attempts enable row level security;
revoke all on public.plate_upgrade_attempts from public,anon,authenticated;
grant select,insert on public.plate_upgrade_attempts to service_role;
create function public.plate_upgrade_state(p_player_id bigint)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
 'available',not exists(select 1 from public.plate_upgrade_attempts where player_id=p_player_id and attempt_day=(now() at time zone 'UTC')::date),
 'next_reset',((now() at time zone 'UTC')::date+1)::timestamp at time zone 'UTC',
 'last',(select to_jsonb(a)-'player_id' from public.plate_upgrade_attempts a where a.player_id=p_player_id and a.attempt_day=(now() at time zone 'UTC')::date),
 'plates',coalesce((select jsonb_agg(to_jsonb(g) order by g.reward desc,g.id) from (
 select g.id,g.plate,g.rarity,g.reward,g.plate_kind
 from public.garage g
 where g.player_id=p_player_id and g.seasonal_event_id is null and not coalesce(g.is_vault,false)
 and g.reward between 1 and 200000000000
 and exists(select 1 from public.issued_collectibles i where i.plate=g.plate)
 and not exists(select 1 from public.plate_upgrade_attempts a where a.plate=g.plate)
 and not exists(select 1 from public.market_listings m where m.plate_id=g.id and m.status='active')
 ) g),'[]'::jsonb))
$$;
create function public.try_plate_upgrade(p_player_id bigint,p_plate_id bigint,p_chance integer,p_request_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 g public.garage%rowtype;
 a public.plate_upgrade_attempts%rowtype;
 won boolean;
 result_reward bigint;
 factor numeric;
begin
 if p_chance is null or p_chance not in (7,40,70) or p_request_id is null or p_plate_id is null then raise exception 'Invalid upgrade request'; end if;
 perform 1 from public.players where id=p_player_id for update;
 if not found then raise exception 'Player not found'; end if;
 select * into a from public.plate_upgrade_attempts where request_id=p_request_id;
 if found then
  if a.player_id<>p_player_id or a.plate_id<>p_plate_id or a.chance<>p_chance then raise exception 'Invalid request ID'; end if;
  return to_jsonb(a)-'player_id';
 end if;
 if exists(select 1 from public.plate_upgrade_attempts where player_id=p_player_id and attempt_day=(now() at time zone 'UTC')::date) then raise exception 'Daily upgrade already used'; end if;
 select * into g from public.garage where id=p_plate_id and player_id=p_player_id for update;
 if not found or coalesce(g.is_vault,false) or g.seasonal_event_id is not null or g.reward not between 1 and 200000000000 then raise exception 'Plate unavailable'; end if;
 if not exists(select 1 from public.issued_collectibles where plate=g.plate) or exists(select 1 from public.plate_upgrade_attempts where plate=g.plate) then raise exception 'Plate not eligible or already upgraded'; end if;
 if exists(select 1 from public.market_listings where plate_id=g.id and status='active') then raise exception 'Plate is listed'; end if;
 factor:=case p_chance when 7 then 5 when 40 then 1.7 else 1.4 end;
 won:=random()<p_chance::numeric/100;
 result_reward:=case when won then round(g.reward::numeric*factor)::bigint else g.reward end;
 insert into public.plate_upgrade_attempts(request_id,player_id,plate_id,plate,chance,success,old_reward,new_reward)
 values(p_request_id,p_player_id,g.id,g.plate,p_chance,won,g.reward,result_reward) returning * into a;
 if won then update public.garage set reward=result_reward where id=g.id and player_id=p_player_id; end if;
 return to_jsonb(a)-'player_id';
end; $$;
revoke all on function public.plate_upgrade_state(bigint),public.try_plate_upgrade(bigint,bigint,integer,uuid) from public,anon,authenticated;
grant execute on function public.plate_upgrade_state(bigint),public.try_plate_upgrade(bigint,bigint,integer,uuid) to service_role;
