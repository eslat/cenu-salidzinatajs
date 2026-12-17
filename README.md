# CenuRadars – datoru komponenšu cenu salīdzinātājs (MVP)

Lietotājs izvēlas kategoriju (piem. **Videokartes**), redz modeļus (piem. *GeForce RTX 5070 Ti 16GB*) ar lētāko cenu,
un produkta lapā redz visus veikalu piedāvājumus no lētākā līdz dārgākajam, bet labajā pusē – atlaižu kodus.

## Uzbūve
```
scraper/            Python skrāperi (requests + BeautifulSoup)
  shops/rdveikals.py  RD Electronics (kategoriju lapas)
  shops/dateks.py     Dateks.lv
  shops/multicore.py  Multicore.lv (schema.org JSON-LD saraksta lapās)
  shops/balticdata.py BalticData.lv
  shops/m79.py        M79.lv
  normalize.py        cenu un modeļu atpazīšana (RTX 5070 Ti 16GB u.c.)
  run.py              savāc visu -> site/data/offers.json
site/               statiska mājaslapa (HTML/CSS/JS, bez build soļa)
  data/offers.json    cenas (ģenerē skrāperis)
  data/coupons.json   atlaižu kodi (pievieno manuāli)
  data/history.json   cenu vēsture (zemākā cena dienā katram modelim, ģenerē skrāperis)
  data/gpu-specs.json videokaršu specifikācijas un aptuvenā veiktspēja salīdzināšanai
.github/workflows/scrape.yml   automātiska cenu atjaunošana ik 6 h
```

## Palaist lokāli
```bash
pip install -r scraper/requirements.txt
python -m pytest -q scraper          # testi
python -m scraper.run                # savāc svaigas cenas (~1-2 min, ar pauzēm starp pieprasījumiem)
python -m http.server 8000 -d site   # atver http://localhost:8000
```

## Bezmaksas hostings (testam)
1. Izveido GitHub repozitoriju un iepušo šo mapi.
2. **Settings → Pages**: Source = *GitHub Actions* vai *Deploy from branch* (`main`, mape `/site` – vai izmanto Cloudflare Pages / Netlify ar publish dir `site`).
3. **Actions** cilnē palaid "Atjaunot cenas" manuāli – tālāk tas strādās pats ik 6 h.

## Jauna veikala pievienošana
Izveido `scraper/shops/<veikals>.py` ar klasi, kas manto `Shop`, aizpilda `categories`, `page_url()` un `parse_listing()`,
un pievieno to `shops/registry.py`. Uzraksti testu ar HTML fragmentu `scraper/tests/`.

## Juridiskās un ētiskās piezīmes (svarīgi pirms publiskošanas)
- Skrāperis ievēro katra veikala `robots.txt` (pārbauda automātiski), identificē sevi ar savu User-Agent un gaida 3 s starp pieprasījumiem.
- Tiek ņemta publiska faktu informācija (nosaukums, cena, saite). Produktu bildes netiek kopētas – lapa tās rāda tieši no veikala servera (hotlink). Pirms publiskas palaišanas labāk vienoties ar veikaliem vai izmantot ražotāju preses bildes.
- Pirms publiskas palaišanas izlasi katra veikala lietošanas noteikumus; daži aizliedz automātisku datu vākšanu. Labākais ilgtermiņa ceļš ir
  **oficiāla cenu plūsma (XML/CSV feed)** vai partneru programma – tā strādā arī salidzini.lv. Uzraksti veikaliem un piedāvā sadarbību.
- Atlaižu kodus publicē tikai pārbaudītus (no veikala vai partneru programmas). Ja izmanto partneru saites, tas jānorāda lapā.
- Ja vāksi lietotāju datus (konti, e-pasti, analītika) – vajadzīga privātuma politika un sīkdatņu piekrišana (VDAR/GDPR).
