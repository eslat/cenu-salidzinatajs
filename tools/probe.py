import requests, re, sys
UA="LVCenuSalidzinatajsBot/0.1 (+https://github.com/; cenu salidzinasanas projekts)"
def g(u):
    r=requests.get(u,headers={"User-Agent":UA},timeout=30); return r
for h in ["https://multicore.lv/","https://datorium.eu/lv","https://datorveikals.lv/"]:
    r=g(h); print("==",h,r.status_code)
    for l in sorted(set(re.findall(r'href="([^"#]+)"',r.text))):
        if re.search(r'video|graf|gpu|procesor|cpu|component|komponent|atmin|ssd|catalog',l,re.I): print("  ",l)
for u in ["https://bigbox.lv/1476-videokartes","https://multicore.lv/catalog/Graphics_cards","https://multicore.lv/katalogs/videokartes"]:
    r=g(u); print("==",u,r.status_code,r.url,len(r.text))
    t=r.text; i=t.find("RTX")
    if i<0: i=t.find("€")
    print(t[max(0,i-3000):i+3000] if i>=0 else t[:2000])
    print("---- pages:",sorted(set(re.findall(r'href="([^"]*(?:page|p=)[^"]*)"',t)))[:10])
