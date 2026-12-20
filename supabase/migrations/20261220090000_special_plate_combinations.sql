-- Per-format scores; civilian rule and existing collectible reservations unchanged.
create function public.plate_combo_score(body text, region text, kind text)
returns numeric language plpgsql immutable security invoker set search_path='' as $fn$
declare
 all_digits text:=regexp_replace(upper(body),'[^0-9]','','g');
 d text:=all_digits;
 l text:=regexp_replace(upper(body),'[^АВЕКМНОРСТУХ]','','g');
 rank_code text:='';
 score numeric:=1;
begin
 if kind='civilian' then return public.plate_combo_score(body,region); end if;
 if length(all_digits)<>(case when kind in ('police','military','motorcycle','trailer','tractor','diplomatic') then 4 else 3 end) then return 1; end if;
 if kind='transit' then l:=substr(l,2); end if;
 if kind='diplomatic' then d:=left(all_digits,3); rank_code:=substr(all_digits,4); end if;
 case kind
 when 'taxi' then
  if d ~ '^([0-9])\1\1$' then score:=score*4; end if; -- Тройка такси
  if d ~ '^([0-9])([0-9])\1$' then score:=score*2; end if; -- Зеркальный маршрут
  if d ~ '^(001|007|010|100|200|300|400|500|600|700|800|900)$' then score:=score*2.4; end if; -- Номер таксопарка
  if l ~ '^(.)\1$' then score:=score*2; end if; -- Парная серия такси
  if l ~ '^(ТТ|ТХ|ХТ)$' then score:=score*2.5; end if; -- Фирменная серия такси
  if d ~ '^(123|234|345|456|567|678|789|987|876|765|654|543|432|321)$' then score:=score*3; end if; -- Маршрут по порядку
 when 'police' then
  if d ~ '^([0-9])\1\1\1$' then score:=score*5; end if; -- Четыре одинаковые цифры
  if d ~ '^([0-9])([0-9])\2\1$' then score:=score*3; end if; -- Зеркальный патруль
  if d ~ '^([0-9])([0-9])\1\2$' then score:=score*2.4; end if; -- Парный экипаж
  if d ~ '^(0001|0002|0007|0101|1000|2000|3000|5000|7000|9000)$' then score:=score*3; end if; -- Номер спецэкипажа
  if l ~ '^(М|Р|О)$' then score:=score*1.5; end if; -- Служебная игровая серия
  if d ~ '^(1234|2345|3456|4567|5678|6789|9876|8765|7654|6543|5432|4321)$' then score:=score*3.5; end if; -- Патрульная лестница
 when 'military' then
  if d ~ '^([0-9])\1\1\1$' then score:=score*5; end if; -- Четыре одинаковые цифры
  if d ~ '^([0-9])\1([0-9])\2$' then score:=score*2.5; end if; -- Двойной строй
  if d ~ '^(0001|0007|1945|2000|2027|5000|7000|9000)$' then score:=score*3; end if; -- Памятный номер
  if l ~ '^(.)\1$' then score:=score*2; end if; -- Парная военная серия
  if l ~ '^(ВВ|ВК|КМ|МР)$' then score:=score*2.2; end if; -- Игровая военная серия
  if d ~ '^([0-9])([0-9])\2\1$' then score:=score*2.8; end if; -- Зеркальный строй
 when 'diplomatic' then
  if d ~ '^([0-9])\1\1$' then score:=score*4; end if; -- Тройной код представительства
  if d ~ '^([0-9])([0-9])\1$' then score:=score*2; end if; -- Зеркальный код представительства
  if d ~ '^(100|200|300|400|500|600|700|800|900)$' then score:=score*2.5; end if; -- Круглый код
  if d ~ '^(123|234|345|456|567|678|789)$' then score:=score*3; end if; -- Код по порядку
  if rank_code ~ '^0$' then score:=score*2; end if; -- Нулевой индекс CD
  if rank_code ~ '^1$' then score:=score*1.7; end if; -- Первый индекс CD
  if all_digits ~ '^([0-9])\1\1\1$' then score:=score*4; end if; -- Совпадение кода и индекса
 when 'motorcycle' then
  if d ~ '^([0-9])\1\1\1$' then score:=score*5; end if; -- Мото-четвёрка
  if d ~ '^([0-9])([0-9])\1\2$' then score:=score*2.5; end if; -- Мото-ритм
  if d ~ '^(0001|0007|0100|1000|2000|3000|7000|9000)$' then score:=score*3; end if; -- Коллекционный мотономер
  if l ~ '^(.)\1$' then score:=score*2; end if; -- Парная мотосерия
  if l ~ '^(ММ|МТ|ТМ)$' then score:=score*2.2; end if; -- Мото-серия
  if d ~ '^(1234|2345|3456|4567|5678|6789|9876|8765|7654|6543|5432|4321)$' then score:=score*3.5; end if; -- Мото-лестница
 when 'trailer' then
  if d ~ '^([0-9])\1\1\1$' then score:=score*5; end if; -- Четвёрка прицепа
  if d ~ '^([0-9])\1([0-9])\2$' then score:=score*2.5; end if; -- Двойная сцепка
  if d ~ '^([0-9])([0-9])\2\1$' then score:=score*2.8; end if; -- Зеркальная сцепка
  if l ~ '^(.)\1$' then score:=score*2; end if; -- Парная серия прицепа
  if l ~ '^(РР|ТР|РТ)$' then score:=score*2.2; end if; -- Трейлерная серия
  if d ~ '^(0001|0100|1000|2000|3000|4000|5000|6000|7000|8000|9000)$' then score:=score*2.7; end if; -- Круглый грузовой номер
 when 'transit' then
  if d ~ '^([0-9])\1\1$' then score:=score*4; end if; -- Транзитная тройка
  if d ~ '^([0-9])([0-9])\1$' then score:=score*2.2; end if; -- Зеркальный транзит
  if d ~ '^(001|007|010|100|200|300|500|700|900)$' then score:=score*2.5; end if; -- Особый транзитный номер
  if l ~ '^(.)\1$' then score:=score*2; end if; -- Парная транзитная серия
  if l ~ '^(ТТ|ТХ|ХТ)$' then score:=score*2.7; end if; -- Тройная транзитная серия
  if d ~ '^(123|234|345|456|567|678|789|987|876|765|654|543|432|321)$' then score:=score*3; end if; -- Транзит по порядку
 when 'scooter' then
  if d ~ '^([0-9])\1\1$' then score:=score*4; end if; -- Тройка самоката
  if d ~ '^([0-9])([0-9])\1$' then score:=score*2; end if; -- Зеркальный самокат
  if d ~ '^(001|007|010|100|200|500|700|900)$' then score:=score*2.5; end if; -- Номер самокатного парка
  if l ~ '^(.)\1$' then score:=score*2; end if; -- Парная серия самоката
  if l ~ '^(СС|СК|КС)$' then score:=score*2.2; end if; -- Самокатная серия
  if d ~ '^(123|234|345|456|567|678|789)$' then score:=score*3; end if; -- Скоростная лестница
 when 'courier' then
  if d ~ '^([0-9])\1\1$' then score:=score*4; end if; -- Курьерская тройка
  if d ~ '^([0-9])([0-9])\1$' then score:=score*2; end if; -- Зеркальная доставка
  if d ~ '^(001|007|010|100|300|500|700|900)$' then score:=score*2.5; end if; -- Экспресс-номер
  if l ~ '^(.)\1$' then score:=score*2; end if; -- Парная курьерская серия
  if l ~ '^(КК|ЕК|КЕ)$' then score:=score*2.2; end if; -- Курьерская серия
  if d ~ '^(123|234|345|456|567|678|789|987|876|765|654|543|432|321)$' then score:=score*3; end if; -- Доставка по порядку
 when 'tractor' then
  if d ~ '^([0-9])\1\1\1$' then score:=score*5; end if; -- Тракторная четвёрка
  if d ~ '^([0-9])\1([0-9])\2$' then score:=score*2.5; end if; -- Две борозды
  if d ~ '^([0-9])([0-9])\2\1$' then score:=score*2.8; end if; -- Зеркальная колея
  if l ~ '^(.)\1$' then score:=score*2; end if; -- Парная тракторная серия
  if l ~ '^(ТТ|МТ|ТК)$' then score:=score*2.2; end if; -- Тракторная серия
  if d ~ '^(0001|0100|1000|2000|3000|5000|7000|9000)$' then score:=score*2.7; end if; -- Круглый номер техники
 when 'soviet' then
  if d ~ '^([0-9])\1\1$' then score:=score*4; end if; -- Советская тройка
  if d ~ '^(001|007|010|017|050|070|100|200|300|500|700|900)$' then score:=score*3; end if; -- Историческая комбинация
  if l ~ '^(.)\1\1$' then score:=score*4; end if; -- Тройная ретро-серия
  if l ~ '^(.)[АВЕКМНОРСТУХ]\1$' then score:=score*2.2; end if; -- Зеркальная ретро-серия
  if l ~ '^(ССС|МММ|ВЕК|МОС|МСК|ВВВ|ААА)$' then score:=score*3; end if; -- Коллекционная ретро-серия
  if d ~ '^(123|234|345|456|567|678|789|987|876|765|654|543|432|321)$' then score:=score*3; end if; -- Ретро-лестница
 else return 1;
 end case;
 return score;
end; $fn$;
revoke all on function public.plate_combo_score(text,text,text) from public,anon,authenticated;
grant execute on function public.plate_combo_score(text,text,text) to service_role;
-- Modify exactly the two score call sites in the currently installed generator.
do $patch$
declare src text; next_src text;
begin
 select pg_get_functiondef(p.oid) into strict src from pg_catalog.pg_proc p
 where p.pronamespace='public'::regnamespace and p.proname='generate_player_plates'
 and p.oid::regprocedure::text like '%(bigint,integer,text,text,text,text[])';
 if strpos(src,'public.issued_collectibles')=0 then raise exception 'Unexpected generator: missing unique reservations'; end if;
 if strpos(src,'public.plate_combo_score(plate_text,'''')')=0 or strpos(src,'public.plate_combo_score(left(plate_text,-1-length(chosen_region)),chosen_region)')=0 then raise exception 'Unexpected score calls'; end if;
 next_src:=replace(replace(src,'public.plate_combo_score(plate_text,'''')','public.plate_combo_score(plate_text,'''',p_plate_kind)'),'public.plate_combo_score(left(plate_text,-1-length(chosen_region)),chosen_region)','public.plate_combo_score(left(plate_text,-1-length(chosen_region)),chosen_region,p_plate_kind)');
 execute next_src;
end; $patch$;
