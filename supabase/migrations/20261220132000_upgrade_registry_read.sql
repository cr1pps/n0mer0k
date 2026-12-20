-- Allow only the trusted API role to read the issued plate registry.
grant select on public.issued_collectibles to service_role;
