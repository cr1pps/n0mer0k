-- Test database only; apply all car migrations first. Rolls back test rows.
begin;
do $$
declare p bigint; q bigint; oldbox uuid; newbox uuid; starbox uuid; a jsonb; b jsonb; request_id uuid:=gen_random_uuid(); payload text:='car:'||gen_random_uuid()::text; charge text:='test:'||gen_random_uuid()::text; price integer;
begin
 insert into public.players(telegram_id,username,coins) values(-92026121911,'car_pool_test',20000000) returning id into p;
 insert into public.players(telegram_id,username,coins) values(-92026121912,'car_pool_other',0) returning id into q;
 a:=public.buy_car_container_coins(p,'legendary',gen_random_uuid());
 oldbox:=(a->>'container_id')::uuid;
 a:=public.buy_car_container_coins_v2(p,'legendary',request_id);
 newbox:=(a->>'container_id')::uuid;
 b:=public.buy_car_container_coins_v2(p,'legendary',request_id);
 if newbox is null or newbox is distinct from (b->>'container_id')::uuid or (b->>'coins')::bigint is distinct from 0 then raise exception 'New purchase idempotency failed'; end if;
 if (select pool_version from public.player_car_containers where id=oldbox) is distinct from 1 or (select pool_version from public.player_car_containers where id=newbox) is distinct from 2 then raise exception 'Pool version mismatch'; end if;
 a:=public.open_player_car_container(q,newbox);
 if a->>'ok' is distinct from 'false' then raise exception 'Wrong owner opened box'; end if;
 a:=public.open_player_car_container(p,oldbox);
 if a->>'car_id' not in ('tesla_cybertruck','chevrolet_impala_1967') or jsonb_array_length(a->'pool')<>2 then raise exception 'Legacy odds changed'; end if;
 a:=public.open_player_car_container(p,newbox);
 b:=public.open_player_car_container(p,newbox);
 if a->>'car_id' not in ('ferrari_f40','mclaren_f1','porsche_918') or jsonb_array_length(a->'pool')<>3 or a->>'car_id' is distinct from b->>'car_id' or b->>'already_opened' is distinct from 'true' then raise exception 'New pool or replay invalid'; end if;
 price:=public.create_car_star_order_v2(p,'common',payload);
 if price<>15 or not public.validate_car_star_order(payload,-92026121911,'XTR',15,'v2-checkout') then raise exception 'V2 checkout invalid'; end if;
 a:=public.complete_car_star_order(payload,-92026121911,'XTR',15,charge);
 starbox:=(a->>'container_id')::uuid;
 if (select pool_version from public.player_car_containers where id=starbox) is distinct from 2 then raise exception 'Paid pool lost'; end if;
 a:=public.open_player_car_container(p,starbox);
 if jsonb_array_length(a->'pool')<>5 then raise exception 'Common pool invalid'; end if;
 if has_function_privilege('anon','public.buy_car_container_coins_v2(bigint,text,uuid)','EXECUTE') then raise exception 'V2 RPC exposed'; end if;
 raise notice 'V2 car pool smoke test passed';
end $$;
rollback;
