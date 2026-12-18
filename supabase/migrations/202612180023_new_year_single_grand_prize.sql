-- Keep only the 31-day grand-prize plate in the New Year event.
-- Remove only the four event-exclusive plates; all unrelated garage items and player progress remain untouched.
delete from public.garage
where seasonal_event_id = 'new_year_2027'
  and plate in ('А202АА 77', 'М777ММ 77', 'Х001ХХ 77', 'С2027НГ 27');

-- Retain the event marker for compatibility, but no longer issue the four-piece plate set.
create or replace function public.claim_new_year_2027_event(p_player_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted_count integer;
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

  return jsonb_build_object(
    'claimed', inserted_count = 1,
    'event_id', 'new_year_2027',
    'plates', '[]'::jsonb
  );
end;
$$;

revoke all on function public.claim_new_year_2027_event(bigint) from public, anon, authenticated;
grant execute on function public.claim_new_year_2027_event(bigint) to service_role;
