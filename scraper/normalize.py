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


def gpu_model(title: str) -> dict | None:
    """Atgriež {'key': 'rtx-5070-ti-16gb', 'name': 'GeForce RTX 5070 Ti 16GB'} vai None."""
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
    if mem:
        name += f" {mem}GB"
        key_parts.append(f"{mem}gb")
    return {"key": "-".join(key_parts), "name": name}


MODEL_FNS = {"videokartes": gpu_model}
