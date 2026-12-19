# Player Vault and Telegram Stars setup

## Included behavior
- Every player starts with 3 vault slots.
- One purchase adds 5 permanent slots for 119 Telegram Stars (XTR).
- Payment is credited only from Telegram's `successful_payment` webhook update.
- The pre-checkout update is validated against a pending server-created order.
- Telegram charge IDs and invoice payloads are unique; duplicate webhook delivery cannot add slots twice.
- Vault contents are excluded from sale and deletion on the server.

## Before enabling payments
1. Apply the additive SQL migration in `supabase/migrations/20261219090000_player_vault_stars.sql` using the Supabase SQL editor. It does not update balances, XP, levels, achievements, or existing garage contents.
2. Deploy `game-api`, `vault-stars-webhook`, and `vault-public` after merging this PR.
3. Add a Supabase Edge Function secret named `TELEGRAM_WEBHOOK_SECRET` (1-256 characters; only A-Z, a-z, 0-9, underscore and hyphen). Never put the bot token in client code.
4. Keep the existing `TELEGRAM_BOT_TOKEN` secret. The webhook also uses the existing Supabase service-role secret configuration.
5. Check the current bot webhook first with Telegram Bot API `getWebhookInfo`. Telegram allows one webhook URL per bot. **Do not call `setWebhook` blindly**: if the bot already points to another handler, merge the new update handling into that handler or route all existing updates through a combined endpoint before changing it.
6. If no other webhook handler is in use, configure `setWebhook` to:
   `https://gudimsstrxjfoawmggab.supabase.co/functions/v1/vault-stars-webhook`
   Set `secret_token` to the exact `TELEGRAM_WEBHOOK_SECRET` value. Do not set `drop_pending_updates=true`.
7. Verify `getWebhookInfo` reports the new URL and no delivery errors. Test a small payment before announcing availability.

## Important
- Never share `TELEGRAM_BOT_TOKEN` or `TELEGRAM_WEBHOOK_SECRET` in chat, screenshots, source code, or the GitHub repository.
- This PR does not apply the SQL migration, deploy Edge Functions, or replace the bot webhook.
- The public showcase displays only plate text, rarity, and plate kind from the player's vault. It does not expose Telegram ID, username, balance, or private profile data.
