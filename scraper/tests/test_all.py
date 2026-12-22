from scraper.normalize import cooler_model, cpu_model, generic_model, gpu_model, is_junk, mobo_model, parse_price
from scraper.phones import phone_model, storage_of, tablet_model
from scraper.run import build, fix_encoding
from scraper.shops.dateks import Dateks
from scraper.shops.rdveikals import RDVeikals


def test_parse_price():
    assert parse_price("1673.99€") == 1673.99
    assert parse_price("1 196,14 €") == 1196.14
    assert parse_price("1\u00a0079,40 €") == 1079.40
    assert parse_price("45,02 €") == 45.02
    assert parse_price("bez cenas") is None


def test_gpu_model():
    assert gpu_model("GeForce RTX 5070 Ti Prime OC 16GB GDDR7 256Bit")["key"] == "rtx-5070-ti"
    assert gpu_model("MSI GeForce RTX 5070 Ti, 16GB GDDR7, VENTUS 3X OC (DLSS 4)")["key"] == "rtx-5070-ti"
    assert gpu_model("GeForce RTX5060 Ti Windforce OC 8GB GDDR7 128bit")["key"] == "rtx-5060-ti"
    assert gpu_model("Radeon RX9070 XT Mercury OC Gaming 16GB GDDR6 256bit")["key"] == "rx-9070-xt"
    assert gpu_model("ASUS Radeon RX 9070 GRE, 12GB GDDR6, Prime EVO OC")["name"] == "Radeon RX 9070 GRE"
    assert gpu_model("GeForce RTX 5060 VENTUS 2X OC V1 8G GDDR7 128bit")["key"] == "rtx-5060"
    assert gpu_model("Afox GeForce GT 210, 1GB, DDR2, Low Profile")["key"] == "gt-210"
    assert gpu_model("ASRock Intel Arc B570, 10GB GDDR6, Challenger OC") == {"key": "arc-b570", "name": "Intel Arc B570", "vram": 10}
    assert gpu_model("GeForce RTX5060 Ti Windforce OC 8GB GDDR7 128bit")["vram"] == 8
    assert gpu_model("Palit GeForce RTX 5070 GamingPro-S NVIDIA 16GB")["vram"] is None
    assert gpu_model("ZOTAC GeForce RTX 5060 Twin Edge")["vram"] is None
    assert gpu_model("Termopasta Arctic MX-4") is None
    # darbstaciju kartes: atsevišķi "pro-" modeļi, nejaucas ar spēļu kartēm
    assert gpu_model("PNY GPU NVIDIA RTX 4000 PRO Blackwell PCI-Express x16")["key"] == "pro-nvidia-rtx-pro-4000-blackwell"
    assert gpu_model("NVIDIA RTX PRO 2000 Blackwell, 16GB GDDR7 ECC")["key"] == "pro-nvidia-rtx-pro-2000-blackwell"
    assert gpu_model("Biostar GeForce 210 NVIDIA 1 GB GDDR3")["key"] == "gt-210"


RD_HTML = """<ul><li>
<a href="products/lv/417/996817/sort/5/filter/0_0_0_0/GeForce-RTX-5070-Ti.html"><img></a>
<div><nav><a href="categories/lv/417/x.html">videokarte</a></nav>
<h3><a href="products/lv/417/996817/sort/5/filter/0_0_0_0/GeForce-RTX-5070-Ti.html">GeForce RTX 5070 Ti Prime OC 16GB GDDR7 256Bit <span>Asus</span></a></h3>
<div><p>1673.99€</p><span>Saņem 21. decembrī</span></div></div>
<div><span>Juridiskām personām</span><span>1383.46 €</span></div>
</li></ul>"""

DATEKS_HTML = """<div class="list"><div class="page"><div class="prod"> <div class="top">
<a class="imp" href="/cenas/videokartes/1194029-microstar-geforce-rtx-5070-ti" data-id="1194029"><div class="gal thumb"><img src="/images/pic/1200/1200/169/2071.jpg"/></div>
<div class="name" title="MSI GeForce RTX 5070 Ti, 16GB GDDR7, VENTUS 3X OC (DLSS 4)"><span>MSI GeForce RTX 5070 Ti, 16GB GDDR7, VENTUS 3X OC (DLSS 4)</span></div>
<img class="badge" alt="Ieteicams"/></a></div>
<div class="mid"><div class="essence"><div class="price-info"><div class="price">1 729,14 €</div><div class="price_sec"> 1 429,04 € bez PVN</div></div>
<div>Saņem Dateks birojā šodien Birojā 2 gab.</div><div>ID: 1194029</div><div>Preces kods: V531-092R</div><div>0% līzings uz 6 mēnešiem</div></div></div></div></div></div>"""


def test_rd_parser():
    items = RDVeikals().parse_listing(RD_HTML)
    assert len(items) == 1
    assert items[0]["price"] == 1673.99
    assert items[0]["url"].startswith("https://www.rdveikals.lv/products/")
    assert "Asus" in items[0]["title"]


def test_dateks_parser():
    items = Dateks().parse_listing(DATEKS_HTML)
    assert len(items) == 1 and items[0]["price"] == 1729.14 and items[0]["in_stock"]


def test_build_groups_and_sorts():
    rd = RDVeikals().parse_listing(RD_HTML)
    dt = Dateks().parse_listing(DATEKS_HTML)
    for i in rd: i["shop"] = "rdveikals"
    for i in dt: i["shop"] = "dateks"
    data = build({"videokartes": dt + rd}, {})
    p = data["categories"]["videokartes"][0]
    assert p["key"] == "rtx-5070-ti" and p["shop_count"] == 2
    assert [o["shop"] for o in p["offers"]] == ["rdveikals", "dateks"]


def test_page_urls():
    assert "/page/3/" in RDVeikals().page_url(RDVeikals.categories["videokartes"], 3)
    assert Dateks().page_url("https://www.dateks.lv/cenas/videokartes", 2).endswith("/pg/1")


def test_dateks_image():
    assert Dateks().parse_listing(DATEKS_HTML)[0]["image"] == "https://www.dateks.lv/images/pic/400/400/169/2071.jpg"


def test_history(tmp_path):
    from scraper.run import update_history
    f = tmp_path / "h.json"
    d = {"updated_at": "2026-12-17T09:00:00+00:00", "categories": {"videokartes": [{"key": "x", "min_price": 10.0}]}}
    update_history(d, f)
    d["categories"]["videokartes"][0]["min_price"] = 12.0
    h = update_history(d, f)
    assert h["videokartes/x"] == {"2026-12-17": 10.0}


def test_cpu_model():
    from scraper.normalize import cpu_model
    assert cpu_model("AMD Ryzen 7 9800X3D, 4.7GHz, 96MB, BOX")["key"] == "ryzen-7-9800x3d"
    assert cpu_model("Intel Core i5-14600KF, 3.5GHz, 24MB, BOX")["name"] == "Intel Core i5-14600KF"
    assert cpu_model("Intel Core Ultra 7 265K, 3.9GHz, BOX")["key"] == "core-ultra-7-265k"


def test_dateks_mpn():
    assert Dateks().parse_listing(DATEKS_HTML)[0]["mpn"] == "V531-092R"


MULTICORE_HTML = """<script type="application/ld+json" inertia>[{"@context":"https://schema.org","@type":"ItemList","numberOfItems":1,"itemListElement":[{"@type":"ListItem","position":1,"item":{"@type":"Product","name":"AMD Ryzen 7 9800X3D - 5.2 GHz - AM5","image":"https://multicore.lv/image/254171750/original.png","url":"https://multicore.lv/product/100-100001084wof_cpu-amd-desktop-ryzen-7-r7-2","offers":{"@type":"Offer","priceCurrency":"EUR","price":"484.98","availability":"https://schema.org/InStock"}}}]}]</script>"""


def test_multicore_parser():
    from scraper.normalize import cpu_model
    from scraper.shops.multicore import Multicore
    items = Multicore().parse_listing(MULTICORE_HTML)
    assert len(items) == 1
    it = items[0]
    assert it["price"] == 484.98 and it["in_stock"] and it["mpn"] == "100-100001084WOF"
    assert cpu_model(it["title"])["key"] == "ryzen-7-9800x3d"
    assert Multicore().page_url("https://multicore.lv/catalog/CPU", 3) == "https://multicore.lv/catalog/CPU?page=3"


def test_is_junk():
    from scraper.normalize import is_junk
    assert is_junk("VIDEO DOORBELL CHIME/DS1AG DAHUA")
    assert is_junk("Gamemax - 12VHPWR CABLE-BK - Modular cable")
    assert is_junk("AMD")
    assert not is_junk("MSI GeForce RTX 5070 Ti, 16GB GDDR7, VENTUS 3X OC (DLSS 4)")
    assert not is_junk("Aerocool Bolt, RGB, Acrylic, Black")


BD_HTML = """<div class="bd-product-card-grid"><article class="product-card catalog-product-card" data-product-id="124154" data-product-code="90YV0MF0-M0NA00">
<a href="/lv/datoru-komponentes/videokartes/videokarte-asus-prime-geforce-rtx-5070-ti-oc-16gb-gddr7-dlss4" class="catalog-card-media"><img src="/Gfx/ProductImages/Info/Product_124154_1.jpg" class="catalog-card-image"></a>
<div class="catalog-card-body"><span>BD124154</span><a href="/lv/datoru-komponentes/videokartes/videokarte-asus-prime-geforce-rtx-5070-ti-oc-16gb-gddr7-dlss4" class="block catalog-card-title">
 Videokarte Asus Prime GeForce RTX 5070 Ti OC 16GB GDDR7 DLSS4 </a>
<ul><li>Atmiņas apjoms: 16 GB</li></ul><a href="#">Pieejams šodien</a><div>1599.95 €</div></div></article></div>"""


def test_balticdata_parser():
    from scraper.shops.balticdata import BalticData
    items = BalticData().parse_listing(BD_HTML)
    assert len(items) == 1
    it = items[0]
    assert it["price"] == 1599.95 and it["in_stock"] and it["mpn"] == "90YV0MF0-M0NA00"
    assert it["title"].startswith("Asus Prime")
    assert gpu_model(it["title"])["key"] == "rtx-5070-ti"
    assert it["image"] == "https://www.balticdata.lv/Gfx/ProductImages/Info/Product_124154_1.jpg"
    assert BalticData().page_url("https://www.balticdata.lv/lv/x", 3) == "https://www.balticdata.lv/lv/x/3"


M79_HTML = """<div class="card"><div class="card_cols_part">
<a href="/p/products/119359/Videokartes/GIGABYTE/GV-N507TGAMING+OC-16GD+1.0" class="card_img_and_title">
<figure class="card_img need_real_src" data-src-bg="https://pictures.m79.lv/img/products/pic_500x500/x.webp" data-src-bg-fallback="https://pictures.m79.lv/img/products/original/x.webp"></figure>
<div class="card_title">GIGABYTE GeForce RTX 5070 Ti GAMING OC graf...</div></a>
<div class="card_price"><div class="before"><span class="small">1899,00€</span></div><div class="now">1714,<span class="small">02€</span></div></div>
<div class="card_availability card_availability_1 green">Saņem šodien</div>
<div class="card_details_block"><div class="card_details">Grafiskais procesors: <span>GeForce RTX 5070 Ti</span></div>
<div class="card_details">Grafiskā adaptera atmiņa: <span>16 GB</span></div></div>
</div></div>"""


def test_m79_parser():
    from scraper.shops.m79 import M79
    items = M79().parse_listing(M79_HTML)
    assert len(items) == 1
    it = items[0]
    assert it["price"] == 1714.02 and it["in_stock"]
    assert it["title"] == "GIGABYTE GeForce RTX 5070 Ti GAMING OC graf"
    assert it["mpn"] == "GV-N507TGAMING OC-16GD 1.0"
    assert it["image_fb"] == "https://pictures.m79.lv/img/products/original/x.webp"
    assert gpu_model(it["model_hint"])["key"] == "rtx-5070-ti"
    assert M79().page_url("https://www.m79.lv/c/category/Videokartes", 2) == "https://www.m79.lv/c/category/Videokartes?page=2"


def test_is_junk_category():
    from scraper.normalize import is_junk
    assert is_junk("ELASTĪGA ŠĻŪTENE 20 FF", "videokartes")
    assert is_junk("10 GB 2 portu 546SFP+ adapteris atjaunots", "procesori")
    assert not is_junk("AMD Ryz7 7700X3D 5GHz AM5 8/16T 120W kaste", "procesori")
    assert not is_junk("GIGABYTE GV-N5080WF3OCV2-16GD 1.0 - Gigabyte", "videokartes")
    assert not is_junk("H350 Black", "korpusi")


def test_is_junk_deny_cpu_in_gpu():
    assert is_junk("Intel Xeon 6349P Graphics ready CM8071506036401 OEM", "videokartes")
    assert not is_junk("Intel Xeon 6349P CM8071506036401 OEM", "procesori")


def test_build_merges_vram_variants():
    from scraper.run import build
    raw = {"videokartes": [
        {"title": "GeForce RTX 5060 Ti 16GB GDDR7", "price": 500.0, "shop": "a", "url": "https://a/1"},
        {"title": "GeForce RTX 5060 Ti 8GB GDDR7", "price": 400.0, "shop": "b", "url": "https://b/1"},
        {"title": "GeForce RTX 5060 Ventus 2X", "price": 300.0, "shop": "a", "url": "https://a/2"},
        {"title": "GeForce RTX 5060 8GB GDDR7", "price": 310.0, "shop": "b", "url": "https://b/2"},
    ]}
    cats = {p["key"]: p for p in build(raw, {})["categories"]["videokartes"]}
    assert set(cats) == {"rtx-5060-ti", "rtx-5060"}
    assert cats["rtx-5060-ti"]["vrams"] == [8, 16] and cats["rtx-5060-ti"]["min_price"] == 400.0
    assert all(o["vram"] == 8 for o in cats["rtx-5060"]["offers"])  # vienīgais zināmais apjoms tiek pielikts visiem


def test_fix_by_mpn_moves_mislabeled_offer():
    from scraper.run import build
    raw = {"videokartes": [
        {"title": "Palit GeForce RTX 5070 GamingPro-S NVIDIA 16GB", "price": 1073.0, "shop": "m79", "url": "https://m/1", "mpn": "NE7507T019T2-GB2031U"},
        {"title": "Palit GeForce RTX 5070 Ti GamingPro-S", "price": 1970.0, "shop": "bd", "url": "https://b/1", "mpn": "NE7507T019T2-GB2031U"},
        {"title": "Palit GeForce RTX 5070 Infinity 12GB", "price": 600.0, "shop": "bd", "url": "https://b/2", "mpn": "NE75070019K9-GB2050S"},
    ]}
    cats = {p["key"]: p for p in build(raw, {})["categories"]["videokartes"]}
    ti = cats["rtx-5070-ti"]
    assert ti["min_price"] == 1073.0 and all(o["vram"] == 16 for o in ti["offers"])
    assert [o["price"] for o in cats["rtx-5070"]["offers"]] == [600.0]
    assert all("_doubtful" not in o for p in cats.values() for o in p["offers"])


def test_brand_of():
    from scraper.normalize import brand_of
    assert brand_of("Graphics Card|PALIT|NVIDIA GeForce RTX 5070 Ti|16 GB") == "Palit"
    assert brand_of("Asus NVIDIA GeForce RTX 5080 16GB GDDR7") == "ASUS"
    assert brand_of("GeForce RTX 5080 Gaming Trio OC 16GB", "https://www.m79.lv/p/products/831729/Videokartes/MSI/GEFORCE+RTX") == "MSI"
    assert brand_of("GIGABYTE AORUS GeForce RTX 5080") == "Gigabyte"
    assert brand_of("AMD Ryzen 7 9800X3D") == "AMD"
    assert brand_of("Datora korpuss be quiet! Pure Base 500") == "be quiet!"


def test_is_junk_gpu_accessories():
    from scraper.normalize import is_junk
    for t in ["Corsair CC-8900683 datora korpusa detaļa GPU kronšteins", "Mars Gaming MCA-GCB universāls grafikas kartes turētājs",
              "HAVN HS 420 vertikālais GPU stiprinājums - balts", "NVIDIA RTX PRO sinhronizācija", "LENOVO grafikas kartes",
              "MODULĀRAIS VGA/DVI UN USB HID TX"]:
        assert is_junk(t, "videokartes"), t
    for t in ["PNY RTX A1000 NVIDIA 8 GB GDDR6", "NVIDIA L40S 48 GB GDDR6 grafikas karte", "HP NVIDIA T400E 4 GB 4mDP Graphics",
              "Radeon R5 240 4GB DDR3", "GeForce 730 2GB GDDR5 64bit", "Matrox M9148 LP PCIe x16 1 GB GDDR2",
              "Graphics Card|BIOSTAR|NVIDIA GeForce 210|1 GB|DDR3", "Nvidia H200 NVL-Passive PCIe 141G AI Ent",
              "Palit GeForce RTX 5070 GamingPro-S NVIDIA 16GB", "Intel Arc Pro B50, 16GB GDDR6"]:
        assert not is_junk(t, "videokartes"), t


def test_is_junk_cpu_accessories():
    from scraper.normalize import is_junk
    for t in ["CPU radiatora ventilators priekš Lenovo", "CPU termiskā ventilatora komplekts", "DEQSTER 40-2000112 procesors"]:
        assert is_junk(t, "procesori"), t
    for t in ["AMD Ryzen 5 5500F (6C/12T, 3.00 GHz, 16MB Cache, 65W), TRAY + Cooler",
              "AMD CPU Desktop Ryzen 5 6/12T 9600 (5.2GHz,38MB,65W,AM5) box, with Wraith Stealth Cooler",
              "Procesors bez dzesētāja AMD Ryzen 7 7700, AM5,", "Intel Core i3-10105 procesors 3,7 GHz 6 MB viedā kešatmiņas kaste"]:
        assert not is_junk(t, "procesori"), t


def test_is_junk_ram_phones():
    from scraper.normalize import is_junk
    assert is_junk("Armor 12 5G 128GB Gray/Black", "operativa-atmina")
    assert not is_junk("Kingston FURY Beast, DDR5, 32GB, 6000MT/s, CL30, Kit of 2", "operativa-atmina")


def test_is_junk_ssd():
    from scraper.normalize import is_junk
    assert is_junk("Natec - Rhino M.2 NVME Lite USB-C External, Gen 2 Steel Navy", "ssd")
    assert is_junk("ThinkSystem 2,5 collu 600 GB 10 000 datu nesējs", "ssd")
    assert not is_junk("Samsung 990 PRO, 2TB, M.2 Gen4 x4, With Heatsink", "ssd")


def test_is_junk_ssd_other():
    from scraper.normalize import is_junk
    assert is_junk("Energizer baterijas Ultimate litija LR6/AA 1.5V", "ssd")
    assert is_junk("TVM 3245 Comfort sienas stiprinājums Motion+ 19", "ssd")
    assert not is_junk("Cietais disks Kingston NV3 500GB", "ssd")
    assert not is_junk("ADATA LEGEND 860 SLEG-860-1000GCS internal soli", "ssd")


def test_psu_and_mobo_models():
    from scraper.normalize import mobo_model, psu_model
    a = psu_model("Akyga AK-B1-500E power supply unit 500 W 20+4 pin ATX")
    assert a["key"] == psu_model("Basic AK-B1-500 500W")["key"] == psu_model("Akyga AK-B1-500, 500W")["key"]
    assert psu_model("Corsair RM850e (2025), 850W")["key"] != psu_model("Corsair RM850x, 850W")["key"]
    assert psu_model("ASUS TUF Gaming 750W Bronze")["key"] != psu_model("ASUS TUF Gaming 750W Gold")["key"]
    m = mobo_model("Mātesplate MSI MAG B760M MORTAR WIFI II DDR5 (7D96-001R)")
    assert m["key"] == mobo_model("MSI MAG B760M MORTAR WIFI II DDR5")["key"]
    assert mobo_model("MSI PRO H610M-E DDR4")["key"] != mobo_model("MSI PRO H610M-E DDR5")["key"]
    assert mobo_model("Mainboard|ASROCK|AMD A520|SAM4|Micro-ATX") is None
    spec = "Mātes plates chipset: AMD B550 Procesora ražotājs: AMD | ASUS PRIME B550M-A WIFI II AMD B550 ligzda AM4"
    assert mobo_model(spec)["name"] == "ASUS PRIME B550M-A WIFI II"


def test_generic_model():
    from scraper.normalize import generic_model
    a = generic_model("Arctic P12 Pro PST LN, Black")
    assert a["key"] == generic_model("ARCTIC P12 PRO PST LN melns | Korpusa ventilators")["key"]
    assert generic_model("Arctic P12 Pro A-RGB, 3 Pack, Black")["key"] != generic_model("Arctic P12 Pro A-RGB, Black")["key"]
    assert generic_model("Corsair iCUE 4000X RGB ATX White")["key"] != generic_model("Corsair iCUE 7000X RGB Black")["key"]
    assert generic_model("Gembird Fornax 2000, Tempered Glass")["key"] != generic_model("Gembird Fornax 2500 RGB")["key"]


def test_storage_model():
    from scraper.normalize import storage_model
    a = storage_model("Samsung 990 PRO 4TB M.2 2280 PCI-E x4 Gen4 NVMe")
    assert a["key"] == storage_model("Cietais disks Samsung 990 PRO 4TB")["key"]
    assert a["key"] != storage_model("Samsung 990 PRO 2TB M.2")["key"]
    assert storage_model('WD Blue 2TB 2.5" SATA III (WD20SPZX)')["key"] != storage_model('WD Blue 2TB 3.5" SATA III (WD20EARZ)')["key"]


def test_cooler_details():
    from scraper.details import extract_cooler_specs
    html = """<table><tr><td>Trokšņa līmenis</td><td>0 - 22,6 dB(A)</td></tr>
    <tr><td>Gaisa plūsma</td><td>56,3 CFM</td></tr><tr><td>Statiskais spiediens</td><td>2,2 mmH2O</td></tr>
    <tr><td>Apgriezieni</td><td>200 - 1 800 RPM</td></tr><tr><td>TDP</td><td>250 W</td></tr>
    <tr><td>Siltuma caurules</td><td>6</td></tr></table>"""
    d = extract_cooler_specs(html)
    assert d == {"noise": 22.6, "airflow": 56.3, "pressure": 2.2, "rpm": 1800, "tdp": 250, "pipes": 6}
    assert extract_cooler_specs("<p>Air flow: 120 m³/h</p>")["airflow"] == round(120 / 1.699, 1)


def test_balticdata_retail_only():
    from scraper.shops.balticdata import BalticData
    html = ('<article class="product-card catalog-product-card--retail" data-product-code="X1" data-product-id="1">'
            '<a class="catalog-card-title" href="/lv/a">Videokarte MSI RTX 5080</a>'
            '<button class="catalog-card-cart-button catalog-card-retail-only">Pieejams tikai veikalā</button> 1399.95 €</article>'
            '<article class="product-card" data-product-code="X2" data-product-id="2">'
            '<a class="catalog-card-title" href="/lv/b">Videokarte Asus RTX 5070 Ti</a><button>Ielikt grozā</button>'
            '<button class="catalog-card-retail-only" hidden></button> 1599.95 €</article>')
    a, b = BalticData().parse_listing(html)
    assert a.get("retail_only") is True and "retail_only" not in b


def test_game_merge():
    from scraper.normalize import game_model
    from scraper.run import merge_platformless
    a, b = game_model("Rockstar Games Grand Theft Auto VI"), game_model("Sony PS5 Grand Theft Auto VI")
    assert b["key"] == a["key"] + "--ps5" and b["name"] == "Grand Theft Auto VI (PS5)"
    prods = {a["key"]: {"offers": [1]}, b["key"]: {"offers": [2]}}
    merge_platformless(prods)
    assert list(prods) == [b["key"]] and prods[b["key"]]["offers"] == [2, 1]
    assert game_model('EA SPORTS "UFC 3" Xbox One')["name"] == "UFC 3 (Xbox)"


def test_electronics_filters():
    from scraper.normalize import is_junk
    assert not is_junk("Samsung Galaxy A37 5G 6GB RAM 128GB", "telefoni")
    assert is_junk("Xiaomi | Redmi Pad SE | Vāciņš | Melns", "plansetdatori")
    assert not is_junk("Planšetdators Xiaomi Redmi Pad 2 WiFi Gray 4GB/128GB", "plansetdatori")
    assert is_junk("StarTech SECURE TABLET STAND", "plansetdatori")
    assert not is_junk("Televizors LG QNED AI Mini-LED QNED70 43\" 4K", "televizori")
    assert is_junk("StarTech FHA-TV-WALL-MOUNT do telewizorów 139,7 cm (55\")", "televizori")
    assert not is_junk("Tintes printeris Canon IX6850", "printeri")
    assert not is_junk("Fujifilm Instax Square SQ1, glacier blue + film", "fotokameras")
    assert is_junk("PIONEER TS-G1320F Automašīnas skaļrunis", "skalruni")
    assert not is_junk("Xiaomi 33W Power Bank (integrēts kabelis) 20000mAh", "power-bank")
    assert is_junk("Philips 32PFS6050/12, 32\", Openbox", "televizori")


def test_price_outliers():
    from scraper.run import drop_price_outliers
    o = lambda t, pr: {"title": t, "price": pr, "shop": "x", "url": t}
    ps = {"a": {"name": "Samsung Galaxy S26 Ultra", "offers": [o("Samsung Galaxy S26 Ultra", 16.0)]},
          "b": {"name": "Samsung Galaxy S26 Ultra 12GB/256GB Black", "offers": [o("b", 1199.0)]},
          "c": {"name": "Samsung Galaxy S26 Ultra 12GB/512GB Black", "offers": [o("c", 1399.0)]},
          "d": {"name": "Apple iPhone 17", "offers": [o("d1", 900.0), o("d2", 950.0), o("d3", 19.0)]}}
    drop_price_outliers(ps)
    assert "a" not in ps and "b" in ps and [x["price"] for x in ps["d"]["offers"]] == [900.0, 950.0]


def test_keep_missing_and_breaker():
    import requests
    from scraper import run
    from scraper.shops import base
    old = [{"title": f"Samsung 990 PRO {i}TB SSD NVMe", "url": f"https://x/{i}", "price": 100.0} for i in range(20)]
    items = [dict(o) for o in old[:5]]
    assert run.keep_missing("x", "ssd", items, old) == 15 and len(items) == 20 and items[-1]["miss"] == 1
    items = [dict(o) for o in old[:18]]
    assert run.keep_missing("x", "ssd", items, old) == 0
    gone = [{**o, "miss": run.MAX_MISS} for o in old]
    assert run.keep_missing("x", "ssd", [], gone) == 0

    calls = []

    class S:
        headers = {}

        def get(self, url, timeout=0):
            calls.append(url)
            raise requests.ConnectTimeout()
    sh = base.Shop(S())
    sh.allowed = lambda u: True
    delay, base.DELAY_SECONDS = base.DELAY_SECONDS, 0
    try:
        assert [sh.fetch("https://x/") for _ in range(10)] == [None] * 10
    finally:
        base.DELAY_SECONDS = delay
    assert len(calls) == 9  # 3 lapas x 3 mēģinājumi, tad veikalu vairs netraucē


def test_cpu_versions():
    key = lambda t, mpn=None: (cpu_model(t, mpn) or {}).get("key")
    assert key("AMD Ryzen 5 PRO 8600G") == "ryzen-5-pro-8600g" != key("AMD Ryzen 5 8600G")
    assert key("AMD Ryzen Threadripper 9970X") == "threadripper-9970x"
    assert key("Intel Core i7-14700K", "BX8071514900K") == "core-i9-14900k"  # kastes kods ir precīzāks par nosaukumu
    assert key("Intel Core i9-14900KS delidded Thermal Grizzly") is None


def test_mobo_from_mpn():
    long = mobo_model("Mainboard|ASUS|AMD B850|SAM5|ATX|Memory DDR5", "TUF GAMING B850-E WIFI")
    assert long["key"] == mobo_model("ASUS TUF GAMING B850-E WIFI")["key"]


def test_cooler_and_pipe_titles():
    assert cooler_model("DeepCool Air Cooler AK400 Black")["key"] == cooler_model("DeepCool AK400")["key"]
    assert cooler_model("DeepCool AK400")["key"] != cooler_model("DeepCool AK620")["key"]
    end = "Case|OCYPUS|ATX/micro ATX/ITX|Black|Midi Tower|PC|Gamma C72|GAMMA-C72-BKD000XX-GL"
    assert generic_model(end)["name"] == "Ocypus Gamma C72"
    assert generic_model("Case|CHIEFTEC|ATX/micro ATX/Mini-ITX|White|Midi Tower|PC|GL-03W-OP") is None  # tikai kods


def test_phone_and_tablet_models():
    key = lambda t: phone_model(t, None)["key"]
    assert key("Samsung Galaxy S26 Ultra 12/256GB Black") == key("Samsung Galaxy S26 Ultra 5G 256GB 12GB RAM White")
    assert key("Samsung Galaxy S26 Ultra 512GB") != key("Samsung Galaxy S26 Ultra 256GB")
    assert key("Samsung Galaxy A17 128GB Enterprise Edition") != key("Samsung Galaxy A17 128GB")
    assert storage_of("Xiaomi Redmi Note 15 8/256GB", None) == (256, 8)
    wifi, cell = (tablet_model(f"Apple iPad Air 11 (2026) {n}, 256GB, Blue", None)["key"] for n in ("Wi-Fi", "Wi-Fi + Cellular"))
    assert wifi != cell


def test_split_packs_and_images():
    offers = [
        {"title": "TP-Link Deco X50 (1-pack)", "price": 80.0, "url": "u1", "image": "https://x/comingsoon-square.png", "shop": "a"},
        {"title": "TP-Link Deco X50 (3-pack)", "price": 210.0, "url": "u2", "image": None, "shop": "a"},
        {"title": "TP-Link Deco X50 (3-pack)", "price": 199.0, "url": "u3", "image": "https://x/3.jpg", "shop": "b"},
    ]
    cards = build({"ruteri": offers}, {})["categories"]["ruteri"]
    assert sorted(len(p["offers"]) for p in cards) == [1, 2]
    assert {p["image"] for p in cards} == {None, "https://x/3.jpg"}  # "attēls drīzumā" nav bilde


def test_more_junk_and_encoding():
    assert is_junk("Pamatplate DELL OEM 7020 MT RENEW", "matesplates")
    assert is_junk("Gorenje tosteris | T800DS", "korpusi")
    assert is_junk("Beurer infrasarkanā lampa IL 35 (balta)", "austinas")
    assert not is_junk("ASUS PRIME B850-PLUS WIFI", "matesplates")
    assert fix_encoding("HONOR 600 Pro BiaÅ‚e ZÅ‚oto") == "HONOR 600 Pro Białe Złoto"
    assert fix_encoding("Mātesplate – Ātra") == "Mātesplate – Ātra"


def test_palit_code_names_the_ti():
    offers = [
        {"title": "Palit GeForce RTX 5070 GamingPro-S OC NVIDIA 16", "mpn": "NE7507TS19T2-GB2031U", "price": 1813.0, "url": "u1", "image": None, "shop": "m79"},
        {"title": "Palit GeForce RTX 5070 Ti GamingPro 16GB", "mpn": "NE7507T019T2-GB2031A", "price": 1600.0, "url": "u2", "image": None, "shop": "eltek"},
        {"title": "Palit GeForce RTX 5070 Infinity 3 12GB", "mpn": "NE75070019K9-GB2050S", "price": 1050.0, "url": "u3", "image": None, "shop": "eltek"},
    ]
    cards = {p["key"]: len(p["offers"]) for p in build({"videokartes": offers}, {})["categories"]["videokartes"]}
    assert cards == {"rtx-5070-ti": 2, "rtx-5070": 1}
