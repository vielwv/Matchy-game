# DeepSeek V4 code
Fixed1/60 interpolation. Bicycle slip car: steer speed-sensitive, gripFront18 gripRear22 handbrakeMul0.35 drag, drift factor |vLat|/8, body roll.
Character camera-relative walk4.5 run7.5 jump6.5 grav-18 billboard alphaTest blob shadow atlas walk, enter/exit side check blocked.
Spatial grid8m circle/AABB, car 3 probes r0.9 L1.4 crash spin torque.
Minimap prebaked canvas blit dots 30Hz rotating.
Traffic lane polyline s, lookahead12 IDM-lite, lane offset, intersection reservation, police seek reuse car physics.
Perf instancing, Lambert/Basic, no bloom mobile, shadow1024, fog, DPR1.5, sleep>80m, pool no GC.
Order loop>grid>car>character>minimap>traffic/police>missions triggers.
