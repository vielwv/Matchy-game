# Gemini V3 3D
Sky dome shader zenith #130B2E horizon #5C2454 glow #FF7A45, FogExp2 #1b1232 .018, walls desat #1A1B2E emissives cyan/pink/amber.
Instanced towers setColorAt, window atlas canvas emissiveMap, neon sign planes basic material.
Wet road roughnessMap puddles, fake env, mirrored sign/car cards alpha .18-.32, no Reflector.
Matchy sprite 256 canvas ink stroke rim, Y-lock billboard, drop shadow quad.
CLS primitives wedge, canopy roughness .1, steering pivots, emissive strips, one spotlight/fake cone.
GPU rain Points shader wrap, hemi+1 dir shadow+1-2 point, ACES, DPR cap 1.5 mobile/2 desktop, matrix pooling, chunk recycling, shadow 1024.
