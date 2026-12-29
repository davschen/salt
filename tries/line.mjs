import http from 'http'; import net from 'net'; import fs from 'fs';
let S = { up: 9e6 }, began = Date.now(); const T0 = Date.now(); const at = () => +((Date.now() - T0) / 1000).toFixed(1);
fs.mkdirSync('out', { recursive: true }); const say = (o) => fs.appendFileSync('out/notes.txt', JSON.stringify({ at: at(), ...o }) + '\n');
const uploads = {}; let seq = 0;
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'); const name = u.pathname.split('/').pop(); r.setHeader('connection', 'close');
  if (u.pathname === '/health') return r.end('ok');
  if (u.pathname === '/line') { S = { up: +u.searchParams.get('up'), cut: +u.searchParams.get('cut') || 0, dead: u.searchParams.get('dead')?.split(',').map(Number) }; began = lastCut = Date.now(); say({ line: S }); return r.end('ok'); }
  if (u.pathname.startsWith('/mux/')) {
    const up = uploads[name]; const cr = q.headers['content-range'];
    if (cr?.startsWith('bytes */')) { q.resume(); say({ asks: name, have: up.have, length: q.headers['content-length'] }); if (up.size && up.have >= up.size) return r.end(); r.statusCode = 308; if (up.have) r.setHeader('Range', `bytes=0-${up.have - 1}`); return r.end(); }
    const from = cr ? +/bytes (\d+)-/.exec(cr)[1] : 0; up.size = cr ? +cr.split('/')[1] : +q.headers['content-length']; const to = cr ? +/-(\d+)/.exec(cr)[1] + 1 : up.size; let n = 0; say({ put: name, from, length: q.headers['content-length'] });
    q.on('data', (d) => { n += d.length; up.have = Math.max(up.have, Math.floor((from + n) / 10485760) * 10485760); }); q.on('close', () => say({ put: name, from, got: n })); q.on('error', () => {}); q.on('end', () => { up.have = Math.max(up.have, to); if (to < up.size) { r.statusCode = 308; r.setHeader('Range', `bytes=0-${up.have - 1}`); } r.end(); }); return;
  }
  const parts = []; q.on('error', () => {}); q.on('data', (d) => parts.push(d)); q.on('close', () => { if (name !== 'note') say({ fn: name, got: parts.reduce((x, p) => x + p.length, 0), host: q.headers.host }); });
  q.on('end', () => { const body = Buffer.concat(parts); const j = (o, ms) => setTimeout(() => { r.setHeader('x-took', String(ms)); r.end(JSON.stringify(o)); }, ms);
    if (name === 'note') { say(JSON.parse(body)); return r.end('ok'); }
    if (name === 'hear') return j({ cues: [] }, 1000);
    if (name === 'video') { const id = 'u' + ++seq; uploads[id] = { have: 0 }; return j({ id, url: `http://127.0.0.1:9101/mux/${id}` }, 200); }
    j({}, 50); });
}).listen(9100, '127.0.0.1');
let tokens = 0, lastCut = Date.now(), was = false; const socks = new Set(); const secs = () => (Date.now() - began) / 1000; const dead = () => S.dead && secs() > S.dead[0] && secs() < S.dead[1];
setInterval(() => { const d = dead(); if (was && !d) for (const s of [...socks]) s.kill(); was = d; if (d) return; if (S.cut && Date.now() - lastCut > S.cut * 1000) { lastCut = Date.now(); say({ cut: socks.size }); for (const s of [...socks]) s.kill(); }
  tokens = Math.min(tokens + S.up * 0.02, S.up * 0.1); const act = [...socks].filter((s) => s.q.length); let n = act.length;
  for (const s of act) { let share = Math.floor(tokens / n--); while (share > 0 && s.q.length) { const b = s.q[0], c = b.subarray(0, share); s.up.write(c); share -= c.length; tokens -= c.length; s.held -= c.length; if (c.length === b.length) s.q.shift(); else s.q[0] = b.subarray(c.length); } if (s.held < 32768) s.c.resume(); } }, 20);
for (const port of [9101, 9102]) net.createServer((c) => { const up = net.connect(9100, '127.0.0.1'); const s = { c, up, q: [], held: 0, kill() { c.resetAndDestroy(); up.destroy(); socks.delete(s); } }; socks.add(s); c.on('data', (b) => { s.q.push(b); s.held += b.length; if (s.held >= 32768) c.pause(); }); up.on('data', (b) => dead() || c.write(b)); const end = () => { if (!s.over) { s.over = true; setTimeout(s.kill, 50); } }; for (const x of [c, up]) x.on('close', end).on('error', end); }).listen(port, port === 9102 ? 'localhost' : '127.0.0.1');
