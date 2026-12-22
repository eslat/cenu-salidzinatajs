// CenuRadars – statisks frontends: data/offers.json, coupons.json, history.json, gpu-specs.json
const CATEGORIES = [
  { id: "videokartes", name: "Videokartes", abbr: "GPU", sec: "pc" },
  { id: "procesori", name: "Procesori", abbr: "CPU", sec: "pc" },
  { id: "operativa-atmina", name: "Operatīvā atmiņa", abbr: "RAM", sec: "pc" },
  { id: "ssd", name: "SSD diski", sec: "pc" },
  { id: "hdd", name: "Cietie diski", abbr: "HDD", sec: "pc" },
  { id: "matesplates", name: "Mātesplates", sec: "pc" },
  { id: "barosanas-bloki", name: "Barošanas bloki", abbr: "PSU", sec: "pc" },
  { id: "korpusi", name: "Korpusi", sec: "pc" },
  { id: "dzesetaji", name: "Dzesētāji un ventilatori", sec: "pc" },
  { id: "termopasta", name: "Termopasta", sec: "pc" },
  { id: "skanas-kartes", name: "Skaņas kartes", sec: "pc" },
  { id: "diskdzini", name: "Diskdziņi (DVD, Blu-ray)", sec: "pc" },
  { id: "konsoles", name: "Spēļu konsoles", sec: "games" },
  { id: "speles", name: "Spēles", sec: "games" },
  { id: "spelu-pultis", name: "Spēļu pultis un stūres", sec: "games" },
  { id: "spelu-austinas", name: "Spēļu austiņas", sec: "games" },
  { id: "spelu-klaviaturas", name: "Spēļu klaviatūras", sec: "games" },
  { id: "spelu-peles", name: "Spēļu peles", sec: "games" },
  { id: "pelu-paliktni", name: "Peļu paliktņi", sec: "games" },
  { id: "spelu-kresli", name: "Spēļu un datorkrēsli", sec: "games" },
  { id: "vr-brilles", name: "VR brilles", sec: "games" },
  { id: "konsolu-aksesuari", name: "Konsoļu aksesuāri", sec: "games" },
  { id: "spelu-datori", name: "Spēļu datori", sec: "games" },
  { id: "portativie-datori", name: "Portatīvie datori", sec: "periph" },
  { id: "monitori", name: "Monitori", sec: "periph" },
  { id: "ruteri", name: "Rūteri un WiFi", sec: "periph" },
  { id: "arejie-diski", name: "Ārējie diski", sec: "periph" },
  { id: "usb-zibatmina", name: "USB zibatmiņas", sec: "periph" },
  { id: "web-kameras", name: "Web kameras", sec: "periph" },
  { id: "mikrofoni", name: "Mikrofoni", sec: "periph" },
  { id: "kabeli-adapteri", name: "Kabeļi un adapteri (HDMI, DP, USB-C)", sec: "periph" },
  { id: "telefoni", name: "Mobilie telefoni", sec: "elec" },
  { id: "plansetdatori", name: "Planšetdatori", sec: "elec" },
  { id: "televizori", name: "Televizori", sec: "elec" },
  { id: "viedpulksteni", name: "Viedpulksteņi un aproces", sec: "elec" },
  { id: "austinas", name: "Austiņas", sec: "elec" },
  { id: "skalruni", name: "Skaļruņi un skaņas joslas", sec: "elec" },
  { id: "printeri", name: "Printeri", sec: "elec" },
  { id: "fotokameras", name: "Fotokameras", sec: "elec" },
  { id: "power-bank", name: "Ārējās baterijas (power bank)", sec: "elec" },
];
// galvenās sadaļas augšējā joslā (katrai sava ikona)
const SECTIONS = [{ id: "pc", name: "Datoru komponentes" }, { id: "periph", name: "Datori un perifērija" }, { id: "games", name: "Spēļu zona" }, { id: "elec", name: "Elektronika" }];
const secIcon = (id) => (id === "games" ? padIcon() : id === "periph" ? lapIcon() : id === "elec" ? phoneIcon() : gpuIcon());
const MAX_COMPARE = 3;
// Atlaižu kodu panelis pagaidām izslēgts; kad būs kodi, ieliec true
const SHOW_COUPONS = false;

const state = { data: null, coupons: [], history: {}, specs: {}, compare: [], ocmp: JSON.parse(localStorage.getItem("ocmp") || "[]") };
const $app = document.getElementById("app");
const eur = (n) => n.toLocaleString("lv-LV", { style: "currency", currency: "EUR" });
const eur0 = (n) => n.toLocaleString("lv-LV", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pl = (n, one, many) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : many}`;
const safeUrl = (u) => (/^https:\/\//.test(u || "") ? u : "#");
const shopName = (id) => state.data.shops[id]?.name || id;
// veikala ikona (veikala paša favicon, saglabāts img/shops), lai veikalu atpazīst bez lasīšanas; nosaukums – uznirstošā tekstā
const SHOP_ICONS = new Set(["dateks", "balticdata", "m79", "multicore", "eltek"]);
const shopBadge = (id, big) => {
  const n = shopName(id);
  return SHOP_ICONS.has(id)
    ? `<img class="shop-ic${big ? " big" : ""}" src="img/shops/${esc(id)}.png" alt="${esc(n)}" title="${esc(n)}">`
    : `<span class="shop-ic txt${big ? " big" : ""}" title="${esc(n)}">${esc(n.replace(/\.lv$/i, "").slice(0, 2).toUpperCase())}</span>`;
};
const couponsFor = (shopId) => state.coupons.filter((c) => c.shop === shopId);
const getJSON = (u, fb) => fetch(u, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : fb)).catch(() => fb);
const allProducts = () => Object.entries(state.data.categories).flatMap(([cat, ps]) => ps.map((p) => ({ cat, ...p })));
const findProduct = (cat, key) => { const k = state.alias?.[`${cat}/${key}`] || key; return (state.data.categories[cat] || []).find((p) => p.key === k); };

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
const SVG = (body, vb = "0 0 64 40") => `<svg viewBox="${vb}" width="64" height="40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">${body}</svg>`;
// kategorijai atbilstoša ikona, ja preces bildes nav
const CAT_ICONS = {
  videokartes: gpuIcon(),
  procesori: SVG('<rect x="18" y="6" width="28" height="28" rx="3"/><rect x="25" y="13" width="14" height="14" rx="1"/><path d="M23 2v4M32 2v4M41 2v4M23 34v4M32 34v4M41 34v4M14 11h4M14 20h4M14 29h4M46 11h4M46 20h4M46 29h4"/>'),
  "operativa-atmina": SVG('<rect x="4" y="10" width="56" height="18" rx="2"/><path d="M10 15h6v8h-6zM20 15h6v8h-6zM30 15h6v8h-6zM40 15h6v8h-6zM50 15h4v8h-4zM8 28v6M14 28v6M20 28v6M26 28v6M34 28v6M40 28v6M46 28v6M52 28v6"/>'),
  ssd: SVG('<rect x="6" y="8" width="52" height="24" rx="3"/><circle cx="14" cy="20" r="2"/><path d="M24 14h26M24 20h26M24 26h18"/>'),
  matesplates: SVG('<rect x="10" y="2" width="44" height="36" rx="2"/><rect x="18" y="8" width="12" height="12"/><path d="M36 8h12M36 12h12M36 16h12M16 26h32M16 31h32"/>'),
  "barosanas-bloki": SVG('<rect x="6" y="6" width="52" height="28" rx="3"/><circle cx="24" cy="20" r="9"/><path d="M24 11v18M15 20h18M44 14h8M44 20h8M44 26h8"/>'),
  korpusi: SVG('<rect x="18" y="2" width="28" height="36" rx="3"/><circle cx="32" cy="12" r="3"/><path d="M24 22h16M24 27h16M24 32h16"/>'),
};
// krāsainas kategoriju ikonas (pašu zīmētas) vietturim "Bilde nav pieejama"
const PH = (body) => `<svg class="ph-col" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true" stroke="#1d2330" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
const ramStick = (y) => `<rect x="5" y="${y}" width="54" height="15" rx="1.5" fill="#3fb45e"/>${[9, 22, 35, 46].map((x, i) => `<rect x="${x}" y="${y + 3}" width="${i ? 8 : 10}" height="7" rx="1" fill="#4b5563"/>`).join("")}<path d="M5 ${y + 15}h22v-2h4v2h28" fill="none"/><rect x="7" y="${y + 15}" width="20" height="3" fill="#f2c14e"/><rect x="31" y="${y + 15}" width="26" height="3" fill="#f2c14e"/>`;
const fanC = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/>${[0, 72, 144, 216, 288].map((d) => `<path transform="translate(${cx} ${cy}) rotate(${d})" d="M0 ${-r * 0.25}C${r * 0.45} ${-r * 0.35} ${r * 0.55} ${-r * 0.65} ${r * 0.3} ${-r * 0.85}" fill="none"/>`).join("")}<circle cx="${cx}" cy="${cy}" r="${r * 0.22}" fill="#1d2330"/>`;
const PH_ICONS = {
  procesori: PH(`<rect x="6" y="6" width="52" height="52" rx="3" fill="#5fb3a1"/><path d="M6 14l8-8" fill="none"/><rect x="15" y="15" width="34" height="34" rx="5" fill="#ddd3c2"/>
    <text x="32" y="36.5" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="13" fill="#1d2330" stroke="none">CPU</text>
    <path d="M21 24h22M21 41h22" fill="none"/>${[[10, 50], [50, 10], [50, 50]].map(([x, y]) => `<rect x="${x}" y="${y}" width="4" height="4" fill="#1d2330" stroke="none"/>`).join("")}`),
  "operativa-atmina": PH(ramStick(10) + ramStick(36)),
  matesplates: PH(`<rect x="6" y="6" width="52" height="52" rx="2" fill="#4caf50"/><rect x="2" y="14" width="8" height="14" rx="1" fill="#4a7fd4"/>
    <rect x="18" y="16" width="18" height="18" rx="1.5" fill="#f2c14e"/><rect x="22" y="20" width="10" height="10" fill="#3f5560"/>
    <rect x="42" y="12" width="4" height="26" rx="1" fill="#f2c14e"/><rect x="50" y="12" width="4" height="26" rx="1" fill="#f2c14e"/>
    <rect x="16" y="42" width="34" height="4" rx="1" fill="#f2c14e"/><circle cx="20" cy="52" r="2.5" fill="#4a7fd4"/>
    ${[[18, 11], [24, 11], [30, 11], [40, 52], [46, 52]].map(([x, y]) => `<rect x="${x}" y="${y}" width="3" height="3" fill="#1d2330" stroke="none"/>`).join("")}`),
  ssd: PH(`<path d="M6 18h44v28H6v-10a4 4 0 0 0 0-8z" fill="#22a35a"/><path d="M50 21h6v8h-4v4h4v10h-6z" fill="#f2c14e"/>
    <rect x="12" y="23" width="14" height="18" rx="2" fill="#3a3f47"/><rect x="29" y="23" width="14" height="18" rx="2" fill="#3a3f47"/><rect x="45" y="23" width="3" height="8" rx="1" fill="#3a3f47"/>`),
  korpusi: PH(`<rect x="16" y="4" width="32" height="52" rx="2.5" fill="#e9edf2"/><path d="M20 56v4h6v-4M38 56v4h6v-4" fill="#1d2330"/><path d="M20 8v44" fill="none" stroke-width="1.4"/>${fanC(33, 20, 9.5)}${fanC(33, 41, 9.5)}`),
  "barosanas-bloki": PH(`<path d="M4 14l4-6h48l4 6v32H4z" fill="#a9b6f5"/>${fanC(22, 28, 11)}<rect x="40" y="16" width="12" height="7" rx="1" fill="#fff"/><path d="M43 19.5h2M47 19.5h2" fill="none"/>
    <circle cx="10" cy="40" r="1.8" fill="#1d2330"/><circle cx="54" cy="40" r="1.8" fill="#1d2330"/><rect x="42" y="28" width="8" height="6" rx="1" fill="#fff"/>
    <path d="M46 34v14q0 6-6 6H18" fill="none" stroke-width="2.6"/><rect x="10" y="50" width="8" height="8" rx="2" fill="#1d2330"/><path d="M6 52h4M6 56h4" fill="none"/>`),
  dzesetaji: PH(`${[10, 15, 20, 25, 30, 35, 40, 45].map((y) => `<rect x="20" y="${y}" width="38" height="3.2" rx="1" fill="#c9d1db" stroke-width="1.4"/>`).join("")}
    <path d="M27 50v6M51 50v6" fill="none" stroke="#b87333" stroke-width="3"/><rect x="22" y="55" width="34" height="5" rx="1.5" fill="#b87333"/>
    <rect x="4" y="12" width="20" height="36" rx="3" fill="#3a3f47"/>${fanC(14, 30, 8.5)}`),
  hdd: PH(`<rect x="8" y="4" width="48" height="56" rx="4" fill="#c9d1db"/><circle cx="32" cy="27" r="17" fill="#eef1f5"/><circle cx="32" cy="27" r="4" fill="#3a3f47"/>
    <path d="M50 52L36 30" fill="none" stroke-width="3"/><circle cx="50" cy="52" r="3.5" fill="#3a3f47"/>${[[12, 8], [48, 8], [12, 52]].map(([x, y]) => `<circle cx="${x + 2}" cy="${y + 2}" r="1.6" fill="#1d2330" stroke="none"/>`).join("")}`),
  "skanas-kartes": PH(`<path d="M10 14h46v28H20l-4 6h-6z" fill="#2e8b57"/><rect x="4" y="10" width="6" height="44" rx="1" fill="#c9d1db"/>
    <circle cx="7" cy="20" r="2.6" fill="#7ed957"/><circle cx="7" cy="30" r="2.6" fill="#f48fb1"/><circle cx="7" cy="40" r="2.6" fill="#64b5f6"/>
    <rect x="26" y="20" width="14" height="14" rx="1.5" fill="#3a3f47"/><rect x="44" y="20" width="8" height="6" rx="1" fill="#f2c14e"/>
    <path d="M22 42v6h26v-6" fill="#f2c14e"/>`),
  diskdzini: PH(`<rect x="4" y="10" width="56" height="18" rx="2" fill="#3a3f47"/><rect x="10" y="17" width="34" height="3" rx="1" fill="#1d2330"/><circle cx="52" cy="19" r="2" fill="#7ed957" stroke="none"/>
    <circle cx="30" cy="44" r="16" fill="#dfe7f2"/><path d="M18 36a14 14 0 0 1 10-6" fill="none" stroke="#8fd3fe" stroke-width="3"/><path d="M42 52a14 14 0 0 1-10 6" fill="none" stroke="#f8b7d6" stroke-width="3"/><circle cx="30" cy="44" r="4" fill="#fff"/>`),
  termopasta: PH(`<g transform="rotate(-35 32 32)"><rect x="14" y="24" width="32" height="14" rx="2" fill="#e9edf2"/><rect x="18" y="27" width="20" height="8" rx="1" fill="#9aa5b1"/>
    <path d="M46 28h8v6h-8M54 30h6v2h-6" fill="#c9d1db"/><path d="M14 31H6M6 25v12" fill="none" stroke-width="3"/></g><ellipse cx="48" cy="54" rx="9" ry="4" fill="#9aa5b1"/>`),
  konsoles: PH(`<path d="M18 16h28c8 0 12 5 14 13l2 12c1 6-2 10-6 10-3 0-5-2-7-5l-3-4H18l-3 4c-2 3-4 5-7 5-4 0-7-4-6-10l2-12c2-8 6-13 14-13z" fill="#4a7fd4"/>
    <path d="M18 26v12M12 32h12" fill="none" stroke="#fff" stroke-width="4"/><circle cx="44" cy="27" r="3" fill="#7ed957"/><circle cx="50" cy="32" r="3" fill="#f2665e"/><circle cx="44" cy="37" r="3" fill="#f2c14e"/><circle cx="38" cy="32" r="3" fill="#8fd3fe"/>`),
};
PH_ICONS["konsolu-aksesuari"] = PH_ICONS.konsoles;
Object.assign(PH_ICONS, {
  "spelu-pultis": PH(`<path d="M18 18h28c7 0 11 5 13 12l1 10c1 6-2 10-6 10-3 0-5-2-7-5l-3-4H20l-3 4c-2 3-4 5-7 5-4 0-7-4-6-10l1-10c2-7 6-12 13-12z" fill="#3a3f47"/>
    <path d="M18 27v10M13 32h10" fill="none" stroke="#fff" stroke-width="3.4"/><circle cx="45" cy="28" r="2.8" fill="#f2c14e"/><circle cx="50" cy="33" r="2.8" fill="#f2665e"/><circle cx="40" cy="33" r="2.8" fill="#64b5f6"/><circle cx="45" cy="38" r="2.8" fill="#7ed957"/>`),
  speles: PH(`<rect x="14" y="4" width="36" height="56" rx="3" fill="#4a7fd4"/><rect x="14" y="4" width="36" height="9" rx="3" fill="#1d2330"/><rect x="19" y="18" width="26" height="30" rx="2" fill="#f2c14e"/>
    <path d="M24 40l6-12 5 8 3-4 5 8z" fill="#2e8b57" stroke-width="1.6"/><circle cx="38" cy="24" r="3" fill="#fff" stroke-width="1.6"/>`),
  "spelu-austinas": PH(`<path d="M12 36v-6a20 20 0 0 1 40 0v6" fill="none" stroke-width="4"/><rect x="6" y="34" width="13" height="20" rx="5" fill="#f2665e"/><rect x="45" y="34" width="13" height="20" rx="5" fill="#f2665e"/>
    <path d="M12 52q0 8 12 8h4" fill="none" stroke-width="2.4"/><rect x="27" y="57" width="7" height="5" rx="2" fill="#3a3f47"/>`),
  "spelu-klaviaturas": PH(`<rect x="3" y="18" width="58" height="28" rx="3" fill="#3a3f47"/>${[0, 1, 2].map((r) => [0, 1, 2, 3, 4, 5, 6, 7, 8].map((c) => `<rect x="${7 + c * 5.8}" y="${22 + r * 6}" width="4.4" height="4.4" rx="1" fill="${["#f2665e", "#f2c14e", "#7ed957", "#64b5f6", "#b388ff"][(c + r) % 5]}" stroke-width="0.8"/>`).join("")).join("")}
    <rect x="16" y="40" width="32" height="3.6" rx="1" fill="#e9edf2" stroke-width="0.8"/>`),
  "spelu-peles": PH(`<path d="M32 6c-10 0-16 8-16 20v14c0 10 7 18 16 18s16-8 16-18V26C48 14 42 6 32 6z" fill="#3a3f47"/><path d="M32 6v18M16 24h32" fill="none" stroke="#9aa5b1" stroke-width="1.6"/>
    <rect x="30" y="12" width="4" height="8" rx="2" fill="#f2665e" stroke-width="1.4"/><path d="M20 42q12 6 24 0" fill="none" stroke="#64b5f6" stroke-width="2.4"/>`),
  "pelu-paliktni": PH(`<path d="M4 22l40-10 16 22-40 12z" fill="#3a3f47"/><path d="M8 24l35-8 13 18-35 10z" fill="none" stroke="#f2665e" stroke-width="1.6"/>
    <path d="M38 26c-3 1-4 4-3 6l2 3c1 2 4 2 6 1s3-4 2-6l-2-3c-1-1-3-2-5-1z" fill="#e9edf2" stroke-width="1.6"/>`),
  "spelu-kresli": PH(`<path d="M22 4h20c3 0 4 2 4 5l-2 24H20L18 9c0-3 1-5 4-5z" fill="#f2665e"/><path d="M26 8h12l-1 20H27z" fill="#3a3f47" stroke-width="1.4"/>
    <rect x="16" y="32" width="32" height="7" rx="3" fill="#3a3f47"/><path d="M12 26v10h6M52 26v10h-6" fill="none" stroke-width="2.6"/><path d="M32 39v10M20 56l12-7 12 7M32 49v8" fill="none" stroke-width="2.8"/>
    <circle cx="20" cy="57" r="2.4" fill="#1d2330"/><circle cx="44" cy="57" r="2.4" fill="#1d2330"/><circle cx="32" cy="59" r="2.4" fill="#1d2330"/>`),
  monitori: PH(`<rect x="3" y="6" width="58" height="38" rx="3" fill="#3a3f47"/><rect x="7" y="10" width="50" height="30" rx="1.5" fill="#64b5f6"/><path d="M12 34l12-12 8 8 6-5 12 9z" fill="#2e8b57" stroke-width="1.6"/><circle cx="46" cy="18" r="3.4" fill="#f2c14e" stroke-width="1.4"/>
    <path d="M28 44v8M36 44v8" fill="none" stroke-width="3"/><rect x="18" y="52" width="28" height="5" rx="2" fill="#3a3f47"/>`),
  "portativie-datori": PH(`<rect x="10" y="8" width="44" height="32" rx="3" fill="#3a3f47"/><rect x="14" y="12" width="36" height="24" rx="1" fill="#8fd3fe"/><path d="M18 18h18M18 24h24M18 30h14" fill="none" stroke="#fff" stroke-width="2.4"/>
    <path d="M3 44h58l-4 8H7z" fill="#c9d1db"/><path d="M27 44v2h10v-2" fill="none"/>`),
  "spelu-datori": PH(`<rect x="18" y="4" width="30" height="54" rx="3" fill="#3a3f47"/><path d="M22 10v42" fill="none" stroke="#f2665e" stroke-width="2.4"/><circle cx="35" cy="20" r="7" fill="none" stroke="#b388ff" stroke-width="2.4"/><circle cx="35" cy="40" r="7" fill="none" stroke="#64b5f6" stroke-width="2.4"/>
    <path d="M22 58v3h6v-3M38 58v3h6v-3" fill="#1d2330"/>`),
  ruteri: PH(`<rect x="6" y="36" width="52" height="16" rx="4" fill="#e9edf2"/><path d="M14 36L10 10M50 36l4-26" fill="none" stroke-width="3"/>${[16, 24, 32, 40].map((x, i) => `<circle cx="${x}" cy="44" r="2" fill="${["#7ed957", "#7ed957", "#64b5f6", "#f2c14e"][i]}" stroke-width="1"/>`).join("")}
    <path d="M24 22a12 12 0 0 1 16 0M28 27a6 6 0 0 1 8 0" fill="none" stroke="#4a7fd4" stroke-width="2.6"/><circle cx="32" cy="31" r="1.8" fill="#4a7fd4"/>`),
  "arejie-diski": PH(`<rect x="12" y="4" width="40" height="52" rx="6" fill="#4a7fd4"/><rect x="18" y="10" width="28" height="18" rx="2" fill="#8fd3fe" stroke-width="1.4"/><circle cx="32" cy="46" r="2" fill="#7ed957" stroke-width="1.2"/>
    <path d="M32 56v4h10" fill="none" stroke-width="2.6"/><rect x="42" y="56" width="9" height="7" rx="1.5" fill="#c9d1db"/>`),
  "usb-zibatmina": PH(`<g transform="rotate(-30 32 32)"><rect x="20" y="14" width="24" height="38" rx="4" fill="#f2665e"/><rect x="24" y="2" width="16" height="13" rx="1" fill="#c9d1db"/><rect x="27" y="6" width="3.5" height="3.5" fill="#3a3f47" stroke="none"/><rect x="33.5" y="6" width="3.5" height="3.5" fill="#3a3f47" stroke="none"/>
    <circle cx="32" cy="44" r="3" fill="#fff" stroke-width="1.4"/></g>`),
  "web-kameras": PH(`<rect x="12" y="8" width="40" height="30" rx="14" fill="#3a3f47"/><circle cx="32" cy="23" r="10" fill="#1d2330"/><circle cx="32" cy="23" r="5" fill="#4a7fd4" stroke-width="1.4"/><circle cx="34" cy="21" r="1.4" fill="#fff" stroke="none"/><circle cx="46" cy="14" r="1.6" fill="#7ed957" stroke-width="1"/>
    <path d="M32 38v10" fill="none" stroke-width="3"/><path d="M16 56l16-8 16 8z" fill="#c9d1db"/>`),
  mikrofoni: PH(`<rect x="22" y="4" width="20" height="32" rx="10" fill="#c9d1db"/>${[12, 18, 24].map((y) => `<path d="M24 ${y}h16" fill="none" stroke-width="1.4"/>`).join("")}<path d="M16 26a16 16 0 0 0 32 0" fill="none" stroke-width="3"/>
    <path d="M32 42v12" fill="none" stroke-width="3"/><rect x="20" y="54" width="24" height="5" rx="2" fill="#3a3f47"/>`),
  "kabeli-adapteri": PH(`<path d="M14 30c0 18 36 18 36 0" fill="none" stroke-width="3.4"/><rect x="8" y="10" width="12" height="20" rx="2" fill="#3a3f47"/><path d="M9 4h10l1 6H8z" fill="#c9d1db"/>
    <rect x="44" y="10" width="12" height="20" rx="2" fill="#3a3f47"/><path d="M45 4h10v6H45z" fill="#c9d1db"/><path d="M47 6h6" fill="none" stroke-width="1.2"/>`),
  "vr-brilles": PH(`<path d="M8 22h48c3 0 5 2 5 5v14c0 3-2 5-5 5H42l-5-6h-10l-5 6H8c-3 0-5-2-5-5V27c0-3 2-5 5-5z" fill="#e9edf2"/>
    <rect x="9" y="27" width="18" height="11" rx="3" fill="#3a3f47"/><rect x="37" y="27" width="18" height="11" rx="3" fill="#3a3f47"/><path d="M14 22l4-6h28l4 6" fill="#c9d1db"/>`),
});
Object.assign(PH_ICONS, {
  telefoni: PH(`<rect x="18" y="3" width="28" height="58" rx="5" fill="#3a3f47"/><rect x="21" y="9" width="22" height="44" rx="1.5" fill="#64b5f6"/><path d="M28 6h8" fill="none" stroke="#9aa5b1" stroke-width="1.6"/>
    ${[[24, 13], [32, 13], [24, 22], [32, 22], [24, 31], [32, 31]].map(([x, y], i) => `<rect x="${x}" y="${y}" width="6" height="6" rx="1.6" fill="${["#f2c14e", "#7ed957", "#f2665e", "#fff", "#b388ff", "#f2c14e"][i]}" stroke-width="1"/>`).join("")}<circle cx="32" cy="57" r="1.6" fill="#9aa5b1" stroke="none"/>`),
  plansetdatori: PH(`<rect x="6" y="8" width="52" height="46" rx="5" fill="#3a3f47"/><rect x="11" y="13" width="42" height="36" rx="1.5" fill="#8fd3fe"/><path d="M15 42l10-11 7 7 5-4 12 8z" fill="#2e8b57" stroke-width="1.6"/><circle cx="44" cy="21" r="3.4" fill="#f2c14e" stroke-width="1.4"/>`),
  televizori: PH(`<rect x="2" y="8" width="60" height="38" rx="2.5" fill="#1d2330"/><rect x="5" y="11" width="54" height="32" rx="1" fill="#4a7fd4"/><path d="M5 34q14-10 27-2t27-4v15H5z" fill="#2e8b57" stroke="none"/><circle cx="16" cy="20" r="4" fill="#f2c14e" stroke="none"/>
    <path d="M14 46l-4 9M50 46l4 9" fill="none" stroke-width="3"/>`),
  viedpulksteni: PH(`<path d="M22 4h20l-2 12H24zM24 48h16l2 12H22z" fill="#3a3f47"/><rect x="14" y="14" width="36" height="36" rx="9" fill="#3a3f47"/><rect x="18" y="18" width="28" height="28" rx="6" fill="#1d2330"/>
    <path d="M24 33h4l3-7 4 13 3-6h4" fill="none" stroke="#7ed957" stroke-width="2.2"/><rect x="50" y="26" width="4" height="9" rx="1.5" fill="#9aa5b1"/>`),
  austinas: PH(`<path d="M12 38v-8a20 20 0 0 1 40 0v8" fill="none" stroke-width="4"/><rect x="6" y="34" width="14" height="22" rx="6" fill="#4a7fd4"/><rect x="44" y="34" width="14" height="22" rx="6" fill="#4a7fd4"/>
    <rect x="10" y="38" width="6" height="14" rx="3" fill="#8fd3fe" stroke-width="1.2"/><rect x="48" y="38" width="6" height="14" rx="3" fill="#8fd3fe" stroke-width="1.2"/>`),
  skalruni: PH(`<rect x="14" y="4" width="36" height="56" rx="5" fill="#3a3f47"/><circle cx="32" cy="18" r="7" fill="#c9d1db"/><circle cx="32" cy="18" r="2.5" fill="#1d2330"/><circle cx="32" cy="42" r="12" fill="#c9d1db"/><circle cx="32" cy="42" r="5" fill="#1d2330"/>`),
  printeri: PH(`<rect x="16" y="4" width="32" height="16" rx="1" fill="#fff"/><path d="M6 20h52c2 0 4 2 4 4v20H2V24c0-2 2-4 4-4z" fill="#c9d1db"/><rect x="14" y="38" width="36" height="22" rx="1" fill="#fff"/>
    <path d="M20 45h24M20 50h24M20 55h16" fill="none" stroke="#4a7fd4" stroke-width="2"/><circle cx="52" cy="28" r="2.4" fill="#7ed957" stroke-width="1"/>`),
  fotokameras: PH(`<path d="M4 20c0-3 2-5 5-5h10l4-6h18l4 6h10c3 0 5 2 5 5v30c0 3-2 5-5 5H9c-3 0-5-2-5-5z" fill="#3a3f47"/><circle cx="32" cy="34" r="14" fill="#c9d1db"/><circle cx="32" cy="34" r="8" fill="#4a7fd4"/><circle cx="35" cy="31" r="2" fill="#fff" stroke="none"/>
    <rect x="48" y="20" width="7" height="4" rx="1" fill="#f2c14e" stroke-width="1"/>`),
  "power-bank": PH(`<rect x="14" y="4" width="36" height="56" rx="6" fill="#3a3f47"/><path d="M35 14l-9 17h8l-4 15 11-20h-8l3-12z" fill="#f2c14e" stroke-width="1.6"/>${[0, 1, 2, 3].map((i) => `<rect x="${21 + i * 6}" y="52" width="4" height="3" rx="1" fill="${i < 3 ? "#7ed957" : "#9aa5b1"}" stroke="none"/>`).join("")}`),
});
const catIcon = (cat) => PH_ICONS[cat] || CAT_ICONS[cat] || CAT_ICONS.procesori;
const CAT_NAMES = { videokartes: "Videokarte", procesori: "Procesors", "operativa-atmina": "Operatīvā atmiņa", ssd: "SSD disks", matesplates: "Mātesplate", "barosanas-bloki": "Barošanas bloks", korpusi: "Datora korpuss", dzesetaji: "Dzesētājs", hdd: "Cietais disks", "skanas-kartes": "Skaņas karte", diskdzini: "Diskdzinis", termopasta: "Termopasta", konsoles: "Spēļu konsole", "konsolu-aksesuari": "Konsoles aksesuārs",
  speles: "Spēle", "spelu-pultis": "Spēļu pults", "spelu-austinas": "Austiņas", "spelu-klaviaturas": "Klaviatūra", "spelu-peles": "Pele", "pelu-paliktni": "Peles paliktnis", "spelu-kresli": "Krēsls", "vr-brilles": "VR brilles",
  monitori: "Monitors", "portativie-datori": "Portatīvais dators", "spelu-datori": "Spēļu dators", ruteri: "Rūteris", "arejie-diski": "Ārējais disks", "usb-zibatmina": "USB zibatmiņa", "web-kameras": "Web kamera", mikrofoni: "Mikrofons", "kabeli-adapteri": "Kabelis / adapteris",
  telefoni: "Mobilais telefons", plansetdatori: "Planšetdators", televizori: "Televizors", viedpulksteni: "Viedpulkstenis", austinas: "Austiņas", skalruni: "Skaļrunis", printeri: "Printeris", fotokameras: "Fotokamera", "power-bank": "Ārējā baterija" };
// liels, saprotams vietturis, ja bildes nav: ikona + kategorijas nosaukums
const placeholder = () => `<span class="ph"><span class="ph-t">Bilde nav pieejama</span></span>`;
// veikalu "nav bildes" vietturi (Eltek pelēkie kalni, Multicore "coming soon") – tos nerādām
const NOIMG = /nofoto|no[-_]?(?:image|photo|foto|picture)|comingsoon|coming[-_]soon|placeholder|default[-_]?image/i;
// src var būt viens URL vai saraksts; ja bilde neielādējas, mēģina nākamo, beigās rāda kategorijas ikonu
const imgWell = (src, alt, cls = "", cat = "videokartes") => {
  const list = [...new Set((Array.isArray(src) ? src : [src]).filter(Boolean).map(safeUrl).filter((u) => u !== "#" && !NOIMG.test(u)))];
  if (!list.length) return `<div class="img-well ${cls}">${placeholder(cat)}</div>`;
  return `<div class="img-well ${cls}"><img src="${esc(list[0])}" data-fb="${esc(JSON.stringify(list.slice(1)))}" data-cat="${esc(cat)}" alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer" onerror="imgFallback(this)"></div>`;
};
// piedāvājuma bilde; procesoriem (viena un tā pati prece visos veikalos) ja nav, ņem cita veikala bildi
const offerImgs = (cat, p, o) => [o.image, o.image_fb, ...(cat === "procesori" ? prodImgs(p) : [])];
window.imgFallback = (img) => {
  const rest = JSON.parse(img.dataset.fb || "[]");
  if (rest.length) { img.dataset.fb = JSON.stringify(rest.slice(1)); img.src = rest[0]; return; }
  const t = document.createElement("template"); t.innerHTML = placeholder(img.dataset.cat); img.replaceWith(t.content.firstChild);
};
// produkta bilžu kandidāti: galvenā + visu piedāvājumu bildes (citā veikalā bilde var būt pieejama)
const prodImgs = (p) => [p.image, ...(p.offers || []).flatMap((o) => [o.image, o.image_fb])].filter(Boolean).slice(0, 8);
window.GPU_ICON = GPU_ICON;

async function load() {
  const [offers, coupons, history, specs, details, cpuSpecs, ohist] = await Promise.all([
    getJSON("data/offers.json", null), getJSON("data/coupons.json", { coupons: [] }),
    getJSON("data/history.json", {}), getJSON("data/gpu-specs.json", { models: {} }), getJSON("data/details.json", {}), getJSON("data/cpu-specs.json", { models: {} }), getJSON("data/offer-history.json", {}),
  ]);
  state.ohist = ohist;
  if (!offers) throw new Error("nav cenu datu");
  Object.assign(state, { data: offers, coupons: coupons.coupons || [], history, specs: specs.models || {}, cpu: cpuSpecs.models || {} });
  // profesionālās kartes (bez modeļa atslēgas, tikai MPN): specifikācija pēc nosaukuma
  const PRO_MAP = [
    [/rtx\s*pro\s*6000/i, "rtx-pro-6000-blackwell"], [/rtx\s*pro\s*5000/i, "rtx-pro-5000-blackwell"], [/rtx\s*pro\s*4500/i, "rtx-pro-4500-blackwell"],
    [/rtx\s*pro\s*4000/i, "rtx-pro-4000-blackwell"], [/rtx\s*pro\s*2000/i, "rtx-pro-2000-blackwell"],
    [/6000\s*ada/i, "rtx-6000-ada"], [/5000\s*ada/i, "rtx-5000-ada"], [/4500\s*ada/i, "rtx-4500-ada"], [/4000\s*ada/i, "rtx-4000-ada"], [/2000E?\s*ada|rtx\s*2000E/i, "rtx-2000-ada"],
    [/rtx\s*a2000|\bA2000\b/i, "rtx-a2000"], [/rtx\s*a1000|\bA1000\b/i, "rtx-a1000"], [/rtx\s*a400\b|\bA400\b/i, "rtx-a400"],
    [/\bT1000E?\b/i, "t1000"], [/\bT400E?\b/i, "t400"],
    [/\bW7800\b/i, "radeon-pro-w7800"], [/\bW7600\b/i, "radeon-pro-w7600"], [/\bW7500\b/i, "radeon-pro-w7500"], [/\bW6400\b/i, "radeon-pro-w6400"], [/WX\s*3200/i, "radeon-pro-wx-3200"],
    [/\bR?9700\b.*(?:AI|PRO)|AI\s*PRO\s*R?9700/i, "radeon-ai-pro-r9700"], [/arc\s*pro\s*b60/i, "arc-pro-b60"], [/arc\s*pro\s*b50/i, "arc-pro-b50"],
  ];
  // viena modeļa darba kartes no dažādiem ražotājiem/veikaliem (PNY, NVIDIA, BULK, Retail) apvieno vienā produktā;
  // atsevišķi paliek tikai būtiski atšķirīgi varianti: Max-Q (300 W) un Server Edition (pasīvā dzesēšana)
  const PRO_NAME = (k) => k.replace(/^radeon-ai-pro-r/, "AMD Radeon AI PRO R").replace(/^radeon-pro-wx-/, "AMD Radeon PRO WX ").replace(/^radeon-pro-/, "AMD Radeon PRO ")
    .replace(/^arc-pro-/, "Intel Arc PRO ").replace(/^rtx-pro-(\d+)-blackwell/, "NVIDIA RTX PRO $1 Blackwell").replace(/^rtx-(\d+)-ada/, "NVIDIA RTX $1 Ada")
    .replace(/^rtx-a/, "NVIDIA RTX A").replace(/^t(\d)/, "NVIDIA T$1").replace(/-max-q$/, " Max-Q").replace(/-server$/, " Server Edition").toUpperCase()
    .replace(/BLACKWELL/, "Blackwell").replace(/ADA/, "Ada").replace(/RADEON/, "Radeon").replace(/INTEL ARC/, "Intel Arc").replace(/SERVER EDITION/, "Server Edition").replace(/MAX-Q/, "Max-Q");
  const merged = new Map(), keep = [];
  for (const p of offers.categories.videokartes || []) {
    const hit = p.key.startsWith("mpn-") && !state.specs[p.key] && PRO_MAP.find(([rx]) => rx.test(p.name));
    if (!hit || !state.specs[`pro-${hit[1]}`]) { keep.push(p); continue; }
    const variant = /max-?q/i.test(p.name) ? "-max-q" : /server/i.test(p.name) ? "-server" : "";
    const key = `pro-${hit[1]}${variant}`;
    if (!state.specs[key]) state.specs[key] = { ...state.specs[`pro-${hit[1]}`], ...(variant === "-max-q" ? { tdp: 300 } : {}) };
    let m = merged.get(key);
    if (!m) { m = { key, name: PRO_NAME(hit[1] + variant), offers: [], members: [] }; merged.set(key, m); keep.push(m); }
    m.offers.push(...p.offers); m.members.push(p.key); if (!m.image && p.image) m.image = p.image;
    (state.alias ||= {})[`videokartes/${p.key}`] = key;
  }
  for (const m of merged.values()) {
    m.offers.sort((a, b) => a.price - b.price);
    m.min_price = m.offers[0].price; m.shop_count = new Set(m.offers.map((o) => o.shop)).size;
    const h = {};
    for (const k of m.members) for (const [d, v] of Object.entries(history[`videokartes/${k}`] || {})) h[d] = Math.min(h[d] ?? Infinity, v);
    history[`videokartes/${m.key}`] = h;
    delete m.members;
  }
  if (offers.categories.videokartes) offers.categories.videokartes = keep;
  // procesori bez modeļa atslēgas (tikai MPN): specifikāciju atrod pēc modeļa nosaukumā
  for (const p of offers.categories.procesori || []) {
    if (!p.key.startsWith("mpn-") || state.cpu[p.key]) continue;
    const key = cpuKeyOf(p.name, p.key);
    if (key && state.cpu[key]) state.cpu[p.key] = state.cpu[key];
  }
  // drošības filtrs: svešas preces paslēpj uzreiz, vēl pirms nākamā datu atjaunojuma (tas pats ir arī skrāpētājā)
  const JUNK = {
    ssd: /batter|energizer|stiprinājum|voip|vertical|external|\busb\b|usb-c|\b(?:10|15) ?000\b|\brpm\b|apgr/i,
    procesori: /radiatora ventilator|ventilatora komplekt|termisk\w* ventilator|heatsink|deqster|zelts/i,
    "operativa-atmina": /(?<![-/])\b[45]G\b|smartphone|viedtālrun/i,
    matesplates: /platform|barebone|barošanas bloks|\bpsu\b|sistēma\b|sistēmas audio|\bsystem\b|uzmava|administrēšanas modul|saskarnes plate|meitasplate|aizmugures panel|cipherlab|terminālim|\bmodulis\b|\buno r4\b|\blcd\b|mātes padome|c tipa kartes|\b[1-4]U\b|mini component|skaļrun|speaker|tumba|\bMX[- ]ST\d|moduł|\bTPM\b|front\b.*panel|case acc|elitedesk/i,
  };
  // rūpnieciskie / telekomunikāciju (DIN sliedes, 12/24/48 V) bloki, lādētāji u.c. nav datora barošanas bloki
  JUNK["barosanas-bloki"] = /\bdin\b|mean ?well|\b[NHESM]DR-\d|\bDR[CLPU]-|\bLRS-|\bDL2-|PWR-\d+-\d+|PWR-IE|industri|rūpniec|komutācijas barošanas|\bGPV\b|\b(?:12|24|48)\s?V\s*(?:\/|DC\b|līdzstrāv)|\b48V\b|charger|lādētāj|travel|PSC-12|cambium|\bPoE\b|kontaktligzd|montāžas kārba|shēmas plate|barošanas gals|\bhama\b|laskomex|schneider|ernitec|watercool|slēgšanas barošanas|\bCAC-\d|^\d+\s?(?:W|vatu)\b|DL\d{3}|ML\d{3}|\b1U\b|HTPLG|ht\s?plg|hot\s?plug|hot-plug|karstās|kopēj\w* slot|common slot|\bG[5-9]\b|^SPS\b|hepb|maiņstrāvas barošanas apgāde|\bHPE?\b|\bdell\b|lenovo|fujitsu|supermicro|redundant|rezerves barošanas|(?<!pc\/)(?<!pc-\/)server|serverim|synology|qnap|qi2|kickstand|wireless|bezvadu|trafo|transformat|\bLED\s?\d|barkan|\bpoly\b|star micronics|epson|digitus|netgear|shoes|apavi|dynafit|14fan|gaming box|stiprinājum|kronšteins|mount\b|\bTV\b|mikrotik|televes|picokom|\d+\s?mA\b/i;
  // dzesētājos: M.2 SSD radiatori, filtri, tīrīšanas līdzekļi, rotaļlietas, instrumenti u.c.
  JUNK.dzesetaji = /m\.2\b|\bssd\b|nvme|logotip|\blogo\b|tīrīš|\bipa\b|isopropy|clean|rotaļ|plīš|plush|leantoys|dinozaur|fidget|riepu|mērītāj|skrūv|griezēj|termopudel|thermos|\bfiltr|dust filter|spilventiņ|ptm7950|mounting kit|montāžas komplekt|mocowa|thinkcentre|\btoy\b|akumulator|lamborghini|sastatn|scaffold|rusztowan|ride-?on|bērnu|\bauto\b|\bcars?\b|4x4|pinokio|\bmāja\b|videoreģistr|dashcam|teleskop|stipr[iī]nājum|\bskava\b|eiskoffer|koferis|instrument|dzesēšanas sistēmas de|cooling system part|ūdens bloks|\bwater ?block\b|\bWB\b|\bEK-FC|EK-Quantum Torque|sūknis|\bpump\b|terminālis|\bterminal\b|adapter|šķidrums|coolant|kristāli|\bradiators\b|radiatora bloks|fitting|eiszapfen|eisfluegel|eisdecke|vairāku barošanas|do wentylatorów|splitter|sadalītāj|^[A-Za-z][\w!.-]*(?:\s[A-Za-z][\w!.-]*)?\s[\d-]{5,}\s*$/i;
  // dzesētājiem pozitīvā pārbaude: jābūt ventilatoram/dzesētājam (vārds, izmērs vai ražotājs), nevis piederumam
  const COOL_POS = /fan|ventil|wentyl|l[uü]fter|cool|dzes|aio\b|liquid|šķidr|freezer|radiator|\b\d{2,3}\s?mm\b|\b\d{2,3}\s?x\s?\d{2,3}|\bpwm\b|argb|\brgb\b|heatsink|tower|\bNF-|\bNH-|\bNL-|alpine|\bP\d{1,2}\b|pure (?:wings|rock|loop)|silent wings|dark rock|shadow rock|light wings|eisbaer|galahad|kraken|hyper|castle|assassin|peerless|phantom spirit|frozen|gammaxx|\bA[GKSW]?\d{3}\b|\bL[ESTQ]\d{3}|\bAW-\d|\bXF\d{3}|XPF\d|SL-INF|uni fan|\bLC\d{3}|\bCL-F|\bST\d{2,3}\b|\bRS-?\d|\bAF\d{2,3}|\bSP\d{2,3}|\bQL\d|\bLL\d|\bML\d|\bF\d{2,3}\b|pera|stella|fortis|grandis|spartan|polaris|wraith|\bL-\d{4,5}|\bA-\d{2}\b|ryujin|ryuo|\bice|kühler|chłodz|^cpu\b|alpenf|noiseblocker|rampage|redragon|titan|cryorig|silentware|sudokoo|tryx|tcomas|mystique/i;
  const COOL_ACC = /\bNM-[A-Z]|\bNA-(?!FK)[A-Z]|antywibr|kołk|kolki|anti-?vibration|\brumba\b|^(?!.*\b(?:pack|fans?|ventilator\w*)\b).*\bhub\b|\bfan hub\b(?!.*pack)|kontrolieris|vibrācij|atvienošan|anti-?vibr|metāla|grill|\breste\b|^montāž|montāžas kom|pagarinātāj|\bCL-O\d|\bCL-W\d{3}-\w+-A\s+(?:datora dzesēšanas|computer cool)|^Thermaltake CL-W\d{3}-[\w-]+$|\bpacific\b|G\s?1\/4|PETG|\btube\b(?! fan)|caurules|concentrate|\b\d(?:[.,]\d)?\s?g\b|seagate|CLR-M2|ZM-MH10/i;
  JUNK["pelu-paliktni"] = /delnu balst|plaukstas balst|wrist/i;
  JUNK["spelu-pultis"] = /adapteris|quick release|lādē|charg|stacij|dock|etui|maciņ|uzlīm|thumb ?grip|kabelis|turētāj|statīv|baterij|battery|\bmAh\b/i;
  JUNK["spelu-kresli"] = /floor pad|\bpad\b|grīdas|paklāj|\bmat\b|ritentiņ|\bwheels?\b|footrest|cushion|spilven|pārvalk/i;
  JUNK.korpusi = /maciņ|\bsleeve\b|\bpouch\b|soma\b|\bbag\b|telefona|planšet|\bhdd\b.*(?:enclosure|korpus)|ārēj\w* korpus|laptop|pavad|\blente\b|puzzl|briefcase|portfel|backpack|mugurso|shoulder strap|^already en|plaukta stiprinājums|rotaļ|zewnętrzn|pioneer|darbvirsma/i;
  JUNK["portativie-datori"] = /klēpjdatoram|\b\d{2,3}\s?W,|schutzhülle|track ?cap|atomic mass|star wars|\bEHS\b|warranty|garantij|\bNV\d{3}|taurus|\(GB\d{3}\)|replikator|replicator|\bdock/i;
  JUNK.ruteri = /\bcrs\d|\bcss\d|access reader|\bdoor\b|keystone|patch|\bq?sfp|\bdac\b|\bnvr\b|cloudkey|display cast|poweramp|starter kit|vision|tray|rack|\bstand\b|montāžas|^Ubiquiti (?:Wave|Z Ubiquiti|UniFi Protect|G\d)|xgs-pon|netfiber|netpower|powerbox/i;
  JUNK["spelu-datori"] = /hyperion|\bGR701\b|btf edition/i;
  JUNK.monitori = /neomounts|monitory|uchwyt/i;
  const MIN_PRICE = { "portativie-datori": 150, "spelu-datori": 350, monitori: 50 };
  // acīmredzami kļūdainas cenas (veikala lapas kļūda), piem. korpuss par 251 911 €
  const MAX_PRICE = { korpusi: 3000, "barosanas-bloki": 3000, matesplates: 5000, "operativa-atmina": 30000, ssd: 40000, procesori: 30000, videokartes: 100000 };
  for (const [cat, ps] of Object.entries(offers.categories)) {
    const rx = JUNK[cat], max = MAX_PRICE[cat] || Infinity;
    offers.categories[cat] = ps.filter((p) => {
      const os = p.offers.filter((o) => !(rx && rx.test(o.title)) && !(cat === "dzesetaji" && (COOL_ACC.test(o.title) || !(COOL_POS.test(o.title) || o.brand))) && o.price > (MIN_PRICE[cat] || 0) && o.price <= max);
      if (os.length === p.offers.length) return true;
      if (!os.length) return false;
      p.offers = os; p.min_price = Math.min(...os.map((o) => o.price)); p.shop_count = new Set(os.map((o) => o.shop)).size;
      return true;
    });
  }
  // VR brilles: viens modelis + atmiņa = viena kartīte (veikali raksta "Meta Oculus Quest 3S 256GB White" un "Oculus Meta Quest 3S, 256GB")
  if (offers.categories["vr-brilles"]) {
    const VR = [["Meta Quest 3S", /quest\s?3\s?s\b/i], ["Meta Quest 3", /quest\s?3\b/i], ["Meta Quest 2", /quest\s?2\b/i], ["PlayStation VR2", /(?:playstation|ps)\s?vr\s?2|\bvr2\b/i],
      ["HTC Vive Focus Vision", /vive focus vision/i], ["ASUS ROG XREAL R1 AR brilles", /xreal r1/i], ["Pico 4 Ultra", /pico\s?4\s?ultra/i]];
    const byKey = new Map();
    for (const p of offers.categories["vr-brilles"]) {
      const t = p.offers[0].title, m = VR.find(([, rx]) => rx.test(t)), gb = /\b(64|128|256|512)\s?GB\b/i.exec(t);
      const name = m ? m[0] + (gb ? ` ${gb[1]} GB` : "") : null, k = name || p.key;
      const q = byKey.get(k);
      if (!q) { if (name) { p.name = name; p.key = "vr-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-"); } byKey.set(k, p); continue; }
      q.offers.push(...p.offers.filter((o) => !q.offers.some((x) => x.url === o.url)));
      q.offers.sort((x, y) => x.price - y.price); q.min_price = q.offers[0].price; q.shop_count = new Set(q.offers.map((o) => o.shop)).size; q.image = q.image || p.image;
    }
    offers.categories["vr-brilles"] = [...byKey.values()];
  }
  // mātesplates bez mikroshēmas un ligzdas (nesaprotami nosaukumi) un klēpjdatoru plates – ārā
  if (offers.categories.matesplates) offers.categories.matesplates = offers.categories.matesplates.filter((p) => {
    if (/\bxps\b|klēpj|laptop|notebook|thinkpad|elitebook|latitude|ideapad|vivobook|zenbook|macbook|\bBRZ\b|\|\s*atjau/i.test(p.name)) return false;
    const m = mbInfo(p.name); if (!(m.chip || m.sock)) return false;
    p.name = p.name.replace(/^(?:pamatplate|mātesplate)\s+/i, "");
    return true;
  });
  // veikalu priekšvārdi nosaukumos ("Dzesētājs …", "Cietais disks …", "Ārējais diskdzinis …") – ārā, lai saraksts ir vienāds
  const PRE = /^(?:Dzesētājs|Procesora dzesētājs|CPU|Cietais disks|HDD(?: Desktop| NAS)?|Skaņas karte|USB skaņas karte|Ārējā skaņas karte|Ārējais diskdzinis|Ārējais CD\/DVD rakstītājs|Iekšējais diskdzinis|Termopasta|Spēļu konsole)\s+/i;
  for (const cat of Object.keys(EXTRA)) for (const p of offers.categories[cat] || []) p.name = p.name.replace(PRE, "").replace(/^\w/, (c) => c.toUpperCase());
  // spēļu zonas kategorijās veikali nosaukuma sākumā liek preces veidu ("Austiņas …", "Datorkrēsls …") – ārā, lai saraksts ir tīrs
  const GPRE = /^(?:Spēļu |Bezvadu |Vadu )?(?:Austiņas|Klaviatūra|Klawiatura|Datorpele|Pele|Peles paliktnis|Peļu paliktnis|Datorpeles paliktnis|Datorkrēsls|Spēļu krēsls|Krēsls|VR brilles|Spēļu kontrolieris|Spēļu kontrolieri|Kontrolieris|Spēļu stūre|Stūre)\s+/i;
  for (const ps of Object.values(offers.categories)) for (const p of ps) if (p.name.includes("*IR UZ VIETAS")) p.name = p.name.replace(/\s*\*IR UZ VIETAS!?\*:?\s*/gi, " ").trim();
  // poļu valodas vārdi veikalu nosaukumos – latviski (vai ārā), lai lapā nav poļu teksta
  // tas pats saraksts kā scraper/polish.py (poļu vārdi -> latviski; neiztulkotie vārdi ar poļu burtiem tiek izmesti)
  const PL_WORDS = [[/Nagrywarka zewn[eę]trzna/gi, "Ārējais DVD rakstītājs"], [/zewn[eę]trzna karta graficzna/gi, "ārējā video uztveršanas karte"], [/Pad termoprzewodz[aą]cy/gi, "Termopaliktnis"], [/termoprzewodz[aą]c\w*/gi, "termo"], [/Nap[eę]d optyczny/gi, "Diskdzinis"], [/dysk optyczny/gi, "optiskais diskdzinis"], [/\boptyczn\w*/gi, "optiskais diskdzinis"], [/Dysk SSD/gi, "SSD disks"], [/\bDysk\w*/gi, "disks"], [/Karta sieciowa/gi, "Tīkla karte"], [/Karta graficzna/gi, "Videokarte"], [/P[lł]yta g[lł][oó]wna/gi, "Mātesplate"], [/Zasilacz(?=ATX)/gi, "Barošanas bloks "], [/\bZasilacz\w*/gi, "Barošanas bloks"], [/z wentylatorem/gi, "ar ventilatoru"], [/\bWentylator\w*/gi, "Ventilators"], [/Ch[lł]odzenie\w*/gi, "Dzesēšana"], [/\bObudow\w*/gi, "Korpuss"], [/\bPami[eę][cć]\w*/gi, "Atmiņa"], [/\bKlawiatur\w*/gi, "Klaviatūra"], [/\bmechaniczn\w*/gi, "mehāniskā"], [/\bmembranow\w*/gi, "membrānas"], [/\bgamingow\w*/gi, "spēļu"], [/dla graczy/gi, "spēlētājiem"], [/\bbezprzewodow\w*/gi, "bezvadu"], [/\bprzewodow\w*/gi, "ar vadu"], [/z pod[sś]wietleniem/gi, "ar apgaismojumu"], [/\bpod[sś]wietl\w*/gi, "ar apgaismojumu"], [/\bPodk[lł]adk\w*/gi, "peles paliktnis"], [/\bMysz\w*/gi, "Pele"], [/\bS[lł]uchawk\w*/gi, "Austiņas"], [/\bFotel\w*/gi, "Krēsls"], [/\bG[lł]o[sś]nik\w*/gi, "Skaļruņi"], [/\bKamera internetowa/gi, "Web kamera"], [/\bCzytnik\w*/gi, "Lasītājs"], [/\bKabel\b/gi, "Kabelis"], [/\bPrzew[oó]d\w*/gi, "Vads"], [/\b[LŁ]adowark\w*/gi, "Lādētājs"], [/\bUchwyt\w*/gi, "Stiprinājums"], [/\bmonitory\b/gi, "monitoriem"], [/\bZestaw\w*/gi, "Komplekts"], [/Stacja dokuj[aą]ca|\bdokuj[aą]c\w*/gi, "dokstacija"], [/\bEtui(?:konsol[eę])?/gi, "Maciņš"], [/Deluxekonsol[eę]/gi, "Deluxe maciņš"], [/szk[lł]o hartowane|\bhartowan\w*/gi, "aizsargstikls"], [/folia ochronna/gi, "aizsargplēve"], [/\bnak[lł]adk\w*/gi, "uzlikas"], [/\bTorba\b/gi, "Soma"], [/\bPokrowiec\b/gi, "Pārvalks"], [/\bFutera[lł]\b/gi, "Futrālis"], [/\bOs[lł]on\w*/gi, "Aizsargs"], [/\bKierownic\w*/gi, "Stūre"], [/\bPeda[lł]y\b/gi, "Pedāļi"], [/\bKontroler\b/gi, "Kontrolieris"], [/z wymienn[aą] bateri[aą]/gi, "ar maināmu akumulatoru"], [/\bBateri\w*/gi, "Akumulators"], [/\bprzeno[sś]n\w*/gi, "portatīvs"], [/\bKONSOLA\b/gi, "Konsole"], [/\bGIER\b/gi, "spēles"], [/\bGry\b/gi, "Spēles"], [/Wisz[aą]cy Stoj[aą]cy Automat|Automat\s?Stoj[aą]c\w* Na/gi, "spēļu automāts"], [/\bpada\b/gi, "pultij"], [/\bdo konsoli\b/gi, "konsolei"], [/\bdo pad[oó]w/gi, "pultīm"], [/\bkonsolę\b/gi, "konsolei"], [/\bpod(?=Nintendo|PS|Xbox)/gi, "priekš "], [/\bz oknem\b/gi, "ar logu"], [/\bdachowy\b/gi, "jumta"], [/\bszaf\b/gi, "skapjiem"], [/\bpasywny\b/gi, "pasīvs"], [/\brejestratora\b/gi, "videoreģistratoram"], [/\bczarno-\w+/gi, "melns"], [/\bczarn\w*/gi, "melns"], [/\bbia[lł][aey]\b|\bbia[lł]y\b/gi, "balts"], [/\bszar[aey]\b|\bszary\b/gi, "pelēks"], [/\bsrebrn\w*-?/gi, "sudraba"], [/\bczerwon\w*/gi, "sarkans"], [/\bniebiesk\w*/gi, "zils"], [/\bzielon\w*/gi, "zaļš"], [/\br[oó][zż]ow\w*/gi, "rozā"], [/\bsza[lł]wiow\w*/gi, "zaļš"], [/\bzewn[eę]trzn\w*/gi, "ārējais"], [/\bwewn[eę]trzn\w*/gi, "iekšējais"], [/\boraz\b/gi, "un"], [/\bdla\b/gi, "priekš"], [/\bdo\b(?= [A-Z0-9])/gi, "priekš"], [/\bNA TV\b/gi, "TV"], [/\bdwupasmow\w*/gi, "divjoslu"], [/\btrzypasmow\w*/gi, "trīsjoslu"], [/\bjednopasmow\w*/gi, "vienjoslas"], [/^i komputerow\w*/gi, "Datora skaļruņi"], [/^i sufitow\w*/gi, "Griestu skaļruņi"], [/\bkomputerow\w*/gi, "datora"], [/\bsufitow\w*/gi, "griestu skaļrunis"], [/\bkom[oó]rkow\w*/gi, "Mobilais telefons"], [/\bstacjonarn\w*/gi, "Galda telefons"], [/\banalogow\w*/gi, "analogā"], [/\bnatychowy\b|\bnatychmiastow\w*/gi, "Momentfoto kamera"], [/\bDru(?:k|karka)? laserow\w*|\bDrua laserow\w*/gi, "Lāzerprinteris"], [/\bDru(?:k|karka)? atramentow\w*|\bDrua atramentow\w*/gi, "Tintes printeris"], [/\bTelewizor\w*/gi, "Televizors"]];
  const dePL = (t) => (t ? PL_WORDS.reduce((x, [rx, lv]) => x.replace(rx, lv), t.replace(/\*[^*]{2,40}\*|\bIR UZ VIETAS!?|\bAKCIJA!?|\bJAUNUMS!?|\bTOP PRECE!?/gi, " ")).replace(/\S*[ąćęłńśźżĄĆĘŁŃŚŹŻ]\S*/g, "").replace(/\s{2,}/g, " ").replace(/^[\s,-]+|[\s,-]+$/g, "") : t);
  for (const ps of Object.values(offers.categories)) for (const p of ps) { p.name = dePL(p.name); for (const o of p.offers) o.title = dePL(o.title); }
  for (const cat of ["spelu-austinas", "spelu-klaviaturas", "spelu-peles", "pelu-paliktni", "spelu-kresli", "vr-brilles", "spelu-pultis"]) for (const p of offers.categories[cat] || []) p.name = p.name.replace(GPRE, "").replace(/^\w/, (c) => c.toUpperCase());
  // vienādas konsoles (modelis + atmiņa + ar/bez diskdziņa) no dažādiem veikaliem/krāsām – viena prece
  // konsoļu sarakstā iejukuši aksesuāri (maciņi, stikli, pultis, peles) – uz "Konsoļu aksesuāri" (tas pats ir skrāpētājā)
  const ACC_RX = /\bvr2?\b|virtuālās realitātes|brilles|\bdo (?:nintendo|ps[45]|xbox|konsol)|\bfor (?:nintendo|ps[45]|playstation|xbox)|priekš (?:nintendo|ps|xbox)|\(switch 2\)|\bmAh\b|glass|\bglas|8bitdo|\bmouse\b|\bpele\b|keyboard|tastatūr|guitar|ģitār|\bdrums?\b|bungas|aizsargstikl|maciņ|etui|hartowan|dokując|pokrowiec|ładowar|podstawk|folia|nakładk|szkło|torba|futerał|uchwyt|osłon|remote|pults|tālvad|charging|lādē|(?<!play)station|expansion card|storage|amiibo|splatoon|figūr|nakład|\bpad\b|controller|kontrolier|pad[óo]w|\btrust\b|dualsense|dualshock|joy-?con|cooler|\bfan\b|\bstand\b|statīv|\bcase\b|soma|\bbag\b|cable|kabel|skin|uzlīm|protector|stiklu|grip|headset|austiņ|\bdock\b|steering|stūre|pouch|thrustmaster|hotas|t\.flight|shifter|pedals?\b/i;
  if (offers.categories.konsoles) {
    const isAcc = (o) => ACC_RX.test(o.title) || (o.price < 90 && /switch|ps5|playstation 5|xbox series/i.test(o.title));
    const acc = offers.categories.konsoles.filter((p) => p.offers.every(isAcc));
    if (acc.length) {
      offers.categories.konsoles = offers.categories.konsoles.filter((p) => !acc.includes(p));
      offers.categories["konsolu-aksesuari"] = [...(offers.categories["konsolu-aksesuari"] || []), ...acc];
    }
  }
  // pultis un stūres no aksesuāriem – atsevišķā kategorijā (tas pats ir skrāpētājā)
  if (offers.categories["konsolu-aksesuari"]) {
    const PAD = /controller|kontrolier|gamepad|dualsense|dualshock|joy-?con|\bpults\b|stūre|racing wheel|\bwheel\b|joystick|fight ?stick|arcade stick|hotas|shifter|pedals?\b|pedāļ/i;
    const NOTPAD = /lādē|charg|stacij|station|dock|etui|\bcase\b|maciņ|soma|uzlīm|skin|thumb|\bgrips?\b|kabelis|cable|turētāj|holder|stand\b|statīv|cover|vāciņ|baterij|battery|\bmAh\b|mount|aizsarg|protect|aksesuār|accessor/i;
    const pads = offers.categories["konsolu-aksesuari"].filter((p) => p.offers.every((o) => PAD.test(o.title) && !NOTPAD.test(o.title)));
    if (pads.length) {
      offers.categories["konsolu-aksesuari"] = offers.categories["konsolu-aksesuari"].filter((p) => !pads.includes(p));
      const have = new Set((offers.categories["spelu-pultis"] || []).map((p) => p.key));
      offers.categories["spelu-pultis"] = [...(offers.categories["spelu-pultis"] || []), ...pads.filter((p) => !have.has(p.key))];
    }
  }
  if (offers.categories.konsoles) {
    const FULL = { "PS5 Pro": "Sony PlayStation 5 Pro", "PS5 Slim": "Sony PlayStation 5 Slim", PS5: "Sony PlayStation 5", "PlayStation Portal": "Sony PlayStation Portal", PS4: "Sony PlayStation 4",
      "Xbox Series X": "Microsoft Xbox Series X", "Xbox Series S": "Microsoft Xbox Series S", "Switch 2": "Nintendo Switch 2", "Switch OLED": "Nintendo Switch OLED", "Switch Lite": "Nintendo Switch Lite", Switch: "Nintendo Switch",
      "Steam Deck": "Valve Steam Deck", "ROG Ally": "ASUS ROG Ally", "Legion Go": "Lenovo Legion Go", "MSI Claw": "MSI Claw" };
    const groups = new Map(), rest = [];
    for (const p of offers.categories.konsoles) {
      const c = consoleInfo(`${p.name} | ${p.offers[0]?.title || ""}`);
      // komplekti ar spēli un ierobežotie izdevumi – tajā pašā kartītē, ja modelis un atmiņa (GB) sakrīt
      // portatīvās (MSI Claw 7/8, Legion Go/Go S) – daudz atšķirīgu modeļu, tās neapvieno
      if (!c._cmodel || c._plat === CON_PLAT[3]) { rest.push(p); continue; }
      const base = `${FULL[c._cmodel]}${c._cdisc === "Bez diskdziņa (digitālā)" && !/Series S|PS5 Pro/.test(c._cmodel) ? " Digital" : ""}`;
      const nm = `${base}${c._cap ? ` ${capFmt(c._cap)}` : ""}`;
      const k = `con-${nm.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
      const g = groups.get(k);
      if (!g) { groups.set(k, { ...p, key: k, name: nm, _base: base, _hasCap: !!c._cap, _plainImg: !c._bundle, offers: [...p.offers] }); continue; }
      g.offers.push(...p.offers); if (!c._bundle && (!g._plainImg || !g.image) && p.image) { g.image = p.image; g._plainImg = true; }
    }
    // ja veikals nav norādījis atmiņu ("PS5 Slim Digital"), pievieno tai pašai konsolei ar atmiņu (biežākajai)
    for (const [k, g] of [...groups]) {
      if (g._hasCap) continue;
      const to = [...groups.values()].filter((x) => x._hasCap && x._base === g._base).sort((a, b) => b.offers.length - a.offers.length)[0];
      if (to) { to.offers.push(...g.offers); to.image = to.image || g.image; groups.delete(k); }
    }
    for (const g of groups.values()) { g.offers.sort((a, b) => a.price - b.price); g.min_price = g.offers[0].price; g.shop_count = new Set(g.offers.map((o) => o.shop)).size; }
    offers.categories.konsoles = [...groups.values(), ...rest];
    // ražotāja kodi "(CFI-2116)", "Game console" priekšvārds – ārā no nosaukumiem
    const unCode = (x) => x.replace(/^Game console\s+/i, "").replace(/\s*\((?:CFI-[\w-]+|[A-Z0-9]{2,}[-\w]*\d[-\w]*)\)/g, "").replace(/\s*\/\s*[A-Z][\w-]*\d[\w-]*$/, "").trim();
    for (const p of offers.categories.konsoles) { p.name = unCode(p.name); for (const o of p.offers) o.title = unCode(o.title); }
  }
  // veikala nogriezts nosaukums "…Pelēks, 1" / "…klēpjdators, 4" – pēdējo nepabeigto gabalu izmetam
  // + ražotāja/veikala kodi iekavās "(UMM230155)", "(R8-L313-G002-SR8)" – pircējam tie nav vajadzīgi
  const cutTail = (x) => x.replace(/\s*\((?!\d+\s?x\s?\d|\d+\s?G[Bb])(?=[^)]*\d)(?=[^)]*[A-Z])[A-Z0-9][A-Za-z0-9\-\/._]{4,}\)/g, "").replace(/,\s+\d{1,2}$/, "").trim();
  for (const ps of Object.values(offers.categories)) for (const p of ps) { p.name = cutTail(p.name); for (const o of p.offers) o.title = cutTail(o.title); }
  // internetā nenopērkamie ("Pieejams tikai veikalā") – aiz nopērkamajiem, "lētākajā" cenā neskaitās
  for (const ps of Object.values(offers.categories)) for (const p of ps) if (p.offers.some((o) => o.retail_only)) {
    p.offers.sort((a, b) => !!a.retail_only - !!b.retail_only || a.price - b.price); p.min_price = p.offers[0].price; p.retail_only = p.offers.every((o) => o.retail_only);
  }
  for (const [cat, ps] of Object.entries(offers.categories)) for (const p of ps) if (p.name.includes("|")) { p.rawName = p.name; p.name = cleanName(cat, p); }
  for (const ps of Object.values(offers.categories)) for (const p of ps) for (const o of p.offers) if (details[o.url]) o.d = details[o.url];
  // preces cenu vēsturi rēķinām no TAGAD tajā esošajiem piedāvājumiem (katram ir sava vēsture). Tā vecā kopējā vēsture
  // nesatur kļūdaini piešķirtus lētus piedāvājumus, kas vēlāk izņemti (citādi rādās nepatiess "▲78%").
  if (state.ohist && Object.keys(state.ohist).length) for (const [cat, ps] of Object.entries(offers.categories)) for (const p of ps) {
    const buy = p.offers.filter((o) => !o.retail_only), use = buy.length ? buy : p.offers;
    state.history[`${cat}/${p.key}`] = offersHistory(use);
    for (const v of new Set(use.map((o) => o.vram).filter(Boolean))) state.history[`${cat}/${p.key}@${v}`] = offersHistory(use.filter((o) => o.vram === v));
  }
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
  else if (parts[0] === "salidzinat") viewOfferCompare();
  else if (parts[0] === "salidzinat-kartes") viewOfferCompare();
  else if (parts[0] === "sazinaties") viewContact();
  else if (parts[0] === "admin") viewAdmin();
  else if (parts[0] === "veikali") viewShops();
  else viewHome();
  renderCompareBar();
}

// videokartes ikona (pašu zīmēta): uzvedot peli, abi ventilatori pagriežas ~2 sekundes
function gpuIcon() {
  const fan = (x) => `<g transform="translate(${x} 24)"><circle r="9.2"/><g class="fan">${[0, 60, 120, 180, 240, 300].map((d) => `<path transform="rotate(${d})" d="M0 -2.4 C3.2 -3.6 4.6 -6.2 3.4 -8.6"/>`).join("")}<circle r="2.4"/></g></g>`;
  return `<svg class="gpu-ic" viewBox="0 0 68 48" width="68" height="48" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
    <path d="M4 8h4v32H4"/><rect x="10" y="9" width="54" height="30" rx="6"/>
    ${fan(25)}${fan(49)}<path d="M18 39v6h5.5v-3h2v3H56v-6"/><path stroke-width=".8" d="${[19.8, 21.6].map((x) => `M${x} 40.5v3`).join("")}${[...Array(17)].map((_, i) => `M${27.4 + i * 1.7} 40.5v3`).join("")}"/></svg>`;
}
// spēļu pults ikona (pašu zīmēta): uzvedot peli, pogas "nospiežas" un pults nedaudz sašūpojas ~2 sekundes
// "Datori un perifērija": portatīvais dators; uzvedot peli, ekrānā "ieslēdzas" rindiņas
function lapIcon() {
  return `<svg class="lap-ic" viewBox="0 0 68 48" width="68" height="48" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
    <rect x="12" y="5" width="44" height="30" rx="3"/><path d="M3 39h62l-3 5H6z"/><path d="M29 39v1.5h10V39"/>
    <path class="ln l1" d="M18 13h18"/><path class="ln l2" d="M18 19h28"/><path class="ln l3" d="M18 25h22"/></svg>`;
}
// "Elektronika": viedtālrunis; uzvedot peli, ekrānā parādās signāla viļņi
function phoneIcon() {
  return `<svg class="phone-ic" viewBox="0 0 68 48" width="68" height="48" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
    <rect x="22" y="3" width="24" height="42" rx="4"/><path d="M30 7.5h8"/><circle cx="34" cy="40" r="1.6"/>
    <path class="wv w1" d="M50 17a9 9 0 0 1 0 12"/><path class="wv w2" d="M55 13a15 15 0 0 1 0 20"/>
    <path class="wv w1" d="M18 17a9 9 0 0 0 0 12"/><path class="wv w2" d="M13 13a15 15 0 0 0 0 20"/></svg>`;
}
function padIcon() {
  return `<svg class="pad-ic" viewBox="0 0 68 48" width="68" height="48" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><g class="pad">
    <path d="M20 10h28c8 0 12 5 14 13l3 12c1 5-2 9-6 9-3 0-5-2-7-5l-3-4H19l-3 4c-2 3-4 5-7 5-4 0-7-4-6-9l3-12c2-8 6-13 14-13z"/>
    <path d="M18 19v10M13 24h10" stroke-width="3"/>
    <circle class="pb b1" cx="47" cy="19" r="2.4"/><circle class="pb b2" cx="52.5" cy="24" r="2.4"/><circle class="pb b3" cx="47" cy="29" r="2.4"/><circle class="pb b4" cx="41.5" cy="24" r="2.4"/>
    <path d="M30 16h3M35 16h3" /></g></svg>`;
}
// specifikācijas labajā pusē: modeļa dati + konkrētās (izvēlētās vai lētākās) kartes dati
function specPanel(p, s, o, picked) {
  // tikai svarīgākais; rindas bez datiem nerāda vispār
  const d = (o && o.d) || {};
  const ports = [["hdmi", "HDMI"], ["dp", "DisplayPort"], ["dvi", "DVI"], ["vga", "VGA"]].filter(([k]) => d[k]).map(([k, l]) => `${d[k]}× ${l}`).join(", ");
  const mhz = d.boost || d.clock;
  const power = d.power ? String(d.power).replace(/\s*kods\b/i, "").trim() : "";
  const psu = d.psu || (s.tdp ? Math.ceil((s.tdp * 1.5 + 150) / 50) * 50 : 0);
  const rows = [
    ["Video atmiņa", `${vramTxt(p, s)} ${esc(s.mem)}, ${s.bus}-bit`],
    ["Frekvence", mhz ? `līdz ${mhz} MHz` : ""],
    ["Izejas", ports],
    ["Garums", d.length ? `${d.length} mm` : ""],
    ["Papildu barošana", esc(power)],
    ["Ieteicamais barošanas bloks", psu ? `vismaz ${psu} W` : ""],
    ["Veiktspēja*", `<div class="bar"><span style="width:${s.perf}%"></span></div> ${s.perf}/100`],
  ].filter(([, v]) => v);
  return `<div class="p-specs"><h3>Specifikācijas</h3>
    <div class="muted small">${picked ? "izvēlētajai kartei" : "lētākajai kartei"}</div>
    <table class="spec">${rows.map(([th, td]) => `<tr><th>${th}</th><td>${td}</td></tr>`).join("")}</table>
    <p class="muted small">* Spēlēs 1440p, RTX 5090 = 100.</p></div>`;
}
let mouseXY = null;
document.addEventListener("mousemove", (e) => { mouseXY = [e.clientX, e.clientY]; }, { passive: true });
function nav(active) {
  // sadaļu josla (kā lielajos veikalos): katrai sadaļai sava ikona un izkrītošs kategoriju saraksts
  const n = (id) => (state.data.categories[id] || []).length;
  const link = (c) => `<a href="#/k/${c.id}" class="${c.id === active ? "on" : ""} ${n(c.id) ? "" : "soon"}">${c.name}${c.abbr ? ` (${c.abbr})` : ""} <span class="muted">(${n(c.id)})</span></a>`;
  const curSec = CATEGORIES.find((c) => c.id === active)?.sec;
  document.getElementById("cat-nav").innerHTML = SECTIONS.map((sec) => `<div class="sec" data-sec="${sec.id}"><button type="button" class="sec-btn ${curSec === sec.id ? "on" : ""}" aria-haspopup="true" aria-expanded="false">
    ${secIcon(sec.id)}
    <span>${sec.name}</span></button><div class="mega">${CATEGORIES.filter((c) => c.sec === sec.id).map(link).join("")}</div></div>`).join("");
  // ☰ izvēlne: kreisajā pusē sadaļas, labajā izvēlētās sadaļas kategorijas
  const pick = state.drawerSec || curSec || "pc";
  document.getElementById("drawer-secs").innerHTML = SECTIONS.map((sec) => `<button type="button" data-dsec="${sec.id}" class="${sec.id === pick ? "on" : ""}">${secIcon(sec.id)}<span>${sec.name}</span></button>`).join("");
  document.getElementById("drawer-nav").innerHTML = CATEGORIES.filter((c) => c.sec === pick).map(link).join("");
  // ja pele jau stāv uz sadaļas (piem., pēc "atpakaļ"), saraksts neizkrīt pats – tikai pēc jaunas uzvešanas
  updCmpCount();
}
function updCmpCount() { const n = (state.ocmp || []).length, cc = document.getElementById("cmp-count"); if (cc) { cc.hidden = !n; cc.textContent = n; } }
// ligzdas no jaunākās: vispirms parastie datori, tad darbstacijas/serveri, beigās vecās
const SOCK_ORDER = ["AM5", "AM4", "sTR5", "sWRX8", "SP5", "SP6", "SP3", "AM3+", "AM3", "FM2+", "FM2", "LGA1851", "LGA1700", "LGA1200", "LGA1151", "LGA1150", "LGA1155", "LGA1156", "LGA4677", "LGA4710", "LGA4189", "LGA3647", "LGA2066", "LGA2011", "LGA775"];
// ligzdas ražotājs: AMD (AM4, AM5, sTR5, SP5…) vai Intel (LGA…)
const sockMaker = (v) => (/^(?:AM\d|FM\d|sTR|sWRX|SP\d|TR4|sTRX)/i.test(v || "") ? "AMD" : /^(?:FC)?LGA|^BGA|^S?1[0-9]{3}$/i.test(v || "") ? "Intel" : null);
// garie veikala nosaukumi "Mainboard|MSI|Intel H610|LGA1700|…|PRO H610M-E" → "MSI PRO H610M-E"
const UPPER_OK = new Set(["ASUS", "MSI", "AMD", "NZXT", "ADATA", "XPG", "AGI", "PNY", "HP", "BTF", "RGB", "ARGB", "ATX", "ITX", "EVO", "PRO", "NVMe", "SSD", "OC", "II", "III", "VE", "TUF", "ROG", "MAG", "MPG", "MEG", "WIFI", "LP", "MAX", "SFX", "ICE"]);
const BRAND_FIX = { ASROCK: "ASRock", SANDISK: "SanDisk", "AGI TECHNOLOGY": "AGI", "WESTERN DIGITAL": "WD", "LIAN LI": "Lian Li", "BE QUIET": "be quiet!", "GOLDEN TIGER": "Golden Tiger", "COOLER MASTER": "Cooler Master", "FRACTAL DESIGN": "Fractal Design" };
const tidyCaps = (x) => x.replace(/[®™]/g, "").replace(/\b[A-Z]{4,}\b/g, (w) => (UPPER_OK.has(w) ? w : w[0] + w.slice(1).toLowerCase())).replace(/\s+/g, " ").trim();
const SPEC_SEG = /\b(?:GB|TB|MHz|bit|Watts?|W|V|Cache|Cores?|Desktop|Galddators|NVMe|M\.2|E?ATX|ITX|SFX|DDR\d|Yes|No|rating|speed|MTBF|Box|Tray|Active|Passive|Socket|PCI|slots?|Memory|Alder|Raptor|Arrow|Tower|MidiTower|80 ?PLUS|Gold|Bronze|Platinum|Titanium|Modular|Fansink|GDDR\d|SAM\d|LGA|PC|Not included|features|Supported|Efficiency|PFC|Peak)\b|^(?:Black|White|Silver|Mel\w*|Colour.*)$|^\s*\d|…$|^(?:Intel|AMD|NVIDIA)\s+[A-Z]?\d{3}\w*(?:\s+Express)?$|^(?:Intel|AMD|NVIDIA)$/i;
const ALT_PREFIX = /^(?:SSD Disks?|SSD|Pamatplate|Mātesplate|Korpuss|Datora korpuss|Barošanas bloks|Videokarte|Procesors|CPU)\s+/i;
function cleanName(cat, p) {
  // ja kādā citā veikalā tai pašai precei ir parasts nosaukums, ņem to
  const alt = p.offers.map((o) => o.title.replace(ALT_PREFIX, "").trim()).filter((t) => !t.includes("|") && t.length >= 8 && /\d/.test(t) && t.split(" ").length >= 2).sort((a, b) => a.length - b.length)[0];
  const segs = p.name.split("|").map((x) => x.trim()).filter(Boolean);
  if (segs.length < 3) return p.name.replace(/\s*\|\s*/g, " ").trim();
  const brand = BRAND_FIX[segs[1].toUpperCase()] || tidyCaps(segs[1]);
  if (alt && !/^(?:midi|mini|micro)?\s?tower\b/i.test(alt)) {
    const a = alt.length > 70 ? alt.slice(0, 70).replace(/[\s,]+\S*$/, "") : alt;
    return a.toLowerCase().includes(brand.split(" ")[0].toLowerCase()) ? a : `${brand} ${a}`;
  }
  const rest = segs.slice(2);
  const free = rest.filter((x) => !SPEC_SEG.test(x) && !/^[A-Z0-9.()-]{9,}$/.test(x));
  const cap = (rest.find((x) => /^\d+\s?(?:GB|TB)$/i.test(x)) || "").replace(/\s/g, "");
  const watt = ((rest.join("|").match(/\b(\d{3,4})\s?(?:W|Watts)\b/) || [])[1] || "");
  let model;
  if (cat === "procesori") {
    const m = rest.find((x) => /^(?:i[3579]-\d{4,5}\w*|U[3579]-\d{3}\w*|\d{3}K?F?\b.*|Ryzen.*\d{4}\w*)$/i.test(x)) || "";
    let fam = (rest.find((x) => /Core|Ryzen|Xeon|Pentium|Celeron/i.test(x)) || "").replace(/^Intel\s*/i, "").replace(/[®™]/g, "");
    if (/^i\d-/i.test(m)) fam = fam.replace(/\s+i\d$/i, "");
    model = [fam, m].filter(Boolean).join(" ");
  } else if (cat === "matesplates") {
    const last = segs[segs.length - 1];
    model = !SPEC_SEG.test(last) && /\d/.test(last) ? last : p.key.replace(/^(?:mpn|pro)-/, "").toUpperCase();
  } else {
    model = (free[0] || "").replace(/\s*\([^)]*\)/g, "");
    if (cat === "ssd" && cap) model += ` ${cap}`;
    if (cat === "barosanas-bloki" && watt && !model.includes(watt)) model += ` ${watt} W`;
    if (cat === "korpusi" && !model) model = free[0] || "";
  }
  model = tidyCaps((model || "").replace(/\bPower Supply\b|\bGraphics Card\b/gi, ""));
  if (model.toLowerCase().startsWith(brand.toLowerCase() + " ")) model = model.slice(brand.length + 1);
  return model ? `${brand} ${model}`.replace(/\s+/g, " ").trim() : brand;
}
// sadaļas izvēlne: vienlaikus vaļā tikai viena. Atveras, uzvedot peli vai uzspiežot uz sadaļas;
// otrs klikšķis to aizver. Saraksts "iziet" no savas pogas kā cilne.
(() => {
  const navEl = document.getElementById("cat-nav");
  let timer = null, last = null;
  const openSec = (sec, how) => {
    clearTimeout(timer);
    navEl.querySelectorAll(".sec").forEach((x) => { const on = x === sec; x.classList.toggle("open", on); x.querySelector(".sec-btn").setAttribute("aria-expanded", on); if (!on) delete x.dataset.how; });
    if (sec) sec.dataset.how = how;
  };
  const closeLater = () => { clearTimeout(timer); timer = setTimeout(() => openSec(null), 250); };
  navEl.addEventListener("mousemove", (e) => {
    // pārlūks pēc lapas maiņas "pakustina" peli pats – tādu kustību neskaitām
    if (last && last[0] === e.clientX && last[1] === e.clientY) return;
    last = [e.clientX, e.clientY];
    const sec = e.target.closest(".sec");
    if (sec) { if (!sec.classList.contains("open")) openSec(sec, "hover"); else clearTimeout(timer); }
    else closeLater();
  });
  navEl.addEventListener("mouseleave", closeLater);
  navEl.addEventListener("click", (e) => {
    const sec = e.target.closest(".sec"); if (!sec) return;
    if (e.target.closest(".sec-btn")) openSec(sec.classList.contains("open") && sec.dataset.how === "click" ? null : sec, "click");
    else if (e.target.closest("a")) openSec(null);
  });
  document.addEventListener("click", (e) => { if (!e.target.closest("#cat-nav")) openSec(null); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") openSec(null); });
})();
// ☰ izvēlne: kategoriju saraksts no kreisās puses
(() => {
  const d = document.getElementById("drawer"), b = document.getElementById("menu-btn");
  const curCat = () => location.hash.match(/^#\/k\/([^/]+)/)?.[1] || location.hash.match(/^#\/p\/([^/]+)/)?.[1] || null;
  // aizverot izvēlni vai mainot lapu (arī ar "atpakaļ"), izvēlne atkal rāda aktīvo sadaļu
  const reset = () => { if (state.drawerSec) { state.drawerSec = null; if (state.data) nav(curCat()); } };
  const set = (open) => { d.hidden = !open; b.setAttribute("aria-expanded", open); if (!open) reset(); };
  window.addEventListener("hashchange", () => { state.drawerSec = null; });
  b.onclick = () => set(d.hidden);
  d.onclick = (e) => { if (!e.target.closest(".drop-box") || e.target.closest("a")) set(false); };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  // sadaļas maiņa izvēlnē: uzvedot peli vai uzspiežot
  const pickSec = (e) => {
    const btn = e.target.closest("[data-dsec]"); if (!btn || state.drawerSec === btn.dataset.dsec) return;
    state.drawerSec = btn.dataset.dsec;
    nav(curCat());
  };
  d.addEventListener("click", pickSec);
  d.addEventListener("mouseover", pickSec);
})();

// ---------- salīdzināšana ----------
const ckey = (cat, key) => `${cat}/${key}`;
function toggleCompare(id) {
  const i = state.compare.indexOf(id);
  if (i >= 0) state.compare.splice(i, 1);
  else {
    // salīdzina tikai vienas kategorijas preces (videokarti ar procesoru salīdzināt nav jēgas)
    const cat = id.split("/")[0];
    if (state.compare.some((x) => x.split("/")[0] !== cat)) {
      state.compare = [];
      toast("Salīdzināt var tikai vienas kategorijas preces, tāpēc iepriekšējā izvēle notīrīta.");
    }
    if (state.compare.length >= MAX_COMPARE) state.compare.shift();
    state.compare.push(id);
  }
  localStorage.setItem("compare", JSON.stringify(state.compare));
  updCmpCount();
  document.querySelectorAll("[data-compare]").forEach((b) => setCompareBtn(b));
  document.querySelectorAll(`[data-compare="${CSS.escape(id)}"]`).forEach((b) => setCompareBtn(b));
  renderCompareBar();
}
function toast(msg) {
  let t = document.getElementById("toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 3500);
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
    ${offs.length ? `<div class="wrap cb-inner"><span class="muted">${ocmpWords(offs[0].cat)[1]} salīdzināšanai (${offs.length}/${MAX_OCMP}):</span>
    ${offs.map((x) => `<span class="chip" title="${esc(x.o.title)}">${esc(x.o.brand || "")} ${esc(shopName(x.o.shop))} ${eur0(x.o.price)}</span>`).join("")}
    <a class="btn" href="#/salidzinat-kartes">${offs.length >= 2 ? `Salīdzināt ${ocmpWords(offs[0].cat)[2]}` : "Izvēlies vēl vienu"} →</a>
    <button class="linkbtn" id="cb-oclear">Notīrīt</button></div>` : ""}`;
  const c1 = document.getElementById("cb-clear"), c2 = document.getElementById("cb-oclear");
  if (c1) c1.onclick = () => { state.compare = []; localStorage.setItem("compare", "[]"); route(); };
  if (c2) c2.onclick = () => { state.ocmp = []; localStorage.setItem("ocmp", "[]"); route(); };
}

// ---------- "Paziņot, kad pieejams" ----------
const NOBUY_CHIP = '<span class="chip warn-chip" title="Šo preci veikals internetā nepārdod (piem. pieejama tikai veikalā uz vietas)">Nav pieejams internetā</span>';
const watchBtn = (cat, key, o) => `<button class="btn watch-btn" data-watch="${esc(o.url)}" data-wcat="${esc(cat)}" data-wkey="${esc(key)}">🔔 Paziņot, kad pieejams</button>`;
function bindWatch() {
  $app.querySelectorAll("[data-watch]").forEach((b) => (b.onclick = (e) => {
    e.stopPropagation();
    const p = findProduct(b.dataset.wcat, b.dataset.wkey), o = p && p.offers.find((x) => x.url === b.dataset.watch);
    if (o) openWatch(b.dataset.wcat, p, o);
  }));
}
// pārlūka paziņojumi (bez maksas, bez konta). iPhone tos atļauj tikai lapai, kas pievienota sākuma ekrānam.
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () => navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
const pushOk = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const b64ToU8 = (b) => { const s = atob((b + "===".slice((b.length + 3) % 4)).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
async function pushSubscribe() {
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error(perm === "denied" ? "Paziņojumi šai lapai ir aizliegti. Atļauj tos pārlūka iestatījumos (slēdzenes ikona pie adreses) un mēģini vēlreiz." : "Lai saņemtu paziņojumu, spied “Atļaut”.");
  const old = await reg.pushManager.getSubscription();
  if (old) return old;
  const { key } = await (await fetch("/api/vapid")).json();
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(key) });
}
function openWatch(cat, p, o) {
  const nm = shortName({ cat, ...p });
  const dlg = document.createElement("div");
  dlg.className = "modal-bg";
  const iosHint = isIOS() && !isStandalone();
  const body = iosHint
    ? `<div class="ios-hint"><b>iPhone vai iPad:</b> paziņojumi strādā tikai tad, ja CenuRadars ir pievienots sākuma ekrānam.
        <ol><li>Safari apakšā spied <b>Kopīgot</b> (kvadrāts ar bultiņu uz augšu).</li><li>Izvēlies <b>Pievienot sākuma ekrānam</b> (Add to Home Screen).</li><li>Atver CenuRadars no sākuma ekrāna, atrodi šo preci un spied <b>Paziņot</b> vēlreiz.</li></ol></div>`
    : pushOk() ? `<p class="muted">Paziņojums atnāks uz šo datoru vai telefonu, arī ja lapa būs aizvērta. Konts nav vajadzīgs, un tas ir bez maksas.</p>`
    : `<p class="werr">Šis pārlūks paziņojumus neatbalsta. Pamēģini Chrome, Edge vai Firefox.</p>`;
  dlg.innerHTML = `<form class="modal watch" role="dialog" aria-modal="true" aria-labelledby="wtitle">
    <h2 id="wtitle">Paziņot, kad pieejams</h2>
    <p><b>${esc(nm)}</b><br>${esc(shopName(o.shop))} · tagad ${eur(o.price)}</p>
    <p>Ziņosim, kad šo preci varēs nopirkt internetā. Ja cena pa to laiku mainīsies, paziņojumā būs rakstīts, par cik eiro tā kļuvusi lielāka vai mazāka.</p>
    ${body}
    <p class="werr" hidden></p>
    <div class="modal-actions"><button type="button" class="btn ghost" id="w-cancel">Atcelt</button>${!iosHint && pushOk() ? '<button class="btn" type="submit">🔔 Ieslēgt paziņojumu</button>' : ""}</div></form>`;
  const close = () => { dlg.remove(); document.removeEventListener("keydown", onKey); };
  const onKey = (ev) => { if (ev.key === "Escape") close(); };
  dlg.onclick = (ev) => { if (ev.target === dlg) close(); };
  document.body.appendChild(dlg); document.addEventListener("keydown", onKey);
  dlg.querySelector("#w-cancel").onclick = close;
  const f = dlg.querySelector("form"), err = dlg.querySelector(".werr");
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    const btn = f.querySelector("[type=submit]"); if (!btn) return;
    btn.disabled = true; err.hidden = true;
    try {
      const sub = await pushSubscribe();
      const r = await fetch("/api/watch", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ push: sub.toJSON(), url: o.url, shop: shopName(o.shop), cat, key: p.key, name: nm, price: o.price }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Neizdevās. Pamēģini vēlāk.");
      f.innerHTML = `<h2>Gatavs!</h2><p>Kad <b>${esc(nm)}</b> būs pieejams internetā, šajā ierīcē atnāks paziņojums.</p><div class="modal-actions"><button type="button" class="btn" id="w-ok">Labi</button></div>`;
      f.querySelector("#w-ok").onclick = close;
    } catch (e2) { err.hidden = false; err.textContent = e2.message || "Neizdevās. Pamēģini vēlāk."; btn.disabled = false; }
  };
}

// ---------- kartītes ----------
function productCard(p) {
  const html = cardRaw(p), nm = shortName(p);
  return nm === p.name ? html : html.replace(`<div class="name">${esc(p.name)}</div>`, `<div class="name" title="${esc(p.name)}">${esc(nm)}</div>`);
}
function cardRaw(p) {
  const hasCode = p.offers.some((o) => couponsFor(o.shop).some((c) => c.code));
  const sp = specFor(p);
  const cs = p.cat === "procesori" && state.cpu[p.key];
  const tr = trend(p.cat, p.hkey || p.key, 30);
  return specFallback(p.cat, `<a class="card" href="${pHref(p)}">
    ${imgWell(prodImgs(p), p.name, "", p.cat)}
    <div class="card-body">
      <div class="name">${esc(p.name)}</div>
      ${cs ? `<div class="specline">${cs.cores} kodoli / ${cs.threads} pavedieni · ${cs.tdp} W</div>` : ""}
      ${p.cat === "barosanas-bloki" ? (() => { const o = p.offers.find((x) => x._watt) || p.offers[0]; const t = [o._watt ? `${o._watt} W` : "", o._cert, o._modular, o._atx3 ? "ATX 3" : ""].filter(Boolean); return t.length ? `<div class="specline">${esc(t.join(" · "))}</div>` : ""; })() : ""}
      ${p.cat === "korpusi" ? (() => { const o = p.offers[0]; const t = [o._size, o._glass ? "stikla sāns" : "", o._rgb ? "RGB" : "", o._color].filter(Boolean); return t.length ? `<div class="specline">${esc(t.join(" · "))}</div>` : ""; })() : ""}
      ${p.cat === "matesplates" ? (() => { const o = p.offers.find((x) => x._sock) || p.offers[0]; const t = [o._sock, o._mbchip, o._form, o._mem, o._wifi && o._wifi !== "Bez WiFi" ? o._wifi : ""].filter(Boolean); return t.length ? `<div class="specline">${esc(t.join(" · "))}</div>` : ""; })() : ""}
      ${p.cat === "ssd" ? (() => { const o = p.offers.find((x) => x._cap) || p.offers[0]; const t = [o._cap ? capFmt(o._cap) : "", o._iface === "NVMe (PCIe)" ? `NVMe${o._gen ? ` Gen${o._gen}` : ""}` : o._iface, o._form, o._read ? `līdz ${o._read} MB/s` : ""].filter(Boolean); return t.length ? `<div class="specline">${esc(t.join(" · "))}</div>` : ""; })() : ""}
      ${p.cat === "operativa-atmina" ? (() => { const o = p.offers.find((x) => x._gb) || p.offers[0]; const t = [o._gb ? `${o._gb} GB${o._kit > 1 ? ` (${o._kit}×${o._gb / o._kit})` : ""}` : "", o._mem, o._mhz ? `${o._mhz} MHz` : "", o._cl ? `CL${o._cl}` : ""].filter(Boolean); return t.length ? `<div class="specline">${esc(t.join(" · "))}</div>` : ""; })() : ""}
      ${EXTRA[p.cat] ? (() => { const o = p.offers[0]; const t = EXTRA[p.cat].line(o).filter(Boolean); return t.length ? `<div class="specline">${esc(t.join(" · "))}</div>` : ""; })() : ""}
      ${sp ? `<div class="specline">${vramTxt(p, sp)} ${esc(sp.mem)} · ${sp.tdp} W · ${esc(sp.arch)}</div>` : (p.vrams || []).length ? `<div class="specline">${vramTxt(p)}</div>` : ""}
      <div class="price-row"><div><div class="from">sākot no</div><div class="price">${eur(p.min_price)}</div></div>
        ${tr ? `<span class="trend ${tr.pct < 0 ? "down" : tr.pct > 0 ? "up" : ""}">${tr.pct > 0 ? "▲" : tr.pct < 0 ? "▼" : "•"} ${Math.abs(tr.pct).toFixed(1)}%</span>` : ""}</div>
      <div class="shops">${pl(p.offers.length, "piedāvājums", "piedāvājumi")} · ${pl(p.shop_count, "veikals", "veikali")}
        ${hasCode ? ' · <span class="chip code">Ir kods</span>' : ""}${p.retail_only ? ` ${NOBUY_CHIP}` : ""}</div>
    </div></a>`);
}
// ja parametru nav, rādām vismaz kategoriju – tad visas kartītes rindā ir vienāda auguma
const specFallback = (cat, html) => (html.includes('class="specline"') ? html : html.replace('<div class="price-row">', `<div class="specline">${esc(CAT_NAMES[cat] || "")}</div><div class="price-row">`));
// parametri (piem. "160 W", collas, GB) paliek rindā zem nosaukuma, bet no paša nosaukuma tos izņemam
const unEsc = (x) => x.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const itemRx = (t) => {
  const body = [...t.trim()].map((ch, k, a) => (/\s/.test(ch) ? "\\s*" : /[.,]/.test(ch) && /\d/.test(a[k - 1] || "") && /\d/.test(a[k + 1] || "") ? "[.,]" : ch === '"' ? `(?:"|”|″|''|\\s?(?:inch(?:es)?|collas|collu))` : ch.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&"))).join("");
  return new RegExp(`(?<![\\w.\\-/])${body}(?![\\w])`, "i");
};
// kartītes parametri kā saraksts (tie paši, ko rāda zem nosaukuma); viena piedāvājuma parametriem padod {…p, offers:[o]}
const specItems = (p) => [...cardRaw(p).matchAll(/<div class="specline">(.*?)<\/div>/g)].flatMap((m) => m[1].split(" · ")).filter((t) => !t.includes("<")).map(unEsc).filter((t) => t !== (CAT_NAMES[p.cat] || ""));
const CPU_RX = /\b(?:(?:Intel\s+)?Core\s+(?:Ultra\s+)?[3579]\s+\w+|(?:Intel\s+)?(?:Core\s+)?i[3579](?:-\w+)?|(?:AMD\s+)?Ryzen\s+(?:AI\s+)?[3579](?:\s+\w*\d\w*)?|(?:Intel\s+)?(?:Celeron|Pentium|Atom)\s+\w*\d\w*|(?:Apple\s+)?M[1-5](?:\s+(?:Pro|Max))?)\b/i;
function stripSpecs(name, items) {
  let nm = name.replace(/[®™©]/g, "").replace(/\b(\S+)(?:\s+\1\b)+/gi, "$1");
  const cands = items.flatMap((t) => {
    const out = [t, (t.match(/^\d[\d.,]*\s?(?:GB|TB|MB|W|Hz|MHz|mm|kg|")/i) || [])[0]];
    const mhz = t.match(/^(\d{3,5})\s?MHz$/i); if (mhz) out.push(`${mhz[1]} MT/s`, `${mhz[1]}MT/s`, `${mhz[1]} MHz`);
    const c = t.match(CPU_RX);
    if (c) { const m = c[0]; out.push(m, m.replace(/^(?:Intel|AMD|Apple)\s+/i, ""), m.replace(/^(?:Intel\s+)?Core\s+/i, "").replace(/^AMD\s+/i, ""), (m.match(/\b(?:i[3579]-\w+|[A-Z]?\d{4,5}[A-Z]{0,3})$/i) || [])[0]); }
    return out;
  }).filter((t) => t && /\d/.test(t) && t.length <= 30 && !/^(?:[ABHXZ]\d{2,3}[A-Z]?|TRX\d+|WRX\d+|W\d{3})$/.test(t)).sort((a, b) => b.length - a.length);
  let cpuHit = false;
  for (const t of cands) { try { const r = itemRx(t); if (r.test(nm)) { nm = nm.replace(new RegExp(r.source, "gi"), " "); if (CPU_RX.test(t)) cpuHit = true; } } catch (e) { /* nederīgs raksts – izlaižam */ } }
  if (cpuHit) nm = nm.replace(/\b(?:Intel\s+Core(?:\s+Ultra)?|AMD\s+Ryzen(?:\s+AI)?|Intel|Core)\b(?=\s*(?:[,/;]|$))/gi, " ").replace(/\b(?:Intel\s+Core(?:\s+Ultra)?|AMD\s+Ryzen)(?=\s+[A-Z][a-z])/g, " ");
  nm = nm.replace(/\(\s*\)/g, "").replace(/\s{2,}/g, " ").replace(/\s+([,.)])/g, "$1").replace(/,(?:\s*,)+/g, ",").replace(/,\s*\(/g, " (").replace(/,\s*\)/g, ")").replace(/^[\s,;:\-–/]+|[\s,;:\-–/]+$/g, "").trim();
  return nm.length < 2 ? name : nm;
}
// datoriem nosaukumu nogriežam pie pirmā parametra (procesors, ekrāns, RAM…) – tie redzami rindā zem nosaukuma
const PC_CUT = /\s(?:(?:Intel|AMD|Apple|Qualcomm)\b|Core\s+(?:Ultra\s+)?[3579i]|Core\s*$|Ryzen\b|RyzenAI|Celeron|Pentium|Athlon|Snapdragon|M[1-5]\s+(?:Pro|Max|chip)|i[3579]-\d|\d{2}(?:[.,]\d)?\s?(?:"|”|''|collu|inch)|\d{1,3}\s?GB\b|\d\s?TB\b|klēp\w*|portatīv\w*|W1[01]\w*|Win(?:dows)?\s?1[01]|NoOS|FreeDOS|Ultra\s+[579]\b|(?:GeForce\s+)?RTX\s?\d|GTX\s?\d|Radeon|RX\s?\d{4}|\d{1,2}\s?collu|mikroshēm\w*)/i;
const PC_PREFIX = /^(?:(?:Mixed\s+)?(?:Black|White|Silver|Gray|Grey)\s+)?(?:Portatīvais dators|Personālais dators|Stacionārais dators|Klēpjdators|Laptop|Notebook|Galddators|Spēļu dators|Datorkomplekts|Dators)\s+/i;
function shortName(p) {
  let n = p.name;
  if (p.cat === "portativie-datori" || p.cat === "spelu-datori") {
    n = n.replace(/[®™©]/g, "").replace(PC_PREFIX, "");
    const m = PC_CUT.exec(n);
    if (m && m.index >= 8) n = n.slice(0, m.index).replace(/[\s,;\-–/(]+$/, "");
  }
  return stripSpecs(n, specItems(p));
}

function viewHome() {
  nav(null);
  const popular = allProducts().filter((p) => state.specs[p.key] && !state.specs[p.key].office && !state.specs[p.key].pro)
    .sort((a, b) => b.offers.length - a.offers.length).slice(0, 8);
  $app.innerHTML = `
    <section class="hero"><h1>Atrodi lētāko cenu Latvijā</h1>
      <p>Izvēlies kategoriju un uzreiz redzi, kurš veikals piedāvā lētāk, kā cena mainījusies un vai ir atlaižu kods.</p></section>
    <h2>Populārākās videokartes</h2>
    <div class="grid">${popular.map(productCard).join("")}</div>`;
  bindCompareButtons();
}

// ---------- filtri (kategorijas un modeļa lapā kreisajā pusē; skaits = piedāvājumi, ņemot vērā pārējos filtrus) ----------
const memOf = (t) => { const m = /\b(G?DDR\d+X?)\b/i.exec(t || ""); return m ? m[1].toUpperCase() : null; };
const busOf = (t) => { const m = /\b(32|64|96|128|160|192|256|320|384|512)\s*-?\s*bit/i.exec(t || ""); return m ? +m[1] : null; };
// kartes bez zināma modeļa (profesionālās, serveru, vecas) filtrā grupējam, lai tās var atrast
const CHIP_GROUPS = ["Serveri / AI", "PRO darbstacijas", "Citas"];
const chipGroup = (n) =>
  /server edition|\bH\d{3}\b|\bL40|Instinct|\bAI PRO\b|AI TOP/i.test(n) ? CHIP_GROUPS[0]
  : /\bPRO\b|Quadro|\bAda\b|\bRTX\s?A\d|\b[AT]\d{3,4}E?\b|\bWX\b/i.test(n) ? CHIP_GROUPS[1] : CHIP_GROUPS[2];
// jaudīgākā/jaunākā mikroshēma augšā: RTX 5090 > … > GT 210, RX 9070 XT > RX 9070, Arc B570 > A770
const chipScore = (v) => {
  const m = /(?:\b([AB])(?=\d{3}\b))?(\d{3,4})\b/.exec(v || ""); if (!m) return 0;
  return (m[1] ? (m[1] === "B" ? 2000 : 1000) : 0) + +m[2] + (/\bXTX\b/.test(v) ? 8 : /\bXT\b|\bTi\b/.test(v) ? 5 : /SUPER/i.test(v) ? 3 : /\bGRE\b/.test(v) ? -2 : 0);
};
const chipSort = (a, b) => CHIP_GROUPS.indexOf(a[0]) - CHIP_GROUPS.indexOf(b[0]) || chipScore(b[0]) - chipScore(a[0]) || a[0].localeCompare(b[0], "lv", { sensitivity: "base" });
// procesoru parametri no nosaukuma: sērija, paredzētais lietojums, ligzda, kodoli, iepakojums
function cpuInfo(t) {
  const fam =
    /threadripper\s*pro|ryzpro\s*\d{4}wx|\b\d{4}wx\b/i.test(t) ? "Ryzen Threadripper PRO"
    : /threadripper|ryz\s*\d{4}x\b.*sp6|\bsTR|\bTR\s?\d{4}/i.test(t) ? "Ryzen Threadripper"
    : /epyc/i.test(t) ? "AMD EPYC"
    : /xeon|\bCLX\s?\d{4}/i.test(t) ? "Intel Xeon"
    : /ultra\s*(?:core\s*)?([579])\b/i.test(t) ? `Core Ultra ${RegExp.$1}`
    : /\bi([3579])[- ]?\d{3,5}/i.test(t) || /core\s*i([3579])\b/i.test(t) ? `Core i${RegExp.$1}`
    : /ryz(?:en)?\W{0,2}([3579])\b/i.test(t) || /ryzen\s*(?:pro\s*)?([3579])/i.test(t) || /\bR([3579])-\d{4}/.test(t) ? `Ryzen ${RegExp.$1}`
    : /core\s*2\s*(duo|quad)/i.test(t) ? "Core 2"
    : /athl/i.test(t) ? "Athlon" : /pentium/i.test(t) ? "Pentium" : /celeron/i.test(t) ? "Celeron"
    : /intel\s*processor\s*\d{3}|procesors intel \d{3}|\bINTEL procesors \d{3}/i.test(t) ? "Intel Processor"
    : /\bA\d{1,2}[- ]\d{4}/i.test(t) ? "AMD A sērija" : /\bfx-?\d/i.test(t) ? "AMD FX" : null;
  const seg =
    /epyc|xeon|serwer|servera|\bCLX\s?\d{4}/i.test(t) ? "Serverim"
    : /threadripper|\d{4}wx\b|sp6/i.test(t) ? "Darbstacijai"
    : /mobile|laptop|notebook|klēpjdator|\b(?:i[3579]-\d{4,5}|ryzen\s*\d\s*\d{4})(?:hx|hs|h|u)\b/i.test(t) ? "Klēpjdatoram"
    : fam ? "Stacionāram datoram" : null;
  let sock = (/\bS?(AM[45]|AM3\+?|FM2\+?|sTR5|sTRX4|SP[356])\b/i.exec(t) || [])[1];
  const lga = /(?:FC)?LGA\s?-?(\d{4})|\bS(\d{4})\b|socket\s*(\d{4})/i.exec(t);
  if (!sock && lga) sock = `LGA${lga[1] || lga[2] || lga[3]}`;
  if (!sock) {
    const r = /ryz(?:en)?\s*(?:[3579]\s*)?(?:pro\s*)?(\d)\d{3}/i.exec(t), ic = /\bi[3579][- ]?(\d{4,5})/i.exec(t), u = /ultra\s*(?:core\s*)?[579]\s*(\d)\d{2}/i.exec(t);
    if (r && seg === "Stacionāram datoram") sock = +r[1] >= 7 ? "AM5" : "AM4";
    else if (u && seg === "Stacionāram datoram") sock = u[1] === "2" ? "LGA1851" : null;
    else if (ic && seg === "Stacionāram datoram") { const g = ic[1].length === 5 ? +ic[1].slice(0, 2) : +ic[1][0]; sock = g >= 12 ? "LGA1700" : g >= 10 ? "LGA1200" : g >= 6 ? "LGA1151" : null; }
  }
  if (sock) sock = sock.toUpperCase().replace("STR", "sTR");
  const c = /\b(\d{1,3})\s*C\s*\/\s*\d+\s*T\b|\b(\d{1,3})\s*\/\s*\d{1,3}\s*T\b|\b(\d{1,3})\s*(?:kodol|core\b|cores)|\b(\d{1,3})x\s*\d[.,]\d/i.exec(t);
  const cores = c ? +(c[1] || c[2] || c[3] || c[4]) : null;
  const pack = /\bbox\b|kaste/i.test(t) ? "Ar kasti" : /tray|paplāte|\boem\b|\bmpk\b/i.test(t) ? "Bez kastes" : null;
  return { fam, seg, sock, cores: cores && cores <= 256 ? cores : null, pack };
}
const FAM_ORDER = ["Core Ultra 9", "Core Ultra 7", "Core Ultra 5", "Core i9", "Core i7", "Core i5", "Core i3", "Intel Processor", "Pentium", "Celeron", "Core 2", "Intel Xeon",
  "Ryzen 9", "Ryzen 7", "Ryzen 5", "Ryzen 3", "Ryzen Threadripper", "Ryzen Threadripper PRO", "Athlon", "AMD A sērija", "AMD FX", "AMD EPYC"];
const SEG_ORDER = ["Stacionāram datoram", "Klēpjdatoram", "Darbstacijai", "Serverim"];
const bySort = (order) => (a, b) => order.indexOf(a[0]) - order.indexOf(b[0]);
// procesora nosaukums -> cpu-specs.json atslēga, piem. "Intel Pentium G3220" -> "pentium-g3220"
function cpuKeyOf(name, mpn = "") {
  const t = name.replace(/[®™?]/g, " ");
  let m, k = null;
  if ((m = /ultra\s*(?:core\s*)?([579])[\s|]*(\d{3}[a-z]{0,2})\b|\bU([579])-(\d{3}[a-z]{0,2})\b/i.exec(t))) k = `core-ultra-${m[1] || m[3]}-${m[2] || m[4]}`;
  else if ((m = /\bi([3579])-(\d{3,5}[a-z]{0,2})\b/i.exec(t))) k = `core-i${m[1]}-${m[2]}`;
  else if ((m = /\bR([3579])-(\d{4}[a-z0-9]{0,4})\b/i.exec(t))) k = `ryzen-${m[1]}-${m[2]}`;
  else if ((m = /threadripper\s*pro\s*(\d{4}wx)/i.exec(t))) k = `threadripper-pro-${m[1]}`;
  else if ((m = /threadripper\s*(\d{4}x)\b|ryz\w*\s*(\d{4}x)\b.*\bsp6/i.exec(t))) k = `threadripper-${m[1] || m[2]}`;
  else if ((m = /ryz\w*\s*(?:x\d+\s*)?(?:([3579])\s+|R([3579])-)(\d{4}[a-z0-9]{0,4})\b/i.exec(t))) k = `ryzen-${m[1] || m[2]}-${m[3]}`;
  else if ((m = /epyc\s*(4\d{3}px?)\b/i.exec(t))) k = `epyc-${m[1]}`;
  else if ((m = /core\s*2\s*duo\s*(e\d{4})/i.exec(t))) k = `core-2-duo-${m[1]}`;
  else if ((m = /pentium\s*4\s*(\d{3})/i.exec(t))) k = `pentium-4-${m[1]}`;
  else if ((m = /(pentium|celeron)\s*(?:gold\s*)?([eg]\d{3,4}[a-z]?)\b/i.exec(t))) k = `${m[1]}-${m[2]}`;
  else if ((m = /athl\w*\s*(\d{4}g)/i.exec(t))) k = `athlon-${m[1]}`;
  else if ((m = /\bA(\d{1,2})-(\d{4}k?)\b/i.exec(t))) k = `a${m[1]}-${m[2]}`;
  else if ((m = /intel\s*(?:processor\s*|procesors\s*)?(300t?)\b/i.exec(t))) k = `intel-processor-${m[1]}`;
  if (!k) return null;
  k = k.toLowerCase();
  // saīsinātā nosaukumā var trūkt K/KF, bet tas ir MPN kodā (piem. bx8071514700k)
  const num = /(\d{3,5})$/.exec(k);
  if (num) { const suf = new RegExp(`${num[1]}(kf|k|f|t)`).exec(mpn.replace(/^mpn-/, "")); if (suf) k += suf[1]; }
  return k;
}
// operatīvās atmiņas parametri no nosaukuma: kopējais apjoms, moduļu skaits, frekvence, CL, kam paredzēta
function ramInfo(t) {
  const gsk = /\bF([345])-(\d{4})[A-Z](\d{2})\d{2}[A-Z]?(\d{1,3})GX(\d)/i.exec(t); // G.Skill kods, piem. F5-6000J3636F16GX2
  // ADATA kods AD4S320016G22 (DDR4, SO-DIMM, 3200, 16 GB, CL22); Patriot PSD416G24002S (DDR4, 16 GB, 2400, SO-DIMM)
  const adc = /\bAD([45])([SU])(\d{4})(\d{1,3})G(\d{2})/i.exec(t), ptc = /\bPS[DV]([45])\d{1,3}G(\d{4})\d*(S?)\b/i.exec(t);
  let kit = gsk ? +gsk[5] : null;
  for (const rx of [/kit of (\d)/i, /\b(\d)\s*x\s*\d{1,3}\s*GB/i, /\d{1,3}\s*GB\s*x\s*(\d)\b/i, /\/K(\d)\b/, /\bK(\d)\b/, /\b(\d)\s*moduļ/i]) {
    const k = !kit && rx.exec(t);
    if (k) kit = +k[1];
  }
  if (!kit && /single\s*stick|\b1\s*x\s*\d|viena\b/i.test(t)) kit = 1;
  if (!kit && !/\bkit\b|komplekt|\b\d\s*x\s*\d/i.test(t)) kit = 1; // nav norādīts komplekts – viens modulis
  let gb = gsk ? +gsk[4] * +gsk[5] : null;
  if (!gb) {
    const m = /(\d{1,3})\s*GB\b/i.exec(t), m2 = /(\d)\s*x\s*(\d{1,3})\s*GB/i.exec(t), m3 = /\/\s?(\d{1,3})(?:G\b|\s|$)/.exec(t);
    gb = m && m2 && m.index === m2.index + m2[0].indexOf(m2[2]) ? +m2[1] * +m2[2] : m ? +m[1] : m3 ? +m3[1] : null;
  }
  if (!gb && adc) gb = +adc[4];
  if (gb && ![1, 2, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192, 256].includes(gb)) gb = null;
  // JEDEC moduļu kods, piem. PC2-5300F (DDR2 667), PC3L-12800R (DDR3L 1600 RDIMM), PC4-2400T-R, PC5-4800B
  const pc = /\bPC([2-5])(L)?-?(\d{4,5})([A-Z]{0,3})(?:-([A-Z]))?/i.exec(t);
  let pcMhz = null, pcSeg = null;
  if (pc) {
    const n = +pc[3], g = +pc[1];
    const STD = [400, 533, 667, 800, 1066, 1333, 1600, 1866, 2133, 2400, 2666, 2933, 3200, 4800, 5600, 6400];
    const raw = g >= 4 && n < 10000 ? n : n / 8;
    pcMhz = STD.reduce((b, c) => (Math.abs(c - raw) < Math.abs(b - raw) ? c : b));
    // DDR4/DDR5 pirmais burts ir ātruma klase, moduļa tips ir aiz domuzīmes (PC4-2400T-R)
    const suf = (g >= 4 ? pc[5] || "" : pc[4]).toUpperCase();
    if (/^[FREL]/.test(suf)) pcSeg = "Serverim";
    else if (/^S/.test(suf)) pcSeg = "Klēpjdatoram";
  }
  let mhz = gsk ? +gsk[2] : adc ? +adc[3] : ptc ? +ptc[2] : pcMhz;
  if (!mhz) {
    const m = /(\d{4})\s*(?:MT\/s|MHz|mhz)|DDR[345]L?-(\d{4})|PC[345]?-?(\d{5})|,\s*(\d{4})\s*(?:,|CL|$)|\b(\d{4})\s*CL/i.exec(t);
    if (m) mhz = m[3] ? Math.round(+m[3] / 8 / 100) * 100 : +(m[1] || m[2] || m[4] || m[5]);
  }
  if (mhz && (mhz < 400 || mhz > 12000)) mhz = null;
  // DDR2/DDR3 JEDEC kodā CL ir beigās: PC3L-10600R-9, PC3L12800R11, PC3L10600E9
  const pcCl = /\bPC[23]L?-?\d{4,5}[A-Z]{1,2}-?(\d{1,2})\b/i.exec(t);
  const cl = +((/\bCL\s*-?\s*(\d{1,2})\b/i.exec(t) || [])[1] || (gsk ? gsk[3] : 0) || (adc ? adc[5] : 0) || (pcCl ? pcCl[1] : 0)) || null;
  // "PC/server", "Non-ECC", "bez ECC" un nogriezts "Registe…" nenozīmē servera atmiņu
  const tS = t.replace(/PC\s*\/\s*server/gi, "").replace(/non-?\s?ECC|bez\s+ECC/gi, "").replace(/-\s*Registe\w*\s*$/i, "")
    .replace(/Registered\s*(?:No|Nē)\b(.*?)ECC\s*Yes/i, "$1"); // Multicore: DDR5 iebūvētais ECC parastai atmiņai
  const seg = /so-?dimm|notebook|laptop|klēpjdator|portatīv/i.test(t) || (adc && adc[2].toUpperCase() === "S") || (ptc && ptc[3]) ? "Klēpjdatoram"
    : pcSeg ? pcSeg : (/rdimm|lrdimm|registered|\breg\b|server|servera|fb-?dimm|\bFBD\b|\b[124]R\s?X\s?4\b|\bECC\b(?! No)/i.test(tS) && !/ECC No/i.test(tS)) ? "Serverim" : "Stacionāram datoram";
  const mem = gsk ? `DDR${gsk[1]}` : adc ? `DDR${adc[1]}` : ptc ? `DDR${ptc[1]}` : pc ? `DDR${pc[1]}` : null;
  return { gb, kit, mhz, cl, seg, mem };
}
// SSD parametri no nosaukuma: apjoms, savienojums, PCIe paaudze, forma, lasīšanas ātrums, lietojums
const SSD_USES = ["Spēlēm", "Mājām un birojam", "Klēpjdatoram (mazs M.2)", "Serverim"];
const CAP_STEPS = [128, 200, 256, 400, 512, 800, 1000, 1600, 2000, 3200, 4000, 6400, 8000, 12800, 16000, 32000, 64000];
// populāras sērijas, kuru nosaukumā savienojums nav minēts: [regex, savienojums, PCIe paaudze]
const SSD_SERIES = [
  [/870 evo|860 evo|870 qvo|\bA400\b|\bKC600\b|\bSA510\b|\bNQ100\b|\bCX400\b|\bP2[12]0\b|intenso top|\bCS900\b|\bSS3S5\d|\bA5[56]\b|\bAS350\b|\bBX500\b|\bMX500\b|\bS55\b|\bS56\b|\bSU6[35]0\b|\bSU8[0-9]0\b|\b5400 (?:pro|max)\b|\bS270\b|\bX150\b|\b430S\b|\bQ5\b/i, "SATA", null],
  [/\b9100\b|\bSN8100\b|\bT7[01]0\b|\bGX PRO 8100\b|legend 970|\bMP700\b|\bE27T\b|\bGC PRO\b|exceria g3/i, "NVMe (PCIe)", 5],
  [/990 (?:pro|evo)|980 pro|\bSN[578][5-9]0X?\b|\bNV[23]\b|\bKC3000\b|fury renegade|\bP3 plus\b|\bP310\b|\bT500\b|\bNM790\b|\bNM[89]\d0\b|\bPX[67]00\b|\bP400\b|\bVP4300\b|\bMI500\b|legend (?:8[0-9]0|9[0-6]0)|\bXS70\b|\bUD90\b|\bM450\b|\bM46[01]\b|\bMP600\b|\bVI7000\b|\b850[XP]\b|\bS65G\b|\bCS2241\b|\bNQ790\b|gammix s[67]0|\bUS75\b|\bXS75\b/i, "NVMe (PCIe)", 4],
  [/\b970 evo\b|\bSN5[0-6]0\b|\bP3\b(?! plus)|\bNM[67][0-2]0\b|\bP300\b|legend 7[01]0|\bVi3000\b|\bCS1030\b|\bA2000\b|\bNV1\b|\bMP33\b|\bPX600 Lite\b|\bP34A[68]0\b|\bAS2280P4\b|\bUD70\b/i, "NVMe (PCIe)", 3],
];
function ssdInfo(t0) {
  // TBW (izturības) skaitļi nav apjoms: "TBW: 600", "TBW 1200 TB", "600xTBW"
  const t = t0.replace(/TBW\s*:?\s*\d+(?:[.,]\d+)?\s*(?:TB)?/gi, " ").replace(/\d+\s*x?\s*TBW/gi, " ");
  let gb = null;
  const tb = /(\d+(?:[.,]\d+)?)\s*TB\b/i.exec(t), g = /(\d{2,5})\s*GB\b/i.exec(t), code = /\b(\d{1,2})T0?\b|-(\d{1,2})T\d?-/.exec(t);
  const g2 = /\b(\d{3,4})\s?G\b/.exec(t);
  if (tb) gb = parseFloat(tb[1].replace(",", ".")) * 1000; else if (g) gb = +g[1]; else if (g2) gb = +g2[1]; else if (code) gb = +(code[1] || code[2]) * 1000;
  if (gb && (gb < 60 || gb > 130000)) gb = null;
  // nominālais apjoms: 240/250/256 -> 256, 960/1000/1024 -> 1000, 1920 -> 2000, 3840 -> 4000 utt.
  const cap = gb ? CAP_STEPS.reduce((b, c) => (Math.abs(Math.log(c / gb)) < Math.abs(Math.log(b / gb)) ? c : b), CAP_STEPS[0]) : null;
  const sas = /\bSAS\b/i.test(t), nvme = /nvme|pcie|pci express|\bgen\s?[345]\b|\bm\.2 gen|\bU\.2\b|\bE[13]\.S\b/i.test(t), sata = /sata|serial ata/i.test(t);
  const ser = SSD_SERIES.find(([rx]) => rx.test(t));
  const iface = sas ? "SAS" : nvme && !/m\.2 sata/i.test(t) ? "NVMe (PCIe)" : sata ? "SATA" : ser ? ser[1] : null;
  const gm = /gen\s?([345])\b|pcie\s?([345])(?:\.0|\s?x|\b)|pci express\s?([345])\.|pcie\s?gen\s?([345])/i.exec(t);
  const gen = iface === "NVMe (PCIe)" ? (gm ? +(gm[1] || gm[2] || gm[3] || gm[4]) : ser && ser[1] === iface ? ser[2] : null) : null;
  const fm = /m\.2\s*(22(?:30|42|60|80)|22110)|\b(22(?:30|42|80))\b/i.exec(t);
  const form = fm ? `M.2 ${fm[1] || fm[2]}` : /m\.2/i.test(t) ? "M.2" : /2[.,]5\s*(?:"|”|collu|collas|inch|\b)/i.test(t) ? '2.5"' : /3[.,]5\s*(?:"|collu|collas)/i.test(t) ? '3.5"' : /\bU\.[23]\b/i.test(t) ? "U.2/U.3" : /\bE[13]\.S\b/i.test(t) ? "EDSFF" : null;
  const rd = /read(?:\/write)?:?\s*(?:speed\s*)?(\d{3,5})|lasīšan\w*\s*(?:ātrums\s*)?(\d{3,5})/i.exec(t);
  let read = rd ? +(rd[1] || rd[2]) : null;
  if (read && (read < 100 || read > 16000)) read = null;
  const wr = /read\/write:?\s*\d{3,5}\s*\/\s*(\d{3,5})|write speed\s*(\d{3,5})|rakstīšan\w*\s*(?:ātrums\s*)?(\d{3,5})/i.exec(t);
  let write = wr ? +(wr[1] || wr[2] || wr[3]) : null;
  if (write && (write < 100 || write > 16000)) write = null;
  const io = /IOPS:?\s*(\d{2,4})\s*K\s*\/\s*(\d{2,4})\s*K/i.exec(t0);
  const tbwm = /TBW:?\s*(\d{2,5})|(\d{2,5})\s*x?\s*TBW|TBW\s*(\d{2,5})\s*TB/i.exec(t0);
  const tbw = tbwm ? +(tbwm[1] || tbwm[2] || tbwm[3]) : null;
  const nand = (/\b(TLC|QLC|MLC|SLC)\b/i.exec(t0) || [])[1]?.toUpperCase() || null;
  const hs = /heat\s?sink|radiator|dzesētāj/i.test(t);
  const server = sas || /\bU\.[23]\b|\bE[13]\.S\b|\bDC\d{3}|data ?cent|enterprise|\bPM\d{3,4}|\bCD[68]|\b7450\b|\b5400 (?:PRO|MAX)|\bD3-S|\bMU\b|\bRI\b|thinksystem|\bHPE\b|ProLiant|synology|\bSNV\d{4}|\bSAT5\d{3}|\bNAS\b|ironwolf|\bWD red\b/i.test(t);
  const small = /2230|2242/.test(form || "");
  const fast = (gen && gen >= 4) || (read && read >= 5000);
  const use = server ? SSD_USES[3] : small ? SSD_USES[2] : fast ? SSD_USES[0] : iface ? SSD_USES[1] : null;
  const speed = read || (gen === 5 ? 12000 : gen === 4 ? 6500 : gen === 3 ? 3000 : iface === "SATA" ? 530 : null);
  return { gb, cap, iface, gen, form, read, hs, use, speed, write, iopsR: io ? +io[1] : null, iopsW: io ? +io[2] : null, tbw, nand };
}
// SSD var derēt vairākiem mērķiem: jebkurš SSD no 500 GB der arī spēlēm (SATA ielādē tikai nedaudz lēnāk)
function ssdUses(o) {
  if (o._use === SSD_USES[3]) return [SSD_USES[3]];
  if (o._use === SSD_USES[2]) return [SSD_USES[2]];
  if (!o._iface && !o._use) return [];
  const fast = (o._gen && o._gen >= 4) || (o._speed && o._speed >= 5000);
  return fast || (o._cap && o._cap >= 500) ? [SSD_USES[0], SSD_USES[1]] : [SSD_USES[1]];
}
const capFmt = (v) => (+v >= 1000 ? `${String(+v / 1000).replace(".", ",")} TB` : `${v} GB`);
// operatīvās atmiņas lietojums: spēlēm = ātra DDR4/DDR5 stacionāram datoram
const RAM_USES = ["Spēlēm (ātra)", "Mājām un birojam", "Klēpjdatoram", "Serverim"];
function ramUse(o) {
  if (o._seg === "Klēpjdatoram") return RAM_USES[2];
  if (o._seg === "Serverim") return RAM_USES[3];
  const ddr = o._mem === "DDR5" ? 5 : o._mem === "DDR4" ? 4 : o._mem ? 3 : 0;
  if (ddr === 3 || (o._mhz && o._mhz < 3000)) return RAM_USES[1];
  if (!o._mhz || !o._cl || !ddr) return null;
  const fast = ddr === 5 ? o._mhz >= 5600 && o._lat <= 12.5 : o._mhz >= 3200 && o._lat <= 10.5;
  return fast ? RAM_USES[0] : RAM_USES[1];
}
// mātesplates: mikroshēmojums (chipset) -> ligzda un platformas paaudze (lielāks = jaunāks)
const MB_CHIPS = [
  [/^(A320|B350|X370|B450|X470|A520|B550|X570)$/, "AM4", 4], [/^(A620|B650E?|X670E?|B840|B850|X870E?)$/, "AM5", 9],
  [/^(TRX40)$/, "sTRX4", 5], [/^(WRX80)$/, "sWRX8", 5], [/^(TRX50|WRX90)$/, "sTR5", 8],
  [/^(H310|B360|B365|H370|Z370|Z390|Q370|C24\d)$/, "LGA1151", 1], [/^(H410|B460|H470|Z490|W480|H510|B560|H570|Z590|Q570|C25\d)$/, "LGA1200", 3],
  [/^(H610|B660|H670|Z690|Q670|W680|R680E|B760|H770|Z790)$/, "LGA1700", 7], [/^(H810|B860|Z890|Q870|W880)$/, "LGA1851", 9],
  [/^(W790|C741)$/, "LGA4677", 8], [/^(C26\d)$/, "LGA1700", 7], [/^(C62\d)$/, "LGA3647", 2],
];
const MB_SEG = ["Stacionāram datoram", "Darbstacijai", "Serverim", "Rezerves daļa (zīmola datoram)"];
const MB_FORMS = ["E-ATX", "ATX", "Micro-ATX", "Mini-ITX", "ATX (standarta)", "SFX (mazs)", "SFX-L (mazs)", "Flex ATX (mazs)", "TFX (plāns)", "Servera (rack)", "Pico (ar ārējo adapteri)"];
const SOCK_CPUS = {
  AM5: "AMD Ryzen 7000, 8000, 9000", AM4: "AMD Ryzen 1000–5000", LGA1851: "Intel Core Ultra 200S", LGA1700: "Intel Core 12., 13., 14. paaudze",
  LGA1200: "Intel Core 10., 11. paaudze", LGA1151: "Intel Core 8., 9. paaudze", sTR5: "AMD Threadripper 7000/9000", SP5: "AMD EPYC 9004/9005", SP6: "AMD EPYC 8004",
  LGA4677: "Intel Xeon W-2400/3400, Xeon 4./5. paaudze",
};
function mbInfo(t) {
  const cm = /\b(?:intel\s*|amd\s*)?([ABHQXZ]\d{3}E?|W[4-9]\d0|TRX[45]0|WRX[89]0|C[2-7]\d{2}|R680E)(?:[A-Z]{1,3}\d?)?(?=\b|[-_/ ])/i.exec(t);
  let chip = cm ? cm[1].toUpperCase() : null;
  let ent = chip && MB_CHIPS.find(([rx]) => rx.test(chip));
  if (!ent) chip = null;
  let sock = (/\b(?:S|socket\s*)?(AM[45]|SP[356]|sTR5|sWRX8)\b/i.exec(t) || [])[1] || null;
  const lga = /LGA\s?-?(\d{4})|\bS(\d{4})\b|ligzda\s*(\d{4})/i.exec(t);
  if (!sock && lga) sock = `LGA${lga[1] || lga[2] || lga[3]}`;
  if (!sock && /\bSAM([45])\b/i.test(t)) sock = `AM${RegExp.$1}`;
  if (!sock && ent) sock = ent[1];
  if (sock) sock = sock.replace(/^str/i, "sTR").replace(/^swrx/i, "sWRX").replace(/^(am|sp)/i, (x) => x.toUpperCase());
  const oem = /galven\S* bd|\bdell\b.*(?:oem|renew)|optiplex|latitude|\bxps\b|elitedesk|prodesk|elitebook|thinkcentre|thinkpad|\bfru\b|\bsps-mb|planar|\bHP \d{4}|\bDC\d{4}|sistēmas plate|\b\d{4}U\b/i.test(t);
  const server = /supermicro|asrock rack|\bD[45]U\b|\bD[45]U-|server|servera|\bEPYC\b|xeon|\bSP[356]\b|turin|genoa|\bMZ\d{2}|\bME\d{2}-|\bMC\d{2}-|\bZ1[0-9]P|\bP1[0-9]R|\bC[2-7]\d{2}\b|LGA\s?(?:3647|4189|4677|4710|7529)|\bR680E\b|\bX1[0-4]S/i.test(t);
  const ws = /\bW790|\bW680|\bW880|WRX|TRX|\bPRO WS\b|\bWS\b.*\b(?:W|X|Z)\d{3}|sage/i.test(t);
  const seg = oem ? MB_SEG[3] : ws ? MB_SEG[1] : server ? MB_SEG[2] : MB_SEG[0];
  const form = /e-?atx|\bEEB\b|\bCEB\b|\bSSI\b/i.test(t) ? "E-ATX"
    : /micro[\s-]?atx|\bm-?atx\b|\bµatx\b/i.test(t) || (cm && /^[ABHQXZ]\d{3}E?M/i.test(cm[0].replace(/^(intel|amd)\s*/i, ""))) ? "Micro-ATX"
    : /mini[\s-]?itx|\bitx\b|-I\b|\bthin\b/i.test(t) || (cm && /^[ABHQXZ]\d{3}E?I/i.test(cm[0].replace(/^(intel|amd)\s*/i, ""))) ? "Mini-ITX"
    : /\batx\b/i.test(t) || (seg === MB_SEG[0] && chip) ? "ATX" : null;
  const dm = /\bDDR([345])\b|\bD([45])\b|-D([45])\b/i.exec(t);
  const mem = dm ? `DDR${dm[1] || dm[2] || dm[3]}` : sock === "AM5" || sock === "LGA1851" || sock === "sTR5" || sock === "LGA4677" ? "DDR5" : sock === "AM4" || sock === "LGA1200" || sock === "LGA1151" ? "DDR4" : null;
  const wm = /wi-?fi\s*([67])(e?)|wf([67])(e?)|wifi([67])(e?)/i.exec(t);
  const wifi = wm ? `WiFi ${wm[1] || wm[3] || wm[5]}${(wm[2] || wm[4] || wm[6] || "").toUpperCase()}` : /wi-?fi|\bwf\b|\bAX\b|\bAC\b(?!\s*adapt)/i.test(t) ? "Ar WiFi" : seg === MB_SEG[0] ? "Bez WiFi" : null;
  const gen = ent ? ent[2] : null;
  return { chip, sock, seg, form, mem, wifi, gen };
}
// barošanas bloki: jauda, 80 PLUS sertifikāts, modularitāte, forma, ATX 3 (jaunajām videokartēm), kam paredzēts
const PSU_CERTS = ["80 PLUS Titanium", "80 PLUS Platinum", "80 PLUS Gold", "80 PLUS Silver", "80 PLUS Bronze", "80 PLUS", "Cybenetics", "Bez sertifikāta"];
const PSU_WB = ["līdz 450 W", "500–650 W", "700–850 W", "1000–1200 W", "1300 W un vairāk"];
const psuBand = (w) => (!w ? null : w < 480 ? PSU_WB[0] : w < 680 ? PSU_WB[1] : w < 950 ? PSU_WB[2] : w < 1290 ? PSU_WB[3] : PSU_WB[4]);
function psuInfo(t, url = "") {
  const wm = /(\d{3,4})\s*(?:W\b|Watt|vat)/i.exec(t) || /\b(?:RM|HX|SF|CX|UD|GX|PX|TX|FX|A|P|C|NE|ZM|XP|TG-|PF1\s?|GEX|CENTURY II\s?|EDGE GOLD\s?|SGX-|LOKI-|STRIX-)(\d{3,4})(?:[A-Z]{0,3}\b|-|\s)/i.exec(t);
  let watt = wm ? +wm[1] : null;
  if (watt && (watt < 100 || watt > 3000)) watt = null;
  if (!watt) { // modeļa numurā, piem. "MWE 750", "GEX 850", "XP750R10" (ne "230V")
    for (const m of t.matchAll(/(?:^|[^\d.,-])(\d{3,4})(?![\d.,]|\s?V\b|\s?mm)/gi)) { const n = +m[1]; if (n >= 300 && n <= 2500 && n % 50 === 0) { watt = n; break; } }
  }
  const cm = /80\s*\+?\s*plus\s*(titanium|platin\w*|gold|silver|bronze|white|standard)?|\b(titanium|platinum|gold|bronze|silver|titān\w*|platīn\w*|zelt\w*)\b/i.exec(t);
  let cert = null;
  if (cm) { const c = (cm[1] || cm[2] || "").toLowerCase(); cert = /^tit[aā]n/.test(c) ? PSU_CERTS[0] : /^plat[iī]n/.test(c) ? PSU_CERTS[1] : c === "gold" || c.startsWith("zelt") ? PSU_CERTS[2] : c === "silver" ? PSU_CERTS[3] : c === "bronze" ? PSU_CERTS[4] : PSU_CERTS[5]; }
  else if (/cybernetics|cybenetics/i.test(t)) cert = PSU_CERTS[6];
  const modular = /fully modular|full(?:y)?[- ]modul|pilnībā modul|\bmodular\b(?!.*semi)|modulārs|\bRM\d{3,4}[xe]\b|\bHX\d{3,4}i?\b/i.test(t) && !/semi|daļēji|non[- ]modular|nemodul/i.test(t) ? "Pilnībā modulārs"
    : /semi[- ]?modul|daļēji modul/i.test(t) ? "Daļēji modulārs" : /non[- ]modular|nemodul/i.test(t) ? "Nemodulārs" : null;
  const ts = t.replace(/PC-?\s*\/\s*Server\w*/gi, ""); // "PC/Server" – parasts bloks, der abiem
  const mining = /mining|kalnrūp|kriptovalūt|\bqoltec\b.*\b(?:1[6-9]\d{2}|2\d{3})\s?W/i.test(t);
  const server = !mining && /redundan|hot[\s-]?plug|karst\S* spraud|htplg|\bplg\b|htplg|\bplg\b|\b[12]U\b|crps|\bHPE\b|proliant|nrdnt|server|servera|\bDL\d{3}|\bML\d{3}|aspower r[12]a|cisco|cambium|sistēmas maiņstrāvas/i.test(ts) || /Hewlett\+Packard\+Enterprise|\/IBM\/|Hewlett\+Packard\+Ente/i.test(url);
  const oem = (/\bdell\b|\bHP\b|lenovo|fujitsu|optiplex|thinkcentre|prodesk|elitedesk/i.test(t) || /\/(?:HP|Dell|Lenovo|Fujitsu)\//i.test(url)) && !server;
  const seg = mining ? "Kriptovalūtu ieguvei" : server ? "Serverim" : oem ? "Rezerves daļa (zīmola datoram)" : "Stacionāram datoram";
  const form = mining ? null : server ? "Servera (rack)" : /\bpico|mini-?itx psu|\bITX PSU/i.test(t) ? "Pico (ar ārējo adapteri)" : /sfx-?l\b/i.test(t) ? "SFX-L (mazs)" : /\bsfx\b|\bSF\d{3,4}|\bSF sērij/i.test(t) ? "SFX (mazs)" : /\btfx\b/i.test(t) ? "TFX (plāns)" : /flex/i.test(t) ? "Flex ATX (mazs)" : oem ? null : "ATX (standarta)";
  const atx3 = /atx\s*3(?:\.\d)?|atx3|\bPG5\b|pcie\s*5|pci-?e5|12v-?2x6|12vhpwr/i.test(t) ? "Ir (ATX 3 / PCIe 5)" : null;
  return { watt, band: psuBand(watt), cert, modular, seg, form, atx3 };
}
// datoru korpusi: izmērs, kam paredzēts, stikls, apgaismojums, krāsa, barošanas bloks komplektā
const CASE_SIZES = ["Full Tower (liels)", "Midi Tower (vidējs)", "Mini Tower (mazs)", "Mini-ITX / SFF (ļoti mazs)", "Plaukta (rack)"];
function caseInfo(t) {
  const rack = /\b[1-5]U\b|\brack\b|plaukt|\bCSE-|\bIPC\b|\bSST-RM\d|\bRM\d{2}\b|chassis rack|industrial chassis|server|servera/i.test(t);
  const size = rack ? CASE_SIZES[4]
    : /full[\s-]?tower|big[\s-]?tower|pilna izmēra|super tower|e-?atx/i.test(t) ? CASE_SIZES[0]
    : /mid(?:i|dle)?[\s-]?tower|midi tornis|vidēj\w* torn|\bmid\b/i.test(t) ? CASE_SIZES[1]
    : /mini[\s-]?itx|\bitx\b|\bsff\b|small form|mini pc|\bhtpc\b/i.test(t) ? CASE_SIZES[3]
    : /mini[\s-]?tower|micro[\s-]?tower|micro[\s-]?atx|\bm-?atx\b|mini tornis|\bmini\b/i.test(t) ? CASE_SIZES[2]
    : /\btower\b|tornis|torņa/i.test(t) ? CASE_SIZES[1] : null;
  const glass = /tempered glass|\bTG\b|glass|stikl|panoram|window|logs/i.test(t) ? "Ar stikla sānu" : null;
  const rgb = /\bA?-?RGB\b|argb|apgaismoj|\bled\b/i.test(t) ? "Ar apgaismojumu (RGB)" : null;
  const color = /white|balt|snow|polar/i.test(t) ? "Balts" : /black|melns|melna|\bBK\b/i.test(t) ? "Melns" : /wood|koka/i.test(t) ? "Ar koka elementiem" : /grey|gray|pelēk|silver|sudrab/i.test(t) ? "Pelēks / sudrabs" : null;
  const psu = /\b\d{3}\s?W\b|ar barošanas bloku|with psu|\bPSU included/i.test(t) && !/not included|bez barošanas/i.test(t) ? "Ar barošanas bloku" : null;
  return { seg: rack ? "Serverim" : "Stacionāram datoram", size, glass, rgb, color, psu };
}
// ---------- jaunās kategorijas: dzesētāji, HDD, skaņas kartes, diskdziņi, termopasta, spēļu konsoles ----------
const RGB_RX = /\bA?-?RGB\b|argb|apgaismoj|\bled\b/i;
const colorOf = (t) => (/white|balt|snow|polar/i.test(t) ? "Balts" : /black|melns|melna|\bBK\b|chromax/i.test(t) ? "Melns" : /grey|gray|pelēk|silver|sudrab/i.test(t) ? "Pelēks / sudrabs" : null);
const COOL_TYPES = ["Procesora dzesētājs (gaisa)", "Ūdens dzesēšana (AIO)", "Korpusa ventilators", "Ūdens dzesēšanas detaļas"];
const NOISE_LV = [[20, "Ļoti kluss"], [25, "Kluss"], [32, "Vidēji skaļš"], [99, "Skaļš"]];
const noiseLbl = (n) => (n ? NOISE_LV.find(([x]) => n <= x)[1] : null);
const CSCORE = ["", "Vāja", "Pietiekama", "Laba", "Ļoti laba", "Izcila"];
const maxNum = (rx, t) => { const xs = [...t.matchAll(rx)].map((m) => parseFloat(m[1].replace(/\s/g, "").replace(",", "."))); return xs.length ? Math.max(...xs) : null; };
function coolerInfo(t, d = {}) {
  const r = coolerBase(t);
  const noise = d.noise || maxNum(/(\d{1,2}(?:[.,]\d)?)\s?dB/gi, t);
  const cfm = d.airflow || maxNum(/(\d{1,3}(?:[.,]\d+)?)\s?CFM\b/gi, t);
  const press = d.pressure || maxNum(/(\d{1,2}(?:[.,]\d+)?)\s?mm\s?H\s?2?O/gi, t);
  const rpm = d.rpm || maxNum(/(\d[\d\s]{2,4})\s?(?:RPM|apgr)/gi, t);
  const tdp = (r._ctype === COOL_TYPES[0] || r._ctype === COOL_TYPES[1]) && d.tdp ? d.tdp : r._tdp;
  // dzesēšanas spēja 1-5: AIO pēc radiatora, gaisa dzesētājs pēc TDP, ventilators pēc gaisa plūsmas
  const sc = r._ctype === COOL_TYPES[1] && r._rad ? ({ 120: 2, 140: 2, 240: 3, 280: 4, 360: 5, 420: 5 }[r._rad] || null)
    : r._ctype === COOL_TYPES[0] && tdp ? (tdp < 130 ? 1 : tdp < 160 ? 2 : tdp < 200 ? 3 : tdp < 250 ? 4 : 5)
    : r._ctype === COOL_TYPES[2] && cfm ? (cfm < 30 ? 1 : cfm < 45 ? 2 : cfm < 60 ? 3 : cfm < 75 ? 4 : 5) : null;
  return { ...r, _tdp: tdp, _noise: noise && noise >= 5 && noise <= 60 ? noise : null, _nlbl: noiseLbl(noise && noise >= 5 && noise <= 60 ? noise : null),
    _cfm: cfm && cfm <= 300 ? cfm : null, _press: press && press <= 15 ? press : null, _rpmx: rpm && rpm >= 300 && rpm <= 6000 ? Math.round(rpm) : null, _pipes: d.pipes || null, _cscore: sc };
}
const fmt1 = (x) => String(x).replace(".", ",");
// spēļu peles: DPI, atjaunošanas biežums (Hz), svars, savienojums (no nosaukuma vai preces lapas)
const numIn = (rx, t, lo, hi) => { const xs = [...t.matchAll(rx)].map((m) => +m[1].replace(/[\s.,]/g, "")).filter((x) => x >= lo && x <= hi); return xs.length ? Math.max(...xs) : null; };
function mouseInfo(t, d = {}) {
  const dpi = d.dpi || numIn(/(\d[\d\s.,]{2,6})\s?(?:DPI|CPI)\b/gi, t, 400, 60000);
  const hz = d.hz || (/\b8\s?K\b(?=.*(?:hz|polling))/i.test(t) ? 8000 : numIn(/(\d{3,4})\s?Hz\b/gi, t, 125, 8000));
  const wl = /wireless|bezvadu|bezprzewod|lightspeed|hyperspeed|bluetooth|\b2[.,]4\s?G/i.test(t) ? "Bezvadu" : /wired|ar vadu|przewodow|\busb\b/i.test(t) ? "Ar vadu" : null;
  return { _dpi: dpi, _hz: hz, _mgram: d.weight || null, _conn: wl, _rgb: /\brgb\b|argb|lightsync|chroma/i.test(t) ? "Ir" : null };
}
// spēļu klaviatūras: mehāniskā / membrānas / optiskā / magnētiskā, slēdži, izmērs, savienojums
const KB_TYPES = ["Mehāniskā", "Magnētiskā (Hall effect)", "Optiskā", "Membrānas"];
function keyboardInfo(t, d = {}) {
  const sw = /\b(?:cherry|gateron|outemu|kailh|akko|ttc|jwk|huano|genx|hyperx|razer|logitech gx|gx|romer-g|omron|optical|speed|silent)?\s?(red|brown|blue|yellow|silver|black|green|orange|purple|white|banana|jade|linear|tactile|clicky)(?:\s(?:linear|tactile|clicky))?\s?(?:switch(?:es)?|slēdž\w*)?\b/i;
  const swm = /(?:switch|slēdž|gateron|outemu|kailh|cherry|genx|hyperx|razer|gx|tactile|linear|clicky)/i.test(t) ? sw.exec(t) : null;
  const kmech = /magn[eē]t|hall effect|\bHE\b|rapid trigger/i.test(t) ? KB_TYPES[1] : /optical|optisk|optycz/i.test(t) && !/membr/i.test(t) ? KB_TYPES[2]
    : /mehānisk|mechani|mechaniczn|switch|slēdž|gateron|outemu|kailh|cherry mx|\bgx\b|hot-?swap/i.test(t) ? KB_TYPES[0]
    : /membr|scissor|šķēr|chiclet/i.test(t) ? KB_TYPES[3] : d.kmech || null;
  const size = /\b60\s?%/.test(t) ? "60% (mazā)" : /\b65\s?%/.test(t) ? "65%" : /\b75\s?%/.test(t) ? "75%" : /\bTKL\b|tenkeyless|80\s?%/i.test(t) ? "TKL (bez ciparu bloka)" : /\b(?:96|98)\s?%/.test(t) ? "96% (kompakta)" : /full|100\s?%/i.test(t) ? "Pilna izmēra" : null;
  const conn = /wireless|bezvadu|bezprzewod|lightspeed|hyperspeed|bluetooth|\b2[.,]4\s?G/i.test(t) ? "Bezvadu" : /wired|ar vadu|przewodow/i.test(t) ? "Ar vadu" : null;
  return { _kmech: kmech, _kswitch: swm ? swm[0].trim().replace(/\s+/g, " ") : d.switch || null, _ksize: size, _conn: conn, _rgb: /\brgb\b|argb|lightsync|chroma|apgaismojum/i.test(t) ? "Ir" : null };
}
function coolerBase(t) {
  const aio = /\baio\b|liquid|ūdens dzes|šķidrum|coreliquid|liquicool|kraken|nautilus|galahad|liqurizer|\bLQ\d{3}\b|\bL[ST]\d{3}\b|\bAIO\b|water ?cool(?:er|ing) (?:120|240|280|360|420)/i.test(t);
  const parts = !aio && /waterblock|water block|ūdens bloks|ūdens bloka|\beisblock|eiszapfen|terminālis|\bfittings?\b|pacific|fitting|reservoir|rezervuār|pump\b|sūkn|G ?1\/4|radiator\b/i.test(t);
  const cpu = !aio && !parts && !/\b\d{2,3}\s?x\s?\d{2,3}\s?x\s?\d{1,2}\s?mm/i.test(t) && /freezer|alpine|\bcpu\b|procesor|tower|\bA[GK]\d{3}\b|\bNH-|\bNH\b|pure rock|dark rock|shadow rock|assassin|\bhyper \d|frost|vortex|dzesētājs|cooler(?!\s?master)|heatsink|fansink|\bAX\d{3}\b|\bSE-\d{3}|\bI\d{3}\b|\bA\d{3}PWM|\bM\d{3}\b.*xilence|xilence.*\b[AM]\d{3}|contac|\bK-\d{2,3}\b|\bnic\b/i.test(t);
  const fan = !aio && !parts && !cpu && /\bfan\b|ventil|\bNF-[AFPSB]\d|\bP1[24]\b|riing|\bFN\d|\bXF\d|TL-[A-Z]\d|uni ?fan|wings|\bAF\d{3}|\bSL\d{3}|\bpwm\b/i.test(t);
  const type = aio ? COOL_TYPES[1] : parts ? COOL_TYPES[3] : cpu ? COOL_TYPES[0] : fan ? COOL_TYPES[2] : null;
  const rad = aio ? +((/\b(120|140|240|280|360|420)\s?(?:mm)?\b/.exec(t) || [])[1] || 0) || null : null;
  let fs = null;
  if (fan) { const m = /\b(40|50|60|70|80|92|120|140|180|200|230)\s?mm\b/i.exec(t) || /\bNF-[AFPSB](\d{1,2})\b/i.exec(t) || /\bFN(1[24])/i.exec(t) || /\bP(1[24])\b/.exec(t); if (m) fs = +m[1] < 30 ? +m[1] * 10 : +m[1]; if (fs === 90) fs = 92; }
  const pk = fan && /\b([2-9])\s?(?:-?pack|gab|pcs|vnt|in ?1|x\s?(?:120|140))|(?:triple|3)\s?pack/i.exec(t);
  const tdp = /\b(\d{2,3})\s?W\b/.exec(t);
  return { _ctype: type, _rad: rad, _fsize: fs, _fpack: pk ? `${pk[1] || 3} gab. komplekts` : null, _tdp: cpu && tdp ? +tdp[1] : null, _rgb: RGB_RX.test(t) ? "Ar apgaismojumu (RGB)" : null, _color: colorOf(t) };
}
const HDD_USES = ["Mājām un darbam (birojam)", "Video novērošanai", "NAS (tīkla glabātuvei)", "Serverim"];
function hddInfo(t) {
  const tb = /(\d+(?:[.,]\d+)?)\s?TB/i.exec(t), gb = /\b(\d{3,5})\s?GB\b/i.exec(t);
  const cap = tb ? Math.round(parseFloat(tb[1].replace(",", ".")) * 1000) : gb && +gb[1] >= 80 ? +gb[1] : null;
  const form = /2[.,]5\s?(?:"|''|”|inch|coll)|\b2[.,]5\b|mobile|laptop|klēpj/i.test(t) ? '2,5" (klēpjdatoram)' : /3[.,]5|desktop/i.test(t) ? '3,5" (stacionāram datoram)' : null;
  const sas = /\bSAS\b/i.test(t);
  const use = sas || /exos|ultrastar|\bgold\b|[FK]RYZ\b|enterprise|\bMG\d{2}|\bHC\d{3}|\bdell\b|\bhpe?\b|fujitsu|lenovo|\bibm\b|cisco|serwer|server|servera|nearline/i.test(t) ? HDD_USES[3]
    : /\bred\b|ironwolf|EF[RZP]X\b|FFBX\b|\bN300\b|\bnas\b|\bHAT\d|synology/i.test(t) ? HDD_USES[2]
    : /purple|PUR[XZ]\b|skyhawk|surveillance|\bS300\b|novēroš/i.test(t) ? HDD_USES[1] : HDD_USES[0];
  const r = /(5400|5600|5900|7200|10\s?000|10k|15\s?000|15k)\s?(?:rpm|apgr)/i.exec(t);
  const rpm = r ? ({ "10k": 10000, "15k": 15000 }[r[1].toLowerCase()] || +r[1].replace(/\s/g, "")) : null;
  const cache = /\b(\d{2,3})\s?MB\b/i.exec(t);
  return { _cap: cap, _gbx: cap, _hform: form, _huse: use, _rpm: rpm, _iface: sas ? "SAS" : "SATA", _cache: cache ? +cache[1] : null };
}
function soundInfo(t) {
  const st = /pci-?e|\bpci\b|internal|iekšēj|\bAE-\d|xonar (?:ae|se|dsx|d[gx])|audigy|sound blaster z/i.test(t) ? "Iekšējā (PCIe)" : "Ārējā (USB)";
  const ch = /7[.,]1/.test(t) ? "7.1 (telpiskā skaņa)" : /5[.,]1/.test(t) ? "5.1" : "Stereo (2.0)";
  return { _stype: st, _ch: ch, _usbc: /usb-?c|type-?c/i.test(t) ? "Ar USB-C" : null };
}
function odInfo(t) {
  // "SATA - USB 3.0" ir ārējs diskdzinis (iekšā SATA, pieslēdz ar USB)
  const usb = /\busb\b|usb-?c|type-?c|external|ārēj|portable/i.test(t);
  const intl = !usb && /internal|iekšēj|5[.,]25|\bsata\b|\bGH\d{2}|\bBH\d{2}|\bWH\d{2}/i.test(t);
  const ext = !intl && /\bDW\d{3}|usb|external|ārēj|portable|zendrive|\bU[89]M\b|08D2S|08U\d|\bGP\d{2}|DVD-USB|SBC-\d|slim/i.test(t);
  const disc = /blu-?ray|\bBD\b|\bBD-|BDXL|\bSBC-|\b[BW]H\d{2}|\bBP\d{2}/i.test(t) ? "Blu-ray (arī DVD un CD)" : /dvd|sdrw|\bGP\d{2}|\bU[89]M\b|writer|rakstīt|recorder|\bDW\d{3}/i.test(t) ? "DVD un CD" : /\bcd\b/i.test(t) ? "Tikai CD" : null;
  return { _dtype: ext ? "Ārējais (USB)" : intl ? "Iekšējais (SATA)" : null, _disc: disc, _usbc: /usb-?c|type-?c/i.test(t) ? "Ar USB-C" : null };
}
const PASTE_TYPES = ["Termopasta", "Termopaliktnis (pad)", "Termomastika (putty)", "Šķidrais metāls"];
function pasteInfo(t) {
  const ty = /liquid metal|conductonaut|šķidr\S* metāl/i.test(t) ? PASTE_TYPES[3] : /putty/i.test(t) ? PASTE_TYPES[2]
    : /\bpads?\b|paliktn|termopad|thermal pad|\bTP-\d|phasesheet|\bsheet\b|\d+\s?x\s?\d+\s?(?:x\s?[\d.,]+\s?)?mm/i.test(t) ? PASTE_TYPES[1] : PASTE_TYPES[0];
  const g = /(\d+(?:[.,]\d+)?)\s?(?:g|gr|grami?)\b/i.exec(t);
  const w = /(\d+(?:[.,]\d+)?)\s?W\s?\/\s?m\s?[·*]?\s?K/i.exec(t);
  return { _ttype: ty, _grams: g && ty !== PASTE_TYPES[1] ? parseFloat(g[1].replace(",", ".")) : null, _wmk: w ? parseFloat(w[1].replace(",", ".")) : null };
}
const CON_PLAT = ["PlayStation", "Xbox", "Nintendo", "Portatīvās spēļu ierīces", "Retro un citas konsoles"];
const CON_MODELS = ["PS5 Pro", "PS5 Slim", "PS5", "PlayStation Portal", "PS4", "Xbox Series X", "Xbox Series S", "Switch 2", "Switch OLED", "Switch Lite", "Switch", "Steam Deck", "ROG Ally", "Legion Go", "MSI Claw"];
function consoleInfo(t) {
  const hand = /steam deck|rog (?:xbox )?ally|legion go|\bclaw\b|ayaneo|handheld|\bgpd\b|onexplayer|onexfly|zotac zone|portatīv/i.test(t);
  const plat = hand ? CON_PLAT[3] : /playstation|\bps[2-5]\b/i.test(t) ? CON_PLAT[0] : /xbox/i.test(t) ? CON_PLAT[1] : /nintendo|\bswitch\b/i.test(t) ? CON_PLAT[2] : CON_PLAT[4];
  const model = hand ? (/steam deck/i.test(t) ? "Steam Deck" : /rog (?:xbox )?ally/i.test(t) ? "ROG Ally" : /legion go/i.test(t) ? "Legion Go" : /\bclaw\b/i.test(t) ? "MSI Claw" : null)
    : /ps5 pro|playstation 5 pro/i.test(t) ? "PS5 Pro" : /portal/i.test(t) && plat === CON_PLAT[0] ? "PlayStation Portal" : /(?:ps5|playstation 5)\s*slim|slim.*(?:ps5|playstation 5)/i.test(t) ? "PS5 Slim"
    : /ps5|playstation 5/i.test(t) ? "PS5" : /ps4|playstation 4/i.test(t) ? "PS4" : /series x/i.test(t) ? "Xbox Series X" : /series s/i.test(t) ? "Xbox Series S"
    : /switch 2/i.test(t) ? "Switch 2" : /switch.*oled|oled.*switch/i.test(t) ? "Switch OLED" : /switch lite/i.test(t) ? "Switch Lite" : /\bswitch\b/i.test(t) ? "Switch"
    : /steam deck/i.test(t) ? "Steam Deck" : /rog (?:xbox )?ally/i.test(t) ? "ROG Ally" : /legion go/i.test(t) ? "Legion Go" : /\bclaw\b/i.test(t) ? "MSI Claw" : null;
  const tb = /(\d+(?:[.,]\d+)?)\s?TB/i.exec(t), gb = /\b(\d{3,4})\s?GB\b/i.exec(t);
  let cap = tb ? Math.round(parseFloat(tb[1].replace(",", ".")) * 1000) : gb && +gb[1] >= 64 ? +gb[1] : null;
  // PS5 Slim bez norādītas atmiņas: "D Chassis" (CFI-20xx) = 1 TB, "E Chassis" (CFI-21xx) digitālā = 825 GB, ar diskdziņu 1 TB
  // E Chassis (CFI-21xx) Eiropā ir digitālā 825 GB versija (bez diskdziņa)
  const eDig = model === "PS5 Slim" && /\bE[- ]?chassis|CFI-21/i.test(t) && !/blu-?ray|disc\b|diskdzi/i.test(t);
  if (!cap && model === "PS5 Slim") cap = eDig || (/digital/i.test(t) && /\bE[- ]?chassis|CFI-21/i.test(t)) ? 825 : /\b[DE][- ]?chassis|CFI-2[01]|blu-?ray/i.test(t) || !/digital/i.test(t) ? 1000 : null;
  if (!cap && model === "PS5 Pro") cap = 2000;
  // PS5 Pro pārdod bez diskdziņa (to var dokupīt atsevišķi)
  const disc = !/^PS5|^Xbox Series/.test(model || "") ? null : model === "PS5 Pro" || eDig || /digital|series s|bez diskdzi/i.test(t) ? "Bez diskdziņa (digitālā)" : "Ar diskdziņu";
  // spēle komplektā ir cita prece; ierobežotais izdevums (cits krāsojums) ir tā pati konsole
  const bundle = /\s\+\s|bundle|komplekt|ar spēl|\bwith\b(?! disc)|\bgame\b(?!\s?console)/i.test(t) ? "Ar spēli komplektā" : null;
  const limited = !bundle && /limited|(?<!digital |disc |standard )edition|wolverine|anniversary|30th|special/i.test(t) ? "Ierobežotais izdevums" : null;
  return { _plat: plat, _cmodel: model, _cap: cap, _gbx: cap, _cdisc: disc, _bundle: bundle || limited, _game: bundle, _color: colorOf(t) };
}
const ACC_TYPES = ["Pults (kontrolieris)", "Maciņš / soma", "Aizsargstikls / plēve", "Lādētājs / stacija", "Statīvs / turētājs", "Atmiņa / glabāšana", "Austiņas", "Stūre / pedāļi", "Pele / tastatūra", "Mūzikas kontrolieris (ģitāra u.c.)", "Cits"];
function accInfo(t) {
  const ty = /steering|stūre|wheel|pedāļ|pedal/i.test(t) ? ACC_TYPES[7]
    : /\bmouse\b|\bpele\b|keyboard|tastatūr/i.test(t) ? "Pele / tastatūra" : /guitar|ģitār|\bdrums?\b|bungas/i.test(t) ? "Mūzikas kontrolieris (ģitāra u.c.)"
    : /controller|kontrolier|gamepad|dualsense|dualshock|joy-?con|\bpad\b|pults(?! tālv)/i.test(t) && !/charg|lādē|station|stacij|etui|case|maciņ/i.test(t) ? ACC_TYPES[0]
    : /etui|case|pouch|maciņ|soma|\bbag\b|torba|futerał|pokrowiec|sleeve|skin/i.test(t) ? ACC_TYPES[1]
    : /hartowan|glass|stikl|protector|folia|plēv|szkło/i.test(t) ? ACC_TYPES[2]
    : /charg|lādē|station|stacij|dock|dokując|ładowar/i.test(t) ? ACC_TYPES[3]
    : /stand|statīv|holder|turētāj|uchwyt|podstawk|mount/i.test(t) ? ACC_TYPES[4]
    : /storage|expansion|memory card|atmiņas kart|\bkarta\b|\bssd\b|\bTB\b/i.test(t) ? ACC_TYPES[5]
    : /headset|austiņ|słuchawk/i.test(t) ? ACC_TYPES[6] : "Cits";
  return { _atype: ty, _plat: consoleInfo(t)._plat, _color: colorOf(t) };
}
// ---------- datori un perifērija ----------
const inchOf = (t, lo, hi) => {
  const m = /(\d{2}(?:[.,]\d{1,2})?)\s?(?:"|”|″|''|’’|-?collu|coll\b|-?inch|in\b|col\b)/i.exec(t);
  let v = m ? +m[1].replace(",", ".") : null;
  if (!v) { const c = /\b(\d{2,3}(?:[.,]\d)?)\s?cm\b/i.exec(t); if (c) v = Math.round((+c[1].replace(",", ".") / 2.54) * 10) / 10; }
  return v && v >= lo && v <= hi ? v : null;
};
const RES_ORDER = ["8K", "5K un vairāk", "4K UHD (3840×2160)", "Ultraplats 3440×1440", "QHD 2K (2560×1440)", "Ultraplats 2560×1080", "Full HD (1920×1080)", "HD (1280×720)", "Zemāka"];
function resOf(t) {
  const m = /\b(\d{3,4})\s?[x×*]\s?(\d{3,4})\b/.exec(t);
  const w = m ? +m[1] : 0, h = m ? +m[2] : 0;
  if (w >= 7680 || /\b8k\b/i.test(t)) return RES_ORDER[0];
  if (w >= 5120 || /\b[56]k\b/i.test(t)) return RES_ORDER[1];
  if (w === 3840 || h === 2160 || /\b4k\b|\buhd\b|2160p/i.test(t)) return RES_ORDER[2];
  if (w === 3440 || /uwqhd|wqhd\+/i.test(t)) return RES_ORDER[3];
  if (w === 2560 && h === 1440 || /\bw?qhd\b|\b2k\b|1440p/i.test(t)) return RES_ORDER[4];
  if (w === 2560 && h === 1080 || /\bwfhd\b|uwfhd/i.test(t)) return RES_ORDER[5];
  if (w === 1920 || h === 1080 || /\bfhd\b|full ?hd|1080p/i.test(t)) return RES_ORDER[6];
  if (h === 720 || w === 1280 || /\b720p\b|\bhd ready\b/i.test(t)) return RES_ORDER[7];
  return m ? RES_ORDER[8] : null;
}
const resRank = (v) => (v ? RES_ORDER.length - RES_ORDER.indexOf(v) : null);
const PANELS = ["OLED", "IPS", "VA", "TN"];
function monitorInfo(t, d = {}) {
  const hz = numIn(/(\d{2,3})\s?Hz\b/gi, t, 50, 600) || d.hz || null;
  const ms = /(\d(?:[.,]\d{1,2})?)\s?ms\b/i.exec(t);
  const panel = /oled/i.test(t) ? "OLED" : /\bips\b|ahva|\bpls\b|nano ?ips|fast ?ips|rapid ?ips/i.test(t) ? "IPS" : /\bva\b|\bmva\b|\bsva\b/i.test(t) ? "VA" : /\btn\b/i.test(t) ? "TN" : null;
  return { _inch: inchOf(t, 15, 65) || (d.inch >= 15 ? d.inch : null), _hz: hz, _res: resOf(t) || (d.res ? resOf(d.res) : null), _panel: panel || d.panel || null, _ms: ms ? +ms[1].replace(",", ".") : d.ms || null,
    _curved: /curved|izliekt|zakrzywion|\b(?:1000|1500|1800|1900|2300|3800)R\b/i.test(t) ? "Izliekts" : null, _color: colorOf(t) };
}
// portatīvie un spēļu datori: procesors, atmiņa, disks, videokarte, operētājsistēma
function cpuFam(t) {
  let m;
  if ((m = /core\s?ultra\s?(\d)/i.exec(t))) return `Intel Core Ultra ${m[1]}`;
  if ((m = /\bcore\s?(?:™\s?)?(i[3579])\b|\b(i[3579])-\d{4,5}/i.exec(t))) return `Intel Core ${(m[1] || m[2]).toLowerCase()}`;
  if ((m = /\bcore\s?([3579])\b(?!\s?(?:gb|tb))/i.exec(t))) return `Intel Core ${m[1]}`;
  if ((m = /ryzen\s?(?:ai\s?)?(\d)\b/i.exec(t))) return `AMD Ryzen ${m[1]}`;
  if (/macbook|imac|mac mini|apple/i.test(t) && (m = /\b(M[1-5])(?:\s?(pro|max|ultra))?\b/i.exec(t))) return `Apple ${m[1].toUpperCase()}${m[2] ? " " + m[2][0].toUpperCase() + m[2].slice(1).toLowerCase() : ""}`;
  if (/snapdragon/i.test(t)) return "Snapdragon";
  if (/celeron|pentium|\bN[12]00\b|\bN\d{3,4}\b|athlon/i.test(t)) return "Intel / AMD pamata (lēnāks)";
  return null;
}
// procesora paaudze un izlaides gads: palīdz saprast, cik jauns ir dators (i5-8365U = 2019, i5-1145G7 = 2020)
const CPU_MODEL_RX = /\b(i[3579])[- ](\d{4,5})([A-Z]{0,2}\d?)\b|\b(?:Core\s?)?Ultra\s?([3579])\s?(\d)(\d{2})([A-Z]{0,2})\b|\bRyzen\s?(AI\s?)?(?:([3579])\s?)?(?:PRO\s?)?(\d)(\d{2,3})([A-Z]{0,3})\b|\bApple\s?(M[1-5])(?:\s?(Pro|Max|Ultra))?\b|\b(?:Core\s?)([3579])\s?(\d)(\d{2})([A-Z]{0,2})\b|\b(N\d{3,4})\b/i;
const INTEL_YEAR = { 4: 2014, 5: 2015, 6: 2016, 7: 2017, 8: 2019, 10: 2020, 11: 2021, 12: 2022, 13: 2023, 14: 2024 };
function cpuModel(t) {
  const m = CPU_MODEL_RX.exec(t || "");
  if (!m) return null;
  if (m[1]) {
    const n = m[2], gen = n.length === 5 ? +n.slice(0, 2) : +n[0];
    return { name: `Intel Core ${m[1].toLowerCase()}-${n}${m[3].toUpperCase()}`, gen: `${gen}. paaudze`, year: INTEL_YEAR[gen] || null };
  }
  if (m[4]) { const ser = +m[5]; return { name: `Intel Core Ultra ${m[4]} ${m[5]}${m[6]}${m[7].toUpperCase()}`, gen: `${ser}. sērija`, year: { 1: 2024, 2: 2025, 3: 2026 }[ser] || null }; }
  if (m[10]) {
    const ai = !!m[8], d1 = +m[10];
    const year = ai ? 2024 + (d1 >= 4 ? 1 : 0) : { 3: 2019, 4: 2020, 5: 2021, 6: 2022, 7: 2023, 8: 2024, 9: 2025 }[d1] || null;
    return { name: `AMD Ryzen ${ai ? "AI " : ""}${m[9] ? m[9] + " " : ""}${m[10]}${m[11]}${m[12].toUpperCase()}`, gen: ai ? "AI sērija" : `${d1}000 sērija`, year };
  }
  if (m[13]) return { name: `Apple ${m[13].toUpperCase()}${m[14] ? " " + m[14] : ""}`, gen: m[13].toUpperCase(), year: { M1: 2020, M2: 2022, M3: 2023, M4: 2024, M5: 2025 }[m[13].toUpperCase()] || null };
  if (m[15]) { const ser = +m[16]; return { name: `Intel Core ${m[15]} ${m[16]}${m[17]}${m[18].toUpperCase()}`, gen: `${ser}. sērija`, year: { 1: 2024, 2: 2025, 3: 2026 }[ser] || null }; }
  return { name: `Intel ${m[19].toUpperCase()}`, gen: "pamata (lēnāks)", year: null };
}
const OS_LV = { "Windows 11 Pro": "Ar Windows", "Windows 11": "Ar Windows", "Windows 10": "Ar Windows", macOS: "macOS (Apple)", ChromeOS: "ChromeOS", "Bez Windows": "Bez Windows" };
function pcInfo(t, d = {}) {
  const r = pcInfoT(t), cm = cpuModel(t) || cpuModel(d.cpu);
  return { ...r, _lscr: r._lscr || (d.inch >= 10 && d.inch <= 19 ? d.inch : null), _lcpu: r._lcpu || (d.cpu ? cpuFam(d.cpu) : null), _lcpum: cm ? cm.name : null,
    _lcpug: cm && cm.year ? `${cm.gen}, ${cm.year}. g.` : cm ? cm.gen : null, _lyear: cm ? cm.year : null,
    _lram: r._lram || d.ram || null, _ldisk: r._ldisk || (d.disk >= 64 ? d.disk : null), _lgpu: r._lgpu || d.gpu || null, _gpuk: r._gpuk || (d.gpu ? "Ar atsevišķu videokarti (spēlēm)" : null),
    _los: r._los || OS_LV[d.os] || null, _osx: d.os || null, _res: r._res || (d.res ? resOf(d.res) : null), _hz: r._hz || d.hz || null,
    _kg: d.weight || null, _warr: d.warranty || null,
    _cond: /atjaunot|refurb|renew|\bB pakāpe|\bgrade [ab]\b|lietot|\bused\b/i.test(t) ? "Atjaunots (lietots)" : d.cond === "Atjaunots" ? "Atjaunots (lietots)" : d.cond === "Jauns" ? "Jauns" : null };
}
function pcInfoT(t) {
  const tb = /(\d)\s?TB\b/i.exec(t);
  const ssd = /(\d{3,4})\s?GB\s?(?:SSD|NVMe|M\.2|PCIe|eMMC|UFS)|(?:SSD|NVMe|storage|disks?)\s?:?\s?(\d{3,4})\s?GB/i.exec(t);
  const gbAll = [...t.matchAll(/\b(\d{1,4})\s?GB\b/gi)].map((m) => +m[1]);
  const ramM = /\b(\d{1,3})\s?GB\s?(?:RAM|DDR|LPDDR|unified|operatīv)|(?:RAM|atmiņa)\s?:?\s?(\d{1,3})\s?GB/i.exec(t);
  const ram = ramM ? +(ramM[1] || ramM[2]) : gbAll.find((x) => [4, 8, 12, 16, 18, 24, 32, 36, 48, 64, 96, 128].includes(x)) || null;
  const disk = tb ? +tb[1] * 1000 : ssd ? +(ssd[1] || ssd[2]) : gbAll.filter((x) => x >= 128 && x !== ram).sort((a, b) => b - a)[0] || null;
  const g = /\b(RTX|GTX)\s?(?:PRO\s?)?(\d{3,4}\s?(?:Ti|Super)?)|(?:radeon\s?)?\b(RX\s?\d{4}\w*)|\barc\s?([AB]\d{3})/i.exec(t);
  const gpu = g ? (g[1] ? `NVIDIA ${g[1].toUpperCase()} ${g[2].replace(/\s+/g, " ")}` : g[3] ? `AMD Radeon ${g[3].toUpperCase()}` : `Intel Arc ${g[4].toUpperCase()}`) : null;
  const os = /windows|win\s?1[01]|\bw1[01]\b/i.test(t) ? "Ar Windows" : /macos|macbook|imac|mac mini/i.test(t) ? "macOS (Apple)" : /chrome ?os|chromebook/i.test(t) ? "ChromeOS" : /no ?os|bez os|bez operētāj|freedos|\bdos\b|linux|ubuntu/i.test(t) ? "Bez Windows" : null;
  return { _lscr: inchOf(t, 10, 19), _lcpu: cpuFam(t), _lram: ram && ram <= 256 ? ram : null, _ldisk: disk && disk <= 16000 ? disk : null,
    _lgpu: gpu || (/rtx|gtx|radeon rx/i.test(t) ? "Atsevišķa videokarte" : null), _gpuk: gpu ? "Ar atsevišķu videokarti (spēlēm)" : null, _los: os, _res: resOf(t), _hz: numIn(/(\d{2,3})\s?Hz\b/gi, t, 60, 500) };
}
// rūteri: WiFi standarts, ātrums, veids
function routerInfo(t, d = {}) {
  const r = routerInfoT(t);
  return { ...r, _wifi: r._wifi || d.wifi || null, _rspeed: r._rspeed || d.speed || null, _bands: d.bands || (/tri-?band/i.test(t) ? 3 : /dual-?band/i.test(t) ? 2 : null),
    _lan: d.lan || null, _lanspd: d.lanspeed || (/gigabit|\bGbE\b|10\/100\/1000/i.test(t) ? "1 Gbit (Gigabit)" : /fast ethernet/i.test(t) ? "100 Mbit (lēns)" : null),
    _ant: d.ant || null, _mesh: r._rtype === "Mesh (visai mājai)" || d.mesh || /easymesh|aimesh|onemesh/i.test(t) ? "Jā" : null };
}
const LAN_ORDER = ["10 Gbit", "2,5 Gbit", "1 Gbit (Gigabit)", "100 Mbit (lēns)"];
function routerInfoT(t) {
  const wifi = /wi-?fi\s?7|\bBE\d{3,5}\b|802\.11\s?be/i.test(t) ? "WiFi 7" : /wi-?fi\s?6e|\bAXE\d{3,5}\b|6\s?GHz/i.test(t) ? "WiFi 6E"
    : /wi-?fi\s?6|\bAX\d{3,5}\b|802\.11\s?ax/i.test(t) ? "WiFi 6" : /wi-?fi\s?5|\bAC\d{3,4}\b|802\.11\s?ac/i.test(t) ? "WiFi 5" : /\bN\d{3}\b|802\.11\s?n|wi-?fi\s?4/i.test(t) ? "WiFi 4" : null;
  const sp = /\b(?:BE|AXE|AX|AC|N)(\d{3,5})\b/i.exec(t);
  const type = /\bmesh\b|\bdeco\b|orbi|zenwifi|velop|eero/i.test(t) ? "Mesh (visai mājai)" : /\b[45]g\b|\blte\b|sim/i.test(t) ? "Ar SIM karti (4G / 5G)" : "Parastais rūteris";
  return { _wifi: wifi, _rspeed: sp ? +sp[1] : null, _rtype: type };
}
// ārējie diski un USB zibatmiņas
function extInfo(t) {
  const tb = /(\d+(?:[.,]\d+)?)\s?TB/i.exec(t), gb = /\b(\d{1,4})\s?GB\b/i.exec(t);
  const cap = tb ? Math.round(+tb[1].replace(",", ".") * 1000) : gb ? +gb[1] : null;
  const ssd = /ssd|nvme|\bT[579]\b|extreme portable|\bX[69]\b|\bX10\b|\bP[35]\d0\b|\bSE ?\d|shield|portable ssd|firecuda gaming ssd/i.test(t);
  const conn = /thunderbolt/i.test(t) ? "Thunderbolt" : /usb-?c|type-?c|\bc\b ?(?:un|and|\/) ?a\b|dual/i.test(t) ? "USB-C" : /usb\s?3|usb\s?3\.\d|gen\s?\d/i.test(t) ? "USB 3" : /usb\s?2/i.test(t) ? "USB 2.0" : null;
  return { _cap: cap, _gbx: cap, _xtype: ssd ? "SSD (ātrs)" : /hdd|hard|cietais|passport|elements|expansion|one touch|canvio|basics|\b2[.,]5\b|\b3[.,]5\b/i.test(t) ? "HDD (parastais)" : null, _xconn: conn, _color: colorOf(t) };
}
const camRes = (t) => (/\b4k\b|2160p|uhd/i.test(t) ? "4K" : /\b2k\b|1440p|qhd/i.test(t) ? "2K (1440p)" : /1080p?|full ?hd|\bfhd\b|\bc9[23]\d\b|\bc920|brio 100|streamcam/i.test(t) ? "Full HD (1080p)" : /\b720p?\b|\bhd\b/i.test(t) ? "HD (720p)" : null);
const CAMRES = ["4K", "2K (1440p)", "Full HD (1080p)", "HD (720p)"];
// spēļu austiņas: savienojums, mikrofons, telpiskā skaņa, skaļruņi, svars, akumulators, platforma
function headsetInfo(t, d = {}) {
  const wl = /wireless|bezvadu|bezprzewod|lightspeed|hyperspeed|bluetooth|\b2[.,]4\s?G/i.test(t) || /Bluetooth|2,4 GHz/.test(d.aconn || "");
  const plat = /\bps5\b|playstation/i.test(t) ? "PlayStation" : /xbox/i.test(t) ? "Xbox" : /switch|nintendo/i.test(t) ? "Nintendo Switch" : null;
  return { _conn: wl ? "Bezvadu" : /wired|ar vadu|przewodow|3[.,]5\s?mm|\busb\b|jack/i.test(t) || d.aconn ? "Ar vadu" : null, _aconn: d.aconn || null,
    _mic: d.mic || (/mikrofon|microphone|\bmic\b/i.test(t) ? "Ir" : null), _sur: d.surround || (/7[.,]1/.test(t) ? "7.1 telpiskā skaņa" : null),
    _drv: d.driver || numIn(/(\d{2})\s?mm/gi, t, 20, 70), _hg: d.weight || null, _bh: d.battery || null, _hplat: plat, _rgb: /\brgb\b|argb|lightsync|chroma/i.test(t) ? "Ir" : null, _color: colorOf(t) };
}
function chairInfo(t, d = {}) {
  const mat = d.material || (/eco|eko|pu leather|mākslīg/i.test(t) ? "Ekoāda" : /fabric|audum/i.test(t) ? "Audums" : /mesh|siet/i.test(t) ? "Sietiņš (mesh)" : null);
  return { _load: d.load || numIn(/(\d{3})\s?kg/gi, t, 80, 250), _mat: mat, _ang: d.angle || null, _arm: d.arm || ((/\b([1-6])\s?D\b/.exec(t) || [])[1] ? `${/\b([1-6])\s?D\b/.exec(t)[1]}D` : null), _color: colorOf(t) };
}
function micInfo(t, d = {}) {
  const usb = /\busb\b|usb-?c/i.test(t) || /USB/.test(d.aconn || ""), xlr = /\bxlr\b/i.test(t) || /XLR/.test(d.aconn || "");
  const conn = usb && xlr ? "USB un XLR" : usb ? "USB" : xlr ? "XLR (studijas)" : /wireless|bezvadu|bluetooth|2[.,]4\s?g/i.test(t) ? "Bezvadu" : /3[.,]5\s?mm|jack|ligzd/i.test(t) ? "3,5 mm" : null;
  return { _conn: conn, _rgb: /\brgb\b|argb/i.test(t) ? "Ir" : null, _color: colorOf(t), _pat: d.pattern || (/cardioid|kardio/i.test(t) ? "Kardioīda (uztver no priekšas)" : null), _bits: d.bits || null };
}
const CABLE_RX = [["HDMI", /mini ?hdmi|micro ?hdmi|hdmi/i], ["DisplayPort", /mini ?dp|mini ?displayport|displayport|\bdp\b/i], ["Thunderbolt", /thunderbolt/i], ["USB-C", /usb-?c|type-?c/i], ["DVI", /\bdvi\b/i], ["VGA", /\bvga\b|d-?sub/i]];
function cableInfo(t) {
  const hits = CABLE_RX.map(([n, rx]) => [n, rx.exec(t)?.index]).filter(([, i]) => i != null).sort((a, b) => a[1] - b[1]).map(([n]) => n);
  const ends = [...new Set(hits)].slice(0, 2);
  const len = /(\d{1,2}(?:[.,]\d{1,2})?)\s?m\b(?!m)/i.exec(t), cm = /\b(\d{2,3})\s?cm\b/i.exec(t);
  const m = len ? +len[1].replace(",", ".") : cm ? +cm[1] / 100 : null;
  const v = /hdmi\s?2\.1|\b8k\b|48\s?gb/i.test(t) ? "HDMI 2.1 (8K / 4K 120 Hz)" : /hdmi\s?2\.0|\b4k\b.*60|18\s?gb/i.test(t) ? "HDMI 2.0 (4K 60 Hz)" : /dp\s?2\.[01]|displayport\s?2/i.test(t) ? "DisplayPort 2.x" : /dp\s?1\.4|displayport\s?1\.4/i.test(t) ? "DisplayPort 1.4" : null;
  return { _kkind: /adapter|adaptér|pāreja|pārveidotāj|converter|konvert/i.test(t) || (/\b(?:male|female)\b/i.test(t) && !m) ? "Adapteris" : "Kabelis",
    _kconn: ends.length === 2 ? `${ends[0]} → ${ends[1]}` : ends[0] || null, _klen: m && m > 0 && m <= 30 ? m : null, _kver: v };
}
const lenFmt = (v) => `${String(v).replace(".", ",")} m`;
// kategorijas, kur salīdzināšanai nav jēgas (parametri neko nepalīdz izvēlēties) – tikai filtri
const NO_OCMP = new Set(["konsolu-aksesuari", "kabeli-adapteri", "spelu-pultis", "skanas-kartes", "pelu-paliktni", "speles", "vr-brilles", "usb-zibatmina", "spelu-kresli", "diskdzini"]);
// katras jaunās kategorijas apraksts: info funkcija, lauki, kartiņas rinda, salīdzināšanas rindas
const EXTRA = {
  dzesetaji: { info: coolerInfo, fill: ["_ctype", "_rad", "_fsize", "_rgb", "_color", "_noise", "_nlbl", "_cfm", "_press", "_rpmx", "_pipes", "_cscore", "_tdp"],
    line: (o) => [o._ctype, o._rad ? `${o._rad} mm radiators` : "", o._fsize ? `${o._fsize} mm` : "", o._fpack, o._tdp ? `līdz ${o._tdp} W` : "", o._nlbl ? `${o._nlbl} (${fmt1(o._noise)} dB)` : "", o._rgb ? "RGB" : "", o._color],
    rows: [["Veids", (o) => o._ctype],
      ["Dzesēšanas spēja", (o) => (o._cscore ? `${CSCORE[o._cscore]} (${o._cscore} no 5)` : null), (o) => o._cscore, true],
      ["Skaļums (maks.)", (o) => (o._noise ? `${fmt1(o._noise)} dB(A) – ${o._nlbl.toLowerCase()}` : null), (o) => o._noise, false],
      ["Dzesēšanas jauda (TDP)", (o) => (o._tdp ? `līdz ${o._tdp} W` : null), (o) => o._tdp, true],
      ["Gaisa plūsma", (o) => (o._cfm ? `${fmt1(o._cfm)} CFM` : null), (o) => o._cfm, true],
      ["Statiskais spiediens", (o) => (o._press ? `${fmt1(o._press)} mmH₂O` : null), (o) => o._press, true],
      ["Apgriezieni (maks.)", (o) => (o._rpmx ? `${o._rpmx} apgr./min` : null), null],
      ["Siltuma caurules", (o) => o._pipes, (o) => o._pipes, true],
      ["Radiatora izmērs", (o) => (o._rad ? `${o._rad} mm` : null)], ["Ventilatora izmērs", (o) => (o._fsize ? `${o._fsize} mm` : null)], ["Komplektā", (o) => o._fpack], ["Apgaismojums (RGB)", (o) => (o._rgb ? "Jā" : null)], ["Krāsa", (o) => o._color]] },
  hdd: { info: hddInfo, fill: ["_cap", "_gbx", "_hform", "_huse", "_rpm", "_cache"],
    line: (o) => [o._cap ? capFmt(o._cap) : "", o._hform ? o._hform.split(" ")[0] : "", o._rpm ? `${o._rpm} apgr./min` : "", o._huse],
    rows: [["Apjoms", (o) => (o._cap ? capFmt(o._cap) : null)], ["Paredzēts", (o) => o._huse], ["Izmērs", (o) => o._hform], ["Apgriezieni", (o) => (o._rpm ? `${o._rpm} apgr./min` : null)], ["Kešatmiņa", (o) => (o._cache ? `${o._cache} MB` : null)], ["Savienojums", (o) => o._iface], ["Cena par 1 TB", (o) => (o._gbx ? eur((o.price / o._gbx) * 1000) : null)]] },
  "skanas-kartes": { info: soundInfo, fill: ["_stype", "_ch"],
    line: (o) => [o._stype, o._ch, o._usbc],
    rows: [["Pieslēgums", (o) => o._stype], ["Kanāli", (o) => o._ch], ["USB-C", (o) => (o._usbc ? "Jā" : null)]] },
  diskdzini: { info: odInfo, fill: ["_dtype", "_disc"],
    line: (o) => [o._dtype, o._disc, o._usbc],
    rows: [["Veids", (o) => o._dtype], ["Disku veids", (o) => o._disc], ["USB-C", (o) => (o._usbc ? "Jā" : null)]] },
  termopasta: { info: pasteInfo, fill: ["_ttype", "_grams", "_wmk"],
    line: (o) => [o._ttype, o._grams ? `${String(o._grams).replace(".", ",")} g` : "", o._wmk ? `${String(o._wmk).replace(".", ",")} W/mK` : ""],
    rows: [["Veids", (o) => o._ttype], ["Daudzums", (o) => (o._grams ? `${String(o._grams).replace(".", ",")} g` : null)], ["Siltumvadītspēja", (o) => (o._wmk ? `${String(o._wmk).replace(".", ",")} W/mK` : null)], ["Cena par 1 g", (o) => (o._grams ? eur(o.price / o._grams) : null)]] },
  "konsolu-aksesuari": { info: accInfo, fill: ["_atype", "_plat"],
    line: (o) => [o._atype, o._plat !== CON_PLAT[4] ? o._plat : "", o._color],
    rows: [["Veids", (o) => o._atype], ["Konsolei", (o) => (o._plat !== CON_PLAT[4] ? o._plat : null)], ["Krāsa", (o) => o._color]] },
  "spelu-peles": { info: mouseInfo, fill: ["_dpi", "_hz", "_mgram", "_conn"],
    line: (o) => [o._dpi ? `${o._dpi.toLocaleString("lv-LV")} DPI` : "", o._hz ? `${o._hz} Hz` : "", o._conn],
    rows: [["Jutība (DPI)", (o) => (o._dpi ? `līdz ${o._dpi.toLocaleString("lv-LV")} DPI` : null), (o) => o._dpi, true],
      ["Atjaunošanas biežums", (o) => (o._hz ? `${o._hz} Hz (${o._hz} reizes sekundē)` : null), (o) => o._hz, true],
      ["Svars", (o) => (o._mgram ? `${o._mgram} g` : null), (o) => o._mgram, false],
      ["Savienojums", (o) => o._conn], ["Apgaismojums (RGB)", (o) => o._rgb]] },
  "spelu-klaviaturas": { info: keyboardInfo, fill: ["_kmech", "_kswitch", "_ksize", "_conn"],
    line: (o) => [o._kmech, o._ksize, o._conn],
    rows: [["Tips", (o) => o._kmech], ["Slēdži", (o) => o._kswitch], ["Izmērs", (o) => o._ksize], ["Savienojums", (o) => o._conn], ["Apgaismojums (RGB)", (o) => o._rgb]] },
  "spelu-pultis": { info: (t) => ({ _plat: consoleInfo(t)._plat, _color: colorOf(t),
      _conn: /wireless|bezvadu|bezprzewod|bluetooth|\b2[.,]4\s?G|dualsense|dualshock|joy-?con|pro controller|xbox wireless/i.test(t) ? "Bezvadu" : /wired|ar vadu|przewodow|\busb\b|cable|kabel/i.test(t) ? "Ar vadu" : null,
      _batt: /akumul|battery|bateri|\bmAh\b|rechargeable|uzlādējam|dualsense|dualshock/i.test(t) ? "Ar iebūvētu akumulatoru" : null }), fill: ["_plat", "_conn"],
    line: (o) => [o._plat !== CON_PLAT[4] ? o._plat : "", o._color],
    rows: [["Konsolei", (o) => (o._plat !== CON_PLAT[4] ? o._plat : null)], ["Krāsa", (o) => o._color]] },
  konsoles: { info: consoleInfo, fill: ["_plat", "_cmodel", "_cap", "_gbx", "_cdisc"],
    line: (o) => [o._cmodel || o._plat, o._cap ? capFmt(o._cap) : "", o._cdisc],
    rows: [["Konsole", (o) => o._plat], ["Modelis", (o) => o._cmodel], ["Atmiņa (vieta spēlēm)", (o) => (o._cap ? capFmt(o._cap) : null)], ["Disku lasītājs", (o) => o._cdisc], ["Komplektā", (o) => o._bundle], ["Krāsa", (o) => o._color]] },
  monitori: { info: monitorInfo, fill: ["_inch", "_hz", "_res", "_panel", "_ms", "_curved"],
    line: (o) => [o._inch ? `${fmt1(o._inch)}"` : "", o._res, o._hz ? `${o._hz} Hz` : "", o._panel, o._curved],
    rows: [["Ekrāna izmērs", (o) => (o._inch ? `${fmt1(o._inch)} collas` : null)],
      ["Izšķirtspēja (asums)", (o) => o._res, (o) => resRank(o._res), true],
      ["Atjaunošanas biežums", (o) => (o._hz ? `${o._hz} Hz (${o._hz} kadri sekundē)` : null), (o) => o._hz, true],
      ["Matrica (panelis)", (o) => o._panel], ["Reakcijas laiks", (o) => (o._ms ? `${fmt1(o._ms)} ms` : null), (o) => o._ms, false],
      ["Izliekts ekrāns", (o) => o._curved], ["Krāsa", (o) => o._color]] },
  "portativie-datori": { info: pcInfo, fill: ["_lscr", "_lcpu", "_lcpum", "_lcpug", "_lyear", "_lram", "_ldisk", "_lgpu", "_gpuk", "_los", "_osx", "_res", "_hz", "_kg"],
    line: (o) => [o._cond === "Atjaunots (lietots)" ? "Atjaunots" : "", o._lscr ? `${fmt1(o._lscr)}"` : "", o._lcpum || o._lcpu, o._lram ? `${o._lram} GB RAM` : "", o._ldisk ? `${capFmt(o._ldisk)} disks` : "", o._lgpu, o._los],
    rows: [["Stāvoklis", (o) => o._cond],
      ["Procesors", (o) => o._lcpum || o._lcpu], ["Procesora paaudze", (o) => o._lcpug, (o) => o._lyear, true],
      ["Operatīvā atmiņa (RAM)", (o) => (o._lram ? `${o._lram} GB` : null), (o) => o._lram, true],
      ["Disks", (o) => (o._ldisk ? capFmt(o._ldisk) : null), (o) => o._ldisk, true], ["Videokarte", (o) => o._lgpu || "Iebūvētā (ne spēlēm)"],
      ["Ekrāna izmērs", (o) => (o._lscr ? `${fmt1(o._lscr)} collas` : null)], ["Ekrāna asums", (o) => o._res, (o) => resRank(o._res), true], ["Ekrāna biežums", (o) => (o._hz ? `${o._hz} Hz` : null), (o) => o._hz, true],
      ["Svars", (o) => (o._kg ? `${fmt1(o._kg)} kg` : null), (o) => o._kg, false], ["Operētājsistēma", (o) => o._osx || o._los], ["Garantija", (o) => (o._warr ? `${o._warr} mēn.` : null), (o) => o._warr, true]] },
  "spelu-datori": { info: pcInfo, fill: ["_lcpu", "_lcpum", "_lcpug", "_lyear", "_lram", "_ldisk", "_lgpu", "_los", "_osx"],
    line: (o) => [o._lcpum || o._lcpu, o._lgpu, o._lram ? `${o._lram} GB RAM` : "", o._ldisk ? `${capFmt(o._ldisk)} disks` : "", o._los],
    rows: [["Procesors", (o) => o._lcpum || o._lcpu], ["Procesora paaudze", (o) => o._lcpug, (o) => o._lyear, true], ["Videokarte", (o) => o._lgpu], ["Operatīvā atmiņa (RAM)", (o) => (o._lram ? `${o._lram} GB` : null), (o) => o._lram, true],
      ["Disks", (o) => (o._ldisk ? capFmt(o._ldisk) : null), (o) => o._ldisk, true], ["Operētājsistēma", (o) => o._los]] },
  ruteri: { info: routerInfo, fill: ["_wifi", "_rspeed", "_rtype", "_bands", "_lan", "_lanspd", "_ant", "_mesh"],
    line: (o) => [o._wifi, o._rtype !== "Parastais rūteris" ? o._rtype : "", o._rspeed ? `līdz ${o._rspeed} Mbit/s` : "", o._lanspd === LAN_ORDER[2] ? "Gigabit" : ""],
    rows: [["WiFi standarts (jo lielāks cipars, jo jaunāks)", (o) => (o._wifi ? `${o._wifi} ${{ "WiFi 7": "(jaunākais)", "WiFi 6E": "(ļoti jauns)", "WiFi 6": "(mūsdienīgs)", "WiFi 5": "(vecāks)", "WiFi 4": "(vecs, lēns)" }[o._wifi] || ""}` : null), (o) => (o._wifi ? +o._wifi.replace(/\D/g, "") + (/E$/.test(o._wifi) ? 0.5 : 0) : null), true],
      ["Bezvadu ātrums kopā", (o) => (o._rspeed ? `līdz ${o._rspeed.toLocaleString("lv-LV")} Mbit/s` : null), (o) => o._rspeed, true],
      ["Joslas", (o) => (o._bands ? { 1: "Viena (2,4 GHz)", 2: "Divas (2,4 un 5 GHz)", 3: "Trīs (2,4, 5 un 6 GHz)" }[o._bands] : null), (o) => o._bands, true],
      ["Vadu tīkla ātrums (LAN)", (o) => o._lanspd, (o) => (o._lanspd ? LAN_ORDER.length - LAN_ORDER.indexOf(o._lanspd) : null), true],
      ["LAN porti", (o) => o._lan, (o) => o._lan, true], ["Antenas", (o) => o._ant],
      ["Mesh (vairāki rūteri vienā tīklā)", (o) => o._mesh], ["Veids", (o) => o._rtype]] },
  "arejie-diski": { info: extInfo, fill: ["_cap", "_gbx", "_xtype", "_xconn"],
    line: (o) => [o._cap ? capFmt(o._cap) : "", o._xtype, o._xconn, o._color],
    rows: [["Apjoms", (o) => (o._cap ? capFmt(o._cap) : null), (o) => o._cap, true], ["Veids", (o) => o._xtype], ["Savienojums", (o) => o._xconn],
      ["Cena par 1 TB", (o) => (o._cap ? eur((o.price * 1000) / o._cap) : null), (o) => (o._cap ? o.price / o._cap : null), false], ["Krāsa", (o) => o._color]] },
  "usb-zibatmina": { info: extInfo, fill: ["_cap", "_gbx", "_xconn"],
    line: (o) => [o._cap ? capFmt(o._cap) : "", o._xconn],
    rows: [["Apjoms", (o) => (o._cap ? capFmt(o._cap) : null), (o) => o._cap, true], ["Savienojums", (o) => o._xconn],
      ["Cena par 1 GB", (o) => (o._cap ? eur(o.price / o._cap) : null), (o) => (o._cap ? o.price / o._cap : null), false], ["Krāsa", (o) => o._color]] },
  "web-kameras": { info: (t) => ({ _camres: camRes(t), _fps: numIn(/(\d{2,3})\s?(?:fps|kadr)/gi, t, 15, 120), _color: colorOf(t) }), fill: ["_camres", "_fps"],
    line: (o) => [o._camres, o._fps ? `${o._fps} kadri/s` : ""],
    rows: [["Izšķirtspēja", (o) => o._camres, (o) => (o._camres ? CAMRES.length - CAMRES.indexOf(o._camres) : null), true],
      ["Kadri sekundē", (o) => (o._fps ? `${o._fps}` : null), (o) => o._fps, true], ["Krāsa", (o) => o._color]] },
  mikrofoni: { info: micInfo, fill: ["_conn", "_pat", "_bits"],
    line: (o) => [o._conn, o._pat ? o._pat.split(" (")[0] : "", o._rgb ? "RGB" : ""],
    rows: [["Pieslēgums", (o) => o._conn], ["Virziens (ko uztver)", (o) => o._pat], ["Ieraksta kvalitāte", (o) => o._bits, (o) => (o._bits ? +((/(\d+)-bit/.exec(o._bits) || [])[1] || 0) * 1000 + +((/([\d,]+) kHz/.exec(o._bits) || [])[1] || "0").replace(",", ".") : null), true],
      ["Apgaismojums (RGB)", (o) => o._rgb], ["Krāsa", (o) => o._color]] },
  "spelu-austinas": { info: headsetInfo, fill: ["_aconn", "_mic", "_sur", "_drv", "_hg", "_bh", "_hplat"],
    line: (o) => [o._conn, o._sur ? "7.1" : "", o._mic ? "ar mikrofonu" : "", o._hplat],
    rows: [["Savienojums", (o) => (o._conn ? `${o._conn}${o._aconn ? ` (${o._aconn})` : ""}` : o._aconn)], ["Mikrofons", (o) => o._mic], ["Telpiskā skaņa", (o) => o._sur],
      ["Skaļruņu izmērs", (o) => (o._drv ? `${o._drv} mm` : null), (o) => o._drv, true], ["Svars", (o) => (o._hg ? `${o._hg} g` : null), (o) => o._hg, false],
      ["Akumulators (bezvadu)", (o) => (o._bh ? `līdz ${o._bh} h` : null), (o) => o._bh, true], ["Konsolei", (o) => o._hplat || "PC (dators)"], ["Apgaismojums (RGB)", (o) => o._rgb], ["Krāsa", (o) => o._color]] },
  "spelu-kresli": { info: chairInfo, fill: ["_load", "_mat", "_ang", "_arm"], line: (o) => [o._mat, o._load ? `līdz ${o._load} kg` : "", o._arm ? `${o._arm} roku balsti` : "", o._color], rows: [] },
  "kabeli-adapteri": { info: cableInfo, fill: ["_kconn", "_kver"],
    line: (o) => [o._kkind, o._kconn, o._klen ? lenFmt(o._klen) : "", o._kver],
    rows: [["Veids", (o) => o._kkind], ["Savienojums", (o) => o._kconn], ["Garums", (o) => (o._klen ? lenFmt(o._klen) : null)], ["Versija", (o) => o._kver]] },
};
// vienreiz katram piedāvājumam aprēķina mikroshēmu, atmiņas veidu un kopnes platumu (no nosaukuma vai modeļa specifikācijas)
const BRAND_RX = /\b(ASUS|MSI|Gigabyte|ASRock|Biostar|Sapphire|NZXT|Supermicro|Zotac|Palit|PNY|Inno3D|Gainward|XFX|PowerColor|Sparkle|Corsair|Kingston|Samsung|Crucial|Seasonic|be quiet|Lian Li|Fractal|Montech|Deepcool|Cooler Master|Thermaltake|Innovation IT|Origin Storage|Hynix|Mushkin|Arctic|Golden Tiger|Jonsplus|Savio|1stCool|Tecnoware|Aspower|Antec|Azza|Effitek|EuroCase|Dahua|ProXtend|Integral|Eagle Power|Intel|AMD)\b/i;
const BRAND_NAME = { hynix: "SK Hynix", "be quiet": "be quiet!", eurocase: "EuroCase", "1stcool": "1stCool", proxtend: "ProXtend" };
function annotate(cat, p) {
  if (p._ann || p.offers[0]?._ann) return;
  // ja veikals nav norādījis ražotāju, ņem no citiem tā paša modeļa piedāvājumiem vai no nosaukuma
  if (p.offers.some((o) => !o.brand)) {
    const known = p.offers.find((o) => o.brand)?.brand;
    const canon = (x) => BRAND_NAME[x.toLowerCase()] || [...new Set(state.data.categories[cat].flatMap((q) => q.offers.map((o) => o.brand)).filter(Boolean))].find((b) => b.toLowerCase() === x.toLowerCase()) || x.replace(/\b\w/g, (c) => c.toUpperCase());
    for (const o of p.offers) if (!o.brand) { const m = BRAND_RX.exec(o.title) || BRAND_RX.exec(p.name); o.brand = known || (m ? canon(m[1]) : null); }
  }
  const s = state.specs[p.key];
  const vend = /^GeForce|^Quadro/.test(p.name) ? "NVIDIA " : /^Radeon/.test(p.name) ? "AMD " : "";
  // īsts modeļa nosaukums (piem. "GeForce RTX 5060 Ti") – citādi (pilns veikala nosaukums) grupa PRO / serveri / citas
  const isModel = !/^(mpn|pro)-/.test(p.key) && /^(GeForce|Quadro|Radeon|Intel Arc)\b/.test(p.name) && !/\d\s?GB|\(|[™®]/.test(p.name);
  const chip = isModel ? vend + p.name : cat === "videokartes" ? chipGroup(p.name) : null;
  for (const o of p.offers) {
    o._chip = cat === "videokartes" ? chip : null;
    o._mem = memOf(o.title) || (s && s.mem && !s.mem.includes("/") ? s.mem : null);
    if (cat === "videokartes" && o._mem && !o._mem.startsWith("G")) o._mem = null;
    o._bus = cat === "videokartes" ? busOf(o.title) || (s && s.bus && (!o.vram || o.vram === s.vram) ? s.bus : null) : null;
    if (cat === "operativa-atmina") {
      const r = ramInfo(o.title);
      o._gb = r.gb; o._kit = r.kit; o._mhz = r.mhz; o._cl = r.cl; o._seg = r.seg;
      if (!o._mem && r.mem) o._mem = r.mem;
      o._lat = r.mhz && r.cl ? (r.cl * 2000) / r.mhz : null; // īstais latentums nanosekundēs
      if (o._lat && o._lat < 7.5) { o._lat = null; o._cl = null; } // nereāls CL (kļūda nosaukumā)
      o._use = ramUse(o);
    }
    if (cat === "ssd") {
      const d = ssdInfo(o.title);
      o._cap = d.cap; o._iface = d.iface; o._gen = d.gen; o._form = d.form; o._read = d.read; o._hs = d.hs ? "Ar radiatoru" : null; o._use = d.use; o._speed = d.speed; o._gbx = d.gb;
      o._write = d.write; o._iopsR = d.iopsR; o._iopsW = d.iopsW; o._tbw = d.tbw; o._nand = d.nand;
    }
    if (cat === "barosanas-bloki") {
      const b = psuInfo(`${o.title} | ${p.name}`, o.url);
      o._watt = b.watt; o._wband = b.band; o._cert = b.cert; o._modular = b.modular; o._seg = b.seg; o._form = b.form; o._atx3 = b.atx3;
    }
    if (cat === "korpusi") {
      const k = caseInfo(`${o.title} | ${p.name}`);
      o._seg = k.seg; o._size = k.size; o._glass = k.glass; o._rgb = k.rgb; o._color = k.color; o._psuinc = k.psu;
    }
    if (EXTRA[cat]) Object.assign(o, EXTRA[cat].info(`${o.title} | ${p.name}`, o.d || {}));
    if (cat === "matesplates") {
      const m = mbInfo(`${o.title} | ${p.name}`);
      o._mbchip = m.chip; o._sock = m.sock; o._seg = m.seg; o._form = m.form; o._mem = m.mem || o._mem; o._wifi = m.wifi; o._mbgen = m.gen;
    }
    if (cat === "procesori") {
      const a = cpuInfo(`${o.title} | ${p.key.startsWith("mpn-") ? "" : p.name}`);
      // procesora ražotājs ir Intel vai AMD (nevis Dell/HP/Lenovo, kas to pārdod savās detaļās)
      o._brand = a.fam ? (/Core|Pentium|Celeron|Xeon|Intel/.test(a.fam) ? "Intel" : "AMD") : /intel|xeon|core\s?i\d/i.test(o.title) ? "Intel" : /amd|ryzen|epyc/i.test(o.title) ? "AMD" : null;
      o._fam = a.fam; o._seg = a.seg; o._sock = a.sock || state.cpu[p.key]?.sock || null; o._cores = a.cores || state.cpu[p.key]?.cores || null; o._pack = a.pack;
    }
    o._ann = true;
  }
  // viena modeļa piedāvājumi ir viena prece: trūkstošos SSD parametrus ņem no citiem veikaliem (biežākā vērtība)
  const FILL = {
    ssd: ["_cap", "_gbx", "_iface", "_gen", "_form", "_read", "_use", "_speed", "_write", "_iopsR", "_iopsW", "_tbw", "_nand"],
    "operativa-atmina": ["_gb", "_kit", "_mhz", "_cl", "_mem", "_seg"],
    matesplates: ["_mbchip", "_sock", "_form", "_mem", "_wifi", "_mbgen"],
    "barosanas-bloki": ["_watt", "_wband", "_cert", "_modular", "_form", "_atx3"],
    korpusi: ["_size", "_glass", "_rgb", "_color"],
  }[cat] || EXTRA[cat]?.fill;
  if (FILL && p.offers.length > 1) {
    for (const k of FILL) {
      const cnt = new Map();
      for (const o of p.offers) if (o[k] != null) cnt.set(o[k], (cnt.get(o[k]) || 0) + 1);
      if (!cnt.size) continue;
      const top = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0][0];
      for (const o of p.offers) if (o[k] == null) o[k] = top;
    }
    // ātrums: īstais (no ražotāja datiem), ja kādā veikalā tas ir norādīts; citādi aptuveni pēc paaudzes
    if (cat === "ssd") for (const o of p.offers) if (o._read) o._speed = o._read;
    if (cat === "operativa-atmina") for (const o of p.offers) {
      o._lat = o._mhz && o._cl ? (o._cl * 2000) / o._mhz : null;
      if (o._lat && o._lat < 7.5) o._lat = null;
      o._use = ramUse(o);
    }
  }
  if (cat === "ssd") for (const o of p.offers) { o._uses = ssdUses(o); o._useTxt = o._uses.join(", ") || null; }
  p._ann = true;
}
const alpha = (a, b) => (a[0] === "Cits") - (b[0] === "Cits") || a[0].localeCompare(b[0], "lv", { sensitivity: "base" });
const port = (k) => (o) => (o.d && o.d[k] != null ? o.d[k] : null);
const portFmt = (v) => (+v ? String(v) : "Nav");
const FACETS = [
  { id: "brand", label: "Ražotājs", val: (o) => (o._brand !== undefined ? o._brand : o.brand || "Cits"), fmt: (v) => v, sort: alpha },
  { id: "atype", label: "Veids", val: (o) => o._atype, fmt: (v) => v, sort: bySort(ACC_TYPES) },
  { id: "plat", label: "Konsole", val: (o) => o._plat, fmt: (v) => v, sort: bySort(CON_PLAT) },
  { id: "cmodel", label: "Modelis", val: (o) => o._cmodel, fmt: (v) => v, sort: bySort(CON_MODELS) },
  { id: "cdisc", label: "Disku lasītājs", val: (o) => o._cdisc, fmt: (v) => v, sort: alpha },
  { id: "bundle", label: "Komplektā", val: (o) => o._bundle, fmt: (v) => v, always: true },
  { id: "kmech", label: "Klaviatūras tips", val: (o) => o._kmech, fmt: (v) => v, sort: bySort(KB_TYPES) },
  { id: "ksize", label: "Izmērs", val: (o) => o._ksize, fmt: (v) => v, sort: bySort(["Pilna izmēra", "96% (kompakta)", "TKL (bez ciparu bloka)", "75%", "65%", "60% (mazā)"]) },
  { id: "mic", label: "Mikrofons", val: (o) => o._mic, fmt: () => "Ar mikrofonu", always: true },
  { id: "sur", label: "Telpiskā skaņa", val: (o) => o._sur, fmt: (v) => v, always: true },
  { id: "hplat", label: "Konsolei", val: (o) => o._hplat, fmt: (v) => v, sort: alpha },
  { id: "pat", label: "Mikrofona virziens", val: (o) => o._pat, fmt: (v) => v, sort: alpha },
  { id: "mat", label: "Materiāls", val: (o) => o._mat, fmt: (v) => v, sort: alpha },
  { id: "load", label: "Maksimālā slodze", val: (o) => o._load, fmt: (v) => `līdz ${v} kg`, num: true },
  { id: "arm", label: "Roku balsti", val: (o) => o._arm, fmt: (v) => v, sort: alpha },
  { id: "batt", label: "Akumulators", val: (o) => o._batt, fmt: (v) => v, always: true },
  { id: "conn", label: "Savienojums", val: (o) => o._conn, fmt: (v) => v, sort: alpha },
  { id: "hz", label: "Atjaunošanas biežums", val: (o) => o._hz, fmt: (v) => `${v} Hz`, num: true },
  { id: "inch", label: "Ekrāna izmērs", val: (o) => o._inch || o._lscr, fmt: (v) => `${fmt1(v)} collas`, num: true },
  { id: "res", label: "Izšķirtspēja (asums)", val: (o) => o._res || o._camres, fmt: (v) => v, sort: bySort([...RES_ORDER, ...CAMRES]) },
  { id: "panel", label: "Matrica (panelis)", val: (o) => o._panel, fmt: (v) => v, sort: bySort(PANELS) },
  { id: "curved", label: "Ekrāna forma", val: (o) => o._curved, fmt: (v) => v, always: true },
  { id: "cond", label: "Stāvoklis", val: (o) => o._cond, fmt: (v) => v, sort: bySort(["Jauns", "Atjaunots (lietots)"]) },
  { id: "lcpu", label: "Procesors", val: (o) => o._lcpu, fmt: (v) => v, sort: alpha },
  { id: "lyear", label: "Procesora izlaides gads", val: (o) => o._lyear, fmt: (v) => `${v}. gads`, num: true },
  { id: "lram", label: "Operatīvā atmiņa (RAM)", val: (o) => o._lram, fmt: (v) => `${v} GB`, num: true },
  { id: "ldisk", label: "Diska apjoms", val: (o) => o._ldisk, fmt: capFmt, num: true },
  { id: "gpuk", label: "Videokarte", val: (o) => o._gpuk, fmt: (v) => v, always: true },
  { id: "lgpu", label: "Videokartes modelis", val: (o) => o._lgpu, fmt: (v) => v, sort: (a, b) => b[0].localeCompare(a[0], "lv", { numeric: true }), search: true },
  { id: "los", label: "Operētājsistēma", val: (o) => o._los, fmt: (v) => v, sort: bySort(["Ar Windows", "macOS (Apple)", "ChromeOS", "Bez Windows"]) },
  { id: "lanspd", label: "Vadu tīkla ātrums", val: (o) => o._lanspd, fmt: (v) => v, sort: bySort(LAN_ORDER) },
  { id: "mesh", label: "Mesh atbalsts", val: (o) => o._mesh, fmt: () => "Ar mesh atbalstu", always: true },
  { id: "rtype", label: "Rūtera veids", val: (o) => o._rtype, fmt: (v) => v, sort: alpha },
  { id: "xtype", label: "Diska veids", val: (o) => o._xtype, fmt: (v) => v, sort: alpha },
  { id: "xconn", label: "Savienojums", val: (o) => o._xconn, fmt: (v) => v, sort: bySort(["Thunderbolt", "USB-C", "USB 3", "USB 2.0"]) },
  { id: "kkind", label: "Veids", val: (o) => o._kkind, fmt: (v) => v, sort: alpha },
  { id: "kconn", label: "Savienojums", val: (o) => o._kconn, fmt: (v) => v, sort: alpha },
  { id: "kver", label: "Versija", val: (o) => o._kver, fmt: (v) => v, sort: alpha },
  { id: "klen", label: "Garums", val: (o) => o._klen, fmt: lenFmt, num: true, asc: true },
  { id: "ctype", label: "Veids", val: (o) => o._ctype, fmt: (v) => v, sort: bySort(COOL_TYPES) },
  { id: "rad", label: "Radiatora izmērs", val: (o) => o._rad, fmt: (v) => `${v} mm`, num: true },
  { id: "fsize", label: "Ventilatora izmērs", val: (o) => o._fsize, fmt: (v) => `${v} mm`, num: true },
  { id: "cscore", label: "Dzesēšanas spēja", val: (o) => o._cscore, fmt: (v) => `${CSCORE[v]} (${v} no 5)`, num: true },
  { id: "nlbl", label: "Skaļums", val: (o) => o._nlbl, fmt: (v) => ({ "Ļoti kluss": "Ļoti kluss (līdz 20 dB)", Kluss: "Kluss (20–25 dB)", "Vidēji skaļš": "Vidēji skaļš (25–32 dB)", Skaļš: "Skaļš (virs 32 dB)" }[v] || v), sort: bySort(NOISE_LV.map(([, l]) => l)) },
  { id: "huse", label: "Kam paredzēts", val: (o) => o._huse, fmt: (v) => v, sort: bySort(HDD_USES) },
  { id: "hform", label: "Izmērs", val: (o) => o._hform, fmt: (v) => v, sort: alpha },
  { id: "rpm", label: "Apgriezieni", val: (o) => o._rpm, fmt: (v) => `${v} apgr./min`, num: true },
  { id: "stype", label: "Pieslēgums", val: (o) => o._stype, fmt: (v) => v, sort: alpha },
  { id: "ch", label: "Kanāli", val: (o) => o._ch, fmt: (v) => v, sort: bySort(["7.1 (telpiskā skaņa)", "5.1", "Stereo (2.0)"]) },
  { id: "dtype", label: "Veids", val: (o) => o._dtype, fmt: (v) => v, sort: alpha },
  { id: "disc", label: "Disku veids", val: (o) => o._disc, fmt: (v) => v, sort: bySort(["Blu-ray (arī DVD un CD)", "DVD un CD", "Tikai CD"]) },
  { id: "usbc", label: "USB-C", val: (o) => o._usbc, fmt: (v) => v, always: true },
  { id: "ttype", label: "Veids", val: (o) => o._ttype, fmt: (v) => v, sort: bySort(PASTE_TYPES) },
  { id: "grams", label: "Daudzums", val: (o) => o._grams, fmt: (v) => `${String(v).replace(".", ",")} g`, num: true, asc: true },
  { id: "seg", label: "Paredzēts", val: (o) => o._seg, fmt: (v) => v, sort: bySort([...SEG_ORDER, ...MB_SEG.slice(3)]) },
  { id: "use", label: "Lietojums", val: (o) => o._uses || o._use, fmt: (v) => v, sort: bySort([...SSD_USES, ...RAM_USES]) },
  { id: "cap", label: "Apjoms", val: (o) => o._cap, fmt: capFmt, num: true },
  { id: "iface", label: "Savienojums", val: (o) => o._iface, fmt: (v) => v, sort: bySort(["NVMe (PCIe)", "SATA", "SAS"]) },
  { id: "gen", label: "PCIe paaudze", val: (o) => o._gen, fmt: (v) => `PCIe ${v}.0 (Gen${v})`, num: true },
  { id: "form", label: "Forma (izmērs)", val: (o) => o._form, fmt: (v) => v, sort: (a, b) => ((MB_FORMS.indexOf(a[0]) + 1 || 99) - (MB_FORMS.indexOf(b[0]) + 1 || 99)) || alpha(a, b) },
  { id: "mbchip", label: "Mikroshēmojums (chipset)", val: (o) => o._mbchip, fmt: (v) => v, sort: (a, b) => (+(b[0].match(/\d+/) || [0])[0] - +(a[0].match(/\d+/) || [0])[0]) || alpha(a, b), search: true },
  { id: "hs", label: "Dzesēšana", val: (o) => o._hs, fmt: () => "Ar radiatoru (heatsink)", always: true },
  { id: "gb", label: "Kopējais apjoms", val: (o) => o._gb, fmt: (v) => `${v} GB`, num: true },
  { id: "kit", label: "Moduļu skaits", val: (o) => o._kit, fmt: (v) => (+v === 1 ? "1 modulis" : `${v} moduļi (komplekts)`), num: true, asc: true },
  { id: "mhz", label: "Frekvence", val: (o) => o._mhz, fmt: (v) => `${v} MHz`, num: true },
  { id: "cl", label: "Latentums (CL)", val: (o) => o._cl, fmt: (v) => `CL${v}`, num: true, asc: true },
  { id: "fam", label: "Sērija", val: (o) => o._fam, fmt: (v) => v, sort: bySort(FAM_ORDER) },
  { id: "sock", label: "Ligzda (socket)", val: (o) => o._sock, fmt: (v) => { const m = sockMaker(v); return m ? `${v} (${m})` : v; },
    sort: (a, b) => (sockMaker(a[0]) || "z").localeCompare(sockMaker(b[0]) || "z") || ((SOCK_ORDER.indexOf(a[0]) + 1 || 99) - (SOCK_ORDER.indexOf(b[0]) + 1 || 99)) || alpha(a, b) },
  { id: "cores", label: "Kodolu skaits", val: (o) => o._cores, fmt: (v) => `${v} kodoli`, num: true },
  { id: "pack", label: "Iepakojums", val: (o) => o._pack, fmt: (v) => v, sort: bySort(["Ar kasti", "Bez kastes"]) },
  { id: "chip", label: "Mikroshēmu tips", val: (o) => o._chip, fmt: (v) => v, sort: chipSort, search: true },
  { id: "vram", label: "Atmiņas apjoms", val: (o) => o.vram || null, fmt: (v) => `${v} GB`, num: true },
  { id: "mem", label: "Atmiņas veids", val: (o) => o._mem, fmt: (v) => v, sort: (a, b) => b[0].localeCompare(a[0], "lv", { numeric: true }) },
  { id: "wband", label: "Jauda", val: (o) => o._wband, fmt: (v) => v, sort: bySort([...PSU_WB].reverse()) },
  { id: "cert", label: "Efektivitāte (80 PLUS)", val: (o) => o._cert, fmt: (v) => v, sort: bySort(PSU_CERTS) },
  { id: "modular", label: "Kabeļi (modularitāte)", val: (o) => o._modular, fmt: (v) => v, sort: bySort(["Pilnībā modulārs", "Daļēji modulārs", "Nemodulārs"]) },
  { id: "atx3", label: "Jaunajām videokartēm", val: (o) => o._atx3, fmt: (v) => v, always: true },
  { id: "size", label: "Izmērs", val: (o) => o._size, fmt: (v) => v, sort: bySort(CASE_SIZES) },
  { id: "color", label: "Krāsa", val: (o) => o._color, fmt: (v) => v, sort: alpha },
  { id: "glass", label: "Stikla sāns", val: (o) => o._glass, fmt: (v) => v, always: true },
  { id: "rgb", label: "Apgaismojums", val: (o) => o._rgb, fmt: (v) => v, always: true },
  { id: "psuinc", label: "Komplektā", val: (o) => o._psuinc, fmt: (v) => v, always: true },
  { id: "wifi", label: "WiFi", val: (o) => o._wifi, fmt: (v) => v, sort: bySort(["WiFi 7", "WiFi 6E", "WiFi 6", "WiFi 5", "WiFi 4", "Ar WiFi", "Bez WiFi"]) },
  { id: "bus", label: "Biti", val: (o) => o._bus, fmt: (v) => `${v} Bit`, num: true },
  { id: "hdmi", label: "HDMI", val: port("hdmi"), fmt: portFmt, num: true },
  { id: "dp", label: "DisplayPort", val: port("dp"), fmt: portFmt, num: true },
  { id: "dvi", label: "DVI", val: port("dvi"), fmt: portFmt, num: true },
  { id: "vga", label: "VGA (D-Sub)", val: port("vga"), fmt: portFmt, num: true },
  { id: "shop", label: "Veikals", val: (o) => o.shop, fmt: (v) => shopName(v), sort: alpha },
];
const getFilters = (cat) => { try { const f = JSON.parse(sessionStorage.getItem(`flt-${cat}`)) || {}; if (f.seg) f.seg = f.seg.map((v) => (v === "Galddatoram" ? "Stacionāram datoram" : v)); if (f.use) f.use = f.use.map((v) => (v === "Spēlēm (ātrs)" ? "Spēlēm" : v)); if (f.pack) f.pack = f.pack.map((v) => (v.startsWith("BOX") ? "Ar kasti" : v.startsWith("Tray") ? "Bez kastes" : v)); return f; } catch { return {}; } };
const setFilters = (cat, f) => sessionStorage.setItem(`flt-${cat}`, JSON.stringify(f));
const priceOk = (o, f) => !f.price || (o.price >= f.price[0] && o.price <= f.price[1]);
const offerPasses = (o, f, skip) => (skip === "price" || priceOk(o, f)) &&
  // zīmolu datoru rezerves mātesplates rāda tikai, ja tās izvēlas filtrā "Paredzēts"
  (skip === "seg" || o._seg !== MB_SEG[3] || (f.seg || []).includes(MB_SEG[3])) &&
  FACETS.every((fc) => fc.id === skip || !(f[fc.id] || []).length || facetHas(fc.val(o), f[fc.id]));
// fasetes vērtība var būt arī saraksts (piem. SSD derīgs gan spēlēm, gan mājām)
const facetVals = (v) => (v == null ? [] : Array.isArray(v) ? v.map(String) : [String(v)]);
const facetHas = (v, sel) => facetVals(v).some((x) => sel.includes(x));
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
// filtru sadaļas pēc lapas ielādes visas aizvērtas; atvērtās atceras tikai līdz pārlādei (vai ja tajā ir izvēlēts filtrs)
const FOPEN = new Set(["price"]); // cena atvērta vienmēr

// filtru josla: offers = visi piedāvājumi, no kuriem skaita; skip = filtri, ko šeit nerāda
function filterSidebar(offers, f, skip = []) {
  const prices = offers.map((o) => o.price);
  const pMin = Math.floor(Math.min(...prices)), pMax = Math.ceil(Math.max(...prices));
  const toPos = (v) => Math.round((1000 * Math.log(v / pMin)) / Math.log(pMax / pMin || 2));
  const [lo, hi] = f.price || [pMin, pMax];
  const groups = FACETS.filter((fc) => !skip.includes(fc.id)).map((fc) => {
    const counts = new Map();
    for (const o of offers) {
      const vs = facetVals(fc.val(o));
      if (!vs.length || !offerPasses(o, f, fc.id)) continue;
      for (const v of vs) counts.set(v, (counts.get(v) || 0) + 1);
    }
    for (const v of f[fc.id] || []) if (!counts.has(v)) counts.set(v, 0); // izvēlētais paliek redzams
    // labākie/jaunākie augšā: skaitļiem lielākais pirmais (izņemot CL un moduļu skaitu, kur mazāks ir labāks/vienkāršāks)
    const vals = [...counts.entries()].sort(fc.num ? (fc.asc ? (a, b) => a[0] - b[0] : (a, b) => b[0] - a[0]) : fc.sort || ((a, b) => b[1] - a[1]));
    return { fc, vals };
  }).filter((g) => g.vals.length > (g.fc.always ? 0 : 1) || (f[g.fc.id] || []).length);
  const isOn = (id) => FOPEN.has(id) || (id === "price" ? !!f.price : (f[id] || []).length > 0);
  const sect = (id, label, body) => `<details class="fgroup" data-g="${id}" ${isOn(id) ? "open" : ""}><summary>${label}</summary>${body}</details>`;
  const opt = (fc, sel) => ([v, n]) => `<label class="fopt ${n ? "" : "zero"}"><input type="checkbox" data-facet="${fc.id}" value="${esc(v)}" ${sel.includes(v) ? "checked" : ""}>
        <span class="fname">${esc(fc.fmt(v))} <span class="fcount">(${n})</span></span></label>`;
  const POP_BRANDS = new Set(["Samsung", "Western Digital", "Kingston", "Crucial", "Lexar", "SanDisk", "ADATA", "Kioxia", "Corsair", "Seagate", "Goodram", "Patriot", "G.Skill", "TeamGroup",
    "ASUS", "MSI", "Gigabyte", "ASRock", "Palit", "Zotac", "Sapphire", "PowerColor", "XFX", "Inno3D", "Gainward", "PNY", "Intel", "AMD",
    "Seasonic", "be quiet!", "DeepCool", "Cooler Master", "Thermaltake", "FSP", "Chieftec", "NZXT", "Lian Li", "Fractal Design", "Phanteks", "Montech", "HYTE", "Jonsbo"]);
  // ražotāji: populārākie (visvairāk preču) redzami uzreiz, pārējie sakļauti zem "Citi ražotāji"
  const optsHtml = (fc, vals, sel) => {
    if (fc.id === "chip" && vals.length > 10) {
      // mikroshēmas sagrupētas pa ražotājiem; grupa atveras ar klikšķi (vai pati, ja tajā kas izvēlēts)
      const groups = [["NVIDIA", /^NVIDIA /], ["AMD", /^AMD /], ["Intel", /^Intel /]];
      const used = new Set();
      const html = groups.map(([g, rx]) => {
        const items = vals.filter(([v]) => rx.test(v)); items.forEach(([v]) => used.add(v));
        if (!items.length) return "";
        const n = items.reduce((a, [, c]) => a + c, 0), open = items.some(([v]) => sel.includes(v));
        const o2 = (x) => opt({ ...fc, fmt: (v) => v.replace(rx, "").replace(/^GeForce /, "") }, sel)(x);
        return `<details class="fmore fvend" data-g="chip:${g}" ${open || FOPEN.has(`chip:${g}`) ? "open" : ""}><summary>${g} <span class="fcount">(${n})</span></summary>${items.map(o2).join("")}</details>`;
      }).join("");
      return html + vals.filter(([v]) => !used.has(v)).map(opt(fc, sel)).join("");
    }
    if (fc.id !== "brand" || vals.length <= 10) return vals.map(opt(fc, sel)).join("");
    const top = new Set(vals.filter(([v]) => POP_BRANDS.has(v)).map(([v]) => v));
    const main = vals.filter(([v]) => top.has(v)), rest = vals.filter(([v]) => !top.has(v)).sort((a, b) => (a[0] === "Cits") - (b[0] === "Cits"));
    const open = rest.some(([v]) => sel.includes(v));
    return `<div class="fpop">Populārākie</div>${main.map(opt(fc, sel)).join("")}
      <details class="fmore" data-g="brand:more" ${open || FOPEN.has("brand:more") ? "open" : ""}><summary>Citi ražotāji (${rest.length})</summary>${rest.map(opt(fc, sel)).join("")}</details>`;
  };
  const groupHtml = ({ fc, vals }) => {
    const sel = f[fc.id] || [];
    return sect(fc.id, fc.label, `${fc.search && vals.length > 8 ? `<input type="search" class="fsearch" placeholder="Meklēt" data-fs="${fc.id}">` : ""}
      <div class="fopts" data-fo="${fc.id}">${optsHtml(fc, vals, sel)}</div>`);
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
  if (window.matchMedia("(max-width: 860px)").matches && !filtersActive(f) && document.getElementById("fdetails")) document.getElementById("fdetails").open = false;
  $app.querySelectorAll("[data-facet]").forEach((cb) => (cb.onchange = () => {
    const cur = new Set(f[cb.dataset.facet] || []);
    cb.checked ? cur.add(cb.value) : cur.delete(cb.value);
    f[cb.dataset.facet] = [...cur]; setFilters(cat, f); rerender();
  }));
  $app.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => {
    if (b.dataset.rm === "price") delete f.price; else f[b.dataset.rm] = (f[b.dataset.rm] || []).filter((x) => x !== b.dataset.v);
    setFilters(cat, f); rerender();
  }));
  $app.querySelectorAll("details[data-g]").forEach((d) => d.addEventListener("toggle", (e) => {
    e.stopPropagation(); d.open ? FOPEN.add(d.dataset.g) : FOPEN.delete(d.dataset.g);
  }));
  $app.querySelectorAll("[data-fs]").forEach((inp) => (inp.oninput = () => {
    const t = inp.value.toLowerCase().trim();
    $app.querySelectorAll(`[data-fo="${inp.dataset.fs}"] .fopt`).forEach((l) => { l.hidden = t && !l.textContent.toLowerCase().includes(t); });
    $app.querySelectorAll(`[data-fo="${inp.dataset.fs}"] .fmore`).forEach((d) => { if (t) d.open = true; });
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

const gpuVram = (p) => {
  const s = state.specs[p.key] || {};
  const tgb = +((/(\d{1,3})\s*GB?\b/i.exec(p.name) || [])[1] || 0);
  return Math.max(0, ...(p.vrams || []), s.vram || 0, tgb <= 192 ? tgb : 0);
};

function viewCategory(cat, sort) {
  nav(cat);
  const meta = CATEGORIES.find((c) => c.id === cat);
  const all = (state.data.categories[cat] || []).map((p) => ({ cat, ...p }));
  if (!all.length) { $app.innerHTML = `<h1>${esc(meta?.name || cat)}</h1><p class="empty">Šī kategorija tiks pievienota drīzumā.</p>`; return; }
  all.forEach((p) => annotate(cat, p));
  const f = getFilters(cat);
  // konsolēm pēc noklusējuma vispirms populārās (PS5, Xbox Series, Switch), retro un nezināmās beigās
  sort = sort || (cat === "konsoles" ? "con-pop" : sessionStorage.getItem("sort") || "price");
  const perfOf = (p) => state.specs[p.key]?.perf || 0;
  const sorters = {
    price: (a, b) => a.min_price - b.min_price,
    "price-desc": (a, b) => b.min_price - a.min_price,
    perf: (a, b) => perfOf(b) - perfOf(a),
    value: (a, b) => (perfOf(b) / b.min_price || 0) - (perfOf(a) / a.min_price || 0),
    name: (a, b) => a.name.localeCompare(b.name),
  };
  sorters.vram = (a, b) => gpuVram(b) - gpuVram(a) || a.min_price - b.min_price;
  let ps = all.map((p) => applyFilters(p, f)).filter(Boolean);
  const cpuOf = (p) => state.cpu[p.key] || {};
  Object.assign(sorters, {
    "cpu-game": (a, b) => (cpuOf(b).game || 0) - (cpuOf(a).game || 0) || a.min_price - b.min_price,
    "cpu-multi": (a, b) => (cpuOf(b).multi || 0) - (cpuOf(a).multi || 0) || a.min_price - b.min_price,
    "cpu-value": (a, b) => (cpuOf(b).game / b.min_price || 0) - (cpuOf(a).game / a.min_price || 0),
  });
  const ramOf = (p) => {
    const os = p.offers;
    const lats = os.map((o) => o._lat).filter(Boolean), gbs = os.map((o) => o._gb).filter(Boolean), mhz = os.map((o) => o._mhz).filter(Boolean);
    const gen = Math.max(0, ...os.map((o) => +((o._mem || "").replace(/\D/g, "")) || 0));
    return { lat: lats.length ? Math.min(...lats) : 99, gb: gbs.length ? Math.max(...gbs) : 0, mhz: mhz.length ? Math.max(...mhz) : 0, gen };
  };
  Object.assign(sorters, {
    "ram-fast": (a, b) => { const x = ramOf(a), y = ramOf(b); return y.gen - x.gen || x.lat - y.lat || y.mhz - x.mhz || a.min_price - b.min_price; },
    "ram-gb": (a, b) => ramOf(b).gb - ramOf(a).gb || a.min_price - b.min_price,
    "ram-pergb": (a, b) => (a.min_price / (ramOf(a).gb || 1e-6)) - (b.min_price / (ramOf(b).gb || 1e-6)),
  });
  const ssdOf = (p) => {
    const sp = p.offers.map((o) => o._speed).filter(Boolean), gb = p.offers.map((o) => o._gbx).filter(Boolean);
    return { speed: sp.length ? Math.max(...sp) : 0, gb: gb.length ? Math.max(...gb) : 0 };
  };
  Object.assign(sorters, {
    "ssd-fast": (a, b) => ssdOf(b).speed - ssdOf(a).speed || a.min_price - b.min_price,
    "ssd-gb": (a, b) => ssdOf(b).gb - ssdOf(a).gb || a.min_price - b.min_price,
    "ssd-pertb": (a, b) => a.min_price / (ssdOf(a).gb || 1e-6) - b.min_price / (ssdOf(b).gb || 1e-6),
  });
  const mbOf = (p) => Math.max(0, ...p.offers.map((o) => o._mbgen || 0));
  Object.assign(sorters, {
    "mb-new": (a, b) => mbOf(b) - mbOf(a) || a.min_price - b.min_price,
    "mb-wifi": (a, b) => (b.offers.some((o) => /^WiFi/.test(o._wifi || "")) - a.offers.some((o) => /^WiFi/.test(o._wifi || ""))) || a.min_price - b.min_price,
  });
  const psuOf = (p) => Math.max(0, ...p.offers.map((o) => o._watt || 0));
  const certRank = (p) => Math.min(...p.offers.map((o) => (o._cert ? PSU_CERTS.indexOf(o._cert) : 99)));
  Object.assign(sorters, {
    "psu-w": (a, b) => psuOf(b) - psuOf(a) || a.min_price - b.min_price,
    "psu-cert": (a, b) => certRank(a) - certRank(b) || a.min_price - b.min_price,
    "psu-perw": (a, b) => a.min_price / (psuOf(a) || 1e-6) - b.min_price / (psuOf(b) || 1e-6),
  });
  const hddOf = (p) => Math.max(0, ...p.offers.map((o) => o._gbx || 0)), gOf = (p) => Math.max(0, ...p.offers.map((o) => o._grams || 0));
  Object.assign(sorters, {
    "hdd-gb": (a, b) => hddOf(b) - hddOf(a) || a.min_price - b.min_price,
    "hdd-pertb": (a, b) => a.min_price / (hddOf(a) || 1e-6) - b.min_price / (hddOf(b) || 1e-6),
    "tp-perg": (a, b) => a.min_price / (gOf(a) || 1e-6) - b.min_price / (gOf(b) || 1e-6),
  });
  const POP_CON = ["PS5 Slim", "PS5 Pro", "PS5", "Xbox Series X", "Xbox Series S", "Switch 2", "Switch OLED", "Switch", "Switch Lite", "Steam Deck", "ROG Ally", "Legion Go", "MSI Claw", "PlayStation Portal", "PS4"];
  const conRank = (p) => Math.min(...p.offers.map((o) => { const i = POP_CON.indexOf(o._cmodel); return i < 0 ? 99 : i; }));
  sorters["con-pop"] = (a, b) => conRank(a) - conRank(b) || a.min_price - b.min_price;
  const pre = { hdd: "hdd-", termopasta: "tp-", procesori: "cpu-", "barosanas-bloki": "psu-", "operativa-atmina": "ram-", ssd: "ssd-", matesplates: "mb-", konsoles: "con-" }[cat];
  const sortOk = ["price", "price-desc", "name"].includes(sort) || (cat === "videokartes" ? !/^(cpu|ram|ssd|mb|psu|hdd|tp)-/.test(sort) : !!pre && sort.startsWith(pre));
  if (!sortOk) sort = "price";
  ps.sort(sorters[sort] || sorters.price);
  const nOffers = ps.reduce((n, p) => n + p.offers.length, 0);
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
            ${cat === "konsoles" ? '<option value="con-pop">Populārākās vispirms</option>' : ""}
            <option value="price">Lētākās vispirms</option>
            <option value="price-desc">Dārgākās vispirms</option>
            ${cat === "videokartes" ? '<option value="perf">Jaudīgākās vispirms</option><option value="value">Labākā cena/veiktspēja</option>' : ""}
            ${cat === "videokartes" ? '<option value="vram">Vairāk atmiņas vispirms</option>' : ""}
            ${cat === "procesori" ? '<option value="cpu-game">Jaudīgākie spēlēm</option><option value="cpu-multi">Jaudīgākie darbam (daudz kodolu)</option><option value="cpu-value">Labākā cena/veiktspēja spēlēm</option>' : ""}
            ${cat === "operativa-atmina" ? '<option value="ram-fast">Ātrākās vispirms (spēlēm)</option><option value="ram-gb">Lielākais apjoms vispirms</option><option value="ram-pergb">Lētākā cena par 1 GB</option>' : ""}
            ${cat === "ssd" ? '<option value="ssd-fast">Ātrākie vispirms</option><option value="ssd-gb">Lielākais apjoms vispirms</option><option value="ssd-pertb">Lētākā cena par 1 TB</option>' : ""}
            ${cat === "barosanas-bloki" ? '<option value="psu-w">Jaudīgākie vispirms</option><option value="psu-cert">Efektīvākie (80 PLUS) vispirms</option><option value="psu-perw">Lētākā cena par 100 W</option>' : ""}
            ${cat === "matesplates" ? '<option value="mb-new">Jaunākā platforma vispirms</option><option value="mb-wifi">Ar WiFi vispirms</option>' : ""}
            ${cat === "hdd" ? '<option value="hdd-gb">Lielākais apjoms vispirms</option><option value="hdd-pertb">Lētākā cena par 1 TB</option>' : ""}
            ${cat === "termopasta" ? '<option value="tp-perg">Lētākā cena par 1 g</option>' : ""}
            <option value="name">Pēc nosaukuma</option>
          </select></div>
        ${filterChips(f)}
        ${ps.length ? `<div class="grid">${ps.map(productCard).join("")}</div>` : '<p class="empty">Nav preču ar šādiem filtriem.</p>'}
      </div>
    </div>`;
  const sel = document.getElementById("sort");
  sel.value = sel.querySelector(`option[value="${sort}"]`) ? sort : "price";
  sel.onchange = () => { sessionStorage.setItem("sort", sel.value); viewCategory(cat, sel.value); };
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
  const vals = allProducts().map((p) => state.specs[p.key] && !state.specs[p.key].office && !state.specs[p.key].pro ? p.min_price / state.specs[p.key].perf : null).filter(Boolean).sort((a, b) => a - b);
  return vals.length ? vals[Math.floor(vals.length / 2)] : null;
}
function explain(p) {
  const s = specFor(p);
  if (!s) return null;
  const pros = [], cons = [];
  let use;
  if (s.pro) use = "Profesionālā darba karte: CAD, 3D modelēšana, video montāža, AI. Sertificēti draiveri un stabilitāte, bieži ECC atmiņa. Spēlēm tā nav izdevīga – par to pašu cenu spēļu karte ir ātrāka.";
  else if (s.office) use = "Paredzēta birojam, video skatīšanai un papildu monitoriem. Mūsdienu spēlēm tā nav piemērota.";
  else if (s.perf >= 55) use = "Ļoti jaudīga karte: 4K spēlēm un 1440p ar augstu kadru skaitu un staru izsekošanu (ray tracing).";
  else if (s.perf >= 40) use = "Lieliski piemērota 1440p spēlēm ar augstiem iestatījumiem, iespējama arī 4K ar upscaling.";
  else if (s.perf >= 28) use = "Laba 1080p spēlēm ar augstiem iestatījumiem un vieglākām 1440p spēlēm.";
  else if (s.perf >= 15) use = "Budžeta karte 1080p spēlēm ar vidējiem iestatījumiem.";
  else use = "Ieejas līmeņa karte vieglām un vecākām spēlēm.";
  if (s.pro) {
    if (s.vram >= 12) pros.push(`${s.vram} GB video atmiņa${/ECC/.test(s.mem) ? " ar ECC kļūdu labošanu" : ""} – lieliem 3D modeļiem, renderēšanai un AI.`);
    else pros.push("Sertificēti draiveri biroja CAD un vairākiem monitoriem.");
    if (s.tdp <= 75) pros.push(`Zems patēriņš (${s.tdp} W) – nevajag papildu barošanu, der mazos un kompaktos datoros.`);
    cons.push("Dārgāka nekā spēļu karte ar līdzīgu ātrumu spēlēs.");
  }
  if (!s.office && !s.pro) {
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
// konkrēta piedāvājuma id (tāds pats aprēķins ir skrāpētājā: FNV-1a no URL)
const offerId = (url) => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(url)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
// izvēlēto piedāvājumu cenu vēsture: katru dienu zemākā cena starp tiem (cena paliek spēkā līdz nākamajai maiņai)
function offersHistory(offers) {
  const end = (state.data.updated_at || "").slice(0, 10), out = {};
  for (const o of offers) {
    const ch = Object.entries(state.ohist?.[offerId(o.url)] || {}).sort();
    if (!ch.length) { out[end] = Math.min(out[end] ?? Infinity, o.price); continue; }
    for (let i = 0; i < ch.length; i++) {
      const stop = i + 1 < ch.length ? new Date(ch[i + 1][0] + "T12:00:00") : new Date(end + "T12:00:00");
      for (let d = new Date(ch[i][0] + "T12:00:00"); d <= stop; d = new Date(+d + 864e5)) {
        if (i + 1 < ch.length && +d === +stop) break;
        const k = d.toISOString().slice(0, 10);
        out[k] = Math.min(out[k] ?? Infinity, ch[i][1]);
      }
    }
  }
  return out;
}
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
  return { pct: Math.round(((last.v - base.v) / base.v) * 1000) / 10 || 0, from: base, to: last }; // noapaļots, lai 0.0% nerāda sarkanu
}
function chartHtml(cat, key, days, big) {
  let s = series(cat, key);
  if (days) { const cut = Date.now() - days * 864e5; s = s.filter((x) => x.d >= cut); }
  if (s.length < 2) {
    const first = series(cat, key)[0];
    return `<div class="chart-empty">Cenu vēsture tiek krāta kopš ${first ? first.d.toLocaleDateString("lv-LV").replace(/\.$/, "") : "šodienas"}. Grafiks parādīsies pēc dažām dienām, kad būs vairāk datu punktu.</div>`;
  }
  // lielajā logā: augstāks grafiks, cenu skala labajā pusē, aizpildīts laukums un pēdējās cenas birka
  const W = big ? 560 : 720, H = big ? 360 : 220, L = big ? 4 : 56, R = big ? 70 : 12, T = 12, B = 28;
  const xs = s.map((p) => +p.d), ys = s.map((p) => p.v);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = Math.max((y1 - y0) * 0.15, y1 * 0.02); y0 -= pad; y1 += pad;
  const X = (t) => L + ((t - xs[0]) / (xs[xs.length - 1] - xs[0] || 1)) * (W - L - R);
  const Y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const path = s.map((p, i) => `${i ? "L" : "M"}${X(+p.d).toFixed(1)},${Y(p.v).toFixed(1)}`).join("");
  const ticks = [0, 1, 2, 3].map((i) => y0 + ((y1 - y0) * i) / 3);
  const fmtD = (d) => d.toLocaleDateString("lv-LV", { day: "2-digit", month: "2-digit", year: "2-digit" });
  return `<div class="chart${big ? " big" : ""}" data-w="${W}" data-h="${H}" data-points='${JSON.stringify(s.map((p) => [X(+p.d), Y(p.v), p.v, fmtD(p.d)]))}'>
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="${big ? "xMidYMid meet" : "none"}" role="img" aria-label="Zemākās cenas vēsture">
      ${ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${big ? W - R + 8 : L - 8}" y="${Y(v) + 4}" class="ax" text-anchor="${big ? "start" : "end"}">${eur0(v)}</text>`).join("")}
      ${big ? `<path d="${path}L${X(+s[s.length - 1].d).toFixed(1)},${H - B}L${X(+s[0].d).toFixed(1)},${H - B}Z" class="area"/>` : ""}
      <text x="${L}" y="${H - 6}" class="ax">${fmtD(s[0].d)}</text>
      <text x="${W - R}" y="${H - 6}" class="ax" text-anchor="end">${fmtD(s[s.length - 1].d)}</text>
      <path d="${path}" class="line"/>
      ${big ? `<g class="last-tag"><rect x="${W - R + 2}" y="${Y(s[s.length - 1].v) - 11}" width="${R - 4}" height="22" rx="4"/><text x="${W - R / 2}" y="${Y(s[s.length - 1].v) + 4}" text-anchor="middle">${eur0(s[s.length - 1].v)}</text></g>` : ""}
      <line class="xh" y1="${T}" y2="${H - B}" x1="-10" x2="-10"/>
      <circle class="dot" r="4" cx="-10" cy="-10"/>
    </svg><div class="tip" hidden></div></div>`;
}
function bindChart(root) {
  root.querySelectorAll(".chart").forEach((c) => {
    const pts = JSON.parse(c.dataset.points), svg = c.querySelector("svg"), tip = c.querySelector(".tip");
    const xh = svg.querySelector(".xh"), dot = svg.querySelector(".dot");
    svg.onmousemove = (e) => {
      const r = svg.getBoundingClientRect(), CW = +c.dataset.w || 720, CH = +c.dataset.h || 220, vx = ((e.clientX - r.left) / r.width) * CW;
      const p = pts.reduce((a, b) => (Math.abs(b[0] - vx) < Math.abs(a[0] - vx) ? b : a));
      xh.setAttribute("x1", p[0]); xh.setAttribute("x2", p[0]); dot.setAttribute("cx", p[0]); dot.setAttribute("cy", p[1]);
      tip.hidden = false; tip.innerHTML = `<b>${eur(p[2])}</b><br><span class="muted">${p[3]}</span>`;
      tip.style.left = `${(p[0] / CW) * r.width}px`; tip.style.top = `${(p[1] / CH) * r.height}px`;
    };
    svg.onmouseleave = () => { tip.hidden = true; xh.setAttribute("x1", -10); xh.setAttribute("x2", -10); dot.setAttribute("cx", -10); };
  });
}

// mazs cenu grafiks modeļa lapas augšā (uzspiežot atveras liels logs)
function sparkHtml(cat, key, days) {
  let s = series(cat, key);
  if (days) { const cut = Date.now() - days * 864e5; s = s.filter((x) => x.d >= cut); }
  if (s.length < 2) return `<div class="spark-empty">Cenu vēsture krājas kopš ${s[0] ? s[0].d.toLocaleDateString("lv-LV").replace(/\.$/, "") : "šodienas"}</div>`;
  const W = 300, H = 110, xs = s.map((p) => +p.d), ys = s.map((p) => p.v);
  let y0 = Math.min(...ys), y1 = Math.max(...ys); const pad = Math.max((y1 - y0) * 0.15, y1 * 0.02); y0 -= pad; y1 += pad;
  const X = (t) => ((t - xs[0]) / (xs[xs.length - 1] - xs[0] || 1)) * W, Y = (v) => 4 + (1 - (v - y0) / (y1 - y0)) * (H - 8);
  const line = s.map((p, i) => `${i ? "L" : "M"}${X(+p.d).toFixed(1)},${Y(p.v).toFixed(1)}`).join("");
  const pts = s.map((p) => [+(X(+p.d) / W * 100).toFixed(2), +(Y(p.v) / H * 100).toFixed(2), p.v, p.d.toLocaleDateString("lv-LV").replace(/\.$/, "")]);
  return `<div class="spark-wrap" data-pts='${JSON.stringify(pts)}'><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="spark-svg"><path d="${line}L${W},${H}L0,${H}Z" class="spark-fill"/><path d="${line}" class="spark-line"/></svg>
    <div class="sp-x" hidden></div><div class="sp-dot" hidden></div><div class="sp-tip" hidden></div></div>${flatNote(cat, key, ys)}`;
}
// taisna līnija mulsina – paskaidrojam, ka cena nav mainījusies un kopš kura laika vēsture tiek krāta
function flatNote(cat, key, ys) {
  if (Math.max(...ys) - Math.min(...ys) > 0.005) return "";
  const all = series(cat, key), from = key === "__sel" && all.length === 2 ? all[1] : all[0];
  return `<div class="spark-note">Cena nav mainījusies: ${eur(ys[0])}. Cenas vācam kopš ${from ? from.d.toLocaleDateString("lv-LV").replace(/\.$/, "") : "šodienas"}.</div>`;
}
// mazā grafika kursors: punktēta līnija, punkts un cena ar datumu
function bindSpark(root) {
  const w = root.querySelector(".spark-wrap");
  if (!w) return;
  const pts = JSON.parse(w.dataset.pts), x = w.querySelector(".sp-x"), dot = w.querySelector(".sp-dot"), tip = w.querySelector(".sp-tip");
  w.onmousemove = (e) => {
    const r = w.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * 100;
    const p = pts.reduce((a, b) => (Math.abs(b[0] - px) < Math.abs(a[0] - px) ? b : a));
    x.hidden = dot.hidden = tip.hidden = false;
    x.style.left = dot.style.left = `${p[0]}%`; dot.style.top = `${p[1]}%`;
    tip.innerHTML = `<b>${eur(p[2])}</b><br>${esc(p[3])}`;
    tip.style.left = `${p[0]}%`; tip.style.transform = `translateX(${p[0] < 30 ? -4 : p[0] > 70 ? -96 : -50}%)`;
  };
  w.onmouseleave = () => { x.hidden = dot.hidden = tip.hidden = true; };
}
// lielais cenu vēstures logs: periods + zemākā / vidējā / augstākā cena ar starpību pret šodienu
function openPriceModal(cat, key, title, days = 90) {
  document.getElementById("pmodal")?.remove();
  const m = document.createElement("div");
  m.id = "pmodal"; m.className = "pmodal";
  const render = (d) => {
    let s = series(cat, key);
    if (d) { const cut = Date.now() - d * 864e5; s = s.filter((x) => x.d >= cut); }
    const now = s.length ? s[s.length - 1] : null;
    const ago = (x) => { const n = now ? Math.round((now.d - x.d) / 864e5) : 0; return n <= 0 ? "šodien" : n === 1 ? "vakar" : `pirms ${n} dienām`; };
    const diff = (v) => { if (!now) return ""; const dv = now.v - v; return `<span class="${dv > 0.005 ? "up" : dv < -0.005 ? "down" : "muted"}">${dv > 0.005 ? "↗ +" : dv < -0.005 ? "↘ " : "→ "}${eur(dv).replace("-", "−")}</span>`; };
    const lo = s.length ? s.reduce((a, b) => (b.v < a.v ? b : a)) : null, hi = s.length ? s.reduce((a, b) => (b.v >= a.v ? b : a)) : null;
    const avg = s.length ? s.reduce((a, b) => a + b.v, 0) / s.length : null;
    const days0 = s.length ? Math.round((s[s.length - 1].d - s[0].d) / 864e5) + 1 : 0;
    m.innerHTML = `<div class="modal-box" role="dialog" aria-label="Cenu vēsture">
      <button class="modal-x" aria-label="Aizvērt">✕</button>
      <h2>Cenu vēsture</h2><div class="muted">${esc(title)}</div>
      <div class="pills mt">${[[30, "1 mēn."], [90, "3 mēn."], [180, "6 mēn."], [365, "1 gads"]].map(([v, l]) => `<button data-md="${v}" class="${v === d ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="mt">${chartHtml(cat, key, d, true)}</div>
      ${s.length ? `<table class="pm-stats">
        <tr><th>Zemākā cena<div class="muted small">${ago(lo)}</div></th><td>${eur(lo.v)}</td><td>${diff(lo.v)}</td></tr>
        <tr><th>Vidējā cena<div class="muted small">par ${days0} ${days0 === 1 ? "dienu" : "dienām"}</div></th><td>${eur(avg)}</td><td>${diff(avg)}</td></tr>
        <tr><th>Augstākā cena<div class="muted small">${ago(hi)}</div></th><td>${eur(hi.v)}</td><td>${diff(hi.v)}</td></tr>
      </table>` : ""}
    </div>`;
    m.querySelector(".modal-x").onclick = close;
    m.querySelectorAll("[data-md]").forEach((b) => (b.onclick = () => render(+b.dataset.md)));
    bindChart(m);
  };
  const close = () => { m.remove(); document.removeEventListener("keydown", esc_); };
  const esc_ = (e) => { if (e.key === "Escape") close(); };
  m.onclick = (e) => { if (e.target === m) close(); };
  document.addEventListener("keydown", esc_);
  document.body.appendChild(m);
  render(days);
}

// ---------- produkta lapa ----------
function viewProduct(cat, key, vram = 0) {
  nav(cat);
  const p0 = findProduct(cat, key);
  if (!p0) { // veca saite: prece izpārdota vai tagad citā kartītē
    const ok = Object.hasOwn(state.data.categories, cat);
    $app.innerHTML = `<p class="empty">Šīs preces te vairs nav. Tā ir izpārdota vai pārcelta uz citu kartīti.</p><p><a class="btn" href="${ok ? `#/k/${cat}` : "#/"}">${ok ? "Skatīt visu kategoriju" : "Uz sākumlapu"}</a></p>`;
    return;
  }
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
  // preces lapā filtri vajadzīgi tikai, ja piedāvājumu ir daudz (piem. videokartēm); citādi tie tikai traucē
  if (p0.offers.length < 8) sb.html = "";
  const nm = shortName({ cat, ...p0 }), pItems = specItems({ cat, ...p0 });
  // vēsture seko izvēlētajai kartei vai filtriem (piem. tikai Palit); citādi visa modeļa lētākā cena
  const pick0 = state.pick && state.pick.k === `${cat}/${key}` && shownOffers.find((o) => o.url === state.pick.url);
  const histOf = pick0 ? [pick0] : filtersActive(f) && shownOffers.length ? shownOffers : null;
  const selH = histOf ? offersHistory(histOf) : null;
  // grafiks vienmēr seko izvēlētajai kartei (vai filtriem); ja tai ir tikai šodienas cena, zīmē plakanu līniju ar šo cenu
  const selNew = !!selH && Object.keys(selH).length === 1;
  if (selNew) { const [d, v] = Object.entries(selH)[0]; selH[new Date(+new Date(d + "T12:00:00") - 864e5).toISOString().slice(0, 10)] = v; }
  const selOk = !!selH && Object.keys(selH).length >= 2;
  if (selOk) state.history[`${cat}/__sel`] = selH;
  const hkey = selOk ? "__sel" : p.hkey;
  const histLbl = selOk ? `${pick0 ? "izvēlētajai kartei" : "ar izvēlētajiem filtriem"}${selNew ? " (vēsture krājas no šodienas)" : ""}` : "zemākā cena dienā";
  const meta = CATEGORIES.find((c) => c.id === cat);
  const s = specFor(p);
  const ex = explain(p);
  // augšā rāda izvēlēto konkrēto karti (klikšķis uz piedāvājuma) vai lētāko no filtrētajiem (piem. tikai Palit)
  const pick = (state.pick && state.pick.k === `${cat}/${key}` && shownOffers.find((o) => o.url === state.pick.url)) || null;
  const best = pick || shownOffers[0] || p.offers[0];
  // izvēlētai kartei – tikai tās pašas bilde (citas kartes bilde maldinātu); filtriem – tikai atfiltrēto piedāvājumu bildes
  const headImgs = pick ? [best.image, best.image_fb].filter(Boolean) : shownOffers.length && filtersActive(f) ? shownOffers.flatMap((o) => [o.image, o.image_fb]).filter(Boolean).slice(0, 8) : prodImgs(p);
  const shops = [...new Set(p.offers.map((o) => o.shop))];
  // neparasti zema cena salīdzinājumā ar citiem tā paša modeļa (un atmiņas) piedāvājumiem: var būt veikala kļūda vai jau mainījusies
  const lowPrice = (o) => {
    const xs = p.offers.filter((x) => x !== o && (!o.vram || !x.vram || x.vram === o.vram)).map((x) => x.price).sort((a, b) => a - b);
    return xs.length >= 3 && o.price < 0.65 * xs[Math.floor(xs.length / 2)];
  };
  const hrs = Math.max(0, Math.round((Date.now() - new Date(state.data.updated_at)) / 36e5));
  const agoTxt = `Cenas pārbaudītas ${hrs < 1 ? "pirms mazāk nekā stundas" : `pirms ${hrs} h`}`;
  const lowWarn = '<span class="chip warn-chip" title="Cena ir daudz zemāka nekā citiem šī modeļa piedāvājumiem. Veikals to var būt jau mainījis vai tā ir kļūda.">Aizdomīgi zema cena, pārbaudi veikalā</span>';
  const offerRow = (o, i) => {
    const codes = couponsFor(o.shop).filter((c) => c.code);
    const d = o.d || {};
    const oi = cat === "videokartes" ? [] : specItems({ cat, ...p0, offers: [o], min_price: o.price });
    const facts = [...oi, o.vram ? `${o.vram} GB` : "", d.boost ? `${d.boost} MHz` : "", d.hdmi != null ? `${d.hdmi}× HDMI` : "", d.dp != null ? `${d.dp}× DP` : "", d.length ? `${d.length} mm` : ""].filter(Boolean);
    return `<div class="offer ${i === 0 ? "first" : ""} ${pick === o ? "picked" : ""}" data-pick="${esc(o.url)}" title="Uzspied, lai šo karti parādītu augšā">
      ${imgWell(offerImgs(cat, p, o), o.title, "sm", cat)}
      <div class="o-main"><div class="o-title" title="${esc(o.title)}">${esc(stripSpecs(o.title, oi))}</div>
        <div class="o-meta">
        ${codes.length ? '<span class="chip code">Ir kods</span>' : ""}${o.retail_only ? NOBUY_CHIP : i === 0 ? '<span class="chip best-chip">Lētākais</span>' : ""}${o._bundle ? `<span class="chip">${esc(o._bundle)}</span>` : ""}${!o.retail_only && lowPrice(o) ? lowWarn : ""}</div>
        ${facts.length ? `<div class="o-facts">${facts.map(esc).join(" · ")}</div>` : ""}</div>
      <div class="o-shop">${shopBadge(o.shop, true)}</div>
      <div class="pr">${eur(o.price)}</div>
      <div class="o-act">${o.retail_only ? watchBtn(cat, key, o) : ""}<a class="btn${o.retail_only ? " soft" : ""}" href="${safeUrl(o.url)}" data-shop="${esc(o.shop)}" target="_blank" rel="nofollow noopener">Uz veikalu →</a>
        ${NO_OCMP.has(cat) ? "" : `<button class="ocmp-btn" data-ocmp="${esc(oid(cat, key, o))}"></button>`}</div>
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
  // ražotāju kartītes ("no X €"): uzspiežot atlasa tikai šī ražotāja piedāvājumus
  const brandOf = (o) => (o._brand !== undefined ? o._brand : o.brand) || null;
  const bmap = new Map();
  for (const o of p0.offers) { const b = brandOf(o); if (!b || b === "Cits") continue; const x = bmap.get(b); if (!x || o.price < x.price) bmap.set(b, o); }
  const selB = f.brand || [];
  const brandTiles = bmap.size >= 2 ? `<div class="btiles"><div class="btiles-h">${bmap.size} ražotāji – izvēlies:</div><div class="btiles-row">
    <button class="btile ${selB.length ? "" : "on"}" data-bt="">${imgWell(prodImgs(p0), p0.name, "sm", cat)}<div class="bt-n">Visi</div><div class="bt-p">no ${eur(p0.min_price)}</div></button>
    ${[...bmap.entries()].sort((a, b) => a[1].price - b[1].price).map(([b, o]) => `<button class="btile ${selB.length === 1 && selB[0] === b ? "on" : ""}" data-bt="${esc(b)}">${imgWell(offerImgs(cat, p0, o), b, "sm", cat)}<div class="bt-n">${esc(b)}</div><div class="bt-p">no ${eur(o.price)}</div></button>`).join("")}
  </div></div>` : "";
  $app.innerHTML = `
    <div class="crumbs"><a href="#/">Sākums</a> / <a href="${`#/k/${cat}`}">${esc(meta?.name || cat)}</a> / ${esc(nm)}</div>
    <div class="p-head">
      ${imgWell(headImgs, best.title || p.name, "lg", cat)}
      <div class="p-head-info">
        <h1 title="${esc(p.name)}">${esc(nm)}</h1>
        ${!s && pItems.length ? `<div class="p-specline">${pItems.map(esc).join(" · ")}</div>` : ""}
        ${pick ? `<div class="picked-line">Izvēlēts: <b>${esc(pick.title)}</b> <button class="linkbtn" id="unpick">✕ rādīt lētāko</button></div>` : ""}
        ${s ? `<div class="spec-chips"><span class="chip">${vramTxt(p, s)} ${esc(s.mem)}</span><span class="chip">${s.bus}-bit</span><span class="chip">${s.tdp} W</span><span class="chip">${esc(s.arch)} · ${s.year}</span></div>` : ""}
        ${ex ? `<p class="use">${esc(ex.use)}</p>` : ""}
        <div class="best"><div><div class="lbl">${pick ? "Izvēlētās kartes cena" : filtersActive(f) ? "Lētākā cena ar izvēlētajiem filtriem" : "Lētākā cena šobrīd"}</div><div class="p">${eur(best.price)}</div>
          <div class="best-shop">${shopBadge(best.shop)}<span>${esc(shopName(best.shop))}</span>${pick ? "" : ` · ${pl(shownOffers.length || p.offers.length, "piedāvājums", "piedāvājumi")}`}</div>
          <div class="muted small">${agoTxt}</div>
          ${lowPrice(best) ? `<div class="best-warn">${lowWarn}</div>` : ""}</div>
          ${best.retail_only ? `<div class="best-warn">${NOBUY_CHIP}</div>` : ""}
          <div class="best-actions">${best.retail_only ? watchBtn(cat, key, best) : ""}<a class="btn${best.retail_only ? " soft" : ""}" href="${safeUrl(best.url)}" data-shop="${esc(best.shop)}" target="_blank" rel="nofollow noopener">Pirkt ${esc(shopName(best.shop))} →</a>
</div></div>
      <div class="p-chart">
        <div class="panel-head"><h3>Cenu vēsture<div class="muted small">${histLbl}</div></h3>
          <div class="pills" id="range">${[[90, "3M", "3 mēneši"], [180, "6M", "6 mēneši"], [365, "1G", "1 gads"]].map(([v, l, t]) => `<button data-d="${v}" title="${t}" class="${v === 90 ? "on" : ""}">${l}</button>`).join("")}</div></div>
        <button class="spark-btn" id="spark" aria-label="Atvērt lielu cenu grafiku">${sparkHtml(cat, hkey, 90)}</button>
      </div>
      </div>
      <div class="p-spark">
        ${s ? specPanel(p, s, best, !!pick) : EXTRA[cat] ? (() => { const rows = EXTRA[cat].rows.map(([l, fn]) => [l, fn(best) ?? p.offers.map(fn).find((x) => x != null)]).filter(([, v]) => v != null); return rows.length ? `<div class="p-specs"><h3>Specifikācijas</h3><div class="muted small">nolasīts no veikala apraksta</div><table class="spec">${rows.map(([th, td]) => `<tr><th>${esc(th)}</th><td>${esc(td)}</td></tr>`).join("")}</table></div>` : ""; })() : ""}
      </div>
    </div>
    <div class="cat-layout p-layout${sb.html ? "" : " nofilt"}">
    ${sb.html}
    <div class="product${SHOW_COUPONS ? "" : " no-side"}">
      <section>
        ${brandTiles}
        <h2 class="${brandTiles ? "mt" : ""}" id="offers">Visi piedāvājumi – no lētākā <span class="muted small">(${shownOffers.length} no ${p0.offers.length})</span></h2>
        ${filterChips(f)}
        ${shownOffers.length ? `<div class="offers">${shownOffers.map(offerRow).join("")}</div>` : '<p class="empty">Šim modelim nav piedāvājumu ar izvēlētajiem filtriem. <button class="linkbtn" id="fclear2">Notīrīt filtrus</button></p>'}

      </section>
      ${SHOW_COUPONS ? `<aside><div class="panel sticky"><h2>Atlaižu kodi</h2>${couponHtml}
        <p class="side-note">Kodi tiek pārbaudīti manuāli. Ja zini derīgu kodu, dod ziņu!</p></div></aside>` : ""}
    </div></div>`;
  bindSidebar(cat, f, () => viewProduct(cat, key), sb);
  const fc2 = document.getElementById("fclear2");
  if (fc2) fc2.onclick = () => { setFilters(cat, {}); viewProduct(cat, key); };
  bindOcmpButtons(); bindWatch();
  $app.querySelectorAll("[data-pick]").forEach((el) => (el.onclick = (e) => {
    if (e.target.closest("a,button")) return;
    state.pick = { k: `${cat}/${key}`, url: el.dataset.pick }; viewProduct(cat, key); window.scrollTo({ top: 0, behavior: "smooth" });
  }));
  const to = document.getElementById("to-offers");
  if (to) to.onclick = () => document.getElementById("offers").scrollIntoView({ behavior: "smooth" });
  const up = document.getElementById("unpick");
  if (up) up.onclick = () => { state.pick = null; viewProduct(cat, key); };
  $app.querySelectorAll("[data-copy]").forEach((b) => (b.onclick = () => { navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Nokopēts ✓"; }));
  let sparkDays = 90;
  $app.querySelectorAll("#range button").forEach((b) => (b.onclick = () => {
    $app.querySelectorAll("#range button").forEach((x) => x.classList.toggle("on", x === b));
    sparkDays = +b.dataset.d; document.getElementById("spark").innerHTML = sparkHtml(cat, hkey, sparkDays); bindSpark($app);
  }));
  const openM = () => openPriceModal(cat, hkey, selOk && pick0 ? pick0.title : p.name + (selOk ? " (ar filtriem)" : ""), sparkDays);
  document.getElementById("spark").onclick = openM; bindSpark($app);
  $app.querySelectorAll("[data-bt]").forEach((b) => (b.onclick = () => {
    const g = getFilters(cat); if (b.dataset.bt) g.brand = [b.dataset.bt]; else delete g.brand;
    setFilters(cat, g); state.pick = null; viewProduct(cat, key);
  }));
  bindChart($app);
  bindCompareButtons();
}

// ---------- konkrētu piedāvājumu (karšu) salīdzināšana ----------
const MAX_OCMP = 4;
const oid = (cat, key, o) => `${cat}|${key}|${o.url}`;
const OCMP_WORDS = { videokartes: ["Karšu", "Kartes", "kartes"], procesori: ["Procesoru", "Procesori", "procesorus"], "operativa-atmina": ["Atmiņu", "Atmiņas", "atmiņas"], ssd: ["SSD disku", "SSD diski", "diskus"], matesplates: ["Mātesplašu", "Mātesplates", "mātesplates"], "barosanas-bloki": ["Barošanas bloku", "Barošanas bloki", "blokus"], korpusi: ["Korpusu", "Korpusi", "korpusus"], dzesetaji: ["Dzesētāju", "Dzesētāji", "dzesētājus"], hdd: ["Disku", "Diski", "diskus"], "skanas-kartes": ["Skaņas karšu", "Skaņas kartes", "kartes"], diskdzini: ["Diskdziņu", "Diskdziņi", "diskdziņus"], termopasta: ["Termopastu", "Termopastas", "termopastas"], konsoles: ["Konsoļu", "Konsoles", "konsoles"], "konsolu-aksesuari": ["Aksesuāru", "Aksesuāri", "aksesuārus"],
  speles: ["Spēļu", "Spēles", "spēles"], "spelu-pultis": ["Pulšu", "Pultis", "pultis"], "spelu-austinas": ["Austiņu", "Austiņas", "austiņas"], "spelu-klaviaturas": ["Klaviatūru", "Klaviatūras", "klaviatūras"],
  "spelu-peles": ["Peļu", "Peles", "peles"], "pelu-paliktni": ["Paliktņu", "Paliktņi", "paliktņus"], "spelu-kresli": ["Krēslu", "Krēsli", "krēslus"], "vr-brilles": ["VR briļļu", "VR brilles", "brilles"],
  monitori: ["Monitoru", "Monitori", "monitorus"], "portativie-datori": ["Datoru", "Datori", "datorus"], "spelu-datori": ["Datoru", "Datori", "datorus"], ruteri: ["Rūteru", "Rūteri", "rūterus"],
  "arejie-diski": ["Disku", "Diski", "diskus"], "usb-zibatmina": ["Zibatmiņu", "Zibatmiņas", "zibatmiņas"], "web-kameras": ["Kameru", "Kameras", "kameras"], mikrofoni: ["Mikrofonu", "Mikrofoni", "mikrofonus"], "kabeli-adapteri": ["Kabeļu", "Kabeļi", "kabeļus"] };
const ocmpWords = (cat) => OCMP_WORDS[cat] || ["Preču", "Preces", "preces"];
function findOffer(id) {
  const [cat, key, ...rest] = id.split("|");
  const p = findProduct(cat, key);
  const o = p && p.offers.find((x) => x.url === rest.join("|"));
  return o && { cat, key, p, o };
}
function toggleOcmp(id) {
  const i = state.ocmp.indexOf(id);
  if (i >= 0) state.ocmp.splice(i, 1);
  else {
    const cat = id.split("|")[0];
    if (state.ocmp.some((x) => x.split("|")[0] !== cat)) { state.ocmp = []; toast("Salīdzināt var tikai vienas kategorijas preces, tāpēc iepriekšējā izvēle notīrīta."); }
    if (state.ocmp.length >= MAX_OCMP) state.ocmp.shift();
    state.ocmp.push(id);
  }
  localStorage.setItem("ocmp", JSON.stringify(state.ocmp));
  bindOcmpButtons(); renderCompareBar(); updCmpCount();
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
    $app.innerHTML = `<h1>Piedāvājumu salīdzināšana</h1><p class="empty">Atver preci (piemēram, videokarti) un spied “+ Salīdzināt” pie vismaz 2 veikalu piedāvājumiem. <a href="#/k/videokartes">Uz videokartēm →</a></p>`;
    return;
  }
  const cat = items[0].cat, W = ocmpWords(cat);
  items.forEach((it) => annotate(cat, it.p));
  const v = (x) => (x == null || x === "" ? "–" : x);
  const num = (fn, higher) => {
    const vals = items.map(fn).filter((x) => typeof x === "number");
    if (vals.length < 2 || Math.max(...vals) === Math.min(...vals)) return () => false;
    const b = higher ? Math.max(...vals) : Math.min(...vals);
    // zaļš tikai tad, ja labākais ir viens (vienādas vērtības neiezīmē)
    if (vals.filter((x) => x === b).length > 1) return () => false;
    return (it) => fn(it) === b;
  };
  const sp = (it) => state.specs[it.key] || {};
  const MEM_RANK = ["DDR2", "DDR3", "GDDR3", "DDR4", "GDDR5", "GDDR5X", "GDDR6", "GDDR6X", "GDDR7"];
  const memType = (it) => it.o._mem || (sp(it).mem && !sp(it).mem.includes("/") ? sp(it).mem : "");
  const base = [
    ["Cena", (it) => eur(it.o.price), num((it) => it.o.price, false)],
    ["Veikals", (it) => esc(shopName(it.o.shop)), () => false],
    ["Ražotājs", (it) => esc(v(it.o._brand !== undefined ? it.o._brand : it.o.brand)), () => false],
  ];
  const cs = (it) => state.cpu[it.key] || {};
  const cpuRows = [
    ["Modelis", (it) => esc(it.p.name), () => false],
    ["Sērija", (it) => esc(v(it.o._fam)), () => false],
    ["Paredzēts", (it) => esc(v(it.o._seg)), () => false],
    ["Ligzda (socket)", (it) => esc(v(it.o._sock)), () => false],
    ["Kodoli / pavedieni", (it) => v(cs(it).cores ? `${cs(it).cores} / ${cs(it).threads}` : it.o._cores), num((it) => cs(it).cores || it.o._cores, true)],
    ["Veiktspēja spēlēs", (it) => v(cs(it).game ? `${cs(it).game}/100` : null), num((it) => cs(it).game, true)],
    ["Veiktspēja darbā", (it) => v(cs(it).multi ? `${cs(it).multi}/100` : null), num((it) => cs(it).multi, true)],
    ["Enerģijas patēriņš (TDP)", (it) => v(cs(it).tdp ? `${cs(it).tdp} W` : null), () => false],
    ["Iepakojums", (it) => esc(v(it.o._pack)), () => false],
  ];
  const ramRows = [
    ["Kopējais apjoms", (it) => v(it.o._gb ? `${it.o._gb} GB` : null), num((it) => it.o._gb, true)],
    ["Moduļu skaits", (it) => v(it.o._kit), () => false],
    ["Atmiņas veids", (it) => esc(v(it.o._mem)), () => false],
    ["Frekvence", (it) => v(it.o._mhz ? `${it.o._mhz} MHz` : null), num((it) => it.o._mhz, true)],
    ["Lietojums", (it) => esc(v(it.o._useTxt || it.o._use)), () => false],
    ["Latentums (CL)", (it) => v(it.o._cl ? `CL${it.o._cl}` : null), num((it) => it.o._cl, false)],
    ["Īstais latentums", (it) => v(it.o._lat ? `${it.o._lat.toFixed(1)} ns` : null), num((it) => it.o._lat, false)],
    ["Paredzēts", (it) => esc(v(it.o._seg)), () => false],
  ];
  const psuRows = [
    ["Paredzēts", (it) => esc(v(it.o._seg)), () => false],
    ["Jauda", (it) => v(it.o._watt ? `${it.o._watt} W` : null), num((it) => it.o._watt, true)],
    ["Efektivitāte (80 PLUS)", (it) => esc(v(it.o._cert)), () => false],
    ["Kabeļi (modularitāte)", (it) => esc(v(it.o._modular)), () => false],
    ["Forma", (it) => esc(v(it.o._form)), () => false],
    ["Jaunajām videokartēm (ATX 3 / PCIe 5)", (it) => v(it.o._atx3 ? "Jā" : null), () => false],
  ];
  const caseRows = [
    ["Paredzēts", (it) => esc(v(it.o._seg)), () => false],
    ["Izmērs", (it) => esc(v(it.o._size)), () => false],
    ["Stikla sāns", (it) => v(it.o._glass ? "Jā" : null), () => false],
    ["Apgaismojums (RGB)", (it) => v(it.o._rgb ? "Jā" : null), () => false],
    ["Krāsa", (it) => esc(v(it.o._color)), () => false],
  ];
  const mbRows = [
    ["Paredzēts", (it) => esc(v(it.o._seg)), () => false],
    ["Ligzda (socket)", (it) => esc(v(it.o._sock)), () => false],
    ["Der procesoriem", (it) => esc(v(SOCK_CPUS[it.o._sock])), () => false],
    ["Mikroshēmojums", (it) => esc(v(it.o._mbchip)), () => false],
    ["Forma (izmērs)", (it) => esc(v(it.o._form)), () => false],
    ["Atmiņas veids", (it) => esc(v(it.o._mem)), () => false],
    ["WiFi", (it) => esc(v(it.o._wifi)), () => false],
  ];
  const ssdRows = [
    ["Lietojums", (it) => esc(v(it.o._useTxt || it.o._use)), () => false],
    ["Apjoms", (it) => v(it.o._gbx || it.o._cap ? capFmt(it.o._gbx || it.o._cap) : null), num((it) => it.o._gbx, true)],
    ["Savienojums", (it) => esc(v(it.o._iface)), () => false],
    ["PCIe paaudze", (it) => v(it.o._gen ? `Gen${it.o._gen}` : null), num((it) => it.o._gen, true)],
    ["Forma", (it) => esc(v(it.o._form)), () => false],
    ["Lasīšanas ātrums", (it) => v(it.o._read ? `līdz ${it.o._read} MB/s` : null), num((it) => it.o._read, true)],
    ["Rakstīšanas ātrums", (it) => v(it.o._write ? `līdz ${it.o._write} MB/s` : null), num((it) => it.o._write, true)],
    ["Nejaušā piekļuve (IOPS lasīt/rakstīt)", (it) => v(it.o._iopsR ? `${it.o._iopsR}K / ${it.o._iopsW}K` : null), num((it) => it.o._iopsR, true)],
    ["Izturība (TBW)", (it) => v(it.o._tbw ? `${it.o._tbw} TB` : null), num((it) => it.o._tbw, true)],
    ["Atmiņas mikroshēmas (NAND)", (it) => esc(v(it.o._nand)), () => false],
    ["Radiators (heatsink)", (it) => (it.o._hs ? "Ir" : "Nav norādīts"), () => false],
    ["Cena par 1 TB", (it) => v(it.o._gbx ? eur((it.o.price / it.o._gbx) * 1000) : null), num((it) => (it.o._gbx ? it.o.price / it.o._gbx : null), false)],
  ];
  const gpuRows = [
    ["Mikroshēma", (it) => esc(v(/^pro-/.test(it.key) && CHIP_GROUPS.includes(it.o._chip) ? `${/^Radeon/.test(it.p.name) ? "AMD " : ""}${it.p.name}` : it.o._chip || it.p.name)), () => false],
    // vienāds apjoms: uzvar jaunāks atmiņas veids (GDDR6 > GDDR5 > DDR3)
    ["Video atmiņa", (it) => v(it.o.vram ? `${it.o.vram} GB ${memType(it)}` : null), num((it) => (it.o.vram ? it.o.vram * 100 + MEM_RANK.indexOf(memType(it).replace(/\s.*/, "").toUpperCase()) : null), true)],
    ["Atmiņas kopne", (it) => v(it.o._bus || sp(it).bus ? `${it.o._bus || sp(it).bus}-bit` : null), () => false],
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
  const allRows = [...base, ...(cat === "videokartes" ? gpuRows : cat === "procesori" ? cpuRows : cat === "operativa-atmina" ? ramRows : cat === "ssd" ? ssdRows : cat === "matesplates" ? mbRows : cat === "barosanas-bloki" ? psuRows : cat === "korpusi" ? caseRows : EXTRA[cat] ? EXTRA[cat].rows.map(([l, fn, g, hi]) => [l, (it) => esc(v(fn(it.o))), g ? num((it) => g(it.o), hi) : () => false]) : [["Modelis", (it) => esc(it.p.name), () => false]])];
  // rindas, kurās nevienam salīdzināmajam nav datu, nerāda
  const rows = allRows.filter(([, fn]) => items.some((it) => !/^\s*(–|-|Nav norādīts)?\s*$/.test(String(fn(it)))));
  const hidden = allRows.length - rows.length;
  const missing = cat === "videokartes" && items.some((it) => !it.o.d);
  $app.innerHTML = `<div class="crumbs"><a href="#/">Sākums</a> / ${W[0]} salīdzināšana</div><h1>${W[0]} salīdzināšana</h1>
    <div class="cmp-wrap"><table class="cmp">
      <tr><th></th>${items.map((it) => `<td class="cmp-head">${imgWell(offerImgs(it.cat, it.p, it.o), it.o.title, "", it.cat)}<div class="name small">${esc(it.o.title)}</div>
        <a class="btn" href="${safeUrl(it.o.url)}" data-shop="${esc(it.o.shop)}" target="_blank" rel="nofollow noopener">Uz veikalu →</a>
        <button class="linkbtn" data-oremove="${esc(oid(it.cat, it.key, it.o))}">Noņemt ✕</button></td>`).join("")}</tr>
      ${rows.map(([label, fn, isBest]) => `<tr><th>${label}</th>${items.map((it) => `<td class="${isBest(it) ? "win" : ""}">${fn(it)}</td>`).join("")}</tr>`).join("")}
    </table></div>
    <p class="muted small">${hidden ? `${hidden} parametri paslēpti, jo veikali tos šīm precēm nenorāda. ` : ""}Parametri nolasīti no veikalu preču ${cat === "videokartes" ? "lapām" : "nosaukumiem"}${missing ? "; dažām kartēm tie vēl tiek apkopoti un parādīsies pēc nākamās datu atjaunošanas" : ""}. Pirms pirkuma pārbaudi tos veikala lapā. Zaļi iezīmēts labākais rādītājs.</p>`;
  $app.querySelectorAll("[data-oremove]").forEach((b) => (b.onclick = () => { toggleOcmp(b.dataset.oremove); viewOfferCompare(); }));
}

// ---------- salīdzināšanas lapa ----------
function viewCompare() {
  nav(null);
  const items = state.compare.map((id) => { const [c, k] = id.split("/"); const p = findProduct(c, k); return p && { cat: c, ...p, s: state.specs[p.key], ex: explain({ cat: c, ...p }) }; }).filter(Boolean);
  if (items.length < 2) {
    $app.innerHTML = `<h1>Salīdzināšana</h1><p class="empty">Izvēlies vismaz 2 preces no vienas kategorijas, spiežot “+ Salīdzināt” pie produkta. <a href="#/k/videokartes">Uz videokartēm →</a></p>`;
    return;
  }
  if (items[0].cat !== "videokartes") { viewCompareGeneric(items); return; }
  const withS = items.filter((i) => i.s);
  const bestBy = (fn, higher = true) => { const v = withS.map(fn); const b = higher ? Math.max(...v) : Math.min(...v); return (i) => i.s && fn(i) === b && withS.length > 1; };
  const rows = [
    ["Lētākā cena", (i) => eur(i.min_price), (i) => i.min_price === Math.min(...items.map((x) => x.min_price))],
    ["Relatīvā veiktspēja", (i) => (i.s ? `<div class="bar"><span style="width:${i.s.perf}%"></span></div> ${i.s.perf}/100` : "–"), bestBy((i) => i.s.perf)],
    ["Cena par veiktspējas punktu", (i) => (i.s && !i.s.office && !i.s.pro ? eur(i.min_price / i.s.perf) : "–"), bestBy((i) => i.min_price / i.s.perf, false)],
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
    const value = [...withS].filter((i) => !i.s.office && !i.s.pro).sort((a, b) => a.min_price / a.s.perf - b.min_price / b.s.perf)[0];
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
      <tr><th></th>${items.map((i) => `<td class="cmp-head"><a href="#/p/${i.cat}/${i.key}">${imgWell(prodImgs(i), i.name, "", i.cat)}<div class="name">${esc(i.name)}</div></a>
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

// procesoriem un citām kategorijām: parametri no nosaukuma (bez videokaršu veiktspējas rindām)
function viewCompareGeneric(items) {
  items.forEach((i) => annotate(i.cat, i));
  const first = (i, k) => (i.offers.find((o) => o[k] != null) || {})[k];
  const cpu = items[0].cat === "procesori";
  const rows = [
    ["Lētākā cena", (i) => eur(i.min_price), (i) => i.min_price === Math.min(...items.map((x) => x.min_price))],
    ...(cpu ? [
      ["Sērija", (i) => esc(first(i, "_fam") || "–"), () => false],
      ["Paredzēts", (i) => esc(first(i, "_seg") || "–"), () => false],
      ["Ligzda (socket)", (i) => esc(first(i, "_sock") || state.cpu[i.key]?.sock || "–"), () => false],
      ["Veiktspēja spēlēs", (i) => (state.cpu[i.key]?.game ? `<div class="bar"><span style="width:${Math.min(100, state.cpu[i.key].game)}%"></span></div> ${state.cpu[i.key].game}/100` : "–"), (i) => !!state.cpu[i.key]?.game && state.cpu[i.key].game === Math.max(...items.map((x) => state.cpu[x.key]?.game || 0))],
      ["Veiktspēja darbā (daudz kodolu)", (i) => (state.cpu[i.key]?.multi ? `<div class="bar"><span style="width:${Math.min(100, state.cpu[i.key].multi)}%"></span></div> ${state.cpu[i.key].multi}/100` : "–"), (i) => !!state.cpu[i.key]?.multi && state.cpu[i.key].multi === Math.max(...items.map((x) => state.cpu[x.key]?.multi || 0))],
      ["Pavedieni", (i) => state.cpu[i.key]?.threads || "–", () => false],
      ["Bāzes frekvence", (i) => (state.cpu[i.key]?.ghz ? `${String(state.cpu[i.key].ghz).replace(".", ",")} GHz` : "–"), () => false],
      ["Enerģijas patēriņš (TDP)", (i) => (state.cpu[i.key] ? `${state.cpu[i.key].tdp} W` : "–"), () => false],
      ["Kodolu skaits", (i) => first(i, "_cores") || "–", (i) => first(i, "_cores") && first(i, "_cores") === Math.max(...items.map((x) => first(x, "_cores") || 0))],
      ["Iepakojums", (i) => esc(["Ar kasti", "Bez kastes"].filter((v) => i.offers.some((o) => o._pack === v)).join(" un ") || "–"), () => false],
    ] : []),
    ...(items[0].cat === "barosanas-bloki" ? [
      ["Paredzēts", (i) => esc(first(i, "_seg") || "–"), () => false],
      ["Jauda", (i) => (first(i, "_watt") ? `${first(i, "_watt")} W` : "–"), (i) => !!first(i, "_watt") && first(i, "_watt") === Math.max(...items.map((x) => first(x, "_watt") || 0))],
      ["Efektivitāte (80 PLUS)", (i) => esc(first(i, "_cert") || "–"), (i) => !!first(i, "_cert") && PSU_CERTS.indexOf(first(i, "_cert")) === Math.min(...items.map((x) => (first(x, "_cert") ? PSU_CERTS.indexOf(first(x, "_cert")) : 99)))],
      ["Kabeļi (modularitāte)", (i) => esc(first(i, "_modular") || "–"), () => false],
      ["Forma", (i) => esc(first(i, "_form") || "–"), () => false],
      ["Jaunajām videokartēm (ATX 3 / PCIe 5)", (i) => (first(i, "_atx3") ? "Jā" : "–"), () => false],
      ["Cena par 100 W", (i) => (first(i, "_watt") ? eur((i.min_price / first(i, "_watt")) * 100) : "–"), (i) => !!first(i, "_watt") && i.min_price / first(i, "_watt") === Math.min(...items.filter((x) => first(x, "_watt")).map((x) => x.min_price / first(x, "_watt")))],
    ] : []),
    ...(EXTRA[items[0].cat] ? EXTRA[items[0].cat].rows.map(([l, fn]) => [l, (i) => esc(i.offers.map(fn).find((x) => x != null) ?? "–"), () => false]) : []),
    ...(items[0].cat === "korpusi" ? [
      ["Paredzēts", (i) => esc(first(i, "_seg") || "–"), () => false],
      ["Izmērs", (i) => esc(first(i, "_size") || "–"), () => false],
      ["Stikla sāns", (i) => (first(i, "_glass") ? "Jā" : "–"), () => false],
      ["Apgaismojums (RGB)", (i) => (first(i, "_rgb") ? "Jā" : "–"), () => false],
      ["Krāsa", (i) => esc(first(i, "_color") || "–"), () => false],
      ["Barošanas bloks komplektā", (i) => (first(i, "_psuinc") ? "Jā" : "–"), () => false],
    ] : []),
    ...(items[0].cat === "matesplates" ? [
      ["Paredzēts", (i) => esc(first(i, "_seg") || "–"), () => false],
      ["Ligzda (socket)", (i) => esc(first(i, "_sock") || "–"), () => false],
      ["Der procesoriem", (i) => esc(SOCK_CPUS[first(i, "_sock")] || "–"), () => false],
      ["Mikroshēmojums", (i) => esc(first(i, "_mbchip") || "–"), () => false],
      ["Forma (izmērs)", (i) => esc(first(i, "_form") || "–"), () => false],
      ["Atmiņas veids", (i) => esc(first(i, "_mem") || "–"), () => false],
      ["WiFi", (i) => esc(first(i, "_wifi") || "–"), (i) => /^WiFi [67]/.test(first(i, "_wifi") || "") && items.some((x) => !/^WiFi [67]/.test(first(x, "_wifi") || ""))],
    ] : []),
    ...(items[0].cat === "ssd" ? (() => {
      const r = (i) => i.offers.find((o) => o._cap) || i.offers[0];
      const best = (fn, hi) => (i) => { const vs = items.map((x) => fn(r(x))).filter((v) => v != null); return vs.length > 1 && fn(r(i)) === (hi ? Math.max(...vs) : Math.min(...vs)) && Math.max(...vs) !== Math.min(...vs); };
      return [
        ["Lietojums", (i) => esc(r(i)._useTxt || r(i)._use || "–"), () => false],
        ["Apjoms", (i) => (r(i)._gbx || r(i)._cap ? capFmt(r(i)._gbx || r(i)._cap) : "–"), best((o) => o._gbx, true)],
        ["Savienojums", (i) => esc(r(i)._iface || "–"), () => false],
        ["PCIe paaudze", (i) => (r(i)._gen ? `Gen${r(i)._gen}` : "–"), best((o) => o._gen, true)],
        ["Forma", (i) => esc(r(i)._form || "–"), () => false],
        ["Lasīšanas ātrums", (i) => (r(i)._read ? `līdz ${r(i)._read} MB/s` : r(i)._speed ? `~${r(i)._speed} MB/s (pēc paaudzes)` : "–"), best((o) => o._speed, true)],
        ["Rakstīšanas ātrums", (i) => (r(i)._write ? `līdz ${r(i)._write} MB/s` : "–"), best((o) => o._write, true)],
        ["Nejaušā piekļuve (IOPS lasīt/rakstīt)", (i) => (r(i)._iopsR ? `${r(i)._iopsR}K / ${r(i)._iopsW}K` : "–"), best((o) => o._iopsR, true)],
        ["Izturība (TBW)", (i) => (r(i)._tbw ? `${r(i)._tbw} TB` : "–"), best((o) => o._tbw, true)],
        ["Atmiņas mikroshēmas (NAND)", (i) => esc(r(i)._nand || "–"), () => false],
        ["Radiators (heatsink)", (i) => (r(i)._hs ? "Ir" : "Nav norādīts"), () => false],
        ["Cena par 1 TB", (i) => (r(i)._gbx ? eur((i.min_price / r(i)._gbx) * 1000) : "–"), best((o) => (o._gbx ? o.price / o._gbx : null), false)],
      ];
    })() : []),
    ...(items[0].cat === "operativa-atmina" ? (() => {
      const r = (i) => i.offers.find((o) => o._gb && o._cl) || i.offers.find((o) => o._gb) || i.offers[0];
      const best = (fn, hi) => (i) => { const vs = items.map((x) => fn(r(x))).filter((v) => v != null); return vs.length > 1 && fn(r(i)) === (hi ? Math.max(...vs) : Math.min(...vs)) && Math.max(...vs) !== Math.min(...vs); };
      return [
        ["Lietojums", (i) => esc(r(i)._use || "–"), () => false],
        ["Kopējais apjoms", (i) => (r(i)._gb ? `${r(i)._gb} GB` : "–"), best((o) => o._gb, true)],
        ["Moduļu skaits", (i) => r(i)._kit || "–", () => false],
        ["Atmiņas veids", (i) => esc(r(i)._mem || "–"), () => false],
        ["Frekvence", (i) => (r(i)._mhz ? `${r(i)._mhz} MHz` : "–"), best((o) => o._mhz, true)],
        ["Latentums (CL)", (i) => (r(i)._cl ? `CL${r(i)._cl}` : "–"), () => false],
        ["Īstais latentums", (i) => (r(i)._lat ? `${r(i)._lat.toFixed(1)} ns` : "–"), best((o) => o._lat, false)],
        ["Cena par 1 GB", (i) => (r(i)._gb ? eur(i.min_price / r(i)._gb) : "–"), best((o) => (o._gb ? o.price / o._gb : null), false)],
      ];
    })() : []),
    ["Veikali", (i) => esc([...new Set(i.offers.map((o) => shopName(o.shop)))].join(", ")), () => false],
    ["Piedāvājumi", (i) => pl(i.offers.length, "piedāvājums", "piedāvājumi"), () => false],
  ];
  const allRowsG = rows.splice(0);
  rows.push(...allRowsG.filter(([, fn]) => items.some((i) => !/^\s*(–|-|Nav norādīts)?\s*$/.test(String(fn(i))))));
  const note = cpu ? "Veiktspēja ir aptuvena, pēc publiskiem testiem (spēlēm: ātrākais Ryzen 7 9850X3D = 100; darbam: ātrākais Ryzen 9 9950X3D2 = 100). "
    : items[0].cat === "ssd" ? "Ātrumi, IOPS un TBW no ražotāja datiem veikalu nosaukumos; ja lasīšanas ātrums nav norādīts, tas ir aptuvens pēc PCIe paaudzes. IOPS = cik mazu failu operāciju sekundē (svarīgi spēļu un programmu ielādei); TBW = cik terabaitu var ierakstīt garantijas laikā. "
    : items[0].cat === "operativa-atmina" ? "Īstais latentums = CL × 2000 / frekvence; jo mazāks, jo ātrāka atmiņa spēlēs. " : "";
  $app.innerHTML = `<div class="crumbs"><a href="#/">Sākums</a> / Salīdzināšana</div><h1>Salīdzināšana</h1>
    <div class="cmp-wrap"><table class="cmp">
      <tr><th></th>${items.map((i) => `<td class="cmp-head"><a href="#/p/${i.cat}/${i.key}">${imgWell(prodImgs(i), i.name, "", i.cat)}<div class="name">${esc(i.name)}</div></a>
        <button class="linkbtn" data-remove="${ckey(i.cat, i.key)}">Noņemt ✕</button></td>`).join("")}</tr>
      ${rows.map(([label, fn, isBest]) => `<tr><th>${label}</th>${items.map((i) => `<td class="${isBest(i) ? "win" : ""}">${fn(i)}</td>`).join("")}</tr>`).join("")}
      <tr><th></th>${items.map((i) => `<td><a class="btn" href="#/p/${i.cat}/${i.key}">Skatīt cenas →</a></td>`).join("")}</tr>
    </table></div>
    <p class="muted small">Parametri nolasīti no veikalu preču nosaukumiem. ${note}Zaļi iezīmēts labākais rādītājs.</p>`;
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
// ---------- pircējiem: kuri veikali ir salīdzināti un kāpēc kāda nav ----------
const NO_SHOPS = [
  ["RD Electronics", "rdveikals.lv"], ["AIO", "aio.lv"], ["707", "707.lv"], ["Capital", "capital.lv"],
];
function viewShops() {
  nav(null);
  const ids = Object.keys(state.data.shops || {}).filter((id) => Object.values(state.data.categories).some((ps) => ps.some((p) => p.offers.some((o) => o.shop === id))));
  $app.innerHTML = `<div class="crumbs"><a href="#/">Sākums</a> / Veikali</div>
    <h1>Kurus veikalus salīdzinām?</h1>
    <div class="shops-page">
      <section class="sp-box"><h3>Cenas salīdzinām šajos veikalos</h3>
        <ul class="sp-list">${ids.map((id) => `<li>${shopBadge(id, true)}<span>${esc(shopName(id))}</span></li>`).join("")}</ul>
        <p class="muted">Cenas atjaunojam automātiski vairākas reizes dienā.</p></section>
      <section class="sp-box"><h3>Kāpēc nav mana veikala?</h3>
        <p>Daži veikali savā mājaslapā neļauj automātiski nolasīt cenas. Mēs to ievērojam, tāpēc šo veikalu cenas pagaidām nerādām:</p>
        <ul class="sp-list no">${NO_SHOPS.map(([n, d]) => `<li><span class="shop-ic txt big">${esc(n.slice(0, 2).toUpperCase())}</span><span>${esc(n)} <span class="muted">(${esc(d)})</span></span></li>`).join("")}</ul>
        <p>Ja kāds no tiem vēlēsies būt CenuRadars, mēs to labprāt pievienosim.</p>
        <p><b>Esi veikals?</b> <a class="btn" href="#/sazinaties">Sazināties ar mums →</a></p></section>
    </div>`;
}
// ---------- saziņa: forma veikaliem un citiem; ziņas redzamas lapā #/admin (ar atslēgu) ----------
function viewContact() {
  nav(null);
  $app.innerHTML = `<div class="crumbs"><a href="#/">Sākums</a> / Sazināties</div>
    <h1>Sazināties ar mums</h1>
    <div class="contact">
      <div class="contact-info">
        <h3>Esi veikals?</h3>
        <p>Vēlies, lai tavas preces un cenas būtu redzamas CenuRadars? Uzraksti mums, un mēs sazināsimies.</p>
        <h3>Pamanīji kļūdu?</h3>
        <p>Nepareiza cena, prece nepareizā kategorijā vai kas cits – raksti droši.</p>
        <h3>Neatrodi savu veikalu?</h3>
        <p><a href="#/veikali" class="ulink">Kurus veikalus salīdzinām un kāpēc kāda nav →</a></p>
      </div>
      <form id="cform" class="cform" novalidate>
        <label>Par ko raksti?
          <select name="topic"><option>Esmu veikals – gribu būt CenuRadars</option><option>Sadarbība / reklāma</option><option>Kļūda lapā</option><option>Cits jautājums</option></select></label>
        <label>Vārds <input name="name" maxlength="100" autocomplete="name"></label>
        <label>Uzņēmums (ja ir) <input name="company" maxlength="150" autocomplete="organization"></label>
        <label>E-pasts vai tālrunis * <input name="contact" maxlength="150" required></label>
        <label>Ziņa * <textarea name="message" rows="6" maxlength="3000" required></textarea></label>
        <input name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
        <button class="btn" type="submit">Nosūtīt ziņu</button>
        <p class="cform-msg" id="cmsg" role="status"></p>
      </form>
    </div>`;
  const fm = document.getElementById("cform"), out = document.getElementById("cmsg");
  fm.onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(fm));
    fm.querySelectorAll(".bad").forEach((x) => x.classList.remove("bad"));
    const miss = [!d.contact.trim() && ["contact", "Ieraksti e-pastu vai tālruni."], !d.message.trim() && ["message", "Ieraksti ziņu."]].filter(Boolean);
    if (miss.length) { miss.forEach(([n]) => fm.elements[n].classList.add("bad")); fm.elements[miss[0][0]].focus(); out.className = "cform-msg err"; out.textContent = miss.map((m) => m[1]).join(" "); return; }
    fm.querySelector("button").disabled = true; out.className = "cform-msg"; out.textContent = "Sūta…";
    try {
      const r = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(d) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Neizdevās nosūtīt");
      fm.reset(); out.className = "cform-msg ok"; out.textContent = "Paldies! Ziņa nosūtīta. Mēs atbildēsim drīzumā.";
    } catch (err) { out.className = "cform-msg err"; out.textContent = err.message; }
    fm.querySelector("button").disabled = false;
  };
}
async function viewAdmin() {
  nav(null);
  const key = localStorage.getItem("adminKey") || "";
  $app.innerHTML = `<div class="crumbs"><a href="#/">Sākums</a> / Ziņas</div><h1>Saņemtās ziņas</h1>
    <form id="akey" class="akey"><span class="pw"><input type="password" name="k" placeholder="Administratora atslēga" value="${esc(key)}" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="eye" id="aeye" aria-label="Rādīt atslēgu" title="Rādīt atslēgu"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M4 4l16 16"/></svg></button></span><button class="btn" type="submit">Atvērt</button>
    ${key ? '<button type="button" class="linkbtn" id="alogout">Iziet</button>' : ""}</form><div id="alist"></div>`;
  document.getElementById("akey").onsubmit = (e) => { e.preventDefault(); localStorage.setItem("adminKey", e.target.k.value.replace(/\s+/g, "").toLowerCase()); viewAdmin(); };
  const eye = document.getElementById("aeye"), kin = document.querySelector("#akey [name=k]");
  eye.onclick = () => { const show = kin.type === "password"; kin.type = show ? "text" : "password"; eye.classList.toggle("on", show); eye.title = eye.ariaLabel = show ? "Slēpt atslēgu" : "Rādīt atslēgu"; };
  const lo = document.getElementById("alogout"); if (lo) lo.onclick = () => { localStorage.removeItem("adminKey"); viewAdmin(); };
  if (!key) return;
  const box = document.getElementById("alist");
  box.innerHTML = '<p class="muted">Ielādē…</p>';
  const r = await fetch("/api/messages", { headers: { "x-admin-key": key } }).catch(() => null);
  const j = r ? await r.json().catch(() => ({})) : {};
  if (!r || !r.ok) { box.innerHTML = `<p class="empty">${esc(j.error || "Neizdevās ielādēt")}</p>`; return; }
  const ms = j.messages || [];
  box.innerHTML = ms.length ? `<p class="muted">${pl(ms.length, "ziņa", "ziņas")}</p>` + ms.map((m) => `<div class="amsg">
      <div class="amsg-h"><b>${esc(m.topic || "Ziņa")}</b><span class="muted">${esc(new Date(m.at).toLocaleString("lv-LV"))}${m.country ? ` · ${esc(m.country)}` : ""}</span></div>
      <div class="amsg-who">${esc([m.name, m.company].filter(Boolean).join(", ") || "—")} · <b>${esc(m.contact)}</b></div>
      <p class="amsg-t">${esc(m.message)}</p>
      <button class="linkbtn" data-del="${esc(m.id)}">Dzēst</button></div>`).join("") : '<p class="empty">Ziņu vēl nav.</p>';
  box.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => {
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Tiešām dzēst? Spied vēlreiz"; return; }
    await fetch(`/api/messages/${encodeURIComponent(b.dataset.del)}`, { method: "DELETE", headers: { "x-admin-key": key } });
    viewAdmin();
  }));
}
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
