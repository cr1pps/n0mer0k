import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };

async function telegramCall(token: string, method: string, body: Record<string, unknown>) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok || result?.ok !== true) throw new Error(`Telegram ${method} failed: ${result?.description ?? response.status}`);
  return result.result;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return Response.json({ error: "POST required" }, { status: 405 });
  const expectedSecret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET");
  const suppliedSecret = req.headers.get("x-telegram-bot-api-secret-token");
  if (!expectedSecret || !suppliedSecret || suppliedSecret !== expectedSecret) {
    return Response.json({ error: "Unauthorized webhook" }, { status: 401 });
  }

  try {
    const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
    const url = Deno.env.get("SUPABASE_URL");
    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const serviceKey = secretKeys.default;
    if (!token || !url || !serviceKey) throw new Error("Server secrets are not configured");
    const db = createClient(url, serviceKey, { auth: { persistSession: false } });
    const update = await req.json();

    if (update?.pre_checkout_query) {
      const query = update.pre_checkout_query;
      let approved = false;
      try {
        const { data, error } = await db.rpc("validate_vault_star_order", {
          p_payload: String(query.invoice_payload || ""),
          p_telegram_id: Number(query.from?.id),
          p_currency: String(query.currency || ""),
          p_total_amount: Number(query.total_amount),
        });
        if (error) throw error;
        approved = data === true;
      } catch (error) {
        console.error("Vault pre-checkout validation failed", error);
      }
      await telegramCall(token, "answerPreCheckoutQuery", {
        pre_checkout_query_id: query.id,
        ok: approved,
        ...(!approved ? { error_message: "Счёт недействителен или уже обработан. Создай новый." } : {}),
      });
      return Response.json({ ok: true });
    }

    const payment = update?.message?.successful_payment;
    if (payment) {
      const telegramId = Number(update.message.from?.id);
      const result = await db.rpc("complete_vault_star_order", {
        p_payload: String(payment.invoice_payload || ""),
        p_telegram_id: telegramId,
        p_currency: String(payment.currency || ""),
        p_total_amount: Number(payment.total_amount),
        p_charge_id: String(payment.telegram_payment_charge_id || ""),
      });
      if (result.error) throw result.error;
      return Response.json({ ok: true });
    }

    return Response.json({ ok: true });
  } catch (error) {
    console.error("vault-stars-webhook error", error);
    return Response.json({ error: "Webhook processing failed" }, { status: 500 });
  }
});
