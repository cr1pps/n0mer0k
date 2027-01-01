create table public.lottery_rounds(
 draw_at timestamptz primary key,
 prize int not null default 150000 check(prize>0),
 entries int not null default 0,
 winning_ticket int check(winning_ticket between 1 and entries),
 settled_at timestamptz
);
create table public.lottery_entries(
 draw_at timestamptz references public.lottery_rounds,
 player_id bigint not null,
 ticket int not null check(ticket>0),
 primary key(draw_at,player_id), unique(draw_at,ticket)
);
alter table public.lottery_rounds enable row level security;
alter table public.lottery_entries enable row level security;
revoke all on public.lottery_rounds,public.lottery_entries from public,anon,authenticated;
create function public.lottery_settle() returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r public.lottery_rounds; win int;
begin
 for r in select * from public.lottery_rounds where draw_at<=clock_timestamp() and settled_at is null order by draw_at for update loop
  select e.ticket into win from public.lottery_entries e join public.players p on p.id=e.player_id
  where e.draw_at=r.draw_at order by gen_random_uuid() limit 1;
  if win is not null then
   update public.players p set coins=p.coins+r.prize from public.lottery_entries e
    where e.draw_at=r.draw_at and e.ticket=win and p.id=e.player_id;
   if not found then raise exception 'winner missing'; end if;
  end if;
  update public.lottery_rounds set winning_ticket=win,settled_at=clock_timestamp() where draw_at=r.draw_at;
 end loop;
end $$;
revoke all on function public.lottery_settle() from public,anon,authenticated;
create function public.lottery_daily(actor bigint, enter_draw boolean, expected timestamptz)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare pid bigint; deadline timestamptz; mine int; n int:=0; prize_value int:=150000; recent jsonb;
begin
 select id into strict pid from public.players where telegram_id=actor;
 deadline:=date_trunc('day',(clock_timestamp() at time zone 'UTC')+interval '6 hours') at time zone 'UTC';
 deadline:=deadline+interval '18 hours';
 perform public.lottery_settle();
 if enter_draw then
  if expected is distinct from deadline then raise exception 'Розыгрыш завершён. Обнови данные'; end if;
  insert into public.lottery_rounds(draw_at) values(deadline) on conflict do nothing;
  perform 1 from public.lottery_rounds where draw_at=deadline for update;
  if clock_timestamp()>=deadline then raise exception 'Розыгрыш завершён. Обнови данные'; end if;
  if not exists(select 1 from public.lottery_entries where draw_at=deadline and player_id=pid) then
   update public.lottery_rounds set entries=entries+1 where draw_at=deadline returning entries into n;
   insert into public.lottery_entries values(deadline,pid,n);
  end if;
 end if;
 select r.entries,r.prize,e.ticket into n,prize_value,mine from public.lottery_rounds r
 left join public.lottery_entries e on e.draw_at=r.draw_at and e.player_id=pid where r.draw_at=deadline;
 select jsonb_agg(x order by x.draw_at desc) into recent from
 (select r.draw_at,r.winning_ticket,r.prize,e.ticket from public.lottery_rounds r
 left join public.lottery_entries e on e.draw_at=r.draw_at and e.player_id=pid
 where r.settled_at is not null and r.winning_ticket is not null order by r.draw_at desc limit 7) x;
 return jsonb_build_object('draw',deadline,'server_time',clock_timestamp(),'ticket',mine,'count',coalesce(n,0),
 'prize',coalesce(prize_value,150000),'history',coalesce(recent,'[]'::jsonb),'balance',(select coins from public.players where id=pid));
end $$;
revoke all on function public.lottery_daily(bigint,boolean,timestamptz) from public,anon,authenticated;
grant execute on function public.lottery_daily(bigint,boolean,timestamptz) to service_role;
select cron.schedule('n0merok_daily_lottery','0 18 * * *','select public.lottery_settle()');
