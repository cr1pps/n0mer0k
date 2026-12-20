do $test$
declare v record; got numeric;
begin
 for v in select * from (values
('taxi','ТТ 777','77',40),
('police','М 7777','77',54),
('military','1945 ВВ','77',13.200000000000001),
('diplomatic','777 CD 7','77',32),
('motorcycle','1234 ММ','77',15.400000000000002),
('trailer','РР 1122','77',11),
('transit','Т 777 ТТ','77',47.52000000000001),
('scooter','🛴 • 777СС','',35.2),
('courier','🎒 • 777КК','',35.2),
('tractor','1122 ТТ','77',11),
('soviet','С 777 СС','77',105.60000000000001)) t(kind,body,region,expected) loop
  got:=public.plate_combo_score(v.body,v.region,v.kind);
  if abs(got-v.expected)>0.00001 then raise exception 'Score mismatch for %: % vs %',v.kind,got,v.expected; end if;
 end loop;
 if public.plate_combo_score('А777АА','77','civilian')<>public.plate_combo_score('А777АА','77') then raise exception 'Civilian score changed'; end if;
 if public.plate_combo_score('777 CD 7','77','diplomatic')<=1 then raise exception 'Diplomatic code score missing'; end if;
end; $test$;
