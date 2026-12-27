# Stars shop rollout

The live catalog includes cosmetics, repeatable vault expansions and VIP. The server sets the price and checks eligibility.

Deployment order:
1. Apply supabase/migrations/20261220084000_stars_shop.sql once. The migration is additive. Run SQL smoke tests in a transaction rolled back at the end.
2. Deploy updated game-api and vault-stars-webhook. Keep existing webhook URL and secret unchanged. Check existing vault, market and car payment flows.
3. Deploy frontend after successful typecheck/build.
4. Apply 20261227120000_stars_support.sql and configure CAR_PAYMENT_SUPPORT for /paysupport. Otherwise monitor star_support_requests. Check GET /functions/v1/vault-stars-webhook/status and test checkout, cancellation, delivery, duplicate payment and refunds. STARS_PAUSED=true pauses new checkouts without interrupting successful payment delivery. It supersedes the shop, car and season switches.
5. Only the server grants purchases. Refresh the state after the Telegram invoice callback.
