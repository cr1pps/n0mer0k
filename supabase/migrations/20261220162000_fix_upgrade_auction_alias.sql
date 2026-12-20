do $patch$
declare src text;
begin
 select pg_get_functiondef('public.try_plate_upgrade(bigint,bigint,integer,uuid)'::regprocedure) into strict src;
 if strpos(src,'public.plate_auctions a where a.plate_id=g.id and a.status=''active''')=0 then raise exception 'Unexpected auction guard'; end if;
 execute replace(src,'public.plate_auctions a where a.plate_id=g.id and a.status=''active''','public.plate_auctions auction_row where auction_row.plate_id=g.id and auction_row.status=''active''');
end; $patch$;
