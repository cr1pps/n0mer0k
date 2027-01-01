-- Run only inside a transaction followed by ROLLBACK.
begin;
set local role service_role;
do $$
declare
 p bigint:=-880077044; b jsonb; d date; code text; n int; balance bigint;
begin
 insert into public.players(id,telegram_id,coins,prestige_rank) overriding system value values(p,p,1000,1);
 b:=public.collector_orders(p);
 d:=(b->>'day')::date;
 code:=right(b->'orders'->1->>'title',1)||repeat(right(b->'orders'->0->>'title',1),3)||'КМ 77';
 for n in 1..4 loop
   insert into public.garage(id,player_id,plate,plate_kind,rarity,reward,is_vault) overriding system value
     values(p-n,p,overlay(code placing substr('КМОР',n,1) from 5 for 1),'civilian','common',1000,n=4);
 end loop;
 b:=public.collector_orders(p);
 if jsonb_array_length(b->'orders'->0->'matches')<>3 then raise exception 'inventory mismatch %',b;end if;
 begin perform public.collector_orders(p,1,p-1,d-1,1270);raise exception 'unexpected' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform public.collector_orders(p,1,p-1,d,1);raise exception 'unexpected' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform public.collector_orders(p,1,p-4,d,1270);raise exception 'unexpected' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform public.collector_orders(p-99,1,p-1,d,1270);raise exception 'unexpected' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 update public.garage set reward=1000000 where id=p-2;
 if (public.collector_orders(p)->'orders'->0->'matches'->2->>'extra')::int<>10000 then raise exception 'cap';end if;
 update public.garage set reward=1000,plate=overlay(plate placing ((substr(plate,4,1)::int+1)%10)::text from 4 for 1) where id=p-2;
 begin perform public.collector_orders(p,1,p-2,d,1270);raise exception 'unexpected' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 update public.garage set plate=overlay(plate placing substr(code,4,1) from 4 for 1) where id=p-2;
 for n in 1..3 loop
   perform public.collector_orders(p,n,p-n,d,1020+250*n);
   if n=1 then
     begin perform public.collector_orders(p,1,p-2,d,1270);raise exception 'unexpected' using errcode='22000';exception when sqlstate 'P0001' then null;end;
   end if;
 end loop;
 select coins into balance from public.players where id=p;
 if balance<>5560 or (select count(*) from public.garage where player_id=p)<>1 then raise exception 'balance or stock %',balance; end if;
end $$;
rollback;
