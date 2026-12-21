import re

from bs4 import BeautifulSoup

from ..normalize import parse_price
from .base import Shop

_PRICE = re.compile(r"(\d[\d\s\u00a0]*[.,]\d{2})\s*€")


class BalticData(Shop):
    """balticdata.lv — robots.txt neko neaizliedz. Kartītes: article.product-card[data-product-code]."""

    id = "balticdata"
    name = "BalticData.lv"
    base_url = "https://www.balticdata.lv"
    categories = {
        "videokartes": "https://www.balticdata.lv/lv/datoru-komponentes/videokartes",
        "procesori": "https://www.balticdata.lv/lv/datoru-komponentes/procesori",
        "operativa-atmina": "https://www.balticdata.lv/lv/datoru-komponentes/operativas-atminas-ram",
        "ssd": "https://www.balticdata.lv/lv/datoru-komponentes/ssd-diski",
        "matesplates": "https://www.balticdata.lv/lv/datoru-komponentes/pamatplates",
        "barosanas-bloki": "https://www.balticdata.lv/lv/datoru-komponentes/barosanas-bloki-psu",
        "korpusi": "https://www.balticdata.lv/lv/datoru-komponentes/korpusi",
        "dzesetaji": ["https://www.balticdata.lv/lv/datoru-komponentes/dzesetaji", "https://www.balticdata.lv/lv/datoru-komponentes/korpusa-ventilatori"],
        "hdd": "https://www.balticdata.lv/lv/datoru-komponentes/cietie-diski-hdd",
        "skanas-kartes": "https://www.balticdata.lv/lv/datoru-komponentes/skanas-kartes",
        "diskdzini": "https://www.balticdata.lv/lv/datoru-komponentes/diskdzini-cd-rom-dvd-rom",
        "termopasta": "https://www.balticdata.lv/lv/datoru-komponentes/termopastas-un-termopaliktni-termopadi",
        "konsolu-aksesuari": "https://www.balticdata.lv/lv/spelu-zona/spelu-atributika-aksesuari",
        "spelu-pultis": "https://www.balticdata.lv/lv/spelu-zona/spelu-kontrolieri-sures",
        "spelu-austinas": "https://www.balticdata.lv/lv/spelu-zona/austinas-spelem",
        "spelu-klaviaturas": "https://www.balticdata.lv/lv/spelu-zona/klaviaturas-spelem",
        "spelu-peles": "https://www.balticdata.lv/lv/spelu-zona/datorpeles-spelem",
        "pelu-paliktni": "https://www.balticdata.lv/lv/spelu-zona/pelu-paliktni-spelem",
        "spelu-kresli": "https://www.balticdata.lv/lv/spelu-zona/kresli",
        "vr-brilles": "https://www.balticdata.lv/lv/spelu-zona/vr-brilles",
        "monitori": ["https://www.balticdata.lv/lv/spelu-zona/monitori-spelem", "https://www.balticdata.lv/lv/datortehnika/monitori-un-piederumi"],
        "portativie-datori": ["https://www.balticdata.lv/lv/spelu-zona/portativie-datori-spelem", "https://www.balticdata.lv/lv/datortehnika/portativie-datori"],
        "spelu-datori": "https://www.balticdata.lv/lv/spelu-zona/personalie-datori-spelem",
        "kabeli-adapteri": "https://www.balticdata.lv/lv/kabeli-un-adapteri",
        "telefoni": "https://www.balticdata.lv/lv/mobilie_telefoni_un_viedtalruni/mobilie-telefoni-viedtalruni",
        "plansetdatori": "https://www.balticdata.lv/lv/datortehnika/plansetdatori",
        "televizori": "https://www.balticdata.lv/lv/televizori-un-tv-piederumi/televizori",
        "viedpulksteni": "https://www.balticdata.lv/lv/mobilie_telefoni_un_viedtalruni/viedpulksteni-aproces",
        "austinas": ["https://www.balticdata.lv/lv/mobilie_telefoni_un_viedtalruni/austinas-telefoniem", "https://www.balticdata.lv/lv/audio-foto-video/audio"],
        "skalruni": ["https://www.balticdata.lv/lv/audio-foto-video/audio", "https://www.balticdata.lv/lv/televizori-un-tv-piederumi/soundbars"],
        "printeri": ["https://www.balticdata.lv/lv/biroja-tehnika/lazerprinteri", "https://www.balticdata.lv/lv/biroja-tehnika/tintes-printeri", "https://www.balticdata.lv/lv/biroja-tehnika/multifunkcionalie-printeri"],
        "fotokameras": "https://www.balticdata.lv/lv/audio-foto-video/foto-sporta-kameras",
        "power-bank": "https://www.balticdata.lv/lv/mobilie_telefoni_un_viedtalruni/energijas-kratuves-power-banks",
    }

    def page_url(self, first_url: str, page: int) -> str:
        return first_url if page == 1 else f"{first_url}/{page}"

    def parse_listing(self, html: str) -> list[dict]:
        soup = BeautifulSoup(html, "html.parser")
        out, seen = [], set()
        for card in soup.select("article.product-card"):
            a = card.select_one("a.catalog-card-title") or card.find("a", href=True)
            if not a:
                continue
            url = self.absolute(a["href"])
            text = card.get_text(" ", strip=True)
            prices = [p for p in (parse_price(m + " €") for m in _PRICE.findall(text)) if p]
            if not prices or url in seen:
                continue
            seen.add(url)
            title = re.sub(r"^Videokarte\s+", "", a.get_text(" ", strip=True))
            img = card.select_one("img.catalog-card-image")
            out.append({
                "title": title,
                "price": min(prices),
                "url": url,
                "shop_sku": card.get("data-product-id") or url.rsplit("/", 1)[-1],
                "in_stock": bool(re.search(r"Pieejams šodien|Noliktavā|Pieejams", text)),
                "image": self.absolute(img["src"]) if img and img.get("src") else None,
                "mpn": card.get("data-product-code") or None,
            })
            # "Pieejams tikai veikalā": groza pogas nav, internetā nopirkt nevar.
            # Skatāmies redzamo tekstu (paslēpta "retail-only" poga ir arī parastajās kartītēs!)
            if "Pieejams tikai veikalā" in text and "Ielikt grozā" not in text:
                out[-1]["retail_only"] = True
        return out
