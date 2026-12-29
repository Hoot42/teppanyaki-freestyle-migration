/* TeppanYaki: Freestyle — the audience. 16 vinyl-toy guests, seated behind the counter, who watch, cheer, eat, laugh and get splattered.
   One guest = body + head (mouth is a real morphing hole) + eyes/brows + hair + hat + 2 bendy arms + prop: about 10 draws, under 7k triangles. */
(() => {
'use strict';
const TF = window.TF, G = TF.geo, V = TF.v, M = TF.m, C = TF.clamp, L = TF.lerp, S01 = TF.smooth, TAU = Math.PI * 2;
const MY = -.165, SEAT_Z = -2.95, PLATE_Z = -2.0;       // mouth height on every head (head space); seat and plate depth

/* =====================================================================================================
   SURFACES
   ===================================================================================================== */
const SQ = 'vC=vec4(aC.rgb*aC.rgb,aC.a);';              // set from the raw attribute (stored as square roots), never from vC
/* --- head: uv = (angle round the mouth, ring). ring <1 mouth cavity, 1 = lip line, 1..2 lips and cheeks, >2 rest of the head.
   uP = open, smile, width, skew   uP2 = blush, soot, puff one side (signed), puff both   tint = lipstick, tooth gap, freckles, stubble */
TF.pattern('guest_face', `
 s.alb=uCol*vC.rgb*.80;s.alpha=1.;s.ao=1.;float t=vU.y;vec3 o=vO;
 if(t<.995){float op=uP.x,up=.004+.032*op,dn=.004+.14*op;
  s.alb=mix(vec3(.30,.03,.04),vec3(.05,.004,.008),smoothstep(1.,.35,t));s.sss=.1;s.rough=.35;s.rim=0.;s.ao=.35+.5*t;
  vec2 q=vO.xy;float tg=length((q-vec2(0.,-dn*.92))/vec2(.066,dn*.55+.004));
  if(op>.12){float e=fwidth(tg)*1.5+.03;float k=smoothstep(1.+e,1.-e,tg);s.alb=mix(s.alb,vec3(.80,.20,.20)*(.75+.25*smoothstep(.0,.012,abs(q.x))),k);s.ao=mix(s.ao,.8,k);
   float ed=up-.034;float tt=smoothstep(ed-.003,ed+.003,q.y)*smoothstep(.12,.3,op);
   tt*=1.-.18*smoothstep(.004,.0,abs(fract(q.x/.031+.5)-.5)*.031);
   if(vI.y>.5)tt*=1.-smoothstep(.004,-.002,abs(q.x-.016)-.013);
   s.alb=mix(s.alb,vec3(.93,.90,.84),tt);s.ao=mix(s.ao,.95,tt);s.coat=.6*max(tt,k);}
  else{s.alb=vec3(.16,.03,.03);}
 }else{
  s.alb*=.95+.10*vnoise(o*7.);
  float front=smoothstep(.0,.18,o.z);
  vec2 ck=vec2(abs(o.x)-.215,o.y+.115);float b=exp(-dot(ck,ck)/.0062)*front;
  s.alb=mix(s.alb,s.alb*vec3(1.22,.56,.52),b*clamp(uP2.x,0.,1.));
  float lp=smoothstep(1.15+.12*vI.x,1.07+.10*vI.x,t);s.alb=mix(s.alb,mix(s.alb*vec3(.92,.60,.56),s.alb*vec3(1.02,.40,.42)+vec3(.055,.0,.012),vI.x),lp*(.30+.62*vI.x));
  s.rough=mix(s.rough,.42,lp);s.alb*=1.-.45*smoothstep(1.07,1.,t);
  if(vI.z>.0){vec2 v=voro(o.xy*34.);float fk=smoothstep(.24,.10,v.x)*exp(-sqr((o.y+.075)/.06))*smoothstep(.30,.22,abs(o.x))*front;s.alb*=1.-fk*.42*vI.z*vec3(.6,1.,1.2);}
  if(vI.w>.0){float st=smoothstep(-.02,-.13,o.y+abs(o.x)*-.25)*smoothstep(-.1,.1,o.z)*(1.-lp);s.alb=mix(s.alb,s.alb*vec3(.50,.52,.56),st*vI.w*(.65+.5*hash31(floor(o*150.))));}
  /* singed: a few grey ash smudges (cheek, nose, brow, chin), never a mask: the skin always shows through */
  if(uP2.y>.01){float n1=vnoise(o*26.),n2=vnoise(vec3(o.x*60.+o.y*30.,o.y*22.,o.z*20.));float sm=0.;vec4 k[5];k[0]=vec4(-.235,-.105,.075,.045);k[1]=vec4(.225,-.15,.055,.032);k[2]=vec4(.0,-.05,.04,.034);k[3]=vec4(.13,.265,.085,.030);k[4]=vec4(-.07,-.30,.06,.024);
   for(int i=0;i<5;i++){vec2 e=(o.xy-k[i].xy)/k[i].zw;e.y+=e.x*.35;sm=max(sm,smoothstep(1.25,.35,length(e)+(n1-.5)*.9));}
   sm*=(.45+.55*n2)*step(.0,o.z)*uP2.y;float sp=smoothstep(.80,.88,vnoise(o*75.))*smoothstep(.1,.2,o.z)*uP2.y;s.alb=mix(s.alb,vec3(.085,.080,.082),clamp(sm*.78+sp*.5,0.,.8));s.rough=mix(s.rough,.9,sm);}
  s.ao=.55+.45*smoothstep(-.46,-.24,o.y);
 }`, { vert: SQ + `
 float t=aU.y,th=aU.x,op=uP.x,ct=cos(th),st=sin(th);
 float J=smoothstep(-.17,-.32,p.y)*smoothstep(-.16,.14,p.z);
 if(t<2.5){vec2 a[2];vec2 m[2];for(int k=0;k<2;k++){float O=k==0?0.:uP.x,sm=k==0?0.:uP.y,wd=k==0?1.:uP.z;float up=.004+.032*O,dn=.004+.14*O;
   float cy=sm*.055*(ct*ct-.4);a[k]=vec2(.1*wd*sign(ct)*pow(abs(ct),.9),(st>=0.?up*pow(st,.7):-dn*pow(-st,.72)));m[k]=vec2(0.,(up-dn)*.5);if(t<1.)a[k]=mix(m[k],a[k],t);if(k==1&&t<1.)vO=vec3(a[k],t);a[k].y+=cy;}
  float u=clamp(t-1.,0.,1.);vec2 d=(a[1]-a[0])*(1.-u);d.x+=uP.w*.028*(1.-.6*u);vec2 q=p.xy;p.xy+=d;p.z-=(dot(p.xy,p.xy)-dot(q,q))/.80;
  if(t<1.)p.z-=(1.-pow(t,5.))*.15*sqrt(clamp(op,0.,1.));
  else{float b=(t-1.13)/.085;b=exp(-b*b);p+=n*b*(.004+.007*aI.x);vec2 r=vec2(ct,st);n=normalize(n+vec3(r,0.)*(smoothstep(1.1,1.22,t)*smoothstep(1.6,1.25,t)*.55-smoothstep(1.12,1.,t)*.7));}}
 p.y-=J*.085*op;p.x+=J*uP.w*.02;
 vec3 pk=vec3(abs(p.x)-.24,p.y+.15,p.z-.24);float pf=exp(-dot(pk,pk)/.018)*(uP2.w+max(0.,uP2.z*sign(p.x)));p+=n*pf*.075;
 ` });
/* --- eyes and brows in one draw. uv.x: -1..1 left eye, 9..11 right eye, 20+k left brow, 30+k right brow
   uP = gaze x, gaze y, close left, close right   uP2 = squint, tilt(+ angry), pupil size, closed curve (1 = joyful arch)   tint = brow up L, brow up R, brow angle, burnt */
const LID = `float sd=aux<5.?-1.:1.;vec2 q=vec2(aux<5.?aux:aux-10.,auy);float cl=sd<0.?uP.z:uP.w;float inn=-q.x*sd,qx=1.-q.x*q.x;
 float meet=mix(-.42*qx+.02,.50*qx-.12,uP2.w);float top=mix(.86-.22*q.x*q.x-uP2.y*inn*.55*step(0.,uP2.y*inn)-abs(uP2.y)*.12,meet,cl);float bot=mix(-1.15,meet,max(uP2.x,smoothstep(.45,1.,cl)));`;
TF.pattern('guest_eye', `
 float aux=vU.x,auy=vU.y;s.alpha=1.;s.ao=1.;
 if(aux>15.){s.alb=vC.rgb*(.75+.5*vnoise(vO*vec3(90.,30.,30.)));s.rough=.7;s.sss=0.;s.coat=0.;s.alb=mix(s.alb,vec3(.02),vI.w);}
 else{${LID}
  vec3 skin=vC.rgb*.80;float r=length(q),aw=fwidth(q.y)*1.2+.004,ew=.65*length(vec2(dFdx(q.y),dFdy(q.y))),eh=min(ew,.05),e3=max(.03,ew),e2=max(.02,eh),e1=max(.015,eh);float lash=vC.a;
  vec2 c=uP.xy*vec2(.33,.30),m=(q-c)*vec2(1.,1.17);float d=length(m),ir=.69,pr=ir*.54*uP2.z;
  vec3 w=vec3(.80,.78,.75)*mix(.55,1.,smoothstep(top,top-.55,q.y))*mix(1.,.80,smoothstep(.7,1.,r));
  float an=atan(m.y,m.x);vec3 ic=uCol*(.45+1.35*smoothstep(.35,-.5,m.y))*(.8+.4*vnoise(vec3(an*7.,d*3.,1.)));ic*=mix(1.,.28,smoothstep(ir*.74,ir,d));
  vec3 a=mix(w,ic,smoothstep(ir+e3,ir-e3,d));a=mix(a,vec3(.012,.009,.012),smoothstep(pr+e3,pr-e3,d));
  float h1=smoothstep(.165+e2,.165-e2,length((q-c-vec2(-.22,.27))*vec2(1.,.9))),h2=smoothstep(.075+e1,.075-e1,length(q-c-vec2(.25,-.26)))*.0056/(.0056+eh*eh*.5);
  s.alb=a;s.rough=.12;s.coat=1.;s.sss=.15;s.rim=0.;
  /* lids */
  float lt=smoothstep(top-aw,top+aw,q.y),lb=smoothstep(bot+aw,bot-aw,q.y),ld=max(lt,lb);
  float th=(.066+.075*lash)*(1.-.45*max(inn,0.)+.5*lash*max(-inn,0.));
  float line=smoothstep(th+aw,th-aw,abs(q.y-top+th*.4))*smoothstep(1.3,.9,r);
  line=max(line,smoothstep(.98-.10*lash,1.02,r+.05*q.y)*step(0.,q.y+.25*lash-.05)*.85*(1.-lt));
  float mk=smoothstep(.55,.85,lash);vec3 lid=mix(skin*(.90+.10*smoothstep(0.,.5,q.y-top)),skin*vec3(.50,.24,.36),mk*lt*.85*smoothstep(.55,.0,q.y-top));lid*=1.-.25*smoothstep(.03,.0,abs(q.y-top-.24))*lt*(1.-clamp(cl,0.,1.));
  s.emit=vec3(1.25)*(h1+h2*.7)*(1.-ld)*(1.-line);
  s.alb=mix(s.alb,lid,ld);s.rough=mix(s.rough,.55,ld);s.coat=mix(1.,0.,ld);s.sss=mix(.15,.55,ld);
  s.alb=mix(s.alb,vec3(.028,.014,.012),line);s.coat*=1.-line;s.rough=mix(s.rough,.6,line);
  {float re=smoothstep(.97-max(.02,ew),.97+max(.02,ew),r);s.alb=mix(s.alb,skin*.80,re*(1.-line)*(1.-lt));s.coat*=1.-re;}}`, { vert: SQ + `
 float aux=aU.x,auy=aU.y;
 if(aux>15.){float sd=aux<28.?-1.:1.,k=aux-(sd<0.?20.:30.);float dy=(sd<0.?aI.x:aI.y)*.055+aI.z*(k-.42)*.10;p.y+=dy;p.z-=max(0.,dy)*.35;p+=n*aI.w*.012*(vh(aP*40.)-.3);}
 else{${LID} float kc=clamp(cl,0.,1.);p-=n*.036*kc*max(0.,1.-dot(q,q));n=normalize(mix(n,normalize(p),.8*kc));p+=n*.012*max(smoothstep(top-.06,top+.08,q.y),smoothstep(bot+.06,bot-.08,q.y));}` });
/* --- bendy arm with a real hand. Node sits at the shoulder. uP = hand xyz, finger curl   uP2 = elbow xyz, hand twist   tint.xyz = finger direction */
TF.pattern('guest_arm', `
 s.alb=vC.rgb*.80;s.alpha=1.;s.ao=1.;float sk=1.-vC.a;float w=vnoise(vec3(vU.x*50.,vU.y*60.,2.));
 if(sk<.5){s.rough=.85;s.alb*=.86+.24*w;s.sss=0.;s.N=bump(s.N,w,.0015);s.rim=.5;s.rimc=s.alb*2.;}else{s.rough=.5;s.alb*=.95+.1*w;}`, { vert: SQ + `
 vec3 H=uP.xyz,E=uP2.xyz,Fd=normalize(aI.xyz);
 if(aU.y<1.5){float t=aU.y;vec3 K=2.*E-H*.5;vec3 pn=normalize(cross(E,H-E)+vec3(1e-5,0.,0.));vec3 T=normalize(2.*(1.-t)*K+2.*t*(H-K));vec3 B=cross(pn,T);p=2.*t*(1.-t)*K+t*t*H+pn*aP.x+B*aP.y+T*aP.z;n=normalize(pn*aN.x+B*aN.y+T*aN.z);}
 else{float z0=.075,z=aP.z-z0;if(z>0.){float a=uP.w*min(z/.10,1.2)*1.5;float c=cos(a),q=sin(a);p=vec3(p.x,p.y*c-z*q*.75,z0+z*(1.-.35*a*.5)*max(c,.0)+p.y*q*.8);n=vec3(n.x,n.y*c-n.z*q,n.y*q+n.z*c);}
  vec3 rf=abs(Fd.y)<.9?vec3(0,1,0):vec3(0,0,1);vec3 r0=normalize(rf-Fd*dot(rf,Fd)),q0=cross(Fd,r0);vec3 Y=r0*cos(uP2.w)+q0*sin(uP2.w),X=cross(Y,Fd);p=H+X*p.x+Y*p.y+Fd*p.z;n=X*n.x+Y*n.y+Fd*n.z;}` });
/* --- outfits. uP = kind, second colour rgb   uP2 = third colour rgb. vC.a: 1 = printed cloth, .5 = plain cloth, 0 = skin */
TF.pattern('guest_cloth', `
 s.alpha=1.;s.ao=.45+.55*smoothstep(.25,.85,vO.y);vec3 b=uP.yzw,c3=uP2.rgb,o=vO;int k=int(uP.x+.5);float fr=smoothstep(.02,.08,o.z);float wv=vnoise(vec3(o.x*120.,o.y*120.,o.z*90.));vec2 gq=vec2(atan(o.x,o.z),o.y),gx=dFdx(gq),gy=dFdy(gq);float px=length(vec2(gx.x,gy.x)),py=length(vec2(gx.y,gy.y));
 if(vC.a<.25){s.alb=vC.rgb*.8;s.sss=.5;s.rough=.52;}
 else if(vC.a<.75){s.alb=vC.rgb*(.68+.14*wv);s.rough=.7;s.sss=0.;s.rim=.4;s.rimc=s.alb*2.;}
 else{s.alb=uCol*(.88+.2*wv);s.rough=.82;s.sss=0.;s.rim=.55;s.rimc=uCol*2.;float h=wv*.2;float ax=abs(o.x);
  if(k==0||k==5||k==11){vec2 g=vec2(atan(o.x,o.z)*26.,o.y*46.);h=1.6*tri(g.x+.6*tri(g.y,46.*py),26.*px+27.6*py);s.alb*=.80+.35*h;
   if(k==5){vec2 q=vec2(o.x,o.y-.70)*4.6;q.y-=abs(q.x)*.62;float hd=length(q);s.alb=mix(s.alb,b*(.85+.3*h),smoothstep(.5,.46,hd)*fr);s.alb=mix(s.alb,b*(.85+.3*h),step(.5,fract(o.y*9.+.2))*smoothstep(.42,.40,o.y));}
   if(k==11){s.alb=mix(s.alb,b*(.85+.3*h),smoothstep(.62,.66,o.y+.03*sin(o.x*40.)));float st=smoothstep(.012,.007,abs(ax-.06))*step(.68,o.y)*fr;s.alb=mix(s.alb,c3,st);}}
  else if(k==1){float st=smoothstep(-.12-31.*py,.12+31.*py,sin(o.y*62.));s.alb=mix(s.alb,b*(.9+.2*wv),st);}
  else if(k==2||k==13){float v=smoothstep(.0,.006,(o.y-.52)*.42-ax);if(k==2){s.alb*=1.+1.1*smoothstep(.07+9.*px,.0,abs(fract(gq.x*9.)-.5))*.07/(.07+9.*px);float lp=smoothstep(0.,.008,(o.y-.50)*.62-ax)*(1.-v);s.alb=mix(s.alb,uCol*.72,lp);h+=lp*2.;}
   else{v=1.;}
   vec3 sh=c3*(.93+.1*wv);float bt=smoothstep(.011,.007,length(vec2(o.x,fract(o.y*9.)/9.-.055)));if(k==13)sh=mix(sh,vec3(.5,.45,.4),bt);
   float tw=mix(.055,.028,smoothstep(.55,.98,o.y));float ti=smoothstep(tw+.004,tw-.004,ax)*(k==2?1.:0.);sh=mix(sh,b*(.8+.4*step(.5,fract((o.y+o.x)*16.))),ti);if(k==13){float cr=smoothstep(.004,.0,abs(ax-.10-(o.y-.9)*.2)-.003)*step(.7,o.y);sh*=1.-.3*cr;}s.alb=mix(s.alb,sh,v*fr);h+=v*fr*1.5;}
  else if(k==3||k==6){vec2 g=vec2(atan(o.x,o.z)*.42,o.y);
   if(k==3){vec2 q=g*8.5,id=floor(q),f=fract(q)-.5;f+=(vec2(hash21(id),hash21(id+7.))-.5)*.35;float a=atan(f.y,f.x),r=length(f);float pt=smoothstep(.02,-.02,r-.27*(.72+.28*abs(cos(a*2.5+hash21(id)*6.))));s.alb=mix(s.alb,mix(c3,vec3(1.,.95,.9),hash21(id+3.)*.7),pt);s.alb=mix(s.alb,vec3(.95,.72,.15),smoothstep(.09,.06,r));}
   else{vec2 q=g*vec2(9.,18.);float rw=floor(q.y),best=0.;for(int j=1;j>=-1;j--){float ry=rw+float(j);vec2 f=vec2(fract(q.x+mod(ry,2.)*.5)-.5,(q.y-ry)*.5);float r=length(f);if(f.y>=0.&&r<.52)best=pulse(r*5.8,.39,5.8*length(vec2(dot(f,gx*vec2(3.78,9.)),dot(f,gy*vec2(3.78,9.))))/max(r,.02));}best=mix(best,.34,smoothstep(.2,.4,9.*max(.42*px,py)));s.alb=mix(s.alb,b,best*.85);}
   float e=o.x-(o.y-.80)*.62;float e2=-o.x-(o.y-.80)*.62;float cl=max(smoothstep(.052,.046,abs(e))*step(.5,o.y),smoothstep(.052,.046,abs(e2))*step(.74,o.y))*fr;float un=smoothstep(.0,.005,(o.y-.80)*.62-ax-.03)*fr;s.alb=mix(s.alb,k==3?b:c3,cl);h+=cl*2.;s.alb=mix(s.alb,vec3(.95,.93,.9),un);}
  else if(k==4){float n=fbm(o*14.);s.alb=uCol*(.7+.6*n);s.rough=.30;s.rim=.2;h=n*2.5;float v=smoothstep(0.,.006,.05+(o.y-.5)*.24-ax)*fr;vec3 sh=c3*(.9+.2*wv);vec2 q=vec2(o.x,o.y-.72)*9.;float sk=smoothstep(.03,-.03,abs(length(q)-.55)-.09)+smoothstep(.05,0.,abs(q.x+q.y*.3)-.07)*step(abs(q.y),.8);sh=mix(sh,b,min(1.,sk));s.alb=mix(s.alb,sh,v);s.rough=mix(s.rough,.85,v);
   float zp=smoothstep(.013,.006,abs(.05+(o.y-.5)*.24-ax))*fr;s.alb=mix(s.alb,vec3(.75),zp);s.metal=zp;h+=zp*2.*mix(.5,pulse(o.y*50.+.25,.5,50.*py),step(50.*py,1.));}
  else if(k==7){vec2 g=vec2(atan(o.x,o.z)*.42,o.y)*5.5,id=floor(g),f=fract(g)-.5;float a=hash21(id)*6.28;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;float ang=atan(f.y,f.x),r=length(f);float lf=smoothstep(.03,-.03,r-.46*pow(abs(cos(ang*2.)),.45)*(.8+.2*cos(ang*14.)));s.alb=mix(s.alb,b,lf);float fl=smoothstep(.02,-.02,r-.19*(.75+.25*cos(ang*5.)));s.alb=mix(s.alb,c3,fl);s.alb=mix(s.alb,vec3(1.,.75,.1),smoothstep(.06,.03,r));
   float v=smoothstep(.0,.005,(o.y-.76)*.55-ax)*fr;s.alb=mix(s.alb,vec3(.93),v);}
  else if(k==8){float e=o.x+.10;s.alb*=1.-.35*smoothstep(.006,.0,abs(e))*fr;vec2 q=vec2(ax-.095,fract(o.y*6.5)/6.5-.077);float r=length(q),be=max(.002,py);float bt=smoothstep(.02+be,.02-be,r)*fr*step(.4,o.y)*step(o.y,.98);s.alb=mix(s.alb,b,bt);s.rough=mix(s.rough,.2,bt);s.metal=bt;h+=bt*4.;float pp=smoothstep(.008,.004,abs(ax-.17+.05*sin(o.y*4.)))*fr;s.alb=mix(s.alb,c3,pp);}
  else if(k==9){float v=smoothstep(.0,.006,(o.y-.55)*.45-ax)*fr;float lp=smoothstep(0.,.008,(o.y-.50)*.72-ax)*(1.-v)*fr;s.alb*=1.-.13*lp;h+=lp*2.;s.alb=mix(s.alb,b*(.9+.2*step(.5,fract(o.y*13.))),v);vec2 q=vec2(o.x-.17,o.y-.62);float pk=max(abs(q.x)-.055,abs(q.y)-.05);s.alb*=1.-.3*smoothstep(.006,.0,abs(pk))*fr;for(int j=0;j<3;j++){float px=abs(q.x+.03-float(j)*.028);float pn=smoothstep(.009,.006,px)*step(.04,q.y)*step(q.y,.10)*fr;s.alb=mix(s.alb,j==0?vec3(.9,.1,.1):j==1?vec3(.1,.3,.9):vec3(.1,.6,.3),pn);}}
  else if(k==10){vec2 q=vec2(atan(o.x,o.z)*18.,o.y*42.);q.x+=mod(floor(q.y),2.)*.5;vec2 id=floor(q);float hs=hash21(id);float sq=smoothstep(.5,.4,length(fract(q)-.5));s.alb=mix(uCol,b,smoothstep(.45,.95,o.y))*(.7+.6*hs);s.metal=.5*sq;s.rough=.28;s.N=normalize(s.N+(vec3(hs,hash21(id+4.),hash21(id+9.))-.5)*.55*sq);h=sq;s.emit+=s.alb*pow(max(0.,sin(uTime*2.+hs*40.)),24.)*.8*sq;}
  else if(k==12){vec2 q=vec2(atan(o.x,o.z)*3.9,o.y*11.8);q.x+=mod(floor(q.y),2.)*.5;s.alb=mix(s.alb,b,smoothstep(.27,.23,length(fract(q)-.5)));float e=o.x*.80+(o.y-.68)*.60;float sa=smoothstep(.074,.068,abs(e))*fr;vec3 gc=c3;gc*=.85+.3*smoothstep(.3,.7,sin(o.x*60.+o.y*30.)*.5+.5);gc=mix(gc,vec3(1.,.95,.8),smoothstep(.006,.002,abs(abs(e)-.060)));s.alb=mix(s.alb,gc,sa);s.rough=mix(s.rough,.3,sa);h+=sa*3.;}
  s.alb*=.74;s.N=bump(s.N,h,.0022);
 }`, { vert: SQ });
/* --- hair, hats and small parts. vC.a: 1 hair, .7 felt/cloth, .4 gloss plastic, .1 metal, 0 glowing */
TF.pattern('guest_hair', `
 s.alpha=1.;s.ao=1.;s.alb=vC.rgb;float a=vC.a;
 if(a>.85){float st,s2;if(a>.97){st=vnoise(vec3(vO.x*42.,vO.y*6.,vO.z*42.));s2=vnoise(vec3(vO.x*95.,vO.y*11.,vO.z*95.));}else{st=vnoise(vO*34.);s2=vnoise(vO*70.);s.sss=.1;}
  s.alb*=(.50+.55*st+.35*s2)*.85;s.N=bump(s.N,st+s2*.4,.0035);s.rough=a>.97?.50:.85;float ny=s.N.y;s.emit+=vC.rgb*(a>.97?.16:.05)*smoothstep(.20,.0,abs(ny-.60+st*.16))*(.6+.8*s2);s.rim=.6;s.rimc=vC.rgb*2.+.04;s.ao=.6+.4*smoothstep(-.3,.1,vO.y);}
 else if(a>.55){float w=vnoise(vO*90.);s.alb*=.66+.22*w;s.rough=.85;s.N=bump(s.N,w,.0015);s.rim=.5;s.rimc=vC.rgb*2.;}
 else if(a>.25){s.alb*=.85;s.rough=.25;s.coat=.8;}
 else if(a>.05){s.rough=.24;s.metal=1.;}
 else{s.emit+=vC.rgb*2.4;}`, { vert: SQ });

/* =====================================================================================================
   THE CAST. likes = foods and tricks they go wild for. All sizes are relative; skin tones run over the whole range.
   ===================================================================================================== */
const CAST = [
  { id: 'kid', name: 'Momo', likes: ['egg', 'spin', 'crepe'], line: 'Do it AGAIN!', says: ['AGAIN!', 'Whoa!', 'Is it on fire?!'], bias: .16, s: .84, up: .12, skin: '#e2a877', w: 1.05, h: .96, cheek: .1, eye: [.128, .150], ex: .158, iris: '#7a4420', brow: ['#4a2a18', .014], nose: .036, gap: 1, cloth: 1, c: ['#2f9e8f', '#fff3d6', '#ffffff'], bw: .84 },
  { id: 'granny', name: 'Granny Ume', likes: ['steak', 'gyoza', 'drum'], line: 'In my day the volcano was TALLER.', says: ['Oh my!', 'Lovely, dear.', 'Bigger!'], bias: .05, s: .9, up: .07, skin: '#f0c9a4', w: 1.03, h: .94, cheek: .12, eye: [.098, .112], ex: .15, iris: '#5a4a6a', brow: ['#e6e2e6', .013], nose: .045, lip: .25, cloth: 3, c: ['#7d5a9e', '#4b2f6b', '#f2b8d0'], bw: .95, prop: 'fan', relaxed: .2 },
  { id: 'businessman', name: 'Mr. Sterling', likes: ['steak', 'lobster', 'thunder'], line: 'Impress me by dessert.', says: ['Solid return.', 'Hah! Sold.', 'Outstanding.'], bias: -.06, s: 1.04, skin: '#7a4a2d', w: .98, h: 1.03, jaw: .08, eye: [.098, .112], ex: .148, iris: '#3b2313', brow: ['#140c0a', .021], nose: .054, cloth: 2, c: ['#22304f', '#c8323c', '#f4f2ec'], bw: 1.1 },
  { id: 'influencer', name: 'Kiki', likes: ['flambe', 'flamewrite', 'mochi'], line: 'Wait, wait, I was not filming!', says: ['Going viral!', 'Obsessed.', 'Hold that!'], bias: .08, s: .97, skin: '#d79a6c', w: .99, h: 1, jaw: .12, eye: [.118, .138], ex: .152, iris: '#2f8f6a', brow: ['#7c3b5c', .013], nose: .036, lip: .75, lash: 1, cloth: 11, c: ['#b9a3f2', '#ffd1e6', '#ffffff'], bw: .92, prop: 'phone' },
  { id: 'critic', name: 'Vale the Critic', likes: ['scallop', 'zucchini', 'steam'], line: 'I shall be the judge of that.', says: ['Hmm. Acceptable.', 'Bravo. Perhaps.', 'Texture!'], bias: -.2, s: 1.03, skin: '#f0c8ae', w: .88, h: 1.12, jaw: .2, cheek: -.04, eye: [.092, .100], ex: .135, iris: '#5b7488', brow: ['#4a4450', .017], nose: .060, noseL: 1.35, cloth: 0, c: ['#2d2a33', '#2d2a33', '#fff'], bw: .92, prop: 'note', relaxed: .28 },
  { id: 'punk', name: 'Riot', likes: ['volcano', 'onion', 'cyclone'], line: 'Burn something!', says: ['SICK!', 'LOUDER!', 'More fire!'], bias: .02, s: 1, skin: '#f3d3bd', w: .96, h: 1.02, jaw: .12, eye: [.108, .120], ex: .15, iris: '#a4c639', brow: ['#1c1c1e', .018], nose: .042, lip: .15, lash: .8, cloth: 4, c: ['#1b1a1f', '#ff3d6e', '#e9e6e0'], bw: .95 },
  { id: 'couple_a', name: 'Sol', likes: ['egg', 'noodles', 'double'], line: 'Did you see that, love?', says: ['Look, look!', 'So good!', 'Marry the chef!'], bias: .1, s: 1, skin: '#86512f', w: 1.0, h: 1, cheek: .05, eye: [.114, .132], ex: .152, iris: '#4a2812', brow: ['#160d0a', .016], nose: .048, lip: .45, lash: .7, cloth: 5, c: ['#f2b32c', '#d8324a', '#fff'], bw: .95, mate: 'couple_b' },
  { id: 'couple_b', name: 'Remy', likes: ['shrimp', 'rice', 'toss'], line: 'We are trying that at home.', says: ['Amazing!', 'Best date ever.', 'Get a video!'], bias: .06, s: 1.01, skin: '#c98f63', w: 1, h: 1.02, jaw: .05, eye: [.110, .126], ex: .15, iris: '#3f6d9c', brow: ['#2a1a14', .017], nose: .046, stub: .35, cloth: 5, c: ['#d8324a', '#f2b32c', '#fff'], bw: 1.04, mate: 'couple_a' },
  { id: 'birthday', name: 'Birthday Bea', likes: ['crepe', 'flambe', 'shaker'], line: 'It is my DAY!', says: ['Best birthday!', 'Woo-hoo!', 'For ME?'], bias: .2, s: .95, skin: '#f7d2b6', w: 1.02, h: .98, cheek: .07, eye: [.120, .140], ex: .154, iris: '#3b8f9c', brow: ['#a3471f', .014], nose: .038, freck: 1, lip: .35, lash: .5, cloth: 12, c: ['#39b7b0', '#e8fff9', '#ff5a8c'], bw: .92, prop: 'horn' },
  { id: 'sumo', name: 'Big Taro', likes: ['rice', 'gyoza', 'eggroll'], line: 'Keep it coming.', says: ['Seconds!', 'HAH!', 'Ohh, big flame!'], bias: .06, s: 1.08, skin: '#dca377', w: 1.17, h: .96, cheek: .13, eye: [.092, .100], ex: .152, iris: '#2e1a12', brow: ['#17100e', .022], nose: .056, cloth: 6, c: ['#1f3f7a', '#dfe9f5', '#f3efe6'], bw: 1.34 },
  { id: 'tourist', name: 'Skip', likes: ['lobster', 'hattrick', 'behind'], line: 'Nobody back home will believe this!', says: ['Get a load of that!', 'Holy moly!', 'Click!'], bias: .12, s: 1.02, skin: '#eeb394', w: 1.02, h: 1.02, eye: [.102, .116], ex: .148, iris: '#3d7fc4', brow: ['#c79a4e', .018], nose: .054, burn: 1, stub: .12, cloth: 7, c: ['#1f86a8', '#0f5a4a', '#ff7a4d'], bw: 1.1, prop: 'camera' },
  { id: 'chefrival', name: 'Chef Kuro', likes: ['thunder', 'sky', 'scallop'], line: 'My turn is next.', says: ['Tch. Not bad.', 'I do that daily.', '...Wow.'], bias: -.22, s: 1.05, skin: '#b87b4e', w: .97, h: 1.03, jaw: .06, eye: [.100, .104], ex: .146, iris: '#a8321f', brow: ['#120d0d', .024], nose: .048, stub: .55, cloth: 8, c: ['#26232a', '#e0b04a', '#c8323c'], bw: 1.12, relaxed: .22, cross: 1, angry: .35 },
  { id: 'uncle', name: 'Uncle Bao', likes: ['noodles', 'onion', 'drum'], line: 'I taught them that one!', says: ['Ha ha HA!', 'That is my cook!', 'Encore!'], bias: .16, s: 1.03, skin: '#cf9468', w: 1.08, h: .98, cheek: .1, eye: [.098, .110], ex: .15, iris: '#4a2a16', brow: ['#3a3536', .022], nose: .068, cloth: 0, c: ['#a8452c', '#a8452c', '#fff'], bw: 1.2 },
  { id: 'idol', name: 'Nova', likes: ['flamewrite', 'spin', 'mochi'], line: 'You have stage presence!', says: ['Kira-kira!', 'Encore!', 'What a stage!'], bias: .12, s: .95, skin: '#fadcc6', w: 1, h: .98, cheek: .05, jaw: .1, eye: [.130, .154], ex: .158, iris: '#7a4fe0', brow: ['#2b9fb0', .012], nose: .030, lip: .5, lash: 1, cloth: 10, c: ['#ff5fa8', '#7fd8ff', '#fff'], bw: .86, prop: 'stick' },
  { id: 'salaryman', name: 'Tired Ken', likes: ['noodles', 'rice', 'steam'], line: 'I needed this tonight.', says: ['Worth the overtime.', 'Yes. YES!', 'I feel alive!'], bias: -.08, s: 1, skin: '#e7bd93', w: .97, h: 1.03, jaw: .05, eye: [.100, .110], ex: .15, iris: '#3a2618', brow: ['#1a1514', .015], nose: .046, stub: .3, cloth: 13, c: ['#eef1f4', '#2f4f7a', '#eef1f4'], bw: .98, relaxed: .36, sad: .35, bags: 1 },
  { id: 'scientist', name: 'Dr. Volt', likes: ['volcano', 'cyclone', 'steam'], line: 'Combustion! Fascinating!', says: ['Fascinating!', 'Hypothesis: YUM.', 'Again, for science!'], bias: .06, s: .98, skin: '#9a6140', w: 1, h: 1.02, jaw: .08, eye: [.116, .134], ex: .152, iris: '#c98a1c', brow: ['#d9d3e8', .016], nose: .044, lip: .3, lash: .4, cloth: 9, c: ['#f1f3f6', '#2f9e8f', '#fff'], bw: .95, prop: 'note' }
];
const BY = {}; CAST.forEach(c => { BY[c.id] = c; });

/* =====================================================================================================
   GEOMETRY
   ===================================================================================================== */
/* point on the skull along unit direction d (head space, +z = face) */
const surf = (c, d, k = 1) => { const [x, y, z] = d, R = .4 * k, e = (y + .38) / .34, w = (c.w || 1) * (1 + (c.cheek || 0) * Math.exp(-e * e)) * (1 - (c.jaw || 0) * S01(-.2, -1, y)); return [x * R * w, y * R * (c.h || 1), z * R * (z > 0 ? .96 : 1.02)]; };
const nor = (c, d) => { const u = V.norm(Math.abs(d[1]) > .9 ? V.cross(d, [1, 0, 0]) : V.cross([0, 1, 0], d)), v = V.cross(d, u), e = .02, P = q => surf(c, V.norm(q)), a = V.sub(P(V.add(d, V.mul(u, e))), P(V.sub(d, V.mul(u, e)))), b = V.sub(P(V.add(d, V.mul(v, e))), P(V.sub(d, V.mul(v, e)))); return V.norm(V.cross(a, b)); };
/* direction whose surface point has the given face coordinates */
const dirAt = (c, x, y) => { let d = V.norm([x, y, .4]); for (let i = 0; i < 14; i++) { const p = surf(c, d); d = V.norm([d[0] + (x - p[0]) * 2.2, d[1] + (y - p[1]) * 2.2, d[2]]); } return d; };
const onFace = (c, x, y, off = 0) => { const d = dirAt(c, x, y), n = nor(c, d); return { p: V.add(surf(c, d), V.mul(n, off)), n, d }; };
const paint = (g, hex, a = 1) => g.color(hex).ao(a);
const mixH = (a, b, t) => TF.mixHex(a, b, t);
const darker = (h, k) => TF.hex(h).map(v => v * k);

const headGeo = c => {
  const g = new G.Geo(), N = 32, m = dirAt(c, 0, MY), rings = [0, .5, .82, .95, 1, 1.06, 1.13, 1.22, 1.38, 1.65, 2];
  const lip = th => { const s = Math.sin(th), cc = Math.cos(th); return [.1 * Math.sign(cc) * Math.abs(cc) ** .9, (s >= 0 ? .004 * s ** .7 : -.004 * (-s) ** .72)]; };
  const face = (x, y, th, t) => { const o = onFace(c, x, y + MY); return g.v(o.p, o.n, th, t); };
  for (const t of rings) for (let i = 0; i <= N; i++) { const th = i / N * TAU, l = lip(th), u = Math.max(0, t - 1); if (t < 1) face(l[0] * t, l[1] * t, th, t); else face(L(l[0], .2 * Math.cos(th), u), L(l[1], .15 * Math.sin(th), u), th, t); }
  /* from the cheek ring on, sweep along great circles to the back of the head */
  const sw = [.07, .15, .24, .34, .44, .55, .66, .77, .88, .96, 1];
  const last = []; for (let i = 0; i <= N; i++) { const th = i / N * TAU, d = dirAt(c, .2 * Math.cos(th), .15 * Math.sin(th) + MY), a = V.norm(V.sub(d, V.mul(m, V.dot(d, m)))); last.push([a, Math.acos(C(V.dot(d, m), -1, 1))]); }
  for (const s of sw) for (let i = 0; i <= N; i++) { const [a, al] = last[i], q = al + (Math.PI - al) * s, d = V.norm(V.add(V.mul(m, Math.cos(q)), V.mul(a, Math.sin(q)))); g.v(surf(c, d), nor(c, d), i / N * TAU, 3); }
  const W = N + 1, R = rings.length + sw.length; for (let r = 0; r < R - 1; r++) for (let i = 0; i < N; i++) { const a = r * W + i; g.tri(a, a + W, a + W + 1); g.tri(a, a + W + 1, a + 1); }
  paint(g, '#ffffff');
  const add = (q, col) => { for (let k = 0; k < q.u.length; k += 2) { q.u[k] = 0; q.u[k + 1] = 3; } g.add(paint(q, col)); };
  /* nose */
  const nz = c.nose, no = onFace(c, 0, -.062); add(G.sphere(1, 12, 7).scale(nz, nz * .86 * (c.noseL || 1), nz * .95).move(no.p[0], no.p[1], no.p[2] + nz * .28), c.burn ? [1, .76, .70] : [1, .86, .82]);
  /* ears */
  for (const s of [-1, 1]) { const e = surf(c, V.norm([s, -.08, -.05])); add(G.sphere(1, 8, 6).scale(.034, .072, .052).rotY(s * -.4).move(e[0] + s * .012, e[1], e[2]), [1, .84, .80]); }
  if (c.id === 'critic') { const o = onFace(c, 0, -.335, 0); add(G.lathe([[0, -.13], [.012, -.10], [.03, -.04], [.045, .0], [.03, .035], [0, .045]], 10).scale(1, 1, .8).rotX(-.25).move(o.p[0], o.p[1] + .01, o.p[2] + .01), darker('#4a4450', .42)); }
  if (c.bags) for (const s of [-1, 1]) { const o = onFace(c, s * .15, -.095, -.008); add(G.sphere(1, 12, 6).scale(.075, .018, .016).move(...o.p), [.88, .82, .84]); }
  if (c.id === 'chefrival') { const o = onFace(c, .235, -.06, 0), q = onFace(c, .20, -.16, 0); add(G.tube([o.p, V.lerp(o.p, q.p, .5).map((v, i) => i === 2 ? v + .012 : v), q.p], .007, 5), [1.0, .62, .55]); }
  return g; };

const eyeGeo = c => {
  const g = new G.Geo(), [a, b] = c.eye, lidc = c.bags ? mixH(c.skin, '#7a4a60', .12) : c.skin;
  for (const s of [-1, 1]) { const o = onFace(c, s * c.ex, .03), yaw = Math.atan2(o.n[0], o.n[2]) * .78, pit = -Math.asin(o.n[1]) * .6, e = new G.Geo(), N = 24, R = [0, .4, .66, .84, .95, 1.04];
    for (const r of R) for (let i = 0; i <= N; i++) { const t = i / N * TAU, x = Math.cos(t) * r, y = Math.sin(t) * r, z = Math.sqrt(Math.max(0, 1 - r * r * .92)); e.v([x * a, y * b, z * .066], V.norm([x / a, y / b, z / .066]), x + (s > 0 ? 10 : 0), y); }
    const W = N + 1; for (let r = 0; r < R.length - 1; r++) for (let i = 0; i < N; i++) { const k = r * W + i; e.tri(k, k + W, k + W + 1); e.tri(k, k + W + 1, k + 1); }
    e.color(lidc).ao(c.lash || .08); e.rotX(pit).rotY(yaw).move(...V.add(o.p, V.mul(o.n, -.027))); g.add(e);
    /* brow: a tapered bar that follows the forehead */
    const pts = [], n = 9, th = c.brow[1], y0 = .03 + b + .045, ar = c.id === 'punk' || c.id === 'critic' ? .05 : .028; for (let i = 0; i < n; i++) { const k = i / (n - 1), q = onFace(c, s * L(c.ex - .085, c.ex + .10, k), y0 + ar * Math.sin(k * 2.4) - .012 * k, .010); pts.push(q.p); }
    const br = G.tube(pts, t => { const q = th * (.55 + .6 * Math.sin(Math.PI * Math.min(1, t * .8 + .22))) * (1 - .55 * t * t); return [q * .7, q]; }, 6); for (let k = 0; k < br.u.length; k += 2) { br.u[k] = (s > 0 ? 30 : 20) + C(br.u[k + 1]); br.u[k + 1] = 0; } g.add(paint(br, c.brow[0])); }
  return g; };

/* --- hair helpers --- */
/* shell hugging the skull. line(d) > 0 means hair there; the edge tucks under the skin so it reads as a real hairline */
const shell = (c, line, th, col, o = {}) => { const g = new G.Geo(), W = o.ws || 28, H = o.hs || 16, keep = []; for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { const t = i / W * TAU, q = j / H * Math.PI, d = [Math.sin(q) * Math.sin(t), Math.cos(q), Math.sin(q) * Math.cos(t)], m = line(d); let k = L(.90, 1 + (typeof th === 'function' ? th(d) : th), S01(-.09, o.soft || .10, m)); if (o.wave && m > 0) k += o.wave * Math.sin(t * (o.wn || 14) + (o.tw || 0) * q) * S01(0, .2, m) * Math.sin(q); const p = surf(c, d, k); g.v(p, V.norm(p), i / W, j / H); keep.push(m > -.22); } for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = j * (W + 1) + i; if (keep[a] || keep[a + 1] || keep[a + W + 1] || keep[a + W + 2]) { if (j) g.tri(a, a + W + 1, a + 1); if (j < H - 1) g.tri(a + 1, a + W + 1, a + W + 2); } } return paint(g.smooth(), col); };
/* usual hairline: front edge height, nape height, side burns */
const line = (front, nape = -.55, side = -.05) => d => { const f = S01(-.05, .75, d[2]), s = L(nape, side, S01(-.55, .05, d[2])); return d[1] - L(s, front, f); };
/* a lock lying over the skull through direction points */
const cat = (a, b, c, d, t) => a.map((_, i) => .5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t));
const curve = (P, n) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n * (P.length - 1), k = Math.min(P.length - 2, Math.floor(t)); o.push(cat(P[Math.max(0, k - 1)], P[k], P[k + 1], P[Math.min(P.length - 1, k + 2)], t - k)); } return o; };
const lock = (c, dirs, r, lift, col, o = {}) => paint(G.tube(curve(dirs.map(d => surf(c, V.norm(d), 1 + lift)), o.n || 7), t => r * (o.taper ? o.taper(t) : Math.sin(Math.PI * L(.22, 1, t)) ** .8 + .06), o.ts || 6), col);
const strand = (pts, r, col, o = {}) => paint(G.tube(curve(pts, o.n || 9), t => r * (o.taper ? o.taper(t) : 1 - .8 * t * t), o.ts || 7), col);
const ball = (p, r, col, a = 1, ws = 12, hs = 8) => paint(G.sphere(1, ws, hs).scale(...(Array.isArray(r) ? r : [r, r, r])).move(...p), col, a);
const spec = (c, x, r, col, a, sq) => { const q = [], o = onFace(c, x, .03, .075), n = 20, p = sq || 1; for (let i = 0; i <= n; i++) { const t = i / n * TAU, cx = Math.cos(t), sy = Math.sin(t), X = Math.sign(cx) * Math.abs(cx) ** p * r[0], Y = Math.sign(sy) * Math.abs(sy) ** p * r[1]; q.push([o.p[0] + X * .95, o.p[1] + Y, o.p[2] - Math.sign(x) * X * .32]); } return { rim: paint(G.tube(q, r[2] || .010, 5, { closed: true }), col, a), c: o.p }; };
/* frames + temple arms + bridge */
const glasses = (c, r, col, a, sq) => { const A = spec(c, -c.ex, r, col, a, sq), B = spec(c, c.ex, r, col, a, sq), g = A.rim.add(B.rim), z = B.c[2], X0 = B.c[0], y = B.c[1], w = r[0] * .95; g.add(paint(G.tube([[-X0 + w, y + .02, z + w * .32], [0, y + .035, z + w * .32 + .012], [X0 - w, y + .02, z + w * .32]], .009, 5), col, a)); for (const s of [-1, 1]) { const e = surf(c, V.norm([s, .03, 0])); g.add(paint(G.tube([[s * (X0 + w), y + .02, z - w * .32], [e[0] + s * .014, y + .03, .13], [e[0] + s * .016, y, -.03]], .008, 5), col, a)); }
  const lens = new G.Geo(); for (const s of [-1, 1]) lensDisc(lens, s, [s * X0, y, z], r, sq || 1); return { g, lens }; };
const lensDisc = (lens, s, c, r, p) => { const N = 20, b = lens.v(c, [0, 0, 1], 0, 0); for (let i = 0; i <= N; i++) { const t = i / N * TAU, cx = Math.cos(t), sy = Math.sin(t), X = Math.sign(cx) * Math.abs(cx) ** p * r[0] * .95, Y = Math.sign(sy) * Math.abs(sy) ** p * r[1]; lens.v([c[0] + X, c[1] + Y, c[2] - s * X * .337], V.norm([X * 4, Y * 4, 1]), 0, 0); if (i) lens.tri(b, b + i, b + i + 1); } };
const star = (R, r, h) => { const p = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, q = i % 2 ? r : R; p.push([Math.cos(a) * q, Math.sin(a) * q]); } return G.extrude(p, h).rotX(Math.PI / 2); };

/* each returns {hair: Geo, hat: Geo|null, lens: Geo|null}. Head space */
const STYLE = {
  kid(c) { const k = '#5b331b', g = shell(c, line(.46, -.5, -.02), .07, k, { wave: .02, wn: 17, tw: 2 }); [[-.5, .05], [-.2, .0], [.12, .06], [.42, .0]].forEach(([x, y]) => g.add(lock(c, [[x * .9, .56, .80], [x, .46, .88], [x * 1.12 + .05, .30 + y, .95]], .046, .035, k))); [-1, 1].forEach(s => { g.add(lock(c, [[s * .9, .3, .2], [s, .0, .16], [s * 1.02, -.16, .22]], .032, .05, k)); g.add(strand([[s * .30, .12, -.2], [s * .43, .05, -.24], [s * .50, .10, -.26]], .035, k, { n: 5 })); });
    /* beanie with a propeller */
    const h = shell(c, d => d[1] - .50, d => .15 + .02 * Math.sin(Math.atan2(d[0], d[2]) * 6), '#e8453c', { hs: 14, ws: 30 }); h.color((p) => { const a = Math.floor((Math.atan2(p[0], p[2]) / TAU + .5) * 6 + .5) % 6; return ['#e8453c', '#ffd23f', '#3a86e0'][a % 3]; }).ao(.7);
    h.add(paint(G.torus(1, .06, 26, 5).scale(.385 * c.w, .38, .385).move(0, .225, .005), '#2f63b8', .7)); h.add(paint(G.cyl(.012, .012, .07, 8).move(0, .475, 0), '#dddddd', .1)); return { hair: g, hat: h, spin: paint(G.merge([-1, 1].map(s => G.sphere(1, 12, 6).scale(.105, .010, .034).rotX(s * .5).move(s * .10, .515, 0))).add(G.sphere(.02, 8, 6).move(0, .515, 0)), '#ffd23f', .4) }; },
  granny(c) { const k = '#d9d5dc', g = shell(c, line(.40, -.5, -.05), .06, k, { wave: .012, wn: 22, tw: 1 }); [-1, 1].forEach(s => { g.add(lock(c, [[s * .06, .72, .72], [s * .5, .52, .8], [s * .9, .18, .42], [s, -.05, .05]], .06, .045, k, { taper: t => (.55 + .6 * Math.sin(Math.PI * t)) * S01(-.05, .2, t) })); });
    g.add(ball([0, .44, -.12], [.19, .16, .18], k, 1, 14, 9)); g.add(paint(G.torus(.125, .03, 16, 5).move(0, .355, -.10), '#c9c3cf')); g.add(paint(G.cyl(.010, .010, .52, 8).rotZ(-1.25).move(.02, .47, -.06), '#c0392b', .4)); g.add(ball([.27, .555, -.06], .035, '#ffd23f', .1, 10, 7)); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.add(ball([-.2 + Math.cos(a) * .035, .42 + Math.sin(a) * .035, .05], [.026, .026, .012], '#ff8fb0', .4, 6, 4)); } g.add(ball([-.2, .42, .06], .016, '#ffd23f', .4, 8, 5));
    const s = glasses(c, [.118, .118, .009], '#c99a3a', .1); g.add(s.g); return { hair: g, lens: s.lens }; },
  businessman(c) { const k = '#17110f', g = shell(c, d => { const w = Math.abs(d[0]); return line(.50, -.45, .02)(d) - .06 * S01(.25, .5, w) * S01(.3, .8, d[2]); }, d => .035 + .045 * S01(.4, 1, d[1]), k, { wave: .006, wn: 30, tw: 5 }); [[.35, .6], [.05, .66], [-.25, .6]].forEach(([x, y]) => g.add(lock(c, [[x, y, .75], [x * .9 - .1, .88, .45], [x * .6 - .12, 1, -.15]], .06, .05, k, { taper: t => .5 + .55 * Math.sin(Math.PI * t) }))); [-1, 1].forEach(s => g.add(lock(c, [[s * .95, .1, .16], [s, -.14, .2]], .026, .015, k, { n: 4 }))); return { hair: g }; },
  influencer(c) { const k = '#f07fb2', d2 = '#d65a96', g = shell(c, line(.52, -.75, -.1), .08, k, { wave: .010, wn: 20, ws: 24, hs: 14 }); [-1, 1].forEach(s => { g.add(lock(c, [[s * .05, .80, .68], [s * .42, .62, .82], [s * .80, .22, .66], [s * .96, -.22, .42]], .055, .06, k, { n: 7, taper: t => (.8 + .3 * Math.sin(Math.PI * t) - .5 * t * t) * S01(-.05, .22, t) }));
      for (let i = 0; i < 3; i++) g.add(strand([[s * (.36 - i * .05), -.05, .06 - i * .13], [s * (.44 - i * .04), -.26, .10 - i * .13], [s * (.39 - i * .02), -.46, .12 - i * .12], [s * (.45 - i * .03), -.66, .10 - i * .10]], .075, i % 2 ? d2 : k, { n: 6, ts: 6, taper: t => 1.05 - .85 * t * t }));
      g.add(ball([s * .27, .38, -.06], [.135, .125, .125], k, 1, 12, 8)); g.add(paint(G.torus(.085, .022, 16, 6).rotZ(s * -.6).move(s * .205, .305, -.05), '#7fe0d0', .4)); });
    g.add(strand([[-.30, -.1, -.2], [-.2, -.4, -.3], [.0, -.5, -.32], [.2, -.4, -.3], [.30, -.1, -.2]], .13, d2, { n: 8, taper: () => 1 })); [-1, 1].forEach(s => g.add(paint(G.torus(.045, .008, 16, 5).rotX(Math.PI / 2).rotY(s * .5).move(s * .415, -.13, .03), '#ffd66b', .1))); return { hair: g }; },
  critic(c) { const k = '#6d6672', g = shell(c, line(.52, -.4, .02), .035, k, {}); [-1, 1].forEach(s => g.add(lock(c, [[s * .95, .22, .1], [s, -.02, .14], [s * 1, -.2, .2]], .036, .02, k, { n: 5 })));
    /* waxed moustache */
    [-1, 1].forEach(s => { const o = onFace(c, s * .012, -.115, .02).p, a = onFace(c, s * .09, -.118, .03).p, b = onFace(c, s * .17, -.09, .05).p; g.add(strand([o, a, b, [b[0] + s * .035, b[1] + .055, b[2] + .01], [b[0] + s * .005, b[1] + .085, b[2] + .01]], .022, '#4a4450', { n: 9, taper: t => .75 + .5 * Math.sin(Math.PI * Math.min(1, t * 1.4)) - .95 * t * t })); });
    const s = spec(c, c.ex, [.108, .112, .009], '#d9b04c', .1); g.add(s.rim); g.add(paint(G.tube([[s.c[0] + .09, s.c[1] - .05, s.c[2] - .03], [.30, -.16, .24], [.27, -.36, .20]], .005, 4), '#d9b04c', .1));
    const lens = new G.Geo(); lensDisc(lens, 1, s.c, [.108, .112], 1);
    /* beret */
    const h = paint(G.lathe([[0, -.03], [.30, -.03], [.335, -.01], [.345, .02], [.43, .07], [.46, .115], [.40, .165], [.24, .20], [.05, .215], [0, .215]], 28), '#8c2636', .7).rotZ(.20).move(.05, .30, -.02); h.add(paint(G.cyl(.012, .016, .05, 8).move(.0, .535, -.02), '#8c2636', .7)); return { hair: g, hat: h, lens }; },
  punk(c) { const k = '#2a2228', g = shell(c, line(.5, -.45, .05), .016, k, {}); const n = 8; for (let i = 0; i < n; i++) { const a = L(1.02, -1.35, i / (n - 1)), d = [0, Math.cos(a), Math.sin(a)], b = surf(c, d, .96), l = .27 + .11 * Math.sin(Math.PI * (i + 1) / n), e = V.add(surf(c, d, 1), V.mul(V.norm([0, d[1] + .25, d[2] * .9]), l)); const sp = G.tube(curve([b, V.lerp(b, e, .5), V.add(e, [0, 0, -.03])], 6), t => [.085 * (1 - t) ** .8 + .003, .05 * (1 - t) ** .8 + .003], 8); sp.color(p => mixH('#19c37d', '#d8ff4a', S01(.40, .72, Math.hypot(...p)))).ao(1); g.add(sp); }
    for (let i = 0; i < 3; i++) g.add(paint(G.torus(.022, .006, 10, 5).rotX(Math.PI / 2).move(.405, -.09 + i * .042, .02), '#e8e8ee', .1)); { const o = onFace(c, -.232, .165, .016).p; g.add(ball(o, .013, '#f0f0f4', .1, 8, 6)); const q = onFace(c, -.206, .185, .016).p; g.add(ball(q, .013, '#f0f0f4', .1, 8, 6)); } { const o = onFace(c, .03, -.085, .036).p; g.add(paint(G.torus(.02, .0055, 12, 5).rotX(Math.PI / 2).move(o[0], o[1] - .008, o[2]), '#f0f0f4', .1)); } return { hair: g }; },
  couple_a(c) { const k = '#2b1710', g = new G.Geo(), rg = TF.rng(7); const pts = []; for (let i = 0; i < 70; i++) { const y = 1 - (i + .5) / 35, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + rg() * .3; pts.push([q * Math.sin(a), y, q * Math.cos(a)]); }
    const puff = d => { let m = 0; for (const p of pts) { const q = V.dot(p, d); if (q > m) m = q; } return .24 + .17 * Math.sqrt(C((m - .945) / .055)); }; g.add(shell(c, line(.46, -.50, -.10), d => puff(V.norm(d)), k, { ws: 48, hs: 30, soft: .30 })); g.color((p, n) => { const d = puff(V.norm([p[0] / .4, p[1] / .4, p[2] / .4])); return mixH('#1a0c08', '#6e3f28', C((d - .27) * 8)); }).ao(.92);
    [-1, 1].forEach(s => { const e = [s * .428, -.155, .05]; g.add(ball([e[0] - .013, e[1], e[2]], [.02, .018, .012], '#ff4d6d', .4, 6, 4)); g.add(ball([e[0] + .013, e[1], e[2]], [.02, .018, .012], '#ff4d6d', .4, 6, 4)); g.add(ball([e[0], e[1] - .02, e[2]], [.018, .024, .011], '#ff4d6d', .4, 8, 5)); }); return { hair: g }; },
  couple_b(c) { const k = '#3a2218', g = shell(c, line(.44, -.5, -.05), .075, k, { wave: .014, wn: 15, tw: 3 }); [[-.62, .38], [-.36, .30], [-.08, .36], [.22, .34], [.5, .44]].forEach(([x, y], i) => g.add(lock(c, [[.35, .93, .35], [L(.35, x, .5) + .05, .74, .78], [x, y, .9]], .060, .06, i % 2 ? '#4a2d20' : k, { n: 7 }))); g.add(lock(c, [[.4, .9, .3], [.7, .62, .55], [.92, .25, .35], [.97, .0, .2]], .06, .055, k)); g.add(lock(c, [[-.3, .95, .1], [-.75, .6, .4], [-.95, .15, .25]], .055, .055, k)); g.add(strand([[.1, .38, -.1], [.14, .50, -.12], [.22, .53, -.06]], .03, k, { n: 5 })); return { hair: g }; },
  birthday(c) { const k = '#c9541f', g = shell(c, line(.48, -.5, -.05), .08, k, { wave: .02, wn: 13, tw: 4, ws: 24, hs: 14 }); const rg = TF.rng(3); [-1, 1].forEach(s => { for (let i = 0; i < 5; i++) { const y = .02 - i * .085, x = s * (.40 + .02 * i); g.add(paint(G.torus(.058, .042, 9, 6).rotZ(.30).move(x, y, .0 + rg() * .03), i % 2 ? '#e0692c' : k)); } }); [[-.5, .42], [-.2, .37], [.15, .39], [.45, .44]].forEach(([x, y], i) => g.add(lock(c, [[x * .5, .85, .55], [x, .62, .8], [x * 1.1, y, .9]], .058, .05, i % 2 ? '#e0692c' : k)));
    const h = paint(G.cyl(.012, .205, .42, 26), '#fff', .4); h.color(p => ['#ff5a8c', '#ffe066', '#4ad0c8'][((Math.floor((p[1] * 9 + Math.atan2(p[0], p[2]) / TAU * 3 + 30)) % 3) + 3) % 3]).ao(.4); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; h.add(ball([Math.cos(a) * .2, -.21, Math.sin(a) * .2], .034, '#ffffff', .7, 6, 4)); } h.add(ball([0, .23, 0], .055, '#ffe066', .7, 10, 7)); h.rotZ(-.16).rotX(.06).move(.06, .56, .02); return { hair: g, hat: h }; },
  sumo(c) { const k = '#14100f', g = shell(c, line(.52, -.5, .0), .045, k, { wave: .005, wn: 34 }); g.add(strand([[0, .36, -.26], [0, .46, -.16], [0, .485, .0], [0, .465, .10]], .07, k, { n: 8, taper: t => .75 + .55 * t })); g.add(ball([0, .463, .115], [.085, .045, .06], k, 1, 12, 7)); g.add(paint(G.torus(.062, .016, 14, 6).rotX(Math.PI / 2).move(0, .475, -.07), '#e8e2d6', .7)); return { hair: g }; },
  tourist(c) { const k = '#d9aa55', g = shell(c, line(.45, -.42, -.05), .055, k, { wave: .016, wn: 15 }); [-1, 1].forEach(s => { const o = onFace(c, s * .008, -.112, .028).p, a = onFace(c, s * .075, -.128, .036).p, b = onFace(c, s * .145, -.175, .022).p; g.add(strand([o, a, b], .032, k, { n: 6, taper: t => .8 + .6 * Math.sin(Math.PI * t) - .55 * t })); g.add(lock(c, [[s * .95, .15, .2], [s, -.1, .22]], .035, .04, k, { n: 4 })); });
    /* bucket hat with pins */
    const h = paint(G.lathe([[0, .20], [.22, .20], [.285, .185], [.315, .15], [.40, -.045], [.42, -.06], [.60, -.165], [.605, -.18], [.585, -.18], [.405, -.075]].reverse(), 32), '#f2e3bd', .7).move(0, .315, -.02).rotX(-.10); h.add(paint(G.lathe([[.408, -.05], [.418, -.045], [.385, .03], [.375, .03]], 32).move(0, .315, -.02).rotX(-.10), '#e2603a', .7)); h.add(ball([.16, .30, .365], [.036, .036, .014], '#ff4d4d', .4, 10, 6)); h.add(ball([-.13, .315, .375], [.032, .032, .014], '#3bceac', .4, 10, 6)); return { hair: g, hat: h }; },
  chefrival(c) { const k = '#100c0e', g = shell(c, line(.45, -.5, -.05), .055, k, { wave: .01, wn: 18 }); [-1, 1].forEach(s => g.add(lock(c, [[s * .9, .3, .3], [s * .97, -.02, .24], [s * .96, -.26, .30]], .034, .03, k, { n: 5 }))); g.add(strand([[0, -.05, -.38], [.03, -.22, -.46], [-.02, -.42, -.44]], .075, k, { n: 7 }));
    /* head wrap with a knot at the side */
    const h = shell(c, d => d[1] - .40 - .14 * d[2], .10, '#b3202c', { hs: 14, wave: .008, wn: 9, tw: 3 }); h.add(ball([.41, .13, -.12], .055, '#b3202c', .7, 10, 7)); [[.10, -.10], [.13, .04]].forEach(([a, b]) => h.add(paint(G.tube([[.42, .13, -.13], [.42 + a, .10 + b, -.18], [.43 + a * 1.5, -.02 + b * 2, -.18]], t => [.035 + .02 * t, .010], 6), '#d83a40', .7))); return { hair: g, hat: h }; },
  uncle(c) { const k = '#4a4344', g = shell(c, d => .30 - d[1] - 1.2 * Math.max(0, d[2] - .12) - (d[1] < -.4 ? (-.4 - d[1]) * 4 : 0), .10, k, { wave: .012, wn: 19, soft: .22, ws: 40 }); [-1, 1].forEach(s => { const o = onFace(c, 0, -.105, .03).p, a = onFace(c, s * .09, -.125, .052).p, b = onFace(c, s * .19, -.185, .03).p; g.add(strand([o, a, b, [b[0] + s * .035, b[1] - .035, b[2] - .02]], .056, k, { n: 8, ts: 8, taper: t => .72 + .55 * Math.sin(Math.PI * t) - .5 * t * t })); }); g.add(strand([[-.10, .37, .05], [.03, .42, .06], [.16, .38, .02]], .014, k, { n: 6 })); g.add(strand([[-.08, .375, .0], [.05, .42, .0], [.18, .37, -.04]], .012, k, { n: 6 })); return { hair: g }; },
  idol(c) { const k = '#35c4d6', d2 = '#1f9fc0', g = shell(c, line(.40, -.6, -.1), .085, k, { wave: .008, wn: 24, ws: 24, hs: 14 }); [[-.56, .34], [-.30, .24], [-.02, .22], [.26, .24], [.54, .34]].forEach(([x, y], i) => g.add(lock(c, [[x * .35, .9, .45], [x * .85, .62, .82], [x * 1.05, y, .95]], .068, .055, i % 2 ? d2 : k, { taper: t => .75 + .45 * Math.sin(Math.PI * t) - .75 * t ** 3 }))); [-1, 1].forEach(s => { g.add(lock(c, [[s * .7, .5, .6], [s * .92, .05, .48], [s * .9, -.35, .5]], .045, .06, k));
      for (let i = 0; i < 2; i++) g.add(strand([[s * .36, .22, -.08], [s * .56, .24 - i * .05, -.10 - i * .05], [s * (.68 - i * .05), -.02, -.06 - i * .1], [s * (.62 - i * .06), -.32, -.02 - i * .1], [s * (.72 - i * .06), -.62, .04 - i * .1]], .10, i ? d2 : k, { n: 8, ts: 6, taper: t => .65 + .6 * Math.sin(Math.PI * Math.min(1, t * 1.15)) - .45 * t ** 3 })); g.add(ball([s * .385, .225, -.08], [.05, .07, .07], '#ff5fa8', .4, 10, 7)); });
    const o = onFace(c, .27, .20, .06); g.add(paint(star(.082, .04, .02).rotY(.6).rotX(-.3).move(...V.add(o.p, [.02, .02, .02])), '#ffe066', .1)); const q = onFace(c, .20, .27, .06); g.add(paint(star(.045, .022, .015).rotY(.5).rotX(-.4).move(...V.add(q.p, [-.02, .01, .035])), '#ff9fd0', .4)); return { hair: g }; },
  salaryman(c) { const k = '#1d1817', g = shell(c, line(.47, -.45, -.02), .055, k, { wave: .014, wn: 16, tw: 2 }); [[-.5, .42], [-.2, .30], [.16, .44], [.44, .5]].forEach(([x, y]) => g.add(lock(c, [[x * .3 + .2, .92, .4], [x * .8 + .08, .7, .8], [x, y, .93]], .046, .05, k))); g.add(strand([[-.05, .38, -.1], [-.08, .49, -.13], [-.16, .52, -.10]], .022, k, { n: 5 })); const s = glasses(c, [.116, .092, .011], '#1c1c22', .4, .55); g.add(s.g);
    /* necktie worn as a party headband */
    const h = new G.Geo(), pts = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * TAU, d = V.norm([Math.sin(a), .50 + .05 * Math.cos(a), Math.cos(a)]); pts.push(surf(c, d, 1.095)); } h.add(paint(G.tube(pts, () => [.012, .036], 6, { closed: true }), '#2f5ea8', .7)); h.add(ball([.385, .19, .06], [.035, .05, .05], '#2f5ea8', .7, 10, 7)); h.add(paint(G.tube(curve([[.40, .18, .07], [.47, .06, .10], [.46, -.12, .12], [.49, -.29, .13]], 8), t => [.018, .03 + .03 * t * (t > .92 ? 0 : 1)], 6), '#2f5ea8', .7)); h.color(p => p[1] < -.24 ? '#ffd23f' : '#2f5ea8').ao(.7); return { hair: g, hat: h, lens: s.lens }; },
  scientist(c) { const k = '#e6e0f4', d2 = '#b8a5ea', g = shell(c, line(.48, -.45, -.05), .08, k, { wave: .018, wn: 17, ws: 24, hs: 14 }); const rg = TF.rng(11); [-1, 1].forEach(s => { for (let i = 0; i < 7; i++) { const a = L(-.35, 1.0, i / 6), z = -.15 + .3 * rg() - .1, d = V.norm([s * Math.cos(a), Math.sin(a), z]), b = surf(c, d, .98), l = .20 + rg() * .11, e = V.add(b, V.mul(V.norm([s * (Math.cos(a) + .4), Math.sin(a) + .25, z]), l)); g.add(strand([b, V.lerp(b, e, .55).map((v, j) => v + (j === 1 ? .03 : 0)), e], .10, i % 2 ? d2 : k, { n: 4, ts: 6, taper: t => 1 - .93 * t })); } }); [[-.3, .46], [.1, .42], [.42, .5]].forEach(([x, y]) => g.add(lock(c, [[x * .4, .9, .4], [x, .7, .75], [x * 1.1, y, .9]], .055, .05, k)));
    /* goggles pushed up on the forehead */
    const h = new G.Geo(), pts = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU, d = V.norm([Math.sin(a), .66 - .12 * (1 - Math.cos(a)) * .5, Math.cos(a)]); pts.push(surf(c, d, 1.12)); } h.add(paint(G.tube(pts, () => [.010, .028], 6, { closed: true }), '#3a3038', .7)); [-1, 1].forEach(s => { const o = surf(c, V.norm([s * .33, .62, .74]), 1.13); const q = G.cyl(.092, .102, .075, 14, .014).add(G.torus(.090, .014, 14, 5).move(0, .038, 0)); h.add(paint(q.rotX(1.0).rotY(s * .33).move(...o), '#c98a3c', .1)); h.add(paint(G.sphere(1, 12, 6).scale(.078, .024, .078).move(0, .036, 0).rotX(1.0).rotY(s * .33).move(...o), '#39d0c0', .4)); }); return { hair: g, hat: h }; }
};

/* --- torso: y runs 0 (seat) .. 1.1 (collar) before scaling --- */
const bodyGeo = c => { const w = c.bw, bel = c.id === 'sumo' ? .10 : c.id === 'uncle' ? .09 : 0, P = [[0, -.1], [.33, -.08], [.36 + bel, .15], [.345 + bel, .40], [.325 + bel * .7, .60], [.325 + bel * .2, .75], [.315, .86], [.27, .955], [.19, 1.02], [.12, 1.06], [.09, 1.075]], g = paint(G.lathe(P, 26), '#fff', 1).scale(w, 1, .74 * (.6 + .4 * w)); g.each(k => { if (g.p[k + 2] > 0 && bel) g.p[k + 2] *= 1 + bel * 2.2 * S01(.9, .3, g.p[k + 1]); });
  g.add(paint(G.cyl(.105, .125, .30, 16), c.skin, 0).move(0, 1.11, 0)); const col = (r, t, y, hex, tilt = .12) => g.add(paint(G.torus(r, t, 20, 6).scale(1, 1, .92).rotX(tilt).move(0, y, .012), hex, .5));
  if (c.id === 'critic') { g.add(paint(G.cyl(.128, .15, .13, 22, .02), '#2d2a33', .5).move(0, 1.085, 0)); col(.128, .02, 1.145, '#2d2a33', 0); } else if (c.cloth === 2 || c.cloth === 9 || c.cloth === 13 || c.cloth === 7) { const h = c.cloth === 7 ? c.c[0] : c.cloth === 9 ? c.c[1] : c.c[2]; [-1, 1].forEach(s => g.add(paint(G.box(.13, .018, .09, .008, 1).rotX(.75).rotY(s * .75).rotZ(s * -.15).move(s * .085, 1.04, .10), h, .5))); col(.125, .022, 1.06, h); if (c.cloth === 2) g.add(paint(G.box(.06, .055, .04, .014, 1).move(0, 1.0, .135), c.c[1], .5)); } else if (c.cloth === 11) { g.add(paint(G.torus(.17, .062, 24, 9).scale(1, .9, .95).rotX(-.10).move(0, 1.03, -.04), c.c[1], .5)); } else if (c.cloth === 4) { [-1, 1].forEach(s => { g.add(paint(G.box(.15, .022, .13, .008, 1).rotX(.55).rotY(s * .7).rotZ(s * -.3).move(s * .125, 1.03, .09), '#2a282f', .5)); for (let i = 0; i < 4; i++) g.add(paint(G.sphere(.013, 5, 4).move(s * (.17 + i * .035), .985 - i * .02, .165 - i * .035), '#e6e6ea', .5)); }); g.add(paint(G.torus(.118, .02, 16, 5).move(0, 1.12, 0), '#141216', .5)); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.add(paint(G.cyl(0, .012, .035, 4).rotX(Math.PI / 2).rotY(a).move(Math.sin(a) * .145, 1.12, Math.cos(a) * .145), '#dcdce2', .5)); } } else if (c.cloth === 8) { g.add(paint(G.cyl(.135, .15, .085, 22, .012), '#26232a', .5).move(0, 1.07, 0)); col(.137, .008, 1.112, '#c8323c', 0); } else if (c.cloth === 10) { col(.13, .025, 1.07, '#ffffff'); [-1, 1].forEach(s => g.add(paint(G.sphere(1, 8, 5).scale(.075, .05, .028).rotZ(s * .35).move(s * .075, 1.0, .155), '#ffe066', .5))); g.add(paint(G.sphere(.028, 10, 7).move(0, 1.0, .175), '#ff5fa8', .5)); } else if (c.cloth !== 3 && c.cloth !== 6) col(.13, .026, 1.06, c.id === 'uncle' ? '#e8c79a' : c.cloth === 5 ? darker(c.c[0], .8) : c.cloth === 12 ? '#ffffff' : c.c[0]); else col(.135, .022, 1.05, c.cloth === 3 ? c.c[1] : c.c[2], .3);
  if (c.id === 'uncle') g.add(paint(G.torus(.15, .014, 24, 6).rotX(.2).move(0, 1.03, .012), '#6e2a1c', .5));
  if (c.id === 'tourist') g.add(paint(G.tube(curve([[-.14, 1.05, .06], [-.10, .88, .22], [0, .74, .28], [.10, .88, .22], [.14, 1.05, .06]], 12), .010, 5), '#2a2320', .5));
  return g; };

/* --- arm: tube along uv.y 0..1, then a hand (uv.y = 2) with four fingers and a thumb; s = -1 screen left --- */
const armGeo = (c, s) => { const g = new G.Geo(), w = .9 + (c.bw - 1) * .7, T = 9, hw = c.id === 'kid' ? .88 : c.id === 'sumo' ? 1.18 : 1, short = c.id === 'kid' || c.id === 'tourist' || c.id === 'uncle' ? .47 : c.id === 'salaryman' ? .58 : .861, loose = c.cloth === 3 || c.cloth === 6, main = TF.lin(c.c[0]);
  const list = short < .8 ? [-3, -2, -1, .08, .2, .3, .4, short - .001, short, .65, .8, .9, 1] : [-3, -2, -1, .08, .22, .36, .5, .64, .76, .86, .861, .92, 1];
  const CAP = { '-3': [.02, -.10], '-2': [.72, -.075], '-1': [.97, -.03] }, rad = t => { if (t < 0) return .115 * w * CAP[t][0]; const arm = L(.052, .040, t) * hw; return t < short ? L(.115 * w, (loose ? .135 : .066 * (short < .8 ? 1.25 : 1)) * hw, S01(0, short, t)) : arm; };
  for (const t of list) for (let i = 0; i <= T; i++) { const a = i / T * TAU, r = rad(t), cloth = t < short; const k = g.v([Math.cos(a) * r, Math.sin(a) * r, t < 0 ? CAP[t][1] : 0], t < 0 ? V.norm([Math.cos(a), Math.sin(a), t < -1.5 ? -2 : -.5]) : [Math.cos(a), Math.sin(a), .1], i / T, Math.max(0, t)); let col = cloth ? main : TF.lin(c.skin); if (cloth) { if (c.cloth === 5 && t > .6 && t < .8) col = TF.lin(c.c[1]); if (t > short - .07) col = TF.lin(c.cloth === 2 ? c.c[2] : [1, 3, 7, 11].includes(c.cloth) ? c.c[1] : c.cloth === 8 ? c.c[2] : c.cloth === 10 ? '#ffffff' : c.c[0]).map(v => v * (c.cloth === 5 || c.cloth === 0 ? .7 : 1)); } g.c[k * 4] = col[0]; g.c[k * 4 + 1] = col[1]; g.c[k * 4 + 2] = col[2]; g.c[k * 4 + 3] = cloth ? 1 : 0; }
  const W = T + 1; for (let r = 0; r < list.length - 1; r++) for (let i = 0; i < T; i++) { const a = r * W + i; g.quad(a, a + 1, a + W + 1, a + W); }
  const q = new G.Geo(); q.add(G.sphere(1, 10, 6).scale(.056, .032, .062).move(0, 0, .042)); const fl = [.076, .088, .083, .064]; for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .0255; q.add(G.capsule(.0158, fl[i], 6, 2).rotX(Math.PI / 2).rotY(x * 3).move(x * 1.12, .002, .092 + fl[i] * .42)); } q.add(G.capsule(.0175, .05, 6, 2).rotX(Math.PI / 2).rotY(-s * .85).move(-s * .064, -.006, .046)); q.scale(hw * 1.22); for (let k = 0; k < q.u.length; k += 2) q.u[k + 1] = 2; paint(q, c.skin, 0);
  if (c.lash > .6) { const nail = TF.lin(c.id === 'punk' ? '#222222' : c.c[1]); q.each(k => { if (q.p[k + 2] > .155 * hw && q.p[k + 1] > .004) { const j = k / 3 * 4; q.c[j] = nail[0]; q.c[j + 1] = nail[1]; q.c[j + 2] = nail[2]; } }); }
  return g.add(q); };

/* --- things they hold. Hand space: fingers +z, back of the hand +y --- */
const shared = {}, once = (k, f) => shared[k] || (shared[k] = f());
const PROPS = {
  chop: () => { const g = new G.Geo(); [-1, 1].forEach(s => g.add(paint(G.tube([[s * .016, -.03, -.06], [s * .004, -.05, .46]], t => .010 - .004 * t, 6), s > 0 ? '#a8322a' : '#8f2620', .4))); return g; },
  phone: () => { const g = paint(G.box(.15, .29, .022, .011, 1), '#ffd1e6', .4); [[.04, .10], [.04, .055], [-.0, .10]].forEach(([x, y]) => g.add(paint(G.cyl(.016, .016, .012, 12).rotX(Math.PI / 2).move(x, y, .014), '#16161c', .4))); g.add(paint(star(.03, .015, .008).move(-.02, -.05, .012), '#ff5fa8', .4)); g.add(paint(G.box(.13, .26, .004).move(0, 0, -.0125), '#9fd8ff', 0)); return g.move(0, .05, 0); },
  camera: () => { const g = paint(G.box(.24, .15, .09, .018, 1), '#2a2a30', .4); g.add(paint(G.box(.245, .05, .092).move(0, -.01, 0), '#8c5a3a', .7)); g.add(paint(G.cyl(.052, .058, .07, 16, .008).rotX(Math.PI / 2).move(0, 0, .07), '#1a1a1e', .4)); g.add(paint(G.sphere(1, 10, 5).scale(.042, .042, .014).move(0, 0, .104), '#5a78d8', .4)); g.add(paint(G.box(.07, .035, .05, .008, 1).move(0, .09, 0), '#d8d8de', .1)); return g; },
  note: () => { const g = paint(G.box(.17, .22, .02, .006, 1), '#7a2b34', .7); g.add(paint(G.box(.155, .205, .012).move(.004, 0, .012), '#f7f1e2', .7)); for (let i = 0; i < 5; i++) g.add(paint(G.box(.10 - i % 2 * .03, .006, .002).move(-.01, .07 - i * .033, .0195), '#5a5a70', .7)); return g; },
  fan: () => { const g = new G.Geo(), n = 9; for (let i = 0; i < n; i++) { const a = L(-1.05, 1.05, i / (n - 1)); g.add(paint(G.box(.066, .20, .006).move(0, .19, (i % 2) * .006).rotZ(-a), i % 2 ? '#f6e7ee' : '#e98fb4', .7)); g.add(paint(G.box(.008, .20, .008).move(0, .10, 0).rotZ(-a), '#5a3020', .4)); } g.add(paint(G.sphere(.014, 8, 6), '#ffd23f', .1)); return g; },
  horn: () => { const g = paint(G.lathe([[.012, 0], [.016, .03], [.030, .14], [.052, .20], [.055, .205], [.040, .19]], 16), '#fff', .4); g.color(p => (Math.floor(p[1] * 30) % 2 ? '#ff5a8c' : '#ffe066')).ao(.4); return g.rotX(Math.PI / 2); },
  stick: () => { const g = paint(G.cyl(.02, .024, .13, 12, .004), '#ffffff', .4).move(0, -.02, 0); g.add(paint(G.cyl(.030, .022, .02, 12), '#ff5fa8', .4).move(0, .05, 0)); g.add(paint(G.capsule(.026, .20, 8, 3), '#ff4fa0', 0).move(0, .18, 0)); return g; }
};
const mats = () => once('mats', () => ({ hair: TF.mat({ pat: 'guest_hair', rough: .5, rim: .4 }), lens: TF.mat({ color: '#cfe4f0', rough: .05, coat: 1, alpha: .13, shadow: false }) }));
const FOODCOL = { egg: '#ffc13a', onion: '#efe0c8', shrimp: '#f58a62', steak: '#7a3a24', rice: '#f3e2b8', noodles: '#d99a4a', gyoza: '#e6bf80', scallop: '#f2ddb4', zucchini: '#7fae4a', lobster: '#e8452c', flambe: '#ffb84a', crepe: '#f0c878', mochi: '#ffc6d6' };

/* =====================================================================================================
   BUILD ONE GUEST (cached: a second seat() of the same person reuses everything)
   ===================================================================================================== */
const cache = {};
const FC = { open: 0, smile: .2, wide: 1, skew: 0, blush: .2, soot: 0, puff: 0, both: 0, gx: 0, gy: 0, cl: 0, cr: 0, squint: 0, tilt: 0, pupil: 1, curve: 0, bl: 0, br: 0, ba: 0, burnt: 0 };
const build = (c, key) => {
  if (cache[key]) return cache[key];
  const mt = mats(), g = { c, key }, st = STYLE[c.id](c), sk = TF.mat({ color: c.skin, pat: 'guest_face', rough: .52, sss: .55, rim: .35 }), ey = TF.mat({ color: c.iris, pat: 'guest_eye', rough: .3, sss: .3 });
  sk.p = [0, .2, 1, 0]; sk.p2 = [.2, 0, 0, 0]; ey.p = [0, 0, 0, 0]; ey.p2 = [0, 0, 1, 0];
  const cl = TF.mat({ color: c.c[0], pat: 'guest_cloth', p: [c.cloth, ...TF.lin(c.c[1])], p2: [...TF.lin(c.c[2]), 1] });
  g.root = TF.node({ name: 'guest-' + c.id });
  g.body = TF.node({ kids: [TF.node({ geo: bodyGeo(c), mat: cl })] });
  g.head = TF.node({ pos: [0, 1.10, .015] }); g.skull = TF.node({ pos: [0, .375 * c.h, .02] }); g.head.add(g.skull); g.body.add(g.head); g.root.add(g.body);
  g.face = TF.node({ geo: headGeo(c), mat: sk, tint: [c.lip || 0, c.gap || 0, c.freck || 0, c.stub || 0] });
  g.eyes = TF.node({ geo: eyeGeo(c), mat: ey, tint: [0, 0, 0, 0], shadow: false });
  g.hair = TF.node({ geo: st.hair, mat: mt.hair }); g.skull.add(g.face, g.eyes, g.hair);
  if (st.hat) { g.hat = TF.node({ geo: st.hat, mat: mt.hair }); g.skull.add(g.hat); if (st.spin) { g.spin = TF.node({ geo: st.spin, mat: mt.hair, shadow: false, reflect: false }); g.hat.add(g.spin); } }
  if (st.lens) g.skull.add(TF.node({ geo: st.lens, mat: mt.lens, shadow: false, reflect: false }));
  g.arm = [-1, 1].map(s => { const m = TF.mat({ pat: 'guest_arm', rough: .6, sss: .45 }), n = TF.node({ geo: armGeo(c, s), mat: m, reflect: false }); m.p = [s * .3, -.5, .4, .3]; m.p2 = [s * .3, -.4, .1, 0]; g.root.add(n); return { s, n, m, h: [s * .28, .12, .5], f: [0, 0, 1], b: [0, 1, 0], curl: .25 }; });
  if (c.prop) { g.prop = TF.node({ geo: once('prop-' + c.prop, PROPS[c.prop]), mat: mt.hair, reflect: false }); g.root.add(g.prop); }
  g.chop = TF.node({ geo: once('prop-chop', PROPS.chop), mat: mt.hair, reflect: false, shadow: false, visible: false }); g.root.add(g.chop);
  g.bite = TF.node({ geo: once('bite', () => G.sphere(.055, 8, 5).noise(.012, 16, 3)), mat: TF.mat({ color: '#fff', rough: .45, sss: .4, coat: .3 }), visible: false, shadow: false, reflect: false }); g.root.add(g.bite);
  return cache[key] = g; };

/* splat blob that hugs the face, and an egg that lands on the head */
const gooGeo = (c, egg) => { const g = new G.Geo(), N = 44, R = [0, .4, .7, .88, .97, 1.02], cx = -.06, cy = -.02, rr = i => { const a = i / N * TAU, drip = Math.max(0, -Math.sin(a)); return .150 * (1 + .10 * Math.sin(a * 3 + 1) + .07 * Math.sin(a * 5 + 2) + drip * (.10 + .42 * Math.max(0, Math.sin(a * 6 + .9)) ** 2)); }; for (const r of R) for (let i = 0; i <= N; i++) { const a = i / N * TAU, q = rr(i % N) * r, o = onFace(c, cx + Math.cos(a) * q, cy + Math.sin(a) * q, 0), h = (egg ? .062 : .085) * Math.sqrt(Math.max(0, 1 - r * r * .96)) + (r > 1 ? -.03 : .010); g.v(V.add(o.p, V.mul(o.n, h)), o.n); } const W = N + 1; for (let r = 0; r < R.length - 1; r++) for (let i = 0; i < N; i++) { const k = r * W + i; g.quad(k, k + W, k + W + 1, k + 1); } g.fixWinding().smooth(); paint(g, '#ffffff'); if (egg) { const o = onFace(c, cx - .01, cy + .02, .055); g.add(paint(G.sphere(1, 18, 10).scale(.078, .074, .05).rotY(-.35).move(...o.p), '#ffae14')); } return g; };
const eggGeo = c => { const top = .4 * c.h, g = new G.Geo(), N = 28, R = [0, .3, .55, .78, .93, 1, 1.02]; for (const r of R) for (let i = 0; i <= N; i++) { const a = i / N * TAU, w = 1 + .16 * Math.sin(a * 3) + .10 * Math.sin(a * 5 + 2), q = r * .30 * w, y = top + .13 - q * q * 1.55 - (r > .9 ? .05 * Math.max(0, Math.sin(a * 4)) : 0) - (r > 1 ? .03 : 0); g.v([Math.cos(a) * q, y, Math.sin(a) * q], [0, 1, 0]); } const W = N + 1; for (let r = 0; r < R.length - 1; r++) for (let i = 0; i < N; i++) { const k = r * W + i; g.quad(k, k + W, k + W + 1, k + 1); } g.fixWinding().smooth(); paint(g, '#ffffff'); return g.add(paint(G.sphere(1, 18, 10).scale(.11, .085, .11).move(.03, top + .135, .05), '#ffab12')); };

/* =====================================================================================================
   SPEECH / WANT BUBBLES (canvases are created lazily, once per guest)
   ===================================================================================================== */
const bubRoot = TF.node({ name: 'guest-bubbles' });
const bubble = g => { if (g.bub) return g.bub; const cv = document.createElement('canvas'); cv.width = 320; cv.height = 192; const tex = TF.tex(cv), m = TF.mat({ pat: 'guest_bubble', map: tex, unlit: true, double: true, shadow: false }); const n = TF.node({ geo: once('bubq', () => { const q = G.plane(1, .6).rotX(Math.PI / 2); for (let k = 1; k < q.u.length; k += 2) q.u[k] = 1 - q.u[k]; return q; }), mat: m, visible: false, shadow: false, reflect: false }); bubRoot.add(n); return g.bub = { cv, tex, n, k: 0, cur: null }; };
const rrect = (x, X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };
const drawBubble = (g, kind, val) => { const b = bubble(g), x = b.cv.getContext('2d'), W = 320, H = 192, F = 'system-ui, "Segoe UI", Roboto, sans-serif'; x.clearRect(0, 0, W, H); b.cur = [kind, val];
  const shape = (w, h) => { const X = (W - w) / 2, Y = 6; x.save(); x.fillStyle = '#fff6e4'; rrect(x, X, Y, w, h, 30); x.fill(); x.beginPath(); x.moveTo(W / 2 - 18, Y + h - 2); x.lineTo(W / 2 + 18, Y + h - 2); x.lineTo(W / 2 + 2, Y + h + 26); x.closePath(); x.fill(); x.restore(); x.lineWidth = 5; x.strokeStyle = kind === 'want' ? '#e8542a' : '#c98a4a'; rrect(x, X + 6, Y + 6, w - 12, h - 12, 25); x.stroke(); return [W / 2, Y + h / 2]; };
  if (kind === 'say') { let s = 40; const font = () => { x.font = `800 ${s}px ${F}`; }; font(); const lines = ['']; for (const w of String(val).split(' ')) { const t = lines[lines.length - 1]; if (t && x.measureText(t + ' ' + w).width > 236) lines.push(w); else lines[lines.length - 1] = t ? t + ' ' + w : w; } const width = () => Math.max(...lines.map(l => x.measureText(l).width)); while ((width() > 262 || lines.length * s * 1.12 > 126) && s > 18) { s -= 2; font(); } const h = Math.max(72, lines.length * s * 1.12 + 34), [cx, cy] = shape(C(width() + 48, 110, 312), h); x.fillStyle = '#3a1a10'; x.textAlign = 'center'; x.textBaseline = 'middle'; lines.forEach((l, i) => x.fillText(l, cx, cy + (i - (lines.length - 1) / 2) * s * 1.12 + 2)); }
  else { const [cx, cy] = shape(148, 142); let svg = null; try { svg = TF.ui && TF.ui.icon && TF.ui.icon(val); } catch (e) { }
    const r = TF.routines[val] || TF.trickDefs[val], t = (r && r.jp) || val; x.fillStyle = FOODCOL[val] || '#ffb45a'; x.beginPath(); x.arc(cx, cy, 46, 0, TAU); x.fill(); let s = 56; do { x.font = `800 ${s}px ${F}`; s -= 4; } while (x.measureText(t).width > 84 && s > 14); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#3a1a10'; x.fillText(t, cx, cy + 3);
    if (typeof svg === 'string' && svg.includes('<svg')) { let q = svg; if (!/xmlns=/.test(q)) q = q.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'); q = q.replace(/currentColor/g, '#3a1a10').replace(/<svg([^>]*)>/, (m, a) => '<svg' + a.replace(/\s(width|height)="[^"]*"/g, '') + ' width="200" height="200">'); const im = new Image(); im.onload = () => { if (!b.cur || b.cur[1] !== val) return; x.clearRect(0, 0, W, H); shape(148, 142); x.drawImage(im, cx - 50, cy - 50, 100, 100); b.tex.update(); }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(q); } }
  b.tex.update(); };

TF.pattern('guest_bubble', 'vec4 t=texture(uMap,vU);if(t.a<.5)discard;s.alb=t.rgb*.82;s.alpha=1.;');

/* =====================================================================================================
   THE ROOM: seats, state, public API
   ===================================================================================================== */
const root = TF.node({ name: 'guests' }), meals = TF.node({ name: 'guest-meals' }); root.add(bubRoot, meals);
let platesFor = null, list = [], T0 = 0, mood = .45, aim = 0, throwing = 0, toss = null, look = [0, .3, .5], fireCool = 0, sayCool = 4, beatT = 0;
const wrap = i => list[((i % list.length) + list.length) % list.length];
const R = (a, b) => TF.rand(a, b);
const BODY_Y = -.55;
/* unknown ids become a stable, non-repeating pick, so a test party of 'a','b','c' still gets real people */
const resolve = party => { const used = new Set(party.filter(id => BY[id])); return party.map(id => { if (BY[id]) return BY[id]; let k = TF.hash(String(id)) % CAST.length; while (used.has(CAST[k].id) && used.size < CAST.length) k = (k + 1) % CAST.length; used.add(CAST[k].id); return CAST[k]; }); };
class Seat {
  constructor(c, i, x, z, key) { Object.assign(this, { c, i, x, z, key, id: c.id, name: c.name, hunger: 1, t: i * 1.37, g: null, act: null, next: null, meal: null, wantId: null, sayT: 0, blink: 1 + i * .7, bl: 0, att: 'act', attT: 0, sac: [0, 0], sacT: 0, hatT: 0, goo: null, chew: 0, talk: 0, f: Object.assign({}, FC), mw: null });
    this.by = BODY_Y + (c.up || 0); this.sp = {}; for (const k of ['lean', 'sway', 'twist', 'y', 'hy', 'hp', 'hr', 'sq']) this.sp[k] = { x: 0, v: 0 };
    this.top = this.by + c.s * (1.475 + .4 * c.h + (['birthday', 'kid', 'punk'].includes(c.id) ? .30 : .14)); }
  get node() { return this.make().root; }
  make() { if (this.g) return this.g; const g = this.g = build(this.c, this.key), c = this.c; g.root.pos = [this.x, this.by, this.z]; g.root.scl = [c.s, c.s, c.s]; g.root.rot = [0, -this.x * .055, 0]; root.add(g.root); g.chop.visible = g.bite.visible = false; for (const k of ['gooE', 'gooN', 'eggN']) if (g[k]) g[k].visible = false; return g; }
  /* where the mouth is before any animation ran (headless tests) */
  mouthBase() { const c = this.c; return [this.x, this.by + c.s * (1.475 + MY - .04), this.z + c.s * .50]; }
}
/* on a narrow grill the guests sit closer together */
const xs = n => { const sp = Math.min(1.55, 6.2 / Math.max(1, n - 1)) * TF.GRILL.fx; return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * sp); };
const place = (cs, pos) => { for (const s of list) { dropMeal(s); if (s.g) { s.g.root.remove(); if (s.g.bub) s.g.bub.n.visible = false; } } const seen = {}; const l = cs.map((c, i) => { const n = seen[c.id] = (seen[c.id] || 0) + 1; return new Seat(c, i, pos[i][0], pos[i][1], c.id + '#' + n); }); list = TF.guests.list = l; TF.root.add(root); mood = .45; toss = null; aim = throwing = 0; };

/* a glazed plate in front of every seat (one instanced draw) */
TF.on('field', () => { if (!list.length || !list.every(s => s.z === SEAT_Z)) return; const X = xs(list.length); list.forEach((s, i) => { s.x = X[i]; s.mw = null; if (s.g) { s.g.root.pos[0] = s.x; s.g.root.rot[1] = -s.x * .055; } }); setPlates(); });
let plates = null; const setPlates = () => { if (!plates) { const g = paint(G.lathe([[0, 0], [.20, 0], [.215, .008], [.30, .026], [.335, .036], [.345, .042], [.335, .046], [.29, .036], [.215, .020], [.19, .018], [0, .018]], 30), '#f4efe4', .4); g.each(k => { const q = Math.hypot(g.p[k], g.p[k + 2]), c = q > .325 ? TF.lin('#27457c') : q > .195 && q < .235 && g.p[k + 1] > .012 ? TF.lin('#7f9cc4') : null; if (c) for (let i = 0; i < 3; i++) g.c[k / 3 * 4 + i] = c[i]; }); plates = TF.node({ name: 'guest-plates', geo: g, mat: mats().hair }); root.add(plates); } plates.visible = list.length > 0 && list.every(s => s.z === SEAT_Z); if (plates.visible) plates.instances(list.map(s => ({ pos: [s.x, .024, PLATE_Z], rot: [0, s.i, 0], scale: Math.min(1, list.length > 5 ? .92 : 1) }))); };
/* ---------- meals ---------- */
const copy = n => { const c = TF.node({ geo: n.geo, mat: n.mat, pos: n.pos.slice(), rot: n.rot.slice(), scale: n.scl.slice(), visible: n.visible, tint: n.tint, shadow: n.shadow, reflect: false }); if (n.inst) { c.inst = n.inst; c.instN = n.instN; c.instDirty = true; } if (n.fixed) c.fixed = n.fixed; n.kids.forEach(k => c.add(copy(k))); return c; };
/* centre a food copy on the plate and shrink it until it fits */
const fit = (n, p, r) => { let a = [1e9, 1e9], b = [-1e9, -1e9]; const go2 = (k, m) => { if (!k.visible) return; if (k.geo) { const g = k.geo.bounds(), N = k.inst ? k.instN || 0 : 1, sc = Math.hypot(m[0], m[1], m[2]); for (let i = 0; i < N; i++) { const I = k.inst, o = i * 16, q = M.point(m, I ? [I[o] * g.c[0] + I[o + 1] * g.c[1] + I[o + 2] * g.c[2] + I[o + 3], I[o + 4] * g.c[0] + I[o + 5] * g.c[1] + I[o + 6] * g.c[2] + I[o + 7], I[o + 8] * g.c[0] + I[o + 9] * g.c[1] + I[o + 10] * g.c[2] + I[o + 11]] : g.c), e = Math.max(g.max[0] - g.min[0], g.max[2] - g.min[2]) * .5 * sc * (I ? Math.hypot(I[o], I[o + 4], I[o + 8]) : 1); [0, 2].forEach((ax, j) => { a[j] = Math.min(a[j], q[ax] - e); b[j] = Math.max(b[j], q[ax] + e); }); } } for (const c of k.kids) go2(c, M.mul(m, M.trs(c.pos, c.rot, c.scl))); }; n.pos = [0, 0, 0]; go2(n, M.trs(n.pos, n.rot, n.scl)); if (a[0] > b[0]) { n.pos = p.slice(); return n; } const k = Math.min(1, r / Math.max(.05, Math.max(b[0] - a[0], b[1] - a[1]) / 2)); n.scl = n.scl.map(v => v * k); n.pos = [p[0] - (a[0] + b[0]) / 2 * k, p[1], p[2] - (a[1] + b[1]) / 2 * k]; return n; };
const dropMeal = s => { if (s.meal && s.meal.node) s.meal.node.remove(); s.meal = null; };
const setMeal = (s, node, own) => { const m = s.meal, p = plate(s.i); if (m.node) m.node.remove(); node.remove(); if (!own || Math.hypot(node.pos[0] - p[0], node.pos[2] - p[2]) > .8) node.pos = [p[0], p[1], p[2]]; meals.add(node); m.node = node; m.scl = node.scl.slice(); };
const plate = i => { const s = wrap(i); return s ? [s.x, .06, PLATE_Z] : [0, .06, PLATE_Z]; };

/* ---------- reactions ---------- */
const PRI = { nod: 1, aww: 1, wave: 2, clap: 2, photo: 2, palm: 2, cheer: 3, wow: 3, gasp: 3, laugh: 3, boo: 3, love: 3, cough: 3, eat: 3, catch: 4, dodge: 4, splat: 5, scorch: 5, egg: 5 };
const DUR = { nod: .9, aww: 1.3, wave: .75, clap: 1.7, photo: 1.7, palm: 1.6, cheer: 1.8, wow: 1.5, gasp: 1.2, laugh: 1.9, boo: 1.6, love: 1.7, cough: 2, eat: 1.5, catch: 1.6, dodge: 1.1, splat: 3.7, scorch: 4.2, egg: 3.8 };
const go = (s, k, str = .6, delay = 0, o) => { if (!s || !DUR[k]) return; if (delay > 0) { if (!s.next || PRI[s.next.k] <= PRI[k]) s.next = { k, str, w: delay, o }; return; } const a = s.act; if (a && PRI[a.k] > PRI[k] && a.t < a.d * .85) return; if (a && a.k === k && a.t < a.d * .4) { a.str = Math.max(a.str, str); return; } s.act = { k, t: 0, d: DUR[k] * (.85 + .3 * str) * (PRI[k] < 4 ? R(.9, 1.15) : 1), str, o: o || {}, n: 0, v: Math.random() }; };
const near = p => { let b = null, d = 1e9; for (const s of list) { const q = Math.abs(s.x - p[0]); if (q < d) { d = q; b = s; } } return b; };
const all = (k, str, sp = .25) => list.forEach(s => go(s, k, str, R(0, sp)));
/* a good moment: everyone answers in their own way */
const celebrate = (big, id) => { for (const s of list) { const c = s.c, fan = c.likes.includes(id), e = C(big + (fan ? .3 : 0) + (mood - .5) * .3 + c.bias * .5), r = Math.random(); if (e < .16 || (e < .4 && r > .3 + e)) continue; let k = 'clap';
    if (c.id === 'critic' || c.id === 'chefrival') k = e > .85 ? 'wow' : e > .6 ? 'clap' : 'nod'; else if ((c.prop === 'phone' || c.prop === 'camera') && e > .3 && r < .55) k = 'photo'; else if (e > .62) k = r < .55 ? 'cheer' : r < .8 ? 'wow' : 'clap'; else if (e > .3) k = r < .6 ? 'clap' : 'nod'; else k = 'nod';
    go(s, k, e, R(.02, .3)); if (sayCool <= 0 && (fan && e > .45 || e > .8) && !s.wantId) { sayCool = R(5, 9); TF.guests.say(s.i, TF.pick(c.says), 1.7); } } };
const gooCol = { egg: '#ffcf4a', yolk: '#ffb31e', steak: '#8a3f25', shrimp: '#ff9c78', onion: '#f3e8d2', rice: '#fff6e0', noodles: '#e0a552', crepe: '#ffe3a8', flambe: '#fff1df', mochi: '#ffd0de', zucchini: '#8fc25a', gyoza: '#ecca90', lobster: '#ff7a55', scallop: '#fff0d0' };
const splat = (s, id, headEgg) => { const g = s.make(); if (headEgg) { if (!g.eggN) g.eggN = TF.node({ geo: eggGeo(s.c), mat: TF.mat({ color: '#fffaf0', rough: .25, coat: .8, sss: .4 }), visible: false }), g.skull.add(g.eggN); s.goo = g.eggN; } else { const eg = id === 'egg', nm = eg ? 'gooE' : 'gooN'; if (!g[nm]) g[nm] = TF.node({ geo: gooGeo(s.c, eg), mat: TF.mat({ color: '#fff6e6', rough: .22, coat: .9, sss: .5 }), visible: false }), g.skull.add(g[nm]); if (!eg) TF.setColor(g.gooN.mat, gooCol[id] || '#ffcf4a'); s.goo = g[nm]; } s.goo.visible = true; s.goo.pos = [0, 0, 0]; s.goo.rot = [0, 0, 0]; s.goo.scl = [1, 1, 1]; };

/* =====================================================================================================
   FACE + BODY TARGETS. t is one shared scratch object: everything below writes to it, then the seat eases towards it
   ===================================================================================================== */
const T = {}, blend = (k, v, e) => { T[k] += (v - T[k]) * e; };
const hand = (j, x, y, z, f, b, curl = .3) => { const a = T.arm[j], s = j ? 1 : -1; a.h[0] = x * s; a.h[1] = y; a.h[2] = z; a.f[0] = f[0] * s; a.f[1] = f[1]; a.f[2] = f[2]; a.b[0] = b[0] * s; a.b[1] = b[1]; a.b[2] = b[2]; a.c = curl; };
T.arm = [0, 1].map(() => ({ h: [0, 0, 0], f: [0, 0, 1], b: [0, 1, 0], c: .3 })); T.pp = [0, 0, 0]; T.pu = [0, 1, 0]; T.pn = [0, 0, 1];
const DN = [0, 1, 0], FW = [0, 0, 1];
/* arm poses, body space: y 0 seat, .9 shoulders, 1.1 chin, 1.9 top of head */
const POSE = {
  rest(cy, s) { hand(0, .24, cy + .06, .50, [-.35, -.05, .9], DN, .28); hand(1, .24, cy + .06, .50, [-.35, -.05, .9], DN, .28); },
  fold(cy) { hand(0, .07, cy + .07, .52, [-.95, 0, .25], DN, .35); hand(1, .06, cy + .10, .50, [-.95, 0, .25], DN, .35); },
  chin(cy, s, side) { hand(side, .13, 1.08, .37, [-.45, .85, .1], [.5, -.1, .85], .75); hand(1 - side, .02, cy + .06, .50, [-.95, 0, .2], DN, .3); },
  up(cy, s, e, t) { const w = Math.sin(t * 13 + s.i) * .06; for (const j of [0, 1]) hand(j, .46 + w * (j ? 1 : -1), 1.62 + .12 * e, .16, [.18, 1, .12], [0, .1, -1], .1); },
  fists(cy, s, e, t) { for (const j of [0, 1]) hand(j, .30, .98 + .07 * Math.sin(t * 12 + j * 3), .40, [-.2, .85, .35], [.1, -.35, .9], 1); },
  clap(cy, s, e, t) { const gap = .035 + .13 * Math.abs(Math.sin(t * (9 + 4 * e) + s.i)); hand(0, gap, .90, .43, [-.12, .8, .55], [1, .05, .1], .12); hand(1, gap, .90, .43, [-.12, .8, .55], [1, .05, .1], .12); },
  cross(cy) { hand(0, -.17, .68, .36, [-.95, .25, .1], [0, .25, 1], .4); hand(1, -.17, .75, .33, [-.95, .12, .15], [0, .2, 1], .4); },
  cheeks() { for (const j of [0, 1]) hand(j, .36, 1.20, .28, [-.12, .95, -.05], [.9, .05, .45], .25); },
  cover(cy, s) { hand(1, .05, 1.24, .52, [-.85, .5, -.05], [0, .1, 1], .35); hand(0, .24, cy + .06, .50, [.2, 0, .9], DN, .3); },
  shield() { for (const j of [0, 1]) hand(j, .27, 1.50, .30, [-.75, .45, -.35], [.2, .7, .65], .35); },
  belly(cy, s) { hand(0, .10, .55, .42, [-.9, .1, .1], [0, .1, 1], .4); hand(1, .30, .95, .60, [-.1, .1, 1], [.2, 1, 0], .15); },
  spread() { for (const j of [0, 1]) hand(j, .52, 1.02, .44, [.45, .65, .55], [.1, -.7, -.6], .1); }
};
const WOWF = (e, w = .72, o = .8) => { blend('open', o, e); blend('smile', .15, e); blend('wide', w, e); blend('cl', -.32, e); blend('cr', -.32, e); blend('bl', 1.1, e); blend('br', 1.1, e); blend('pupil', .72, e); blend('tilt', 0, e); blend('squint', 0, e); };
const JOYF = (e, o = .85) => { blend('open', o, e); blend('smile', 1, e); blend('wide', 1.22, e); blend('cl', 1, e); blend('cr', 1, e); blend('curve', 1, Math.min(1, e * 3)); blend('bl', .7, e); blend('br', .7, e); blend('blush', .8, e); blend('tilt', 0, e); };
/* each action: (seat, action, envelope 0..1, body-space counter height) */
const ACT = {
  nod(s, a, e) { blend('hp', .10 + .13 * Math.sin(a.t * 12), e); blend('smile', .6, e); if (s.c.id === 'critic' || s.c.id === 'chefrival') { blend('br', 1.3, e); blend('smile', .35, e); } else { blend('bl', .5, e); blend('br', .5, e); } },
  aww(s, a, e) { blend('smile', -.8, e); blend('ba', -1, e); blend('bl', .4, e); blend('br', .4, e); blend('hr', .14 * (s.i % 2 ? 1 : -1), e); blend('open', .12, e); blend('wide', .8, e); blend('y', -.03, e); },
  clap(s, a, e, cy) { POSE.clap(cy, s, a.str, a.t); T.both2 = 1; T.rate = 30; blend('smile', 1, e); blend('open', .25 + .3 * a.str, e); blend('wide', 1.15, e); blend('bl', .6, e); blend('br', .6, e); if (a.v < .5) { blend('cl', 1, e); blend('cr', 1, e); T.curve = 1; } blend('y', .02 * Math.abs(Math.sin(a.t * 10)), e); },
  cheer(s, a, e, cy) { if (s.c.prop === 'horn' && a.v < .6) { T.blow = e; blend('open', .1, e); blend('wide', .6, e); blend('both', 1, e); hand(1, .06, 1.15, .72, [-.4, .3, -.8], [.5, .6, .4], .8); hand(0, .46, 1.65, .16, [.18, 1, .1], [0, .1, -1], .1); } else { POSE.up(cy, s, a.str, a.t); if (a.v < .55) JOYF(e, .95); else { WOWF(e, 1.15, 1); blend('smile', 1, e); } } blend('y', .10 * Math.abs(Math.sin(a.t * 8.5)) * (.5 + a.str), e); blend('hr', .12 * Math.sin(a.t * 8.5), e); blend('lean', .02, e); blend('hp', -.16, e); },
  wave(s, a, e, cy) { const u = Math.sin(C(a.t / a.d) * Math.PI); if (a.t < a.d * .8) POSE.up(cy, s, 1, 0); JOYF(e, .8); blend('y', .24 * u, 1); blend('hp', -.2, e); T.rate = 18; },
  wow(s, a, e, cy) { const back = a.o.fire ? -.20 : -.03; WOWF(e, .7 + .15 * a.v, .55 + .45 * a.str); blend('lean', back, e); blend('hp', -.10, e); (a.o.fire || a.v > .5 ? POSE.spread : POSE.cheeks)(cy, s); if (a.t > a.d * .55) { blend('smile', .9, e); blend('wide', 1.15, e); } },
  gasp(s, a, e, cy) { WOWF(e, .6, .6); blend('ba', -.7, e); blend('lean', -.10, e); blend('y', .04 * Math.exp(-a.t * 6), 1); if (a.v < .35) { T.tuck = 1; POSE.cover(cy, s); } else if (a.v < .7) { T.tuck = 1; POSE.cheeks(cy, s); } else POSE.spread(); },
  laugh(s, a, e, cy) { T.tuck = 1; const h = Math.sin(a.t * 17); JOYF(e, .72 + .22 * h); blend('hp', -.24 + .05 * h, e); blend('y', .018 * h, e); blend('sq', .03 * h, e); blend('lean', -.02 + .05 * Math.sin(a.t * 3), e); blend('hr', .10 * Math.sin(a.t * 4 + s.i), e); if (a.v < .6) { POSE.belly(cy, s); } else { hand(0, .24, cy + .08 + .05 * Math.max(0, Math.sin(a.t * 16)), .52, [.2, 0, .9], DN, .1); hand(1, .08, 1.18, .50, [-.85, .4, 0], [0, .1, 1], .6); } },
  boo(s, a, e, cy) { blend('open', .45 + .15 * Math.sin(a.t * 14), e); blend('smile', -.6, e); blend('wide', .9, e); blend('ba', .9, e); blend('bl', -.6, e); blend('br', -.6, e); blend('tilt', .6, e); blend('hy', .16 * Math.sin(a.t * 8), e); for (const j of [0, 1]) hand(j, .20, 1.16, .50, [-.1, .7, .7], [1, .1, .1], .3); },
  palm(s, a, e, cy) { T.tuck = 1; hand(1, .07, 1.42, .50, [-.55, .8, -.1], [.1, .1, 1], .15); hand(0, .05, cy + .06, .5, [-.95, 0, .2], DN, .3); blend('cl', 1, e); blend('cr', 1, e); blend('hp', .22, e); blend('hy', .10 * Math.sin(a.t * 7), e); blend('smile', -.5, e); },
  love(s, a, e, cy) { JOYF(e, 0); blend('smile', .9, e); blend('blush', 1.3, e); blend('hr', .17 * Math.sin(a.t * 3.4 + 1.2), e); blend('both', .35, e); if (!s.meal) { T.tuck = 1; POSE.cheeks(cy, s); } blend('sway', .06 * Math.sin(a.t * 3.4), e); if (a.n < a.t * 5) { a.n++; if (s.hw) TF.puff({ pos: [s.hw[0] + R(-.4, .4), s.hw[1] + R(.1, .5), s.hw[2] + .35], vel: [0, .4, 0], size: .07, size2: .02, life: .8, color: '#ffe08a', shape: 6, add: true, glow: 2 }); } },
  photo(s, a, e, cy) { T.photo = 1; blend('smile', .8, e); blend('open', .15, e); blend('cl', .9, e); blend('bl', .4, e); blend('hp', -.02, e); if (a.t > .55 + a.n * .5 && a.n < 2) { a.n++; const p = s.pw; if (p) { TF.flash(p, [.9, .95, 1], TF.opt.flash ? .5 : 2.2, 3); TF.puff({ pos: p, size: TF.opt.flash ? .12 : .28, size2: .1, life: .16, color: '#eaf4ff', shape: 8, add: true, glow: TF.opt.flash ? 1 : 3.5, fadeIn: 0 }); TF.puff({ pos: p, size: .3, size2: .1, life: .22, color: '#ffffff', shape: 6, add: true, rot: 0, glow: 2 }); } } },
  cough(s, a, e, cy) { T.tuck = 1; const k = Math.max(0, Math.sin(a.t * 9)) ** 3; blend('open', .5 * k + .05, e); blend('smile', -.5, e); blend('wide', .75, e); blend('cl', .8, e); blend('cr', .8, e); blend('ba', .4, e); blend('hp', .16 + .14 * k, e); blend('lean', .06 * k, e); hand(0, .12, 1.14, .52, [-.6, .6, 0], [0, .1, 1], 1); hand(1, .26 + .14 * Math.sin(a.t * 15), 1.28, .56, [-.3, .9, .1], [.3, .1, -.9], .1); if (a.n < a.t * 4 && s.mw) { a.n++; TF.puff({ pos: [s.mw[0], s.mw[1], s.mw[2] + .08], vel: [R(-.1, .1), .15, .5], size: .04, size2: .22, life: .8, color: '#b9b2ac', alpha: .35, shape: 7, drag: 2 }); } },
  /* pop! in it goes */
  catch(s, a, e, cy) { s.chewing = 1; if (a.t < .1) { blend('open', .9, 1); } else { blend('puff', s.i % 2 ? 1.2 : -1.2, e); blend('skew', Math.sin(a.t * 13), e); blend('open', .06 + .05 * Math.sin(a.t * 13), 1); blend('smile', .75, e); blend('blush', 1, e); if (a.t < .45) { blend('cl', -.3, e); blend('cr', -.3, e); blend('bl', 1.2, e); blend('br', 1.2, e); blend('hp', -.18, e); } else { JOYF(e, .08); blend('puff', s.i % 2 ? 1.2 : -1.2, 1); } } POSE.fists(cy, s, 1, a.t); blend('y', .05 * Math.abs(Math.sin(a.t * 7)), e); },
  eat(s, a, e, cy) { ACT.catch(s, a, e, cy); },
  dodge(s, a, e, cy) { POSE.shield(); T.rate = 22; blend('y', -.34 * Math.min(1, a.t * 9), e); blend('lean', .16, e); blend('hp', .26, e); blend('cl', 1, e); blend('cr', 1, e); blend('open', .35, e); blend('smile', -.7, e); blend('wide', 1.1, e); blend('ba', -.8, e); },
  /* face full of food: knocked back, one slow blink through the goo, it slides off, wiped, then a laugh */
  splat(s, a, e, cy) { const t = a.t, n = s.goo; T.tuck = 1; blend('hp', -.42 * Math.exp(-t * 7) * Math.cos(t * 16), 1); blend('lean', -.16 * Math.exp(-t * 5), 1);
    if (t < 1.75) { const bk = t > .75 && t < 1.05 || t > 1.25 && t < 1.42; T.cl = bk ? 1 : t < .5 ? 1 : .15; T.cr = t < .5 ? 1 : bk ? 1 : -.1; T.curve = 0; T.open = t < .3 ? .5 : 0; T.smile = -.55; T.wide = .75; T.bl = T.br = .1; T.gx = 0; T.gy = .05; T.pupil = .7; T.ba = -.4; POSE.spread(); if (t > .5) { hand(0, .30, .95, .45, [.6, .3, .6], [.1, -.8, -.3], .1); hand(1, .30, .95, .45, [.6, .3, .6], [.1, -.8, -.3], .1); } }
    else if (t < 2.7) { T.cl = T.cr = .95; T.smile = -.2; T.skew = Math.sin(t * 24); T.hy = .28 * Math.sin(t * 22) * C((2.5 - t) * 3); const w = Math.sin(t * 13) * .09; hand(1, .05 + w, 1.34, .52, [-.55, .8, -.1], [.1, .1, 1], .12); }
    else { JOYF(1, .7 + .2 * Math.sin(t * 17)); T.hp = -.15; POSE.belly(cy, s); }
    if (n) { const h = C(t / .09), d = Math.max(0, t - .55), sl = d * d * .10 + d * .05 + 3 * Math.max(0, d - 1.2) ** 2; n.visible = t < 2.25; n.scl = [(.35 + .75 * h) * (1 - .12 * sl), (.35 + .75 * h) * (1 + sl * .9), .4 + .6 * h]; n.pos = [0, -sl * 1.0, .02 * h + sl * .16]; if (n === s.g.eggN) { n.scl = [1, 1, 1]; n.pos = [sl * .3, -sl * .3, 0]; } if (t > 2.05 && !a.off) { a.off = 1; if (s.hw) for (let i = 0; i < 9; i++) TF.puff({ pos: [s.hw[0] + R(-.15, .15), s.hw[1] - .28, s.hw[2] + .42], vel: [R(-.7, .7), R(.2, 1.4), R(.2, 1)], size: R(.03, .06), life: .6, color: '#ffe0a0', shape: 5, grav: 8, floor: .04 }); } } },
  /* an egg on the head: look up at it, sigh, tip it off */
  egg(s, a, e, cy) { const t = a.t, n = s.goo; T.tuck = 1; blend('y', -.10 * Math.exp(-t * 6), 1); blend('sq', -.10 * Math.exp(-t * 8), 1); if (t < 1.9) { T.gy = t < .35 ? 0 : 1; T.gx = 0; T.cl = T.cr = t < .3 ? 1 : (t > 1.2 && t < 1.32) ? 1 : -.1; T.curve = 0; T.open = t < .4 ? .3 : 0; T.smile = -.6; T.wide = .72; T.bl = T.br = t < .4 ? 0 : .9; T.ba = -.5; T.hp = -.02; T.hr = 0; hand(0, .36, .80, .45, [.7, .2, .6], [.1, -.9, -.1], .1); hand(1, .36, .80, .45, [.7, .2, .6], [.1, -.9, -.1], .1); } else if (t < 2.7) { T.hr = -.5 * Math.sin(C((t - 1.9) / .7) * Math.PI); T.cl = T.cr = .5; T.smile = -.3; } else { JOYF(1, .6 + .2 * Math.sin(t * 17)); POSE.belly(cy, s); } if (n) { const h = C(t / .1), d = Math.max(0, t - 2.0); n.visible = t < 2.75; n.scl = [.5 + .5 * h, 1.5 - .5 * h + .06 * Math.sin(t * 20) * Math.exp(-t * 3), .5 + .5 * h]; n.pos = [d * 1.1, -d * d * 2.2, 0]; n.rot = [0, 0, -d * 2.4]; } },
  /* singed: soot, frizzled smoking brows, two blank blinks, a cough of smoke, then wiped clean */
  scorch(s, a, e, cy) { const t = a.t; T.tuck = 1; T.soot = t < 2.7 ? 1 : C((3.7 - t) / 1); T.burnt = T.soot; blend('hp', -.34 * Math.exp(-t * 6), 1); blend('lean', -.14 * Math.exp(-t * 4), 1); T.blush = 0;
    if (t < 1.5) { const bk = t > .55 && t < .68 || t > .95 && t < 1.08; T.cl = T.cr = bk ? 1 : -.3; T.curve = 0; T.open = 0; T.smile = -.15; T.wide = .55; T.pupil = .5; T.gx = T.gy = 0; T.bl = T.br = .9; T.ba = 0; hand(0, .36, .82, .42, [.6, .6, .5], [.1, -.6, -.6], .1); hand(1, .36, .82, .42, [.6, .6, .5], [.1, -.6, -.6], .1); }
    else if (t < 2.3) { const k = Math.max(0, Math.sin((t - 1.5) * 10)); T.open = .55 * k; T.wide = .55; T.smile = 0; T.cl = T.cr = .7 * k; T.hp = .12 * k; T.puff = 0; T.both = .8 * (1 - k); if (k > .8 && a.n < 40 && s.mw) { a.n += 8; TF.puff({ pos: [s.mw[0], s.mw[1], s.mw[2] + .06], vel: [0, .25, .7], size: .06, size2: .34, life: 1.1, color: '#4a4442', alpha: .55, shape: 0, drag: 2 }); } }
    else if (t < 3.4) { T.cl = T.cr = .9; T.hy = .2 * Math.sin(t * 20) * C((3.2 - t) * 3); const w = Math.sin(t * 14) * .10; hand(1, .05 + w, 1.40, .52, [-.55, .8, -.1], [.1, .1, 1], .12); T.smile = 0; }
    else { T.smile = .7; T.open = .2; T.bl = T.br = .5; }
    if (t < 2.7 && s.hw && Math.random() < .22) for (const q of [-1, 1]) TF.puff({ pos: [s.hw[0] + q * .15 + R(-.04, .04), s.hw[1] + .20, s.hw[2] + .36], vel: [R(-.05, .05), .5, .05], size: .025, size2: .16, life: 1, color: '#8d8782', alpha: .32, shape: 7, wind: .4 }); }
};

/* spring towards a value with a little overshoot */
const spr = (o, to, k, d, dt) => { o.v += ((to - o.x) * k - o.v * d) * dt; o.x += o.v * dt; };
const damp3 = (a, b, r, dt) => { const k = 1 - Math.exp(-r * dt); for (let i = 0; i < 3; i++) a[i] += (b[i] - a[i]) * k; };
const basisRot = (U, N, out) => { const z = V.norm(N), x = V.norm(V.cross(U, z)), y = V.cross(z, x); out[0] = Math.asin(C(-z[1], -1, 1)); out[1] = Math.atan2(z[0], z[2]); out[2] = Math.atan2(x[1], y[1]); return out; };
const mA = M.id(), mB = M.id(), mC = M.id(), mD = M.id();
const EPS = 1e-3;

const animate = (s, dt) => {
  const g = s.make(), c = s.c, S = TF.game.S, f = s.f, calm = TF.opt.motion; s.t += dt; const t = s.t; s.chewing = 0;
  const m = C(mood + c.bias * .5), bored = S01(.30, .10, m), happy = S01(.38, .72, m), hype = S01(.74, .94, m), cy = (.02 - s.by) / c.s;
  /* --- defaults from mood --- */
  T.lean = .10 + .10 * happy - .10 * bored + .012 * Math.sin(t * 1.7); T.sway = .02 * Math.sin(t * .9 + s.i); T.twist = 0; T.y = .006 * Math.sin(t * 2.1) - .05 * bored; T.sq = .008 * Math.sin(t * 2.1);
  T.hy = 0; T.hp = -.10; T.hr = .03 * Math.sin(t * .63 + s.i * 2) + (c.id === 'couple_a' ? -.05 : 0);
  T.open = hype * (.35 + .12 * Math.sin(t * 5)); T.smile = L(L(.45, -.65, bored), .95, happy) - (c.sad || 0) * .4 * (1 - happy) - (c.angry || 0) * .7 * (1 - hype); T.wide = 1 + .15 * happy - .12 * bored; T.skew = 0; T.blush = .25 + .35 * happy; T.soot = 0; T.puff = 0; T.both = 0;
  const lid = (c.relaxed || .06) * (1 - .7 * hype) + bored * .30 - .16 * hype; T.cl = T.cr = lid; T.squint = .22 * happy; T.tilt = (c.angry || 0) * (1 - hype) - (c.sad || 0) * .7 * (1 - hype); T.pupil = 1 + .10 * happy; T.curve = 0; T.bl = .45 * happy - .25 * bored; T.br = T.bl; T.ba = (c.angry || 0) * 1.4 * (1 - hype) - (c.sad || 0) * (1 - hype) - .3 * bored; T.burnt = 0; if (c.id === 'critic') T.br += .7 * (1 - bored);
  T.rate = 11; T.blow = 0; T.photo = 0; T.tuck = 0; T.both2 = 0; T.gx = T.gy = null;
  if (bored > .5) POSE.chin(cy, s, c.prop ? 0 : s.i % 2); else if (hype > .55) { if ((t * .25 + s.i * .37) % 1 < .5) POSE.fists(cy, s, 1, t); else POSE.up(cy, s, .5, t * .6); T.y += .05 * Math.abs(Math.sin(beatT * 6.2 + (s.i % 2) * .6)) * hype; } else if (c.cross) POSE.cross(cy); else if (s.i % 3 === 1 && happy < .5) POSE.fold(cy); else POSE.rest(cy, s);
  if (bored > .5) { const q = c.prop ? 0 : s.i % 2; T.hr = q ? -.20 : .20; T.hp = .02; T.sway = q ? .05 : -.05; }
  /* --- queue --- */
  if (s.next) { s.next.w -= dt; if (s.next.w <= 0) { const n = s.next; s.next = null; go(s, n.k, n.str, 0, n.o); } }
  const a = s.act; let e = 0; if (a) { a.t += dt; if (a.t >= a.d) { s.act = null; if (s.goo) { s.goo.visible = false; s.goo = null; } } else e = C(a.t / .13) * C((a.d - a.t) / .28); }
  const busy = s.act && PRI[s.act.k] > 1;
  /* --- waiting for a thrown bite: "aaah" --- */
  const want = aim > .5 && !(s.act && PRI[s.act.k] >= 4);
  if (want) { const o = mouthOpen(s.i), hot = !throwing || (near(throwing.to) === s); T.open = hot ? .06 + 1.06 * o : .15; T.smile = .35; T.wide = 1.08; T.lean = .24; T.hp = -.20; T.hr *= .3; T.sway = 0; T.y = 0; T.bl = T.br = .7; T.cl = T.cr = -.12 + (c.relaxed || 0) * .4; T.ba = 0; T.tilt = 0; POSE.rest(cy, s); }
  /* --- eating --- */
  let eating = 0, tip = null; const ml = s.meal; if (ml) { if (!ml.node) { let n = null; try { n = TF.food.make({ egg: 'friedegg', onion: 'onionrings', steak: 'steakcubes', flambe: 'sundae' }[ml.id] || ml.id); if (n && n.cook) n.cook(1, 1); } catch (x) { } if (!n) n = TF.node({ geo: once('blob', () => G.sphere(.2, 14, 8).scale(1, .4, 1)), mat: TF.mat({ color: FOODCOL[ml.id] || '#d8a860', rough: .4, coat: .4 }) }); setMeal(s, fit(n, plate(s.i), .27), true); }
    if (!busy && !want) { ml.t += dt; const u = ml.t; eating = 1; const p = plate(s.i), fp = [(p[0] - s.x) / c.s, (p[1] + .06 - s.by) / c.s, (p[2] - s.z) / c.s];
      if (u < .4) { const F = V.norm([-.12, -.55, .83]); hand(1, .12, fp[1] - F[1] * .44, fp[2] - F[2] * .44, [F[0], F[1], F[2]], [0, .83, .55], .8); T.lean = .26; T.hp = -.10; T.open = 0; } else if (u < 1.0) { hand(1, .20, 1.06, .86, [-.36, .42, -.83], [.15, .9, .4], .8); T.lean = .20; T.open = .85 * S01(.55, .8, u); T.smile = .3; T.cl = T.cr = .1; T.bl = T.br = .5; T.hp = -.06; } else { const ch = u * 12.5; T.puff = (ml.n % 2 ? 1 : -1) * 1.1; T.skew = Math.sin(ch); T.open = .05 + .045 * Math.sin(ch); T.wide = .95; s.chewing = 1; hand(1, .26, cy + .22, .60, [-.3, .2, .9], [.1, 1, 0], .8); if (ml.q === 'over') { T.smile = -.7; T.ba = -.8; T.tilt = -.4; T.cl = T.cr = .35; T.puff *= 1.2; } else { T.smile = .7; T.blush = 1.1; if (ml.q === 'perfect') { T.cl = T.cr = 1; T.curve = 1; T.hr += .09 * Math.sin(u * 5); T.bl = T.br = .6; } } }
      if (!c.prop && u < 1) hand(0, .16, cy + .06, .60, [-.2, 0, .95], DN, .3);
      if (u > .4 && !ml.took) { ml.took = 1; ml.n++; const k = 1 - ml.n / ml.of; ml.to = Math.max(.02, k) ** .55; } if (u > 2.0) { ml.t = 0; ml.took = 0; if (ml.n >= ml.of) { dropMeal(s); eating = 0; if (ml.q === 'perfect') go(s, 'love', .8); else if (ml.q === 'good') go(s, 'nod', .6); else go(s, 'aww', .5); } } }
    if (ml.node) { ml.k += (ml.to - ml.k) * Math.min(1, dt * 16); const v = ml.k; ml.node.scl = [ml.scl[0] * v, ml.scl[1] * (.5 + .5 * v), ml.scl[2] * v]; ml.node.visible = v > .12; } }
  if (s.act) ACT[s.act.k](s, s.act, e, cy);

  /* --- chatting with a neighbour --- */
  s.attT -= dt; if (s.attT <= 0) { const r = Math.random(), mate = c.mate && list.find(q => q.id === c.mate); s.attT = R(1.1, 3.2); s.att = 'act'; s.mate = null; const nb = mate && Math.abs(mate.i - s.i) === 1 ? mate : list[s.i + (r < .5 ? 1 : -1)]; if (bored > .5 && r > .45) s.att = r > .72 ? 'away' : 'down'; else if (nb && r < (mate ? .28 : .12) && !busy && hype < .5) { s.att = 'nb'; s.mate = nb; s.talk = 1; if (nb.attT > .3 && !nb.act) { nb.att = 'nb'; nb.mate = s; nb.attT = s.attT; nb.talk = 0; } } else if (r > .84) s.att = 'chef'; }
  let att = s.att; if (want || (busy && !['photo', 'laugh'].includes(s.act.k)) || toss) att = 'act'; if (s.act && s.act.k === 'cheer') att = 'chef';
  const nbm = att === 'nb' && s.mate; if (nbm && !eating && !busy) { if (s.talk) { T.open = Math.max(0, .28 + .28 * Math.sin(t * 11) + .16 * Math.sin(t * 17.3)); T.smile = Math.max(T.smile, .4); T.bl = T.br = .3 + .3 * Math.sin(t * 3); } else { T.smile = Math.max(T.smile, .5); T.hp += .04 * Math.sin(t * 6); } }
  /* --- gaze --- */
  const hx = s.x, hy = s.by + c.s * 1.5, hz = s.z + .15; let tg = att === 'chef' ? TF.cam.eye : att === 'nb' && nbm ? [s.mate.x, s.mate.by + s.mate.c.s * 1.5, s.mate.z + .1] : att === 'away' ? [hx + (s.i % 2 ? 4 : -4), 1.7, 1] : att === 'down' ? [hx * .9, 0, -1.9] : look; if (eating && ml && ml.t < .8) tg = [s.x, .1, PLATE_Z];
  const dx = tg[0] - hx, dy = tg[1] - hy, dz = tg[2] - hz, ry = -s.x * .055, yaw = C(Math.atan2(dx, Math.max(.25, dz)) - ry, -1.25, 1.25), pit = Math.atan2(-dy, Math.hypot(dx, dz));
  T.hy += yaw * (att === 'nb' ? .72 : .55); T.hp += C(pit * .42, -.25, .26); T.twist += yaw * .16;
  s.sacT -= dt; if (s.sacT <= 0) { s.sacT = R(.5, 1.7); s.sac[0] = R(-.10, .10); s.sac[1] = R(-.07, .07); }
  const sp = s.sp; if (T.gx === null) { T.gx = C((yaw - sp.hy.x - sp.twist.x) * 1.7 + s.sac[0], -1, 1); T.gy = C(-(pit * .62 - Math.min(0, sp.hp.x) * .3) * 1.05 + s.sac[1], -.85, 1); }
  /* --- blink --- */
  s.blink -= dt; if (s.blink <= 0) { s.blink = Math.random() < .18 ? .24 : R(1.8, 5.5); s.bl = .15; } if (s.bl > 0) s.bl -= dt; const bk = s.bl > 0 && T.cl > -.25 ? 1 : 0;

  /* --- ease the body --- */
  const q = calm ? .5 : 1; spr(sp.lean, T.lean, 90, 13, dt); spr(sp.sway, T.sway * q, 70, 12, dt); spr(sp.twist, T.twist, 60, 13, dt); spr(sp.y, T.y * q, 260, 22, dt); spr(sp.hy, T.hy, 95, 15, dt); spr(sp.hp, T.hp, 120, 14, dt); spr(sp.hr, T.hr * q, 80, 12, dt); spr(sp.sq, T.sq, 200, 16, dt);
  const sq = sp.sq.x; g.body.pos[1] = sp.y.x; g.body.rot[0] = sp.lean.x; g.body.rot[1] = sp.twist.x; g.body.rot[2] = -sp.sway.x; g.body.scl[0] = g.body.scl[2] = 1 - sq * .5; g.body.scl[1] = 1 + sq;
  g.head.rot[0] = sp.hp.x - sp.lean.x * .85; g.head.rot[1] = sp.hy.x; g.head.rot[2] = sp.hr.x;
  /* --- ease the face --- */
  const kf = 1 - Math.exp(-(s.chewing || want ? 30 : 17) * dt), ke = 1 - Math.exp(-26 * dt); for (const k of ['open', 'smile', 'wide', 'skew', 'blush', 'puff', 'both', 'tilt', 'pupil', 'bl', 'br', 'ba', 'squint', 'soot', 'burnt']) f[k] += (T[k] - f[k]) * (T.soot > f.soot && (k === 'soot' || k === 'burnt') ? 1 : kf); f.gx += (T.gx - f.gx) * ke; f.gy += (T.gy - f.gy) * ke; const kb = 1 - Math.exp(-38 * dt); f.cl += (Math.max(T.cl, bk) - f.cl) * kb; f.cr += (Math.max(T.cr, bk) - f.cr) * kb; if (f.cl < .5 || T.curve === 1) f.curve = T.curve;
  const fm = g.face.mat, em = g.eyes.mat; fm.p[0] = C(f.open, 0, 1.2); fm.p[1] = f.smile; fm.p[2] = f.wide; fm.p[3] = f.skew; fm.p2[0] = f.blush; fm.p2[1] = f.soot; fm.p2[2] = f.puff; fm.p2[3] = f.both;
  em.p[0] = f.gx; em.p[1] = f.gy; em.p[2] = f.cl; em.p[3] = f.cr; em.p2[0] = f.squint; em.p2[1] = f.tilt; em.p2[2] = f.pupil; em.p2[3] = f.curve; const et = g.eyes.tint; et[0] = f.bl; et[1] = f.br; et[2] = f.ba; et[3] = f.burnt;
  /* --- hat: hops off and lands again --- */
  if (g.hat) { if (s.hatT > 0) s.hatT = Math.max(0, s.hatT - dt); const u = s.hatT > 0 ? 1 - s.hatT / 1.5 : 1, fl = C(u / .62), h = Math.sin(fl * Math.PI), w = u > .62 && u < 1 ? (1 - u) / .38 : 0; g.hat.pos[1] = h * .75; g.hat.pos[2] = -h * .10; g.hat.rot[2] = (fl < 1 && u < 1 ? fl * TAU : 0) + w * .28 * Math.cos(u * 40); g.hat.rot[0] = h * .4; if (g.spin) g.spin.rot[1] += dt * (3 + 22 * happy + (s.hatT > 0 ? 30 : 0)); }

  /* --- matrices: root space, for shoulders and mouth --- */
  M.trs(g.body.pos, g.body.rot, g.body.scl, mA); M.trs(g.head.pos, g.head.rot, g.head.scl, mB); M.mul(mA, mB, mC); M.trs(g.root.pos, g.root.rot, g.root.scl, mD);
  const mouthL = M.point(mC, [0, g.skull.pos[1] + MY - .055 * f.open, g.skull.pos[2] + .375]); s.mw = M.point(mD, mouthL).slice(0, 3); s.hw = M.point(mD, M.point(mC, [0, g.skull.pos[1], 0])).slice(0, 3);

  /* --- things in hand --- */
  const Rr = T.arm[1], Lr = T.arm[0], free = c.prop && !eating && !T.tuck && !T.both2 && !want, P = g.prop; let rest = !free;
  if (P) { const pp = T.pp, pu = T.pu, pn = T.pn; const set = (o, x, y, z) => { o[0] = x; o[1] = y; o[2] = z; };
    if (c.prop === 'camera') { if (T.photo) { for (const j of [0, 1]) hand(j, .15, mouthL[1] + .10, mouthL[2] + .14, [-.35, .8, .25], [.75, -.2, .6], .7); set(pp, .02, mouthL[1] + .17, mouthL[2] + .13); set(pu, 0, 1, 0); set(pn, 0, -.12, 1); rest = false; } else { const q = M.point(mA, [0, .73, .36 * (.74 * (.6 + .4 * c.bw))]); set(pp, q[0], q[1], q[2] + .06); set(pu, 0, 1, .1); set(pn, 0, -.1, 1); rest = false; } }
    else if (rest) { set(pp, .42, cy + .03, .62); if (c.prop === 'stick' || c.prop === 'horn') { set(pu, .5, 0, 1); set(pn, 0, 1, 0); if (c.prop === 'horn') { set(pu, 0, 1, 0); set(pn, .5, 0, 1); } } else { set(pu, .2, 0, -1); set(pn, 0, 1, 0); } }
    else if (c.prop === 'phone') { const film = T.photo || happy > .35; if (!s.act || T.photo) hand(1, film ? .16 : .24, film ? 1.10 : .84, film ? .62 : .50, [-.12, .9, .25], [.15, -.2, 1], .75); set(pp, Rr.h[0] - .015, Rr.h[1] + .15, Rr.h[2] + .035); set(pu, 0, 1, film ? -.10 : -.35); set(pn, -.1, film ? -.12 : -.35, 1); }
    else if (c.prop === 'note') { if (!s.act) { hand(0, .16, .78, .50, [-.35, .3, .8], [.1, -.9, .1], .5); hand(1, .06 + .03 * Math.sin(t * 9), .86 + .015 * Math.sin(t * 14), .50, [-.6, -.35, .5], [.2, .8, .3], .9); } set(pp, Lr.h[0] + .06, Lr.h[1] + .06, Lr.h[2] + .10); set(pu, 0, .55, .8); set(pn, 0, .8, -.55); }
    else if (c.prop === 'fan') { const w = Math.sin(t * (4 + 5 * happy)); if (!s.act) hand(1, .36, .90, .40, [-.1, .9, .3], [.7, 0, .7], .9); set(pp, Rr.h[0], Rr.h[1] + .07, Rr.h[2] + .03); set(pu, -.35 + .3 * w, 1, .1); set(pn, .3 * w, 0, 1); }
    else if (c.prop === 'stick') { const w = Math.sin(beatT * 6.2); if (!s.act && hype < .55) hand(1, .38 + .07 * w, 1.08 + .10 * happy, .38, [-.1, .9, .3], [.7, 0, .7], .95); set(pp, Rr.h[0], Rr.h[1] + .06, Rr.h[2] + .03); set(pu, .35 * w, 1, .12); set(pn, 0, 0, 1); }
    else if (c.prop === 'horn') { if (T.blow > .3) { set(pp, mouthL[0], mouthL[1] + .01, mouthL[2] + .02); set(pu, 0, 1, 0); set(pn, .08 * Math.sin(t * 20), .12, 1); } else { set(pp, Rr.h[0], Rr.h[1] + .05, Rr.h[2]); set(pu, 0, 1, 0); set(pn, .2, .5, .8); } }
    if (!s.pv) s.pv = [pp.slice(), pu.slice(), pn.slice()]; damp3(s.pv[0], pp, T.blow > .3 ? 25 : 13, dt); damp3(s.pv[1], pu, 13, dt); damp3(s.pv[2], pn, 13, dt); P.pos[0] = s.pv[0][0]; P.pos[1] = s.pv[0][1]; P.pos[2] = s.pv[0][2]; basisRot(s.pv[1], s.pv[2], P.rot); s.pw = M.point(mD, [P.pos[0] - .03, P.pos[1] + (c.prop === 'phone' ? .13 : 0), P.pos[2] + .12]).slice(0, 3); }

  /* --- arms: two-bone reach, drawn as one bendy tube --- */
  for (const j of [0, 1]) { const A = g.arm[j], q = T.arm[j], sd = A.s, U = .345; if (q.h[1] > 1.02 && Math.abs(q.h[0]) < .24 && q.h[1] < 1.6) q.h[2] = Math.max(q.h[2], mouthL[2] + .09); damp3(A.h, q.h, T.rate, dt); damp3(A.f, q.f, T.rate, dt); damp3(A.b, q.b, T.rate, dt); A.curl += (q.c - A.curl) * Math.min(1, dt * 12);
    const sh = M.point(mA, [sd * (.262 * c.bw + .005), .895, .0]); let hx2 = A.h[0] - sh[0], hy2 = A.h[1] - sh[1], hz2 = A.h[2] - sh[2]; let d = Math.hypot(hx2, hy2, hz2) || EPS; const mx = U * 2.8; if (d > mx) { const k = mx / d; hx2 *= k; hy2 *= k; hz2 *= k; d = mx; }
    const up = C((A.h[1] - .95) * 3), h0 = sd * L(.55, 1, up), h1 = L(-.85, -.35, up), h2 = L(-.12, -.05, up), dt0 = (h0 * hx2 + h1 * hy2 + h2 * hz2) / (d * d); let ex = h0 - hx2 * dt0, ey = h1 - hy2 * dt0, ez = h2 - hz2 * dt0; const el = Math.hypot(ex, ey, ez) || 1, b = Math.max(.05, Math.sqrt(Math.max(0, U * U - d * d * .25))); ex = hx2 * .5 + ex / el * b; ey = hy2 * .5 + ey / el * b; ez = hz2 * .5 + ez / el * b;
    A.n.pos[0] = sh[0]; A.n.pos[1] = sh[1]; A.n.pos[2] = sh[2]; const F = V.norm(A.f), rf = Math.abs(F[1]) < .9 ? [0, 1, 0] : [0, 0, 1], k = V.dot(rf, F), r0 = V.norm([rf[0] - F[0] * k, rf[1] - F[1] * k, rf[2] - F[2] * k]), q0 = V.cross(F, r0), p = A.m.p, p2 = A.m.p2; p[0] = hx2; p[1] = hy2; p[2] = hz2; p[3] = A.curl; p2[0] = ex; p2[1] = ey; p2[2] = ez; p2[3] = Math.atan2(V.dot(A.b, q0), V.dot(A.b, r0)); const tn = A.n.tint; tn[0] = F[0]; tn[1] = F[1]; tn[2] = F[2];
    if (j && eating) { const Hh = [sh[0] + hx2, sh[1] + hy2, sh[2] + hz2], cp = g.chop; cp.visible = true; cp.pos[0] = Hh[0]; cp.pos[1] = Hh[1]; cp.pos[2] = Hh[2]; basisRot(A.b, F, cp.rot); tip = [Hh[0] + F[0] * .47, Hh[1] + F[1] * .47 - .03, Hh[2] + F[2] * .47]; } }
  if (!eating) g.chop.visible = false; const bt = eating && ml && ml.t > .4 && ml.t < 1.02 && tip; g.bite.visible = !!bt; if (bt) { g.bite.pos[0] = tip[0]; g.bite.pos[1] = tip[1]; g.bite.pos[2] = tip[2]; TF.setColor(g.bite.mat, FOODCOL[ml.id] || '#d8a860'); }

  /* --- bubbles --- */
  if (s.sayT > 0) s.sayT -= dt; const wantB = s.sayT > 0 ? (s.mute ? null : ['say', s.sayS]) : s.wantId ? ['want', s.wantId] : null, B = g.bub; if (wantB || (B && B.k > .01)) { const bb = B || bubble(g); if (wantB && (!bb.cur || bb.cur[0] !== wantB[0] || bb.cur[1] !== wantB[1])) { if (bb.k < .05 || !bb.cur) drawBubble(g, wantB[0], wantB[1]); else bb.k = Math.max(0, bb.k - dt * 14); } else bb.k = C(bb.k + (wantB ? dt * 5 : -dt * 8)); const k = wantB ? TF.ease.back(bb.k) : bb.k, flat = TF.gl.h <= 480 && TF.gl.w > TF.gl.h, z = Math.max(.001, k * (flat ? TF.opt.bigText ? 1.15 : .95 : TF.opt.bigText ? TF.GRILL.fx > .95 ? 1.5 : Math.min(1.5, 7.4 * TF.GRILL.fx / Math.max(3, list.length) + .3) : 1.22)); bb.n.visible = bb.k > .01; bb.n.scl = [z, z, z]; const y = (flat ? .06 : s.top + sp.y.x) + .24 * z + .02 * Math.sin(t * 3), E = TF.cam.eye; bb.n.pos = [s.x + (bb.cur && bb.cur[0] === 'say' ? -s.x * .03 : 0), y, flat ? s.z + .98 : s.z + .30]; bb.n.rot = [-Math.atan2(E[1] - y, E[2] - s.z), 0, 0]; }
};

/* a guest's mouth opens and closes on a 1.6 s cycle, each seat offset, so a throw has a right moment */
const mouthOpen = i => { const S = TF.game.S, ph = ((S ? S.t : T0) / 1.6 + i * .37) % 1; return S01(-.30, .55, Math.sin(ph * TAU)); };

/* =====================================================================================================
   PUBLIC
   ===================================================================================================== */
const types = CAST.map(c => ({ id: c.id, name: c.name, likes: c.likes.slice(), line: c.line }));
types.forEach(t => Object.defineProperty(types, t.id, { value: t }));      // types.kid works as well as types[0]
TF.guests = {
  list, root, types, type: id => types.find(t => t.id === id) || null,
  count: () => list.length,
  /* 1-7 archetype ids (repeats and unknown ids are fine) */
  seat(party) { const cs = resolve((party && party.length ? party : ['kid', 'granny', 'businessman', 'influencer', 'uncle']).slice(0, 7)), X = xs(cs.length); place(cs, cs.map((_, i) => [X[i], SEAT_Z])); return list; },
  /* n different guests; the couple always comes together */
  randomParty(rng = Math.random, n = 5) { n = C(n, 1, 7); const pool = CAST.map(c => c.id), out = []; while (out.length < n && pool.length) { const id = pool.splice(Math.floor(rng() * pool.length), 1)[0], m = BY[id].mate; if (m && pool.includes(m)) { if (out.length + 2 > n) { pool.splice(pool.indexOf(m), 1); continue; } pool.splice(pool.indexOf(m), 1); out.push('couple_a', 'couple_b'); } else out.push(id); } return out; },
  plate,
  mouth(i) { const s = wrap(i); return s ? (s.mw ? s.mw.slice() : s.mouthBase()) : [0, .9, -2.62]; },
  mouthOpen(i) { const s = wrap(i); return s ? mouthOpen(s.i) : 0; },
  hungriest() { let b = 0; list.forEach((s, i) => { if (s.hunger > list[b].hunger + 1e-6) b = i; }); if (list[b]) list[b].hunger -= .3; return b; },
  serve(i, id, q, node) { const s = wrap(i); if (!s) { if (node) node.remove(); return; } s.hunger = Math.max(-1, s.hunger - .35); if (TF.simming) { if (node) node.remove(); return; } dropMeal(s); s.meal = { id, q, t: -.25, n: 0, of: 3, node: null, k: 1, to: 1, scl: [1, 1, 1] }; if (node) { TF.toWorld(node); setMeal(s, node, true); } if (q === 'perfect' && !(s.act && PRI[s.act.k] > 3)) go(s, s.c.likes.includes(id) ? 'cheer' : 'clap', .5); if (s.wantId === id) s.wantId = null; },
  react(i, kind, strength = .6, o = {}) { if (TF.simming || !list.length) return; const l = i === 'all' || i === undefined || i === null ? list : [wrap(i)]; const spread = l.length > 1 ? .28 : 0; for (const s of l) { if (kind === 'splat' || kind === 'egg') { if (s.act && ['splat', 'egg'].includes(s.act.k) && s.act.t < 1) continue; const eg = kind === 'egg' || o.head; splat(s, o.food || (o.id) || 'egg', eg); if (s.act) s.act = null; go(s, eg ? 'egg' : 'splat', strength); if (!eg) s.hatT = 1.5; for (const q of list) if (q !== s && Math.abs(q.i - s.i) <= 2) go(q, q.c.id === 'critic' ? 'palm' : 'laugh', .8, R(.25, .6)); } else if (kind === 'scorch') { if (s.act && s.act.k === 'scorch') continue; s.act = null; go(s, 'scorch', strength); s.hatT = 1.5; for (const q of list) if (q !== s && Math.abs(q.i - s.i) <= 2) go(q, Math.random() < .5 ? 'gasp' : 'laugh', .8, R(.3, .8)); } else if (kind === 'wave') go(s, 'wave', 1, .02 + s.i * .13); else go(s, kind, strength, spread ? R(0, spread) : 0, o); } },
  want(i, id) { const s = wrap(i); if (s) s.wantId = id || null; },
  say(i, text, sec = 1.8) { const s = wrap(i); if (!s || TF.simming) return; s.sayS = String(text); const q = TF.ui && TF.ui.talk ? TF.ui.talk(s.i, s.sayS, sec) : 0; s.mute = !!q; s.sayT = q || sec; },
  /* where a line of speech belongs, for the HUD: above the head, or on the counter in front of the guest */
  hold(i, dt) { const s = wrap(i); if (s && s.sayT > 0) s.sayT += dt; },
  tip(i, low) { const s = wrap(i); return !s ? [0, 1, -2.6] : low ? [s.x, .3, s.z + .98] : [s.x, s.top, s.z + .3]; },
  wave() { TF.guests.react('all', 'wave', 1); },
  /* screenshots: eight at a time in a row (page 0 or 1), or one face up close */
  lineup(page) { const l = page === undefined ? CAST : CAST.slice(page * 8, page * 8 + 8), pos = l.map((_, i) => page === undefined ? [((i % 8) - 3.5) * 1.0, i < 8 ? SEAT_Z : SEAT_Z - 1.1] : [(i - 3.5) * 1.05, SEAT_Z]); place(l, pos); if (page === undefined) list.forEach((s, i) => { if (i >= 8) { s.by += 1.0; s.top += 1; } }); return list; },
  closeup(i, dist = 1.7) { const s = wrap(i), y = s.by + s.c.s * 1.42; TF.cam.shot({ eye: [s.x, y + dist * .20, s.z + .35 + dist], at: [s.x, y, s.z], fov: 38 }, 99, .001); }
};

/* =====================================================================================================
   THE AUDIENCE REACTS BY ITSELF
   ===================================================================================================== */
const live = () => !TF.simming && list.length;
TF.on('land', d => { if (!live() || d.quiet) return; celebrate(d.big * (d.stale === undefined ? 1 : .4 + .6 * d.stale), d.id); if (d.combo >= 6 && d.combo % 4 === 2 && !d.beat) TF.guests.wave(); if (d.stale !== undefined && d.stale < .3 && Math.random() < .5) go(TF.pick(list), 'aww', .4, .2); });
TF.on('fail', d => { if (!live()) return; const at = d.at || [0, 0, 0], n = near(at), messy = /splat|egg|goo|drop|spill/.test(d.kind || ''), hot = /fire|burn|scorch|flame/.test(d.kind || ''); let hit = null;
  if (hot && Math.random() < .65) { hit = n; TF.guests.react(n.i, 'scorch', 1); } else if (/splat|egg/.test(d.kind || '') && Math.random() < .5) { hit = n; setTimeout2(.28, () => TF.guests.react(n.i, d.id === 'egg' && Math.random() < .55 ? 'egg' : 'splat', 1, { food: d.id })); } else if (messy && Math.random() < .35) { hit = n; go(n, 'dodge', .8); }
  for (const s of list) { if (s === hit) continue; const r = Math.random(); go(s, s.c.id === 'critic' || s.c.id === 'chefrival' ? (r < .6 ? 'palm' : 'laugh') : r < .5 ? 'laugh' : r < .85 ? 'gasp' : 'aww', .7, R(.05, .4)); } });
TF.on('burn', d => { if (!live()) return; const p = d.d ? d.d.x : 0; for (const s of list) go(s, Math.abs(s.x - p) < 1.9 ? 'cough' : Math.random() < .5 ? 'cough' : 'gasp', .7, R(0, .5)); });
TF.on('plate', d => { if (!live()) return; const s = wrap(d.guest || 0), m = s && s.meal; if (m && !m.node && (d.share || 1) < .35) { s.meal = null; return; } /* thrown straight into the mouth */ if (m && !m.node && d.d && d.d.food && d.d.food !== d.d.node) { setMeal(s, fit(copy(d.d.food), plate(s.i), .31 * Math.sqrt(C(d.share || 1, .4, 1))), true); } });
TF.on('throw', d => { if (live() && d.to && d.to[2] < -1.8) { throwing = { t: 0, T: .62, from: d.from, to: d.to }; aim = Math.max(aim, .9); } });
TF.on('toss', d => { if (live() && d.node && (d.H || 1) > 1.1) toss = { node: d.node, t: d.T || 1 }; });
TF.on('kiai', d => { if (live() && d.on) all('wow', 1, .2); });
TF.on('combo', () => { if (live()) { all('cheer', 1, .2); TF.guests.wave(); } });
TF.on('comboLost', d => { if (live() && d.combo > 3) for (const s of list) if (Math.random() < .5) go(s, 'aww', .6, R(.6, 1)); });
TF.on('dishLate', d => { if (live() && d.d) go(near([d.d.x, 0, 0]), 'gasp', .4); });
TF.on('requestDone', d => { if (live() && d.guest !== undefined) go(wrap(d.guest), 'love', 1); });
TF.on('requestFail', d => { if (live() && d.guest !== undefined) go(wrap(d.guest), 'aww', 1); });
TF.on('phase', d => { if (!live()) return; if (d.phase === 'dessert') all('cheer', .9); if (d.phase === 'nodessert') all('aww', .8); if (d.phase === 'over') { const k = mood > .55 ? 'cheer' : mood > .28 ? 'clap' : 'aww'; list.forEach(s => { s.act = null; go(s, k, 1, R(0, .3)); }); } });
/* tiny timers on the frame clock (so capture tests stay in step) */
const timers = []; const setTimeout2 = (t, f) => timers.push({ t, f });

TF.mod({ name: 'guests',
  init() { if (!TF.game.S) TF.root.add(root);
    /* anyone who lights a big flame gets a crowd that leans back with glowing faces */
    const fx = TF.fx, fire = fx && fx.fire; if (fire) fx.fire = function (p, o) { const pw = (o && o.power) || 1; if (!TF.simming && list.length && p && pw >= .9 && fireCool <= 0 && Math.abs(p[0]) < 4 && Math.abs(p[2]) < 2.2) { fireCool = 1.1; for (const s of list) { const d = Math.abs(s.x - p[0]); if (d < 1.2 + pw * 1.4) go(s, 'wow', C(.4 + pw * .3), .03 + d * .05, { fire: true }); } } return fire.apply(this, arguments); }; },
  shiftStart(S) { timers.length = 0; TF.guests.seat(S.level.party); },
  update(dt) { for (const s of list) if (s.hunger < 1) s.hunger = Math.min(1, s.hunger + dt * .015); },
  frame(dt) { if (!list.length) return; if (platesFor !== list) { platesFor = list; setPlates(); } if (TF.game.paused) return; dt = Math.min(dt, .05); const S = TF.game.S, kt = S && S.kiaiT > 0 ? .6 : 1; dt *= kt; T0 += dt; fireCool -= dt; sayCool -= dt; for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt) <= 0) { const f = timers[i].f; timers.splice(i, 1); f(); }
    const target = S ? (S.noMeter ? .62 : S.meter / 100) : .6; mood = TF.damp(mood, target, 1.6, dt); beatT += dt * (.8 + .5 * mood);
    const rt = TF.game.reticles; if (rt && rt.length && rt[0].pos && rt[0].pos[2] < -1.8) aim = .95; else aim = Math.max(0, aim - dt * 2.2);
    let to = S ? TF.hand.pos : [Math.sin(T0 * .5) * 1.5, .6, 2]; if (toss) { toss.t -= dt; if (toss.t <= 0 || !toss.node.parent) toss = null; else to = toss.node.worldPos(); } if (throwing) { throwing.t += dt; const u = C(throwing.t / throwing.T); to = V.lerp(throwing.from, throwing.to, u); to[1] += .5 * Math.sin(u * Math.PI); if (throwing.t > throwing.T + .1) throwing = null; else aim = Math.max(aim, .7); }
    damp3(look, to, 12, dt); for (const s of list) { try { animate(s, dt); } catch (e) { TF.err(e, 'guest ' + s.id); } } }
});
})();

