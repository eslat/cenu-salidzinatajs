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
        "procesori": ["https://www.dateks.lv/cenas/procesori-amd", "https://www.dateks.lv/cenas/procesori-intel"],
        "operativa-atmina": "https://www.dateks.lv/cenas/atmina-ram",
        "ssd": "https://www.dateks.lv/cenas/cietie-diski-ssd",
        "matesplates": ["https://www.dateks.lv/cenas/sistemplates-amd-procesoriem", "https://www.dateks.lv/cenas/sistemplates-intel-procesoriem"],
        "barosanas-bloki": "https://www.dateks.lv/cenas/psu-barosanas-bloki",
        "korpusi": "https://www.dateks.lv/cenas/korpusi",
        "dzesetaji": ["https://www.dateks.lv/cenas/procesoru-gaisa-dzesetaji", "https://www.dateks.lv/cenas/procesoru-udens-dzesetaji-aio", "https://www.dateks.lv/cenas/ventilatori"],
        "hdd": ["https://www.dateks.lv/cenas/cietie-diski-hdd-3-5", "https://www.dateks.lv/cenas/cietie-diski-hdd-2-5"],
        "skanas-kartes": "https://www.dateks.lv/cenas/skanas-kartes",
        "diskdzini": ["https://www.dateks.lv/cenas/dvd-rw-bd-r", "https://www.dateks.lv/cenas/external-dvd-rw"],
        "termopasta": "https://www.dateks.lv/cenas/termopasta",
        "konsoles": "https://www.dateks.lv/cenas/spelu-konsoles",
        "konsolu-aksesuari": "https://www.dateks.lv/cenas/aksesuari-spelu-konsolem",
        "spelu-pultis": "https://www.dateks.lv/cenas/spelu-kontrolieri",
        "speles": "https://www.dateks.lv/cenas/speles",
        "spelu-austinas": "https://www.dateks.lv/cenas/austinas",
        "spelu-klaviaturas": "https://www.dateks.lv/cenas/klaviaturas",
        "spelu-peles": "https://www.dateks.lv/cenas/peles",
        "pelu-paliktni": "https://www.dateks.lv/cenas/pelu-paliktni",
        "spelu-kresli": "https://www.dateks.lv/cenas/datorkresli",
        "vr-brilles": "https://www.dateks.lv/cenas/virtuala-realitate",
        "monitori": "https://www.dateks.lv/cenas/lcd-monitori",
        "portativie-datori": "https://www.dateks.lv/cenas/portativie-datori",
        "spelu-datori": "https://www.dateks.lv/cenas/personalie-datori",
        "ruteri": "https://www.dateks.lv/cenas/marsrutetaji",
        "arejie-diski": ["https://www.dateks.lv/cenas/external-ssd", "https://www.dateks.lv/cenas/external-hdd"],
        "usb-zibatmina": "https://www.dateks.lv/cenas/usb-flash-diski",
        "web-kameras": "https://www.dateks.lv/cenas/webkameras",
        "mikrofoni": "https://www.dateks.lv/cenas/mikrofoni",
        "kabeli-adapteri": ["https://www.dateks.lv/cenas/kabeli", "https://www.dateks.lv/cenas/adapteri"],
        "telefoni": "https://www.dateks.lv/cenas/viedtalruni",
        "plansetdatori": "https://www.dateks.lv/cenas/plansetdatori",
        "televizori": "https://www.dateks.lv/cenas/televizori",
        "viedpulksteni": "https://www.dateks.lv/cenas/fitnesa-pulksteni-un-aproces",
        "austinas": "https://www.dateks.lv/cenas/austinas",
        "skalruni": "https://www.dateks.lv/cenas/skalruni",
        "printeri": "https://www.dateks.lv/cenas/tintes-un-lazera-printeri",
        "fotokameras": "https://www.dateks.lv/cenas/digitalas-kameras",
        "power-bank": "https://www.dateks.lv/cenas/power-bank",
    }

    def page_url(self, first_url: str, page: int) -> str:
        # 1. lapa = /cenas/videokartes, 2. lapa = /cenas/videokartes/pg/1 ...
        return first_url if page == 1 else f"{first_url}/pg/{page - 1}"

    @staticmethod
    def _mpn(card) -> str | None:
        el = card.find(string=re.compile(r"Preces kods:"))
        if not el:
            return None
        return el.split("Preces kods:", 1)[1].strip() or None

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
                "mpn": self._mpn(card),
            })
        return out
