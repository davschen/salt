// A creator's web page, cookwithsalt.com/maria: the HTML and what goes with it. Pure, so Jest tests
// it (src/data/page.test.ts). The look is prototypes/link, 3; colours and type are the app's tokens.
import { escape, SALT_EMAIL } from './notify.ts';
import { creatorGets, STANDARD_FEE } from './pricing.ts';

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
const HLS = 'https://cdn.jsdelivr.net/npm/hls.js@1.7.5/dist/hls.light.min.js';
const HLS_HASH = 'sha384-/BeMujhYypqhHfF/9NoUd/mu4azOqthJxhAorPzxz/v+J/NBslwnsuXAKDjKNGMv';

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
h1{font-size:68px;line-height:62px;letter-spacing:-2px;margin-left:-3px}
h2{font-size:44px;line-height:42px;letter-spacing:-1.3px;margin-left:-2px}
.top{height:250px;position:relative;overflow:hidden}
.top img{width:100%;height:100%;object-fit:cover;object-position:50% 60%;display:block}
.top:after{content:"";position:absolute;inset:0;background:linear-gradient(transparent 40%,var(--bg))}
.who{padding:0 20px;margin-top:-44px;position:relative}
.who.bare{margin:0;padding-top:64px}
.bio{text-wrap:pretty;color:var(--muted);margin:14px 0 20px;white-space:pre-line;overflow-wrap:break-word}
.app{height:56px;border-radius:99px;display:flex;align-items:center;justify-content:center;font-weight:500;font-size:17px;background:var(--fill);border:1px solid var(--line);color:var(--subtle)}
.note{font-size:13px;line-height:17px;letter-spacing:-.13px;color:var(--subtle);text-align:center;margin:12px 0 0}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;list-style:none;padding:0;margin-top:24px}
.grid button{all:unset;box-sizing:border-box;cursor:pointer;display:block;position:relative;width:100%;aspect-ratio:4/5;background:var(--fill);overflow:hidden}
.grid button:focus-visible{outline:3px solid var(--text);outline-offset:-3px}
.grid img{width:100%;height:100%;object-fit:cover;display:block}
.lock{position:absolute;right:8px;top:8px;width:26px;height:26px;border-radius:99px;background:rgba(31,26,23,.66);color:#f4ece0;display:grid;place-items:center}
dialog{border:0;padding:0;margin:0;width:100%;height:100dvh;max-width:none;max-height:none;background:#1a1613;color:#f4ece0}
dialog[open]{display:flex;flex-direction:column}
dialog video{flex:1;min-height:0;width:100%;background:#000}
.about{padding:16px 20px max(24px,env(safe-area-inset-bottom));max-width:640px;width:100%;margin:0 auto}
.about h2{font-size:32px;line-height:32px}
.about p{color:#cfc6bb;margin-top:8px}
.about .app{background:#332c26;border-color:#3c352e;color:#a39a90;margin-top:16px}
.about small{display:block;font-size:13px;line-height:17px;letter-spacing:-.13px;color:#a39a90;margin-top:12px}
.about small:empty{display:none}
.x{all:unset;cursor:pointer;position:absolute;z-index:1;left:20px;top:max(20px,env(safe-area-inset-top));width:44px;height:44px;border-radius:99px;background:rgba(31,26,23,.66);display:grid;place-items:center}
.x:focus-visible{outline:3px solid #f4ece0}
.front{max-width:none;padding-bottom:0}
.nav{display:flex;justify-content:space-between;align-items:center;padding:24px 20px 0}
.mark{font:400 32px/30px "Salt Serif",serif;letter-spacing:-2.56px}
.pill{display:inline-flex;align-items:center;height:36px;padding:0 14px;border-radius:99px;background:var(--fill);border:1px solid var(--line);font-weight:500;font-size:14px;letter-spacing:-.28px}
.lead{padding:52px 20px 0}
.lead p{color:var(--muted);margin:18px 0 24px;text-wrap:pretty}
.go{height:56px;border-radius:99px;display:flex;align-items:center;justify-content:center;font-weight:500;font-size:17px;background:var(--action);border:1px solid var(--action-line);color:var(--on-action);text-decoration:none}
.go:focus-visible,.step button:focus-visible,.foot a:focus-visible{outline:3px solid var(--text);outline-offset:3px}
.sum{padding:56px 20px 0}
.sum h2{font-variant-numeric:lining-nums}
.sum>p{color:var(--muted);margin:6px 0 14px}
.row{display:flex;justify-content:space-between;align-items:center;height:60px;margin:0 -20px;padding:0 20px;border-bottom:1px solid var(--rule)}
.step{display:flex;align-items:center}
.step output{min-width:60px;text-align:center;font-weight:500;font-variant-numeric:tabular-nums}
.step button{all:unset;box-sizing:border-box;cursor:pointer;position:relative;width:36px;height:36px;border-radius:99px;background:var(--fill);border:1px solid var(--line);display:grid;place-items:center;touch-action:manipulation;-webkit-user-select:none;user-select:none}
.step button:after{content:"";position:absolute;inset:-12px -5px}
.step button:disabled{color:var(--subtle);cursor:default}
.sum dl{padding:13px 0}
.sum dl div{display:flex;justify-content:space-between;padding:7px 0}
.sum dd{font-weight:600;font-size:14px;letter-spacing:-.28px;font-variant-numeric:tabular-nums;color:var(--muted)}
.sum div:first-child dd{color:var(--text)}
.shots{display:flex;gap:2px;height:210px;margin-top:20px}
.shots span{flex:1;min-width:0;overflow:hidden}
.shots img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 70%}
.shots span+span{display:none}
.credit{font-size:13px;line-height:17px;letter-spacing:-.13px;color:var(--subtle);padding:8px 20px 0}
.facts{list-style:none;padding:0 20px;margin-top:28px}
.facts li{padding:16px 0;border-top:1px solid var(--rule)}
.facts b{display:block;font-weight:500}
.facts span{color:var(--muted)}
.foot{padding:24px 20px max(28px,env(safe-area-inset-bottom));font-size:13px;line-height:17px;letter-spacing:-.13px;text-align:right}
.foot a{color:var(--subtle);text-decoration:none}
@media(max-width:359px){.lead p br{display:none}}
@media(min-width:640px) and (max-width:1039px){.lead,.sum,.facts,.credit{max-width:640px;margin-left:auto;margin-right:auto}.shots{height:320px}}
@media(min-width:1040px){
.front{max-width:1280px;display:grid;grid-template-columns:1fr 440px;column-gap:64px}
.front>*{grid-column:1/-1}
.nav{padding:32px 64px 0}
.front .lead{grid-column:1;padding:82px 0 0 64px}
.front .sum{grid-column:2;padding:90px 64px 0 0;width:504px;margin-left:-64px}
.lead h1{font-size:112px;line-height:102px;letter-spacing:-3.4px;margin-left:-5px}
.lead p{font-size:20px;line-height:28px;letter-spacing:-.6px;margin:28px 0 32px}
.go{width:220px}
.row{margin:0;padding:0}
.shots{height:400px;margin-top:64px}
.shots span+span{display:block}
/* The video's captions and logo are at the top: closer in, they're out of the picture. */
.shots img{transform:scale(1.36);transform-origin:50% 100%}
.credit{padding:8px 64px 0}
.facts{display:flex;gap:32px;padding:0 64px;margin-top:32px}
.facts li{flex:1}
.foot{padding:40px 64px 28px}
}
.gone{min-height:100dvh;display:flex;flex-direction:column;justify-content:center;padding:0 20px}
`.trim();

/** Opens a recipe's video; a paid one says why it stops. */
export const SCRIPT = `
const d=document.querySelector('dialog'),v=d.querySelector('video'),t=d.querySelector('h2'),p=d.querySelector('.about p'),c=d.querySelector('small');let h;
const own=()=>v.canPlayType('application/vnd.apple.mpegurl');
const player=()=>window.Hls?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src=${JSON.stringify(HLS)};s.integrity=${JSON.stringify(HLS_HASH)};s.crossOrigin='anonymous';s.onload=ok;s.onerror=no;document.head.append(s)});
const wrong=()=>{if(d.open){p.hidden=false;p.textContent='This video didn’t load. Open the page again.'}};
v.addEventListener('error',()=>{if(v.getAttribute('src'))wrong()});
document.querySelectorAll('.grid button').forEach(b=>b.addEventListener('click',async()=>{
const {stream,title,paid,credit}=b.dataset;t.textContent=title;c.textContent=credit||'';p.textContent=paid?'This is the start. The whole recipe is for subscribers.':'';p.hidden=!paid;
v.poster=b.querySelector('img').src;d.showModal();
if(own()){v.src=stream;v.play().catch(()=>{});return}
try{await player();if(!d.open||t.textContent!==title)return;h=new Hls();h.on(Hls.Events.ERROR,(_,e)=>{if(e.fatal)wrong()});h.loadSource(stream);h.attachMedia(v);v.play().catch(()=>{})}catch{wrong()}}));
d.querySelector('.x').addEventListener('click',()=>d.close());
d.addEventListener('close',()=>{v.pause();h&&h.destroy();h=null;v.removeAttribute('src');v.load()});
`.trim();

const icon = (d: string, size: number) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const LOCK = icon(
  '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  14,
);
const CLOSE = icon('<path d="M18 6 6 18M6 6l12 12"/>', 22);
/** Until there's an App Store page. Then it's a link that says "Cook along in salt". */
const APP = '<p class="app">Coming to iPhone soon</p>';

const wrap = (title: string, head: string, body: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${escape(title)}</title><meta name="robots" content="noindex,nofollow">${head}<style>${STYLE}</style></head><body>${body}</body></html>`;

const sha256 = async (text: string) => {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(hash)));
};

const html = async (status: number, body: string, script = ''): Promise<Answer> => ({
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
      'img-src https://image.mux.com https://*.supabase.co',
      'media-src blob: https://*.mux.com',
      'connect-src https://*.mux.com',
      'worker-src blob:',
      "base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    ].join('; '),
    'referrer-policy': 'no-referrer',
    'x-content-type-options': 'nosniff',
    'strict-transport-security': 'max-age=31536000',
  },
  body,
});

export function creatorPage(p: Page) {
  const about = p.bio.trim();
  const picture = p.photo ?? p.recipes[0]?.poster;
  const said = about || `Recipes by ${p.name} on salt.`;
  const meta = [
    ['description', said],
    ['og:type', 'profile'],
    ['og:site_name', 'salt'],
    ['og:title', p.name],
    ['og:description', said],
    ['og:url', `${SITE}/${p.link}`],
    ...(picture ? [['og:image', picture.split('#')[0]]] : []),
    ['twitter:card', p.photo ? 'summary' : 'summary_large_image'],
  ];
  const head = meta
    .map(
      ([k, v]) =>
        `<meta ${k.startsWith('og:') ? 'property' : 'name'}="${k}" content="${escape(v)}">`,
    )
    .join('');
  const top = p.recipes[0]
    ? `<div class="top"><img src="${escape(p.recipes[0].poster)}" alt=""></div>`
    : '';
  const cards = p.recipes
    .map(
      (r) =>
        `<li><button data-stream="${escape(r.stream)}" data-title="${escape(r.title)}"${r.paid ? ' data-paid="1"' : ''}${r.credit ? ` data-credit="${escape(r.credit)}"` : ''} aria-label="${escape(r.title)}${r.paid ? ', for subscribers' : ''}"><img src="${escape(r.poster)}" alt="" loading="lazy">${r.paid ? `<span class="lock">${LOCK}</span>` : ''}</button></li>`,
    )
    .join('');
  const paid = p.recipes.some((r) => r.paid);
  return html(
    200,
    wrap(
      `${p.name} on salt`,
      head,
      `<main>${top}<div class="who${top ? '' : ' bare'}"><h1>${escape(p.name)}</h1><p class="bio">${escape(about)}</p>${APP}${paid ? '<p class="note">Some recipes are for subscribers.</p>' : ''}</div><ul class="grid">${cards}</ul></main><dialog aria-label="Recipe video"><button class="x" aria-label="Close">${CLOSE}</button><video controls playsinline></video><div class="about"><h2></h2><p></p>${APP}<small></small></div></dialog><script>${SCRIPT}</script>`,
    ),
    SCRIPT,
  );
}

/** What reaches a creator of one payment, in cents, for each price from $1 to $100: the app's own sums. */
const GETS = Array.from({ length: 100 }, (_, i) => creatorGets(STANDARD_FEE, (i + 1) * 100));
export const START = { fans: 250, price: 7 };

const money = (cents: number) =>
  `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** A month of a number of fans at a price in dollars, as the front page writes it. */
export function month(fans: number, price: number) {
  const all = fans * price * 100;
  const salt = (all * STANDARD_FEE) / 100;
  const yours = fans * GETS[price - 1];
  return {
    ...{ yours: money(yours), all: money(all) },
    ...{ fees: `−${money(all - salt - yours)}`, salt: `−${money(salt)}` },
  };
}

/** The recipe that counts: − and + change the fans or the price, and the rest follows. */
export const COUNT = `
const gets=${JSON.stringify(GETS)},at=${JSON.stringify(START)},by={fans:[10,10000],price:[1,100]};
const step=(k,up)=>{const n=at[k];return k==='price'?1:n<100||(!up&&n===100)?10:n<1000||(!up&&n===1000)?50:500};
const $=(n)=>document.getElementById(n),money=(c)=>'$'+(c/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const show=()=>{const {fans,price}=at,all=fans*price*100,salt=all*${STANDARD_FEE / 100},yours=fans*gets[price-1],n=fans.toLocaleString('en-US');
$('yours').textContent=money(yours);$('fans').textContent=n;$('price').textContent='$'+price;$('at').textContent=n+' paying fans at $'+price;
$('all').textContent=money(all);$('fees').textContent='−'+money(all-salt-yours);$('salt').textContent='−'+money(salt);
document.querySelectorAll('[data-of]').forEach(b=>{const [least,most]=by[b.dataset.of];b.disabled=at[b.dataset.of]===(b.dataset.up?most:least)})};
document.querySelectorAll('[data-of]').forEach(b=>b.addEventListener('click',()=>{const k=b.dataset.of,[least,most]=by[k],n=step(k,b.dataset.up);at[k]=Math.min(most,Math.max(least,at[k]+(b.dataset.up?n:-n)));show()}));
`.trim();

const stepper = (of: 'fans' | 'price', label: string, value: string, fewer: string, more: string) =>
  `<div class="row"><span>${label}</span><div class="step"><button data-of="${of}" aria-label="${fewer}">${icon('<path d="M5 12h14"/>', 18)}</button><output id="${of}">${value}</output><button data-of="${of}" data-up="1" aria-label="${more}">${icon('<path d="M12 5v14M5 12h14"/>', 18)}</button></div></div>`;

/** cookwithsalt.com itself, for creators (prototypes/website). `shots`: up to three, the phone shows the first. */
export function frontPage({ shots, credit }: { shots: string[]; credit: string | null }) {
  const { fans, price } = START;
  const sum = month(fans, price);
  const said =
    'Post a cooking video you already have. Salt turns it into steps people can follow, and your fans subscribe to you.';
  const facts = [
    ['You set the price', 'From $1 a month. Change it whenever you like.'],
    ['Your recipes stay yours', 'Post them anywhere else too.'],
    ['Your subscribers are yours', 'Take the list with you if you ever leave.'],
  ];
  const head = [
    ['name', 'description', said],
    ['property', 'og:site_name', 'salt'],
    ['property', 'og:title', 'Get paid for what you cook'],
    ['property', 'og:description', said],
    ['property', 'og:url', SITE],
    ...(shots[0] ? [['property', 'og:image', shots[0]]] : []),
    ['name', 'twitter:card', 'summary_large_image'],
  ]
    .map(([kind, k, v]) => `<meta ${kind}="${k}" content="${escape(v)}">`)
    .join('');
  const lines = [
    ['at', `${fans} paying fans at $${price}`, 'all', sum.all],
    ['', 'Card and billing fees', 'fees', sum.fees],
    ['', 'A pinch for salt, 10%', 'salt', sum.salt],
  ]
    .map(
      ([name, label, id, value]) =>
        `<div><dt${name && ` id="${name}"`}>${label}</dt><dd id="${id}">${value}</dd></div>`,
    )
    .join('');
  return html(
    200,
    wrap(
      'salt: get paid for what you cook',
      head,
      `<main class="front"><header class="nav"><span class="mark">salt</span><span class="pill">Coming to iPhone soon</span></header>` +
        `<section class="lead"><h1>Get paid<br>for what<br>you cook</h1><p>Post a cooking video you already have. <br>Salt turns it into steps people can follow, <br>and your fans subscribe to you.</p><a class="go" href="mailto:${SALT_EMAIL}">Write to us</a></section>` +
        `<section class="sum"><h2 aria-live="polite">Makes <span id="yours">${sum.yours}</span></h2><p>A month for you, after every fee.<br>Just an example. Try your own numbers.</p>${stepper('fans', 'Paying fans', String(fans), 'Fewer paying fans', 'More paying fans')}${stepper('price', 'Your price', `$${price}`, 'Lower price', 'Higher price')}<dl>${lines}</dl></section>` +
        (shots.length
          ? `<div class="shots">${shots.map((s) => `<span><img src="${escape(s)}" alt=""></span>`).join('')}</div>${credit ? `<p class="credit">${escape(credit)}</p>` : ''}`
          : '') +
        `<ul class="facts">${facts.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ul>` +
        `<footer class="foot"><a href="mailto:${SALT_EMAIL}">${SALT_EMAIL}</a></footer></main><script>${COUNT}</script>`,
    ),
    COUNT,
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
