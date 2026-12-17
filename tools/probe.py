import requests, urllib.robotparser, re, sys
UA="LVCenuSalidzinatajsBot/0.1 (+https://github.com/; cenu salidzinasanas projekts)"
for h in sys.argv[1:]:
    base="https://"+h
    try:
        r=requests.get(base+"/robots.txt",headers={"User-Agent":UA},timeout=25)
        txt=r.text if r.status_code==200 else ""
        rp=urllib.robotparser.RobotFileParser(); rp.parse(txt.splitlines())
        hp=requests.get(base+"/",headers={"User-Agent":UA},timeout=25)
        print(f"== {h}: robots {r.status_code}, home {hp.status_code} -> {hp.url} len={len(hp.text)} can_root={rp.can_fetch(UA,base+'/')} server={hp.headers.get('server')}")
        for line in txt.splitlines()[:30]:
            if line.strip() and not line.startswith('#'): print("   |",line[:150])
        links=sorted(set(re.findall(r'href="([^"#]*(?:video|graf|gpu|procesor|cpu|komponent|component|atmin|ssd|plates|korpus|baros)[^"#]*)"',hp.text,re.I)))
        for l in links[:25]: print("   link:",l)
        print("   ld+json:",hp.text.count('application/ld+json'),"next_data:",'__NEXT_DATA__' in hp.text, "woocommerce:", 'woocommerce' in hp.text.lower(), "shopify:", 'shopify' in hp.text.lower())
    except Exception as e:
        print(f"== {h}: ERR {e}")
