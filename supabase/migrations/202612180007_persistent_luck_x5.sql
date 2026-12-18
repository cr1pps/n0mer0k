-- Persist the one-hour Luck x5 activation per Telegram player.
begin;

alter table public.players
  add column if not exists luck_until timestamptz;

create or replace function public.activate_player_luck(p_player_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_player public.players%rowtype;
  next_until timestamptz;
begin
  select * into current_player
    from public.players
    where id = p_player_id
    for update;
  if not found then raise exception 'Player not found'; end if;

  if current_player.luck_until is not null and current_player.luck_until > now() then
    return jsonb_build_object(
      'activated', false,
      'active', true,
      'luck_until', current_player.luck_until
    );
  end if;

  next_until := now() + interval '1 hour';
  update public.players
    set luck_until = next_until
    where id = p_player_id;

  return jsonb_build_object(
    'activated', true,
    'active', true,
    'luck_until', next_until
  );
end;
$$;

revoke all on function public.activate_player_luck(bigint) from public, anon, authenticated;
grant execute on function public.activate_player_luck(bigint) to service_role;

commit;
