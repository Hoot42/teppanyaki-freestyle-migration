/* TeppanYaki: Freestyle — SHRIMP routine.
   prep:  a row skids in -> one zigzag slash takes the tails off -> flick a tail into your own hat -> dare a second into the coat pocket
   turn:  the Wave: the row pops up one after another, tap each as it peaks
   serve: throw them into hungry mouths, one by one, harder every time; stop whenever you like and plate the rest
   TF.sk holds small helpers and spare models shared with the steak routine (63). */
(() => {
'use strict';
const TF = window.TF, G = TF.geo, TAU = Math.PI * 2, C = TF.clamp, L = TF.lerp;
const N = 5;                                                         // shrimp per order
const HOME = [0, 1, 2, 3, 4].map(i => [(i - 2) * .215, i % 2 ? .05 : -.04]);   // how they huddle while cooking
const ORD = i => TF.opt.leftHand ? i : N - 1 - i;                      // work towards the free side so the arm never hides what comes next
const ROW = i => (i - (N - 1) / 2) * .52;                            // x offset when lined up for a trick

/* ======================================================= shared helpers */
const sk = TF.sk = {
  sfx(name, o) { if (TF.audio && TF.audio.sfx && !TF.simming) TF.audio.sfx(name, o); },
  fx(name, ...a) { if (TF.fx && TF.fx[name] && !TF.simming) TF.fx[name](...a); },
  react(i, kind, s = 1) { if (TF.guests.react) TF.guests.react(i, kind, s); },
  /* model from the food module when it has one, else our spare */
  part(kinds, o, spare) { for (const kind of [].concat(kinds)) if (TF.food && TF.food.kinds && TF.food.kinds.includes(kind)) { try { const n = TF.food.make(kind, o || {}); if (n) return n; } catch (e) { TF.err(e, 'sk.part ' + kind); } } return spare(o || {}); },
  /* put the spatula somewhere for this step (call every step; the pointer takes it back afterwards) */
  hold(st, to, dt, rate = 22) { const h = TF.hand; st.p = st.p || h.pos.slice(); for (let i = 0; i < 3; i++) { st.p[i] = TF.damp(st.p[i], to[i], rate, dt); h.pos[i] = st.p[i]; } h.anchor.pos = [st.p[0], st.p[1] + .02, st.p[2]]; },
  left(p) { TF.hand2.target = p; TF.hand2.t = .08; },
  resetHand() { const h = TF.hand; h.tilt = 0; h.twirl = 0; h.lift = 0; h.hidden = false; },
  /* squash and stretch around a base scale: u 0..1 */
  squash(n, u, amt = .35) { const s = n.sk0 || (n.sk0 = n.scl.slice()), k = u >= 1 ? 0 : amt * Math.cos(u * 11) * (1 - u) * (1 - u); n.scl = [s[0] * (1 + k * .6), s[1] * (1 - k), s[2] * (1 + k * .6)]; }
};
/* run fn(dt, t) every step until it returns true */
class Loop extends TF.Verb { update(dt) { this.t += dt; if (this.fn(dt, this.t)) this.finish(true); } }
sk.loop = fn => new Loop({ fn });
/* any flick (or a tap) sets it off. {at, r, time, label} */
class Flick extends TF.Verb {
  start() { this.time = (this.time || 2.4) * TF.game.D().ring; TF.game.setPrompt({ opts: [{ id: 'go', label: this.label || 'Flick!', act: 'up' }], at: this.at, text: '', verb: this }); }
  update(dt) { this.t += dt; const a = this.at, u = (this.t * 1.7) % 1; TF.marks.ring(a[0], a[2], this.r || .5, { color: TF.pal.trick, arc: C(1 - this.t / this.time), width: .05 }); for (let i = 0; i < 3; i++) TF.marks.arrow(a[0], a[2] + .3 - (u + i * .28) % .84, -Math.PI / 2, .13, { color: TF.pal.gold, alpha: .9 - .3 * i }); if (this.onTick) this.onTick(dt, this.t); if (this.t > this.time) this.finish({ ok: false, why: 'slow' }); }
  on(ty) { if ((ty === 'flick' || ty === 'tap') && this.t > .06) this.finish({ ok: true, q: this.t < .55 ? 'perfect' : 'good', t: this.t }); }
  finish(r) { super.finish(r === 'go' ? { ok: true, q: 'good', t: this.t } : r); }
  bot(b) { if (this.t > .14 + b.lag && !this.bd) { this.bd = 1; b.act('up'); } }
  end() { TF.game.setPrompt(null); }
}
sk.flick = o => new Flick(o);
/* aimed throw that can be called off: {aim:{...aim options}, stop:{label, text, pay, risk}|null, tick(dt, verb)} -> aim result or {stop:true} */
class Throw extends TF.Verb {
  grab(x, y) { return this.a.grab(x, y); }
  start() { const a = this.a = TF.verbs.aim(this.aim); a.start(); if (this.stop) { const me = this; TF.game.setPrompt({ opts: [{ id: 'throw', label: this.stop.go || 'Throw', act: 'tap', more: true, pay: this.stop.pay, risk: this.stop.risk }, { id: 'stop', label: this.stop.label, act: 'bail' }], text: this.stop.text || '', at: null, verb: { get done() { return me.done || !!a.fl; }, finish(id) { if (id === 'stop') me.finish({ stop: true }); } } }); } }
  update(dt) { this.t += dt; if (this.tick) this.tick(dt, this); this.a.update(dt); if (this.a.done) this.finish(this.a.result); }
  on(ty, d) { if (this.stop && !this.a.fl && (ty === 'bail' || (ty === 'flick' && d.src === 'key' && d.dir === 'down'))) { this.finish({ stop: true }); return; } const f = this.a.fl; this.a.on(ty, d); if (!f && this.a.fl) { TF.game.setPrompt(null); if (this.onThrow) this.onThrow(this.a.fl); } }
  bot(b, dt) { if (this.stop && this.bs === undefined) this.bs = b.choose ? b.choose([{ id: 'throw', act: 'tap', more: true }, { id: 'stop', act: 'down' }]).id === 'stop' : false; if (this.bs) { if (this.t > .15 + b.lag && !this.bd) { this.bd = 1; b.act('bail'); } } else this.a.bot(b, dt); }
  end() { TF.game.reticles = null; TF.game.setPrompt(null); }
}
sk.throwOr = o => new Throw(o);

/* the practice partner's knife work, aiming at the verb's own tolerance (the shared one can stop just short of small cuts) */
sk.botSlice = function (b, dt) { const i = this.next(); if (i < 0) return; const [a, c] = this.strokes[i], I = TF.input, at = p => Math.hypot(I.g[0] - p[0], I.g[2] - p[1]) < this.tol * .85, go = p => { const sp = 3 + 7 * b.skill; if (b.off && b.offT - b.t > .3) b.offT = b.t + .3; b.goto([p[0], .06, p[1]], dt, sp); }; if (this.bi !== i) { this.bi = i; this.bs = 0; this.bn = this.t; } if (this.t < this.bn + b.lag * .3) return; if (this.bs === 0) { go(a); if (at(a)) { this.bs = 1; if (!I.down) b.down(); } } else { go(c); if (this.t - this.bn > 1.2) { this.bs = 0; this.bn = this.t; } } };

/* ======================================================= props */
const blob = (color, w, h, l) => { const n = TF.node({ geo: G.sphere(.5, 14, 8).scale(w, h, l).move(0, h / 2, 0), mat: TF.mat({ color, rough: .4, sss: .4 }) }); n.cook = () => { }; return n; };
/* five separate shrimp under one node (food module's shrimprow) */
const spareRow = () => { const n = TF.node(); n.pieces = Array.from({ length: N }, () => { const p = blob('#f0a088', .34, .15, .2); p.tail = blob('#e06038', .12, .05, .1); p.tail.pos = [.2, 0, 0]; p.add(p.tail); n.add(p); return p; }); n.cook = () => { }; return n; };
sk.makeHat = () => { const n = sk.part(['chefhat'], {}, () => blob('#f4efe6', .6, .5, .6)), h = TF.node({ name: 'catchhat', kids: [n] }); n.rot = [Math.PI, 0, 0]; return h; };
/* the pocket: a square of chef's coat with a stitched, gaping patch pocket */
let pocketC = null;
const makePocket = () => { if (!pocketC) { const cloth = TF.mat({ color: '#f3ede2', rough: .9, rim: .35 }), trim = TF.mat({ color: '#b3202a', rough: .6 }), dark = TF.mat({ color: '#2a1c1c', rough: 1 }), brass = TF.mat({ color: '#e8b04a', metal: 1, rough: .25 }), r = TF.node();
    r.add(TF.node({ geo: G.box(.86, .92, .07, .035), mat: cloth }), TF.node({ geo: G.box(.6, .5, .1, .045).warp(p => [p[0], p[1], p[2] + (p[1] > .1 ? .05 * (1 - (p[0] / .3) ** 2) : 0)]), mat: cloth, pos: [0, -.12, .06] }), TF.node({ geo: G.box(.6, .07, .115, .02), mat: trim, pos: [0, .12, .085] }), TF.node({ geo: G.sphere(.23, 20, 8).scale(1, .13, .34), mat: dark, pos: [0, .157, .1] }));
    for (const x of [-.34, .34]) r.add(TF.node({ geo: G.sphere(.035, 10, 8), mat: brass, pos: [x, .36, .05] })); pocketC = TF.bake(r); }
  const n = TF.node({ name: 'pocket' }); pocketC.kids.forEach(q => n.add(TF.node({ geo: q.geo, mat: q.mat }))); return n; };
let wigC = null;
const makeWig = () => { if (!wigC) wigC = { geo: G.sphere(.24, 22, 12).warp(p => { const a = Math.atan2(p[2], p[0]); return [p[0] * (1 + .06 * Math.sin(a * 11)), Math.max(-.03, p[1] * .55) + .02 * Math.sin(p[0] * 40 + p[2] * 22), p[2]]; }), mat: TF.mat({ color: '#5a3216', rough: .55, coat: .25, rim: .4 }) }; return TF.node({ name: 'wig', geo: wigC.geo, mat: wigC.mat }); };
/* take a tail off; the loose tail keeps its place in the world */
const pullTail = p => TF.toWorld(p.tail);

/* ======================================================= funny misses */
/* sends a thrown shrimp on its comic way. why: 'closed' | 'wide' | 'slow'. Runs in the background */
const mishap = (k, node, guest, why, from) => {
  const m = guest === undefined ? [0, .9, -2.6] : TF.guests.mouth(guest), pl = guest === undefined ? [0, .06, -2] : TF.guests.plate(guest), r = k.rng(), side = r < .5 ? -1 : 1;
  const gone = () => node.remove(); k.prop(node);
  if (why === 'slow') { TF.game.bg((function* () { yield k.slide(node, [node.pos[0] + .5, .05, 1.7], .5, { arc: .5, spin: [1, .5, 0] }); gone(); })()); return 'It got bored and slid off!'; }
  if (why === 'closed' || r < .34) { TF.game.bg((function* () { node.pos = [m[0], m[1] + .32, m[2] + .1]; sk.react(guest, 'dodge', 1); sk.sfx('splat', { at: node.pos, vol: .7 }); sk.fx('splat', node.pos.slice(), '#ffb8a0'); const s = node.scl.slice(); yield k.wait(.34, u => { node.scl = [s[0] * 1.2, s[1] * L(.35, .7, u), s[2] * 1.2]; node.pos[1] = m[1] + .32 - .1 * u; }); node.scl = s; yield k.slide(node, [m[0] + side * .3, .1, pl[2] + .25], .5, { arc: .55, spin: [2, 0, 1] }); yield k.wait(.5); yield k.wait(.2, u => { node.scl = s.map(v => v * (1 - u)); }); gone(); })()); return why === 'closed' ? k.rng() < .5 ? 'Boop! Mouth was shut.' : 'Shrimp to the nose!' : 'Right off the forehead!'; }
  if (r < .67) { const c = [pl[0] + side * .42, .22, pl[2] + .05]; TF.game.bg((function* () { yield k.slide(node, c, .32, { arc: .5, spin: [1, 0, 1] }); sk.fx('splat', c, '#6fd0ff'); sk.sfx('pour', { at: c }); sk.react(guest, 'laugh', .8); const s = node.scl.slice(); yield k.wait(.9, u => { node.pos[1] = c[1] + .06 * Math.sin(u * 14) * (1 - u); node.rot[2] = .5 * Math.sin(u * 9); node.scl = u > .85 ? s.map(v => v * (1 - u) / .15) : s; }); gone(); })()); return 'Plop! Straight into a drink!'; }
  /* somebody's hairpiece takes flight */
  TF.game.bg((function* () { const w = k.prop(makeWig()); w.pos = [m[0], m[1] + .5, m[2]]; try { node.pos = [m[0], m[1] + .62, m[2]]; sk.react(guest, 'gasp', 1); sk.react('all', 'laugh', .8); sk.sfx('whistle', { at: w.pos, vol: .5 }); node.pos = [0, .13, 0]; w.add(node); yield k.slide(w, [m[0] + side * 1.1, .06, -1.35], .85, { arc: 1.3, spin: [0, 1.5, side] }); w.rot = [0, w.rot[1], 0]; yield k.wait(1.1, u => { w.pos[0] += side * .003 * Math.sin(u * 30); w.pos[1] = .05 + .05 * Math.abs(Math.sin(u * 13)); }); yield k.wait(.2, u => { w.scl = [1 - u, 1 - u, 1 - u]; }); } finally { w.remove(); node.remove(); } })());
  return 'That was a toupee!'; };

/* ======================================================= the routine */
TF.routine({
  id: 'shrimp', name: 'Shrimp', jp: '海老', blurb: 'Tails in your hat, then dinner straight into their mouths.', ringR: .56,
  cook: [{ side: 6, win: 3.5, late: 2.5 }, { side: 5, win: 3.5, late: 2.5 }],

  make(d) {
    const box = sk.part(['shrimprow'], { n: N }, spareRow), list = box.pieces;
    list.forEach((h, i) => { h.pos = [ROW(i), 0, 0]; h.scl = [1.18, 1.18, 1.18]; h.yaw = h.rot[1]; h.rot[1] = h.yaw + (i % 2 ? .22 : -.22); });
    d.node.add(box); d.food = box; d.data.list = list;
  },

  /* they get lively when they are done: a visual cue besides the ring */
  tick(d) { const t = d.t, D = d.data; if (t > .36 && !D['siz' + d.stage]) { D['siz' + d.stage] = 1; sk.fx('sizzle', [d.x, .06, d.z], 1); sk.fx('steam', [d.x, .15, d.z], 3); sk.sfx('sizzle', { at: [d.x, 0, d.z] }); } const s = TF.game.cookState(d); D.list.forEach((h, i) => { h.pos[1] = s.ph === 'ready' || s.ph === 'late' ? Math.max(0, Math.sin(t * (s.ph === 'late' ? 17 : 11) - i * 1.3)) * .06 : 0; }); },

  *prep(k, d) {
    const { list } = d.data, sx = TF.STAGE[0], sz = TF.STAGE[1], hand = TF.hand, loose = [], tails = [], st = {};
    d.node.pos = [sx, 0, sz]; let hat = null, pocket = null;
    const tidy = n => { if (n) n.remove(); };
    try {
      /* the row skids in behind the spatula */
      sk.sfx('slide'); list.forEach((h, i) => { h.pos = [-4.6, 0, 0]; });
      yield k.wait(.62, (u, dt) => { list.forEach((h, i) => { const v = C((u - (N - 1 - i) * .06) / .72), e = TF.ease.back(v); h.pos[0] = L(-4.6 + ROW(i), ROW(i), e); h.pos[1] = v >= 1 ? 0 : .05 * Math.abs(Math.sin(v * 9)); h.rot[2] = (1 - v) * .5; }); sk.hold(st, [C(list[0].pos[0] - .35, -3, 3), .1, sz], dt, 30); });
      list.forEach(h => { h.pos[1] = 0; h.rot[2] = 0; });

      /* TAILS OFF: a zigzag slash down the row; each cut pops a tail loose */
      const order = list.map((_, i) => ORD(i)), dir = TF.opt.leftHand ? 1 : -1, zz = order.map((q, i) => { const h = list[q], t = h.tail.worldPos(), x = L(sx + ROW(q), t[0], .8), z = L(sz, t[2], .8), s = i % 2 ? 1 : -1; return [[x - .23 * dir, z + .21 * s], [x + .23 * dir, z - .21 * s]]; });
      const pops = list.map(() => null);
      const cutter = k.slice({ strokes: zz, bot: sk.botSlice, time: 3.7, tol: .25, onCut: n => { const i = order[n], t = pullTail(list[i]); k.prop(t); loose.push(t); tails.push(t); pops[i] = { t: 0, n: t, a: t.pos.slice(), r: t.rot.slice() }; sk.fx('burst', [t.pos[0], .12, t.pos[2]], '#ffd9c8', 7); sk.sfx('slice', { at: t.pos, pitch: 1 + n * .09 }); hand.tilt = .5; } });
      const hop = dt => { hand.tilt = TF.damp(hand.tilt, 0, 12, dt); pops.forEach((p, i) => { if (!p) return; p.t += dt; const u = C(p.t / .42); if (!p.lock) { p.n.pos = [p.a[0], .05 + .55 * 4 * u * (1 - u), p.a[2] + .2 * u]; p.n.rot = [p.r[0] + TAU * u, p.r[1], p.r[2]]; } sk.squash(list[i], u, .3); }); };
      const r = (yield k.par([cutter, sk.loop(dt => { hop(dt); return cutter.done; })]))[0];
      k.grade(r.q === 'ok' ? 'good' : r.q);
      if (r.n === N) k.land(r.q === 'perfect' ? 'One-Slash Tails' : 'Tails Off', 9 * Math.max(.5, r.score), { q: r.q, at: [sx, .7, sz] });
      else if (r.n) k.land('Tails Off', 4 * r.score, { q: 'ok', at: [sx, .7, sz], quiet: true });
      if (r.n < 2) { k.fail('They kept their tails. And their dignity.', { pen: 4 }); }
      yield k.wait(.36, (u, dt) => hop(dt));

      /* THE HAT GAG */
      if (loose.length) {
        const c = yield k.choice({ text: 'Tail trick?', at: [sx, .8, sz], time: 2.6, def: 'cook', opts: [{ id: 'hat', label: 'Tail in the hat', act: 'up', more: true, pay: '+10', risk: 'drop it' }, { id: 'cook', label: 'Just cook', act: 'tap' }] });
        if (c === 'hat') {
          const tail = loose.pop(), p = pops.find(q => q && q.n === tail); if (p) p.lock = 1;
          hat = k.prop(sk.makeHat()); hat.scl = [1.15, 1.15, 1.15]; const hs = hat.scl.slice(), hy = .1; hat.pos = [hand.pos[0], 1.6, 1.8]; hand.hidden = true;
          let hu = 0; const wear = (dt, sq = 0) => { hu = Math.min(1, hu + dt * 5); const hp = hand.pos; hat.pos = [hp[0], L(1.6, hy, TF.ease.out(hu)), L(1.8, hp[2], TF.ease.out(hu))]; hat.rot = [.38 - hand.vel[2] * .03, 0, -hand.vel[0] * .04]; hat.scl = [hs[0] * (1 + sq * .5), hs[1] * (1 - sq), hs[2] * (1 + sq * .5)]; };
          sk.sfx('flip'); sk.react('all', 'gasp', .5);
          const toss = k.toss({ node: tail, from: [tail.pos[0], .1, tail.pos[2]], to: TF.landing(tail.pos[0], tail.pos[2], 1.35, { maxX: 2.1, minZ: .15 }), T: 1.15, H: 2.1, y: .34, r: .35, spins: [3, 1, 0], label: 'Hat!' });
          const h = (yield k.par([toss, sk.loop(dt => { wear(dt); return toss.done; })]))[0];
          if (h.ok) {
            tail.remove(); k.land('Tail in the Hat', 11, { q: h.q, big: .5, at: [h.pos[0], .9, h.pos[2]] }); sk.fx('ring', [h.pos[0], .45, h.pos[2]], TF.pal.gold); sk.react('all', 'laugh', .8);
            yield k.wait(.3, (u, dt) => wear(dt, .45 * Math.cos(u * 9) * (1 - u)));
            /* push it: the pocket */
            if (loose.length) {
              const c2 = yield k.choice({ text: 'Another?', at: [sx, .8, sz], time: 2.2, def: 'cook', opts: [{ id: 'pocket', label: 'Tail in the pocket', act: 'up', more: true, pay: '+17', risk: 'small pocket' }, { id: 'cook', label: 'Take the bow', act: 'tap' }] });
              hand.hidden = false; const hh = hat; TF.game.bg((function* () { yield k.slide(hh, [0, 2.6, 4.2], .35, { arc: .5 }); hh.remove(); })()); hat = null;
              if (c2 === 'pocket') {
                const t2 = loose.pop(), p2 = pops.find(q => q && q.n === t2); if (p2) p2.lock = 1;
                pocket = k.prop(makePocket()); const side = t2.pos[0] > 0 ? -1 : 1; let pt = 0; st.p = null; const place = dt => { pt += dt; const e = TF.ease.back(C(pt / .35)); pocket.pos = [side * (1.5 + .34 * Math.sin(pt * 1.9)), L(-.9, .5, e), .1]; pocket.rot = [-.22, -side * .16, .07 * Math.sin(pt * 4.2)]; };
                place(0); const a = yield sk.throwOr({ aim: { node: t2, T: .7, H: 1.3, time: 3.6, targets: () => [{ id: 'pocket', pos: [pocket.pos[0], pocket.pos[1] + .18, pocket.pos[2] + .12], r: .165 }] }, tick: dt => { place(dt); sk.hold(st, [C(TF.input.g[0] * .4, -1, 1), .34, .85], dt, 14); } });
                if (a.ok) { t2.remove(); k.land('Pocket Shot', 17, { q: a.q, big: .65, at: [pocket.pos[0], 1.1, .2] }); sk.fx('burst', [pocket.pos[0], .75, .3], '#ffd070', 16); sk.react('all', 'cheer', 1); yield k.wait(.4, (u, dt) => { place(dt); pocket.scl = [1 + .15 * Math.sin(u * 12) * (1 - u), 1 - .15 * Math.sin(u * 12) * (1 - u), 1]; }); }
                else { k.fail(a.why === 'slow' ? 'The pocket got away!' : 'Down the trouser leg!', { pen: 6, at: t2.pos.slice() }); sk.react('all', 'laugh', 1); yield k.par([sk.loop((dt, t) => { place(dt); return t > .45; }), k.slide(t2, [t2.pos[0] + .3, .04, .95], .4, { arc: .35, spin: [1, 1, 0] })]); t2.remove(); }
                const pk = pocket; pocket = null; TF.game.bg((function* () { yield k.slide(pk, [pk.pos[0] * 1.3, -1.2, .6], .25); pk.remove(); })());
              }
            }
          } else {
            const g = Math.floor(k.rng() * TF.guests.count()), gp = TF.guests.mouth(g); k.fail(k.rng() < .5 ? 'Tail on somebody\'s head!' : 'The hat was over there, chef!', { pen: 6, at: h.pos.slice() });
            yield k.par([k.slide(tail, [gp[0], gp[1] + .42, gp[2]], .5, { arc: 1, spin: [2, 0, 1] }), sk.loop((dt, t) => { wear(dt); return t > .5; })]);
            sk.react(g, 'dodge', .7); sk.react('all', 'laugh', .8); loose.push(tail);
          }
        }
      }
      sk.resetHand(); if (hat) { const h2 = hat; hat = null; TF.game.bg((function* () { yield k.slide(h2, [0, 2.6, 4.2], .3, { arc: .4 }); h2.remove(); })()); }

      /* huddle up for the grill, sweeping any left-over tails away */
      const a = list.map(h => h.pos.slice()), la = loose.map(t => t.pos.slice()); st.p = null;
      yield k.wait(.28, (u, dt) => { const e = TF.ease.inOut(u); list.forEach((h, i) => { h.pos = [L(a[i][0], HOME[i][0], e), .25 * Math.sin(u * Math.PI), L(a[i][2], HOME[i][1], e)]; }); loose.forEach((t, i) => { t.pos = [L(la[i][0], la[i][0] + 1.6, e), .05 + .3 * Math.sin(u * Math.PI), L(la[i][2], 1.9, e)]; }); });
      list.forEach((h, i) => { h.pos = [HOME[i][0], 0, HOME[i][1]]; if (h.sk0) h.scl = h.sk0.slice(); });
    } finally { tails.forEach(tidy); tidy(hat); tidy(pocket); sk.resetHand(); }
  },

  /* THE WAVE: they hop up one after another; tap each one at the top */
  *turn(k, d) {
    const { list } = d.data, sky = k.style === 'sky', hop = sky ? 1.25 : .8, gap = sky ? .27 : .32, hand = TF.hand, st = {}, cx = C(d.x, TF.fxd(-1.5), TF.fxd(1.5)), cz = .25;
    const from = d.node.pos.slice(), a = list.map(h => h.pos.slice()), base = list.map(h => h.rot[0]);
    try {
      yield k.wait(.34, (u, dt) => { const e = TF.ease.out(u); d.node.pos = [L(from[0], cx, e), 0, L(from[2], cz, e)]; list.forEach((h, i) => { h.pos = [L(a[i][0], ROW(i), e), .3 * Math.sin(u * Math.PI), L(a[i][2], 0, e)]; }); sk.hold(st, [cx + ROW(ORD(0)), .09, cz + .4], dt); });
      const flip = list.map(() => null), beats = list.map((_, i) => .5 + i * gap);
      const rv = k.rhythm({ beats, at: list.map((_, i) => [cx + ROW(ORD(i)), cz]), win: .105, r: .25,
        onHit: (n, q) => { const i = ORD(n); flip[i] = { t: 0, ok: true, q }; const p = [cx + ROW(i), .4, cz]; sk.sfx('flip', { at: p, pitch: 1 + n * .12 }); sk.fx(q === 'perfect' ? 'sparks' : 'steam', p, q === 'perfect' ? 9 : 2); hand.tilt = -.32; },
        onMiss: n => { const i = ORD(n); flip[i] = { t: 0, ok: false }; sk.sfx('splat', { vol: .4, pitch: 1.3 }); k.say('flop', [cx + ROW(i), .5, cz], 'bad'); } });
      const land = .36, res = yield k.par([rv, sk.loop(dt => { let all = true; const t = rv.t, B = rv.beats; hand.tilt = TF.damp(hand.tilt, 0, 14, dt);
        list.forEach((h, i) => { const f = flip[i], pre = C((t - B[ORD(i)] + .3) / .3); if (f) { f.t += dt; const u = C(f.t / land), y0 = .28; h.pos[1] = f.ok ? L(y0, 0, u) + hop * 4 * u * (1 - u) : L(y0, 0, C(u * 2)); h.rot[0] = base[i] + Math.PI * (f.ok ? (q => q === 'perfect' ? 3 : 1)(f.q) * TF.ease.out(u) : u); if (u >= 1) { h.pos[1] = 0; h.rot[0] = base[i] + Math.PI; f.s = (f.s || 0) + dt * 3; sk.squash(h, C(f.s), .4); if (!f.d) { f.d = 1; sk.fx('steam', [cx + ROW(i), .08, cz], 1); } if (f.s < 1) all = false; } else all = false; } else { all = false; h.pos[1] = .28 * TF.ease.out(pre) - (pre > 0 && pre < .3 ? .03 : 0); } });
        const n = ORD(Math.min(N - 1, rv.i)); sk.hold(st, [cx + ROW(n), .09, cz + .26], dt, 26); return rv.done && all; })]);
      const r = res[0]; k.grade(r.q === 'ok' ? 'good' : r.q);
      if (r.hits === N) k.land(sky ? 'Tidal Wave' : 'Shrimp Wave', (sky ? 17 : 12) * (r.q === 'perfect' ? 1 : .85), { q: r.q, big: sky ? .6 : .4, at: [cx, 1, cz] });
      else if (r.ok) k.land('Choppy Wave', 6 * r.score, { q: 'ok', at: [cx, .9, cz] });
      else k.fail('That was not a wave. That was a puddle.', { pen: 5, at: [cx, .4, cz] });
      if (r.hits === N) sk.react('all', 'wow', .7);
    } finally {
      list.forEach((h, i) => { h.pos = [HOME[i][0], 0, HOME[i][1]]; h.rot[0] = base[i] + Math.PI; if (h.sk0) h.scl = h.sk0.slice(); }); sk.resetHand(); d.data.siz1 = 0;
    }
  },

  /* MOUTH SERVICE */
  *serve(k, d) {
    const { list } = d.data, left = list.slice(), hand = TF.hand, fed = new Set(), n = TF.guests.count(), st = {}; let caught = 0, share = 0, cur = null, rel = null;
    const steps = [{ name: 'Open Wide', pay: 5, r: .2, T: .5, H: .55 }, { name: 'Two for Two', pay: 7, r: .185, T: .54, H: .7 }, { name: 'Three Course Throw', pay: 10, r: .175, T: .58, H: .95 }, { name: 'Behind the Back', pay: 15, r: .165, T: .62, H: 1.2, back: true }, { name: 'No-Look Finish', pay: 22, r: .16, T: .68, H: 1.55, back: true, blind: true }];
    const want = on => { if (TF.guests.want) for (let i = 0; i < n; i++) TF.guests.want(i, on && !fed.has(i) ? 'shrimp' : null); };
    /* the ring under each mouth: only guests who have not had one yet, unless everyone has */
    /* a mouth that was wide open when you let go stays open for it; otherwise it is down to where it is on arrival */
    const open = i => { const o = TF.guests.mouthOpen ? TF.guests.mouthOpen(i) : 1; return rel && rel.id === i ? Math.max(o, rel.o) : o; };
    const targets = s => () => { const o = []; for (let i = 0; i < n; i++) if (!fed.has(i) || fed.size >= n) o.push({ id: i, pos: TF.guests.mouth(i), r: s.r, open: open(i) }); return o; };
    const wind = dt => { const I = TF.input; sk.hold(st, [C(I.g[0] * .55, -1.9, 1.9), .42, .8], dt, 16); hand.twirl = 0; hand.tilt = .12 * Math.sin(TF.game.S.t * 6); };
    try {
      want(true);
      for (let i = 0; i < N; i++) {
        const s = steps[i], h = left.pop(); cur = h; rel = null; TF.toWorld(h); const a = h.pos.slice(), s0 = h.scl.slice(), nice = i < 1;
        /* scoop it up; the fancy ones go round the back first */
        yield k.wait(s.back ? .52 : .2, (u, dt) => { wind(dt); const hp = hand.pos; if (s.back) { const e = TF.ease.inOut(u); hand.twirl = TAU * e; const w = TAU * e; h.pos = [L(a[0], hp[0], C(u * 3)) + Math.sin(w) * 1.05, L(a[1], hp[1] + .12, C(u * 3)) + .35 * Math.sin(e * Math.PI), L(a[2], hp[2], C(u * 3)) + (1 - Math.cos(w)) * .75]; } else h.pos = TF.arc(a, [hp[0], hp[1] + .12, hp[2]], .5, TF.ease.out(u)); h.rot[0] += dt * 12; });
        if (s.back) sk.sfx('whoosh', { vol: .6 });
        const r = yield sk.throwOr({ tick: dt => wind(dt), onThrow: f => { const o = open(f.id); rel = { id: f.id, o: o > .6 ? .6 : 0 }; hand.tilt = -.9; sk.sfx('toss'); }, aim: { node: h, T: s.T, H: s.H, time: s.back ? 3 : 3.6, targets: targets(s) }, stop: nice ? null : { label: 'Plate the rest', go: s.name, pay: '+' + s.pay, risk: s.blind ? 'sky-high' : s.back ? 'behind you!' : 'miss and it ends' } });
        if (r.stop) { left.push(h); cur = null; break; }
        if (r.ok) {
          caught++; fed.add(r.id); const m = r.pos; k.prop(h); cur = null;
          sk.react(r.id, 'catch', 1); if (TF.guests.want) TF.guests.want(r.id, null);
          k.land(s.name, s.pay, { q: r.q, big: i > 2 ? .7 : i === 2 ? .4 : .2, at: [m[0], m[1] + .75, m[2]] }); sk.fx('ring', m.slice(), r.q === 'perfect' ? TF.pal.perfect : TF.pal.good); share += .2; k.plate({ guest: r.id, share: .2 });
          TF.game.bg((function* () { try { yield k.wait(.16, u => { h.scl = s0.map(v => v * (1 - u)); h.pos[2] = m[2] - .1 * u; }); } finally { h.remove(); } yield k.wait(.12); sk.react(r.id, 'eat', 1); })());
          if (i > 2) { sk.fx('confetti', [m[0], 1.6, m[2] + .4], 24); sk.react('all', 'cheer', 1); }
          yield k.wait(.1, (u, dt) => wind(dt));
        } else {
          TF.toWorld(h); cur = null; const line = mishap(k, h, r.id, r.why, r.pos); k.fail(line, { pen: 5 + i, at: h.pos.slice(), kind: r.why }); share += .2; yield k.wait(.4, (u, dt) => wind(dt)); break;
        }
      }
      want(false);
      if (caught === N) { k.say('FULL HOUSE!', [0, 1.7, -2], 'perfect'); sk.react('all', 'clap', 1); }
      /* whatever is left goes on a plate the honest way */
      if (left.length) { const g = TF.game.nextGuest(), p = TF.guests.plate(g), a = left.map(h => { TF.toWorld(h); return h.pos.slice(); }), dish = TF.node({ pos: p.slice() }); sk.sfx('slide');
        yield k.wait(.5, u => left.forEach((h, i) => { const v = TF.ease.inOut(C((u - i * .07) / .72)), w = TAU * i / left.length; h.pos = TF.arc(a[i], [p[0] + Math.cos(w) * .14 * (left.length > 1 ? 1 : 0), p[1] + .08, p[2] + Math.sin(w) * .12 * (left.length > 1 ? 1 : 0)], .55, v); h.rot[1] += .04; }));
        k.prop(dish); left.forEach(h => { h.pos = TF.v.sub(h.pos, dish.pos); dish.add(h); }); k.plate({ guest: g, share: Math.max(.2, 1 - share), node: dish }); left.length = 0; }
    } finally { want(false); if (cur) cur.remove(); left.forEach(h => h.remove()); sk.resetHand(); }
  }
});
})();

