/* TeppanYaki: Freestyle — effects. Painted volumetric fire, smoke, splats, oil, combo heat, kiai spectacle, celebration.
   Everything here is visual only: no gameplay state is written. Persistent things are pooled; particles go through puff(). */
(() => {
'use strict';
const TF = window.TF, G = TF.game, C = TF.clamp, L = TF.lerp, R = TF.rand, TAU = TF.TAU;

/* =====================================================================================
   SHADERS
   ===================================================================================== */
/* Per-instance values travel in the instance matrix: vC = (seed, width, height, -) for flames. */
/* Fire: a teardrop (jet, pool) or a ridge line (wall) eaten away by two layers of warped noise that race upwards.
   uP = time, strength 0..1, blue base, mode (0 tongue, 1 wall)   uP2 = outer colour rgb, wall front
   uCol = middle colour, uEmit = core colour */
TF.pattern('fx_flame', `
 vec2 u=vec2(vU.x*2.-1.,vU.y);float sd=vC.x,w=vC.y,h=vC.z,t=uP.x,k=uP.y,y=u.y;
 float vio=uP2.w;float sc=(uP.w<.5?1.55+.75*vio:2.15)/pow(max(h,.05),.6);vec2 q=vec2(u.x*.5*w,y*h)*sc;
 float w1=vnoise(vec3(q.x*1.2,q.y*1.25-t*1.7,sd*7.+t*.35))-.5;
 float w2=vnoise(vec3(q.x*2.9+3.,q.y*2.1-t*2.8,sd*11.))-.5;
 float heat,yy=y;
 if(uP.w<.5){
  float x=u.x+(w1*1.5+w2*.55)*(.06+y*.95)*(uP.z>.9?.62:1.);
  float W=(.26-.10*vio+(.42+.16*vio)*smoothstep(0.,.2+.35*vio,y))*pow(max(0.,1.-y),.8-.42*vio)+.015;
  float X=x*.5*w*sc;
  float f=vnoise(vec3(X*3.4,q.y*1.35-t*3.3,sd*5.+t*.4))*.66+vnoise(vec3(X*7.4,q.y*2.9-t*5.2,sd*3.))*.34;
  heat=(1.-abs(x)/W)*.98+.10-(1.-f)*(.38+(1.25+.55*vio)*y);
 }else{
  float e=smoothstep(1.,.86,abs(u.x))*smoothstep(-.02,.3,uP2.w-(u.x*.5+.5));
  float H=e*(.34+.62*vnoise(vec3(q.x*1.05+sd*9.,t*.9,sd))+.34*w2);yy=y/max(H,.02);
  float X=q.x+(w1*.95+w2*.4)*(.12+min(yy,1.4)*.55);
  float f=vnoise(vec3(X*3.1+sd*4.,q.y*1.15-t*3.1,sd*5.+t*.4))*.64+vnoise(vec3(X*7.,q.y*2.5-t*4.8,sd*3.))*.36;
  heat=(1.-yy)*.80+.30-(1.-f)*(.62+.62*min(yy,1.6));
 }
 heat-=(1.-k)*1.15;heat*=smoothstep(1.,.9,y);
 float vein=vnoise(vec3(q.x*5.5+w1*3.,q.y*2.4-t*3.8,sd+4.));
 vec3 mid=uCol,core=uEmit,outc=uP2.rgb;
 /* four paint layers with soft-crisp borders; the vein noise drags brush strokes through them */
 float hv=heat+(vein-.5)*.20;
 vec3 c=outc*(.75+1.*vein);
 c=mix(c,mid*(.62+.55*vein),smoothstep(.10,.17,hv));
 c=mix(c,mix(mid,core,.34)*(1.05+.35*vein),smoothstep(.27,.35,hv));
 c=mix(c,mix(mid,core,.8)*1.45,smoothstep(.43,.51,hv));
 c=mix(c,core*2.3+vec3(0.,.12,.10),smoothstep(.62,.74,hv));
 float a=smoothstep(0.,.05,heat)*mix(.66,.96,smoothstep(.08,.3,heat));
 float b=smoothstep(.2,.0,y+w2*.12)*uP.z;c=mix(c,vec3(.10,.34,1.5),b*.8);a*=1.-b*.45;
 a*=smoothstep(.0,.05,y-(.5+w2)*.05*(uP.w<.5?1.:1.6));
 s.alb=c;s.emit=vec3(0.);s.alpha=a*vI.a;`,
 { vert: 'vC=vec4(aI.x,aM0.x,aM1.y,1.);' });

/* Splats and scorch marks: hard-edged wet paint drawn with the opaque pass, so gameplay rings always sit on top.
   tint = colour, tint alpha = life 1..0 (it shrinks as it dries) */
TF.pattern('fx_splat', `
 vec2 u=vU*2.-1.;float r=length(u),an=atan(u.y,u.x),sd=vC.x*3.7+vC.y*9.1;
 float lobes=vnoise(vec3(cos(an)*2.3+sd,sin(an)*2.3,sd))*.74+vnoise(vec3(cos(an)*3.7,sin(an)*3.7+sd,sd*2.))*.26;lobes=smoothstep(.1,.85,lobes);
 float edge=(.36+.62*lobes)*(.25+.75*smoothstep(0.,.45,vI.a));
 float d=edge-r;
 vec2 cp=vec2(cos(sd*7.),sin(sd*5.))*.78;d=max(d,(.085-length(u-cp))*smoothstep(.1,.5,vI.a));cp=vec2(cos(sd*3.+2.),sin(sd*3.+2.))*.86;d=max(d,(.055-length(u-cp))*smoothstep(.1,.5,vI.a));
 if(d<0.)discard;
 float dome=smoothstep(0.,.13,d);
 s.N=bump(s.N,dome*.03+.006*vnoise(vec3(u*7.,sd)),1.);
 s.alb=vI.rgb*mix(.62,1.,dome);s.rough=mix(.5,.16,smoothstep(.1,.6,vI.a));s.coat=.9*smoothstep(.1,.6,vI.a);s.alb*=.82;s.sss=.15;s.alpha=1.;`,
 { vert: 'vC=vec4(aM0.w,aM2.w,0.,1.);' });

/* Light on steel: soft pools (alpha 0..1) and expanding shock rings (alpha 2..3) */
TF.pattern('fx_glow', `
 vec2 u=vU*2.-1.;float r=length(u),a=vI.a;float g;
 if(a<1.5)g=max(0.,exp(-r*r*4.5)-.012)*a*(.8+.2*vnoise(vec3(u*3.,uTime*2.)));
 else{a-=2.;float n=vnoise(vec3(u*4.5,uTime*.8+a));float d=abs(r-.84+(n-.5)*.10);g=(smoothstep(.07,.0,d)+.4*smoothstep(.84,.3,.84-r+.3)*step(r,.84)*r*r*r)*a;}
 s.alb=vI.rgb;s.emit=vec3(0.);s.alpha=g;`);

/* Sizzling oil film with bubbles that swell and pop. tint rgb = oil colour, alpha = heat 0..1, above 1 = burnt crust */
TF.pattern('fx_oil', `
 vec2 u=vU*2.-1.;float r=length(u),sd=vC.x*2.3,ht=min(vI.a,1.),burnt=step(1.05,vI.a);
 float ed=.83+.17*vnoise(vec3(u*2.6+sd,uTime*.35));float film=smoothstep(ed,ed-.16,r);if(film<.01)discard;
 vec2 id;float bh=fxBub(u*7.5+sd,uTime*(1.1+1.6*ht),ht,id);
 s.N=bump(s.N,bh*.022,1.);s.rough=.06;s.coat=1.;s.metal=0.;
 vec3 oil=mix(vI.rgb,vec3(.012,.008,.006),burnt);float rim=smoothstep(.02,.16,bh)*smoothstep(.36,.18,bh);
 s.alb=oil;s.emit=oil*rim*.35*(1.-burnt);s.alpha=film*(mix(.16,.75,burnt)+.45*rim+.16*step(.02,bh));`,
 { vert: 'vC=vec4(aM0.w,aM2.w,0.,1.);', defs: `
float fxBub(vec2 x,float t,float ht,out vec2 id){vec2 n=floor(x),f=fract(x);float best=0.;id=n;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),c=n+g;float a=hash21(c),b=hash21(c+31.);float ph=fract(t*(.5+a*.8)+b);float R=(.12+.36*a)*smoothstep(0.,.75,ph)*step(ph,.93)*step(b,.3+.6*ht);vec2 o=vec2(hash21(c+7.),hash21(c+19.))*.7+.15;float d=length(g+o-f);float h=sqrt(max(0.,R*R-d*d));if(h>best){best=h;id=c;}}return best;}` });

/* Kiai: ink-brush speed lines and a burning rim round the picture. Lives on a card right in front of the lens.
   uP = time, amount, calm (1 = no stepping), aspect    uCol = energy colour */
TF.pattern('fx_kiai', `
 vec2 u=vU*2.-1.;u.y+=.08;float r=length(u),an=atan(u.y,u.x)/6.28318+.5;float k=uP.y,t=uP.x;vec2 d=u/max(r,.001);
 float st=mix(floor(t*8.),floor(t*1.2),uP.z);
 /* focus lines: wedges of dry ink, sharp towards the middle, wide at the rim */
 float ink=0.,gold=0.;
 for(int i=0;i<2;i++){float n=i==0?84.:58.,x=an*n,id=floor(x);float h1=hash21(vec2(id,st+float(i)*31.)),h2=hash21(vec2(id+9.,st*1.7+float(i)));
  float r0=1.30-.46*k+h2*.42;float hw=(r-r0)*mix(.35,1.1,h1);float dd=abs(fract(x)-.5+(h2-.5)*.35);float aa=fwidth(x)*.8+.01;
  float g=smoothstep(aa,-aa,dd-hw)*step(.52,h1)*step(r0,r);
  if(i==0)ink=g*(.45+.55*smoothstep(.25,.6,vnoise(vec3(x*7.,r*5.,st))));else gold=g*step(.66,h1)*(.5+.5*vnoise(vec3(x*5.,r*3.,st)));}
 /* flames licking in from the frame */
 float ed=max(abs(vU.x*2.-1.),abs(vU.y*2.-1.));float w1=vnoise(vec3(d*3.1,r*1.5+t*.9))-.5;
 vec2 dw=d*(1.+w1*.12)+vec2(-d.y,d.x)*w1*.22;
 float f=vnoise(vec3(dw*8.5,r*2.2+t*1.7))*.62+vnoise(vec3(dw*19.,r*4.4+t*2.9))*.38;
 float he=1.-(1.05-ed)/(.08+.17*k);float heat=he*.85+.1-(1.-f)*.95;
 vec3 c=uCol*.16;float a=smoothstep(0.,.05,heat)*.8;c=mix(c,uCol*.7,smoothstep(.09,.15,heat));c=mix(c,mix(uCol,uEmit,.6)*1.2,smoothstep(.26,.33,heat));c=mix(c,uEmit*1.9,smoothstep(.44,.54,heat));
 c=mix(c,vec3(.010,.006,.010),ink*.95*(1.-smoothstep(.2,.4,heat)));a=max(a,ink*.9);
 c=mix(c,mix(uEmit,vec3(1.),.3)*1.5,gold);a=max(a,gold*.85);
 float hz=smoothstep(.7,1.6,r)*.10;c=(c*a+uCol*hz);a=max(a,hz*.4);
 a*=k*.75;s.alpha=max(a,.005);s.alb=c*k*.75/s.alpha;s.emit=vec3(0.);`);

/* =====================================================================================
   PARTICLES: one wrapper that caps, thins and never allocates its options object
   ===================================================================================== */
const CAP = 1500, SOFT = 700;
const O = { pos: [0, 0, 0], vel: [0, 0, 0] };
const KEYS = ['size', 'size2', 'life', 'color', 'color2', 'alpha', 'shape', 'add', 'drag', 'grav', 'rot', 'spin', 'stretch', 'glow', 'floor', 'fadeIn', 'wind'];
/* amount multiplier: reduced motion halves, low quality thins */
const dens = () => (TF.opt.motion ? .5 : 1) * (TF.gl.level === 0 ? .6 : 1);
/* number of particles for a wanted count n (stochastic rounding, so rates below one per frame work) */
const N = n => { n *= dens(); const f = Math.floor(n); return f + (Math.random() < n - f ? 1 : 0); };
const puff = (x, y, z, vx, vy, vz, o, soft) => { const c = TF.particles.count; if (c > CAP || (soft && c > SOFT)) return null; O.pos[0] = x; O.pos[1] = y; O.pos[2] = z; O.vel[0] = vx; O.vel[1] = vy; O.vel[2] = vz; for (const k of KEYS) O[k] = o[k]; return TF.puff(O); };
const off = () => TF.simming;
const at3 = p => p && p.length === 2 ? [p[0], .06, p[1]] : (p || [0, .1, .5]);

/* particle recipes (shared objects: per-particle values are written just before the puff) */
const pEmber = { life: 1, size: .02, size2: .006, shape: 8, add: true, glow: 7, drag: .6, grav: -.5, wind: 5, fadeIn: .05 };
const pSpark = { life: .5, size: .016, size2: .008, shape: 1, add: true, stretch: .035, grav: 6, drag: .8, glow: 5, fadeIn: 0, floor: .015 };
const pSoot = { life: 1.6, size: .1, size2: .6, shape: 0, color: '#1d1714', color2: '#3a322e', alpha: .3, drag: .7, wind: .5, spin: .4, fadeIn: .25 };
const pSmoke = { life: 1.5, size: .1, size2: .5, shape: 0, color: '#b9b0a8', color2: '#80786f', alpha: .22, drag: .8, wind: .4, spin: .3, fadeIn: .25 };
const pSteam = { life: 1.4, size: .06, size2: .34, shape: 7, color: '#fff4e6', color2: '#cfd4de', alpha: .3, drag: .6, wind: .6, spin: .35, fadeIn: .3 };
const pDrop = { life: .6, size: .03, size2: .012, shape: 5, grav: 9, floor: .012, fadeIn: 0 };
const pOil = { life: .32, size: .013, size2: .007, shape: 8, add: true, color: '#ffe2a0', glow: 2.6, grav: 7.5, floor: .012, fadeIn: 0 };
const pStar = { life: .45, size: .1, size2: .5, shape: 6, add: true, glow: 3, rot: 0, spin: 0, fadeIn: .12 };
const pRing = { life: .4, size: .1, size2: .7, shape: 3, add: true, glow: 1.6, rot: 0, fadeIn: 0 };
const pConf = { life: 2.8, size: .05, size2: .05, shape: 4, grav: 2.4, drag: 1.5, spin: 5, wind: 3, floor: .02, fadeIn: 0 };
const pPetal = { life: 4.2, size: .055, size2: .05, shape: 4, grav: .5, drag: .9, spin: 1.6, wind: 2.4, floor: .02, fadeIn: .1, color: '#ffc4d4', color2: '#ff9fbc' };
const pGlow = { life: .3, size: .4, size2: .7, shape: 8, add: true, glow: 1, fadeIn: 0 };
const pFlick = { life: .5, size: .12, size2: .03, shape: 2, add: true, glow: 1.6, rot: 0, fadeIn: .08 };
const pSlash = { life: .16, size: .035, size2: .004, shape: 1, add: true, glow: 4, color: '#f4fbff', fadeIn: 0 };

/* =====================================================================================
   SMALL SCHEDULER (visual time, paused with the game)
   ===================================================================================== */
let jobs = []; const later = (t, fn) => { if (jobs.length < 80) jobs.push({ t, fn }); };

/* =====================================================================================
   COLOURS OF FIRE
   ===================================================================================== */
const CLASSIC = ['#b81a04', '#ff6206', '#ffc63c'];
const ramps = new Map();   // key -> {outer, mid, core} linear, plus hex for sparks
const mkRamp = (a, b, c) => ({ outer: TF.lin(a), mid: TF.lin(b), core: TF.lin(c), hexMid: b, hexCore: c, hexOuter: a });
/* accept whatever the chef hands over: [outer, mid, core] / {outer|edge|low, mid|main, core|hot} / one hex */
const ramp = color => { let v = color; if (!v) { try { v = TF.chef && TF.chef.flameColors && TF.chef.flameColors(); } catch (e) { v = null; } } if (!v) v = CLASSIC; const key = typeof v === 'string' ? v : v.id || JSON.stringify(v); let r = ramps.get(key); if (r) return r;
  if (typeof v === 'string' || (Array.isArray(v) && typeof v[0] === 'number')) r = mkRamp(TF.mixHex(TF.mixHex(v, '#000000', .45), '#a00018', .2), v, TF.mixHex(v, '#fff6c8', .68));
  /* chef cosmetics: their swatches are UI-bright; pull each layer one tone deeper so the paint layers stay readable in HDR */
  else if (v.outer && v.mid && v.core) r = mkRamp(TF.mixHex(v.outer, '#000000', .3), TF.mixHex(v.outer, v.mid, .42), TF.mixHex(v.mid, v.core, .42));
  else if (Array.isArray(v)) { const l = v.slice(); const lum = h => { const q = TF.lin(h); return q[0] * .3 + q[1] * .6 + q[2] * .1; }; l.sort((x, y) => lum(x) - lum(y)); r = mkRamp(l[0], l[Math.min(1, l.length - 1)], l[l.length - 1]); }
  else { const mid = v.mid || v.main || v.color || v.a || CLASSIC[1]; r = mkRamp(v.outer || v.edge || v.low || v.dark || TF.mixHex(mid, '#000000', .45), mid, v.core || v.hot || v.inner || v.light || TF.mixHex(mid, '#fff6c8', .68)); }
  ramps.set(key, r); return r; };

/* =====================================================================================
   LIGHTS: a few lamps of our own whose power we animate (no per-frame garbage)
   ===================================================================================== */
const lamp = () => ({ pos: [0, 1, 0], color: [1, .5, .15], power: 0, radius: 6 });
const fireLamps = [lamp(), lamp(), lamp()], pulses = [lamp(), lamp()]; let pulseK = 0;
/* one short light pulse for an event */
const pulse = (pos, col, power, rate = 7) => { const p = pulses[pulseK++ % 2]; p.pos[0] = pos[0]; p.pos[1] = pos[1] + 1.1; p.pos[2] = pos[2]; p.color = col; p.want = Math.min(7, power) * (TF.opt.flash ? .18 : 1); p.rate = TF.opt.flash ? 2.5 : rate; if (!TF.opt.flash) p.power = p.want; };
const lightsFrame = dt => { for (const l of fireLamps) if (TF.lamps.indexOf(l) < 0) TF.lamps.push(l); for (const l of pulses) { if (TF.lamps.indexOf(l) < 0) TF.lamps.push(l); if (TF.opt.flash && l.want > l.power / .9 + .01) l.power = TF.damp(l.power, l.want, 5, dt); else { l.want = 0; l.power = TF.damp(l.power, 0, l.rate || 7, dt); } } };

/* =====================================================================================
   PERSISTENT FIRE
   ===================================================================================== */
const MAXI = 16, fires = [], pool = []; let card = null, clock = 0;
const mkCard = () => { const g = new TF.geo.Geo(); g.v([-.5, 0, 0], [0, 0, 1], 0, 0); g.v([.5, 0, 0], [0, 0, 1], 1, 0); g.v([.5, 1, 0], [0, 0, 1], 1, 1); g.v([-.5, 1, 0], [0, 0, 1], 0, 1); g.quad(0, 1, 2, 3); return g; };
/* layers of a jet: x, depth, width, height */
const JET = [[-.16, -1.6, .85, .80], [.20, -1.2, .8, .70], [0, -.6, 1.0, 1.0], [-.24, .1, .62, .46], [.24, .3, .62, .52], [.02, .8, .85, .72], [0, 1.5, .5, .36]];
const setI = (a, i, x, y, z, w, h, seed, al, rx = 0) => { const o = i * 16, c = Math.cos(rx), s = Math.sin(rx); a[o] = w; a[o + 1] = 0; a[o + 2] = 0; a[o + 3] = x; a[o + 4] = 0; a[o + 5] = h * c; a[o + 6] = -s; a[o + 7] = y; a[o + 8] = 0; a[o + 9] = h * s; a[o + 10] = c; a[o + 11] = z; a[o + 12] = seed; a[o + 13] = 1; a[o + 14] = 1; a[o + 15] = al; };
const takeNode = () => { let n = pool.pop(); if (!n) { card = card || mkCard(); n = TF.node({ name: 'fx-fire', geo: card, shadow: false, mat: TF.mat({ pat: 'fx_flame', blend: 'alpha', double: true, unlit: true, order: 4 }) }); n.inst = new Float32Array(MAXI * 16); n.instN = 0; } TF.root.add(n); n.visible = true; return n; };
const dead = { pos: [0, 0, 0], power: 0, stop() { }, dead: true };
/* kinds: jet (volcano), pool (flambé), wall (line of fire), nova (ring that runs outwards)
   pos is live: move h.pos or change h.power whenever you like */
const ignite = (kind, pos, o = {}) => { if (off()) return dead;
  if (fires.length >= 12) { const v = fires.find(f => f.dur < 9) || fires[0]; v.k = 0; v.stopping = true; }
  const f = { kind, pos: pos.slice(), power: o.power === undefined ? 1 : o.power, radius: o.radius || .25, dur: o.dur === undefined ? .9 : o.dur, t: 0, k: 0, col: ramp(o.color), stopping: false, node: takeNode(), seeds: [], fade: o.fade || .38, attack: o.attack || .16, smoke: o.smoke === undefined ? 1 : o.smoke, ember: o.ember === undefined ? 1 : o.ember, light: o.light === undefined ? 1 : o.light, blue: o.blue === undefined ? (kind === 'pool' ? 1 : .25) : o.blue, yaw: o.yaw || 0, len: o.len || 6, h: o.height || 2.2, front: o.front === undefined ? 0 : o.front, speed: o.speed || 3, quiet: !!o.quiet, stop() { this.stopping = true; } };
  f.gap = o.gap || .28; f.n = kind === 'jet' ? 7 : kind === 'wall' ? o.layers || (TF.gl.level === 0 ? 2 : 3) : kind === 'nova' ? 16 : Math.round(C(5 + f.radius * 14, 6, 13));
  if (kind === 'pool') { for (let i = 0; i < f.n; i++) { const r = Math.sqrt((i + .4) / f.n), a = i * 2.39996 + R(.4); f.seeds.push([Math.cos(a) * r, Math.sin(a) * r, Math.random(), r]); } f.seeds.sort((a, b) => a[1] - b[1]); }
  else for (let i = 0; i < f.n; i++) f.seeds.push([0, 0, Math.random(), 0]);
  if (kind === 'nova') { f.seeds.forEach((s, i) => { const a = i / f.n * TAU; s[0] = Math.cos(a); s[1] = Math.sin(a); }); f.seeds.sort((a, b) => a[1] - b[1]); }
  fires.push(f); return f; };
const killFire = f => { f.node.remove(); pool.push(f.node); f.gone = true; f.k = 0; };

const fireFrame = dt => {
  let total = 0; const cam = TF.cam, cap = pool.length; let li = 0; for (const l of fireLamps) l.power = 0;
  for (let i = fires.length - 1; i >= 0; i--) { const f = fires[i]; f.t += dt; if (f.t > f.dur) f.stopping = true;
    const slowR = TF.opt.flash ? .45 : 1;
    f.k = f.stopping ? f.k - dt / f.fade * (TF.opt.flash ? .7 : 1) : Math.min(1, f.k + dt / f.attack * slowR);
    if (f.k <= 0 && f.stopping) { killFire(f); fires.splice(i, 1); continue; }
    const n = f.node, m = n.mat, a = n.inst, p = Math.max(0, f.power), k = C(f.k), flick = TF.opt.flash ? 1 : 1 + .1 * TF.noise3(clock * 6, f.seeds[0][2] * 50, 0);
    m.color = f.col.mid; m.emit = f.col.core; m.p2[0] = f.col.outer[0]; m.p2[1] = f.col.outer[1]; m.p2[2] = f.col.outer[2]; m.p[0] = clock + f.seeds[0][2] * 40; m.p[1] = k; m.p[2] = f.blue; m.p[3] = f.kind === 'wall' ? 1 : 0;
    n.pos[0] = f.pos[0]; n.pos[1] = f.pos[1]; n.pos[2] = f.pos[2];
    const yaw = Math.atan2(cam.eye[0] - f.pos[0], cam.eye[2] - f.pos[2]); let H, spread = .1;
    if (f.kind === 'jet') { m.p2[3] = C((p - .4) * 1.2) * .7; n.rot[1] = yaw; H = 1.5 * Math.pow(p, .85) * flick * (.35 + .65 * TF.ease.out(k)); const w = Math.max(f.radius * 2.6, H * .66);
      for (let j = 0; j < 7; j++) { const q = JET[j]; setI(a, j, q[0] * w, -.03, q[1] * .12, w * q[2], H * q[3] * (.88 + .24 * TF.noise3(clock * 2.1, f.seeds[j][2] * 60, 1)), f.seeds[j][2], .95, -.1); } spread = w * .16; }
    else if (f.kind === 'pool') { m.p2[3] = .25; n.rot[1] = yaw; const grow = TF.ease.out(C(f.t / .55)), rad = f.radius * grow; H = (.5 + f.radius * 1.0) * Math.pow(p, .85) * flick;
      for (let j = 0; j < 3; j++) setI(a, f.n + j, 0, -.03, (j - 1) * rad * .55, rad * (2.5 - .5 * Math.abs(j - 1)), H * .55 * grow + .02, f.seeds[j][2] * .7 + .1, .85, -.1); for (let j = 0; j < f.n; j++) { const s = f.seeds[j], hh = H * (1.15 - .62 * s[3]) * (.72 + .5 * TF.noise3(clock * 1.7, s[2] * 90, 3)) * grow + .02; setI(a, j, s[0] * rad, -.02, s[1] * rad, Math.max(.2, hh * .75 + f.radius * .62), hh, s[2], .93, -.1); } spread = rad * .8; }
    else if (f.kind === 'wall') { n.rot[1] = f.yaw; H = f.h * Math.pow(p, .7) * flick; m.p2[3] = f.front > 0 ? f.t / f.front * 1.35 : 2; for (let j = 0; j < f.n; j++) { const z = (j - (f.n - 1) / 2) * f.gap; setI(a, j, (j % 2 ? .12 : -.1), -.04, z, f.len * (1 - .05 * (f.n - 1 - j)), H * (1.0 - .2 * j), f.seeds[j][2], .96, -.05); } spread = f.len * .42; }
    else { m.p2[3] = .4; n.rot[1] = 0; const rad = f.radius + f.speed * TF.ease.out(C(f.t / f.dur)); H = f.h * p * flick * (1 - .6 * C(f.t / f.dur)); for (let j = 0; j < f.n; j++) { const s = f.seeds[j]; setI(a, j, s[0] * rad, -.03, s[1] * rad * .8, rad * .4 + .35, H * (.8 + .4 * s[2]), s[2], .8, -.1); } spread = rad; }
    n.instN = f.n + (f.kind === 'pool' ? 3 : 0); n.instDirty = true;
    const e = p * k * (f.kind === 'wall' ? 2.2 * Math.min(1, f.h * f.h / 4) : f.kind === 'pool' ? .8 + f.radius : 1); total += e;
    /* light */
    if (f.light && li < 3) { const l = fireLamps[li++], q = TF.opt.flash ? 1 : 1 + .28 * TF.noise3(clock * 9, i * 7, 5); l.pos[0] = f.pos[0]; l.pos[1] = f.pos[1] + Math.min(.9, H * .35) + (f.kind === 'wall' ? .1 : .4); l.pos[2] = f.pos[2] - (f.kind === 'wall' ? .05 : .4); /* behind and above, so white food in front keeps its shading */ l.color = f.lc || (f.lc = [L(f.col.mid[0], f.col.core[0], .3), L(f.col.mid[1], f.col.core[1], .3), L(f.col.mid[2], f.col.core[2], .3)]); l.power = Math.min(f.kind === 'wall' ? 6.5 : 3.4, (f.kind === 'wall' ? 2.6 : 1.7) * e * q * f.light) * (TF.opt.flash ? .7 : 1); l.radius = 5 + Math.min(4, H * 1.6); }
    glow(f.pos[0], f.pos[2], spread + .55 + H * .3, f.col.mid, .30 * k * Math.min(1.4, p) * flick * (f.kind === 'wall' ? .5 : 1), f.kind === 'wall' ? f.len * .55 : 0);
    /* embers and soot */
    if (dt > 0 && f.kind !== 'nova') { const ne = N(dt * f.ember * (f.kind === 'wall' ? 75 : 20) * e / (f.kind === 'wall' ? 2 : 1)); for (let j = 0; j < ne; j++) emberAt(f, spread, H); const ns = N(dt * f.smoke * (f.kind === 'wall' ? 9 : 5) * Math.min(2, e)); for (let j = 0; j < ns; j++) { const x = f.pos[0] + R(-spread, spread) * (f.kind === 'wall' ? Math.cos(f.yaw) : 1); pSoot.size = .1 + H * .08; pSoot.size2 = .4 + H * .28; pSoot.alpha = .2; pSoot.life = R(1.1, 1.9); puff(x, f.pos[1] + H * .72, f.pos[2] - .1, R(-.2, .2), R(.7, 1.3), -.12, pSoot, true); } }
  }
  heatNow = TF.damp(heatNow, total, total > heatNow ? 8 : 2, dt);
};
let heatNow = 0;
const emberAt = (f, spread, H) => { const s = R(-spread, spread), x = f.pos[0] + s * (f.kind === 'wall' ? Math.cos(f.yaw) : 1), z = f.pos[2] + (f.kind === 'wall' ? -s * Math.sin(f.yaw) : R(-spread, spread)); pEmber.color = f.col.hexCore; pEmber.color2 = f.col.hexMid; pEmber.size = R(.008, .022); pEmber.life = R(.6, 1.6); puff(x, f.pos[1] + R(.1, .7) * H, z, R(-.4, .4), R(.8, 2.2) * (.6 + .3 * H), R(-.3, .3), pEmber); };

/* =====================================================================================
   FLAT EFFECTS ON THE STEEL: splats, oil, glow pools, shock rings (each one draw call)
   ===================================================================================== */
const flat = (pat, n, o) => { const g = TF.geo.plane(2, 2); const q = TF.node({ name: pat, geo: g, shadow: false, reflect: false, mat: TF.mat(Object.assign({ pat, double: true }, o)) }); q.inst = new Float32Array(n * 16); q.instN = 0; q.visible = false; q.max = n; return q; };
let nSplat, nGlow, nOil, nKiai;
const flatI = (node, x, y, z, rx, rz, a, r, g, b, al) => { if (node.instN >= node.max) return; const o = node.instN++ * 16, I = node.inst, c = Math.cos(a), s = Math.sin(a); I[o] = c * rx; I[o + 1] = 0; I[o + 2] = s * rz; I[o + 3] = x; I[o + 4] = 0; I[o + 5] = 1; I[o + 6] = 0; I[o + 7] = y; I[o + 8] = -s * rx; I[o + 9] = 0; I[o + 10] = c * rz; I[o + 11] = z; I[o + 12] = r; I[o + 13] = g; I[o + 14] = b; I[o + 15] = al; };
const glow = (x, z, r, c, al, rx = 0) => { if (nGlow && al > .004) flatI(nGlow, x, .016, z, rx || r, r, 0, c[0], c[1], c[2], Math.min(al, 1)); };
const shocks = [];   // {x,z,r,c,t,L,k}
const shock = (x, z, r, hex, life = .5, k = 1) => { if (shocks.length > 14) shocks.shift(); shocks.push({ x, z, r, c: TF.lin(hex), t: 0, L: life, k: k * (TF.opt.flash ? .5 : 1) }); };
const decals = [];   // {x,z,r,c,t,sec,a}
const decal = (x, z, r = .2, color = '#ffb01e', sec = 4) => { if (off()) return null; const g = TF.GRILL; if (Math.abs(x) > g.w / 2 - .02 || Math.abs(z) > g.d / 2 - .02) return null; if (decals.length >= 46) decals.shift(); const q = { x, z, r, c: TF.lin(color), t: 0, sec, a: R(TAU), y: .008 + (decals.length % 9) * .0014, stop() { this.t = Math.max(this.t, this.sec - .5); } }; decals.push(q); return q; };
const flatFrame = dt => {
  nSplat.instN = 0; for (let i = decals.length - 1; i >= 0; i--) { const q = decals[i]; q.t += dt; if (q.t >= q.sec) { decals.splice(i, 1); continue; } } for (const q of decals) { const pop = TF.ease.back(C(q.t / .16)), al = C((q.sec - q.t) / Math.min(1.4, q.sec * .5)); flatI(nSplat, q.x, q.y, q.z, q.r * pop, q.r * pop, q.a, q.c[0], q.c[1], q.c[2], al); }
  for (let i = shocks.length - 1; i >= 0; i--) { const q = shocks[i]; q.t += dt; const u = q.t / q.L; if (u >= 1) { shocks.splice(i, 1); continue; } const r = q.r * (.15 + .85 * TF.ease.out(u)); flatI(nGlow, q.x, .02, q.z, r, r, 0, q.c[0] * 1.25 * q.k, q.c[1] * 1.25 * q.k, q.c[2] * 1.25 * q.k, 2 + (1 - u) * .95); }
  for (const n of [nSplat, nGlow, nOil]) { n.visible = n.instN > 0; n.instDirty = true; } };

/* =====================================================================================
   PUBLIC API
   ===================================================================================== */
const hexOf = c => Array.isArray(c) ? c : (c || '#ffd070');
const FX = TF.fx = {
  /* fire(pos, {power, color, dur, radius, kind}) -> {pos, power, stop()}. dur:Infinity keeps burning. radius > .3 = pool of flames */
  fire(pos, o = {}) { if (off()) return dead; const kind = o.kind || ((o.radius || 0) > .3 ? 'pool' : 'jet'), h = ignite(kind, at3(pos), o), p = h.power;
    /* ignition whoomph */
    if (!h.quiet && !o.quiet && p > .3) { const c = h.col, n = N(14 * Math.min(2.2, p)); for (let i = 0; i < n; i++) { const a = R(TAU), v = R(.6, 2.4) * p; pSpark.color = c.hexCore; pSpark.color2 = c.hexMid; pSpark.life = R(.3, .8); pSpark.size = R(.009, .018); puff(h.pos[0], h.pos[1] + .05, h.pos[2], Math.cos(a) * v, R(1.5, 4) * Math.sqrt(p), Math.sin(a) * v, pSpark); } pulse(h.pos, c.mid, 2 * Math.min(2, p)); shock(h.pos[0], h.pos[2], .6 + .7 * p, c.hexMid, .45, .7); } return h; },
  /* a wall of fire along the segment from -> to; front > 0 makes it run along the line in that many seconds */
  flameWave(from, to, o) { if (off()) return dead; if (!o) { o = {}; if (Math.abs(to[0] - from[0]) > 5) { /* a bare grill-wide call is the show opener: give it a towering back row */ o.height = 2.3; later(.06, () => FX.flameWave([from[0] - .3, from[1], from[2] - .75], [to[0] + .3, to[1], to[2] - .75], { height: 4.4, light: 0, run: .5 })); } } const a = at3(from), b = at3(to), dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz) || 1; const c = ramp(o.color), run = o.run === undefined ? .55 : o.run;
    const h = ignite('wall', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], { layers: o.layers, gap: o.gap, len: len * 1.12, yaw: Math.atan2(-dz, dx), height: o.height || 2.5, power: o.power || 1, dur: o.dur === undefined ? 1.5 : o.dur, color: o.color, front: run, attack: .1, fade: o.fade || .55, blue: o.blue === undefined ? .12 : o.blue, smoke: o.smoke, ember: o.ember, light: o.light });
    const st = Math.max(6, Math.round(len * 3)); for (let i = 0; i <= st; i++) { const u = i / st; later(u * run, () => { const x = a[0] + dx * u, z = a[2] + dz * u; pSpark.color = c.hexCore; pSpark.color2 = c.hexMid; for (let j = N(5); j > 0; j--) { pSpark.life = R(.4, 1); pSpark.size = R(.01, .02); puff(x, .06, z, R(-1.6, 1.6), R(2, 5.5), R(-1.2, 1.2), pSpark); } if (i % 4 === 0) shock(x, z, .8, c.hexMid, .4, .7); }); } return h; },
  /* opener: three lines, the back one towering, meeting in the middle of the grill */
  fireWall(o = {}) { if (off()) return dead; const w = TF.GRILL.w / 2 - .12, h = o.height || 4.4, d = o.dur || 1.5; const back = FX.flameWave([-w, .02, -.55], [w, .02, -.55], { height: h, dur: d, color: o.color, run: .42 }); later(.1, () => FX.flameWave([w, .02, .25], [-w, .02, .25], { height: h * .5, layers: 2, dur: d * .75, color: o.color, run: .42, light: 0, smoke: 0 })); lastWall = clock; if (!TF.opt.motion) TF.cam.shake(.35); return back; },
  /* ring of flame that runs outwards */
  nova(pos, o = {}) { if (off()) return dead; const p = at3(pos), h = ignite('nova', p, { power: 1, dur: o.dur || .55, radius: .2, speed: o.speed || 3, height: o.height || .9, color: o.color, fade: .25, attack: .06, smoke: 0, ember: 0, blue: 0 }); shock(p[0], p[2], (o.speed || 3) * 1.15, h.col.hexMid, (o.dur || .55) * 1.3, 1.2); return h; },
  smoke(pos, n = 4, o = {}) { if (off()) return; const p = at3(pos); if (o.color) { pSmoke.color = o.color; pSmoke.color2 = o.color; } for (let i = N(n); i > 0; i--) { pSmoke.life = R(1.1, 1.9); pSmoke.size = R(.06, .13); pSmoke.size2 = R(.35, .6); pSmoke.alpha = .24; puff(p[0] + R(-.1, .1), p[1] + R(0, .08), p[2] + R(-.1, .1), R(-.25, .25), R(.5, 1), R(-.15, .1), pSmoke); } pSmoke.color = '#b9b0a8'; pSmoke.color2 = '#80786f'; },
  steam(pos, n = 5) { if (off()) return; const p = at3(pos); for (let i = N(n); i > 0; i--) { pSteam.life = R(.9, 1.7); pSteam.size = R(.05, .09); pSteam.size2 = R(.25, .45); pSteam.alpha = .3; puff(p[0] + R(-.16, .16), p[1] + R(0, .06), p[2] + R(-.12, .12), R(-.15, .15), R(.5, 1.05), R(-.1, .05), pSteam); } },
  sparks(pos, n = 14, color = '#ffd070') { if (off()) return; const p = at3(pos); pSpark.color = hexOf(color); pSpark.color2 = TF.mixHex(hexOf(color), '#ff5a10', .45); for (let i = N(n); i > 0; i--) { const a = R(TAU), v = R(.8, 3.2); pSpark.life = R(.25, .7); pSpark.size = R(.009, .018); puff(p[0], p[1], p[2], Math.cos(a) * v, R(1, 4.2), Math.sin(a) * v, pSpark); } },
  /* comic splat: droplets fly, puddle stays on the steel for a while */
  splat(pos, color = '#ffb81e', o = {}) { if (off()) return; const p = at3(pos), sz = o.size || 1; lastSplat = clock; pDrop.color = color; pDrop.color2 = color; for (let i = N(18 * sz); i > 0; i--) { const a = R(TAU), v = R(.5, 2.6); pDrop.life = R(.35, .75); pDrop.size = R(.016, .042) * sz; puff(p[0], Math.max(.05, p[1]), p[2], Math.cos(a) * v, R(1, 3.4), Math.sin(a) * v, pDrop); } const sec = o.sec || 5; decal(p[0], p[2], .34 * sz, color, sec); for (let i = 0; i < 5; i++) { const a = R(TAU), r = R(.32, .72) * sz; later(R(.12, .34), () => decal(p[0] + Math.cos(a) * r, p[2] + Math.sin(a) * r, R(.05, .12) * sz, color, sec * R(.6, .95))); } shock(p[0], p[2], .5 * sz, '#ffffff', .25, .25); },
  /* wet spot, sauce, ink... stays for sec seconds: decal(x, z, radius, color, seconds) */
  decal,
  confetti(pos, n = 40, colors) { if (off()) return; const p = at3(pos), cs = colors || ['#ff3f62', '#ffc92e', '#2fc6a4', '#4796ea', '#fff4e0', '#ff8a2a']; for (let i = N(n); i > 0; i--) { const c = TF.pick(cs), a = R(TAU), v = R(.4, 2.6); pConf.color = c; pConf.color2 = c; pConf.size = pConf.size2 = R(.022, .042); pConf.life = R(1.8, 3.4); pConf.spin = R(-7, 7); puff(p[0], p[1], p[2], Math.cos(a) * v, R(2.4, 5.6), Math.sin(a) * v * .7, pConf); } },
  petals(pos, n = 16) { if (off()) return; const p = at3(pos); for (let i = N(n); i > 0; i--) { pPetal.size = R(.03, .055); pPetal.size2 = pPetal.size; pPetal.life = R(3, 5); pPetal.spin = R(-2, 2); puff(p[0] + R(-1.2, 1.2), p[1] + R(0, .8), p[2] + R(-.8, .8), R(-.5, .5), R(-.1, .5), R(-.3, .3), pPetal); } },
  ring(pos, color = '#ffffff', o = {}) { if (off()) return; const p = at3(pos); if (p[1] < .25) shock(p[0], p[2], o.size || .8, hexOf(color), .45, .9); else { pRing.color = hexOf(color); pRing.color2 = pRing.color; pRing.size2 = o.size || .7; pRing.life = .4; pRing.alpha = .55; puff(p[0], p[1], p[2], 0, 0, 0, pRing); } },
  star(pos, color = '#ffd050', size = .5) { if (off()) return; const p = at3(pos); pStar.color = hexOf(color); pStar.color2 = pStar.color; pStar.size = size * .3; pStar.size2 = size; pStar.life = .28 + size * .3; pStar.rot = 0; pStar.spin = 0; pStar.glow = TF.opt.flash ? 1 : 1.7; puff(p[0], p[1], p[2], 0, 0, 0, pStar); },
  burst(pos, color = '#ffd070', n = 16) { if (off()) return; FX.sparks(pos, n, color); FX.ring(pos, color); },
  ember(pos, n = 6, color) { if (off()) return; const p = at3(pos), c = ramp(color); pEmber.color = c.hexCore; pEmber.color2 = c.hexMid; for (let i = N(n); i > 0; i--) { pEmber.life = R(.7, 1.7); pEmber.size = R(.008, .02); puff(p[0] + R(-.2, .2), p[1] + R(0, .2), p[2] + R(-.2, .2), R(-.5, .5), R(.7, 1.9), R(-.4, .4), pEmber); } },
  /* glowing ribbon behind a flying node. Returns {color(hex), stop()} */
  trailFor(node, o = {}) { if (off() || !node) return { color() { }, stop() { } }; for (const q of trails) if (q.node === node) { q.t = 0; q.sec = o.sec || 1; if (o.color) q.tr.color(o.color); return q; } if (trails.length >= 14) trails[0].stop(); const q = { node, t: 0, sec: o.sec === undefined ? 1 : o.sec, tr: TF.trail({ color: hexOf(o.color || '#ffd890'), width: o.width || .055, life: o.life || .3, glow: o.glow || 1.5 }), embers: o.embers || 0, color(h) { q.tr.color(h); }, stop() { q.sec = 0; } }; trails.push(q); return q; },
  /* rising streak, then a chrysanthemum of sparks */
  firework(pos, o = {}) { if (off()) return; const p = at3(pos), col = o.color || TF.pick(['#ffc83c', '#ff5470', '#5ad1ff', '#8dff9a', '#ff9a3c', '#d79bff']), up = .38; const y0 = Math.max(.1, p[1] - 1.4); for (let i = 0; i < 9; i++) later(i * up / 9, () => { pEmber.color = '#fff0c0'; pEmber.color2 = col; pEmber.life = .4; pEmber.size = .02; puff(p[0] + Math.sin(i * 1.3) * .02, y0 + (p[1] - y0) * TF.ease.out(i / 9), p[2], R(-.1, .1), .3, 0, pEmber); });
    later(up, () => { const n = N(46), s = o.size || 1; pSpark.color = '#fff2cc'; pSpark.color2 = col; const g0 = pSpark.grav, d0 = pSpark.drag, f0 = pSpark.floor; pSpark.grav = 1.5; pSpark.drag = 1.9; pSpark.floor = undefined; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996, v = R(2.7, 3.3) * s; pSpark.life = R(.7, 1.15); pSpark.size = R(.012, .02); puff(p[0], p[1], p[2], Math.cos(a) * r * v, y * v, Math.sin(a) * r * v, pSpark); } for (let i = n >> 1; i > 0; i--) { const a = R(TAU), v = R(.3, 1.5) * s; pSpark.life = R(.5, .9); pSpark.color2 = '#ffffff'; puff(p[0], p[1], p[2], Math.cos(a) * v, R(-1, 1.6) * s, Math.sin(a) * v, pSpark); } pSpark.grav = g0; pSpark.drag = d0; pSpark.floor = f0; if (!TF.opt.flash) { pGlow.color = col; pGlow.size = .3; pGlow.size2 = 1.3 * s; pGlow.life = .35; pGlow.glow = .7; puff(p[0], p[1], p[2], 0, 0, 0, pGlow); } pulse(p, TF.lin(col), 3, 5); }); },
  /* a burst of oil spitting; call it once or repeatedly */
  sizzle(pos, strength = 1) { if (off()) return; const p = at3(pos); spit(p[0], p[1] + .01, p[2], .3, 7 * strength); FX.steam([p[0], p[1] + .05, p[2]], 1.6 * strength); },
  /* light pulse without white-out: respects the photosensitive option */
  pulse(pos, color = '#ff8a30', power = 3) { if (!off()) pulse(at3(pos), TF.lin(color), power); },
  shock(pos, r = 1, color = '#ffd070', sec = .5) { if (!off()) { const p = at3(pos); shock(p[0], p[2], r, color, sec); } },
  heat: () => heatNow, clear() { for (const f of fires) killFire(f); fires.length = 0; jobs = []; decals.length = 0; shocks.length = 0; for (const q of trails) q.tr.kill(); trails.length = 0; dishFx.clear(); }
};
let lastWall = -9, lastSplat = -9; const trails = [];
const spit = (x, y, z, r, n) => { for (let i = N(n); i > 0; i--) { const a = R(TAU), q = r * R(.6, 1.1); pOil.life = R(.16, .42); pOil.size = R(.006, .015); puff(x + Math.cos(a) * q, y, z + Math.sin(a) * q, Math.cos(a) * R(.1, .9), R(.6, 1.9), Math.sin(a) * R(.1, .9), pOil, true); } };

/* =====================================================================================
   AUTOMATIC AMBIENCE
   ===================================================================================== */
const dishFx = new Map(); const OILC = [.62, .30, .055];
const dishFrame = dt => { nOil.instN = 0; const S = G.S; if (S) for (const d of G.dishes) { if (d.phase !== 'cook' && d.phase !== 'burnt' && d.phase !== 'hand2') { const f = dishFx.get(d); if (f && f.fire) { f.fire.stop(); f.fire = null; } if (f) f.oil = TF.damp(f.oil, 0, 8, dt); if (f && f.oil > .03) flatI(nOil, d.x, .005, d.z, .47, .47, 0, OILC[0], OILC[1], OILC[2], f.oil); continue; }
    let f = dishFx.get(d); if (!f) dishFx.set(d, f = { oil: 0, fire: null, y: .1 }); const s = G.cookState(d), ph = s.ph, x = d.node.pos[0], z = d.node.pos[2], air = d.node.pos[1] > .25; if (Math.hypot(x - d.x, z - d.z) > .3) continue;
    const heat = ph === 'cook' ? .35 + .5 * s.p : ph === 'ready' ? .95 : ph === 'late' ? 1 : 0; f.oil = TF.damp(f.oil, ph === 'burnt' ? 1.4 : air ? .5 : heat, 4, dt); flatI(nOil, d.x, .005, d.z, .47, .47, 0, OILC[0], OILC[1], OILC[2], f.oil);
    if (dt <= 0 || air) continue; spit(x, .03, z, .30, dt * (6 + 26 * heat) * (ph === 'burnt' ? .2 : 1));
    if (ph === 'cook' || ph === 'ready') { for (let i = N(dt * (1.5 + 5 * heat)); i > 0; i--) { pSteam.life = R(.9, 1.6); pSteam.size = R(.04, .07); pSteam.size2 = R(.2, .36); pSteam.alpha = .13 + .16 * heat; puff(x + R(-.22, .22), .14, z + R(-.16, .1), R(-.08, .08), R(.45, .85), -.05, pSteam, true); } }
    else if (ph === 'late') for (let i = N(dt * (6 + 9 * s.p)); i > 0; i--) { const g = L(.55, .22, s.p); pSmoke.color = pSmoke.color2 = [g, g * .93, g * .88]; pSmoke.life = R(1, 1.7); pSmoke.size = .07; pSmoke.size2 = R(.3, .5); pSmoke.alpha = .24 + .12 * s.p; puff(x + R(-.18, .18), .14, z + R(-.14, .08), R(-.1, .1), R(.6, 1.1), -.08, pSmoke, true); }
    else { for (let i = N(dt * 13); i > 0; i--) { pSoot.life = R(1.2, 2); pSoot.size = .1; pSoot.size2 = R(.45, .7); pSoot.alpha = .5; puff(x + R(-.16, .16), .3, z + R(-.12, .06), R(-.15, .15), R(.8, 1.4), -.12, pSoot, true); } if (!f.fire) f.fire = FX.fire([x, .08, z], { power: .5, dur: Infinity, radius: .16, smoke: 0, blue: 0, quiet: true, light: .6, color: '#ff5a12' }); f.fire.pos[0] = x; f.fire.pos[2] = z; } }
  pSmoke.color = '#b9b0a8'; pSmoke.color2 = '#80786f'; if (dishFx.size) for (const [d, f] of dishFx) if (!S || G.dishes.indexOf(d) < 0) { if (f.fire) f.fire.stop(); dishFx.delete(d); } };

/* ribbons following flying food */
const trailFrame = dt => { for (let i = trails.length - 1; i >= 0; i--) { const q = trails[i]; q.t += dt; let on = q.t < q.sec, n = q.node; if (on) { while (n.parent) n = n.parent; on = n === TF.root; } if (!on) { q.tr.kill(); trails.splice(i, 1); continue; } const p = q.node.worldPos(); q.tr.push(p); if (q.embers && dt > 0) FX.ember(p, q.embers * dt); } };

/* combo heat round the spatula, and the kiai state */
let warm = 0, kiai = 0, wasK = false, handTrail = null, kiaiT = 0, edge = [];
const showFrame = dt => { const S = G.S, playing = !!(S && S.phase !== 'over'), combo = playing ? S.combo : 0, on = !!(playing && S.kiaiT > 0);
  warm = TF.damp(warm, C((combo - 2) / 8), 2.5, dt); kiai = TF.damp(kiai, on ? 1 : 0, on ? 7 : 4, dt); if (kiai < .004) kiai = 0;
  const h = TF.hand.pos, c = ramp(); /* sparks and a hot ribbon follow the spatula from combo 3 and up */
  if (playing && dt > 0 && !TF.hand.hidden && (warm > .05 || on)) { const k = on ? 1 : warm; for (let i = N(dt * (5 + 34 * k)); i > 0; i--) { const a = R(TAU), r = R(.2, .32); pEmber.color = c.hexCore; pEmber.color2 = c.hexMid; pEmber.life = R(.35, .9); pEmber.size = R(.006, .015); puff(h[0] + Math.cos(a) * r, h[1] + .02, h[2] + Math.sin(a) * r, -Math.sin(a) * 1.1 - TF.hand.vel[0] * .06, R(.5, 1.3), Math.cos(a) * 1.1, pEmber, true); }
    if (k > .3) { if (!handTrail) handTrail = TF.trail({ color: c.hexMid, width: .10, life: .2, glow: .9 }); handTrail.w = .05 + .07 * k; handTrail.push([h[0], h[1] + .03, h[2]]); } }
  if (handTrail && !(playing && (warm > .3 || on))) { handTrail.kill(); handTrail = null; }
  /* kiai: ring of fire round the grill, embers from everywhere */
  if (on && dt > 0) { kiaiT += dt; const w = TF.GRILL.w / 2, d = TF.GRILL.d / 2; for (let i = N(dt * 62); i > 0; i--) { const side = R(), x = side < .5 ? R(-w, w) : (Math.random() < .5 ? -w : w) + R(-.3, .3), z = side < .5 ? -d - R(.1) : R(-d, d + .6); pEmber.color = c.hexCore; pEmber.color2 = c.hexMid; pEmber.life = R(1, 2.2); pEmber.size = R(.008, .024); puff(x, R(.4), z, R(-.3, .3), R(1, 2.4), R(-.2, .2), pEmber); } }
  if (wasK && !on) kiaiEnd(); wasK = on; };
/* glued to the lens, so it is placed after the camera has moved */
const lensFrame = () => { const c = ramp();
  if (nKiai) { nKiai.visible = kiai > .01; if (nKiai.visible) { const cam = TF.cam, f = TF.v.norm(TF.v.sub(cam.at, cam.eye)), D = .32, hh = Math.tan(cam.fov * Math.PI / 360) * D * 1.04, asp = TF.gl.w / TF.gl.h; nKiai.pos[0] = cam.eye[0] + f[0] * D; nKiai.pos[1] = cam.eye[1] + f[1] * D; nKiai.pos[2] = cam.eye[2] + f[2] * D; nKiai.rot[1] = Math.atan2(-f[0], -f[2]); nKiai.rot[0] = Math.asin(C(f[1], -1, 1)); nKiai.scl[0] = hh * 2 * asp; nKiai.scl[1] = hh * 2; const m = nKiai.mat; m.p[0] = clock * 1.5 % 500; m.p[1] = kiai * (TF.opt.motion ? .55 : 1); m.p[2] = TF.opt.motion || TF.opt.flash ? 1 : 0; m.p[3] = asp; m.color = c.mid; m.emit = c.core; } } };
const kiaiStart = () => { const c = ramp(), w = TF.GRILL.w / 2, d = TF.GRILL.d / 2, h = TF.hand.pos; kiaiT = 0; FX.nova([h[0], .03, h[2]], { speed: 3.8, height: .72, dur: .5 }); FX.star([h[0], h[1] + .55, h[2]], c.hexCore, .85); pulse(h, c.mid, 2.6, 4); if (!TF.opt.motion) { TF.cam.shake(.5); TF.cam.punch(.8); }
  const o = { height: .55, dur: Infinity, run: .5, smoke: 0, ember: 3, light: 0, blue: 0, layers: 2, gap: .09 }; edge = [FX.flameWave([-w, 0, -d - .02], [w, 0, -d - .02], Object.assign({}, o, { light: 5 })), FX.flameWave([-w - .05, 0, d], [-w - .05, 0, -d], o), FX.flameWave([w + .05, 0, d], [w + .05, 0, -d], o)]; };
const kiaiEnd = () => { edge.forEach(e => e.stop()); edge = []; const c = ramp(); FX.nova([0, .03, .1], { speed: 4.6, height: 1.2, dur: .7 }); shock(0, 0, 4.2, c.hexCore, .8, 1.2); shock(0, 0, 2.6, c.hexMid, .5, .6); FX.sparks([0, .3, 0], 40, c.hexCore); pulse([0, .5, 0], c.core, 6, 4); shockAb = 1; if (!TF.opt.motion) TF.cam.shake(.55); };
let shockAb = 0;

/* =====================================================================================
   GRADE: relative nudges on TF.post. If somebody else writes a value, that becomes the new base.
   ===================================================================================== */
const grade = {}; const put = (k, d) => { const P = TF.post, g = grade[k] || (grade[k] = { base: P[k], wrote: P[k] }); if (P[k] !== g.wrote) g.base = Math.abs(P[k] - g.wrote) < Math.abs(P[k] - g.base) ? P[k] - (g.d || 0) : P[k]; /* nearer to our value = someone easing it, nearer to the base = someone setting it */ g.d = d; g.wrote = P[k] = g.base + d; };
const tint = { base: [1, 1, 1], wrote: null }, tintOut = [1, 1, 1];
const gradeFrame = dt => { shockAb = Math.max(0, shockAb - dt * 2.2); const w = warm * (1 - kiai), k = kiai, f = TF.opt.flash ? .5 : 1, h = Math.min(1, heatNow / 3);
  put('haze', Math.min(2.6, Math.max(0, heatNow - .6) * .9) + w * .5 + k * .7); put('aberr', (k * .18 + shockAb * 1.4) * (TF.opt.motion || TF.game.paused ? 0 : 1)); put('sat', w * .06 + k * .06); put('contrast', w * .02 + k * .06); put('vignette', w * .06 + k * .11 + h * .05); put('bloom', w * .04 + k * .10 * f); put('dof', -k * .9 * (grade.dof ? grade.dof.base : TF.post.dof)); 
  const t = TF.post.tint; if (t !== tintOut) tint.base = t.slice(); tintOut[0] = tint.base[0] * (1 + w * .035 + k * .055); tintOut[1] = tint.base[1] * (1 - k * .015); tintOut[2] = tint.base[2] * (1 - w * .06 - k * .10); TF.post.tint = tintOut; };

/* =====================================================================================
   EVENTS
   ===================================================================================== */
const quiet = fn => d => { if (!off()) fn(d); };
const ev = (n, fn) => TF.on(n, quiet(fn));
const qCol = q => q === 'perfect' ? TF.pal.gold : q === 'over' ? TF.pal.late : TF.pal.good;
let lastQ = 'good';
ev('land', e => { lastQ = e.q; const p = e.at || TF.hand.pos, b = C(e.big || 0), low = e.quiet || (e.stale !== undefined && e.stale < .15), perfect = e.q === 'perfect', col = qCol(e.q);
  /* the ribbon behind the food answers with the quality colour */
  for (const q of trails) q.tr.color(col);
  if (low) { FX.steam(p, 2); return; }
  if (perfect) { FX.star([p[0], p[1] + .05, p[2]], TF.pal.gold, .36 + .5 * b); FX.ring([p[0], Math.max(.3, p[1]), p[2]], TF.pal.gold, { size: .36 + .4 * b }); FX.sparks(p, 6 + 18 * b, TF.pal.gold); for (let i = N(2 + 4 * b); i > 0; i--) later(R(.05, .3), () => FX.star([p[0] + R(-.4, .4), p[1] + R(-.05, .45), p[2] + R(-.1, .2)], '#fff2c0', R(.1, .2))); }
  else { FX.sparks(p, 3 + 18 * b, col); if (b > .25) FX.ring([p[0], Math.max(.3, p[1]), p[2]], col, { size: .3 + .5 * b }); }
  if (b > .3) { shock(p[0], p[2], .7 + 1.7 * b, perfect ? TF.pal.gold : '#ff9a40', .5, .5 + .5 * b); pulse(p, TF.lin(perfect ? '#ffb840' : '#ff8a30'), 1 + 1.8 * b); FX.ember([p[0], .1, p[2]], 10 * b); }
  if (b > .85 && !(kiai > .1) && e.id !== 'opener') { FX.nova([p[0], .03, p[2]], { speed: 1.6, height: .42, dur: .38 }); }
  if (/fire burst/i.test(e.name || '') && clock - lastWall > 1 && !fires.some(f => f.kind === 'wall' && f.t < 2)) FX.fireWall(); });
const SPL = { egg: '#ffb515', onion: '#f3ead8', shrimp: '#ff9a78', steak: '#4a1a0c', rice: '#fff6e2', noodles: '#c8772a', gyoza: '#e9d3a0', scallop: '#ffeccc', zucchini: '#9ccf5a', lobster: '#ff6a3c', flambe: '#ffd27a', crepe: '#ffe6ae', mochi: '#ffc9dc' };
ev('fail', e => { const p = at3(e.at), wet = /splat|drop|spill|egg/.test(e.kind || ''); if (e.kind === 'splat' || (wet && SPL[e.id])) { if (clock - lastSplat > .2) FX.splat([p[0], .06, p[2]], SPL[e.id] || '#ffb515'); } 
  /* cartoon puff and dizzy stars */
  for (let i = N(9); i > 0; i--) { const a = i / 9 * TAU + R(.4), v = R(.8, 1.5); pSmoke.color = '#fff3e2'; pSmoke.color2 = '#d8c3ae'; pSmoke.life = R(.45, .8); pSmoke.size = .06; pSmoke.size2 = R(.16, .28); pSmoke.alpha = .55; puff(p[0], Math.max(.12, p[1]), p[2], Math.cos(a) * v, R(.1, .7), Math.sin(a) * v * .8, pSmoke); } pSmoke.color = '#b9b0a8'; pSmoke.color2 = '#80786f';
  for (let i = 0; i < 5; i++) { const a0 = i / 5 * TAU; for (let j = 0; j < 4; j++) later(.08 + j * .13, () => FX.star([p[0] + Math.cos(a0 + j * .8) * .3, Math.max(.3, p[1]) + .28 + .05 * j, p[2] + Math.sin(a0 + j * .8) * .16], '#ffe27a', .13)); } });
ev('toss', e => { if (!e.node) return; const hot = G.S && G.S.kiaiT > 0, c = ramp(); FX.trailFor(e.node, { color: hot ? c.hexMid : lastQ === 'perfect' ? TF.pal.gold : '#ffe9c4', sec: (e.T || 1) + .15, width: hot ? .1 : .05, embers: hot ? 60 : warm > .5 ? 22 : 0 }); });
ev('throw', e => { if (e.from) FX.sparks(e.from, 4, '#ffe9c4'); });
ev('beat', e => { if (!e.at) return; const p = at3(e.at); shock(p[0], p[2], e.q === 'perfect' ? .75 : .5, qCol(e.q), .35, .8); FX.sparks([p[0], .05, p[2]], e.q === 'perfect' ? 7 : 3, qCol(e.q)); });
ev('cut', e => { if (!e.a || !e.b) return; const a = at3(e.a), b = at3(e.b), dx = b[0] - a[0], dz = b[2] - a[2]; if (TF.particles.count < SOFT) { pSlash.stretch = .5 / 1.2; puff((a[0] + b[0]) / 2, .24, (a[2] + b[2]) / 2, dx * 1.2, 0, dz * 1.2, pSlash); } for (let i = N(5); i > 0; i--) { const u = R(); pSpark.color = '#fff'; pSpark.color2 = '#ffd9a0'; pSpark.life = R(.15, .35); pSpark.size = .008; puff(a[0] + dx * u, .1, a[2] + dz * u, dx * R(.4, 2), R(.5, 1.6), dz * R(.4, 2), pSpark); } });
ev('tend', e => { const d = e.d; FX.sizzle([d.x, .04, d.z], e.q === 'perfect' ? 2.2 : 1.4); if (e.q === 'perfect') FX.star([d.x, .3, d.z], TF.pal.gold, .3); });
ev('second', e => FX.sizzle([e.d.x, .04, e.d.z], 1.5));
ev('stride', e => { FX.ring([e.d.x, .5, e.d.z], TF.pal.good, { size: .5 }); FX.sparks([e.d.x, .3, e.d.z], 8, TF.pal.good); });
ev('dishReady', e => { FX.sizzle([e.d.x, .04, e.d.z], 1.3); FX.star([e.d.x + .2, .34, e.d.z], TF.pal.ready, .22); });
ev('burn', e => { const d = e.d; FX.smoke([d.x, .15, d.z], 8, { color: '#1c1613' }); FX.sparks([d.x, .1, d.z], 12, '#ff7a30'); FX.fire([d.x, .06, d.z], { power: .85, dur: .5, radius: .2, smoke: 1, blue: 0 }); later(.4, () => decal(d.x, d.z, .4, '#120c09', 7)); });
ev('scrape', e => { const d = e.d; FX.sparks([d.x, .05, d.z], 12, '#ffcf90'); FX.smoke([d.x, .1, d.z], 4, { color: '#3a322c' }); });
ev('plate', e => { let p; try { p = TF.guests.plate(e.guest); } catch (_) { } if (!p) return; const c = qCol(e.q), sh = e.share === undefined ? 1 : e.share; FX.steam([p[0], p[1] + .12, p[2]], 3 * sh); if (e.q === 'over') return; const n = N((e.q === 'perfect' ? 7 : 3) * (.4 + .6 * sh)); for (let i = 0; i < n; i++) { const a = i / n * TAU; later(i * .035, () => FX.star([p[0] + Math.cos(a) * .3, p[1] + .12 + R(.22), p[2] + Math.sin(a) * .2], c, R(.12, .24))); } if (sh > .4) FX.ring([p[0], p[1] + .3, p[2]], c, { size: e.q === 'perfect' ? .55 : .38 }); });
ev('kiaiReady', () => { const h = TF.hand.pos, c = ramp(); FX.ring([h[0], .6, h[2]], c.hexCore, { size: .9 }); FX.ember([h[0], .2, h[2]], 26); FX.star([h[0], .6, h[2]], c.hexCore, .7); });
ev('kiai', e => { if (e.on) kiaiStart(); });
ev('comboLost', e => { const h = TF.hand.pos; if (e.combo > 2) FX.smoke([h[0], .3, h[2]], 5); });
ev('combo', () => { const h = TF.hand.pos, c = ramp(); FX.star([h[0], .8, h[2]], TF.pal.gold, 1.1); FX.nova([h[0], .03, h[2]], { speed: 2, height: .6 }); FX.confetti([h[0], .5, h[2]], 14, [c.hexCore, c.hexMid, '#fff4d8']); });
ev('requestDone', () => { for (let i = 0; i < 3; i++) FX.sparks([R(-2.4, 2.4), 1.3, -2.4], 8, TF.pal.gold); });
const show = (n, gap = .42) => { for (let i = 0; i < n; i++) later(.15 + i * gap, () => FX.firework([(i % 2 ? 1 : -1) * R(.7, 2.9), R(1.15, 1.75), R(-3, -1.7)])); };
ev('dessertDone', () => { FX.confetti([-2.6, .2, -.9], 32); FX.confetti([2.6, .2, -.9], 32); FX.petals([0, 1.9, -.6], 20); show(4); });
ev('phase', e => { if (e.phase === 'dessert') { FX.petals([-1.6, 1.9, -.8], 16); FX.petals([1.6, 1.9, -.8], 16); } if (e.phase === 'over') { for (const f of fires) f.stop(); edge = []; } });
ev('shiftEnd', r => { if (r.stars >= 3) { FX.confetti([-2.9, .2, -.6], 50); FX.confetti([2.9, .2, -.6], 50); show(9, .5); FX.fireWall({ height: 2.6, dur: .9 }); } else if (r.stars >= 1) { FX.confetti([0, .2, -1], 20 * r.stars); show(r.stars); } });
TF.on('mode', () => { FX.clear(); warm = kiai = 0; wasK = false; edge = []; heatNow = 0; lastQ = 'good'; });

/* =====================================================================================
   MODULE
   ===================================================================================== */
TF.mod({ name: 'fx',
  init() { nSplat = flat('fx_splat', 46, { rough: .3 }); nGlow = flat('fx_glow', 40, { blend: 'add', unlit: true, order: 1 }); nOil = flat('fx_oil', 8, { blend: 'alpha', rough: .06, order: 0 }); nKiai = TF.node({ name: 'fx-kiai', geo: mkCard().move(0, -.5, 0), shadow: false, reflect: false, visible: false, mat: TF.mat({ pat: 'fx_kiai', blend: 'alpha', unlit: true, double: true, order: 90 }) }); TF.root.add(nSplat, nGlow, nOil, nKiai); },
  frame(dt) { if (off() || !nGlow) return; if (G.paused) dt = 0; const vt = dt * (G.S && G.S.kiaiT > 0 ? .6 : 1); clock += vt; nGlow.instN = 0; if (jobs.length && vt > 0) { const due = []; let j = 0; for (const q of jobs) { q.t -= vt; if (q.t <= 0) due.push(q); else jobs[j++] = q; } jobs.length = j; for (const q of due) q.fn(); }
    dishFrame(vt); fireFrame(vt); trailFrame(vt); showFrame(dt); flatFrame(vt); lightsFrame(dt); gradeFrame(dt); },
  lens() { if (!off() && nGlow) lensFrame(); }
});
})();

