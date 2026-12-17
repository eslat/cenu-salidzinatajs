import requests, re
UA="LVCenuSalidzinatajsBot/0.1 (+https://github.com/; cenu salidzinasanas projekts)"
g=lambda u: requests.get(u,headers={"User-Agent":UA},timeout=30)
r=g("https://www.m79.lv/c/category/Videokartes"); t=r.text
print("== m79 vk",r.status_code,len(t))
m=re.search(r'/p/products/\d+/Videokartes/',t)
print(t[m.start()-2500:m.start()+3000] if m else t[:3000])
print("pages:",sorted(set(re.findall(r'href="([^"]*(?:page|lapa|p=|/\d+)[^"]*Videokartes[^"]*)"',t)))[:10], sorted(set(re.findall(r'[?&](?:page|p|pg)=\d+',t)))[:10])
print("products:",len(set(re.findall(r'/p/products/(\d+)/',t))))
for u in ["https://www.m79.lv/c/category/Videokartes?page=2","https://www.m79.lv/c/category/Videokartes/2","https://www.m79.lv/c/category/Videokartes?p=2"]:
    x=g(u); ids=set(re.findall(r'/p/products/(\d+)/',x.text)); print(u,x.status_code,len(ids),len(ids & set(re.findall(r'/p/products/(\d+)/',t))))
