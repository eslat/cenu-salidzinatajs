// CenuRadars Worker: atdod statisko lapu un apstrādā saziņas formu.
// POST /api/contact            – jauna ziņa (glabājas KV "MSGS")
// GET  /api/messages            – visas ziņas (galvenē X-Admin-Key)
// DELETE /api/messages/<id>     – dzēst ziņu (galvenē X-Admin-Key)
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const clip = (v, n) => String(v ?? "").trim().slice(0, n);

async function sha256(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function isAdmin(req, env) {
  const k = (req.headers.get("x-admin-key") || "").replace(/\s+/g, "").toLowerCase();
  return k.length >= 16 && env.ADMIN_HASH && (await sha256(k)) === env.ADMIN_HASH;
}

async function contact(req, env) {
  let b;
  try { b = await req.json(); } catch { return json({ error: "Nederīgi dati" }, 400); }
  if (b.website) return json({ ok: true }); // slazds robotiem (slēpts lauks)
  const msg = {
    name: clip(b.name, 100), company: clip(b.company, 150), contact: clip(b.contact, 150),
    topic: clip(b.topic, 60), message: clip(b.message, 3000),
  };
  if (!msg.contact || !msg.message) return json({ error: "Lūdzu, ieraksti kontaktu un ziņu." }, 400);
  // ne vairāk kā 5 ziņas stundā no vienas adreses
  const ip = req.headers.get("cf-connecting-ip") || "?";
  const rk = `rl:${await sha256(ip)}`;
  const n = +(await env.MSGS.get(rk)) || 0;
  if (n >= 5) return json({ error: "Pārāk daudz ziņu. Pamēģini vēlāk." }, 429);
  await env.MSGS.put(rk, String(n + 1), { expirationTtl: 3600 });
  const at = new Date().toISOString();
  const id = `msg:${at}:${crypto.randomUUID().slice(0, 8)}`;
  await env.MSGS.put(id, JSON.stringify({ ...msg, at, country: req.cf?.country || null }));
  return json({ ok: true });
}

async function list(env) {
  const out = [];
  let cursor;
  do {
    const r = await env.MSGS.list({ prefix: "msg:", cursor });
    for (const k of r.keys) { const v = await env.MSGS.get(k.name); if (v) out.push({ id: k.name, ...JSON.parse(v) }); }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return out.sort((a, b) => (a.at < b.at ? 1 : -1));
}

export default {
  // Cenu atjaunošana: GitHub grafiks bieži neiedarbojas, tāpēc Cloudflare ik pēc 30 min palaiž scrape.yml.
  // Vajag noslēpumu GH_TOKEN (fine-grained, tikai šim repozitorijam, Actions: Read and write). Bez tā nedara neko.
  async scheduled(ev, env, ctx) {
    if (!env.GH_TOKEN) return;
    ctx.waitUntil(fetch("https://api.github.com/repos/eslat/cenu-salidzinatajs/actions/workflows/scrape.yml/dispatches", {
      method: "POST",
      headers: { authorization: `Bearer ${env.GH_TOKEN}`, accept: "application/vnd.github+json", "user-agent": "cenuradars-cron", "x-github-api-version": "2022-11-28" },
      body: JSON.stringify({ ref: "main" }),
    }).then((r) => { if (!r.ok) console.log("dispatch failed", r.status); }));
  },
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/api/contact" && req.method === "POST") return contact(req, env);
    if (url.pathname === "/api/messages" && req.method === "GET") {
      if (!(await isAdmin(req, env))) return json({ error: "Nepareiza atslēga" }, 401);
      return json({ messages: await list(env) });
    }
    if (url.pathname.startsWith("/api/messages/") && req.method === "DELETE") {
      if (!(await isAdmin(req, env))) return json({ error: "Nepareiza atslēga" }, 401);
      const id = decodeURIComponent(url.pathname.slice("/api/messages/".length));
      if (!id.startsWith("msg:")) return json({ error: "Nav atrasts" }, 404);
      await env.MSGS.delete(id);
      return json({ ok: true });
    }
    if (url.pathname.startsWith("/api/")) return json({ error: "Nav atrasts" }, 404);
    return env.ASSETS.fetch(req);
  },
};
