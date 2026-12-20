-- Non-refundable losing bids use game coins only.
do $patch$
declare src text;
begin
 select pg_get_functiondef('public.auction_bid(bigint,uuid,bigint)'::regprocedure) into strict src;
 if strpos(src,'if x.bidder is not null and x.bidder<>p then update public.players set coins=coins+x.bid where id=x.bidder; end if;')=0 then raise exception 'Unexpected bid function'; end if;
 execute replace(src,'if x.bidder is not null and x.bidder<>p then update public.players set coins=coins+x.bid where id=x.bidder; end if;','-- Losing bids are permanently spent.');
end; $patch$;
alter table public.players add column season_tickets integer not null default 0 check(season_tickets>=0);
create table public.season_reward_boxes(
 id uuid primary key default gen_random_uuid(),
 season_id bigint not null references public.game_seasons(id),
 player_id bigint not null references public.players(id) on delete cascade,
 tier integer not null check(tier in(3,5,6)),
 prize jsonb,
 opened_at timestamptz,
 unique(season_id,player_id,tier),
 check((opened_at is null)=(prize is null))
);
create table public.season_ticket_rolls(
 request_id uuid primary key,
 player_id bigint not null references public.players(id) on delete cascade,
 season_id bigint not null references public.game_seasons(id),
 result jsonb not null
);
alter table public.season_reward_boxes enable row level security;
alter table public.season_ticket_rolls enable row level security;
revoke all on public.season_reward_boxes,public.season_ticket_rolls from public,anon,authenticated;
grant select,insert,update on public.season_reward_boxes to service_role;
grant select,insert on public.season_ticket_rolls to service_role;
create function public.season_bonus_rewards(t integer)
returns jsonb language sql immutable security invoker set search_path='' as $$
 select jsonb_build_object('tickets',case t when 1 then 1 when 2 then 2 when 3 then 2 when 4 then 3 when 5 then 4 when 6 then 5 else 0 end,
 'box',case t when 3 then 'silver' when 5 then 'gold' when 6 then 'final' else null end)
$$;
create function public.season_box_info(t integer)
returns jsonb language sql immutable security invoker set search_path='' as $$
 select case t
 when 3 then jsonb_build_object('name','Серебряный ящик','plate_chance',80,'plate_rarity','rare','car_rarity','common')
 when 5 then jsonb_build_object('name','Золотой ящик','plate_chance',65,'plate_rarity','epic','car_rarity','rare')
 when 6 then jsonb_build_object('name','Финальный ящик','plate_chance',50,'plate_rarity','epic','car_rarity','epic')
 end
$$;
-- Credit any already-claimed tiers in this active season once, without re-paying coins.
update public.players p set season_tickets=p.season_tickets+v.tickets from (
 select c.player_id,sum((public.season_bonus_rewards(c.tier)->>'tickets')::int)::int tickets
 from public.season_pass_claims c join public.game_seasons s on s.id=c.season_id and s.closed_at is null group by c.player_id
) v where p.id=v.player_id;
insert into public.season_reward_boxes(season_id,player_id,tier)
select c.season_id,c.player_id,c.tier from public.season_pass_claims c join public.game_seasons s on s.id=c.season_id and s.closed_at is null where c.tier in(3,5,6)
on conflict do nothing;
create or replace function public.season_state(p bigint)
returns jsonb language sql stable security invoker set search_path='' as $$
 with s as (select * from public.game_seasons where closed_at is null), x as (select coalesce((select spins from public.season_progress where season_id=s.id and player_id=p),0) spins from s)
 select jsonb_build_object('id',s.id,'starts_at',s.starts_at,'ends_at',s.ends_at,'spins',x.spins,
 'tickets',coalesce((select season_tickets from public.players where id=p),0),
 'tiers',(select jsonb_agg(jsonb_build_object('tier',t.tier,'target',t.target,'reward',t.reward,'claimed',exists(select 1 from public.season_pass_claims c where c.season_id=s.id and c.player_id=p and c.tier=t.tier))||public.season_bonus_rewards(t.tier) order by t.tier) from public.season_pass_tiers() t),
 'boxes',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'tier',b.tier,'prize',b.prize,'opened',b.opened_at is not null)||public.season_box_info(b.tier) order by b.tier) from public.season_reward_boxes b where b.season_id=s.id and b.player_id=p),'[]'::jsonb),
 'hall',coalesce((select jsonb_agg(to_jsonb(h) order by h.season_id desc,h.place) from (select season_id,place,username,plate,reward,player_id=p mine from public.season_hall order by season_id desc,place limit 60) h),'[]'::jsonb)) from s cross join x
$$;
create or replace function public.season_pass_claim(p bigint,sid bigint,t integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare amount integer; goal integer; b bigint; paid bigint:=0; tickets integer:=0;
begin
 perform 1 from public.players where id=p for update;
 if not found or not exists(select 1 from public.game_seasons where id=sid and closed_at is null and ends_at>now()) then raise exception 'Сезон завершён'; end if;
 select target,reward into strict goal,amount from public.season_pass_tiers() where tier=t;
 if coalesce((select spins from public.season_progress where season_id=sid and player_id=p),0)<goal then raise exception 'Цель не выполнена'; end if;
 insert into public.season_pass_claims(season_id,player_id,tier) values(sid,p,t) on conflict do nothing;
 if found then
  paid:=amount;tickets:=(public.season_bonus_rewards(t)->>'tickets')::int;
  update public.players set coins=coins+paid,season_tickets=season_tickets+tickets where id=p;
  if t in(3,5,6) then insert into public.season_reward_boxes(season_id,player_id,tier) values(sid,p,t); end if;
 end if;
 select coins into b from public.players where id=p;
 return jsonb_build_object('state',public.season_state(p),'coins',b,'paid',paid,'tickets_paid',tickets);
end; $$;
-- Free rolls still use all normal rarity, region, progress and uniqueness rules.
do $patch$
declare src text;
begin
 select pg_get_functiondef('public.generate_player_plates(bigint,integer,text,text,text,text[])'::regprocedure) into strict src;
 if strpos(src,'base_unit_cost := (prices->p_min_rarity->>''cost'')::bigint;')=0 or strpos(src,'collectible:=(best_reward>3000000')=0 then raise exception 'Unexpected generator'; end if;
 src:=replace(src,'base_unit_cost := (prices->p_min_rarity->>''cost'')::bigint;','base_unit_cost := case when current_setting(''n0merok.free_roll'',true)=''yes'' then 0 else (prices->p_min_rarity->>''cost'')::bigint end;');
 src:=replace(src,'collectible:=(best_reward>3000000','collectible:=coalesce(current_setting(''n0merok.keep_prize'',true)=''yes'',false) or (best_reward>3000000');
 execute src;
 select pg_get_functiondef('public.season_rollover()'::regprocedure) into strict src;
 if strpos(src,'set coins=50000,xp=0,level=1,total_plates=0;')=0 then raise exception 'Unexpected rollover'; end if;
 execute replace(src,'set coins=50000,xp=0,level=1,total_plates=0;','set coins=50000,xp=0,level=1,total_plates=0,season_tickets=0;');
end; $patch$;
create function public.generate_ticket_plate(p bigint,rq uuid,k text,r text,regions text[],theme date)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare s bigint; prev public.season_ticket_rolls%rowtype; response jsonb; remaining integer;
begin
 if rq is null then raise exception 'Missing request'; end if;
 perform 1 from public.players where id=p for update;
 if not found then raise exception 'Player not found'; end if;
 select id into strict s from public.game_seasons where closed_at is null and ends_at>now();
 select * into prev from public.season_ticket_rolls where request_id=rq;
 if found then
  if prev.player_id<>p or prev.season_id<>s then raise exception 'Invalid request'; end if;
  return prev.result;
 end if;
 update public.players set season_tickets=season_tickets-1 where id=p and season_tickets>0 returning season_tickets into remaining;
 if not found then raise exception 'Нет тикетов'; end if;
 perform set_config('n0merok.free_roll','yes',true);
 if theme is null then response:=public.generate_player_plates(p,1,'common',k,r,regions);
 else response:=public.generate_daily_theme(p,1,'common',r,regions,theme); end if;
 perform set_config('n0merok.free_roll','',true);
 response:=response||jsonb_build_object('tickets',remaining);
 insert into public.season_ticket_rolls(request_id,player_id,season_id,result) values(rq,p,s,response);
 return response;
end; $$;
create function public.season_box_open(p bigint,bid uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare b public.season_reward_boxes%rowtype; info jsonb; result jsonb; prize_result jsonb; c uuid; coins_now bigint;
begin
 perform 1 from public.players where id=p for update;
 if not found then raise exception 'Player not found'; end if;
 select * into strict b from public.season_reward_boxes where id=bid and player_id=p for update;
 if not exists(select 1 from public.game_seasons s where s.id=b.season_id and s.closed_at is null and s.ends_at>now()) then raise exception 'Сезон завершён'; end if;
 if b.opened_at is not null then
  return jsonb_build_object('state',public.season_state(p),'prize',b.prize,'coins',(select coins from public.players where id=p));
 end if;
 info:=public.season_box_info(b.tier);
 if random()*100 < (info->>'plate_chance')::numeric then
  perform set_config('n0merok.free_roll','yes',true);
  perform set_config('n0merok.keep_prize','yes',true);
  result:=public.generate_player_plates(p,1,info->>'plate_rarity','civilian','*',array['77','99','50','78','23','16','52','66','61','54','74','63','102','116','150','177','197','777','190','799']);
  perform set_config('n0merok.free_roll','',true);
  perform set_config('n0merok.keep_prize','',true);
  prize_result:=jsonb_build_object('kind','plate','item',result->'items'->0);
 else
  insert into public.player_car_containers(player_id,rarity,pool_version) values(p,info->>'car_rarity',3) returning id into c;
  result:=public.open_player_car_container(p,c);
  if not coalesce((result->>'ok')::boolean,false) then raise exception 'Car prize failed'; end if;
  prize_result:=jsonb_build_object('kind','car','car_id',result->>'car_id','rarity',info->>'car_rarity','container_id',c);
 end if;
 update public.season_reward_boxes set opened_at=now(),prize=prize_result where id=bid;
 select coins into coins_now from public.players where id=p;
 return jsonb_build_object('state',public.season_state(p),'prize',prize_result,'coins',coins_now);
end; $$;
revoke all on function public.season_bonus_rewards(integer),public.season_box_info(integer),public.generate_ticket_plate(bigint,uuid,text,text,text[],date),public.season_box_open(bigint,uuid) from public,anon,authenticated;
grant execute on function public.season_bonus_rewards(integer),public.season_box_info(integer),public.generate_ticket_plate(bigint,uuid,text,text,text[],date),public.season_box_open(bigint,uuid) to service_role;
