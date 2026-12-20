# Claude V3 architecture
Sim pure, deterministic seed chunk, vendor Three importmap.
Fixed timestep interpolation prev/cur.
Seeded city chunk 96 road12, instanced buildings shader windows uNight, canvas ground texture, lamps instanced.
Chunk streaming pool hysteresis R unload R+1, 1 build/frame, fog hides pop.
Collision spatial hash AABB circle push, car 3 circles, substep anti-tunnel.
Character camera-relative, coyote, enter car state.
Vehicle bicycle lateral grip drift handbrake, same AI input struct, body roll cosmetic.
Traffic lanes analytic grid signals lead car turns quarter circle spawn/despawn near.
Police wanted events LOS decay, lead target, A* intersections, whiskers, stuck reverse, roadblocks, siren shared material.
Camera spring arm collision march, driving lazy chase FOV speed.
Minimap 10-15Hz analytic roads.
Quality tiers DPR/R/shadow/traffic/fog adaptive, Lambert, draw calls <=150, tests determinism/collision/traffic/police/replay.
