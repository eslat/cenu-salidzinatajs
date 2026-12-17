import requests, re
UA="LVCenuSalidzinatajsBot/0.1 (+https://github.com/; cenu salidzinasanas projekts)"
g=lambda u: requests.get(u,headers={"User-Agent":UA},timeout=30)
def around(t,pat,before=2500,after=2500):
    m=re.search(pat,t)
    print(t[max(0,m.start()-before):m.start()+after] if m else "NOT FOUND "+pat)
t=g("https://www.balticdata.lv/lv/datoru-komponentes/videokartes").text
b=t.find("<body"); tb=t[b:]
around(tb,r'/lv/datoru-komponentes/videokartes/[a-z0-9-]+',1500,3500)
print("BD hrefs with ?:",sorted(set(re.findall(r'href="(/lv/datoru-komponentes/videokartes\?[^"]*)"',t)))[:10])
print("BD product links:",len(set(re.findall(r'href="(/lv/datoru-komponentes/videokartes/[a-z0-9-]+)"',t))))
t=g("https://www.m79.lv/c/category/Datori+un+periferija").text
print("== m79 sub:",sorted(set(re.findall(r'href="(/c/[^"]+)"',t))))
t=g("https://www.4games.pro/catalog/systems/cases").text
print("== 4g cases len",len(t)); around(t,r'€',2500,1500)
print("4g pages:",sorted(set(re.findall(r'href="([^"]*page=[^"]*)"',t)))[:6])
