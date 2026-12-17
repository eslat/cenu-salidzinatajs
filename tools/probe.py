import requests, urllib.robotparser, sys
UA="LVCenuSalidzinatajsBot/0.1 (+https://github.com/; cenu salidzinasanas projekts)"
hosts=sys.argv[1:]
for h in hosts:
    base="https://"+h
    try:
        r=requests.get(base+"/robots.txt",headers={"User-Agent":UA},timeout=20)
        rs=r.status_code; txt=r.text if rs==200 else ""
        rp=urllib.robotparser.RobotFileParser(); rp.parse(txt.splitlines())
        hp=requests.get(base+"/",headers={"User-Agent":UA},timeout=20)
        print(f"== {h}: robots {rs}, home {hp.status_code} final={hp.url} len={len(hp.text)} can_root={rp.can_fetch(UA,base+'/')}")
        for line in txt.splitlines()[:40]: print("   |",line)
        import re
        links=set(re.findall(r'href="([^"]*(?:video|gpu|grafik|komponent|procesor)[^"]*)"',hp.text,re.I))
        for l in list(links)[:15]: print("   link:",l)
    except Exception as e:
        print(f"== {h}: ERR {e}")
