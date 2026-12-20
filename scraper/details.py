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


# --- monitori un portatīvie datori: ekrāns, Hz, izšķirtspēja, matrica, procesors, svars, garantija ---
def _inch(v):
    m = re.search(_NUM + r"\s*(?:\"|”|''|collas|coll|inch|in\b|col)", v, re.I)
    x = _f(m.group(1)) if m else None
    if not x:
        c = re.search(_NUM + r"\s*cm\b", v, re.I)
        x = round(_f(c.group(1)) / 2.54, 1) if c else None
    if not x:
        n = re.fullmatch(r"\s*" + _NUM + r"\s*", v)
        x = _f(n.group(1)) if n else None
    return x if x and 10 <= x <= 65 else None


def _refresh(v):
    xs = [int(x) for x in re.findall(r"(\d{2,3})\s*Hz", v, re.I) if 50 <= int(x) <= 600]
    return max(xs) if xs else None


def _res(v):
    m = re.search(r"(\d{3,4})\s*[x×*]\s*(\d{3,4})", v)
    return f"{m.group(1)}x{m.group(2)}" if m and 600 <= int(m.group(1)) <= 8000 else None


def _panel(v):
    if re.search(r"oled", v, re.I):
        return "OLED"
    if re.search(r"\bips\b|ahva|\bpls\b", v, re.I):
        return "IPS"
    if re.search(r"\bva\b|\bmva\b", v, re.I):
        return "VA"
    if re.search(r"\btn\b", v, re.I):
        return "TN"
    return None


def _ms(v):
    xs = [_f(x) for x in re.findall(_NUM + r"\s*ms", v, re.I)]
    xs = [x for x in xs if 0.01 <= x <= 30]
    return min(xs) if xs else None


_CPU_RX = re.compile(r"\b(i[3579][- ]\d{4,5}[A-Z]{0,2}\d?|Core\s?(?:Ultra\s?)?[3579]\s?\d{3}[A-Z]{0,2}|Ultra\s?[3579]\s?\d{3}[A-Z]{0,2}|Ryzen\s?(?:AI\s?)?(?:[3579]\s?)?(?:PRO\s?)?\d{3,4}[A-Z]{0,3}\d?"
                     r"|Apple\s?M[1-5](?:\s?(?:Pro|Max|Ultra))?|Celeron\s?N?\d{4}|\bN\d{3,4}\b|Pentium\s?\w*\s?\d{4}\w?|Snapdragon\s?X\s?\w*(?:\s?\w+)?|Athlon\s?\w*\s?\d{4}\w?)", re.I)


def _cpu(v):
    m = _CPU_RX.search(v)
    return re.sub(r"\s+", " ", m.group(1)).strip() if m else None


def _kg(v):
    m = re.search(_NUM + r"\s*(kg|g)\b", v, re.I)
    if not m:
        return None
    x = _f(m.group(1)) / (1000 if m.group(2).lower() == "g" else 1)
    return round(x, 2) if 0.4 <= x <= 6 else None


def _months(v):
    m = re.search(r"(\d{1,2})\s*(mēn|men|month|mies|gad|year|lat|rok)", v, re.I)
    if not m:
        return None
    n = int(m.group(1)) * (12 if re.match(r"gad|year|lat|rok", m.group(2), re.I) else 1)
    return n if 3 <= n <= 72 else None


def _os(v):
    if re.search(r"windows\s?11\s?pro|w11p", v, re.I):
        return "Windows 11 Pro"
    if re.search(r"windows\s?11|w11", v, re.I):
        return "Windows 11"
    if re.search(r"windows\s?10", v, re.I):
        return "Windows 10"
    if re.search(r"mac\s?os", v, re.I):
        return "macOS"
    if re.search(r"chrome", v, re.I):
        return "ChromeOS"
    if re.search(r"bez|nav|no\b|none|free ?dos|\bdos\b|linux|ubuntu", v, re.I):
        return "Bez Windows"
    return None


def _gb(v):
    m = re.search(_NUM + r"\s*(TB|GB)", v, re.I)
    if not m:
        return None
    x = _f(m.group(1)) * (1000 if m.group(2).upper() == "TB" else 1)
    return int(x) if 2 <= x <= 16000 else None


def _gpu(v):
    m = re.search(r"(RTX\s?(?:PRO\s?)?\d{3,4}\s?(?:Ti|Super)?|GTX\s?\d{3,4}\s?(?:Ti)?|Radeon\s?RX\s?\d{3,4}\w*|Arc\s?[AB]\d{3}\w*)", v, re.I)
    return re.sub(r"\s+", " ", m.group(1)) if m else None


def _cond(v):
    if re.search(r"atjaunot|refurb|renew|lietot|used|\bgrade\b|pakāpe|klase\s?[ab]\b", v, re.I):
        return "Atjaunots"
    if re.search(r"\bjauns\b|\bnew\b|nowy", v, re.I):
        return "Jauns"
    return None


MONITOR_FIELDS = [
    ("inch", r"ekrāna izmērs|ekrāna diagonāl|diagonāl|screen size|display size|izmērs \(coll|przekątna|bildschirmgr", _inch),
    ("hz", r"atsvaidz|atjaunošanas|refresh|frekvenc|odświeżania|bildwiederhol|vertikālā", _refresh),
    ("res", r"izšķirtspēj|resolution|rozdzielczo|auflösung", _res),
    ("panel", r"matric|paneļa|panel|matryc|ekrāna tips|ekrāna tehnolo|display type|technolog", _panel),
    ("ms", r"reakcijas|response|czas reakcji|reaktionszeit|atbildes laiks", _ms),
]
LAPTOP_FIELDS = MONITOR_FIELDS[:4] + [
    ("cpu", r"procesor|processor|\bcpu\b|procesora modelis", _cpu),
    ("weight", r"svars|weight|waga|gewicht|masa", _kg),
    ("warranty", r"garantij|warranty|gwarancj", _months),
    ("os", r"operētājsistēm|operating system|system operacyjny|\bos\b", _os),
    ("ram", r"operatīvā atmiņa|\bram\b|pamięć ram|atmiņas apjoms", _gb),
    ("disk", r"ssd|cietais disks|disks|storage|dysk|uzglabāšan|ietilpība", _gb),
    ("gpu", r"videokart|grafik|graphics|\bgpu\b|karta graficzna", _gpu),
    ("cond", r"stāvoklis|condition|kvalitātes klase|stan\b|grade", _cond),
]


def extract_monitor_specs(html: str) -> dict:
    return _extract_by(MONITOR_FIELDS, html, (("res", r"(\d{3,4}\s*[x×]\s*\d{3,4})", _res), ("hz", r"(\d{2,3}\s*Hz)", _refresh)))


def extract_laptop_specs(html: str) -> dict:
    return _extract_by(LAPTOP_FIELDS, html, (("cpu", r"(" + _CPU_RX.pattern[3:-1] + r")", _cpu), ("res", r"(\d{3,4}\s*[x×]\s*\d{3,4})", _res)))


# --- rūteri: WiFi standarts, ātrums, joslas, LAN porti, antenas, mesh ---
def _wifi(v):
    if re.search(r"wi-?fi\s?7|802\.11\s?be|\bbe\d{3,5}", v, re.I):
        return "WiFi 7"
    if re.search(r"wi-?fi\s?6e|\baxe\d{3,5}|6\s?ghz", v, re.I):
        return "WiFi 6E"
    if re.search(r"wi-?fi\s?6|802\.11\s?ax|\bax\d{3,5}|/ax\b|\bax\b", v, re.I):
        return "WiFi 6"
    if re.search(r"wi-?fi\s?5|802\.11\s?ac|\bac\d{3,4}|/ac\b|\bac\b", v, re.I):
        return "WiFi 5"
    if re.search(r"wi-?fi\s?4|802\.11\s?n|/n\b|\bn\d{3}\b", v, re.I):
        return "WiFi 4"
    return None


def _wspeed(v):
    m = re.search(r"\b(?:BE|AXE|AX|AC|N)\s?(\d{3,5})\b", v, re.I)
    if m:
        return int(m.group(1))
    xs = [int(x) for x in re.findall(r"(\d{3,5})\s*(?:Mbps|Mbit|Mb/s)", v, re.I)]
    return sum(xs) if 1 < len(xs) <= 4 else (xs[0] if xs else None)


def _bands(v):
    n = sum(bool(re.search(rx, v, re.I)) for rx in (r"2[.,]4\s?GHz", r"\b5\s?GHz", r"\b6\s?GHz"))
    if re.search(r"tri-?band|trīs", v, re.I):
        n = max(n, 3)
    elif re.search(r"dual-?band|divu", v, re.I):
        n = max(n, 2)
    return n or None


def _ports(v):
    m = re.search(r"(\d)\s*(?:x|×|gab|ports|porti)", v, re.I) or re.match(r"\s*(\d)\b", v)
    return int(m.group(1)) if m and 0 < int(m.group(1)) <= 16 else None


def _lanspeed(v):
    if re.search(r"10\s?G(?:bps|be)?\b|10000", v, re.I):
        return "10 Gbit"
    if re.search(r"2[.,]5\s?G|2500", v, re.I):
        return "2,5 Gbit"
    if re.search(r"gigabit|1000|1\s?Gbps|10/100/1000", v, re.I):
        return "1 Gbit (Gigabit)"
    if re.search(r"10/100\b|fast ethernet|100\s?Mbps", v, re.I):
        return "100 Mbit (lēns)"
    return None


ROUTER_FIELDS = [
    ("wifi", r"wi-?fi standart|bezvadu standart|wireless standard|wlan standard|standarts|standardy|802\.11", _wifi),
    ("speed", r"bezvadu ātrums|wi-?fi ātrums|wireless speed|data rate|pārraides ātrums|maksimālais ātrums|prędkość", _wspeed),
    ("bands", r"frekvenc|frequency|joslas|pasmo|band", _bands),
    ("lan", r"\blan\b|ethernet port|lan porti|porty lan", _ports),
    ("lanspeed", r"ethernet|lan .*ātrums|lan speed|lan\b", _lanspeed),
    ("ant", r"antenu|antena|antenna|anten", _ports),
]


def extract_router_specs(html: str) -> dict:
    out = _extract_by(ROUTER_FIELDS, html, (("wifi", r"(wi-?fi\s?[4567]e?|802\.11\s?(?:be|ax|ac|n)|\b(?:BE|AXE|AX|AC)\d{3,5}\b)", _wifi),
                                              ("speed", r"\b((?:BE|AXE|AX|AC|N)\s?\d{3,5})\b", _wspeed),
                                              ("bands", r"((?:tri|dual)-?band|2[.,]4\s?GHz[^\n]{0,40}5\s?GHz[^\n]{0,20})", _bands),
                                              ("lanspeed", r"(gigabit|10/100/1000|2[.,]5\s?G(?:bps|bE)?|fast ethernet|10/100\b)", _lanspeed)))
    soup_text = re.sub(r"<[^>]+>", " ", html)
    if re.search(r"\b(?:easy\s?mesh|aimesh|onemesh|mesh wi-?fi|mesh tīkl|mesh system|mesh sistēm)", soup_text, re.I):
        out["mesh"] = True
    return out


# --- austiņas, mikrofoni, krēsli ---
def _aconn(v):
    out = []
    for name, rx in (("Bluetooth", r"bluetooth|\bbt\b"), ("2,4 GHz bezvadu", r"2[.,]4\s?ghz|dongle|lightspeed|hyperspeed|wireless|bezvadu"),
                     ("USB", r"\busb\b|usb-?c"), ("3,5 mm", r"3[.,]5\s?mm|mini-?jack|jack"), ("XLR", r"\bxlr\b")):
        if re.search(rx, v, re.I):
            out.append(name)
    return ", ".join(out) or None


def _yesno(v):
    if re.search(r"\b(nav|nē|no|none|brak)\b", v, re.I):
        return None
    if re.search(r"noņem|detach|atvieno|odłącz", v, re.I):
        return "Ir (noņemams)"
    return "Ir" if re.search(r"\b(ir|jā|yes|tak)\b|mikrofons|microphone|boom|iebūvēt", v, re.I) else None


def _surround(v):
    return "7.1 telpiskā skaņa" if re.search(r"7[.,]1", v) else ("Telpiskā skaņa" if re.search(r"surround|telpisk|spatial|3d", v, re.I) else None)


def _driver(v):
    m = re.search(r"(\d{2})\s*mm", v, re.I)
    return int(m.group(1)) if m and 20 <= int(m.group(1)) <= 70 else None


def _gweight(v):
    m = re.search(_NUM + r"\s*(kg|g)\b", v, re.I)
    if not m:
        return None
    x = _f(m.group(1)) * (1000 if m.group(2).lower() == "kg" else 1)
    return round(x) if 50 <= x <= 1500 else None


def _hours(v):
    xs = [int(x) for x in re.findall(r"(\d{1,3})\s*(?:h\b|st\b|stund|hour|godz)", v, re.I) if 1 <= int(x) <= 400]
    return max(xs) if xs else None


def _pattern(v):
    for name, rx in (("Kardioīda (uztver no priekšas)", r"cardio|kardio|nier"), ("Visvirziena", r"omni|visvirzien|dookoln"),
                     ("Divvirzienu", r"bi-?directional|figure.?8|divvirzien|ósemk"), ("Stereo", r"stereo")):
        if re.search(rx, v, re.I):
            return name
    return None


def _bits(v):
    b = re.search(r"(16|24|32)\s*-?\s*bit", v, re.I)
    k = re.search(r"(44[.,]1|48|96|192)\s*k\s?hz", v, re.I)
    return " / ".join(x for x in ((b.group(1) + "-bit") if b else "", (k.group(1).replace(".", ",") + " kHz") if k else "") if x) or None


def _kgload(v):
    m = re.search(r"(\d{2,3})\s*kg", v, re.I)
    return int(m.group(1)) if m and 80 <= int(m.group(1)) <= 250 else None


def _material(v):
    for name, rx in (("Ekoāda", r"eko|eco|pu\b|pu leather|mākslīg|syntet|skóra ekolog"), ("Āda", r"\bāda\b|leather|skóra"),
                     ("Audums", r"audum|fabric|tekstil|materiał|tkanin"), ("Sietiņš (mesh)", r"mesh|siet")):
        if re.search(rx, v, re.I):
            return name
    return None


def _angle(v):
    xs = [int(x) for x in re.findall(r"(\d{2,3})\s*(?:°|grād|deg)", v, re.I) if 90 <= int(x) <= 180]
    return max(xs) if xs else None


def _armrest(v):
    m = re.search(r"\b([1-6])\s?D\b", v)
    return f"{m.group(1)}D" if m else None


HEADSET_FIELDS = [
    ("aconn", r"savienojum|pieslēg|connect|interfeis|interface|łączno|komunikac", _aconn),
    ("mic", r"mikrofon|microphone", _yesno),
    ("surround", r"telpisk|surround|skaņas sistēma|virtuāl", _surround),
    ("driver", r"skaļruņ|draiver|driver|membrān|przetwornik|dinamiķ", _driver),
    ("weight", r"svars|weight|waga|masa", _gweight),
    ("battery", r"akumulator|battery|baterij|darbības laiks|darba laiks|czas pracy", _hours),
]
MIC_FIELDS = [
    ("aconn", r"savienojum|pieslēg|connect|interfeis|interface|łączno", _aconn),
    ("pattern", r"virzien|polar|pattern|charakterystyk|kapsul", _pattern),
    ("bits", r"izšķirtspēj|bit|sample|diskretiz|rozdzielczo|próbkow", _bits),
]
CHAIR_FIELDS = [
    ("load", r"slodz|max.*svar|maksimālais svars|nestspēj|load|max(?:imum)? weight|obciążen|udźwig", _kgload),
    ("material", r"materiāl|apdare|pārklāj|material|tapicer|obicie", _material),
    ("angle", r"atzveltn|atgāz|reclin|odchyl|slīpum", _angle),
    ("arm", r"roku balst|elkoņ|armrest|podłokiet", _armrest),
]


def extract_headset_specs(html: str) -> dict:
    return _extract_by(HEADSET_FIELDS, html, (("surround", r"(7[.,]1\s?(?:surround|telpisk|virtual)?)", _surround), ("driver", r"(\d{2}\s*mm\s*(?:driver|draiver|skaļru))", _driver)))


def extract_mic_specs(html: str) -> dict:
    return _extract_by(MIC_FIELDS, html, (("pattern", r"(cardioid|kardioīd\w*|omnidirectional|bidirectional)", _pattern), ("bits", r"(\d{2}\s*-?\s*bit\s*/\s*\d{2,3}(?:[.,]\d)?\s*k\s?hz)", _bits)))


def extract_chair_specs(html: str) -> dict:
    return _extract_by(CHAIR_FIELDS, html, (("arm", r"\b([1-6]\s?D)\s*(?:roku|armrest|podłok)", _armrest),))


EXTRACTORS = {"videokartes": extract_specs, "dzesetaji": extract_cooler_specs, "spelu-peles": extract_mouse_specs, "spelu-klaviaturas": extract_keyboard_specs,
              "monitori": extract_monitor_specs, "portativie-datori": extract_laptop_specs, "spelu-datori": extract_laptop_specs,
              "ruteri": extract_router_specs, "spelu-austinas": extract_headset_specs, "mikrofoni": extract_mic_specs, "spelu-kresli": extract_chair_specs}


def update_details(data: dict, shops: dict, category=("videokartes", "dzesetaji", "spelu-peles", "spelu-klaviaturas", "monitori", "portativie-datori", "spelu-datori", "ruteri",
                                                         "spelu-austinas", "mikrofoni", "spelu-kresli"),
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
