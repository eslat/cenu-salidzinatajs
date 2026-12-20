// CenuRadars Worker: atdod statisko lapu un apstrādā saziņas formu.
// POST /api/contact            – jauna ziņa (glabājas KV "MSGS")
// GET  /api/messages            – visas ziņas (galvenē X-Admin-Key)
// DELETE /api/messages/<id>     – dzēst ziņu (galvenē X-Admin-Key)
// POST /api/watch               – "Paziņot, kad pieejams" (e-pasts un/vai telefons; glabājas KV ar priedēkli "w:")
// GET  /api/unwatch?id=&t=      – atteikties no paziņojuma (saite katrā ziņā)
// GET  /api/vapid               – pārlūka paziņojumu (web push) publiskā atslēga; atslēgu pāri izveido pats un glabā KV
// GET  /api/push-msgs?e=<hash>  – service worker paņem savas ziņas (push atnāk tukšs, bez šifrēšanas)
// Sūtīšana notiek cron laikā caur Brevo, ja ir noslēpums BREVO_KEY (+ MAIL_FROM e-pastiem, SMS_SENDER īsziņām). Bez tiem nesūta neko.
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

const SITE = "https://cenu-salidzinatajs.cepumstv1.workers.dev";
const eurTxt = (v) => `${Number(v).toFixed(2).replace(".", ",")} €`;

// ---- web push (VAPID, bez maksas): ziņa tiek nolikta KV, ierīcei aizsūta tukšu "pamodinājumu" ----
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function vapid(env) {
  const v = await env.MSGS.get("vapid");
  if (v) return JSON.parse(v);
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const out = { pub: b64u(await crypto.subtle.exportKey("raw", kp.publicKey)), jwk: await crypto.subtle.exportKey("jwk", kp.privateKey) };
  await env.MSGS.put("vapid", JSON.stringify(out));
  return out;
}
async function sendPush(env, sub, msg) {
  if (!sub || !sub.endpoint) return false;
  const k = `pm:${await sha256(sub.endpoint)}`;
  const q = JSON.parse((await env.MSGS.get(k)) || "[]").slice(-9);
  q.push(msg);
  await env.MSGS.put(k, JSON.stringify(q), { expirationTtl: 7 * 86400 });
  const v = await vapid(env), aud = new URL(sub.endpoint).origin;
  const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = `${enc({ typ: "JWT", alg: "ES256" })}.${enc({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE })}`;
  const key = await crypto.subtle.importKey("jwk", v.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(unsigned));
  const r = await fetch(sub.endpoint, { method: "POST", headers: { TTL: "86400", Urgency: "normal", Authorization: `vapid t=${unsigned}.${b64u(sig)}, k=${v.pub}`, "Content-Length": "0" } });
  if (!r.ok) console.log("push failed", r.status);
  return r.ok ? true : r.status === 404 || r.status === 410 ? "gone" : false;
}
async function pushMsgs(url, env) {
  const e = (url.searchParams.get("e") || "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(e)) return json({ msgs: [] });
  const k = `pm:${e}`, v = await env.MSGS.get(k);
  if (v) await env.MSGS.delete(k);
  return json({ msgs: v ? JSON.parse(v) : [] });
}

async function watch(req, env) {
  let b;
  try { b = await req.json(); } catch { return json({ error: "Nederīgi dati" }, 400); }
  if (b.website) return json({ ok: true });
  const email = clip(b.email, 150).toLowerCase(), phone = clip(b.phone, 20).replace(/[^\d+]/g, "");
  const push = b.push && typeof b.push.endpoint === "string" && /^https:\/\//.test(b.push.endpoint) && b.push.endpoint.length < 1000 ? { endpoint: b.push.endpoint } : null;
  if (!email && !phone && !push) return json({ error: "Ieraksti e-pastu vai telefona numuru." }, 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "E-pasta adrese izskatās nepareiza." }, 400);
  if (phone && !/^\+?\d{8,15}$/.test(phone)) return json({ error: "Telefona numurs izskatās nepareizs." }, 400);
  const url = clip(b.url, 500);
  if (!/^https:\/\//.test(url)) return json({ error: "Nederīgi dati" }, 400);
  const ip = req.headers.get("cf-connecting-ip") || "?";
  const rk = `rlw:${await sha256(ip)}`;
  const n = +(await env.MSGS.get(rk)) || 0;
  if (n >= 10) return json({ error: "Pārāk daudz pieteikumu. Pamēģini vēlāk." }, 429);
  await env.MSGS.put(rk, String(n + 1), { expirationTtl: 3600 });
  const id = `w:${crypto.randomUUID()}`, tok = crypto.randomUUID().replace(/-/g, "");
  const w = { email, phone: phone ? (phone.startsWith("+") ? phone : phone.length === 8 ? `+371${phone}` : `+${phone}`) : "", url, shop: clip(b.shop, 30), cat: clip(b.cat, 40), key: clip(b.key, 200),
    name: clip(b.name, 200), price: Number(b.price) || null, at: new Date().toISOString(), tok, push, page: `/#/p/${clip(b.cat, 40)}/${clip(b.key, 200)}` };
  // viena ierīce vienai precei – tikai viens pieteikums
  if (push) { w.dk = `wd:${await sha256(push.endpoint + "|" + url)}`; if (await env.MSGS.get(w.dk)) return json({ ok: true, dup: true }); await env.MSGS.put(w.dk, "1", { expirationTtl: 60 * 60 * 24 * 180 }); }
  await env.MSGS.put(id, JSON.stringify(w), { expirationTtl: 60 * 60 * 24 * 180 }); // pusgadu
  return json({ ok: true });
}

async function unwatch(url, env) {
  const id = url.searchParams.get("id") || "", t = url.searchParams.get("t") || "";
  const v = id.startsWith("w:") && (await env.MSGS.get(id));
  const page = (msg) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>CenuRadars</title><body style="font:20px system-ui;padding:40px;max-width:600px;margin:auto"><p>${msg}</p><p><a href="/">Uz CenuRadars</a></p>`, { headers: { "content-type": "text/html; charset=utf-8" } });
  if (!v || JSON.parse(v).tok !== t) return page("Šis paziņojums jau ir atcelts.");
  await env.MSGS.delete(id);
  const dk = JSON.parse(v).dk; if (dk) await env.MSGS.delete(dk);
  return page("Paziņojums atcelts. Vairs nerakstīsim.");
}

// dienas limits (Brevo bezmaksas: 300 e-pasti dienā). Kas nepaspēj šodien, paliek rindā un aiziet nākamajā dienā.
const dayKey = () => `sent:${new Date().toISOString().slice(0, 10)}`;
async function quotaLeft(env) { return (+(env.DAILY_LIMIT || 290)) - (+(await env.MSGS.get(dayKey())) || 0); }
async function countSent(env) { const k = dayKey(); await env.MSGS.put(k, String((+(await env.MSGS.get(k)) || 0) + 1), { expirationTtl: 172800 }); }
async function sendMail(env, to, subject, text) {
  if (!env.BREVO_KEY || !env.MAIL_FROM || !to || (await quotaLeft(env)) <= 0) return false;
  const r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": env.BREVO_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { email: env.MAIL_FROM, name: "CenuRadars" }, to: [{ email: to }], subject, textContent: text }) });
  if (!r.ok) console.log("mail failed", r.status); else await countSent(env);
  return r.ok;
}
async function sendSms(env, to, text) {
  if (!env.BREVO_KEY || !env.SMS_SENDER || !to) return false;
  const r = await fetch("https://api.brevo.com/v3/transactionalSMS/sms", { method: "POST", headers: { "api-key": env.BREVO_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: env.SMS_SENDER, recipient: to.replace(/^\+/, ""), content: text, type: "transactional" }) });
  if (!r.ok) console.log("sms failed", r.status);
  return r.ok;
}

// salīdzina pieteikumus ar jaunākajām cenām: kad prece kļūst nopērkama – ziņo; ja cena mainījusies – pasaka, par cik
async function checkWatches(env) {
  const r = await env.ASSETS.fetch(new Request(`${SITE}/data/offers.json`));
  if (!r.ok) return;
  const data = await r.json(), byUrl = new Map();
  for (const ps of Object.values(data.categories || {})) for (const p of ps) for (const o of p.offers) byUrl.set(o.url, o);
  let cursor;
  do {
    const l = await env.MSGS.list({ prefix: "w:", cursor });
    for (const k of l.keys) {
      const raw = await env.MSGS.get(k.name); if (!raw) continue;
      const w = JSON.parse(raw), o = byUrl.get(w.url);
      // e-pastam dienas limits; kas nepaspēj šodien, paliek rindā līdz rītdienai (pārlūka paziņojumiem limita nav)
      if (!w.push && (await quotaLeft(env)) <= 0) continue;
      if (!o) continue;
      const diff = w.price ? Math.round((o.price - w.price) * 100) / 100 : 0;
      const priceTxt = diff > 0 ? `Uzmanību: cena ir PALIELINĀJUSIES par ${eurTxt(diff)} (bija ${eurTxt(w.price)}, tagad ${eurTxt(o.price)}).`
        : diff < 0 ? `Cena ir samazinājusies par ${eurTxt(-diff)} (bija ${eurTxt(w.price)}, tagad ${eurTxt(o.price)}).` : `Cena: ${eurTxt(o.price)}.`;
      const off = `${SITE}/api/unwatch?id=${encodeURIComponent(k.name)}&t=${w.tok}`;
      if (!o.retail_only) {
        const text = `${w.name} tagad ir pieejams internetā (${w.shop}).\n${priceTxt}\n\nUz veikalu: ${o.url}\n\nAtteikties: ${off}`;
        const pu = await sendPush(env, w.push, { title: `Pieejams: ${w.name}`, body: `${w.shop}: tagad var nopirkt internetā. ${priceTxt}`, url: w.page || "/", tag: k.name });
        const ok = (await sendMail(env, w.email, `Pieejams: ${w.name}`, text)) | (await sendSms(env, w.phone, `CenuRadars: ${w.name} ir pieejams. ${priceTxt} ${o.url}`)) | (pu === true);
        if (ok || pu === "gone") { await env.MSGS.delete(k.name); if (w.dk) await env.MSGS.delete(w.dk); }
      } else if (diff !== 0) {
        const text = `${w.name} (${w.shop}) vēl nav pieejams internetā, bet tā cena ir mainījusies.\n${priceTxt}\n\nAtteikties: ${off}`;
        const pu = await sendPush(env, w.push, { title: `Cena mainījusies: ${w.name}`, body: `${w.shop}: vēl nav pieejams internetā. ${priceTxt}`, url: w.page || "/", tag: k.name });
        if (pu === "gone") { await env.MSGS.delete(k.name); if (w.dk) await env.MSGS.delete(w.dk); continue; }
        const ok = (await sendMail(env, w.email, `Cena mainījusies: ${w.name}`, text)) | (await sendSms(env, w.phone, `CenuRadars: ${w.name}. ${priceTxt}`)) | (pu === true);
        if (ok) await env.MSGS.put(k.name, JSON.stringify({ ...w, price: o.price }), { expirationTtl: 60 * 60 * 24 * 180 });
      }
    }
    cursor = l.list_complete ? null : l.cursor;
  } while (cursor);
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
    ctx.waitUntil(checkWatches(env).catch((e) => console.log("watch check failed", e)));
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
    if (url.pathname === "/api/watch" && req.method === "POST") return watch(req, env);
    if (url.pathname === "/api/unwatch" && req.method === "GET") return unwatch(url, env);
    if (url.pathname === "/api/vapid" && req.method === "GET") return json({ key: (await vapid(env)).pub });
    if (url.pathname === "/api/push-msgs" && req.method === "GET") return pushMsgs(url, env);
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
