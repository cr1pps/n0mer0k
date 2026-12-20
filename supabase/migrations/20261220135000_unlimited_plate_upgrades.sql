-- Allow unlimited attempts on different plate instances. Keep instance uniqueness and request idempotency.
alter table public.plate_upgrade_attempts drop constraint plate_upgrade_attempts_player_id_attempt_day_key;
create index plate_upgrade_attempts_player_recent_idx on public.plate_upgrade_attempts(player_id,created_at desc,request_id);
do $patch$
declare src text; old_guard text:='if exists(select 1 from public.plate_upgrade_attempts where player_id=p_player_id and attempt_day=(now() at time zone ''UTC'')::date) then raise exception ''Daily upgrade already used''; end if;';
begin
 select pg_get_functiondef('public.try_plate_upgrade(bigint,bigint,integer,uuid)'::regprocedure) into strict src;
 if strpos(src,old_guard)=0 then raise exception 'Unexpected upgrade definition'; end if;
 execute replace(src,old_guard,'');
 select pg_get_functiondef('public.plate_upgrade_state(bigint)'::regprocedure) into strict src;
 if strpos(src,'''available'',not exists(select 1 from public.plate_upgrade_attempts where player_id=p_player_id and attempt_day=(now() at time zone ''UTC'')::date)')=0 then raise exception 'Unexpected state definition'; end if;
 src:=replace(src,'''available'',not exists(select 1 from public.plate_upgrade_attempts where player_id=p_player_id and attempt_day=(now() at time zone ''UTC'')::date)','''available'',true');
 src:=replace(src,'''next_reset'',((now() at time zone ''UTC'')::date+1)::timestamp at time zone ''UTC''','''next_reset'',null');
 src:=replace(src,'where a.player_id=p_player_id and a.attempt_day=(now() at time zone ''UTC'')::date)','where a.player_id=p_player_id order by a.created_at desc,a.request_id desc limit 1)');
 execute src;
end; $patch$;
