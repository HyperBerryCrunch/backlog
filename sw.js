// Opens Back(log) with no signal. The version comes from web-tools/stamp.mjs.
const version = "fc77e846eb";
const shell = `backlog-shell-${version}`, pictures = "backlog-art-1";
const files = ["./", "styles.css", "opening.css", "app.js", "core.js", "exercises.js", "dom.js", "art.js", "quote.js", "store.js", "capture.js", "edit.js", "fields.js", "pages.css", "muscles.js", "progress.js", "popup.js", "views.js", "manifest.json"];

self.addEventListener("install", (e) => e.waitUntil((async () => {
  const cache = await caches.open(shell);
  await cache.addAll(files.map((f) => new Request(f, { cache: "reload" })));
  await self.skipWaiting();
})()));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("backlog-") && k !== shell && k !== pictures) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url), scope = new URL(self.registration.scope);
  if (e.request.method !== "GET" || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const path = url.pathname.slice(scope.pathname.length);
  if (path === "" || path === "index.html" || files.includes(path)) {
    e.respondWith(caches.open(shell).then(async (c) => (await c.match(new URL(path === "index.html" ? "./" : path || "./", scope))) ?? fetch(e.request)));
  } else if (/^art\/[\w-]+\.tween$/.test(path)) {
    e.respondWith(caches.open(pictures).then(async (c) => {
      const kept = await c.match(e.request);
      if (kept) return kept;
      const fresh = await fetch(e.request);
      if (fresh.ok) e.waitUntil(c.put(e.request, fresh.clone()).catch(() => {}));
      return fresh;
    }));
  }
});
