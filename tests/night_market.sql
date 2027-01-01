-- Server-only test. The temporary copy is local to this rollback transaction.
begin;
do $fixture$
declare definition text:=pg_get_functiondef('public.night_market(bigint,integer,text,text,bigint)'::regprocedure);
begin
 execute replace(replace(definition,'public.night_market(', 'pg_temp.night_market('),'clock_timestamp()', 'timestamptz ''2099-11-05 23:30:00+03''');
 execute replace(replace(definition,'public.night_market(', 'pg_temp.closed_shop('),'clock_timestamp()', 'timestamptz ''2099-11-05 06:00:00+03''');
end $fixture$;
do $$
declare a bigint:=-90037001; b bigint:=a-1; s jsonb; o jsonb; second_item jsonb; k text; price bigint; result jsonb; h int;
begin
 for h in 0..23 loop
   if (select start_at is not null from public.night_window(timestamptz '2099-11-05 00:00:00+03'+make_interval(hours=>h))) is distinct from (h<6 or h>=22) then raise exception 'window %',h;end if;
 end loop;
 if (select next_at from public.night_window(timestamptz '2099-11-05 23:59:59+03')) <> timestamp '2099-11-06 00:00' then raise exception 'midnight';end if;
 insert into public.players(id,telegram_id,coins) overriding system value values(a,a,50000000),(b,b,0);
 if pg_temp.closed_shop(a,null,null,null,null)->>'open' is distinct from 'false' then raise exception 'closed';end if;
 begin perform pg_temp.closed_shop(a,1,'2099110504','А777МР 97',10000);raise exception 'closed purchase' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 s:=pg_temp.night_market(a,null,null,null,null);
 if jsonb_array_length(s->'offers') is distinct from 6 then raise exception 'missing offers %',s;end if;
 if s->'offers' is distinct from pg_temp.night_market(b,null,null,null,null)->'offers' then raise exception 'different catalogues';end if;
 if exists(select from jsonb_array_elements(s->'offers') m where (m->>'price')::bigint<=2.15*(m->>'base')::bigint or (m->>'price')::bigint<>ceil((m->>'base')::numeric*3*(100-(m->>'discount')::int)/100)) then raise exception 'pricing';end if;
 o:=s->'offers'->0;second_item:=s->'offers'->1;k:=s->>'period';price:=(o->>'price')::bigint;
 begin perform pg_temp.night_market(a,1,k,o->>'plate',1);raise exception 'forged quote' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform pg_temp.night_market(a,1,'1999123122',o->>'plate',price);raise exception 'stale period' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform pg_temp.night_market(b,1,k,o->>'plate',price);raise exception 'poor buyer' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 result:=pg_temp.night_market(a,1,k,o->>'plate',price);
 if (result->>'coins')::bigint is distinct from 50000000-price or result->'offers'->0->>'mine' is distinct from 'true' or not exists(select from public.garage where player_id=a and plate=o->>'plate' and reward=(o->>'base')::bigint) then raise exception 'settlement';end if;
 update public.players set coins=50000000 where id=b;
 begin perform pg_temp.night_market(b,1,k,o->>'plate',price);raise exception 'sold item' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform pg_temp.night_market(a,2,k,second_item->>'plate',(second_item->>'price')::bigint);raise exception 'second purchase' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 if (select count(*) from public.garage where player_id in(a,b))<>1 or (select coins from public.players where id=b)<>50000000 then raise exception 'stock';end if;
end $$;
rollback;
