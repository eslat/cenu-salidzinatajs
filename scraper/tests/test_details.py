from scraper.details import extract_specs

DATEKS = """<html><body><h1>PNY GeForce RTX 5070 Ti</h1>
<ul><li>GPU modelis: GeForce RTX 5070 Ti</li><li>Dzinēja ātrums (GPU speed): 2300 MHz</li><li>Barošanas ligzdas: 1 x 16-pin</li></ul>
<div><div><a href="#">Dzinēja ātrums (GPU speed)</a>2300 MHz<div>GPU speed, jeb grafiskā dzinēja ātrums (MHz) norāda...</div></div>
<div>Ventilatoru skaits : 3</div><div>Garums (mm) : 300</div>
<div>Strāvas patēriņš (TDP) : 300 W</div><div>Min. barošanas bloka (PSU) jauda : 850 W</div>
<div><a href="#">Pieslēgvieta HDMI</a>1<div><p>HDMI ir digitāls attēla un skaņas pārraides standarts.</p></div></div>
<div><a href="#">Pieslēgvieta DisplayPort</a>3<p>DisplayPort ciparu savienojums.</p></div>
<div>Pieslēgvieta DVI-D : 0</div><div><a href="#">Pieslēgvieta D-Sub</a>0</div></div>
<div>Core Boost frekvence - 2.45 GHz</div><div>Tehniskie dati: Aizņemto laika nišu skaits - 3</div>
<div>Tehniskie dati: Garums - 30 cm</div><div>Video pieslēgvietas - 3 x DisplayPort</div>
</body></html>"""

M79 = """<html><body><h1>Palit GeForce RTX 5070 GamingPro-S</h1>
<div><span>Procesora takts frekvence:</span><span>2295 MHz</span></div>
<div><span>Procesora taktsātruma veicinātājs:</span><span>2452 MHz</span></div>
<div><span>HDMI pieslēgvietu skaits:</span><span>1</span></div>
<div><span>DVI-D pieslēgvietu skaits:</span><span>0</span></div>
<div><span>DisplayPorts daudzums:</span><span>3</span></div>
<div><span>HDMI versija:</span><span>2.1b</span></div>
<div><span>Slotu skaits:</span><span>2,5</span></div>
<div><span>Minimālā sistēmas energoapgāde:</span><span>750 W</span></div>
<div><span>Papildus strāvas savienotāji:</span><span>1x 16-pin</span></div>
<div><span>Strāvas patēriņš (maks):</span><span>300 W</span></div>
<div><span>Garums:</span><span>331,9 mm</span></div>
<div><span>Ventilatoru skaits:</span><span>3 ventilators/ ventilatori</span></div>
</body></html>"""


def test_dateks_specs():
    s = extract_specs(DATEKS)
    assert s["hdmi"] == 1 and s["dp"] == 3 and s["dvi"] == 0 and s["vga"] == 0
    assert s["clock"] == 2300 and s["boost"] == 2450
    assert s["length"] == 300 and s["slots"] == 3 and s["fans"] == 3
    assert s["power"] == "1x 16-pin" and s["psu"] == 850 and s["tdp"] == 300


def test_m79_specs():
    s = extract_specs(M79)
    assert s["hdmi"] == 1 and s["dp"] == 3 and s["dvi"] == 0
    assert s["clock"] == 2295 and s["boost"] == 2452
    assert s["length"] == 332 and s["slots"] == 2.5 and s["fans"] == 3
    assert s["power"] == "1x 16-pin" and s["psu"] == 750 and s["tdp"] == 300


def test_balticdata_layout():
    # BalticData: "Visi parametri" bloks, atslēga un vērtība atsevišķos elementos
    html = """<div><h3>PAMATPARAMETRI</h3>
    <div><span>Mikroshēmu tips</span><span>Nvidia GeForce GT 1030</span></div>
    <div><span>Takts frekvence</span><span>1430 MHz</span></div>
    <div><span>Takts frekvence atmiņai</span><span>2100 MHz</span></div>
    <h3>PIESLĒGUMA VEIDI MONITORAM</h3>
    <div><span>DVI</span><span>Nav</span></div>
    <div><span>VGA (D-Sub)</span><span>Nav</span></div>
    <div><span>HDMI</span><span>1</span></div>
    <div><span>Display Port</span><span>1</span></div></div>"""
    d = extract_specs(html)
    assert d["hdmi"] == 1 and d["dp"] == 1 and d["dvi"] == 0 and d["vga"] == 0
    assert d["clock"] == 1430
