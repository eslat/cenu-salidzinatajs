// CenuRadars – vienkāršs statisks frontends, kas lasa data/offers.json un data/coupons.json
const CATEGORIES = [
  { id: "videokartes", name: "Videokartes" },
  { id: "procesori", name: "Procesori" },
  { id: "operativa-atmina", name: "Operatīvā atmiņa" },
  { id: "ssd", name: "SSD diski" },
  { id: "matesplates", name: "Mātesplates" },
  { id: "barosanas-bloki", name: "Barošanas bloki" },
  { id: "korpusi", name: "Korpusi" },
];

const state = { data: null, coupons: [] };
const $app = document.getElementById("app");
const eur = (n) => n.toLocaleString("lv-LV", { style: "currency", currency: "EUR" });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const shopName = (id) => state.data.shops[id]?.name || id;
const couponsFor = (shopId) => state.coupons.filter((c) => c.shop === shopId);
const pl = (n, one, many) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : many}`;
const safeUrl = (u) => (/^https:\/\//.test(u) ? u : "#");

async function load() {
  const [offers, coupons] = await Promise.all([
    fetch("data/offers.json", { cache: "no-cache" }).then((r) => r.json()),
    fetch("data/coupons.json", { cache: "no-cache" }).then((r) => r.json()).catch(() => ({ coupons: [] })),
  ]);
  state.data = offers;
  state.coupons = coupons.coupons || [];
  const d = new Date(offers.updated_at);
  document.getElementById("updated").textContent = `Pēdējā atjaunošana: ${d.toLocaleString("lv-LV")}.`;
  window.addEventListener("hashchange", route);
  document.getElementById("search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = document.getElementById("search").value.trim();
    location.hash = q ? `#/meklet/${encodeURIComponent(q)}` : "#/";
  });
  route();
}

function nav(active) {
  document.getElementById("cat-nav").innerHTML = CATEGORIES.map((c) => {
    const has = (state.data.categories[c.id] || []).length > 0;
    return `<a href="#/k/${c.id}" class="${c.id === active ? "on" : ""} ${has ? "" : "soon"}" title="${has ? "" : "Drīzumā"}">${c.name}</a>`;
  }).join("");
}

function route() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  window.scrollTo(0, 0);
  if (parts[0] === "k") return viewCategory(parts[1]);
  if (parts[0] === "p") return viewProduct(parts[1], parts[2]);
  if (parts[0] === "meklet") return viewSearch(parts.slice(1).join("/"));
  return viewHome();
}

function productCard(cat, p) {
  const hasCode = p.offers.some((o) => couponsFor(o.shop).some((c) => c.code));
  return `<a class="card" href="#/p/${cat}/${p.key}">
    <div class="name">${esc(p.name)}</div>
    <div class="from">sākot no</div>
    <div class="price">${eur(p.min_price)}</div>
    <div class="shops">${pl(p.offers.length, "piedāvājums", "piedāvājumi")} · ${pl(p.shop_count, "veikals", "veikali")}</div>
    <div>${hasCode ? '<span class="chip code">Ir atlaižu kods</span>' : ""}</div>
  </a>`;
}

function viewHome() {
  nav(null);
  const all = Object.entries(state.data.categories).flatMap(([cat, ps]) => ps.map((p) => [cat, p]));
  const popular = all.filter(([, p]) => p.shop_count > 1).slice(0, 12);
  $app.innerHTML = `
    <section class="hero"><h1>Atrodi lētāko cenu Latvijā</h1>
      <p>Izvēlies kategoriju un uzreiz redzi, kurš veikals piedāvā lētāk, un vai ir atlaižu kods.</p></section>
    <div class="grid">${CATEGORIES.map((c) => {
      const n = (state.data.categories[c.id] || []).length;
      return `<a class="card" href="#/k/${c.id}"><div class="name">${c.name}</div>
        <div class="shops">${n ? `${n} modeļi` : "Drīzumā"}</div></a>`;
    }).join("")}</div>
    <h2>Salīdzināmi vairākos veikalos</h2>
    <div class="grid">${popular.map(([cat, p]) => productCard(cat, p)).join("")}</div>`;
}

function viewCategory(cat, sort) {
  nav(cat);
  const meta = CATEGORIES.find((c) => c.id === cat);
  let ps = [...(state.data.categories[cat] || [])];
  if (!ps.length) {
    $app.innerHTML = `<h1>${esc(meta?.name || cat)}</h1><p class="empty">Šī kategorija tiks pievienota drīzumā.</p>`;
    return;
  }
  sort = sort || sessionStorage.getItem("sort") || "price";
  if (sort === "price") ps.sort((a, b) => a.min_price - b.min_price);
  if (sort === "price-desc") ps.sort((a, b) => b.min_price - a.min_price);
  if (sort === "name") ps.sort((a, b) => a.name.localeCompare(b.name));
  $app.innerHTML = `
    <div class="crumbs"><a href="#/">Sākums</a> / ${esc(meta.name)}</div>
    <h1>${esc(meta.name)}</h1>
    <div class="toolbar"><span class="muted">${ps.length} modeļi</span>
      <select id="sort">
        <option value="price">Lētākās vispirms</option>
        <option value="price-desc">Dārgākās vispirms</option>
        <option value="name">Pēc nosaukuma</option>
      </select></div>
    <div class="grid">${ps.map((p) => productCard(cat, p)).join("")}</div>`;
  const sel = document.getElementById("sort");
  sel.value = sort;
  sel.onchange = () => { sessionStorage.setItem("sort", sel.value); viewCategory(cat, sel.value); };
}

function viewProduct(cat, key) {
  nav(cat);
  const p = (state.data.categories[cat] || []).find((x) => x.key === key);
  if (!p) { $app.innerHTML = `<p class="empty">Produkts nav atrasts.</p>`; return; }
  const meta = CATEGORIES.find((c) => c.id === cat);
  const best = p.offers[0];
  const shops = [...new Set(p.offers.map((o) => o.shop))];
  const offerRow = (o, i) => {
    const codes = couponsFor(o.shop).filter((c) => c.code);
    return `<div class="offer ${i === 0 ? "first" : ""}">
      <div><div class="shop">${esc(shopName(o.shop))}</div>
        <div class="stock ${o.in_stock ? "y" : "n"}">${o.in_stock ? "● Pieejams" : "● Pasūtāms"}</div></div>
      <div class="title">${esc(o.title)} ${codes.length ? '<span class="chip code">Ir kods</span>' : ""}</div>
      <div class="pr">${eur(o.price)}</div>
      <a class="btn" href="${safeUrl(o.url)}" target="_blank" rel="nofollow noopener">Uz veikalu →</a>
    </div>`;
  };
  const couponHtml = shops.map((s) => {
    const cs = couponsFor(s);
    if (!cs.length) return `<div class="coupon"><div class="shop">${esc(shopName(s))}</div><div class="muted">Atlaižu koda nav</div></div>`;
    return cs.map((c) => `<div class="coupon"><div class="shop">${esc(shopName(s))}</div>
      ${c.code ? `<div class="code">${esc(c.code)}</div>` : ""}
      <div>${esc(c.title)}</div>
      ${c.valid_until ? `<div class="muted">Derīgs līdz ${esc(c.valid_until)}</div>` : ""}
      ${c.code ? `<button class="btn ghost" data-copy="${esc(c.code)}">Kopēt kodu</button>` : c.url ? `<a class="muted" href="${safeUrl(c.url)}" target="_blank" rel="nofollow noopener">Skatīt akciju →</a>` : ""}
    </div>`).join("");
  }).join("");
  $app.innerHTML = `
    <div class="crumbs"><a href="#/">Sākums</a> / <a href="#/k/${cat}">${esc(meta?.name || cat)}</a> / ${esc(p.name)}</div>
    <h1>${esc(p.name)}</h1>
    <div class="product">
      <section>
        <div class="best"><div><div class="lbl">Lētākā cena</div><div class="p">${eur(best.price)}</div>
          <div class="muted">${esc(shopName(best.shop))} · ${esc(best.title)}</div></div>
          <a class="btn" href="${safeUrl(best.url)}" target="_blank" rel="nofollow noopener">Pirkt ${esc(shopName(best.shop))} →</a></div>
        <h2>Visi piedāvājumi (${p.offers.length}) – no lētākā</h2>
        <div class="offers">${p.offers.map(offerRow).join("")}</div>
      </section>
      <aside class="panel"><h2>Atlaižu kodi</h2>${couponHtml}
        <p class="side-note">Kodi tiek pārbaudīti manuāli. Ja zini derīgu kodu, dod ziņu!</p></aside>
    </div>`;
  $app.querySelectorAll("[data-copy]").forEach((b) => b.onclick = () => {
    navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Nokopēts ✓";
  });
}

function viewSearch(q) {
  nav(null);
  const terms = q.toLowerCase().replace(/(\d)\s*(ti|xt|super)/g, "$1 $2").split(/\s+/).filter(Boolean);
  const hits = Object.entries(state.data.categories).flatMap(([cat, ps]) => ps.map((p) => [cat, p]))
    .filter(([, p]) => {
      const hay = (p.name + " " + p.offers.map((o) => o.title).join(" ")).toLowerCase().replace(/(\d)(ti|xt|super)/g, "$1 $2");
      return terms.every((t) => hay.includes(t));
    })
    .sort((a, b) => a[1].min_price - b[1].min_price);
  $app.innerHTML = `<h1>Meklēšana: “${esc(q)}”</h1>
    ${hits.length ? `<div class="grid">${hits.map(([c, p]) => productCard(c, p)).join("")}</div>` : '<p class="empty">Nekas netika atrasts.</p>'}`;
}

load().catch((e) => { $app.innerHTML = `<p class="empty">Neizdevās ielādēt datus: ${esc(e.message)}</p>`; });
