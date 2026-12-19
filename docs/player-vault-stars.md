# Player Vault and Telegram Stars setup

## Included behavior
- Every player starts with 3 vault slots.
- One purchase adds 5 permanent slots for 119 Telegram Stars (XTR).
- The unified Telegram webhook replies to `/start` in private chats with a greeting and a Mini App launch button.
- Payment is credited only from Telegram's `successful_payment` webhook update.
- The pre-checkout update is validated against a pending server-created order.
- Telegram charge IDs and invoice payloads are unique; duplicate webhook delivery cannot add slots twice.
- Vault contents are excluded from sale and deletion on the server.

## Before enabling payments
1. Apply the additive SQL migration in `supabase/migrations/20261219090000_player_vault_stars.sql` using the Supabase SQL editor. It does not update balances, XP, levels, achievements, or existing garage contents.
2. Deploy `game-api`, `vault-stars-webhook`, and `vault-public` after merging this PR.
3. Add a Supabase Edge Function secret named `TELEGRAM_WEBHOOK_SECRET` (1-256 characters; only A-Z, a-z, 0-9, underscore and hyphen). Never put the bot token in client code.
4. Keep the existing `TELEGRAM_BOT_TOKEN` secret. The webhook also uses the existing Supabase service-role secret configuration.
5. Check both `getWebhookInfo` and whether any service is using long polling via `getUpdates`. Telegram does not allow long polling and a webhook to receive updates at the same time. **Do not call `setWebhook` until you have confirmed no existing poller or other update handler is active.**
6. If no other webhook handler is in use, configure `setWebhook` to:
   `https://gudimsstrxjfoawmggab.supabase.co/functions/v1/vault-stars-webhook`
   Set `secret_token` to the exact `TELEGRAM_WEBHOOK_SECRET` value. Do not set `drop_pending_updates=true`.
7. Verify `getWebhookInfo` reports the new URL and no delivery errors. Test a small payment before announcing availability.

## Important
- Never share `TELEGRAM_BOT_TOKEN` or `TELEGRAM_WEBHOOK_SECRET` in chat, screenshots, source code, or the GitHub repository.
- This setup does not apply the SQL migration, deploy Edge Functions, or automatically replace the bot webhook.
- The public showcase displays only plate text, rarity, and plate kind from the player's vault. It does not expose Telegram ID, username, balance, or private profile data.
