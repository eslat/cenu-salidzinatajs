import re
from urllib.parse import unquote_plus

from bs4 import BeautifulSoup

from ..normalize import parse_price
from .base import Shop

_PID = re.compile(r"/p/products/(\d+)/")


class M79(Shop):
    """m79.lv — robots.txt aizliedz tikai /app/ un /public/. Saraksts: a.card_img_and_title + .card_price .now."""

    id = "m79"
    name = "M79.lv"
    base_url = "https://www.m79.lv"
    categories = {
        "videokartes": "https://www.m79.lv/c/category/Videokartes",
        "procesori": "https://www.m79.lv/c/category/Procesori",
        "operativa-atmina": "https://www.m79.lv/c/category/Operativa+atmina+(RAM)",
        "ssd": "https://www.m79.lv/c/category/SSD+diski",
        "matesplates": "https://www.m79.lv/c/category/Matesplates",
        "barosanas-bloki": "https://www.m79.lv/c/category/Barosanas+bloki+(PSU)",
        "korpusi": "https://www.m79.lv/c/category/Datoru+korpusi",
        "dzesetaji": "https://www.m79.lv/c/category/Datoru+dzesetaji",
        "hdd": "https://www.m79.lv/c/category/Cietie+diski+(HDD)",
        "diskdzini": "https://www.m79.lv/c/category/Diskdzini+(Blu-Ray,+CD,+DVD)",
        "termopasta": "https://www.m79.lv/c/category/Termopasta+datoram",
        "portativie-datori": "https://www.m79.lv/c/category/Laptopi=portativie+datori",
        "telefoni": "https://www.m79.lv/c/category/Viedtalruni",
        "plansetdatori": "https://www.m79.lv/c/category/Plansetdatori",
        "televizori": "https://www.m79.lv/c/category/Televizori",
        "viedpulksteni": "https://www.m79.lv/c/category/Viedpulksteni+un+sporta+pulksteni",
        "austinas": "https://www.m79.lv/c/category/Austinas+un+brivroku+komplekti",
        "fotokameras": "https://www.m79.lv/c/category/Digitalas+kameras",
        "power-bank": "https://www.m79.lv/c/category/Arejie+akumulatori",
    }

    def page_url(self, first_url: str, page: int) -> str:
        return first_url if page == 1 else f"{first_url}?page={page}"

    @staticmethod
    def _mpn(href: str) -> str | None:
        # /p/products/119359/Videokartes/GIGABYTE/GV-N507TGAMING+OC-16GD+1.0 -> "GV-N507TGAMING OC-16GD 1.0"
        parts = href.split("?")[0].rstrip("/").split("/")
        return unquote_plus(parts[-1]).replace("=", "/").strip() or None if len(parts) >= 6 else None

    def parse_listing(self, html: str) -> list[dict]:
        soup = BeautifulSoup(html, "html.parser")
        out, seen = [], set()
        for a in soup.select("a.card_img_and_title[href]"):
            m = _PID.search(a["href"])
            if not m or m.group(1) in seen:
                continue
            box = a.parent
            while box is not None and not box.select_one(".card_price .now"):
                box = box.parent
            if box is None:
                continue
            price = parse_price(box.select_one(".card_price .now").get_text("", strip=True))
            title_el = a.select_one(".card_title")
            if not price or not title_el:
                continue
            seen.add(m.group(1))
            title = re.sub(r"\s*(\.\.\.|…)\s*$", "", title_el.get_text(" ", strip=True))
            title = re.sub(r"^_\d+\s+", "", title)  # piem. "_8184869 ASUS Turbo ..."
            details = " ".join(d.get_text(" ", strip=True) for d in box.select(".card_details"))
            fig = a.select_one("figure.card_img") or a.select_one("figure")
            avail = box.select_one(".card_availability")
            details = re.sub(r"\s+", " ", details)
            out.append({
                "title": title,
                "model_hint": f"{details} | {title}" if details else title,
                "price": price,
                "url": self.absolute(a["href"]),
                "shop_sku": m.group(1),
                "in_stock": bool(avail and "green" in (avail.get("class") or [])),
                "image": (fig.get("data-src-bg") or fig.get("data-src-bg-fallback")) if fig else None,
                # pic_500x500 dažām precēm neeksistē; lapa tad izmanto oriģinālo bildi
                "image_fb": fig.get("data-src-bg-fallback") if fig else None,
                "mpn": self._mpn(a["href"]),
            })
        return out
