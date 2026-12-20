-- DRAFT. Isolated staging only, after candidate SQL is applied.
-- This test creates synthetic players and rolls back all fixture changes.
begin;
do $test$
declare
  p bigint; other_player bigint; q uuid; blocked_id uuid; cost bigint; n integer;
  first_result jsonb; replay_result jsonb;
  coins_after bigint; xp_after bigint; spins_after bigint; garage_after bigint;
  failed boolean;
begin
  if has_table_privilege('anon','public.generation_requests','SELECT,INSERT,UPDATE,DELETE')
     or has_table_privilege('authenticated','public.generation_requests','SELECT,INSERT,UPDATE,DELETE')
     or has_function_privilege('anon','public.generate_paid_once(bigint,uuid,integer,text,text,text,text[],bigint,date)','EXECUTE')
     or has_function_privilege('authenticated','public.generate_paid_once(bigint,uuid,integer,text,text,text,text[],bigint,date)','EXECUTE') then
    raise exception 'Client permissions are too broad';
  end if;
  if has_function_privilege('anon','public.paid_generation_history(bigint)','EXECUTE')
    or has_function_privilege('authenticated','public.paid_generation_history(bigint)','EXECUTE')
    or has_function_privilege('anon','public.ack_paid_generation(bigint,uuid)','EXECUTE')
    or has_function_privilege('authenticated','public.ack_paid_generation(bigint,uuid)','EXECUTE')
    then raise exception 'Recovery RPC exposed to client roles'; end if;
  insert into public.players(telegram_id,username)
  values(8000000000000000+floor(random()*100000000)::bigint,'generation_once_test') returning id into p;
  update public.players set coins=100000000 where id=p;
  insert into public.players(telegram_id,username)
  values(8100000000000000+floor(random()*100000000)::bigint,'generation_other_test') returning id into other_player;
  cost := (public.spin_prices()->'common'->>'cost')::bigint;
  if public.paid_generation_history(other_player) <> '[]'::jsonb then raise exception 'Unexpected history'; end if;
  foreach n in array array[1,5,10] loop
    q:=gen_random_uuid();
    first_result:=public.generate_paid_once(p,q,n,'common','civilian','77',array['77'],cost,null);
    if jsonb_array_length(first_result->'items') is distinct from n then raise exception 'Wrong item count'; end if;
    select coins,xp into coins_after,xp_after from public.players where id=p;
    select total_spins into spins_after from public.player_luck_progress where player_id=p;
    select count(*) into garage_after from public.garage where player_id=p;
    replay_result:=public.generate_paid_once(p,q,n,'common','civilian','77',array['77'],cost,null);
    if replay_result is distinct from first_result
      or (select coins from public.players where id=p) is distinct from coins_after
      or (select xp from public.players where id=p) is distinct from xp_after
      or (select total_spins from public.player_luck_progress where player_id=p) is distinct from spins_after
      or (select count(*) from public.garage where player_id=p) is distinct from garage_after
      or (select count(*) from public.generation_requests where player_id=p and request_id=q) <> 1
      then raise exception 'Replay changed state'; end if;
    failed:=false;
    begin
      perform public.generate_paid_once(p,q,n,'common','civilian','78',array['78'],cost,null);
    exception when sqlstate '22023' then
      if sqlerrm <> 'IDEMPOTENCY_CONFLICT' then raise; end if;
      failed:=true;
    end;
    if not failed then raise exception 'Changed payload accepted'; end if;

    -- Different request IDs cannot overtake the current unacknowledged result.
    blocked_id:=gen_random_uuid();
    failed:=false;
    begin
      perform public.generate_paid_once(p,blocked_id,n,'common','civilian','77',array['77'],cost,null);
    exception when sqlstate '22023' then
      if sqlerrm <> 'PREVIOUS_UNACKNOWLEDGED' then raise; end if;
      failed:=true;
    end;
    if not failed or (select coins from public.players where id=p) is distinct from coins_after
       or exists(select 1 from public.generation_requests where player_id=p and request_id=blocked_id)
       then raise exception 'Second intent accepted or changed state'; end if;

    if not exists(select 1 from jsonb_array_elements(public.paid_generation_history(p)) row
                  where row->>'requestId'=q::text and row->>'acknowledged'='false')
       then raise exception 'Missing recoverable history'; end if;
    if public.ack_paid_generation(other_player,q) or public.paid_generation_history(other_player)<>'[]'::jsonb
       then raise exception 'Cross-account history or acknowledgement'; end if;
    if not public.ack_paid_generation(p,q) then raise exception 'Acknowledgement failed'; end if;
    if not public.ack_paid_generation(p,q) then raise exception 'Repeated acknowledgement failed'; end if;
    if not exists(select 1 from jsonb_array_elements(public.paid_generation_history(p)) row
                  where row->>'requestId'=q::text and row->>'acknowledged'='true')
       then raise exception 'Missing acknowledgement'; end if;
    if public.generate_paid_once(p,q,n,'common','civilian','77',array['77'],cost,null) is distinct from first_result
       or (select coins from public.players where id=p) is distinct from coins_after
       then raise exception 'Acknowledged result replay changed state'; end if;
  end loop;

  -- A failed transaction must leave no successful replay record.
  q:=gen_random_uuid();
  update public.players set coins=0 where id=p;
  failed:=false;
  begin
    perform public.generate_paid_once(p,q,1,'common','civilian','77',array['77'],cost,null);
  exception when raise_exception then
    if sqlerrm <> 'Insufficient balance' then raise; end if;
    failed:=true;
  end;
  if not failed or exists(select 1 from public.generation_requests where player_id=p and request_id=q) then
    raise exception 'Failed operation committed';
  end if;
end;
$test$;
rollback;
