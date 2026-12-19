-- Run ONLY against a test database after applying the car collection migration.
-- Test rows and rewards are rolled back; never run in production as a routine check.
begin;
do $$
declare
  p1 bigint;
  p2 bigint;
  box uuid;
  a jsonb;
  b jsonb;
  c jsonb;
  car text;
begin
  insert into public.players(telegram_id,username) values(-92026121901,'car_test_1') returning id into p1;
  insert into public.players(telegram_id,username) values(-92026121902,'car_test_2') returning id into p2;
  insert into public.player_luck_progress(player_id,total_spins) values(p1,0),(p2,0);
  update public.player_luck_progress set total_spins=9 where player_id=p1;
  a := public.get_player_car_collection(p1);
  if (a->>'progress')::integer <> 9 or jsonb_array_length(a->'boxes') <> 0 then raise exception 'Unexpected reward before 10 spins'; end if;
  update public.player_luck_progress set total_spins=10 where player_id=p1;
  a := public.get_player_car_collection(p1);
  if (a->>'progress')::integer <> 0 or jsonb_array_length(a->'boxes') <> 1 then raise exception 'Missing reward at 10 spins'; end if;
  box := (a->'boxes'->0->>'next_id')::uuid;
  c := public.open_player_car_container(p2,box);
  if c->>'ok' <> 'false' then raise exception 'Cross-account opening allowed'; end if;
  a := public.open_player_car_container(p1,box);
  b := public.open_player_car_container(p1,box);
  car := a->>'car_id';
  if a->>'ok' <> 'true' or b->>'already_opened' <> 'true' or b->>'car_id' <> car then raise exception 'Open retry mismatch'; end if;
  c := public.get_player_car_collection(p1);
  if (c->'owned'->>car)::integer is distinct from 1 or jsonb_array_length(c->'boxes') <> 0 then raise exception 'Duplicate or missing reward'; end if;
  update public.player_luck_progress set total_spins=20 where player_id=p1;
  if (select count(*) from public.player_car_containers where player_id=p1) <> 2 then raise exception 'Second batch not rewarded'; end if;
  if has_function_privilege('anon','public.open_player_car_container(bigint,uuid)','EXECUTE') or
     has_function_privilege('authenticated','public.get_player_car_collection(bigint)','EXECUTE') then raise exception 'RPC exposed to client roles'; end if;
  raise notice 'Car collection smoke test passed';
end;
$$;
rollback;
