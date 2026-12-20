# Gemini V2 — Visuals/Audio
4-band depth: baked sky/landmarks, parallax silhouettes, weather/light, reflection rim. God rays half-res offscreen screen blend; cheap reflections only head/hat/glow clipped floor alpha .18-.32.
Worlds: cyberpunk monorail/glyph towers/acid rain/searchlights; voxel mesas/obelisks/shear shadows; Persian minarets/domes/lanterns/gold motes/rug pattern; snow peaks/wind snow/ice reflection; dragon caldera/pagoda/ash/lava glow.
Animation: stridePhase run cycle asymmetric; expression states idle/focus/panic/ignite/hit/smug 120ms; scarf verlet 6-8 nodes; hat dual spring angle+lift pop.
Bosses: Chrome Conductor, Monolith Golem, Loom Djinn, Layout Leviathan, Cinder Wyrm — telegraphed silhouettes + weak core.
UI: attract mode menu, matchbook drawer shop with live preview, multiverse rail world map.
Transitions: match-strike wipe + iris, portal warp stretch/chromatic flash.
Music: 4 stems bed/melodic/percussion/boss on bar clock, setTargetAtTime gains.
Perf: half-res lighting, rebake on resize/world, cap chains, cull.
