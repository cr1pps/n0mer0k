-- Player Vault: additive migration. Existing player progress and garage rows are preserved.
alter table public.players
  add column if not exists vault_slots integer not null default 3,
  add column if not exists vault_public boolean not null default false,
  add column if not exists vault_public_token uuid;

update public.players
set vault_public_token = gen_random_uuid()
where vault_public_token is null;

alter table public.players
  alter column vault_public_token set default gen_random_uuid(),
  alter column vault_public_token set not null;

alter table public.players
  drop constraint if exists players_vault_slots_min;
alter table public.players
  add constraint players_vault_slots_min check (vault_slots >= 3);

alter table public.garage
  add column if not exists is_vault boolean not null default false;

create index if not exists garage_player_vault_idx
  on public.garage (player_id, is_vault);

create table if not exists public.vault_star_orders (
  id uuid primary key default gen_random_uuid(),
  payload text not null unique,
  player_id bigint not null references public.players(id) on delete cascade,
  telegram_id bigint not null,
  currency text not null default 'XTR' check (currency = 'XTR'),
  total_amount integer not null default 119 check (total_amount = 119),
  status text not null default 'pending' check (status in ('pending','paid','cancelled')),
  telegram_payment_charge_id text unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists vault_star_orders_player_created_idx
  on public.vault_star_orders (player_id, created_at desc);

alter table public.vault_star_orders enable row level security;
revoke all on public.vault_star_orders from anon, authenticated;
grant all on public.vault_star_orders to service_role;

create or replace function public.validate_vault_star_order(
  p_payload text,
  p_telegram_id bigint,
  p_currency text,
  p_total_amount integer
) returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.vault_star_orders o
    where o.payload = p_payload
      and o.telegram_id = p_telegram_id
      and o.currency = p_currency
      and o.total_amount = p_total_amount
      and o.status = 'pending'
  );
$$;

create or replace function public.complete_vault_star_order(
  p_payload text,
  p_telegram_id bigint,
  p_currency text,
  p_total_amount integer,
  p_charge_id text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.vault_star_orders%rowtype;
begin
  if coalesce(p_charge_id, '') = '' then
    raise exception 'Missing Telegram payment charge ID';
  end if;

  select * into v_order
  from public.vault_star_orders
  where payload = p_payload
  for update;

  if not found
     or v_order.telegram_id <> p_telegram_id
     or v_order.currency <> p_currency
     or v_order.total_amount <> p_total_amount then
    raise exception 'Payment does not match a pending vault order';
  end if;

  if v_order.status = 'paid' then
    if v_order.telegram_payment_charge_id = p_charge_id then
      return jsonb_build_object('ok', true, 'already_processed', true);
    end if;
    raise exception 'Order was already paid with a different charge';
  end if;

  if v_order.status <> 'pending' then
    raise exception 'Vault order is not pending';
  end if;

  if exists (
    select 1 from public.vault_star_orders
    where telegram_payment_charge_id = p_charge_id
  ) then
    raise exception 'Telegram charge ID was already used';
  end if;

  update public.vault_star_orders
  set status = 'paid',
      telegram_payment_charge_id = p_charge_id,
      paid_at = now()
  where id = v_order.id;

  update public.players
  set vault_slots = vault_slots + 5
  where id = v_order.player_id;

  return jsonb_build_object('ok', true, 'already_processed', false);
end;
$$;

revoke all on function public.validate_vault_star_order(text,bigint,text,integer) from public, anon, authenticated;
revoke all on function public.complete_vault_star_order(text,bigint,text,integer,text) from public, anon, authenticated;
grant execute on function public.validate_vault_star_order(text,bigint,text,integer) to service_role;
grant execute on function public.complete_vault_star_order(text,bigint,text,integer,text) to service_role;


create or replace function public.set_player_vault_plate(
  p_player_id bigint,
  p_plate_id bigint,
  p_in_vault boolean
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slots integer;
  v_count integer;
begin
  perform 1 from public.players where id = p_player_id for update;
  if not found then raise exception 'Player not found'; end if;
  if not exists (select 1 from public.garage where id = p_plate_id and player_id = p_player_id) then
    raise exception 'Номер не найден в гараже';
  end if;
  if p_in_vault then
    select vault_slots into v_slots from public.players where id = p_player_id;
    select count(*) into v_count from public.garage where player_id = p_player_id and is_vault = true;
    if exists (select 1 from public.garage where id = p_plate_id and is_vault = true) then
      return jsonb_build_object('ok', true, 'already_in_vault', true);
    end if;
    if v_count >= v_slots then raise exception 'Сейф заполнен'; end if;
  end if;
  update public.garage set is_vault = p_in_vault where id = p_plate_id and player_id = p_player_id;
  return jsonb_build_object('ok', true, 'is_vault', p_in_vault);
end;
$$;
revoke all on function public.set_player_vault_plate(bigint,bigint,boolean) from public, anon, authenticated;
grant execute on function public.set_player_vault_plate(bigint,bigint,boolean) to service_role;
