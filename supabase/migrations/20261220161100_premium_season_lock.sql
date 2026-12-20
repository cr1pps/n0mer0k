-- Coordinate checkout with rollover without granting service_role UPDATE on game_seasons.
do $patch$
declare f regprocedure; src text;
begin
 for f in select unnest(array['public.season_premium_create(bigint,bigint,text)'::regprocedure,'public.season_premium_validate(text,bigint,text,integer,text)'::regprocedure,'public.season_premium_complete(text,bigint,text,integer,text)'::regprocedure,'public.season_premium_claim(bigint,bigint,integer)'::regprocedure]) loop
  select pg_get_functiondef(f) into strict src;
  if strpos(src,' for share;')=0 then raise exception 'Missing season guard %',f; end if;
  src:=replace(src,' perform 1 from public.game_seasons',' perform pg_catalog.pg_advisory_xact_lock_shared(20261220,1610);'||chr(10)||' perform 1 from public.game_seasons');
  execute replace(src,' for share;',';');
 end loop;
 select pg_get_functiondef('public.season_rollover()'::regprocedure) into strict src;
 if strpos(src,'select * into strict s from public.game_seasons')=0 then raise exception 'Unexpected rollover'; end if;
 execute replace(src,'select * into strict s from public.game_seasons','perform pg_catalog.pg_advisory_xact_lock(20261220,1610);'||chr(10)||' select * into strict s from public.game_seasons');
end; $patch$;
