// Keep shop data online only. Never cache sessions or intercept transactions.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.mode !== "navigate") return;

  const { origin, pathname } = new URL(request.url);
  if (origin !== self.location.origin) return;
  if (pathname !== "/login" && pathname !== "/app" && !pathname.startsWith("/app/")) return;

  event.respondWith(fetch(request).catch(() => new Response(`<!doctype html>
<html lang="my">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>EasyPOS</title>
<style>
  body { margin:0; min-height:100svh; display:grid; place-items:center; text-align:center;
    background:#faf8f6; color:#280814; font:16px/1.9 system-ui,sans-serif }
  main { padding:24px }
  strong { color:#c2164f; font-size:24px }
  a { display:inline-block; padding:10px 24px; border-radius:32px; background:#c2164f;
    color:white; text-decoration:none }
</style>
<main>
  <strong>EasyPOS</strong>
  <p>ချိတ်ဆက်လို့ မရသေးပါ။<br>အင်တာနက်လိုင်း စစ်ပြီး ပြန်စမ်းပါ။</p>
  <a href="">ပြန်စမ်းမယ်</a>
</main>
</html>`, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  })));
});
