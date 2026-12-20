# Matchy: Don't Burn Out! — Game Design

**Tagline:** Every world has a spark. Every spark has a price.
**Fantasy:** You are a living match. Your flame is your life, your weapon and
your problem. Water, wind and giant robot hands want you out; portals keep
throwing you into new worlds. Keep burning. Don't burn out.

Built from the AI council notes in `docs/ai-council/` (ChatGPT design,
Gemini art/audio/performance, Grok viral/retention, Claude architecture).

## Core loop (shipped)

Run → jump/dash/stomp → collect sparks & build combo → grab powerups →
cross portal into a new world → speed and density ramp → fuse runs out →
funny death screen → share score card → strike again.

- **Fuse = health** (diegetic HUD meter, 3 segments). Soaks, grabs, bots and
  falls each burn one segment. Hat Shield blocks one hit.
- **Combo meter:** sparks and stomps chain within 2.6s; score multiplier
  grows; 10× triggers the **STRIKE!** stamp + hitstop + confetti matches.
- **Powerups:** 🎩 Hat Shield, 🐲 Dragon Egg (14s buddy: auto-zap + spark
  magnet), 🏎️ CLS Boost (4.5s invincible smash at 880px/s).
- **Enemies:** water buckets (un-stompable, soak), blocky creeper-bots
  (stompable, flash before "boom"), giant robot hands (swoop + drift toward
  you, stompable).
- **Portals** every ~420m cycle five worlds, each with its own palette,
  parallax set, platform treatment and music scale:
  Inkwood 1930 (sepia) → Neon City (cyberpunk) → Blockverse (voxel) →
  Persian Carpet (turquoise/gold medallions) → Snow / CLS Country.
- **Daily Fuse:** date-seeded run, identical for every player; daily best
  tracked separately.
- **Wardrobe:** 1930 Original, Neon, Shah (crown falls on death), Gangster
  (fedora + shades + pinstripe), Operator (helmet + goggles + vest).
  Unlocked with banked sparks — cosmetics only, never pay-to-win.
- **Achievements** with toasts: First Light, Dry Spell, STRIKE!, Combo King,
  Marathon Match, World Hopper, Daily Striker, Ash to Ash.
- **Funny deaths:** EXTINGUISHED / GRABBED / BOOM / ASHES stamps with a joke
  line, plus a downloadable 1080×1350 score-card PNG for socials.

## Character rules (non-negotiable)

Matchy is always flat 2D rubber-hose: round red head (**not** oversized),
long light wooden stick body, tilted black bowler, thin black limbs, white
gloves, brown shoes, tiny flame. Never 3D, photorealistic or redesigned.
Skins change outfit/palette only; proportions and identity stay locked.
Squash-and-stretch is volume-preserving and anchored at the feet; limbs are
quadratic curves; the hat lags on a spring.

## Feel & tuning

- Fixed 1/60 sim + interpolation; coyote 0.10s, jump buffer 0.12s, variable
  jump (release = 3× gravity), fall gravity ×1.45, apex hang, dash 0.20s /
  0.85s cooldown with afterimages and brief gravity relief.
- Camera look-ahead by velocity, exponential smoothing, trauma² shake,
  hitstop on stomps/STRIKE/hurts (all disabled under reduced-motion).
- Procedural WebAudio only: strike/bounce/dash/chime SFX, walking-bass +
  swung-hat music whose tempo and scale follow speed and world.

## Performance budget

60fps on a mid phone: DPR ≤ 2, adaptive quality tiers, pooled everything,
pre-baked grain, culled drawing, no shadowBlur/filters, alpha:false canvas,
pause on visibilitychange. F3 shows the dev HUD.

## Future

1. Story mode (matchbox intro, Inkwood, Ember Forest, Machine, finale)
2. Boss guardians per world; ignite/fireball verb; dimension-shift key
3. ES-module split + Node sim tests; Tauri PC build; offline PWA
4. Online daily leaderboard + score-code verification for friends

---

# V2 — The Multiverse Awakens (shipped)

Built from the V2 AI council (`docs/ai-council/*-v2.md`): ChatGPT story/
bosses/shop, Gemini visuals/audio, Grok retention/viral, Claude refactor/
save/i18n/tests. Strangler upgrade of V1, not a rewrite.

## Story premise

The Matchbox King stole the Original Spark; the Giant Hand is the
Collector, reaching through portals to grab Matchy. Comic-panel intro
(matchbox → Last Spark → baby dragon → the Hand), then the multiverse
rail: **5 worlds × 3 levels**, each capped by a guardian. Clearing 5-3
restores the Spark.

## Adventure structure

- Hand-designed chunk-pattern sequences per level (gap/enemy/wall/echo
  mixes), seeded deterministically; goal portal ends non-boss levels.
- Stars: clear ★ / spark haul ★ / fast-or-untouched ★; ★★★ = S-RANK.
  Unlock progression + total ★/45 on the map and menu.
- Tutorial prompts through level 1-1 (pace → jump → dash → fireball →
  stomp → dimension → dragon), skippable by just playing.
- Bosses (FSM intro → attacks → enrage at 35% HP, 0.55s telegraphs,
  title cards, HP bar): Matchbox King (lobbed buckets), Chrome Conductor
  (bot summons + bolts), Cubic Titan (telegraphed falling blocks, glowing
  core), Loom Djinn (carpet spirit, bucket volleys), The Collector
  (swoop-grab hand, stompable when low). Damage: fireball, stomp,
  dragon zap, CLS ram. Rewards 300–1000 ✦.

## Combat trio + movement

- **Fireball (F)** costs 0.10 fuse (fuse slowly rekindles), shop-scaled
  damage/cooldown. **Dimension shift (Q)** toggles Present/Echo:
  rune-marked ledges and enemies exist in one dimension only.
  **Dragon (E)** commands a zap (auto-zap slower); Dragon Bond upgrade
  makes the buddy permanent. Double jump (shop), wall-slide/wall-jump,
  dash with shop recharge, spark magnet, spare-hat start shield,
  flame-capacity fuse segments. `buildStats()` derives all modifiers
  from upgrade levels; purchases are simple bank transactions.

## Retention

- 3 daily missions (seeded pool, progress bars, auto-claim spark reward),
  streak with freeze, Giant Shoe "SOLE SURVIVOR" endless event,
  challenge codes `M2.seed.target.checksum` (tamper-evident), photo-mode
  PNG snapshot with sticker bar, score-card PNG, rarity wardrobe
  (common/uncommon/rare/epic/legendary, 7 skins, buy-once ownership),
  15 achievements.

## Presentation & audio

- 4-band depth: baked-feel sky/landmarks (Azadi Tower, neon billboards,
  voxel obelisk, snow peaks + parked CLS, inkwood tower), parallax
  silhouettes, weather/light (acid rain, gold motes, embers, snow,
  god-ray wedges), floor glow/reflection. Distant dragon circles all skies.
- Animation: verlet scarf (7 nodes), hat dual spring (tilt + lift pop),
  expression states with 120ms-class timing, squash-and-stretch.
- Transitions: 1930 iris wipe on run start, portal flash, boss title cards.
- Music: bed + melodic + percussion intensity layers on the bar clock,
  boss stem (faster, minor drive), per-world scales; UI/buy/fire/shift/
  roar/victory SFX; music/SFX sliders.

## Settings, save, i18n

- Settings: music/SFX volume, quality Auto/High/Low, shake toggle,
  EN/FA language with RTL DOM layout (canvas stays LTR gameplay).
- Save V2: deep-default merge, future-version reject, debounced persist +
  persist-on-hide, raw V1 backup key, V1 bank-threshold skin ownership
  granted on migration (spending can never re-lock a skin).
- i18n key parity EN/FA enforced by test.

## Tests (headless Node, DOM/canvas stubs)

Migration fixture (best/bank/skin/owned/backup), i18n parity, level
validation (15 levels/5 bosses), challenge-code roundtrip + tamper
reject, shop purchase + stats + no re-lock, story sim (jump/fire/shift/
dash), boss spawn/damage/enrage/defeat/clear/stars/unlock, daily
determinism, missions claim, perf (3600 ticks ≈ 115 ms), `node --check`,
HTTP serve check for index/css/js.

## V3 — City of Sparks (3D)
GTA × Cyberpunk browser open world (`play3d.html`, Three.js vendored MIT).
Flat 2D Matchy billboard in neon 3D city. Districts: Neon downtown, Persian
(Azadi Tower + arches), Blockverse voxel, Frost pines, robot-hand statue.
Loop: explore on foot → drive CLS → drift/stunt → missions → wanted/police
chase → escape/bust. Roadmap: pedestrians, garage/upgrades, more cars
(Matchbox/Lowrider/Shah Royale), helicopter at ★4+, story missions,
chunk streaming for a bigger map, replay GIF.
