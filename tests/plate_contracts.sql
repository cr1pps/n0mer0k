-- Run after migrations in a test database with an active season.
begin;
insert into public.players(id,telegram_id,coins) overriding system value values(-918228,-918228,100000000);
set local role service_role;
do $test$
declare
 tiers text[]:=array['common','uncommon','rare','superrare','epic','legendary','mythic'];
 a bigint[]; res jsonb; x uuid; r jsonb; before_coins bigint; 
begin
 if not (select plate_auto_sell from public.players where id=-918228) then raise exception 'Default must be on';end if;
 update public.players set plate_auto_sell=false where id=-918228;
 r:=public.generate_player_plates(-918228,10,'common','civilian','77',array['77']);
 if (r->>'auto_sale')::bigint<>0 or (select count(*) from public.contract_inventory(-918228))<>10 then raise exception 'autosell';end if;
 select coins into before_coins from public.players where id=-918228;
 update public.players set plate_auto_sell=true where id=-918228;
 for i in 1..6 loop
  with g as (insert into public.garage(player_id,plate,plate_kind,rarity,reward) select -918228,'Т'||(i*100+k)||'ОК 39','civilian',tiers[i],1000 from generate_series(1,5) k returning id)
  select array_agg(id) into a from g;
  x:=gen_random_uuid();
  if i=1 then
   update public.garage set is_vault=true where id=a[1];
   begin perform public.plate_contract(-918228,a,x);raise exception 'vault failed';exception when others then if sqlerrm not like 'Один из номеров%' then raise;end if;end;
   update public.garage set is_vault=false where id=a[1];
   update public.garage set rarity='rare' where id=a[1];
   begin perform public.plate_contract(-918228,a,x);raise exception 'mixed failed';exception when others then if sqlerrm not like 'Выбери пять%' then raise;end if;end;
   update public.garage set rarity='common' where id=a[1];
   begin perform public.plate_contract(-918228,array[a[1],a[2],a[3],a[4],a[4]],x);raise exception 'duplicate failed';exception when others then if sqlerrm not like 'Нужно выбрать%' then raise;end if;end;
  end if;
  res:=public.plate_contract(-918228,a,x);
  if res->>'rarity'<>tiers[i+1] or res<>public.plate_contract(-918228,a,x) or exists(select from garage where id=any(a)) then raise exception 'exchange failed';end if;
 end loop;
 if (select count(*) from public.garage where player_id=-918228)<>16 then raise exception 'Unexpected number of prizes';end if;
 if (select count(*) from public.plate_contracts where player_id=-918228)<>6 then raise exception 'Duplicate contract';end if;
 if (select coins from public.players where id=-918228)<>before_coins then raise exception 'coin change';end if;
end $test$;
reset role; select (select count(*) from garage where player_id=-918228) inventory,(select total_spins from player_luck_progress where player_id=-918228) spins,array_agg(result->>'rarity') tiers from plate_contracts where player_id=-918228;rollback;
