/* TeppanYaki: Freestyle — the dessert finales: flambé sundaes, sky-high crêpe, toasted mochi tower.
   No cook stages: the whole act runs in prep, 14–18 s. The clock is the ice cream, melting on the model (d.data.melt 0..1).
   Mistakes never end the finale, they only cost quality: melted sundaes pay as Overdone. Uses TF.rk (64_r_rice.js). */
(() => {
'use strict';
const TF = window.TF, RK = TF.rk, C = TF.clamp, L = TF.lerp, E = TF.ease, TAU = TF.TAU, GEO = TF.geo, hand = TF.hand, G = TF.game, X = 0, Z = .3;
const { safe, sfx, fx, react, mk } = RK, steam = RK.steam;
const SCOOPS = ['vanilla', 'matcha', 'strawberry', 'yuzu', 'black', 'vanilla'];
/* start the ice cream clock. secs = time to soup at normal difficulty */
const meltStart = (d, secs, nodes) => { const S = G.S; if (S && !S.noClock && S.dur - S.t < 19) S.dur = S.t + 19;   /* the finale always gets its full time */
  d.data.melt = 0; d.data.meltT = secs * G.D().food; d.data.cold = nodes; };
const meltTick = (d, dt) => { const D = d.data; if (D.meltT === undefined) return; D.melt = Math.min(1, D.melt + dt / D.meltT); D.mg = (D.mg || 0) + dt; if (D.mg < .05) return; D.mg = 0; for (const n of D.cold) if (n.melt && !n.frozen) n.melt(D.melt); if (D.melt > .7 && Math.random() < .12) { const n = D.cold[Math.floor(Math.random() * D.cold.length)]; if (n && !n.frozen && n.parent) { const p = n.worldPos(); RK.crumbs([p[0], .1, p[2]], '#fff2d8', 1, .3); } } };
const meltQ = m => m < .62 ? 'perfect' : m < .88 ? 'good' : 'over';
/* grill-side thermometer for the melting: a ring that empties, shape and colour both change */
const meltRing = (d, x, z, r) => { const m = d.data.melt, q = meltQ(m); TF.marks.ring(x, z, r, { color: q === 'perfect' ? TF.pal.cook : q === 'good' ? TF.pal.late : TF.pal.burnt, arc: Math.max(.01, 1 - m), width: .04, dash: q === 'over' ? 6 : 0 }); };
/* sugar, cinnamon */
const dust = (p, n, w = .5, col = '#ffffff') => { if (TF.simming) return; for (let i = 0; i < n; i++) TF.puff({ pos: [p[0] + TF.rand(-w, w), p[1] + TF.rand(-.05, .05), p[2] + TF.rand(-w * .7, w * .7)], vel: [TF.rand(-.1, .1), TF.rand(-.5, -.1), TF.rand(-.1, .1)], size: .018, size2: .012, life: TF.rand(.7, 1.3), color: col, shape: 8, grav: .7, floor: .06, glow: 1.3 }); };

/* the big finish everybody gets: fire wall, fireworks, confetti, the room on its feet */
function* payoff(k, d, name, gain, q) {
  sfx('taiko'); sfx('gong'); hand.lift = 1.1; hand.tilt = -.7;
  const steps = [[.02, () => { fx('flameWave', [TF.fxd(-2.8), .05, -.2], [TF.fxd(2.8), .05, -.2]); sfx('whoosh'); }], [.16, () => { fx('confetti', [TF.fxd(-2.6), .5, .4], 46); fx('confetti', [TF.fxd(2.6), .5, .4], 46); sfx('pop'); k.land(name, gain, { q, big: 1 }); react('all', 'cheer', 1); }], [.32, () => { fx('firework', [-1.5, 2.3, -1.9]); sfx('fire'); }], [.5, () => { fx('firework', [1.5, 2.5, -1.9]); react('all', 'clap', 1); sfx('cheer'); }], [.7, () => { fx('firework', [0, 2.8, -2.1]); fx('confetti', [0, 1.6, -.6], 60); fx('petals', [0, 2.4, -.5], 24); sfx('taiko'); }]];
  let i = 0; TF.cam.shot({ eye: [0, 2.7, 5.1], at: [0, .9, -1.6], fov: 50 }, 1.35, .35); if (TF.chef.pose) TF.chef.pose('victory', 1.6);
  yield k.wait(1.35, (u, dt) => { const t = u; while (i < steps.length && t >= steps[i][0]) steps[i++][1](); hand.twirl = E.out(u) * TAU * 3; for (const s of [-1, 1]) if (Math.random() < .1) fx('sparks', [s * 2.9, .1, .3], 4, '#ffd070'); }); hand.twirl = hand.lift = hand.tilt = 0;
}

/* ================= FLAMBÉ SUNDAES ================= */
TF.routine({
  id: 'flambe', name: 'Flambé Sundaes', jp: 'フランベ', course: 'dessert', blurb: 'Slice, pour, ignite, and slide the sundaes before they melt.', cook: [], ringR: .6, tick: meltTick,
  prep: safe(function* (k, d, P) {
    const Z = .02;   /* fruit further back, sundaes in front */
    d.node.pos = [X, 0, Z]; const ng = Math.min(6, TF.guests.count()), sund = [], left = new Set(Array.from({ length: ng }, (_, i) => i));
    /* sundaes line up in front of the chef: they start melting right now */
    for (let i = 0; i < ng; i++) { const s = P.add(mk('sundae', { flavor: SCOOPS[i] }), [(i - (ng - 1) / 2) * Math.min(.86, 4.4 / ng), 0, 1.16]); s.walk(q => { q.reflect = false; }); s.homeX = s.pos[0]; sund.push(s); } meltStart(d, 15.5, sund);
    const ban = P.add(mk('banana', { peeled: true })), bs = 1.5 / Math.max(.4, ban.r * 2); ban.scale = bs; const pine = P.add(mk('pineapple', { n: 1 })); pine.scale = 1.35;
    yield k.wait(.5, u => { sund.forEach((s, i) => { const e = E.back(C(u * 1.8 - i * .14)); s.pos = [s.homeX, (1 - e) * .5, 1.16 + (1 - e) * 1.2]; }); const e = E.in(u); ban.pos = [X, 1.8 * (1 - e), Z + .05]; ban.rot = [0, (1 - e) * 5, 0]; pine.pos = [X - .1, 2.3 * (1 - e), Z - .34]; pine.rot = [(1 - e) * 5, 0, 0]; }); sfx('drum'); sfx('sizzle', [X, 0, Z]); RK.squash(ban, .4); RK.squash(pine, .4); react('all', 'wow', .5);
    /* fast strokes across the banana, then two through the pineapple */
    const nb = 6, sl = mk('bananaslices', { n: nb }), bits = sl.pieces; d.node.add(sl); bits.forEach(b => { b.visible = false; b.scale = 1.5; });
    const xs = bits.map((_, i) => X - .56 + i * 1.12 / (nb - 1)), strokes = xs.map((x, i) => i % 2 ? [[x, Z + .38], [x, Z - .28]] : [[x, Z - .28], [x, Z + .38]]);
    const s = yield RK.tick(k.slice({ time: 3.6, tol: .26, strokes, onCut: i => { const b = bits[i]; if (b) { b.visible = true; b.pos = [xs[i] - X, 0, .05]; RK.squash(b, -.4); } sfx('chop', [xs[i], 0, Z], { pitch: 1 + i * .07 }); sfx('slice', [xs[i], 0, Z]); RK.crumbs([xs[i], .12, Z], '#ffe48a', 7, 1.5); RK.jab(.3); const l = 1 - (i + 1) / nb; ban.scl = [bs * Math.max(.02, l), bs, bs]; ban.pos[0] = X + .62 * (1 - l); if (l <= 0) ban.visible = false; } }), () => sund.forEach(q => meltRing(d, q.pos[0], q.pos[2], .25)));
    P.drop(ban); if (s.ok) k.land(s.q === 'perfect' ? 'Fruit Frenzy' : 'Fruit Slice', 3 + 6 * s.score, { q: s.q }); else { k.grade('good'); k.fail('Whole banana. Rustic!', { pen: 3, at: [X, .3, Z] }); }
    const p0 = bits.map(b => b.visible ? b.pos.slice() : [0, .5, 0]); bits.forEach(b => { b.visible = true; }); P.give(pine, d.node, [-.1, 0, -.34]);
    yield k.wait(.22, u => { bits.forEach((b, i) => { const a = i / nb * TAU, e = E.out(u); b.pos = [L(p0[i][0], Math.cos(a) * .5, e), Math.sin(u * Math.PI) * .3, L(p0[i][2], Math.sin(a) * .36, e)]; }); pine.pos = [L(-.1, 0, u), Math.sin(u * Math.PI) * .4, L(-.34, 0, u)]; });
    /* pour the yuzu syrup: hold to pour, let go in the zone and it lights */
    const bot = P.add(mk('sauce'), [X + .9, 1.15, Z]), pg = RK.gate(.04); yield RK.settle(.02);
    const h = yield RK.tick(k.hold({ at: [X, .05, Z], r: .62, speed: .85, zone: [.62, .82], limit: 3.2, onCharge: v => { bot.pos = [X + .5 + Math.cos(v * 9) * .18, .95, Z + Math.sin(v * 9) * .18]; bot.rot = [0, 0, 2.2]; hand.lift = .5; if (pg()) { TF.puff({ pos: [bot.pos[0] - .22, .72, bot.pos[2]], vel: [TF.rand(-.4, 0), -.6, TF.rand(-.15, .15)], size: .035, life: .4, color: '#ffb82e', shape: 5, grav: 8, floor: .02, glow: 1.4 }); sfx('pour', [X, 0, Z], { vol: .3, pitch: 1 + v * .5 }); } } }), () => sund.forEach(q => meltRing(d, q.pos[0], q.pos[2], .25))); hand.lift = 0; P.drop(bot);
    sfx('volcano', [X, 0, Z]); sfx('fire', [X, 0, Z]);
    const boom = !h.ok && (h.why === 'over' || h.why === 'late');
    if (h.ok || boom) { fx('fire', [X, .05, Z], { power: boom ? 3.6 : 2.6, dur: .9 }); fx('ember', [X, .5, Z], 24); RK.flash([X, 2, Z - .4], [1, .5, .15], 5, 8); }
    if (h.ok) { k.land(h.q === 'perfect' ? 'Grand Flambé' : 'Flambé', 15, { q: h.q, big: .75 }); react('all', 'wow', 1); }
    else if (boom) { k.grade('good'); react('all', 'scorch', .7); k.fail(TF.pick(['Slightly more flambé than planned.', 'The ceiling is also flambéed.']), { pen: 4, at: [X, .8, Z], kind: 'scorch' }); d.data.melt = Math.min(1, d.data.melt + .06); }
    else { k.grade('good'); fx('fire', [X, .05, Z], { power: .6, dur: .3 }); k.fail('A birthday candle\'s worth of fire.', { pen: 3, at: [X, .5, Z] }); }
    yield k.wait(.38, u => { bits.forEach((b, i) => { b.pos[1] = Math.sin(C(u * 1.4 - i * .06) * Math.PI) * .5; b.rot[0] = u * TAU; }); sl.cook(u * .95, u * .95, d); pine.cook(u * .95, u * .95, d); }); bits.forEach(b => { b.rot[0] = 0; b.pos[1] = 0; });
    /* push: a second bottle, and this one burns blue */
    if (h.ok && d.data.melt < .45 && (yield* RK.push(k, { text: 'The blue bottle?', more: 'Light it!', stop: 'Serve now', pay: '+20', risk: 'Eyebrows and melting time', time: 1.8, at: [X, .9, Z] }))) {
      yield RK.settle(.02); const g = RK.gate(.05); const b = yield RK.tick(k.hold({ at: [X, .05, Z], r: .62, speed: .8, zone: [.74, .87], limit: 3.2, onCharge: v => { hand.lift = v * .6; if (g()) { fx('fire', [X + TF.rand(-.4, .4), .05, Z + TF.rand(-.2, .2)], { power: .3 + v * .8, dur: .35, color: '#4a9cff' }); } RK.flash([X, 1.8, Z - .3], [.15, .45, 1], v * 4, 7); } }), () => sund.forEach(q => meltRing(d, q.pos[0], q.pos[2], .25))); hand.lift = 0; sfx('volcano', [X, 0, Z]);
      if (b.ok) { fx('fire', [X, .05, Z], { power: 3.4, dur: 1, color: '#4a9cff' }); RK.flash([X, 2, Z - .4], [.2, .5, 1], 6, 8); fx('flameWave', [-1.6, .05, Z - .3], [1.6, .05, Z - .3]); k.land('Blue Dragon Flambé', 20, { q: b.q, big: .9 }); react('all', 'cheer', 1); yield k.wait(.3, u => { bits.forEach((s, i) => { s.pos[1] = Math.sin(C(u * 1.4 - i * .06) * Math.PI) * .7; }); }); bits.forEach(s => { s.pos[1] = 0; }); }
      else { const over = b.why === 'over' || b.why === 'late'; if (over) { fx('fire', [X, .05, Z + .5], { power: 2.6, dur: .6 }); fx('smoke', [X, .8, Z + 1], 10); react('all', 'scorch', .9); } d.data.melt = Math.min(1, d.data.melt + .1); k.grade('good'); k.fail(over ? 'Eyebrows: medium rare.' : 'Out of blue. Just a sad puff.', { pen: 5, at: [X, .8, Z], kind: 'scorch' }); } }
    /* slide a sundae to each guest: point at one, press. any order. a flaming slice hops on as it goes */
    let best = 0, spilt = 0; for (let i = 0; i < ng; i++) { const n = sund[i], b = bits[i % bits.length]; if (b && b.parent) { const w = TF.toWorld(b); P.add(w); const a = w.pos.slice(); k.G.bg((function* () { try { yield k.wait(.26, u => { w.pos = TF.arc(a, [n.pos[0], n.pos[1] + n.h * .75, n.pos[2]], .6, u); }); sfx('pop', n.pos); } finally { P.drop(w); } })()); }
      const from = n.pos.slice(); const v = k.aim({ T: .42, time: 2.4, from, targets: () => [...left].map(g => ({ id: g, pos: TF.guests.plate(g), r: .4 })), onFly: () => { } }); let whee = false;
      const r = yield RK.tick(v, (t, q) => { for (let j = i; j < ng; j++) meltRing(d, sund[j].pos[0], sund[j].pos[2], .25); if (!q.fl) { n.pos[1] = Math.abs(Math.sin(t * 7)) * .05; return; } if (!whee) { whee = true; RK.jab(.8); sfx('whoosh', from, { pitch: 1.2 + i * .06 }); } const u = C(q.fl.t / q.T), to = q.fl.to; n.pos = [L(from[0], to[0], E.out(u)), .02 + (u > .85 ? .05 : 0), L(from[2], to[2], E.out(u))]; n.rot = [0, u * TAU * 1.5, Math.sin(u * 20) * .06 * (1 - u)]; if (Math.random() < .3) steam([n.pos[0], .04, n.pos[2]], 1); });
      let g = r.id, q = meltQ(d.data.melt); if (r.why === 'slow') { g = [...left][0]; const to = TF.guests.plate(g); yield k.slide(n, to, .3); }
      const p = TF.guests.plate(g); left.delete(g); if (!left.size && i < ng - 1) i = ng; n.frozen = true; n.rot = [0, 0, 0];
      if (r.why === 'wide') { q = 'over'; spilt++; fx('splat', r.pos, '#fff2d8'); sfx('splat', r.pos); react(g, 'splat', 1); k.fail(TF.pick(['Sundae on the lap. Refreshing!', 'That one is wearing it.']), { pen: 3, at: p }); }
      else { n.pos = [p[0], p[1] + .02, p[2]]; RK.squash(n, .4); sfx('plate', p, { pitch: 1 + i * .08 }); fx('ring', [p[0], .12, p[2]], TF.pal.gold); if (q === 'perfect') best++; k.land('Sundae Slide', 2.4, { q: r.q, quiet: true, big: .1 }); if (q === 'over') react(g, 'laugh', .6); else react(g, 'love', .8); }
      P.forget(n); k.plate({ guest: g, q, share: .5, node: n }); if (i % 2) fx('fire', [p[0], .2, p[2] + .3], { power: .3, dur: .25 }); }
    k.grade(best >= ng - 1 ? 'perfect' : spilt > 1 ? 'over' : 'good');
    yield* payoff(k, d, best >= ng - 1 ? 'Grand Finale, Ice Cold' : 'Grand Finale', best >= ng - 1 ? 24 : 18, best >= ng - 1 ? 'perfect' : 'good');
  })
});

/* ================= SKY-HIGH CRÊPE ================= */
TF.routine({
  id: 'crepe', name: 'Sky-High Crêpe', jp: 'クレープ', course: 'dessert', blurb: 'Swirl it thin, flip it to the rafters, fold, and snow sugar.', cook: [], ringR: .7, tick: meltTick,
  prep: safe(function* (k, d, P) {
    d.node.pos = [X, 0, Z]; const ng = Math.min(6, TF.guests.count()), f = d.food = mk('crepe'), R = .86, full = R / f.r; f.scale = [.05, .3, .05]; d.node.add(f); const brown = v => { d.done[0] = d.done[1] = v; f.cook(v, v, d); }; brown(.27);   /* the game calls cook(d.done) every step */
    const ice = P.add(mk('icecream', { flavor: 'vanilla' }), [1.9, 0, 1.0]); meltStart(d, 16.5, [ice]); const ring = () => meltRing(d, 1.9, 1.0, .32);
    const jug = P.add(mk('bowl', { glaze: '#e8e2d6' }), [2.4, 1.6, 1.2]);
    /* ladle the batter */
    yield k.wait(.6, u => { const a = E.out(C(u * 2)); jug.pos = [L(2.4, X + .32, a), L(1.6, .8, a), L(1.2, Z, a)]; jug.rot = [0, 0, E.back(C(u * 2 - .5)) * 1.9]; if (u > .45) { if (!TF.simming) TF.puff({ pos: [X + .06, .7, Z], vel: [0, -1.2, 0], size: .06, life: .35, color: '#f3dca6', shape: 5, grav: 8, floor: .02 }); const s = full * .24 * E.out(C((u - .45) * 1.8)); f.scale = [s, 1, s]; } }); sfx('pour', [X, 0, Z]); sfx('sizzle', [X, 0, Z]); k.G.bg((function* () { try { yield k.slide(jug, [3.4, 1.3, 2.6], .35, { arc: .4 }); } finally { P.drop(jug); } })());
    /* swirl it out: the disc grows with the spiral */
    let cov = 0; const sg = RK.gate(.1); yield RK.settle(.04);
    const v = k.trace({ path: TF.shapes.spiral(X, Z, R * .84), time: 4, near: .12, far: .26, color: TF.pal.gold, onInk: x => { if (sg()) sfx('scrape', [x, 0, Z], { vol: .3, pitch: 1.3 }); } });
    const t = yield RK.tick(v, (tt, q) => { const c = q.n / q.pts.length; cov = TF.damp(cov, c, 10, 1 / 120); const s = full * (.24 + .76 * cov), w = Math.sin(tt * 14) * .025 * (1 - cov); f.scale = [s * (1 + w), 1, s * (1 - w)]; f.rot[1] += .004; ring(); });
    const lop = (1 - t.score) * .3, sx = full * (1 - lop), sz = full * (1 + lop * .5); yield k.anim(.2, e => { f.scale = [L(f.scl[0], sx, e), 1, L(f.scl[2], sz, e)]; brown(.27 + e * .1); });
    if (t.ok) { k.grade(t.q); k.land(t.q === 'perfect' ? 'Paper Thin' : 'Batter Swirl', 11 * t.score, { q: t.q }); fx('ring', [X, .08, Z], '#ffe9b0'); } else { k.grade('good'); k.fail(TF.pick(['That is a map of Italy.', 'Abstract crêpe. Very modern.']), { pen: 3, at: [X, .3, Z] }); }
    yield RK.tick(k.wait(.45, u => { brown(.37 + u * .5); if (Math.random() < .12) steam([X + TF.rand(-.6, .6), .05, Z + TF.rand(-.4, .4)], 1); f.scl[1] = 1 + Math.sin(u * 40) * .4 * u; }), ring); f.scl[1] = 1;
    /* flip it out of sight. push: a second one, higher */
    for (let n = 0; n < 2; n++) {
      if (n && !(d.data.melt < .5 && (yield* RK.push(k, { text: 'Again, higher?', more: 'To the rafters!', stop: 'Fold it', pay: '+18', risk: 'Crêpe hat', time: 1.8, at: [X, .8, Z] })))) break;
      const base = f.scl.slice(), r0 = f.rot[0], p = d.node.pos.slice(); yield k.anim(.18, e => { hand.tilt = .5 * e; d.node.pos[1] = .06 * e; f.scl = [base[0] * (1 + e * .05), 1, base[2] * (1 - e * .12)]; }); hand.tilt = 0; RK.jab(1.4); sfx('whoosh', p); sfx('whistle', p, { pitch: 1.4 }); react('all', 'gasp', .7);
      const r = yield RK.tick(k.toss({ node: d.node, from: [p[0], .1, p[2]], to: [n ? -.35 : .4, .45], T: n ? 1.75 : 1.45, H: n ? 3.6 : 2.7, r: n ? .4 : .5, win: n ? .15 : .2, press: true, spins: [0, 0, 0], onFly: u => { const e = C(u); f.rot[0] = r0 + Math.PI * (n ? 5 : 3) * e; const w = Math.sin(u * 26) * .14 * Math.sin(e * Math.PI); f.scl = [base[0] * (1 - .2 * Math.sin(e * Math.PI) + w), 1 + Math.abs(w) * 8, base[2] * (1 - w)]; } }), ring); f.scl = base; f.rot[0] = r0 + Math.PI; d.node.pos[1] = 0;
      if (r.ok) { sfx('catch', r.pos); sfx('sear', r.pos); RK.squash(f, .5); steam([r.pos[0], .1, r.pos[2]], 6); k.land(n ? 'To The Rafters' : 'Sky-High Crêpe', n ? 18 : 13, { q: r.q, big: n ? .8 : .55 }); react('all', n ? 'cheer' : 'wow', .9); }
      else { sfx('splat', r.pos); react('all', 'laugh', 1); k.grade('good'); k.fail(TF.pick(['Très chic: a crêpe hat.', 'The lamp is wearing dessert.']), { pen: 5, at: r.pos, kind: 'hat' }); yield k.anim(.35, e => { d.node.pos = [L(r.pos[0], X, e), .9 * Math.sin(e * Math.PI), L(r.pos[2], Z, e)]; f.rot[2] = Math.sin(e * 12) * .5 * (1 - e); }); break; } }
    brown(1); if (Math.hypot(d.node.pos[0] - X, d.node.pos[2] - Z) > .05) yield k.slide(d.node, [X, 0, Z], .18);
    /* two swipes: half, then quarter */
    let fold = 0, goal = 0; yield RK.settle(.03); const s = yield RK.tick(k.slice({ time: 2.6, tol: .3, strokes: [[[X + .7, Z], [X - .55, Z]], [[X - .3, Z + .5], [X - .3, Z - .45]]], onCut: i => { goal = (i + 1) / 2; sfx('whoosh', [X, 0, Z], { pitch: 1.3 }); RK.squash(f, .25); } }), () => { if (fold < goal) { fold = Math.min(goal, fold + 1 / 120 * 2.4); f.fold(fold); } ring(); }); yield k.wait(.22, () => { fold = Math.min(1, fold + .03); f.fold(fold); }); f.fold(1); if (s.n === 2) k.land('Double Fold', 6, { q: s.q }); else { k.grade('good'); k.say('Creative folding.', [X, .6, Z], 'bad'); }
    /* the scoop hops on, then a rhythm of sugar snow */
    const ip = ice.pos.slice(), top = f.h * 2 + .06; k.G.bg((function* () { yield k.wait(.34, u => { ice.pos = TF.arc(ip, [X, top, Z], 1, E.inOut(u)); }); sfx('pop', [X, 0, Z]); RK.squash(ice, .45); fx('ring', [X, .3, Z], '#fff2d8'); })());
    const sg2 = yield RK.beat(k, { beats: [.55, .8, 1.05, 1.3], at: [[X - .55, Z + .5], [X + .55, Z + .5]], r: .24, win: .14, onHit: (i, q) => { RK.jab(.5); sfx('shaker', [X, 0, Z], { pitch: 1 + i * .06 }); dust([X, 1.0, Z], 34); TF.puff({ pos: [X, .8, Z], size: .2, size2: .9, life: .6, color: '#ffffff', alpha: .22, shape: 0 }); if (q === 'perfect') fx('sparks', [X, .7, Z], 5, '#ffffff'); }, onMiss: () => { TF.puff({ pos: [X + .5, .7, Z + .6], size: .3, size2: 1, life: .8, color: '#ffffff', alpha: .5, shape: 0 }); sfx('miss'); } }, ring, .1); if (sg2.ok) k.land('Sugar Snow', 7 * sg2.score, { q: sg2.q }); else k.say('Mostly on the chef.', [X, .8, Z], 'bad');
    /* a burst of flame, and every guest gets a little folded crêpe */
    const q = meltQ(d.data.melt); k.grade(q); ice.frozen = true; fx('fire', [X, .1, Z], { power: 2, dur: .6 }); sfx('fire', [X, 0, Z]); const l = Array.from({ length: ng }, (_, i) => { const c = mk('crepe'); c.scale = .62; c.fold(1); c.cook(1, 1, d); const w = TF.node({ kids: [c] }); P.add(w, [X + (i - (ng - 1) / 2) * .05, .05 + i * .03, Z]); return { node: w, g: i, share: .5, q }; });
    f.visible = false; P.drop(ice); yield* RK.deal(k, P, l, { gap: .1, T: .5, arc: 1.5, spin: 2, onLand: (o, i) => { const p = TF.guests.plate(o.g); fx('ring', [p[0], .12, p[2]], TF.pal.gold); dust([p[0], .7, p[2]], 6, .25); react(o.g, 'love', .8); } });
    yield* payoff(k, d, q === 'over' ? 'Crêpe Finale' : 'Crêpe Suzerain', q === 'perfect' ? 24 : 18, q === 'perfect' ? 'perfect' : 'good');
  })
});

/* ================= TOASTED MOCHI TOWER ================= */
const MX = [-1.05, -.35, .35, 1.05];
TF.routine({
  id: 'mochi', name: 'Mochi Tower', jp: '焼き餅', course: 'dessert', blurb: 'Puff each one, let go before it bursts, stack them and torch.', cook: [], ringR: .6, tick: meltTick,
  prep: safe(function* (k, d, P) {
    d.node.pos = [X, 0, Z]; const ng = Math.min(6, TF.guests.count()), ms = MX.map((x, i) => { const n = mk('mochi'); n.pos = [x, 0, 0]; n.cook(0, 0, d); d.node.add(n); return { n, i, x, ok: false }; }); const S = 1.25; ms.forEach(m => { m.n.scale = S; });
    const ice = P.add(mk('icecream', { flavor: 'matcha' }), [TF.fxd(2.35), 0, .95]); meltStart(d, 16, [ice]); const ring = () => meltRing(d, TF.fxd(2.35), .95, .32);
    yield k.wait(.45, u => ms.forEach((m, i) => { const e = E.bounce(C(u * 1.6 - i * .18)); m.n.pos[1] = 1.5 * (1 - e); })); ms.forEach(m => { m.n.pos[1] = 0; RK.squash(m.n, .5); }); sfx('drum', [X, 0, Z]); react('all', 'gasp', .4);
    /* hold to toast: it swells and trembles. let go at the perfect puff */
    let good = 0; for (const m of ms) { const i = m.i, x = X + m.x, lo = [.6, .66, .58, .72][i]; yield RK.settle(.02); RK.rest(m.n); const g = RK.gate(.12);
      const h = yield RK.tick(k.hold({ at: [x, .05, Z], r: .42, speed: [.9, 1, 1.1, 1.05][i], zone: [lo, lo + .2], limit: 2.6, onCharge: v => { const j = Math.max(0, v - .45) * .1; m.n.puff(v); m.n.cook(v * .9, v * .75, d); m.n.scl = [S * (1 + v * .28 + Math.sin(v * 170) * j), S * (1 + v * .42 - Math.sin(v * 170) * j), S * (1 + v * .28 + Math.cos(v * 150) * j)]; if (g()) { steam([x, .2, Z], 1); sfx('draw', [x, 0, Z], { vol: .3, pitch: .8 + v }); } } }), ring);
      if (h.ok) { good++; m.ok = true; sfx('pop', [x, 0, Z], { pitch: 1 + i * .12 }); sfx(h.q === 'perfect' ? 'perfect' : 'good'); fx('ring', [x, .2, Z], TF.pal.perfect); steam([x, .25, Z], 5); m.n.scale = [S * 1.22, S * 1.3, S * 1.22]; RK.squash(m.n, -.3); k.land(h.q === 'perfect' ? 'Perfect Puff' : 'Puff', 4 + i, { q: h.q, quiet: i < 3, big: .15 + i * .07 }); react(Math.min(ng - 1, i + 1), 'wow', .6); }
      else if (h.why === 'over' || h.why === 'late') { sfx('splat', [x, 0, Z]); sfx('pop', [x, 0, Z], { pitch: .6 }); fx('splat', [x, .2, Z], '#fbf3e4'); RK.crumbs([x, .2, Z], '#fbf3e4', 16, 2.6); react('all', 'laugh', .7); m.n.puff(.1); m.n.scale = [S * 1.45, S * .35, S * 1.3]; k.fail(TF.pick(['POP! Sticky chef.', 'It went everywhere. Everywhere.']), { pen: 3, at: [x, .4, Z], kind: 'splat' }); }
      else { m.n.scale = S; k.say('A sleepy little one.', [x, .6, Z], 'bad'); } }
    /* push: one more, and it is going to be enormous */
    let giant = 0; if (good >= 2 && d.data.melt < .55 && (yield* RK.push(k, { text: 'One giant one?', more: 'GO BIG!', stop: 'Stack them', pay: '+16', risk: 'It bursts on everyone', time: 1.8, at: [X, 1, Z] }))) {
      yield RK.settle(.02); const n = P.add(mk('mochi'), [X, 0, Z + .42]), g = RK.gate(.1); n.scale = .9; const h = yield RK.tick(k.hold({ at: [X, .05, Z + .42], r: .75, speed: .62, zone: [.78, .9], limit: 3.4, onCharge: v => { const j = Math.max(0, v - .4) * .09, s = .9 + v * v * 2; n.puff(v); n.cook(v * .9, v * .8, d); n.scl = [s * (1 + Math.sin(v * 210) * j), s * (.9 - Math.sin(v * 210) * j), s * (1 + Math.cos(v * 190) * j)]; if (v > .5) TF.cam.shake(.08 + j); if (g()) { steam([X + TF.rand(-.4, .4), .3, Z + .4], 1); sfx('draw', [X, 0, Z], { vol: .4, pitch: .5 + v }); } } }), ring);
      if (h.ok) { giant = 1; sfx('pop', [X, 0, Z], { pitch: .5 }); sfx('gong'); fx('ring', [X, .4, Z + .4], TF.pal.perfect); fx('sparks', [X, .7, Z + .4], 26, '#ffe9b0'); k.land('Mochi Moon', 16, { q: h.q, big: .8 }); react('all', 'cheer', 1); RK.squash(n, -.3); yield k.slide(n, [X + .1, .02, Z - .62], .4, { arc: 1.1 }); }
      else { const pop = h.why === 'over' || h.why === 'late'; sfx('splat', [X, 0, Z]); if (pop) { sfx('pop', [X, 0, Z], { pitch: .4 }); for (let i = 0; i < ng; i++) if (i % 2) react(i, 'splat', 1); fx('splat', [X, .5, Z + .4], '#fbf3e4'); RK.crumbs([X, .5, Z + .4], '#fbf3e4', 40, 4); TF.cam.shake(.6); k.grade('good'); k.fail(TF.pick(['KABOOM. Everyone is wearing mochi.', 'We will find mochi here for years.']), { pen: 6, at: [X, .7, Z + .4], kind: 'splat' }); } else k.say('Just a normal mochi, then.', [X, .8, Z], 'bad'); yield k.anim(.25, e => { n.scl = [n.scl[0] * (1 + e * .05), Math.max(.02, n.scl[1] * (1 - e * .2)), n.scl[2] * (1 + e * .05)]; }); P.drop(n); } }
    k.grade(good === 4 ? 'perfect' : good >= 2 ? 'good' : 'over');
    /* stack them on the beat: each hit sends one hopping onto the tower */
    const h0 = ms[0].n.h * S, H = i => { let y = 0; for (let j = 0; j < i; j++) y += h0 * (ms[j].n.scl[1] / S) * .82; return y; }; const hops = ms.map(() => null); let lean = 0; ms.forEach(m => RK.rest(m.n)); const ys = ms.map((_, i) => H(i)); yield RK.settle(.03);
    const st = yield RK.beat(k, { beats: [.55, .9, 1.25, 1.6], at: [X, Z], r: .34, win: .13, onHit: (i, q) => { hops[i] = { t: 0, dx: q === 'perfect' ? 0 : TF.rand(-.05, .05) }; RK.jab(.8); sfx('drum', [X, 0, Z], { pitch: 1 + i * .15 }); }, onMiss: i => { hops[i] = { t: 0, dx: (i % 2 ? 1 : -1) * .13 }; lean += .04; sfx('miss'); } }, (t, v) => { ring(); hopStep(); }, .55);
    function hopStep() { ms.forEach((m, i) => { const o = hops[i]; if (!o || o.t >= 1) return; o.t = Math.min(1, o.t + 1 / 120 / .3); m.n.pos = TF.arc([m.x, 0, 0], [o.dx, ys[i], 0], .8, o.t); m.n.rot[0] = o.t * TAU; if (o.t >= 1) { m.n.rot[0] = 0; RK.squash(m.n, .45, .35); for (let j = 0; j < i; j++) RK.squash(ms[j].n, .2, .35); sfx('plate', [X, ys[i], Z], { pitch: 1 + i * .12 }); fx('ring', [X, ys[i] + .1, Z], '#fff2d8'); } }); }
    yield k.wait(.32, u => { hopStep(); }); if (st.ok) k.land(st.hits === 4 ? 'Mochi Tower' : 'Leaning Tower', 4 + 6 * st.score, { q: st.q, big: .35 }); else { k.fail('More of a pile, really.', { pen: 3, at: [X, .5, Z] }); k.grade('good'); }
    /* torch it */
    const T = P.add(mk('torch'), [X + 2, 1.2, Z + .5]), top = ys[3] + h0; const pr = yield RK.tick(k.press({ at: [X, .05, Z], T: .7, win: .17, r: .5, onFly: u => { T.pos = [X + L(2, .8, E.out(C(u))), L(1.2, top * .6, C(u)), Z + .35]; T.rot = [0, 0, 1.2 * C(u)]; d.node.rot[2] = Math.sin(u * 8) * lean; } }), ring); d.node.rot[2] = 0;
    if (pr.ok) { sfx('fire', [X, 0, Z]); sfx('volcano', [X, 0, Z]); react('all', 'wow', 1); k.land('Torch It', 13, { q: pr.q, big: .7 }); } else { sfx('fire', [X, 0, Z], { vol: .4 }); k.say('Click... click... there it goes.', [X, 1.2, Z], 'bad'); }
    const fg = RK.gate(.06); yield k.wait(pr.ok ? .5 : .6, u => { if (fg()) fx('fire', [X + TF.rand(-.15, .15), .1 + u * top, Z], { power: pr.ok ? 1.5 : .5, dur: .35 }); RK.flash([X, 1.9, Z - .3], [1, .5, .15], pr.ok ? 4 : 1.5, 7); ms.forEach((m, i) => { if (m.ok || u > .5) m.n.cook(.9 + u * .15, .8 + u * .2, d); }); T.pos[1] = L(top * .2, top, u); }); P.drop(T);
    /* the scoop crowns the tower, the tower bows, everyone gets one */
    const ip = ice.pos.slice(); yield k.wait(.34, u => { ice.pos = TF.arc(ip, [X, top, Z], .8, E.inOut(u)); }); RK.squash(ice, .5); sfx('pop', [X, top, Z]); fx('burst', [X, top + .2, Z], '#ffe9b0', 24); ice.frozen = true; const q0 = meltQ(d.data.melt), q = q0 === 'over' || good < 2 ? 'over' : q0 === 'perfect' && good === 4 ? 'perfect' : 'good'; k.grade(q);
    const l = Array.from({ length: ng }, (_, i) => { const src = ms[Math.min(3, i)], n = mk('mochi'); n.cook(1, .95, d); n.puff(.8); n.scale = [S * 1.1, S * 1.15, S * 1.1]; P.add(n, [X, ys[src.i], Z]); return { node: n, g: i, share: .5, q }; }); ms.forEach(m => { m.n.visible = false; }); P.drop(ice);
    yield* RK.deal(k, P, l, { gap: .1, T: .5, arc: 1.1, spin: 1, onLand: o => { const p = TF.guests.plate(o.g); fx('ring', [p[0], .12, p[2]], TF.pal.gold); react(o.g, 'love', .8); } });
    yield* payoff(k, d, good === 4 ? 'Perfect Tower Finale' : 'Mochi Finale', good === 4 ? 24 : 18 + giant * 3, good === 4 ? 'perfect' : 'good');
  })
});
})();

