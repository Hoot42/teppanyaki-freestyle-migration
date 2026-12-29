/* TeppanYaki: Freestyle — EGG. Juggle it, crack it, draw with the yolk, serve on green.
   Acts: bowl -> juggle (push or bail, second egg from catch 5, third from catch 9) -> high crack -> yolk drawing -> cook -> slide (or launch) to a guest.
   Also exports TF.r_kit: small helpers shared with the onion routine (same owner). */
(() => {
'use strict';
const TF = window.TF, Geo = TF.geo, C = TF.clamp, L = TF.lerp, E = TF.ease, TAU = Math.PI * 2;

/* ---------- shared helpers ---------- */
const K = TF.r_kit = {
  sfx: (n, o) => { if (TF.audio && TF.audio.sfx) TF.audio.sfx(n, o); },
  fx: (n, ...a) => { const f = TF.fx && TF.fx[n]; if (f) return f.apply(TF.fx, a); },
  react: (...a) => { if (TF.guests.react) TF.guests.react(...a); },
  head: g => { const p = TF.guests.mouth(g); return [p[0], p[1] + .42, p[2]]; },
  /* a routine's prop bag: everything put in is removed on every exit path */
  bag(k) { const s = new Set(), trails = [];
    return { add: n => { s.add(n); k.prop(n); return n; }, del: n => { s.delete(n); k.unprop(n); n.remove(); }, keep: n => { s.delete(n); return n; },
      trail: o => { if (TF.simming || !TF.trail) return null; const t = TF.trail(o); trails.push(t); return t; },
      empty() { s.forEach(n => { k.unprop(n); n.remove(); }); s.clear(); trails.forEach(t => t.kill()); const h = TF.hand; h.tilt = h.twirl = h.lift = 0; h.load = null; h.anchor.kids.slice().forEach(q => q.remove()); } }; },
  /* background scene with its own props; cleaned even if it is killed half way */
  scene(k, fn) { return k.G.bg((function* () { const b = []; const add = n => { b.push(n); return k.prop(n); }; try { yield* fn(add); } finally { b.forEach(n => { k.unprop(n); n.remove(); }); } })()); },
  /* fling a node with gravity and bounces: call the returned fn(dt) */
  fling(n, vel, spin, o = {}) { const v = vel.slice(); let hits = 0; return dt => { v[1] -= (o.grav || 11) * dt; for (let i = 0; i < 3; i++) { n.pos[i] += v[i] * dt; n.rot[i] += spin[i] * dt; } const on = Math.abs(n.pos[0]) < 3.4 && Math.abs(n.pos[2]) < 1.6, fl = o.floor || .02; if (on && n.pos[1] < fl && v[1] < 0) { n.pos[1] = fl; v[1] *= -.42; v[0] *= .75; v[2] *= .75; for (let i = 0; i < 3; i++) spin[i] *= .55; if (hits++ === 0 && o.hit) o.hit(n.pos); } }; }
};

/* ---------- looks ---------- */
/* egg white. uP: x = doneness 0..1.8, y = glow pulse. vC.a = 1 at the centre, 0 at the rim */
TF.pattern('egg_white', `float r=1.-vC.a;float c=uP.x;float n=fbm(vec3(vO.xz*4.,3.));float fine=vnoise(vec3(vO.xz*26.,1.));
 float set=smoothstep(.0,.3,c*1.5-(1.-r)*.45+(n-.5)*.34);
 vec3 raw=vec3(.56,.53,.40),don=vec3(.60,.575,.52);s.alb=mix(raw,don,set);
 float th=smoothstep(1.,.72,r);s.alpha=mix(.22+.42*(1.-th)+.14*n,.985,set);
 vec2 v=voro(vO.xz*9.+n*2.);float bub=smoothstep(.34,.0,v.x)*set*smoothstep(.25,.7,r);
 float lace=smoothstep(.80,1.,r+(n-.5)*.5+(fine-.5)*.12)*smoothstep(.45,1.05,c);float over=smoothstep(1.1,1.7,c);
 s.alb=mix(s.alb,vec3(.42,.19,.045),lace*.85);s.alb=mix(s.alb,vec3(.20,.075,.018),clamp(over*(.55+.6*r+.5*(n-.4)),0.,1.)*.95);s.alb=mix(s.alb,vec3(.015,.012,.01),smoothstep(1.45,1.8,c)*.92);
 s.rough=mix(.07,.36,set);s.rough=mix(s.rough,.8,over);s.coat=mix(1.,.45,set)*(1.-over);s.sss=.55*set;s.ao=1.;
 float pz=max(pxl(vO.x),pxl(vO.z)),kb=smoothstep(.022,.008,pz),kf=smoothstep(.018,.006,pz);s.alb*=1.-.10*bub*(1.-kb);
 s.N=bump(s.N,bub*.5*kb+n*.4+lace*fine*.25*kf,.03+.03*set);s.emit+=vec3(1.,.62,.2)*uP.y*(.25+.4*smoothstep(.4,1.,r));`);

const cache = {}, once = (id, f) => cache[id] || (cache[id] = f());
const whiteGeo = v => once('w' + v, () => { const pts = [[1, 0], [1.0, .012], [.95, .026], [.84, .032], [.66, .034], [.42, .040], [.2, .046], [0, .048]]; const g = Geo.lathe(pts, 52);
  g.ao(p => 1 - Math.hypot(p[0], p[2])); g.warp(p => { const a = Math.atan2(p[2], p[0]), r = Math.hypot(p[0], p[2]), cx = Math.cos(a), sx = Math.sin(a), n = 1 + .13 * TF.noise3(cx * 1.6 + v * 9, sx * 1.6, v * 3.3) + .035 * TF.noise3(cx * 5, sx * 5 + v, 2.2); return [p[0] * L(1, n, r), p[1], p[2] * L(1, n, r)]; }); return g; });
const dabGeo = () => once('dab', () => Geo.lathe([[1, 0], [.9, .5], [.55, .86], [0, 1]], 8).smooth());
const sph = () => once('sph', () => Geo.sphere(1, 16, 10));

/* a little chick with a shell hat, hiding in the bowl */
const chick = () => { const y = once('mChick', () => TF.mat({ color: '#ffd23f', rough: .85, sss: .5, rim: .5 })), o = once('mBeak', () => TF.mat({ color: '#ff8a2a', rough: .5 })), b = once('mBlack', () => TF.mat({ color: '#1a1214', rough: .12, coat: 1 })), w = once('mShell', () => TF.mat({ color: '#efdcc4', rough: .55, sss: .3, double: true }));
  const hat = once('hatG', () => Geo.lathe([[.165, 0], [.155, .06], [.12, .12], [.06, .155], [0, .165]], 18)), beak = once('beakG', () => Geo.cyl(0, .035, .07, 10).rotX(Math.PI / 2));
  const n = TF.node({ name: 'chick', kids: [TF.node({ geo: sph(), mat: y, scale: [.15, .14, .14], pos: [0, .13, 0] }), TF.node({ geo: beak, mat: o, pos: [0, .14, .155] }), TF.node({ geo: sph(), mat: b, scale: .024, pos: [-.06, .175, .115] }), TF.node({ geo: sph(), mat: b, scale: .024, pos: [.06, .175, .115] }), TF.node({ geo: hat, mat: w, pos: [0, .222, -.015], rot: [-.22, 0, .12] })] });
  n.wings = [-1, 1].map(s => { const q = TF.node({ geo: sph(), mat: y, scale: [.03, .07, .06], pos: [s * .15, .12, 0] }); n.add(q); return q; }); return n; };

/* ---------- the drawing on the egg ---------- */
const YOLK = TF.lin('#ee8a08'), SETY = TF.lin('#e9a21c'), OVERY = TF.lin('#7a3c10'), CHAR = TF.lin('#120c08');
class Art {
  constructor(d, seed) { this.white = TF.node({ name: 'eggWhite', geo: whiteGeo(seed % 4), mat: TF.mat({ pat: 'egg_white', blend: 'alpha', rough: .1, coat: 1 }), scale: .05, rot: [0, seed * 1.3, 0] }); this.im = TF.mat({ color: '#ee8a08', rough: .2, sss: .35, coat: .7 });
    this.ink = TF.node({ name: 'eggInk', geo: dabGeo(), mat: this.im, reflect: false }); this.ink.instances([]); this.ink.visible = false; this.l = []; this.strokes = []; this.last = null; this.size = .05; this.want = .5; this.vel = 0; this.jig = 0; this.done = 0; this.t = 0; this.node = TF.node({ name: 'eggArt', kids: [this.white, this.ink] }); this.node.cook = (a, b) => this.cook(Math.max(a, b)); this.dirty = false; }
  /* one dab of yolk; local coordinates */
  dab(x, z) { const p = this.last; if (p && Math.hypot(x - p[0], z - p[1]) < .032) return; if (!p || Math.hypot(x - p[0], z - p[1]) > .17) this.strokes.push([]); this.strokes[this.strokes.length - 1].push([x, .04, z]); this.last = [x, z]; if (this.l.length < 230) this.l.push({ pos: [x, .034, z], scale: [.058, .034, .058] }); this.ink.visible = true; this.dirty = true; }
  lift() { this.last = null; }
  dot(x, z, r) { const n = TF.node({ geo: sph(), mat: this.im, pos: [x, .045, z], scale: [r, .001, r] }); this.node.add(n); n.goal = r * .5; (this.dots = this.dots || []).push(n); }
  /* swap the live dabs for one smooth merged ribbon */
  finish() { this.dirty = false; const g = new Geo.Geo(); for (const s of this.strokes) { if (s.length < 2) { const p = s[0]; if (p) g.add(Geo.sphere(1, 10, 6).scale(.07, .034, .07).move(p[0], .036, p[2])); continue; } const q = s.filter((_, i) => i % 2 === 0 || i === s.length - 1); for (let it = 0; it < 2; it++) for (let i = 1; i < q.length - 1; i++) q[i] = [(q[i - 1][0] + q[i][0] * 2 + q[i + 1][0]) / 4, .036, (q[i - 1][2] + q[i][2] * 2 + q[i + 1][2]) / 4]; const m = q.length; g.add(Geo.tube(q.map(p => [p[0], .036, p[2]]), t => { const e = Math.min(1, .35 + Math.min(t, 1 - t) * m * .4), f = 1 + .12 * Math.sin(t * m * .7); return [.062 * e * f, .034 * e]; }, 8)); }
    this.ink.remove(); this.ink = TF.node({ name: 'eggInk', geo: g, mat: this.im, reflect: false }); this.own = g; if (g.i.length) this.node.add(this.ink); }
  cook(v) { this.done = v; this.white.mat.p[0] = Math.max(v, this.pre || 0); const a = C(v), b = C((v - 1.1) / .5), c = C((v - 1.45) / .35), m = this.im; for (let i = 0; i < 3; i++) m.color[i] = L(L(L(YOLK[i], SETY[i], a), OVERY[i], b), CHAR[i], c); m.rough = L(.2, .42, a) + .4 * b; m.coat = L(.7, .4, a) * (1 - b); }
  kick(v) { this.vel += v; }
  tick(dt) { this.t += dt; this.pre = Math.min(.24, this.t * .045); this.size = TF.damp(this.size, this.want, 5, dt); this.vel += (-this.jig * 210 - this.vel * 9) * dt; this.jig += this.vel * dt; const s = this.size * (1 + this.jig), y = 1 - this.jig * 2; this.white.scl = [s, Math.max(.3, y), s]; if (this.dirty) { this.dirty = false; this.ink.instances(this.l); } if (this.dots) for (const n of this.dots) n.scl[1] = TF.damp(n.scl[1], n.goal, 12, dt); const g = this.white.mat.p; g[1] = TF.damp(g[1], 0, 3.5, dt); }
}
/* extra outlines */
const cat = (x, z, s) => [[-.62, -.95], [-.3, -.55], [0, -.6], [.3, -.55], [.62, -.95], [.78, -.35], [.8, .15], [.6, .55], [.3, .78], [0, .85], [-.3, .78], [-.6, .55], [-.8, .15], [-.78, -.35], [-.62, -.95]].map(p => [x + p[0] * s, z + p[1] * s]);
const bolt = (x, z, s) => [[.25, -1], [-.55, .12], [-.05, .12], [-.25, 1], [.55, -.2], [.05, -.2], [.25, -1]].map(p => [x + p[0] * s, z + p[1] * s]);
const flower = (x, z, s) => Array.from({ length: 61 }, (_, i) => { const t = i / 60 * TAU, r = s * (.72 + .26 * Math.cos(t * 5)); return [x + r * Math.sin(t), z - r * Math.cos(t)]; });
const S = TF.shapes;
const DRAW = [
  { id: 'heart', name: 'Yolk Heart', f: S.heart, s: .5, dz: -.04, react: 'love', say: 'From the heart!' },
  { id: 'smile', name: 'Sunny Smile', f: S.smile, s: .5, dz: -.05, react: 'laugh', say: 'It smiles back!', dots: [[-.2, -.22, .085], [.2, -.22, .085]] },
  { id: 'star', name: 'Yolk Star', f: S.star, s: .55, dz: .02, react: 'wow', say: 'Star chef!' },
  { id: 'fish', name: 'Lucky Fish', f: S.fish, s: .5, react: 'wow', say: 'Fresh catch!', dots: [[.36, -.06, .055]] },
  { id: 'spiral', name: 'Hypno Spiral', f: S.spiral, s: .5, react: 'gasp', say: 'So... sleepy...' },
  { id: 'cat', name: 'Lucky Cat', f: cat, s: .56, dz: .04, react: 'love', say: 'Nyaa!', dots: [[-.18, -.02, .06], [.18, -.02, .06], [0, .16, .04]] },
  { id: 'flower', name: 'Yolk Blossom', f: flower, s: .54, react: 'love', say: 'In full bloom!', dots: [[0, 0, .12]] },
  { id: 'bolt', name: 'Thunder Egg', f: bolt, s: .55, react: 'wow', say: 'Shocking!' }
];
TF.eggDrawings = DRAW;

/* ---------- failures ---------- */
const HAT = ['Egg on the guest!', 'New hairstyle!', 'Hold still...'], FLOOR = ['Egg on the grill!', 'Scrambled!', 'That one was shy.', 'Gravity: 1. Chef: 0.'];
/* egg bounces off the grill rim and lands on somebody's head */
const headshot = (k, from, n) => { const g = Math.floor(Math.random() * Math.max(1, TF.guests.count())); K.scene(k, function* (add) { const e = add(n || TF.food.make('egg')); e.pos = from.slice(); e.rot = [0, 0, 0]; const h = K.head(g); yield k.slide(e, h, .55, { arc: 1.5, spin: [2, 0, 1], ease: t => t }); e.visible = false; K.sfx('splat', { at: h }); K.fx('splat', h, '#ffc030'); K.react(g, 'splat', 1); const w = add(TF.node({ geo: whiteGeo(1), mat: TF.mat({ pat: 'egg_white', blend: 'alpha', p: [.35, 0, 0, 0] }), pos: h, scale: [.3, 1.6, .3] })), y = add(TF.food.make('yolk')); y.scale = .6; y.pos = [h[0], h[1] + .03, h[2] + .05]; yield k.wait(1.5, u => { const s = u * u * .3; w.pos[1] = h[1] - s * .3; y.pos[1] = h[1] + .03 - s; y.pos[2] = h[2] + .05 + s * .7; y.scale = [.6 + .1 * Math.sin(u * 30) * (1 - u), .6 - u * .1, .6]; }); yield k.anim(.25, u => { y.scale = .6 * (1 - u); w.scl = [.3 * (1 - u) + .001, 1, .3 * (1 - u) + .001]; }); }); };
/* egg goes splat on the steel: shell confetti, a sad yolk that slides away and fries to a crisp */
const splat = (k, pos) => { const p = [pos[0], .02, pos[2]]; K.sfx('splat', { at: p }); K.fx('splat', p, '#ffc030'); K.fx('steam', [p[0], .1, p[2]], 5); K.scene(k, function* (add) { const sh = add(TF.food.make('eggshell')); sh.pos = [p[0], .06, p[2]]; if (sh.open) sh.open(1); const m = TF.mat({ pat: 'egg_white', blend: 'alpha' }), w = add(TF.node({ geo: whiteGeo(2), mat: m, pos: p, scale: .1 })), y = add(TF.food.make('yolk')); y.pos = [p[0], .03, p[2]]; const f = K.fling(sh, [TF.rand(-1.4, 1.4), 2.6, 1.6], [6, 2, 5]); yield k.wait(1.9, (u, dt) => { f(dt); const e = E.out(C(u * 5)); w.scl = [.46 * e, 1, .46 * e]; m.p[0] = u * 1.75; const q = 1 + .25 * Math.sin(u * 40) * Math.exp(-u * 7); y.scale = [.8 * q, .8 * (2 - q) * (1 - u * .6), .8 * q]; if (y.cook) y.cook(u * 1.7, u * 1.7); if (Math.random() < dt * 9) K.fx('smoke', [p[0], .1, p[2]], 1); }); yield k.anim(.3, u => { w.scl = [.46 * (1 - u) + .001, 1, .46 * (1 - u) + .001]; y.scale = .8 * (1 - u) + .001; }); }); };

/* catch 1..4, then a small rising premium; from catch 10 the crowd has seen it and the pay fades, while rings keep shrinking and eggs fly faster */
const PAY = n => n < 4 ? [3, 5, 8, 12][n] : Math.round(Math.min(17, 9 + n) * Math.max(.25, 1 - .09 * Math.max(0, n - 9)));
const XTRA = (eggs, n) => Math.round((eggs - 1) * 4 * Math.max(.25, 1 - .09 * Math.max(0, n - 9)));
const BOWL = [-1.45, 0, 1.12];
/* where eggs sit on the spatula when there are several */
const SEAT = [[[0, 0]], [[-.13, 0], [.13, 0]], [[-.17, .05], [.17, .05], [0, -.16]]];

TF.routine({ id: 'egg', name: 'Egg', jp: '卵', blurb: 'Juggle it, crack it on the edge, draw with the yolk.', cook: [{ side: 5, win: 3.5, late: 2.5 }], ringR: .56,
  make(d) { d.food = null; },
  tick(d, dt) { const a = d.data.art; if (!a) return; a.tick(dt); if (d.phase !== 'prep') { const s = TF.damp(d.node.scl[0], .66, 7, dt); d.node.scl = [s, s, s]; if (Math.random() < dt * (a.done > 1.1 ? 6 : 2.2)) { const q = Math.random() * TAU, r = .42 * Math.sqrt(Math.random()), p = [d.x + Math.cos(q) * r, .05, d.z + Math.sin(q) * r]; if (a.done > 1.1) K.fx('smoke', p, 1); else TF.puff({ pos: p, vel: [0, .25, 0], size: .02, size2: .035, life: .3, color: '#fff4d8', shape: 5, alpha: .8 }); } if (d.phase === 'cook' && Math.random() < dt * .8) a.kick(.35); } },

  *prep(k, d) {
    const bag = K.bag(k), H = k.hand, S0 = k.S, st = k.stage; let eggs = [], n = 0, tr = null;
    const seat = () => eggs.forEach((e, i) => { const q = SEAT[eggs.length - 1][i]; if (e.parent !== H.anchor) { e.remove(); H.anchor.add(e); } e.pos = [q[0], .03, q[1]]; e.rot = [0, 0, 0]; e.scale = 1; e.seat = q; H.load = eggs[0]; });
    /* idle life on the spatula: eggs roll against the hand's movement and get nervous the deeper you go */
    const idle = t => { const w = Math.min(.3, .05 + n * .022); eggs.forEach((e, i) => { if (!e.seat) return; const s = Math.exp(-t * 9) * .22 * Math.cos(t * 34); e.rot[2] = Math.sin(t * 7 + i * 2) * w - C(H.vel[0] * .05, -.4, .4); e.rot[0] = Math.cos(t * 5.3 + i) * w * .7 + C(H.vel[2] * .05, -.4, .4); e.pos[0] = e.seat[0] - C(H.vel[0] * .012, -.07, .07); e.scl = [1 + s, 1 - s, 1 + s]; }); H.tilt = Math.sin(t * 7) * w * .25; };
    const fly = e => { e.tr = bag.trail({ color: TF.pal.gold, width: .05, life: .3, glow: 1.2 }); return u => { const v = Math.abs(1 - 2 * Math.min(u, 1)), q = .16 * v - .05; e.scl = [1 - q, 1 + q, 1 - q]; if (e.tr) e.tr.push([e.pos[0], e.pos[1] + .2, e.pos[2]]); H.tilt = u < .16 ? -.55 * (1 - u / .16) : .25 * C((u - .75) * 4); H.lift = u < .12 ? .35 * u / .12 : TF.damp(H.lift, 0, 14, 1 / 120); }; };
    const land1 = e => { if (e.tr) e.tr.kill(); e.tr = null; };
    try {
      /* the bowl slides in, an egg hops onto the spatula */
      const bowl = bag.add(TF.food.make('eggbowl')); bowl.pos = [BOWL[0] - 1.6, 0, BOWL[2] + .3];
      const e0 = bag.add(TF.food.make('egg')); e0.visible = false; K.sfx('pop');
      yield k.anim(.24, u => { bowl.pos = [L(BOWL[0] - 1.6, BOWL[0], u), 0, L(BOWL[2] + .3, BOWL[2], u)]; bowl.rot[2] = -.25 * Math.sin(u * Math.PI); }, E.out);
      if (TF.forceChick || Math.random() < .05) K.scene(k, function* (add) { const c = add(chick()); c.scale = 1.25; yield k.wait(2.6, u => { const up = E.back(C(u * 7)) * (1 - E.in(C((u - .82) * 7))); c.pos = [BOWL[0], .1 + .24 * up, BOWL[2]]; c.rot[1] = u < .3 ? 0 : .7 * Math.sin(u * 14); c.wings.forEach((w, i) => { w.rot[2] = (i ? 1 : -1) * (.2 + .5 * Math.abs(Math.sin(u * 44))); }); if (u > .2 && !c.said) { c.said = 1; k.say('Piyo?', [BOWL[0], .9, BOWL[2]], 'good'); K.react('all', 'love', .8); K.sfx('pop', { pitch: 1.6 }); } }); });
      e0.visible = true; eggs = [e0];
      yield k.anim(.26, u => { const h = H.pos; e0.pos = TF.arc([BOWL[0], .22, BOWL[2]], [h[0], h[1] + .05, h[2]], .7, u); e0.rot = [u * TAU, 0, 0]; bowl.scl = [1, 1 - .12 * Math.sin(u * Math.PI), 1]; }, t => t);
      seat(); K.sfx('catch', { vol: .6 });

      /* ---- juggle: push or bail ---- */
      while (true) {
        const more = n === 4 && eggs.length < 2 ? 1 : n === 8 && eggs.length < 3 ? 1 : 0, nx = eggs.length + more;
        const c = yield k.choice({ at: null, text: n ? n + (n > 1 ? ' catches' : ' catch') : '', onTick: idle, opts: [
          { id: 'toss', act: 'tap', label: more ? (nx === 2 ? 'Add a 2nd egg!' : 'Add a 3rd egg!') : n ? 'Again' : 'Juggle', more: true, pay: '+' + (PAY(n) + XTRA(nx, n)), risk: nx > 1 ? nx + ' in the air' : n > 1 ? 'smaller ring' : 'easy' },
          { id: 'crack', act: 'up', label: 'Crack it', pay: '+9 & draw' }, { id: 'back', act: 'bail', label: 'Put it back' }] });
        if (c === 'back') { H.load = null; const l = eggs.slice(); l.forEach(e => TF.toWorld(e)); K.sfx('whoosh', { vol: .5 }); yield k.par(l.map((e, i) => k.slide(e, [BOWL[0], .2, BOWL[2]], .3 + i * .08, { arc: .6, spin: [1, 0, 0] }))); return 'bail'; }
        if (c === 'toss') {
          if (more) { const e = bag.add(TF.food.make('egg')); eggs.push(e); K.sfx('pop'); yield k.anim(.22, u => { const h = H.pos; e.pos = TF.arc([BOWL[0], .22, BOWL[2]], [h[0] + .13, h[1] + .05, h[2]], .8, u); e.rot = [u * TAU, 0, 0]; }, t => t); seat(); }
          H.load = null; const hp = H.pos, r = Math.max(.15, .33 - .014 * n), T = n < 2 ? 1.02 : n < 6 ? .96 : Math.max(.6, .96 - .03 * (n - 5)), Ht = 1.25 + Math.min(.9, .13 * n); let px = hp[0], pz = hp[2];
          const vs = eggs.map((e, i) => { const to = TF.landing(px, pz, i ? .8 : Math.min(1.75, 1 + n * .1)); px = to[0]; pz = to[1]; return k.toss({ node: e, from: [hp[0] + e.seat[0], hp[1] + .08, hp[2] + e.seat[1]], to, T: T + i * (.12 + T * .38), H: Ht + i * .55, r, spins: n % 3 === 2 ? [2, 0, 0] : [1, 0, i % 2 ? -1 : 1], onFly: fly(e),
            end: q => { land1(e); if (q.ok) { q.e = e; e.seat = [0, 0]; H.anchor.add(e); const s = SEAT[eggs.length - 1][i]; e.pos = [s[0], .03, s[1]]; e.rot = [0, 0, 0]; e.scale = 1; H.tilt = .3; if (eggs.length > 1) K.sfx('catch', { pitch: 1 + i * .15 }); } } }); });
          const res = vs.length > 1 ? yield k.par(vs) : [yield vs[0]], lost = eggs.filter((e, i) => !res[i].ok), held = eggs.filter((e, i) => res[i].ok);
          if (lost.length) {
            const L0 = res.find(q => !q.ok), hat = Math.random() < .4 && TF.guests.count(); lost.forEach(e => { const q = e.pos.slice(); bag.del(e); if (hat && e === lost[0]) headshot(k, q); else splat(k, q); }); if (!hat) K.react('all', 'laugh', .7); eggs = held; H.tilt = 0;
            if (!held.length) { k.fail(TF.pick(hat ? HAT : FLOOR), { at: L0.pos, kind: hat ? 'head' : 'splat' }); yield k.wait(.25); return 'bail'; }
            k.fail(held.length === 1 ? 'Saved one!' : 'Saved two!', { at: L0.pos, kind: 'splat', pen: 5 }); seat(); n = Math.max(n - 1, held.length > 1 ? 5 : 0); continue; }
          seat(); const q = res.every(x => x.q === 'perfect') ? 'perfect' : res.some(x => x.q === 'ok') ? 'ok' : 'good', gain = PAY(n) + XTRA(eggs.length, n); n++; S0.stats.catches += eggs.length;
          k.land(eggs.length > 2 ? 'Triple Egg Juggle' : eggs.length > 1 ? 'Double Egg Juggle' : n < 2 ? 'Egg Catch' : 'Egg Catch x' + n, gain, { q, quiet: n < 3 });
          if (n >= 4) K.react('all', n > 6 ? 'gasp' : 'wow', Math.min(1, .3 + n * .07)); if (n === 7) TF.cam.punch(.3); continue; }

        /* ---- crack: high toss, be under it, press on landing ---- */
        const egg = eggs[0]; eggs.slice(1).forEach(e => { TF.toWorld(e); K.scene(k, function* () { yield k.slide(e, [BOWL[0], .2, BOWL[2]], .35, { arc: .7, spin: [1, 0, 1] }); bag.del(e); }); }); eggs = [egg]; H.load = null;
        yield k.anim(.1, u => { H.tilt = .35 * u; egg.scl = [1 + .12 * u, 1 - .16 * u, 1 + .12 * u]; });
        const f = fly(egg), r = yield k.toss({ node: egg, from: [H.pos[0], H.pos[1] + .08, H.pos[2]], to: st, T: 1.22, H: 2.3, r: .33, win: .125, press: true, label: 'Crack!', spins: [3, 0, 0], onFly: u => { f(u); if (u > .82) H.tilt = .9 * C((u - .82) * 7); } }); land1(egg); H.tilt = 0;
        if (!r.ok) { if (r.caught) { eggs = [egg]; seat(); K.sfx('catch'); k.say('Caught it whole!', null, 'good'); continue; }
          const p = r.pos.slice(); bag.del(egg); if (r.why === 'away' && Math.random() < .35 && TF.guests.count()) { headshot(k, [p[0], .1, p[2]]); k.fail(TF.pick(HAT), { at: p, kind: 'head' }); } else { splat(k, p); k.fail(r.why === 'early' ? 'Too early! Shell shower.' : r.why === 'late' ? 'Too late! Crunch.' : TF.pick(FLOOR), { at: p, kind: 'splat' }); K.react('all', 'laugh', .7); } yield k.wait(.25); return 'bail'; }
        bag.del(egg); k.grade(r.q === 'perfect' ? 'perfect' : 'good'); k.land('Edge Crack', 9, { q: r.q, at: [st[0], .9, st[1]] }); break;
      }

      /* ---- the two halves part, the white drops and spreads ---- */
      d.node.pos = [st[0], 0, st[1]]; const nth = S0.eggN = S0.eggN || 0, art = d.data.art = new Art(d, nth + 1), hy = .62; d.node.add(art.node); d.food = art.node;
      const shell = bag.add(TF.food.make('eggshell')); shell.pos = [st[0], hy, st[1]]; if (shell.open) shell.open(0); K.sfx('crack', { at: shell.pos }); K.fx('sparks', [st[0], hy, st[1]], 10, '#fff3d0'); K.fx('ring', [st[0], hy, st[1]], TF.pal.gold);
      for (let i = 0; i < 9; i++) TF.puff({ pos: [st[0], hy + .15, st[1]], vel: [TF.rand(-1.6, 1.6), TF.rand(.6, 2.4), TF.rand(-1, 1.4)], size: .028, life: .7, color: '#f1dcc2', shape: 4, grav: 8, floor: .02, spin: 9 });
      const yolk = bag.add(TF.food.make('yolk')); yolk.scale = .8; TF.cam.punch(.22);
      yield k.anim(.2, u => { if (shell.open) shell.open(u * .55); shell.pos[1] = hy + .12 * u; yolk.pos = [st[0], L(hy, .04, u * u), st[1]]; yolk.scale = [.72 - .1 * u, .85 + .3 * u, .72 - .1 * u]; }, t => t);
      art.want = .56; art.kick(3); K.sfx('sizzle', { at: [st[0], 0, st[1]] }); K.fx('steam', [st[0], .1, st[1]], 5); K.fx('sizzle', [st[0], .03, st[1]], .8);
      /* shell halves tumble off to the sides */
      const hs = shell.halves || [shell]; bag.keep(shell); hs.forEach((h, i) => { TF.toWorld(h); K.scene(k, function* (add) { add(h); const fl = K.fling(h, [i ? 1.7 : -1.9, 2.8, .8], [5 * (i ? 1 : -1), 3, i ? -7 : 8], { hit: () => K.sfx('tap', { vol: .3, pitch: 1.7 }) }); yield k.wait(1.25, (u, dt) => { fl(dt); if (u > .8) { const s = C((1 - u) * 5) + .001; h.scl = [s, s, s]; } }); }); }); if (shell.halves) { k.unprop(shell); }

      /* ---- draw with the yolk ---- */
      const D = DRAW[nth % DRAW.length]; S0.eggN = nth + 1; const path = D.f(st[0], st[1] + (D.dz || 0), D.s * 1.1), a = path[0]; art.want = .84;
      yield k.anim(.16, u => { yolk.pos = [L(st[0], a[0], u), .035 + .1 * Math.sin(u * Math.PI), L(st[1], a[1], u)]; yolk.scale = .75; });
      k.say(D.name.replace(/^Yolk /, 'Draw a ').replace(/^(Sunny|Lucky|Hypno|Thunder)/, 'Draw: $1'), [st[0], .75, st[1] - .5], 'good');
      let cnt = 0, lastS = 0; const tv = k.trace({ path, time: 5, wait: false, label: D.name, onInk: (x, z, m) => { art.dab(x - st[0], z - st[1]); cnt++; const s = Math.max(.3, .75 - cnt * .0036); yolk.pos = [x, .035, z]; yolk.scale = [s * 1.1, s * .85, s * 1.1]; if (cnt - lastS > 14) { lastS = cnt; K.sfx('draw', { vol: .5, pitch: 1 + cnt * .002 }); art.kick(.4); } } });
      /* a caramel guide line that reads on egg white (the core guide is white) */
      const tu = tv.update; tv.update = function (dt) { tu.call(this, dt); H.pos[0] += .04; H.pos[2] += .09;   /* blade sits behind the yolk so the line stays visible */ const P = this.pts; for (let i = 0; i < P.length - 1; i++) if (!this.cov[i] && i % 2 === 0) TF.marks.seg(P[i], P[i + 1], { color: '#b04a08', alpha: .95, width: .024, y: .075, glow: 1 }); };
      const r2 = yield tv; H.tilt = 0; bag.del(yolk); art.finish(); const sc = r2.score, big = sc >= .85;
      if (D.dots) D.dots.forEach(q => art.dot(q[0], q[1] + (D.dz || 0), q[2]));
      k.grade(sc >= .85 ? 'perfect' : 'good'); art.want = .9; art.kick(big ? 5 : 2.4); art.white.mat.p[1] = big ? .7 : sc > .6 ? .35 : 0;
      if (sc >= .35) { k.land(D.name, 20 * Math.pow(sc, 1.4), { q: r2.q, at: [st[0], .7, st[1]], big: big ? .55 : .25 }); K.fx('ring', [st[0], .1, st[1]], TF.pal.gold); K.react('all', big ? D.react : 'cheer', big ? .9 : .4); if (big) { K.fx('burst', [st[0], .2, st[1]], '#ffcf5a', 18); k.say(D.say, [st[0], 1.05, st[1] - .3], 'perfect'); } }
      else { k.land('Abstract Art', 20 * Math.pow(sc, 1.4), { q: 'ok', at: [st[0], .7, st[1]], big: 0 }); k.say(TF.pick(['Is that... modern art?', 'A potato! No? A cloud?', 'The critics are divided.']), [st[0], 1.05, st[1] - .3], 'late'); K.react('all', 'laugh', .6); }
      /* a beat to admire it: scoop, lift, settle */
      yield k.anim(.26, u => { const q = Math.sin(u * Math.PI); d.node.scale = 1 + .08 * q; d.node.pos[1] = .16 * q; H.tilt = -.3 * q; }, t => t); d.node.pos[1] = 0; d.node.scale = 1;
      d.data.D = D; d.data.score = sc;
    } finally { bag.empty(); }
  },

  *serve(k, d) {
    const g = k.G.nextGuest(), p = TF.guests.plate(g), H = k.hand, a = d.data.art, n = d.node, D = d.data.D || DRAW[0], bag = K.bag(k);
    try {
      if (k.style === 'sky') {
        /* launch: the whole egg flies to the plate, press as it lands */
        yield k.anim(.14, u => { n.pos[1] = -.0 + .02 * u; n.scale = [.66 + .08 * u, .66 * (1 - .5 * u), .66 + .08 * u]; H.tilt = .4 * u; }); K.sfx('whoosh'); const from = n.pos.slice(), to = [p[0], p[1] + .02, p[2]], tr = bag.trail({ color: TF.pal.gold, width: .09, life: .35 });
        const r = yield k.press({ at: [p[0], p[1] + .02, p[2]], T: 1.05, win: .17, r: .42, label: 'Land it!', onFly: u => { const e = Math.min(u, 1); n.pos = TF.arc(from, to, 2.1, e); n.rot = [-TAU * 2 * e, 0, 0]; const v = .1 * Math.sin(u * 30); n.scale = [.62 + v * .3, .62, .62 - v * .3]; H.tilt = -.5 * (1 - e); if (tr) tr.push(n.pos); } });
        if (r.ok) { n.pos = to; n.rot = [0, 0, 0]; if (a) a.kick(4); k.land('Flying Egg', 9, { q: r.q, at: [p[0], .9, p[2]] }); K.fx('ring', to, TF.pal.perfect); K.react(g, 'wow', 1); }
        else { const h = K.head(g); yield k.slide(n, h, .16, {}); n.rot = [.25, 0, .1]; K.sfx('splat', { at: h }); K.fx('splat', h, '#ffc030'); K.react(g, 'splat', 1); K.react('all', 'laugh', .7); k.grade('over'); k.fail('That is a hat now.', { at: h, kind: 'head' }); yield k.wait(.55, u => { n.pos[1] = h[1] - .05 * u; n.rot[2] = .1 + .12 * Math.sin(u * 16); }); yield k.slide(n, to, .28, { arc: .2 }); n.rot = [0, 0, 0]; }
      } else {
        /* slide under, lift, glide along the steel, hop onto the plate */
        const s = n.pos.slice(), my = [p[0] * .7 + s[0] * .3, .03, -1.32]; H.tilt = .5; K.sfx('scrape', { vol: .6 });
        yield k.anim(.12, u => { n.pos[1] = .05 * u; n.rot[0] = .22 * u; });
        yield k.anim(.3, u => { const b = 4 * u * (1 - u) * .22; n.pos = [L(s[0], my[0], u) + b, .05, L(s[2], my[2], u)]; n.rot = [.22 * (1 - u), .5 * u, -.15 * Math.sin(u * Math.PI)]; }, t => t * t * (3 - 2 * t));
        yield k.slide(n, [p[0], p[1] + .02, p[2]], .24, { arc: .42, ease: t => t }); n.rot = [0, 0, 0]; if (a) a.kick(3.5); }
      n.scale = .62; const q = d.q; if (d.data.score > .85 && q === 'perfect') k.say(D.id === 'heart' ? 'Doki doki!' : D.say, [p[0], 1.6, p[2]], 'perfect'), K.react(g, 'love', 1);
      /* hand the finished egg to the plate */
      const out = TF.node({ name: 'eggPlated', kids: [] }); if (a) { a.white.scl = [a.size, 1, a.size]; out.add(a.node); a.node.scale = .62; d.food = null; } k.prop(out); out.pos = [p[0], p[1] + .02, p[2]]; k.plate({ guest: g, node: out });
    } finally { bag.empty(); }
  } });
})();

