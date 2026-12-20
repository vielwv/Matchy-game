# Gemini V4 visuals
Budget mobile DPR<=1.5 draw calls <=65, 1 shadow, 0-1 RT, lights hemi+dir+2point, zero allocs.
Fake bloom additive halo billboards radial glow texture, per-instance aGlow flicker onBeforeCompile.
Sky/fog same color, wet asphalt roughness puddle mask shader, grounded mirror quads opacity .24, Matchy rim shader.
GPU streak particles aSeed/aSpeed fract recycle. Damped spring camera velocity lead, FOV 58->66 boost, trauma^2 shake.
ACES tone mapping exposure 1.08, optional single shader pass vignette/grain/chromatic, bypass fps<50.
