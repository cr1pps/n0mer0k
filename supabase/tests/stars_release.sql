begin;
do $$
declare p bigint; tid bigint:=-98541128635; c text:='car:'||gen_random_uuid(); v text:=gen_random_uuid(); price int;
begin
 insert into public.players(telegram_id,vault_slots) values(tid,3) returning id into p;
 price:=public.create_car_star_order_v3(p,'common',c);
 assert not public.validate_car_star_order(c,tid,'XTR',price+1,'test-car');
 assert public.validate_car_star_order(c,tid,'XTR',price,'test-car');
 perform public.complete_car_star_order(c,tid,'XTR',price,c);
 perform public.complete_car_star_order(c,tid,'XTR',price,c);
 assert (select count(*) from public.player_car_containers where player_id=p)=1;
 insert into public.vault_star_orders(payload,player_id,telegram_id,currency,total_amount,status) values(v,p,tid,'XTR',119,'pending');
 assert not public.validate_vault_star_order(v,tid,'XTR',118);
 assert public.validate_vault_star_order(v,tid,'XTR',119);
 perform public.complete_vault_star_order(v,tid,'XTR',119,v);
 perform public.complete_vault_star_order(v,tid,'XTR',119,v);
 assert (select vault_slots from public.players where id=p)=8;
end $$;
rollback;
