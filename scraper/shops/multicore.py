import json
import re

from .base import Shop

_LD = re.compile(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', re.S)


class Multicore(Shop):
    """multicore.lv — robots.txt: Allow: /catalog/. Saraksta lapās ir schema.org ItemList (JSON-LD)."""

    id = "multicore"
    name = "Multicore.lv"
    base_url = "https://multicore.lv"
    max_pages = 40
    categories = {
        "videokartes": "https://multicore.lv/catalog/Video_Cards",
        "procesori": "https://multicore.lv/catalog/CPU",
        "operativa-atmina": "https://multicore.lv/catalog/Memory_DIMM",
        "ssd": ["https://multicore.lv/catalog/SSD_M2", "https://multicore.lv/catalog/SSD_SATA"],
        "matesplates": ["https://multicore.lv/catalog/Mainboards_for_AMD_CPUs", "https://multicore.lv/catalog/Mainboards_for_Intel_CPUs"],
        "barosanas-bloki": ["https://multicore.lv/catalog/Desktop_PC_PSU", "https://multicore.lv/catalog/Desktop_Computer_PSU"],
        "korpusi": "https://multicore.lv/catalog/Cases",
        "dzesetaji": ["https://multicore.lv/catalog/CPU_Coolers", "https://multicore.lv/catalog/System_and_VGA_Coolers"],
        "hdd": "https://multicore.lv/catalog/HDD_Desktop_SATA",
        "diskdzini": "https://multicore.lv/catalog/Optical_Disk_Drives",
        "konsolu-aksesuari": "https://multicore.lv/catalog/Gaming_Accessories",
        "spelu-pultis": "https://multicore.lv/catalog/Gaming_Controllers",
        "printeri": ["https://multicore.lv/catalog/Inkjet_Printers", "https://multicore.lv/catalog/Laser_Printers"],
    }

    def page_url(self, first_url: str, page: int) -> str:
        return first_url if page == 1 else f"{first_url}?page={page}"

    @staticmethod
    def _mpn(url: str) -> str | None:
        # https://multicore.lv/product/100-100001084wof_cpu-amd-... -> 100-100001084WOF
        slug = url.rstrip("/").rsplit("/", 1)[-1]
        return slug.split("_", 1)[0].upper() if "_" in slug else None

    def parse_listing(self, html: str) -> list[dict]:
        out, seen = [], set()
        for m in _LD.finditer(html):
            try:
                data = json.loads(m.group(1))
            except ValueError:
                continue
            for block in data if isinstance(data, list) else [data]:
                if not isinstance(block, dict) or block.get("@type") != "ItemList":
                    continue
                for el in block.get("itemListElement", []):
                    item = el.get("item") or {}
                    offer = item.get("offers") or {}
                    url = item.get("url") or offer.get("url")
                    try:
                        price = round(float(offer.get("price")), 2)
                    except (TypeError, ValueError):
                        continue
                    if not url or not price or url in seen:
                        continue
                    seen.add(url)
                    out.append({
                        "title": (item.get("name") or "").strip(),
                        "price": price,
                        "url": url,
                        "shop_sku": url.rsplit("/", 1)[-1],
                        "in_stock": "InStock" in (offer.get("availability") or ""),
                        "image": item.get("image"),
                        "mpn": self._mpn(url),
                    })
        return out
