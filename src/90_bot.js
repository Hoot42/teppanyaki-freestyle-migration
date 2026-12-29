/* TeppanYaki: Freestyle — the practice partner. Plays through the real input layer: drives the title show, "Watch it done", and automated tests. */
(() => {
'use strict';
const TF = window.TF, I = TF.input, G = TF.game, gauss = r => (r() + r() + r() + r() - 2) * 1.0;
const B = TF.bot = { on: false, skill: .9, queue: [], rng: TF.rng(7), t: 0, think: 0,
  get lag() { return .05 + (1 - B.skill) * .55; },
  err: s => gauss(B.rng) * s * (.25 + (1 - B.skill) * 3.4),
  wob: (s, t) => Math.sin(t * 5.3) * s * (1 - B.skill) * 2,
  set(p) { const q = TF.cam.project([p[0], p[1] || .06, p[2]]); I.to(q.x, q.y); },
  px(x, y, dt) { const sp = (500 + 1500 * B.skill) * dt * (I.rect.height / 720), d = Math.hypot(x - I.x, y - I.y); if (d <= sp) I.to(x, y); else I.to(I.x + (x - I.x) / d * sp, I.y + (y - I.y) / d * sp); },
  goto(p, dt, sp) { if (!B.off || B.t > B.offT) { B.off = [B.err(.09), B.err(.09)]; B.offT = B.t + .6; } const x = I.g[0], z = I.g[2], tx = p[0] + B.off[0], tz = p[2] + B.off[1], d = Math.hypot(tx - x, tz - z), m = (sp || 2.2 + 5 * B.skill) * dt; if (d <= m) B.set([tx, .06, tz]); else B.set([x + (tx - x) / d * m, .06, z + (tz - z) / d * m]); },
  near: (p, tol) => Math.hypot(I.g[0] - p[0], I.g[2] - (p.length === 3 ? p[2] : p[1])) < tol + .13 * (1 - B.skill) + .13,
  down() { B.queue = B.queue.filter(q => !q.rel); if (I.down) I.release('ptr'); I.press('ptr'); }, up: () => I.release('ptr'), click() { B.down(); const q = [B.t + .06, () => I.release('ptr')]; q.rel = true; B.queue.push(q); },
  act(a) { if (a === 'tap') B.click(); else if (a === 'hold') { I.press('ptr'); B.queue.push([B.t + .4, () => I.release('ptr')]); } else if (a === 'circle') { const c = [I.x, I.y], n = 14, r = I.rect.height * .07; for (let i = 0; i <= n; i++) B.queue.push([B.t + i * .025, () => { const q = i / n * TF.TAU; I.to(c[0] + Math.sin(q) * r, c[1] - (1 - Math.cos(q)) * r); if (i === 0) I.press('ptr'); if (i === n) I.release('ptr'); }]); } else I.cmd(a); },
  /* perform a trick's input sequence */
  trick(id) { const t = TF.trickDefs[id]; if (!t || !t.seq) return; t.seq.forEach((a, i) => B.queue.push([B.t + .02 + i * .14, () => B.act(a)])); B.think = B.t + .55 + t.seq.length * .14; },
  policy: { tricks: true, cook: true, second: true, kiai: true, dishes: 3, only: null },
  choose(opts, v) { const keep = opts.filter(o => o.act !== 'bail'); B.beats = (B.beats || 0) + 1; const want = 1 + Math.floor(B.skill * 3); const more = keep.find(o => o.more), stop = keep.find(o => !o.more); if (more && stop) { if (B.beats % (want + 1) !== 0) return more; return stop; } return keep[Math.floor(B.rng() * keep.length)]; },
  start(skill = .9, policy = {}, seed = 7) { B.on = true; B.skill = skill; B.queue = []; B.rng = TF.rng(seed); B.t = 0; B.off = null; B.offT = 0; B.think = .4; B.beats = 0; B.policy = Object.assign({ tricks: true, cook: true, second: true, kiai: true, dishes: skill > .7 ? 3 : 2, only: null }, policy); }, stop() { B.on = false; B.queue = []; if (I.down) { I.down = false; } },
  update(dt) { if (!B.on || !G.S || G.paused) return; B.t += dt; for (const q of B.queue.slice()) if (B.t >= q[0]) { B.queue.splice(B.queue.indexOf(q), 1); q[1](); } const S = G.S, P = B.policy; if (S.phase === 'over') return;
    const rdy = G.dishes.filter(d => d.phase === 'burnt' || (d.phase === 'cook' && ['ready', 'late'].includes(G.cookState(d).ph)));
    if (P.kiai && S.kiai >= 100 && B.skill > .5 && TF.chef.cine.view !== 'preview' && B.rng() < dt) I.cmd('kiai');
    if (G.focus) { if (G.focus.v) G.focus.v.bot(B, dt); if (P.second && rdy.length && B.rng() < dt * B.skill * 1.8 && rdy.some(d => G.cookState(d).ph !== 'ready' || G.cookState(d).p > .12)) I.cmd('second'); B.think = Math.max(B.think, B.t + B.lag); return; }
    if (B.queue.length) return;
    if (P.cook && rdy.length) { const d = rdy[0]; B.goto([d.x, .06, d.z], dt); if (B.near([d.x, d.z], .1) && B.t > B.think) { B.think = B.t + .35 + B.lag; if (d.phase !== 'burnt' && B.skill > .6 && B.rng() < .35) { I.cmd('up'); } else B.click(); } return; }
    if (B.t < B.think) return; if (P.only) { if (TF.routines[P.only]) { const i = S.foods.indexOf(P.only); if (i >= 0 && G.canStart(P.only)) I.cmd('food' + (i + 1)); B.think = B.t + .4; } else B.trick(P.only); return; }
    const can = S.foods.filter(id => G.canStart(id)); if (P.cook && can.length && G.dishes.length < P.dishes && (B.rng() < .75 || !P.tricks)) { can.sort((a, b) => (S.foodsDone[a] || 0) - (S.foodsDone[b] || 0) + (B.rng() - .5) * .5); I.cmd('food' + (S.foods.indexOf(can[0]) + 1)); B.think = B.t + .25 + B.lag; return; }
    if (P.tricks) { const own = (S.tricks || TF.tricks.owned()).filter(id => TF.trickDefs[id] && TF.trickDefs[id].seq); if (own.length) { const l = own.filter(id => id !== B.lastTrick), id = (l.length ? l : own).sort((a, b) => TF.trickDefs[b].gain * G.staleMult(b) * (.5 + B.rng()) - TF.trickDefs[a].gain * G.staleMult(a) * (.5 + B.rng()))[0]; B.lastTrick = id; if (G.dishes.some(d => Math.hypot(d.x - I.g[0], d.z - I.g[2]) < .75) || I.g[2] < 0) B.set([TF.lerp(-1, 1, B.rng()), .06, .75]); B.trick(id); } } else B.goto([0, .06, .8], dt); }
};
/* headless match for balance tests: TF.sim({level, skill, diff, kind, seed, policy}) -> result */
TF.sim = (o = {}) => { const lv = typeof o.level === 'object' ? o.level : TF.career.level(o.level); TF.simming = true; G.start(lv, { kind: o.kind || 'shift', diff: o.diff || 'normal', seed: o.seed || 1, tricks: o.tricks || null }); const S = G.S; B.start(o.skill === undefined ? .7 : o.skill, o.policy, o.seed || 1); const dt = o.dt || 1 / 120, max = (o.max || 220) / dt, trace = []; for (let i = 0; i < max && S.phase !== 'over'; i++) { if (i % 6 === 0) TF.cam.update(dt * 6); I.tick(dt); B.update(dt); G.update(dt); TF.particles.clear(); if (o.trace && i % 120 === 0) trace.push([i / 120 | 0, S.phase, Math.round(S.meter), +S.tips.toFixed(2), G.focus ? G.focus.info.id + ':' + (G.focus.info.act || '') + ':' + (G.focus.v ? G.focus.v.constructor.name : '') : '-', G.dishes.map(d => d.id + '/' + d.phase).join(' ')].join(' | ')); } const r = S.phase === 'over' ? G.last : G.result(); r.finished = S.phase === 'over'; r.log = S.log; r.trace = trace; B.stop(); G.quit(); TF.simming = false; return r; };
})();

