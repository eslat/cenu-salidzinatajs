// CenuRadars – statisks frontends: data/offers.json, coupons.json, history.json, gpu-specs.json
const CATEGORIES = [
  { id: "videokartes", name: "Videokartes" },
  { id: "procesori", name: "Procesori" },
  { id: "operativa-atmina", name: "Operatīvā atmiņa" },
  { id: "ssd", name: "SSD diski" },
  { id: "matesplates", name: "Mātesplates" },
  { id: "barosanas-bloki", name: "Barošanas bloki" },
  { id: "korpusi", name: "Korpusi" },
];
const MAX_COMPARE = 3;
// Atlaižu kodu panelis pagaidām izslēgts; kad būs kodi, ieliec true
const SHOW_COUPONS = false;

const state = { data: null, coupons: [], history: {}, specs: {}, compare: JSON.parse(localStorage.getItem("compare") || "[]"), ocmp: JSON.parse(localStorage.getItem("ocmp") || "[]") };
const $app = document.getElementById("app");
const eur = (n) => n.toLocaleString("lv-LV", { style: "currency", currency: "EUR" });
const eur0 = (n) => n.toLocaleString("lv-LV", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pl = (n, one, many) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : many}`;
const safeUrl = (u) => (/^https:\/\//.test(u || "") ? u : "#");
const shopName = (id) => state.data.shops[id]?.name || id;
const couponsFor = (shopId) => state.coupons.filter((c) => c.shop === shopId);
const getJSON = (u, fb) => fetch(u, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : fb)).catch(() => fb);
const allProducts = () => Object.entries(state.data.categories).flatMap(([cat, ps]) => ps.map((p) => ({ cat, ...p })));
const findProduct = (cat, key) => (state.data.categories[cat] || []).find((p) => p.key === key);

// videokartēm viens produkts = viens GPU modelis; atmiņas apjoms (vram) ir filtrs pār piedāvājumiem
const withVram = (p, v) => {
  if (!v || !(p.vrams || []).includes(v)) return { ...p, vram: 0, hkey: p.key };
  const offers = p.offers.filter((o) => o.vram === v);
  return { ...p, offers, vram: v, hkey: `${p.key}@${v}`, min_price: offers[0].price, shop_count: new Set(offers.map((o) => o.shop)).size };
};
const specFor = (p) => { const s = state.specs[p.key]; return s && p.vram ? { ...s, vram: p.vram } : s; };
const vramTxt = (p, s) => { const v = p.vram ? [p.vram] : (p.vrams || []).length ? p.vrams : s ? s.vram_opts || [s.vram] : []; return v.length ? `${v.join(" / ")} GB` : ""; };
const pHref = (p) => `#/p/${p.cat}/${p.key}${p.vram ? `/${p.vram}` : ""}`;
const GPU_ICON = `<svg viewBox="0 0 64 40" width="64" height="40" aria-hidden="true"><rect x="2" y="6" width="56" height="26" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="20" cy="19" r="8" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="40" cy="19" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 32v4h20v-4" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
// src var būt viens URL vai saraksts; ja bilde neielādējas, mēģina nākamo, beigās rāda ikonu
const imgWell = (src, alt, cls = "") => {
  const list = [...new Set((Array.isArray(src) ? src : [src]).filter(Boolean).map(safeUrl).filter((u) => u !== "#"))];
  if (!list.length) return `<div class="img-well ${cls}"><span class="ph">${GPU_ICON}</span></div>`;
  return `<div class="img-well ${cls}"><img src="${esc(list[0])}" data-fb="${esc(JSON.stringify(list.slice(1)))}" alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer" onerror="imgFallback(this)"></div>`;
};
window.imgFallback = (img) => {
  const rest = JSON.parse(img.dataset.fb || "[]");
  if (rest.length) { img.dataset.fb = JSON.stringify(rest.slice(1)); img.src = rest[0]; return; }
  img.replaceWith(Object.assign(document.createElement("span"), { className: "ph", innerHTML: GPU_ICON }));
};
// produkta bilžu kandidāti: galvenā + visu piedāvājumu bildes (citā veikalā bilde var būt pieejama)
const prodImgs = (p) => [p.image, ...(p.offers || []).flatMap((o) => [o.image, o.image_fb])].filter(Boolean).slice(0, 8);
window.GPU_ICON = GPU_ICON;

async function load() {
  const [offers, coupons, history, specs, details] = await Promise.all([
    getJSON("data/offers.json", null), getJSON("data/coupons.json", { coupons: [] }),
    getJSON("data/history.json", {}), getJSON("data/gpu-specs.json", { models: {} }), getJSON("data/details.json", {}),
  ]);
  if (!offers) throw new Error("nav cenu datu");
  Object.assign(state, { data: offers, coupons: coupons.coupons || [], history, specs: specs.models || {} });
  for (const ps of Object.values(offers.categories)) for (const p of ps) for (const o of p.offers) if (details[o.url]) o.d = details[o.url];
  document.getElementById("updated").textContent = `Pēdējā atjaunošana: ${new Date(offers.updated_at).toLocaleString("lv-LV")}.`;
  window.addEventListener("hashchange", route);
  document.getElementById("search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = document.getElementById("search").value.trim();
    location.hash = q ? `#/meklet/${encodeURIComponent(q)}` : "#/";
  });
  route();
}

function route() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  window.scrollTo(0, 0);
  if (parts[0] === "k") viewCategory(parts[1]);
  else if (parts[0] === "p") viewProduct(parts[1], parts[2], +parts[3] || 0);
  else if (parts[0] === "meklet") viewSearch(parts.slice(1).join("/"));
  else if (parts[0] === "salidzinat") viewCompare();
  else if (parts[0] === "salidzinat-kartes") viewOfferCompare();
  else viewHome();
  renderCompareBar();
}

function nav(active) {
  document.getElementById("cat-nav").innerHTML = CATEGORIES.map((c) => {
    const has = (state.data.categories[c.id] || []).length > 0;
    return `<a href="#/k/${c.id}" class="${c.id === active ? "on" : ""} ${has ? "" : "soon"}" title="${has ? "" : "Drīzumā"}">${c.name}</a>`;
  }).join("");
}

// ---------- salīdzināšana ----------
const ckey = (cat, key) => `${cat}/${key}`;
function toggleCompare(id) {
  const i = state.compare.indexOf(id);
  if (i >= 0) state.compare.splice(i, 1);
  else { if (state.compare.length >= MAX_COMPARE) state.compare.shift(); state.compare.push(id); }
  localStorage.setItem("compare", JSON.stringify(state.compare));
  document.querySelectorAll(`[data-compare="${CSS.escape(id)}"]`).forEach((b) => setCompareBtn(b));
  renderCompareBar();
}
function setCompareBtn(b) {
  const on = state.compare.includes(b.dataset.compare);
  b.classList.toggle("on", on);
  b.textContent = on ? "✓ Salīdzināšanā" : "+ Salīdzināt";
}
function bindCompareButtons() {
  $app.querySelectorAll("[data-compare]").forEach((b) => {
    setCompareBtn(b);
    b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); toggleCompare(b.dataset.compare); };
  });
}
function renderCompareBar() {
  let bar = document.getElementById("compare-bar");
  if (!bar) { bar = document.createElement("div"); bar.id = "compare-bar"; document.body.appendChild(bar); }
  const items = state.compare.map((id) => { const [c, k] = id.split("/"); return findProduct(c, k); }).filter(Boolean);
  const offs = (state.ocmp || []).map((id) => findOffer(id)).filter(Boolean);
  if ((!items.length && !offs.length) || location.hash.startsWith("#/salidzinat")) { bar.hidden = true; return; }
  bar.hidden = false;
  bar.innerHTML = `${items.length ? `<div class="wrap cb-inner"><span class="muted">Modeļi salīdzināšanai:</span>
    ${items.map((p) => `<span class="chip">${esc(p.name)}</span>`).join("")}
    <a class="btn" href="#/salidzinat">${items.length >= 2 ? "Salīdzināt" : "Izvēlies vēl vienu"} →</a>
    <button class="linkbtn" id="cb-clear">Notīrīt</button></div>` : ""}
    ${offs.length ? `<div class="wrap cb-inner"><span class="muted">Kartes salīdzināšanai (${offs.length}/${MAX_OCMP}):</span>
    ${offs.map((x) => `<span class="chip" title="${esc(x.o.title)}">${esc(x.o.brand || "")} ${esc(shopName(x.o.shop))} ${eur0(x.o.price)}</span>`).join("")}
    <a class="btn" href="#/salidzinat-kartes">${offs.length >= 2 ? "Salīdzināt kartes" : "Izvēlies vēl vienu"} →</a>
    <button class="linkbtn" id="cb-oclear">Notīrīt</button></div>` : ""}`;
  const c1 = document.getElementById("cb-clear"), c2 = document.getElementById("cb-oclear");
  if (c1) c1.onclick = () => { state.compare = []; localStorage.setItem("compare", "[]"); route(); };
  if (c2) c2.onclick = () => { state.ocmp = []; localStorage.setItem("ocmp", "[]"); route(); };
}

// ---------- kartītes ----------
function productCard(p) {
  const hasCode = p.offers.some((o) => couponsFor(o.shop).some((c) => c.code));
  const sp = specFor(p);
  const tr = trend(p.cat, p.hkey || p.key, 30);
  return `<a class="card" href="${pHref(p)}">
    ${imgWell(prodImgs(p), p.name)}
    <div class="card-body">
      <div class="name">${esc(p.name)}</div>
      ${sp ? `<div class="specline">${vramTxt(p, sp)} ${esc(sp.mem)} · ${sp.tdp} W · ${esc(sp.arch)}</div>` : (p.vrams || []).length ? `<div class="specline">${vramTxt(p)}</div>` : ""}
      <div class="price-row"><div><div class="from">sākot no</div><div class="price">${eur(p.min_price)}</div></div>
        ${tr ? `<span class="trend ${tr.pct < 0 ? "down" : tr.pct > 0 ? "up" : ""}">${tr.pct > 0 ? "▲" : tr.pct < 0 ? "▼" : "•"} ${Math.abs(tr.pct).toFixed(1)}%</span>` : ""}</div>
      <div class="shops">${pl(p.offers.length, "piedāvājums", "piedāvājumi")} · ${pl(p.shop_count, "veikals", "veikali")}
        ${hasCode ? ' · <span class="chip code">Ir kods</span>' : ""}</div>
      <button class="cmp-btn" data-compare="${ckey(p.cat, p.key)}"></button>
    </div></a>`;
}

function viewHome() {
  nav(null);
  const popular = allProducts().filter((p) => state.specs[p.key] && !state.specs[p.key].office)
    .sort((a, b) => b.offers.length - a.offers.length).slice(0, 8);
  $app.innerHTML = `
    <section class="hero"><h1>Atrodi lētāko cenu Latvijā</h1>
      <p>Izvēlies kategoriju un uzreiz redzi, kurš veikals piedāvā lētāk, kā cena mainījusies un vai ir atlaižu kods.</p></section>
    <div class="cat-grid">${CATEGORIES.map((c) => {
      const n = (state.data.categories[c.id] || []).length;
      return `<a class="cat-tile ${n ? "" : "soon"}" href="#/k/${c.id}"><div class="name">${c.name}</div>
        <div class="shops">${n ? `${n} modeļi` : "Drīzumā"}</div></a>`;
    }).join("")}</div>
    <h2>Populārākās videokartes</h2>
    <div class="grid">${popular.map(productCard).join("")}</div>`;
  bindCompareButtons();
}

// ---------- filtri (kategorijas un modeļa lapā kreisajā pusē; skaits = piedāvājumi, ņemot vērā pārējos filtrus) ----------
const memOf = (t) => { const m = /\b(G?DDR\d+X?)\b/i.exec(t || ""); return m ? m[1].toUpperCase() : null; };
const busOf = (t) => { const m = /\b(32|64|96|128|160|192|256|320|384|512)\s*-?\s*bit/i.exec(t || ""); return m ? +m[1] : null; };
// vienreiz katram piedāvājumam aprēķina mikroshēmu, atmiņas veidu un kopnes platumu (no nosaukuma vai modeļa specifikācijas)
function annotate(cat, p) {
  if (p._ann || p.offers[0]?._ann) return;
  const s = state.specs[p.key];
  const vend = /^GeForce|^Quadro/.test(p.name) ? "NVIDIA " : /^Radeon/.test(p.name) ? "AMD " : "";
  const chip = p.key.startsWith("mpn-") ? null : vend + p.name;
  for (const o of p.offers) {
    o._chip = cat === "videokartes" ? chip : null;
    o._mem = memOf(o.title) || (s && s.mem && !s.mem.includes("/") ? s.mem : null);
    if (cat === "videokartes" && o._mem && !o._mem.startsWith("G")) o._mem = null;
    o._bus = cat === "videokartes" ? busOf(o.title) || (s && s.bus && (!o.vram || o.vram === s.vram) ? s.bus : null) : null;
    o._ann = true;
  }
  p._ann = true;
}
const alpha = (a, b) => (a[0] === "Cits") - (b[0] === "Cits") || a[0].localeCompare(b[0], "lv", { sensitivity: "base" });
const port = (k) => (o) => (o.d && o.d[k] != null ? o.d[k] : null);
const portFmt = (v) => (+v ? String(v) : "Nav");
const FACETS = [
  { id: "brand", label: "Ražotājs", val: (o) => o.brand || "Cits", fmt: (v) => v, sort: alpha },
  { id: "chip", label: "Mikroshēmu tips", val: (o) => o._chip, fmt: (v) => v, sort: alpha, search: true },
  { id: "vram", label: "Atmiņas apjoms", val: (o) => o.vram || null, fmt: (v) => `${v} GB`, num: true },
  { id: "mem", label: "Atmiņas veids", val: (o) => o._mem, fmt: (v) => v, sort: alpha },
  { id: "bus", label: "Biti", val: (o) => o._bus, fmt: (v) => `${v} Bit`, num: true },
  { id: "hdmi", label: "HDMI", val: port("hdmi"), fmt: portFmt, num: true },
  { id: "dp", label: "DisplayPort", val: port("dp"), fmt: portFmt, num: true },
  { id: "dvi", label: "DVI", val: port("dvi"), fmt: portFmt, num: true },
  { id: "vga", label: "VGA (D-Sub)", val: port("vga"), fmt: portFmt, num: true },
  { id: "shop", label: "Veikals", val: (o) => o.shop, fmt: (v) => shopName(v), sort: alpha },
  { id: "stock", label: "Pieejamība", val: (o) => (o.in_stock ? "y" : null), fmt: () => "Tikai pieejams uzreiz", always: true },
];
const getFilters = (cat) => { try { return JSON.parse(sessionStorage.getItem(`flt-${cat}`)) || {}; } catch { return {}; } };
const setFilters = (cat, f) => sessionStorage.setItem(`flt-${cat}`, JSON.stringify(f));
const priceOk = (o, f) => !f.price || (o.price >= f.price[0] && o.price <= f.price[1]);
const offerPasses = (o, f, skip) => (skip === "price" || priceOk(o, f)) &&
  FACETS.every((fc) => fc.id === skip || !(f[fc.id] || []).length || f[fc.id].includes(String(fc.val(o))));
const nActive = (f) => FACETS.reduce((n, fc) => n + (f[fc.id] || []).length, 0) + (f.price ? 1 : 0);
const filtersActive = (f) => nActive(f) > 0;
const eurR = (v) => `${Math.round(v)} €`;
// produkts ar tikai tiem piedāvājumiem, kas atbilst filtriem (cena, skaits, vēstures atslēga pārrēķināti)
function applyFilters(p, f) {
  const offers = p.offers.filter((o) => offerPasses(o, f));
  if (!offers.length) return null;
  const vs = f.vram || [];
  const vram = vs.length === 1 && (p.vrams || []).includes(+vs[0]) ? +vs[0] : 0;
  return { ...p, offers, vram, hkey: vram ? `${p.key}@${vram}` : p.key, min_price: offers[0].price, shop_count: new Set(offers.map((o) => o.shop)).size, filtered: filtersActive(f) };
}
const closedGroups = () => { try { return JSON.parse(localStorage.getItem("fclosed")) || []; } catch { return []; } };

// filtru josla: offers = visi piedāvājumi, no kuriem skaita; skip = filtri, ko šeit nerāda
function filterSidebar(offers, f, skip = []) {
  const prices = offers.map((o) => o.price);
  const pMin = Math.floor(Math.min(...prices)), pMax = Math.ceil(Math.max(...prices));
  const toPos = (v) => Math.round((1000 * Math.log(v / pMin)) / Math.log(pMax / pMin || 2));
  const [lo, hi] = f.price || [pMin, pMax];
  const groups = FACETS.filter((fc) => !skip.includes(fc.id)).map((fc) => {
    const counts = new Map();
    for (const o of offers) {
      const v = fc.val(o);
      if (v == null || !offerPasses(o, f, fc.id)) continue;
      counts.set(String(v), (counts.get(String(v)) || 0) + 1);
    }
    for (const v of f[fc.id] || []) if (!counts.has(v)) counts.set(v, 0); // izvēlētais paliek redzams
    const vals = [...counts.entries()].sort(fc.num ? (a, b) => a[0] - b[0] : fc.sort || ((a, b) => b[1] - a[1]));
    return { fc, vals };
  }).filter((g) => g.vals.length > (g.fc.always ? 0 : 1) || (f[g.fc.id] || []).length);
  const closed = closedGroups();
  const sect = (id, label, body) => `<details class="fgroup" data-g="${id}" ${closed.includes(id) ? "" : "open"}><summary>${label}</summary>${body}</details>`;
  const groupHtml = ({ fc, vals }) => {
    const sel = f[fc.id] || [];
    return sect(fc.id, fc.label, `${fc.search && vals.length > 8 ? `<input type="search" class="fsearch" placeholder="Meklēt" data-fs="${fc.id}">` : ""}
      <div class="fopts" data-fo="${fc.id}">${vals.map(([v, n]) => `<label class="fopt ${n ? "" : "zero"}"><input type="checkbox" data-facet="${fc.id}" value="${esc(v)}" ${sel.includes(v) ? "checked" : ""}>
        <span class="fname">${esc(fc.fmt(v))} <span class="fcount">(${n})</span></span></label>`).join("")}</div>`);
  };
  const priceHtml = pMax > pMin ? sect("price", "Cena", `<div class="prange">
      <div class="dual"><div class="track"></div><div class="fill" id="pfill"></div>
        <input type="range" id="plo" min="0" max="1000" value="${toPos(Math.max(lo, pMin))}" aria-label="Minimālā cena">
        <input type="range" id="phi" min="0" max="1000" value="${toPos(Math.min(hi, pMax))}" aria-label="Maksimālā cena"></div>
      <div class="pboxes"><input type="number" id="plon" value="${lo}" min="${pMin}" max="${pMax}"> <span>–</span> <input type="number" id="phin" value="${hi}" min="${pMin}" max="${pMax}"> <span>€</span></div></div>`) : "";
  const html = `<aside class="filters"><details open id="fdetails"><summary>Filtri${filtersActive(f) ? ` <span class="badge">${nActive(f)}</span>` : ""}</summary>
      ${priceHtml}${groups.map(groupHtml).join("")}
      ${filtersActive(f) ? '<button class="linkbtn" id="fclear">Notīrīt visus filtrus</button>' : ""}
    </details></aside>`;
  return { html, pMin, pMax };
}
const filterChips = (f) => {
  const c = [
    ...(f.price ? [`<button class="fchip" data-rm="price">${eurR(f.price[0])} – ${eurR(f.price[1])} ✕</button>`] : []),
    ...FACETS.flatMap((fc) => (f[fc.id] || []).map((v) => `<button class="fchip" data-rm="${fc.id}" data-v="${esc(v)}">${esc(fc.label)}: ${esc(fc.fmt(v))} ✕</button>`)),
  ].join("");
  return c ? `<div class="fchips">${c}</div>` : "";
};
function bindSidebar(cat, f, rerender0, { pMin, pMax }) {
  const rerender = () => {
    const y = window.scrollY, act = document.activeElement?.id;
    rerender0(); window.scrollTo(0, y);
    const el = act && document.getElementById(act);
    if (el && el.type === "number") el.focus();
  };
  if (window.matchMedia("(max-width: 860px)").matches && !filtersActive(f)) document.getElementById("fdetails").open = false;
  $app.querySelectorAll("[data-facet]").forEach((cb) => (cb.onchange = () => {
    const cur = new Set(f[cb.dataset.facet] || []);
    cb.checked ? cur.add(cb.value) : cur.delete(cb.value);
    f[cb.dataset.facet] = [...cur]; setFilters(cat, f); rerender();
  }));
  $app.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => {
    if (b.dataset.rm === "price") delete f.price; else f[b.dataset.rm] = (f[b.dataset.rm] || []).filter((x) => x !== b.dataset.v);
    setFilters(cat, f); rerender();
  }));
  $app.querySelectorAll(".fgroup").forEach((d) => d.addEventListener("toggle", () => {
    const c = new Set(closedGroups()); d.open ? c.delete(d.dataset.g) : c.add(d.dataset.g);
    localStorage.setItem("fclosed", JSON.stringify([...c]));
  }));
  $app.querySelectorAll("[data-fs]").forEach((inp) => (inp.oninput = () => {
    const t = inp.value.toLowerCase().trim();
    $app.querySelectorAll(`[data-fo="${inp.dataset.fs}"] .fopt`).forEach((l) => { l.hidden = t && !l.textContent.toLowerCase().includes(t); });
  }));
  const plo = document.getElementById("plo");
  if (plo) {
    const fromPos = (x) => Math.round(pMin * Math.pow(pMax / pMin, x / 1000));
    const phi = document.getElementById("phi"), plon = document.getElementById("plon"), phin = document.getElementById("phin"), fill = document.getElementById("pfill");
    const paint = () => { fill.style.left = `${plo.value / 10}%`; fill.style.right = `${100 - phi.value / 10}%`; };
    const setPrice = (a, b) => {
      a = Math.max(pMin, Math.min(a, pMax)); b = Math.max(pMin, Math.min(b, pMax));
      if (a > b) [a, b] = [b, a];
      if (a <= pMin && b >= pMax) delete f.price; else f.price = [a, b];
      setFilters(cat, f); rerender();
    };
    plo.oninput = () => { if (+plo.value > +phi.value) plo.value = phi.value; plon.value = fromPos(+plo.value); paint(); };
    phi.oninput = () => { if (+phi.value < +plo.value) phi.value = plo.value; phin.value = fromPos(+phi.value); paint(); };
    plo.onchange = phi.onchange = () => setPrice(+plon.value, +phin.value);
    let tmr;
    const apply = () => setPrice(+plon.value || pMin, +phin.value || pMax);
    [plon, phin].forEach((i) => { i.oninput = () => { clearTimeout(tmr); tmr = setTimeout(apply, 900); }; i.onkeydown = (e) => { if (e.key === "Enter") { clearTimeout(tmr); apply(); } }; });
    paint();
  }
  const fc = document.getElementById("fclear");
  if (fc) fc.onclick = () => { for (const k of Object.keys(f)) delete f[k]; setFilters(cat, f); rerender(); };
}

// ---------- kam domāta videokarte (vienkāršs izvēles rinda kategorijas augšā) ----------
const PRO_RX = /\bPRO\b|\bAda\b|\b[AT]\d{3,4}E?\b|Quadro|Instinct|\bL40|\bH\d00\b|\bNVS\b|Matrox|FirePro/i;
const gpuInfo = (p) => {
  const s = state.specs[p.key] || {};
  const tgb = +((/(\d{1,3})\s*GB?\b/i.exec(p.name) || [])[1] || 0);
  const vram = Math.max(0, ...(p.vrams || []), s.vram || 0, tgb <= 192 ? tgb : 0);
  const nv = s.vendor ? s.vendor === "NVIDIA" : /nvidia|geforc|rtx|gtx|quadro|\bgt\s?\d/i.test(p.name);
  const pro = !state.specs[p.key] && PRO_RX.test(p.name);
  return { s, vram, nv, pro, perf: s.perf || 0, office: !!s.office };
};
const ICONS = {
  game: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 20h28c8 0 12 7 13 16l1 8c1 7-6 10-10 5l-6-7H20l-6 7c-4 5-11 2-10-5l1-8c1-9 5-16 13-16z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M20 28v10M15 33h10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="43" cy="30" r="2.5" fill="currentColor"/><circle cx="49" cy="36" r="2.5" fill="currentColor"/></svg>',
  office: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="20" width="48" height="32" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><path d="M24 20v-6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v6M8 33h48" fill="none" stroke="currentColor" stroke-width="3"/><rect x="28" y="30" width="8" height="7" rx="1.5" fill="currentColor"/></svg>',
  mine: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="22" fill="none" stroke="currentColor" stroke-width="3"/><path d="M27 20v24M33 20v4M33 40v4M25 24h11a5 5 0 0 1 0 10H25h12a5 5 0 0 1 0 10H25" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  visas: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="12" width="48" height="26" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="23" cy="25" r="7" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="41" cy="25" r="7" fill="none" stroke="currentColor" stroke-width="3"/><path d="M12 38v6h22v-6M12 50h40" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
};
const USES = [
  { id: "game", label: "Gaming", sub: "Kartes spēlēm – no budžeta līdz 4K", hint: "Spēļu kartes no aktuālajām paaudzēm, sakārtotas pēc cenas un veiktspējas attiecības.",
    ok: (g, p) => !g.pro && !g.office && (g.perf >= 15 || (!g.perf && !p.key.startsWith("mpn-") && /rtx|gtx\s?1[6-9]|rx\s?[5-9]\d{3}|arc\s?[ab]\d/i.test(p.name))), sort: "value" },
  { id: "office", label: "Darbam", sub: "Birojam, video skatīšanai, vairākiem monitoriem, profesionālās kartes", hint: "Lētas un klusas kartes birojam un vairākiem monitoriem, kā arī profesionālās darba kartes (NVIDIA RTX PRO / A sērija, Radeon PRO).",
    ok: (g, p) => g.pro || (!g.pro && (g.office || g.perf < 20) && p.min_price <= 350), sort: "price" },
  { id: "mine", label: "Kriptovalūtai", sub: "Energoefektīvas kartes ar vismaz 8 GB", hint: "Bitcoin ar videokartēm vairs neiegūst, tam vajag ASIC iekārtas. Citām monētām izvēlies energoefektīvu karti ar vismaz 8 GB atmiņas.",
    ok: (g) => !g.pro && !g.office && g.vram >= 8 && g.s.tdp && g.perf, sort: "eff" },
  { id: "visas", label: "Viss komplektā", sub: "Visas videokartes bez atlases", hint: "" },
];
const gpuUseHref = () => `#/k/videokartes/${sessionStorage.getItem("use-gpu") || ""}`;

function viewGpuChooser() {
  nav("videokartes");
  $app.innerHTML = `<div class="crumbs"><a href="#/">Sākums</a> / Videokartes</div>
    <h1>Kam tev vajag videokarti?</h1>
    <p class="muted">Izvēlies, un parādīsim piemērotākās kartes. Izvēli vēlāk var mainīt.</p>
    <div class="use-tiles">${USES.map((u) => `<a class="use-tile" href="#/k/videokartes/${u.id}">
      <span class="use-ic">${ICONS[u.id]}</span><span class="use-name">${u.label}</span><span class="use-sub">${esc(u.sub)}</span></a>`).join("")}</div>`;
}

function viewCategory(cat, sort) {
  nav(cat);
  const meta = CATEGORIES.find((c) => c.id === cat);
  const all = (state.data.categories[cat] || []).map((p) => ({ cat, ...p }));
  if (!all.length) { $app.innerHTML = `<h1>${esc(meta?.name || cat)}</h1><p class="empty">Šī kategorija tiks pievienota drīzumā.</p>`; return; }
  all.forEach((p) => annotate(cat, p));
  const f = getFilters(cat);
  sort = sort || sessionStorage.getItem("sort") || "price";
  const perfOf = (p) => state.specs[p.key]?.perf || 0;
  const sorters = {
    price: (a, b) => a.min_price - b.min_price,
    "price-desc": (a, b) => b.min_price - a.min_price,
    perf: (a, b) => perfOf(b) - perfOf(a),
    value: (a, b) => (perfOf(b) / b.min_price || 0) - (perfOf(a) / a.min_price || 0),
    name: (a, b) => a.name.localeCompare(b.name),
  };
  const useId = cat === "videokartes" ? location.hash.split("/")[3] || "" : "visas";
  if (cat === "videokartes" && !USES.some((u) => u.id === useId)) { viewGpuChooser(); return; }
  if (cat === "videokartes" && sessionStorage.getItem("use-gpu") !== useId) { sessionStorage.setItem("use-gpu", useId); sessionStorage.removeItem("sort-touched"); }
  const use = USES.find((u) => u.id === useId);
  sorters.vram = (a, b) => gpuInfo(b).vram - gpuInfo(a).vram || a.min_price - b.min_price;
  sorters.eff = (a, b) => { const e = (p) => { const g = gpuInfo(p); return g.perf / g.s.tdp / p.min_price; }; return e(b) - e(a); };
  if (use.sort && !sessionStorage.getItem("sort-touched")) sort = use.sort;
  let ps = all.map((p) => applyFilters(p, f)).filter(Boolean);
  if (use.ok) ps = ps.filter((p) => use.ok(gpuInfo(p), p));
  ps.sort(sorters[sort] || sorters.price);
  const nOffers = ps.reduce((n, p) => n + p.offers.length, 0);
  const useHtml = cat === "videokartes" ? `<div class="use-bar"><span class="use-cur">${ICONS[use.id]}<b>${use.label}</b></span>
    <a class="linkbtn" href="#/k/videokartes">Mainīt izvēli</a>${use.hint ? `<span class="use-hint">${esc(use.hint)}</span>` : ""}</div>` : "";
  const sb = filterSidebar(all.flatMap((p) => p.offers), f);
  $app.innerHTML = `
    <div class="crumbs"><a href="#/">Sākums</a> / ${esc(meta.name)}</div>
    <h1>${esc(meta.name)}</h1>
    <div class="cat-layout">
      ${sb.html}
      <div class="cat-main">
        <div class="toolbar"><span class="muted">${ps.length} ${cat === "videokartes" || cat === "procesori" ? "modeļi" : "preces"} · ${pl(nOffers, "piedāvājums", "piedāvājumi")}</span>
          <input id="qf" class="qf" type="search" placeholder="Meklēt šajā kategorijā…">
          <select id="sort">
            <option value="price">Lētākās vispirms</option>
            <option value="price-desc">Dārgākās vispirms</option>
            ${cat === "videokartes" ? '<option value="perf">Jaudīgākās vispirms</option><option value="value">Labākā cena/veiktspēja</option>' : ""}
            ${cat === "videokartes" ? '<option value="vram">Vairāk atmiņas vispirms</option>' : ""}
            <option value="name">Pēc nosaukuma</option>
          </select></div>
        ${useHtml}
        ${filterChips(f)}
        ${ps.length ? `<div class="grid">${ps.map(productCard).join("")}</div>` : '<p class="empty">Nav preču ar šādiem filtriem.</p>'}
      </div>
    </div>`;
  const sel = document.getElementById("sort");
  if (sorters[sort] && !sel.querySelector(`option[value="${sort}"]`)) sel.insertAdjacentHTML("beforeend", `<option value="${sort}">${sort === "vram" ? "Vairāk atmiņas vispirms" : "Energoefektīvākās vispirms"}</option>`);
  sel.value = sorters[sort] ? sort : "price";
  sel.onchange = () => { sessionStorage.setItem("sort", sel.value); sessionStorage.setItem("sort-touched", "1"); viewCategory(cat, sel.value); };
  bindSidebar(cat, f, () => viewCategory(cat, sel.value), sb);
  const qf = document.getElementById("qf");
  qf.oninput = () => {
    const t = qf.value.toLowerCase().split(/\s+/).filter(Boolean);
    $app.querySelectorAll(".grid .card").forEach((c) => { const h = c.textContent.toLowerCase(); c.hidden = !t.every((x) => h.includes(x)); });
  };
  bindCompareButtons();
}

// ---------- paskaidrojumi ----------
function medianValue() {
  const vals = allProducts().map((p) => state.specs[p.key] && !state.specs[p.key].office ? p.min_price / state.specs[p.key].perf : null).filter(Boolean).sort((a, b) => a - b);
  return vals.length ? vals[Math.floor(vals.length / 2)] : null;
}
function explain(p) {
  const s = specFor(p);
  if (!s) return null;
  const pros = [], cons = [];
  let use;
  if (s.office) use = "Paredzēta birojam, video skatīšanai un papildu monitoriem. Mūsdienu spēlēm tā nav piemērota.";
  else if (s.perf >= 55) use = "Ļoti jaudīga karte: 4K spēlēm un 1440p ar augstu kadru skaitu un staru izsekošanu (ray tracing).";
  else if (s.perf >= 40) use = "Lieliski piemērota 1440p spēlēm ar augstiem iestatījumiem, iespējama arī 4K ar upscaling.";
  else if (s.perf >= 28) use = "Laba 1080p spēlēm ar augstiem iestatījumiem un vieglākām 1440p spēlēm.";
  else if (s.perf >= 15) use = "Budžeta karte 1080p spēlēm ar vidējiem iestatījumiem.";
  else use = "Ieejas līmeņa karte vieglām un vecākām spēlēm.";
  if (!s.office) {
    if (s.vram >= 16) pros.push(`${s.vram} GB video atmiņa – pietiks arī nākamo gadu spēlēm ar augstas kvalitātes tekstūrām.`);
    else if (s.vram >= 12) pros.push(`${s.vram} GB video atmiņa – pietiekami 1440p spēlēm.`);
    else if (s.vram <= 8) cons.push(`Tikai ${s.vram} GB video atmiņas – jaunākajās spēlēs ar augstām tekstūrām tās var pietrūkt.`);
    if (s.arch === "Blackwell") pros.push("Atbalsta DLSS 4 ar Multi Frame Generation – ievērojami vairāk kadru atbalstītās spēlēs.");
    if (s.arch === "RDNA 4") pros.push("Atbalsta FSR 4 un ievērojami uzlabotu ray tracing salīdzinājumā ar iepriekšējo AMD paaudzi.");
    if (s.vendor === "Intel") pros.push("Atbalsta XeSS; laba cena par atmiņas apjomu, bet draiveri vecākās spēlēs var būt mazāk stabili.");
    if (s.year <= 2021) cons.push(`Vecāka paaudze (${s.arch}, ${s.year}) – nav jaunāko upscaling un kadru ģenerēšanas funkciju.`);
    const med = medianValue();
    if (med) {
      const v = p.min_price / s.perf;
      if (v < med * 0.9) pros.push("Laba cena attiecībā pret veiktspēju (lētāka par vidējo par katru veiktspējas punktu).");
      else if (v > med * 1.15) cons.push("Dārgāka attiecībā pret veiktspēju nekā vidēji šobrīd tirgū.");
    }
    if (s.tdp >= 300) cons.push(`Liels enerģijas patēriņš (${s.tdp} W) – vajag jaudīgu barošanas bloku un labu korpusa ventilāciju.`);
    else if (s.tdp <= 150) pros.push(`Zems enerģijas patēriņš (${s.tdp} W) – klusa un vēsa, der arī mazākiem korpusiem.`);
  }
  const psu = Math.ceil((s.tdp + 300) / 50) * 50;
  return { use, pros, cons, psu };
}

// ---------- cenu vēsture ----------
function series(cat, key) {
  const h = state.history[`${cat}/${key}`] || {};
  return Object.entries(h).map(([d, v]) => ({ d: new Date(d + "T12:00:00"), v })).sort((a, b) => a.d - b.d);
}
function trend(cat, key, days) {
  const s = series(cat, key);
  if (s.length < 2) return null;
  const last = s[s.length - 1], cutoff = new Date(last.d - days * 864e5);
  const base = s.find((x) => x.d >= cutoff) || s[0];
  if (base === last) return null;
  return { pct: ((last.v - base.v) / base.v) * 100, from: base, to: last };
}
function chartHtml(cat, key, days) {
  let s = series(cat, key);
  if (days) { const cut = Date.now() - days * 864e5; s = s.filter((x) => x.d >= cut); }
  if (s.length < 2) {
    const first = series(cat, key)[0];
    return `<div class="chart-empty">Cenu vēsture tiek krāta kopš ${first ? first.d.toLocaleDateString("lv-LV").replace(/\.$/, "") : "šodienas"}. Grafiks parādīsies pēc dažām dienām, kad būs vairāk datu punktu.</div>`;
  }
  const W = 720, H = 220, L = 56, R = 12, T = 12, B = 28;
  const xs = s.map((p) => +p.d), ys = s.map((p) => p.v);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = Math.max((y1 - y0) * 0.15, y1 * 0.02); y0 -= pad; y1 += pad;
  const X = (t) => L + ((t - xs[0]) / (xs[xs.length - 1] - xs[0] || 1)) * (W - L - R);
  const Y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const path = s.map((p, i) => `${i ? "L" : "M"}${X(+p.d).toFixed(1)},${Y(p.v).toFixed(1)}`).join("");
  const ticks = [0, 1, 2, 3].map((i) => y0 + ((y1 - y0) * i) / 3);
  const fmtD = (d) => d.toLocaleDateString("lv-LV", { day: "2-digit", month: "2-digit", year: "2-digit" });
  return `<div class="chart" data-points='${JSON.stringify(s.map((p) => [X(+p.d), Y(p.v), p.v, fmtD(p.d)]))}'>
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Zemākās cenas vēsture">
      ${ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${L - 8}" y="${Y(v) + 4}" class="ax" text-anchor="end">${eur0(v)}</text>`).join("")}
      <text x="${L}" y="${H - 6}" class="ax">${fmtD(s[0].d)}</text>
      <text x="${W - R}" y="${H - 6}" class="ax" text-anchor="end">${fmtD(s[s.length - 1].d)}</text>
      <path d="${path}" class="line"/>
      <line class="xh" y1="${T}" y2="${H - B}" x1="-10" x2="-10"/>
      <circle class="dot" r="4" cx="-10" cy="-10"/>
    </svg><div class="tip" hidden></div></div>`;
}
function bindChart(root) {
  root.querySelectorAll(".chart").forEach((c) => {
    const pts = JSON.parse(c.dataset.points), svg = c.querySelector("svg"), tip = c.querySelector(".tip");
    const xh = svg.querySelector(".xh"), dot = svg.querySelector(".dot");
    svg.onmousemove = (e) => {
      const r = svg.getBoundingClientRect(), vx = ((e.clientX - r.left) / r.width) * 720;
      const p = pts.reduce((a, b) => (Math.abs(b[0] - vx) < Math.abs(a[0] - vx) ? b : a));
      xh.setAttribute("x1", p[0]); xh.setAttribute("x2", p[0]); dot.setAttribute("cx", p[0]); dot.setAttribute("cy", p[1]);
      tip.hidden = false; tip.innerHTML = `<b>${eur(p[2])}</b><br><span class="muted">${p[3]}</span>`;
      tip.style.left = `${(p[0] / 720) * r.width}px`; tip.style.top = `${(p[1] / 220) * r.height}px`;
    };
    svg.onmouseleave = () => { tip.hidden = true; xh.setAttribute("x1", -10); xh.setAttribute("x2", -10); dot.setAttribute("cx", -10); };
  });
}

// ---------- produkta lapa ----------
function viewProduct(cat, key, vram = 0) {
  nav(cat);
  const p0 = findProduct(cat, key);
  if (!p0) { $app.innerHTML = `<p class="empty">Produkts nav atrasts.</p>`; return; }
  annotate(cat, p0);
  // kategorijas filtri attiecas arī uz šī modeļa piedāvājumiem; /16 adresē = atmiņas filtrs
  const f = getFilters(cat);
  if (vram && (p0.vrams || []).includes(vram)) {
    f.vram = [String(vram)]; setFilters(cat, f);
    history.replaceState(null, "", `#/p/${cat}/${key}`);
  }
  const fp = applyFilters({ cat, ...p0 }, f);
  let p = fp || { cat, ...p0, vram: 0, hkey: p0.key };
  const shownOffers = fp ? fp.offers : [];
  const sb = filterSidebar(p0.offers, f, ["chip"]);
  const hkey = p.hkey;
  const meta = CATEGORIES.find((c) => c.id === cat);
  const s = specFor(p);
  const ex = explain(p);
  const best = p.offers[0];
  const shops = [...new Set(p.offers.map((o) => o.shop))];
  const offerRow = (o, i) => {
    const codes = couponsFor(o.shop).filter((c) => c.code);
    const d = o.d || {};
    const facts = [o.vram ? `${o.vram} GB` : "", d.boost ? `${d.boost} MHz` : "", d.hdmi != null ? `${d.hdmi}× HDMI` : "", d.dp != null ? `${d.dp}× DP` : "", d.length ? `${d.length} mm` : ""].filter(Boolean);
    return `<div class="offer ${i === 0 ? "first" : ""}">
      ${imgWell([o.image, o.image_fb], o.title, "sm")}
      <div class="o-main"><div class="o-title">${esc(o.title)}</div>
        <div class="o-meta"><span class="shop">${esc(shopName(o.shop))}</span>
        <span class="stock ${o.in_stock ? "y" : "n"}">${o.in_stock ? "● Pieejams" : "● Pasūtāms"}</span>
        ${codes.length ? '<span class="chip code">Ir kods</span>' : ""}${i === 0 ? '<span class="chip best-chip">Lētākais</span>' : ""}</div>
        ${facts.length ? `<div class="o-facts">${facts.map(esc).join(" · ")}</div>` : ""}</div>
      <div class="pr">${eur(o.price)}</div>
      <div class="o-act"><a class="btn" href="${safeUrl(o.url)}" data-shop="${esc(o.shop)}" target="_blank" rel="nofollow noopener">Uz veikalu →</a>
        <button class="ocmp-btn" data-ocmp="${esc(oid(cat, key, o))}"></button></div>
    </div>`;
  };
  const couponHtml = shops.map((sh) => {
    const cs = couponsFor(sh);
    if (!cs.length) return `<div class="coupon"><div class="shop">${esc(shopName(sh))}</div><div class="muted">Atlaižu koda nav</div></div>`;
    return cs.map((c) => `<div class="coupon"><div class="shop">${esc(shopName(sh))}</div>
      ${c.code ? `<div class="code">${esc(c.code)}</div>` : ""}<div>${esc(c.title)}</div>
      ${c.valid_until ? `<div class="muted">Derīgs līdz ${esc(c.valid_until)}</div>` : ""}
      ${c.code ? `<button class="btn ghost" data-copy="${esc(c.code)}">Kopēt kodu</button>` : c.url ? `<a class="muted" href="${safeUrl(c.url)}" target="_blank" rel="nofollow noopener">Skatīt akciju →</a>` : ""}</div>`).join("");
  }).join("");
  const t30 = trend(cat, hkey, 30), t365 = trend(cat, hkey, 365);
  const trendTxt = (t, label) => t ? `<div class="stat"><div class="muted">${label}</div><div class="${t.pct < 0 ? "down" : t.pct > 0 ? "up" : ""}">${t.pct > 0 ? "▲ +" : t.pct < 0 ? "▼ " : ""}${t.pct.toFixed(1)}%</div></div>` : `<div class="stat"><div class="muted">${label}</div><div>–</div></div>`;
  const hs = series(cat, hkey).map((x) => x.v);
  $app.innerHTML = `
    <div class="crumbs"><a href="#/">Sākums</a> / <a href="${cat === "videokartes" ? gpuUseHref() : `#/k/${cat}`}">${esc(meta?.name || cat)}</a> / ${esc(p.name)}</div>
    <div class="p-head">
      ${imgWell(prodImgs(p), p.name, "lg")}
      <div class="p-head-info">
        <h1>${esc(p.name)}</h1>
        ${s ? `<div class="spec-chips"><span class="chip">${vramTxt(p, s)} ${esc(s.mem)}</span><span class="chip">${s.bus}-bit</span><span class="chip">${s.tdp} W</span><span class="chip">${esc(s.arch)} · ${s.year}</span></div>` : ""}
        ${ex ? `<p class="use">${esc(ex.use)}</p>` : ""}
        <div class="best"><div><div class="lbl">Lētākā cena šobrīd</div><div class="p">${eur(best.price)}</div>
          <div class="muted">${esc(shopName(best.shop))} · ${pl(p.offers.length, "piedāvājums", "piedāvājumi")}</div></div>
          <div class="best-actions"><a class="btn" href="${safeUrl(best.url)}" data-shop="${esc(best.shop)}" target="_blank" rel="nofollow noopener">Pirkt ${esc(shopName(best.shop))} →</a>
          <button class="cmp-btn big" data-compare="${ckey(cat, key)}"></button></div></div>
      </div>
    </div>
    <div class="cat-layout p-layout">
    ${sb.html}
    <div class="product${SHOW_COUPONS ? "" : " no-side"}">
      <section>
        <h2>Visi piedāvājumi – no lētākā <span class="muted small">(${shownOffers.length} no ${p0.offers.length})</span></h2>
        ${filterChips(f)}
        ${shownOffers.length ? `<div class="offers">${shownOffers.map(offerRow).join("")}</div>` : '<p class="empty">Šim modelim nav piedāvājumu ar izvēlētajiem filtriem. <button class="linkbtn" id="fclear2">Notīrīt filtrus</button></p>'}

        <div class="panel mt">
          <div class="panel-head"><h2>Cenu vēsture <span class="muted small">(zemākā cena dienā)</span></h2>
            <div class="seg" id="range"><button data-d="30" class="on">30 d.</button><button data-d="365">1 gads</button><button data-d="0">Viss</button></div></div>
          <div class="stats">${trendTxt(t30, "Izmaiņas 30 dienās")}${trendTxt(t365, "Izmaiņas gadā")}
            <div class="stat"><div class="muted">Zemākā jebkad</div><div>${hs.length ? eur(Math.min(...hs)) : "–"}</div></div>
            <div class="stat"><div class="muted">Augstākā</div><div>${hs.length ? eur(Math.max(...hs)) : "–"}</div></div></div>
          <div id="chart-box">${chartHtml(cat, hkey, 30)}</div>
        </div>

        ${ex && (ex.pros.length || ex.cons.length) ? `<div class="panel mt"><h2>Kāpēc izvēlēties (un kam pievērst uzmanību)</h2>
          <ul class="pc">${ex.pros.map((x) => `<li class="pro">${esc(x)}</li>`).join("")}${ex.cons.map((x) => `<li class="con">${esc(x)}</li>`).join("")}</ul>
          <p class="muted small">Ieteicamais barošanas bloks: vismaz ${ex.psu} W.</p></div>` : ""}

        ${s ? `<div class="panel mt"><h2>Specifikācijas</h2><table class="spec">
          <tr><th>Ražotājs / arhitektūra</th><td>${esc(s.vendor)} ${esc(s.arch)}</td></tr>
          <tr><th>Video atmiņa</th><td>${vramTxt(p, s)} ${esc(s.mem)}</td></tr>
          <tr><th>Atmiņas kopne</th><td>${s.bus}-bit</td></tr>
          <tr><th>${esc(s.cores_label || "Kodoli (CUDA / stream)")}</th><td>${s.cores.toLocaleString("lv-LV")}</td></tr>
          <tr><th>Enerģijas patēriņš</th><td>${s.tdp} W</td></tr>
          <tr><th>Relatīvā veiktspēja*</th><td><div class="bar"><span style="width:${s.perf}%"></span></div> ${s.perf}/100</td></tr>
          </table><p class="muted small">* Aptuvens spēļu ātrums 1440p, RTX 5090 = 100, pēc publiskiem neatkarīgiem testiem.</p></div>` : ""}
      </section>
      ${SHOW_COUPONS ? `<aside><div class="panel sticky"><h2>Atlaižu kodi</h2>${couponHtml}
        <p class="side-note">Kodi tiek pārbaudīti manuāli. Ja zini derīgu kodu, dod ziņu!</p></div></aside>` : ""}
    </div></div>`;
  bindSidebar(cat, f, () => viewProduct(cat, key), sb);
  const fc2 = document.getElementById("fclear2");
  if (fc2) fc2.onclick = () => { setFilters(cat, {}); viewProduct(cat, key); };
  bindOcmpButtons();
  $app.querySelectorAll("[data-copy]").forEach((b) => (b.onclick = () => { navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Nokopēts ✓"; }));
  $app.querySelectorAll("#range button").forEach((b) => (b.onclick = () => {
    $app.querySelectorAll("#range button").forEach((x) => x.classList.toggle("on", x === b));
    document.getElementById("chart-box").innerHTML = chartHtml(cat, hkey, +b.dataset.d);
    bindChart($app);
  }));
  bindChart($app);
  bindCompareButtons();
}

// ---------- konkrētu piedāvājumu (karšu) salīdzināšana ----------
const MAX_OCMP = 4;
const oid = (cat, key, o) => `${cat}|${key}|${o.url}`;
function findOffer(id) {
  const [cat, key, ...rest] = id.split("|");
  const p = findProduct(cat, key);
  const o = p && p.offers.find((x) => x.url === rest.join("|"));
  return o && { cat, key, p, o };
}
function toggleOcmp(id) {
  const i = state.ocmp.indexOf(id);
  if (i >= 0) state.ocmp.splice(i, 1); else { if (state.ocmp.length >= MAX_OCMP) state.ocmp.shift(); state.ocmp.push(id); }
  localStorage.setItem("ocmp", JSON.stringify(state.ocmp));
  bindOcmpButtons(); renderCompareBar();
}
function bindOcmpButtons() {
  $app.querySelectorAll("[data-ocmp]").forEach((b) => {
    const on = state.ocmp.includes(b.dataset.ocmp);
    b.classList.toggle("on", on); b.textContent = on ? "✓ Salīdzināšanā" : "+ Salīdzināt";
    b.onclick = (e) => { e.preventDefault(); toggleOcmp(b.dataset.ocmp); };
  });
}
function viewOfferCompare() {
  nav(null);
  const items = state.ocmp.map(findOffer).filter(Boolean);
  if (items.length < 2) {
    $app.innerHTML = `<h1>Karšu salīdzināšana</h1><p class="empty">Izvēlies vismaz 2 piedāvājumus, spiežot “+ Salīdzināt” pie konkrētas kartes modeļa lapā. <a href="#/k/videokartes">Uz videokartēm →</a></p>`;
    return;
  }
  const v = (x) => (x == null || x === "" ? "–" : x);
  const num = (fn, higher) => {
    const vals = items.map(fn).filter((x) => typeof x === "number");
    if (vals.length < 2 || Math.max(...vals) === Math.min(...vals)) return () => false;
    const b = higher ? Math.max(...vals) : Math.min(...vals);
    return (it) => fn(it) === b;
  };
  const sp = (it) => state.specs[it.key] || {};
  const rows = [
    ["Cena", (it) => eur(it.o.price), num((it) => it.o.price, false)],
    ["Veikals", (it) => esc(shopName(it.o.shop)), () => false],
    ["Pieejamība", (it) => (it.o.in_stock ? '<span class="stock y">● Pieejams</span>' : '<span class="stock n">● Pasūtāms</span>'), () => false],
    ["Ražotājs", (it) => esc(v(it.o.brand)), () => false],
    ["Mikroshēma", (it) => esc(v(it.o._chip || it.p.name)), () => false],
    ["Video atmiņa", (it) => v(it.o.vram ? `${it.o.vram} GB ${it.o._mem || ""}` : null), num((it) => it.o.vram, true)],
    ["Atmiņas kopne", (it) => v(it.o._bus ? `${it.o._bus}-bit` : null), () => false],
    ["Bāzes frekvence", (it) => v(it.o.d?.clock ? `${it.o.d.clock} MHz` : null), num((it) => it.o.d?.clock, true)],
    ["Boost frekvence", (it) => v(it.o.d?.boost ? `${it.o.d.boost} MHz` : null), num((it) => it.o.d?.boost, true)],
    ["HDMI", (it) => v(it.o.d?.hdmi), () => false],
    ["DisplayPort", (it) => v(it.o.d?.dp), () => false],
    ["DVI", (it) => v(it.o.d?.dvi), () => false],
    ["VGA (D-Sub)", (it) => v(it.o.d?.vga), () => false],
    ["Garums", (it) => v(it.o.d?.length ? `${it.o.d.length} mm` : null), () => false],
    ["Aizņem slotus", (it) => v(it.o.d?.slots), () => false],
    ["Ventilatori", (it) => v(it.o.d?.fans), () => false],
    ["Barošanas ligzdas", (it) => esc(v(it.o.d?.power)), () => false],
    ["Enerģijas patēriņš", (it) => v(it.o.d?.tdp || sp(it).tdp ? `${it.o.d?.tdp || sp(it).tdp} W` : null), () => false],
    ["Ieteicamais barošanas bloks", (it) => v(it.o.d?.psu ? `${it.o.d.psu} W` : null), () => false],
  ];
  const missing = items.some((it) => !it.o.d);
  $app.innerHTML = `<div class="crumbs"><a href="#/">Sākums</a> / Karšu salīdzināšana</div><h1>Karšu salīdzināšana</h1>
    <div class="cmp-wrap"><table class="cmp">
      <tr><th></th>${items.map((it) => `<td class="cmp-head">${imgWell([it.o.image, it.o.image_fb], it.o.title)}<div class="name small">${esc(it.o.title)}</div>
        <a class="btn" href="${safeUrl(it.o.url)}" data-shop="${esc(it.o.shop)}" target="_blank" rel="nofollow noopener">Uz veikalu →</a>
        <button class="linkbtn" data-oremove="${esc(oid(it.cat, it.key, it.o))}">Noņemt ✕</button></td>`).join("")}</tr>
      ${rows.map(([label, fn, isBest]) => `<tr><th>${label}</th>${items.map((it) => `<td class="${isBest(it) ? "win" : ""}">${fn(it)}</td>`).join("")}</tr>`).join("")}
    </table></div>
    <p class="muted small">Parametri nolasīti no veikalu preču lapām${missing ? "; dažām kartēm tie vēl tiek apkopoti un parādīsies pēc nākamās datu atjaunošanas" : ""}. Pirms pirkuma pārbaudi tos veikala lapā. Zaļi iezīmēta zemākā cena un augstākās frekvences.</p>`;
  $app.querySelectorAll("[data-oremove]").forEach((b) => (b.onclick = () => { toggleOcmp(b.dataset.oremove); viewOfferCompare(); }));
}

// ---------- salīdzināšanas lapa ----------
function viewCompare() {
  nav(null);
  const items = state.compare.map((id) => { const [c, k] = id.split("/"); const p = findProduct(c, k); return p && { cat: c, ...p, s: state.specs[k], ex: explain({ cat: c, ...p }) }; }).filter(Boolean);
  if (items.length < 2) {
    $app.innerHTML = `<h1>Salīdzināšana</h1><p class="empty">Izvēlies vismaz 2 videokartes, spiežot “+ Salīdzināt” pie produkta. <a href="#/k/videokartes">Uz videokartēm →</a></p>`;
    return;
  }
  const withS = items.filter((i) => i.s);
  const bestBy = (fn, higher = true) => { const v = withS.map(fn); const b = higher ? Math.max(...v) : Math.min(...v); return (i) => i.s && fn(i) === b && withS.length > 1; };
  const rows = [
    ["Lētākā cena", (i) => eur(i.min_price), (i) => i.min_price === Math.min(...items.map((x) => x.min_price))],
    ["Relatīvā veiktspēja", (i) => (i.s ? `<div class="bar"><span style="width:${i.s.perf}%"></span></div> ${i.s.perf}/100` : "–"), bestBy((i) => i.s.perf)],
    ["Cena par veiktspējas punktu", (i) => (i.s && !i.s.office ? eur(i.min_price / i.s.perf) : "–"), bestBy((i) => i.min_price / i.s.perf, false)],
    ["Video atmiņa", (i) => (i.s ? `${i.s.vram} GB ${esc(i.s.mem)}` : "–"), bestBy((i) => i.s.vram)],
    ["Atmiņas kopne", (i) => (i.s ? `${i.s.bus}-bit` : "–"), bestBy((i) => i.s.bus)],
    ["Enerģijas patēriņš", (i) => (i.s ? `${i.s.tdp} W` : "–"), bestBy((i) => i.s.tdp, false)],
    ["Arhitektūra", (i) => (i.s ? `${esc(i.s.vendor)} ${esc(i.s.arch)} (${i.s.year})` : "–"), () => false],
    ["Piedāvājumi", (i) => pl(i.offers.length, "piedāvājums", "piedāvājumi"), () => false],
  ];
  // secinājums
  let verdict = "";
  if (withS.length >= 2) {
    const fastest = [...withS].sort((a, b) => b.s.perf - a.s.perf)[0];
    const cheapest = [...items].sort((a, b) => a.min_price - b.min_price)[0];
    const value = [...withS].filter((i) => !i.s.office).sort((a, b) => a.min_price / a.s.perf - b.min_price / b.s.perf)[0];
    const parts = [];
    const slow = [...withS].sort((a, b) => a.s.perf - b.s.perf)[0];
    if (fastest !== slow) {
      const diff = Math.round((fastest.s.perf / slow.s.perf - 1) * 100);
      const pdiff = fastest.min_price - slow.min_price;
      parts.push(`<b>${esc(fastest.name)}</b> ir jaudīgākā – aptuveni par ${diff}% ātrāka nekā ${esc(slow.name)}${pdiff > 0 ? `, bet maksā par ${eur0(pdiff)} vairāk` : pdiff < 0 ? ` un turklāt ir lētāka` : ""}.`);
    }
    if (value) parts.push(`Labākā cena par veiktspēju ir <b>${esc(value.name)}</b> (${eur(value.min_price / value.s.perf)} par punktu).`);
    if (cheapest !== value && cheapest !== fastest) parts.push(`Ja svarīgākais ir zemākā cena, izvēlies <b>${esc(cheapest.name)}</b>.`);
    const vr = [...withS].sort((a, b) => b.s.vram - a.s.vram);
    if (vr[0].s.vram > vr[vr.length - 1].s.vram) parts.push(`${esc(vr[0].name)} ir vairāk video atmiņas (${vr[0].s.vram} GB pret ${vr[vr.length - 1].s.vram} GB), kas ilgtermiņā ir svarīgi jaunām spēlēm.`);
    verdict = `<div class="panel verdict"><h2>Secinājums</h2><p>${parts.join(" ")}</p></div>`;
  }
  $app.innerHTML = `<div class="crumbs"><a href="#/">Sākums</a> / Salīdzināšana</div><h1>Salīdzināšana</h1>
    ${verdict}
    <div class="cmp-wrap"><table class="cmp">
      <tr><th></th>${items.map((i) => `<td class="cmp-head"><a href="#/p/${i.cat}/${i.key}">${imgWell(prodImgs(i), i.name)}<div class="name">${esc(i.name)}</div></a>
        <button class="linkbtn" data-remove="${ckey(i.cat, i.key)}">Noņemt ✕</button></td>`).join("")}</tr>
      ${rows.map(([label, fn, isBest]) => `<tr><th>${label}</th>${items.map((i) => `<td class="${isBest(i) ? "win" : ""}">${fn(i)}</td>`).join("")}</tr>`).join("")}
      <tr><th>Kam piemērota</th>${items.map((i) => `<td class="small">${esc(i.ex?.use || "–")}</td>`).join("")}</tr>
      <tr><th>Plusi</th>${items.map((i) => `<td><ul class="pc">${(i.ex?.pros || []).map((x) => `<li class="pro">${esc(x)}</li>`).join("")}</ul></td>`).join("")}</tr>
      <tr><th>Mīnusi</th>${items.map((i) => `<td><ul class="pc">${(i.ex?.cons || []).map((x) => `<li class="con">${esc(x)}</li>`).join("")}</ul></td>`).join("")}</tr>
      <tr><th></th>${items.map((i) => `<td><a class="btn" href="#/p/${i.cat}/${i.key}">Skatīt cenas →</a></td>`).join("")}</tr>
    </table></div>
    <p class="muted small">Zaļi iezīmēts labākais rādītājs katrā rindā. Veiktspēja ir aptuvena, pēc publiskiem testiem 1440p izšķirtspējā.</p>`;
  $app.querySelectorAll("[data-remove]").forEach((b) => (b.onclick = () => { toggleCompare(b.dataset.remove); viewCompare(); }));
}

function viewSearch(q) {
  nav(null);
  const norm = (x) => x.toLowerCase().replace(/(\d)\s*(ti|xt|super|gre)\b/g, "$1 $2");
  // "16gb" / "16 GB" meklējumā = video atmiņas filtrs
  let vram = 0;
  const q2 = norm(q).replace(/\b(\d{1,2})\s*gb?\b/, (m, n) => { vram = +n; return " "; });
  // skaitļi jāsakrīt kā vesels skaitlis: "5060" neatrod "CM8071506036401"
  const toRx = (str) => str.split(/\s+/).filter(Boolean).map((t) => new RegExp(`${/^\d/.test(t) ? "(?<!\\d)" : ""}${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${/\d$/.test(t) ? "(?!\\d)" : ""}`));
  const rxGpu = toRx(q2), rxAll = toRx(norm(q));
  const hits = allProducts().map((p) => {
    const gpu = (p.vrams || []).length > 0;
    if (vram && gpu && !p.vrams.includes(vram)) return null;
    const v = gpu ? withVram(p, vram) : p;
    const hay = norm(p.name + " " + v.offers.map((o) => o.title).join(" "));
    return (gpu ? rxGpu : rxAll).every((r) => r.test(hay)) ? v : null;
  }).filter(Boolean).sort((a, b) => a.min_price - b.min_price);
  $app.innerHTML = `<h1>Meklēšana: “${esc(q)}”</h1>
    ${hits.length ? `<div class="grid">${hits.map(productCard).join("")}</div>` : '<p class="empty">Nekas netika atrasts.</p>'}`;
  bindCompareButtons();
}

// ---------- piezīme pirms pārejas uz veikalu ----------
// Dažiem veikaliem nosaukumi ne vienmēr precīzi atbilst modelim; pirms pārejas parādām neitrālu atgādinājumu.
const SHOP_NOTES = {
  m79: "Šī veikala preču nosaukumos modelis vai atmiņas apjoms ne vienmēr ir norādīts precīzi. CenuRadars preci piesaista pēc ražotāja preces koda, nevis tikai pēc nosaukuma. Pirms pirkuma lūdzu pārbaudi preces kodu un tehniskos parametrus veikala lapā.",
};
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-shop]");
  const note = a && SHOP_NOTES[a.dataset.shop];
  if (!note || e.ctrlKey || e.metaKey || e.shiftKey || localStorage.getItem(`note-ok-${a.dataset.shop}`)) return;
  e.preventDefault();
  const dlg = document.createElement("div");
  dlg.className = "modal-bg";
  dlg.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mtitle">
    <h2 id="mtitle">Pirms pārejas uz ${esc(shopName(a.dataset.shop))}</h2><p>${esc(note)}</p>
    <label class="muted small"><input type="checkbox" id="m-hide"> Vairs nerādīt šo piezīmi</label>
    <div class="modal-actions"><button class="btn ghost" id="m-cancel">Atpakaļ</button>
    <a class="btn" id="m-go" href="${esc(a.href)}" target="_blank" rel="nofollow noopener">Turpināt uz veikalu →</a></div></div>`;
  const close = () => { dlg.remove(); document.removeEventListener("keydown", onKey); };
  const onKey = (ev) => { if (ev.key === "Escape") close(); };
  dlg.onclick = (ev) => { if (ev.target === dlg) close(); };
  document.body.appendChild(dlg);
  document.addEventListener("keydown", onKey);
  dlg.querySelector("#m-cancel").onclick = close;
  dlg.querySelector("#m-go").onclick = () => {
    if (dlg.querySelector("#m-hide").checked) localStorage.setItem(`note-ok-${a.dataset.shop}`, "1");
    setTimeout(close, 0);
  };
  dlg.querySelector("#m-go").focus();
});

load().catch((e) => { $app.innerHTML = `<p class="empty">Neizdevās ielādēt datus: ${esc(e.message)}</p>`; });
