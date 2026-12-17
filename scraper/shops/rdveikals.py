import re

from bs4 import BeautifulSoup

from ..normalize import parse_price
from .base import Shop

_PRODUCT_HREF = re.compile(r"products/lv/\d+/(\d+)/")


class RDVeikals(Shop):
    id = "rdveikals"
    name = "RD Electronics"
    base_url = "https://www.rdveikals.lv"
    # sort/5 = "populārākās" (robots.txt aizliedz sort/0,2,3,4)
    categories = {
        "videokartes": "https://www.rdveikals.lv/categories/lv/417/sort/5/filter/0_0_0_0/page/1/Videokartes.html",
    }

    def page_url(self, first_url: str, page: int) -> str:
        return re.sub(r"/page/\d+/", f"/page/{page}/", first_url)

    def parse_listing(self, html: str) -> list[dict]:
        soup = BeautifulSoup(html, "html.parser")
        out, seen = [], set()
        for h3 in soup.find_all("h3"):
            a = h3.find("a", href=_PRODUCT_HREF)
            if not a:
                continue
            sku = _PRODUCT_HREF.search(a["href"]).group(1)
            if sku in seen:
                continue
            card = h3.find_parent("li") or h3.parent.parent
            price = None
            for el in card.find_all(["p", "span", "div"]):
                txt = el.get_text(" ", strip=True)
                if "€" in txt and len(txt) < 20:
                    price = parse_price(txt)
                    if price:
                        break
            if not price:
                continue
            seen.add(sku)
            title = " ".join(a.stripped_strings)
            card_text = card.get_text(" ", strip=True).lower()
            img = card.find("img", src=True)
            image = self.absolute(img["src"]) if img else None
            out.append({
                "title": title,
                "price": price,
                "url": self.absolute(a["href"]),
                "shop_sku": sku,
                "in_stock": "nav pieejams" not in card_text,
                "image": image,
            })
        return out
