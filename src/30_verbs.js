/* TeppanYaki: Freestyle — the input verbs. Every trick and routine is built by yielding these from a generator.
   Each verb: update(dt), on(type, d) for input, bot(b, dt) so the test bot can play it, finish(result). */
(() => {
'use strict';
const TF = window.TF, V = TF.v, C = TF.clamp, TAU = Math.PI * 2;
const D = () => TF.game.D(), I = TF.input;
const wk = () => D().win * (TF.opt.assist ? 1.35 : 1);          // window scale
const tk = () => D().ring * (TF.opt.assist ? 1.15 : 1);         // time scale of rings
/* ---------- a finger on the glass ----------
   u = CSS px per unit across at (x, z), k = how flat the camera makes a unit of depth. A finger is about 6 px per mm and lands within 2 to 3 mm, so sizes get a floor in px and distances are measured as seen */
const glass = (x, z) => { const P = (a, b) => TF.cam.project([a, .05, b]), a = P(x - .5, z), b = P(x + .5, z), c = P(x, z - .5), d = P(x, z + .5), u = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { u, k: Math.hypot(d.x - c.x, d.y - c.y) / u }; };
const lag = () => I.thumb ? I.lag : 0;
/* distance to (x, z): the spot under the finger counts as much as the spatula above it */
const reach = (x, z, q) => { const d = g => Math.hypot(g[0] - x, (g[2] - z) * q.k), a = d(I.g); return I.down && I.src === 'ptr' ? Math.min(a, d(I.fg)) : a; };
/* a finger put down on (or just under) a ring: whichever of the two spots is nearer becomes the pointer */
const onRing = (fx, fy, x, z) => { const p = TF.cam.project([x, .05, z]), a = Math.hypot(fx - p.x, fy - p.y), b = Math.hypot(fx - p.x, fy - 34 - p.y); return a <= b && a < 60 ? [0, 0] : null; };
/* dragged onto a ring: the spatula slips down under the finger, so what you see is what counts */
const slip = (x, z, r, q, dt) => { if (!I.down || I.src !== 'ptr') return; const d = g => Math.hypot(g[0] - x, (g[2] - z) * q.k); if (d(I.fg) <= r && d(I.g) > d(I.fg)) { const e = Math.exp(-14 * dt); I.carry(I.fx + I.off[0] * e, I.fy + I.off[1] * e); } };
/* a thumb cannot hover. Down early and staying down is only getting there: what counts is landing or lifting inside the window, or a short tap */
const tapped = (v, ty, near, after, d) => { if (ty === 'down') { if (near()) { v.dn = undefined; return true; } v.dn = I.now; v.dq = v.t > after; return false; } if (ty !== 'up') return false; const s = v.dn === undefined ? 9 : I.now - v.dn; v.dn = undefined; if ((d && d.t === 9) || (s === 9 && I.now - I.downAt < .35)) return false; return near() || (v.dq && s < .2 && I.fmoved < 14); };
TF.thumb = { glass, reach, onRing, slip, tapped, lag };
const grade = (x, p, g) => x <= p ? 'perfect' : x <= g ? 'good' : 'ok';
class Verb {
  constructor(o) { this.t = 0; this.done = false; this.result = null; Object.assign(this, o); }
  start() { } update(dt) { this.t += dt; } on() { } bot() { } finish(r) { if (this.done) return; this.done = true; this.result = r; if (this.end) this.end(r); }
}
TF.Verb = Verb;
const VB = TF.verbs = {};
/* arc position */
const arc = (a, b, H, t) => [TF.lerp(a[0], b[0], t), TF.lerp(a[1], b[1], t) + H * 4 * t * (1 - t), TF.lerp(a[2], b[2], t)];
TF.arc = arc;
/* choose a landing point on the grill `dist` away from (x,z), inside the working area and away from cooking dishes */
TF.landing = (x, z, dist, o = {}) => { let best = null, bs = -1e9; for (let i = 0; i < 14; i++) { const a = TF.game.S ? TF.game.S.rng() * TAU : Math.random() * TAU, p = [x + Math.cos(a) * dist, z + Math.sin(a) * dist * .7]; if (Math.abs(p[0]) > TF.fxd(o.maxX || 2.5) || p[1] < (o.minZ === undefined ? -.15 : o.minZ) || p[1] > .95) continue; let s = -Math.abs(p[0]) * .1; for (const d of TF.game.dishes) if (d.phase !== 'prep') s -= Math.max(0, .9 - Math.hypot(p[0] - d.x, p[1] - d.z)) * 3; if (s > bs) { bs = s; best = p; } } return best || [C(x > 0 ? x - dist : x + dist, TF.fxd(-2.4), TF.fxd(2.4)), .45]; };

/* TOSS & CATCH — the signature mechanic. An object flies to a marked ring; be there with the spatula.
   {node, from, to, dist, T, H, r, spins:[x,y,z], press:bool, win, y:landing height, label, color, onFly(t)} -> {ok, q, d, err, pos} */
class Toss extends Verb {
  start() { const h = TF.hand.pos; this.from = this.from || [h[0], h[1] + .08, h[2]]; if (this.from.length === 2) this.from = [this.from[0], .1, this.from[1]]; let p = this.to || TF.landing(this.from[0], this.from[2], this.dist || 1.1); if (p.length === 3) p = [p[0], p[2]]; this.to = p; this.T = (this.T || 1) * tk(); this.H = this.H || 1.5; this.r = (this.r || .42) * wk(); this.win = (this.win || .2) * wk(); this.q = glass(p[0], p[1]); if (I.thumb) this.r = Math.max(this.r, 24 / this.q.u); this.spins = this.spins || [1, 0, 0]; this.r0 = this.node ? this.node.rot.slice() : [0, 0, 0]; if (this.node) TF.toWorld(this.node); this.pressed = null; TF.emit('toss', { at: this.from, to: this.to, H: this.H, T: this.T, node: this.node, press: this.press }); }
  dist2() { return I.thumb ? reach(this.to[0], this.to[1], this.q) : Math.hypot(I.g[0] - this.to[0], I.g[2] - this.to[1]); }
  grab(x, y) { return onRing(x, y, this.to[0], this.to[1]); }
  keep() { return this.dist2() <= this.r; }
  get thumbs() { return !!this.press && this.dist2() <= this.r; }
  update(dt) { this.t += dt; const u = this.t / this.T, L = [this.to[0], this.y === undefined ? .12 : this.y, this.to[1]], d = this.dist2(), inn = this.hit === undefined ? d <= this.r : this.hit, c = this.press ? TF.pal.trick : inn ? TF.pal.ready : TF.pal.gold;
    if (this.node) { const e = Math.min(u, 1.12), p = arc(this.from, L, this.H, e); this.node.pos = p; const s = this.spins; this.node.rot = [this.r0[0] + s[0] * TAU * Math.min(u, 1), this.r0[1] + s[1] * TAU * Math.min(u, 1), this.r0[2] + s[2] * TAU * Math.min(u, 1)]; TF.marks.disc(p[0], p[2], .2 + .15 * (1 - u), { color: '#000', alpha: .35, y: .02 }); }
    TF.marks.ring(L[0], L[2], this.r, { color: c, width: inn ? .06 : .04, dash: inn ? 0 : 16, spin: this.t * .8 }); TF.marks.disc(L[0], L[2], this.r * .35, { color: c, alpha: .22 });
    TF.marks.ring(L[0], L[2], this.r + Math.max(0, 1 - u) * 1.15, { color: c, width: .03, alpha: .35 + .65 * C(u) }); if (this.onFly) this.onFly(u);
    if (I.thumb) slip(this.to[0], this.to[1], this.r, this.q, dt);
    if (!this.press) { if (this.t >= this.T) this.finish(inn ? { ok: true, q: grade(d, this.r * .36, this.r * .75), d, r: this.r, pos: L } : { ok: false, d, r: this.r, pos: L }); }
    else if (this.pressed !== null) { const e = this.pressed - this.T; if (Math.abs(e) <= this.win && inn) { if (this.t >= this.T || e >= 0) this.finish({ ok: true, q: Math.abs(e) <= .07 ? 'perfect' : 'good', err: e, d, pos: L }); } else if (this.t >= this.T) this.finish({ ok: false, err: e, d, pos: L, why: inn ? (e < 0 ? 'early' : 'late') : 'away' }); }
    else if (this.t > this.T + this.win + lag()) this.finish(I.thumb && I.down && inn ? { ok: true, q: 'ok', err: this.win, d, pos: L } : { ok: false, err: this.win, d, pos: L, why: inn ? 'nopress' : 'away', caught: inn }); }
  on(ty, d) { if (this.press && this.pressed === null && I.thumb && d && d.src === 'ptr') { if (tapped(this, ty, () => Math.abs(this.t - lag() - this.T) <= this.win, this.T * .35, d)) { this.hit = this.dist2() <= this.r; this.pressed = this.T + I.due(this.t - this.T); } return; }
    if (ty === 'down' && this.press && this.pressed === null && this.t > this.T * .35) this.pressed = this.t; }
  bot(b, dt) { b.goto([this.to[0], .06, this.to[1]], dt); if (this.press && !this.bt) this.bt = this.T + b.err(.05); if (this.press && this.t >= this.bt && !this.bd) { this.bd = 1; b.click(); } }
}
/* TIMED PRESS — a ring closes; press as it meets the target. {at:[x,y,z], T, win, node?, label} -> {ok, q, err} */
class Press extends Verb {
  start() { this.T = (this.T || .8) * tk(); this.win = (this.win || .2) * wk(); this.at = this.at || TF.hand.pos.slice(); this.r = this.r || .34; }
  update(dt) { this.t += dt; const u = this.t / this.T, now = Math.abs(this.t - this.T) <= this.win, c = now ? TF.pal.ready : TF.pal.gold, y = Math.max(.035, this.at[1]); TF.marks.ring(this.at[0], this.at[2], this.r, { color: c, width: now ? .07 : .04, y }); TF.marks.ring(this.at[0], this.at[2], this.r + Math.max(0, 1 - u) * 1.1, { color: c, width: .04, y, alpha: .4 + .6 * C(u) }); if (this.onFly) this.onFly(u); if (this.t > this.T + this.win + lag()) this.finish({ ok: false, err: this.win, why: 'late' }); }
  on(ty, d) { if (I.thumb && d && d.src === 'ptr' ? tapped(this, ty, () => Math.abs(this.t - lag() - this.T) <= this.win, .08, d) : ty === 'down' && this.t > .08) { const e = I.due(this.t - this.T); this.finish(Math.abs(e) <= this.win ? { ok: true, q: Math.abs(e) <= .07 ? 'perfect' : Math.abs(e) <= .14 ? 'good' : 'ok', err: e } : { ok: false, err: e, why: 'early' }); } }
  bot(b) { if (!this.bt) this.bt = this.T + b.err(.05); if (this.t >= this.bt && !this.bd) { this.bd = 1; b.click(); } }
}
/* HOLD & RELEASE — charge while held, let go inside the zone. {at, zone:[a,b], speed, bounce, onCharge(v), auto:true if already held} -> {ok, q, v} */
class Hold extends Verb {
  start() { this.zone = this.zone || [.62, .84]; const m = (this.zone[0] + this.zone[1]) / 2, h = (this.zone[1] - this.zone[0]) / 2 * wk(); this.zone = [m - h, Math.min(.985, m + h)]; this.speed = (this.speed || .75) / tk(); this.at = this.at || TF.hand.pos.slice(); this.v = 0; this.dir = 1; this.on1 = I.down && (!!this.auto || (I.thumb && I.src === 'ptr' && Math.hypot(I.fg[0] - this.at[0], I.fg[2] - this.at[2]) < 1)); this.r = this.r || .5; this.limit = this.limit || 5; }
  update(dt) { if ((this.idle = this.wait > 0 && !this.on1)) this.wait -= dt; else this.t += dt; if (this.on1) { this.v += this.dir * this.speed * dt; if (this.v >= 1) { if (this.bounce) { this.v = 1; this.dir = -1; } else { this.v = 1; this.finish({ ok: false, v: 1, why: 'over' }); return; } } if (this.v < 0) { this.v = 0; this.dir = 1; } if (this.onCharge) this.onCharge(this.v); }
    const z = this.zone, inn = this.v >= z[0] && this.v <= z[1], a = this.at, y = Math.max(.035, a[1]); TF.marks.ring(a[0], a[2], this.r, { color: '#ffffff', alpha: .22, width: .09, y }); TF.marks.ring(a[0], a[2], this.r, { color: TF.pal.ready, arc: z[1] - z[0], spin: z[0] * TAU, width: .15, y, alpha: .85 }); TF.marks.ring(a[0], a[2], this.r, { color: inn ? TF.pal.perfect : TF.pal.gold, arc: Math.max(.002, this.v), width: .07, y: y + .004 }); if (this.t > this.limit) this.finish({ ok: false, v: this.v, why: 'slow' }); }
  grip() { return this.on1; }
  on(ty, d) { if (ty === 'down') this.on1 = true; else if (ty === 'up' && this.on1) { this.on1 = false; if (this.v < (I.thumb ? this.zone[0] * .5 : .08) || (d && d.t === 9)) { this.v = 0; this.dir = 1; return; } const z = this.zone, m = (z[0] + z[1]) / 2, h = (z[1] - z[0]) / 2; if (I.thumb) this.v = C(m + I.due((this.v - m) / this.speed * this.dir) * this.speed * this.dir); const e = Math.abs(this.v - m); this.finish(e <= h ? { ok: true, q: e <= h * .4 ? 'perfect' : 'good', v: this.v } : { ok: false, v: this.v, why: this.v < m ? 'early' : 'late' }); } }
  bot(b) { if (this.bt === undefined) this.bt = (this.zone[0] + this.zone[1]) / 2 + b.err(.05) * this.speed; if (!this.on1 && !this.bd) { this.bd = 1; b.down(); } else if (this.v >= this.bt && this.bd === 1) { this.bd = 2; b.up(); } }
}
/* TRACE — draw over an outline. {path:[[x,z]...], time, near, far, onInk(x,z), minCov, color} -> {score 0..1, cov, stray, q, ok}
   Coverage and stray are measured by ink length, so fast sloppy strokes do not pay. */
class Trace extends Verb {
  start() { this.time = (this.time || 5) * (D().draw || 1); this.near = (this.near || .085) * wk(); this.k = 1; if (I.thumb) { const c = this.path.reduce((s, p) => [s[0] + p[0] / this.path.length, s[1] + p[1] / this.path.length], [0, 0]), q = glass(c[0], c[1]); this.k = q.k; this.near = Math.max(this.near, 12 / q.u); this.far = Math.max(this.far || 0, this.near * 1.9); } this.far = this.far || this.near * 1.9; this.color = this.color || TF.pal.gold; const p = this.path, o = []; for (let i = 0; i < p.length - 1; i++) { const l = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]), n = Math.max(1, Math.round(l / .055)); for (let k = 0; k < n; k++) o.push([TF.lerp(p[i][0], p[i + 1][0], k / n), TF.lerp(p[i][1], p[i + 1][1], k / n)]); } o.push(p[p.length - 1]); this.pts = o; this.cov = new Uint8Array(o.length); this.n = 0; this.ink = 0; this.stray = 0; this.last = null; this.ink2 = []; }
  grip() { return I.down && I.now - this.mv < .25; }
  /* the pen starts on the glowing dot, or where the ink stopped, wherever near it the finger lands; from there it moves with the finger, so the thumb can stay beside the drawing. Only a finger set down right on another part of the line starts there */
  grab(x, y) { const n = this.pts.length, P = i => { const p = TF.cam.project([this.pts[i][0], .05, this.pts[i][1]]); return { x: p.x, y: p.y, d: Math.min(Math.hypot(p.x - x, p.y - y), Math.hypot(p.x - x, p.y - y + 34)), f: Math.hypot(p.x - x, p.y - y) }; }; let a = null, b = null; for (let i = 0; i < n; i++) { const p = P(i), end = !this.cov[i] && (this.n ? (i > 0 && this.cov[i - 1]) || (i < n - 1 && this.cov[i + 1]) : i === 0); if (end && (!a || p.d < a.d)) a = p; if (!this.cov[i] && (!b || p.f < b.f)) b = p; } const g = b && b.f < 14 && (!a || (a.f > 45 && a.d > 26)) ? b : a && a.d < 100 ? a : null; return g && [g.x - x, g.y - y]; }
  dab(x, z, len) { let m = 9; for (let i = 0; i < this.pts.length; i++) { const d = Math.hypot(x - this.pts[i][0], (z - this.pts[i][1]) * this.k); if (d < m) m = d; if (d <= this.near && !this.cov[i]) { this.cov[i] = 1; this.n++; } } this.ink += len; if (m > this.far) this.stray += len; else if (m > this.near) this.stray += len * .35; this.ink2.push([x, z]); if (this.onInk) this.onInk(x, z, m); }
  get score() { return C((this.n / this.pts.length) / .94) * C(1.08 - 1.7 * (this.ink ? this.stray / this.ink : 1)); }
  update(dt) { if (this.last || !this.wait) this.t += dt; const lead = this.pts.findIndex((_, i) => !this.cov[i]); for (let i = 0; i < this.pts.length - 1; i++) if (!this.cov[i] && i % 2 === 0) TF.marks.seg(this.pts[i], this.pts[i + 1], { color: '#ffffff', alpha: .75, width: .02 }); if (lead >= 0) TF.marks.ring(this.pts[lead][0], this.pts[lead][1], .1 + .03 * Math.sin(this.t * 9), { color: this.color, width: .025 });
    if (I.down) { const x = I.g[0], z = I.g[2]; if (this.last) { const l = Math.hypot(x - this.last[0], z - this.last[1]); if (l > .02) { this.mv = I.now; const n = Math.ceil(l / .04); for (let i = 1; i <= n; i++) this.dab(TF.lerp(this.last[0], x, i / n), TF.lerp(this.last[1], z, i / n), l / n); this.last = [x, z]; } } else { this.last = [x, z]; this.dab(x, z, .03); } }
    if (this.t >= this.time || this.n / this.pts.length > .965) this.end1(); TF.marks.ring(0, 0, 0, { alpha: 0 }); }
  end1() { const s = this.score; this.finish({ ok: s >= .35, score: s, cov: this.n / this.pts.length, stray: this.ink ? this.stray / this.ink : 0, q: s >= .85 ? 'perfect' : s >= .6 ? 'good' : 'ok', ink: this.ink2 }); }
  on(ty) { if (ty === 'up') { this.last = null; if (this.n / this.pts.length > .8) this.end1(); } }
  bot(b, dt) { if (!this.bd) { b.goto([this.pts[0][0], .06, this.pts[0][1]], dt, 9); if (b.near(this.pts[0], .05)) { this.bd = 1; this.bi = 0; b.down(); } return; } this.bi = Math.min(this.pts.length - 1, this.bi + dt * this.pts.length / (this.time * .62)); const p = this.pts[Math.floor(this.bi)]; b.set([p[0] + b.wob(.035, this.t), .06, p[1] + b.wob(.035, this.t + 5)]); if (this.bi >= this.pts.length - 1 && this.bd === 1) { this.bd = 2; b.up(); } }
}
/* AIMED THROW — pick a target and throw. targets: fn() -> [{id, pos:[x,y,z], r(world), open 0..1 (1 = best moment)}].
   {node, from, targets, T, H, time, label} -> {ok, q, id, d}. TF.game.reticles is filled for the HUD to draw. */
class Aim extends Verb {
  start() { this.T = this.T || .55; this.time = (this.time || 4) * tk(); this.H = this.H || .7; this.fl = null; if (this.node) TF.toWorld(this.node); }
  pick() { let b = null; for (const g of this.targets()) { const p = TF.cam.project(g.pos), e = TF.cam.project([g.pos[0], g.pos[1] + (g.r || .3), g.pos[2]]), r = Math.max(I.thumb ? 18 : 14, Math.hypot(p.x - e.x, p.y - e.y)) * wk(), d = Math.hypot(I.x - p.x, I.y - p.y) / r; if (!b || d < b.d) b = { g, d, r, p }; } return b; }
  grab(x, y) { const X = I.x, Y = I.y; I.x = x; I.y = y; const a = this.pick(); I.y = y - 34; const b = this.pick(); I.x = X; I.y = Y; return b && b.d < 1.6 && !(a.d < 1.6) ? null : [0, 0]; }
  update(dt) { this.t += dt; const b = this.pick(); if (!this.fl) { TF.game.reticles = this.targets().map(g => ({ pos: g.pos, r: g.r || .3, open: g.open === undefined ? 1 : g.open, hot: !!b && b.g.id === g.id && b.d < 1.6, id: g.id })); if (this.node && !this.held) { const h = TF.hand.pos; this.node.pos = [h[0], h[1] + .12, h[2]]; } if (this.t > this.time) { TF.game.reticles = null; this.finish({ ok: false, why: 'slow' }); } return; }
    const f = this.fl; f.t += dt; const u = C(f.t / this.T), now = this.targets().find(g => g.id === f.id), to = now && f.hit ? now.pos : f.to; if (this.node) { this.node.pos = arc(f.from, to, this.H, u); this.node.rot[0] += dt * 9; this.node.rot[2] += dt * 5; } if (this.onFly) this.onFly(u, to); if (u >= 1) { const o1 = now && now.open !== undefined ? now.open : 1, op = f.o > .5 ? Math.max(o1, .6) : o1, ok = f.hit && op > .12; this.finish({ ok, q: f.d < (I.thumb ? .8 : .55) && op > .55 ? 'perfect' : 'good', id: f.id, d: f.d, open: op, pos: to, why: ok ? '' : f.hit ? 'closed' : 'wide' }); } }
  on(ty) { if (ty !== 'down' || this.fl || this.t < .12) return; const b = this.pick(); if (!b || (I.thumb && b.d > 4)) return; const hit = b.d < 1.6; let to = b.g.pos.slice(); if (!hit) { const r = TF.cam.ray(I.nx, I.ny), k = (b.g.pos[2] - r.o[2]) / (r.d[2] || -1e-3); to = [C(r.o[0] + r.d[0] * k, -4, 4), C(r.o[1] + r.d[1] * k, .2, 3), b.g.pos[2]]; } const from = this.from || [TF.hand.pos[0], TF.hand.pos[1] + .12, TF.hand.pos[2]]; this.fl = { t: 0, id: b.g.id, hit, o: b.g.open, d: b.d, to, from }; TF.game.reticles = null; TF.emit('throw', { from, to, id: b.g.id, hit }); }
  end() { TF.game.reticles = null; }
  bot(b, dt) { if (this.fl) return; const l = this.targets(); if (!l.length) return; const g = this.bg && l.find(q => q.id === this.bg) || l.reduce((a, q) => (q.open === undefined ? 1 : q.open) > (a.open === undefined ? 1 : a.open) ? q : a); this.bg = g.id; const p = TF.cam.project(g.pos); b.px(p.x + b.wob(14, this.t), p.y + b.wob(14, this.t + 3), dt); if (this.t > .45 + b.lag && (g.open === undefined || g.open > .5 || b.skill < .3) && Math.hypot(I.x - p.x, I.y - p.y) < 26 && !this.bd) { this.bd = 1; b.click(); } }
}
/* RHYTHM — tap on each beat. {beats:[seconds...], at:[x,z] or [[x,z]...], win, onHit(i, q), onMiss(i)} -> {ok, q, score, hits, perfects, n} */
class Rhythm extends Verb {
  start() { this.thumbs = true; this.win = (this.win || .13) * wk(); this.i = 0; this.res = []; this.lead = .75; this.ats = Array.isArray(this.at && this.at[0]) ? this.at : [this.at || [TF.hand.pos[0], TF.hand.pos[2]]]; this.r = this.r || .26; this.slack = tk(); this.beats = this.beats.map(b => b * this.slack); }
  update(dt) { this.t += dt; const seen = new Set(); this.beats.forEach((b, i) => { if (i < this.i) return; const u = b - this.t; if (u > this.lead || u < -this.win) return; const a = this.ats[i % this.ats.length], now = Math.abs(u) <= this.win, c = now ? TF.pal.ready : TF.pal.trick, k = i % this.ats.length; if (!seen.has(k)) { seen.add(k); TF.marks.ring(a[0], a[1], this.r, { color: c, width: now ? .07 : .04 }); } TF.marks.ring(a[0], a[1], this.r + Math.max(0, u) * 1.3, { color: c, width: .03, alpha: 1 - Math.max(0, u) / this.lead }); });
    while (this.i < this.beats.length && this.t > this.beats[this.i] + this.win + lag()) { this.res.push(null); if (this.onMiss) this.onMiss(this.i); this.i++; } if (this.i >= this.beats.length) { const h = this.res.filter(Boolean), p = h.filter(q => q === 'perfect').length, n = this.beats.length, s = (h.length + p * .25) / (n * 1.25); this.finish({ ok: h.length >= n * .5, hits: h.length, perfects: p, n, score: s, q: s > .85 ? 'perfect' : s > .6 ? 'good' : 'ok' }); } }
  on(ty) { if (ty !== 'down' || this.i >= this.beats.length) return; const e = Math.abs(I.due(this.t - this.beats[this.i])); if (e <= this.win) { const q = e <= .07 ? 'perfect' : 'good'; this.res.push(q); if (this.onHit) this.onHit(this.i, q); TF.emit('beat', { i: this.i, q, at: this.ats[this.i % this.ats.length] }); this.i++; } else if (this.onStray) this.onStray(); }
  bot(b) { if (this.i >= this.beats.length) return; if (this.bi !== this.i) { this.bi = this.i; this.bt = this.beats[this.i] + b.err(.05); this.bd = 0; } if (this.t >= this.bt && !this.bd) { this.bd = 1; b.click(); } }
}
/* SLICE — drag across each marked cut, either direction, any order when free:true. {strokes:[[[x,z],[x,z]]...], time, tol, onCut(i, q)} -> {ok, q, n, of, score, left} */
class Slice extends Verb {
  start() { this.time = (this.time || 5) * tk(); this.tol = (this.tol || .2) * wk(); this.cut = this.strokes.map(() => false); this.n = 0; this.e = null; this.dev = 0; }
  next() { return this.cut.indexOf(false); }
  update(dt) { this.t += dt; const nx = this.next(); this.strokes.forEach(([a, b], i) => { if (this.cut[i]) return; const hot = this.free || i === nx; TF.marks.line(Array.from({ length: 10 }, (_, k) => [TF.lerp(a[0], b[0], k / 9), TF.lerp(a[1], b[1], k / 9)]), { color: hot ? TF.pal.gold : '#ffffff', alpha: hot ? 1 : .3, dash: true, width: hot ? .03 : .018, y: this.y || .05 }); if (i === nx) { const m = (Math.sin(this.t * 7) + 1) / 2; TF.marks.disc(TF.lerp(a[0], b[0], m), TF.lerp(a[1], b[1], m), .07, { color: TF.pal.gold, alpha: .8, y: (this.y || .05) + .01 }); } });
    if (I.down) I.thumb ? this.swipe() : this.sweep(); else this.run = null; if (this.n === this.cut.length || this.t > this.time) { const s = this.n / this.cut.length, f = C(1.25 - this.t / this.time); this.finish({ ok: s >= .5, n: this.n, of: this.cut.length, score: s * (.6 + .4 * f), left: Math.max(0, this.time - this.t), q: s === 1 && f > .45 ? 'perfect' : s > .8 ? 'good' : 'ok' }); } }
  /* a thumb that only rests on the glass does not own the knife */
  grip() { const r = this.run; return !!r && I.now - I.mvAt < .25 && (!!r.e || Math.hypot(I.fx - r.x, I.fy - r.y) > 5); }
  grab() { this.run = null; return null; }
  /* a finger covers five cuts at once, so it is read by movement: a swipe along the next cut, as long as three quarters of it, makes that cut wherever it starts. The knife is shown on the cut itself */
  swipe() { const x = I.fx, y = I.fy, r = this.run; if (!r) { this.run = { x, y, t: this.t, e: null }; return; } if (r.e) { const s = (r.e.x - x) * r.e.u + (r.e.y - y) * r.e.v; if (s < 0) { r.e.x = x; r.e.y = y; } else if (s > 6) this.run = { x: r.e.x, y: r.e.y, t: this.t, e: null }; return; }
    const dx = x - r.x, dy = y - r.y; if (Math.hypot(dx, dy) < 5 || this.t - r.t > 1.1) { if (this.t - r.t > .3) { r.t = this.t; r.x = x; r.y = y; } return; }
    const P = q => TF.cam.project([q[0], .05, q[1]]); let b = null; const nx = this.next(); this.strokes.forEach(([p, q], i) => { if (this.cut[i] || (!this.free && i !== nx)) return; const A = P(p), B = P(q), L = Math.hypot(B.x - A.x, B.y - A.y) || 1, u = (B.x - A.x) / L, v = (B.y - A.y) / L, along = dx * u + dy * v, off = Math.abs(dx * v - dy * u), far = Math.hypot((A.x + B.x) / 2 - x, (A.y + B.y) / 2 - y); if (off < Math.abs(along) * .85 && (!b || far < b.far)) b = { i, A, B, L, u, v, along, far, p, q }; }); if (!b) return;
    const w = C(Math.abs(b.along) / b.L), s = b.along > 0 ? b.A : b.B, e = b.along > 0 ? b.B : b.A; I.carry(s.x + (e.x - s.x) * w, s.y + (e.y - s.y) * w);
    if (Math.abs(b.along) >= Math.max(16, b.L * .72)) { const g = Math.sign(b.along); this.cut[b.i] = true; this.n++; r.e = { x, y, u: b.u * g, v: b.v * g }; if (this.onCut) this.onCut(b.i); TF.emit('cut', { i: b.i, a: b.p, b: b.q }); } }
  sweep() { const p = [I.g[0], I.g[2]], nx = this.next(); for (let i = 0; i < this.strokes.length; i++) { if (this.cut[i] || (!this.free && i !== nx)) continue; const [a, b] = this.strokes[i], da = Math.hypot(p[0] - a[0], p[1] - a[1]), db = Math.hypot(p[0] - b[0], p[1] - b[1]); if (this.e && this.e.i === i && this.t - this.e.t < .8) { if ((this.e.s === 0 ? db : da) < this.tol) { this.cut[i] = true; this.n++; this.e = null; if (this.onCut) this.onCut(i); TF.emit('cut', { i, a, b }); return; } } if (da < this.tol) this.e = { i, s: 0, t: this.t }; else if (db < this.tol) this.e = { i, s: 1, t: this.t }; if (this.e && this.e.i === i) return; } }
  bot(b, dt) { const i = this.next(); if (i < 0) return; const [a, c] = this.strokes[i]; if (this.bi !== i) { this.bi = i; this.bs = 0; } if (this.bs === 0) { b.goto([a[0], .06, a[1]], dt, 11); if (Math.hypot(I.g[0] - a[0], I.g[2] - a[1]) < this.tol * .85) { this.bs = 1; if (!I.down) b.down(); } } else { b.goto([c[0], .06, c[1]], dt, 11); if (Math.hypot(I.g[0] - c[0], I.g[2] - c[1]) < this.tol * .6) this.bs = 0; } }
  end() { }
}
/* PUSH — hold and drag an object along a lane; too fast and it wobbles over. {path:[[x,z]...], node, max(units/s), time, onMove(p, u, speed)} -> {ok, q, wob, u} */
class Push extends Verb {       /* wait: this many seconds may pass before the first touch, the clock starts with it */
  start() { this.time = (this.time || 6) * tk(); this.max = (this.max || 2.6) * (.6 + .4 * wk()); this.u = 0; this.wob = 0; this.top = 0; this.len = 0; for (let i = 0; i < this.path.length - 1; i++) this.len += Math.hypot(this.path[i + 1][0] - this.path[i][0], this.path[i + 1][1] - this.path[i][1]); }
  grip() { return I.down && !!this.own && I.now - I.mvAt < 1; }
  grab(x, y) { const o = this.at(this.u), p = TF.cam.project([o[0], .05, o[1]]); this.own = Math.hypot(p.x - x, p.y - y) < 100; return this.own ? [p.x - x, p.y - y] : null; }
  at(u) { let l = u * this.len; for (let i = 0; i < this.path.length - 1; i++) { const a = this.path[i], b = this.path[i + 1], s = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l <= s || i === this.path.length - 2) return [TF.lerp(a[0], b[0], C(l / s)), TF.lerp(a[1], b[1], C(l / s))]; l -= s; } }
  update(dt) { if ((this.idle = this.wait > 0 && !this.u && !I.down)) this.wait -= dt; else this.t += dt; const P = this.at(this.u); for (let i = 0; i < 18; i++) { const u = i / 17; if (u > this.u) { const p = this.at(u), q = this.at(Math.max(0, u - .02)); if (i % 2) TF.marks.arrow(p[0], p[1], Math.atan2(p[1] - q[1], p[0] - q[0]), .11, { color: TF.pal.gold, alpha: .55 + .4 * Math.sin(this.t * 6 - i) }); } } const e = this.at(1); TF.marks.ring(e[0], e[1], .36, { color: TF.pal.ready, width: .04 }); let sp = 0; if (I.down) { let best = this.u, bd = 9; for (let k = 0; k <= 14; k++) { const u = C(this.u + k * .012 - .012), p = this.at(u), d = Math.hypot(p[0] - I.g[0], p[1] - I.g[2]); if (d < bd) { bd = d; best = u; } } if (bd < .9 && best > this.u) { const nu = Math.min(best, this.u + this.max * 2.2 * dt / this.len); sp = (nu - this.u) * this.len / dt; this.u = nu; this.own = true; } } this.sp = TF.damp(this.sp || 0, sp, 10, dt); this.wob = C(this.wob + (this.sp > this.max ? (this.sp / this.max - 1) * 1.5 : -.7) * dt); this.top = Math.max(this.top, this.wob); if (!I.down) TF.marks.ring(P[0], P[1], .42 + .05 * Math.sin(this.t * 8), { color: TF.pal.gold, width: .05 }); if (this.node) this.node.pos = [this.at(this.u)[0], this.node.pos[1], this.at(this.u)[1]]; if (this.onMove) this.onMove(this.at(this.u), this.u, this.sp, this.wob); if (this.wob >= 1) return this.finish({ ok: false, why: 'fast', u: this.u, wob: 1 }); if (this.u >= .985) return this.finish({ ok: true, q: this.top < .15 ? 'perfect' : 'good', wob: this.top, u: 1, time: this.t }); if (this.t > this.time) this.finish({ ok: this.u > .6, q: 'ok', why: 'slow', u: this.u, wob: this.top }); }
  bot(b, dt) { if (!this.bd) { const p = this.at(0); b.goto([p[0], .06, p[1]], dt, 9); if (b.near(p, .15)) { this.bd = 1; b.down(); this.bu = 0; } return; } this.bu = Math.min(1, this.bu + this.max * (.72 + b.err(.1)) * dt / this.len); const p = this.at(this.bu); b.set([p[0], .06, p[1]]); }
  end() { }
}
/* CHOICE — push or bail. {opts:[{id, label, act:'tap'|'up'|'down'|'left'|'right'|'hold'|'bail', pay?, risk?}], time, def:id on timeout, at} -> id */
class Choice extends Verb {
  start() { TF.game.setPrompt({ opts: this.opts, at: this.at || null, text: this.text || '', verb: this }); this.time = this.time || 0; }
  update(dt) { this.t += dt; if (this.time && this.t > this.time) this.finish(this.def || this.opts[this.opts.length - 1].id); if (this.onTick) this.onTick(this.t); }
  /* raw down/up are not choices; a gesture only counts if its press began after the choice opened (no leftover taps from the last beat) */
  on(ty, d) { if (ty === 'down') { this.armed = !I.thumb || this.opts.length < 2 || this.t > .3; return; } if (ty === 'up' || ty === 'move') return; const cmd = ty === 'bail' || (ty === 'flick' && d.src === 'key'); if (!cmd && !this.armed) return; const a = ty === 'flick' ? d.dir : ty, o = this.opts.find(q => q.act === a); if (o) this.finish(o.id); }
  end() { TF.game.setPrompt(null); }
  bot(b, dt) { if (this.bt === undefined) { this.bt = .12 + b.lag; const l = this.opts.filter(o => o.act !== 'bail'); this.bo = b.choose ? b.choose(this.opts, this) : l[Math.floor(b.rng() * l.length)]; } if (this.t > this.bt && !this.bd) { this.bd = 1; b.act(this.bo.act); } }
}
class Wait extends Verb { update(dt) { this.t += dt; if (this.fn) this.fn(C(this.t / this.T), dt); if (this.t >= this.T) this.finish(true); } }
class Par extends Verb { keep() { return this.l.some(v => !v.done && v.keep && v.keep()); } get thumbs() { return this.l.some(v => !v.done && v.thumbs); } grip() { return this.l.some(v => !v.done && v.grip && v.grip()); } grab(x, y) { for (const v of this.l) if (!v.done && v.grab) { const o = v.grab(x, y); if (o) return o; } return null; } start() { this.l.forEach(v => v.start()); } update(dt) { this.l.forEach(v => { if (!v.done) v.update(dt); }); if (this.any ? this.l.some(v => v.done) : this.l.every(v => v.done)) this.finish(this.l.map(v => v.result)); } on(t, d) { this.l.forEach(v => { if (!v.done) v.on(t, d); }); } bot(b, dt) { const v = this.l.find(q => !q.done && q.bot !== Verb.prototype.bot); if (v) v.bot(b, dt); } }
Object.assign(VB, { toss: o => new Toss(o), press: o => new Press(o), hold: o => new Hold(o), trace: o => new Trace(o), aim: o => new Aim(o), rhythm: o => new Rhythm(o), slice: o => new Slice(o), push: o => new Push(o), choice: o => new Choice(o), wait: (T, fn) => new Wait({ T, fn }),
  /* tween: anim(seconds, fn(e 0..1), ease) */
  anim: (T, fn, ease) => new Wait({ T, fn: u => fn((ease || TF.ease.inOut)(u)) }),
  /* move a node: slide(node, [x,y,z], seconds, {arc:height, ease, spin:[x,y,z] turns}) */
  slide: (node, to, T = .35, o = {}) => { let a, r; return new Wait({ T, fn: u => { if (!a) { TF.toWorld(node); a = node.pos.slice(); r = node.rot.slice(); } const e = (o.ease || TF.ease.inOut)(u); node.pos = arc(a, to, o.arc || 0, e); if (o.spin) node.rot = r.map((v, i) => v + o.spin[i] * TAU * e); } }); },
  par: (l, any) => new Par({ l, any }) });
/* common outlines for trace, centred on (x,z) with half-size s */
TF.shapes = {
  heart: (x, z, s) => Array.from({ length: 49 }, (_, i) => { const t = i / 48 * TAU; return [x + s * Math.pow(Math.sin(t), 3), z - s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16]; }),
  circle: (x, z, s) => Array.from({ length: 41 }, (_, i) => { const t = i / 40 * TAU; return [x + s * Math.sin(t), z - s * Math.cos(t)]; }),
  star: (x, z, s) => Array.from({ length: 11 }, (_, i) => { const t = i / 10 * TAU, r = i % 2 ? s * .45 : s; return [x + r * Math.sin(t), z - r * Math.cos(t)]; }),
  smile: (x, z, s) => Array.from({ length: 21 }, (_, i) => { const t = Math.PI * (.12 + .76 * i / 20); return [x - s * Math.cos(t), z + s * .8 * Math.sin(t)]; }),
  wave: (x, z, s) => Array.from({ length: 33 }, (_, i) => { const u = i / 32 * 2 - 1; return [x + s * 1.4 * u, z + s * .45 * Math.sin(u * 7)]; }),
  fish: (x, z, s) => Array.from({ length: 41 }, (_, i) => { const t = i / 40 * TAU; return [x + s * (Math.cos(t) - .5 * Math.sin(t) ** 2) * 1.1, z + s * Math.cos(t) * Math.sin(t) * 1.1]; }),
  spiral: (x, z, s) => Array.from({ length: 49 }, (_, i) => { const t = i / 48 * TAU * 2, r = s * (.15 + .85 * i / 48); return [x + r * Math.sin(t), z - r * Math.cos(t)]; })
};
/* detach a node to world space, keeping where it is */
TF.toWorld = n => { if (!n.parent || n.parent === TF.root) { if (!n.parent) TF.root.add(n); return n; } const p = n.worldPos(); let r = n.rot.slice(), s = n.scl.slice(), q = n.parent; while (q && q !== TF.root) { r = [r[0] + q.rot[0], r[1] + q.rot[1], r[2] + q.rot[2]]; s = s.map((v, i) => v * q.scl[i]); q = q.parent; } TF.root.add(n); n.pos = p; n.rot = r; n.scl = s; return n; };
})();

