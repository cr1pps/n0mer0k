do $test$
declare src text; l integer; m integer;
begin
 select count(*) filter(where public.premium_plate_allowed('legendary',3000001,i::numeric/1000)),count(*) filter(where public.premium_plate_allowed('mythic',3000001,i::numeric/1000)) into l,m from generate_series(0,999) i;
 if l<>100 or m<>50 then raise exception 'Premium probability thresholds incorrect'; end if;
 if not public.premium_plate_allowed('legendary',3000000,0.99) or not public.premium_plate_allowed('mythic',3000000,0.99) or not public.premium_plate_allowed('epic',3000001,0.99) then raise exception 'Other rewards changed'; end if;
 select prosrc into src from pg_proc where oid='public.generate_player_plates(bigint,integer,text,text,text,text[])'::regprocedure;
 if strpos(src,'premium_draw := random();')>=strpos(src,'attempts:=0;') or strpos(src,'public.premium_plate_allowed(chosen_rarity,base_reward,premium_draw)')=0 or strpos(src,'on conflict do nothing returning plate into plate_key')=0 then raise exception 'Missing per-spin gate or uniqueness'; end if;
 if exists(select 1 from public.garage g where g.seasonal_event_id is null and g.rarity in ('legendary','mythic') and g.reward>3000000 and not exists(select 1 from public.issued_collectibles i where i.plate=g.plate)) then raise exception 'Historical reservation missing'; end if;
end; $test$;
