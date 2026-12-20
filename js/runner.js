// MATCHY: LAST SPARK RUN — 3-lane endless runner (Subway-style, Matchy world)
// Built from docs/ai-council-runner/*.md (ChatGPT/Claude/DeepSeek/Gemini/Grok/Kimi/Mistral).
// Player stays near z=0; the world streams toward the camera. Pooled everything.
import * as THREE from './vendor/three.module.min.js';

// ---------- pure logic (unit-testable in Node) ----------
export const LANES = [-2.3, 0, 2.3];
export const speedAt = t => 13 + (33 - 13) * (1 - Math.exp(-t / 90)); // asymptotic 13→33
export const rowGap = speed => Math.max(15, speed * 0.58);
export function mulberry32(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
export const dailySeed = (d=new Date()) => (d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate())>>>0;
// Pattern rows: each cell null|'low'|'high'|'train'|'ramp'. Fair = at least one lane
// passable (empty, jumpable low, slidable high, or ramp) — never 3 trains.
export const PATTERNS = [
  [null,null,'low'],[null,'low',null],['low',null,null],
  [null,null,'high'],['high',null,null],[null,'high',null],
  ['train',null,null],[null,null,'train'],[null,'train',null],
  ['train',null,'low'],['low',null,'train'],['train','high',null],
  [null,'train','low'],['high','train',null],['low','train','high'],
  ['train',null,'train'],['low','low',null],[null,'low','low'],
  ['high','high',null],[null,'high','high'],['low',null,'high'],
  ['train','ramp',null],[null,'ramp','train'],['ramp',null,'train'],
  ['train','low','train'],['train','high','train'],
];
export function patternFair(p){return p.some(c=>c!=='train');}
export function pickPattern(rng,diff){
  const pool=PATTERNS.filter((p,i)=>diff>0.25||i<14);
  for(let k=0;k<8;k++){const p=pool[Math.floor(rng()*pool.length)];if(patternFair(p))return p;}
  return [null,'low',null];
}
export const ZONES=[
 {id:'neon',icon:'🌆',name:{en:'NEON RUSH',fa:'نئون راش'},sky:0x1b0f3d,fog:0x241254,ground:0x2a2150,rail:0x8f9bb3,accent:0xff2a85,accent2:0x00f0ff,prop:0x3a2a6e,sign:'MATCHY'},
 {id:'bazaar',icon:'🕌',name:{en:'BAZAAR BLITZ',fa:'بازار بلیتز'},sky:0x3d1a08,fog:0x5a2c10,ground:0x6e4520,rail:0xc9a86a,accent:0xffb02e,accent2:0x1fd6c1,prop:0x8a5a2b,sign:'بازار'},
 {id:'block',icon:'🧱',name:{en:'BLOCKVERSE',fa:'بلاک‌ورس'},sky:0x87c7e8,fog:0xa8d8f0,ground:0x5da24a,rail:0x7a7a7a,accent:0xffd23e,accent2:0x3ecf4e,prop:0x8a6a42,sign:'BLOCKY'},
 {id:'frost',icon:'❄️',name:{en:'FROSTBITE EXPRESS',fa:'قطار یخ‌زده'},sky:0x0d1e3d,fog:0x1a3260,ground:0xdfeaf5,rail:0x9fb6c9,accent:0x7dd8ff,accent2:0xffffff,prop:0x2a5a4a,sign:'FROST'},
 {id:'multi',icon:'🌀',name:{en:'LAST DIMENSION',fa:'بُعد آخر'},sky:0x2d0530,fog:0x450a4a,ground:0x3d1450,rail:0xd8b0ff,accent:0xc44dff,accent2:0xff5da2,prop:0x571f6e,sign:'?!?!'},
];
export const SKINS=[
 {id:'classic',icon:'🔥',cost:0,name:{en:'Classic Matchy',fa:'مچی کلاسیک'},head:'#e62e2d',stick:'#d8b07a',hat:'#16161c',shoe:'#7a4a21'},
 {id:'ember',icon:'🌑',cost:400,name:{en:'Ember Knight',fa:'شوالیه اخگر'},head:'#2a2a33',stick:'#8a8a96',hat:'#e62e2d',shoe:'#16161c'},
 {id:'glitch',icon:'👾',cost:700,name:{en:'Glitch',fa:'گلیچ'},head:'#00d8e6',stick:'#b0f4ff',hat:'#ff2a85',shoe:'#5a2ae6'},
 {id:'royal',icon:'👑',cost:1200,name:{en:'Shah Matchy',fa:'شاه مچی'},head:'#ffb02e',stick:'#f0d8a0',hat:'#1fd6c1',shoe:'#8a1a5a'},
 {id:'frost',icon:'❄️',cost:900,name:{en:'Frostbite',fa:'یخ‌زده'},head:'#bfe8ff',stick:'#eaf6ff',hat:'#2a6ae6',shoe:'#123a6e'},
];
export const MISSION_DEFS=[
 {id:'sparks',icon:'✦',goal:150,reward:120,text:{en:'Collect 150 sparks',fa:'۱۵۰ جرقه جمع کن'}},
 {id:'dist',icon:'🏃',goal:1500,reward:150,text:{en:'Run 1,500m total',fa:'مجموع ۱۵۰۰ متر بدو'}},
 {id:'near',icon:'😱',goal:12,reward:160,text:{en:'12 TOO CLOSE near-misses',fa:'۱۲ بار نزدیک بود بمیری'}},
 {id:'jump',icon:'⬆',goal:40,reward:100,text:{en:'Jump 40 times',fa:'۴۰ بار بپر'}},
 {id:'slide',icon:'⬇',goal:25,reward:100,text:{en:'Slide 25 times',fa:'۲۵ بار سر بخور'}},
 {id:'power',icon:'⚡',goal:6,reward:180,text:{en:'Grab 6 power-ups',fa:'۶ پاورآپ بگیر'}},
 {id:'zone',icon:'🌀',goal:4,reward:200,text:{en:'Cross 4 zone portals',fa:'از ۴ پورتال رد شو'}},
 {id:'score',icon:'🏆',goal:8000,reward:220,text:{en:'Score 8,000 in one run',fa:'تو یه ران ۸۰۰۰ امتیاز بگیر'}},
 {id:'roof',icon:'🚆',goal:300,reward:190,text:{en:'Roof-run 300m on trains',fa:'۳۰۰ متر روی قطار بدو'}},
];
const I18N={
 en:{tagline:"Run the rails. Dodge the trains. Don't get grabbed.",play:'▶ RUN!',daily:'📅 DAILY RUN',shop:'🛒 SHOP',missions:'🎯 MISSIONS',
  best:(s,d)=>`🏆 Best ${s} · ${d}m`,bank:(b,k)=>`✦ ${b} sparks banked · 🗝️ ${k} revive keys`,
  shopTitle:'Upgrades & Skins',missionsTitle:'Mission Board',pauseTitle:'Paused',pauseText:'The Hand waits. Impatiently.',
  resume:'▶ Resume',restart:'↻ Restart',menu:'🏠 Menu',again:'🔥 Run again',share:'🖼 Share card',back:'↩ Back',
  revive:k=>`🗝️ Revive (${k} keys)`,tooClose:'TOO CLOSE!',hot:'HOT STREAK!',overheat:'🔥 OVERHEAT SMASH!',
  candy:'🍬 SPARK RIVER!',portal:z=>`🌀 ${z}`,slamWarn:'✋ FINGER SLAM!',stumble:'STUMBLE!',shieldSave:'🎩 HAT SHIELD!',
  dragonSave:'🐲 DRAGON RESCUE!',missionDone:(t,r)=>`🎯 ${t}  +✦${r}`,
  deaths:[['GRABBED!','The Hand got him!','Five fingers. Zero mercy.'],['PANCAKE!','Flat Matchy.','He is now a bookmark.'],
   ['SOGGY!','Extinguished!','Somewhere, a candle laughs.'],['CONFETTI!','Pop!','Matchy has left the chat.'],
   ['TOAST!','Extra crispy.','The rails send their regards.']],
  final:(s,d,sp,nm)=>`Score <b>${s}</b><br>Distance <b>${d}m</b> · Sparks <b>✦${sp}</b><br>Near-misses <b>${nm}</b>`,
  upMagnet:'Magnet+',upMagnetD:'Magnet lasts longer',upShield:'Hat Shield',upShieldD:'Start each run shielded',
  upScore:'Score+',upScoreD:'+25% score per level',buyKey:'Revive Key',buyKeyD:'One second chance per run',
  lv:l=>`Lv.${l}`,max:'MAX',owned:'OWNED',equip:'EQUIP',equipped:'EQUIPPED ✓',cost:c=>`✦ ${c}`,
  hint:'⬅➡ / swipe lane · ⬆ jump · ⬇ slide · P pause · M mute'},
 fa:{tagline:'روی ریل بدو، از قطار جاخالی بده، گیر نیفت!',play:'▶ بدو!',daily:'📅 ران روزانه',shop:'🛒 فروشگاه',missions:'🎯 مأموریت‌ها',
  best:(s,d)=>`🏆 بهترین ${s} · ${d} متر`,bank:(b,k)=>`✦ ${b} جرقه ذخیره · 🗝️ ${k} کلید احیا`,
  shopTitle:'آپگرید و اسکین',missionsTitle:'تابلوی مأموریت',pauseTitle:'مکث',pauseText:'دست غول‌پیکر منتظره. بی‌صبرانه.',
  resume:'▶ ادامه',restart:'↻ از اول',menu:'🏠 منو',again:'🔥 دوباره بدو',share:'🖼 کارت اشتراک',back:'↩ برگرد',
  revive:k=>`🗝️ احیا (${k} کلید)`,tooClose:'نزدیک بود!',hot:'داغ شد!',overheat:'🔥 انفجار حرارتی!',
  candy:'🍬 رودخانه جرقه!',portal:z=>`🌀 ${z}`,slamWarn:'✋ انگشت می‌کوبه!',stumble:'سکندری!',shieldSave:'🎩 سپر کلاه!',
  dragonSave:'🐲 نجات اژدها!',missionDone:(t,r)=>`🎯 ${t}  +✦${r}`,
  deaths:[['گرفته شد!','دست غول‌پیکر گرفتش!','پنج انگشت، صفر رحم.'],['پنکیک شد!','مچی تخت شد.','الان بوک‌مارکه.'],
   ['خیس شد!','خاموش شد!','یه جایی یه شمع داره می‌خنده.'],['کانفتی!','پُف!','مچی از چت رفت.'],
   ['برشته شد!','خیلی کریسپی.','ریل‌ها سلام می‌رسونن.']],
  final:(s,d,sp,nm)=>`امتیاز <b>${s}</b><br>مسافت <b>${d} متر</b> · جرقه <b>✦${sp}</b><br>نزدیک‌به‌مرگ <b>${nm}</b>`,
  upMagnet:'آهنربا+',upMagnetD:'آهنربا بیشتر می‌مونه',upShield:'سپر کلاه',upShieldD:'هر ران با سپر شروع کن',
  upScore:'امتیاز+',upScoreD:'هر سطح +۲۵٪ امتیاز',buyKey:'کلید احیا',buyKeyD:'یه شانس دوم تو هر ران',
  lv:l=>`سطح ${l}`,max:'MAX',owned:'خریده شده',equip:'بپوش',equipped:'پوشیده ✓',cost:c=>`✦ ${c}`,
  hint:'⬅➡ / سوایپ · ⬆ پرش · ⬇ سر خوردن · P مکث · M صدا'},
};

// ---------- save ----------
const SAVE_KEY='matchyRunner.v1';
function defaultSave(){return{best:0,bestDist:0,bank:0,keys:1,lang:'en',muted:false,skin:'classic',ownedSkins:['classic'],
 up:{magnet:0,shield:0,score:0},missions:[0,1,2].map(i=>({def:i,prog:0})),missionCursor:3,dailyBest:{}};}
function loadSave(){try{const s=JSON.parse(localStorage.getItem(SAVE_KEY));if(s&&s.up)return Object.assign(defaultSave(),s);}catch(e){}return defaultSave();}

if(typeof document!=='undefined') init();

function init(){
const $=id=>document.getElementById(id);
const save=loadSave();
const persist=()=>{try{localStorage.setItem(SAVE_KEY,JSON.stringify(save));}catch(e){}};
const L=()=>I18N[save.lang]||I18N.en;
const fa=()=>save.lang==='fa';

// ---------- audio: procedural layered runner groove ----------
const AudioSys={ctx:null,master:null,step:0,nextT:0,
 init(){if(this.ctx)return;try{this.ctx=new(window.AudioContext||window.webkitAudioContext)();
  this.master=this.ctx.createGain();this.master.gain.value=save.muted?0:0.5;
  const comp=this.ctx.createDynamicsCompressor();this.master.connect(comp);comp.connect(this.ctx.destination);
  this.nextT=this.ctx.currentTime+0.1;}catch(e){}},
 resume(){if(this.ctx&&this.ctx.state==='suspended')this.ctx.resume();},
 setMuted(m){if(this.master)this.master.gain.value=m?0:0.5;},
 tone(f,dur,type='sine',vol=0.15,slideTo=null,when=0){if(!this.ctx)return;const t=this.ctx.currentTime+when;
  const o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);
  if(slideTo)o.frequency.exponentialRampToValueAtTime(Math.max(30,slideTo),t+dur);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);
  o.connect(g);g.connect(this.master);o.start(t);o.stop(t+dur+0.02);},
 noise(dur,vol=0.12,freq=1200,when=0){if(!this.ctx)return;const t=this.ctx.currentTime+when;
  const len=Math.max(1,this.ctx.sampleRate*dur|0),buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate);
  const d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
  const src=this.ctx.createBufferSource();src.buffer=buf;
  const f=this.ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=freq;f.Q.value=0.8;
  const g=this.ctx.createGain();g.gain.value=vol;src.connect(f);f.connect(g);g.connect(this.master);src.start(t);},
 coin(combo){const scale=[523,587,659,784,880,1047,1175,1319];this.tone(scale[Math.min(combo,7)],0.14,'triangle',0.14);},
 whoosh(){this.noise(0.18,0.16,900);},jump(){this.tone(300,0.18,'sine',0.12,640);},
 slide(){this.noise(0.25,0.1,500);},crash(){this.noise(0.4,0.3,300);this.tone(120,0.4,'sawtooth',0.2,40);},
 stumble(){this.tone(220,0.2,'square',0.12,110);},power(){[660,880,1100,1320].forEach((f,i)=>this.tone(f,0.16,'triangle',0.14,null,i*0.06));},
 slam(){this.noise(0.3,0.32,180);this.tone(70,0.35,'sine',0.3,35);},
 // 16th-note scheduler; layers unlock with speed (Mistral council note)
 tick(speed,playing){if(!this.ctx||!playing)return;const bpm=116+Math.min(36,(speed-13)*1.8);
  const spb=60/bpm/4;
  while(this.nextT<this.ctx.currentTime+0.14){const s=this.step%16,dt=Math.max(0,this.nextT-this.ctx.currentTime);
   if(s%4===0)this.tone(120,0.12,'sine',0.32,45,dt);                       // kick
   if(speed>=16&&s%2===0)this.noise(0.04,0.05,7000,dt);                    // hats
   if(s%8===4&&speed>=24)this.noise(0.12,0.13,1800,dt);                    // snare
   const bass=[55,55,65.4,49][(this.step>>4)%4];
   if(s%2===0)this.tone(bass*2,0.16,'sawtooth',0.07,null,dt);              // bass
   if(speed>=20&&s%2===1){const arp=[440,523,659,784,659,523][this.step%6];
    this.tone(arp,0.1,'square',0.035,null,dt);}                            // arp
   this.step++;this.nextT+=spb;}}
};

// ---------- renderer / scene ----------
const canvas=$('gl');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
let dpr=Math.min(devicePixelRatio||1,2);renderer.setPixelRatio(dpr);
const scene=new THREE.Scene();scene.background=new THREE.Color(ZONES[0].sky);
scene.fog=new THREE.Fog(ZONES[0].fog,42,150);
const camera=new THREE.PerspectiveCamera(60,1,0.1,320);
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();
scene.add(new THREE.HemisphereLight(0xcfe4ff,0x33224d,1.05));
const sun=new THREE.DirectionalLight(0xffe9c4,1.7);sun.position.set(6,14,6);scene.add(sun);
const glowLight=new THREE.PointLight(0xff8a3d,18,16);scene.add(glowLight);

// world-curve shader (Gemini/Claude): bends far geometry sideways, uniform shared
const curveU={value:0.0016};
function mat(color,opts={}){const m=new THREE.MeshLambertMaterial({color,...opts});
 m.onBeforeCompile=sh=>{sh.uniforms.uCurve=curveU;
  sh.vertexShader='uniform float uCurve;\n'+sh.vertexShader.replace('#include <begin_vertex>',
  `#include <begin_vertex>
   vec4 wp4=modelMatrix*vec4(position,1.0);
   transformed.x+=uCurve*wp4.z*wp4.z;`);};
 return m;}
const basic=(color,opts={})=>new THREE.MeshBasicMaterial({color,...opts});

// ---------- canvas sprites: flat 2D Matchy, Giant Hand, signs, icons ----------
function makeCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')];}
function drawMatchy(ctx,skin,pose,phase){
 const W=256,H=256;ctx.clearRect(0,0,W,H);ctx.lineJoin='round';ctx.lineCap='round';
 const bob=pose==='run'?Math.sin(phase*Math.PI*2)*5:0;
 const lean=pose==='run'?0.08:pose==='jump'?-0.06:0;
 ctx.save();ctx.translate(W/2,H-14+bob);ctx.rotate(lean);
 if(pose==='slide'){ctx.rotate(-1.15);ctx.translate(0,26);}
 const ink='#14101c';ctx.strokeStyle=ink;
 const legSwing=pose==='run'?Math.sin(phase*Math.PI*2)*34:pose==='jump'?16:6;
 const armSwing=pose==='run'?Math.cos(phase*Math.PI*2)*30:pose==='jump'?-38:8;
 // legs (thin black rubber-hose) + brown shoes
 for(const s of[-1,1]){const sw=s*legSwing;
  ctx.lineWidth=11;ctx.beginPath();ctx.moveTo(0,-86);ctx.quadraticCurveTo(sw*0.6,-48,sw,-12);ctx.stroke();
  ctx.fillStyle=skin.shoe;ctx.strokeStyle=ink;ctx.lineWidth=4;
  ctx.beginPath();ctx.ellipse(sw+10,-9,20,10,0,0,Math.PI*2);ctx.fill();ctx.stroke();}
 // long wooden stick body
 ctx.fillStyle=skin.stick;ctx.strokeStyle=ink;ctx.lineWidth=5;
 ctx.beginPath();ctx.roundRect(-13,-168,26,88,10);ctx.fill();ctx.stroke();
 ctx.strokeStyle='rgba(120,80,40,.45)';ctx.lineWidth=2.5;
 ctx.beginPath();ctx.moveTo(-4,-160);ctx.lineTo(-4,-92);ctx.moveTo(5,-158);ctx.lineTo(5,-96);ctx.stroke();
 // arms + white gloves
 for(const s of[-1,1]){const sw=s*armSwing;
  ctx.strokeStyle=ink;ctx.lineWidth=10;ctx.beginPath();
  ctx.moveTo(s*10,-150);ctx.quadraticCurveTo(s*44,-132+sw*0.4,s*52,-108+sw);ctx.stroke();
  ctx.fillStyle='#fff';ctx.lineWidth=4;ctx.beginPath();
  ctx.ellipse(s*56,-104+sw,15,13,s*0.4,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(s*50,-114+sw);ctx.lineTo(s*62,-118+sw);ctx.stroke();}
 // round red head (not oversized)
 ctx.fillStyle=skin.head;ctx.strokeStyle=ink;ctx.lineWidth=5;
 ctx.beginPath();ctx.arc(0,-196,34,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.fillStyle='rgba(255,255,255,.35)';ctx.beginPath();ctx.ellipse(-12,-210,11,7,-0.6,0,Math.PI*2);ctx.fill();
 // face: big pie eyes + grin (looking back at the Hand, scared-funny)
 for(const s of[-1,1]){ctx.fillStyle='#fff';ctx.strokeStyle=ink;ctx.lineWidth=3.5;
  ctx.beginPath();ctx.ellipse(s*12,-202,9.5,13,0,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle=ink;ctx.beginPath();ctx.arc(s*12+3,-198,4,0,Math.PI*2);ctx.fill();}
 ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.beginPath();
 if(pose==='slide'||pose==='jump'){ctx.fillStyle='#fff';ctx.ellipse(0,-176,10,8,0,0,Math.PI*2);ctx.fill();ctx.stroke();}
 else{ctx.arc(0,-186,15,0.15*Math.PI,0.85*Math.PI);ctx.stroke();}
 // tilted black bowler hat
 ctx.save();ctx.translate(6,-228);ctx.rotate(0.22+(pose==='run'?Math.sin(phase*Math.PI*2)*0.05:0));
 ctx.fillStyle=skin.hat;ctx.strokeStyle=ink;ctx.lineWidth=4;
 ctx.beginPath();ctx.ellipse(0,4,36,9,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.beginPath();ctx.roundRect(-21,-26,42,32,9);ctx.fill();ctx.stroke();
 ctx.fillStyle='#ff2a85';ctx.fillRect(-21,-8,42,7);ctx.restore();
 // flame on top
 const fl=1+Math.sin(phase*Math.PI*4)*0.14;
 ctx.save();ctx.translate(-16,-238);ctx.scale(1,fl);
 const grad=ctx.createLinearGradient(0,0,0,-34);grad.addColorStop(0,'#ff7a45');grad.addColorStop(0.6,'#ffb02e');grad.addColorStop(1,'#fff3b0');
 ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(0,2);
 ctx.quadraticCurveTo(13,-12,4,-34);ctx.quadraticCurveTo(-2,-20,-9,-26);
 ctx.quadraticCurveTo(-13,-10,0,2);ctx.fill();ctx.restore();
 ctx.restore();
}
let matchyFrames={};
function buildMatchyFrames(){const skin=SKINS.find(s=>s.id===save.skin)||SKINS[0];matchyFrames={};
 for(const pose of['run','jump','slide']){matchyFrames[pose]=[];
  const n=pose==='run'?8:2;
  for(let i=0;i<n;i++){const[c,x]=makeCanvas(256,256);drawMatchy(x,skin,pose,i/n);
   const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;matchyFrames[pose].push(t);}}}
buildMatchyFrames();
const matchyMat=new THREE.MeshBasicMaterial({map:matchyFrames.run[0],transparent:true,alphaTest:0.08,side:THREE.DoubleSide});
const matchy=new THREE.Mesh(new THREE.PlaneGeometry(1.75,1.75),matchyMat);
matchy.position.y=0.9;scene.add(matchy);
const blob=new THREE.Mesh(new THREE.CircleGeometry(0.55,20),
 new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0.42,depthWrite:false}));
blob.rotation.x=-Math.PI/2;blob.position.y=0.03;scene.add(blob);
// flame trail glow sprite
function glowTexture(inner,outer){const[c,x]=makeCanvas(128,128);
 const g=x.createRadialGradient(64,64,4,64,64,62);g.addColorStop(0,inner);g.addColorStop(1,outer);
 x.fillStyle=g;x.fillRect(0,0,128,128);const t=new THREE.CanvasTexture(c);return t;}
const glowTex=glowTexture('rgba(255,220,140,1)','rgba(255,110,40,0)');
const flameGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,transparent:true,opacity:0.85,depthWrite:false}));
flameGlow.scale.set(1.7,1.7,1);scene.add(flameGlow);

function drawHand(ctx){const W=320,H=320;ctx.clearRect(0,0,W,H);ctx.lineJoin='round';
 ctx.translate(160,310);const ink='#14101c';
 // wrist / cuff
 ctx.fillStyle='#fff';ctx.strokeStyle=ink;ctx.lineWidth=7;
 ctx.beginPath();ctx.roundRect(-52,-86,104,92,16);ctx.fill();ctx.stroke();
 ctx.fillStyle='#ff2a85';ctx.fillRect(-52,-86,104,20);
 // palm
 ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(0,-128,86,74,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 // four fingers reaching (rubber-hose white glove)
 const fingers=[[-64,-196,-0.28,86],[-22,-222,-0.08,104],[22,-222,0.08,104],[64,-196,0.28,84]];
 for(const[fx,fy,rot,len]of fingers){ctx.save();ctx.translate(fx,fy+40);ctx.rotate(rot);
  ctx.fillStyle='#fff';ctx.strokeStyle=ink;ctx.lineWidth=7;
  ctx.beginPath();ctx.roundRect(-19,-len,38,len+34,19);ctx.fill();ctx.stroke();
  ctx.strokeStyle='rgba(20,16,28,.35)';ctx.lineWidth=3.5;
  ctx.beginPath();ctx.moveTo(-14,-len+30);ctx.lineTo(14,-len+30);ctx.stroke();ctx.restore();}
 // thumb
 ctx.save();ctx.translate(-88,-118);ctx.rotate(-0.85);ctx.fillStyle='#fff';ctx.strokeStyle=ink;ctx.lineWidth=7;
 ctx.beginPath();ctx.roundRect(-18,-72,36,86,18);ctx.fill();ctx.stroke();ctx.restore();
 // palm lines
 ctx.strokeStyle='rgba(20,16,28,.4)';ctx.lineWidth=4;
 ctx.beginPath();ctx.arc(-8,-116,44,0.2,2.4);ctx.stroke();
 ctx.beginPath();ctx.moveTo(-46,-158);ctx.quadraticCurveTo(0,-138,48,-160);ctx.stroke();
 // angry eyes on the glove (cartoon menace)
 for(const s of[-1,1]){ctx.fillStyle='#fff';ctx.strokeStyle=ink;ctx.lineWidth=4;
  ctx.beginPath();ctx.ellipse(s*30,-146,15,18,0,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle=ink;ctx.beginPath();ctx.arc(s*30,-140,6,0,Math.PI*2);ctx.fill();
  ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(s*48,-176);ctx.lineTo(s*14,-162);ctx.stroke();}
}
const[handC,handX]=makeCanvas(320,320);drawHand(handX);
const handTex=new THREE.CanvasTexture(handC);handTex.colorSpace=THREE.SRGBColorSpace;
const hand=new THREE.Mesh(new THREE.PlaneGeometry(3.4,3.4),
 new THREE.MeshBasicMaterial({map:handTex,transparent:true,alphaTest:0.08,side:THREE.DoubleSide}));
scene.add(hand);
// slam finger (3D white capsule-ish) + telegraph ring
const finger=new THREE.Group();
const fingerMesh=new THREE.Mesh(new THREE.CapsuleGeometry(0.55,2.6,6,14),mat(0xffffff));
fingerMesh.position.y=1.9;finger.add(fingerMesh);
const fingerRing=new THREE.Mesh(new THREE.RingGeometry(0.75,1.05,28),
 new THREE.MeshBasicMaterial({color:0xff2a3e,transparent:true,opacity:0.85,side:THREE.DoubleSide,depthWrite:false}));
fingerRing.rotation.x=-Math.PI/2;fingerRing.position.y=0.06;finger.add(fingerRing);
finger.visible=false;scene.add(finger);

function textSprite(text,fg='#fff',bg=null,scale=1){const[c,x]=makeCanvas(512,160);
 if(bg){x.fillStyle=bg;x.beginPath();x.roundRect(6,18,500,124,26);x.fill();
  x.strokeStyle=fg;x.lineWidth=6;x.stroke();}
 x.fillStyle=fg;x.font='1000 74px system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';
 x.shadowColor='rgba(0,0,0,.7)';x.shadowBlur=8;x.fillText(text,256,84);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false}));
 s.scale.set(7*scale,2.2*scale,1);return s;}
const POWER_DEFS={
 magnet:{icon:'🧲',color:0xff2a3e},shield:{icon:'🎩',color:0xffd23e},rocket:{icon:'🚀',color:0xff7a45},
 x2:{icon:'×2',color:0x00f0ff},doubler:{icon:'✦✦',color:0xffe97a},dragon:{icon:'🐲',color:0x3ecf4e},
 smash:{icon:'💥',color:0xc44dff}};
function iconTexture(icon,color){const[c,x]=makeCanvas(160,160);
 x.fillStyle='rgba(10,6,30,.82)';x.beginPath();x.arc(80,80,72,0,Math.PI*2);x.fill();
 x.strokeStyle=color;x.lineWidth=9;x.stroke();
 x.font='1000 74px system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';
 x.fillStyle='#fff';x.fillText(icon,80,86);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}

// ---------- track & scenery (pooled, recycled) ----------
const TRACK_LEN=170;
const groundMat=mat(ZONES[0].ground),railMat=mat(ZONES[0].rail),sleeperMat=mat(0x4a3421),
 propMat=mat(ZONES[0].prop),accentMat=mat(ZONES[0].accent),accent2Mat=mat(ZONES[0].accent2),
 trunkMat=mat(0x5a3d22),leafMat=mat(0x2a7a4a),whiteMat=mat(0xf4f6ff);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(46,TRACK_LEN),groundMat);
ground.rotation.x=-Math.PI/2;ground.position.z=-TRACK_LEN/2+14;scene.add(ground);
const bed=new THREE.Mesh(new THREE.BoxGeometry(9.6,0.22,TRACK_LEN),mat(0x3a3350));
bed.position.set(0,-0.11,-TRACK_LEN/2+14);scene.add(bed);
for(const lx of LANES)for(const off of[-0.72,0.72]){
 const rail=new THREE.Mesh(new THREE.BoxGeometry(0.13,0.14,TRACK_LEN),railMat);
 rail.position.set(lx+off,0.07,-TRACK_LEN/2+14);scene.add(rail);}
const sleepers=[];
{const geo=new THREE.BoxGeometry(8.6,0.09,0.55);
 for(let i=0;i<64;i++){const s=new THREE.Mesh(geo,sleeperMat);s.position.set(0,0.02,12-i*2.6);scene.add(s);sleepers.push(s);}}
// side props: buildings/arches/pines/cubes/lamps — recolored per zone
const props=[];
function makeProp(side){const g=new THREE.Group();
 const bld=new THREE.Mesh(new THREE.BoxGeometry(4.5,9,4.5),propMat);bld.position.y=4.5;g.add(bld);
 const roof=new THREE.Mesh(new THREE.ConeGeometry(3.6,2.4,4),accentMat);roof.position.y=10.2;roof.rotation.y=Math.PI/4;g.add(roof);
 const winMat=basic(0xffe9a8);
 for(let r=0;r<3;r++)for(let cI=0;cI<2;cI++){const w=new THREE.Mesh(new THREE.PlaneGeometry(0.8,1.1),winMat);
  w.position.set(-side*2.26,2.6+r*2.6,-1.1+cI*2.2);w.rotation.y=-side*Math.PI/2;g.add(w);}
 const pine=new THREE.Group();
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.3,1.4,7),trunkMat);trunk.position.y=0.7;pine.add(trunk);
 for(let i=0;i<3;i++){const cone=new THREE.Mesh(new THREE.ConeGeometry(1.7-i*0.42,2.2,8),leafMat);
  cone.position.y=2+i*1.25;pine.add(cone);}
 const snow=new THREE.Mesh(new THREE.ConeGeometry(0.55,0.9,8),whiteMat);snow.position.y=5.1;pine.add(snow);
 pine.visible=false;g.add(pine);
 const cube=new THREE.Mesh(new THREE.BoxGeometry(3.4,3.4,3.4),mat(0x8a6a42));
 cube.position.y=1.7;cube.visible=false;g.add(cube);
 const lamp=new THREE.Group();
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,4.6,6),railMat);pole.position.y=2.3;lamp.add(pole);
 const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.34,10,10),basic(0xffd9a0));bulb.position.y=4.7;lamp.add(bulb);
 const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,transparent:true,opacity:0.55,depthWrite:false}));
 halo.scale.set(2.4,2.4,1);halo.position.y=4.7;lamp.add(halo);
 lamp.position.x=-side*2.6;g.add(lamp);
 g.userData={bld,roof,pine,cube,side};
 scene.add(g);return g;}
for(let i=0;i<30;i++){const side=i%2?1:-1;const p=makeProp(side);
 p.position.set(side*(9.5+((i*37)%5)),0,12-Math.floor(i/2)*11.5);props.push(p);}
// overhead sign gantries with zone text
const gantries=[];
for(let i=0;i<5;i++){const g=new THREE.Group();
 for(const s of[-1,1]){const post=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.16,6.4,8),railMat);
  post.position.set(s*5.4,3.2,0);g.add(post);}
 const beam=new THREE.Mesh(new THREE.BoxGeometry(11.4,0.5,0.4),accentMat);beam.position.y=6.3;g.add(beam);
 const sign=textSprite(ZONES[0].sign,'#ffffff','rgba(10,6,30,.85)',1.15);sign.position.y=5.1;g.add(sign);
 g.userData.sign=sign;g.position.z=-20-i*34;scene.add(g);gantries.push(g);}
// stars + moon
{const n=420,pos=new Float32Array(n*3);
 for(let i=0;i<n;i++){pos[i*3]=(Math.random()-0.5)*260;pos[i*3+1]=24+Math.random()*70;pos[i*3+2]=-60-Math.random()*160;}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
 scene.add(new THREE.Points(geo,new THREE.PointsMaterial({color:0xffffff,size:0.55,transparent:true,opacity:0.85,fog:false})));}
const moon=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture('rgba(255,248,220,1)','rgba(255,240,200,0)'),transparent:true,fog:false,depthWrite:false}));
moon.scale.set(26,26,1);moon.position.set(-34,38,-170);scene.add(moon);
// portal ring for zone transitions
const portal=new THREE.Group();
const portalRing=new THREE.Mesh(new THREE.TorusGeometry(5.6,0.42,12,44),
 new THREE.MeshBasicMaterial({color:0xc44dff,transparent:true,opacity:0.95}));
portal.add(portalRing);
const portalDisc=new THREE.Mesh(new THREE.CircleGeometry(5.3,40),
 new THREE.MeshBasicMaterial({color:0x8a2ae6,transparent:true,opacity:0.3,side:THREE.DoubleSide,depthWrite:false}));
portal.add(portalDisc);portal.position.set(0,3.4,-999);portal.visible=false;scene.add(portal);

// ---------- obstacles (pooled) ----------
function stripedTexture(c1,c2){const[c,x]=makeCanvas(128,128);
 x.fillStyle=c1;x.fillRect(0,0,128,128);x.fillStyle=c2;
 for(let i=-2;i<6;i++){x.save();x.translate(i*36,0);x.rotate(0.6);x.fillRect(0,-40,18,220);x.restore();}
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;return t;}
const lowMat=new THREE.MeshLambertMaterial({map:stripedTexture('#ffb02e','#16161c')});
const highMat=new THREE.MeshLambertMaterial({map:stripedTexture('#00b8d8','#0b2a3d')});
const trainMats=[0xe62e4d,0x2a6ae6,0x1fae8a,0xff8a2a,0x8a2ae6].map(c=>mat(c));
const trainRoofMat=mat(0x3a3f4d),trainGlassMat=basic(0xbfe8ff);
function makeObstacle(type){const g=new THREE.Group();g.userData={type,active:false,lane:1,len:1,passed:false,hitDone:false};
 if(type==='low'){const bar=new THREE.Mesh(new THREE.BoxGeometry(2.05,0.72,0.4),lowMat);bar.position.y=0.55;g.add(bar);
  for(const s of[-1,1]){const leg=new THREE.Mesh(new THREE.BoxGeometry(0.16,0.6,0.16),railMat);
   leg.position.set(s*0.85,0.3,0);g.add(leg);}
  const arrow=textSprite('⬆','#ffb02e',null,0.42);arrow.position.y=1.45;g.add(arrow);g.userData.len=0.7;}
 else if(type==='high'){const bar=new THREE.Mesh(new THREE.BoxGeometry(2.05,1.5,0.4),highMat);bar.position.y=1.95;g.add(bar);
  for(const s of[-1,1]){const post=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,2.7,6),railMat);
   post.position.set(s*1.05,1.35,0);g.add(post);}
  const arrow=textSprite('⬇','#00e0ff',null,0.42);arrow.position.y=3.15;g.add(arrow);g.userData.len=0.7;}
 else if(type==='ramp'){const geo=new THREE.BufferGeometry();
  const v=new Float32Array([-1,0,1.6, 1,0,1.6, 1,0,-1.6, -1,0,-1.6, -1,1.5,-1.6, 1,1.5,-1.6]);
  const idx=[0,1,5,0,5,4, 0,4,3, 1,2,5, 3,4,5,3,5,2, 0,3,2,0,2,1];
  geo.setAttribute('position',new THREE.BufferAttribute(v,3));geo.setIndex(idx);geo.computeVertexNormals();
  const wedge=new THREE.Mesh(geo,mat(0xffd23e));g.add(wedge);
  const arrow=textSprite('🚀','#ffd23e',null,0.42);arrow.position.y=2.3;g.add(arrow);g.userData.len=3.2;}
 else{ // train: body scaled by len, front face toward camera (+z end)
  const body=new THREE.Mesh(new THREE.BoxGeometry(2.15,2.9,1),trainMats[0]);body.position.y=1.75;g.add(body);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(2.3,0.28,1),trainRoofMat);roof.position.y=3.32;g.add(roof);
  const nose=new THREE.Mesh(new THREE.BoxGeometry(2.2,2.95,0.5),trainMats[0]);g.add(nose);
  const shield=new THREE.Mesh(new THREE.PlaneGeometry(1.7,1.0),trainGlassMat);g.add(shield);
  const lampL=new THREE.Mesh(new THREE.CircleGeometry(0.24,14),basic(0xfff3b0));g.add(lampL);
  const lampR=lampL.clone();g.add(lampR);
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,transparent:true,opacity:0.7,depthWrite:false}));
  halo.scale.set(3.2,2.2,1);g.add(halo);
  const stripe=new THREE.Mesh(new THREE.BoxGeometry(2.22,0.4,1),basic(0xffffff));stripe.position.y=1.05;g.add(stripe);
  const wins=[];
  for(let i=0;i<7;i++){const w=new THREE.Mesh(new THREE.PlaneGeometry(0.02,0.85),trainGlassMat);g.add(w);wins.push(w);}
  Object.assign(g.userData,{body,roof,nose,shield,lampL,lampR,halo,stripe,wins});}
 g.visible=false;scene.add(g);return g;}
const obstaclePool={low:[],high:[],ramp:[],train:[]};
for(let i=0;i<14;i++)obstaclePool.low.push(makeObstacle('low'));
for(let i=0;i<12;i++)obstaclePool.high.push(makeObstacle('high'));
for(let i=0;i<6;i++)obstaclePool.ramp.push(makeObstacle('ramp'));
for(let i=0;i<10;i++)obstaclePool.train.push(makeObstacle('train'));
const obstacles=[];
function spawnObstacle(type,lane,z,len=16){
 const o=obstaclePool[type].find(o=>!o.userData.active);if(!o)return null;
 const u=o.userData;u.active=true;u.lane=lane;u.passed=false;u.hitDone=false;u.smashed=false;
 o.visible=true;o.position.set(LANES[lane],0,z);o.rotation.set(0,0,0);o.scale.set(1,1,1);
 if(type==='train'){u.len=len;const m=trainMats[Math.floor(rng()*trainMats.length)];
  u.body.material=m;u.nose.material=m;
  u.body.scale.z=len;u.roof.scale.z=len;u.stripe.scale.z=len;
  u.nose.position.set(0,1.75,len/2);u.shield.position.set(0,2.35,len/2+0.26);
  u.lampL.position.set(-0.68,1.35,len/2+0.26);u.lampR.position.set(0.68,1.35,len/2+0.26);
  u.halo.position.set(0,1.6,len/2+0.5);
  u.wins.forEach((w,i)=>{w.scale.set(len/8.5/0.02,1,1);
   w.position.set(1.09,2.3,-len/2+len*(i+0.5)/7);w.rotation.y=Math.PI/2;});
 }else u.len=o.userData.len;
 obstacles.push(o);return o;}
// sparks + powerups pools
const sparkPool=[];
{const geo=new THREE.OctahedronGeometry(0.34);
 const m=new THREE.MeshBasicMaterial({color:0xffd23e});
 for(let i=0;i<90;i++){const s=new THREE.Mesh(geo,m);s.visible=false;
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,transparent:true,opacity:0.65,depthWrite:false}));
  halo.scale.set(1.25,1.25,1);s.add(halo);s.userData={active:false,vx:0,vy:0,vz:0};
  scene.add(s);sparkPool.push(s);}}
const powerPool=[];
for(let i=0;i<8;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({transparent:true,depthWrite:false}));
 s.scale.set(1.5,1.5,1);s.visible=false;s.userData={active:false,kind:null,lane:1};
 scene.add(s);powerPool.push(s);}
const powerTextures={};for(const k in POWER_DEFS)
 powerTextures[k]=iconTexture(POWER_DEFS[k].icon,'#'+POWER_DEFS[k].color.toString(16).padStart(6,'0'));
// particles (single Points pool)
const PMAX=420,pPos=new Float32Array(PMAX*3),pVel=new Float32Array(PMAX*3),pLife=new Float32Array(PMAX);
const pGeo=new THREE.BufferGeometry();pGeo.setAttribute('position',new THREE.BufferAttribute(pPos,3));
const points=new THREE.Points(pGeo,new THREE.PointsMaterial({color:0xffd9a0,size:0.22,transparent:true,opacity:0.95,depthWrite:false}));
points.frustumCulled=false;scene.add(points);let pCursor=0;
function burst(x,y,z,n=14,spread=3.4,up=3.4){for(let i=0;i<n;i++){const j=pCursor;pCursor=(pCursor+1)%PMAX;
 pPos[j*3]=x;pPos[j*3+1]=y;pPos[j*3+2]=z;
 pVel[j*3]=(Math.random()-0.5)*spread;pVel[j*3+1]=Math.random()*up;pVel[j*3+2]=(Math.random()-0.5)*spread+2;
 pLife[j]=0.55+Math.random()*0.5;}}

// ---------- game state ----------
let rng=Math.random;
const G={state:'menu',time:0,runTime:0,dist:0,score:0,sparks:0,nearMiss:0,combo:0,comboT:0,
 lane:1,x:0,y:0,vy:0,grounded:true,slideT:0,lean:0,runPhase:0,
 speed:13,flame:25,overheatT:0,handClose:0.25,stumbles:0,invulnT:0,trauma:0,hitstop:0,
 powers:{magnet:0,shield:0,rocket:0,x2:0,doubler:0,smash:0},dragon:0,
 zoneIdx:0,zoneDist:0,nextRowZ:-46,nextCandy:52,candyT:0,slamT:20,slam:null,revived:false,
 daily:false,roofDist:0,deadT:0,deathKind:0,curveTarget:0.0016,curveT:0};
const inputBuf=[]; // {act,t}
function queueInput(act){inputBuf.push({act,t:performance.now()});if(inputBuf.length>6)inputBuf.shift();}
function applyInput(act){
 if(G.state!=='play')return;
 if(act==='left'&&G.lane>0){G.lane--;G.lean=-1;AudioSys.whoosh();}
 else if(act==='right'&&G.lane<2){G.lane++;G.lean=1;AudioSys.whoosh();}
 else if(act==='jump'){if(G.grounded){G.vy=11.2;G.grounded=false;G.slideT=0;AudioSys.jump();
   missionProgress('jump',1);burst(G.x,0.15,0.4,7,2,1.2);}
  else if(G.powers.rocket<=0&&!G.airHop){G.airHop=true;G.vy=Math.max(G.vy,5.2);}} // one air-hop assist
 else if(act==='slide'){if(!G.grounded){G.vy=Math.min(G.vy,-21);} // fast-fall
  else if(G.slideT<=0){G.slideT=0.62;AudioSys.slide();missionProgress('slide',1);}}
}
addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();
 if(['arrowleft','arrowright','arrowup','arrowdown',' '].includes(k))e.preventDefault();
 if(e.repeat)return;
 if(k==='arrowleft'||k==='a')queueInput('left');
 else if(k==='arrowright'||k==='d')queueInput('right');
 else if(k==='arrowup'||k==='w'||k===' ')queueInput('jump');
 else if(k==='arrowdown'||k==='s')queueInput('slide');
 else if(k==='p'||k==='escape')togglePause();
 else if(k==='m')toggleMute();
 else if(k==='enter'&&G.state==='menu')startRun(false);
});
// swipe on move (fire as soon as threshold crossed, re-arm for combos)
let pointer=null;
canvas.addEventListener('pointerdown',e=>{pointer={x:e.clientX,y:e.clientY,id:e.pointerId};});
canvas.addEventListener('pointermove',e=>{if(!pointer||e.pointerId!==pointer.id)return;
 const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y,th=Math.min(46,innerWidth*0.06);
 if(Math.abs(dx)>th&&Math.abs(dx)>Math.abs(dy)){queueInput(dx>0?'right':'left');pointer.x=e.clientX;pointer.y=e.clientY;}
 else if(Math.abs(dy)>th){queueInput(dy<0?'jump':'slide');pointer.x=e.clientX;pointer.y=e.clientY;}});
const endPointer=e=>{if(pointer&&e.pointerId===pointer.id)pointer=null;};
canvas.addEventListener('pointerup',endPointer);canvas.addEventListener('pointercancel',endPointer);

// ---------- spawning: fair rows, spark lines/arcs, candy, power-ups ----------
function spawnSpark(x,y,z){const s=sparkPool.find(s=>!s.userData.active);if(!s)return;
 s.userData.active=true;s.visible=true;s.position.set(x,y,z);s.userData.vx=s.userData.vy=s.userData.vz=0;}
function sparkLine(lane,z,n=6,y=0.95,arc=false){for(let i=0;i<n;i++)
 spawnSpark(LANES[lane],arc?y+Math.sin(i/(n-1)*Math.PI)*1.5:y,z-i*1.7);}
function spawnPower(lane,z){const p=powerPool.find(p=>!p.userData.active);if(!p)return;
 const kinds=Object.keys(POWER_DEFS);const kind=kinds[Math.floor(rng()*kinds.length)];
 p.userData={active:true,kind,lane};p.material.map=powerTextures[kind];p.material.needsUpdate=true;
 p.position.set(LANES[lane],1.25,z);p.visible=true;}
function spawnRow(z){
 const diff=Math.min(1,G.dist/2600);
 const pat=pickPattern(rng,diff);
 let trainLen=0;
 pat.forEach((cell,lane)=>{if(!cell)return;
  if(cell==='train'){trainLen=15+rng()*15;spawnObstacle('train',lane,z-trainLen/2,trainLen);}
  else spawnObstacle(cell,lane,z);});
 // sparks: reward the safe lane / arc over a low barrier / line on a train roof
 const safe=pat.map((c,i)=>c!=='train'?i:-1).filter(i=>i>=0);
 const r=rng();
 if(r<0.42&&safe.length){const lane=safe[Math.floor(rng()*safe.length)];
  sparkLine(lane,z+3.4,6,0.95,pat[lane]==='low');}
 else if(r<0.58){const tl=pat.indexOf('train');if(tl>=0)sparkLine(tl,z-2,8,3.95);}
 else if(r<0.7)sparkLine(Math.floor(rng()*3),z+6,5);
 if(rng()<0.055)spawnPower(safe.length?safe[Math.floor(rng()*safe.length)]:1,z-4);
 return trainLen;}
function clearWorld(){for(const o of obstacles){o.userData.active=false;o.visible=false;}obstacles.length=0;
 for(const s of sparkPool){s.userData.active=false;s.visible=false;}
 for(const p of powerPool){p.userData.active=false;p.visible=false;}
 finger.visible=false;G.slam=null;portal.visible=false;G.pendingZone=undefined;}

// ---------- zones ----------
const zoneFrom={sky:new THREE.Color(),fog:new THREE.Color(),ground:new THREE.Color(),prop:new THREE.Color()};
let zoneBlend=1;
function applyZone(idx,instant=false){const z=ZONES[idx];G.zoneIdx=idx;
 zoneFrom.sky.copy(scene.background);zoneFrom.fog.copy(scene.fog.color);
 zoneFrom.ground.copy(groundMat.color);zoneFrom.prop.copy(propMat.color);
 zoneBlend=instant?1:0;
 accentMat.color.setHex(z.accent);accent2Mat.color.setHex(z.accent2);railMat.color.setHex(z.rail);
 leafMat.color.setHex(z.id==='frost'?0x2a6a5a:z.id==='block'?0x3ecf4e:0x2a7a4a);
 for(const p of props){const u=p.userData;
  u.bld.visible=z.id!=='frost'&&z.id!=='block';u.roof.visible=u.bld.visible;
  u.pine.visible=z.id==='frost'||z.id==='block';u.cube.visible=z.id==='block';}
 for(const g of gantries){const old=g.userData.sign;const sign=textSprite(z.sign,'#ffffff','rgba(10,6,30,.85)',1.15);
  sign.position.copy(old.position);g.remove(old);g.add(sign);g.userData.sign=sign;}
 $('zoneBox').textContent=`${z.icon} ${z.name[save.lang]||z.name.en}`;
 if(instant){scene.background.setHex(z.sky);scene.fog.color.setHex(z.fog);
  groundMat.color.setHex(z.ground);propMat.color.setHex(z.prop);}}
function blendZone(dt){if(zoneBlend>=1)return;zoneBlend=Math.min(1,zoneBlend+dt/1.6);
 const z=ZONES[G.zoneIdx],k=zoneBlend;
 scene.background.copy(zoneFrom.sky).lerp(new THREE.Color(z.sky),k);
 scene.fog.color.copy(zoneFrom.fog).lerp(new THREE.Color(z.fog),k);
 groundMat.color.copy(zoneFrom.ground).lerp(new THREE.Color(z.ground),k);
 propMat.color.copy(zoneFrom.prop).lerp(new THREE.Color(z.prop),k);}

// ---------- missions ----------
function missionProgress(id,amt){let changed=false;
 for(const m of save.missions){const def=MISSION_DEFS[m.def];
  if(def.id!==id)continue;m.prog+=amt;changed=true;
  if(m.prog>=def.goal){save.bank+=def.reward;
   ticker(L().missionDone(def.text[save.lang]||def.text.en,def.reward));AudioSys.power();
   m.def=save.missionCursor%MISSION_DEFS.length;save.missionCursor++;m.prog=0;}}
 if(changed)persist();}

// ---------- flow ----------
function startRun(daily){AudioSys.init();AudioSys.resume();clearWorld();
 rng=daily?mulberry32(dailySeed()):Math.random;G.daily=daily;
 Object.assign(G,{state:'play',runTime:0,dist:0,score:0,sparks:0,nearMiss:0,combo:0,comboT:0,
  lane:1,x:0,y:0,vy:0,grounded:true,slideT:0,speed:13,flame:25,overheatT:0,handClose:0.3,
  stumbles:0,invulnT:1.2,trauma:0,hitstop:0,dragon:0,zoneDist:0,nextRowZ:-52,
  nextCandy:52,candyT:0,slamT:17,revived:false,roofDist:0,deadT:0,banked:0,bankedDist:0,bankedRoof:0,pendingZone:undefined});
 G.powers={magnet:0,shield:save.up.shield>0?999:0,rocket:0,x2:0,doubler:0,smash:0};
 applyZone(0,true);
 // gentle opening: spark lines first (Kimi: first-30s momentum)
 sparkLine(1,-16,7);sparkLine(0,-30,6);sparkLine(2,-40,6);
 show(null);$('hud').classList.remove('hidden');updateHUD(true);
 toast(daily?'📅 DAILY RUN':'🔥 RUN!');}
function show(id){for(const p of['menu','shopPanel','missionsPanel','pausePanel','overPanel'])
 $(p).classList.toggle('hidden',p!==id);
 if(id)$('hud').classList.add('hidden');}
function toMenu(){G.state='menu';clearWorld();applyZone(0,true);refreshMenu();show('menu');}
function togglePause(){if(G.state==='play'){G.state='pause';show('pausePanel');}
 else if(G.state==='pause'){G.state='play';show(null);$('hud').classList.remove('hidden');}}
function toggleMute(){save.muted=!save.muted;persist();AudioSys.setMuted(save.muted);refreshMuteBtns();}
function refreshMuteBtns(){$('muteBtn').textContent=save.muted?'🔇':'🔊';
 $('menuMute').textContent=save.muted?'🔇':'🔊';}
let toastT=null,stampT=null,tickerT=null;
function toast(txt,ms=1700){const el=$('toast');el.textContent=txt;el.classList.remove('hidden');
 clearTimeout(toastT);toastT=setTimeout(()=>el.classList.add('hidden'),ms);}
function stamp(txt,ms=950){const el=$('stamp');el.textContent=txt;el.classList.remove('hidden');
 el.style.transform=`translate(-50%,-50%) rotate(${-9+Math.random()*6}deg) scale(1.25)`;
 requestAnimationFrame(()=>el.style.transform='translate(-50%,-50%) rotate(-7deg) scale(1)');
 el.style.transition='transform .16s';clearTimeout(stampT);
 stampT=setTimeout(()=>el.classList.add('hidden'),ms);}
function ticker(txt){const el=$('missionTicker');el.textContent=txt;el.classList.remove('hidden');
 clearTimeout(tickerT);tickerT=setTimeout(()=>el.classList.add('hidden'),3200);}

function stumble(why){if(G.invulnT>0||G.powers.rocket>0)return;
 if(G.powers.shield>0){G.powers.shield=0;G.invulnT=1.6;stamp(L().shieldSave);AudioSys.power();
  burst(G.x,1.4,0,22,4,4);return;}
 G.stumbles++;G.handClose=Math.min(1,G.handClose+0.34);G.invulnT=1.3;
 G.speed=Math.max(11,G.speed*0.72);G.trauma=Math.min(1,G.trauma+0.55);G.combo=0;
 stamp(L().stumble);AudioSys.stumble();burst(G.x,1,0,16,4,3.5);
 if(navigator.vibrate)navigator.vibrate(60);
 if(G.handClose>=0.99)die(0);}
function crash(kind){if(G.invulnT>0&&kind!==0)return;
 if(G.overheatT>0||G.powers.smash>0)return;
 if(G.dragon>0){G.dragon--;G.invulnT=2.2;G.handClose=0.25;stamp(L().dragonSave);AudioSys.power();
  burst(G.x,2,0,34,6,6);return;}
 if(G.powers.shield>0){stumble('shield');return;}
 die(kind);}
function die(kind){if(G.state!=='play')return;G.state='dead';G.deadT=0;G.deathKind=kind;
 G.trauma=1;AudioSys.crash();burst(G.x,1.2,0,44,7,7);
 if(navigator.vibrate)navigator.vibrate([80,40,120]);
 const distM=Math.floor(G.dist),score=Math.floor(G.score);
 save.bank+=G.sparks-(G.banked||0);G.banked=G.sparks;
 missionProgress('dist',distM-(G.bankedDist||0));G.bankedDist=distM;
 missionProgress('score',score);
 missionProgress('roof',Math.floor(G.roofDist)-(G.bankedRoof||0));G.bankedRoof=Math.floor(G.roofDist);
 const isBest=score>save.best;
 if(isBest){save.best=score;save.bestDist=distM;}
 if(G.daily){const key=String(dailySeed());save.dailyBest[key]=Math.max(save.dailyBest[key]||0,score);}
 persist();
 setTimeout(()=>{if(G.state!=='dead')return;
  const d=L().deaths[kind%L().deaths.length];
  $('deathStamp').textContent=d[0];$('deathTitle').textContent=d[1];$('deathText').textContent=d[2];
  $('finalStats').innerHTML=L().final(score,distM,G.sparks,G.nearMiss);
  $('newBest').classList.toggle('hidden',!isBest);
  const canRevive=!G.revived&&save.keys>0&&G.runTime>20;
  $('reviveBtn').classList.toggle('hidden',!canRevive);
  $('reviveBtn').textContent=L().revive(save.keys);
  $('againBtn').classList.toggle('primary',!canRevive);
  show('overPanel');},950);}
function revive(){if(save.keys<=0||G.revived)return;save.keys--;persist();G.revived=true;
 // clear nearby obstacles, grace period, Hand falls back
 for(const o of obstacles)if(o.position.z>-34&&o.position.z<8){o.userData.active=false;o.visible=false;}
 G.state='play';G.invulnT=2.4;G.handClose=0.2;G.speed=Math.max(13,G.speed*0.8);
 G.y=Math.max(G.y,0);G.vy=6;G.grounded=false;
 show(null);$('hud').classList.remove('hidden');stamp('🗝️ BACK FROM THE ASHES!');AudioSys.power();}

// ---------- simulation ----------
function groundHeightAt(){ // train roofs are walkable
 let g=0;
 for(const o of obstacles){if(o.userData.type!=='train'||!o.userData.active)continue;
  const dz=Math.abs(o.position.z); // player z=0
  if(dz<o.userData.len/2&&Math.abs(o.position.x-G.x)<1.05)g=Math.max(g,3.46);}
 return g;}
function collectSpark(s){s.userData.active=false;s.visible=false;
 const val=G.powers.doubler>0?2:1;G.sparks+=val;G.combo++;G.comboT=2.2;
 G.flame=Math.min(100,G.flame+2.6);G.score+=10*mult();
 AudioSys.coin(G.combo);missionProgress('sparks',val);
 burst(s.position.x,s.position.y,s.position.z,5,1.6,1.6);
 if(G.flame>=100&&G.overheatT<=0){G.overheatT=6;stamp(L().overheat);AudioSys.power();}}
function mult(){return (1+Math.min(4,G.combo*0.05)+(G.flame>80?1:0))*(G.powers.x2>0?2:1);}
function applyPower(kind){missionProgress('power',1);AudioSys.power();
 const dur=8+save.up.magnet*2.5;
 if(kind==='magnet')G.powers.magnet=dur;
 else if(kind==='shield')G.powers.shield=999;
 else if(kind==='rocket'){G.powers.rocket=5.5;G.vy=13;G.grounded=false;stamp('🚀 ROCKET SHOES!');}
 else if(kind==='x2')G.powers.x2=10;
 else if(kind==='doubler')G.powers.doubler=10;
 else if(kind==='dragon'){G.dragon++;stamp('🐲 DRAGON GUARD!');}
 else if(kind==='smash'){G.powers.smash=8;stamp('💥 GIANT SMASH!');}
 toast(`${POWER_DEFS[kind].icon} ${kind.toUpperCase()}`,1100);}
function smashObstacle(o){o.userData.active=false;o.visible=false;
 burst(o.position.x,1.2,o.position.z,30,6,6);AudioSys.crash();G.trauma=Math.min(1,G.trauma+0.3);
 G.score+=120*mult();G.hitstop=Math.max(G.hitstop,0.045);}

function update(dt){
 G.time+=dt;
 // input buffer (150ms)
 const now=performance.now();
 while(inputBuf.length&&now-inputBuf[0].t<220)applyInput(inputBuf.shift().act);
 inputBuf.length=0;
 blendZone(dt);
 const playing=G.state==='play';
 if(G.hitstop>0){G.hitstop-=dt;dt*=0.12;}
 if(playing){
  G.runTime+=dt;
  const target=speedAt(G.runTime)*(G.powers.rocket>0?1.35:1);
  G.speed+=(target-G.speed)*Math.min(1,dt*0.55);
  const dz=G.speed*dt;G.dist+=dz;G.zoneDist+=dz;
  G.score+=dz*mult()*(1+save.up.score*0.25)*1.6;
  // flame economy
  if(G.overheatT>0){G.overheatT-=dt;G.flame=Math.max(38,G.flame-dt*10);}
  else G.flame=Math.max(6,G.flame-dt*2.1);
  if(G.comboT>0){G.comboT-=dt;if(G.comboT<=0)G.combo=0;}
  for(const k in G.powers)if(G.powers[k]>0&&G.powers[k]<900)G.powers[k]-=dt;
  G.invulnT=Math.max(0,G.invulnT-dt);
  G.handClose=Math.max(0.16,G.handClose-dt*0.045); // Hand falls back if you run clean
  // zone cycle every ~600m through a portal
  if(G.zoneDist>=600){G.zoneDist=0;const next=(G.zoneIdx+1)%ZONES.length;
   portal.visible=true;portal.position.set(0,3.4,-95);portalRing.material.color.setHex(ZONES[next].accent);
   G.pendingZone=next;missionProgress('zone',1);}
  // candy stretch: spark river, no obstacles (Kimi)
  G.nextCandy-=dt;
  if(G.nextCandy<=0){G.candyT=5.5;G.nextCandy=48+rng()*18;stamp(L().candy);AudioSys.power();}
  if(G.candyT>0)G.candyT-=dt;
  // finger slam telegraphs
  G.slamT-=dt;
  if(G.slamT<=0&&!G.slam&&G.runTime>14){G.slamT=19+rng()*13;
   G.slam={lane:Math.floor(rng()*3),z:-G.speed*1.05,warned:false};
   finger.visible=true;toast(L().slamWarn,1200);}
  // spawn rows ahead
  G.nextRowZ+=dz;
  while(G.nextRowZ>-118){
   if(G.candyT>0){sparkLine(Math.floor(rng()*3),G.nextRowZ,7);
    if(rng()<0.5)sparkLine(1,G.nextRowZ-4,7,1.9,true);}
   else if(G.dist>90)spawnRow(G.nextRowZ);
   else sparkLine(Math.floor(rng()*3),G.nextRowZ,6);
   G.nextRowZ-=rowGap(G.speed)*(0.92+rng()*0.35);}
  // player lateral / vertical
  const tx=LANES[G.lane];
  G.x+=(tx-G.x)*(1-Math.pow(0.0001,dt)); // snappy lane change
  G.lean*=Math.pow(0.001,dt);
  const gY=G.powers.rocket>0?5.6:groundHeightAt();
  if(G.powers.rocket>0){G.y+=(5.6-G.y)*Math.min(1,dt*3);G.vy=0;G.grounded=false;
   if(Math.random()<0.6)spawnSpark(LANES[Math.floor(rng()*3)],1.1,-26-rng()*30);}
  else{
   G.vy-=27*dt;G.y+=G.vy*dt;
   if(G.y<=gY){if(!G.grounded&&G.vy<-9){burst(G.x,gY+0.1,0.3,10,2.6,1.4);G.trauma=Math.min(1,G.trauma+0.16);}
    G.y=gY;G.vy=0;G.grounded=true;G.airHop=false;}
   else G.grounded=false;
   if(gY>3&&G.grounded)G.roofDist+=dz;
   // ran off a roof edge / into the side of a train while falling
   if(!G.grounded&&G.y<gY-0.4&&gY>0){/* handled by collision below */}}
  if(G.slideT>0)G.slideT-=dt;
  G.runPhase=(G.runPhase+dt*G.speed*0.055)%1;
  moveWorld(dz,dt);
  collide(dt);
  AudioSys.tick(G.speed,true);
 }else if(G.state==='menu'||G.state==='dead'){
  // attract mode: slow drift through the neon
  const dz=(G.state==='menu'?5:Math.max(0,4-G.deadT*3))*dt;
  if(G.state==='dead')G.deadT+=dt;
  moveWorld(dz,dt);G.runPhase=(G.runPhase+dt*0.55)%1;
 }
 // curve wander + camera juice
 G.curveT-=dt;if(G.curveT<=0){G.curveT=7+rng()*6;G.curveTarget=(rng()-0.5)*0.0042;}
 curveU.value+=(G.curveTarget-curveU.value)*Math.min(1,dt*0.5);
 G.trauma=Math.max(0,G.trauma-dt*1.7);
 const shake=G.trauma*G.trauma;
 const camX=G.x*0.58+(Math.random()-0.5)*shake*0.7;
 const camY=5.4+G.y*0.42+(Math.random()-0.5)*shake*0.55;
 camera.position.set(camX,camY,8.6);
 camera.lookAt(G.x*0.82,1.55+G.y*0.5,-14);
 const targetFov=58+Math.min(15,(G.speed-13)*0.62)+(G.powers.rocket>0?7:0);
 camera.fov+=(targetFov-camera.fov)*Math.min(1,dt*3);camera.updateProjectionMatrix();
 // Matchy billboard: pose frames, lean, squash, blink-invuln
 const pose=G.slideT>0&&G.grounded?'slide':!G.grounded?'jump':'run';
 const frames=matchyFrames[pose];
 matchyMat.map=frames[Math.floor(G.runPhase*frames.length)%frames.length];
 const squash=G.grounded&&pose==='run'?1+Math.sin(G.runPhase*Math.PI*4)*0.05:1;
 matchy.scale.set(2-squash>1.12?1.12:2-squash,squash,1);
 matchy.position.set(G.x,G.y+0.92,0);
 matchy.rotation.z=-G.lean*0.34+(pose==='slide'?0:Math.sin(G.runPhase*Math.PI*2)*0.03);
 matchy.visible=!(G.invulnT>0&&G.state==='play'&&Math.floor(G.time*14)%2===0);
 blob.position.x=G.x;blob.position.y=(G.powers.rocket>0?0.04:groundHeightAt()+0.04);
 const bs=Math.max(0.35,1-G.y*0.13);blob.scale.set(bs,bs,1);
 blob.material.opacity=0.42*bs;
 flameGlow.position.set(G.x,G.y+1.75,0.25);
 const fl=1.25+G.flame/100*1.5+(G.overheatT>0?0.9:0);
 flameGlow.scale.set(fl,fl,1);flameGlow.material.opacity=0.35+G.flame/100*0.55;
 glowLight.position.set(G.x,G.y+2,1.5);glowLight.intensity=8+G.flame*0.16;
 // Giant Hand chaser: closes in on stumbles, looms behind camera
 const hc=G.state==='play'||G.state==='dead'?G.handClose:0.3;
 hand.position.set(G.x*0.72-0.7+Math.sin(G.time*2.1)*0.14,
  -1.95+hc*1.45+Math.sin(G.time*5.2)*0.09,4.6-hc*1.5);
 const hs=0.8+hc*1.1;hand.scale.set(hs,hs,1);
 hand.rotation.z=Math.sin(G.time*2.6)*0.07-G.lean*0.12;
 $('dangerVig').classList.toggle('hidden',!(playing&&hc>0.62));
 // particles
 for(let i=0;i<PMAX;i++){if(pLife[i]<=0){pPos[i*3+1]=-50;continue;}
  pLife[i]-=dt;pVel[i*3+1]-=9*dt;
  pPos[i*3]+=pVel[i*3]*dt;pPos[i*3+1]+=pVel[i*3+1]*dt;pPos[i*3+2]+=pVel[i*3+2]*dt;}
 pGeo.attributes.position.needsUpdate=true;
 if(playing)updateHUD();
}
function moveWorld(dz,dt){
 for(const s of sleepers){s.position.z+=dz;if(s.position.z>13)s.position.z-=64*2.6;}
 for(const p of props){p.position.z+=dz;
  if(p.position.z>16){p.position.z-=15*11.5;
   p.position.x=p.userData.side*(9.5+Math.random()*5);
   const sc=0.85+Math.random()*0.5;p.scale.set(sc,sc*(0.8+Math.random()*0.7),sc);}}
 for(const g of gantries){g.position.z+=dz;if(g.position.z>14)g.position.z-=5*34;}
 if(portal.visible){portal.position.z+=dz;portal.rotation.z+=dt*1.4;
  const s=1+Math.sin(G.time*6)*0.04;portal.scale.set(s,s,s);
  if(portal.position.z>-1.5&&G.pendingZone!==undefined){
   applyZone(G.pendingZone);stamp(L().portal(ZONES[G.pendingZone].name[save.lang]||ZONES[G.pendingZone].name.en));
   AudioSys.power();burst(0,3,0,40,8,5);G.pendingZone=undefined;}
  if(portal.position.z>12)portal.visible=false;}
 // obstacles stream + recycle
 for(let i=obstacles.length-1;i>=0;i--){const o=obstacles[i];o.position.z+=dz;
  if(o.position.z-o.userData.len/2>15){o.userData.active=false;o.visible=false;obstacles.splice(i,1);}}
 // sparks: stream, spin, magnet pull, collect
 for(const s of sparkPool){if(!s.userData.active)continue;
  s.position.z+=dz;s.rotation.y+=dt*5;s.rotation.x+=dt*2.4;
  const dx=G.x-s.position.x,dy=(G.y+0.95)-s.position.y,dzp=0-s.position.z;
  const d2=dx*dx+dy*dy+dzp*dzp;
  if(G.state==='play'&&G.powers.magnet>0&&d2<30){const pull=dt*17;
   s.position.x+=dx*pull*0.32;s.position.y+=dy*pull*0.32;s.position.z+=dzp*pull*0.32;}
  if(G.state==='play'&&d2<1.55)collectSpark(s);
  else if(s.position.z>13){s.userData.active=false;s.visible=false;}}
 for(const p of powerPool){if(!p.userData.active)continue;
  p.position.z+=dz;p.position.y=1.25+Math.sin(G.time*4+p.position.x)*0.16;
  if(G.state==='play'&&Math.abs(p.position.z)<1.1&&Math.abs(p.position.x-G.x)<1.15&&G.y<2.6){
   applyPower(p.userData.kind);p.userData.active=false;p.visible=false;}
  else if(p.position.z>13){p.userData.active=false;p.visible=false;}}
 // finger slam travels with the world; slams when it reaches the player plane
 if(G.slam){G.slam.z+=dz;const s=G.slam;
  finger.position.set(LANES[s.lane],0,s.z);
  const prox=Math.max(0,1-Math.abs(s.z)/26);
  fingerRing.scale.setScalar(0.6+prox*0.9);
  fingerRing.material.opacity=0.45+prox*0.55;
  fingerMesh.position.y=7.5-prox*5.2;
  if(s.z>=-0.4&&!s.done){s.done=true;fingerMesh.position.y=1.55;
   AudioSys.slam();G.trauma=Math.min(1,G.trauma+0.5);burst(LANES[s.lane],0.4,0,30,6,5);
   if(G.state==='play'&&G.lane===s.lane&&G.y<1.1&&G.powers.rocket<=0){
    if(G.overheatT>0||G.powers.smash>0)stamp('💥 SLAMMED THE SLAM!');
    else stumble('slam');}
   else if(G.state==='play'&&Math.abs(G.lane-s.lane)===1)nearMiss();}
  if(s.z>7){finger.visible=false;G.slam=null;}}
}
function nearMiss(){G.nearMiss++;G.combo+=3;G.comboT=2.4;
 G.flame=Math.min(100,G.flame+7);G.score+=60*mult();G.hitstop=Math.max(G.hitstop,0.03);
 stamp(L().tooClose,780);AudioSys.whoosh();missionProgress('near',1);
 if(G.flame>=100&&G.overheatT<=0){G.overheatT=6;stamp(L().overheat);}}
function collide(dt){
 if(G.state!=='play')return;
 const pH=G.slideT>0&&G.grounded?0.75:1.72; // player height
 for(const o of obstacles){const u=o.userData;if(!u.active)continue;
  const half=u.len/2,front=o.position.z+half,back=o.position.z-half;
  const dx=Math.abs(o.position.x-G.x);
  // near-miss: obstacle just passed, adjacent lane or clean jump-over
  if(!u.passed&&back>0.6){u.passed=true;
   if(dx>1.25&&dx<3.1&&G.y<3.2)nearMiss();
   else if(dx<=1.25&&u.type==='low'&&G.y>0.55&&G.y<1.6)nearMiss();}
  if(u.hitDone)continue;
  if(front<-0.35||back>0.35)continue; // not at player plane
  if(dx>1.28)continue;
  const smashing=G.overheatT>0||G.powers.smash>0||G.powers.rocket>0;
  if(u.type==='ramp'){if(dx<1.1&&G.grounded&&G.y<1.6){G.vy=13.5;G.grounded=false;
    AudioSys.jump();stamp('🚀',650);burst(G.x,0.6,0,14,3,3);}u.hitDone=true;continue;}
  if(u.type==='low'){if(G.y<0.72&&dx<1.05){u.hitDone=true;
    if(smashing)smashObstacle(o);else{stumble('low');}}continue;}
  if(u.type==='high'){if(G.y+pH>1.08&&G.y<2.7&&dx<1.05){u.hitDone=true;
    if(smashing)smashObstacle(o);else stumble('high');}continue;}
  if(u.type==='train'){
   if(G.y>=3.3)continue; // roof-running
   if(dx<1.02){u.hitDone=true;
    if(smashing){smashObstacle(o);}
    else if(front<2.2&&G.y>1.2){stumble('train-side');} // clipped the side mid-jump
    else crash(1);} // head-on pancake
   else if(dx<1.28&&Math.abs(G.lean)>0.35){u.hitDone=true;stumble('side');}
  }}}

// ---------- HUD / panels ----------
let hudCache={};
function setText(id,v){if(hudCache[id]!==v){hudCache[id]=v;$(id).textContent=v;}}
function updateHUD(force){if(force)hudCache={};
 setText('score',String(Math.floor(G.score)));
 setText('dist',Math.floor(G.dist)+'m');
 setText('mult','×'+mult().toFixed(1));
 setText('sparks',String(G.sparks));
 setText('keys',String(save.keys));
 $('flameFill').style.width=G.flame+'%';
 setText('flameLabel',G.overheatT>0?'💥 SMASH':G.flame>80?L().hot:'');
 const chips=[];
 if(G.powers.magnet>0)chips.push(`🧲 ${G.powers.magnet.toFixed(0)}s`);
 if(G.powers.shield>0)chips.push('🎩');
 if(G.powers.rocket>0)chips.push(`🚀 ${G.powers.rocket.toFixed(0)}s`);
 if(G.powers.x2>0)chips.push(`×2 ${G.powers.x2.toFixed(0)}s`);
 if(G.powers.doubler>0)chips.push(`✦✦ ${G.powers.doubler.toFixed(0)}s`);
 if(G.powers.smash>0)chips.push(`💥 ${G.powers.smash.toFixed(0)}s`);
 if(G.dragon>0)chips.push('🐲'.repeat(G.dragon));
 const html=chips.map(c=>`<span class="powerChip">${c}</span>`).join('');
 if(hudCache.chips!==html){hudCache.chips=html;$('powerRow').innerHTML=html;}}
function refreshMenu(){const t=L();
 $('tagline').textContent=t.tagline;$('playBtn').textContent=t.play;$('dailyBtn').textContent=t.daily;
 $('shopBtn').textContent=t.shop;$('missionsBtn').textContent=t.missions;
 $('langBtn').textContent=fa()?'🌐 English':'🌐 فارسی';
 $('bestLine').textContent=save.best>0?t.best(save.best,save.bestDist):'';
 $('bankLine').textContent=t.bank(save.bank,save.keys);
 $('controlsHint').textContent=t.hint;
 document.documentElement.lang=save.lang;
 document.documentElement.dir=fa()?'rtl':'ltr';
 refreshMuteBtns();}
const UPGRADES=[
 {id:'magnet',icon:'🧲',max:5,cost:l=>150+l*150,name:()=>L().upMagnet,desc:()=>L().upMagnetD},
 {id:'shield',icon:'🎩',max:1,cost:()=>600,name:()=>L().upShield,desc:()=>L().upShieldD},
 {id:'score',icon:'🏆',max:5,cost:l=>200+l*200,name:()=>L().upScore,desc:()=>L().upScoreD}];
function renderShop(){const t=L();$('shopTitle').textContent=t.shopTitle;
 $('shopBank').textContent=t.bank(save.bank,save.keys);$('shopBack').textContent=t.back;
 const grid=$('shopGrid');grid.innerHTML='';
 for(const up of UPGRADES){const lv=save.up[up.id],maxed=lv>=up.max,cost=maxed?0:up.cost(lv);
  const card=document.createElement('div');card.className='shopCard';
  card.innerHTML=`<div class="icon">${up.icon}</div><h3>${up.name()} ${t.lv(lv)}/${up.max}</h3><p>${up.desc()}</p>`;
  const btn=document.createElement('button');
  btn.textContent=maxed?t.max:t.cost(cost);btn.disabled=maxed||save.bank<cost;
  btn.onclick=()=>{if(save.bank<cost)return;save.bank-=cost;save.up[up.id]++;persist();AudioSys.power();renderShop();};
  card.appendChild(btn);grid.appendChild(card);}
 // revive key
 {const card=document.createElement('div');card.className='shopCard';
  card.innerHTML=`<div class="icon">🗝️</div><h3>${t.buyKey} ×${save.keys}</h3><p>${t.buyKeyD}</p>`;
  const btn=document.createElement('button');btn.textContent=t.cost(250);btn.disabled=save.bank<250;
  btn.onclick=()=>{if(save.bank<250)return;save.bank-=250;save.keys++;persist();AudioSys.power();renderShop();};
  card.appendChild(btn);grid.appendChild(card);}
 for(const skin of SKINS){const owned=save.ownedSkins.includes(skin.id),eq=save.skin===skin.id;
  const card=document.createElement('div');card.className='shopCard'+(eq?' equipped':'');
  card.innerHTML=`<div class="icon">${skin.icon}</div><h3>${skin.name[save.lang]||skin.name.en}</h3><p>${owned?t.owned:t.cost(skin.cost)}</p>`;
  const btn=document.createElement('button');
  btn.textContent=eq?t.equipped:owned?t.equip:t.cost(skin.cost);
  btn.disabled=eq||(!owned&&save.bank<skin.cost);
  btn.onclick=()=>{if(!owned){if(save.bank<skin.cost)return;save.bank-=skin.cost;save.ownedSkins.push(skin.id);}
   save.skin=skin.id;persist();buildMatchyFrames();AudioSys.power();renderShop();};
  card.appendChild(btn);grid.appendChild(card);}}
function renderMissions(){const t=L();$('missionsTitle').textContent=t.missionsTitle;
 $('missionsBack').textContent=t.back;const list=$('missionList');list.innerHTML='';
 for(const m of save.missions){const def=MISSION_DEFS[m.def];
  const pct=Math.min(100,m.prog/def.goal*100);
  const card=document.createElement('div');card.className='missionCard';
  card.innerHTML=`<div class="mHead"><span>${def.icon} ${def.text[save.lang]||def.text.en}</span><span>✦${def.reward}</span></div>
   <div class="mBar"><div class="mFill" style="width:${pct}%"></div></div>
   <div>${Math.floor(Math.min(m.prog,def.goal))} / ${def.goal}</div>`;
  list.appendChild(card);}}
function shareCard(){const[c,x]=makeCanvas(900,1200);
 const g=x.createLinearGradient(0,0,0,1200);g.addColorStop(0,'#241254');g.addColorStop(0.6,'#571f6e');g.addColorStop(1,'#14082e');
 x.fillStyle=g;x.fillRect(0,0,900,1200);
 x.fillStyle='#00f0ff';x.font='900 34px system-ui';x.textAlign='center';
 x.fillText('✦ THE GIANT HAND IS COMING ✦',450,110);
 x.font='1000 italic 130px system-ui';x.fillStyle='#ffd23e';
 x.shadowColor='#ff2a85';x.shadowBlur=36;x.fillText('MATCHY',450,250);x.shadowBlur=0;
 x.fillStyle='#00f0ff';x.font='1000 58px system-ui';x.fillText('LAST SPARK RUN',450,330);
 const skin=SKINS.find(s=>s.id===save.skin)||SKINS[0];
 x.save();x.translate(450,640);x.scale(2.1,2.1);x.translate(-128,-128);
 drawMatchy(x,skin,'run',0.12);x.restore();
 x.fillStyle='#fff';x.font='1000 92px system-ui';
 x.fillText(String(Math.floor(G.score)),450,940);
 x.font='900 44px system-ui';x.fillStyle='#ffd23e';
 x.fillText(`${Math.floor(G.dist)}m · ✦${G.sparks} · 😱${G.nearMiss}`,450,1020);
 x.fillStyle='#cfd8ff';x.font='700 34px system-ui';
 x.fillText('Can you outrun the Hand? 🔥✋',450,1100);
 const a=document.createElement('a');a.download='matchy-last-spark-run.png';
 a.href=c.toDataURL('image/png');a.click();}

// ---------- wiring ----------
$('playBtn').onclick=()=>startRun(false);
$('dailyBtn').onclick=()=>startRun(true);
$('shopBtn').onclick=()=>{renderShop();show('shopPanel');};
$('missionsBtn').onclick=()=>{renderMissions();show('missionsPanel');};
$('shopBack').onclick=()=>{refreshMenu();show('menu');};
$('missionsBack').onclick=()=>{refreshMenu();show('menu');};
$('langBtn').onclick=()=>{save.lang=fa()?'en':'fa';persist();refreshMenu();applyZone(G.zoneIdx,true);};
$('menuMute').onclick=()=>{AudioSys.init();toggleMute();};
$('muteBtn').onclick=toggleMute;
$('pauseBtn').onclick=togglePause;
$('resumeBtn').onclick=togglePause;
$('restartBtn').onclick=()=>startRun(G.daily);
$('quitBtn').onclick=toMenu;
$('againBtn').onclick=()=>startRun(G.daily);
$('overMenuBtn').onclick=toMenu;
$('reviveBtn').onclick=revive;
$('shareBtn').onclick=shareCard;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&G.state==='play')togglePause();});

// ---------- main loop: fixed-step sim, adaptive DPR ----------
let last=performance.now(),acc=0,fpsAcc=0,fpsN=0,fpsT=0;
function frame(now){requestAnimationFrame(frame);
 let dt=Math.min(0.1,(now-last)/1000);last=now;
 if(G.state!=='pause'){acc+=dt;const step=1/60;let n=0;
  while(acc>=step&&n<5){update(step);acc-=step;n++;}
  if(n===5)acc=0;}
 renderer.render(scene,camera);
 // adaptive quality: drop DPR if struggling, raise if flying
 fpsAcc+=dt;fpsN++;fpsT+=dt;
 if(fpsT>2.5){const fps=fpsN/fpsAcc;fpsAcc=0;fpsN=0;fpsT=0;
  if(fps<42&&dpr>1){dpr=Math.max(1,dpr-0.35);renderer.setPixelRatio(dpr);}
  else if(fps>57&&dpr<Math.min(devicePixelRatio||1,2)){dpr=Math.min(2,dpr+0.25);renderer.setPixelRatio(dpr);}}}
refreshMenu();applyZone(0,true);show('menu');
$('loading').classList.add('hidden');
requestAnimationFrame(frame);
window.__runner={G,startRun,queueInput,save,obstacles};
}
