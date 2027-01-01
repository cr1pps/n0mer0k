set local lock_timeout='4s';
create table public.collector_profiles(
 player_id bigint primary key references public.players(id) on delete cascade,
 car text, pins bigint[] not null default '{}', title text not null default 'start',
 visible boolean not null default false,
 check(cardinality(pins)<=3)
);
alter table public.collector_profiles enable row level security;
revoke all on public.collector_profiles from public,anon,authenticated;
grant select,insert,update on public.collector_profiles to service_role;

-- No player-supplied name or price is persisted. Always resolve against current ownership.
create function public.collector_profile_data(p bigint, own boolean)
returns jsonb language plpgsql stable set search_path='' as $$
declare
 cfg public.collector_profiles%rowtype; items jsonb; models jsonb; unlocked jsonb; featured jsonb;
 plate_sum numeric; car_sum numeric; found bigint; lev int; xp_total bigint;
 favorite text; badge text; n int; vault_count int; result jsonb;
begin
 select * into cfg from public.collector_profiles where player_id=p;
 if not own and not coalesce(cfg.visible,false) then return null; end if;
 select level,xp,total_plates into lev,xp_total,found from public.players where id=p;
 select coalesce(jsonb_agg(jsonb_build_object('id',g.id,'plate',g.plate,'kind',g.plate_kind,
 'reward',g.reward,'rarity',g.rarity) order by g.reward desc nulls last,g.id)
 filter(where not coalesce(g.is_vault,false) and g.seasonal_event_id is null),'[]'::jsonb),
 coalesce(sum(greatest(g.reward,0)) filter(where g.seasonal_event_id is null),0),
 count(*) filter(where g.is_vault)
 into items,plate_sum,vault_count from public.garage g where g.player_id=p;
 select coalesce(jsonb_agg(jsonb_build_object('model',m.car_id,'count',m.qty)
 order by m.worth desc,m.car_id),'[]'::jsonb),coalesce(sum(m.worth),0),coalesce(sum(m.qty),0)
 into models,car_sum,n from (
   select c.car_id,count(*) qty,sum(coalesce(v.coins,0)) worth from public.player_car_containers c
   left join public.car_container_prices v on v.rarity=c.rarity
   where c.player_id=p and c.opened_at is not null and c.upgrade_consumed_at is null and c.car_id is not null group by c.car_id
 ) m;
 select coalesce(jsonb_agg(jsonb_build_object('id',t.key,'label',t.label,'rule',t.rule,'ok',coalesce(t.ok,false)) order by t.pos),'[]'::jsonb)
 into unlocked from (values
 (1,'start','На старте','Доступен всем',true),
 (2,'hunter','Охотник за номерами','100 открытий',found>=100),
 (3,'fleet','Автомагнат','5 разных моделей',jsonb_array_length(models)>=5),
 (4,'collector','Хранитель коллекции','10 несобытийных номеров вне сейфа',jsonb_array_length(items)>=10),
 (5,'lucky','Счастливые семёрки','Номер с 777 вне сейфа',exists(select from jsonb_array_elements(items) j where split_part(j->>'plate',' ',1) like '%777%')),
 (6,'legend','Легенда гаража','Уровень 50',lev>=50)
 ) t(pos,key,label,rule,ok);
 select j->>'id' into badge from jsonb_array_elements(unlocked) j where j->>'id'=cfg.title and (j->>'ok')::boolean;
 select j->>'model' into favorite from jsonb_array_elements(models) j where j->>'model'=cfg.car;
 select coalesce(jsonb_agg(case when own then j else jsonb_build_object('plate',j->>'plate','kind',j->>'kind') end order by a.ord),'[]'::jsonb)
 into featured from unnest(cfg.pins) with ordinality a(id,ord)
 join jsonb_array_elements(items) j on (j->>'id')::bigint=a.id;
 result:=jsonb_build_object('title',coalesce(badge,'start'),'label',coalesce((select j->>'label' from jsonb_array_elements(unlocked) j where j->>'id'=badge),'На старте'),
   'car',favorite,'featured',featured);
 if own then
   return result||jsonb_build_object('visible',coalesce(cfg.visible,false),'plates',items,'cars',models,
    'titles',unlocked,'plateSum',plate_sum,'carSum',car_sum,'vaultCount',vault_count,
    'carsOwned',n,'opened',coalesce(found,0),'xp',xp_total);
 end if;
 return result;
end $$;
revoke all on function public.collector_profile_data(bigint,boolean) from public,anon,authenticated;
grant execute on function public.collector_profile_data(bigint,boolean) to service_role;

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
              AND c.upgrade_consumed_at IS NULL AND c.opened_at IS NOT NULL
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

    RETURN v_result || jsonb_build_object('showcase',public.collector_profile_data(v_target_id,p_listing_id IS NULL));
END;
$function$
;

create function public.save_collector_profile(p bigint,model text,selected bigint[],badge text,show_public boolean)
returns jsonb language plpgsql set search_path='' as $$
declare snapshot jsonb;
begin
 perform id from public.players where id=p for update;
 if not found then raise exception 'Профиль не найден';end if;
 if show_public is null or selected is null or cardinality(selected)>3 or
 (select count(distinct x) from unnest(selected) x)<>cardinality(selected) then raise exception 'Выбери до трёх разных номеров';end if;
 perform id from public.garage where player_id=p and id=any(selected) order by id for update;
 snapshot:=public.collector_profile_data(p,true);
 if model is not null and not exists(select from jsonb_array_elements(snapshot->'cars') j where j->>'model'=model)
 then raise exception 'Машина больше не в коллекции';end if;
 if not exists(select from jsonb_array_elements(snapshot->'titles') j where j->>'id'=badge and (j->>'ok')::boolean)
 then raise exception 'Титул пока недоступен';end if;
 if (select count(*) from jsonb_array_elements(snapshot->'plates') j where (j->>'id')::bigint=any(selected))<>cardinality(selected)
 then raise exception 'Проверь номера в гараже';end if;
 insert into public.collector_profiles(player_id,car,pins,title,visible) values(p,model,selected,badge,show_public)
 on conflict(player_id) do update set car=excluded.car,pins=excluded.pins,title=excluded.title,visible=excluded.visible;
 return public.market_get_profile(p,null);
end $$;
revoke all on function public.save_collector_profile(bigint,text,bigint[],text,boolean) from public,anon,authenticated;
grant execute on function public.save_collector_profile(bigint,text,bigint[],text,boolean) to service_role;
