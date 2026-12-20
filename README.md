# 🔥 Matchy: Don't Burn Out! — The Last Spark

A polished, dependency-free HTML5 Canvas endless platformer starring **Matchy**,
the 1930s rubber-hose matchstick. Every world has a spark. Every spark has a price.

**Play:** open `index.html` in any modern browser, or serve the folder:

```bash
cd matchy-game
python3 -m http.server 8000
# → http://localhost:8000
```

Deploys as-is to **GitHub Pages** (relative paths, `.nojekyll` included).
No build step, no external assets, no network calls.

## How to play

| Action | Keys | Touch / pad |
|---|---|---|
| Jump (variable height) | `Space` / `W` / `↑` | ⬆ button, gamepad A |
| Flame dash | `Shift` / `X` / `K` | 💨 button, gamepad B |
| Pace slower / faster | `A` `D` / `←` `→` | ◀ ▶ buttons, stick |
| Pause | `P` / `Esc` | ⏸ |
| Mute | `M` | 🔊 |
| Dev HUD | `F3` | — |

- **Stomp** blocky bots and robot hands, **dodge** water buckets (they soak your fuse!).
- Collect **✦ sparks** to build a combo — hit **10×** for the STRIKE! stamp.
- Grab powerups: 🎩 **Hat Shield** (blocks one hit), 🐲 **Dragon Egg**
  (baby dragon buddy zaps enemies + magnetises sparks), 🏎️ **CLS Boost**
  (invincible speed smash).
- Run through **portals** to switch worlds: Inkwood 1930 → Neon City →
  Blockverse → Persian Carpet → Snow / CLS Country.
- Your **fuse** is your health (3 hits). Banked sparks unlock wardrobe skins:
  1930 Original, Neon, Shah Matchy 👑, Gangster 🕶️, Operator 🪖.
- **Daily Fuse**: same seeded world for everyone, every day. Share your
  score card PNG from the game-over screen.

## Engineering highlights

- Fixed-timestep simulation (1/60) + render interpolation, spiral-of-death guard
- Coyote time, jump buffering, variable jump height, apex hang, per-axis AABB
  with one-way ledges and a forgiving hitbox
- Seeded procedural chunk generation (mulberry32) — Daily Fuse is deterministic
- Pooled particles / floaters / dash afterimages; zero per-frame allocation in
  the hot path; no `shadowBlur`/filters; pre-baked film-grain tile
- DPR capped at 2 with **adaptive quality** (frame-time EMA lowers particle
  density, grain and DPR on weak devices); logical-resolution scaling
- Procedural WebAudio: SFX + lookahead-scheduled music (walking bass, swung
  hats, per-world scales), SFX/music buses + compressor, mute persisted
- Vector rubber-hose Matchy: squash-and-stretch spring, quadratic-curve limbs,
  hat-lag spring, dash ghosts, hitstop + trauma-based camera shake
- `localStorage` save (best, daily best, spark bank, skin, achievements),
  `prefers-reduced-motion` respected, pause on tab hide, gamepad support

## Layout

```
index.html          page + HUD/menu DOM
styles.css          marquee menu, fuse HUD, touch controls
js/game.js          the whole game (single file, no modules to load)
docs/GAME_DESIGN.md design notes
docs/ai-council/    design/art/viral/architecture notes from ChatGPT,
                    Gemini, Grok and Claude, incorporated into the build
.nojekyll           GitHub Pages
```

## Roadmap (PC development)

- Split `js/game.js` into ES modules (`sim/` pure logic for Node tests,
  `render/`, `core/`) — the code is already sectioned for this
- Tauri/Electron wrap for a desktop build with the same codebase
- Story mode: matchbox intro → Inkwood → guardian fights → The Last Spark finale
- Service worker for offline play; online daily leaderboard
