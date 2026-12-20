do $test$
declare s bigint;b bigint;c bigint;g bigint;a uuid;n bigint:=8000000000000000+floor(random()*100000000)::bigint; name text:='AUCTION-'||gen_random_uuid(); initial bigint;
begin
 begin
 insert into public.players(telegram_id,username,coins) values(n,'auction_smoke_s',50000) returning id into s;
 insert into public.players(telegram_id,username,coins) values(n+100000001,'auction_smoke_b',50000) returning id into b;
 insert into public.players(telegram_id,username,coins) values(n+200000002,'auction_smoke_c',50000) returning id into c;
 insert into public.garage(player_id,plate,rarity,reward,plate_kind) values(s,name,'rare',10000,'civilian') returning id into g;
 a:=public.auction_create(s,g,10000);
 perform public.auction_bid(b,a,10000);
 if (select coins from public.players where id=b)<>40000 then raise exception 'Escrow failed'; end if;
 perform public.auction_bid(c,a,11000);
 if (select coins from public.players where id=b)<>50000 or (select coins from public.players where id=c)<>39000 then raise exception 'Refund failed'; end if;
 begin perform public.auction_cancel(s,a); raise exception using errcode='ZX002',message='Cancellation with bid accepted'; exception when sqlstate 'P0001' then null; end;
 begin perform public.sell_player_plate(s,g); raise exception using errcode='ZX002',message='Auction plate sold'; exception when sqlstate 'P0001' then null; end;
 update public.plate_auctions set ends_at=now()-interval '1 second' where id=a;
 perform public.auction_settle();
 if (select player_id from public.garage where id=g)<>c or (select coins from public.players where id=s)<>60450 or (select status from public.plate_auctions where id=a)<>'sold' then raise exception 'Settlement failed'; end if;
 perform public.auction_settle();
 if (select coins from public.players where id=s)<>60450 then raise exception 'Duplicate settlement'; end if;
 raise exception using errcode='ZX001',message='Rollback test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
set local role service_role;
select public.auction_state(0) is not null;
reset role;
