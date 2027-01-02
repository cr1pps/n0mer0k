
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const encoder = new TextEncoder();

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...cors,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function hmac(key: Uint8Array, value: string) {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  return new Uint8Array(
    await crypto.subtle.sign(
      "HMAC",
      cryptoKey,
      encoder.encode(value),
    ),
  );
}

async function verifyTelegram(
  initData: string,
  botToken: string
) {
  const params = new URLSearchParams(initData);

  const hash = params.get("hash");
  const authDate = Number(params.get("auth_date"));
  const user = params.get("user");

  if (!hash || !user || !Number.isFinite(authDate)) {
    throw new Error("Invalid Telegram data");
  }

  const now = Math.floor(Date.now() / 1000);

  if (authDate > now + 60 || now - authDate > 86400) {
    throw new Error("Telegram session expired");
  }

  params.delete("hash");

  const checkString = [...params.entries()]
    .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secret = await hmac(
    encoder.encode("WebAppData"),
    botToken,
  );

  const calculated = await hmac(secret, checkString);

  const expected = [...calculated]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  if (!/^[a-f0-9]{64}$/.test(hash)) {
    throw new Error("Invalid Telegram signature");
  }

  let diff = 0;

  for (let i = 0; i < 64; i++) {
    diff |= expected.charCodeAt(i) ^ hash.charCodeAt(i);
  }

  if (diff !== 0) {
    throw new Error("Telegram signature mismatch");
  }

  const telegramUser = JSON.parse(user);

  if (
    !Number.isSafeInteger(telegramUser.id) ||
    telegramUser.id <= 0
  ) {
    throw new Error("Invalid Telegram user");
  }

  return telegramUser;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const body = await req.json();

    const botToken =
      Deno.env.get("TELEGRAM_BOT_TOKEN") ||
      Deno.env.get("BOT_TOKEN");

    const url = Deno.env.get("SUPABASE_URL");

    const serviceKey =
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!botToken || !url || !serviceKey) {
      return json(
        { error: "Server configuration error" },
        500
      );
    }

    let telegramUser;

    try {
      telegramUser = await verifyTelegram(
        String(body.initData || ""),
        botToken,
      );
    } catch {
      return json({
        error: "Ошибка авторизации Telegram",
      }, 401);
    }

    const supabase = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data: player, error: playerError } =
      await supabase
        .from("players")
        .select("id, coins")
        .eq("telegram_id", telegramUser.id)
        .single();

    if (playerError || !player) {
      return json({
        error: "Игрок не найден",
      }, 404);
    }

    let result;

    switch (body.action) {
      case "fortune_state":
      case "fortune_spin": {
        const {data,error}=await supabase.rpc("fortune_wheel",{
          p:player.id,spin:body.action==="fortune_spin"
        });
        if(error)return json({error:"Не удалось обновить колесо. Проверь результат ещё раз."},503);
        return json({success:true,data});
      }
      case "expedition": {
        const {op,target,hours}=body;
        if(!["state","start","claim"].includes(op) ||
           (op!=="state" && (typeof target!=="string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(target))) ||
           (op==="start" && ![1,4,8,12].includes(hours)))
          return json({error:"Проверь маршрут и автомобиль"},400);
        const {data,error}=await supabase.rpc("car_expedition",{
          p:player.id,op,target:op==="state"?null:target,duration:op==="start"?hours:null
        });
        if(error){
          const reasons:Record<string,string>={
            trip_exists:"Сначала заверши предыдущую экспедицию",
            trip_unavailable:"Машина недоступна. Проверь коллекцию",
            trip_racing:"Сначала заверши гонку",
            trip_early:"Машина ещё в пути",
            trip_gone:"Эта экспедиция уже закрыта"
          };
          return json({error:reasons[error.message]??"Не удалось обновить экспедицию"},409);
        }
        return json({success:true,data});
      }
      case "sell_car": {
        if (typeof body.itemId !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(body.itemId)
          || !Number.isSafeInteger(body.expected) || body.expected < 1)
          return json({error:"Проверь автомобиль и цену"},400);
        const {data,error}=await supabase.rpc("sell_owned_car",{
          p:player.id,unit:body.itemId,expected:body.expected
        });
        if(error){
          const messages:Record<string,string>={
            "Машина в экспедиции":"Машина в экспедиции",
            locked:"Сезонная защита машины ещё действует",
            listed:"Сначала сними машину с рынка",
            racing:"Сначала заверши заезд",
            unavailable:"Машина недоступна. Обнови коллекцию",
            price:"Цена изменилась. Перезапусти игру"
          };
          return json({error:messages[error.message]??"Не удалось продать машину. Проверь коллекцию"},409);
        }
        return json({success:true,data});
      }

      case "night_state":
      case "night_buy": {
        const buying=body.action==="night_buy";
        const {slot,period,plate,price}=body;
        if(buying&&(!Number.isInteger(slot)||slot<1||slot>6||typeof period!=="string"||
          !/^\d{10}$/.test(period)||typeof plate!=="string"||plate.length>16||
          !Number.isSafeInteger(price)||price<=0))return json({success:false,error:"Проверь предложение"},400);
        const {data,error}=await supabase.rpc("night_market",{
          p:player.id,wanted:buying?slot:null,expected:buying?period:null,
          item:buying?plate:null,quote:buying?price:null
        });
        if(error)return json({success:false,error:error.code==="P0001"?error.message:"Не удалось обновить ночной рынок"},409);
        return json({success:true,data});
      }
      case "wallet": {
        const {data,error}=await supabase.from("market_wallets").select("balance").eq("player_id",player.id).maybeSingle();
        if(error) throw error;
        return json({success:true,data:data?.balance ?? 0});
      }
      case "starStatus": {
        const {data,error}=await supabase.from("market_orders").select("charge").eq("buyer",player.id).eq("payload",String(body.payload)).single();
        if(error) throw error;
        return json({success:true,data:!!data.charge});
      }
      case "payWallet": {
        result=await supabase.rpc("market_star_sale",{p_player_id:player.id,p_listing_id:String(body.listingId)});
        if(!result.error && result.data!==true) return json({error:"Лот занят или уже продан"},409);
        break;
      }
      case "starInvoice": {
        const {data,error}=await supabase.rpc("market_star_invoice",{p_player_id:player.id,p_listing_id:String(body.listingId)});
        if(error) return json({error:error.message==="Rate limit"?"Повтори через минуту":"Лот занят или уже продан"},409);
        const invoice=await fetch("https://api.telegram.org/bot"+botToken+"/createInvoiceLink",{
          method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({title:data.title,description:"Покупка предмета на рынке N0MEROK",payload:data.payload,provider_token:"",currency:"XTR",prices:[{label:"Покупка",amount:data.amount}]})
        });
        const link=await invoice.json();
        if(!link.ok) return json({error:"Telegram не создал счёт"},502);
        return json({success:true,data:{url:link.result,payload:data.payload}});
      }
      case "inventory": {
        const inventory = await supabase.rpc(
          "market_get_owned_cars",
          {
            p_player_id: player.id,
          }
        );

        if (inventory.error) {
          return json({
            success: false,
            error: inventory.error.message,
          });
        }

        return json({
          success: true,
          data: inventory.data,
        });
      }

      case "save_profile": {
        const {model,selected,badge,showPublic}=body;
        if((model!==null&&(typeof model!=="string"||model.length>100))||
           !Array.isArray(selected)||selected.length>3||!selected.every(id=>Number.isSafeInteger(id)&&id>0)||
           typeof badge!=="string"||badge.length>32||typeof showPublic!=="boolean")
          return json({success:false,error:"Проверь настройки витрины"},400);
        const {data,error}=await supabase.rpc("save_collector_profile",{
          p:player.id,model,selected,badge,show_public:showPublic
        });
        if(error)return json({success:false,error:error.code==="P0001"?error.message:"Не удалось сохранить витрину"},409);
        return json({success:true,data});
      }

      case "profile": {
        const profile = await supabase.rpc(
          "market_get_profile",
          {
            p_player_id: player.id,
            p_listing_id: body.listingId ?? null,
          }
        );

        if (profile.error) {
          return json({
            success: false,
            error: profile.error.message,
          });
        }

        return json({
          success: true,
          data: profile.data,
        });
      }

      case "list": {
        const itemType = body.itemType || "plate";

        if (!["plate", "car"].includes(itemType)) {
          return json({
            error: "Неверный тип предмета",
          }, 400);
        }

        result = await supabase.rpc(
          body.v2===true ? "market_list_v2" : "market_get_listings",
          {
            p_player_id: player.id,
            p_item_type: itemType,
            ...(body.v2===true?{p_stars:body.stars===true}:{}),
            p_search: String(body.search || "").slice(0, 100),
            p_rarity: body.rarity || null,
            p_sort: body.sort || "newest",
            p_mine: body.mine === true,
            p_limit: 30,
            p_offset: Math.max(
              0,
              Math.min(
                100000,
                Math.floor(Number(body.offset) || 0),
              ),
            ),
          },
        );

        break;
      }

      case "create": {
        const price = Number(body.price);

        if (
          !Number.isSafeInteger(price) ||
          price < 1 || (body.stars===true && (price%10!==0 || price>10000)) ||
          price > 1000000000000
        ) {
          return json({
            error: "Некорректная цена",
          }, 400);
        }

        if (!["plate", "car"].includes(body.itemType)) {
          return json({
            error: "Неверный тип предмета",
          }, 400);
        }

        result = await supabase.rpc(
          body.stars===true ? "market_star_create" : "market_create_listing",
          {
            p_player_id: player.id,
            p_item_type: body.itemType,
            p_item_id: String(body.itemId),
            p_price: price,
          },
        );

        break;
      }

      case "buy": {
        result = await supabase.rpc(
          "market_buy_listing",
          {
            p_player_id: player.id,
            p_listing_id: String(body.listingId),
          },
        );

        break;
      }

      case "cancel": {
        result = await supabase.rpc(
          "market_cancel_listing",
          {
            p_player_id: player.id,
            p_listing_id: String(body.listingId),
          },
        );

        break;
      }

      default:
        return json({
          error: "Неизвестное действие",
        }, 400);
    }

    if (result.error) {
      const errors: Record<string, string> = {
        "Insufficient funds": "Недостаточно средств",
        "Listing unavailable": "Предмет уже недоступен",
        "Invalid buyer": "Нельзя купить свой предмет",
        "Plate is in vault": "Номер находится в сейфе",
        "Container not opened": "Контейнер не открыт",
        "Plate not found": "Номер не найден",
        "Car not found": "Автомобиль не найден",
        "Машина в экспедиции":"Машина в экспедиции",
        "Listing not found or already closed":
          "Лот оплачивается или уже закрыт",
      };

      console.error("Market RPC:", result.error.code);

      return json({
        error: result.error.code === "23505"
          ? "Предмет уже выставлен на рынок"
          : errors[result.error.message] ||
            "Не удалось выполнить операцию",
      }, 400);
    }

    return json({
      success: true,
      data: result.data,
    });

  } catch {
    return json({
      error: "Ошибка сервера рынка",
    }, 500);
  }
});
