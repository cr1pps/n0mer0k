-- Test database only, after BOTH car migrations. All test rows roll back.
begin;
do $$
declare
  p1 bigint; p2 bigint; box uuid; request_id uuid := gen_random_uuid();
  a jsonb; b jsonb; c jsonb; car text; payload text := 'car:'||gen_random_uuid()::text;
  charge text := 'test:'||gen_random_uuid()::text; price integer;
begin
  insert into public.players(telegram_id,username,coins) values(-92026121901,'car_test_1',600000) returning id into p1;
  insert into public.players(telegram_id,username,coins) values(-92026121902,'car_test_2',0) returning id into p2;
  insert into public.player_luck_progress(player_id,total_spins) values(p1,0),(p2,0);
  update public.player_luck_progress set total_spins=100 where player_id=p1;
  a := public.get_player_car_collection(p1);
  if jsonb_array_length(a->'boxes')<>0 then raise exception 'Free container awarded'; end if;
  a := public.buy_car_container_coins(p1,'rare',request_id);
  b := public.buy_car_container_coins(p1,'rare',request_id);
  if a->>'ok'<>'true' or b->>'ok'<>'true' or (b->>'coins')::bigint<>100000 or a->>'container_id'<>b->>'container_id' then raise exception 'Coin idempotency failed'; end if;
  c := public.buy_car_container_coins(p1,'rare',gen_random_uuid());
  if c->>'ok'<>'false' then raise exception 'Insufficient balance accepted'; end if;
  box := (a->>'container_id')::uuid;
  c := public.open_player_car_container(p2,box);
  if c->>'ok'<>'false' then raise exception 'Cross-account opening allowed'; end if;
  a := public.open_player_car_container(p1,box);
  b := public.open_player_car_container(p1,box);
  car := a->>'car_id';
  if a->>'ok'<>'true' or b->>'already_opened'<>'true' or b->>'car_id'<>car or car not in ('vw_transporter_t1','bmw_e30') then raise exception 'Opening retry or rarity mismatch'; end if;
  c := public.get_player_car_collection(p1);
  if (c->'owned'->>car)::integer is distinct from 1 then raise exception 'Duplicate or missing reward'; end if;
  price := public.create_car_star_order(p1,'legendary',payload);
  if price<>149 then raise exception 'Stars price mismatch'; end if;
  if public.validate_car_star_order(payload,-92026121902,'XTR',149,'bad') or public.validate_car_star_order(payload,-92026121901,'XTR',1,'bad') then raise exception 'Wrong payer or price accepted'; end if;
  if not public.validate_car_star_order(payload,-92026121901,'XTR',149,'good') then raise exception 'Valid checkout rejected'; end if;
  if not public.validate_car_star_order(payload,-92026121901,'XTR',149,'good') or public.validate_car_star_order(payload,-92026121901,'XTR',149,'other') then raise exception 'Checkout retry guard failed'; end if;
  c := public.get_player_car_collection(p1);
  if jsonb_array_length(c->'boxes')<>0 then raise exception 'Granted before payment'; end if;
  a := public.complete_car_star_order(payload,-92026121901,'XTR',149,charge);
  b := public.complete_car_star_order(payload,-92026121901,'XTR',149,charge);
  if a->>'ok'<>'true' or b->>'already_processed'<>'true' then raise exception 'Stars replay failed'; end if;
  if (select count(*) from public.player_car_containers where player_id=p1)<>2 then raise exception 'Duplicate container'; end if;
  if has_function_privilege('anon','public.buy_car_container_coins(bigint,text,uuid)','EXECUTE') or has_function_privilege('authenticated','public.complete_car_star_order(text,bigint,text,integer,text)','EXECUTE') then raise exception 'Purchase RPC exposed'; end if;
  raise notice 'Paid container smoke test passed';
end;
$$;
rollback;
