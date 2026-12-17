"""Pagaidu rīks: izdrukā HTML struktūru, lai uzrakstītu skrāperi."""
import re, sys, requests
UA = "LVCenuSalidzinatajsBot/0.1 (+https://github.com/; cenu salidzinasanas projekts)"
s = requests.Session(); s.headers.update({"User-Agent": UA, "Accept-Language": "lv"})
h = s.get("https://www.euronics.lv/", timeout=20).text
print("EURONICS links:", sorted(set(re.findall(r'href="([^"]*(?:komponent|videok|datortehn)[^"]*)"', h, re.I)))[:30])
for u in sys.argv[1:]:
    r = s.get(u, timeout=30); t = r.text
    print(f"\n===== {u} {r.status_code} {len(t)} €={t.count('€')} ldjson={t.count('ld+json')}")
    i = t.find("RTX")
    print("first RTX ctx:", re.sub(r"\s+", " ", t[max(0,i-2500):i+1500]) if i > 0 else "nav")
