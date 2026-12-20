"""Palaid: python -m scraper.run  (no repozitorija saknes).
Savāc cenas no visiem veikaliem un ieraksta site/data/offers.json."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import re
from datetime import datetime, timezone
from pathlib import Path

from .normalize import _GPU_VRAM, MAX_PRICE, MIN_PRICE, MODEL_FNS, brand_of, is_accessory, is_junk, mpn_model
from .details import update_details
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


def merge_shared_mpn(products: dict) -> None:
    """Ja divās kartītēs ir piedāvājumi ar vienu un to pašu ražotāja kodu, tā ir viena prece - apvieno (lielākā paliek)."""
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
            model = (fn(re.sub(r"[™®]", "", o.pop("model_hint", None) or o["title"])) if fn else None) or mpn_model(o["title"], o.get("mpn"))
            if not model:
                continue
            p = products.setdefault(model["key"], {"key": model["key"], "name": model["name"], "offers": []})
            if model.get("vram"):
                o["vram"] = model["vram"]
            b = brand_of(o["title"], o.get("url"))
            if b:
                o["brand"] = b
            if model.get("doubtful"):
                o["_doubtful"] = True
            p["offers"].append(o)
        merge_by_title_mpn(products)
        if cat not in ("videokartes", "procesori"):  # tur modeli nosaka nosaukums, kodi mēdz būt kļūdaini
            merge_shared_mpn(products)
        fix_by_mpn(products)
        for p in products.values():
            p["offers"].sort(key=lambda o: o["price"])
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
]
_CARRY_KEYS = ("title", "price", "url", "shop_sku", "in_stock", "image", "image_fb", "mpn", "shop")


def previous_offers(path: Path = OUT) -> tuple[int, dict]:
    """Iepriekšējā offers.json: rotācijas numurs un {(veikals, kategorija): [piedāvājumi]}."""
    try:
        prev = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return -1, {}
    out: dict = {}
    for cat, products in prev.get("categories", {}).items():
        for p in products:
            for o in p["offers"]:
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
                continue
            log.append(f"  atrasti {len(items)} piedāvājumi")
            for i in items:
                i["shop"] = shop.id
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
