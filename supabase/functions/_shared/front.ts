// The front page, cookwithsalt.com itself, for creators (prototypes/website/cook.html): cook mode that
// works, the recipe that counts, salt writing a video down (writes.html), and what stays yours (end.html). Pure; tests in src/data/page.test.ts.
import { CARD_PATH } from './card.ts';
import { escape, SALT_EMAIL } from './notify.ts';
import { html, icon, SITE, wrap } from './page.ts';
import { creatorGets, STANDARD_FEE } from './pricing.ts';
import { OPEN } from './text-page.ts';
import { DRAWN, VIEWBOX } from './wordmark.ts';

/** The one recipe shown whole: everything in here is sent to anybody who opens the page. */
export type Shown = {
  /** Its video has any: without, there's no button for it. */
  sound: boolean;
  credit: string | null;
  steps: {
    text: string;
    start: number;
    end: number;
    picture: string;
    /** Pictures from its start to its end, side by side. */
    strip: string[];
    /** The step by itself, and its first picture. */
    clip: string;
    still: string;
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
.cook button:focus-visible,.strip:focus-visible,.go:focus-visible,.step button:focus-visible,.foot a:focus-visible{outline:3px solid var(--text);outline-offset:3px}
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
.cook,.dark{--bg:#1a1613;--fill:#332c26;--line:#3c352e;--text:#f4ece0;--muted:#cfc6bb;--subtle:#a39a90;--rule:#4a4641;--action:#e9dfd1;--action-line:#ddd2c4;--on-action:#2a211b;background:var(--bg);color:var(--text);margin-top:56px;box-shadow:0 0 0 100vmax var(--bg);clip-path:inset(0 -100vmax)}
.cook{padding:56px 20px}
/* From edge to edge of the window, however wide the page is. */
.line{height:1px;border:0;border-image:conic-gradient(var(--rule) 0 0) fill 0/0/0 100vmax}
.line.wide{display:none}
.say p{color:var(--muted);margin:14px 0 28px;text-wrap:pretty}
.thing{-webkit-user-select:none;user-select:none}
.card{position:relative;aspect-ratio:1;border-radius:20px;overflow:hidden;background:var(--fill);isolation:isolate}
.slot,.slot img,.slot video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.slot.was{z-index:1}
.slot.up{z-index:2}
.slot video{opacity:0}
.slot video.on{opacity:1}
.card:after{content:"";position:absolute;inset:auto 0 0;height:110px;z-index:3;background:linear-gradient(rgba(20,14,10,0),rgba(20,14,10,.7) 80%);pointer-events:none}
.card button{all:unset;box-sizing:border-box;cursor:pointer;display:grid;place-items:center}
.card .tap{position:absolute;inset:0;z-index:4}
.card .tap:focus-visible{outline-offset:-6px;border-radius:20px}
.card .glass{height:30px;border-radius:99px;background:rgba(31,26,23,.66);border:1px solid rgba(255,255,255,.16);color:#f4ece0}
.badge{width:56px;height:56px;border-radius:99px;display:grid;place-items:center;background:rgba(20,14,10,.4);color:#f4ece0;opacity:0;transform:scale(1.15);filter:blur(10px);transition:opacity .3s,transform .3s,filter .3s}
.card.still .badge{opacity:1;transform:none;filter:none}
.under{position:absolute;left:12px;right:12px;bottom:8px;z-index:5;pointer-events:none}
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
/* All of them in one place: as high as the longest, so nothing under it moves. */
.words>div{display:grid}
.words article{grid-area:1/1;min-width:0;padding:20px 0}
.words article[hidden]{display:block;visibility:hidden}
.small{font-weight:600;font-size:14px;line-height:18px;letter-spacing:-.28px;color:var(--muted)}
.words h3{font-weight:500;font-size:24px;line-height:30px;letter-spacing:-1px;margin:4px 0 0;text-wrap:pretty}
.uses{margin-top:20px;padding-top:16px;border-top:1px solid var(--rule)}
.words li{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:44px;padding:8px 0}
.words li+li{min-height:45px;border-top:1px solid #26221e}
.words ul,.wrote,.yours ul{list-style:none;padding:0}
.words .more{color:var(--subtle)}
.words li b{font-weight:600;font-size:14px;line-height:18px;letter-spacing:-.28px;white-space:nowrap}
.turn{display:flex;gap:8px;margin-top:8px}
.turn button{all:unset;box-sizing:border-box;cursor:pointer;flex:1;height:56px;border-radius:99px;text-align:center;font-weight:500;font-size:17px;background:var(--action);border:1px solid var(--action-line);color:var(--on-action);transition:transform .12s}
.turn button:first-child{flex:none;width:86px;background:var(--fill);border-color:var(--line);color:var(--text)}
.turn button[aria-disabled=true]{color:var(--subtle);cursor:default}
.credit{font-size:13px;line-height:17px;letter-spacing:-.13px;color:var(--subtle);text-align:center}
.credit{margin-top:14px;text-wrap:balance}
.make{padding:56px 20px}
.make .say p{margin-bottom:0}
.strip{all:unset;box-sizing:border-box;position:relative;display:flex;width:100%;height:88px;margin:56px 0 26px;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}
.strip:not(:disabled){cursor:pointer}
/* --open: 0 is one uncut strip, 1 is every step a piece of its own with a line in the gap. */
.piece{--open:1;position:relative;min-width:16px;margin-left:calc(12px*var(--open) - .6px*(1 - var(--open)))}
.piece:first-child{margin-left:0}
.piece>span{display:flex;height:100%;overflow:hidden;border-radius:calc(8px*var(--open)) calc(8px*var(--next,1)) calc(8px*var(--next,1)) calc(8px*var(--open))}
.piece:first-child>span{border-top-left-radius:8px;border-bottom-left-radius:8px}
.piece+.piece:before{content:"";position:absolute;left:-7px;top:-6px;bottom:-6px;width:2px;border-radius:9px;background:#e9dfd1;transform:scaleY(var(--open))}
/* The video's own captions and logo are at its top: closer in, they're out of the picture. */
.piece b{flex:1;min-width:0;overflow:hidden;margin-right:-.5px}
.strip img,.wrote img{display:block;width:100%;height:100%;object-fit:cover;transform:scale(1.5);transform-origin:50% 100%}
.veil{position:absolute;inset:0;background:rgba(26,22,19,.62);transform-origin:100% 50%;opacity:0}
.head{position:absolute;left:0;top:-14px;bottom:-8px;width:3px;margin-left:-1.5px;border-radius:9px;background:#f4ece0;opacity:0}
.head i{position:absolute;left:50%;bottom:100%;transform:translateX(-50%);height:28px;padding:0 10px;border-radius:99px;background:#f4ece0;color:#1f1a17;font:600 14px/28px Inter,-apple-system,sans-serif;letter-spacing:-.28px;font-variant-numeric:tabular-nums}
.wrote li{display:flex;gap:14px;align-items:center;min-height:65px}
.wrote li+li{margin-top:18px}
.shot{width:52px;height:65px;border-radius:8px;overflow:hidden;flex:none;background:var(--fill)}
.said{flex:1;min-width:0;position:relative}
.wrote .small{color:var(--subtle)}
.with{text-wrap:pretty;font-size:13px;line-height:18px;letter-spacing:-.13px;color:var(--subtle)}
/* What isn't typed yet keeps its place. */
.said s{visibility:hidden;text-decoration:none}
.said u{position:relative;text-decoration:none}
.said u:after{content:"";position:absolute;left:1px;top:1px;width:2px;height:18px;background:#e9dfd1}
.said s:empty+*,.said u.no{display:none}
.wait{position:absolute;inset:0 0 auto;opacity:0;pointer-events:none}
.wait i{display:block;height:10px;border-radius:9px;background:var(--fill);margin:6px 0 10px}
.under-sum{margin-top:28px}
.yours{padding:56px 20px}
.yours ul{margin-top:32px;display:grid;gap:28px}
.yours li{display:grid;grid-template-columns:28px 1fr;column-gap:16px;align-items:start}
.yours svg{margin-top:-1px}
.yours b{display:block;font-weight:500}
.yours li span{display:block;color:var(--muted);margin-top:2px;text-wrap:balance}
.yours .go{margin-top:44px}
.foot{padding:28px 20px 0;display:grid;grid-template-columns:1fr 1fr;row-gap:14px;color:var(--muted)}
.foot a{color:inherit;text-decoration:none;padding:11px 0;margin:-11px 0;justify-self:start}
.foot .mail{grid-column:1/-1;color:var(--text)}
.foot .city{color:var(--subtle)}
.big{display:block;width:calc(100% - 24px);margin:44px 12px 0;padding-bottom:max(20px,env(safe-area-inset-bottom));box-sizing:content-box;fill:var(--text)}
@media(max-width:339px){.sum dt{font-size:14px}}
@media(max-width:379px){.front h2{font-size:37px;line-height:36px;letter-spacing:-1px}}
@media(max-width:359px){.say p br{display:none}.say p{text-wrap:balance}}
@media(prefers-reduced-motion:reduce){.front *{transition:none!important}}
@media(min-width:640px) and (max-width:1039px){.lead,.sum,.make,.yours,.foot{max-width:480px;margin-left:auto;margin-right:auto}.row{margin:0;padding:0}.cook .say,.cook .thing{max-width:440px;margin-left:auto;margin-right:auto}}
@media(min-width:1040px){
.front{max-width:1280px;display:grid;grid-template-columns:1fr 440px;column-gap:64px}
.front>*{grid-column:1/-1}
.nav{padding:32px 64px 0}
.front .lead{grid-area:2/1;padding:82px 0 0 64px}
.front .sum{grid-area:2/2;padding:90px 64px 0 0;width:504px;margin-left:-64px}
.lead h1{font-size:112px;line-height:102px;letter-spacing:-3.4px;margin-left:-5px}
.lead p{font-size:20px;line-height:28px;letter-spacing:-.6px;margin:28px 0 32px}
.go{width:220px}
/* It's right beside them, under the first words. */
.under-sum{display:none}
.row{margin:0;padding:0}
.cook,.make{display:grid;grid-template-columns:1fr 402px;column-gap:64px;padding:96px 64px;align-items:center}
.cook{grid-row:3!important;margin-top:88px}
.dark{grid-row:4!important;margin-top:0}
.line.wide{display:block}
.make{grid-template-columns:1fr 480px}
.say h2,.yours h2{font-size:72px;line-height:68px;letter-spacing:-2.2px}
.say p,.make .say p{font-size:20px;line-height:28px;letter-spacing:-.6px;margin:24px 0 0}
.make .strip{margin-top:44px}
.yours{padding:96px 64px}
.yours ul{margin-top:56px;grid-template-columns:repeat(4,1fr);gap:32px}
.yours li{grid-template-columns:1fr;row-gap:14px;align-content:start}
.yours .go{margin-top:56px}
.foot{padding:32px 64px 0;display:flex;gap:32px}
.foot .mail{margin-right:auto}
.big{width:calc(100% - 128px);margin:64px 64px 0;padding-bottom:40px}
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
 * Cook mode, as in the app: the step plays over and over, and Back and Next step go through them. Every step is a clip of
 * its own that loops, so no video ever has to jump (an iPhone wouldn't). The next one is made ready while this one plays;
 * a step's still, the clip's first picture, is under it until it moves.
 */
export const COOK = `{
const c=document.querySelector('.cook');if(c){
const card=c.querySelector('.card'),tap=c.querySelector('.tap'),loud=c.querySelector('.sound'),time=c.querySelector('.time'),said=c.querySelector('.words').firstElementChild,[back,next]=c.querySelectorAll('.turn button');
const steps=[...said.children].map(el=>({el,long:+el.dataset.long})),slots=[...card.querySelectorAll('.slot')].map(el=>({el,v:el.querySelector('video')})),bars=[...c.querySelectorAll('.bars i')],calm=matchMedia('(prefers-reduced-motion:reduce)');
let at=steps.findIndex(s=>!s.el.hidden),wants=!calm.matches,refused=false,seen=false,silent=true,clock=0,then=0,moving;
const EASE='cubic-bezier(.455,.03,.515,.955)';
const mark=(s)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
// An iPhone gets nothing of a video before it has been told to play.
const ready=(n)=>{const s=slots[n],{v}=s;if(s.asked)return;s.asked=true;v.preload='auto';v.play().then(()=>{if(n!==at){v.pause();v.currentTime=0}}).catch(()=>{s.asked=false})};
const run=()=>{const n=at,{v}=slots[n];card.classList.toggle('still',!wants);tap.setAttribute('aria-label',wants?'Pause':'Play');
if(!seen||!wants)return v.pause();if(v.error)v.load();slots[n].asked=true;v.preload='auto';
// Saving battery, a phone plays nothing until it's tapped: the play button, or Next step.
v.play().catch(e=>{if(n===at&&e.name!=='AbortError'){wants=false;refused=e.name==='NotAllowedError';run()}})};
const draw=()=>{const {long}=steps[at],t=Math.min(Math.max(clock,0),long);time.textContent=mark(t)+' / '+mark(long);bars[at].firstChild.style.transform='translateX('+(100*t/long-100)+'%)'};
// The video tells its time in jumps on some phones: the bar runs by itself and is put right little by little.
const tick=(now)=>{if(!seen)return;const {v}=slots[at],gone=Math.min((now-then)/1000,.1);then=now;
if(!v.paused&&v.readyState>2)clock+=gone;const off=v.currentTime-clock;clock=Math.abs(off)>.25?v.currentTime:clock+off*.1;
draw();if(wants&&!moving&&!v.paused&&v.readyState>3)ready((at+1)%steps.length);requestAnimationFrame(tick)};
const light=()=>{bars.forEach((b,i)=>{b.className=i<at?'past':i===at?'now':'';if(i!==at)b.firstChild.style.transform=''});back.setAttribute('aria-disabled',at===0)};
// The app's Swap: the old words blur out to one side, the new ones come in from the other.
let leaving;const away=(x)=>{said.style.transform='translateX('+x+'px)';said.style.opacity=x?0:1;said.style.filter=x?'blur(8px)':'blur(0)'};
const swap=(dir)=>{clearTimeout(leaving);const put=()=>{steps.forEach((s,i)=>s.el.hidden=i!==at)};
if(calm.matches)return put();said.style.transition='all 140ms '+EASE;away(-24*dir);
leaving=setTimeout(()=>{said.style.transition='none';put();away(24*dir);said.offsetWidth;said.style.transition='all 220ms '+EASE;away(0)},140)};
const go=(n,dir)=>{if(n===at)return;moving?.finish();const old=slots[at],now=slots[n];at=n;clock=0;if(refused){refused=false;wants=true}
old.v.pause();old.v.muted=true;now.v.muted=silent;if(now.v.currentTime)now.v.currentTime=0;
slots.forEach(s=>s.el.className='slot'+(s===now?' up':s===old?' was':''));light();draw();swap(dir);run();if(calm.matches)return;
const m=moving=now.el.animate([{opacity:0},{opacity:1}],{duration:320,easing:EASE});m.onfinish=()=>{if(moving===m)moving=undefined}};
const on=()=>go((at+1)%steps.length,1),off=()=>{if(at)go(at-1,-1)};
next.addEventListener('click',on);back.addEventListener('click',off);
document.addEventListener('keydown',e=>{if(!seen||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;const f={ArrowRight:on,ArrowLeft:off}[e.key];if(f){e.preventDefault();f()}});
// Without it an iPhone doesn't show that a button is held.
document.addEventListener('touchstart',()=>{},{passive:true});
tap.addEventListener('click',()=>{wants=!wants;refused=false;run()});
loud?.addEventListener('click',()=>{silent=!silent;slots[at].v.muted=silent;loud.setAttribute('aria-pressed',silent);loud.setAttribute('aria-label',silent?'Turn sound on':'Turn sound off')});
slots.forEach(({v})=>v.addEventListener('playing',()=>v.classList.add('on')));
light();draw();
new IntersectionObserver(([e],o)=>{if(!e.isIntersecting)return;o.disconnect();slots.forEach(({el})=>{const p=el.querySelector('img');p.loading='eager';p.decode().catch(()=>{})});if(wants)slots[at].v.preload='auto'},{rootMargin:'500px'}).observe(card);
new IntersectionObserver(([e])=>{const was=seen;seen=e.isIntersecting;if(seen&&!was)requestAnimationFrame(n=>{then=n;tick(n)});run()},{threshold:.2}).observe(card);
}}`;

/**
 * "Salt writes it down" as it happens (prototypes/website/writes.html). The page comes with the finished version, for
 * somebody who wants no motion and for a page without scripts; `draw(t)` shows any moment on the way there. Nothing
 * around it moves: what isn't typed yet keeps its place.
 */
export const WRITE = `{
const m=document.querySelector('.make');if(m&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
const strip=m.querySelector('.strip'),veil=m.querySelector('.veil'),head=m.querySelector('.head'),mark=head.firstElementChild,pieces=[...strip.querySelectorAll('.piece')];
const BEGIN=.7,RUN=5.2,all=pieces.reduce((n,p)=>n+ +p.dataset.long,0);let sum=0;
const parts=pieces.map(el=>{const from=sum/all;sum+=+el.dataset.long;return{el,from,to:sum/all,at:BEGIN+RUN*from}});
const cut=(x)=>Math.min(1,Math.max(0,x)),ease=(x)=>1-Math.pow(1-cut(x),4);
const rows=[...m.querySelectorAll('.wrote li')].map((li,i)=>{const q=(k)=>li.querySelector(k),p=q('.typed'),full=p.textContent,done=document.createTextNode(''),caret=document.createElement('u'),rest=document.createElement('s');p.replaceChildren(done,caret,rest);
return{img:q('.shot img'),wait:q('.wait'),text:q('.text'),small:q('.with'),full,done,caret,rest,at:parts[i].at+.12,long:Math.min(1.4,.35+full.length*.011),n:-1}});
const END=Math.max(BEGIN+RUN+.7,...rows.map(r=>r.at+.1+r.long+.5));
const draw=(t)=>{const f=cut((t-BEGIN)/RUN),open=parts.map((p,i)=>i?ease((t-p.at)/.45):1);
parts.forEach(({el},i)=>{el.style.setProperty('--open',open[i]);el.style.setProperty('--next',i+1<parts.length?open[i+1]:1)});
const on=parts.find(p=>f<p.to)||parts.at(-1),wide=strip.clientWidth,x=on.el.offsetLeft+on.el.offsetWidth*cut((f-on.from)/(on.to-on.from)),out=1-ease((t-BEGIN-RUN-.1)/.5);
veil.style.transform='scaleX('+(1-x/wide)+')';veil.style.opacity=out;head.style.transform='translateX('+x+'px)';head.style.opacity=out*cut(t/.3);
const s=Math.floor(f*all);mark.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const half=mark.offsetWidth/2;mark.style.marginLeft=Math.max(half-x,Math.min(0,wide-half-x))+'px';
rows.forEach(r=>{const e=t-r.at,on=ease(e/.4),n=Math.round(cut((e-.1)/r.long)*r.full.length);r.img.style.opacity=on;r.text.style.opacity=on;r.wait.style.opacity=1-on;
if(r.small)r.small.style.opacity=ease((e-.1-r.long)/.4);if(n===r.n)return;r.n=n;r.done.data=r.full.slice(0,n);r.rest.textContent=r.full.slice(n);r.caret.className=n&&n<r.full.length?'':'no'})};
let t=0,then,frame;const go=(now)=>{t+=Math.min((now-then)/1000,.05);then=now;draw(Math.min(t,END));frame=t<END?requestAnimationFrame(go):0};
const play=()=>{cancelAnimationFrame(frame);t=0;then=performance.now();frame=requestAnimationFrame(go)};
draw(0);strip.disabled=false;strip.addEventListener('click',play);
addEventListener('resize',()=>{if(!frame)draw(t)});
new IntersectionObserver(([e],o)=>{if(e.isIntersecting){o.disconnect();play()}},{threshold:1,rootMargin:'0px 0px -30% 0px'}).observe(strip);
}}`;

const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const PARTS: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' };
/** "1½ tbsp", as the app writes it. */
const amount = (qty: number | null, unit: string) => {
  if (!qty) return '';
  const part = PARTS[String(qty % 1)];
  return `${part ? `${Math.floor(qty) || ''}${part}` : qty} ${unit}`.trim();
};
/** The last two words stay on one line. Not `text-wrap`: half typed, it would break the lines elsewhere. */
const together = (s: string) => s.replace(/ (?=\S+$)/, '\u00a0');
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
type Step = Shown['steps'][number];
/** A long list is its first four: the page is for tasting, and has no list of its own to scroll. */
const MOST = 4;
const listed = ({ ingredients }: Step) =>
  ingredients.length > MOST + 1 ? ingredients.slice(0, MOST) : ingredients;
/** "2 eggs, 1 tbsp butter"; more than two are "1 cup starch and 2 more". */
const needs = ({ ingredients }: Step) => {
  const said = ingredients.map((g) => `${amount(g.qty, g.unit)} ${g.name}`.trim());
  return said.length > 2 ? `${said[0]} and ${said.length - 1} more` : said.join(', ');
};

const VOLUME =
  '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/>';
/** The step it opens on: with something to do and to see. */
const FIRST = 2;

const soundButton = `<button class="glass sound" aria-pressed="true" aria-label="Turn sound on"><span class="loud">${icon(`${VOLUME}<path d="M16 9a5 5 0 0 1 0 6M19.364 18.364a9 9 0 0 0 0-12.728"/>`, 16)}</span><span class="off">${icon(`${VOLUME}<path d="m22 9-6 6M16 9l6 6"/>`, 16)}</span></button>`;

function cookMode({ steps, credit, sound }: Shown) {
  const first = Math.min(FIRST, steps.length - 1);
  const words = steps
    .map(
      (s, i) =>
        `<article data-long="${(s.end - s.start).toFixed(2)}"${i === first ? '' : ' hidden'}><p class="small">Step ${i + 1} of ${steps.length}</p><h3>${escape(s.text)}</h3>${
          s.ingredients.length
            ? `<div class="uses"><p class="small">Ingredients</p><ul>${listed(s)
                .map(
                  (g) =>
                    `<li><span>${escape(capital(g.name))}</span><b>${escape(amount(g.qty, g.unit))}</b></li>`,
                )
                .join(
                  '',
                )}${s.ingredients.length > listed(s).length ? `<li class="more">and ${s.ingredients.length - MOST} more</li>` : ''}</ul></div>`
            : ''
        }</article>`,
    )
    .join('');
  const { start, end } = steps[first];
  const slots = steps
    .map(
      (s, i) =>
        `<div class="slot${i === first ? ' up' : ''}"><img src="${escape(s.still)}" alt="" loading="lazy"><video src="${escape(s.clip)}" muted loop playsinline preload="none" tabindex="-1"></video></div>`,
    )
    .join('');
  return (
    `<section class="cook"><div class="say"><h2>They cook<br>along with you</h2><p>Anywhere else, a recipe is a post. <br>On salt, fans make it with you. Each step <br>plays over and over until they’re ready.</p></div><div class="thing">` +
    `<div class="card">${slots}<button class="tap" aria-label="Pause"><span class="badge">${icon('<path d="M7 4.500v15l12-7.500z" fill="currentColor"/>', 28)}</span></button>` +
    `<div class="under"><div><span class="glass time">0:00 / ${time(end - start)}</span>${sound ? soundButton : ''}</div>` +
    `<p class="bars" aria-hidden="true">${steps.map((s) => `<i style="flex:${s.end - s.start}"><b></b></i>`).join('')}</p></div></div>` +
    `<div class="words" role="group" aria-label="The step" aria-live="polite"><div>${words}</div></div><div class="turn"><button>Back</button><button>Next step</button></div>` +
    `<p class="credit">This one works. Go ahead and tap.${credit ? `<br>${escape(credit)}` : ''}</p></div></section>`
  );
}

function written({ steps }: Shown) {
  const pieces = steps
    .map((s) => {
      const long = (s.end - s.start).toFixed(2);
      return `<span class="piece" data-long="${long}" style="flex:${long} 1 0"><span>${s.strip.map((p) => `<b><img src="${escape(p)}" alt="" loading="lazy"></b>`).join('')}</span></span>`;
    })
    .join('');
  const rows = steps
    .slice(0, 5)
    .map((s, i) => {
      const small = needs(s);
      const said = `Step ${i + 1}. ${s.text}${small ? ` ${small}` : ''}`;
      return (
        `<li><span class="shot"><img src="${escape(s.picture)}" alt="" loading="lazy"></span><p class="sr">${escape(said)}</p>` +
        `<div class="said" aria-hidden="true"><div class="text"><p class="small">Step ${i + 1}</p><p class="typed">${escape(together(s.text))}</p>${small ? `<p class="with">${escape(small)}</p>` : ''}</div>` +
        `<div class="wait"><i style="width:44px"></i><i style="width:${[80, 62, 88, 70, 76][i]}%"></i><i style="width:46%"></i></div></div></li>`
      );
    })
    .join('');
  return (
    `<section class="make"><div class="say"><h2>You film it.<br>Salt writes it down.</h2><p>Post a cooking video you already have. <br>You check what Salt wrote, and it’s a recipe.</p></div><div class="thing">` +
    `<button class="strip" disabled aria-label="Watch Salt write it down again">${pieces}<span class="veil"></span><span class="head"><i>0:00</i></span></button>` +
    `<ol class="wrote">${rows}</ol></div></section>`
  );
}

/** lucide: tag, chef-hat, users, camera. */
const YOURS = [
  [
    '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".6" fill="currentColor"/>',
    'Your price',
    'From $1 a month. Change it anytime.',
  ],
  [
    '<path d="M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z"/><path d="M6 17h12"/>',
    'Your recipes',
    'Post them anywhere else too.',
  ],
  [
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    'Your subscribers',
    'Take the list with you if you ever leave.',
  ],
  [
    '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    'Your fans’ photos',
    'See who cooked it, and how it came out.',
  ],
];

/** Instagram and TikTok, once there are any: [name, address]. */
const SOCIAL: [string, string][] = [];

/** Only what leads somewhere: Help, Terms and Privacy come with their pages. */
export function footer(open = OPEN) {
  const link = (name: string, to: string) => `<a href="${to}">${name}</a>`;
  const left = [...SOCIAL.map(([n, to]) => link(n, to)), '<span class="city">San Francisco</span>'];
  const right = ['Help', 'Terms', 'Privacy']
    .filter((n) => open.includes(n.toLowerCase()))
    .map((n) => link(n, `/${n.toLowerCase()}`));
  const rows = Array.from({ length: Math.max(left.length, right.length) }, (_, i) => {
    const pair = [left[i] ?? '', right[i] ?? ''];
    return pair[1] ? pair.map((x) => x || '<span></span>').join('') : pair[0];
  });
  return (
    `<footer><div class="foot"><a class="mail" href="mailto:${SALT_EMAIL}">${SALT_EMAIL}</a>${rows.join('')}</div>` +
    `<svg class="big" viewBox="${VIEWBOX}" role="img" aria-label="salt"><path d="${DRAWN}"/></svg></footer>`
  );
}

/** Without a recipe the page goes without what needs one. */
export function frontPage(recipe: Shown | null) {
  const { fans, price } = START;
  const sum = month(fans, price);
  const said = 'Fans subscribe to cook along with you, step by step, inside your own videos.';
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
  const script = recipe ? `${COUNT}\n${COOK}\n${WRITE}` : COUNT;
  const yours = `<section class="yours"><h2>It all<br>stays yours</h2><ul>${YOURS.map(([d, a, b]) => `<li>${icon(d, 24)}<div><b>${a}</b><span>${b}</span></div></li>`).join('')}</ul>${write}</section>`;
  const line = '<hr class="line">';
  return html(
    200,
    wrap(
      'salt: get paid for what you cook',
      head,
      `<main class="front"><header class="nav"><span class="mark">salt</span><span class="pill">Coming to iPhone soon</span></header>` +
        `<section class="lead"><h1>Get paid<br>for what<br>you cook</h1><p>Fans subscribe to cook along with you, <br>step by step, inside your own videos.</p>${write}</section>` +
        (recipe ? cookMode(recipe) : '') +
        `<section class="sum"><h2 aria-live="polite">Makes <span class="sr" id="yours">${sum.yours}</span><span class="digits" id="digits" aria-hidden="true">${sum.yours.replace(/\d/g, '<i>$&</i>')}</span></h2><p>A month for you, after every fee.<br>Just an example. Try your&nbsp;own&nbsp;numbers.</p>${stepper('fans', 'Paying fans', String(fans), 'Fewer paying fans', 'More paying fans')}${stepper('price', 'Your price', `$${price}`, 'Lower price', 'Higher price')}<dl>${lines}</dl><div class="under-sum">${write}</div></section>` +
        `<div class="dark">${recipe ? `<hr class="line wide">${written(recipe)}${line}` : ''}${yours}${line}${footer()}</div></main><script>${script}</script>`,
      STYLE,
    ),
    script,
  );
}
