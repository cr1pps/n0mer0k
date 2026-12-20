# TASK 068 — release preparation / NOT APPROVED FOR PRODUCTION

## Evidence
The TASK 067 build (17b92ea33ed4c4bf0e483d114df4ccbb7f985f72, Actions 50688986794) succeeded.
Production PostgreSQL reports 17.12. Read-only inspection confirmed generation_requests and generate_paid_once are not installed. No Supabase development branch exists.

## Isolated CI
The transaction-wrapper-ci workflow runs only on pull_request, with a disposable PostgreSQL 17.12 service and synthetic fixtures, no project secrets or remote URLs. It applies the exact candidate wrapper and runs the existing smoke as service_role, then races two independent psql connections for same and distinct request IDs. It checks result identity, balance, XP, luck, inventory and ledger counts. It does NOT validate the real generation algorithm, full migration chain, Telegram authentication, payments or production deployment. GitHub-hosted CI may consume the repository's existing Actions quota. Do not claim tests passed until the run concludes successfully.

## Release gates
1. Freeze the candidate commit and obtain successful UI build and isolated wrapper CI.
2. On trusted computer, create a consistent backup via the official CLI guide: https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore . Preserve roles, schema, data, applicable storage and Edge source/configuration separately. Never commit backups or send credentials to chat. Confirm isolated restore and reconcile balances, owners, orders and counts. A successful export alone does not prove restore.
3. Reproduce the actual schema in local Supabase with synthetic data. Review migration drift, permissions, server versions and test date dependencies. Do not use any linked/remote db reset. Generate migration with CLI after review; current draft SQL must remain outside migrations until then.
4. Run full actual generator and economy smoke tests, including 1/5/10, milestones, daily theme, concurrency and rollback. Validate history and acknowledgement ownership, expiration and stale prices, and check that all affected functions run as service_role. Run device tests against isolated API, not Vercel preview pointing to the production API.
5. Define deployment switch and compatible legacy cutoff. Protected action must not fall back to the old generator. A server-side cutoff must eventually reject new legacy paid requests without changing free seasonal tickets. Before enabling, verify rollout and recovery on old/new clients. No automatic charge on history read.
6. Obtain owner approval before any production migration, merge, server deployment or cutoff. Apply reviewed additive migration first; verify grants and advisors; deploy compatible API; deploy client; monitor; enable legacy cutoff only when approved. Preserve old endpoint behavior until cutoff is explicitly authorized.
7. Rollback: stop new protected paid rolls if needed while retaining read-only history and replay/ack routes. Do not remove the journal or re-execute committed operations. Do not restore an old dump over live transactions; reconcile post-backup writes.

## Current blockers
Verified backup and restoration are absent. Full isolated game schema and end-to-end testing are absent. Cross-tab localStorage races and legacy/ticket paths require further validation. The synthetic SQL suite does not resolve these blockers. Keep PR #123 in draft and do not merge. No production changes are authorized by this document.
