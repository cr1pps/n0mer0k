# Stars shop rollout

39 catalog entries: 36 permanent cosmetics and 3 repeatable vault expansions.
The garage themes are CSS color treatments and car cosmetics are image filters, not new rendered car assets. Profile appearance is applied to the personal profile card, not other players' market listings. The premium subscription, market fee changes and other capacity/analytics benefits are intentionally not sold until implemented and tested.

Deployment order:
1. Apply supabase/migrations/20261220084000_stars_shop.sql once. The migration is additive. Run SQL smoke tests in a transaction rolled back at the end.
2. Deploy updated game-api and vault-stars-webhook. Keep existing webhook URL and secret unchanged. Check existing vault, market and car payment flows.
3. Deploy frontend after successful typecheck/build.
4. Keep SHOP_STARS_ENABLED unset/false until Telegram checkout, purchase delivery, duplicate payment, refund and /paysupport are tested. Set SHOP_STARS_ENABLED=true only after verification and CAR_PAYMENT_SUPPORT is configured.
5. The client never grants a purchase from the invoice callback; it only refreshes server-owned state. An existing item can be equipped only via the authenticated server.
