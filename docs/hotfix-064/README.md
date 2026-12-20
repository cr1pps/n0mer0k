# TASK 064 — Transaction Hotfix (draft, not production)
Base: 0dc37d015e7f055d7e49b99b9583c9ccab92927e.

## Scope
Paid normal and daily-theme generation. Do not modify odds, rarity, luck, auto-sale or current prices.
The existing ticket path is separate and needs its own recovery audit.
The SQL candidate is intentionally outside supabase/migrations; generate an actual migration using the CLI after staging validation.
TASK 065 adds candidate client and Edge Function integration in this branch. SQL remains a draft outside migrations; this is not a deployable complete fix.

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

## TASK 065 — candidate integration
- New paid action: generate_paid_v1. It is intentionally distinct from the old generate action, so an old backend cannot silently ignore the ID and charge through the legacy path. The server uses verified player.id and generate_paid_once. No fallback on RPC failure.
- src/lib/pendingGeneration.ts persists the exact paid request before sending, under the verified account and backend namespace. It stores no initData. Recovery submits the same action, ID and parameters; if the initial request never reached the database, recovery can complete that original purchase at its original quoted price. Explicit recovery UI on the main screen; no silent automatic purchases.
- src/App.tsx displays recovered plate strings separately, refreshes the current profile rather than applying the historical balance/inventory, and deduplicates normal result insertion by item ID. Definite SQL rejections (price changed, insufficient balance, expired theme) are distinguished from ambiguous errors; all other errors leave the pending record.
- Limitations: localStorage may be unavailable, corrupt, cleared or inaccessible in another device/browser. New paid rolls fail closed on storage error. This does not yet provide cross-device server-side discovery of lost IDs or a global multi-tab intent lock. Ticket path is not changed to this new protocol. Legacy clients remain unprotected. Recovered result is a read-only list; saved plates are managed in the garage.
- Further work: add a server recovery/status/history API, test stale profile responses, concurrent tabs and rejections, verify backup and isolated schema, and decide legacy cutoff. Do not merge or deploy this branch as-is. Main client has a hardcoded production API URL: never use this branch preview for actual financial testing until pointed to isolated staging.
- Deployment order after approval: verified backup, isolated SQL migration and tests, compatible protected API, client, legacy cutoff after validation. Preserve replay records on rollback.
- Validation at this point: source inspected and branch diff verified. Exact pendingGeneration.ts blob 420b5b7215ee97aef205b7f1f6ee6a691d565e7f compiled locally with strict TypeScript against a mock gameApi. Eight isolated Node tests passed: exact payload/account isolation; matching-ID clear; storage failure; corrupt record; retry after timeout with same action/ID/payload; mismatched response ID; incomplete response; definitive rejection. This is not a full client build or database test. No SQL test, device test or production deployment confirmed.
