/* TeppanYaki: Freestyle — STEAK routine.
   prep:  salt and pepper fly hand to hand (dare a third shaker for a real three-ball cascade), then SLAM the steak down on the beat
   turn:  flambé: hold to pour, flick to light it, flip the steak through its own fire
   serve: chop it into cubes with one snaking blade, then slide the portions down the steel like shuffleboard and stop them on the plates */
(() => {
'use strict';
const TF = window.TF, G = TF.geo, TAU = Math.PI * 2, C = TF.clamp, L = TF.lerp, sk = TF.sk;
const spare = (color, w, h, l) => () => { const n = TF.node({ geo: G.box(w, h, l, Math.min(w, h, l) * .25).move(0, h / 2, 0), mat: TF.mat({ color, rough: .4, sss: .2 }) }); n.cook = () => { }; n.h = h; return n; };
const spareCubes = () => { const n = TF.node(); n.pieces = Array.from({ length: 12 }, (_, i) => { const p = spare('#8a4030', .17, .14, .17)(); p.pos = p.home = [(i % 4 - 1.5) * .18, 0, (Math.floor(i / 4) - 1) * .18]; n.add(p); return p; }); n.cook = () => { }; return n; };
const SHAKER = ['salt', 'pepper', 'salt'], DUST = ['#ffffff', '#2c2420', '#ff7a3a'];
let boardC = null;
const makeBoard = () => { if (!boardC) { const r = TF.node({ kids: [TF.node({ geo: G.box(1.15, .07, .82, .035), mat: TF.mat({ color: '#a9713c', rough: .5, coat: .3, pat: 'steak_board' }), pos: [0, .035, 0] })] }); boardC = r; } return TF.node({ name: 'board', kids: boardC.kids.map(q => TF.node({ geo: q.geo, mat: q.mat, pos: q.pos.slice() })) }); };
/* end-grain maple with a burnt-in rim */
TF.pattern('steak_board', 'float g=fbm(vec3(vO.x*2.5,vO.y*3.,vO.z*26.));float r=max(abs(vO.x)/.575,abs(vO.z)/.41);s.alb*=.72+.55*g;s.alb*=1.-.55*smoothstep(.84,.9,r)*(1.-smoothstep(.92,.96,r));s.rough=.42+.25*g;');
/* a little rain of seasoning under a shaker */
const rain = (p, kind) => { if (TF.simming) return; TF.puff({ pos: [p[0] + TF.rand(-.06, .06), p[1], p[2] + TF.rand(-.06, .06)], vel: [TF.rand(-.25, .25), TF.rand(-1.2, -.4), TF.rand(-.25, .25)], size: kind === 1 ? .013 : .016, life: .8, color: DUST[kind], shape: 5, grav: 7, floor: .13 }); };

/* juggle: beats[] land in turn at the two hands. Object j is caught on beats j, j+n, j+2n... and crosses over each time */
function* juggle(k, shakers, beats, o) {
  const n = shakers.length, hx = o.x, hz = o.z, y0 = .16, base = shakers.map(s => s.pos.slice()), T = [], hand = TF.hand, hurt = shakers.map(() => 0), pulse = [9, 9], st = {}, l2 = [hand.pos[0], .2, hz];
  /* which hand (0 left, 1 right) takes beat i: three objects alternate; two objects cross in pairs */
  const side = beats.map((_, i) => n === 3 ? i % 2 : [0, 1, 1, 0][i % 4]), P = i => [side[i] ? hx : -hx, y0, hz];
  const rv = k.rhythm({ beats, at: beats.map((_, i) => { const p = P(i); return [p[0], p[2]]; }), win: o.win, r: .27,
    onHit: (i, q) => { pulse[side[i]] = 0; const p = P(i); sk.sfx('shaker', { at: p, pitch: 1 + .06 * i }); if (q === 'perfect') sk.fx('sparks', [p[0], .4, p[2]], 6, i % n === 1 ? '#cfc4b8' : '#fff4d8'); },
    onMiss: i => { pulse[side[i]] = 0; hurt[i % n] = 1; const p = P(i); sk.sfx('clang', { at: p, vol: .5 }); sk.fx('smoke', [p[0], .25, p[2]], 3); k.say(['clonk', 'oops', 'ow'][i % 3], [p[0], .7, p[2]], 'bad'); } });
  const res = yield k.par([rv, sk.loop(dt => { const t = rv.t, B = rv.beats, end = B[B.length - 1];
    shakers.forEach((s, j) => { let i = -1; for (let q = j; q < B.length; q += n) if (B[q] <= t) i = q; const nx = i < 0 ? j : i + n, a = i < 0 ? base[j] : P(i), dwell = i < 0 ? 0 : .1, t0 = i < 0 ? Math.max(0, B[j] - .62) : B[i] + dwell;
      if (nx >= B.length || t < t0) { s.pos = i < 0 ? base[j].slice() : a; s.rot[2] = 0; s.rot[0] = 0; return; }
      const b = P(nx), u = C((t - t0) / (B[nx] - t0)), H = o.H * (.75 + .25 * Math.min(2, (B[nx] - t0))), w = hurt[j] * Math.sin(u * 40) * .5; s.pos = TF.arc(a, b, H, u); s.rot[2] = (b[0] >= a[0] ? -1 : 1) * TAU * TF.ease.inOut(u) + w; s.rot[0] = w; if (u > .97) hurt[j] = 0;
      if (u > .3 && u < .75 && Math.abs(s.pos[0]) < .5 && Math.floor(t * 40) !== T[j]) { T[j] = Math.floor(t * 40); rain(s.pos, j); } });
    pulse[0] += dt; pulse[1] += dt; const dip = q => .1 * Math.sin(C(pulse[q] / .22) * Math.PI);
    sk.hold(st, [hx, y0 - .08 - dip(1), hz + .1], dt, 24); for (let i = 0; i < 3; i++) l2[i] = TF.damp(l2[i], [-hx, y0 - .08 - dip(0), hz + .1][i], 24, dt); sk.left(l2.slice()); hand.tilt = -.5 * Math.sin(C(pulse[1] / .3) * Math.PI);
    return rv.done || t > end + .4; })]);
  hand.tilt = 0; const r = res[0]; r.ok = r.hits >= Math.ceil(r.n * .7); return r;
}

TF.routine({
  id: 'steak', name: 'Steak', jp: 'ステーキ', blurb: 'Juggle the shakers, slam it, set it on fire, chop it, slide it.', ringR: .56,
  cook: [{ side: 8, win: 3.5, late: 2.5 }, { side: 7, win: 3.5, late: 2.5 }],

  make(d) { const s = sk.part(['steak'], {}, spare('#b3403c', .74, .13, .56)); d.food = s; d.data.steak = s; d.node.add(s); d.node.visible = true; },

  tick(d) { const t = d.t, D = d.data; if (t > .36 && !D['siz' + d.stage]) { D['siz' + d.stage] = 1; sk.fx('sizzle', [d.x, .06, d.z], 1.4); sk.fx('smoke', [d.x, .2, d.z], 3); sk.sfx('sizzle', { at: [d.x, 0, d.z] }); } const s = TF.game.cookState(d); D.steak.scl = s.ph === 'ready' ? [1 + .02 * Math.sin(t * 9), 1 + .04 * Math.sin(t * 9 + 2), 1 + .02 * Math.sin(t * 9)] : [1, 1, 1]; },

  *prep(k, d) {
    const [sx, sz] = TF.STAGE, hand = TF.hand, steak = d.node, props = [], keep = n => { props.push(k.prop(n)); return n; };
    try {
      /* the raw steak is thrown down on its board */
      const board = keep(makeBoard()), shakers = [0, 1].map(i => { const n = keep(sk.part([SHAKER[i]], {}, spare(DUST[i], .2, .4, .2))); n.pos = [sx + (i ? .78 : -.78), .02, .75]; return n; });
      yield k.wait(.5, u => { const a = TF.ease.out(C(u / .55)), b = C((u - .4) / .45); board.pos = [sx, .0, L(2.8, sz, a)]; shakers.forEach((s, i) => { s.pos = [sx + (i ? .78 : -.78), .02 + .5 * Math.sin(C((u - i * .1) / .8) * Math.PI), L(2.6, .75, TF.ease.out(C((u - i * .1) / .8)))]; s.rot[1] = u * TAU; }); steak.pos = [sx, L(2.4, .07, b * b), L(2.2, sz, b)]; steak.rot[0] = (1 - b) * 3; if (b >= 1) { const v = C((u - .85) / .15); steak.scl = [1.12 - .12 * v, .75 + .25 * v, 1.12 - .12 * v]; } });
      steak.scl = [1, 1, 1]; steak.rot = [0, 0, 0]; steak.pos = [sx, .07, sz]; sk.sfx('splat', { vol: .6, pitch: .7 });

      /* SEASONING */
      const r = yield* juggle(k, shakers, [.75, 1.2, 1.65, 2.08, 2.5, 2.9], { x: .8, z: .62, H: 1.25, win: .115 });
      if (r.ok) k.land('Shaker Juggle', 11 * r.score, { q: r.q, big: .3, at: [sx, 1.1, sz] }); else { k.fail('Pepper cloud! Everybody sneeze!', { pen: 5, at: [sx, .5, sz] }); sk.fx('smoke', [sx, .4, sz - .4], 10); sk.react('all', 'laugh', .7); k.grade('good'); }

      if (r.ok) {
        const c = yield k.choice({ text: 'Third shaker?', at: [sx, .9, sz], time: 2.4, def: 'slam', opts: [{ id: 'three', label: 'Three in the air', act: 'up', more: true, pay: '+18', risk: 'faster' }, { id: 'slam', label: 'Slam it', act: 'tap' }] });
        if (c === 'three') {
          const s3 = keep(sk.part([SHAKER[2]], {}, spare(DUST[2], .2, .4, .2))); s3.scl = [.92, .92, .92]; s3.pos = [sx - .3, .05, 1.35]; sk.react('all', 'gasp', .6);
          /* order matters: object 0 starts left, 1 right, 2 left */
          const all = [shakers[0], shakers[1], s3].sort((a, b) => a.pos[0] - b.pos[0]), trio = [all[0], all[2], all[1]];
          const q = yield* juggle(k, trio, [.62, .97, 1.31, 1.64, 1.96, 2.27, 2.57], { x: .72, z: .62, H: 1.75, win: .1 });
          if (q.ok) { k.land('Triple Shaker Cascade', 18 * q.score, { q: q.q, big: .65, at: [sx, 1.4, sz] }); sk.react('all', 'cheer', .9); } else { k.fail('Three shakers, two hands, no plan!', { pen: 7, at: [sx, .5, sz] }); sk.react('all', 'laugh', .8); }
        }
      }

      /* THE SLAM: it goes up off the board and comes down on bare steel, on the beat */
      const a = props.map(p => p.pos.slice()), out = (p, i, u) => { const e = TF.ease.in(C(u)); p.pos = [a[i][0] + (a[i][0] < 0 ? -1 : 1) * e * (i ? 3.4 : 0), a[i][1] + .5 * Math.sin(C(u) * Math.PI) * (i ? 1 : 0), a[i][2] + (i ? .6 : 2.8) * e]; };
      hand.tilt = -.6; sk.sfx('whoosh', { vol: .6 }); const up = steak.pos.slice(), jig = [sx, sz];
      const t = yield k.toss({ node: steak, from: up, to: jig, T: 1.1, H: 2.35, y: 0, r: .52, win: .16, press: true, spins: [2, 0, 0], label: 'SLAM!', onFly: u => { props.forEach((p, i) => out(p, i, u * 2.2)); hand.tilt = L(-.6, .5, C(u)); } });
      hand.tilt = 0; steak.rot = [0, 0, 0];
      if (t.ok) {
        steak.pos = [sx, 0, sz]; const p = [sx, .08, sz]; k.land(t.q === 'perfect' ? 'THUNDER SLAM' : 'Steak Slam', 14, { q: t.q, big: .75, at: [sx, 1, sz] }); k.grade(t.q);
        sk.sfx('sear', { at: p }); sk.fx('sizzle', p, 2.2); sk.fx('smoke', p, 9); sk.fx('sparks', p, 22, '#ffb050'); sk.fx('ring', p, '#ffd9a0'); TF.cam.shake(.35); sk.react('all', 'wow', .8);
        yield k.wait(.34, u => { const v = 1 - u, w = Math.cos(u * 12) * v; steak.scl = [1 + .3 * w, 1 - .5 * w, 1 + .3 * w]; TF.marks.ring(sx, sz, .4 + 1.6 * TF.ease.out(u), { color: '#ffb060', width: .1 * v, alpha: v, glow: 2 }); }); steak.scl = [1, 1, 1];
      } else if (t.why === 'away') {
        /* nobody home: it slaps the steel, skids and leaves */
        k.fail(k.rng() < .5 ? 'The steak has left the building!' : 'Moo-ved the wrong way, chef!', { pen: 9, at: [sx, .2, sz], kind: 'splat' }); sk.react('all', 'laugh', 1); sk.sfx('splat'); const s = k.rng() < .5 ? -1 : 1;
        yield k.wait(.7, u => { steak.pos = [sx + s * 4.6 * TF.ease.in(u), .05 + .3 * Math.abs(Math.sin(u * 9)) * (1 - u), sz + .5 * u]; steak.rot = [0, u * 9 * s, 0]; }); return 'bail';
      } else {
        k.fail(t.why === 'early' ? 'Slapped at thin air!' : 'Belly flop!', { pen: 5, at: [sx, .2, sz] }); k.grade('good'); sk.sfx('splat', { vol: .8 });
        yield k.wait(.4, u => { steak.pos = [sx, .12 * Math.abs(Math.sin(u * 7)) * (1 - u), sz]; steak.rot = [0, 0, .5 * Math.sin(u * 12) * (1 - u)]; }); steak.pos = [sx, 0, sz]; steak.rot = [0, 0, 0];
      }
    } finally { props.forEach(p => p.remove()); steak.scl = [1, 1, 1]; sk.resetHand(); }
  },

  /* FLAMBÉ FLIP */
  *turn(k, d) {
    const x = d.x, z = d.z, hand = TF.hand, node = d.node, food = d.food, sky = k.style === 'sky', st = {}; let bottle = null, heat = 0, next = 0;
    try {
      bottle = k.prop(sk.part(['sauce', 'bottle'], {}, spare('#c8442a', .2, .55, .2))); const bs = TF.opt.leftHand ? 1 : -1, spout = [x + bs * .22, .62, z + .08];
      const place = (v, dt) => { bottle.pos = [x + bs * (.56 - .06 * v), .62 + .05 * v, z + .1]; bottle.rot = [0, 0, bs * (.35 + 1.75 * TF.ease.out(C(v * 3)))]; sk.left([x + bs * .72, .8, z + .3]); if (dt) sk.hold(st, [x - bs * .72, .14, z + .8], dt, 14); };
      let v = 0, drip = 0; place(0);
      const pour = k.hold({ at: [x, .05, z], zone: [.6, .79], speed: 1, r: .6, limit: 3.2, onCharge: c => { v = c; if (!TF.simming && ++drip % 5 === 0) TF.puff({ pos: spout, vel: [-bs * .5, -1.4, 0], size: .035, life: .32, color: '#ffc860', color2: '#ff9a20', shape: 5, grav: 6, glow: 1.4 }); } });
      const p = (yield k.par([pour, sk.loop(dt => { place(v > 0 ? .3 + v : 0, dt); TF.marks.disc(x, z, .3 + .42 * v, { color: '#ffb040', alpha: .5 * C(v * 2), soft: .35, glow: 1.3 }); if (pour.on1 && drip % 40 === 1) sk.sfx('pour', { at: spout, vol: .5 }); return pour.done; })]))[0];
      const wild = p.why === 'late' || p.why === 'over', weak = !p.ok && !wild; k.grade(p.ok ? p.q : 'good');
      if (p.ok) k.say(p.q === 'perfect' ? 'Perfect pour' : 'Nice pour', [x, .9, z], p.q); else k.say(wild ? 'That is a LOT of sauce' : 'Just a splash', [x, .9, z], 'bad');
      const bt = bottle; bottle = null; TF.game.bg((function* () { yield k.slide(bt, [x + bs * 2.4, .6, 2.2], .35, { arc: .5, spin: [0, 0, 1] }); bt.remove(); })());

      /* light it */
      const lit = yield sk.flick({ at: [x, .5, z], r: .62, label: 'Light it!', onTick: (dt, t) => { sk.hold(st, [x - bs * (.62 - .1 * Math.sin(t * 9)), .14, z + .5], dt, 14); TF.marks.disc(x, z, .72, { color: '#ffb040', alpha: .45, soft: .35, glow: 1.3 }); } });
      if (!lit.ok) { k.fail('The sauce went cold waiting.', { pen: 4, at: [x, .3, z] }); }
      else {
        heat = weak ? .7 : wild ? 2.6 : p.q === 'perfect' ? 2.2 : 1.7; hand.tilt = -.4; const at = [x, .1, z];
        sk.fx('sparks', [x - bs * .4, .15, z + .2], 20, '#ffe090'); sk.sfx('fire', { at }); sk.fx('fire', at, { power: heat, radius: .42, dur: 1.5 });
        k.land(weak ? 'Little Flame' : 'Flambé!', weak ? 4 : 12, { q: p.ok ? p.q : 'ok', big: weak ? .1 : .6, at: [x, 1.6, z] }); if (!weak) TF.cam.shake(.25); sk.react('all', weak ? 'laugh' : 'wow', weak ? .5 : 1);
        if (wild) { const g = TF.guests.list.reduce((a, q, i, l) => Math.abs(q.x - x) < Math.abs((l[a] || q).x - x) ? i : a, 0); sk.react(g, 'scorch', 1); k.fail('There go the eyebrows!', { pen: 5, at: TF.guests.mouth(g) }); }
        yield k.wait(.16, (u, dt) => { hand.tilt = -.4 * (1 - u); sk.hold(st, [x - bs * L(.6, .1, u), .1, z + .35], dt, 26); food.scl = [1 + .08 * u, 1 - .2 * u, 1 + .08 * u]; });
      }
      food.scl = [1, 1, 1]; if (lit.ok) sk.sfx('whoosh', { vol: .7 });

      /* flip through the flames */
      const r = yield k.toss({ node, from: [x, 0, z], to: [x, z], y: 0, T: sky ? 1.3 : 1.05, H: sky ? 2.7 : 1.9, r: .52, win: sky ? .135 : .16, press: true, spins: [sky ? 2.5 : 1.5, 0, 0], label: 'Catch!',
        onFly: u => { if (heat && !TF.simming && u > next && u < 1) { next = u + .07; const q = node.pos; TF.puff({ pos: [q[0] + TF.rand(-.2, .2), q[1], q[2] + .1], vel: [TF.rand(-.3, .3), TF.rand(.2, .9), 0], size: .26, size2: .06, life: .42, color: '#ffb040', color2: '#ff3a08', shape: 2, add: true, glow: 2.6 }); } } });
      /* the toss turned the holder; hand that turn over to the steak itself so the cooked side is the one we see */
      node.rot = [0, 0, 0]; node.pos = [x, 0, z]; food.rot[0] = (food.rot[0] + Math.PI) % TAU;
      if (r.ok) { k.grade(r.q); const big = heat > 1; k.land(big ? (sky ? 'Dragon Flip' : 'Fire Flip') : sky ? 'Sky Steak' : 'Steak Flip', (big ? 15 : 7) + (sky ? 6 : 0), { q: r.q, big: big ? .8 : .3, at: [x, 1.3, z] }); sk.fx('sizzle', [x, .06, z], 1.8); sk.fx('sparks', [x, .1, z], 14, '#ff9a40'); sk.sfx('sear', { at: [x, 0, z] }); if (big) sk.react('all', 'cheer', 1); yield k.wait(.2, u => sk.squash(food, u, .4)); }
      else { k.grade(r.why === 'away' ? 'over' : 'good'); k.fail(r.why === 'away' ? 'It landed without you!' : 'Fumbled the hot one!', { pen: 6, at: [x, .3, z], kind: 'splat' }); sk.sfx('splat'); yield k.wait(.35, u => { node.rot[2] = .4 * Math.sin(u * 14) * (1 - u); node.pos[1] = .15 * Math.abs(Math.sin(u * 8)) * (1 - u); }); node.rot = [0, 0, 0]; node.pos[1] = 0; }
    } finally { if (bottle) bottle.remove(); food.scl = [1, 1, 1]; food.sk0 = null; sk.resetHand(); }
  },

  /* CHOP AND SLIDE */
  *serve(k, d) {
    const [sx, sz0] = TF.STAGE, sz = sz0 - .05, hand = TF.hand, steak = d.food, node = d.node, S = 1.42, st = {}, loose = [];
    try {
      const from = node.pos.slice(); sk.sfx('slide');
      yield k.wait(.32, u => { const e = TF.ease.inOut(u); node.pos = TF.arc(from, [sx, 0, sz], .35, e); node.scl = [L(1, S, e), L(1, S, e), L(1, S, e)]; });
      /* swap in the pre-cut steak: same shape while closed up */
      const cubes = sk.part(['steakcubes'], { n: 12, cols: 4, gap: 0 }, spareCubes), list = cubes.pieces; if (cubes.cook) cubes.cook(d.done[0], d.done[1], d); const K = .185 / (cubes.pieces[0].h || .14); cubes.scl = [K, Math.min(K, 1.08), K]; steak.remove(); node.add(cubes); d.food = cubes;
      const X = [...new Set(list.map(p => +p.home[0].toFixed(3)))].sort((a, b) => a - b), Z = [...new Set(list.map(p => +p.home[2].toFixed(3)))].sort((a, b) => a - b), col = p => X.reduce((b, v, i) => Math.abs(v - p.home[0]) < Math.abs(X[b] - p.home[0]) ? i : b, 0), row = p => Z.reduce((b, v, i) => Math.abs(v - p.home[2]) < Math.abs(Z[b] - p.home[2]) ? i : b, 0);
      const nc = X.length > 5 ? 4 : X.length, nr = Z.length > 4 ? 3 : Z.length, cc = list.map((p, i) => X.length > 5 ? i % 4 : col(p)), rr = list.map((p, i) => Z.length > 4 ? Math.floor(i / 4) : row(p));
      const hw = .37 * S + .1, hd = .28 * S + .1, cx = i => ((i + 1) / nc - .5) * .74 * S, cz = i => ((i + 1) / nr - .5) * .56 * S, strokes = [], cutsX = [], cutsZ = [];
      for (let i = 0; i < nc - 1; i++) { const f = i % 2 ? 1 : -1; strokes.push([[sx + cx(i), sz + hd * f], [sx + cx(i), sz - hd * f]]); }
      for (let i = 0; i < nr - 1; i++) { const f = i % 2 ? -1 : 1; strokes.push([[sx + hw * f, sz + cz(i)], [sx - hw * f, sz + cz(i)]]); }
      const gapX = Array(nc).fill(0), gapZ = Array(nr).fill(0), wantX = Array(nc).fill(0), wantZ = Array(nr).fill(0), jump = list.map(() => 9);
      const chop = k.slice({ strokes, bot: sk.botSlice, time: 4.2, tol: .26, y: .2, onCut: i => { const vert = i < nc - 1; if (vert) for (let c = 0; c < nc; c++) wantX[c] += c > i ? .035 : -.035; else for (let c = 0; c < nr; c++) wantZ[c] += c > i - nc + 1 ? .035 : -.035; list.forEach((p, j) => { jump[j] = 0; }); hand.tilt = .7; const m = strokes[i][0].map((v, q) => (v + strokes[i][1][q]) / 2); sk.sfx('chop', { at: [m[0], 0, m[1]], pitch: 1 + i * .07 }); sk.fx('burst', [m[0], .22, m[1]], '#ff8a6a', 8); sk.fx('steam', [m[0], .2, m[1]], 2); TF.cam.punch(.1); } });
      const move = dt => { hand.tilt = TF.damp(hand.tilt, 0, 10, dt); for (let i = 0; i < nc; i++) gapX[i] = TF.damp(gapX[i], wantX[i], 16, dt); for (let i = 0; i < nr; i++) gapZ[i] = TF.damp(gapZ[i], wantZ[i], 16, dt); list.forEach((p, j) => { jump[j] += dt; const u = C(jump[j] / .22 - (j % 3) * .12); p.pos = [p.home[0] + gapX[cc[j]], p.home[1] + .06 * Math.sin(u * Math.PI), p.home[2] + gapZ[rr[j]]]; }); };
      const r = (yield k.par([chop, sk.loop(dt => { move(dt); return chop.done; })]))[0]; k.grade(r.q === 'ok' ? 'good' : r.q);
      if (r.n === strokes.length) { k.land(r.q === 'perfect' ? 'Lightning Cubes' : 'Clean Cubes', 14 * Math.max(.6, r.score), { q: r.q, big: r.q === 'perfect' ? .55 : .25, at: [sx, .9, sz] }); sk.react('all', 'wow', .6); }
      else if (r.n >= 3) k.land('Rough Chop', 6 * r.score, { q: 'ok', at: [sx, .9, sz] }); else { k.fail('That is not a cube. That is a cry for help.', { pen: 6, at: [sx, .4, sz] }); k.grade('over'); }

      /* two portions gather up left and right */
      const mk = s => { const n = TF.node({ pos: [sx + s * .72, 0, sz] }); k.prop(n); loose.push(n); return n; }, por = [mk(-1), mk(1)], half = [[], []]; list.slice().forEach((p, j) => { half[cc[j] < nc / 2 ? 0 : 1].push(p); });
      const goals = half.map((h, s) => h.map((p, j) => { const o = por[s].pos, m = h.length > 4 && j === h.length - 1; return [o[0] + (m ? 0 : (j % 2 - .5) * .19), m ? .15 : 0, o[2] + (m ? 0 : (Math.floor(j / 2) - 1) * .185)]; }));
      half.forEach(h => h.forEach(p => TF.toWorld(p))); const start = half.map(h => h.map(p => p.pos.slice())), size = list[0].scl.slice(); sk.sfx('slide', { vol: .5 });
      yield k.wait(.34, u => { const e = TF.ease.inOut(u); half.forEach((h, s) => h.forEach((p, j) => { p.pos = TF.arc(start[s][j], goals[s][j], .12 + .04 * j, e); p.rot[1] = .5 * Math.sin(j * 5) * e; const z = L(1, 1.2 / size[0], e); p.scl = [size[0] * z, L(size[1], 1.2, e), size[2] * z]; })); });
      half.forEach((h, s) => h.forEach(p => { p.pos = TF.v.sub(p.pos, por[s].pos); por[s].add(p); }));

      /* SHUFFLEBOARD: hold to load, the ghost ring shows where it would stop, let go on the plate */
      const g1 = TF.game.nextGuest(); let g2 = TF.game.nextGuest(); if (g2 === g1) g2 = (g1 + 1) % TF.guests.count(); const gs = TF.guests.plate(g1)[0] <= TF.guests.plate(g2)[0] ? [g1, g2] : [g2, g1];
      if (TF.guests.want) gs.forEach(g => TF.guests.want(g, 'steak'));
      const c = yield k.choice({ text: 'Shuffleboard!', at: [sx, .9, sz], time: 2.2, def: 'one', opts: [{ id: 'both', label: 'Slide both at once', act: 'up', more: true, pay: '+24', risk: 'tiny window' }, { id: 'one', label: 'One at a time', act: 'tap' }] });
      const shot = function* (which, zone, speed, pay, name) {
        const m = (zone[0] + zone[1]) / 2, home = which.map(i => por[i].pos.slice()), pl = which.map(i => TF.guests.plate(gs[i])); let v = 0; const H = home.reduce((a, p) => [a[0] + p[0] / which.length, 0, a[2] + p[2] / which.length], [0, 0, 0]);
        const spot = (j, f) => [L(home[j][0], pl[j][0], f), L(0, pl[j][1], TF.smooth(.8, 1, f)), L(home[j][2], pl[j][2], f)];
        const h = k.hold({ at: [H[0], .05, H[2] + .08], zone, speed, r: which.length > 1 ? 1.05 : .5, limit: 4, onCharge: c2 => { v = c2; } });
        const q = (yield k.par([h, sk.loop(dt => { const f = v / m; which.forEach((i, j) => { por[i].pos = [home[j][0] - (pl[j][0] - home[j][0]) * .06 * v, 0, home[j][2] + .26 * v]; for (let s = 1; s < 9; s++) { const a = spot(j, s / 9), on = s / 9 < f; TF.marks.disc(a[0], a[2], on ? .055 : .035, { color: on ? TF.pal.gold : '#ffffff', alpha: on ? .95 : .35 }); } const P = pl[j]; TF.marks.ring(P[0], P[2], .34, { color: TF.pal.ready, width: .04, y: P[1] + .05 }); if (v > .02) { const a = spot(j, f); TF.marks.ring(a[0], a[2], .27, { color: v >= h.zone[0] && v <= h.zone[1] ? TF.pal.perfect : TF.pal.gold, width: .055, y: a[1] + .06 }); } }); sk.hold(st, [H[0], .1, H[2] + .45 + .26 * v], dt, 24); return h.done; })]))[0];
        /* fly down the steel */
        const f = q.ok ? 1 : q.why === 'late' || q.why === 'over' ? 1.32 : C((q.v || 0) / m, .15, .72), a0 = which.map(i => por[i].pos.slice()); hand.tilt = -.35; sk.sfx('whoosh', { vol: .6 }); sk.sfx('slide');
        yield k.wait(.42, (u, dt) => { const e = 1 - (1 - u) ** 2.6; which.forEach((i, j) => { const b = spot(j, f); if (f > 1) b[1] += .2 * Math.max(0, e - .75) * 4; por[i].pos = TF.v.lerp(a0[j], b, e); por[i].pos[1] = Math.max(0, b[1] * TF.smooth(.55, .9, e)); por[i].scl = [1 + .05 * (1 - u), 1, 1 + .12 * (1 - u)]; por[i].kids.forEach((p, n) => { p.rot[0] = -.25 * (1 - e) + (u > .8 ? .1 * Math.sin((u - .8) * 40 + n) * (1 - u) * 5 : 0); }); if (!TF.simming && Math.random() < .4) TF.puff({ pos: por[i].pos.slice(), vel: [0, .5, .4], size: .06, size2: .3, life: .6, color: '#e8dcd0', alpha: .3, shape: 7 }); }); hand.tilt = -.35 * (1 - u); });
        const out = i => { loose.splice(loose.indexOf(por[i]), 1); };
        if (q.ok) { k.land(name, pay, { q: q.q, big: which.length > 1 ? .75 : q.q === 'perfect' ? .4 : .2, at: [pl[0][0], .9, pl[0][2]] }); sk.sfx('plate'); which.forEach((i, j) => { sk.fx('ring', [pl[j][0], .2, pl[j][2]], TF.pal[q.q]); sk.react(gs[i], q.q === 'perfect' ? 'wow' : 'cheer', .8); out(i); k.plate({ guest: gs[i], node: por[i] }); }); if (which.length > 1) sk.react('all', 'cheer', 1); return; }
        if (f > 1) { k.fail(which.length > 1 ? 'Two laps, two steaks!' : ['Straight into the lap!', 'Overshot! Dinner is on them.'][Math.floor(k.rng() * 2)], { pen: 6, at: pl[0] }); for (let j = 0; j < which.length; j++) { const i = which[j]; sk.react(gs[i], 'dodge', 1); sk.fx('splat', por[i].pos.slice(), '#a04a30'); } sk.react('all', 'laugh', .8); yield k.wait(.35, u => which.forEach((i, j) => { por[i].pos = [por[i].pos[0], L(.25, -.9, u * u), por[i].pos[2] - .01]; por[i].rot[0] = -u * 2; })); which.forEach(i => { por[i].remove(); out(i); }); return; }
        /* short: sulk, then the second hand nudges it home for a partial tip */
        k.fail(q.why === 'slow' ? 'Any day now, chef...' : 'Short! Give it a nudge.', { pen: 4, at: por[which[0]].pos.slice() }); which.forEach(i => sk.react(gs[i], 'gasp', .4));
        const b0 = which.map(i => por[i].pos.slice()); yield k.wait(.45, u => which.forEach((i, j) => { const e = TF.ease.inOut(u); por[i].pos = TF.arc(b0[j], pl[j], .12, e); sk.left([por[i].pos[0], .15, por[i].pos[2] + .35]); })); which.forEach(i => { out(i); k.plate({ guest: gs[i], q: d.q === 'over' ? 'over' : 'good', share: .5, node: por[i] }); });
      };
      if (c === 'both') yield* shot([0, 1], [.66, .8], .95, 24, 'Double Slide');
      else { yield* shot([0], [.6, .82], .95, 8, 'Shuffleboard'); yield k.wait(.12); yield* shot([1], [.63, .81], 1.1, 11, 'Dead Stop'); }
    } finally { loose.forEach(n => n.remove()); node.scl = [1, 1, 1]; sk.resetHand(); if (TF.guests.want) for (let i = 0; i < TF.guests.count(); i++) TF.guests.want(i, null); }
  }
});
})();

