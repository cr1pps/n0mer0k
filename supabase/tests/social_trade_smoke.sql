do $test$
declare a bigint;b bigint;g bigint;w bigint;ca uuid;cb uuid;o uuid;n bigint:=8000000000000000+floor(random()*100000000)::bigint; s text:='SOCIAL-'||gen_random_uuid();
begin
 begin
 insert into public.players(telegram_id,username) values(n,'social_smoke_a') returning id into a;
 insert into public.players(telegram_id,username) values(n+100000001,'social_smoke_b') returning id into b;
 ca:=(public.social_state(a)->>'code')::uuid;cb:=(public.social_state(b)->>'code')::uuid;
 perform public.social_friend(a,cb,'request');perform public.social_friend(b,ca,'accept');
 if not exists(select 1 from public.friend_links where sender=a and receiver=b and status='accepted') then raise exception 'Friend link failed'; end if;
 if not public.social_refer(b,ca) then raise exception 'Referral failed'; end if;
 update public.players set total_plates=10 where id=b;
 if (public.social_claim(a)->>'paid')::bigint<>100 or (public.social_claim(a)->>'paid')::bigint<>0 then raise exception 'Referral payout failed'; end if;
 insert into public.garage(player_id,plate,rarity,reward,plate_kind) values(a,s||'A','rare',1000,'civilian') returning id into g;
 insert into public.garage(player_id,plate,rarity,reward,plate_kind) values(b,s||'B','rare',2000,'civilian') returning id into w;
 perform public.social_trade_offer(a,cb,g,w);select id into strict o from public.plate_trade_offers where sender=a;
 perform public.social_trade_reply(b,o,'accept');
 if (select player_id from public.garage where id=g)<>b or (select player_id from public.garage where id=w)<>a then raise exception 'Swap failed'; end if;
 raise exception using errcode='ZX001',message='Rollback test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
