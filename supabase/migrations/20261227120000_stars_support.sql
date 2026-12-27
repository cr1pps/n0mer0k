-- Fallback inbox when no direct support contact is configured.
create table public.star_support_requests(
 id uuid primary key default gen_random_uuid(),
 telegram_id bigint not null,
 update_id bigint not null unique,
 issue text not null check(length(issue) between 1 and 600),
 created_at timestamptz not null default now(),
 resolved_at timestamptz
);
alter table public.star_support_requests enable row level security;
revoke all on public.star_support_requests from public,anon,authenticated;
grant select,insert,update on public.star_support_requests to service_role;
