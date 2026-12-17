import requests, re
UA="LVCenuSalidzinatajsBot/0.1 (+https://github.com/; cenu salidzinasanas projekts)"
g=lambda u: requests.get(u,headers={"User-Agent":UA},timeout=30)
r=g("https://www.balticdata.lv/lv/datoru-komponentes/videokartes"); t=r.text
print("== BD vk",r.status_code,len(t)); i=t.find("RTX"); print(t[max(0,i-3000):i+2500])
print("BD pages:",sorted(set(re.findall(r'href="([^"]*(?:page|lapa|PAGEN)[^"]*)"',t)))[:10])
t=g("https://www.m79.lv/").text
print("== m79 cats:",sorted(set(re.findall(r'href="(/c/[^"]+)"',t)))[:200])
t=g("https://www.4games.pro/").text
print("== 4games cats:",sorted(set(re.findall(r'href="(/catalog/[^"]+)"',t)))[:200])
