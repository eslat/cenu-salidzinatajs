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


_PRO_MODELS = [
    # (regex, nosaukums no grupām) - darbstaciju kartes: viens produkts katram modelim neatkarīgi no ražotāja/koda
    (re.compile(r"RTX\s*PRO\s*(\d{4})\b(?:\s*Blackwell)?(?:.*?\b(SFF|Max-?Q|Server))?", re.I),
     lambda m: f"NVIDIA RTX PRO {m.group(1)} Blackwell" + (f" {_PRO_VAR[m.group(2).lower().replace('-', '')]}" if m.group(2) else "")),
    (re.compile(r"RTX\s*(\d{4})\s*PRO\s*Blackwell", re.I), lambda m: f"NVIDIA RTX PRO {m.group(1)} Blackwell"),
    (re.compile(r"(?:RTX|NVIDIA)\s*(\d{4})(E)?\s*Ada|Quadro\s*RTX\s*(2000)(E)?\b", re.I),
     lambda m: f"NVIDIA RTX {m.group(1) or m.group(3)}{(m.group(2) or m.group(4) or '').upper()} Ada"),
    (re.compile(r"RTX\s*(\d{4})(E)?\s*Ada", re.I), lambda m: f"NVIDIA RTX {m.group(1)}{(m.group(2) or '').upper()} Ada"),
    (re.compile(r"RTX\s*A(\d{3,4})\b|(?:NVIDIA|PNY)\s+A(400|1000|2000|4000)\b", re.I), lambda m: f"NVIDIA RTX A{m.group(1) or m.group(2)}"),
    (re.compile(r"RTX\s*A(\d{3,4})\b", re.I), lambda m: f"NVIDIA RTX A{m.group(1)}"),
    (re.compile(r"\b(?:Quadro\s*)?T(400|600|1000)(E)?\b", re.I), lambda m: f"NVIDIA T{m.group(1)}{(m.group(2) or '').upper()}"),
    (re.compile(r"\b(L40S|L4|H100|H200|A100)\b", re.I), lambda m: f"NVIDIA {m.group(1).upper()}"),
    (re.compile(r"AI\s*PRO\s*R?(9700)", re.I), lambda m: "Radeon AI PRO R9700"),
    (re.compile(r"\bR9700\b", re.I), lambda m: "Radeon AI PRO R9700"),
    (re.compile(r"Radeon\s*PRO\s*(WX?)\s*(\d{4})", re.I), lambda m: f"Radeon PRO {m.group(1).upper()} {m.group(2)}" if m.group(1).upper() == "WX" else f"Radeon PRO W{m.group(2)}"),
    (re.compile(r"Instinct\s*(MI\d{3}X?)", re.I), lambda m: f"Radeon Instinct {m.group(1).upper()}"),
    (re.compile(r"Arc[\s-]*Pro[\s-]*(B\d{2})(?:[\s-]*(SUPER))?\b", re.I), lambda m: f"Intel Arc Pro {m.group(1).upper()}" + (" SUPER" if m.group(2) else "")),
    (re.compile(r"Radeon\s*(R[57])\s*(\d{3})\b", re.I), lambda m: f"Radeon {m.group(1).upper()} {m.group(2)}"),
    (re.compile(r"Matrox\s*(M\d{4})", re.I), lambda m: f"Matrox {m.group(1).upper()}"),
]
_PRO_VAR = {"sff": "SFF", "maxq": "Max-Q", "server": "Server Edition"}


def pro_gpu_model(title: str) -> dict | None:
    for rx, fn in _PRO_MODELS:
        m = rx.search(title)
        if m:
            name = fn(m)
            mem = next((int(x.group(1)) for x in _MEM_RE.finditer(title) if int(x.group(1)) in (2, 4, 8, 12, 16, 20, 24, 32, 48, 64, 72, 96, 141)), None)
            return {"key": "pro-" + slug(name), "name": name, "vram": mem}
    return None


def gpu_model(title: str) -> dict | None:
    """Atgriež {'key': 'rtx-5070-ti', 'name': 'GeForce RTX 5070 Ti', 'vram': 16} vai None.
    Viens produkts katram GPU modelim; atmiņas apjoms (vram) ir piedāvājuma īpašība, pēc kuras var filtrēt."""
    if _PRO_GPU_RE.search(title) or re.search(r"\bRTX\s*A\d{3,4}\b|AI\s*PRO|Radeon\s*PRO|Arc[\s-]*Pro|Instinct|\bR9700\b", title, re.I):
        return pro_gpu_model(title)  # darbstaciju kartes (RTX PRO, Quadro, Ada) nejaucam ar spēļu modeļiem
    title = re.sub(r"\bGeForce\s+(?=\d{3}\b)", "GeForce GT ", title, flags=re.I)  # "GeForce 210" = GT 210
    title = re.sub(r"\bGV-N(\d{4})", r"GV-N\1 RTX \1 ", title)  # Gigabyte kods GV-N5080... = RTX 5080
    title = re.sub(r"\bGV-N(7[13]0)", r"GT \1 ", title)
    m = _GPU_RE.search(title)
    if not m:
        return pro_gpu_model(title)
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


_RYZEN_RE = re.compile(r"\bRyzen\s*(?:TM\s*)?(\d)\s+(?:\d+C/\d+T\s+|R\d-)?(PRO\s+)?(\d{4}[A-Z0-9]*)\b", re.I)
_CORE_RE = re.compile(r"\bCore\s*(?:TM\s*)?(?:(i[3579])\s*-?\s*(\d{4,5}[A-Z]*)|Ultra\s*(\d)\s*(?:Processor\s*)?(\d{3}[A-Z]*))\b", re.I)
_ULTRA_RE = re.compile(r"\bIntel\s+Ultra\s*(\d)\s+(\d{3}[A-Z]*)\b", re.I)
_EPYC_RE = re.compile(r"\bepyc\b.*?\b([4789]\d(?!00)[0-9A-Z]\d(?:PX|P|F|X)?)\b(?!\s?(?:GHz|MB))", re.I)
_XEON_RE = re.compile(r"\bxeon\b\W*(?:scalable\s+|6\s+|w\s+)?(?:(gold|silver|bronze|platinum)\s+(\d{4}[A-Z]{0,2}\+?)|(E|w[3579]|E[357])-\s?(\d{4}[A-Z]{0,2}(?:\s?v\d)?)\b|(6\d{3}[A-Z]{0,2})\b)", re.I)
_CORE_BARE_RE = re.compile(r"\b(i[3579])\s?-\s?(\d{4,5}[A-Z]{0,2})\b", re.I)  # "Intel Core™ i9|i9-14900K"
_TR_RE = re.compile(r"(?:thr[a-z]*pp?e?r|ryzpro|\bTR)\s*(?:PRO\s*)?(\d{4}W?X)\b", re.I)
_INTEL_BOX_RE = re.compile(r"^BXC?80\d{3}(1[0-4]\d{3}[A-Z]{0,2})$", re.I)  # BX80715 + 14900K


def cpu_model(title: str, mpn: str | None = None) -> dict | None:
    if re.search(r"delid|TG-DEL|thermal grizzly", title, re.I):  # procesors ar noņemtu vāku - cita (dārgāka) prece
        return None
    box = _INTEL_BOX_RE.match(re.sub(r"[^A-Za-z0-9]", "", mpn or ""))
    if box:  # Intel kastes kodā ir pats modelis, tas ir drošāks par veikala nosaukumu
        num = box.group(1).upper()
        tier = {"1": "i3", "3": "i3", "7": "i7", "8": "i9", "9": "i9"}.get(num[2], "i5")
        return {"key": f"core-{tier}-{num.lower()}", "name": f"Intel Core {tier}-{num}"}
    m = _TR_RE.search(title)
    if m:
        num = m.group(1).upper()
        pro = "PRO " if num.endswith("WX") and num[0] >= "3" else ""
        return {"key": "threadripper-" + ("pro-" if pro else "") + num.lower(), "name": f"AMD Ryzen Threadripper {pro}{num}"}
    m = _RYZEN_RE.search(title)
    if m:
        tier, pro, num = m.group(1), m.group(2), m.group(3).upper()
        if pro:
            return {"key": f"ryzen-{tier}-pro-{num.lower()}", "name": f"AMD Ryzen {tier} PRO {num}"}
        return {"key": f"ryzen-{tier}-{num.lower()}", "name": f"AMD Ryzen {tier} {num}"}
    m = _EPYC_RE.search(title)
    if m and "epyc" in title.lower():
        return {"key": "epyc-" + m.group(1).lower(), "name": f"AMD EPYC {m.group(1).upper()}"}
    m = _XEON_RE.search(title)
    # serveru ražotāju komplekti (HPE, Dell, Lenovo: procesors ar dzesētāju un stiprinājumu) ir cita prece
    if m and brand_of(title) == "Intel" and not re.search(r"\bkit\b|komplekt|thinksystem|proliant|primergy", title, re.I):
        fam = (m.group(1) or "").title() or (m.group(3) or "").upper().replace("W", "w")
        num = re.sub(r"\s+", " ", (m.group(2) or m.group(4) or m.group(5)).upper()).replace("V", " v").replace("  ", " ")
        name = f"Intel Xeon {fam}{' ' if m.group(1) else '-' if fam else ''}{num}"
        return {"key": "xeon-" + slug(name[11:].replace("+", "plus")), "name": name}
    m = _ULTRA_RE.search(title)
    if m:
        return {"key": f"core-ultra-{m.group(1)}-{m.group(2).lower()}", "name": f"Intel Core Ultra {m.group(1)} {m.group(2).upper()}"}
    m = _CORE_RE.search(title)
    if m and not m.group(1):
        tier, num = m.group(3), m.group(4).upper()
        return {"key": f"core-ultra-{tier}-{num.lower()}", "name": f"Intel Core Ultra {tier} {num}"}
    m = m or _CORE_BARE_RE.search(title)
    if m:
        tier, num = m.group(1).lower(), m.group(2).upper()
        return {"key": f"core-{tier}-{num.lower()}", "name": f"Intel Core {tier}-{num}"}
    return None


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def mpn_model(title: str, mpn: str | None = None) -> dict | None:
    """Precēm bez īpaša modeļa nosaukuma grupē pēc ražotāja koda (MPN), citādi pēc nosaukuma."""
    m = re.sub(r"[^a-z0-9]", "", (mpn or "").lower())
    if len(m) >= 4:  # "CT-1000P3" un "CT1000P3" ir viens kods
        return {"key": "mpn-" + m, "name": title}
    return {"key": slug(title)[:80], "name": title} if title else None


# Preces, kas veikala kategorijā iemaldījušās, bet nav komponentes (piem. durvju zvans videokartēs)
_JUNK_RE = re.compile(
    r"door\s?bell|\bchime\b|modular\s+cable|\bcable-|kabelis|top\s?load|atjaunots|refurb|tosteris|\brenew(?:ed)?\b|\bT1A\b|teqcycle|\blietot[sa]\b|bojāts iepak|\(demo\)|open-?box|atv\.\s?iepak|backpack|mugursoma|\bdock\b|charging|riser|bracket|turētāj|thermal\s?paste|termopasta",
    re.I,
)


# Kategorijām, kur veikalu (piem. m79) sarakstos iemaldās citas preces, prasām atslēgvārdu
_MUST_RE = {
    # jābūt atpazīstamam GPU modelim, ne tikai vārdam "GPU"/"grafikas karte" (citādi iekļūst turētāji, korpusa daļas)
    "videokartes": re.compile(
        r"geforc|radeon|\bada\b|\brtx|\bgtx|\bgt\s?\d|quadro|\barc\b|instinct|firepro|matrox|\bnvs\b"
        r"|\bgv-[nr]\d|\brx\s?\d|\br[579]\s?\d{3}\b|\b[ahlt]\d{2,4}[es]?\b",
        re.I,
    ),
    "procesori": re.compile(
        r"ryz|\bcore\b|core\s?i\d|\bi[3579][- ]\d|ultra\s?\d|xeon|epyc|athl|pentium|celeron|threadripper"
        r"|\bcpu\b|processor|procesor|\ba[468]-\d{4}|\bfx-\d",
        re.I,
    ),
    # SSD: jābūt diska pazīmei (ne baterijas, sienas stiprinājumi, VoIP plates)
    # konsoles: tikai pašas spēļu ierīces (ne pulti, lādētāji, figūriņas)
    "konsoles": re.compile(
        r"playstation|\bps[45]\b|xbox|nintendo switch|switch (?:lite|oled|2)|steam deck|rog ally|legion go|\bclaw\b"
        r"|console|konsol|game box|retro|tetris|anbernic|miyoo|ayaneo|evercade|game stick|gamestick|handheld",
        re.I),
    # konsoļu aksesuāri: jābūt saistībai ar konsoli
    "konsolu-aksesuari": re.compile(
        r"playstation|\bps[345]\b|dualsense|dualshock|xbox|nintendo|switch|joy-?con|steam deck|rog ally|legion go|console|konsol"
        r"|gamepad|controller|kontrolier|\bpad\b|amiibo|splatoon", re.I),
    # spēļu zona: vispārīgos sarakstos (visas peles, klaviatūras, austiņas) atstāj tikai spēlēm domātās
    "spelu-austinas": re.compile(r"(?:gaming|gamer|spēļu|spelu|\bgame\b|esport|\bG\s?PRO\b|\bG\d{3}\b|hyperx|steelseries|razer|corsair|roccat|turtle ?beach|\bastro\b|\bepos\b|\brog\b|\btuf\b|\bgxt|genesis|redragon|marvo|endorfy|\bfury\b|white shark|krux|mad ?catz|glorious|zowie|cooler master|\bmsi\b|legion|alienware|arctis|kraken|\bcloud\b|quantum|inzone|pulse 3d|deathadder|viper|basilisk|naga|blackwidow|huntsman|\bapex\b|\brival\b|aerox|pulsefire|alloy|lamzu|pulsar|wooting|ducky|keychron|varmilo|akko|mehānisk|mechanical|\brgb\b)", re.I),
    "spelu-klaviaturas": re.compile(r"(?:gaming|gamer|spēļu|spelu|\bgame\b|esport|\bG\s?PRO\b|\bG\d{3}\b|hyperx|steelseries|razer|corsair|roccat|turtle ?beach|\bastro\b|\bepos\b|\brog\b|\btuf\b|\bgxt|genesis|redragon|marvo|endorfy|\bfury\b|white shark|krux|mad ?catz|glorious|zowie|cooler master|\bmsi\b|legion|alienware|arctis|kraken|quantum|inzone|pulse 3d|deathadder|viper|basilisk|naga|blackwidow|huntsman|\bapex\b|\brival\b|aerox|pulsefire|alloy|lamzu|pulsar|wooting|ducky|keychron|varmilo|akko|mehānisk|mechanical|\brgb\b)", re.I),
    "spelu-peles": re.compile(r"(?:gaming|gamer|spēļu|spelu|\bgame\b|esport|\bG\s?PRO\b|\bG\d{3}\b|hyperx|steelseries|razer|corsair|roccat|turtle ?beach|\bastro\b|\bepos\b|\brog\b|\btuf\b|\bgxt|genesis|redragon|marvo|endorfy|\bfury\b|white shark|krux|mad ?catz|glorious|zowie|cooler master|\bmsi\b|legion|alienware|arctis|kraken|quantum|inzone|pulse 3d|deathadder|viper|basilisk|naga|blackwidow|huntsman|\bapex\b|\brival\b|aerox|pulsefire|alloy|lamzu|pulsar|wooting|ducky|keychron|varmilo|akko|mehānisk|mechanical|\brgb\b)", re.I),
    "vr-brilles": re.compile(r"\bvr\b|virtu|quest|vive|pico|index|meta|reality|realitāt|brilles|\bar glasses|xreal", re.I),
    "spelu-pultis": re.compile(r"controller|kontrolier|gamepad|pults|pultis|\bpad\b|joy-?con|dualsense|dualshock|joystick|stūre|wheel|\bpedāļ|pedal|arcade|fight ?stick|flight|hotas|throttle|racing", re.I),
    # datori un perifērija
    "monitori": re.compile(r"monitor|\b\d{2}(?:[.,]\d)?\s?(?:\"|”|''|collu|coll|inch|in\b)|\b\d{2,3}\s?hz\b|\bips\b|\bva\b|oled|\bfhd\b|\bqhd\b|uhd|wqhd|\b4k\b|1920\s?x|2560\s?x|3440\s?x|3840\s?x|displej|display|ekrān", re.I),
    "portativie-datori": re.compile(r"laptop|notebook|portatīv|klēpjdator|macbook|thinkpad|ideapad|yoga|legion|vivobook|zenbook|\brog\b|\btuf\b|expertbook|probook|elitebook|zbook|pavilion|omen|victus|envy|spectre|latitude|vostro|inspiron|xps|precision|aspire|swift|nitro|predator|travelmate|\bkatana\b|\bcyborg\b|\bthin\b|modern \d|prestige|stealth|raider|titan|vector|\bcrosshair\b|galaxy book|surface laptop|chromebook|matebook|magicbook|\bloq\b|thinkbook|v1[45]|dynabook", re.I),
    "spelu-datori": re.compile(r"gaming|spēļu|spelu|\brtx|radeon rx|\bgtx|geforce|\brx\s?\d{4}|\barc b|\bomen\b|legion|\brog\b|predator|aurora|alienware", re.I),
    # rūteri: jābūt rūtera vārdam vai zināmai rūteru sērijai (veikalu sadaļās ir arī komutatori, durvju lasītāji, kabeļi)
    "ruteri": re.compile(r"router|rūter|ruteri|maršrut|marsrut|\bmesh\b|wi-?fi|\blte\b|\b5g\b|\b4g\b|archer|\bdeco\b|keenetic|\bax\d{3,5}\b|\bbe\d{3,5}\b|\bac\d{3,4}\b"
                        r"|\bhap\b|\bhex\b|\brb\d{3,4}|\bccr\d|chateau|\bl009|dream (?:machine|router)|\bud[mr]\b|unifi express|gateway|\bucg\b|zenwifi|tl\s?-\s?(?:mr|wr)|\bflex\d{3}|\brut\w*\d|\bnx\d{3}", re.I),
    "arejie-diski": re.compile(r"ssd|hdd|disk|drive|\d+\s?[GT]B\b|my passport|elements|expansion|one touch|t[579]\b|extreme|portable|ārēj|external", re.I),
    "usb-zibatmina": re.compile(r"usb|flash|zibatm|zibatmiņ|pendrive|stick|datatraveler|ultra|cruzer|\b\d+\s?GB\b", re.I),
    "web-kameras": re.compile(r"web|kamera|camera|\bcam\b|brio|\bc9\d{2}\b|\bc[2-9]\d{2}\b|streamcam|kiyo|facecam", re.I),
    "mikrofoni": re.compile(r"mikrofon|microphone|\bmic\b|yeti|quadcast|seiren|wave:?\s?\d|\bsm7|\bat20\d{2}|rode|podmic|nt-?usb|solocast|\bfifine\b", re.I),
    "kabeli-adapteri": re.compile(r"hdmi|displayport|\bdp\b|usb-?c|type-?c|thunderbolt|\bdvi\b|\bvga\b|mini ?dp", re.I),
    # termopasta un termopaliktņi
    "termopasta": re.compile(
        r"past|grease|compound|termo|thermal ?pad|špakt|spilv|plāksn|metāl|cryofuze|paliktn|\bpads?\b|putty|phasesheet|kryosheet|\bsheet\b|heat absorber|siltuma izkliedētāja"
        r"|\bmx-\d|kryonaut|kryo|hydron|duronaut|conductonaut|\bnt-h\d|\btp-\d|husky|silicon \d|\bTG-\d|termošpakt|termopapīr|W\s?/?\s?m\s?·?\s?K",
        re.I),
    "diskdzini": re.compile(r"dvd|\bcd\b|blu-?ray|\bbd\b|\bodd\b|optisk|optycz|optical|sdrw|\bGP\d{2}|\bGH\d{2}|zendrive|rakstītāj|writer|recorder|diskdzin|burner|\bSB[CW]-|\bDW\d{3}|hlds|\bGUD\d|\bodd\b", re.I),
    "hdd": re.compile(r"\bhdd\b|hard|cietais|disk|drive|\d+\s?[GT]B|\brpm\b|barracuda|ironwolf|skyhawk|exos|ultrastar|\bwd\b|toshiba", re.I),
    "operativa-atmina": re.compile(r"ddr|dimm|\bram\b|memory|atmiņ|pamięć|\b\d+\s?GB\b|\d+G[BX]?\d|\bKVR|\bKF\d|\bKCP|\bCT\d|\bF[345]-", re.I),
    "ssd": re.compile(r"ssd|nvme|sata|m\.2|cietviel|legend|internal|iekšēj|cietais disk|solid|\bSAS\b|\bU\.[23]\b|pci|\d+\s*[GT]B?\b|\d+T\d", re.I),
    # elektronika
    "telefoni": re.compile(r"phone|tālrun|talrun|telefon|viedtālr|iphone|galaxy|redmi|xiaomi|poco|pixel|motorola|\bmoto\b|nokia|\bhmd\b|realme|oneplus|honor|oppo|vivo|nothing|myphone|maxcom|blackview|doogee|ulefone|oukitel|\bcat\b|zte|tcl|xperia|huawei|fairphone|kx-tu|estar|sencor|emporia|beafon|alcatel|mescomp|dual sim|\b[45]g\b|\d+\s?GB", re.I),
    "plansetdatori": re.compile(r"tablet|planšet|plansetd|\bipad|\btab\b|\btab\s?[a-z]?\d|tab\d|\bpad\b|\bpad\s?\d|matepad|megapad|kidstab|\bpad\d|\d+\s?GB|fire hd|iconia", re.I),
    "televizori": re.compile(r"\btv\b|televiz|telewiz|\bqled|\boled|\bqned|nanocell|\b\d{2,3}\s?(?:\"|”|''|collu|colla|coll|inch)|\b\d{2}[A-Z]{2,4}\d{3,5}", re.I),
    "_viedpulksteni": re.compile(r"watch|pulksten|aproce|\bband\b|smart ?band|\bfit\b|fitnes|tracker|gredzen|\bring\b|forerunner|fenix|f[eē]nix|venu|instinct|vivoactive|vivomove|amazfit|garmin|polar|suunto|coros|\bsw-\d|\bfw\d|psmart|oromed|\bactive\b", re.I),
    "_austinas": re.compile(r"austiņ|austin|headphone|headset|earphone|earbud|\bbuds?\b|buds\d|airpods|earpods|in-?ear|over-?ear|on-?ear|\btws\b|true wireless|słuchawk|kopfhörer|\bmdr-|\bwh-|\bwf-|jabra|tune|evolve|freebuds|soundcore|\bcloud\b|kraken|blackshark|arctis|\bg pro\b|savi|\beh\d{3}|\bmhs-|sennheiser|beyerdynamic|audio-technica|\bath-", re.I),
    "printeri": re.compile(r"print|drukā|drua|drukark|daudzfunkc|\bmfp|\bmfc|\bdcp|\bhl-|laserjet|deskjet|officejet|envy|smart ?tank|pixma|ecotank|workforce|i-?sensys|maxify|selphy|pantum|xerox|workcentre|versalink|\blbp|\bmf\s?\d|kyocera|ecosys|lexmark|ricoh|\boki\b|zebra|all-in-one|\baio\b|label|uzlīmju|\bpt-|\bql-|laser|expression|\bxp-\d|instax link|\bet-\d", re.I),
    "fotokameras": re.compile(r"kamera|camera|\bcam\b|fotoaparāt|\beos\b|lumix|\balpha\b|\ba\d{4}\b|\bzv-|x-t\d|x-s\d|x-m\d|x100|instax|pixpro|realishot|realikids|kiddypix|kidizoom|gopro|hero\s?\d|osmo|insta360|\bdc\d{4}|coolpix|nikon|canon|sony|fujifilm|panasonic|olympus|om system|ricoh|pentax|leica|kodak|polaroid|agfa|holga|lustrzank|bezspoguļ|mirrorless|dslr|\bmilc\b|kompakt|videokamer|camcorder|handycam|printomatic|goxtreme|aquapix|ilford|black\d{3}", re.I),
    "power-bank": re.compile(r"power ?bank|powerbank|akumulator|enerģijas krātuv|energijas kratuv|ārējā baterij|\d[\d\s]*mah\b|portable charger|magsafe battery|ārēj|\bpower\b|qi2", re.I),
}

# preces, kas noteikti nepieder kategorijai, pat ja nosaukumā ir kāds atļautais vārds
_DENY_RE = {"videokartes": re.compile(
    r"\bxeon\b|\bepyc\b|threadripper|stiprinājum|turētāj|holder|\bmount|vertikāl|korpusa detaļ|universāl"
    r"|sinhronizācij|\bsync\b|adapter|\bkvm\b|extender|\bhid\b|\bstatīv|\bsupport\b|\bcooler\b|waterblock|ūdens bloks",
    re.I),
    # dzesētāji, ventilatori, planšetu vāciņi u.c., kas iemaldās procesoru sarakstos (bet "TRAY + Cooler" ir procesors)
    "procesori": re.compile(
        r"radiatora ventilator|ventilatora komplekt|termisk\w* ventilator|heatsink|\bfan\b(?! ?less)|\bdeqster\b|vāciņ|\bcase\b|\bcover\b|zelts",
        re.I),
    # telefoni u.c. ierīces, kuru nosaukumā ir "128GB"
    # ārējie korpusi un cietie diski (HDD) SSD sarakstā
    "ssd": re.compile(r"batter|energizer|stiprinājum|voip|vertical|external|ārēj|\busb\b|usb-c|\b(?:10|15) ?000\b|\brpm\b|apgr", re.I),
    "operativa-atmina": re.compile(r"wyświetlacz|\blcd\b|batter|bater|akumul|cmos|notatnik|\baxis\b|charger|lādētāj|adapter|(?<![-/])\b[45]G\b|smartphone|viedtālrun|mobilais tālrun|planšet|\btablet\b", re.I),
    # servera platformas, barošanas bloki, sīkas plates un moduļi, kas nav mātesplates
    "matesplates": re.compile(
        r"komputer\b|\bshuttle\b|platform|barebone|barošanas bloks|\bpsu\b|sistēma\b|sistēmas audio|\bsystem\b|uzmava|administrēšanas modul|saskarnes plate"
        r"|meitasplate|aizmugures panel|cipherlab|terminālim|\bmodulis\b|\buno r4\b|\blcd\b|mātes padome|c tipa kartes|\b[1-4]U\b|mini component|skaļrun|speaker|tumba|\bMX[- ]ST\d|moduł|\bTPM\b|front\b.*panel|case acc|elitedesk|^galven|\bTB128FU\b|monitoriem|videoconf",
        re.I),
    # rūpnieciskie / telekomunikāciju (DIN sliedes, 12/24/48 V) bloki, lādētāji u.c. nav datora barošanas bloki
    "barosanas-bloki": re.compile(r"przetwornic|buforow|impulsow|przetwornic|buforow|\bgan\b|swissten|pulsar|vidos|\bDRF-|\d+\s?V\s?\d+(?:[.,]\d)?\s?A\b|\b\d{1,2}V\d|\bdin\b|mean ?well|\b[NHESM]DR-\d|\bDR[CLPU]-|\bLRS-|\bDL2-|PWR-\d+-\d+|PWR-IE|industri|rūpniec|komutācijas barošanas|\bGPV\b|\b(?:12|24|48)\s?V\s*(?:\/|DC\b|līdzstrāv)|\b48V\b|charger|lādētāj|travel|PSC-12|cambium|\bPoE\b|kontaktligzd|montāžas kārba|shēmas plate|barošanas gals|\bhama\b|laskomex|schneider|ernitec|watercool|slēgšanas barošanas|\bCAC-\d"
        r"|^\d+\s?(?:W|vatu)\b|DL\d{3}|ML\d{3}|\b1U\b|HTPLG|ht\s?plg|hot\s?plug|hot-plug|karstās|kopēj\w* slot|common slot|\bG[5-9]\b|^SPS\b|hepb|maiņstrāvas barošanas apgāde|\bHPE?\b|\bdell\b|lenovo|fujitsu|supermicro|redundant|rezerves barošanas|(?<!pc/)(?<!pc-/)server|serverim|synology|qnap|qi2|kickstand|wireless|bezvadu|trafo|transformat|\bLED\s?\d|barkan|\bpoly\b|star micronics|epson|digitus|netgear|shoes|apavi|dynafit|14fan|gaming box|stiprinājum|kronšteins|mount\b|\bTV\b|mikrotik|televes|picokom|\d+\s?mA\b", re.I),
    # dzesētāji: termopastas, paliktņi, klēpjdatoru paliktņi un istabas ventilatori nav datora dzesētāji
    "dzesetaji": re.compile(
        r"thermal\s?grizzly|conducton|thermal\s?(?:grease|paste|pad|compound)|termopast|minus pad|kapton|\bgrease\b|notebook|laptop|klēpjdator|cooling pad"
        r"|telp|galda ventilator|grīdas|stāvvent|desk fan|tower fan|ventilators ar|pedestal|\bstand\b|statīv|vīna|mini fan|usb fan|portatīv"
        r"|m\.2\b|\bssd\b|nvme|logotip|\blogo\b|tīrīš|\bipa\b|isopropy|clean|rotaļ|plīš|plush|leantoys|dinozaur|fidget|riepu|mērītāj|skrūv|griezēj|termopudel|thermos|\bfiltr|dust filter|spilventiņ|ptm7950|mounting kit|montāžas komplekt|mocowa|thinkcentre|\btoy\b"
        r"|dzesēšanas sistēmas de|cooling system part|ūdens bloks|\bwater ?block\b|\bWB\b|\bEK-FC|EK-Quantum Torque|sūknis|\bpump\b|terminālis|\bterminal\b|adapter|šķidrums|coolant|kristāli|\bradiators\b|radiatora bloks|fitting|eiszapfen|eisfluegel|eisdecke|vairāku barošanas|do wentylatorów|splitter|sadalītāj|^[A-Za-z][\w!.-]*(?:\s[A-Za-z][\w!.-]*)?\s[\d-]{5,}\s*$",
        re.I),
    "monitori": re.compile(r"neomounts|monitory|uchwyt|stiprinājum|kronšte|turētāj|holder|\bmount|\barm\b|\barms\b|statīv|\bstand\b(?!.*monitor)|kabelis|cable|privacy|privātum|filtr|tīrīš|clean|light ?bar|apgaismojum|lamp|soundbar|skaļrun|speaker|aizsarg|protector|adapter|\bdock|kvm|switch\b|projektor|projector|\btv\b|televiz|planšet|tablet|interaktīv|interactive|touch kiosk|signage", re.I),
    "portativie-datori": re.compile(r"klēpjdatoram|\b\d{2,3}\s?W,|\b\d{1,2}(?:[.,]\d{1,2})?\s?V\b|schutzhülle|track ?cap|atomic mass|star wars|\bEHS\b|warranty|garantij|\bNV\d{3}|taurus|\(GB\d{3}\)|\bsoma\b|\bbag\b|backpack|mugursom|sleeve|maciņ|\bcase\b|lādētāj|charger|adapter|\bpsu\b|barošanas|baterij|battery|akumul|\bdock|stacij|\bstand\b|statīv|paliktn|cooling pad|dzesēšanas paliktn|klaviat|keyboard|\bpele\b|\bmouse\b|aizsarg|protector|plēve|film\b|skin|uzlīm|vāciņ|\bcover\b|lock\b|slēdzen|ekrāna matrica|\blcd\b|displejs|matrica|atmiņ|\bram\b|\bssd\b|cietais|kabelis|cable|replicator|replikator|rezerves|spare", re.I),
    "spelu-datori": re.compile(r"hyperion|\bGR701\b|btf edition|monitor|laptop|notebook|portatīv|klēpjdator|klaviat|keyboard|\bpele\b|\bmouse\b|austiņ|headset|korpuss\b|\bcase\b(?!.*(?:rtx|ryzen|core))|videokarte$|\bkrēsl|chair", re.I),
    "ruteri": re.compile(r"\bcrs\d|\bcss\d|access reader|\bdoor\b|keystone|patch|\bq?sfp|\bdac\b|\bnvr\b|cloudkey|display cast|poweramp|starter kit|vision|tray|rack|\bstand\b|montāžas|antena|antenna|kabelis|cable|stiprinājum|\bmount|barošanas|power supply|adapter(?!.*(?:router|rūter))|\bpoe\b injector|injektor|\bsfp\b|switch\b|komutator|\bcard\b|karte|usb wi-?fi|usb adapter|pcie|access point|piekļuves punkt|\bcpe\b|\bltu\b|replacement|repl\b|battery|powerline|range extender|pastiprinātāj|repeater", re.I),
    "arejie-diski": re.compile(r"enclosure|korpus|\bcase\b|maciņ|soma|kabelis|cable|\bdock|stacij|adapter|reader|lasītāj|\bnas\b|bez diska|without (?:hdd|disk)|\bmicro ?sd|\bsd card|atmiņas kart|zibatm|flash drive|pendrive", re.I),
    "usb-zibatmina": re.compile(r"micro ?sd|\bsd\b|\bsdxc\b|\bsdhc\b|memory card|atmiņas kart|lasītāj|reader|\bhub\b|centrmezgl|adapter|kabelis|cable|\bssd\b|\bhdd\b|lādētāj|charger|ventilator|\bfan\b|lamp|gaism|\blight\b|\bled\b|klaviat|\bpele\b|mouse|skaļrun|speaker|\bkey\b|yubi|security key|\bbluetooth\b|wi-?fi|dongle|ethernet|lan\b", re.I),
    "web-kameras": re.compile(r"statīv|tripod|\bstand\b|stiprinājum|\bmount|vāciņ|\bcover\b|privacy|ring ?light|gaismas gredz|lamp|\blight\b|kabelis|cable|adapter|drošības kamera|ip kamera|\bip cam|novērošan|surveillance|dashcam|videoreģistr|action cam|sporta kamera|gopro|insta360|dron", re.I),
    "mikrofoni": re.compile(r"statīv|\bstand\b|\barm\b|boom|pop ?filt|filtr|shock ?mount|stiprinājum|\bmount|kabelis|cable|adapter|foam|windscreen|vēja|sūklis|\bxlr\b(?!.*mikrofon)|austiņ|headset|skaļrun|speaker|karaoke|kaklasait|lavalier|lapel|ierakstītāj|recorder|interfeis|interface|mixer|mikser", re.I),
    "kabeli-adapteri": re.compile(r"lādētāj|charger|barošanas|power ?(?:supply|adapter)|\bhub\b|centrmezgl|\bdock|stacij|stiprinājum|\bmount|kronšte|\btv\b|televiz|splitter(?!.*hdmi)|extender|pagarinātāj(?!.*(?:hdmi|usb))|kvm|capture|uztveršan|grabber|matrix|switch\b|pārslēgs|monitor\b|\bssd\b|enclosure|korpus|\bcase\b|maciņ", re.I),
    "spelu-peles": re.compile(r"paliktn|mouse ?pad|mousepad|bungee|grip tape|skates|kājiņ|\bfeet\b|komplekt|\bset\b|\bcombo\b|klaviat|keyboard", re.I),
    "spelu-klaviaturas": re.compile(r"keycap|taustiņu vāciņ|wrist|plaukstas|ipad|planšet|tablet|\bfolio\b|\bcase\b|maciņ|kabelis|cable|switch(?:es)? (?:set|pack)|slēdži", re.I),
    "spelu-austinas": re.compile(r"ausu spilven|ear ?pads?|\bstand\b|statīv|turētāj|kabelis|cable|adapter|mikrofon(?!s?\b.*austiņ)", re.I),
    "spelu-kresli": re.compile(r"floor ?(?:pad|mat)|\bmata\b|\bpad\b|grīdas|paklāj|\bmat\b|ritentiņ|\bwheels?\b|castor|kāju paliktn|footrest|cushion|spilven|pārvalk|cover|galda|desk\b", re.I),
    "vr-brilles": re.compile(r"\bcase\b|maciņ|soma|\bbag\b|kabelis|cable|lādē|charg|stand|statīv|turētāj|lens|lēca|facial|interface|siksn|strap|cover", re.I),
    "konsolu-aksesuari": re.compile(r"mouse ?pad|peles palikt", re.I),
    "speles": re.compile(r"gift ?card|dāvanu kart|\bkarte\b.*(?:psn|xbox|nintendo)|subscription|abonement|\bmonths?\b|mēneš", re.I),
    "pelu-paliktni": re.compile(r"delnu balst|plaukstas balst|wrist", re.I),
    "spelu-pultis": re.compile(r"adapteris|quick release|lādē|charg|stacij|station|dock|etui|\bcase\b|maciņ|soma|uzlīm|skin|thumb ?grip|\bgrips?\b|kabelis|cable|turētāj|holder|stand\b|statīv|\bcover\b|vāciņ|baterij|battery|\bmAh\b|mount", re.I),
    "hdd": re.compile(r"\bssd\b|nvme|external|ārēj|\busb\b|portable|enclosure|korpus|docking|\bdock|adapter|kabel|cable|my passport|elements|armor|\bHBA\b|laserjet|printerim", re.I),
    "skanas-kartes": re.compile(r"\b\d(?:[.,]\d)?\s?m\b|trrs|kabel|cable|austiņ|headset|mikrofon|microphone|skaļrun|speaker", re.I),
    "diskdzini": re.compile(r"adapter|zasilacz|bracket|brcket|atskaņotāj|player|\bdisc\b|\b(?:10|25|50|100)\s?(?:pcs|gab|pack)|spindle|cake ?box|matē|printable|tukš|blank", re.I),
    "termopasta": re.compile(r"deltamate|coolant|\b\d(?:[.,]\d)?\s?L\b|fitting|drożn|horizon|matrix|\baio\b|\b(?:240|280|360|420)\b(?!\s?x)|radiator|liqu|\bcl\d{3}|\brl\d{3}|\bfan\b|ventilator|cooler|dzesētāj|rāmi|frame|bracket|mounting|stiprinā|\bkit\b(?!.*past)", re.I),
    "konsoles": re.compile(
        r"\bvr2?\b|virtuālās realitātes|brilles|\bdo (?:nintendo|ps[45]|xbox|konsol)|\bfor (?:nintendo|ps[45]|playstation|xbox)|priekš (?:nintendo|ps|xbox)|\(switch 2\)|\bmAh\b|glass|\bglas|8bitdo|\bmouse\b|\bpele\b|keyboard|tastatūr|guitar|ģitār|\bdrums?\b|bungas|aizsargstikl|maciņ|etui|hartowan|dokując|pokrowiec|ładowar|podstawk|folia|nakładk|szkło|torba|futerał|uchwyt|osłon|remote|pults|tālvad|charging|lādē|(?<!play)station|expansion card|storage|amiibo|splatoon|figūr|nakład|\bpad\b|controller|kontrolier|pad[óo]w|\btrust\b|dualsense|dualshock"
        r"|joy-?con|mouse|pele|cooler|\bfan\b|\bstand\b|statīv|\bcase\b|soma|maciņ|\bbag\b|cable|kabel|skin|uzlīm|aizsarg|protector|stiklu|grip|headset|austiņ"
        r"|\bkarta\b|memory card|atmiņas kart|\bdock\b|steering|stūre|thrustmaster|hotas|t\.flight|shifter|pedals?\b|game\b.*(?:edition|deluxe)|\bspēle\b",
        re.I),
    # klēpjdatoru somas, maciņi u.c.
    "korpusi": re.compile(r"maciņ|\bsleeve\b|\bpouch\b|soma\b|\bbag\b|telefona|planšet|\bhdd\b.*(?:enclosure|korpus)|ārēj\w* korpus|laptop|pavad|\blente\b|puzzl|briefcase|portfel|backpack|mugurso|shoulder strap|^already en|plaukta stiprinājums|rotaļ|zewnętrzn|pioneer|darbvirsma|cover lcd|lcd cover|ladeschrank", re.I),
    # elektronika: piederumi, kas iemaldās veikalu sadaļās
    "telefoni": re.compile(r"vāciņ|maciņ|\bcover\b|aizsargstikl|ekrāna aizsarg|screen protector|tempered|\bglass\b|lādētāj|charger|kabelis|\bcable\b|turētāj|holder|\bstand\b|statīv|siksniņ|\bstrap\b|selfie|power ?bank|adapter|sim kart|atmiņas kart|memory card|austiņ|earbuds|airpods|\bwatch\b|pulkstenis|tablet|planšet|\bpad\b|galaxy tab|\btab\b|magsafe|\bādas\b|\bvā$|velsa", re.I),
    "plansetdatori": re.compile(r"\bstand\b|statīv|holder|turētāj|halterung|riser|charger|lādēt|\bglass\b|stikl|vāciņ|maciņ|\bcover\b|^(?!.*(?:planšetdator|tablet|\bpad\b)).*(?:keyboard|klaviatūr|\bpen\b|pencil|pildspalv|stylus)|adapter|\bhub\b|replikator|\bkit\b|tape|\blto\b|charger box|mount|soma|\bbag\b|sleeve|futlār|grafikas|graphic|wacom|xp-pen|huion|kabelis|\bcable\b|aizsarg|etui|targus|rakstīšanai|writing|laptopa|laptop|flextop|bakker|compulocks|enclosure|kiosk", re.I),
    "televizori": re.compile(r"mount|stiprin|kronšt|bracket|wall|statīv|\bstand\b|pults|remote|kabelis|\bcable\b|antena|antenna|tv ?box|android box|uztvērēj|receiver|dekoder|\bstick\b|chromecast|fire tv|apple tv|projektor|projector|^(?!.*\btv\b).*monitor|ratiņ|prezentāciju|trolley|\bcart\b", re.I),
    "viedpulksteni": re.compile(r"\brouter\b|^(?:siksn|strap|band for|watch band)|siksniņa|replacement (?:strap|band)|rezerves|lādētāj|charger|kabelis|\bcable\b|aizsargstikl|screen protector|protective (?:case|film)|aizsargplēv|\bdock\b|turētāj|holder|rokaspulksten|rokas pulksten|(?:sieviešu|vīriešu) (?:hronogrāfa )?pulksten|kvarc|hronogrāf|paul lorens|casio(?!.*(?:smart|g-squad))|\bguess\b|pacific|zeppelin|bauhaus|testarossa|jordan kerr|g\.rossi|skmei|\bsoma\b|dry bag|vr glasses|milanese loop|^(?!.*\bwatch\b).*(?:band|loop)\s*-\s*(?:s/m|m/l)|jostas komplekt", re.I),
    "austinas": re.compile(r"ausu spilven|ear ?pads?|spilventiņ|\bstand\b|statīv|turētāj|hanger|kabelis|\bcable\b|adapter|lādēt|charger|case for|maciņ|vāciņ|\btips\b|uzgaļ|skaļruņ|speaker|pebble|klaviatūra|\blamp|sports kit", re.I),
    "skalruni": re.compile(r"car speaker|automašīn|auto skaļ|\bkfc-|\bts-[a-z]\d|\bcs-[a-z]{2}\d|kabelis|\bcable\b|stiprin|mount|bracket|statīv|\bstand\b|turētāj|pults|remote|adapter|lādēt|charger|maciņ|\bcase\b|\bcover\b|vāciņ|microphone|mikrofons\b|headset|austiņ", re.I),
    "printeri": re.compile(r"^(?:tinte(?!s printer)|tusz|toner|kārtridž|cartridge|ink\b|papīr|paper|uzlīmes|labels?\b)|tonera kasete|tintes kasetne|ink cartridge|photo paper|fotopapīr|ribbon|\btze-|\bdk-\d|maintenance box|apkopes|drum unit|fuser|kabelis|\bcable\b|\btray\b|paplāt|\bstand\b|statīv|tape drive", re.I),
    "fotokameras": re.compile(r"remote trigger|backup camera|atpakaļgaitas|dashcam|videoreģistr|\bip\b|novērošan|surveillance|web ?cam|webkamer|\bpaper\b|papīr|(?<!\+ )\bfilm\b|filma|kasetne|cartridge|^objektīv|^lens|soma|\bbag\b|statīv|tripod|stiprin|mount|akumulator|battery|lādēt|charger|kabelis|\bcable\b|atmiņas karte|memory card|siksn|\bstrap\b|filtr|\bcase\b|futlār|vāciņ|time-?lapse|timelapse|časosběr|tri-x|\b\d{3}tx\b|portra|colorplus|ultramax|\bhp5\b|\bfp4\b", re.I),
    "power-bank": re.compile(r"solar panel|saules panel|^(?!.*mah).*(?:lādētājs|charger|kabelis|\bcable\b)|adapter\b|vāciņ|maciņ|\bcase\b", re.I),
}


_PSU_SMALL = re.compile(r"zasila|netzteil|klēpjdator|laptop|notebook|\busb\b|usb-?[ac]\b|adapter|lādētāj|charger", re.I)


# acīmredzami kļūdainas cenas (veikala lapas kļūda), piem. korpuss par 251 911 €
MAX_PRICE = {"korpusi": 3000, "barosanas-bloki": 3000, "matesplates": 5000, "operativa-atmina": 30000,
             "ssd": 40000, "procesori": 30000, "videokartes": 100000,
             "dzesetaji": 2000, "hdd": 10000, "skanas-kartes": 3000, "diskdzini": 1000, "termopasta": 300, "konsoles": 3000, "konsolu-aksesuari": 1000,
             "speles": 200, "spelu-pultis": 2500, "spelu-austinas": 1000, "spelu-klaviaturas": 800, "spelu-peles": 500, "pelu-paliktni": 300, "spelu-kresli": 2000, "vr-brilles": 3000,
             "monitori": 5000, "portativie-datori": 8000, "spelu-datori": 10000, "ruteri": 1500, "arejie-diski": 3000,
             "usb-zibatmina": 500, "web-kameras": 500, "mikrofoni": 1500, "kabeli-adapteri": 200,
             "telefoni": 3000, "plansetdatori": 3000, "televizori": 15000, "viedpulksteni": 2500, "austinas": 1500,
             "skalruni": 3000, "printeri": 5000, "fotokameras": 10000, "power-bank": 1000}


# pārāk lēti, lai būtu īsta prece (lādētāji, rezerves daļas u.c. veikala datoru sadaļās)
MIN_PRICE = {"portativie-datori": 150, "spelu-datori": 350, "monitori": 50,
             "telefoni": 15, "plansetdatori": 40, "televizori": 60, "viedpulksteni": 12, "austinas": 5, "skalruni": 5,
             "printeri": 25, "fotokameras": 15, "power-bank": 5}


def is_accessory(title: str) -> bool:
    """Konsoles piederums (nevis pati konsole): maciņš, aizsargstikls, pults, lādētājs u.c."""
    return bool(_DENY_RE["konsoles"].search(title or "")) and bool(_MUST_RE["konsolu-aksesuari"].search(title or ""))


_COOL_POS = re.compile(r"fan|ventil|wentyl|l[uü]fter|cool|dzes|aio\b|liquid|šķidr|freezer|radiator|\b\d{2,3}\s?mm\b|\b\d{2,3}\s?x\s?\d{2,3}|\bpwm\b|argb|\brgb\b|heatsink|tower|\bNF-|\bNH-|\bNL-|alpine|\bP\d{1,2}\b|pure (?:wings|rock|loop)|silent wings|dark rock|shadow rock|light wings|eisbaer|galahad|kraken|hyper|castle|assassin|peerless|phantom spirit|frozen|gammaxx|\bA[GKSW]?\d{3}\b|\bL[ESTQ]\d{3}|\bAW-\d|\bXF\d{3}|XPF\d|SL-INF|uni fan|\bLC\d{3}|\bCL-F|\bST\d{2,3}\b|\bRS-?\d|\bAF\d{2,3}|\bSP\d{2,3}|\bQL\d|\bLL\d|\bML\d|\bF\d{2,3}\b|pera|stella|fortis|grandis|spartan|polaris|wraith|\bL-\d{4,5}|\bA-\d{2}\b|ryujin|ryuo|\bice|kühler|chłodz|^cpu\b|alpenf|noiseblocker|rampage|redragon|titan|cryorig|silentware|sudokoo|tryx|tcomas|mystique", re.I)
_COOL_ACC = re.compile(r"\bNM-[A-Z]|\bNA-(?!FK)[A-Z]|antywibr|kołk|kolki|anti-?vibration|\brumba\b|^(?!.*\b(?:pack|fans?|ventilator\w*)\b).*\bhub\b|\bfan hub\b(?!.*pack)|kontrolieris|vibrācij|atvienošan|anti-?vibr|metāla|grill|\breste\b|^montāž|montāžas kom|pagarinātāj|\bCL-O\d|\bCL-W\d{3}-\w+-A\s+(?:datora dzesēšanas|computer cool)|^Thermaltake CL-W\d{3}-[\w-]+$|\bpacific\b|G\s?1/4|PETG|\btube\b(?! fan)|caurules|concentrate|\b\d(?:[.,]\d)?\s?g\b|seagate|CLR-M2|ZM-MH10", re.I)


def _core_brand(t: str) -> str | None:
    b = brand_of(t)
    return None if b in _PERIPH_NAMES else b


def is_junk(title: str, category: str | None = None) -> bool:
    """True, ja nosaukums nav komponente, ir atjaunota prece vai tikai zīmola nosaukums (piem. "AMD")."""
    t = (title or "").strip()
    if len(t.split()) < 2:
        return True
    j = _JUNK_RE.search(t)
    # termopastas kategorijā pati termopasta nav lieka; konsoļu komplektos mēdz būt "charging" u.c.
    if j and not (category == "termopasta" and re.search(r"paste|termopast", j.group(0), re.I)) \
            and not (category == "konsolu-aksesuari" and re.search(r"charging|dock|kabelis|cable", j.group(0), re.I)) \
            and not (category == "kabeli-adapteri" and re.search(r"cable|kabelis|riser", j.group(0), re.I)) \
            and not (category in ("portativie-datori", "monitori", "spelu-datori", "web-kameras", "ruteri", "telefoni", "plansetdatori", "viedpulksteni", "austinas", "skalruni", "fotokameras") and re.search(r"charging|dock|\bcable-", j.group(0), re.I)) \
            and not (category == "power-bank" and re.search(r"charging|kabelis|\bcable-", j.group(0), re.I)):
        return True
    must = _MUST_RE.get(category or "")
    if must and not must.search(t):
        return True
    # lādētāji / adapteri barošanas blokos: ja nav īstas datora jaudas (300 W+), tas nav datora barošanas bloks
    if category == "barosanas-bloki" and _PSU_SMALL.search(t) and not re.search(r"\bATX|80\s?\+|80\s?plus|modular|\b(?:[3-9]\d{2}|1\d{3}|2\d{3})\s?(?:W|Watt)\b", t, re.I):
        return True
    # dzesētāji: veikalu sarakstos iejukušas citas preces (bērnu auto, sastatnes, instrumentu koferi u.c.)
    if category == "dzesetaji" and re.search(r"akumulator|lamborghini|sastatn|scaffold|rusztowan|ride-?on|bērnu|\bauto\b|\bcars?\b|4x4|pinokio|\bmāja\b|videoreģistr|dashcam|teleskop|stipr[iī]nājum|\bskava\b|eiskoffer|koferis|\bcase\b.*tool|instrument", t, re.I):
        return True
    # dzesētāji: jābūt skaidri redzamam, ka tas ir ventilators/dzesētājs (vārds, izmērs vai zināms ražotājs), un tas nav piederums (rumba, reste, stiprinājums, savienojums)
    if category == "dzesetaji" and (_COOL_ACC.search(t) or not (_COOL_POS.search(t) or _core_brand(t))):
        return True
    # baltais saraksts: datora barošanas blokam jābūt zināmam ražotājam vai skaidrai jaudai (piem. 500W)
    if category == "barosanas-bloki" and not _core_brand(t) and not re.search(r"\b\d{3,4}\s?(?:W|Watt|vat)", t, re.I):
        return True
    deny = _DENY_RE.get(category or "")
    return bool(deny and deny.search(t))


# ---------- barošanas bloki: viens produkts katram modelim (krāsas un "E" varianti kopā) ----------
_PSU_W = re.compile(r"\b(\d{3,4})\s?(?:W\b|W(?=[,\s)])|vat|watt)", re.I)
_PSU_TOK = re.compile(r"[A-Za-z0-9][A-Za-z0-9-]*[A-Za-z0-9]")
_PSU_SKIP = re.compile(r"\d+(?:W|V|mm|cm|pin|mAh)?|80PLUS|ATX\d*|SFX|TFX|PCIe\d*|\d+-pin|V\d|G\d|PG\d", re.I)
_PSU_GENERIC = set("""barošanas bloks bloka bloku barosanas power supply psu unit datora datoram pc atx sfx sfx-l tfx plus gold bronze silver
platinum titanium standard white black melns balts melna balta edition series modular fully semi full non pcie atx3 atx 3 0 1 5 v2 v3
ii iii eu ver pfc active aktīvo with ar w vatu netzteil zasilacz gaming argb rgb cybenet low noise thermalprotect new 2024 2025
paaudze 3. nm unit mod baro anas avots avotu vienība kont kontakt""".split())


def _strip_specs(t: str) -> str:
    """M79 pieliek nosaukumam priekšā tehnisko aprakstu ("Mātes plates chipset: ... | ASUS PRIME ...")."""
    head, sep, tail = t.rpartition(" | ")
    return tail if sep and ":" in head else t


def psu_model(title: str) -> dict | None:
    """'Akyga AK-B1-500E 500W' un 'AK-B1-500 Basic 500W' -> viens produkts 'Akyga AK-B1-500'.
    Ja nav modeļa koda: ražotājs + sērija + jauda, piem. 'ASUS Prime 750W'."""
    title = _strip_specs(title)
    brand = brand_of(title)
    wm = _PSU_W.search(title)
    w = int(wm.group(1)) if wm else None
    for m in _PSU_TOK.finditer(title):
        tok = m.group(0)
        if _PSU_SKIP.fullmatch(tok) or not re.search(r"[A-Za-z]{1,}", tok):
            continue
        nums = [int(x) for x in re.findall(r"\d{3,4}", tok)]
        if not ((w and w in nums) or (not w and any(300 <= n <= 2000 for n in nums))):
            continue
        tok = re.sub(r"(-\d{3,4})E$", r"\1", tok, flags=re.I)  # AK-B1-500E = AK-B1-500
        if not re.match(r"[A-Za-z]", tok):  # "750G": pieliek sērijas vārdu pirms tā (Gamemax GS 750G)
            prev = [x for x in re.findall(r"[A-Za-z]+", title[:m.start()]) if x.lower() not in _PSU_GENERIC and not (brand and x.lower() in brand.lower().split())]
            tok = (prev[-1].upper() + " " + tok) if prev else tok
        key = re.sub(r"[^a-z0-9]", "", tok.lower())
        bkey = slug(brand) if brand else ""
        return {"key": "psu-" + (bkey + "-" if bkey else "") + key, "name": f"{brand} {tok.upper() if len(tok) < 12 else tok}".strip() if brand else tok}
    if not (brand and w):
        return None
    keep = {"gold", "bronze", "silver", "platinum", "titanium"}  # vienas sērijas Gold un Bronze ir dažādi bloki
    words = [x for x in re.findall(r"[A-Za-z][A-Za-z0-9+-]*(?:\s\d{1,2}\b(?![.,]\d))?", re.sub(r"\(.*?\)", " ", title))
             if (x.lower() not in _PSU_GENERIC or x.lower() in keep) and not re.search(r"\d{3}", x)]
    words = [x for x in words if x.lower() != brand.lower() and not any(x.lower() == b.lower() for b in re.findall(r"\w+", brand)) and x.lower() not in ("xpg", "msi", "mag", "mpg", "meg")]
    base = [x for x in words if x.lower() not in keep][:2]
    eff = [x for x in words if x.lower() in keep][:1] if len(base) < 2 else []  # "TUF Gold" ≠ "TUF Bronze"
    series = " ".join(base + eff).title()
    if not series:
        return None
    return {"key": "psu-" + slug(f"{brand} {series} {w}"), "name": f"{brand} {series} {w}W"}


# ---------- mātesplates: ražotājs + sērija + čipsets + modelis, bez tehniskajiem aprakstiem ----------
_MB_CHIP = re.compile(r"\b([ABHQWXZ]\d{3}[A-Z]{0,2}|TRX\d{2}|WRX\d{2})(?=[-\s/,]|$)", re.I)
_MB_SERIES = {"mag", "mpg", "meg", "pro", "prime", "tuf", "rog", "strix", "proart", "crosshair", "maximus", "phantom", "steel", "legend", "taichi", "nova", "lightning", "livemixer", "challenger", "gaming"}
_MB_STOP = re.compile(r"\b(?:ddr[345]|lga\s?\d+|am[45]\b|socket|ligzda|intel|amd|e-?atx|m-?atx|micro\s?atx|mini[-\s]?itx|\batx\b|\bitx\b|mātesplat|motherboard|płyta|mainboard|pamatplat|s\d{4}|\d+\s?gb|ar\b|with\b|procesor\w*|ražotāj\w*)|[,(|:]|\s[-–]\s", re.I)
_MB_DROP = {"white", "balts", "balta", "black", "melns", "edition"}


_MB_SPLIT = re.compile(r"(?<=[A-Z0-9])(?=(?:WIFI|ICE\b|DDR4|TOMAHAWK|CHALLENGER|ROCK|GEN5|CREATOR|HERO|EXTREME|LIGHTNING|EAGLE|AORUS|GAMING)|(?<=[A-Z])[ABHXZ][5-8]\d0)")


def _mobo_from_mpn(brand: str, mpn: str) -> str:
    """Multicore plates nosaukums ir tikai tehnisks apraksts ("Mainboard|ASUS|Intel B760 Express|..."), modelis ir ražotāja kodā:
    "PRIMEB760M-KD4" -> "ASUS PRIME B760M K DDR4", "B850-A-ELITE-WF7-ICE-1-1" -> "Gigabyte B850 AORUS ELITE WIFI7 ICE"."""
    t = re.sub(r"[-_\s]+", " ", mpn.upper()).strip()
    if brand in ("Gigabyte", "Biostar"):
        t = re.sub(r"(?: REV)?\s?\d[ .]\d$", "", t)  # plates revīzija ("1.1") nosaukumos parasti nav
    t = re.sub(r"\bWF(?=\d)", "WIFI", re.sub(r"(?<=[A-Z])WF(?=\d)", " WIFI", t))
    if brand == "Gigabyte":
        t = re.sub(r"(?<=[\dEM]) ?A ?(?=(?:ELITE|ELT|MASTER|PRO)\b|ELITE)", " AORUS ", t).replace(" ELT", " ELITE").replace(" G X", " GAMING X")
    if brand == "ASUS":
        t = re.sub(r"(?<!D)D4\b", " DDR4", t)
        t = re.sub(r"^TUF ?GAM(?:ING)?", "TUF GAMING ", re.sub(r"^(?:ROG ?)?(?=STRIX|CROSSHAIR|MAXIMUS)", "ROG ", t))
        t = re.sub(r"^(ROG (?:STRIX|CROSSHAIR|MAXIMUS)|PROART|PRIME)", r"\1 ", t)
        t = re.sub(r"\bFGAM(?:ING)?", "F GAMING", t.replace("HGAM ", "H GAMING "))
    if brand == "MSI":
        t = re.sub(r"^(MAG|MPG|MEG|PRO) ?", r"\1 ", t)
    t = re.sub(r"([ABHXZ]\d{3}M?)(?!(?:E|M|I|AM)(?:\s|$))(?=[A-Z])", r"\1 ", _MB_SPLIT.sub(" ", t))  # "B550PRO4" -> "B550 PRO4"
    t = re.sub(r"\s+", " ", re.sub(r"WIFI(?=I+\b)", "WIFI ", t)).strip()
    t = re.sub(r"\bM 2$", "M.2", re.sub(r"\bR(\d) (\d)$", r"R\1.\2", t))
    if brand != "Gigabyte":
        t = re.sub(r"([ABHXZ]\d{3}[EM]?) (?=(?:[A-Z]|PLUS|PII|HDV|HVS)\b)", r"\1-", t)
    return f"{brand} {t}"


def mobo_model(title: str, mpn: str | None = None) -> dict | None:
    """'MSI MAG B760M MORTAR WIFI II DDR5' un 'Mātesplate MSI MAG B760M MORTAR WIFI II (7D96-...)' -> viens produkts."""
    if title.count("|") >= 3:
        b = brand_of(title)
        if not b or not mpn:
            return None
        title = _mobo_from_mpn(b, mpn)
    title = re.sub(r"\bD4\b", "DDR4", _strip_specs(title))  # ASUS "PRIME H610M-E D4-CSM" = DDR4 versija
    brand = brand_of(title)
    if not brand:  # M79 dažreiz nosaukumā nav ražotāja: "PRO H610M-E", "PRIME H610M-E DDR4 CSM"
        brand = "ASUS" if re.search(r"\b(?:prime|tuf|rog|strix|proart)\b", title, re.I) else "Gigabyte" if re.search(r"aorus", title, re.I) else None
    if brand == "Gigabyte":  # saīsinājumi: "X870E A ELITE WF7 ICE" = "X870E AORUS ELITE WIFI7 ICE", "GAMING X B860M" = "B860M GAMING X"
        title = re.sub(r"\bA (?=(?:ELITE|MASTER|PRO)\b)", "AORUS ", title)
        title = re.sub(r"\bG X\b", "GAMING X", title)
        title = re.sub(r"\b(GAMING X|EAGLE)\s+([ABHXZ]\d{3}[EM]?)\b", r"\2 \1", title, flags=re.I)
        title = re.sub(r"\bICE\s+(W(?:I-?)?FI?\s?\d\w?)", r"\1 ICE", title, flags=re.I)
        title = re.sub(r"(X870E? AORUS (?:ELITE|MASTER|PRO) X)(?=\s+ICE\b|\s*$|\s+-)", r"\g<1>3D", title, flags=re.I)
    m = _MB_CHIP.search(title)
    if not m or brand in ("AMD", "Intel", "NVIDIA"):
        return None
    brand = brand or ""  # bez ražotāja: "mb--proh610mgddr4", run.py pievieno tādai pašai plates kartītei ar ražotāju
    pre = [w for w in re.findall(r"[A-Za-z]+", title[:m.start()]) if w.lower() in _MB_SERIES]
    rest = title[m.start():]
    stop = _MB_STOP.search(rest, m.end() - m.start())
    rest = rest[:stop.start()] if stop else rest
    rest = re.sub(r"\bWF(?=\d)", "WIFI", rest)
    if brand == "Gigabyte":
        rest = re.sub(r"\s(?:\(?rev\.?\s*)?\d\.\d\)?\s*$", "", rest, flags=re.I)
    words = [w for w in re.split(r"[\s/]+", rest) if w and w.lower() not in _MB_DROP][:7]
    name = " ".join([*(w.upper() for w in pre), *words]).strip()
    # Intel 600/700 sērijas platēm ir divas versijas: ar DDR4 (nosaukumā "DDR4"/"D4") un ar DDR5 (parasti bez norādes),
    # tāpēc "MSI PRO H610M-E" un "MSI PRO H610M-E DDR5" ir viena plate, bet "... DDR4" - cita
    name = re.sub(r"\s*\bDDR5\b", "", name, flags=re.I)
    if re.search(r"\bDDR[45]\s+GEN\s?5\b", title, re.I) and not re.search(r"gen\s?5", name, re.I):
        name += " GEN5"  # "B760M GAMING X DDR4 GEN5" ir cita plate nekā bez GEN5
    if re.search(r"\bDDR4\b", title, re.I) and not re.search(r"ddr4", name, re.I) and re.match(r"[BHZ][67]\d0", m.group(1), re.I):
        name += " DDR4"
    key = re.sub(r"[^a-z0-9]", "", name.lower()).replace("gaming", "")  # "TUF GAMING B650" = "TUF B650"
    if brand == "ASRock":  # "X870 PG Riptide" = "Phantom Gaming X870 Riptide"
        key = re.sub(r"phantom|(?<=\d)pg|(?<=\d[eim])pg", "", key)
    if len(key) < 4:
        return None
    return {"key": "mb-" + slug(brand) + "-" + key, "name": f"{brand} {name}".strip()}


# ---------- korpusi, dzesētāji u.c.: ražotājs + modeļa nosaukums (bez aprakstiem, krāsām, kodiem iekavās) ----------
_GEN_STOP = re.compile(r"\s[-–—]\s|[,|(\[]|:", re.I)
_GEN_SKIP = set("""datora korpuss korpusa korpusi korpus case computer pc chassis obudowa gehäuse midi mid mid-tower modular full tower gaming atx matx itx e-atx eatx
dzesētājs dzesētāji ventilators ventilatori ventilatoru procesora cpu cooler fan fans chłodzenie wentylator lüfter kühler
skaņas karte sound card ārējā ārējais iekšējais iekšējā external internal usb diskdzinis drive optiskais
black white melns melna balts balta pelēks grey gray silver rgb argb a-rgb led with ar un and the new
termopasta thermal paste grease pasta dzesēšanas sistēma sistēmas augstas veiktspējas kompakts""".split())


_PIPE_KIND = re.compile(r"(?:case|korpuss|cpu cooler|case fan|fan|cooler)$", re.I)
_PIPE_SPEC = re.compile(r"\b(?:(?:micro|mini|flex|e|m)?[ -]?(?:atx|dtx|itx)|btf|midi|(?:midi|mini|micro)?\s?tower|(?:colour|krāsa)\b.*|case product|not included|supported)\b|^pc$|^\d+\s?(?:mm|db|cfm)?$"
                        r"|^(?:black|white|gr[ae]y|silver|pink)\b(?!.*\d)", re.I)


def _pipe_title(t: str) -> str:
    """Multicore: "CPU Cooler|CORSAIR|NAUTILUS II 240 RS LCD|All-in-one liquid cooler|120 mm|..." -> "CORSAIR NAUTILUS II 240 RS LCD".
    Modelis mēdz būt arī beigās: "Case|OCYPUS|ATX/ITX|Black|Midi Tower|PC|Gamma C70 ARGB|GAMMA-C70-BKG400XX-GL"."""
    segs = [x.strip() for x in t.split("|")]
    if len(segs) < 5 or not _PIPE_KIND.match(segs[0]):
        return t
    brand = segs[1]
    named = [re.sub(r"\s*\([^)]*\)", "", x).strip() for x in segs[2:]]
    model = next((x for x in named if len(x) > 1 and (not _PIPE_SPEC.search(x) or x.lower().startswith(brand.lower() + " "))), None)
    if not model or model != segs[2] and re.fullmatch(r"[A-Z0-9.]+(?:-[A-Z0-9.]+)*", model) and re.search(r"\d", model) and len(model) >= 6:  # tikai ražotāja kods
        return t
    model = re.sub(rf"^{re.escape(brand)}\s+", "", model, flags=re.I)
    model = re.sub(r"\s+mid$", "", model, flags=re.I)
    model = re.sub(r"\b011(?=\b|D)", "O11", model)  # Lian Li "011 Vision" = "O11 Vision"
    if brand.upper() == "ADATA" and "xpg" not in model.lower():
        model = "XPG " + model
    if re.search(r"a-?rgb|illumination yes", t, re.I) and "rgb" not in model.lower():
        model += " ARGB"
    return f"{brand} {model}"


def generic_model(title: str) -> dict | None:
    """'Arctic P12 Pro PST, Black' un 'ARCTIC P12 PRO PST melns | Korpusa ventilators' -> viens produkts."""
    title = _pipe_title(_strip_specs(title))
    brand = brand_of(title)
    if not brand or title.count("|") >= 3 or brand in ("AMD", "Intel", "NVIDIA"):
        return None
    t = re.sub(r"\(.*?\)", " ", title)
    t = re.sub(r"\b\d\s?-?(?:pack|in-?1)\b|\b(?:triple|dual|twin)[\s-]pack\b", " ", t, flags=re.I)  # gabalu skaitu pieliek zemāk
    bw = {w.lower() for w in re.findall(r"\w+", brand)} | {brand.lower(), brand.lower().replace(" ", "-")}
    toks = []
    for w in re.findall(r"[\w+.-]+|\S", t):
        if _GEN_STOP.match(w) or w in ("-", "–", "—"):
            if toks:
                break
            continue
        lw = w.lower().strip(".-")
        if not re.search(r"\w", lw) or lw in bw or lw in _GEN_SKIP or re.fullmatch(r"\d+(?:[.,]\d+)?(?:mm|cm|rpm|w|db|cfm|g|gb)", lw):
            continue
        toks.append(w)
        if len(toks) == 5:
            break
    if not toks:
        return None
    name = " ".join(toks)
    pack = re.search(r"\b(\d)\s?(?:-?\s?pack|gab|gb\.|pcs|x\b|in-?1\b)|\b(triple|tripl)", title, re.I)  # 3 gab. komplekts ≠ 1 ventilators
    if pack:
        name += f" ({pack.group(1) or 3} gab.)"
    key = re.sub(r"[^a-z0-9]", "", name.lower())
    if len(key) < 3:
        return None
    return {"key": "m-" + slug(brand) + "-" + key, "name": f"{brand} {name}"}


_COOL_DESC = re.compile(r"\b(?:CPU\s+)?(?:Air|Liquid|Water)\s+(?:CPU\s+)?Cool(?:er|ing)\b|\bLiquid\b(?!\s+Freezer)|\bWhite\s+Box\b|\bBox\b|\bAIO\b|\ball-in-one\b"
                        r"|\bWater ?Cooling\b|\bšķidruma\b|\bšķidrumdzes\w*|\būdens\w*|\bgaisa\b|\bprocesor\w*|\buniversāl\w*|\bheat ?sink\b|\bradiator\w*|\bWH\b|\bBK\b", re.I)


def cooler_model(title: str) -> dict | None:
    """Dzesētājiem apraksta vārdi nav modelis: "Deepcool Liquid CPU cooler - LT240 ARGB" -> "DeepCool LT240"."""
    t = re.sub(r"\s-\s(?=\d{2,3}\b)", " ", _COOL_DESC.sub(" ", _pipe_title(_strip_specs(title))))  # "Dynamic 3 - 12 Black" = "Dynamic 3 12 Black"
    return generic_model(t)


# ---------- SSD / HDD: ražotājs + sērija + apjoms (1 TB ≠ 2 TB) ----------
_ST_CAP = re.compile(r"\b(\d+(?:[.,]\d+)?)\s?(TB|GB)\b", re.I)
_ST_STOP = re.compile(r"^(?:m\.?2|nvme|pcie|pci|pci-?e|sata\w*|2[.,]5\W*|3[.,]5\W*|gen\d|ssd|hdd|internal|iekšēj\w*|cietais|disks?|drive|solid|state|"
                      r"22(?:30|42|60|80|110)|mb/s|read|cache|rpm|\d+rpm|nas|surveillance|interface|form|tlc|qlc|mlc|3d|nand|v-nand|u\.2|e1\.s|mm)$", re.I)
_ST_SKIP = {"ssd", "disks", "disk", "cietais", "cietā", "diska", "drive", "western", "digital", "wd", "sandisk", "by", "the", "new"}


_SERVER_BRANDS = {"HP", "Dell", "Lenovo", "Fujitsu", "Supermicro", "Synology", "CoreParts", "ProXtend", "Origin Storage"}


def storage_model(title: str) -> dict | None:
    """'Samsung 990 PRO 4TB M.2 ...' un 'Cietais disks Samsung 990 PRO 4 TB' -> 'Samsung 990 PRO 4 TB'."""
    title = _strip_specs(title)
    brand = brand_of(title)
    cap = _ST_CAP.search(title)
    if not brand or not cap or title.count("|") >= 3:
        return None
    size = float(cap.group(1).replace(",", "."))
    gb = int(size * 1000) if cap.group(2).upper() == "TB" else int(size)
    t = _ST_CAP.sub(" ", re.sub(r"\(.*?\)", " ", title))
    # apgriezieni un ātrumi nav modelis, bet "SanDisk Optimus GX PRO 8100", "Micron 5400 PRO" ir
    t = re.sub(r"\b\d[\d ]{2,5}\s?(?:rpm|apgr\w*|MB/s|MBps)|\b(?:5400|5900|7200)\b" if brand != "Micron" else r"\b\d[\d ]{2,5}\s?(?:rpm|apgr\w*|MB/s|MBps)", " , ", t, flags=re.I)
    bw = {w.lower() for w in re.findall(r"\w+", brand)} | {brand.lower(), brand.lower().replace(" ", "-")}
    toks = []
    for w in re.findall(r"[\w+.\"-]+|[,|/(—–]", t):
        lw = w.lower().strip('."-')
        if w in (",", "|", "/", "(", "—", "–") or _ST_STOP.match(lw):
            if toks:
                break
            continue
        if not lw or lw in bw or lw in _ST_SKIP or lw in _GEN_SKIP:
            continue
        if len(toks) == 3 and not re.search(r"\d", lw):
            break
        toks.append(w.strip('"'))
        if len(toks) == 4:
            break
    # serveru disku nosaukumos ("HPE 6TB SAS 12G ...") modeļa nav - tos grupē pēc ražotāja koda
    if not toks or (brand in _SERVER_BRANDS and not any(re.fullmatch(r"[A-Z]{1,3}\d{3,4}\w*", x, re.I) for x in toks)):
        return None
    cap_txt = f"{gb // 1000} TB" if gb >= 1000 and gb % 1000 == 0 else f"{gb} GB"
    name = " ".join(toks)
    ff = re.search(r"\b([23])[.,]5\s?(?:\"|''|collu|inch|in\b|”)", title)
    if ff and re.search(r"\bhdd\b|cietais disks|hard|rpm|apgr|barracuda|ironwolf|skyhawk|exos|ultrastar|\bWD\d", title, re.I) and not re.search(r"ssd|nvme", title, re.I):
        name += f' {ff.group(1)}.5"'  # 2,5" un 3,5" HDD ir dažādi diski
    return {"key": "st-" + slug(brand) + "-" + re.sub(r"[^a-z0-9]", "", name.lower()) + f"-{gb}", "name": f"{brand} {name} {cap_txt}"}


# ---------- VR brilles: modelis + atmiņa ("Meta Oculus Quest 3S 256GB White" = "Oculus Meta Quest 3S, 256GB") ----------
_VR_MODELS = [
    ("Meta Quest 3S", r"quest\s?3\s?s\b"), ("Meta Quest 3", r"quest\s?3\b"), ("Meta Quest Pro", r"quest\s?pro"), ("Meta Quest 2", r"quest\s?2\b"),
    ("PlayStation VR2", r"(?:playstation|ps)\s?vr\s?2|\bvr2\b"), ("HTC Vive Focus Vision", r"vive focus vision"), ("HTC Vive Focus 3", r"vive focus 3"),
    ("HTC Vive XR Elite", r"vive xr elite"), ("HTC Vive Pro 2", r"vive pro 2"), ("HTC Vive Pro", r"vive pro\b"), ("HTC Vive Cosmos", r"vive cosmos"),
    ("ASUS ROG XREAL R1 AR brilles", r"xreal r1"), ("XREAL One Pro", r"xreal one pro"), ("XREAL One", r"xreal one\b"),
    ("Pico 4 Ultra", r"pico\s?4\s?ultra"), ("Pico 4", r"pico\s?4\b"), ("Valve Index", r"valve index"), ("Apple Vision Pro", r"vision pro"),
]
_VR_RE = [(n, re.compile(rx, re.I)) for n, rx in _VR_MODELS]


def vr_model(title: str) -> dict | None:
    name = next((n for n, rx in _VR_RE if rx.search(title)), None)
    if not name:
        return None
    gb = re.search(r"\b(64|128|256|512)\s?GB\b", title, re.I)
    full = f"{name} {gb.group(1)} GB" if gb else name
    return {"key": "vr-" + slug(full), "name": full}


# ---------- spēles: viena spēle vienai platformai = viena kartīte (izdevējs nosaukumā netraucē) ----------
_GAME_PLAT = [("PS5", r"\bps\s?5\b|playstation\s?5"), ("PS4", r"\bps\s?4\b|playstation\s?4"),
              ("Switch 2", r"switch\s?2\b"), ("Switch", r"\bswitch\b|\bnsw\b"),
              ("Xbox", r"xbox\s?(?:series\s?[xs](?:\s?\|?\s?[xs])?|one)?"), ("PC", r"\bpc\b")]
_GAME_PUB = re.compile(r"^(?:(?:sony|rockstar(?: games)?|take[- ]?two|2k(?: games)?|nintendo|microsoft|xbox game studios|ubisoft|electronic arts|ea sports|ea|"
                       r"bandai namco|sega|square enix|activision|blizzard|warner bros\.?(?: games)?|capcom|konami|cd projekt(?: red)?|bethesda|"
                       r"deep silver|thq nordic|plaion|koch media|nacon|milestone|focus(?: entertainment)?|devolver|annapurna|"
                       r"spēle|videospēle|game|spele)\s+)+", re.I)


def game_model(title: str) -> dict | None:
    t = re.sub(r"[™®]", "", title)
    plat = next((n for n, rx in _GAME_PLAT if re.search(rx, t, re.I)), None)
    for _, rx in _GAME_PLAT:
        t = re.sub(rx, " ", t, flags=re.I)
    t = re.sub(r"\b(?:nintendo|playstation|sony)\b|\bgame\b|\bspēle\b|\(\s*\)|[\[\]|]", " ", t, flags=re.I)
    t = _GAME_PUB.sub("", re.sub(r"\s+", " ", t).strip(" -,:"))
    t = re.sub(r"\s+", " ", t.replace('"', "")).strip(" -,:")
    if len(t) < 3:
        return None
    name = f"{t} ({plat})" if plat else t
    return {"key": "game-" + slug(t) + ("--" + slug(plat) if plat else ""), "name": name}


from .phones import phone_model, tablet_model  # noqa: E402

MODEL_FNS = {"videokartes": gpu_model, "procesori": cpu_model, "barosanas-bloki": psu_model, "matesplates": mobo_model,
             "korpusi": generic_model, "dzesetaji": cooler_model, "skanas-kartes": generic_model,
             "ssd": storage_model, "hdd": storage_model, "arejie-diski": storage_model, "usb-zibatmina": storage_model,
             "vr-brilles": vr_model, "speles": game_model, "telefoni": phone_model, "plansetdatori": tablet_model}


MPN_AWARE = {"procesori", "matesplates", "telefoni", "plansetdatori"}  # šīm funkcijām palīdz arī ražotāja kods


# ---------- ražotājs (zīmols) ----------
# (kanoniskais nosaukums, regex). Meklē nosaukumā; uzvar agrākā atrastā vieta.
_BRANDS = [
    ("ASUS", r"asus|\brog\b|\btuf\b"), ("Gigabyte", r"gigabyte|aorus"), ("MSI", r"\bmsi\b|micro-?star"),
    ("Palit", r"palit"), ("Gainward", r"gainward"), ("Zotac", r"zotac"), ("PNY", r"\bpny\b"),
    ("Inno3D", r"inno3d?"), ("Sapphire", r"sap+hire"), ("PowerColor", r"powercolor"), ("XFX", r"\bxfx\b"),
    ("ASRock", r"asrock"), ("Acer", r"\bacer\b"), ("Lenovo", r"lenovo"), ("HP", r"\bhpe?\b"), ("Dell", r"\bdell\b"),
    ("Fujitsu", r"fujitsu"), ("Biostar", r"biostar"), ("Manli", r"\bmanli\b"), ("KFA2", r"\bkfa2\b|galax"),
    ("Afox", r"\bafox\b"), ("Sparkle", r"sparkle"), ("Maxsun", r"maxsun"), ("Matrox", r"matrox"),
    ("Arktek", r"arktek"), ("Supermicro", r"supermicro"),
    ("Kingston", r"kingston|\bfury\b"), ("Corsair", r"corsair"), ("G.Skill", r"g\.?\s?skill"), ("Crucial", r"crucial"),
    ("Patriot", r"patriot|viper"), ("Goodram", r"goodram|\birdm\b"), ("ADATA", r"a-?data|\bxpg\b"),
    ("Samsung", r"sam?u?sung"), ("Silicon Power", r"silicon\s?power"), ("Lexar", r"lexar"), ("Transcend", r"transcend"),
    ("TeamGroup", r"team\s?group|\bteam\b"), ("Kioxia", r"kioxia"), ("SanDisk", r"sandisk"),
    ("Western Digital", r"western\s?digital|\bwd\b"), ("Seagate", r"seagate"), ("Intenso", r"intenso"),
    ("Verbatim", r"verbatim"), ("Micron", r"micron"), ("Solidigm", r"solidigm"), ("Apacer", r"apacer"),
    ("Klevv", r"klevv"), ("V-Color", r"v-?color"), ("CoreParts", r"coreparts"), ("AGI", r"\bagi\b"),
    ("Hiksemi", r"hiksemi"), ("MediaRange", r"mediarange"), ("Emtec", r"emtec"), ("Synology", r"synology"),
    ("Thermaltake", r"thermaltake|toughpower"), ("Chieftec", r"chieftec"), ("Gamemax", r"gamemax"),
    ("DeepCool", r"deepcool"), ("FSP", r"\bfsp\b|fortron"), ("Seasonic", r"seasonic"), ("Xilence", r"xilence"),
    ("Inter-Tech", r"inter-?tech"), ("be quiet!", r"be\s?quiet"), ("Lian Li", r"lian\s?li"),
    ("Cooler Master", r"cooler\s?master"), ("SilverStone", r"silverstone"), ("Zalman", r"zalman"),
    ("Akyga", r"akyga|\bAK-[BIUP]\d"), ("Aerocool", r"aerocool"), ("Argus", r"\bargus\b"), ("Montech", r"montech"),
    ("Sharkoon", r"sharkoon"), ("iBOX", r"\bibox\b"), ("LC-Power", r"lc-?power"), ("Endorfy", r"endorfy"),
    ("Enermax", r"enermax"), ("Cougar", r"cougar"), ("NZXT", r"nzxt"), ("Ocypus", r"ocypus"), ("Tacens", r"tacens"),
    ("Phanteks", r"phanteks"), ("Fractal Design", r"fractal|meshify"), ("Jonsbo", r"jonsbo"), ("Modecom", r"modecom"),
    ("Gembird", r"gembird"), ("Logic", r"\blogic\b"), ("Genesis", r"genesis"), ("Natec", r"natec"), ("Krux", r"\bkrux\b"),
    ("Kolink", r"kolink"), ("Akasa", r"akasa"), ("Darkflash", r"darkflash"), ("HYTE", r"\bhyte\b"),
    ("Raijintek", r"raijintek"), ("Mars Gaming", r"mars\s?gaming|\bmars\b"), ("Qoltec", r"qoltec"),
    ("Rebeltec", r"rebeltec"), ("Evolveo", r"evolveo"), ("Deqster", r"deqster"),
    ("Innovation IT", r"innovation\s?it"), ("Origin Storage", r"origin\s?storage"), ("SK Hynix", r"hynix"),
    ("Mushkin", r"mushkin"), ("Arctic", r"\barctic\b"), ("Golden Tiger", r"golden\s?tiger"), ("Jonsplus", r"jonsplus"),
    ("Savio", r"\bsavio\b"), ("1stCool", r"1st\s?cool"), ("Tecnoware", r"tecnoware"), ("Aspower", r"aspower"),
    ("Antec", r"\bantec\b"), ("Azza", r"\bazza\b"), ("Effitek", r"effitek"), ("EuroCase", r"euro\s?case"),
    ("Dahua", r"\bdahua\b"), ("ProXtend", r"proxtend"), ("Integral", r"\bintegral\b"), ("Eagle Power", r"eagle\s?power"),
    ("Noctua", r"noctua"), ("Thermal Grizzly", r"thermal\s?grizzly"), ("Thermalright", r"thermalright"),
    ("ID-Cooling", r"id-?cooling"), ("Alphacool", r"alphacool"), ("Scythe", r"scythe"), ("PCCooler", r"pc\s?cooler"),
    ("Dynatron", r"dynatron"), ("Accura", r"accura"), ("Toshiba", r"toshiba"), ("Creative", r"creative|sound\s?blaster"),
    ("LogiLink", r"logilink"), ("Media-Tech", r"media-?tech"), ("Axagon", r"axagon"), ("Unitek", r"unitek"),
    ("Speedlink", r"speedlink"), ("Delock", r"delock"), ("StarTech", r"startech"), ("InLine", r"\binline\b"),
    ("Lindy", r"\blindy\b"), ("Sandberg", r"sandberg"), ("Manhattan", r"manhattan"), ("UGREEN", r"ugreen"),
    ("Audio-Technica", r"audio-?technica"), ("LG", r"\blg\b|\bhlds\b|h\.?l\.? data"), ("Pioneer", r"pioneer"),
    ("Sony", r"\bsony\b|playstation"), ("Nintendo", r"nintendo"), ("Microsoft", r"microsoft|xbox"),
    ("Valve", r"\bvalve\b|steam deck"), ("RoGer", r"\broger\b"), ("Anbernic", r"anbernic"),
]
# datoru un perifērijas zīmoli (monitori, rūteri, kameras...) - tie neder kā "datora detaļas" pazīme dzesētājiem / barošanas blokiem
_PERIPH_BRANDS = [
    ("AOC", r"\baoc\b"), ("BenQ", r"\bbenq\b|\bzowie\b"), ("Philips", r"philips"), ("iiyama", r"iiyama"), ("ViewSonic", r"viewsonic"),
    ("Eizo", r"\beizo\b"), ("Apple", r"\bapple\b|macbook|\bimac\b"), ("TP-Link", r"tp-?link"), ("Mercusys", r"mercusys"),
    ("Huawei", r"huawei"), ("ZTE", r"\bzte\b"), ("Xiaomi", r"xiaomi"), ("Netgear", r"netgear"), ("Zyxel", r"zyxel"), ("Tenda", r"\btenda\b"),
    ("MikroTik", r"mikrotik"), ("Ubiquiti", r"ubiquiti|unifi"), ("Keenetic", r"keenetic"), ("Cudy", r"\bcudy\b"), ("D-Link", r"d-?link"),
    ("Linksys", r"linksys"), ("Teltonika", r"teltonika"), ("GL.iNet", r"gl\.?inet"), ("Logitech", r"logitech|\blogi\b"),
    ("Razer", r"\brazer\b"), ("HyperX", r"hyperx"), ("SteelSeries", r"steelseries"), ("Elgato", r"elgato"), ("Trust", r"\btrust\b"),
    ("Shure", r"\bshure\b"), ("Rode", r"\br[oø]de\b"), ("Fifine", r"fifine"), ("Maono", r"maono"), ("Thronmax", r"thronmax"),
    ("Medion", r"medion"), ("Dynabook", r"dynabook"), ("Alienware", r"alienware"), ("Prestigio", r"prestigio"),
    ("Hama", r"\bhama\b"), ("Vention", r"vention"), ("Club3D", r"club\s?3d"), ("Insta360", r"insta360"),
]
_PERIPH_NAMES = {n for n, _ in _PERIPH_BRANDS}
_BRANDS += _PERIPH_BRANDS
# mikroshēmu ražotāji - tikai ja nav atrasts neviens cits (piem. videokartei "NVIDIA" nav kartes ražotājs)
_CHIP_BRANDS = [("AMD", r"\bamd\b|ryzen|radeon|epyc|athlon"), ("Intel", r"intel|\bcore\s?i\d|xeon|pentium|celeron"),
                ("NVIDIA", r"nvidia|geforce|quadro")]
_BRAND_RE = [(n, re.compile(rx, re.I)) for n, rx in _BRANDS]
_CHIP_RE = [(n, re.compile(rx, re.I)) for n, rx in _CHIP_BRANDS]


def brand_of(title: str, url: str | None = None) -> str | None:
    """Ražotājs no nosaukuma (agrākā atbilstība), tad no saites (piem. M79: /Videokartes/MSI/...)."""
    from urllib.parse import unquote_plus
    for text in (title or "", unquote_plus(url or "").replace("/", " ").replace("-", " ")):
        hits = [(m.start(), n) for n, rx in _BRAND_RE if (m := rx.search(text))]
        if hits:
            return min(hits)[1]
    hits = [(m.start(), n) for n, rx in _CHIP_RE if (m := rx.search(title or ""))]
    return min(hits)[1] if hits else None
