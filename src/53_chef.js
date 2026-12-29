/* TeppanYaki: Freestyle — the chef: first-person arms and tools, the full-body performer, styles, catch hat, cinematics.
   Axes. Body local space: faces +z, y=0 is grill height. Spatula: blade centre at the origin, handle toward +z and up.
   Right hand local space: z = toward the butt of the held tool, y = back of the hand, x = the way the fingers point. Left hand = mirrored x. */
(() => {
'use strict';
const TF = window.TF, G = TF.geo, V = TF.v, M = TF.m, C = TF.clamp, L = TF.lerp, S = TF.smooth, PI = Math.PI, TAU = PI * 2;
const gs = (x, w) => Math.exp(-(x * x) / (w * w));

/* =====================================================================  STYLES  */
const STY = {
  hat: [
    { id: 'hat_toque', name: 'Tall Toque', blurb: 'Twelve pleats, zero fear.' },
    { id: 'hat_band', name: 'Flame Headband', blurb: 'Tie it tight. Shout louder.' },
    { id: 'hat_kasa', name: 'Straw Kasa', blurb: 'The wandering grill master.' },
    { id: 'hat_knot', name: 'Warrior Topknot', blurb: 'Hair up, sleeves up.' },
    { id: 'hat_mask', name: 'Festival Mask', blurb: 'A fox on the side of the head.' },
    { id: 'hat_crown', name: 'Crown Toque', blurb: 'For whoever owns the final.' }],
  coat: [
    { id: 'coat_white', name: 'House White', blurb: 'Clean, pressed, for now.' },
    { id: 'coat_red', name: 'Lantern Red', blurb: 'Seen from the back row.' },
    { id: 'coat_wave', name: 'Rolling Waves', blurb: 'Seigaiha in deep indigo.' },
    { id: 'coat_flame', name: 'Hem of Fire', blurb: 'It is supposed to look like that.' },
    { id: 'coat_night', name: 'Night Shift', blurb: 'Stars sewn in by hand.' },
    { id: 'coat_asanoha', name: 'Hemp Leaf', blurb: 'Old pattern, new tricks.' },
    { id: 'coat_gold', name: 'Black & Gold', blurb: 'Worn once a year, on television.' }],
  spatula: [
    { id: 'spat_steel', name: 'Shop Steel', blurb: 'Honest, heavy, true.' },
    { id: 'spat_bamboo', name: 'Bamboo Blade', blurb: 'Light in the hand, sweet in sound.' },
    { id: 'spat_gold', name: 'Gold Leaf', blurb: 'Every flip flashes.' },
    { id: 'spat_neon', name: 'Neon Alley', blurb: 'Hums like the sign outside.' },
    { id: 'spat_dragon', name: 'Dragon Steel', blurb: 'Folded waves, jade scales.' },
    { id: 'spat_ember', name: 'Ember Edge', blurb: 'Never quite cools down.' }],
  flame: [
    { id: 'flame_classic', name: 'Classic Fire', blurb: 'Orange, loud, traditional.' },
    { id: 'flame_blue', name: 'Blue Torch', blurb: 'Hotter than it looks.' },
    { id: 'flame_violet', name: 'Violet Blaze', blurb: 'Stage light you can cook on.' },
    { id: 'flame_jade', name: 'Jade Fire', blurb: 'Fox fire from the garden.' },
    { id: 'flame_gold', name: 'Golden Roar', blurb: 'Pure champion energy.' }]
};
const FLAMES = {
  flame_classic: { core: '#fff0b8', mid: '#ffa726', outer: '#ff4a12', ember: '#ffc56a', light: '#ff9640', smoke: '#5a4a44' },
  flame_blue: { core: '#eafcff', mid: '#4cc4ff', outer: '#1e56ff', ember: '#a8e6ff', light: '#5aa8ff', smoke: '#46506a' },
  flame_violet: { core: '#ffe9ff', mid: '#d86bff', outer: '#7a1eff', ember: '#f0b0ff', light: '#b46aff', smoke: '#54466a' },
  flame_jade: { core: '#f0ffd8', mid: '#4dffa0', outer: '#0a9c6c', ember: '#b8ffd0', light: '#54f0a4', smoke: '#425a50' },
  flame_gold: { core: '#fffbe0', mid: '#ffd84a', outer: '#ff9a00', ember: '#fff0a0', light: '#ffd060', smoke: '#5a5040' }
};
/* coat: k pattern id, base cloth, second = pattern colour, trim = collar/cuff/sash, trim2 = cord/knot, metal = trim is gold */
const COATS = {
  coat_white: { k: 0, base: '#d6cebd', second: '#a79c86', trim: '#b3161c', trim2: '#f2c75a' },
  coat_red: { k: 1, base: '#a80f18', second: '#d8343a', trim: '#16121a', trim2: '#f0bb4e' },
  coat_wave: { k: 2, base: '#14306e', second: '#dfeaf2', trim: '#f0ebdf', trim2: '#d8342c' },
  coat_flame: { k: 3, base: '#1b1418', second: '#ff5a14', trim: '#c4181a', trim2: '#ffc04a' },
  coat_night: { k: 4, base: '#0e1438', second: '#cfe0ff', trim: '#4a3c9c', trim2: '#ffe08a' },
  coat_asanoha: { k: 5, base: '#17604a', second: '#d5ead0', trim: '#f0e3c0', trim2: '#e2852c' },
  coat_gold: { k: 6, base: '#0e0b0b', second: '#d9952e', trim: '#e0a02c', trim2: '#a3121a', metal: 1 }
};
/* spatula: k shader mode, blade colour, handle cord, under (what shows between the cords), glow */
const SPATS = {
  spat_steel: { k: 0, blade: '#c6cbd2', cord: '#2a1c1a', under: '#d9c7a4', fit: '#c9a24a', glow: null, trail: '#dfe9ff' },
  spat_bamboo: { k: 1, blade: '#d6ac5e', cord: '#7a1c1c', under: '#c99a50', fit: '#5b3518', glow: null, trail: '#ffe2a0' },
  spat_gold: { k: 2, blade: '#ffc04c', cord: '#7e0f18', under: '#ffe0a0', fit: '#ffc04c', glow: null, trail: '#ffd77a' },
  spat_neon: { k: 3, blade: '#23212e', cord: '#17151f', under: '#ff3fa4', fit: '#3a3648', glow: '#ff3fa4', trail: '#ff62c0' },
  spat_dragon: { k: 4, blade: '#9fb6b4', cord: '#0f3d34', under: '#e6c56a', fit: '#d6a944', glow: '#3cf0b0', trail: '#7dffd0' },
  spat_ember: { k: 5, blade: '#4a4344', cord: '#241c1c', under: '#ff7a24', fit: '#57504e', glow: '#ff5a18', trail: '#ff8a3a' }
};

/* =====================================================================  SURFACES (6 shader programs)  */
/* woven cloth. vU is in world units, v=0 at the hem or cuff. uP: pattern, seam lines, -, scale · uP2: second colour, metal */
TF.pattern('chef_cloth', `
 vec2 u=vU*uP.w;float w=sin(vU.x*420.)*sin(vU.y*420.)*snc(66.85*pxl(vU.x))*snc(66.85*pxl(vU.y));s.alb*=.965+.05*w;int k=int(floor(uP.x+.5));vec3 c2=uP2.rgb;float m=0.,aa=fwidth(u.x)+fwidth(u.y)+.002;
 if(k==0){float st=smoothstep(.03+aa,.03,abs(fract(vU.x*4.)-.5))*.35;m=st;}
 else if(k==1){vec2 q=u*3.;float h=hash21(floor(q));vec2 f=fract(q)-.5;float a=atan(f.y,f.x),r=length(f);float p=.2+.07*abs(cos(a*2.5+h*6.));m=smoothstep(p+aa*3.,p,r)*step(.62,h)*.85;}
 else if(k==2){vec2 q=u*3.3;for(int j=0;j<3;j++){float r=ceil((q.y-.5)*4.)+float(j);float o=mod(r,2.)*.5;vec2 d=vec2(q.x-o-floor(q.x-o+.5),q.y-r*.25);float l=length(d);if(l<.5&&d.y>-.001){float a2=aa*1.4;m=smoothstep(.030+a2,.030-a2,abs(l-.455))+smoothstep(.020+a2,.020-a2,abs(l-.31))+smoothstep(.018+a2,.018-a2,abs(l-.17));break;}}m=min(m,1.)*.92;}
 else if(k==3){float y=vU.y;float n=fbm(vec3(vU.x*3.2,y*2.2,1.))*.75+.28*sin(vU.x*9.+3.*vnoise(vec3(vU.x*2.,y*3.,4.)));float e=n*1.0+.10-y*.68;m=smoothstep(0.,aa*2.+.01,e);c2=mix(c2,vec3(1.,.62,.08),smoothstep(.12,.16,e));c2=mix(c2,vec3(1.,.88,.42),smoothstep(.30,.33,e));s.emit+=c2*m*.10;}
 else if(k==4){vec2 q=u*4.;vec2 i=floor(q);float h=hash21(i);vec2 f=fract(q)-.5-(vec2(hash21(i+3.),hash21(i+9.))-.5)*.6;float r=length(f);float tw=.6+.4*sin(uTime*2.+h*40.);float st=max(0.,.012/(abs(f.x)+.012)-.06)*max(0.,1.-abs(f.y)*6.)+max(0.,.012/(abs(f.y)+.012)-.06)*max(0.,1.-abs(f.x)*6.);m=(smoothstep(.05,.02,r)+st*.8)*step(.45,h);float nb=fbm(vec3(vU*1.7,3.));s.alb=mix(s.alb,vec3(.16,.07,.36),smoothstep(.4,.75,nb)*.8);s.emit+=c2*m*tw*.35;}
 else if(k==5){vec2 q=u*2.7;vec2 g=vec2(q.x-q.y*.57735,q.y*1.1547);vec2 f=fract(g);vec3 b=f.x+f.y<1.?vec3(f,1.-f.x-f.y):vec3(1.-f.x,1.-f.y,f.x+f.y-1.);float mn=min(b.x,min(b.y,b.z)),mx=max(b.x,max(b.y,b.z)),md=1.-mn-mx;float d=min(mn*1.2,(md-mn)*.55);m=smoothstep(.028+aa*2.4,.028,d)*.85;}
 else if(k==6){vec2 q=u*2.6;vec2 r=vec2(1.,1.7320508),h=r*.5;vec2 a=mod(q,r)-h,b=mod(q-h,r)-h;vec2 g=dot(a,a)<dot(b,b)?a:b;vec2 ab=abs(g);float hx=max(dot(ab,normalize(r)),ab.x);float l=smoothstep(.022+aa*1.3,.022-aa,abs(hx-.475))+smoothstep(.014+aa*1.3,.014-aa,abs(hx-.34))*.7;float at=atan(g.y,g.x);l+=smoothstep(.02,0.,length(g)-.16-.05*cos(at*6.));m=min(l,1.);s.metal=mix(s.metal,1.,m);s.rough=mix(s.rough,.28,m);}
 s.alb=mix(s.alb,c2,clamp(m,0.,1.));
 if(uP.y>.5){float e=abs(abs(vU.y)-.045);s.alb=mix(s.alb,s.alb*.62,smoothstep(.006,.002,e)*step(.3,fract(vU.x*26.)));}
 float fold=vnoise(vec3(vU*vec2(5.,2.4),2.))+.5*vnoise(vec3(vU*vec2(11.,4.),7.));s.N=bump(s.N,fold,.035);if(uP2.a>.5){s.metal=.9;s.rough=.34;}`);
/* tools. uP: mode, part (0 blade 1 handle 2 fitting), heat · uP2: glow colour, amount */
TF.pattern('chef_tool', `
 int k=int(uP.x+.5);
 if(uP.y<.5){vec3 o=vO;float b=vnoise(vec3(o.x*160.,o.z*5.,1.))*.6+vnoise(vec3(o.x*60.,o.z*2.,5.))*.4;s.rough=.20+.16*b;s.alb*=.86+.2*b;
  float top=smoothstep(.4,.9,abs(N.y));vec2 q=vec2(o.x,o.z+.02);float ed=smoothstep(-.215,-.245,o.z);
  if(k==1){float r=fract(o.x*7.+.5);s.metal=0.;s.rough=.42;s.coat=.5;float g=vnoise(vec3(o.x*90.,o.z*7.,2.));s.alb*=.78+.35*g;s.alb*=1.-.5*smoothstep(.06,.0,min(r,1.-r));s.alb*=mix(vec3(1),vec3(.42,.25,.14),smoothstep(-.12,-.27,o.z+.05*g));}
  else{ /* engraved flame crest */
   vec2 f=q*8.;float a=f.x+.22*sin(f.y*3.5+1.2);float fl=max(abs(a)-.42*smoothstep(-1.15,.25,f.y)*sqrt(max(0.,1.-f.y*1.25)),abs(f.y)-1.);float in2=max(abs(a)-.2*smoothstep(-.5,.45,f.y)*sqrt(max(0.,1.-f.y*1.25)),abs(f.y)-.9);float line=smoothstep(.07,.02,abs(fl))*top;float ring=smoothstep(.05,.015,abs(length(f)-1.42))*top;line=max(line,max(ring,smoothstep(.05,.0,in2)*top*.6));float fw=fwidth(f.x)+fwidth(f.y),far1=1.-smoothstep(.03,.10,fw);line*=1.-.65*smoothstep(.07,.22,fw);
   s.N=bump(s.N,-line*far1,.012);
   if(k==0){s.alb*=1.-mix(.85,.55,far1)*line;}
   if(k==2){s.alb*=mix(vec3(1),vec3(.75,.35,.12),line);s.rough=.16+.1*b;}
   if(k==3){float e=smoothstep(.02,.0,.19-abs(o.x))+smoothstep(.02,0.,.225-abs(o.z));float p=.8+.2*sin(uTime*5.)+.2*sin(uTime*47.)*step(.985,hash21(vec2(floor(uTime*9.),1.)));s.emit+=uP2.rgb*(min(e,1.)*1.6*top+line*2.2)*p;s.emit+=vec3(.05,.75,1.)*ring*2.*p;}
   if(k==4){float d=sin(o.z*46.+4.*fbm(vec3(o.xz*9.,2.))+o.x*9.);float da=smoothstep(-.2,.5,d);s.alb*=mix(.42,1.,da);s.rough+=.12*(1.-da);vec2 v=voro(o.xz*vec2(24.,20.));float sc=smoothstep(.16,.02,v.y-v.x)*smoothstep(.02,.16,o.z);s.alb=mix(s.alb,vec3(.03,.32,.24),sc*top*.8);s.emit+=uP2.rgb*line*(.7+.35*sin(uTime*2.5));}
   if(k==5){float n=fbm(vec3(o.xz*13.,uTime*.25));float cr=smoothstep(.07,.0,abs(n-.5))*(.5+.5*sin(uTime*1.7+o.x*9.));float ht=smoothstep(-.06,-.25,o.z)+smoothstep(.12,.21,abs(o.x))*.7;s.alb*=.6+.5*n;s.rough=.4;s.emit+=uP2.rgb*(ht*(1.1+.9*n)+cr*1.2+line*1.3)*top;s.emit+=vec3(1.,.72,.25)*smoothstep(-.19,-.26,o.z)*1.6;}
  }
  float bd=max(abs(o.x)-.185,abs(o.z)-.225);s.emit+=(s.alb*.9+.06)*(.22+.75*smoothstep(-.004,.012,bd)*top);s.emit+=vec3(1.,.28,.06)*uP.z*smoothstep(.1,-.25,o.z);}
 else if(uP.y<1.5){ /* sword-style cord wrap: diamonds of ray skin between crossed cords */
  float a=vU.x*4.,b=vU.y*12.;float p=abs(fract(a+b)-.5),q=abs(fract(a-b)-.5),w1=pxl(a+b),w2=pxl(a-b);float c=(1.-pulse(a+b,.37,w1))*(1.-pulse(a-b,.37,w2));float over=step(p,q);float tw=.5+.5*sin((over>.5?a-b:a+b)*36.)*snc(5.73*(over>.5?w2:w1));
  vec3 un=uP2.rgb*(.75+.4*mix(.46,voro(vec2(vU.x*22.,vU.y*60.)).x,smoothstep(1.,.4,60.*pxl(vU.y))));s.alb=mix(s.alb*(.7+.5*tw),un,c);s.rough=mix(.75,.32,c);s.N=bump(s.N,(1.-c)*(.8+.2*tw),.012);if(uP2.a>0.)s.emit+=uP2.rgb*c*uP2.a;}
 else{s.rough=.24;}`);
/* skin with soft blush. uP: jaw drop, -, blush, flush (roar) */
const JAW = 'float jw=uP.x;p.y-=jw*.13*smoothstep(-.20,-.44,p.y)*smoothstep(-.22,.24,p.z);';
TF.pattern('chef_skin', `
 float n=fbm(vO*5.);s.alb*=.95+.1*n;
 if(uP.z>0.){vec2 q=vec2(abs(vO.x),vO.y);float ch=exp(-dot((q-vec2(.33,-.13))*vec2(1.,1.25),(q-vec2(.33,-.13))*vec2(1.,1.25))/.012);float ns=exp(-(q.x*q.x*1.3+(vO.y+.075)*(vO.y+.075))/.0075)*step(.1,vO.z);s.alb=mix(s.alb,vec3(.86,.22,.15),step(0.,vO.z)*ch*(.34+.3*uP.w)*uP.z);s.alb=mix(s.alb,vec3(.82,.25,.16),ns*.38*uP.z);
  float stub=smoothstep(-.13,-.34,vO.y)*smoothstep(-.05,.15,vO.z);s.alb=mix(s.alb,s.alb*vec3(.72,.72,.78),stub*.32);
  float so=exp(-dot((q-vec2(.19,.10))*vec2(1.,1.1),(q-vec2(.19,.10))*vec2(1.,1.1))/.026)*step(0.,vO.z);s.alb*=1.-.28*so;s.alb=mix(s.alb,s.alb*vec3(1.15,.62,.5),uP.w*.45*smoothstep(-.3,.4,vO.y));}
 s.rough+=.12*n;s.rimc=vec3(1.,.72,.55);`, { vert: JAW });
/* eye: ball, iris, catch lights and the lids in one. uP: look x,y, upper lid, lower lid · uP2: lid tilt, lower curve, iris size, sparkle */
TF.pattern('chef_eye', `
 vec2 q=vO.xy;vec3 skin=s.alb;float aa=fwidth(q.y)*1.2+.004;vec2 l=q-uP.xy;float r=length(l);float ir=.50*uP2.z,pu=.27*uP2.z;
 vec3 c=vec3(.93,.90,.86)*(1.-.28*smoothstep(.45,1.,length(q*vec2(.9,1.))));float a=atan(l.y,l.x);float st=vnoise(vec3(a*9.,r*5.,1.));
 vec3 iris=mix(vec3(.11,.035,.012),vec3(.62,.27,.06),smoothstep(.1,-.45,l.y+.12)*(.65+.5*st));iris*=1.-.75*smoothstep(ir*.78,ir,r);
 c=mix(c,iris,smoothstep(ir+aa,ir-aa,r));c=mix(c,vec3(.006),smoothstep(pu+aa,pu-aa,r));
 float yt=uP.z+uP2.x*q.x-.30*q.x*q.x,yb=uP.w+uP2.y*(q.x*q.x-.35);
 c*=1.-.5*smoothstep(.34,.0,yt-q.y);
 float h1=smoothstep(.155+aa,.155-aa,length(l-vec2(-.17,.20))),h2=smoothstep(.07+aa,.07-aa,length(l-vec2(.19,-.18)));
 float op=smoothstep(-aa,aa,yt-q.y)*smoothstep(-aa,aa,q.y-yb);
 float shut=step(yt,yb+.03);float ed=shut>.5?yb:min(yt,1.2);float lash=smoothstep(.12+aa,.12-aa,abs(q.y-ed-.05))*smoothstep(1.02,.86,abs(q.x));float lo=smoothstep(.045+aa,.045-aa,abs(q.y-yb+.02))*smoothstep(.95,.7,abs(q.x))*.75;
 float cr=smoothstep(.05,.0,abs(q.y-yt-.36))*smoothstep(.95,.5,abs(q.x))*.35*step(yt,.75);
 vec3 lid=skin*(1.-cr)*(.80+.2*smoothstep(yt,yt+.4,q.y));lid=mix(lid,vec3(.035,.018,.014),max(lash,lo));
 s.alb=mix(lid,c,op);s.rough=mix(.5,.08,op);s.coat=op;s.sss=(1.-op)*.35;s.emit+=vec3(1.,.97,.9)*(h1*1.15+h2*.4)*op*uP2.w;s.emit+=c*op*.10;s.rim*=1.-op;`);
/* mouth drawn on the face surface. uP: jaw, open, smile, half width · uP2: clenched, skew, tongue, lip */
TF.pattern('chef_mouth', `
 vec2 q=(vU-.5)*2.;q.y*=.72;float w=uP.w;float x=(q.x-uP2.y*.12)/w;float x2=min(x*x,1.);float sm=uP.z,op=uP.y;float cy=.17*sm+uP2.y*.14*x;
 float k=1.-x2;float yu=cy-.30*sm*k+.20*op*k;float yl=cy-.30*sm*k-(.12*step(.01,uP2.x)*uP2.x+op*.62)*pow(max(k,0.),.55);
 float aa=fwidth(q.y)*1.1+.003;float in1=smoothstep(-aa,aa,yu-q.y)*smoothstep(-aa,aa,q.y-yl)*step(abs(x),1.);
 float dl=min(abs(q.y-yu),abs(q.y-yl));float taper=smoothstep(1.10,.80,abs(x));float ln=smoothstep(.036*taper+aa,.036*taper-aa,dl)*step(abs(x),1.08);
 float cor=.8*smoothstep(.040,.015,length(vec2((abs(x)-1.03)*w,q.y-cy)));ln=max(ln,cor);
 float dep=clamp((yu-q.y)/max(.02,yu-yl),0.,1.);vec3 c=mix(vec3(.16,.012,.014),vec3(.05,.003,.006),dep);
 float tg=smoothstep(aa*2.,-aa*2.,length(vec2(x*.75,(q.y-yl)/max(.05,op*.52)))-.92)*step(.12,op);c=mix(c,vec3(.72,.12,.12)*(.75+.35*smoothstep(.1,.0,abs(x))*-1.+.25),tg*uP2.z);
 float th=mix(.115+.05*op,9.,step(.5,uP2.x));float te=smoothstep(aa,-aa,(yu-q.y)-th*(1.-.35*x2))*step(.05,op+uP2.x);float lt=smoothstep(aa,-aa,(q.y-yl)-.07*op*(1.-.4*x2)-.012)*step(.45,op);
 vec3 tc=vec3(.95,.92,.85);float sp=abs(fract(x*w*7.+.5)-.5);tc*=1.-.30*smoothstep(.07,.0,sp);if(uP2.x>.5)tc*=1.-.45*smoothstep(.022,.006,abs(q.y-(yu+yl)*.5));tc*=.68+.32*smoothstep(1.,.55,abs(x));tc*=1.-.4*smoothstep(.05,.0,yu-q.y);
 c=mix(c,tc,max(te,lt*.9));
 float sh=smoothstep(.20,.0,yl-q.y)*step(q.y,yl)*smoothstep(.8,.1,abs(x));
 float lipA=sh*.30*uP2.w;s.alpha=max(max(in1,ln),lipA);vec3 lc=vec3(.10,.025,.02);s.alb=mix(vec3(.30,.07,.05),c,in1);s.alb=mix(s.alb,lc,ln);s.rough=mix(.6,.16,in1);s.coat=in1*.7;s.sss=0.;s.emit+=c*in1*.10;`, { vert: JAW });
/* hair, straw, lacquer mask. uP.x mode: 0 hair, 1 straw, 2 mask, 3 lacquer wood */
TF.pattern('chef_stuff', `
 int k=int(uP.x+.5);
 if(k==0){float h=vnoise(vec3(vU.x*70.,vU.y*2.5,1.))*.6+vnoise(vec3(vU.x*170.,vU.y*4.,3.))*.4;s.alb*=.7+.6*h;s.rough=.42+.15*h;s.N=bump(s.N,h,.004);float b=smoothstep(.35,.0,abs(vU.y-.55+.12*h));s.alb+=vec3(.05,.045,.07)*b;}
 else if(k==1){float a=vU.x*64.,r=vU.y*30.;float w1=abs(fract(r)-.5),w2=abs(fract(a+.5*step(.5,fract(r*.5)))-.5);float f=vnoise(vec3(a*3.,r*.6,1.));s.alb*=.60+.6*f;s.alb*=1.-.45*smoothstep(.14,.0,w2)-.35*smoothstep(.1,.0,.5-w1);s.N=bump(s.N,w1+w2*.7,.02);}
 else if(k==2){vec3 o=vO;vec2 q=vec2(abs(o.x),o.y);float red=0.,blk=0.;vec2 e=(q-vec2(.115,.055));e=mat2(.90,.43,-.43,.90)*e;float d=max(abs(e.x)/.085,abs(e.y+e.x*e.x*4.)/.026);blk=smoothstep(1.1,.9,length(vec2(e.x/.085,(e.y+e.x*e.x*4.)/.03)));red=smoothstep(1.15,.9,length(vec2((e.x-.02)/.125,(e.y+e.x*e.x*3.)/.055)));
  float wh=0.;for(int i=0;i<3;i++){float fi=float(i);vec2 a=q-vec2(.12,-.075-fi*.032);wh=max(wh,smoothstep(.009,.004,abs(a.y+a.x*(.25-fi*.18)))*smoothstep(.075,.06,abs(a.x-.05)));}
  float fo=smoothstep(.05,.035,length(vec2(q.x*1.2,(o.y-.155)*.75)))*step(.0,o.z);float ear=step(.20,o.y)*smoothstep(.075,.05,abs(q.x-.135)+(o.y-.24)*.35);float ns=smoothstep(.034,.026,length(q-vec2(0.,-.085)));float mo=smoothstep(.009,.004,abs(o.y+.135-.05*sin(min(q.x,.12)*22.)*.6))*step(q.x,.11);
  if(N.z>0.||o.z>.0){s.alb=mix(s.alb,vec3(.60,.02,.025),max(max(red,wh),max(fo,ear)));s.alb=mix(s.alb,vec3(.012),max(max(blk,ns),mo));}}
 else{float n=vnoise(vec3(vO.x*3.,vO.y*34.,vO.z*3.));s.alb*=.7+.45*n;}`);

/* =====================================================================  GEOMETRY HELPERS  */
/* grid over f(u,v)->[x,y,z]; normals point away from the inner point c(p) */
const surf = (f, u0, u1, nu, v0, v1, nv, o = {}) => {
  const g = new G.Geo(), e = 1e-3, cen = o.c || (p => [0, p[1], 0]);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = L(u0, u1, i / nu), v = L(v0, v1, j / nv), p = f(u, v), du = V.sub(f(u + e, v), f(u - e, v)), dv = V.sub(f(u, v + e), f(u, v - e)); let n = V.cross(du, dv);
    if (V.len(n) < 1e-9) n = V.sub(p, cen(p)); n = V.norm(n); if (!o.raw && V.dot(n, V.sub(p, cen(p))) < 0) n = V.mul(n, -1);
    const t = o.uv ? o.uv(u, v, p) : [i / nu, j / nv]; g.v(p, n, t[0], t[1]);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; g.quad(k, k + 1, k + nu + 2, k + nu + 1); }
  return g.fixWinding();
};
const uvScale = (g, a, b, c = 0) => { for (let i = 0; i < g.u.length; i += 2) { g.u[i] *= a; g.u[i + 1] = g.u[i + 1] * b + c; } return g; };
/* smooth curve through table [[y, a, b, ...], ...] */
const table = T => y => { let i = 0; while (i < T.length - 2 && y > T[i + 1][0]) i++; const a = T[i], b = T[i + 1], t = C((y - a[0]) / (b[0] - a[0])), p = T[Math.max(0, i - 1)], q = T[Math.min(T.length - 1, i + 2)], h = b[0] - a[0]; return a.slice(1).map((_, k) => { const m0 = (b[k + 1] - p[k + 1]) / (b[0] - p[0]) * h, m1 = (q[k + 1] - a[k + 1]) / (q[0] - a[0]) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[k + 1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k + 1] + (t3 - t2) * m1; }); };
const spline = (pts, n) => { const o = [], m = pts.length - 1; for (let i = 0; i <= n; i++) { const t = i / n * m, k = Math.min(m - 1, Math.floor(t)), f = t - k, a = pts[Math.max(0, k - 1)], b = pts[k], c = pts[k + 1], d = pts[Math.min(m, k + 2)]; o.push([0, 1, 2].map(j => .5 * ((2 * b[j]) + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f))); } return o; };
const node = o => TF.node(o);

/* matrix <-> node */
const axes = (x, y, z, p, o) => { o = o || new Float32Array(16); o[0] = x[0]; o[1] = x[1]; o[2] = x[2]; o[3] = 0; o[4] = y[0]; o[5] = y[1]; o[6] = y[2]; o[7] = 0; o[8] = z[0]; o[9] = z[1]; o[10] = z[2]; o[11] = 0; o[12] = p[0]; o[13] = p[1]; o[14] = p[2]; o[15] = 1; return o; };
/* frame from a z axis and a hint for y */
const frame = (z, y, p) => { z = V.norm(z); let x = V.cross(y, z); if (V.len(x) < 1e-4) x = V.cross([1, 0, .01], z); x = V.norm(x); return axes(x, V.cross(z, x), z, p); };
const setM = (n, m) => { const s = Math.hypot(m[8], m[9], m[10]) || 1; n.pos[0] = m[12]; n.pos[1] = m[13]; n.pos[2] = m[14]; n.rot[0] = Math.asin(C(-m[9] / s, -1, 1)); n.rot[1] = Math.atan2(m[8], m[10]); n.rot[2] = Math.atan2(m[1], m[5]); };
/* put a unit limb (0..1 along z) between a and b */
const span = (n, a, b, roll = 0) => { const d = V.sub(b, a), l = V.len(d) || 1e-4; n.pos[0] = a[0]; n.pos[1] = a[1]; n.pos[2] = a[2]; n.rot[0] = -Math.asin(C(d[1] / l, -1, 1)); n.rot[1] = Math.atan2(d[0], d[2]); n.rot[2] = roll; n.scl[2] = l; };

/* =====================================================================  HEAD SURFACE — everything on the face conforms to this one function  */
const headDir = (a, e) => { const x = Math.sin(a) * Math.cos(e), y = Math.sin(e), z = Math.cos(a) * Math.cos(e); const n = 2.45, r = 1 / (Math.abs(x / .505) ** n + Math.abs(y / .545) ** n + Math.abs(z / .475) ** n) ** (1 / n); return [x * r, y * r, z * r]; };
const headP = (a, e, off = 0) => {
  const p = headDir(a, e), f = S(.0, .22, p[2]), ax = Math.abs(p[0]), y = p[1]; let [x, , z] = p;
  x *= 1 + .085 * S(.05, -.30, y) * S(-.56, -.30, y) - .05 * S(.12, .5, y); // jaw, temples
  z += f * (.055 * gs(y + .43, .13) * gs(x, .24)                          // chin
    + .030 * gs(ax - .27, .12) * gs(y + .10, .11)                         // cheeks
    - .045 * gs(ax - .19, .12) * gs(y - .08, .10)                         // eye sockets
    + .035 * gs(y - .25, .07) * gs(ax - .16, .20)                         // brow ridge
    + .165 * gs(x, .082) * gs(y + .075, .082) + .055 * gs(x, .05) * gs(y - .03, .10) // nose and bridge
    + .070 * gs(ax - .088, .042) * gs(y + .098, .046)                      // nostril wings
    + .025 * gs(y + .27, .10) * gs(x, .2));                               // muzzle
  const l = Math.hypot(x, y, z) || 1, k = 1 + off / l; return [x * k, y * k, z * k];
};
const O0 = () => [0, 0, 0];
/* =====================================================================  TORSO SURFACE  */
const torT = table([[-1.05, .60, .48, 0], [-.70, .62, .50, .01], [-.35, .64, .52, .035], [0, .68, .545, .05], [.35, .75, .55, .045], [.70, .82, .535, .03], [.98, .80, .475, .0], [1.18, .62, .385, -.02], [1.32, .40, .31, -.02], [1.46, .27, .27, 0]]);
const torP = (a, y, off = 0) => { const [rx, rz, cz] = torT(y), n = 2.35, s = Math.sin(a), c = Math.cos(a), r = 1 / (Math.abs(s) ** n + Math.abs(c) ** n) ** (1 / n), pec = .035 * gs(y - .78, .25) * S(.3, .9, c) * gs(Math.abs(s) - .42, .3), dip = -.02 * gs(s, .1) * gs(y - .75, .3) * (c > 0 ? 1 : 0); return [s * r * (rx + off), y, c * r * (rz + off) + cz + pec + dip]; };

/* =====================================================================  MATERIALS (shared by hands and body, recoloured by setStyle)  */
const mats = {}, style = { hat: 'hat_toque', coat: 'coat_white', spatula: 'spat_steel', flame: 'flame_classic' };
const mkMats = () => {
  const cloth = (o = {}) => TF.mat(Object.assign({ pat: 'chef_cloth', rough: .82, sss: .12, rim: .28, p: [0, 0, 0, 1], p2: [1, 1, 1, 0] }, o));
  Object.assign(mats, {
    skin: TF.mat({ color: '#dc9a6c', pat: 'chef_skin', rough: .46, sss: .42, rim: .36, p: [0, 0, 1, 0] }), hand: TF.mat({ color: '#e0a074', pat: 'chef_skin', rough: .46, sss: .42, rim: .36, p: [0, 0, 0, 0] }),
    fpHand: TF.mat({ color: '#b87c56', pat: 'chef_skin', rough: .5, sss: .35, rim: .4 }), fpSkin: TF.mat({ color: '#b87c56', pat: 'chef_skin', rough: .46, sss: .42, rim: .36 }),
    hair: TF.mat({ color: '#2a1d20', pat: 'chef_stuff', rough: .4, rim: .45, p: [0, 0, 0, 0] }), dark: TF.mat({ color: '#1b1212', rough: .55, rim: .4 }),
    coat: cloth(), coatB: cloth(), trim: cloth({ p: [-1, 0, 0, 1] }), trim2: cloth({ p: [-1, 0, 0, 1] }), fpTrim: cloth({ p: [-1, 0, 0, 1] }), under: cloth({ color: '#17141a', p: [-1, 0, 0, 1] }), pants: cloth({ color: '#1c1a24', p: [-1, 0, 0, 1] }), white: cloth({ color: '#f3efe6', p: [-1, 0, 0, 1], sss: .2 }), band: cloth({ color: '#b3161c', p: [-1, 0, 0, 1] }),
    gold: TF.mat({ color: '#ffc256', metal: 1, rough: .26 }), wood: TF.mat({ color: '#7a4a26', pat: 'chef_stuff', rough: .4, coat: .5, p: [3, 0, 0, 0] }), straw: TF.mat({ color: '#dcb468', pat: 'chef_stuff', rough: .7, rim: .4, p: [1, 0, 0, 0], double: true }), mask: TF.mat({ color: '#f6f1e6', pat: 'chef_stuff', rough: .28, coat: .7, p: [2, 0, 0, 0] }),
    blade: TF.mat({ pat: 'chef_tool', metal: 1, rough: .24, p: [0, 0, 0, 0] }), cord: TF.mat({ pat: 'chef_tool', rough: .7, p: [0, 1, 0, 0] }), fit: TF.mat({ pat: 'chef_tool', metal: 1, rough: .25, p: [0, 2, 0, 0] }),
    mouth: TF.mat({ pat: 'chef_mouth', rough: .5, blend: 'alpha', p: [0, 0, .5, .5], p2: [0, 0, 1, 1] }),
    eyeR: TF.mat({ color: '#dc9a6c', pat: 'chef_eye', rough: .1, p: [0, 0, .5, -.7], p2: [0, .3, 1, 1] }), eyeL: TF.mat({ color: '#dc9a6c', pat: 'chef_eye', rough: .1, p: [0, 0, .5, -.7], p2: [0, .3, 1, 1] })
  });
};

/* =====================================================================  HANDS  (right hand; left = mirrored)  */
const HS = 1.12;
/* tapered finger with a properly round tip */
const digit = (P, r) => { const T = [0, .1, .2, .3, .4, .5, .6, .7, .78, .85, .91, .95, .975, .992, 1], a = spline(P, 200); return G.tube(T.map(t => a[Math.round(t * 200)]), k => { const t = T[Math.round(k * 14)]; return r(t) * Math.sqrt(Math.max(1e-5, 1 - Math.max(0, (t - .84) / .16) ** 2)); }, 10, { caps: false }); };
const buildHand = kind => {
  const g = new G.Geo(), curl = kind === 'grip' ? [1, 1, 1, 1] : kind === 'point' ? [0, 1, 1, 1] : kind === 'fist' ? [1, 1, 1, 1] : [0, 0, 0, 0], r0 = [.043, .046, .044, .039], ln = [.94, 1, .95, .8];
  /* palm: a soft pad, thicker at the heel, knuckle bumps */
  g.add(surf((a, e) => { const n = 2.7, x = Math.cos(e) * Math.cos(a), y = Math.sin(e), z = Math.cos(e) * Math.sin(a), r = 1 / (Math.abs(x) ** n + Math.abs(y) ** n + Math.abs(z) ** n) ** (1 / n); const X = x * r * .125, Z = z * r * .150 * (1 + .1 * S(-.1, .1, x)); let Y = y * r * (.072 - .012 * x); if (Y > 0) Y += .010 * S(.04, .1, X) * Math.cos((Z + .096) / .064 * TAU); return [X - .005, Y + .075, Z]; }, 0, TAU, 28, -PI / 2, PI / 2, 14, { c: () => [0, .075, 0] }));
  for (let i = 0; i < 4; i++) { const z = -.099 + i * .066, c = curl[i], sp = (i - 1.5) * .022;
    const P = c ? [[.07, .092, z], [.128, .080, z], [.150, .012, z * .98], [.112, -.062, z * .97], [.030, -.086, z * .96], [-.036, -.062, z * .96]] : [[.06, .088, z], [.13, .096, z + sp * .4], [.21 * ln[i] + .02, .092, z + sp], [.29 * ln[i] + .02, .074, z + sp * 1.7], [.35 * ln[i] + .02, .046, z + sp * 2.2]];
    g.add(digit(P, t => r0[i] * (1 - .20 * t) * (1 + .05 * Math.sin(t * 15)))); }
  const T = kind === 'grip' || kind === 'point' ? [[-.075, .060, .035], [-.108, .035, -.055], [-.100, -.016, -.118], [-.050, -.058, -.142], [.008, -.070, -.150]] : kind === 'fist' ? [[-.06, .05, .02], [-.075, .0, -.08], [-.02, -.05, -.135], [.06, -.07, -.12]] : [[-.055, .060, -.01], [-.035, .055, -.12], [.03, .050, -.205], [.09, .045, -.265]];
  g.add(digit(T, t => .052 * (1 - .22 * t)));
  /* wrist stub, hidden by the wristband */
  g.add(G.sphere(.088, 14, 10).move(-.075, .078, .085));
  return g.scale(HS);
};
const WR = [-.085 * HS, .080 * HS, .105 * HS];        // wrist joint in right-hand space
const PALM = [.012, -.012, 0];                         // where a held rod passes

/* =====================================================================  TOOLS  */
const HK = [0, .118, .43], HB = [0, .60, 1.46];        // handle neck and butt in spatula space
const HDIR = V.norm(V.sub(HB, HK)), GRIPT = .66, GRIP = V.lerp(HK, HB, GRIPT);
const buildSpat = () => {
  /* blade: tapered plate with a bevelled front edge, slightly dished */
  const w0 = .205, w1 = .245, z0 = .25, z1 = -.25, out = [], cr = (cx, cz, r, a0, a1) => { for (let i = 0; i <= 5; i++) { const a = L(a0, a1, i / 5); out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
  cr(w1 - .035, z1 + .035, .035, 0, -PI / 2); cr(-w1 + .035, z1 + .035, .035, -PI / 2, -PI); cr(-w0 + .07, z0 - .07, .07, PI, PI / 2); cr(w0 - .07, z0 - .07, .07, PI / 2, 0);
  const b = G.extrude(out, .024, .007).move(0, -.012, 0); b.each(k => { const z = b.p[k + 2], f = S(-.12, -.25, z); if (b.p[k + 1] > 0) b.p[k + 1] -= f * .015; });
  const rail = []; for (const s of [-1, 1]) rail.push(G.tube([[s * .218, .010, -.20], [s * .205, .014, 0], [s * .188, .012, .19]], .008, 6));
  const neck = G.tube(spline([[0, .006, .10], [0, .016, .24], [0, .055, .34], [0, .118, .43], [0, .16, .515]], 14), t => [L(.075, .034, S(.1, .6, t)), L(.012, .030, S(.1, .7, t))], 12);
  const blade = G.merge([b, ...rail, neck]);
  const at = t => V.lerp(HK, HB, t), fit = [];
  const cord = uvScale(G.tube(Array.from({ length: 9 }, (_, i) => at(L(.10, .95, i / 8))), t => [.044 + .006 * Math.cos(t * TAU), .050 + .007 * Math.cos(t * TAU)], 16, { caps: false }), 1, 1);
  const ring = (t, r, w) => { const a = at(t - w), c = at(t + w); fit.push(G.tube([a, V.lerp(a, c, .15), V.lerp(a, c, .5), V.lerp(a, c, .85), c], u => r * (.86 + .14 * Math.sin(u * PI)), 18)); };
  ring(.09, .064, .030); ring(.045, .050, .018); ring(.965, .064, .035);
  fit.push(G.torus(.038, .010, 16, 8).rotX(PI / 2).move(...at(1.035)));
  /* tassel at the butt */
  const e = at(1.05), tas = G.merge([G.tube([e, V.add(e, [0, -.07, .015]), V.add(e, [0, -.13, .02])], .008, 6), G.sphere(.022, 10, 8).move(e[0], e[1] - .14, e[2] + .02), G.lathe([[.008, -.30], [.030, -.29], [.026, -.2], [.016, -.15]], 10).move(e[0], e[1], e[2] + .02)]);
  return { blade, cord, fit: G.merge(fit), tas };
};
const buildFork = () => {
  /* carving fork: two long tines, twisted shank, same handle language. Tines' tip at the origin */
  const tine = s => G.tube(spline([[s * .012, .0, .0], [s * .042, .012, .10], [s * .056, .030, .26], [s * .050, .052, .38], [0, .078, .47]], 12), t => .006 + .013 * S(0, .5, t), 8);
  const shank = G.tube(spline([[0, .076, .46], [0, .105, .56], [0, .15, .70]], 10), t => [.020 + .005 * Math.sin(t * 40), .020 + .005 * Math.cos(t * 40)], 10);
  const a0 = [0, .15, .70], b0 = [0, .52, 1.42], at = t => V.lerp(a0, b0, t), rg = (t, r) => G.tube([at(t - .03), at(t - .01), at(t + .01), at(t + .03)], u => r * (.86 + .14 * Math.sin(u * PI)), 16);
  return { blade: G.merge([tine(-1), tine(1), shank]), cord: G.tube(Array.from({ length: 8 }, (_, i) => at(L(.06, .95, i / 7))), t => .043 + .006 * Math.cos(t * TAU), 14, { caps: false }), fit: G.merge([rg(.05, .058), rg(.965, .058)]), dir: V.norm(V.sub(b0, a0)), grip: at(.55) };
};
let geo = null;
const mkSpat = () => node({ name: 'spatula', kids: [node({ geo: geo.sp.blade, mat: mats.blade }), node({ geo: geo.sp.cord, mat: mats.cord }), node({ geo: geo.sp.fit, mat: mats.fit }), node({ geo: geo.sp.tas, mat: mats.trim2, shadow: false })] });
const mkFork = () => node({ name: 'fork', kids: [node({ geo: geo.fk.blade, mat: mats.steel }), node({ geo: geo.fk.cord, mat: mats.cord }), node({ geo: geo.fk.fit, mat: mats.fit })] });
/* hand holding a rod: frame in tool space */
const gripFrame = (dir, at, side) => { const y = side > 0 ? [.86, .50, 0] : [-.86, .50, 0], m = frame(dir, y, [0, 0, 0]); const o = V.sub(at, M.point(m, [PALM[0] * side, PALM[1], 0]).slice(0, 3)); m[12] = o[0]; m[13] = o[1]; m[14] = o[2]; return m; };

/* =====================================================================  FIRST-PERSON FOREARM (length l, wrist at z=0)  */
const buildForearm = l => {
  const skin = G.tube([[0, 0, 0], [0, 0, .12], [0, 0, .3], [0, 0, .55]], t => [.076 + .028 * t, .072 + .026 * t], 16, { caps: false });
  const band = uvScale(G.lathe([[.086, .03], [.104, .04], [.110, .08], [.110, .17], [.104, .21], [.088, .22]], 20).rotX(PI / 2), .7, .2);
  const cuff = uvScale(surf((a, v) => { const r = [.115, .138, .147, .144, .125][Math.round(v * 4)] || .15; return [Math.cos(a) * r, Math.sin(a) * r, .40 + v * .13]; }, 0, TAU, 22, 0, 1, 4, { c: p => [0, 0, p[2]] }), 1, .14);
  const sleeve = surf((a, v) => { const w = 1 + .035 * Math.sin(v * 34 + 2 * Math.sin(a * 2)) * (1 - v * .4), r = L(.128, .185, v) * w; return [Math.cos(a) * r, Math.sin(a) * r - .02 * Math.sin(v * PI), .49 + v * (l - .49)]; }, -PI / 2, PI * 1.5, 24, 0, 1, 26, { c: p => [0, 0, p[2]], uv: (a, v) => [a / TAU * 1.25, v * (l - .49)] });
  return { skin, band, cuff, sleeve };
};

/* =====================================================================  BODY GEOMETRY  */
const buildBody = () => {
  const o = {};
  const D = t => Math.sign(t) * (.55 * Math.abs(t) + .45 * t * t);                    // more vertices on the face
  o.head = surf((t, s) => headP(D(t) * PI, D(s) * PI / 2), -1, 1, 88, -.999, .999, 58, { c: O0 });
  const ear = s => surf((a, e) => { const r = .108 * (1 + .12 * Math.sin(e)); const x = Math.cos(e) * Math.cos(a), y = Math.sin(e), z = Math.cos(e) * Math.sin(a); const cup = Math.max(0, x) * (1 - .55 * gs(Math.hypot(y, z), .62)); return [s * (.505 + cup * .062 + Math.min(0, x) * .03), -.015 + y * r * 1.28 - z * .01, -.02 + z * r * .92 - cup * .03]; }, 0, TAU, 18, -PI / 2, PI / 2, 12, { c: () => [s * .505, -.015, -.02] });
  o.head.add(ear(1)).add(ear(-1)); o.head.add(G.cyl(.20, .17, .26, 20).move(0, -.55, -.08));
  o.eye = surf((a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], -PI / 2, PI / 2, 24, -PI / 2, PI / 2, 20, { c: O0 });
  o.mouth = surf((a, e) => headP(a, e, .006), -.66, .66, 30, -.96, -.20, 20, { c: O0 });
  /* brows: bold wedge strokes, thick inside, flicked up outside. Built for the +x side, inner end at the origin */
  const br = G.tube(spline([[-.030, -.012, .012], [.03, .006, .022], [.11, .036, .012], [.19, .050, -.028], [.262, .030, -.098]], 16), t => [.010 + .022 * Math.sin(C(t * 1.1 + .22) * PI) ** .6, .050 * (1 - t) ** .45 + .006], 10); uvScale(br, .3, 1);
  o.browL = br; o.browR = br.clone().scale(-1, 1, 1);
  /* hair: hugging cap with sideburns, hairline changes with the angle */
  const line = a => { a = Math.abs(a); return L(.70, -.30, S(.94, 1.16, a)) + .38 * S(1.18, 1.36, a) - .53 * S(1.55, 2.1, a); };
  const hair = surf((a, v) => { const l0 = line(a), e = L(l0, PI / 2 - .001, v), ed = S(0, .16, v), st = .006 * Math.sin(a * 46) * ed * (1 - v); return headP(a, e, .002 + .040 * ed + st); }, -PI, PI, 120, 0, 1, 26, { c: O0, uv: (a, v) => [a / TAU, v] });
  o.hair = hair;
  /* chin tuft and a trimmed jaw line */
  const tuft = surf((a, v) => { const e = L(-1.30, -.80, v), w = .095 * Math.sqrt(Math.max(.02, 1 - ((v - .55) / .56) ** 2)), k = Math.max(0, 1 - a * a) ** .5 * Math.max(0, Math.sin(PI * C(v * .96 + .02))) ** .6; const p = headP(Math.asin(C(a * w / (.5 * Math.cos(e)), -1, 1)), e, .058 * k - .008); p[1] -= .055 * k * S(.75, .2, v); p[2] += .02 * k; return p; }, -1, 1, 16, 0, 1, 16, { c: () => [0, -.3, 0], uv: (a, v) => [a * .10, v] });
  for (const q of [-1, 1]) { const P = [[.012, -.176], [.075, -.180], [.140, -.205], [.200, -.232], [.250, -.222]].map(([x, y]) => [q * x, y, zAt(x, y) + .008]); tuft.add(uvScale(G.tube(spline(P, 14), t => [.026 * Math.sin(C(t * .86 + .14) * PI) ** .7 + .001, .017 * Math.sin(C(t * .86 + .14) * PI) ** .7 + .001], 10), .12, .3)); }
  o.beard = tuft;
  /* topknot: gathered root, folded tail, white cord */
  const kn = [uvScale(digit([[0, .44, -.26], [0, .58, -.30], [0, .665, -.26], [0, .70, -.14], [0, .675, .02], [0, .63, .13]], t => .080 - .012 * Math.sin(t * PI) + .012 * S(.6, .9, t)), .6, 1), uvScale(G.sphere(.115, 18, 12).scale(1, .75, 1).move(0, .52, -.27), .8, 1)];
  o.knot = G.merge(kn); o.knotCord = G.merge([G.torus(.092, .018, 20, 8).rotX(.35).move(0, .600, -.292), G.torus(.090, .016, 20, 8).rotX(.35).move(0, .630, -.296), G.tube(spline([[.02, .62, -.38], [.06, .60, -.46], [.05, .50, -.52]], 8), .014, 8), G.tube(spline([[-.02, .62, -.38], [-.07, .59, -.45], [-.09, .51, -.50]], 8), .014, 8)]);
  /* ---- torso ---- */
  o.coat = surf((a, y) => torP(a, y, .012 * gs(y + .42, .2) * Math.sin(a * 9)), -PI, PI, 72, -1.02, 1.30, 40, { uv: (a, y) => [a / TAU * 4.2, y + .42] });
  o.under = surf((u, y) => torP(u * L(.05, .92, S(.12, 1.34, y)), y, .010), -1, 1, 14, .12, 1.36, 14); o.under.add(surf((a, y) => torP(a, y, L(-.02, .02, S(1.5, 1.2, y))), -PI, PI, 32, 1.18, 1.62, 10));
  const lap = (s, off) => surf((u, t) => { const y = L(1.37, -.10, t), a = s * (L(.98, -.10, S(-.05, .97, t) * .96 + .04 * t)) + u * .085 * (1 - .15 * t), up = 1 - Math.abs(u) ** 6; return torP(a, y + .012 * u * s, off + .030 * up); }, -1, 1, 8, 0, 1, 30, { c: p => [0, p[1], -.2], uv: (u, t) => [u * .08, t * 1.7] });
  const backCol = surf((a, u) => { const p = torP(PI + a * 2.18, 1.33 + .05 * u, .05 + .02 * (1 - u * u)); return p; }, -1, 1, 28, -1, 1, 6, { uv: (a, u) => [a, u * .1] });
  o.trim = G.merge([lap(-1, .014), lap(1, .034), backCol]);
  /* sash with a side knot */
  o.sash = surf((a, v) => torP(a, L(-.36, -.02, v), .030 + .028 * (1 - Math.abs(v * 2 - 1) ** 5)), -PI, PI, 60, 0, 1, 8, { uv: (a, v) => [a / TAU * 4, v * .34] });
  o.sash2 = G.merge([surf((a, v) => torP(a, L(-.225, -.155, v), .062 + .016 * Math.sin(v * PI)), -PI, PI, 60, 0, 1, 5, { uv: (a, v) => [a * .7, v * .1] }), G.sphere(.085, 16, 12).scale(1, .9, .7).move(.27, -.19, .60), ...[[-.10, 1], [.06, -1]].map(([dx, q]) => G.tube(spline([[.27, -.20, .63], [.27 + dx * .5, -.36, .67], [.27 + dx, -.55, .64], [.27 + dx * 1.3 + .02 * q, -.74, .60]], 12), t => [.040 + .02 * t, .012], 8))]);
  /* apron */
  o.apron = surf((a, v) => { const y = L(-.98, -.30, v), p = torP(a, y, .036 + .020 * (1 - v) + .012 * Math.sin(a * 11) * (1 - v)); return p; }, -1.25, 1.25, 36, 0, 1, 12, { uv: (a, v) => [a * .7, v * .7] });
  o.crest = G.merge([G.torus(.085, .010, 26, 8).rotX(PI / 2), G.tube(spline([[0, -.055, 0], [-.045, -.02, 0], [-.030, .022, 0], [0, .070, 0]], 10), t => [.012 + .02 * Math.sin(t * PI), .010], 8), G.tube(spline([[0, -.055, 0], [.048, -.015, 0], [.030, .030, 0], [.045, .055, 0]], 10), t => [.010 + .014 * Math.sin(t * PI), .010], 8)]);
  /* legs and clogs */
  const leg = s => uvScale(G.tube(spline([[s * .26, -.80, 0], [s * .30, -1.2, .03], [s * .30, -1.62, .02], [s * .29, -2.02, .0]], 14), t => [.285 - .10 * S(.5, 1, t) + .01 * Math.sin(t * 24), .30 - .11 * S(.5, 1, t)], 20), 1.4, 1.2);
  o.pants = G.merge([leg(1), leg(-1), G.sphere(.55, 24, 12).scale(1, .42, .85).move(0, -.92, .02)]);
  const foot = s => G.merge([G.box(.27, .06, .56, .03).move(s * .30, -2.13, .08), G.box(.25, .10, .07, .015).move(s * .30, -2.20, .22), G.box(.25, .10, .07, .015).move(s * .30, -2.20, -.06)]);
  o.clogs = G.merge([foot(1), foot(-1)]); o.socks = G.merge([1, -1].map(s => G.sphere(.13, 16, 12).scale(1, .72, 1.75).move(s * .30, -2.03, .09)));
  /* ---- limbs, unit length along +z ---- */
  o.upper = surf((a, v) => { const r = L(.262, .205, v) * (1 + .03 * Math.sin(v * 21 + a)) * Math.sqrt(C((v + .02) * 14)); return [Math.cos(a) * r, Math.sin(a) * r, v - .02]; }, -PI / 2, PI * 1.5, 24, 0, 1, 18, { c: p => [0, 0, p[2]], uv: (a, v) => [a / TAU * 1.35, (1 - v) * .9 + .4] });
  o.elbow = uvScale(G.sphere(.205, 20, 14), 1.35, .4);
  o.fore = surf((a, v) => { const r = L(.200, .185, v) * (1 + .04 * Math.sin(v * 24 + 2 * Math.sin(a))); return [Math.cos(a) * r, Math.sin(a) * r, v * .50]; }, -PI / 2, PI * 1.5, 24, 0, 1, 10, { c: p => [0, 0, p[2]], uv: (a, v) => [a / TAU * 1.35, (1 - v) * .4 + .06] });
  o.foreSkin = G.tube([0, .2, .35, .5, .65, .8, .92, 1].map(z => [0, 0, z]), t => [.10 + .062 * gs(t - .42, .34) - .012 * S(.8, 1, t), .096 + .052 * gs(t - .42, .34) - .012 * S(.8, 1, t)], 18, { caps: false });
  o.foreCuff = uvScale(surf((a, v) => { const r = [.165, .212, .222, .216, .180][Math.round(v * 4)] || .18; return [Math.cos(a) * r, Math.sin(a) * r, .54 - v * .13]; }, 0, TAU, 22, 0, 1, 4, { c: p => [0, 0, p[2]] }), 1.3, .14);
  o.foreBand = uvScale(G.lathe([[.095, .79], [.118, .80], [.126, .84], [.126, .91], [.118, .95], [.098, .96]], 20).rotX(PI / 2), .8, .2);
  o.foreCuff.add(o.foreBand);
  o.shoulder = 0;
  return o;
};

/* =====================================================================  HATS (head space; sit on y≈.33)  */
const buildHats = () => {
  const H = {}, ringA = (r, e0, e1, off) => surf((a, v) => headP(a, L(e0(a), e1(a), v), off + .016 * (1 - Math.abs(v * 2 - 1) ** 4)), -PI, PI, 72, 0, 1, 6, { c: O0, uv: (a, v) => [a / TAU * 3, v * .12] });
  const lo = a => .50 - .16 * S(.6, 2.4, Math.abs(a)), hi = a => .72 - .13 * S(.6, 2.4, Math.abs(a));
  const headband = () => ringA(0, lo, hi, .046);
  const tails = G.merge([[.07, .10, 1], [-.05, .02, -1]].map(([dx, dy, s]) => surf((u, t) => [dx * t * 2.2 + u * .055 * (1 + .3 * t) + .06 * Math.sin(t * 5 + s) * t, .16 - t * .62 + dy * t, -.535 - .22 * Math.sin(t * 1.7) - .015 * u], -1, 1, 4, 0, 1, 14, { raw: true, uv: (u, t) => [u * .06, t * .6] })));
  const knotB = G.sphere(.062, 14, 10).scale(1.2, .9, .8).move(0, .175, -.545);
  const flameCrest = z => { const f = (pts, r) => G.tube(spline(pts, 10), t => [r * Math.sin(C(t * .9 + .12) * PI) + .003, .014], 10); return G.merge([f([[0, -.05, z], [-.03, -.01, z + .004], [-.018, .04, z], [.008, .085, z - .015]], .030), f([[.01, -.05, z], [.045, -.012, z], [.032, .025, z - .002], [.05, .055, z - .012]], .018), f([[-.01, -.05, z], [-.05, -.02, z], [-.044, .012, z - .004], [-.062, .036, z - .012]], .014)]); };
  /* toque: straight band, pleated balloon crown with a soft lean */
  const toque = (h, puff) => { const prof = table([[0, .455], [.10, .462], [.32, .475], [.50, .50], [.68, .545 * puff], [.80, .56 * puff], [.90, .48 * puff], [.955, .28], [.97, .02]]); return surf((a, v) => { const y = v * .97, p = 1 + (.030 + .035 * S(.45, .8, v)) * Math.cos(a * 14) * S(.27, .42, v) * S(1.0, .85, v), r = prof(y)[0] * p, ly = y * h; return [Math.sin(a) * r * 1.03 + .10 * v * v * h, .335 + ly - .05 * v * v * Math.sin(a), Math.cos(a) * r * .985 - .05 - .10 * v * v * h]; }, -PI, PI, 112, 0, 1, 34, { c: p => [0, p[1] - .02, -.05], uv: (a, v) => [a / TAU * 3, v * h] }); };
  const band = (y0, y1, r, e = .012) => surf((a, v) => { const k = r + e * (1 - Math.abs(v * 2 - 1) ** 6); return [Math.sin(a) * k * 1.03, L(y0, y1, v), Math.cos(a) * k * .985 - .05]; }, -PI, PI, 64, 0, 1, 6, { c: p => [0, p[1], -.05], uv: (a, v) => [a / TAU * 3, v * .2] });
  const T = toque(.98, 1), tb = band(.30, .52, .468), tb2 = band(.355, .42, .482, .010);
  H.hat_toque = () => node({ kids: [node({ geo: T, mat: mats.hatCloth }), node({ geo: tb, mat: mats.hatCloth }), node({ geo: tb2, mat: mats.trim }), node({ geo: H.crestZ, mat: mats.gold })] });
  H.crestZ = flameCrest(.0).scale(1.15).move(0, .40, .452);
  const hbW = headband(), hbK = G.merge([tails, knotB]), hbC = flameCrest(0).rotX(-.13).scale(1.25).move(0, .315, .515);
  H.hat_band = () => node({ name: 'knot', kids: [node({ geo: hbW, mat: mats.band }), node({ geo: hbK, mat: mats.bandD, name: 'tails' }), node({ geo: hbC, mat: mats.gold })] });
  /* straw kasa */
  const kP = [[1.02, -.16], [.98, -.135], [.72, .02], [.46, .16], [.22, .275], [.07, .335], [0, .345]], ks = G.lathe(kP, 64), kr = G.torus(1.005, .022, 64, 8).move(0, -.155, 0), kt = G.lathe([[.0, .33], [.075, .325], [.07, .37], [.035, .40], [0, .405]], 18);
  const cordK = G.merge([1, -1].map(s => G.tube(spline([[s * .50, .30, -.02], [s * .555, .02, .02], [s * .46, -.34, .10], [s * .20, -.555, .24], [0, -.62, .30]], 16), .016, 8)).concat([G.sphere(.034, 10, 8).move(0, -.62, .31)]));
  H.hat_kasa = () => node({ kids: [node({ pos: [0, .36, -.05], rot: [-.20, 0, .04], kids: [node({ geo: ks, mat: mats.straw }), node({ geo: G.merge([kr.clone(), kt.clone()]), mat: mats.trim })] }), node({ geo: cordK, mat: mats.trim })] });
  /* topknot with a lacquer comb and gold pins */
  const pins = G.merge([G.tube([[-.24, .60, -.33], [0, .62, -.30], [.24, .64, -.27]], .012, 8), G.sphere(.030, 12, 10).move(.255, .642, -.268), G.sphere(.030, 12, 10).move(-.255, .598, -.332)]);
  H.hat_knot = () => node({ name: 'knot', kids: [node({ geo: pins, mat: mats.gold }), node({ geo: G.merge([ringA(0, a => .60 - .25 * S(.6, 2.4, Math.abs(a)), a => .665 - .24 * S(.6, 2.4, Math.abs(a)), .044)]), mat: mats.trim })] });
  /* fox festival mask worn on the side */
  const mk = surf((a, e) => { const x = Math.sin(a) * Math.cos(e), y = Math.sin(e), z = Math.cos(a) * Math.cos(e); const w = .235 * (1 + .1 * y) * (y < 0 ? 1 + .45 * y : 1); let X = x * w, Y = y * .235, Z = z * .10; const sn = gs(X, .055) * gs(Y + .085, .055); Z += .105 * sn; Z += .02 * gs(Math.abs(X) - .12, .05) * gs(Y + .03, .06); return [X, Y, Z]; }, -PI / 2, PI / 2, 40, -PI / 2, PI / 2, 34, { c: () => [0, 0, -.05] });
  const foxEar = s => surf((a, v) => { const r = .078 * Math.max(0, 1 - v) ** .8; return [s * (.135 + .045 * v) + Math.sin(a) * r, .165 + v * .185, .0 + Math.cos(a) * r * .42]; }, -PI, PI, 16, 0, .999, 8, { c: p => [s * .16, p[1], 0] });
  mk.add(foxEar(1)).add(foxEar(-1)); const mCord = G.merge([ringA(0, a => .30 + .10 * Math.sin(a), a => .345 + .10 * Math.sin(a), .042), G.tube(spline([[.52, .05, .22], [.56, -.12, .24], [.54, -.30, .26]], 8), .012, 6), G.sphere(.030, 12, 8).move(.54, -.32, .26)]);
  H.hat_mask = () => node({ name: 'knot', kids: [node({ geo: mk, mat: mats.mask, pos: [.37, .395, .27], rot: [-.55, .72, -.30], scale: 1.08 }), node({ geo: mCord, mat: mats.trim }), ] });
  /* crown toque: black pleats, gold crown points with jewels */
  const Tc = toque(.92, 1.02), pts = [], N = 10; for (let i = 0; i < N; i++) { const a = i / N * TAU, h = i % 2 ? .16 : .24, bx = Math.sin(a) * .505 * 1.03, bz = Math.cos(a) * .505 * .985 - .05; pts.push(surf((b, v) => { const r = .072 * Math.max(0, 1 - v) ** .9 + .002; const lx = Math.sin(b) * r, lz = Math.cos(b) * r * .28; return [bx + lx * Math.cos(a) + lz * Math.sin(a) + Math.sin(a) * .035 * v, .50 + v * h, bz - lx * Math.sin(a) + lz * Math.cos(a) + Math.cos(a) * .035 * v]; }, -PI, PI, 10, 0, 1, 6, { c: p => [bx, p[1], bz] }), G.sphere(.022, 10, 8).move(bx + Math.sin(a) * .04, .50 + h + .012, bz + Math.cos(a) * .04)); }
  const cr = G.merge([band(.30, .525, .482, .016), band(.30, .335, .495, .014), band(.49, .525, .495, .014), ...pts]), jw = G.merge(Array.from({ length: 5 }, (_, i) => { const a = (i - 2) * .42; return G.sphere(i === 2 ? .048 : .032, 14, 10).scale(1, 1.2, 1).move(Math.sin(a) * .515 * 1.03, .412, Math.cos(a) * .515 * .985 - .05); }));
  H.hat_crown = () => node({ kids: [node({ geo: Tc, mat: mats.crownCloth }), node({ geo: cr, mat: mats.gold }), node({ geo: jw, mat: mats.jewel })] });
  /* the catch hat: a toque held upside down, open end up, origin at the opening */
  const inn = surf((a, v) => { const r = .445 * Math.sqrt(Math.max(.01, 1 - v * v * .96)); return [Math.sin(a) * r, -.62 * v + .02, Math.cos(a) * r]; }, -PI, PI, 32, 0, 1, 12, { c: () => [0, 2, 0] });
  const outH = T.clone().move(0, -.335, .05).rotX(PI).scale(1), rim = G.torus(.462, .024, 40, 8).move(0, .015, 0);
  H.catchHat = () => node({ name: 'catchHat', kids: [node({ geo: outH, mat: mats.hatCloth }), node({ geo: inn, mat: mats.hatIn, shadow: false }), node({ geo: G.merge([rim, tb.clone().move(0, -.335, .05).rotX(PI)]), mat: mats.hatCloth }), node({ geo: tb2.clone().move(0, -.335, .05).rotX(PI), mat: mats.trim })] });
  return H;
};

/* =====================================================================  EXPRESSIONS
   top/low: lids, tilt: anger, lowc: smiling lower lid, by/ba: brow height/anger, op/sm/w/te/sk: mouth open, smile, width, clenched teeth, skew, fl: flushed face, ir: iris size */
const EX = {
  calm: { top: .52, tilt: .20, low: -.74, lowc: .18, by: .012, ba: .11, op: 0, sm: .85, w: .52, te: 0, sk: .5, fl: 0, ir: 1 },
  focus: { top: .54, tilt: .17, low: -.64, lowc: .10, by: .004, ba: .12, op: 0, sm: .38, w: .44, te: 0, sk: .5, fl: .1, ir: 1 },
  grin: { top: .44, tilt: .34, low: -.58, lowc: -.05, by: .006, ba: .26, op: .20, sm: .95, w: .60, te: 1, sk: .25, fl: .15, ir: 1.02 },
  laugh: { top: -.90, tilt: .0, low: .02, lowc: -.78, by: .055, ba: .02, op: .78, sm: .95, w: .58, te: 0, sk: 0, fl: .3, ir: 1 },
  roar: { top: .62, tilt: .55, low: -.72, lowc: .1, by: -.012, ba: .52, op: 1, sm: .22, w: .64, te: 0, sk: 0, fl: 1, ir: .80 },
  shock: { top: 1.05, tilt: -.10, low: -1.0, lowc: .3, by: .095, ba: -.16, op: .62, sm: -.45, w: .30, te: 0, sk: 0, fl: 0, ir: .66 },
  sad: { top: .30, tilt: -.38, low: -.74, lowc: .2, by: .030, ba: -.34, op: 0, sm: -.75, w: .38, te: 0, sk: 0, fl: 0, ir: 1.06 },
  proud: { top: .16, tilt: .22, low: -.52, lowc: -.10, by: .016, ba: .22, op: 0, sm: .90, w: .52, te: 0, sk: .9, fl: .1, ir: 1 },
  serene: { top: -.70, tilt: 0, low: -.30, lowc: .45, by: .03, ba: .06, op: 0, sm: .60, w: .42, te: 0, sk: 0, fl: 0, ir: 1 }
};

/* =====================================================================  POSES  body-local; right hand is at -x. z = butt direction of the held tool, y = back of the hand  */
const hf = (side, finger, back) => { const x = side > 0 ? finger : V.mul(finger, -1); return { z: V.cross(x, back), y: back }; };
const HIPL = { p: [.90, -.10, .20], ...hf(-1, [-.72, -.42, .30], [.55, .15, .75]), g: 'fist' };
const HOLDR = { p: [-.92, .42, .60], z: [.22, -.94, .16], y: [-.95, -.1, .32], g: 'grip', tool: 1 };
const POSES = {
  idle: t => ({ spine: [.02 + .012 * Math.sin(t * 1.9), .06 * Math.sin(t * .7), 0], head: [0, .10 * Math.sin(t * .55), .03 * Math.sin(t * .8)], R: { ...HOLDR, p: [-.92, .42 + .02 * Math.sin(t * 1.9), .60] }, L: HIPL, ex: 'calm' }),
  hero: t => ({ spine: [-.10, .22, -.05], head: [-.10, -.24, .05], R: { p: [-1.02, 1.78 + .02 * Math.sin(t * 2), .34], z: [.42, -.90, -.05], y: [-.80, -.35, .45], g: 'grip', tool: 1 }, L: HIPL, ex: 'grin' }),
  crossarms: t => ({ spine: [-.07 + .012 * Math.sin(t * 1.6), 0, 0], head: [-.05, .06 * Math.sin(t * .6), .02], R: { p: [.40, .40, .74], z: [-.42, -.88, .08], y: [.1, .15, .98], g: 'grip', tool: 1 }, L: { p: [-.40, .52, .84], ...hf(-1, [-.92, .30, -.12], [.05, .25, .96]), g: 'fist' }, ex: 'proud' }),
  bow: t => { const k = S(0, .35, t) * (1 - S(1.5, 2.0, t % 3)); return { spine: [.62 * k, 0, 0], head: [.26 * k, 0, 0], R: { p: L3([-.92, .30, .45], [-.55, -.36, .95], k), z: [.1, -.4, -.9], y: [-.9, .3, .2], g: 'fist' }, L: { p: L3([.92, .30, .45], [.55, -.36, .95], k), z: [-.1, -.4, -.9], y: [.9, .3, .2], g: 'fist' }, ex: k > .5 ? 'serene' : 'calm' }; },
  spin: t => ({ turn: TAU * TF.ease.inOut(C(t / .9)), spine: [-.04, 0, .10], head: [0, 0, .06], R: { p: [-1.52, 1.02, .30], z: [.96, -.12, .1], y: [0, .9, .4], g: 'grip', tool: 1 }, L: { p: [1.52, 1.10, .30], ...hf(-1, [.92, .30, .1], [0, .5, -.86]), g: 'open' }, ex: 'laugh' }),
  pointsky: t => ({ spine: [-.12, -.16, .10], head: [-.20, .12, -.05], R: { p: [-.98, 2.02 + .03 * Math.sin(t * 3), .25], ...hf(1, [-.18, .97, .05], [-.1, .05, -1]), g: 'point' }, L: { ...HIPL }, ex: 'grin' }),
  victory: t => { const b = Math.abs(Math.sin(t * 4.2)); return { dy: .20 * b, spine: [-.10, .08 * Math.sin(t * 4.2), .06 * Math.sin(t * 4.2)], head: [-.14, 0, -.06 * Math.sin(t * 4.2)], R: { p: [-1.10, 1.86 + .05 * b, .24], z: [.48, -.88, 0], y: [-.8, -.4, .4], g: 'grip', tool: 1 }, L: { p: [1.10, 1.86 + .05 * b, .24], ...hf(-1, [.25, .95, .05], [.1, 0, -1]), g: 'fist' }, ex: 'laugh' }; },
  facepalm: t => ({ spine: [.18, -.05, 0], head: [.30, .07 * Math.sin(t * 5) * S(1.4, .3, t), -.06], R: { p: [-.12, 1.74, 1.17], ...hf(1, [.62, .76, -.20], [-.1, .32, .94]), g: 'open' }, L: HIPL, ex: 'sad' }),
  roar: t => { const s = .014 * Math.sin(t * 61), k = S(0, .16, t); return { dy: -.03, spine: [L(.25, -.14, k) + s, 0, s], head: [L(.2, -.16, k), s * 2, 0], R: { p: [-1.30, .92 + s, .56], z: [.30, -.94, .0], y: [-.75, -.1, .6], g: 'grip', tool: 1 }, L: { p: [1.30, .92 - s, .56], ...hf(-1, [-.25, .1, .96], [.75, .55, .2]), g: 'fist' }, ex: 'roar' }; },
  juggle: t => { const a = t * 6.2, r = .10; return { balls: 1, spine: [-.03, .05 * Math.sin(a / 2), 0], head: [-.16, .10 * Math.sin(a / 2), 0], R: { p: [-.62, .42 + r * Math.sin(a), .82], ...hf(1, [.2, .1, .97], [-.05, -.98, .1]), g: 'open' }, L: { p: [.62, .42 - r * Math.sin(a), .82], ...hf(-1, [-.2, .1, .97], [.05, -.98, .1]), g: 'open' }, ex: 'grin' }; },
  wink: t => ({ spine: [.05, .20, -.07], head: [.02, -.16, .13], R: HOLDR, L: { p: [.58, .78, 1.06], ...hf(-1, [-.12, .08, .99], [.25, .97, 0]), g: 'point' }, ex: 'grin', wink: S(.12, .22, t % 2.6) * S(1.15, .95, t % 2.6) }),
  present: t => ({ spine: [-.02, .10, -.03], head: [.06, -.20, .05], R: { p: [-.62, .84 + .02 * Math.sin(t * 1.7), 1.02], z: [.10 + .10 * Math.sin(t * .9), -.97, .12], y: [.45, .1, .88], g: 'grip', tool: 1 }, L: HIPL, ex: 'proud' }),
  torch: t => ({ spine: [-.03, .10, -.03], head: [.02, -.22, .06], R: { p: [-.78, .80 + .02 * Math.sin(t * 2), .98], ...hf(1, [.25, .05, .96], [-.05, -.98, .1]), g: 'open' }, L: HIPL, ex: 'grin', fire: 1 }),
  sad: t => ({ spine: [.22, 0, 0], head: [.28, .05 * Math.sin(t), .05], R: { p: [-.86, -.22, .42], z: [0, .3, -.95], y: [-.95, 0, .2], g: 'grip', tool: 1 }, L: { p: [.86, -.22, .42], ...hf(-1, [0, -.9, .4], [.95, 0, .2]), g: 'open' }, ex: 'sad' })
};
function L3(a, b, k) { return V.lerp(a, b, k); }

/* =====================================================================  RIG  */
const B = { shown: false, pos: [0, 0, 2.75], rotY: PI, perform: false, pose: 'idle', pt: 0, pend: 0, ex: Object.assign({}, EX.calm), look: [0, 0], blink: 2, bl: 0, react: null, rt: 0, x: 0, wink: 0 };
const F = { main: null, off: null, trail: null, trail2: null, loose: 0, hx: 0, sway: [0, 0, 0], h2: [-3, .55, 1.35], hat: null, hb: 0 };
const zAt = (x, y) => { let a = Math.atan2(x, .45), e = Math.asin(C(y / .5, -1, 1)), p; for (let i = 0; i < 14; i++) { p = headP(a, e); a += (x - p[0]) * 1.6; e += (y - p[1]) * 1.6; } return p[2]; };
const mkHands = (side, mat) => { const n = node({}), h = {}; for (const k of ['grip', 'open', 'point', 'fist']) { h[k] = node({ geo: geo.hand[k][side > 0 ? 0 : 1], mat: mat || mats.hand, visible: k === 'open' }); n.add(h[k]); } return { n, h, cur: 'open', side, set(k) { if (k === this.cur) return; h[this.cur].visible = false; h[k].visible = true; this.cur = k; } }; };

const buildRig = () => {
  const b = geo.body = buildBody(), H = geo.hats = buildHats(), r = B.root = node({ name: 'chefBody', visible: false }), mt = B.mount = node({ name: 'chefMount', kids: [r] });
  const spine = B.spine = node({ pos: [0, -.3, 0] }), off = node({ pos: [0, .3, 0] }); spine.add(off);
  off.add(node({ geo: b.coat, mat: mats.coat }), node({ geo: b.under, mat: mats.under }), node({ geo: b.trim, mat: mats.trim }), node({ geo: b.sash.add(b.apron), mat: mats.trim }), node({ geo: b.sash2, mat: mats.trim2 }), node({ geo: b.crest, mat: mats.gold, pos: [.46, .80, .565], rot: [-.10, .42, 0] }));
  const head = B.head = node({ pos: [0, 1.42, .02] }), hin = B.hin = node({ pos: [0, .50, .04], scale: 1.10 }); head.add(hin); off.add(head);
  const ez = zAt(.19, .06) - .040; B.eyes = [-1, 1].map(s => node({ geo: b.eye, mat: s < 0 ? mats.eyeR : mats.eyeL, pos: [s * .190, .062, ez], rot: [-.04, s * .30, 0], scale: [.150, .166, .088], shadow: false }));
  const bz = zAt(.075, .235); B.browBase = [.072, .238, bz + .004]; B.brows = [node({ geo: b.browR, mat: mats.hair }), node({ geo: b.browL, mat: mats.hair })];
  B.beard = node({ geo: b.beard, mat: mats.hair }); B.knot = node({ kids: [node({ geo: b.knot, mat: mats.hair }), node({ geo: b.knotCord, mat: mats.trim2 })], pos: [0, -.10, .06], scale: [1.35, 1.35, 1.35] });
  hin.add(node({ geo: b.head, mat: mats.skin }), ...B.eyes, ...B.brows, node({ geo: b.mouth, mat: mats.mouth, shadow: false }), node({ geo: b.hair, mat: mats.hair }), B.beard, B.knot);
  B.hats = {}; for (const s of STY.hat) { const n = H[s.id](); n.visible = false; hin.add(n); B.hats[s.id] = n; }
  B.arms = [-1, 1].map(s => { const o = { s, up: node({ geo: b.upper, mat: mats.coat }), el: node({ geo: b.elbow, mat: mats.coat }), fo: node({ kids: [node({ geo: b.fore, mat: mats.coat }), node({ geo: b.foreSkin, mat: mats.hand }), node({ geo: b.foreCuff, mat: mats.trim })] }), hand: mkHands(-s), tool: s < 0 ? mkSpat() : mkFork(), p: [s * .9, .3, .5], z: [0, -1, 0], y: [s, 0, 0] }; r.add(o.up, o.el, o.fo, o.hand.n, o.tool); o.tool.visible = false; return o; });
  r.add(spine, node({ geo: b.pants, mat: mats.pants }), node({ geo: b.clogs, mat: mats.wood }), node({ geo: b.socks, mat: mats.white }));
  const eg = G.sphere(.12, 16, 12).scale(1, 1.3, 1); B.balls = [0, 1, 2].map(() => node({ geo: eg, mat: mats.white, visible: false })); r.add(...B.balls);
  /* small parts skip the extra passes */
  r.walk(n => { n.reflect = false; }); for (const n of off.kids) if (n.geo === b.coat || n.geo === b.trim) n.reflect = true; hin.kids[0].reflect = true; for (const id in B.hats) { const k = B.hats[id].kids[0]; if (k && id !== 'hat_kasa') k.reflect = true; } r.kids.slice(-6).forEach(n => { if (!B.balls.includes(n)) n.shadow = false; });
  TF.root.add(mt);
};
const buildFP = () => {
  const mk = side => { const a = buildForearm(2.5), sk = node({ geo: a.skin, mat: mats.fpSkin }), n = node({ kids: [sk, node({ geo: a.band.add(a.cuff), mat: mats.fpTrim }), node({ geo: a.sleeve, mat: mats.coatB })] }); return { side, arm: n, sleeve: n.kids[2], hand: mkHands(side, mats.fpHand), n: node({ visible: false }) }; };
  F.R = mk(1); F.L = mk(-1); for (const q of [F.R, F.L]) { q.n.add(q.arm, q.hand.n); TF.root.add(q.n); q.n.walk(k => { k.reflect = false; }); }
  F.sp = mkSpat(); F.fk = mkFork(); F.hatN = geo.hats.catchHat(); F.hatN.visible = false; TF.root.add(F.sp, F.fk, F.hatN); if (!TF.hand.anchor.parent) TF.root.add(TF.hand.anchor);
  F.trail = TF.trail({ color: '#dfe9ff', width: .11, life: .20, glow: .55 }); F.trail2 = TF.trail({ color: '#ffffff', width: .022, life: .30, glow: 1.6 });
};

/* two-bone arm in body space */
const pole = [0, 0, 0];
const solveArm = (o, sh, hm) => {
  const s = o.s, w = M.point(hm, [WR[0] * -s, WR[1], WR[2]]).slice(0, 3); let U = .70, Fo = .74; const d = V.sub(w, sh); let l = V.len(d); const mx = (U + Fo) * .985; if (l > mx) { const k = l / mx; U *= k; Fo *= k; } l = Math.max(l, .12); const dn = V.norm(d);
  pole[0] = s * (B.perform ? .62 : .75); pole[1] = -.62; pole[2] = -.45; const pr = V.sub(pole, V.mul(dn, V.dot(pole, dn))), pn = V.norm(pr), a = C((U * U + l * l - Fo * Fo) / (2 * l), -U, U), h = Math.sqrt(Math.max(0, U * U - a * a)), e = V.add(sh, V.add(V.mul(dn, a), V.mul(pn, h)));
  span(o.up, sh, e); o.el.pos = e; span(o.fo, e, w); setM(o.hand.n, hm);
};
const applyExpr = dt => {
  const e = B.ex; B.blink -= dt; if (B.blink < 0) { B.bl = 1; B.blink = TF.rand(1.6, 4.6); } B.bl = Math.max(0, B.bl - dt * 7); const cl = B.bl > 0 ? Math.sin(B.bl * PI) : 0;
  [mats.eyeR, mats.eyeL].forEach((m, i) => { const k = Math.max(cl, i ? B.wink : 0); m.p[0] = B.look[0] - (i ? .05 : -.05); m.p[1] = B.look[1]; m.p[2] = L(e.top, -.75, k); m.p[3] = L(e.low, -.28, k); m.p2[0] = L((i ? 1 : -1) * e.tilt, 0, k); m.p2[1] = L(e.lowc, i && B.wink > .3 ? -.55 : .35, k); m.p2[2] = e.ir; m.p2[3] = 1; });
  B.brows.forEach((n, i) => { const s = i ? 1 : -1; n.pos = [s * B.browBase[0], B.browBase[1] + e.by - (i ? B.wink * .05 : 0) - .02 * Math.max(0, e.ba), B.browBase[2]]; n.rot = [0, 0, s * (e.ba - .06)]; });
  const m = mats.mouth; m.p[0] = mats.skin.p[0] = e.op; m.p[1] = e.op; m.p[2] = e.sm; m.p[3] = e.w; m.p2[0] = e.te; m.p2[1] = e.sk; mats.skin.p[3] = e.fl; B.beard.pos = [0, -e.op * .125, -.01 * e.op];
};
const vd = (a, b, k) => { a[0] += (b[0] - a[0]) * k; a[1] += (b[1] - a[1]) * k; a[2] += (b[2] - a[2]) * k; };
const fireT = { t: 0 };
const st = { sp: [0, 0, 0], hd: [0, 0, 0], dy: 0 };
const rigUpdate = (dt, snap) => {
  const r = B.root, t = (B.pt += dt), hand = TF.hand; if (B.pend && t > B.pend) { B.pose = 'idle'; B.pt = 0; B.pend = 0; }
  const P = (POSES[B.pose] || POSES.idle)(t), k = snap ? 1 : 1 - Math.exp(-dt * (B.pose === 'roar' ? 22 : 11)); if (B.rt > 0) B.rt -= dt; else B.react = null;
  let ex = EX[B.react || P.ex] || EX.calm; const live = B.perform; let spT = P.spine, hdT = P.head;
  if (live) { /* cooking for real: lean and look at the work */
    const hx = hand.pos[0], hz = hand.pos[2], sgn = Math.cos(B.rotY) < 0 ? 1 : -1; B.x = TF.damp(B.x, hx * .42, 5, dt); const rel = (hx - B.x) * sgn, far = C((1.1 - hz) / 2.2);
    spT = [.10 + .52 * far, -rel * .24, rel * .09 + .02 * Math.sin(t * 2)]; const up = hand.lift > .3 || (TF.game.focus && TF.game.focus.v && TF.game.focus.v.H > 1.2 && TF.game.focus.v.t < TF.game.focus.v.T * .7) ? 1 : 0;
    hdT = [L(.16 - .30 * far, -.42, up), -rel * .20 + .10 * Math.sin(t * .9), rel * .05]; if (!B.react) ex = up ? EX.grin : TF.game.focus ? EX.focus : EX.calm; B.look[0] = TF.damp(B.look[0], C(-rel * .16, -.25, .25), 8, dt); B.look[1] = TF.damp(B.look[1], up ? .16 : -.16, 8, dt);
  } else { B.x = 0; const lt = Math.sin(t * .43 + 2 * Math.sin(t * .21)); B.look[0] = TF.damp(B.look[0], lt > .7 ? .16 : lt < -.8 ? -.16 : 0, 9, dt); B.look[1] = TF.damp(B.look[1], 0, 9, dt); }
  const rate = snap ? 1 : 1 - Math.exp(-dt * 16); for (const q in B.ex) if (typeof B.ex[q] === 'number') B.ex[q] += ((ex[q] === undefined ? 0 : ex[q]) - B.ex[q]) * rate; B.wink = P.wink && !live ? P.wink : TF.damp(B.wink, 0, 12, dt);
  vd(st.sp, spT, k); vd(st.hd, hdT, k); st.dy = L(st.dy, live ? 0 : P.dy || 0, k);
  r.pos[0] = B.pos[0] + B.x; r.pos[1] = B.pos[1] + st.dy; r.pos[2] = B.pos[2]; r.rot[1] = B.rotY + (live ? 0 : P.turn || 0); B.spine.rot = st.sp.slice(); B.head.rot = st.hd.slice();
  const sm = M.mul(M.trs(B.spine.pos, B.spine.rot, B.spine.scl), M.trs([0, .3, 0], [0, 0, 0], [1, 1, 1])), inv = live ? M.inv(r.matrix()) : null;
  for (const o of B.arms) {
    const sh = M.point(sm, [o.s * .72, .96, .0]).slice(0, 3); let hm;
    if (live) { const w = o.s < 0 ? F.mw : F.ow; hm = M.mul(inv, w.m); o.hand.set(w.k); o.tool.visible = false; }
    else { const q = o.s < 0 ? P.R : P.L; vd(o.p, q.p, k); vd(o.z, q.z, k); vd(o.y, q.y, k); hm = frame(o.z, o.y, o.p); o.hand.set(q.g); o.tool.visible = !!q.tool; if (q.tool) setM(o.tool, M.mul(hm, o.s < 0 ? geo.invSp : geo.invFk)); }
    solveArm(o, sh, hm);
  }
  B.balls.forEach((n, i) => { n.visible = !live && !!P.balls; if (n.visible) { const u = ((t * 6.2 / TAU) / 1.5 + i / 3) % 1, right = u < .5, v = (u % .5) * 2, x = right ? L(-.62, .62, v) : L(.62, -.62, v); n.pos = [x, .56 + 5.0 * v * (1 - v), .92 + (right ? .05 : -.05)]; n.rot = [t * 7 + i, 0, t * 5]; } });
  /* flame sample dancing on the palm */
  if (P.fire && !live && dt > 0 && (fireT.t -= dt) < 0) { fireT.t = .06; const w = M.point(r.matrix(), [B.arms[0].p[0] + .05, B.arms[0].p[1] + .14, B.arms[0].p[2] + .12]), f = flameSet(); TF.puff({ pos: [w[0] + TF.rand(-.05, .05), w[1], w[2] + TF.rand(-.05, .05)], vel: [0, TF.rand(.7, 1.3), 0], size: TF.rand(.20, .30), size2: .06, life: TF.rand(.45, .7), color: f.mid, color2: f.outer, shape: 2, add: true, rot: 0, glow: 1.6 }); TF.puff({ pos: [w[0], w[1] + .02, w[2]], vel: [0, .5, 0], size: .15, size2: .05, life: .35, color: f.core, shape: 2, add: true, rot: 0, glow: 1.6 }); if (Math.random() < .4) TF.puff({ pos: [w[0], w[1] + .2, w[2]], vel: [TF.rand(-.3, .3), TF.rand(.6, 1.2), TF.rand(-.3, .3)], size: .012, life: .9, color: f.ember, shape: 8, add: true, glow: 4, wind: 2 }); }
  if (P.fire && !live) { const w = M.point(r.matrix(), [B.arms[0].p[0], B.arms[0].p[1] + .4, B.arms[0].p[2] + .1]); TF.flash([w[0], w[1], w[2]], flameSet().light, .8 + .15 * Math.sin(t * 23), 4); }
  applyExpr(dt);
};

/* =====================================================================  FIRST-PERSON ARMS AND TOOLS  */
F.mw = { m: M.id(), k: 'grip' }; F.ow = { m: M.id(), k: 'grip' };
const placeArm = (q, hm, kind, elbow) => { setM(q.hand.n, hm); q.hand.set(kind); const w = M.point(hm, [WR[0] * q.side, WR[1], WR[2]]).slice(0, 3), d = V.sub(elbow, w), l = V.len(d); span(q.arm, w, elbow); q.arm.scl[2] = 1; q.sleeve.scl[2] = Math.max(.6, (l - .1) / 2.5); q.sleeve.pos[2] = .49 * (1 - q.sleeve.scl[2]); };
const tools = (dt, fp) => {
  const h = TF.hand, h2 = TF.hand2, p = h.pos, lh = TF.opt.leftHand ? -1 : 1, body = !fp, bz = B.pos[2], sw = F.sway;
  /* sway: velocity tilts the blade, with lag */
  const vx = C(h.vel[0], -9, 9), vz = C(h.vel[2], -9, 9); sw[0] = TF.damp(sw[0], vz * .035, 14, dt); sw[1] = TF.damp(sw[1], vx * .040, 12, dt); sw[2] = TF.damp(sw[2], -vx * .045, 14, dt); F.hx = TF.damp(F.hx, p[0], 9, dt);
  const up = C((.95 - TF.gl.w / TF.gl.h) / .3), ex = fp ? C(F.hx * .62 + (1.12 + .9 * up) * lh, -2.7 - .2 * up, 2.7 + .2 * up) : p[0] * .42 + .55, ez = fp ? 3.0 : bz - .2, yaw = C(Math.atan2(ex - p[0], ez + .4 - p[2]) * (fp ? .55 : .7), -.75, .75) + sw[1] * .5;
  const lift = C(h.lift * .16, 0, .5), rx = h.tilt + sw[0] - lift * .5, sp = F.sp; sp.pos = p.slice(); sp.rot = [rx, yaw + h.twirl, sw[2]]; sp.visible = !h.hidden; TF.hand.anchor.rot = [rx, 0, sw[2]];
  /* while the blade twirls the fingers let go and wait under the handle */
  const tw = Math.abs(((h.twirl + PI) % TAU + TAU) % TAU - PI), tl = Math.abs(h.tilt), let1 = h.hidden || tw > .5 || tl > 1.5 ? 1 : 0; F.loose = TF.damp(F.loose, let1, let1 ? 26 : 16, dt); const base = M.trs(p, [let1 ? sw[0] : rx, yaw + (let1 ? 0 : h.twirl), sw[2]], [1, 1, 1]); const mine = body ? geo.gripR : lh > 0 ? geo.gripR8 : geo.gripL8; let hm = M.mul(base, mine);
  if (F.loose > .02) { hm = hm.slice(); hm[13] -= .16 * F.loose; hm[14] += .10 * F.loose; } F.mw.m = hm; F.mw.k = F.loose > .5 ? 'open' : 'grip';
  /* second hand */
  const tgt = h2.target, rest = [h2.pos[0] * (lh > 0 || tgt ? 1 : -1), h2.pos[1], h2.pos[2]]; if (!tgt && fp) { rest[0] += .55 * lh; rest[1] += .02 * Math.sin(TF.gl.time * 1.7); } if (body && !tgt) { rest[0] = B.x - 1.0; rest[1] = .30 + .02 * Math.sin(TF.gl.time * 1.7); rest[2] = bz - 1.75; }
  for (let i = 0; i < 3; i++) F.h2[i] = TF.damp(F.h2[i], rest[i], tgt ? 30 : 9, dt); const q = F.h2, fl = tgt ? Math.sin(C(1 - h2.t / .5) * PI) : 0, e2x = fp ? C(q[0] * .7 - .95 * lh, -3.1, 3.1) : B.x - .6, yaw2 = C(Math.atan2(e2x - q[0], (fp ? 3.4 : bz + .2) - q[2]) * .6, -.8, .8), hatOn = F.hat && fp;
  const fk = F.fk; fk.pos = [q[0], q[1] + .25 * fl, q[2]]; fk.rot = [-.08 - .22 * fl, yaw2, fl * .45 * lh]; fk.visible = !hatOn; F.ow.m = M.mul(M.trs(fk.pos, fk.rot, [1, 1, 1]), lh > 0 || body ? geo.gripFL : geo.gripFR); F.ow.k = 'grip';
  /* catch hat */
  F.hatN.visible = !!F.hat && !B.titleish; if (F.hat) { F.hb = Math.max(0, F.hb - dt * 1.7); const s = F.hat.side, w = Math.sin((1 - F.hb) * 15) * F.hb; F.hatN.pos = [TF.fxd(s * 2.50), .60 - .16 * w, 1.02]; F.hatN.rot = [-.20 + .05 * Math.sin(TF.gl.time * 1.6), 0, -s * .10 + .05 * w]; F.hatN.scl = [.88 * (1 + .10 * w), .88 * (1 - .16 * w), .88 * (1 + .10 * w)]; if (hatOn) F.ow.m = M.mul(M.trs(F.hatN.pos, F.hatN.rot, [1, 1, 1]), frame([-.96 * -s, .1, -.1], [-s * .0, .25, .97], [0, -.13, .47])); }
  if (fp) { const main = lh > 0 ? F.R : F.L, off = lh > 0 ? F.L : F.R, pk = C((.95 - TF.gl.w / TF.gl.h) / .5) /* tall screens see further down the arm */; placeArm(main, F.mw.m, F.mw.k, [ex, -.25 + .7 * pk, ez + 1.9 * pk + C(p[2] * .35, -.2, .4)]); const hs = hatOn ? F.hat.side : 0; placeArm(off, F.ow.m, F.ow.k, hatOn ? [TF.fxd(hs * 2.55), -.45, 3.2] : [e2x, -.25 + .7 * pk, 3.3 + 1.9 * pk]);
    /* thin out the sleeve while it reaches across the grill */
    const rch = Math.max(S(.15, -.7, p[2]), tgt ? S(.2, -.6, q[2]) : 0); let cov = 0; if (TF.input.touch) { let v = TF.game.focus && TF.game.focus.v; if (v && Array.isArray(v.l)) v = v.l.find(o => o.at || o.to) || null; const at = v && (v.to || v.at), c = at && typeof at[0] === 'number' ? at.length === 2 ? [at[0], v.y || .05, at[1]] : at : null; if (c) { const J = o => TF.cam.project(o), a = J(c), e = J([c[0] + (v.r || .45), c[1], c[2]]), hw = J(M.point(F.mw.m, [0, 0, 0])), el = J([ex, .1, Math.min(ez + 1.5, 4)]), ux = el.x - hw.x, uy = el.y - hw.y, t = C(((a.x - hw.x) * ux + (a.y - hw.y) * uy) / (ux * ux + uy * uy || 1)), gap = Math.hypot(a.x - hw.x - ux * t, a.y - hw.y - uy * t), r = Math.abs(e.x - a.x); cov = S(r * 1.25, r * .6, gap); } }
    F.fade = TF.damp(F.fade || 0, Math.max(rch * .62, cov * .72), 10, dt); F.fadeH = TF.damp(F.fadeH || 0, cov * .6, 10, dt); mats.coatB.alpha = mats.fpTrim.alpha = mats.fpSkin.alpha = 1 - F.fade; mats.fpHand.alpha = F.fadeH < .02 ? 1 : 1 - F.fadeH; }
  /* ribbons on fast moves and twirls */
  const spd = Math.hypot(h.vel[0], h.vel[2]), fast = !h.hidden && (spd > 4.2 || (let1 && tw > .3)); if (fast && dt > 0) { const m = M.trs(sp.pos, sp.rot, [1, 1, 1]); F.trail.push(M.point(m, [0, .02, -.05])); F.trail2.push(M.point(m, [.22, .03, -.22])); }
};

/* =====================================================================  STYLE  */
const flameSet = () => { const f = FLAMES[style.flame] || FLAMES.flame_classic; return Object.assign({ id: style.flame, list: [f.core, f.mid, f.outer] }, f); };
const setStyle = (s = {}) => {
  for (const k in s) if (STY[k] && STY[k].some(q => q.id === s[k])) style[k] = s[k]; if (!geo) return style;
  const c = COATS[style.coat], sp = SPATS[style.spatula], F2 = TF.lin, put = (m, h) => TF.setColor(m, h);
  for (const m of [mats.coat, mats.coatB]) { put(m, m === mats.coat ? c.base : TF.mixHex(c.base, '#000000', .30)); m.p[0] = c.k; m.p[1] = 1; m.p2 = [...F2(c.second), 0]; }
  for (const m of [mats.trim, mats.fpTrim]) { put(m, m === mats.trim ? c.trim : TF.mixHex(c.trim, '#000000', .2)); m.p[1] = 0; m.p2[3] = c.metal ? 1 : 0; } put(mats.trim2, c.trim2);
  put(mats.blade, sp.blade); mats.blade.p[0] = sp.k; mats.blade.p2 = [...F2(sp.glow || '#000'), 1]; put(mats.cord, sp.cord); mats.cord.p2 = [...F2(sp.under), sp.k === 3 ? 1.5 : sp.k === 5 ? .8 : 0]; put(mats.fit, sp.fit);
  if (F.trail) { F.trail.color(sp.trail); F.trail2.color(sp.trail); }
  for (const id in B.hats) B.hats[id].visible = id === style.hat; const n = B.hats[style.hat]; B.knot.visible = n.name === 'knot'; TF.emit('style', Object.assign({}, style)); return style;
};

/* =====================================================================  BACKDROP behind the chef, for reverse shots only  */
let back = null;
const buildBack = () => {
  const r = node({ name: 'chefBackdrop', pos: [0, 0, 5.6] }), wall = TF.mat({ color: '#5b2a1c', pat: 'chef_stuff', rough: .6, coat: .2, p: [3, 0, 0, 0] }), dk = TF.mat({ color: '#2b1512', pat: 'chef_stuff', rough: .45, coat: .4, p: [3, 0, 0, 0] }), pap = TF.mat({ color: '#ffd9a0', emit: '#ff8a32', glow: 1.15, rough: .8 }), cream = TF.mat({ color: '#e9dcc0', rough: .35, coat: .5 }), blue = TF.mat({ color: '#28447c', rough: .3, coat: .6 }), jade = TF.mat({ color: '#2f6a55', rough: .25, coat: .7 }), cl = TF.mat({ color: '#13264f', pat: 'chef_cloth', rough: .85, p: [2, 0, 0, .55], p2: [.55, .66, .8, 0], double: true });
  const add = (g, m, p, o = {}) => r.add(node(Object.assign({ geo: g, mat: m, pos: p, shadow: false, reflect: false }, o)));
  add(G.box(18, 7.4, .2), wall, [0, 1.4, .5]); for (let i = -4; i <= 4; i++) add(G.box(.16, 7, .22, .03), dk, [i * 2.05, 1.4, .36]);
  for (const y of [.55, 1.75, 2.95]) { add(G.box(17, .10, .62, .02), dk, [0, y, .12]); }
  const rg = TF.rng(11); for (let row = 0; row < 3; row++) for (let i = 0; i < 24; i++) { const x = -7.4 + i * .64 + rg.range(-.08, .08), y = [.60, 1.80, 3.0][row], w = rg.int(0, 4); if (Math.abs(x) < 1.35 && row < 2) continue; const m = rg.pick([cream, blue, jade, cream]);
    if (w === 0) add(G.lathe([[.10, 0], [.12, .02], [.12, .34], [.05, .44], [.045, .58], [.055, .60], [0, .60]], 14), m, [x, y, .02]); else if (w === 1) for (let k = 0; k < 4; k++) add(G.lathe([[.07, 0], [.14, .03], [.22, .11], [.20, .11], [.1, .04], [0, .03]], 16), m, [x, y + k * .055, .02]); else if (w === 2) add(G.lathe([[.12, 0], [.19, .06], [.20, .2], [.12, .31], [.10, .34], [0, .36]], 16), m, [x, y, .02]); else for (let k = 0; k < 6; k++) add(G.lathe([[.1, 0], [.24, .035], [.23, .045], [0, .02]], 18), m, [x, y + k * .035, .02]); }
  /* noren curtain in the middle */
  for (let i = 0; i < 4; i++) add(surf((u, v) => [(i - 1.5) * .68 + u * .32, 2.95 - v * 1.9, -.42 + .05 * Math.sin(u * 4 + i) * v], -1, 1, 8, 0, 1, 10, { raw: true, uv: (u, v) => [u * .32 + i * .68, (1 - v) * 1.9] }), cl, [0, 0, 0]); add(G.cyl(.04, .04, 3.1, 12).rotZ(PI / 2), dk, [0, 2.97, -.42]);
  const lan = G.lathe(Array.from({ length: 19 }, (_, i) => { const t = i / 18; return [(.16 + .25 * Math.sin(t * PI) ** .6) * (1 - .035 * (i % 2)), t * .86 - .43]; }), 22); for (const x of [-4.3, -2.75, 2.75, 4.3]) { add(lan.clone(), pap, [x, 3.35, -.85]); add(G.cyl(.17, .17, .07, 18, .01), dk, [x, 3.80, -.85]); add(G.cyl(.17, .17, .07, 18, .01), dk, [x, 2.90, -.85]); }
  add(G.box(18, .3, .3, .04), dk, [0, 4.35, -.6]); add(G.box(18, .06, 5), dk, [0, -2.25, -2.2]);
  back = TF.bake(r); back.visible = false; TF.root.add(back);
};

/* =====================================================================  CINEMATICS  */
const cine = { playing: false, force: false, view: null, t: 0, side: 0, slot: null, port: null };
const cam = TF.cam, post = TF.post, asp = () => TF.gl.w / TF.gl.h || 1.78;
/* wide or tall screens: keep the chef in frame */
const fit = (eye, at, fov, shift = 0) => { const a = asp(); if (a < 1.5) { const k = Math.min(2.2, 1.5 / a); fov = 2 * Math.atan(Math.tan(fov * PI / 360) * L(1, k, .75)) * 180 / PI; at = [at[0] + shift * S(1.5, .8, a), at[1] + .35 * S(1.4, .7, a), at[2]]; } return { eye, at, fov }; };
const hold = (fn, ease = .3, hard = true) => { const m = TF.opt.motion, t0 = m ? fn(1.2) : null; cam.cut = { pose: m ? () => t0 : fn, t: hard || m ? ease : 0, dur: 1e9, ease }; };
const release = (ease = .3, hard = false) => { if (!cam.cut) return; if (hard) cam.cut = null; else { cam.cut.ease = ease; cam.cut.dur = cam.cut.t + ease; } };
const dofSet = (f, r) => { if (!cine.dof) cine.dof = [post.focus, post.range]; post.focus = f; post.range = r; }, dofBack = () => { if (cine.dof) { post.focus = cine.dof[0]; post.range = cine.dof[1]; cine.dof = null; } };
const leave = (hard = true) => { if (!cine.view) return; cine.view = null; release(.35, hard); dofBack(); B.perform = false; B.root.visible = B.shown; if (back) back.visible = false; };
const enter = (v, fn, f = 8, r = 4) => { killPortrait(); if (cine.view !== v) { cine.t = 0; cine.view = v; } hold(fn); dofSet(f, r); if (back) back.visible = !(TF.set && TF.set.reverse); };
const place = (pos, rotY) => { B.pos = pos.slice(); B.rotY = rotY; };
const HOME = [0, 0, 2.75], HZ = HOME[2];
/* title: over the heads of the audience, drifting; chef right of centre, left third free for the logo */
const titleCam = on => { if (!on) { if (cine.view === 'title') leave(); return; } if (!geo) return; place(HOME, PI); B.root.visible = true; B.perform = !!TF.game.S; B.pose = 'idle'; let x = 0;
  enter('title', t => { x = TF.damp(x, B.x, .8, 1 / 60); const a = Math.sin(t * .11), b = Math.sin(t * .073 + 1); return fit([x * .35 - .9 + a * 1.25, 2.35 + b * .2, -5.0 + .25 * b], [x * .55 + 1.38 + a * .1, 1.32 + .05 * b, 1.7], 38, -1.1); }, 7.6, 5); };
/* wardrobe: side = where on screen the chef stands */
const previewCam = (on, o = {}) => { if (!on) { if (cine.view === 'preview') { leave(); if (TF.game.mode === 'title') titleCam(true); } return; } if (!geo) return; cine.side = o.side === undefined ? 1 : o.side; cine.slot = o.slot || null; place(HOME, PI + .12); B.root.visible = true; B.perform = false;
  const near = { hat: [4.3, 2.2, 2.30], coat: [5.6, 1.3, 1.15], spatula: [4.7, 1.6, 1.62], flame: [5.2, 1.4, 1.35] }[cine.slot] || [6.6, 1.5, 1.35]; const c = cine.cur || (cine.cur = near.slice());
  enter('preview', t => { for (let i = 0; i < 3; i++) c[i] = TF.damp(c[i], near[i], 5, 1 / 60); const a = Math.sin(t * .35) * .30, d = c[0]; return fit([Math.sin(a) * d - .2, c[1] + .25, HZ - Math.cos(a) * d], [cine.side * d * .385, c[2] + .02 * d, HZ], 40, -cine.side * d * (asp() > 1 ? .1 : .385)); }, 7, 3); if (!B.pend) pose(cine.slot === 'spatula' ? 'present' : cine.slot === 'flame' ? 'torch' : 'idle'); };
/* results: chef in front of the audience, seen from the kitchen side, everyone looking at you */
const resultCam = (on, r) => { if (!on) { if (cine.view === 'result') leave(); return; } if (!geo) return; const s = r ? r.stars || 0 : 2; place([-.2, 0, 2.95], .28); B.root.visible = true; B.perform = false; B.pose = s >= 2 ? 'victory' : s === 1 ? 'bow' : r && r.kind !== 'shift' ? 'hero' : 'facepalm'; B.pt = 0; B.pend = 0; cine.stars = s;
  enter('result', t => { const u = TF.ease.out(C(t / 2.6)), a = Math.sin(t * .16) * .35; return fit([L(2.2, 1.2, u) + a, L(1.7, 2.3, u), L(6.0, 7.9, u)], [L(.3, 1.2, u) + a * .4, L(1.7, 1.42, u), L(2.4, 0, u)], 41, -1.2); }, 9, 6); if (back) back.visible = false; };
/* fly-in: hero shot from the audience, hard cut, sweep down behind the grill. The game is frozen for its length. */
const INTRO = 2.4, CUT = 1.12;
const endIntro = () => { if (!cine.playing) return; cine.playing = false; B.root.visible = B.shown; B.perform = false; cine.view = null; dofBack(); if (back) back.visible = false; if (cam.cut) release(.28); TF.game.stop = 0; };
const startIntro = () => { if (TF.simming || TF.opt.motion || !geo || (TF.capture && !cine.force)) return; cine.playing = true; cine.view = 'intro'; cine.t = 0; place(HOME, PI); B.shown = false; B.root.visible = true; B.perform = false; pose('hero'); B.pt = 0; dofSet(8, 5); if (back) back.visible = !(TF.set && TF.set.reverse); TF.game.stop = INTRO + .2;
  const b = cam.play; cam.cut = { t: .55, dur: INTRO + .55, ease: .55, pose: q => { const t = q - .55; if (t < CUT) { const u = TF.ease.out(t / CUT); return fit([L(1.9, .55, u), L(.75, 1.25, u), L(-3.2, -1.25, u)], [L(.1, .0, u), L(1.7, 1.85, u), HZ], 42); } const u = TF.ease.inOut(C((t - CUT) / (INTRO - CUT))); return { eye: V.lerp([4.4, 5.6, 5.9], b.eye, u), at: V.lerp([-1.2, .9, -2.6], b.at, u), fov: L(50, b.fov, u), dz: b.dz * u, dr: b.dr * u }; } }; };

/* corner portrait: the chef leans into the lower left corner. The camera and the pointer mapping never move. */
const killPortrait = () => { if (!cine.port) return; cine.port = null; B.mount.pos = [0, 0, 0]; B.mount.rot = [0, 0, 0]; B.mount.scl = [1, 1, 1]; slash.visible = false; B.root.visible = B.shown || !!cine.view; };
let slash = null;
const timing = () => { const f = TF.game.focus, v = f && f.v; return !!v && !(v instanceof TF.verbs.wait(0, 0).constructor); };
const portrait = (ps, dur = .95) => { if (TF.simming || TF.opt.motion || !geo || cine.view || B.shown || cine.port || asp() < 1.25) return; cine.port = { t: 0, dur }; pose(ps); B.pt = 0; B.root.visible = true; B.perform = false; place([0, 0, 0], 0); const c = flameSet(); TF.setColor(slash.mat, c.outer); slash.mat.emit = TF.lin(c.mid).map(v => v * .5); slash.visible = true; };
const portUpdate = dt => { const q = cine.port; if (!q) return; q.t += dt; if (q.t > q.dur || timing()) { killPortrait(); return; } const u = TF.ease.back(C(q.t / .16)), k = Math.min(u, 1.06) * (1 - TF.ease.in(C((q.t - q.dur + .16) / .16))), f = V.norm(V.sub(cam.at, cam.eye)), x = V.norm(V.cross(f, [0, 1, 0])), y = V.cross(x, f), dd = 1.6, hh = Math.tan(cam.fov * PI / 360) * dd, hw = hh * asp(), sc = hh * .44;
  const o = V.add(cam.eye, V.add(V.mul(f, dd), V.add(V.mul(x, L(-hw - .6, -hw + .74 * hh, k)), V.mul(y, -hh - sc * .62)))); setM(B.mount, axes(x, y, V.mul(f, -1), o)); B.mount.scl = [sc, sc, sc]; B.root.rot[1] = .22; TF.flash(V.add(o, V.add(V.mul(y, sc * 2.6), V.add(V.mul(f, -.9), V.mul(x, .5)))), '#ffe0c0', .55, 2.4);
  setM(slash, axes(x, y, V.mul(f, -1), V.add(cam.eye, V.add(V.mul(f, dd + .42), V.add(V.mul(x, L(-hw * 2.6, -hw * 1.2, k)), V.mul(y, -hh * .62)))))); slash.scl = [hh * 1.9, hh * .46 * k, 1]; };

/* dessert: two warm beams settle on the stage and the room dims for a moment */
let beams = null; const spot = { t: 9, v: 0 };
const spotUpdate = dt => { spot.t += dt; const k = spot.t < 2.6 ? S(0, .5, spot.t) * S(2.6, 1.7, spot.t) : 0, dv = k * .55; post.vignette += dv - spot.v; spot.v = dv; beams.visible = k > .01; if (beams.visible) { beams.kids.forEach((n, i) => { const w = (1 - S(0, 1.1, spot.t)) * (i ? 1 : -1); n.rot[2] = (i ? -.30 : .30) + w * .5; }); beamMat.color = TF.lin('#ffdca0').map(v => v * k * .20); TF.flash([0, 2.6, .6], '#ffdba6', 2.2 * k, 5); } };
let beamMat = null;

/* face light for reverse shots: grill glow from below, a soft key from the audience side, rims from the lanterns */
const keyDim = { on: false, was: 0, set: 0 };
const dimKey = on => { const l = TF.light; if (on) { if (!keyDim.on || l.keyPower !== keyDim.set) { keyDim.was = l.keyPower; keyDim.set = l.keyPower = keyDim.was * .42; keyDim.on = true; } } else if (keyDim.on) { if (l.keyPower === keyDim.set) l.keyPower = keyDim.was; keyDim.on = false; } };
const stageLight = () => { if (!B.root.visible || cine.port) return; const x = B.root.pos[0], z = B.root.pos[2], s = Math.cos(B.rotY) < 0 ? -1 : 1; TF.flash([x + 1.3 * s, 2.7, z + 2.6 * s], '#ffe6cc', .95, 7); TF.flash([x - 1.7 * s, 1.1, z + 1.9 * s], '#ff9a55', .34, 5); TF.flash([x - 1.5, 2.9, z - 1.6 * s], '#ffb05a', .8, 5); TF.flash([x + 1.6, 2.4, z - 1.5 * s], '#6f8cff', .6, 5); if (back && back.visible) { TF.flash([x + 2.6, 2.3, 4.0], '#ff9a4a', 1.5, 6); TF.flash([x - 2.8, 2.3, 4.0], '#ff9a4a', 1.5, 6); } };

/* =====================================================================  PUBLIC  */
const pose = (name, sec) => { if (!POSES[name]) name = 'idle'; B.pose = name; B.pt = 0; B.pend = sec || 0; };
const react = (ex, sec) => { B.react = ex; B.rt = sec; };
TF.chef = { style, styles: STY, setStyle, flameColors: flameSet, pose(name, sec) { if (!cine.playing) pose(name, sec); }, poses: Object.keys(POSES), titleCam, previewCam, resultCam, cine,
  showBody(on, pos, rotY) { if (!geo) return; killPortrait(); B.shown = !!on; if (on) { place(pos || HOME, rotY === undefined ? PI : rotY); B.perform = false; } B.root.visible = B.shown || !!cine.view; if (on) rigUpdate(0, true); },
  spatulaNode: () => mkSpat(), portrait, body: B,
  hat(on = true, side = -1) { if (!on || !geo) { F.hat = null; return null; } side = side > 0 ? 1 : -1; F.hat = { side, node: F.hatN, r: .42, pos: () => [TF.fxd(side * 2.50), .66, 1.02], swallow(n) { F.hb = 1; if (n && n.remove) n.remove(); } }; F.hatN.pos = [TF.fxd(side * 2.50), .60, 1.02]; F.hatN.visible = true; return F.hat; },
  hands: F };
cine.intro = startIntro; cine.skip = endIntro; cine.portrait = portrait; cine.spotlight = () => { spot.t = 0; };

/* the demo shift can start before or after 'mode', so look at the state every frame */
const isDemo = () => TF.game.S && TF.game.S.kind === 'demo';
TF.on('mode', d => { if (TF.simming || !geo) return; if (d.mode === 'play' && d.kind !== 'demo') { cine.cur = null; F.hat = null; leave(); killPortrait(); B.shown = false; B.root.visible = false; pose('idle'); if (d.kind === 'shift' || d.kind === 'attack') startIntro(); } else if (d.mode === 'title') { endIntro(); F.hat = null; if (cine.view === 'result') leave(); if (d.kind === 'demo' && cine.view !== 'preview' && !B.shown) titleCam(true); } });
TF.on('shiftEnd', r => { if (TF.simming || !geo || isDemo()) return; endIntro(); F.hat = null; resultCam(true, r); });
TF.on('phase', d => { if (d.phase === 'dessert' && !TF.simming && geo) spot.t = 0; });
TF.on('land', d => { if (TF.simming || !geo) return; const demo = isDemo(); if (demo) react(d.big > .6 ? 'roar' : d.q === 'perfect' ? 'laugh' : 'grin', d.big > .6 ? 1.1 : .8); else if (d.big >= .85) cine.want = { t: .06, p: TF.pick(['roar', 'hero', 'victory', 'wink']) }; });
TF.on('fail', () => { if (!TF.simming && isDemo()) react('shock', 1.1); });
TF.on('kiai', d => { if (d.on && !TF.simming && geo) { if (isDemo()) react('roar', 1.6); else cine.want = { t: .02, p: 'roar' }; } });
TF.on('throw', d => { if (F.hat && d.id === 'hat' && d.hit) F.hbT = .55; });
TF.on('results', () => { B.pt = 0; });

TF.mod({ name: 'chef',
  init() {
    mkMats(); Object.assign(mats, { steel: TF.mat({ color: '#cfd4da', pat: 'chef_tool', metal: 1, rough: .2, p: [0, 2, 0, 0] }), hatCloth: TF.mat({ color: '#d9d2c4', pat: 'chef_cloth', rough: .85, sss: .25, rim: .5, p: [-1, 0, 0, 1], p2: [1, 1, 1, 0] }), hatIn: TF.mat({ color: '#6a5f58', rough: .95, double: true }), crownCloth: TF.mat({ color: '#17121a', pat: 'chef_cloth', rough: .55, rim: .5, p: [-1, 0, 0, .8], p2: [1, .52, .08, 0] }), jewel: TF.mat({ color: '#d00a24', rough: .08, coat: 1, emit: '#ff1030', glow: .25 }), bandD: TF.mat({ color: '#b3161c', pat: 'chef_cloth', rough: .85, p: [-1, 0, 0, 1], p2: [1, 1, 1, 0], double: true }) });
    const g1 = {}; for (const k of ['grip', 'open', 'point', 'fist']) { const h = buildHand(k); g1[k] = [h, h.clone().scale(-1, 1, 1)]; }
    geo = { hand: g1, sp: buildSpat(), fk: buildFork() }; geo.gripR = gripFrame(HDIR, GRIP, 1); const g8 = V.lerp(HK, HB, .80); geo.gripR8 = gripFrame(HDIR, g8, 1); geo.gripL8 = gripFrame(HDIR, g8, -1); geo.gripFR = gripFrame(geo.fk.dir, geo.fk.grip, 1); geo.gripFL = gripFrame(geo.fk.dir, geo.fk.grip, -1); geo.invSp = M.inv(geo.gripR); geo.invFk = M.inv(geo.gripFL);
    buildRig(); buildFP(); buildBack();
    /* corner banner: a torn brush stroke, transparent at the tip */
    const sg = surf((u, v) => [u, v * (1 - .93 * C(u) ** 1.6) + .06 * Math.sin(u * 9 + v * 2) + .05 * Math.sin(v * 23) * C(u), 0], -1, 1, 30, -1, 1, 10, { raw: true }); sg.each(k => { const u = sg.p[k], j = k / 3 * 4, v = Math.abs(sg.p[k + 1]); sg.c[j + 3] = 1; const f = 1 - .75 * C(v); sg.c[j] = f; sg.c[j + 1] = f; sg.c[j + 2] = f; }); slash = node({ geo: sg, visible: false, shadow: false, reflect: false, mat: TF.mat({ color: '#ff4a12', unlit: true, double: true, alpha: .86 }) }); TF.root.add(slash);
    const cone = G.lathe([[.95, 0], [.10, 5.6]], 32, true); cone.each(k => { const f = 1 - C(cone.p[k + 1] / 5.6) * .8, j = k / 3 * 4; for (let i = 0; i < 3; i++) cone.c[j + i] = .25 + .75 * f; }); beamMat = TF.mat({ color: '#000', unlit: true, blend: 'add', double: true }); beams = node({ pos: [0, .02, .5], visible: false, kids: [0, 1].map(() => node({ geo: cone, mat: beamMat, shadow: false, reflect: false })) }); TF.root.add(beams);
    setStyle(style); rigUpdate(0, true);
    /* any press skips the fly-in; nothing else reaches the game while it runs */
    const sink = TF.input.sink; TF.input.sink = (t, d) => { if (cine.playing) { if (t === 'down' || t === 'pause' || t === 'tap') endIntro(); if (t !== 'pause') return; } sink(t, d); };
  },
  venue() { if (back) back.visible = back.visible && !(TF.set && TF.set.reverse); },
  frame(dt) {
    if (!geo) return; const g = TF.game, S0 = g.S; if (g.paused) dt = 0; cine.t += dt;
    if (cine.view === 'title') { B.perform = !!S0; if (g.mode === 'play' && !isDemo()) leave(); }
    if (cine.playing) { const c = cam.cut; if (!c || c.t - .55 >= INTRO) { endIntro(); TF.input.to(TF.input.x, TF.input.y); } else if (c.t - .55 > CUT) { B.root.visible = false; if (back) back.visible = false; } }
    if (F.hbT) { F.hbT -= dt; if (F.hbT <= 0) { F.hbT = 0; F.hb = 1; } }
    if (cine.want) { cine.want.t -= dt; if (cine.want.t <= 0) { const w = cine.want; cine.want = null; if (S0 && g.running && !timing()) portrait(w.p); } }
    spotUpdate(dt);
    const body = B.root.visible, fp = !!S0 && !cine.view && S0.phase !== 'over' && !isDemo(); F.R.n.visible = F.L.n.visible = fp; const work = fp || (body && B.perform && !!S0);
    B.titleish = !fp; if (work) tools(dt, fp); else { F.sp.visible = F.fk.visible = F.hatN.visible = false; }
    dimKey(body && !cine.port); if (body) { rigUpdate(dt, false); stageLight(); }
  },
  lens(dt) { if (geo) portUpdate(TF.game.paused ? 0 : dt); }
});
})();

