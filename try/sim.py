# Puts a script in the page that scrolls to cook mode, taps through it and sends what it sees; serves the folder.
import http.server,re,sys
T='''<script>document.addEventListener('DOMContentLoaded',()=>{const q=s=>document.querySelector(s),L=[],V=()=>[...document.querySelectorAll('.card video')];
const say=(m)=>{const u=q('.slot.up'),v=u.querySelector('video');fetch('/log?'+encodeURIComponent(m+' '+JSON.stringify({longest:Math.round(window.LONG||0),on:u.classList.contains('on'),t:+v.currentTime.toFixed(2),paused:v.paused,ready:V().map(v=>v.readyState),still:q('.card').classList.contains('still'),step:q('.words article:not([hidden]) .small').textContent,h:innerHeight,thing:Math.round(q('.thing').getBoundingClientRect().height),off:L.filter(x=>!x).length,frames:L.length})));L.length=0;window.LONG=0};
const f=()=>{L.push(q('.slot.up').classList.contains('on'));requestAnimationFrame(f)};const b=()=>document.querySelectorAll('.turn button');
setTimeout(()=>{q('.thing').scrollIntoView({block:'start'});scrollBy(0,-16);f()},1500);let last=0,still=0,long=0;setInterval(()=>{const t=q('.slot.up video').currentTime,n=performance.now();if(t!==last){last=t;still=n}else window.LONG=Math.max(window.LONG||0,n-still)},16);let t=6000;for(const [m,g,w] of [['seen',()=>{},100],['next',()=>b()[1].click(),1500],['next',()=>b()[1].click(),1500],['next',()=>b()[1].click(),1500],['loops',()=>{},10000],['back',()=>b()[0].click(),1500],['twice',()=>{b()[1].click();setTimeout(()=>b()[1].click(),90)},2000]]){setTimeout(g,t);t+=w;setTimeout(()=>say(m),t-20)}})</script></body>'''
class H(http.server.SimpleHTTPRequestHandler):
    def handle(s):
        try: super().handle()
        except OSError: pass
    def do_GET(s):
        if s.path.startswith('/sim'):
            b=open('front.html').read().replace('https://cdn.jsdelivr.net/npm/hls.js@1.7.5/dist/','/').replace('</body>',T).encode();s.send_response(200);s.send_header('content-type','text/html');s.send_header('content-length',str(len(b)));s.end_headers();s.wfile.write(b)
        elif s.path.startswith('/log'):
            import urllib.parse;print(urllib.parse.unquote(s.path[5:]),flush=True);s.send_response(204);s.end_headers()
        else: super().do_GET()
    def log_message(s,*a):pass
H.extensions_map.update({'.m3u8':'application/vnd.apple.mpegurl','.ts':'video/mp2t'})
http.server.ThreadingHTTPServer(('',8123),H).serve_forever()
