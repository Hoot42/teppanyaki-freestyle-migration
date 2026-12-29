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

/* everything that is the same for a whole pass lives in one uniform buffer, everything of a material in one array */
const PASSU = `layout(std140) uniform Pass{mat4 uVP;mat4 uSh;vec4 pEye,pKeyP,pKeyD,pKeyC;vec4 uLP[8];vec4 pLC[8];vec4 pSky,pGnd,pETop,pEHor,pEBot,pELamp,uFog,pFill,pRes;};
uniform vec4 uM[6];
#define uEye pEye.xyz
#define uTime pEye.w
#define uKeyP pKeyP.xyz
#define uClip pKeyP.w
#define uKeyD pKeyD.xyz
#define uKeyC pKeyC.xyz
#define uKeyCone vec2(pKeyD.w,pKeyC.w)
#define uSky pSky.xyz
#define uReflOn pSky.w
#define uGnd pGnd.xyz
#define uETop pETop.xyz
#define uEHor pEHor.xyz
#define uEBot pEBot.xyz
#define uELamp pELamp.xyz
#define uFill pFill.xyz
#define uRes pRes.xy
#define uCol uM[0].rgb
#define uEmit uM[1].rgb
#define uMR uM[2]
#define uMS uM[3]
#define uP uM[4]
#define uP2 uM[5]
`;
const hasA = p => /alpha/.test(p.f);   /* does this pattern write its own alpha? */
const VS = (p, depth) => `#version 300 es
precision highp float;
${PASSU}layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aU;layout(location=3) in vec4 aC;
layout(location=4) in vec4 aM0;layout(location=5) in vec4 aM1;layout(location=6) in vec4 aM2;layout(location=7) in vec4 aI;
uniform mat4 uW;
out vec3 vW,vO;centroid out vec3 vN;out vec2 vU;centroid out vec4 vC;out vec4 vI;
float vh(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
void main(){vec3 p=aP,n=aN;vU=aU;vC=vec4(aC.rgb*aC.rgb,aC.a);vI=aI;vO=aP;
${p.v}
vec4 o=vec4(p,1.);vec4 l=vec4(dot(aM0,o),dot(aM1,o),dot(aM2,o),1.);
vec3 a=aM0.xyz,b=aM1.xyz,c=aM2.xyz;vec3 N=vec3(dot(cross(b,c),n),dot(cross(c,a),n),dot(cross(a,b),n));
vec4 w=uW*l;vec3 W0=uW[0].xyz,W1=uW[1].xyz,W2=uW[2].xyz;
vN=cross(W1,W2)*N.x+cross(W2,W0)*N.y+cross(W0,W1)*N.z;vW=w.xyz;gl_Position=uVP*w;${depth || hasA(p) ? '' : 'if(vI.a*uMR.z<.004)gl_Position=vec4(2.,2.,2.,1.);'}}`;
const NOISE = `
float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float hash31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vnoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,r=0.;for(int i=0;i<4;i++){r+=a*vnoise(p);p=p*2.03+7.1;a*=.5;}return r;}
vec2 voro(vec2 x){vec2 n=floor(x),f=fract(x);float a=8.,b=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);vec2 o=vec2(hash21(n+g),hash21(n+g+17.));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
`;
/* patterns finer than a pixel: take their average over the pixel, not one point. w = pixel width in stripes.
   pulse: share of the pixel where |fract(x)-.5| < d/2   tri: mean of |fract(x)-.5|   snc: what is left of a sine   pxl: pixel width of a coordinate (never call it inside a branch that differs from pixel to pixel) */
const AVG = `
float pulse(float x,float d,float w){w=max(w,1e-3);float a=x-.5+.5*d-.5*w,b=a+w;return(floor(b)*d+min(fract(b),d)-floor(a)*d-min(fract(a),d))/w;}
float tri1(float x){float y=fract(x);return floor(x)*.25+(y<.5?.5*(y-y*y):.125+.5*(y-.5)*(y-.5));}
float tri(float x,float w){w=max(w,1e-3);return(tri1(x+.5*w)-tri1(x-.5*w))/w;}
float snc(float w){w*=3.14159;return w<.02?1.:w>3.14159?0.:sin(w)/w;}
float pxl(float g){return length(vec2(dFdx(g),dFdy(g)));}
`;
const FS = p => `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;   /* int is 16 bits by default here, and phones mean it: the packed lamp list needs 32 */
in vec3 vW,vO;centroid in vec3 vN;in vec2 vU;centroid in vec4 vC;in vec4 vI;layout(location=0) out vec4 oC;
${PASSU}  // rough metal alpha unlit / sss coat rim -
uniform sampler2DShadow uShT;uniform int uLS;uniform sampler2D uRefl,uMap;
float sqr(float x){return x*x;}float cube(float x){x=max(x,0.);return x*x*x;}float pow4(float x){x*=x;return x*x;}float pow5(float x){x=max(x,0.);float y=x*x;return y*y*x;}
struct Surf{vec3 alb;float rough;float metal;vec3 N;vec3 emit;float sss;float coat;float alpha;float ao;float rim;vec3 rimc;};
${NOISE}${AVG}
vec3 env(vec3 d,float r){float y=d.y;vec3 c=mix(uEHor,uETop,smoothstep(-.05,.35+r*.6,y));c=mix(c,uEBot,smoothstep(.05+r*.3,-.25-r*.5,y));
 if(y>.02){vec2 q=d.xz/y;float s=.12+r*1.6;float l=0.;for(int k=-1;k<=1;k++){vec2 e=abs(q-vec2(float(k)*1.5,-.6))-vec2(.42,.16);l+=smoothstep(s,-s*.4,max(e.x,e.y));}c+=uELamp*l*(1.-r*.6)*smoothstep(.02,.3,y);}return c;}
vec3 bump(vec3 N,float h,float k){vec3 dx=dFdx(vW),dy=dFdy(vW);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dy,N),r2=cross(N,dx);float det=dot(dx,r1);vec3 g=sign(det)*(hx*r1+hy*r2);return normalize(abs(det)*N-k*g);}
vec4 refl(vec3 N,float rough){vec2 uv=gl_FragCoord.xy/uRes;uv+=N.xz*vec2(.22,-.22);return vec4(textureLod(uRefl,uv,rough*7.+pRes.w).rgb,uReflOn);}
float shadow(vec3 w,vec3 N){vec4 q=uSh*vec4(w+N*.02,1.);vec3 c=q.xyz/q.w*.5+.5;if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.||q.w<0.)return 1.;c.z-=.0012;if(pRes.z<2.)return texture(uShT,c);const float S=1024.;vec2 u=c.xy*S,b=floor(u+.5);float s=u.x+.5-b.x,t=u.y+.5-b.y;b=(b-.5)/S;vec3 uw=vec3(4.-3.*s,7.,1.+3.*s),vw=vec3(4.-3.*t,7.,1.+3.*t),uo=vec3((3.-2.*s)/uw.x-2.,(3.+s)/7.,s/uw.z+2.)/S,vo=vec3((3.-2.*t)/vw.x-2.,(3.+t)/7.,t/vw.z+2.)/S;float r=0.;for(int j=0;j<3;j++)for(int i=0;i<3;i++)r+=uw[i]*vw[j]*texture(uShT,vec3(b+vec2(uo[i],vo[j]),c.z));return r/144.;}
float k_,a2_,gv_;vec3 F0_,kd_;void prep(Surf s,vec3 V){float a=max(.002,s.rough*s.rough);a2_=a*a;k_=a*.5;gv_=mix(max(1e-3,dot(s.N,V)),1.,k_);F0_=mix(vec3(.04),s.alb,s.metal);kd_=s.alb*(1.-s.metal)/3.1416;} /* once per pixel, not once per light */
vec3 lit(Surf s,vec3 V,vec3 L,vec3 C,float at,float sh){float nl=dot(s.N,L);if(nl<=0.&&s.sss<=0.)return vec3(0.);float w=s.sss*.5,d=max(0.,(nl+w)/(1.+w))*mix(sh,1.,s.sss*.15);vec3 H=normalize(L+V);float nh=max(0.,dot(s.N,H)),v1=max(0.,1.-max(0.,dot(V,H))),v2=v1*v1,v5=v2*v2*v1,q=nh*nh*(a2_-1.)+1.,D=a2_/(3.1416*q*q),nL=max(0.,nl),G=1./max(.02,4.*mix(nL,1.,k_)*gv_);vec3 F=F0_+(1.-F0_)*v5,o=kd_*(1.-F)*d+min(D*G,60.)*F*nL*sh;if(s.coat>0.){float qc=nh*nh*(.0036-1.)+1.;o+=s.coat*min(.0036/(3.1416*qc*qc)*.25,40.)*(.04+.96*v5)*nL*sh;}if(s.sss>0.){float b=max(0.,dot(V,-normalize(L+s.N*.35)));o+=s.alb*s.sss*.35*b*b*b;}return o*C*at;}
${p.d}
void main(){
 vec3 N=normalize(vN);if(!gl_FrontFacing&&uClip<=0.)N=-N;
 Surf s;s.alb=uCol*vC.rgb*vI.rgb;s.rough=uMR.x;s.metal=uMR.y;s.alpha=uMR.z*vI.a;s.N=N;s.emit=uEmit;s.sss=uMS.x;s.coat=uMS.y;s.rim=uMS.z;s.rimc=vec3(1);s.ao=vC.a;
 vec3 V=normalize(uEye-vW);
 {${p.f}}
 ${hasA(p) ? 'if(s.alpha<.004)discard;' : ''}
 if(uMR.w>.5){oC=vec4(max(s.alb+s.emit,0.)*s.alpha,s.alpha);return;}
 s.rough=clamp(s.rough,.045,1.);
 vec3 c=s.emit;float nv=max(0.,dot(s.N,V));prep(s,V);
 vec3 Lk=uKeyP-vW;float dk=length(Lk);Lk/=dk;float cone=smoothstep(uKeyCone.x,uKeyCone.y,dot(-Lk,uKeyD));if(cone>0.&&(dot(s.N,Lk)>0.||s.sss>0.))c+=lit(s,V,Lk,uKeyC,cone*60./(1.+dk*dk),shadow(vW,N));
 for(int m=uLS,k=uLS>>24;k>0;k--,m>>=3){int i=m&7;vec3 L=uLP[i].xyz-vW;float r=uLP[i].w,dd=dot(L,L);if(dd>=r*r||(dot(s.N,L)<=0.&&s.sss<=0.))continue;float d=sqrt(dd);float at=max(0.,1.-d*d*d*d/(r*r*r*r));at=at*at/(1.+d*d*1.4);if(at>.0008)c+=lit(s,V,L/d,pLC[i].rgb*3.14,at,1.);}
 c+=lit(s,V,normalize(vec3(-.35,.55,.75)),uFill,1.,1.);
 {vec3 e=c-s.emit;float m=max(e.r,max(e.g,e.b)),x=m-.6;if(x>0.)c=s.emit+e*mix((.6+x/(1.+x*1.5))/m,1.,s.metal);} /* white food and hats never burn out under stacked lights */
 vec3 F0=mix(vec3(.04),s.alb,s.metal);float n1=max(0.,1.-nv),n2=n1*n1,n5=n2*n2*n1;vec3 Fr=F0+(max(vec3(1.-s.rough),F0)-F0)*n5;
 vec3 Rf=reflect(-V,s.N);
 c+=s.alb*(1.-s.metal)*mix(uGnd,uSky,s.N.y*.5+.5)*s.ao+env(Rf,s.rough)*Fr*s.ao;
 if(s.coat>0.)c+=env(Rf,.06)*s.coat*(.04+.96*n5)*s.ao;
 c+=s.rim*s.rimc*n2*n1*(uSky*1.5+uELamp*.12)*s.ao;
 float fd=length(uEye-vW);c=mix(c,uFog.rgb,1.-exp(-sqr(max(0.,fd-uFog.w)*.055)));
 oC=vec4(max(c,0.)*s.alpha,s.alpha);}`;
const DFS = `#version 300 es
precision highp float;void main(){}`;

/* ---------- lights and mood: venues set these (all colours linear rgb arrays; use TF.lin) ---------- */
TF.light = { keyPos: [0.6, 5.6, 1.6], keyAt: [0, 0, -0.35], keyColor: [1.0, .86, .68], keyPower: 3.2, keyIn: 34, keyOut: 50, sky: [.34, .30, .36], ground: [.20, .13, .10], envTop: [.05, .045, .06], envHor: [.16, .10, .07], envBot: [.03, .022, .02], envLamp: [1.6, 1.15, .75], fill: [.55, .50, .58], fog: [.02, .014, .018], fogStart: 9, clear: [.012, .009, .012] };
/* point lights: persistent list for sets, plus TF.flash(...) one-frame lights for flames */
TF.lamps = []; const flashes = [];
TF.flash = (pos, color, power = 1, radius = 6) => { if (TF.simming) return; if (flashes.length > 24) flashes.shift(); flashes.push({ pos, color: Array.isArray(color) ? color : TF.lin(color), power, radius }); };
TF.post = { bloom: .55, thresh: 1.0, exposure: 1.15, vignette: .38, grain: .0039, dof: .85, focus: 8.8, range: 5, sat: 1.08, contrast: 1.04, tint: [1, 1, 1], aberr: 0, haze: .6, white: 0 };

/* ---------- camera ---------- */
/* framing: stand `D` away from the middle of the grill, looking down at it by `pitch` degrees. The lens axis is tipped so that the front edge of the grill
   (half width X) lands on safe.b; the lens is the longest that keeps it between safe.l and safe.r and the guests' heads under safe.t. No lens shift. */
const SEAT = [0, 1.2, -2.95];
const frameAt = (W, H, s, pitch, D, X) => { const a = pitch * Math.PI / 180, ey = D * Math.sin(a), ez = .1 + D * Math.cos(a), hw = Math.min(W / 2 - s.l, s.r - W / 2), af = Math.atan2(ey, ez - 1.5), rf = Math.hypot(ey, ez - 1.5), d = af - Math.atan2(ey - 1.42, ez + 2.95), yb = s.b - H / 2 || .01, yt = s.t - H / 2 || .01;
  let u = Math.asin(TF.clamp(yb * X / (hw * rf), -1, 1)), S = hw * rf * Math.cos(u) / X, wide = true;
  if (S * Math.tan(u - d) < yt) { const q = yb / yt, k = Math.tan(d), r = Math.sqrt(Math.max(0, (q - 1) ** 2 - 4 * k * k * q)), x = (q - 1 + (q > 1 ? -r : r)) / (2 * k); u = Math.atan(x); S = yb / x; wide = false; }
  const f = af - u; return { eye: [0, ey, ez], at: [0, ey - D * Math.sin(f), ez - D * Math.cos(f)], fov: 2 * Math.atan(H / 2 / S) * 180 / Math.PI, pitch, wide }; };
const cam = TF.cam = {
  base: { eye: [0, 3.55, 4.75], at: [0, .42, -1.0], fov: 45 }, play: { eye: [0, 3.55, 4.75], at: [0, .42, -1.0], fov: 45, dz: 0, dr: 0 }, safe: null, dirty: true, dz: 0, dr: 0, lw: 0, lh: 0, eye: [0, 3.55, 4.75], at: [0, .42, -1.0], fov: 45, override: null, mix: 0, sh: 0, pun: 0, roll: 0, off: [0, 0, 0], vp: M.id(), ivp: M.id(), view: M.id(),
  shake(a = .3) { cam.sh = Math.max(cam.sh, a * (TF.opt.motion ? 0 : TF.opt.shake)); }, punch(a = .3) { if (!TF.opt.motion) cam.pun = Math.max(cam.pun, a); },
  /* cinematic shot: pose {eye, at, fov}, holds for dur seconds, eased in/out. Pointer mapping uses the live camera, so keep shots short during play. */
  shot(pose, dur = 1, ease = .25) { if (TF.opt.motion && dur < 90 || cam.cut && cam.cut.dur > 1e6) return; cam.cut = { pose: typeof pose === 'function' || dur >= 90 ? pose : cam.fit(pose), t: 0, dur, ease }; }, endShot() { if (cam.cut) { cam.cut.dur = Math.min(cam.cut.dur, cam.cut.t + cam.cut.ease); } },
  /* shots are composed for a wide screen. On a narrow one: step back and widen the lens by equal parts, and aim so the subject sits in the middle of the free part of the screen */
  fit(p) { const a = R.w / R.h, s = cam.safe, k = Math.sqrt(TF.lerp(1, TF.clamp(1.5 / a, 1, 2.2), .75)), yc = s ? (s.top + s.b) / 2 / R.h + .11 * TF.smooth(1.1, .7, a) /* upright, the shots aim a little higher: else they look under the counter */ : .5; if (k < 1.01 && Math.abs(yc - .5) < .03) return p; const d = V.sub(p.eye, p.at), D = V.len(d), t = Math.tan((p.fov || 45) * Math.PI / 360) * k; const at = [p.at[0], p.at[1] - D * k * t * (1 - 2 * yc), p.at[2]]; return { eye: V.add(p.at, V.mul(d, k)), at, fov: 2 * Math.atan(t) * 180 / Math.PI, dz: D * (k - 1), dr: D * (k - 1) }; },
  /* where the camera stands while you cook. Runs when the screen or the HUD changes, never per frame. */
  layout() { const W = R.w, H = R.h, a = W / H, b = cam.base; cam.lw = W; cam.lh = H; cam.dirty = false; const s = cam.safe = (TF.ui && TF.ui.safe && TF.ui.safe()) || { l: 0, r: W, top: H * .12, t: H * .2, b: H * .86 };
    const m = Math.max(TF.smooth(1.55, 1.34, a), TF.smooth(540, 440, H)), fx = TF.lerp(TF.fieldMin || .8, 1, TF.smooth(.72, 1.1, a)); if (fx !== TF.GRILL.fx) { TF.GRILL.fx = fx; TF.GRILL.w = 6.6 * fx; TF.emit('field', { fx }); }
    let p = { eye: b.eye.slice(), at: b.at.slice(), fov: b.fov }; if (m > 0) { const k = TF.smooth(1.3, .75, a), D = TF.lerp(5.93, 12.5, k), hi = 48, lo = 36.8; let q = frameAt(W, H, s, hi, D, TF.GRILL.w / 2); if (!q.wide) { let x = lo, y = hi; for (let i = 0; i < 14; i++) { const z = (x + y) / 2; q = frameAt(W, H, s, z, D, TF.GRILL.w / 2); if (q.wide) x = z; else y = z; } q = frameAt(W, H, s, x, D, TF.GRILL.w / 2); } p = { eye: V.lerp(p.eye, q.eye, m), at: V.lerp(p.at, q.at, m), fov: TF.lerp(p.fov, q.fov, m), pitch: q.pitch, wide: q.wide }; }
    /* focus and fog are tuned for the base pose: remember how much farther away the guests are now */
    const dep = c => V.dot(V.sub(SEAT, c.eye), V.norm(V.sub(c.at, c.eye))); p.dz = dep(p) - dep(b); p.dr = V.dist(SEAT, p.eye) - V.dist(SEAT, b.eye); cam.play = p; },
  update(dt) { const asp = R.w / R.h; if (cam.dirty || cam.lw !== R.w || cam.lh !== R.h) cam.layout(); const b = cam.play; let eye = b.eye.slice(), at = b.at.slice(), fov = b.fov, dz = b.dz, dr = b.dr;
    eye = V.add(eye, cam.off);
    if (cam.cut) { const c = cam.cut; c.t += dt; const pz = typeof c.pose === 'function' ? c.pose(c.t) : c.pose, k = TF.smooth(0, c.ease, c.t) * (1 - TF.smooth(c.dur - c.ease, c.dur, c.t)); eye = V.lerp(eye, pz.eye, k); at = V.lerp(at, pz.at, k); fov = TF.lerp(fov, pz.fov || fov, k); dz = TF.lerp(dz, pz.dz || 0, k); dr = TF.lerp(dr, pz.dr || 0, k); if (c.t >= c.dur) cam.cut = null; } cam.dz = dz; cam.dr = dr;
    cam.sh = Math.max(0, cam.sh - dt * 1.6); cam.pun = TF.damp(cam.pun, 0, 7, dt); const s = cam.sh * cam.sh * .35, t = R.time * 31; at = [at[0] + Math.sin(t) * s, at[1] + Math.sin(t * 1.31) * s, at[2]]; fov *= 1 - cam.pun * .12;
    cam.eye = eye; cam.at = at; cam.fov = fov; cam.view = M.look(eye, at, [Math.sin(cam.roll), Math.cos(cam.roll), 0]); cam.proj = M.persp(fov * Math.PI / 180, asp, .1, 60); M.mul(cam.proj, cam.view, cam.vp); cam.ivp = M.inv(cam.vp); },
  /* world -> {x, y} CSS px on the stage, plus nx, ny and visible */
  project(p) { const q = M.point(cam.vp, p), w = q[3] || 1e-6, nx = q[0] / w, ny = q[1] / w, r = TF.input.rect; return { x: (nx + 1) / 2 * r.width, y: (1 - ny) / 2 * r.height, nx, ny, w, visible: w > 0 }; },
  ray(nx, ny) { const a = M.point(cam.ivp, [nx, ny, -1]), b = M.point(cam.ivp, [nx, ny, 1]), A = a.slice(0, 3).map(v => v / a[3]), B = b.slice(0, 3).map(v => v / b[3]); return { o: A, d: V.norm(V.sub(B, A)) }; },
  /* point on the horizontal plane y=h under a screen position */
  planeAt(nx, ny, h = 0) { const r = cam.ray(nx, ny), t = r.d[1] < -1e-3 ? (h - r.o[1]) / r.d[1] : 20; return [r.o[0] + r.d[0] * t, h, r.o[2] + r.d[2] * t]; },
  grillAt(nx, ny) { const p = cam.planeAt(nx, ny, .06), g = TF.GRILL; return [TF.clamp(p[0], -g.w / 2 - .35, g.w / 2 + .35), .06, TF.clamp(p[2], -g.d / 2 - .5, g.d / 2 + .45)]; }
};
TF.GRILL = { w: 6.6, d: 3.0, fx: 1 };   // fx: upright phones play on a narrower grill (cam.layout sets it, 'field' announces it)
/* x position on the current grill, written for the full width */
TF.fxd = x => x * TF.GRILL.fx;   // grill top is y=0, centred on the origin; guests sit beyond z=-1.5, the chef stands beyond z=+1.5

/* ---------- textures from canvases ---------- */
const texs = [];
TF.tex = (canvas, o = {}) => { const t = { canvas, dirty: true, linear: !!o.linear, repeat: !!o.repeat, gl: null, update() { t.dirty = true; } }; texs.push(t); return t; };
/* convenience: TF.canvasTex(w,h,(ctx,w,h)=>{...}) */
TF.canvasTex = (w, h, draw, o) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return TF.tex(c, o); };
const bindTex = (t, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); if (!t) { gl.bindTexture(gl.TEXTURE_2D, R.white); return; } if (!t.gl) t.gl = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t.gl); if (t.dirty) { t.dirty = false; gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, t.linear ? gl.RGBA8 : gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, t.canvas); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const w = t.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); if (R.aniso) gl.texParameterf(gl.TEXTURE_2D, R.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); } };

/* ---------- programs ---------- */
const progs = {};
const compile = (vs, fs, name) => { const p = gl.createProgram(), mk = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; }; const a = mk(gl.VERTEX_SHADER, vs), b = mk(gl.FRAGMENT_SHADER, fs); gl.linkProgram(p); return { p, a, b, name, u: {}, ok: false }; };
const ready = q => { if (q.ok) return q; if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) { TF.err(new Error((gl.getShaderInfoLog(q.a) || '') + (gl.getShaderInfoLog(q.b) || '') + (gl.getProgramInfoLog(q.p) || '')), 'shader ' + q.name); q.bad = true; } const n = q.bad ? 0 : gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(q.p, i), nm = a.name.replace('[0]', ''); q.u[nm] = gl.getUniformLocation(q.p, a.name); } const bi = q.bad ? gl.INVALID_INDEX : gl.getUniformBlockIndex(q.p, 'Pass'); if (bi !== gl.INVALID_INDEX) { gl.uniformBlockBinding(q.p, bi, 0); const c = gl.getParameter(gl.CURRENT_PROGRAM); gl.useProgram(q.p); if (q.u.uShT) gl.uniform1i(q.u.uShT, 0); if (q.u.uRefl) gl.uniform1i(q.u.uRefl, 1); if (q.u.uMap) gl.uniform1i(q.u.uMap, 2); gl.useProgram(c); } q.ok = true; return q; };
const prog = name => { if (!PATS[name]) { TF.err(new Error('unknown pattern ' + name), 'mat'); PATS[name] = PATS.none; } let q = progs[name]; if (!q) q = progs[name] = compile(VS(PATS[name]), FS(PATS[name]), name); q = ready(q); if (q.bad && name === 'none') throw new Error('base shader failed: ' + TF.errors.slice(0, 1)); return q.bad ? prog('none') : q; };
const dprog = name => { const k = PATS[name] && PATS[name].v ? name : 'none', id = 'D:' + k; if (!progs[id]) progs[id] = compile(VS(PATS[k], 1), DFS, id); return ready(progs[id]); };
/* start compiling everything early; TF.warm() returns 0..1 progress */
let warmList = null; TF.warm = () => { if (!warmList) { const l = Object.keys(PATS).filter(n => PATS[n] !== null); warmList = l.map(n => progs[n] = progs[n] || compile(VS(PATS[n]), FS(PATS[n]), n)); for (const k of ['none', ...l.filter(n => PATS[n].v)]) { const id = 'D:' + k; warmList.push(progs[id] = progs[id] || compile(VS(PATS[k], 1), DFS, id)); } } const ext = R.par; if (!ext) { const q = warmList.find(q => !q.ok); if (q) ready(q); return warmList.filter(q => q.ok).length / warmList.length; } const d = warmList.filter(q => q.ok || gl.getProgramParameter(q.p, ext.COMPLETION_STATUS_KHR)).length; return d / warmList.length; };

/* ---------- geometry upload ---------- */
let GEN = 1; const up = g => { if (g.vao && g.gen === GEN) return; g.gen = GEN; const n = g.count, d = new ArrayBuffer(n * 36), f = new Float32Array(d), b = new Uint8Array(d); for (let k = 0; k < n; k++) { const o = k * 9; f[o] = g.p[k * 3]; f[o + 1] = g.p[k * 3 + 1]; f[o + 2] = g.p[k * 3 + 2]; f[o + 3] = g.n[k * 3]; f[o + 4] = g.n[k * 3 + 1]; f[o + 5] = g.n[k * 3 + 2]; f[o + 6] = g.u[k * 2]; f[o + 7] = g.u[k * 2 + 1]; for (let c = 0; c < 4; c++) b[k * 36 + 32 + c] = TF.clamp(c < 3 ? Math.sqrt(g.c[k * 4 + c]) : g.c[k * 4 + c]) * 255; }
  g.vao = gl.createVertexArray(); gl.bindVertexArray(g.vao); g.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([l, s, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 36, o); }); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 36, 32);
  g.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); g.big = n > 65535; gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.big ? new Uint32Array(g.i) : new Uint16Array(g.i), gl.STATIC_DRAW); g.ni = g.i.length; g.bounds(); };
TF.freeGeo = g => { if (g && g.vao) { gl.deleteVertexArray(g.vao); gl.deleteBuffer(g.vb); gl.deleteBuffer(g.ib); g.vao = null; } };
/* free GPU memory of a whole subtree (only when its geometry is not shared) */
TF.dispose = n => { n.remove(); n.walk(k => { TF.freeGeo(k.geo); if (k.ibuf) gl.deleteBuffer(k.ibuf); if (k.ivao) gl.deleteVertexArray(k.ivao); }); };
const upInst = n => { if (!n.ivao || n.gen !== GEN) { n.gen = GEN; up(n.geo); n.ivao = gl.createVertexArray(); n.ibuf = gl.createBuffer(); gl.bindVertexArray(n.ivao); gl.bindBuffer(gl.ARRAY_BUFFER, n.geo.vb);[[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([l, s, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 36, o); }); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 36, 32); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, n.geo.ib); gl.bindBuffer(gl.ARRAY_BUFFER, n.ibuf); for (let k = 0; k < 4; k++) { gl.enableVertexAttribArray(4 + k); gl.vertexAttribPointer(4 + k, 4, gl.FLOAT, false, 64, k * 16); gl.vertexAttribDivisor(4 + k, 1); } n.instDirty = true; } if (n.instDirty) { gl.bindBuffer(gl.ARRAY_BUFFER, n.ibuf); gl.bufferData(gl.ARRAY_BUFFER, n.inst, gl.DYNAMIC_DRAW); n.instDirty = false; } };

/* ---------- targets ---------- */
let T = null;
const mkTex = (w, h, ifmt, fmt, type, filt, mips) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mips || 1, ifmt, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
const fbo = (c, d) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (c) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0); if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); return f; };
const HF = () => half ? gl.RGBA16F : gl.RGBA8;
const targets = () => { if (T) { T.tex.forEach(t => gl.deleteTexture(t)); T.fb.forEach(f => gl.deleteFramebuffer(f)); T.rb.forEach(r => gl.deleteRenderbuffer(r)); }
  const w = R.pw, h = R.ph, q = R.q; T = { tex: [], fb: [], rb: [], w, h, q }; const tx = (...a) => { const t = mkTex(...a); T.tex.push(t); return t; }, fb = (...a) => { const f = fbo(...a); T.fb.push(f); return f; };
  T.col = tx(w, h, HF(), 0, 0, gl.LINEAR); T.dep = tx(w, h, gl.DEPTH_COMPONENT24, 0, 0, gl.NEAREST); T.res = fb(T.col, T.dep); if (half && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) { half = false; return targets(); }
  let ms = Math.min(q.ms, R.maxS); if (ms < 2) ms = 0; T.ms = ms; if (ms) { const rb = f => { const r = gl.createRenderbuffer(); T.rb.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, f, w, h); return r; }; const a = rb(HF()), b = rb(gl.DEPTH_COMPONENT24); T.msf = gl.createFramebuffer(); T.fb.push(T.msf); gl.bindFramebuffer(gl.FRAMEBUFFER, T.msf); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, a); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, b); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) { gl.deleteFramebuffer(T.msf); gl.deleteRenderbuffer(a); gl.deleteRenderbuffer(b); T.fb.pop(); T.rb.length = 0; T.ms = 0; R.maxS = 0; while (gl.getError()); } }
  { const rw = Math.max(8, Math.floor(w / q.rd)), rh = Math.max(8, Math.floor(h / q.rd)); T.rw = rw; T.rh = rh; T.rmips = Math.floor(Math.log2(Math.max(rw, rh))) + 1; T.ref = tx(rw, rh, HF(), 0, 0, gl.LINEAR, T.rmips); T.rdep = tx(rw, rh, gl.DEPTH_COMPONENT24, 0, 0, gl.NEAREST); T.rf = fb(T.ref, T.rdep); }
  T.bl = []; let bw = Math.round(R.w * R.px0), bh = Math.round(R.h * R.px0); for (let k = 0; k < 6; k++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); const a = tx(bw, bh, HF(), 0, 0, gl.LINEAR); T.bl.push({ w: bw, h: bh, t: a, f: fb(a) }); if (k < 5) { const b = tx(bw, bh, HF(), 0, 0, gl.LINEAR); T.bl[k].t2 = b; T.bl[k].f2 = fb(b); } } };

const QV = `#version 300 es
precision highp float;out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}`;
const DOWN = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uA;uniform vec2 uPx;uniform float uTh;
void main(){vec4 c=texture(uA,uv)*4.+texture(uA,uv+uPx*vec2(1,1))+texture(uA,uv+uPx*vec2(-1,1))+texture(uA,uv+uPx*vec2(1,-1))+texture(uA,uv+uPx*vec2(-1,-1));c/=8.;c=clamp(c,0.,40.);if(uTh>0.){float l=max(c.r,max(c.g,c.b));c.rgb*=smoothstep(uTh*.6,uTh*1.8,l);}o=c;}`;
const UP = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uA,uB;uniform vec2 uPx;uniform float uK;
void main(){vec4 c=texture(uA,uv)*4.;for(int i=0;i<8;i++){float a=float(i)*.7854;c+=texture(uA,uv+vec2(cos(a),sin(a))*uPx*1.4);}o=texture(uB,uv)+c/12.*uK;}`;
const FIN = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uA,uB,uC;uniform highp sampler2D uD;uniform float uTime,uBloom,uExp,uVig,uGrain,uDof,uFocus,uRange,uSat,uCon,uAb,uHaze,uWhite;uniform vec3 uTint;uniform vec4 uHz;uniform vec2 uRes;uniform vec3 uSz;
vec3 tk(vec2 p){vec3 c=max(texture(uA,p).rgb,0.);return c/(1.+max(c.r,max(c.g,c.b)));}
/* scene smaller than the canvas: Catmull-Rom in 5 reads instead of the browser's soft stretching. uSz = scene width, height, strength (0 = plain read) */
/* the scene has more pixels than the canvas: four taps a quarter of a canvas pixel out, bright spots tamed first */
vec3 mean4(vec2 p){vec2 d=.25/uRes,e=vec2(d.x,-d.y);vec3 r=min((tk(p+d)+tk(p-d)+tk(p+e)+tk(p-e))*.25,.985);return r/(1.-max(r.r,max(r.g,r.b)));}
vec3 sharp(vec2 p){vec2 s=uSz.xy,x=p*s,c=floor(x-.5)+.5,f=x-c;float B=uSz.z;vec2 w0=B*f*(-1.+f*(2.-f)),w1=1.+f*f*((B-3.)+(2.-B)*f),w2=f*(B+f*((3.-2.*B)+(B-2.)*f)),w3=B*f*f*(f-1.),w=w1+w2;vec2 a=(c-1.)/s,d=(c+2.)/s,m=(c+w2/w)/s;vec3 r=tk(vec2(m.x,a.y))*w.x*w0.y+tk(vec2(a.x,m.y))*w0.x*w.y+tk(m)*w.x*w.y+tk(vec2(d.x,m.y))*w3.x*w.y+tk(vec2(m.x,d.y))*w.x*w3.y;r/=w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y;r=clamp(r,0.,.985);return r/(1.-max(r.r,max(r.g,r.b)));}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float lin(float d){float z=d*2.-1.;return 2.*.1*60./(60.1-z*59.9);}
vec3 aces(vec3 x){const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(b*x,0.,1.);}
/* contrast round middle grey. Below it a straight line would cut every dark value to pure black, with a hard edge: this curve has the same slope at .18 and runs softly into black */
vec3 toe(vec3 c){float t=.18*max(uCon-1.,0.)/(2.-uCon);return c*c*(.18+t)/(max(c+t,1e-5)*.18);}
void main(){vec2 p=uv;
 if(uHaze>0.){float m=smoothstep(uHz.x-.05,uHz.x+.06,uv.y)*smoothstep(uHz.y+.22,uHz.y,uv.y)*smoothstep(uHz.z,uHz.z+.12,uv.x)*smoothstep(uHz.w,uHz.w-.12,uv.x);float a=n(vec2(uv.x*46.,uv.y*24.-uTime*2.3))-.5;p+=vec2(a,a*.5)*.0035*uHaze*m;}
 vec3 c=uSz.z>0.?sharp(p):uSz.z<0.?mean4(p):max(texture(uA,p).rgb,0.);
 if(uAb>0.){vec2 d=(p-.5)*uAb*.012;c.r=texture(uA,p+d).r;c.b=texture(uA,p-d).b;}
 if(uDof>0.){float z=lin(texture(uD,p).r);float k=smoothstep(uFocus,uFocus+uRange,z)*uDof;if(k>0.){c=mix(c,texture(uC,p).rgb,k);}}
 vec3 bl=texture(uB,p).rgb;c+=bl*uBloom;
 c*=uExp*uTint;vec2 q=uv-.5;c*=1.-uVig*smoothstep(.15,.95,dot(q,q)*2.2);
 c=aces(c);float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,uSat),0.);c=mix(toe(c),mix(vec3(.18),c,uCon),step(.18,c));c=mix(c,vec3(1.,.97,.9),uWhite);
 c=pow(max(c,0.),vec3(1./2.2));vec2 gp=uv*uRes+fract(uTime)*61.;c+=(h(gp)+h(gp+vec2(37.,11.))-1.)*uGrain;o=vec4(c,1);}`;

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
precision highp float;layout(location=0) in vec4 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;layout(location=3) in vec4 d;uniform mat4 uVP;out vec2 q;out vec4 vC;out vec4 vA;out vec2 vH;out float vG;
void main(){vec2 k=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;q=k;vec2 e=k*b.xy;float s=sin(a.w),o=cos(a.w);vec3 p=a.xyz+vec3(e.x*o-e.y*s,0,e.x*s+e.y*o);vC=c;vA=vec4(b.zw,d.xy);vH=b.xy;vG=d.z;gl_Position=uVP*vec4(p,1);}`;
const MF = `#version 300 es
precision highp float;in vec2 q;in vec4 vC;in vec4 vA;in vec2 vH;in float vG;out vec4 o;
void main(){float a=0.,aa=fwidth(q.x)*1.2+.001;if(vA.x<.5){float r=length(q);float d=abs(r-vA.y)-vA.z*.5;a=smoothstep(aa,-aa,d)+.35*exp(-max(d,0.)*18.);float ds=floor(vA.w/2.+.001),arc=vA.w-ds*2.;float t=fract(atan(q.x,-q.y)/6.28318);if(arc<.999)a*=smoothstep(.004,-.004,t-arc);if(ds>.5)a*=smoothstep(.0,.08,abs(fract(t*ds)-.5)-.17);}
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
precision highp float;layout(location=0) in vec4 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;layout(location=3) in vec4 d;uniform mat4 uVP;uniform vec3 uRt,uUp,uEye;out vec2 q;out vec4 vC;out vec4 vD;
void main(){vec2 k=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;q=k;vC=b;vD=d;vec3 p=a.xyz;float s=a.w;if(length(c.xyz)>.001){vec3 v=c.xyz;vec3 e=normalize(uEye-p);vec3 x=normalize(cross(v,e));p+=x*k.x*s+v*k.y+normalize(v)*k.y*s;}else{float S=sin(c.w),C=cos(c.w);vec2 r=vec2(k.x*C-k.y*S,k.x*S+k.y*C);if(d.x>3.5&&d.x<4.5)r.y*=.25+.75*abs(cos(c.w*1.7+d.z*9.));p+=(uRt*r.x+uUp*r.y)*s;}gl_Position=uVP*vec4(p,1);}`;
const PF = `#version 300 es
precision highp float;precision highp int;in vec2 q;in vec4 vC;in vec4 vD;uniform float uTime;out vec4 o;${NOISE}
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
precision highp float;in vec4 vC;in float e;out vec4 o;void main(){float a=clamp(vC.a,0.,1.)*max(0.,1.-e*e);o=vec4(vC.rgb*a,a*.15);}`;

/* ---------- init ---------- */
TF.initGL = canvas => { cv = canvas; gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!TF.capture }); if (!gl) return false; R.gl = gl; setupGL();
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); R.lost = true; TF.emit('gllost'); });
  cv.addEventListener('webglcontextrestored', () => { GEN++; T = null; ubo = null; fen = null; warmList = null; for (const k in progs) delete progs[k]; for (const t of texs) { t.gl = null; t.dirty = true; } nmk = 0; setupGL(); R.resize(R.w, R.h);
    const wait = () => { if (gl.isContextLost()) return; if (TF.warm() < 1) return setTimeout(wait, 16); R.lost = false; TF.emit('glback'); }; wait(); }); return true; };
const setupGL = () => { gl.useProgram(null);
  half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); R.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); R.par = gl.getExtension('KHR_parallel_shader_compile'); { const sm = f => { const a = gl.getInternalformatParameter(gl.RENDERBUFFER, f, gl.SAMPLES); return a && a.length ? a[0] : 0; }; R.maxS = Math.min(sm(HF()), sm(gl.DEPTH_COMPONENT24)); }
  { const d = gl.getExtension('WEBGL_debug_renderer_info'), n = String(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''), m = /^ANGLE \([^,]+, (.+?)(?: \(0x| Direct3D| OpenGL| vs_|,|\)$)/.exec(n); R.gpu = (m ? m[1] : n).slice(0, 60); R.soft = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(n); }
  R.white = mkTex(1, 1, gl.RGBA8, 0, 0, gl.NEAREST); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  R.pd = ready(compile(QV, DOWN, 'down')); R.pu = ready(compile(QV, UP, 'up')); R.pf = ready(compile(QV, FIN, 'final')); R.pm = ready(compile(MV, MF, 'marks')); R.pp = ready(compile(PV, PF, 'parts')); R.pt = ready(compile(TV, TFr, 'trail'));
  R.shS = 1024; R.shT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R.shT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, R.shS, R.shS); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); R.shF = fbo(null, R.shT); gl.drawBuffers([gl.NONE]);
  const ib = (stride, attrs, size) => { const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, size, gl.DYNAMIC_DRAW); attrs.forEach(([l, n, o, d]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride, o); if (d) gl.vertexAttribDivisor(l, 1); }); return { vao, b }; };
  const four = [[0, 4, 0, 1], [1, 4, 16, 1], [2, 4, 32, 1], [3, 4, 48, 1]]; R.bm = ib(64, four, mk.byteLength); R.bp = ib(64, four, PMAX * 64); R.bt = ib(32, [[0, 3, 0], [1, 4, 12], [2, 1, 28]], 60 * 2 * 32 * 40); R.e = gl.createVertexArray(); gl.bindVertexArray(null); };

/* the rungs of the picture, best first. s = scene pixels against the best (1.6 per CSS pixel, or the screen's own pixels if it has fewer), big/small = lamps per object, rd = reflection size 1/rd, rl = lamps in the reflection, dof = background blur, ms = edge smoothing samples. The last one is the floor: still sharp */
const LAD = R.ladder = [{ s: 1, big: 8, small: 5, rd: 2, rl: 3, dof: 1, ms: 4 }, { s: .9, big: 8, small: 4, rd: 2, rl: 3, dof: 1, ms: 4 }, { s: .8, big: 6, small: 4, rd: 3, rl: 3, dof: 1, ms: 4 }, { s: .72, big: 6, small: 3, rd: 3, rl: 2, dof: 1, ms: 4 }, { s: .64, big: 5, small: 3, rd: 3, rl: 2, dof: 1, ms: 4 }];
/* One step above the best (rung -1), only for a GPU with plenty of room: automatic quality takes it when the GPU clock proves it, "High" begins with it and falls back to the best if that is too much.
   Phones: 2 scene pixels per CSS pixel instead of 1.6, at most 1.9 million. Computers with an ordinary monitor: 1.5 times as many each way as the screen has, averaged down, so patterns, eyes and edges stop crawling; at most 3.7 million.
   Big and dense monitors (ultra-wide, 4K, MacBook): the screen's own pixels, up to 4K. The other rungs stop at 3.7 million */
const LUX = Object.assign({}, LAD[0]), coarse = (() => { try { return matchMedia('(pointer:coarse)'); } catch (e) { return { matches: false }; } })();
/* measured price of every rung against rung 0: dense screens (the canvas itself has 2 px per CSS px), ordinary monitors */
const COST = () => { const a = coarse.matches || (window.devicePixelRatio || 1) >= 1.5 ? [1, .89, .76, .68, .6] : [1, .89, .73, .65, .57]; if (!R.extra) return a;
  /* the extra step: p times the pixels cost 1 + .74 (p - 1) times the time (measured: 1.43 with 1.56 times on phones, 1.92 with 2.25 times on monitors). Written dearer on purpose, on phones most, so the GPU keeps time free and stays cool */
  const k = coarse.matches ? .55 : .9 / (1 + .74 * (LUX.s * LUX.s - 1)); return [1].concat(a.map(x => x * k)); };
R.rung = 0; R.extra = 0; R.q = LAD[0];
/* call on resize; also applies quality */
R.resize = (cssW, cssH) => { const o = TF.opt.quality, dpr = Math.max(1, window.devicePixelRatio || 1); R.level = o === 'low' ? 0 : 2;
  let px = Math.min(1.6, dpr); px *= Math.min(1, Math.sqrt(3.7e6 / (cssW * cssH * px * px)));   /* never more than 2560x1440 pixels of scene, whatever the monitor */
  { const A = cssW * cssH, cap = coarse.matches ? Math.sqrt(1.9e6 / A) : Math.max(Math.sqrt(3.7e6 / A), Math.min(dpr, 2, Math.sqrt(8.3e6 / A)));
    let x = Math.min(coarse.matches || dpr >= 2 ? Math.min(dpr, 2) : dpr * 1.5, 4096 / Math.max(cssW, cssH) /* the longest side some GPUs can draw */, cap); if (x > dpr && x < 1.2 * dpr) x = dpr;   /* a few more pixels than the screen has gain nothing (measured) */
    LUX.s = x / px < 1.08 ? 1 : x / px; }
  const i = o === 'high' ? (LUX.s > 1 ? (Q && auto() ? Math.min(0, R.rung) : -1) : 0) : o === 'medium' ? 2 : o === 'low' ? LAD.length - 1 : R.rung; R.q = i < 0 ? LUX : LAD[i]; R.now = i;
  const c = Math.min(dpr, 2, px * 1.5), cw = Math.max(16, Math.round(cssW * c)), ch = Math.max(16, Math.round(cssH * c)), w = Math.max(16, Math.round(cssW * px * R.q.s)), h = Math.max(16, Math.round(cssH * px * R.q.s)); R.w = cssW; R.h = cssH; R.px0 = px;
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; R.stale = true; } if (w !== R.pw || h !== R.ph || !T || T.q !== R.q) { R.pw = w; R.ph = h; targets(); } };

/* AUTO QUALITY for phones and computers. Pure logic: no DOM and no GL in here, so it can be tested on frame-time traces (simq.js) and dropped into 20_gl.js as it is.

   const Q = AutoQuality({ cost: [1, .86, .74, .67, .57, .54], set: (rung, steady30, why) => {...} });
   cost[i]        price of rung i against rung 0 (0 = best picture, last = the sharp floor)
   lux            the first rung is an extra: only with proof from the GPU clock that a 60 fps frame has room for it
   Q.tick(dt, on) once per requestAnimationFrame. dt = ms since the last callback (rAF timestamps). Returns true when this callback should draw. on = false in menus and while paused
   Q.done(ms)     after a drawn frame: main-thread time of the frame
   Q.gpu(ms)      optional: from "all commands sent" to "GPU finished" (fenceSync), a few times a second. Without it everything still works, it only has to try things out
   Q.check()      "nobody is looking": boot, new venue, first tap, tab came back. Listens to the browser's own rhythm for 5 callbacks without drawing */
const AutoQuality = o => {
  const BL = 40e3, GOAL = 1000 / 60, WIN = 1500, cost = o.cost, last = cost.length - 1, set = o.set || (() => { });
  let r = o.start || 0, pace = 1, cad = 0, free = !!o.free;       // rung; 1 = full rate, 2 = steady 30; the browser's own rhythm in ms; free = may draw faster than 60 on fast screens
  let T = 0, hold = 1500, since = 0, a = [], raw = [], span = 0, bad = 0, good = 0, cs = 0, cn = 0, gs = [];
  let gaps = 0, blank = 0, heard = [], sure = -1e9, up = null, watch = false, back60 = 0, wait60 = 25e3, r30 = -1, other = false, peak = 0, asked = 0, again = 0;      // peak = the heaviest load of the last minute or so, in ms at rung 0
  const tryAt = cost.map(() => 0), wait = cost.map(() => 30e3); let nextL = 0, gapL = 3e3;
  const mid = l => { const s = l.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  const own = () => free && cad ? Math.min(GOAL, cad) : GOAL;                                           // what the extra step has to fit: on a 144 Hz monitor smooth motion comes first
  const div = () => !cad || free ? 1 : Math.max(1, Math.floor(GOAL / cad + .1));                        // 120 Hz -> every 2nd callback, 144 -> 2nd, 240 -> 4th; 60, 75, 90 -> all
  const half = () => !cad ? 2 * GOAL : cad > 25 ? cad : cad * Math.max(2, Math.floor(2 * GOAL / cad + .1));                   // steady 30 in whole callbacks: 60 Hz -> 2, 75 -> 2 (37 fps), 90 -> 3, 120 -> 4, 144 -> 4
  const want = () => pace === 2 ? half() : Math.max(GOAL, (cad || GOAL) * div());      // the frame time we ask for
  const fresh = ms => { a = []; raw = []; span = 0; cs = cn = 0; hold = Math.max(hold, ms); };
  const to = (rung, p, why) => { const n = r !== rung || pace !== p; r = rung; pace = p; gs = []; bad = good = 0; fresh(700); Q.why = why; if (n) set(r, pace === 2, why); };
  const fits = (i, ms) => peak * cost[i] <= ms, best = ms => { let i = 0; while (i < last && !fits(i, ms)) i++; return i; };
  const steady = (gpu, why) => { const i = !gpu ? r : r30 >= 0 ? r30 : best(.9 * half()); other = !gpu; back60 = T + wait60; wait60 = Math.min(wait60 * 4, 1800e3); for (let k = 0; k < i; k++) tryAt[k] = Math.max(tryAt[k], T + 10e3); watch = false; to(i, 2, why); };      // r30: the rung that was good at 30 before

  const down = (mean, late, lim, g, c) => {
    if (g && (g < .35 * mean || g + c < lim)) { const cpu = c > .6 * mean ? 'main thread' : 'something else'; if (pace === 1 && cad < 25 && (mean > 1.3 * lim || late > .3)) return steady(false, cpu + ' is the brake: steady 30, picture stays'); Q.why = cpu + ' is the brake: picture stays'; return; }
    if (g && pace === 1 && cad < 25 && !fits(last, 1.05 * GOAL)) return steady(true, 'even the floor cannot hold 60: steady 30');
    if (r < last) { const most = r + (g || mean > 2 * lim ? 3 : 2); let i = r + 1; while (i < last && i < most && !fits(i, .9 * lim)) i++; for (let k = r; k < i; k++) tryAt[k] = Math.max(tryAt[k], T + 10e3); watch = true; return to(i, pace, 'GPU too slow: down'); }
    if (pace === 1 && cad < 25) return steady(true, 'floor reached: steady 30, picture back up');
    Q.why = 'floor at 30: accept';
  };

  const judge = () => {
    const s = a.slice().sort((x, y) => x - y), n = s.length, lim = Math.max(GOAL, want()), k = Math.ceil(n * .92); let mean = 0; for (let i = 0; i < k; i++) mean += s[i] / k;      // the worst 8 % are hitches, not load
    const late = a.filter(x => x > 1.5 * lim).length / n, q = raw.slice(1).map((x, i) => (x + raw[i]) / 2).sort((x, y) => x - y)[raw.length * .2 | 0], c = cn ? cs / cn : 0, g = gs.length > 2 ? mid(gs) : 0, w = span;
    if ((!cad || q < .8 * cad) && T >= nextL) { gapL = Math.min(gapL * 3, 240e3); nextL = T + gapL; fresh(0); blank = 5; heard = []; return; }                              // callbacks come faster than we thought: a cap was lifted, listen again
    if (free && a.filter(x => x > 1.5 * cad).length > .1 * n) { if (o.lux && !r && cad < .8 * GOAL) { tryAt[0] = T + wait[0]; wait[0] = Math.min(wait[0] * 4, 480e3); up = null; return to(1, pace, 'fast screen: the extra step has to go'); } free = false; }      // cannot hold 120/144: give up the extra step, then take an even half of it
    fresh(0); const near = watch || (g && g + .5 * c > .8 * lim), slow = near ? mean > 1.06 * lim || late > .07 : mean > 1.15 * lim || late > .15;    // stricter when the GPU clock says it is at its limit, and after a step down
    const now = (g ? Math.min(g + .5 * c, mean) : slow ? mean : 0) / cost[r]; peak = now + Math.max(0, peak - now) * Math.exp(-w / (g ? 45e3 : 90e3));      // submit-to-finish and frame time are both upper bounds of the GPU's work
    if (o.trace) o.trace({ t: T, rung: r, ms: mean, goal: lim, late, gpu: g, cpu: c, peak, slow, good });
    if (up && T - up.t < 9000 && (mean > Math.max(1.06 * lim, 1.05 * up.mean) || late > up.late + .05)) { tryAt[up.to] = T + wait[up.to] * (g ? 1 : 4); wait[up.to] = Math.min(wait[up.to] * 4, 480e3); const f = up; up = null; return to(f.from, pace, 'climb was too much: back'); }
    const idle = g && g + .5 * c < .6 * lim;                                                            // the GPU has plenty of room: late frames are not the picture's fault
    if (slow && !(idle && r > 0)) { good = 0; bad++;
      if (bad < 2 && mean < 2 * lim) return;                                                            // one bad window (1.5 s) proves nothing
      if (T - sure > (Math.abs(mean - asked) < .15 * asked ? 480e3 : 45e3)) { asked = mean; blank = 5; heard = []; return; }      // the browser's rhythm or our load? stop drawing for 5 callbacks and listen; the same trouble again: not before 8 minutes
      return down(mean, late, lim, g, c); }
    bad = 0; watch = false; if (up && T - up.t > 9000) up = null; if (pace === 1 && T > back60 + 300e3) wait60 = 25e3;      // five good minutes: old trouble is forgotten
    if (late < .08 || idle) good += w; else good = Math.max(0, good - w);
    const go60 = pace === 2 && cad < 25 && (T > back60 || (g && !other)) && (!g || (fits(last, .75 * GOAL) && c < .6 * GOAL) || (T > back60 && good > BL && c < .6 * GOAL));
    if (go60 && good > 12e3) { watch = true; sure = T; r30 = r; return to(g ? best(.85 * GOAL) : last, 1, 'try 60 again'); }
    if (r > 0 && !(go60 && g) && good > (g ? 5e3 : 10e3)) { let i = r - 1; const blind = good > BL; const top = o.lux && !i; if (T < tryAt[i] || (top ? !g || !fits(0, .88 * own()) : !blind && !fits(i, .88 * lim))) return; while (g && !blind && i > 0 && T > tryAt[i - 1] && fits(i - 1, .85 * (o.lux && i === 1 ? own() : lim))) i--; up = { from: r, to: i, t: T, late, mean }; to(i, pace, 'room to spare: up'); }      // smooth motion comes back before sharpness
  };

  const Q = {
    why: '', get rung() { return r; }, get steady30() { return pace === 2; }, get rhythm() { return cad; }, get goal() { return Math.max(GOAL, want()); },
    tick(dt, on = true) {
      T += dt; gaps = dt > 250 ? gaps + 1 : 0; if (gaps && gaps < 4) { fresh(1500); since = 0; blank = 0; bad = 0; return true; }      // tab was away, dialog, breakpoint; four in a row are no accident but a very slow machine
      if (blank) { heard.push(dt); if (--blank) return false; const was = cad; cad = mid(heard.slice(-3)); if (was && cad < .8 * was) { gapL = 3e3; nextL = 0; } sure = T; if (cad > 25 && pace === 2) pace = 1; since = 0; fresh(200); return true; }
      raw.push(dt); since += dt; const gap = pace === 2 ? half() : cad * div(); if (cad && since < gap - .4 * cad) return false;                              // even pacing
      const f = since; since = 0; if (hold > 0) { hold -= f; raw = []; return true; } if (!on) { fresh(0); return true; }
      a.push(f); span += f; if (span > WIN && (a.length > 20 || span > 2 * WIN)) judge(); return true; },
    done(ms) { cs += ms; cn++; }, gpu(ms) { if (hold > 0) return; gs.push(ms); if (gs.length > 9) gs.shift(); },
    check() { if (!blank) { blank = 5; heard = []; } if (o.free && !free && cad && again < 3 && fits(r, .9 * cad)) { again++; free = true; } }      // a fast monitor gets its own rhythm back once the load allows it
  };
  return Q;
};
/* automatic quality: Q decides, this part measures. R.tick once per callback of the browser (says whether to draw), R.tock after a drawn frame */
let Q = null, fen = null, fT = 0, fP = 0, fN = 0; const mc = new MessageChannel(), auto = () => (TF.opt.quality === 'auto' || TF.opt.quality === 'high') && !R.noGovern && !TF.capture; let mode = '', first = 0;
mc.port1.onmessage = () => { if (!fen) return; const n = performance.now(); if (n - fP < .9) return mc.port2.postMessage(0); fP = n;   /* once a millisecond is enough: in Safari every question goes to another process */
  if (gl.getSyncParameter(fen, gl.SYNC_STATUS) === gl.SIGNALED) { gl.deleteSync(fen); fen = null; Q.gpu(n - fT); } else if (n - fT > 500) { gl.deleteSync(fen); fen = null; } else mc.port2.postMessage(0); };
R.autoStart = s0 => { if (s0 !== undefined) first = s0; mode = TF.opt.quality; const high = mode === 'high', e = R.extra = LUX.s > 1 ? 1 : 0, c = COST(), start = high ? (e && R.benchMs > 25 ? 0 : -e) : first; if (high) c.length = 1 + e;   /* "High" has only the best step and the extra one */
  Q = R.Q = AutoQuality({ cost: c, start: start + e, lux: !!e, trace: e => { R.auto = e; }, free: !matchMedia('(pointer:coarse)').matches, set: (i, s30, why) => { R.rung = i - e; R.resize(R.w, R.h); TF.emit('quality', { rung: i - e, steady30: s30, why }); } }); R.rung = start; R.resize(R.w, R.h); Q.check(); };
R.tick = (dt, on) => { if (!Q || !auto()) return true; if (mode !== TF.opt.quality) R.autoStart(); else if ((LUX.s > 1 ? 1 : 0) !== R.extra) R.autoStart(Math.max(0, R.rung));   /* another window or monitor: the extra step came or went */ return Q.tick(dt, on); };
R.tock = ms => { if (!Q || !auto()) return; Q.done(ms); if (!fen && fN++ % 12 === 0) { fen = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); fT = performance.now(); mc.port2.postMessage(0); } };
R.check = () => { if (Q) Q.check(); };
/* behind the loading screen: time a few finished frames, begin on a rung that is not hopeless (25 ms: a sleepy GPU gets the benefit of the doubt, Q does the rest) */
R.bench = draw => { const b = new Uint8Array(4), one = () => { const a = performance.now(); draw(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); return performance.now() - a; }; one(); let ms = one(); if (ms < 100) ms = Math.min(ms, one(), one()); const c = COST(); let i = 0; while (i < c.length - 1 && ms * c[i] > 25) i++; R.benchMs = ms; return i; };


const I4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const draw = (g, n) => { if (n && n.inst) { upInst(n); gl.bindVertexArray(n.ivao); gl.drawElementsInstanced(gl.TRIANGLES, g.ni, g.big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0, n.instN); R.stats.tris += g.ni / 3 * n.instN; } else { gl.bindVertexArray(g.vao); gl.vertexAttrib4fv(7, n.tint); gl.drawElements(gl.TRIANGLES, g.ni, g.big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0); R.stats.tris += g.ni / 3; } R.stats.draws++; };
const planes = m => { const r = []; for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const p = [m[3] + s * m[i], m[7] + s * m[4 + i], m[11] + s * m[8 + i], m[15] + s * m[12 + i]], l = Math.hypot(p[0], p[1], p[2]); r.push(p.map(v => v / l)); } return r; };
const inside = (P, c, r) => { for (const p of P) if (p[0] * c[0] + p[1] * c[1] + p[2] * c[2] + p[3] < -r) return false; return true; };

/* per-pass values, std140: 148 floats a pass, three passes 768 bytes apart (a multiple of every allowed offset alignment) */
const UA = 192, ub = new Float32Array(UA * 3), mu = new Float32Array(24), FLIP = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); let ubo = null;
const usePass = i => gl.bindBufferRange(gl.UNIFORM_BUFFER, 0, ubo, i * UA * 4, 592);
const matU = m => { mu.set(m.color, 0); mu.set(m.emit, 4); mu[8] = m.rough; mu[9] = m.metal; mu[10] = m.alpha; mu[11] = m.unlit ? 1 : 0; mu[12] = m.sss; mu[13] = m.coat; mu[14] = m.rim; mu.set(m.p, 16); mu.set(m.p2, 20); return mu; };
/* mirror camera whose near plane IS the grill top (y = .02): what lies below is clipped away by the hardware, no discard needed */
const mirror = () => { const V0 = M.mul(cam.view, FLIP), O = new Float32Array(cam.proj), P0 = cam.proj, iv = M.inv(V0), C = [0, 1, 2, 3].map(i => iv[i * 4 + 1] - .02 * iv[i * 4 + 3]), s = 2 / (C[0] * (Math.sign(C[0]) + P0[8]) / P0[0] + C[1] * (Math.sign(C[1]) + P0[9]) / P0[5] - C[2] + C[3] * (1 + P0[10]) / P0[14]); O[2] = C[0] * s; O[6] = C[1] * s; O[10] = C[2] * s + 1; O[14] = C[3] * s; return M.mul(O, V0); };
/* the part of the screen that shows the reflection (grill, counter) with a 12 % margin for ripples and blur, 0..1 */
const mirrorRect = list => { const a = [1, 1, 0, 0]; for (const n of list) { if (n.mat.pat !== 'set_grill' && n.mat.pat !== 'set_counter') continue; const g = n.geo; if (!g._bb) { const p = g.p, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], p[i + k]); b[3 + k] = Math.max(b[3 + k], p[i + k]); } g._bb = b; } for (let i = 0; i < 8; i++) { const q = M.point(cam.vp, M.point(n.world, [g._bb[i & 1 ? 3 : 0], g._bb[i & 2 ? 4 : 1], g._bb[i & 4 ? 5 : 2]])); if (q[3] < .1) return [0, 0, 1, 1]; const x = q[0] / q[3] * .5 + .5, y = q[1] / q[3] * .5 + .5; a[0] = Math.min(a[0], x); a[1] = Math.min(a[1], y); a[2] = Math.max(a[2], x); a[3] = Math.max(a[3], y); } } return [Math.max(0, a[0] - .12), Math.max(0, a[1] - .12), Math.min(1, a[2] + .12), Math.min(1, a[3] + .12)]; };
/* the strongest lamps that reach an object, as one integer: lamp numbers in 3 bits each, how many in bits 24-27 */
const li = new Int32Array(8), ls = new Float32Array(8), lm = new Float32Array(8); let nl = 0, lpA = null;
const reach = (n, max) => { const c = n._c, r = n._r; let k = 0; for (let i = 0; i < nl; i++) { const o = i * 4, x = lpA[o] - c[0], y = lpA[o + 1] - c[1], z = lpA[o + 2] - c[2], R0 = lpA[o + 3], d = Math.max(0, Math.sqrt(x * x + y * y + z * z) - r); if (d >= R0) continue; const q = d / R0, f = 1 - q * q * q * q, at = f * f / (1 + d * d * 1.4), s = at * lm[i]; if (at < .0008) continue; let j = k; if (k < max) k++; else { j = 0; for (let t = 1; t < k; t++) if (ls[t] < ls[j]) j = t; if (ls[j] >= s) continue; } li[j] = i; ls[j] = s; } let m = 0, v = 0; for (let j = 0; j < k; j++) m |= 1 << li[j]; for (let i = 7; i >= 0; i--) if (m >> i & 1) v = v << 3 | i; return v | k << 24; };
const tv = new Float32Array(60 * 2 * 8 * 40), tr2 = new Int32Array(80);   /* ribbon vertices; first vertex and count per ribbon */
/* one frame. Everything visible hangs under TF.root */
R.render = dt => { if (R.lost) return;
  R.time += dt; const st = R.stats; st.draws = 0; st.tris = 0; const L = TF.light, P = TF.post, list = [];
  const go = (n, pm) => { if (!n.visible) return; if (n.fixed) M.mul(pm, n.fixed, n.world); else M.mul(pm, M.trs(n.pos, n.rot, n.scl, tmp), n.world); if (n.geo && n.mat && n.mat.alpha > .003) { up(n.geo); const b = n.geo._b, w = n.world, c = M.point(w, b.c), s = Math.max(Math.hypot(w[0], w[1], w[2]), Math.hypot(w[4], w[5], w[6]), Math.hypot(w[8], w[9], w[10])); n._c = c; n._r = n.inst ? 1e3 : b.r * s; n._z = V.dist(c, cam.eye); list.push(n); } for (const k of n.kids) go(k, n.world); };
  const tmp = new Float32Array(16); go(TF.root, I4);
  /* lights */
  const kd = V.norm(V.sub(L.keyAt, L.keyPos)), lv = M.look(L.keyPos, L.keyAt, Math.abs(kd[1]) > .98 ? [0, 0, -1] : [0, 1, 0]), lp = M.persp(2.1 * L.keyOut * Math.PI / 180, 1, 1, 13), sh = M.mul(lp, lv);
  const lamps = TF.lamps.concat(flashes).map(l => ({ l, k: (l.power === undefined ? 1 : l.power) * (l.flicker ? 1 + (TF.noise3(R.time * 7, l.pos[0], 1)) * l.flicker : 1) / (1 + V.dist(l.pos, [0, .5, -1]) * .5) })).sort((a, b) => b.k - a.k).slice(0, 8);
  lpA = new Float32Array(32); const lcA = new Float32Array(24); lamps.forEach(({ l }, i) => { const pw = (l.power === undefined ? 1 : l.power) * (l.flicker ? 1 + TF.noise3(R.time * 7, l.pos[0], 1) * l.flicker : 1), c = Array.isArray(l.color) ? l.color : (l._c || (l._c = TF.lin(l.color))); lpA.set([l.pos[0], l.pos[1], l.pos[2], l.radius || 6], i * 4); lcA.set([c[0] * pw, c[1] * pw, c[2] * pw], i * 3); });
  flashes.length = 0; nl = lamps.length; for (let i = 0; i < nl; i++) lm[i] = Math.max(lcA[i * 3], lcA[i * 3 + 1], lcA[i * 3 + 2]);
  const kp = L.keyPower, rvp = mirror(), fill = (i, vp, e0, e1, e2, w, h, clip, on, taps) => { let o = i * UA; const v4 = (a, b, c, d) => { ub[o++] = a; ub[o++] = b; ub[o++] = c; ub[o++] = d; }; ub.set(vp, o); ub.set(sh, o + 16); o += 32; v4(e0, e1, e2, R.time); v4(L.keyPos[0], L.keyPos[1], L.keyPos[2], clip); v4(kd[0], kd[1], kd[2], Math.cos(L.keyOut * Math.PI / 180)); v4(L.keyColor[0] * kp, L.keyColor[1] * kp, L.keyColor[2] * kp, Math.cos(L.keyIn * Math.PI / 180)); ub.set(lpA, o); o += 32; for (let k = 0; k < 8; k++) v4(lcA[k * 3], lcA[k * 3 + 1], lcA[k * 3 + 2], 0); for (const c of [[L.sky, on], [L.ground, 0], [L.envTop, 0], [L.envHor, 0], [L.envBot, 0], [L.envLamp, 0], [L.fog, L.fogStart + cam.dr], [L.fill, 0]]) v4(c[0][0], c[0][1], c[0][2], c[1]); v4(w, h, taps, Math.log2(T.rw * 2 / (R.w * R.px0))); };
  const e = cam.eye; fill(0, sh, e[0], e[1], e[2], R.shS, R.shS, 0, 0, 8); fill(1, rvp, e[0], -e[1], e[2], T.rw, T.rh, 1.02, 0, 1); fill(2, cam.vp, e[0], e[1], e[2], T.w, T.h, 0, 1, 8);
  if (!ubo) ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferData(gl.UNIFORM_BUFFER, ub, gl.STREAM_DRAW); gl.vertexAttrib4f(4, 1, 0, 0, 0); gl.vertexAttrib4f(5, 0, 1, 0, 0); gl.vertexAttrib4f(6, 0, 0, 1, 0); usePass(0);
  /* shadow map */
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.shF); gl.viewport(0, 0, R.shS, R.shS); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); { const pl = planes(sh); let cur = null; for (const n of list) { if (!n.shadow || !n.mat.shadow || !inside(pl, n._c, n._r)) continue; const q = dprog(n.mat.pat); if (q !== cur) { gl.useProgram(q.p); cur = q; } if (q.u.uM) gl.uniform4fv(q.u.uM, matU(n.mat)); gl.uniformMatrix4fv(q.u.uW, false, n.world); draw(n.geo, n); } } gl.disable(gl.POLYGON_OFFSET_FILL);
  /* scene passes */
  const pass = (vp, eye, w, h, clip, isRef) => { const pl = planes(vp), op = [], tr = []; for (const n of list) { if (isRef && !n.reflect) continue; if (!inside(pl, n._c, n._r)) continue; (n.mat.blend || n.mat.alpha < 1 ? tr : op).push(n); } op.sort((a, b) => a.mat.order - b.mat.order || (a.mat.pat < b.mat.pat ? -1 : a.mat.pat > b.mat.pat ? 1 : a.mat.id - b.mat.id)); tr.sort((a, b) => a.mat.order - b.mat.order || b._z - a._z);
    let cur = null, last = null, lset = -1; usePass(isRef ? 1 : 2); const one = n => { const m = n.mat, q = prog(m.pat), u = q.u; if (q !== cur) { cur = q; last = null; lset = -1; gl.useProgram(q.p); }
      if (m !== last) { last = m; if (u.uM) gl.uniform4fv(u.uM, matU(m)); if (u.uMap) bindTex(m.map, 2); m.double || isRef ? gl.disable(gl.CULL_FACE) : gl.enable(gl.CULL_FACE); if (m.blend || m.alpha < 1) gl.blendFunc(gl.ONE, m.blend === 'add' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); }
      if (u.uLS) { const v = reach(n, isRef ? R.q.rl : n._r < 1.3 ? R.q.small : R.q.big); if (v !== lset) { lset = v; gl.uniform1i(u.uLS, v); } } gl.uniformMatrix4fv(u.uW, false, n.world); draw(n.geo, n); };
    gl.viewport(0, 0, w, h); gl.clearColor(L.clear[0], L.clear[1], L.clear[2], 1); gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (isRef) { const b = mirrorRect(list); gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(b[0] * w), Math.floor(b[1] * h), Math.ceil((b[2] - b[0]) * w), Math.ceil((b[3] - b[1]) * h)); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.shT); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, !isRef && T.ref ? T.ref : R.white);
    for (const n of op) one(n); if (!isRef) { marks(vp); } gl.enable(gl.BLEND); gl.depthMask(false); for (const n of tr) one(n); gl.disable(gl.CULL_FACE); trail(vp, eye); particles(vp, eye, isRef); gl.depthMask(true); gl.disable(gl.BLEND); };
  const buildParts = () => { const n = Math.min(parts.length, PMAX), a = R.pbuf || (R.pbuf = new Float32Array(PMAX * PS)); const f = V.norm(V.sub(cam.at, cam.eye)); parts.forEach(p => p.z = p.p[0] * f[0] + p.p[1] * f[1] + p.p[2] * f[2]); parts.sort((x, y) => y.z - x.z); for (let i = 0; i < n; i++) { const p = parts[i], t = p.l / p.L, o = i * PS, k = TF.ease.out(t), fa = Math.min(1, p.fi ? t / p.fi : 1) * (1 - t) ** (p.add ? .8 : 1), s = p.s + (p.s2 - p.s) * k; a[o] = p.p[0]; a[o + 1] = p.p[1]; a[o + 2] = p.p[2]; a[o + 3] = s; for (let c = 0; c < 3; c++) a[o + 4 + c] = (p.c[c] + (p.c2[c] - p.c[c]) * t) * p.glow; a[o + 7] = p.a * fa; const sv = p.st; a[o + 8] = p.v[0] * sv; a[o + 9] = p.v[1] * sv; a[o + 10] = p.v[2] * sv; a[o + 11] = p.r; a[o + 12] = p.sh; a[o + 13] = t; a[o + 14] = p.sd; a[o + 15] = p.add; } R.pn = n; if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, R.bp.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, n * PS); } };
  const particles = (vp, eye) => { if (!R.pn) return; const q = R.pp, v = cam.view; gl.useProgram(q.p); gl.uniformMatrix4fv(q.u.uVP, false, vp); gl.uniform3f(q.u.uRt, v[0], v[4], v[8]); gl.uniform3f(q.u.uUp, v[1], v[5], v[9]); gl.uniform3fv(q.u.uEye, eye); gl.uniform1f(q.u.uTime, R.time); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(R.bp.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, R.pn); st.draws++; };
  const marks = vp => { if (!nmk) return; const q = R.pm; gl.useProgram(q.p); gl.uniformMatrix4fv(q.u.uVP, false, vp); gl.bindBuffer(gl.ARRAY_BUFFER, R.bm.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, mk, 0, nmk * MK); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.bindVertexArray(R.bm.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nmk); gl.disable(gl.BLEND); st.draws++; };
  const trail = (vp, eye) => { let o = 0, rn = 0; for (const t of trails) { const pts = t.pts; let old = 0; while (old < pts.length && !(R.time - pts[old][3] < t.life)) old++; if (old) { for (let i = old; i < pts.length; i++) pts[i - old] = pts[i]; pts.length -= old; } const n = pts.length; if (n < 2 || !t.on) continue; const c0 = t.c[0] * t.glow, c1 = t.c[1] * t.glow, c2 = t.c[2] * t.glow; tr2[rn++] = o / 8; tr2[rn++] = n * 2;
    for (let i = 0; i < n; i++) { const p = pts[i], a = pts[i ? i - 1 : 0], b = pts[i < n - 1 ? i + 1 : i], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], ex = eye[0] - p[0], ey = eye[1] - p[1], ez = eye[2] - p[2], k = 1 - (R.time - p[3]) / t.life; let x = dy * ez - dz * ey, y = dz * ex - dx * ez, z = dx * ey - dy * ex; const w = t.w * k / (Math.sqrt(x * x + y * y + z * z) || 1); x *= w; y *= w; z *= w; for (let e = -1; e < 2; e += 2) { tv[o++] = p[0] + x * e; tv[o++] = p[1] + y * e; tv[o++] = p[2] + z * e; tv[o++] = c0; tv[o++] = c1; tv[o++] = c2; tv[o++] = k * k; tv[o++] = e; } } if (rn > 76) break; }
    for (let i = trails.length - 1; i >= 0; i--) if (trails[i].dead && trails[i].pts.length < 2) trails.splice(i, 1); if (!rn) return; const q = R.pt; gl.useProgram(q.p); gl.uniformMatrix4fv(q.u.uVP, false, vp); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(R.bt.vao); gl.bindBuffer(gl.ARRAY_BUFFER, R.bt.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, tv, 0, o); for (let i = 0; i < rn; i += 2) gl.drawArrays(gl.TRIANGLE_STRIP, tr2[i], tr2[i + 1]); };
  buildParts();
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.rf); pass(rvp, [e[0], -e[1], e[2]], T.rw, T.rh, 1.02, true); gl.disable(gl.SCISSOR_TEST); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.ref); gl.generateMipmap(gl.TEXTURE_2D);
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms ? T.msf : T.res); pass(cam.vp, cam.eye, T.w, T.h, 0, false);
  if (T.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.msf); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.res); gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT | (R.q.dof && P.dof > 0 ? gl.DEPTH_BUFFER_BIT : 0), gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
  /* bloom and blur chain */
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(R.e); const tx = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); }; let q = R.pd; gl.useProgram(q.p); gl.uniform1i(q.u.uA, 0); const B = T.bl;
  const dn = (src, sw, shh, f, w, h, th) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); tx(0, src); gl.uniform2f(q.u.uPx, 1 / sw, 1 / shh); gl.uniform1f(q.u.uTh, th); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  dn(T.col, T.w, T.h, B[0].f, B[0].w, B[0].h, 0); dn(B[0].t, B[0].w, B[0].h, B[1].f, B[1].w, B[1].h, 0); if (B[1].f2 && R.q.dof) dn(B[1].t, B[1].w, B[1].h, B[1].f2, B[1].w, B[1].h, 0); /* B[1].t2 = blurred quarter-res scene for depth of field */
  dn(B[0].t, B[0].w, B[0].h, B[1].f, B[1].w, B[1].h, P.thresh); for (let k = 2; k < 6; k++) dn(B[k - 1].t, B[k - 1].w, B[k - 1].h, B[k].f, B[k].w, B[k].h, 0);
  q = R.pu; gl.useProgram(q.p); gl.uniform1i(q.u.uA, 0); gl.uniform1i(q.u.uB, 1); let src = B[5].t, sw = B[5]; for (let k = 4; k >= 2; k--) { gl.bindFramebuffer(gl.FRAMEBUFFER, B[k].f2); gl.viewport(0, 0, B[k].w, B[k].h); tx(0, src); tx(1, B[k].t); gl.uniform2f(q.u.uPx, 1 / sw.w, 1 / sw.h); gl.uniform1f(q.u.uK, .9); gl.drawArrays(gl.TRIANGLES, 0, 3); src = B[k].t2; sw = B[k]; }
  gl.bindFramebuffer(gl.FRAMEBUFFER, B[0].f2); gl.viewport(0, 0, B[0].w, B[0].h); tx(0, src); tx(1, B[1].t); gl.uniform2f(q.u.uPx, 1 / sw.w, 1 / sw.h); gl.drawArrays(gl.TRIANGLES, 0, 3);
  /* final */
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); q = R.pf; gl.useProgram(q.p); const u = q.u; tx(0, T.col); tx(1, B[0].t2); tx(2, B[1].t2); tx(3, T.dep); gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.uniform1i(u.uC, 2); gl.uniform1i(u.uD, 3);
  const a = cam.project([-TF.GRILL.w / 2, 0, 1.4]), b = cam.project([TF.GRILL.w / 2, 0, -1.5]), rh = TF.input.rect; gl.uniform4f(u.uHz, a.ny * .5 + .5, b.ny * .5 + .5, a.nx * .5 + .45, b.nx * .5 + .55);
  const F = [['uTime', R.time % 97], ['uBloom', P.bloom], ['uExp', P.exposure], ['uVig', P.vignette], ['uGrain', P.grain], ['uDof', R.q.dof ? P.dof : 0], ['uFocus', P.focus + cam.dz], ['uRange', P.range], ['uSat', P.sat], ['uCon', P.contrast], ['uAb', TF.opt.motion ? 0 : P.aberr], ['uHaze', TF.opt.motion ? 0 : P.haze], ['uWhite', TF.opt.flash ? 0 : P.white]]; for (const [n, v] of F) if (u[n]) gl.uniform1f(u[n], v); gl.uniform3fv(u.uTint, P.tint); gl.uniform2f(u.uRes, cv.width, cv.height); gl.uniform3f(u.uSz, T.w, T.h, T.w < cv.width ? .5 : T.w > cv.width * 1.05 ? -1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
};
/* marks are immediate mode: the game loop calls this before each rebuild */
R.clearMarks = () => { nmk = 0; };
})();

