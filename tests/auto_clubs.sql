begin;
set local role service_role;
do $$
declare
 a bigint:=-90107001; b bigint:=a-1; c bigint:=a-2; x jsonb; tag text; old_tag text; req jsonb; d text;
begin
 insert into public.players(id,telegram_id,coins) overriding system value select a-i,a-i,0 from generate_series(0,20) i;
 update public.players set total_plates=total_plates+99 where id=a;
 x:=public.auto_club_service(a,'create','{"name":"Test Club 8920","listed":true}')->'club';
 tag:=x->>'code';d:=x->>'day';
 if x->>'mine' is distinct from '0' or x->>'leader' is distinct from 'true' then raise exception 'bad initial state %',x; end if;
 req:=jsonb_build_object('code',tag,'day',d,'tier',1);
 if not(public.auto_club_service(b,'state','{"query":"Club 8920"}')->'teams' @> jsonb_build_array(jsonb_build_object('code',tag))) then raise exception 'not listed';end if;
 perform public.auto_club_service(b,'join',req);
 begin perform public.auto_club_service(b,'create','{"name":"Other Club"}');raise exception 'double membership' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform public.auto_club_service(b,'privacy',req);raise exception 'unauthorized' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 old_tag:=tag;
 x:=public.auto_club_service(a,'privacy',req)->'club';tag:=x->>'code';
 if tag=old_tag or x->>'listed'<>'false' then raise exception 'privacy';end if;
 begin perform public.auto_club_service(c,'join',req);raise exception 'stale code' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 req:=req||jsonb_build_object('code',tag);
 update public.players set total_plates=total_plates+250 where id=a;
 update public.players set xp=xp+300 where id=a;
 begin perform public.auto_club_service(b,'claim',req);raise exception 'no contribution' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 begin perform public.auto_club_service(a,'claim',req||'{"tier":2}');raise exception 'not a team' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 update public.players set total_plates=total_plates+20 where id=b;
 perform public.auto_club_service(c,'join',req);
 update public.players set total_plates=total_plates+230 where id=c;
 begin perform public.auto_club_service(a,'claim',req||'{"day":"2001-01-01"}');raise exception 'stale day' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 for i in 1..3 loop x:=public.auto_club_service(a,'claim',req||jsonb_build_object('tier',i));end loop;
 if x->>'coins' is distinct from '85000' or x->'club'->>'level' is distinct from '2' or x->'club'->>'today'<>'500' then raise exception 'wrong payout %',x;end if;
 begin perform public.auto_club_service(a,'claim',req);raise exception 'duplicate' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 for i in 3..19 loop perform public.auto_club_service(a-i,'join',req);end loop;
 begin perform public.auto_club_service(a-20,'join',req);raise exception 'capacity' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 perform public.auto_club_service(a,'leave',req);
 if public.auto_club_service(b,'state','{}')->'club'->>'leader' is distinct from 'true' then raise exception 'succession';end if;
 x:=public.auto_club_service(a,'create','{"name":"Other Club 8920"}')->'club';
 req:=req||jsonb_build_object('code',x->>'code');
 update public.players set total_plates=total_plates+31 where id=a;
 begin perform public.auto_club_service(a,'claim',req);raise exception 'club hopping' using errcode='22000';exception when sqlstate 'P0001' then null;end;
 perform public.auto_club_service(a,'leave',req);
 begin perform public.auto_club_service(a,'join',req);raise exception 'archived' using errcode='22000';exception when sqlstate 'P0001' then null;end;
end $$;
rollback;
begin;
set local role service_role;
do $$
declare p bigint:=-90107202; v jsonb;
begin
 insert into public.players(id,telegram_id,coins) overriding system value values(p,p,10000000);
 perform public.auto_club_service(p,'create','{"name":"SpinClub QA 8920"}');
 perform public.generate_player_plates(p,5,'common','civilian','77',array['77']);
 v:=public.auto_club_service(p,'state','{}');
 if v->'club'->>'mine' is distinct from '5' then raise exception 'generation did not count %',v;end if;
end $$;
rollback;
