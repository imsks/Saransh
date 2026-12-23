// Saransh's service worker. It makes the site installable and shows an offline
// page when a navigation cannot reach the network. It caches nothing: stories,
// sign-in and the reader's deck always come from the network.

const OFFLINE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Offline | Saransh</title>
<style>
  :root { color-scheme: light dark; --paper: #eeedea; --ink: #0f1419; --muted: #6b6862; }
  @media (prefers-color-scheme: dark) { :root { --paper: #191816; --ink: #e6e4df; --muted: #8e8a82; } }
  body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; align-items: center;
    justify-content: center; gap: 16px; padding: 0 30px; text-align: center; background: var(--paper);
    color: var(--ink); font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
  h1 { margin: 0; font-family: Georgia, serif; font-size: 28px; }
  p { margin: 0; max-width: 300px; line-height: 1.6; color: var(--muted); }
  button { min-height: 48px; padding: 0 22px; border: 0; border-radius: 12px; background: var(--ink);
    color: var(--paper); font: 600 15px system-ui, sans-serif; cursor: pointer; }
</style>
</head>
<body>
<h1>You're offline</h1>
<p>Saransh needs a connection to bring you today's stories.</p>
<button type="button" onclick="location.reload()">Try again</button>
</body>
</html>`;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(OFFLINE_HTML, {
          status: 503,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
    ),
  );
});
