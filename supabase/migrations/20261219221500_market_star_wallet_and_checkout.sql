alter table public.market_listings add column stars boolean not null default false,
add column reserved_until timestamptz, add column reservation text,
drop constraint market_listings_commission_percent_check,
add constraint market_currency_fee check ((not stars and commission_percent=5) or (stars and commission_percent=10 and price between 10 and 10000 and price%10=0));
create table public.market_wallets(player_id bigint primary key references public.players(id), balance bigint not null default 0 check(balance>=0));
create table public.market_orders(payload text primary key, listing uuid not null references public.market_listings(id), buyer bigint not null references public.players(id), amount bigint not null, created_at timestamptz not null default now(), checkout text unique, charge text unique);
create index market_orders_listing on public.market_orders(listing);
create index market_orders_buyer on public.market_orders(buyer,created_at);
alter table public.market_wallets enable row level security;
alter table public.market_orders enable row level security;
revoke all on public.market_wallets,public.market_orders from public,anon,authenticated;
grant select on public.market_wallets,public.market_orders to service_role;
CREATE OR REPLACE FUNCTION public.market_buy_listing(p_player_id bigint, p_listing_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_listing public.market_listings%ROWTYPE;
    v_balance bigint;
    v_commission bigint;
    v_payout bigint;
BEGIN

    SELECT * INTO v_listing
    FROM public.market_listings
    WHERE id = p_listing_id
      AND status = 'active'
    FOR UPDATE;

    IF NOT FOUND OR v_listing.stars THEN
        RAISE EXCEPTION 'Listing unavailable';
    END IF;

    IF p_player_id IS NULL
       OR v_listing.seller_id = p_player_id THEN
        RAISE EXCEPTION 'Invalid buyer';
    END IF;

    PERFORM id
    FROM public.players
    WHERE id IN (p_player_id, v_listing.seller_id)
    ORDER BY id
    FOR UPDATE;

    SELECT coins INTO v_balance
    FROM public.players
    WHERE id = p_player_id;

    IF NOT FOUND OR v_balance IS NULL THEN
        RAISE EXCEPTION 'Buyer not found';
    END IF;

    IF v_balance < v_listing.price THEN
        RAISE EXCEPTION 'Insufficient funds';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.players
        WHERE id = v_listing.seller_id
          AND coins IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'Seller not found';
    END IF;

    v_commission := CEIL(
        v_listing.price::numeric * 0.05
    )::bigint;

    v_payout := v_listing.price - v_commission;

    UPDATE public.market_listings
    SET status = 'sold',
        buyer_id = p_player_id,
        sold_at = now()
    WHERE id = p_listing_id;

    IF v_listing.item_type = 'plate' THEN

        UPDATE public.garage
        SET player_id = p_player_id
        WHERE id = v_listing.plate_id
          AND player_id = v_listing.seller_id
          AND NOT COALESCE(is_vault, false);

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Plate unavailable';
        END IF;

    ELSIF v_listing.item_type = 'car' THEN

        UPDATE public.player_car_containers
        SET player_id = p_player_id
        WHERE id = v_listing.car_container_id
          AND player_id = v_listing.seller_id
          AND opened_at IS NOT NULL
          AND car_id IS NOT NULL;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Car unavailable';
        END IF;

    ELSE
        RAISE EXCEPTION 'Invalid item type';
    END IF;

    UPDATE public.players
    SET coins = coins - v_listing.price
    WHERE id = p_player_id;

    UPDATE public.players
    SET coins = coins + v_payout
    WHERE id = v_listing.seller_id;

    RETURN jsonb_build_object(
        'success', true,
        'listing_id', p_listing_id,
        'item_type', v_listing.item_type,
        'item_name', v_listing.item_name,
        'price', v_listing.price,
        'commission', v_commission,
        'seller_payout', v_payout,
        'buyer_balance', v_balance - v_listing.price
    );

END;
$function$
;
CREATE OR REPLACE FUNCTION public.market_cancel_listing(p_player_id bigint, p_listing_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN

    UPDATE public.market_listings
    SET status = 'cancelled'
    WHERE id = p_listing_id
      AND seller_id = p_player_id
      AND status = 'active' AND (reserved_until is null or reserved_until<=now());

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Listing not found or already closed';
    END IF;

    RETURN true;

END;
$function$
;
CREATE OR REPLACE FUNCTION public.market_get_listings(p_player_id bigint, p_item_type text DEFAULT 'plate'::text, p_search text DEFAULT ''::text, p_rarity text DEFAULT NULL::text, p_sort text DEFAULT 'newest'::text, p_mine boolean DEFAULT false, p_limit integer DEFAULT 30, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT COALESCE(
        jsonb_agg(to_jsonb(t)),
        '[]'::jsonb
    )
    FROM (
        SELECT
            m.id,
            m.item_type,
            m.plate_id,
            m.car_container_id,
            m.item_name,
            m.rarity,
            m.price,
            m.created_at,
            m.commission_percent,
            COALESCE(p.username, 'Игрок') AS seller_name,
            (m.seller_id = p_player_id) AS is_mine

        FROM public.market_listings m

        JOIN public.players p
          ON p.id = m.seller_id

        WHERE m.status = 'active' and not m.stars

          AND m.item_type = p_item_type

          AND (
              p_rarity IS NULL
              OR m.rarity = p_rarity
          )

          AND (
              COALESCE(p_search, '') = ''
              OR strpos(
                  lower(m.item_name),
                  lower(p_search)
              ) > 0
          )

          AND (
              NOT COALESCE(p_mine, false)
              OR m.seller_id = p_player_id
          )

        ORDER BY
            CASE WHEN p_sort = 'price_asc'
                THEN m.price END ASC,
            CASE WHEN p_sort = 'price_desc'
                THEN m.price END DESC,
            m.created_at DESC,
            m.id DESC

        LIMIT LEAST(
            GREATEST(COALESCE(p_limit, 30), 1),
            100
        )

        OFFSET GREATEST(
            COALESCE(p_offset, 0), 0
        )
    ) t;
$function$
;
CREATE OR REPLACE FUNCTION public.market_list_v2(p_player_id bigint, p_item_type text DEFAULT 'plate'::text, p_search text DEFAULT ''::text, p_rarity text DEFAULT NULL::text, p_sort text DEFAULT 'newest'::text, p_mine boolean DEFAULT false, p_limit integer DEFAULT 30, p_offset integer DEFAULT 0, p_stars boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT COALESCE(
        jsonb_agg(to_jsonb(t)),
        '[]'::jsonb
    )
    FROM (
        SELECT
            m.id,
            m.item_type,
            m.plate_id,
            m.car_container_id,
            m.item_name,
            m.rarity,
            m.price,m.stars,
            m.created_at,
            m.commission_percent,
            COALESCE(p.username, 'Игрок') AS seller_name,
            (m.seller_id = p_player_id) AS is_mine

        FROM public.market_listings m

        JOIN public.players p
          ON p.id = m.seller_id

        WHERE m.status = 'active' and (not p_stars or m.stars)

          AND m.item_type = p_item_type

          AND (
              p_rarity IS NULL
              OR m.rarity = p_rarity
          )

          AND (
              COALESCE(p_search, '') = ''
              OR strpos(
                  lower(m.item_name),
                  lower(p_search)
              ) > 0
          )

          AND (
              NOT COALESCE(p_mine, false)
              OR m.seller_id = p_player_id
          )

        ORDER BY
            CASE WHEN p_sort = 'price_asc'
                THEN m.price END ASC,
            CASE WHEN p_sort = 'price_desc'
                THEN m.price END DESC,
            m.created_at DESC,
            m.id DESC

        LIMIT LEAST(
            GREATEST(COALESCE(p_limit, 30), 1),
            100
        )

        OFFSET GREATEST(
            COALESCE(p_offset, 0), 0
        )
    ) t;
$function$
;
CREATE OR REPLACE FUNCTION public.market_get_profile(p_player_id bigint, p_listing_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_target_id bigint;
    v_result jsonb;
BEGIN
    IF p_listing_id IS NULL THEN
        v_target_id := p_player_id;
    ELSE
        SELECT seller_id INTO v_target_id
        FROM public.market_listings
        WHERE id = p_listing_id;
    END IF;

    SELECT jsonb_build_object(
        'username', p.username,
        'level', p.level,
        'joined_at', p.created_at,

        'plate_count', (
            SELECT count(*)
            FROM public.garage g
            WHERE g.player_id = p.id
              AND g.is_vault IS NOT TRUE
        ),

        'car_count', (
            SELECT count(*)
            FROM public.player_car_containers c
            WHERE c.player_id = p.id
              AND c.opened_at IS NOT NULL
              AND c.car_id IS NOT NULL
        ),

        'active_count', (
            SELECT count(*)
            FROM public.market_listings m
            WHERE m.seller_id = p.id
              AND m.status = 'active'
        ),

        'lots', (
            SELECT COALESCE(
                jsonb_agg(to_jsonb(l)),
                '[]'::jsonb
            )
            FROM (
                SELECT
                    m.id,
                    m.item_type,
                    m.item_name,
                    m.rarity,
                    m.price,m.stars,
                    m.created_at,
                    p.username AS seller_name,
                    m.seller_id = p_player_id AS is_mine
                FROM public.market_listings m
                WHERE m.seller_id = p.id
                  AND m.status = 'active'
                ORDER BY m.created_at DESC
                LIMIT 50
            ) l
        )
    )
    INTO v_result
    FROM public.players p
    WHERE p.id = v_target_id;

    IF v_result IS NULL THEN
        RAISE EXCEPTION 'Профиль не найден';
    END IF;

    RETURN v_result;
END;
$function$
;

create function public.market_star_create(p_player_id bigint,p_item_type text,p_item_id text,p_price bigint)
returns uuid language plpgsql security definer set search_path='' as $$
declare lid uuid;
begin
 lid:=public.market_create_listing(p_player_id,p_item_type,p_item_id,p_price);
 update public.market_listings set stars=true,commission_percent=10 where id=lid;
 return lid;
end $$;
create function public.market_star_sale(p_player_id bigint,p_listing_id uuid,p_paid text default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_listing public.market_listings%rowtype;
begin
 select * into v_listing from public.market_listings where id=p_listing_id and stars and status='active' and seller_id<>p_player_id for update;
 if not found then return false; end if;
 if p_paid is null then
   if v_listing.reserved_until>now() then return false; end if;
   perform player_id from public.market_wallets where player_id in (p_player_id,v_listing.seller_id) order by player_id for update;
   update public.market_wallets set balance=balance-v_listing.price where player_id=p_player_id and balance>=v_listing.price;
   if not found then raise exception 'Insufficient funds'; end if;
 elsif v_listing.reservation is distinct from p_paid or not exists(select from public.market_orders where payload=p_paid and buyer=p_player_id and listing=p_listing_id and charge is not null) then return false;
 end if;


    UPDATE public.market_listings
    SET status = 'sold',
        buyer_id = p_player_id,
        sold_at = now()
    WHERE id = p_listing_id;

    IF v_listing.item_type = 'plate' THEN

        UPDATE public.garage
        SET player_id = p_player_id
        WHERE id = v_listing.plate_id
          AND player_id = v_listing.seller_id
          AND NOT COALESCE(is_vault, false);

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Plate unavailable';
        END IF;

    ELSIF v_listing.item_type = 'car' THEN

        UPDATE public.player_car_containers
        SET player_id = p_player_id
        WHERE id = v_listing.car_container_id
          AND player_id = v_listing.seller_id
          AND opened_at IS NOT NULL
          AND car_id IS NOT NULL;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Car unavailable';
        END IF;

    ELSE
        RAISE EXCEPTION 'Invalid item type';
    END IF;


 insert into public.market_wallets as w(player_id,balance) values(v_listing.seller_id,v_listing.price/10*9)
 on conflict (player_id) do update set balance=w.balance+excluded.balance;
 return true;
end $$;
create function public.market_star_invoice(p_player_id bigint,p_listing_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare l public.market_listings%rowtype; k text:='market:'||gen_random_uuid();
begin
 perform 1 from public.players where id=p_player_id for update;
 select * into l from public.market_listings where id=p_listing_id and stars and status='active' and seller_id<>p_player_id;
 if not found or l.reserved_until>now() then raise exception 'Listing unavailable'; end if;
 if (select count(*) from public.market_orders where buyer=p_player_id and created_at>now()-interval '1 minute')>=10 then raise exception 'Rate limit'; end if;
 insert into public.market_orders(payload,listing,buyer,amount) values(k,l.id,p_player_id,l.price);
 return jsonb_build_object('amount',l.price,'payload',k,'title',left(l.item_name,32));
end $$;
create function public.market_star_payment(p_payload text,p_telegram_id bigint,p_currency text,p_total_amount bigint,p_checkout text default null,p_charge text default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare o public.market_orders%rowtype; l public.market_listings%rowtype;
begin
 select m.* into o from public.market_orders m join public.players p on p.id=m.buyer
 where m.payload=p_payload and p.telegram_id=p_telegram_id and m.amount=p_total_amount and p_currency='XTR' for update of m;
 if not found then return false; end if;
 if o.charge is not null then return coalesce(o.charge=p_charge,false); end if;
 select * into l from public.market_listings where id=o.listing and stars and status='active' and price=o.amount and seller_id<>o.buyer for update;
 if not found then return false; end if;
 if p_charge is null then
   if coalesce(p_checkout,'')='' or o.created_at<now()-interval '15 minutes' then return false; end if;
   if o.checkout is not null then return coalesce(o.checkout=p_checkout and l.reservation=p_payload and l.reserved_until>now(),false); end if;
   if l.reserved_until>now() then return false; end if;
   update public.market_orders set checkout=p_checkout where payload=p_payload;
   update public.market_listings set reservation=p_payload,reserved_until=now()+interval '10 minutes' where id=l.id;
   return true;
 end if;
 if p_charge='' or o.checkout is null or l.reservation is distinct from p_payload then return false; end if;
 update public.market_orders set charge=p_charge where payload=p_payload;
 if not public.market_star_sale(o.buyer,l.id,p_payload) then raise exception 'Transfer failed'; end if;
 return true;
end $$;
revoke all on function public.market_list_v2 from public,anon,authenticated; grant execute on function public.market_list_v2 to service_role;
revoke all on function public.market_star_create from public,anon,authenticated; grant execute on function public.market_star_create to service_role;
revoke all on function public.market_star_sale from public,anon,authenticated; grant execute on function public.market_star_sale to service_role;
revoke all on function public.market_star_invoice from public,anon,authenticated; grant execute on function public.market_star_invoice to service_role;
revoke all on function public.market_star_payment from public,anon,authenticated; grant execute on function public.market_star_payment to service_role;
