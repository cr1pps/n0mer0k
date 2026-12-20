do $test$
declare p bigint; b bigint; r jsonb; xp bigint; level_before int; level_after int; q uuid:=gen_random_uuid(); s jsonb;
begin
 if (public.spin_prices()->'common'->>'cost')::bigint<>4500 or (public.spin_prices()->'mythic'->>'cost')::bigint<>2400000 then raise exception 'Price mismatch'; end if;
 if (public.daily_task_definition(date '2026-12-20')->>'reward')::bigint<>25000 or (public.daily_task_definition(date '2026-12-23')->>'reward')::bigint<>35000 then raise exception 'Task reward mismatch'; end if;
 begin
  insert into public.players(telegram_id,username) values(8000000000000000+floor(random()*100000000)::bigint,'economy_v2_smoke') returning id,coins into p,b;
  if b<>50000 then raise exception 'Starting balance mismatch'; end if;
  r:=public.claim_daily_bonus(p);
  if (r->>'reward')::bigint<>30000 then raise exception 'Daily bonus mismatch'; end if;
  r:=public.claim_four_hour_bonus(p);
  if (r->>'reward')::bigint<>15000 then raise exception 'Four-hour bonus mismatch'; end if;
  r:=public.apply_player_progress(p,0,100,1,array['common']);
  if (r->>'level_reward')::bigint<>8000 or (r->>'achievement_reward')::bigint<>6000 then raise exception 'Level/achievement mismatch'; end if;
  r:=public.player_achievement_snapshot(p);
  if not exists(select 1 from jsonb_array_elements(r->'items') x where x->>'id'='first_roll' and (x->>'reward')::bigint=6000 and (x->>'unlocked')::boolean) then raise exception 'Catalog mismatch'; end if;
  update public.players set coins=100000000 where id=p;
  r:=public.buy_car_container_coins_v3(p,'common',q);
  if not (r->>'ok')::boolean or (r->>'coins')::bigint<>99880000 then raise exception 'Car price mismatch'; end if;
  r:=public.generate_player_plates(p,3,'common','civilian','77',array['77']);
  if (r->>'spent')::bigint<>13500 or jsonb_array_length(r->'items')<>3 then raise exception 'Generator cost mismatch'; end if;
  r:=public.generate_player_plates(p,1,'mythic','civilian','77',array['77']);
  if (r->>'spent')::bigint<>2400000 or r->'items'->0->>'rarity'<>'mythic' then raise exception 'Mythic guarantee mismatch'; end if;
  raise exception using errcode='ZX001',message='Rollback test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
