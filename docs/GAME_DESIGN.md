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
