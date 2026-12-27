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

let statusCache:{until:number;ready:boolean}|undefined;
async function starsStatus(){
  if(statusCache&&statusCache.until>Date.now())return statusCache.ready;
  const token=Deno.env.get("TELEGRAM_BOT_TOKEN"),url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SERVICE_ROLE_KEY");
  if(!token||!url||!key||!Deno.env.get("TELEGRAM_WEBHOOK_SECRET")||Deno.env.get("STARS_PAUSED")==="true")return false;
  const info=await telegramCall(token,"getWebhookInfo",{});
  const events=info.allowed_updates;
  const ready=info.url===url.replace(/\/$/,"")+"/functions/v1/vault-stars-webhook"&&
    (!events?.length||events.includes("message")&&events.includes("pre_checkout_query"));
  statusCache={until:Date.now()+60000,ready};
  return ready;
}

Deno.serve(async (req) => {
  if(req.method==="GET"&&new URL(req.url).pathname.endsWith("/status")){
    const ready=await starsStatus().catch(()=>false);
    return Response.json({ready,support:Deno.env.get("CAR_PAYMENT_SUPPORT")?.trim()?"contact":"inbox"},{headers:{...cors,"Cache-Control":"no-store"}});
  }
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
    const serviceKey = Deno.env.get("SERVICE_ROLE_KEY");
    if (!token || !url || !serviceKey) throw new Error("Server secrets are not configured");
    const db = createClient(url, serviceKey, { auth: { persistSession: false } });
    const update = await req.json();

    // Handle the bot's /start command in private chats while keeping this
    // endpoint as the single webhook receiver for both bot and payment updates.
    const message = update?.message;
    const messageText = typeof message?.text === "string" ? message.text : "";
    if (message?.chat?.type === "private" && /^\/start(?:@\w+)?(?:\s|$)/i.test(messageText)) {
      await telegramCall(token, "sendMessage", {
        chat_id: Number(message.chat.id),
        text: "Добро пожаловать в N0MEROK! 🚘\n\nГенерируй автомобильные номера, собирай редкие экземпляры и сохраняй любимые номера в личном Сейфе.",
        reply_markup: {
          inline_keyboard: [[
            {
              text: "🎮 Открыть игру",
              web_app: { url: "https://cr1pps.github.io/n0mer0k/" },
            },
          ]],
        },
      });
      return Response.json({ ok: true });
    }

    if (message?.chat?.type === "private" && /^\/paysupport(?:@\w+)?(?:\s|$)/i.test(messageText)) {
      const support=Deno.env.get("CAR_PAYMENT_SUPPORT")?.trim();
      const issue=messageText.replace(/^\/paysupport(?:@\w+)?/i,"").trim().slice(0,600);
      let text="Для обращения отправь /paysupport и кратко опиши проблему в том же сообщении. Укажи сумму и дату покупки. Не отправляй пароли, коды или данные карты.";
      if(support)text="Поддержка по оплате N0MEROK — "+support+". Укажи дату, сумму и ID платежа из чека Telegram. Не отправляй пароли или токены.";
      else if(issue){
        const {data,error}=await db.from("star_support_requests").upsert({telegram_id:message.chat.id,update_id:update.update_id,issue},{onConflict:"update_id"}).select("id").single();
        if(error)throw error;
        text="Обращение по оплате зарегистрировано. Номер — "+data.id;
      }
      await telegramCall(token,"sendMessage",{chat_id:Number(message.chat.id),text});
      return Response.json({ok:true});
    }

    if (update?.pre_checkout_query) {
      const query = update.pre_checkout_query;
      let approved = false;
      try {
        if(Deno.env.get("STARS_PAUSED")==="true"||query.currency!=="XTR"||!Number.isSafeInteger(query.total_amount)||query.total_amount<1)throw Error("Checkout unavailable");
        const dragOrder=String(query.invoice_payload||"").startsWith("drag:");
        const carOrder = String(query.invoice_payload || "").startsWith("car:");
        const marketOrder = String(query.invoice_payload || "").startsWith("market:");
        const seasonOrder = String(query.invoice_payload || "").startsWith("season:");
        const shopOrder = String(query.invoice_payload || "").startsWith("shop:");
        const { data, error } = await db.rpc(dragOrder ? "drag_payment" : seasonOrder ? "season_premium_validate" : shopOrder ? "shop_validate_order" : marketOrder ? "market_star_payment" : carOrder ? "validate_car_star_order" : "validate_vault_star_order", {
          p_payload: String(query.invoice_payload || ""),
          p_telegram_id: Number(query.from?.id),
          p_currency: String(query.currency || ""),
          p_total_amount: Number(query.total_amount),
          ...(marketOrder ? {p_checkout:String(query.id)} : {}),
          ...((dragOrder || carOrder || shopOrder || seasonOrder) ? {p_checkout_id:String(query.id)} : {}),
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
      if(String(payment.invoice_payload || "").startsWith("season:")){
        const charge=String(payment.telegram_payment_charge_id||"");
        if(!charge||!Number.isSafeInteger(telegramId)||payment.currency!=="XTR")throw new Error("Invalid season payment");
        const {data,error}=await db.rpc("season_premium_complete",{p_payload:payment.invoice_payload,p_telegram_id:telegramId,p_currency:payment.currency,p_total_amount:payment.total_amount,p_charge_id:charge});
        if(error)throw error;
        if(data!==true){
          try{await telegramCall(token,"refundStarPayment",{user_id:telegramId,telegram_payment_charge_id:charge});}
          catch(e){if(!String(e).includes("CHARGE_ALREADY_REFUNDED"))throw e;}
        }
        return Response.json({ok:true});
      }
      if (String(payment.invoice_payload || "").startsWith("drag:")) {
        const charge=String(payment.telegram_payment_charge_id||"");
        if(!charge || !Number.isSafeInteger(telegramId) || payment.currency!=="XTR") throw new Error("Invalid drag payment");
        const {data,error}=await db.rpc("drag_payment",{p_payload:payment.invoice_payload,p_telegram_id:telegramId,p_currency:payment.currency,p_total_amount:payment.total_amount,p_charge_id:charge});
        if(error) throw error;
        if(data!==true){
          try { await telegramCall(token,"refundStarPayment",{user_id:telegramId,telegram_payment_charge_id:charge}); }
          catch(e){if(!String(e).includes("CHARGE_ALREADY_REFUNDED")) throw e;}
        }
        return Response.json({ok:true});
      }
      if (String(payment.invoice_payload || "").startsWith("shop:")) {
        const charge=String(payment.telegram_payment_charge_id||"");
        if(!charge || !Number.isSafeInteger(telegramId) || payment.currency!=="XTR") throw new Error("Invalid shop payment");
        const {data,error}=await db.rpc("shop_complete_order",{p_payload:payment.invoice_payload,p_telegram_id:telegramId,p_currency:payment.currency,p_total_amount:payment.total_amount,p_charge_id:charge});
        if(error) throw error;
        if(data!==true){
          try { await telegramCall(token,"refundStarPayment",{user_id:telegramId,telegram_payment_charge_id:charge}); }
          catch(e){if(!String(e).includes("CHARGE_ALREADY_REFUNDED")) throw e;}
        }
        return Response.json({ok:true});
      }
      if (String(payment.invoice_payload || "").startsWith("market:")) {
        const charge = String(payment.telegram_payment_charge_id || "");
        if (!charge || !Number.isSafeInteger(telegramId) || payment.currency !== "XTR") throw new Error("Invalid market payment");
        const {data,error} = await db.rpc("market_star_payment", {
          p_payload:payment.invoice_payload, p_telegram_id:telegramId,
          p_total_amount:payment.total_amount, p_currency:payment.currency, p_charge:charge,
        });
        if (error) throw error;
        if (data === false) {
          try {
            await telegramCall(token,"refundStarPayment",{user_id:telegramId,telegram_payment_charge_id:charge});
          } catch(e) {
            if (!String(e).includes("CHARGE_ALREADY_REFUNDED")) throw e;
          }
        }
        return Response.json({ok:true});
      }
      const carOrder = String(payment.invoice_payload || "").startsWith("car:");
      const result = await db.rpc(carOrder ? "complete_car_star_order" : "complete_vault_star_order", {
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