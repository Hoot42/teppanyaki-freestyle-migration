/* TeppanYaki: Freestyle — ONION in three acts.
   1 PREP   chop with fast strokes, catch the swinging rings into a tower (push or bail: every extra ring is smaller and can topple it),
            pour oil (hold & release), light the fuse (timed press) -> VOLCANO.
   2 COOK   the tower glows and smokes on the grill.
   3 SERVE  the ONION TRAIN: the tower unfurls into a train, push it along the rails to a guest. Too fast and it derails. */
(() => {
'use strict';
const TF = window.TF, Geo = TF.geo, C = TF.clamp, L = TF.lerp, E = TF.ease, TAU = Math.PI * 2, K = TF.r_kit;

/* ---------- looks ---------- */
/* red onion flesh. uP: x doneness 0..1.8, y heat glow, z cut-face mode (1 = concentric rings on slab faces) */
TF.pattern('onion_flesh', `float c=uP.x;float n=fbm(vO*5.+vI.r*3.);
 vec3 raw=vec3(.63,.56,.57),pur=vec3(.17,.012,.075);float rad=length(vO.yz);float ln;
 if(uP.z>.5){float face=1.-vC.a;float rr=rad*(1.+.05*sin(atan(vO.y,vO.z)*3.));ln=smoothstep(.55,.97,abs(sin(rr*44.+n*.7)));float k=vO.z/sqrt(max(.012,.2-vO.y*vO.y));float mer=.5+.5*sin(k*24.+n*4.);vec3 skin=mix(pur,vec3(.36,.05,.15),mer*.55);skin=mix(skin,vec3(.62,.45,.38),smoothstep(.30,.45,abs(vO.y))*.7);
  s.alb=mix(skin,mix(raw,pur*1.25,ln*.8),face);s.alb=mix(s.alb,vec3(.50,.55,.22),face*smoothstep(.09,.0,rad)*.7);}
 else{float a=atan(vO.z,vO.x);ln=.5+.5*sin(vO.y*170.+n*6.);float st=vnoise(vec3(a*18.,vO.y*3.,vI.r*7.));float o=smoothstep(.25,.75,vC.r);s.alb=mix(raw,mix(pur,vec3(.40,.07,.19),st*.75),o);s.alb=mix(s.alb,raw,o*smoothstep(.085,.12,vO.y)*.8);s.alb*=1.-.14*ln;s.alb*=mix(.32,1.,smoothstep(.0,.035,vO.y));}
 float g=smoothstep(.15,1.,c+(n-.5)*.35);s.alb=mix(s.alb,vec3(.55,.31,.085),g*.85);
 float edge=uP.z>.5?0.:smoothstep(.035,.0,min(vO.y,abs(vC.a-vO.y)));
 float ch=smoothstep(.55,1.25,c*.8+(n-.5)*.9+edge*.35);s.alb=mix(s.alb,vec3(.20,.065,.014),ch*.8);
 s.alb=mix(s.alb,vec3(.022,.016,.012),smoothstep(1.15,1.75,c+(n-.5)*.4)*.96);
 s.N=bump(s.N,ln*.25+n*.6,.03);s.rough=mix(.24,.42,g);s.coat=.75*(1.-smoothstep(1.1,1.6,c));s.sss=.65*(1.-ch*.6);s.ao=1.;
 float h=uP.y;s.emit+=vec3(1.,.34,.06)*h*(.35+.5*n)*(uP.z>.5?0.:1.);`);
/* the molten heart of the volcano. uP.x = power */
TF.pattern('onion_lava', `vec2 q=vO.xz*5.;float t=uTime;float a=fbm(vec3(q+vec2(t*.3,-t*.22),t*.5));float b=vnoise(vec3(q*2.+a*4.,t*.9));float v=smoothstep(.28,.72,a*.75+b*.4);
 s.alb=vec3(.05,.01,.0);s.rough=.5;s.emit=mix(vec3(1.5,.16,.02),vec3(3.6,1.7,.35),v)*uP.x*(.85+.3*sin(t*9.+a*6.));`);

const cache = {}, once = (id, f) => cache[id] || (cache[id] = f());
const RAD = [.44, .385, .33, .278, .228, .182, .14], RH = .125, N0 = 4, NMAX = 7;
/* one cone-shaped onion ring, bottom on y=0 */
const ringGeo = i => once('r' + i, () => { const R = RAD[i], r2 = R - .022, w = .062, h = RH, c = [[R - w, .012], [R - w * .5, 0], [R - .012, .012], [R, .035], [r2 + .012, h - .03], [r2, h - .008], [r2 - w * .5, h], [r2 - w, h - .012], [r2 - w - .004, h - .035], [R - w - .004, .035]]; c.push(c[0]);
  const g = Geo.lathe(c, 30); g.warp((p, n) => { const a = Math.atan2(p[2], p[0]), k = .012 * Math.sin(a * 3 + i * 2) + .007 * Math.sin(a * 5 + i); return [p[0] * (1 + k), p[1] + .006 * Math.sin(a * 2 + i), p[2] * (1 + k)]; }); g.color((p, nn) => p[0] * nn[0] + p[2] * nn[2] > .25 * Math.hypot(p[0], p[2]) ? '#ffffff' : '#000000'); g.ao(h); return g; });
const SLABS = 5, OR = .43, cutX = j => -OR + 2 * OR * (j / SLABS);
const slabGeo = j => once('s' + j, () => { const a = cutX(j), b = cutX(j + 1), m = (a + b) / 2, rr = x => Math.sqrt(Math.max(0, OR * OR - x * x)) * 1.04, body = [], q = 6; for (let i = 0; i <= q; i++) { const x = L(a, b, i / q); body.push([rr(x), x - m]); } const g = Geo.lathe(body, 28); g.ao(1); for (const [x, s] of [[a, -1], [b, 1]]) { const r = rr(x); if (r > .02) { const f = Geo.lathe(s > 0 ? [[r, 0], [r * .5, .001], [0, .001]] : [[0, -.001], [r * .5, -.001], [r, 0]], 28, true); f.each(k => { f.n[k] = 0; f.n[k + 1] = s; f.n[k + 2] = 0; }); f.fixWinding(); f.ao(0); g.add(f.move(0, x - m, 0)); } } g.rotZ(-Math.PI / 2); return g; });
const lavaGeo = () => once('lava', () => Geo.lathe([[1, 0], [.7, .12], [.35, .2], [0, .23]], 20));
const eyes = () => { const w = once('eW', () => TF.mat({ color: '#fffaf0', rough: .1, coat: 1 })), b = once('eB', () => TF.mat({ color: '#15100e', rough: .08, coat: 1 })), s = once('eS', () => Geo.sphere(1, 14, 10)); const eg = once('eyeWG', () => Geo.sphere(.062, 14, 10).move(-.075, 0, 0).add(Geo.sphere(.062, 14, 10).move(.075, 0, 0))), pg = once('eyeBG', () => Geo.sphere(.032, 12, 8).move(-.07, 0, .042).add(Geo.sphere(.032, 12, 8).move(.07, 0, .042))); return TF.node({ name: 'eyes', kids: [TF.node({ geo: eg, mat: w }), TF.node({ geo: pg, mat: b })] }); };

/* ---------- the tower ---------- */
class Tower {
  constructor() { this.mat = TF.mat({ pat: 'onion_flesh', rough: .3, sss: .6, coat: .7 }); this.lavaM = TF.mat({ pat: 'onion_lava' }); this.node = TF.node({ name: 'onionTower' }); this.rings = []; this.off = [0, 0]; this.qs = []; this.sw = 0; this.sv = 0; this.t = 0; this.heat = 0; this.lava = 0; this.lavaN = TF.node({ geo: lavaGeo(), mat: this.lavaM, scale: .1, shadow: false }); this.lavaN.visible = false; this.node.add(this.lavaN); this.node.cook = (a, b) => { this.mat.p[0] = Math.max(a, b); }; this.puffT = 0; this.lean = 0; }
  ring(i) { return TF.node({ name: 'ring' + i, geo: ringGeo(i), mat: this.mat, tint: [.94 + .06 * ((i * 7) % 3) / 2, 1, 1, 1] }); }
  get h() { return this.rings.length * RH * .93; }
  put(n, dx, dz, q) { const y = this.h; this.node.add(n); n.rot = [0, n.rot[1], 0]; n.base = [dx, y, dz]; n.pos = n.base.slice(); this.rings.push(n); this.qs.push(q); this.lean += dx; this.kick(1.2 + Math.abs(dx) * 14); }
  kick(v) { this.sv += v * (Math.random() < .5 ? -1 : 1); }
  /* 0..1: how good the stack is. Height counts too */
  get quality() { const s = this.qs.reduce((a, q) => a + (q === 'perfect' ? 1 : q === 'good' ? .72 : .4), 0); return C(s / Math.max(N0, this.qs.length) * (.86 + .05 * Math.max(0, this.qs.length - N0))); }
  get wobbly() { return C(1 - this.quality); }
  top() { return this.node.worldPos([0, this.h, 0]); }
  tick(dt) { this.t += dt; this.sv += (-this.sw * 160 - this.sv * 5) * dt; this.sw += this.sv * dt; const idle = .02 * this.wobbly * Math.sin(this.t * 4.3) + this.sw * .028; if (!this.free) this.rings.forEach((r, i) => { const k = i * i * .55 + i * .5; r.pos[0] = r.base[0] + idle * k; r.pos[1] = r.base[1]; r.rot[2] = -idle * 1.3 * i * .4 - r.base[0] * .35; }); const p = this.mat.p; p[1] = TF.damp(p[1], this.heat, 4, dt); this.lavaM.p[0] = TF.damp(this.lavaM.p[0], this.lava, 5, dt); const v = this.lava > .01; this.lavaN.visible = v && !this.free; if (v && !this.free && this.rings.length) { const l = this.rings[this.rings.length - 1], r = RAD[l.idx] - .095; this.lavaN.pos = [l.pos[0], this.h - .055, l.pos[2]]; this.lavaN.scl = [r, r * .8, r]; } }
}

/* ---------- the swinging ring: press as it crosses the stack ---------- */
class Swing extends TF.Verb {
  get park() { return [this.at[0], this.at[1], this.r + .55]; }
  start() { const D = TF.game.D(), as = TF.opt.assist; this.win = (this.win || .14) * D.win * (as ? 1.35 : 1); this.per = (this.per || 1.7) * D.ring * (as ? 1.15 : 1); this.amp = this.amp || .85; this.dir = this.dir || 1; this.p0 = this.node.pos.slice(); this.r = this.r || .4; }
  /* seconds from the nearest crossing (negative = early) */
  err() { const h = this.per / 2, a = this.t - h / 2; return a - Math.max(0, Math.round(a / h)) * h; }
  update(dt) { this.t += dt; const w = TAU / this.per, x = -this.dir * this.amp * Math.cos(this.t * w), v = this.dir * this.amp * w * Math.sin(this.t * w), k = TF.smooth(0, Math.min(.2, this.per * .13), this.t), T = [this.at[0] + x, this.y + .05 * Math.cos(this.t * w * 2), this.at[1]], n = this.node; n.pos = TF.v.lerp(this.p0, T, k); n.rot = [.05, n.rot[1] + dt * 2.2, -v * .09]; this.v = v;
    const e = this.err(), now = Math.abs(e) <= this.win, c = now ? TF.pal.ready : TF.pal.gold, y = this.y - .12; TF.marks.ring(this.at[0], this.at[1], this.r, { color: c, width: now ? .075 : .04, y, dash: now ? 0 : 14, spin: this.t }); TF.marks.disc(n.pos[0], n.pos[2], this.r * .8, { color: '#000', alpha: .3 });
    const u = C(1 - Math.abs(e) / (this.per / 4)); TF.marks.ring(this.at[0], this.at[1], this.r + (1 - u) * .8, { color: c, width: .03, y, alpha: .25 + .6 * u }); TF.marks.seg([this.at[0] - this.amp, this.at[1]], [this.at[0] + this.amp, this.at[1]], { color: '#ffffff', alpha: .18, width: .018 });
    if (this.t > this.per * 2.6) this.finish({ ok: false, why: 'slow', off: x }); }
  on(ty, d) { if (TF.input.thumb && d && d.src === 'ptr') { if (!TF.thumb.tapped(this, ty, () => Math.abs(this.err() - TF.input.lag) <= this.win, .1, d)) return; } else if (ty !== 'down' || this.t < .1) return; const e = TF.input.due(this.err()), a = Math.abs(e); this.finish(a <= this.win ? { ok: true, q: a <= .055 ? 'perfect' : a <= .1 ? 'good' : 'ok', off: this.v * e * .5, err: e } : { ok: false, off: this.node.pos[0] - this.at[0], err: e, why: 'off' }); }
  bot(b) { if (this.bt === undefined) this.bt = this.per / 4 + (b.lag > .3 ? this.per / 2 : 0) + b.err(.05); if (this.t >= this.bt && !this.bd) { this.bd = 1; b.click(); } }
}

/* smooth a polyline (Chaikin) */
const chaikin = (p, n) => { for (; n > 0; n--) { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(p[p.length - 1]); p = o; } return p; };
/* arc-length lookup: at(s) -> [x, z, heading] */
const rail = p => { const a = [0]; for (let i = 1; i < p.length; i++) a.push(a[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const len = a[a.length - 1]; return { len, at(s) { s = C(s, 0, len); let i = 0; while (i < a.length - 2 && a[i + 1] < s) i++; const u = (s - a[i]) / Math.max(1e-6, a[i + 1] - a[i]), P = p[i], Q = p[i + 1]; return [L(P[0], Q[0], u), L(P[1], Q[1], u), Math.atan2(Q[0] - P[0], Q[1] - P[1])]; } }; };
/* a kerb of lane from the slot, round the front of the grill, up through a gap between the cooking slots to the guest */
const lane = (d, g) => { const p = TF.guests.plate(g), Z = TF.SLOTS, gaps = [(Z[0][0] + Z[1][0]) / 2, 0, (Z[2][0] + Z[3][0]) / 2].concat(TF.GRILL.fx > .95 ? [-3.0, 3.0] : []), sx = d.x, gx = gaps.reduce((b, x) => Math.abs(x - p[0]) + .12 * Math.abs(x - sx) < Math.abs(b - p[0]) + .12 * Math.abs(b - sx) ? x : b), s = Math.sign(gx - sx) || 1; return chaikin([[sx, d.z], [sx + s * .05, -.05], [sx + s * .25, .62], [(sx + gx) / 2, .3 + .5 * Math.min(1, Math.abs(gx - sx) / 2)], [gx - s * .1, .62], [gx, -.1], [gx, -.95], [L(gx, p[0], .8), -1.42]], 3); };

const SLIP = ['Slipped!', 'Rolling away!', 'Come back!', 'Freedom!'];
/* a ring escapes: rolls away on its edge */
const rollAway = (k, n) => { TF.toWorld(n); const s = n.pos[0] >= 0 ? 1 : -1; K.scene(k, function* (add) { add(n); const a = n.pos.slice(); yield k.anim(.28, u => { n.pos = [a[0] + s * .3 * u, L(a[1], .3, u * u), a[2] + .25 * u]; n.rot = [0, 0, s * Math.PI / 2 * u]; }, t => t); K.sfx('tap', { pitch: .8 }); const b = n.pos.slice(); yield k.wait(1.2, u => { n.pos = [b[0] + s * u * 3.4, .32 + Math.abs(Math.sin(u * 9)) * .1 * (1 - u), b[2] + .12 * Math.sin(u * 7)]; n.rot = [0, Math.sin(u * 7) * .3, s * Math.PI / 2]; n.rot[1] = u * 1.1 * s; if (u > .85) n.pos[1] -= (u - .85) * 9; }); }); };
/* everything flies apart */
const scatter = (k, list, pow, o = {}) => list.forEach((n, i) => { TF.toWorld(n); const a = i * 2.4 + .6, f = K.fling(n, [Math.cos(a) * pow * TF.rand(.6, 1.2), TF.rand(2.4, 4.6), Math.sin(a) * pow * .6 + .6], [TF.rand(-9, 9), TF.rand(-4, 4), TF.rand(-9, 9)], { hit: p => { K.fx('sparks', p, 4, '#ffc070'); K.sfx('tap', { vol: .5, pitch: TF.rand(.8, 1.4) }); } }); K.scene(k, function* (add) { add(n); yield k.wait(o.t || 1.5, (u, dt) => { f(dt); if (u > .82) { const s = Math.max(.001, (1 - u) * 5.5) * (o.s || 1); n.scl = [s, s, s]; } }); }); });

TF.routine({ id: 'onion', name: 'Onion Volcano', jp: '玉葱', blurb: 'Chop, stack, light the volcano, drive the train.', cook: [{ side: 8, win: 3.5, late: 2.5 }], ringR: .6,
  make(d) { d.food = null; },
  tick(d, dt) { const T = d.data.T; if (T) T.tick(dt); },

  *prep(k, d) {
    const bag = K.bag(k), H = k.hand, st = k.stage, S = k.S; let oilN = null;
    try {
      const T = new Tower();
      /* ---- the onion drops in, spins, sheds its skin ---- */
      const cutM = TF.mat({ pat: 'onion_flesh', p: [0, 0, 1, 0], rough: .25, sss: .5, coat: .8 }), onion = bag.add(TF.node({ name: 'slabs' })), slabs = Array.from({ length: SLABS }, (_, j) => { const n = TF.node({ geo: slabGeo(j), mat: cutM, pos: [(cutX(j) + cutX(j + 1)) / 2, 0, 0] }); n.x0 = n.pos[0]; n.v = 0; n.o = 0; onion.add(n); return n; });
      const whole = onion, stem = TF.node({ geo: once('stem', () => Geo.lathe([[.14, -.05], [.09, .02], [.045, .1], [.05, .17], [.07, .22], [.02, .2]], 14)), mat: once('stemM', () => TF.mat({ color: '#b98a5c', rough: .8, sss: .3 })), pos: [0, .43, 0] }), root = TF.node({ geo: once('rootG', () => Geo.lathe([[.0, -.03], [.07, 0], [.1, .03]], 12)), mat: stem.mat, pos: [0, -.45, 0] }); onion.add(stem, root); K.sfx('whoosh', { vol: .5 });
      yield k.anim(.3, u => { whole.pos = TF.arc([st[0] - 2.2, .9, 1.6], [st[0], .45, st[1]], .9, u); whole.rot = [0, 0, (1 - u) * 6]; }, t => t);
      K.sfx('tap', { pitch: .6 }); yield k.anim(.14, u => { const q = Math.sin(u * Math.PI) * .2; whole.scl = [1 + q, 1 - q, 1 + q]; whole.pos[1] = .45 * (1 - q); });
      for (let i = 0; i < 16; i++) { const a = Math.random() * TAU; TF.puff({ pos: [st[0] + Math.cos(a) * .3, TF.rand(.1, .6), st[1] + Math.sin(a) * .3], vel: [Math.cos(a) * TF.rand(1, 2.4), TF.rand(.6, 2), Math.sin(a) * TF.rand(.6, 1.8)], size: TF.rand(.04, .08), life: TF.rand(.6, 1.1), color: TF.pick(['#a3305c', '#c65a80', '#c98a5a']), shape: 4, grav: 3.5, drag: 1.5, spin: 6, floor: .02 }); }
      K.sfx('pop'); stem.remove(); root.remove(); onion.rot = [0, 0, 0]; onion.pos = [st[0], .43, st[1]]; K.scene(k, function* (add) { TF.toWorld(stem); add(stem); stem.pos = [st[0], .86, st[1]]; const f = K.fling(stem, [1.5, 3, .9], [4, 3, -8]); yield k.wait(1, (u, dt) => { f(dt); stem.scale = Math.min(1, (1 - u) * 5) + .001; }); });

      /* ---- 1a chop: a fast zigzag ---- */
      const strokes = Array.from({ length: SLABS - 1 }, (_, i) => { const x = st[0] + cutX(i + 1) * 1.25; return [[x, st[1] + .52], [x, st[1] - .5]]; }); let gap = 0;
      const open = (dt, all) => slabs.forEach((n, j) => { n.o = TF.damp(n.o, n.goal || 0, 14, dt); n.pos[0] = n.x0 * (1 + .1 * gap) + n.o; n.rot[2] = -n.o * 1.1; });
      const sl = k.slice({ strokes, time: 3.6, tol: .33, y: .06, label: 'Chop!', onCut: i => { gap = i + 1; for (let j = 0; j < SLABS; j++) slabs[j].goal = (j <= i ? -1 : 1) * .05 * (Math.abs(j - i - .5) < 1 ? 1.4 : .6); K.sfx('chop', { pitch: 1 + i * .09 }); H.lift = .25; H.tilt = .35; K.fx('sparks', [st[0] + cutX(i + 1), .5, st[1]], 4, '#fff6d8'); for (let q = 0; q < 5; q++) TF.puff({ pos: [st[0] + cutX(i + 1), .55, st[1]], vel: [TF.rand(-1, 1), TF.rand(1, 2), TF.rand(-1, 1)], size: .018, life: .45, color: '#f4f6dc', shape: 5, grav: 9, floor: .02 }); } });
      const up0 = sl.update; sl.update = function (dt) { open(dt); H.lift = TF.damp(H.lift, 0, 16, dt); H.tilt = TF.damp(H.tilt, 0, 10, dt); up0.call(this, dt); };
      const c = yield sl; H.lift = H.tilt = 0;
      if (!c.ok) { k.fail('It made the chef cry.', { at: [st[0], .5, st[1]], kind: 'cry' }); K.react('all', 'laugh', .6); yield k.slide(onion, [st[0] + 3.4, .5, 2.6], .4, { arc: .8, spin: [0, 0, -2] }); return 'bail'; }
      k.land('Onion Chop', 5 * c.score + 1, { q: c.q, at: [st[0], .8, st[1]], quiet: c.q !== 'perfect' });

      /* rings pop out of the slabs and land in a fan around the stage */
      const loose = Array.from({ length: NMAX }, (_, i) => { const n = bag.add(T.ring(i)); n.idx = i; n.pos = [st[0], .4, st[1]]; const s = i % 2 ? 1 : -1, r = Math.floor(i / 2); n.home = TF.GRILL.fx > .95 ? [st[0] + s * (1.1 + r * .52), 0, st[1] + .42 - r * .06] : [st[0] + s * (1.1 + r * .3), 0, st[1] + (r & 1 ? -.24 : .42)];   /* two staggered rows on a narrow grill */ n.scale = .01; return n; });
      K.sfx('pop', { pitch: 1.3 }); yield k.anim(.42, u => { const e = C(u * 2.6); slabs.forEach((n, j) => { n.scl = [1 - e + .001, 1 - e + .001, 1 - e + .001]; n.pos[1] = Math.sin(e * 1.6) * .25; }); loose.forEach((n, i) => { const v = C(u * 1.45 - .06 * i); n.pos = TF.arc([st[0], .35, st[1]], n.home, 1.1 + .1 * i, v); n.scale = E.back(C(v * 2)) + .001; n.rot = [TAU * v, i, 0]; }); }, t => t); loose.forEach(n => { n.rot = [0, n.rot[1], 0]; n.scale = 1; }); bag.del(onion);

      /* ---- 1b stack the tower ---- */
      d.node.pos = [st[0], 0, st[1]]; d.node.add(T.node); d.data.T = T; d.food = T.node; let misses = 0, i = 0, extra = 0;
      while (i < NMAX) {
        if (i >= N0) { /* push or bail */
          const ch = yield k.choice({ at: null, text: T.rings.length + ' rings', onTick: () => { }, opts: [{ id: 'more', act: 'tap', label: 'Stack higher', more: true, pay: '+' + (4 + extra * 3) + ' & bigger bang', risk: 'miss = it topples' }, { id: 'oil', act: 'up', label: 'Oil & light', pay: 'volcano' }, { id: 'back', act: 'bail', label: 'Clear it' }] });
          if (ch === 'back') { K.sfx('scrape'); loose.forEach(n => { if (n.parent === TF.root) bag.del(n); }); yield k.slide(d.node, [st[0] + 3.6, 0, 1.9], .35, {}); return 'bail'; }
          if (ch === 'oil') break; }
        const n = loose[i], ex = i >= N0, y = T.h + .3, r = yield new Swing({ node: n, at: st, y, amp: ex ? .95 : .8, per: ex ? 1.45 - extra * .12 : 1.75 - i * .07, win: ex ? .115 - extra * .012 : .15, dir: i % 2 ? -1 : 1, r: RAD[i] * .9, label: 'Drop it on the stack' });
        if (r.ok) { bag.keep(n); k.unprop(n); const a = [n.pos[0], n.pos[1], n.pos[2]], to = [st[0] + T.lean * .15 + r.off, T.h, st[1]]; TF.root.add(n); bag.add(n); yield k.anim(.09, u => { n.pos = TF.v.lerp(a, to, u); }, E.in); bag.keep(n); k.unprop(n); T.put(n, r.off, 0, r.q); K.sfx('tap', { pitch: .8 + i * .12 }); K.fx('ring', [st[0], T.h + .02, st[1]], r.q === 'perfect' ? TF.pal.perfect : TF.pal.good); TF.game.G; K.scene(k, function* () { yield k.anim(.2, u => { const q = Math.sin(u * Math.PI) * .2; n.scl = [1 + q, 1 - q * 1.6, 1 + q]; }); n.scale = 1; });
          k.land(ex ? 'Tower x' + (T.rings.length) : 'Ring', ex ? 4 + extra * 3 : 2, { q: r.q, quiet: !ex, at: [st[0], T.h + .4, st[1]] }); if (ex) { extra++; K.react('all', 'wow', .5); } if (r.q === 'ok') k.say('Wobbly...', [st[0], T.h + .6, st[1]], 'late'); }
        else { K.sfx('miss');
          if (ex) { /* the whole tower goes */ k.fail('Timber!', { at: [st[0], .6, st[1]], kind: 'topple' }); K.react('all', 'laugh', .8); K.sfx('clang'); bag.keep(n); k.unprop(n); TF.root.add(n); T.free = true; scatter(k, T.rings.concat(n), 2.4); T.rings = []; loose.forEach(q => { if (q !== n && q.parent === TF.root && q.pos[1] < .02 && q.idx > i) bag.del(q); }); yield k.wait(.45); return 'bail'; }
          misses++; bag.keep(n); k.unprop(n); TF.root.add(n); rollAway(k, n); k.say(TF.pick(SLIP), [n.pos[0], T.h + .7, st[1]], 'bad'); K.react('all', 'laugh', .4);
          if (misses >= 2) { k.fail('That is not a tower.', { at: [st[0], .5, st[1]], kind: 'topple' }); T.free = true; scatter(k, T.rings, 1.6); T.rings = []; yield k.wait(.4); return 'bail'; } }
        i++;
      }
      /* unused little rings hop back off the grill */
      loose.forEach(n => { if (n.parent === TF.root) { bag.keep(n); k.unprop(n); K.scene(k, function* (add) { add(n); yield k.slide(n, [n.pos[0] * 1.6, .1, 2.2], .3, { arc: .5 }); }); } });

      /* ---- 1c oil: hold and release ---- */
      const oil = oilN = bag.add(TF.food.make('oil')), tp = () => [st[0], T.h, st[1]]; let pour = 0, drip = 0;
      yield k.anim(.2, u => { oil.pos = [L(st[0] + 1.9, st[0] + .42, u), L(.6, T.h + .72, u), st[1] + .05]; oil.rot = [0, 0, .5 * u]; }, E.out);
      const ho = k.hold({ at: [st[0], .035, st[1]], zone: [.6, .84], speed: .95, r: .72, limit: 6, label: 'Pour oil', onCharge: v => { pour = v; } }), hu = ho.update;
      ho.update = function (dt) { const on = this.on1; oil.rot[2] = TF.damp(oil.rot[2], on ? 2.25 : .5, 16, dt); oil.pos = [st[0] + .42 - .1 * C(oil.rot[2] - 1), T.h + .72 + .02 * Math.sin(this.t * 30) * (on ? 1 : 0), st[1] + .05]; if (on && oil.rot[2] > 1.4) { if ((drip += dt) > .02) { drip = 0; TF.puff({ pos: [st[0] + .05, T.h + .52, st[1]], vel: [TF.rand(-.05, .05), -1.8, 0], size: .034, life: .26, color: '#ffcf4a', shape: 5, grav: 5, stretch: .02 }); } if (!this.sn) { this.sn = 1; K.sfx('pour'); } T.heat = .12 * this.v; T.lava = .22 * this.v; } hu.call(this, dt); };
      const o = yield ho, oq = o.ok ? (o.q === 'perfect' ? 1 : .8) : o.why === 'late' || o.why === 'over' ? .55 : .35;
      if (o.ok) k.land('Oil Pour', 3, { q: o.q, quiet: true, at: [st[0], T.h + .5, st[1]] }); else k.say(oq > .5 ? 'Too much oil...' : 'Just a drizzle?', [st[0], T.h + .7, st[1]], 'late');
      K.scene(k, function* (add) { bag.keep(oil); add(oil); yield k.slide(oil, [st[0] + 2.6, .4, 2.2], .28, { arc: .3 }); });

      /* ---- 1d light it: a spark runs up the fuse ---- */
      const s0 = [st[0] + 1.55, st[1] + .42], tr = bag.trail({ color: '#ffb040', width: .06, life: .3, glow: 3 }); let sp = 0;
      const fuse = u => [L(s0[0], st[0] + .2, u), .05, L(s0[1], st[1] + .1, u) + .22 * Math.sin(u * Math.PI * 2)]; K.sfx('cue');
      const lt = yield k.press({ at: [st[0], .035, st[1]], T: .95, win: .15, r: .62, label: 'Light it!', onFly: u => { const p = fuse(Math.min(u, 1)); if (tr) tr.push(p); if ((sp += 1) % 5 === 0) K.fx('sparks', p, 2, '#ffd070'); for (let q = 0; q < 8; q++) { const v = L(C(u), 1, (q + .5) / 8), a = fuse(v); TF.marks.disc(a[0], a[2], .035, { color: '#ffcf4a', alpha: .9 }); } T.sv += Math.sin(u * 50) * .03; } });
      if (!lt.ok) { K.fx('smoke', [st[0], T.h + .1, st[1]], 10); K.sfx('steam'); T.heat = T.lava = 0; k.fail(lt.why === 'early' ? 'Pfft. Too early.' : 'The fuse went out.', { at: tp(), kind: 'fizzle' }); K.react('all', 'laugh', .6); yield k.anim(.3, u => { T.node.scl = [1 + .25 * u, 1 - .85 * u, 1 + .25 * u]; }); yield k.wait(.2); return 'bail'; }

      /* ---- ERUPTION ---- */
      const vq = C(.55 * T.quality + .3 * oq + .15 * (lt.q === 'perfect' ? 1 : .7)), pw = .8 + 1.1 * vq + .15 * extra; d.data.vq = vq; k.grade(vq > .82 ? 'perfect' : 'good');
      yield k.anim(.14, u => { T.node.scl = [1 + .12 * u, 1 - .22 * u, 1 + .12 * u]; }); T.heat = 1.5; T.lava = 1.4;
      const mouth = [st[0], T.h - .02, st[1]]; K.sfx('volcano', { at: mouth }); K.sfx('taiko', { pitch: .8 }); K.fx('fire', mouth, { power: pw * 1.25, dur: 1.15, radius: .2 }); K.fx('sparks', mouth, 34, '#ffb040'); K.fx('ember', mouth, 20); K.fx('shock', [st[0], .03, st[1]], 1.6, '#ff9a3a'); K.fx('ring', [st[0], .05, st[1]], '#ffb040');
      if (vq > .6) TF.cam.shot({ eye: [st[0] + .5, 1.35, 3.9], at: [st[0], 1.15, -.4], fov: 50 }, 1.05, .2); TF.cam.shake(.3 + .4 * vq);
      k.land(vq > .9 ? 'GRAND VOLCANO' : vq > .62 ? 'Onion Volcano' : 'Onion Hiccup', 24 * (.5 + .5 * vq) + extra * 2, { q: vq > .82 ? 'perfect' : 'good', big: vq > .5 ? 1 : .5, at: [st[0], T.h + .9, st[1]] }); K.react('all', vq > .6 ? 'cheer' : 'laugh', 1); if (oq === .55) { const g = k.G.nextGuest(); K.react(g, 'scorch', 1); k.say('Eyebrows: gone.', K.head(g), 'late'); }
      let e2 = 0; yield k.wait(1.0, (u, dt) => { T.node.scl = [1 - .06 * Math.sin(u * 40) * (1 - u), 1 + .14 * Math.sin(u * 40 + 1) * (1 - u), 1 - .06 * Math.sin(u * 40) * (1 - u)]; T.sv += (Math.random() - .5) * 60 * dt * (1 - u); if ((e2 += dt) > .16) { e2 = 0; K.fx('sparks', mouth, 7, '#ff9a40'); for (let q = 0; q < 2; q++) TF.puff({ pos: mouth, vel: [TF.rand(-1.6, 1.6), TF.rand(3.5, 5.5), TF.rand(-.8, 1)], size: .045, size2: .02, life: 1.2, color: '#ffb52e', color2: '#ff3a08', shape: 8, add: true, glow: 4, grav: 7, floor: .03 }); } });
      T.node.scale = 1; T.heat = .22; T.lava = .7;
    } finally { bag.empty(); }
  },

  /* ---------- the train ---------- */
  *serve(k, d) {
    const bag = K.bag(k), H = k.hand, T = d.data.T, g = k.G.nextGuest(), plate = TF.guests.plate(g), path = lane(d, g), R = rail(path); let steam = null;
    try {
      const all = T.rings.slice(), n = all.length, GAP = .47; T.free = true; T.lavaN.visible = false; const o = d.node.pos.slice(); d.node.pos = [0, 0, 0]; T.node.pos = [0, 0, 0]; T.node.scale = 1;
      all.forEach(r => { r.pos = [r.pos[0] + o[0], r.pos[1], r.pos[2] + o[2]]; });
      /* the engine: two biggest rings, a chimney ring, a face. The rest are carriages still piled at the station */
      const eng = TF.node({ name: 'loco', scale: .92 }), chim = n > 3 ? all[n - 1] : null, cars = all.slice(2, chim ? n - 1 : n), parts = [all[0], all[1]].filter(Boolean); if (chim) parts.push(chim);
      T.node.add(eng); const from = parts.map(r => r.pos.slice()); const face = eyes(); face.pos = [0, .2, .39]; face.scale = .01; const lamp = TF.node({ geo: lavaGeo(), mat: T.lavaM, scale: [.2, .16, .2], pos: [0, .2, 0], shadow: false }); parts.forEach(r => eng.add(r)); eng.add(face, lamp); T.lava = 1.1;
      const slot = [[0, 0, 0], [0, RH * .95, 0], [0, RH * 2 + .03, -.02]], sw = [d.x, d.z]; K.sfx('whistle', { pitch: .95 }); K.fx('steam', [d.x, T.h + .2, d.z], 8); k.say('All aboard!', [d.x, 1.3, d.z], 'good');
      eng.pos = [d.x, 0, d.z];
      yield k.anim(.34, u => { parts.forEach((r, i) => { const a = from[i], b = slot[i]; r.pos = TF.arc([a[0] - d.x, a[1], a[2] - d.z], b, i === 2 ? .7 : .25, u); r.rot = [0, u * 3, 0]; if (i === 2) r.scl = [1 + .15 * u, 1 + .5 * u, 1 + .15 * u]; }); cars.forEach((r, i) => { r.pos = [d.x, L(r.pos[1], .25 + i * RH, u), d.z]; }); face.scale = .01 + 1.5 * E.back(C(u * 1.6 - .6)); }, t => t);
      steam = K.fx('fire', [d.x, .4, d.z], { power: .22, dur: Infinity, radius: .06, smoke: 0, quiet: true, blue: 0 });
      let puffT = 0, whT = 0, ph = 0, lastS = 0; const L1 = R.len;
      const place = (s, wob, dt) => { const a = R.at(s), b = R.at(s + .12), hd = Math.atan2(b[0] - a[0], b[1] - a[1]); ph += (s - lastS) * 9; lastS = s; const w = wob * .55 * Math.sin(ph * 1.7 + d.t * 3 + s * 14); eng.pos = [a[0], .012 * Math.abs(Math.sin(ph)), a[1]]; eng.rot = [0, s >= L1 - .13 ? eng.rot[1] : hd, w]; if (chim) chim.scl[1] = 1.5 + .12 * Math.sin(ph * 2);
        cars.forEach((r, i) => { const q = s - (i + 1) * GAP; if (q <= 0) { const wait = cars.filter((_, j) => j < i && s - (j + 1) * GAP <= 0).length; r.pos = [d.x, TF.damp(r.pos[1], wait * RH, 14, dt), d.z]; r.rot[2] = 0; } else { const c = R.at(q); r.pos = [c[0], TF.damp(r.pos[1], .015 * Math.abs(Math.sin(ph + i * 2)), 14, dt), c[1]]; r.rot = [0, c[2], wob * .7 * Math.sin(ph * 1.7 - i * 1.3 + s * 14)]; } });
        if (steam && steam.pos) { steam.pos[0] = a[0]; steam.pos[1] = .4; steam.pos[2] = a[1]; } };
      const rails = () => { const m = 26; for (let i = 0; i < m; i++) { const a = R.at(L1 * i / m), b = R.at(L1 * (i + 1) / m), c = Math.cos(a[2]), s = Math.sin(a[2]), c2 = Math.cos(b[2]), s2 = Math.sin(b[2]); for (const w of [-.17, .17]) TF.marks.seg([a[0] + c * w, a[1] - s * w], [b[0] + c2 * w, b[1] - s2 * w], { color: '#ffe2b0', alpha: .55, width: .014, y: .02 }); TF.marks.seg([a[0] + c * -.24, a[1] - s * -.24], [a[0] + c * .24, a[1] - s * .24], { color: '#b0703a', alpha: .55, width: .026, y: .018 }); } };
      const pu = k.push({ path, max: 2.7, time: 6.5, label: 'Drive the train', onMove: (p, u, sp, wob) => { const dt = 1 / 120; rails(); place(u * L1, wob, dt); H.tilt = -.35; const e = eng.pos; H.pos[0] = L(H.pos[0], e[0] + .42, .9); H.pos[1] = .1; H.pos[2] = L(H.pos[2], e[2] + .85, .9);   /* the spatula pushes from behind, so the engine stays in view */ puffT -= dt * (.5 + sp * 1.3); whT -= dt; if (puffT < 0) { puffT = .22; const q = eng.pos; K.fx('steam', [q[0], .62, q[2]], 2); if (sp > .3) K.sfx('steam', { vol: .25, pitch: 1 + sp * .15 }); if (wob > .3) K.fx('sparks', [q[0], .05, q[2]], 4, '#ffd070'); } if (u > .45 && !pu.wh) { pu.wh = 1; K.sfx('whistle', { pitch: 1.1 }); } if (wob > .55 && !pu.warn) { pu.warn = 1; k.say('Whoa, slow down!', [p[0], .9, p[1]], 'late'); K.react('all', 'gasp', .7); } } });
      const r = yield pu; H.tilt = 0; const out = bag.add(TF.node({ name: 'onionPlated', pos: [plate[0], plate[1] + .02, plate[2]] })); if (steam && steam.stop) steam.stop(); steam = null;

      if (r.ok && r.why !== 'slow') {
        K.sfx('whistle', { pitch: 1.25 }); K.fx('steam', [eng.pos[0], .4, eng.pos[2]], 10); k.land(r.q === 'perfect' ? 'Express Train' : 'Onion Train', r.q === 'perfect' ? 11 : 9, { q: r.q, at: [plate[0], 1.0, plate[2]], big: .5 }); K.react(g, 'love', .8); K.react('all', 'clap', .7);
        /* carriages hop onto the plate one after another and rebuild a little tower */
        const l = all.slice(); face.visible = false; lamp.visible = false; l.forEach(q => TF.toWorld(q)); const a0 = l.map(q => q.pos.slice()), sc = l.map(q => q.scl.slice());
        yield k.anim(.42 + n * .03, u => l.forEach((q, i) => { const v = C(u * (1 + .09 * n) - i * .09); q.pos = TF.arc(a0[i], [plate[0] + (i % 2 ? .02 : -.02), plate[1] + .02 + i * RH * .6, plate[2]], .45, v); q.rot = [TAU * v, q.rot[1], 0]; q.scl = sc[i].map(s => L(s, .62, v)); }), t => t); K.sfx('coin', { vol: .4 });
        l.forEach((q, i) => { out.add(q); q.pos = [(i % 2 ? .02 : -.02), i * RH * .6, 0]; q.rot = [0, i, 0]; q.scale = .62; });
      } else if (r.why === 'fast') {
        /* derailed: carriages everywhere, one lands round a neck, the engine limps in alone */
        k.grade('over'); k.fail('Derailed!', { at: [eng.pos[0], .4, eng.pos[2]], kind: 'derail' }); K.sfx('clang'); K.sfx('whistle', { pitch: .6 }); K.fx('sparks', eng.pos, 26, '#ffd070'); K.fx('steam', [eng.pos[0], .3, eng.pos[2]], 14); K.react('all', 'laugh', 1); const hat = cars.pop(); if (cars.length) scatter(k, cars, 2.6, { t: 1.7 });
        if (hat && TF.guests.count()) { TF.toWorld(hat); const vg = (g + 1) % TF.guests.count(), h = K.head(vg); K.scene(k, function* (add) { add(hat); yield k.slide(hat, h, .5, { arc: 1.3, spin: [2, 0, 1], ease: t => t }); K.react(vg, 'splat', .7); k.say('Ring toss!', [h[0], h[1] + .4, h[2]], 'good'); K.sfx('pop'); yield k.wait(1.5, u => { hat.rot = [.1, u * 9 * (1 - u), .12 * Math.sin(u * 20) * (1 - u)]; hat.pos[1] = h[1] - .08 * u; }); yield k.anim(.2, u => { hat.scale = 1 - u + .001; }); }); }
        const a = eng.pos.slice(); yield k.anim(.55, u => { eng.pos = TF.arc(a, [plate[0], plate[1] + .02, plate[2]], .9, u); eng.rot = [TAU * u, 5 * u, 0]; eng.scale = L(.92, .6, u); }, t => t); eng.remove(); out.add(eng); eng.pos = [0, 0, 0]; eng.rot = [0, .4, .16]; lamp.visible = false;
      } else { /* ran out of time: a guest waits, sighs, and the train crawls in cold */
        k.grade('over'); k.say('The 6:15 is delayed.', [eng.pos[0], .9, eng.pos[2]], 'late'); K.react(g, 'boo', .4); const s = r.u * L1; yield k.anim(.7, u => place(L(s, L1, u), 0, 1 / 60)); const l = all.slice(); l.forEach(q => TF.toWorld(q)); eng.visible = false; const a0 = l.map(q => q.pos.slice()); yield k.anim(.3, u => l.forEach((q, i) => { q.pos = TF.arc(a0[i], [plate[0], plate[1] + .02 + i * RH * .6, plate[2]], .3, u); q.scale = L(1, .62, u); })); l.forEach((q, i) => { out.add(q); q.pos = [0, i * RH * .6, 0]; q.rot = [0, i, 0]; }); }
      bag.keep(out); d.food = null; k.plate({ guest: g, node: out });
    } finally { if (steam && steam.stop) steam.stop(); bag.empty(); }
  } });

/* act 2: the glowing, smoking volcano (drawn frames only). A small flame lives in the crater while it cooks */
const douse = T => { if (T.fl) { if (T.fl.stop) T.fl.stop(); T.fl = null; } };
const fires = [];
TF.mod({ name: 'r_onion', frame(dt) { const G = TF.game; for (let i = fires.length; i--;) if (!G.dishes.includes(fires[i][0])) { douse(fires[i][1]); fires.splice(i, 1); } if (!G.S || G.paused) return; for (const d of G.dishes) { const T = d.data && d.data.T; if (!T) continue; if (T.lava < .3 || T.free || !T.rings.length || d.phase !== 'cook') { douse(T); if (T.lava < .3 || T.free || !T.rings.length) continue; } const p = T.top(), t = G.S.t; TF.flash([p[0], p[1] + .15, p[2]], [1, .42, .1], (.34 + .1 * Math.sin(t * 13) + .08 * Math.sin(t * 29)) * T.lava, 2.6); T.puffT -= dt; if (d.phase !== 'cook') continue; const rd = G.cookState(d).ph; if (!T.fl) { T.fl = K.fx('fire', [p[0], p[1] - .03, p[2]], { power: .34 + .22 * (d.data.vq || .5), dur: Infinity, radius: .09, smoke: 0, blue: 0, quiet: true }); fires.push([d, T]); } if (T.fl && T.fl.pos) { T.fl.pos[0] = p[0]; T.fl.pos[1] = p[1] - .03; T.fl.pos[2] = p[2]; } if (T.puffT < 0) { T.puffT = rd === 'cook' ? .22 : .12; K.fx('smoke', [p[0], p[1] + .15, p[2]], 1); if (rd === 'ready') { K.fx('steam', p, 2); T.kick(.7); } if (Math.random() < .5) K.fx('ember', p, 2); } } } });
TF.on('dishReady', e => { if (e.d.id === 'onion') { K.sfx('whistle', { vol: .5, pitch: 1.15 }); } });
})();

