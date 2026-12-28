create table public.live_events(
 id bigint generated always as identity primary key, actor bigint not null,
 happened timestamptz not null default now(), category text not null,
 kind text, label text, rarity text, amount bigint, chance int);
create index live_recent on public.live_events(happened);
create table public.live_reactions(
 event bigint references public.live_events on delete cascade, viewer bigint,
 emoji text not null check(emoji in ('🔥','❤️','😱')), primary key(event,viewer));
alter table public.live_events enable row level security;
alter table public.live_reactions enable row level security;
revoke all on public.live_events,public.live_reactions from public,anon,authenticated;

create function public.live_capture() returns trigger language plpgsql security definer set search_path='' as $$
declare j jsonb; v bigint; r text; k text;
begin
 if tg_table_name='player_car_containers' then
  select coins into v from public.car_container_prices where rarity=new.rarity;
  if new.rarity in ('legendary','mythic') or v>3000000 then
   insert into public.live_events(actor,category,kind,label,rarity,amount)
   values(new.player_id,'car','car',new.car_id,new.rarity,v);
  end if;
 elsif tg_table_name='plate_auctions' then
  select plate_kind into k from public.garage where id=new.plate_id;
  insert into public.live_events(actor,category,kind,label,rarity,amount)
  values(new.seller,'auction',k,new.plate,new.rarity,new.bid);
 elsif tg_table_name='plate_upgrade_attempts' then
  select rarity,plate_kind into r,k from public.garage where id=new.plate_id;
  insert into public.live_events(actor,category,kind,label,rarity,amount,chance)
  values(new.player_id,'upgrade',k,new.plate,r,new.new_reward,new.chance);
 else
  j:=new.result->'prize';
  if j->>'kind'='plate' then select plate_kind into k from public.garage where id=(j->>'id')::bigint; end if;
  insert into public.live_events(actor,category,kind,label,rarity,amount,chance)
  values(new.player_id,'upgrade',coalesce(k,j->>'kind','coins'),coalesce(j->>'name','Рубли'),j->>'rarity',(new.result->>'target')::bigint,new.chance);
 end if;
 return new;
exception when others then raise warning 'LIVE capture % %',tg_table_name,sqlstate; return new;
end $$;
revoke all on function public.live_capture() from public,anon,authenticated;
create trigger live_car after update of opened_at on public.player_car_containers for each row
 when(old.opened_at is null and new.opened_at is not null) execute function public.live_capture();
create trigger live_sale after update of status on public.plate_auctions for each row
 when(old.status is distinct from new.status and new.status='sold' and new.bid>3000000) execute function public.live_capture();
create trigger live_upgrade after insert on public.item_upgrade_history for each row
 when(new.result->>'success'='true') execute function public.live_capture();
create trigger live_plate_upgrade after insert on public.plate_upgrade_attempts for each row
 when(new.success) execute function public.live_capture();

-- Observe the final roll, including auto-sales. Refuse a different generator version.
do $$
declare src text; sig regprocedure:='public.generate_player_plates(bigint,integer,text,text,text,text[])'::regprocedure;
begin
 select pg_get_functiondef(oid) into src from pg_proc where oid=sig and md5(prosrc)='5993692eb8d5aa56e7056ca2aeeef40d';
 if src is null or strpos(src,'result_items:=result_items||')=0 then raise exception 'Generator changed'; end if;
 execute replace(src,'result_items:=result_items||',$hook$
    if chosen_rarity in ('legendary','mythic') or base_reward>3000000 then
     begin
      insert into public.live_events(actor,category,kind,label,rarity,amount)
      values(p_player_id,'plate',p_plate_kind,plate_text,chosen_rarity,base_reward);
     exception when others then raise warning 'LIVE roll %',sqlstate;
     end;
    end if;
    result_items:=result_items||$hook$);
end $$;

create function public.live_feed(uid bigint, before_id bigint, target_id bigint, reaction text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me bigint; cutoff timestamptz:=now()-interval '24 hours'; result jsonb;
begin
 select id into strict me from public.players where telegram_id=uid;
 delete from public.live_events where happened<cutoff;
 if target_id is not null then
  if not exists(select 1 from public.live_events where id=target_id and happened>=cutoff) then raise exception 'Expired'; end if;
  if reaction='' then delete from public.live_reactions where event=target_id and viewer=me;
  else
   insert into public.live_reactions values(target_id,me,reaction)
    on conflict(event,viewer) do update set emoji=excluded.emoji;
  end if;
 end if;
 with page as (
  select e.*,coalesce(nullif(p.username,''),'Игрок') nickname,p.level
  from public.live_events e join public.players p on p.id=e.actor
  where e.happened>=cutoff and (target_id is null or e.id=target_id)
   and (before_id is null or e.id<before_id)
  order by e.id desc limit 40
 )
 select coalesce(jsonb_agg((to_jsonb(a)-'actor')||jsonb_build_object(
  'profile',(select min(id) from public.live_events where actor=a.actor and happened>=cutoff),
  'mine',(select emoji from public.live_reactions where event=a.id and viewer=me),
  'counts',(select jsonb_object_agg(emoji,n) from (select emoji,count(*) n from public.live_reactions where event=a.id group by emoji) t)
 ) order by a.id desc),'[]') into result from page a;
 return jsonb_build_object('items',result);
end $$;
revoke all on function public.live_feed(bigint,bigint,bigint,text) from public,anon,authenticated;
grant execute on function public.live_feed(bigint,bigint,bigint,text) to service_role;
create index live_actor on public.live_events(actor,id);