module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.status(405).send("GET required");
    return;
  }

  const token = typeof req.query.token === "string" ? req.query.token : "";
  if (!/^[0-9a-f-]{36}$/i.test(token)) {
    res.status(404).send("Витрина не найдена");
    return;
  }

  const upstreamUrl = new URL("https://gudimsstrxjfoawmggab.supabase.co/functions/v1/vault-public");
  upstreamUrl.searchParams.set("token", token);

  try {
    const upstream = await fetch(upstreamUrl.toString(), {
      method: "GET",
      headers: { Accept: "text/html" },
      cache: "no-store",
    });
    const body = await upstream.text();

    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("X-Content-Type-Options", "nosniff");

    if (!upstream.ok) {
      res.status(upstream.status).setHeader("Content-Type", "text/plain; charset=utf-8");
      res.send(body || "Не удалось загрузить витрину");
      return;
    }

    res.status(200);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(body);
  } catch (error) {
    console.error("public vault proxy error", error);
    res.status(502).setHeader("Content-Type", "text/plain; charset=utf-8");
    res.send("Не удалось загрузить витрину");
  }
};
