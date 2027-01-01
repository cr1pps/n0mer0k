begin;
set local role service_role;
do $$
declare
 a bigint:=-88991001; b bigint:=a-1; c bigint:=a-2; ac uuid;bc uuid; first_id uuid; counter uuid; s jsonb;
begin
 insert into public.players(id,telegram_id,coins) overriding system value values(a,a,5000),(b,b,800),(c,c,100);
 insert into public.garage(id,player_id,plate,plate_kind,rarity,reward,is_vault) overriding system value
 values(a,a,'А123МР 77','civilian','common',500,false),(b,b,'С123СС 99','civilian','common',800,false),(c,c,'К123КК 99','civilian','rare',1500,false);
 ac:=(public.social_state(a)->>'code')::uuid;bc:=(public.social_state(b)->>'code')::uuid;
 s:=public.social_trade_catalog(a,bc,null);
 if s->'mine'->0->>'plate' is distinct from 'А123МР 77' then raise exception 'catalog';end if;
 perform public.trade_propose(c,bc,c,b,0,null);
 s:=public.trade_propose(a,bc,a,b,1200,null);
 first_id:=(s->'offers'->0->>'id')::uuid;
 begin perform public.social_trade_reply(b,first_id,'accept');raise exception 'old client' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform public.trade_propose(c,ac,c,a,0,first_id);raise exception 'unauthorized' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform public.trade_propose(b,ac,b,a,901,first_id);raise exception 'overdraft' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 perform public.trade_propose(b,ac,b,a,-1750,first_id);
 select id into strict counter from public.plate_trade_offers where counter_of=first_id;
 begin perform public.trade_decide(b,first_id,'accept',1200);raise exception 'stale' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform public.trade_decide(a,counter,'accept',1750);raise exception 'wrong sign' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 update public.players set coins=1000 where id=a;
 begin perform public.trade_decide(a,counter,'accept',-1750);raise exception 'insufficient funds' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 update public.players set coins=5000 where id=a;
 update public.garage set is_vault=true where id=b;
 begin perform public.trade_decide(a,counter,'accept',-1750);raise exception 'vault' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 update public.garage set is_vault=false where id=b;
 s:=public.trade_decide(a,counter,'accept',-1750);
 if (s->>'coins')::bigint<>3250 or (select coins from public.players where id=b)<>2550 or
 (select count(*) from public.garage where (id=a and player_id=b) or (id=b and player_id=a))<>2 or
 exists(select from public.plate_trade_offers where sender in(a,b,c) and status='pending') then raise exception 'invalid transfer';end if;
 begin perform public.trade_decide(a,counter,'accept',-1750);raise exception 'duplicate' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 s:=public.trade_propose(a,bc,b,a,50,null);
 perform public.trade_decide(b,(s->'offers'->0->>'id')::uuid,'accept',50);
 if (select coins from public.players where id=a)<>3200 or (select coins from public.players where id=b)<>2600 then raise exception 'positive delta';end if;
 s:=public.social_trade_offer(a,bc,a,b);
 perform public.social_trade_reply(b,(s->'offers'->0->>'id')::uuid,'accept');
 s:=public.trade_propose(a,bc,b,a,0,null);
 first_id:=(s->'offers'->0->>'id')::uuid;
 begin perform public.trade_decide(a,first_id,'accept',0);raise exception 'self accept' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform public.trade_propose(b,ac,a,b,0,first_id);raise exception 'identical counter' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 perform public.trade_decide(a,first_id,'cancel',0);
 s:=public.trade_propose(a,bc,b,a,-500,null);
 perform public.trade_decide(b,(s->'offers'->0->>'id')::uuid,'decline',-500);
 if (select coins from public.players where id=a)<>3200 or (select coins from public.players where id=b)<>2600 then raise exception 'decline affected balance';end if;
end $$;
rollback;
