#!/usr/bin/env bash
# No remote connections; use ONLY the disposable CI service.
set -euo pipefail
export PGHOST=127.0.0.1 PGPORT=5432 PGUSER=postgres PGDATABASE=n0merok_ci
export PGPASSWORD=n0merok_ci_local_only
root=docs/hotfix-064
psql=(psql -X -v ON_ERROR_STOP=1)
"${psql[@]}" -f "$root/ci_fixture.sql"
"${psql[@]}" -f "$root/generation_once.draft.sql"
# Run the existing smoke as the actual privileged API database role.
{ echo 'SET ROLE service_role;'; cat "$root/generation_once_smoke.draft.sql"; } | "${psql[@]}"
# Create one synthetic player for two independent connection tests.
pid=$("${psql[@]}" -Atc "insert into public.players(telegram_id,username,coins) values(900000001,'concurrency_ci',1000000) returning id" | head -n1)
[[ "$pid" =~ ^[0-9]+$ ]]
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
id1=00000000-0000-4000-8000-000000000001
id2=00000000-0000-4000-8000-000000000002
id3=00000000-0000-4000-8000-000000000003
roll() {
  "${psql[@]}" -Atq -c "set role service_role; select public.generate_paid_once($pid,'$1',5,'common','civilian','77',array['77'],4500,null)"
}
roll "$id1" >"$dir/a" & a=$!
roll "$id1" >"$dir/b" & b=$!
wait "$a"; wait "$b"
cmp "$dir/a" "$dir/b"
snapshot() { "${psql[@]}" -Atc "select coins||':'||xp||':'||(select total_spins from public.player_luck_progress where player_id=$pid)||':'||(select count(*) from public.garage where player_id=$pid)||':'||(select count(*) from public.generation_requests where player_id=$pid) from public.players where id=$pid"; }
[[ "$(snapshot)" = "977500:5:5:5:1" ]]
"${psql[@]}" -Atq -c "set role service_role; select public.ack_paid_generation($pid,'$id1')" | grep -qx t
# Two different requests race. Exactly one may execute before acknowledgement.
roll "$id2" >"$dir/c" 2>"$dir/c.err" & c=$!
roll "$id3" >"$dir/d" 2>"$dir/d.err" & d=$!
sc=0; sd=0
wait "$c" || sc=$?
wait "$d" || sd=$?
if [[ "$sc" = 0 && "$sd" != 0 ]]; then grep -q PREVIOUS_UNACKNOWLEDGED "$dir/d.err"
elif [[ "$sd" = 0 && "$sc" != 0 ]]; then grep -q PREVIOUS_UNACKNOWLEDGED "$dir/c.err"
else echo 'Expected exactly one successful distinct intent'; exit 1; fi
[[ "$(snapshot)" = "955000:10:10:10:2" ]]
echo 'PASS: identical-ID parallel replay, distinct-ID gate, balance/XP/luck/garage/ledger invariants'
