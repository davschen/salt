// A creator's web page, cookwithsalt.com/maria: the HTML and what goes with it. Pure, so Jest tests
// it (src/data/page.test.ts). The look is prototypes/link, 3; colours and type are the app's tokens.
import { FILES, HLS, ICON } from './site.ts';
import { halfHidden, type Joined, joinedWords, money } from './join-words.ts';
import { escape } from './notify.ts';

export type Shown = {
  id: string;
  title: string;
  paid: boolean;
  /** Whose video it is, when it isn't theirs: its licence asks for it. */
  credit?: string | null;
  /** Signed links from the `video` function: a paid one's video stops after the preview. */
  stream: string;
  poster: string;
};
export type Page = {
  link: string;
  name: string;
  bio: string;
  photo: string | null;
  recipes: Shown[];
  /** What subscribing costs here, when it can be real. Without it the page says "Coming to iPhone soon". */
  offer?: { cents: number; trial: number; who: { link: string } | { preview: string } };
  /** Salt's number at the App Store, once it has a page there. Until then nothing here offers the app. */
  app?: string;
};

/** What the Worker sends on. */
export type Answer = {
  status: number;
  headers: Record<string, string>;
  body?: string;
  base64?: string;
};

export const SITE = 'https://cookwithsalt.com';
/** Browsers that can't play these videos by themselves get this player, checked by its hash. */
export const HLS_HASH = 'sha384-/BeMujhYypqhHfF/9NoUd/mu4azOqthJxhAorPzxz/v+J/NBslwnsuXAKDjKNGMv';

const STYLE = `
@font-face{font-family:"Salt Serif";src:url(/_/serif.woff2) format("woff2");font-display:swap}
@font-face{font-family:Inter;font-weight:400;src:url(/_/inter-400.woff2) format("woff2");font-display:swap}
@font-face{font-family:Inter;font-weight:500;src:url(/_/inter-500.woff2) format("woff2");font-display:swap}
@font-face{font-family:Inter;font-weight:600;src:url(/_/inter-600.woff2) format("woff2");font-display:swap}
:root{color-scheme:light dark;--bg:#f4ece0;--fill:#ddd6cc;--line:#d0c9c0;--text:#1f1a17;--muted:#5a524c;--subtle:#6b635c;--rule:#c4bcb3;--action:#1a1613;--action-line:#26221e;--on-action:#f4ece0}
@media(prefers-color-scheme:dark){:root{--bg:#1a1613;--fill:#332c26;--line:#3c352e;--text:#f4ece0;--muted:#cfc6bb;--subtle:#a39a90;--rule:#4a4641;--action:#e9dfd1;--action-line:#ddd2c4;--on-action:#2a211b}}
*{box-sizing:border-box;margin:0}
body{background:var(--bg);color:var(--text);font:400 16px/22px Inter,-apple-system,sans-serif;letter-spacing:-.48px;-webkit-text-size-adjust:100%}
main{max-width:640px;margin:0 auto;padding-bottom:max(48px,env(safe-area-inset-bottom))}
h1,h2{font-family:"Salt Serif",serif;font-weight:400;text-transform:uppercase;overflow-wrap:break-word;text-wrap:balance}
h1{font-size:var(--h1,68px);line-height:.912;letter-spacing:-.03em;margin-left:-3px}
h2{font-size:44px;line-height:42px;letter-spacing:-1.3px;margin-left:-2px}
.bio{text-wrap:pretty;color:var(--muted);margin:14px 0 20px;white-space:pre-line;overflow-wrap:break-word}
.app{height:56px;border-radius:99px;display:flex;align-items:center;justify-content:center;font-weight:500;font-size:17px;background:var(--fill);border:1px solid var(--line);color:var(--subtle)}
.go{all:unset;box-sizing:border-box;cursor:pointer;width:100%;height:56px;border-radius:99px;display:flex;align-items:center;justify-content:center;font-weight:500;font-size:17px;background:var(--action);border:1px solid var(--action-line);color:var(--on-action)}
.go,.grid button,.x{-webkit-tap-highlight-color:transparent}
.go:not([aria-busy]):active,.x:active{transform:scale(.97);box-shadow:inset 0 0 0 99px rgba(20,14,10,.1)}
.go:focus-visible{outline:3px solid var(--text);outline-offset:3px}
.go[aria-busy]{background:var(--fill);border-color:var(--line);color:var(--subtle);cursor:default}
.two{font-size:13px;line-height:18px;letter-spacing:-.13px;color:var(--subtle);text-align:center;margin-top:12px;text-wrap:balance}
.has{display:flex;justify-content:space-between;align-items:baseline;padding:0 20px;margin:8px 0 12px;font-weight:500}
.has span{font-weight:400;font-size:13px;color:var(--subtle)}
.note{font-size:13px;line-height:17px;letter-spacing:-.13px;color:var(--subtle);text-align:center;margin:12px 0 0}
[hidden]{display:none!important}
`.trim();
/** Creators' pages and what belongs to them. Not on the front page or the texts: those have cards of their own. */
const OWN = `
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;list-style:none;padding:0 0 48px}
.grid button{all:unset;box-sizing:border-box;cursor:pointer;display:block;position:relative;width:100%;aspect-ratio:4/5;background:var(--fill);overflow:hidden}
.grid button:focus-visible{outline:3px solid var(--text);outline-offset:-3px}
.grid img{width:100%;height:100%;object-fit:cover;display:block}
/* The app's badge on a recipe's picture: 8 from its top left, glass. Small pictures get the low one. */
.tag{position:absolute;z-index:1;left:8px;top:8px;height:30px;padding:0 12px 0 10.67px;border-radius:99px;display:flex;align-items:center;gap:5px;font-weight:500;font-size:13px;line-height:16px;letter-spacing:-.26px;background:rgba(251,246,238,.72);box-shadow:inset 0 0 0 1px rgba(255,255,255,.45);color:#1f1a17;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);pointer-events:none}
.tag.free{background:rgba(31,26,23,.66);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);color:#f4ece0}
.grid .tag{height:24px;padding:0 8px 0 6.67px}
/* The first screen: name, cards, button, all of it in the window. The cards take what's left; when that's too little, it gets longer. */
.creator{padding-bottom:0}
.first{min-height:min(100svh,900px);display:flex;flex-direction:column;padding-top:max(40px,env(safe-area-inset-top))}
.name,.buying{padding:0 20px;flex:none}
.name .bio{margin:8px 0 0}
.deck{flex:1 0 280px;margin:20px 0;display:flex;gap:12px;padding:0 20px;overflow:auto hidden;scroll-snap-type:x mandatory;scroll-padding:0 20px;overscroll-behavior-x:contain;scrollbar-width:none}
.deck::-webkit-scrollbar{display:none}
.card{all:unset;box-sizing:border-box;position:relative;flex:0 0 min(100% - 40px,360px);scroll-snap-align:start;scroll-snap-stop:always;border-radius:24px;overflow:hidden;background:#241f1b;color:#f4ece0;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .12s;isolation:isolate}
.card:only-child{flex-basis:100%}
.card:active{transform:scale(.98)}
.card:focus-visible:after{content:"";position:absolute;z-index:2;inset:3px;border:3px solid #f4ece0;border-radius:21px}
.card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
/* The shade begins above the words, however many lines they take. */
.on{position:absolute;z-index:1;left:0;right:0;bottom:0;padding:96px 20px 20px;background:linear-gradient(rgba(20,14,10,0),rgba(20,14,10,.5) 96px,rgba(20,14,10,.84))}
.on b{font:400 44px/42px "Salt Serif",serif;text-transform:uppercase;text-wrap:balance;overflow-wrap:break-word;letter-spacing:-1.3px;margin-left:-2px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden}
/* Always dark, as a video is: white salt shows in light mode too. */
.salt{cursor:default;border:1px solid #2e2924}
.salt:active{transform:none}
.salt .on{padding-top:0;background:none}
.salt canvas{position:absolute;inset:0;width:100%;height:100%}
.buying{padding-bottom:max(20px,env(safe-area-inset-bottom))}
/* Its line is always there, so the button never moves. */
.buying .two{min-height:18px}
@media(max-height:620px){.creator{--h1:56px}.on b{font-size:36px;line-height:35px}.first{padding-top:20px}.deck{margin:16px 0;flex-basis:230px}.buying{padding-bottom:12px}}
/* On a wide window the cards run on to its edges. */
@media(min-width:680px){.deck{margin-inline:calc(50% - 50vw);padding-inline:calc(50vw - 300px);scroll-padding-inline:calc(50vw - 300px)}.card:only-child{flex-basis:600px}body{overflow-x:clip}}
@media(prefers-reduced-motion:reduce){.card{transition:none}}
dialog{border:0;padding:0;margin:0;width:100%;height:100dvh;max-width:none;max-height:none;background:#1a1613;color:#f4ece0}
dialog[open]{display:flex;flex-direction:column}
dialog video{flex:1;min-height:0;width:100%;background:#000}
.about{padding:16px 20px max(24px,env(safe-area-inset-bottom));max-width:640px;width:100%;margin:0 auto}
.about h2{font-size:32px;line-height:32px;outline:0}
.about p{color:#cfc6bb;margin-top:8px}
.about .app{background:#332c26;border-color:#3c352e;color:#a39a90;margin-top:16px}
.about p{text-wrap:balance}
/* With an App Store page: the button that takes the app's line's place, and in browsers that show no banner of Apple's, ours. */
button.app{width:100%;cursor:pointer;font-family:inherit;line-height:inherit;letter-spacing:inherit;color:var(--text);-webkit-tap-highlight-color:transparent}
.about button.app{color:#f4ece0}
.bar{display:flex;align-items:center;gap:10px;height:calc(64px + env(safe-area-inset-top));padding:env(safe-area-inset-top) 12px 0 4px;border-bottom:1px solid var(--line);background:var(--bg)}
.bar button{all:unset;box-sizing:border-box;cursor:pointer;flex:none;display:flex;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent}
.bar button:focus-visible{outline:3px solid var(--text)}
.bar .shut{width:36px;height:44px;color:var(--muted)}
.bar img{width:44px;height:44px;border-radius:10px;flex:none;box-shadow:0 0 0 1px var(--line)}
.bar div{flex:1;min-width:0;font-size:13px;line-height:16px;letter-spacing:-.13px;color:var(--subtle)}
.bar b{display:block;font-weight:600;font-size:15px;line-height:18px;color:var(--text)}
.bar .open{height:36px;padding:0 16px;border-radius:99px;font-weight:500;font-size:15px;background:var(--action);border:1px solid var(--action-line);color:var(--on-action)}
.barred .first{min-height:calc(min(100svh,900px) - 64px - env(safe-area-inset-top));padding-top:40px}
@media(max-height:620px){.barred .first{padding-top:20px}}
.about .go{margin-top:16px;background:#e9dfd1;border-color:#ddd2c4;color:#2a211b}
.about .go:focus-visible{outline-color:#f4ece0}
.about .go[aria-busy]{background:#332c26;border-color:#3c352e;color:#a39a90}
.about .two{color:#a39a90}
.in{min-height:100dvh;display:flex;flex-direction:column;justify-content:center;padding:0 20px}
.in .bio{margin:16px 0 28px;text-wrap:balance}
.in b{font-weight:500;color:var(--text);overflow-wrap:anywhere}
.long{font-size:min(68px,16vw);line-height:.92}
.in .go{text-decoration:none}
.two a{color:var(--text);text-underline-offset:3px}
.ask input{all:unset;box-sizing:border-box;width:100%;height:56px;border-radius:99px;padding:0 24px;background:var(--fill);border:1px solid var(--line);font-size:17px;margin-bottom:12px}
.ask input::placeholder{color:var(--subtle)}
.ask input:focus-visible{outline:3px solid var(--text);outline-offset:3px}
.pages .go+.go{margin-top:12px}
.about small{display:block;font-size:13px;line-height:17px;letter-spacing:-.13px;color:#a39a90;margin-top:12px}
.about small:empty{display:none}
/* Above the video, not on it: Safari's own buttons sit in both of its upper corners. */
.x{all:unset;cursor:pointer;flex:none;margin:max(12px,env(safe-area-inset-top)) 20px 12px;width:44px;height:44px;border-radius:99px;background:#332c26;border:1px solid #3c352e;box-sizing:border-box;display:grid;place-items:center}
.x:focus-visible{outline:3px solid #f4ece0}
.gone{min-height:100dvh;display:flex;flex-direction:column;justify-content:center;padding:0 20px}
`.trim();

/**
 * `own(video)`: Apple's browsers play these by themselves. Chrome says it can too, but gives up when it's asked to
 * jump twice in a row, so it gets the player with everybody else. `player()`: the player is there.
 */
export const PLAYER = `const own=(v)=>/^Apple/.test(navigator.vendor)&&v.canPlayType('application/vnd.apple.mpegurl');
const player=()=>window.Hls?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src=${JSON.stringify(HLS)};s.integrity=${JSON.stringify(HLS_HASH)};s.crossOrigin='anonymous';s.onload=ok;s.onerror=no;document.head.append(s)});`;

/** Opens a recipe's video; a paid one says why it stops. */
export const SCRIPT = `
const d=document.querySelector('dialog'),free=d.querySelector('.free'),buy=d.querySelector('.buy'),v=d.querySelector('video'),t=d.querySelector('h2'),p=d.querySelector('.about p'),c=d.querySelector('small');let h,now;
${PLAYER}
const wrong=()=>{if(d.open){p.hidden=false;p.textContent='This video didn’t load. Open the page again.'}};
v.addEventListener('error',()=>{if(v.getAttribute('src'))wrong()});
document.querySelectorAll('[data-stream]').forEach(b=>b.addEventListener('click',async()=>{
const {stream,title,paid,credit}=b.dataset;t.textContent=title;c.textContent=credit||'';p.textContent=paid?'This is the start. The whole recipe is for subscribers.':'The steps, amounts and timers are in Salt.';p.hidden=false;if(buy){buy.hidden=!paid;free.hidden=!!paid}now=b.dataset.id;
v.poster=b.querySelector('img').src;d.showModal();
if(own(v)){v.src=stream;v.play().catch(()=>{});return}
try{await player();if(!d.open||t.textContent!==title)return;h=new Hls();h.on(Hls.Events.ERROR,(_,e)=>{if(e.fatal)wrong()});h.loadSource(stream);h.attachMedia(v);v.play().catch(()=>{})}catch{wrong()}}));
d.querySelector('.x').addEventListener('click',()=>d.close());
d.addEventListener('close',()=>{v.pause();h&&h.destroy();h=null;now=undefined;v.removeAttribute('src');v.load()});
const m=document.querySelector('main'),go=[...document.querySelectorAll('.go')],two=[...document.querySelectorAll('.two:not(.said)')];
const paid=location.hash==='#now';
if(paid)go.forEach(b=>b.textContent=m.dataset.now),two.forEach(t=>t.textContent=m.dataset.renews);
const words=go.map(b=>b.textContent),under=two.map(t=>t.textContent);
const rest=()=>go.forEach((b,i)=>{b.removeAttribute('aria-busy');b.textContent=words[i]});
let busy=false;
go.forEach(b=>b.addEventListener('click',async()=>{
if(busy)return;busy=true;two.forEach((t,i)=>t.textContent=under[i]);go.forEach(b=>{b.setAttribute('aria-busy','true');b.textContent='One moment'});
let why='You’re offline. Try again when you’re back.';
try{const r=await fetch(m.dataset.join,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...JSON.parse(m.dataset.who),recipe:now,now:paid})});
const j=await r.json().catch(()=>({}));if(j.url){location.assign(j.url);return}why=j.error||'That didn’t go through. Try again.'}catch{}
busy=false;rest();two.forEach(t=>t.textContent=why)}));
addEventListener('pageshow',e=>{if(e.persisted){busy=false;rest()}});
`.trim();

/**
 * Before the first recipe: falling salt. Each grain is the logo's cube, with a thin edge in the card's color so that two
 * never melt into one. It falls to a depth of its own and dissolves there, so there's much of it on top and none behind
 * the words. Small grains are further away, and slower. It stands still with Reduce Motion, off screen and in a hidden tab.
 */
export const SALT = `
function salt(canvas, words) {
  const c = canvas.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)');
  let W = 0, H = 0, deep = 0, grains = [], frame = 0, then = 0, seen = true;
  const between = (a, b) => a + Math.random() * (b - a);
  const grain = (first) => {
    const r = 1.2 + Math.random() ** 3.6 * 11, end = between(deep * 0.3, deep);
    return { r, end, x: between(0, W), y: first ? between(-r * 2, end) : -r * 2, v: 9 + r * 2.6, turn: between(0, 1.57), spin: between(-0.35, 0.35), sway: between(0, 6.28) };
  };
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(devicePixelRatio || 1, 3);
    if (!w || (w === W && h === H)) return;
    W = w; H = h; canvas.width = w * k; canvas.height = h * k; c.setTransform(k, 0, 0, k, 0, 0);
    deep = Math.max(60, words.offsetTop - 8);
    grains = Array.from({ length: Math.round(Math.min(260, (W * deep) / 860)) }, () => grain(true)).sort((a, b) => a.r - b.r);
    draw(0);
  };
  const draw = (dt) => {
    c.clearRect(0, 0, W, H); c.fillStyle = '#f4ece0'; c.strokeStyle = '#241f1b'; c.lineWidth = 3;
    grains.forEach((g, i) => {
      g.y += g.v * dt; g.turn += g.spin * dt; g.sway += dt * 0.6;
      if (g.y >= g.end) g = grains[i] = grain(false);
      const s = g.r * 1.44 * Math.min(1, (g.end - g.y) / 56);
      c.save(); c.translate(g.x + Math.sin(g.sway) * 3, g.y); c.rotate(g.turn); if (s > 5) c.strokeRect(-s / 2, -s / 2, s, s); c.fillRect(-s / 2, -s / 2, s, s); c.restore();
    });
  };
  const go = (now) => { draw(Math.min(0.05, (now - then) / 1000)); then = now; frame = requestAnimationFrame(go); };
  const run = () => { cancelAnimationFrame(frame); if (seen && !document.hidden && !still.matches) { then = performance.now(); frame = requestAnimationFrame(go); } };
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(canvas);
  document.addEventListener('visibilitychange', run); still.addEventListener('change', run);
  size(); run();
}
salt(document.querySelector('.salt canvas'), document.querySelector('.salt .on'));
`.trim();

export const icon = (d: string, size: number) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const LOCK = icon(
  '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  16,
);
const OPEN_LOCK = icon(
  '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.8-1.3"/>',
  16,
);
/** What a recipe is, not what you may do: as in the app. Said aloud by the picture's own name. */
const tag = (paid: boolean) =>
  `<span class="tag${paid ? '' : ' free'}" aria-hidden="true">${paid ? `${LOCK}Paid` : `${OPEN_LOCK}Free`}</span>`;
const CLOSE_SMALL = icon('<path d="M18 6 6 18M6 6l12 12"/>', 18);
const CLOSE = icon('<path d="M18 6 6 18M6 6l12 12"/>', 22);
/** Until there's an App Store page. Then it's a button that says "Cook along in Salt". */
const APP = '<p class="app">Coming to iPhone soon</p>';
const COOK_ALONG = '<button class="app open">Cook along in Salt</button>';

/**
 * Safari shows Apple's own banner, from the page's head. Every other browser on an iPhone shows none, so there it's ours,
 * until closed, for as long as the tab lives. "Open app" copies the creator's link (the app can read it at its first
 * start), tries the app by its own address (a link to this same site would not leave the browser), and then goes to the
 * App Store. A page can't see whether the app is there. In Safari, and anywhere that isn't an iPhone, it goes straight to
 * the store: Safari complains about an address no app takes. Instagram has been known not to open the store at all, so
 * if the page is still here, it says how to get out.
 */
export const OPEN_APP = `
(()=>{const m=document.querySelector('main'),{app,link}=m.dataset,bar=document.querySelector('.bar');
const ua=navigator.userAgent,ios=/iPhone|iPod/.test(ua),safari=ios&&/Version\\/[\\d.]+.*Safari/.test(ua)&&!/CriOS|FxiOS|EdgiOS|GSA|Ddg|DuckDuckGo/.test(ua);
let shut=false;try{shut=!!sessionStorage.getItem('bar')}catch{}
const show=(on)=>{bar.hidden=!on;m.classList.toggle('barred',on)};
if(bar){if(ios&&!safari&&!shut)show(true);bar.querySelector('.shut').addEventListener('click',()=>{show(false);try{sessionStorage.setItem('bar','1')}catch{}})}
const store='https://apps.apple.com/app/id'+app;
document.querySelectorAll('.open').forEach(b=>b.addEventListener('click',()=>{
if(ios)try{navigator.clipboard.writeText('https://cookwithsalt.com/'+link).catch(()=>{})}catch{}
if(!ios||safari){location.assign(store);return}
const say=b.closest('.bar')?bar.querySelector('span'):b.nextElementSibling;
let left=false;const gone=()=>{if(document.hidden)left=true};document.addEventListener('visibilitychange',gone);addEventListener('pagehide',()=>{left=true},{once:true});
location.assign('salt://cookwithsalt.com/'+link);
setTimeout(()=>{if(left||document.hidden)return;location.assign(store);
setTimeout(()=>{if(!left&&!document.hidden&&say)say.textContent='Tap \u22ef, then open in your browser'},2000)},800)}))})();
`.trim();
const bar = `<div class="bar" hidden><button class="shut" aria-label="Close">${CLOSE_SMALL}</button><img src="${ICON}" alt="" width="44" height="44"><div><b>Salt</b><span aria-live="polite">See this page in the app</span></div><button class="open">Open app</button></div>`;

export const wrap = (title: string, head: string, body: string, style = OWN) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${escape(title)}</title><meta name="robots" content="noindex,nofollow">${head}<style>${STYLE}${style}</style></head><body>${body}</body></html>`;

const sha256 = async (text: string) => {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(hash)));
};

/** `asks`: the one address of ours the page may ask something of. */
export const html = async (
  status: number,
  body: string,
  script = '',
  asks = '',
): Promise<Answer> => ({
  status,
  headers: {
    'content-type': 'text/html; charset=utf-8',
    // Short, so somebody suspended or a recipe taken down is gone in a minute.
    'cache-control': 'public, max-age=60',
    // Not in search until launch (owner, 2026-12-26). robots.txt stays open: links shared in a
    // message need their preview, and a search engine has to read the page to be told no.
    'x-robots-tag': 'noindex, nofollow',
    'content-security-policy': [
      "default-src 'none'",
      script ? `script-src 'sha256-${await sha256(script)}' ${HLS}` : "script-src 'none'",
      "style-src 'unsafe-inline'",
      "font-src 'self'",
      "img-src 'self' https://image.mux.com https://*.supabase.co",
      `media-src blob: https://*.mux.com ${FILES}`,
      `connect-src https://*.mux.com${asks && ` ${asks}`}`,
      'worker-src blob:',
      "base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    ].join('; '),
    'referrer-policy': 'no-referrer',
    'x-content-type-options': 'nosniff',
    'strict-transport-security': 'max-age=31536000',
  },
  body,
});

/** For one person, now: no browser, and not our Worker, keeps it. */
export const onlyNow = (a: Answer): Answer => ({
  ...a,
  headers: { ...a.headers, 'cache-control': 'private, no-store' },
});

/** `told`: messages show who it is when the link is shared. Not for a look at your own. */
const renews = 'Renews every month. Cancel anytime.';
/** "Subscribe", and what it means, as the app says it. */
function buying({ cents, trial }: { cents: number; trial: number }) {
  const now = `Subscribe for ${money(cents)} a month`;
  return {
    now,
    label: trial ? 'Start free trial' : now,
    under: trial
      ? `Free for ${trial} days, then ${money(cents)}\u00a0a\u00a0month. Cancel anytime.`
      : renews,
  };
}

/**
 * A name's longest word fits in one line: past eight letters it can be wider than a small phone at 68, and breaks in the
 * middle. A letter of these capitals takes about half its size.
 */
export function nameSize(name: string) {
  const longest = Math.max(
    ...name
      .trim()
      .split(/[\s-]+/)
      .map((word) => [...word].length),
  );
  if (longest <= 8) return '';
  const fits = `calc((min(100vw,640px) - 40px)/${(longest * 0.52).toFixed(2)})`;
  return ` style="font-size:clamp(32px,${fits},var(--h1,68px))"`;
}

/** `join`: where Subscribe asks for the checkout. */
export function creatorPage(p: Page, told = true, join = '') {
  const about = p.bio.trim();
  const picture = p.photo ?? p.recipes[0]?.poster;
  const said = about || `Recipes by ${p.name} on Salt.`;
  const meta = [
    ['description', said],
    ['og:type', 'profile'],
    ['og:site_name', 'Salt'],
    ['og:title', p.name],
    ['og:description', said],
    ['og:url', `${SITE}/${p.link}`],
    ...(picture ? [['og:image', picture.split('#')[0]]] : []),
    ['twitter:card', p.photo ? 'summary' : 'summary_large_image'],
  ];
  const head = (told ? meta : [])
    .map(
      ([k, v]) =>
        `<meta ${k.startsWith('og:') ? 'property' : 'name'}="${k}" content="${escape(v)}">`,
    )
    .join('')
    .concat(
      p.app
        ? `<meta name="apple-itunes-app" content="app-id=${p.app}, app-argument=${SITE}/${p.link}">`
        : '',
    );
  const tile = (r: Shown) =>
    `data-id="${escape(r.id)}" data-stream="${escape(r.stream)}" data-title="${escape(r.title)}"${r.paid ? ' data-paid="1"' : ''}${r.credit ? ` data-credit="${escape(r.credit)}"` : ''} aria-label="${escape(r.title)}, ${r.paid ? 'paid' : 'free'}"`;
  const cards = p.recipes
    .map(
      (r, i) =>
        `<button class="card" ${tile(r)}><img src="${escape(r.poster)}" alt=""${i ? ' loading="lazy"' : ' fetchpriority="high"'}>${tag(r.paid)}<span class="on"><b>${escape(r.title)}</b></span></button>`,
    )
    .join('');
  const deck = cards
    ? `<div class="deck" role="group" aria-label="Recipes">${cards}</div>`
    : '<div class="deck"><div class="card salt"><canvas aria-hidden="true"></canvas><p class="on"><b>The first recipes are on their way</b></p></div></div>';
  const paid = p.recipes.some((r) => r.paid);
  const open = p.recipes.filter((r) => !r.paid).length;
  const count = !paid ? '' : open ? `<span>${open} of ${p.recipes.length} are free</span>` : '';
  const sells = p.offer && paid ? { ...buying(p.offer), who: p.offer.who } : null;
  const go = sells
    ? `<button class="go">${sells.label}</button><p class="two" aria-live="polite">${sells.under}</p>`
    : '';
  const data = sells
    ? ` data-join="${escape(join)}" data-who="${escape(JSON.stringify(sells.who))}" data-now="${escape(sells.now)}" data-renews="${renews}"`
    : '';
  // All of them at a glance, once swiping through them takes a while.
  const list =
    p.recipes.length < 4
      ? ''
      : `<div class="has">Recipes${count}</div><ul class="grid">${p.recipes
          .map(
            (r) =>
              `<li><button ${tile(r)}><img src="${escape(r.poster)}" alt="" loading="lazy">${tag(r.paid)}</button></li>`,
          )
          .join('')}</ul>`;
  const app = p.app ? `${COOK_ALONG}<p class="two said" aria-live="polite"></p>` : APP;
  const video = `<dialog aria-label="Recipe video"><button class="x" aria-label="Close">${CLOSE}</button><video controls playsinline></video><div class="about"><h2 tabindex="-1" autofocus></h2><p></p>${go ? `<div class="buy">${go}</div>` : ''}<div class="free">${app}</div><small></small></div></dialog>`;
  const script = [cards ? SCRIPT : SALT, ...(p.app ? [OPEN_APP] : [])].join('\n');
  const offered = p.app ? ` data-app="${p.app}" data-link="${escape(p.link)}"` : '';
  return html(
    200,
    wrap(
      `${p.name} on Salt`,
      head,
      `<main class="creator"${data}${offered}>${p.app ? bar : ''}<div class="first"><div class="name"><h1${nameSize(p.name)}>${escape(p.name)}</h1>${about ? `<p class="bio">${escape(about)}</p>` : ''}</div>${deck}<div class="buying">${go || (p.app ? app : `${APP}<p class="two"></p>`)}</div></div>${list}</main>${cards ? video : ''}<script>${script}</script>`,
    ),
    script,
    sells ? join : '',
  );
}

/** After paying (or trying to): what became of it. Asked at Stripe, so it's right at once. For one person: `onlyNow`. */
export function joinedPage(j: Joined, app?: string) {
  const { title, text, again } = joinedWords(j);
  const words = escape(text).replace('{email}', `<b>${escape(halfHidden(j.email))}</b>`);
  const next = again
    ? `<a class="go" href="/${escape(again)}">Subscribe for ${money(j.cents)} a month</a>`
    : j.verdict === 'in'
      ? `${app ? `${COOK_ALONG}<p class="two said" aria-live="polite"></p>` : APP}<p class="two">Cancel anytime in Salt or at <a href="/subscriptions">cookwithsalt.com/subscriptions</a></p>`
      : '';
  const offer = !!app && j.verdict === 'in';
  const offered = offer ? ` data-app="${app}" data-link="${escape(j.link)}"` : '';
  return html(
    200,
    wrap(
      title,
      '',
      `<main class="in"${offered}><h1>${escape(title)}</h1><p class="bio">${words}</p>${next}</main>${offer ? `<script>${OPEN_APP}</script>` : ''}`,
    ),
    offer ? OPEN_APP : '',
  );
}

export const notHere = () =>
  html(
    404,
    wrap(
      'This page isn’t here',
      '',
      '<main class="gone"><h2>This page isn’t here</h2><p class="bio">Check the link, or ask the person who sent it.</p></main>',
    ),
  );

/** The link in a path, or null when it can't be one. */
export const linkIn = (path: string) =>
  /^\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/i.exec(path.length > 40 ? '' : path)?.[1].toLowerCase() ??
  null;

/** Which of our links open the app: a creator's, and not the pages only the web has. */
export const appLinks = (team: string) => ({
  applinks: {
    details: [
      {
        appIDs: [`${team}.com.cookwithsalt.app`],
        components: [
          ...['/', '/privacy', '/terms', '/help', '/subscriptions', '/_/*', '/*/*'].map((path) => ({
            ...{ '/': path, exclude: true },
          })),
          { '/': '/?*' },
        ],
      },
    ],
  },
});

/** Asks for the email, always with the same answer. */
const ASK = `
const m=document.querySelector('main'),f=document.querySelector('form'),b=f.querySelector('button'),t=document.querySelector('.two');let busy=false;
f.addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;b.setAttribute('aria-busy','true');t.textContent='\\u00a0';
let why='You’re offline. Try again when you’re back.';
try{const r=await fetch(m.dataset.asks,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:f.email.value})});
const j=await r.json().catch(()=>({}));if(j.ok){f.hidden=true;t.hidden=true;document.querySelector('.bio').textContent='If that address has subscriptions, a link is on its way. It works for an hour.';document.querySelector('.bio').focus();return}why=j.error||'That didn’t work. Try again.'}catch{}
busy=false;b.removeAttribute('aria-busy');t.textContent=why});
`.trim();
export const subscriptionsPage = (asks: string) =>
  html(
    200,
    wrap(
      'Your subscriptions on Salt',
      '',
      `<main class="in" data-asks="${escape(asks)}"><h1 class="long">Your subscriptions</h1><p class="bio" tabindex="-1" aria-live="polite">Cancel or change your card. We’ll email you a link.</p><form class="ask" novalidate><input name="email" type="email" autocomplete="email" inputmode="email" placeholder="Your email" aria-label="Your email" required><button class="go">Send the link</button></form><p class="two" aria-live="polite">&nbsp;</p></main><script>${ASK}</script>`,
    ),
    ASK,
    asks,
  );

/** The emailed link. Opening it does nothing yet: mail programs look at links by themselves, and it works once. */
const OPEN = `
const m=document.querySelector('main'),b=document.querySelector('.go'),p=document.querySelector('.bio'),t=document.querySelector('.two');let busy=false;
b.addEventListener('click',async()=>{if(busy)return;busy=true;b.setAttribute('aria-busy','true');b.textContent='One moment';
let why='You’re offline. Try again when you’re back.';
try{const r=await fetch(m.dataset.asks,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:location.pathname.split('/').pop()})});
const j=await r.json().catch(()=>({}));
if(j.pages&&j.pages.length===1){location.replace(j.pages[0].url);return}
if(j.pages&&j.pages.length){b.remove();p.textContent='You pay with more than one card. Each has its own page.';const d=document.createElement('div');d.className='pages';j.pages.forEach(x=>{const a=document.createElement('a');a.className='go';a.href=x.url;a.textContent=x.creators.join(', ');d.append(a)});p.after(d);return}
if(r.status===410||j.pages){b.remove();p.textContent=j.pages?'You have no subscriptions now.':'This link is over. Ask for a new one.';t.innerHTML='<a href="/subscriptions">cookwithsalt.com/subscriptions</a>';return}
why=j.error||'That didn’t work. Try again.'}catch{}
busy=false;b.removeAttribute('aria-busy');b.textContent='Open my subscriptions';t.textContent=why});
`.trim();
export const managePage = (asks: string) =>
  html(
    200,
    wrap(
      'Your subscriptions on Salt',
      '',
      `<main class="in" data-asks="${escape(asks)}"><h1 class="long">Your subscriptions</h1><p class="bio" aria-live="polite">Cancel or change your card on the next page.</p><button class="go">Open my subscriptions</button><p class="two" aria-live="polite">&nbsp;</p></main><script>${OPEN}</script>`,
    ),
    OPEN,
    asks,
  );
