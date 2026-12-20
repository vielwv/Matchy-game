'use strict';
/* ============================================================
   MATCHY: DON'T BURN OUT! — The Last Spark
   Vanilla HTML5 Canvas endless platformer. No dependencies.
   Fixed-timestep sim, pooled particles, procedural WebAudio,
   vector rubber-hose Matchy, portal worlds, daily seed.
   ============================================================ */
(() => {

// ---------------- DOM ----------------
const $ = id => document.getElementById(id);
const canvas = $('game'), ctx = canvas.getContext('2d', { alpha: false });
const ui = {
  hud: $('hud'), menu: $('menu'), pause: $('pausePanel'), over: $('overPanel'),
  touch: $('touch'), score: $('score'), dist: $('dist'), sparks: $('sparks'),
  combo: $('combo'), fuseFill: $('fuseFill'), shield: $('shieldBadge'),
  worldToast: $('worldToast'), achToast: $('achToast'),
  powerBar: $('powerBar'), powerLabel: $('powerLabel'), powerFill: $('powerFill'),
  bestLine: $('bestLine'), bankLine: $('bankLine'), skinRow: $('skinRow'),
  muteBtn: $('muteBtn'), menuMute: $('menuMute'),
};
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

// ---------------- Utils ----------------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash2 = (x, y) => { // deterministic decor hash
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const dailySeed = () => {
  const d = new Date();
  return (d.getFullYear() * 372 + (d.getMonth() + 1) * 31 + d.getDate()) * 2654435761 >>> 0;
};
const todayKey = () => new Date().toISOString().slice(0, 10);

// ---------------- Save ----------------
const SAVE_KEY = 'matchy-dont-burn-out-v1';
const save = Object.assign({
  best: 0, bestDaily: 0, dailyDate: '', bank: 0, skin: 'original',
  muted: false, runs: 0, deaths: 0, dailies: 0, lastDaily: '', ach: {},
}, (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; } })());
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} };

// ---------------- Skins ----------------
const SKINS = [
  { id: 'original', name: '1930 Original', face: '🎩', cost: 0,
    head: '#e62e2d', wood: '#d8b07a', hat: '#17141f', glove: '#f7f4ea', shoe: '#6b4226', flame: '#ffb02e', trail: '#ff9e1b' },
  { id: 'neon', name: 'Neon', face: '🌆', cost: 150,
    head: '#ff2e88', wood: '#2a2a4a', hat: '#00f0ff', glove: '#e8fbff', shoe: '#c8ff2e', flame: '#00f0ff', trail: '#00f0ff' },
  { id: 'shah', name: 'Shah Matchy', face: '👑', cost: 400,
    head: '#e62e2d', wood: '#e8c88f', hat: '#c9a227', glove: '#fff6d8', shoe: '#7a1f2b', flame: '#ffd23e', trail: '#ffd23e' },
  { id: 'gangster', name: 'Gangster', face: '🕶️', cost: 700,
    head: '#c41f24', wood: '#c9a06b', hat: '#26222e', glove: '#f7f4ea', shoe: '#17141f', flame: '#ff7a3c', trail: '#f7f4ea' },
  { id: 'operator', name: 'Operator', face: '🪖', cost: 1100,
    head: '#d63a2e', wood: '#b99a68', hat: '#3d4a2f', glove: '#e6e2d2', shoe: '#2c2c24', flame: '#c8ff2e', trail: '#8fae4c' },
];
const skinById = id => SKINS.find(s => s.id === id) || SKINS[0];
const skinUnlocked = s => save.bank >= s.cost || save.skin === s.id && s.cost === 0;

// ---------------- Worlds ----------------
const WORLDS = [
  { id: 'inkwood', name: '🎞️ INKWOOD · 1930', sky: ['#f7e8c8', '#e8cf9e'], far: '#c9a96f', mid: '#a67c4a',
    plat: '#8a5a33', platTop: '#f3e5c3', edge: '#0b0a0f', accent: '#e62e2d', root: 196, mode: [0, 2, 4, 7, 9] },
  { id: 'neon', name: '🌆 NEON CITY', sky: ['#12082b', '#3b1054'], far: '#241040', mid: '#180a33',
    plat: '#1d1440', platTop: '#00f0ff', edge: '#00f0ff', accent: '#ff2e88', root: 220, mode: [0, 3, 5, 7, 10] },
  { id: 'voxel', name: '🧊 BLOCKVERSE', sky: ['#8fd8ff', '#dff6ff'], far: '#6fbf73', mid: '#4d9e57',
    plat: '#7a5230', platTop: '#58b368', edge: '#2e4a2e', accent: '#ffb02e', root: 262, mode: [0, 2, 4, 7, 9] },
  { id: 'carpet', name: '🕌 PERSIAN CARPET', sky: ['#123a4a', '#0d5c63'], far: '#0f4c5c', mid: '#14666b',
    plat: '#7a1f2b', platTop: '#c9a227', edge: '#f3e5c3', accent: '#e62e2d', root: 175, mode: [0, 1, 4, 5, 8] },
  { id: 'snow', name: '❄️ SNOW · CLS COUNTRY', sky: ['#a8c8e8', '#eef6ff'], far: '#7fa6c9', mid: '#5d84ab',
    plat: '#4a5a6e', platTop: '#ffffff', edge: '#22303f', accent: '#e62e2d', root: 208, mode: [0, 2, 3, 7, 8] },
];

// ---------------- Audio (procedural WebAudio) ----------------
const AudioSys = {
  ctx: null, sfx: null, music: null, step: 0, nextNote: 0, timer: 0,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 6;
    comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = save.muted ? 0 : 0.9; this.sfx.connect(comp);
    this.music = c.createGain(); this.music.gain.value = save.muted ? 0 : 0.34; this.music.connect(comp);
    this.nextNote = c.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 40);
  },
  setMuted(m) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfx.gain.linearRampToValueAtTime(m ? 0 : 0.9, t + 0.08);
    this.music.gain.linearRampToValueAtTime(m ? 0 : 0.34, t + 0.08);
  },
  tone(freq, dur, { type = 'sine', vol = 0.3, slide = 0, bus = null, when = 0 } = {}) {
    if (!this.ctx || save.muted) return;
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(bus || this.sfx);
    o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, { vol = 0.25, freq = 1200, q = 0.8, slide = 0, when = 0 } = {}) {
    if (!this.ctx || save.muted) return;
    const c = this.ctx, t = c.currentTime + when;
    const len = Math.max(1, (dur * c.sampleRate) | 0);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(60, freq + slide), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfx);
    src.start(t);
  },
  // SFX vocabulary
  jump()   { this.tone(320, 0.16, { type: 'triangle', vol: 0.22, slide: 380 }); },
  land()   { this.noise(0.08, { vol: 0.12, freq: 300 }); },
  dash()   { this.noise(0.28, { vol: 0.3, freq: 500, slide: 2200, q: 1.4 }); this.tone(180, 0.2, { type: 'sawtooth', vol: 0.06, slide: 500 }); },
  spark(n) { const p = 660 * Math.pow(2, Math.min(n, 16) / 12); this.tone(p, 0.14, { type: 'sine', vol: 0.2 }); this.tone(p * 2, 0.1, { vol: 0.07 }); },
  stomp()  { this.tone(220, 0.18, { type: 'square', vol: 0.16, slide: -140 }); this.noise(0.12, { vol: 0.18, freq: 500 }); },
  hurt()   { this.noise(0.35, { vol: 0.35, freq: 2400, slide: -1800 }); this.tone(520, 0.3, { type: 'sawtooth', vol: 0.12, slide: -380 }); },
  power()  { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, { type: 'triangle', vol: 0.2, when: i * 0.07 })); },
  portal() { this.tone(240, 0.55, { type: 'sine', vol: 0.25, slide: 960 }); this.noise(0.5, { vol: 0.14, freq: 900, slide: 1600, q: 3 }); },
  shieldBreak() { this.noise(0.2, { vol: 0.3, freq: 3200, q: 2 }); this.tone(880, 0.2, { type: 'triangle', vol: 0.18, slide: -440 }); },
  cls()    { this.tone(70, 0.9, { type: 'sawtooth', vol: 0.22, slide: 260 }); this.noise(0.8, { vol: 0.16, freq: 400, slide: 900 }); },
  stamp()  { this.noise(0.15, { vol: 0.4, freq: 250 }); this.tone(392, 0.3, { type: 'square', vol: 0.14 }); this.tone(587, 0.4, { type: 'square', vol: 0.14, when: 0.09 }); },
  fanfare(){ [523, 659, 784].forEach((f, i) => this.tone(f, 0.22, { type: 'triangle', vol: 0.2, when: i * 0.09 })); },
  death()  { this.noise(0.8, { vol: 0.3, freq: 1800, slide: -1500 }); [440, 349, 262].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.18, when: 0.15 + i * 0.16 })); },
  // Music: lookahead scheduler, walking bass + swung hats + sparse lead
  schedule() {
    if (!this.ctx || G.state !== 'playing') { this.nextNote = Math.max(this.nextNote, this.ctx ? this.ctx.currentTime + 0.05 : 0); return; }
    const bpm = 112 + Math.min(40, G.speed * 0.05);
    const spb = 60 / bpm / 2; // eighth notes
    while (this.nextNote < this.ctx.currentTime + 0.16) {
      this.playStep(this.step, this.nextNote - this.ctx.currentTime, spb);
      this.nextNote += spb;
      this.step = (this.step + 1) % 64;
    }
  },
  playStep(step, when, spb) {
    if (save.muted) return;
    const w = WORLDS[G.world];
    const bar = (step / 16) | 0, s16 = step % 16;
    const chordRoots = [0, -4, 5, -2]; // I–vi–IV–V-ish in semitones
    const root = w.root * Math.pow(2, chordRoots[bar] / 12);
    if (s16 % 2 === 0) { // walking bass on quarters
      const walk = [0, 4, 7, 9][(s16 / 2) | 0] || 0;
      this.tone(root * Math.pow(2, walk / 12), spb * 1.7, { type: 'triangle', vol: 0.30, bus: this.music, when });
    }
    if (s16 % 2 === 1) // swung hat
      this.noiseHat(when + spb * 0.12, s16 % 4 === 3 ? 0.10 : 0.055);
    if (s16 === 4 || s16 === 12) // soft clap
      this.noiseHat(when, 0.12, 1600);
    // sparse pentatonic lead, deterministic per bar
    if (s16 % 2 === 0 && hash2(bar * 7 + G.world * 131, s16) > 0.62) {
      const note = w.mode[(hash2(s16, bar * 3) * w.mode.length) | 0];
      this.tone(root * 4 * Math.pow(2, note / 12), spb * 1.4,
        { type: 'sine', vol: 0.10, bus: this.music, when });
    }
  },
  noiseHat(when, vol, freq = 7000) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when;
    const len = (0.04 * c.sampleRate) | 0;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = freq;
    const g = c.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.music);
    src.start(t);
  },
};

// ---------------- View / resize / adaptive quality ----------------
let VW = 960, VH = 540, DPR = 1, quality = 1; // 1 high, 0.6 med, 0.35 low
function resize() {
  const w = innerWidth, h = innerHeight;
  const scale = clamp(h / 720, 0.52, 1.1);
  VW = w / scale; VH = h / scale;
  DPR = Math.min(devicePixelRatio || 1, 2) * (quality < 0.5 ? 0.75 : 1);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  ctx.setTransform(canvas.width / VW, 0, 0, canvas.height / VH, 0, 0);
}
addEventListener('resize', resize);

// Pre-baked film grain tile (never shadowBlur / filters in hot path)
const grain = document.createElement('canvas'); grain.width = grain.height = 128;
{
  const g = grain.getContext('2d'), img = g.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}
let grainPat = null;

// ---------------- Particles (pooled, struct-of-arrays-ish) ----------------
const PMAX = 420;
const particles = Array.from({ length: PMAX }, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 3, color: '#fff', grav: 0, shape: 0, rot: 0, vr: 0 }));
let pCursor = 0;
function spawnP(x, y, vx, vy, life, size, color, grav = 0, shape = 0) {
  if (quality < 0.5 && Math.random() > quality + 0.25) return;
  const p = particles[pCursor]; pCursor = (pCursor + 1) % PMAX;
  p.on = true; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.max = life;
  p.size = size; p.color = color; p.grav = grav; p.shape = shape;
  p.rot = Math.random() * TAU; p.vr = (Math.random() - 0.5) * 10;
}
function burst(x, y, n, color, speed = 260, life = 0.6, size = 4, grav = 500) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = speed * (0.3 + Math.random() * 0.9);
    spawnP(x, y, Math.cos(a) * s, Math.sin(a) * s - 60, life * (0.5 + Math.random()), size * (0.6 + Math.random()), color, grav, Math.random() < 0.25 ? 1 : 0);
  }
}
const floaters = Array.from({ length: 24 }, () => ({ on: false, x: 0, y: 0, life: 0, text: '', color: '#fff', size: 20 }));
let fCursor = 0;
function floatText(x, y, text, color = '#f7f4ea', size = 21) {
  const f = floaters[fCursor]; fCursor = (fCursor + 1) % floaters.length;
  f.on = true; f.x = x; f.y = y; f.life = 1.05; f.text = text; f.color = color; f.size = size;
}
// Dash afterimages ring buffer
const ghosts = Array.from({ length: 18 }, () => ({ on: false, x: 0, y: 0, life: 0, squash: 1, run: 0 }));
let gCursor = 0;

// ---------------- Game state ----------------
const TUNE = { // controller constants (Claude council, scaled to px)
  gravity: 2350, fallMul: 1.45, cutMul: 3.0, jumpV: -1010, maxFall: 1250,
  coyote: 0.10, buffer: 0.12, dashTime: 0.20, dashCD: 0.85, dashSpeed: 980,
};
const G = {
  state: 'menu', mode: 'endless', rng: Math.random, seed: 0,
  time: 0, runTime: 0, score: 0, sparks: 0, combo: 0, comboTimer: 0, bestCombo: 0,
  world: 0, nextPortalAt: 420, portalFlash: 0, stamp: 0, hitstop: 0, trauma: 0,
  camX: 0, camY: 0, speed: 330, dist: 0, fuse: 3, dryTime: 0, devHud: false,
  platforms: [], enemies: [], pickups: [], powers: [], portals: [],
  genX: 0, genY: 0, chunk: 0, lastSafe: { x: 120, y: 0 },
  shield: false, dragonT: 0, clsT: 0, deathCause: '', frameMs: 16, fps: 60,
};
const P = { // player
  x: 120, y: 0, px: 120, py: 0, vx: 0, vy: 0, w: 30, h: 76,
  grounded: false, coyote: 0, buffer: 0, jumpHeld: false, jumps: 0,
  dashT: 0, dashCD: 0, invuln: 0, runPhase: 0, squash: 1, squashV: 0,
  hatTilt: 0, hatV: 0, face: 1, dead: false, crownFall: 0,
};
const groundY = () => VH * 0.78;

// ---------------- Input (actions, latched per tick) ----------------
const input = { left: false, right: false, jumpHeld: false, jumpPressed: false, dashPressed: false };
const KEYMAP = {
  Space: 'jump', ArrowUp: 'jump', KeyW: 'jump',
  ShiftLeft: 'dash', ShiftRight: 'dash', KeyX: 'dash', KeyK: 'dash',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};
addEventListener('keydown', e => {
  if (e.code === 'F3') { e.preventDefault(); G.devHud = !G.devHud; return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (G.state === 'playing') pauseGame(); else if (G.state === 'paused') resumeGame();
    return;
  }
  if ((e.code === 'Space' || e.code === 'Enter') && G.state !== 'playing' && G.state !== 'paused') {
    e.preventDefault(); startRun(G.mode); return;
  }
  const a = KEYMAP[e.code];
  if (!a) return;
  e.preventDefault();
  if (e.repeat) return;
  if (a === 'jump') { input.jumpHeld = true; input.jumpPressed = true; }
  else if (a === 'dash') input.dashPressed = true;
  else input[a] = true;
});
addEventListener('keyup', e => {
  const a = KEYMAP[e.code];
  if (!a) return;
  if (a === 'jump') input.jumpHeld = false;
  else if (a !== 'dash') input[a] = false;
});
function bindTouch(el, on, off) {
  const start = e => { e.preventDefault(); AudioSys.init(); on(); };
  const end = e => { e.preventDefault(); off && off(); };
  el.addEventListener('pointerdown', start);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('pointerleave', end);
}
bindTouch($('tJump'), () => { input.jumpHeld = true; input.jumpPressed = true; }, () => input.jumpHeld = false);
bindTouch($('tDash'), () => input.dashPressed = true);
bindTouch($('tLeft'), () => input.left = true, () => input.left = false);
bindTouch($('tRight'), () => input.right = true, () => input.right = false);
canvas.addEventListener('pointerdown', e => {
  AudioSys.init();
  if (G.state === 'playing' && !IS_TOUCH) { input.jumpHeld = true; input.jumpPressed = true; }
});
canvas.addEventListener('pointerup', () => { if (!IS_TOUCH) input.jumpHeld = false; });
// Gamepad (polled per tick, deadzone 0.2)
let padPrev = [];
function pollPad() {
  const gp = navigator.getGamepads && [...navigator.getGamepads()].find(Boolean);
  if (!gp) return;
  const ax = gp.axes[0] || 0;
  if (Math.abs(ax) > 0.2) { input.left = ax < 0; input.right = ax > 0; }
  const btn = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
  const jump = btn(0) || btn(12), dash = btn(1) || btn(2) || btn(5);
  if (jump && !padPrev[0]) input.jumpPressed = true;
  if (dash && !padPrev[1]) input.dashPressed = true;
  input.jumpHeld = input.jumpHeld || jump;
  if (!jump && padPrev[0]) input.jumpHeld = false;
  padPrev = [jump, dash];
}

// ---------------- World generation (seeded chunks) ----------------
function resetRun(mode) {
  G.mode = mode;
  G.seed = mode === 'daily' ? dailySeed() : (Math.random() * 0xFFFFFFFF) >>> 0;
  G.rng = mulberry32(G.seed);
  G.time = 0; G.runTime = 0; G.score = 0; G.sparks = 0;
  G.combo = 0; G.comboTimer = 0; G.bestCombo = 0;
  G.world = 0; G.nextPortalAt = 420; G.portalFlash = 0; G.stamp = 0;
  G.hitstop = 0; G.trauma = 0; G.speed = 330; G.dist = 0; G.fuse = 3; G.dryTime = 0;
  G.platforms.length = 0; G.enemies.length = 0; G.pickups.length = 0;
  G.powers.length = 0; G.portals.length = 0;
  G.shield = false; G.dragonT = 0; G.clsT = 0; G.deathCause = '';
  particles.forEach(p => p.on = false); ghosts.forEach(g => g.on = false);
  floaters.forEach(f => f.on = false);
  const gy = groundY();
  P.x = 140; P.y = gy - P.h; P.px = P.x; P.py = P.y; P.vx = 0; P.vy = 0;
  P.grounded = true; P.dashT = 0; P.dashCD = 0; P.invuln = 0; P.dead = false; P.crownFall = 0;
  G.camX = 0; G.camY = 0;
  G.platforms.push({ x: -200, y: gy, w: 1100, h: 260, kind: 'ground' });
  G.lastSafe = { x: 140, y: gy - P.h };
  G.genX = 900; G.genY = gy; G.chunk = 0;
  while (G.genX < 2600) genChunk();
  updateHud(true);
}
function genChunk() {
  const r = G.rng, gy = groundY();
  const diff = clamp(G.dist / 1400, 0, 1); // difficulty ramp
  const gap = 80 + r() * (95 + diff * 115);
  const w = 260 + r() * 520;
  const dy = (r() - 0.52) * 190;
  const y = clamp(G.genY + dy, VH * 0.34, gy + 30);
  const x = G.genX + gap;
  const kind = r() < 0.22 ? 'float' : 'ground';
  const plat = { x, y, w, h: kind === 'float' ? 34 : 300, kind };
  G.platforms.push(plat);
  // occasional upper one-way ledge
  if (r() < 0.45) {
    const lx = x + 40 + r() * Math.max(60, w - 220);
    G.platforms.push({ x: lx, y: y - 150 - r() * 60, w: 150 + r() * 160, h: 22, kind: 'ledge' });
    sparkArc(lx + 20, y - 195, 5);
  }
  // spark patterns: line / arc over gap / ring
  const pat = r();
  if (pat < 0.4) sparkArc(G.genX + gap * 0.15, Math.min(G.genY, y) - 130, 6);
  else if (pat < 0.75) { for (let i = 0; i < 5; i++) addSpark(x + 50 + i * 46, y - 64); }
  else { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; addSpark(x + w / 2 + Math.cos(a) * 62, y - 150 + Math.sin(a) * 62); } }
  // enemies
  const roll = r();
  if (G.chunk > 2 && roll < 0.34 + diff * 0.25) {
    const type = r() < 0.42 ? 'bucket' : r() < 0.78 ? 'bot' : 'hand';
    G.enemies.push({
      type, x: x + 70 + r() * Math.max(80, w - 160),
      y: type === 'hand' ? y - 190 - r() * 70 : y - (type === 'bucket' ? 46 : 52),
      baseY: 0, vx: type === 'bot' ? -(30 + r() * 50 + diff * 60) : 0,
      t: r() * TAU, dead: false, platY: y,
    });
    const e = G.enemies[G.enemies.length - 1]; e.baseY = e.y;
  }
  if (G.chunk > 4 && r() < 0.16) { // powerup
    const kinds = ['shield', 'egg', 'cls'];
    G.powers.push({ kind: kinds[(r() * 3) | 0], x: x + w / 2, y: y - 120, t: r() * TAU, taken: false });
  }
  G.genX = x + w; G.genY = y; G.chunk++;
}
function addSpark(x, y) { G.pickups.push({ x, y, taken: false, t: Math.random() * TAU }); }
function sparkArc(x, y, n) {
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    addSpark(x + t * 230, y - Math.sin(t * Math.PI) * 70);
  }
}
function cullWorld() {
  const left = G.camX - 500;
  G.platforms = G.platforms.filter(p => p.x + p.w > left);
  G.enemies = G.enemies.filter(e => !e.dead && e.x > left);
  G.pickups = G.pickups.filter(s => !s.taken && s.x > left);
  G.powers = G.powers.filter(p => !p.taken && p.x > left);
  G.portals = G.portals.filter(p => p.x > left);
  while (G.genX < G.camX + VW + 1600) genChunk();
}

// ---------------- Achievements ----------------
const ACH = {
  first: ['🔥 First Light', 'Finish your first run'],
  dry30: ['☂️ Dry Spell', 'Stay un-soaked for 30s'],
  combo10: ['💥 STRIKE!', 'Reach a 10× combo'],
  combo15: ['👑 Combo King', 'Reach a 15× combo'],
  dist1000: ['🏃 Marathon Match', 'Run 1,000m in one run'],
  portal3: ['🌀 World Hopper', 'Cross 3 portals in one run'],
  daily: ['📅 Daily Striker', 'Play the Daily Fuse'],
  ash50: ['🌋 Ash to Ash', 'Burn out 50 times'],
};
let portalsCrossed = 0;
function unlockAch(id) {
  if (save.ach[id]) return;
  save.ach[id] = 1; persist();
  ui.achToast.textContent = '🏆 ' + ACH[id][0] + ' — ' + ACH[id][1];
  ui.achToast.classList.remove('hidden');
  clearTimeout(unlockAch._t);
  unlockAch._t = setTimeout(() => ui.achToast.classList.add('hidden'), 3200);
  AudioSys.fanfare();
}

// ---------------- Simulation tick (fixed dt) ----------------
function tick(dt) {
  pollPad();
  G.time += dt;
  if (G.hitstop > 0) { G.hitstop -= dt; consumePresses(); return; }
  G.runTime += dt; G.dryTime += dt;
  if (G.dryTime > 30) unlockAch('dry30');
  P.px = P.x; P.py = P.y;

  // speed: auto-run + player pacing + CLS boost
  G.speed = Math.min(660, 330 + G.runTime * 4.2);
  let targetVx = G.speed + (input.right ? 150 : 0) - (input.left ? 190 : 0);
  if (G.clsT > 0) { targetVx = 880; G.clsT -= dt; }
  if (G.dragonT > 0) G.dragonT -= dt;
  P.dashCD = Math.max(0, P.dashCD - dt);
  P.invuln = Math.max(0, P.invuln - dt);
  P.coyote = P.grounded ? TUNE.coyote : Math.max(0, P.coyote - dt);
  if (input.jumpPressed) P.buffer = TUNE.buffer;
  else P.buffer = Math.max(0, P.buffer - dt);

  // dash
  if (input.dashPressed && P.dashCD <= 0 && P.dashT <= 0) {
    P.dashT = TUNE.dashTime; P.dashCD = TUNE.dashCD;
    P.vy = Math.min(P.vy, -60);
    AudioSys.dash();
    burst(P.x, P.y + 40, 14, skinById(save.skin).trail, 220, 0.4, 5, 0);
  }
  if (P.dashT > 0) {
    P.dashT -= dt;
    P.vx = TUNE.dashSpeed;
    const g = ghosts[gCursor]; gCursor = (gCursor + 1) % ghosts.length;
    g.on = true; g.x = P.x; g.y = P.y; g.life = 0.32; g.squash = P.squash; g.run = P.runPhase;
    spawnP(P.x - 10, P.y + 30 + Math.random() * 40, -260, (Math.random() - 0.5) * 80, 0.35, 5, '#ffb02e', -300);
  } else {
    const accel = P.grounded ? 2600 : 1500;
    P.vx += clamp(targetVx - P.vx, -accel * dt, accel * dt);
  }

  // jump (buffered + coyote + variable height + apex hang)
  const wasGrounded = P.grounded;
  if (P.buffer > 0 && (P.grounded || P.coyote > 0)) {
    P.vy = TUNE.jumpV; P.grounded = false; P.coyote = 0; P.buffer = 0;
    P.squashV = 7; AudioSys.jump();
    burst(P.x + 15, P.y + P.h, 8, '#f3e5c3', 140, 0.4, 4, 300);
  }
  let grav = TUNE.gravity;
  if (P.vy > 0) grav *= TUNE.fallMul;
  else if (!input.jumpHeld && P.dashT <= 0) grav *= TUNE.cutMul;
  if (Math.abs(P.vy) < 90 && !P.grounded) grav *= 0.55; // apex hang
  if (P.dashT > 0) grav *= 0.25;
  P.vy = Math.min(TUNE.maxFall, P.vy + grav * dt);

  // integrate + per-axis AABB (one-way ledges, forgiving hitbox)
  P.x += P.vx * dt;
  P.y += P.vy * dt;
  P.grounded = false;
  const feetPrev = P.py + P.h;
  for (const pl of G.platforms) {
    if (P.x + P.w < pl.x || P.x > pl.x + pl.w) continue;
    const feet = P.y + P.h;
    if (P.vy >= 0 && feetPrev <= pl.y + 14 && feet >= pl.y) {
      P.y = pl.y - P.h; P.vy = 0; P.grounded = true;
      G.lastSafe = { x: clamp(P.x, pl.x + 40, Math.max(pl.x + 40, pl.x + pl.w - 170)), y: pl.y - P.h };
    } else if (pl.kind === 'ground' && feet > pl.y + 26 && P.y < pl.y + pl.h && P.x + P.w > pl.x && P.x < pl.x + pl.w - 6) {
      // side scrape on tall ground: push up if shallow, else block pace
      if (feet - pl.y < 46) { P.y = pl.y - P.h; P.vy = Math.min(P.vy, 0); P.grounded = true; }
    }
  }
  if (P.grounded && !wasGrounded) {
    P.squashV = -8; AudioSys.land();
    burst(P.x + 15, P.y + P.h, 7, '#e8dcc0', 120, 0.35, 4, 260);
  }
  if (P.grounded) P.runPhase += dt * (6 + P.vx * 0.016);
  else P.runPhase += dt * 3;

  // squash spring (volume preserving, anchored at feet) + hat lag
  const sqTarget = P.grounded ? 1 + Math.sin(P.runPhase * 2) * 0.05 : clamp(1 - P.vy * 0.00016, 0.82, 1.22);
  P.squashV += ((sqTarget - P.squash) * 190 - P.squashV * 13) * dt;
  P.squash += P.squashV * dt;
  const hatTarget = clamp(-P.vx * 0.00035 - P.vy * 0.00012, -0.5, 0.35);
  P.hatV += ((hatTarget - P.hatTilt) * 120 - P.hatV * 9) * dt;
  P.hatTilt += P.hatV * dt;

  // distance / score / portals
  G.dist = Math.max(G.dist, P.x / 50);
  if (G.dist >= 1000) unlockAch('dist1000');
  if (G.dist >= G.nextPortalAt) {
    G.portals.push({ x: P.x + VW * 0.85, y: groundY() - 150, t: 0 });
    G.nextPortalAt += 420;
  }
  for (const po of G.portals) {
    po.t += dt;
    if (!po.crossed && P.x + P.w > po.x && P.x < po.x + 30) {
      po.crossed = true; portalsCrossed++;
      G.world = (G.world + 1) % WORLDS.length;
      G.portalFlash = REDUCED ? 0.15 : 0.55;
      AudioSys.portal();
      burst(P.x + 15, P.y + 38, 42, WORLDS[G.world].accent, 380, 0.8, 5, 120);
      showWorldToast();
      if (portalsCrossed >= 3) unlockAch('portal3');
      addScore(250, P.x, P.y - 30, 'PORTAL +250');
    }
  }
  G.portalFlash = Math.max(0, G.portalFlash - dt);
  G.stamp = Math.max(0, G.stamp - dt);
  G.trauma = Math.max(0, G.trauma - dt * 1.7);

  // combo decay
  if (G.comboTimer > 0) { G.comboTimer -= dt; if (G.comboTimer <= 0) G.combo = 0; }

  updateEntities(dt);

  // fall out of world
  if (P.y > VH + 160) hurt('fall');

  // camera: look-ahead + exponential smoothing
  const targetCamX = P.x - VW * 0.34 + clamp(P.vx * 0.14, 0, 110);
  G.camX += (targetCamX - G.camX) * Math.min(1, dt * 7);
  const targetCamY = clamp(P.y - VH * 0.55, -VH * 0.34, 60);
  G.camY += (targetCamY - G.camY) * Math.min(1, dt * 4.5);
  cullWorld();
  updateFx(dt);
  updateHud();
  consumePresses();
}
function consumePresses() { input.jumpPressed = false; input.dashPressed = false; }

function addScore(base, x, y, label) {
  const mult = 1 + Math.min(G.combo, 20) * 0.25;
  const pts = Math.round(base * mult);
  G.score += pts;
  if (label) floatText(x, y, label, '#c8ff2e', 20);
  return pts;
}
function bumpCombo(x, y) {
  G.combo++; G.comboTimer = 2.6;
  G.bestCombo = Math.max(G.bestCombo, G.combo);
  if (G.combo === 10) { // STRIKE stamp moment
    G.stamp = 1.15; G.hitstop = REDUCED ? 0 : 0.09; G.trauma = Math.min(1, G.trauma + 0.35);
    AudioSys.stamp(); unlockAch('combo10');
    burst(x, y, 36, '#c8ff2e', 420, 0.9, 6, 600);
    burst(x, y, 20, '#ffb02e', 320, 0.8, 5, 600);
  }
  if (G.combo >= 15) unlockAch('combo15');
  ui.combo.classList.remove('hidden');
  ui.combo.textContent = '🔥 COMBO ×' + G.combo;
  ui.combo.style.animation = 'none'; void ui.combo.offsetWidth; ui.combo.style.animation = '';
}

function updateEntities(dt) {
  const cx = P.x + P.w / 2, cy = P.y + P.h / 2;
  // sparks (magnet when dragon buddy active)
  for (const s of G.pickups) {
    if (s.taken) continue;
    s.t += dt * 4;
    const dx = cx - s.x, dy = cy - s.y, d2 = dx * dx + dy * dy;
    if (G.dragonT > 0 && d2 < 340 * 340) { s.x += dx * dt * 6; s.y += dy * dt * 6; }
    if (d2 < 52 * 52) {
      s.taken = true; G.sparks++;
      bumpCombo(s.x, s.y);
      addScore(25, s.x, s.y - 18, '+25 ✦');
      AudioSys.spark(G.combo);
      burst(s.x, s.y, 9, '#ffd23e', 190, 0.45, 4, 60);
    }
  }
  // powerups
  for (const pw of G.powers) {
    if (pw.taken) continue;
    pw.t += dt * 3;
    const dx = cx - pw.x, dy = cy - (pw.y + Math.sin(pw.t) * 8);
    if (dx * dx + dy * dy < 64 * 64) {
      pw.taken = true; AudioSys.power();
      if (pw.kind === 'shield') { G.shield = true; floatText(cx, P.y - 26, '🎩 HAT SHIELD!', '#f7f4ea', 23); }
      if (pw.kind === 'egg') { G.dragonT = 14; floatText(cx, P.y - 26, '🐲 BABY DRAGON!', '#c8ff2e', 23); }
      if (pw.kind === 'cls') { G.clsT = 4.5; AudioSys.cls(); floatText(cx, P.y - 26, '🏎️ CLS BOOST!', '#00f0ff', 25); G.trauma = Math.min(1, G.trauma + 0.3); }
      burst(pw.x, pw.y, 26, '#ffd23e', 300, 0.7, 5, 200);
      addScore(100, pw.x, pw.y - 40, '+100');
    }
  }
  // enemies
  for (const e of G.enemies) {
    if (e.dead) continue;
    e.t += dt;
    if (e.type === 'bot') e.x += e.vx * dt;
    if (e.type === 'hand') {
      e.y = e.baseY + Math.sin(e.t * 2.1) * 34;
      if (Math.abs(e.x - P.x) < 330) e.x += clamp(P.x - e.x, -1, 1) * 55 * dt; // lazy grab drift
    }
    const ew = e.type === 'hand' ? 74 : 52, eh = e.type === 'hand' ? 62 : 52;
    const overlap = P.x + 6 < e.x + ew && P.x + P.w - 6 > e.x && P.y + 8 < e.y + eh && P.y + P.h > e.y + 6;
    if (!overlap) continue;
    const stomping = P.vy > 160 && (P.py + P.h) <= e.y + 30;
    if (G.clsT > 0 || P.dashT > 0 && e.type !== 'bucket') {
      killEnemy(e, true);
    } else if (stomping && e.type !== 'bucket') {
      killEnemy(e, false);
      P.vy = input.jumpHeld ? -980 : -640;
      P.squashV = 8;
    } else if (P.invuln <= 0) {
      hurt(e.type === 'bucket' ? 'soak' : e.type === 'hand' ? 'grab' : 'bot');
      if (e.type === 'bucket') { e.dead = true; burst(e.x + 26, e.y + 20, 30, '#4db8ff', 320, 0.7, 5, 700); }
    }
  }
  // dragon buddy zaps nearest enemy
  if (G.dragonT > 0 && Math.random() < dt * 1.6) {
    let best = null, bd = 460;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const d = Math.abs(e.x - P.x);
      if (d < bd) { bd = d; best = e; }
    }
    if (best) {
      burst(best.x + 26, best.y + 26, 22, '#b06bff', 300, 0.55, 5, 200);
      floatText(best.x + 26, best.y - 14, '🐲 zap!', '#d8b0ff', 18);
      killEnemy(best, true);
    }
  }
  // ambient flame particles
  if (Math.random() < dt * 22)
    spawnP(cx + (Math.random() - 0.5) * 10, P.y - 6, -P.vx * 0.12, -70 - Math.random() * 60, 0.4, 4, skinById(save.skin).flame, -260);
  if (G.clsT > 0 && Math.random() < dt * 40)
    spawnP(P.x - 16, P.y + P.h - 8, -420, (Math.random() - 0.5) * 60, 0.4, 6, '#cfd8e3', 0);
}
function killEnemy(e, smashed) {
  e.dead = true;
  bumpCombo(e.x + 26, e.y);
  addScore(smashed ? 60 : 80, e.x + 26, e.y - 16, smashed ? 'SMASH +60' : 'STOMP +80');
  AudioSys.stomp();
  G.hitstop = REDUCED ? 0 : Math.max(G.hitstop, 0.045);
  G.trauma = Math.min(1, G.trauma + 0.22);
  const colors = { bucket: '#4db8ff', bot: '#9fe870', hand: '#cfd8e3' };
  burst(e.x + 26, e.y + 26, 24, colors[e.type] || '#fff', 330, 0.65, 5, 650);
}

const DEATHS = {
  soak: ['EXTINGUISHED', 'Soaked!', 'A bucket of water ended the show. Matchy is now a damp stick with dreams.'],
  grab: ['GRABBED', 'The hand got him!', 'The giant robot hand finally caught up. It just wanted a high-five. Probably.'],
  bot: ['BOOM', 'Bot-ched it!', 'A blocky bot went kaboom. Matchy\'s hat is still orbiting.'],
  fall: ['ASHES', 'Down he goes!', 'Matchy fell through the world. The multiverse sends its regards.'],
  generic: ['BURNED OUT', 'Burned out!', 'Every flame flickers. Strike again, little match.'],
};
function hurt(cause) {
  if (P.invuln > 0 && cause !== 'fall') return;
  if (G.shield && cause !== 'fall') {
    G.shield = false; P.invuln = 1.6; G.dryTime = 0;
    AudioSys.shieldBreak();
    floatText(P.x + 15, P.y - 30, '🎩 SHIELD SAVED YOU!', '#f7f4ea', 22);
    burst(P.x + 15, P.y + 30, 26, '#f7f4ea', 320, 0.6, 5, 300);
    G.trauma = Math.min(1, G.trauma + 0.4);
    updateHud(true);
    return;
  }
  G.fuse--; G.dryTime = 0; G.combo = 0;
  AudioSys.hurt();
  G.trauma = Math.min(1, G.trauma + 0.65);
  G.hitstop = REDUCED ? 0 : 0.07;
  burst(P.x + 15, P.y + 38, 30, cause === 'soak' ? '#4db8ff' : '#ff5a2e', 360, 0.7, 5, 600);
  if (G.fuse <= 0) { gameOver(cause); return; }
  P.invuln = 1.8;
  if (cause === 'fall') {
    P.x = G.lastSafe.x; P.y = G.lastSafe.y - 10; P.vy = -420; P.vx = G.speed;
    G.camX = P.x - VW * 0.34;
    floatText(P.x + 15, P.y - 30, '🔥 ' + G.fuse + ' fuse left!', '#ffb02e', 22);
  } else {
    P.vy = -560;
    floatText(P.x + 15, P.y - 30, cause === 'soak' ? '💧 SOAKED!' : '💥 OUCH!', '#ffb02e', 23);
  }
  updateHud(true);
}
function updateFx(dt) {
  for (const p of particles) {
    if (!p.on) continue;
    p.life -= dt;
    if (p.life <= 0) { p.on = false; continue; }
    p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
  }
  for (const f of floaters) if (f.on) { f.life -= dt; f.y -= 46 * dt; if (f.life <= 0) f.on = false; }
  for (const g of ghosts) if (g.on) { g.life -= dt; if (g.life <= 0) g.on = false; }
}

// ---------------- Rendering ----------------
function rr(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function drawBackground(alpha) {
  const w = WORLDS[G.world];
  const grad = ctx.createLinearGradient(0, 0, 0, VH);
  grad.addColorStop(0, w.sky[0]); grad.addColorStop(1, w.sky[1]);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VW, VH);
  const t = G.time;
  // sun / moon disc
  ctx.fillStyle = G.world === 1 ? '#ff2e88' : G.world === 3 ? '#ffd23e' : '#fff3cf';
  ctx.beginPath(); ctx.arc(VW * 0.8, VH * 0.2, 52, 0, TAU); ctx.fill();
  if (G.world === 1) { // synthwave stripes
    ctx.fillStyle = w.sky[1];
    for (let i = 0; i < 4; i++) ctx.fillRect(VW * 0.8 - 54, VH * 0.2 + 6 + i * 13, 108, 4 + i * 2);
  }
  const par = REDUCED ? 0.3 : 1;
  // far layer
  ctx.fillStyle = w.far;
  const farOff = (G.camX * 0.18 * par) % 340;
  for (let i = -1; i < VW / 340 + 2; i++) {
    const idx = Math.floor(G.camX * 0.18 * par / 340) + i;
    const x = i * 340 - farOff, hgt = 120 + hash2(idx, G.world * 7) * 190;
    if (G.world === 1 || G.world === 3) { // rooftops / domes
      ctx.fillRect(x, VH * 0.82 - hgt, 300, hgt);
      if (G.world === 3) { ctx.beginPath(); ctx.arc(x + 150, VH * 0.82 - hgt, 74, Math.PI, 0); ctx.fill(); }
    } else if (G.world === 2) { // voxel hills
      ctx.fillRect(x, VH * 0.82 - hgt, 340, hgt);
      ctx.fillRect(x + 60, VH * 0.82 - hgt - 44, 120, 44);
    } else { // rolling hills / snowy pines silhouette
      ctx.beginPath(); ctx.ellipse(x + 170, VH * 0.86, 230, hgt * 0.62, 0, Math.PI, 0); ctx.fill();
    }
  }
  // mid layer details
  const midOff = (G.camX * 0.45 * par) % 260;
  for (let i = -1; i < VW / 260 + 2; i++) {
    const idx = Math.floor(G.camX * 0.45 * par / 260) + i;
    const x = i * 260 - midOff, base = VH * 0.86, hgt = 70 + hash2(idx, 99 + G.world) * 130;
    ctx.fillStyle = w.mid;
    if (G.world === 1) { // neon signs
      ctx.fillRect(x + 30, base - hgt, 150, hgt);
      ctx.fillStyle = hash2(idx, 5) > 0.5 ? '#00f0ff' : '#ff2e88';
      for (let wy = 0; wy < 4; wy++) for (let wx = 0; wx < 3; wx++)
        if (hash2(idx * 9 + wx, wy) > 0.45) ctx.fillRect(x + 48 + wx * 42, base - hgt + 16 + wy * 34, 20, 13);
    } else if (G.world === 3) { // carpet medallion pillars
      ctx.fillRect(x + 105, base - hgt - 60, 26, hgt + 60);
      ctx.save(); ctx.translate(x + 118, base - hgt - 95); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#c9a227'; ctx.fillRect(-34, -34, 68, 68);
      ctx.fillStyle = '#7a1f2b'; ctx.fillRect(-20, -20, 40, 40); ctx.restore();
    } else if (G.world === 4 || G.world === 0) { // pines / ink trees
      ctx.fillRect(x + 122, base - 46, 12, 46);
      for (let s = 0; s < 3; s++) {
        const tw = 96 - s * 24, ty = base - 40 - s * 42;
        ctx.beginPath(); ctx.moveTo(x + 128 - tw / 2, ty); ctx.lineTo(x + 128 + tw / 2, ty);
        ctx.lineTo(x + 128, ty - 58); ctx.closePath(); ctx.fill();
      }
      if (G.world === 4) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + 128, base - 196, 13, 0, TAU); ctx.fill(); }
    } else { // voxel trees
      ctx.fillRect(x + 116, base - 70, 24, 70);
      ctx.fillStyle = '#3f8f4f'; ctx.fillRect(x + 78, base - 168, 100, 100);
      ctx.fillStyle = '#58b368'; ctx.fillRect(x + 92, base - 182, 72, 30);
    }
  }
  // weather / ambience particles drawn cheaply
  if (G.world === 4) {
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 46; i++) {
      const sx = ((hash2(i, 3) * VW * 1.4 - G.camX * 0.6 - t * 60) % (VW + 40) + VW + 40) % (VW + 40) - 20;
      const sy = (hash2(i, 8) * VH + t * (46 + hash2(i, 1) * 60)) % VH;
      ctx.beginPath(); ctx.arc(sx, sy, 2 + hash2(i, 2) * 2.6, 0, TAU); ctx.fill();
    }
  }
  if (G.world === 1) {
    ctx.strokeStyle = 'rgba(0,240,255,.35)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) { ctx.moveTo(0, VH * 0.86 + i * i * 1.1); ctx.lineTo(VW, VH * 0.86 + i * i * 1.1); }
    ctx.stroke();
  }
}
function drawPlatform(pl) {
  const w = WORLDS[G.world];
  const x = pl.x - G.camX, y = pl.y - G.camY;
  if (x + pl.w < -40 || x > VW + 40) return;
  ctx.fillStyle = w.plat;
  ctx.fillRect(x, y, pl.w, Math.min(pl.h, VH - y + 80));
  // themed body pattern (culled, cheap)
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, pl.w, Math.min(pl.h, 190)); ctx.clip();
  if (G.world === 2) {
    ctx.fillStyle = 'rgba(0,0,0,.16)';
    const off = ((pl.x % 48) + 48) % 48;
    for (let bx = x - off; bx < x + pl.w; bx += 48) ctx.fillRect(bx, y, 3, 190);
    for (let by = y + 46; by < y + 190; by += 46) ctx.fillRect(x, by, pl.w, 3);
  } else if (G.world === 3) {
    ctx.strokeStyle = 'rgba(201,162,39,.55)'; ctx.lineWidth = 3;
    for (let bx = x + 44; bx < x + pl.w; bx += 92) {
      ctx.save(); ctx.translate(bx, y + 78); ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-30, -30, 60, 60); ctx.restore();
    }
  } else if (G.world === 1) {
    ctx.fillStyle = 'rgba(0,240,255,.14)';
    for (let bx = x + 26; bx < x + pl.w; bx += 84) ctx.fillRect(bx, y + 34, 44, 8);
  } else {
    ctx.fillStyle = 'rgba(0,0,0,.13)';
    for (let bx = x + 30; bx < x + pl.w; bx += 74) ctx.beginPath(), ctx.ellipse(bx, y + 66 + hash2(bx | 0, 4) * 60, 22, 9, 0, 0, TAU), ctx.fill();
  }
  ctx.restore();
  // top cap
  ctx.fillStyle = w.platTop;
  rr(x - 3, y - 7, pl.w + 6, 20, 9); ctx.fill();
  ctx.strokeStyle = w.edge; ctx.lineWidth = 3;
  rr(x - 3, y - 7, pl.w + 6, 20, 9); ctx.stroke();
  if (pl.kind === 'ledge') { // tassels / supports hint one-way
    ctx.strokeStyle = w.edge; ctx.lineWidth = 3;
    for (let bx = x + 18; bx < x + pl.w; bx += 42) {
      ctx.beginPath(); ctx.moveTo(bx, y + 13); ctx.lineTo(bx - 5, y + 30); ctx.stroke();
    }
  }
}
function drawSpark(s) {
  const x = s.x - G.camX, y = s.y - G.camY + Math.sin(s.t) * 5;
  if (x < -40 || x > VW + 40) return;
  const r = 11 + Math.sin(s.t * 1.7) * 2.4;
  ctx.save(); ctx.translate(x, y); ctx.rotate(s.t * 0.6);
  ctx.fillStyle = '#ffd23e'; ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU, rad = i % 2 ? r * 0.42 : r;
    i ? ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, TAU); ctx.fill();
  ctx.restore();
}
function drawPower(pw) {
  const x = pw.x - G.camX, y = pw.y - G.camY + Math.sin(pw.t) * 8;
  if (x < -60 || x > VW + 60) return;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(255,210,62,.30)';
  ctx.beginPath(); ctx.arc(0, 0, 34 + Math.sin(pw.t * 2) * 4, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 3;
  if (pw.kind === 'shield') { // spare bowler hat
    ctx.fillStyle = '#17141f';
    ctx.beginPath(); ctx.ellipse(0, 8, 30, 8, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 8, 19, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e62e2d'; ctx.fillRect(-19, 0, 38, 7);
  } else if (pw.kind === 'egg') { // dragon egg
    ctx.fillStyle = '#2e2a33';
    ctx.beginPath(); ctx.ellipse(0, 2, 20, 27, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b06bff';
    [[-8, -8], [7, -14], [0, 6], [-11, 10], [10, 12]].forEach(([ex, ey]) => {
      ctx.beginPath(); ctx.arc(ex, ey, 4.4, 0, TAU); ctx.fill();
    });
  } else { // CLS boost badge
    ctx.fillStyle = '#14161c'; rr(-34, -14, 68, 26, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9fd8ff'; rr(-16, -24, 34, 16, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0b0a0f';
    [-19, 19].forEach(wx => { ctx.beginPath(); ctx.arc(wx, 13, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#cfd8e3'; ctx.beginPath(); ctx.arc(wx, 13, 4, 0, TAU); ctx.fill(); ctx.fillStyle = '#0b0a0f'; });
    ctx.fillStyle = '#ffd23e'; ctx.font = '900 13px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillText('CLS', 0, 4);
  }
  ctx.restore();
}
function drawEnemy(e) {
  const x = e.x - G.camX, y = e.y - G.camY;
  if (x < -110 || x > VW + 110) return;
  ctx.save(); ctx.translate(x, y);
  ctx.lineWidth = 3.4; ctx.strokeStyle = '#0b0a0f';
  if (e.type === 'bucket') {
    ctx.fillStyle = '#8fa3b5';
    ctx.beginPath(); ctx.moveTo(4, 8); ctx.lineTo(48, 8); ctx.lineTo(42, 50); ctx.lineTo(10, 50); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4db8ff';
    ctx.beginPath(); ctx.ellipse(26, 9 + Math.sin(e.t * 5) * 1.6, 22, 6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(26, 2, 21, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.fillStyle = '#0b0a0f';
    ctx.beginPath(); ctx.arc(18, 28, 3, 0, TAU); ctx.arc(34, 28, 3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(26, 40, 7, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    if (Math.random() < 0.06) spawnP(e.x + 26, e.y + 4, (Math.random() - 0.5) * 40, -50, 0.5, 3.4, '#4db8ff', 500);
  } else if (e.type === 'bot') { // blocky creeper-like bot
    const bob = Math.abs(Math.sin(e.t * 9)) * 4;
    ctx.translate(0, -bob);
    ctx.fillStyle = '#58b368'; rr(6, 2, 42, 42, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3f8f4f';
    [[10, 8], [34, 14], [16, 32], [38, 36]].forEach(([bx, by]) => ctx.fillRect(bx, by, 9, 9));
    ctx.fillStyle = '#0b0a0f';
    ctx.fillRect(14, 16, 9, 11); ctx.fillRect(32, 16, 9, 11);
    ctx.fillRect(23, 27, 9, 12); ctx.fillRect(17, 36, 7, 8); ctx.fillRect(31, 36, 7, 8);
    ctx.fillStyle = '#2e4a2e';
    ctx.fillRect(10, 44, 13, 9); ctx.fillRect(32, 44, 13, 9);
    if (Math.sin(e.t * 6) > 0.82) { ctx.fillStyle = '#fff'; rr(6, 2, 42, 42, 5); ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1; }
  } else { // giant robot hand
    ctx.rotate(Math.sin(e.t * 2.1) * 0.14);
    ctx.fillStyle = '#b9c6d4';
    rr(8, 16, 52, 42, 14); ctx.fill(); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const fx = 12 + i * 14, fl = 26 - Math.abs(i - 1.5) * 4 + Math.sin(e.t * 3 + i) * 4;
      rr(fx, 16 - fl, 11, fl + 8, 5); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fx, 16 - fl * 0.45); ctx.lineTo(fx + 11, 16 - fl * 0.45); ctx.stroke();
    }
    rr(56, 30, 20, 12, 6); ctx.fill(); ctx.stroke(); // thumb
    ctx.fillStyle = '#e62e2d';
    ctx.beginPath(); ctx.arc(34, 37, 7 + Math.sin(e.t * 5) * 1.6, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(230,46,45,.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(34, 37, 14 + Math.sin(e.t * 5) * 3, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}
function drawPortal(po) {
  const x = po.x - G.camX, y = po.y - G.camY;
  if (x < -140 || x > VW + 140) return;
  const next = WORLDS[(G.world + 1) % WORLDS.length];
  ctx.save(); ctx.translate(x, y);
  for (let i = 3; i >= 0; i--) {
    ctx.strokeStyle = i % 2 ? next.accent : '#f7f4ea';
    ctx.lineWidth = 7 - i;
    ctx.globalAlpha = 0.9 - i * 0.16;
    ctx.beginPath();
    ctx.ellipse(0, 0, 40 + i * 11, 86 + i * 13, Math.sin(po.t * 2 + i) * 0.1, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f7f4ea'; ctx.font = '900 15px Trebuchet MS'; ctx.textAlign = 'center';
  ctx.fillText('PORTAL', 0, -112);
  ctx.restore();
  if (Math.random() < 0.5)
    spawnP(po.x + (Math.random() - 0.5) * 70, po.y + (Math.random() - 0.5) * 150, 30, -40, 0.6, 4, next.accent, -80);
}

// Matchy: pure vector rubber-hose. Long wooden body, round red head (not
// oversized), tilted bowler, thin black limbs, white gloves, brown shoes.
function drawMatchy(x, y, opts = {}) {
  const skin = skinById(opts.skin || save.skin);
  const squash = opts.squash ?? P.squash;
  const run = opts.run ?? P.runPhase;
  const airborne = opts.airborne ?? !P.grounded;
  const ghost = !!opts.ghost;
  ctx.save();
  ctx.translate(x + 15, y + P.h); // anchor at feet
  if (ghost) ctx.globalAlpha = opts.alpha ?? 0.3;
  ctx.scale(1 / Math.sqrt(squash), squash); // volume preserving
  const t = G.time;
  const legSwing = airborne ? 0.55 : Math.sin(run) * 0.85;
  const armSwing = airborne ? -2.5 : Math.sin(run) * 0.9;
  ctx.lineCap = 'round';
  // legs (quadratic rubber hose)
  for (const s of [-1, 1]) {
    const ph = legSwing * s;
    const fx = Math.sin(ph) * 17, fy = airborne ? -8 - Math.cos(ph) * 5 : -Math.max(0, Math.cos(ph)) * 9;
    ctx.strokeStyle = '#141118'; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(0, -26);
    ctx.quadraticCurveTo(fx * 0.4 + 7, -14, fx, fy - 4); ctx.stroke();
    // brown shoe
    ctx.fillStyle = skin.shoe; ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(fx + 6, fy - 3, 12, 6, 0, 0, TAU); ctx.fill(); ctx.stroke();
  }
  // long light wooden stick body
  ctx.fillStyle = skin.wood; ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 3.2;
  rr(-8.5, -62, 17, 42, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(120,78,36,.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-3, -58); ctx.quadraticCurveTo(1, -42, -3, -26); ctx.stroke();
  if (save.skin === 'gangster' && !opts.skin) { // pinstripe vest
    ctx.fillStyle = '#26222e'; rr(-8.5, -62, 17, 30, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(247,244,234,.5)'; ctx.lineWidth = 1.4;
    [-4, 0, 4].forEach(lx => { ctx.beginPath(); ctx.moveTo(lx, -60); ctx.lineTo(lx, -34); ctx.stroke(); });
    ctx.fillStyle = '#e62e2d'; ctx.beginPath();
    ctx.moveTo(0, -60); ctx.lineTo(4, -48); ctx.lineTo(0, -38); ctx.lineTo(-4, -48); ctx.closePath(); ctx.fill();
  }
  if (save.skin === 'operator' && !opts.skin) { // vest + strap
    ctx.fillStyle = '#3d4a2f'; rr(-9.5, -60, 19, 26, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2c3620'; ctx.fillRect(-9, -48, 18, 5);
  }
  // arms
  for (const s of [-1, 1]) {
    const ph = armSwing * s + (s < 0 ? Math.PI : 0);
    const hx = airborne ? s * 24 : Math.sin(ph) * 20 + 4;
    const hy = airborne ? -78 + Math.sin(t * 9 + s) * 4 : -38 + Math.cos(ph) * 9;
    ctx.strokeStyle = '#141118'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(0, -56);
    ctx.quadraticCurveTo(hx * 0.55, -50 + (airborne ? -14 : 8), hx, hy); ctx.stroke();
    // white glove
    ctx.fillStyle = skin.glove; ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(hx, hy, 8.4, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(hx + 6, hy - 5, 4.4, 0, TAU); ctx.fill(); ctx.stroke();
  }
  // round red head
  const headY = -76;
  ctx.fillStyle = skin.head; ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(1, headY, 16.5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.ellipse(-5, headY - 7, 6, 4, -0.6, 0, TAU); ctx.fill();
  // face
  const blink = (t % 3.4) > 3.26;
  ctx.fillStyle = '#0b0a0f';
  if (save.skin === 'gangster' && !opts.skin) {
    ctx.fillRect(-9, headY - 6, 22, 7);
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(-6, headY - 5, 6, 2.4);
  } else if (blink) {
    ctx.fillRect(-6, headY - 3, 7, 2.2); ctx.fillRect(6, headY - 3, 7, 2.2);
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(-2, headY - 3, 5.6, 7, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(9, headY - 3, 5.2, 6.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0b0a0f';
    const look = airborne ? -1.6 : 1.8;
    ctx.beginPath(); ctx.arc(-2 + look, headY - 2, 2.5, 0, TAU); ctx.arc(9 + look, headY - 2, 2.5, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 2.6;
  ctx.beginPath();
  if (airborne && P.vy > 500) ctx.arc(5, headY + 8, 4.6, 0, TAU); // "o" mouth falling
  else ctx.arc(4, headY + 3, 7.5, 0.15 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  // tiny flame on head
  const fl = 1 + Math.sin(t * 17) * 0.16 + Math.sin(t * 29) * 0.08;
  ctx.save(); ctx.translate(2, headY - 15); ctx.scale(fl, fl * (1 + Math.sin(t * 23) * 0.12));
  ctx.rotate(clamp(-P.vx * 0.00045, -0.5, 0.2));
  ctx.fillStyle = skin.flame;
  ctx.beginPath(); ctx.moveTo(0, -17);
  ctx.quadraticCurveTo(8, -6, 5, 1); ctx.quadraticCurveTo(2, 5, 0, 5);
  ctx.quadraticCurveTo(-6, 3, -5, -4); ctx.quadraticCurveTo(-4, -10, 0, -17);
  ctx.fill();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.ellipse(0, -3, 3, 5.4, 0, 0, TAU); ctx.fill();
  ctx.restore();
  // hat with lag spring (skin variants)
  ctx.save();
  ctx.translate(1, headY - 11);
  ctx.rotate(-0.22 + (opts.ghost ? 0 : P.hatTilt) + (P.dead ? P.crownFall : 0));
  const skinId = opts.skin || save.skin;
  if (skinId === 'shah') { // crown (falls off on death)
    ctx.fillStyle = '#ffd23e'; ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-15, 2); ctx.lineTo(-15, -13); ctx.lineTo(-7, -5); ctx.lineTo(0, -17);
    ctx.lineTo(7, -5); ctx.lineTo(15, -13); ctx.lineTo(15, 2); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e62e2d'; ctx.beginPath(); ctx.arc(0, -3, 3.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#00b8a9'; ctx.beginPath(); ctx.arc(-9, -3, 2.8, 0, TAU); ctx.arc(9, -3, 2.8, 0, TAU); ctx.fill();
  } else if (skinId === 'operator') { // helmet + goggles
    ctx.fillStyle = skin.hat; ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 3, 18, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.fillRect(-19, 1, 38, 5); ctx.strokeRect(-19, 1, 38, 5);
    ctx.fillStyle = '#22303f'; rr(-13, -9, 26, 8, 4); ctx.fill();
    ctx.fillStyle = 'rgba(159,216,255,.85)'; rr(-11, -8, 10, 6, 3); ctx.fill(); rr(2, -8, 10, 6, 3); ctx.fill();
  } else { // tilted black bowler / fedora
    ctx.fillStyle = skin.hat; ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 3;
    const brim = skinId === 'gangster' ? 27 : 23;
    ctx.beginPath(); ctx.ellipse(0, 2, brim, 6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 2, skinId === 'gangster' ? 14 : 15.5, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = skinId === 'neon' ? '#ff2e88' : '#e62e2d';
    ctx.fillRect(skinId === 'gangster' ? -14 : -15.5, -4, skinId === 'gangster' ? 28 : 31, 6);
  }
  ctx.restore();
  // hat shield bubble
  if (G.shield && !ghost && G.state === 'playing') {
    ctx.strokeStyle = 'rgba(247,244,234,.85)'; ctx.lineWidth = 3;
    ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 30;
    ctx.beginPath(); ctx.arc(0, -48, 52, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}
function drawDragon(x, y) {
  const t = G.time, flap = Math.sin(t * 13) * 0.7;
  ctx.save(); ctx.translate(x, y + Math.sin(t * 3.2) * 7);
  ctx.lineWidth = 3; ctx.strokeStyle = '#0b0a0f';
  // wings
  ctx.fillStyle = '#6b4a9e';
  for (const s of [-1, 1]) {
    ctx.save(); ctx.rotate(s * (0.5 + flap * 0.55));
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(s * 30, -22, s * 44, -8);
    ctx.quadraticCurveTo(s * 26, -2, s * 30, 8);
    ctx.quadraticCurveTo(s * 14, 4, 0, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // chubby black baby dragon body
  ctx.fillStyle = '#2e2a33';
  ctx.beginPath(); ctx.ellipse(0, 4, 19, 16, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4a4356';
  ctx.beginPath(); ctx.ellipse(3, 9, 11, 9, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2e2a33';
  ctx.beginPath(); ctx.arc(14, -10, 12, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(24, -6, 8, 6, 0, 0, TAU); ctx.fill(); ctx.stroke();
  // horns + glowing purple eyes
  ctx.fillStyle = '#f3e5c3';
  ctx.beginPath(); ctx.moveTo(6, -19); ctx.lineTo(2, -29); ctx.lineTo(12, -21); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c77dff';
  ctx.beginPath(); ctx.arc(17, -12, 3.6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(18, -13, 1.3, 0, TAU); ctx.fill();
  // tail
  ctx.strokeStyle = '#2e2a33'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-16, 10);
  ctx.quadraticCurveTo(-32, 14 + Math.sin(t * 6) * 5, -38, 2); ctx.stroke();
  ctx.restore();
  if (Math.random() < 0.3)
    spawnP(x + 30, y - 4, 130, (Math.random() - 0.5) * 50, 0.4, 4, '#b06bff', -60);
}
function drawClsCar(x, y) {
  // sleek black coupe silhouette Matchy rides during CLS boost
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#101216'; ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-86, -16);
  ctx.quadraticCurveTo(-92, -34, -58, -38);
  ctx.quadraticCurveTo(-30, -62, 8, -62);
  ctx.quadraticCurveTo(46, -60, 66, -40);
  ctx.quadraticCurveTo(94, -34, 94, -16);
  ctx.lineTo(88, -4); ctx.lineTo(-80, -4); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#9fd8ff';
  ctx.beginPath();
  ctx.moveTo(-34, -42); ctx.quadraticCurveTo(-18, -57, 6, -57);
  ctx.quadraticCurveTo(34, -56, 50, -42); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(247,244,234,.65)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-84, -26); ctx.quadraticCurveTo(0, -34, 90, -24); ctx.stroke();
  ctx.fillStyle = '#ffd23e'; ctx.beginPath(); ctx.ellipse(88, -22, 7, 4.4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e62e2d'; ctx.beginPath(); ctx.ellipse(-86, -24, 6, 4, 0, 0, TAU); ctx.fill();
  for (const wx of [-52, 56]) {
    ctx.fillStyle = '#05060a'; ctx.beginPath(); ctx.arc(wx, -4, 17, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#cfd8e3'; ctx.lineWidth = 3.4;
    for (let i = 0; i < 5; i++) {
      const a = G.time * 22 + i / 5 * TAU;
      ctx.beginPath(); ctx.moveTo(wx, -4);
      ctx.lineTo(wx + Math.cos(a) * 12, -4 + Math.sin(a) * 12); ctx.stroke();
    }
    ctx.strokeStyle = '#0b0a0f';
  }
  ctx.restore();
}

function render(alpha) {
  drawBackground(alpha);
  // trauma shake (trauma^2)
  const sh = REDUCED ? 0 : G.trauma * G.trauma * 22;
  const shX = sh ? (Math.random() - 0.5) * 2 * sh : 0;
  const shY = sh ? (Math.random() - 0.5) * 2 * sh : 0;
  ctx.save();
  ctx.translate(shX, shY);
  for (const pl of G.platforms) drawPlatform(pl);
  for (const po of G.portals) if (!po.crossed) drawPortal(po);
  for (const s of G.pickups) if (!s.taken) drawSpark(s);
  for (const pw of G.powers) if (!pw.taken) drawPower(pw);
  for (const e of G.enemies) if (!e.dead) drawEnemy(e);
  // particles
  for (const p of particles) {
    if (!p.on) continue;
    const x = p.x - G.camX, y = p.y - G.camY;
    if (x < -30 || x > VW + 30) continue;
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    if (p.shape === 1) { // confetti matchstick
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot);
      ctx.fillRect(-p.size * 0.3, -p.size, p.size * 0.6, p.size * 2);
      ctx.fillStyle = '#e62e2d'; ctx.beginPath(); ctx.arc(0, -p.size, p.size * 0.45, 0, TAU); ctx.fill();
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(x, y, p.size, 0, TAU); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // interpolated player position
  const ix = lerp(P.px, P.x, alpha), iy = lerp(P.py, P.y, alpha);
  const sx = ix - G.camX, sy = iy - G.camY;
  // dash ghosts
  for (const g of ghosts) if (g.on)
    drawMatchy(g.x - G.camX, g.y - G.camY, { ghost: true, alpha: g.life * 0.85, squash: g.squash, run: g.run, airborne: true });
  if (G.clsT > 0 && G.state === 'playing') drawClsCar(sx + 15, sy + P.h + 4);
  if (G.dragonT > 0 && G.state === 'playing') drawDragon(sx - 52, sy - 26);
  const blinkOff = P.invuln > 0 && G.state === 'playing' && ((G.time * 14) | 0) % 2 === 0;
  if (!blinkOff) drawMatchy(sx, sy - (G.clsT > 0 ? 34 : 0));
  // floaters
  ctx.textAlign = 'center';
  for (const f of floaters) {
    if (!f.on) continue;
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.font = '900 ' + f.size + 'px Trebuchet MS';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(11,10,15,.75)';
    const fx = f.x - G.camX, fy = f.y - G.camY;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color; ctx.fillText(f.text, fx, fy);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // portal flash + vignette
  if (G.portalFlash > 0) {
    ctx.fillStyle = 'rgba(247,244,234,' + (G.portalFlash * 0.75) + ')';
    ctx.fillRect(0, 0, VW, VH);
  }
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.42, VW / 2, VH / 2, Math.max(VW, VH) * 0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(11,10,15,.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
  // film grain (pre-baked tile, low alpha; skipped on low quality / reduced motion)
  if (quality > 0.5 && !REDUCED) {
    if (!grainPat) grainPat = ctx.createPattern(grain, 'repeat');
    ctx.save();
    ctx.globalAlpha = G.world === 0 ? 0.10 : 0.055;
    ctx.translate((Math.random() * 128) | 0, (Math.random() * 128) | 0);
    ctx.fillStyle = grainPat;
    ctx.fillRect(-128, -128, VW + 256, VH + 256);
    ctx.restore();
  }
  // STRIKE stamp
  if (G.stamp > 0) {
    const p = 1 - G.stamp / 1.15;
    const scale = p < 0.18 ? 2.4 - p * 7.8 : 1;
    ctx.save();
    ctx.translate(VW / 2, VH * 0.34); ctx.rotate(-0.09); ctx.scale(scale, scale);
    ctx.globalAlpha = clamp(G.stamp * 2.2, 0, 1);
    ctx.font = '900 74px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.lineWidth = 12; ctx.strokeStyle = '#0b0a0f';
    ctx.strokeText('STRIKE!', 0, 0);
    ctx.fillStyle = '#c8ff2e'; ctx.fillText('STRIKE!', 0, 0);
    ctx.font = '900 24px Trebuchet MS'; ctx.fillStyle = '#f7f4ea';
    ctx.fillText('10× COMBO', 0, 36);
    ctx.restore();
  }
  if (G.devHud) {
    ctx.fillStyle = 'rgba(11,10,15,.78)'; ctx.fillRect(10, VH - 96, 300, 86);
    ctx.fillStyle = '#c8ff2e'; ctx.font = '700 15px monospace'; ctx.textAlign = 'left';
    ctx.fillText('FPS ' + G.fps.toFixed(0) + '  frame ' + G.frameMs.toFixed(1) + 'ms  Q ' + quality.toFixed(2), 20, VH - 70);
    ctx.fillText('ent P' + G.platforms.length + ' E' + G.enemies.length + ' S' + G.pickups.length +
      ' part ' + particles.filter(p => p.on).length, 20, VH - 46);
    ctx.fillText('x ' + P.x.toFixed(0) + ' vx ' + P.vx.toFixed(0) + ' vy ' + P.vy.toFixed(0) +
      ' world ' + WORLDS[G.world].id, 20, VH - 22);
  }
}

// ---------------- HUD / flow ----------------
let lastHudScore = -1;
function updateHud(force) {
  const total = G.score + Math.floor(G.dist) * 2;
  if (force || total !== lastHudScore) {
    lastHudScore = total;
    ui.score.textContent = total.toLocaleString();
    ui.dist.textContent = Math.floor(G.dist) + 'm';
    ui.sparks.textContent = '✦ ' + G.sparks;
  }
  ui.fuseFill.style.width = (G.fuse / 3 * 100) + '%';
  ui.shield.classList.toggle('hidden', !G.shield);
  if (G.combo < 2) ui.combo.classList.add('hidden');
  const pw = G.clsT > 0 ? ['🏎️ CLS', G.clsT / 4.5] : G.dragonT > 0 ? ['🐲 DRAGON', G.dragonT / 14] : null;
  ui.powerBar.classList.toggle('hidden', !pw);
  if (pw) { ui.powerLabel.textContent = pw[0]; ui.powerFill.style.width = (pw[1] * 100) + '%'; }
}
let toastTimer = 0;
function showWorldToast() {
  ui.worldToast.textContent = WORLDS[G.world].name;
  ui.worldToast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.worldToast.classList.add('hidden'), 2400);
}
function showPanel(which) {
  ui.menu.classList.toggle('hidden', which !== 'menu');
  ui.pause.classList.toggle('hidden', which !== 'pause');
  ui.over.classList.toggle('hidden', which !== 'over');
  const inGame = which === 'none' || which === 'pause';
  ui.hud.classList.toggle('hidden', !inGame);
  ui.touch.classList.toggle('hidden', !(inGame && IS_TOUCH && which === 'none'));
}
function startRun(mode) {
  AudioSys.init();
  portalsCrossed = 0;
  resetRun(mode || 'endless');
  G.state = 'playing';
  showPanel('none');
  showWorldToast();
  if (mode === 'daily') {
    unlockAch('daily');
    if (save.lastDaily !== todayKey()) { save.dailies++; save.lastDaily = todayKey(); persist(); }
  }
  floatText(P.x + 90, P.y - 60, mode === 'daily' ? '📅 DAILY FUSE — same world for everyone!' : '🔥 GO!', '#ffd23e', 24);
}
function pauseGame() { if (G.state !== 'playing') return; G.state = 'paused'; showPanel('pause'); }
function resumeGame() { if (G.state !== 'paused') return; AudioSys.init(); G.state = 'playing'; showPanel('none'); }
function toMenu() {
  G.state = 'menu';
  resetRun('endless'); // pretty backdrop behind menu
  G.state = 'menu';
  refreshMenu();
  showPanel('menu');
}
function gameOver(cause) {
  G.state = 'over'; P.dead = true; P.crownFall = 0.9;
  G.deathCause = cause;
  AudioSys.death();
  burst(P.x + 15, P.y + 40, 46, cause === 'soak' ? '#4db8ff' : '#ffb02e', 420, 1, 6, 550);
  const total = G.score + Math.floor(G.dist) * 2;
  save.runs++; save.deaths++; save.bank += G.sparks;
  if (save.deaths >= 50) unlockAch('ash50');
  unlockAch('first');
  let newBest = false;
  if (G.mode === 'daily') {
    if (save.dailyDate !== todayKey()) { save.dailyDate = todayKey(); save.bestDaily = 0; }
    if (total > save.bestDaily) { save.bestDaily = total; newBest = true; }
  }
  if (total > save.best) { save.best = total; newBest = true; }
  persist();
  const d = DEATHS[cause] || DEATHS.generic;
  $('deathStamp').textContent = d[0];
  $('deathTitle').textContent = d[1];
  $('deathText').textContent = d[2];
  $('finalStats').innerHTML =
    '<div><b>' + total.toLocaleString() + '</b><span>SCORE</span></div>' +
    '<div><b>' + Math.floor(G.dist) + 'm</b><span>DISTANCE</span></div>' +
    '<div><b>✦ ' + G.sparks + '</b><span>SPARKS</span></div>' +
    '<div><b>×' + G.bestCombo + '</b><span>BEST COMBO</span></div>';
  $('newBest').classList.toggle('hidden', !newBest);
  setTimeout(() => { if (G.state === 'over') showPanel('over'); }, REDUCED ? 60 : 750);
  showPanel('none'); ui.hud.classList.add('hidden'); ui.touch.classList.add('hidden');
}

// Share score card PNG (1080×1350, Pinterest/Instagram friendly)
function shareCard() {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const g = c.getContext('2d');
  const w = WORLDS[G.world], skin = skinById(save.skin);
  const grad = g.createLinearGradient(0, 0, 0, 1350);
  grad.addColorStop(0, w.sky[0]); grad.addColorStop(1, w.sky[1]);
  g.fillStyle = grad; g.fillRect(0, 0, 1080, 1350);
  g.fillStyle = w.mid; g.beginPath(); g.ellipse(540, 1420, 820, 420, 0, Math.PI, 0); g.fill();
  g.fillStyle = w.plat; g.fillRect(0, 1080, 1080, 270);
  g.fillStyle = w.platTop; g.fillRect(0, 1062, 1080, 34);
  g.textAlign = 'center';
  g.fillStyle = '#8a5a1d'; g.font = '900 40px Trebuchet MS';
  g.fillText('✦ THE LAST SPARK ✦', 540, 120);
  g.fillStyle = '#e62e2d'; g.font = '900 150px Trebuchet MS';
  g.lineWidth = 10; g.strokeStyle = '#0b0a0f';
  g.strokeText('MATCHY', 540, 262); g.fillText('MATCHY', 540, 262);
  g.fillStyle = '#0b0a0f'; g.font = '900 54px Trebuchet MS';
  g.fillText("DON'T BURN OUT!", 540, 338);
  // draw Matchy big via main renderer onto card
  const keep = { camX: G.camX, camY: G.camY };
  g.save(); g.translate(540 - 15 * 3.4, 1062 - P.h * 3.4); g.scale(3.4, 3.4);
  const mainCtx = ctx;
  // temporarily swap by drawing with transform trick: reuse drawMatchy on main ctx is
  // complex; instead stamp a simple emblem + stats (keeps card self-contained).
  g.restore();
  g.font = '190px serif'; g.fillText(skin.face, 540, 640);
  g.fillStyle = '#0b0a0f'; g.font = '900 44px Trebuchet MS';
  g.fillText(skin.name.toUpperCase() + ' · ' + w.name.replace(/^\S+\s/, ''), 540, 730);
  const total = G.score + Math.floor(G.dist) * 2;
  g.font = '900 170px Trebuchet MS'; g.fillStyle = '#e62e2d';
  g.strokeText(total.toLocaleString(), 540, 910); g.fillText(total.toLocaleString(), 540, 910);
  g.fillStyle = '#0b0a0f'; g.font = '900 46px Trebuchet MS';
  g.fillText(Math.floor(G.dist) + 'm   ·   ✦ ' + G.sparks + ' sparks   ·   ×' + G.bestCombo + ' combo', 540, 990);
  g.font = '700 38px Trebuchet MS'; g.fillStyle = 'rgba(11,10,15,.75)';
  g.fillText((G.mode === 'daily' ? 'Daily Fuse · ' : '') + todayKey() + ' · Can you beat my flame?', 540, 1230);
  g.fillStyle = '#f7f4ea'; g.font = '900 40px Trebuchet MS';
  g.fillText('🔥 MATCHY MAYHEM 🔥', 540, 1300);
  G.camX = keep.camX; G.camY = keep.camY;
  c.toBlob(blob => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'matchy-score-' + total + '.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
}

// ---------------- Menu / wardrobe ----------------
function refreshMenu() {
  ui.bestLine.textContent = save.best
    ? '★ BEST ' + save.best.toLocaleString() + (save.bestDaily && save.dailyDate === todayKey() ? '   ·   📅 TODAY ' + save.bestDaily.toLocaleString() : '')
    : 'Collect ✦ sparks to unlock skins. Don\'t get soaked!';
  ui.bankLine.textContent = '· ✦ ' + save.bank + ' banked';
  ui.skinRow.innerHTML = '';
  for (const s of SKINS) {
    const unlocked = save.bank >= s.cost;
    const b = document.createElement('button');
    b.className = 'skinBtn' + (save.skin === s.id ? ' sel' : '') + (unlocked ? '' : ' locked');
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', save.skin === s.id ? 'true' : 'false');
    b.innerHTML = '<span class="face">' + s.face + '</span>' + s.name +
      '<br>' + (unlocked ? (save.skin === s.id ? '✓ wearing' : 'tap to wear') : '🔒 ✦ ' + s.cost);
    b.onclick = () => {
      AudioSys.init();
      if (!unlocked) { AudioSys.hurt(); return; }
      save.skin = s.id; persist(); AudioSys.power(); refreshMenu();
    };
    ui.skinRow.appendChild(b);
  }
  syncMuteLabels();
}
function syncMuteLabels() {
  ui.muteBtn.textContent = save.muted ? '🔇' : '🔊';
  ui.menuMute.textContent = save.muted ? '🔇 Sound off' : '🔊 Sound on';
}
function toggleMute() {
  save.muted = !save.muted; persist();
  AudioSys.init(); AudioSys.setMuted(save.muted);
  syncMuteLabels();
}
$('playBtn').onclick = () => startRun('endless');
$('dailyBtn').onclick = () => startRun('daily');
$('pauseBtn').onclick = pauseGame;
$('resumeBtn').onclick = resumeGame;
$('restartBtn').onclick = () => startRun(G.mode);
$('quitBtn').onclick = toMenu;
$('againBtn').onclick = () => startRun(G.mode);
$('overMenuBtn').onclick = toMenu;
$('shareBtn').onclick = shareCard;
ui.muteBtn.onclick = toggleMute;
ui.menuMute.onclick = toggleMute;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (G.state === 'playing') pauseGame(); persist(); }
});

// ---------------- Main loop: fixed timestep + interpolation ----------------
const STEP = 1 / 60, MAX_FRAME = 0.25;
let lastTs = 0, acc = 0, menuT = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  if (!lastTs) lastTs = ts;
  let dt = Math.min((ts - lastTs) / 1000, MAX_FRAME);
  lastTs = ts;
  // adaptive quality from frame time EMA
  G.frameMs = lerp(G.frameMs, dt * 1000, 0.05);
  G.fps = 1000 / Math.max(1, G.frameMs);
  const targetQ = G.frameMs > 26 ? 0.35 : G.frameMs > 19 ? 0.6 : 1;
  if (Math.abs(targetQ - quality) > 0.01) { quality = targetQ; resize(); }
  if (G.state === 'playing') {
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard++ < 8) { tick(STEP); acc -= STEP; }
    if (guard >= 8) acc = 0; // spiral-of-death guard
    render(clamp(acc / STEP, 0, 1));
  } else if (G.state === 'menu' || G.state === 'over') {
    // gentle idle scene behind panels
    menuT += dt; G.time += dt;
    P.runPhase += dt * 7;
    P.squash = 1 + Math.sin(menuT * 7) * 0.045;
    G.camX = Math.max(0, P.x - VW * 0.5 + Math.sin(menuT * 0.4) * 26);
    G.camY = clamp(P.y - VH * 0.58, -VH * 0.34, 60);
    updateFx(dt);
    if (Math.random() < dt * 14)
      spawnP(P.x + 15, P.y - 8, -30, -80, 0.5, 4.4, skinById(save.skin).flame, -240);
    render(1);
  } else { // paused: freeze sim, still draw
    render(1);
  }
}
resize();
resetRun('endless');
G.state = 'menu';
refreshMenu();
showPanel('menu');
requestAnimationFrame(frame);

// Test hooks (harmless in production; used by node smoke tests)
window.__MATCHY__ = { G, P, input, startRun, tick, mulberry32, dailySeed, WORLDS, SKINS, TUNE };
})();
