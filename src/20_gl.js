/* TeppanYaki: Freestyle — renderer. HDR forward pass, soft shadows, planar grill reflection, bloom, depth of field, heat haze. No libraries. */
(() => {
'use strict';
const TF = window.TF, V = TF.v, M = TF.m;
let gl, cv, half = true;
const R = TF.gl = { w: 1, h: 1, scale: 1, time: 0, level: 2, stats: { draws: 0, tris: 0 } };

/* ---------- scene graph ---------- */
let NID = 0;
class Node {
  constructor(o = {}) { this.id = ++NID; this.pos = o.pos || [0, 0, 0]; this.rot = o.rot || [0, 0, 0]; const s = o.scale === undefined ? 1 : o.scale; this.scl = Array.isArray(s) ? s : [s, s, s]; this.geo = o.geo || null; this.mat = o.mat || null; this.kids = []; this.parent = null; this.visible = o.visible !== false; this.inst = o.inst || null; this.tint = o.tint || [1, 1, 1, 1]; this.shadow = o.shadow !== false; this.reflect = o.reflect !== false; this.world = M.id(); this.name = o.name || ''; if (o.kids) o.kids.forEach(k => k && this.add(k)); }
  add(...k) { for (const c of k) { if (c.parent) c.parent.remove(c); c.parent = this; this.kids.push(c); } return this; }
  remove(c) { if (c === undefined) { if (this.parent) this.parent.remove(this); return this; } const i = this.kids.indexOf(c); if (i >= 0) { this.kids.splice(i, 1); c.parent = null; } return this; }
  set scale(s) { if (Array.isArray(s)) this.scl = s; else this.scl = [s, s, s]; } get scale() { return this.scl; }
  walk(f) { f(this); for (const k of this.kids) k.walk(f); return this; }
  find(n) { if (this.name === n) return this; for (const k of this.kids) { const r = k.find(n); if (r) return r; } return null; }
  /* world position right now (recomputes parents) */
  worldPos(p = [0, 0, 0]) { return M.point(this.matrix(), p).slice(0, 3); }
  matrix() { const m = M.trs(this.pos, this.rot, this.scl); return this.parent ? M.mul(this.parent.matrix(), m) : m; }
  /* instances: array of {pos, rot, scale, tint} -> packed buffer. Call again to change them. */
  instances(l) { const a = new Float32Array(l.length * 16), t = new Float32Array(16); l.forEach((q, k) => { const s = q.scale === undefined ? 1 : q.scale; M.trs(q.pos || [0, 0, 0], q.rot || [0, 0, 0], Array.isArray(s) ? s : [s, s, s], t); const c = q.tint || [1, 1, 1, 1], o = k * 16; a.set([t[0], t[4], t[8], t[12], t[1], t[5], t[9], t[13], t[2], t[6], t[10], t[14], c[0], c[1], c[2], c[3] === undefined ? 1 : c[3]], o); }); this.inst = a; this.instN = l.length; this.instDirty = true; return this; }
}
TF.Node = Node; TF.node = o => new Node(o);
TF.root = new Node({ name: 'root' });
/* merge a static subtree into one node per material (big draw-call saver). Do not animate the result's parts. */
TF.bake = root => { const by = new Map(), out = new Node({ pos: root.pos.slice(), rot: root.rot.slice(), scale: root.scl.slice(), name: root.name }); const go = (n, m) => { if (!n.visible) return; if (n.geo && n.inst) { const c = new Node({ geo: n.geo, mat: n.mat, shadow: n.shadow, reflect: n.reflect }); c.inst = n.inst; c.instN = n.instN; c.instDirty = true; c.fixed = m; out.add(c); } else if (n.geo && n.mat) { const k = n.mat.id + (n.shadow ? 's' : '') + (n.reflect ? 'r' : ''); if (!by.has(k)) by.set(k, { mat: n.mat, g: new TF.geo.Geo(), s: n.shadow, r: n.reflect }); const g = n.geo.clone().apply(m); if (n.tint.some(v => v !== 1)) for (let j = 0; j < g.c.length; j++) g.c[j] *= n.tint[j % 4]; by.get(k).g.add(g); } for (const c of n.kids) go(c, M.mul(m, M.trs(c.pos, c.rot, c.scl))); }; go(root, M.id()); for (const q of by.values()) out.add(new Node({ geo: q.g, mat: q.mat, shadow: q.s, reflect: q.r })); return out; };

/* ---------- materials ----------
   TF.mat({color, rough, metal, emit:'#hex', glow: strength, sss, coat, rim, pat:'pattern', p:[4], p2:[4], map:tex, alpha, blend:'alpha'|'add', double, unlit, shadow:false}) */
let MID = 0;
TF.mat = (o = {}) => ({ id: ++MID, color: TF.lin(o.color || '#ffffff'), rough: o.rough === undefined ? .6 : o.rough, metal: o.metal || 0, emit: TF.lin(o.emit || '#000000').map(v => v * (o.glow === undefined ? 1 : o.glow)), sss: o.sss || 0, coat: o.coat || 0, rim: o.rim || 0, pat: o.pat || 'none', p: o.p || [0, 0, 0, 0], p2: o.p2 || [0, 0, 0, 0], map: o.map || null, alpha: o.alpha === undefined ? 1 : o.alpha, blend: o.blend || null, double: !!o.double, unlit: !!o.unlit, shadow: o.shadow !== false && !o.blend, order: o.order || 0 });
TF.setColor = (m, hex) => { m.color = TF.lin(hex); }; TF.setGlow = (m, hex, s = 1) => { m.emit = TF.lin(hex).map(v => v * s); };

/* ---------- patterns: TF.pattern(name, fragBody, {vert, defs}) ----------
   fragBody edits `s` (Surf). Available: vO object pos, vW world pos, vU uv, vC vertex colour, vI instance tint, uP, uP2, uTime, uMap,
   hash21 hash31 vnoise(vec3) fbm(vec3) voro(vec2) bump(height,scale) refl(N,rough) */
const PATS = { none: { f: '', v: '', d: '' } };
TF.pattern = (name, f, o = {}) => { PATS[name] = { f, v: o.vert || '', d: o.defs || '' }; };
TF.pattern('map', 'vec4 t=texture(uMap,vU);s.alb*=t.rgb;s.alpha*=t.a;');
TF.pattern('mapglow', 'vec4 t=texture(uMap,vU);s.alb*=t.rgb;s.alpha*=t.a;s.emit*=t.rgb;');

const VS = (p, depth) => `#version 300 es
precision highp float;
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aU;layout(location=3) in vec4 aC;
layout(location=4) in vec4 aM0;layout(location=5) in vec4 aM1;layout(location=6) in vec4 aM2;layout(location=7) in vec4 aI;
uniform mat4 uVP;uniform mat4 uW;uniform float uTime;uniform vec4 uP,uP2;
out vec3 vW,vN,vO;out vec2 vU;out vec4 vC,vI;
float vh(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
void main(){vec3 p=aP,n=aN;vU=aU;vC=vec4(aC.rgb*aC.rgb,aC.a);vI=aI;vO=aP;
${p.v}
vec4 o=vec4(p,1.);vec4 l=vec4(dot(aM0,o),dot(aM1,o),dot(aM2,o),1.);
vec3 a=aM0.xyz,b=aM1.xyz,c=aM2.xyz;vec3 N=vec3(dot(cross(b,c),n),dot(cross(c,a),n),dot(cross(a,b),n));
vec4 w=uW*l;vec3 W0=uW[0].xyz,W1=uW[1].xyz,W2=uW[2].xyz;
vN=cross(W1,W2)*N.x+cross(W2,W0)*N.y+cross(W0,W1)*N.z;vW=w.xyz;gl_Position=uVP*w;}`;
const NOISE = `
float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float hash31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vnoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,r=0.;for(int i=0;i<4;i++){r+=a*vnoise(p);p=p*2.03+7.1;a*=.5;}return r;}
vec2 voro(vec2 x){vec2 n=floor(x),f=fract(x);float a=8.,b=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);vec2 o=vec2(hash21(n+g),hash21(n+g+17.));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
`;
const FS = p => `#version 300 es
precision highp float;precision highp sampler2DShadow;
in vec3 vW,vN,vO;in vec2 vU;in vec4 vC,vI;layout(location=0) out vec4 oC;
uniform vec3 uEye;uniform float uTime,uClip;uniform vec4 uP,uP2;
uniform vec3 uCol,uEmit;uniform vec4 uMR,uMS;  // rough metal alpha unlit / sss coat rim -
uniform vec3 uKeyP,uKeyD,uKeyC;uniform vec2 uKeyCone;uniform mat4 uSh;uniform sampler2DShadow uShT;
uniform int uNL;uniform vec4 uLP[8];uniform vec3 uLC[8];
uniform vec3 uSky,uGnd,uETop,uEHor,uEBot,uELamp;uniform vec4 uFog;uniform vec3 uFill;
uniform sampler2D uRefl,uMap;uniform vec2 uRes;uniform float uReflOn;
struct Surf{vec3 alb;float rough;float metal;vec3 N;vec3 emit;float sss;float coat;float alpha;float ao;float rim;vec3 rimc;};
${NOISE}
vec3 env(vec3 d,float r){float y=d.y;vec3 c=mix(uEHor,uETop,smoothstep(-.05,.35+r*.6,y));c=mix(c,uEBot,smoothstep(.05+r*.3,-.25-r*.5,y));
 if(y>.02){vec2 q=d.xz/y;float s=.12+r*1.6;float l=0.;for(int k=-1;k<=1;k++){vec2 e=abs(q-vec2(float(k)*1.5,-.6))-vec2(.42,.16);l+=smoothstep(s,-s*.4,max(e.x,e.y));}c+=uELamp*l*(1.-r*.6)*smoothstep(.02,.3,y);}return c;}
vec3 bump(vec3 N,float h,float k){vec3 dx=dFdx(vW),dy=dFdy(vW);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dy,N),r2=cross(N,dx);float det=dot(dx,r1);vec3 g=sign(det)*(hx*r1+hy*r2);return normalize(abs(det)*N-k*g);}
vec4 refl(vec3 N,float rough){vec2 uv=gl_FragCoord.xy/uRes;uv+=N.xz*vec2(.22,-.22);return vec4(textureLod(uRefl,uv,rough*7.).rgb,uReflOn);}
float shadow(vec3 w,vec3 N){vec4 q=uSh*vec4(w+N*.02,1.);vec3 c=q.xyz/q.w*.5+.5;if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.||q.w<0.)return 1.;float s=0.,a=hash21(gl_FragCoord.xy)*6.28;c.z-=.0012;for(int i=0;i<8;i++){float f=a+float(i)*2.4,r=sqrt(float(i)+.5)*.00085;s+=texture(uShT,vec3(c.xy+vec2(cos(f),sin(f))*r,c.z));}return s/8.;}
vec3 lit(Surf s,vec3 V,vec3 L,vec3 C,float at,float sh){float nl=dot(s.N,L);float w=s.sss*.5;float d=max(0.,(nl+w)/(1.+w));d*=mix(sh,1.,s.sss*.15);vec3 H=normalize(L+V);float nv=max(1e-3,dot(s.N,V)),nh=max(0.,dot(s.N,H)),vh=max(0.,dot(V,H)),a=max(.002,s.rough*s.rough);float a2=a*a;float D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.));float k=a*.5;float nL=max(0.,nl);float G=1./max(.02,4.*mix(nL,1.,k)*mix(nv,1.,k));vec3 F0=mix(vec3(.04),s.alb,s.metal);vec3 F=F0+(1.-F0)*pow(1.-vh,5.);
 vec3 o=s.alb*(1.-s.metal)*(1.-F)*d/3.1416+min(D*G,60.)*F*nL*sh;
 if(s.coat>0.){float c2=.0036;float Dc=c2/(3.1416*pow(nh*nh*(c2-1.)+1.,2.));o+=s.coat*min(Dc*.25,40.)*(.04+.96*pow(1.-vh,5.))*nL*sh;}
 if(s.sss>0.)o+=s.alb*s.sss*.35*pow(max(0.,dot(V,-normalize(L+s.N*.35))),3.);return o*C*at;}
${p.d}
void main(){if(uClip>0.&&vW.y<uClip-1.)discard;
 vec3 N=normalize(vN);if(!gl_FrontFacing&&uClip<=0.)N=-N;
 Surf s;s.alb=uCol*vC.rgb*vI.rgb;s.rough=uMR.x;s.metal=uMR.y;s.alpha=uMR.z*vI.a;s.N=N;s.emit=uEmit;s.sss=uMS.x;s.coat=uMS.y;s.rim=uMS.z;s.rimc=vec3(1);s.ao=vC.a;
 vec3 V=normalize(uEye-vW);
 {${p.f}}
 if(s.alpha<.004)discard;
 if(uMR.w>.5){oC=vec4((s.alb+s.emit)*s.alpha,s.alpha);return;}
 s.rough=clamp(s.rough,.045,1.);
 vec3 c=s.emit;float nv=max(0.,dot(s.N,V));
 vec3 Lk=uKeyP-vW;float dk=length(Lk);Lk/=dk;float cone=smoothstep(uKeyCone.x,uKeyCone.y,dot(-Lk,uKeyD));if(cone>0.)c+=lit(s,V,Lk,uKeyC,cone*60./(1.+dk*dk),shadow(vW,N));
 for(int i=0;i<uNL;i++){vec3 L=uLP[i].xyz-vW;float d=length(L);float r=uLP[i].w;float at=max(0.,1.-d*d*d*d/(r*r*r*r));at=at*at/(1.+d*d*1.4);if(at>.0008)c+=lit(s,V,L/d,uLC[i]*3.14,at,1.);}
 c+=lit(s,V,normalize(vec3(-.35,.55,.75)),uFill,1.,1.);
 {vec3 e=c-s.emit;float m=max(e.r,max(e.g,e.b)),x=m-.6;if(x>0.)c=s.emit+e*mix((.6+x/(1.+x*1.5))/m,1.,s.metal);} /* white food and hats never burn out under stacked lights */
 vec3 F0=mix(vec3(.04),s.alb,s.metal);vec3 Fr=F0+(max(vec3(1.-s.rough),F0)-F0)*pow(1.-nv,5.);
 vec3 Rf=reflect(-V,s.N);
 c+=s.alb*(1.-s.metal)*mix(uGnd,uSky,s.N.y*.5+.5)*s.ao+env(Rf,s.rough)*Fr*s.ao;
 if(s.coat>0.)c+=env(Rf,.06)*s.coat*(.04+.96*pow(1.-nv,5.))*s.ao;
 c+=s.rim*s.rimc*pow(1.-nv,3.)*(uSky*1.5+uELamp*.12)*s.ao;
 float fd=length(uEye-vW);c=mix(c,uFog.rgb,1.-exp(-pow(max(0.,fd-uFog.w)*.055,2.)));
 oC=vec4(c*s.alpha,s.alpha);}`;
const DFS = `#version 300 es
precision highp float;void main(){}`;

/* ---------- lights and mood: venues set these (all colours linear rgb arrays; use TF.lin) ---------- */
TF.light = { keyPos: [0.6, 5.6, 1.6], keyAt: [0, 0, -0.35], keyColor: [1.0, .86, .68], keyPower: 3.2, keyIn: 34, keyOut: 50, sky: [.34, .30, .36], ground: [.20, .13, .10], envTop: [.05, .045, .06], envHor: [.16, .10, .07], envBot: [.03, .022, .02], envLamp: [1.6, 1.15, .75], fill: [.55, .50, .58], fog: [.02, .014, .018], fogStart: 9, clear: [.012, .009, .012] };
/* point lights: persistent list for sets, plus TF.flash(...) one-frame lights for flames */
TF.lamps = []; const flashes = [];
TF.flash = (pos, color, power = 1, radius = 6) => { if (TF.simming) return; if (flashes.length > 24) flashes.shift(); flashes.push({ pos, color: Array.isArray(color) ? color : TF.lin(color), power, radius }); };
TF.post = { bloom: .55, thresh: 1.0, exposure: 1.15, vignette: .38, grain: .035, dof: .85, focus: 8.8, range: 5, sat: 1.08, contrast: 1.04, tint: [1, 1, 1], aberr: 0, haze: .6, white: 0 };

/* ---------- camera ---------- */
const cam = TF.cam = {
  base: { eye: [0, 3.55, 4.75], at: [0, .42, -1.0], fov: 45 }, eye: [0, 3.55, 4.75], at: [0, .42, -1.0], fov: 45, override: null, mix: 0, sh: 0, pun: 0, roll: 0, off: [0, 0, 0], vp: M.id(), ivp: M.id(), view: M.id(),
  shake(a = .3) { cam.sh = Math.max(cam.sh, a * (TF.opt.motion ? 0 : TF.opt.shake)); }, punch(a = .3) { if (!TF.opt.motion) cam.pun = Math.max(cam.pun, a); },
  /* cinematic shot: pose {eye, at, fov}, holds for dur seconds, eased in/out. Pointer mapping uses the live camera, so keep shots short during play. */
  shot(pose, dur = 1, ease = .25) { if (TF.opt.motion && dur < 90) return; cam.cut = { pose, t: 0, dur, ease }; }, endShot() { if (cam.cut) { cam.cut.dur = Math.min(cam.cut.dur, cam.cut.t + cam.cut.ease); } },
  update(dt) { const asp = R.w / R.h, b = cam.base; let eye = b.eye.slice(), at = b.at.slice(), fov = b.fov;
    if (asp < 1.55) { fov = 2 * Math.atan(Math.tan(b.fov * Math.PI / 360) * Math.min(1.75, 1.55 / asp)) * 180 / Math.PI; if (asp < .95) { const k = TF.clamp((.95 - asp) / .5); eye = [eye[0], eye[1] + 1.5 * k, eye[2] + 1.0 * k]; } }
    eye = V.add(eye, cam.off);
    if (cam.cut) { const c = cam.cut; c.t += dt; const pz = typeof c.pose === 'function' ? c.pose(c.t) : c.pose, k = TF.smooth(0, c.ease, c.t) * (1 - TF.smooth(c.dur - c.ease, c.dur, c.t)); eye = V.lerp(eye, pz.eye, k); at = V.lerp(at, pz.at, k); fov = TF.lerp(fov, pz.fov || fov, k); if (c.t >= c.dur) cam.cut = null; }
    cam.sh = Math.max(0, cam.sh - dt * 1.6); cam.pun = TF.damp(cam.pun, 0, 7, dt); const s = cam.sh * cam.sh * .35, t = R.time * 31; at = [at[0] + Math.sin(t) * s, at[1] + Math.sin(t * 1.31) * s, at[2]]; fov *= 1 - cam.pun * .12;
    cam.eye = eye; cam.at = at; cam.fov = fov; cam.view = M.look(eye, at, [Math.sin(cam.roll), Math.cos(cam.roll), 0]); cam.proj = M.persp(fov * Math.PI / 180, asp, .1, 60); M.mul(cam.proj, cam.view, cam.vp); cam.ivp = M.inv(cam.vp); },
  /* world -> {x, y} CSS px on the stage, plus nx, ny and visible */
  project(p) { const q = M.point(cam.vp, p), w = q[3] || 1e-6, nx = q[0] / w, ny = q[1] / w, r = TF.input.rect; return { x: (nx + 1) / 2 * r.width, y: (1 - ny) / 2 * r.height, nx, ny, w, visible: w > 0 }; },
  ray(nx, ny) { const a = M.point(cam.ivp, [nx, ny, -1]), b = M.point(cam.ivp, [nx, ny, 1]), A = a.slice(0, 3).map(v => v / a[3]), B = b.slice(0, 3).map(v => v / b[3]); return { o: A, d: V.norm(V.sub(B, A)) }; },
  /* point on the horizontal plane y=h under a screen position */
  planeAt(nx, ny, h = 0) { const r = cam.ray(nx, ny), t = r.d[1] < -1e-3 ? (h - r.o[1]) / r.d[1] : 20; return [r.o[0] + r.d[0] * t, h, r.o[2] + r.d[2] * t]; },
  grillAt(nx, ny) { const p = cam.planeAt(nx, ny, .06), g = TF.GRILL; return [TF.clamp(p[0], -g.w / 2 - .35, g.w / 2 + .35), .06, TF.clamp(p[2], -g.d / 2 - .5, g.d / 2 + .45)]; }
};
TF.GRILL = { w: 6.6, d: 3.0 };   // grill top is y=0, centred on the origin; guests sit beyond z=-1.5, the chef stands beyond z=+1.5

/* ---------- textures from canvases ---------- */
const texs = [];
TF.tex = (canvas, o = {}) => { const t = { canvas, dirty: true, linear: !!o.linear, repeat: !!o.repeat, gl: null, update() { t.dirty = true; } }; texs.push(t); return t; };
/* convenience: TF.canvasTex(w,h,(ctx,w,h)=>{...}) */
TF.canvasTex = (w, h, draw, o) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return TF.tex(c, o); };
const bindTex = (t, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); if (!t) { gl.bindTexture(gl.TEXTURE_2D, R.white); return; } if (!t.gl) t.gl = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t.gl); if (t.dirty) { t.dirty = false; gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, t.linear ? gl.RGBA8 : gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, t.canvas); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const w = t.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); if (R.aniso) gl.texParameterf(gl.TEXTURE_2D, R.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); } };

/* ---------- programs ---------- */
const progs = {};
const compile = (vs, fs, name) => { const p = gl.createProgram(), mk = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; }; const a = mk(gl.VERTEX_SHADER, vs), b = mk(gl.FRAGMENT_SHADER, fs); gl.linkProgram(p); return { p, a, b, name, u: {}, ok: false }; };
const ready = q => { if (q.ok) return q; if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) { TF.err(new Error((gl.getShaderInfoLog(q.a) || '') + (gl.getShaderInfoLog(q.b) || '') + (gl.getProgramInfoLog(q.p) || '')), 'shader ' + q.name); q.bad = true; } const n = q.bad ? 0 : gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(q.p, i), nm = a.name.replace('[0]', ''); q.u[nm] = gl.getUniformLocation(q.p, a.name); } q.ok = true; return q; };
const prog = name => { if (!PATS[name]) { TF.err(new Error('unknown pattern ' + name), 'mat'); PATS[name] = PATS.none; } let q = progs[name]; if (!q) q = progs[name] = compile(VS(PATS[name]), FS(PATS[name]), name); q = ready(q); if (q.bad && name === 'none') throw new Error('base shader failed: ' + TF.errors.slice(0, 1)); return q.bad ? prog('none') : q; };
const dprog = name => { const k = PATS[name] && PATS[name].v ? name : 'none', id = 'D:' + k; if (!progs[id]) progs[id] = compile(VS(PATS[k]), DFS, id); return ready(progs[id]); };
/* start compiling everything early; TF.warm() returns 0..1 progress */
let warmList = null; TF.warm = () => { if (!warmList) { warmList = Object.keys(PATS).filter(n => PATS[n] !== null).map(n => progs[n] = progs[n] || compile(VS(PATS[n]), FS(PATS[n]), n)); } const ext = R.par; if (!ext) { const q = warmList.find(q => !q.ok); if (q) ready(q); return warmList.filter(q => q.ok).length / warmList.length; } const d = warmList.filter(q => q.ok || gl.getProgramParameter(q.p, ext.COMPLETION_STATUS_KHR)).length; return d / warmList.length; };

/* ---------- geometry upload ---------- */
const up = g => { if (g.vao) return; const n = g.count, d = new ArrayBuffer(n * 36), f = new Float32Array(d), b = new Uint8Array(d); for (let k = 0; k < n; k++) { const o = k * 9; f[o] = g.p[k * 3]; f[o + 1] = g.p[k * 3 + 1]; f[o + 2] = g.p[k * 3 + 2]; f[o + 3] = g.n[k * 3]; f[o + 4] = g.n[k * 3 + 1]; f[o + 5] = g.n[k * 3 + 2]; f[o + 6] = g.u[k * 2]; f[o + 7] = g.u[k * 2 + 1]; for (let c = 0; c < 4; c++) b[k * 36 + 32 + c] = TF.clamp(c < 3 ? Math.sqrt(g.c[k * 4 + c]) : g.c[k * 4 + c]) * 255; }
  g.vao = gl.createVertexArray(); gl.bindVertexArray(g.vao); g.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([l, s, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 36, o); }); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 36, 32);
  g.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); g.big = n > 65535; gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.big ? new Uint32Array(g.i) : new Uint16Array(g.i), gl.STATIC_DRAW); g.ni = g.i.length; g.bounds(); };
TF.freeGeo = g => { if (g && g.vao) { gl.deleteVertexArray(g.vao); gl.deleteBuffer(g.vb); gl.deleteBuffer(g.ib); g.vao = null; } };
/* free GPU memory of a whole subtree (only when its geometry is not shared) */
TF.dispose = n => { n.remove(); n.walk(k => { TF.freeGeo(k.geo); if (k.ibuf) gl.deleteBuffer(k.ibuf); if (k.ivao) gl.deleteVertexArray(k.ivao); }); };
const upInst = n => { if (!n.ivao) { up(n.geo); n.ivao = gl.createVertexArray(); n.ibuf = gl.createBuffer(); gl.bindVertexArray(n.ivao); gl.bindBuffer(gl.ARRAY_BUFFER, n.geo.vb);[[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([l, s, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 36, o); }); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 36, 32); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, n.geo.ib); gl.bindBuffer(gl.ARRAY_BUFFER, n.ibuf); for (let k = 0; k < 4; k++) { gl.enableVertexAttribArray(4 + k); gl.vertexAttribPointer(4 + k, 4, gl.FLOAT, false, 64, k * 16); gl.vertexAttribDivisor(4 + k, 1); } n.instDirty = true; } if (n.instDirty) { gl.bindBuffer(gl.ARRAY_BUFFER, n.ibuf); gl.bufferData(gl.ARRAY_BUFFER, n.inst, gl.DYNAMIC_DRAW); n.instDirty = false; } };

/* ---------- targets ---------- */
let T = null;
const mkTex = (w, h, ifmt, fmt, type, filt, mips) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mips || 1, ifmt, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
const fbo = (c, d) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (c) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0); if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); return f; };
const HF = () => half ? gl.RGBA16F : gl.RGBA8;
const targets = () => { if (T) { T.tex.forEach(t => gl.deleteTexture(t)); T.fb.forEach(f => gl.deleteFramebuffer(f)); T.rb.forEach(r => gl.deleteRenderbuffer(r)); }
  const w = R.pw, h = R.ph, q = R.level; T = { tex: [], fb: [], rb: [], w, h, q }; const tx = (...a) => { const t = mkTex(...a); T.tex.push(t); return t; }, fb = (...a) => { const f = fbo(...a); T.fb.push(f); return f; };
  T.col = tx(w, h, HF(), 0, 0, gl.LINEAR); T.dep = tx(w, h, gl.DEPTH_COMPONENT24, 0, 0, gl.NEAREST); T.res = fb(T.col, T.dep);
  const ms = q >= 1 && half ? Math.min(4, R.maxS) : 0; T.ms = ms; if (ms) { const rb = f => { const r = gl.createRenderbuffer(); T.rb.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, f, w, h); return r; }; const a = rb(HF()), b = rb(gl.DEPTH_COMPONENT24); T.msf = gl.createFramebuffer(); T.fb.push(T.msf); gl.bindFramebuffer(gl.FRAMEBUFFER, T.msf); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, a); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, b); }
  if (q >= 1) { const rw = Math.max(8, w >> 1), rh = Math.max(8, h >> 1); T.rw = rw; T.rh = rh; T.rmips = Math.floor(Math.log2(Math.max(rw, rh))) + 1; T.ref = tx(rw, rh, HF(), 0, 0, gl.LINEAR, T.rmips); T.rdep = tx(rw, rh, gl.DEPTH_COMPONENT24, 0, 0, gl.NEAREST); T.rf = fb(T.ref, T.rdep); }
  T.bl = []; let bw = w, bh = h; for (let k = 0; k < 6; k++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); const a = tx(bw, bh, HF(), 0, 0, gl.LINEAR); T.bl.push({ w: bw, h: bh, t: a, f: fb(a) }); if (k < 5) { const b = tx(bw, bh, HF(), 0, 0, gl.LINEAR); T.bl[k].t2 = b; T.bl[k].f2 = fb(b); } } };

const QV = `#version 300 es
precision highp float;out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}`;
const DOWN = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uA;uniform vec2 uPx;uniform float uTh;
void main(){vec4 c=texture(uA,uv)*4.+texture(uA,uv+uPx*vec2(1,1))+texture(uA,uv+uPx*vec2(-1,1))+texture(uA,uv+uPx*vec2(1,-1))+texture(uA,uv+uPx*vec2(-1,-1));c/=8.;c=min(c,vec4(40.));if(uTh>0.){float l=max(c.r,max(c.g,c.b));c.rgb*=smoothstep(uTh*.6,uTh*1.8,l);}o=c;}`;
const UP = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uA,uB;uniform vec2 uPx;uniform float uK;
void main(){vec4 c=texture(uA,uv)*4.;for(int i=0;i<8;i++){float a=float(i)*.7854;c+=texture(uA,uv+vec2(cos(a),sin(a))*uPx*1.4);}o=texture(uB,uv)+c/12.*uK;}`;
const FIN = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uA,uB,uC,uD;uniform float uTime,uBloom,uExp,uVig,uGrain,uDof,uFocus,uRange,uSat,uCon,uAb,uHaze,uWhite;uniform vec3 uTint;uniform vec4 uHz;uniform vec2 uRes;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float lin(float d){float z=d*2.-1.;return 2.*.1*60./(60.1-z*59.9);}
vec3 aces(vec3 x){const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(b*x,0.,1.);}
void main(){vec2 p=uv;
 if(uHaze>0.){float m=smoothstep(uHz.x-.05,uHz.x+.06,uv.y)*smoothstep(uHz.y+.22,uHz.y,uv.y)*smoothstep(uHz.z,uHz.z+.12,uv.x)*smoothstep(uHz.w,uHz.w-.12,uv.x);float a=n(vec2(uv.x*46.,uv.y*24.-uTime*2.3))-.5;p+=vec2(a,a*.5)*.0035*uHaze*m;}
 vec3 c=texture(uA,p).rgb;
 if(uAb>0.){vec2 d=(p-.5)*uAb*.012;c.r=texture(uA,p+d).r;c.b=texture(uA,p-d).b;}
 if(uDof>0.){float z=lin(texture(uD,p).r);float k=smoothstep(uFocus,uFocus+uRange,z)*uDof;if(k>0.){vec3 b=texture(uC,p).rgb*.4;for(int i=0;i<6;i++){float a=float(i)*1.047;b+=texture(uC,p+vec2(cos(a),sin(a)*uRes.x/uRes.y)*.0032*k).rgb*.1;}c=mix(c,b,k);}}
 vec3 bl=texture(uB,p).rgb;c+=bl*uBloom;
 c*=uExp*uTint;vec2 q=uv-.5;c*=1.-uVig*smoothstep(.15,.95,dot(q,q)*2.2);
 c=aces(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uSat);c=mix(vec3(.18),c,uCon);c=mix(c,vec3(1.,.97,.9),uWhite);
 c=pow(max(c,0.),vec3(1./2.2));c+=(h(uv*uRes+fract(uTime)*61.)-.5)*uGrain;o=vec4(c,1);}`;

/* ---------- grill marks: flat gameplay graphics, queued every frame ----------
   TF.marks.ring(x,z,r,{color,width,arc,dash,alpha,y,spin,glow})  arc 0..1 draws part of the ring from 12 o'clock
   TF.marks.disc(x,z,r,{color,alpha,soft})   TF.marks.line([[x,z],...],{color,width,alpha,dash})   TF.marks.arrow(x,z,angle,size,{...}) */
const MK = 16, mk = new Float32Array(MK * 1400); let nmk = 0;
const pushMk = (x, y, z, hx, hz, rot, c, a, ty, p1, p2, p3, glow) => { if (nmk >= 1400) return; const o = nmk++ * MK, q = TF.lin(c); mk[o] = x; mk[o + 1] = y; mk[o + 2] = z; mk[o + 3] = rot; mk[o + 4] = hx; mk[o + 5] = hz; mk[o + 6] = ty; mk[o + 7] = p1; mk[o + 8] = q[0]; mk[o + 9] = q[1]; mk[o + 10] = q[2]; mk[o + 11] = a; mk[o + 12] = p2; mk[o + 13] = p3; mk[o + 14] = glow; };
TF.marks = {
  ring(x, z, r, o = {}) { const w = o.width || .035, h = r + w + .02; pushMk(x, o.y || .035, z, h, h, o.spin || 0, o.color || '#fff', o.alpha === undefined ? 1 : o.alpha, 0, r / h, w / h, (o.arc === undefined ? 1 : o.arc) + (o.dash ? Math.round(o.dash) * 2 : 0), o.glow || 1.5); },
  disc(x, z, r, o = {}) { pushMk(x, o.y || .03, z, r, r, 0, o.color || '#fff', o.alpha === undefined ? .3 : o.alpha, 1, o.soft === undefined ? .15 : o.soft, 0, 0, o.glow || 1); },
  seg(a, b, o = {}) { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), w = o.width || .04; pushMk((a[0] + b[0]) / 2, o.y || .035, (a[1] + b[1]) / 2, l / 2 + w, w, Math.atan2(dz, dx), o.color || '#fff', o.alpha === undefined ? 1 : o.alpha, 2, w / (l / 2 + w), 0, 0, o.glow || 1.4); },
  line(pts, o = {}) { for (let i = 0; i < pts.length - 1; i++) if (!o.dash || i % 2 === 0) TF.marks.seg(pts[i], pts[i + 1], o); },
  arrow(x, z, ang, size = .3, o = {}) { pushMk(x, o.y || .035, z, size, size, ang, o.color || '#fff', o.alpha === undefined ? 1 : o.alpha, 3, 0, 0, 0, o.glow || 1.6); }
};
const MV = `#version 300 es
precision highp float;layout(location=0) in vec4 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;layout(location=3) in vec4 d;uniform mat4 uVP;out vec2 q;out vec4 vC;flat out vec4 vA;flat out vec2 vH;out float vG;
void main(){vec2 k=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;q=k;vec2 e=k*b.xy;float s=sin(a.w),o=cos(a.w);vec3 p=a.xyz+vec3(e.x*o-e.y*s,0,e.x*s+e.y*o);vC=c;vA=vec4(b.zw,d.xy);vH=b.xy;vG=d.z;gl_Position=uVP*vec4(p,1);}`;
const MF = `#version 300 es
precision highp float;in vec2 q;in vec4 vC;flat in vec4 vA;flat in vec2 vH;in float vG;out vec4 o;
void main(){float a=0.,aa=fwidth(q.x)*1.2+.001;if(vA.x<.5){float r=length(q);float d=abs(r-vA.y)-vA.z*.5;a=smoothstep(aa,-aa,d)+.35*exp(-max(d,0.)*18.);float ds=floor(vA.w/2.),arc=vA.w-ds*2.;float t=fract(atan(q.x,-q.y)/6.28318);if(arc<.999)a*=smoothstep(.004,-.004,t-arc);if(ds>.5)a*=smoothstep(.0,.08,abs(fract(t*ds)-.5)-.17);}
 else if(vA.x<1.5){a=smoothstep(1.,1.-max(vA.y,aa),length(q));}
 else if(vA.x<2.5){vec2 p=abs(q)*vH;float e=max(0.,p.x-(vH.x-vH.y));float d=length(vec2(e,p.y))/vH.y;a=smoothstep(1.,.55,d);}
 else{vec2 p=q;float d=max(abs(p.y)*1.1+p.x-.7,-(p.x+.75));float s=max(abs(p.y)-.26,max(-p.x-.8,p.x));d=max(d,-p.x+.0);d=min(d,s);a=smoothstep(aa,-aa,d);}
 a*=vC.a;if(a<.004)discard;o=vec4(vC.rgb*vG*a,a*.85);}`;

/* ---------- particles ----------
   TF.puff({pos, vel, size, size2, life, color, color2, alpha, shape, add, drag, grav, spin, stretch, fade})
   shape: 0 smoke, 1 spark streak, 2 flame, 3 shock ring (flat to camera), 4 confetti/petal, 5 droplet, 6 star glint, 7 steam, 8 soft glow */
const PMAX = 2600, PS = 16; let parts = [];
TF.puff = o => { if (parts.length >= PMAX * (R.level ? 1 : .45)) return null; const p = { p: o.pos.slice(), v: o.vel ? o.vel.slice() : [0, 0, 0], s: o.size === undefined ? .1 : o.size, s2: o.size2 === undefined ? (o.size === undefined ? .1 : o.size) : o.size2, l: 0, L: o.life || 1, c: TF.lin(o.color || '#fff'), c2: TF.lin(o.color2 || o.color || '#fff'), a: o.alpha === undefined ? 1 : o.alpha, sh: o.shape || 0, add: o.add ? 1 : 0, dr: o.drag || 0, g: o.grav || 0, r: o.rot === undefined ? TF.rand(TF.TAU) : o.rot, sp: o.spin || 0, st: o.stretch || 0, sd: Math.random(), glow: o.glow || 1, fl: o.floor, fi: o.fadeIn === undefined ? .1 : o.fadeIn, w: o.wind || 0 }; parts.push(p); return p; };
TF.particles = { get count() { return parts.length; }, clear() { parts = []; }, update(dt) { let j = 0; for (let i = 0; i < parts.length; i++) { const p = parts[i]; p.l += dt; if (p.l >= p.L) continue; const d = Math.exp(-p.dr * dt); p.v[0] *= d; p.v[1] = p.v[1] * d - p.g * dt; p.v[2] *= d; if (p.w) { p.v[0] += Math.sin(R.time * 2 + p.sd * 20) * p.w * dt; } p.p[0] += p.v[0] * dt; p.p[1] += p.v[1] * dt; p.p[2] += p.v[2] * dt; if (p.fl !== undefined && p.p[1] < p.fl) { p.p[1] = p.fl; p.v[1] *= -.35; p.v[0] *= .6; p.v[2] *= .6; } p.r += p.sp * dt; parts[j++] = p; } parts.length = j; } };
const PV = `#version 300 es
precision highp float;layout(location=0) in vec4 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;layout(location=3) in vec4 d;uniform mat4 uVP;uniform vec3 uRt,uUp,uEye;out vec2 q;out vec4 vC;flat out vec4 vD;
void main(){vec2 k=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;q=k;vC=b;vD=d;vec3 p=a.xyz;float s=a.w;if(length(c.xyz)>.001){vec3 v=c.xyz;vec3 e=normalize(uEye-p);vec3 x=normalize(cross(v,e));p+=x*k.x*s+v*k.y+normalize(v)*k.y*s;}else{float S=sin(c.w),C=cos(c.w);vec2 r=vec2(k.x*C-k.y*S,k.x*S+k.y*C);if(d.x>3.5&&d.x<4.5)r.y*=.25+.75*abs(cos(c.w*1.7+d.z*9.));p+=(uRt*r.x+uUp*r.y)*s;}gl_Position=uVP*vec4(p,1);}`;
const PF = `#version 300 es
precision highp float;in vec2 q;in vec4 vC;flat in vec4 vD;uniform float uTime;out vec4 o;${NOISE}
void main(){float r=length(q),a=0.;vec3 c=vC.rgb;int s=int(vD.x+.5);float t=vD.y;
 if(s==0||s==7){float n=fbm(vec3(q*1.6+vD.z*37.,uTime*.35+vD.z*9.));a=smoothstep(1.,.15,r+(n-.5)*1.1);a*=s==7?.55:1.;c*=.75+.5*n;}
 else if(s==1){a=pow(max(0.,1.-abs(q.x)),2.)*pow(max(0.,1.-abs(q.y)),.7);c=mix(c,vec3(max(c.r,max(c.g,c.b))),a*.5);}
 else if(s==2){float n=fbm(vec3(q.x*1.7+vD.z*31.,q.y*1.3-uTime*2.6,vD.z*17.));float y=q.y*.5+.5;float w=mix(.85,.12,y);float d=abs(q.x+(n-.5)*.9*y)/w;a=smoothstep(1.,.2,d+(n-.45)*.9)*smoothstep(1.,.55,y+(n-.5)*.5)*smoothstep(0.,.18,y);c=mix(c,c*vec3(1.6,1.9,2.6)+.15,smoothstep(.75,.1,d+y*.6));}
 else if(s==3){a=smoothstep(.16,.0,abs(r-.82))*1.;}
 else if(s==4){a=step(abs(q.x),.72)*step(abs(q.y),.9);c*=.65+.5*abs(sin(uTime*6.+vD.z*20.));}
 else if(s==5){a=smoothstep(1.,.75,r);c=c*(.6+.5*q.y)+vec3(.9)*smoothstep(.4,.0,length(q-vec2(-.3,.35)));}
 else if(s==6){a=max(0.,.06/(abs(q.x)+.04)-.1)*max(0.,1.-abs(q.y))+max(0.,.06/(abs(q.y)+.04)-.1)*max(0.,1.-abs(q.x));a=min(a*1.2,1.4)*smoothstep(1.,.3,r);}
 else a=exp(-r*r*4.)-.018;
 a*=vC.a;if(a<.003)discard;o=vec4(c*a,a*(1.-vD.w));}`;

/* ---------- ribbon trails: t = TF.trail({color,width,life,glow}); t.push([x,y,z]) every frame; t.kill() ---------- */
const trails = [];
TF.trail = (o = {}) => { const t = { c: TF.lin(o.color || '#ffffff'), w: o.width || .05, life: o.life || .35, glow: o.glow || 1.5, pts: [], dead: false, on: true, push(p) { t.pts.push([p[0], p[1], p[2], R.time]); if (t.pts.length > 60) t.pts.shift(); }, clear() { t.pts = []; }, kill() { t.dead = true; }, color(h) { t.c = TF.lin(h); } }; trails.push(t); return t; };
const TV = `#version 300 es
precision highp float;layout(location=0) in vec3 a;layout(location=1) in vec4 b;layout(location=2) in float c;uniform mat4 uVP;out vec4 vC;out float e;void main(){vC=b;e=c;gl_Position=uVP*vec4(a,1);}`;
const TFr = `#version 300 es
precision highp float;in vec4 vC;in float e;out vec4 o;void main(){float a=vC.a*(1.-e*e);o=vec4(vC.rgb*a,a*.15);}`;

/* ---------- init ---------- */
TF.initGL = canvas => { cv = canvas; gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!TF.capture }); if (!gl) return false; R.gl = gl;
  half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); R.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); R.par = gl.getExtension('KHR_parallel_shader_compile'); R.maxS = half ? gl.getParameter(gl.MAX_SAMPLES) : 0;
  R.white = mkTex(1, 1, gl.RGBA8, 0, 0, gl.NEAREST); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  R.pd = ready(compile(QV, DOWN, 'down')); R.pu = ready(compile(QV, UP, 'up')); R.pf = ready(compile(QV, FIN, 'final')); R.pm = ready(compile(MV, MF, 'marks')); R.pp = ready(compile(PV, PF, 'parts')); R.pt = ready(compile(TV, TFr, 'trail'));
  R.shS = 1536; R.shT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R.shT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, R.shS, R.shS); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); R.shF = fbo(null, R.shT); gl.drawBuffers([gl.NONE]);
  const ib = (stride, attrs, size) => { const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, size, gl.DYNAMIC_DRAW); attrs.forEach(([l, n, o, d]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride, o); if (d) gl.vertexAttribDivisor(l, 1); }); return { vao, b }; };
  const four = [[0, 4, 0, 1], [1, 4, 16, 1], [2, 4, 32, 1], [3, 4, 48, 1]]; R.bm = ib(64, four, mk.byteLength); R.bp = ib(64, four, PMAX * 64); R.bt = ib(32, [[0, 3, 0], [1, 4, 12], [2, 1, 28]], 60 * 2 * 32 * 40); R.e = gl.createVertexArray(); gl.bindVertexArray(null);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); TF.emit('gllost'); }); return true; };

const QS = [{ px: .72, name: 'low' }, { px: 1, name: 'medium' }, { px: 1.6, name: 'high' }];
/* call on resize; also applies quality */
R.resize = (cssW, cssH) => { const q = TF.opt.quality; R.level = q === 'low' ? 0 : q === 'medium' ? 1 : q === 'high' ? 2 : R.auto === undefined ? (R.auto = 2) : R.auto; const px = Math.min(QS[R.level].px, Math.max(1, window.devicePixelRatio || 1) * (R.level ? 1 : .72)) * (R.forceScale || R.scale); R.w = cssW; R.h = cssH; const w = Math.max(16, Math.round(cssW * px)), h = Math.max(16, Math.round(cssH * px)); if (w !== R.pw || h !== R.ph || !T || T.q !== R.level) { R.pw = w; R.ph = h; cv.width = w; cv.height = h; targets(); } };
/* automatic quality: watches frame time */
let slow = 0, fast = 0; R.govern = dt => { if (TF.opt.quality !== 'auto' || R.noGovern) return; if (dt > 1 / 45) { slow++; fast = 0; } else { fast++; if (fast > 30) slow = 0; } if (slow > 50) { slow = 0; if (R.scale > .8) R.scale = .8; else if (R.auto > 0) { R.auto--; R.scale = 1; } else if (R.scale > .55) R.scale = .55; R.resize(R.w, R.h); } };

const I4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const draw = (g, n) => { if (n && n.inst) { upInst(n); gl.bindVertexArray(n.ivao); gl.drawElementsInstanced(gl.TRIANGLES, g.ni, g.big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0, n.instN); R.stats.tris += g.ni / 3 * n.instN; } else { gl.bindVertexArray(g.vao); gl.vertexAttrib4f(4, 1, 0, 0, 0); gl.vertexAttrib4f(5, 0, 1, 0, 0); gl.vertexAttrib4f(6, 0, 0, 1, 0); gl.vertexAttrib4fv(7, n.tint); gl.drawElements(gl.TRIANGLES, g.ni, g.big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0); R.stats.tris += g.ni / 3; } R.stats.draws++; };
const planes = m => { const r = []; for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const p = [m[3] + s * m[i], m[7] + s * m[4 + i], m[11] + s * m[8 + i], m[15] + s * m[12 + i]], l = Math.hypot(p[0], p[1], p[2]); r.push(p.map(v => v / l)); } return r; };
const inside = (P, c, r) => { for (const p of P) if (p[0] * c[0] + p[1] * c[1] + p[2] * c[2] + p[3] < -r) return false; return true; };

/* one frame. Everything visible hangs under TF.root */
R.render = dt => {
  R.time += dt; const st = R.stats; st.draws = 0; st.tris = 0; const L = TF.light, P = TF.post, list = [];
  const go = (n, pm) => { if (!n.visible) return; if (n.fixed) M.mul(pm, n.fixed, n.world); else M.mul(pm, M.trs(n.pos, n.rot, n.scl, tmp), n.world); if (n.geo && n.mat && n.mat.alpha > .003) { up(n.geo); const b = n.geo._b, w = n.world, c = M.point(w, b.c), s = Math.max(Math.hypot(w[0], w[1], w[2]), Math.hypot(w[4], w[5], w[6]), Math.hypot(w[8], w[9], w[10])); n._c = c; n._r = n.inst ? 1e3 : b.r * s; n._z = V.dist(c, cam.eye); list.push(n); } for (const k of n.kids) go(k, n.world); };
  const tmp = new Float32Array(16); go(TF.root, I4);
  /* lights */
  const kd = V.norm(V.sub(L.keyAt, L.keyPos)), lv = M.look(L.keyPos, L.keyAt, Math.abs(kd[1]) > .98 ? [0, 0, -1] : [0, 1, 0]), lp = M.persp(2.1 * L.keyOut * Math.PI / 180, 1, 1, 13), sh = M.mul(lp, lv);
  const lamps = TF.lamps.concat(flashes).map(l => ({ l, k: (l.power === undefined ? 1 : l.power) * (l.flicker ? 1 + (TF.noise3(R.time * 7, l.pos[0], 1)) * l.flicker : 1) / (1 + V.dist(l.pos, [0, .5, -1]) * .5) })).sort((a, b) => b.k - a.k).slice(0, 8);
  const lpA = new Float32Array(32), lcA = new Float32Array(24); lamps.forEach(({ l }, i) => { const pw = (l.power === undefined ? 1 : l.power) * (l.flicker ? 1 + TF.noise3(R.time * 7, l.pos[0], 1) * l.flicker : 1), c = Array.isArray(l.color) ? l.color : (l._c || (l._c = TF.lin(l.color))); lpA.set([l.pos[0], l.pos[1], l.pos[2], l.radius || 6], i * 4); lcA.set([c[0] * pw, c[1] * pw, c[2] * pw], i * 3); });
  flashes.length = 0;
  /* shadow map */
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.shF); gl.viewport(0, 0, R.shS, R.shS); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); { const pl = planes(sh); let cur = null; for (const n of list) { if (!n.shadow || !n.mat.shadow || !inside(pl, n._c, n._r)) continue; const q = dprog(n.mat.pat); if (q !== cur) { gl.useProgram(q.p); gl.uniformMatrix4fv(q.u.uVP, false, sh); if (q.u.uTime) gl.uniform1f(q.u.uTime, R.time); cur = q; } if (q.u.uP) gl.uniform4fv(q.u.uP, n.mat.p); if (q.u.uP2) gl.uniform4fv(q.u.uP2, n.mat.p2); gl.uniformMatrix4fv(q.u.uW, false, n.world); draw(n.geo, n); } } gl.disable(gl.POLYGON_OFFSET_FILL);
  /* scene passes */
  const pass = (vp, eye, w, h, clip, isRef) => { const pl = planes(vp), op = [], tr = []; for (const n of list) { if (isRef && !n.reflect) continue; if (!inside(pl, n._c, n._r)) continue; (n.mat.blend || n.mat.alpha < 1 ? tr : op).push(n); } op.sort((a, b) => a.mat.order - b.mat.order || (a.mat.pat < b.mat.pat ? -1 : a.mat.pat > b.mat.pat ? 1 : a.mat.id - b.mat.id)); tr.sort((a, b) => a.mat.order - b.mat.order || b._z - a._z);
    let cur = null, lm = null; const seen = new Set(); const one = n => { const m = n.mat, q = prog(m.pat), u = q.u; if (q !== cur) { cur = q; lm = null; gl.useProgram(q.p); if (!seen.has(q)) { seen.add(q); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uEye, eye); gl.uniform1f(u.uTime, R.time); gl.uniform1f(u.uClip, clip); gl.uniform3fv(u.uKeyP, L.keyPos); gl.uniform3fv(u.uKeyD, kd); const kp = L.keyPower; gl.uniform3f(u.uKeyC, L.keyColor[0] * kp, L.keyColor[1] * kp, L.keyColor[2] * kp); gl.uniform2f(u.uKeyCone, Math.cos(L.keyOut * Math.PI / 180), Math.cos(L.keyIn * Math.PI / 180)); gl.uniformMatrix4fv(u.uSh, false, sh); gl.uniform1i(u.uShT, 0); gl.uniform1i(u.uRefl, 1); gl.uniform1i(u.uMap, 2); gl.uniform1i(u.uNL, lamps.length); gl.uniform4fv(u.uLP, lpA); gl.uniform3fv(u.uLC, lcA); gl.uniform3fv(u.uSky, L.sky); gl.uniform3fv(u.uGnd, L.ground); gl.uniform3fv(u.uETop, L.envTop); gl.uniform3fv(u.uEHor, L.envHor); gl.uniform3fv(u.uEBot, L.envBot); gl.uniform3fv(u.uELamp, L.envLamp); gl.uniform3fv(u.uFill, L.fill); gl.uniform4f(u.uFog, L.fog[0], L.fog[1], L.fog[2], L.fogStart); gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uReflOn, !isRef && R.level >= 1 ? 1 : 0); } }
      if (m !== lm) { lm = m; gl.uniform3fv(u.uCol, m.color); gl.uniform3fv(u.uEmit, m.emit); gl.uniform4f(u.uMR, m.rough, m.metal, m.alpha, m.unlit ? 1 : 0); gl.uniform4f(u.uMS, m.sss, m.coat, m.rim, 0); if (u.uP) gl.uniform4fv(u.uP, m.p); if (u.uP2) gl.uniform4fv(u.uP2, m.p2); if (u.uMap) bindTex(m.map, 2); m.double || isRef ? gl.disable(gl.CULL_FACE) : gl.enable(gl.CULL_FACE); if (m.blend || m.alpha < 1) gl.blendFunc(gl.ONE, m.blend === 'add' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); }
      gl.uniformMatrix4fv(u.uW, false, n.world); draw(n.geo, n); };
    gl.viewport(0, 0, w, h); gl.clearColor(L.clear[0], L.clear[1], L.clear[2], 1); gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.shT); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, !isRef && T.ref ? T.ref : R.white);
    for (const n of op) one(n); if (!isRef) { marks(vp); } gl.enable(gl.BLEND); gl.depthMask(false); for (const n of tr) one(n); gl.disable(gl.CULL_FACE); trail(vp, eye); particles(vp, eye, isRef); gl.depthMask(true); gl.disable(gl.BLEND); };
  const buildParts = () => { const n = Math.min(parts.length, PMAX), a = R.pbuf || (R.pbuf = new Float32Array(PMAX * PS)); const f = V.norm(V.sub(cam.at, cam.eye)); parts.forEach(p => p.z = p.p[0] * f[0] + p.p[1] * f[1] + p.p[2] * f[2]); parts.sort((x, y) => y.z - x.z); for (let i = 0; i < n; i++) { const p = parts[i], t = p.l / p.L, o = i * PS, k = TF.ease.out(t), fa = Math.min(1, p.fi ? t / p.fi : 1) * (1 - t) ** (p.add ? .8 : 1), s = p.s + (p.s2 - p.s) * k; a[o] = p.p[0]; a[o + 1] = p.p[1]; a[o + 2] = p.p[2]; a[o + 3] = s; for (let c = 0; c < 3; c++) a[o + 4 + c] = (p.c[c] + (p.c2[c] - p.c[c]) * t) * p.glow; a[o + 7] = p.a * fa; const sv = p.st; a[o + 8] = p.v[0] * sv; a[o + 9] = p.v[1] * sv; a[o + 10] = p.v[2] * sv; a[o + 11] = p.r; a[o + 12] = p.sh; a[o + 13] = t; a[o + 14] = p.sd; a[o + 15] = p.add; } R.pn = n; if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, R.bp.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, n * PS); } };
  const particles = (vp, eye) => { if (!R.pn) return; const q = R.pp, v = cam.view; gl.useProgram(q.p); gl.uniformMatrix4fv(q.u.uVP, false, vp); gl.uniform3f(q.u.uRt, v[0], v[4], v[8]); gl.uniform3f(q.u.uUp, v[1], v[5], v[9]); gl.uniform3fv(q.u.uEye, eye); gl.uniform1f(q.u.uTime, R.time); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(R.bp.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, R.pn); st.draws++; };
  const marks = vp => { if (!nmk) return; const q = R.pm; gl.useProgram(q.p); gl.uniformMatrix4fv(q.u.uVP, false, vp); gl.bindBuffer(gl.ARRAY_BUFFER, R.bm.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, mk, 0, nmk * MK); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.bindVertexArray(R.bm.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nmk); gl.disable(gl.BLEND); st.draws++; };
  const trail = (vp, eye) => { const v = [], runs = []; for (const t of trails) { const pts = t.pts.filter(p => R.time - p[3] < t.life); t.pts = pts; if (pts.length < 2 || !t.on) continue; const s = v.length / 8; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = V.sub(b, a), x = V.norm(V.cross(d, V.sub(eye, p))), k = 1 - (R.time - p[3]) / t.life, w = t.w * k; for (const e of [-1, 1]) v.push(p[0] + x[0] * w * e, p[1] + x[1] * w * e, p[2] + x[2] * w * e, t.c[0] * t.glow, t.c[1] * t.glow, t.c[2] * t.glow, k * k, e); }); runs.push([s, pts.length * 2]); if (runs.length > 38) break; } for (let i = trails.length - 1; i >= 0; i--) if (trails[i].dead && trails[i].pts.length < 2) trails.splice(i, 1); if (!runs.length) return; const q = R.pt; gl.useProgram(q.p); gl.uniformMatrix4fv(q.u.uVP, false, vp); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(R.bt.vao); gl.bindBuffer(gl.ARRAY_BUFFER, R.bt.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(v)); for (const [s, n] of runs) gl.drawArrays(gl.TRIANGLE_STRIP, s, n); };
  buildParts();
  if (R.level >= 1) { const e = cam.eye, a = cam.at, mv = M.mul(cam.view, new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])), rvp = M.mul(cam.proj, mv); gl.bindFramebuffer(gl.FRAMEBUFFER, T.rf); pass(rvp, [e[0], -e[1], e[2]], T.rw, T.rh, 1.02, true); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.ref); gl.generateMipmap(gl.TEXTURE_2D); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms ? T.msf : T.res); pass(cam.vp, cam.eye, T.w, T.h, 0, false);
  if (T.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.msf); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.res); gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); }
  /* bloom and blur chain */
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(R.e); const tx = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); }; let q = R.pd; gl.useProgram(q.p); gl.uniform1i(q.u.uA, 0); const B = T.bl;
  const dn = (src, sw, shh, f, w, h, th) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); tx(0, src); gl.uniform2f(q.u.uPx, 1 / sw, 1 / shh); gl.uniform1f(q.u.uTh, th); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  dn(T.col, T.w, T.h, B[0].f, B[0].w, B[0].h, 0); dn(B[0].t, B[0].w, B[0].h, B[1].f, B[1].w, B[1].h, 0); if (B[1].f2) dn(B[1].t, B[1].w, B[1].h, B[1].f2, B[1].w, B[1].h, 0); /* B[1].t2 = blurred quarter-res scene for depth of field */
  dn(B[0].t, B[0].w, B[0].h, B[1].f, B[1].w, B[1].h, P.thresh); for (let k = 2; k < 6; k++) dn(B[k - 1].t, B[k - 1].w, B[k - 1].h, B[k].f, B[k].w, B[k].h, 0);
  q = R.pu; gl.useProgram(q.p); gl.uniform1i(q.u.uA, 0); gl.uniform1i(q.u.uB, 1); let src = B[5].t, sw = B[5]; for (let k = 4; k >= 2; k--) { gl.bindFramebuffer(gl.FRAMEBUFFER, B[k].f2); gl.viewport(0, 0, B[k].w, B[k].h); tx(0, src); tx(1, B[k].t); gl.uniform2f(q.u.uPx, 1 / sw.w, 1 / sw.h); gl.uniform1f(q.u.uK, .9); gl.drawArrays(gl.TRIANGLES, 0, 3); src = B[k].t2; sw = B[k]; }
  gl.bindFramebuffer(gl.FRAMEBUFFER, B[0].f2); gl.viewport(0, 0, B[0].w, B[0].h); tx(0, src); tx(1, B[1].t); gl.uniform2f(q.u.uPx, 1 / sw.w, 1 / sw.h); gl.drawArrays(gl.TRIANGLES, 0, 3);
  /* final */
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, R.pw, R.ph); q = R.pf; gl.useProgram(q.p); const u = q.u; tx(0, T.col); tx(1, B[0].t2); tx(2, B[1].t2); tx(3, T.dep); gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.uniform1i(u.uC, 2); gl.uniform1i(u.uD, 3);
  const a = cam.project([-3.3, 0, 1.4]), b = cam.project([3.3, 0, -1.5]), rh = TF.input.rect; gl.uniform4f(u.uHz, a.ny * .5 + .5, b.ny * .5 + .5, a.nx * .5 + .45, b.nx * .5 + .55);
  const F = [['uTime', R.time % 97], ['uBloom', P.bloom], ['uExp', P.exposure], ['uVig', P.vignette], ['uGrain', P.grain], ['uDof', R.level >= 1 ? P.dof : 0], ['uFocus', P.focus], ['uRange', P.range], ['uSat', P.sat], ['uCon', P.contrast], ['uAb', TF.opt.motion ? 0 : P.aberr], ['uHaze', TF.opt.motion ? 0 : P.haze], ['uWhite', TF.opt.flash ? 0 : P.white]]; for (const [n, v] of F) if (u[n]) gl.uniform1f(u[n], v); gl.uniform3fv(u.uTint, P.tint); gl.uniform2f(u.uRes, R.pw, R.ph); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
};
/* marks are immediate mode: the game loop calls this before each rebuild */
R.clearMarks = () => { nmk = 0; };
})();

