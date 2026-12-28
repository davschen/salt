// A creator's web page, cookwithsalt.com/maria: the HTML and what goes with it. Pure, so Jest tests
// it (src/data/page.test.ts). The look is prototypes/link, 3; colours and type are the app's tokens.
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
export const HLS = 'https://cdn.jsdelivr.net/npm/hls.js@1.7.5/dist/hls.light.min.js';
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
.soon{color:var(--muted);text-align:center;padding:48px 20px 0}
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
const d=document.querySelector('dialog'),v=d.querySelector('video'),t=d.querySelector('h2'),p=d.querySelector('.about p'),c=d.querySelector('small');let h;
${PLAYER}
const wrong=()=>{if(d.open){p.hidden=false;p.textContent='This video didn’t load. Open the page again.'}};
v.addEventListener('error',()=>{if(v.getAttribute('src'))wrong()});
document.querySelectorAll('.grid button').forEach(b=>b.addEventListener('click',async()=>{
const {stream,title,paid,credit}=b.dataset;t.textContent=title;c.textContent=credit||'';p.textContent=paid?'This is the start. The whole recipe is for subscribers.':'';p.hidden=!paid;
v.poster=b.querySelector('img').src;d.showModal();
if(own(v)){v.src=stream;v.play().catch(()=>{});return}
try{await player();if(!d.open||t.textContent!==title)return;h=new Hls();h.on(Hls.Events.ERROR,(_,e)=>{if(e.fatal)wrong()});h.loadSource(stream);h.attachMedia(v);v.play().catch(()=>{})}catch{wrong()}}));
d.querySelector('.x').addEventListener('click',()=>d.close());
d.addEventListener('close',()=>{v.pause();h&&h.destroy();h=null;v.removeAttribute('src');v.load()});
`.trim();

export const icon = (d: string, size: number) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const LOCK = icon(
  '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  14,
);
const CLOSE = icon('<path d="M18 6 6 18M6 6l12 12"/>', 22);
/** Until there's an App Store page. Then it's a link that says "Cook along in Salt". */
const APP = '<p class="app">Coming to iPhone soon</p>';

export const wrap = (title: string, head: string, body: string, style = '') =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${escape(title)}</title><meta name="robots" content="noindex,nofollow">${head}<style>${STYLE}${style}</style></head><body>${body}</body></html>`;

const sha256 = async (text: string) => {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(hash)));
};

export const html = async (status: number, body: string, script = ''): Promise<Answer> => ({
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
      'img-src https://image.mux.com https://*.supabase.co https://cdn.jsdelivr.net/gh/davschen/',
      'media-src blob: https://*.mux.com https://cdn.jsdelivr.net/gh/davschen/',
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

/** For one person, now: no browser, and not our Worker, keeps it. */
export const onlyNow = (a: Answer): Answer => ({
  ...a,
  headers: { ...a.headers, 'cache-control': 'private, no-store' },
});

/** `told`: messages show who it is when the link is shared. Not for a look at your own. */
export function creatorPage(p: Page, told = true) {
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
  const list = cards
    ? `<ul class="grid">${cards}</ul>`
    : '<p class="soon">The first recipes are on their way.</p>';
  return html(
    200,
    wrap(
      `${p.name} on Salt`,
      head,
      `<main>${top}<div class="who${top ? '' : ' bare'}"><h1>${escape(p.name)}</h1><p class="bio">${escape(about)}</p>${APP}${paid ? '<p class="note">Some recipes are for subscribers.</p>' : ''}</div>${list}</main><dialog aria-label="Recipe video"><button class="x" aria-label="Close">${CLOSE}</button><video controls playsinline></video><div class="about"><h2></h2><p></p>${APP}<small></small></div></dialog><script>${SCRIPT}</script>`,
    ),
    SCRIPT,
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
          ...['/', '/privacy', '/terms', '/help', '/_/*', '/*/*'].map((path) => ({
            ...{ '/': path, exclude: true },
          })),
          { '/': '/?*' },
        ],
      },
    ],
  },
});
