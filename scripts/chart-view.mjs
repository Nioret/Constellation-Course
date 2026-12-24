/* The chart itself: one locked picture (a short looping video of the ship and sea) with the constellations drawn on top in SVG.
   It lives in a shadow root so Foundry's styles and this one never touch each other. */
import {SKY} from './chart.mjs';
import {ART, wreath} from './art.mjs';
const A=new URL('../assets/',import.meta.url).href, F=new URL('../fonts/',import.meta.url).href;
let fonts=null;
function loadFonts(){return fonts??=Promise.all([['GFS Didot CC','400','gfs-didot'],['Alegreya Sans CC','400','alegreya-sans-400'],['Alegreya Sans CC','500','alegreya-sans-500'],['Alegreya Sans CC','700','alegreya-sans-700']].map(([n,w,f])=>new FontFace(n,`url(${F}${f}.woff2)`,{weight:w}).load().then(x=>document.fonts.add(x)).catch(()=>{})))}

const CSS=`:host{color-scheme:dark;--deep:#07131a;--panel:#0a1a22fa;--line:#2b444d;--ink:#e9efe9;--soft:#a9bcbc;--s0:#8ba0a8;--s1:#e4eef0;--s2:#e58256;--s3:#f5cb62}
*{box-sizing:border-box;min-width:0}
:host{display:block;position:relative;width:100%;height:100%;container-type:size;text-align:left;user-select:none;background:var(--deep);color:var(--ink);font:17px/1.45 'Alegreya Sans CC',system-ui,sans-serif;overflow:hidden}
h1,h2,.num,.lab b{font-family:'GFS Didot CC','Didot','Bodoni MT',Georgia,serif;font-weight:400}
button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;padding:0}
button:focus-visible{outline:2px solid var(--s3);outline-offset:2px;border-radius:4px}[hidden]{display:none!important}

@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
#stage{position:absolute;inset:0;overflow:hidden;background:#0c1a24}
#pan{position:absolute;inset:0;overflow:hidden}#pan.wide{overflow-x:auto;overflow-y:hidden}#edge{position:absolute;inset:-2px;pointer-events:none}.boxed #edge{box-shadow:inset 0 0 110px 50px #0c1a24}
#pic{position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0}
#bg{position:absolute;inset:0;transition:opacity .55s;pointer-events:none}#bg.flip{transform:scaleX(-1)}#bg.out{opacity:0}
#bg>img,#bg>video,#pic>svg{position:absolute;left:0;top:0;width:1920px;display:block;pointer-events:none}
#bg>video{top:590px;height:490px}
#tw1{animation:br 5.3s ease-in-out infinite alternate}#tw2{animation:br 7.9s -3s ease-in-out infinite alternate}@keyframes br{from{opacity:.25}to{opacity:1}}
.still #tw1,.still #tw2{animation:none;opacity:.8}.still #sea{display:none}
/* the figures: solid colour with dark inner lines, as on Greek pottery */
.f{fill:currentColor}.e,.k,.h,.l{fill:none;stroke-linecap:round;stroke-linejoin:round}.e,.k,.h{stroke:#0c1c27}.e{stroke-width:4}.k{stroke-width:2.1}.h{stroke-width:1.2}.l{stroke:currentColor;stroke-width:2.2}.d{fill:#0c1c27}
.ln{fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;transition:opacity .8s}.fig,.wr{opacity:0;transition:opacity 1.1s}.st{transition:opacity .8s}
[data-l="0"]{color:var(--s0)}[data-l="1"]{color:var(--s1)}[data-l="2"]{color:var(--s2)}[data-l="3"]{color:var(--s3)}
[data-l="0"] .ln{opacity:.42}[data-l="0"] .st{opacity:.62}[data-l="1"] .ln,[data-l="2"] .ln,[data-l="3"] .ln{opacity:0}
[data-l="1"] .fig{opacity:.94;color:#cdd8d8}[data-l="2"] .fig,[data-l="3"] .fig{opacity:.94}[data-l="3"] .wr{opacity:.95}
.con.hot .st{opacity:1}.con.hot .ln{opacity:.95}[data-l="1"].con.hot .ln,[data-l="2"].con.hot .ln,[data-l="3"].con.hot .ln{opacity:0}.con.hot .fig{filter:none;opacity:1}
[data-l="1"] .st,[data-l="2"] .st,[data-l="3"] .st{opacity:.9}
#hits button{position:absolute;border-radius:50%}
.lab{position:absolute;transform:translateX(-50%);text-align:center;white-space:nowrap;line-height:1.12;color:var(--s0);text-shadow:0 0 6px #04090d,0 0 14px #04090d;pointer-events:none;font-size:var(--fs)}
.lab b{display:block}.lab span{display:block;font:500 .84em 'Alegreya Sans CC',sans-serif;color:var(--soft)}
.lab[data-l="1"]{color:var(--s1)}.lab[data-l="2"]{color:var(--s2)}.lab[data-l="3"]{color:var(--s3)}.lab.sel b{text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px}
/* setting a course: the scene goes dark, the constellation draws itself star by star, and the ship comes up beneath it */
#bg.set{transition:opacity 1.1s ease-in}#bg.rise{transition:opacity 2.6s ease-out}
.ignite .st>g{animation:pop .9s both;animation-delay:calc(var(--i)*.15s)}@keyframes pop{0%{opacity:0;filter:brightness(1)}45%{opacity:1;filter:brightness(2.2)}100%{opacity:1;filter:brightness(1)}}
.ignite .ln{stroke-dasharray:1 1;animation:trace .55s calc(.35s + var(--i)*.15s) both ease-out}@keyframes trace{from{stroke-dashoffset:1;opacity:.95}to{stroke-dashoffset:0;opacity:.95}}
.ignite:not([data-l="0"]) .ln{animation:trace .55s calc(.35s + var(--i)*.15s) both ease-out,gone .9s 2.9s forwards}@keyframes gone{from{opacity:.95}to{opacity:0}}
.ignite .fig{animation:show 1.5s 2.5s backwards}.ignite .wr{animation:show 1.2s 3.3s backwards}@keyframes show{from{opacity:0}}
.sailing.leaving .con.mine{opacity:0;transition:opacity .8s}.sailing.leaving #cap,.sailing.leaving #legend,.sailing.hush #cap,.sailing.hush #legend{opacity:0;transition:opacity .4s}
#legend{position:absolute;top:330px;width:470px;translate:0 -50%;font:400 calc(var(--fs)*1.28)/1.42 'GFS Didot CC','Didot','Bodoni MT',Georgia,serif;color:#d5dedb;text-wrap:pretty;opacity:0;pointer-events:none;text-shadow:0 0 8px #04090d,0 0 18px #04090d;transition:opacity 1.4s 1s}.sailing #legend{opacity:1}.small #legend{display:none}
/* under way: one constellation overhead, the rest gone */
.con{transition:transform 1.5s cubic-bezier(.3,.1,.2,1),opacity .8s}.sailing .con{opacity:0}.sailing .con.mine{opacity:1}.sailing .con.mine .st{opacity:1}.sailing [data-l="0"].mine .ln{opacity:.75}.sailing #hits,.sailing #labs{display:none}
#cap{position:absolute;top:604px;transform:translateX(-50%);text-align:center;white-space:nowrap;line-height:1.15;opacity:0;pointer-events:none;text-shadow:0 0 8px #04090d,0 0 18px #04090d;transition:opacity .8s .7s}.sailing #cap{opacity:1}
#cap b{display:block;font:400 calc(var(--fs)*1.6) 'GFS Didot CC','Didot','Bodoni MT',Georgia,serif}#cap span{display:block;font-size:calc(var(--fs)*.95);color:var(--soft)}
.small .lab span{display:none}
header{position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:14px 18px;pointer-events:none}
h1{font-size:clamp(20px,2.1vw,27px);line-height:1.1;margin:0;text-shadow:0 0 12px #04090d;padding-top:9px}
.bar{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px;pointer-events:auto}
.bar button,.pill{min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:22px;background:#0b1c24c4;font-size:16px}
.bar button:hover{border-color:var(--soft)}.bar button[aria-pressed=true]{border-color:var(--s3);color:var(--s3)}
@container (max-width:640px){header{flex-direction:column;padding:10px 12px}.bar{justify-content:flex-start}.bar button{padding:0 12px;font-size:15px}h1{padding-top:0}}
#key{position:absolute;left:18px;bottom:16px;display:flex;flex-wrap:wrap;gap:4px 18px;font-size:16px;text-shadow:0 0 8px #04090d,0 0 8px #04090d;pointer-events:none}
#key span{display:flex;align-items:center;gap:7px;color:var(--c)}#key svg{width:26px;height:16px;overflow:visible}#key b{font-weight:700;font-variant-numeric:tabular-nums}
#load{position:absolute;left:50%;bottom:22%;transform:translateX(-50%);color:var(--soft);font-size:16px;text-shadow:0 0 8px #04090d}
@container (max-width:640px){#key{left:12px;right:12px;bottom:10px;gap:2px 14px;font-size:15px}}
#card{max-height:calc(100% - 90px);overflow:auto;position:absolute;right:18px;bottom:16px;width:min(380px,calc(100% - 24px));background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px 18px 18px}
#k-pic{display:block;width:100%;height:210px;margin:2px 0 10px}#card .top{display:flex;gap:12px;align-items:baseline;padding-right:40px}#card .num{font-size:20px;color:var(--soft)}#card h2{font-size:26px;line-height:1.1;margin:0}
#card p{margin:8px 0 0}#card .to{color:var(--s1);font-weight:500}#card .hid{color:var(--soft)}
#x{position:absolute;right:6px;top:6px;width:44px;height:44px;font-size:24px;line-height:1;color:var(--soft)}
.seg{display:grid;grid-template-columns:repeat(4,1fr);margin-top:14px;border:1px solid var(--line);border-radius:10px;overflow:hidden}
.seg button{min-height:44px;font-size:15px;border-left:1px solid var(--line);color:var(--soft)}.seg button:first-child{border-left:0}
#k-go{width:100%;min-height:46px;margin-top:12px;border-radius:10px;background:#e9efe9;color:#0a1a22;font-weight:700}#k-go:hover{background:#fff}#k-go.off{background:none;border:1px solid var(--line);color:var(--ink)}
.seg button:hover{background:#ffffff0d}.seg button[aria-pressed=true]{background:var(--c);color:#07131a;font-weight:700}.seg button:focus-visible{outline-offset:-3px}
@container (max-height:640px){#k-pic{height:130px}}@container (max-width:640px){#k-pic{height:150px}#card{right:12px;bottom:64px;padding:12px 14px 14px}}
#list{position:absolute;right:18px;top:74px;bottom:16px;width:min(400px,calc(100% - 24px));background:var(--panel);border:1px solid var(--line);border-radius:14px;overflow:auto;padding:4px 0}
.row{display:grid;grid-template-columns:44px minmax(0,1fr) auto;align-items:center;gap:6px;padding:2px 12px 2px 6px;border-top:1px solid #1b323b}.row:first-child{border-top:0}
.row .go{display:contents;text-align:left}.row .num{text-align:center;color:var(--soft);font-size:16px}.row .nm{min-height:46px;display:flex;flex-direction:column;justify-content:center;line-height:1.2;text-align:left;color:var(--c)}
.row .nm small{font-size:14px;color:var(--soft)}.row:hover{background:#ffffff08}
.dots{display:flex}.dots button{width:32px;height:44px;display:grid;place-items:center}.dots i{width:15px;height:15px;border-radius:50%;border:1.5px solid var(--line)}
.dots button:hover i{border-color:var(--soft)}.dots button[aria-pressed=true] i{background:var(--c);border-color:var(--c);box-shadow:0 0 9px var(--c)}
.word{font-size:15px;color:var(--c)}
#toast{position:absolute;left:50%;bottom:64px;transform:translateX(-50%);display:flex;align-items:center;gap:6px;background:var(--panel);border:1px solid var(--line);border-radius:22px;padding:0 8px 0 18px;min-height:44px;max-width:calc(100% - 24px)}#toast button{min-height:44px;padding:0 10px;color:var(--s3);font-weight:700}
@container (max-width:640px){#list{right:12px;top:118px}}`;

const HTML=`<main id="stage">
<div id="pan"><div id="pic"><div id="bg"><img id="still" src="${A}still.webp" alt="A lantern-lit galleon sailing at night under a sky full of stars"><video id="sea" muted loop playsinline disablepictureinpicture></video><img src="${A}sky.webp" alt=""><img id="tw1" src="${A}stars-a.webp" alt=""><img id="tw2" src="${A}stars-b.webp" alt=""></div>
<div id="edge"></div><svg id="fig" viewBox="0 0 1920 1080" height="1080" aria-hidden="true"></svg><div id="hits"></div><div id="labs"></div><div id="cap" aria-live="polite"><b></b><span></span></div><div id="legend"></div></div></div>
<header><h1>Constellations of Thylea</h1>
<div class="bar"><button id="b-course" hidden></button><button id="b-list" aria-expanded="false">Star list</button><button id="b-show" hidden>Show players</button><button id="b-player" aria-pressed="false" hidden>Player view</button><button id="b-move" aria-pressed="true">Motion</button><button id="b-full" hidden>Full screen</button></div></header>
<div id="key"></div><div id="load" role="status" hidden>Setting sail…</div>
<section id="card" hidden aria-live="polite"><svg id="k-pic" viewBox="-150 -118 300 236" aria-hidden="true"></svg><div class="top"><span class="num" id="k-num"></span><h2 id="k-name"></h2></div><button id="x" aria-label="Close">×</button>
<p id="k-lore"></p><p id="k-to"></p><div class="seg" id="k-seg" role="group" aria-label="Chart status"></div><button id="k-go"></button></section>
<section id="list" hidden aria-label="Star list"></section>
<div id="toast" role="status" hidden><span></span><button>Undo</button></div>
</main>`;

/** Draw the chart into an element.
 *  api: {gm, islands, state, course, canSteer(), saveState(state), setCourse(n), showPlayers()}
 *  Returns {state(data), course(n), destroy()} for passing on changes from the world. */
export function mount(host,api){
loadFonts();
const root=host.attachShadow({mode:'open'});root.innerHTML='<style>'+CSS+'</style>'+HTML;
const W=()=>host.clientWidth,H=()=>host.clientHeight;
const $=i=>root.getElementById(i),LV=['Uncharted','Known','Discovered','Finished'];
const S={s:new Array(18).fill(0),isl:{}};      // what everyone sees
const isles=api.islands;
let gm=api.gm,player=false,sel=-1,undo=null,tid=0;
let course=api.course,sail=false;    // the constellation being steered by, and whether we are looking along that course
const ctl=()=>gm&&!player, col=l=>`var(--s${l})`;
const put=(e,t)=>{if(e.textContent!==t)e.textContent=t};

// ---- labels, one per figure
const link=k=>k.links.map(l=>l.slice(1).map((b,j)=>{const p=k.stars[l[j]],q=k.stars[b],d=Math.hypot(q[0]-p[0],q[1]-p[1]),g=Math.min(8,d*.2)/d;return`M${(p[0]+(q[0]-p[0])*g).toFixed(1)} ${(p[1]+(q[1]-p[1])*g).toFixed(1)}L${(q[0]-(q[0]-p[0])*g).toFixed(1)} ${(q[1]-(q[1]-p[1])*g).toFixed(1)}`})).flat();
const star=(s,big)=>{const r=s[2]*(big?.8:1),c=['#eaf4fa','#ffd77a','#ff7d58'][s[3]||0];return`<g transform="translate(${s[0]} ${s[1]})"><circle r="${r*3.6}" fill="url(#g${s[3]||0})"/><path d="M0 ${-r*3.4}L${r*.34} 0 0 ${r*3.4} ${-r*.34} 0ZM${-r*3.4} 0L0 ${r*.34} ${r*3.4} 0 0 ${-r*.34}Z" fill="${c}" opacity=".7"/><circle r="${r*.86}" fill="#fff"/></g>`};
const draw=(k,big)=>`<g class="wr"><path class="f" d="${wreath(107)}"/></g><g class="fig"><g transform="scale(${k.shrink||1})">${ART[k.art]()}</g></g>${link(k).map((d,i)=>`<path class="ln" pathLength="1" style="--i:${i}" d="${d}"/>`).join('')}<g class="st">${k.stars.map((s,i)=>star(s,big).replace('<g ',`<g style="--i:${i}" `)).join('')}</g>`;
const glow=['#9fc4da','#ffb84a','#ff5a36'].map((c,i)=>`<radialGradient id="g${i}"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset=".35" stop-color="${c}" stop-opacity=".2"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('');
$('fig').innerHTML=`<defs>${glow}</defs>`+SKY.map(k=>`<g class="con" style="transform:translate(${k.pos[0]}px,${k.pos[1]}px) scale(${k.pos[2]})">${draw(k)}</g>`).join('');
const cons=[...$('fig').querySelectorAll('.con')];
$('labs').innerHTML=SKY.map(k=>`<div class="lab" style="left:${k.pos[0]}px;top:${k.pos[1]+k.pos[2]*(k.art==='dragon'?90:102)+6}px"><b></b><span></span></div>`).join('');const labs=[...$('labs').children];
$('hits').innerHTML=SKY.map(k=>{const r=k.pos[2]*112;return`<button aria-label="${k.n}" style="left:${k.pos[0]-r}px;top:${k.pos[1]-r}px;width:${2*r}px;height:${2*r}px"></button>`}).join('');
[...$('hits').children].forEach((b,i)=>{b.onclick=e=>{e.stopPropagation();pick(i)};b.onmouseenter=()=>cons[i].classList.add('hot');b.onmouseleave=()=>cons[i].classList.toggle('hot',sel===i)});
let shown=-1;
const dest=i=>S.s[i]>0?(S.isl[i]||(gm&&isles&&isles[i])||''):'';
const line={0:'<path d="M2 12L10 4M16 6L24 12" stroke-dasharray="2 3" opacity=".8"/>',1:'<path d="M2 12L12 4L24 12Z" fill="currentColor"/>',2:'<path d="M2 12L12 4L24 12Z" fill="currentColor"/>',3:'<path d="M2 12L12 4L24 12Z" fill="currentColor" stroke-width="2"/><path d="M-1 6C1 -2 6 -3 9 -3M27 6C25 -2 18 -3 15 -3"/>'};
$('key').innerHTML=LV.map((n,l)=>`<span style="--c:${col(l)}"><svg viewBox="0 0 26 16" fill="none" stroke="currentColor" stroke-width="1.4">${line[l]}<g fill="currentColor" stroke="none"><circle cx="2" cy="12" r="2"/><circle cx="12" cy="4" r="2"/><circle cx="24" cy="12" r="2"/></g></svg>${n} <b></b></span>`).join('');
$('k-seg').innerHTML=LV.map((n,l)=>`<button style="--c:${col(l)}">${n}</button>`).join('');
[...$('k-seg').children].forEach((b,l)=>b.onclick=()=>mark(sel,l));
$('list').innerHTML=SKY.map((k,i)=>`<div class="row"><button class="go"><span class="num">${k.num}</span><span class="nm">${k.n}<small></small></span></button><div class="dots">${LV.map((n,l)=>`<button style="--c:${col(l)}" aria-label="${k.n}: ${n}" title="${n}"><i></i></button>`).join('')}</div><span class="word"></span></div>`).join('');
const rows=[...$('list').children];rows.forEach((r,i)=>{r.querySelector('.go').onclick=()=>pick(i);[...r.querySelectorAll('.dots button')].forEach((b,l)=>b.onclick=()=>mark(i,l))});

function paint(quiet){
  const c=ctl();
  SKY.forEach((k,i)=>{const l=S.s[i],d=dest(i);cons[i].dataset.l=l;cons[i].classList.toggle('hot',sel===i);labs[i].dataset.l=l;put(labs[i].firstChild,(k.num+' · ')+k.n.replace('The ',''));put(labs[i].lastChild,course===i?(d?d+', on course':'On course'):d);cons[i].classList.toggle('mine',course===i);labs[i].classList.toggle('sel',sel===i);
    const r=rows[i];r.style.setProperty('--c',col(l));put(r.querySelector('small'),d||(c&&isles&&isles[i]?isles[i]+' (hidden)':''));
    r.querySelector('.dots').hidden=!c;[...r.querySelectorAll('.dots button')].forEach((b,j)=>b.setAttribute('aria-pressed',j===l));const w=r.querySelector('.word');w.hidden=c;put(w,LV[l])});
  [...$('key').children].forEach((e,l)=>put(e.lastChild,String(S.s.filter(x=>x===l).length)));
  $('card').hidden=sel<0;$('b-course').hidden=course<0;put($('b-course'),sail?'Show chart':'View course');
  if(course>=0){const k=SKY[course],d=dest(course);put($('cap').firstChild,'Sailing by the '+k.n.replace('The ',''));put($('cap').lastChild,d?'Bound for '+d:'Where it leads is not known yet');put($('legend'),k.legend);$('cap').style.color=col(S.s[course])}
  if(sel>=0){const k=SKY[sel],l=S.s[sel],d=dest(sel);if(shown!==sel){$('k-pic').innerHTML=draw(k,true);shown=sel}$('k-pic').dataset.l=l;put($('k-num'),k.num);put($('k-name'),k.n);put($('k-lore'),k.lore);$('k-name').style.color=col(l);
    $('k-to').className=d?'to':'hid';put($('k-to'),d?'Leads to '+d:c&&isles&&isles[sel]?'Leads to '+isles[sel]+'. Players can\u2019t see this yet.':'Where it leads is not known yet.');
    $('k-seg').hidden=!c;[...$('k-seg').children].forEach((b,j)=>b.setAttribute('aria-pressed',j===l));put($('k-go'),course===sel?'Cancel this course':'Set course');$('k-go').className=course===sel?'off':'';$('k-go').hidden=!api.canSteer()}
  $('b-player').hidden=!gm;$('b-player').setAttribute('aria-pressed',player);}
function pick(i){sel=i===sel?-1:i;if(sel>=0&&W()<1100)show(false);paint()}
// ---- courses. Three loops of the ship, and their mirror images, cover five headings from hard to port to hard to starboard
const way=i=>{const x=SKY[i].pos[0];return x<330?['beam',1,-1]:x<850?['mid',1,-.5]:x<=1120?['ahead',0,0]:x<1560?['mid',0,.5]:['beam',0,1]};
function steer(dark){const go=sail&&course>=0;$('stage').classList.toggle('sailing',go);
  SKY.forEach((k,i)=>{let[x,y,z]=k.pos;if(go&&i===course){const a=way(i)[2];x=a?960+a*(Math.abs(a)>.7?380:360):921;y=340;z=(i===11?2.45:2.35)*(S.s[i]>2?.90:1);$('cap').style.left=x+'px';$('legend').style.left=a>0?'150px':'1320px';if($('pan').classList.contains('wide'))$('pan').scrollTo({left:(x*.6+921*.4)*scale-W()/2,behavior:'smooth'})}
    cons[i].style.transform=`translate(${x}px,${y}px) scale(${z})`});
  const w=course<0?['mid',0]:way(course);scene(w[0],w[1],dark)}
function setCourse(i){change(i);tell(i)}
let step=0;
async function change(i){const me=++step,st=$('stage'),b=$('bg');st.classList.remove('leaving','hush');cons.forEach(c=>c.classList.remove('ignite'));
  course=i;sail=i>=0;if(sail)sel=-1;show(false);
  if(!sail||shut||document.hidden){b.classList.remove('set','rise');paint();steer();return}
  $('card').hidden=true;st.classList.add('sailing','leaving');b.classList.remove('rise');b.classList.add('set','out');await wait(1150);if(me!==step)return;
  paint();const c=cons[i];c.style.transition='none';st.classList.add('hush');steer(true);void c.getBoundingClientRect();c.style.transition='';c.classList.add('ignite');st.classList.remove('leaving');
  await wait(1300);if(me!==step)return;b.classList.remove('set');b.classList.add('rise');b.classList.remove('out');
  await wait(1100);if(me!==step)return;st.classList.remove('hush');
  await wait(2600);if(me!==step)return;c.classList.remove('ignite');b.classList.remove('rise')}
const tell=i=>api.setCourse(i);
$('k-go').onclick=()=>setCourse(course===sel?-1:sel);$('b-course').onclick=()=>{step++;$('stage').classList.remove('leaving','hush');cons.forEach(c=>c.classList.remove('ignite'));$('bg').classList.remove('set','rise','out');sail=!sail;if(sail)sel=-1;paint();steer()};
function show(v){$('list').hidden=!v;$('b-list').setAttribute('aria-expanded',v);$('b-list').textContent=v?'Close list':'Star list';$('card').style.right=v&&W()>=1100?'436px':''}
function mark(i,l,silent){if(i<0||!ctl()||S.s[i]===l)return;const was=S.s[i];S.s[i]=l;if(l>0&&isles&&isles[i])S.isl[i]=isles[i];else if(!l)delete S.isl[i];paint();steer();save();
  if(!silent)toast(SKY[i].n+': '+LV[l].toLowerCase(),()=>mark(i,was,true))}
function toast(t,u){undo=u;const b=$('toast');b.hidden=false;put(b.firstChild,t);b.lastChild.hidden=!u;clearTimeout(tid);tid=setTimeout(()=>b.hidden=true,u?5000:7000)}
$('toast').lastChild.onclick=()=>{$('toast').hidden=true;undo&&undo()};
$('b-list').onclick=()=>show($('list').hidden);$('b-player').onclick=()=>{player=!player;paint()};$('x').onclick=()=>pick(sel);
if(document.fullscreenEnabled){$('b-full').hidden=false;$('b-full').onclick=()=>(document.fullscreenElement?document.exitFullscreen():host.requestFullscreen()).catch(()=>{});host.addEventListener('fullscreenchange',()=>put($('b-full'),document.fullscreenElement?'Leave full screen':'Full screen'))}
host.addEventListener('keydown',e=>{if(e.key==='Escape'&&(sel>=0||!$('list').hidden)){e.stopPropagation();if(!$('list').hidden)show(false);else pick(sel)}});

// ---- what the world says; every open window hears about each change
const save=()=>api.saveState({s:[...S.s],isl:{...S.isl}});
function take(d,quiet){SKY.forEach((k,i)=>S.s[i]=Math.max(0,Math.min(3,d?.s?.[i]|0)));S.isl={};for(const k in d?.isl||{})S.isl[k]=String(d.isl[k]);paint(quiet);steer()}
function steerBy(n){if(n!==course)change(n)}
$('b-show').hidden=!gm;$('b-show').onclick=()=>{api.showPlayers();toast('Opened on every player\u2019s screen')};

// ---- one locked picture, scaled to the window; a little sea and sky may be cropped, never a constellation
let scale=1,shut=false,wake=()=>{};
function fit(){const w=W(),h=H();if(w<40||h<40){shut=true;$('sea').pause();return}if(shut){shut=false;wake()}let s=Math.min(w/1920,h/1080),big=Math.max(w/1920,h/1080);
  s=w/h>16/9?Math.min(big,h/965):Math.min(big,w/1720);const pan=w/h<1.15;if(pan)s=h*.74/1080;scale=s;
  const x=pan?0:(w-1920*s)/2,y=pan?h*.13:Math.min(0,(h-1080*s)*.12)+Math.max(0,(h-1080*s)/2);$('pic').style.transform=`translate(${x}px,${y}px) scale(${s})`;
  $('pic').style.setProperty('--fs',Math.max(19,Math.min(30,13.5/s))+'px');$('stage').classList.toggle('small',s<.5);$('stage').classList.toggle('boxed',pan||1920*s<w-2||1080*s<h-2);
  const was=$('pan').classList.contains('wide');$('pan').classList.toggle('wide',pan);if(pan&&!was)$('pan').scrollLeft=(1920*s-w)/2;if(!pan)$('pan').scrollLeft=0}
const ro=new ResizeObserver(fit);ro.observe(host);fit();
const v=$('sea'),SC={mid:['still.webp','sea.mp4'],ahead:['still-ahead.webp','sea-ahead.mp4'],beam:['still-beam.webp','sea-beam.mp4']};
let move=!matchMedia('(prefers-reduced-motion:reduce)').matches,at='mid',flip=0,turn=0;try{const m=localStorage.getItem('sky-motion');if(m)move=m==='1'}catch(e){}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
// swap the ship's heading behind a dip to dark; dark=true when the course effect is already holding the scene dark
async function scene(n,f,dark){if(n===at&&f===flip)return;const me=++turn;at=n;flip=f;const b=$('bg');if(!dark)b.classList.add('out');const im=new Image();im.src=A+SC[n][0];await Promise.all([wait(dark?0:560),im.decode().catch(()=>{})]);if(me!==turn)return;
  v.pause();v.removeAttribute('src');v.load();$('still').src=A+SC[n][0];b.classList.toggle('flip',!!f);motion();if(dark)return;await wait(40);if(me===turn)b.classList.remove('out')}
// the still picture is there at once; the video starts over it as soon as enough has arrived, and keeps loading while it plays
function motion(){$('stage').classList.toggle('still',!move);$('b-move').setAttribute('aria-pressed',move);
  if(!move){v.pause();return}
  const u=A+SC[at][1];if(v.getAttribute('src')!==u)v.src=u;wake()}
v.onerror=()=>{if(!v.getAttribute('src'))return;$('load').hidden=false;$('load').textContent='The moving sea did not load, so this is a still picture.';setTimeout(()=>$('load').hidden=true,6000)};
$('b-move').onclick=()=>{move=!move;try{localStorage.setItem('sky-motion',move?'1':'0')}catch(e){}motion()};
// nothing plays while the window is minimised, off screen or in a hidden tab
let seen=true;wake=()=>{if(document.hidden||!seen||shut)v.pause();else if(move&&v.getAttribute('src'))v.play().catch(()=>{})};
const io=new IntersectionObserver(e=>{seen=e[e.length-1].isIntersecting;wake()});io.observe(host);const vis=()=>wake();document.addEventListener('visibilitychange',vis);
take(api.state,true);motion();
return{state:take,course:steerBy,destroy(){turn++;step++;v.pause();v.removeAttribute('src');v.load();ro.disconnect();io.disconnect();document.removeEventListener('visibilitychange',vis);clearTimeout(tid)}}
}
