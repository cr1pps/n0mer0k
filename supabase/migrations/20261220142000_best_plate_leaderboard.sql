-- Rank one currently owned, non-private plate per player by its server value.
create index if not exists garage_leaderboard_best_idx on public.garage(player_id,reward desc,id) where reward>0 and not is_vault and seasonal_event_id is null;
create or replace function public.best_plate_leaderboard(p_player_id bigint)
returns jsonb language sql stable security invoker set search_path='' as $$
 with best as (
  select distinct on (g.player_id) g.player_id,g.plate,g.rarity,g.reward,g.plate_kind,g.id
  from public.garage g
  where g.reward>0 and not coalesce(g.is_vault,false) and g.seasonal_event_id is null
  order by g.player_id,g.reward desc,g.id
 ), ranked as (
  select row_number() over(order by b.reward desc,b.id) as place,
  coalesce(nullif(left(trim(p.username),32),''),'Игрок') as username,
  b.plate,b.rarity,b.reward,b.plate_kind,b.player_id=p_player_id as mine
  from best b join public.players p on p.id=b.player_id
 )
 select jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(r) order by place) from ranked r where place<=10),'[]'::jsonb),'my_place',(select place from ranked where mine))
$$;
revoke all on function public.best_plate_leaderboard(bigint) from public,anon,authenticated;
grant execute on function public.best_plate_leaderboard(bigint) to service_role;
