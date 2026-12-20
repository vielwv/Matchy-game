// Matchy: City Never Sleeps — V4 3D open world (Three.js, vendored MIT)
// V4: living pedestrians, districts, day/night cycle, phone, story chain,
// garage, chaos events, funny police, objective ribbon, heat payouts, save.
// Flat 2D cartoon Matchy billboard in a neon 3D city: the contrast style.
import * as THREE from 'three';
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
const rand=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
const randi=(a,b)=>Math.floor(rand(a,b+1));
const pick=a=>a[Math.floor(Math.random()*a.length)];
let seed=1234567; const srand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const sr=(a,b)=>a+srand()*(b-a);
const WORLD=190, ROAD=44; // bounds, road spacing
const I18N={
 en:{tagline:"One tiny matchstick. One neon city. Don't burn out.",play:'▶ ENTER THE CITY',daily:'📅 DAILY STUNT',share:'🃏 SHARE CARD',classic:'🎞️ CLASSIC 2D',quality:'Quality',language:'Language',paused:'PAUSED',resume:'▶ RESUME',respawn:'↺ RESPAWN',busted:'BUSTED',
  enterCar:'Press E — drive the CLS 🏎️',exitCar:'Press E — get out',mission:'MISSION',race:'🏁 Reach the beacon!',collect:'✦ Collect sparks',drift:'💨 Drift!',stunt:'🚀 Land a stunt jump!',deliver:'📦 Deliver the fuse to the beacon!',done:'MISSION COMPLETE',fail:'Mission failed — new one incoming',wanted:'🚨 Wanted!',bustedMsg:'🚔 BUSTED! The water cannon wins… this time.',respawnMsg:'Back on the street, little flame.',air:'AIR TIME!',howto:'<span><kbd>WASD</kbd> move / drive</span><span><kbd>Mouse drag</kbd> camera</span><span><kbd>SPACE</kbd> jump / handbrake</span><span><kbd>SHIFT</kbd> sprint / boost</span><span><kbd>E</kbd> car</span><span><kbd>F</kbd> fireball</span><span><kbd>C</kbd> photo</span><span><kbd>P</kbd> pause · <kbd>M</kbd> mute</span><span><kbd>TAB</kbd> phone</span>'},
 fa:{tagline:'یه کبریت کوچولو. یه شهر نئونی. نسوز!',play:'▶ وارد شهر شو',daily:'📅 بدل روزانه',share:'🃏 کارت اشتراک',classic:'🎞️ کلاسیک دوبعدی',quality:'کیفیت',language:'زبان',paused:'مکث',resume:'▶ ادامه',respawn:'↺ شروع دوباره',busted:'دستگیر شدی',
  enterCar:'E رو بزن — CLS رو برون 🏎️',exitCar:'E رو بزن — پیاده شو',mission:'ماموریت',race:'🏁 به نشان برس!',collect:'✦ جرقه جمع کن',drift:'💨 دریفت بزن!',stunt:'🚀 پرش بدل بزن!',deliver:'📦 فیوز رو به نشان برسون!',done:'ماموریت انجام شد',fail:'ماموریت خراب شد — بعدی میاد',wanted:'🚨 تحت تعقیب!',bustedMsg:'🚔 دستگیر شدی! این بار آب‌پاش برد…',respawnMsg:'برگشتی خیابون، شعله کوچولو.',air:'پرواز!',howto:'<span><kbd>WASD</kbd> حرکت / رانندگی</span><span><kbd>ماوس</kbd> دوربین</span><span><kbd>SPACE</kbd> پرش / ترمز دستی</span><span><kbd>SHIFT</kbd> سرعت</span><span><kbd>E</kbd> ماشین</span><span><kbd>F</kbd> فایربال</span><span><kbd>C</kbd> عکس</span><span><kbd>P</kbd> مکث · <kbd>M</kbd> صدا</span><span><kbd>TAB</kbd> گوشی</span>'}};
let lang=localStorage.getItem('matchy3d.lang')||'en';
const T=k=>(I18N[lang]&&I18N[lang][k])||I18N.en[k]||k;
function applyLang(){document.documentElement.lang=lang;document.documentElement.dir=lang==='fa'?'rtl':'ltr';
 document.querySelectorAll('[data-i18n]').forEach(e=>e.textContent=T(e.dataset.i18n));
 $('howto').innerHTML=T('howto');$('howto2').innerHTML=T('howto');$('controlsHint').innerHTML=T('howto');
 $('langSel').value=lang;localStorage.setItem('matchy3d.lang',lang);}

// ---------- renderer / scene ----------
const canvas=$('gl');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x1b1232,0.0075);
const camera=new THREE.PerspectiveCamera(62,1,0.1,900);
const hemi=new THREE.HemisphereLight(0x8a7bff,0x1a1030,0.85);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xff9a6a,1.15);sun.position.set(-120,150,-80);
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-90;sun.shadow.camera.right=90;sun.shadow.camera.top=90;sun.shadow.camera.bottom=-90;sun.shadow.camera.far=420;
scene.add(sun);scene.add(sun.target);
const amb=new THREE.AmbientLight(0x40306a,0.7);scene.add(amb);

// sky dome shader (Gemini palette)
const skyUni={top:{value:new THREE.Color(0x130b2e)},mid:{value:new THREE.Color(0x5c2454)},glow:{value:new THREE.Color(0xff7a45)}};
const sky=new THREE.Mesh(new THREE.SphereGeometry(760,24,14),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:skyUni,
 vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec3 vP;uniform vec3 top,mid,glow;void main(){float h=normalize(vP).y;vec3 c=h>0.22?mix(mid,top,smoothstep(.22,.75,h)):mix(glow,mid,smoothstep(-.05,.22,h));gl_FragColor=vec4(c,1.);}'}));
scene.add(sky);
// stars + moon
{const n=900,pos=new Float32Array(n*3);for(let i=0;i<n;i++){const a=rand(Math.PI*2),e=rand(.12,1.4),r=700;
 pos[i*3]=Math.cos(a)*Math.cos(e)*r;pos[i*3+1]=Math.sin(e)*r;pos[i*3+2]=Math.sin(a)*Math.cos(e)*r;}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
 scene.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xcfe8ff,size:1.7,sizeAttenuation:false,fog:false,transparent:true,opacity:.85})));}
function glowTex(inner='rgba(255,255,255,1)',outer='rgba(255,255,255,0)'){const c=document.createElement('canvas');c.width=c.height=128;
 const x=c.getContext('2d'),g=x.createRadialGradient(64,64,2,64,64,64);g.addColorStop(0,inner);g.addColorStop(1,outer);
 x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);}
const moon=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex('rgba(240,246,255,1)','rgba(160,190,255,0)'),fog:false,transparent:true}));
moon.scale.set(90,90,1);moon.position.set(-380,330,-560);scene.add(moon);

// ---------- canvas textures ----------
function facadeTexture(base,winCols){const c=document.createElement('canvas');c.width=128;c.height=256;const x=c.getContext('2d');
 x.fillStyle=base;x.fillRect(0,0,128,256);
 for(let r=0;r<16;r++)for(let col=0;col<6;col++){const lit=srand();
  x.fillStyle=lit>.45?pick(winCols):'rgba(10,12,28,.9)';
  x.globalAlpha=lit>.45?.55+srand()*.45:1;x.fillRect(8+col*20,8+r*15,13,9);}
 x.globalAlpha=1;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
function roadTexture(){const c=document.createElement('canvas');c.width=128;c.height=128;const x=c.getContext('2d');
 x.fillStyle='#17171f';x.fillRect(0,0,128,128);
 for(let i=0;i<500;i++){x.fillStyle=`rgba(255,255,255,${rand(.02,.07)})`;x.fillRect(rand(128),rand(128),2,2);}
 x.fillStyle='#f7e9a0';x.fillRect(60,4,7,44);x.fillRect(60,80,7,44);
 x.fillStyle='rgba(247,244,234,.85)';x.fillRect(3,0,4,128);x.fillRect(121,0,4,128);
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
function signTexture(text,color,bg='#0b0620'){const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');
 x.fillStyle=bg;x.fillRect(0,0,512,128);x.strokeStyle=color;x.lineWidth=5;x.strokeRect(8,8,496,112);
 x.font='900 58px system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';
 x.shadowColor=color;x.shadowBlur=26;x.fillStyle='#fff';x.fillText(text,256,68);x.fillStyle=color;x.fillText(text,256,68);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
function matchyTexture(){const c=document.createElement('canvas');c.width=256;c.height=384;const x=c.getContext('2d');
 x.lineCap='round';x.lineJoin='round';
 // legs + shoes
 x.strokeStyle='#0b0a0f';x.lineWidth=11;
 x.beginPath();x.moveTo(118,300);x.quadraticCurveTo(104,332,96,352);x.stroke();
 x.beginPath();x.moveTo(140,300);x.quadraticCurveTo(156,330,166,350);x.stroke();
 x.fillStyle='#7a4a21';x.strokeStyle='#0b0a0f';x.lineWidth=5;
 x.beginPath();x.ellipse(92,360,26,12,0,0,7);x.fill();x.stroke();
 x.beginPath();x.ellipse(172,358,26,12,0,0,7);x.fill();x.stroke();
 // long wooden body
 x.fillStyle='#e8c48a';x.strokeStyle='#0b0a0f';x.lineWidth=6;
 x.beginPath();x.roundRect(112,168,34,140,10);x.fill();x.stroke();
 x.strokeStyle='rgba(150,100,50,.55)';x.lineWidth=3;
 x.beginPath();x.moveTo(124,182);x.lineTo(122,296);x.moveTo(136,180);x.lineTo(138,298);x.stroke();
 // arms + gloves
 x.strokeStyle='#0b0a0f';x.lineWidth=10;
 x.beginPath();x.moveTo(114,196);x.quadraticCurveTo(66,214,52,252);x.stroke();
 x.beginPath();x.moveTo(144,196);x.quadraticCurveTo(194,178,206,140);x.stroke();
 x.fillStyle='#f7f4ea';x.strokeStyle='#0b0a0f';x.lineWidth=5;
 for(const[hx,hy]of[[48,262],[210,130]]){x.beginPath();x.arc(hx,hy,21,0,7);x.fill();x.stroke();
  x.beginPath();x.arc(hx-12,hy-14,9,0,7);x.arc(hx+3,hy-19,9,0,7);x.arc(hx+15,hy-11,8,0,7);x.fill();x.stroke();}
 // head (round, not oversized)
 x.fillStyle='#e62e2d';x.strokeStyle='#0b0a0f';x.lineWidth=6;
 x.beginPath();x.arc(129,116,54,0,7);x.fill();x.stroke();
 x.fillStyle='rgba(255,122,89,.85)';x.beginPath();x.arc(108,92,17,0,7);x.fill();
 // eyes pie-cut
 x.fillStyle='#fff';x.beginPath();x.ellipse(112,112,14,19,0,0,7);x.ellipse(146,112,14,19,0,0,7);x.fill();
 x.strokeStyle='#0b0a0f';x.lineWidth=4;x.beginPath();x.ellipse(112,112,14,19,0,0,7);x.stroke();
 x.beginPath();x.ellipse(146,112,14,19,0,0,7);x.stroke();
 x.fillStyle='#0b0a0f';x.beginPath();x.arc(116,116,6,0,7);x.arc(150,116,6,0,7);x.fill();
 x.beginPath();x.moveTo(112,93);x.lineTo(122,104);x.lineTo(103,104);x.closePath();x.fill();
 // smile
 x.strokeStyle='#0b0a0f';x.lineWidth=5;x.beginPath();x.arc(129,132,19,.15*Math.PI,.85*Math.PI);x.stroke();
 // tilted bowler
 x.save();x.translate(150,62);x.rotate(-.32);x.fillStyle='#14141c';x.strokeStyle='#0b0a0f';
 x.beginPath();x.ellipse(0,8,52,13,0,0,7);x.fill();x.stroke();
 x.beginPath();x.roundRect(-32,-34,64,44,20);x.fill();x.stroke();
 x.fillStyle='#ff2a85';x.fillRect(-32,-4,64,9);x.restore();
 // flame
 const g=x.createRadialGradient(96,44,2,96,44,34);g.addColorStop(0,'#fff3b0');g.addColorStop(.45,'#ffb02e');g.addColorStop(1,'rgba(255,90,30,0)');
 x.fillStyle=g;x.beginPath();x.moveTo(96,4);x.quadraticCurveTo(122,40,108,66);x.quadraticCurveTo(96,78,84,66);x.quadraticCurveTo(72,38,96,4);x.fill();
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}

// ---------- city ----------
const colliders=[]; // {x,z,hw,hd,h}
const grid=new Map();const CELL=24;
function addCollider(x,z,hw,hd,h=30){const c={x,z,hw,hd,h};colliders.push(c);
 const k=Math.floor(x/CELL)+','+Math.floor(z/CELL);
 if(!grid.has(k))grid.set(k,[]);grid.get(k).push(c);return c;}
function collideCircle(p,r){ // push circle out of AABBs, returns hit strength
 let hit=0;const cx=Math.floor(p.x/CELL),cz=Math.floor(p.z/CELL);
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const arr=grid.get((cx+i)+','+(cz+j));if(!arr)continue;
  for(const c of arr){if(p.y!==undefined&&p.y>c.h)continue;
   const dx=p.x-clamp(p.x,c.x-c.hw,c.x+c.hw),dz=p.z-clamp(p.z,c.z-c.hd,c.z+c.hd);
   const d2=dx*dx+dz*dz;
   if(d2<r*r){if(d2>1e-6){const d=Math.sqrt(d2);p.x+=(dx/d)*(r-d);p.z+=(dz/d)*(r-d);hit=Math.max(hit,r-d);}
    else{const l=p.x-(c.x-c.hw),rt=(c.x+c.hw)-p.x,tp=p.z-(c.z-c.hd),bt=(c.z+c.hd)-p.z,m=Math.min(l,rt,tp,bt);
     if(m===l)p.x=c.x-c.hw-r;else if(m===rt)p.x=c.x+c.hw+r;else if(m===tp)p.z=c.z-c.hd-r;else p.z=c.z+c.hd+r;hit=Math.max(hit,r);}}}}
 p.x=clamp(p.x,-WORLD,WORLD);p.z=clamp(p.z,-WORLD,WORLD);return hit;}

const ground=new THREE.Mesh(new THREE.PlaneGeometry(WORLD*2+220,WORLD*2+220),
 new THREE.MeshStandardMaterial({color:0x14121f,roughness:.55,metalness:.25}));
ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
// snow corner + persian plaza ground patches
function patch(x,z,w,d,color,y=.02){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),
 new THREE.MeshStandardMaterial({color,roughness:.9}));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;scene.add(m);return m;}
patch(-150,-150,86,86,0xdfe9f5);patch(0,152,120,64,0x3a1e3f);patch(152,0,70,150,0x1d2b1a);
// roads
const roadTex=roadTexture();
const roadMat=new THREE.MeshStandardMaterial({map:roadTex,roughness:.32,metalness:.45});
for(let i=-4;i<=4;i++){const p=i*ROAD;
 for(const horiz of[true,false]){const len=WORLD*2+30;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(horiz?len:13,horiz?13:len),roadMat.clone());
  m.material.map=roadTex.clone();m.material.map.needsUpdate=true;
  m.material.map.repeat.set(horiz?len/13:1,horiz?1:len/13);
  if(!horiz)m.material.map.rotation=Math.PI/2;
  m.rotation.x=-Math.PI/2;m.position.set(horiz?0:p,.03,horiz?p:0);m.receiveShadow=true;scene.add(m);}}
// crosswalks + neon streak reflections (fake wet road)
{const cw=new THREE.InstancedMesh(new THREE.PlaneGeometry(11,1.1),
  new THREE.MeshBasicMaterial({color:0xf7f4ea,transparent:true,opacity:.5}),160);
 const d=new THREE.Object3D();let idx=0;
 for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)for(let s=0;s<2&&idx<160;s++){
  d.position.set(i*ROAD+(s?8.4:-8.4),.045,j*ROAD);d.rotation.set(-Math.PI/2,0,Math.PI/2);d.updateMatrix();
  cw.setMatrixAt(idx++,d.matrix);}
 cw.count=idx;scene.add(cw);
 const streak=new THREE.InstancedMesh(new THREE.PlaneGeometry(.7,7),
  new THREE.MeshBasicMaterial({transparent:true,opacity:.28,blending:THREE.AdditiveBlending,depthWrite:false}),240);
 const cols=[0x00f0ff,0xff2a85,0xffb02e,0xc8ff2e];
 for(let i=0;i<240;i++){const onX=srand()>.5,line=randi(-4,4)*ROAD;
  d.position.set(onX?sr(-WORLD,WORLD):line+sr(-4,4),.05,onX?line+sr(-4,4):sr(-WORLD,WORLD));
  d.rotation.set(-Math.PI/2,0,onX?Math.PI/2:0);d.scale.set(1,sr(.6,1.8),1);d.updateMatrix();
  streak.setMatrixAt(i,d.matrix);streak.setColorAt(i,new THREE.Color(pick(cols)));}
 d.scale.set(1,1,1);scene.add(streak);}

// buildings (instanced, 3 facade variants)
const signSpots=[];
{const variants=[
  facadeTexture('#1a1b2e',['#ffd98a','#9be8ff','#ffb3d9']),
  facadeTexture('#221631',['#00f0ff','#ffd98a','#ff8ac2']),
  facadeTexture('#141c2e',['#c8ff9b','#ffe9a8','#8ac2ff'])];
 const perVariant=[[],[],[]];
 for(let bx=-4;bx<4;bx++)for(let bz=-4;bz<4;bz++){
  const cx=bx*ROAD+ROAD/2,cz=bz*ROAD+ROAD/2;
  if(Math.abs(cx)<30&&Math.abs(cz+150)<40)continue; // azadi plaza north
  const n=randi(2,4);
  for(let k=0;k<n;k++){const w=sr(11,17),dep=sr(11,17);
   const x=cx+sr(-11,11),z=cz+sr(-11,11);
   const distC=Math.hypot(x,z),h=clamp(sr(16,58)*(1.25-distC/420),10,72);
   perVariant[randi(0,2)].push({x,z,w,dep,h});
   addCollider(x,z,w/2,dep/2,h);
   if(srand()>.72)signSpots.push({x,z,w,dep,h});}}
 const box=new THREE.BoxGeometry(1,1,1);box.translate(0,.5,0);
 const d=new THREE.Object3D(),col=new THREE.Color();
 variants.forEach((tex,vi)=>{const list=perVariant[vi];
  const mat=new THREE.MeshStandardMaterial({map:tex,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:.55,roughness:.85});
  const im=new THREE.InstancedMesh(box,mat,list.length);
  list.forEach((b,i)=>{d.position.set(b.x,0,b.z);d.scale.set(b.w,b.h,b.dep);d.rotation.set(0,0,0);d.updateMatrix();
   im.setMatrixAt(i,d.matrix);im.setColorAt(i,col.setHSL(sr(.55,.95),sr(.1,.35),sr(.75,1)));});
  im.castShadow=true;im.receiveShadow=true;scene.add(im);});
 // rooftops trim glow
 const trim=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.35,1),
  new THREE.MeshBasicMaterial({color:0x00f0ff}),perVariant.flat().length);
 perVariant.flat().forEach((b,i)=>{d.position.set(b.x,b.h+.1,b.z);d.scale.set(b.w+.3,1,b.dep+.3);d.updateMatrix();trim.setMatrixAt(i,d.matrix);
  trim.setColorAt(i,col.set(pick([0x00f0ff,0xff2a85,0xffb02e,0xc8ff2e])));});
 scene.add(trim);}
// neon signs
{const signs=[['MATCHY','#ff2a85'],['NEON CITY','#00f0ff'],['CLS 63','#c8ff2e'],['HOTEL SPARK','#ffb02e'],
  ['برج آزادی','#2ee6c8'],['RAMEN 🔥','#ff5a3e'],['MATCHBOX','#ffd23e'],['CYBER','#b78aff'],
  ['قالی ایرانی','#ff8ac2'],['DRAGON BAR','#7dff8a'],['VOXEL','#8ac2ff'],['FROST','#cfe8ff']];
 signSpots.slice(0,44).forEach((s,i)=>{const[t,c]=signs[i%signs.length];
  const m=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(13,s.w),3.1),
   new THREE.MeshBasicMaterial({map:signTexture(t,c),transparent:false}));
  const side=randi(0,3),y=sr(7,Math.max(9,s.h-3));
  if(side===0){m.position.set(s.x,y,s.z+s.dep/2+.15);}
  else if(side===1){m.position.set(s.x,y,s.z-s.dep/2-.15);m.rotation.y=Math.PI;}
  else if(side===2){m.position.set(s.x+s.w/2+.15,y,s.z);m.rotation.y=Math.PI/2;}
  else{m.position.set(s.x-s.w/2-.15,y,s.z);m.rotation.y=-Math.PI/2;}
  scene.add(m);});}
// streetlights (instanced)
{const spots=[];for(let i=-4;i<=4;i++)for(let p=-WORLD+12;p<WORLD;p+=34){spots.push([i*ROAD+7.6,p]);spots.push([p,i*ROAD-7.6]);}
 const pole=new THREE.InstancedMesh(new THREE.CylinderGeometry(.09,.12,6.4,6),
  new THREE.MeshStandardMaterial({color:0x2a2a38,roughness:.6,metalness:.6}),spots.length);
 const bulb=new THREE.InstancedMesh(new THREE.SphereGeometry(.34,10,8),
  new THREE.MeshBasicMaterial({color:0xffd9a0}),spots.length);
 const d=new THREE.Object3D();
 spots.forEach(([x,z],i)=>{d.position.set(x,3.2,z);d.rotation.set(0,0,0);d.scale.set(1,1,1);d.updateMatrix();pole.setMatrixAt(i,d.matrix);
  d.position.y=6.5;d.updateMatrix();bulb.setMatrixAt(i,d.matrix);});
 scene.add(pole,bulb);
 // a few real point lights near spawn/plaza
 for(const[x,z,c]of[[0,20,0xff2a85],[24,-20,0x00f0ff],[0,-140,0x2ee6c8],[-24,60,0xffb02e]]){
  const pl=new THREE.PointLight(c,900,85,1.9);pl.position.set(x,14,z);scene.add(pl);}}
// Azadi Tower landmark (stylized arch)
{const g=new THREE.Group();const mat=new THREE.MeshStandardMaterial({color:0xe8e2d4,roughness:.7});
 const teal=new THREE.MeshStandardMaterial({color:0x1fbfa8,emissive:0x0a5a4e,emissiveIntensity:.7,roughness:.4});
 for(const s of[-1,1]){const leg=new THREE.Mesh(new THREE.BoxGeometry(4.5,44,7),mat);
  leg.position.set(s*8,22,0);leg.rotation.z=-s*.16;leg.castShadow=true;g.add(leg);}
 const arch=new THREE.Mesh(new THREE.TorusGeometry(10.5,2.6,10,24,Math.PI),mat);
 arch.position.y=42;arch.castShadow=true;g.add(arch);
 const crown=new THREE.Mesh(new THREE.BoxGeometry(7,10,7),teal);crown.position.y=50;g.add(crown);
 const spire=new THREE.Mesh(new THREE.ConeGeometry(2.4,9,8),teal);spire.position.y=59;g.add(spire);
 const band=new THREE.Mesh(new THREE.BoxGeometry(24,1.6,8),teal);band.position.y=34;g.add(band);
 g.position.set(0,0,-152);scene.add(g);addCollider(-8,-152,3.4,4,44);addCollider(8,-152,3.4,4,44);
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(26,6.5),
  new THREE.MeshBasicMaterial({map:signTexture('برج آزادی','#2ee6c8')}));
 sign.position.set(0,10,-143);scene.add(sign);}
// Persian arches + lanterns (south), voxel district (east), snow pines (NW)
{const archMat=new THREE.MeshStandardMaterial({color:0x8a3b5e,roughness:.8});
 const tileMat=new THREE.MeshStandardMaterial({color:0x1fbfa8,emissive:0x0a4a42,emissiveIntensity:.6,roughness:.5});
 for(let i=0;i<6;i++){const x=-66+i*26.4,z=150;
  for(const s of[-1,1]){const p=new THREE.Mesh(new THREE.BoxGeometry(1.6,11,1.6),archMat);
   p.position.set(x+s*5,5.5,z);p.castShadow=true;scene.add(p);addCollider(x+s*5,z,1,1,11);}
  const top=new THREE.Mesh(new THREE.TorusGeometry(5,1,8,18,Math.PI),tileMat);top.position.set(x,11,z);scene.add(top);
  const lamp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex('rgba(255,200,110,1)','rgba(255,140,40,0)'),transparent:true,depthWrite:false}));
  lamp.scale.set(7,7,1);lamp.position.set(x,8.6,z);scene.add(lamp);}
 const voxCols=[0x5da83a,0x8a5a2e,0x9a9a9a,0x3e7ac2,0xd8c84a];
 const vox=new THREE.InstancedMesh(new THREE.BoxGeometry(4,4,4),
  new THREE.MeshStandardMaterial({roughness:.9}),130);const d=new THREE.Object3D(),col=new THREE.Color();
 for(let i=0;i<130;i++){const x=sr(128,182),z=sr(-70,70),y=2+Math.floor(sr(0,4))*4;
  d.position.set(x,y,z);d.rotation.set(0,0,0);d.scale.set(1,1,1);d.updateMatrix();
  vox.setMatrixAt(i,d.matrix);vox.setColorAt(i,col.set(pick(voxCols)));}
 vox.castShadow=true;scene.add(vox);
 const pine=new THREE.InstancedMesh(new THREE.ConeGeometry(2.4,8,7),
  new THREE.MeshStandardMaterial({color:0x1d4a34,roughness:.95}),70);
 const trunk=new THREE.InstancedMesh(new THREE.CylinderGeometry(.35,.45,2.4,6),
  new THREE.MeshStandardMaterial({color:0x5a3a20}),70);
 for(let i=0;i<70;i++){const x=sr(-188,-112),z=sr(-188,-112);
  d.position.set(x,5.4,z);d.updateMatrix();pine.setMatrixAt(i,d.matrix);
  d.position.y=1.2;d.updateMatrix();trunk.setMatrixAt(i,d.matrix);addCollider(x,z,.7,.7,9);}
 pine.castShadow=true;scene.add(pine,trunk);}
// giant robot hand statue (easter egg, NE)
{const g=new THREE.Group();const metal=new THREE.MeshStandardMaterial({color:0x9aa4b8,roughness:.35,metalness:.85});
 const palm=new THREE.Mesh(new THREE.BoxGeometry(11,13,4),metal);palm.position.y=15;palm.castShadow=true;g.add(palm);
 const eye=new THREE.Mesh(new THREE.SphereGeometry(2.1,14,12),
  new THREE.MeshBasicMaterial({color:0xff2a3e}));eye.position.set(0,16,2.4);g.add(eye);
 for(let f=0;f<4;f++){let px=-4.2+f*2.8,py=21.5;
  for(let sgm=0;sgm<3;sgm++){const seg=new THREE.Mesh(new THREE.CylinderGeometry(1.05-sgm*.18,1.15-sgm*.18,4.6,9),metal);
   seg.position.set(px,py+2.2,0);seg.rotation.z=(f-1.5)*.09+sgm*.16;seg.castShadow=true;g.add(seg);py+=4.3;px+=(f-1.5)*.5;}}
 const thumb=new THREE.Mesh(new THREE.CylinderGeometry(1.2,1.35,7,9),metal);
 thumb.position.set(-7.4,15,0);thumb.rotation.z=.8;g.add(thumb);
 const base=new THREE.Mesh(new THREE.CylinderGeometry(9,11,4,18),
  new THREE.MeshStandardMaterial({color:0x2a2438,roughness:.8}));base.position.y=2;g.add(base);
 g.position.set(150,0,-150);g.rotation.y=-.6;scene.add(g);addCollider(150,-150,8,8,30);}
// ramps
const ramps=[];
function addRamp(x,z,rot){const geo=new THREE.BufferGeometry();
 const v=new Float32Array([-4,0,-7, 4,0,-7, 4,0,7, -4,0,7, -4,3.4,7, 4,3.4,7]);
 geo.setAttribute('position',new THREE.BufferAttribute(v,3));
 geo.setIndex([0,1,2,0,2,3, 3,2,5,3,5,4, 0,3,4, 1,5,2, 0,4,5,0,5,1]);geo.computeVertexNormals();
 const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xff7a45,roughness:.6,side:THREE.DoubleSide}));
 m.position.set(x,0,z);m.rotation.y=rot;m.castShadow=true;scene.add(m);
 const stripe=new THREE.Mesh(new THREE.PlaneGeometry(7.6,1.4),new THREE.MeshBasicMaterial({color:0xffd23e}));
 stripe.position.set(x,3.45,z);stripe.rotation.set(-Math.PI/2,0,rot);scene.add(stripe);
 ramps.push({x,z,rot});}
addRamp(ROAD,66,0);addRamp(-ROAD,-66,Math.PI);addRamp(88,0,-Math.PI/2);addRamp(-88,ROAD,Math.PI/2);addRamp(0,108,0);
function rampHeight(x,z){let h=0;for(const r of ramps){const dx=x-r.x,dz=z-r.z;
 const c=Math.cos(-r.rot),s=Math.sin(-r.rot),lx=dx*c-dz*s,lz=dx*s+dz*c;
 if(Math.abs(lx)<4&&lz>-7&&lz<7)h=Math.max(h,(lz+7)/14*3.4);}return h;}
// drones / hover cars
const flyers=[];
for(let i=0;i<14;i++){const g=new THREE.Group();
 const body=new THREE.Mesh(new THREE.BoxGeometry(3.4,.7,1.5),
  new THREE.MeshStandardMaterial({color:0x22222e,roughness:.3,metalness:.7}));
 const strip=new THREE.Mesh(new THREE.BoxGeometry(3.5,.22,1.56),
  new THREE.MeshBasicMaterial({color:pick([0x00f0ff,0xff2a85,0xc8ff2e])}));
 const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex('rgba(140,220,255,.9)','rgba(0,120,255,0)'),transparent:true,depthWrite:false}));
 glow.scale.set(7,3,1);g.add(body,strip,glow);
 g.position.set(sr(-180,180),sr(26,52),sr(-180,180));scene.add(g);
 flyers.push({g,vx:sr(9,20)*(srand()>.5?1:-1),ph:sr(0,9)});}
// rain
const RAIN_N=1600,rainPos=new Float32Array(RAIN_N*3);
for(let i=0;i<RAIN_N;i++){rainPos[i*3]=rand(-70,70);rainPos[i*3+1]=rand(0,55);rainPos[i*3+2]=rand(-70,70);}
const rainGeo=new THREE.BufferGeometry();rainGeo.setAttribute('position',new THREE.BufferAttribute(rainPos,3));
const rain=new THREE.Points(rainGeo,new THREE.PointsMaterial({color:0x9fd4ff,size:.32,transparent:true,opacity:.65}));
scene.add(rain);

// ---------- V4 save / progression ----------
const V4SAVE_KEY='matchy3d.v4';
let v4={cash:0,sparks:0,paint:0x0a0a10,underglow:0xff2a85,engine:0,handling:0,story:0,chaos:0,poster:0,districts:[]};
try{Object.assign(v4,JSON.parse(localStorage.getItem(V4SAVE_KEY)||'{}'));}catch(e){}
let saveT=0;
function saveV4(){v4.cash=player.cash;v4.sparks=player.sparks;
 try{localStorage.setItem(V4SAVE_KEY,JSON.stringify(v4));}catch(e){}}
const heatMult=()=>1+player.wanted*.5;
function payCash(base){const amt=Math.round(base*heatMult());player.cash+=amt;saveV4();return amt;}

// ---------- Matchy billboard ----------
const player={pos:new THREE.Vector3(0,0,26),vy:0,heading:0,grounded:true,inCar:false,
 fuse:100,sparks:0,cash:0,wanted:0,heat:0,bust:0,airTime:0,driftChain:0,driftScore:0};
const matchy=new THREE.Group();
const sprite=new THREE.Mesh(new THREE.PlaneGeometry(1.55,2.32),
 new THREE.MeshBasicMaterial({map:matchyTexture(),transparent:true,alphaTest:.08,side:THREE.DoubleSide}));
sprite.position.y=1.18;matchy.add(sprite);
const shadowBlob=new THREE.Mesh(new THREE.CircleGeometry(.62,20),
 new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.42,depthWrite:false}));
shadowBlob.rotation.x=-Math.PI/2;shadowBlob.position.y=.04;matchy.add(shadowBlob);
const flameGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex('rgba(255,190,80,1)','rgba(255,90,30,0)'),transparent:true,depthWrite:false}));
flameGlow.scale.set(1.5,1.5,1);flameGlow.position.set(-.28,2.42,.1);matchy.add(flameGlow);
matchy.position.copy(player.pos);scene.add(matchy);

// ---------- cars ----------
function buildCar(color,{police=false,cls=false}={}){const g=new THREE.Group();
 const paint=new THREE.MeshStandardMaterial({color,roughness:cls?.16:.35,metalness:.75});
 const body=new THREE.Mesh(new THREE.BoxGeometry(2.05,.62,4.9),paint);
 body.position.y=.55;body.castShadow=true;g.add(body);
 const nose=new THREE.Mesh(new THREE.BoxGeometry(1.95,.42,1.15),paint);
 nose.position.set(0,.46,-2.75);nose.rotation.x=.1;g.add(nose);
 const tail=new THREE.Mesh(new THREE.BoxGeometry(2.0,.5,.7),paint);
 tail.position.set(0,.72,2.55);g.add(tail);
 const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.78,.58,2.35),
  new THREE.MeshStandardMaterial({color:0x0d1420,roughness:.08,metalness:.6}));
 cabin.position.set(0,1.08,.25);cabin.castShadow=true;g.add(cabin);
 if(police){const stripe=new THREE.Mesh(new THREE.BoxGeometry(2.1,.3,4.95),
   new THREE.MeshBasicMaterial({color:0xf7f4ea}));stripe.position.y=.62;g.add(stripe);
  const bar=new THREE.Mesh(new THREE.BoxGeometry(1.5,.22,.5),
   new THREE.MeshBasicMaterial({color:0xff2a3e}));bar.position.set(0,1.5,.25);bar.name='lightbar';g.add(bar);}
 const wheels=[],steerPivots=[];
 const wheelGeo=new THREE.CylinderGeometry(.42,.42,.34,16);wheelGeo.rotateZ(Math.PI/2);
 const hubGeo=new THREE.CylinderGeometry(.2,.2,.37,10);hubGeo.rotateZ(Math.PI/2);
 for(const[wx,wz,front]of[[-.95,-1.75,1],[.95,-1.75,1],[-.95,1.75,0],[.95,1.75,0]]){
  const pivot=new THREE.Group();pivot.position.set(wx,.42,wz);
  const w=new THREE.Mesh(wheelGeo,new THREE.MeshStandardMaterial({color:0x0c0c10,roughness:.9}));
  const hub=new THREE.Mesh(hubGeo,new THREE.MeshStandardMaterial({color:0xc9d2e0,metalness:.9,roughness:.25}));
  w.castShadow=true;pivot.add(w,hub);g.add(pivot);wheels.push(w,hub);
  if(front)steerPivots.push(pivot);}
 const headMat=new THREE.MeshBasicMaterial({color:0xfff2c0});
 for(const s of[-1,1]){const h=new THREE.Mesh(new THREE.BoxGeometry(.5,.16,.08),headMat);
  h.position.set(s*.62,.62,-3.28);g.add(h);}
 const tailLight=new THREE.Mesh(new THREE.BoxGeometry(1.8,.14,.08),
  new THREE.MeshBasicMaterial({color:0xff2233}));tailLight.position.set(0,.78,2.92);g.add(tailLight);
 let glowMesh=null;
 if(cls){const glow=new THREE.Mesh(new THREE.PlaneGeometry(3.1,6.2),
   new THREE.MeshBasicMaterial({color:0xff2a85,transparent:true,opacity:.34,blending:THREE.AdditiveBlending,depthWrite:false}));
  glow.rotation.x=-Math.PI/2;glow.position.y=.06;g.add(glow);glowMesh=glow;
  const spot=new THREE.SpotLight(0xffe9b0,260,62,.48,.55,1.4);
  spot.position.set(0,1,-2.6);spot.target.position.set(0,0,-26);g.add(spot,spot.target);
  const cone=new THREE.Mesh(new THREE.ConeGeometry(3.4,17,18,1,true),
   new THREE.MeshBasicMaterial({color:0xffe9b0,transparent:true,opacity:.07,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
  cone.rotation.x=-Math.PI/2-.06;cone.position.set(0,.75,-11);g.add(cone);}
 scene.add(g);
 return{g,wheels,steerPivots,pos:g.position,heading:0,speed:0,vy:0,air:0,paint,glowMesh,latVel:0};}
const cls=buildCar(0x0a0a10,{cls:true});cls.pos.set(4.5,0,18);cls.heading=0;cls.g.rotation.y=cls.heading;
player.cash=v4.cash||0;player.sparks=v4.sparks||0;
cls.paint.color.setHex(v4.paint);if(cls.glowMesh)cls.glowMesh.material.color.setHex(v4.underglow);
const traffic=[];
{const cols=[0xc23b3b,0x3b6ac2,0xd8d8e0,0x3bc27a,0xe0a83b,0x8a4ac2,0x2ec8c0];
 for(let i=0;i<13;i++){const car=buildCar(pick(cols));
  const lane=randi(-4,4)*ROAD,vertical=srand()>.5,dir=srand()>.5?1:-1;
  car.vertical=vertical;car.dir=dir;car.lane=lane;car.speed=sr(8,14);
  if(vertical){car.pos.set(lane+dir*3.1,0,sr(-180,180));car.heading=dir>0?Math.PI:0;}
  else{car.pos.set(sr(-180,180),0,lane-dir*3.1);car.heading=dir>0?-Math.PI/2:Math.PI/2;}
  car.g.rotation.y=car.heading;traffic.push(car);}}
const police=[];
function spawnPolice(){const car=buildCar(0x14141e,{police:true});
 const a=rand(Math.PI*2),base=player.inCar?cls.pos:player.pos;
 car.pos.set(clamp(base.x+Math.cos(a)*70,-WORLD,WORLD),0,clamp(base.z+Math.sin(a)*70,-WORLD,WORLD));
 car.heading=rand(Math.PI*2);car.speed=0;police.push(car);return car;}
// sparks
const sparks=[];
{const geo=new THREE.OctahedronGeometry(.55);
 const mat=new THREE.MeshBasicMaterial({color:0xffd23e});
 for(let i=0;i<90;i++){const m=new THREE.Mesh(geo,mat);
  const onRoad=srand()>.35;
  let x,z,y=1.3;
  if(onRoad){const lane=randi(-4,4)*ROAD;
   if(srand()>.5){x=lane+sr(-4,4);z=sr(-185,185);}else{x=sr(-185,185);z=lane+sr(-4,4);}}
  else{x=sr(-185,185);z=sr(-185,185);if(srand()>.6)y=sr(4,13);}
  m.position.set(x,y,z);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex('rgba(255,215,90,1)','rgba(255,150,30,0)'),transparent:true,depthWrite:false}));
  glow.scale.set(3.2,3.2,1);m.add(glow);scene.add(m);
  sparks.push({m,taken:false,ph:rand(9)});}}
// mission beacon
const beacon=new THREE.Group();
const beaconBeam=new THREE.Mesh(new THREE.CylinderGeometry(2.6,2.6,42,18,1,true),
 new THREE.MeshBasicMaterial({color:0x00f0ff,transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
beaconBeam.position.y=21;beacon.add(beaconBeam);
const beaconRing=new THREE.Mesh(new THREE.TorusGeometry(3.4,.22,8,36),
 new THREE.MeshBasicMaterial({color:0x00f0ff}));
beaconRing.rotation.x=Math.PI/2;beaconRing.position.y=.3;beacon.add(beaconRing);
scene.add(beacon);
// particles pool
const P_N=420,pPos=new Float32Array(P_N*3),pVel=new Float32Array(P_N*3),pLife=new Float32Array(P_N);
const pGeo=new THREE.BufferGeometry();pGeo.setAttribute('position',new THREE.BufferAttribute(pPos,3));
const points=new THREE.Points(pGeo,new THREE.PointsMaterial({color:0xffc46a,size:.42,transparent:true,opacity:.95,depthWrite:false}));
points.frustumCulled=false;scene.add(points);let pCursor=0;
function burst(x,y,z,n=14,spread=5,up=6){for(let i=0;i<n;i++){const j=pCursor;pCursor=(pCursor+1)%P_N;
 pPos[j*3]=x;pPos[j*3+1]=y;pPos[j*3+2]=z;
 pVel[j*3]=rand(-spread,spread);pVel[j*3+1]=rand(0,up);pVel[j*3+2]=rand(-spread,spread);pLife[j]=rand(.4,1);}}
// fireballs pool
const fireballs=[];
for(let i=0;i<10;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(.34,12,10),
 new THREE.MeshBasicMaterial({color:0xff8a2e}));
 const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex('rgba(255,170,70,1)','rgba(255,80,20,0)'),transparent:true,depthWrite:false}));
 glow.scale.set(2.6,2.6,1);m.add(glow);m.visible=false;scene.add(m);
 fireballs.push({m,vel:new THREE.Vector3(),life:0});}


// ---------- V4 districts ----------
const DISTRICTS=[
 {id:'neon',name:'🌆 NEON CENTRAL',fa:'🌆 مرکز نئون',color:0xff2a85,x:0,z:0},
 {id:'persian',name:'🕌 PERSIAN QUARTER',fa:'🕌 محله ایرانی',color:0x2ee6c8,x:0,z:150},
 {id:'block',name:'🧊 BLOCKVERSE',fa:'🧊 بلاک‌ورس',color:0x8ac2ff,x:150,z:0},
 {id:'frost',name:'❄️ FROST DISTRICT',fa:'❄️ محله یخی',color:0xcfe8ff,x:-150,z:-150},
 {id:'industrial',name:'🏭 INDUSTRIAL / COLLECTOR',fa:'🏭 صنعتی / کالکتور',color:0xffb02e,x:150,z:-150}];
function districtAt(x,z){
 if(x<-95&&z<-95)return DISTRICTS[3];
 if(x>95&&z<-95)return DISTRICTS[4];
 if(z>95)return DISTRICTS[1];
 if(x>95)return DISTRICTS[2];
 return DISTRICTS[0];}
let curDistrict=null;
// district gateway signs + fake-bloom halos + tinted ground rings
for(const d of DISTRICTS){if(d.id==='neon')continue;
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(30,7.5),
  new THREE.MeshBasicMaterial({map:signTexture(d.name.replace(/^\S+ /,''),'#'+d.color.toString(16).padStart(6,'0')),side:THREE.DoubleSide}));
 sign.position.set(d.x,13,d.z);sign.lookAt(0,13,0);scene.add(sign);
 const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex('rgba(255,255,255,.85)','rgba(255,255,255,0)'),
  color:d.color,transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending}));
 halo.scale.set(42,16,1);halo.position.copy(sign.position);scene.add(halo);
 const ring=new THREE.Mesh(new THREE.RingGeometry(16,18.5,40),
  new THREE.MeshBasicMaterial({color:d.color,transparent:true,opacity:.35,side:THREE.DoubleSide,depthWrite:false}));
 ring.rotation.x=-Math.PI/2;ring.position.set(d.x,.06,d.z);scene.add(ring);}
// fake bloom halos on a sample of neon signs / streetlights
for(let i=0;i<46;i++){const lane=randi(-4,4)*ROAD,along=sr(-185,185),vert=srand()>.5;
 const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex('rgba(255,255,255,.9)','rgba(255,255,255,0)'),
  color:pick([0x00f0ff,0xff2a85,0xffb02e,0xc8ff2e]),transparent:true,opacity:.34,depthWrite:false,blending:THREE.AdditiveBlending}));
 halo.scale.set(sr(7,13),sr(4,7),1);
 halo.position.set(vert?lane+7.6:along,sr(5.5,10),vert?along:lane-7.6);scene.add(halo);}
// wet-road puddle mirror quads (Gemini grounded reflections)
{const pud=new THREE.InstancedMesh(new THREE.PlaneGeometry(5,2.2),
  new THREE.MeshBasicMaterial({transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false}),130);
 const d=new THREE.Object3D(),col=new THREE.Color();
 for(let i=0;i<130;i++){const lane=randi(-4,4)*ROAD,vert=srand()>.5;
  d.position.set(vert?lane+sr(-4,4):sr(-185,185),.055,vert?sr(-185,185):lane+sr(-4,4));
  d.rotation.set(-Math.PI/2,0,sr(0,Math.PI));d.scale.set(sr(.7,1.9),sr(.7,1.6),1);d.updateMatrix();
  pud.setMatrixAt(i,d.matrix);pud.setColorAt(i,col.set(pick([0x00f0ff,0xff2a85,0xffb02e,0x8ac2ff])));}
 scene.add(pud);}

// ---------- V4 pedestrians (living city) ----------
const peds=[];
{const skin=[0xf2c79b,0xc98a5a,0x8a5a3b,0xffd9b3],cloth=[0xff2a85,0x00b8d9,0xffd23e,0x7dff8a,0xb78aff,0xff7a45,0xf7f4ea,0x3b6ac2];
 for(let i=0;i<30;i++){const g=new THREE.Group();
  const c=pick(cloth);
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.72,4,10),
   new THREE.MeshStandardMaterial({color:c,roughness:.85}));body.position.y=1.02;body.castShadow=true;g.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.3,12,10),
   new THREE.MeshStandardMaterial({color:pick(skin),roughness:.7}));head.position.y=1.82;g.add(head);
  if(srand()>.55){const hat=new THREE.Mesh(new THREE.CylinderGeometry(.34,.38,.16,12),
    new THREE.MeshStandardMaterial({color:0x14141c}));hat.position.y=2.08;g.add(hat);}
  const armGeo=new THREE.CapsuleGeometry(.1,.5,3,8);
  const armL=new THREE.Mesh(armGeo,new THREE.MeshStandardMaterial({color:c}));
  const armR=armL.clone();armL.position.set(-.46,1.12,0);armR.position.set(.46,1.12,0);g.add(armL,armR);
  const blob=new THREE.Mesh(new THREE.CircleGeometry(.45,14),
   new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.35,depthWrite:false}));
  blob.rotation.x=-Math.PI/2;blob.position.y=.035;g.add(blob);
  const vert=srand()>.5,lane=randi(-4,4)*ROAD,side=srand()>.5?8.4:-8.4,dir=srand()>.5?1:-1;
  const pos=new THREE.Vector3(vert?lane+side:sr(-180,180),0,vert?sr(-180,180):lane+side);
  g.position.copy(pos);scene.add(g);
  peds.push({g,pos,armL,armR,vert,lane,side,dir,speed:sr(1.5,2.7),ph:sr(0,9),flee:0,hop:0,cool:0});}}
function updatePeds(dt){
 const base=player.inCar?cls.pos:player.pos;
 const danger=player.wanted>0||(player.inCar&&Math.abs(cls.speed)>16);
 for(const p of peds){p.cool=Math.max(0,p.cool-dt);
  const dx=p.pos.x-base.x,dz=p.pos.z-base.z,dist=Math.hypot(dx,dz);
  if(dist>150){ // recycle near player, off-screen-ish
   const vert=srand()>.5,lane=randi(-4,4)*ROAD;
   p.vert=vert;p.lane=lane;p.side=srand()>.5?8.4:-8.4;
   if(vert){p.pos.set(lane+p.side,0,clamp(base.z+sr(-130,130),-185,185));}
   else p.pos.set(clamp(base.x+sr(-130,130),-185,185),0,lane+p.side);}
  if(danger&&dist<17)p.flee=1.6; else p.flee=Math.max(0,p.flee-dt);
  const sp=p.speed*(p.flee>0?2.7:1);
  if(p.flee>0&&dist>0.01){p.pos.x+=dx/dist*sp*dt;p.pos.z+=dz/dist*sp*dt;
   p.g.rotation.y=Math.atan2(dx,dz);}
  else if(p.vert){p.pos.z+=p.dir*sp*dt;p.pos.x+=(p.lane+p.side-p.pos.x)*dt*1.5;
   p.g.rotation.y=p.dir>0?0:Math.PI;
   if(Math.abs(p.pos.z)>186){p.dir*=-1;if(srand()>.6){p.lane=randi(-4,4)*ROAD;}}}
  else{p.pos.x+=p.dir*sp*dt;p.pos.z+=(p.lane+p.side-p.pos.z)*dt*1.5;
   p.g.rotation.y=p.dir>0?Math.PI/2:-Math.PI/2;
   if(Math.abs(p.pos.x)>186){p.dir*=-1;if(srand()>.6){p.lane=randi(-4,4)*ROAD;}}}
  // cartoon dodge-hop if car gets too close (no gore, ever)
  if(player.inCar&&dist<2.6&&p.cool<=0){p.cool=2.5;p.hop=1;p.flee=2;
   burst(p.pos.x,1.6,p.pos.z,10,3,5);AudioSys.tone(700,.16,'sine',.08,500);
   if(Math.abs(cls.speed)>20){addWanted(1);copSay();}
   achieve('ped','🙀 Pedestrian Dodge!');}
  if(p.hop>0)p.hop=Math.max(0,p.hop-dt*2.2);
  p.ph+=dt*(p.flee>0?15:9);
  p.pos.x=clamp(p.pos.x,-188,188);p.pos.z=clamp(p.pos.z,-188,188);
  p.g.position.set(p.pos.x,Math.abs(Math.sin(p.ph))*.09+Math.sin(p.hop*Math.PI)*1.5,p.pos.z);
  p.armL.rotation.x=Math.sin(p.ph)*(p.flee>0?1.5:.75);
  p.armR.rotation.x=-Math.sin(p.ph)*(p.flee>0?1.5:.75);}}

// ---------- V4 objective arrow + road ribbon ----------
const objArrow=new THREE.Mesh(new THREE.ConeGeometry(.55,1.7,4),
 new THREE.MeshBasicMaterial({color:0x00f0ff}));
objArrow.rotation.x=Math.PI/2;scene.add(objArrow);
const ribbon=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5,2.6),
 new THREE.MeshBasicMaterial({color:0x00f0ff,transparent:true,opacity:.5,blending:THREE.AdditiveBlending,depthWrite:false}),22);
ribbon.frustumCulled=false;scene.add(ribbon);
const _rd=new THREE.Object3D();
function updateObjectiveGuide(target){
 const base=player.inCar?cls.pos:player.pos;
 if(!target){objArrow.visible=false;ribbon.visible=false;$('objectiveBox').classList.add('hidden');return;}
 objArrow.visible=true;ribbon.visible=true;
 const dx=target.x-base.x,dz=target.z-base.z,dist=Math.hypot(dx,dz);
 const ang=Math.atan2(dx,dz);
 objArrow.position.set(base.x,4.4+Math.sin(time*4)*.3,base.z);
 objArrow.rotation.set(Math.PI/2,0,0);objArrow.rotateY(ang);objArrow.rotateX(0);
 // cone points +Z after X-rotation; orient group-style via lookAt:
 objArrow.rotation.set(0,ang,0);objArrow.rotateX(Math.PI/2);
 const n=Math.min(22,Math.max(2,Math.floor(dist/7)));
 for(let i=0;i<22;i++){if(i<n){const t=(i+1)/(n+1);
   _rd.position.set(base.x+dx*t,.09,base.z+dz*t);
   _rd.rotation.set(-Math.PI/2,0,-ang);const sc=1+Math.sin(time*6-i*.7)*.18;
   _rd.scale.set(sc,sc,1);}
  else{_rd.position.set(0,-20,0);_rd.scale.set(.001,.001,1);}
  _rd.updateMatrix();ribbon.setMatrixAt(i,_rd.matrix);}
 ribbon.instanceMatrix.needsUpdate=true;
 const box=$('objectiveBox');box.classList.remove('hidden');
 box.textContent=`${target.label||'🎯'} · ${Math.round(dist)}m`+(player.wanted?` · HEAT ×${heatMult().toFixed(1)}`:'');}

// ---------- V4 chaos events ----------
let chaos=null,chaosTimer=55;
const CHAOS=[
 {id:'gravity',label:'🌀 GRAVITY GLITCH!',fa:'🌀 جاذبه خراب شد!'},
 {id:'blackout',label:'🌑 NEON BLACKOUT!',fa:'🌑 خاموشی نئونی!'},
 {id:'matchrain',label:'🔥 MATCH RAIN!',fa:'🔥 بارون کبریت!'}];
const fallingMatches=[];
for(let i=0;i<36;i++){const g=new THREE.Group();
 const stick=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,1.5,6),
  new THREE.MeshStandardMaterial({color:0xe8c48a}));
 const tip=new THREE.Mesh(new THREE.SphereGeometry(.24,10,8),new THREE.MeshBasicMaterial({color:0xff5a2e}));
 tip.position.y=.85;const glow=new THREE.Sprite(new THREE.SpriteMaterial({
  map:glowTex('rgba(255,180,80,1)','rgba(255,90,30,0)'),transparent:true,depthWrite:false}));
 glow.scale.set(2.4,2.4,1);glow.position.y=.85;g.add(stick,tip,glow);
 g.visible=false;scene.add(g);
 fallingMatches.push({g,vy:sr(7,13),spin:sr(-4,4)});}
function startChaos(force){const c=force?CHAOS.find(x=>x.id===force):pick(CHAOS);
 chaos={...c,t:20};v4.chaos=(v4.chaos||0)+1;saveV4();
 stamp(lang==='fa'?c.fa:c.label);toast(lang==='fa'?c.fa:c.label,3400);
 AudioSys.tone(180,.5,'sawtooth',.1,720);achieve('chaos','🌀 Chaos Magnet');
 if(c.id==='blackout'){hemi.intensity=.22;amb.intensity=.18;sun.intensity=.25;}
 if(c.id==='matchrain'){const base=player.inCar?cls.pos:player.pos;
  for(const m of fallingMatches){m.g.visible=true;
   m.g.position.set(base.x+sr(-55,55),sr(18,48),base.z+sr(-55,55));}}}
function endChaos(){if(!chaos)return;
 if(chaos.id==='blackout')applyDayNight();
 for(const m of fallingMatches)m.g.visible=false;
 chaos=null;chaosTimer=sr(65,105);toast('✦ '+(lang==='fa'?'شهر آروم شد':'City calms down'));}
function updateChaos(dt){
 if(!chaos){if(state==='play')chaosTimer-=dt;if(chaosTimer<=0&&state==='play')startChaos();return;}
 chaos.t-=dt;if(chaos.t<=0){endChaos();return;}
 const base=player.inCar?cls.pos:player.pos;
 if(chaos.id==='matchrain'){for(const m of fallingMatches){if(!m.g.visible)continue;
   m.g.position.y-=m.vy*dt;m.g.rotation.z+=m.spin*dt;m.g.rotation.x+=m.spin*.6*dt;
   const d=Math.hypot(m.g.position.x-base.x,m.g.position.z-base.z);
   if(d<3.2&&m.g.position.y<4){m.g.visible=false;player.sparks++;payCash(25);
    player.fuse=clamp(player.fuse+6,0,100);
    burst(m.g.position.x,2,m.g.position.z,18,4,7);AudioSys.chime();
    toast('🔥 +1 ✦ +$'+Math.round(25*heatMult()));}
   else if(m.g.position.y<0){burst(m.g.position.x,.4,m.g.position.z,7,3,4);
    m.g.position.set(base.x+sr(-55,55),sr(30,50),base.z+sr(-55,55));}}}
 if(chaos.id==='gravity'&&Math.random()<dt*8)
  burst(base.x+sr(-14,14),sr(1,7),base.z+sr(-14,14),5,2,3);}
const gravityScale=()=>chaos&&chaos.id==='gravity'?.34:1;

// ---------- V4 funny police: dialogue, water truck, shoe captain ----------
const COP_LINES=['🚔 "Put the spark down!"','🚔 "Stop in the name of dampness!"',
 '🚔 "Sir, this is a Wendy\'s."','🚔 "He\'s too flammable!"','🚔 "Call the water truck!"',
 '🚔 "My hat! He burned my hat!"','🚔 "Tiny match, HUGE problems!"'];
const COP_LINES_FA=['🚔 «جرقه رو بذار زمین!»','🚔 «به نام رطوبت، وایسا!»',
 '🚔 «این کبریت خیلی خطرناکه!»','🚔 «آب‌پاش رو خبر کنین!»','🚔 «کلاهمو سوزوند!»'];
let copBubbleT=0;
function copSay(){const el=$('copBubble');
 el.textContent=pick(lang==='fa'?COP_LINES_FA:COP_LINES);
 el.classList.remove('hidden');copBubbleT=2.8;}
// water truck (wanted >= 3)
const waterTruck=buildCar(0x2e7ac2);waterTruck.active=false;
{const tank=new THREE.Mesh(new THREE.CylinderGeometry(1.05,1.05,3.6,14),
  new THREE.MeshStandardMaterial({color:0xbfe4ff,roughness:.25,metalness:.5}));
 tank.rotation.x=Math.PI/2;tank.position.set(0,1.55,.4);waterTruck.g.add(tank);
 const nozzle=new THREE.Mesh(new THREE.CylinderGeometry(.16,.3,.9,10),
  new THREE.MeshBasicMaterial({color:0x00c8ff}));
 nozzle.position.set(0,2.1,-2.4);nozzle.rotation.x=1.1;waterTruck.g.add(nozzle);
 waterTruck.g.visible=false;}
// shoe captain (wanted >= 4): giant stomping boot
const shoe=new THREE.Group();
{const leather=new THREE.MeshStandardMaterial({color:0x2a1a12,roughness:.55});
 const sole=new THREE.Mesh(new THREE.BoxGeometry(4.6,1.1,11),new THREE.MeshStandardMaterial({color:0x111111}));
 sole.position.y=.55;shoe.add(sole);
 const upper=new THREE.Mesh(new THREE.BoxGeometry(4.2,3.2,8.6),leather);
 upper.position.set(0,2.6,-.6);upper.castShadow=true;shoe.add(upper);
 const toe=new THREE.Mesh(new THREE.SphereGeometry(2.15,14,10),leather);
 toe.scale.set(1,.72,1.25);toe.position.set(0,1.7,3.9);shoe.add(toe);
 const badge=new THREE.Mesh(new THREE.CylinderGeometry(.85,.85,.18,6),
  new THREE.MeshBasicMaterial({color:0xffd23e}));
 badge.rotation.x=Math.PI/2;badge.position.set(0,3.4,3.85);shoe.add(badge);
 shoe.visible=false;scene.add(shoe);}
const shoeRing=new THREE.Mesh(new THREE.RingGeometry(4.6,5.4,36),
 new THREE.MeshBasicMaterial({color:0xff2a3e,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false}));
shoeRing.rotation.x=-Math.PI/2;shoeRing.position.y=.08;shoeRing.visible=false;scene.add(shoeRing);
let shoeState={phase:'idle',t:0,x:0,z:0};
let trauma=0,hitstop=0;
function addTrauma(n){trauma=clamp(trauma+n,0,1);}
function updateSpecialPolice(dt){
 const base=player.inCar?cls.pos:player.pos;
 // water truck chase + spray
 const wantTruck=player.wanted>=3;
 if(wantTruck&&!waterTruck.active){waterTruck.active=true;waterTruck.g.visible=true;
  const a=rand(Math.PI*2);
  waterTruck.pos.set(clamp(base.x+Math.cos(a)*62,-WORLD,WORLD),0,clamp(base.z+Math.sin(a)*62,-WORLD,WORLD));
  toast('💧🚛 WATER TRUCK!');copSay();achieve('truck','💧 Soaked Survivor');}
 if(!wantTruck&&waterTruck.active){waterTruck.active=false;waterTruck.g.visible=false;}
 if(waterTruck.active){
  const dx=base.x-waterTruck.pos.x,dz=base.z-waterTruck.pos.z,dist=Math.hypot(dx,dz);
  const th=Math.atan2(-dx,-dz);let d=th-waterTruck.heading;
  while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;
  waterTruck.heading+=clamp(d,-1.25*dt,1.25*dt);
  const want=dist>16?27:9;waterTruck.speed+=(want-waterTruck.speed)*Math.min(1,dt*1.2);
  waterTruck.pos.x+=-Math.sin(waterTruck.heading)*waterTruck.speed*dt;
  waterTruck.pos.z+=-Math.cos(waterTruck.heading)*waterTruck.speed*dt;
  collideCircle(waterTruck.pos,1.6);
  waterTruck.g.position.copy(waterTruck.pos);waterTruck.g.rotation.y=waterTruck.heading;
  for(const w of waterTruck.wheels)w.rotation.x+=waterTruck.speed*dt/.42;
  if(dist<26){ // spray arc toward player
   for(let i=0;i<3;i++)burst(base.x+sr(-2.5,2.5),sr(1,3.4),base.z+sr(-2.5,2.5),2,2.2,3.4);
   if(dist<17){player.fuse=Math.max(5,player.fuse-dt*7);
    if(player.inCar)cls.speed-=cls.speed*dt*.55;
    if(Math.random()<dt*.7)toast('💦 SOAKED! Fuse draining!');}}}
 // shoe captain stomp cycle
 const wantShoe=player.wanted>=4;
 if(wantShoe&&shoeState.phase==='idle'){shoeState={phase:'warn',t:1.15,x:base.x,z:base.z};
  shoe.visible=true;shoeRing.visible=true;toast('👞 SHOE CAPTAIN!');copSay();
  achieve('shoe','👞 Sole Survivor');}
 if(!wantShoe&&shoeState.phase!=='idle'){shoeState.phase='idle';shoe.visible=false;shoeRing.visible=false;}
 if(shoeState.phase!=='idle'){shoeState.t-=dt;
  if(shoeState.phase==='warn'){shoeState.x=base.x;shoeState.z=base.z;
   shoe.position.set(shoeState.x,26,shoeState.z);
   shoeRing.position.set(shoeState.x,.08,shoeState.z);
   shoeRing.material.opacity=.45+Math.sin(time*16)*.35;
   if(shoeState.t<=0){shoeState.phase='stomp';shoeState.t=.34;}}
  else if(shoeState.phase==='stomp'){
   shoe.position.y=Math.max(0,shoe.position.y-95*dt);
   if(shoe.position.y<=0){shoeState.phase='rest';shoeState.t=1.1;
    addTrauma(.75);hitstop=Math.max(hitstop,.05);AudioSys.crash();
    burst(shoeState.x,1,shoeState.z,34,8,7);
    const d=Math.hypot(base.x-shoeState.x,base.z-shoeState.z);
    if(d<6){player.fuse=Math.max(5,player.fuse-14);toast('👞 STOMPED! -fuse');
     if(player.inCar)cls.speed*=.35;}}}
  else if(shoeState.phase==='rest'){shoe.position.y+=16*dt;
   if(shoeState.t<=0)shoeState.phase='idle',shoe.visible=false,shoeRing.visible=false;}}}

// ---------- audio (procedural) ----------
const AudioSys={ctx:null,muted:localStorage.getItem('matchy3d.mute')==='1',engine:null,engineGain:null,siren:null,sirenGain:null,
 init(){if(this.ctx)return;try{this.ctx=new(window.AudioContext||window.webkitAudioContext)();
  this.master=this.ctx.createGain();this.master.gain.value=this.muted?0:.8;
  const comp=this.ctx.createDynamicsCompressor();this.master.connect(comp);comp.connect(this.ctx.destination);
  this.engine=this.ctx.createOscillator();this.engine.type='sawtooth';this.engine.frequency.value=55;
  const ef=this.ctx.createBiquadFilter();ef.type='lowpass';ef.frequency.value=420;
  this.engineGain=this.ctx.createGain();this.engineGain.gain.value=0;
  this.engine.connect(ef);ef.connect(this.engineGain);this.engineGain.connect(this.master);this.engine.start();
  this.siren=this.ctx.createOscillator();this.siren.type='triangle';this.siren.frequency.value=760;
  this.sirenGain=this.ctx.createGain();this.sirenGain.gain.value=0;
  this.siren.connect(this.sirenGain);this.sirenGain.connect(this.master);this.siren.start();
  this.musicT=0;this.step=0;}catch(e){}},
 tone(f,d=.15,type='sine',v=.16,slide=0){if(!this.ctx)return;const t=this.ctx.currentTime;
  const o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t+d);
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);
  o.connect(g);g.connect(this.master);o.start(t);o.stop(t+d+.02);},
 noise(d=.25,v=.12,fq=1200){if(!this.ctx)return;const t=this.ctx.currentTime,len=this.ctx.sampleRate*d;
  const buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate),ch=buf.getChannelData(0);
  for(let i=0;i<len;i++)ch[i]=(Math.random()*2-1)*(1-i/len);
  const src=this.ctx.createBufferSource();src.buffer=buf;
  const f=this.ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=fq;
  const g=this.ctx.createGain();g.gain.value=v;src.connect(f);f.connect(g);g.connect(this.master);src.start(t);},
 chime(){this.tone(1180,.18,'sine',.14);setTimeout(()=>this.tone(1760,.24,'sine',.11),55);},
 honk(){this.tone(392,.28,'square',.07);this.tone(494,.28,'square',.05);},
 crash(){this.noise(.3,.2,300);this.tone(90,.3,'sine',.2,-50);},
 update(dt,speed,wanted,drifting){if(!this.ctx)return;const t=this.ctx.currentTime;
  const eg=player.inCar?.05+Math.abs(speed)*.0016:0;
  this.engineGain.gain.setTargetAtTime(eg,t,.08);
  this.engine.frequency.setTargetAtTime(52+Math.abs(speed)*4.4,t,.06);
  this.sirenGain.gain.setTargetAtTime(wanted>0?.022:0,t,.2);
  this.siren.frequency.setValueAtTime(720+Math.sin(t*7)*170,t);
  if(drifting&&Math.random()<.3)this.noise(.12,.045,2400);
  this.musicT-=dt;
  if(this.musicT<=0){this.musicT=.24;const bass=[55,55,65.4,49,55,55,82.4,73.4];
   const lead=[220,261.6,329.6,392,329.6,261.6,293.7,220];
   if(this.step%2===0)this.tone(bass[(this.step/2|0)%8],.42,'triangle',.075);
   if(this.step%4===2)this.tone(lead[(this.step/4|0)%8],.3,'sine',.035);
   if(this.step%2===1)this.noise(.04,.018,7000);this.step++;}}};

// ---------- input ----------
const keys={},pressed={};
addEventListener('keydown',e=>{if(!keys[e.code])pressed[e.code]=true;keys[e.code]=true;
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code))e.preventDefault();});
addEventListener('keyup',e=>keys[e.code]=false);
const joy={x:0,y:0,active:false};const touchBtn={};
let camYaw=0,camPitch=.34,camDist=11,dragging=false,lastPX=0,lastPY=0;
canvas.addEventListener('pointerdown',e=>{dragging=true;lastPX=e.clientX;lastPY=e.clientY;canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!dragging)return;
 camYaw-=(e.clientX-lastPX)*.0052;camPitch=clamp(camPitch+(e.clientY-lastPY)*.004,.06,1.15);
 lastPX=e.clientX;lastPY=e.clientY;});
canvas.addEventListener('pointerup',()=>dragging=false);
canvas.addEventListener('wheel',e=>{camDist=clamp(camDist+e.deltaY*.02,6,22);},{passive:true});
// joystick
{const joyEl=$('joy'),knob=$('joyKnob');let id=null;
 const setKnob=(dx,dy)=>knob.style.transform=`translate(${dx}px,${dy}px)`;
 joyEl.addEventListener('pointerdown',e=>{id=e.pointerId;joyEl.setPointerCapture(id);joy.active=true;});
 joyEl.addEventListener('pointermove',e=>{if(e.pointerId!==id)return;const r=joyEl.getBoundingClientRect();
  let dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);
  const m=Math.hypot(dx,dy),max=42;if(m>max){dx*=max/m;dy*=max/m;}
  joy.x=dx/max;joy.y=dy/max;setKnob(dx,dy);});
 const end=e=>{if(e.pointerId!==id)return;id=null;joy.x=joy.y=0;joy.active=false;setKnob(0,0);};
 joyEl.addEventListener('pointerup',end);joyEl.addEventListener('pointercancel',end);
 for(const[id2,key]of[['tJump','jump'],['tFire','fire'],['tCar','car'],['tBrake','brake']]){
  const el=$(id2);
  el.addEventListener('pointerdown',e=>{e.preventDefault();touchBtn[key]=true;touchBtn[key+'Pressed']=true;});
  el.addEventListener('pointerup',()=>touchBtn[key]=false);
  el.addEventListener('pointercancel',()=>touchBtn[key]=false);}}
const isTouch=matchMedia('(pointer:coarse)').matches;

// ---------- game state / missions ----------
let state='menu',time=0,dayMode=false,rainOn=true,quality=localStorage.getItem('matchy3d.quality')||'auto';
let best=JSON.parse(localStorage.getItem('matchy3d.best')||'{"sparks":0,"drift":0,"missions":0}');
let mission=null,missionCount=0,achievements=new Set(JSON.parse(localStorage.getItem('matchy3d.ach')||'[]'));
function toast(msg,ms=2600){const el=$('toast');el.textContent=msg;el.classList.remove('hidden');
 clearTimeout(toast._t);toast._t=setTimeout(()=>el.classList.add('hidden'),ms);}
function stamp(msg){const el=$('stamp');el.textContent=msg;el.classList.remove('hidden');
 el.animate([{transform:'translate(-50%,-50%) rotate(-8deg) scale(2.2)',opacity:0},
  {transform:'translate(-50%,-50%) rotate(-8deg) scale(1)',opacity:1}],{duration:260,easing:'cubic-bezier(.2,1.6,.4,1)'});
 clearTimeout(stamp._t);stamp._t=setTimeout(()=>el.classList.add('hidden'),1500);}
function achieve(id,label){if(achievements.has(id))return;achievements.add(id);
 localStorage.setItem('matchy3d.ach',JSON.stringify([...achievements]));toast('🏆 '+label,3200);AudioSys.chime();}
function newMission(forceType){const types=['race','collect','drift','stunt','deliver'];
 const type=forceType||pick(types);
 const lane=randi(-4,4)*ROAD;
 const tx=clamp((srand()>.5?lane:sr(-170,170)),-180,180),tz=clamp((srand()>.5?sr(-170,170):lane),-180,180);
 mission={type,x:tx,z:tz,t:0,limit:type==='race'||type==='deliver'?75:60,need:type==='collect'?8:type==='drift'?600:1,got:0};
 beacon.position.set(tx,0,tz);
 beacon.visible=(type==='race'||type==='deliver');
 $('missionTitle').textContent=T('mission')+' · '+(missionCount+1);
 updateMissionText();}
function updateMissionText(){if(!mission)return;
 let txt=T(mission.type);
 if(mission.type==='collect')txt+=` ${mission.got}/${mission.need}`;
 if(mission.type==='drift')txt+=` ${Math.floor(mission.got)}/${mission.need}`;
 $('missionText').textContent=txt;
 $('missionTimer').textContent='⏱ '+Math.max(0,Math.ceil(mission.limit-mission.t))+'s';}
function completeMission(){missionCount++;const reward=payCash(120+missionCount*20);
 player.sparks+=5;stamp('★ +$'+reward);toast(T('done')+' +$'+reward+(player.wanted?' (HEAT ×'+heatMult().toFixed(1)+')':''));hitstop=Math.max(hitstop,.035);
 AudioSys.chime();best.missions=Math.max(best.missions,missionCount);saveBest();newMission();}
function saveBest(){best.sparks=Math.max(best.sparks,player.sparks);
 best.drift=Math.max(best.drift,Math.floor(player.driftScore));
 localStorage.setItem('matchy3d.best',JSON.stringify(best));}
function addWanted(n,why){const before=player.wanted;
 player.wanted=clamp(player.wanted+n,0,5);player.heat=0;
 if(player.wanted>before){toast(T('wanted')+' '+'★'.repeat(player.wanted));AudioSys.honk();copSay();}
 while(police.length<player.wanted)spawnPolice();}
function respawn(busted=false){player.wanted=0;player.bust=0;player.fuse=100;
 waterTruck.active=false;waterTruck.g.visible=false;
 shoeState.phase='idle';shoe.visible=false;shoeRing.visible=false;
 if(chaos)endChaos();
 for(const p of police)scene.remove(p.g);police.length=0;
 player.pos.set(0,0,26);player.vy=0;cls.pos.set(4.5,0,18);cls.heading=0;cls.speed=0;cls.g.rotation.set(0,0,0);
 if(player.inCar)exitCar(true);
 toast(busted?T('bustedMsg'):T('respawnMsg'),3400);}
function enterCar(){player.inCar=true;matchy.visible=false;camDist=15;
 $('speedo').classList.remove('hidden');AudioSys.tone(180,.2,'square',.08,240);toast('🏎️ CLS 63');}
function exitCar(silent=false){player.inCar=false;matchy.visible=true;camDist=11;
 player.pos.set(cls.pos.x+Math.sin(cls.heading+Math.PI/2)*2.4,0,cls.pos.z+Math.cos(cls.heading+Math.PI/2)*2.4);
 $('speedo').classList.add('hidden');if(!silent)AudioSys.tone(320,.15,'square',.06,-140);}
function shootFire(){const f=fireballs.find(f=>f.life<=0);if(!f)return;
 const base=player.inCar?cls.pos:player.pos,head=player.inCar?cls.heading:player.heading;
 f.m.position.set(base.x,1.6,base.z);f.m.visible=true;f.life=1.6;
 f.vel.set(-Math.sin(head)*38,3.5,-Math.cos(head)*38);
 player.fuse=Math.max(5,player.fuse-2);AudioSys.noise(.22,.12,900);AudioSys.tone(220,.25,'sawtooth',.06,420);}


// ---------- V4 story chain: The Collector ----------
const STORY=[
 {t:'📱 The Contact',fa:'📱 تماس مرموز',type:'reach',x:0,z:-140,need:1,reward:150,
  msg:'Unknown: "Matchy. The Collector is stealing the city\'s sparks. Meet me at Azadi Tower."'},
 {t:'✦ Spark Run',fa:'✦ جمع‌آوری جرقه',type:'collect',x:0,z:-140,need:5,reward:200,
  msg:'Contact: "Grab 5 sparks before his drones do."'},
 {t:'🏎️ Black Wheels',fa:'🏎️ چرخ‌های سیاه',type:'carReach',x:0,z:150,need:1,reward:250,
  msg:'Contact: "Take the CLS to the Persian Quarter. Don\'t scratch it."'},
 {t:'💨 Neon Drift',fa:'💨 دریفت نئونی',type:'drift',x:0,z:60,need:450,reward:300,
  msg:'Contact: "Lose the tail. Drift 450 points through Neon Central."'},
 {t:'🧊 Blocked Signal',fa:'🧊 سیگنال بلاک‌ورس',type:'reach',x:150,z:0,need:1,reward:350,
  msg:'Contact: "A portal signal is spiking in the Blockverse. Check it."'},
 {t:'🚔 Hot Escape',fa:'🚔 فرار داغ',type:'escape',x:-66,z:150,need:1,reward:450,
  msg:'Contact: "They\'re onto you! Reach the Persian safehouse arches!"'},
 {t:'📦 Factory Zero',fa:'📦 کارخانه صفر',type:'carReach',x:150,z:-150,need:1,reward:500,
  msg:'Contact: "Deliver the fuse to the Industrial district. In the CLS."'},
 {t:'✋ The Giant Hand',fa:'✋ دست غول‌پیکر',type:'final',x:150,z:-150,need:1,reward:1000,
  msg:'Collector: "TINY MATCH. BIG MISTAKE." — Reach the Hand and press F!'}];
let storyIdx=clamp(v4.story||0,0,STORY.length),storyBase={sparks:0,drift:0},storyStarted=false;
function storyStage(){return storyIdx<STORY.length?STORY[storyIdx]:null;}
function storyTarget(){const s=storyStage();if(!s)return null;
 return{x:s.x,z:s.z,label:(lang==='fa'?s.fa:s.t)};}
function startStoryStage(){const s=storyStage();storyStarted=true;
 storyBase={sparks:player.sparks,drift:player.driftScore};
 if(!s)return;
 toast(s.msg,4600);
 if(s.type==='escape'&&player.wanted<2)addWanted(2-player.wanted);
 $('missionTitle').textContent='📖 STORY '+(storyIdx+1)+'/'+STORY.length;}
function advanceStory(){const s=storyStage();if(!s)return;
 const paid=payCash(s.reward);player.sparks+=3;
 stamp('📖 +$'+paid);AudioSys.chime();addTrauma(.18);
 storyIdx++;v4.story=storyIdx;saveV4();
 if(storyIdx>=STORY.length){achieve('story','📖 City Never Sleeps — Story Complete!');
  toast(lang==='fa'?'🏆 داستان تموم شد! شهر آزاد شد!':'🏆 Story complete! The city is free!',5200);
  storyIdx=0;v4.story=0;saveV4();}
 startStoryStage();}
function updateStory(){if(state!=='play')return;
 if(!storyStarted){startStoryStage();return;}
 const s=storyStage();if(!s)return;
 const base=player.inCar?cls.pos:player.pos;
 const dist=Math.hypot(base.x-s.x,base.z-s.z);
 if(s.type==='reach'&&dist<7)advanceStory();
 else if(s.type==='carReach'&&player.inCar&&dist<9)advanceStory();
 else if(s.type==='collect'&&player.sparks-storyBase.sparks>=s.need)advanceStory();
 else if(s.type==='drift'&&player.driftScore-storyBase.drift>=s.need)advanceStory();
 else if(s.type==='escape'&&dist<9){player.wanted=0;
  for(const p of police)scene.remove(p.g);police.length=0;advanceStory();}
 else if(s.type==='final'&&dist<24&&(pressed.KeyF||touchBtn.firePressed)){
  burst(150,16,-150,60,10,12);addTrauma(.6);hitstop=Math.max(hitstop,.08);advanceStory();}}

// ---------- V4 day/night cycle ----------
let tod=.875; // 21:00
const _c1=new THREE.Color(),_c2=new THREE.Color();
const SKY_KEYS=[ // tod, top, mid, glow, fog, sunI, hemiI
 [0.00,0x0a0620,0x2a1440,0x3a1e4e,0x140e2a,.35,.55],
 [0.25,0x2a3a6e,0xb85a7a,0xff9a5a,0x6a4a6e,.9,.85],
 [0.38,0x3a7bd5,0x9fd4ff,0xffe3b0,0xa8c8e8,1.9,1.25],
 [0.62,0x3a7bd5,0x9fd4ff,0xffe3b0,0xa8c8e8,1.9,1.25],
 [0.75,0x2a1a5e,0xc24a6e,0xff7a45,0x4a2a52,1.0,.9],
 [0.87,0x130b2e,0x5c2454,0xff7a45,0x1b1232,.7,.8],
 [1.00,0x0a0620,0x2a1440,0x3a1e4e,0x140e2a,.35,.55]];
function applyDayNight(){
 if(chaos&&chaos.id==='blackout')return;
 let a=SKY_KEYS[0],b=SKY_KEYS[SKY_KEYS.length-1];
 for(let i=0;i<SKY_KEYS.length-1;i++)if(tod>=SKY_KEYS[i][0]&&tod<=SKY_KEYS[i+1][0]){a=SKY_KEYS[i];b=SKY_KEYS[i+1];break;}
 const t=clamp((tod-a[0])/Math.max(.0001,b[0]-a[0]),0,1);
 const mix=(ia,ib,target)=>target.copy(_c1.setHex(ia)).lerp(_c2.setHex(ib),t);
 mix(a[1],b[1],skyUni.top.value);mix(a[2],b[2],skyUni.mid.value);mix(a[3],b[3],skyUni.glow.value);
 mix(a[4],b[4],scene.fog.color);
 scene.fog.density=lerp(.0075,.0038,clamp(a[5],0,1.9)/1.9);
 sun.intensity=lerp(a[5],b[5],t);hemi.intensity=lerp(a[6],b[6],t);
 amb.intensity=.45+hemi.intensity*.35;
 const dayness=clamp(sun.intensity/1.9,0,1);
 moon.material.opacity=1-dayness*.85;
 sun.color.copy(_c1.setHex(0xff9a6a)).lerp(_c2.setHex(0xfff2d8),dayness);
 const hh=Math.floor(tod*24),mm=Math.floor((tod*24-hh)*60);
 const clock=(dayness>.55?'☀️ ':'🌙 ')+String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0');
 const cb=$('clockBox');if(cb)cb.textContent=clock;
 const pc=$('phoneClock');if(pc)pc.textContent=clock.slice(3);
 $('dayBtn').textContent=dayness>.55?'☀️':'🌙';}

// ---------- V4 phone / garage / jobs ----------
let phoneOpen=false,phoneTab='story';
const PAINTS=[0x0a0a10,0xe62e2d,0x2e6ae6,0xff2a85,0xffd23e,0x2ee6c8,0xf7f4ea,0x7a2ee6];
const GLOWS=[0xff2a85,0x00f0ff,0xc8ff2e,0xffb02e,0xb78aff,0xff2233];
const hexCss=h=>'#'+h.toString(16).padStart(6,'0');
function togglePhone(force){phoneOpen=force!==undefined?force:!phoneOpen;
 $('phone').classList.toggle('hidden',!phoneOpen);
 if(phoneOpen){AudioSys.init();renderPhone();}}
function renderPhone(){const body=$('phoneBody');if(!body)return;
 document.querySelectorAll('#phoneTabs button').forEach(b=>
  b.classList.toggle('active',b.dataset.tab===phoneTab));
 const fa=lang==='fa';
 if(phoneTab==='story'){const s=storyStage();
  body.innerHTML=`<h3>📖 ${fa?'داستان: کالکتور':'Story: The Collector'}</h3>`+
   STORY.map((st,i)=>`<div class="card" style="${i===storyIdx?'border-color:#ffd23e':''};opacity:${i<storyIdx?.55:1}">
    ${i<storyIdx?'✅':i===storyIdx?'▶️':'🔒'} <b>${fa?st.fa:st.t}</b> · $${st.reward}</div>`).join('')+
   (s?`<div class="card">💬 ${s.msg}</div>`:'');}
 else if(phoneTab==='jobs'){
  body.innerHTML=`<h3>💼 ${fa?'کارها':'Jobs'} · $${player.cash} · HEAT ×${heatMult().toFixed(1)}</h3>
   <p>${fa?'پول کارها با ستاره تعقیب بیشتر میشه!':'Payouts multiply with your wanted stars!'}</p>`+
   [['race','🏁 Race to beacon'],['collect','✦ Collect sparks'],['drift','💨 Drift job'],
    ['stunt','🚀 Stunt jump'],['deliver','📦 Delivery']]
   .map(([t,l])=>`<button class="action" data-job="${t}">${l}</button>`).join('')+
   `<button class="action" data-chaos="1">🌀 ${fa?'رویداد هرج‌ومرج!':'Trigger chaos event!'}</button>`;
  body.querySelectorAll('[data-job]').forEach(b=>b.onclick=()=>{
   newMission(b.dataset.job);togglePhone(false);toast('💼 '+b.textContent);});
  const cb=body.querySelector('[data-chaos]');
  if(cb)cb.onclick=()=>{togglePhone(false);startChaos();};}
 else if(phoneTab==='map'){
  body.innerHTML=`<h3>🗺️ ${fa?'نقشه شهر':'City map'}</h3><canvas id="phoneMap" width="380" height="380"></canvas>`+
   DISTRICTS.map(d=>`<div class="card"><span style="color:${hexCss(d.color)}">●</span> ${fa?d.fa:d.name}</div>`).join('');
  const c=$('phoneMap'),x=c.getContext('2d'),S=380,sc=S/(WORLD*2);
  x.fillStyle='#100c26';x.fillRect(0,0,S,S);
  for(const d of DISTRICTS){x.fillStyle=hexCss(d.color)+'33';
   x.beginPath();x.arc((d.x+WORLD)*sc,(d.z+WORLD)*sc,62,0,7);x.fill();}
  x.strokeStyle='rgba(255,255,255,.35)';x.lineWidth=3;
  for(let i=-4;i<=4;i++){const p=(i*ROAD+WORLD)*sc;
   x.beginPath();x.moveTo(p,0);x.lineTo(p,S);x.stroke();
   x.beginPath();x.moveTo(0,p);x.lineTo(S,p);x.stroke();}
  const dot=(wx,wz,col,r)=>{x.fillStyle=col;x.beginPath();
   x.arc((wx+WORLD)*sc,(wz+WORLD)*sc,r,0,7);x.fill();};
  dot(0,-152,'#2ee6c8',6);dot(150,-150,'#ff2a3e',6);
  const st=storyTarget();if(st)dot(st.x,st.z,'#ffd23e',7);
  if(mission)dot(mission.x,mission.z,'#00f0ff',6);
  for(const p of peds)dot(p.pos.x,p.pos.z,'rgba(255,255,255,.55)',1.6);
 const _st=storyTarget();if(_st)dot(_st.x,_st.z,'#ffd23e',6);
 for(const p of police)dot(p.pos.x,p.pos.z,'#ff2a3e',4);
  const base=player.inCar?cls.pos:player.pos;dot(base.x,base.z,'#ffffff',6);dot(cls.pos.x,cls.pos.z,'#ff2a85',5);}
 else if(phoneTab==='garage'){
  const engCost=300*(v4.engine+1),hanCost=300*(v4.handling+1);
  body.innerHTML=`<h3>🔧 ${fa?'گاراژ CLS':'CLS Garage'} · $${player.cash}</h3>
   <div class="card"><b>${fa?'رنگ ماشین':'Paint'} ($100)</b><div class="swatches">
   ${PAINTS.map(h=>`<button class="swatch" data-paint="${h}" style="background:${hexCss(h)}" aria-label="paint"></button>`).join('')}</div></div>
   <div class="card"><b>${fa?'نور زیر ماشین':'Underglow'} ($80)</b><div class="swatches">
   ${GLOWS.map(h=>`<button class="swatch" data-glow="${h}" style="background:${hexCss(h)}" aria-label="glow"></button>`).join('')}</div></div>
   <button class="action" id="engBtn" ${v4.engine>=5||player.cash<engCost?'disabled':''}>
    🏎️ Engine Lv.${v4.engine}/5 ${v4.engine>=5?'MAX':'— $'+engCost}</button>
   <button class="action" id="hanBtn" ${v4.handling>=5||player.cash<hanCost?'disabled':''}>
    🎯 Handling Lv.${v4.handling}/5 ${v4.handling>=5?'MAX':'— $'+hanCost}</button>
   <div class="card">${fa?'آپگریدها ذخیره میشن و واقعاً ماشین رو سریع‌تر و خوش‌فرمان‌تر می‌کنن.':'Upgrades save and really make the CLS faster / sharper.'}</div>`;
  body.querySelectorAll('[data-paint]').forEach(b=>b.onclick=()=>{
   if(player.cash<100){toast('💸 $100');return;}
   player.cash-=100;v4.paint=+b.dataset.paint;cls.paint.color.setHex(v4.paint);
   saveV4();achieve('garage','🔧 Garage Tuner');renderPhone();toast('🎨');});
  body.querySelectorAll('[data-glow]').forEach(b=>b.onclick=()=>{
   if(player.cash<80){toast('💸 $80');return;}
   player.cash-=80;v4.underglow=+b.dataset.glow;
   if(cls.glowMesh)cls.glowMesh.material.color.setHex(v4.underglow);
   saveV4();renderPhone();toast('✨');});
  const eb=$('engBtn'),hb=$('hanBtn');
  if(eb)eb.onclick=()=>{if(player.cash<engCost||v4.engine>=5)return;
   player.cash-=engCost;v4.engine++;saveV4();achieve('garage','🔧 Garage Tuner');
   renderPhone();toast('🏎️ Engine Lv.'+v4.engine);AudioSys.tone(140,.4,'sawtooth',.1,500);};
  if(hb)hb.onclick=()=>{if(player.cash<hanCost||v4.handling>=5)return;
   player.cash-=hanCost;v4.handling++;saveV4();achieve('garage','🔧 Garage Tuner');
   renderPhone();toast('🎯 Handling Lv.'+v4.handling);};}
 else{body.innerHTML=`<h3>🏆 ${fa?'آمار':'Stats'}</h3>
   <div class="card">✦ ${player.sparks} · $ ${player.cash} · ★ ${'★'.repeat(player.wanted)}${'☆'.repeat(5-player.wanted)}</div>
   <div class="card">💨 ${Math.floor(player.driftScore)} · 📖 ${storyIdx}/${STORY.length} · 🌀 ${v4.chaos||0}</div>
   <div class="card">🏆 ${achievements.size} achievements<br>${[...achievements].join(' · ')||'—'}</div>
   <button class="action" id="posterBtn2">🪧 ${fa?'پوستر تحت تعقیب':'Wanted poster'}</button>
   <button class="action" id="shareBtn2">🃏 ${fa?'کارت اشتراک':'Share card'}</button>`;
  $('posterBtn2').onclick=()=>{togglePhone(false);wantedPoster();};
  $('shareBtn2').onclick=()=>{togglePhone(false);$('shareBtn').click();};}}
document.querySelectorAll('#phoneTabs button').forEach(b=>
 b.onclick=()=>{phoneTab=b.dataset.tab;renderPhone();});
$('phoneClose').onclick=()=>togglePhone(false);
$('phoneBtn').onclick=()=>togglePhone();
$('posterBtn').onclick=()=>wantedPoster();
function wantedPoster(){renderer.render(scene,camera);
 const shot=renderer.domElement.toDataURL('image/png');
 const img=new Image();
 img.onload=()=>{const c=document.createElement('canvas');c.width=900;c.height=1200;
  const x=c.getContext('2d');
  x.fillStyle='#e8d9b0';x.fillRect(0,0,900,1200);
  x.strokeStyle='#3a2a18';x.lineWidth=14;x.strokeRect(24,24,852,1152);
  x.textAlign='center';x.fillStyle='#241708';
  x.font='1000 118px Georgia,serif';x.fillText('WANTED',450,150);
  x.font='900 44px Georgia,serif';x.fillText('★'.repeat(Math.max(1,player.wanted))+'☆'.repeat(5-Math.max(1,player.wanted)),450,215);
  // screenshot crop
  const sw=img.width,sh=img.height,crop=Math.min(sw,sh*1.15);
  x.save();x.beginPath();x.rect(90,250,720,620);x.clip();
  x.filter='sepia(.65) contrast(1.1)';
  x.drawImage(img,(sw-crop)/2,0,crop,crop/1.16,90,250,720,620);x.restore();x.filter='none';
  x.strokeStyle='#241708';x.lineWidth=8;x.strokeRect(90,250,720,620);
  x.fillStyle='#241708';x.font='1000 84px Georgia,serif';x.fillText('MATCHY',450,970);
  x.font='700 40px Georgia,serif';
  x.fillText(pick(['Crime: being too flammable','Crime: drifting past the law',
   'Crime: melting hearts & traffic','Crime: outrunning the water truck']),450,1035);
  x.font='1000 54px Georgia,serif';
  x.fillText('REWARD $'+(1000+player.wanted*1500+player.sparks*10),450,1115);
  const a=document.createElement('a');a.download='matchy-wanted-poster.png';
  a.href=c.toDataURL('image/png');a.click();
  v4.poster=(v4.poster||0)+1;saveV4();stamp('🪧 WANTED');
  achieve('poster','🪧 Wanted Poster');};
 img.src=shot;}

// ---------- update ----------
const tmpV=new THREE.Vector3();
let walkPh=0,fireCd=0,hitCd=0,slowmo=1;
function updatePlayer(dt){
 const fwd=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-joy.y;
 const side=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+joy.x;
 const sprint=keys.ShiftLeft||keys.ShiftRight;
 const speed=sprint?11.5:6.8;
 const sin=Math.sin(camYaw),cos=Math.cos(camYaw);
 // camera-relative: forward on ground = direction camera faces
 let mx=(-sin*fwd)+(cos*side),mz=(-cos*fwd)+(-sin*side);
 const m=Math.hypot(mx,mz);
 if(m>.12){mx/=Math.max(1,m);mz/=Math.max(1,m);
  player.pos.x+=mx*speed*dt;player.pos.z+=mz*speed*dt;
  const target=Math.atan2(-mx,-mz);
  let d=target-player.heading;while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;
  player.heading+=d*Math.min(1,dt*12);walkPh+=dt*(sprint?15:10);}
 const groundH=rampHeight(player.pos.x,player.pos.z);
 if((pressed.Space||touchBtn.jumpPressed)&&player.grounded){player.vy=gravityScale()<1?11.5:9.2;player.grounded=false;AudioSys.tone(300,.14,'sine',.08,260);}
 player.vy-=24*gravityScale()*dt;player.pos.y+=player.vy*dt;
 if(player.pos.y<=groundH){if(!player.grounded&&player.vy<-8)burst(player.pos.x,.3,player.pos.z,10,3,3);
  player.pos.y=groundH;player.vy=0;player.grounded=true;}
 else player.grounded=false;
 const hit=collideCircle(player.pos,.75);
 player.pos.y=Math.max(player.pos.y,0);
 // billboard Y-lock + bob/squash
 matchy.position.copy(player.pos);
 sprite.rotation.y=camYaw+Math.PI;
 const bob=player.grounded&&m>.12?Math.abs(Math.sin(walkPh))*.14:0;
 sprite.position.y=1.18+bob;
 const sq=player.grounded?1+Math.sin(walkPh*2)*.035:1.07;
 sprite.scale.set(2-sq,sq,1);
 flameGlow.position.y=2.42+bob+Math.sin(time*11)*.05;
 flameGlow.scale.setScalar(1.35+Math.sin(time*13)*.28);
 shadowBlob.position.y=.04-player.pos.y;shadowBlob.material.opacity=clamp(.42-player.pos.y*.03,.08,.42);
 if(pressed.KeyF||touchBtn.firePressed)shootFire();
}
function updateCar(dt){
 const throttle=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-joy.y;
 const steer=((keys.KeyA||keys.ArrowLeft?1:0)-(keys.KeyD||keys.ArrowRight?1:0))-joy.x;
 const handbrake=keys.Space||touchBtn.brake;
 const boost=keys.ShiftLeft||keys.ShiftRight;
 const maxF=(boost?46:34)+v4.engine*2.4,maxR=-13;
 if(throttle>0)cls.speed+=((boost?26:19)+v4.engine*1.6)*dt;
 else if(throttle<0)cls.speed-=(cls.speed>1?34:14)*dt;
 else cls.speed-=cls.speed*.55*dt;
 if(handbrake)cls.speed-=cls.speed*1.15*dt;
 cls.speed=clamp(cls.speed,maxR,maxF);
 const grip=(handbrake?.55:1)*(1+v4.handling*.06);
 // speed-sensitive steering + countersteer assist (DeepSeek/Claude)
 const steerAuthority=1-clamp(Math.abs(cls.speed)/70,0,.45);
 const counter=(handbrake&&Math.abs(steer)>.1)?steer*.18:0;
 const turn=(steer*steerAuthority+counter)*clamp(Math.abs(cls.speed)/16,0,1)*1.55*grip*(cls.speed<0?-1:1);
 cls.heading+=turn*dt;
 const drifting=handbrake&&Math.abs(cls.speed)>13&&Math.abs(steer)>.15;
 if(drifting){player.driftChain+=dt;const mult=1+Math.min(4,player.driftChain*.55);
  const pts=Math.abs(cls.speed)*dt*mult*2.2;player.driftScore+=pts;
  if(mission&&mission.type==='drift')mission.got+=pts;
  $('driftBox').classList.remove('hidden');$('driftMult').textContent=mult.toFixed(1);
  $('driftScore').textContent=Math.floor(player.driftScore);
  burst(cls.pos.x,0.35,cls.pos.z,2,2.4,2.4);
  if(player.driftScore>1500)achieve('drift','💨 Drift King');
 }else{player.driftChain=Math.max(0,player.driftChain-dt*1.6);
  if(player.driftChain<=0)$('driftBox').classList.add('hidden');}
 // velocity with lateral slide when drifting
 const fx=-Math.sin(cls.heading),fz=-Math.cos(cls.heading);
 const slide=drifting?steer*(.34+v4.handling*.015):0;
 const px=Math.cos(cls.heading),pz=-Math.sin(cls.heading);
 cls.pos.x+=(fx+px*slide)*cls.speed*dt;
 cls.pos.z+=(fz+pz*slide)*cls.speed*dt;
 // ramps / air
 const gh=rampHeight(cls.pos.x,cls.pos.z);
 if(cls.pos.y<=gh+.05&&cls.speed>15&&gh>2.6&&cls.vy<=0){cls.vy=Math.abs(cls.speed)*.34;cls.air=0;}
 cls.vy-=26*gravityScale()*dt;cls.pos.y+=cls.vy*dt;
 if(cls.pos.y>gh+.1){cls.air+=dt;
  if(cls.air>.55&&slowmo===1){slowmo=.45;stamp(T('air'));setTimeout(()=>slowmo=1,650);
   if(mission&&mission.type==='stunt')completeMission();achieve('air','🚀 AIR TIME');}}
 else{if(cls.air>.4)burst(cls.pos.x,.4,cls.pos.z,18,5,4);cls.air=0;cls.pos.y=gh;cls.vy=0;}
 // collision 3 circles (Claude)
 let hit=0;for(const off of[-1.9,0,1.9]){tmpV.set(cls.pos.x+fx*off,cls.pos.y,cls.pos.z+fz*off);
  const h=collideCircle(tmpV,1.25);if(h>0){cls.pos.x+=tmpV.x-(cls.pos.x+fx*off);cls.pos.z+=tmpV.z-(cls.pos.z+fz*off);hit=Math.max(hit,h);}}
 if(hit>.25&&Math.abs(cls.speed)>9&&hitCd<=0){AudioSys.crash();hitCd=.8;addTrauma(.55);hitstop=Math.max(hitstop,.045);
  burst(cls.pos.x,1,cls.pos.z,22,6,6);cls.speed*=.42;player.fuse=Math.max(5,player.fuse-4);
  addWanted(1);}
 cls.g.position.copy(cls.pos);
 cls.g.rotation.set(clamp(-cls.vy*.012,-.3,.3),cls.heading,clamp(-turn*.14,-.2,.2));
 for(const w of cls.wheels)w.rotation.x+=cls.speed*dt/.42;
 for(const p of cls.steerPivots)p.rotation.y=steer*.5;
 player.pos.copy(cls.pos);
 $('speed').textContent=Math.round(Math.abs(cls.speed)*3.6);
 if(boost&&throttle>0)burst(cls.pos.x-fx*3,.5,cls.pos.z-fz*3,2,1.4,1.6);
 if(pressed.KeyF||touchBtn.firePressed)shootFire();
 return drifting;
}
function updateTraffic(dt){
 for(const car of traffic){
  let sp=car.speed;
  const base=player.inCar?cls.pos:player.pos;
  const dBase=Math.hypot(car.pos.x-base.x,car.pos.z-base.z);
  if(dBase<11)sp*=.35; // brake for player
  if(car.vertical){car.pos.z+=car.dir*sp*dt;
   if(Math.abs(car.pos.z)>WORLD+16){car.pos.z*=-1;car.lane=randi(-4,4)*ROAD;car.pos.x=car.lane+car.dir*3.1;}}
  else{car.pos.x+=car.dir*sp*dt;
   if(Math.abs(car.pos.x)>WORLD+16){car.pos.x*=-1;car.lane=randi(-4,4)*ROAD;car.pos.z=car.lane-car.dir*3.1;}}
  car.g.position.copy(car.pos);car.g.rotation.y=car.heading;
  for(const w of car.wheels)w.rotation.x+=sp*dt/.42;
  // collision with player car
  if(player.inCar&&dBase<4.1&&hitCd<=0){hitCd=.9;AudioSys.crash();AudioSys.honk();addTrauma(.45);hitstop=Math.max(hitstop,.04);
   burst(car.pos.x,1,car.pos.z,20,6,6);cls.speed*=.5;car.speed=4;
   setTimeout(()=>car.speed=sr(8,14),2600);addWanted(1);player.fuse=Math.max(5,player.fuse-3);}
  else if(!player.inCar&&dBase<2.1&&hitCd<=0){hitCd=1;AudioSys.honk();
   player.fuse=Math.max(5,player.fuse-9);burst(player.pos.x,1.4,player.pos.z,16,5,6);
   toast('💦 Splash! -fuse');}}
}
function updatePolice(dt){
 const base=player.inCar?cls.pos:player.pos;
 const pSpeed=player.inCar?Math.abs(cls.speed):0;
 let nearest=1e9;
 for(const car of police){
  const dx=base.x-car.pos.x,dz=base.z-car.pos.z,dist=Math.hypot(dx,dz);nearest=Math.min(nearest,dist);
  const targetHeading=Math.atan2(-dx,-dz);
  let d=targetHeading-car.heading;while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;
  car.heading+=clamp(d,-1.7*dt,1.7*dt);
  const want=dist>7?clamp(15+player.wanted*3.4,16,32):6;
  car.speed+=(want-car.speed)*Math.min(1,dt*1.4);
  car.pos.x+=-Math.sin(car.heading)*car.speed*dt;
  car.pos.z+=-Math.cos(car.heading)*car.speed*dt;
  const hit=collideCircle(car.pos,1.35);
  if(hit>.3)car.speed*=.55;
  car.g.position.copy(car.pos);car.g.rotation.y=car.heading;
  for(const w of car.wheels)w.rotation.x+=car.speed*dt/.42;
  const bar=car.g.getObjectByName('lightbar');
  if(bar)bar.material.color.setHex(Math.sin(time*11)>0?0xff2a3e:0x2266ff);
  if(player.inCar&&dist<4&&hitCd<=0){hitCd=.8;AudioSys.crash();addTrauma(.4);cls.speed*=.62;
   burst(car.pos.x,1,car.pos.z,16,5,5);}}
 if(player.wanted>0){
  if(nearest<13&&pSpeed<5)player.bust+=dt*(player.inCar?.34:.5);
  else player.bust=Math.max(0,player.bust-dt*.5);
  $('bustWrap').classList.remove('hidden');$('bustFill').style.width=clamp(player.bust*100,0,100)+'%';
  if(player.bust>=1){respawn(true);return;}
  // wanted decay: break line of sight / stay far (Grok)
  player.heat+=dt;
  if(nearest>85&&player.heat>14){player.wanted--;player.heat=0;toast('⭐ -1');
   while(police.length>player.wanted){const p=police.pop();scene.remove(p.g);}}
 }else{$('bustWrap').classList.add('hidden');player.bust=0;}
}
function updateWorld(dt){
 for(const f of flyers){f.g.position.x+=f.vx*dt;f.g.position.y+=Math.sin(time*2+f.ph)*dt*1.4;
  f.g.rotation.y=f.vx>0?-Math.PI/2:Math.PI/2;
  if(Math.abs(f.g.position.x)>WORLD+40)f.g.position.x*=-1;}
 if(rain.visible){const base=player.inCar?cls.pos:player.pos;
  for(let i=0;i<RAIN_N;i++){rainPos[i*3+1]-=42*dt;rainPos[i*3]+=7*dt;
   if(rainPos[i*3+1]<0){rainPos[i*3+1]=52;rainPos[i*3]=base.x+rand(-70,70);rainPos[i*3+2]=base.z+rand(-70,70);}}
  rainGeo.attributes.position.needsUpdate=true;}
 for(let i=0;i<P_N;i++){if(pLife[i]<=0)continue;pLife[i]-=dt;
  pVel[i*3+1]-=13*dt;pPos[i*3]+=pVel[i*3]*dt;pPos[i*3+1]+=pVel[i*3+1]*dt;pPos[i*3+2]+=pVel[i*3+2]*dt;
  if(pLife[i]<=0)pPos[i*3+1]=-50;}
 pGeo.attributes.position.needsUpdate=true;
 for(const f of fireballs){if(f.life<=0)continue;f.life-=dt;
  f.m.position.addScaledVector(f.vel,dt);f.vel.y-=9*dt;
  burst(f.m.position.x,f.m.position.y,f.m.position.z,1,1,1);
  for(const car of[...traffic,...police]){
   if(f.m.position.distanceTo(car.pos)<3.4){burst(car.pos.x,1.4,car.pos.z,30,7,8);
    AudioSys.crash();f.life=0;f.m.visible=false;addWanted(1);
    if(police.includes(car)){car.speed=0;setTimeout(()=>car.speed=12,3000);}break;}}
  if(f.life<=0||f.m.position.y<0)f.m.visible=false;}
 // sparks collect
 const base=player.inCar?cls.pos:player.pos,by=player.inCar?1:player.pos.y+1.2;
 for(const s of sparks){if(s.taken)continue;
  s.m.rotation.y+=dt*3.4;s.m.position.y+=Math.sin(time*3+s.ph)*dt*.7;
  const dx=s.m.position.x-base.x,dz=s.m.position.z-base.z,dy=s.m.position.y-by;
  if(dx*dx+dz*dz<9&&Math.abs(dy)<3.4){s.taken=true;s.m.visible=false;
   player.sparks++;payCash(15);player.fuse=clamp(player.fuse+3,0,100);
   burst(s.m.position.x,s.m.position.y,s.m.position.z,16,4,6);AudioSys.chime();
   if(mission&&mission.type==='collect'){mission.got++;if(mission.got>=mission.need)completeMission();}
   if(player.sparks>=25)achieve('sparks25','✦ Spark Hunter');
   setTimeout(()=>{s.taken=false;s.m.visible=true;},45000);}}
 // mission beacon / timer
 if(mission){mission.t+=dt;updateMissionText();
  beaconRing.rotation.z+=dt*2;beaconBeam.material.opacity=.16+Math.sin(time*5)*.08;
  if((mission.type==='race'||mission.type==='deliver')&&
     Math.hypot(base.x-mission.x,base.z-mission.z)<5)completeMission();
  else if(mission.t>mission.limit){toast(T('fail'));newMission();}}
 player.fuse=clamp(player.fuse+dt*.55,0,100);
 hitCd=Math.max(0,hitCd-dt);fireCd=Math.max(0,fireCd-dt);
 // --- V4 living city ---
 updatePeds(dt);updateChaos(dt);updateSpecialPolice(dt);updateStory();
 if(copBubbleT>0){copBubbleT-=dt;if(copBubbleT<=0)$('copBubble').classList.add('hidden');}
 const dNow=districtAt(base.x,base.z);
 if(dNow!==curDistrict){curDistrict=dNow;
  $('districtBox').textContent=lang==='fa'?dNow.fa:dNow.name;
  if(state==='play')toast(lang==='fa'?dNow.fa:dNow.name,2200);
  if(!v4.districts.includes(dNow.id)){v4.districts.push(dNow.id);saveV4();
   if(v4.districts.length>=5)achieve('districts','🗺️ City Explorer — all districts!');}}
 if(state==='play'){
  const st=storyTarget();
  const mt=(mission&&(mission.type==='race'||mission.type==='deliver'))
   ?{x:mission.x,z:mission.z,label:'🏁'}:null;
  updateObjectiveGuide(st||mt);}
 else updateObjectiveGuide(null);
 saveT-=dt;if(saveT<=0){saveT=8;saveV4();}
}
function updateHUD(){
 $('stars').textContent='★'.repeat(player.wanted)+'☆'.repeat(5-player.wanted);
 $('fuseFill').style.width=player.fuse+'%';
 $('sparks').textContent=player.sparks;$('cash').textContent=player.cash;
 $('heatMult').textContent=heatMult().toFixed(1);
 const nearCar=!player.inCar&&player.pos.distanceTo(cls.pos)<4.2;
 const prompt=$('prompt');
 if(nearCar){prompt.textContent=T('enterCar');prompt.classList.remove('hidden');}
 else if(player.inCar){prompt.textContent=T('exitCar');prompt.classList.add('hidden');}
 else prompt.classList.add('hidden');
}
let miniT=0;
function drawMinimap(dt){miniT-=dt;if(miniT>0)return;miniT=.08;
 const c=$('minimap'),x=c.getContext('2d'),S=c.width,sc=S/(WORLD*2);
 x.clearRect(0,0,S,S);x.fillStyle='rgba(16,14,34,.92)';x.fillRect(0,0,S,S);
 x.strokeStyle='rgba(247,244,234,.4)';x.lineWidth=3;
 for(let i=-4;i<=4;i++){const p=(i*ROAD+WORLD)*sc;
  x.beginPath();x.moveTo(p,0);x.lineTo(p,S);x.stroke();
  x.beginPath();x.moveTo(0,p);x.lineTo(S,p);x.stroke();}
 const dot=(wx,wz,color,r)=>{x.fillStyle=color;x.beginPath();
  x.arc((wx+WORLD)*sc,(wz+WORLD)*sc,r,0,7);x.fill();};
 dot(0,-152,'#2ee6c8',5); // Azadi
 for(const s of sparks)if(!s.taken)dot(s.m.position.x,s.m.position.z,'rgba(255,210,62,.75)',2);
 if(mission&&(mission.type==='race'||mission.type==='deliver'))dot(mission.x,mission.z,'#00f0ff',6);
 for(const p of police)dot(p.pos.x,p.pos.z,'#ff2a3e',4);
 dot(cls.pos.x,cls.pos.z,'#ff2a85',4.5);
 const base=player.inCar?cls.pos:player.pos;
 x.save();x.translate((base.x+WORLD)*sc,(base.z+WORLD)*sc);
 x.rotate(-camYaw);x.fillStyle='#fff';x.beginPath();
 x.moveTo(0,-8);x.lineTo(5.5,6);x.lineTo(-5.5,6);x.closePath();x.fill();x.restore();}

// ---------- camera / resize / quality ----------
const camPos=new THREE.Vector3(0,8,44),camTarget=new THREE.Vector3();
function updateCamera(dt){
 const base=player.inCar?cls.pos:player.pos;
 if(player.inCar&&!dragging){ // lazy chase
  let d=cls.heading+Math.PI-camYaw;while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;
  if(Math.abs(cls.speed)>4)camYaw+=d*Math.min(1,dt*1.5);}
 const dist=player.inCar?Math.max(camDist,13+Math.abs(cls.speed)*.16):camDist;
 const cx=base.x+Math.sin(camYaw)*Math.cos(camPitch)*dist;
 const cz=base.z+Math.cos(camYaw)*Math.cos(camPitch)*dist;
 const cy=base.y+2+Math.sin(camPitch)*dist;
 tmpV.set(cx,Math.max(cy,1.6),cz);
 // spring-arm: pull in if inside a building
 const cp={x:tmpV.x,y:tmpV.y,z:tmpV.z};collideCircle(cp,.6);tmpV.x=cp.x;tmpV.z=cp.z;
 camPos.lerp(tmpV,1-Math.exp(-7*dt));
 camera.position.copy(camPos);
 if(trauma>0){const sh=trauma*trauma;
  camera.position.x+=Math.sin(time*47)*.5*sh;
  camera.position.y+=Math.cos(time*59)*.38*sh;
  trauma=Math.max(0,trauma-dt*1.5);}
 camTarget.set(base.x,base.y+2.1,base.z);
 camera.lookAt(camTarget);
 const boostKick=(player.inCar&&(keys.ShiftLeft||keys.ShiftRight)&&Math.abs(cls.speed)>24)?6:0;
 const targetFov=(player.inCar?62+clamp(Math.abs(cls.speed)*.32,0,13):62)+boostKick;
 if(Math.abs(camera.fov-targetFov)>.1){camera.fov=lerp(camera.fov,targetFov,dt*4);camera.updateProjectionMatrix();}
 sun.position.set(base.x-120,150,base.z-80);sun.target.position.copy(base);
}
let frameEMA=16,qualityTier=2;
function applyQuality(){
 const dprCap=quality==='low'?1:quality==='high'?Math.min(devicePixelRatio||1,2):Math.min(devicePixelRatio||1,isTouch?1.5:2);
 const scale=quality==='auto'?[0.72,0.88,1][qualityTier]:1;
 renderer.setPixelRatio(Math.max(.6,dprCap*scale));
 renderer.setSize(innerWidth,innerHeight);
 renderer.shadowMap.enabled=quality!=='low'&&qualityTier>0;
 sun.castShadow=renderer.shadowMap.enabled;
 rain.visible=rainOn&&quality!=='low';
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
addEventListener('resize',applyQuality);
function setDay(day){dayMode=day;tod=day?.44:.875;applyDayNight();}

// ---------- UI wiring ----------
function startGame(daily=false){AudioSys.init();if(AudioSys.ctx)AudioSys.ctx.resume();
 state='play';$('menu').classList.add('hidden');$('pause').classList.add('hidden');
 $('hud').classList.remove('hidden');if(isTouch)$('touch').classList.remove('hidden');
 if(daily){const d=new Date(),ds=d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
  seed=ds;newMission(pick(['stunt','drift','race']));toast('📅 Daily Stunt #'+ds);}
 else if(!mission)newMission();
 toast(lang==='fa'?'به شهر جرقه‌ها خوش اومدی 🔥':'Welcome to the City Never Sleeps 🔥');
 if(!storyStarted)startStoryStage();}
$('playBtn').onclick=()=>startGame(false);
$('dailyBtn').onclick=()=>startGame(true);
$('pauseBtn').onclick=()=>togglePause();
$('resumeBtn').onclick=()=>togglePause();
$('respawnBtn').onclick=()=>{respawn();togglePause();};
function togglePause(){if(state==='play'){state='pause';$('pause').classList.remove('hidden');}
 else if(state==='pause'){state='play';$('pause').classList.add('hidden');}}
$('muteBtn').onclick=()=>{AudioSys.muted=!AudioSys.muted;
 localStorage.setItem('matchy3d.mute',AudioSys.muted?'1':'0');
 if(AudioSys.master)AudioSys.master.gain.value=AudioSys.muted?0:.8;
 $('muteBtn').textContent=AudioSys.muted?'🔇':'🔊';};
$('dayBtn').onclick=()=>setDay(!(tod>.3&&tod<.7));
$('rainBtn').onclick=()=>{rainOn=!rainOn;applyQuality();toast(rainOn?'🌧️':'☀️');};
$('photoBtn').onclick=()=>photo();
function photo(){renderer.render(scene,camera);
 const a=document.createElement('a');a.download='matchy-city.png';
 a.href=renderer.domElement.toDataURL('image/png');a.click();
 stamp('📸');achieve('photo','📸 Photographer');}
$('shareBtn').onclick=()=>{const c=document.createElement('canvas');c.width=1080;c.height=1350;
 const x=c.getContext('2d');const g=x.createLinearGradient(0,0,0,1350);
 g.addColorStop(0,'#130b2e');g.addColorStop(.6,'#5c2454');g.addColorStop(1,'#ff7a45');
 x.fillStyle=g;x.fillRect(0,0,1080,1350);x.textAlign='center';
 x.fillStyle='#00f0ff';x.font='900 44px system-ui';x.fillText('✦ CITY OF SPARKS ✦',540,150);
 x.fillStyle='#ffd23e';x.font='italic 1000 150px system-ui';x.fillText('MATCHY',540,320);
 x.fillStyle='#fff';x.font='800 54px system-ui';
 x.fillText('✦ '+Math.max(best.sparks,player.sparks)+' sparks',540,540);
 x.fillText('💨 '+Math.max(best.drift,Math.floor(player.driftScore))+' drift',540,650);
 x.fillText('★ '+best.missions+' missions',540,760);
 x.fillText('🚔 '+'★'.repeat(player.wanted||0),540,870);
 x.font='700 40px system-ui';x.fillStyle='#9be8ff';
 x.fillText('vielwv.github.io/Matchy-game',540,1180);
 const a=document.createElement('a');a.download='matchy-share-card.png';
 a.href=c.toDataURL('image/png');a.click();toast('🃏');};
$('qualitySel').value=quality;
$('qualitySel').onchange=e=>{quality=e.target.value;localStorage.setItem('matchy3d.quality',quality);applyQuality();};
$('langSel').onchange=e=>{lang=e.target.value;applyLang();if(mission)updateMissionText();};
$('muteBtn').textContent=AudioSys.muted?'🔇':'🔊';
$('bestLine').textContent=best.sparks?`✦ ${best.sparks} · 💨 ${best.drift} · ★ ${best.missions}`:'';
applyLang();applyQuality();setDay(false);

// ---------- main loop (fixed timestep) ----------
let last=performance.now()/1000,acc=0;const STEP=1/60;
function frame(nowMs){requestAnimationFrame(frame);
 const now=nowMs/1000;let frameDt=Math.min(now-last,.25);last=now;
 frameEMA=frameEMA*.95+frameDt*1000*.05;
 if(quality==='auto'){const tier=frameEMA>24?0:frameEMA>18?1:2;
  if(tier!==qualityTier){qualityTier=tier;applyQuality();}}
 tod=(tod+frameDt/360)%1;applyDayNight();
 if(pressed.Tab&&(state==='play'||phoneOpen)){togglePhone();delete pressed.Tab;}
 if(pressed.Escape&&phoneOpen){togglePhone(false);delete pressed.Escape;}
 if(phoneOpen){for(const k in pressed)delete pressed[k];
  renderer.render(scene,camera);return;}
 if(state==='menu'){ // attract orbit
  time+=frameDt;const a=time*.07;
  camera.position.set(Math.sin(a)*46,17+Math.sin(time*.3)*3,26+Math.cos(a)*46);
  camera.lookAt(0,7,-10);matchy.position.copy(player.pos);
  sprite.rotation.y=a+Math.PI;cls.g.rotation.y=cls.heading;
  updateWorld(frameDt*.6);renderer.render(scene,camera);return;}
 if(state!=='play'){renderer.render(scene,camera);return;}
 if(pressed.KeyP||pressed.Escape)togglePause();
 if(pressed.KeyM)$('muteBtn').click();
 if(pressed.KeyC)photo();
 let effDt=frameDt;
 if(hitstop>0){hitstop-=frameDt;effDt=frameDt*.06;}
 acc+=effDt*slowmo;let drifting=false;
 while(acc>=STEP){acc-=STEP;time+=STEP;
  if(pressed.KeyE||touchBtn.carPressed){
   if(player.inCar)exitCar();
   else if(player.pos.distanceTo(cls.pos)<4.2)enterCar();}
  if(player.inCar)drifting=updateCar(STEP);else updatePlayer(STEP);
  updateTraffic(STEP);updatePolice(STEP);updateWorld(STEP);
  for(const k in pressed)delete pressed[k];
  touchBtn.jumpPressed=touchBtn.firePressed=touchBtn.carPressed=false;}
 updateCamera(frameDt);updateHUD();drawMinimap(frameDt);
 AudioSys.update(frameDt,player.inCar?cls.speed:0,player.wanted,drifting);
 renderer.render(scene,camera);}
document.addEventListener('visibilitychange',()=>{last=performance.now()/1000;acc=0;saveBest();saveV4();});
addEventListener('beforeunload',()=>{saveBest();saveV4();});
$('loading').style.display='none';
requestAnimationFrame(frame);
// test hooks
window.__matchy3d={player,cls,traffic,police,sparks,peds,v4,startGame,newMission,addWanted,respawn,enterCar,exitCar,scene,camera,renderer,
 startChaos,togglePhone,districtAt,storyStage,heatMult,saveV4,applyDayNight,
 set tod(v){tod=v;applyDayNight();},get tod(){return tod},
 get chaos(){return chaos},get storyIdx(){return storyIdx},
 get mission(){return mission},get state(){return state}};
