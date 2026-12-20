do $test$
declare pid bigint; other_id bigint; gid bigint; t bigint:=8000000000000000+floor(random()*100000000)::bigint; plate_text text:='UPGRADE-TEST-'||gen_random_uuid(); req uuid:=gen_random_uuid(); result jsonb; replay jsonb; initial_coins bigint;
begin
 begin
  insert into public.players(telegram_id,username) values(t,'upgrade_smoke') returning id,coins into pid,initial_coins;
  insert into public.players(telegram_id,username) values(t+100000001,'upgrade_smoke_other') returning id into other_id;
  insert into public.issued_collectibles(plate) values(plate_text);
  insert into public.garage(player_id,plate,rarity,reward,plate_kind,is_vault) values(pid,plate_text,'epic',1000000,'civilian',false) returning id into gid;
  if jsonb_array_length(public.plate_upgrade_state(pid)->'plates')<>1 then raise exception 'eligible plate missing'; end if;
  begin perform public.try_plate_upgrade(other_id,gid,70,gen_random_uuid()); raise exception using errcode='ZX002',message='Foreign plate accepted'; exception when sqlstate 'P0001' then null; end;
  begin perform public.try_plate_upgrade(pid,gid,8,gen_random_uuid()); raise exception using errcode='ZX002',message='Invalid chance accepted'; exception when sqlstate 'P0001' then null; end;
  update public.garage set is_vault=true where id=gid;
  begin perform public.try_plate_upgrade(pid,gid,70,gen_random_uuid()); raise exception using errcode='ZX002',message='Vault plate accepted'; exception when sqlstate 'P0001' then null; end;
  update public.garage set is_vault=false where id=gid;
  result:=public.try_plate_upgrade(pid,gid,70,req);
  replay:=public.try_plate_upgrade(pid,gid,70,req);
  if result is distinct from replay or (result->>'new_reward')::bigint<>(case when (result->>'success')::boolean then 1400000 else 1000000 end) then raise exception 'Wrong result or replay'; end if;
  if (select reward from public.garage where id=gid)<>(result->>'new_reward')::bigint or (select coins from public.players where id=pid)<>initial_coins then raise exception 'Wrong stored reward or balance'; end if;
  if (public.plate_upgrade_state(pid)->>'available')::boolean then raise exception 'Daily limit failed'; end if;
  begin perform public.try_plate_upgrade(pid,gid,70,gen_random_uuid()); raise exception using errcode='ZX002',message='Second attempt accepted'; exception when sqlstate 'P0001' then null; end;
  raise exception using errcode='ZX001',message='Rollback test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
