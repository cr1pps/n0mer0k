# TASK 064 — Transaction Hotfix (draft, not production)
Base: 0dc37d015e7f055d7e49b99b9583c9ccab92927e.

## Scope
Paid normal and daily-theme generation. Do not modify odds, rarity, luck, auto-sale or current prices.
The existing ticket path is separate and needs its own recovery audit.
The SQL candidate is intentionally outside supabase/migrations; generate an actual migration using the CLI after staging validation.
The client and Edge Function are NOT yet wired to this SQL. This branch is not a deployable complete fix.

## Backup gate
Free plan: obtain a database export on a trusted computer with Supabase CLI and Docker; follow https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore .
Use the connection string from Dashboard Connect, locally; never send credentials to chat or commit dumps.
Export roles, schema, data, and separately preserve storage objects, server source and configuration/secrets via secure storage as applicable. Quiesce writes or use a consistent backup strategy; separately dumped schema/data may differ if writes continue.
Restore into isolated staging and check counts, balances, asset ownership and orders. No backup or restore is confirmed by this draft.

## Integration requirements
1. Add requestId to every paid generation, validate UUID on server, and pass verified player.id (never trust client player ID). Route new paid requests to generate_paid_once; preserve existing ticket handling. For new paid requests move price validation inside wrapper, after replay lookup. Do not silently fall back to legacy generation if the wrapper fails. Validate request parameters as before. Map conflict/price changed to stable errors. Review daily-theme date validation and compatibility.
2. Persist pending request ID AND exact payload before sending, scoped to verified Telegram account and environment; never store initData. Only resume after confirmed player identity. A timeout/network interruption/invalid response is an unknown outcome, not a failed roll. Resume same request, do not create a new paid request until reconciled. Use explicit status/recovery UI and server status lookup. Preserve pending state until authoritative result/reconciliation. Handle browser storage failure without claiming cross-reload recovery. 
3. Replay returns historical outcome, not current balances or current inventory. Refresh authoritative profile, don't append replayed items twice, avoid stale balance overwrite and repeated reward animations. 
4. Handle concurrent tabs/devices; one request ID represents one intent, distinct IDs remain distinct. Plan client/server version rollout and legacy deprecation; older clients remain unprotected until migrated. Keep recovery API compatible with retries during rollout/rollback.
5. Define durable retention, no silent eviction allowing stale IDs to charge again. Review privacy/deletion, rate limits and data growth.
6. Use no production SQL or deployment until verified backup, staging, review and approval. Do not merge this draft as a completed fix.

## Tests
Draft sequential smoke file: normal x1/x5/x10, identical replay, conflict, failed roll and client privileges. Not executed.
Required additional staging tests: two independent concurrent sessions same ID; distinct IDs; separate players; daily-theme replay past UTC midnight; price changes after completed roll; luck 100/500; network failure before/after commit; reload/reopen; identity switch; stale profile and duplicate items; existing ticket flow; client and Edge authorization; service_role invocation; RLS/grants; old/new compatibility. Run actual TypeScript build and iOS/Android checks after integration.
Rollback: do not drop replay records while any client could retry; disable new operations safely and preserve recovery. No database restoration over live state without reconciliation.
