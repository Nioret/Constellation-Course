/**
 * Constellation Course: the night sky the Antikythera opens, and the voyages under it.
 * Two world settings hold everything, and every screen follows them: the chart (what each destination is to the
 * players) and what the table is looking at right now. Only the GM changes them.
 */
const ID = "constellation-course";
const PATH = `modules/${ID}`;
const {deepClone} = foundry.utils;

let sky = null;        // the layer, once it has been needed
let hasIsle = () => false;
let secrets = null;    // names and texts of all destinations, on the GM's machine only
let away = false;      // this person has put the sky aside on their own screen
let previewing = false;
let draft = null;      // the chart as the GM last left it, while a save is still on its way
let saves = 0;

const get = key => game.settings.get(ID, key);
const chart = () => draft ?? get("chart");

/* -------------------------------------------- */

/** The hour of the day, 0 to 24, from Foundry's world clock, counted the way SmallTime counts it. */
const hour = () => (((game.time.worldTime % 86400) + 86400) % 86400) / 3600;

/** How much of the picture's room Foundry's own buttons and panels take on each side. */
function insets(host) {
  const room = host.getBoundingClientRect();
  const box = e => { const r = e?.getBoundingClientRect(); return r?.width && r.height && (e.checkVisibility?.() !== false) ? r : null; };
  const side = box(document.getElementById("sidebar")), bar = box(document.getElementById("hotbar"));
  const tools = Array.from(document.getElementById("scene-controls")?.querySelectorAll("button") ?? [], box).filter(Boolean);
  const within = (n, most) => Math.max(0, Math.min(most, n));
  return {
    left: tools.length ? within(Math.max(...tools.map(t => t.right)) - room.left + 6, room.width * .25) : 0,
    right: side ? within(room.right - side.left, room.width * .5) : 0,
    bottom: bar && (bar.top > room.top + (room.height * .6)) ? within(room.bottom - bar.top, room.height * .3) : 0
  };
}

/** The scene underneath cannot be seen, so it need not be drawn at full speed. */
let speed = null;
function slowCanvas(on) {
  const ticker = canvas?.app?.ticker;
  if ( !ticker ) return;
  if ( on && (speed === null) ) { speed = ticker.maxFPS; ticker.maxFPS = 10; }
  else if ( !on && (speed !== null) ) { ticker.maxFPS = speed; speed = null; }
}

async function ensure() {
  const gm = game.user.isGM;
  if ( gm ) secrets ??= (await import("./secrets.mjs")).secrets;
  if ( !sky ) {
    const {Sky, hasIsle: has} = await import("./sky.mjs");
    hasIsle = has;
    if ( !sky ) {
      const host = document.createElement("div");
      host.id = `${ID}-sky`;
      host.hidden = true;
      const ui_ = document.getElementById("interface");
      ui_ ? ui_.before(host) : document.body.append(host);
      sky = new Sky(host, {
        videos: `${PATH}/video`, gm, insets,
        still: get("still"),
        names: i => secrets?.[i]?.[0] ?? "",
        shown: slowCanvas,
        view: get("view"),
        saveView: v => game.settings.set(ID, "view", v),
        fail: err => { console.error(`${ID} |`, err); ui.notifications.error(`Constellation Course: ${err.message}.`); },
        act: {
          mark, sail,
          open: () => show({open: true, course: -1, how: "open"}),
          resume: () => show({...get("now"), open: true, how: "resume"}),
          back: () => show({open: true, course: -1, how: "back"}),
          arrive,
          stars: () => { sky.alone = false; const now = get("now"); return sky.preview(now.course, 1, now.ashore); },
          close: () => previewing ? putAside() : show({open: false, course: ["voyage", "landfall", "island"].includes(sky.phase) ? get("now").course : -1, ashore: ["landfall", "island"].includes(sky.phase), how: "close"})
        }
      });
      const side = document.getElementById("sidebar");
      if ( side ) new ResizeObserver(() => sky.fit()).observe(side);
    }
  }
  sky.setChart(chart());
  sky.setHour(hour(), sky.phase === "off");
  return sky;
}

/* -------------------------------------------- */
/*  The GM's doing                              */
/* -------------------------------------------- */

const show = now => game.settings.set(ID, "now", {ashore: false, ...now, at: Date.now()});

/** Change what a destination is to the players. A known one brings its name and text along; an uncharted one takes them away. */
async function mark(i, state) {
  const c = deepClone(chart());
  c.s = Array.from({length: 18}, (_, j) => Number(c.s?.[j]) || 0);
  c.known ??= {};
  c.s[i] = state;
  if ( state ) c.known[i] = secrets[i];
  else delete c.known[i];
  draft = c;
  saves++;
  sky?.setChart(c);
  try { await game.settings.set(ID, "chart", c); }
  finally { if ( !--saves ) { draft = null; sky?.setChart(get("chart")); } }
}

function sail(i) {
  if ( chart().s?.[i] ) return show({open: true, course: i, how: "sail"});
}

async function arrive() {
  const i = get("now").course;
  if ( (i >= 0) && (chart().s?.[i] < 2) ) await mark(i, 2);
  if ( hasIsle(i) ) return show({open: true, course: i, ashore: true, how: "arrive"});
  return show({open: true, course: -1, how: "back"});
}

/* -------------------------------------------- */
/*  Every screen                                */
/* -------------------------------------------- */

/** Follow the table. `fresh` is for someone who has just loaded the page or come back to the sky. */
async function follow(now, fresh = false) {
  if ( !now.open ) {
    away = false;
    if ( sky && !previewing ) await sky.close();
    return;
  }
  if ( now.how === "open" && !fresh ) away = false;
  if ( away ) return;
  previewing = false;
  await ensure();
  sky.alone = false;
  const under = s => now.course < 0 ? sky.rest("sky") : now.ashore ? sky.island(now.course, s) : sky.voyage(now.course, s);
  if ( fresh ) return under(0);
  switch ( now.how ) {
    case "open": return sky.open();
    case "sail": return sky.sail(now.course);
    case "arrive": return sky.arrive(now.course);
    case "back": return sky.back();
    default: return under(1);
  }
}

function putAside() {
  previewing = false;
  return sky?.close();
}

/**
 * The button. While the sky is open, it hides or brings back your own view of it. While it is closed, it opens where the
 * table left off, on your own screen only: the voyage under way, or else the constellations.
 */
async function use() {
  const now = get("now");
  if ( now.open ) {
    away = !away;
    return away ? sky?.close() : follow(now, true);
  }
  if ( previewing ) return putAside();
  previewing = true;
  await ensure();
  if ( !previewing || get("now").open ) return;   // the table's sky opened, or the button was pressed again, while this was loading
  const sailing = (now.course >= 0) && (chart().s?.[now.course] > 0);
  sky.alone = sailing || !game.user.isGM;
  return !sailing ? sky.preview() : now.ashore ? sky.island(now.course) : sky.voyage(now.course);
}

/* -------------------------------------------- */

Hooks.once("init", () => {
  game.settings.register(ID, "chart", {
    scope: "world", config: false, type: Object, default: {s: Array(18).fill(0), known: {}},
    onChange: c => { if ( !saves ) sky?.setChart(c); }
  });
  game.settings.register(ID, "now", {
    scope: "world", config: false, type: Object, default: {open: false, course: -1, how: "close", at: 0},
    onChange: now => follow(now)
  });
  game.settings.register(ID, "view", {scope: "client", config: false, type: Object, default: {z: 1, x: 0, y: 0}});
  game.settings.register(ID, "still", {
    name: "Still pictures",
    hint: "For slow computers. Shows still pictures instead of moving ones, on this computer only.",
    scope: "client", config: true, type: Boolean, default: false, requiresReload: true
  });
});

Hooks.once("ready", () => {
  game.modules.get(ID).api = {use};
  const now = get("now");
  if ( now.open ) follow(now, true);
});

Hooks.on("updateWorldTime", () => sky?.setHour(hour(), sky.phase === "off"));
Hooks.on("collapseSidebar", () => sky?.fit());
Hooks.on("renderSceneControls", () => sky?.fit());

// The button in the Token controls, on the left
Hooks.on("getSceneControlButtons", controls => {
  const tools = controls.tokens?.tools;
  if ( !tools ) return;
  tools.constellationCourse = {
    name: "constellationCourse", title: "Constellation Course", icon: "fa-solid fa-ship",
    order: Object.keys(tools).length, button: true, visible: true,
    onChange: () => use()
  };
});
