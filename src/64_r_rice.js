/* TeppanYaki: Freestyle — BEATING-HEART RICE, plus TF.rk: the small stage kit shared by rice, quick foods and desserts.
   Every routine below is wrapped in RK.safe(), which removes all loose props and resets the spatula on ANY exit (finish, bail, kill). */
(() => {
'use strict';
const TF = window.TF, V = TF.verbs, C = TF.clamp, L = TF.lerp, E = TF.ease, TAU = TF.TAU, GEO = TF.geo, hand = TF.hand;

/* ================= shared kit ================= */
const noop = () => { };
const RK = TF.rk = {
  /* effects / sound / crowd: never throw if a module is missing something */
  fx(name, ...a) { const f = TF.fx && TF.fx[name]; if (f) try { return f(...a); } catch (e) { TF.err(e, 'rk.fx ' + name); } },
  sfx(name, at, o) { if (TF.audio && TF.audio.sfx) TF.audio.sfx(name, Object.assign({ at }, o)); },
  react(who, kind, s = 1) { if (TF.guests && TF.guests.react) TF.guests.react(who, kind, s); },
  /* food model with every optional method guaranteed */
  mk(kind, o) { const n = TF.food.make(kind, o); for (const f of ['cook', 'open', 'beat', 'toss', 'melt', 'fold', 'brown', 'puff', 'stack']) if (!n[f]) n[f] = noop; if (!n.pieces) n.pieces = [n]; n.h = n.h || .15; n.r = n.r || .3; return n; },
  flash(p, col, pow, rad) { TF.flash(p, col, pow, rad); },
  /* rate limiter for effects fired from per-step callbacks */
  gate(sec) { let last = -9; return () => { const t = TF.game.S ? TF.game.S.t : 0; if (t - last < sec && t >= last) return false; last = t; return true; }; },
  plates() { return Array.from({ length: TF.guests.count() }, (_, i) => TF.guests.plate(i)); },
  /* run fn(t, verb) after each update of a verb */
  tick(verb, fn) { const u = verb.update; verb.update = function (dt) { u.call(verb, dt); if (!verb.done) fn(verb.t, verb); }; return verb; }
};

/* ---------- spatula kicks and squash springs, run on game time ---------- */
let kick = 0, springs = [];
RK.jab = (a = 1) => { kick = Math.min(1.4, Math.max(kick, a)); };
/* squash & stretch: k > 0 squashes flat, then rings back to rest */
RK.squash = (n, k = .3, sec = .45) => { if (!n) return; const o = springs.find(s => s.n === n), base = o ? o.base : n.scl.slice(); springs = springs.filter(s => s !== o); springs.push({ n, k, t: 0, sec, base }); };
RK.rest = n => { const o = springs.find(s => s.n === n); if (o) { n.scl = o.base.slice(); springs = springs.filter(s => s !== o); } };
TF.mod({ name: 'rk', shiftStart() { springs = []; kick = 0; }, update(dt) {
  if (kick > 0) { kick = Math.max(0, kick - dt * 6); const q = Math.min(1, kick); hand.tilt = -.16 * q; hand.lift = .34 * Math.sin(q * Math.PI) * .9; }
  for (let i = springs.length - 1; i >= 0; i--) { const s = springs[i]; s.t += dt; const u = s.t / s.sec; if (u >= 1) { s.n.scl = s.base.slice(); springs.splice(i, 1); continue; } const w = s.k * Math.cos(u * 11) * (1 - u) ** 2; s.n.scl = [s.base[0] * (1 + w * .6), s.base[1] * (1 - w), s.base[2] * (1 + w * .6)]; }
} });

/* ---------- lead the spatula to a spot while a verb does not need the pointer (rhythm, presses). Call every step. ---------- */
let gp = null, gt = -9;
RK.guide = (x, z) => { const t = TF.game.S ? TF.game.S.t : 0; if (!gp || t - gt > .05 || t < gt) gp = hand.pos.slice(); gt = t; gp[0] = TF.damp(gp[0], x, 24, 1 / 120); gp[2] = TF.damp(gp[2], z, 24, 1 / 120); hand.pos[0] = gp[0]; hand.pos[2] = gp[2]; hand.anchor.pos[0] = gp[0]; hand.anchor.pos[2] = gp[2]; };
/* rhythm whose taps make the spatula travel from pad to pad. dz = how far in front of the pad the blade lands */
RK.beat = (k, o, fn, dz = .1) => { const v = k.rhythm(o); return RK.tick(v, (t, q) => { const a = q.ats[Math.min(q.i, q.beats.length - 1) % q.ats.length]; RK.guide(a[0], a[1] + dz); if (fn) fn(t, q); }); };
/* glowing outline around a heart, so the shape reads from across the room */
const HP = TF.shapes.heart(0, 0, 1);
RK.heartGlow = (x, z, s, a = .8, y = .05) => { for (let i = 0; i < HP.length - 1; i += 1) TF.marks.seg([x + HP[i][0] * s, z + HP[i][1] * s], [x + HP[i + 1][0] * s, z + HP[i + 1][1] * s], { color: TF.pal.trick, width: .03, alpha: a, y, glow: 1.8 }); };

/* ---------- props that always get cleaned up ---------- */
class Props {
  constructor(k) { this.k = k; this.l = []; }
  add(n, pos) { if (pos) n.pos = pos.slice(); this.k.prop(n); this.l.push(n); return n; }
  drop(n) { if (!n) return; this.k.unprop(n); this.l = this.l.filter(q => q !== n); }
  /* move a prop under another node (keeps local position given) */
  give(n, parent, pos) { this.k.unprop(n); this.l = this.l.filter(q => q !== n); if (pos) n.pos = pos.slice(); parent.add(n); return n; }
  /* hand a prop over to somebody else (a guest's plate): no longer ours to clean */
  forget(n) { const G = this.k.G; G.temp = G.temp.filter(q => q !== n); this.l = this.l.filter(q => q !== n); return n; }
  clear() { for (const n of this.l.slice()) this.drop(n); }
}
RK.safe = fn => function* (k, d, i) { const P = new Props(k); try { return yield* fn(k, d, P, i); } finally { P.clear(); if (hand.load) { const n = k.drop(); if (n) n.remove(); } hand.tilt = hand.twirl = hand.lift = 0; hand.hidden = false; kick = 0; } };

/* ---------- small verbs ---------- */
/* wait at least T, and until the button is up, so the last gesture can not leak into a choice */
class Settle extends TF.Verb { update(dt) { this.t += dt; if (this.t >= this.T && (!TF.input.down || this.t > 1.3)) this.finish(true); } }
RK.settle = (T = .1) => new Settle({ T });
/* push or bail. returns true to push */
RK.push = function* (k, o) { yield RK.settle(.1); const v = k.choice({ text: o.text || '', at: o.at || null, time: o.time || 2.4, def: 'stop', opts: [{ id: 'more', label: o.more, act: 'tap', more: true, pay: o.pay, risk: o.risk }, { id: 'stop', label: o.stop, act: 'up' }] }); const r = yield v; if (r === 'more') yield RK.settle(.02); return r === 'more'; };
/* scoop: spatula dips, the dish hops up onto it */
RK.scoop = function* (k, d, h = .5) { const p = d.node.pos.slice(); hand.tilt = .35; RK.sfx('scrape', p); RK.squash(d.food, .22, .3); yield k.anim(.2, e => { d.node.pos = [p[0], L(p[1], h, e), p[2]]; hand.tilt = .35 * (1 - e); }, E.back); hand.tilt = 0; };
/* send a dish to a guest and pay for it */
RK.deliver = function* (k, d, g, o = {}) { const p = TF.guests.plate(g); RK.sfx('whoosh', d.node.pos); yield k.slide(d.node, [p[0], p[1] + .03, p[2]], o.T || .5, { arc: o.arc === undefined ? .8 : o.arc, spin: o.spin || [0, 0, 0], ease: E.inOut }); RK.sfx('plate', p); RK.squash(d.food, .3); k.plate({ guest: g, share: o.share, q: o.q, node: d.food }); };
/* deal several nodes out to guests, one after the other. list: [{node, g, share, q}] */
RK.deal = function* (k, P, list, o = {}) { const gap = o.gap || .16, T = o.T || .48, from = list.map(q => { TF.toWorld(q.node); return q.node.pos.slice(); }), done = list.map(() => false); yield k.wait(gap * (list.length - 1) + T, (u) => { const t = u * (gap * (list.length - 1) + T); list.forEach((q, i) => { if (done[i]) return; const e = C((t - i * gap) / T); if (e <= 0) return; const b = TF.guests.plate(q.g); q.node.pos = TF.arc(from[i], [b[0], b[1] + .03, b[2]], o.arc === undefined ? .8 : o.arc, E.inOut(e)); if (o.spin) q.node.rot[1] = o.spin * TAU * e; if (e >= 1) { done[i] = true; RK.sfx('plate', b, { pitch: 1 + i * .06 }); P.forget(q.node); k.plate({ guest: q.g, share: q.share, q: q.q, node: q.node }); if (o.onLand) o.onLand(q, i); } }); }); };
/* n guests, hungriest first, all different */
RK.guests = n => { const c = TF.guests.count(), out = []; const a = TF.game.nextGuest(); for (let i = 0; i < Math.min(n, c); i++) out.push((a + i * (c > 3 && n < c ? 2 : 1)) % c); const u = [...new Set(out)]; for (let i = 0; u.length < Math.min(n, c); i++) if (!u.includes(i)) u.push(i); return u; };
RK.steam = (p, n) => RK.fx('steam', p, n);
RK.crumbs = (p, col, n = 10, sp = 1.6) => { for (let i = 0; i < n; i++) TF.puff({ pos: [p[0] + TF.rand(-.12, .12), p[1] + .05, p[2] + TF.rand(-.12, .12)], vel: [TF.rand(-sp, sp), TF.rand(1, 2.4), TF.rand(-sp, sp)], size: .028, life: TF.rand(.4, .8), color: col, shape: 5, grav: 8, floor: .02 }); };

/* ---------- a little crowd of rice grains (one draw call) that can be told where to go ---------- */
const grainGeo = GEO.sphere(.03, 6, 4).scale(1, .85, 2.1), grainMat = TF.mat({ color: '#d9cbaa', rough: .45, sss: .4, coat: .2 });
const TINTS = [[1, 1, 1, 1], [1, .97, .9, 1], [1, .92, .72, 1], [1, .74, .2, 1], [.34, .72, .2, 1], [1, .42, .16, 1]];
class Grains {
  constructor(n) { this.n = n; this.p = []; this.to = []; this.r = []; this.v = []; this.rate = []; this.hop = []; this.s = []; this.node = TF.node({ geo: grainGeo, mat: grainMat }); this.tmp = new Float32Array(16); const l = []; for (let i = 0; i < n; i++) { this.p.push([0, -1, 0]); this.to.push([0, -1, 0]); this.r.push([TF.rand(-.5, .5), TF.rand(TAU), TF.rand(-.4, .4)]); this.rate.push(TF.rand(6, 13)); this.hop.push(0); this.s.push(1); const c = i % 13 === 0 ? 3 : i % 17 === 0 ? 4 : i % 23 === 0 ? 5 : i % 3; l.push({ pos: [0, -1, 0], tint: TINTS[c] }); } this.node.instances(l); }
  send(fn, hop = .25) { for (let i = 0; i < this.n; i++) { const t = fn(i); if (t) { this.to[i] = t; this.hop[i] = hop * TF.rand(.5, 1.3); this.r[i][1] += TF.rand(-2, 2); } } }
  free() { TF.dispose(this.node); }
  step(dt) { if (TF.simming) return; const a = this.node.inst; for (let i = 0; i < this.n; i++) { const p = this.p[i], t = this.to[i], k = 1 - Math.exp(-this.rate[i] * dt); p[0] += (t[0] - p[0]) * k; p[1] += (t[1] - p[1]) * k; p[2] += (t[2] - p[2]) * k; this.hop[i] *= Math.exp(-7 * dt); const h = this.hop[i], s = this.s[i]; TF.m.trs([p[0], p[1] + h, p[2]], [this.r[i][0] + h * 9, this.r[i][1], this.r[i][2]], [s, s, s], this.tmp); const m = this.tmp, o = i * 16; a[o] = m[0]; a[o + 1] = m[4]; a[o + 2] = m[8]; a[o + 3] = m[12]; a[o + 4] = m[1]; a[o + 5] = m[5]; a[o + 6] = m[9]; a[o + 7] = m[13]; a[o + 8] = m[2]; a[o + 9] = m[6]; a[o + 10] = m[10]; a[o + 11] = m[14]; } this.node.instDirty = true; }
}
RK.Grains = Grains;

/* ================= RICE ================= */
const X = 0, Z = .3, HS = .68;                      // stage centre and heart half-size
const inHeart = () => { for (let i = 0; i < 40; i++) { const x = TF.rand(-1.15, 1.15), y = TF.rand(-1.15, 1.25), a = x * x + y * y - 1; if (a * a * a - x * x * y * y * y < 0) return [x * .84, -y * .84]; } return [0, 0]; };
const heartScale = f => HS / Math.max(.2, f.r);    // fit the model to the traced outline
/* lub-dub, lub-dub: pairs of taps, `gap` seconds from heart beat to heart beat */
const lubdub = (n, gap) => Array.from({ length: n * 2 }, (_, i) => .62 + Math.floor(i / 2) * gap + (i % 2) * Math.min(.24, gap * .36));

TF.routine({
  id: 'rice', name: 'Heart Rice', jp: '炒飯', blurb: 'Chop it, shape a heart, make it beat.', cook: [{ side: 6, win: 3.5, late: 2.6 }], ringR: .6,
  /* the heart keeps a pulse while it cooks, faster when it is ready */
  tick(d, dt) { const g = d.data.grains; if (g) g.step(dt); if (d.phase === 'cook' && d.food && d.food.beat && d.data.alive) { const s = d.stage < 1 && TF.game.cookState(d).ph !== 'cook' ? 5.2 : 3.2; d.data.ph = (d.data.ph || 0) + dt * s; const q = d.data.ph % TAU, b = Math.exp(-Math.pow((q - 1) * 4, 2)) + .7 * Math.exp(-Math.pow((q - 1.9) * 4, 2)); d.food.beat(b * .55); const h = d.data.hs; if (h) { const q = TF.damp(d.food.scl[0], h * .82, 5, dt); d.food.scl = [q, q, q]; } RK.heartGlow(d.x, d.z - .04, .59 + b * .07, .35 + b * .4); } },
  prep: RK.safe(function* (k, d, P) {
    d.node.pos = [X, 0, Z];
    /* 1 — dump: the bowl swings in, tips, and the rice thumps down */
    const grains = d.data.grains = new Grains(210); P.add(grains.node);
    const bowl = P.add(RK.mk('bowl', { glaze: '#b8352a' }), [2.6, 1.5, 1.7]), mound = RK.mk('rice', { fried: true }); mound.scale = [.01, .01, .01]; d.node.add(mound); d.food = mound;
    let poured = 0; const n = grains.n, ms = .5 / mound.r;
    yield k.wait(.72, u => { const a = E.out(C(u / .45)), t = E.back(C((u - .3) / .4)); bowl.pos = [L(2.6, X + .34, a), L(1.6, 1.05, a), L(1.7, Z, a)]; bowl.rot = [0, 0, t * 2.15]; if (u > .38) { const want = Math.floor(C((u - .38) / .5) * n); while (poured < want) { const i = poured++, q = TF.rand(TAU), r = Math.sqrt(Math.random()); grains.p[i] = [X + .1 + TF.rand(-.1, .1), .95, Z + TF.rand(-.1, .1)]; grains.to[i] = [X + Math.cos(q) * r * .44, .05 + (1 - r) * .26, Z + Math.sin(q) * r * .4]; } const s = E.back(C((u - .5) / .5)) * ms; mound.scale = [s, s, s]; } });
    RK.sfx('pour', [X, 0, Z]); RK.sfx('sizzle', [X, 0, Z]); RK.squash(mound, .4); RK.steam([X, .2, Z], 5); TF.cam.shake(.18);
    k.G.bg((function* () { try { yield k.slide(bowl, [3.4, 1.4, 2.6], .4, { arc: .4 }); } finally { P.drop(bowl); } })());

    /* 2 — chop-chop: two triplets, left and right of the pile */
    const ats = [[X - .36, Z], [X + .36, Z]]; let hits = 0;
    const greens = RK.mk('greens');
    const c = yield RK.beat(k, { beats: [.55, .78, 1.01, 1.4, 1.63, 1.86], at: ats, r: .24, win: .125,
      onHit: (i, q) => { hits++; RK.jab(1); RK.sfx('chop', [ats[i % 2][0], 0, Z], { pitch: 1 + (i % 3) * .08 }); const sp = .5 + hits * .05, a0 = ats[i % 2][0]; grains.send(j => { const g = grains.to[j]; if (Math.abs(g[0] - a0) > .5) return null; const a = TF.rand(TAU), r = Math.sqrt(Math.random()) * sp; return [X + Math.cos(a) * r * 1.25, .045 + TF.rand(.03), Z + Math.sin(a) * r * .8]; }, .3); mound.scale = [ms * (1 + hits * .07), ms * Math.max(.2, 1 - hits * .15), ms * (1 + hits * .05)]; RK.fx('sparks', [a0, .06, Z], q === 'perfect' ? 7 : 3, '#ffe6a8'); if (i === 3) { greens.scale = .9; d.node.add(greens); RK.squash(greens, -.6); RK.crumbs([X, .3, Z], '#5cc044', 14); } },
      onMiss: i => { RK.sfx('clang', [X, 0, Z], { vol: .5 }); grains.send(j => j % 9 === i ? [X + TF.rand(-1.6, 1.6), .05, Z + TF.rand(-.5, .7)] : null, .8); } });
    if (c.ok) { k.land(c.q === 'perfect' ? 'Chop-Chop-Chop!' : 'Chop-Chop', 3 + 4 * c.score, { q: c.q }); } else { k.fail(TF.pick(['Lumpy! There is a boulder in there.', 'The rice chopped back.']), { pen: 3, at: [X, .3, Z] }); k.grade('good'); }

    /* 3 — shape it: grains rush after the spatula into a heart */
    const spots = Array.from({ length: n }, () => { const p = inHeart(); return [X + p[0] * HS, 0, Z + p[1] * HS * .98]; }), claimed = new Uint8Array(n), hush = RK.gate(.09);
    grains.send(() => { const a = TF.rand(TAU), r = .35 + .65 * Math.sqrt(Math.random()); return [X + Math.cos(a) * r * 1.1, .045, Z + Math.sin(a) * r * .72]; }, .06);
    mound.visible = false; greens.scale = [1.25, .6, 1.1];
    yield RK.settle(.06);
    const t = yield k.trace({ path: TF.shapes.heart(X, Z, HS), time: 4.2, color: TF.pal.trick, onInk: (x, z) => { for (let i = 0; i < n; i++) if (!claimed[i] && Math.hypot(spots[i][0] - x, spots[i][2] - z) < .27) { claimed[i] = 1; grains.to[i] = [spots[i][0], .06 + TF.rand(.07), spots[i][2]]; grains.hop[i] = .12; } if (hush()) { RK.sfx('scrape', [x, 0, z], { vol: .35 }); } } });
    const wob = (1 - t.score) * .3; grains.send(i => [spots[i][0] + TF.rand(-wob, wob), .09 + TF.rand(.1), spots[i][2] + TF.rand(-wob, wob)], .16);
    /* the solid heart rises out of the grains */
    const heart = RK.mk('heartrice', { fried: true }), hs = heartScale(heart), bent = t.ok ? 0 : .5; d.node.add(heart); d.food = heart; heart.rot[1] = (Math.random() < .5 ? -1 : 1) * wob * .6;
    RK.sfx(t.ok ? 'perfect' : 'miss', [X, 0, Z]); const gt = grains.to.map(q => q[1]);
    yield k.anim(.26, e => { heart.scale = [hs * e, hs * L(.1, 1 - bent * .4, e), hs * (e - bent * .25 * e)]; for (let i = 0; i < n; i++) grains.s[i] = 1 - e * .95; }, E.back); mound.remove(); greens.remove(); P.drop(grains.node); grains.free(); d.data.grains = null; heart.scale = [hs, hs * (1 - bent * .4), hs * (1 - bent * .25)];
    k.grade(t.q); if (t.ok) { k.land(t.q === 'perfect' ? 'Perfect Rice Heart' : 'Rice Heart', 14 * t.score, { q: t.q }); RK.fx('ring', [X, .15, Z], TF.pal.trick); } else { k.grade('over'); k.fail(TF.pick(['That is a potato. A lovely potato.', 'Is that... a kidney?']), { pen: 5, at: [X, .4, Z] }); }

    /* 4 — slip the spatula under */
    const s = yield k.press({ at: [X, .05, Z + .62], T: .62, win: .17, r: .24, onFly: u => { RK.guide(X, Z + .62 - C(u - .5) * .3); hand.tilt = .22 * C(u); } }); hand.tilt = 0;
    if (s.ok) { RK.sfx('scrape', [X, 0, Z]); RK.squash(heart, .25); RK.jab(.4); k.land('Under It Goes', 3, { q: s.q, quiet: true }); } else { RK.sfx('clang', [X, 0, Z]); RK.squash(heart, -.35); k.say('Stuck to the grill!', [X, .7, Z], 'bad'); k.grade('good'); }

    /* 5 — make it beat. push: another, faster set */
    d.data.alive = true; d.data.hs = hs; let v = 0; const names = ['Beating Heart', 'Racing Heart', 'Heart Attack Special'], pay = [9, 13, 18], pad = [X, Z + .2];
    for (let set = 0; set < 3; set++) {
      if (set) { const more = yield* RK.push(k, { text: 'Make it race?', more: 'Faster!', stop: 'Let it cook', pay: '+' + pay[set], risk: 'Heartbreak', at: [X, .7, Z] }); if (!more) break; }
      let ph = [0, 0]; const m = yield RK.tick(k.rhythm({ beats: lubdub(3 + (set > 1 ? 1 : 0), [.78, .62, .5][set]), at: pad, r: .74, win: [.11, .088, .066][set],
        onHit: (i, q) => { v = 1; RK.squash(heart, i % 2 ? .16 : .3, .3); RK.sfx(i % 2 ? 'drum' : 'taiko', [X, 0, Z], { vol: .9, pitch: i % 2 ? 1.25 : 1 }); RK.steam([X, .35, Z], 3); RK.fx('ring', [X, .2, Z], TF.pal.trick); RK.flash([X, 1, Z], [1, .25, .4], .8 + set * .4, 4); for (let j = 0; j < 3; j++) TF.puff({ pos: [X + TF.rand(-.3, .3), .35, Z + TF.rand(-.2, .2)], vel: [TF.rand(-.3, .3), TF.rand(.7, 1.3), 0], size: .05, size2: .11, life: .8, color: '#ff6f9d', shape: 8, add: true, glow: 1.6 }); if (i % 2) RK.react('all', 'love', .4 + set * .3); },
        onMiss: () => { RK.sfx('miss', [X, 0, Z], { vol: .5 }); heart.rot[2] = TF.rand(-.12, .12); } }), () => { v = Math.max(0, v - .033); heart.beat(v); heart.rot[2] *= .985; RK.guide(X + .74, Z + .46); hand.lift = v * .1; RK.heartGlow(X, Z, HS * (1.1 + v * .16), .45 + v * .55); });
      heart.beat(0); heart.rot[2] = 0; hand.lift = 0;
      if (m.hits >= m.n * .8) { k.land(names[set], pay[set] * (.6 + .4 * m.score), { q: m.q, big: .3 + set * .3 }); RK.react('all', 'love', .7 + set * .15); if (set === 2) { RK.fx('petals', [X, .6, Z], 16); RK.sfx('cheer'); } }
      else { yield* heartbreak(k, d, P, heart, hs); return 'bail'; }
    }
  }),
  /* give your heart to somebody */
  serve: RK.safe(function* (k, d, P) {
    yield* RK.scoop(k, d, .4); const rot = d.food.rot; let v = 0;
    const r = yield k.aim({ node: d.node, T: .6, H: 1.15, time: 2.8, targets: () => RK.plates().map((p, i) => ({ id: i, pos: p, r: .34 })), onFly: u => { d.node.rot = [0, u * TAU, 0]; d.food.beat(Math.abs(Math.sin(u * 9)) * .8); } });
    d.node.rot = [0, 0, 0]; const g = r.why === 'slow' ? TF.game.nextGuest() : r.id;
    if (r.why === 'slow') { yield* RK.deliver(k, d, g); return; }
    const p = TF.guests.plate(g); d.node.pos = [p[0], p[1] + .03, p[2]]; RK.squash(d.food, .4); RK.sfx('plate', p);
    if (r.ok) { k.plate({ guest: g, node: d.food }); k.land('With All My Heart', 6, { q: r.q }); RK.react(g, 'love', 1); RK.fx('petals', [p[0], 1, p[2]], 8); }
    else { RK.fx('splat', p, '#fff2d8'); k.plate({ guest: g, q: 'over', node: d.food }); k.fail('Gave a heart to somebody\'s lap.', { pen: 4, at: p }); RK.react(g, 'splat', .7); }
    yield k.wait(.3, u => { d.food.beat(Math.sin(u * 9) * .5); });
  })
});
/* the heart cracks in two, very dramatically */
function* heartbreak(k, d, P, heart, hs) {
  d.data.alive = false; RK.sfx('crack', [X, 0, Z]); TF.cam.shake(.5); const g = new Grains(150); P.add(g.node); heart.rot[2] = 0;
  g.send(() => [X, 0, Z]); for (let i = 0; i < g.n; i++) { const p = inHeart(); g.p[i] = [X + p[0] * HS, .16, Z + p[1] * HS]; const s = p[0] < 0 ? -1 : 1; g.to[i] = [X + p[0] * HS + s * .42 + TF.rand(-.08, .08), .05, Z + p[1] * HS + TF.rand(-.1, .1)]; g.rate[i] = TF.rand(2, 5); }
  k.fail(TF.pick(['Heartbreak! Somebody call its ex.', 'It is not you, rice. It is me.', 'Too fast. The heart wants what it wants.']), { at: [X, .4, Z], kind: 'heartbreak' }); RK.react('all', 'gasp', 1);
  let last = 0; yield k.wait(.95, u => { heart.scale = [hs * (1 - u * .4), hs * Math.max(.02, 1 - E.out(C(u * 2.2))), hs]; if (u > .42) heart.visible = false; g.step((u - last) * .95); last = u; }); P.drop(g.node); g.free();
}
})();

