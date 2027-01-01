import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const RARITIES = ["common", "uncommon", "rare", "superrare", "epic", "legendary", "mythic"];
const PLATE_KINDS = ["civilian", "taxi", "police", "military", "diplomatic", "motorcycle", "trailer", "transit", "scooter", "courier", "tractor", "soviet"];


async function checkTelegramChannelMembership(botToken: string, userId: number) {
  const channel = Deno.env.get("TELEGRAM_CHANNEL_USERNAME") || "@n0mer0k2027";
  const url = new URL(`https://api.telegram.org/bot${botToken}/getChatMember`);
  url.searchParams.set("chat_id", channel);
  url.searchParams.set("user_id", String(userId));
  const response = await fetch(url);
  const payload = await response.json();
  if (!response.ok || payload?.ok !== true || !payload?.result) {
    console.error("Telegram membership check failed", { status: response.status, description: payload?.description });
    return { ok: false, subscribed: false };
  }
  const member = payload.result;
  const subscribed = ["creator", "administrator", "member"].includes(member.status) ||
    (member.status === "restricted" && member.is_member === true);
  const admin = member.user?.id === userId && member.user?.is_bot === false &&
    (member.status === "creator" || member.status === "administrator");
  return { ok: true, subscribed, admin };
}

async function verifyTelegramInitData(initData: string, botToken: string) {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  const authDate = Number(params.get("auth_date"));
  if (!hash || !Number.isFinite(authDate)) throw new Error("Invalid Telegram initData");

  const now = Math.floor(Date.now() / 1000);
  if (authDate > now + 60 || now - authDate > 86400) throw new Error("Expired Telegram initData");

  // Bot-token HMAC validation excludes only "hash".
  // Keep "signature" in the check string when Telegram includes it.
  params.delete("hash");
  const checkString = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const enc = new TextEncoder();
  // Telegram bot-token validation: HMAC-SHA256(key="WebAppData", message=botToken).
  const key1 = await crypto.subtle.importKey("raw", enc.encode("WebAppData"),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const secret = await crypto.subtle.sign("HMAC", key1, enc.encode(botToken));
  const key2 = await crypto.subtle.importKey("raw", secret,
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key2, enc.encode(checkString)));
  const calculated = [...digest].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (calculated.length !== hash.length ||
      ![...calculated].every((c, i) => c === hash[i])) throw new Error("Telegram signature mismatch");

  const userRaw = params.get("user");
  if (!userRaw) throw new Error("Telegram user is missing");
  const user = JSON.parse(userRaw);
  if (!user?.id) throw new Error("Telegram user ID is missing");
  return user;
}

function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status, headers: cors });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return jsonError("POST required", 405);

  let action = "unknown";
  const startedAt = Date.now();

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SERVICE_ROLE_KEY");
    const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN")!;
    if (!supabaseUrl || !serviceRoleKey || !botToken) throw new Error("Server secrets are not configured");

    const body = await req.json();
    action = typeof body?.action === "string" ? body.action : "profile";
    // Log the operation name only; never log initData, bot tokens, or user payloads.
    console.info("game-api request", { action });
    const user = await verifyTelegramInitData(String(body.initData || ""), botToken);
    // A ticket is issued only after the normal membership check. Polling still
    // verifies Telegram initData and constrains every request to the ticket owner.
    const starsEnabled=!!Deno.env.get("TELEGRAM_WEBHOOK_SECRET")&&Deno.env.get("STARS_PAUSED")!=="true";
    if(["shop_create_invoice","car_create_invoice","season_premium_invoice","drag_invoice","vault_create_invoice"].includes(action)){
      if(!starsEnabled)return jsonError("Оплата Stars временно приостановлена",503);
      const hook=await fetch(`https://api.telegram.org/bot${botToken}/getWebhookInfo`).then(r=>r.json());
      const allowed=hook.result?.allowed_updates;
      if(!hook.ok||hook.result?.url!==supabaseUrl.replace(/\/$/,"")+"/functions/v1/vault-stars-webhook"||
        (allowed?.length&&(!allowed.includes("message")||!allowed.includes("pre_checkout_query"))))
        return jsonError("Приём платежей временно недоступен",503);
    }
    if(action==="drag_poll"||action==="drag_leave"){
      const db=createClient(supabaseUrl,serviceRoleKey,{auth:{persistSession:false}});
      const {data,error}=await db.rpc("drag_service",{uid:user.id,op:action,args:{ticket:body.ticket,event:body.event,seq:body.seq}});
      if(error)return jsonError(error.code==="P0001"?error.message:"Заезд недоступен",409);
      return Response.json(data,{headers:{...cors,"Cache-Control":"no-store"}});
    }
    const membership = await checkTelegramChannelMembership(botToken, Number(user.id));
    if (!membership.ok) {
      return jsonError("Не удалось проверить подписку. Убедись, что бот @n0mer0k2027_bot добавлен администратором канала и попробуй снова.", 503);
    }
    // Check the live channel role for every request, before profile creation or queries.
    if(action==="admin_access" || action==="admin_dashboard"){
      const headers={...cors,"Cache-Control":"private, no-store, max-age=0"};
      if(membership.admin!==true)return Response.json({error:"Нет доступа"},{status:403,headers});
      if(action==="admin_access")return Response.json({allowed:true},{headers});
      const stats=createClient(supabaseUrl,serviceRoleKey,{auth:{persistSession:false}});
      const now=new Date(),since=new Date(now.getTime()-86400000).toISOString();
      const count={head:true,count:"exact" as const};
      const results=await Promise.all([
        stats.from("players").select("id",count),
        stats.from("players").select("id",count).gte("created_at",since),
        stats.from("garage").select("id",count),
        stats.from("garage").select("id",count).eq("is_vault",true),
        stats.from("player_car_containers").select("id",count).not("car_id","is",null).is("upgrade_consumed_at",null),
        stats.from("market_listings").select("id",count).eq("status","active"),
        stats.from("drag_pots").select("left_ticket",count).gte("settled",since),
        stats.from("casino_rounds").select("round_id",count).gte("played_at",since)
      ]);
      if(results.some(r=>r.error||r.count==null))
        return Response.json({error:"Статистика временно недоступна"},{status:503,headers});
      const [players,newPlayers,plates,vault,cars,listings,races,rounds]=results.map(r=>r.count);
      return Response.json({updated:now.toISOString(),players,newPlayers,plates,vault,cars,listings,races,rounds},{headers});
    }
    if (action === "check_subscription") {
      return Response.json({ subscribed: membership.subscribed }, {
        headers: { ...cors, "Cache-Control": "private, no-store, max-age=0" },
      });
    }
    if (!membership.subscribed) {
      return jsonError("Сначала подпишись на Telegram-канал N0MEROK: https://t.me/n0mer0k2027", 403);
    }
    const db = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

    if(action==="lottery_status" || action==="lottery_join"){
      const joining=action==="lottery_join";
      const {data,error}=await db.rpc("lottery_daily",{
        actor:user.id,enter_draw:joining,expected:joining?body.draw??null:null
      });
      if(error)return jsonError(error.code==="P0001"?error.message:"Не удалось загрузить лотерею. Попробуй ещё раз",409);
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(["promo_redeem","promo_list","promo_batch","promo_create","promo_disable"].includes(action)){
      if(action!=="promo_redeem" && membership.admin!==true) return jsonError("Нет доступа",403);
      const {data,error}=await db.rpc("promo_service",{
        actor:user.id,op:action,args:{codes:body.codes,rewards:body.rewards,code:body.code,kind:body.kind,amount:body.amount,cap:body.cap,hours:body.hours}
      });
      if(error)return jsonError(error.code==="P0001"?error.message:"Проверь параметры промокода",409);
      if(data?.message)return jsonError(data.message,409);
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="live_feed"){
      const before=body.before??null, target=body.target??null;
      if([before,target].some(x=>x!==null&&(!Number.isSafeInteger(x)||x<1)) ||
        (target!==null&&!["","🔥","❤️","😱"].includes(body.reaction)))return jsonError("Неверная реакция",400);
      const {data,error}=await db.rpc("live_feed",{uid:user.id,before_id:before,target_id:target,reaction:body.reaction??""});
      if(error)return jsonError("Обнови ленту LIVE",409);
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    const { data: player, error: playerError } = await db.from("players")
      .upsert({ telegram_id: user.id, username: user.username ?? null }, { onConflict: "telegram_id" })
      .select("id, telegram_id, username, coins, xp, level, total_plates, achievements, daily_bonus_at, four_hour_bonus_at, luck_until, vault_slots, vip_until, prestige_rank, season_tickets, plate_auto_sell").single();
    if (playerError) throw playerError;

    if(action==="plate_auto_sell"){
      if(typeof body.enabled!=="boolean")return jsonError("Выбери режим автопродажи",400);
      const {data,error}=await db.from("players").update({plate_auto_sell:body.enabled}).eq("id",player.id).select("plate_auto_sell").single();
      if(error)return jsonError("Не удалось сохранить настройку",409);
      return Response.json(data,{headers:{...cors,"Cache-Control":"no-store"}});
    }
    if(action==="auto_club"){
      const {op,name,code,listed,tier,day,query}=body;
      if(!["state","create","join","claim","leave","privacy"].includes(op)||
        (op==="create"&&(typeof name!=="string"||name.length>24||typeof listed!=="boolean"))||
        (!["state","create"].includes(op)&&(typeof code!=="string"||!/^[A-F0-9]{10}$/.test(code)))||
        (op==="claim"&&(![1,2,3].includes(tier)||typeof day!=="string"||day.length!==10)))
        return jsonError("Проверь параметры клуба",400);
      const {data,error}=await db.rpc("auto_club_service",{p:player.id,op,args:{
        name:op==="create"?name:null,listed:op==="create"?listed:false,
        code:typeof code==="string"?code.slice(0,10):null,day:op==="claim"?day:null,
        tier:op==="claim"?tier:null,query:typeof query==="string"?query.slice(0,24):""
      }});
      if(error)return jsonError(error.code==="P0001"?error.message:"Не удалось обновить клуб. Попробуй ещё раз.",409);
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="demand_state"||action==="demand_sell"){
      const sell=action==="demand_sell";
      const {id,day,total}=body;
      if(sell&&(!Number.isSafeInteger(id)||id<=0||!Number.isSafeInteger(total)||total<0||
         typeof day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(day)))
        return jsonError("Обнови цены в гараже",400);
      const {data,error}=await db.rpc("garage_demand",{p:player.id,item:sell?id:null,
        expected:sell?day:null,quote:sell?total:null});
      if(error)return jsonError(error.code==="P0001"?error.message:"Не удалось проверить цену. Обнови гараж.",409);
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="collector_state" || action==="collector_sell"){
      const sell=action==="collector_sell";
      const {slot,id,day,total}=body;
      if(sell&&(![1,2,3].includes(slot)||!Number.isSafeInteger(id)||id<=0||
         !Number.isSafeInteger(total)||total<=0||typeof day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(day)))
        return jsonError("Проверь заказ и номер",400);
      const {data,error}=await db.rpc("collector_orders",{
        p:player.id,pick:sell?slot:null,item:sell?id:null,expected:sell?day:null,quote:sell?total:null
      });
      if(error)return jsonError(error.code==="P0001"?error.message:"Не удалось обновить заказ. Проверь гараж.",409);
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="contract_state"){
      const {data,error}=await db.rpc("contract_inventory",{p:player.id}).order("reward").order("id");
      if(error)return jsonError("Не удалось загрузить номера",409);
      return Response.json({plates:data,autoSell:player.plate_auto_sell},{headers:{...cors,"Cache-Control":"no-store"}});
    }
    if(action==="plate_contract"){
      const ids=body.ids, rq=String(body.requestId??"");
      if(!Array.isArray(ids)||ids.length!==5||new Set(ids).size!==5||
        !ids.every(id=>Number.isSafeInteger(id)&&id>0)||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rq))
        return jsonError("Выбери пять разных номеров",400);
      const {data,error}=await db.rpc("plate_contract",{p:player.id,ids,rq});
      if(error){
        console.error("plate_contract",error.code);
        return jsonError("Контракт не выполнен. Обнови список и проверь доступность номеров.",409);
      }
      return Response.json(data,{headers:{...cors,"Cache-Control":"no-store"}});
    }
    if(action==="casino_state"||action==="casino_play"){
      const req=action==="casino_play"?{roundId:body.roundId,game:body.game,choice:body.choice,stake:body.stake}:null;
      const {data,error}=await db.rpc("casino_service",{uid:user.id,req});
      if(error)return jsonError(error.code==="P0001"?error.message:"Не удалось проверить раунд",error.code==="P0001"?409:500);
      return Response.json(data,{headers:{...cors,"Cache-Control":"no-store"}});
    }
    if(["drag_info","drag_style","drag_part","drag_invoice","drag_use","drag_join"].includes(action)){
      const {data,error}=await db.rpc("drag_service",{uid:user.id,op:action,args:{carId:body.carId,part:body.part,level:body.level,look:body.look,price:body.price,ticket:body.ticket,run:body.run}});
      if(error)return jsonError(error.code==="P0001"?error.message:"Не удалось обновить данные машины",409);
      const headers={...cors,"Cache-Control":"no-store"};
      if(action!=="drag_invoice")return Response.json(data,{headers});
      const parts:Record<string,string>={engine:"Двигатель",turbo:"Турбина",gearbox:"Коробка передач"};
      const fuel=data.part==="nitro";
      const title=fuel?"Нитро · 5 заездов":parts[data.part]+" · уровень 3";
      const description=fuel?"5 зарядов для гаража. Одно включение за заезд с третьей передачи.":"Для одного экземпляра "+data.model+". Улучшение остаётся у владельца для этой машины и не передаётся при продаже.";
      const response=await fetch(`https://api.telegram.org/bot${botToken}/createInvoiceLink`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title,description,payload:data.payload,currency:"XTR",provider_token:"",prices:[{label:title,amount:data.amount}]})});
      const invoice=await response.json();
      if(!response.ok||!invoice.ok||typeof invoice.result!=="string")return jsonError("Не удалось создать счёт",502);
      return Response.json({invoice_url:invoice.result,order:data.payload},{headers});
    }
    if (action === "achievements" || action === "profile") {
      const {data: snapshot,error: snapshotError}=await db.rpc("player_achievement_snapshot",{p_player_id:player.id});
      if(snapshotError) throw snapshotError;
      if(action==="achievements") return Response.json(snapshot,{headers:{...cors,"Cache-Control":"private, no-store"}});
      Object.assign(player,snapshot.player);
    }
    if (action === "profile") {
      const { data: garage, error } = await db.from("garage")
        .select("id, plate, rarity, reward, plate_kind, created_at, seasonal_event_id, is_vault")
        .eq("player_id", player.id).order("created_at", { ascending: false });
      if (error) throw error;
      const { data: luckProgress, error: luckError } = await db.rpc("get_player_luck_progress", { p_player_id: player.id });
      if (luckError) throw luckError;
      const { data: seasonalEvents, error: seasonalError } = await db.from("player_seasonal_events").select("event_id").eq("player_id", player.id);
      if (seasonalError) throw seasonalError;
      const { data: newYearDailyStatus, error: newYearDailyError } = await db.rpc("get_new_year_daily_status", { p_player_id: player.id });
      if (newYearDailyError) throw newYearDailyError;
      const { data: spin_prices, error: pricesError } = await db.rpc("spin_prices");
      if (pricesError) throw pricesError;
      return Response.json({ is_admin:membership.admin===true, player, garage, spin_prices, luck_progress: luckProgress, seasonal_event_ids: (seasonalEvents || []).map((row: { event_id: string }) => row.event_id), new_year_daily_status: newYearDailyStatus }, {
        headers: { ...cors, "Cache-Control": "private, no-store, max-age=0" },
      });
    }

    if(action==="best_plate_leaderboard"||action==="daily_beauty_leaderboard"){
      const {data,error}=await db.rpc(action,{p_player_id:player.id});
      if(error) throw error;
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="season_box_open"){
      const boxId=String(body.boxId??"");
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(boxId))return jsonError("Неверный ящик",400);
      const {data,error}=await db.rpc("season_box_open",{p:player.id,bid:boxId});
      if(error){console.error("season_box_open",error.code,error.message);return jsonError("Ящик недоступен. Обнови батл-пасс.",409);}
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    // Independent release switch; never enables the entire Stars shop.
    if(action==="season_premium_invoice"){
      const sid=Number(body.seasonId);
      if(!Number.isSafeInteger(sid))return jsonError("Неверный сезон",400);
      const payload="season:"+crypto.randomUUID();
      const {data:price,error}=await db.rpc("season_premium_create",{p:player.id,sid,pl:payload});
      if(error)return jsonError("Пасс уже куплен или продажа закрыта",409);
      const response=await fetch(`https://api.telegram.org/bot${botToken}/createInvoiceLink`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:"Premium Pass · сезон "+sid,description:"Дополнительные награды за достигнутые уровни боевого пропуска. Только для текущего сезона, без автопродления.",payload,currency:"XTR",provider_token:"",prices:[{label:"Premium Pass",amount:price}]})});
      const invoice=await response.json();
      if(!response.ok||invoice?.ok!==true||typeof invoice.result!=="string")return jsonError("Не удалось создать счёт Stars",502);
      return Response.json({invoice_url:invoice.result,order_id:payload},{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="season_premium_status"){
      const {data,error}=await db.from("season_premium_orders").select("status,season_id").eq("player_id",player.id).eq("payload",String(body.orderId??"")).maybeSingle();
      if(error)throw error;
      if(!data)return jsonError("Заказ не найден",404);
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="season_state"||action==="season_pass_claim"||action==="season_premium_claim"||action==="prestige_state"||action==="prestige_claim"){
      const sid=Number(body.seasonId),tier=Number(body.tier),rank=Number(body.rank);
      let args:Record<string,unknown>={p:player.id};
      if(action==="season_pass_claim"||action==="season_premium_claim"){if(!Number.isSafeInteger(sid)||!Number.isSafeInteger(tier))return jsonError("Неверная цель",400);args={...args,sid,t:tier};}
      if(action==="prestige_claim"){if(!Number.isSafeInteger(rank))return jsonError("Неверный ранг",400);args={...args,expected_rank:rank};}
      const {data,error}=await db.rpc(action,args);
      if(error){console.error(action,error.code,error.message);return jsonError("Действие недоступно. Проверь прогресс.",409);}
      const enabled=starsEnabled;
      return Response.json(action==="season_state"?{...data,premium_enabled:enabled}:data?.state?{...data,state:{...data.state,premium_enabled:enabled}}:data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action.startsWith("auction_")){
      const a=typeof body.auctionId==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.auctionId)?body.auctionId:null;
      const price=Number(body.price),g=Number(body.plateId);
      let fn:string,args:Record<string,unknown>={p:player.id};
      if(action==="auction_state")fn=action;
      else if(action==="auction_create"&&Number.isSafeInteger(g)&&Number.isSafeInteger(price)){fn=action;args={...args,g,price};}
      else if(action==="auction_bid"&&a&&Number.isSafeInteger(price)){fn=action;args={...args,a,amount:price};}
      else if(action==="auction_cancel"&&a){fn=action;args={...args,a};}
      else return jsonError("Неверные параметры аукциона",400);
      const {data,error}=await db.rpc(fn,args);
      if(error){console.error("auction action",fn,error.code,error.message);return jsonError(error.code==="P0001"?error.message:"Лот недоступен. Обнови аукцион.",409);}
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action.startsWith("social_")){
      const uuid=(v:unknown)=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)?v:null;
      const code=uuid(body.code),listing=uuid(body.listingId),offer=uuid(body.offerId);
      const give=Number(body.give),want=Number(body.want),op=String(body.op??"");
      let fn:string,args:Record<string,unknown>={p:player.id};
      if(action==="social_state"||action==="social_claim")fn=action;
      else if(action==="social_friend"&&code){fn=action;args={...args,c:code,op};}
      else if(action==="social_refer"&&code){fn=action;args={...args,c:code};}
      else if(action==="social_trade_catalog"&&(code||listing)){fn=action;args={...args,c:code,l:listing};}
      else if(action==="social_trade_propose"||action==="social_trade_decide"){
        const delta=body.cash;
        if(!Number.isSafeInteger(delta)||Math.abs(delta)>1000000)return jsonError("Доплата должна быть от 0 до 1 000 000 ₽",400);
        if(action==="social_trade_propose"){
          const parent=uuid(body.counterId);
          if(!code||!Number.isSafeInteger(give)||give<1||!Number.isSafeInteger(want)||want<1||
            (body.counterId!=null&&!parent))return jsonError("Проверь параметры обмена",400);
          fn="trade_propose";args={...args,c:code,g:give,w:want,delta,parent_id:parent};
        }else{
          if(!offer||!["accept","decline","cancel"].includes(op))return jsonError("Проверь предложение",400);
          fn="trade_decide";args={...args,o:offer,op,confirmed:delta};
        }
      }
      else if(action==="social_trade_offer"&&code&&Number.isSafeInteger(give)&&Number.isSafeInteger(want)){fn=action;args={...args,c:code,g:give,w:want};}
      else if(action==="social_trade_reply"&&offer){fn=action;args={...args,o:offer,op};}
      else return jsonError("Неверные параметры",400);
      const {data,error}=await db.rpc(fn,args);
      if(error?.code==="P0001"&&(fn==="trade_propose"||fn==="trade_decide"))return jsonError(error.message,409);
      if(error){console.error("social action",fn,error.code,error.message);return jsonError("Действие недоступно. Проверь актуальность предложения.",409);}
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="login_streak_state"){
      const {data,error}=await db.rpc("login_streak_state",{p_player_id:player.id});
      if(error) throw error;
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="login_streak_claim"){
      const day=String(body.day??"");
      if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return jsonError("Неверная дата",400);
      const {data,error}=await db.rpc("claim_login_streak",{p_player_id:player.id,p_day:day});
      if(error)return jsonError("Не удалось получить серию входов. Обнови окно.",409);
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="daily_task_state"){
      const {data,error}=await db.rpc("daily_task_state",{p_player_id:player.id});
      if(error) throw error;
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="daily_task_claim"){
      const day=String(body.day??"");
      if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return jsonError("Неверная дата задания",400);
      const {data,error}=await db.rpc("claim_daily_task",{p_player_id:player.id,p_day:day});
      if(error)return jsonError(error.message==="Daily task expired"?"День сменился, обнови задание":"Задание ещё не выполнено или недоступно",409);
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="item_upgrader_state"||action==="item_upgrader_try"){
      const kind=String(body.kind??""),item=String(body.itemId??""),chance=Number(body.chance),rq=String(body.requestId??"");
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if(action==="item_upgrader_try"&&(!["plate","car"].includes(kind)||!(kind==="plate"?/^\d{1,15}$/.test(item):uuid.test(item))||!Number.isInteger(chance)||chance<8||chance>55||!uuid.test(rq)))return jsonError("Неверные параметры апгрейда",400);
      const {data,error}=await db.rpc(action,action==="item_upgrader_state"?{p:player.id}:{p:player.id,k:kind,item,c:chance,rq});
      if(error){console.error("item_upgrader",error.code,error.message);return jsonError(error.message==="Item unavailable"?"Предмет больше недоступен. Обнови список.":"Не удалось выполнить апгрейд. Обнови список.",error.message==="Item unavailable"?409:500);}
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="plate_upgrade_state"){
      const {data,error}=await db.rpc("plate_upgrade_state",{p_player_id:player.id});
      if(error) throw error;
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="plate_upgrade"){
      const id=Number(body.plateId),chance=Number(body.chance),requestId=String(body.requestId??"");
      if(!Number.isSafeInteger(id)||id<1||![7,40,70].includes(chance)||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId))return jsonError("Неверные параметры апгрейда",400);
      const {data,error}=await db.rpc("try_plate_upgrade",{p_player_id:player.id,p_plate_id:id,p_chance:chance,p_request_id:requestId});
      if(error){
        console.error("plate_upgrade failed",error.code,error.message);
        const reason:Record<string,string>={"Plate unavailable":"Номер больше не доступен в гараже.","Plate not eligible or already upgraded":"Номер уже участвовал в апгрейде или не подходит.","Plate is listed":"Сними номер с рынка перед апгрейдом.","Plate is on auction":"Номер выставлен на аукцион."};
        return jsonError(reason[error.message]??"Ошибка апгрейда на сервере. Обнови список.",reason[error.message]?409:500);
      }
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if (action === "shop_state") {
      const [catalog, owned, equipped] = await Promise.all([
        db.from("shop_catalog").select("id,slot,name,price,color,icon,description,slots").eq("active",true).order("price"),
        db.from("shop_owned").select("item_id").eq("player_id",player.id),
        db.from("shop_equipped").select("slot,item_id").eq("player_id",player.id),
      ]);
      if(catalog.error) throw catalog.error;
      if(owned.error) throw owned.error;
      if(equipped.error) throw equipped.error;
      return Response.json({catalog:catalog.data,owned:(owned.data||[]).map(x=>x.item_id),equipped:Object.fromEntries((equipped.data||[]).map(x=>[x.slot,x.item_id])),username:player.username,vault_slots:player.vault_slots,vip_until:player.vip_until,prestige_rank:player.prestige_rank,enabled:starsEnabled},{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="shop_equip"){
      const {data,error}=await db.rpc("shop_equip",{p_player_id:player.id,p_slot:String(body.slot??""),p_item_id:body.itemId===null?null:String(body.itemId??"")});
      if(error) throw error;
      if(!data) return jsonError("Предмет не куплен или не подходит",400);
      return Response.json({ok:true},{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="shop_order_status"){
      const {data,error}=await db.from("shop_orders").select("status,item_id").eq("player_id",player.id).eq("payload",String(body.orderId??"")).maybeSingle();
      if(error) throw error;
      if(!data) return jsonError("Заказ не найден",404);
      return Response.json({status:data.status,item_id:data.item_id},{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="shop_create_invoice"){
      const payload="shop:"+crypto.randomUUID();
      const {data:order,error}=await db.rpc("shop_create_order",{p_player_id:player.id,p_item_id:String(body.itemId??""),p_payload:payload});
      if(error) return jsonError("Товар недоступен или уже приобретён",400);
      const response=await fetch(`https://api.telegram.org/bot${botToken}/createInvoiceLink`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:order.name,description:order.description,payload,currency:"XTR",provider_token:"",prices:[{label:order.name,amount:order.price}]})});
      const invoice=await response.json();
      if(!response.ok||invoice?.ok!==true||typeof invoice.result!=="string") return jsonError("Не удалось создать счёт Stars",502);
      return Response.json({invoice_url:invoice.result,order_id:payload},{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if(action==="car_plate_state"||action==="car_plate_set"){
      const args:Record<string,unknown>={p:player.id};
      if(action==="car_plate_set"){
        const c=String(body.carId??"");
        const g=body.plateId===null?null:Number(body.plateId);
        if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c)||(g!==null&&(!Number.isSafeInteger(g)||g<=0)))return jsonError("Неверный предмет",400);
        args.c=c;args.g=g;
      }
      const {data,error}=await db.rpc(action,args);
      if(error){console.error("car_plate error",error.code,error.message);return jsonError(error.code==="P0001"?error.message:"Не удалось обновить номер",error.code==="P0001"?409:500);}
      const {data:builds,error:buildError}=await db.from("drag_builds").select("car,look,owned,spec").eq("owner",player.id);
      if(buildError)throw buildError;
      const byCar=new Map(builds.map(b=>[b.car,b]));
      for(const car of data.cars)car.build=byCar.get(car.id);
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    // Isolate collection calls from the legacy profile and generation responses.
    if (action === "car_collection") {
      const { data, error } = await db.rpc("get_player_car_collection", { p_player_id: player.id });
      if (error) throw error;
      return Response.json({ ...data, purchase_version: data?.catalog_version === 3 ? 3 : data?.catalog_version === 2 ? 2 : 1, coins: Number(player.coins), stars_enabled: starsEnabled }, { headers: { ...cors, "Cache-Control": "private, no-store, max-age=0" } });
    }

    if (action === "buy_car_container_coins" || action === "car_create_invoice") {
      const rarity = String(body.rarity ?? "");
      if (!["common","rare","epic","legendary"].includes(rarity)) return jsonError("Неизвестный контейнер",400);
      if (body.catalogVersion !== 3) return jsonError("Обнови игру, чтобы увидеть новые машины и шансы",409);

      if (action === "buy_car_container_coins") {
        const requestId = String(body.requestId ?? "");
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId))
          return jsonError("Неверный ID покупки",400);
        const { data,error } = await db.rpc("buy_car_container_coins_v3", {
          p_player_id:player.id,p_rarity:rarity,p_request_id:requestId,
        });
        if (error) throw error;
        // A definitive business failure is returned as JSON, so the client may safely clear the retry key.
        return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
      }
      const payload = "car:" + crypto.randomUUID();
      const {data:price,error:orderError}=await db.rpc("create_car_star_order_v3",{
        p_player_id:player.id,p_rarity:rarity,p_payload:payload,
      });
      if(orderError) throw orderError;
      const names:Record<string,string>={common:"Обычный",rare:"Редкий",epic:"Эпический",legendary:"Легендарный"};
      const response=await fetch(`https://api.telegram.org/bot${botToken}/createInvoiceLink`,{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({title:names[rarity]+" автоконтейнер",description:"Одна случайная машина. Шансы различаются и указаны перед покупкой. Возможны повторы. Без вывода денег.",payload,currency:"XTR",provider_token:"",prices:[{label:"Автоконтейнер",amount:price}]}),
      });
      const invoice=await response.json();
      if(!response.ok || invoice?.ok!==true || typeof invoice.result!=="string"){
        await db.from("car_star_orders").update({status:"cancelled"}).eq("payload",payload).eq("status","pending");
        throw new Error("Не удалось создать счёт Stars");
      }
      return Response.json({invoice_url:invoice.result},{headers:{...cors,"Cache-Control":"private, no-store"}});
    }

    if (action === "open_car_container") {
      const containerId = String(body.containerId ?? "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(containerId))
        return jsonError("Неверный ID контейнера", 400);
      const { data, error } = await db.rpc("open_player_car_container", {
        p_player_id: player.id, p_container_id: containerId,
      });
      if (error) throw error;
      if (!data?.ok) return jsonError("Контейнер не найден", 404);
      return Response.json(data, { headers: { ...cors, "Cache-Control": "private, no-store, max-age=0" } });
    }

    if (action === "apply_progress") {
      return jsonError("Direct progress updates are disabled. Use server-side game actions.", 403);
    }

    if(action==="daily_theme_state"){
      const {data,error}=await db.rpc("daily_theme_state");
      if(error) throw error;
      return Response.json(data,{headers:{...cors,"Cache-Control":"private, no-store"}});
    }
    if (action === "generate") {
      const count = Number(body.count ?? 1);
      const rarity = String(body.rarity ?? "common");
      const plateKind = String(body.plateKind ?? "civilian");
      const region = String(body.region ?? "77");
      const regions = Array.isArray(body.regions)
        ? body.regions.filter((value: unknown) => typeof value === "string" && /^[0-9]{2,3}$/.test(value))
        : [];
      if (!Number.isSafeInteger(count) || count < 1 || count > 10 ||
          !RARITIES.includes(rarity) || !PLATE_KINDS.includes(plateKind) ||
          (region !== "*" && !/^[0-9]{2,3}$/.test(region)) || regions.length === 0) {
        return jsonError("Invalid generation settings", 400);
      }
      const ticket=body.useTicket===true;
      if(ticket&&(count!==1||rarity!=="common"||body.unitCost!==0))return jsonError("Один тикет — одно обычное открытие",400);
      // Legacy clients only know the standard 1,000 ₽ roll.
      if (!ticket && (rarity !== "common" || body.unitCost !== undefined)) {
        const { data: prices, error: priceError } = await db.rpc("spin_prices");
        if (priceError) throw priceError;
        if (!prices?.[rarity] || prices[rarity].cost !== body.unitCost) {
          return jsonError("Цена изменилась. Обнови игру перед открытием.", 409);
        }
      }
      const themeDay=body.themeDay===undefined?null:String(body.themeDay);
      if(themeDay!==null&&!/^\d{4}-\d{2}-\d{2}$/.test(themeDay))return jsonError("Неверная тема дня",400);
      const commonArgs={p_player_id:player.id,p_count:count,p_min_rarity:rarity,p_region:region,p_regions:regions};
      const requestId=String(body.requestId??"");
      if(ticket&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId))return jsonError("Неверный запрос тикета",400);
      const {data,error}=ticket?await db.rpc("generate_ticket_plate",{p:player.id,rq:requestId,k:plateKind,r:region,regions,theme:themeDay}):themeDay?await db.rpc("generate_daily_theme",{...commonArgs,p_day:themeDay}):await db.rpc("generate_player_plates",{...commonArgs,p_plate_kind:plateKind});
      if(ticket&&error){console.error("ticket_roll",error.code,error.message);return jsonError("Тикет недоступен или сезон завершён. Обнови игру.",409);}
      if (error) throw error;
      return Response.json(data, {
        headers: { ...cors, "Cache-Control": "private, no-store, max-age=0" },
      });
    }

    if (action === "save_plate") {
      const plate = String(body.plate || "").trim();
      const rarity = String(body.rarity || "common");
      const plateKind = String(body.plateKind || "civilian");
      if (!plate || plate.length > 40 || !/^[АВЕКМНОРСТУХ0-9CDТ🛴🎒 •]+$/u.test(plate))
        return jsonError("Invalid plate format", 400);
      if (!RARITIES.includes(rarity) || !PLATE_KINDS.includes(plateKind)) {
        return jsonError("Invalid legacy plate data", 400);
      }

      // Legacy device-only plates may be imported for display, but their client-supplied
      // value is untrusted. Assign zero resale value; all new rewards come from generate.
      const { data, error } = await db.from("garage")
        .insert({ player_id: player.id, plate, rarity, reward: 0, plate_kind: plateKind })
        .select("id, plate, rarity, reward, plate_kind, created_at").single();
      if (error) throw error;

      const { data: refreshedPlayer, error: refreshError } = await db.from("players")
        .select("id, telegram_id, username, coins, xp, level, total_plates, achievements, daily_bonus_at, four_hour_bonus_at, luck_until")
        .eq("id", player.id).single();
      if (refreshError) throw refreshError;
      return Response.json({ saved: data, player: refreshedPlayer }, {
        headers: { ...cors, "Cache-Control": "private, no-store, max-age=0" },
      });
    }

    if (action === "claim_seasonal_event") {
      const eventId = String(body.eventId || "");
      if (eventId !== "new_year_2027") return jsonError("Unknown seasonal event", 400);
      const { data, error } = await db.rpc("claim_new_year_2027_event", { p_player_id: player.id });
      if (error) throw error;
      return Response.json(data, { headers: { ...cors, "Cache-Control": "private, no-store, max-age=0" } });
    }

    if (action === "claim_new_year_daily") {
      const eventDay = body.eventDay == null ? null : String(body.eventDay);
      if (eventDay !== null && !/^2026-12-(?:[1-9]|[12][0-9]|3[01])$|^2027-01-(?:0[1-9]|1[0-7])$/.test(eventDay)) {
        return jsonError("Invalid New Year reward day", 400);
      }
      const rpcArgs: Record<string, unknown> = { p_player_id: player.id };
      if (eventDay) rpcArgs.p_event_day = eventDay;
      const { data, error } = await db.rpc("claim_new_year_daily_reward", rpcArgs);
      if (error) throw error;
      return Response.json(data, { headers: { ...cors, "Cache-Control": "private, no-store, max-age=0" } });
    }

    if (action === "vault_add" || action === "vault_remove") {
      const id = Number(body.id);
      if (!Number.isSafeInteger(id) || id <= 0) return jsonError("Invalid saved plate ID", 400);
      const { data, error } = await db.rpc("set_player_vault_plate", {
        p_player_id: player.id, p_plate_id: id, p_in_vault: action === "vault_add",
      });
      if (error) throw error;
      return Response.json({ ok: true, result: data }, { headers: { ...cors, "Cache-Control": "private, no-store, max-age=0" } });
    }

    if (action === "vault_create_invoice") {
      const payload = crypto.randomUUID();
      const { error: orderError } = await db.from("vault_star_orders").insert({
        payload, player_id: player.id, telegram_id: Number(user.id),
        currency: "XTR", total_amount: 119, status: "pending",
      });
      if (orderError) throw orderError;
      const invoiceResponse = await fetch(`https://api.telegram.org/bot${botToken}/createInvoiceLink`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Расширение сейфа",
          description: "Ещё 5 защищённых мест для автомобильных номеров",
          payload,
          currency: "XTR",
          prices: [{ label: "Расширение сейфа +5", amount: 119 }],
        }),
      });
      const invoiceResult = await invoiceResponse.json();
      if (!invoiceResponse.ok || invoiceResult?.ok !== true || typeof invoiceResult.result !== "string") {
        await db.from("vault_star_orders").update({ status: "cancelled" }).eq("payload", payload);
        throw new Error("Не удалось создать счёт Telegram Stars");
      }
      return Response.json({ invoice_url: invoiceResult.result }, { headers: { ...cors, "Cache-Control": "private, no-store, max-age=0" } });
    }

    if (action === "delete_plate") {
      const id = Number(body.id);
      if (!Number.isSafeInteger(id) || id <= 0) return jsonError("Invalid saved plate ID", 400);
      const { data: existingPlate, error: existingError } = await db.from("garage").select("seasonal_event_id, is_vault").eq("id", id).eq("player_id", player.id).maybeSingle();
      if (existingError) throw existingError;
      if (existingPlate?.seasonal_event_id) return jsonError("Коллекционные номера события нельзя удалить", 403);
      if (existingPlate?.is_vault) return jsonError("Сначала извлеки номер из сейфа", 403);
      const { error } = await db.from("garage").delete().eq("id", id).eq("player_id", player.id);
      if (error) throw error;
      return Response.json({ deleted: true }, { headers: cors });
    }

    if (action === "sell_plate") {
      const id = Number(body.id);
      if (!Number.isSafeInteger(id) || id <= 0) return jsonError("Invalid saved plate ID", 400);
      const { data: existingPlate, error: existingError } = await db.from("garage").select("seasonal_event_id, is_vault").eq("id", id).eq("player_id", player.id).maybeSingle();
      if (existingError) throw existingError;
      if (existingPlate?.seasonal_event_id) return jsonError("Коллекционные номера события нельзя продать", 403);
      if (existingPlate?.is_vault) return jsonError("Номер находится в сейфе и защищён от продажи", 403);
      const { data, error } = await db.rpc("sell_player_plate", {
        p_player_id: player.id,
        p_plate_id: id,
      });
      if (error) throw error;
      return Response.json({ player: data }, {
        headers: { ...cors, "Cache-Control": "private, no-store, max-age=0" },
      });
    }

    if (action === "activate_luck") {
      const { data, error } = await db.rpc("activate_player_luck", { p_player_id: player.id });
      if (error) throw error;
      return Response.json(data, {
        headers: { ...cors, "Cache-Control": "private, no-store, max-age=0" },
      });
    }

    if (action === "daily_bonus" || action === "four_hour_bonus") {
      const rpcName = action === "daily_bonus" ? "claim_daily_bonus" : "claim_four_hour_bonus";
      const { data, error } = await db.rpc(rpcName, { p_player_id: player.id });
      if (error) throw error;
      const { data: refreshed, error: refreshError } = await db.from("players")
        .select("id, telegram_id, username, coins, xp, level, total_plates, achievements, daily_bonus_at, four_hour_bonus_at, luck_until")
        .eq("id", player.id).single();
      if (refreshError) throw refreshError;
      // Normalize the RPC result and derive the cooldown timestamp from the
      // refreshed database row if an older deployed SQL function omits it.
      const bonusResult = data && typeof data === "object"
        ? data as { claimed?: boolean; reward?: number; next_available_at?: string | null }
        : {};
      const cooldownMs = action === "daily_bonus" ? 24 * 60 * 60 * 1000 : 4 * 60 * 60 * 1000;
      const bonusAt = action === "daily_bonus" ? refreshed.daily_bonus_at : refreshed.four_hour_bonus_at;
      const nextAvailableAt = bonusResult.next_available_at
        ?? (bonusAt ? new Date(new Date(bonusAt).getTime() + cooldownMs).toISOString() : null);
      if (!nextAvailableAt) {
        throw new Error("Bonus cooldown timestamp is missing from the database response");
      }
      return Response.json({
        claimed: bonusResult.claimed === true,
        reward: Number(bonusResult.reward ?? 0),
        next_available_at: nextAvailableAt,
        player: refreshed,
      }, {
        headers: { ...cors, "Cache-Control": "private, no-store, max-age=0" },
      });
    }

    return jsonError("Unknown action", 400);
  } catch (err) {
    const details = err && typeof err === "object"
      ? err as { message?: unknown; details?: unknown; hint?: unknown; code?: unknown }
      : null;
    const message = err instanceof Error
      ? err.message
      : typeof details?.message === "string"
        ? details.message
        : "Request failed";
    console.error("game-api error", {
      action,
      duration_ms: Date.now() - startedAt,
      message,
      code: details?.code,
      details: details?.details,
      hint: details?.hint,
    });

    const authErrors = new Set([
      "Invalid Telegram initData",
      "Expired Telegram initData",
      "Telegram signature mismatch",
      "Telegram user is missing",
      "Telegram user ID is missing",
    ]);
    const status = authErrors.has(message) ? 401 : err instanceof SyntaxError ? 400 : 500;
    // Keep database and configuration internals in server logs, not in client responses.
    return jsonError(status === 500 ? "Внутренняя ошибка сервера. Проверь журналы game-api." : message, status);
  }
});
