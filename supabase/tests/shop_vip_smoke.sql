do $test$
declare pid bigint; tid bigint:=8000000000000000+floor(random()*100000000)::bigint; p1 text:='shop:vip-test-'||gen_random_uuid(); p2 text:='shop:vip-test-'||gen_random_uuid(); c1 text:='vip-test-'||gen_random_uuid(); c2 text:='vip-test-'||gen_random_uuid(); expiry timestamptz; 
begin
 begin
  insert into public.players(telegram_id,username) values(tid,'vip_smoke_test') returning id into pid;
  perform public.shop_create_order(pid,'vip-30',p1);
  if public.shop_validate_order(p1,tid,'XTR',398,p1) then raise exception 'Wrong price accepted'; end if;
  if public.shop_validate_order(p1,tid+1,'XTR',399,p1) then raise exception 'Wrong user accepted'; end if;
  if not public.shop_validate_order(p1,tid,'XTR',399,p1) then raise exception 'Checkout failed'; end if;
  if not public.shop_complete_order(p1,tid,'XTR',399,c1) then raise exception 'Delivery failed'; end if;
  select vip_until into expiry from public.players where id=pid;
  if expiry is distinct from now()+interval '30 days' then raise exception 'Wrong expiry'; end if;
  if not public.shop_complete_order(p1,tid,'XTR',399,c1) then raise exception 'Retry failed'; end if;
  if (select vip_until from public.players where id=pid) is distinct from expiry then raise exception 'Duplicate extended VIP'; end if;
  perform public.shop_create_order(pid,'vip-30',p2);
  if not public.shop_validate_order(p2,tid,'XTR',399,p2) or not public.shop_complete_order(p2,tid,'XTR',399,c2) then raise exception 'Renewal failed'; end if;
  if (select vip_until from public.players where id=pid) is distinct from expiry+interval '30 days' then raise exception 'Renewal expiry wrong'; end if;
  if public.shop_equip(pid,'vip','vip-30') then raise exception 'VIP incorrectly equippable'; end if;
  raise exception using errcode='ZX001',message='Rollback VIP test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
