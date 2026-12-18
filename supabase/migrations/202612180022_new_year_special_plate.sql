-- Add the special New Year 2027 plate С2027НГ 27 to every event collection.
-- Existing event owners receive the new collectible without losing or changing
-- any previously collected plates, coins, or player progress.

insert into public.garage(player_id, plate, rarity, reward, plate_kind, seasonal_event_id)
select e.player_id, 'С2027НГ 27', 'mythic', 0, 'civilian', 'new_year_2027'
from public.player_seasonal_events e
where e.event_id = 'new_year_2027'
  and not exists (
    select 1 from public.garage g
    where g.player_id = e.player_id
      and g.seasonal_event_id = 'new_year_2027'
      and g.plate = 'С2027НГ 27'
  );

create or replace function public.claim_new_year_2027_event(p_player_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted_count integer;
  event_plates jsonb;
begin
  if now() < timestamptz '2026-12-18 00:00:00+00'
     or now() >= timestamptz '2027-01-08 00:00:00+00' then
    raise exception 'Новогоднее событие сейчас недоступно';
  end if;

  perform 1 from public.players where id = p_player_id for update;
  if not found then raise exception 'Player not found'; end if;

  insert into public.player_seasonal_events(player_id, event_id)
  values (p_player_id, 'new_year_2027')
  on conflict (player_id, event_id) do nothing;
  get diagnostics inserted_count = row_count;

  if inserted_count = 1 then
    insert into public.garage(player_id, plate, rarity, reward, plate_kind, seasonal_event_id)
    values
      (p_player_id, 'А202АА 77', 'mythic', 0, 'civilian', 'new_year_2027'),
      (p_player_id, 'М777ММ 77', 'mythic', 0, 'civilian', 'new_year_2027'),
      (p_player_id, 'Х001ХХ 77', 'mythic', 0, 'civilian', 'new_year_2027');
  end if;

  -- Also backfill this plate for players who claimed the collection before this update.
  insert into public.garage(player_id, plate, rarity, reward, plate_kind, seasonal_event_id)
  select p_player_id, 'С2027НГ 27', 'mythic', 0, 'civilian', 'new_year_2027'
  where not exists (
    select 1 from public.garage
    where player_id = p_player_id
      and seasonal_event_id = 'new_year_2027'
      and plate = 'С2027НГ 27'
  );

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'plate', plate, 'rarity', rarity, 'reward', reward,
    'plate_kind', plate_kind, 'created_at', created_at,
    'seasonal_event_id', seasonal_event_id
  ) order by plate), '[]'::jsonb)
  into event_plates
  from public.garage
  where player_id = p_player_id and seasonal_event_id = 'new_year_2027';

  return jsonb_build_object('claimed', inserted_count = 1, 'event_id', 'new_year_2027', 'plates', event_plates);
end;
$$;

revoke all on function public.claim_new_year_2027_event(bigint) from public, anon, authenticated;
grant execute on function public.claim_new_year_2027_event(bigint) to service_role;
