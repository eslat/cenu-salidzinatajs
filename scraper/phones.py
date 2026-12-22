"""Telefonu modeļa atpazīšana: viens modelis + atmiņa = viena kartīte (krāsas kopā).
"Viedtālrunis Samsung Galaxy S26 FE 8GB 128GB Blueberry" un "Samsung Galaxy S26 FE, 8GB/128GB, Graphite" -> "Samsung Galaxy S26 FE 128 GB"."""
import re
import statistics

_BRANDS = [(n, re.compile(rx, re.I)) for n, rx in [
    ("Apple", r"\bapple\b|iphone"), ("Google", r"\bgoogle\b|\bpixel\b"), ("Xiaomi", r"xiaomi|\bredmi\b|\bpoco\b"),
    ("Motorola", r"motorola|\bmoto\b"), ("Ulefone", r"\bulefone|\brugking\b|\brugone\b|\bxever\b|^armor\b"), ("Hammer", r"\bhammer\b"), ("myPhone", r"\bmy\s?phone\b"),
    ("Samsung", r"samsung|\bgalaxy\b"), ("Nokia", r"\bnokia\b"), ("HMD", r"\bhmd\b"), ("Honor", r"\bhonor\b"), ("Oppo", r"\boppo\b"), ("realme", r"\brealme\b"),
    ("OnePlus", r"\boneplus\b"), ("Nothing", r"\bnothing\b"), ("Huawei", r"\bhuawei\b"), ("Sony", r"\bsony\b|\bxperia\b"), ("Blackview", r"\bblackview\b"),
    ("Doogee", r"\bdoogee\b"), ("Oukitel", r"\boukitel\b"), ("Maxcom", r"\bmaxcom\b"), ("Panasonic", r"\bpanasonic\b|\bkx-t"), ("Fairphone", r"\bfairphone\b"),
    ("ZTE", r"\bzte\b"), ("Nubia", r"\bnubia\b"), ("TCL", r"\btcl\b"), ("Vivo", r"\bvivo\b"), ("Infinix", r"\binfinix\b"), ("Unihertz", r"\bunihertz\b"),
    ("Beafon", r"\bbea-?\s?fon\b"), ("Emporia", r"\bemporia\b"), ("Doro", r"\bdoro\b"), ("Evolveo", r"\bevolveo\b"), ("eStar", r"\be-?star\b"), ("Crosscall", r"\bcrosscall\b"), ("Lenovo", r"\blenovo\b"), ("Mobiola", r"\bmobiola\b"),
    ("AGM", r"\bagm\b"), ("Hotwav", r"\bhotwav\b"), ("Fossibot", r"\bfossibot\b"), ("Gigaset", r"\bgigaset\b"), ("Sencor", r"\bsencor\b"), ("CAT", r"\bcat\b"),
    ("Kruger&Matz", r"kruger\s?&?\s?matz"), ("Aligator", r"\baligator\b"), ("Alcatel", r"\balcatel\b"), ("iGET", r"\biget\b"),
]]
# vārdi, kas nav modelis
_DESC = re.compile(r"^(?:viedt\w*|tālr\w*|talr\w*|mobil\w*|mobile|mob|telef\w*|tel|phone|telephone|smartphone|smartfon|gsm|jauns|jauna|new|the|for|ar|with|un|and|apple|google|xiaomi|samsung"
                   r"|motorola|sim|dual|dualsim|ds|div\w*|duāl\w*|hibrīd\w*|hybrid|android|ios|lte|[2345]g|nfc|ram|rom|eu|ee|global|senior\w*|elderly|flip-?phone|outdoor|rugged|izturīg\w*"
                   r"|wodoodporny|wytrzy\w*|gb|tb|wzmacnian\w*|militār\w*|izd\w*|bartype|klapk\w*|pantone|fifa|world|cup|edition|enterprise|izdevums)$", re.I)
_COLOR = set("""black white blue red green orange silver gold grey gray purple pink violet lavender graphite titanium midnight starlight obsidian charcoal navy mint cream teal sage
lilac brown yellow burgundy beige coral cyan indigo olive khaki turquoise bronze copper champagne rose cobalt ultramarine blueberry jetblack icyblue pistachio porcelain hazel jade lemongrass moonstone
melns melna melni balts balta zils zila zaļš zaļa sarkans sarkana oranžs oranža sudraba sudrabains zelta zelts pelēks pelēka violets violeta rozā dzeltens dzeltena brūns gaiši tumši debeszils zilganzaļš titāna
czarny biały niebieski czerwony zielony szary srebrny złoty modrý černý aurora awesome cosmic deep sky dark light phantom lunar arctic glacier forest ocean desert natural frost mist fog velvet
some space astro nebula twilight praline collection""".split())
_CAP = re.compile(r"(\d+(?:[.,]\d+)?)\s?(TB|GB|MB)\b", re.I)
_PAIR = re.compile(r"(?<![\d.,])(\d{1,4})\s?(?:GB)?\s?[/+_]\s?(\d{1,4})\s?(TB|GB)?(?![\d.,/])", re.I)
_STORAGE = {16, 32, 64, 128, 256, 512, 1024, 2048}
_STOP = re.compile(r"\s[-–—|/]\s|[,|(\[;]|\b\d{1,4}\s?[/+]\s?\d{1,4}\s?(?:GB|TB)|/\d+/\d+|\b\d+\s?(?:GB|TB|MB)\b|\b\d{1,2}[.,]\d+\s?(?:cm|collas|collu|\"|''|”)|\b\d{1,2}(?:[.,]\d+)?\s?(?:cm|collas|collu|\"|”)"
                   r"|\b(?:SM|TA|CPH|XT|RMX|UF|BV|MZB|PB)-?[A-Z]?\d{3,}\w*|\bTKORAL\w*|\bviedt\w*\s|\bmobil\w* t\w*", re.I)


def storage_of(text: str, mpn: str = "") -> tuple[int | None, int | None]:
    """(atmiņa, operatīvā atmiņa) gigabaitos: "8/256GB", "12GB RAM 512GB", "256/8 GB", "16GB/1TB"."""
    vals: list[int] = []
    rams = [int(x) for x in re.findall(r"\b(\d{1,2})\s?(?:GB\s?)?(?:RAM|operat\w*)\b", text, re.I)]
    text = re.sub(r"\b\d{1,2}\s?(?:GB\s?)?(?:RAM|operat\w*)\b", " ", text, flags=re.I)  # "16 GB RAM" nav atmiņas apjoms
    for m in _PAIR.finditer(text):
        if m.group(3) or re.match(r"\s?GB", text[m.end(1):m.end(1) + 3], re.I):
            a, b = int(m.group(1)), int(m.group(2))
            vals += [a, b * 1024 if (m.group(3) or "").upper() == "TB" else b]
    for m in _CAP.finditer(text):
        n, u = float(m.group(1).replace(",", ".")), m.group(2).upper()
        if u != "MB":
            vals.append(int(n * 1024) if u == "TB" else int(n))
    if not any(v in _STORAGE for v in vals):  # M79 nosaukums ir apgriezts, bet kodā ir "RMX5313_4_128_GLD" vai "S26-256"
        m = re.search(r"(?<!\d)(\d{1,2})[_/+](32|64|128|256|512)(?!\d)", mpn) or re.search(r"[-\s]()(128|256|512)\b", mpn)
        if m:
            vals += [int(x) for x in m.groups() if x]
    stor = max((v for v in vals if v in _STORAGE), default=None)
    ram = max(rams + [v for v in vals if stor and v < stor and v <= 24], default=None)
    return stor, ram


def _series(brand: str, t: str) -> str | None:
    """Lielajiem ražotājiem modelis pēc sērijas - neatkarīgi no tā, kas nosaukumā ir pirms un pēc tā."""
    if brand == "Apple":
        m = re.search(r"iphone\s?(air|se(?:\s?\(?(?:2020|2022|\d))?|\d{2}e?)\b\s*(pro\s?max|pro|plus|mini)?", t, re.I)
        return m and "iPhone " + re.sub(r"\s+", " ", f"{m.group(1)} {(m.group(2) or '').title()}").strip().replace("air", "Air")
    if brand == "Google":
        m = re.search(r"(?:pixel|google)\s?(\d{1,2}a?)\b[\s,]*(pro\s?xl|pro\s?fold|pro|xl|fold)?", t, re.I)
        return m and re.sub(r"\s+", " ", f"Pixel {m.group(1).lower()} {(m.group(2) or '').title()}").strip().replace("Xl", "XL")
    if brand == "Nothing":
        m = re.search(r"phone\s?\(?(\d\w?)\)?\s*(pro|lite|plus)?", t, re.I)
        return m and f"Phone ({m.group(1).lower()}){' ' + m.group(2).title() if m.group(2) else ''}"
    if brand == "Maxcom":  # "Maxcom Flip phone MM 815" = "Maxcom Comfort MM815, Gray"
        m = re.search(r"\bMM\s?(\d{3,4})\b", t, re.I)
        return m and f"MM{m.group(1)}"
    if brand == "Panasonic":  # burti beigās ir krāsa: KX-TU446EXG / EXB
        m = re.search(r"\bKX-?(T\w)\s?(\d{3,4})", t, re.I)
        return m and f"KX-{m.group(1).upper()}{m.group(2)}"
    if brand == "Samsung":
        m = re.search(r"\b(?:z\s?)?(flip|fold)\s?(\d+)\b\s*(fe|ultra|wide)?\b", t, re.I)
        if m:
            return f"Galaxy Z {m.group(1).title()}{m.group(2)}{' ' + (m.group(3).upper() if m.group(3).lower() == 'fe' else m.group(3).title()) if m.group(3) else ''}"
        m = re.search(r"\bx\s?cover\s?(\d+)\s*(pro)?\b", t, re.I)
        if m:
            return f"Galaxy XCover{m.group(1)}{' Pro' if m.group(2) else ''}"
        m = re.search(r"\bgalaxy\s+(?:sm-\w+\s+)?([asmf])\s?(\d{2})([es]?)\b(\s?\+|\s*(?:ultra|plus|fe|edge)\b)?", t, re.I)
        if m:
            suf = (m.group(4) or "").strip().lower()
            suf = {"+": "+", "plus": "+", "ultra": " Ultra", "fe": " FE", "edge": " Edge"}.get(suf, "")
            return f"Galaxy {m.group(1).upper()}{m.group(2)}{m.group(3).lower()}{suf}"
        return None
    if brand == "Xiaomi":
        m = re.search(r"\b(redmi\s+note|redmi|poco|xiaomi|mi)\s+([acfmxs]?\d{1,2}[actxs]?)\b((?:\s?(?:pro\+|pro|plus|max|ultra|lite|t|s|\+)(?=\W|$))*)", t, re.I)
        if m:
            fam = m.group(1).title()
            if fam in ("Xiaomi", "Mi"):
                fam = "Poco" if re.match(r"[cfmx]\d", m.group(2), re.I) else ""  # Dateks: "Xiaomi X8 Pro Max" = Poco X8 Pro Max
            suf = " ".join(x.title() for x in re.findall(r"pro\+|pro|plus|max|ultra|lite|t|s|\+", m.group(3), re.I))
            return re.sub(r"\s+", " ", f"{fam} {m.group(2).upper()} {suf}").strip().replace("Pro Plus", "Pro+").replace("Pro +", "Pro+")
    return None


def phone_model(title: str, mpn: str | None = None) -> dict | None:
    mpn = mpn or ""
    t = re.sub(r"\bule(?=armor|rugking|rugone)", "Ulefone ", title, flags=re.I)
    t = re.sub(r"\bule\b", "Ulefone", t, flags=re.I)
    t = re.sub(r"samsung(?=galaxy)", "Samsung ", re.sub(r"^_+", "", t), flags=re.I)
    t = re.sub(r"^(?:MOBILE PHONE|MOBILAIS TELEFONS|Mobilais t\w+|Viedt\w+|Smartphone|Smartfon|Telefon\w*|Planšetdatoram)\s+", "", t, flags=re.I)
    if re.search(r"\(GA\d{5}-\w\w\)", t) and not re.search(r"pixel", t, re.I):  # Eltek: "10 Pro 16/512GB Porcelanowy (GA10317-GB)"
        t = "Google Pixel " + t
    t = re.sub(r"\brugone\s+(?=xever)|\bXT\d{4}-\d\b|\bnokia\s+(?=hmd)|(?<=nokia )hmd\b", "", t, flags=re.I)
    brand = next((n for n, rx in _BRANDS if rx.search(t)), None)
    if not brand:
        return None
    stor, ram = storage_of(t, mpn)
    model = _series(brand, t)
    if not model and brand in ("Samsung", "Apple", "Google"):
        return None  # tikai kods "SM-F966BZSBEUB" - to pēc koda atrod place_unknown_storage
    if not model:
        s = re.sub(r"\([^)]*\)", " ", t)
        rx = dict(_BRANDS)[brand]
        s = re.sub(r"^\W+", "", re.sub(r"\b(?:%s)\b" % re.escape(brand), " ", s, flags=re.I)) if brand not in ("Xiaomi",) else s
        s = re.sub(r"\bbea-?\s?fon\b|\be-star\b|\bmy\s?phone\b", " ", s, flags=re.I)
        cut = next((m for m in _STOP.finditer(s) if m.start() > 2), None)
        s = s[:cut.start()] if cut else s
        toks = []
        for w in re.split(r"[\s/_]+", s):
            w = w.strip(".,:;-'\"")
            w = re.sub(r"(?<=\d)DS$", "", w)
            if not w or _DESC.match(w) or w.lower() in _COLOR:
                continue
            toks.append(w)
        toks = toks[:5]
        if not toks or not any(re.search(r"\d", x) or len(x) >= 4 for x in toks) or not rx:
            return None
        model = " ".join(toks)
    ee = " Enterprise Edition" if re.search(r"(?i:enterprise)|\bEE\b", title) or re.search(r"^SM-\w+EEE$", mpn) else ""
    base = re.sub(r"[^a-z0-9+]", "", model.lower()).replace("+", "plus") + ("ee" if ee else "")
    if not base:
        return None
    b = re.sub(r"[^a-z0-9]", "", brand.lower())
    cap = f" {stor // 1024} TB" if stor and stor >= 1024 else f" {stor} GB" if stor else ""
    return {"key": f"ph-{b}-{base}-{stor or 0}", "name": f"{brand} {model}{ee}{cap}"}


def _samsung_code(mpn: str | None) -> tuple[str, str] | None:
    """SM-S741BZVDEUE -> ("SMS741B", "D"): burts pēc krāsas nozīmē atmiņu (katram modelim savādāk)."""
    m = re.match(r"^SM-?([A-Z]\d{3}[A-Z])[A-Z]{2}([A-Z])E[A-Z]{2}", (mpn or "").upper())
    return (m.group(1), m.group(2)) if m else None


def _place_codes(products: dict) -> None:
    """M79: "Samsung SM-F966BZSBEUB viedtālrunis 20,3 cm (8"" - modeli atrod pēc koda sākuma (SM-F966B = Galaxy Z Fold7)."""
    names: dict[str, dict[str, int]] = {}
    for key, p in products.items():
        if key.startswith("ph-samsung-"):
            for o in p["offers"]:
                m = re.match(r"SM-?([A-Z]\d{3}[A-Z])", (o.get("mpn") or "").upper())
                if m:
                    b = key.rsplit("-", 1)[0]
                    names.setdefault(m.group(1), {}).setdefault(b[:-2] if b.endswith("ee") else b, 0)
                    names[m.group(1)][b[:-2] if b.endswith("ee") else b] += 1
    for key in [k for k in products if k.startswith("mpn-sm")]:
        m = re.match(r"mpn-sm([a-z]\d{3}[a-z])", key)
        v = names.get(m.group(1).upper()) if m else None
        if v:
            base = max(v, key=v.get)
            stor = storage_of(products[key]["offers"][0]["title"])[0] or 0
            name = next(p["name"] for k, p in products.items() if k.startswith(base + "-"))
            p = products.pop(key)
            products.setdefault(f"{base}-{stor}", {"key": f"{base}-{stor}", "name": re.sub(r"\s\d+\s[GT]B$", "", name) + (f" {stor} GB" if stor else ""), "offers": []})["offers"].extend(p["offers"])


def place_unknown_storage(products: dict) -> None:
    """M79 nosaukumi ir apgriezti, tāpēc atmiņa nav redzama. To nosaka pēc citiem veikaliem: tas pats ražotāja kods,
    Samsung koda atmiņas burts vai vienīgais šī modeļa variants ar līdzīgu cenu. Ja nevar noteikt, telefons paliek savā kartītē."""
    _place_codes(products)
    votes: dict = {}
    same: dict[str, str] = {}
    for key, p in products.items():
        if key.startswith("ph-") and not key.endswith("-0"):
            for o in p["offers"]:
                c = _samsung_code(o.get("mpn"))
                if c:
                    votes.setdefault(c, {}).setdefault(key.rsplit("-", 1)[1], []).append(1)
                if o.get("mpn"):
                    same.setdefault(re.sub(r"[^A-Z0-9]", "", o["mpn"].upper()), key)
    for key in [k for k in products if k.startswith("ph-") and k.endswith("-0")]:
        base = key[:-1]
        sib = [k for k in products if k.startswith(base) and k != key and k[len(base):].isdigit()]
        if not sib:
            continue
        p = products.pop(key)
        for o in p["offers"]:
            dest = same.get(re.sub(r"[^A-Z0-9]", "", (o.get("mpn") or "").upper()) or "-")
            if dest not in products or not dest.startswith(base):
                dest = None
            v = votes.get(_samsung_code(o.get("mpn")) or "", {})
            if not dest and v:
                best = max(v, key=lambda g: len(v[g]))
                dest = base + best if base + best in products else None
            if not dest and len(sib) == 1:
                med = statistics.median(x["price"] for x in products[sib[0]]["offers"])
                dest = sib[0] if 0.75 * med <= o["price"] <= 1.35 * med else None
            if dest:
                products[dest]["offers"].append(o)
            else:
                k = "ph?-" + re.sub(r"[^a-z0-9]+", "-", (o.get("mpn") or o["title"]).lower()).strip("-")
                products.setdefault(k, {"key": k, "name": o["title"], "offers": []})["offers"].append(o)


def tablet_model(title: str, mpn: str | None = None) -> dict | None:
    """Populārākās planšetes: iPad un Galaxy Tab - modelis + atmiņa + Wi-Fi vai mobilais internets (krāsas kopā). Pārējās grupē pēc koda."""
    t = title.replace("''", '"')
    stor, _ = storage_of(t, mpn or "")
    if not stor or stor < 32 or re.search(r"vāciņ|\bcover\b|\bcase\b|klaviat|keyboard|pencil|\+\s?KB|refurb", t, re.I):
        return None
    cell = re.search(r"cellular|\b[45]G\b|\bLTE\b|šūnu|mobilais internets|Wi-?Fi\s?\+\s?Cel", t, re.I)
    cap = f"{stor // 1024} TB" if stor >= 1024 else f"{stor} GB"
    m = re.search(r"\biPad\b", t, re.I)
    if m:
        fam = re.search(r"ipad\W+(?:\d{2}(?:[.,]\d)?\W+(?:collu\s+)?)?(pro|air|mini)\b|\b(gaisa)\b", t, re.I)
        size = re.search(r"\b(11|13)(?:[.,]\d)?\s?(?:\"|”|-?\s?inch|collu|collas|\b)", re.sub(r"\b11(?:th|\.)?\s?(?:gen|paaud)\w*", " ", t, flags=re.I))
        chip = re.search(r"\b(M\d|A1[5-9](?:\s?Pro)?)\b", t)
        fam = ((fam.group(1) or "air").lower().replace("gaisa", "air")) if fam else ""
        if fam in ("pro", "air"):
            gen = {("air", "2026"): "M4", ("air", "8"): "M4", ("air", "2025"): "M3", ("air", "7"): "M3", ("pro", "2025"): "M5", ("pro", "8"): "M5"}
            when = re.search(r"\b(202[56])\b", t) or re.search(r"\b([78])(?:th|\.)?\s?(?:gen|paaud)", t, re.I)  # "iPad Air 11 (2026)", "8. paaudze"
            chip = chip.group(1).upper() if chip else gen.get((fam, when.group(1))) if when else None
            if not size or not chip:
                return None
            model = f"iPad {fam.title()} {size.group(1)} {chip}"
        elif fam == "mini":
            year = re.search(r"\b(202[4-9])\b", t)
            if not chip and not year:
                return None
            model = "iPad mini 2026" if year and year.group(1) == "2026" else f"iPad mini {chip.group(1) if chip else 'A17 Pro'}"
        elif re.search(r"A16|\b11(?:th|\.)?\s?(?:gen|paaud)|\(?2025\)?", t, re.I):
            model = "iPad 11 A16"
            cell = cell or re.match(r"MD7", mpn or "")  # M79 nosaukums apgriezts pirms "Cellular", bet kods to pasaka
        else:
            return None
        brand = "Apple"
    else:
        m = re.search(r"\btab\s+(active\s?\d+|[as]\s?\d{1,2})\s*(\+|plus)?\s*(fe\s?\+|fe|ultra|lite|pro)?(\s?\+)?", t, re.I)
        if not m or not re.search(r"samsung|galaxy", t, re.I):
            return None
        base = re.sub(r"\s", "", m.group(1)).title() if "active" in m.group(1).lower() else re.sub(r"\s", "", m.group(1)).upper()
        suf = {"": "", "fe": " FE", "fe+": " FE+", "ultra": " Ultra", "lite": " Lite", "pro": " Pro"}[re.sub(r"\s", "", m.group(3) or "").lower()]
        plus = "+" if m.group(2) or (m.group(4) and suf != " FE+") else ""
        model = f"Galaxy Tab {base}{suf}{plus}" if suf == " FE" else f"Galaxy Tab {base}{plus}{suf}"
        code = re.search(r"SM-?X\d\d(\d)", f"{t} {mpn or ''}", re.I)  # SM-X520 = Wi-Fi, SM-X526 = 5G
        if code:
            cell = code.group(1) != "0"
        if re.search(r"(?i:enterprise)|\bEE\b", t) or re.search(r"^SM-\w+EEE$", mpn or ""):
            model += " Enterprise Edition"
        brand = "Samsung"
    net = "Wi-Fi + 5G" if cell else "Wi-Fi"
    base = re.sub(r"[^a-z0-9]", "", model.lower().replace("+", "plus").replace("enterpriseedition", "ee")) + ("cell" if cell else "wifi")
    return {"key": f"ph-{brand.lower()}-{base}-{stor}", "name": f"{brand} {model} {net} {cap}"}
