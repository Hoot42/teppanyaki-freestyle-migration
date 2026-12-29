/* TeppanYaki: Freestyle — grill, counter and six venues. Owner: SET agent.
   The gameplay camera looks DOWN: behind the guests it only sees a thin band (y 2.5..0 at z -5, y 1.5..-2.6 at z -14), so every
   backdrop is composed for that band, and rows of high lights (y 3..5) exist mostly to be mirrored in the steel.
   TF.set: show(id) react(kind,strength) heat 0..1 oil 0..1 venues current */
(() => {
'use strict';
const TF = window.TF, G = TF.geo, TAU = Math.PI * 2, GR = TF.GRILL;
const MINCHO = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP","Noto Serif JP","IPAGothic",serif', GOTHIC = '"Hiragino Kaku Gothic ProN","Yu Gothic","Meiryo","Noto Sans CJK JP","IPAGothic",sans-serif';

/* =====================================================================  patterns  */

/* the hero: brushed, seasoned, heat-tinted steel. uP = heat, oil, reflection strength, -   uP2.rgb = tint of the reflections */
TF.pattern('set_grill', `
vec2 q=vW.xz;float top=smoothstep(.55,.95,s.N.y);float heat=uP.x,oil=uP.y;
float fw=fwidth(q.y)+1e-5;
float g1=mix(.5,vnoise(vec3(q.x*.9,q.y*26.,1.)),smoothstep(1.,.3,fw*26.));
float g2=mix(.5,vnoise(vec3(q.x*2.6,q.y*84.,7.)),smoothstep(1.2,.3,fw*84.));
float grain=g1*.5+g2*.5;
float wide=fbm(vec3(q*1.35,3.));float fine=fbm(vec3(q*vec2(5.,7.),9.));
float e=length((q-vec2(0.,-.3))/vec2(2.75*(1.-uP.w),1.12))+(wide-.45)*.42;
float season=smoothstep(1.12,.35,e)*(.55+.6*fine);
float scr=0.;for(int i=0;i<2;i++){float a=.10+float(i)*2.75;vec2 r=vec2(cos(a)*q.x+sin(a)*q.y,-sin(a)*q.x+cos(a)*q.y)*vec2(.6,6.)+float(i)*13.;r.y+=sin(r.x*1.1)*.9;float id=floor(r.y);float on=step(.80,hash21(vec2(id,floor(r.x+hash21(vec2(id,2.))*5.))));scr+=on*smoothstep(.03+fw*6.,.0,abs(fract(r.y)-.5))*smoothstep(0.,.25,fract(r.x))*smoothstep(1.,.7,fract(r.x));}
vec3 steel=vec3(.50,.505,.52)*(.55+.9*grain);
steel=mix(steel,vec3(.14,.088,.055)*(.55+.95*grain),season*.62);
vec3 band=mix(vec3(1.,.74,.38),vec3(.62,.30,.52),smoothstep(.86,1.,e));band=mix(band,vec3(.28,.42,.86),smoothstep(.98,1.12,e));
steel=mix(steel,steel*band*1.9,smoothstep(.72,.9,e)*smoothstep(1.32,1.1,e)*(.50+.3*heat));
steel+=scr*.06*(1.-season*.4);
float edge=min(3.3*(1.-uP.w)-abs(q.x),1.5-abs(q.y));steel*=mix(.55,1.,smoothstep(0.,.16,edge));
float film=smoothstep(.34,.82,fbm(vec3(q*1.5,uTime*.02))+oil*.2-.06)*oil;
s.alb=mix(vec3(.3),steel,top);
s.rough=clamp(.27+.16*(1.-grain)+season*.10-film*.2,.07,.6);s.metal=1.;
s.N=normalize(s.N+vec3((fine-.5)*.03*film,0.,(grain-.5)*.09+scr*.02)*top);
float nv0=max(0.,dot(s.N,V));vec3 R=vec3(0);float on=0.;
for(int i=-2;i<=2;i++){float k=float(i);vec4 r=refl(vec3(s.N.x*.6+(fine-.5)*.012,0.,s.N.z*.7+k*(.028+.05*s.rough)),s.rough*(.62+.12*abs(k)));R+=r.rgb*(.3-.07*abs(k));on=r.a;}
R=min(R,vec3(6.));
s.emit+=R*uP2.rgb*(s.alb*1.25+.05+film*.10)*uP.z*(1.+.8*pow4(1.-nv0))*top*on;
s.ao=mix(1.,.34,on*top);
/* direct lamps must not burn a hotspot into the playing area: a mostly diffuse, wide response; the mirror image above does the shine */
s.alb*=mix(1.,mix(.34,.17,on),top);s.metal=mix(.6,.35*(1.-on),top);s.rough=max(s.rough,.52);
float warm=smoothstep(1.05,.1,e);float br=.75+.25*vnoise(vec3(q*2.,uTime*.6));
s.emit+=vec3(1.,.20,.035)*heat*warm*warm*br*.050*top;
`);

/* counter around the grill. uP = mode (0 lacquer, 1 wood, 2 granite), ornament, reflection, -   uP2.rgb = inlay colour */
TF.pattern('set_counter', `
vec3 vc=vC.rgb;s.alb=uCol*vc;vec2 q=vW.xz;float up=smoothstep(.6,.95,s.N.y);float md=uP.x;
float gx=3.49*(1.-uP.w);float l=max(abs(q.x)-gx,abs(q.y)-1.69);float gold=0.;float aa=fwidth(l)+.001;
gold=smoothstep(.012+aa,.012,abs(l-.10))+smoothstep(.005+aa,.005,abs(l-.15));
if(md<.5){float n=fbm(vec3(q*3.,1.));s.alb*=.8+.4*n;
 if(uP.y>0.){vec2 w=q*vec2(5.,5.),wx=dFdx(w),wy=dFdy(w),fd=vec2(0,1);float d=9.;for(int j=0;j<2;j++){vec2 g=w+vec2(float(j)*.5,float(j)*.5);vec2 f=fract(g)-vec2(.5,0.);float r=length(f);if(r<.5&&r<d){d=r;fd=f;}}
  float wv=d<.5?pulse(d*6.,.353,6.*length(vec2(dot(fd,wx),dot(fd,wy)))/max(d,.02)):0.;float m=smoothstep(.22,.3,l)*smoothstep(.95,.5,l+n*.5);gold=max(gold,wv*m*uP.y);}
}else if(md<1.5){float pl=abs(q.x)>gx+.01&&q.y>-1.69?q.x:q.y;float al=abs(q.x)>gx+.01&&q.y>-1.69?q.y:q.x;float id=floor(pl*2.6);float ring=fbm(vec3(al*.55+id*7.,pl*7.,id));float g=.5+.5*sin(ring*42.)*snc(6.685*pxl(ring));
 s.alb*=(.72+.30*g)*(.85+.3*hash21(vec2(id,4.)))*(.8+.4*vnoise(vec3(al*3.,pl*90.,2.)));s.rough+=.1*g;s.alb*=mix(.35,1.,smoothstep(.0,.02,.5-abs(fract(pl*2.6)-.5)));gold*=.5;
}else{float n=fbm(vec3(q*9.,2.));float c=hash21(floor(q*70.));s.alb*=.6+.9*n;s.alb+=step(.965,c)*.10;gold=max(gold,step(.9955,hash21(floor(q*46.)+3.))*.8);}
gold*=up;s.alb=mix(s.alb,uP2.rgb,gold);s.metal=mix(s.metal,1.,gold);s.rough=mix(s.rough,.25,gold);
float nv0=max(0.,dot(s.N,V));vec4 r=refl(s.N,.10+s.rough*.55);s.emit+=min(r.rgb,vec3(5.))*(.05+.75*cube(1.-nv0)+gold*.35)*uP.z*up*r.a;s.ao=mix(1.,.55,r.a*up)*vC.a;float led=smoothstep(1.5,1.7,q.y);s.coat*=1.-.9*led;s.rough=mix(s.rough,max(s.rough,.5),led);
`);

/* every static structure. uP = grain (0 plain,1 timber,2 wet), noise scale, noise amount, darken towards the ground */
TF.pattern('set_world', `
vec3 vc=vC.rgb;float n=fbm(vO*uP.y+3.);s.alb=uCol*vc*vI.rgb*mix(1.-uP.z,1.+uP.z*.7,n);
if(uP.x>.5&&uP.x<1.5){s.alb*=.72+.5*vnoise(vec3(vO.x*17.,vO.y*1.6,vO.z*17.));}
else if(uP.x>1.5){s.rough=mix(.18,.75,n);s.coat=.5;}
s.alb*=mix(1.,.18+.82*smoothstep(-2.6,1.4,vW.y),uP.w);
`);

/* everything that shines. uP.x: 0 paper lantern, 1 sign atlas (vC.a = flicker seed), 2 bulbs / strips, 3 shoji, 4 swinging light stick
   uP.y: ribs | flicker | twinkle | columns    uP.z: breathing | - | - | rows     uP.w: sway */
TF.pattern('set_glow', `
vec3 vc=vC.rgb;float md=uP.x;float nv0=max(0.,dot(s.N,V));
if(md<.5){float b=step(.5,vC.a);vec3 t=texture(uMap,vU).rgb;float rib=abs(fract(vU.y*uP.y)-.5)*2.;float ph=vW.x*3.1+vW.z*1.7;
 float br=1.+uP.z*(vnoise(vec3(uTime*2.3,ph,0.))-.5);float body=(.34+.86*pow(nv0,1.4))*(.66+.5*smoothstep(.1,.9,rib))*(1.15-.5*abs(vU.y-.42));
 s.emit=uEmit*vI.rgb*t*body*br*b;s.alb=mix(vc*.5,t*.35,b);s.rough=.7;}
else if(md<1.5){vec3 t=texture(uMap,vU).rgb;float sd=vC.a;float f=1.;
 if(uP.y>0.){f=.96+.04*sin(uTime*31.+sd*90.);if(sd>.86){float k=vnoise(vec3(uTime*7.,sd*80.,0.));f*=mix(.18,1.,smoothstep(.30,.42,k))*(.8+.2*step(.5,fract(uTime*13.)));}}
 s.emit=uEmit*t*f;s.alb=vec3(.012);s.rough=.35;s.ao=.5;}
else if(md<2.5){float sd=fract(vW.x*3.7+vW.z*1.9);s.emit=uEmit*vc*vI.rgb*(1.-uP.y*(.5+.5*sin(uTime*(1.5+sd*3.)+sd*40.)));s.alb*=.1;}
else if(md<3.5){vec2 g=fract(vU*vec2(uP.y,uP.z));vec2 fw=fwidth(vU*vec2(uP.y,uP.z));vec2 a=smoothstep(vec2(.045)+fw,vec2(.045),min(g,1.-g));float bar=max(a.x,a.y);
 float sh=0.;for(int i=0;i<4;i++){float k=float(i);float x=vO.x+sin(uTime*(.35+k*.1)+k*2.)*.10*(vO.y+1.5)*.5-k*2.3+3.1+vO.y*.12*(k-1.5);sh=max(sh,smoothstep(.13,.05,abs(x))*(.9-.35*step(.93,fract(vO.y*1.3+k*.3))));}
 float lf=vnoise(vec3(vO.x*3.+sin(uTime*.7)*.3-vO.y*1.6,vO.y*2.4+vO.x*1.7,uTime*.12));sh=max(sh,smoothstep(.60,.72,lf)*smoothstep(-.4,1.6,vO.y));
 float fib=.85+.3*fbm(vec3(vO.xy*vec2(7.,3.),1.));s.emit=uEmit*vc*fib*(1.-.62*sh)*mix(1.,.10,bar)*(.72+.34*smoothstep(-1.,2.2,vO.y));s.alb=mix(vec3(.4),vec3(.03),bar)*.4;}
else{s.emit=uEmit*vI.rgb*vc*vC.a;s.alb*=.1;}
`, { vert: `
if(uP.x<.5&&uP.w>0.){float ph=aM0.w*2.3+aM2.w*1.1;p.x+=sin(uTime*1.15+ph)*uP.w*(.7-aP.y);p.z+=cos(uTime*.9+ph)*uP.w*.6*(.7-aP.y);}
if(uP.x>3.5){float ph=floor(fract(aM0.w*1.7)*3.)*.35;p.x+=sin(uTime*uP.y+ph)*uP.w*max(0.,aP.y);}` });

/* water and wet ground; the painted map holds the mirrored lights. uP = mode (0 sea, 1 paving), glint, map strength, rain rings.  uP2.rgb deep colour */
TF.pattern('set_water', `
float h=vnoise(vec3(vW.x*1.2+uTime*.35,vW.z*2.3-uTime*.2,uTime*.45))+.5*vnoise(vec3(vW.x*3.3-uTime*.4,vW.z*6.3,uTime*.8))-.75;
float nv0=max(0.,dot(s.N,V));
if(uP.x<.5){vec3 t=texture(uMap,vU+vec2(h*.012,h*.05)).rgb;float f=vnoise(vec3(vW.x*5.+uTime*.5,vW.z*11.,uTime*1.1));
 s.alb=uP2.rgb;s.rough=.16;s.N=normalize(vec3(h*.22,1.,(f-.5)*.3));s.emit=uEmit*(t*uP.z*(.35+1.5*smoothstep(.42,.8,f+h*.3))+uP2.rgb*(.4+.8*smoothstep(.0,.5,h)));}
else{vec2 c=vW.xz*vec2(1.5,2.2);c.x+=.5*step(1.,mod(c.y,2.));vec2 g=abs(fract(c)-.5);float jo=smoothstep(.44,.49,max(g.x,g.y));float pud=smoothstep(.40,.58,fbm(vec3(vW.xz*.7,2.)));
 float ring=0.;vec2 rx=vec2(0),wx=dFdx(vW.xz),wy=dFdy(vW.xz);if(uP.w>0.){for(int i=0;i<2;i++){vec2 w=vW.xz*(2.2+float(i))+float(i)*7.;vec2 id=floor(w);float hh=hash21(id);float t=fract(uTime*1.1+hh);vec2 o=fract(w)-.5-(vec2(hash21(id+3.),hash21(id+9.))-.5)*.4;float d=length(o);float aw=length(vec2(dot(o,wx),dot(o,wy)))/max(d,.03)*(2.2+float(i));float r=smoothstep(.05+aw,.0,abs(d-t*.38))*(1.-t)*.05/(.05+aw);ring+=r;rx+=o*r;}}
 vec3 t=texture(uMap,vU+vec2(h*.010+rx.x*.05,h*.030+rx.y*.08)).rgb;s.alb=uP2.rgb*(1.-.6*jo);s.rough=mix(.5,.08,pud);
 s.emit=uEmit*t*uP.z*mix(.30*(1.-.6*jo),1.,pud)+ring*uP.w*vec3(.30,.36,.5)*.25;}
`);

/* city seen from above. uP.x: 0 towers with windows (vI.a = seed, vI.rgb = accent), 1 road with traffic.  uP.y window density | cars, uP.z cell | speed */
TF.pattern('set_city', `
float dist=length(uEye-vW);float hz=1.-exp(-max(0.,dist-15.)*uP2.w);
if(uP.x<.5){vec3 n=abs(s.N);float sd=vI.a;float a=n.x>.5?vW.z:vW.x;vec2 c=vec2(a+sd*3.,vW.y)/(uP.z*vec2(1.,1.25)*(.8+.6*fract(sd*7.3)));vec2 id=floor(c),f=fract(c);
 float r=hash21(id+floor(sd*97.)),fl=hash21(vec2(id.y,floor(sd*57.)));float dn=uP.y*(.55+.9*fract(sd*3.7));float on=step(1.-dn,r)+step(.93,fl)*.8;
 float w=fwidth(c.y)+fwidth(c.x)*.5;float m=smoothstep(.12,.2,f.x)*smoothstep(.9,.82,f.x)*smoothstep(.2,.3,f.y)*smoothstep(.86,.78,f.y);float k=smoothstep(1.3,.4,w);
 float tw=.85+.15*sin(uTime*(.6+r*2.5)+r*70.);vec3 wc=mix(vec3(1.,.66,.30),vec3(.62,.82,1.),step(.62,fract(sd*11.3+r*.35)));
 vec3 col=uCol*(.5+.9*smoothstep(-9.,1.,vW.y))*(n.x>.5?.55:1.);
 col+=wc*mix(.42*dn,m*min(on,1.)*tw,k)*uP2.x*step(n.y,.5);
 float ed=smoothstep(.478,.492,abs(vO.x))*n.z+smoothstep(.488,.496,vO.y)*step(n.y,.5);col+=vI.rgb*ed*step(.60,fract(sd*5.1))*uP2.y;
 s.alb=mix(col,uFog.rgb,hz);s.alpha=1.;}
else{float ln=vU.y*4.;float L=floor(ln);float dir=L<2.?1.:-1.;float x=vU.x*uP.y-dir*uTime*uP.z*(1.+.25*hash21(vec2(L,1.)))+L*3.7;float id=floor(x),f=fract(x)-.5;float on=step(.38,hash21(vec2(id,L)));
 float y=fract(ln)-.5;float car=exp(-f*f*70.)*exp(-y*y*16.)*on;vec3 cc=dir>0.?vec3(1.,.86,.62):vec3(1.,.10,.06);
 float lamp=exp(-sqr(fract(vU.x*uP.y*.5)-.5)*500.)*smoothstep(.86,.99,abs(vU.y-.5)*2.);
 s.alb=mix(uCol*(.7+.3*step(.06,abs(ln-2.)))+cc*car*uP2.x+vec3(1.,.7,.35)*lamp*2.2,uFog.rgb,hz*.7);}
s.alb*=uEmit;s.emit=vec3(0);
`);

/* things that move in the vertex shader. uP.x: 0 foliage (vC.a = sway weight) 1 cloth 2 rain 3 fireflies/dust 4 crowd 5 light beam 6 mist */
TF.pattern('set_move', `
vec3 vc=vC.rgb;float md=uP.x;s.alb=uCol*vc*vI.rgb;
if(md<.5){s.ao=1.;s.alb*=.75+.5*vnoise(vO*3.);}
else if(md<1.5){s.alb*=texture(uMap,vU).rgb;s.ao=.65+.35*vU.y;}
else if(md<2.5){s.alpha*=smoothstep(0.,.25,vU.y)*smoothstep(1.,.5,vU.y);}
else if(md<3.5){float r=length(vU-.5)*2.;float sd=fract(vI.a*7.7);float b=.5+.5*sin(uTime*(.8+sd*1.8)+sd*60.);s.alpha=uMR.z*(exp(-r*r*7.)+.6*exp(-r*r*50.)-.004)*mix(1.,b*b,uP.w);}
else if(md<4.5){float f=pow(max(0.,1.-max(0.,dot(s.N,V))),2.2);s.emit=uP2.rgb*f*smoothstep(-.4,.7,s.N.y)*(.7+.3*sin(uTime*2.+vW.x));s.ao=.8;}
else if(md<5.5){float e=abs(dot(s.N,V));s.alpha*=pow(max(0.,vU.y),1.6)*e*e*smoothstep(0.,.12,vU.y)*mix(1.,smoothstep(1.,.72,vU.y),uP.y)*(.85+.15*vnoise(vec3(vW.xy*1.5,uTime*.4)));}
else{vec2 u=vU;float n=fbm(vec3(u.x*7.+uTime*.10,u.y*2.6-uTime*.03,uTime*.06+uP2.w));s.alpha*=smoothstep(.35,.85,n)*smoothstep(0.,.3,u.y)*smoothstep(1.,.45,u.y)*smoothstep(0.,.15,u.x)*smoothstep(1.,.85,u.x);}
`, { vert: `
float m_=uP.x,sd_=fract(aM0.w*1.373+aM2.w*2.117+aM1.w*.71);
if(m_<.5){float w=aC.a;p.x+=sin(uTime*1.05+aP.z*.7+aM0.w*1.3+aP.y*.35)*uP.y*w;p.z+=cos(uTime*.8+aM0.w*.9)*uP.y*.5*w;}
else if(m_<1.5){float w=1.-aU.y,a=aP.x*uP.z+uTime*1.5+aP.z*2.;p.z+=(sin(a)+.4*sin(a*2.3+aP.y*2.))*uP.y*w;n=normalize(n+vec3(-cos(a)*uP.y*uP.z*w*1.4,0.,0.));}
else if(m_<2.5){p.y-=mod(uTime*uP.y*(.85+.3*sd_)+sd_*uP.z*3.,uP.z);p.x+=(aP.y)*.05;}
else if(m_<3.5){float t=uTime*uP.y;p+=vec3(sin(t+sd_*40.),sin(t*.7+sd_*71.)*.6,cos(t*.8+sd_*23.))*uP.z;}
else if(m_<4.5){p.y+=abs(sin(uTime*uP.y+sd_*6.3))*uP.z;}` });

/* =====================================================================  small builders */
const world = (o = {}) => TF.mat(Object.assign({ pat: 'set_world', rough: .8, p: [0, 1.6, .35, 0] }, o));
const glow = (mode, o = {}, p = []) => TF.mat(Object.assign({ pat: 'set_glow', color: '#ffffff', p: [mode, p[0] || 0, p[1] || 0, p[2] || 0], shadow: false }, o));
const move = (mode, o = {}, p = []) => TF.mat(Object.assign({ pat: 'set_move', p: [mode, p[0] || 0, p[1] || 0, p[2] || 0], shadow: false }, o));
/* upright quad facing +z, v grows upwards. uv = [u0, v0, u1, v1] */
const panel = (w, h, uv = [0, 0, 1, 1], sx = 1, sy = 1) => { const g = new G.Geo(); for (let y = 0; y <= sy; y++) for (let x = 0; x <= sx; x++) { const a = x / sx, b = y / sy; g.v([(a - .5) * w, (b - .5) * h, 0], [0, 0, 1], uv[0] + (uv[2] - uv[0]) * a, uv[1] + (uv[3] - uv[1]) * b); } for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) { const k = y * (sx + 1) + x; g.quad(k, k + 1, k + sx + 2, k + sx + 1); } return g; };
const floor = (w, d) => panel(w, d).rotX(-Math.PI / 2);
/* a kit collects static geometry by material (one draw each) plus animated nodes */
class Kit {
  constructor(id) { this.id = id; this.root = TF.node({ name: 'venue_' + id }); this.bk = new Map(); this.glows = []; this.tick = null; }
  put(mat, geo, p = [0, 0, 0], o = {}) { if (o.c) geo.color(o.c); if (o.a !== undefined) geo.ao(o.a); geo.apply(TF.m.trs(p, o.r || [0, 0, 0], o.s === undefined ? [1, 1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s, o.s])); const k = mat.id + (o.noref ? 'n' : '') + (o.shadow ? 's' : ''); let b = this.bk.get(k); if (!b) this.bk.set(k, b = { mat, geo: new G.Geo(), noref: o.noref, shadow: !!o.shadow }); b.geo.add(geo); return this; }
  node(o) { const n = TF.node(Object.assign({ shadow: false }, o)); this.root.add(n); if (o.mat) this.reg(o.mat); if (o.list) n.instances(o.list); return n; }
  /* materials whose light follows the show (swells and kiai dimming) */
  reg(m) { if (!this.glows.some(g => g.m === m)) this.glows.push({ m, e: m.emit.slice(), c: m.unlit && m.pat !== 'set_city' ? m.color.slice() : null }); return m; }
  done() { for (const b of this.bk.values()) { this.reg(b.mat); this.root.add(TF.node({ geo: b.geo, mat: b.mat, shadow: b.shadow, reflect: !b.noref })); } this.bk = null; return this; }
}
/* sign atlas: pack drawings into one glowing texture so that all signs are one draw */
const atlas = (size, defs) => { const at = {}, pad = 6; let x = pad, y = pad, row = 0; const tex = TF.canvasTex(size, size, c => { c.fillStyle = '#000'; c.fillRect(0, 0, size, size); for (const [id, w, h, draw] of defs) { if (x + w + pad > size) { x = pad; y += row + pad; row = 0; } c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); draw(c, w, h); c.restore(); at[id] = [x / size, 1 - (y + h) / size, (x + w) / size, 1 - y / size, w / h]; x += w + pad; row = Math.max(row, h); } }); return { tex, uv: id => at[id].slice(0, 4), asp: id => at[id][4] }; };
const txt = (c, s, x, y, px, font, weight = 700) => { c.font = `${weight} ${px}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); };
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
/* neon tubing: coloured halo, coloured tube, near-white core */
const neon = (c, col, path, lw = 5) => { c.lineJoin = c.lineCap = 'round'; c.shadowColor = col; c.shadowBlur = lw * 3; c.strokeStyle = col; c.lineWidth = lw; path(); c.stroke(); c.stroke(); c.shadowBlur = 0; c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = lw * .34; path(); c.stroke(); };
const neonText = (c, s, x, y, px, col) => { c.font = `900 ${px}px ${GOTHIC}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.shadowColor = col; c.shadowBlur = px * .22; c.fillStyle = col; c.strokeStyle = col; c.lineWidth = px * .07; c.strokeText(s, x, y); c.fillText(s, x, y); c.shadowBlur = 0; c.fillStyle = 'rgba(255,255,255,.72)'; c.font = `500 ${px}px ${GOTHIC}`; c.fillText(s, x, y); };
const vText = (s, c, w, h, draw) => { const n = [...s], st = h / n.length; n.forEach((ch, i) => draw(ch, w / 2, st * (i + .5), Math.min(w * .78, st * .92))); };
const hexs = a => '#' + a.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
/* sign styles */
const S = {
  tubeV: (s, col, edge) => (c, w, h) => { c.fillStyle = '#0c0508'; c.fillRect(0, 0, w, h); neon(c, edge || col, () => rr(c, 9, 9, w - 18, h - 18, 14), 5); c.save(); c.translate(0, 18); vText(s, c, w, h - 36, (ch, x, y, p) => neonText(c, ch, x, y, p * .86, col)); c.restore(); },
  boxV: (s, bg, fg) => (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, bg); g.addColorStop(.5, hexs(TF.mixHex(bg, '#ffffff', .28))); g.addColorStop(1, bg); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = fg; c.lineWidth = 4; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = fg; c.save(); c.translate(0, 16); vText(s, c, w, h - 32, (ch, x, y, p) => txt(c, ch === 'ー' ? '｜' : ch, x, y, p * .88, GOTHIC, 900)); c.restore(); },
  tubeH: (s, col, edge) => (c, w, h) => { c.fillStyle = '#0a0509'; c.fillRect(0, 0, w, h); if (edge) neon(c, edge, () => rr(c, 8, 8, w - 16, h - 16, h * .3), 5); neonText(c, s, w / 2, h * .53, Math.min(h * .62, w / [...s].length * .84), col); },
  boxH: (s, bg, fg) => (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; txt(c, s, w / 2, h * .53, Math.min(h * .7, w / [...s].length * .88), GOTHIC, 900); },
  window: (warm, seed) => (c, w, h) => { const r = TF.rng(seed), g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, warm); g.addColorStop(1, '#4a2208'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(20,6,0,.75)'; for (let i = 0; i < 4; i++) { const x = r() * w; c.fillRect(x, h * (.35 + r() * .3), w * .1, h); c.beginPath(); c.arc(x + w * .05, h * .38, w * .055, 0, 7); c.fill(); } c.fillStyle = '#160a04'; for (let i = 0; i <= 4; i++) c.fillRect(i * w / 4 - 3, 0, 6, h); c.fillRect(0, h * .28, w, 5); c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6); }
};
/* paper lantern body (front of the drawing faces +z), dark caps and a cord */
const lantern = (r, h, cord = 0, seg = 18) => { const n = 9, pr = []; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1; pr.push([r * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t) * .93, 2.6)), .42), t * h / 2]); } const g = G.lathe(pr, seg); for (let k = 0; k < g.count; k++) { g.u[k * 2] = 1 - g.u[k * 2]; g.u[k * 2 + 1] = g.p[k * 3 + 1] / h + .5; } const e = pr[0][0]; for (const s of [-1, 1]) g.add(G.cyl(e * 1.08, e * 1.08, h * .09, 12).move(0, s * h * .515, 0).color('#0b0605').ao(0)); if (cord) cord = 8; if (cord) g.add(G.cyl(.01, .01, cord, 5).move(0, h * .55 + cord / 2, 0).color('#0b0605').ao(0)); return g; };
/* lantern drawing: text on the front and back */
const lampTex = (s, bg, fg, band) => TF.canvasTex(512, 256, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); if (band) { c.fillStyle = band; c.fillRect(0, 0, w, 26); c.fillRect(0, h - 26, w, 26); } c.fillStyle = fg; for (const x of [w * .25, w * .75]) { const n = [...s], st = Math.min(190 / n.length, 150); n.forEach((ch, i) => txt(c, ch, x, h / 2 + (i - (n.length - 1) / 2) * st, st * (n.length === 1 ? 1 : .98), MINCHO, 900)); } });
const sky = (w, h, draw) => TF.canvasTex(w, h, draw);
const radial = (c, x, y, r, a, b) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
const streak = (c, x, y0, y1, w, col, a = 1) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const ww = w * (1 + i * .9); c.fillStyle = g; c.globalAlpha = a / (1 + i * 1.6); c.fillRect(x - ww / 2, y0, ww, y1 - y0); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
/* open cone of light hanging from the origin: r0 at the source, r1 at the far end, v = 1 at the source */
const beam = (r0, r1, len, seg = 20) => { const g = new G.Geo(); for (let y = 0; y <= 1; y++) for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, r = y ? r0 : r1; g.v([Math.cos(a) * r, y ? 0 : -len, Math.sin(a) * r], [Math.cos(a), 0, Math.sin(a)], i / seg, y); } for (let i = 0; i < seg; i++) g.quad(i, i + seg + 1, i + seg + 2, i + 1); return g.fixWinding(); };
const spread = (n, seed, f) => { const r = TF.rng(seed), o = []; for (let i = 0; i < n; i++) o.push(f(r, i)); return o; };

/* =====================================================================  the grill and counter (shared by all venues) */
let shared = null; const mGrill = TF.mat({ color: '#ffffff', pat: 'set_grill', p: [.35, .5, 1, 0], p2: [1, 1, 1, 0], metal: 1, rough: .25 });
const mCounter = TF.mat({ color: '#7c1410', rough: .16, coat: .9, pat: 'set_counter', p: [0, 0, 1, 0], p2: [.8, .55, .22, 0] }), mTrim = TF.mat({ color: '#b9bcc2', metal: .3, rough: .5, coat: 0, pat: 'set_world', p: [0, 9, .2, 0] });
const mProp = TF.mat({ color: '#ffffff', rough: .32, coat: .55, pat: 'set_world', p: [0, 5, .16, 0] }), mTimber = TF.mat({ color: '#ffffff', rough: .5, coat: .25, pat: 'set_world', p: [1, 3, .3, 0] }), mCloth = TF.mat({ color: '#ffffff', rough: .95, pat: 'set_world', p: [0, 30, .3, 0] });
const mEmber = glow(2, { emit: '#ff5a14', glow: 1.6 }, [.25]);
const buildShared = () => {
  const k = new Kit('grill'), w = GR.w, d = GR.d, S1 = { shadow: true, noref: true };
  k.put(mGrill, G.box(w, .14, d, .045, 4), [0, -.07, 0], S1);
  /* gutter: dark trough with the burners glowing down inside, then a rolled steel rim */
  const ring = (mat, a, b, y, h, r, o) => { const X = w / 2, Z = d / 2, t = b - a, m = (a + b) / 2; for (const s of [-1, 1]) { k.put(mat, G.box(w + b * 2, h, t, r, 3), [0, y, s * (Z + m)], o); k.put(mat, G.box(t, h, d + a * 2, r, 3), [s * (X + m), y, 0], o); } };
  ring(mTrim, .0, .15, -.16, .06, 0, { noref: true, c: '#1a1410' });
  ring(mEmber, .03, .055, -.12, .03, 0, { noref: true });
  ring(mTrim, .125, .215, .0, .11, .045, S1);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) k.put(mTrim, G.cyl(.022, .022, .02, 10, .006), [s * 3.47, .058, -1.4 + i * .35], { noref: true, c: '#8a8d94' });
  /* counter: guests' bar at the back, wings at the sides, chef's ledge in front */
  k.put(mCounter, G.box(10.2, .5, 1.0, .06, 4), [0, -.23, -2.2], S1);
  for (const s of [-1, 1]) k.put(mCounter, G.box(1.62, .5, 4.4, .06, 4), [s * 4.32, -.231, .4], S1);
  k.put(mCounter, G.box(7.1, .4, 1.1, .05, 4), [0, -.21, 2.26], S1);
  k.put(mCounter, G.box(10.1, 1.95, .1, .02, 2), [0, -1.33, 2.52], { noref: true });
  k.put(mTimber, floor(14, 8), [0, -2.3, 5.9], { noref: true, c: '#3a2419' });   // boards behind the counter, seen in portrait and wide shots
  /* chef's ledge: spice bowls left, towel and shakers right. Everything sits in front of the rim, clear of the playing area */
  const bowl = (x, z, r, c, fill) => { k.put(mProp, G.lathe([[0, 0], [r * .5, 0], [r * .55, .02], [r * .92, .1], [r, .15], [r * .93, .152], [r * .82, .1], [0, .09]], 24), [x, 0, z], { shadow: true, c }); k.put(mCloth, G.lathe([[r * .84, .1], [r * .5, .14], [0, .16]], 20).noise(.012, 30), [x, 0, z], { c: fill }); };
  [['#23304f', '#e9e4d6'], ['#7c1d17', '#d8b46a'], ['#ece6da', '#5f8f35'], ['#2b2320', '#c9401f'], ['#5c7a78', '#2a211b']].forEach(([a, b], i) => bowl(-3.0 + i * .37, 1.93, .155, a, b));
  const cl = G.box(.62, .035, .34, .016, 3); for (let i = 0; i < 3; i++) k.put(mCloth, cl.clone(), [2.55, .02 + i * .036, 1.95], { r: [0, .05 * i - .04, 0], c: i === 1 ? '#c8d6e6' : '#f3efe6', shadow: true });
  k.put(mCloth, G.box(.63, .037, .06, .016, 3), [2.55, .093, 2.02], { r: [0, .04, 0], c: '#2f4f8f' });
  for (const [x, c] of [[1.78, '#e9e2d2'], [2.0, '#33241f']]) { k.put(mProp, G.lathe([[0, 0], [.075, 0], [.085, .03], [.075, .16], [.05, .2]], 18), [x, 0, 1.95], { c, shadow: true }); k.put(mTrim, G.lathe([[.053, .2], [.055, .23], [.03, .26], [0, .265]], 16), [x, 0, 1.95], { noref: true }); }
  k.put(mTrim, G.tube([[-1.05, .02, 1.98], [-1.05, .09, 1.98], [1.4, .09, 1.98], [1.4, .02, 1.98]], .014, 8), [0, 0, 0], { noref: true });
  /* side wings: plates, chopsticks, sauce bottles and a lucky cat that never stops waving */
  for (let i = 0; i < 6; i++) k.put(mProp, G.lathe([[0, 0], [.2, 0], [.33, .035], [.34, .045], [.31, .04], [0, .022]], 28), [-4.22, .02 + i * .034, -.35], { c: i % 2 ? '#e9e3d4' : '#28405e', shadow: true });
  for (let i = 0; i < 3; i++) k.put(mProp, G.lathe([[0, 0], [.1, 0], [.17, .07], [.18, .12], [.165, .12], [0, .05]], 20), [-4.55, .02 + i * .05, -.95], { c: ['#7c1d17', '#1f1a1a', '#7c1d17'][i], shadow: true });
  k.put(mTimber, G.cyl(.105, .09, .24, 16, .015), [-4.12, .14, -1.2], { c: '#6b3a1c', shadow: true });
  for (let i = 0; i < 9; i++) k.put(mTimber, G.cyl(.013, .008, .5, 6), [-4.12 + Math.cos(i * 2.4) * .045, .34, -1.2 + Math.sin(i * 2.4) * .045], { r: [Math.sin(i * 2.4) * .14, 0, -Math.cos(i * 2.4) * .14], c: i % 3 ? '#a92a1c' : '#d9b27a' });
  for (const [x, z, c, cap] of [[4.12, -.35, '#2a120c', '#b3231a'], [4.36, -.22, '#c98a1e', '#2e6b3c'], [4.34, -.5, '#5b1c12', '#e8dfc8']]) { k.put(mProp, G.lathe([[0, 0], [.09, 0], [.1, .02], [.1, .26], [.06, .34], [.04, .38], [.04, .41]], 18), [x, .02, z], { c, shadow: true }); k.put(mProp, G.lathe([[.047, .41], [.047, .47], [.02, .49], [.012, .54], [0, .54]], 14), [x, .02, z], { c: cap }); }
  const cat = [4.28, .02, -1.35], cw = '#f6efe2', P = (g, p, c, o = {}) => k.put(mProp, g, [cat[0] + p[0], cat[1] + p[1], cat[2] + p[2]], Object.assign({ c, shadow: true }, o));
  P(G.sphere(.2, 20, 14).scale(1, 1.05, .9), [0, .19, 0], cw); P(G.sphere(.185, 22, 16).scale(1.12, .92, .95), [0, .5, .02], cw);
  for (const s of [-1, 1]) { P(G.cyl(0, .075, .13, 10), [s * .125, .67, .01], cw, { r: [0, 0, -s * .28] }); P(G.cyl(0, .045, .085, 8), [s * .125, .665, .035], '#d8483c', { r: [0, 0, -s * .28] }); P(G.torus(.042, .01, 12, 6, Math.PI).rotX(Math.PI / 2), [s * .08, .5, .188], '#17100d', { r: [0, s * .3, Math.PI] }); P(G.sphere(.07, 12, 8), [s * .11, .05, .13], cw); P(G.sphere(.03, 8, 6), [s * .12, .455, .165], '#f2a090'); }
  P(G.sphere(.018, 8, 6), [0, .48, .2], '#d8483c'); P(G.torus(.15, .025, 24, 8), [0, .355, .02], '#c5261c'); P(G.sphere(.04, 12, 8), [0, .33, .18], '#ffcf4d'); P(G.sphere(.055, 12, 8), [-.16, .24, .13], cw); P(G.sphere(.085, 16, 10).scale(.85, 1.15, .35), [-.08, .2, .19], '#f3b52e');
  k.done(); k.root.kids.forEach(n => { n.reflect = n.mat !== mGrill && n.mat !== mCounter && n.mat !== mTrim && n.mat !== mEmber; });
  const paw = G.capsule(.048, .17, 12, 4).move(0, .085, 0).add(G.sphere(.062, 12, 8).move(0, .19, .008)).color(cw); shared = k; k.paw = k.node({ geo: paw, mat: mProp, pos: [cat[0] + .17, cat[1] + .4, cat[2] + .05], shadow: true }); return k;
};

/* =====================================================================  venues */
const V = {};

/* ---- 1. ALLEY: one-point lane of stacked neon in the rain ---- */
V.alley = { name: 'Rainy Alley', jp: '雨の横丁',
  counter: { color: '#6d120e', p: [1, 0, .8], p2: '#c9a15a', rough: .3, coat: .8 }, trim: '#aeb4be', refl: [1.0, 1.0, 1.1], reflK: 1.05,
  light: { keyColor: [1, .87, .72], keyPower: 2.15, sky: [.20, .20, .40], ground: [.26, .08, .16], envTop: [.05, .04, .10], envHor: [.24, .07, .20], envBot: [.03, .02, .03], envLamp: [1.5, .7, .9], fill: [0.62, 0.54, 0.68], fog: [.055, .018, .06], fogStart: 12, clear: [.055, .016, .065] },
  lamps: [{ pos: [-3.7, 1.7, -2.9], color: '#ff4a26', power: 2.4, radius: 6, flicker: .12 }, { pos: [3.7, 1.7, -2.9], color: '#ff4a26', power: 2.4, radius: 6, flicker: .12 }, { pos: [-3.4, 2.2, -6.2], color: '#ff2f92', power: 9, radius: 8 }, { pos: [3.4, 2.2, -6.2], color: '#25d5ff', power: 7, radius: 8 }, { pos: [0, 3.0, .2], color: '#ffb46a', power: 1.3, radius: 6 }],
  post: { bloom: .62, exposure: 1.12, vignette: .42, sat: 1.14, contrast: 1.06, dof: .55, tint: [1, .98, 1.03] },
  build(k) {
    const A = atlas(1024, [
      ['teppan', 128, 470, S.tubeV('鉄板焼', '#ff2d6f', '#ffb000')], ['ramen', 128, 470, S.boxV('ラーメン', '#e2231a', '#fff6d8')], ['izakaya', 128, 470, S.tubeV('居酒屋', '#25e0ff', '#ff4fd0')], ['sushi', 128, 330, S.boxV('寿司', '#1c5fd8', '#ffffff')], ['udon', 128, 470, S.boxV('うどん', '#f5c21b', '#5a1408')], ['kissa', 128, 470, S.tubeV('喫茶店', '#7dff9a', '#7dff9a')], ['matsuri', 150, 330, S.tubeV('祭', '#ffd23f', '#ff3a2a')],
      ['open', 300, 90, S.tubeH('営業中', '#ff5a36', '#ffd23f')], ['kara', 400, 100, S.tubeH('カラオケ', '#ff5fe0', '#5f7bff')], ['yaki', 300, 90, S.boxH('焼そば', '#d92a1c', '#fff2c8')], ['win1', 260, 180, S.window('#ffb65a', 3)], ['win2', 260, 180, S.window('#ffd890', 8)],
      ['vend', 180, 280, (c, w, h) => { c.fillStyle = '#e9f6ff'; c.fillRect(0, 0, w, h); c.fillStyle = '#d62a2a'; c.fillRect(0, 0, w, 34); c.fillStyle = '#fff'; txt(c, 'つめたい', w / 2, 18, 24, GOTHIC, 900); const cs = ['#e8462e', '#2f8fe0', '#39b36a', '#f3b521', '#8e57d6', '#1c2c4c']; for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { c.fillStyle = cs[(i * 5 + r * 2) % 6]; rr(c, 10 + i * 27.5, 48 + r * 60, 20, 40, 6); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(13 + i * 27.5, 52 + r * 60, 4, 30); c.fillStyle = '#3478c8'; c.fillRect(12 + i * 27.5, 93 + r * 60, 16, 6); } c.fillStyle = '#26303a'; c.fillRect(18, 236, w - 36, 34); }],
      ['noren', 380, 150, (c, w, h) => { c.fillStyle = '#c02018'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff0d6'; [...'鉄板焼'].forEach((s, i) => txt(c, s, w * (i + .5) / 3, h * .56, 92, MINCHO, 900)); c.fillStyle = '#5c0b08'; c.fillRect(w / 3 - 2, 40, 4, h); c.fillRect(w * 2 / 3 - 2, 40, 4, h); }]]);
    const neonM = glow(1, { map: A.tex, emit: '#ffffff', glow: 2.5, rough: .4 }, [1]), W = world({ rough: .55, p: [2, 1.4, .5, .55], coat: .3 }), wood = world({ p: [1, 2, .3, .3], rough: .6 });
    const sign = (id, h, p, o = {}) => { const w = h * A.asp(id); k.put(neonM, panel(w, h, A.uv(id)), [p[0], p[1], p[2] + .07], { a: o.sd === undefined ? .3 : o.sd, r: [0, o.ry || 0, 0] }); if (!o.bare) k.put(W, G.box(w + .1, h + .1, .12, .03, 2), p, { c: '#15121a', r: [0, o.ry || 0, 0] }); };
    /* stepped facades either side of the lane; the end walls face the camera */
    const B = [[-1, 8.4, -5.6, 3.6, '#7a5f80'], [1, 8.3, -5.9, 3.6, '#4f6f92'], [-1, 6.3, -8.2, 3, '#94605c'], [1, 6.1, -8.6, 3, '#80609a'], [-1, 4.9, -11, 3, '#546c9c'], [1, 4.7, -11.6, 3, '#94685a'], [-1, 3.7, -14, 3, '#84588c'], [1, 3.6, -14.6, 3, '#5a74a0']];
    for (const [s, x, z, w, c] of B) { k.put(W, G.box(w, 9, 2.7, .04, 1), [s * x, 1.6, z - 1.3], { c }); k.put(W, G.box(w + .3, .1, 3.0, .02, 1), [s * x, 1.55 - (-5 - z) * .11, z - 1.3], { c: '#1b1a22' }); for (let i = 0; i < 3; i++) k.put(W, G.cyl(.05, .05, 9, 7), [s * (x - w / 2 + .15 + i * .12), 1.6, z + .1], { c: '#23222b' }); }
    /* windows and shopfronts on those end walls */
    sign('win1', 1.0, [-7.6, .75, -5.55], { bare: 1 }); sign('win2', 1.0, [7.4, .7, -5.85], { bare: 1 }); sign('win2', .95, [-5.9, .35, -8.15], { bare: 1 }); sign('win1', .95, [5.95, .3, -8.55], { bare: 1 }); sign('win1', .8, [-4.6, -.2, -10.95], { bare: 1 }); sign('win2', .8, [4.5, -.25, -11.55], { bare: 1 });
    sign('win1', 1.1, [-6.2, 3.6, -8.1], { bare: 1 }); sign('win2', 1.1, [6.2, 3.9, -8.5], { bare: 1 });
    /* hanging signs, all facing the grill */
    sign('teppan', 2.15, [-4.1, 1.2, -5.7], { sd: .2 }); sign('izakaya', 2.1, [4.15, 1.15, -6.1], { sd: .5 }); sign('ramen', 1.9, [-3.0, .85, -8.4], { sd: .1 }); sign('udon', 1.8, [3.05, .8, -8.9], { sd: .35 }); sign('kissa', 1.55, [-2.55, .85, -11.2], { sd: .93 }); sign('sushi', 1.25, [2.6, .95, -11.8], { sd: .4 }); sign('matsuri', 1.0, [-6.45, 1.55, -7.9], { sd: .97 }); sign('ramen', 1.2, [1.75, .75, -14.8], { sd: .1 }); sign('teppan', 1.2, [-1.75, .7, -14.4], { sd: .3 });
    sign('kara', .5, [6.55, 1.75, -6.2], { sd: .9 }); sign('open', .42, [-6.7, 1.55, -5.4], { sd: .25 }); sign('yaki', .42, [4.75, .3, -8.35], { sd: .2 }); sign('open', .34, [-3.9, -.05, -10.8], { sd: .6 });
    sign('vend', 1.45, [6.2, .35, -5.5], { sd: .15 }); k.put(W, G.box(1.05, 1.7, .6, .05, 2), [6.2, .35, -5.82], { c: '#c5281f' });
    /* high signs: seen mostly as reflections in the steel */
    sign('izakaya', 2.2, [-3.2, 4.6, -5.2], { sd: .5 }); sign('teppan', 2.2, [2.6, 4.4, -5.0], { sd: .2 }); sign('kara', .8, [-.4, 4.0, -4.6], { sd: .4 }); sign('udon', 1.8, [4.9, 4.3, -4.8], { sd: .4 }); sign('ramen', 1.8, [-5.2, 4.2, -4.6], { sd: .1 });
    /* glowing mist at the end of the lane */
    k.node({ geo: panel(17, 9), pos: [0, .6, -18.5], mat: glow(1, { map: sky(512, 256, (c, w, h) => { c.fillStyle = '#1c0a24'; c.fillRect(0, 0, w, h); radial(c, w / 2, h * .62, 190, '#d8567e', 'rgba(60,10,60,0)'); radial(c, w / 2, h * .66, 90, '#ffc07a', 'rgba(200,60,60,0)'); const r = TF.rng(5), cs = ['#ffd98a', '#ff6fb0', '#7fe6ff', '#ff8f4a']; for (let i = 0; i < 46; i++) { const x = w / 2 + (r() - .5) * 210, y = h * (.45 + r() * .36), s = 2 + r() * 6; c.globalAlpha = .4 + r() * .5; c.fillStyle = cs[i % 4]; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); } c.globalAlpha = 1; }), emit: '#ffffff', glow: .95 }) });
    /* wet lane */
    k.node({ geo: floor(24, 17), pos: [0, -1.25, -11], reflect: false, mat: TF.mat({ pat: 'set_water', emit: '#ffffff', p: [1, 0, 2.2, 1], p2: TF.lin('#262633').concat(0), rough: .3, coat: .5, map: TF.canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#08040a'; c.fillRect(0, 0, w, h); const X = x => w * (x / 24 + .5), Y = z => h * (z + 19.5) / 17; [[-5, -6, '#ff2d6f', 24], [5, -6, '#25d0ff', 24], [-3.5, -8.4, '#ff4030', 20], [3.6, -9, '#ffc020', 20], [-2.5, -11, '#60ff90', 14], [2.6, -11.8, '#3a78ff', 16], [0, -18, '#ff9a70', 60], [-7.6, -5.6, '#ffa040', 40], [6.2, -5.6, '#d0ecff', 30], [1.7, -14.5, '#ff4030', 10], [-1.7, -14.5, '#ff2d6f', 10]].forEach(([x, z, col, ww]) => streak(c, X(x), Y(z) - 6, Math.min(h, Y(z) + 200), ww, col, .95)); }) }) });
    /* cables */
    for (const [a, b, s] of [[[-7, 2.5, -5.3], [6, 2.2, -8.4], .5], [[-5, 2.3, -8], [8, 2.5, -5.6], .45], [[-6, 2.0, -8], [4, 1.7, -11.4], .3], [[-7, 2.3, -5.3], [7, 2.35, -5.8], .35]]) k.put(wood, G.tube(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [TF.lerp(a[0], b[0], t), TF.lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * s, TF.lerp(a[2], b[2], t)]; }), .016, 5), [0, 0, 0], { c: '#0c0b10' });
    /* the stall itself: posts, short noren at both ends, two big red lanterns */
    for (const s of [-1, 1]) { k.put(wood, G.box(.15, 5, .15, .02, 2), [s * 4.35, .6, -3.55], { c: '#5a2a18' }); }
    k.put(wood, G.box(10, .16, .16, .02, 2), [0, 2.72, -3.5], { c: '#5a2a18' });
    const nor = move(1, { map: A.tex, rough: .9, sss: .5, double: true, color: '#ffffff', emit: '#3a0503', glow: 1 }, [.05, 3.2]); for (const s of [-1, 1]) k.put(nor, panel(1.45, .56, A.uv('noren'), 14, 4), [s * 1.6, 2.7, -3.6]);
    k.node({ geo: lantern(.33, .82, .5), mat: glow(0, { map: lampTex('鉄板焼', '#ffffff', '#1a0503', '#2a0503'), emit: '#ff2c12', glow: 2.3 }, [9, .25, .05]), list: [{ pos: [-3.95, 1.5, -3.5] }, { pos: [3.95, 1.5, -3.5] }] });
    k.node({ geo: lantern(.25, .6, .4, 14), mat: glow(0, { emit: '#ff3a18', glow: 2.4 }, [8, .3, .05]), list: [-4, -2.4, -.8, .8, 2.4, 4].map((x, i) => ({ pos: [x, 3.15 + (i % 2) * .15, -3.8] })).concat([-3, -1, 1, 3].map(x => ({ pos: [x, 4.1, -2.4] }))) });
    /* rain */
    k.rain = k.node({ geo: panel(.014, .6), mat: move(2, { color: '#b9c8ff', unlit: true, blend: 'add', alpha: .34, double: true }, [11, 7]), reflect: false, list: spread(320, 7, r => ({ pos: [r.range(-8.5, 8.5), 5, r.range(-13, -3.95)] })) });
    k.node({ geo: panel(16, 3.4), pos: [0, .3, -9.8], mat: move(6, { color: '#c03a78', unlit: true, blend: 'add', alpha: .16 }), reflect: false });
    /* passers-by under umbrellas */
    const um = G.lathe([[.62, 0], [.5, .12], [.28, .22], [0, .27]], 10).color('#ffffff').add(G.cyl(.012, .012, .9, 5).move(0, -.2, 0).color('#222')).add(G.capsule(.2, .75, 10, 4).move(.05, -.95, 0).color('#17141d')).add(G.sphere(.14, 10, 8).move(.05, -.33, 0).color('#2a2028'));
    const mU = world({ rough: .4, coat: .5, double: true, p: [0, 2, .1, 0], rim: .8 }); const walk = [['#e3b01c', -7.4, .23, .28], ['#d8323a', -9.6, -.19, .05], ['#8fd6ff', -10.4, .15, -.05]].map(([c, z, v, y]) => { const n = k.node({ geo: um, mat: mU, pos: [0, y, z], tint: TF.lin(c).concat(1) }); n.v = v; return n; });
    k.tick = (dt, t, mo) => { walk.forEach((n, i) => { const L = 7.5, u = ((t * n.v / 2 + i * .37 + 40) % 1 + 1) % 1; n.pos[0] = (u * 2 - 1) * L; n.pos[1] = [.42, .1, .0][i] + Math.abs(Math.sin(t * 4.2 + i)) * .03 * mo; n.rot[2] = Math.sin(t * 2.1 + i) * .05 * mo; });
      if (Math.random() < dt * 1.1) TF.puff({ pos: [-6.4 + Math.random() * .3, .2, -7.6], vel: [.15, .5, .1], size: .25, size2: 1.0, life: 3, color: '#c98aa8', alpha: .10, shape: 7, drag: .3 }); };
  } };

/* ---- 2. BAMBOO: a huge moon behind black bamboo, stone lanterns, fireflies ---- */
V.bamboo = { name: 'Bamboo Garden', jp: '竹庭',
  counter: { color: '#c79a5e', p: [1, 0, .55], p2: '#6b3b1a', rough: .42, coat: .4 }, trim: '#b98a4a', refl: [1.05, 1.02, .92], reflK: 1.0,
  light: { keyColor: [1, .88, .70], keyPower: 2.15, sky: [.14, .30, .30], ground: [.18, .14, .07], envTop: [.02, .07, .075], envHor: [.07, .19, .16], envBot: [.03, .03, .02], envLamp: [1.7, 1.15, .6], fill: [0.59, 0.62, 0.57], fog: [.022, .085, .078], fogStart: 11, clear: [.012, .06, .055] },
  lamps: [{ pos: [-3.3, 2.1, -3.1], color: '#ffb45e', power: 2.1, radius: 6, flicker: .08 }, { pos: [3.3, 2.1, -3.1], color: '#ffb45e', power: 2.1, radius: 6, flicker: .08 }, { pos: [-4.6, .7, -5.4], color: '#ff9a3c', power: 5, radius: 5, flicker: .2 }, { pos: [4.9, .7, -5.9], color: '#ff9a3c', power: 5, radius: 5, flicker: .2 }, { pos: [1.5, 2.8, -8.5], color: '#9ffbe0', power: 9, radius: 8 }],
  post: { bloom: .6, exposure: 1.12, vignette: .42, sat: 1.1, contrast: 1.05, dof: .5, tint: [.99, 1.02, .98] },
  build(k) {
    k.node({ geo: panel(34, 14), pos: [0, -1.2, -17], mat: glow(1, { emit: '#ffffff', glow: 1.0, map: sky(1024, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a3438'); g.addColorStop(.38, '#1d6a62'); g.addColorStop(.6, '#2d7f6a'); g.addColorStop(1, '#0a2420'); c.fillStyle = g; c.fillRect(0, 0, w, h); radial(c, w * .62, h * .40, 330, 'rgba(235,255,214,.75)', 'rgba(80,190,160,0)'); const r = TF.rng(11); for (let L = 0; L < 3; L++) { c.globalAlpha = .16 + L * .15; c.strokeStyle = ['#1f6a5c', '#124a42', '#0a322e'][L]; for (let i = 0; i < 46; i++) { const x = r() * w, l = (r() - .5) * 40; c.lineWidth = 3 + L * 2.4 + r() * 3; c.beginPath(); c.moveTo(x, h); c.lineTo(x + l, 0); c.stroke(); } } c.globalAlpha = 1; }) }) });
    /* the moon */
    k.node({ geo: G.disc(1.55, 48).rotX(Math.PI / 2), pos: [3.9, -.05, -14.6], mat: glow(1, { emit: '#fff6d8', glow: 2.1, map: TF.canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); const r = TF.rng(4); for (let i = 0; i < 26; i++) { radial(c, r() * w, r() * h, 14 + r() * 46, 'rgba(120,140,120,.22)', 'rgba(150,160,140,0)'); } }) }) });
    /* culms in three depths: far ones melt into the mist, near ones are ink */
    const pr = [], H = 16; for (let i = 0; i <= 18; i++) { const y = i * H / 18, r = .105 * (1 - i * .022); pr.push([r * .98, y + .001], [r * 1.22, y + .03], [r * .96, y + .07]); if (i < 18) pr.push([r * .92, y + .45]); }
    const culm = G.lathe(pr, 7).ao(p => Math.pow(TF.clamp((p[1] - 1) / 7), 1.7)); const mC = move(0, { color: '#ffffff', rough: .42, coat: .35, rim: .7 }, [.35]);
    const r = TF.rng(21), list = [], lay = (n, z0, z1, c, x0, s) => { for (let i = 0; i < n; i++) { let x = r.range(-1, 1) * x0; if (Math.abs(x - 3.0) < .9 && r() < .8) x += x > 3 ? 1.1 : -1.1; list.push({ pos: [x, -3.4, r.range(z0, z1)], rot: [r.range(-.03, .03), r() * 6, r.range(-.09, .09)], scale: [s, 1.05, s], tint: TF.lin(TF.mixHex(c, '#000000', r() * .35)).concat(1) }); } };
    lay(15, -6.2, -5.2, '#7da23c', 9.2, 1.45); lay(24, -9.2, -7, '#3f7a48', 10.5, 1.5); lay(30, -13, -10, '#1c4c44', 13, 1.45); k.node({ geo: culm, mat: mC, list });
    /* leaf sprays */
    const spray = new G.Geo(), q = TF.rng(5); for (let i = 0; i < 13; i++) { const a = q() * TAU, l = .34 + q() * .3, dn = -.25 - q() * .75, dx = Math.cos(a), dz = Math.sin(a) * .6, o = [q.range(-.25, .25), q.range(-.12, .12), q.range(-.1, .1)], t = [o[0] + dx * l, o[1] + dn * l, o[2] + dz * l], m = [o[0] + dx * l * .4, o[1] + dn * l * .32, o[2] + dz * l * .4], wv = .038, n = [0, .5, .87], b = spray.v(o, n), c1 = spray.v([m[0] - dn * wv, m[1] + dx * wv, m[2]], n), e = spray.v(t, n), d = spray.v([m[0] + dn * wv, m[1] - dx * wv, m[2]], n); spray.quad(b, c1, e, d); } spray.ao(.35);
    const mL = move(0, { color: '#ffffff', rough: .5, sss: .8, double: true }, [.3]); k.node({ geo: spray, mat: mL, list: spread(210, 9, r => { const n = r(), z = n < .45 ? r.range(-6.3, -4.6) : r.range(-11, -7), near = z > -6.4; let x = r.range(-1, 1) * (near ? 7.5 : 10); if (near && Math.abs(x) < 3.2) x = Math.sign(x || 1) * (3.3 + r() * 4); return { pos: [x, near ? r.range(1.3, 3.4) : r.range(-.2, 3.2), z], rot: [r.range(-.3, .3), r() * 6, r.range(-.5, .5)], scale: r.range(1.0, 1.9), tint: TF.lin(near ? TF.mixHex('#86b83c', '#3f7a2c', r()) : TF.mixHex('#2f7a52', '#14463c', r())).concat(1) }; }) });
    /* stone lanterns, fence, garden stones */
    const st = world({ rough: .9, p: [0, 5, .5, 0] }), wd = world({ rough: .6, p: [1, 2, .3, 0] }), fire = glow(2, { emit: '#ffa03c', glow: 3.4 }, [.18]);
    for (const [x, z, s] of [[-4.75, -5.6, 1], [5.15, -6.2, 1.05], [-1.6, -10.4, 1.05]]) { const P = (g, y, c = '#8d9a8c', m = st) => k.put(m, g, [x, y * s + (z < -9 ? -1.25 : 0), z], { c, s }); P(G.cyl(.18, .24, 1.2, 12, .03), -.55); P(G.cyl(.42, .24, .16, 6, .02), .1); P(G.box(.5, .42, .5, .03, 2), .40, '#6f7b70'); for (const a of [0, 1, 2, 3]) P(G.box(.24, .26, .02).move(0, 0, .262).rotY(a * Math.PI / 2), .40, '#ffffff', fire); P(G.lathe([[.62, 0], [.6, .07], [.36, .2], [.16, .34], [0, .36]], 6, false), .62); P(G.lathe([[0, 0], [.09, .03], [.12, .11], [.05, .2], [0, .25]], 10), .94); }
    for (let i = 0; i < 26; i++) { const x = -8.6 + i * .69; k.put(wd, G.cyl(.05, .05, 1.35, 7), [x, -.35, -4.75], { c: i % 3 ? '#9a8a48' : '#7a7a3a' }); } for (const y of [-.1, .18]) k.put(wd, G.cyl(.045, .045, 18, 7).rotZ(Math.PI / 2), [0, y, -4.68], { c: '#8b8142' });
    k.put(st, floor(40, 16), [0, -1.9, -11], { c: '#2c4a34', noref: true }); for (let i = 0; i < 12; i++) { const a = q() * 14 - 7; k.put(st, G.sphere(.5 + q() * .5, 12, 8).scale(1.3, .6, 1).noise(.12, 2, i), [a, -1.7, -8 - q() * 5], { c: '#5d6e62' }); }
    /* round paper lanterns on the eaves and a high row for the steel to mirror */
    const tex = lampTex('竹', '#ffffff', '#4a2a10'); k.node({ geo: lantern(.3, .56, 1.4), mat: glow(0, { map: tex, emit: '#ffb458', glow: 2.0 }, [9, .18, .06]), list: [[-5.7, 1.55, -5], [-3.75, 1.95, -4.3], [-1.55, 1.82, -5.2], [.35, 1.9, -5.6], [3.85, 1.95, -4.3], [5.9, 1.5, -5.1]].map(p => ({ pos: p, scale: 1 })).concat([-4.4, -2.6, -.9, .9, 2.6, 4.4].map((x, i) => ({ pos: [x, 3.3 + (i % 2) * .3, -3.7], scale: 1.25 })), [-3.2, -1, 1.2, 3.4].map(x => ({ pos: [x, 4.4, -2.3], scale: 1.25 }))) });
    k.put(wd, G.box(16, .16, .2, .02, 2), [0, 2.75, -4.1], { c: '#4a2c18' });
    /* drifting mist and fireflies */
    k.node({ geo: panel(26, 4.2), pos: [0, -.8, -9.6], mat: move(6, { color: '#7fe0c0', unlit: true, blend: 'add', alpha: .17 }), reflect: false }); k.node({ geo: panel(20, 2.2), pos: [0, -.3, -6.6], mat: move(6, { color: '#6fd0b0', unlit: true, blend: 'add', alpha: .10, p2: [0, 0, 0, 5] }), reflect: false });
    k.node({ geo: panel(.42, .42), mat: move(3, { color: '#e8ff6a', unlit: true, blend: 'add', alpha: 1.5, double: true }, [.7, .7, 1]), list: spread(54, 3, r => ({ pos: [r.range(-7, 7), r.range(.2, 2.3), r.range(-9, -4.2)], tint: [1, 1, .6, r()], scale: r.range(.5, 1.1) })) });
    k.tick = (dt, t, mo) => { if (Math.random() < dt * 1.6 * mo) TF.puff({ pos: [TF.rand(-7, 7), 2.7, TF.rand(-7, -4)], vel: [.25, -.35, .1], size: .06, life: 6, color: TF.pick(['#b8d84a', '#7da23c', '#e0c04a']), shape: 4, spin: 1.4, wind: 1.2, alpha: .9 }); };
  } };

/* ---- 3. HARBOR: squid boats burning white on black water ---- */
V.harbor = { name: 'Night Harbor', jp: '夜の港',
  counter: { color: '#155058', p: [0, .0, 1.0], p2: '#e6d2a0', rough: .2, coat: 1 }, trim: '#c3c8cc', refl: [.95, 1.02, 1.1], reflK: 1.1,
  light: { keyColor: [1, .90, .76], keyPower: 2.15, sky: [.15, .24, .38], ground: [.12, .13, .14], envTop: [.02, .045, .09], envHor: [.05, .13, .20], envBot: [.02, .025, .03], envLamp: [1.8, 1.45, .9], fill: [0.57, 0.62, 0.73], fog: [.012, .04, .075], fogStart: 16, clear: [.010, .036, .07] },
  lamps: [{ pos: [-3.4, 2.1, -3.1], color: '#ffc27a', power: 2.1, radius: 6 }, { pos: [3.4, 2.1, -3.1], color: '#ffc27a', power: 2.1, radius: 6 }, { pos: [-5.2, 1.8, -4.4], color: '#ffd9a0', power: 5, radius: 5 }, { pos: [5.2, 1.8, -4.4], color: '#ffd9a0', power: 5, radius: 5 }, { pos: [2.8, 1.4, -9.4], color: '#d8f4ff', power: 7, radius: 7 }],
  post: { bloom: .62, exposure: 1.12, vignette: .40, sat: 1.1, contrast: 1.05, dof: .45, tint: [.98, 1.0, 1.03] },
  build(k) {
    const W = world({ p: [0, 1.5, .3, 0], rough: .6 }), wd = world({ p: [1, 2, .35, .25], rough: .7 }), bulb = glow(2, { emit: '#e6f6ff', glow: 3.6 }, [.12]);
    /* far shore: painted hills and town lights, standing on the water line */
    k.node({ geo: panel(64, 7.5), pos: [0, 1.9, -27], mat: glow(1, { emit: '#ffffff', glow: 1.25, map: sky(2048, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0b2746'); g.addColorStop(1, '#1f5b78'); c.fillStyle = g; c.fillRect(0, 0, w, h); const r = TF.rng(3), hill = (y0, a, col, f) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, y0 - a * (.5 + .5 * TF.noise3(x * f, y0, 2)) - a * .3 * TF.noise3(x * f * 3, y0, 5)); c.lineTo(w, h); c.fill(); }; hill(h * .74, 60, '#12405a', .006); hill(h * .9, 58, '#08283c', .009); for (let i = 0; i < 620; i++) { const x = r() * w, y = h * (.80 + Math.pow(r(), .6) * .19), v = r(); c.fillStyle = v < .8 ? '#ffc470' : v < .9 ? '#9fe8ff' : '#ff7a5a'; c.globalAlpha = .4 + r() * .6; const s = 1.4 + r() * 2.8; c.fillRect(x, y, s, s); } c.globalAlpha = 1; for (let i = 0; i < 26; i++) radial(c, r() * w, h * (.9 + r() * .08), 9 + r() * 14, 'rgba(255,190,100,.8)', 'rgba(255,150,60,0)'); }) }) });
    /* water with painted light trails */
    const boats = [[3.35, -10.6, 1.0, -.22], [-3.0, -14.2, 1.05, .25], [8.6, -17.5, 1.1, -.1]];
    k.node({ geo: floor(64, 25), pos: [0, -1.35, -15.5], reflect: false, mat: TF.mat({ pat: 'set_water', emit: '#ffffff', p: [0, 1, .8, 0], p2: TF.lin('#0e3c52').concat(0), rough: .16, map: TF.canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#02060a'; c.fillRect(0, 0, w, h); const X = x => w * (x / 64 + .5), Y = z => h * (28 + z) / 25, r = TF.rng(8); for (let i = 0; i < 120; i++) streak(c, r() * w, 0, 20 + r() * 90, 2 + r() * 3, r() < .75 ? '#c98a3c' : '#4aa8c8', .5); for (const [x, z] of boats) { streak(c, X(x), Y(z), Y(z) + 230, 34, '#eaf6ff', .95); radial(c, X(x), Y(z) + 8, 60, 'rgba(210,240,255,.7)', 'rgba(100,170,220,0)'); } streak(c, X(-7.6), Y(-16), Y(-16) + 200, 12, '#ffe0a0', .9); streak(c, X(-5.2), Y(-4.9), Y(-4.9) + 60, 20, '#ffc070', .8); streak(c, X(5.2), Y(-4.9), Y(-4.9) + 60, 20, '#ffc070', .8); radial(c, X(0), Y(-19), 170, 'rgba(120,190,230,.35)', 'rgba(20,60,90,0)'); }) }) });
    /* squid boats */
    const hull = G.box(3.6, .62, 1.1, .1, 4).warp(p => { const t = p[0] / 1.8, n = 1 - Math.pow(Math.max(0, t), 2.6) * .95; return [p[0] + (p[1] > 0 ? .25 * Math.max(0, t) : 0), p[1] + Math.pow(Math.abs(t), 3) * .28 * (p[1] > 0 ? 1 : .6), p[2] * n * (p[1] < 0 ? .7 : 1)]; });
    k.boats = boats.map(([x, z, s, ry], bi) => { const a = new Kit('boat'), M1 = W; a.put(M1, hull.clone(), [0, .1, 0], { c: ['#f1f3f0', '#d9462f', '#e9e6da'][bi] }); a.put(M1, G.box(3.3, .1, 1.06, .03, 2), [0, -.12, 0], { c: ['#1f6fae', '#f3efe4', '#2a8a72'][bi] }); a.put(M1, G.box(.95, .7, .7, .06, 3), [-.55, .72, 0], { c: '#f4f1e8' }); a.put(M1, G.box(1.1, .08, .85, .02, 2), [-.55, 1.1, 0], { c: '#c23a2a' }); a.put(M1, G.cyl(.03, .04, 1.7, 8), [.35, 1.1, 0], { c: '#d8d8d0' }); a.put(M1, G.cyl(.03, .04, 1.3, 8), [1.45, 1.0, 0], { c: '#d8d8d0' });
      a.put(M1, G.cyl(.014, .014, 3.0, 6).rotZ(Math.PI / 2), [.1, 1.42, .32], { c: '#333' }); a.put(M1, G.cyl(.014, .014, 3.0, 6).rotZ(Math.PI / 2), [.1, 1.42, -.32], { c: '#333' }); a.put(bulb, G.box(.62, .26, .02), [-.55, .82, .36], { c: '#a08040' });
      for (let i = 0; i < 9; i++) for (const zz of [-.32, .32]) a.put(bulb, G.sphere(.095, 8, 6).scale(1, 1.25, 1), [-1.3 + i * .35, 1.28, zz], { c: '#ffffff' }); a.done(); a.root.pos = [x, -1.3, z]; a.root.scl = [s, s, s]; a.root.rot = [0, ry, 0]; k.root.add(a.root); return a.root; }); k.reg(bulb);
    /* lighthouse on its rock, with a sweeping beam */
    const L = [-7.7, -16]; k.put(W, G.sphere(1.7, 16, 8).scale(1.2, .5, 1).noise(.2, 1.4), [L[0], -1.35, L[1]], { c: '#2c3a40' }); const lh = (y0, y1, r0, r1, c) => k.put(W, G.cyl(r1, r0, y1 - y0, 20), [L[0], (y0 + y1) / 2, L[1]], { c }); lh(-1, -.55, .5, .46, '#f2efe6'); lh(-.55, -.1, .46, .42, '#d1332a'); lh(-.1, .3, .42, .38, '#f2efe6'); lh(.3, .36, .5, .5, '#33393c'); lh(.7, .76, .4, .4, '#33393c'); k.put(W, G.cyl(0, .4, .3, 16), [L[0], .9, L[1]], { c: '#c1332a' });
    const lens = glow(2, { emit: '#fff0c0', glow: 5 }); k.put(lens, G.cyl(.25, .25, .34, 14), [L[0], .53, L[1]]);
    const bm = move(5, { color: '#ffeec0', unlit: true, blend: 'add', alpha: .34, double: true }); k.sweep = k.node({ geo: beam(.12, 1.25, 13).rotZ(Math.PI / 2).add(beam(.12, 1.25, 13).rotZ(-Math.PI / 2)), mat: bm, pos: [L[0], .53, L[1]], reflect: false });
    /* pier: deck, bollards, lamp posts, nets with glass floats */
    for (let i = 0; i < 30; i++) k.put(wd, G.box(.56, .1, 1.9, .015, 1), [-8.8 + i * .605, -.72, -4.2], { c: i % 3 ? '#6b5644' : '#5a4738', noref: true });
    for (const x of [-7.4, -3.7, -1.25, 1.25, 3.7, 7.4]) { k.put(wd, G.cyl(.15, .17, 2.1, 12, .03), [x, -.55, -5.15], { c: '#4d3c30' }); k.put(W, G.cyl(.19, .19, .08, 12, .02), [x, .52, -5.15], { c: '#e8e2d2' }); }
    const rope = [[-7.4, -3.7], [-3.7, -1.25], [-1.25, 1.25], [1.25, 3.7], [3.7, 7.4]]; for (const [a, b] of rope) k.put(wd, G.tube(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [TF.lerp(a, b, t), .36 - Math.sin(t * Math.PI) * .3, -5.12]; }), .04, 6), [0, 0, 0], { c: '#c9ad78' });
    const warm = glow(2, { emit: '#ffb85a', glow: 3.2 }, [.1]);
    for (const s of [-1, 1]) { k.put(W, G.cyl(.05, .07, 3.4, 10), [s * 5.25, .7, -4.75], { c: '#20303a' }); k.put(W, G.tube([[s * 5.25, 2.35, -4.75], [s * 5.15, 2.5, -4.75], [s * 4.85, 2.5, -4.75], [s * 4.72, 2.3, -4.75]], .035, 7), [0, 0, 0], { c: '#20303a' }); k.put(W, G.lathe([[.3, 0], [.24, .1], [.07, .2], [0, .24]], 18), [s * 4.72, 2.08, -4.75], { c: '#2f7a72' }); k.put(warm, G.sphere(.13, 14, 10), [s * 4.72, 2.05, -4.75]);
      for (const [dx, y, r, c] of [[1.25, .35, .3, '#3f9c8a'], [1.75, .3, .25, '#4aa8c0'], [1.5, .72, .24, '#5fb890'], [2.2, .42, .32, '#3d8aa0'], [1.95, .82, .22, '#e0813a']]) k.put(W, G.sphere(r, 16, 12), [s * (4.75 + dx), y - .25, -4.5], { c }); }
    /* big-catch flags */
    const flag = TF.canvasTex(512, 384, (c, w, h) => { c.fillStyle = '#f7efdc'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b7f8c'; c.fillRect(0, 0, w, h); c.fillStyle = '#f4b63c'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc((i + .5) * w / 9, 0, w / 18, 0, Math.PI); c.fill(); } c.fillStyle = '#ef7d5a'; c.beginPath(); c.ellipse(w * .5, h * .42, 196, 112, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(w * .84, h * .42); c.lineTo(w * .99, h * .2); c.lineTo(w * .99, h * .64); c.fill(); for (let L = 0; L < 3; L++) { c.fillStyle = ['#2f8fc4', '#1a5fa0', '#0d2f62'][L]; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 4) c.lineTo(x, h * (.72 + L * .09) - Math.abs(Math.sin(x * .02 + L * 1.1)) * 34); c.lineTo(w, h); c.fill(); } c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.lineWidth = 22; c.font = `900 170px ${MINCHO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText('大漁', w / 2, h * .42); c.fillStyle = '#10204a'; c.fillText('大漁', w / 2, h * .42); });
    const fm = move(1, { map: flag, rough: .85, sss: .5, double: true, emit: '#0a0a0c', glow: 1 }, [.10, 2.6]); for (const s of [-1, 1]) { k.put(wd, G.cyl(.045, .05, 5, 8), [s * 7.75, .8, -5.55], { c: '#c8a060' }); k.put(fm, panel(2.0, 1.55, [0, 0, 1, 1], 16, 6), [s * 6.72, 1.42, -5.5]); }
    /* festoon bulbs: one line in view, two above for the reflection */
    const fb = [], line = (y, z, n, sag, w) => { for (let i = 0; i <= n; i++) { const t = i / n, u = (t * 3) % 1; fb.push({ pos: [(t - .5) * w, y - Math.sin(u * Math.PI) * sag, z], tint: TF.lin(['#ffc56a', '#ffc56a', '#ff8a4a'][i % 3]).concat(1) }); } }; line(2.42, -4.55, 27, .42, 13); line(3.7, -3.6, 21, .4, 11); line(4.5, -2.2, 17, .4, 10); k.node({ geo: G.sphere(.075, 10, 8).scale(1, 1.25, 1), mat: glow(2, { emit: '#ffffff', glow: 4.2 }, [.18]), list: fb });
    for (let j = 0; j < 3; j++) k.put(W, G.tube(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [(-6.5 + j * 13 / 3) + t * 13 / 3, 2.5 - Math.sin(t * Math.PI) * .42, -4.55]; }), .014, 5), [0, 0, 0], { c: '#111820' });
    k.node({ geo: panel(44, 3.4), pos: [0, -.6, -19], mat: move(6, { color: '#6fb8d8', unlit: true, blend: 'add', alpha: .07 }), reflect: false });
    k.tick = (dt, t, mo) => { k.boats.forEach((b, i) => { b.pos[1] = -1.32 + Math.sin(t * .9 + i * 2) * .07 * mo; b.rot[2] = Math.sin(t * .7 + i * 1.3) * .045 * mo; b.rot[0] = Math.sin(t * .8 + i) * .03 * mo; b.pos[0] = boats[i][0] + Math.sin(t * .05 + i * 2) * .5; }); k.sweep.rot[1] = t * .42; };
  } };

/* ---- 4. SKYLINE: rooftop over a glittering violet city ---- */
V.skyline = { name: 'Skyline Rooftop', jp: '天空',
  counter: { color: '#17161c', p: [2, 0, 1.15], p2: '#e8b860', rough: .12, coat: 1 }, trim: '#8f93a6', refl: [1.0, .97, 1.12], reflK: 1.12,
  light: { keyColor: [1, .90, .80], keyPower: 2.15, sky: [.24, .20, .44], ground: [.18, .10, .20], envTop: [.05, .035, .12], envHor: [.24, .10, .30], envBot: [.02, .015, .035], envLamp: [1.3, 1.0, 1.4], fill: [0.61, 0.57, 0.76], fog: [.17, .055, .22], fogStart: 60, clear: [.05, .018, .085] },
  lamps: [{ pos: [-3.4, 2.1, -3.1], color: '#ffa8d8', power: 2.1, radius: 6 }, { pos: [3.4, 2.1, -3.1], color: '#9fc4ff', power: 2.1, radius: 6 }, { pos: [-4.6, .9, -4.6], color: '#ff4fa8', power: 4, radius: 5 }, { pos: [4.6, .9, -4.6], color: '#4f8bff', power: 5, radius: 5 }, { pos: [0, 3.0, .2], color: '#ffd0a0', power: 1.2, radius: 6 }],
  post: { bloom: .62, exposure: 1.12, vignette: .40, sat: 1.12, contrast: 1.06, dof: .32, tint: [1, .98, 1.03] },
  build(k) {
    /* sky: a violet dusk band placed where the camera actually looks */
    k.node({ geo: panel(110, 26), pos: [0, -9.5, -54], mat: glow(1, { emit: '#ffffff', glow: 1.25, map: sky(1024, 512, (c, w, h) => { const g = c.createLinearGradient(0, h * .30, 0, h * .85); g.addColorStop(0, '#1a1150'); g.addColorStop(.32, '#5a2690'); g.addColorStop(.62, '#d04a9a'); g.addColorStop(.85, '#ff9a72'); g.addColorStop(1, '#8a3a7a'); c.fillStyle = '#120c3c'; c.fillRect(0, 0, w, h); c.fillStyle = g; c.fillRect(0, h * .30, w, h); const r = TF.rng(2); c.fillStyle = '#fff'; for (let i = 0; i < 240; i++) { c.globalAlpha = r() * .9; const s = 1 + r() * 1.6; c.fillRect(r() * w, r() * h * .45, s, s); } c.globalAlpha = 1; }) }) });
    /* towers: tops are tuned to the camera's downward band */
    const r = TF.rng(77), L = [], acc = ['#ff4fb0', '#38d6ff', '#ffb040', '#8a6bff', '#ff5a4a'], add = (x, z, w, d, top) => L.push({ pos: [x, top - 9, z], scale: [w, 18, d], tint: TF.lin(acc[Math.floor(r() * 5)]).concat(r()) });
    const row = (n, z, half, w0, w1, a0, a1) => { for (let i = 0; i < n; i++) { const x = (i + .5 + r.range(-.3, .3)) / n * 2 - 1, zz = z + r.range(-1.2, 1.2), D = 4.75 - zz; add(x * half, zz, r.range(w0, w1), r.range(w0, w1), 3.55 - D * r.range(a0, a1)); } };
    row(26, -46, 40, 2.2, 4.2, .15, .25); row(22, -36, 31, 2, 3.6, .15, .27); row(18, -27, 24, 1.7, 3, .16, .30); row(13, -19.5, 17, 1.5, 2.6, .17, .33);
    for (const [x, z, w, a] of [[-9.5, -14, 2.4, .13], [-7.0, -15, 1.7, .2], [8.2, -14, 2.2, .15], [10.8, -15, 2.4, .11], [5.7, -16, 1.5, .23], [-4.6, -17.5, 1.5, .255]]) add(x, z, w, w, 3.55 - (4.75 - z) * a);
    k.node({ geo: G.box(1, 1, 1), mat: TF.mat({ pat: 'set_city', emit: '#ffffff', color: '#2a1c4e', unlit: true, shadow: false, p: [0, .42, .24, 0], p2: [1.75, 2.6, 0, .020] }), list: L });
    /* elevated expressway snaking through */
    const road = new G.Geo(), N = 60; for (let i = 0; i <= N; i++) { const t = i / N, x = TF.lerp(-26, 26, t), z = -22 - Math.sin(t * 5.2) * 4.5, y = -2.75 + Math.sin(t * 5.2) * .5; for (const s of [0, 1]) road.v([x, y - (s ? 0 : .32), z + (s ? -.75 : .75)], [0, 1, 0], t, s); } for (let i = 0; i < N; i++) { const a = i * 2; road.quad(a, a + 2, a + 3, a + 1); }
    k.node({ geo: road, mat: TF.mat({ pat: 'set_city', emit: '#ffffff', color: '#241a38', unlit: true, double: true, shadow: false, p: [1, 34, 1.5, 0], p2: [4.2, 0, 0, .016] }), reflect: false });
    /* landmark: twin-ring sky needle, plus aircraft lights */
    const T = [-1.75, -24.5], lt = glow(2, { emit: '#ffffff', glow: 2.6 }, [.06]), mt = world({ rough: .5 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; k.put(lt, G.tube(Array.from({ length: 12 }, (_, j) => { const t = j / 11, q = 1.05 * Math.pow(1 - t, 1.9) + .05; return [T[0] + Math.cos(a + t * 1.2) * q, -8 + t * 7.6, T[1] + Math.sin(a + t * 1.2) * q]; }), .045, 5).color(p => TF.mixHex('#ff3f8f', '#ffd06a', TF.clamp((p[1] + 6) / 5)))); }
    k.put(lt, G.torus(.62, .055, 32, 6), [T[0], -3.4, T[1]], { c: '#5fe6ff' }); k.put(lt, G.torus(.40, .05, 28, 6), [T[0], -2.35, T[1]], { c: '#5fe6ff' }); k.put(lt, G.cyl(.01, .05, 1.0, 6), [T[0], .0, T[1]], { c: '#ffffff' });
    k.red = k.node({ geo: G.sphere(.11, 8, 6), mat: glow(2, { emit: '#ff2418', glow: 5 }), list: L.filter((b, i) => i % 5 === 0).slice(0, 18).map(b => ({ pos: [b.pos[0], b.pos[1] + 9.12, b.pos[2]] })).concat([{ pos: [T[0], .55, T[1]], scale: 1.1 }]) });
    /* airship with a lit board */
    const at = atlas(512, [['m', 480, 100, (c, w, h) => { c.fillStyle = '#1a0610'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffcf5a'; txt(c, '今夜も鉄板焼', w / 2, h / 2 + 2, 72, GOTHIC, 900); }], ['sora', 230, 230, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); neon(c, '#ffb45a', () => { c.beginPath(); c.arc(w / 2, h / 2, 100, .35, 6.0); }, 8); neonText(c, '空', w / 2, h / 2 + 4, 120, '#ff5fa8'); }], ['hi', 230, 230, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); neon(c, '#38d6ff', () => { c.beginPath(); c.arc(w / 2, h / 2, 100, 2.2, 7.9); }, 8); neonText(c, '炎', w / 2, h / 2 + 4, 120, '#ff7a2a'); }]]), nm = glow(1, { map: at.tex, emit: '#ffffff', glow: 2.6 }, [1]);
    const ship = new Kit('ship'); ship.put(mt, G.sphere(1, 24, 14).scale(1.7, .52, .52), [0, 0, 0], { c: '#cfc4e8' }); ship.put(nm, panel(2.1, .44, at.uv('m')), [0, -.02, .54], { a: .2 }); for (const a of [0, 1, 2, 3]) ship.put(mt, G.box(.5, .5, .04, .015, 1).move(0, .38, 0).rotX(a * Math.PI / 2 + .78), [-1.45, 0, 0], { c: '#ff5f9e' }); ship.put(mt, G.box(.6, .16, .24, .05, 2), [.1, -.58, 0], { c: '#6a5a90' }); ship.done(); k.root.add(ship.root); ship.glows.forEach(g => k.reg(g.m));
    /* parapet, glass rail with light strips, planters, round neon on slim frames */
    const st = world({ p: [0, 4, .3, 0], rough: .5 }), strip = glow(2, { emit: '#ffffff', glow: 2.6 }); k.put(st, G.box(20, .7, .3, .03, 2), [0, -.55, -5.05], { c: '#2a2438' }); k.put(strip, G.box(20, .035, .03), [0, -.17, -4.89], { c: '#ff4fa8' });
    for (let i = -5; i <= 5; i++) k.put(st, G.box(.05, 1.0, .06, .01, 1), [i * 1.8, .3, -5.05], { c: '#8a86a0' }); k.put(st, G.box(20, .05, .1, .02, 2), [0, .80, -5.05], { c: '#b8b4cc' }); k.put(strip, G.box(20, .018, .02), [0, .77, -4.99], { c: '#8fd8ff' });
    k.node({ geo: panel(20, .95), pos: [0, .3, -5.05], mat: TF.mat({ color: '#8fb8ff', rough: .08, coat: .6, alpha: .10, blend: 'alpha' }), reflect: false });
    const leaf = move(0, { color: '#ffffff', rough: .6, sss: .5 }, [.03]); for (const s of [-1, 1]) { k.put(st, G.box(1.7, .5, .5, .05, 3), [s * 6.0, -.1, -4.55], { c: '#3a3248' }); for (let i = 0; i < 5; i++) k.put(leaf, G.sphere(.34, 14, 10).noise(.09, 5, i + s), [s * (5.35 + i * .33), .32 + (i % 2) * .1, -4.55], { c: i % 2 ? '#2f7a52' : '#3f8f4c', a: .6 });
      k.put(st, G.torus(.63, .03, 40, 8).rotX(Math.PI / 2), [s * 5.7, 1.42, -4.95], { c: '#19141f' }); k.put(st, G.cyl(.03, .03, 1.2, 8), [s * 5.7, .3, -4.98], { c: '#19141f' }); k.put(nm, panel(1.2, 1.2, at.uv(s < 0 ? 'hi' : 'sora')), [s * 5.7, 1.42, -4.9], { a: .3 }); }
    k.node({ geo: G.sphere(.03, 6, 4), mat: glow(2, { emit: '#ffd9a0', glow: 4 }, [.7]), list: spread(60, 6, r => ({ pos: [(r() < .5 ? -1 : 1) * r.range(5.1, 6.9), r.range(.15, .72), -4.25 + r.range(-.08, .05)] })) });
    /* pergola lights: slim gold pendants for the steel */
    k.node({ geo: lantern(.2, .5, .5, 14), mat: glow(0, { emit: '#ffc890', glow: 2.6 }, [6, .05, .03]), list: [-4.6, -2.8, -1, 1, 2.8, 4.6].map((x, i) => ({ pos: [x, 3.2 + (i % 2) * .25, -3.6] })).concat([-3.6, -1.2, 1.2, 3.6].map((x, i) => ({ pos: [x, 4.2, -2.3], tint: TF.lin(i % 2 ? '#ff8fd0' : '#9fd0ff').concat(1) }))) });
    const bm = move(5, { color: '#b8a8ff', unlit: true, blend: 'add', alpha: .16, double: true }); k.beams = [[-10, -30], [9, -34]].map(([x, z]) => k.node({ geo: beam(.12, .9, 14).rotX(Math.PI), pos: [x, -9, z], mat: bm, reflect: false }));
    k.tick = (dt, t, mo) => { ship.root.pos = [((t * .22 + 9) % 26) - 13, .62 + Math.sin(t * .4) * .06, -18.2]; k.red.visible = TF.opt.flash || (t % 1.6) < .9; k.beams.forEach((b, i) => { b.rot[2] = Math.sin(t * .25 + i * 2) * .5; }); };
  } };

/* ---- 5. PALACE: the televised final. Gold fan, velvet, a full house ---- */
V.palace = { name: 'Golden Palace', jp: '決勝の舞台',
  counter: { color: '#5a0606', p: [0, .8, 1.1], p2: '#f0b84a', rough: .12, coat: 1 }, trim: '#e0ae4e', refl: [1.12, 1.0, .82], reflK: 1.1,
  light: { keyColor: [1, .89, .70], keyPower: 2.25, sky: [.36, .24, .18], ground: [.26, .10, .06], envTop: [.09, .04, .025], envHor: [.30, .13, .05], envBot: [.04, .015, .01], envLamp: [2.2, 1.5, .8], fill: [0.68, 0.57, 0.51], fog: [.06, .018, .010], fogStart: 14, clear: [.07, .012, .009] },
  lamps: [{ pos: [-3.3, 2.2, -3.0], color: '#ffc06a', power: 2.2, radius: 6 }, { pos: [3.3, 2.2, -3.0], color: '#ffc06a', power: 2.2, radius: 6 }, { pos: [0, 1.6, -7.4], color: '#ffb84a', power: 12, radius: 7 }, { pos: [-5.4, 2.4, -5.9], color: '#ff7a3a', power: 5, radius: 6 }, { pos: [5.4, 2.4, -5.9], color: '#ff7a3a', power: 5, radius: 6 }],
  post: { bloom: .55, exposure: 1.08, vignette: .42, sat: 1.1, contrast: 1.07, dof: .4, tint: [1.02, 1, .96] },
  build(k) {
    const W = world({ rough: .5, p: [0, 2, .2, 0] }), gold = TF.mat({ pat: 'set_world', color: '#ffbe4a', metal: .85, rough: .3, p: [0, 6, .25, 0], emit: '#5a2a04', glow: .8 }), lac = world({ color: '#ffffff', rough: .18, coat: 1, p: [0, 2, .15, 0] });
    /* back wall: dark red lattice */
    k.put(W, panel(30, 10), [0, 1, -10.4], { c: '#4a0d0c' }); for (let i = -14; i <= 14; i++) k.put(lac, G.box(.06, 10, .06), [i * 1.0, 1, -10.3], { c: '#7a1410' }); for (let i = 0; i < 9; i++) k.put(lac, G.box(30, .06, .06), [0, -2 + i * .8, -10.3], { c: '#7a1410' });
    /* the giant pleated fan */
    const fan = new G.Geo(), n = 26, R0 = .7, R1 = 3.75, A = 2.75; for (let i = 0; i < n; i++) { const pt = (j, r) => { const a = Math.PI / 2 + A / 2 - j / n * A, z = (j % 2 ? .16 : 0) * r / R1; return [Math.cos(a) * r, Math.sin(a) * r, z]; }, a = pt(i, R0), b = pt(i + 1, R0), c = pt(i + 1, R1), d = pt(i, R1), nn = TF.v.norm(TF.v.cross(TF.v.sub(b, a), TF.v.sub(d, a))), uv = p => [p[0] / (R1 * 2) + .5, (p[1] + .8) / (R1 + .8)]; const q = [a, b, c, d].map(p => fan.v(p, nn, ...uv(p))); fan.quad(...q); } fan.fixWinding();
    const ft = TF.canvasTex(1024, 620, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffd873'); g.addColorStop(.6, '#f2ac34'); g.addColorStop(1, '#b86a14'); c.fillStyle = g; c.fillRect(0, 0, w, h); const r = TF.rng(6); for (let i = 0; i < 260; i++) { c.fillStyle = r() < .5 ? 'rgba(255,240,180,.25)' : 'rgba(150,80,10,.14)'; c.fillRect(r() * w, r() * h, 30, 30); } c.fillStyle = '#d3201a'; c.beginPath(); c.arc(w * .5, h * .33, 140, 0, 7); c.fill(); c.strokeStyle = '#fff3cf'; c.lineWidth = 7; c.beginPath(); c.arc(w * .5, h * .33, 156, 0, 7); c.stroke(); c.fillStyle = '#fff1c4'; txt(c, '炎', w * .5, h * .34, 200, MINCHO, 900);
      const cloud = (x, y, s, col) => { c.fillStyle = col; for (const [a, b, q] of [[0, 0, 40], [-46, 12, 30], [48, 10, 32], [-86, 22, 18], [92, 20, 20]]) { c.beginPath(); c.arc(x + a * s, y + b * s, q * s, 0, 7); c.fill(); } c.fillRect(x - 100 * s, y + 18 * s, 205 * s, 20 * s); }; cloud(190, 250, 1.15, '#fff6df'); cloud(840, 230, 1.15, '#fff6df'); cloud(290, 380, .8, '#c23a22'); cloud(740, 380, .8, '#c23a22'); });
    k.node({ geo: fan, pos: [0, -1.35, -8.9], mat: TF.mat({ pat: 'set_glow', map: ft, color: '#ffffff', emit: '#ffd9a0', glow: 1.25, double: true, rough: .4, p: [1, 0, 0, 0] }) }); for (let i = 0; i <= n; i += 2) { const a = Math.PI / 2 + A / 2 - i / n * A; k.put(gold, G.box(R1 + .12, .045, .06).move(R1 / 2, 0, 0), [0, -1.35, -8.84], { r: [0, 0, a] }); }
    k.put(gold, G.tube(Array.from({ length: 40 }, (_, i) => { const a = Math.PI / 2 + A / 2 - i / 39 * A; return [Math.cos(a) * (R1 + .05), Math.sin(a) * (R1 + .05), 0]; }), .07, 7), [0, -1.35, -8.8]);
    /* columns, curtains, valance */
    for (const s of [-1, 1]) { k.put(lac, G.cyl(.34, .36, 9, 24), [s * 4.55, .8, -7.6], { c: '#b0140f' }); for (const y of [.2, 1.55]) k.put(gold, G.cyl(.40, .40, .16, 24, .04), [s * 4.55, y, -7.6]); k.put(gold, G.lathe([[.36, 0], [.42, .1], [.6, .34], [.62, .42], [.36, .42]], 24), [s * 4.55, 1.85, -7.6]); }
    const pleat = (w, h, n, amp) => panel(w, h, [0, 0, 1, 1], n * 6, 6).warp(p => { const t = (p[1] / h + .5), pinch = 1 - .18 * Math.exp(-Math.pow((t - .32) * 5, 2)); return [p[0] * pinch, p[1], Math.sin(p[0] / w * n * TAU) * amp]; }); const vel = move(1, { color: '#ffffff', rough: .75, sss: .25, rim: .5, double: true }, [.025, 1.4]);
    for (const s of [-1, 1]) { k.put(vel, pleat(4.6, 7.4, 9, .16), [s * 7.35, .6, -7.1], { c: '#a80f14' }); k.put(gold, G.tube([[s * 5.25, .02, -6.95], [s * 6.2, -.2, -6.75], [s * 7.4, -.28, -6.72], [s * 8.6, -.2, -6.75]], .07, 8)); }
    for (let i = 0; i < 7; i++) { const x = (i - 3) * 2.55, g = panel(2.6, .85, [0, 0, 1, 1], 18, 7).warp(p => { const u = p[0] / 1.3, v = .5 - p[1] / .85; return [p[0], p[1] + v * .42 * (u * u - .4), Math.sin(v * 13) * .06 + (1 - u * u) * v * .25]; }); k.put(vel, g, [x, 2.45, -6.5], { c: '#b91218' }); k.put(gold, G.tube(Array.from({ length: 15 }, (_, j) => { const u = j / 7 - 1; return [x + u * 1.3, 2.45 - .425 + .42 * (u * u - .4), -6.5 + (1 - u * u) * .25 + .03]; }), .04, 6)); }
    /* banners */
    const ban = (s, px) => (c, w, h) => { c.fillStyle = '#f4d58a'; c.fillRect(0, 0, w, h); c.fillStyle = '#8a0d0a'; c.fillRect(0, 0, w, 22); c.fillRect(0, h - 22, w, 22); vText(s, c, w, h - 60, (ch, x, y) => txt(c, ch, x, y + 30, px, MINCHO, 900)); };
    const at = atlas(512, [['a', 150, 480, ban('決勝', 128)], ['b', 150, 480, ban('鉄板焼', 120)]]), bn = glow(1, { map: at.tex, emit: '#ffe0b0', glow: 1.15 }); k.put(bn, panel(.72, 2.2, at.uv('a')), [-5.75, 1.15, -6.35], { a: .1 }); k.put(bn, panel(.72, 2.2, at.uv('b')), [5.75, 1.15, -6.35], { a: .1 });
    /* full house with light sticks */
    const bust = G.lathe([[.0, -.75], [.34, -.72], [.36, -.35], [.27, -.12], [.11, -.03], [.1, .04], [.17, .12], [.19, .23], [.15, .36], [0, .42]], 10), mP = move(4, { color: '#ffffff', rough: .8, p2: [1.1, .36, .10, 0] }, [2.6, .07]), seats = [], sticks = [], r = TF.rng(31), sc = ['#ffcf4a', '#ff5a3a', '#ffcf4a', '#ff9ad0']; for (let row = 0; row < 4; row++) { const z = -4.7 - row * .72, m = 13 + row * 2, w = 6.3 + row * .75; for (let i = 0; i < m; i++) { const x = ((i + (row % 2) * .5) / (m - 1) * 2 - 1) * w + r.range(-.12, .12), y = -.52 + row * .09 + r.range(-.06, .06); seats.push({ pos: [x, y, z], scale: r.range(.92, 1.08), tint: TF.lin(TF.mixHex('#2a0c10', '#0e0508', r())).concat(1) }); if (r() < .52) sticks.push({ pos: [x + .26, y + .12, z + .1], tint: TF.lin(sc[Math.floor(r() * 4)]).concat(1), rot: [0, 0, r.range(-.2, .2)] }); } }
    k.node({ geo: bust, mat: mP, list: seats, reflect: false }); k.node({ geo: G.capsule(.03, .34, 8, 3).move(0, .22, 0).color('#ffffff').add(G.capsule(.034, .1, 8, 3).color('#1a1010')), mat: glow(4, { emit: '#ffffff', glow: 3.2 }, [3.4, 0, .45]), list: sticks });
    /* spotlights and TV cameras */
    const bm = move(5, { color: '#ffd89a', unlit: true, blend: 'add', alpha: .20, double: true }, [1]); k.beams = [-6.4, -3.2, 3.2, 6.4].map(x => k.node({ geo: beam(.1, 1.0, 7), pos: [x, 4.4, -8], mat: bm, reflect: false }));
    const tally = glow(2, { emit: '#ff1c10', glow: 5 }); for (const s of [-1, 1]) { const p = [s * 5.15, 0, -4.35], P = (g, o, c, m = lac) => k.put(m, g, [p[0] + o[0], p[1] + o[1], p[2] + o[2]], { c, r: [0, -s * .5, 0] }); P(G.box(.42, .42, .72, .05, 3), [0, .62, 0], '#24222a'); P(G.cyl(.16, .19, .36, 18, .02).rotX(Math.PI / 2), [-s * .25, .62, .46], '#141318'); P(G.cyl(.13, .13, .02, 18).rotX(Math.PI / 2), [-s * .345, .62, .64], '#3a5f8a'); P(G.sphere(.045, 8, 6), [0, .88, .1], '#fff', tally); P(G.cyl(.06, .08, 1.4, 10), [0, -.3, 0], '#141318'); }
    /* chandelier lanterns: a few in view, a blaze above for the steel */
    k.node({ geo: lantern(.26, .52, .6, 16), mat: glow(0, { map: lampTex('祭', '#ffffff', '#a01008', '#7a0a06'), emit: '#ffbe5a', glow: 2.2 }, [9, .06, .03]), list: [[-3.45, 1.72, -5.6], [3.45, 1.72, -5.6], [-7.2, 1.7, -5.4], [7.2, 1.7, -5.4]].map(p => ({ pos: p })).concat([-5, -3.6, -2.2, -.75, .75, 2.2, 3.6, 5].map((x, i) => ({ pos: [x, 3.2 + (i % 2) * .2, -3.8], scale: 1.15 })), [-3.6, -1.8, 0, 1.8, 3.6].map(x => ({ pos: [x, 4.2, -2.4], scale: 1.3 }))) });
    k.node({ geo: panel(.2, .2), mat: move(3, { color: '#ffcf6a', unlit: true, blend: 'add', alpha: 1.1, double: true }, [.5, .6, 1]), reflect: false, list: spread(46, 12, r => ({ pos: [r.range(-6.5, 6.5), r.range(.4, 2.4), r.range(-7, -3.9)], tint: [1, 1, 1, r()], scale: r.range(.4, 1) })) });
    k.tick = (dt, t, mo) => { k.beams.forEach((b, i) => { b.rot[2] = Math.sin(t * .55 + i * 1.7) * .38 * mo + (i < 2 ? .25 : -.25); b.rot[0] = -.12 + Math.sin(t * .4 + i) * .1; }); if (!TF.opt.flash && Math.random() < dt * (1.2 + swell * 14)) { const p = TF.pick(seats).pos; TF.puff({ pos: [p[0], p[1] + .25, p[2] + .3], size: .34, size2: .5, life: .22, color: '#ffffff', shape: 6, add: true, glow: 4, rot: 0, fadeIn: 0 }); } };
  } };

/* ---- 6. DOJO: moonlight through paper, one brush circle ---- */
V.dojo = { name: 'After-hours Dojo', jp: '道場',
  counter: { color: '#4a2a18', p: [1, 0, .7], p2: '#b98d50', rough: .34, coat: .6 }, trim: '#8d929c', refl: [.95, 1.0, 1.12], reflK: 1.0,
  light: { keyColor: [1, .89, .74], keyPower: 2.15, sky: [.20, .26, .40], ground: [.16, .11, .08], envTop: [.02, .03, .055], envHor: [.10, .14, .24], envBot: [.03, .022, .02], envLamp: [1.0, 1.15, 1.6], fill: [0.59, 0.61, 0.73], fog: [.012, .02, .04], fogStart: 14, clear: [.022, .026, .042] },
  lamps: [{ pos: [-3.5, 1.9, -3.0], color: '#ffb566', power: 2.1, radius: 6, flicker: .06 }, { pos: [3.5, 1.9, -3.0], color: '#ffb566', power: 2.1, radius: 6, flicker: .06 }, { pos: [-4.7, .9, -4.6], color: '#ff9f48', power: 6, radius: 5, flicker: .1 }, { pos: [4.7, .9, -4.6], color: '#ff9f48', power: 6, radius: 5, flicker: .1 }, { pos: [1.2, 1.6, -5.4], color: '#9cc4ff', power: 5, radius: 6 }],
  post: { bloom: .5, exposure: 1.12, vignette: .42, sat: 1.06, contrast: 1.06, dof: .3, tint: [.99, 1, 1.03] },
  build(k) {
    const wd = world({ p: [1, 1.6, .3, 0], rough: .42, coat: .35 }), pl = world({ p: [0, 3, .22, 0], rough: .95 }), Z = -6.7, dark = '#3a2217';
    /* garden and moon behind the open screen */
    k.node({ geo: panel(9, 7), pos: [2.6, .4, -11], mat: glow(1, { emit: '#ffffff', glow: 1.15, map: sky(512, 400, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d2350'); g.addColorStop(.6, '#2a5a94'); g.addColorStop(1, '#0c1c30'); c.fillStyle = g; c.fillRect(0, 0, w, h); radial(c, w * .60, h * .41, 150, 'rgba(230,242,255,.8)', 'rgba(90,140,220,0)'); c.fillStyle = '#fffbe8'; c.beginPath(); c.arc(w * .60, h * .41, 40, 0, 7); c.fill(); c.strokeStyle = '#07142a'; const r = TF.rng(9); for (let i = 0; i < 15; i++) { const x = r() * w; c.lineWidth = 4 + r() * 7; c.beginPath(); c.moveTo(x, h); c.lineTo(x + (r() - .5) * 60, 0); c.stroke(); } c.fillStyle = '#07142a'; for (let i = 0; i < 90; i++) { c.save(); c.translate(r() * w, r() * h * .8); c.rotate(.7 + r()); c.beginPath(); c.ellipse(0, 0, 20, 3.5, 0, 0, 7); c.fill(); c.restore(); } }) }) });
    /* shoji wall: seven panels, one slid aside */
    const paper = glow(3, { emit: '#9dbcf0', glow: 1.05 }, [4, 6]), pw = 1.28; for (let i = 0; i < 7; i++) { const x = -4.48 + i * pw + pw / 2; if (i === 5) continue; const z = Z + (i % 2 ? .06 : 0); k.put(paper, panel(pw - .08, 3.6), [x, .55, z], { c: '#ffffff' }); for (const s of [-1, 1]) k.put(wd, G.box(.07, 3.8, .07, .01, 1), [x + s * (pw / 2 - .035), .55, z + .02], { c: dark }); k.put(wd, G.box(pw, .55, .06, .01, 1), [x, -1.0, z + .03], { c: '#5a3520' }); }
    for (const x of [-4.55, 4.55]) k.put(wd, G.box(.3, 6, .3, .03, 2), [x, 1, Z + .1], { c: '#4a2c1c' }); k.put(wd, G.box(22, .22, .26, .03, 2), [0, 2.08, Z + .16], { c: '#4a2c1c' }); k.put(wd, G.box(22, .1, .2, .02, 2), [0, -1.28, Z + .12], { c: dark }); for (const s of [-1, 1]) k.put(pl, G.box(7, 6, .1), [s * 8.1, 1, Z], { c: '#8b7f70' });
    /* brush circle framed on the paper, hanging scrolls on plaster */
    const at = TF.canvasTex(1024, 1024, (c, w, h) => { c.fillStyle = '#f6efdf'; c.fillRect(0, 0, w, h); c.save(); c.translate(256, 256); const r = TF.rng(14); for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(18,14,16,${.10 + r() * .4})`; c.lineWidth = 1.5 + r() * 5; const R = 158 + (r() - .5) * 58, a = -1.1 + r() * .25; c.beginPath(); c.arc((r() - .5) * 6, (r() - .5) * 6, R, a, a + 5.2 + r() * .75); c.stroke(); } c.fillStyle = '#120e10'; txt(c, '炎', 0, 6, 180, MINCHO, 900); c.fillStyle = '#c22a1c'; c.fillRect(150, 178, 44, 44); c.restore(); const scroll = (x, s, px) => { c.fillStyle = '#31506a'; c.fillRect(x, 0, 230, 1024); c.fillStyle = '#c8a050'; c.fillRect(x + 22, 130, 186, 764); c.fillStyle = '#f8f1e0'; c.fillRect(x + 28, 136, 174, 752); c.fillStyle = '#15100f'; const n = [...s]; n.forEach((ch, i) => txt(c, ch, x + 115, 136 + 752 * (i + .5) / n.length, px, MINCHO, 900)); c.fillStyle = '#c22a1c'; c.fillRect(x + 158, 836, 34, 34); }; scroll(530, '一期一会', 158); scroll(780, '道', 190); });
    const sc = TF.mat({ pat: 'map', map: at, rough: .9, color: '#ffffff', emit: '#20242e', glow: .6 }); k.put(sc, panel(1.75, 1.75, [0, .5, .5, 1]), [-2.0, .98, Z + .22]); for (const [x, y, a, b] of [[-2.0, 1.89, 1.9, .07], [-2.0, .07, 1.9, .07], [-2.91, .98, .07, 1.9], [-1.09, .98, .07, 1.9]]) k.put(wd, G.box(a, b, .08, .015, 2), [x, y, Z + .23], { c: '#1c100b' });
    k.put(sc, panel(.72, 2.5, [530 / 1024, 0, 760 / 1024, 1]), [-6.1, 1.0, Z + .1]); k.put(sc, panel(.72, 2.5, [780 / 1024, 0, 1010 / 1024, 1]), [7.0, 1.0, Z + .1]); for (const x of [-6.1, 7.0]) for (const y of [-.27, 2.27]) k.put(wd, G.cyl(.05, .05, .86, 10).rotZ(Math.PI / 2), [x, y, Z + .12], { c: '#1c100b' });
    /* rack of practice spatulas */
    k.put(wd, G.box(1.5, .09, .16, .02, 2), [-7.7, .5, Z + .16], { c: dark }); k.put(wd, G.box(1.5, .09, .16, .02, 2), [-7.7, 1.45, Z + .16], { c: dark }); for (let i = 0; i < 5; i++) { k.put(wd, G.cyl(.03, .035, 1.0, 8), [-8.25 + i * .28, .85, Z + .26], { c: '#b98a54' }); k.put(wd, G.box(.2, .3, .03, .012, 2), [-8.25 + i * .28, 1.46, Z + .26], { c: '#cfa268' }); }
    /* taiko on its stand */
    const D = [5.55, .62, -5.75], tk = (g, p, c, m = wd) => k.put(m, g, [D[0] + p[0], D[1] + p[1], D[2] + p[2]], { c, r: [0, -.35, 0] }); tk(G.lathe([[.68, -.55], [.82, -.25], [.86, 0], [.82, .25], [.68, .55]], 28).rotX(Math.PI / 2), [0, 0, 0], '#8a2416'); tk(G.cyl(.67, .67, .04, 28, .01).rotX(Math.PI / 2).move(0, 0, .56), [0, 0, 0], '#efe0c0', pl); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; tk(G.sphere(.032, 6, 5).move(Math.cos(a) * .7, Math.sin(a) * .7, .52), [0, 0, 0], '#1a1210'); } for (const s of [-1, 1]) tk(G.box(.14, 1.7, .5, .03, 2).move(s * .84, -.55, 0), [0, 0, 0], dark); tk(G.box(1.8, .14, .5, .03, 2).move(0, -1.0, 0), [0, 0, 0], dark);
    const mt = TF.canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#efe0c0'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1210'; for (let i = 0; i < 3; i++) { c.save(); c.translate(w / 2, h / 2); c.rotate(i * TAU / 3); c.beginPath(); c.arc(0, -48, 34, 0, 7); c.fill(); c.beginPath(); c.moveTo(-34, -48); c.quadraticCurveTo(-40, 20, -92, 34); c.quadraticCurveTo(-8, 40, 26, -26); c.fill(); c.restore(); } }); k.node({ geo: panel(.95, .95), pos: [D[0] - .2, D[1], D[2] + .56], rot: [0, -.35, 0], mat: TF.mat({ pat: 'map', map: mt, rough: .8 }) });
    /* the straw dummy wears yesterday's chef hat */
    const straw = world({ p: [1, 6, .4, 0], rough: .95 }), Q = [-5.55, 0, -5.55], dm = (g, p, c, m = straw, r = [0, .2, .04]) => k.put(m, g, [Q[0] + p[0], Q[1] + p[1], Q[2] + p[2]], { c, r }); dm(G.lathe([[.0, -1.1], [.3, -1.1], [.34, -.3], [.40, .2], [.33, .55], [.12, .66], [0, .66]], 16), [0, .15, 0], '#c9a050'); dm(G.sphere(.27, 16, 12), [-.02, 1.05, 0], '#d8b264'); dm(G.capsule(.1, 1.3, 10, 4).rotZ(Math.PI / 2), [0, .5, 0], '#b98f42'); for (const y of [.0, .35]) dm(G.torus(.385 - y * .03, .035, 20, 6), [0, y, 0], '#6b4420'); dm(G.torus(.275, .03, 20, 6), [-.02, 1.13, 0], '#c22a1c'); dm(G.lathe([[.22, 0], [.23, .18], [.33, .26], [.34, .4], [.2, .5], [0, .52]], 16), [-.03, 1.22, 0], '#f7f3ea', pl); for (const s of [-1, 1]) dm(G.sphere(.035, 8, 6), [s * .1 - .01, 1.07, .25], '#15100f', pl);
    /* andon floor lamps, tatami, moonlight */
    const an = glow(2, { emit: '#ffa84e', glow: 1.7 }, [.06]); for (const s of [-1, 1]) { const x = s * 4.35, z = -5.2; for (let a = 0; a < 4; a++) { k.put(an, panel(.52, .92).move(0, 0, .26).rotY(a * Math.PI / 2), [x, .72, z], { c: '#ffffff' }); k.put(wd, G.box(.05, 2.2, .05).move(.27, 0, .27).rotY(a * Math.PI / 2), [x, .15, z], { c: '#1c100b' }); for (const y of [.25, .72, 1.19]) k.put(wd, G.box(.54, .04, .03).move(0, 0, .275).rotY(a * Math.PI / 2), [x, y, z], { c: '#1c100b' }); } }
    for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) { const x = -8 + i * 2, z = -4.1 - j * 1.6; k.put(pl, G.box(1.96, .08, 1.56, .01, 1), [x, -1.3, z], { c: (i + j) % 2 ? '#8f9a62' : '#7f8c56', noref: true }); k.put(pl, G.box(1.96, .085, .08), [x, -1.298, z + .76], { c: '#1e2c22', noref: true }); }
    const bm = move(5, { color: '#a8c8ff', unlit: true, blend: 'add', alpha: .12, double: true }); for (const x of [-3.2, -.6, 2.55, 3.9]) k.node({ geo: beam(.45, .85, 5.2), pos: [x, 2.3, Z + .15], rot: [-1.05, 0, x * -.02], mat: bm, reflect: false });
    /* rafters and paper pendants for the steel */
    for (const z of [-4.6, -3.2]) k.put(wd, G.box(16, .25, .25, .03, 2), [0, 4.6, z], { c: '#2c1a12' }); k.node({ geo: lantern(.26, .8, .5, 14), mat: glow(0, { map: lampTex('道場', '#ffffff', '#1a1210'), emit: '#ffc27a', glow: 1.9 }, [8, .08, .03]), list: [-4.4, -1.5, 1.5, 4.4].map(x => ({ pos: [x, 3.4, -3.7] })).concat([-3, 0, 3].map(x => ({ pos: [x, 4.3, -2.4], tint: TF.lin('#a8c8ff').concat(1) }))) });
    k.node({ geo: panel(.13, .13), mat: move(3, { color: '#cfe0ff', unlit: true, blend: 'add', alpha: .7, double: true }, [.22, .7, .7]), reflect: false, list: spread(70, 8, r => ({ pos: [r.range(-5.5, 5.5), r.range(.1, 2.4), r.range(-6.2, -3.8)], tint: [1, 1, 1, r()], scale: r.range(.35, 1) })) });
  } };

/* =====================================================================  switching, mood and reactions */
const cache = {}, root = TF.node({ name: 'set' }); let cur = null, kit = null, swell = 0, hit = 0, kiai = 0, kiaiOn = false, house = 1, houseTo = 1, lastK = -1, dip = 0, heatTo = .4;
const cp = o => { const r = {}; for (const k in o) r[k] = Array.isArray(o[k]) ? o[k].slice() : o[k]; return r; };
/* key: high behind the chef, so its mirror image lands at z 4.4, well off the steel, and falls evenly on food and faces */
const DEFL = Object.assign(cp(TF.light), { keyPos: [.7, 7, 3.6], keyAt: [0, 0, -.5], keyIn: 30, keyOut: 41 }), DEFP = cp(TF.post); let baseL = null, baseP = null, baseLamp = [];
const show = id => {
  id = V[id] ? id : 'dojo'; if (cur === id) return; if (!shared) { buildShared(); root.add(shared.root); TF.root.add(root); }
  if (kit) kit.root.remove(); const v = V[id]; cur = TF.set.current = id;
  if (!cache[id]) { const k = new Kit(id); v.build(k); k.done(); cache[id] = k; } kit = cache[id]; root.add(kit.root);
  /* counter, trim and the character of the reflection */
  const c = v.counter; mCounter.color = TF.lin(c.color); mCounter.rough = c.rough; mCounter.coat = c.coat; mCounter.p = [c.p[0], c.p[1], c.p[2], 0]; mCounter.p2 = TF.lin(c.p2).concat(0); mTrim.color = TF.lin(v.trim); mGrill.p2 = v.refl.concat(0); mGrill.p[2] = v.reflK;
  baseL = Object.assign(cp(DEFL), cp(v.light)); baseP = Object.assign(cp(DEFP), v.post); Object.assign(TF.light, cp(baseL)); Object.assign(TF.post, cp(baseP));
  baseLamp = v.lamps.map(l => l.power); TF.lamps.length = 0; v.lamps.forEach(l => TF.lamps.push(Object.assign({}, l, { pos: l.pos.slice(), set: true })));
  swell = hit = dip = 0; lastK = -1; TF.hook('venue', { id, name: v.name, jp: v.jp });
};
/* lights answer the show */
const react = (kind, strength = .5) => {
  const s = TF.clamp(strength) * (TF.opt.flash ? .35 : 1);
  if (kind === 'fail') dip = Math.max(dip, .35 * (TF.opt.flash ? .4 : 1)); else if (kind === 'heat') heatTo = Math.max(heatTo, .5 + s * .5); else { hit = Math.max(hit, s); if (kind === 'fire') heatTo = 1; }
};
const A3 = ['keyColor', 'sky', 'ground', 'envTop', 'envHor', 'envBot', 'envLamp', 'fill', 'fog', 'clear'];
const frame = dt => {
  if (!kit) return; const t = TF.gl.time, mo = TF.opt.motion ? .3 : 1, paused = TF.game && TF.game.paused;
  if (!paused) { hit = Math.max(0, hit - dt * 1.7); dip = Math.max(0, dip - dt * 1.4); } swell = TF.damp(swell, hit, hit > swell ? 16 : 5, dt); kiai = TF.damp(kiai, kiaiOn ? 1 : 0, kiaiOn ? 7 : 3, dt); house = TF.damp(house, houseTo, 1.6, dt);
  const st = TF.game && TF.game.S, hot = st && !st.noMeter ? TF.clamp((st.meter - 45) / 55) : 0; heatTo = Math.max(.38 + hot * .32, heatTo - dt * .25); TF.set.heat = TF.damp(TF.set.heat, heatTo, 2.5, dt);
  mGrill.p[0] = TF.set.heat * (1 + kiai * .7) + swell * .25; mGrill.p[1] = TF.set.oil; const eb = 1.1 + TF.set.heat * 1.6 + kiai * 2; mEmber.emit[0] = eb; mEmber.emit[1] = .102 * eb; mEmber.emit[2] = .007 * eb;
  shared.root.scl[0] = GR.fx; mGrill.p[3] = mCounter.p[3] = 1 - GR.fx;
  if (!paused) shared.paw.rot[0] = -.25 + Math.sin(t * 3.2) * .5 * mo;
  if (kit.tick && !paused) kit.tick(dt, t, mo);
  /* back = scenery, face = light on the guests: during kiai the world falls dark but the guests stay readable */
  const back = house * (1 - kiai * .78) * (1 - dip) * (1 + swell * (cur === 'harbor' ? .3 : .75)), face = (1 - kiai * .34) * (1 - dip * .5) * (1 + swell * .18), key = back * 1000 + face + kiai; if (Math.abs(key - lastK) < 1e-4) return; lastK = key;
  for (const g of kit.glows) { for (let i = 0; i < 3; i++) { g.m.emit[i] = g.e[i] * back; if (g.c) g.m.color[i] = g.c[i] * back; } }
  for (let i = 0; i < TF.lamps.length && i < baseLamp.length; i++) TF.lamps[i].power = baseLamp[i] * (i < 2 ? face : back);
  const L = TF.light; for (const n of A3) for (let i = 0; i < 3; i++) L[n][i] = baseL[n][i] * (n === 'keyColor' ? 1 : n === 'fill' ? face : n === 'sky' || n === 'ground' ? .45 * face + .55 * back : back);
  L.keyColor[1] *= 1 - kiai * .10; L.keyColor[2] *= 1 - kiai * .35; L.keyPower = baseL.keyPower * (1 + kiai * .28 + swell * .12);
  TF.post.vignette = baseP.vignette + kiai * .30; TF.post.sat = baseP.sat + kiai * .10; TF.post.bloom = baseP.bloom + kiai * .14 + swell * .10; TF.post.exposure = baseP.exposure * (1 + swell * .05);
};
const venues = {}; for (const id in V) venues[id] = { id, name: V[id].name, jp: V[id].jp };
TF.set = { root, venues, current: null, heat: .4, oil: .55, show, react, grill: mGrill, counter: mCounter, trim: mTrim };
TF.on('land', d => react('land', d.quiet ? 0 : (d.big || 0) * .8 + (d.q === 'perfect' ? .12 : 0))); TF.on('combo', () => react('combo', .8)); TF.on('fail', () => react('fail')); TF.on('kiaiReady', () => react('ready', .4));
TF.on('kiai', d => { kiaiOn = !!d.on; if (!d.on) react('kiai', .7); });
TF.on('phase', d => { houseTo = { opener: .55, mains: 1, dessert: .8, over: 1.1 }[d.phase] || 1; if (d.phase === 'opener') house = .35; if (d.phase === 'mains' || d.phase === 'over') react('phase', .6); });
TF.mod({ name: 'set', init() { TF.set.show('dojo'); }, shiftStart(S) { kiaiOn = false; if (S.level && S.level.noOpener) houseTo = 1; }, frame });
})();

