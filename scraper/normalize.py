"""Produktu nosaukumu normalizācija, lai vienu un to pašu modeli no dažādiem veikaliem sagrupētu kopā."""
import re

_GPU_RE = re.compile(
    r"\b(?P<fam>RTX|GTX|GT|RX|ARC\s*[AB])\s*-?\s*(?P<num>\d{3,4})\s*(?P<suf>TI\s*SUPER|TI|SUPER|XTX|XT|GRE)?\b",
    re.I,
)
_MEM_RE = re.compile(r"\b(\d{1,2})\s*G(?:B)?\b", re.I)


def parse_price(text: str) -> float | None:
    """'1 196,14 €' / '1673.99€' / '1\u00a0079,40 €' -> float."""
    if not text:
        return None
    m = re.search(r"(\d[\d\s\u00a0]*)(?:[.,](\d{1,2}))?\s*€", text)
    if not m:
        return None
    whole = re.sub(r"[\s\u00a0]", "", m.group(1))
    cents = m.group(2) or "0"
    return round(float(f"{whole}.{cents}"), 2)


_PRO_GPU_RE = re.compile(r"RTX\s*PRO|RTX\s*\d{4}\s*PRO\b|PRO\s+Blackwell|Quadro|\bAda\b", re.I)


# oficiālie atmiņas apjomi jaunākajiem modeļiem; citus apjomus nosaukumā uzskatām par kļūdu
_GPU_VRAM = {
    "rtx-5090": (32,), "rtx-5080": (16,), "rtx-5070-ti": (16,), "rtx-5070": (12,),
    "rtx-5060-ti": (8, 16), "rtx-5060": (8,), "rtx-5050": (8,),
    "rx-9070-xt": (16,), "rx-9070": (16,), "rx-9070-gre": (12,), "rx-9060-xt": (8, 16),
}


def gpu_model(title: str) -> dict | None:
    """Atgriež {'key': 'rtx-5070-ti', 'name': 'GeForce RTX 5070 Ti', 'vram': 16} vai None.
    Viens produkts katram GPU modelim; atmiņas apjoms (vram) ir piedāvājuma īpašība, pēc kuras var filtrēt."""
    if _PRO_GPU_RE.search(title):
        return None  # darbstaciju kartes (RTX PRO, Quadro, Ada) nejaucam ar spēļu modeļiem
    m = _GPU_RE.search(title)
    if not m:
        return None
    fam = re.sub(r"\s+", " ", m.group("fam").upper())
    num = m.group("num")
    suf = (m.group("suf") or "").upper()
    suf = re.sub(r"\s+", " ", suf)
    suf_pretty = {"TI": "Ti", "SUPER": "SUPER", "TI SUPER": "Ti SUPER"}.get(suf, suf)

    mem = None
    for mm in _MEM_RE.finditer(title):
        val = int(mm.group(1))
        if val in (1, 2, 3, 4, 6, 8, 10, 11, 12, 16, 20, 24, 32, 48):
            mem = val
            break

    if fam.startswith("ARC"):
        series = fam[-1]  # A vai B
        name = f"Intel Arc {series}{num}"
        key_parts = ["arc", f"{series.lower()}{num}"]
    else:
        brand = "GeForce" if fam in ("RTX", "GTX", "GT") else "Radeon"
        name = " ".join(p for p in [brand, fam, num, suf_pretty] if p)
        key_parts = [fam.lower(), num] + ([suf.lower().replace(" ", "-")] if suf else [])
    key = "-".join(key_parts)
    conflict = bool(mem and key in _GPU_VRAM and mem not in _GPU_VRAM[key])
    if conflict:
        mem = None  # veikala kļūda nosaukumā (piem. "RTX 5070 16GB")
    out = {"key": key, "name": name, "vram": mem}
    if conflict:
        out["doubtful"] = True  # modelis un atmiņa nesaskan - varbūt nosaukumā kļūda
    return out


_RYZEN_RE = re.compile(r"\bRyzen\s*(?:TM\s*)?(\d)\s+(?:PRO\s+)?(\d{4}[A-Z0-9]*)\b", re.I)
_CORE_RE = re.compile(r"\bCore\s*(?:TM\s*)?(?:(i[3579])\s*-?\s*(\d{4,5}[A-Z]*)|Ultra\s*(\d)\s*(?:Processor\s*)?(\d{3}[A-Z]*))\b", re.I)


def cpu_model(title: str) -> dict | None:
    m = _RYZEN_RE.search(title)
    if m:
        tier, num = m.group(1), m.group(2).upper()
        return {"key": f"ryzen-{tier}-{num.lower()}", "name": f"AMD Ryzen {tier} {num}"}
    m = _CORE_RE.search(title)
    if m:
        if m.group(1):
            tier, num = m.group(1).lower(), m.group(2).upper()
            return {"key": f"core-{tier}-{num.lower()}", "name": f"Intel Core {tier}-{num}"}
        tier, num = m.group(3), m.group(4).upper()
        return {"key": f"core-ultra-{tier}-{num.lower()}", "name": f"Intel Core Ultra {tier} {num}"}
    return None


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def mpn_model(title: str, mpn: str | None = None) -> dict | None:
    """Precēm bez īpaša modeļa nosaukuma grupē pēc ražotāja koda (MPN), citādi pēc nosaukuma."""
    if mpn:
        return {"key": "mpn-" + slug(mpn), "name": title}
    return {"key": slug(title)[:80], "name": title} if title else None


# Preces, kas veikala kategorijā iemaldījušās, bet nav komponentes (piem. durvju zvans videokartēs)
_JUNK_RE = re.compile(
    r"door\s?bell|\bchime\b|modular\s+cable|\bcable-|kabelis|top\s?load|atjaunots|refurb|backpack|mugursoma|\bdock\b|charging|riser|bracket|turētāj|thermal\s?paste|termopasta",
    re.I,
)


# Kategorijām, kur veikalu (piem. m79) sarakstos iemaldās citas preces, prasām atslēgvārdu
_MUST_RE = {
    "videokartes": re.compile(
        r"geforce|radeon|\brtx|\bgtx|\bgt\s?\d|quadro|\barc\b|graphics|grafik|videokart|\bgpu\b|\bvga\b"
        r"|instinct|nvidia|matrox|\bgv-[nr]\d|\brx\s?\d",
        re.I,
    ),
    "procesori": re.compile(
        r"ryz|\bcore\b|core\s?i\d|\bi[3579][- ]\d|ultra\s?\d|xeon|epyc|athl|pentium|celeron|threadripper"
        r"|\bcpu\b|processor|procesor|\ba[468]-\d{4}|\bfx-\d",
        re.I,
    ),
}

# preces, kas noteikti nepieder kategorijai, pat ja nosaukumā ir kāds atļautais vārds
_DENY_RE = {"videokartes": re.compile(r"\bxeon\b|\bepyc\b|threadripper", re.I)}


def is_junk(title: str, category: str | None = None) -> bool:
    """True, ja nosaukums nav komponente, ir atjaunota prece vai tikai zīmola nosaukums (piem. "AMD")."""
    t = (title or "").strip()
    if len(t.split()) < 2 or _JUNK_RE.search(t):
        return True
    must = _MUST_RE.get(category or "")
    if must and not must.search(t):
        return True
    deny = _DENY_RE.get(category or "")
    return bool(deny and deny.search(t))


MODEL_FNS = {"videokartes": gpu_model, "procesori": cpu_model}
