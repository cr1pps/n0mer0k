begin;
set local role service_role;
do $$
declare
 p bigint:=-880077091; b jsonb; d date; s text; r text; c text; x text; n int; a jsonb;
begin
 insert into public.players(id,telegram_id,coins,prestige_rank) overriding system value values(p,p,1000,1);
 b:=public.garage_demand(p);
 d:=(b->>'day')::date;
 s:=b->'series'->>0;r:=b->'regions'->>0;
 if jsonb_array_length(b->'series')<>3 or jsonb_array_length(b->'regions')<>3 or b->'regions'->>2 is null then raise exception 'invalid board';end if;
 c:=left(s,1)||'715'||right(s,2);
 x:=case when r='77' then '777' else '77' end;
 for n in 1..7 loop
  insert into public.garage(id,player_id,plate,plate_kind,rarity,reward,is_vault) overriding system value
  values(p-n,p,(array[c||' '||r,c||' '||x,'У007ХХ '||r,'У008ХХ '||x,replace(c,'715','123')||' '||r,'АВ 222 '||r,'У880ХХ '||r])[n],
     case when n=6 then 'taxi' else 'civilian' end,'common',case when n=5 then 1000000 else 1000 end,n=7);
 end loop;
 b:=public.garage_demand(p)->'offers';
 for n in 1..7 loop
  if (b->(p-n)::text->>'extra')::int is distinct from (array[300,200,100,0,50000,0,100])[n] then raise exception 'invalid bonus % %',n,b;end if;
 end loop;
 begin perform public.garage_demand(p,p-1,d-1,1320);raise exception 'stale' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform public.garage_demand(p,p-1,d,1321);raise exception 'quote' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform public.garage_demand(p,p-7,d,1120);raise exception 'vault' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 a:=public.garage_demand(p,p-1,d,1320);
 if (a->'player'->>'coins')::bigint is distinct from 2320 then raise exception 'receipt %',a; end if;
 begin perform public.garage_demand(p,p-1,d,1320);raise exception 'duplicate' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 perform public.garage_demand(p,p-4,d,1020);
 if (select coins from public.players where id=p)<>3340 or (select count(*) from public.garage where player_id=p)<>5 then raise exception 'settlement';end if;
end $$;
rollback;
