do $test$
begin
 if not has_table_privilege('service_role','public.issued_collectibles','select') or has_table_privilege('anon','public.issued_collectibles','select') or has_table_privilege('authenticated','public.issued_collectibles','select') then raise exception 'Wrong registry privileges'; end if;
end; $test$;
set local role service_role;
select public.plate_upgrade_state(0);
reset role;
