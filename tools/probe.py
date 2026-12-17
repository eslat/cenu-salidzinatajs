"""Pagaidu rīks: pārbauda veikalu pieejamību un atrod videokaršu kategorijas saites."""
import re, sys, urllib.robotparser, requests
UA = "LVCenuSalidzinatajsBot/0.1 (+https://github.com/; cenu salidzinasanas projekts)"
s = requests.Session(); s.headers.update({"User-Agent": UA, "Accept-Language": "lv"})
for base in sys.argv[1:]:
    print(f"\n===== {base}")
    try:
        r = s.get(base + "/robots.txt", timeout=20); print("robots", r.status_code)
        lines = [l for l in r.text.splitlines() if l.strip()][:60] if r.ok else []
        print("\n".join(lines))
        rp = urllib.robotparser.RobotFileParser(); rp.parse(lines)
        h = s.get(base + "/", timeout=20); print("home", h.status_code, len(h.text))
        links = sorted(set(re.findall(r'href="([^"]*(?:videokart|graphics-card|vaizdo)[^"]*)"', h.text, re.I)))[:10]
        print("links", links)
        for l in links[:2]:
            u = l if l.startswith("http") else base + l
            c = s.get(u, timeout=20)
            print("cat", u, c.status_code, len(c.text), "allowed:", rp.can_fetch(UA, u), "€:", c.text.count("€"), "ld+json:", c.text.count("application/ld+json"))
            m = re.search(r".{300}\d+[.,]\d{2}\s*(?:&nbsp;)?€.{100}", c.text, re.S)
            print("snippet", (m.group(0) if m else "")[:500].replace("\n", " "))
    except Exception as e:
        print("ERR", e)
