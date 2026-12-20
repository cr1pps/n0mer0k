-- Daily themed generation uses the same server economy and uniqueness rules.
create function public.daily_theme_definition(p_day date)
returns jsonb language sql immutable security invoker set search_path='' as $$
 select (case mod(mod(p_day-date '2026-12-20',16)+16,16)
 when 0 then jsonb_build_object('kind','motorcycle','pattern','','title','Мотодень')
 when 1 then jsonb_build_object('kind','trailer','pattern','','title','Только прицепы')
 when 2 then jsonb_build_object('kind','civilian','pattern','mirror','title','Зеркальные номера')
 when 3 then jsonb_build_object('kind','taxi','pattern','','title','Таксопарк')
 when 4 then jsonb_build_object('kind','civilian','pattern','triple','title','Три одинаковые цифры')
 when 5 then jsonb_build_object('kind','police','pattern','','title','Патруль')
 when 6 then jsonb_build_object('kind','civilian','pattern','letters','title','Буквенные зеркала')
 when 7 then jsonb_build_object('kind','military','pattern','','title','Военные номера')
 when 8 then jsonb_build_object('kind','civilian','pattern','sequence','title','Цифры по порядку')
 when 9 then jsonb_build_object('kind','soviet','pattern','','title','Ретро')
 when 10 then jsonb_build_object('kind','diplomatic','pattern','','title','Дипломатические')
 when 11 then jsonb_build_object('kind','tractor','pattern','','title','Тракторы')
 when 12 then jsonb_build_object('kind','transit','pattern','','title','Транзит')
 when 13 then jsonb_build_object('kind','scooter','pattern','','title','Самокаты')
 when 14 then jsonb_build_object('kind','courier','pattern','','title','Курьеры')
 else jsonb_build_object('kind','civilian','pattern','pairs','title','Парные серии') end)||jsonb_build_object('day',p_day)
$$;
create function public.daily_theme_state()
returns jsonb language sql stable security invoker set search_path='' as $$
 select public.daily_theme_definition((now() at time zone 'UTC')::date)
$$;
create function public.generate_daily_theme(p_player_id bigint,p_count integer,p_min_rarity text,p_region text,p_regions text[],p_day date)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare t jsonb; result jsonb;
begin
 if p_day is distinct from (now() at time zone 'UTC')::date then raise exception 'Тема дня изменилась. Обнови игру.'; end if;
 t:=public.daily_theme_definition(p_day);
 perform set_config('n0merok.daily_pattern',t->>'pattern',true);
 result:=public.generate_player_plates(p_player_id,p_count,p_min_rarity,t->>'kind',p_region,p_regions);
 perform set_config('n0merok.daily_pattern','',true);
 return result;
end; $$;
-- Referral commission is a percentage of actual server-charged roll costs.
drop trigger social_referral_progress on public.players;
create function public.credit_referral(p_player_id bigint,p_spent bigint)
returns void language sql security invoker set search_path='' as $$
 update public.social_profiles set referral_balance=referral_balance+floor(greatest(p_spent,0)::numeric*.01)::bigint where player_id=(select referrer_id from public.social_profiles where player_id=p_player_id)
$$;
revoke all on function public.daily_theme_definition(date),public.daily_theme_state(),public.generate_daily_theme(bigint,integer,text,text,text[],date),public.credit_referral(bigint,bigint) from public,anon,authenticated;
grant execute on function public.daily_theme_definition(date),public.daily_theme_state(),public.generate_daily_theme(bigint,integer,text,text,text[],date),public.credit_referral(bigint,bigint) to service_role;
do $patch$
declare src text;
begin
 select pg_get_functiondef('public.plate_combo_score(text,text)'::regprocedure) into strict src;
 if strpos(src,'return score;')=0 then raise exception 'Unexpected combo score'; end if;
 execute replace(src,'return score;',$rules$  if l ~ '^(АВТ|АВК|АВР|ВЕК|ВЕР|ВЕТ|ЕКР|ЕВК|КАР|КАТ|КЕР|КРТ)$' then score:=score*1.55; end if; -- Клубная серия
  if l ~ '^(МАК|МАТ|МЕК|МЕР|МТК|МТР|МХР|РАТ|РЕТ|РКТ|РМК|РТР)$' then score:=score*1.7; end if; -- Спортивная серия
  if l ~ '^(СВР|СВТ|СЕК|СЕТ|СКТ|СТА|СТК|СТР|ТВР|ТЕК|ТЕР|ТРК)$' then score:=score*1.5; end if; -- Городская серия
  if l ~ '^(АХР|ВХР|ЕХР|КХР|МХК|НХР|ОХР|РХК|СХР|ТХР|УХР|ХРТ)$' then score:=score*2; end if; -- Эксклюзивная игровая серия
  if d ~ '^(101|202|303|404|505|606|707|808|909)$' then score:=score*1.45; end if; -- Чёткий рисунок
  if d ~ '^(112|223|334|445|556|667|778|889|990|221|332|443|554|665|776|887|998|009)$' then score:=score*1.5; end if; -- Двойной шаг
  if d ~ '^(011|022|033|044|055|066|077|088|099|110|220|330|440|550|660|770|880|990)$' then score:=score*1.6; end if; -- Код коллекционера
  if d ~ '^(013|014|017|021|025|027|031|042|047|052|069|071|073|081|091)$' then score:=score*1.45; end if; -- Любимое число
  return score;$rules$);
 select pg_get_functiondef('public.generate_player_plates(bigint,integer,text,text,text,text[])'::regprocedure) into strict src;
 if strpos(src,'digits := d1::text || d2::text || d3::text;')=0 or strpos(src,'best_reward bigint;')=0 or strpos(src,'select count(*) into garage_count')=0 then raise exception 'Unexpected generator'; end if;
 src:=replace(src,'best_reward bigint;','extra_series text;'||chr(10)||'  extra_digits text;'||chr(10)||'  theme_pattern text:=coalesce(current_setting(''n0merok.daily_pattern'',true),'''');'||chr(10)||'  best_reward bigint;');
 src:=replace(src,'digits := d1::text || d2::text || d3::text;',$patterns$
    -- More varied fictional gaming series and numeric layouts; the full letter pool remains available.
    if p_plate_kind='civilian' and random()<.18 then
      case floor(random()*5)::integer
      when 0 then
        extra_series := (array['АВТ','АВК','АВР','ВЕК','ВЕР','ВЕТ','ЕКР','ЕВК','КАР','КАТ','КЕР','КРТ','МАК','МАТ','МЕК','МЕР','МТК','МТР','МХР','РАТ','РЕТ','РКТ','РМК','РТР','СВР','СВТ','СЕК','СЕТ','СКТ','СТА','СТК','СТР','ТВР','ТЕК','ТЕР','ТРК','АХР','ВХР','ЕХР','КХР','МХК','НХР','ОХР','РХК','СХР','ТХР','УХР','ХРТ'])[1+floor(random()*48)::integer];
        a:=substr(extra_series,1,1); b:=substr(extra_series,2,1); c:=substr(extra_series,3,1);
      when 1 then
        extra_digits := (array['101','202','303','404','505','606','707','808','909','112','223','334','445','556','667','778','889','990','221','332','443','554','665','776','887','998','009','011','022','033','044','055','066','077','088','099','110','220','330','440','550','660','770','880','013','014','017','021','025','027','031','042','047','052','069','071','073','081','091'])[1+floor(random()*59)::integer];
        d1:=substr(extra_digits,1,1)::integer; d2:=substr(extra_digits,2,1)::integer; d3:=substr(extra_digits,3,1)::integer;
      when 2 then b:=a; d3:=(d1+2)%10;
      when 3 then c:=a; d2:=(d1+5)%10;
      else d3:=d1; b:=c;
      end case;
    end if;
    if p_plate_kind='civilian' then
      case theme_pattern
      when 'mirror' then d3:=d1;
      when 'triple' then d2:=d1;d3:=d1;
      when 'letters' then c:=a;
      when 'sequence' then d1:=floor(random()*8)::integer;d2:=d1+1;d3:=d1+2;
      when 'pairs' then b:=a;d2:=d1;
      else null;
      end case;
    end if;
    digits := d1::text || d2::text || d3::text;$patterns$);
 src:=replace(src,'select count(*) into garage_count','perform public.credit_referral(p_player_id,total_cost);'||chr(10)||'  select count(*) into garage_count');
 execute src;
 select pg_get_functiondef('public.best_plate_leaderboard(bigint)'::regprocedure) into strict src;
 execute replace(src,'coalesce(nullif(left(trim(p.username),32),''''),''Игрок'') username','(coalesce(nullif(left(trim(p.username),32),''''),''Игрок'')||case when p.prestige_rank>0 then '' 🦅''||p.prestige_rank else '''' end) username');
 select pg_get_functiondef('public.daily_beauty_leaderboard(bigint)'::regprocedure) into strict src;
 execute replace(src,'coalesce(nullif(left(trim(p.username),32),''''),''Игрок'') username','(coalesce(nullif(left(trim(p.username),32),''''),''Игрок'')||case when p.prestige_rank>0 then '' 🦅''||p.prestige_rank else '''' end) username');
end; $patch$;
