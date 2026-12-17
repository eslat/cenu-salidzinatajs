import requests, re, json
UA="LVCenuSalidzinatajsBot/0.1 (+https://github.com/; cenu salidzinasanas projekts)"
g=lambda u: requests.get(u,headers={"User-Agent":UA},timeout=30)
t=g("https://bigbox.lv/1476-videokartes?page=2").text
m=re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>',t,re.S)
d=json.loads(m.group(1))
def walk(o,path=""):
    if isinstance(o,dict):
        for k,v in o.items(): yield from walk(v,path+"."+k)
    elif isinstance(o,list):
        if o and isinstance(o[0],dict) and any(k in o[0] for k in ("price","final_price","prices","url","slug")):
            yield path,len(o),o[0]
        for i,v in enumerate(o[:3]): yield from walk(v,path+f"[{i}]")
for p,n,first in walk(d):
    print("LIST",p,n); print(json.dumps(first,ensure_ascii=False)[:2500])
print("== multicore cats")
t=g("https://multicore.lv/catalog").text
print([c for c in sorted(set(re.findall(r'href="(/catalog/[^"]+)"',t))) if re.search(r'graph|video|vga|gpu|ssd|solid|cpu|main|memory_d|case|psu',c,re.I)])
r=g("https://multicore.lv/catalog/CPU"); t=r.text
print("== multicore CPU",r.status_code,len(t))
i=t.find("Ryzen"); print(t[max(0,i-3000):i+2500])
print("pages:",sorted(set(re.findall(r'href="([^"]*page=\d+[^"]*)"',t)))[:8])
