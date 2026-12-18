-- Keep every player's economy and progression private.
-- The app accesses these tables only through the Telegram-verified Edge Function
-- using the Supabase service role; anon/authenticated clients receive no table access.
alter table public.players enable row level security;
alter table public.garage enable row level security;

revoke all on table public.players from public, anon, authenticated;
revoke all on table public.garage from public, anon, authenticated;

grant all on table public.players to service_role;
grant all on table public.garage to service_role;

-- Remove common broad-read policies if they were created during setup.
drop policy if exists "Players are publicly readable" on public.players;
drop policy if exists "Players can be read by everyone" on public.players;
drop policy if exists "Public players read" on public.players;
drop policy if exists "Garage is publicly readable" on public.garage;
drop policy if exists "Garage can be read by everyone" on public.garage;
drop policy if exists "Public garage read" on public.garage;
