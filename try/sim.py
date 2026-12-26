import http.server,urllib.parse
T='''<script>window.E=[];{const t0=performance.now();document.querySelectorAll('.card video').forEach((v,n)=>['loadedmetadata','loadeddata','canplay','playing','seeking','seeked','waiting','stalled','pause','error','ended'].forEach(e=>v.addEventListener(e,()=>E.length<80&&E.push([n,e,Math.round(performance.now()-t0),+v.currentTime.toFixed(2)].join(' ')))));
const say=(m)=>{fetch('/log?'+encodeURIComponent('PAGE '+m+' '+JSON.stringify([...document.querySelectorAll('.slot')].map(s=>{const v=s.querySelector('video');return [s.className,v.paused,v.seeking,v.readyState,+v.currentTime.toFixed(2)]}))+' '+document.querySelector('.words article:not([hidden]) .small').textContent+' '+E.join(', ')));E.length=0};
setTimeout(()=>{document.querySelector('.thing').scrollIntoView();scrollBy(0,-16)},1000);const N=()=>document.querySelector('.turn button:last-child').click();
setTimeout(()=>say('seen'),8000);setTimeout(N,8100);setTimeout(()=>say('next'),11000);setTimeout(N,11100);setTimeout(()=>say('next'),14000);setTimeout(N,14100);setTimeout(()=>say('next, loops'),24000)}</script></body>'''
class H(http.server.SimpleHTTPRequestHandler):
    def do_GET(s):
        if s.path.startswith('/sim'):
            b=open('front.html').read().replace('https://cdn.jsdelivr.net/npm/hls.js@1.7.5/dist/','/').replace('</body>',T).encode();s.send_response(200);s.send_header('content-type','text/html');s.send_header('content-length',str(len(b)));s.end_headers();s.wfile.write(b)
        elif s.path.startswith('/log'): print(urllib.parse.unquote(s.path[5:]),flush=True);s.send_response(204);s.end_headers()
        else: super().do_GET()
    def log_message(s,*a):pass
H.extensions_map={**H.extensions_map,'.m3u8':'application/vnd.apple.mpegurl','.ts':'video/mp2t'}
class S(http.server.ThreadingHTTPServer):
    def handle_error(s,*a):pass
S(('',8123),H).serve_forever()
