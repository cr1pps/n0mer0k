-- Fictional series for all existing kinds. No client-supplied roll or reward.
create function public.plate_series_parts(k text,idx integer) returns text[]
language plpgsql immutable strict set search_path='' as $$
declare pool text;
begin
 if idx not between 0 and 255 then raise exception 'Invalid series index'; end if;
 pool:=case k
  when 'civilian' then (array['НОС СОН ОКО КОТ СОВ НЕО МОТ РОК','ТУР ТРК АВТ МАК ВЕК КАР СТК РУС','АРА ОВО КСК МРМ ВТВ ЕКЕ ТНТ СМС','МСК МОС УРА ТОМ РОС КЕМ ВОР САМ'])[1+idx/64] || ':' || (array['013 026 039 052 065 078 091 104','125 250 325 402 525 650 804 925','113 224 335 446 557 668 779 881','116 154 163 178 196 236 750 797'])[1+idx/64]
  when 'taxi' then (array['АТ АР ВХ ВТ ОТ ТА РС КА','НТ ТН СТ ТС ОН НО РН НР','ЕК ТК СК КС МТ ТМ ТР РТ','АК РК АМ МА ВА ВК КВ КТ'])[1+idx/64] || ':' || (array['015 045 115 145 215 245 315 345','023 046 059 103 218 307 413 524','124 235 346 457 568 679 781 892','012 025 037 048 062 073 086 097'])[1+idx/64]
  when 'police' then (array['А В Е К М Н О Р','М Р О С Т У Х А','В Е К М Н О Р С','А К М Р С Т У Х'])[1+idx/64] || ':' || (array['0102 0112 0203 0212 0304 0412 0512 0612','1203 2304 3405 4506 5607 6708 7809 8901','1102 2203 3304 4405 5506 6607 7708 8809','0131 0242 0353 0464 0575 0686 0797 0818'])[1+idx/64]
  when 'military' then (array['КА КВ ВА АВ КМ МК КР РК','РВ ВР РА АР РМ МР РТ ТР','СВ ВС СА АС СМ МС СК КС','АТ ТА ТК КТ ТМ МТ ВТ ТВ'])[1+idx/64] || ':' || (array['1012 2023 3034 4045 5056 6067 7078 8089','0114 0225 0336 0447 0558 0669 0771 0882','1425 2536 3647 4758 5869 6971 7182 8293','1200 2300 3400 4500 5600 6700 7800 8900'])[1+idx/64]
  when 'diplomatic' then (array['0 1 2 3 4 5 6 7','1 2 3 4 5 6 7 8','2 3 4 5 6 7 8 9','0 1 2 3 5 6 8 9'])[1+idx/64] || ':' || (array['001 002 003 004 005 006 007 008','012 023 034 045 056 067 078 089','102 203 304 405 506 607 708 809','124 235 346 457 568 679 781 892'])[1+idx/64]
  when 'motorcycle' then (array['МТ ТМ МК КМ МС СМ РМ МР','РС СР РТ ТР РК КР КС СК','ВА АВ ВМ МВ ВР РВ ВТ ТВ','КТ ТК ТС СТ СА АС АК КА'])[1+idx/64] || ':' || (array['0125 0250 0390 0600 0750 0850 1000 1300','0201 0402 0804 1206 1609 2012 2414 3218','1060 2070 3080 4090 5010 6020 7030 8040','0151 0262 0373 0484 0595 0616 0727 0838'])[1+idx/64]
  when 'trailer' then (array['ТР РТ ТК КТ ТМ МТ АТ ТА','РА АР ВР РВ РМ МР РС СР','ОА АО ОВ ВО ОМ МО ОК КО','СК КС КР РК ТС СТ КА АК'])[1+idx/64] || ':' || (array['1208 2309 3401 4502 5603 6704 7805 8906','1250 2375 3125 4375 5625 6750 7875 9125','1123 2234 3345 4456 5567 6678 7789 8891','0130 0240 0350 0460 0570 0680 0790 0810'])[1+idx/64]
  when 'transit' then (array['ТР РТ КТ ТК ТМ МТ ТС СТ','АМ МА АК КА АР РА АВ ВА','КР РК КМ МК КВ ВК СК КС','РС СР РМ МР ВР РВ ВТ ТВ'])[1+idx/64] || ':' || (array['014 025 036 047 058 069 071 082','102 203 304 405 506 607 708 809','128 239 341 452 563 674 785 896','118 229 331 442 553 664 775 886'])[1+idx/64]
  when 'scooter' then (array['ЕК КЕ ЕС СЕ ЕТ ТЕ ЕМ МЕ','СК КС СМ МС СВ ВС СТ ТС','КА АК КВ ВК КР РК КТ ТК','АТ ТА АС СА МА АМ МО ОМ'])[1+idx/64] || ':' || (array['015 025 035 045 065 075 085 095','132 243 354 465 576 687 798 819','103 204 305 406 507 608 709 801','012 023 034 046 057 068 079 081'])[1+idx/64]
  when 'courier' then (array['КР РК КТ ТК КВ ВК КС СК','ЕК КЕ ЕМ МЕ ЕР РЕ ЕС СЕ','ТМ МТ ТС СТ ТР РТ ТА АТ','КА АК АВ ВА АС СА АР РА'])[1+idx/64] || ':' || (array['105 206 307 408 509 601 702 803','015 030 045 060 075 090 105 120','113 224 335 446 557 668 779 881','129 231 342 453 564 675 786 897'])[1+idx/64]
  when 'tractor' then (array['МТ ТМ МК КМ МА АМ МС СМ','СХ ХС СТ ТС СА АС СК КС','УА АУ УК КУ УМ МУ УТ ТУ','ХТ ТХ ХА АХ ХК КХ ХМ МХ'])[1+idx/64] || ':' || (array['0082 0122 0320 0520 0820 0920 1221 1523','0104 1504 3004 0105 1505 3105 0106 1506','0108 1508 3108 0109 1509 3009 0110 1510','1024 2048 3072 4096 5120 6144 7168 8192'])[1+idx/64]
  when 'soviet' then (array['МОС МСК КРА КЕМ ТОМ ОМС ВОР РОС','КОС МОР ВОС СТК РАК ОРТ ВЕК СКА','АВТ МТР ВТС САМ МОТ КАР АМО ТУР','СРО СТР СКА ВЕК СОВ МАС КМС СМТ'])[1+idx/64] || ':' || (array['021 024 053 063 069 076 093 130','057 061 063 065 071 075 086 088','210 212 214 220 241 310 412 469','052 056 060 064 068 072 076 080'])[1+idx/64]
  else null end;
 if pool is null then raise exception 'Invalid plate type'; end if;
 return array[split_part(split_part(pool,':',1),' ',1+(idx/8)%8),split_part(split_part(pool,':',2),' ',1+idx%8)];
end $$;
revoke all on function public.plate_series_parts(text,int) from public,anon,authenticated;
grant execute on function public.plate_series_parts(text,int) to service_role;

-- Keep the original rarity draw, daily patterns, scoring and reservation loop.
do $patch$
declare src text; orig text; marker text:='    case p_plate_kind'; body text;
begin
 select prosrc into orig from pg_proc where oid='public.generate_player_plates(bigint,integer,text,text,text,text[])'::regprocedure;
 if md5(orig)<>'6544302ac46380b0529e95a8d02c670b' then raise exception 'Review changed plate generator'; end if;
 src:=pg_get_functiondef('public.generate_player_plates(bigint,integer,text,text,text,text[])'::regprocedure);
 src:=replace(src,'  extra_digits text;','  extra_digits text; themed text[];');
 body:=substring(src from strpos(src,marker) for strpos(substr(src,strpos(src,marker)),'    end case;')+length('    end case;')-1);
 if body not like '%soviet%' or body not like '%diplomatic%' then raise exception 'Missing plate layouts'; end if;
 src:=replace(src,body,$block$    if theme_pattern='' and chosen_rarity in ('common','uncommon','rare','superrare') and random()<0.20 then
      themed:=public.plate_series_parts(p_plate_kind,floor(random()*256)::int);
      a:=substr(themed[1],1,1); b:=substr(themed[1],2,1); c:=substr(themed[1],3,1);
      digits:=themed[2];
$block$ || replace(replace(body,'digits||floor(random()*10)::integer::text','digits'),
  $d$(100+floor(random()*900)::integer)::text||' CD '||floor(random()*10)::integer::text$d$,$d$digits||' CD '||a$d$)
 || E'
    else
'||body||E'
    end if;');
 if strpos(src,'digits||'' CD ''||a')=0 then raise exception 'Diplomatic layout changed'; end if;
 execute src;
end $patch$;
