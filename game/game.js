// The Rise of the Puffy King: a pufferfish game.
// Keyboard: arrow keys move (8 directions), space jabs the sword, B fires a bomb (boss level only),
// Enter continues after a win or loss, F toggles full screen.
// Touch (iPad): press and hold to swim towards your finger, tap to jab towards where you tapped, bomb button on the boss level,
// tap to continue after a win or loss.
// The arena is a fixed 1600x1200 (4:3) and is scaled to fit the window, letterboxed.
"use strict";

const W = 1600, H = 1200;
const INK = "#1c1a1f";

// ---- tuning -------------------------------------------------------------------------------
const PLAYER = { size: 190, radius: 62, speed: 320, health: 3 };
const ENEMY = { size: 160, radius: 52, health: 3, wanderSpeed: 150, chaseSpeed: 105 };
const SPIKE = { every: 3.0, speed: 460 };
const SWORD = { rest: 34, jab: 95, out: 0.07, hold: 0.06, back: 0.12, cooldown: 0.12 };
const KNOCKBACK = 520;       // speed given to a fish hit by the sword (px/s), decays quickly
const FLOAT_SPEED = 110;     // dead fish rise at this speed (px/s)
const HURT_TIME = 1.0;       // player can't be hurt again for this long after a hit (s)
const BOSS = { size: 360, radius: 118, health: 20, speed: 85, spikeEvery: 2.0, spread: 0.35, knockback: 0.3 };
const BOMB = { count: 3, speed: 560, range: 750, blast: 170, damage: 3 };
const TOUCH = { tapTime: 0.25, tapMove: 25, holdTime: 0.15 }; // a tap is short and still; a hold steers
const FOLLOW_TURN = 0.1;     // followers turn one step (45 degrees) at a time, this many seconds per step
// Puffer-uppers: every few seconds stop, puff up and fire spikes all round, then shrink back.
const PUFF = { every: 4.0, grow: 0.25, hold: 0.35, shrink: 0.25, scale: 1.45, spikes: 8 };
// Sneaky shooters: keep their distance and aim their spikes at you.
const SNIPER = { speed: 120, near: 450, far: 750, every: 3.0 };
// World 2 boss: the mother pufferfish puffs up (12 spikes) and lets out small fish.
const MOTHER = { size: 430, radius: 140, health: 20, speed: 70, puffEvery: 3.5, spikes: 12, spawnEvery: 6.0, maxBabies: 4 };
const BABY = { size: 100, radius: 33, health: 1, speed: 140 };
// World 3, sea caves: stalactites hang from the roof; now and then one shakes, then falls, hurting whatever it hits
// (you or any fish, bosses too). It shatters on the floor and grows back.
const STALACTITE = { xs: [230, 440, 660, 880, 1100, 1320, 1490], top: 52, len: [120, 175], width: [52, 70],
                     every: [2.0, 4.0], shake: 0.9, gravity: 2200, regrow: 5, floor: H - 70, damage: 1 };
// Darters: swim about for 2 s, stop and face you for a moment, dart at you, and fire a spike at you.
const DARTER = { swim: 2.0, aim: 0.3, dart: 0.4, dartSpeed: 700, speed: 140 };
// World 3 boss: fires a spike at where you'll be (from the way you're swimming), then 1 s later 8 spikes, one
// after another, starting at the top and going clockwise. Then a rest, and again.
const SEER = { size: 400, radius: 130, health: 20, speed: 75, ringAfter: 1.0, ringGap: 0.2, rest: 1.6 };
// Beating a boss gives you an extra heart for the rest of the game: a big heart appears with lines round it,
// then flies up to the hearts in the top bar. Times in seconds.
const REWARD = { pop: 0.45, shine: 1.3, fly: 0.7, size: 3.2 };
const REWARD_DONE = REWARD.shine + REWARD.fly + 0.25; // the "World complete" message waits for this
// Hearts you have at the start of a level: 3, plus 1 for each boss before it.
const heartsAt = (level) => PLAYER.health + LEVELS.slice(0, level - 1).filter((l) => l.enemies.some((e) => BOSS_STYLES.includes(e.style))).length;
// Points for killing each kind of fish: 5 for the easiest, 5 more for each harder kind, 50 for a boss.
const POINTS = { wander: 5, baby: 5, chase: 10, puff: 15, sniper: 20, darter: 25, boss: 50, mother: 50, seer: 50 };
// Hearts dropped by killed fish (not bosses): picked up by swimming over them, up to the maximum.
const HEARTS = { dropChance: 0.25, life: 8, blink: 2 };

// Levels, grouped into worlds of 3 levels + a boss. Enemy styles: "wander" (doesn't follow you), "chase" (follows
// you), "puff" (puffer-upper), "sniper" (sneaky shooter), "boss" (world 1 boss), "mother" (world 2 boss).
const LEVELS = [
  { world: 1, enemies: [ // 2 enemies, neither follows you
    { x: 250, y: 220, style: "wander", dir: 0 },
    { x: 1350, y: 980, style: "wander", dir: 4 },
  ] },
  { world: 1, enemies: [ // 3 enemies, 1 follows you
    { x: 250, y: 220, style: "wander", dir: 0 },
    { x: 1350, y: 220, style: "wander", dir: 4 },
    { x: 800, y: 160, style: "chase" },
  ] },
  { world: 1, enemies: [ // 4 enemies, 2 follow you
    { x: 250, y: 220, style: "wander", dir: 0 },
    { x: 1350, y: 980, style: "wander", dir: 4 },
    { x: 1350, y: 220, style: "chase" },
    { x: 250, y: 980, style: "chase" },
  ] },
  { world: 1, enemies: [ // the boss (bombs only on boss levels)
    { x: 1200, y: 330, style: "boss" },
  ] },
  { world: 2, enemies: [ // by the sea bed: more followers, puffer-uppers and sneaky shooters
    { x: 250, y: 220, style: "wander", dir: 0 },
    { x: 1350, y: 220, style: "chase" },
    { x: 1300, y: 880, style: "puff", dir: 4 },
  ] },
  { world: 2, enemies: [
    { x: 250, y: 220, style: "wander", dir: 0 },
    { x: 1350, y: 220, style: "chase" },
    { x: 250, y: 880, style: "chase" },
    { x: 1350, y: 880, style: "sniper" },
  ] },
  { world: 2, enemies: [
    { x: 250, y: 220, style: "chase" },
    { x: 1350, y: 220, style: "chase" },
    { x: 800, y: 140, style: "chase" },
    { x: 250, y: 880, style: "puff", dir: 0 },
    { x: 1350, y: 880, style: "sniper" },
  ] },
  { world: 2, enemies: [ // the mother pufferfish
    { x: 1150, y: 380, style: "mother" },
  ] },
  { world: 3, stalactites: true, enemies: [ // sea caves: falling stalactites, and darters
    { x: 250, y: 300, style: "wander", dir: 0 },
    { x: 1350, y: 300, style: "chase" },
    { x: 1300, y: 900, style: "darter", dir: 4 },
  ] },
  { world: 3, stalactites: true, enemies: [
    { x: 250, y: 300, style: "chase" },
    { x: 1350, y: 300, style: "darter", dir: 4 },
    { x: 250, y: 900, style: "darter", dir: 0 },
    { x: 1350, y: 900, style: "sniper" },
  ] },
  { world: 3, stalactites: true, enemies: [
    { x: 250, y: 300, style: "chase" },
    { x: 1350, y: 300, style: "chase" },
    { x: 800, y: 250, style: "darter", dir: 2 },
    { x: 250, y: 900, style: "darter", dir: 0 },
    { x: 1350, y: 900, style: "puff", dir: 4 },
  ] },
  { world: 3, stalactites: true, enemies: [ // the cave boss
    { x: 1150, y: 420, style: "seer" },
  ] },
];
const BOSS_STYLES = ["boss", "mother", "seer"];
// Each type of enemy has its own colour: [hue shift in degrees, saturation] applied to the mustard angry fish.
// The player keeps the original colours. Cyan and blue-green are avoided, as they vanish into the water.
const COLOURS = {
  wander: [-32, 1.7],   // orange
  chase: [-50, 2.2],    // red
  puff: [170, 1.6],     // blue
  sniper: [75, 1.5],    // green
  boss: [-105, 1.6],    // magenta
  mother: [-145, 1.6],  // violet
  baby: [-145, 1.6],    // violet, like their mother
  darter: [0, 0.12, 1.12], // pale, like a real cave fish
  seer: [-20, 0.35, 0.62], // dark slate
};
const FOLLOWERS = ["chase", "boss", "mother", "baby", "seer"];
const isBossLevel = (level) => LEVELS[level - 1].enemies.some((e) => BOSS_STYLES.includes(e.style));
const worldOf = (level) => LEVELS[level - 1].world;
// e.g. "2-3": world 2, its third level
const levelName = (level) => `${worldOf(level)}-${LEVELS.slice(0, level).filter((l) => l.world === worldOf(level)).length}`;

// 8 directions, clockwise from right (screen y points down).
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]
  .map(([x, y]) => { const l = Math.hypot(x, y); return [x / l, y / l]; });

// ---- canvas and scaling -------------------------------------------------------------------
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
let scale = 1, dpr = 1;

function resize() {
  dpr = window.devicePixelRatio || 1;
  scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${W * scale}px`;
  canvas.style.height = `${H * scale}px`;
  canvas.width = Math.round(W * scale * dpr);
  canvas.height = Math.round(H * scale * dpr);
  prerenderBackground();
}
window.addEventListener("resize", resize);

// ---- art ----------------------------------------------------------------------------------
// SVGs are drawn once into offscreen canvases at a good resolution, so they stay sharp in every
// browser (Safari otherwise rasterises an SVG at its small intrinsic size).
const art = {};
const ART_ASPECT = 1170 / 1370; // the fish drawings' height / width

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`could not load ${src}`));
    img.src = src;
  });
}

function rasterise(img, w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d").drawImage(img, 0, 0, w, h);
  return c;
}

// Rotate the hue of every pixel (the same matrix as SVG's feColorMatrix hueRotate), then scale its saturation.
// The red crosses of a dead fish are left red.
function hueRotate(c, deg, sat = 1, bright = 1) {
  const g = c.getContext("2d");
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data;
  const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
  const m = [
    0.213 + cs * 0.787 - sn * 0.213, 0.715 - cs * 0.715 - sn * 0.715, 0.072 - cs * 0.072 + sn * 0.928,
    0.213 - cs * 0.213 + sn * 0.143, 0.715 + cs * 0.285 + sn * 0.140, 0.072 - cs * 0.072 - sn * 0.283,
    0.213 - cs * 0.213 - sn * 0.787, 0.715 - cs * 0.715 + sn * 0.715, 0.072 + cs * 0.928 + sn * 0.072,
  ];
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    if (r > 150 && gg < 110 && b < 110) continue; // red cross
    const nr = m[0] * r + m[1] * gg + m[2] * b;
    const ng = m[3] * r + m[4] * gg + m[5] * b;
    const nb = m[6] * r + m[7] * gg + m[8] * b;
    const l = 0.213 * nr + 0.715 * ng + 0.072 * nb;
    d[i] = (l + (nr - l) * sat) * bright;
    d[i + 1] = (l + (ng - l) * sat) * bright;
    d[i + 2] = (l + (nb - l) * sat) * bright;
  }
  g.putImageData(im, 0, 0);
  return c;
}

const bgImgs = {};       // world -> background SVG image
const backgrounds = {};  // world -> background drawn at the canvas size
function prerenderBackground() {
  for (const w in bgImgs) backgrounds[w] = rasterise(bgImgs[w], canvas.width, canvas.height);
}

async function loadArt() {
  const [fish, angry, dead, water, seabed, seacave] = await Promise.all([
    loadImage("../art/pufferfish.svg"),
    loadImage("../art/pufferfish_angry.svg"),
    loadImage("../art/pufferfish_dead.svg"),
    loadImage("../art/background/water.svg"),
    loadImage("../art/background/seabed.svg"),
    loadImage("../art/background/seacave.svg"),
  ]);
  const px = 512; // offscreen width for fish sprites
  art.fish = rasterise(fish, px, Math.round(px * ART_ASPECT));
  art.angry = rasterise(angry, px, Math.round(px * ART_ASPECT));
  art.dead = rasterise(dead, px, Math.round(px * ART_ASPECT));
  // each enemy type is the angry fish in its own colour (bosses drawn larger, as they're bigger on screen)
  for (const [style, [deg, sat, bright]] of Object.entries(COLOURS)) {
    const w = BOSS_STYLES.includes(style) ? 1024 : px, h = Math.round(w * ART_ASPECT);
    art[style] = [hueRotate(rasterise(angry, w, h), deg, sat, bright), hueRotate(rasterise(dead, w, h), deg, sat, bright)];
  }
  bgImgs[1] = water;
  bgImgs[2] = seabed;
  bgImgs[3] = seacave;
  prerenderBackground();
}

// ---- input --------------------------------------------------------------------------------
const keys = new Set();
let jabPressed = false, bombPressed = false;
let jabAt = null; // touch: the point tapped, which the jab aims at (keyboard jabs go the way you're facing)
window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
  if (e.key === " " && !e.repeat) jabPressed = true;
  if ((e.key === "b" || e.key === "B") && !e.repeat) bombPressed = true;
  if (state.screen === "title") {
    if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); startGame(); }
    if ((e.key === "f" || e.key === "F") && !e.repeat) toggleFullscreen();
    return;
  }
  if (e.key === "Enter" && canAdvance()) advance();
  if ((e.key === "s" || e.key === "S") && state.over === "lose" && canAdvance()) skipLevel();
  if ((e.key === "f" || e.key === "F") && !e.repeat) toggleFullscreen();
  keys.add(e.key);
});
window.addEventListener("keyup", (e) => keys.delete(e.key));
window.addEventListener("blur", () => keys.clear());

// After a win, the next level (back to level 1 after the last); after a loss, the same level again.
function advance() {
  if (state.over === "win") state.scoreAtStart = state.score; // keep the points you won
  if (state.over === "win" && state.level >= LEVELS.length) { state.maxHealth = PLAYER.health; state.scoreAtStart = 0; } // a new game
  if (state.over === "win") startLevel(state.level % LEVELS.length + 1);
  else startLevel(state.level);
}
// From the opening screen: a new game.
function startGame() {
  state.maxHealth = PLAYER.health;
  state.scoreAtStart = 0;
  jabPressed = bombPressed = false;
  startLevel(1);
}

// After losing you can skip the level instead of trying again. Skipping a boss gives no extra heart; skipping the
// last level starts a new game.
function skipLevel() {
  if (state.level >= LEVELS.length) { state.maxHealth = PLAYER.health; state.scoreAtStart = 0; startLevel(1); }
  else startLevel(state.level + 1);
}
// The buttons on the "Oh no!" screen.
const LOSE_BUTTONS = {
  retry: { x: W / 2 - 195, y: H / 2 + 200, w: 350, h: 110, label: "Try again" },
  skip: { x: W / 2 + 195, y: H / 2 + 200, w: 350, h: 110, label: "Skip level" },
};
const onButton = (b, x, y) => Math.abs(x - b.x) < b.w / 2 && Math.abs(y - b.y) < b.h / 2;
// Wait for the message (after any heart animation) before going on.
const canAdvance = () => state.over && state.overTime > state.msgDelay + 0.6;

// Touch controls, two schemes (the old one kept behind a flag: add ?controls=tap or #controls=tap to the address):
//   "joypad" (default): a joypad bottom left to swim, a sword button bottom right, and the bomb button to its left
//            on boss levels. Several fingers at once.
//   "tap":   press and hold to swim towards the finger; a quick tap jabs the sword towards the tapped spot.
let controls = /controls=tap/.test(location.search + location.hash) ? "tap" : "joypad";
const BOMB_BUTTON = { x: 1480, y: 1080, r: 80 };  // "tap" scheme
const JOYPAD = { x: 210, y: 990, r: 130, knob: 62, grab: 250, dead: 28 };
const SWORD_BUTTON = { x: 1465, y: 1065, r: 100 };
const PAD_BOMB_BUTTON = { x: 1275, y: 1095, r: 72 };
const touch = { id: null, t0: 0, x0: 0, y0: 0, x: 0, y: 0, steering: false };
const pad = { id: null, dx: 0, dy: 0 };   // the finger on the joypad, as an offset from its centre
const pressed = { sword: 0, bomb: 0 };     // button flash after a press (s)
// Show the touch controls from the start on touch screens (an iPad reports touch points; a Mac doesn't), and on
// any device once its screen has been touched.
// Android tablets in "desktop site" mode can hide some of these, so several are checked; #touch in the address
// forces them on.
const looksTouch = () =>
  navigator.maxTouchPoints > 0 || "ontouchstart" in window ||
  matchMedia("(pointer: coarse)").matches || matchMedia("(any-pointer: coarse)").matches ||
  /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || /[#&?]touch\b/.test(location.href);
let touchUI = looksTouch();
// Any touch anywhere on the page also switches them on (the canvas sees pointer events; this catches the rest).
window.addEventListener("touchstart", () => { touchUI = true; }, { passive: true, capture: true });
const inside = (x, y, b, r = b.r) => Math.hypot(x - b.x, y - b.y) < r;

function toArena(e) {
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale];
}

canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (e.pointerType === "touch" || e.pointerType === "pen") touchUI = true;
  if (state.screen === "title") { startGame(); return; } // a tap anywhere (or on Play) starts
  if (state.over) {
    if (!canAdvance()) return;
    if (state.over === "win") { advance(); return; }
    const [x, y] = toArena(e); // losing: only the buttons do anything, so a stray tap doesn't
    if (onButton(LOSE_BUTTONS.retry, x, y)) advance();
    else if (onButton(LOSE_BUTTONS.skip, x, y)) skipLevel();
    return;
  }
  const [x, y] = toArena(e);
  if (controls === "joypad") {
    if (inside(x, y, SWORD_BUTTON, SWORD_BUTTON.r * 1.25)) { jabPressed = true; pressed.sword = 0.15; return; }
    if (state.bombs > 0 && inside(x, y, PAD_BOMB_BUTTON, PAD_BOMB_BUTTON.r * 1.2)) { bombPressed = true; pressed.bomb = 0.15; return; }
    if (pad.id === null && inside(x, y, JOYPAD, JOYPAD.grab)) {
      Object.assign(pad, { id: e.pointerId, dx: x - JOYPAD.x, dy: y - JOYPAD.y });
      canvas.setPointerCapture?.(e.pointerId);
    }
    return;
  }
  if (state.bombs > 0 && Math.hypot(x - BOMB_BUTTON.x, y - BOMB_BUTTON.y) < BOMB_BUTTON.r) {
    bombPressed = true;
    return;
  }
  if (touch.id !== null) return; // one steering finger at a time
  Object.assign(touch, { id: e.pointerId, t0: performance.now() / 1000, x0: x, y0: y, x, y, steering: false });
  canvas.setPointerCapture?.(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId === pad.id) {
    const [x, y] = toArena(e);
    pad.dx = x - JOYPAD.x; pad.dy = y - JOYPAD.y;
    return;
  }
  if (e.pointerId !== touch.id) return;
  [touch.x, touch.y] = toArena(e);
  if (Math.hypot(touch.x - touch.x0, touch.y - touch.y0) > TOUCH.tapMove) touch.steering = true;
});
function endTouch(e) {
  if (e.pointerId === pad.id) { pad.id = null; pad.dx = pad.dy = 0; return; }
  if (e.pointerId !== touch.id) return;
  const held = performance.now() / 1000 - touch.t0;
  if (!touch.steering && held < TOUCH.tapTime) { jabPressed = true; jabAt = [touch.x0, touch.y0]; }
  touch.id = null;
  touch.steering = false;
}
canvas.addEventListener("pointerup", endTouch);
canvas.addEventListener("pointercancel", endTouch);

// Which way the joypad is pushed, as one of the 8 directions ([dx, dy] with each -1, 0 or 1), or null.
function joypadDir() {
  if (pad.id === null || Math.hypot(pad.dx, pad.dy) < JOYPAD.dead) return null;
  const d = DIRS[((Math.round(Math.atan2(pad.dy, pad.dx) / (Math.PI / 4)) % 8) + 8) % 8];
  return [Math.round(d[0]), Math.round(d[1])];
}

// Where the touch is steering the player, if anywhere ("tap" scheme).
function touchTarget() {
  if (touch.id === null) return null;
  if (!touch.steering && performance.now() / 1000 - touch.t0 < TOUCH.holdTime) return null;
  return [touch.x, touch.y];
}

function toggleFullscreen() {
  const el = document.documentElement;
  if (document.fullscreenElement || document.webkitFullscreenElement) {
    (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  } else {
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) req.call(el);
  }
}

// ---- game state ---------------------------------------------------------------------------
const state = { level: 1, player: null, enemies: [], spikes: [], bombs: 0, flying: [], booms: [], pickups: [], stalactites: [], shards: [],
                over: null, overTime: 0, maxHealth: PLAYER.health, reward: null, msgDelay: 0,
                score: 0, scoreAtStart: 0, popups: [], best: loadBest(), screen: "title", titleT: 0 };

function makeFish(x, y, size, radius, health) {
  return {
    x, y, size, radius, health, maxHealth: health, baseSize: size, baseRadius: radius,
    vx: 0, vy: 0,        // knockback velocity (decays)
    dir: [-1, 0],        // facing / movement direction (unit vector)
    flip: false,         // true = drawn facing right (the art faces left)
    dead: false, flash: 0,
  };
}

// Your best score, kept on this device.
function loadBest() {
  try { return Number(localStorage.getItem("pufferfish-best")) || 0; } catch { return 0; }
}
function saveBest() {
  if (state.score <= state.best) return;
  state.best = state.score;
  try { localStorage.setItem("pufferfish-best", String(state.best)); } catch { /* private browsing */ }
}

function startLevel(level = state.level) {
  state.screen = "play";
  state.level = level;
  state.score = state.scoreAtStart; // trying again or skipping goes back to the score at the start of the level
  state.popups = [];
  state.player = makeFish(W / 2, H / 2 + 150, PLAYER.size, PLAYER.radius, state.maxHealth);
  state.player.dir = [1, 0]; state.player.flip = true;
  state.player.sword = { t: -1, hit: new Set(), cooldown: 0 };
  state.player.hurt = 0;
  state.enemies = LEVELS[level - 1].enemies.map(makeEnemy);
  state.spikes = [];
  state.bombs = isBossLevel(level) ? BOMB.count : 0;
  state.flying = [];
  state.booms = [];
  state.pickups = [];
  state.shards = [];
  state.reward = null;
  state.msgDelay = 0;
  state.stalactites = LEVELS[level - 1].stalactites ? STALACTITE.xs.map((x, i) => ({
    x, len: lerp(STALACTITE.len, (i * 0.37) % 1), w: lerp(STALACTITE.width, (i * 0.61) % 1),
    mode: "hang", t: 0, drop: 0, vy: 0, grow: 1, hit: new Set(),
  })) : [];
  state.stalIn = 2.5;
  state.over = null;
}

const lerp = ([a, b], f) => a + (b - a) * f;
const rand = ([a, b]) => a + (b - a) * Math.random();

function makeEnemy(e, i = 0) {
  const stats = {
    seer: [SEER.size, SEER.radius, SEER.health],
    boss: [BOSS.size, BOSS.radius, BOSS.health],
    mother: [MOTHER.size, MOTHER.radius, MOTHER.health],
    baby: [BABY.size, BABY.radius, BABY.health],
  }[e.style] || [ENEMY.size, ENEMY.radius, ENEMY.health];
  const f = makeFish(e.x, e.y, ...stats);
  f.style = e.style;
  f.dirIndex = e.dir ?? 4;
  f.dir = DIRS[f.dirIndex];
  f.turnIn = 1 + Math.random() * 1.5; // wanderers: time to the next turn
  f.turnStep = 0;                     // followers: time to the next 45-degree step
  f.shootIn = 1.0 + i * 0.6;          // staggered so they don't all fire together
  f.puff = -1;                        // time into a puff (-1 = not puffing)
  f.puffIn = 2.0 + i * 0.7;
  f.spawnIn = 3.0;                    // mother: time to the next small fish
  f.phase = "swim";                   // darter: swim -> aim -> dart
  f.phaseT = DARTER.swim * (0.5 + 0.25 * i);
  f.cycle = -1.5;                     // seer: time into its attack (starts after a short wait)
  return f;
}

// Direction index (0-7) from a fish towards a point.
function dirIndexTo(f, x, y) {
  return ((Math.round(Math.atan2(y - f.y, x - f.x) / (Math.PI / 4)) % 8) + 8) % 8;
}

// Followers turn one 45-degree step at a time (FOLLOW_TURN seconds per step) towards a direction:
// e.g. left, left-down, down, down-right... the shorter way round.
function turnTowards(e, target, dt) {
  e.turnStep -= dt;
  if (e.dirIndex === target) { e.turnStep = Math.max(0, e.turnStep); return; }
  if (e.turnStep > 1e-6) return;
  const diff = (target - e.dirIndex + 8) % 8;
  e.dirIndex = (e.dirIndex + (diff < 4 ? 1 : 7)) % 8;
  e.turnStep += FOLLOW_TURN; // keep the remainder, so steps are FOLLOW_TURN apart on average
  if (e.turnStep < 0) e.turnStep = FOLLOW_TURN;
}

// A hit follower is turned around (and has to turn back step by step).
function turnAround(e) {
  if (e.style !== "chase" && e.style !== "baby") return;
  e.dirIndex = (e.dirIndex + 4) % 8;
  e.dir = DIRS[e.dirIndex];
  e.turnStep = FOLLOW_TURN;
}

function kill(e) {
  e.dead = true;
  const pts = POINTS[e.style] ?? 5;
  state.score += pts;
  saveBest();
  state.popups.push({ x: e.x, y: e.y - e.radius * 0.6, t: 0, text: `+${pts}`, big: BOSS_STYLES.includes(e.style) });
  e.puff = -1; e.size = e.baseSize; e.radius = e.baseRadius;
  if (!BOSS_STYLES.includes(e.style) && Math.random() < HEARTS.dropChance) state.pickups.push({ x: e.x, y: e.y, t: 0 });
}

function puffScale(e, grow, hold, shrink) {
  const t = e.puff;
  if (t < grow) return 1 + (PUFF.scale - 1) * t / grow;
  if (t < grow + hold) return PUFF.scale;
  return 1 + (PUFF.scale - 1) * Math.max(0, 1 - (t - grow - hold) / shrink);
}

// The angle to fire a spike from fish e so that it meets the player, if the player keeps swimming the same way.
function leadAngle(e, p) {
  const [vx, vy] = p.move || [0, 0];
  let a = Math.atan2(p.y - e.y, p.x - e.x);
  // The spike starts at the edge of the fish, in the direction it's fired, so the start point depends on the
  // answer: repeat until they agree.
  for (let k = 0; k < 6; k++) {
    const ox = e.x + Math.cos(a) * (e.radius + 20), oy = e.y + Math.sin(a) * (e.radius + 20);
    const rx = p.x - ox, ry = p.y - oy;
    // |r + v t| = speed * t  ->  (v.v - s^2) t^2 + 2 (r.v) t + r.r = 0
    const A = vx * vx + vy * vy - SPIKE.speed * SPIKE.speed, B = 2 * (rx * vx + ry * vy), C = rx * rx + ry * ry;
    const disc = B * B - 4 * A * C;
    if (disc < 0 || A === 0) return a;
    const ts = [(-B - Math.sqrt(disc)) / (2 * A), (-B + Math.sqrt(disc)) / (2 * A)].filter((t) => t > 0);
    if (!ts.length) return a;
    const t = Math.min(...ts);
    a = Math.atan2(ry + vy * t, rx + vx * t);
  }
  return a;
}

function fireSpike(e, angle) {
  const ux = Math.cos(angle), uy = Math.sin(angle);
  state.spikes.push({ x: e.x + ux * (e.radius + 20), y: e.y + uy * (e.radius + 20), vx: ux * SPIKE.speed, vy: uy * SPIKE.speed });
}

// ---- update -------------------------------------------------------------------------------
function update(dt) {
  if (state.screen === "title") { state.titleT += dt; return; }
  const p = state.player;

  if (!state.over) {
    // player movement
    let dx = 0, dy = 0;
    if (keys.has("ArrowLeft")) dx -= 1;
    if (keys.has("ArrowRight")) dx += 1;
    if (keys.has("ArrowUp")) dy -= 1;
    if (keys.has("ArrowDown")) dy += 1;
    const jd = joypadDir();
    if (jd && !dx && !dy) [dx, dy] = jd;
    const target = touchTarget();
    if (target && !dx && !dy && Math.hypot(target[0] - p.x, target[1] - p.y) > 30) {
      const d = DIRS[((Math.round(Math.atan2(target[1] - p.y, target[0] - p.x) / (Math.PI / 4)) % 8) + 8) % 8];
      dx = Math.round(d[0]); dy = Math.round(d[1]);
    }
    p.move = [0, 0];
    if (!p.dead && (dx || dy)) {
      const l = Math.hypot(dx, dy);
      p.dir = [dx / l, dy / l];
      if (dx) p.flip = dx > 0;
      p.x += p.dir[0] * PLAYER.speed * dt;
      p.y += p.dir[1] * PLAYER.speed * dt;
      p.move = [p.dir[0] * PLAYER.speed, p.dir[1] * PLAYER.speed];
    }

    // sword
    const s = p.sword;
    s.cooldown -= dt;
    if (jabPressed && !p.dead && s.t < 0 && s.cooldown <= 0) {
      if (jabAt) { // a tap: turn to face the tapped point and jab that way
        const dx = jabAt[0] - p.x, dy = jabAt[1] - p.y, l = Math.hypot(dx, dy);
        if (l > 1) {
          p.dir = [dx / l, dy / l];
          if (Math.abs(p.dir[0]) > 0.01) p.flip = p.dir[0] > 0;
        }
      }
      s.t = 0; s.hit.clear();
    }
    if (s.t >= 0) {
      s.t += dt;
      if (s.t < SWORD.out + SWORD.hold) swordHits(p);
      if (s.t > SWORD.out + SWORD.hold + SWORD.back) { s.t = -1; s.cooldown = SWORD.cooldown; }
    }

    if (bombPressed && !p.dead && state.bombs > 0) {
      state.bombs -= 1;
      state.flying.push({
        x: p.x + p.dir[0] * (p.radius + 30), y: p.y + p.dir[1] * (p.radius + 30),
        vx: p.dir[0] * BOMB.speed, vy: p.dir[1] * BOMB.speed, travelled: 0,
      });
    }
  }
  jabPressed = false;
  jabAt = null;
  pressed.sword = Math.max(0, pressed.sword - dt);
  pressed.bomb = Math.max(0, pressed.bomb - dt);
  bombPressed = false;

  // enemies
  const born = [];
  for (const e of state.enemies) {
    if (e.dead) continue;
    const puffer = e.style === "puff" || e.style === "mother";

    // which way to go
    if (FOLLOWERS.includes(e.style) && !p.dead) {
      turnTowards(e, dirIndexTo(e, p.x, p.y), dt);
    } else if (e.style === "darter" && e.phase !== "swim") {
      if (e.phase === "aim" && !p.dead) e.dirIndex = dirIndexTo(e, p.x, p.y); // face you, then dart that way
    } else if (e.style === "sniper" && !p.dead) {
      const d = Math.hypot(p.x - e.x, p.y - e.y);
      const towards = dirIndexTo(e, p.x, p.y);
      // too close: back off; too far: come closer; otherwise circle round sideways
      turnTowards(e, d < SNIPER.near ? (towards + 4) % 8 : d > SNIPER.far ? towards : (towards + 2) % 8, dt);
    } else {
      e.turnIn -= dt;
      if (e.turnIn <= 0) { // turn to a neighbouring direction only
        e.dirIndex = (e.dirIndex + (Math.random() < 0.5 ? 1 : 7)) % 8;
        e.turnIn = 1 + Math.random() * 1.5;
      }
      // at a wall, keep turning to neighbouring directions until heading back into the arena
      const side = Math.random() < 0.5 ? 1 : 7;
      for (let k = 0; k < 8 && headingOut(e, DIRS[e.dirIndex]); k++) e.dirIndex = (e.dirIndex + side) % 8;
    }
    e.dir = DIRS[e.dirIndex];
    if (Math.abs(e.dir[0]) > 0.01) e.flip = e.dir[0] > 0;
    let speed = { boss: BOSS.speed, mother: MOTHER.speed, baby: BABY.speed, chase: ENEMY.chaseSpeed,
                  sniper: SNIPER.speed, darter: DARTER.speed, seer: SEER.speed }[e.style] ?? ENEMY.wanderSpeed;
    if (e.style === "darter") {
      e.phaseT -= dt;
      if (e.phase === "aim") speed = 0;
      if (e.phase === "dart") speed = DARTER.dartSpeed;
      if (e.phaseT <= 0) {
        if (e.phase === "swim") { e.phase = "aim"; e.phaseT = DARTER.aim; }
        else if (e.phase === "aim") { e.phase = "dart"; e.phaseT = DARTER.dart; }
        else { // end of the dart: a spike straight at you
          if (!p.dead) fireSpike(e, Math.atan2(p.y - e.y, p.x - e.x));
          e.phase = "swim"; e.phaseT = DARTER.swim;
        }
      }
    }
    if (e.puff < 0) { // puffed-up fish stay still
      e.x += e.dir[0] * speed * dt;
      e.y += e.dir[1] * speed * dt;
    }

    // shooting
    if (puffer) {
      const n = e.style === "mother" ? MOTHER.spikes : PUFF.spikes;
      if (e.puff < 0) {
        e.puffIn -= dt;
        if (e.puffIn <= 0) e.puff = 0;
      } else {
        const before = e.puff;
        e.puff += dt;
        if (before < PUFF.grow && e.puff >= PUFF.grow) { // fully puffed: spikes all round
          for (let k = 0; k < n; k++) fireSpike(e, k * 2 * Math.PI / n + (e.style === "mother" ? 0 : Math.PI / 8));
        }
        if (e.puff > PUFF.grow + PUFF.hold + PUFF.shrink) {
          e.puff = -1;
          e.puffIn = e.style === "mother" ? MOTHER.puffEvery : PUFF.every;
        }
      }
      const sc = e.puff < 0 ? 1 : puffScale(e, PUFF.grow, PUFF.hold, PUFF.shrink);
      e.size = e.baseSize * sc;
      e.radius = e.baseRadius * sc;
    } else if (e.style === "seer") {
      const before = e.cycle;
      e.cycle += dt;
      const crossed = (t) => before < t && e.cycle >= t;
      if (crossed(0) && !p.dead) fireSpike(e, leadAngle(e, p)); // at where you'll be
      for (let k = 0; k < 8; k++) { // then 8, one after another, from the top going clockwise
        if (crossed(SEER.ringAfter + k * SEER.ringGap)) fireSpike(e, -Math.PI / 2 + k * Math.PI / 4);
      }
      if (e.cycle > SEER.ringAfter + 8 * SEER.ringGap + SEER.rest) e.cycle = -1e-9;
    } else if (e.style !== "darter") {
      e.shootIn -= dt;
      if (e.shootIn <= 0) {
        e.shootIn += e.style === "boss" ? BOSS.spikeEvery : e.style === "sniper" ? SNIPER.every : SPIKE.every;
        const base = Math.atan2(e.dir[1], e.dir[0]);
        if (e.style === "boss") for (const off of [-BOSS.spread, 0, BOSS.spread]) fireSpike(e, base + off);
        else if (e.style === "sniper") fireSpike(e, Math.atan2(p.y - e.y, p.x - e.x)); // aimed at you
        else fireSpike(e, base);
      }
    }

    // the mother lets out small fish
    if (e.style === "mother") {
      e.spawnIn -= dt;
      if (e.spawnIn <= 0) {
        e.spawnIn = MOTHER.spawnEvery;
        const alive = state.enemies.filter((o) => o.style === "baby" && !o.dead).length;
        for (const side of [-1, 1]) {
          if (alive + born.length >= MOTHER.maxBabies) break;
          const b = makeEnemy({ x: e.x + side * (e.radius + 50), y: e.y + 40, style: "baby", dir: side > 0 ? 0 : 4 });
          b.shootIn = 2 + Math.random() * 2;
          born.push(b);
        }
      }
    }
  }
  state.enemies.push(...born);

  // knockback, floating, flashes
  for (const f of [p, ...state.enemies]) {
    f.x += f.vx * dt; f.y += f.vy * dt;
    const decay = Math.exp(-7 * dt);
    f.vx *= decay; f.vy *= decay;
    if (f.dead) f.y -= FLOAT_SPEED * dt;
    f.flash = Math.max(0, f.flash - dt);
  }
  p.hurt = Math.max(0, p.hurt - dt);

  separate();
  for (const f of [p, ...state.enemies]) if (!f.dead) clampToArena(f);
  // dead fish float off the top of the screen and are gone
  state.enemies = state.enemies.filter((e) => !(e.dead && e.y < -e.size));

  // bombs: explode on touching a living enemy, at a wall, or at the end of their range
  for (const b of state.flying) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.travelled += BOMB.speed * dt;
    const touching = state.enemies.some((e) => !e.dead && Math.hypot(e.x - b.x, e.y - b.y) < e.radius + 26);
    if (touching || b.travelled > BOMB.range || b.x < 26 || b.x > W - 26 || b.y < 26 || b.y > H - 26) {
      b.gone = true;
      explode(b.x, b.y);
    }
  }
  state.flying = state.flying.filter((b) => !b.gone);
  for (const bm of state.booms) bm.t += dt;
  state.booms = state.booms.filter((bm) => bm.t < 0.45);

  // spikes
  for (const sp of state.spikes) {
    sp.x += sp.vx * dt; sp.y += sp.vy * dt;
    if (!p.dead && p.hurt <= 0 && Math.hypot(sp.x - p.x, sp.y - p.y) < p.radius) {
      sp.gone = true;
      hurtPlayer();
    }
  }
  state.spikes = state.spikes.filter((sp) => !sp.gone && sp.x > -60 && sp.x < W + 60 && sp.y > -60 && sp.y < H + 60);

  // hearts: bob in place, picked up by swimming over them (if a heart is missing), gone after a while
  for (const h of state.pickups) {
    h.t += dt;
    if (!p.dead && p.health < state.maxHealth && Math.hypot(h.x - p.x, h.y - p.y) < p.radius + 28) {
      p.health += 1;
      h.gone = true;
    }
  }
  state.pickups = state.pickups.filter((h) => !h.gone && h.t < HEARTS.life);

  updateStalactites(dt);
  for (const pu of state.popups) pu.t += dt;
  state.popups = state.popups.filter((pu) => pu.t < 1.2);

  // win / lose
  if (!state.over) {
    if (p.dead) { state.over = "lose"; state.overTime = 0; }
    else if (state.enemies.every((e) => e.dead)) {
      state.over = "win"; state.overTime = 0;
      if (isBossLevel(state.level)) {
        // the last boss gives a crown instead of a heart
        state.reward = { t: 0, given: false, crown: state.level >= LEVELS.length };
        state.msgDelay = REWARD_DONE;
      }
    }
  } else {
    state.overTime += dt;
    const rw = state.reward;
    if (rw) {
      rw.t += dt;
      if (!rw.given && rw.t >= REWARD.shine + REWARD.fly) { // arrives in the heart bar
        rw.given = true;
        if (rw.crown) p.crown = true; // stays on your head
        else { state.maxHealth += 1; p.health = state.maxHealth; }
      }
    }
  }
}

function headingOut(f, d) {
  const m = f.radius + 4;
  return (f.x <= m && d[0] < 0) || (f.x >= W - m && d[0] > 0) || (f.y <= m && d[1] < 0) || (f.y >= H - m && d[1] > 0);
}

function clampToArena(f) {
  f.x = Math.min(W - f.radius, Math.max(f.radius, f.x));
  f.y = Math.min(H - f.radius, Math.max(f.radius, f.y));
}

// Living fish can't overlap: push each overlapping pair apart.
function separate() {
  const live = [state.player, ...state.enemies].filter((f) => !f.dead);
  for (let iter = 0; iter < 3; iter++) {
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i], b = live[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const overlap = a.radius + b.radius - d;
        if (overlap > 0) {
          const ux = dx / d, uy = dy / d;
          a.x -= ux * overlap / 2; a.y -= uy * overlap / 2;
          b.x += ux * overlap / 2; b.y += uy * overlap / 2;
        }
      }
    }
  }
}

function swordReach(p) {
  const s = p.sword;
  if (s.t < 0) return SWORD.rest;
  const out = SWORD.out, hold = SWORD.hold, back = SWORD.back;
  let f;
  if (s.t < out) f = s.t / out;
  else if (s.t < out + hold) f = 1;
  else f = Math.max(0, 1 - (s.t - out - hold) / back);
  return SWORD.rest + (SWORD.jab - SWORD.rest) * f;
}

// The sword's blade, in arena coordinates: from its base to its tip.
function swordLine(p) {
  const reach = swordReach(p);
  const [ux, uy] = p.dir;
  const bx = p.x + ux * reach, by = p.y + uy * reach + 18 * Math.abs(ux);
  return { bx, by, tx: bx + ux * 104, ty: by + uy * 104 };
}

function swordHits(p) {
  const { bx, by, tx, ty } = swordLine(p);
  for (const e of state.enemies) {
    if (p.sword.hit.has(e)) continue;
    let touched = false;
    for (let k = 0; k <= 8 && !touched; k++) {
      const x = bx + (tx - bx) * k / 8, y = by + (ty - by) * k / 8;
      if (Math.hypot(x - e.x, y - e.y) < e.radius) touched = true;
    }
    if (!touched) continue;
    p.sword.hit.add(e);
    // pushed back along the sword, alive or dead
    const k = BOSS_STYLES.includes(e.style) ? KNOCKBACK * BOSS.knockback : KNOCKBACK;
    e.vx += p.dir[0] * k;
    e.vy += p.dir[1] * k;
    if (!e.dead) {
      e.health -= 1;
      e.flash = 0.25;
      if (e.health <= 0) kill(e);
      else turnAround(e);
    }
  }
}

function explode(x, y) {
  state.booms.push({ x, y, t: 0 });
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - x, e.y - y);
    if (d > BOMB.blast + e.radius) continue;
    // pushed away from the blast, alive or dead
    const ux = (e.x - x) / (d || 1), uy = (e.y - y) / (d || 1);
    const k = (BOSS_STYLES.includes(e.style) ? BOSS.knockback : 1) * KNOCKBACK;
    e.vx += ux * k; e.vy += uy * k;
    if (!e.dead) {
      e.health -= BOMB.damage;
      e.flash = 0.35;
      if (e.health <= 0) kill(e);
      else turnAround(e);
    }
  }
}

function updateStalactites(dt) {
  const st = state.stalactites;
  if (!st.length) return;
  const p = state.player;
  state.stalIn -= dt;
  if (state.stalIn <= 0 && !state.over) {
    state.stalIn = rand(STALACTITE.every);
    const ready = st.filter((s) => s.mode === "hang");
    if (ready.length) Object.assign(ready[Math.floor(Math.random() * ready.length)], { mode: "shake", t: 0 });
  }
  for (const s of st) {
    s.t += dt;
    if (s.mode === "shake" && s.t > STALACTITE.shake) Object.assign(s, { mode: "fall", t: 0, vy: 0, hit: new Set() });
    if (s.mode === "fall") {
      s.vy += STALACTITE.gravity * dt;
      s.drop += s.vy * dt;
      // hits anything along its length (each fish once)
      const top = STALACTITE.top + s.drop, tip = top + s.len;
      for (const f of [p, ...state.enemies]) {
        if (f.dead || s.hit.has(f)) continue;
        const cy = Math.min(Math.max(f.y, top), tip);
        if (Math.hypot(f.x - s.x, f.y - cy) > f.radius + s.w * 0.3) continue;
        s.hit.add(f);
        if (f === p) { if (p.hurt <= 0) hurtPlayer(); continue; }
        f.health -= STALACTITE.damage;
        f.flash = 0.3;
        if (f.health <= 0) kill(f); else turnAround(f);
      }
      if (tip > STALACTITE.floor) { // shatters
        for (let k = 0; k < 7; k++) {
          const a = -Math.PI * (0.1 + 0.8 * Math.random());
          const v = 250 + Math.random() * 300;
          state.shards.push({ x: s.x, y: STALACTITE.floor, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, spin: Math.random() * 6 });
        }
        Object.assign(s, { mode: "regrow", t: 0, drop: 0, vy: 0, grow: 0 });
      }
    }
    if (s.mode === "regrow") {
      s.grow = Math.min(1, s.t / STALACTITE.regrow);
      if (s.grow >= 1) Object.assign(s, { mode: "hang", t: 0 });
    }
  }
  for (const sh of state.shards) {
    sh.t += dt; sh.vy += 1400 * dt; sh.x += sh.vx * dt; sh.y += sh.vy * dt;
  }
  state.shards = state.shards.filter((sh) => sh.t < 0.7);
}

function hurtPlayer() {
  const p = state.player;
  p.health -= 1;
  p.hurt = HURT_TIME;
  p.flash = HURT_TIME;
  if (p.health <= 0) p.dead = true;
}

// ---- drawing ------------------------------------------------------------------------------
const HEART = new Path2D("M0,22 C-10,15 -32,1 -32,-13 C-32,-27 -21,-34 -12,-34 C-6,-34 -2,-30 0,-25 C2,-30 6,-34 12,-34 C21,-34 32,-27 32,-13 C32,1 10,15 0,22 Z");

function drawFish(f, sprite, deadSprite = art.dead) {
  const w = f.size, h = w * ART_ASPECT;
  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.dead) ctx.scale(1, -1); // upside down
  if (f.flip) ctx.scale(-1, 1);
  if (f.flash > 0 && Math.floor(f.flash * 16) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.drawImage(f.dead ? deadSprite : sprite, -w / 2, -h / 2, w, h);
  ctx.restore();
}

function drawSword(p) {
  const { bx, by } = swordLine(p);
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(Math.atan2(p.dir[1], p.dir[0]));
  ctx.lineJoin = "round";
  // grip
  ctx.fillStyle = "#8a5a3a"; ctx.strokeStyle = INK; ctx.lineWidth = 5;
  roundRect(-40, -7, 26, 14, 5); ctx.fill(); ctx.stroke();
  // guard
  ctx.fillStyle = "#f2c53d";
  roundRect(-16, -20, 12, 40, 5); ctx.fill(); ctx.stroke();
  // blade
  ctx.beginPath();
  ctx.moveTo(-4, -9); ctx.lineTo(80, -9); ctx.lineTo(104, 0); ctx.lineTo(80, 9); ctx.lineTo(-4, 9); ctx.closePath();
  ctx.fillStyle = "#e4e8f0"; ctx.lineWidth = 6; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(84, 0);
  ctx.strokeStyle = "#b9c0cf"; ctx.lineWidth = 3; ctx.stroke();
  // motion lines while jabbing
  if (p.sword.t >= 0 && p.sword.t < SWORD.out + SWORD.hold) {
    ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(30, -20); ctx.lineTo(70, -20); ctx.moveTo(40, 22); ctx.lineTo(74, 22); ctx.stroke();
  }
  ctx.restore();
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSpike(sp) {
  ctx.save();
  ctx.translate(sp.x, sp.y);
  ctx.rotate(Math.atan2(sp.vy, sp.vx));
  ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(-22, -11); ctx.lineTo(22, 0); ctx.lineTo(-22, 11); ctx.closePath();
  ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(10, 0); ctx.lineTo(-8, 4); ctx.closePath();
  ctx.fillStyle = "#cdd1db"; ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-34, -7); ctx.lineTo(-52, -7); ctx.moveTo(-36, 0); ctx.lineTo(-62, 0);
  ctx.moveTo(-34, 7); ctx.lineTo(-52, 7); ctx.stroke();
  ctx.restore();
}

function drawHud() {
  const p = state.player;
  ctx.save();
  ctx.translate(40, 40);
  ctx.globalAlpha = 0.45; ctx.fillStyle = "#10262d";
  const n = state.maxHealth;
  const coming = state.reward && !state.reward.given && !state.reward.crown;
  const bombX = 276 + (n + (coming ? 1 : 0)) * 70 + 8; // room for a heart on its way
  roundRect(0, 0, (isBossLevel(state.level) ? bombX + 3 * 58 - 10 : bombX - 34) + 10, 86, 24); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "white";
  ctx.font = 'bold 40px "Arial Rounded MT Bold", "Helvetica Neue", sans-serif';
  ctx.fillText(`Level ${levelName(state.level)}`, 26, 58);
  for (let i = 0; i < n; i++) {
    ctx.save();
    ctx.translate(276 + i * 70, 47);
    // the new heart bounces as it lands
    const rw = state.reward, land = rw && rw.given && !rw.crown && i === n - 1 ? rw.t - REWARD.shine - REWARD.fly : 9;
    const bounce = land < 0.35 ? 1 + 0.45 * Math.sin(land / 0.35 * Math.PI) : 1;
    ctx.scale(0.85 * bounce, 0.85 * bounce);
    if (i >= p.health) ctx.globalAlpha = 0.3;
    drawHeartShape();
    ctx.restore();
  }
  if (isBossLevel(state.level)) {
    for (let i = 0; i < BOMB.count; i++) {
      ctx.save();
      ctx.translate(bombX + i * 58, 50);
      ctx.scale(0.62, 0.62);
      if (i >= state.bombs) ctx.globalAlpha = 0.3;
      drawBombShape();
      ctx.restore();
    }
  }
  ctx.restore();
}

// A bomb centred on (0,0), radius 26, with its fuse and spark above.
function drawBombShape() {
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fillStyle = "#3a3550"; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke();
  ctx.beginPath(); ctx.arc(-9, -9, 7, 0, Math.PI * 2); ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.fill();
  roundRect(-9, -36, 18, 12, 3); ctx.fillStyle = "#8a8fa0"; ctx.fill(); ctx.lineWidth = 5; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -36); ctx.quadraticCurveTo(8, -50, 20, -48); ctx.stroke();
  ctx.beginPath();
  const star = [[20, -58], [24, -50], [33, -49], [26, -43], [28, -34], [20, -39], [12, -34], [14, -43], [7, -49], [16, -50]];
  star.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath(); ctx.fillStyle = "#ffd54a"; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
}

function drawStalactite(s) {
  const len = s.len * (s.mode === "regrow" ? s.grow : 1);
  if (len < 4) return;
  const shake = s.mode === "shake" ? Math.sin(s.t * 70) * 5 * Math.min(1, s.t / 0.3) : 0;
  const x = s.x + shake, top = STALACTITE.top - 30 + s.drop, tip = STALACTITE.top + s.drop + len, hw = s.w / 2;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x - hw, top);
  ctx.bezierCurveTo(x - hw, top + len * 0.45, x - hw * 0.25, tip - len * 0.25, x, tip);
  ctx.bezierCurveTo(x + hw * 0.3, tip - len * 0.3, x + hw, top + len * 0.4, x + hw, top);
  ctx.closePath();
  ctx.fillStyle = "#6b6487"; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke();
  // a light streak down one side
  ctx.beginPath();
  ctx.moveTo(x - hw * 0.45, top + 30);
  ctx.quadraticCurveTo(x - hw * 0.4, top + len * 0.5, x - hw * 0.12, tip - len * 0.22);
  ctx.strokeStyle = "rgba(255,255,255,0.3)"; ctx.lineWidth = 6; ctx.lineCap = "round"; ctx.stroke();
  ctx.restore();
}

function drawShard(sh) {
  ctx.save();
  ctx.translate(sh.x, sh.y); ctx.rotate(sh.spin + sh.t * 10);
  ctx.globalAlpha = Math.max(0, 1 - sh.t / 0.7);
  ctx.beginPath(); ctx.moveTo(-12, -8); ctx.lineTo(14, -4); ctx.lineTo(0, 12); ctx.closePath();
  ctx.fillStyle = "#6b6487"; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.stroke();
  ctx.restore();
}

function drawBoom(bm) {
  const f = bm.t / 0.45, r = BOMB.blast * (0.4 + 0.6 * f);
  ctx.save();
  ctx.globalAlpha = 1 - f;
  ctx.translate(bm.x, bm.y);
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12, rr = i % 2 ? r * 0.62 : r;
    i ? ctx.lineTo(rr * Math.cos(a), rr * Math.sin(a)) : ctx.moveTo(rr, 0);
  }
  ctx.closePath();
  ctx.fillStyle = "#ffd54a"; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.lineJoin = "round"; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2); ctx.fillStyle = "#fff3c4"; ctx.fill();
  ctx.restore();
}

// The score, top right: a star and the number.
function drawScore() {
  ctx.save();
  ctx.font = 'bold 44px "Arial Rounded MT Bold", "Helvetica Neue", sans-serif';
  const text = String(state.score), tw = ctx.measureText(text).width, bw = tw + 120;
  ctx.translate(W - 40 - bw, 40);
  ctx.globalAlpha = 0.45; ctx.fillStyle = "#10262d";
  roundRect(0, 0, bw, 86, 24); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.save(); ctx.translate(50, 44); drawStar(26); ctx.restore();
  ctx.fillStyle = "white"; ctx.textBaseline = "middle";
  ctx.fillText(text, 92, 46);
  ctx.restore();
}

function drawStar(r) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = "#f5c84c"; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineJoin = "round"; ctx.stroke();
}

// "+10" floating up from a killed fish.
function drawPopup(pu) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, (1.2 - pu.t) * 2.5));
  const sc = 1 + 0.35 * Math.max(0, 1 - pu.t * 6); // a little pop at the start
  ctx.translate(pu.x, pu.y - pu.t * 90);
  ctx.scale(sc, sc);
  ctx.font = `bold ${pu.big ? 76 : 50}px "Arial Rounded MT Bold", "Helvetica Neue", sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineJoin = "round"; ctx.lineWidth = 10; ctx.strokeStyle = INK;
  ctx.strokeText(pu.text, 0, 0);
  ctx.fillStyle = "#ffd36e"; ctx.fillText(pu.text, 0, 0);
  ctx.restore();
}

function drawBossBar() {
  const boss = state.enemies.find((e) => BOSS_STYLES.includes(e.style));
  const health = boss ? Math.max(0, boss.health) : 0;
  ctx.save();
  ctx.translate(400, 1120);
  ctx.globalAlpha = 0.6; ctx.fillStyle = "#10262d";
  roundRect(-20, -16, 805, 64, 22); ctx.fill(); // clear of the bomb button
  ctx.globalAlpha = 1; ctx.fillStyle = "white";
  ctx.font = 'bold 30px "Arial Rounded MT Bold", "Helvetica Neue", sans-serif';
  ctx.fillText("BOSS", 0, 28);
  const n = boss ? boss.maxHealth : BOSS.health, step = 662 / n; // segments fit the bar, however many
  for (let i = 0; i < n; i++) {
    roundRect(110 + i * step, -2, step - 7, 36, Math.min(9, step / 4));
    ctx.fillStyle = i < health ? "#ff5d73" : "#3b4a52"; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
  }
  ctx.restore();
}

function drawBombButton(b = BOMB_BUTTON, flash = 0) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.globalAlpha = state.bombs > 0 ? 1 : 0.35;
  ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2);
  ctx.fillStyle = flash > 0 ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.25)"; ctx.fill();
  ctx.strokeStyle = "white"; ctx.lineWidth = 5; ctx.stroke();
  ctx.translate(-4, 10);
  ctx.scale(b.r / 80, b.r / 80);
  drawBombShape();
  ctx.restore();
}

// Joypad (bottom left) and sword button (bottom right), "joypad" scheme.
function drawJoypad() {
  ctx.save();
  ctx.translate(JOYPAD.x, JOYPAD.y);
  ctx.beginPath(); ctx.arc(0, 0, JOYPAD.r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 5; ctx.stroke();
  // small arrows for the 4 main directions
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  for (let k = 0; k < 4; k++) {
    ctx.save(); ctx.rotate(k * Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(JOYPAD.r - 14, 0); ctx.lineTo(JOYPAD.r - 36, -14); ctx.lineTo(JOYPAD.r - 36, 14); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // the knob follows the finger, up to the edge
  let kx = pad.dx, ky = pad.dy;
  const l = Math.hypot(kx, ky), max = JOYPAD.r - JOYPAD.knob * 0.6;
  if (l > max) { kx *= max / l; ky *= max / l; }
  ctx.beginPath(); ctx.arc(kx, ky, JOYPAD.knob, 0, Math.PI * 2);
  ctx.fillStyle = pad.id !== null ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.5)"; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
  ctx.restore();
}

function drawSwordButton() {
  ctx.save();
  ctx.translate(SWORD_BUTTON.x, SWORD_BUTTON.y);
  ctx.beginPath(); ctx.arc(0, 0, SWORD_BUTTON.r, 0, Math.PI * 2);
  ctx.fillStyle = pressed.sword > 0 ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.25)"; ctx.fill();
  ctx.strokeStyle = "white"; ctx.lineWidth = 5; ctx.stroke();
  // a sword, pointing up and to the right
  ctx.rotate(-Math.PI / 4);
  ctx.lineJoin = "round"; ctx.lineWidth = 6; ctx.strokeStyle = INK;
  ctx.beginPath(); ctx.moveTo(-20, -9); ctx.lineTo(48, -9); ctx.lineTo(66, 0); ctx.lineTo(48, 9); ctx.lineTo(-20, 9); ctx.closePath();
  ctx.fillStyle = "#e9eef2"; ctx.fill(); ctx.stroke();
  roundRect(-30, -28, 12, 56, 5);
  ctx.fillStyle = "#f2b33d"; ctx.fill(); ctx.stroke();
  roundRect(-62, -8, 34, 16, 6);
  ctx.fillStyle = "#8a5a3b"; ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawHeartShape() {
  ctx.fillStyle = "#ff5d73"; ctx.fill(HEART);
  ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineJoin = "round"; ctx.stroke(HEART);
  ctx.lineCap = "round"; ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath(); ctx.moveTo(-24, -12); ctx.bezierCurveTo(-24, -20, -18, -26, -11, -26); ctx.stroke();
  ctx.strokeStyle = "rgba(201,58,82,0.6)";
  ctx.beginPath(); ctx.moveTo(8, 14); ctx.bezierCurveTo(14, 9, 22, 2, 25, -6); ctx.stroke();
}

// A dropped heart: bobs gently, blinks before it disappears.
function drawPickup(h) {
  if (h.t > HEARTS.life - HEARTS.blink && Math.floor(h.t * 8) % 2 === 0) return;
  ctx.save();
  ctx.translate(h.x, h.y + Math.sin(h.t * 4) * 6);
  ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fill();
  ctx.scale(0.9, 0.9);
  drawHeartShape();
  ctx.restore();
}

// Lines radiating from a point, like the motion lines round the sword. f (0-1) pushes them outwards.
function drawRays(r0, len, f, n, alpha) {
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`; ctx.lineCap = "round";
  for (let k = 0; k < n; k++) {
    const a = k * 2 * Math.PI / n + (k % 2 ? Math.PI / n * 0.3 : 0);
    const r1 = r0 + f * 40 + (k % 2 ? 18 : 0), r2 = r1 + len * (k % 2 ? 0.6 : 1);
    ctx.lineWidth = k % 2 ? 6 : 9;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); ctx.stroke();
  }
  ctx.restore();
}

// The extra heart for beating a boss: pops up in the middle with lines round it, then flies to the heart bar.
function drawReward() {
  const rw = state.reward;
  if (!rw) return;
  const t = rw.t;
  let slotX = 40 + 276 + state.maxHealth * 70 - (rw.given ? 70 : 0), slotY = 40 + 47;
  if (rw.crown) [slotX, slotY] = crownSpot(state.player);
  if (rw.given) { // a little burst where it landed
    const f = (t - REWARD.shine - REWARD.fly) / 0.4;
    if (f < 1) { ctx.save(); ctx.translate(slotX, slotY); drawRays(34, 22, f, 10, 1 - f); ctx.restore(); }
    return;
  }
  const cx = W / 2, cy = H / 2 - 40;
  let x = cx, y = cy, sc;
  if (t < REWARD.pop) { // springs up, overshooting a little
    const f = t / REWARD.pop;
    sc = REWARD.size * (1 - Math.cos(f * Math.PI * 1.25) * Math.exp(-4 * f) * (1 - f) - (1 - f) ** 3);
  } else sc = REWARD.size * (1 + 0.06 * Math.sin((t - REWARD.pop) * 9)); // gentle pulse
  if (t > REWARD.shine) { // flies up to its place, shrinking
    const f = Math.min(1, (t - REWARD.shine) / REWARD.fly), e = f * f * (3 - 2 * f);
    x = cx + (slotX - cx) * e;
    y = cy + (slotY - cy) * e - Math.sin(f * Math.PI) * 120;
    sc = REWARD.size + ((rw.crown ? 1 : 0.85) - REWARD.size) * e;
  }
  ctx.save();
  ctx.translate(x, y);
  if (t < REWARD.shine) {
    const g = Math.min(1, t / REWARD.pop);
    ctx.beginPath(); ctx.arc(0, 0, 170 * g, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fill();
    drawRays(150 * g, 70, (t * 1.6) % 1, 14, 0.9 * g);
  }
  ctx.scale(Math.max(0.01, sc), Math.max(0.01, sc));
  if (rw.crown) drawCrownShape(); else drawHeartShape();
  ctx.restore();
}

// Where the crown sits: on top of the fish's head (the head is towards the way it faces).
function crownSpot(f) {
  return [f.x + (f.flip ? 18 : -18), f.y - f.size * 0.36];
}

function drawCrown(f) {
  const [x, y] = crownSpot(f);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(f.flip ? 0.12 : -0.12); // a little jaunty
  drawCrownShape();
  ctx.restore();
}

// A gold crown centred on (0,0), about 110 wide: three points with jewels, and a band.
function drawCrownShape() {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-50, 28); ctx.lineTo(-56, -26); ctx.lineTo(-27, 2); ctx.lineTo(0, -40);
  ctx.lineTo(27, 2); ctx.lineTo(56, -26); ctx.lineTo(50, 28); ctx.closePath();
  ctx.fillStyle = "#f5c84c"; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke();
  roundRect(-54, 14, 108, 22, 8);
  ctx.fillStyle = "#e9a93a"; ctx.fill(); ctx.stroke();
  for (const [jx, jy, r, c] of [[-56, -26, 8, "#ff5d73"], [0, -40, 9, "#4fb3ff"], [56, -26, 8, "#ff5d73"], [0, 25, 7, "#4fb3ff"]]) {
    ctx.beginPath(); ctx.arc(jx, jy, r, 0, Math.PI * 2);
    ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 4; ctx.stroke();
  }
  // shine
  ctx.beginPath(); ctx.moveTo(-34, 6); ctx.lineTo(-38, -10);
  ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.stroke();
  ctx.restore();
}

function drawLoseButtons() {
  const alpha = Math.min(1, (state.overTime - state.msgDelay) * 2);
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = 'bold 44px "Arial Rounded MT Bold", "Helvetica Neue", sans-serif';
  for (const [kind, b] of Object.entries(LOSE_BUTTONS)) {
    roundRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 30);
    ctx.fillStyle = kind === "retry" ? "#ffd36e" : "rgba(255,255,255,0.85)"; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillText(b.label, b.x + (kind === "retry" ? 26 : -22), b.y + 2);
    // a little icon: a round arrow for try again, two arrowheads for skip
    ctx.save();
    ctx.lineWidth = 7; ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (kind === "retry") {
      ctx.translate(b.x - b.w / 2 + 52, b.y);
      ctx.beginPath(); ctx.arc(0, 0, 20, -0.4, Math.PI * 1.45); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(24, -20); ctx.lineTo(19, -6); ctx.lineTo(6, -12); ctx.stroke();
    } else {
      ctx.translate(b.x + b.w / 2 - 54, b.y);
      for (const ox of [-12, 8]) { ctx.beginPath(); ctx.moveTo(ox - 8, -18); ctx.lineTo(ox + 8, 0); ctx.lineTo(ox - 8, 18); ctx.stroke(); }
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawMessage(title, sub, dy = 0) {
  const alpha = Math.min(1, (state.overTime - state.msgDelay) * 2);
  if (alpha <= 0) return; // (a negative globalAlpha would be ignored, not hide it)
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(0, dy);
  // sub can be one line or several; the box grows to fit the text (fonts differ between browsers)
  const lines = Array.isArray(sub) ? sub : [sub];
  const font = (px) => `bold ${px}px "Arial Rounded MT Bold", "Helvetica Neue", sans-serif`;
  ctx.font = font(80);
  let wide = ctx.measureText(title).width;
  ctx.font = font(36);
  for (const l of lines) wide = Math.max(wide, ctx.measureText(l).width);
  const bw = Math.min(W - 60, Math.max(840, wide + 120)), bh = 190 + lines.length * 50;
  ctx.fillStyle = "rgba(16,38,45,0.55)";
  roundRect(W / 2 - bw / 2, H / 2 - 130, bw, bh, 40); ctx.fill();
  ctx.fillStyle = "white"; ctx.textAlign = "center";
  ctx.font = font(80);
  ctx.fillText(title, W / 2, H / 2 - 10, bw - 80);
  ctx.font = font(36);
  lines.forEach((l, i) => ctx.fillText(l, W / 2, H / 2 + 60 + i * 50, bw - 80)); // (squeezed if it would still overflow)
  ctx.restore();
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const background = backgrounds[state.screen === "title" ? 1 : worldOf(state.level)];
  if (background) ctx.drawImage(background, 0, 0);
  else { ctx.fillStyle = "#3aa3bd"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  if (!art.fish) return;
  if (state.screen === "title") { drawTitle(); return; }

  const p = state.player;
  const sprites = (e) => art[e.style] || [art.angry, art.dead];
  for (const s of state.stalactites) drawStalactite(s);
  for (const sh of state.shards) drawShard(sh);
  for (const h of state.pickups) drawPickup(h);
  for (const e of state.enemies) if (e.dead) drawFish(e, ...sprites(e)); // dead ones behind
  for (const sp of state.spikes) drawSpike(sp);
  for (const e of state.enemies) if (!e.dead) drawFish(e, ...sprites(e));
  if (!p.dead) drawSword(p); // behind the player
  drawFish(p, art.fish);
  if (p.crown) drawCrown(p);
  for (const b of state.flying) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.scale(0.8, 0.8); drawBombShape(); ctx.restore();
  }
  for (const bm of state.booms) drawBoom(bm);
  for (const pu of state.popups) drawPopup(pu);
  drawHud();
  drawScore();
  if (isBossLevel(state.level)) drawBossBar();
  if (touchUI && controls === "joypad") {
    drawJoypad();
    drawSwordButton();
    if (isBossLevel(state.level)) drawBombButton(PAD_BOMB_BUTTON, pressed.bomb);
  } else if (touchUI && isBossLevel(state.level)) drawBombButton();

  const go = touchUI ? "Tap" : "Press Enter";
  if (state.over === "win") {
    const next = state.level + 1;
    if (state.level >= LEVELS.length) drawMessage("You won!", ["You're the pufferfish champion!", `Score ${state.score}   Best ${state.best}`, `${go} to play again`], -360); // above, to show the crown
    else if (worldOf(next) !== worldOf(state.level)) drawMessage(`World ${worldOf(state.level)} complete!`, `+1 heart! ${go} for world ${worldOf(next)}`);
    else drawMessage("Level complete!", isBossLevel(next) ? `${go} to fight the boss!` : `${go} for level ${levelName(next)}`);
  }
  if (state.over === "lose") {
    drawMessage("Oh no!", touchUI ? "Try again, or skip this level" : "Enter to try again, S to skip");
    drawLoseButtons();
  }
  drawReward(); // on top of everything
}

// ---- opening screen ------------------------------------------------------------------------
const PLAY_BUTTON = { x: W / 2, y: 1000, w: 380, h: 130 };
// Fish drifting past behind the title: [style, y, speed (px/s, + = right), size, start x]
const TITLE_FISH = [["chase", 330, 70, 130, 200], ["puff", 560, -55, 150, 1300], ["sniper", 780, 85, 120, 500],
                    ["wander", 250, -45, 110, 900], ["darter", 900, -75, 120, 100], ["mother", 640, 40, 210, 1500]];

function drawTitle() {
  const t = state.titleT;
  // fish drifting across, wrapping round
  for (const [style, y, v, size, x0] of TITLE_FISH) {
    const span = W + 400, x = ((x0 + v * t) % span + span) % span - 200;
    const f = { x, y: y + Math.sin(t * 1.3 + x0) * 14, size, flip: v > 0, dead: false, flash: 0 };
    ctx.save(); ctx.globalAlpha = 0.85;
    drawFish(f, (art[style] || [art.angry])[0]);
    ctx.restore();
  }
  // a soft dark band behind the title so it reads clearly
  ctx.save();
  ctx.fillStyle = "rgba(16,38,45,0.35)";
  roundRect(170, 70, W - 340, 330, 60); ctx.fill();
  ctx.restore();
  // title
  const font = (px) => `bold ${px}px "Arial Rounded MT Bold", "Helvetica Neue", sans-serif`;
  ctx.save();
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  ctx.font = font(72);
  ctx.lineWidth = 14; ctx.strokeStyle = INK; ctx.strokeText("The Rise of the", W / 2, 150);
  ctx.fillStyle = "white"; ctx.fillText("The Rise of the", W / 2, 150);
  ctx.translate(W / 2, 290);
  ctx.rotate(Math.sin(t * 1.6) * 0.025); // a gentle sway
  ctx.font = font(170);
  ctx.lineWidth = 26; ctx.strokeStyle = INK; ctx.strokeText("Puffy King", 0, 0);
  ctx.fillStyle = "#f5c84c"; ctx.fillText("Puffy King", 0, 0);
  // a light line along the top of the letters
  ctx.save();
  ctx.beginPath(); ctx.rect(-W / 2, -90, W, 55); ctx.clip();
  ctx.fillStyle = "#ffe9a6"; ctx.fillText("Puffy King", 0, 0);
  ctx.restore();
  ctx.restore();
  // the king himself: the player fish, big, with the crown, bobbing
  const king = { x: W / 2, y: 650 + Math.sin(t * 2) * 16, size: 330, flip: true, dead: false, flash: 0 };
  ctx.save();
  ctx.translate(king.x, king.y + 150);
  ctx.scale(1, 0.25);
  ctx.beginPath(); ctx.arc(0, 0, 130, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(16,38,45,0.18)"; ctx.fill(); // shadow
  ctx.restore();
  drawFish(king, art.fish);
  const [cx, cy] = crownSpot(king);
  ctx.save();
  ctx.translate(cx, cy - 6);
  ctx.rotate(0.12 + Math.sin(t * 2 + 0.6) * 0.04);
  ctx.scale(1.7, 1.7);
  drawCrownShape();
  ctx.restore();
  ctx.save(); ctx.translate(cx, cy - 20); drawRays(110, 34, (t * 0.8) % 1, 12, 0.55); ctx.restore();
  // Play button
  const b = PLAY_BUTTON, pulse = 1 + Math.sin(t * 4) * 0.03;
  ctx.save();
  ctx.translate(b.x, b.y); ctx.scale(pulse, pulse);
  roundRect(-b.w / 2, -b.h / 2, b.w, b.h, 44);
  ctx.fillStyle = "#ffd36e"; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-110, -30); ctx.lineTo(-58, 0); ctx.lineTo(-110, 30); ctx.closePath(); // play triangle
  ctx.fillStyle = INK; ctx.fill();
  ctx.font = font(74); ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("Play", 40, 4);
  ctx.restore();
  // best score and controls
  ctx.save();
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  ctx.font = font(34);
  const lines = [];
  if (state.best > 0) lines.push(`Best score ${state.best}`);
  lines.push(touchUI ? "Joypad to swim, sword button to jab" : "Arrow keys to swim, Space to jab, B for bombs");
  lines.forEach((l, i) => {
    const y = 1110 + i * 46 - (lines.length - 1) * 23;
    ctx.lineWidth = 9; ctx.strokeStyle = "rgba(16,38,45,0.8)"; ctx.strokeText(l, W / 2, y);
    ctx.fillStyle = "white"; ctx.fillText(l, W / 2, y);
  });
  ctx.restore();
}

// ---- main loop ----------------------------------------------------------------------------
let last = performance.now();
let paused = false; // the tests stop the game running by itself
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (art.fish && !paused) update(dt);
  draw();
  requestAnimationFrame(frame);
}

resize();
// Start on a given level with e.g. game/#level=5 (handy for trying out world 2).
const startAt = Number((location.hash.match(/level=(\d+)/) || [])[1]);
const firstLevel = startAt >= 1 && startAt <= LEVELS.length ? startAt : 1;
state.maxHealth = heartsAt(firstLevel); // e.g. world 3 with 5 hearts
startLevel(firstLevel);
if (!startAt) state.screen = "title"; // the opening screen, unless a level was asked for
loadArt().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML("beforeend",
    `<p style="color:white;font:20px sans-serif;position:absolute;top:10px;left:10px">${err.message}. ` +
    "Open the game through the web server (http://localhost:8123/game/), not as a file.</p>");
});
requestAnimationFrame(frame);

// Hook for automated tests (tests/game_test.html drives the game step by step).
window.pufferfish = { PLAY_BUTTON, startGame, POINTS, LOSE_BUTTONS, pause: () => { paused = true; }, heartsAt, REWARD, REWARD_DONE, STALACTITE, DARTER, SEER, SPIKE, setControls: (m) => { controls = m; }, showTouch: () => { touchUI = true; }, COLOURS, state, update, draw, keys, art, startLevel, LEVELS, HEARTS, FOLLOW_TURN, PUFF, MOTHER, DIRS, press: () => { jabPressed = true; }, W, H };
