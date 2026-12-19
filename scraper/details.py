"""Videokaršu preču lapu parametri (porti, frekvences, garums, barošana).

Preču lapas nolasām lēnām: tikai tās, kuru vēl nav kešā (site/data/details.json) vai kas ir vecākas
par REFRESH_DAYS, un ne vairāk kā PER_SHOP_LIMIT vienā palaišanā katram veikalam. Katram veikalam
ievēro robots.txt un 3 s pauzi (Shop.fetch). Veikali tiek apstrādāti paralēli, bet katrs pa vienai lapai.
"""
import os
import json
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from pathlib import Path

from bs4 import BeautifulSoup

DETAILS = Path(__file__).resolve().parent.parent / "site" / "data" / "details.json"
REFRESH_DAYS = 30
PER_SHOP_LIMIT = int(os.environ.get("DETAILS_LIMIT", "250"))
PARSER_VERSION = 2  # palielini, kad extract_specs uzlabots: vecākas versijas ieraksti tiek nolasīti no jauna

_NUM = r"(\d+(?:[.,]\d+)?)"


def _f(s: str) -> float:
    return float(s.replace(",", "."))


def _pairs(lines: list[str]):
    """(atslēga, vērtība) pāri no lapas teksta rindām: "A: B", "A : B", "A - B" vai "A:" + nākamā rinda."""
    for i, ln in enumerate(lines):
        nxt = lines[i + 1] if i + 1 < len(lines) else ""
        parts = [x for x in re.split(r"\s*(?::|\s-\s|\s–\s)\s*", ln)]
        if len(parts) >= 2 and parts[-1] and len(ln) <= 200:
            yield parts[-2], parts[-1]  # "Tehniskie dati: Garums - 30 cm" -> ("Garums", "30 cm")
            if len(parts) > 2:
                yield parts[0], " ".join(parts[1:])
        elif ln.endswith(":") and len(ln) <= 80:
            yield ln[:-1].strip(), nxt
        elif len(ln) <= 60 and len(nxt) <= 40:
            yield ln, nxt  # piem. "Pieslēgvieta HDMI" + "1" (atslēga un vērtība atsevišķos elementos)


# lauks -> (atslēgas regex, vērtības apstrāde)
def _count(v):
    m = re.match(r"^\s*(\d)\b", v)
    return int(m.group(1)) if m else (0 if re.match(r"^\s*(nav|nē|no|-)\s*$", v, re.I) else None)


def _mhz(v):
    m = re.search(_NUM + r"\s*(MHz|GHz)", v, re.I)
    if not m:
        return None
    x = _f(m.group(1)) * (1000 if m.group(2).lower() == "ghz" else 1)
    return int(round(x)) if 300 <= x <= 4000 else None


def _mm(v):
    m = re.search(_NUM + r"\s*(mm|cm)\b", v, re.I) or re.fullmatch(r"\s*" + _NUM + r"()\s*", v)
    if not m:
        return None
    x = _f(m.group(1)) * (10 if m.group(2).lower() == "cm" else 1)
    return int(round(x)) if 120 <= x <= 400 else None


def _slots(v):
    m = re.match(r"^\s*" + _NUM, v)
    x = _f(m.group(1)) if m else None
    return x if x and 1 <= x <= 5 else None


def _watts(v):
    m = re.search(r"(\d{2,4})\s*W\b", v)
    return int(m.group(1)) if m else None


def _power(v):
    v = v.strip()
    if not re.search(r"pin|\d", v, re.I) or len(v) > 60:
        return None
    if re.search(r"16\s*-?\s*pin|12v-?2x6|12vhpwr", v, re.I):
        n = re.match(r"^\s*(\d)\s*x", v)
        return f"{n.group(1) if n else 1}x 16-pin"
    return v.replace(" x ", "x ")


def _fans(v):
    m = re.match(r"^\s*(\d)\b", v)
    return int(m.group(1)) if m and 0 <= int(m.group(1)) <= 4 else None


FIELDS = [
    ("hdmi", r"hdmi.*(skait|daudz|pieslēgvieta|ports?$|number|quantity)|^pieslēgvieta hdmi$|^hdmi$", _count),
    ("dp", r"(displayport|display port).*(skait|daudz|pieslēgvieta|ports?$|number|quantity)|^pieslēgvieta displayport$|^display ?ports?$", _count),
    ("dvi", r"dvi-?[di]?.*(skait|daudz|pieslēgvieta|number)|^pieslēgvieta dvi|^dvi(-[di])?$", _count),
    ("vga", r"(d-?sub|vga).*(skait|daudz|pieslēgvieta|number)|^pieslēgvieta d-sub|^vga( \(d-?sub\))?$|^d-?sub$", _count),
    ("boost", r"boost|veicinātāj|maksimāl\w* kodola|max\w*\.? (core )?clock|paātrinātā", _mhz),
    ("clock", r"dzinēja ātrums|procesora takts frekvence|^kodola frekvence|core clock|bāzes frekvence|gpu speed|^takts frekvence$", _mhz),
    ("length", r"^garums|garums \(mm\)|^length|kartes garums|: garums$", _mm),
    ("slots", r"slotu skaits|slot|aizņemto laika nišu|nišu skaits", _slots),
    ("power", r"barošanas ligzdas|papildus strāvas savienotāj|strāvas savienotāj|power connector|papildu barošana", _power),
    ("psu", r"barošanas bloka.*jauda|energoapgāde|ieteicamā jauda|recommended psu|min\w*\.? psu", _watts),
    ("tdp", r"tdp|strāvas patēriņš|enerģijas patēriņš|power consumption", _watts),
    ("fans", r"ventilatoru skaits|number of fans", _fans),
]
_FIELD_RX = [(k, re.compile(rx, re.I), fn) for k, rx, fn in FIELDS]


def extract_specs(html: str) -> dict:
    soup = BeautifulSoup(html, "html.parser")
    for t in soup(["script", "style", "noscript", "header", "footer", "nav"]):
        t.decompose()
    lines = [ln.strip() for ln in soup.get_text("\n").splitlines()]
    lines = [ln for ln in lines if ln]
    out: dict = {}
    for key, val in _pairs(lines):
        k = key.lower().rstrip(" :")
        for field, rx, fn in _FIELD_RX:
            if field in out or not rx.search(k):
                continue
            v = fn(val)
            if v is not None:
                out[field] = v
            break
    # porti no teksta "3 x DisplayPort", "1x HDMI" (ja tabulā nebija)
    text = "\n".join(lines)
    for field, rx in (("hdmi", r"(\d)\s*x\s*HDMI"), ("dp", r"(\d)\s*x\s*(?:DisplayPort|Display Port|DP)\b")):
        if field not in out:
            m = re.search(rx, text, re.I)
            if m:
                out[field] = int(m.group(1))
    if "clock" in out and "boost" in out and out["clock"] > out["boost"]:
        out["clock"], out["boost"] = out["boost"], out["clock"]
    return out


# ---------- dzesētāji un ventilatori: skaļums, gaisa plūsma, spiediens, apgriezieni, TDP ----------
def _maxnum(v, lo, hi):
    xs = [_f(x) for x in re.findall(_NUM, v)]
    xs = [x for x in xs if lo <= x <= hi]
    return max(xs) if xs else None


def _noise(v):
    if not re.search(r"db", v, re.I):
        return None
    x = _maxnum(re.split(r"db", v, flags=re.I)[0] if v.lower().count("db") == 1 else v, 5, 60)
    return round(x, 1) if x else None


def _airflow(v):
    if re.search(r"m3|m³|m\^3", v, re.I) and not re.search(r"cfm", v, re.I):
        x = _maxnum(v, 10, 500)
        return round(x / 1.699, 1) if x else None
    x = _maxnum(re.split(r"cfm", v, flags=re.I)[0], 3, 300) if re.search(r"cfm", v, re.I) else None
    return round(x, 1) if x else None


def _pressure(v):
    x = _maxnum(re.split(r"mm", v, flags=re.I)[0], 0.2, 15) if re.search(r"mm\s?h|mmh2o|mm-?h", v, re.I) else None
    return round(x, 2) if x else None


def _rpm(v):
    x = _maxnum(v.replace(" ", "").replace("\u00a0", ""), 300, 6000)
    return int(x) if x else None


def _ctdp(v):
    m = re.search(r"(\d{2,3})\s*W\b", v)
    return int(m.group(1)) if m and 60 <= int(m.group(1)) <= 400 else None


def _pipes(v):
    m = re.match(r"^\s*(\d{1,2})\b", v)
    return int(m.group(1)) if m and 1 <= int(m.group(1)) <= 12 else None


COOLER_FIELDS = [
    ("noise", r"troksn|trokšņ|skaļum|noise|akustik|acoustic|głośn|geräusch|lautst", _noise),
    ("airflow", r"gaisa pl|air ?flow|przepływ|luftstrom|luftdurchsatz|airflow|cfm", _airflow),
    ("pressure", r"spiedien|pressure|ciśnien|druck", _pressure),
    ("rpm", r"apgriez|rotācij|griešanās ātr|fan speed|ventilatora ātrums|rotation|prędkość|drehzahl|^rpm|ātrums \(rpm\)", _rpm),
    ("tdp", r"tdp|dzesēšanas jauda|cooling capacity|thermal design|siltuma izkliedes jauda|max\.? cooling", _ctdp),
    ("pipes", r"siltuma caurul|heat ?pipe|ciepła rurk|heatpipe|rurki cieplne", _pipes),
]
_COOLER_RX = [(k, re.compile(rx, re.I), fn) for k, rx, fn in COOLER_FIELDS]


def extract_cooler_specs(html: str) -> dict:
    soup = BeautifulSoup(html, "html.parser")
    for t in soup(["script", "style", "noscript", "header", "footer", "nav"]):
        t.decompose()
    lines = [ln.strip() for ln in soup.get_text("\n").splitlines() if ln.strip()]
    out: dict = {}
    for key, val in _pairs(lines):
        k = key.lower().rstrip(" :")
        if len(k) > 60:
            continue
        for field, rx, fn in _COOLER_RX:
            if field in out or not rx.search(k):
                continue
            if field == "rpm" and re.search(r"\bmin", k):  # vajag maksimālos apgriezienus
                break
            v = fn(val)
            if v is not None:
                out[field] = v
            break
    text = "\n".join(lines)
    for field, rx, fn in (("noise", r"(\d{1,2}(?:[.,]\d)?)\s*dB\s?\(?A\)?", lambda m: _f(m)),
                          ("airflow", r"(\d{1,3}(?:[.,]\d+)?)\s*CFM\b", lambda m: _f(m)),
                          ("pressure", r"(\d{1,2}(?:[.,]\d+)?)\s*mm\s?H\s?2?\s?O", lambda m: _f(m))):
        if field not in out:
            xs = [fn(x) for x in re.findall(rx, text, re.I)]
            if xs:
                out[field] = max(xs)
    return out


# --- spēļu peles: DPI, atjaunošanas biežums (Hz), svars; klaviatūras: mehāniskā vai nē, slēdži ---
def _dpi(v):
    x = _maxnum(v.replace(" ", "").replace("\u00a0", ""), 400, 60000)
    return int(x) if x else None


def _hz(v):
    if re.search(r"\b8\s?k\b", v, re.I):
        return 8000
    x = _maxnum(v.replace(" ", "").replace("\u00a0", ""), 100, 8000)
    return int(x) if x and re.search(r"hz|\d{3,4}", v, re.I) else None


def _grams(v):
    m = re.search(_NUM + r"\s*g\b", v, re.I)
    x = _f(m.group(1)) if m else None
    return round(x) if x and 20 <= x <= 250 else None


def _kmech(v):
    v = v.lower()
    if re.search(r"magn[eē]t|hall", v):
        return "Magnētiskā (Hall effect)"
    if re.search(r"optisk|optical|optycz", v):
        return "Optiskā"
    if re.search(r"mehānisk|mechani|mechaniczn", v):
        return "Mehāniskā"
    if re.search(r"membr|scissor|šķēr", v):
        return "Membrānas"
    return None


def _switch(v):
    v = v.strip()
    return v[:40] if 2 < len(v) <= 40 and not re.match(r"^(nav|nē|no|yes|jā)$", v, re.I) else None


MOUSE_FIELDS = [
    ("dpi", r"\bdpi\b|\bcpi\b|izšķirtspēj|jutīb|sensitivity|resolution|rozdzielczo", _dpi),
    ("hz", r"polling|report ?rate|ziņošanas|atjaunošanas|aptaujas|odpytywania|abfrage", _hz),
    ("weight", r"svars|weight|waga|gewicht", _grams),
]
KEYB_FIELDS = [
    ("kmech", r"taustiņu tips|klaviatūras tips|keyboard type|key ?type|typ klawiatury|tastatur-?typ|mehānisms|mechanism|tehnoloģ", _kmech),
    ("switch", r"slēdž|switch", _switch),
]


def _extract_by(fields, html, fallback=()):
    soup = BeautifulSoup(html, "html.parser")
    for t in soup(["script", "style", "noscript", "header", "footer", "nav"]):
        t.decompose()
    lines = [ln.strip() for ln in soup.get_text("\n").splitlines() if ln.strip()]
    rx = [(k, re.compile(r, re.I), fn) for k, r, fn in fields]
    out: dict = {}
    for key, val in _pairs(lines):
        k = key.lower().rstrip(" :")
        if len(k) > 60:
            continue
        for field, r, fn in rx:
            if field in out or not r.search(k):
                continue
            v = fn(val)
            if v is not None:
                out[field] = v
            break
    text = "\n".join(lines)
    for field, r, fn in fallback:
        if field not in out:
            m = re.search(r, text, re.I)
            if m:
                v = fn(m.group(1))
                if v is not None:
                    out[field] = v
    return out


def extract_mouse_specs(html: str) -> dict:
    return _extract_by(MOUSE_FIELDS, html, (("dpi", r"(\d[\d\s]{2,6})\s*DPI\b", _dpi), ("hz", r"(\d{3,4})\s*Hz\b", _hz)))


def extract_keyboard_specs(html: str) -> dict:
    return _extract_by(KEYB_FIELDS, html, (("kmech", r"(mehānisk\w*|mechanical|membrān\w*|membrane|optical|magnetic|hall effect)", _kmech),))


EXTRACTORS = {"videokartes": extract_specs, "dzesetaji": extract_cooler_specs, "spelu-peles": extract_mouse_specs, "spelu-klaviaturas": extract_keyboard_specs}


def update_details(data: dict, shops: dict, category=("videokartes", "dzesetaji", "spelu-peles", "spelu-klaviaturas"),
                   path: Path = DETAILS, limit: int = PER_SHOP_LIMIT) -> dict:
    cache = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    today = date.today()
    stale = (today - timedelta(days=REFRESH_DAYS)).isoformat()
    cats = [category] if isinstance(category, str) else list(category)
    offers = [dict(o, _cat=c) for c in cats for p in data["categories"].get(c, []) for o in p["offers"]]
    kind = {o["url"]: o["_cat"] for o in offers}
    live = set(kind)
    cache = {u: v for u, v in cache.items() if u in live}  # izņem vairs neesošās preces
    todo: dict[str, list[str]] = {}
    for o in offers:
        c = cache.get(o["url"])
        if (not c or c.get("t", "") < stale or c.get("v", 1) < PARSER_VERSION) and o["shop"] in shops:
            todo.setdefault(o["shop"], []).append(o["url"])
    for urls in todo.values():  # vispirms vēl nekad nenolasītās lapas; kategorijas pamīšus, lai visas virzās uz priekšu
        urls.sort(key=lambda u: u in cache)
        by = {}
        for u in urls:
            by.setdefault(kind.get(u), []).append(u)
        urls[:] = [u for grp in __import__("itertools").zip_longest(*by.values()) for u in grp if u]

    def work(shop_id):
        shop, got = shops[shop_id], {}
        for url in todo[shop_id][:limit]:
            try:
                html = shop.fetch(url)
            except Exception as e:  # tīkla kļūda vienai lapai nedrīkst apturēt pārējās
                print(f"  [{shop_id}] detaļas kļūda: {e}")
                continue
            if html:
                got[url] = {"t": today.isoformat(), "v": PARSER_VERSION, **EXTRACTORS.get(kind.get(url), extract_specs)(html)}
        return shop_id, got

    with ThreadPoolExecutor(max_workers=max(1, len(todo))) as ex:
        for shop_id, got in ex.map(work, list(todo)):
            cache.update(got)
            ports = sum(1 for v in got.values() if "hdmi" in v or "dp" in v)
            cool = sum(1 for v in got.values() if {"noise", "airflow", "rpm", "tdp"} & set(v))
            print(f"  [{shop_id}] detaļas: {len(got)} lapas ({ports} ar portiem, {cool} dzesētāju dati), vēl gaida {max(0, len(todo[shop_id]) - limit)}")
    path.write_text(json.dumps(cache, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return cache
