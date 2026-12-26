// The front page, cookwithsalt.com itself, for creators (prototypes/website/cook.html): cook mode that
// works, what salt makes of a video, and the recipe that counts. Pure; tests in src/data/page.test.ts.
import { CARD_PATH } from './card.ts';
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
.front{-webkit-tap-highlight-color:transparent}
.cook button:focus-visible,.words:focus-visible,.go:focus-visible,.step button:focus-visible,.foot a:focus-visible{outline:3px solid var(--text);outline-offset:3px}
.go,.step button,.turn button,.card button{touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.go,.step button,.turn button,.sound{transition:transform .12s}
/* Held: smaller, with the app's scrim over the fill. */
.go:active,.step button:not(:disabled):active,.turn button:not([aria-disabled=true]):active,.sound:active{transform:scale(.97);box-shadow:inset 0 0 0 99px rgba(20,14,10,.1)}
@media(hover:hover){.go:hover,.turn button:last-child:hover{background:var(--action-line)}.step button:not(:disabled):hover,.turn button:first-child:not([aria-disabled=true]):hover{background:var(--line)}.foot a:hover{text-decoration:underline}}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.sum{padding:56px 20px 0}
.digits{white-space:nowrap}
/* The serif's 1 is half as wide as its 0: each gets the same room, so nothing moves as they change. */
.digits i{display:inline-block;width:.42em;font-style:normal;text-align:center}
.sum>p{color:var(--muted);margin:6px 0 14px;text-wrap:balance}
.row{display:flex;justify-content:space-between;align-items:center;height:60px;margin:0 -20px;padding:0 20px;border-bottom:1px solid var(--rule)}
.step{display:flex;align-items:center}
.step output{min-width:60px;text-align:center;font-weight:500;font-variant-numeric:tabular-nums}
.step button{all:unset;box-sizing:border-box;cursor:pointer;position:relative;width:36px;height:36px;border-radius:99px;background:var(--fill);border:1px solid var(--line);display:grid;place-items:center}
.step button:after{content:"";position:absolute;inset:-12px -5px}
.step button:disabled{color:var(--subtle);cursor:default}
.sum dl{padding:13px 0}
.sum dl div{display:flex;justify-content:space-between;padding:7px 0}
.sum dd{font-weight:600;font-size:14px;letter-spacing:-.28px;font-variant-numeric:tabular-nums;color:var(--muted)}
.sum div:first-child dd{color:var(--text)}
.cook{--bg:#1a1613;--fill:#332c26;--line:#3c352e;--text:#f4ece0;--muted:#cfc6bb;--subtle:#a39a90;--rule:#4a4641;--action:#e9dfd1;--action-line:#ddd2c4;--on-action:#2a211b;background:var(--bg);color:var(--text);padding:56px 20px;margin-top:56px;box-shadow:0 0 0 100vmax var(--bg);clip-path:inset(0 -100vmax)}
.say p{color:var(--muted);margin:14px 0 28px;text-wrap:pretty}
.thing{-webkit-user-select:none;user-select:none}
.card{position:relative;aspect-ratio:1;border-radius:20px;overflow:hidden;background:var(--fill);isolation:isolate}
/* The video's own captions and logo are at its top: closer in, they're out of the picture. */
.slot{position:absolute;inset:0;transform:scale(1.5);transform-origin:50% 100%}
.slot.up{z-index:1}
.slot img,.slot video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.slot video{opacity:0}
.slot.on video{opacity:1}
.card:after{content:"";position:absolute;inset:auto 0 0;height:110px;z-index:2;background:linear-gradient(rgba(20,14,10,0),rgba(20,14,10,.7) 80%);pointer-events:none}
.card button{all:unset;box-sizing:border-box;cursor:pointer;display:grid;place-items:center}
.card .tap{position:absolute;inset:0;z-index:3}
.card .tap:focus-visible{outline-offset:-6px;border-radius:20px}
.card .glass{height:30px;border-radius:99px;background:rgba(31,26,23,.66);border:1px solid rgba(255,255,255,.16);color:#f4ece0}
.badge{width:56px;height:56px;border-radius:99px;display:grid;place-items:center;background:rgba(20,14,10,.4);color:#f4ece0;opacity:0;transform:scale(1.15);filter:blur(10px);transition:opacity .3s,transform .3s,filter .3s}
.card.still .badge{opacity:1;transform:none;filter:none}
.under{position:absolute;left:12px;right:12px;bottom:8px;z-index:4;pointer-events:none}
.under div{display:flex;align-items:center;justify-content:space-between;margin-bottom:5px}
.card .time{padding:0 12px;display:grid;place-items:center;font-weight:600;font-size:14px;letter-spacing:-.28px;font-variant-numeric:tabular-nums}
.under button{pointer-events:auto;width:30px;position:relative}
.under button:after{content:"";position:absolute;inset:-8px}
.sound .off,.sound[aria-pressed=true] .loud{display:none}
.sound[aria-pressed=true] .off{display:block}
.sound span{height:16px}
.bars{display:flex;gap:3px;align-items:center;height:20px}
.bars i{height:4px;border-radius:9px;background:rgba(244,236,224,.45);overflow:hidden}
.bars .past{background:rgba(244,236,224,.6)}
.bars .now{height:6px}
.bars b{display:block;height:100%;border-radius:9px;background:#f4ece0;transform:translateX(-101%)}
/* One height for every step, scrolling inside as in the app: the page under it never moves, and on a phone the
   video, the words and the buttons are on the screen together. */
.words{height:clamp(260px,calc(100svh - 100vw - 84px),340px);margin:0 -20px;padding:0 20px;overflow:hidden auto;-webkit-mask:linear-gradient(transparent,#000 20px calc(100% - 20px),transparent);mask:linear-gradient(transparent,#000 20px calc(100% - 20px),transparent)}
.words:focus-visible{outline-offset:-3px}
.words article{padding:20px 0}
.small{font-weight:600;font-size:14px;line-height:18px;letter-spacing:-.28px;color:var(--muted)}
.words h3{font-weight:500;font-size:24px;line-height:30px;letter-spacing:-1px;margin:4px 0 0;text-wrap:pretty}
.uses{margin-top:20px;padding-top:16px;border-top:1px solid var(--rule)}
.words li{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:44px;padding:8px 0}
.words li+li{min-height:45px;border-top:1px solid #26221e}
.words ul,.wrote{list-style:none;padding:0}
.words li b{font-weight:600;font-size:14px;line-height:18px;letter-spacing:-.28px;white-space:nowrap}
.turn{display:flex;gap:8px;margin-top:8px}
.turn button{all:unset;box-sizing:border-box;cursor:pointer;flex:1;height:56px;border-radius:99px;text-align:center;font-weight:500;font-size:17px;background:var(--action);border:1px solid var(--action-line);color:var(--on-action);transition:transform .12s}
.turn button:first-child{flex:none;width:86px;background:var(--fill);border-color:var(--line);color:var(--text)}
.turn button[aria-disabled=true]{color:var(--subtle);cursor:default}
.credit,.foot{font-size:13px;line-height:17px;letter-spacing:-.13px;color:var(--subtle);text-align:center}
.credit{margin-top:14px;text-wrap:balance}
.make{padding:56px 20px 0}
.make .say p{margin-bottom:24px}
.strip{position:relative;display:flex;height:88px;margin:0 -20px 10px}
.strip span{flex:1;min-width:0;overflow:hidden}
.strip img,.wrote img{display:block;width:100%;height:100%;object-fit:cover;transform:scale(1.5);transform-origin:50% 100%}
.strip i{position:absolute;top:-6px;bottom:-6px;width:6px;margin-left:-3px;border-radius:9px;background:#1a1613;border:1.5px solid #f4ece0}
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
.foot a{display:inline-block;padding:14px 0;margin:-14px 0;color:var(--subtle);text-decoration:none}
@media(max-width:339px){.sum dt{font-size:14px}}
@media(max-width:379px){.front h2{font-size:37px;line-height:36px;letter-spacing:-1px}}
@media(max-width:359px){.say p br{display:none}}
@media(prefers-reduced-motion:reduce){.front *{transition:none!important}}
@media(min-width:640px) and (max-width:1039px){.words{height:340px}.lead,.sum,.make,.facts,.last{max-width:640px;margin-left:auto;margin-right:auto}.strip{margin:0 0 10px}.say,.thing{max-width:440px;margin-left:auto;margin-right:auto}.make .say,.make .thing{max-width:none}.last .go{margin:0 auto}}
@media(min-width:1040px){
.words{height:340px}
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
const digits=(s)=>s.replace(/\\d/g,'<i>$&</i>');
const show=()=>{const {fans,price}=at,all=fans*price*100,salt=all*${STANDARD_FEE / 100},yours=fans*gets[price-1],n=fans.toLocaleString('en-US');
$('yours').textContent=money(yours);$('digits').innerHTML=digits(money(yours));$('fans').textContent=n;$('price').textContent='$'+price;$('at').textContent=n+' paying fans at $'+price;
$('all').textContent=money(all);$('fees').textContent='−'+money(all-salt-yours);$('salt').textContent='−'+money(salt);
document.querySelectorAll('[data-of]').forEach(b=>{const [least,most]=by[b.dataset.of];b.disabled=at[b.dataset.of]===(b.dataset.up?most:least)})};
document.querySelectorAll('[data-of]').forEach(b=>b.addEventListener('click',()=>{const k=b.dataset.of,[least,most]=by[k],n=step(k,b.dataset.up);at[k]=Math.min(most,Math.max(least,at[k]+(b.dataset.up?n:-n)));show()}));
`.trim();

const stepper = (of: 'fans' | 'price', label: string, value: string, fewer: string, more: string) =>
  `<div class="row"><span>${label}</span><div class="step"><button data-of="${of}" aria-label="${fewer}">${icon('<path d="M5 12h14"/>', 18)}</button><output id="${of}">${value}</output><button data-of="${of}" data-up="1" aria-label="${more}">${icon('<path d="M12 5v14M5 12h14"/>', 18)}</button></div></div>`;

/**
 * Cook mode, as in the app: the step plays over and over, and Back and Next step go through them. Three videos take
 * turns: one plays its step, one waits at the next one's first picture, so going on is a crossfade and never a wait,
 * and one waits at this step's, so it starts over without a stop (Safari takes half a second to jump back). A step's still is under its video for as long as that has nothing to show.
 */
export const COOK = `{
const c=document.querySelector('.cook');if(c){
const card=c.querySelector('.card'),tap=c.querySelector('.tap'),loud=c.querySelector('.sound'),time=c.querySelector('.time'),words=c.querySelector('.words'),said=words.firstElementChild,[back,next]=c.querySelectorAll('.turn button');
const steps=[...said.children].map(el=>({el,from:+el.dataset.from,to:+el.dataset.to})),bars=[...c.querySelectorAll('.bars i')],calm=matchMedia('(prefers-reduced-motion:reduce)');
let at=steps.findIndex(s=>!s.el.hidden),wants=!calm.matches,seen=false,silent=true,clock=0,then=0,moving;
const EASE='cubic-bezier(.455,.03,.515,.955)',stream=card.dataset.stream;
const mark=(s)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
${PLAYER}
// Safari can play it by itself, but takes a second to start a step over; with the player it's at once.
const plain=own(card.querySelector('video'))&&!(window.ManagedMediaSource||window.MediaSource);
const slots=[...card.querySelectorAll('.slot')].map(el=>({el,v:el.querySelector('video'),n:-1}));let [front,rest,again]=slots;
const pics=steps.map((s,i)=>{const p=i===at?front.el.querySelector('img'):new Image();p.alt='';return p});
const inside=(s)=>{const t=s.v.currentTime,k=steps[s.n];return t>k.from-.3&&t<k.to-.05};
// Its video shows from its first right picture on, and stays while the step starts over.
const check=(s)=>{const {v,n}=s;if(s.on||n<0||v.readyState<2||v.seeking||!inside(s))return;
const show=()=>{if(s.n===n&&!s.on&&!v.seeking&&inside(s)){s.on=true;s.again=false;s.el.classList.add('on')}};
if(v.requestVideoFrameCallback){v.requestVideoFrameCallback(show);setTimeout(show,300)}else show()};
const seek=(s)=>{if(s.v.readyState)s.v.currentTime=steps[s.n].from};
const drop=(s)=>{s.h&&s.h.destroy();s.h=s.ready=undefined;s.on=false;s.el.classList.remove('on')};
// Once more by itself; then it's the still and a play button.
const failed=(s)=>{drop(s);if(!s.again){s.again=true;s===front?run():load(s)}else if(s===front){s.again=wants=false;run()}};
const load=(s)=>s.ready??=plain?Promise.resolve(s.v.src=stream):player().then(()=>{const h=s.h=new Hls({startPosition:steps[s.n].from,maxBufferLength:15,capLevelToPlayerSize:true});h.on(Hls.Events.ERROR,(_,e)=>{if(e.fatal)failed(s)});h.loadSource(stream);h.attachMedia(s.v)}).catch(()=>failed(s));
const fresh=(s,n)=>s.n===n&&Math.abs(s.v.currentTime-steps[n].from)<.25;
const put=(s,n)=>{if(fresh(s,n))return;if(s.n===n)return seek(s);s.n=n;s.on=false;s.el.classList.remove('on');s.el.querySelector('img')?.remove();if(s!==again)s.el.prepend(pics[n]);seek(s)};
// Out of sight, at the next step. An iPhone gets nothing of a video before it has been told to play.
const prepare=(s,n)=>{if(moving||fresh(s,n))return;put(s,n);s.v.muted=true;
Promise.resolve(load(s)).then(()=>{if(plain&&!s.primed){s.primed=true;s.v.play().then(()=>{if(s!==front)s.v.pause()}).catch(()=>{s.primed=false})}})};
const run=()=>{card.classList.toggle('still',!wants);tap.setAttribute('aria-label',wants?'Pause':'Play');const s=front;
if(seen&&wants)Promise.resolve(load(s)).then(()=>{if(s===front&&seen&&wants)s.v.play().catch(e=>{if(e.name==='NotAllowedError'&&s===front){wants=false;run()}})});else s.v.pause()};
const draw=()=>{const k=steps[at],long=k.to-k.from,t=Math.min(Math.max(clock,0),long);time.textContent=mark(t)+' / '+mark(long);bars[at].firstChild.style.transform='translateX('+(100*t/long-100)+'%)'};
// The video tells its time in jumps on some phones: the bar runs by itself and is put right little by little.
const tick=(now)=>{if(!seen)return;const {v}=front,k=steps[at],gone=Math.min((now-then)/1000,.1);then=now;
if(v.readyState&&!v.seeking&&front.n===at&&!inside(front))over();
else if(front.on&&!v.seeking){const t=v.currentTime-k.from;if(!v.paused&&v.readyState>2)clock+=gone;const off=t-clock;clock=Math.abs(off)>.25?t:clock+off*.1}
draw();check(front);if(wants&&front.on&&v.readyState>3){prepare(rest,(at+1)%steps.length);if(rest.on)prepare(again,at)}requestAnimationFrame(tick)};
// With the sound on it's the same video that jumps back: a phone lets no other one make a sound without a tap.
const over=()=>{clock=0;if(!silent||moving||!again.on||!fresh(again,at))return seek(front);
const old=front;front=again;again=old;front.el.prepend(pics[at]);front.el.classList.add('up');old.el.classList.remove('up');old.v.pause();run()};
const light=()=>{bars.forEach((b,i)=>{b.className=i<at?'past':i===at?'now':'';if(i!==at)b.firstChild.style.transform=''});back.setAttribute('aria-disabled',at===0)};
// The app's Swap: the old words blur out to one side, the new ones come in from the other.
let leaving;const away=(x)=>{said.style.transform='translateX('+x+'px)';said.style.opacity=x?0:1;said.style.filter=x?'blur(8px)':'blur(0)'};
const swap=(dir)=>{clearTimeout(leaving);const put=()=>{steps.forEach((s,i)=>s.el.hidden=i!==at);words.scrollTop=0};
if(calm.matches)return put();said.style.transition='all 140ms '+EASE;away(-24*dir);
leaving=setTimeout(()=>{said.style.transition='none';put();away(24*dir);said.offsetWidth;said.style.transition='all 220ms '+EASE;away(0)},140)};
const go=(n,dir)=>{if(n===at)return;at=n;clock=0;const old=front;front=rest;rest=old;moving?.finish();put(front,n);old.v.pause();old.v.muted=true;front.v.muted=silent;
light();draw();swap(dir);run();check(front);
const {el}=front,up=()=>{if(front.el!==el)return;el.style.opacity='';el.classList.add('up');old.el.classList.remove('up');if(calm.matches)return;
const m=moving=el.animate([{opacity:0},{opacity:1}],{duration:320,easing:EASE});m.onfinish=()=>{if(moving===m)moving=undefined}};
if(front.on||pics[n].complete)up();else{pics[n].decode().catch(()=>{}).then(up)}};
const on=()=>go((at+1)%steps.length,1),off=()=>{if(at)go(at-1,-1)};
next.addEventListener('click',on);back.addEventListener('click',off);
document.addEventListener('keydown',e=>{if(!seen||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;const f={ArrowRight:on,ArrowLeft:off}[e.key];if(f){e.preventDefault();f()}});
// Without it an iPhone doesn't show that a button is held.
document.addEventListener('touchstart',()=>{},{passive:true});
tap.addEventListener('click',()=>{wants=!wants;run()});
loud.addEventListener('click',()=>{silent=!silent;front.v.muted=silent;loud.setAttribute('aria-pressed',silent);loud.setAttribute('aria-label',silent?'Turn sound on':'Turn sound off')});
slots.forEach(s=>{const {v}=s;v.addEventListener('loadedmetadata',()=>{if(s.n>=0&&!inside(s))seek(s)});['loadeddata','seeked','canplay'].forEach(e=>v.addEventListener(e,()=>check(s)));
v.addEventListener('ended',()=>{if(s===front){over();run()}});v.addEventListener('error',()=>{if(plain&&v.getAttribute('src'))failed(s)})});
front.n=at;light();draw();
new IntersectionObserver(([e],o)=>{if(!e.isIntersecting)return;o.disconnect();steps.forEach((s,i)=>{if(!pics[i].src)pics[i].src=s.el.dataset.picture;pics[i].loading='eager';pics[i].decode().catch(()=>{})});if(wants)load(front)},{rootMargin:'500px'}).observe(card);
new IntersectionObserver(([e])=>{const was=seen;seen=e.isIntersecting;if(seen&&!was)requestAnimationFrame(n=>{then=n;tick(n)});run()},{threshold:.2}).observe(card);
}}`;

const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const PARTS: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' };
/** "1½ tbsp", as the app writes it. */
const amount = (qty: number | null, unit: string) => {
  if (!qty) return '';
  const part = PARTS[String(qty % 1)];
  return `${part ? `${Math.floor(qty) || ''}${part}` : qty} ${unit}`.trim();
};
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const VOLUME =
  '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/>';
/** The step it opens on: with something to do and to see. */
const FIRST = 2;

function cookMode({ steps, stream, credit }: Shown) {
  const first = Math.min(FIRST, steps.length - 1);
  const words = steps
    .map(
      (s, i) =>
        `<article data-from="${s.start}" data-to="${s.end}" data-picture="${escape(s.picture)}"${i === first ? '' : ' hidden'}><p class="small">Step ${i + 1} of ${steps.length}</p><h3>${escape(s.text)}</h3>${
          s.ingredients.length
            ? `<div class="uses"><p class="small">Ingredients</p><ul>${s.ingredients
                .map(
                  (g) =>
                    `<li><span>${escape(capital(g.name))}</span><b>${escape(amount(g.qty, g.unit))}</b></li>`,
                )
                .join('')}</ul></div>`
            : ''
        }</article>`,
    )
    .join('');
  const { start, end, picture } = steps[first];
  const video = '<video muted playsinline preload="auto" tabindex="-1"></video>';
  return (
    `<section class="cook"><div class="say"><h2>They cook<br>along with you</h2><p>Anywhere else, a recipe is a post. <br>On salt, fans make it with you. Each step <br>plays over and over until they’re ready.</p></div><div class="thing">` +
    `<div class="card" data-stream="${escape(stream)}"><div class="slot up"><img src="${escape(picture)}" alt="" loading="lazy">${video}</div><div class="slot">${video}</div><div class="slot">${video}</div><button class="tap" aria-label="Pause"><span class="badge">${icon('<path d="M7 4.500v15l12-7.500z" fill="currentColor"/>', 28)}</span></button>` +
    `<div class="under"><div><span class="glass time">0:00 / ${time(end - start)}</span><button class="glass sound" aria-pressed="true" aria-label="Turn sound on"><span class="loud">${icon(`${VOLUME}<path d="M16 9a5 5 0 0 1 0 6M19.364 18.364a9 9 0 0 0 0-12.728"/>`, 16)}</span><span class="off">${icon(`${VOLUME}<path d="m22 9-6 6M16 9l6 6"/>`, 16)}</span></button></div>` +
    `<p class="bars" aria-hidden="true">${steps.map((s) => `<i style="flex:${s.end - s.start}"><b></b></i>`).join('')}</p></div></div>` +
    `<div class="words" tabindex="0" role="group" aria-label="The step" aria-live="polite"><div>${words}</div></div><div class="turn"><button>Back</button><button>Next step</button></div>` +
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

/** Without a recipe the page goes without what needs one. */
export function frontPage(recipe: Shown | null) {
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
    ['property', 'og:image', SITE + CARD_PATH],
    ['property', 'og:image:width', '1200'],
    ['property', 'og:image:height', '630'],
    ['property', 'og:image:alt', 'Get paid for what you cook. Fried chicken cutlets, close up.'],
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
        `<section class="sum"><h2 aria-live="polite">Makes <span class="sr" id="yours">${sum.yours}</span><span class="digits" id="digits" aria-hidden="true">${sum.yours.replace(/\d/g, '<i>$&</i>')}</span></h2><p>A month for you, after every fee.<br>Just an example. Try your&nbsp;own&nbsp;numbers.</p>${stepper('fans', 'Paying fans', String(fans), 'Fewer paying fans', 'More paying fans')}${stepper('price', 'Your price', `$${price}`, 'Lower price', 'Higher price')}<dl>${lines}</dl></section>` +
        `<ul class="facts">${facts.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ul>` +
        `<p class="last">${write}</p><footer class="foot"><a href="mailto:${SALT_EMAIL}">${SALT_EMAIL}</a></footer></main><script>${script}</script>`,
      STYLE,
    ),
    script,
  );
}
