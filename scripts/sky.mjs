/**
 * The night sky, drawn as a layer of pre-rendered clips with live starlight on top.
 * Knows nothing about Foundry: main.mjs tells it what the table is looking at.
 */
import {SKY} from "./chart.mjs";
import {ART} from "./art.mjs";
import {legend} from "./letters.mjs";
import {paint, light, islandLight, islandTint} from "./light.mjs";
import {PATH} from "./sweep-path.mjs";

export const STATES = ["Uncharted", "Known", "Discovered", "Finished"];
/** Which voyage each destination sails through. */
const VOYAGE = ["parted", "parted", "glass", "glass", "graves", "mirror", "normal", "stars", "parted", "stars", "swell", "glass", "normal", "angry", "parted", "mirror", "graves", "angry"];
/**
 * Destinations whose island can be seen at anchor. Each has two clips, isle<number>-day and isle<number>-night, and a mask that keeps the clouds behind the land.
 * sky: which clouds it has, or none. ship: where she stands against the sky, as [left, top, width, height]; her outline is then packed under the picture in the clip.
 * An island seen from higher up has its own place and depth for the ring of fog: fog [middle of the ring from the top, how much flatter it is].
 * at: where its cloud picture lies, as [top, height], if it is not the usual [0, 400]. rain: how far down the horizon is; the rain is drawn live over everything.
 * Light that passes over everything, fog included, rides along under the picture at half size: glint [from the top, height].
 */
const ISLES = new Map([[4, {sky: "fair"}], [12, {sky: "streaks", ship: [732, 370, 176, 160]}], [7, {fog: [325, 1.55], glint: [64, 128]}], [5, {sky: "storm", at: [-440, 500], fog: [440, 4], rain: 56}]]);
export const hasIsle = i => ISLES.has(i);
/** Colours of the rain by day and by night: the far veil, the grey sheets, the shade beside a stroke, the stroke itself; then how thick the veil and the sheets are at least. */
const WET = {day: {veil: [0.659, 0.71, 0.722], sheet: [0.408, 0.475, 0.51], shade: [0.275, 0.329, 0.361], stroke: [0.91, 0.937, 0.933], least: [0.16, 0.1]}, night: {veil: [0.236, 0.306, 0.35], sheet: [0.143, 0.198, 0.238], shade: [0.092, 0.128, 0.156], stroke: [0.326, 0.404, 0.453], least: [0.09, 0.05]}};
/**
 * The rain: strokes of one kind in four depths, each falling its whole way, and broad grey sheets sweeping over. One round lasts 16 seconds and has no join.
 * W: the soft noise, blended; N: the same noise, exact. T: seconds into the round.
 */
const rainfall = (top, {veil, sheet, shade, stroke, least}) => {
  const rgb = c => `vec3(${c.map(v => v.toFixed(4)).join()})`;
  return `uniform sampler2D W,N;uniform float T;
      float hr(float a,float b){return texture2D(N,(mod(vec2(a*7.+b*31.+11.,a*3.+b*17.+5.),512.)+.5)/512.).g;}
      float kn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return texture2D(W,(mod(i,512.)+f+.5)/512.).r;}
      float kf(vec2 q,float o){return .55*kn(q+vec2(o,o*1.7))+.30*kn(q*2.+vec2(o*2.3+17.,o+5.))+.15*kn(q*4.+vec2(o+31.,o*3.1+9.));}
      vec3 rain(vec3 a,vec2 p){vec2 q=vec2(p.x,720.-p.y)/720.;float sh=0.,lit=0.,sd=0.;
        for(int i=0;i<2;i++){float t=mod(T+8.*float(i),16.),n=kf(vec2((q.x+q.y*.2)*720.-t*30.+float(i)*830.,q.y*720.)/vec2(420.,900.),7.+float(i)*20.);sh+=(.5-.5*cos(t*.39269908))*smoothstep(.36,.68,n);}
        float gl=${least[1].toFixed(3)}+.24*sh,veil=${least[0].toFixed(3)}*smoothstep(.45,1.,q.y*720./${720 - top}.)*step(${top}.,p.y);
        for(int k=0;k<4;k++){float f=float(k),S=160.,v=2.3,n=39.,al=.20,w=.6;if(k==0){S=46.;v=.95;n=32.;al=.40;w=.85;}else if(k==1){S=74.;v=1.3;n=35.;al=.33;w=.7;}else if(k==2){S=112.;v=1.75;n=37.;al=.26;}
          float x=(q.x+q.y*.19)*S,cx=floor(x),y=q.y*v+T/16.*n+hr(cx,90.+f)*n,ry=floor(mod(y,n)),L=.15+.06*hr(cx,ry+40.),u=(fract(y)-hr(cx,ry+80.)*(.98-L))/L;
          if(hr(cx+f*61.,ry)<=.46&&u>0.&&u<1.){float b=smoothstep(0.,.55,u)*(1.-smoothstep(.72,1.,u))*al,d=(fract(x)-.3-.4*hr(cx,ry+120.))*720./S;
            lit=max(lit,b*(1.-smoothstep(w-.3,w+.7,abs(d))));sd=max(sd,b*.62*(1.-smoothstep(w-.3,w+.7,abs(d-1.5))));}}
        float g=.8+.45*sh;lit*=g;sd*=g*(1.-lit);
        a=mix(a,${rgb(veil)},veil);a=mix(a,${rgb(sheet)},gl);a=mix(a,${rgb(shade)},sd);return mix(a,${rgb(stroke)},lit);}`;
};
/** Under a storm there is no golden hour: only a dull glow behind the clouds, and a greyer light. */
const overcast = s => ({...s, gold: .26 * s.gold, cool: Math.max(s.cool, .75 * s.gold), dusk: .65 * s.dusk});
/** The noise both are made from, the same every time. */
let grain = null;
const noise = () => {
  if ( grain ) return grain;
  grain = new Uint8Array(512 * 512 * 4);
  for ( let i = 0, s = 20; i < grain.length; i++ ) { s = (s * 16807) % 2147483647; grain[i] = s / 2147483647 * 256; }
  return grain;
};
/** The islands share their skies: long pictures that join end to end. Seconds the clouds, and the ring of fog on the horizon, take to go round. */
const ROUND = {clouds: 1755, ring: 3900}, SKY_LENGTH = 5264;
const COLOR = ["#8fa3ad", "#e4eef0", "#e58256", "#f5cb62"];
const TINT = [["#cfe2ee", "#ffffff", "#cfe2ee"], ["#cfe2ee", "#ffffff", "#cfe2ee"], ["#ec8a5e", "#ffc3a2", "#ec8a5e"], ["#f0c14f", "#ffeaa8", "#f0c14f"]];
/** How strong the soft dark wash behind the words is, by hour. */
const WASH = [[0, .45], [6, .60], [12, .72], [16, .66], [20, .50], [24, .45]];
/** Seconds into the sweep: the camera comes to rest and the voyage fades in; the stars begin to draw themselves. */
const REST = 7.4, STARS = 3.45;
/** The lifting-fog clip has this many frames of shut fog before the opening itself begins. */
const SHUT = 24;

const clamp = x => Math.min(1, Math.max(0, x));
const ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - (2 * x)); };
const soft = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - (2 * x));
const wait = ms => new Promise(r => setTimeout(r, ms));

const CSS = `
:host{all:initial}
*{box-sizing:border-box}
.room{position:absolute;inset:0;overflow:hidden;background:#060b10;opacity:0;transition:opacity .8s ease;font-family:"Alegreya Sans CC",system-ui,sans-serif;color:#e6ecef}
.room.on{opacity:1}
.room{touch-action:none}
.room.drag,.room.drag *{cursor:grabbing!important}
.stage{position:absolute;left:0;top:0;width:1280px;height:720px;transform-origin:0 0;overflow:hidden;isolation:isolate;background:#0a131a;user-select:none}
.stage video,.stage .fog,.stage .words,.lt,.wash{position:absolute;left:0;top:0;width:1280px;height:720px;pointer-events:none}
.film{position:absolute;inset:0;z-index:0;isolation:isolate}
.stage video{opacity:0}
.isle{position:absolute;inset:0;isolation:isolate;opacity:0}
.isle .half,.isle .tint,.isle canvas{position:absolute;inset:0;width:1280px;height:720px}
.isle .half{isolation:isolate}
.isle video{opacity:1}
.wash{mix-blend-mode:multiply;opacity:0;background:radial-gradient(ellipse 11% 21% at 50% 16.5%,rgba(38,52,70,.95) 0,rgba(38,52,70,.80) 45%,rgba(38,52,70,0) 100%),radial-gradient(ellipse 56% 27% at 50% 48.5%,rgba(38,50,66,.95) 0,rgba(38,50,66,.90) 52%,rgba(38,50,66,.62) 74%,rgba(38,50,66,0) 100%)}
.live{position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0;transform:scale(.6666667);pointer-events:none}
.live svg{position:absolute;inset:0;width:1920px;height:1080px;overflow:visible}
.live canvas.line{position:absolute;left:110px;width:1700px}
.live .dust{position:absolute;left:0;top:0;width:403px;height:403px;transform-origin:0 0}
.pole{will-change:opacity}
.c{transition:opacity .5s}
.c .hit{fill:transparent;pointer-events:none}
.sky .c .hit{pointer-events:all}
.gm .c .hit{cursor:pointer}
.c .fig,.c .tag{opacity:0;transition:opacity .45s ease}
.sky .c:hover .fig,.sky .c:focus-visible .fig,.c.held .fig{opacity:.95}
.sky .c:hover .tag,.sky .c:focus-visible .tag,.c.held .tag{opacity:1}
.c:focus{outline:none}
.c:focus-visible .hit{stroke:#fff;stroke-width:2;stroke-dasharray:4 5}
.c.dim>.ln,.c.dim>.st{opacity:.38}
.tag text{text-anchor:middle;font-family:"GFS Didot CC",Didot,Georgia,serif;fill:currentColor;paint-order:stroke;stroke:rgba(5,12,19,.78);stroke-width:7px;stroke-linejoin:round}
.tag .nm{font-size:31px;letter-spacing:.06em}
.tag .is{font-size:23px;letter-spacing:.03em;fill:#e9f1f4}
.tag .q{font-size:20px;font-family:"Alegreya Sans CC",sans-serif;fill:#a9bcc6}
.bar{position:absolute;right:14px;bottom:14px;display:flex;gap:8px;align-items:center;width:max-content;max-width:calc(100% - 24px);flex-wrap:wrap;justify-content:flex-end;padding:8px 10px;border-radius:10px;background:rgba(9,17,24,.80);font-size:15px;line-height:1.25;opacity:.88;transition:opacity .2s}
.bar:hover,.bar:focus-within,.bar.bright{opacity:1}
.bar span{padding:0 6px}
button{font:inherit;font-weight:600;color:#e6ecef;background:#22323d;border:0;border-radius:7px;padding:8px 14px;cursor:pointer}
button:hover{background:#2d414e}
button:focus-visible{outline:3px solid #fff;outline-offset:2px}
button.main{background:#e58256;color:#1b0d06}
button.main:hover{background:#f0956b}
button:disabled{opacity:.45;cursor:default}
.menu{position:absolute;z-index:2;width:236px;padding:12px;border-radius:12px;background:rgba(9,17,24,.95);box-shadow:0 8px 30px rgba(0,0,0,.5);font-size:15px}
.menu h2{margin:0;font:400 20px/1.2 "GFS Didot CC",Didot,Georgia,serif}
.menu p{margin:2px 0 10px;color:#a9bcc6}
.menu .set{display:grid;gap:4px;margin-bottom:10px}
.menu .set button{display:flex;align-items:center;gap:9px;text-align:left;padding:7px 10px;font-weight:500}
.menu .set i{width:11px;height:11px;border-radius:50%;background:var(--k)}
.menu .set button[aria-pressed=true]{background:#3a5362;box-shadow:inset 0 0 0 2px var(--k)}
.menu .main{width:100%}
.load{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:16px;color:#a9bcc6;opacity:0;transition:opacity .3s 1.2s}
.load.on{opacity:1}
[hidden]{display:none!important}
`;

/** Drawing rules shared by the live picture and the still one the fog swallows. */
const INK = `
.f{fill:currentColor}.e,.k,.h,.l{fill:none;stroke-linecap:round;stroke-linejoin:round}.e,.k,.h{stroke:#0c1c27}.e{stroke-width:4}.k{stroke-width:2.1}.h{stroke-width:1.2}.l{stroke:currentColor;stroke-width:2.2}.d{fill:#0c1c27}.ln{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round}
.mb .f{fill:#fff}.mb .e,.mb .k,.mb .h{stroke:#000}.mb .e{stroke:none}.mb .d{fill:#000}.mb .l{stroke:#fff}
.mo .f{fill:#000}.mo .e,.mo .k,.mo .h{stroke:#fff}.mo .e{stroke-width:2.6}.mo .k{stroke-width:1.2}.mo .h{stroke-width:.8}.mo .d{fill:#6a6a6a}.mo .l{stroke:#fff;stroke-width:1.4}
.big .ln{stroke-width:1.25;stroke:color-mix(in srgb,currentColor 82%,white);filter:drop-shadow(0 0 1.6px currentColor)}
`;

/* -------------------------------------------- */
/*  Starlight                                   */
/* -------------------------------------------- */

const DEFS = `<defs>${["#9fc4da", "#ffb84a", "#ff5a36"].map((c, i) => `<radialGradient id="g${i}"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset=".35" stop-color="${c}" stop-opacity=".2"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join("")}<filter id="bl" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5"/></filter><radialGradient id="ha"><stop offset="0" stop-color="#cfe8ff" stop-opacity=".34"/><stop offset=".4" stop-color="#9fcbef" stop-opacity=".10"/><stop offset="1" stop-color="#9fcbef" stop-opacity="0"/></radialGradient></defs>`;

const star = s => {
  const r = s[2], c = ["#eaf4fa", "#ffd77a", "#ff7d58"][s[3] || 0];
  return `<g class="st" transform="translate(${s[0]} ${s[1]})"><circle r="${r * 3.6}" fill="url(#g${s[3] || 0})"/><path d="M0 ${-r * 3.4}L${r * .34} 0 0 ${r * 3.4} ${-r * .34} 0ZM${-r * 3.4} 0L0 ${r * .34} ${r * 3.4} 0 0 ${-r * .34}Z" fill="${c}" opacity=".7"/><circle r="${r * .86}" fill="#fff"/></g>`;
};

const lines = k => k.links.flatMap(l => l.slice(1).map((b, j) => {
  const p = k.stars[l[j]], q = k.stars[b], d = Math.hypot(q[0] - p[0], q[1] - p[1]), g = Math.min(8, d * .2) / d;
  return [p[0] + ((q[0] - p[0]) * g), p[1] + ((q[1] - p[1]) * g), q[0] - ((q[0] - p[0]) * g), q[1] - ((q[1] - p[1]) * g)];
}));

/** The figure itself, see-through like the band of stars behind it. */
const figure = (K, id, dust = "") => {
  const art = c => `<g class="${c}" transform="scale(${K.shrink || 1})">${ART[K.art]()}</g>`, box = `x="-150" y="-150" width="300" height="300"`;
  return `<defs><mask id="mb${id}" maskUnits="userSpaceOnUse" ${box}>${art("mb")}</mask><mask id="mo${id}" maskUnits="userSpaceOnUse" ${box}>${art("mo")}</mask></defs><g class="fig"><g filter="url(#bl)" opacity=".30"><rect ${box} fill="currentColor" mask="url(#mb${id})"/></g><rect ${box} fill="currentColor" opacity=".13" mask="url(#mb${id})"/><rect ${box} fill="currentColor" opacity=".62" mask="url(#mo${id})"/>${dust}</g>`;
};

/* -------------------------------------------- */

export class Sky {
  /**
   * @param {HTMLElement} host   Element to fill.
   * @param {object} o
   * @param {string} o.videos    Folder of the clips.
   * @param {boolean} o.gm       Show the GM's controls.
   * @param {boolean} o.still    Still pictures instead of moving ones.
   * @param {object} o.act       What the GM's buttons do: mark(i, state), sail(i), arrive(), back(), open(), resume(), stars(), close().
   * @param {function} o.names   GM only: (i) => island name.
   * @param {function} o.fail    Told when a clip cannot be loaded.
   * @param {function} o.insets  (host) => {left, right, bottom}: pixels taken up by panels lying over the picture.
   * @param {object} o.view      Zoom and place this person last used, as handed to o.saveView(view).
   * @param {function} o.shown   Told when the layer appears (true) and when it is gone (false).
   */
  constructor(host, {videos, gm = false, still = false, act = {}, names = () => "", fail = () => {}, insets = null, shown = () => {}, view = null, saveView = () => {}}) {
    Object.assign(this, {host, videos, gm, still, act, names, fail, insets, shown, saveView});
    this.view = {z: 1, x: 0, y: 0, ...view};      // this person's own zoom and place: 1, 0, 0 is fitted to the window
    this.chart = {s: Array(18).fill(0), known: {}};
    this.course = -1;
    this.phase = "off";
    this.run = 0;
    this.alone = false;      // looking at it by oneself, while it is closed for the table
    this.clips = new Map();
    this.hour = null;
    this.aim = null;
    this.build();
  }

  build() {
    const root = this.root = this.host.attachShadow({mode: "open"});
    root.innerHTML = `<style>${CSS}${INK}</style><div class="room ${this.gm ? "gm" : ""}">
      <div class="stage"><div class="film"></div><canvas class="fog" width="1280" height="720" hidden></canvas>
        <div class="hours"><div class="lt"></div><div class="lt"></div><div class="lt"></div><div class="lt"></div></div><div class="wash"></div>
        <div class="live"><svg viewBox="0 0 1920 1080">${DEFS}<g class="all"></g></svg><svg class="pole" viewBox="0 0 1920 1080"><g></g></svg><svg class="body" viewBox="0 0 1920 1080"><g class="big"></g></svg><canvas class="dust" width="1040" height="1040"></canvas><svg class="bones" viewBox="0 0 1920 1080"><g class="big"></g></svg><canvas class="line name"></canvas><canvas class="line text"></canvas></div>
        <canvas class="words" width="1280" height="720" hidden></canvas></div>
      <div class="load" role="status">Loading the sky...</div><div class="menu" role="dialog" hidden></div><div class="bar" hidden></div></div>`;
    const $ = q => root.querySelector(q);
    Object.assign(this, {room: $(".room"), stage: $(".stage"), film: $(".film"), fogC: $(".fog"), hours: $(".hours"), wash: $(".wash"), live: $(".live"), all: $(".all"), pole: $(".pole"), body: $(".body .big"), dust: $(".dust"), bones: $(".bones .big"), name: $(".name"), text: $(".text"), words: $(".words"), menu: $(".menu"), bar: $(".bar"), load: $(".load")});
    this.watch = new ResizeObserver(() => this.fit());
    this.watch.observe(this.host);
    this.fit();
    this.room.addEventListener("pointerdown", e => { if ( !this.menu.hidden && !e.composedPath().includes(this.menu) ) this.closeMenu(); });
    this.room.addEventListener("contextmenu", e => e.preventDefault());
    this.handle();
    this.room.addEventListener("keydown", e => { 
      if ( (e.key === "Escape") && !this.menu.hidden ) { e.stopPropagation(); this.closeMenu(true); }
      else if ( (e.key === "Enter") || (e.key === " ") ) e.stopPropagation();   // Foundry would pause the game on Space
    });
    this.tick = this.tick.bind(this);
  }

  destroy() {
    this.run++;
    this.phase = "off";
    cancelAnimationFrame(this.frame);
    this.watch.disconnect();
    for ( const n of [...this.clips.keys()] ) this.drop(n);
  }

  /* -------------------------------------------- */
  /*  Zooming and moving, as on a Foundry scene    */
  /* -------------------------------------------- */

  /** The wheel zooms on the pointer; dragging with either button moves the picture; two fingers do both. */
  handle() {
    const room = this.room, down = new Map(), over = e => e.composedPath().some(n => (n === this.menu) || (n === this.bar));
    let start = null, moved = false;
    const middle = () => { const p = [...down.values()], r = this.host.getBoundingClientRect(); return {x: (p.reduce((a, q) => a + q.x, 0) / p.length) - r.left, y: (p.reduce((a, q) => a + q.y, 0) / p.length) - r.top, d: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0}; };
    room.addEventListener("wheel", e => {
      if ( over(e) ) return;
      e.preventDefault();
      e.stopPropagation();
      const r = this.host.getBoundingClientRect(), step = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1) * (e.ctrlKey ? .01 : .0015);
      this.zoom(Math.exp(-Math.max(-.25, Math.min(.25, step))), e.clientX - r.left, e.clientY - r.top);
    }, {passive: false});
    room.addEventListener("pointerdown", e => {
      if ( !down.size ) moved = false;
      if ( over(e) ) return;
      down.set(e.pointerId, {x: e.clientX, y: e.clientY});
      start = middle();
    });
    room.addEventListener("pointermove", e => {
      if ( !down.has(e.pointerId) ) return;
      down.set(e.pointerId, {x: e.clientX, y: e.clientY});
      const m = middle();
      if ( !moved ) {
        if ( (down.size < 2) && (Math.hypot(m.x - start.x, m.y - start.y) < 5) ) return;
        moved = true;
        this.closeMenu();
        room.classList.add("drag");
        for ( const id of down.keys() ) try { room.setPointerCapture(id); } catch { /* already lifted */ }
      }
      this.move(m.x - start.x, m.y - start.y);
      if ( m.d && start.d ) this.zoom(m.d / start.d, m.x, m.y);
      start = m;
    });
    const up = e => {
      if ( !down.delete(e.pointerId) ) return;
      if ( down.size ) { start = middle(); return; }
      room.classList.remove("drag");
      if ( moved ) setTimeout(() => moved = false, 50);   // the click that ends a drag is not a click
      // a Mac reports the right click as it goes down, so the menu waits here to tell a click from a drag
      const c = (e.type === "pointerup") && (e.button === 2) && !moved && this.gm && this.live.classList.contains("sky") && e.target.closest?.(".c");
      if ( c ) this.menuAt(c, e);
    };
    room.addEventListener("pointerup", up);
    room.addEventListener("pointercancel", up);
    room.addEventListener("click", e => { if ( moved ) { moved = false; e.stopPropagation(); e.preventDefault(); } }, {capture: true});
  }

  /** Zoom by a factor, keeping the spot at x, y where it is. */
  zoom(by, x, y) {
    const v = this.view, z = Math.max(.5, Math.min(5, v.z * by)), f = z / v.z, b = this.base;
    if ( f === 1 ) return;
    if ( !this.menu.hidden ) this.closeMenu();
    const cx = b.x + (v.x * b.w), cy = b.y + (v.y * b.h);
    this.look({z, x: (x + ((cx - x) * f) - b.x) / b.w, y: (y + ((cy - y) * f) - b.y) / b.h});
  }

  move(dx, dy) {
    const v = this.view, b = this.base;
    this.look({z: v.z, x: v.x + (dx / b.w), y: v.y + (dy / b.h)});
  }

  look(view) {
    const was = this.fitted;
    this.view = view;
    this.fit();
    if ( was !== this.fitted ) this.drawBar();
    clearTimeout(this.saving);
    this.saving = setTimeout(() => this.saveView({...this.view}), 600);
  }

  /** Whether the picture sits where it first was. */
  get fitted() {
    const v = this.view;
    return (Math.abs(v.z - 1) < .001) && (Math.abs(v.x) < .001) && (Math.abs(v.y) < .001);
  }

  /** Fit the 16:9 picture into whatever room there is, then apply this person's own zoom and place. */
  fit() {
    if ( !this.host.clientWidth || !this.host.clientHeight ) return;
    const {left = 0, right = 0, bottom = 0} = this.insets?.(this.host) ?? {}, w = this.host.clientWidth - left - right, h = this.host.clientHeight, k = Math.min(w / 1280, h / 720) || 1;
    const spare = h - (720 * k), y = Math.max(spare / 2, Math.min(spare, spare - bottom));   // spare room goes above, where Foundry lists the scenes
    this.bar.style.right = `${right + 14}px`;
    this.bar.style.bottom = `${bottom + 14}px`;
    const b = this.base = {w: 1280 * k, h: 720 * k, x: left + (w / 2), y: y + (360 * k)}, v = this.view, W = b.w * v.z, H = b.h * v.z, keep = 120;
    // some of it always stays in sight, so it cannot be lost
    const X = Math.max(keep - W, Math.min(this.host.clientWidth - keep, b.x + (v.x * b.w) - (W / 2)));
    const Y = Math.max(keep - H, Math.min(h - keep, b.y + (v.y * b.h) - (H / 2)));
    v.x = (X + (W / 2) - b.x) / b.w;
    v.y = (Y + (H / 2) - b.y) / b.h;
    this.stage.style.transform = `translate(${X.toFixed(2)}px,${Y.toFixed(2)}px) scale(${k * v.z})`;
  }

  /* -------------------------------------------- */
  /*  Clips                                       */
  /* -------------------------------------------- */

  /** Fetch a clip, or return the one already here. `ready` settles once it can play. */
  clip(name, loop = false, into = this.film) {
    if ( this.clips.has(name) ) return this.clips.get(name);
    const v = document.createElement("video");
    Object.assign(v, {muted: true, playsInline: true, preload: "auto", loop, disablePictureInPicture: true});
    const c = {name, v};
    c.ready = new Promise((ok, no) => {
      const done = () => { if ( v.readyState >= 3 ) ok(c); };
      v.addEventListener("canplay", done);
      v.addEventListener("loadeddata", done);
      v.addEventListener("error", () => no(new Error(`${name}.mp4 could not be loaded`)));
    });
    c.ready.catch(err => { if ( this.clips.get(name) === c ) { this.clips.delete(name); v.remove(); this.fail(err); } });
    v.src = `${this.videos}/${name}.mp4`;
    into.append(v);
    this.clips.set(name, c);
    return c;
  }

  drop(name) {
    const c = this.clips.get(name);
    if ( !c ) return;
    this.clips.delete(name);
    c.v.pause();
    c.v.removeAttribute("src");
    c.v.load();
    c.v.remove();
  }

  /** Keep only these clips; let the rest go. */
  keep(...names) {
    for ( const n of [...this.clips.keys()] ) if ( !names.includes(n) ) this.drop(n);
    if ( this.isle && !names.some(n => n.startsWith(`isle${this.isle.i}-`)) ) this.leave();
  }

  /** Let go of the island. */
  leave() {
    if ( !this.isle ) return;
    for ( const s of Object.values(this.isle.easel) ) s.end();
    this.isle.v.remove();
    this.isle = null;
  }

  /** Start a clip and wait until its first picture is really on screen. */
  async play(c, from = 0) {
    const v = c.v;
    if ( v.currentTime !== from ) v.currentTime = from;
    if ( this.still ) return;
    const first = new Promise(r => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(() => r()) : v.addEventListener("playing", () => r(), {once: true}));
    try { await v.play(); } catch { return; }
    await Promise.race([first, wait(400)]);
  }

  /** Lay a clip over the others, at once or in a slow fade. */
  over(c, seconds = 0) {
    this.top = (this.top ?? 0) + 1;
    c.v.style.zIndex = this.top;
    c.v.style.transition = seconds ? `opacity ${seconds}s ease-in-out` : "none";
    c.v.style.opacity = 1;
  }

  /* -------------------------------------------- */
  /*  What the table is looking at                */
  /* -------------------------------------------- */

  /** Take on a new chart: who is Uncharted, Known, Discovered, Finished, and the words that go with the known ones. */
  setChart(chart) {
    this.chart = {s: Array.from({length: 18}, (_, i) => Number(chart?.s?.[i]) || 0), known: chart?.known ?? {}};
    this.drawChart();
    if ( !this.menu.hidden ) this.fillMenu();
  }

  /** Before the sky is opened to the table, the GM alone can look it over. */
  async preview(resumable = -1, seconds = 0, ashore = false) {
    this.course = -1;
    this.resumable = resumable;
    this.ashore = ashore;
    await this.rest("preview", seconds);
  }

  /** The Antikythera is used: the fog opens on the night sky. */
  async open() {
    const run = ++this.run;
    this.course = -1;
    this.busy(true);
    if ( this.still ) return this.rest("sky");
    const a = this.clip("opening"), b = this.clip("sky", true);
    if ( !(await this.got(run, a.ready)) ) return;
    this.busy(false);
    this.clear();
    this.reveal(0);
    await this.play(a);
    if ( run !== this.run ) return;
    this.over(a);
    this.show();
    this.enter("opening");
    this.keep("opening", "sky");
    if ( !(await this.got(run, b.ready)) ) return;
  }

  /** The open sky, at rest. */
  async rest(phase = "sky", seconds = 0) {
    const run = ++this.run, c = this.clip("sky", true);
    this.busy(true);
    if ( !(await this.got(run, c.ready)) ) return;
    this.busy(false);
    await this.play(c);
    if ( run !== this.run ) return;
    this.clear();
    this.reveal(1e3);
    this.over(c, seconds);
    this.show();
    this.enter(phase);
    if ( seconds ) await wait(seconds * 1000);
    if ( run !== this.run ) return;
    this.keep("sky", "sweep");
    if ( !this.still && !this.alone ) this.clip("sweep");
  }

  /** The course is set: the ship turns, the camera sweeps past her, and the voyage begins. */
  async sail(i) {
    if ( !["sky", "opening"].includes(this.phase) || this.still ) return this.voyage(i, 1);
    const run = ++this.run, s = this.clip("sweep"), v = this.clip(VOYAGE[i], true);
    this.course = i;
    this.closeMenu();
    if ( !(await this.got(run, Promise.all([s.ready, this.setup(i)]))) ) return;
    this.reveal(1e3);
    await this.play(s);
    if ( run !== this.run ) return;
    this.over(s, .5);
    this.sailing = null;
    this.enter("sweep");
    if ( !(await this.got(run, v.ready)) ) return;
    this.next = v;
  }

  /** Already under way: for anyone who joins late, or when a voyage is taken up again. */
  async voyage(i, seconds = 0) {
    const run = ++this.run, v = this.clip(VOYAGE[i], true);
    this.course = i;
    this.closeMenu();
    this.busy(true);
    if ( !(await this.got(run, v.ready)) ) return;
    this.clear();
    if ( !(await this.got(run, this.setup(i))) ) return;
    this.busy(false);
    await this.play(v);
    if ( run !== this.run ) return;
    this.begun = performance.now() - 20000;
    this.over(v, seconds);
    this.show();
    this.enter("voyage");
    if ( seconds ) await wait(seconds * 1000);
    if ( run === this.run ) this.settle();
  }

  /** Arrived: the fog closes over the voyage and thins again off the island, with the ship at anchor. */
  async arrive(i) {
    this.initFog();
    if ( this.still || !this.gl || !this.parts || (this.phase !== "voyage") ) return this.island(i, 1);
    const run = ++this.run, f = this.clip("fog");
    if ( !(await this.got(run, Promise.all([f.ready, this.snapshot()]))) ) return;
    f.v.style.opacity = 0;
    this.fogC.style.transition = "none";
    this.fogC.style.opacity = 1;
    this.fogC.hidden = false;
    this.course = i;
    this.landed = 0;
    this.enter("landfall");
    await this.play(f);
    if ( !(await this.got(run, this.anchor(i))) ) return;
    this.next = this.isle;
  }

  /** At anchor off an island already: for anyone who joins late, or when the sky is opened again. */
  async island(i, seconds = 0) {
    const run = ++this.run;
    this.course = i;
    this.closeMenu();
    this.busy(true);
    if ( !(await this.got(run, this.anchor(i))) ) return;
    this.busy(false);
    this.clear();
    this.reveal(1e3);
    this.all.style.opacity = 0;
    if ( this.phase === "off" ) { this.sea = 0; this.paintHours(); }
    this.over(this.isle, seconds);
    this.show();
    this.enter("island");
    if ( seconds ) await wait(seconds * 1000);
    if ( run === this.run ) this.settle();
  }

  /** Lay out an island and start whichever of its two pictures the hour needs. */
  async anchor(i) {
    if ( this.isle?.i !== i ) {
      this.leave();
      const v = document.createElement("div");
      v.className = "isle";
      v.innerHTML = `<div class="half day"></div>${'<div class="tint"></div>'.repeat(4)}<div class="half night"></div>`;
      this.film.append(v);
      this.isle = {i, v, tint: [...v.querySelectorAll(".tint")], day: v.firstChild, dark: v.lastChild, easel: {}, night: null, lost: false};
    }
    const s = islandLight(this.hour ?? 12), want = [...(s.night < .999 ? ["day"] : []), ...(s.night > .001 ? ["night"] : [])];
    const c = await Promise.all(want.map(w => this.half(w).ready));
    await Promise.race([Promise.all(want.map(w => this.isle?.easel[w]?.ready)), wait(4000)]);   // the clouds are nice to have, not worth holding the table up for
    await Promise.all(c.filter(x => x.v.paused).map(x => this.play(x)));
    this.lightIsle(true);
  }

  half(w) {
    const I = this.isle, box = w === "day" ? I.day : I.dark, name = `isle${I.i}-${w}`, fresh = !this.clips.has(name), c = this.clip(name, true, box), {ship} = ISLES.get(I.i);
    if ( fresh ) {
      if ( ship ) c.v.style.height = `${720 + ship[3]}px`;   // what hangs below the picture is her outline, out of sight
      I.easel[w]?.end();
      I.easel[w] = this.easel(I.i, w, c.v, box);
    }
    return c;
  }

  /**
   * One finished picture of the island: the clip, the clouds and the fog drifting behind the land, and the ship in front of them.
   * It is all drawn on a single canvas, so that zooming only ever resizes one picture. Where that cannot be done, the bare clip shows.
   * Where the clouds are depends only on the time, so the whole table sees the same sky; each island looks out on its own stretch of it.
   */
  easel(i, w, v, box) {
    const c = Object.assign(document.createElement("canvas"), {width: 1280, height: 720}), g = c.getContext("webgl", {alpha: false, antialias: false}), {sky, at: [st, sh_] = [0, 400], ship, fog: [fy, fs] = [0, 1], glint, rain} = ISLES.get(i), H = 720 + (ship?.[3] ?? (glint ? glint[1] / 2 : 0)), [x, y, sw, sh] = ship ?? [0, 0, 0, 0], L = SKY_LENGTH;
    if ( !g || (g.getParameter(g.MAX_TEXTURE_SIZE) < L) ) return {ready: Promise.resolve(), paint() {}, end() {}};
    const p = this.glaze(g, `precision highp float;varying vec2 v;uniform sampler2D f,c,r,m;uniform vec2 o;uniform float on;${rain ? rainfall(rain, WET[w]) : ""}
      vec4 strip(sampler2D t,float x,float y,float h){if(y<0.||y>=h)return vec4(0.);return texture2D(t,vec2(fract(x/${L}.),clamp(y,.5,h-.5)/h));}
      void main(){vec2 p=v*vec2(1280.,720.);vec3 a=texture2D(f,vec2(p.x/1280.,min(p.y,719.5)/${H}.)).rgb;
        vec4 k=${sky ? `strip(c,p.x+o.x,p.y-(${st.toFixed(1)}),${sh_}.)` : "vec4(0.)"},q=vec4(0.);${fs > 2 ? `for(int i=0;i<6;i++)q+=strip(r,p.x+o.y,(p.y-${(496 - fy).toFixed(1)}+(float(i)-2.5)/6.)*${fs.toFixed(2)}+161.,180.)/6.;` : `q=strip(r,p.x+o.y,(p.y-${496 - fy}.)*${fs.toFixed(2)}+161.,180.);`}k=(k*(1.-q.a)+q)*texture2D(m,v).a*on;
        ${ship ? `vec2 s=p-vec2(${x}.,${y}.);if(s.x>0.&&s.y>0.&&s.x<${sw}.&&s.y<${sh}.){s=clamp(s,vec2(.5),vec2(${sw - .5},${sh - .5}));k*=1.-clamp(texture2D(f,vec2(s.x/1280.,(s.y+720.)/${H}.)).g*1.09-.045,0.,1.);}` : ""}
        ${glint ? `vec3 G=vec3(0.),A=vec3(0.);float gy=p.y-${glint[0]}.;if(gy>0.&&gy<${glint[1]}.){vec2 s=vec2(clamp(p.x*.5,.5,639.5)/1280.,(clamp(gy*.5,.5,${glint[1] / 2 - .5})+720.)/${H}.);G=max(texture2D(f,s).rgb*1.047-.047,0.);A=clamp(texture2D(f,s+vec2(.5,0.)).rgb*1.067-.047,0.,1.);}
        gl_FragColor=vec4(a*(1.-k.a)+k.rgb*(1.-A)+G*k.a,1.);}` : `a=a*(1.-k.a)+k.rgb;${rain ? "a=rain(a,p);" : ""}gl_FragColor=vec4(a,1.);}`}`);
    const at = n => g.getUniformLocation(p, n), slot = {f: 0, c: 1, r: 2, m: 3};
    for ( const [n, k] of Object.entries(slot) ) {
      g.uniform1i(at(n), k);
      if ( k ) { g.activeTexture(g.TEXTURE0 + k); this.canvasTexture(g); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); }
    }
    if ( rain ) for ( const [n, k, soft] of [["W", 4, g.LINEAR], ["N", 5, g.NEAREST]] ) {
      g.uniform1i(at(n), k);
      g.activeTexture(g.TEXTURE0 + k);
      g.bindTexture(g.TEXTURE_2D, g.createTexture());
      for ( const [a, b] of [[g.TEXTURE_MIN_FILTER, soft], [g.TEXTURE_MAG_FILTER, soft], [g.TEXTURE_WRAP_S, g.REPEAT], [g.TEXTURE_WRAP_T, g.REPEAT]] ) g.texParameteri(g.TEXTURE_2D, a, b);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 512, 512, 0, g.RGBA, g.UNSIGNED_BYTE, noise());
    }
    const load = async (n, file) => {
      const im = Object.assign(new Image(), {src: `${this.videos}/${file}`});
      await im.decode();
      const b = await createImageBitmap(im, {premultiplyAlpha: "premultiply"});   // made ready off to the side, so nothing stutters
      if ( g.isContextLost() ) return;
      g.activeTexture(g.TEXTURE0 + slot[n]);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, b);
      b.close();
    };
    let seen = -1, since = 0, over = false;
    const bare = () => { over = true; c.remove(); v.style.opacity = ""; };
    c.addEventListener("webglcontextlost", () => { if ( !over ) bare(); });
    const ready = Promise.all([load("m", `isle${i}-mask.png`), load("r", `sky-fog-${w}.webp`), ...(sky ? [load("c", `sky-${sky}-${w}.webp`)] : [])])
      .then(() => { since = performance.now(); seen = -1; }, () => console.warn("constellation-course | the clouds could not be loaded"));
    const drift = secs => ((((Date.now() / 1000 / secs) + (i * .618)) % 1) * L);
    const paint = () => {
      if ( over || (v.readyState < 2) || (this.still && (v.currentTime === seen)) ) return;
      if ( v.currentTime !== seen ) {
        g.activeTexture(g.TEXTURE0);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, v);
        if ( seen === -1 ) { box.append(c); v.style.opacity = 0; }
        seen = v.currentTime;
      }
      g.uniform2f(at("o"), drift(ROUND.clouds), drift(ROUND.ring));
      g.uniform1f(at("on"), !since ? 0 : this.still ? 1 : Math.min(1, (performance.now() - since) / 1500));
      if ( rain ) g.uniform1f(at("T"), this.still ? 0 : (Math.floor((performance.now() * .03) + .02) % 480) / 30);   // 30 steps a second, like the sea under it
      g.drawArrays(g.TRIANGLES, 0, 3);
    };
    return {ready, paint, end() { over = true; g.getExtension("WEBGL_lose_context")?.loseContext(); }};
  }

  /**
   * The light on the island. By day only the day picture runs, by night only the other; both run while one gives way.
   * A picture that is still on its way is waited for, so nothing goes black.
   */
  lightIsle(now = false) {
    const I = this.isle;
    if ( !I ) return;
    const s = islandLight(this.hour ?? 12), D = this.clips.get(`isle${I.i}-day`), N = this.clips.get(`isle${I.i}-night`);
    const fetch = w => { if ( !I.lost ) this.half(w).ready.catch(() => { I.lost = true; }); };
    if ( (s.night < .999) && !D ) fetch("day");
    if ( (s.night > .001) && !N ) fetch("night");
    const up = c => !!c && (c.v.readyState >= 3 || !c.v.paused), d = up(D), n = up(N);
    const goal = !n ? 0 : !d ? 1 : s.night, was = I.night ?? goal, k = now || this.still ? goal : was + Math.max(-.025, Math.min(.025, goal - was));
    I.night = k;
    I.dark.style.opacity = k;
    I.dark.style.visibility = k > .001 ? "" : "hidden";
    I.day.style.visibility = k < .999 ? "" : "hidden";
    islandTint(I.tint, ISLES.get(I.i)?.rain ? overcast(s) : s);
    if ( d && (k < .999) ) I.easel.day?.paint();
    if ( n && (k > .001) ) I.easel.night?.paint();
    if ( this.still ) return;
    const run = [[D, d && (k < .999)], [N, n && (k > .001)]];
    for ( const [c, go] of run ) {
      if ( !c || (go === !c.v.paused) ) continue;
      if ( !go ) { c.v.pause(); continue; }
      const o = c === D ? N : D;
      if ( o && !o.v.paused ) c.v.currentTime = o.v.currentTime;
      c.v.play().catch(() => {});
    }
    // both pictures are the same moment of the same sea: the night one is nudged until it keeps step with the day
    if ( D && N && !D.v.paused && !N.v.paused ) {
      let gap = D.v.currentTime - N.v.currentTime;
      gap -= Math.round(gap / 16) * 16;
      N.v.playbackRate = Math.abs(gap) < .03 ? 1 : Math.max(.6, Math.min(1.6, 1 + gap));
    }
  }

  /** The fog rolls in over whatever is there, and lifts again off the open sky. */
  async back() {
    if ( this.phase === "preview" || this.phase === "sky" ) return this.rest("sky");
    this.initFog();
    const ashore = this.phase === "island";
    if ( this.still || !this.gl || !(this.parts || ashore) ) return this.rest("sky", 1);
    const run = ++this.run, f = this.clip("fog"), l = this.clip("lift");
    this.clip("sky", true);
    if ( !(await this.got(run, Promise.all([f.ready, ashore ? null : this.snapshot()]))) ) return;
    f.v.style.opacity = 0;
    this.fogC.hidden = false;
    this.lifting = false;
    this.enter("return");
    await this.play(f);
    if ( !(await this.got(run, l.ready)) ) return;
    this.next = l;
  }

  /** The Antikythera is put away. */
  async close() {
    const run = ++this.run;
    this.closeMenu();
    this.room.classList.remove("on");
    this.host.style.pointerEvents = "none";
    await wait(850);
    if ( run !== this.run ) return;
    this.phase = "off";
    cancelAnimationFrame(this.frame);
    this.frame = null;
    this.sea = 1;
    this.paintHours();
    this.keep();
    this.clear();
    this.host.hidden = true;
    this.shown(false);
  }

  /* -------------------------------------------- */

  /** Wait for something, and say whether it still matters. */
  async got(run, promise) {
    try { await promise; } catch { if ( run === this.run ) this.busy(false); return false; }
    return run === this.run;
  }

  busy(on) {
    if ( on ) this.show();
    this.load.classList.toggle("on", on);
  }

  show() {
    if ( this.host.hidden ) this.shown(true);
    this.host.hidden = false;
    this.host.style.pointerEvents = "";
    this.fit();
    void this.room.offsetWidth;
    this.room.classList.add("on");
    if ( !this.frame ) this.frame = requestAnimationFrame(this.tick);
  }

  enter(phase) {
    this.phase = phase;
    this.live.classList.toggle("sky", (phase === "sky") || (phase === "preview"));
    this.drawBar();
    if ( this.still ) this.draw(performance.now());
  }

  /** Put the live layer back to an empty sky. */
  clear() {
    for ( const e of [this.pole.firstChild, this.body, this.bones] ) e.innerHTML = "";
    this.dust.style.opacity = 0;
    this.hideFigure(false);
    this.parts = null;
    this.name.style.opacity = this.text.style.opacity = 0;
    this.wash.style.opacity = 0;
    this.live.style.opacity = 1;
    this.fogC.hidden = this.words.hidden = true;
    this.fogC.style.transition = "none";
    this.fogC.style.opacity = 1;
    this.next = null;
    this.all.style.opacity = 1;
  }

  /** Under way: let the finished clips go, and have the fog ready for later. */
  settle() {
    this.keep(...(this.phase === "island" ? [`isle${this.course}-day`, `isle${this.course}-night`] : [VOYAGE[this.course]]), "fog", "lift");
    if ( this.still || this.alone ) return;
    this.clip("fog").ready.catch(() => {});
    this.clip("lift").ready.catch(() => {});
    this.initFog();
  }

  /** The fog opens from above the ship outward, and the constellations with it. `k` counts frames of the opening. */
  reveal(k) {
    const r = (((k / 30) - 1.25) / 1.5 * 1.6) + .1, c = x => `${(x * 100).toFixed(1)}%`;
    this.all.parentNode.style.maskImage = r > 2.6 ? "none" : r <= 0 ? "linear-gradient(transparent,transparent)" : `radial-gradient(ellipse 50% 72.2% at 46.9% 29.9%,#000 ${c(Math.max(0, (r - 1) / 1.15))},transparent ${c(r / 1.15)})`;
  }

  /* -------------------------------------------- */
  /*  Every frame                                 */
  /* -------------------------------------------- */

  tick(now) {
    this.frame = requestAnimationFrame(this.tick);
    if ( this.still && this.drawn ) { if ( now - this.drawn < 1000 ) return; }
    else if ( this.drawn && (now - this.drawn < 31) ) return;     // the clips run at 30 frames a second, so more would be wasted
    this.drawn = now;
    this.draw(now);
  }

  draw(now) {
    this.driftHour(now);
    this.driftSea();
    this.lightIsle();
    switch ( this.phase ) {
      case "opening": return this.drawOpening();
      case "sweep": return this.drawSweep(now);
      case "voyage": this.words.hidden = true; return this.drawWords(this.still ? 9 : ((now - this.begun) / 1000) - STARS);
      case "return": return this.drawReturn();
      case "landfall": return this.drawLandfall();
    }
  }

  drawOpening() {
    const v = this.clips.get("opening")?.v;
    if ( !v ) return;
    this.reveal(v.currentTime * 30);
    if ( v.ended || (v.currentTime > v.duration - .02) ) this.toLoop();
  }

  /** The clip has run out exactly where the open sky begins. */
  async toLoop() {
    if ( this.swapping ) return;
    this.swapping = true;
    const run = this.run, c = this.clip("sky", true);
    try {
      if ( !(await this.got(run, c.ready)) ) return;
      await this.play(c);
      if ( run !== this.run ) return;
      this.over(c, 1.4);   // she sails slower in the loop than in the clips before it, so one melts into the other
      this.clear();
      this.reveal(1e3);
      this.enter("sky");
      this.clip("sweep");
      await wait(1500);
      if ( run === this.run ) this.keep("sky", "sweep");
    }
    finally { this.swapping = false; }
  }

  drawSweep(now) {
    const v = this.clips.get("sweep")?.v;
    if ( !v && !this.sailing ) return;
    const t = this.sailing ? (now - this.begun) / 1000 : v.currentTime;
    const k = Math.min(PATH.length - 1, t * 30), i = Math.floor(k), a = PATH[i], b = PATH[Math.min(PATH.length - 1, i + 1)], m = j => a[j] + ((b[j] - a[j]) * (k - i));
    const x = m(0), y = m(1), z = m(2), word = ease(5.2, 6.3, t);
    this.placeFigure(x, y, z);
    this.name.style.top = `${y + 163}px`;
    this.text.style.top = `${424 + (y - 178.6)}px`;
    this.name.style.opacity = ease(5.2, 6.2, t);
    this.text.style.opacity = ease(5.2, 6.4, t);
    this.wash.style.opacity = this.washAt() * word;
    this.wash.style.transform = `translateY(${(y - 178.6) * 2 / 3}px)`;
    this.all.style.opacity = 1 - ease(0, .55, t);
    this.drawWords(t - STARS, true);
    if ( !this.sailing && (t >= REST) && this.next ) this.fadeIntoVoyage(now, t);
  }

  async fadeIntoVoyage(now, t) {
    this.sailing = true;
    this.begun = now - (t * 1000);
    const run = this.run, v = this.next;
    this.next = null;
    await this.play(v);
    if ( run !== this.run ) return;
    this.over(v, 3);
    this.enter("voyage");
    await wait(3100);
    if ( run === this.run ) this.settle();
  }

  drawReturn() {
    const f = this.clips.get("fog")?.v, l = this.clips.get("lift")?.v;
    if ( !this.lifting ) {
      if ( !f ) return;
      this.paintFog(f);
      if ( this.parts ) {
        this.drawFogged();
        this.wash.style.opacity = this.washAt() * (1 - ease(.5, 2.1, f.currentTime));
      }
      if ( (f.currentTime >= 3.39) && this.next ) this.liftFog();
    }
    else if ( l ) {
      this.reveal((l.currentTime * 30) - SHUT);
      if ( l.ended || (l.currentTime > l.duration - .02) ) this.toLoop();
    }
  }

  drawLandfall() {
    const f = this.clips.get("fog")?.v;
    if ( !f ) return;
    if ( !f.ended ) this.paintFog(f);
    if ( this.landed ) return;
    this.drawFogged();
    this.wash.style.opacity = this.washAt() * (1 - ease(.5, 2.1, f.currentTime));
    if ( (f.currentTime >= 3.39) && this.next ) this.clearFog();
  }

  /** The fog is shut: change what lies behind it, and let it thin away. */
  async clearFog() {
    const run = this.run, isle = this.next;
    this.landed = performance.now();
    this.clear();
    this.all.style.opacity = 0;
    this.fogC.hidden = false;
    this.over(isle);
    void this.fogC.offsetWidth;
    this.fogC.style.transition = "opacity 3s ease-in-out";
    this.fogC.style.opacity = 0;
    await wait(3050);
    if ( run !== this.run ) return;
    this.fogC.hidden = true;
    this.fogC.style.transition = "none";
    this.fogC.style.opacity = 1;
    this.enter("island");
    this.settle();
  }

  async liftFog() {
    const run = this.run, l = this.next;
    this.next = null;
    await this.play(l);
    if ( run !== this.run ) return;
    this.over(l);
    this.clear();
    this.reveal(0);
    this.course = -1;
    this.lifting = true;
    this.keep("lift", "sky");
  }

  /* -------------------------------------------- */
  /*  The constellation and its words             */
  /* -------------------------------------------- */

  /** Prepare the great figure of a destination, its name and its text. */
  async setup(i) {
    const K = SKY[i], state = Math.max(1, this.chart.s[i]), [name = "", tale = ""] = this.chart.known[i] ?? [];
    await Promise.all([document.fonts.load('40px "GFS Didot CC"'), this.sow(K)]).catch(() => {});
    this.segs = lines(K);
    this.body.style.color = this.bones.style.color = COLOR[state];
    this.pole.firstChild.innerHTML = `<circle r="260" fill="url(#ha)"/><g fill="#e6f3ff"><path opacity=".34" d="M0 -300L2.6 0 0 96 -2.6 0ZM-330 0L0 2.2 330 0 0 -2.2Z"/><path opacity=".18" transform="rotate(45) scale(.34)" d="M0 -300L2.6 0 0 300 -2.6 0ZM-300 0L0 2.6 300 0 0 -2.6Z"/></g>`;
    this.body.innerHTML = figure(K, "B");
    this.bones.innerHTML = this.segs.map(l => `<path class="ln" d="M${l[0]} ${l[1]}L${l[2]} ${l[3]}"/>`).join("") + K.stars.map(star).join("");
    this.parts = {st: this.bones.querySelectorAll(".st"), ln: this.bones.querySelectorAll(".ln"), fig: this.body.querySelector(".fig"), settled: false};
    this.hideFigure(false);
    this.placeFigure(960, 178.6, 1.55);
    this.name.style.top = "341.6px";
    this.text.style.top = "424px";
    this.wash.style.transform = "";
    this.nameAt = legend(this.name, name.toUpperCase(), {scale: .6666667, dpr: 1, H: 130, PAD: 0, size: 88, ls: .10, seed: 11, tint: TINT[state].map((c, j) => [j / 2, c])});
    this.textAt = legend(this.text, tale, {scale: .6666667, dpr: 1, H: 330});
    this.drawWords(-1, true);
  }

  /** Put the great figure somewhere on the 1920 x 1080 picture. */
  placeFigure(x, y, z) {
    for ( const e of [this.pole.firstChild, this.body, this.bones] ) e.setAttribute("transform", `translate(${x} ${y}) scale(${z})`);
    this.dust.style.transform = `translate(${x - (130 * z)}px,${y - (130 * z)}px) scale(${z * 260 / 403})`;
  }

  hideFigure(hide) {
    for ( const e of [this.pole, this.body, this.bones, this.dust] ) e.style.visibility = hide ? "hidden" : "";
  }

  /** Stars scattered through the figure. */
  async sow(K) {
    const im = new Image();
    im.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="520" height="520" viewBox="-130 -130 260 260"><style>.f{fill:#fff}.e,.k,.h,.l{fill:none;stroke:#000;stroke-width:3}.l{stroke:#fff}.d{fill:#000}</style><g transform="scale(${K.shrink || 1})">${ART[K.art]()}</g></svg>`);
    await im.decode();
    const c = document.createElement("canvas");
    c.width = c.height = 520;
    const x = c.getContext("2d");
    x.drawImage(im, 0, 0);
    const D = x.getImageData(0, 0, 520, 520).data, out = [];
    let s = 9;
    const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for ( let n = 0; (n < 60000) && (out.length < 760); n++ ) {
      const a = R() * 520 | 0, b = R() * 520 | 0, q = ((b * 520) + a) * 4;
      if ( (D[q] > 200) && (D[q + 3] > 200) ) out.push([a * 2, b * 2, .7 + (R() ** 5 * 3.2), R() * 6.28, .7 + (R() * 2.2), R() < .3 ? "#ffe6c4" : "#fff"]);
    }
    this.seeds = out;
  }

  /** Everything here is a function of the seconds since the stars began to draw themselves. */
  drawWords(T, moving = false) {
    const p = this.parts;
    if ( !p ) return;
    const S = this.segs, begun = T >= 0;
    if ( !p.settled ) {
      p.st.forEach((n, j, a) => n.style.opacity = begun ? soft((T - .35 - (j * 1.25 / a.length)) / .35) : 0);
      p.ln.forEach((n, j, a) => {
        const u = begun ? soft((T - .5 - (j * 1.35 / a.length)) / .3) : 0, l = S[j];
        n.setAttribute("d", `M${l[0]} ${l[1]}L${l[0] + ((l[2] - l[0]) * u)} ${l[1] + ((l[3] - l[1]) * u)}`);
        n.style.opacity = u ? .95 : 0;
      });
      p.fig.style.opacity = begun ? .95 * soft((T - 1.7) / .9) : 0;
      this.dust.style.opacity = p.fig.style.opacity;
      p.settled = T > 3;
    }
    this.pole.style.opacity = begun ? soft((T - 1.5) / 1.0) * (.86 + (.14 * Math.sin(T * 1.7))) : 0;
    // once the words have gathered they only drift and glitter, so name and text take turns
    const calm = !moving && !this.still && (T > 7), turn = this.turn = ((this.turn ?? 0) + 1) % 3;
    if ( !calm || (turn === 2) ) this.drawDust(T);
    if ( !calm || (turn === 0) ) this.nameAt(T - .9);
    if ( !calm || (turn === 1) ) this.textAt(T - 1.6);
    if ( !moving ) {
      this.name.style.opacity = this.text.style.opacity = 1;
      this.wash.style.opacity = this.washAt();
      this.all.style.opacity = 0;
    }
  }

  drawDust(T) {
    const x = this.dust.getContext("2d");
    x.clearRect(0, 0, 1040, 1040);
    for ( const d of this.seeds ?? [] ) {
      x.globalAlpha = .10 + (.45 * (Math.max(0, Math.sin((T * d[4]) + d[3])) ** 2));
      x.fillStyle = d[5];
      x.beginPath();
      x.arc(d[0], d[1], d[2], 0, 6.283);
      x.fill();
    }
  }

  washAt() {
    const h = this.hour ?? 0, i = Math.max(1, WASH.findIndex(w => h <= w[0])), [a, x] = WASH[i - 1], [b, y] = WASH[i];
    return x + ((y - x) * (h - a) / (b - a));
  }

  /* -------------------------------------------- */
  /*  Fog over anything                           */
  /* -------------------------------------------- */

  /** The fog clip holds its picture above and its thickness below; this puts the two together. */
  initFog() {
    if ( this.gl !== undefined ) return;
    const g = this.gl = this.fogC.getContext("webgl", {alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true}) ?? null;
    if ( !g ) return;
    this.glaze(g, "precision mediump float;varying vec2 v;uniform sampler2D f;void main(){float y=clamp(v.y,.002,.998)*.5;float A=clamp(texture2D(f,vec2(v.x,y+.5)).g*1.03-.008,0.,1.);gl_FragColor=vec4(texture2D(f,vec2(v.x,y)).rgb*A,A);}");
  }

  /** Ready a canvas to draw a clip through the given shader. */
  glaze(g, paint) {
    const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); return o; }, p = g.createProgram();
    g.attachShader(p, sh(g.VERTEX_SHADER, "attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}"));
    g.attachShader(p, sh(g.FRAGMENT_SHADER, paint));
    g.linkProgram(p);
    g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(g.getAttribLocation(p, "a"), 2, g.FLOAT, false, 0, 0);
    this.canvasTexture(g);
    return p;
  }

  canvasTexture(g) {
    g.bindTexture(g.TEXTURE_2D, g.createTexture());
    for ( const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER] ) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR);
    for ( const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T] ) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
  }

  paintFog(v) {
    const g = this.gl;
    if ( v.readyState < 2 ) return;
    g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, v);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }

  /** A still copy of the great figure, so the fog can take it away piece by piece. */
  async snapshot() {
    this.initFog();
    this.photo = null;
    const group = e => `<g transform="translate(960 178.6) scale(1.55)" style="color:${this.body.style.color}" class="big">${e.innerHTML}</g>`;
    const x = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080"><style>${INK}</style>${DEFS}${group(this.pole.firstChild)}${group(this.body)}${group(this.bones)}</svg>`;
    const im = new Image();
    im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(x);
    try { await im.decode(); this.photo = im; } catch { /* the figure then fades with the fog instead */ }
  }

  /** The figure and words with the fog's shape cut out of them. */
  drawFogged() {
    const q = this.words.getContext("2d"), T = ((performance.now() - this.begun) / 1000) - STARS;
    this.nameAt(T - .9);
    this.textAt(T - 1.6);
    q.globalCompositeOperation = "source-over";
    q.globalAlpha = 1;
    q.clearRect(0, 0, 1280, 720);
    if ( this.photo ) q.drawImage(this.photo, 0, 0, 1280, 720);
    q.globalAlpha = .95;
    q.drawImage(this.dust, (960 - 201.5) * 2 / 3, (178.6 - 201.5) * 2 / 3, 403 * 2 / 3, 403 * 2 / 3);
    q.globalAlpha = 1;
    for ( const c of [this.name, this.text] ) q.drawImage(c, 110 * 2 / 3, parseFloat(c.style.top) * 2 / 3, 1700 * 2 / 3, 1700 * 2 / 3 * c.height / c.width);
    q.globalCompositeOperation = "destination-out";
    q.drawImage(this.fogC, 0, 0);
    this.words.hidden = false;
    this.name.style.opacity = this.text.style.opacity = 0;
    this.hideFigure(true);
  }

  /* -------------------------------------------- */
  /*  Light of the hour                           */
  /* -------------------------------------------- */

  /** Move to an hour of the day (0 to 24). The light drifts there the short way round. */
  setHour(h, now = false) {
    h = ((h % 24) + 24) % 24;
    if ( now || (this.hour === null) ) { this.hour = h; this.aim = null; this.paintHours(); return; }
    let d = ((h - this.hour + 36) % 24) - 12;
    if ( Math.abs(d) < .001 ) return;
    this.aim = {from: this.hour, by: d, at: performance.now(), ms: Math.min(9000, 1500 + (Math.abs(d) * 900))};
  }

  driftHour(now) {
    const a = this.aim;
    if ( !a ) return;
    const u = this.still ? 1 : clamp((now - a.at) / a.ms);
    this.hour = (((a.from + (a.by * soft(u))) % 24) + 24) % 24;
    if ( u >= 1 ) this.aim = null;
    this.paintHours();
  }

  /** The gloom of the Forgotten Sea lies over everything but the islands, which have a light of their own. */
  paintHours() {
    const l = light(this.hour ?? 0), k = this.sea ?? 1;
    paint(this.hours, {...l, lift: l.lift * k, dark: l.dark * k});
  }

  driftSea() {
    const f = this.clips.get("fog")?.v, was = this.sea ?? 1;
    const goal = this.phase === "island" ? 0
      : this.phase === "landfall" ? (this.landed ? 1 - ease(200, 2600, performance.now() - this.landed) : 1)
      : (this.phase === "return") && this.isle && !this.lifting && f ? ease(1, 3, f.currentTime) : 1;
    const k = this.still ? goal : was + Math.max(-.04, Math.min(.04, goal - was));
    if ( k === was ) return;
    this.sea = k;
    this.paintHours();
  }

  /* -------------------------------------------- */
  /*  The chart and the GM's controls             */
  /* -------------------------------------------- */

  /** Stars and lines of every destination this person may see. The figure, name and island wait for the pointer. */
  drawChart() {
    const S = this.chart.s, had = new Map([...this.all.children].map(e => [e.dataset.i, e.dataset.k]));
    this.all.innerHTML = SKY.map((K, i) => {
      if ( !S[i] && !this.gm ) return "";
      const [x, y, z] = K.pos, island = this.chart.known[i]?.[0] || (this.gm ? this.names(i) : "");
      const low = Math.max(...K.stars.map(s => s[1])) + 44;
      return `<g class="c ${S[i] ? "" : "dim"}" data-i="${i}" data-k="${S[i]}" style="color:${COLOR[S[i]]}" transform="translate(${x} ${y}) scale(${z})" ${this.gm ? `tabindex="0" role="button" aria-haspopup="dialog"` : ""} aria-label="${[...new Set([K.n, island])].filter(Boolean).join(", ")}, ${STATES[S[i]]}"><rect class="hit" x="-112" y="-112" width="224" height="224" rx="40"/>${figure(K, i)}${lines(K).map(l => `<path class="ln" opacity=".9" d="M${l[0]} ${l[1]}L${l[2]} ${l[3]}"/>`).join("")}${K.stars.map(star).join("")}<g class="tag" transform="scale(${1 / z})"><text class="nm" y="${low * z}">${K.n}</text>${island === K.n ? "" : `<text class="is" y="${(low * z) + 30}">${island}</text>`}${S[i] ? "" : `<text class="q" y="${(low * z) + 56}">Players do not see this one</text>`}</g></g>`;
    }).join("");
    for ( const e of this.all.children ) {
      if ( had.size && !had.has(e.dataset.i) ) { e.animate([{opacity: 0}, {opacity: 1}], {duration: 2500, easing: "ease"}); }
      if ( !this.gm ) continue;
      const open = ev => { ev.preventDefault(); this.menuAt(e, ev); };
      e.addEventListener("click", open);
      e.addEventListener("keydown", ev => { if ( (ev.key === "Enter") || (ev.key === " ") ) open(ev); });
    }
    this.hold();
  }

  hold() {
    for ( const e of this.all.children ) e.classList.toggle("held", !this.menu.hidden && (Number(e.dataset.i) === this.picked));
  }

  menuAt(e, ev) {
    const r = this.host.getBoundingClientRect(), b = e.getBoundingClientRect();
    this.openMenu(Number(e.dataset.i), (ev.clientX || (b.left + (b.width / 2))) - r.left, (ev.clientY || (b.top + (b.height / 2))) - r.top);
  }

  openMenu(i, x, y) {
    this.picked = i;
    this.menu.hidden = false;
    this.fillMenu();
    const {left = 0, right: edge = 0, bottom = 0} = this.insets?.(this.host) ?? {};
    const w = this.host.clientWidth - edge, h = this.host.clientHeight - bottom, m = this.menu;
    const gap = 60 * this.stage.getBoundingClientRect().width / 1280, right = x + gap;
    m.style.left = `${Math.max(left + 8, right + m.offsetWidth + 8 > w ? x - gap - m.offsetWidth : right)}px`;
    m.style.top = `${Math.max(8, Math.min(h - m.offsetHeight - 8, y - 40))}px`;
    m.querySelector("button")?.focus({preventScroll: true, focusVisible: false});
  }

  closeMenu(refocus = false) {
    this.menu.hidden = true;
    this.hold();
    if ( refocus ) this.all.querySelector(`[data-i="${this.picked}"]`)?.focus();
  }

  fillMenu() {
    const i = this.picked, s = this.chart.s[i], live = this.phase === "sky", at = this.root.activeElement?.dataset?.s;
    this.menu.setAttribute("aria-label", SKY[i].n);
    this.menu.innerHTML = `<h2>${this.names(i)}</h2><p>${this.names(i) === SKY[i].n ? "" : SKY[i].n}</p><div class="set">${STATES.map((n, k) => `<button data-s="${k}" aria-pressed="${k === s}" style="--k:${COLOR[k]}"><i></i>${n}</button>`).join("")}</div><button class="main" ${s && live ? "" : "disabled"} title="${!s ? "Mark it Known first" : live ? "" : "Open the sky for everyone first"}">Set course</button>`;
    this.menu.querySelectorAll("[data-s]").forEach(b => b.addEventListener("click", () => this.act.mark?.(i, Number(b.dataset.s))));
    this.menu.querySelector(".main").addEventListener("click", () => { this.closeMenu(); this.act.sail?.(i); });
    if ( at !== undefined ) this.menu.querySelector(`[data-s="${at}"]`)?.focus({preventScroll: true});
    this.hold();
  }

  drawBar() {
    const alone = this.alone && ["preview", "voyage", "island"].includes(this.phase), close = ["Close", "close"];
    const B = !this.gm ? (alone ? [close] : []) : alone ? [["Show the players", "resume", 1, "Puts the voyage on everyone's screen"], ["Constellations", "stars"], close] : ({
      preview: [["Open it for everyone", "open", 1], ...(this.resumable >= 0 ? [[`${this.ashore ? "Return to" : "Resume the voyage to"} ${this.names(this.resumable)}`, "resume"]] : []), close],
      sky: [close],
      voyage: [["Arrived", "arrive", 1, "Marks it Discovered, and the fog closes in"], ["Turn back", "back", 0, "The fog closes in, and nothing is marked"], close],
      island: [["Constellations", "back", 1, "The fog closes in, and opens on the stars"], close]
    }[this.phase] ?? []);
    if ( !this.fitted ) B.unshift(["Fit to screen", "fit", 0, "Puts the picture back where it was"]);
    this.bar.classList.toggle("bright", this.phase === "preview");
    this.bar.hidden = !B.length;
    this.bar.innerHTML = (alone || (this.phase === "preview") ? "<span>Only you can see this.</span>" : "") + B.map(([t, a, m, h]) => `<button data-a="${a}" class="${m ? "main" : ""}" title="${h ?? ""}">${t}</button>`).join("");
    this.bar.querySelectorAll("button").forEach(b => b.addEventListener("click", () => { if ( b.dataset.a === "fit" ) return this.look({z: 1, x: 0, y: 0}); b.disabled = true; this.act[b.dataset.a]?.(); }));
  }
}
