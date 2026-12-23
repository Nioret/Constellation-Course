/**
 * Constellation Course
 * The GM owns the state of every constellation; any player may set the course (if the GM allows it).
 * Both are world settings, so everyone sees the same chart and it survives a restart.
 */
import { mount } from "./chart-view.mjs";

const ID = "constellation-course";
const SOCKET = `module.${ID}`;
const { ApplicationV2 } = foundry.applications.api;

const isCourse = n => Number.isInteger(n) && (n >= -1) && (n < 18);
const canSteer = () => game.user.isGM || game.settings.get(ID, "playersSteer");

/* -------------------------------------------- */

class ChartWindow extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: ID,
    classes: [ID],
    window: { title: "Constellation Course", icon: "fa-solid fa-ship", resizable: true },
    position: { width: 1200, height: 711 }
  };

  /** The live chart, while the window is open. */
  view = null;

  async _renderHTML() {
    const el = document.createElement("div");
    el.className = "cc-chart";
    return el;
  }

  _replaceHTML(el, content) {
    if ( this.view ) return;   // already drawn; changes arrive through settings
    content.replaceChildren(el);
    const gm = game.user.isGM;
    this.view = mount(el, {
      gm,
      islands: gm ? islands : null,
      state: game.settings.get(ID, "state"),
      course: game.settings.get(ID, "course"),
      canSteer,
      saveState,
      setCourse,
      showPlayers: () => game.socket.emit(SOCKET, { action: "show" })
    });
  }

  _onClose(options) {
    super._onClose(options);
    this.view?.destroy();
    this.view = null;
  }
}

let app = null;
let islands = null;

/** Open the chart, or bring it to the front. */
async function open() {
  if ( game.user.isGM ) islands ??= (await import("./islands.mjs")).islands;
  app ??= new ChartWindow();
  if ( app.rendered ) {
    if ( app.minimized ) await app.maximize();
    app.bringToFront();
    return app;
  }
  // As large as comfortably fits, in the picture's own 16:9 shape
  const width = Math.round(Math.min(1200, window.innerWidth - 80, (window.innerHeight - 120) * 16 / 9));
  await app.render({ force: true, position: { width, height: Math.round(width * 9 / 16) + 36 } });
  return app;
}

let saving = 0;

/** Save the GM's chart. Echoes are ignored until the last of several quick clicks has landed. */
async function saveState(state) {
  saving++;
  try { await game.settings.set(ID, "state", state); }
  catch ( err ) { ui.notifications.error("The chart could not be saved."); throw err; }
  finally { if ( !--saving ) app?.view?.state(game.settings.get(ID, "state")); }
}

/** Players cannot write world settings, so their choice goes through the active GM. */
function setCourse(course) {
  if ( !isCourse(course) || !canSteer() ) return;
  if ( game.user.isGM ) return game.settings.set(ID, "course", course);
  if ( !game.users.activeGM ) return ui.notifications.warn("No GM is online, so only you can see this course.");
  game.socket.emit(SOCKET, { action: "course", course });
}

/* -------------------------------------------- */

Hooks.once("init", () => {
  game.settings.register(ID, "state", {
    scope: "world", config: false, type: Object, default: {},
    onChange: value => { if ( !saving ) app?.view?.state(value); }
  });
  game.settings.register(ID, "course", {
    scope: "world", config: false, type: Number, default: -1,
    onChange: value => app?.view?.course(value)
  });
  game.settings.register(ID, "playersSteer", {
    name: "Players can set the course",
    hint: "Let any player choose the constellation to sail by. The course changes for the whole table.",
    scope: "world", config: true, type: Boolean, default: true,
    onChange: () => app?.view?.state(game.settings.get(ID, "state"))
  });
});

Hooks.once("ready", () => {
  game.modules.get(ID).api = { open };
  game.socket.on(SOCKET, (message, senderId) => {
    const sender = game.users.get(senderId);
    if ( message?.action === "show" ) {
      if ( sender?.isGM && !game.user.isGM ) open();
    }
    else if ( message?.action === "course" ) {
      if ( (game.user === game.users.activeGM) && isCourse(message.course) && game.settings.get(ID, "playersSteer") ) {
        game.settings.set(ID, "course", message.course);
      }
    }
  });
});

// Ship button in the Token controls on the left toolbar
Hooks.on("getSceneControlButtons", controls => {
  const tokens = controls.tokens ?? controls.token;
  if ( !tokens?.tools ) return;
  tokens.tools.constellationCourse = {
    name: "constellationCourse",
    title: "Constellation Course",
    icon: "fa-solid fa-ship",
    order: Object.keys(tokens.tools).length,
    button: true,
    visible: true,
    onChange: () => open()
  };
});
