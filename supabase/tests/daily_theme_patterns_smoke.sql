do $test$
declare a bigint;b bigint;n bigint:=8000000000000000+floor(random()*100000000)::bigint; r jsonb; c uuid; x jsonb; d text;
begin
 if (select count(distinct public.daily_theme_definition(date '2026-12-20'+i)->>'title') from generate_series(0,15)i)<>16 then raise exception 'Theme cycle incorrect'; end if;
 begin
 insert into public.players(telegram_id,username,coins) values(n,'theme_smoke_a',1000000) returning id into a;
 insert into public.players(telegram_id,username,coins) values(n+100000001,'theme_smoke_b',1000000) returning id into b;
 c:=(public.social_state(a)->>'code')::uuid;perform public.social_refer(b,c);
 r:=public.generate_daily_theme(b,2,'common','77',array['77'],(now() at time zone 'UTC')::date);
 if jsonb_array_length(r->'items')<>2 or exists(select 1 from jsonb_array_elements(r->'items') j where j->>'kind'<>public.daily_theme_state()->>'kind') then raise exception 'Theme kind mismatch'; end if;
 if (public.social_claim(a)->>'paid')::bigint<>(r->>'spent')::bigint/100 then raise exception 'Referral commission mismatch'; end if;
 perform set_config('n0merok.daily_pattern','mirror',true);
 r:=public.generate_player_plates(b,5,'common','civilian','77',array['77']);
 perform set_config('n0merok.daily_pattern','',true);
 for x in select value from jsonb_array_elements(r->'items') loop
 d:=regexp_replace(regexp_replace(x->>'plate',' [0-9]{2,3}$',''),'[^0-9]','','g');
 if left(d,1)<>right(d,1) then raise exception 'Mirror pattern mismatch'; end if;
 end loop;
 raise exception using errcode='ZX001',message='Rollback test';
 exception when sqlstate 'ZX001' then null;
 end;
end; $test$;
set local role service_role;
select public.daily_theme_state() is not null;
reset role;
