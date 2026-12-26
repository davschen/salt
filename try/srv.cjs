const h=require('http'),f=require('fs'),p=require('path');const T={'.html':'text/html','.mp4':'video/mp4','.jpg':'image/jpeg','.woff2':'font/woff2','.js':'text/javascript'};
h.createServer((q,r)=>{const u=new URL(q.url,'http://x');if(u.pathname=='/log'){console.log(decodeURIComponent(u.search.slice(1)));r.writeHead(204);return r.end()}
let b;try{b=f.readFileSync(p.join(process.argv[3]||'.',u.pathname=='/sim'?'/front.html':u.pathname))}catch{r.writeHead(404);return r.end()}
if(u.pathname=='/sim')b=Buffer.from(b.toString().replace('</body>',f.readFileSync(p.join(__dirname,'probe.html'))+'</body>'));
const t=T[p.extname(u.pathname)]||'text/html',m=/bytes=(\d+)-(\d*)/.exec(q.headers.range||'');if(m){const a=+m[1],z=m[2]?Math.min(+m[2],b.length-1):b.length-1;r.writeHead(206,{'content-type':t,'content-range':`bytes ${a}-${z}/${b.length}`,'accept-ranges':'bytes','content-length':z-a+1});return r.end(b.subarray(a,z+1))}
r.writeHead(200,{'content-type':t,'accept-ranges':'bytes','content-length':b.length});r.end(b)}).listen(+process.argv[2]||8123)
