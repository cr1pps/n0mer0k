-- Premium collectibles: one independent rarity gate per paid spin, not per
-- candidate, and not per retry. Existing rarity guarantees stay unchanged.
create function public.premium_plate_allowed(p_rarity text,p_reward bigint,p_draw numeric)
returns boolean language sql immutable security invoker set search_path='' as $$
 select case
  when p_reward>3000000 and p_rarity='legendary' then coalesce(p_draw>=0 and p_draw<0.10,false)
  when p_reward>3000000 and p_rarity='mythic' then coalesce(p_draw>=0 and p_draw<0.05,false)
  else true
 end
$$;
revoke all on function public.premium_plate_allowed(text,bigint,numeric) from public,anon,authenticated;
grant execute on function public.premium_plate_allowed(text,bigint,numeric) to service_role;
-- Protect previously issued expensive plates, without removing existing items.
insert into public.issued_collectibles(plate)
select distinct plate from public.garage where seasonal_event_id is null and rarity in ('legendary','mythic') and reward>3000000
on conflict do nothing;
do $patch$
declare src text; next_src text;
begin
 select pg_get_functiondef('public.generate_player_plates(bigint,integer,text,text,text,text[])'::regprocedure) into strict src;
 if strpos(src,'best_reward bigint;')=0
 or strpos(src,'spin_total := spin_total + 1;')=0
 or strpos(src,'if base_reward > best_reward and not exists(select 1 from public.issued_collectibles where plate=plate_text) then')=0
 or strpos(src,'collectible:=public.is_collectible_plate(best_plate_text,p_plate_kind,best_reward);')=0
 or strpos(src,'insert into public.issued_collectibles(plate) values(best_plate_text) on conflict do nothing')=0 then
  raise exception 'Unexpected generator definition';
 end if;
 next_src:=replace(src,'best_reward bigint;','premium_draw numeric;'||chr(10)||'  best_reward bigint;');
 next_src:=replace(next_src,'spin_total := spin_total + 1;','spin_total := spin_total + 1;'||chr(10)||'    premium_draw := random();');
 next_src:=replace(next_src,'if base_reward > best_reward and not exists(select 1 from public.issued_collectibles where plate=plate_text) then','if public.premium_plate_allowed(chosen_rarity,base_reward,premium_draw) and base_reward > best_reward and not exists(select 1 from public.issued_collectibles where plate=plate_text) then');
 next_src:=replace(next_src,'collectible:=public.is_collectible_plate(best_plate_text,p_plate_kind,best_reward);','collectible:=(best_reward>3000000 and best_rarity in (''legendary'',''mythic'')) or public.is_collectible_plate(best_plate_text,p_plate_kind,best_reward);');
 execute next_src;
end; $patch$;
