-- Ticket rolls are exactly common rarity, not a minimum rarity. Paid rolls and pass boxes are unchanged.
do $patch$
declare src text;
begin
 select pg_get_functiondef('public.generate_player_plates(bigint,integer,text,text,text,text[])'::regprocedure) into strict src;
 if strpos(src,'rarity_index := array_position(rarity_names, chosen_rarity);')=0 then raise exception 'Unexpected generator'; end if;
 src:=replace(src,'    rarity_index := array_position(rarity_names, chosen_rarity);','    if current_setting(''n0merok.ticket_common_only'',true)=''yes'' then chosen_rarity:=''common''; end if;'||chr(10)||'    rarity_index := array_position(rarity_names, chosen_rarity);');
 execute src;
 select pg_get_functiondef('public.generate_ticket_plate(bigint,uuid,text,text,text[],date)'::regprocedure) into strict src;
 if strpos(src,'perform set_config(''n0merok.free_roll'',''yes'',true);')=0 then raise exception 'Unexpected ticket function'; end if;
 src:=replace(src,'perform set_config(''n0merok.free_roll'',''yes'',true);','perform set_config(''n0merok.free_roll'',''yes'',true);'||chr(10)||' perform set_config(''n0merok.ticket_common_only'',''yes'',true);');
 src:=replace(src,'perform set_config(''n0merok.free_roll'','''',true);','perform set_config(''n0merok.free_roll'','''',true);'||chr(10)||' perform set_config(''n0merok.ticket_common_only'','''',true);');
 execute src;
end; $patch$;
