alter table public.players add column vip_until timestamptz;
insert into public.shop_catalog(id,slot,name,price,color,icon,description,slots) values
('vip-30','vip','N0MER0K VIP · 30 дней',399,'#e7b958','👑','VIP на 30 дней: золотой значок и оформление профиля, эксклюзивная рамка номера и золотая тема гаража (если не выбраны свои украшения). Разовая покупка, без автопродления.',0);
create or replace function public.shop_create_order(p_player_id bigint,p_item_id text,p_payload text)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare c public.shop_catalog%rowtype; tid bigint;
begin
 select telegram_id into tid from public.players where id=p_player_id for update;
 if not found then raise exception 'Player not found'; end if;
 select * into c from public.shop_catalog where id=p_item_id and active;
 if not found then raise exception 'Item not available'; end if;
 if c.id<>'vip-30' and c.slots=0 and exists(select 1 from public.shop_owned where player_id=p_player_id and item_id=c.id) then
  raise exception 'Item already owned';
 end if;
 insert into public.shop_orders(payload,player_id,telegram_id,item_id,amount,slots)
 values(p_payload,p_player_id,tid,c.id,c.price,c.slots);
 return jsonb_build_object('name',c.name,'description',c.description,'price',c.price);
end; $$;
create or replace function public.shop_validate_order(p_payload text,p_telegram_id bigint,p_currency text,p_total_amount integer,p_checkout_id text)
returns boolean language plpgsql security invoker set search_path=public as $$
declare o public.shop_orders%rowtype;
begin
 select * into o from public.shop_orders where payload=p_payload for update;
 if not found or p_currency is distinct from 'XTR' or o.telegram_id is distinct from p_telegram_id or o.amount is distinct from p_total_amount or coalesce(p_checkout_id,'')='' then return false; end if;
 if o.status='approved' then return o.checkout_id=p_checkout_id; end if;
 if o.status<>'pending' or o.created_at<now()-interval '30 minutes' then return false; end if;
 perform 1 from public.players where id=o.player_id for update;
 if o.item_id<>'vip-30' and o.slots=0 and exists(select 1 from public.shop_owned where player_id=o.player_id and item_id=o.item_id) then return false; end if;
 update public.shop_orders set status='approved',checkout_id=p_checkout_id where payload=o.payload;
 return true;
end; $$;
create or replace function public.shop_complete_order(p_payload text,p_telegram_id bigint,p_currency text,p_total_amount integer,p_charge_id text)
returns boolean language plpgsql security invoker set search_path=public as $$
declare o public.shop_orders%rowtype; inserted integer;
begin
 if coalesce(p_charge_id,'')='' then raise exception 'Missing charge ID'; end if;
 select * into o from public.shop_orders where payload=p_payload for update;
 if not found or p_currency is distinct from 'XTR' or o.telegram_id is distinct from p_telegram_id or o.amount is distinct from p_total_amount then return false; end if;
 if o.status='paid' then return o.charge=p_charge_id; end if;
 if o.status='refunded' then return false; end if;
 if o.status<>'approved' then return false; end if;
 perform 1 from public.players where id=o.player_id for update;
 if o.item_id='vip-30' then
  update public.players set vip_until=greatest(coalesce(vip_until,now()),now())+interval '30 days' where id=o.player_id;
 elsif o.slots>0 then
  update public.players set vault_slots=vault_slots+o.slots where id=o.player_id;
 else
  insert into public.shop_owned(player_id,item_id) values(o.player_id,o.item_id) on conflict do nothing;
  get diagnostics inserted=row_count;
  if inserted=0 then
   update public.shop_orders set status='refunded',charge=p_charge_id where payload=o.payload;
   return false;
  end if;
 end if;
 update public.shop_orders set status='paid',charge=p_charge_id,paid_at=now() where payload=o.payload;
 return true;
end; $$;

