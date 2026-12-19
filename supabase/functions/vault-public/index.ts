import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function escapeHtml(value: unknown): string {
  const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value ?? "").replace(/[&<>"']/g, (char) => entities[char] || char);
}

Deno.serve(async (req) => {
  if (req.method !== "GET") return new Response("GET required", { status: 405 });
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!/^[0-9a-f-]{36}$/i.test(token)) return new Response("Витрина не найдена", { status: 404 });
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    if (!url || !keys.default) throw new Error("Server secrets are not configured");
    const db = createClient(url, keys.default, { auth: { persistSession: false } });
    const { data: owner, error: ownerError } = await db.from("players")
      .select("id")
      .eq("vault_public_token", token)
      .eq("vault_public", true)
      .maybeSingle();
    if (ownerError) throw ownerError;
    if (!owner) return new Response("Публичная витрина выключена или не найдена", { status: 404 });
    const { data: plates, error } = await db.from("garage")
      .select("plate, rarity, plate_kind")
      .eq("player_id", owner.id)
      .eq("is_vault", true)
      .order("created_at", { ascending: false });
    if (error) throw error;

    const cards = (plates || []).map((item: { plate: string; rarity: string; plate_kind: string }) =>
      `<article class="plate"><div class="plate-value">${escapeHtml(item.plate)}</div><div class="plate-meta">${escapeHtml(item.rarity)} · ${escapeHtml(item.plate_kind)}</div></article>`
    ).join("");
    const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Витрина N0MEROK</title><style>
      *{box-sizing:border-box}body{margin:0;min-height:100vh;padding:32px 16px;color:#f5f7fb;font:15px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:radial-gradient(ellipse at 15% 0%,#343b80 0,transparent 42%),#080b12}
      main{width:min(100%,620px);margin:0 auto}.brand{color:#aeb8ff;font-size:11px;font-weight:900;letter-spacing:3px}.title{margin:10px 0 6px;font-size:30px;font-weight:900;letter-spacing:-1px}.note{margin:0 0 22px;color:#9aa6bd;font-size:13px}
      .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}.plate{padding:18px;border:1px solid #ffffff20;border-radius:17px;background:linear-gradient(145deg,#1a2340,#101725);box-shadow:0 12px 30px #0004}
      .plate-value{padding:12px 8px;border:3px solid #d5dbe4;border-radius:8px;background:#f4f6f8;color:#101827;text-align:center;font-size:25px;font-weight:950;letter-spacing:2px}.plate-meta{margin-top:10px;color:#9ba9bd;font-size:10px;text-align:center;text-transform:uppercase;letter-spacing:1px}
      .empty{padding:24px;border:1px solid #ffffff20;border-radius:16px;color:#9ba9bd;text-align:center;background:#111827}.footer{margin-top:28px;color:#69758c;font-size:10px;text-align:center;letter-spacing:2px}
    </style></head><body><main><div class="brand">N0MEROK · PLAYER SHOWCASE</div><h1 class="title">Сейф игрока</h1><p class="note">Номера, которыми владелец решил поделиться.</p><section class="grid">${cards || '<div class="empty">В сейфе пока нет открытых номеров.</div>'}</section><div class="footer">N0MEROK · ПУБЛИЧНАЯ ВИТРИНА</div></main></body></html>`;
    return new Response(html, {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=60", "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    console.error("vault-public error", error);
    return new Response("Не удалось загрузить витрину", { status: 500 });
  }
});
