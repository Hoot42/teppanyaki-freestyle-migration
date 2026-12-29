/* TeppanYaki: Freestyle — food & prop models. Owner: FOOD agent.
   TF.food.make(kind, opts) -> Node. TF.food.kinds lists every kind. TF.food.warm() pre-builds all geometry (called on loading).

   RULES THAT HOLD FOR EVERY KIND
   · Origin is the bottom centre, resting on y=0. Whatever n.rot you set (flip by PI, tumble in the air) the model re-seats itself,
     so it still rests on y=0 and spins about its own middle. Never add your own height offset for a flip.
   · n.cook(under, over, d)  0 raw, 1 perfect, 1.12+ overdone, 1.8 burnt. `under` = the face that is down at rot 0. The game calls it for you on d.food.
     It also shows the sizzling oil edge while the dish cooks. Safe to call on props (no-op).
   · n.h = height, n.r = half width. n.pieces = array of separately movable child nodes when the food has several (each piece has .home = [x,y,z]).
     Take a piece away with TF.toWorld(piece) or otherNode.add(piece). Pieces re-seat themselves when rotated, too.
   · n.seedless randomness: opts.seed picks the variation. opts.scale scales. Geometry is shared: make() is cheap, TF.dispose(n) is safe.

   KIND            OPTS (default)                         EXTRAS
   egg             tone '#e9c39b'                         whole raw egg in shell, .30 wide .40 tall
   eggshell                                               n.halves [bottom, top]; n.open(v) 0 closed egg .. 1 two halves lying apart
   yolk            r .17                                  glossy raw yolk blob
   friedegg        shape 'round'|'heart'|'star'           n.white n.yolk; n.spread(v) 0..1 grows from a drop (default 1)
   tamago                                                 rolled omelette block
   onion           peeled false                           whole onion
   onionslice                                             one thick slice, all rings together, r .30
   onionrings      n 5                                    n.rings largest→smallest; n.stack(v) 0 flat nested .. 1 stacked volcano tower; n.lava(v) glow inside
   volcano         n 5                                    = onionrings already stacked (n.rings, n.stack, n.lava)
   shrimp          curl 1                                 n.body, n.tail (own node: TF.toWorld(n.tail))
   shrimpbody  tail                                       the two halves of a shrimp alone
   shrimprow       n 4, gap .27                           n.shrimps (= n.pieces), each with .body .tail
   steak                                                  .74 x .56 ribeye
   steakcubes      n 12, cols 4, gap .02                  n.cubes (= n.pieces); n.spreadOut(v) opens gaps
   rice            fried false                            mound with grains
   heartrice       fried false                            n.beat(v) 0..1 swells the heart
   ricebits        n 60, fried true                       loose layer of rice on the grill
   noodles         sauce true                             n.toss(v) 0..1 lifts and loosens the strands
   gyoza           n 5                                    n.pieces, joined by a crisp lace skirt n.skirt
   scallop         n 1                                    n.pieces
   zucchini        n 6                                    n.pieces: sliced rounds
   zucchinilong                                           whole zucchini, 1.0 long on x
   lobster                                                n.shell n.tailmeat; n.open(v) 0..1 lifts the meat out on top of the shell; 1.05 long on z, head to -z
   mushroom        n 1                                    shiitake with star cut, n.pieces
   butter                                                 n.melt(v) 0..1
   garlic          n 9                                    garlic chips
   greens          n 26                                   chopped scallion
   banana          peeled false                           whole, .7 long on x
   bananaslices    n 6                                    n.pieces
   pineapple       n 1                                    n.pieces: rings
   strawberry  lemon  lemonslice  cherry
   crepe           r .62                                  n.fold(v) 0..1 (half at .5, quarter at 1); n.brown(v) same as cook(v,v)
   mochi                                                  n.puff(v) 0..1
   icecream        flavor vanilla|matcha|strawberry|yuzu|black   n.melt(v) 0..1 puddle and drips
   sundae          flavor                                 n.melt(v)
   plate           shape 'round'|'square'|'leaf', glaze '#hex', size 1    (alias kinds plateround platesquare plateleaf). n.top = y of the surface
   bowl  cup       glaze                                  n.top
   eggbowl         n 4                                    n.eggs
   salt  pepper    (aliases saltshaker peppershaker)      shakers, .24 wide .42 tall
   oil  sauce      (aliases oilbottle saucebottle bottle) squeeze bottles, nozzle up
   torch                                                  kitchen torch; n.nozzle = local flame point [x,y,z]
   chefhat         color                                  tall hat, opening down (rot x PI = catch bowl)
   squirt                                                 squirt fish toy; n.nozzle
   golfball  coin                                                                                                       */
(() => {
'use strict';
const TF = window.TF, G = TF.geo, V = TF.v, TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, C = TF.clamp, L = TF.lerp;

/* ================================================================ surfaces
   Shared parameters: uP = (under, over, seed, mode). uP2 is per mode.
   Baked by the geometry helpers: vU = (normal.y*.5+.5, height 0..1), vC.a = distance from the middle 0..1 (not ambient occlusion). */
const LIB = `
/* how cooked is this point: faces take their own side, the walls brown from both hot faces inwards */
float fdK(vec2 u,float a,float b){float up=a*smoothstep(1.,.0,u.y+.45-.35*a),dn=b*smoothstep(1.,.0,1.45-u.y-.35*b);float w=1.-abs(u.x*2.-1.);return mix(mix(a,b,smoothstep(.3,.7,u.x)),max(up,dn),smoothstep(.45,.95,w));}
/* Maillard ramp: straw > gold > hazelnut > char. n is a 0..1 noise that decides which spots go first */
vec3 fdMail(vec3 raw,float k,float n,float str){float q=k*(.55+.9*n);float g=smoothstep(.3,.95,q)*str,b=smoothstep(.78,1.45,q)*str,c=smoothstep(1.2,1.72,k*(.66+.5*n));
 vec3 o=mix(raw,min(raw*1.02,vec3(.60,.25,.050)),g*.9);o=mix(o,vec3(.185,.052,.012),b*.92);return mix(o,vec3(.014,.010,.009),c*.96);}
float fdChar(float k,float n){return smoothstep(1.2,1.72,k*(.66+.5*n));}
/* embers creeping in the cracks of anything truly burnt */
vec3 fdEmber(vec3 p,float k){float c=smoothstep(1.55,1.8,k);if(c<.01)return vec3(0);p+=(vec3(vnoise(p*31.),vnoise(p*31.+7.),vnoise(p*31.+3.))-.5)*.07;float r=1.-abs(vnoise(p*19.)*2.-1.);return vec3(1.,.13,.015)*pow(r,22.)*smoothstep(.52,.74,vnoise(p*6.+3.))*c*(.7+.5*sin(uTime*3.+p.x*20.))*1.3;}
float fdRidge(vec3 p){return 1.-abs(vnoise(p)*2.-1.);}
`;
/* 1 — everything thin, wet and see-through: egg white, sizzling oil, lace, melted puddles */
TF.pattern('fd_wet', `
 float k=max(uP.x,uP.y),r=vC.a;vec3 P=vO*vec3(1.,.35,1.)+uP.z;s.ao=1.;float nv=clamp(dot(s.N,V),0.,1.),fr=pow(1.-nv,3.);
 if(uP.w<.5){ /* egg white: clear jelly sets to porcelain from the hot rim inwards, then frills brown */
  float n=fbm(P*7.),n2=vnoise(P*31.);
  float set=smoothstep(.0,.42,k*1.25-.55*(1.-abs(r-.62)*1.4)*(.65+.5*n)+.06);
  vec2 v=voro(P.xz*26.);float bub=smoothstep(.34,.05,v.x)*smoothstep(.62,.95,r);
  float lace=smoothstep(.55,1.,k)*smoothstep(.78,.97,r+(n-.5)*.34);
  vec3 w=mix(vec3(.62,.60,.48),vec3(.60,.585,.54),set);w=mix(w,vec3(.50,.48,.44),set*(1.-smoothstep(.0,.55,r))*.25);
  s.alb=fdMail(w,k*lace*1.3+max(0.,k-1.05)*2.3*smoothstep(.0,.8,r+n*.6),.35+.8*n2*n+.25*bub,1.);
  float hole=smoothstep(.17,.09,v.x)*smoothstep(.85,.97,r+(n-.5)*.2)*smoothstep(.5,.9,k);
  s.alpha=mix(.22+.55*fr+.12*r,.985,set)*(1.-hole);
  s.rough=mix(.07,mix(.2,.62,lace),set);s.sss=.4*set;s.coat=mix(1.,.5,set)*(1.-lace*.8);
  s.N=bump(s.N,(n*.012+n2*.0007+bub*.0016*(1.-hole))*set,1.);s.emit+=fdEmber(P,k)*lace;
 }else if(uP.w<1.5){ /* oil under cooking food: golden film, dancing bubbles hugging the edge */
  float a=atan(vO.z,vO.x),e=uP2.x;float w=vnoise(vec3(cos(a)*3.,sin(a)*3.,uTime*.7+uP.z));float edge=smoothstep(1.,.86,r+w*.13);
  vec2 q=vO.xz*uP2.y;float t=floor(uTime*9.),f=fract(uTime*9.);vec2 b=voro(q*24.+vec2(hash21(vec2(t,1.)),hash21(vec2(t,2.)))*.7);vec2 b2=voro(q*44.+t*1.7);
  float band=smoothstep(.6,.76,r)*smoothstep(1.,.9,r+w*.1);float bu=(smoothstep(.36,.3,b.x)-smoothstep(.27,.12,b.x)*.75)*(1.-f*.35)+smoothstep(.3,.2,b2.x)*.6;
  s.alb=mix(vec3(.62,.34,.07),vec3(1.,.86,.55),bu*band);s.rough=.06;s.coat=1.;s.alpha=(edge*(.16+.4*fr)+band*bu*.62)*e;s.N=bump(s.N,bu*.012*band,1.);s.emit+=vec3(.5,.24,.05)*bu*band*.25*e;
 }else if(uP.w<2.5){ /* crisp lace skirt that welds a row of gyoza */
  float n=fbm(P*6.);vec2 v=voro(P.xz*17.+n*1.6),v2=voro(P.xz*41.);float set=smoothstep(.35,.95,k);
  float hole=max(smoothstep(.36,.27,v.x+.5*(1.-smoothstep(.45,1.,r))),smoothstep(.26,.2,v2.x)*smoothstep(.7,.95,r));
  float net=smoothstep(1.,.93,r+(n-.5)*.3);s.alb=fdMail(mix(vec3(.8,.72,.55),vec3(.86,.62,.26),set),k*(.72+.5*r),.35+.6*n,1.);s.alpha=net*mix(.25+.4*fr,.96*(1.-hole),set);s.rough=mix(.08,.38,set);s.coat=.7*(1.-set*.5);s.N=bump(s.N,(v.x*.012+v2.x*.004)*set,1.);
 }else{ /* melted butter, ice cream, sauce: colour from the material */
  float n=fbm(vec3(cos(atan(vO.z,vO.x))*1.6,sin(atan(vO.z,vO.x))*1.6,uP.z));float e=smoothstep(1.,.93,r+n*.16);s.alpha*=e;s.rough=.09;s.coat=1.;s.sss=.5;s.N=bump(s.N,-smoothstep(.55,1.02,r+n*.16)*.05,1.);
  s.alb=mix(s.alb,s.alb*vec3(1.02,.9,.7),fbm(P*9.)*.5);
 }`, { defs: LIB });
/* 2 — beef: marbling, fat cap, seared crust with a wet sheen; cut cubes show the pink band */
TF.pattern('fd_meat', `
 float a=uP.x,b=uP.y,sd=uP.z+vI.r*37.;vec3 P=vO+sd;s.ao=1.;float k=fdK(vU,a,b),mx=max(a,b),mn=min(a,b);
 float n=fbm(P*8.),fi=vnoise(P*55.);vec3 W=P+vec3(vnoise(P*6.),0.,vnoise(P*6.+9.))*.16;
 float m1=pow(fdRidge(W*vec3(7.,5.,7.)),9.),m2=pow(fdRidge(W*vec3(15.,9.,15.)+4.),10.);float marb=clamp(m1*1.1*smoothstep(.3,.6,vnoise(P*4.+2.))+m2*.7*smoothstep(.35,.65,vnoise(P*5.)),0.,1.);
 float rho=vC.a;
 if(uP.w<.5){float c=length(vO.xz-vec2(.36,-.30)+(n-.5)*.10);marb=max(marb,smoothstep(.026,.008,abs(c-.36)));}
 float fat=uP.w<.5?smoothstep(.895,.935,rho+(n-.5)*.07):0.;marb=max(marb,fat);
 float heat=clamp(max(k,mx*.42*(1.-.5*vU.y)+mn*.6),0.,1.);
 vec3 lean=mix(vec3(.40,.018,.022),vec3(.19,.008,.012),n);lean=mix(lean,vec3(.50,.06,.055),fi*.2);vec3 fatc=mix(vec3(.62,.44,.36),vec3(.66,.54,.43),n);
 vec3 raw=mix(lean,fatc,marb*.9);vec3 done=mix(vec3(.25,.105,.062),vec3(.17,.066,.04),n);done=mix(done,vec3(.50,.28,.12),marb*.6);
 if(uP.w>.5){ /* cube: walls are the inside of the steak */
  float wall=smoothstep(.55,.95,1.-abs(vU.x*2.-1.));float e=min(vU.y,1.-vU.y)*2.+(n-.5)*.34;float pink=smoothstep(.14,.62,e)*(1.-smoothstep(1.04,1.5,mx))*wall;
  float grain=vnoise(vec3(P.x*14.,P.y*48.,P.z*14.));vec3 in1=mix(vec3(.50,.065,.058),vec3(.62,.15,.115),grain*.8);in1=mix(in1,vec3(.7,.42,.32),marb*.4);
  vec3 ring=mix(vec3(.36,.18,.12),vec3(.27,.12,.075),grain);s.alb=mix(raw,mix(ring,in1,pink),smoothstep(.12,.5,max(heat,mx)));
  float cr=k*(1.-wall)+wall*mx*smoothstep(.26,.0,e);s.alb=fdMail(s.alb,cr*1.24,.40+.75*n,1.);s.N=bump(s.N,grain*.004*wall+n*.02*(1.-wall)+fi*.0008,1.);s.rough=mix(.34,.3,cr);s.coat=.55*(1.-fdChar(cr,n));s.sss=.35*pink+.12;s.emit+=fdEmber(P,cr);
 }else{
  float face=smoothstep(.35,.75,abs(vU.x*2.-1.));s.alb=mix(raw,done,smoothstep(.12,.62,heat));
  /* crosshatch from the hot plate plus blotchy crust */
  float blot=fbm(P*vec3(13.,4.,13.)+3.);float bar=smoothstep(.25,.8,sin((vO.x*.8+vO.z*.6)*46.+n*2.)*.5+.5)*face;
  float cm=.46+.60*blot+.26*bar-.20*marb;s.alb=fdMail(s.alb,k*1.24,cm,1.);
  float ch=fdChar(k,cm);s.N=bump(s.N,(blot*.03*smoothstep(.2,1.,k)+fi*.0010+marb*.005+n*.010),1.);
  s.rough=mix(.30,mix(.36,.27,blot),smoothstep(.2,1.,k));s.rough=mix(s.rough,.85,ch);s.coat=mix(.75,.6*smoothstep(.35,.7,blot)+.2,smoothstep(.3,1.,k))*(1.-ch);s.sss=mix(.35,.1,heat);s.emit+=fdEmber(P,k);
 }`, { defs: LIB });
/* 3 — crustaceans. uP2 = (segments, kind: 0 shell 1 peeled 2 lobster shell 3 lobster meat 4 tail fan). vU = (round, along), vC.a = back 1 / belly 0 */
TF.pattern('fd_shell', `
 float a=uP.x,b=uP.y,k=max(a,b),kd=uP2.y;vec3 P=vO+uP.z+vI.r*13.;s.ao=1.;float bk=vC.a,al=vU.y,g=fract(al*uP2.x),n=fbm(P*9.),f=vnoise(P*60.);
 float c=smoothstep(.12,.72,k*1.1+(n-.5)*.5);float edge=smoothstep(.62,.98,g)*step(.02,al),lead=smoothstep(.0,.16,g);
 float side=mix(a,b,smoothstep(.35,.65,vU.x));
 vec3 raw,ck;float rg=.2,ct=.8,ss=.45;
 if(kd<.5){raw=mix(vec3(.20,.235,.225),vec3(.34,.36,.32),1.-bk);raw=mix(raw,vec3(.045,.07,.085),smoothstep(.35,.0,abs(g-.8))*bk*.75);raw*=.75+.5*f;
  ck=mix(vec3(.75,.36,.20),vec3(.78,.09,.018),smoothstep(.15,.85,bk*.75+edge*.55-.12));ck=mix(ck,vec3(.75,.50,.36),(1.-edge)*(1.-smoothstep(.2,.62,g))*.55);}
 else if(kd<1.5){raw=mix(vec3(.34,.35,.33),vec3(.20,.24,.25),bk);raw=mix(raw,vec3(.07,.10,.12),edge*bk*.75);
  ck=vec3(.58,.36,.27);float st=smoothstep(.22,.72,g+(n-.5)*.45)*smoothstep(.95,.86,g*.9)*smoothstep(.12,.55,bk);ck=mix(ck,vec3(.72,.058,.012),st*.96);ck=mix(ck,vec3(.78,.15,.05),smoothstep(.45,.95,bk)*.6);
  float vein=smoothstep(.95,1.,bk);ck=mix(ck,vec3(.86,.5,.36),vein*.4);rg=.24;}
 else if(kd<2.5){raw=mix(vec3(.030,.055,.085),vec3(.075,.10,.10),n);raw=mix(raw,vec3(.40,.17,.05),smoothstep(.62,.8,n)*.7+(1.-bk)*.35);
  ck=mix(vec3(.34,.012,.006),vec3(.50,.035,.010),n);ck=mix(ck,vec3(.60,.17,.05),(1.-bk)*.6+smoothstep(.72,.9,f)*.25);ck*=1.-.35*edge*step(1.,uP2.x);rg=.22;ct=1.;ss=.25;}
 else if(kd<3.5){raw=mix(vec3(.52,.53,.50),vec3(.60,.52,.44),n);ck=mix(vec3(.70,.58,.47),vec3(.72,.42,.28),n*.6);float st=smoothstep(.55,.95,g+(n-.5)*.4)*bk+smoothstep(.55,.8,n)*bk*.8;ck=mix(ck,vec3(.75,.08,.022),clamp(st,0.,1.)*.85);rg=.22;}
 else{float t=smoothstep(.25,1.,al);raw=mix(vec3(.13,.17,.18),vec3(.42,.20,.10),t);ck=mix(vec3(.80,.20,.05),vec3(.56,.025,.008),t);ck*=.75+.45*smoothstep(.2,.8,fract(bk*6.));rg=.2;ct=1.;ss=.5;}
 vec3 o=mix(raw,ck,c);
 if(kd>.5&&kd<1.5||kd>2.5&&kd<3.5)o=fdMail(o,side*.72,.0+.75*n,.7);else o=mix(o,o*vec3(.45,.22,.14),smoothstep(.9,1.4,k*(.5+.7*n)));
 float ch=fdChar(k*.96,.25+n*.8);o=mix(o,vec3(.014,.010,.009),ch*.95);
 s.alb=o*vC.rgb*.72;s.rough=mix(rg,.85,ch);s.coat=ct*(1.-ch);s.sss=ss*mix(1.,.8,c);
 s.N=bump(s.N,(lead*smoothstep(1.,.86,g)*.007*step(1.5,uP2.x)+n*.008+f*(kd>1.5&&kd<2.5?.005:.0016)),1.);s.emit+=fdEmber(P,k)*.8;`, { defs: LIB });
/* 4 — vegetables, rice, noodles, fruit, seared things. Mode decides the texture; colour comes from the material and vertex colours.
   uP2 = (gloss, sear strength, free, lift). lift raises noodles and jiggles rice */
TF.pattern('fd_food', `
 float a=uP.x,b=uP.y,m=uP.w,sd=uP.z+vI.r*41.;vec3 P=vO+sd;float rho=vC.a;s.ao=1.;float k=fdK(vU,a,b),mx=max(a,b),n=fbm(P*8.),f=vnoise(P*52.);vec3 base=s.alb;float ang=atan(vO.z,vO.x),R=length(vO.xz);
 float str=uP2.y,cm=.3+.75*n,h=n*.006+f*.0015;s.rough=mix(.5,.16,uP2.x);s.coat=uP2.x*.8;
 if(m<.5){}                                                             /* plain */
 else if(m<1.5){                                                        /* onion: juicy layers, veins, brown edges */
  float th=smoothstep(.1,.9,mx);float ln=smoothstep(.75,1.,sin(ang*46.+vnoise(P*5.)*3.)*.5+.5);base*=.86;base=mix(base,base*vec3(.90,.93,.80),ln*.4);base=mix(base,vec3(.78,.60,.30),th*.6);
  float top=smoothstep(.3,.9,abs(vU.x*2.-1.));cm=.22+.55*n+.35*top;str*=mix(.55,1.,top);h+=ln*.0012;s.sss=.75;
  if(uP2.z>.5){float w=R/uP2.w*uP2.z;float g=fract(w),gr=smoothstep(.13,.03,min(g,1.-g))*top*step(.5,w);base*=1.-.6*gr;h-=gr*.016;cm-=gr*.2;}
 }else if(m<2.5){                                                       /* zucchini round: dark skin, pale flesh, seed ring */
  float top=smoothstep(.4,.9,abs(vU.x*2.-1.));float q=rho+(n-.5)*.05;vec3 fl=mix(vec3(.80,.84,.42),vec3(.62,.76,.25),smoothstep(.3,.92,q));fl=mix(fl,vec3(.86,.88,.60),smoothstep(.62,.35,q)*.6);
  float sa=ang/6.2832*13.;float cell=length(vec2((fract(sa)-.5)*.5,(q-.42)*2.3));float seed=smoothstep(.19,.12,cell);fl=mix(fl,vec3(.90,.88,.62),seed*.8);h+=seed*.006;fl*=1.-.25*smoothstep(.05,.0,abs(cell-.19));
  vec3 sk=mix(vec3(.030,.115,.022),vec3(.10,.24,.05),smoothstep(.55,.75,vnoise(vec3(ang*9.,vO.y*3.,sd))));base=mix(sk,mix(vec3(.22,.42,.07),fl,smoothstep(.97,.90,q)),top);str*=mix(.45,1.,top);cm=.2+.6*n+.25*seed+.16*smoothstep(.6,.9,q);s.sss=.5;
 }else if(m<3.5){                                                       /* scallop: muscle fibres, buttery crust */
  float fb=vnoise(vec3(ang*26.,vO.y*3.,R*4.+sd));float top=smoothstep(.45,.9,abs(vU.x*2.-1.));base*=mix(vec3(1.),vec3(.93,.87,.78),fb*(1.-top));h+=fb*.010*(1.-top)+vnoise(P*30.)*.006*top;cm=.42+.42*n+.25*smoothstep(.55,.95,rho);str*=mix(.5,1.,top);s.sss=.7;base=mix(vec3(.86,.78,.68),base,smoothstep(.0,.6,mx));
 }else if(m<4.5){                                                       /* mushroom cap: suede, white star cut from vC */
  float cr=vnoise(P*vec3(22.,22.,22.));base*=.72+.55*cr;h+=cr*.006;s.sss=.2;s.rough=mix(.62,.34,mx);cm=.25+.6*n;
  float d=abs(sin(ang*3.))/3.*R,st=smoothstep(.017,.011,d)*step(.5,vU.x)*smoothstep(.95,.85,rho);base=mix(base,vec3(.90,.80,.60),st);h=mix(h,-.02,st);str*=1.-.5*st;if(vU.x<.42||rho<.24&&vU.y<.42)base=mix(vec3(.80,.66,.46),vec3(.55,.40,.24),smoothstep(.2,.8,sin(ang*60.)*.5+.5)*step(.24,rho));
 }else if(m<5.5){                                                       /* rice and noodles */
  s.sss=.55;cm=-.38+1.75*fbm(vW*6.+sd);str*=.9;h=f*.002;
 }else if(m<6.5){                                                       /* yolk: liquid gold under a skin, sets pale */
  float set=smoothstep(.75,1.35,mx);base=mix(base,vec3(.95,.52,.10),set*.7);base*=mix(vec3(1.),vec3(1.05,1.25,1.6),cube(1.-max(0.,dot(s.N,V)))*.35);s.rough=mix(.05,.38,set);s.coat=mix(1.,.3,set);s.sss=mix(1.,.6,set);h=mix(n*.002,n*.012+f*.003,set);k=max(0.,mx*1.12-.42)*smoothstep(-.2,1.,1.-vU.y+.3);cm=.2+.6*n;
 }else if(m<7.5){                                                       /* banana slice: cream, tri-star core */
  float q=rho;float st=smoothstep(.34,.1,q+.08*cos(ang*3.));base=mix(base,vec3(.93,.74,.36),st*.8);float sp=smoothstep(.09,.05,abs(q-.2))*smoothstep(.75,.9,sin(ang*9.)*.5+.5);base=mix(base,vec3(.10,.05,.02),sp*.8);base*=1.-.12*smoothstep(.05,.0,abs(q-.72));cm=.3+.6*n;s.sss=.7;
 }else if(m<8.5){                                                       /* pineapple: radial fibres */
  float fb=vnoise(vec3(ang*22.,R*9.,sd));base=mix(base,base*vec3(1.05,.80,.32),fb*.8);h+=fb*.010;cm=.18+.5*fb+.35*n;s.sss=.75;
 }else{                                                                 /* citrus wedge face */
  float sg=abs(fract(ang/6.2832*9.)-.5)*2.;float mem=max(smoothstep(.90,.98,sg)*step(.12,rho),smoothstep(.80,.84,rho));float pulp=vnoise(vec3(ang*30.,R*26.,2.));base=mix(base*(.75+.5*pulp),vec3(.97,.94,.78),mem);base=mix(base,vec3(.95,.66,.03),smoothstep(.93,.96,rho));h=pulp*.008*(1.-mem);s.sss=.9;s.coat=1.;s.rough=.12;
 }
 base*=.80;s.alb=fdMail(base,k,cm,str);float ch=fdChar(k,cm)*step(.01,str);s.rough=mix(s.rough,.88,ch);s.coat*=1.-ch;s.sss*=1.-ch*.9;s.N=bump(s.N,h,1.);s.emit+=fdEmber(P,k)*step(.01,str);`,
{ defs: LIB, vert: `if(uP.w>4.5&&uP.w<5.5&&uP2.w>0.){float l=uP2.w;p.y*=1.+l*(2.2+1.6*sin(p.x*9.+p.z*7.));p.xz*=1.+l*.16;p.x+=sin(p.y*7.+uTime*9.)*.05*l;p.z+=cos(p.y*6.+uTime*8.)*.05*l;}` });
/* 5 — batter, dough and cream. Modes: 0 crepe (fold) 1 mochi (puff) 2 gyoza skin 3 ice cream (melt) 4 rolled omelette. uP2.x animates the shape in the vertex shader */
TF.pattern('fd_batter', `
 float a=uP.x,b=uP.y,m=uP.w,rho=vC.a;vec3 P=vO+uP.z+vI.r*29.;s.ao=1.;float n=fbm(P*7.),f=vnoise(P*48.);vec3 base=s.alb;
 if(m<.5){ /* crepe: lace of bubbles, leopard rosettes, crisp caramel rim */
  float k=mix(a,b,smoothstep(.4,.6,vU.x));vec2 q=vec2(vO.x,vO.z)+uP.z;q+=(vec2(vnoise(P*9.),vnoise(P*9.+5.))-.5)*.10;vec2 v=voro(q*13.),v2=voro(q*25.);float up=smoothstep(.4,.6,vU.x);
  float ros=smoothstep(.30,.42,v.x)*smoothstep(.62,.45,v.x),lace=smoothstep(.10,.0,v2.y-v2.x);float rim=smoothstep(.88,1.,rho+(n-.5)*.10);
  float sw=sin(length(vO.xz+vec2(.05,.02))*70.+n*7.)*.5+.5;float cm=mix(.20+.62*ros*smoothstep(.32,.62,n)+.30*n+.24*lace+.07*sw,.16+.72*n+.09*sw+.16*lace,up)+rim*.55;
  base=mix(mix(vec3(.86,.70,.42),vec3(.93,.80,.52),n),base,.35);base=mix(vec3(.93,.85,.64),base,smoothstep(.0,.55,max(a,b)));
  s.alb=fdMail(base,k*1.02,cm,.95);float pin=smoothstep(.16,.10,v2.x)*(.4+.6*(1.-up));s.N=bump(s.N,n*.008+ros*.003-pin*.003,1.);s.rough=mix(.2,.52,smoothstep(.0,.6,max(a,b)));s.coat=.35;s.sss=.6;s.emit+=fdEmber(P,k);
 }else if(m<1.5){ /* mochi: powder white, a toasted crust that splits round the balloon */
  float k=fdK(vU,a,b),pf=uP2.x;float cr=smoothstep(.16,.24,length(vO.xz)+(n-.5)*.14);float bal=pf*(1.-cr)*smoothstep(.6,.9,vU.y);
  float cm=.26+.7*fbm(P*11.)+.25*smoothstep(.45,.8,rho);k*=1.-bal*.45;s.alb=fdMail(mix(vec3(.92,.89,.82),vec3(.95,.93,.88),n),k,cm,1.);
  float crack=smoothstep(.05,.0,abs(length(vO.xz)+(n-.5)*.14-.2))*pf*step(.7,vU.y);s.alb*=1.-.45*crack;s.N=bump(s.N,n*.014*(1.-bal)-crack*.02+f*.002,1.);s.rough=mix(.72,.28,bal);s.coat=bal*.7;s.sss=.75;s.emit+=fdEmber(P,k);
 }else if(m<2.5){ /* gyoza: silky translucent wrapper over green filling; the base fries to a crust */
  float w=smoothstep(.0,.8,max(a,b));base=mix(vec3(.90,.85,.74),vec3(.86,.76,.52),w);float fill=smoothstep(.75,.2,vU.y+(n-.5)*.5)*smoothstep(.1,.55,vU.y+.2);base=mix(base,base*vec3(.80,.86,.55),fill*w*.5);
  float k=max(a*smoothstep(.46,.04,vU.y+(n-.5)*.25),max(max(a,b)-1.1,0.)*2.6)+b*.42*smoothstep(.8,1.,vU.x);s.alb=fdMail(base,k,.32+.7*fbm(P*16.),1.);s.rough=mix(.5,.17,w);s.coat=.8*w;s.sss=.7;s.N=bump(s.N,n*.006+f*.002+smoothstep(.3,.0,vU.y)*fbm(P*22.)*.01,1.);s.emit+=fdEmber(P,k);
 }else if(m<3.5){ /* ice cream: scraped ridges turning to gloss */
  float me=uP2.x;float rg=fbm(vec3(vO.x*5.,vO.y*34.+n*5.,vO.z*5.)+uP.z);float dr=smoothstep(.45,.75,vnoise(vec3(atan(vO.z,vO.x)*4.,uP.z,0.))+me*.5-vU.y*.45);
  float wet=clamp(me*1.4+dr*.6+smoothstep(.35,.0,vU.y)*.5,0.,1.);s.alb=base*(.90+.16*rg);if(uP2.y>.5){float sp=smoothstep(.72,.80,vnoise(P*46.));s.alb=mix(s.alb,vec3(.05,.025,.012),sp*.75);}
  s.N=bump(s.N,(rg*.030+f*.004)*(1.-wet*.85),1.);s.rough=mix(.62,.12,wet);s.coat=wet;s.sss=.85;
 }else{ /* rolled omelette: spiral on the ends, tender gold outside */
  float k=max(a,b);float end=1.-vC.r;vec2 q=vO.zy-vec2(0.,.085);float an=atan(q.y,q.x)/6.2832;float sp=fract(length(q*vec2(.62,1.))*26.-an);float ln=smoothstep(.16,.04,min(sp,1.-sp))*end;
  s.alb=mix(vec3(.93,.60,.13),vec3(.95,.70,.22),n);s.alb=mix(s.alb,vec3(.70,.33,.05),ln*.8);s.alb=fdMail(s.alb,k*.9*(1.-end*.7)+.35*(1.-end),.15+.85*fbm(P*vec3(4.,14.,14.)),.9);s.N=bump(s.N,n*.008-ln*.01,1.);s.rough=.3;s.coat=.5;s.sss=.75;
 }s.alb*=m>1.5&&m<2.5?.80:m>.5&&m<3.5?.62:.74;s.sss*=.75;`,
{ defs: LIB, vert: `
 float md=uP.w,q=uP2.x;
 if(md<.5){p.y+=.010*sin(p.x*9.+p.z*4.)*sin(p.z*8.)*smoothstep(.1,.6,length(p.xz));if(q>0.){float f1=clamp(q*2.,0.,1.),f2=clamp(q*2.-1.,0.,1.);
  if(p.z>0.){float t=f1*3.1416,c=cos(t),d=sin(t),z=p.z,y=p.y;p.y=z*d+y*c+.034*(1.-c)*.5*smoothstep(0.,.1,z);p.z=z*c-y*d;n=vec3(n.x,n.z*d+n.y*c,n.z*c-n.y*d);}
  if(p.x>0.&&f2>0.){float t=f2*3.1416,c=cos(t),d=sin(t),x=p.x,y=p.y;p.y=x*d+y*c+.075*(1.-c)*.5*smoothstep(0.,.1,x);p.x=x*c-y*d;n=vec3(n.x*c-n.y*d,n.x*d+n.y*c,n.z);}
  p.z+=.26*f1;p.x+=.26*f2;}}
 else if(md<1.5&&q>0.){float r=length(p.xz);float t=smoothstep(.5,.95,aU.y);float d=exp(-r*r*34.)*t;p.y+=q*.25*d;p.xz*=1.+q*(.10+.28*t*exp(-r*r*60.));n=normalize(n+vec3(p.x,0.,p.z)*q*9.*d);}
 else if(md>2.5&&md<3.5&&q>0.){float y=aU.y;float a=atan(p.z,p.x);p.y*=1.-.66*q;float sag=(1.-y)*(1.-y);p.xz*=1.+q*(.30*sag+.10*sin(a*5.+uP.z)*sag+.08);n=normalize(n*vec3(1.,1.+1.6*q,1.));}` });
/* 6 — ceramics, shells, skins and small props. uP2.rgb = second colour.
   Modes: 0 reactive glaze 1 painted porcelain 2 eggshell 3 onion paper 4 berry 5 citrus/banana skin 6 golf ball 7 coin 8 cloth 9 gourd skin 10 glossy plastic/metal by vertex colour (vC.a = metal) */
TF.pattern('fd_glaze', `
 float m=uP.w;vec3 P=vO+uP.z;float n=fbm(P*6.),f=vnoise(P*70.),R=length(vO.xz),ang=atan(vO.z,vO.x),q=vC.a;vec3 c2=uP2.rgb;s.ao=1.;s.sss=.1;
 if(m<.5){float pool=smoothstep(.55,.1,q+(n-.5)*.5);vec3 g=mix(s.alb,s.alb*s.alb*1.25+c2*.18,pool);g=mix(g,s.alb*1.35+.02,smoothstep(.35,.75,fbm(P*vec3(3.,9.,3.)+2.))*.45);float rim=smoothstep(.93,.985,q+(n-.5)*.03);g=mix(g,c2,rim*.9);
  float sp=smoothstep(.80,.86,vnoise(P*38.))+smoothstep(.84,.88,vnoise(P*85.));g=mix(g,vec3(.05,.03,.02),clamp(sp,0.,1.)*.55);vec2 v=voro(P.xz*13.);float ck=smoothstep(.035,.0,v.y-v.x)*pool;g*=1.-.22*ck;
  s.alb=g;s.rough=.24+.2*rim;s.coat=1.;s.N=bump(s.N,n*.007+sin(R*95.)*.0004,1.);
 }else if(m<1.5){vec3 w=vec3(.56,.57,.57);float bd=smoothstep(.60,.615,q)*smoothstep(.93,.915,q);vec2 g=vec2(ang/6.2832*36.,(q-.60)*17.);float row=floor(g.y);g.x+=mod(row,2.)*.5;vec2 c=vec2(fract(g.x)-.5,fract(g.y));float d=length(c*vec2(1.,.62));float wv=smoothstep(.05,.0,abs(fract(d*5.)-.5)-.2)*step(d,.56);
  vec3 g2=mix(w,c2,bd*(wv*.75+.12));g2=mix(g2,c2,smoothstep(.012,.006,abs(q-.585))+smoothstep(.012,.006,abs(q-.94)));float r=R*5.2;float fl=smoothstep(.03,-.03,r-(.34+.2*abs(cos(ang*2.5))))*(1.-smoothstep(.0,.03,.09-r)*.8);g2=mix(g2,c2,fl*.85);float gold=smoothstep(.965,.975,q);s.alb=mix(g2,vec3(.95,.62,.22),gold);s.metal=gold;s.rough=mix(.12,.25,gold);s.coat=1.;s.sss=.3;
 }else if(m<2.5){vec3 b=s.alb*mix(vec3(1.06,1.03,1.),vec3(.88,.80,.72),n*.8);float sp=smoothstep(.74,.82,vnoise(P*30.))*smoothstep(.45,.6,vnoise(P*7.));s.alb=mix(b,vec3(.30,.13,.055),sp*.55);float pr=vnoise(P*110.);s.rough=.42;s.coat=.18;s.sss=.6;s.N=bump(s.N,pr*.0022+n*.003,1.);if(!gl_FrontFacing){s.alb=vec3(.93,.90,.85);s.rough=.25;}
 }else if(m<3.5){float ln=vnoise(vec3(ang*19.,vO.y*1.6,2.)),l2=vnoise(vec3(ang*60.,vO.y*2.,5.));vec3 b=mix(vec3(.36,.115,.018),vec3(.58,.25,.050),ln);b=mix(b,vec3(.16,.04,.008),smoothstep(.6,.9,l2)*.65);float y=vU.y;b=mix(b,vec3(.60,.42,.2),smoothstep(.80,1.,y)*.6);s.alb=b*vC.rgb;s.rough=.26;s.coat=.75;s.rim=.4;s.sss=.45;s.N=bump(s.N,ln*.008+l2*.005,1.);
 }else if(m<4.5){float y=vU.y;vec2 g=vec2(ang/6.2832*15.,y*9.);float o=mod(floor(g.y),2.)*.5;vec2 c=vec2(fract(g.x+o)-.5,fract(g.y)-.5);float e=length(c*vec2(1.,.6)),sd=smoothstep(.17,.11,e);float dm=smoothstep(.42,.12,e);s.alb=mix(mix(vec3(.80,.012,.022),vec3(.52,.004,.014),n),vec3(.92,.42,.30),smoothstep(.86,1.,y)*.65);s.alb=mix(s.alb,vec3(.88,.56,.14),sd);s.N=bump(s.N,-dm*.022+sd*.016,1.);s.rough=.17;s.coat=1.;s.sss=.75;
 }else if(m<5.5){float pr=vnoise(P*62.);vec3 b=s.alb*vC.rgb;b=mix(b,c2,smoothstep(.62,.82,n)*.35);s.alb=b;s.rough=.3;s.coat=.6;s.sss=.55;s.N=bump(s.N,pr*uP2.w,1.);
 }else if(m<6.5){vec3 d=normalize(vO-vec3(0.,uP2.x,0.));float la=asin(clamp(d.y,-1.,1.))*4.2;float ro=floor(la+.5);float cnt=max(1.,floor(cos(ro/4.2)*26.));float lo=(atan(d.z,d.x)/6.2832+.5)*cnt;vec2 c=vec2((fract(lo+mod(ro,2.)*.5)-.5)*1.05,la-ro);float dm=smoothstep(.40,.22,length(c));s.alb=vec3(.88)*(1.-.10*dm);s.rough=.2;s.coat=1.;s.N=bump(s.N,-dm*.010,1.);s.sss=.2;
 }else if(m<7.5){float t=R/uP2.x;float pt=mix(.27,.66,pow(max(0.,.5+.5*cos(5.*(ang+1.571))),1.6));float star=smoothstep(.03,-.03,t-pt),ring=smoothstep(.05,.02,abs(t-.80)),h=clamp(star+ring,0.,1.);s.metal=1.;s.alb=mix(vec3(.72,.36,.07),vec3(1.,.70,.25),h);s.rough=mix(.34,.17,h)+n*.08;s.N=bump(s.N,h*.012*step(.7,abs(vU.x*2.-1.))*.35+f*.0004,1.);
 }else if(m<8.5){float wv=sin(vO.x*420.)*sin(vO.y*420.);s.alb=s.alb*vC.rgb*(.94+.08*n+.02*wv);s.rough=.85;s.sss=.55;s.N=bump(s.N,n*.010,1.);s.rim=.3;
 }else if(m<9.5){float ln=smoothstep(.45,.8,vnoise(vec3(atan(vO.y-.09,vO.z)*5.,vO.x*1.2,1.)));float sp=smoothstep(.66,.76,vnoise(P*42.));vec3 g=mix(vec3(.022,.10,.018),vec3(.075,.22,.04),ln);g=mix(g,vec3(.42,.55,.20),sp*.5);s.alb=mix(vec3(.55,.62,.28),g,vC.r);s.rough=.22;s.coat=.8;s.sss=.2;s.N=bump(s.N,n*.004,1.);
 }else{s.alb=s.alb*vC.rgb;s.metal=q;s.rough=mix(.28,.2,q)+n*.06;s.coat=1.-q;s.sss=.12;}s.alb*=mix(m>7.5&&m<8.5?.46:.66,1.,s.metal);`);

/* ================================================================ geometry helpers */
const CA = {}, geo = (key, fn) => CA[key] || (CA[key] = (() => { const g = fn(); g.shared = true; return g; })());
/* shared geometry must survive TF.dispose of one user */
const free0 = TF.freeGeo; TF.freeGeo = g => { if (g && g.shared) return; free0(g); };
/* vU = (normal.y*.5+.5, height 0..1) */
const nuv = (g, keepV) => { g._b = null; const b = g.bounds(), y0 = b.min[1], h = b.max[1] - y0 || 1; g._b = null; for (let i = 0; i < g.count; i++) { g.u[i * 2] = g.n[i * 3 + 1] * .5 + .5; if (!keepV) g.u[i * 2 + 1] = (g.p[i * 3 + 1] - y0) / h; } return g; };
/* smooth curve through control points */
const curve = (pts, m = 4) => { const o = [], n = pts.length; for (let i = 0; i < n - 1; i++) for (let k = 0; k < m; k++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n - 1, i + 2)], t = k / m; o.push(b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } o.push(pts[n - 1].slice()); return o; };
/* solid of revolution with an outline: prof [[rho, y]...] bottom to top, R = number or fn(angle) */
const rev = (prof, seg, R = 1, post) => { const f = typeof R === 'function' ? R : () => R; const g = G.lathe(prof, seg); let i = 0; const rh = []; g.each(k => { rh.push(C(Math.hypot(g.p[k], g.p[k + 2]))); }); g.warp(p => { const a = Math.atan2(p[2], p[0]), s = f(a), q = [p[0] * s, p[1], p[2] * s]; return post ? post(q, rh[i++], a) : q; }); for (let j = 0; j < rh.length; j++) g.c[j * 4 + 3] = rh[j]; return nuv(g); };
/* closed skin from a function of (s 0..1, t 0..1 around) */
const skin = (fn, nu, nv) => { const g = new G.Geo(); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) g.v(fn(i / nu, j / nv), [0, 1, 0], 0, 0); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j; g.quad(a, a + nv + 1, a + nv + 2, a + 1); } let vol = 0; for (let t = 0; t < g.i.length; t += 3) { const P = [0, 1, 2].map(k => g.p.slice(g.i[t + k] * 3, g.i[t + k] * 3 + 3)); vol += V.dot(P[0], V.cross(P[1], P[2])); } if (vol < 0) for (let t = 0; t < g.i.length; t += 3) { const q = g.i[t]; g.i[t] = g.i[t + 1]; g.i[t + 1] = q; } return nuv(g.smooth()); };
/* polar heart, tip towards +z like TF.shapes.heart */
const HT = (() => { const l = []; for (let i = 0; i < 160; i++) { const t = i / 160 * TAU, x = sin(t) ** 3, z = -(13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 16 - .08; l.push([Math.atan2(z, x), Math.hypot(x, z)]); } l.sort((a, b) => a[0] - b[0]); return l; })();
const heartR = a => { let i = 0; while (i < HT.length && HT[i][0] < a) i++; const p = HT[(i + HT.length - 1) % HT.length], q = HT[i % HT.length], d = ((q[0] - p[0]) + TAU) % TAU || 1, e = ((a - p[0]) + TAU) % TAU; return L(p[1], q[1], C(e / d)); };
const starR = a => { const c = .5 + .5 * cos(5 * (a + Math.PI / 2)); return .56 + .46 * c ** 1.3; };
const OUT = { round: a => 1 + .07 * sin(3 * a + 1) + .045 * sin(5 * a) + .025 * sin(9 * a + 2), heart: a => heartR(a) * 1.02 + .035 * sin(7 * a), star: a => starR(a) + .02 * sin(9 * a) };
OUT.circle = OUT.round;
const rnd = s => TF.rng(s * 7919 + 13);
const layout = (n, gx, gz = gx) => { const rows = n <= 3 ? [n] : n === 4 ? [2, 2] : n <= 6 ? [Math.ceil(n / 2), Math.floor(n / 2)] : n <= 9 ? [Math.ceil(n / 3), Math.ceil((n - Math.ceil(n / 3)) / 2), n - Math.ceil(n / 3) - Math.ceil((n - Math.ceil(n / 3)) / 2)] : null, o = []; if (!rows) { const c = Math.ceil(Math.sqrt(n * 1.4)); for (let i = 0; i < n; i++) o.push([(i % c - (c - 1) / 2) * gx, 0, (Math.floor(i / c) - (Math.ceil(n / c) - 1) / 2) * gz]); return o; } rows.forEach((c, r) => { for (let i = 0; i < c; i++) o.push([(i - (c - 1) / 2) * gx, 0, (r - (rows.length - 1) / 2) * gz]); }); return o; };

/* ================================================================ node helpers */
let SEED = 1;
/* a food node: child `seat` re-seats the model on y=0 for any rotation of n (support of its bounding ellipsoid) */
const base = (kind, h, ext) => { const n = TF.node({ name: kind }), s = TF.node({ name: 'seat' }), P = [0, 0, 0]; n.h = h; n.r = ext[0]; n.ext = ext; n.top = h; n.mats = []; n.seat = s; n.add(s);
  Object.defineProperty(s, 'pos', { get() { const r = n.rot, a = n.ext, cx = cos(r[0]), ux = cx * sin(r[2]), uy = cx * cos(r[2]), uz = -sin(r[0]), H = Math.hypot(a[0] * ux, n.h / 2 * uy, a[1] * uz); P[0] = ux * H; P[1] = uy * H - n.h / 2; P[2] = uz * H; return P; }, set() { } });
  n.cook = (a, b, d) => { for (const m of n.mats) { m.p[0] = a; m.p[1] = b; } n.cooked = [a, b]; if (n.onCook) n.onCook(a, b); if (n.oil) { n.oilT = TF.gl.time; n.oilOn = !d || d.phase === 'cook'; const m = Math.max(a, b); n.oil.mat.p2[0] = TF.smooth(0, .18, m) * (1 - TF.smooth(1.45, 1.8, m)); } }; return n; };
const part = (n, g, m, o = {}) => { const k = TF.node(Object.assign({ geo: g, mat: m }, o)); (n.seat || n).add(k); if (n.mats && !n.mats.includes(m) && /^fd_/.test(m.pat) && m.pat !== 'fd_glaze') n.mats.push(m); return k; };
/* material on one of the food surfaces */
const mt = (pat, mode, seed, o = {}) => TF.mat(Object.assign({ pat, p: [0, 0, (seed * 1.618) % 7, mode] }, o, { p2: (o.p2 || [0, 0, 0, 0]).slice() }));
/* the sizzling oil edge; only drawn while the game is cooking this dish */
const oilG = () => geo('oil', () => { const g = G.lathe([[1, 0], [.9, 0], [.75, 0], [.5, 0], [0, 0]], 40); g.each(k => { g.c[k / 3 * 4 + 3] = Math.hypot(g.p[k], g.p[k + 2]); }); return nuv(g); });
const oil = (n, rx, rz, seed) => { const o = TF.node({ geo: oilG(), mat: mt('fd_wet', 1, seed, { color: '#fff', blend: 'alpha', p2: [0, (rx + rz) / 2, 0, 0] }), scale: [rx, 1, rz], shadow: false, reflect: false }); n.add(o); n.oil = o; const P = [0, .006, 0], Q = [0, 0, 0]; Object.defineProperty(o, 'pos', { get() { P[1] = .006 * (cos(n.rot[0]) < 0 ? -1 : 1); return P; }, set() { } }); Object.defineProperty(o, 'rot', { get() { Q[0] = -n.rot[0]; return Q; }, set() { } }); Object.defineProperty(o, 'visible', { get: () => !!(n.oilOn && TF.gl.time - n.oilT < .25 && o.mat.p2[0] > .01 && Math.abs(sin(n.rot[0])) < .2 && Math.abs(n.rot[2]) < .1), set() { } }); return o; };
const piece = (n, key, p, at) => { p.pos = at.slice(); p.home = at.slice(); p.mats.forEach(m => { if (!n.mats.includes(m)) n.mats.push(m); }); (n[key] = n[key] || []).push(p); n.pieces = n[key]; n.seat.add(p); return p; };
const tintOf = i => { const v = 1 - (i % 11) * .007; return [v, v, v, 1]; };
const puddle = (n, color, r, seed) => { const p = part(n, geo('pud', () => rev([[1, 0], [.99, .008], [.94, .014], [.8, .018], [.5, .02], [0, .02]], 36)), mt('fd_wet', 3, seed, { color, blend: 'alpha' }), { shadow: false }); p.visible = false; p.set = v => { p.visible = v > .02; const s = r * (.35 + .65 * v); p.scale = [s, .5 + .5 * v, s]; p.mat.alpha = C(v * 4) * .97; }; return p; };
/* instanced scatter, packed once */
const PK = {}; const inst = (n, key, g, m, list, o) => { const k = part(n, g, m, o); let q = PK[key]; if (!q) { const t = TF.node(); t.instances(list()); q = PK[key] = [t.inst, t.instN]; } k.inst = q[0]; k.instN = q[1]; k.instDirty = true; return k; };

/* ================================================================ models */
const K = {};
/* ---------- egg ---------- */
const eggP = (a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = L(a0, a1, i / n); return [Math.max(0, .152 * sin(a) * (1 + .13 * cos(a))), .2 - .2 * cos(a)]; });
K.egg = (o, sd) => { const n = base('egg', .4, [.152, .152]); part(n, geo('egg', () => nuv(G.lathe(eggP(0, Math.PI, 16), 24))), mt('fd_glaze', 2, sd, { color: o.tone || '#e0ad7e' })); return n; };
K.eggshell = (o, sd) => { const n = base('eggshell', .4, [.16, .16]), m = mt('fd_glaze', 2, sd, { color: o.tone || '#e0ad7e', double: true }); const jag = a => .026 * (Math.abs(((a / TAU * 7 + 9) % 1) * 2 - 1) - .5) + .016 * (Math.abs(((a / TAU * 11 + 9.3) % 1) * 2 - 1) - .5);
  const mk = (top, y) => geo('sh' + top, () => { const g = top ? G.lathe(eggP(1.68, Math.PI, 8), 44) : G.lathe(eggP(0, 1.68, 9), 44); g.warp(p => { const e = Math.abs(p[1] - .222) < .003 ? 1 : 0; return [p[0], p[1] + e * jag(Math.atan2(p[2], p[0])), p[2]]; }); return nuv(g.move(0, -y, 0)); });
  const a = part(n, mk(0, .11), m), b = part(n, mk(1, .31), m); n.halves = [a, b]; n.open = v => { a.pos = [-.19 * v, L(.11, .118, v), .02 * v]; a.rot = [.25 * v, 0, .3 * v]; b.pos = [.19 * v, L(.31, .105, v) + sin(v * 3.14) * .12, -.02 * v]; b.rot = [(Math.PI - .3) * v, 0, .25 * v]; n.h = L(.4, .24, v); n.ext = [L(.16, .34, v), .16]; }; n.open(o.open === undefined ? 1 : o.open); return n; };
const yolkG = sh => geo('yk' + sh, () => rev([[0, 0], [.6, 0], [.86, .03], [.98, .10], [1, .2], [.95, .36], [.82, .55], [.62, .72], [.36, .84], [.15, .885], [0, .89]], sh === 'round' ? 32 : 56, sh === 'heart' ? heartR : sh === 'star' ? starR : 1));
const yolkM = sd => mt('fd_food', 6, sd, { color: '#ff9408', p2: [1, .75, 0, 0], sss: 1 });
K.yolk = (o, sd) => { const r = o.r || .17, n = base('yolk', r * .82, [r, r]); n.yolk = part(n, yolkG(o.shape || 'round'), yolkM(sd), { scale: [r, r * .92, r] }); oil(n, r * 1.35, r * 1.35, sd); return n; };
K.friedegg = (o, sd) => { const sh = OUT[o.shape] ? o.shape : 'round', ys = sh === 'round' || sh === 'circle' ? 'round' : sh, r = ys === 'round' ? .35 : .37, n = base('friedegg', .15, [r, r]);
  n.white = part(n, geo('white' + ys, () => rev([[0, 0], [.55, 0], [.93, .0], [1, .007], [.985, .016], [.93, .021], [.84, .024], [.72, .032], [.58, .046], [.42, .056], [.2, .06], [0, .06]], 64, OUT[ys], (p, h, a) => { p[1] += h > .8 && p[1] > .004 ? (h - .8) * (.05 + .075 * sin(a * 13) * sin(a * 5 + 1)) : 0; p[1] += p[1] > .02 ? .006 * TF.noise3(p[0] * 14, 1, p[2] * 14) : 0; return p; })), mt('fd_wet', 0, sd, { color: '#fff', blend: 'alpha' }), { scale: [r, 1, r], shadow: false });
  const yr = ys === 'round' ? .135 : .19, yx = ys === 'round' ? -.03 : 0; n.yolk = part(n, yolkG(ys), yolkM(sd), { pos: [yx, .03, 0], scale: [yr, ys === 'round' ? .125 : .105, yr] });
  n.spread = v => { const s = r * (.42 + .58 * v); n.white.scale = [s, 1.7 - .7 * v, s]; n.yolk.pos = [yx, .03 + .03 * (1 - v), 0]; }; n.spread(o.spread === undefined ? 1 : o.spread); oil(n, r * 1.16, r * 1.16, sd); return n; };
K.tamago = (o, sd) => { const n = base('tamago', .17, [.26, .12]); part(n, geo('tamago', () => nuv(G.box(.52, .17, .25, .055, 4).move(0, .085, 0).noise(.008, 6).color(p => Math.abs(p[0]) > .245 ? [0, 0, 0] : [1, 1, 1]))), mt('fd_batter', 4, sd)); oil(n, .33, .19, sd); return n; };
/* ---------- onion ---------- */
const bulb = () => curve([[0, 0], [.05, .002], [.12, .025], [.19, .10], [.213, .18], [.195, .262], [.13, .33], [.062, .37], [.036, .405], [.032, .44], [.012, .447], [0, .447]], 2);
K.onion = (o, sd) => { const n = base('onion', .447, [.213, .213]); const g = geo('onion', () => { const g = G.lathe(bulb(), 40); g.warp(p => { const a = Math.atan2(p[2], p[0]), q = 1 + .012 * sin(a * 9 + p[1] * 3) + .007 * sin(a * 17); return [p[0] * q + (p[1] > .38 ? (p[1] - .38) * .25 : 0), p[1], p[2] * q]; }); return nuv(g); }); part(n, g, o.peeled ? mt('fd_food', 1, sd, { color: '#f3efd9', p2: [.9, .8, 0, 0], sss: .7 }) : mt('fd_glaze', 3, sd)); return n; };
const oniM = (sd, rings, r) => mt('fd_food', 1, sd, { color: '#f4eedd', p2: [.85, .95, rings || 0, r || 0], sss: .75 });
K.onionslice = (o, sd) => { const n = base('onionslice', .085, [.3, .3]); part(n, geo('onslice', () => rev([[0, 0], [.5, 0], [.93, 0], [.985, .015], [1, .042], [.985, .07], [.93, .085], [.5, .085], [0, .085]], 44, a => .3 * (1 + .012 * sin(3 * a)))), oniM(sd, 5.4, .3)); oil(n, .37, .37, sd); return n; };
K.onionrings = (o, sd) => { const N = o.n || 5, n = base('onionrings', .1, [.3, .3]), m = oniM(sd); for (let i = 0; i < N; i++) { const R = +(.3 - i * (.225 / Math.max(1, N - 1))).toFixed(3), h = .1, p = base('ring', h, [R, R]); const g = geo('ring' + R, () => { const t = .034, q = curve([[R - t, .012], [R - t * .5, 0], [R - .004, .008], [R + .004, .04], [R - .006, .078], [R - .02, h], [R - t - .012, h - .01], [R - t, .012]], 2); return nuv(G.lathe(q, 34).warp(p => { const a = Math.atan2(p[2], p[0]), s = 1 + .012 * sin(a * 3 + i * 2) + .008 * sin(a * 7 + i); return [p[0] * s, p[1] + .004 * sin(a * 4 + i), p[2] * s]; })); }); part(p, g, m, { tint: tintOf(i * 3) }); piece(n, 'rings', p, [0, 0, 0]); }
  const lm = TF.mat({ color: '#200600', emit: '#ff6a10', glow: 0, unlit: true }), lv = TF.node({ geo: geo('lava', () => G.lathe([[.9, 0], [.9, .1], [.2, .92], [0, .96]], 20)), mat: lm, shadow: false, visible: false }); n.seat.add(lv);
  n.stack = v => { n.stacked = v; n.rings.forEach((p, i) => { p.pos = [sin(i * 2.4) * .006 * v, i * .092 * v, cos(i * 2.4) * .006 * v]; p.home = p.pos.slice(); }); n.h = .1 + (N - 1) * .092 * v; const s = .27; lv.scale = [s, n.h, s]; }; n.lava = v => { lv.visible = v > .01; lm.emit = TF.lin('#ff6a10').map(c => c * v * 5); }; n.stack(o.stack || 0); oil(n, .37, .37, sd); return n; };
K.volcano = (o, sd) => { const n = K.onionrings(Object.assign({ stack: 1 }, o), sd); n.name = 'volcano'; return n; };
/* ---------- shrimp ---------- */
const spine = curl => { const A = curl * 4.1 + .35, len = .66, R = len / A, N = 38, P = []; for (let i = 0; i < N; i++) { const a = -A / 2 + A * i / (N - 1); P.push([R * cos(a), 0, R * sin(a)]); } const xs = P.map(p => p[0]), zs = P.map(p => p[2]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2; return { P: P.map(p => [p[0] - cx, 0, p[2] - cz]), c: [-cx, -cz], w: (Math.max(...xs) - Math.min(...xs)) / 2 + .09, d: (Math.max(...zs) - Math.min(...zs)) / 2 + .09 }; };
const shR = (t, shell) => { const e = t < .1 ? .72 + .28 * Math.sqrt(t / .1) : 1, s = (t * 6) % 1; return L(.098, .036, t ** 1.25) * e * (1 + (shell ? .09 : .045) * (s ** 2 - .4)); };
const shrimpG = (curl, shell) => geo('shr' + curl + shell, () => { const S = spine(curl), pts = S.P.map((p, i) => [p[0], shR(i / 37, shell) * .86, p[2]]), g = G.tube(pts, t => { const r = shR(t, shell); return [r, r * .86]; }, 10);
  if (shell) for (let i = 0; i < 5; i++) { const q = pts[5 + i * 6], d = V.norm([S.c[0] - q[0], 0, S.c[1] - q[2]]), r = shR((5 + i * 6) / 37, 1), f = G.tube([V.add(q, V.mul(d, r * .8)), V.add(q, V.mul(d, r * 1.35)), [q[0] + d[0] * r * 1.7, .012, q[2] + d[2] * r * 1.7]], .011, 5); g.add(f); }
  const flat = 1 - TF.smooth(.3, .8, curl); let i = 0; g.each(k => { const d = V.norm([g.p[k] - S.c[0], 0, g.p[k + 2] - S.c[1]]), side = (d[0] * g.n[k] + d[2] * g.n[k + 2]) * .5 + .5, up = g.n[k + 1] * .5 + .5; g.c[i * 4 + 3] = L(side, up * .75 + side * .25, flat); i++; }); return nuv(g, true); });
const fanG = () => geo('fan', () => { const g = G.tube([[0, .034, -.02], [0, .033, .03], [0, .03, .06]], t => [.036 - t * .012, .031 - t * .012], 9); g.each(k => { g.u[k / 3 * 2 + 1] = .2 * g.u[k / 3 * 2 + 1]; g.c[k / 3 * 4 + 3] = .5; });
  for (const [a, l, w, y] of [[-.72, .15, .038, .02], [.72, .15, .038, .02], [-.34, .175, .036, .030], [.34, .175, .036, .030], [0, .15, .022, .042]]) { const b = G.sphere(1, 8, 7); let j = 0; b.each(k => { b.c[j * 4 + 3] = C(b.p[k] * .5 + .5); b.u[j * 2 + 1] = .2 + .8 * (b.p[k + 2] * .5 + .5); j++; }); b.warp(p => { const t = p[2] * .5 + .5; return [p[0] * w * (.45 + .75 * t), p[1] * .008, p[2] * l * .5]; }); g.add(b.move(0, 0, l * .5 + .035).rotX(-.10).rotY(a).move(0, y, .03)); } return nuv(g, true); });
const shell = (sd, segs, kind) => mt('fd_shell', 0, sd, { p2: [segs, kind, 0, 0] });
const mkTail = (sd, m) => { const t = base('tail', .06, [.09, .1]); part(t, fanG(), m || shell(sd, 1, 4)); return t; };
const mkShrimp = (o, sd, bm, tm, i = 0) => { const curl = o.curl === undefined ? 1 : o.curl, S = geoS[curl] || (geoS[curl] = spine(curl)), n = base('shrimp', .165, [S.w, S.d]); const b = n.body = base('shrimpbody', .165, [S.w, S.d]); part(b, shrimpG(curl, !!o.shell), bm || (bm = shell(sd, 6, o.shell ? 0 : 1)), { tint: tintOf(i) }); n.seat.add(b); n.mats.push(bm);
  if (o.tail !== false) { const t = n.tail = mkTail(sd, tm), e = S.P[37], q = S.P[35], d = [e[0] - q[0], e[2] - q[2]]; t.pos = [e[0], .0, e[2]]; t.rot = [0, Math.atan2(d[0], d[1]), 0]; n.seat.add(t); n.mats.push(...t.mats); } return n; }, geoS = {};
K.shrimp = (o, sd) => { const n = mkShrimp(o, sd); oil(n, n.ext[0] * 1.2, n.ext[1] * 1.2, sd); return n; };
K.shrimpbody = (o, sd) => { const n = mkShrimp(Object.assign({}, o, { tail: false }), sd); oil(n, n.ext[0] * 1.2, n.ext[1] * 1.2, sd); return n; };
K.tail = (o, sd) => { const t = mkTail(sd), n = base('tail', .06, [.09, .1]); t.pos = [0, 0, -.09]; n.seat.add(t); n.mats.push(...t.mats); return n; };
K.shrimprow = (o, sd) => { const N = o.n || 4, gap = o.gap || .235, n = base('shrimprow', .165, [gap * N / 2, .4]), bm = shell(sd, 6, o.shell ? 0 : 1), tm = shell(sd, 1, 4); for (let i = 0; i < N; i++) { const p = mkShrimp({ curl: .3, shell: o.shell, tail: o.tail }, sd, bm, tm, i * 2); piece(n, 'shrimps', p, [(i - (N - 1) / 2) * gap, 0, (i % 2) * .015 - .06]); } oil(n, gap * N / 2 + .1, .46, sd); return n; };
/* ---------- steak ---------- */
const ribeye = a => 1 + .10 * cos(a - .5) + .085 * sin(2 * a + .6) - .05 * cos(3 * a) + .018 * sin(7 * a);
K.steak = (o, sd) => { const n = base('steak', .135, [.38, .3]); part(n, geo('steak', () => rev([[0, 0], [.4, 0], [.75, 0], [.9, 0], [.965, .012], [1, .04], [1.0, .085], [.972, .115], [.91, .131], [.75, .135], [.4, .133], [0, .132]], 56, a => .345 * ribeye(a), (p, h) => [p[0] * 1.06, p[1] + (p[1] > .06 ? .012 : .0) * TF.noise3(p[0] * 7, 3, p[2] * 7) * (h < .95 ? 1 : .3), p[2] * .84])), mt('fd_meat', 0, sd)); oil(n, .48, .38, sd); return n; };
K.steakcubes = (o, sd) => { const N = o.n || 12, c = o.cols || 4, s = .132, n = base('steakcubes', s, [.3, .24]), m = mt('fd_meat', 1, sd), g = geo('cube', () => nuv(G.box(s, s, s, .02, 2).move(0, s / 2, 0).noise(.007, 9, 3))), rows = Math.ceil(N / c); n.spreadOut = v => n.cubes.forEach((p, i) => { const gp = s + (o.gap === undefined ? .016 : o.gap) + .07 * v; p.pos = [(i % c - (c - 1) / 2) * gp, 0, (Math.floor(i / c) - (rows - 1) / 2) * gp]; p.home = p.pos.slice(); p.rot = [0, (sin(i * 7.7) * .1) + v * sin(i * 3.1) * .4, 0]; }); for (let i = 0; i < N; i++) { const p = base('cube', s, [s / 2, s / 2]); part(p, g, m, { tint: tintOf(i * 5) }); piece(n, 'cubes', p, [0, 0, 0]); } n.spreadOut(0); n.ext = [c * .075, rows * .075]; oil(n, c * .074 + .1, rows * .074 + .1, sd); return n; };
/* ---------- rice and noodles ---------- */
const grain = () => geo('grain', () => { const g = G.lathe([[0, -.029], [.0125, -.015], [.0125, .015], [0, .029]], 5).rotZ(Math.PI / 2); return nuv(g); });
const MOUND = { round: [1, .3, .2], heart: [heartR, .36, .15] };
const moundY = (h, H) => H * Math.pow(Math.max(0, 1 - h ** 2.6), .62);
const riceTint = (r, fried) => { if (!fried) { const v = .93 + r() * .07; return [v, v, v * .985, 1]; } const q = r(); return q < .72 ? [.95 + r() * .05, .80 + r() * .1, .52 + r() * .12, 1] : q < .84 ? [1, .66, .10, 1] : q < .93 ? [.22, .52, .06, 1] : [.92, .28, .04, 1]; };
const rice = (sh, o, sd) => { const [R, w, H] = MOUND[sh], f = typeof R === 'function' ? R : () => 1, fr = !!o.fried, n = base(sh === 'heart' ? 'heartrice' : 'rice', H + .01, [w, w]), m = mt('fd_food', 5, sd, { color: '#fbf4e2', p2: [.55, .85, 0, 0] }), G0 = n.lump = TF.node(); n.seat.add(G0); n.mats.push(m);
  G0.add(TF.node({ geo: geo('mound' + sh, () => rev([[0, 0], [.6, 0], [.93, 0]].concat([.985, .97, .92, .84, .72, .55, .35, .16, 0].map(h => [h, moundY(h, H * .96)])), sh === 'heart' ? 48 : 32, a => f(a) * w * .945, (p) => { const d = .010 * TF.noise3(p[0] * 26, p[1] * 26, p[2] * 26); return [p[0] * (1 + d), Math.max(0, p[1] + (p[1] > .01 ? d : 0)), p[2] * (1 + d)]; })), mat: m, tint: fr ? [.93, .76, .46, 1] : [.93, .93, .9, 1] }));
  const k = TF.node({ geo: grain(), mat: m }), key = 'grains' + sh + fr; let q = PK[key]; if (!q) { const r = rnd(5), l = []; for (let i = 0; i < 150; i++) { const h = ((i + .5) / 150) ** .36 * .995, a = ((i * 2.39996 + Math.PI) % TAU) - Math.PI, e = .02, y = moundY(h, H), sl = Math.atan2(moundY(Math.max(0, h - e), H) - moundY(Math.min(1, h + e), H), 2 * e * w); l.push({ pos: [cos(a) * h * w * f(a), Math.max(.012, y + .002), sin(a) * h * w * f(a)], rot: [r.range(-.3, .3), -a + r.range(-.5, .5) + (r() < .6 ? 1.57 : 0), 0], scale: fr && r() > .8 ? 1.35 : 1, tint: riceTint(r, fr) }); } const t = TF.node().instances(l); q = PK[key] = [t.inst, t.instN]; } k.inst = q[0]; k.instN = q[1]; k.instDirty = true; G0.add(k);
  n.beat = v => { G0.scale = [1 + .16 * v, 1 + .42 * v, 1 + .16 * v]; }; n.toss = v => { m.p2[3] = v; }; oil(n, w * 1.18, w * 1.18, sd); return n; };
K.rice = (o, sd) => rice('round', o, sd); K.heartrice = (o, sd) => rice('heart', o, sd);
K.ricebits = (o, sd) => { const N = o.n || 60, fr = o.fried !== false, n = base('ricebits', .05, [.36, .3]); inst(n, 'bits' + N + fr, grain(), mt('fd_food', 5, sd, { color: '#fbf4e2', p2: [.55, .85, 0, 0] }), () => { const r = rnd(9), l = []; for (let i = 0; i < N; i++) { const h = Math.sqrt(r()) * .36, a = r() * TAU; l.push({ pos: [cos(a) * h, .017 + (h < .2 ? r() * .03 : 0), sin(a) * h * .85], rot: [0, r() * TAU, r.range(-.2, .2)], scale: 1.1 + r() * .3, tint: riceTint(r, fr) }); } return l; }); n.toss = v => { n.mats[0].p2[3] = v; }; oil(n, .44, .38, sd); return n; };
const chop = () => geo('chop', () => nuv(G.lathe([[.013, 0], [.026, 0], [.026, .026], [.013, .026], [.013, 0]], 8, false)));
const chopL = (N, w, y0, y1, s) => () => { const r = rnd(s), l = []; for (let i = 0; i < N; i++) { const h = Math.sqrt((i + .6) / N) * w, a = i * 2.4; l.push({ pos: [cos(a) * h, L(y1, y0, (h / w) ** 2), sin(a) * h], rot: [r.range(-.9, .9), r() * 6, r.range(-.9, .9)], scale: .75 + r() * .6, tint: r() < .3 ? [.75, .9, .55, 1] : [.24, .55 + r() * .15, .07, 1] }); } return l; };
K.noodles = (o, sd) => { const n = base('noodles', .17, [.33, .3]), m = mt('fd_food', 5, sd, { color: o.sauce === false ? '#ecd08a' : '#e8953a', p2: [.95, .8, 0, 0] });
  part(n, geo('noodles', () => { const r = rnd(3), g = rev([[0, 0], [.7, 0], [1, .012], [.9, .05], [.7, .08], [.4, .1], [0, .105]], 26, .255, p => { const d = 1 + .06 * TF.noise3(p[0] * 20, p[1] * 20, p[2] * 20); return [p[0] * d, p[1] * d, p[2] * d]; }).color([.62, .55, .45]);
    for (let s = 0; s < 14; s++) { const P = [], a0 = r() * TAU, dir = r() < .5 ? 1 : -1, R = .07 + .175 * Math.sqrt((s + .5) / 14), ox = r.range(-.06, .06), oz = r.range(-.05, .05), ph = r() * 9, w = r.range(.05, .22), tn = r.range(.55, .95), f = r() < .5 ? 2 : 3; for (let i = 0; i <= 30; i++) { const a = a0 + dir * i / 30 * TAU * tn, q = R * (1 + w * sin(a * f + ph)), x = ox + cos(a) * q * 1.1, z = oz + sin(a) * q, h = C(Math.hypot(x, z) / .30); P.push([x, Math.max(.016, .118 * (1 - h ** 2.4) + .018 * sin(a * 3 + ph) + .012), z]); } const v = .84 + r() * .16; g.add(G.tube(P, .0165, 5).color([v, v, v * .95])); } return nuv(g); }), m);
  inst(n, 'nchop', chop(), mt('fd_food', 0, sd, { color: '#fff', p2: [.6, .5, 0, 0], sss: .4 }), chopL(12, .2, .07, .155, 4), { shadow: false }); n.toss = v => { m.p2[3] = v; }; oil(n, .40, .37, sd); return n; };
K.greens = (o, sd) => { const N = o.n || 26, n = base('greens', .05, [.22, .22]); inst(n, 'greens' + N, chop(), mt('fd_food', 0, sd, { color: '#fff', p2: [.6, .8, 0, 0], sss: .4 }), chopL(N, .22, .005, .03, 6)); return n; };
/* ---------- dumplings, seafood, vegetables ---------- */
K.gyoza = (o, sd) => { const N = o.n || 5, gap = .142, n = base('gyoza', .165, [gap * N / 2 + .03, .19]), m = mt('fd_batter', 2, sd);
  const g = geo('gyoza', () => skin((s, t) => { const a = t * TAU, e = Math.max(.0001, sin(Math.PI * L(.015, .985, s))), H = .165 * e ** .42, w = .088 * e ** .6, y = C((.5 - .5 * cos(a)) * 1.13 - .07), front = sin(a) > 0 ? 1 : 0, up = TF.smooth(.3, .92, y); let x = w * Math.sign(sin(a)) * Math.abs(sin(a)) ** .75 * (1 - .5 * y * y); x += front * up * .026 * (Math.abs(sin(s * Math.PI * 7)) ** .6 - .5); x += TF.smooth(.86, 1, y) * .014 * sin(s * Math.PI * 14); x += .05 * (1 - (2 * s - 1) ** 2) - .03; return [x, y * H, (s - .5) * .34]; }, 42, 11));
  for (let i = 0; i < N; i++) { const p = base('gyo', .165, [.08, .17]); part(p, g, m, { tint: tintOf(i * 3) }); piece(n, 'pieces', p, [(i - (N - 1) / 2) * gap, .003, 0]); }
  if (o.skirt !== false) n.skirt = part(n, geo('skirt', () => rev([[0, 0], [.6, 0], [1, 0], [1, .004], [.85, .005], [.6, .006], [.3, .006], [0, .006]], 48, a => 1 + .05 * sin(5 * a) + .03 * sin(11 * a))), mt('fd_wet', 2, sd, { color: '#fff', blend: 'alpha' }), { scale: [gap * N / 2 + .11, 1, .27], shadow: false }); oil(n, gap * N / 2 + .16, .32, sd); return n; };
const round = (kind, key, g, h, r, m, gap, dn) => (o, sd) => { const N = o.n || dn, l = layout(N, gap), mat = m(sd), w = Math.max(...l.map(p => Math.abs(p[0]))) + r, d = Math.max(...l.map(p => Math.abs(p[2]))) + r, n = base(kind, h, [w, d]); l.forEach((at, i) => { const p = base(kind, h, [r, r]); part(p, g(), mat, { tint: tintOf(i * 3 + 1), rot: [0, i * 1.7, 0] }); piece(n, 'pieces', p, [at[0] + (N > 1 ? sin(i * 5.1) * .012 : 0), 0, at[2] + (N > 1 ? cos(i * 3.7) * .012 : 0)]); }); oil(n, w + .05, d + .05, sd); return n; };
const puck = (key, r, h, b, wob) => () => geo(key, () => rev([[0, 0], [.5, 0], [1 - b * 1.6, 0], [1 - b * .5, h * .06], [1, h * .28], [1, h * .72], [1 - b * .5, h * .94], [1 - b * 1.6, h], [.5, h * 1.005], [0, h * 1.01]], 32, a => r * (1 + wob * sin(3 * a + 1) + wob * .6 * sin(5 * a))));
K.scallop = round('scallop', 'scal', puck('scal', .16, .135, .10, .02), .135, .16, sd => mt('fd_food', 3, sd, { color: '#f7ead6', p2: [.75, 1, 0, 0] }), .35, 1);
K.zucchini = round('zucchini', 'zuc', puck('zuc', .108, .052, .07, .012), .052, .108, sd => mt('fd_food', 2, sd, { color: '#c9d873', p2: [.85, .9, 0, 0] }), .226, 6);
K.bananaslices = round('bananaslices', 'ban', puck('ban', .1, .055, .08, .025), .055, .1, sd => mt('fd_food', 7, sd, { color: '#fbe9b4', p2: [.75, 1, 0, 0] }), .212, 6);
K.mushroom = round('mushroom', 'mush', () => geo('mush', () => rev([[0, 0], [.2, 0], [.235, .02], [.21, .07], [.22, .085], [.6, .075], [.93, .068], [1, .085], [.985, .115], [.88, .155], [.66, .19], [.36, .21], [0, .216]], 36, a => .185 * (1 + .03 * sin(3 * a)))), .216, .185, sd => mt('fd_food', 4, sd, { color: '#7a4a28', p2: [.45, .8, 0, 0] }), .4, 1);
K.pineapple = round('pineapple', 'pine', () => geo('pine', () => { const g = G.lathe(curve([[.30, .008], [.62, 0], [.95, .004], [1, .035], [.95, .066], [.62, .07], [.30, .062], [.28, .035], [.30, .008]], 2), 60); let j = 0; g.each(k => { g.c[j++ * 4 + 3] = Math.hypot(g.p[k], g.p[k + 2]); }); g.warp(p => { const a = Math.atan2(p[2], p[0]), q = Math.hypot(p[0], p[2]), s = .23 * (1 + (q > .7 ? -.055 * Math.abs(sin(a * 6)) : 0)); return [p[0] * s, p[1], p[2] * s]; }); return nuv(g); }), .07, .23, sd => mt('fd_food', 8, sd, { color: '#ffd23c', p2: [.95, 1.0, 0, 0] }), .48, 1);
K.lemonslice = round('lemonslice', 'lems', puck('lems', .13, .028, .05, 0), .028, .13, sd => mt('fd_food', 9, sd, { color: '#ffe352', p2: [1, .7, 0, 0] }), .28, 1);
K.zucchinilong = (o, sd) => { const n = base('zucchinilong', .18, [.5, .09]); part(n, geo('zlong', () => { const g = G.lathe(curve([[0, -.5], [.06, -.497], [.082, -.46], [.09, -.3], [.086, 0], [.08, .28], [.066, .38], [.04, .415], [.036, .47], [.043, .5], [0, .5]], 3), 22).rotZ(-Math.PI / 2).move(0, .09, 0); g.color(p => p[0] > .405 || p[0] < -.494 ? [0, 0, 0] : [1, 1, 1]); return nuv(g); }), mt('fd_glaze', 9, sd)); return n; };
K.garlic = (o, sd) => { const N = o.n || 9, n = base('garlic', .03, [.2, .18]); inst(n, 'garlic' + N, geo('garl', () => rev([[0, 0], [.8, 0], [1, .007], [.8, .014], [0, .013]], 16, a => .066 * (1 + .22 * cos(a) + .06 * cos(3 * a)), (p, h) => { p[1] += p[0] * p[0] * 3.2; return p; })), mt('fd_food', 0, sd, { color: '#f6e6bc', p2: [.6, 1.0, 0, 0], sss: .6 }), () => { const r = rnd(8), l = []; for (let i = 0; i < N; i++) { const h = Math.sqrt((i + .4) / N) * .2, a = i * 2.4; l.push({ pos: [cos(a) * h, .001 + (i % 3) * .008, sin(a) * h], rot: [r.range(-.12, .12), r() * 6.3, r.range(-.12, .12)], scale: .85 + r() * .35, tint: tintOf(i * 2) }); } return l; }); oil(n, .27, .27, sd); return n; };
K.lobster = (o, sd) => { const n = base('lobster', .2, [.4, .55]), m = shell(sd, 0, 2), mt2 = shell(sd, 6, 2);
  const setA = (g, y0, y1) => { let j = 0; g.each(k => { g.c[j++ * 4 + 3] = TF.smooth(y0, y1, g.p[k + 1]); }); return g; };
  n.head = part(n, geo('lobH', () => { const g = G.sphere(1, 22, 16).warp(p => { const z = p[2], t = z * .5 + .5; return [p[0] * .115 * (.62 + .5 * Math.sqrt(t)), .095 + p[1] * .092 * (.7 + .35 * t) + (p[1] > 0 ? .012 * Math.exp(-p[0] * p[0] * 30) : 0), z * .21 - .20]; });
    const S = (x, y, z, sx, sy, sz, ry = 0, rz = 0) => g.add(G.sphere(1, 10, 8).scale(sx, sy, sz).rotZ(rz).rotY(ry).move(x, y, z));
    for (const s of [-1, 1]) { const T = (P, r, k = 7) => g.add(G.tube(curve(P.map(p => [p[0] * s, p[1], p[2]]), 3), r, k));
      T([[.07, .07, -.32], [.17, .08, -.30], [.25, .09, -.36], [.26, .08, -.43]], t => .026 + .012 * t); const big = s > 0 ? 1.12 : .95; S(s * .275, .075, -.53, .068 * big, .05 * big, .125 * big, s * .18); S(s * .245, .078, -.655, .034 * big, .032, .062 * big, s * -.42); S(s * .335, .078, -.63, .030 * big, .03, .085 * big, s * .10);
      T([[.03, .13, -.38], [.06, .24, -.47], [.16, .27, -.36], [.30, .20, -.10], [.38, .12, .16]], t => .010 * (1 - t * .75), 5); T([[.02, .12, -.40], [.03, .18, -.50], [.07, .2, -.56]], t => .007 * (1 - t * .6), 4); S(s * .045, .15, -.375, .019, .019, .019);
      for (let i = 0; i < 3; i++) T([[.08, .06, -.24 + i * .07], [.19, .10, -.22 + i * .09], [.27, .012, -.19 + i * .11]], t => .014 * (1 - t * .6), 5); }
    setA(g, .03, .15); g.color(p => p[1] > .128 && p[1] < .175 && Math.hypot(Math.abs(p[0]) - .045, p[2] + .375) < .022 ? [.04, .03, .03] : [1, 1, 1]); let j = 0; g.each(() => { g.u[j * 2 + 1] = .5; j++; }); return nuv(g, true); }), m);
  n.shell = base('lobtail', .17, [.12, .27]); part(n.shell, geo('lobT', () => { const N = 31, P = Array.from({ length: N }, (_, i) => [0, .085 - .02 * (i / 30), -.03 + .42 * i / 30]); const g = G.tube(P, t => { const s = (t * 6) % 1, r = L(.112, .062, t ** 1.4) * (1 + .09 * (s ** 2 - .3)); return [r, r * .80]; }, 16); g.warp(p => p[1] < .03 ? [p[0], .03 + (p[1] - .03) * .4, p[2]] : p); setA(g, .02, .15); let j = 0; g.each(k => { g.u[j * 2 + 1] = C((g.p[k + 2] + .03) / .42); j++; }); for (const [a, l, w] of [[-.75, .16, .05], [.75, .16, .05], [-.36, .19, .046], [.36, .19, .046], [0, .19, .042]]) { const b = G.sphere(1, 8, 7).warp(p => [p[0] * w * (.5 + .7 * (p[2] * .5 + .5)), p[1] * .012, p[2] * l * .5]).move(0, 0, l * .5).rotY(a).move(0, .045 - Math.abs(a) * .02, .37); let i = 0; b.each(() => { b.u[i * 2 + 1] = .4; b.c[i * 4 + 3] = .8; i++; }); g.add(b); } return nuv(g, true); }), mt2); n.seat.add(n.shell); n.mats.push(mt2);
  n.tailmeat = base('tailmeat', .15, [.09, .2]); part(n.tailmeat, geo('lobM', () => { const P = Array.from({ length: 25 }, (_, i) => [0, .075, -.19 + .36 * i / 24]); const g = G.tube(P, t => { const s = (t * 5) % 1, e = Math.sqrt(C(Math.min(t, 1 - t) * 9 + .12)), r = L(.090, .052, t) * Math.min(1, e) * (1 + .10 * (s * (1 - s) * 4 - .5)); return [r, r * .82]; }, 14); setA(g, .03, .14); return nuv(g, true); }), shell(sd, 5, 3)); n.seat.add(n.tailmeat); n.mats.push(...n.tailmeat.mats);
  n.open = v => { const e = C(v); n.tailmeat.pos = [0, .015 + .115 * e + .1 * sin(e * 3.14), .17 + .01 * e]; n.tailmeat.scale = .82 + .3 * e; n.tailmeat.visible = e > .02; }; n.open(o.open || 0); oil(n, .44, .62, sd); return n; };
/* ---------- butter, fruit ---------- */
K.butter = (o, sd) => { const n = base('butter', .1, [.14, .11]), b = part(n, geo('butter', () => nuv(G.box(.27, .1, .2, .022, 3).move(0, .05, 0).noise(.004, 8))), mt('fd_food', 0, sd, { color: '#ffd95a', p2: [.7, .35, 0, 0], sss: .9 })), pd = puddle(n, '#ffc23a', .36, sd); n.melt = v => { v = C(v); b.visible = v < .98; b.scale = [1 + .3 * v, Math.max(.03, 1 - v), 1 + .3 * v]; b.rot = [0, v * .5, 0]; pd.set(v); }; return n; };
K.banana = (o, sd) => { const n = base('banana', .13, [.35, .12]), pl = !!o.peeled; part(n, geo('banana' + pl, () => { const P = Array.from({ length: 21 }, (_, i) => { const a = (i / 20 - .5) * 1.75; return [sin(a) * .42, .064, (1 - cos(a)) * .42 - .08]; }), g = G.tube(P, t => { const e = Math.min(1, C(t * 9 + .22), C((1 - t) * 7 + .16)); return .064 * Math.sqrt(e); }, pl ? 14 : 10); if (!pl) g.color((p) => Math.abs(p[0]) > .305 ? (p[0] > 0 ? '#8a7a28' : '#4a3a18') : Math.abs(p[0]) > .27 ? '#e6d060' : '#ffffff'); return nuv(g); }), pl ? mt('fd_food', 0, sd, { color: '#fbe9b4', p2: [.6, 1, 0, 0], sss: .7 }) : mt('fd_glaze', 5, sd, { color: '#ffc81e', p2: [.16, .06, .012, .0012] })); return n; };
K.strawberry = (o, sd) => { const n = base('strawberry', .25, [.12, .12]); part(n, geo('berry', () => nuv(G.lathe(curve([[0, 0], [.035, .006], [.075, .055], [.108, .125], [.112, .175], [.082, .208], [.03, .214], [0, .212]], 3), 26).noise(.004, 9))), mt('fd_glaze', 4, sd)); part(n, geo('calyx', () => { const g = G.tube([[0, .21, 0], [.005, .235, 0], [.018, .255, .004]], .009, 6); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.add(G.sphere(1, 8, 6).warp(p => { const t = p[0] * .5 + .5; return [t * .115, p[1] * .005 + .020 * sin(t * 2.6) - .030 * t * t, p[2] * .026 * (1 - t * .8)]; }).rotY(a).move(0, .212, 0)); } return nuv(g); }), mt('fd_food', 0, sd, { color: '#3f9a2c', p2: [.45, .3, 0, 0], sss: .5 })); return n; };
K.lemon = (o, sd) => { const n = base('lemon', .25, [.18, .125]); part(n, geo('lemon', () => nuv(G.lathe(curve([[0, -.19], [.024, -.182], [.045, -.155], [.10, -.105], [.125, 0], [.10, .105], [.05, .15], [.03, .175], [0, .182]], 3), 24).rotZ(Math.PI / 2).move(0, .125, 0))), mt('fd_glaze', 5, sd, { color: '#ffd21e', p2: [.80, .62, .05, .012] })); return n; };
K.cherry = (o, sd) => { const n = base('cherry', .15, [.075, .075]); part(n, geo('cherry', () => { const g = G.sphere(.075, 18, 14).warp(p => [p[0], p[1] + .075 - Math.max(0, p[1]) * .3 * Math.exp(-(p[0] * p[0] + p[2] * p[2]) * 900), p[2]]).color('#d8102a').ao(0); g.add(G.tube([[0, .12, 0], [.01, .18, 0], [.04, .25, .01]], .006, 5).color('#5a7a28').ao(0)); return g; }), mt('fd_glaze', 10, sd)); return n; };
/* ---------- desserts ---------- */
K.crepe = (o, sd) => { const r = o.r || .62, n = base('crepe', .02, [r, r]), m = mt('fd_batter', 0, sd, { color: '#f1d08a' }); n.disc = part(n, geo('crepe', () => { const rr = [0, .12, .26, .4, .54, .68, .8, .9, .965, 1]; return rev(rr.map(q => [q, 0]).concat([[1.002, .007]], rr.slice().reverse().map(q => [q, .014])), 48, a => .62 * (1 + .014 * sin(4 * a) + .010 * sin(9 * a)), (p, h) => { p[1] += h > .9 ? (h - .9) * .10 : 0; return p; }); }), m, { scale: [r / .62, 1, r / .62] }); n.fold = v => { v = C(v); m.p2[0] = v; n.h = .02 + .035 * Math.min(1, v * 2) + .07 * C(v * 2 - 1); n.folded = v; }; n.brown = v => n.cook(v, v); oil(n, r * 1.05, r * 1.05, sd); return n; };
K.mochi = (o, sd) => { const n = base('mochi', .13, [.21, .21]), m = mt('fd_batter', 1, sd); part(n, geo('mochi', () => rev([[0, 0], [.6, 0], [.88, 0], [.97, .02], [1, .06], [.97, .1], [.88, .124], [.74, .13], [.6, .132], [.46, .133], [.32, .133], [.2, .133], [.1, .133], [0, .133]], 40, a => .2 / Math.pow(Math.abs(cos(a)) ** 3.4 + Math.abs(sin(a)) ** 3.4, 1 / 3.4))), m); n.puff = v => { m.p2[0] = C(v, 0, 1.3); }; oil(n, .29, .29, sd); return n; };
const FL = { vanilla: ['#fff0cd', 1], matcha: ['#a9c26a', 0], strawberry: ['#ffb3bd', 0], yuzu: ['#ffe58a', 0], black: ['#4a4648', 0], mango: ['#ffb63a', 0] };
const scoopG = () => geo('scoop', () => { const P = [[0, 0], [.13, 0], [.185, .003], [.202, .02], [.192, .042], [.172, .058]]; for (let i = 0; i <= 10; i++) { const a = L(-.62, Math.PI / 2, i / 10); P.push([Math.max(0, cos(a) * .172), .155 + sin(a) * .165]); } let g = G.lathe(P, 34); g.warp(p => { const a = Math.atan2(p[2], p[0]), q = Math.hypot(p[0], p[2]); if (p[1] < .06 && q > .15) { const s = 1 + .07 * sin(a * 7) * sin(a * 3 + 1); return [p[0] * s, p[1] * (1 + .5 * sin(a * 5)), p[2] * s]; } const d = 1 + .022 * TF.noise3(p[0] * 9, p[1] * 16, p[2] * 9); return [p[0] * d, p[1], p[2] * d]; }); return nuv(g); });
K.icecream = (o, sd) => { const f = FL[o.flavor] || FL.vanilla, n = base('icecream', .32, [.2, .2]), m = mt('fd_batter', 3, sd, { color: f[0], p2: [0, f[1], 0, 0] }), s = part(n, scoopG(), m), pd = puddle(n, f[0], .40, sd); n.melt = v => { v = C(v); m.p2[0] = v; n.melted = v; n.h = .32 * (1 - .66 * v); s.visible = v < .985; pd.set(C(v * 1.15 - .08)); }; n.melt(o.melt || 0); return n; };
K.sundae = (o, sd) => { const f = FL[o.flavor] || FL.vanilla, f2 = FL[o.flavor2 || 'strawberry'], n = base('sundae', .78, [.24, .24]), m = mt('fd_batter', 3, sd, { color: f[0], p2: [0, f[1], 0, 0] }), m2 = mt('fd_batter', 3, sd + 3, { color: f2[0], p2: [0, 0, 0, 0] });
  part(n, geo('fill', () => rev([[0, .2], [.5, .205], [.72, .25], [.9, .31], [.94, .335], [.7, .345], [0, .35]], 24, .215)), m2); const a = part(n, scoopG(), m, { pos: [-.085, .30, .03], scale: .78 }), b = part(n, scoopG(), m2, { pos: [.095, .30, -.02], scale: .74 });
  const sc = part(n, geo('sauce', () => rev([[1, 0], [1.02, .03], [.97, .10], [.8, .19], [.5, .255], [.2, .28], [0, .283]], 40, .172, (p, h, an) => { if (h > .9) { const d = .5 + .5 * sin(an * 5 + 1) * cos(an * 3); p[1] -= .10 * d * (p[1] < .05 ? 1 : .4); } return p; }).color('#5c220c').ao(0)), mt('fd_glaze', 10, sd), { pos: [-.085, .385, .03], scale: .86 });
  const ch = part(n, K.cherry({}, sd).seat.kids[0].geo, mt('fd_glaze', 10, sd), { pos: [-.085, .595, .03] }); part(n, geo('wafer', () => G.cyl(.026, .026, .42, 12, .004).color(p => (Math.floor((p[1] * 14 + Math.atan2(p[2], p[0]) / TAU + 9)) % 2 ? '#d89a4a' : '#a5642a')).ao(0)), mt('fd_glaze', 10, sd), { pos: [.12, .55, -.10], rot: [-.25, 0, -.35] });
  part(n, geo('coupe', () => G.lathe(curve([[0, 0], [.13, .002], [.135, .012], [.05, .03], [.022, .06], [.022, .12], [.05, .165], [.14, .20], [.205, .29], [.235, .39]], 3), 32)), TF.mat({ color: '#dff0f2', rough: .05, coat: 1, rim: .9, alpha: .26, double: true, blend: 'alpha' }), { shadow: false }); n.melt = v => { v = C(v); m.p2[0] = m2.p2[0] = v * .75; const d = v * .16; a.pos = [-.085, .30 - d * .3, .03]; sc.pos = [-.085, .385 - d, .03]; sc.scale = [.86 + .1 * v, .86 - .35 * v, .86 + .1 * v]; ch.pos = [-.085, .595 - d * 1.4, .03]; }; return n; };
/* ---------- tableware ---------- */
const PL = [[0, .012], [.5, .012], [.53, 0], [.57, 0], [.6, .016], [.92, .043], [.985, .055], [1, .062], [.98, .067], [.9, .055], [.78, .043], [.64, .032], [.5, .027], [.25, .025], [0, .025]];
const PSH = { round: [1, .42, 1, 1], square: [a => 1 / Math.pow(Math.abs(cos(a)) ** 6 + Math.abs(sin(a)) ** 6, 1 / 6), .37, 1, 1], leaf: [a => { const c = Math.abs(cos(a)); return .80 + .42 * c ** 9 + .03 * sin(a * 9); }, .45, 1.12, .78] };
const second = h => TF.lin(h).concat([0]);
K.plate = (o, sd) => { const sh = PSH[o.shape] ? o.shape : 'round', [f, r, sx, sz] = PSH[sh], n = base('plate', .067, [r * sx, r * sz]); const m = o.glaze || sh !== 'round' ? mt('fd_glaze', 0, sd, { color: o.glaze || (sh === 'square' ? '#20303c' : '#5f9a72'), p2: second(o.rim || (sh === 'square' ? '#8a4a1c' : '#c8b070')) }) : mt('fd_glaze', 1, sd, { color: '#fff', p2: second(o.ink || '#123a8a') }); part(n, geo('plate' + sh, () => rev(PL, 56, f, p => [p[0] * r * sx, p[1], p[2] * r * sz])), m); n.top = .026; if (o.size) n.scale = o.size; return n; };
const BW = curve([[0, .014], [.40, .014], [.43, 0], [.5, 0], [.52, .02], [.78, .10], [.95, .19], [1, .255], [.985, .262], [.965, .255], [.90, .19], [.72, .105], [.4, .045], [0, .035]], 2);
K.bowl = (o, sd) => { const r = o.r || .3, n = base('bowl', .26, [r, r]); part(n, geo('bowl', () => rev(BW, 40, .3)), mt('fd_glaze', 0, sd, { color: o.glaze || '#a8321e', p2: second(o.rim || '#2a1408') }), { scale: [r / .3, 1, r / .3] }); n.top = .04; return n; };
K.cup = (o, sd) => { const n = base('cup', .24, [.11, .11]); part(n, geo('cup', () => rev([[0, .012], [.6, .012], [.64, 0], [.76, 0], [.86, .02], [.96, .07], [1, .14], [1, .23], [.975, .24], [.95, .23], [.94, .14], [.86, .06], [.6, .035], [0, .032]], 28, .11)), mt('fd_glaze', 0, sd, { color: o.glaze || '#3f7f86', p2: second(o.rim || '#6a3a1a') })); part(n, geo('tea', () => nuv(G.disc(.104, 24).move(0, .19, 0))), TF.mat({ color: '#7d8a1e', rough: .06, coat: 1, sss: .4 })); n.top = .19; return n; };
K.eggbowl = (o, sd) => { const N = o.n === undefined ? 4 : o.n, n = base('eggbowl', .42, [.36, .36]), b = K.bowl({ r: .36, glaze: o.glaze || '#2b4a6a', rim: '#c89a5a' }, sd); n.seat.add(b); n.eggs = []; const at = [[-.11, .075, .06, 1.35, .3], [.12, .08, .05, 1.3, -.7], [.0, .085, -.13, 1.4, 2], [.01, .20, .0, 1.15, 1.1], [-.17, .16, -.08, 1.2, 2.4], [.17, .16, -.06, 1.2, -2]]; for (let i = 0; i < Math.min(N, 6); i++) { const e = K.egg({ tone: ['#e0ad7e', '#f0dcc4', '#cf9666'][i % 3] }, sd + i), q = at[i]; e.pos = [q[0], q[1], q[2]]; e.rot = [q[3], q[4], 0]; e.home = e.pos.slice(); n.eggs.push(e); n.seat.add(e); } n.pieces = n.eggs; return n; };
/* ---------- tools and toys (vertex colour, vC.a = metal) ---------- */
const paint = (g, c, metal = 0) => g.color(c).ao(metal), toy = (n, key, fn, sd, o = {}) => part(n, geo(key, fn), mt('fd_glaze', o.mode === undefined ? 10 : o.mode, sd, o));
const shaker = (kind, body, band, cap) => (o, sd) => { const n = base(kind, .42, [.115, .115]); toy(n, kind, () => { const g = paint(G.lathe(curve([[0, 0], [.095, 0], [.112, .014], [.108, .10], [.09, .20], [.092, .27]], 3), 28), p => p[1] > .10 && p[1] < .135 || p[1] > .145 && p[1] < .158 ? band : body); g.add(paint(G.lathe([[.094, .262], [.105, .264], [.107, .275], [.107, .315], [.103, .325], [.10, .328], [.092, .36], [.072, .39], [.04, .41], [0, .417]], 28), cap, 1)); for (let i = 0; i < 7; i++) { const a = i / 6 * TAU, q = i === 6 ? 0 : .045; g.add(paint(G.sphere(.0095, 6, 4).move(cos(a) * q, i === 6 ? .417 : .405, sin(a) * q), '#0a0a0c')); } return g; }, sd); n.nozzle = [0, .42, 0]; return n; };
K.salt = shaker('salt', '#f2f1ea', '#1d5fae', '#d6dae2'); K.pepper = shaker('pepper', '#1b1a1f', '#d0342a', '#d6dae2');
const bottle = (kind, col, cap, lab) => (o, sd) => { const n = base(kind, .62, [.12, .12]); part(n, geo('b1' + kind, () => { const g = G.lathe(curve([[0, 0], [.10, 0], [.118, .02], [.118, .12], [.108, .20], [.118, .28], [.114, .36], [.075, .41]], 3), 28); g.color(p => p[1] > .11 && p[1] < .29 && p[2] > .02 && Math.abs(p[0]) < .085 ? lab : '#ffffff').ao(0); return g; }), mt('fd_glaze', 10, sd, { color: col, sss: .9 })); toy(n, 'b2' + kind, () => paint(G.lathe([[.078, .40], [.088, .402], [.088, .445], [.07, .455], [.045, .475], [.016, .615], [.008, .62], [0, .62]], 22), cap), sd); n.nozzle = [0, .62, 0]; return n; };
K.oil = bottle('oil', '#f0a818', '#e8402a', '#fff4d8'); K.sauce = bottle('sauce', '#3a1206', '#f4efe2', '#e8b84a');
K.torch = (o, sd) => { const n = base('torch', .64, [.13, .25]); toy(n, 'torch', () => { const g = paint(G.lathe(curve([[0, 0], [.10, 0], [.118, .015], [.118, .30], [.10, .345], [.055, .37]], 3), 28), p => p[1] > .19 && p[1] < .225 ? '#f4e9c8' : p[1] < .012 ? '#888888' : '#c22a1c'); g.add(paint(G.cyl(.05, .058, .06, 20, .008).move(0, .39, 0), '#c9ccd2', 1)); g.add(paint(G.box(.085, .13, .12, .025, 3).move(0, .475, .01), '#17181c')); g.add(paint(G.box(.03, .06, .03, .01, 2).rotX(.35).move(0, .47, -.075), '#e0a52a')); g.add(paint(G.cyl(.03, .03, .05, 14, .006).rotX(-Math.PI / 2).move(0, .575, .085), '#17181c')); g.add(paint(G.tube(curve([[0, .53, .0], [0, .575, -.02], [0, .59, -.07], [0, .59, -.12]], 3), .018, 9), '#d9a441', 1)); g.add(paint(G.lathe([[.026, -.06], [.034, -.055], [.038, .055], [.034, .06], [.028, .055], [.024, -.05]], 18).rotX(-Math.PI / 2).move(0, .59, -.17), '#e2b45a', 1)); return g; }, sd); n.nozzle = [0, .59, -.24]; return n; };
K.chefhat = (o, sd) => { const n = base('chefhat', .62, [.3, .3]); toy(n, 'hat', () => { const g = G.lathe(curve([[.205, 0], [.212, .003], [.208, .10], [.205, .17], [.212, .19], [.262, .30], [.30, .42], [.285, .52], [.21, .585], [.10, .605], [0, .60]], 2), 56); g.warp(p => { const a = Math.atan2(p[2], p[0]), k = TF.smooth(.17, .3, p[1]) * (1 - TF.smooth(.5, .62, p[1]) * .5), s = 1 + k * (.055 * Math.abs(sin(a * 8)) - .02) + k * .02 * sin(a * 3 + 1); return [p[0] * s, p[1] + k * .02 * sin(a * 2 + .5), p[2] * s]; }); return g.color(p => p[1] > .165 && p[1] < .188 ? '#cfc9c0' : '#ffffff').ao(0); }, sd, { mode: 8, color: o.color || '#f7f4ee', double: true }); return n; };
K.squirt = (o, sd) => { const n = base('squirt', .34, [.19, .21]); toy(n, 'squirt', () => { const g = G.sphere(1, 26, 18).warp(p => [p[0] * .165, p[1] * .15 + .155, p[2] * .175]).color((p) => p[1] < .11 ? '#fff3dc' : p[1] > .25 && sin(p[0] * 40) * sin(p[2] * 40) > .2 ? '#e2601a' : '#ff9626').ao(0); const S = (r, x, y, z, c, s = [1, 1, 1]) => g.add(paint(G.sphere(r, 14, 10).scale(...s).move(x, y, z), c)); for (const s of [-1, 1]) { S(.046, s * .085, .225, -.115, '#ffffff'); S(.027, s * .096, .232, -.148, '#17141a'); S(.009, s * .088, .244, -.172, '#ffffff'); g.add(paint(G.sphere(1, 10, 8).warp(p => [p[0] * .055, p[1] * .012, p[2] * .045]).rotZ(s * .5).move(s * .18, .15, .0), '#ffc23a')); S(.022, s * .12, .165, -.125, '#ff6f5a', [1, .6, .5]); } g.add(paint(G.sphere(1, 10, 8).warp(p => [p[0] * .014, p[1] * .075, p[2] * .055]).move(0, .17, .19), '#ffc23a')); g.add(paint(G.torus(.026, .013, 16, 8).rotX(Math.PI / 2).move(0, .15, -.18), '#ff6f5a')); g.add(paint(G.sphere(.018, 8, 6).move(0, .15, -.172), '#3a0c10')); for (let i = 0; i < 16; i++) { const a = i * 2.4, y = .35 + .6 * (i / 16), r = Math.sqrt(1 - y * y), N = V.norm([cos(a) * r, y, sin(a) * r * .9 + .25]); if (N[2] < -.45) continue; g.add(paint(G.cyl(0, .014, .04, 6).apply(TF.m.trs([N[0] * .172, .155 + N[1] * .157, N[2] * .182], [Math.atan2(Math.hypot(N[0], N[2]), N[1]) * 1, Math.atan2(N[0], N[2]), 0], [1, 1, 1])), '#ffd98a')); } return g; }, sd); n.nozzle = [0, .15, -.21]; return n; };
K.golfball = (o, sd) => { const n = base('golfball', .17, [.085, .085]); part(n, geo('golf', () => nuv(G.sphere(.085, 24, 16).move(0, .085, 0))), mt('fd_glaze', 6, sd, { p2: [.085, 0, 0, 0] })); return n; };
K.coin = (o, sd) => { const n = base('coin', .032, [.13, .13]); part(n, geo('coin', () => nuv(G.lathe([[0, .004], [.108, .004], [.112, 0], [.126, 0], [.13, .005], [.13, .027], [.126, .032], [.112, .032], [.108, .028], [0, .028]], 36, false))), mt('fd_glaze', 7, sd, { p2: [.13, 0, 0, 0], rough: .25 })); return n; };
/* aliases */
Object.assign(K, { saltshaker: K.salt, peppershaker: K.pepper, oilbottle: K.oil, saucebottle: K.sauce, bottle: K.oil, plateround: (o, s) => K.plate(Object.assign({}, o, { shape: 'round' }), s), platesquare: (o, s) => K.plate(Object.assign({}, o, { shape: 'square' }), s), plateleaf: (o, s) => K.plate(Object.assign({}, o, { shape: 'leaf' }), s), eggcooked: K.friedegg, pinkmeat: K.steakcubes });
delete K.pinkmeat; delete K.eggcooked;

/* ================================================================ public */
const none = () => { }, OPS = ['open', 'spread', 'stack', 'lava', 'beat', 'toss', 'spreadOut', 'melt', 'fold', 'brown', 'puff'];
TF.food = { kinds: Object.keys(K), make(kind, o = {}) { let f = K[kind]; if (!f) { TF.err(new Error('unknown food kind ' + kind), 'food'); f = K.egg; } const sd = o.seed === undefined ? SEED = SEED % 97 + 1 : o.seed, n = f(o, sd); n.kind = kind; for (const k of OPS) if (!n[k]) n[k] = none; if (!n.nozzle) n.nozzle = [0, n.h, 0]; if (o.scale) n.scale = o.scale; return n; },
  /* builds every geometry; about a quarter of a second in total, spread over frames by the caller if wanted */
  warm(kind) { for (const k of kind ? [kind] : TF.food.kinds) TF.food.make(k); for (const s of ['heart', 'star']) TF.food.make('friedegg', { shape: s }); } };
TF.mod({ name: 'food', init() { if (TF.capture) return; const l = TF.food.kinds.slice(), go = () => { const t = performance.now(); while (l.length && performance.now() - t < 6) try { TF.food.make(l.shift()); } catch (e) { TF.err(e, 'food warm'); } if (l.length) setTimeout(go, 12); }; go(); } });
})();

