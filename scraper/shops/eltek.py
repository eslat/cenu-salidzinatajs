import html as htmlmod
import re
import time

from .base import DELAY_SECONDS, Shop

_BLOCK = re.compile(r'<div class="-product"\s*>(.*?)<div class="-basket">', re.S)
_TITLE = re.compile(r'<a class="-title\s*"\s+href="([^"]+)">([^<]+)</a>')
_MANU = re.compile(r'<a class="-manufacturer"[^>]*>([^<]+)</a>')
_IMG = re.compile(r'<div class="-thumb">.*?<img[^>]*\ssrc="([^"]+)"', re.S)
_STOCK = re.compile(r'title="Atlikums">\s*([^<]*)<')
# Daļa nosaukumu nāk ar poļu kategorijas priedēkli ("Karta graficzna", "Zasilacz" …) vai lieku "O ".
_PREFIX = re.compile(
    r"^(?:Karta graficzna|Procesor|Pamięć(?: RAM)?|Dysk SSD|Dysk|Zasilacz(?: komputerowy)?|Obudowa(?: komputerowa)?|"
    r"Płyta główna|Chłodzenie|Karta owa|Karta dźwiękowa|Nagrywarka(?: zewnętrzna)?|dedykowana|HDD|Wentylator|Pasta termoprzewodząca|Karta dźwiękowa|Napęd(?: optyczny)?|O)\s+",
    re.I,
)
def _tidy(t: str) -> str:
    """Poļu priedēkļus noņem; "serwerowy"/"do laptopa" pārvērš latviskā norādē (vajag filtriem)."""
    t = _PREFIX.sub("", t, count=1)
    # biežākie poļu vārdi aksesuāru nosaukumos
    for pl, lv in ((r"\bszkło hartowane\b|\bhartowane\b", "aizsargstikls"), (r"\bEtui\b", "maciņš"), (r"\bprzenośna\b", "portatīvā"), (r"\bdo\b(?= Nintendo| PS5| Xbox)", "priekš")):
        t = re.sub(pl, lv, t, flags=re.I)
    t = re.sub(r"\s{2,}", " ", t).strip()
    m = re.match(r"(?:serwerow[aey]|do serwera)\s+(.*)", t, re.I)
    if m:
        return f"{m.group(1)} (serverim)"
    m = re.match(r"do (?:laptopa|notebooka)\s+(.*)", t, re.I)
    if m:
        return f"{m.group(1)} (klēpjdatoram)"
    return t


_PRICE = re.compile(r'<div class="-price">\s*([\d\s.,]+)\s*€')


class Eltek(Shop):
    """eltek.lv — robots.txt atļauj saraksta lapas (aizliegti tikai skata režīmi ?pl[m]=, kārtošana ?o=).
    Pirmais pieprasījums iedod sīkdatni un īsu JS pāradresāciju uz to pašu lapu; sesija sīkdatni patur kā pārlūks."""

    id = "eltek"
    name = "Eltek.lv"
    base_url = "https://www.eltek.lv"
    max_pages = 40
    categories = {
        "videokartes": "https://www.eltek.lv/video-kartes.477.g",
        "procesori": "https://www.eltek.lv/procesori.476.g",
        "operativa-atmina": "https://www.eltek.lv/operativa-atmina.467.g",
        "ssd": "https://www.eltek.lv/cietie-diski-ssd.468.g",
        "matesplates": "https://www.eltek.lv/pamatplates.475.g",
        "barosanas-bloki": "https://www.eltek.lv/barosanas-bloki-psu.483.g",
        "korpusi": "https://www.eltek.lv/korpusi.482.g",
        "dzesetaji": "https://www.eltek.lv/dzesetaji.484.g",
        "hdd": ["https://www.eltek.lv/cietie-diski-hdd.469.g", "https://www.eltek.lv/cietie-diski-mobile.470.g"],
        "skanas-kartes": "https://www.eltek.lv/skanas-kartes.479.g",
        "diskdzini": "https://www.eltek.lv/diskdzini-arejie-diskdzini.478.g",
        "termopasta": "https://www.eltek.lv/piederumi-dzesetajiem-termopasta-ramji-u-c.485.g",
        "konsoles": "https://www.eltek.lv/spelu-konsoles-arkades-konsoles.533.g",
        "speles": ["https://www.eltek.lv/microsoft-xbox-one-speles.538.g", "https://www.eltek.lv/sony-playstation-5-speles.89566.g", "https://www.eltek.lv/sony-playstation-4-speles.536.g", "https://www.eltek.lv/nintendo-switch-speles.77820.g"],
        "spelu-klaviaturas": "https://www.eltek.lv/klaviaturas-bluetooth-klaviaturas.388.g",
        "spelu-peles": "https://www.eltek.lv/peles.385.g",
        "monitori": "https://www.eltek.lv/led-lcd-monitori.361.g",
        "portativie-datori": "https://www.eltek.lv/portativie-datori.351.g",
        "spelu-datori": "https://www.eltek.lv/personalie-datori.360.g",
        "ruteri": "https://www.eltek.lv/ruteri-ruteri-marsrutetaji-marsrutetaji-ruteri.486.g",
        "arejie-diski": "https://www.eltek.lv/arejie-cietie-diski.375.g",
        "usb-zibatmina": "https://www.eltek.lv/usb-atminas-kartes-usb-gadgets.374.g",
        "telefoni": "https://www.eltek.lv/mobilie-telefoni-un-viedtalruni.319.g",
        "plansetdatori": "https://www.eltek.lv/plansetdatori-grafikas-plansetes.335.g",
        "televizori": "https://www.eltek.lv/televizori-led-tv.523.g",
        "viedpulksteni": "https://www.eltek.lv/viedie-pulksteni-aproces-viedie-gredzeni.320.g",
        "austinas": "https://www.eltek.lv/austinas.379.g",
        "skalruni": ["https://www.eltek.lv/skalruni.1161.g", "https://www.eltek.lv/datoru-skalruni.380.g"],
        "printeri": ["https://www.eltek.lv/daudzfunkciju-printeri.394.g", "https://www.eltek.lv/lazerprinteri.395.g", "https://www.eltek.lv/tintes-printeri.396.g"],
        "fotokameras": ["https://www.eltek.lv/digitalas-kameras.1324.g", "https://www.eltek.lv/hibridkameras.1325.g", "https://www.eltek.lv/videokameras-action-cameras.1327.g"],
    }

    def fetch(self, url: str) -> str | None:
        html = super().fetch(url)
        # sīkdatnes iestatīšanas lapa: <script>window.setTimeout(...document.location.href = "/"...)</script>
        if html is not None and len(html) < 400 and "document.location.href" in html:
            time.sleep(DELAY_SECONDS)
            r = self.session.get(url, timeout=30)
            html = r.text if r.status_code == 200 else None
        return html

    def page_url(self, first_url: str, page: int) -> str:
        return first_url if page == 1 else f"{first_url}?p={page - 1}"

    def parse_listing(self, html: str) -> list[dict]:
        out, seen = [], set()
        for b in _BLOCK.finditer(html):
            blk = b.group(1)
            t, p = _TITLE.search(blk), _PRICE.search(blk)
            if not t or not p:
                continue
            url = self.absolute(t.group(1))
            if url in seen:
                continue
            seen.add(url)
            try:
                price = round(float(re.sub(r"\s", "", p.group(1)).replace(",", ".")), 2)
            except ValueError:
                continue
            st = _STOCK.search(blk)
            stock = (st.group(1).strip() if st else "")
            img = _IMG.search(blk)
            manu = _MANU.search(blk)
            sku = re.search(r"\.(\d+)\.p$", t.group(1))
            out.append({
                "title": _tidy(htmlmod.unescape(t.group(2)).strip()),
                "price": price,
                "url": url,
                "shop_sku": sku.group(1) if sku else url,
                "in_stock": bool(stock) and stock not in ("0", "-"),
                "image": self.absolute(img.group(1)) if img else None,
                "brand_hint": htmlmod.unescape(manu.group(1)).strip() if manu and manu.group(1).strip() not in ("", "&nbsp;") else None,
            })
        return out
