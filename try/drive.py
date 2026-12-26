# iPhone Safari in the simulator, driven by safaridriver: scrolls to cook mode, taps, says what it sees.
import json,sys,time,urllib.request,urllib.error,base64
B='http://localhost:4444'
def call(m,p,b=None):
    r=urllib.request.Request(B+p,method=m,data=json.dumps(b or {}).encode() if m=='POST' else None,headers={'content-type':'application/json'})
    try: return json.load(urllib.request.urlopen(r,timeout=240))['value']
    except urllib.error.HTTPError as e: print('HTTP',e.read()[:400],flush=True); raise
for n in range(5):
    try: s=call('POST','/session',{'capabilities':{'alwaysMatch':{'browserName':'safari','platformName':'iOS','safari:useSimulator':True,'safari:deviceUDID':sys.argv[1]}}}); break
    except Exception as e: print('again',n,flush=True); time.sleep(10)
S='/session/'+s['sessionId']; print({k:s['capabilities'].get(k) for k in('browserVersion','safari:deviceName','safari:platformVersion')},flush=True)
js=lambda c:call('POST',S+'/execute/sync',{'script':c,'args':[]})
def shot(n): open(f'out/sim-{n}.png','wb').write(base64.b64decode(call('GET',S+'/screenshot')))
SEE="""const u=document.querySelector('.slot.up'),V=[...document.querySelectorAll('.card video')],v=u.querySelector('video');const L=window.L||[];let long=0,k=0;for(let i=1;i<L.length;i++){k=L[i][1]===L[i-1][1]?k+L[i][0]-L[i-1][0]:0;long=Math.max(long,k)}const r=JSON.stringify({longest:Math.round(long),frames:L.length,off:L.filter(x=>!x[2]).length,on:u.classList.contains('on'),t:+v.currentTime.toFixed(2),paused:V.map(v=>v.paused),ready:V.map(v=>v.readyState),err:V.map(v=>v.error&&v.error.message),still:document.querySelector('.card').classList.contains('still'),step:document.querySelector('.words article:not([hidden]) .small').textContent,mse:[!!window.MediaSource,!!window.ManagedMediaSource],h:innerHeight,muted:V.map(v=>v.muted)});window.L=[];return r"""
def tap(css):
    e=call('POST',S+'/element',{'using':'css selector','value':css}); call('POST',S+'/element/'+list(e.values())[0]+'/click',{})
for i,url in enumerate(sys.argv[2:]):
    try:
        call('POST',S+'/url',{'url':url}); time.sleep(2); shot(f'{i}-top')
        js("document.querySelector('.thing').scrollIntoView();scrollBy(0,-16);window.L=[];const f=()=>{const u=document.querySelector('.slot.up');L.push([performance.now(),u.querySelector('video').currentTime,u.classList.contains('on')]);requestAnimationFrame(f)};f()")
        time.sleep(6); print(url[:40],'seen',js(SEE),flush=True); shot(f'{i}-seen')
        N='.turn button:last-child'
        for n in ('next','next','next'): tap(N); time.sleep(1.5); print(n,js(SEE),flush=True)
        time.sleep(11); print('loops',js(SEE),flush=True); shot(f'{i}-loops')
        tap('.sound'); tap(N); time.sleep(2); print('sound, next',js(SEE),flush=True); shot(f'{i}-after')
    except Exception as e: print('FAILED',repr(e),flush=True)
call('DELETE',S)
