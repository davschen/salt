// The front page, cookwithsalt.com itself, for creators (prototypes/website/cook.html): cook mode that
// works, what salt makes of a video, and the recipe that counts. Pure; tests in src/data/page.test.ts.
import { escape, SALT_EMAIL } from './notify.ts';
import { html, icon, PLAYER, SITE, wrap } from './page.ts';
import { creatorGets, STANDARD_FEE } from './pricing.ts';

/** The one recipe shown whole: everything in here is sent to anybody who opens the page. */
export type Shown = {
  credit: string | null;
  stream: string;
  /** Pictures from start to end, side by side. */
  strip: string[];
  duration: number;
  steps: {
    text: string;
    start: number;
    end: number;
    picture: string;
    ingredients: { name: string; qty: number | null; unit: string }[];
  }[];
};

const STYLE = `
.front{max-width:none;padding-bottom:0}
.nav{display:flex;justify-content:space-between;align-items:center;padding:24px 20px 0}
.mark{font:400 32px/30px "Salt Serif",serif;letter-spacing:-2.56px}
.pill{display:inline-flex;align-items:center;height:36px;padding:0 14px;border-radius:99px;background:var(--fill);border:1px solid var(--line);font-weight:500;font-size:14px;letter-spacing:-.28px}
.lead{padding:52px 20px 0}
.lead p{color:var(--muted);margin:18px 0 24px;text-wrap:pretty}
.go{height:56px;border-radius:99px;display:flex;align-items:center;justify-content:center;font-weight:500;font-size:17px;background:var(--action);border:1px solid var(--action-line);color:var(--on-action);text-decoration:none}
.cook button:focus-visible,.words:focus-visible,.go:focus-visible,.step button:focus-visible,.foot a:focus-visible{outline:3px solid var(--text);outline-offset:3px}
.sum{padding:56px 20px 0}
.sum h2{font-variant-numeric:lining-nums}
.sum>p{color:var(--muted);margin:6px 0 14px;text-wrap:balance}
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
.cook{--bg:#1a1613;--fill:#332c26;--line:#3c352e;--text:#f4ece0;--muted:#cfc6bb;--subtle:#a39a90;--rule:#4a4641;--action:#e9dfd1;--action-line:#ddd2c4;--on-action:#2a211b;background:var(--bg);color:var(--text);padding:56px 20px;margin-top:56px;box-shadow:0 0 0 100vmax var(--bg);clip-path:inset(0 -100vmax)}
.say p{color:var(--muted);margin:14px 0 28px;text-wrap:pretty}
.card{position:relative;aspect-ratio:1;border-radius:28px;overflow:hidden;background:var(--fill);isolation:isolate}
/* The video's own captions and logo are at its top: closer in, they're out of the picture. */
.card img,.card video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scale(1.36);transform-origin:50% 100%}
.card video{opacity:0}
.card.on video{opacity:1}
.card:after{content:"";position:absolute;inset:0;background:linear-gradient(rgba(20,14,10,0) 65%,rgba(20,14,10,.6));pointer-events:none}
.card button{all:unset;box-sizing:border-box;cursor:pointer;display:grid;place-items:center}
.card .tap{position:absolute;inset:0;z-index:1}
.card .tap:focus-visible{outline-offset:-6px;border-radius:28px}
.card .glass{height:36px;border-radius:99px;background:rgba(31,26,23,.66);border:1px solid rgba(255,255,255,.12);color:#f4ece0}
.card .badge{width:64px;height:64px;border-radius:99px;display:grid;place-items:center;visibility:hidden}
.card.still .badge{visibility:visible}
.under{position:absolute;left:12px;right:12px;bottom:14px;z-index:2;pointer-events:none}
.under div{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
.card .time{height:28px;padding:0 12px;display:grid;place-items:center;font-weight:600;font-size:14px;letter-spacing:-.28px;font-variant-numeric:tabular-nums}
.under button{pointer-events:auto;width:36px;position:relative}
.under button:after{content:"";position:absolute;inset:-5px}
.sound .off,.sound[aria-pressed=true] .loud{display:none}
.sound[aria-pressed=true] .off{display:block}
.bars{display:flex;gap:4px;align-items:center}
.bars i{height:5px;border-radius:9px;background:rgba(244,236,224,.35);overflow:hidden}
.bars b{display:block;height:100%;width:0;background:#f4ece0}
.words{height:276px;margin-top:22px;overflow-y:auto;overscroll-behavior:auto;-webkit-mask:linear-gradient(#000 calc(100% - 32px),transparent);mask:linear-gradient(#000 calc(100% - 32px),transparent)}
.words article{padding-bottom:32px}
.small{font-weight:600;font-size:14px;line-height:18px;letter-spacing:-.28px;color:var(--muted)}
.words h3{font-weight:500;font-size:24px;line-height:30px;letter-spacing:-.9px;margin:4px 0 10px;text-wrap:pretty}
.words li{display:flex;justify-content:space-between;gap:12px;padding:11px 0}
.words li+li{border-top:1px solid #2e2924}
.words ul,.wrote{list-style:none;padding:0}
.words li b{font-weight:600;font-size:14px;letter-spacing:-.28px;white-space:nowrap}
.turn{display:flex;gap:8px;margin-top:16px}
.turn button{all:unset;box-sizing:border-box;cursor:pointer;flex:1;height:56px;border-radius:99px;text-align:center;font-weight:500;font-size:17px;background:var(--action);border:1px solid var(--action-line);color:var(--on-action);touch-action:manipulation;-webkit-user-select:none;user-select:none}
.turn button:first-child{flex:none;width:86px;background:var(--fill);border-color:var(--line);color:var(--text)}
.turn button:disabled{color:var(--subtle);cursor:default}
.credit,.foot{font-size:13px;line-height:17px;letter-spacing:-.13px;color:var(--subtle);text-align:center}
.credit{margin-top:14px;text-wrap:balance}
.make{padding:56px 20px 0}
.make .say p{margin-bottom:24px}
.strip{position:relative;display:flex;height:88px;margin:0 -20px 10px}
.strip span{flex:1;min-width:0;overflow:hidden}
.strip img,.wrote img{display:block;width:100%;height:100%;object-fit:cover;transform:scale(1.36);transform-origin:50% 100%}
.strip i{position:absolute;top:-6px;bottom:-6px;width:4px;margin-left:-2px;border-radius:9px;background:var(--bg);box-shadow:inset 0 0 0 1px var(--action)}
.wrote li{display:flex;gap:14px;align-items:center;padding:10px 0}
.wrote span{width:52px;height:65px;border-radius:8px;overflow:hidden;flex:none;background:var(--fill)}
.wrote div{flex:1;min-width:0}
.wrote p{text-wrap:balance}
.wrote .small{color:var(--subtle)}
.wrote time{font-size:13px;letter-spacing:-.13px;color:var(--subtle);font-variant-numeric:tabular-nums}
.facts{list-style:none;padding:0 20px;margin-top:28px}
.facts li{padding:16px 0;border-top:1px solid var(--rule)}
.facts b{display:block;font-weight:500}
.facts span{display:block;color:var(--muted);text-wrap:balance}
.last{padding:20px 20px 0}
.foot{padding:28px 20px max(28px,env(safe-area-inset-bottom))}
.foot a{color:var(--subtle);text-decoration:none}
@media(max-width:379px){.front h2{font-size:37px;line-height:36px;letter-spacing:-1px}.lead p br,.say p br{display:none}}
@media(min-width:640px) and (max-width:1039px){.lead,.sum,.make,.facts,.last{max-width:640px;margin-left:auto;margin-right:auto}.strip{margin:0 0 10px}.say,.thing{max-width:440px;margin-left:auto;margin-right:auto}.make .say,.make .thing{max-width:none}.last .go{margin:0 auto}}
@media(min-width:1040px){
.front{max-width:1280px;display:grid;grid-template-columns:1fr 440px;column-gap:64px}
.front>*{grid-column:1/-1}
.nav{padding:32px 64px 0}
.front .lead{grid-area:2/1;padding:82px 0 0 64px}
.front .sum{grid-area:2/2;padding:90px 64px 0 0;width:504px;margin-left:-64px}
.lead h1{font-size:112px;line-height:102px;letter-spacing:-3.4px;margin-left:-5px}
.lead p{font-size:20px;line-height:28px;letter-spacing:-.6px;margin:28px 0 32px}
.go{width:220px}
.row{margin:0;padding:0}
.cook,.make{display:grid;grid-template-columns:1fr 402px;column-gap:64px;padding:96px 64px;align-items:center}
.cook{grid-row:3!important;margin-top:88px}
.make{grid-row:4!important;grid-template-columns:1fr 480px}
.facts{grid-row:5!important}
.last{grid-row:6!important}
.foot{grid-row:7!important}
.say h2{font-size:72px;line-height:68px;letter-spacing:-2.2px}
.say p,.make .say p{font-size:20px;line-height:28px;letter-spacing:-.6px;margin:24px 0 0}
.strip{margin:0 0 16px}
.facts{display:flex;gap:32px;padding:0 64px;margin-top:0}
.facts li{flex:1}
.last{padding:40px 64px 0}
.last .go{margin:0 auto}
.foot{padding:40px 64px 28px}
}
`.trim();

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

/** Cook mode, as in the app: the step plays over and over, and Back and Next step go through them. */
export const COOK = `{
const c=document.querySelector('.cook');if(c){
const card=c.querySelector('.card'),v=c.querySelector('video'),pic=card.querySelector('img'),tap=c.querySelector('.tap'),loud=c.querySelector('.sound'),time=c.querySelector('.time'),words=c.querySelector('.words'),[back,next]=c.querySelectorAll('.turn button');
const steps=[...words.children],bars=[...c.querySelectorAll('.bars i')];
let at=steps.findIndex(s=>!s.hidden),wants=!matchMedia('(prefers-reduced-motion:reduce)').matches,seen=false,ready,h;
const of=(k)=>+steps[at].dataset[k],mark=(s)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const own=()=>v.canPlayType('application/vnd.apple.mpegurl');
${PLAYER}
const load=()=>ready??=(own()?Promise.resolve(v.src=v.dataset.stream):player().then(()=>{h=new Hls({startPosition:of('from'),maxBufferLength:15});h.on(Hls.Events.ERROR,(_,e)=>{if(e.fatal)failed()});h.loadSource(v.dataset.stream);h.attachMedia(v)})).catch(failed);
const failed=()=>{h&&h.destroy();h=ready=undefined;wants=false;run()};
const to=(t)=>{if(v.readyState)v.currentTime=t};
const draw=()=>{const t=Math.min(Math.max(v.readyState?v.currentTime-of('from'):0,0),of('to')-of('from')),long=of('to')-of('from');
time.textContent=mark(t)+' / '+mark(long);bars.forEach((b,i)=>b.firstChild.style.width=(i<at?100:i>at?0:100*t/long)+'%')};
const run=()=>{card.classList.toggle('still',!wants);tap.setAttribute('aria-label',wants?'Pause':'Play');
if(seen&&wants)Promise.resolve(load()).then(()=>{if(seen&&wants)v.play().catch(e=>{if(e.name==='NotAllowedError'){wants=false;run()}})});else v.pause()};
const tick=()=>{if(!seen)return;const t=v.currentTime,here=t>of('from')-.3&&t<of('to')-.04;
if(v.readyState&&!v.seeking&&!here)to(of('from'));
card.classList.toggle('on',v.readyState>1&&!v.seeking&&here);draw();requestAnimationFrame(tick)};
const go=(n)=>{at=n;steps.forEach((s,i)=>s.hidden=i!==n);bars.forEach((b,i)=>b.style.height=i===n?'7px':'');card.classList.remove('on');pic.src=steps[n].dataset.picture;words.scrollTop=0;back.disabled=n===0;to(of('from'));draw()};
back.addEventListener('click',()=>{if(at)go(at-1)});next.addEventListener('click',()=>go((at+1)%steps.length));
tap.addEventListener('click',()=>{wants=!wants;run()});
loud.addEventListener('click',()=>{v.muted=!v.muted;loud.setAttribute('aria-pressed',v.muted);loud.setAttribute('aria-label',v.muted?'Turn sound on':'Turn sound off')});
v.addEventListener('ended',()=>{to(of('from'));run()});v.addEventListener('error',()=>{if(v.getAttribute('src')&&own())failed()});
new IntersectionObserver(([e],o)=>{if(!e.isIntersecting)return;o.disconnect();steps.forEach(s=>new Image().src=s.dataset.picture);if(wants)load()},{rootMargin:'500px'}).observe(card);
new IntersectionObserver(([e])=>{const was=seen;seen=e.isIntersecting;if(seen&&!was)requestAnimationFrame(tick);run()},{threshold:.2}).observe(card);
go(at)}}`;

const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const PARTS: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' };
/** "1½ tbsp", as the app writes it. */
const amount = (qty: number | null, unit: string) => {
  if (!qty) return '';
  const part = PARTS[String(qty % 1)];
  return `${part ? `${Math.floor(qty) || ''}${part}` : qty} ${unit}`.trim();
};
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const VOLUME = '<path d="M11 5 6 9H3v6h3l5 4z"/>';
/** The step it opens on: with something to do and to see. */
const FIRST = 2;

function cookMode({ steps, stream, credit }: Shown) {
  const first = Math.min(FIRST, steps.length - 1);
  const words = steps
    .map(
      (s, i) =>
        `<article data-from="${s.start}" data-to="${s.end}" data-picture="${escape(s.picture)}"${i === first ? '' : ' hidden'}><p class="small">Step ${i + 1} of ${steps.length}</p><h3>${escape(s.text)}</h3><ul>${s.ingredients
          .map(
            (g) =>
              `<li><span>${escape(capital(g.name))}</span><b>${escape(amount(g.qty, g.unit))}</b></li>`,
          )
          .join('')}</ul></article>`,
    )
    .join('');
  const { start, end, picture } = steps[first];
  return (
    `<section class="cook"><div class="say"><h2>They cook<br>along with you</h2><p>Anywhere else, a recipe is a post. <br>On salt, fans make it with you. Each step <br>plays over and over until they’re ready.</p></div><div class="thing">` +
    `<div class="card"><img src="${escape(picture)}" alt="" loading="lazy"><video muted playsinline preload="none" data-stream="${escape(stream)}"></video><button class="tap" aria-label="Pause"><span class="glass badge">${icon('<path d="M7 4.500v15l12-7.500z"/>', 26)}</span></button>` +
    `<div class="under"><div><span class="glass time">0:00 / ${time(end - start)}</span><button class="glass sound" aria-pressed="true" aria-label="Turn sound on"><span class="loud">${icon(`${VOLUME}<path d="M15.500 8.500a5 5 0 0 1 0 7M18.500 5.500a9 9 0 0 1 0 13"/>`, 18)}</span><span class="off">${icon(`${VOLUME}<path d="m16 9.500 5 5M21 9.500l-5 5"/>`, 18)}</span></button></div>` +
    `<p class="bars" aria-hidden="true">${steps.map((s) => `<i style="flex:${s.end - s.start}"><b></b></i>`).join('')}</p></div></div>` +
    `<div class="words" tabindex="0" role="group" aria-label="The step" aria-live="polite">${words}</div><div class="turn"><button>Back</button><button>Next step</button></div>` +
    `<p class="credit">This one works. Go ahead and tap.${credit ? `<br>${escape(credit)}` : ''}</p></div></section>`
  );
}

function written({ steps, strip, duration }: Shown) {
  const cuts = steps.filter((s) => s.start > 0);
  return (
    `<section class="make"><div class="say"><h2>You film it.<br>Salt writes it down.</h2><p>Post a cooking video you already have. <br>Salt finds the steps, ingredients and timers. <br>You check them, and it’s a recipe.</p></div><div class="thing">` +
    `<div class="strip" aria-hidden="true">${strip.map((p) => `<span><img src="${escape(p)}" alt="" loading="lazy"></span>`).join('')}${cuts.map((s) => `<i style="left:${((100 * s.start) / duration).toFixed(1)}%"></i>`).join('')}</div>` +
    `<ol class="wrote">${steps
      .slice(0, 5)
      .map(
        (s, i) =>
          `<li><span><img src="${escape(s.picture)}" alt="" loading="lazy"></span><div><p class="small">Step ${i + 1}</p><p>${escape(s.text)}</p></div><time>${time(s.start)}</time></li>`,
      )
      .join('')}</ol></div></section>`
  );
}

/** `picture`: what a message shows. Without a recipe the page goes without what needs one. */
export function frontPage({ recipe, picture }: { recipe: Shown | null; picture: string | null }) {
  const { fans, price } = START;
  const sum = month(fans, price);
  const said = 'Fans subscribe to cook along with you, step by step, inside your own videos.';
  const facts = [
    ['See who cooked it', 'Fans post a photo of what they made.'],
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
    ...(picture ? [['property', 'og:image', picture]] : []),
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
  const write = `<a class="go" href="mailto:${SALT_EMAIL}">Write to us</a>`;
  const script = recipe ? `${COUNT}\n${COOK}` : COUNT;
  return html(
    200,
    wrap(
      'salt: get paid for what you cook',
      head,
      `<main class="front"><header class="nav"><span class="mark">salt</span><span class="pill">Coming to iPhone soon</span></header>` +
        `<section class="lead"><h1>Get paid<br>for what<br>you cook</h1><p>Fans subscribe to cook along with you, <br>step by step, inside your own videos.</p>${write}</section>` +
        (recipe ? cookMode(recipe) + written(recipe) : '') +
        `<section class="sum"><h2 aria-live="polite">Makes <span id="yours">${sum.yours}</span></h2><p>A month for you, after every fee.<br>Just an example. Try your&nbsp;own&nbsp;numbers.</p>${stepper('fans', 'Paying fans', String(fans), 'Fewer paying fans', 'More paying fans')}${stepper('price', 'Your price', `$${price}`, 'Lower price', 'Higher price')}<dl>${lines}</dl></section>` +
        `<ul class="facts">${facts.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ul>` +
        `<p class="last">${write}</p><footer class="foot"><a href="mailto:${SALT_EMAIL}">${SALT_EMAIL}</a></footer></main><script>${script}</script>`,
      STYLE,
    ),
    script,
  );
}
