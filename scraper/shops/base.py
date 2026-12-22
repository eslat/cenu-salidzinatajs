import time
import urllib.robotparser
from urllib.parse import urljoin, urlparse

import requests

USER_AGENT = "LVCenuSalidzinatajsBot/0.1 (+https://github.com/; cenu salidzinasanas projekts)"
# lieliem vispārīgiem sarakstiem (visas peles, austiņas, spēles) ņem tikai pirmās lapas, lai skrāpēšana nekļūst pārāk gara
CAT_MAX_PAGES = {"monitori": 15, "portativie-datori": 15, "spelu-datori": 10, "ruteri": 8, "arejie-diski": 10, "usb-zibatmina": 8, "web-kameras": 5, "mikrofoni": 6, "kabeli-adapteri": 12,
                 "spelu-austinas": 40, "spelu-klaviaturas": 10, "spelu-peles": 10, "speles": 10, "spelu-kresli": 8, "pelu-paliktni": 8,
                 "telefoni": 25, "plansetdatori": 15, "televizori": 20, "viedpulksteni": 15, "austinas": 40, "skalruni": 15,
                 "printeri": 12, "fotokameras": 10, "power-bank": 10}
DELAY_SECONDS = 3.0  # pieklājīga pauze starp pieprasījumiem


class Shop:
    id = ""
    name = ""
    base_url = ""
    categories: dict[str, str | list[str]] = {}  # musu_kategorija -> pirmās lapas URL (vai vairāki)
    max_pages = 25

    def __init__(self, session: requests.Session | None = None):
        self.session = session or requests.Session()
        self.session.headers.update({"User-Agent": USER_AGENT, "Accept-Language": "lv,en;q=0.8"})
        self._robots = None
        self._fails = 0  # neizdevušies pieprasījumi pēc kārtas

    # --- robots.txt ---
    def allowed(self, url: str) -> bool:
        if self._robots is None:
            rp = urllib.robotparser.RobotFileParser()
            try:
                r = self.session.get(urljoin(self.base_url, "/robots.txt"), timeout=20)
                rp.parse(r.text.splitlines() if r.ok else [])
            except requests.RequestException:
                rp.parse([])
            self._robots = rp
        return self._robots.can_fetch(USER_AGENT, url)

    def fetch(self, url: str) -> str | None:
        if not self.allowed(url):
            print(f"  [{self.id}] robots.txt aizliedz: {url}")
            return None
        # īslaicīga kļūme (lēna atbilde, 5xx) nedrīkst apraut visu sarakstu; 403/404/429 neatkārtojam
        if self._fails >= 3:  # veikals šobrīd neatbild – pārējās lapas netraucējam, preces paliek no iepriekšējās reizes
            return None
        r = None
        for attempt in range(3):
            time.sleep(DELAY_SECONDS * (1 + 3 * attempt))
            try:
                r = self.session.get(url, timeout=30)
            except requests.RequestException as e:
                print(f"  [{self.id}] {type(e).__name__}: {url}")
                continue
            if r.status_code < 500:
                break
        self._fails = self._fails + 1 if r is None or r.status_code >= 500 else 0
        if r is None:
            return None
        if r.status_code != 200:
            print(f"  [{self.id}] HTTP {r.status_code}: {url}")
            return None
        r.encoding = r.encoding or "utf-8"
        return r.text

    # --- jāimplementē katram veikalam ---
    def page_url(self, first_url: str, page: int) -> str:
        raise NotImplementedError

    def parse_listing(self, html: str) -> list[dict]:
        """Atgriež [{'title','price','url','shop_sku','in_stock'}]."""
        raise NotImplementedError

    def scrape_category(self, category: str) -> list[dict]:
        urls = self.categories.get(category) or []
        out, seen = [], set()
        for first in [urls] if isinstance(urls, str) else urls:
            out.extend(self._scrape_listing(first, category, seen))
        return out

    def _scrape_listing(self, first: str, category: str, seen: set) -> list[dict]:
        out = []
        for page in range(1, min(self.max_pages, CAT_MAX_PAGES.get(category, 999)) + 1):
            html = self.fetch(self.page_url(first, page))
            if not html:
                break
            items = [i for i in self.parse_listing(html) if i["url"] not in seen]
            if not items and page == 1:
                import os, pathlib
                d = pathlib.Path(os.environ.get("SCRAPE_DEBUG_DIR", "debug"))
                d.mkdir(exist_ok=True)
                (d / f"{self.id}-{category}.html").write_text(html, encoding="utf-8")
                print(f"  [{self.id}] 0 preces 1. lapā, HTML saglabāts atkļūdošanai ({len(html)} baiti)")
            if not items:
                break
            for i in items:
                seen.add(i["url"])
            out.extend(items)
        return out

    def absolute(self, href: str) -> str:
        return urljoin(self.base_url + "/", href)

    @staticmethod
    def same_host(url: str, base: str) -> bool:
        return urlparse(url).netloc.endswith(urlparse(base).netloc.replace("www.", ""))
