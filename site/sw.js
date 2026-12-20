// CenuRadars service worker: tikai paziņojumiem (lapu nekešo).
// Push ziņa atnāk tukša; saturu paņemam no servera pēc šīs ierīces abonementa.
const hash = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, "0")).join("");
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  e.waitUntil((async () => {
    const sub = await self.registration.pushManager.getSubscription();
    let msgs = [];
    if (sub) { try { msgs = (await (await fetch(`/api/push-msgs?e=${await hash(sub.endpoint)}`, { cache: "no-store" })).json()).msgs || []; } catch (err) { /* tīkls */ } }
    if (!msgs.length) msgs = [{ title: "CenuRadars", body: "Ir jaunumi par precēm, kurām seko.", url: "/" }];
    for (const m of msgs) await self.registration.showNotification(m.title, { body: m.body, icon: "/img/icon-192.png", badge: "/img/icon-192.png", data: { url: m.url || "/" }, tag: m.tag || undefined });
  })());
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/", self.location.origin).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) if (c.url.startsWith(self.location.origin)) { await c.focus(); return c.navigate(url); }
    return self.clients.openWindow(url);
  })());
});
