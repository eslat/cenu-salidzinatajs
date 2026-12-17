import requests, re, json
UA="LVCenuSalidzinatajsBot/0.1 (+https://github.com/; cenu salidzinasanas projekts)"
g=lambda u: requests.get(u,headers={"User-Agent":UA},timeout=30)
t=g("https://bigbox.lv/1476-videokartes?page=2").text
for m in re.finditer(r'<script type="application/ld\+json"[^>]*>(.*?)</script>',t,re.S): print("LD",m.group(1)[:1500])
i=t.find('/product/'); print("== HTML around product"); print(t[i-1500:i+3000])
s=re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>',t,re.S).group(1)
for k in ["1098","4608254","price"]:
    j=s.find(k); print("== NEXT",k,j); print(s[max(0,j-800):j+800] if j>=0 else "")
t=g("https://multicore.lv/catalog/Video_Cards?page=2").text
m=re.search(r'<script type="application/ld\+json" inertia>(.*?)</script>',t,re.S)
d=json.loads(m.group(1)); print("== MC vc p2 items",d[0]["numberOfItems"], [x["item"]["name"][:60] for x in d[0]["itemListElement"]][:4])
print("last page links", sorted(set(int(x) for x in re.findall(r'Video_Cards\?page=(\d+)',t)))[-3:])
