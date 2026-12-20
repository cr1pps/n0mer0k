do $test$
declare p bigint; g bigint; g2 bigint; g3 bigint; s text:='UPGRADE-FIX-'||gen_random_uuid(); n bigint:=8000000000000000+floor(random()*100000000)::bigint; result jsonb; rq uuid:=gen_random_uuid(); seed_win double precision;seed_loss double precision;i integer;auction_id uuid;
begin
 begin
 insert into public.players(telegram_id,username) values(n,'upgrade_fix_smoke') returning id into p;
 insert into public.issued_collectibles(plate) values(s||'A'),(s||'B'),(s||'C');
 insert into public.garage(player_id,plate,rarity,reward,plate_kind) values(p,s||'A','mythic',4000000,'civilian') returning id into g;
 insert into public.garage(player_id,plate,rarity,reward,plate_kind) values(p,s||'B','mythic',4000000,'civilian') returning id into g2;
 insert into public.garage(player_id,plate,rarity,reward,plate_kind) values(p,s||'C','mythic',4000000,'civilian') returning id into g3;
 execute 'set local role service_role';
 auction_id:=public.auction_create(p,g3,10000);
 if exists(select 1 from jsonb_array_elements(public.plate_upgrade_state(p)->'plates') x where (x->>'id')::bigint=g3) then raise exception 'Auction plate listed'; end if;
 begin
  perform public.try_plate_upgrade(p,g3,70,gen_random_uuid());
  raise exception using errcode='ZX002',message='Auction plate accepted';
 exception when sqlstate 'P0001' then
  if sqlerrm<>'Plate is on auction' then raise; end if;
 end;
 if not exists(select 1 from jsonb_array_elements(public.plate_upgrade_state(p)->'plates') x where (x->>'id')::bigint=g) then raise exception 'Eligible plate missing'; end if;
 for i in 1..100 loop
  perform setseed(i::double precision/100);
  if random()<.7 then seed_win:=i::double precision/100; else seed_loss:=i::double precision/100; end if;
  exit when seed_win is not null and seed_loss is not null;
 end loop;
 if seed_win is null or seed_loss is null then raise exception 'Missing seed'; end if;
 perform setseed(seed_win);
 result:=public.try_plate_upgrade(p,g,70,rq);
 if not (result->>'success')::boolean or (select reward from public.garage where id=g)<>5600000 then raise exception 'Success failed'; end if;
 if public.try_plate_upgrade(p,g,70,rq) is distinct from result then raise exception 'Retry failed'; end if;
 perform setseed(seed_loss);
 result:=public.try_plate_upgrade(p,g2,70,gen_random_uuid());
 if (result->>'success')::boolean or (result->>'new_reward')::bigint<>0 or exists(select 1 from public.garage where id=g2) or exists(select 1 from public.issued_collectibles where plate=s||'B') then raise exception 'Loss failed'; end if;
 execute 'reset role';
 raise exception using errcode='ZX001',message='Rollback test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
