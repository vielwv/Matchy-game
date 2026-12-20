# Claude — Architecture (2026-12-20)

- Native ES modules, no build; sim/ pure (no DOM) for Node tests + Tauri/Electron PC path; render/ + core/ touch browser.
- Fixed timestep 1/60, accumulator, MAX_FRAME 0.25 spiral guard, render interpolation alpha, visibilitychange reset.
- Input actions not keys; edge presses latched per tick; gamepad poll deadzone 0.2; Pointer Events multitouch, touch-action none.
- State stack (pause draws over play); player FSM table-driven.
- Entities: plain monomorphic objects + per-type arrays, not full ECS; particles struct-of-arrays Float32Array; spatial hash grid typed arrays; object pools preallocated, drop effect if pool empty.
- Controller tuning: run 260, accel 1800, decel 2200, airAccel 1200, jumpV -520, grav 1500, fallGravMul 1.4, cutGravMul 3.0, maxFall 900, coyote 0.09, buffer 0.12, apex hang.
- Collision: per-axis AABB, one-way platforms, cap v*dt < tile, forgiving hitbox smaller than sprite.
- Camera: look-ahead facing*60, exp smoothing, deadzone, trauma^2 shake, parallax factors, rounded render coords.
- View: logical 1280x720 letterbox, DPR cap 2, ResizeObserver, ctx alpha:false desynchronized:true.
- Render: pre-render atlases/offscreen, procedural hose limbs 1-2 strokes, cached grain/vignette, culling, avoid save/restore/shadowBlur/filter hot paths.
- Save: versioned localStorage + migrations, debounced, save on visibility hidden, Storage interface for PC swap, rolling backup.
- Perf: zero alloc in update/render, F3 dev HUD frame ms, test 4x CPU throttle + mid phone.
- Tests: deterministic seeded RNG, node --test coyote/buffer/one-way/no-tunnel; CI before Pages.
- Deploy: relative paths, service worker offline later, Tauri wrap for PC.
