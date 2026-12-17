"""Palaid: python -m scraper.run  (no repozitorija saknes).
Savāc cenas no visiem veikaliem un ieraksta site/data/offers.json."""
import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

from .normalize import MODEL_FNS, is_junk, mpn_model
from .shops.registry import SHOPS

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "data" / "offers.json"
HISTORY = ROOT / "site" / "data" / "history.json"
HISTORY_DAYS = 400


def update_history(data: dict, path: Path = HISTORY) -> dict:
    """Katram modelim saglabā dienas zemāko cenu: {"videokartes/rtx-5070-ti-16gb": {"2026-12-17": 1705.86}}."""
    hist = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    day = data["updated_at"][:10]
    for cat, products in data["categories"].items():
        for p in products:
            series = hist.setdefault(f"{cat}/{p['key']}", {})
            series[day] = min(series.get(day, p["min_price"]), p["min_price"])
            for old in sorted(series)[:-HISTORY_DAYS]:
                del series[old]
    path.write_text(json.dumps(hist, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return hist


def build(raw: dict[str, list[dict]], shops_meta: dict) -> dict:
    """raw: {kategorija: [piedāvājumi ar 'shop']} -> grupēts pēc modeļa."""
    categories = {}
    for cat, offers in raw.items():
        fn = MODEL_FNS.get(cat)
        products = {}
        for o in offers:
            if is_junk(o["title"], cat):
                continue
            model = (fn(o.pop("model_hint", None) or o["title"]) if fn else None) or mpn_model(o["title"], o.get("mpn"))
            if not model:
                continue
            p = products.setdefault(model["key"], {"key": model["key"], "name": model["name"], "offers": []})
            p["offers"].append(o)
        for p in products.values():
            p["offers"].sort(key=lambda o: o["price"])
            p["min_price"] = p["offers"][0]["price"]
            p["shop_count"] = len({o["shop"] for o in p["offers"]})
            p["image"] = next((o["image"] for o in p["offers"] if o.get("image")), None)
        categories[cat] = sorted(products.values(), key=lambda p: p["name"])
    return {
        "updated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "shops": shops_meta,
        "categories": categories,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--category", action="append", help="piem. videokartes (noklusēti visas)")
    args = ap.parse_args()

    raw: dict[str, list[dict]] = {}
    shops_meta = {}
    for cls in SHOPS:
        shop = cls()
        shops_meta[shop.id] = {"name": shop.name, "url": shop.base_url}
        for cat in args.category or list(shop.categories):
            print(f"[{shop.id}] {cat} ...")
            try:
                items = shop.scrape_category(cat)
            except Exception as e:  # viens veikals nedrīkst salauzt visu
                print(f"  KĻŪDA: {e}")
                continue
            print(f"  atrasti {len(items)} piedāvājumi")
            for i in items:
                i["shop"] = shop.id
            raw.setdefault(cat, []).extend(items)

    if not any(raw.values()):
        print("Nekas netika savākts - offers.json netiek pārrakstīts.")
        return 1
    data = build(raw, shops_meta)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    update_history(data)
    print(f"Saglabāts {OUT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
