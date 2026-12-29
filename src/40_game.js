/* TeppanYaki: Freestyle — the rules: shift clock, audience meter, tips, staleness, combos, dishes on the grill, focus, results. */
(() => {
'use strict';
const TF = window.TF, C = TF.clamp, I = TF.input;
const TUNE = TF.TUNE = {
  dur: 90, opener: 9, mains: 70, dessertAt: 60, fee: 40, meter0: 40,
  drain: 1.2, drainUp: 2.0,            // audience lost per second: base + this much more at a full meter
  tip: .55,                            // dollars per second at a full meter
  plate: { perfect: 1, good: .6, over: .2 }, plateMeter: { perfect: 6, good: 3.5, over: -2 },
  burn: 16, burnDrain: 3, fail: 8, early: 2,
  staleUse: 1, staleOther: .25, staleTime: .03, staleSlope: .4,
  comboStep: .1, comboCap: 1.6, comboTime: 5.5, perfect: 1.25,
  kiaiNeed: 100, kiaiRate: .6, kiaiDur: 6, kiaiSlow: .55, kiaiPay: 2,
  stride: { base: 3, fade: .2, floor: .2 }
};
const DIFFS = TF.DIFFS = {
  easy: { name: 'Easy', jp: '初', gain: 1.3, pen: .5, food: 1.5, cook: 1.25, ring: 1.3, draw: 1.35, win: 1.3, pay: .85, note: 'Slower grill, wider timing, half penalties. Pays 85%.' },
  normal: { name: 'Normal', jp: '中', gain: 1, pen: 1, food: 1, cook: 1, ring: 1, draw: 1, win: 1, pay: 1, note: 'The standard shift.' },
  hard: { name: 'Hard', jp: '上', gain: .8, pen: 1.5, food: .8, cook: .9, ring: .88, draw: .85, win: .82, pay: 1.2, note: 'Tighter timing, faster rings, heavier penalties. Pays 120%.' },
  master: { name: 'Shokunin', jp: '職人', gain: .68, pen: 2, food: .65, cook: .8, ring: .78, draw: .75, win: .68, pay: 1.5, note: 'For masters. Everything bites. Pays 150%.' }
};
const Q = { perfect: 0, good: 1, ok: 1, over: 2 };
const hand = TF.hand = { pos: [0, .3, .8], vel: [0, 0, 0], tilt: 0, twirl: 0, lift: 0, hidden: false, load: null, anchor: TF.node({ name: 'handAnchor' }) };
const hand2 = TF.hand2 = { pos: [-2.7, .5, 1.5], target: null, t: 0, busy: 0 };
TF.SLOTS = [[-2.3, -.72], [-.77, -.78], [.77, -.78], [2.3, -.72]]; TF.STAGE = [0, .5];
TF.routines = {}; TF.routineList = [];
/* TF.routine({id, name, jp, blurb, course:'main'|'dessert', cook:[{side,win,late}...], make(d), prep*(k,d), turn*(k,d,i), serve*(k,d), stale:'id'}) */
TF.routine = r => { r.cook = r.cook || []; r.course = r.course || 'main'; TF.routines[r.id] = r; TF.routineList.push(r); return r; };
TF.trickDefs = {};   // filled by the tricks module: id -> {id, name, jp, input, how, gain, cost, *run(k)}
TF.trick = t => { TF.trickDefs[t.id] = t; return t; };

/* ---------- generator runner ---------- */
class Runner {
  constructor(gen, onEnd, info) { this.gen = gen; this.onEnd = onEnd; this.info = info || {}; this.v = null; this.dead = false; this.step(); }
  step(val) { for (let i = 0; i < 200 && !this.dead; i++) { let r; try { r = this.gen.next(val); } catch (e) { TF.err(e, 'routine ' + (this.info.id || '')); this.finish('error'); return; } if (r.done) { this.finish(r.value); return; } this.v = r.value; if (!this.v) { val = undefined; continue; } try { this.v.start(); } catch (e) { TF.err(e, 'verb start ' + (this.info.id || '')); this.finish('error'); return; } if (!this.v.done) return; val = this.v.result; } }
  update(dt) { if (this.dead || !this.v) return; try { this.v.update(dt); } catch (e) { TF.err(e, 'verb ' + (this.info.id || '')); this.finish('error'); return; } this.pump(); }
  pump() { if (!this.dead && this.v && this.v.done) this.step(this.v.result); }
  on(t, d) { if (this.dead || !this.v) return; try { this.v.on(t, d); } catch (e) { TF.err(e, 'verb input'); } this.pump(); }
  finish(r) { if (this.dead) return; this.dead = true; this.v = null; G.reticles = null; G.setPrompt(null); if (this.onEnd) this.onEnd(r); }
  kill() { if (this.dead) return; this.dead = true; try { this.gen.return(); } catch (e) { } G.reticles = null; G.setPrompt(null); }
}
TF.Runner = Runner;

const G = TF.game = {
  mode: 'title', running: false, paused: false, S: null, focus: null, side: [], dishes: [], reticles: null, prompt: null, tscale: 1, stop: 0,
  D: () => { const S = G.S; return (S && S.D) || DIFFS[TF.opt.diff] || DIFFS.normal; },
  setPrompt(p) { G.prompt = p; TF.emit('prompt', p || { none: true }); },
  /* start a shift. level: {id, name, venue, foods:[...], party:[...], dur, stars:{tips,plates}, mods:{}}. o: {kind:'shift'|'training'|'tutorial'|'attack'|'demo', seed, diff} */
  start(level, o = {}) {
    G.clear(); const diff = o.diff || TF.opt.diff, kind = o.kind || 'shift', S = G.S = { level, kind, diff, D: Object.assign({}, DIFFS[diff], level.diffMods || {}), seed: o.seed || (Math.random() * 1e9 | 0), t: 0, dur: level.dur || TUNE.dur, phase: 'mains', meter: TUNE.meter0, meterSum: 0, tips: 0, plateTips: 0, score: 0, combo: 0, comboT: 0, bestCombo: 0, last: null, stale: {}, kinds: {}, kiai: 0, kiaiT: 0, kiaiUsed: 0, foodsDone: {}, cool: {}, streak: 0, bestStreak: 0, mods: level.mods || {}, foods: (level.foods || ['egg']).slice(0, 8), tricks: o.tricks || (TF.career && TF.career.activeTricks ? TF.career.activeTricks(kind, level) : null), noClock: kind === 'training' || kind === 'tutorial', noFail: kind === 'tutorial', noMeter: kind === 'training' || kind === 'tutorial', stats: { perfect: 0, good: 0, over: 0, burnt: 0, landed: 0, missed: 0, perfects: 0, stride: 0, catches: 0 }, log: [], strideN: 0 };
    hand2.busy = 0; hand2.t = 0; S.left = S.dur; S.rng = TF.rng(S.seed); G.mode = 'play'; G.running = true; G.paused = false; G.tscale = 1; TF.emit('mode', { mode: 'play', kind }); TF.hook('shiftStart', S);
    if (kind === 'shift' && !level.noOpener && TF.opener) { S.phase = 'opener'; TF.emit('phase', { phase: 'opener' }); G.run(TF.opener(G.kit(null, 'opener')), { id: 'opener' }, () => G.toMains()); } else G.toMains();
    return S; },
  toMains() { const S = G.S; if (!S || S.phase === 'over') return; S.phase = 'mains'; S.openEnd = S.t; TF.emit('phase', { phase: 'mains' }); },
  clear() { if (G.focus) G.focus.kill(); G.focus = null; G.side.forEach(r => r.kill()); G.side = []; G.dishes.forEach(d => TF.dispose(d.node)); G.dishes = []; G.temp.forEach(n => n.remove()); G.temp = []; hand.load = null; hand.anchor.kids.slice().forEach(k => k.remove()); G.reticles = null; G.setPrompt(null); G.stop = 0; TF.particles.clear(); },
  temp: [],
  /* quit to menu without results */
  quit() { G.clear(); G.running = false; G.S = null; G.mode = 'title'; TF.emit('mode', { mode: 'title' }); },
  pause(on = !G.paused) { if (!G.running) return; G.paused = on; TF.emit('pause', { on }); },
  run(gen, info, onEnd) { let r = null; r = new Runner(gen, v => { G.freeAt = I.now; if (r && G.focus === r) G.focus = null; if (onEnd) onEnd(v); }, info); if (!r.dead) G.focus = r; TF.emit('focus', info || {}); return r; },
  /* background sequence that does not take the pointer */
  bg(gen) { let r = null; r = new Runner(gen, () => { G.side = G.side.filter(q => q !== r); }, { id: 'bg' }); if (!r.dead) G.side.push(r); return r; },

  /* ---------- dishes ---------- */
  canStart(id) { const S = G.S; if (!S || G.focus || S.phase === 'over' || S.phase === 'opener') return false; const r = TF.routines[id]; if (!r) return false; if ((S.cool[id] || 0) > S.t) return false; return G.dishes.filter(d => d.phase !== 'gone').length < TF.SLOTS.length; },
  startDish(id) { const S = G.S; if (!G.canStart(id)) { TF.emit('deny', { id }); return null; } const r = TF.routines[id], used = new Set(G.dishes.map(d => d.slot)), order = [1, 2, 0, 3], slot = order.find(k => !used.has(k)); const d = { id, def: r, slot, x: TF.STAGE[0], z: TF.STAGE[1], phase: 'prep', stage: 0, t: 0, marks: [], q: 'perfect', node: TF.node({ name: 'dish-' + id }), food: null, done: [0, 0], side: 0, data: {}, stalePay: G.staleMult(r.stale || id), born: S.t }; TF.root.add(d.node); if (r.make) r.make(d); G.dishes.push(d); TF.emit('dishStart', { d }); const k = G.kit(d, id); G.run(r.prep(k, d), { id, d, act: 'prep' }, v => { if (v === 'bail' || v === 'error') G.dropDish(d); else if (!r.cook.length) G.endDish(d); else G.toGrill(d); }); return d; },
  toGrill(d) { const s = TF.SLOTS[d.slot]; TF.toWorld(d.node); const a = d.node.pos.slice(); d.phase = 'cook'; d.stage = 0; d.t = 0; d.cued = false; d.x = s[0]; d.z = s[1]; G.bg((function* () { yield TF.verbs.slide(d.node, [s[0], a[1], s[1]], .4, { arc: .15 }); })()); },
  stageDef(d) { const c = d.def.cook[d.stage], D = G.D(), m = G.S.mods.cook || 1; return { side: c.side * D.cook / m, win: c.win * D.food, late: c.late * D.food }; },
  cookState(d) { if (d.phase === 'burnt') return { ph: 'burnt', p: 1 }; const c = G.stageDef(d); return d.t < c.side ? { ph: 'cook', p: d.t / c.side } : d.t < c.side + c.win ? { ph: 'ready', p: (d.t - c.side) / c.win } : d.t < c.side + c.win + c.late ? { ph: 'late', p: (d.t - c.side - c.win) / c.late } : { ph: 'burnt', p: 1 }; },
  tapGrade(d) { const s = G.cookState(d); return s.ph === 'late' ? 'over' : s.p < .55 ? 'perfect' : 'good'; },
  mark(d, q) { d.marks.push(q); if (Q[q] > Q[d.q]) d.q = q === 'ok' ? 'good' : q; },
  /* begin turn or serve. style: 'flip' | 'sky' */
  tend(d, style = 'flip') { const S = G.S, r = d.def, last = d.stage >= r.cook.length - 1; if (d.phase === 'burnt') return G.scrape(d); const s = G.cookState(d); if (s.ph === 'cook') { if (S.t - (d.poke || -9) > .6) { d.poke = S.t; G.addMeter(-TUNE.early * G.D().pen); TF.emit('early', { d }); G.say('Not yet!', [d.x, .5, d.z], 'bad'); } return false; } G.mark(d, G.tapGrade(d)); const k = G.kit(d, d.id); k.style = style; d.phase = last ? 'serve' : 'turn'; TF.emit('tend', { d, last, style, q: d.marks[d.marks.length - 1] }); G.run(last ? r.serve(k, d) : (r.turn || TF.defaultTurn)(k, d, d.stage), { id: d.id, d, act: d.phase }, v => { if (last) G.endDish(d); else { if (d.phase === 'gone') return; d.phase = 'cook'; d.stage++; d.side ^= 1; d.t = 0; d.cued = false; const q = TF.SLOTS[d.slot]; d.x = q[0]; d.z = q[1]; if (Math.hypot(d.node.pos[0] - d.x, d.node.pos[2] - d.z) > .02) G.bg((function* () { yield TF.verbs.slide(d.node, [d.x, d.node.pos[1] > .3 ? 0 : d.node.pos[1], d.z], .3, { arc: .12 }); })()); } }); return true; },
  /* second hand: plain, safe, never better than good; works mid-trick */
  second() { const S = G.S; if (!S || S.phase === 'over' || S.t < (hand2.busy || 0)) return; const l = G.dishes.filter(d => d.phase === 'burnt' || (d.phase === 'cook' && ['ready', 'late'].includes(G.cookState(d).ph))).sort((a, b) => ({ late: 0, ready: 1, burnt: 2 }[G.cookState(a).ph] - { late: 0, ready: 1, burnt: 2 }[G.cookState(b).ph]) || G.cookState(b).p - G.cookState(a).p); const d = l[0]; hand2.busy = S.t + .55; if (!d) { TF.emit('deny', { id: 'second' }); return; } hand2.target = [d.x, .2, d.z]; hand2.t = .5; if (d.phase === 'burnt') { G.scrape(d); return; } const over = G.cookState(d).ph === 'late', last = d.stage >= d.def.cook.length - 1; G.mark(d, over ? 'over' : 'good'); if (G.focus) { const m = Math.max(TUNE.stride.floor, 1 - TUNE.stride.fade * S.strideN++); G.addMeter(TUNE.stride.base * m * G.D().gain); S.stats.stride++; G.say('In stride!', [d.x, .8, d.z], 'good'); TF.emit('stride', { d }); } d.phase = 'hand2'; const node = d.node; TF.emit('second', { d, last }); if (last) { const g = G.nextGuest(); G.bg((function* () { const p = TF.guests.plate(g); yield TF.verbs.slide(node, [p[0], p[1] + .05, p[2]], .55, { arc: .7 }); G.plate(d, { guest: g }); G.endDish(d); })()); } else G.bg((function* () { const f = d.food || node, r = f.rot[0], y = node.pos[1]; yield TF.verbs.wait(.42, u => { node.pos[1] = y + Math.sin(u * Math.PI) * .7; f.rot[0] = r + Math.PI * u; }); node.pos[1] = y; d.phase = 'cook'; d.stage++; d.side ^= 1; d.t = 0; d.cued = false; })()); },
  scrape(d) { d.phase = 'gone'; TF.emit('scrape', { d }); const n = d.node; G.bg((function* () { yield TF.verbs.slide(n, [n.pos[0] * 1.1 + 1.2, .3, 2.4], .4, { arc: .6, spin: [1, 0, 0] }); G.dropDish(d); })()); },
  dropDish(d) { d.phase = 'gone'; TF.dispose(d.node); G.dishes = G.dishes.filter(q => q !== d); if (G.S) G.S.cool[d.id] = G.S.t + 1; },
  endDish(d) { const S = G.S, id = d.def.stale || d.id; d.phase = 'gone'; TF.dispose(d.node); G.dishes = G.dishes.filter(q => q !== d); if (!S) return; S.cool[d.id] = S.t + 2; S.foodsDone[d.id] = (S.foodsDone[d.id] || 0) + 1; G.addStale(id); TF.emit('dishDone', { d }); if (d.def.course === 'dessert' && S.phase === 'dessert') { S.dessertDone = true; TF.emit('dessertDone', { d }); S.dur = Math.min(S.dur, S.t + 2.5); } },
  /* serve credit. o: {guest, q, share (fraction of a plate, default 1), node to leave on the plate} */
  plate(d, o = {}) { const S = G.S; if (!S) return; let q = o.q || d.q; if (q === 'ok') q = 'good'; const sh = o.share === undefined ? 1 : o.share, g = o.guest === undefined ? G.nextGuest() : o.guest, pay = TUNE.plate[q] * sh * G.D().pay * (S.kiaiT > 0 ? TUNE.kiaiPay : 1) * (S.mods.platePay || 1); d.platePart = (d.platePart || 0) + sh; if (!d.plated && d.platePart >= .5) { d.plated = true; S.stats[q]++; } if (!S.noMeter) { S.tips += pay; S.plateTips += pay; S.score += Math.round(pay * 100); G.addMeter(TUNE.plateMeter[q] * sh * (q === 'over' ? G.D().pen : G.D().gain)); } if (S.combo > 0) S.comboT = Math.max(S.comboT, 3); if (TF.guests.serve) TF.guests.serve(g, d.id, q, o.node); TF.emit('plate', { d, q, guest: g, pay, id: d.id, share: sh }); const p = TF.guests.plate(g); G.say((q === 'perfect' ? 'Perfect' : q === 'good' ? 'Good' : 'Overdone') + (S.noMeter ? '' : '  +$' + pay.toFixed(2)), [p[0], p[1] + .5, p[2]], q === 'over' ? 'late' : q); },
  /* may the player use this trick in this shift? */
  has: id => !G.S || !G.S.tricks || G.S.tricks.includes(id),
  nextGuest() { const n = TF.guests.count(), S = G.S; if (TF.guests.hungriest) return TF.guests.hungriest(); return S ? (S.gi = ((S.gi || 0) + 1) % n) : 0; },

  /* ---------- show ---------- */
  staleMult(id) { return Math.max(0, 1 - TUNE.staleSlope * ((G.S && G.S.stale[id]) || 0)); },
  addStale(id) { const s = G.S.stale; for (const k in s) if (k !== id) s[k] = Math.max(0, s[k] - TUNE.staleOther); s[id] = Math.min(3, (s[id] || 0) + TUNE.staleUse); },
  addMeter(v) { const S = G.S; if (!S || S.noMeter || S.phase === 'over') return; const a = S.meter; S.meter = C(S.meter + v, 0, 100); if (v > 0 && !(S.kiaiT > 0)) { S.kiai = Math.min(TUNE.kiaiNeed, S.kiai + v * TUNE.kiaiRate * (a > 70 ? 1.5 : 1)); if (S.kiai >= TUNE.kiaiNeed && !S.kiaiFlag) { S.kiaiFlag = true; TF.emit('kiaiReady', {}); } } TF.emit('meter', { v, meter: S.meter }); },
  /* reward a landed beat or trick. o: {id (staleness family), q, beat (part of a routine: no staleness added), big 0..1, at:[x,y,z], quiet} */
  land(name, gain, o = {}) { const S = G.S; if (!S) return 0; const id = o.id || name, sm = o.mult !== undefined ? o.mult : G.staleMult(id), at = o.at || [hand.pos[0], hand.pos[1] + .6, hand.pos[2]]; if (sm > .15) { if (S.last !== id) { S.combo++; S.bestCombo = Math.max(S.bestCombo, S.combo); } S.comboT = TUNE.comboTime; S.last = id; } S.kinds[id] = (S.kinds[id] || 0) + 1; const cm = Math.min(TUNE.comboCap, 1 + TUNE.comboStep * Math.max(0, S.combo - 1)), raw = gain * sm * cm * (o.q === 'perfect' ? TUNE.perfect : 1) * (S.kiaiT > 0 ? TUNE.kiaiPay : 1) * ((S.mods.trickPay && S.mods.trickPay[id]) || 1), g = raw * G.D().gain; if (o.q === 'perfect') { S.stats.perfects++; S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak); } if (!o.beat) { S.stats.landed++; G.addStale(id); } if (!S.noMeter) { G.addMeter(g); S.score += Math.round(raw * 10); } const big = o.big !== undefined ? o.big : C((raw - 6) / 22); S.log.push([+S.t.toFixed(2), id, name, +raw.toFixed(1)]); TF.emit('land', { id, name, gain: g, raw, q: o.q || 'good', big, at, stale: sm, combo: S.combo, beat: !!o.beat, quiet: !!o.quiet }); if (big > .35 && !TF.opt.motion && !o.quiet) { G.stop = Math.max(G.stop, .04 + .07 * big); TF.cam.punch(.25 + .5 * big); } return g; },
  fail(id, line, o = {}) { const S = G.S; if (!S) return; const pen = (o.pen === undefined ? TUNE.fail : o.pen) * G.D().pen; S.stats.missed++; S.streak = 0; if (!S.noFail) { G.addMeter(-pen); if (S.combo > 0) TF.emit('comboLost', { combo: S.combo }); S.combo = S.diff === 'easy' ? Math.max(0, S.combo - 3) : 0; S.last = null; } TF.cam.shake(.45); S.log.push([+S.t.toFixed(2), id, 'FAIL']); TF.emit('fail', { id, line, pen: S.noMeter ? 0 : pen, at: o.at || hand.pos.slice(), kind: o.kind || 'drop' }); },
  say(text, at, style = 'good') { TF.emit('say', { text, at, style }); },
  kiai() { const S = G.S; if (!S || S.kiaiT > 0 || S.kiai < TUNE.kiaiNeed || S.phase === 'over') { TF.emit('deny', { id: 'kiai' }); return; } S.kiai = 0; S.kiaiFlag = false; S.kiaiT = TUNE.kiaiDur; S.kiaiUsed++; TF.emit('kiai', { on: true }); },

  /* ---------- kit handed to every routine and trick generator ---------- */
  kit(d, id) { const k = Object.assign({}, TF.verbs, { d, id, get S() { return G.S; }, G, hand, stage: TF.STAGE, style: 'flip',
      land: (n, g, o = {}) => G.land(n, g, Object.assign({ id: d ? (d.def.stale || d.id) : id, beat: !!d, mult: d ? d.stalePay : undefined }, o)),
      fail: (line, o) => G.fail(id, line, o), say: (t, at, s) => G.say(t, at || [hand.pos[0], hand.pos[1] + .7, hand.pos[2]], s), grade: q => d && G.mark(d, q), plate: o => G.plate(d, o),
      /* carry a node on the spatula / let go of it (into world space) */
      carry: n => { n.remove(); n.pos = [0, .03, 0]; n.rot = [0, n.rot[1], 0]; hand.anchor.add(n); hand.load = n; return n; }, drop: () => { const n = hand.load; hand.load = null; return n ? TF.toWorld(n) : null; },
      /* register a loose prop so it is cleaned up when the shift ends */
      prop: n => { TF.root.add(n); G.temp.push(n); return n; }, unprop: n => { n.remove(); G.temp = G.temp.filter(q => q !== n); },
      flash: (a, c, p, r) => TF.flash(a, c, p, r), rng: () => G.S.rng(), diff: () => G.D() }); return k; },

  /* ---------- step ---------- */
  update(dt) { const S = G.S; if (!S) return; if (G.stop > 0) { G.stop -= dt; return; } const sp = S.kiaiT > 0 ? TUNE.kiaiSlow : 1; if (S.kiaiT > 0) { S.kiaiT -= dt; if (S.kiaiT <= 0) { S.kiaiT = 0; TF.emit('kiai', { on: false }); } } G.step(dt * sp * G.tscale); },
  step(dt) { const S = G.S; TF.gl.clearMarks(); S.t += dt; const g = I.g, hp = hand.pos, tx = g[0], tz = g[2], ty = .1 + hand.lift; const ox = hp[0], oz = hp[2]; hp[0] = TF.damp(hp[0], tx, 38, dt); hp[2] = TF.damp(hp[2], tz, 38, dt); hp[1] = TF.damp(hp[1], ty, 20, dt); hand.vel = [(hp[0] - ox) / dt, 0, (hp[2] - oz) / dt]; hand.anchor.pos = [hp[0], hp[1] + .02, hp[2]];
    if (hand2.t > 0) hand2.t -= dt; else hand2.target = null; const h2 = hand2.target || [-3.2, .55, 1.35]; for (let i = 0; i < 3; i++) hand2.pos[i] = TF.damp(hand2.pos[i], h2[i], hand2.target ? 18 : 6, dt);
    /* cooking */
    for (const d of G.dishes.slice()) { if (d.phase === 'cook') { if (!(G.focus && S.kind === 'tutorial' && G.focus.info.d !== d)) d.t += dt; const s = G.cookState(d); d.done[d.side] = s.ph === 'cook' ? s.p : s.ph === 'ready' ? 1 + s.p * .12 : s.ph === 'late' ? 1.12 + s.p * .5 : 1.8; if (s.ph === 'ready' && !d.cued) { d.cued = true; TF.emit('dishReady', { d, last: d.stage >= d.def.cook.length - 1 }); } if (s.ph === 'late' && d.cued !== 2) { d.cued = 2; TF.emit('dishLate', { d }); } if (s.ph === 'burnt') { if (S.noFail) { d.t = G.stageDef(d).side; } else { d.phase = 'burnt'; d.q = 'over'; S.stats.burnt++; S.combo = 0; G.addMeter(-TUNE.burn * G.D().pen); TF.emit('burn', { d }); } } const col = TF.pal[s.ph], r = d.def.ringR || .52; TF.marks.ring(d.x, d.z, r, { color: '#ffffff', alpha: .1, width: .05 }); if (s.ph === 'cook') TF.marks.ring(d.x, d.z, r, { color: col, arc: s.p, width: .05, glow: 1.1 }); else { const pu = 1 + .06 * Math.sin(S.t * (s.ph === 'late' ? 16 : 9)); TF.marks.ring(d.x, d.z, r * pu, { color: col, width: .075, dash: TF.opt.cb ? TF.palDash[s.ph] : 0, spin: S.t * (TF.opt.cb ? .8 : 0), glow: 1.8 }); TF.marks.ring(d.x, d.z, r * .84, { color: col, arc: 1 - s.p, width: .03 }); } } else if (d.phase === 'burnt') { G.addMeter(-TUNE.burnDrain * dt * G.D().pen); TF.marks.ring(d.x, d.z, .52, { color: TF.pal.burnt, width: .07, dash: 6, spin: S.t }); } if (d.food && d.food.cook) d.food.cook(d.done[0], d.done[1], d); if (d.def.tick) d.def.tick(d, dt); }
    if (G.focus) G.focus.update(dt); for (const r of G.side.slice()) r.update(dt);
    /* audience */
    if (!S.noMeter && S.phase !== 'over') { G.meterDrain = (TUNE.drain + TUNE.drainUp * S.meter / 100) * (S.mods.drain || 1); if (S.phase !== 'opener') S.meter = C(S.meter - G.meterDrain * dt, 0, 100); S.meterSum += S.meter * dt; S.tips += TUNE.tip * S.meter / 100 * G.D().pay * (S.mods.tipPay || 1) * dt * (S.kiaiT > 0 ? 1.5 : 1); }
    if (S.comboT > 0) { S.comboT -= dt; if (S.comboT <= 0) { S.combo = 0; S.last = null; TF.emit('comboEnd', {}); } } for (const k in S.stale) S.stale[k] = Math.max(0, S.stale[k] - TUNE.staleTime * dt);
    TF.hook('update', dt, S);
    if (!S.noClock && S.phase !== 'over') { S.left = Math.max(0, S.dur - S.t); if (S.phase === 'mains' && !S.askedDessert && S.t >= S.dur - (TUNE.dur - TUNE.mains) && S.level.dessert !== false && S.kind === 'shift') { if (!G.focus || S.left < 14) { S.askedDessert = true; const des = S.level.dessert || 'flambe'; if (S.meter >= TUNE.dessertAt && TF.routines[des]) { if (G.focus) { G.focus.kill(); G.dishes.filter(d => ['prep', 'turn', 'serve'].includes(d.phase)).forEach(G.dropDish); hand.load = null; hand.anchor.kids.slice().forEach(k => k.remove()); } S.phase = 'dessert'; TF.emit('phase', { phase: 'dessert' }); if (G.dishes.length >= 4) G.dropDish(G.dishes[0]); G.startDish(des); } else TF.emit('phase', { phase: 'nodessert', need: TUNE.dessertAt }); } } if (S.left <= 0) G.over(); } },
  over() { const S = G.S; if (!S || S.phase === 'over') return; S.phase = 'over'; if (G.focus) G.focus.kill(); G.focus = null; hand.load = null; hand.anchor.kids.slice().forEach(k => k.remove()); const r = G.result(); TF.emit('phase', { phase: 'over' }); TF.emit('shiftEnd', r); TF.hook('shiftEnd', S, r); G.last = r; G.endT = 2.2; },
  /* what the three stars cost on a difficulty. Easy pays less and cooks slower, so its targets drop to match */
  starNeed(level, diff = TF.opt.diff) { const L = (level && level.stars) || { tips: [18, 32, 46], plates: [4, 7, 10] }, [t, p] = { easy: [.72, .72], hard: [1.12, 1], master: [1.25, .95] }[diff] || [1, 1]; return { tips: L.tips.map(v => Math.round(v * t)), plates: L.plates.map(v => Math.round(v * p)) }; },
  result() { const S = G.S, st = S.stats, plates = st.perfect + st.good + st.over, L = G.starNeed(S.level, S.diff); let stars = 0; for (let i = 0; i < 3; i++) if (S.tips >= L.tips[i] && plates >= L.plates[i]) stars = i + 1; return { level: S.level, kind: S.kind, diff: S.diff, fee: S.kind === 'shift' ? TUNE.fee : 0, tips: Math.round(S.tips * 100) / 100, plateTips: S.plateTips, plates, stats: Object.assign({}, st), stars, need: L, score: S.score, bestCombo: S.bestCombo, bestStreak: S.bestStreak, avg: S.meterSum / Math.max(1, S.t), kinds: Object.assign({}, S.kinds), foods: Object.assign({}, S.foodsDone), dessert: !!S.dessertDone, kiai: S.kiaiUsed, seed: S.seed }; },
  /* ---------- input routing ---------- */
  input(ty, d) { const S = G.S; if (!S) return; if (ty === 'pause') { G.pause(); return; } if (G.paused || S.phase === 'over') return; if (ty === 'second') return G.second(); if (ty === 'kiai') return G.kiai(); if (/^food\d$/.test(ty)) { const id = S.foods[+ty[4] - 1]; if (id) G.startDish(id); return; } if (G.focus) { G.focus.on(ty, d); return; } if (S.lockInput) return; if ((ty === 'tap' || ty === 'hold' || (ty === 'flick' && d.src !== 'key')) && I.downAt <= (G.freeAt || 0)) return;   /* leftover of the last beat */ if (ty === 'tap' || ty === 'flick') { const x = d.src === 'key' ? hand.pos[0] : TF.cam.grillAt(I.dx0 / I.rect.width * 2 - 1, 1 - I.dy0 / I.rect.height * 2)[0], z = d.src === 'key' ? hand.pos[2] : TF.cam.grillAt(I.dx0 / I.rect.width * 2 - 1, 1 - I.dy0 / I.rect.height * 2)[2]; let b = null; for (const q of G.dishes) if (q.phase === 'cook' || q.phase === 'burnt') { const r = Math.hypot(q.x - x, q.z - z); if (r < .62 && (!b || r < b.r)) b = { q, r }; } if (b && !(TF.tricks && TF.tricks.pending && TF.tricks.pending.length && b.q.phase === 'cook' && G.cookState(b.q).ph === 'cook') && (ty === 'tap' || d.dir === 'up')) { G.tend(b.q, ty === 'flick' && G.has('sky') ? 'sky' : 'flip'); return; } } if (TF.tricks && TF.tricks.input) TF.tricks.input(ty, d); },
  choose(id) { const v = G.prompt && G.prompt.verb; if (v && !v.done) { v.finish(id); if (G.focus) G.focus.pump(); } }
};
/* default flip: toss & catch. sky = higher, harder, pays more */
TF.defaultTurn = function* (k, d) { const sky = k.style === 'sky', f = d.node, y = 0; const r = yield k.toss({ node: f, from: [d.x, .1, d.z], to: TF.landing(d.x, Math.max(d.z, -.1), sky ? 1.5 : .95), T: sky ? 1.35 : .95, H: sky ? 2.5 : 1.35, r: sky ? .38 : .44, spins: [sky ? 1.5 : .5, 0, 0] }); if (r.ok) { k.grade(r.q === 'ok' ? 'good' : r.q); k.land(sky ? 'Sky Flip' : 'Flip', sky ? 13 : 5, { q: r.q, id: sky ? 'sky' : 'flip', beat: !sky, mult: undefined }); } else { k.grade('over'); k.fail('Splat! Picked it back up.', { kind: 'splat', at: r.pos }); } f.pos[1] = y; const flips = Math.round(f.rot[0] / Math.PI) % 2; f.rot[0] = 0; if (flips && d.food && d.food !== f) d.food.rot[0] += Math.PI; /* food models rest on the steel at any rotation; the dish node itself stays upright */ };
TF.input.sink = (t, d) => G.input(t, d);
})();

