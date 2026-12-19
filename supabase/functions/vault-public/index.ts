Deno.serve(() => new Response("Публичная витрина отключена", {
  status: 410,
  headers: {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  },
}));
