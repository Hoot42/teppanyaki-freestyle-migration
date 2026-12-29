/* TeppanYaki: Freestyle — the quick griddle foods: noodles, gyoza, scallop, zucchini, lobster. Each one is its own little act.
   Uses TF.rk (64_r_rice.js) for props, squash springs and dealing plates. */
(() => {
'use strict';
const TF = window.TF, RK = TF.rk, C = TF.clamp, L = TF.lerp, E = TF.ease, TAU = TF.TAU, GEO = TF.geo, hand = TF.hand, G = TF.game, X = 0, Z = .42;
const { safe, sfx, fx, react, mk } = RK, steam = RK.steam;
const enter = (d, x = X, z = Z) => { d.node.pos = [x, 0, z]; };

/* ================= NOODLES — the wok toss and the impossibly long pull ================= */
/* noodle strands that hang from the lifted nest down to the grill while it is pulled */
const strandGeo = (() => { const l = []; for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, r = .1 + .09 * (i % 3), p = []; for (let j = 0; j <= 10; j++) { const u = j / 10, s = r * (1 + (1 - u) * (1 - u) * 1.3); p.push([Math.cos(a + u * 1.6) * s, u, Math.sin(a + u * 1.6) * s]); } l.push(GEO.tube(p, .021, 5, { caps: false })); } return GEO.merge(l); })();
const strandMat = TF.mat({ color: '#c98a35', rough: .32, sss: .35, coat: .5 });
/* swing the nest round with the pointer, then launch it off the rim. returns the toss result */
function* wokToss(k, d, o) {
  const f = d.food, cx = d.node.pos[0], cz = d.node.pos[2], R = o.R || .5, puff = RK.gate(.08); let ang = 0, sp = 0;
  yield RK.settle(.05);
  const c = yield k.trace({ path: TF.shapes.circle(cx, cz, R), time: o.time || 2.4, near: .16, far: .4, color: TF.pal.trick, onInk: (x, z) => { const a = Math.atan2(x - cx, z - cz); let q = a - ang; q = Math.atan2(Math.sin(q), Math.cos(q)); ang = a; sp = C(sp + Math.abs(q) * .12); d.node.pos = [cx + Math.sin(a) * R * .3, .03 + sp * .12, cz + Math.cos(a) * R * .22]; f.rot[1] += q * 1.5; f.rot[2] = -Math.sin(a) * .25 * sp; f.rot[0] = Math.cos(a) * .25 * sp; f.toss(sp * .5); if (puff()) { sfx('scrape', [x, 0, z], { vol: .4 }); steam([x, .1, z], 1); RK.crumbs([x, .05, z], '#d99a3c', 2, .8); } } });
  yield k.anim(.13, e => { d.node.pos[1] = L(.12, 0, e); hand.tilt = .4 * e; }); hand.tilt = 0; RK.jab(1.2); sfx('whoosh', [cx, 0, cz]); fx('fire', [cx, .05, cz], { power: .7 + c.score * .6, dur: .35 }); f.rot[0] = f.rot[2] = 0;
  const y0 = f.rot[1], base = f.scl.slice();
  const r = yield k.toss({ node: d.node, from: [cx, .1, cz], dist: o.dist || .95, to: o.to, T: o.T || 1.25, H: o.H || 2.1, r: o.r || .44, spins: [0, 0, 0], onFly: u => { const s = Math.sin(C(u) * Math.PI); f.toss(C(s * 1.2)); f.rot[1] = y0 + u * TAU * 1.5; f.scl = [base[0] * (1 + s * .35), base[1] * (1 + s * .9), base[2] * (1 + s * .35)]; } });
  f.toss(0); f.scl = base; d.node.pos[1] = 0; r.swirl = c.score; return r;
}
TF.routine({
  id: 'noodles', name: 'Yakisoba', jp: '焼きそば', blurb: 'Swirl it, wok-toss it, pull it to the ceiling.', cook: [{ side: 5.5, win: 3.5, late: 2.6 }, { side: 4.5, win: 3.4, late: 2.6 }], ringR: .58,
  prep: safe(function* (k, d, P) {
    enter(d); const f = d.food = mk('noodles'); d.node.add(f); f.toss(.6);
    yield k.anim(.32, e => { d.node.pos[1] = L(1.9, 0, e); f.rot[1] = e * 3; }, E.in); f.toss(0); RK.squash(f, .55, .6); sfx('splat', [X, 0, Z]); sfx('sizzle', [X, 0, Z]); steam([X, .1, Z], 6); TF.cam.shake(.15);
    const r = yield* wokToss(k, d, { H: 2.1, T: 1.2 });
    if (r.ok) { RK.squash(f, .45); steam([d.node.pos[0], .1, d.node.pos[2]], 5); sfx('catch', r.pos); k.grade(r.q); k.land(r.swirl > .8 ? 'Cyclone Wok Toss' : 'Wok Toss', 6 + 5 * r.swirl, { q: r.q }); }
    else { fx('splat', r.pos, '#c98a35'); RK.squash(f, .7); k.grade('good'); k.fail(TF.pick(['Noodles on the loose!', 'The grill is wearing a wig.']), { pen: 5, at: r.pos }); yield k.slide(d.node, [X, 0, Z], .3, { arc: .3 }); }
    /* pull: lift the nest and the strands stretch. let go in the zone, too far and it snaps */
    const st = P.add(TF.node({ geo: strandGeo, mat: strandMat, visible: false })); let n = 0; const pays = [8, 13, 19], tall = [1.35, 1.9, 2.5];
    for (; n < 3; n++) {
      if (n && !(yield* RK.push(k, { text: 'Pull it longer?', more: 'Longer!', stop: 'Soy and fry', pay: '+' + pays[n], risk: 'It snaps', at: [X, .8, Z] }))) break;
      yield RK.settle(.04); const p = d.node.pos.slice(), fs = f.scl.slice(), top = tall[n], creak = RK.gate(.16); st.visible = true; let v0 = 0;
      const set = v => { v0 = v; const h = v * top, thin = 1 - v * .42; d.node.pos = [p[0], h, p[2]]; st.pos = [p[0], 0, p[2]]; st.scale = [thin * 1.3, Math.max(.02, h + .05), thin * 1.3]; st.rot[1] = Math.sin(v * 30) * .05 * v; f.scl = [fs[0] * (1 - v * .35), fs[1] * (1 + v * .3), fs[2] * (1 - v * .35)]; hand.lift = h * .85; hand.tilt = -.25 * v; if (creak()) sfx('draw', d.node.pos, { pitch: 1 + v, vol: .35 }); };
      const h = yield k.hold({ at: [p[0], .05, p[2]], r: .5, speed: [.75, .82, .9][n], zone: [[.58, .84], [.71, .81], [.77, .865]][n], limit: 4, onCharge: set }); f.scl = fs; hand.tilt = 0;
      if (!h.ok && (h.why === 'over' || n)) { sfx('crack', d.node.pos); fx('splat', [p[0], v0 * top, p[2]], '#c98a35'); RK.crumbs([p[0], 1.2, p[2]], '#d99a3c', 24, 2.4); react('all', 'dodge', .8); k.fail(TF.pick(['SNAP! Instant moustache.', 'Snapped. The front row is wearing noodles.']), { at: [p[0], .6, p[2]], kind: 'snap' }); yield k.anim(.4, e => { d.node.pos[1] = v0 * top * (1 - e); st.scale = [1.2, Math.max(.01, 1 - e) * v0 * top, 1.2]; hand.lift = v0 * top * .85 * (1 - e); f.rot[2] = e * 2.4; }, E.in); return 'bail'; }
      /* twirl it back down into a neat tower */
      const vv = v0, y0 = f.rot[1]; sfx('whoosh', d.node.pos); yield k.anim(.42, e => { d.node.pos[1] = vv * top * (1 - e); st.scale = [1.3 - vv * .5, Math.max(.01, vv * top * (1 - e)), 1.3 - vv * .5]; st.rot[1] = f.rot[1] = y0 + e * TAU * 2; hand.twirl = e * TAU; hand.lift = vv * top * .85 * (1 - e); }, E.inOut); hand.twirl = 0; hand.lift = 0; st.visible = false; RK.squash(f, .4); steam([p[0], .15, p[2]], 4);
      if (h.ok) { k.grade(h.q); k.land(['Noodle Pull', 'Long Noodle Pull', 'To The Ceiling!'][n], pays[n], { q: h.q, big: .25 + n * .3 }); react('all', n ? 'wow' : 'clap', .5 + n * .2); if (n === 2) break; } else { k.say(h.why === 'late' ? 'Too long, sagging!' : 'A short noodle.', [p[0], .8, p[2]], 'bad'); k.grade('good'); break; }
    }
    yield* soy(k, d, P);
  }),
  turn: safe(function* (k, d) { const sky = k.style === 'sky'; const r = yield* wokToss(k, d, { R: .42, time: 1.7, H: sky ? 2.9 : 1.7, T: sky ? 1.45 : 1.05, r: sky ? .38 : .44, dist: .9, to: TF.landing(d.x, -.1, .85) }); if (r.ok) { RK.squash(d.food, .4); sfx('catch', r.pos); k.grade(r.q); if (sky) k.land('Sky Flip', 13, { q: r.q, id: 'sky', beat: false, mult: undefined }); else k.land('Wok Toss', 5 + 3 * r.swirl, { q: r.q }); } else { fx('splat', r.pos, '#c98a35'); RK.squash(d.food, .6); k.grade('over'); k.fail('Noodles everywhere. Mostly the grill.', { kind: 'splat', at: r.pos }); } }),
  serve: safe(function* (k, d) { yield* RK.scoop(k, d, .5); const f = d.food; yield k.anim(.4, e => { f.rot[1] += .16; f.scl = [1 - e * .25, 1 + e * .7, 1 - e * .25]; d.node.pos[1] = .5 + e * .4; hand.twirl = e * TAU; }); hand.twirl = 0; yield* RK.deliver(k, d, TF.game.nextGuest(), { T: .5, arc: .6, spin: [0, 1, 0] }); k.land('Tower Twirl', 4, { quiet: true }); yield k.wait(.15); })
});
/* a ring of soy hits the steel */
function* soy(k, d, P) {
  const p = d.node.pos.slice(), b = P.add(mk('sauce'), [p[0] + 1.6, 1.5, p[2]]); const g = RK.gate(.045);
  const r = yield k.press({ at: [p[0], .05, p[2]], T: .72, win: .18, r: .46, onFly: u => { const e = E.out(C(u)); b.pos = [p[0] + L(1.6, .3, e), L(1.5, .95, e), p[2]]; b.rot = [0, 0, L(0, 2.3, E.inOut(C(u * 1.2 - .2)))]; if (u > .55 && g()) TF.puff({ pos: [p[0] + .1, .85, p[2]], vel: [TF.rand(-.3, .3), -.4, TF.rand(-.3, .3)], size: .03, life: .35, color: '#4a1c08', shape: 5, grav: 8, floor: .02 }); } });
  if (r.ok) { sfx('sear', p); sfx('steam', p); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; steam([p[0] + Math.cos(a) * .5, .05, p[2] + Math.sin(a) * .42], 1); } fx('fire', [p[0], .05, p[2]], { power: .8, dur: .3 }); fx('ring', [p[0], .08, p[2]], '#ffb060'); k.land('Soy Hiss', 4, { q: r.q }); RK.squash(d.food, -.3); } else { sfx('splat', p); k.say('More soy on the chef than the noodles.', [p[0], .8, p[2]], 'bad'); k.grade('good'); }
  k.G.bg((function* () { try { yield k.slide(b, [3.6, 1.2, 2.4], .35, { arc: .4, spin: [0, 0, -.6] }); } finally { P.drop(b); } })());
}

/* ================= GYOZA — line up, lid, steam plume, one-piece skirt flip ================= */
const steel = TF.mat({ color: '#c9ccd2', metal: 1, rough: .22 }), dark = TF.mat({ color: '#2b1a14', rough: .4, coat: .6 });
const domeGeo = GEO.lathe([[.0, .5], [.2, .485], [.42, .4], [.6, .24], [.68, .06], [.74, .03], [.74, 0], [.66, .02], [.58, .22], [.4, .37], [.2, .455], [0, .47]].reverse(), 40), knobGeo = GEO.sphere(.09, 16, 10).scale(1, .8, 1).move(0, .57, 0);
const lid = () => TF.node({ kids: [TF.node({ geo: domeGeo, mat: Object.assign({}, steel, { double: true }) }), TF.node({ geo: knobGeo, mat: dark })] });
TF.routine({
  id: 'gyoza', name: 'Gyoza', jp: '餃子', blurb: 'Line up, lid down, flip the whole crispy skirt.', cook: [{ side: 5, win: 3.6, late: 2.6 }, { side: 3.6, win: 3.4, late: 2.6 }], ringR: .62,
  prep: safe(function* (k, d, P) {
    enter(d); const f = d.food = mk('gyoza', { n: 5 }), n = f.pieces.length; d.node.add(f); if (f.skirt) f.skirt.visible = false;
    const home = f.pieces.map(p => (p.home || p.pos).slice()), ats = home.map(h => [X + h[0], Z + h[2]]), crooked = []; f.pieces.forEach(p => { p.visible = false; });
    /* drum them onto the steel, one per beat */
    const beats = [.6, .9, 1.2, 1.38, 1.68].slice(0, n), hit = new Set(), lead = .34;
    const c = yield RK.beat(k, { beats, at: ats, r: .2, win: .13, onHit: (i, q) => { hit.add(i); RK.jab(.7); f.pieces[i].pos = home[i].slice(); RK.squash(f.pieces[i], .5); sfx(i === n - 1 ? 'taiko' : 'drum', [ats[i][0], 0, ats[i][1]], { pitch: 1 + i * .09 }); fx('sparks', [ats[i][0], .04, ats[i][1]], q === 'perfect' ? 7 : 3, '#ffe0a0'); }, onMiss: i => { crooked.push(i); f.pieces[i].rot[1] = TF.rand(-1.2, 1.2); f.pieces[i].rot[2] = Math.PI / 2; sfx('miss', [ats[i][0], 0, ats[i][1]]); } }, (t, v) => { f.pieces.forEach((p, i) => { const b = v.beats[i], u = (t - b + lead) / lead; if (u < 0) return; p.visible = true; if (!hit.has(i) || u < 1) { const e = C(u); p.pos = [L(home[i][0] + (i - 2) * .25, home[i][0], e), L(home[i][1] + 1.5, home[i][1], E.in(e)), L(home[i][2] + .7, home[i][2], e)]; if (!hit.has(i)) p.rot[0] = (1 - e) * 5; } }); }, .38);
    f.pieces.forEach((p, i) => { p.visible = true; p.pos = home[i].slice(); p.rot[0] = 0; });
    if (c.ok) k.land(c.q === 'perfect' ? 'Dumpling Drumline' : 'Line Up', 3 + 4 * c.score, { q: c.q }); else { k.fail('Dumplings all over the place!', { pen: 3, at: [X, .3, Z] }); k.grade('good'); }
    /* lid: water hiss, then slam it down */
    const L0 = P.add(lid(), [X + 1.9, 1.6, Z + .6]); L0.scale = 1.05; if (crooked.length) crooked.forEach(i => { const p = f.pieces[i]; p.rot = [0, 0, 0]; RK.squash(p, .3); });
    const s = yield k.press({ at: [X, .05, Z], T: .72, win: .17, r: .6, onFly: u => { const e = E.inOut(C(u)); L0.pos = [L(X + 1.9, X, E.out(C(u * 1.15))), L(1.6, .75, e), L(Z + .6, Z, E.out(C(u * 1.15)))]; L0.rot = [0, 0, L(-.9, -.12, e)]; if (u > .6) f.pieces.forEach(p => { p.rot[0] = Math.sin(u * 60) * .04; }); } });
    f.pieces.forEach(p => { p.rot[0] = 0; }); sfx('sizzle', [X, 0, Z]); steam([X, .1, Z], 8);
    if (!s.ok) { sfx('clang', [X, 0, Z]); k.grade('good'); k.fail(TF.pick(['The lid has left the building.', 'Bong! Lid, meet grill.']), { pen: 4, at: [X, .5, Z] }); const q = L0.pos.slice(); yield k.anim(.55, e => { L0.pos = [q[0] - e * 2.6, .3 + .7 * Math.abs(Math.sin(e * 9)) * (1 - e), q[2] + e * .9]; L0.rot = [e * 3, e * 6, e * 14]; }, t => t); P.drop(L0); }
    else {
      yield k.anim(.07, e => { L0.pos = [X, .75 * (1 - e), Z]; L0.rot = [0, 0, -.12 * (1 - e)]; }, E.in); sfx('clang', [X, 0, Z], { pitch: .7 }); RK.squash(L0, .25); RK.jab(1.2); TF.cam.shake(.2); if (f.skirt) f.skirt.visible = true; k.land('Lid Slam', 4, { q: s.q });
      /* sit on the lid while the pressure builds, let the plume go at the right moment. push: slam it back down for a bigger one */
      const pays = [8, 13, 19], names = ['Steam Plume', 'Steam Dragon', 'Volcano Of Steam']; let gone = false;
      for (let n = 0; n < 3; n++) {
        if (n) { if (!(yield* RK.push(k, { text: 'More pressure?', more: 'Lid back on!', stop: 'Let them crisp', pay: '+' + pays[n], risk: 'Lid in orbit', at: [X, .95, Z] }))) break; yield k.anim(.12, e => { L0.pos = [X, L(.55, 0, e), Z]; L0.rot = [0, 0, L(-.35, 0, e)]; }, E.in); sfx('clang', [X, 0, Z], { pitch: .7 }); RK.jab(1.2); RK.squash(L0, .25); TF.cam.shake(.15); }
        yield RK.settle(.06); const hiss = RK.gate(.07);
        const h = yield k.hold({ at: [X, .05, Z], r: .82, speed: [.72, .76, .8][n], zone: [[.64, .84], [.73, .825], [.775, .865]][n], limit: 4, onCharge: v => { const j = v * v * (1 + n * .3); L0.pos = [X + Math.sin(v * 190) * .02 * j, .015 + Math.abs(Math.sin(v * 140)) * .09 * j, Z]; L0.rot = [Math.sin(v * 160) * .07 * j, 0, Math.cos(v * 175) * .08 * j]; if (hiss()) { const a = TF.rand(TAU); steam([X + Math.cos(a) * .72, .08, Z + Math.sin(a) * .6], 1); if (v > .4) sfx('steam', [X, 0, Z], { vol: v * .5, pitch: 1 + v }); } } });
        const over = h.why === 'over' || h.why === 'late';
        if (h.ok) { sfx('volcano', [X, 0, Z]); sfx('steam', [X, 0, Z]); const q = L0.pos.slice(); fx('ring', [X, .2, Z], '#ffffff'); react('all', 'wow', .5 + n * .2); k.grade(h.q); k.land(names[n], pays[n], { q: h.q, big: .3 + n * .3 }); yield k.wait(.42, u => { if (!TF.simming) for (let i = 0; i <= n; i++) if (Math.random() < .5) TF.puff({ pos: [X + TF.rand(-.2, .2), .2, Z + TF.rand(-.15, .15)], vel: [TF.rand(-.25, .25), TF.rand(2.4, 4) * (1 + n * .3) * (1 - u * .5), TF.rand(-.2, .2)], size: .16, size2: .7 + n * .15, life: 1.1, color: '#f4efe8', alpha: .4, shape: 7, drag: 1.4 }); L0.pos = [X, L(q[1], .55, E.back(u)) + Math.sin(u * Math.PI) * .5 * n, Z]; L0.rot = [0, 0, -.35 * u]; }); }
        else if (n || over) { gone = true; sfx('volcano', [X, 0, Z]); steam([X, .3, Z], 14); react('all', 'laugh', .8); k.fail(TF.pick(['We have lift-off. Lid in orbit.', 'Houston, the lid is gone.']), { pen: n ? undefined : 5, at: [X, .8, Z], kind: 'orbit' }); if (n && f.skirt) f.skirt.visible = false; yield k.anim(.65, e => { L0.pos = [X + e * .4, e * 5, Z - e * .6]; L0.rot = [e * 9, 0, e * 5]; if (n) f.pieces.forEach((p, i) => { p.pos = [home[i][0] + (i - 2) * e * 1.5, Math.sin(e * 2.9) * (1.6 + i % 3 * .4), home[i][2] + (i % 2 ? 1.6 : -1.2) * e]; p.rot = [e * 9, 0, e * 6]; }); }, E.out); P.drop(L0); if (n) return 'bail'; break; }
        else { k.say('A shy little puff.', [X, .9, Z], 'bad'); k.grade('good'); steam([X, .3, Z], 4); break; }
      }
      if (!gone) { k.G.bg((function* () { try { yield k.slide(L0, [3.5, .8, 2.2], .4, { arc: .7, spin: [0, 0, -.5] }); } finally { P.drop(L0); } })()); yield k.wait(.2); }
    }
    if (f.skirt) f.skirt.visible = true; f.pieces.forEach((p, i) => { p.pos = home[i].slice(); p.rot = [0, 0, 0]; });
  }),
  /* the whole disc goes over in one piece: be there AND press as it lands */
  turn: safe(function* (k, d, P) { const sky = k.style === 'sky', f = d.food, sh = RK.gate(.06); hand.tilt = .4; sfx('scrape', [d.x, 0, d.z]); yield k.anim(.2, e => { f.rot[0] = -.25 * e; d.node.pos[1] = .08 * e; }); hand.tilt = 0; RK.jab(1.3); sfx('whoosh', [d.x, 0, d.z]);
    const r = yield k.toss({ node: d.node, from: [d.x, .12, d.z], to: TF.landing(d.x, -.1, 1), T: sky ? 1.55 : 1.2, H: sky ? 2.9 : 1.9, r: sky ? .4 : .48, win: .19, press: true, spins: [0, 0, 0], onFly: u => { f.rot[0] = -.25 + (Math.PI * (sky ? 3 : 1) + .25) * E.inOut(C(u)); if (sh()) RK.crumbs(d.node.pos, '#e8b860', 1, .5); } }); d.node.pos[1] = 0; f.rot[0] = Math.PI;
    if (r.ok) { sfx('crack', r.pos, { pitch: 1.5 }); sfx('sear', r.pos); RK.squash(f, .4); fx('ring', [r.pos[0], .1, r.pos[2]], '#ffcf70'); RK.crumbs(r.pos, '#e8b860', 16, 1.8); k.grade(r.q); if (sky) k.land('Sky Skirt Flip', 18, { q: r.q, big: .6 }); else k.land('Crispy Skirt Flip', 12, { q: r.q, big: .4 }); react('all', 'clap', .7); }
    else { sfx('splat', r.pos); fx('splat', r.pos, '#e8d6a8'); k.grade('over'); k.fail(TF.pick(['The skirt has ripped. How embarrassing.', 'Wardrobe malfunction!']), { kind: 'splat', at: r.pos }); if (f.skirt) f.skirt.visible = false; f.pieces.forEach(p => { p.rot[1] = TF.rand(-1, 1); p.pos[0] *= 1.25; }); RK.squash(f, .5); } }),
  /* one crack through the lace, then deal them out */
  serve: safe(function* (k, d, P) { const p = d.node.pos.slice(), f = d.food; const r = yield k.press({ at: [p[0], .05, p[2]], T: .5, win: .2, r: .4, onFly: u => { hand.lift = .5 * C(u); } }); hand.lift = 0; RK.jab(1.4); sfx('crack', p); RK.crumbs(p, '#e8b860', 22, 2); TF.cam.shake(.2); if (f.skirt) f.skirt.visible = false; if (r.ok) k.land('Lace Crack', 4, { q: r.q });
    const gs = RK.guests(3), l = f.pieces.map((q, i) => { TF.toWorld(q); P.add(q); return { node: q, g: gs[i % gs.length], share: 1 / f.pieces.length }; }); yield* RK.deal(k, P, l, { gap: .1, T: .46, arc: .9 }); })
});

/* ================= SCALLOPS — battle tops ================= */
const SX = [-.72, 0, .72];
TF.routine({
  id: 'scallop', name: 'Scallops', jp: '帆立', blurb: 'Spin them like tops, stop them on the sear.', cook: [{ side: 5, win: 3.4, late: 2.4 }, { side: 4, win: 3.2, late: 2.4 }], ringR: .6,
  tick(d, dt) { const D = d.data; if (!D.tops) return; for (const s of D.tops) if (s.on) { s.a += s.w * dt; s.w *= Math.exp(-dt * .12); s.n.rot[1] = s.a; const w = .2 + .1 * Math.sin(s.a * .05 + s.i); s.n.rot[0] = Math.sin(s.a * .27) * w; s.n.rot[2] = Math.cos(s.a * .27) * w; s.n.pos[1] = .05; const gx = d.node.pos[0] + s.n.pos[0], gz = d.node.pos[2] + s.n.pos[2]; TF.marks.ring(gx, gz, .34, { color: TF.pal.gold, width: .035, dash: 3, spin: s.a * .5, alpha: .85 }); TF.marks.ring(gx, gz, .42, { color: '#ffffff', width: .02, dash: 5, spin: -s.a * .35, alpha: .4 }); const o = d.phase === 'prep' ? .05 : 0; s.n.pos[0] = s.x + Math.sin(s.a * .11 + s.x) * o; s.n.pos[2] = s.z + Math.cos(s.a * .13) * o; } },
  prep: safe(function* (k, d, P) {
    enter(d); const f = d.food = mk('scallop', { n: 3 }); d.node.add(f); f.pieces.forEach(n => { n.scale = 1.4; }); const tops = d.data.tops = f.pieces.slice(0, 3).map((n, i) => ({ n, x: SX[i], z: 0, a: 0, w: 0, on: false, i }));
    const trails = [];
    try {
      yield k.wait(.5, u => tops.forEach((s, i) => { const e = C(u * 1.5 - i * .24); s.n.pos = [s.x, 1.6 * (1 - E.bounce(e)), s.z]; s.n.rot[0] = (1 - e) * 6; })); tops.forEach(s => { s.n.rot[0] = 0; sfx('drum', [s.x, 0, Z], { pitch: 1.2 }); });
      /* wind each one up: hold, release in the zone */
      const knock = function* (s, line) { s.on = false; s.dead = true; const w = s.n.pos.slice(); sfx('whistle', [w[0], 0, Z]); react('all', 'dodge', .8); k.fail(line, { at: [w[0], .4, Z], pen: tops.every(q => q.dead) ? undefined : 5 }); yield k.anim(.42, e => { s.n.pos = [w[0] + (s.x >= 0 ? 1 : -1) * e * 3.2, Math.sin(e * 2.6) * 1.3, w[2] - e * 1.7]; s.n.rot[0] += .3; s.n.rot[1] += .5; }, t => t); s.n.visible = false; };
      for (const s of tops) { const i = s.i, wx = X + s.x, z0 = [.6, .55, .66][i]; yield RK.settle(.02); const rev = RK.gate(.1);
        const h = yield k.hold({ at: [wx, .05, Z], r: .36, speed: 1 + i * .12, zone: [z0, z0 + .24], limit: 3.2, onCharge: v => { s.n.rot[1] += v * .55; s.n.rot[2] = Math.sin(v * 60) * .1 * v; hand.twirl += v * .3; if (rev()) { sfx('scrape', [wx, 0, Z], { vol: .3, pitch: .8 + v }); fx('sparks', [wx, .03, Z], 2, '#ffd9a0'); } } }); hand.twirl = 0; s.n.rot[2] = 0;
        if (!h.ok && (h.why === 'over' || h.why === 'late')) { yield* knock(s, TF.pick(['It achieved flight!', 'Scallop has left the grill.', 'Row two, incoming!'])); continue; }
        s.on = true; s.w = h.ok ? (h.q === 'perfect' ? 34 : 26) : 13; s.a = s.n.rot[1]; RK.jab(.8); sfx('shaker', [wx, 0, Z], { pitch: 1 + i * .12 }); fx('ring', [wx, .06, Z], TF.pal.gold); const t = TF.trail({ color: '#ffd890', width: .035, life: .28, glow: 1.6 }); trails.push(t); s.tr = t; if (h.ok) k.land(['Top Spin', 'Double Top', 'Triple Top'][i], 3 + i, { q: h.q, quiet: i < 2 }); else { k.say('Wobbly...', [wx, .5, Z], 'bad'); k.grade('good'); } }
      const alive = () => tops.filter(s => !s.dead); if (!alive().length) return 'bail';
      const drawTrails = () => alive().forEach(s => { if (s.tr && !TF.simming) s.tr.push([X + s.n.pos[0] + Math.cos(s.a) * .2, .09, Z + s.n.pos[2] + Math.sin(s.a) * .2]); });
      /* push: let them clash in the middle */
      if (alive().length > 1 && (yield* RK.push(k, { text: 'Battle of the tops?', more: 'Clash!', stop: 'Stop them', pay: '+13', risk: 'Knocked off the grill', at: [X, .7, Z] }))) {
        const gap = .46, b = [.8, .8 + gap, .8 + gap * 2]; const r = yield RK.tick(k.rhythm({ beats: b, at: [X, Z], r: .3, win: .068, onHit: () => { RK.jab(1); sfx('clang', [X, 0, Z], { pitch: TF.rand(1.1, 1.6) }); fx('sparks', [X, .12, Z], 18, '#fff0b0'); RK.flash([X, 1, Z], [1, .8, .4], 2, 4); TF.cam.shake(.2); tops.forEach(s => { s.w += 5; }); }, onMiss: () => sfx('miss', [X, 0, Z]) }), (t, v) => { drawTrails(); RK.guide(X, Z + .6); const nb = v.beats.reduce((a, q) => Math.min(a, Math.abs(t - q)), 9), c = E.inOut(C(1 - nb / .24)); alive().forEach(s => { s.x = L(SX[s.i], (s.i - 1) * .23, c); s.z = L(0, s.i === 1 ? -.12 : .05, c); }); });
        tops.forEach(s => { s.x = SX[s.i]; s.z = 0; });
        if (r.hits >= 3) { k.land('Battle Tops', 13, { q: r.q, big: .5 }); react('all', 'cheer', .8); } else if (r.hits === 2) { const s = alive()[Math.floor(k.rng() * alive().length)]; yield* knock(s, TF.pick(['Ring out!', 'Knocked out in round one.'])); }
        else { const v = alive().map((s, i) => [s, s.n.pos.slice(), [i - 1, 1, .2][i % 3] || .3]); v.forEach(q => { q[0].on = false; q[0].dead = true; }); sfx('clang', [X, 0, Z]); sfx('cheer'); react('all', 'laugh', 1); k.fail(TF.pick(['Strike! All of them are gone.', 'Three scallops, three directions.']), { at: [X, .4, Z], kind: 'strike' }); yield k.anim(.6, e => v.forEach(([s, w, dx], i) => { s.n.pos = [w[0] + (i - 1) * e * 3.4, Math.sin(e * 2.8) * (1.2 + i * .3), w[2] + (i === 1 ? -2.4 : 1.2) * e]; s.n.rot[0] += .35; }), t => t); return 'bail'; }
      }
      /* stop each one dead on the hot spot */
      const a = alive(); let got = 0; const st = yield RK.beat(k, { beats: a.map((_, i) => .75 + i * .42), at: a.map(s => [X + s.x, Z]), r: .27, win: .1, onHit: (i, q) => { const s = a[i]; got++; s.on = false; s.n.pos = [s.x, 0, 0]; s.n.rot = [0, s.a % TAU, 0]; RK.squash(s.n, .55); RK.jab(1.1); sfx('sear', [X + s.x, 0, Z]); steam([X + s.x, .08, Z], 4); fx('ring', [X + s.x, .06, Z], '#ffb060'); }, onMiss: i => { a[i].slip = true; } }, drawTrails, .16);
      for (const s of a) if (s.slip) yield* knock(s, TF.pick(['It would not stop!', 'Still spinning. Goodbye!']));
      if (got) { k.grade(st.q); k.land(got === 3 ? 'Triple Stop' : 'Dead Stop', 2 + got * 3, { q: st.q }); } if (!alive().length) return 'bail';
      /* gather them for the cooking slot */
      const m = alive(); yield k.anim(.25, e => m.forEach((s, i) => { s.n.pos = [L(s.x, (i - (m.length - 1) / 2) * .5, e), 0, (i % 2 ? .12 : -.1) * e]; })); d.data.alive = m.map(s => s.n);
    } finally { trails.forEach(t => t.kill()); d.data.tops = null; }
  }),
  /* flick them up on edge like coins, let them rattle flat on the other side */
  turn: safe(function* (k, d) { const a = d.data.alive || d.food.pieces, x = d.x, z = d.z, tick = RK.gate(.05); yield RK.settle(.03);
    const h = yield k.hold({ at: [x, .05, z], r: .62, speed: .95, zone: [.6, .82], limit: 3, onCharge: v => { hand.tilt = .3 * v; a.forEach((n, i) => { n.rot[1] += v * .4; n.pos[1] = Math.abs(Math.sin(v * 40 + i)) * .05 * v; }); if (tick() && v > .3) sfx('tick', [x, 0, z], { pitch: 1 + v }); } }); hand.tilt = 0; RK.jab(1.2); sfx('whoosh', [x, 0, z]); const rx = a.map(n => n.rot[0]);
    yield k.anim(.75, e => a.forEach((n, i) => { const s = Math.sin(e * Math.PI); n.pos[1] = s * (1.1 + i * .15); n.rot[0] = rx[i] + Math.PI * (h.ok ? 5 : 2) * e; n.rot[1] += .25 * (1 - e); }), t => t); a.forEach((n, i) => { n.pos[1] = 0; n.rot[0] = h.ok ? rx[i] + Math.PI : rx[i]; RK.squash(n, .4); sfx('sear', [x, 0, z], { vol: .6 }); });
    if (h.ok) { k.grade(h.q); k.land('Coin Spin Flip', 8, { q: h.q }); fx('ring', [x, .08, z], '#ffcf70'); } else { k.grade('over'); a.forEach((n, i) => { n.rot[0] = rx[i] + Math.PI; }); k.fail(TF.pick(['Landed on their faces. Rude.', 'Heads. You lose.']), { at: [x, .4, z] }); } }),
  serve: safe(function* (k, d, P) { const a = (d.data.alive || d.food.pieces).slice(), gs = RK.guests(a.length), p = d.node.pos; hand.tilt = .3; yield k.anim(.22, e => { a.forEach((n, i) => { n.pos[2] += .004; }); hand.tilt = .3 * (1 - e); }); RK.jab(1); const l = a.map((n, i) => { TF.toWorld(n); P.add(n); return { node: n, g: gs[i % gs.length], share: 1 / 3 }; }); yield* RK.deal(k, P, l, { gap: .22, T: .5, arc: .12, spin: 4, onLand: (q, i) => sfx('coin', q.node.pos, { pitch: 1 + i * .1 }) }); k.land('Shuffleboard', 2 + a.length, { quiet: true }); })
});

/* ================= ZUCCHINI — rapid slicing, casino chips ================= */
const NC = 8, CS = 1.4, CH = .088, chipHome = i => [-.4 + (i % 4) * .265, 0, i < 4 ? -.14 : .15];
TF.routine({
  id: 'zucchini', name: 'Zucchini', jp: 'ズッキーニ', blurb: 'Slice at top speed, then deal it like casino chips.', cook: [{ side: 5, win: 3.6, late: 2.8 }, { side: 4, win: 3.4, late: 2.8 }], ringR: .64,
  prep: safe(function* (k, d, P) {
    enter(d); const log = P.add(mk('zucchinilong')), s0 = 1.6 / Math.max(.6, (log.r || .5) * 2); log.scale = s0; const f = d.food = mk('zucchini', { n: NC }), chips = f.pieces; d.node.add(f); chips.forEach(c => { c.visible = false; c.scale = CS; }); d.data.chips = chips;
    yield k.anim(.4, e => { log.pos = [X, 1.6 * (1 - e), Z]; log.rot = [0, (1 - e) * 7, 0]; }, E.in); sfx('drum', [X, 0, Z]); RK.squash(log, .3);
    /* eight fast cuts, left to right; the log gets shorter and the coins fall over */
    const xs = chips.map((_, i) => -.7 + i * 1.4 / NC + .08), at = i => [X + xs[i], Z];
    const s = yield k.slice({ time: 4.6, tol: .25, strokes: xs.map((x, i) => { const a = [X + x, Z - .34], b = [X + x, Z + .38]; return i % 2 ? [b, a] : [a, b]; }), onCut: i => { const c = chips[i]; if (!c) return; c.visible = true; c.pos = [xs[i] - .06, .02, 0]; c.rot = [0, 0, Math.PI / 2]; c.data = { t: 0 }; RK.squash(c, -.3); sfx('chop', [...at(i), 0], { pitch: .95 + i * .06 }); RK.crumbs([X + xs[i], .15, Z], '#b9d874', 6, 1.3); RK.jab(.35); const left = 1 - (i + 1) / NC; log.scl = [s0 * Math.max(.02, left), s0, s0]; log.pos = [X + .8 - .8 * left, 0, Z]; if (i === NC - 1) log.visible = false; k.G.bg(k.anim && (function* () { yield k.anim(.22, e => { c.rot[2] = Math.PI / 2 * (1 - e); c.pos[0] = xs[i] - .06 - .05 * e; }, E.bounce); })()); } });
    if (s.n < NC) chips.forEach((c, i) => { if (!c.visible) { c.visible = true; c.pos = [xs[i], .02, 0]; } }); P.drop(log);
    if (s.ok) { k.grade(s.q); k.land(s.n === NC && s.q === 'perfect' ? 'Machine-Gun Slice' : 'Rapid Slice', 4 + 7 * s.score, { q: s.q }); } else { sfx('miss'); k.grade('good'); k.fail(TF.pick(['Chunky! Somebody gets a whole log.', 'That is not slicing, that is negotiating.']), { pen: 4, at: [X, .3, Z] }); }
    /* stack the chips, then riffle the stack: push for a bigger riffle */
    const stack = function* () { const p0 = chips.map(c => c.pos.slice()); yield k.wait(.42, u => chips.forEach((c, i) => { const e = E.inOut(C(u * 1.7 - i * .09)); c.pos = [L(p0[i][0], 0, e), L(p0[i][1], i * CH, e) + Math.sin(e * Math.PI) * .45, L(p0[i][2], 0, e)]; c.rot = [Math.PI * 2 * e, 0, 0]; })); chips.forEach(c => { c.rot = [0, 0, 0]; }); sfx('coin', [X, 0, Z]); };
    yield* stack(); const pays = [0, 9, 14]; let n = 0;
    while (n < 2 && (yield* RK.push(k, { text: n ? 'Double or nothing?' : 'Riffle the stack?', more: n ? 'All in!' : 'Riffle!', stop: 'Hit the grill', pay: '+' + pays[n + 1], risk: 'Chips everywhere', at: [X, .95, Z] }))) { n++;
      const nb = n > 1 ? 7 : 5, gap = n > 1 ? .23 : .29; let h = 0; const r = yield RK.tick(k.rhythm({ beats: Array.from({ length: nb }, (_, i) => .6 + i * gap), at: [[X - .3, Z], [X + .3, Z]], r: .2, win: n > 1 ? .063 : .08, onHit: i => { h = 1; RK.jab(.5); sfx('coin', [X, 0, Z], { pitch: 1 + i * .07 }); }, onMiss: () => { sfx('miss'); chips[NC - 1].pos[0] += .1; } }), (t, v) => { RK.guide(X + (v.i % 2 ? .34 : -.34), Z + .35); h = Math.max(0, h - .035); chips.forEach((c, i) => { const s = i % 2 ? 1 : -1; c.pos = [s * h * .42 * (i / NC + .4), i * CH + h * i * .06, 0]; c.rot = [0, h * 2, s * h * .35]; }); });
      if (r.hits >= nb - 1) { k.land(n > 1 ? 'All-In Riffle' : 'Chip Riffle', pays[n], { q: r.q, big: .2 + n * .2 }); react('all', 'wow', .5 + n * .2); } else { sfx('splat'); react('all', 'laugh', .8); k.fail(TF.pick(['House wins. Chips everywhere!', 'Busted!']), { at: [X, .4, Z], kind: 'busted' }); const p0 = chips.map(c => c.pos.slice()), v = chips.map(() => [TF.rand(-2.4, 2.4), TF.rand(1.5, 4), TF.rand(-1.2, 1.8)]); yield k.wait(.7, u => { const t = u * .7; chips.forEach((c, i) => { c.pos = [p0[i][0] + v[i][0] * t, Math.max(0, p0[i][1] + v[i][1] * t - 7 * t * t), p0[i][2] + v[i][2] * t]; c.rot = [t * 12, 0, t * 9]; }); }); return 'bail'; } }
    const p0 = chips.map(c => c.pos.slice()); sfx('sizzle', [X, 0, Z]); yield k.wait(.36, u => chips.forEach((c, i) => { const e = E.out(C(u * 1.5 - i * .06)), h = chipHome(i); c.pos = [L(p0[i][0], h[0], e), L(p0[i][1], h[1], e) + Math.sin(e * Math.PI) * .2, L(p0[i][2], h[2], e)]; c.rot = [0, 0, 0]; }));
  }),
  /* tap a wave through the chips */
  turn: safe(function* (k, d) { const c = d.data.chips || d.food.pieces, x = d.x, z = d.z, fl = c.map(() => -1), miss = []; const r = yield RK.beat(k, { beats: [.5, .72, .94, 1.16], at: [0, 1, 2, 3].map(i => [x - .4 + i * .265, z]), r: .22, win: .115, onHit: i => { fl[i] = 0; fl[i + 4] = -.12; RK.jab(.5); sfx('coin', [x, 0, z], { pitch: 1 + i * .12 }); }, onMiss: i => { miss.push(i); fl[i] = 0; fl[i + 4] = -.2; } }, () => step(1 / 120), .3); function step(dt) { c.forEach((n, i) => { if (fl[i] === -1 || fl[i] >= 1) return; fl[i] = Math.min(1, fl[i] + dt * 2.6); const u = C(fl[i]); n.pos[1] = Math.sin(u * Math.PI) * (.75 + (i % 4) * .12); n.rot[0] = Math.PI * 3 * u; if (fl[i] >= 1) { n.pos[1] = 0; n.rot[0] = Math.PI; RK.squash(n, .3); sfx('tap', [x, 0, z]); } }); }
    yield k.wait(.42, (u, dt) => step(dt || 1 / 120)); c.forEach(n => { n.pos[1] = 0; n.rot[0] = Math.PI; }); if (r.ok) { k.grade(r.q); k.land(r.hits === 4 ? 'Casino Flip' : 'Chip Flip', 5 + 4 * r.score, { q: r.q }); } else { k.grade('over'); k.fail('Fumbled the chips. The dealer sighs.', { at: [x, .4, z] }); } }),
  /* one chip straight into a guest's mouth, the rest are the pay-out */
  serve: safe(function* (k, d, P) { const c = (d.data.chips || d.food.pieces).slice(), hero = P.add(TF.toWorld(c.pop())); hero.scale = CS * 1.3; hero.rot = [0, 0, 0]; sfx('toss', d.node.pos);
    const r = yield k.aim({ node: hero, T: .5, H: .9, time: 3, targets: () => RK.plates().map((_, i) => ({ id: i, pos: TF.guests.mouth(i), r: .26, open: TF.guests.mouthOpen(i) })) });
    if (r.ok) { P.drop(hero); react(r.id, 'catch', 1); sfx('pop', r.pos); fx('ring', r.pos, TF.pal.gold); fx('burst', r.pos, '#ffd870', 14); k.land(r.q === 'perfect' ? 'Jackpot!' : 'Straight In', 10, { q: r.q, big: .4 }); }
    else if (r.why === 'closed') { react(r.id, 'splat', .8); sfx('splat', r.pos); k.fail(TF.pick(['Off the forehead!', 'Mouth closed. Face open for business.']), { pen: 4, at: r.pos }); const q = hero.pos.slice(); yield k.anim(.35, e => { hero.pos = [q[0] + e * .5, q[1] + .5 * Math.sin(e * 3) - e * .7, q[2] + e * .7]; hero.rot[0] += .3; }); P.drop(hero); } else if (r.why === 'wide') k.fail('That one is for the ceiling fan.', { pen: 4 }); P.drop(hero);
    const gs = RK.guests(2), l = c.map((n, i) => { TF.toWorld(n); P.add(n); return { node: n, g: gs[i % gs.length], share: 1 / c.length }; }); yield* RK.deal(k, P, l, { gap: .06, T: .42, arc: .7 }); })
});

/* ================= LOBSTER — the showpiece ================= */
const LS = 1.45;
TF.routine({
  id: 'lobster', name: 'Lobster', jp: '伊勢海老', blurb: 'Crack it, bathe it in butter, set it ablaze.', cook: [{ side: 6.5, win: 3.8, late: 2.6 }, { side: 5, win: 3.6, late: 2.6 }], ringR: .74,
  prep: safe(function* (k, d, P) {
    enter(d); const f = d.food = mk('lobster'); f.scale = LS; f.rot[1] = Math.PI / 2; d.node.add(f);
    /* entrance: it lands like a boss */
    yield k.anim(.45, e => { d.node.pos[1] = 2.6 * (1 - e); f.rot[2] = (1 - e) * 1.2; }, E.in); sfx('gong', [X, 0, Z]); sfx('thunder', [X, 0, Z], { vol: .6 }); TF.cam.shake(.5); RK.squash(f, .4, .6); fx('ring', [X, .08, Z], '#ff8050'); fx('sparks', [X, .1, Z], 20, '#ffc080'); react('all', 'gasp', .8);
    /* four taps down the shell, each opens a crack */
    const px = [-.52, -.17, .17, .52], ats = px.map(x => [X + x, Z]);
    const c = yield RK.beat(k, { beats: [.7, 1.05, 1.4, 1.6], at: ats, r: .22, win: .12, onHit: (i, q) => { RK.jab(1.2); sfx('crack', [ats[i][0], 0, Z], { pitch: .8 + i * .1 }); sfx('taiko', [ats[i][0], 0, Z]); RK.crumbs([ats[i][0], .3, Z], '#e04a2a', 10, 1.8); fx('sparks', [ats[i][0], .3, Z], 6, '#ffd0a0'); RK.squash(f, .15, .25); TF.cam.shake(.14); }, onMiss: i => { sfx('clang', [ats[i][0], 0, Z]); f.rot[1] += .08; } });
    if (c.ok) k.land(c.q === 'perfect' ? 'Shell Solo' : 'Shell Taps', 4 + 4 * c.score, { q: c.q }); else { k.grade('good'); k.fail('The lobster is unimpressed.', { pen: 4, at: [X, .5, Z] }); } f.rot[1] = Math.PI / 2;
    /* big wind-up, tear it open */
    let h; for (let t = 0; t < 2; t++) { yield RK.settle(.04); const cr = RK.gate(.12); h = yield k.hold({ at: [X, .05, Z], r: .78, speed: .78, zone: [.73, .83], limit: 4, onCharge: v => { hand.lift = v * 1.1; hand.tilt = -.6 * v; f.rot[2] = Math.sin(v * 120) * .035 * v; f.open(v * .12); if (cr()) sfx('tick', [X, 0, Z], { pitch: .7 + v }); } }); hand.lift = 0; hand.tilt = 0; f.rot[2] = 0; if (h.ok) break; f.open(0);
      if (t === 0) { sfx('clang', [X, 0, Z]); RK.jab(1.4); k.grade('good'); k.fail(TF.pick(['It pinched back!', 'Shell one, chef nil.']), { pen: 4, at: [X, .5, Z] }); yield k.anim(.3, e => { d.node.pos[1] = Math.sin(e * Math.PI) * .5; f.rot[1] = Math.PI / 2 + Math.sin(e * 20) * .2; }); f.rot[1] = Math.PI / 2; } }
    if (!h.ok) { k.fail('The lobster has escaped. Good for it.', { at: [X, .5, Z], kind: 'escape' }); react('all', 'laugh', 1); sfx('whistle'); yield k.anim(.75, e => { d.node.pos = [X + e * 4, Math.abs(Math.sin(e * 14)) * .3, Z + e * .4]; f.rot[2] = Math.sin(e * 28) * .2; }, E.in); return 'bail'; }
    RK.jab(1.4); sfx('crack', [X, 0, Z], { pitch: .6 }); sfx('pop', [X, 0, Z]); RK.crumbs([X, .3, Z], '#e04a2a', 30, 2.6); fx('ring', [X, .3, Z], '#fff0d8'); RK.squash(f, -.35, .6); k.grade(h.q); k.land('Butterfly Crack', 9, { q: h.q, big: .45 }); react('all', 'wow', .7); yield k.anim(.35, e => f.open(e), E.back); f.open(1);
    /* the claws: two quick smashes, left and right */
    let cw = 0; for (const s of [-1, 1]) { const c1 = yield k.press({ at: [X - .7, .05, Z + s * .32], T: s < 0 ? .66 : .42, win: .14, r: .26, onFly: u => { RK.guide(X - .7, Z + s * .32 + .1); hand.lift = .7 * Math.sin(C(u) * Math.PI * .9); } }); hand.lift = 0; RK.jab(1.4); if (c1.ok) { cw++; sfx('crack', [X, 0, Z], { pitch: 1.1 + cw * .2 }); sfx('taiko', [X, 0, Z]); RK.crumbs([X - .7, .25, Z + s * .32], '#e04a2a', 14, 2); RK.squash(f, .2, .3); TF.cam.shake(.16); } else { sfx('clang', [X, 0, Z]); k.say('Missed the claw!', [X - .5, .6, Z], 'bad'); k.grade('good'); } }
    if (cw) k.land(cw === 2 ? 'Claw Claw Crack' : 'One Claw', cw * 3.5, { q: cw === 2 ? 'perfect' : 'good' });
    /* butter bath: drag the pat down the tail, smoothly */
    const b = P.add(mk('butter'), [X - .8, .34, Z + .2]); b.scale = 1.3; const drip = RK.gate(.07); yield RK.settle(.04);
    const r = yield k.push({ node: b, max: 2.5, time: 4, path: Array.from({ length: 21 }, (_, i) => [X - .8 + i * .08, Z + Math.cos(i / 20 * TAU * 1.5) * .2]), onMove: (p, u, sp, w) => { b.melt(u * .5); b.scale = 1.3 - u * .45; b.rot[2] = Math.sin(u * 60) * w * .5; b.pos[1] = .25 + .08 * Math.sin(u * Math.PI); if (sp > .1 && drip()) { sfx('sizzle', [p[0], 0, p[1]], { vol: .4 }); steam([p[0], .3, p[1]], 1); TF.puff({ pos: [p[0], .32, p[1]], vel: [TF.rand(-.4, .4), .3, TF.rand(-.4, .4)], size: .035, life: .5, color: '#ffd24a', shape: 5, grav: 6, floor: .02, glow: 1.2 }); } } });
    if (r.ok) { P.drop(b); k.grade(r.q === 'perfect' ? 'perfect' : 'good'); k.land('Butter Bath', 8, { q: r.q === 'perfect' ? 'perfect' : 'good' }); RK.squash(f, -.2); fx('ring', [X, .3, Z], '#ffd24a'); sfx('sear', [X, 0, Z]); }
    else { k.grade('good'); k.fail('The butter is making a run for it!', { pen: 4, at: b.pos.slice() }); sfx('whistle'); const q = b.pos.slice(); yield k.anim(.4, e => { b.pos = [q[0] + e * 3, .34 * (1 - e), q[2] + e]; }); }
  }),
  /* the blaze: hold to feed the fire, let go before it takes your eyebrows. push for the dragon */
  turn: safe(function* (k, d, P) { const f = d.food, x = d.x, z = d.z; const names = ['Blaze', 'Dragon Blaze'], pays = [16, 27];
    const torch = P.add(mk('torch'), [x + 1.7, 1, z + .7]); yield k.anim(.25, e => { torch.pos = [L(x + 1.7, x + .85, e), L(1, .5, e), z + .45]; torch.rot = [0, 0, L(0, 1.1, e)]; });
    for (let n = 0; n < 2; n++) {
      if (n && !(yield* RK.push(k, { text: 'Feed the dragon?', more: 'DRAGON!', stop: 'Enough fire', pay: '+' + pays[1], risk: 'Your eyebrows', at: [x, 1.1, z] }))) break;
      yield RK.settle(.04); const g = RK.gate(.07), roar = RK.gate(.3);
      const h = yield k.hold({ at: [x, .05, z], r: .85, speed: [.6, .56][n], zone: [[.7, .84], [.805, .866]][n], limit: 5, onCharge: v => { if (g()) { const q = TF.rand(-.6, .6); fx('fire', [x + q, .15, z + TF.rand(-.15, .15)], { power: .35 + v * (1 + n * .7), dur: .4, radius: .3 }); if (roar()) sfx('fire', [x, 0, z], { vol: .3 + v * .7, pitch: .8 + v * .4 }); } RK.flash([x, 1.8, z - .2], [1, .42, .1], .6 + v * (3 + n * 2), 7); f.rot[2] = Math.sin(v * 50) * .03; hand.lift = .2 + v * .4; } }); hand.lift = 0; f.rot[2] = 0;
      if (h.ok) { sfx('volcano', [x, 0, z]); sfx('whoosh', [x, 0, z]); fx('fire', [x, .1, z], { power: 2.6 + n * 1.4, dur: .8 }); if (n) { fx('flameWave', [x - .8, .1, z], [x + .8, .1, z]); fx('ember', [x, .6, z], 26); } k.grade(h.q); k.land(names[n], pays[n], { q: h.q, big: .7 + n * .3 }); react('all', n ? 'cheer' : 'wow', 1); yield k.anim(.35, e => { d.node.pos[1] = Math.sin(e * Math.PI) * .35; }); d.node.pos[1] = 0; RK.squash(f, .3); }
      else if (!n && h.why !== 'over' && h.why !== 'late') { k.grade('good'); sfx('miss'); k.say('A very small dragon.', [x, .9, z], 'bad'); break; }
      else { k.grade('over'); fx('fire', [x, .1, z + .6], { power: 3, dur: .6 }); fx('smoke', [x, .8, z + 1], 14); react('all', 'scorch', 1); k.fail(n ? TF.pick(['That is not a lobster. That is charcoal.', 'The dragon ate it.']) : TF.pick(['Eyebrows: gone.', 'Well done. The chef, that is.']), { at: [x, .9, z], kind: 'scorch' }); if (TF.chef.pose) TF.chef.pose('facepalm', 1.2); if (n) { sfx('burn', [x, 0, z]); for (let i = 0; i < 3; i++) f.cook(1.8, 1.8, d); yield k.anim(.7, e => { f.scale = [LS * (1 - e * .5), LS * Math.max(.02, 1 - e), LS * (1 - e * .5)]; if (Math.random() < .3) fx('smoke', [x + TF.rand(-.5, .5), .2, z], 1); }); yield k.slide(torch, [x + 2.4, 1.2, 2.4], .2); G.dropDish(d); return; } yield k.wait(.4); break; }
    }
    yield k.slide(torch, [x + 2.4, 1.2, 2.4], .25); }),
  /* curtain call: up it goes, claws and tail to two lucky guests */
  serve: safe(function* (k, d, P) { const f = d.food, gs = RK.guests(2), st = d.node.pos.slice(); sfx('scrape', st); hand.tilt = .35; yield k.anim(.5, e => { d.node.pos = [L(st[0], 0, e), L(0, 1.15, e), L(st[2], -.6, e)]; f.rot[1] = Math.PI / 2 + e * TAU; hand.tilt = .35 * (1 - e); }, E.out); hand.tilt = 0; sfx('gong'); fx('sparks', [0, 1.4, -.6], 26, '#ffe0a0'); fx('petals', [0, 1.6, -.6], 14);
    const c = yield k.rhythm({ beats: [.45, .8, 1.02], at: [0, .3], r: .3, win: .13, onHit: i => { RK.squash(f, i === 2 ? -.4 : .3, .3); f.rot[2] = i % 2 ? .25 : -.25; sfx('clap', [0, 1, -.6]); sfx('taiko', [0, 1, -.6]); react('all', 'clap', .8); fx('ring', [0, 1.2, -.6], TF.pal.gold); } }); f.rot[2] = 0; if (c.ok) k.land('Curtain Call', 4 + 4 * c.score, { q: c.q });
    /* the tail meat goes to one guest, the shell and claws to the other */
    let m = null; if (f.tailmeat && gs[1] !== undefined) { m = TF.toWorld(f.tailmeat); P.add(m); const a = m.pos.slice(), p = TF.guests.plate(gs[1]); k.G.bg((function* () { yield k.wait(.5, u => { m.pos = TF.arc(a, p, .7, E.inOut(u)); }); })()); }
    yield* RK.deliver(k, d, gs[0], { T: .5, arc: .5 }); if (gs[1] !== undefined) { if (m) P.forget(m); k.plate({ guest: gs[1], node: m || undefined }); } react('all', 'cheer', 1); yield k.wait(.2); })
});
})();

