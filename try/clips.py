import re,html,urllib.request
u=urllib.request.urlopen(urllib.request.Request('https://cookwithsalt.com/',headers={'user-agent':'Mozilla/5.0'})).read().decode()
m=re.search(r'data-stream="([^"]+)"',u)
print('page has stream',bool(m))
if m:
    t=urllib.request.urlopen(html.unescape(m[1])).read().decode(); print(re.sub(r'https?://\S+','URL',t)[:1500])
