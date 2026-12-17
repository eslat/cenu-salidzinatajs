import re

from bs4 import BeautifulSoup

from ..normalize import parse_price
from .base import Shop

_HREF = re.compile(r"/cenas/[^/]+/(\d+)-")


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
        # Struktūra (2026-12): div.prod > div.top > a.imp[href] (div.name[title]) ; div.mid div.price
        soup = BeautifulSoup(html, "html.parser")
        out, seen = [], set()
        for card in soup.select("div.prod"):
            a = card.find("a", href=_HREF)
            price_el = card.select_one(".price")
            if not a or not price_el:
                continue
            sku = a.get("data-id") or _HREF.search(a["href"]).group(1)
            price = parse_price(price_el.get_text(" ", strip=True))
            if not price or sku in seen:
                continue
            seen.add(sku)
            name_el = card.select_one(".name")
            title = (name_el.get("title") if name_el else None) or a.get_text(" ", strip=True)
            text = card.get_text(" ", strip=True)
            img = card.select_one("img[src*='/images/pic/']")
            image = self.absolute(img["src"].replace("/1200/1200/", "/400/400/")) if img else None
            out.append({
                "title": title.strip(),
                "price": price,
                "url": self.absolute(a["href"]),
                "shop_sku": sku,
                "in_stock": bool(re.search(r"(Noliktavā|Birojā)\s*>?\d", text)),
                "image": image,
            })
        return out
