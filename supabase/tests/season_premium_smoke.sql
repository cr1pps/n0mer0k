do $test$
declare p bigint; sid bigint; n bigint:=8000000000000000+floor(random()*100000000)::bigint; pl text:='season:'||gen_random_uuid(); charge text:='test-'||gen_random_uuid(); r jsonb; b bigint;
begin
 begin
 insert into public.players(telegram_id,username,coins) values(n,'premium_pass_smoke',50000) returning id into p;
 select id into sid from public.game_seasons where closed_at is null;
 if public.season_premium_create(p,sid,pl)<>149 then raise exception 'Price'; end if;
 if public.season_premium_validate(pl,n,'XTR',148,'test-checkout') or public.season_premium_validate(pl,n+1,'XTR',149,'test-checkout') then raise exception 'Invalid payment accepted'; end if;
 if not public.season_premium_validate(pl,n,'XTR',149,'test-checkout') then raise exception 'Approval failed'; end if;
 if not public.season_premium_complete(pl,n,'XTR',149,charge) or not public.season_premium_complete(pl,n,'XTR',149,charge) then raise exception 'Completion/replay failed'; end if;
 if public.season_premium_complete(pl,n,'XTR',149,charge||'2') then raise exception 'Duplicate charge accepted'; end if;
 if not (public.season_state(p)->>'premium')::boolean then raise exception 'Premium missing'; end if;
 update public.players set total_plates=5 where id=p;
 select coins into b from public.players where id=p;
 r:=public.season_premium_claim(p,sid,1);
 if (r->>'paid')::bigint<>5000 or (public.season_premium_claim(p,sid,1)->>'paid')::bigint<>0 or (select coins from public.players where id=p)<>b+5000 then raise exception 'Premium duplicate'; end if;
 if (public.season_pass_claim(p,sid,1)->>'paid')::bigint<>5000 then raise exception 'Free pass affected'; end if;
 if not exists(select 1 from jsonb_array_elements(public.season_state(p)->'tiers') j where (j->>'tier')::int=1 and (j->>'premium_claimed')::boolean) then raise exception 'Claim missing'; end if;
 raise exception using errcode='ZX001',message='Rollback test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
set local role service_role;
select public.season_state(0) is not null;
reset role;
