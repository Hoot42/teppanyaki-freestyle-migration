/* TeppanYaki: Freestyle — the freestyle trick system.
   1. helpers (props, trails, transient marks, camera-safe flashes)
   2. sequence reader: tap / flick / hold / circle tokens -> trick, with buffering and chaining
   3. the tricks
   4. the fire opener */
(() => {
'use strict';
const TF = window.TF, G = TF.game, I = TF.input, V = TF.v, C = TF.clamp, L = TF.lerp, TAU = Math.PI * 2, H = TF.hand, H2 = TF.hand2, E = TF.ease, GE = TF.geo;

/* ================= 1. helpers ================= */
const fx = (n, ...a) => { if (TF.fx && TF.fx[n]) TF.fx[n](...a); };
const sfx = (n, o) => { if (TF.audio && TF.audio.sfx) TF.audio.sfx(n, o || {}); };
const crowd = (kind, s = .6, who = 'all') => { if (TF.guests && TF.guests.react) TF.guests.react(who, kind, s); };
const pose = (n, s) => { if (TF.chef && TF.chef.pose) TF.chef.pose(n, s); };
const swell = (k, s) => { if (TF.set && TF.set.react) TF.set.react(k, s); };
const calm = () => TF.opt.motion, noFlash = () => TF.opt.flash;
const F = x => TF.fxd(x), hx = () => C(H.pos[0], F(-2.6), F(2.6)), hz = () => C(H.pos[2], .05, 1.05);     // hand position kept on the front row
const at3 = (y = .1) => [hx(), y, hz()];
/* keep a function running every step for as long as a verb is active */
const during = (v, fn) => { const u = v.update; v.update = function (dt) { u.call(v, dt); if (!v.done) fn(dt, v); }; return v; };

/* one glow light at a time per trick: set glow = {pos,col,p}; flashed once per drawn frame */
let glow = null;
/* short-lived grill graphics: shock rings, light cracks, puddles. life in game seconds */
let waves = [];
const shock = (x, z, o = {}) => { if (waves.length < 26) waves.push(Object.assign({ ty: 'ring', x, z, t: 0, T: .5, r: 1.2, color: TF.pal.gold, w: .09 }, o)); };
const cracks = (x, z, n = 9, len = 1.5, color = '#ffd9a0') => { const segs = []; for (let i = 0; i < n; i++) { let a = i / n * TAU + TF.rand(-.2, .2), p = [x + Math.cos(a) * .12, z + Math.sin(a) * .12]; const m = 4, l = len * TF.rand(.55, 1); for (let j = 0; j < m; j++) { a += TF.rand(-.55, .55); const q = [p[0] + Math.cos(a) * l / m, p[1] + Math.sin(a) * l / m * .8]; segs.push([p, q, (j + 1) / m]); p = q; } } waves.push({ ty: 'crack', segs, t: 0, T: .95, color }); };
const drawWaves = dt => { let j = 0; for (const w of waves) { w.t += dt; if (w.t >= w.T) continue; const u = w.t / w.T; waves[j++] = w; if (u < 0) continue;
  if (w.ty === 'ring') TF.marks.ring(w.x, w.z, .08 + w.r * E.out(u), { color: w.color, width: w.w * (1 - u * .75), alpha: 1 - u * u, glow: 2.4 });
  else if (w.ty === 'disc') TF.marks.disc(w.x, w.z, w.r * (w.grow ? E.out(C(u * 3)) : 1), { color: w.color, alpha: (w.a || .4) * (1 - u), soft: w.soft === undefined ? .6 : w.soft, glow: w.glow || 1 });
  else if (w.ty === 'art') for (const p of w.pts) { TF.marks.disc(p[0], p[1], .062, { color: u < .4 ? '#ff7a1c' : '#c8300a', alpha: .95 * (1 - u), soft: .5, glow: 1.9 * (1 - u * .6) }); if (TF.rand() < .02 * (1 - u)) w.flame(p, 1 - u * .5); }
  else for (const [a, b, k] of w.segs) if (u * 5 > k * .8) TF.marks.seg(a, b, { color: w.color, alpha: 1 - u, width: .035 * (1 - k * .7) * (1 - u * .5), glow: 3.2 }); } waves.length = j; };

/* ---- shared prop models (built once, reused; never disposed) ---- */
let M = null; const mats = () => M || (M = {
  steel: TF.mat({ color: '#dfe3ea', metal: 1, rough: .2 }), brass: TF.mat({ color: '#e8b44c', metal: 1, rough: .26 }), wood: TF.mat({ color: '#6d3416', rough: .38, coat: .7 }), wrap: TF.mat({ color: '#a51f26', rough: .55, coat: .2 }),
  salt: TF.mat({ color: '#d5cdbf', rough: .2, coat: .8 }), pepper: TF.mat({ color: '#2b2024', rough: .25, coat: .9 }), egg: TF.mat({ color: '#dcbd9c', rough: .42, sss: .5, coat: .25 }), hat: TF.mat({ color: '#d9d3c8', rough: .85, sss: .12, double: true }), band: TF.mat({ color: '#c4262e', rough: .5 }),
  glass: TF.mat({ color: '#c98a1c', rough: .08, coat: 1, sss: .5 }), label: TF.mat({ color: '#f7ead0', rough: .6 }), lemon: TF.mat({ color: '#e0aa12', rough: .45, sss: .35, coat: .3 }), leaf: TF.mat({ color: '#3f9c45', rough: .5, sss: .3 }), shrimp: TF.mat({ color: '#ff8a5e', rough: .35, sss: .5, coat: .5 }),
  storm: TF.mat({ color: '#000000', pat: 'tricks_storm', p: [0, 0, 0, 0], blend: 'add', double: true, unlit: true }), oil: TF.mat({ color: '#d98a1a', rough: .06, coat: 1, pat: 'tricks_oil', p: [0, 0, 0, 0], blend: 'alpha' })
});
/* swirling tornado skin: uP = [strength, spin angle, heat 0..1, -] */
TF.pattern('tricks_storm', `float h=vO.y/1.9;float a=atan(vO.z,vO.x);
 float k=0.;for(int i=0;i<2;i++){float f=float(i);k+=pow4(.5+.5*sin(a*(2.+f)+h*(17.+f*9.)-uP.y*(1.+f*.35)+f*2.1))*(1.-f*.35);}
 float n=vnoise(vec3(cos(a)*2.2,h*5.-uP.y*.35,sin(a)*2.2));k*=.3+1.3*n;k+=.12*n;
 vec3 c=uP.z<.4?mix(vec3(.16,.42,1.),vec3(1.1,.72,.3),smoothstep(0.,.4,uP.z)):mix(vec3(1.1,.72,.3),mix(vec3(1.9,.75,.08),vec3(1.7,.2,.02),h),smoothstep(.4,.8,uP.z));
 s.emit=c*.8;s.alb=vec3(0.);s.alpha=clamp(k*uP.x*smoothstep(0.,.12,h)*smoothstep(1.,.45,h),0.,1.);`);
/* oil film poured left to right: uP = [front 0..1, burn front 0..1, -, -] */
TF.pattern('tricks_oil', `float x=vU.x;float mid=.5+.16*sin(x*9.4);float n=fbm(vec3(vO.x*1.1,vO.z*1.6,1.7));
 float d=abs(vU.y-mid)+(n-.5)*.22;float front=smoothstep(uP.x,uP.x-.05,x+(n-.5)*.06);
 float body=smoothstep(.27,.2,d)*front;float edge=smoothstep(.2,.26,d)*body;
 float cap=smoothstep(.0,.06,x+(n-.5)*.05-abs(vU.y-mid)*.12);body*=cap;s.alb=mix(vec3(.30,.10,.008),vec3(.62,.27,.03),n);s.emit=vec3(.42,.16,.015)*(.04+edge*.8)+vec3(3.,.9,.12)*smoothstep(.06,0.,abs(x-uP.y))*step(.001,uP.y);
 s.N=bump(s.N,n*.25-edge*.25,.25);s.alpha=body*(.55+.3*edge)*(1.-smoothstep(.0,.35,uP.y-x));`);
const BUILD = {
  /* pivot in the middle of the tool so throws spin cleanly. blade -z, handle +z */
  spat() { const n = TF.node({ name: 'trickSpat' }), own = TF.chef && TF.chef.spatulaNode && TF.chef.spatulaNode(); if (own) { own.pos = [0, 0, -.34]; own.rot = [0, 0, 0]; return n.add(own); } return BUILD.plainSpat(); },
  plainSpat() { const m = mats(), n = TF.node({ name: 'trickSpat' }), blade = GE.extrude([[-.2, -.3], [.2, -.3], [.235, -.22], [.17, .2], [.07, .3], [-.07, .3], [-.17, .2], [-.235, -.22]], .028, .01).move(0, -.014, -.34);
    n.add(TF.node({ geo: blade, mat: m.steel }), TF.node({ geo: GE.tube([[0, 0, -.1], [0, .03, .08], [0, .1, .26]], .034, 10), mat: m.steel }), TF.node({ geo: GE.merge([GE.torus(.062, .02, 18, 8).rotX(Math.PI / 2 - .3).move(0, .105, .27), GE.sphere(.062, 14, 10).move(0, .27, .83)]), mat: m.brass }), TF.node({ geo: GE.tube([[0, .1, .26], [0, .16, .5], [0, .265, .82]], t => .052 + .016 * Math.sin(t * 3.1), 12), mat: m.wood }), TF.node({ geo: GE.tube([[0, .15, .46], [0, .185, .58]], .071, 12), mat: m.wrap })); return n; },
  salt: () => shakerModel('salt'), pepper: () => shakerModel('pepper'),
  egg() { return TF.node({ geo: GE.sphere(.16, 22, 16).scale(1, 1.28, 1).warp(p => [p[0] * (1 - p[1] * .35), p[1], p[2] * (1 - p[1] * .35)]), mat: mats().egg }); },
  lemon() { const n = TF.node({ geo: GE.sphere(.15, 20, 14).warp(p => { const k = Math.max(0, Math.abs(p[1]) - .1) * .9; return [p[0], p[1] * 1.12 + Math.sign(p[1]) * k, p[2]]; }).noise(.006, 26), mat: mats().lemon }); n.add(TF.node({ geo: GE.sphere(.07, 12, 8).scale(1.3, .16, .6), mat: mats().leaf, pos: [.07, .19, 0], rot: [0, 0, .4] })); return n; },
  tail() { const pts = Array.from({ length: 14 }, (_, i) => { const a = i / 13 * 3.6; return [Math.cos(a) * .15, Math.sin(a) * .15, 0]; }); return TF.node({ kids: [TF.node({ geo: GE.tube(pts, t => .035 + .055 * Math.sin(.25 + t * 2.5) + .006 * Math.sin(t * 38), 12), mat: mats().shrimp }), TF.node({ geo: GE.merge([-.5, .5].map(a => GE.sphere(.07, 10, 8).scale(.55, 1.25, .2).move(0, .08, 0).rotZ(a))), mat: mats().shrimp, pos: [-.15, -.05, 0], rot: [0, 0, 2.4] })] }); },
  /* chef's hat held upside down as a catcher: opening up */
  hat() { const m = mats(), n = TF.node({ name: 'trickHat' }), puff = GE.lathe([[0, -.3], [.2, -.33], [.36, -.29], [.46, -.17], [.45, -.06], [.37, .02], [.33, .04]], 60).warp(p => { const a = Math.atan2(p[2], p[0]), q = C((p[1] + .33) * 5), k = 1 + .045 * Math.sin(a * 14) * q + .03 * Math.sin(a * 5 + 1); return [p[0] * k, p[1], p[2] * k]; });
    n.add(TF.node({ geo: puff, mat: m.hat }), TF.node({ geo: GE.lathe([[.33, .0], [.335, .06], [.345, .27], [.335, .285], [.32, .27], [.31, .0], [.2, -.16], [0, -.2]], 44), mat: m.hat }), TF.node({ geo: GE.lathe([[.337, .06], [.35, .07], [.355, .15], [.345, .16]], 44), mat: m.band })); return n; },
  bottle() { const m = mats(); return TF.node({ kids: [TF.node({ geo: GE.lathe([[0, -.42], [.17, -.42], [.2, -.38], [.2, .08], [.17, .2], [.075, .32], [.065, .46], [0, .46]], 28), mat: m.glass }), TF.node({ geo: GE.lathe([[.204, -.26], [.206, -.25], [.206, 0], [.204, .01]], 28), mat: m.label }), TF.node({ geo: GE.merge([GE.cyl(.03, .05, .16, 14).move(0, .54, 0), GE.cyl(.085, .085, .06, 18, .01).move(0, .46, 0)]), mat: m.steel })] }); },
  storm() { return TF.node({ geo: GE.lathe(Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [.16 + .95 * u ** 1.25, u * 1.9]; }), 44), mat: mats().storm, shadow: false }); },
  oil() { return TF.node({ geo: GE.plane(6.2, 1.5, 24, 6), mat: mats().oil, shadow: false, reflect: false }); }
};
function shakerModel(k) { const m = mats(); return TF.node({ kids: [TF.node({ geo: GE.lathe([[0, -.24], [.125, -.24], [.15, -.21], [.135, .06], [.115, .1]], 22), mat: m[k] }), TF.node({ geo: GE.lathe([[.12, .09], [.128, .1], [.128, .17], [.1, .225], [.05, .25], [0, .255]], 22), mat: m.steel }), TF.node({ geo: GE.lathe([[.1475, -.1], [.1495, -.09], [.146, -.03], [.142, -.02]], 22), mat: m.brass })] }); }
const pool = {};
const warm = () => { for (const kind in BUILD) if (kind !== 'plainSpat') for (let i = 0; i < (kind === 'spat' ? 2 : 1); i++) pool[kind + i] = pool[kind + i] || BUILD[kind](); };
/* the thrown spatulas match the one the chef has equipped */
const restyle = () => { for (const i of [0, 1]) { const n = pool['spat' + i]; if (!n || used.includes(n)) continue; const f = BUILD.spat(); n.kids.slice().forEach(q => q.remove()); f.kids.slice().forEach(q => n.add(q)); } };
/* borrow a prop for the running trick; everything borrowed goes back when the trick ends, however it ends */
let used = [], trails = [];
const prop = (k, kind, i = 0) => { const id = kind + i, n = pool[id] || (pool[id] = BUILD[kind]()); n.scl = [1, 1, 1]; n.rot = [0, 0, 0]; n.pos = at3(.3); n.visible = true; k.prop(n); used.push(n); return n; };
const trail = (color, width = .07, life = .3) => { if (TF.simming) return { push() { }, kill() { } }; const t = TF.trail({ color, width, life, glow: 2.2 }); trails.push(t); return t; };
const giveBack = () => { for (const n of used) { n.remove(); G.temp = G.temp.filter(q => q !== n); } used = []; for (const t of trails) t.kill(); trails = []; };
const restHand = () => { H.twirl = 0; H.tilt = 0; H.lift = 0; H.hidden = false; H2.t = Math.min(H2.t, .05); glow = null; };
const second = (x, y, z, t = .15) => { H2.target = [x, y, z]; H2.t = t; };

/* small custom verbs */
/* wait for the button that ended the last verb to come up, so its release is not read as a new tap */
class Settle extends TF.Verb { update(dt) { this.t += dt; if (this.fn) this.fn(this.t); if (!I.down || this.t > .32) this.finish(true); } }
/* recovery: the tail of a trick. Moves made here are remembered and start the next trick at once: this is what makes chains flow */
class Recover extends TF.Verb {
  update(dt) { this.t += dt; if (this.fn) this.fn(C(this.t / this.T)); if (this.t >= this.T && !(I.down && (this.seen || this.t < this.T + .3))) this.finish(true); if (this.t > this.T + 1.2) this.finish(true); }
  on(ty, d) { if (ty === 'down') this.seen = true; R.feed(ty, d, true, this.seen); }
}
/* wipe the steam: drag across, or flick left / right */
class Wipe extends TF.Verb {
  start() { this.time = 1.9; this.d = 0; this.x = I.g[0]; }
  update(dt) { this.t += dt; const x = I.g[0]; if (I.down) this.d += Math.min(.4, Math.abs(x - this.x)); this.x = x; const z = this.z, m = (Math.sin(this.t * 6) + 1) / 2; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) TF.marks.arrow(this.cx + s * (.4 + i * .32 + m * .12), z, s > 0 ? 0 : Math.PI, .16, { color: TF.pal.gold, alpha: .9 - i * .22 }); if (this.fn) this.fn(dt); if (this.d > 1.3) this.finish({ ok: true, t: this.t }); else if (this.t > this.time) this.finish({ ok: false }); }
  on(ty, d) { if (ty === 'flick' && (d.dir === 'left' || d.dir === 'right')) this.finish({ ok: true, t: this.t }); }
  bot(b, dt) { if (this.t < .1 + b.lag) return; if (!this.bd) { this.bd = 1; this.bx = I.g[0]; b.down(); } this.bx += (this.cx > 0 ? -5 : 5) * dt; if (this.bd === 1) { b.set([this.bx, .06, this.z]); if (this.d > 1.2) { this.bd = 2; b.up(); } } }
  end() { }
}
/* push-or-bail question. Only gestures count (a plain press or release never answers it); E = take the safe option */
const ask = (k, more, stop, time = 1.5, fn) => { const o = [Object.assign({ id: 'more', act: 'tap', more: true }, more), Object.assign({ id: 'stop', act: 'down' }, stop)], v = k.choice({ opts: o, time, def: 'stop', at: [hx(), .9, hz()] }); v.on = (ty, d) => { const a = ty === 'flick' ? d.dir : ty; if (ty === 'bail') v.finish('stop'); else if (ty === 'tap' || ty === 'flick') { const q = o.find(p => p.act === a); if (q) v.finish(q.id); } }; return fn ? during(v, fn) : v; };
const settle = fn => new Settle({ fn }), recover = (T, fn) => new Recover({ T, fn });
const line = a => TF.pick(a);
/* a tool dropped on steel: bounces, clatters, lies there for a moment */
const clatter = function* (k, n, p, o = {}) { const a = [p[0], .1, p[2] === undefined ? p[1] : p[2]], dx = (o.dir || (a[0] > 0 ? 1 : -1)) * .6, r = n.rot.slice(); sfx(o.sfx || 'clang', { at: a }); fx('sparks', a, 12); shock(a[0], a[2], { color: TF.pal.bad, r: .7 }); yield k.anim(.6, u => { const b = Math.abs(Math.sin(u * Math.PI * 2.5)) * (1 - u) * .55; n.pos = [a[0] + dx * u, .05 + b, a[2] + .25 * u]; n.rot = [r[0] * (1 - u) + (1 - u) * 5, r[1] + u * 7, (1 - u) * 3]; }, t => t); };
/* catching the tool: snap, little dip, back to rest. Runs inside the recovery so it never costs time */
const snap = (q, at, T = .2) => { H.hidden = false; const c = q === 'perfect' ? TF.pal.perfect : TF.pal.gold; sfx('catch', { at }); shock(at[0], at[2], { color: c, r: q === 'perfect' ? 1 : .6 }); if (q === 'perfect') { fx('sparks', [at[0], .25, at[2]], 14, c); star([at[0], .55, at[2]]); } return recover(T, u => { H.lift = Math.sin(u * Math.PI) * (q === 'perfect' ? .42 : .22); H.twirl = q === 'perfect' ? E.out(u) * TAU : 0; H.tilt = -Math.sin(u * Math.PI) * .4; }); };
const star = p => { if (!TF.simming) TF.puff({ pos: p, size: .1, size2: .75, life: .38, color: '#fff3c0', shape: 6, add: true, glow: 3, rot: 0 }); };

/* ================= 2. sequence reader ================= */
const gap = () => I.thumb ? .4 : .28, RING = ['up', 'right', 'down', 'left'];
const R = {
  buf: [], at: 0, queue: [], seen: false, path: [], swallow: false, hinted: false, last: null, preT: 0,
  usable: () => Object.values(TF.trickDefs).filter(t => t.seq && G.has(t.id) && (!G.S || G.S.tricks || TF.tricks.owned().includes(t.id))),
  seqs: t => t.alt ? [t.seq, ...t.alt] : [t.seq],
  /* three quarter-turns of keys in one direction (S A W, D S A …) count as a circle */
  keyCircle(b) { if (b.length !== 3) return false; const i = b.map(x => RING.indexOf(x)); if (i.includes(-1)) return false; const s = (i[1] - i[0] + 4) % 4; return (s === 1 || s === 3) && (i[2] - i[1] + 4) % 4 === s; },
  /* gesture events in, tokens out. late = we are inside a recovery: remember instead of starting */
  feed(ty, d, late, seen = R.seen) {
    if (ty === 'down') { R.seen = true; R.path = [[I.x, I.y]]; R.p0 = I.downAt; R.swallow = R.held = false; return; }
    if (ty === 'move') { if (I.down && R.path.length) { const p = R.path[R.path.length - 1], u = I.rect.height * .012; if (Math.hypot(I.x - p[0], I.y - p[1]) > u && R.path.length < 240) R.path.push([I.x, I.y]); } return; }
    if (ty === 'up') { const m = R.p0 !== I.downAt || (d && d.t === 9) ? null : R.circle() ? ['circle'] : R.bend(); if (m) { R.swallow = true; for (const q of m) R.token(q, late); } R.path = []; return; }
    if (ty !== 'tap' && ty !== 'flick' && ty !== 'hold') return;
    const key = d && d.src === 'key' && ty === 'flick';
    if (!key && d && d.src && !seen) return;              // the press belonged to something else
    if (R.swallow && ty !== 'hold') { R.swallow = false; return; }
    if (ty === 'tap' && R.held) { R.held = false; return; } R.held = ty === 'hold';
    R.token(ty === 'flick' ? d.dir : ty, late); },
  /* a finger may draw two moves as one bent stroke: down and across, or there and back */
  bend() { if (!I.thumb || I.now - I.downAt > 1) return null; const p = R.path.concat([[I.x, I.y]]), n = p.length, a = p[0], z = p[n - 1], D = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1]), W = (u, v) => Math.abs(v[0] - u[0]) > Math.abs(v[1] - u[1]) ? (v[0] > u[0] ? 'right' : 'left') : (v[1] > u[1] ? 'down' : 'up'); let s = 0, c = null; for (let i = 1; i < n - 1; i++) { const l = D(a, p[i]) + D(p[i], z); if (l > s) { s = l; c = p[i]; } } if (!c || Math.min(D(a, c), D(c, z)) < 20 || s < D(a, z) * 1.18) return null; const m = [W(a, c), W(c, z)]; return m[0] !== m[1] && R.usable().some(t => R.seqs(t).some(q => q.length === 2 && q[0] === m[0] && q[1] === m[1])) ? m : null; },
  circle() { const p = R.path, n = p.length; if (n < 7) return false; let turn = 0, len = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { x0 = Math.min(x0, p[i][0]); x1 = Math.max(x1, p[i][0]); y0 = Math.min(y0, p[i][1]); y1 = Math.max(y1, p[i][1]); if (i) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (i > 1) { const a = Math.atan2(p[i - 1][1] - p[i - 2][1], p[i - 1][0] - p[i - 2][0]), b = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]); let q = b - a; while (q > Math.PI) q -= TAU; while (q < -Math.PI) q += TAU; if (Math.abs(q) < 2.2) turn += q; } } const h = I.thumb ? 500 : I.rect.height, w = x1 - x0, g = y1 - y0; return Math.abs(turn) > 4.5 && Math.min(w, g) > h * .035 && Math.max(w, g) < h * .75 && len > h * .15; },
  token(t, late) { if ((late || G.focus) && I.thumb && (t === 'tap' || t === 'up' || t === 'hold')) { const q = G.foodAt(I.fdx, I.fdy); if (q && G.ripe(q)) { G.next = [q, t === 'up' && G.has('sky') ? 'sky' : 'flip', I.now]; return; } } if (late) { if (R.queue.length < 3) R.queue.push(t); return; }
    if (G.focus) { if (R.queue.length < 3) R.queue.push(t); return; }
    R.buf.push(t); R.at = I.now; R.resolve(); },
  resolve() { const b = R.buf, us = R.usable(), eq = s => s.length === b.length && s.every((x, i) => x === b[i]), pre = s => s.length > b.length && b.every((x, i) => x === s[i]);
    if (R.keyCircle(b)) { const c = us.find(t => R.seqs(t).some(s => s.length === 1 && s[0] === 'circle')); if (c) return R.fire(c, 3); }
    const ex = us.find(t => R.seqs(t).some(eq)), longer = us.some(t => R.seqs(t).some(pre)) || (b.length === 2 && us.some(t => t.seq[0] === 'circle') && R.keyCircle([...b, RING[(2 * RING.indexOf(b[1]) - RING.indexOf(b[0]) + 4) % 4]]) && !ex);
    if (ex && !longer) return R.fire(ex, b.length);
    if (ex || longer) { R.windup(); return; }
    R.expire(); },
  /* time is up or the last move fits nothing: play the longest trick at the front, keep the rest */
  expire() { const b = R.buf, us = R.usable(); for (let n = b.length; n > 0; n--) { const h = b.slice(0, n).join(), t = us.find(q => R.seqs(q).some(s => s.join() === h)); if (t) return R.fire(t, n); }
    const h = b.join(); R.buf = []; R.teach(h); },
  fire(t, n) { const rest = R.buf.slice(n); R.last = { seq: R.buf.slice(0, n), at: I.now }; R.buf = []; R.preT = 0; R.queue = rest.concat(R.queue).slice(0, 3); TF.tricks.run(t.id); },
  /* the player did a move they have not bought: say so, once per shift */
  teach(h) { if (R.hinted || !h || !G.S || G.S.kind === 'demo') return; const t = Object.values(TF.trickDefs).find(q => q.seq && R.seqs(q).some(s => s.join() === h) && !R.usable().includes(q)); if (!t) return; R.hinted = true; const own = TF.tricks.owned().includes(t.id); G.say(own ? t.name + ' is not on tonight\'s set list' : 'Learn ' + t.name + ' in the shop', at3(.9), 'hint'); TF.emit('trickHint', { id: t.id, owned: own }); },
  /* the hand coils up while we wait to see whether a second move is coming */
  windup() { R.preT = .0001; },
  tick(dt) { if (R.preT) { R.preT += dt; const u = C(R.preT / .16); H.lift = -.05 * u; H.tilt = .35 * u; } if (R.buf.length && !G.focus && I.now - R.at > gap() && !(I.down && I.now - R.at < 1)) R.expire(); if (G.focus) return; if (!R.buf.length && R.preT) { R.preT = 0; H.lift = H.tilt = 0; } if (R.queue.length) { const t = R.queue.shift(); R.buf.push(t); R.at = I.now; if (!R.queue.length || R.buf.length > 2) R.resolve(); else { while (R.queue.length && R.buf.length < 3) R.buf.push(R.queue.shift()); R.expire(); } } },
  reset() { G.next = null; R.buf = []; R.queue = []; R.path = []; R.seen = R.swallow = R.held = false; R.preT = 0; R.last = null; }
};
/* catches "Up, Up" when Up alone already started a trick, so the hint still appears */
TF.on('input', ({ type, d }) => { if (type !== 'flick' || !R.last || !G.focus || !G.focus.info.trick || R.hinted) return; if (I.now - R.last.at < .4 && I.now > R.last.at) { const h = R.last.seq.concat(d.dir).join(); R.last = null; R.teach(h); } });

/* wrap a trick body so hands, props and lights are always put back, even when the shift ends mid-air */
const def = (t, body) => { t.run = function* (k) { giveBack(); restHand(); k.m0 = G.staleMult(t.id); k.beat = (n, g, o = {}) => k.land(n, g, Object.assign({ mult: k.m0, beat: true }, o)); try { yield* body(k); } finally { giveBack(); restHand(); } }; return TF.trick(t); };

/* ================= 3. the tricks ================= */
TF.trick({ id: 'flip', name: 'Flip', jp: '返し', inherent: true, input: 'Tap ready food', how: 'Tap food when its ring turns ready, then catch it in the marked ring', gain: 5, cost: 0, tier: 1, blurb: 'Where every chef begins. Up it goes, over it turns, home it comes.' });
TF.trick({ id: 'sky', name: 'Sky Flip', jp: '天空返し', inherent: true, input: 'Flick up on ready food', how: 'Flick up on ready food: higher, further, worth far more', gain: 13, cost: 45, tier: 2, blurb: 'Dinner leaves the building. Be there when it comes back.' });

let spinN = 0;
def({ id: 'spin', name: 'Spatula Spin', jp: '回転', seq: ['tap'], how: 'Tap empty grill', gain: 5, cost: 0, tier: 1, blurb: 'A flash of steel between dishes. Never misses, but the crowd has seen it before.' }, function* (k) {
  const v = spinN++ % 3, dir = spinN % 2 ? 1 : -1, tr = trail(TF.pal.trick, .06, .22); sfx('whoosh', { at: at3(), vol: .5, pitch: 1.2 });
  yield k.anim(.3, u => { const s = Math.sin(u * Math.PI); H.lift = -.05 * (1 - u) + s * (v === 1 ? .75 : .42); if (v === 1) { H.tilt = -E.inOut(u) * TAU; H.twirl = 0; } else { H.twirl = dir * E.inOut(u) * TAU * (v === 2 ? 3 : 2); H.tilt = s * .35; } const a = H.twirl; tr.push([H.pos[0] - Math.sin(a) * .5, H.pos[1] + .05, H.pos[2] - Math.cos(a) * .5]); }, t => t);
  H.twirl = H.tilt = 0; sfx('tap', { at: at3(), pitch: 1.3 }); shock(hx(), hz(), { r: .5, T: .3 }); k.land('Spatula Spin', 5); yield recover(.08, u => { H.lift = .06 * Math.sin(u * Math.PI); }); });

def({ id: 'toss', name: 'Spatula Toss', jp: '投げ', seq: ['up'], how: 'Flick up, then press as it lands in the ring', gain: 10, cost: 20, tier: 1, blurb: 'Throw your only tool at the ceiling. Look calm.' }, function* (k) {
  const sp = prop(k, 'spat'), h = at3(.2); H.hidden = true; sp.pos = h; const tr = trail('#cfe6ff', .08, .28), sg = k.rng() < .5 ? 1 : -1; sfx('toss', { at: h }); pose('pointsky', .7); crowd('gasp', .25);
  const r = yield k.toss({ node: sp, from: h, to: TF.landing(h[0], h[2], .8), T: .9, H: 1.75, r: .48, win: .23, press: true, spins: [-2, sg, 0], y: .2, onFly: () => tr.push(sp.pos) });
  if (r.ok) { sp.visible = false; k.land('Spatula Toss', 10, { q: r.q }); yield snap(r.q, r.pos); return; }
  k.fail(line(r.why === 'early' ? ['Clapped at thin air!', 'Caught it. In your mind.'] : ['Clang! The floor caught it.', 'The spatula has left the chat.', 'Gravity one, chef nil.']), { at: r.pos }); yield* clatter(k, sp, r.pos); yield recover(.12); });

def({ id: 'double', name: 'Double Toss', jp: '二刀流', seq: ['up', 'up'], how: 'Flick up twice, press for each catch', gain: 15, cost: 95, tier: 2, blurb: 'Both spatulas up. Both hands empty. Everybody hold your breath.' }, function* (k) {
  const a = prop(k, 'spat'), b = prop(k, 'spat', 1), h = at3(.2); H.hidden = true; const s = h[0] > 0 ? -1 : 1, A = [C(h[0] - s * .35, F(-2.5), F(2.5)), h[2]], B = [C(h[0] + s * .6, F(-2.5), F(2.5)), C(h[2] - .1, .1, .9)], top = [h[0] + s * .35, 2.5, h[2] - .1];
  a.pos = h.slice(); b.pos = [h[0] + s * .3, .2, h[2]]; const b0 = b.pos.slice(), t1 = trail('#ffd9a0', .08), t2 = trail('#a8d8ff', .08); sfx('toss', { at: h }); sfx('toss', { at: h, pitch: 1.25 }); pose('juggle', 1.2); crowd('gasp', .5);
  const r = yield k.toss({ node: a, from: h, to: A, T: .85, H: 1.5, r: .5, win: .2, press: true, spins: [-2, 0, 0], y: .2, onFly: u => { const e = C(u), q = 1 - (1 - e) ** 2; b.pos = [L(b0[0], top[0], e), L(b0[1], top[1], q), L(b0[2], top[2], e)]; b.rot = [-e * TAU * 1.5, e * TAU, 0]; t1.push(a.pos); t2.push(b.pos); } });
  if (!r.ok) { k.fail(line(['Two up, two down. Wrong down.', 'It is raining spatulas!']), { at: r.pos }); yield k.wait(.4, u => { b.pos = [L(top[0], B[0], u), top[1] * (1 - u * u) + .06, L(top[2], B[1], u)]; b.rot[0] -= .12; }); sfx('clang', { at: b.pos, pitch: 1.2 }); yield* clatter(k, a, r.pos); return; }
  a.visible = false; H.hidden = false; sfx('catch', { at: r.pos }); shock(A[0], A[1], { r: .6 }); k.say('One!', [A[0], .8, A[1]], r.q); H.lift = .15; b.rot = [0, 0, 0];
  const r2 = yield k.toss({ node: b, from: top, to: B, T: .68, H: .12, r: .48, win: .2, press: true, spins: [-2, 1, 0], y: .2, onFly: () => t2.push(b.pos) });
  if (!r2.ok) { k.fail(line(['One out of two. Lonely high five.', 'So close. So loud.']), { at: r2.pos }); yield* clatter(k, b, r2.pos); return; }
  b.visible = false; const q = r.q === 'perfect' && r2.q === 'perfect' ? 'perfect' : 'good'; second(B[0] - .5, .5, B[1], .4); k.land('Double Toss', 15, { q }); crowd('cheer', .6); yield snap(q, r2.pos, .24); });

def({ id: 'behind', name: 'Behind the Back', jp: '背面', seq: ['left', 'right'], how: 'Flick left then right, press as it comes round', gain: 9, cost: 60, tier: 2, blurb: 'It goes in one side and comes out the other. Ask no questions.' }, function* (k) {
  const sp = prop(k, 'spat'), h = at3(.25), to = [C(h[0] + .5, F(-2.3), F(2.4)), h[2]]; H.hidden = true; const tr = trail(TF.pal.trick, .09, .3), P = [h, [h[0] - 1.1, .7, 1.7], [h[0] - .7, 1.0, 2.75], [h[0] + .8, 1.1, 2.75], [h[0] + 1.5, 1.7, 1.75], [to[0] + .2, 1.35, to[1] + .25], [to[0], .25, to[1]]]; sfx('whoosh', { at: h, pitch: .9 }); pose('spin', .9);
  const cr = (u) => { const f = u * (P.length - 1), i = Math.min(P.length - 2, f | 0), t = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; return b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)); };
  let rt = 0; const r = yield k.press({ at: [to[0], .05, to[1]], T: .95, win: .22, r: .42, onFly: u => { const e = Math.min(u, 1); sp.pos = cr(e); sp.rot = [-e * TAU, e * TAU * 1.5, Math.sin(e * 3.1) * .8]; tr.push(sp.pos); if (e > .5 && !rt) { rt = 1; sfx('whoosh', { pitch: 1.3 }); crowd('wow', .4); } } });
  if (r.ok) { sp.visible = false; const p = [to[0], .2, to[1]]; k.land('Behind the Back', 9, { q: r.q, at: [to[0], .8, to[1]] }); yield snap(r.q, p); return; }
  k.fail(line(['Smacked yourself in the apron.', 'It went behind and stayed there.', 'Chef checks own pocket. Finds spatula.']), { at: [to[0], .2, to[1]] }); yield* clatter(k, sp, [to[0], .1, to[1]]); });

def({ id: 'cyclone', name: 'Cyclone', jp: '竜巻', seq: ['circle'], how: I.touch ? 'Draw a circle, then tap to go faster or flick down to bank it' : 'Draw a circle (keys: S, A, W), then tap to go faster or flick down to bank it', keys: ['down', 'left', 'up'], gain: 24, cost: 160, tier: 4, blurb: 'Two spatulas, one storm. The napkins never stood a chance.' }, function* (k) {
  const a = prop(k, 'spat'), b = prop(k, 'spat', 1), st = prop(k, 'storm'), c = [C(hx(), F(-1.7), F(1.7)), 0, C(hz(), .35, .75)], m = mats().storm; let w = 3, W = 10, ang = 0, rad = .3, pow = 0, heat = 0, lv = 0; H.hidden = true; m.p = [0, 0, 0, 0]; st.pos = c.slice(); const t1 = trail('#ffe0b0', .1, .22), t2 = trail('#a8dcff', .1, .22);
  const whirl = dt => { w = TF.damp(w, W, 4, dt); ang += w * dt; rad = TF.damp(rad, .72 + lv * .1, 5, dt); pow = TF.damp(pow, .75 + lv * .3, 3, dt); heat = TF.damp(heat, lv / 3, 3, dt); const y = .42 + lv * .13; [a, b].forEach((n, i) => { const q = ang + i * Math.PI; n.pos = [c[0] + Math.cos(q) * rad, y + .08 * Math.sin(q * 2), c[2] + Math.sin(q) * rad * .8]; n.rot = [.35, -q + Math.PI, -.45]; (i ? t2 : t1).push([c[0] + Math.cos(q) * (rad + .3), y, c[2] + Math.sin(q) * (rad + .3) * .8]); }); m.p = [pow, ang * .55, heat, 0]; const s = .66 + lv * .14; st.scl = [s, s * (.95 + lv * .1), s]; glow = { pos: [c[0], .8, c[2]], col: heat > .3 ? [1, .45, .12] : [.35, .55, 1], p: 1 + lv * 1.3 }; if (!TF.simming && TF.rand() < dt * (22 + lv * 26)) { const q = TF.rand(TAU), r = TF.rand(.3, .8); TF.puff({ pos: [c[0] + Math.cos(q) * r, .1, c[2] + Math.sin(q) * r * .8], vel: [-Math.sin(q) * (3 + lv), 1.6 + lv, Math.cos(q) * (3 + lv)], size: .03, life: .7, color: lv > 1 ? '#ff9030' : '#ffe6b0', shape: 1, add: true, stretch: .07, glow: 4, drag: .6 }); } };
  sfx('whoosh', { at: c, pitch: .7 }); pose('spin', 2); yield during(k.wait(.42), whirl); k.beat('Cyclone', 7, { at: [c[0], 1.4, c[2]] });
  const pay = [6, 8, 10], Ts = [.75, .64, .54]; let q = 'good';
  while (lv < 3) { yield during(settle(), whirl); const o = yield ask(k, { label: 'Faster', pay: '+' + pay[lv], risk: ['Tight', 'Tighter', 'Madness'][lv] }, { label: 'Slam it', pay: 'Bank it' }, 1.4, whirl); if (o !== 'more') break;
    W = 15 + lv * 6; sfx('whoosh', { at: c, pitch: 1 + lv * .2 }); yield during(settle(), whirl); const r = yield during(k.press({ at: [c[0], .05, c[2]], T: Ts[lv], win: .175 - lv * .02, r: .5 }), whirl);
    if (!r.ok) { sfx('miss'); crowd('dodge', 1); k.fail(line(['Lost both! Everybody down!', 'The storm has made landfall.', 'Chef is dizzy. The room is also dizzy.']), { at: c, kind: 'scatter' }); m.p[0] = 0; glow = null; const pa = a.pos.slice(), pb = b.pos.slice(); let hit = 0; yield k.anim(.65, u => { a.pos = V.lerp(pa, [-4.6, 1.2, -1.2], u); a.pos[1] += Math.sin(u * 3.1) * .9; b.pos = V.lerp(pb, [4.6, 1.4, -1], u); b.pos[1] += Math.sin(u * 3.1) * .8; a.rot[1] += .3; b.rot[1] -= .3; if (u > .85 && !hit) { hit = 1; sfx('clang', { pitch: .8 }); } }, t => t); return; }
    lv++; q = r.q; shock(c[0], c[2], { r: 1.1 + lv * .3, color: lv > 1 ? '#ff8a30' : TF.pal.gold }); k.beat('Faster!', pay[lv - 1], { q: r.q, at: [c[0], 1.4, c[2]] }); if (lv === 3) crowd('wow', 1); }
  /* finish: both blades slam down, the storm bursts */
  const pa = a.pos.slice(), pb = b.pos.slice(); yield k.anim(.16, u => { a.pos = V.lerp(pa, [c[0] - .3, .06, c[2]], u); b.pos = V.lerp(pb, [c[0] + .3, .06, c[2]], u); a.rot = [0, .3, 0]; b.rot = [0, -.3, 0]; m.p[0] = pow * (1 + u * .6); st.scl = [st.scl[0] * 1.03, st.scl[1] * 1.02, st.scl[2] * 1.03]; }, E.in);
  m.p[0] = 0; glow = { pos: [c[0], .6, c[2]], col: [1, .6, .25], p: 2 + lv * 2 }; sfx(lv > 1 ? 'thunder' : 'clang', { at: c }); shock(c[0], c[2], { r: 1.6 + lv * .4, w: .14 }); fx('sparks', [c[0], .15, c[2]], 18 + lv * 14); if (lv > 1) { fx('fire', [c[0], .1, c[2]], { power: .7 + lv * .35 }); TF.cam.shake(.25 * lv); }
  k.land(lv === 3 ? 'Perfect Storm' : 'Cyclone', 2 + lv, { q, big: .15 + lv * .27, at: [c[0], 1, c[2]] }); if (lv) crowd('cheer', .4 + lv * .2); a.visible = b.visible = false; H.hidden = false; yield recover(.22, () => { }); });

const GROOVES = [[0, .3, .6, .9, 1.05, 1.2, 1.6], [0, .3, .45, .6, .9, 1.2, 1.35, 1.5], [0, .15, .3, .75, .9, 1.05, 1.5]];
def({ id: 'drum', name: 'Grill Drum', jp: '太鼓', seq: ['down'], how: 'Flick down, then tap every beat', gain: 14, cost: 35, tier: 1, blurb: 'The grill is two metres of steel. Obviously it is a drum.' }, function* (k) {
  const x = hx(), z = hz(), sd = C(x, F(-2.1), F(2.1)), P = [[sd - .38, z], [sd + .38, z]], g = GROOVES[Math.floor(k.rng() * GROOVES.length)], beats = g.map(t => t * 1.12 + .5); let hit = 0, next = 0, n = 0; pose('juggle', 2.4);
  const strike = (i, q) => { const p = P[i % 2]; hit = 1; n++; sfx('taiko', { at: [p[0], 0, p[1]], pitch: i === g.length - 1 ? .75 : i % 2 ? 1.25 : 1, vol: q ? 1 : .4 }); shock(p[0], p[1], { r: q === 'perfect' ? .85 : .55, T: .32, color: q === 'perfect' ? TF.pal.perfect : TF.pal.trick }); fx('sparks', [p[0], .06, p[1]], q === 'perfect' ? 12 : 6); if (i % 2) second(p[0], .06, p[1], .13); else H.lift = -.05; glow = { pos: [p[0], .4, p[1]], col: [1, .5, .2], p: 1.2 }; if (n % 4 === 0) crowd('clap', .4); };
  const v = k.rhythm({ beats, at: P, win: .15, r: .3, onHit: strike, onMiss: () => { sfx('miss', { vol: .5 }); H.lift = .1; }, onStray: () => { sfx('tap', { vol: .5 }); } });
  const r = yield during(v, (dt, q) => { hit = Math.max(0, hit - dt * 7); if (!hit && glow) glow = null; next = q.beats[q.i] === undefined ? 0 : C(1 - (q.beats[q.i] - q.t) / .3); H.lift = TF.damp(H.lift, .12 + .42 * E.out(next) * (q.i % 2 ? .4 : 1), 22, dt); H.tilt = -.5 * next; if (H2.t < .02 || !H2.target || H2.target[1] > .1) second(P[1][0], .16 + (q.i % 2 ? .45 * next : .12), P[1][1], .1); });
  if (!r.ok) { k.fail(line(['The band has asked you to leave.', 'Somewhere, a drummer is crying.', 'Rhythm not found.'])); crowd('laugh', .6); yield recover(.35, u => { H.tilt = Math.sin(u * 20) * .3 * (1 - u); }); return; }
  sfx('gong', { vol: .5 }); fx('sparks', [sd, .1, z], 26); shock(sd, z, { r: 1.6, w: .12 }); if (r.q === 'perfect') crowd('cheer', .7); k.land(r.hits === r.n ? 'Full Drum Roll' : 'Grill Drum', 14 * Math.min(1, .3 + .72 * r.score), { q: r.q }); yield recover(.16, u => { H.lift = .3 * Math.sin(u * Math.PI); }); });

def({ id: 'thunder', name: 'Thunder Smack', jp: '雷', seq: ['down', 'down'], how: 'Flick down twice, hold to wind up, let go in the zone', gain: 18, cost: 135, tier: 3, blurb: 'One hit. The soy sauce jumps. So does table four.' }, function* (k) {
  const p = at3(.05); let v = 0, tk = 0; pose('roar', 1.5); yield k.anim(.14, u => { H.lift = .35 * u; H.tilt = -.4 * u; });
  const r = yield during(k.hold({ at: p, zone: [.68, .88], speed: 1.15, limit: 2.6, r: .6, onCharge: q => { v = q; } }), dt => { H.lift = .35 + v * 1.15 + (v > .5 && !calm() ? Math.sin(I.now * 70) * .02 * v : 0); H.tilt = -.4 - v * .9; second(p[0] - .7, .5 + v, p[2], .1); glow = { pos: [p[0], 1.2, p[2]], col: [.55, .6, 1], p: v * 3 }; tk += dt * (6 + v * 40); if (tk > 1) { tk = 0; if (v > .05) { fx('sparks', [H.pos[0], H.pos[1] + .1, H.pos[2]], 2, '#bcd0ff'); } } if (v > .3) TF.marks.disc(p[0], p[2], .5 + v * .5, { color: '#ffb060', alpha: v * .35, soft: .9, glow: 2 }); });
  const lift = H.lift; yield k.anim(.085, u => { H.lift = lift * (1 - u) - .05 * u; H.tilt = -1.3 * (1 - u); }, E.in);
  if (!r.ok) { glow = null; if (r.why === 'over' || r.why === 'late') { sfx('clang', { at: p, pitch: .6 }); fx('smoke', [p[0], .2, p[2]], 6); k.fail(line(['Wound up so long the moment died.', 'Pulled a shoulder. The other one too.', 'You hit your own shoe.'])); } else { sfx('tap', { at: p, pitch: 1.8 }); k.fail(line(['Tink.', 'A butterfly landed harder.', 'The grill did not notice.'])); } crowd('laugh', .7); yield recover(.45, u => { H.tilt = Math.sin(u * 26) * .22 * (1 - u); H.lift = 0; }); return; }
  /* impact */
  const pf = r.q === 'perfect'; sfx('thunder', { at: p }); sfx('taiko', { at: p, pitch: .6 }); TF.cam.shake(pf ? 1 : .8); swell('thunder', 1); cracks(p[0], p[2], pf ? 12 : 9, pf ? 2 : 1.5); shock(p[0], p[2], { r: 2.6, T: .6, w: .2, color: '#fff1d0' }); shock(p[0], p[2], { r: 1.8, T: .5, t: -.07, color: TF.pal.gold }); shock(p[0], p[2], { r: 1.2, T: .45, t: -.14, color: TF.pal.trick });
  fx('sparks', [p[0], .1, p[2]], 46); fx('fire', [p[0], .08, p[2]], { power: .9, color: '#ffb050', dur: .25 }); if (!noFlash()) glow = { pos: [p[0], .9, p[2]], col: [1, .82, .55], p: 9 }; crowd('gasp', 1); k.land('Thunder Smack', 18, { q: r.q, big: pf ? .9 : .7, at: [p[0], .9, p[2]] });
  const ds = G.dishes.filter(d => d.phase === 'cook'); yield recover(.4, u => { const s = Math.sin(u * Math.PI * 2.4) * (1 - u) * .32; for (const d of ds) if (d.node) d.node.scl = u >= 1 ? [1, 1, 1] : [1 - s * .5, 1 + s, 1 - s * .5]; if (glow) glow.p *= .9; H.lift = -.05 * (1 - u); }); for (const d of ds) if (d.node) d.node.scl = [1, 1, 1]; });

def({ id: 'shaker', name: 'Shaker Juggle', jp: '塩胡椒', seq: ['right', 'left'], how: 'Flick right then left, catch each shaker, tap for one more', gain: 22, cost: 70, tier: 2, blurb: 'Salt up, pepper up, sneeze optional.' }, function* (k) {
  const sh = [prop(k, 'salt'), prop(k, 'pepper')], cols = ['#ffffff', '#5a4a44'], pay = [4, 5, 6, 7]; let n = 0, cur = 0, q = 'good', carry = sh[1]; const hold = () => { carry.pos = [H.pos[0], H.pos[1] + .3, H.pos[2]]; carry.rot = [0, 0, Math.sin(I.now * 9) * .1]; };
  sfx('shaker'); sh[0].pos = [H.pos[0] - .2, .4, H.pos[2]];
  while (true) { const s = sh[cur]; carry = sh[1 - cur]; let ds = 0; sfx('toss', { at: H.pos, pitch: 1.1 + n * .1 }); const T = Math.max(.72, 1 - n * .09), r = yield during(k.toss({ node: s, from: [H.pos[0], H.pos[1] + .3, H.pos[2]], to: TF.landing(hx(), hz(), .75 + n * .13), T, H: 1.45 + n * .12, r: .47 - n * .02, spins: [1, 0, 1], y: .35 }), dt => { hold(); ds += dt; if (ds > .05 && !TF.simming) { ds = 0; TF.puff({ pos: s.pos, vel: [TF.rand(-.4, .4), .1, TF.rand(-.4, .4)], size: .014, life: .8, color: cols[cur], shape: 5, grav: 4, floor: .02 }); } });
    if (!r.ok) { fx('splat', r.pos, cols[cur]); sfx('clang', { at: r.pos, pitch: 1.5 }); if (!TF.simming) for (let i = 0; i < 16; i++) TF.puff({ pos: [r.pos[0], .2, r.pos[2]], vel: [TF.rand(-1.4, 1.4), TF.rand(.3, 1.2), TF.rand(-1.6, .4)], size: .15, size2: .55, life: 1.3, color: cur ? '#54443c' : '#f4f0ea', alpha: .5, shape: 0, drag: 1.6 }); k.fail(cur ? line(['Pepper storm! Achoo!', 'Everyone at the table sneezes.']) : line(['Salt everywhere. Bad luck for years.', 'Seasoned the floor. Nicely, too.']), { at: r.pos, kind: 'splat' }); crowd(cur ? 'dodge' : 'laugh', .8); s.rot = [0, 0, 1.5]; yield k.anim(.5, u => { hold(); s.pos = [r.pos[0] + u * .7, .16, r.pos[2]]; s.rot[1] = u * 9; }, E.out); return; }
    q = r.q; sfx('catch', { at: r.pos, pitch: 1 + n * .12 }); sfx('shaker', { vol: .6 }); shock(r.pos[0], r.pos[2], { r: .6 }); k.beat(['Salt!', 'Pepper!', 'Salt again!', 'Pepper again!'][n], pay[n], { q }); n++; cur = 1 - cur; if (n >= 4) break;
    const held = s; yield settle(() => { hold(); }); const o = yield ask(k, { label: 'One more', pay: '+' + pay[n], risk: 'Faster' }, { label: 'Season it', pay: 'Bank it' }, 1.15, () => { hold(); held.pos = [H.pos[0] + .34, H.pos[1] + .32, H.pos[2]]; held.rot = [0, 0, -.1]; }); if (o !== 'more') break; }
  /* both upside down, three quick shakes */
  const c = at3(.1); sfx('shaker'); yield k.anim(.34, u => { const y = 1 - Math.abs(Math.sin(u * 9.4)) * .22; sh.forEach((s, i) => { s.pos = [c[0] + (i ? .24 : -.24), y, c[2]]; s.rot = [0, 0, Math.PI + (i ? -.4 : .4)]; }); if (!TF.simming) for (let i = 0; i < 2; i++) TF.puff({ pos: [c[0] + TF.rand(-.3, .3), y - .2, c[2]], vel: [TF.rand(-.3, .3), -1, TF.rand(-.3, .3)], size: .014, life: .7, color: cols[i], shape: 5, grav: 5, floor: .02 }); }, t => t);
  k.land(n >= 4 ? 'Seasoned Pro' : 'Shaker Juggle', 2 + n * .75, { q, big: .1 + n * .13 }); if (n > 2) crowd('cheer', .7); yield recover(.1); });

def({ id: 'eggroll', name: 'Egg Roll', jp: '玉転がし', seq: ['down', 'right'], how: 'Flick down then right, hold and drag the egg along: smooth, not fast', gain: 16, cost: 120, tier: 3, blurb: 'An egg, an edge, and a complete lack of insurance.' }, function* (k) {
  const e = prop(k, 'egg'), dir = hx() > .3 ? -1 : 1, x0 = C(hx(), F(-2.4), F(2.4)), z0 = C(hz(), .35, .8), path = Array.from({ length: 9 }, (_, i) => [x0 + dir * i * .3, z0 + Math.sin(i / 8 * TAU) * .16]); let b = 0; sfx('pop', { at: at3() }); pose('hero', 3);
  yield k.anim(.24, u => { e.pos = [x0, .2 + Math.sin(u * Math.PI) * .7 + .12 * u, z0]; e.rot = [0, 0, u * TAU]; });
  const r = yield k.push({ path, max: 2.7, time: 3.4, onMove: (p, u, sp, wob) => { b += .02 * (1 + sp * 1.5); H.lift = .1; const sway = Math.sin(b * 3) * (.03 + wob * .22); H.tilt = sway; e.pos = [p[0], .34 + Math.abs(sway) * .2, p[1] + sway]; e.rot = [sway * 3, 0, 1.57 - dir * u * 2.4 / .17]; if (wob > .35) TF.marks.ring(p[0], p[1], .3, { color: TF.pal.bad, width: .05, dash: 8 }); } });
  if (!r.ok) { const p = [e.pos[0], 0, e.pos[2]]; if (r.why === 'slow') { yield k.anim(.25, u => { e.pos[1] = .34 * (1 - u) + .1; }); } e.visible = false; fx('splat', [p[0], .08, p[2]], '#ffc21e'); sfx('splat', { at: p }); waves.push({ ty: 'disc', x: p[0], z: p[2], t: 0, T: 1.6, r: .42, grow: 1, color: '#fff6e4', a: .9, soft: .2 }, { ty: 'disc', x: p[0], z: p[2], t: 0, T: 1.6, r: .17, grow: 1, color: '#ffb414', a: 1, soft: .15 }); k.fail(line(r.why === 'slow' ? ['The egg got bored and left.', 'It hatched. Emotionally.'] : ['Speeding ticket. For an egg.', 'Scrambled. Not on the menu.', 'The yolk is on you.']), { at: p, kind: 'splat' }); crowd('laugh', .7); yield recover(.3); return; }
  /* pop it off the end, wink, catch it in the other hand */
  const p = e.pos.slice(); sfx('toss', { at: p }); second(p[0] + dir * .4, .45, p[2] + .5, .5); yield k.anim(.36, u => { e.pos = [p[0] + dir * .4 * u, p[1] + Math.sin(u * Math.PI) * 1.1 + .25 * u, p[2] + .5 * u]; e.rot[2] -= dir * .16; H.lift = .25 * Math.sin(u * Math.PI); }, t => t); sfx('catch', { at: e.pos }); k.land('Egg Roll', r.q === 'ok' ? 10 : 16, { q: r.q === 'ok' ? 'good' : r.q }); star(e.pos); crowd('wow', .6); yield recover(.14); });

const JUNK = [['tail', 'Shrimp tail'], ['egg', 'Egg'], ['lemon', 'Lemon']];
def({ id: 'hattrick', name: 'Hat Trick', jp: '帽子芸', seq: ['down', 'up'], how: 'Flick down then up, then bring the hat under it', gain: 15, cost: 110, tier: 3, blurb: 'Whatever goes up comes down in the chef\'s hat. Usually.' }, function* (k) {
  const [kind, nm] = JUNK[Math.floor(k.rng() * 3)], it = prop(k, kind), hat = prop(k, 'hat'), h = at3(.25); let sq = 0; H.hidden = true; const tr = trail('#ffe9b0', .06, .3), wear = dt => { sq = Math.max(0, sq - dt * 6); const vx = C(H.vel[0] * .05, -.5, .5); hat.pos = [H.pos[0], .36 + H.lift, H.pos[2]]; hat.rot = [0, 0, TF.damp(hat.rot[2], vx, 12, dt)]; hat.scl = [1 + sq * .15, 1 - sq * .25, 1 + sq * .15]; }; sfx('toss', { at: h }); pose('pointsky', 1.4); crowd('gasp', .3);
  const to = TF.landing(h[0], h[2], 1.25), r = yield during(k.toss({ node: it, from: h, to, T: 1.2, H: 2.5, r: .4, spins: [1.5, 0, 1], y: .5, onFly: () => tr.push(it.pos) }), wear);
  if (!r.ok) { it.visible = kind !== 'egg'; fx('splat', r.pos, kind === 'egg' ? '#ffc21e' : '#ffb080'); sfx('splat', { at: r.pos }); k.fail(line([nm + ' missed the hat. Found the floor.', 'Wrong end of the hat.', 'The hat was a decoy.']), { at: r.pos, kind: 'splat' }); crowd('laugh', .7); yield during(k.anim(.5, u => { it.pos = [r.pos[0] + u * .5, .12 + Math.abs(Math.sin(u * 8)) * .35 * (1 - u), r.pos[2]]; it.rot[2] += .1; }), wear); return; }
  it.visible = false; sq = 1; sfx('pop', { at: r.pos }); fx('confetti', [r.pos[0], .7, r.pos[2]], r.q === 'perfect' ? 26 : 12); k.land('Hat Trick', 15, { q: r.q, at: [r.pos[0], 1, r.pos[2]] }); crowd('cheer', .7);
  /* tip the hat */
  yield during(recover(.36, u => { H.lift = Math.sin(u * Math.PI) * .5; }), () => { hat.pos = [H.pos[0], .4 + H.lift, H.pos[2]]; hat.rot[0] = C(H.lift * 2) * 1.2; }); });

def({ id: 'steam', name: 'Steam Cloud', jp: '湯気', seq: ['hold'], how: 'Hold to pour water, let go in the zone, then wipe the cloud away', gain: 16, cost: 80, tier: 2, blurb: 'Vanish in a cloud. Reappear. Same chef, more respect.' }, function* (k) {
  const p = at3(.05); let v = 0, a = 0; sfx('pour', { at: p }); pose('hero', 1.5);
  const hv = k.hold({ at: p, zone: [.55, .8], speed: .95, limit: 3, r: .6, auto: true, onCharge: q => { v = q; } }), hb = hv.bot; hv.bot = function (b, dt) { if (this.on1 && !this.bd) { this.bd = 1; b.queue = []; } hb.call(this, b, dt); };
  const r = yield during(hv, dt => { H.lift = .55; H.tilt = .75; TF.marks.disc(p[0], p[2], .15 + v * .75, { color: '#bfe4ff', alpha: .38, soft: .2 }); a += dt * 60; if (a > 1 && v > 0 && !TF.simming) { a = 0; TF.puff({ pos: [H.pos[0] + TF.rand(-.05, .05), H.pos[1], H.pos[2] - .2], vel: [TF.rand(-.2, .2), -.5, -.1], size: .028, life: .5, color: '#d6efff', shape: 5, grav: 7, floor: .02 }); if (TF.rand() < .5) fx('steam', [p[0] + TF.rand(-.4, .4), .06, p[2]], 1); } });
  H.lift = .2; H.tilt = 0;
  if (!r.ok && r.v < .28) { fx('steam', p, 2); yield recover(.05); return; }      // a slip of the finger is not a failure
  if (!r.ok) { if (r.why === 'late' || r.why === 'over') { sfx('steam', { at: p, pitch: .7 }); if (!TF.simming) for (let i = 0; i < 22; i++) TF.puff({ pos: [p[0], .1, p[2]], vel: [TF.rand(-2, 2), TF.rand(1, 3), TF.rand(-1, 2)], size: .045, life: .8, color: '#c8e8ff', shape: 5, grav: 8, floor: .02 }); k.fail(line(['Flood! This is a kitchen, not a pool.', 'Chef is soaked. Grill is sulking.']), { kind: 'splat' }); } else { sfx('steam', { vol: .3, at: p }); fx('steam', p, 3); k.fail(line(['Pfft.', 'A cup of tea steams harder.'])); } crowd('laugh', .5); yield recover(.35); return; }
  /* whoomp */
  const pf = r.q === 'perfect', N = pf ? 46 : 34; sfx('steam', { at: p }); sfx('whoosh', { at: p, pitch: .6 }); fx('steam', [p[0], .1, p[2]], 14); shock(p[0], p[2], { r: 2, color: '#e8f4ff', w: .12 }); const cloud = []; if (!TF.simming) for (let i = 0; i < N; i++) { const q = TF.rand(TAU), s = TF.rand(.3, 2.3); const u = TF.puff({ pos: [p[0] + Math.cos(q) * .2, .15, p[2] + Math.sin(q) * .15], vel: [Math.cos(q) * s, TF.rand(.6, 2.3), Math.sin(q) * s * .5], size: .22, size2: TF.rand(.7, 1.15), life: TF.rand(2, 3), color: '#fbf6f0', color2: '#d9d2d4', alpha: .5, shape: 7, drag: 1.7, spin: TF.rand(-.4, .4) }); if (u) cloud.push(u); }
  glow = { pos: [p[0], 1, p[2]], col: [1, .85, .7], p: 1.6 }; crowd('wow', .7); k.land('Steam Cloud', 11, { q: r.q, at: [p[0], 1.1, p[2]] }); yield settle();
  const w = yield new Wipe({ cx: TF.GRILL.fx > .95 ? p[0] : C(p[0], 1.2 - TF.GRILL.w / 2, TF.GRILL.w / 2 - 1.2), z: p[2] }); glow = null; if (w.ok) { const s = I.vx < 0 ? -1 : 1; for (const u of cloud) { u.v[0] += s * TF.rand(4, 8); u.v[1] += TF.rand(0, .8); u.L = Math.min(u.L, u.l + TF.rand(.35, .7)); } sfx('whoosh', { at: p, pitch: 1.1 }); k.beat('Ta-da!', 5, { at: [p[0], .9, p[2]], mult: k.m0 }); star([p[0], .5, p[2]]); fx('sparks', [p[0], .2, p[2]], 12); crowd('clap', .6); yield recover(.18, u => { H.twirl = E.out(u) * TAU * s; }); } });

/* single-stroke drawings; extra dots are inked by themselves */
const ART = {
  smile: { name: 'Fire Smile', path: (x, z) => TF.shapes.smile(x, z, .74), dots: [[-.3, -.32], [.3, -.32], [-.3, -.22], [.3, -.22]] },
  star: { name: 'Fire Star', path: (x, z) => TF.shapes.star(x, z, .72), dots: [] },
  person: { name: 'Fire Kanji: Person', path: (x, z) => curve([[-.6, .5], [-.3, .2], [-.08, -.2], [-.02, -.58], [.06, -.2], [.3, .2], [.62, .5]], x, z), dots: [] },
  mountain: { name: 'Fire Kanji: Mountain', path: (x, z) => [[-.6, -.2], [-.6, .45], [0, .45], [0, -.55], [0, .45], [.6, .45], [.6, -.2]].map(p => [p[0] + x, p[1] + z]), dots: [] },
  river: { name: 'Fire Wave', path: (x, z) => TF.shapes.wave(x, z, .62), dots: [] }
};
const curve = (P, x, z) => { const o = []; for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < 6; j++) o.push([L(P[i][0], P[i + 1][0], j / 6) * 1.1 + x, L(P[i][1], P[i + 1][1], j / 6) * 1.1 + z]); const e = P[P.length - 1]; o.push([e[0] + x, e[1] + z]); return o; };
let artN = 0;
def({ id: 'flamewrite', name: 'Flame Writing', jp: '火文字', seq: ['up', 'right'], alt: [['up', 'circle']], how: 'Flick up then right, draw along the dashes in oil, press to light it', gain: 26, cost: 220, tier: 4, blurb: 'Sign your name in fire. Penmanship counts.' }, function* (k) {
  const ks = Object.keys(ART), A = ART[ks[(artN++ + Math.floor(k.rng() * 2)) % ks.length]], cx = C(hx(), F(-1.8), F(1.8)), cz = .5, dots = A.dots.map(d => [d[0] + cx, d[1] + cz]); let ink = []; H.tilt = .5; H.lift = .16; pose('hero', 3); sfx('pour', { at: at3() });
  const oil = f => { const s = Math.max(1, Math.ceil(ink.length / 110)); for (let i = 0; i < ink.length; i += s) TF.marks.disc(ink[i][0], ink[i][1], .065, { color: '#ffb52e', alpha: .85, soft: .35, glow: 1.3 }); if (ink.length > 6) for (const d of dots) TF.marks.disc(d[0], d[1], .1, { color: '#ffb52e', alpha: .9, soft: .3, glow: 1.3 }); if (f) f(); };
  const r = yield during(k.trace({ path: A.path(cx, cz), time: 4, near: .1, color: TF.pal.gold }), (dt, v) => { ink = v.ink2; oil(); });
  ink = r.ink; if (!r.ok || ink.length < 4) { fx('smoke', [cx, .1, cz], 6); sfx('miss'); k.fail(line(['Modern art. Very modern.', 'Is it a duck? Nobody knows.', 'That says "help" in no language.']), { at: [cx, .1, cz] }); crowd('laugh', .6); yield recover(.3); return; }
  H.tilt = 0; yield settle(() => oil()); const e = ink[0], pr = yield during(k.press({ at: [e[0], .05, e[1]], T: .72, win: .24, r: .26 }), () => oil());
  if (!pr.ok) { sfx('miss'); fx('smoke', [e[0], .1, e[1]], 5); fx('sparks', [e[0], .1, e[1]], 5); k.fail(line(['It fizzled. Beautiful handwriting, though.', 'Click. Click. Click. No fire.']), { at: [e[0], .1, e[1]] }); yield recover(.3); return; }
  /* the flame runs along the ink */
  sfx('fire', { at: [cx, 0, cz] }); crowd('gasp', .9); swell('fire', .8); let done = -1; const S = Math.max(1, Math.floor(ink.length / 70)), pts = ink.filter((_, i) => i % S === 0).concat(dots), flame = (p, big) => { if (!TF.simming) TF.puff({ pos: [p[0] + TF.rand(-.03, .03), .05, p[1]], vel: [0, TF.rand(.5, 1.1) * big, 0], size: .095 * big, size2: .04, life: TF.rand(.3, .55), color: '#ffa030', color2: '#ff2a06', shape: 2, add: true, glow: 1.3, rot: 0 }); };
  const burn = (f, u) => { const n = Math.floor(f * pts.length); if (n > done) { for (let i = done + 1; i <= n && i < pts.length; i++) flame(pts[i], 1.5); done = n; } for (let i = 0; i < n; i++) { TF.marks.disc(pts[i][0], pts[i][1], .062, { color: '#ff7a1c', alpha: .95 * (1 - u), soft: .5, glow: 1.9 }); if (TF.rand() < .02) flame(pts[i], 1 - u * .5); } const h = pts[Math.min(n, pts.length - 1)]; glow = { pos: [L(h[0], cx, f), .6, L(h[1], cz, f)], col: [1, .5, .14], p: (1.5 + f * 2) * (1 - u) }; };
  yield k.wait(.5, f => burn(f, 0)); fx('ember', [cx, .4, cz], 24); k.land(A.name, 26 * C(.35 + .65 * r.score / .95), { q: r.q === 'perfect' && pr.q === 'perfect' ? 'perfect' : r.q === 'ok' ? 'ok' : 'good', big: .4 + .5 * r.score, at: [cx, 1, cz] }); crowd('cheer', .9); waves.push({ ty: 'art', pts, t: -.45, T: 1.7, flame }); yield recover(.45, () => burn(1, 0)); });

/* ================= 4. the fire opener ================= */
TF.opener = function* (k) {
  giveBack(); restHand(); const oil = prop(k, 'oil'), bot = prop(k, 'bottle'), mo = mats().oil, z = .15; H.hidden = true; mo.p = [0, 0, 0, 0]; oil.pos = [0, .012, z]; oil.scl = [F(1), 1, 1];
  try {
    const path = Array.from({ length: 25 }, (_, i) => { const u = i / 24, x = (u - .5) * 5.4; return [F(x), z + (.16 * Math.sin((x / 6.2 + .5) * 9.4)) * 1.5]; }), S0 = path[0]; pose('bow', 1); sfx('gong', { vol: .7 });
    /* the bottle comes in, twirling */
    yield k.anim(.55, u => { bot.pos = [L(-3.8, S0[0], u), .75 + Math.sin(u * Math.PI) * 1.1, L(1.6, S0[1] + .25, u)]; bot.rot = [0, 0, -u * TAU * 2]; }, E.out); sfx('catch', { at: bot.pos });
    /* the first three shifts: nobody has shown the bottle yet, so both steps and the shift clock wait for the first touch */
    const wait = !TF.simming && !TF.bot.on && k.S.kind === 'shift' && TF.career && TF.career.profile.totals.shifts < 3 ? 9 : 0, patient = (dt, v) => { if (v.idle) k.S.dur += dt; };
    let front = .06, drip = 0; const pour = yield during(k.push({ path, max: 4.6, time: 4.2, wait, onMove: (p, u, sp, wob) => { front = u; const on = I.down; bot.pos = [p[0], .78 + wob * .15 + (on ? 0 : .12), p[1] + .1]; bot.rot = [0, 0, TF.damp(bot.rot[2], on ? -2.25 - Math.sin(k.S.t * 14) * wob * .5 : -.9, 14, TF.dt)]; mo.p[0] = (p[0] / F(1) + 3.1) / 6.2; } }), (dt, v) => { patient(dt, v); drip += dt * (I.down ? 70 : 0); if (drip > 1 && !TF.simming) { drip = 0; TF.puff({ pos: [bot.pos[0] + .42, bot.pos[1] - .3, bot.pos[2]], vel: [TF.rand(-.1, .1), -.8, 0], size: .034, life: .45, color: '#ffb52e', shape: 5, grav: 8, floor: .02 }); } });
    const cover = pour.ok ? (pour.q === 'perfect' ? 1 : .85) : C(pour.u || 0) * .8, last = path[Math.round((pour.u || .05) * 24)]; if (cover > .3) { k.say(pour.q === 'perfect' ? 'Smooth pour' : 'Poured', [last[0], .8, last[1]], pour.q === 'perfect' ? 'perfect' : 'good'); }
    yield k.anim(.22, u => { bot.pos[1] = .78 + u * 2.4; bot.pos[0] = last[0] + u * 1.6; bot.rot[2] = -2.2 - u * 7; }, E.in); bot.visible = false; H.hidden = false; yield settle();
    /* spark: hold and release */
    let v = 0; const sp = [C(hx(), F(-2.2), F(2.2)), .05, z]; pose('roar', 1.5);
    const r = yield during(k.hold({ at: sp, zone: [.62, .84], speed: .95, limit: 2.6, wait, r: .62, onCharge: q => { v = q; } }), (dt, w) => { patient(dt, w); H.lift = .3 + v * .5; H.tilt = -v * .8; glow = { pos: [sp[0], .5, z], col: [1, .55, .2], p: .4 + v * 2.4 }; if (!TF.simming && TF.rand() < dt * (8 + v * 60)) fx('sparks', [H.pos[0], H.pos[1], H.pos[2] - .2], 2); });
    yield k.anim(.08, u => { H.lift = .8 * (1 - u); H.tilt = -.8 * (1 - u); }); glow = null;
    if (!r.ok || cover < .15) { sfx('miss'); fx('smoke', [sp[0], .1, z], 10); fx('fire', [sp[0], .06, z], { power: .35, dur: .2 }); k.fail(line(cover < .15 ? ['No oil. No fire. No problem?', 'Lit the air. It declined.'] : ['Fizzle! Somebody claps politely.', 'A birthday candle would be braver.', 'There go the eyebrows.']), { at: sp, pen: 3 }); crowd('laugh', .7); mo.p[0] = 0; yield k.wait(.5); return; }
    /* ignition: the wall races both ways from the left edge */
    const qk = cover * (r.q === 'perfect' ? 1 : .8), big = .55 + .45 * qk; sfx('fire', { at: sp }); sfx('whoosh', { pitch: .5 }); sfx('volcano', { vol: .7 }); swell('fire', 1); crowd('gasp', 1); pose('roar', 2); if (TF.fx.flameWave) { const o = { height: 3.1 * big, dur: 1.75 }; TF.fx.flameWave([F(-3), .02, z - .3], [F(3), .02, z - .3], o); TF.fx.flameWave([F(-3), .02, z + .15], [F(3), .02, z + .15], Object.assign({}, o, { height: 2.3 * big })); } if (!calm()) TF.cam.shot({ eye: [0, 1.75, 5.3], at: [0, .95, -1], fov: 47 }, 1.75, .35);
    let em = 0; const blaze = (f, h) => { mo.p[1] = f; glow = { pos: [L(-3, 0, f), 1.1, z + .4], col: [1, .46, .13], p: h * 3.5 * big }; em++; if (!TF.simming && em % 3 === 0) { TF.puff({ pos: [F(L(-3, L(-3, 3, f), TF.rand())), TF.rand(.2, 1.4), z + TF.rand(-.3, .4)], vel: [TF.rand(-.4, .4), TF.rand(1.4, 3.4), TF.rand(-.2, .5)], size: .022, life: TF.rand(.6, 1.3), color: '#ffb040', color2: '#ff3a08', shape: 1, add: true, glow: 5, stretch: .03, wind: 3 }); } };
    yield k.wait(.5, f => blaze(f, .4 + .6 * f)); TF.cam.shake(.6 * big); sfx('fire', { pitch: .7 }); crowd('cheer', 1); k.land(qk > .95 ? 'Wall of Fire' : 'Fire Burst', 8 + 14 * qk, { q: r.q === 'perfect' && pour.q === 'perfect' ? 'perfect' : 'good', big: .6 + .4 * qk, id: 'opener', at: [0, 1.6, z] });
    yield k.wait(.6, () => blaze(1, 1)); yield k.wait(.6, f => blaze(1, (1 - f) ** 1.4));
  } finally { giveBack(); restHand(); }
};

/* ================= public API ================= */
TF.tricks = {
  get gap() { return gap(); }, reader: R,
  get list() { return Object.values(TF.trickDefs); },
  /* tricks the player knows: from the career, else all */
  owned() { const o = TF.career && TF.career.owned ? TF.career.owned() : null; return Object.keys(TF.trickDefs).filter(id => !o || !o.includes || o.includes(id) || (TF.trickDefs[id].cost === 0 && TF.trickDefs[id].inherent)); },
  run(id) { const t = TF.trickDefs[id]; if (!t || !t.run || G.focus || !G.S || G.S.phase === 'over') return false; TF.emit('trickStart', { id }); G.run(t.run(G.kit(null, id)), { id, trick: true }); return true; },
  input(ty, d = {}) { R.feed(ty, d, false); },
  /* moves entered so far, for the HUD */
  get pending() { return R.buf.slice(); },
  /* 'Up Up' style label for menus */
  label: id => { const t = TF.trickDefs[id]; return !t ? '' : t.seq ? t.seq.map(s => s[0].toUpperCase() + s.slice(1)).join(', ') : t.input; }
};
TF.mod({ name: 'tricks',
  init() { mats(); TF.on('style', restyle); warm(); },
  shiftStart() { R.reset(); R.hinted = false; waves = []; used = []; trails.forEach(t => t.kill()); trails = []; restHand(); },
  update(dt) { drawWaves(dt); R.tick(dt); },
  frame() { if (glow && G.S && glow.p > .02) TF.flash([glow.pos[0], glow.pos[1] + .5, glow.pos[2]], glow.col, noFlash() ? Math.min(glow.p, 3) * .4 : glow.p * .4, 7); },
  shiftEnd() { R.reset(); } });
})();

