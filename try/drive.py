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
H='http://localhost:8123/'
P="return JSON.stringify([...document.querySelectorAll('video')].map(v=>[v.paused,v.seeking,v.readyState,+v.currentTime.toFixed(2)]))+(window.hit||0)+' '+E.join(', ')"
call('POST',S+'/url',{'url':H+'plain.html'}); time.sleep(5); print('plain',js(P),flush=True); tap('#k'); time.sleep(3); print('plain, tapped',js(P),flush=True); shot('plain')
LOG="""window.E=[];const t0=performance.now();document.querySelectorAll('.card video').forEach((v,n)=>['loadedmetadata','loadeddata','canplay','playing','seeking','seeked','waiting','stalled','pause','error','ended'].forEach(e=>v.addEventListener(e,()=>E.length<60&&E.push([n,e,Math.round(performance.now()-t0),+v.currentTime.toFixed(2)].join(' ')))));addEventListener('error',e=>E.push('ERR '+e.message));document.addEventListener('click',e=>E.push('click '+e.target.tagName+e.target.className),true);window.L=[];const f=()=>{const u=document.querySelector('.slot.up');L.push([performance.now(),u.querySelector('video').currentTime,u.classList.contains('on')]);requestAnimationFrame(f)};f();document.querySelector('.thing').scrollIntoView();scrollBy(0,-16)"""
EV="const r=E.join(', ');E.length=0;return r"
for i,url in enumerate([H+'front.html','https://cookwithsalt.com/']):
    try:
        call('POST',S+'/url',{'url':url}); js(LOG); time.sleep(8); print(url,js(SEE),js(EV),flush=True); shot(f'{i}-seen')
        tap('.turn button:last-child'); time.sleep(2); print('tapped',js(SEE),js(EV),flush=True)
        for n in range(3): js("document.querySelector('.turn button:last-child').click()"); time.sleep(3); print('next',js(SEE),js(EV),flush=True)
        shot(f'{i}-next'); time.sleep(9); print('loops',js(SEE),js(EV),flush=True)
    except Exception as e: print('FAILED',repr(e),flush=True)
call('DELETE',S)
