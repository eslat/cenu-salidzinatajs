import requests, re, json
UA="LVCenuSalidzinatajsBot/0.1 (+https://github.com/; cenu salidzinasanas projekts)"
g=lambda u: requests.get(u,headers={"User-Agent":UA},timeout=30)
print("== bigbox datoru dalas")
t=g("https://bigbox.lv/1467-datoru-dalas").text
print(sorted(set(re.findall(r'href="(https://bigbox.lv/\d+-[a-z0-9-]+)"',t)))[:80])
r=g("https://bigbox.lv/1476-videokartes?page=2"); t=r.text
print("== bigbox p2",r.status_code,len(t),"product links:",len(set(re.findall(r'/product/\d+-[^"?]+',t))))
m=re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>',t,re.S)
if m:
    d=json.loads(m.group(1)); s=json.dumps(d)
    i=s.find("RTX"); print("NEXT_DATA len",len(s)); print(s[max(0,i-2500):i+1500])
else:
    i=t.find('/product/'); print(t[i-2500:i+2500])
print("== multicore")
t=g("https://multicore.lv/catalog").text
print(sorted(set(re.findall(r'href="(/catalog/[^"]+)"',t)))[:120])
print("== datorveikals")
t=g("https://datorveikals.lv/").text
print(sorted(set(re.findall(r'href="([^"]+)"',t)))[:150])
