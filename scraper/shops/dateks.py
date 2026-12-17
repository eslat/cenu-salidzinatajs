import re

from bs4 import BeautifulSoup

from ..normalize import parse_price
from .base import Shop


class Dateks(Shop):
    id = "dateks"
    name = "Dateks.lv"
    base_url = "https://www.dateks.lv"
    categories = {
        "videokartes": "https://www.dateks.lv/cenas/videokartes",
    }

    def page_url(self, first_url: str, page: int) -> str:
        # 1. lapa = /cenas/videokartes, 2. lapa = /cenas/videokartes/pg/1 ...
        return first_url if page == 1 else f"{first_url}/pg/{page - 1}"

    def parse_listing(self, html: str) -> list[dict]:
        soup = BeautifulSoup(html, "html.parser")
        out, seen = [], set()
        for a in soup.find_all("a", href=re.compile(r"(?:^|dateks\.lv)/cenas/[^/]+/(\d+)-")):
            sku = re.search(r"/(\d+)-", a["href"]).group(1)
            if sku in seen:
                continue
            card = a.parent
            price = None
            for el in card.find_all(["span", "div", "p"]):
                txt = el.get_text(" ", strip=True)
                if "€" in txt and "bez PVN" not in txt and len(txt) < 20:
                    price = parse_price(txt)
                    if price:
                        break
            if not price:
                continue
            seen.add(sku)
            title = a.get("title") or a.get_text(" ", strip=True)
            title = re.sub(r"\s*Ieteicams$", "", title).strip()
            text = card.get_text(" ", strip=True)
            out.append({
                "title": title,
                "price": price,
                "url": self.absolute(a["href"]),
                "shop_sku": sku,
                "in_stock": bool(re.search(r"(Noliktavā|Birojā)\s*>?\d", text)),
            })
        return out
