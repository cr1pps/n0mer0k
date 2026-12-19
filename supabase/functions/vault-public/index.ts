import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method !== "GET") return Response.json({ error: "GET required" }, { status: 405 });
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!/^[0-9a-f-]{36}$/i.test(token)) return Response.json({ error: "Витрина не найдена" }, { status: 404 });
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    if (!url || !keys.default) throw new Error("Server secrets are not configured");
    const db = createClient(url, keys.default, { auth: { persistSession: false } });
    const { data: owner, error: ownerError } = await db.from("players")
      .select("id, vault_public")
      .eq("vault_public_token", token)
      .eq("vault_public", true)
      .maybeSingle();
    if (ownerError) throw ownerError;
    if (!owner) return Response.json({ error: "Публичная витрина выключена или не найдена" }, { status: 404 });
    const { data: plates, error } = await db.from("garage")
      .select("plate, rarity, plate_kind, created_at")
      .eq("player_id", owner.id)
      .eq("is_vault", true)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return Response.json({ plates: plates || [] }, {
      headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=60" },
    });
  } catch (error) {
    console.error("vault-public error", error);
    return Response.json({ error: "Не удалось загрузить витрину" }, { status: 500 });
  }
});
