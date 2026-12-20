'use strict';
/* ============================================================
   MATCHY: DON'T BURN OUT! — The Last Spark · V2
   Vanilla HTML5 Canvas adventure platformer. No dependencies.
   Story (5 worlds x 3 levels + bosses) + Endless + Daily Fuse,
   fireball / dimension shift / dragon trio, shop, missions,
   EN/FA i18n, fixed-timestep sim, pooled particles, WebAudio.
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
  bossBar: $('bossBar'), bossName: $('bossName'), bossFill: $('bossFill'),
  tutorial: $('tutorialToast'), dimBadge: $('dimBadge'),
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

// ---------------- Save (V2 schema, migrates V1) ----------------
const SAVE_KEY = 'matchy-dont-burn-out-v2';
const SAVE_KEY_V1 = 'matchy-dont-burn-out-v1';
const SAVE_DEFAULTS = () => ({
  v: 2, best: 0, bestDaily: 0, dailyDate: '', bank: 0, skin: 'original',
  muted: false, runs: 0, deaths: 0, dailies: 0, lastDaily: '', ach: {},
  ownedSkins: ['original'], upgrades: {}, stars: {}, unlocked: 0, seenComic: false,
  settings: { music: 0.8, sfx: 0.9, quality: 'auto', shake: true, lang: 'en' },
  missions: { date: '', progress: {}, claimed: {} },
  streak: { count: 0, last: '', freezes: 1 },
  stats: { sparks: 0, stomps: 0, portals: 0, bosses: 0, fireballs: 0, shifts: 0, levels: 0 },
});
function deepMerge(base, over) {
  if (!over || typeof over !== 'object') return base;
  for (const k of Object.keys(base)) {
    if (over[k] === undefined) continue;
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) &&
        over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]))
      deepMerge(base[k], over[k]);
    else base[k] = over[k];
  }
  return base;
}
function loadSave() {
  try {
    const raw2 = localStorage.getItem(SAVE_KEY);
    if (raw2) {
      const parsed = JSON.parse(raw2);
      if (parsed && parsed.v > 2) return deepMerge(SAVE_DEFAULTS(), {}); // reject future
      return deepMerge(SAVE_DEFAULTS(), parsed || {});
    }
    const raw1 = localStorage.getItem(SAVE_KEY_V1);
    if (raw1) {
      try { localStorage.setItem(SAVE_KEY_V1 + '-backup', raw1); } catch {}
      const v1 = JSON.parse(raw1) || {};
      const migrated = deepMerge(SAVE_DEFAULTS(), v1);
      migrated.v = 2;
      // V1 unlocked skins by bank threshold: grant ownership so spending
      // banked sparks in the V2 shop can never re-lock a skin.
      migrated.ownedSkins = ['original'];
      for (const sk of SKIN_COSTS_V1) if ((v1.bank || 0) >= sk[1]) migrated.ownedSkins.push(sk[0]);
      if (v1.skin && !migrated.ownedSkins.includes(v1.skin)) migrated.ownedSkins.push(v1.skin);
      return migrated;
    }
  } catch {}
  return SAVE_DEFAULTS();
}
const SKIN_COSTS_V1 = [['neon',150],['shah',400],['gangster',700],['operator',1100]];
const save = loadSave();
let persistTimer = 0;
const persist = () => {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {}
  }, 120);
};
const persistNow = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} };

// ---------------- i18n (EN / FA, DOM menus + RTL) ----------------
const I18N = {
  en: { tagline:'Every world has a spark. Every spark has a price.', adventure:'🗺️ ADVENTURE',
    endless:'▶ ENDLESS', daily:'📅 DAILY FUSE', shop:'🛒 SHOP', missions:'🎯 MISSIONS',
    settings:'⚙️ SETTINGS', wardrobe:'WARDROBE', playCode:'▶ Play code', makeCode:'🔗 My code',
    jump:'jump ×2', fireball:'fireball', dimension:'dimension', storyTitle:'The Matchbox',
    comic1:'1930. A matchbox that should not exist…', comic2:'Matchy strikes the Last Spark. Portals tear open!',
    comic3:'A baby dragon hatches. It chooses him.', comic4:'And something giant is reaching through…',
    begin:'🔥 BEGIN', back:'↩ Back', worldMap:'World Map', mapHint:"Clear levels, earn ★★★, beat each world's guardian.",
    upgrades:'Upgrades', missionsTitle:"Today's Missions", settingsTitle:'Settings', musicVol:'🎵 Music',
    sfxVol:'🔔 SFX', quality:'✨ Quality', shake:'📳 Screen shake', done:'✓ Done',
    intermission:'Intermission', pauseText:"Matchy is catching his breath. Carefully. He's flammable.",
    resume:'▶ Resume', photo:'📸 Photo snapshot', restart:'↻ Restart', menuBtn:'🏠 Menu',
    again:'🔥 Strike again', nextLevel:'▶ Next level', share:'🖼 Share score card',
    challengeCode:'🔗 Challenge code', locked:'🔒 Locked', wearing:'✓ wearing', wear:'tap to wear',
    banked:'banked', best:'★ BEST', today:'📅 TODAY', collectHint:"Collect ✦ sparks, clear Adventure, don't get soaked!",
    level:'Level', boss:'BOSS', maxed:'MAX', buy:'BUY', streak:'🔥 Streak', days:'days',
    victory:'VICTORY!', levelClear:'Level clear!', goal:'Reach the portal!', beatBoss:'Defeat the guardian!',
    soundOn:'🔊 Sound on', soundOff:'🔇 Sound off' },
  fa: { tagline:'هر دنیا یک جرقه دارد. هر جرقه یک قیمت.', adventure:'🗺️ ماجراجویی',
    endless:'▶ بی‌پایان', daily:'📅 فیوز روزانه', shop:'🛒 فروشگاه', missions:'🎯 مأموریت‌ها',
    settings:'⚙️ تنظیمات', wardrobe:'کمد لباس', playCode:'▶ بازی با کد', makeCode:'🔗 کد من',
    jump:'پرش ×۲', fireball:'گوی آتش', dimension:'بُعد', storyTitle:'قوطی کبریت',
    comic1:'۱۹۳۰. قوطی کبریتی که نباید وجود داشته باشد…', comic2:'مچی آخرین جرقه را روشن می‌کند. پورتال‌ها باز می‌شوند!',
    comic3:'اژدهای کوچولو از تخم بیرون می‌آید. او را انتخاب می‌کند.', comic4:'و چیزی غول‌پیکر دارد دست دراز می‌کند…',
    begin:'🔥 شروع', back:'↩ برگشت', worldMap:'نقشه دنیا', mapHint:'مرحله‌ها را تمام کن، ★★★ بگیر و نگهبان هر دنیا را شکست بده.',
    upgrades:'ارتقاها', missionsTitle:'مأموریت‌های امروز', settingsTitle:'تنظیمات', musicVol:'🎵 موسیقی',
    sfxVol:'🔔 صدا', quality:'✨ کیفیت', shake:'📳 لرزش صفحه', done:'✓ تمام',
    intermission:'استراحت', pauseText:'مچی دارد نفس می‌گیرد. با احتیاط. او قابل اشتعال است.',
    resume:'▶ ادامه', photo:'📸 عکس', restart:'↻ از اول', menuBtn:'🏠 منو',
    again:'🔥 دوباره روشن کن', nextLevel:'▶ مرحله بعد', share:'🖼 کارت امتیاز',
    challengeCode:'🔗 کد چالش', locked:'🔒 قفل', wearing:'✓ پوشیده', wear:'بزن بپوش',
    banked:'ذخیره', best:'★ بهترین', today:'📅 امروز', collectHint:'جرقه جمع کن، ماجراجویی را تمام کن، خیس نشو!',
    level:'مرحله', boss:'غول', maxed:'کامل', buy:'بخر', streak:'🔥 رکورد روزانه', days:'روز',
    victory:'پیروزی!', levelClear:'مرحله تمام شد!', goal:'به پورتال برس!', beatBoss:'نگهبان را شکست بده!',
    soundOn:'🔊 صدا روشن', soundOff:'🔇 صدا خاموش' },
};
const t = k => (I18N[save.settings.lang] || I18N.en)[k] || I18N.en[k] || k;
function applyLang() {
  document.documentElement.lang = save.settings.lang;
  document.documentElement.dir = save.settings.lang === 'fa' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
}

// ---------------- Skins ----------------
const SKINS = [
  { id: 'original', name: '1930 Original', face: '🎩', cost: 0, rarity: 'common',
    head: '#e62e2d', wood: '#d8b07a', hat: '#17141f', glove: '#f7f4ea', shoe: '#6b4226', flame: '#ffb02e', trail: '#ff9e1b' },
  { id: 'neon', name: 'Neon', face: '🌆', cost: 150, rarity: 'rare',
    head: '#ff2e88', wood: '#2a2a4a', hat: '#00f0ff', glove: '#e8fbff', shoe: '#c8ff2e', flame: '#00f0ff', trail: '#00f0ff' },
  { id: 'shah', name: 'Shah Matchy', face: '👑', cost: 400, rarity: 'legendary',
    head: '#e62e2d', wood: '#e8c88f', hat: '#c9a227', glove: '#fff6d8', shoe: '#7a1f2b', flame: '#ffd23e', trail: '#ffd23e' },
  { id: 'gangster', name: 'Gangster', face: '🕶️', cost: 700, rarity: 'epic',
    head: '#c41f24', wood: '#c9a06b', hat: '#26222e', glove: '#f7f4ea', shoe: '#17141f', flame: '#ff7a3c', trail: '#f7f4ea' },
  { id: 'operator', name: 'Operator', face: '🪖', cost: 1100, rarity: 'epic',
    head: '#d63a2e', wood: '#b99a68', hat: '#3d4a2f', glove: '#e6e2d2', shoe: '#2c2c24', flame: '#c8ff2e', trail: '#8fae4c' },
];
SKINS.splice(1, 0,
  { id: 'minimal', name: 'Minimal', face: '🤍', cost: 80, rarity: 'uncommon',
    head: '#e62e2d', wood: '#f0e2c8', hat: '#f7f4ea', glove: '#ffffff', shoe: '#8a5a33', flame: '#ffb02e', trail: '#f3e5c3' },
  { id: 'ember', name: 'Ember Knight', face: '⚔️', cost: 1600, rarity: 'legendary',
    head: '#ff5a2e', wood: '#5a3a28', hat: '#3a3f4a', glove: '#cfd8e3', shoe: '#22262e', flame: '#ff2e2e', trail: '#ff5a2e' });
const skinById = id => SKINS.find(s => s.id === id) || SKINS[0];
const skinUnlocked = s => save.ownedSkins.includes(s.id);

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


// ---------------- Story campaign: 5 worlds x 3 levels ----------------
// Hand-designed chunk-pattern sequences; boss arena caps each world.
const LEVEL_PATTERNS = [
  'aabacaba', 'abcaabda', 'aabcabca', 'abacdbca', 'abcabacd',
  'abdcabca', 'abcadcba', 'abacdbac', 'abcdabca', 'abdcbacd',
  'abcdbaca', 'abacdbcd', 'abcdcaba', 'abdcabdc', 'abcdbacd',
];
const BOSSES = [
  { id:'king',  name:'👑 THE MATCHBOX KING', hp:14, reward:300 },
  { id:'conductor', name:'🚇 THE CHROME CONDUCTOR', hp:18, reward:420 },
  { id:'titan', name:'🧊 THE CUBIC TITAN', hp:22, reward:550 },
  { id:'djinn', name:'🧞 THE LOOM DJINN', hp:26, reward:700 },
  { id:'hand',  name:'🤖✋ THE COLLECTOR', hp:32, reward:1000 },
];
const LEVELS = [];
for (let w = 0; w < 5; w++) for (let l = 0; l < 3; l++) {
  const i = w * 3 + l;
  LEVELS.push({
    i, world: w, n: l + 1, boss: l === 2,
    name: l === 2 ? BOSSES[w].name.replace(/^\S+\s/, '') : 'Level ' + (w + 1) + '-' + (l + 1),
    goal: l === 2 ? 340 : 380 + w * 60 + l * 70, // metres to portal / arena
    seed: (0x9E3779B9 ^ Math.imul(i + 1, 2654435761)) >>> 0,
    pattern: LEVEL_PATTERNS[i],
    par: 55 + w * 12 + l * 10, // seconds for time star
  });
}
const levelStars = i => save.stars[i] || 0;
const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);

// ---------------- Shop upgrades (permanent, spark bank) ----------------
const UPGRADES = [
  { id:'flame', icon:'🔥', name:'Flame Capacity', fa:'ظرفیت شعله', max:3, costs:[200,450,900],
    desc:'+1 fuse segment per level', faDesc:'+۱ بخش فیوز در هر سطح' },
  { id:'dash', icon:'💨', name:'Dash Recharge', fa:'شارژ دش', max:3, costs:[150,350,700],
    desc:'Dash cooldown -22% per level', faDesc:'زمان دش کمتر' },
  { id:'magnet', icon:'🧲', name:'Spark Magnet', fa:'آهنربای جرقه', max:3, costs:[150,350,700],
    desc:'Sparks fly to you from farther', faDesc:'جرقه‌ها از دورتر می‌آیند' },
  { id:'shield', icon:'🎩', name:'Spare Hat', fa:'کلاه اضافه', max:1, costs:[500],
    desc:'Start every run with a Hat Shield', faDesc:'شروع با سپر کلاه' },
  { id:'double', icon:'🪽', name:'Double Jump', fa:'پرش دوبل', max:1, costs:[600],
    desc:'Jump again in mid-air, forever', faDesc:'پرش دوم در هوا' },
  { id:'fire', icon:'☄️', name:'Fireball Power', fa:'قدرت گوی آتش', max:3, costs:[200,450,900],
    desc:'Fireballs hit harder, cool faster', faDesc:'گوی آتش قوی‌تر' },
  { id:'dragon', icon:'🐲', name:'Dragon Bond', fa:'پیوند اژدها', max:1, costs:[900],
    desc:'Baby dragon always flies with you', faDesc:'اژدها همیشه همراهت است' },
];
const upgLvl = id => save.upgrades[id] || 0;
function buildStats() {
  return {
    fuseMax: 3 + upgLvl('flame'),
    dashCD: TUNE.dashCD * Math.pow(0.78, upgLvl('dash')),
    magnetR: 90 + upgLvl('magnet') * 95,
    startShield: upgLvl('shield') > 0,
    doubleJump: upgLvl('double') > 0,
    fireDmg: 1 + upgLvl('fire'),
    fireCD: 0.55 * Math.pow(0.8, upgLvl('fire')),
    dragonBond: upgLvl('dragon') > 0,
  };
}
function buyUpgrade(id) {
  const u = UPGRADES.find(x => x.id === id);
  const lvl = upgLvl(id);
  if (!u || lvl >= u.max) return false;
  const cost = u.costs[lvl];
  if (save.bank < cost) return false;
  save.bank -= cost;
  save.upgrades[id] = lvl + 1;
  persist(); persistNow();
  return true;
}

// ---------------- Daily missions + streak ----------------
const MISSION_POOL = [
  { id:'sparks', icon:'✦', en:'Collect {n} sparks', fa:'{n} جرقه جمع کن', targets:[40,70,110], reward:60 },
  { id:'dist', icon:'🏃', en:'Run {n}m total', fa:'مجموع {n} متر بدو', targets:[600,1000,1600], reward:60 },
  { id:'stomp', icon:'👟', en:'Stomp {n} enemies', fa:'{n} دشمن را له کن', targets:[5,9,14], reward:70 },
  { id:'combo', icon:'🔥', en:'Reach a {n}× combo', fa:'کمبوی {n}× بگیر', targets:[8,12,16], reward:80 },
  { id:'portal', icon:'🌀', en:'Cross {n} portals', fa:'از {n} پورتال رد شو', targets:[2,3,5], reward:70 },
  { id:'fire', icon:'☄️', en:'Shoot {n} fireballs', fa:'{n} گوی آتش بزن', targets:[8,14,22], reward:60 },
  { id:'level', icon:'⭐', en:'Clear {n} story level', fa:'{n} مرحله تمام کن', targets:[1,2,3], reward:100 },
];
function todaysMissions() {
  const rng = mulberry32(dailySeed() ^ 0x51AB);
  const pool = [...MISSION_POOL];
  const out = [];
  for (let i = 0; i < 3; i++) {
    const m = pool.splice((rng() * pool.length) | 0, 1)[0];
    const tier = (rng() * 3) | 0;
    out.push({ ...m, target: m.targets[tier], reward: m.reward + tier * 30 });
  }
  return out;
}
function missionProgress(id) {
  if (save.missions.date !== todayKey()) return 0;
  return save.missions.progress[id] || 0;
}
function bumpMission(id, amount = 1, absolute = false) {
  if (save.missions.date !== todayKey()) {
    save.missions = { date: todayKey(), progress: {}, claimed: {} };
  }
  const cur = save.missions.progress[id] || 0;
  save.missions.progress[id] = absolute ? Math.max(cur, amount) : cur + amount;
  for (const m of todaysMissions()) {
    if (m.id === id && !save.missions.claimed[id] &&
        save.missions.progress[id] >= m.target) {
      save.missions.claimed[id] = 1;
      save.bank += m.reward;
      ui.achToast.textContent = '🎯 ' + m.icon + ' Mission done! +✦' + m.reward;
      ui.achToast.classList.remove('hidden');
      clearTimeout(unlockAch._t);
      unlockAch._t = setTimeout(() => ui.achToast.classList.add('hidden'), 3400);
      AudioSys.fanfare();
    }
  }
  persist();
}
function touchStreak() {
  const today = todayKey();
  if (save.streak.last === today) return;
  const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  if (save.streak.last === yesterday) save.streak.count++;
  else if (save.streak.last && save.streak.freezes > 0 && save.streak.count > 0) {
    save.streak.freezes--; // streak freeze saves the chain
  } else save.streak.count = 1;
  save.streak.last = today;
  persist();
}

// ---------------- Challenge codes (seed + target + checksum) ----------------
function challengeCode(seed, target) {
  const body = 'M2.' + (seed >>> 0).toString(36) + '.' + target;
  let h = 0; for (const ch of body) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  return body + '.' + (h % 1296).toString(36);
}
function parseChallengeCode(code) {
  const m = /^M2\.([0-9a-z]+)\.(\d+)\.([0-9a-z]+)$/i.exec((code || '').trim());
  if (!m) return null;
  const seed = parseInt(m[1], 36) >>> 0, target = parseInt(m[2], 10);
  if (challengeCode(seed, target).toLowerCase() !== code.trim().toLowerCase()) return null;
  return { seed, target };
}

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
    this.sfx = c.createGain(); this.sfx.gain.value = save.muted ? 0 : save.settings.sfx; this.sfx.connect(comp);
    this.music = c.createGain(); this.music.gain.value = save.muted ? 0 : save.settings.music * 0.42; this.music.connect(comp);
    this.nextNote = c.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 40);
  },
  setMuted(m) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfx.gain.linearRampToValueAtTime(m ? 0 : save.settings.sfx, t + 0.08);
    this.music.gain.linearRampToValueAtTime(m ? 0 : save.settings.music * 0.42, t + 0.08);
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
  ui()     { this.tone(740, 0.07, { type: 'triangle', vol: 0.14 }); },
  buy()    { [784, 988, 1319].forEach((f, i) => this.tone(f, 0.14, { type: 'triangle', vol: 0.18, when: i * 0.06 })); },
  fire()   { this.noise(0.22, { vol: 0.26, freq: 900, slide: 1400, q: 1.6 }); this.tone(420, 0.18, { type: 'sawtooth', vol: 0.07, slide: 300 }); },
  shift()  { this.tone(1200, 0.28, { type: 'sine', vol: 0.2, slide: -900 }); this.noise(0.24, { vol: 0.12, freq: 2600, slide: -1600, q: 3 }); },
  bossHit(){ this.tone(160, 0.16, { type: 'square', vol: 0.2, slide: -70 }); this.noise(0.14, { vol: 0.22, freq: 700 }); },
  roar()   { this.tone(82, 0.8, { type: 'sawtooth', vol: 0.3, slide: 60 }); this.noise(0.7, { vol: 0.22, freq: 320, slide: -120 }); },
  victory(){ [523,659,784,1047,784,1047].forEach((f,i)=>this.tone(f,0.24,{type:'triangle',vol:0.22,when:i*0.13})); },
  death()  { this.noise(0.8, { vol: 0.3, freq: 1800, slide: -1500 }); [440, 349, 262].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.18, when: 0.15 + i * 0.16 })); },
  // Music: lookahead scheduler, walking bass + swung hats + sparse lead
  schedule() {
    if (!this.ctx || G.state !== 'playing') { this.nextNote = Math.max(this.nextNote, this.ctx ? this.ctx.currentTime + 0.05 : 0); return; }
    const bpm = (G.boss ? 138 : 112) + Math.min(40, G.speed * 0.05) + Math.min(14, G.combo);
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
    const intensity = G.boss ? 1 : clamp(G.combo / 12 + G.speed / 1400, 0, 1);
    if (intensity > 0.45 && s16 % 4 === 2) // driving offbeat layer
      this.tone(root / 2, spb * 0.9, { type: 'sawtooth', vol: 0.10, bus: this.music, when });
    if (G.boss && s16 % 8 === 0)
      this.tone(root * 0.75, spb * 3, { type: 'square', vol: 0.07, bus: this.music, when });
    // sparse pentatonic lead, deterministic per bar
    if (s16 % 2 === 0 && hash2(bar * 7 + G.world * 131, s16) > (G.boss ? 0.42 : 0.62)) {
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
  level: null, boss: null, dim: 0, projectiles: [], fireCD: 0, heat: 0,
  goalX: 0, challengeTarget: 0, challengeSeed: 0, iris: 0, irisCb: null,
  dragon: { x: 60, y: 200, zapCD: 0 }, shoe: null, nextShoeAt: 520,
  runSparks0: 0, tutorialStep: -1, bossTitle: 0, expr: 'idle', exprT: 0,
  stats: null, victory: false,
};
const P = { // player
  x: 120, y: 0, px: 120, py: 0, vx: 0, vy: 0, w: 30, h: 76,
  grounded: false, coyote: 0, buffer: 0, jumpHeld: false, jumps: 0,
  dashT: 0, dashCD: 0, invuln: 0, runPhase: 0, squash: 1, squashV: 0,
  hatTilt: 0, hatV: 0, hatLift: 0, hatLiftV: 0, face: 1, dead: false, crownFall: 0,
  jumpsUsed: 0, wallSlide: 0, scarf: Array.from({length:7},()=>({x:140,y:300,px:140,py:300})),
};
const groundY = () => VH * 0.78;

// ---------------- Input (actions, latched per tick) ----------------
const input = { left: false, right: false, jumpHeld: false, jumpPressed: false, dashPressed: false, firePressed: false, dimPressed: false, dragonPressed: false };
const KEYMAP = {
  Space: 'jump', ArrowUp: 'jump', KeyW: 'jump',
  ShiftLeft: 'dash', ShiftRight: 'dash', KeyX: 'dash', KeyK: 'dash',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  KeyF: 'fire', KeyJ: 'fire', KeyQ: 'dim', KeyE: 'dragon',
};
addEventListener('keydown', e => {
  if (e.code === 'F3') { e.preventDefault(); G.devHud = !G.devHud; return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (e.code === 'KeyC') { photoSnapshot(); return; }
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
  else if (a === 'fire') input.firePressed = true;
  else if (a === 'dim') input.dimPressed = true;
  else if (a === 'dragon') input.dragonPressed = true;
  else input[a] = true;
});
addEventListener('keyup', e => {
  const a = KEYMAP[e.code];
  if (!a) return;
  if (a === 'jump') input.jumpHeld = false;
  else if (a === 'left' || a === 'right') input[a] = false;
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
bindTouch($('tFire'), () => input.firePressed = true);
bindTouch($('tDim'), () => input.dimPressed = true);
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
  const jump = btn(0) || btn(12), dash = btn(1) || btn(2) || btn(5), fire = btn(3), dim = btn(4);
  if (jump && !padPrev[0]) input.jumpPressed = true;
  if (dash && !padPrev[1]) input.dashPressed = true;
  if (fire && !padPrev[2]) input.firePressed = true;
  if (dim && !padPrev[3]) input.dimPressed = true;
  input.jumpHeld = input.jumpHeld || jump;
  if (!jump && padPrev[0]) input.jumpHeld = false;
  padPrev = [jump, dash, fire, dim];
}

// ---------------- World generation (seeded chunks) ----------------
function resetRun(mode, opts = {}) {
  G.mode = mode;
  G.level = mode === 'story' ? LEVELS[opts.level ?? 0] : null;
  G.seed = mode === 'daily' ? dailySeed()
    : mode === 'story' ? G.level.seed
    : mode === 'challenge' ? (opts.seed >>> 0)
    : (Math.random() * 0xFFFFFFFF) >>> 0;
  G.challengeTarget = opts.target || 0;
  G.challengeSeed = G.seed;
  G.stats = buildStats();
  G.rng = mulberry32(G.seed);
  G.time = 0; G.runTime = 0; G.score = 0; G.sparks = 0;
  G.combo = 0; G.comboTimer = 0; G.bestCombo = 0;
  G.world = G.level ? G.level.world : 0;
  G.nextPortalAt = mode === 'story' ? 1e9 : 420;
  G.portalFlash = 0; G.stamp = 0; G.boss = null; G.dim = 0; G.fireCD = 0; G.heat = 0;
  G.projectiles.length = 0; G.shoe = null; G.nextShoeAt = 520; G.victory = false;
  G.tutorialStep = -1; G.bossTitle = 0; G.expr = 'idle';
  G.hitstop = 0; G.trauma = 0; G.speed = 330; G.dist = 0;
  G.fuse = G.stats.fuseMax; G.dryTime = 0;
  G.platforms.length = 0; G.enemies.length = 0; G.pickups.length = 0;
  G.powers.length = 0; G.portals.length = 0;
  G.shield = G.stats.startShield; G.dragonT = G.stats.dragonBond ? 1e9 : 0; G.clsT = 0; G.deathCause = '';
  particles.forEach(p => p.on = false); ghosts.forEach(g => g.on = false);
  floaters.forEach(f => f.on = false);
  const gy = groundY();
  P.x = 140; P.y = gy - P.h; P.px = P.x; P.py = P.y; P.vx = 0; P.vy = 0;
  P.grounded = true; P.dashT = 0; P.dashCD = 0; P.invuln = 0; P.dead = false; P.crownFall = 0;
  G.camX = 0; G.camY = 0;
  G.platforms.push({ x: -200, y: gy, w: 1100, h: 260, kind: 'ground', dim: 0 });
  G.goalX = G.level ? G.level.goal * 50 : 0;
  if (G.level && !G.level.boss)
    G.portals.push({ x: G.goalX, y: gy - 150, t: 0, goal: true });
  G.dragon.x = 70; G.dragon.y = gy - 170; G.dragon.zapCD = 0;
  P.scarf.forEach(n => { n.x = n.px = 140; n.y = n.py = gy - 60; });
  G.lastSafe = { x: 140, y: gy - P.h };
  G.genX = 900; G.genY = gy; G.chunk = 0;
  while (G.genX < 2600) genChunk();
  updateHud(true);
}
function genChunk() {
  const r = G.rng, gy = groundY();
  if (G.level && G.genX > G.goalX + 2400) { // arena / goal apron: flat safe ground
    G.platforms.push({ x: G.genX, y: gy, w: 900, h: 300, kind: 'ground', dim: 0 });
    G.genX += 900; G.genY = gy; G.chunk++; return;
  }
  const pat = G.level ? G.level.pattern[G.chunk % G.level.pattern.length] : '';
  const diff = G.level ? clamp(0.15 + G.level.i * 0.055, 0, 1) : clamp(G.dist / 1400, 0, 1);
  let gap = 80 + r() * (95 + diff * 115);
  if (pat === 'a') gap *= 0.72; if (pat === 'd') gap *= 1.22;
  const w = 260 + r() * 520;
  const dy = (r() - 0.52) * 190;
  const y = clamp(G.genY + dy, VH * 0.34, gy + 30);
  const x = G.genX + gap;
  const kind = r() < 0.22 ? 'float' : 'ground';
  const plat = { x, y, w, h: kind === 'float' ? 34 : 300, kind, dim: 0 };
  G.platforms.push(plat);
  // occasional upper one-way ledge
  if (r() < 0.45) {
    const lx = x + 40 + r() * Math.max(60, w - 220);
    const dimLedge = (G.level && G.level.i >= 1 && r() < 0.55) || r() < 0.14;
    G.platforms.push({ x: lx, y: y - 150 - r() * 60, w: 150 + r() * 160, h: 22, kind: 'ledge',
      dim: dimLedge ? (r() < 0.5 ? 1 : 2) : 0 });
    sparkArc(lx + 20, y - 195, 5);
  }
  // spark patterns: line / arc over gap / ring
  const sparkPat = r();
  if (sparkPat < 0.4) sparkArc(G.genX + gap * 0.15, Math.min(G.genY, y) - 130, 6);
  else if (sparkPat < 0.75) { for (let i = 0; i < 5; i++) addSpark(x + 50 + i * 46, y - 64); }
  else { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; addSpark(x + w / 2 + Math.cos(a) * 62, y - 150 + Math.sin(a) * 62); } }
  if (pat === 'c' && r() < 0.8) // wall for wall-slide / wall-jump sections
    G.platforms.push({ x: x + w - 26, y: y - 230, w: 26, h: 230, kind: 'wall', dim: 0 });
  if (pat === 'b') sparkArc(x + 30, y - 240, 7); // high reward line
  // enemies
  const roll = r();
  if (G.chunk > 2 && roll < 0.34 + diff * 0.25) {
    const type = r() < 0.42 ? 'bucket' : r() < 0.78 ? 'bot' : 'hand';
    G.enemies.push({
      type, x: x + 70 + r() * Math.max(80, w - 160),
      y: type === 'hand' ? y - 190 - r() * 70 : y - (type === 'bucket' ? 46 : 52),
      baseY: 0, vx: type === 'bot' ? -(30 + r() * 50 + diff * 60) : 0,
      t: r() * TAU, dead: false, platY: y,
      dim: (G.level && G.level.i >= 4 && r() < 0.3) ? (r() < 0.5 ? 1 : 2) : 0,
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
  G.projectiles = G.projectiles.filter(pr => pr.on && pr.x > left && pr.x < G.camX + VW + 700);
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
  boss1: ['👑 King Slayer', 'Defeat your first guardian'],
  allBoss: ['🤖✋ Collector Collected', 'Defeat all 5 guardians'],
  story15: ['⭐ Spark Restored', 'Clear the whole Adventure'],
  srank: ['🏅 S-Rank', 'Earn ★★★ on any level'],
  shopper: ['🛒 Matchbox Regular', 'Buy your first upgrade'],
  fashion: ['👗 Fashionably Late', 'Own every skin'],
  streak7: ['📅 Week of Flame', '7-day streak'],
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
    P.dashT = TUNE.dashTime; P.dashCD = G.stats ? G.stats.dashCD : TUNE.dashCD;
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
  if (P.grounded) P.jumpsUsed = 0;
  if (P.buffer > 0 && (P.grounded || P.coyote > 0)) {
    P.vy = TUNE.jumpV; P.grounded = false; P.coyote = 0; P.buffer = 0; P.jumpsUsed = 1;
    P.squashV = 7; P.hatLiftV = -6; AudioSys.jump();
    burst(P.x + 15, P.y + P.h, 8, '#f3e5c3', 140, 0.4, 4, 300);
  } else if (P.buffer > 0 && P.wallSlide > 0) {
    P.vy = TUNE.jumpV * 0.94; P.vx = -260; P.buffer = 0; P.wallSlide = 0; P.jumpsUsed = 1;
    P.squashV = 7; AudioSys.jump();
    floatText(P.x + 15, P.y - 24, 'WALL JUMP!', '#f7f4ea', 17);
    burst(P.x + P.w, P.y + 40, 10, '#f3e5c3', 160, 0.4, 4, 200);
  } else if (P.buffer > 0 && !P.grounded && G.stats && G.stats.doubleJump && P.jumpsUsed < 2) {
    P.vy = TUNE.jumpV * 0.88; P.buffer = 0; P.jumpsUsed = 2;
    P.squashV = 8; P.hatLiftV = -8; AudioSys.jump(); AudioSys.dash();
    burst(P.x + 15, P.y + P.h, 16, skinById(save.skin).flame, 220, 0.5, 5, 120);
    floatText(P.x + 15, P.y - 24, '🪽 DOUBLE!', '#ffd23e', 17);
  }
  // fireball (F): costs a sliver of fuse, cooldown from shop
  G.fireCD = Math.max(0, G.fireCD - dt);
  if (input.firePressed && G.fireCD <= 0 && G.fuse > 0.35) {
    G.fireCD = G.stats.fireCD;
    G.fuse = Math.max(0.3, G.fuse - 0.10);
    save.stats.fireballs++; bumpMission('fire');
    G.projectiles.push({ on:true, hostile:false, x:P.x+P.w+8, y:P.y+26, vx:820, vy:-40,
      r:15, dmg:G.stats.fireDmg, t:0, kind:'fire' });
    AudioSys.fire(); setExpr('ignite', 0.35);
    burst(P.x + P.w + 10, P.y + 26, 10, '#ff7a3c', 200, 0.35, 5, 0);
  }
  // dimension shift (Q): Present <-> Echo platforms & enemies
  if (input.dimPressed) {
    G.dim = G.dim ? 0 : 1;
    save.stats.shifts++;
    AudioSys.shift(); setExpr('focus', 0.4);
    G.portalFlash = Math.max(G.portalFlash, REDUCED ? 0.08 : 0.22);
    burst(P.x + 15, P.y + 38, 26, G.dim ? '#00f0ff' : '#ffd23e', 300, 0.55, 5, 60);
    floatText(P.x + 15, P.y - 34, G.dim ? '◐ ECHO' : '◑ PRESENT', G.dim ? '#00f0ff' : '#ffd23e', 19);
    ui.dimBadge.classList.toggle('hidden', !G.dim);
  }
  // dragon command (E): zap nearest
  if (input.dragonPressed) dragonZap(true);
  let grav = TUNE.gravity;
  if (P.vy > 0) grav *= TUNE.fallMul;
  else if (!input.jumpHeld && P.dashT <= 0) grav *= TUNE.cutMul;
  if (Math.abs(P.vy) < 90 && !P.grounded) grav *= 0.55; // apex hang
  if (P.dashT > 0) grav *= 0.25;
  if (P.wallSlide > 0 && P.vy > 150) P.vy = 150; // wall slide friction
  P.vy = Math.min(TUNE.maxFall, P.vy + grav * dt);

  // integrate + per-axis AABB (one-way ledges, forgiving hitbox)
  P.x += P.vx * dt;
  P.y += P.vy * dt;
  P.grounded = false;
  const feetPrev = P.py + P.h;
  P.wallSlide = Math.max(0, P.wallSlide - dt);
  for (const pl of G.platforms) {
    if (pl.dim && pl.dim !== G.dim + 1) continue; // other dimension: intangible
    if (pl.kind === 'wall') {
      const overlapY = P.y + P.h > pl.y + 10 && P.y < pl.y + pl.h;
      if (overlapY && P.x + P.w > pl.x && P.x < pl.x + pl.w) {
        if (!P.grounded && P.vx > 0) {
          P.x = pl.x - P.w; P.wallSlide = 0.16;
          if (Math.random() < dt * 18) spawnP(pl.x, P.y + 50, -60, 120, 0.35, 3.4, '#f3e5c3', 300);
        } else if (P.grounded) { P.x = pl.x - P.w; }
      }
      continue;
    }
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
  P.hatLiftV += ((0 - P.hatLift) * 160 - P.hatLiftV * 10) * dt;
  P.hatLift = clamp(P.hatLift + P.hatLiftV * dt, -16, 10);
  if (G.exprT > 0) { G.exprT -= dt; if (G.exprT <= 0) G.expr = 'idle'; }
  updateScarf(dt);

  // distance / score / portals
  G.dist = Math.max(G.dist, P.x / 50);
  if (G.dist >= 1000) unlockAch('dist1000');
  if (G.dist >= G.nextPortalAt) {
    G.portals.push({ x: P.x + VW * 0.85, y: groundY() - 150, t: 0 });
    G.nextPortalAt += 420;
  }
  if (G.level && G.level.boss && !G.boss && G.dist >= G.level.goal) spawnBoss();
  if (!G.level && G.dist >= G.nextShoeAt && !G.shoe) {
    G.shoe = { x: P.x + VW * 0.72, y: -260, state: 'warn', t: 0 };
    G.nextShoeAt += 520 + G.rng() * 380;
    floatText(P.x + VW * 0.4, P.y - 130, '👞⚠️ SOLE SURVIVOR!', '#ffb02e', 24);
    AudioSys.roar();
  }
  updateTutorial();
  for (const po of G.portals) {
    po.t += dt;
    if (po.goal && !po.crossed && P.x + P.w > po.x) { po.crossed = true; levelClear(); return; }
    if (!po.crossed && P.x + P.w > po.x && P.x < po.x + 30) {
      po.crossed = true; portalsCrossed++;
      G.world = (G.world + 1) % WORLDS.length;
      G.portalFlash = REDUCED ? 0.15 : 0.55;
      AudioSys.portal();
      burst(P.x + 15, P.y + 38, 42, WORLDS[G.world].accent, 380, 0.8, 5, 120);
      showWorldToast();
      if (portalsCrossed >= 3) unlockAch('portal3');
      save.stats.portals++; bumpMission('portal');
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
function consumePresses() { input.jumpPressed = false; input.dashPressed = false; input.firePressed = false; input.dimPressed = false; input.dragonPressed = false; }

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
  bumpMission('combo', G.combo, true);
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
    const magR = Math.max(G.dragonT > 0 ? 340 : 0, G.stats ? G.stats.magnetR : 90);
    if (d2 < magR * magR) { s.x += dx * dt * 6; s.y += dy * dt * 6; }
    if (d2 < 52 * 52) {
      s.taken = true; G.sparks++; save.stats.sparks++; bumpMission('sparks');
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
    if (e.dim && e.dim !== G.dim + 1) continue; // echo enemy: intangible here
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
  updateProjectiles(dt);
  updateBoss(dt);
  updateShoe(dt);
  // dragon buddy follows with lag, auto-zaps, E commands a zap
  if (G.dragonT > 0) {
    const tx = P.x - 58, ty = P.y - 34 + Math.sin(G.time * 3.2) * 8;
    G.dragon.x += (tx - G.dragon.x) * Math.min(1, dt * 5);
    G.dragon.y += (ty - G.dragon.y) * Math.min(1, dt * 5);
    G.dragon.zapCD = Math.max(0, G.dragon.zapCD - dt);
  }
  if (G.dragonT > 0 && Math.random() < dt * 1.1) {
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
  // fuse slowly rekindles toward the next whole segment
  if (G.fuse < G.stats.fuseMax) G.fuse = Math.min(G.stats.fuseMax, G.fuse + dt * 0.012);
  // ambient flame particles
  if (Math.random() < dt * 22)
    spawnP(cx + (Math.random() - 0.5) * 10, P.y - 6, -P.vx * 0.12, -70 - Math.random() * 60, 0.4, 4, skinById(save.skin).flame, -260);
  if (G.clsT > 0 && Math.random() < dt * 40)
    spawnP(P.x - 16, P.y + P.h - 8, -420, (Math.random() - 0.5) * 60, 0.4, 6, '#cfd8e3', 0);
}
function killEnemy(e, smashed) {
  e.dead = true;
  save.stats.stomps++; bumpMission('stomp');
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
  G.fuse -= 1; G.dryTime = 0; G.combo = 0; setExpr('panic', 0.8); P.hatLiftV = -10;
  AudioSys.hurt();
  G.trauma = Math.min(1, G.trauma + 0.65);
  G.hitstop = REDUCED ? 0 : 0.07;
  burst(P.x + 15, P.y + 38, 30, cause === 'soak' ? '#4db8ff' : '#ff5a2e', 360, 0.7, 5, 600);
  if (G.fuse <= 0.01) { gameOver(cause); return; }
  P.invuln = 1.8;
  if (cause === 'fall') {
    P.x = G.lastSafe.x; P.y = G.lastSafe.y - 10; P.vy = -420; P.vx = G.speed;
    G.camX = P.x - VW * 0.34;
    floatText(P.x + 15, P.y - 30, '🔥 ' + Math.ceil(G.fuse) + ' fuse left!', '#ffb02e', 22);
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


// ---------------- V2 systems: expressions, scarf, dragon, projectiles ----------------
function setExpr(name, dur = 0.6) { G.expr = name; G.exprT = dur; }
function updateScarf(dt) {
  // 7-node verlet scarf trailing from Matchy's neck
  const n = P.scarf;
  n[0].x = P.x + 8; n[0].y = P.y + 24;
  for (let i = 1; i < n.length; i++) {
    const node = n[i];
    const vx = (node.x - node.px) * 0.92, vy = (node.y - node.py) * 0.92;
    node.px = node.x; node.py = node.y;
    node.x += vx - P.vx * dt * 0.55;
    node.y += vy + 900 * dt * dt + Math.sin(G.time * 9 + i) * 14 * dt;
  }
  for (let k = 0; k < 2; k++) for (let i = 1; i < n.length; i++) {
    const a = n[i - 1], b = n[i];
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1, diff = (d - 13) / d;
    b.x -= dx * diff; b.y -= dy * diff;
  }
}
function dragonZap(manual) {
  if (G.dragonT <= 0) { if (manual) floatText(P.x + 15, P.y - 30, '🐲 find a dragon egg!', '#d8b0ff', 16); return false; }
  if (G.dragon.zapCD > 0) return false;
  let best = null, bd = 560;
  for (const e of G.enemies) {
    if (e.dead || (e.dim && e.dim !== G.dim + 1)) continue;
    const d = Math.abs(e.x - P.x);
    if (d < bd) { bd = d; best = e; }
  }
  if (G.boss && Math.abs(G.boss.x - P.x) < bd) best = G.boss;
  if (!best) return false;
  G.dragon.zapCD = manual ? 1.6 : 2.6;
  const bx = best === G.boss ? best.x : best.x + 26;
  const by = best === G.boss ? best.y : best.y + 26;
  // lightning polyline particles
  for (let i = 0; i <= 8; i++) {
    const f = i / 8;
    spawnP(lerp(G.dragon.x + 26, bx, f), lerp(G.dragon.y, by, f) + (Math.random() - 0.5) * 26,
      0, 0, 0.22, 4.4, '#c77dff', 0);
  }
  burst(bx, by, 20, '#b06bff', 300, 0.5, 5, 200);
  floatText(bx, by - 30, '🐲 ZAP!', '#d8b0ff', 18);
  AudioSys.shift();
  if (best === G.boss) damageBoss(1);
  else killEnemy(best, true);
  return true;
}
function updateProjectiles(dt) {
  for (const pr of G.projectiles) {
    if (!pr.on) continue;
    pr.t += dt;
    pr.vy += (pr.kind === 'bucket' || pr.kind === 'block' ? 1500 : 260) * dt;
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    if (pr.t > 3 || pr.y > VH + 240) { pr.on = false; continue; }
    if (Math.random() < dt * 30)
      spawnP(pr.x, pr.y, -pr.vx * 0.15, (Math.random() - 0.5) * 60, 0.32, 4,
        pr.hostile ? '#4db8ff' : '#ffb02e', -120);
    if (pr.hostile) {
      const dx = P.x + 15 - pr.x, dy = P.y + 38 - pr.y;
      if (dx * dx + dy * dy < (pr.r + 24) ** 2 && P.invuln <= 0) {
        pr.on = false;
        hurt(pr.kind === 'bucket' ? 'soak' : 'bot');
      }
      continue;
    }
    // friendly fireball vs enemies / boss
    if (G.boss && Math.abs(pr.x - G.boss.x) < 86 && Math.abs(pr.y - G.boss.y) < 96) {
      pr.on = false; damageBoss(pr.dmg); continue;
    }
    for (const e of G.enemies) {
      if (e.dead || (e.dim && e.dim !== G.dim + 1)) continue;
      if (Math.abs(pr.x - (e.x + 26)) < 44 && Math.abs(pr.y - (e.y + 26)) < 48) {
        pr.on = false;
        burst(pr.x, pr.y, 22, '#ff7a3c', 320, 0.55, 5, 300);
        killEnemy(e, true);
        break;
      }
    }
  }
}

// ---------------- Bosses (FSM: intro -> attacks -> enrage) ----------------
function spawnBoss() {
  const def = BOSSES[G.level.world];
  G.boss = {
    id: def.id, name: def.name, reward: def.reward,
    x: P.x + VW * 0.78, y: groundY() - 150, baseY: groundY() - 150,
    hp: def.hp, max: def.hp, t: 0, attackT: 1.6, flash: 0, phase: 1,
    telegraph: 0, swoop: 0, dead: false,
  };
  G.bossTitle = 1.6;
  ui.bossName.textContent = def.name;
  ui.bossBar.classList.remove('hidden');
  updateBossBar();
  AudioSys.roar();
  G.trauma = Math.min(1, G.trauma + 0.5);
  floatText(P.x + VW * 0.4, P.y - 150, '⚔️ ' + def.name, '#ffb02e', 26);
}
function updateBossBar() {
  if (!G.boss) return;
  ui.bossFill.style.width = clamp(G.boss.hp / G.boss.max * 100, 0, 100) + '%';
}
function damageBoss(dmg) {
  const b = G.boss;
  if (!b || b.dead) return;
  b.hp -= dmg; b.flash = 0.14;
  AudioSys.bossHit();
  G.hitstop = REDUCED ? 0 : Math.max(G.hitstop, 0.04);
  burst(b.x, b.y, 18, '#ffb02e', 340, 0.55, 5, 400);
  bumpCombo(b.x, b.y - 60);
  addScore(40 * dmg, b.x, b.y - 80, '+' + 40 * dmg);
  if (b.hp <= b.max * 0.35 && b.phase === 1) {
    b.phase = 2;
    floatText(b.x, b.y - 120, '💢 ENRAGED!', '#e62e2d', 26);
    AudioSys.roar();
    G.trauma = Math.min(1, G.trauma + 0.5);
  }
  updateBossBar();
  if (b.hp <= 0) bossDefeated();
}
function bossDefeated() {
  const b = G.boss;
  b.dead = true;
  save.stats.bosses++;
  unlockAch('boss1');
  if (save.stats.bosses >= 5) unlockAch('allBoss');
  burst(b.x, b.y, 90, '#ffd23e', 560, 1.2, 6, 600);
  burst(b.x, b.y, 50, '#e62e2d', 420, 1, 5, 500);
  G.stamp = 1.15; G.trauma = 1;
  AudioSys.victory();
  ui.bossBar.classList.add('hidden');
  addScore(1000, b.x, b.y - 60, 'GUARDIAN DOWN +1000');
  setTimeout(() => { if (G.state === 'playing') levelClear(true); }, REDUCED ? 200 : 1100);
}
function bossAttack(b) {
  const gy = groundY();
  const kind = b.id;
  if (kind === 'king' || kind === 'djinn') { // lobbed buckets
    const n = b.phase === 2 ? 3 : 2;
    for (let i = 0; i < n; i++)
      G.projectiles.push({ on:true, hostile:true, kind:'bucket',
        x:b.x - 40, y:b.y - 30, vx:-260 - i * 130 - Math.random() * 60,
        vy:-620 - Math.random() * 160, r:20, dmg:1, t:0 });
    AudioSys.dash();
  } else if (kind === 'titan') { // falling blocks, telegraphed by shadow in render
    const n = b.phase === 2 ? 3 : 2;
    for (let i = 0; i < n; i++)
      G.projectiles.push({ on:true, hostile:true, kind:'block',
        x:P.x + 120 + i * 190 + Math.random() * 80, y:-70 - i * 90,
        vx:0, vy:60, r:26, dmg:1, t:0 });
    AudioSys.roar();
  } else if (kind === 'conductor') { // summon bots + bolt
    G.enemies.push({ type:'bot', x:b.x - 90, y:gy - 52, baseY:gy - 52,
      vx:-(120 + Math.random() * 70), t:0, dead:false, platY:gy, dim:0 });
    G.projectiles.push({ on:true, hostile:true, kind:'bolt',
      x:b.x - 50, y:b.y, vx:-620, vy:60, r:16, dmg:1, t:0 });
    AudioSys.shift();
  } else { // Collector hand: swoop grab
    b.swoop = 1;
    AudioSys.roar();
  }
  if (b.phase === 2 && Math.random() < 0.5) // enrage: shockwave bot
    G.enemies.push({ type:'bucket', x:b.x - 160, y:gy - 46, baseY:gy - 46,
      vx:0, t:0, dead:false, platY:gy, dim:0 });
}
function updateBoss(dt) {
  const b = G.boss;
  if (!b || b.dead) return;
  b.t += dt;
  b.flash = Math.max(0, b.flash - dt);
  G.bossTitle = Math.max(0, G.bossTitle - dt);
  const gy = groundY();
  // hover ahead of the player, bobbing; swoop dips low (stompable)
  const targetX = P.x + VW * 0.66 + Math.sin(b.t * 0.8) * 70;
  b.x += (targetX - b.x) * Math.min(1, dt * 2.2);
  if (b.swoop > 0) {
    b.swoop -= dt * 0.85;
    const f = Math.sin(clamp(1 - b.swoop, 0, 1) * Math.PI);
    b.y = lerp(b.baseY, gy - 58, f);
    b.x += (P.x + 130 - b.x) * Math.min(1, dt * 3.2) * f;
  } else {
    b.y = b.baseY + Math.sin(b.t * 2.2) * 30;
  }
  b.attackT -= dt;
  b.telegraph = b.attackT < 0.55 ? 1 - b.attackT / 0.55 : 0;
  if (b.attackT <= 0) {
    bossAttack(b);
    b.attackT = (b.phase === 2 ? 1.55 : 2.3) + Math.random() * 0.7;
  }
  // contact: stomp when low, else hurt
  const dx = Math.abs(P.x + 15 - b.x), dy = P.y + P.h - (b.y - 70);
  if (dx < 78 && P.y + P.h > b.y - 78 && P.y < b.y + 78) {
    if (P.vy > 200 && dy < 44) {
      damageBoss(2);
      P.vy = input.jumpHeld ? -1020 : -680;
      P.squashV = 8;
    } else if (P.invuln <= 0 && G.clsT <= 0) {
      hurt(b.id === 'hand' ? 'grab' : 'bot');
    } else if (G.clsT > 0) {
      damageBoss(1); P.invuln = Math.max(P.invuln, 0.5);
    }
  }
}

// ---------------- Giant Shoe event (endless) ----------------
function updateShoe(dt) {
  const sh = G.shoe;
  if (!sh) return;
  sh.t += dt;
  if (sh.state === 'warn') {
    sh.x = Math.max(sh.x, P.x + VW * 0.55);
    if (sh.t > 1.05) { sh.state = 'slam'; sh.t = 0; }
  } else if (sh.state === 'slam') {
    sh.y += 2600 * dt;
    const floor = groundY() - 46;
    if (sh.y >= floor) {
      sh.y = floor; sh.state = 'rest'; sh.t = 0;
      G.trauma = 1; G.hitstop = REDUCED ? 0 : 0.08;
      AudioSys.stomp(); AudioSys.roar();
      burst(sh.x + 90, floor + 40, 44, '#e8dcc0', 460, 0.8, 6, 700);
      if (Math.abs(P.x + 15 - (sh.x + 90)) < 105 && P.grounded) hurt('bot');
      else if (Math.abs(P.x + 15 - (sh.x + 90)) < 190) {
        addScore(150, sh.x + 90, floor - 90, '👞 SOLE SURVIVOR +150');
        bumpCombo(sh.x + 90, floor - 60);
      }
    }
  } else if (sh.state === 'rest') {
    if (sh.t > 0.85) { sh.state = 'rise'; sh.t = 0; }
  } else {
    sh.y -= 900 * dt;
    if (sh.y < -320) G.shoe = null;
  }
}

// ---------------- Tutorial prompts (story level 1-1) ----------------
const TUTORIAL = [
  [0,   '🏃 You run on your own — A/D sets the pace'],
  [26,  '⬆ SPACE to jump (hold = higher)'],
  [62,  '💨 SHIFT to flame-dash through bots'],
  [98,  '☄️ F shoots a fireball — it costs a little fuse'],
  [134, '👟 Stomp bots · dodge water buckets!'],
  [176, '◐ Q shifts dimension: echo platforms turn solid'],
  [224, '🐲 E commands your dragon · reach the portal!'],
];
function updateTutorial() {
  if (!G.level || G.level.i !== 0) { ui.tutorial.classList.add('hidden'); return; }
  let step = -1;
  for (let i = 0; i < TUTORIAL.length; i++) if (G.dist >= TUTORIAL[i][0]) step = i;
  if (step !== G.tutorialStep && step >= 0) {
    G.tutorialStep = step;
    ui.tutorial.textContent = TUTORIAL[step][1];
    ui.tutorial.classList.remove('hidden');
  }
  if (G.dist > 300) ui.tutorial.classList.add('hidden');
}

// ---------------- Level clear / stars / S-rank ----------------
function levelClear(fromBoss = false) {
  if (G.state !== 'playing' || !G.level) return;
  const lvl = G.level;
  G.victory = true;
  AudioSys.victory();
  burst(P.x + 15, P.y, 70, '#ffd23e', 520, 1.1, 6, 550);
  // stars: clear / spark haul / fast-or-untouched
  let stars = 1;
  if (G.sparks >= 26) stars++;
  if (G.runTime <= lvl.par || G.fuse >= G.stats.fuseMax - 0.01) stars++;
  const prev = levelStars(lvl.i);
  if (stars > prev) save.stars[lvl.i] = stars;
  if (stars === 3) unlockAch('srank');
  save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length - 1, lvl.i + 1));
  save.stats.levels++;
  bumpMission('level');
  bumpMission('dist', Math.floor(G.dist));
  if (lvl.i === LEVELS.length - 1) unlockAch('story15');
  const reward = (fromBoss && G.boss ? G.boss.reward : 120 + lvl.i * 25) + stars * 40;
  save.bank += G.sparks + reward;
  save.runs++;
  touchStreak();
  persist(); persistNow();
  G.state = 'over';
  const total = G.score + Math.floor(G.dist) * 2;
  $('deathStamp').textContent = fromBoss ? 'GUARDIAN DOWN' : 'LEVEL CLEAR';
  $('deathTitle').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars) + (stars === 3 ? ' S-RANK!' : '');
  $('deathText').textContent = t('levelClear') + ' +' + reward + ' ✦ bonus' +
    (lvl.i === LEVELS.length - 1 ? ' — The Original Spark is yours. THE END… for now. 🔥' : '');
  $('finalStats').innerHTML =
    '<div><b>' + total.toLocaleString() + '</b><span>SCORE</span></div>' +
    '<div><b>' + G.runTime.toFixed(0) + 's</b><span>TIME</span></div>' +
    '<div><b>✦ ' + G.sparks + '</b><span>SPARKS</span></div>' +
    '<div><b>×' + G.bestCombo + '</b><span>BEST COMBO</span></div>';
  $('newBest').classList.add('hidden');
  $('levelResult').textContent = '★ ' + totalStars() + ' / 45 · ✦ ' + save.bank + ' banked';
  $('nextLevelBtn').classList.toggle('hidden', lvl.i >= LEVELS.length - 1);
  ui.bossBar.classList.add('hidden');
  ui.tutorial.classList.add('hidden');
  setTimeout(() => { if (G.state === 'over') showPanel('over'); }, REDUCED ? 60 : 650);
  showPanel('none'); ui.hud.classList.add('hidden'); ui.touch.classList.add('hidden');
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
  // ---- landmarks (parallax 0.3) ----
  const lmOff = (G.camX * 0.3 * par) % 1500;
  for (let i = -1; i < VW / 1500 + 2; i++) {
    const x = i * 1500 - lmOff + 620, base = VH * 0.86;
    if (G.world === 3) { // Azadi Tower silhouette
      ctx.fillStyle = 'rgba(13,60,70,.92)';
      ctx.beginPath();
      ctx.moveTo(x - 95, base); ctx.quadraticCurveTo(x - 38, base - 215, x - 26, base - 300);
      ctx.lineTo(x + 26, base - 300); ctx.quadraticCurveTo(x + 38, base - 215, x + 95, base);
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); // arch cutout
      ctx.moveTo(x - 34, base); ctx.quadraticCurveTo(x, base - 190, x + 34, base);
      ctx.closePath(); ctx.fillStyle = w.sky[1]; ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath(); ctx.arc(x, base - 322, 9, 0, TAU); ctx.fill();
      ctx.fillRect(x - 3, base - 345, 6, 24);
      // hanging lanterns
      for (let li = 0; li < 5; li++) {
        const lx2 = x - 260 + li * 130, ly2 = VH * 0.16 + Math.sin(t * 1.6 + li) * 7;
        ctx.strokeStyle = 'rgba(201,162,39,.6)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(lx2, 0); ctx.lineTo(lx2, ly2); ctx.stroke();
        ctx.fillStyle = li % 2 ? '#ffd23e' : '#ff7a3c';
        ctx.beginPath(); ctx.ellipse(lx2, ly2 + 13, 10, 14, 0, 0, TAU); ctx.fill();
      }
    } else if (G.world === 1) { // neon billboards + searchlights
      const words = ['MATCHY', 'CLS 63', 'SPARK!', 'NEON', '🔥'];
      const idx2 = Math.floor(G.camX * 0.3 * par / 1500) + i;
      ctx.fillStyle = 'rgba(10,6,26,.9)'; ctx.fillRect(x - 130, base - 330, 260, 118);
      ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 4; ctx.strokeRect(x - 130, base - 330, 260, 118);
      ctx.fillStyle = (Math.sin(t * 7 + idx2) > -0.85) ? '#ff2e88' : '#571c3d';
      ctx.font = '900 54px Trebuchet MS'; ctx.textAlign = 'center';
      ctx.fillText(words[((idx2 % 5) + 5) % 5], x, base - 256);
      ctx.fillStyle = 'rgba(0,240,255,.10)';
      for (const sgn of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(x + sgn * 200, base);
        ctx.lineTo(x + sgn * (60 + Math.sin(t * 0.7 + sgn) * 190), 0);
        ctx.lineTo(x + sgn * (150 + Math.sin(t * 0.7 + sgn) * 190), 0);
        ctx.closePath(); ctx.fill();
      }
    } else if (G.world === 4) { // parked CLS + pines + peaks
      ctx.fillStyle = 'rgba(93,132,171,.8)';
      ctx.beginPath(); ctx.moveTo(x - 320, base); ctx.lineTo(x - 90, base - 300);
      ctx.lineTo(x + 60, base - 190); ctx.lineTo(x + 190, base - 330); ctx.lineTo(x + 380, base);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(x + 150, base - 282); ctx.lineTo(x + 190, base - 330);
      ctx.lineTo(x + 232, base - 280); ctx.quadraticCurveTo(x + 190, base - 262, x + 150, base - 282);
      ctx.fill();
      drawClsCar(x - 40, base + 6);
    } else if (G.world === 2) { // voxel obelisk + blocky clouds
      ctx.fillStyle = '#8a8f98'; ctx.fillRect(x - 34, base - 330, 68, 330);
      ctx.fillStyle = '#aab0ba'; ctx.fillRect(x - 34, base - 330, 22, 330);
      ctx.fillStyle = '#ffd23e'; ctx.fillRect(x - 12, base - 300, 24, 24);
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      for (let ci = 0; ci < 3; ci++) {
        const cx2 = ((hash2(ci + i * 7, 21) * VW * 1.3 - G.camX * 0.12 - t * 9) % (VW + 260) + VW + 260) % (VW + 260) - 130;
        const cy2 = 56 + ci * 52;
        ctx.fillRect(cx2, cy2, 150, 30); ctx.fillRect(cx2 + 34, cy2 - 22, 82, 24);
      }
    } else { // inkwood: film-set tower + moon + flying dragon silhouette
      ctx.fillStyle = 'rgba(90,60,30,.85)';
      ctx.fillRect(x - 16, base - 320, 32, 320);
      ctx.beginPath(); ctx.moveTo(x - 66, base - 320); ctx.lineTo(x + 66, base - 320);
      ctx.lineTo(x, base - 404); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd23e'; ctx.beginPath(); ctx.arc(x, base - 348, 11, 0, TAU); ctx.fill();
    }
  }
  // distant baby dragon circling (all worlds)
  {
    const dxp = ((t * 46) % (VW + 420)) - 210;
    const dyp = VH * 0.16 + Math.sin(t * 1.8) * 26;
    ctx.save(); ctx.globalAlpha = 0.55; ctx.translate(dxp, dyp); ctx.scale(0.8, 0.8);
    ctx.fillStyle = '#2e2a33';
    ctx.beginPath(); ctx.ellipse(0, 0, 22, 13, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(24, -8, 10, 0, TAU); ctx.fill();
    const flap = Math.sin(t * 11) * 16;
    ctx.beginPath(); ctx.moveTo(-2, -6); ctx.quadraticCurveTo(-26, -30 - flap, -48, -14 - flap);
    ctx.quadraticCurveTo(-24, -4, -2, 2); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // god rays (cheap screen-blend wedges, quality gated)
  if (quality > 0.5 && !REDUCED && G.world !== 1) {
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = 'rgba(255,230,170,.07)';
    for (let i = 0; i < 4; i++) {
      const rx = VW * 0.8 - 240 + i * 130 + Math.sin(t * 0.3 + i) * 22;
      ctx.beginPath(); ctx.moveTo(VW * 0.8, VH * 0.2);
      ctx.lineTo(rx, VH); ctx.lineTo(rx + 74, VH); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // weather: neon acid rain / carpet gold motes / inkwood embers / voxel dust
  if (quality > 0.35) {
    if (G.world === 1) {
      ctx.strokeStyle = 'rgba(160,240,255,.4)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i < 42; i++) {
        const sx = ((hash2(i, 31) * VW * 1.3 - t * 240) % (VW + 60) + VW + 60) % (VW + 60) - 30;
        const sy = (hash2(i, 32) * VH + t * 720) % VH;
        ctx.moveTo(sx, sy); ctx.lineTo(sx - 7, sy + 24);
      }
      ctx.stroke();
    } else {
      const cols = ['rgba(255,158,27,.75)', null, 'rgba(255,255,255,.55)', 'rgba(255,210,62,.8)', null];
      if (cols[G.world]) {
        ctx.fillStyle = cols[G.world];
        for (let i = 0; i < 34; i++) {
          const sx = ((hash2(i, 41) * VW * 1.3 - G.camX * 0.35 - t * 34) % (VW + 40) + VW + 40) % (VW + 40) - 20;
          const sy = (hash2(i, 42) * VH + Math.sin(t * 1.4 + i) * 18 + t * 16) % VH;
          ctx.beginPath(); ctx.arc(sx, sy, 1.8 + hash2(i, 43) * 2.2, 0, TAU); ctx.fill();
        }
      }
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
  const dimOff = pl.dim && pl.dim !== G.dim + 1;
  if (dimOff) ctx.globalAlpha = 0.30;
  if (pl.kind === 'wall') {
    ctx.fillStyle = w.plat; ctx.fillRect(x, y, pl.w, pl.h);
    ctx.fillStyle = w.platTop; ctx.fillRect(x - 3, y - 6, pl.w + 6, 14);
    ctx.strokeStyle = w.edge; ctx.lineWidth = 3; ctx.strokeRect(x, y, pl.w, pl.h);
    ctx.globalAlpha = 1; return;
  }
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
  if (pl.dim) { // dimension rune
    ctx.fillStyle = pl.dim === 1 ? '#ffd23e' : '#00f0ff';
    ctx.font = '900 15px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillText(pl.dim === 1 ? '◑' : '◐', x + pl.w / 2, y - 16);
  }
  ctx.globalAlpha = 1;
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
  if (e.dim && e.dim !== G.dim + 1) ctx.globalAlpha = 0.32;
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
  ctx.globalAlpha = 1;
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
  ctx.fillText(po.goal ? '⭐ GOAL' : 'PORTAL', 0, -112);
  ctx.restore();
  if (Math.random() < 0.5)
    spawnP(po.x + (Math.random() - 0.5) * 70, po.y + (Math.random() - 0.5) * 150, 30, -40, 0.6, 4, next.accent, -80);
}

// Matchy: pure vector rubber-hose. Long wooden body, round red head (not
// oversized), tilted bowler, thin black limbs, white gloves, brown shoes.
function skinIdScarf(skin) { return skin.id === 'neon' ? '#00f0ff' : skin.id === 'shah' ? '#7a1f2b' : '#e62e2d'; }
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
  // verlet scarf (world-space nodes -> local)
  if (!ghost) {
    ctx.strokeStyle = skinIdScarf(skin); ctx.lineWidth = 8;
    ctx.beginPath();
    P.scarf.forEach((n, i) => {
      const lx = (n.x - (x + 15)) / (1 / Math.sqrt(squash));
      const ly = (n.y - (y + P.h)) / squash;
      i ? ctx.lineTo(lx, ly) : ctx.moveTo(lx, ly);
    });
    ctx.stroke();
    const tail = P.scarf[P.scarf.length - 1];
    ctx.fillStyle = skinIdScarf(skin);
    ctx.beginPath(); ctx.arc((tail.x - (x + 15)) * Math.sqrt(squash), (tail.y - (y + P.h)) / squash, 6, 0, TAU); ctx.fill();
  }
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
  const expr = ghost ? 'idle' : G.expr;
  if (expr === 'panic' || (airborne && P.vy > 500)) ctx.arc(5, headY + 8, 4.8, 0, TAU); // "o" panic
  else if (expr === 'ignite') { ctx.moveTo(-2, headY + 9); ctx.quadraticCurveTo(5, headY + 13, 12, headY + 7); }
  else if (expr === 'smug') { ctx.moveTo(0, headY + 8); ctx.quadraticCurveTo(8, headY + 11, 13, headY + 5); }
  else ctx.arc(4, headY + 3, 7.5, 0.15 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  if (expr === 'focus' || expr === 'ignite') { // determined brows
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-7, headY - 11); ctx.lineTo(2, headY - 8);
    ctx.moveTo(14, headY - 11); ctx.lineTo(6, headY - 8); ctx.stroke();
  }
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
  ctx.translate(1, headY - 11 + (opts.ghost ? 0 : P.hatLift));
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
  const sh = (REDUCED || !save.settings.shake) ? 0 : G.trauma * G.trauma * 22;
  const shX = sh ? (Math.random() - 0.5) * 2 * sh : 0;
  const shY = sh ? (Math.random() - 0.5) * 2 * sh : 0;
  ctx.save();
  ctx.translate(shX, shY);
  for (const pl of G.platforms) drawPlatform(pl);
  for (const po of G.portals) if (!po.crossed) drawPortal(po);
  for (const s of G.pickups) if (!s.taken) drawSpark(s);
  for (const pw of G.powers) if (!pw.taken) drawPower(pw);
  for (const e of G.enemies) if (!e.dead) drawEnemy(e);
  drawProjectiles();
  if (G.shoe) drawShoe();
  if (G.boss && !G.boss.dead) drawBoss();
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
  if (G.dragonT > 0 && G.state === 'playing') drawDragon(G.dragon.x - G.camX, G.dragon.y - G.camY);
  // cheap floor reflection / glow (head+flame ellipse, no shadowBlur)
  if (quality > 0.35) {
    ctx.save();
    ctx.globalAlpha = 0.20;
    ctx.fillStyle = skinById(save.skin).flame;
    ctx.beginPath(); ctx.ellipse(sx + 15, sy + P.h + 8, 42, 9, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.13; ctx.fillStyle = skinById(save.skin).head;
    ctx.beginPath(); ctx.ellipse(sx + 15, sy + P.h + 16, 26, 6, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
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
  // boss title card
  if (G.bossTitle > 0 && G.boss) {
    const a = clamp(Math.min(G.bossTitle, 1.6 - G.bossTitle + 0.4), 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(11,10,15,.72)'; ctx.fillRect(0, VH * 0.30, VW, 96);
    ctx.fillStyle = '#ffb02e'; ctx.font = '900 15px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillText('⚔️ GUARDIAN OF ' + WORLDS[G.world].name.replace(/^\S+\s/, ''), VW / 2, VH * 0.30 + 34);
    ctx.fillStyle = '#f7f4ea'; ctx.font = '900 40px Trebuchet MS';
    ctx.fillText(G.boss.name, VW / 2, VH * 0.30 + 76);
    ctx.restore();
  }
  // 1930 iris wipe transition
  if (G.iris > 0) {
    const r = (1 - G.iris) * Math.hypot(VW, VH) * 0.62;
    ctx.save();
    ctx.fillStyle = '#0b0a0f';
    ctx.beginPath();
    ctx.rect(0, 0, VW, VH);
    ctx.arc(VW / 2, VH / 2, Math.max(0, r), 0, TAU, true);
    ctx.fill('evenodd');
    ctx.strokeStyle = '#ffb02e'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(VW / 2, VH / 2, Math.max(0, r), 0, TAU); ctx.stroke();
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


function drawProjectiles() {
  for (const pr of G.projectiles) {
    if (!pr.on) continue;
    const x = pr.x - G.camX, y = pr.y - G.camY;
    if (x < -80 || x > VW + 80) continue;
    ctx.save(); ctx.translate(x, y);
    if (pr.kind === 'block') { // telegraph shadow on ground
      ctx.fillStyle = 'rgba(11,10,15,.35)';
      ctx.beginPath(); ctx.ellipse(0, groundY() - G.camY - y, 34, 9, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#8a8f98'; ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 3.4;
      rr(-27, -27, 54, 54, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#6fbf73'; ctx.fillRect(-27, -27, 54, 14);
      ctx.fillStyle = '#0b0a0f';
      ctx.fillRect(-14, -4, 9, 11); ctx.fillRect(7, -4, 9, 11); ctx.fillRect(-4, 8, 9, 10);
    } else if (pr.kind === 'bucket') {
      ctx.rotate(pr.t * 7);
      ctx.fillStyle = '#8fa3b5'; ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-20, -14); ctx.lineTo(20, -14); ctx.lineTo(15, 18); ctx.lineTo(-15, 18);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4db8ff';
      ctx.beginPath(); ctx.ellipse(0, -14, 20, 6, 0, 0, TAU); ctx.fill();
    } else if (pr.kind === 'bolt') {
      ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(26, -8); ctx.lineTo(2, 2); ctx.lineTo(14, 6); ctx.lineTo(-26, 14); ctx.stroke();
      ctx.strokeStyle = '#f7f4ea'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(26, -8); ctx.lineTo(2, 2); ctx.lineTo(14, 6); ctx.lineTo(-26, 14); ctx.stroke();
    } else { // friendly fireball
      const fl = 1 + Math.sin(G.time * 26 + pr.t * 9) * 0.18;
      ctx.scale(fl, fl);
      ctx.fillStyle = '#ff5a2e';
      ctx.beginPath(); ctx.moveTo(20, 0);
      ctx.quadraticCurveTo(6, -15, -12, -8); ctx.quadraticCurveTo(-24, 0, -12, 9);
      ctx.quadraticCurveTo(6, 15, 20, 0); ctx.fill();
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath(); ctx.ellipse(4, 0, 12, 8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath(); ctx.ellipse(9, 0, 6, 4.4, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
}
function drawShoe() {
  const sh = G.shoe, x = sh.x - G.camX, floor = groundY() - G.camY;
  if (sh.state === 'warn') { // growing shadow telegraph
    const f = clamp(sh.t / 1.05, 0, 1);
    ctx.fillStyle = 'rgba(11,10,15,' + (0.18 + f * 0.4) + ')';
    ctx.beginPath(); ctx.ellipse(x + 90, floor + 8, 60 + f * 70, 13 + f * 8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e62e2d'; ctx.font = '900 30px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillText('⚠️', x + 90, floor - 70 - Math.sin(G.time * 12) * 6);
    return;
  }
  const y = sh.y - G.camY;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#3a2a1c'; ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 5;
  ctx.beginPath(); // giant boot
  ctx.moveTo(20, -300); ctx.lineTo(104, -300); ctx.lineTo(104, -64);
  ctx.quadraticCurveTo(190, -52, 196, -14); ctx.lineTo(196, 6); ctx.lineTo(8, 6);
  ctx.quadraticCurveTo(4, -40, 20, -64); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#5a4230'; ctx.fillRect(20, -300, 84, 44);
  ctx.strokeStyle = '#f3e5c3'; ctx.lineWidth = 6;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(34, -238 + i * 42); ctx.lineTo(92, -220 + i * 42); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(92, -238 + i * 42); ctx.lineTo(34, -220 + i * 42); ctx.stroke();
  }
  ctx.fillStyle = '#17110c'; ctx.fillRect(2, 0, 200, 20);
  ctx.restore();
}
function drawBoss() {
  const b = G.boss, x = b.x - G.camX, y = b.y - G.camY, t = G.time;
  ctx.save(); ctx.translate(x, y);
  ctx.lineWidth = 4.4; ctx.strokeStyle = '#0b0a0f';
  if (b.telegraph > 0) { // wind-up flash ring
    ctx.strokeStyle = 'rgba(255,158,27,' + (0.35 + b.telegraph * 0.6) + ')';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 96 - b.telegraph * 22, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 4.4;
  }
  const flash = b.flash > 0;
  if (b.id === 'king') { // giant matchbox with crown + match soldiers
    ctx.fillStyle = flash ? '#fff' : '#c9861d';
    rr(-78, -58, 156, 128, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = flash ? '#fff' : '#e62e2d'; rr(-78, -58, 156, 42, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f7f4ea'; ctx.font = '900 25px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillText('MATCHES', 0, -28);
    ctx.fillStyle = flash ? '#fff' : '#f3e5c3'; rr(-58, 2, 116, 54, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0b0a0f';
    ctx.beginPath(); ctx.arc(-24, 24, 7, 0, TAU); ctx.arc(24, 24, 7, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 46, 17, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    ctx.fillStyle = '#ffd23e'; // crown
    ctx.beginPath();
    ctx.moveTo(-44, -58); ctx.lineTo(-44, -96); ctx.lineTo(-22, -74); ctx.lineTo(0, -104);
    ctx.lineTo(22, -74); ctx.lineTo(44, -96); ctx.lineTo(44, -58); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e62e2d'; ctx.beginPath(); ctx.arc(0, -70, 8, 0, TAU); ctx.fill();
    for (const sgn of [-1, 1]) { // matchstick arms
      ctx.strokeStyle = '#d8b07a'; ctx.lineWidth = 13; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sgn * 76, 8);
      ctx.quadraticCurveTo(sgn * 116, -16 + Math.sin(t * 4 + sgn) * 14, sgn * 126, -46 + Math.sin(t * 5) * 10);
      ctx.stroke();
      ctx.fillStyle = '#e62e2d';
      ctx.beginPath(); ctx.arc(sgn * 126, -52 + Math.sin(t * 5) * 10, 14, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 3.4; ctx.stroke();
    }
  } else if (b.id === 'titan') { // cubic golem, glowing core
    const bob = Math.sin(t * 2.4) * 7;
    ctx.translate(0, bob);
    ctx.fillStyle = flash ? '#fff' : '#7a5230';
    rr(-72, -52, 144, 124, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = flash ? '#fff' : '#58b368'; rr(-72, -72, 144, 34, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    for (let bx = -48; bx < 72; bx += 36) ctx.fillRect(bx, -38, 4, 110);
    for (let by = -8; by < 72; by += 36) ctx.fillRect(-72, by, 144, 4);
    const corePulse = 1 + Math.sin(t * 6) * 0.14 + b.telegraph * 0.35;
    ctx.save(); ctx.scale(corePulse, corePulse);
    ctx.fillStyle = b.phase === 2 ? '#e62e2d' : '#ffb02e';
    ctx.beginPath(); ctx.arc(0, 12, 25, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(0, 12, 11, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#0b0a0f';
    ctx.fillRect(-46, -34, 17, 20); ctx.fillRect(30, -34, 17, 20);
    for (const sgn of [-1, 1]) {
      ctx.fillStyle = flash ? '#fff' : '#6b4527';
      rr(sgn > 0 ? 72 : -108, -26 + Math.sin(t * 3 + sgn) * 10, 36, 84, 9); ctx.fill(); ctx.stroke();
    }
  } else if (b.id === 'hand') { // The Collector: giant robot hand + eye
    ctx.rotate(Math.sin(t * 2.1) * 0.12);
    ctx.scale(1.75, 1.75); ctx.translate(-34, -30);
    ctx.fillStyle = flash ? '#fff' : '#b9c6d4';
    rr(8, 16, 52, 42, 14); ctx.fill(); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const fx = 12 + i * 14;
      const grab = b.swoop > 0 ? Math.sin(clamp(1 - b.swoop, 0, 1) * Math.PI) * 13 : 0;
      const fl = 30 - Math.abs(i - 1.5) * 4 + Math.sin(t * 3 + i) * 4 - grab;
      rr(fx, 16 - fl, 11, fl + 8, 5); ctx.fill(); ctx.stroke();
    }
    rr(56, 30, 20, 12, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = b.phase === 2 ? '#ff2e2e' : '#e62e2d';
    ctx.beginPath(); ctx.arc(34, 37, 8 + Math.sin(t * 5) * 1.8 + b.telegraph * 3, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0b0a0f'; ctx.beginPath(); ctx.arc(34, 37, 3.4, 0, TAU); ctx.fill();
  } else if (b.id === 'conductor') { // chrome train conductor bot
    ctx.fillStyle = flash ? '#fff' : '#2a2a4a';
    rr(-66, -40, 132, 112, 16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#00f0ff'; rr(-66, -40, 132, 16, 8); ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#cfd8e3';
    ctx.beginPath(); ctx.arc(0, -66, 36, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#17141f'; // conductor cap
    ctx.beginPath(); ctx.ellipse(0, -92, 42, 11, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -92, 27, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#00f0ff';
    ctx.beginPath(); ctx.arc(-13, -68, 6.5, 0, TAU); ctx.arc(13, -68, 6.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, -48, 13, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.fillStyle = '#ffd23e'; ctx.font = '900 30px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillText('⚡', 0, 34);
    for (const sgn of [-1, 1]) {
      ctx.strokeStyle = '#cfd8e3'; ctx.lineWidth = 12; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sgn * 64, 0);
      ctx.quadraticCurveTo(sgn * 104, 22, sgn * 112, -22 + Math.sin(t * 6 + sgn * 2) * 16); ctx.stroke();
    }
  } else { // Loom Djinn: carpet spirit
    const sway = Math.sin(t * 2.6) * 10;
    ctx.fillStyle = flash ? '#fff' : '#7a1f2b';
    ctx.beginPath();
    ctx.moveTo(-84, -70 + sway * 0.3);
    ctx.quadraticCurveTo(0, -96, 84, -70 - sway * 0.3);
    ctx.quadraticCurveTo(96, 30, 52, 84 + sway);
    ctx.quadraticCurveTo(0, 52, -52, 84 - sway);
    ctx.quadraticCurveTo(-96, 30, -84, -70 + sway * 0.3);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 5;
    ctx.save(); ctx.translate(0, -6); ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-40, -40, 80, 80); ctx.strokeRect(-22, -22, 44, 44); ctx.restore();
    ctx.fillStyle = '#0d5c63';
    ctx.beginPath(); ctx.arc(0, -58, 27, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#0b0a0f'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(-10, -62, 5.5, 0, TAU); ctx.arc(10, -62, 5.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, -46, 11, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 4;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(i * 17, 78 + Math.sin(t * 7 + i) * 5);
      ctx.lineTo(i * 17 - 5, 104 + Math.sin(t * 7 + i) * 7); ctx.stroke();
    }
  }
  ctx.restore();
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
  ui.fuseFill.style.width = (clamp(G.fuse / (G.stats ? G.stats.fuseMax : 3), 0, 1) * 100) + '%';
  ui.shield.classList.toggle('hidden', !G.shield);
  if (G.combo < 2) ui.combo.classList.add('hidden');
  const pw = G.clsT > 0 ? ['🏎️ CLS', G.clsT / 4.5] : G.dragonT > 0 ? ['🐲 DRAGON (E)', G.dragonT > 100 ? 1 : G.dragonT / 14] : null;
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
const PANELS = { menu:'menu', pause:'pausePanel', over:'overPanel', map:'mapPanel',
  shop:'shopPanel', missions:'missionsPanel', settings:'settingsPanel', comic:'comicPanel' };
function showPanel(which) {
  for (const [key, id] of Object.entries(PANELS))
    $(id).classList.toggle('hidden', which !== key);
  const inGame = which === 'none' || which === 'pause';
  ui.hud.classList.toggle('hidden', !inGame);
  ui.touch.classList.toggle('hidden', !(inGame && IS_TOUCH && which === 'none'));
}
function startRun(mode, opts = {}) {
  AudioSys.init();
  portalsCrossed = 0;
  touchStreak();
  resetRun(mode || 'endless', opts);
  G.iris = REDUCED ? 0 : 1;
  G.state = 'playing';
  showPanel('none');
  showWorldToast();
  if (mode === 'daily') {
    unlockAch('daily');
    if (save.lastDaily !== todayKey()) { save.dailies++; save.lastDaily = todayKey(); persist(); }
  }
  ui.bossBar.classList.add('hidden');
  ui.dimBadge.classList.add('hidden');
  floatText(P.x + 90, P.y - 60,
    mode === 'daily' ? '📅 DAILY FUSE — same world for everyone!' :
    mode === 'story' ? (G.level.boss ? '⚔️ ' + t('beatBoss') : '⭐ ' + t('goal')) :
    mode === 'challenge' ? '🎯 Beat ' + G.challengeTarget.toLocaleString() + '!' : '🔥 GO!',
    '#ffd23e', 24);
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
  bumpMission('dist', Math.floor(G.dist));
  touchStreak();
  if (save.streak.count >= 7) unlockAch('streak7');
  ui.bossBar.classList.add('hidden');
  ui.tutorial.classList.add('hidden');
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
  $('nextLevelBtn').classList.add('hidden');
  $('levelResult').textContent = G.mode === 'challenge'
    ? (total >= G.challengeTarget ? '🏆 CHALLENGE BEATEN! (' + G.challengeTarget.toLocaleString() + ')' :
       '🎯 Challenge target ' + G.challengeTarget.toLocaleString() + ' — ' + (G.challengeTarget - total).toLocaleString() + ' short')
    : '🔥 ' + t('streak') + ' ' + save.streak.count + ' ' + t('days');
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
    ? t('best') + ' ' + save.best.toLocaleString() + (save.bestDaily && save.dailyDate === todayKey() ? '   ·   ' + t('today') + ' ' + save.bestDaily.toLocaleString() : '')
    : t('collectHint');
  ui.bankLine.textContent = '· ✦ ' + save.bank + ' ' + t('banked') + ' · ★ ' + totalStars() + '/45';
  $('streakLine').textContent = save.streak.count > 0
    ? '🔥 ' + t('streak') + ': ' + save.streak.count + ' ' + t('days') +
      (save.streak.freezes ? ' · 🧊×' + save.streak.freezes : '')
    : '';
  ui.skinRow.innerHTML = '';
  for (const s of SKINS) {
    const unlocked = skinUnlocked(s);
    const b = document.createElement('button');
    b.className = 'skinBtn' + (save.skin === s.id ? ' sel' : '') + (unlocked ? '' : ' locked');
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', save.skin === s.id ? 'true' : 'false');
    b.innerHTML = '<span class="face">' + s.face + '</span>' + s.name +
      '<span class="rarity ' + s.rarity + '">' + s.rarity + '</span>' +
      (unlocked ? (save.skin === s.id ? t('wearing') : t('wear')) : '🔒 ✦ ' + s.cost);
    b.onclick = () => {
      AudioSys.init();
      if (!unlocked) {
        if (save.bank >= s.cost) {
          save.bank -= s.cost;
          save.ownedSkins.push(s.id);
          save.skin = s.id;
          if (SKINS.every(x => save.ownedSkins.includes(x.id))) unlockAch('fashion');
          persist(); persistNow(); AudioSys.buy();
        } else { AudioSys.hurt(); return; }
      } else { save.skin = s.id; persist(); AudioSys.power(); }
      refreshMenu();
    };
    ui.skinRow.appendChild(b);
  }
  syncMuteLabels();
}
function syncMuteLabels() {
  ui.muteBtn.textContent = save.muted ? '🔇' : '🔊';
  ui.menuMute.textContent = save.muted ? t('soundOff') : t('soundOn');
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
  if (document.hidden) { if (G.state === 'playing') pauseGame(); persistNow(); }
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
  const targetQ = save.settings.quality === 'high' ? 1
    : save.settings.quality === 'low' ? 0.35
    : G.frameMs > 26 ? 0.35 : G.frameMs > 19 ? 0.6 : 1;
  if (G.iris > 0) G.iris = Math.max(0, G.iris - dt * 1.9);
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
    updateScarf(dt);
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
applyLang();
resetRun('endless');
G.state = 'menu';
refreshMenu();
showPanel('menu');
requestAnimationFrame(frame);


// ---------------- V2 panels: map / shop / missions / settings ----------------
function refreshMap() {
  const grid = $('mapGrid');
  grid.innerHTML = '';
  for (let w = 0; w < 5; w++) {
    const row = document.createElement('div');
    row.className = 'worldRow';
    row.innerHTML = '<h3>' + WORLDS[w].name + '</h3>';
    const lr = document.createElement('div');
    lr.className = 'levelRow';
    for (let l = 0; l < 3; l++) {
      const lvl = LEVELS[w * 3 + l];
      const locked = lvl.i > save.unlocked;
      const stars = levelStars(lvl.i);
      const b = document.createElement('button');
      b.className = 'levelBtn' + (lvl.boss ? ' boss' : '') + (locked ? ' locked' : '');
      b.innerHTML = (locked ? '🔒 ' : lvl.boss ? '⚔️ ' : '⭐ ') +
        (lvl.boss ? BOSSES[w].name.replace(/^\S+\s/, '') : (w + 1) + '-' + (l + 1)) +
        '<span class="stars">' + '★'.repeat(stars) + '☆'.repeat(3 - stars) + '</span>';
      b.onclick = () => {
        AudioSys.init(); AudioSys.ui();
        if (locked) { AudioSys.hurt(); return; }
        startRun('story', { level: lvl.i });
      };
      lr.appendChild(b);
    }
    row.appendChild(lr);
    grid.appendChild(row);
  }
}
function refreshShop() {
  $('shopBank').textContent = '✦ ' + save.bank + ' ' + t('banked');
  const grid = $('shopGrid');
  grid.innerHTML = '';
  for (const u of UPGRADES) {
    const lvl = upgLvl(u.id);
    const maxed = lvl >= u.max;
    const cost = maxed ? 0 : u.costs[lvl];
    const card = document.createElement('div');
    card.className = 'shopCard';
    card.innerHTML = '<h3>' + u.icon + ' ' + (save.settings.lang === 'fa' ? u.fa : u.name) + '</h3>' +
      '<div class="pips">' + '●'.repeat(lvl) + '○'.repeat(u.max - lvl) + '</div>' +
      '<p>' + (save.settings.lang === 'fa' ? u.faDesc : u.desc) + '</p>';
    const b = document.createElement('button');
    b.textContent = maxed ? '✓ ' + t('maxed') : t('buy') + ' · ✦ ' + cost;
    b.disabled = maxed || save.bank < cost;
    b.onclick = () => {
      AudioSys.init();
      if (buyUpgrade(u.id)) {
        AudioSys.buy();
        unlockAch('shopper');
        refreshShop(); refreshMenu();
      } else AudioSys.hurt();
    };
    card.appendChild(b);
    grid.appendChild(card);
  }
}
function refreshMissions() {
  const list = $('missionList');
  list.innerHTML = '';
  for (const m of todaysMissions()) {
    const prog = Math.min(missionProgress(m.id), m.target);
    const done = prog >= m.target;
    const div = document.createElement('div');
    div.className = 'mission' + (done ? ' done' : '');
    const label = (save.settings.lang === 'fa' ? m.fa : m.en).replace('{n}', m.target);
    div.innerHTML = m.icon + ' ' + label + ' · <b>' + prog + '/' + m.target + '</b>' +
      (done ? ' ✅ +✦' + m.reward : ' · +✦' + m.reward) +
      '<div class="mBar"><div class="mFill" style="width:' + (prog / m.target * 100) + '%"></div></div>';
    list.appendChild(div);
  }
  $('missionStreak').textContent = '🔥 ' + t('streak') + ': ' + save.streak.count + ' ' + t('days') +
    (save.streak.freezes ? ' · 🧊 freeze ×' + save.streak.freezes : '');
}
function refreshSettings() {
  $('musicVol').value = Math.round(save.settings.music * 100);
  $('sfxVol').value = Math.round(save.settings.sfx * 100);
  $('qualitySel').value = save.settings.quality;
  $('shakeChk').checked = save.settings.shake;
  $('langSel').value = save.settings.lang;
}
function photoSnapshot() {
  AudioSys.init(); AudioSys.ui();
  render(1);
  const wasState = G.state;
  // sticker overlay baked into the snapshot
  ctx.save();
  ctx.fillStyle = 'rgba(11,10,15,.55)';
  ctx.fillRect(0, VH - 64, VW, 64);
  ctx.fillStyle = '#f7f4ea'; ctx.font = '900 26px Trebuchet MS'; ctx.textAlign = 'center';
  ctx.fillText('🔥 MATCHY · ' + WORLDS[G.world].name + ' · ' + Math.floor(G.dist) + 'm · ✦' + G.sparks, VW / 2, VH - 24);
  ctx.restore();
  canvas.toBlob(blob => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'matchy-photo-' + Date.now() + '.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
  setExpr('smug', 0.8);
  if (wasState === 'playing') floatText(P.x + 15, P.y - 40, '📸', '#f7f4ea', 26);
}
function openPanel(name) {
  AudioSys.init(); AudioSys.ui();
  if (name === 'map') refreshMap();
  if (name === 'shop') refreshShop();
  if (name === 'missions') refreshMissions();
  if (name === 'settings') refreshSettings();
  G.state = 'menu';
  showPanel(name);
}
$('adventureBtn').onclick = () => {
  AudioSys.init(); AudioSys.ui();
  if (!save.seenComic) { save.seenComic = true; persist(); openPanel('comic'); }
  else openPanel('map');
};
$('comicPlayBtn').onclick = () => openPanel('map');
$('comicBackBtn').onclick = () => { refreshMenu(); showPanel('menu'); };
$('mapBackBtn').onclick = () => { refreshMenu(); showPanel('menu'); };
$('shopBtn').onclick = () => openPanel('shop');
$('shopBackBtn').onclick = () => { refreshMenu(); showPanel('menu'); };
$('missionsBtn').onclick = () => openPanel('missions');
$('missionsBackBtn').onclick = () => { refreshMenu(); showPanel('menu'); };
$('settingsBtn').onclick = () => openPanel('settings');
$('settingsBackBtn').onclick = () => { persistNow(); refreshMenu(); showPanel('menu'); };
$('photoBtn').onclick = photoSnapshot;
$('photoModeBtn').onclick = photoSnapshot;
$('nextLevelBtn').onclick = () => {
  if (G.level && G.level.i < LEVELS.length - 1) startRun('story', { level: G.level.i + 1 });
};
$('codeBtn').onclick = () => {
  const code = challengeCode(G.challengeSeed || G.seed, Math.max(100, G.score + Math.floor(G.dist) * 2));
  if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
  $('levelResult').textContent = '🔗 ' + code + ' (copied)';
  AudioSys.ui();
};
$('makeCodeBtn').onclick = () => {
  const code = challengeCode((Math.random() * 0xFFFFFFFF) >>> 0, Math.max(500, save.best || 500));
  $('challengeInput').value = code;
  if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
  $('challengeMsg').textContent = '🔗 ' + code;
  AudioSys.init(); AudioSys.ui();
};
$('challengeBtn').onclick = () => {
  const parsed = parseChallengeCode($('challengeInput').value);
  if (!parsed) {
    $('challengeMsg').textContent = '❌ Invalid code';
    AudioSys.init(); AudioSys.hurt();
    return;
  }
  startRun('challenge', parsed);
};
$('musicVol').oninput = e => {
  save.settings.music = e.target.value / 100; persist();
  AudioSys.init(); AudioSys.setMuted(save.muted);
};
$('sfxVol').oninput = e => {
  save.settings.sfx = e.target.value / 100; persist();
  AudioSys.init(); AudioSys.setMuted(save.muted); AudioSys.ui();
};
$('qualitySel').onchange = e => { save.settings.quality = e.target.value; persist(); };
$('shakeChk').onchange = e => { save.settings.shake = e.target.checked; persist(); };
$('langSel').onchange = e => {
  save.settings.lang = e.target.value; persist(); persistNow();
  applyLang(); refreshMenu(); refreshSettings();
};

// Test hooks (harmless in production; used by node smoke tests)
window.__MATCHY__ = { G, P, input, startRun, tick, mulberry32, dailySeed, WORLDS, SKINS, TUNE,
  save, LEVELS, BOSSES, UPGRADES, buyUpgrade, buildStats, challengeCode, parseChallengeCode,
  todaysMissions, bumpMission, spawnBoss, damageBoss, levelClear, loadSave, I18N, hurt };
})();
