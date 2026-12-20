-- Registry tracks current ownership, not lifetime issuance. Market transfers are UPDATEs.
-- Existing failed upgrades under the old rules keep their original result.
alter table public.plate_upgrade_attempts drop constraint plate_upgrade_attempts_plate_key;
alter table public.plate_upgrade_attempts add constraint plate_upgrade_attempts_instance_key unique(plate_id);
alter table public.plate_upgrade_attempts drop constraint plate_upgrade_attempts_check;
alter table public.plate_upgrade_attempts add constraint plate_upgrade_result_check check((success and new_reward>=old_reward) or (not success and new_reward in (0,old_reward)));
grant delete on public.issued_collectibles to service_role;
create function public.release_unowned_plate()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if old.seasonal_event_id is not null then return old; end if;
 -- Serialize releases of the same combination even if historical duplicate rows exist.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(old.plate,29173));
 delete from public.issued_collectibles i where i.plate=old.plate
 and not exists(select 1 from public.garage g where g.plate=old.plate)
 and not exists(select 1 from public.market_listings m where m.item_type='plate' and m.status='active' and m.item_name=old.plate);
 return old;
end; $$;
revoke all on function public.release_unowned_plate() from public,anon,authenticated;
grant execute on function public.release_unowned_plate() to service_role;
create trigger release_unowned_plate after delete on public.garage for each row execute function public.release_unowned_plate();
-- Reconcile all pre-existing ownership and sold historical numbers atomically.
lock table public.garage in share row exclusive mode;
lock table public.issued_collectibles in share row exclusive mode;
insert into public.issued_collectibles(plate)
select distinct plate from public.garage where seasonal_event_id is null
on conflict do nothing;
delete from public.issued_collectibles i
where not exists(select 1 from public.garage g where g.plate=i.plate)
and not exists(select 1 from public.market_listings m where m.item_type='plate' and m.status='active' and m.item_name=i.plate);
do $patch$
declare src text;
begin
 select pg_get_functiondef('public.plate_upgrade_state(bigint)'::regprocedure) into strict src;
 if strpos(src,'a.plate=g.plate')=0 then raise exception 'Unexpected state'; end if;
 execute replace(src,'a.plate=g.plate','a.plate_id=g.id');
 select pg_get_functiondef('public.try_plate_upgrade(bigint,bigint,integer,uuid)'::regprocedure) into strict src;
 if strpos(src,'where plate=g.plate) then')=0 or strpos(src,'else g.reward end;')=0 or strpos(src,'if won then update public.garage set reward=result_reward where id=g.id and player_id=p_player_id; end if;')=0 then raise exception 'Unexpected upgrade'; end if;
 src:=replace(src,'public.plate_upgrade_attempts where plate=g.plate','public.plate_upgrade_attempts where plate_id=g.id');
 src:=replace(src,'else g.reward end;','else 0 end;');
 src:=replace(src,'if won then update public.garage set reward=result_reward where id=g.id and player_id=p_player_id; end if;','if won then update public.garage set reward=result_reward where id=g.id and player_id=p_player_id; else delete from public.garage where id=g.id and player_id=p_player_id; end if;');
 execute src;
end; $patch$;
