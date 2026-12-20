# 🔥 MATCHY: LAST SPARK RUN — 3-lane endless runner · `runner.html`

**New headline game** (Subway Surfers-style, Matchy world), built from the
8-AI council notes in `docs/ai-council-runner/`. City of Sparks (`play3d.html`)
and Classic 2D (`index.html`) remain linked as secondary modes.

- Flat 2D cartoon Matchy (canvas-drawn, run/jump/slide poses, squash, lean,
  blob shadow, flame glow) sprinting 3 rail lanes; the **Giant Hand** chases
  from behind, closes in on every stumble, and telegraphs **finger-slam**
  lane attacks with a red target ring.
- Trains (dodge, roof-run, ramp-launch onto), amber low barriers (jump),
  blue overhead signs (slide) — fair pattern rows, never all lanes blocked,
  asymptotic speed 13→33 m/s, candy spark-river stretches.
- Flame meter → HOT STREAK multiplier → OVERHEAT SMASH; TOO CLOSE near-miss
  chains; stumble vs head-on crash; revive keys; dragon rescue.
- Power-ups: magnet, hat shield, rocket shoes, ×2 score, spark doubler,
  dragon guard, giant smash. Zones cycle every ~600m through portals:
  Neon Rush → Bazaar Blitz → Blockverse → Frostbite Express → Last Dimension.
- 3-slot missions, shop (upgrades + 5 skins), daily seeded run, best/bank
  saved in `localStorage`, EN/FA + RTL, procedural layered music that
  unlocks with speed, share-card PNG, swipe/arrows/WASD with input buffer,
  pooled obstacles/sparks/props, world-curve shader, adaptive DPR.

Controls: ⬅➡/A/D or swipe = lane · ⬆/W/Space = jump · ⬇/S = slide/fast-fall
· P pause · M mute.

---

## 🌆 V4 — City Never Sleeps (3D open world) · `play3d.html`

Built from the 9-AI council notes in `docs/ai-council-v4/`:

- **Living city** — 30 pedestrians walk sidewalks, swing arms, flee danger,
  cartoon dodge-hop cars (no gore), recycle around the player.
- **5 districts** — Neon Central, Persian Quarter, Blockverse, Frost,
  Industrial/Collector: gateway signs, glow halos, ground rings, HUD +
  minimap + phone-map labels, visit-all achievement.
- **Day/night cycle** — smooth 6-minute cycle (dawn/day/dusk/night),
  sky/fog/lights/moon interpolate, HUD clock; 🌙 button jumps day↔night.
- **📱 Phone (Tab / button)** — Story tracker, Jobs (start any mission type
  + trigger chaos), district Map, Garage, Stats/achievements/poster/share.
- **Story chain** — 8-stage "The Collector" arc: contact at Azadi → spark
  run → CLS to Persian Quarter → drift → Blockverse signal → hot escape to
  safehouse → Factory Zero delivery → Giant Hand finale (press F).
- **Garage** — paint + underglow swatches, Engine/Handling upgrades Lv.0–5
  that really change top speed/accel/steering; all saved.
- **Chaos events** — every ~65–105 s (or from phone): Gravity Glitch,
  Neon Blackout, Match Rain (catch falling matches for sparks/cash).
- **Funny police** — dialogue bubbles, 💧 water truck at ★3+ (spray drains
  fuse/slows car), 👞 Shoe Captain at ★4+ (telegraphed stomp ring, trauma
  shake + hitstop).
- **Objective guide** — 3D arrow + glowing road ribbon + distance pill
  (story target first, then mission beacon).
- **Heat economy** — payouts ×(1 + wanted×0.5); HUD heat multiplier.
- **Feel/visuals** — fake-bloom halos, wet puddle reflections, trauma²
  camera shake, boost FOV kick, hitstop on crashes, speed-sensitive
  steering + countersteer assist drift.
- **Wanted poster** — 🪧 button renders a sepia WANTED poster PNG from your
  screenshot with stars, funny charge and reward.
- **Save** — `localStorage matchy3d.v4`: cash, sparks, garage, story stage,
  chaos count, districts visited (plus existing bests/achievements).

Controls unchanged (WASD/mouse/Space/Shift/E/F/C/P/M + touch), plus
**Tab = phone**. EN/FA + RTL preserved.

Honest limits: still one compact ~380×380 m city, primitive cars/peds,
no interiors/pedestrian dialogue/cutscenes, simple AI, localStorage save
(no IndexedDB/chunk streaming yet — see council notes for V5 path).

---

## 🌆 V3 — City of Sparks (3D open world) · `play3d.html`

GTA × Cyberpunk in the browser: flat 2D cartoon **Matchy** (billboard sprite,
locked rubber-hose design) inside a neon 3D city at dusk — the contrast style.
Built with **Three.js r160, vendored** at `js/vendor/three.module.min.js`
(MIT, © Three.js Authors) so GitHub Pages needs no CDN. Everything else is
procedural: zero art/audio assets.

- **City** — instanced towers with lit-window facades, neon signs (incl.
  برج آزادی / قالی ایرانی), street grid with crosswalks, wet-road neon
  streaks, streetlights, fog, sky-dome shader, stars/moon, rain toggle,
  drones/hover cars, **Azadi Tower** landmark, Persian arches + lanterns,
  voxel district, snow pines, giant robot-hand statue, stunt ramps.
- **On foot** — WASD camera-relative run, Shift sprint, Space jump,
  F fireball, mouse-drag camera + wheel zoom, touch joystick + buttons.
- **CLS coupe** — `E` enter/exit, arcade driving, Space handbrake **drift**
  with multiplier + blue-spark scoring, Shift boost, headlights + underglow,
  speedometer, ramp **AIR TIME** slow-mo stamp.
- **Living city** — lane traffic that brakes/honks, **wanted stars ★1–5**
  (hit traffic/police/fireball), police chase with lightbars + bust meter,
  wanted decay when you break away, respawn.
- **Missions** — checkpoint race, spark hunt, drift target, stunt jump,
  fuse delivery; beacon + timer + cash rewards. **Daily Stunt** seed mode.
- **HUD** — circular minimap (sparks/police/beacon/Azadi), fuse, stars,
  cash, drift, mission; photo mode PNG (`C`), share-card PNG, day/night
  toggle, quality Auto/High/Low (adaptive DPR), **EN/FA + RTL**, procedural
  WebAudio (engine pitch, siren, drift screech, synth music), localStorage
  bests/achievements.
- **Performance** — instancing (buildings/trim/lights/crosswalks/streaks/
  voxel/pines), spatial-hash AABB collision (car = 3 circles), fixed
  timestep, pooled particles/fireballs, DPR cap + adaptive quality, fog
  culling, no postprocessing (fake glow sprites).

Honest limits vs real GTA: one compact district (~380×380 m), primitive-built
cars/buildings, no pedestrians/interiors/story cutscenes, simple traffic and
police AI. It's a joyful arcade slice, not a AAA city — and it loads in a
browser tab.

The V2 2D game below remains as **Classic mode** (`index.html`), linked both ways.

---

A dependency-free HTML5 Canvas adventure platformer starring **Matchy**, the
1930s rubber-hose matchstick. Every world has a spark. Every spark has a price.

**Play:** open `index.html`, or serve the folder:

```bash
cd matchy-game
python3 -m http.server 8000
# → http://localhost:8000
```

Deploys as-is to **GitHub Pages** (relative paths, `.nojekyll`). No build
step, no external assets, no network calls. ~160 KB total.

## Modes

- **🗺️ Adventure** — comic intro, multiverse-rail world map, **5 worlds ×
  3 levels** (Inkwood 1930 → Neon City → Blockverse → Persian Carpet →
  Snow/CLS), hand-designed chunk patterns, goal portals, ★★★ + S-rank,
  unlock progression, and a **guardian boss** capping each world:
  👑 Matchbox King · 🚇 Chrome Conductor · 🧊 Cubic Titan · 🧞 Loom Djinn ·
  🤖✋ The Collector (giant robot hand). Bosses have HP bars, title cards,
  telegraphed attacks and an enrage phase.
- **▶ Endless** — the original arcade run, now with the Giant Shoe
  "SOLE SURVIVOR" event.
- **📅 Daily Fuse** — same seeded world for everyone, plus **3 daily
  missions**, streak + streak freeze.
- **🔗 Challenge codes** — `M2.<seed>.<target>.<checksum>`; paste a friend's
  code, beat their score, share yours back.

## Mechanics (the trio)

| Action | Keys | Touch / pad |
|---|---|---|
| Jump / double jump* | `Space` / `W` / `↑` | ⬆, gamepad A |
| Flame dash | `Shift` / `X` | 💨, gamepad B |
| Fireball (costs a sliver of fuse) | `F` / `J` | 🔥, gamepad Y |
| Dimension shift Present ◑ / Echo ◐ | `Q` | ◐, gamepad LB |
| Dragon zap command | `E` | auto-zap |
| Pace | `A` `D` / `←` `→` | ◀ ▶, stick |
| Photo snapshot PNG | `C` | 📸 |
| Pause / mute / dev HUD | `P` / `M` / `F3` | ⏸ 🔊 |

\* Double jump, extra fuse, dash recharge, spark magnet, spare-hat shield,
fireball power and a permanent dragon bond are **shop upgrades** bought with
banked ✦ sparks (no loot boxes, no pay-to-win). Wall-slide/wall-jump on
tall walls. Echo-dimension platforms and enemies are intangible until you
shift. Level 1-1 teaches everything with tutorial prompts.

## Progression & collection

- **Wardrobe** with rarity tiers (common → legendary): 1930 Original,
  Minimal, Neon, Shah 👑, Gangster 🕶️, Operator 🪖, Ember Knight ⚔️.
  Skins are bought once and owned forever — spending sparks never re-locks.
- **Achievements** (15), daily missions with spark rewards, streaks,
  shareable score-card + photo-mode PNG snapshots.

## Presentation

- Landmarks per world: Azadi Tower + lanterns (Persian), neon billboards +
  searchlights + acid rain, voxel obelisk + blocky clouds, snowy peaks +
  parked CLS, inkwood film tower; a baby dragon circles every sky.
- God-ray wedges, floor glow/reflection, weather (rain/embers/gold motes/
  snow), film grain, 1930 iris-wipe transitions, boss title cards.
- Matchy: volume-preserving squash-and-stretch, quadratic rubber-hose
  limbs, **verlet scarf**, hat tilt + lift springs, expression states
  (idle/focus/panic/ignite/smug), dash afterimages, hitstop + trauma shake.
- Procedural WebAudio: SFX vocabulary + lookahead music with intensity
  layers (combo/speed) and a boss stem, per-world scales, separate
  music/SFX volume sliders.

## Settings & save

Music/SFX sliders, quality (Auto/High/Low), screen-shake toggle,
**English / فارسی** UI with RTL layout. Save schema **V2** migrates V1
(best, bank, skin, achievements) with a raw V1 backup kept; skin ownership
is granted from V1 bank thresholds so nothing is ever lost.

## Engineering highlights

- Fixed-timestep sim (1/60) + interpolation, spiral guard, coyote time,
  jump buffer, variable jump, apex hang, per-axis AABB + one-way ledges +
  walls + dimension-filtered collision, forgiving hitbox
- Seeded generation (mulberry32): story levels, daily and challenge codes
  are deterministic; boss FSM with telegraphs (0.55 s) and phases
- Pooled particles/floaters/ghosts, pre-baked grain, no `shadowBlur`/
  filters in the hot path, DPR ≤ 2 + adaptive quality, F3 dev HUD
- Headless Node smoke tests cover migration, story sim, boss fight/clear,
  shop purchase, challenge codes, i18n parity and perf
  (3600 ticks ≈ 0.12 s)

## Layout

```
index.html          page + HUD/menu/map/shop/missions/settings DOM
styles.css          marquee menu, panels, boss bar, RTL
js/game.js          the whole game (single file, ~2,750 lines)
docs/GAME_DESIGN.md design notes (V2)
docs/ai-council/    ChatGPT/Gemini/Grok/Claude notes, V1 + V2, incorporated
.nojekyll           GitHub Pages
```

## Roadmap (PC development)

- ES-module split (`sim/` pure logic, `render/`, `core/`) — code is
  sectioned for it; Tauri/Electron desktop wrap
- Ember Forest + Machine worlds, boss rush, replay GIF, online leaderboard
- Service worker for offline play
