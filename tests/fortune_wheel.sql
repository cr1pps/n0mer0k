begin;
do $test$
declare p bigint:=-928000134; r jsonb; again jsonb; prize jsonb; c bigint:=0; t int:=0; boxes int:=0;
begin
 insert into public.players(id,telegram_id,coins,season_tickets) overriding system value values(p,p,0,0);
 set local role service_role;
 r:=public.fortune_wheel(p,false);
 if r->>'next' is not null or r->>'sector' is not null then raise exception 'not free'; end if;
 for i in 1..40 loop
   r:=public.fortune_wheel(p,true);
   if not (r->>'awarded')::boolean then raise exception 'not awarded'; end if;
   prize:=r->'prizes'->((r->>'sector')::int);
   if prize is null then raise exception 'invalid sector'; end if;
   c:=c+coalesce((prize->>'coins')::int,0);
   t:=t+coalesce((prize->>'tickets')::int,0);
   boxes:=boxes+case when prize ? 'box' then 1 else 0 end;
   update public.fortune_spins set spun_at=now()-interval '23 hours 59 minutes' where player_id=p;
   again:=public.fortune_wheel(p,true);
   if (again->>'awarded')::boolean or again->>'sector'<>r->>'sector' or
      (again->>'coins')::bigint<>c or (again->>'tickets')::int<>t or
      (select count(*) from public.player_car_containers where player_id=p and rarity='common' and opened_at is null)<>boxes
     then raise exception 'duplicate or wrong prize'; end if;
   update public.fortune_spins set spun_at=now()-interval '24 hours' where player_id=p;
 end loop;
end $test$;
rollback;
