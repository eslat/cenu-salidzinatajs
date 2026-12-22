"""Palaid: python -m scraper.run  (no repozitorija saknes).
Savāc cenas no visiem veikaliem un ieraksta site/data/offers.json."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import re
import statistics
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

from .normalize import _GPU_VRAM, MAX_PRICE, MIN_PRICE, MODEL_FNS, brand_of, is_accessory, is_junk, mpn_model
from .details import update_details
from .polish import de_pl
from .shops.registry import SHOPS

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "data" / "offers.json"
HISTORY = ROOT / "site" / "data" / "history.json"
HISTORY_DAYS = 400
OFFER_HISTORY = ROOT / "site" / "data" / "offer-history.json"


def offer_id(url: str) -> str:
    """Īss, stabils piedāvājuma id (FNV-1a 32 bit no URL UTF-8 baitiem, base36) - tāds pats aprēķins ir arī app.js."""
    h = 0x811C9DC5
    for b in url.encode("utf-8"):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    out, digits = "", "0123456789abcdefghijklmnopqrstuvwxyz"
    while True:
        h, r = divmod(h, 36)
        out = digits[r] + out
        if not h:
            return out


def update_offer_history(data: dict, path: Path = OFFER_HISTORY) -> dict:
    """Katra konkrētā piedāvājuma cenu maiņas: {"id": {"2026-12-18": 2277.0, "2026-12-20": 2199.0}}.
    Saglabā tikai dienas, kad cena mainījās (lapa vērtību velk līdz šodienai); pazudušos piedāvājumus izmet."""
    hist = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    day = data["updated_at"][:10]
    out = {}
    for products in data["categories"].values():
        for p in products:
            for o in p["offers"]:
                oid = offer_id(o["url"])
                s = hist.get(oid, {})
                last = s[max(s)] if s else None
                if last != o["price"]:
                    if s and max(s) == day:
                        s[day] = min(s[day], o["price"])
                    else:
                        s[day] = o["price"]
                for old in sorted(s)[:-HISTORY_DAYS]:
                    del s[old]
                out[oid] = s
    path.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return out


def update_history(data: dict, path: Path = HISTORY) -> dict:
    """Katram modelim saglabā dienas zemāko cenu: {"videokartes/rtx-5070-ti": {"2026-12-17": 1705.86}}.
    Videokartēm arī katram atmiņas apjomam atsevišķi: "videokartes/rtx-5060-ti@16"."""
    hist = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    day = data["updated_at"][:10]
    for cat, products in data["categories"].items():
        for p in products:
            series = hist.setdefault(f"{cat}/{p['key']}", {})
            series[day] = min(series.get(day, p["min_price"]), p["min_price"])
            for old in sorted(series)[:-HISTORY_DAYS]:
                del series[old]
            for v in p.get("vrams", []):
                price = min(o["price"] for o in p["offers"] if o.get("vram") == v)
                vs = hist.setdefault(f"{cat}/{p['key']}@{v}", {})
                vs[day] = min(vs.get(day, price), price)
                for old in sorted(vs)[:-HISTORY_DAYS]:
                    del vs[old]
    path.write_text(json.dumps(hist, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return hist


def _mpn_norm(mpn: str | None) -> str | None:
    m = re.sub(r"[^A-Z0-9]", "", (mpn or "").upper())
    return m if len(m) >= 8 else None


_TOK_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9\-./#]{5,}")


def merge_by_title_mpn(products: dict) -> None:
    """Daži veikali nedod ražotāja kodu (MPN), bet tas ir nosaukumā, piem. "Afox Radeon R5 240 (AFR7240-4096D3L4-V3)".
    Ja nosaukumā ir kods, kas citos veikalos ir zināms, piedāvājumu pievieno tam pašam produktam."""
    owner: dict[str, dict[str, int]] = {}
    for key, p in products.items():
        for o in p["offers"]:
            m = _mpn_norm(o.get("mpn"))
            if m:
                owner.setdefault(m, {}).setdefault(key, 0)
                owner[m][key] += 1
    for key, p in list(products.items()):
        if not (key.startswith("mpn-") or key == slug_key(p)):
            continue  # atpazīts modelis (piem. GPU) - to kārto fix_by_mpn
        keep = []
        for o in p["offers"]:
            if o.get("mpn"):
                keep.append(o)
                continue
            toks = {re.sub(r"[^A-Z0-9]", "", t.upper()) for t in _TOK_RE.findall(o["title"])}
            hits = [owner[t] for t in toks if len(t) >= 7 and re.search(r"\d", t) and re.search(r"[A-Z]", t) and t in owner]
            dest = max(hits[0], key=hits[0].get) if hits else key
            if dest != key and dest in products:
                products[dest]["offers"].append(o)
            else:
                keep.append(o)
        p["offers"] = keep
    for key in [k for k, p in products.items() if not p["offers"]]:
        del products[key]


def slug_key(p: dict) -> str:
    from .normalize import slug
    return slug(p["name"])[:80]


_NOISE = set("""box bulk retail white black balts balta melns melna grey gray pelēks silver sudraba red blue zils sarkans pink green zaļš
fan ventilators ventilator ventilatoru ventilatora korpusa case dzesētājs dzesētāja cooler cpu procesora procesoram pc datora datoram computer
monitors monitor monitori portatīvais dators laptop notebook klēpjdators mātesplate pamatplate mainboard motherboard
ssd hdd disks disk drive cietais ārējais external portable usb zibatmiņa pendrive flash
rūteris router maršrutētājs mikrofons microphone kamera webcam web camera tīmekļa
austiņas headset spēļu gaming pele mouse klaviatūra keyboard paliktnis pad krēsls chair vr brilles
kabelis cable adapteris adapter un and with ar ir for priekš the edition new jauns
""".split())
_UNIT = re.compile(r"^\d+(?:[.,]\d+)?(?:mm|cm|v|w|hz|gb|tb|mb|rpm|db|dba|m|ms|in|inch|collas|gab|pcs|pack)$")
_SPEC = [("cap", re.compile(r"\b(\d+(?:[.,]\d+)?)\s?(TB|GB)\b", re.I)), ("mm", re.compile(r"\b(\d{2,3})\s?mm\b", re.I)),
         ("w", re.compile(r"\b(\d{2,4})\s?W\b")), ("inch", re.compile(r"\b(\d{2}(?:[.,]\d)?)\s?(?:\"|”|''|collu|inch)", re.I)),
         ("ddr", re.compile(r"\bDDR([2-5])\b", re.I)), ("pack", re.compile(r"\b([2-9])\s?(?:-?pack|gab\.?|pcs|x\b)|\b(triple|dual|twin)\s?pack", re.I)),
         ("hz", re.compile(r"\b(\d{2,3})\s?Hz\b", re.I)), ("g", re.compile(r"\b(\d+(?:[.,]\d+)?)\s?g\b(?!b)", re.I)),
         ("thick", re.compile(r"\b(\d[.,]\d{1,2})\s?mm\b", re.I))]


def _loose_key(title, brand, mpn=None):
    t = re.sub(r"\(.*?\)|\[.*?\]", " ", title)
    t = re.sub(r"(\d)\s+(mm|cm|v|w|hz|gb|tb|mb|rpm|db|m|ms)\b", r"\1\2", t, flags=re.I)
    bw = {w.lower() for w in re.findall(r"\w+", brand or "")}
    toks = set()
    for w in re.split(r"[\s,|/;:*]+", t.lower()):
        w = w.strip(".-–—'\"”")
        if not w or w in _NOISE or w in bw or _UNIT.match(w):
            continue
        toks.add(w)
    if not any(re.search(r"\d", x) and re.search(r"[a-z]", x) for x in toks):
        return None
    return frozenset(toks)


def _spec_sig(title):
    out = {}
    for k, rx in _SPEC:
        mm = rx.search(title)
        if mm:
            v = (mm.group(1) or mm.group(2) or "").lower()
            if k == "cap":
                v = str(int(float(v.replace(",", ".")) * (1000 if mm.group(2).upper() == "TB" else 1)))
            out[k] = v
    return out


_GENERIC_TOK = re.compile(r"^(?:m\.2|ddr\d\w*|pcie\w*|gen\d|usb[\w.-]*|type-?c|\d+x\d*|x\d+|cl\d+|\d+(?:mhz|mt|mts|dpi|cfm|ms|mah)|80\+?plus|wi-?fi\d\w*|w1[01]\w*|win\d+|sas-?\d|sata\w*"
                          r"|\d+[gk]|v\d|g\d|\d+%|nvme|rgb|argb|\d+(?:\.\d)?|[a-z]\d|\d[a-z]|am\d|lga\d+|s?am\d|\d+-pin|\d+pin\w*|ax\d+|ac\d+|be\d+|\d{4}p|\d+hz|h\d{3}|[abhxz]\d{3}[a-z]?|atx\d*v?|eps\d*v?)$")
# portatīvajiem un spēļu datoriem viens modelis ir daudzās konfigurācijās (RAM, disks) - tos neapvieno
LOOSE_SKIP = {"videokartes", "procesori", "konsoles", "speles", "portativie-datori", "spelu-datori"}


def merge_loose(products: dict, cat: str) -> None:
    """Visās kategorijās: viena ražotāja kartītes ar vienādu modeļa nosaukumu (bez krāsām, iepakojuma, kategorijas vārdiem),
    piem. "Xilence Box XF031", "White Box 40 mm XF031" un "Xilence 12V XF031", apvieno vienā kartītē.
    Neapvieno, ja atšķiras apjoms, izmērs, jauda, DDR paaudze, gabalu skaits u.c."""
    if cat in LOOSE_SKIP:
        return
    from collections import Counter
    info = {}
    df = Counter()
    for key, p in products.items():
        brands = Counter(o.get("brand") for o in p["offers"] if o.get("brand"))
        if not brands:
            continue
        b = brands.most_common(1)[0][0]
        keys = set()
        for o in p["offers"]:
            if o["title"].count("|") >= 3 or o["title"].count(" - ") >= 3:
                continue  # garie tehniskie apraksti (Multicore) – ne modeļa nosaukums
            k = _loose_key(o["title"], b, o.get("mpn"))
            if k:
                keys.add(k)
        sig: dict[str, set] = {}
        for o in p["offers"]:
            for sk, v in _spec_sig(o["title"]).items():
                sig.setdefault(sk, set()).add(v)
        info[key] = (b, keys, sig)
        for t in {t for k in keys for t in k}:
            df[t] += 1
    groups: dict = {}
    for key, (b, keys, _) in info.items():
        for k in keys:
            strong = [t for t in k if re.search(r"\d", t) and re.search(r"[a-z]", t) and len(t) >= 4 and not _GENERIC_TOK.match(t) and df[t] <= 8]
            if strong:
                groups.setdefault((b, k), []).append(key)
    parent = {k: k for k in info}

    def find(k):
        while parent[k] != k:
            parent[k] = parent[parent[k]]
            k = parent[k]
        return k
    gsig = {k: {sk: set(v) for sk, v in info[k][2].items()} for k in info}

    def clash(a, b):
        if a.startswith("mb-") and b.startswith("mb-") and a.endswith("ddr4") != b.endswith("ddr4"):
            return True
        sa, sb = gsig[a], gsig[b]
        return any(sk in sb and not (sa[sk] & sb[sk]) for sk in sa)
    for keys in groups.values():
        for other in keys[1:]:
            a, b = find(keys[0]), find(other)
            if a == b or clash(a, b):
                continue
            big, small = (a, b) if len(products[a]["offers"]) >= len(products[b]["offers"]) else (b, a)
            parent[small] = big
            for sk, v in gsig[small].items():
                gsig[big].setdefault(sk, set()).update(v)
    for key in list(products):
        if key in parent and find(key) != key:
            products[find(key)]["offers"].extend(products.pop(key)["offers"])


def merge_platformless(products: dict) -> None:
    """Spēle bez platformas nosaukumā ("Rockstar Games Grand Theft Auto VI") pievienojas tai pašai spēlei ar platformu,
    ja tāda ir tieši viena (citādi nevar zināt, PS5 vai Xbox – paliek atsevišķi)."""
    for key in [k for k in products if k.startswith("game-") and "--" not in k]:
        hits = [k for k in products if k.startswith(key + "--")]
        if len(hits) == 1:
            products[hits[0]]["offers"].extend(products.pop(key)["offers"])


def merge_brandless(products: dict) -> None:
    """Mātesplate bez ražotāja nosaukumā ("PRO H610M-G DDR4", key "mb--proh610mgddr4") pievienojas tai pašai platei ar ražotāju;
    ja tādas nav vai ir vairākas, tā paliek savā kartītē."""
    for key in [k for k in products if k.startswith("mb--")]:
        tail = key[len("mb--"):]
        hits = [k for k in products if k.startswith("mb-") and not k.startswith("mb--") and k.split("-", 2)[2] == tail]
        if len(hits) == 1:
            products[hits[0]]["offers"].extend(products.pop(key)["offers"])


def merge_shared_mpn(products: dict, keep_models: str | None = None) -> None:
    """Ja divās kartītēs ir piedāvājumi ar vienu un to pašu ražotāja kodu, tā ir viena prece - apvieno (lielākā paliek).
    keep_models: atpazītu modeļu prefikss (piem. "mb-") - divas atpazītas kartītes neapvieno, ja viena ir DDR4, otra nav."""
    parent = {k: k for k in products}

    def find(k):
        while parent[k] != k:
            parent[k] = parent[parent[k]]
            k = parent[k]
        return k
    seen: dict[str, str] = {}
    for key, p in products.items():
        for o in p["offers"]:
            m = _mpn_norm(o.get("mpn"))
            if not m:
                continue
            if m in seen:
                a, b = find(seen[m]), find(key)
                # DDR4 un DDR5 versija ir dažādas plates, pat ja veikals tām ierakstījis vienu kodu
                if keep_models and a.startswith(keep_models) and b.startswith(keep_models) and a.endswith("ddr4") != b.endswith("ddr4"):
                    continue
                if a != b:
                    big, small = (a, b) if len(products[a]["offers"]) >= len(products[b]["offers"]) else (b, a)
                    parent[small] = big
            else:
                seen[m] = key
    for key in list(products):
        root = find(key)
        if root != key:
            products[root]["offers"].extend(products.pop(key)["offers"])


def fix_by_mpn(products: dict) -> None:
    """Veikali dažreiz nosaukumā kļūdās (piem. "RTX 5070 ... 16GB", bet ražotāja kods NE7507T... ir 5070 Ti).
    Ja tas pats ražotāja kods citos veikalos ir pie cita modeļa ar vismaz divreiz vairāk 'balsu', piedāvājumu pārceļ.
    Piedāvājums, kura nosaukumā modelis un atmiņa nesaskan, balso ar pusi svara."""
    votes: dict[str, dict[str, float]] = {}
    for key, p in products.items():
        for o in p["offers"]:
            m = _mpn_norm(o.get("mpn"))
            if m:
                votes.setdefault(m, {}).setdefault(key, 0.0)
                # "mpn-..." grupas (modelis nav atpazīts) nebalso - tās vienmēr pievienojas atpazītam modelim
                votes[m][key] += 0.0 if key.startswith("mpn-") else 0.5 if o.get("_doubtful") else 1.0
    for key, p in list(products.items()):
        keep = []
        for o in p["offers"]:
            v = votes.get(_mpn_norm(o.get("mpn")) or "", {})
            best = max(v, key=v.get) if v else key
            if best != key and v[best] > 0 and v[best] >= 2 * v.get(key, 0):  # pārceļ tikai ar skaidru pārsvaru
                o.pop("vram", None)
                products[best]["offers"].append(o)
            else:
                keep.append(o)
        p["offers"] = keep
    for key in [k for k, p in products.items() if not p["offers"]]:
        del products[key]
    for p in products.values():
        for o in p["offers"]:
            o.pop("_doubtful", None)


def fill_vram(p: dict) -> None:
    """Ja visiem piedāvājumiem ar zināmu atmiņu tā ir viena (piem. RTX 5060 = 8 GB), to pieliek arī pārējiem."""
    vals = sorted({o["vram"] for o in p["offers"] if o.get("vram")})
    official = _GPU_VRAM.get(p["key"])
    if official and len(official) == 1:
        vals = list(official)
    if len(vals) == 1:
        for o in p["offers"]:
            o["vram"] = vals[0]
    if vals:
        p["vrams"] = vals


# elektronika: piederumi (aizsargstikli, maciņi) mēdz saukties tieši kā telefons, piem. "Samsung Galaxy S26 Ultra" par 16 €
ELEC_CATS = {"telefoni", "plansetdatori", "televizori", "viedpulksteni", "austinas", "skalruni", "printeri", "fotokameras", "power-bank"}
_TOK = re.compile(r"[a-z0-9]+")


def drop_price_outliers(products: dict) -> list[str]:
    """Izmet piedāvājumus, kas ir aizdomīgi lēti salīdzinājumā ar to pašu modeli (citiem veikaliem vai pilnāku nosaukumu)."""
    dropped = []
    # 1) vienā produktā: piedāvājums < 35% no mediānas (vismaz 3 piedāvājumi)
    for p in products.values():
        if len(p["offers"]) >= 3:
            m = statistics.median(o["price"] for o in p["offers"])
            keep = [o for o in p["offers"] if o["price"] >= 0.35 * m]
            dropped += [f'{o["title"]} ({o["price"]})' for o in p["offers"] if o["price"] < 0.35 * m]
            p["offers"] = keep
    # 2) produkts, kura nosaukuma vārdi visi ir citos (pilnākos) nosaukumos, bet cena < 25% no to mediānas
    toks = {k: set(_TOK.findall(p["name"].lower())) for k, p in products.items()}
    low = {k: min(o["price"] for o in p["offers"]) for k, p in products.items() if p["offers"]}
    for k, t in toks.items():
        if len(t) < 3 or k not in low:
            continue
        sib = [low[q] for q, tq in toks.items() if q != k and q in low and t < tq]
        if len(sib) >= 2 and low[k] < 0.25 * statistics.median(sib):
            dropped += [f'{o["title"]} ({o["price"]})' for o in products[k]["offers"]]
            products[k]["offers"] = []
    for k in [k for k, p in products.items() if not p["offers"]]:
        del products[k]
    return dropped


def build(raw: dict[str, list[dict]], shops_meta: dict) -> dict:
    """raw: {kategorija: [piedāvājumi ar 'shop']} -> grupēts pēc modeļa."""
    categories = {}
    for cat, offers in raw.items():
        fn = MODEL_FNS.get(cat)
        products = {}
        seen_urls = set()
        for o in offers:
            if o["url"] in seen_urls:  # rotācijā paturēts piedāvājums var atkārtoties ar svaigi pārvietoto
                continue
            seen_urls.add(o["url"])
            if is_junk(o["title"], cat) or not MIN_PRICE.get(cat, 0) < o["price"] <= MAX_PRICE.get(cat, float("inf")):
                continue
            src = o.pop("model_hint", None) or o["title"]
            # mātesplates: DDR4 versiju dažreiz norāda tikai ražotāja kods (MPN), piem. "PROH610M-GDDR4"
            if cat == "matesplates" and not re.search(r"ddr|\bD[45]\b", src, re.I) and re.search(r"DDR4|\bD4\b", o.get("mpn") or "", re.I):
                src += " DDR4"
            model = (fn(re.sub(r"[™®]", "", src)) if fn else None) or mpn_model(o["title"], o.get("mpn"))
            if not model:
                continue
            o["title"] = de_pl(o["title"])  # poļu vārdi -> latviski (neiztulkotie izmesti)
            p = products.setdefault(model["key"], {"key": model["key"], "name": de_pl(model["name"]), "offers": []})
            if model.get("vram"):
                o["vram"] = model["vram"]
            b = brand_of(o["title"], o.get("url"))
            if b:
                o["brand"] = b
            if model.get("doubtful"):
                o["_doubtful"] = True
            p["offers"].append(o)
        if cat == "matesplates":
            merge_brandless(products)
        if cat == "speles":
            merge_platformless(products)
        merge_by_title_mpn(products)
        if cat not in ("videokartes", "procesori"):  # tur modeli nosaka nosaukums, kodi mēdz būt kļūdaini
            merge_shared_mpn(products, "mb-" if cat == "matesplates" else None)
        fix_by_mpn(products)
        merge_loose(products, cat)
        if cat in ELEC_CATS:
            for t in drop_price_outliers(products):
                print(f"  [{cat}] aizdomīgi lēts, izmests: {t}")
        for p in products.values():
            # nenopērkamie (piem. "Pieejams tikai veikalā") aiz nopērkamajiem un "lētākajā" cenā neskaitās
            p["offers"].sort(key=lambda o: (bool(o.get("retail_only")), o["price"]))
            p["min_price"] = p["offers"][0]["price"]
            p["shop_count"] = len({o["shop"] for o in p["offers"]})
            p["image"] = next((o["image"] for o in p["offers"] if o.get("image")), None)
            fill_vram(p)
        categories[cat] = sorted(products.values(), key=lambda p: p["name"])
    return {
        "updated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "shops": shops_meta,
        "categories": categories,
    }


# lēnās (lielās, retāk mainīgās) kategorijas skrāpē pārmaiņus: vienā palaidienā A grupu, nākamajā B;
# neskrāpētajām paturam iepriekšējā palaidiena piedāvājumus, lai viss palaidiens nebūtu pārāk garš
ROTATION = [
    {"monitori", "portativie-datori", "spelu-datori", "ruteri", "arejie-diski", "spelu-austinas", "spelu-kresli"},
    {"usb-zibatmina", "web-kameras", "mikrofoni", "kabeli-adapteri", "spelu-klaviaturas", "spelu-peles", "pelu-paliktni", "speles", "vr-brilles"},
    # elektronika atsevišķā grupā, lai katrs palaidiens paliek < 30 min
    {"telefoni", "plansetdatori", "televizori", "viedpulksteni", "austinas", "skalruni", "printeri", "fotokameras", "power-bank"},
]
_CARRY_KEYS = ("title", "price", "url", "shop_sku", "in_stock", "image", "image_fb", "mpn", "shop", "retail_only", "miss")
MAX_MISS = 4  # cik palaidienus pēc kārtas paturam veikala preces, ja tā saraksts atnāk tukšs vai aprauts


def keep_missing(shop_id: str, cat: str, items: list[dict], before: list[dict]) -> int:
    """Ja veikals atdod krietni mazāk preču nekā iepriekš (kļūme, aprauts saraksts), trūkstošās uz laiku patur.
    Atgriež paturēto skaitu; items tiek papildināts."""
    if len(before) < 10:
        return 0
    good = sum(1 for o in items if not is_junk(o["title"], cat))
    if good >= 0.7 * len(before):
        return 0
    have = {o["url"] for o in items}
    kept = [{**o, "miss": o.get("miss", 0) + 1} for o in before if o["url"] not in have and o.get("miss", 0) < MAX_MISS]
    items.extend(kept)
    return len(kept)


def previous_offers(path: Path = OUT) -> tuple[int, dict]:
    """Iepriekšējā offers.json: rotācijas numurs un {(veikals, kategorija): [piedāvājumi]}."""
    try:
        prev = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return -1, {}
    hosts = {c.id: urlparse(c.base_url).netloc.removeprefix("www.") for c in SHOPS}
    out: dict = {}
    seen = set()
    for cat, products in prev.get("categories", {}).items():
        for p in products:
            for o in p["offers"]:
                # sabojāts ieraksts (saite ved uz citu veikalu) vai dublikāts – nepaturam
                if not urlparse(o["url"]).netloc.endswith(hosts.get(o.get("shop"), "?")) or (cat, o["url"]) in seen:
                    continue
                seen.add((cat, o["url"]))
                out.setdefault((o.get("shop"), cat), []).append({k: o[k] for k in _CARRY_KEYS if k in o})
    return int(prev.get("rotation", -1)), out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--category", action="append", help="piem. videokartes (noklusēti visas)")
    args = ap.parse_args()

    raw: dict[str, list[dict]] = {}
    shops_meta, shops = {}, {}
    prev_rot, prev = previous_offers()
    rot = (prev_rot + 1) % len(ROTATION)
    skip = set().union(*(g for i, g in enumerate(ROTATION) if i != rot)) if not args.category else set()
    for cls in SHOPS:
        shop = cls()
        shops[shop.id] = shop
        shops_meta[shop.id] = {"name": shop.name, "url": shop.base_url}

    # veikali paralēli (katram savs pieprasījumu ritms ar pauzi), lai viss palaidiens < 30 min
    def scrape_shop(shop):
        got, log = {}, []
        for cat in args.category or list(shop.categories):
            if cat in skip and prev.get((shop.id, cat)):
                got[cat] = [dict(o) for o in prev[(shop.id, cat)]]
                log.append(f"[{shop.id}] {cat}: šoreiz izlaists, paturēti {len(got[cat])} iepriekšējie")
                continue
            log.append(f"[{shop.id}] {cat} ...")
            try:
                items = shop.scrape_category(cat)
            except Exception as e:  # viens veikals nedrīkst salauzt visu
                log.append(f"  KĻŪDA: {e}")
                items = []
            log.append(f"  atrasti {len(items)} piedāvājumi")
            for i in items:
                i["shop"] = shop.id
            kept = keep_missing(shop.id, cat, items, prev.get((shop.id, cat), []))
            if kept:
                log.append(f"  saraksts nepilnīgs – uz laiku paturēti {kept} iepriekšējie")
            got[cat] = items
        return got, log

    with ThreadPoolExecutor(max_workers=max(1, len(shops))) as ex:
        results = list(ex.map(scrape_shop, shops.values()))
    for got, log in results:
        print("\n".join(log), flush=True)
        for cat, items in got.items():
            raw.setdefault(cat, []).extend(items)

    # konsoļu sarakstos iejukuši aksesuāri (maciņi, stikli, pultis) – pārliek uz "Konsoļu aksesuāri"
    # (lēta "Switch 2 / PS5 / Xbox Series" prece nav konsole, bet piederums)
    def acc_of(o):
        return is_accessory(o["title"]) or (o["price"] < 90 and re.search(r"switch|ps5|playstation 5|xbox series", o["title"], re.I))
    acc = [o for o in raw.get("konsoles", []) if acc_of(o)]
    if acc:
        raw.setdefault("konsolu-aksesuari", []).extend(acc)
        raw["konsoles"] = [o for o in raw["konsoles"] if not acc_of(o)]

    # pultis un stūres no aksesuāru sarakstiem – uz atsevišķu kategoriju "Spēļu pultis un stūres"
    pad = re.compile(r"controller|kontrolier|gamepad|dualsense|dualshock|joy-?con|\bpults\b|stūre|racing wheel|\bwheel\b|joystick|fight ?stick|arcade stick|hotas|shifter|pedals?\b|pedāļ", re.I)
    notpad = re.compile(r"lādē|charg|stacij|station|dock|etui|\bcase\b|maciņ|soma|uzlīm|skin|thumb|\bgrips?\b|kabelis|cable|turētāj|holder|stand\b|statīv|cover|vāciņ|baterij|battery|\bmAh\b|mount|aizsarg|protect|aksesuār|accessor", re.I)
    pads = [o for o in raw.get("konsolu-aksesuari", []) if pad.search(o["title"]) and not notpad.search(o["title"])]
    if pads:
        raw.setdefault("spelu-pultis", []).extend(pads)
        raw["konsolu-aksesuari"] = [o for o in raw["konsolu-aksesuari"] if o not in pads]

    # VR brilles (piem. PlayStation VR2) no konsoļu sarakstiem – uz "VR brilles"
    vr = re.compile(r"\bvr\s?2\b|playstation vr|virtuālās realitātes brilles|\bquest\s?(?:2|3s?|pro)\b|vive (?:focus|pro|xr|cosmos)|pico 4", re.I)
    notvr = re.compile(r"lādē|charg|stacij|station|dock|\bcase\b|maciņ|soma|\bbag\b|turētāj|holder|stand\b|statīv|cover|vāciņ|kabelis|cable|adapter|strap|siksn|lens|lēc|grip|controller|kontrolier|sense|aizsarg|protect|battery|baterij|facial|interface|\bspēle\b|\bgame\b", re.I)
    for src in ("konsolu-aksesuari", "konsoles"):
        hs = [o for o in raw.get(src, []) if vr.search(o["title"]) and not notvr.search(o["title"])]
        if hs:
            raw.setdefault("vr-brilles", []).extend(hs)
            raw[src] = [o for o in raw[src] if o not in hs]

    if not any(raw.values()):
        print("Nekas netika savākts - offers.json netiek pārrakstīts.")
        return 1
    data = build(raw, shops_meta)
    data["rotation"] = rot
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    update_history(data)
    update_offer_history(data)
    print(f"Saglabāts {OUT}")
    if "videokartes" in data["categories"] or "dzesetaji" in data["categories"]:
        print("Videokaršu un dzesētāju parametri no preču lapām ...")
        try:
            update_details(data, shops)
        except Exception as e:  # parametri nav obligāti - cenas jau saglabātas
            print(f"  detaļu KĻŪDA: {e}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
