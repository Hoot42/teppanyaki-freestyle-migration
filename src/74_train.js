/* TeppanYaki: Freestyle — the tutorial (Old Genzo's lessons) and the training room.
   Everything runs through the real verbs, the real dishes and the real input layer; nothing here pays money.

   TF.train.lessons                     [{id, title, jp, steps:[...]}]
   TF.train.startTutorial(i = 0)        TF.train.startTraining({trick} | {food} | {act} | {lab:true})
   TF.train.do(buttonId)                every button in panel.buttons / panel.picker goes through this
   TF.train.stop(toTitle = true)
   TF.train.panel                       plain live state for any UI (see blank() below)
   TF.train.ownPanel = false            hides the built-in DOM panel if the UI draws its own
   event 'train' {change}               start step hit miss demo feedback speed pick drill shift complete stop */
(() => {
'use strict';
const TF = window.TF, G = TF.game, I = TF.input, VB = TF.verbs, C = TF.clamp, Verb = TF.Verb;

/* ---------- little guards: other modules may be missing a piece ---------- */
const fx = (n, ...a) => { try { if (TF.fx && TF.fx[n]) TF.fx[n](...a); } catch (e) { TF.err(e, 'train fx ' + n); } };
const sfx = (n, o) => { try { if (TF.audio && TF.audio.sfx) TF.audio.sfx(n, o); } catch (e) { TF.err(e, 'train sfx'); } };
const yell = n => { try { if (TF.audio && TF.audio.yell) TF.audio.yell(n); } catch (e) { TF.err(e, 'train yell'); } };
const isTouch = () => I.touch || (TF.touchUI === undefined ? (() => { try { return matchMedia('(pointer:coarse)').matches; } catch (e) { return false; } })() : TF.touchUI);
const nameOf = id => (TF.trickDefs[id] || TF.routines[id] || {}).name || id;

/* ---------- live state ---------- */
const blank = () => ({ on: false, mode: 'off', title: '', jp: '', line: '', step: 0, n: 0, hits: 0, need: 0,
  how: { pc: '', touch: '', text: '' }, keys: [], buttons: [], feedback: '', tone: '', lane: null, history: [],
  streak: 0, best: 0, speed: 1, clock: null, meter: null, chain: '', drill: null, mastery: null, picker: { open: false, groups: [] } });
const T = TF.train = { panel: blank(), lessons: [], ownPanel: true };
const P = T.panel;                                  // same object for ever; fields are overwritten
let save = Object.assign({ done: false, best: {} }, TF.save.get('train', {}));
let st = { on: false };
const ping = change => { paint = true; TF.emit('train', { change }); };
let paint = false;

/* ---------- two tiny extra verbs the core does not need ---------- */
/* bring the spatula into a ring; no clock, cannot be failed */
class Reach extends Verb {
  update(dt) { this.t += dt; const [x, z] = this.to, q = this.q = this.q || TF.thumb.glass(x, z), inn = (I.thumb ? TF.thumb.reach(x, z, q) : Math.hypot(I.g[0] - x, I.g[2] - z)) < .42, c = inn ? TF.pal.ready : TF.pal.gold; if (I.thumb) TF.thumb.slip(x, z, .42, q, dt);
    this.in = Math.max(0, (this.in || 0) + (inn ? dt : -dt * 2)); const u = C(this.in / .28);
    TF.marks.ring(x, z, .42 + .03 * Math.sin(this.t * 5), { color: c, width: .05, dash: inn ? 0 : 14, spin: this.t * .6 });
    TF.marks.disc(x, z, .4 * u, { color: c, alpha: .45 }); if (u >= 1) this.finish({ ok: true, pos: [x, .1, z] }); }
  bot(b, dt) { b.goto([this.to[0], .06, this.to[1]], dt); }
  grab(x, y) { return TF.thumb.onRing(x, y, this.to[0], this.to[1]); }
}
/* one flick in a named direction */
const ANG = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
class Flick extends Verb {
  update(dt) { this.t += dt; const a = ANG[this.dir], h = this.at; for (let i = 0; i < 3; i++) { const u = (this.t * 1.1 + i / 3) % 1; TF.marks.arrow(h[0] + Math.cos(a) * (.1 + u * .9), h[1] + Math.sin(a) * (.1 + u * .9) * .8, a, .2 + .08 * u, { color: TF.pal.trick, alpha: Math.sin(u * Math.PI) }); } }
  on(ty, d) { if (ty === 'flick') this.finish({ ok: d.dir === this.dir, dir: d.dir }); }
  bot(b) { if (this.t > .7 && !this.bd) { this.bd = 1; b.act(this.dir); } }
}

/* ---------- props ---------- */
TF.pattern('tr_golf', 'vec3 q=normalize(vO);float a=atan(q.z,q.x),h=q.y*7.;float row=floor(h);vec2 c=vec2(fract(a/6.28318*floor(max(3.,sqrt(max(.05,1.-q.y*q.y))*20.))+row*.5)-.5,fract(h)-.5);float d=smoothstep(.18,.44,length(c));bump(s.N,d,.35);s.alb*=.82+.18*d;');
let golfGeo, golfMat;
const golf = () => { golfGeo = golfGeo || TF.geo.sphere(.15, 28, 20); golfMat = golfMat || TF.mat({ color: '#fbfaf4', rough: .28, coat: .7, pat: 'tr_golf' }); return TF.node({ name: 'golfball', geo: golfGeo, mat: golfMat }); };
const food = (kind, o) => { try { const n = TF.food.make(kind, o); if (n) return n; } catch (e) { TF.err(e, 'train food ' + kind); } return golf(); };
/* a real dish on the grill, already cooking, without going through a routine's prep */
const practice = (o = {}) => {
  const n = o.stages || 1, slot = o.slot === undefined ? 1 : o.slot, s = TF.SLOTS[slot], cook = Array.from({ length: n }, () => ({ side: o.side || .4, win: o.win || 999, late: 999 }));
  const def = { id: 'zucchini', name: 'Zucchini', jp: '', course: 'main', cook, *serve(k, d) { const g = G.nextGuest(), p = TF.guests.plate(g); yield k.slide(d.node, [p[0], p[1] + .04, p[2]], .55, { arc: .8 }); k.plate({ guest: g }); } };
  const d = { id: 'zucchini', def, slot, x: s[0], z: s[1], phase: 'cook', stage: 0, t: o.t || 0, cued: false, marks: [], q: 'perfect', node: TF.node({ name: 'practice', pos: [s[0], 0, s[1]] }), food: null, done: [0, 0], side: 0, data: {}, stalePay: 1, born: G.S.t, practice: true };
  /* food models stand on y = 0, so half a turn would put them under the steel: turn them round their middle instead */
  const f = food('steak'), h = (f.h || .13) / 2, piv = TF.node({ pos: [0, h, 0], kids: [f] }); f.pos = [0, -h, 0]; piv.cook = (a, b, q) => { if (f.cook) f.cook(a, b, q); }; d.food = piv; d.node.add(piv);
  def.turn = function* (k, q) { yield* TF.defaultTurn(k, q); q.node.rot = [0, 0, 0]; piv.rot = [piv.rot[0] + Math.PI, 0, 0]; };
 TF.root.add(d.node); G.dishes.push(d); fx('steam', [s[0], .15, s[1]], 5); return d; };

/* ---------- reading every press and catch, for hints and for the timing lane ---------- */
const kindOf = v => v.beats ? 'rhythm' : v.strokes ? 'slice' : v.pts ? 'trace' : v.zone ? 'hold' : v.targets ? 'aim' : v.opts ? null : v.spins && v.to ? 'toss' : v.max && v.path ? 'push' : v.win && v.at ? 'press' : null;
const ms = e => Math.round(Math.abs(e) * 1000);
const plain = () => st.kind === 'tutorial';
const timing = (e, ok, q) => { const m = ms(e), w = e < 0 ? 'early' : 'late'; if (plain()) return ok ? (q === 'perfect' ? 'Perfect.' : 'Good, a touch ' + w + '.') : e < 0 ? 'Too early. Wait for the rings to meet.' : 'Too late. Press as the rings meet.'; return ok ? (q === 'perfect' ? 'Perfect' : 'Good') + (m < 8 ? ', dead on.' : ', ' + m + ' ms ' + w + '.') : e < 0 ? 'Early by ' + m + ' ms. Wait for the rings to meet.' : 'Late by ' + m + ' ms. Press as the rings meet.'; };
const side = (dx, dz) => Math.abs(dx) > Math.abs(dz) ? (dx < 0 ? ['left', 'right'] : ['right', 'left']) : (dz < 0 ? ['high', 'down'] : ['low', 'up']);
const read = (v, r) => { const k = kindOf(v); if (!k || !r) return null; const q = r.ok ? r.q || 'good' : 'miss', out = (type, x, text) => ({ type, x: C(x, -1, 1), q, ok: !!r.ok, text });
  if (k === 'toss') { const dx = I.g[0] - v.to[0], dz = I.g[2] - v.to[1], pct = Math.round((r.d || 0) / v.r * 100), s = side(dx, dz);
    if (r.ok && !v.press) return out('catch', Math.sign(dx || 1) * pct / 200, (q === 'perfect' ? 'Perfect.' : (q === 'good' ? 'Good. ' : 'Just caught. ') + (plain() ? 'Closer to the middle is better.' : pct + '% out from the centre.')));
    if (r.ok) return out('press', r.err / .3, timing(r.err, true, q));
    if (v.press && r.why === 'nopress') return out('press', 1, 'No press. ' + (isTouch() ? 'Tap' : 'Click') + ' as the rings meet.');
    if (v.press && r.why !== 'away') return out('press', r.err / .3, timing(r.err, false));
    return out('catch', Math.sign(dx || 1) * pct / 200, 'Too far ' + s[0] + (plain() ? '. Move ' : ', ' + pct + '% out. Move ') + s[1] + ' to the ring.'); }
  if (k === 'press') return out('press', r.err / .3, timing(r.err, r.ok, q));
  if (k === 'hold') { const m = (v.zone[0] + v.zone[1]) / 2, x = (r.v - m) / Math.max(.2, 1 - m), p = Math.round(Math.abs(r.v - m) * 100);
    return out('hold', x, r.ok ? (q === 'perfect' ? 'Perfect pour.' : 'Good pour, ' + (plain() ? 'a touch ' : p + '% ') + (r.v < m ? 'under.' : 'over.')) : r.why === 'early' ? 'Let go too soon. Hold ' + (plain() ? 'a little' : p + '%') + ' longer.' : r.why === 'slow' ? 'Press and hold to begin.' : 'Held too long. Let go inside the bright band.'); }
  if (k === 'trace') return out('score', r.score * 2 - 1, r.ok ? plain() ? 'A clean line.' : 'Line ' + Math.round(r.score * 100) + '% true.' : r.stray > .3 ? 'Wandered off the line. Slow down.' : isTouch() ? 'Missed a stretch. Keep your finger down all the way.' : 'Missed a stretch. Keep the button down all the way.');
  if (k === 'rhythm') return out('score', r.score * 2 - 1, r.hits + ' of ' + r.n + ' beats, ' + r.perfects + ' perfect.');
  if (k === 'slice') return out('score', r.score * 2 - 1, r.n + ' of ' + r.of + ' cuts' + (r.ok ? ', ' + r.left.toFixed(1) + ' s to spare.' : '. Sweep right through each line.'));
  if (k === 'push') return out('score', r.ok ? 1 - r.wob * 1.5 : -1, r.ok ? (r.wob < .15 ? 'Smooth. No wobble.' : plain() ? 'There. Slower is smoother.' : 'There, with ' + Math.round(r.wob * 100) + '% wobble.') : r.why === 'fast' ? 'Too fast, it tipped. Ease off.' : 'Too slow. Keep it rolling.');
  if (k === 'aim') return out('score', r.ok ? 1 - (r.d || 0) : -1, r.ok ? 'In! ' + (q === 'perfect' ? 'Dead centre.' : 'A little off centre.') : r.why === 'closed' ? 'Mouth was shut. Wait for it to open.' : r.why === 'slow' ? 'Pick a mouth and ' + (isTouch() ? 'tap' : 'click') + ' it.' : 'Wide. Aim at the bright circle.');
  return null; };
const note = e => { if (!e || !st.on || st.demo) return; st.hint = e.text; P.feedback = e.text; P.tone = e.q; P.lane = e.type; P.history.push(e); if (P.history.length > 12) P.history.shift(); st.idle = 0; ping('feedback'); };
const fin = Verb.prototype.finish;
Verb.prototype.finish = function (r) { if (this.done) return; const f = st.on && G.focus && G.focus.v, mine = f && (f === this || (f.l && f.l.includes(this))), e = mine ? read(this, r) : null; fin.call(this, r); if (e) note(e); };
/* rhythm taps one by one */
TF.on('input', e => { if (!st.on || st.demo || e.type !== 'down') return; st.idle = 0; const v = G.focus && G.focus.v; if (!v || !v.beats || v.i >= v.beats.length) return; const d = v.t - v.beats[v.i] - TF.thumb.lag(); if (Math.abs(d) < .45) { const ok = Math.abs(d) <= v.win, q = ok ? Math.abs(d) <= .07 ? 'perfect' : 'good' : 'miss'; note({ type: 'press', x: C(d / .3, -1, 1), q, ok, text: timing(d, ok, q) }); } });

/* ---------- lesson building blocks ---------- */
const cheer = (at, q) => { G.say(q === 'perfect' ? 'Perfect' : 'Good', [at[0], .75, at[2]], q === 'perfect' ? 'perfect' : 'good'); fx('ring', [at[0], .08, at[2]], TF.pal.ready); sfx(q === 'perfect' ? 'perfect' : 'good', { at }); };
const roll = function* (k, n, p) { sfx('miss', { at: p }); if (!G.temp.includes(n)) k.prop(n); n.pos = p.slice(); const dx = p[0] < 0 ? -1 : 1; yield k.wait(.75, u => { n.pos = [p[0] + dx * u * 1.3, .15 + Math.abs(Math.sin(u * 9)) * .55 * (1 - u), p[2] + u * .9]; n.rot[2] = -dx * u * 9; }); k.unprop(n); };
/* toss something off the spatula and catch it. o: {make, tap, T, dist, H, splat, spins} */
const juggle = o => function* (k) { let n = k.hand.load; if (!n) { n = k.prop(o.make()); k.carry(n); }
  if (o.tap !== false) yield k.choice({ opts: [{ id: 'go', label: 'Toss', act: 'tap' }] }); else yield k.wait(.25);
  k.drop(); sfx('toss'); const r = yield k.toss({ node: n, dist: o.dist || 1, T: o.T || 1.15, H: o.H || 1.5, spins: o.spins || [1, 0, 1] });
  if (r.ok) { sfx('catch', { at: r.pos }); k.carry(n); cheer(r.pos, r.q); return true; }
  if (o.splat) { fx('splat', r.pos, '#ffb01e'); sfx('splat', { at: r.pos }); k.unprop(n); yield k.wait(.4); } else yield* roll(k, n, r.pos);
  return false; };
/* move the pointer to p, then do something there (used by "Watch it done" on free steps) */
const goDo = (b, dt, p, act, every = 1.2) => { const d = Math.hypot(p[0] - I.g[0], p[1] - I.g[2]); if (d > .05) { const m = Math.min(1, 3 * dt / d); b.set([TF.lerp(I.g[0], p[0], m), .06, TF.lerp(I.g[2], p[1], m)]); st.dAt = Math.max(st.dAt, b.t + .35); } else if (b.t > st.dAt) { st.dAt = b.t + every; act(b); } };
const onDish = act => (b, dt) => { const d = G.dishes.find(q => q.phase === 'cook' && G.cookState(q).ph !== 'cook'); if (d) goDo(b, dt, [d.x, d.z], act); };
const pressWord = () => isTouch() ? 'Tap' : 'Click';
const sm = () => { const r = TF.input.rect; return r.width < 641 || (r.height <= 480 && r.width > r.height); };
/* the yolk line drawn so far (thinned, it can be long) */
const drawInk = () => { const v = st.ink; if (!v || !v.ink2) return; const l = v.ink2, n = Math.max(1, Math.ceil(l.length / 110)); for (let i = n; i < l.length; i += n) if (Math.hypot(l[i][0] - l[i - n][0], l[i][1] - l[i - n][1]) < .3) TF.marks.seg(l[i - n], l[i], { color: '#ffae1a', width: .055, y: .032, glow: 1.1 }); };
/* how to do it, per device. {key} words are swapped for the player's own bindings */
const words = s => s.replace(/\{(\w+)\}/g, (_, a) => TF.keyName(a));

T.lessons = [
  { id: 'move', title: 'The spatula', jp: '鉄べら', steps: [
    { line: 'This is a spatula. Point, and it follows. Better than my last apprentice.', pc: 'Move the mouse to the ring.', touch: 'Drag a finger to the ring.', keys: [], need: 3, praise: 'It moves. We may yet eat tonight.', nudge: 'No clicking needed. Just glide over the glowing ring.', nudgeT: 'Put a finger on the grill and glide to the glowing ring.',
      *run(k) { const r = yield new Reach({ to: [[-1.5, .35], [1.5, -.1], [.1, .7]][st.hits % 3] }); sfx('good'); fx('ring', r.pos, TF.pal.ready); return true; } }] },
  { id: 'flip', title: 'Flip', jp: '返し', steps: [
    { line: 'Food goes up. Food comes down. Be under it.', pc: 'Click the food, then move to the landing ring.', touch: 'Tap the food, then drag to the landing ring.', keys: ['press'], need: 2, praise: 'Caught. Gravity is a fair teacher.', nudge: 'Point at the food with the green ring and press once.', nudgeT: 'Tap the food with the green ring once.',
      setup() { practice({ stages: 60, t: .3 }); }, demo: onDish(b => b.click()), ev: { land: d => d.id === 'flip' || d.id === 'sky', fail: () => st.hint } }] },
  { id: 'serve', title: 'Serve', jp: '配膳', steps: [
    { line: 'The ring fills, then glows. Then you serve. Not before.', pc: 'Wait for the glowing ring, then click the food.', touch: 'Wait for the glowing ring, then tap the food.', keys: ['press'], need: 2, noSlow: true, praise: 'Hot food, right plate. That is the whole job.', nudge: 'The ring is glowing. Press on the food to serve it.',
      setup() { practice({ side: 2.6 }); }, tick() { if (!G.dishes.length && !G.focus && st.hits < 2) practice({ side: 2.6, slot: 2 }); }, demo: onDish(b => b.click()), ev: { plate: () => true, early: () => 'Too soon. Wait until the ring glows.' } }] },
  { id: 'spin', title: 'Spatula Spin', jp: '回転', steps: [
    { line: 'Food cooks by itself. People do not clap by themselves.', pc: 'Click an empty patch of grill to spin.', touch: 'Tap an empty patch of grill to spin.', keys: ['press'], need: 2, tricks: ['spin'], praise: 'A little showing off. I permit it.', nudge: 'Anywhere on the bare steel will do. One quick press.',
      demo: (b, dt) => { if (!G.focus) goDo(b, dt, [.4, .6], () => b.trick('spin')); }, ev: { land: d => d.id === 'spin', fail: () => st.hint } }] },
  { id: 'press', title: 'Timed press', jp: '間', steps: [
    { line: 'Now throw the spatula. Catch it when the rings meet.', pc: 'Click to throw. Click again as the rings meet.', touch: 'Tap to throw. Tap again as the rings meet.', keys: ['press'], need: 3, praise: 'Still ten fingers. Excellent timing.', nudge: 'First press throws it. Then watch the outer ring shrink.',
      *run(k) { const h = k.hand; h.lift = 0; h.twirl = 0; yield k.choice({ opts: [{ id: 'go', label: 'Throw', act: 'tap' }] }); sfx('toss'); const at = [C(h.pos[0], -2.2, 2.2), .05, C(h.pos[2], -.2, .8)];
        const r = yield k.press({ at, T: st.hits ? 1 : 1.25, r: .36, onFly: u => { h.lift = Math.sin(C(u, 0, 1.06) / 1.06 * Math.PI) * 1.9; h.twirl = u * TF.TAU * 2; } }); h.lift = 0; h.twirl = 0;
        if (r.ok) { sfx('catch', { at }); cheer(at, r.q); } else { sfx('clang', { at }); fx('sparks', at, 14); TF.cam.shake(.25); yield k.wait(.3); } return r.ok; } }] },
  { id: 'egg', title: 'Egg catch', jp: '卵', steps: [
    { line: 'A golf ball first. Real chefs train this way. Fewer omelettes.', pc: 'Click to toss, then slide under the landing ring.', touch: 'Tap to toss, then slide under the landing ring.', keys: ['press'], need: 2, praise: 'Good. Now one that breaks.', nudge: 'Press to toss it. The ring shows where it lands.', run: juggle({ make: golf }) },
    { line: 'A real egg. Same hands, more consequences.', pc: 'Click to toss, then slide under the landing ring.', touch: 'Tap to toss, then slide under the landing ring.', keys: ['press'], need: 2, praise: 'The egg respects you. For now.', nudge: 'Press to toss it. The ring shows where it lands.', run: juggle({ make: () => food('egg'), splat: true, T: 1.2 }) }] },
  { id: 'crack', title: 'The crack', jp: '割り', steps: [
    { line: 'Throw it high. Meet it with the edge. Press to crack.', pc: 'Click to throw. Get under it, click as the rings meet.', touch: 'Tap to throw. Get under it, tap as the rings meet.', keys: ['press'], need: 2, praise: 'No shell. I checked. Twice.', nudge: 'Two jobs: stand in the ring, and press when it closes.',
      *run(k) { const e = k.prop(food('egg')); k.carry(e); yield k.choice({ opts: [{ id: 'go', label: 'Throw high', act: 'tap' }] }); k.drop(); sfx('toss'); const r = yield k.toss({ node: e, to: TF.STAGE, T: 1.4, H: 2.1, press: true, r: .5, spins: [1, 0, 1] });
        if (r.ok) { k.unprop(e); sfx('crack', { at: r.pos }); sfx('sizzle', { at: r.pos }); fx('burst', [r.pos[0], .3, r.pos[2]], '#fff2d8', 14); cheer(r.pos, r.q); const y = k.prop(food('yolk')); y.pos = [r.pos[0], .05, r.pos[2]]; fx('steam', r.pos, 5); yield k.wait(.9); k.unprop(y); return true; }
        if (r.caught) { k.carry(e); sfx('catch'); yield k.wait(.2); return false; } fx('splat', r.pos, '#ffb01e'); sfx('splat', { at: r.pos }); k.unprop(e); yield k.wait(.4); return false; } }] },
  { id: 'heart', title: 'Yolk heart', jp: '心', steps: [
    { line: 'Draw a heart. Guests melt. I have never understood why.', pc: 'Hold the button and draw along the dashes.', touch: 'Keep your finger down and draw along the dashes.', keys: ['press'], need: 1, noSlow: true, praise: 'My wife would have framed that one.', nudge: 'Start at the glowing dot. Keep the button down.', nudgeT: 'Start at the glowing dot. Keep the finger down.',
      *run(k) { const v = k.trace({ path: TF.shapes.heart(0, .42, .62), time: 14, wait: true, near: .12 }); st.ink = v; sfx('draw'); const r = yield v; if (r.ok) { cheer([0, .1, .4], r.q); fx('sparks', [0, .1, .4], 16, '#ffc94a'); yield k.wait(.7); } st.ink = null; return r.ok; },
      tick: () => drawInk() }] },
  { id: 'hold', title: 'Volcano pour', jp: '火山', steps: [
    { line: 'Hold to pour. Let go in the bright band. Then stand back.', pc: 'Hold the button. Let go inside the bright band.', touch: 'Press and hold. Let go inside the bright band.', keys: ['press'], need: 2, noSlow: true, praise: 'Eyebrows still attached. A clean pour.', nudge: 'Press and keep holding. Watch the band fill.',
      setup() { const v = food('volcano'); v.pos = [0, .02, .1]; TF.root.add(v); G.temp.push(v); },
      *run(k) { const at = [0, .05, .1]; let f = 0; const r = yield k.hold({ at, zone: [.6, .86], speed: st.miss > 2 ? .34 : .46, limit: 1e6, r: .78, onCharge: v => { if (v - f > .12) { f = v; fx('steam', [0, .75, .1], 2); sfx('pour'); } } });
        if (r.ok) { fx('fire', [0, .75, .1], { power: r.q === 'perfect' ? 2.4 : 1.7, dur: .8 }); sfx('volcano', { at }); cheer(at, r.q); TF.cam.punch(.35); yield k.wait(1); } else { fx('smoke', [0, .8, .1], 10); sfx('miss', { at }); yield k.wait(.5); } return r.ok; } }] },
  { id: 'flick', title: 'Flicks and Sky Flip', jp: '空', steps: [
    { line: 'A flick is a short, rude swipe. Follow the arrows.', pc: 'Swipe fast with the button down, or press {up} {left} {down} {right}.', touch: 'Swipe fast the way the arrows point.', keys: ['up', 'left', 'down', 'right'], need: 4, praise: 'Rude. Perfect.', nudge: 'Short and fast. Press, swipe, let go, all in one.',
      *run(k) { const dir = ['up', 'left', 'right', 'down'][st.hits % 4], r = yield new Flick({ dir, at: [0, .35] }); if (r.ok) { const h = k.hand; sfx('whoosh'); fx('ring', [0, .1, .35], TF.pal.trick); yield k.anim(.3, e => { h.twirl = e * TF.TAU; }); h.twirl = 0; } else st.hint = 'That went ' + r.dir + '. This one goes ' + dir + '.'; return r.ok; } },
    { line: 'Flick the food up. Higher flip, longer wait, bigger gasp.', pc: 'Point at the food, then flick up or press {up}. Catch it.', touch: 'Swipe up on the food, then drag to the ring.', keys: ['up'], need: 1, tricks: ['sky'], praise: 'They saw that from the street.', nudge: 'Start on the food and swipe straight up.',
      setup() { practice({ stages: 60, t: .3 }); }, demo: onDish(b => b.act('up')), ev: { land: d => d.id === 'sky' ? true : d.id === 'flip' ? 'That was a plain flip. Flick upward for the sky.' : undefined, fail: () => st.hint } }] },
  { id: 'second', title: 'Second hand', jp: '二刀', steps: [
    { line: 'You have two hands. Most forget. Juggle, and still turn the food.', pc: 'Keep catching. Press {second} or right click when the ring glows.', touch: 'Keep catching. Tap Second hand when the ring glows.', keys: ['second'], need: 2, noSlow: true, praise: 'Two hands, one brain. Rare.', nudge: 'The food behind is glowing. Press the second hand now.', button: ['second', 'Second hand'],
      setup() { practice({ stages: 60, side: 1.4 }); }, *run(k) { while (true) yield* juggle({ make: golf, tap: false, T: 1.5, H: 1.9, dist: .8 })(k); },
      /* the tutorial freezes other food while you are busy; here it must cook */
      tick(dt) { for (const d of G.dishes) if (d.phase === 'cook' && G.focus) d.t += dt; }, demoBusy(b) { if (b.t > st.dAt && G.dishes.some(d => d.phase === 'cook' && G.cookState(d).ph === 'ready')) { st.dAt = b.t + 1; I.cmd('second'); } },
      ev: { stride: () => true, deny: d => { if (d.id === 'second') { P.feedback = 'Not cooked yet. Wait for the glowing ring.'; P.tone = 'miss'; ping('feedback'); } } } }] },
  { id: 'kiai', title: 'Kiai', jp: '気合', steps: [
    { line: 'When the crowd is roaring, shout. From the stomach. Louder than me.', pc: 'Press {kiai} to shout.', touch: 'Tap Kiai to shout.', keys: ['kiai'], need: 1, praise: 'The lanterns shook. Good.', nudge: 'Your spirit is full. Let it out.', button: ['kiai', 'Kiai!'],
      setup() { const S = G.S; S.kiai = 100; S.kiaiFlag = true; TF.emit('kiaiReady', {}); }, demo: b => { if (b.t > st.dAt + .8) { st.dAt = b.t + 3; I.cmd('kiai'); } }, ev: { kiai: d => d.on ? true : undefined } },
    { line: 'See? The world slows down. Everything pays double. Use it.', pc: 'Time is slow. Catch two while it lasts.', touch: 'Time is slow. Catch two while it lasts.', keys: ['press'], need: 2, praise: 'Now you are dangerous.', nudge: 'Press to toss it. The ring shows where it lands.',
      setup() { if (G.S.kiaiT < 7) { if (!G.S.kiaiT) TF.emit('kiai', { on: true }); G.S.kiaiT = 7; } }, run: juggle({ make: golf, H: 1.9, dist: 1.4 }), end() { if (G.S.kiaiT > 0) { G.S.kiaiT = 0; TF.emit('kiai', { on: false }); } } }] },
  { id: 'shift', title: 'First shift', jp: '初陣', steps: [
    { line: 'Three guests. Forty-five seconds. I will be asleep nearby.', pc: 'Start food with {food1} or {food2}. Do tricks while it cooks.', touch: 'Tap a food to start it. Do tricks while it cooks.', keys: ['food1', 'food2', 'press', 'up', 'second'], need: 1, noSlow: true, praise: 'They ate. They clapped. Nobody burned. Open the doors.', none: 'Nobody ate. We open anyway. Next time, tap a food first.', shift: 45 }] }
];

/* what Genzo says during the first shift, once each */
const SHIFT = { food: ['Start an egg. Empty grills are only warm furniture.'], ready: ['Glowing ring. Tend it.'], late: ['It is waiting for you. Food does not forgive.'], idle: ['Food is cooking. Entertain them.'], plate: ['One fed. Start the next.'], trick: ['Good. Now a different trick. Repeats go stale.'], fail: ['It happens. Laugh first, then carry on.'], end: ['Ten seconds. Finish strong.'] };

/* ---------- drills for the training room ---------- */
const spot = (k, m = 2) => [(k.rng() - .5) * 2 * m, -.1 + k.rng() * .85];
const ACTS = {
  catch: { name: 'Catch', run: juggle({ make: golf, tap: false, T: 1.05, dist: 1.2 }) },
  crack: { name: 'Edge crack', *run(k) { const e = k.prop(food('egg')); k.carry(e); yield k.wait(.3); k.drop(); sfx('toss'); const r = yield k.toss({ node: e, to: spot(k, 1.4), T: 1.25, H: 2.2, press: true }); k.unprop(e); if (r.ok) { sfx('crack', { at: r.pos }); fx('burst', r.pos, '#fff2d8', 12); cheer(r.pos, r.q); } else { fx('splat', r.pos, '#ffb01e'); sfx('splat', { at: r.pos }); } return r.ok; } },
  press: { name: 'Timed press', *run(k) { const p = spot(k, 1.8), r = yield k.press({ at: [p[0], .05, p[1]], T: .7 + k.rng() * .5 }); if (r.ok) cheer([p[0], .1, p[1]], r.q); else sfx('miss'); return r.ok; } },
  hold: { name: 'Hold and release', *run(k) { const w = .5 + k.rng() * .25, r = yield k.hold({ at: [0, .05, .3], zone: [w, w + .16], speed: .8, limit: 1e6 }); if (r.ok) { fx('fire', [0, .1, .3], { power: 1.4, dur: .5 }); sfx('fire'); cheer([0, .1, .3], r.q); } else sfx('miss'); return r.ok; } },
  trace: { name: 'Drawing', *run(k) { const s = ['heart', 'circle', 'star', 'fish', 'wave'][Math.floor(k.rng() * 5)], v = k.trace({ path: TF.shapes[s](0, .42, .55), time: 6, wait: true }); st.ink = v; const r = yield v; if (r.ok) cheer([0, .1, .4], r.q); yield k.wait(.4); st.ink = null; return r.ok; } },
  aim: { name: 'Throw to a guest', *run(k) { const n = food('shrimp'), tg = () => Array.from({ length: Math.max(1, TF.guests.count()) }, (_, i) => ({ id: i, pos: TF.guests.mouth(i), r: .3, open: TF.guests.mouthOpen(i) })); k.prop(n); const r = yield k.aim({ node: n, targets: tg, T: .32, H: .45, time: 8 }); k.unprop(n); if (r.ok) { TF.guests.react(r.id, 'catch', .8); cheer([r.pos[0], .1, -1.2], r.q); } else sfx('miss'); return r.ok; } },
  rhythm: { name: 'Drum taps', *run(k) { let t = .9; const beats = Array.from({ length: 8 }, () => (t += k.rng() < .3 ? .26 : .5)), at = [[-.5, .4], [.5, .4]]; const r = yield k.rhythm({ beats, at, onHit: () => sfx('taiko') }); return r.ok; } },
  slice: { name: 'Slicing', *run(k) { const n = 5, strokes = Array.from({ length: n }, (_, i) => { const x = -1 + i * .5; return [[x + .08, -.15], [x - .08, .75]]; }); const r = yield k.slice({ strokes, time: 5, onCut: () => sfx('slice') }); return r.ok; } },
  push: { name: 'Push', *run(k) { const b = k.prop(golf()), y = k.rng() < .5 ? 1 : -1; b.pos = [-1.9, .15, .3]; const path = Array.from({ length: 21 }, (_, i) => { const u = i / 20; return [-1.9 + 3.8 * u, .3 + y * .35 * Math.sin(u * TF.TAU)]; }); const r = yield k.push({ path, node: b, onMove: (p, u) => { b.rot[2] = -u * 14; } }); if (!r.ok) yield* roll(k, b, b.pos.slice()); else k.unprop(b); return r.ok; } }
};
const HOWS = { catch: 'Slide under the landing ring.', crack: 'Be in the ring and press as it closes.', press: 'Press as the rings meet.', hold: 'Hold, then let go inside the bright band.', trace: 'Hold and draw along the dashes.', aim: 'Press on an open mouth.', rhythm: 'Press on every beat.', slice: 'Hold and sweep through each line.', push: 'Hold and drag along the arrows. Smoothly.' };

/* ---------- ownership and mastery (career module, if it has them) ---------- */
const owned = () => { try { const o = TF.career.owned && TF.career.owned(); return Array.isArray(o) ? o : o instanceof Set ? [...o] : o && Array.isArray(o.tricks) ? o.tricks : Object.keys(TF.trickDefs); } catch (e) { return Object.keys(TF.trickDefs); } };
const hasFood = id => { try { const c = TF.career, p = c.profile || {}; if (typeof c.ownsFood === 'function') return !!c.ownsFood(id); if (typeof c.foods === 'function') return c.foods().includes(id); if (Array.isArray(p.foods)) return p.foods.includes(id); } catch (e) { } return true; };
const mastery = id => { try { const m = TF.career.masteryOf, r = m && m(id); return r ? { rank: r.rank, name: r.rankName || '', p: C(r.p || 0), count: r.count, perfects: r.perfects, next: r.next } : null; } catch (e) { return null; } };

/* ---------- running a session ---------- */
/* `train` on the level object remembers where we are, so TF.retry comes back to the same lesson or drill */
const level = (kind, train) => ({ train, id: 'dojo_' + kind, name: kind === 'tutorial' ? 'First lessons' : 'Training room', venue: 'dojo', foods: [], party: ['granny', 'kid', 'uncle'], noOpener: true, dessert: false, stars: { tips: [1e9, 1e9, 1e9], plates: [99, 99, 99] } });
const reset = kind => { Object.keys(P).forEach(k => delete P[k]); Object.assign(P, blank(), { on: true, mode: kind === 'tutorial' ? 'lesson' : 'train' }); st = { on: true, kind, L: 0, s: 0, hits: 0, miss: 0, wait: 0, idle: 0, dAt: 0, demo: false, hint: '', run: null, speed: 1, auto: true, lab: false, said: {} }; };
T.startTutorial = (i = 0) => { TF.play(level('tutorial', { i: C(i | 0, 0, T.lessons.length - 1) }), { kind: 'tutorial', diff: 'easy', tricks: [] }); };
T.startTraining = (o = {}) => { TF.play(level('training', { o }), { kind: 'training', tricks: owned() }); };
T.stop = (toTitle = true) => { if (!st.on) return; const live = G.S && (G.S.kind === 'tutorial' || G.S.kind === 'training'); close(); if (live) { if (toTitle) TF.toTitle(); else G.quit(); } };
const close = () => { if (st.demo) TF.bot.stop(); st = { on: false }; G.tscale = 1; TF.hand.lift = 0; TF.hand.twirl = 0; P.on = false; P.mode = 'off'; P.buttons = []; ping('stop'); };
TF.on('mode', e => { if (st.on && e.kind !== 'tutorial' && e.kind !== 'training') close(); });
TF.on('opt', () => { if (st.on) refresh('opt'); });

/* clean grill between steps */
const wipe = () => { G.clear(); const h = TF.hand; h.lift = 0; h.twirl = 0; h.tilt = 0; st.run = null; st.ink = null; };
/* the HUD builds its food cards and meters once per session: ask it to rebuild when a step changes them */
const syncHud = () => { const S = G.S, k = [S.foods, S.noMeter, S.noClock].join(); if (st.hudKey === k) return; const first = st.hudKey === undefined; st.hudKey = k; const u = !first && !TF.simming && TF.mods.find(m => m.name === 'ui'); if (u && u.shiftStart) try { u.shiftStart(S); } catch (e) { TF.err(e, 'train hud'); } };
const lesson = () => T.lessons[st.L], step = () => lesson().steps[st.s];
const slow = () => { const s = step(); G.tscale = st.demo || s.noSlow || st.miss < 3 ? 1 : Math.max(.5, 1 - .15 * (st.miss - 2)); };
const NOBOT = { tricks: false, cook: false, second: false, kiai: false }, YESBOT = { tricks: true, cook: true, second: true, kiai: true };
const setPolicy = s => { if (TF.bot.on) { TF.bot.policy = Object.assign({}, TF.bot.policy, { only: null }, s ? YESBOT : NOBOT); TF.bot.think = TF.bot.t + .3; TF.bot.queue = []; st.dAt = TF.bot.t + .4; } };

const beginStep = () => { const S = G.S, s = step(); if (S.level.train) S.level.train.i = st.L; wipe(); st.hits = 0; st.miss = 0; st.wait = st.demo ? .3 : .6; st.next = null; st.idle = 0; st.hint = ''; st.nudged = false; P.feedback = ''; P.tone = ''; P.history = []; P.clock = null; P.meter = null;
  S.tricks = s.tricks || []; S.foods = []; S.lockInput = !(s.ev && !s.run && !s.button); S.noClock = true; S.noMeter = true; S.hand2 = /second|shift/.test(lesson().id); S.flagOn = lesson().id === 'kiai' && sm(); slow(); if (s.shift) beginShift(s); else if (s.setup) s.setup(); setPolicy(!!s.shift); syncHud(); refresh('step'); };
const beginShift = s => { const S = G.S; S.lockInput = false; S.foods = ['egg', 'shrimp'].filter(id => TF.routines[id]); S.tricks = ['spin', 'sky'].filter(id => id === 'sky' || TF.trickDefs[id]); S.noClock = false; S.noMeter = false; S.t = 0; if (TF.hand2) TF.hand2.busy = TF.hand2.t = 0; /* it was locked until a time on the old clock */ S.left = S.dur = s.shift; S.meter = 50; S.tips = S.plateTips = S.score = S.combo = 0; Object.keys(S.stats).forEach(k => { S.stats[k] = 0; }); S.stale = {}; S.cool = {}; S.kiai = 0; S.kiaiFlag = false; st.said = {}; st.wait = 0; st.shifting = true; st.coach = true; TF.emit('meter', { v: 0, meter: 50 }); ping('shift'); };
const talk = key => { if (st.said[key]) return; st.said[key] = 1; P.line = SHIFT[key][0]; ping('line'); };
const hit = () => { if (st.wait > 0 && st.next) return; const s = step(); st.idle = 0;
  if (st.demo) { st.demoHits = (st.demoHits || 0) + 1; if (st.demoHits < Math.min(s.need, 1)) return; st.next = endDemo; st.wait = .9; return; }
  st.hits++; P.hits = st.hits; if (!P.feedback || P.tone === 'miss') { P.feedback = ['Good.', 'Yes.', 'Again.'][st.hits % 3]; P.tone = 'good'; }
  if (st.hits >= s.need) { const n = G.S.stats, pr = s.none && !(n.perfect + n.good + n.over) ? isTouch() ? s.none : s.none.replace('tap', 'click') : s.praise; P.line = pr; P.mode = 'praise'; if (sm()) { P.feedback = pr; P.tone = 'good'; } sfx('ui_ok'); TF.guests && TF.guests.react && TF.guests.react('all', 'clap', .5); st.next = nextStep; st.wait = Math.max(1.5, .5 + pr.length * .045); } else st.wait = .35; refresh('hit', true); };
const miss = hint => { if (st.wait > 0 && st.next) return; if (st.demo) { st.wait = .3; return; } st.miss++; st.idle = 0; P.feedback = hint || st.hint || 'Not quite. Again.'; P.tone = 'miss'; st.wait = .55; slow(); refresh('miss', true); };
const nextStep = () => { const s = step(); if (s.end) s.end(); st.shifting = st.coach = false; if (st.s < lesson().steps.length - 1) { st.s++; } else if (st.L < T.lessons.length - 1) { st.L++; st.s = 0; sfx('star'); } else return complete(); P.mode = 'lesson'; beginStep(); };
const complete = () => { if (st.demo) TF.bot.stop(); wipe(); const S = G.S; S.noClock = true; S.noMeter = true; S.lockInput = true; st.over = true; st.shifting = st.coach = false; st.demo = false; if (TF.bot.on) TF.bot.stop(); G.tscale = 1; P.mode = 'complete'; P.clock = P.meter = null; S.foods = []; syncHud(); save.done = true; TF.save.set('train', save); fx('confetti', [0, 1.6, .2], 70); sfx('gong'); yell('victory');
  try { const c = TF.career || {}, f = c.finishTutorial || c.completeTutorial; if (f) P.reward = f.call(c); } catch (e) { TF.err(e, 'completeTutorial'); } refresh('complete'); };
/* "Watch it done": the practice partner plays through the same input layer, then hands back */
const demo = () => { if (st.over || st.demo || TF.bot.on) return; st.demo = true; st.demoHits = 0; TF.bot.start(1, NOBOT, 11); if (st.kind === 'tutorial') { const h = st.hits, m = st.miss; beginStep(); st.keepH = h; st.keepM = m; P.mode = 'demo'; st.demoEnd = step().shift ? 14 : 30; } else { P.mode = 'demo'; st.fresh = true; st.demoEnd = st.lab ? 10 : 25; wipe(); drillSetup(); } refresh('demo'); };
const endDemo = () => { st.demo = false; TF.bot.stop(); if (st.kind === 'tutorial') { P.mode = 'lesson'; const h = st.keepH, m = st.keepM; beginStep(); st.hits = P.hits = Math.min(h || 0, step().need - 1); st.miss = m || 0; slow(); P.feedback = 'Your turn.'; } else { P.mode = 'train'; wipe(); drillSetup(); P.feedback = 'Your turn.'; } P.tone = 'good'; refresh('demo'); };

/* ---------- training room ---------- */
const bestKey = () => st.lab ? 'lab' : st.drill.kind + ':' + st.drill.id;
const setDrill = (kind, id) => { const ok = kind === 'lab' || (kind === 'trick' && (TF.trickDefs[id] || id === 'flip')) || (kind === 'food' && TF.routines[id]) || (kind === 'act' && ACTS[id]); if (!ok) { kind = 'act'; id = 'catch'; } st.lab = kind === 'lab'; st.drill = { kind, id }; if (G.S.level.train) G.S.level.train.o = { [kind]: id || true }; wipe(); P.streak = 0; P.history = []; P.lane = null; P.chain = ''; P.feedback = ''; st.miss = 0; st.runs = 0; P.best = save.best[bestKey()] || 0; P.picker.open = false; if (st.demo) endDemo(); else drillSetup(); refresh('drill'); };
const mains = () => TF.routineList.map(r => r.id).filter(id => st.all || hasFood(id));
/* the HUD has eight food keys; 'Other food' turns the page */
const menuPage = () => { const l = mains(), n = Math.ceil(l.length / 6) || 1; st.page = (st.page || 0) % n; return l.slice(st.page * 6, st.page * 6 + 6); };
const drillSetup = () => { const S = G.S, d = st.drill, all = st.all ? Object.keys(TF.trickDefs) : owned(); S.noClock = true; S.noMeter = true; S.cool = {}; S.stale = {}; S.combo = 0; st.wait = .6; st.next = null; st.fresh = true; st.landed = st.failed = false; st.was = false; st.chain = []; G.tscale = st.speed;
  S.foods = st.lab ? menuPage() : d.kind === 'food' ? [d.id] : []; S.tricks = st.lab || d.kind === 'food' ? all : d.kind === 'trick' ? [d.id] : []; S.lockInput = d.kind === 'act' || (d.kind === 'trick' && st.auto && !dishTrick(d.id)); setPolicy(st.lab || d.kind === 'food'); if (d.kind === 'food') TF.bot.policy.tricks = TF.bot.policy.kiai = false;
  if (d.kind === 'trick' && dishTrick(d.id)) practice({ stages: 400, t: .3 }); syncHud(); };
const dishTrick = id => id === 'flip' || id === 'sky';
const attempt = ok => { st.runs++; if (st.demo) { if (!st.lab) { st.next = endDemo; st.wait = .9; } return; } P.streak = ok ? P.streak + 1 : 0; if (ok && !TF.bot.on && st.speed === 1 && TF.opt.speed >= 1 && !st.dirty && P.streak > P.best) { P.best = P.streak; save.best[bestKey()] = P.best; TF.save.set('train', save); } st.dirty = false; if (ok && P.streak % 5 === 0) sfx('star'); refresh(ok ? 'hit' : 'miss', true); };
const drillTick = () => { const S = G.S, d = st.drill, busy = !!G.focus; if (st.wait > 0 || (P.picker.open && !busy && !st.demo)) return;
  if (d.kind === 'act') { if (!busy && !st.run) launch(ACTS[d.id].run(G.kit(null, 'drill')), ok => { attempt(!!ok && ok !== 'error'); st.wait = Math.max(st.wait, .45); }); return; }
  if (d.kind === 'trick') { if (dishTrick(d.id)) { if (st.landed || st.failed) { attempt(!st.failed); st.landed = st.failed = false; } return; }
    const on = busy && G.focus.info.id === d.id; if (st.was && !on) { st.was = false; if (st.landed || st.failed) attempt(!st.failed); st.landed = st.failed = false; st.wait = Math.max(st.wait, .7); return; } if (on) { st.was = true; return; }
    if ((st.auto || st.demo) && !busy) { const t = TF.trickDefs[d.id]; if (t && t.run) { G.run(t.run(G.kit(null, d.id)), { id: d.id, trick: true }); st.was = !!G.focus; if (!st.was) st.wait = .7; } } return; }
  if (d.kind === 'food' && !busy && !G.dishes.length) { S.cool = {}; if (st.was && st.failed) { attempt(false); } st.was = true; st.failed = false; st.wait = .8; G.startDish(d.id); } };
const launch = (gen, end) => { let over = false; const r = G.run(gen, { id: 'practice', act: st.kind }, v => { over = true; st.run = null; if (st.on) end(v); }); st.run = over ? null : r; };

TF.on('land', d => { if (!st.on || d.quiet) return; if (st.kind === 'training') { if (st.lab) { st.chain.push(d.name); if (st.chain.length > 5) st.chain.shift(); P.chain = st.chain.join('  ›  '); if (!st.demo) { P.streak = G.S.combo; if (!TF.bot.on && st.speed === 1 && TF.opt.speed >= 1 && P.streak > P.best) { P.best = P.streak; save.best.lab = P.best; TF.save.set('train', save); } } ping('hit'); } else if (st.drill.kind === 'trick' && (d.id === st.drill.id || !dishTrick(st.drill.id))) st.landed = true; } else if (st.shifting && !d.beat) talk('trick'); });
TF.on('fail', () => { if (!st.on) return; if (st.kind === 'training') { st.failed = true; if (st.lab) { P.streak = 0; st.chain = []; } } else if (st.shifting) talk('fail'); });
TF.on('burn', () => { if (st.on && st.kind === 'training') { st.failed = true; if (!st.demo) { P.feedback = 'Burnt. Scrape it off with a tap and start again.'; P.tone = 'miss'; ping('feedback'); } } });
TF.on('comboEnd', () => { if (st.on && st.lab) { st.chain = []; P.chain = ''; P.streak = 0; ping('hit'); } });
TF.on('dishDone', e => { if (!st.on) return; if (st.kind === 'training' && !st.lab && st.drill.kind === 'food') { st.was = false; const ok = !st.failed && e.d.q !== 'over'; if (!st.demo) { P.feedback = 'Plate: ' + ({ perfect: 'perfect.', good: 'good.', over: 'overdone.' }[e.d.q] || e.d.q); P.tone = e.d.q === 'over' ? 'miss' : e.d.q; } attempt(ok); st.failed = false; } });
TF.on('dishStart', () => { if (st.shifting && P.how.text) { P.how.text = ''; ping('line'); } }); TF.on('plate', () => { if (st.shifting) talk('plate'); }); TF.on('dishReady', () => { if (st.shifting) talk('ready'); }); TF.on('dishLate', () => { if (st.shifting) talk('late'); });
/* lesson steps listen to real game events */
['land', 'fail', 'early', 'plate', 'stride', 'kiai', 'deny'].forEach(ev => TF.on(ev, d => { if (!st.on || st.kind !== 'tutorial' || st.over || !G.S || G.S.kind !== 'tutorial') return; const s = step(); if (!s.ev || !s.ev[ev] || (st.wait > 0 && st.next)) return; const r = s.ev[ev](d); if (r === true) hit(); else if (typeof r === 'string') miss(r); }));

TF.mod({ name: 'train',
  shiftStart(S) { if (S.kind !== 'tutorial' && S.kind !== 'training') { if (st.on) close(); return; } const p = S.level.train || (S.level.train = {}); reset(S.kind);
    if (S.kind === 'tutorial') { S.noFail = true; st.L = p.i || 0; beginStep(); } else { const o = p.o || {}; if (o.trick) setDrill('trick', o.trick); else if (o.food) setDrill('food', o.food); else if (o.act) setDrill('act', o.act); else if (o.lab) setDrill('lab'); else setDrill('act', 'catch'); } ping('start'); },
  update(dt, S) { if (!st.on || S.kind !== st.kind) return; if (!st.t0) st.t0 = performance.now(); const b = TF.bot;
    if (st.wait > 0) { st.wait -= dt; if (st.wait <= 0 && st.next) { const f = st.next; st.next = null; f(); return; } }
    if (st.demo) { st.demoEnd -= dt; if (st.demoEnd <= 0) { endDemo(); return; } }
    if (st.kind === 'training') { drillTick(); drawInk(); if (b.on && st.drill.kind === 'trick' && dishTrick(st.drill.id) && !G.focus) { b.think = b.t + 9; onDish(q => q.act(st.drill.id === 'sky' ? 'up' : 'tap'))(b, dt); } return; }
    if (st.over) return; const s = step(); if (s.tick) s.tick(dt); if (st.shifting) return shiftTick(dt);
    if (b.on) { if (!G.focus) { b.think = b.t + 9; if (s.demo && !(st.wait > 0)) s.demo(b, dt); } else if (s.demoBusy) s.demoBusy(b, dt); }
    if (s.run && !st.run && !G.focus && !(st.wait > 0)) launch(s.run(G.kit(null, 'lesson')), v => { if (v === 'error' || v) hit(); else miss(st.hint); });
    /* standing still for a while: a more specific word */
    st.idle += dt; if (st.idle > 9 && !st.nudged && !st.demo && !(st.wait > 0)) { st.nudged = true; P.feedback = (isTouch() && s.nudgeT) || s.nudge || ''; P.tone = 'hint'; refresh('nudge', true); } },
  frame() { if (paint) { paint = false; draw(); } else if (st.on && ui && ui.hidden !== hide()) draw(); }
});
const shiftTick = dt => { const S = G.S; st.idle = G.focus ? 0 : st.idle + dt; S.meter = Math.max(18, S.meter); const c = Math.ceil(S.dur - S.t); if (c !== P.clock || Math.abs(P.meter - S.meter) > 2) { P.clock = c; P.meter = Math.round(S.meter); ping('clock'); } if (S.t > 1.5 && !G.dishes.length && !G.focus) talk('food'); if (st.idle > 2.5 && G.dishes.length) talk('idle'); if (c <= 10) talk('end'); if (S.t >= S.dur - .05) { S.noClock = true; if (st.demo) endDemo(); else { st.shifting = false; wipe(); S.lockInput = true; st.wait = 0; hit(); } } };

/* ---------- panel state ---------- */
const refresh = (change, keep) => { const b = [], add = (id, label, on, kind) => b.push({ id, label, on: !!on, kind: kind || '' }); P.speed = st.speed;
  if (st.kind === 'tutorial') { const L = lesson(), s = step(); P.title = L.title; P.jp = L.jp; P.step = st.L + 1; P.n = T.lessons.length; P.sub = st.s + 1; P.subn = L.steps.length; P.need = s.need; P.hits = st.hits; P.tag = (s.tricks || []).includes('sky') ? ['Flick up', 'Swipe up'] : null; if (!keep) P.line = st.over ? P.reward && P.reward.first ? 'Lessons over. You will do. Spatula Spin is yours: ' + (isTouch() ? 'tap' : 'click') + ' the empty grill.' : 'Lessons over. You will do. Do not let it go to your head.' : s.line;
    P.how = { pc: words(s.pc), touch: words(s.touch), text: '' }; P.keys = s.keys.map(a => ({ act: a, key: TF.keyName(a) }));
    if (st.over) { P.title = 'Ready to work'; P.jp = '合格'; P.how = { pc: '', touch: '' }; P.keys = []; add('finish', 'Open the restaurant', true, 'main'); add('room', 'Training room'); add('restart', 'Lessons again'); }
    else if (st.demo) add('mine', 'My turn', true, 'main'); else if (st.shifting) { add('next', 'Finish'); if (!sm()) add('quit', 'Leave'); } else { if (s.button && !((s.button[0] === 'second' || sm()) && TF.ui && TF.ui.hud)) add(s.button[0], s.button[1], true, 'main'); add('watch', sm() ? 'Watch' : 'Watch it done'); if (st.L || st.s) add('back', 'Back'); add('next', st.L === T.lessons.length - 1 ? 'Finish' : 'Skip'); if (!sm()) add('quit', 'Leave'); }
  } else { const d = st.drill, own = owned(), t = TF.trickDefs[d.id], r = TF.routines[d.id], locked = d.kind === 'trick' ? !dishTrick(d.id) && !own.includes(d.id) || (d.id === 'sky' && !own.includes('sky')) : d.kind === 'food' ? !hasFood(d.id) : false, name = st.lab ? 'Combo lab' : d.kind === 'act' ? ACTS[d.id].name : d.id === 'flip' ? 'Flip' : nameOf(d.id);
    P.title = name; P.jp = st.lab ? '連' : (t || r || {}).jp || '稽古'; P.step = P.n = 0; P.need = 0; P.drill = { kind: d.kind, id: d.id, name, locked }; P.tag = d.id === 'sky' && !st.lab ? ['Flick up', 'Swipe up'] : null;
    P.line = locked ? 'Not yours yet. Try it here for nothing, buy it later.' : st.lab ? 'Everything you know, no clock. Never the same trick twice.' : d.kind === 'food' ? 'Same dish until your hands know it.' : 'Again. And again. That is the secret. Disappointing, yes?';
    const how = st.lab ? (sm() ? 'Mix tricks and food.' : 'Tricks and food in any order. Different tricks build the combo.') : d.kind === 'act' ? HOWS[d.id] : d.kind === 'food' ? (r && r.blurb) || '' : (t && (typeof t.how === 'string' ? t.how : '')) || ''; P.how = { pc: words(how), touch: words(how).replace(/\bpress\b/g, 'tap').replace(/\bPress\b/g, 'Tap') }; P.keys = d.kind === 'trick' && t && t.seq ? t.seq.map(a => ({ act: a, key: TF.binds[a] ? TF.keyName(a) : a })) : [];
    P.mastery = d.kind === 'act' || st.lab ? null : mastery(d.id);
    if (st.demo) add('mine', 'My turn', true, 'main'); else { add('pick', sm() ? (P.picker.open ? 'Close' : 'Drills') : 'Change drill', P.picker.open, 'main'); if (!(sm() && P.picker.open)) { add('watch', sm() ? 'Watch' : 'Watch it done'); if (d.kind === 'trick' && !dishTrick(d.id)) add('auto', sm() ? 'Auto' : 'Auto start', st.auto, 'toggle'); if (st.lab) add('all', sm() ? '+ Locked' : 'Include locked', st.all, 'toggle'); } } add('speed50', '50%', st.speed === .5, 'speed'); add('speed75', '75%', st.speed === .75, 'speed'); add('speed100', '100%', st.speed === 1, 'speed'); if (st.lab && !st.demo) { if (mains().length > 6 && !(sm() && P.picker.open)) add('menu', sm() ? 'More food' : 'Other food'); if (!(TF.ui && TF.ui.hud)) menuPage().forEach(id => add('food:' + id, nameOf(id), false, 'food')); } if (!sm()) add('quit', 'Leave');
    const it = (k, id, label, lock) => ({ id: 'drill:' + k + ':' + id, label, on: !st.lab && d.kind === k && d.id === id, locked: !!lock });
    P.picker.groups = [{ name: 'Free', items: [{ id: 'drill:lab:lab', label: 'Combo lab', on: st.lab, locked: false }] }, { name: 'Tricks', items: [...new Set(['flip', ...Object.keys(TF.trickDefs)])].map(id => it('trick', id, id === 'flip' ? 'Flip' : nameOf(id), id !== 'flip' && !own.includes(id))) }, { name: 'Food', items: TF.routineList.map(q => it('food', q.id, q.name, !hasFood(q.id))) }, { name: 'Single moves', items: Object.keys(ACTS).map(id => it('act', id, ACTS[id].name)) }]; }
  P.how.text = isTouch() ? P.how.touch : P.how.pc; P.buttons = b; ping(change); };

T.do = id => { if (!st.on) return false; const m = /^(\w+):(.+)$/.exec(id); sfx('ui_ok');
  if (id === 'watch') demo(); else if (id === 'mine') endDemo(); else if (id === 'quit') T.stop(); else if (id === 'finish') { const U = TF.ui, c = TF.career; if (U && U.home && U.show && c && c.suggested) { T.stop(false); U.home('career'); U.show('brief', c.suggested().id); } else T.stop(); } else if (id === 'room') T.startTraining(); else if (id === 'restart') T.startTutorial(0);
  else if (id === 'second' || id === 'kiai') { if (!TF.bot.on) I.cmd(id); }
  else if (id === 'next' && st.kind === 'tutorial' && !st.over) { if (st.demo) { st.demo = false; TF.bot.stop(); } st.next = null; nextStep(); }
  else if (id === 'back' && st.kind === 'tutorial' && !st.over) { if (st.s) st.s--; else if (st.L) { st.L--; st.s = 0; } P.mode = 'lesson'; st.shifting = st.coach = false; beginStep(); }
  else if (st.kind !== 'training') return false;
  else if (id === 'pick') { P.picker.open = !P.picker.open; refresh('pick', true); } else if (id === 'auto') { st.auto = !st.auto; wipe(); drillSetup(); refresh('drill'); } else if (id === 'all') { st.all = !st.all; wipe(); drillSetup(); refresh('drill'); }
  else if (id === 'menu') { st.page = (st.page || 0) + 1; G.S.foods = menuPage(); syncHud(); refresh('menu', true); }
  else if (/^speed\d+$/.test(id)) { st.speed = +id.slice(5) / 100; G.tscale = st.speed; P.streak = 0; st.dirty = !!G.focus; refresh('speed'); }
  else if (m && m[1] === 'food') { if (!TF.bot.on) { G.S.cool = {}; G.startDish(m[2]); } } else if (m && m[1] === 'drill') { const q = m[2].split(':'); setDrill(q[0], q[1]); } else return false;
  return true; };

/* ---------- the built-in panel ---------- */
const CSS = `
.tr-panel{--cream:#f7ead6;--ink:#2a1220;--red:#e8412c;--gold:#ffc94a;position:absolute;left:16px;top:var(--tr-top,92px);width:276px;color:var(--cream);font:500 14px/1.4 "Zen Kaku Gothic New",system-ui,sans-serif;pointer-events:none;z-index:6;background:linear-gradient(165deg,rgba(62,26,45,.93),rgba(34,13,26,.93));border-radius:6px 18px 6px 18px;box-shadow:0 10px 30px rgba(8,2,6,.5),inset 0 0 0 1px rgba(255,201,74,.2);padding:12px 14px 12px;box-sizing:border-box;-webkit-user-select:none;user-select:none}
.tr-panel[hidden]{display:none}.tr-panel *{box-sizing:border-box}
.tr-head{display:flex;gap:10px;align-items:center}.tr-face{width:52px;height:52px;flex:none;border-radius:50%;background:#7d2a2a;overflow:hidden;box-shadow:0 0 0 2px var(--gold)}
.tr-face svg{display:block;width:100%;height:100%}.tr-t{min-width:0;flex:1}.tr-title{font:400 18px/1.15 "Dela Gothic One",system-ui,sans-serif;text-wrap:balance}
.tr-title small{font:500 13px/1 "Zen Kaku Gothic New",system-ui,sans-serif;color:#e2bfa6;margin-left:4px}.tr-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between}.tr-spd{display:flex;gap:6px;margin-top:8px}.tr-spd:empty{display:none}
.tr-meta{font-size:12px;color:#e2bfa6;display:flex;gap:8px;justify-content:space-between;font-variant-numeric:tabular-nums}
.tr-line{margin:9px 0 0;font-size:15px;line-height:1.35;font-weight:500}.tr-how{margin:8px 0 0;padding:7px 9px;border-radius:8px;background:rgba(255,201,74,.13);color:#ffe3a1;font-weight:700;line-height:1.35}
.tr-keys{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}.tr-panel .tr-keys kbd,#ui .tr-panel .tr-keys kbd{font:700 12px/1 "Zen Kaku Gothic New",system-ui,sans-serif;color:var(--ink);background:var(--cream);border-radius:5px;padding:5px 7px;box-shadow:0 2px 0 #b99f86;text-transform:capitalize}
.tr-pips{display:flex;gap:6px;margin-top:9px}.tr-pips i{width:22px;height:8px;border-radius:4px;background:rgba(247,234,214,.2)}.tr-pips i.on{background:var(--gold)}
.tr-fb{margin-top:8px;font-weight:700;font-size:14px;min-height:20px;line-height:1.35}.tr-fb.miss{color:#ffb49b}.tr-fb.perfect{color:#fff2b0}.tr-fb.good,.tr-fb.ok{color:#bfeaff}.tr-fb.hint{color:var(--gold)}
.tr-lane{display:block;width:100%;height:50px;margin-top:6px}.tr-nums{display:flex;gap:16px;margin-top:6px;align-items:baseline}.tr-nums b{font:400 22px/1 "Dela Gothic One",system-ui,sans-serif;color:var(--gold);margin-right:5px;font-variant-numeric:tabular-nums}.tr-nums span{font-size:12px;color:#e2bfa6}
.tr-chain{margin-top:6px;font-size:13px;font-weight:700;color:#ffe3a1;min-height:18px}.tr-bar{height:6px;border-radius:3px;background:rgba(247,234,214,.18);margin-top:5px;overflow:hidden}.tr-bar i{display:block;height:100%;background:var(--gold)}
.tr-lock{display:inline-block;margin-top:8px;font-size:12px;font-weight:700;color:var(--ink);background:var(--gold);border-radius:4px;padding:2px 7px}
.tr-btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.tr-panel button{pointer-events:auto;font:700 13px/1 "Zen Kaku Gothic New",system-ui,sans-serif;color:var(--cream);background:rgba(247,234,214,.13);border:0;border-radius:7px;padding:0 11px;min-height:34px;cursor:pointer;touch-action:manipulation}
.tr-panel button:hover{background:rgba(247,234,214,.25)}.tr-panel button:active{transform:translateY(1px)}.tr-panel button:focus-visible{outline:3px solid var(--gold);outline-offset:2px}
.tr-panel button.main{background:#cf3320;color:#fff}.tr-panel button.main:hover{background:var(--red)}.tr-panel button.speed.on,.tr-panel button.toggle.on,.tr-pick button.on{background:var(--gold);color:var(--ink)}
.tr-pick{margin-top:8px;max-height:min(420px,46vh);overflow:auto;pointer-events:auto;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:#a8715a transparent}.tr-pick h4{margin:8px 0 5px;font-size:12px;font-weight:700;color:#e2bfa6}.tr-pick div{display:flex;flex-wrap:wrap;gap:5px}
.tr-pick button.lock{background:none;box-shadow:inset 0 0 0 1px rgba(255,201,74,.5);color:#ffe3a1}.tr-pick svg{width:10px;height:11px;margin-right:5px;vertical-align:-1px}
.tr-big{font-size:16px}.tr-big .tr-line{font-size:17px}.tr-big .tr-fb,.tr-big .tr-how{font-size:16px}
@media (pointer:coarse) and (min-width:641px) and (min-height:481px){.tr-panel button{min-height:44px;font-size:14px}.tr-btns,.tr-spd{gap:8px}.tr-meta,.tr-nums span,.tr-pick h4,.tr-lock{font-size:13px}.tr-pick div{gap:8px}}
@media (max-height:620px){.tr-panel{top:var(--tr-top,64px);padding:9px 12px}.tr-face{width:40px;height:40px}.tr-line{font-size:14px;margin-top:6px}.tr-lane{height:44px}}
/* first shift: a slim coach card that leaves the crowd lantern alone */
.tr-panel.tr-coach{left:112px;width:236px;padding:9px 12px}.tr-coach .tr-title{display:none}.tr-coach .tr-face{width:34px;height:34px}.tr-coach .tr-btns{margin-top:7px}
@media (min-width:641px) and (max-width:760px) and (min-height:481px){.tr-panel{left:8px;right:8px;width:auto;top:var(--tr-top,calc(8px + env(safe-area-inset-top)));padding:8px 10px;border-radius:5px 14px 5px 14px}.tr-face{width:38px;height:38px}.tr-title{font-size:16px}.tr-line{margin-top:5px;font-size:14px}.tr-how{margin-top:5px;padding:5px 8px;font-size:13px}.tr-keys{display:none}.tr-pips{position:absolute;right:12px;top:34px;margin:0}.tr-pips i{width:14px;height:6px}.tr-fb{margin-top:5px;font-size:13px;min-height:18px}
.tr-btns{margin-top:6px;}.tr-panel button{flex:none;min-height:40px}.tr-lane{height:40px;margin-top:2px}.tr-nums{margin-top:0;gap:12px}.tr-row{flex-wrap:nowrap}.tr-spd{margin-top:2px}.tr-spd button{padding:0 9px}.tr-panel [data-p=mast]{display:none}.tr-train .tr-line{display:none}.tr-panel.tr-coach{left:72px;right:118px;width:auto;padding:6px 10px;margin-top:16px}.tr-coach .tr-head,.tr-coach .tr-how,.tr-coach .tr-fb{display:none}.tr-coach .tr-line{margin:0;font-size:13px;line-height:1.3}.tr-coach .tr-btns{margin-top:4px}.tr-panel.tr-coach button{min-height:34px}}
`;
/* Old Genzo: headband, eyebrows, opinions */
const FACE = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 64c2-13 12-17 24-17s22 4 24 17z" fill="#f3e9da"/><path d="M25 48l7 10 7-10z" fill="#c98a62"/><ellipse cx="32" cy="32" rx="17" ry="20" fill="#dc9f74"/><ellipse cx="14.500" cy="33" rx="3.500" ry="5" fill="#cc8c62"/><ellipse cx="49.500" cy="33" rx="3.500" ry="5" fill="#cc8c62"/><path d="M14 25c0-12 8-18 18-18s18 6 18 18c-11-4-25-4-36 0z" fill="#e9b184"/><path d="M13.500 21.500c12-5 25-5 37 0v6c-12-5-25-5-37 0z" fill="#f7ead6"/><circle cx="32" cy="20.800" r="3" fill="#e8412c"/><path d="M50 22l8-3-3 5 4 3-9-1z" fill="#f7ead6"/><path d="M17.500 31c4-3.500 8-3 11-.5l-1 2.500c-3-1.500-6-1.500-9 0z" fill="#f4f0ea"/><path d="M46.500 31c-4-3.500-8-3-11-.5l1 2.500c3-1.500 6-1.500 9 0z" fill="#f4f0ea"/><path d="M20 36q4-2.500 7 0M37 36q3-2.500 7 0" stroke="#4a2318" stroke-width="1.800" fill="none" stroke-linecap="round"/><path d="M30 35q-1.500 5 2 5.500 3.500-.5 2-5.500z" fill="#c98a62"/><path d="M32 42c-3-2-9-1-12 7 5-1 9-2 12-4 3 2 7 3 12 4-3-8-9-9-12-7z" fill="#f4f0ea"/><path d="M28 48q4 2 8 0" stroke="#7d3b2c" stroke-width="1.600" fill="none" stroke-linecap="round"/><path d="M29 51q3 9 3 9t3-9z" fill="#f4f0ea"/></svg>';
const LOCK = '<svg viewBox="0 0 10 11" aria-hidden="true"><path d="M1 5h8v6H1z" fill="currentColor"/><path d="M3 5V3.500a2 2 0 014 0V5" stroke="currentColor" stroke-width="1.300" fill="none"/></svg>';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ENDS = { press: ['early', 'late'], catch: ['left', 'right'], hold: ['short', 'over'], score: ['poor', 'clean'] };
/* last 12 attempts on one line: middle = perfect for timing, right = perfect for scores. Shape backs up colour. */
const lane = () => { if (!P.lane) return ''; const l = P.history.filter(e => e.type === P.lane), e = ENDS[P.lane], sc = P.lane === 'score', W = 248, X = x => W / 2 + x * (W / 2 - 12); let s = '<svg class="tr-lane" viewBox="0 0 248 50" role="img" aria-label="Last attempts, ' + e[0] + ' to ' + e[1] + '"><rect x="0" y="6" width="248" height="26" rx="6" fill="rgba(247,234,214,.1)"/><rect x="' + (sc ? 206 : 98) + '" y="6" width="' + (sc ? 42 : 52) + '" height="26" ' + (sc ? 'rx="6" ' : '') + 'fill="rgba(255,201,74,.28)"/>' + (sc ? '' : '<path d="M124 6v26" stroke="#ffc94a" stroke-width="1.500"/>');
  l.forEach((q, i) => { const x = X(q.x), n = l.length - 1 - i, o = Math.max(.3, 1 - n * .08), c = q.q === 'perfect' ? TF.pal.perfect : q.ok ? TF.pal.good : TF.pal.bad, r = n ? 4.5 : 7; s += '<g opacity="' + o.toFixed(2) + '" transform="translate(' + x.toFixed(1) + ' 19)">' + (q.q === 'perfect' ? '<path d="M0 ' + -r * 1.2 + 'L' + r * 1.2 + ' 0 0 ' + r * 1.2 + ' ' + -r * 1.2 + ' 0z" fill="' + c + '"/>' : q.ok ? '<circle r="' + r + '" fill="' + c + '"/>' : '<path d="M' + -r * .8 + ' ' + -r * .8 + 'L' + r * .8 + ' ' + r * .8 + 'M' + r * .8 + ' ' + -r * .8 + 'L' + -r * .8 + ' ' + r * .8 + '" stroke="' + c + '" stroke-width="2.600" stroke-linecap="round"/>') + '</g>'; });
  return s + '<text x="2" y="46" font-size="12" fill="#e2bfa6">' + e[0] + '</text><text x="246" y="46" font-size="12" text-anchor="end" fill="#e2bfa6">' + e[1] + '</text></svg>'; };
let ui = null; const part = {};
const build = () => { const host = document.getElementById('ui') || document.getElementById('stage'); if (!host) return; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); ui = document.createElement('section'); ui.className = 'tr-panel'; ui.setAttribute('aria-label', 'Lessons and training'); ui.hidden = true;
  ui.innerHTML = '<div class="tr-head"><div class="tr-face">' + FACE + '</div><div class="tr-t"><div class="tr-meta" data-p="meta"></div><div class="tr-title" data-p="title"></div></div></div><div data-p="body"></div><div data-p="fb" aria-live="polite"></div><div data-p="lane"></div><div class="tr-row"><div data-p="nums"></div><div class="tr-spd" data-p="spd" role="group" aria-label="Speed"></div></div><div data-p="mast"></div><div class="tr-btns" data-p="btns"></div><div data-p="pick"></div>'; ui.querySelectorAll('[data-p]').forEach(e => { part[e.dataset.p] = { e, h: null }; });
  ui.addEventListener('click', e => { const b = e.target.closest('button[data-id]'); if (b) { b.blur(); if (st.t0 && e.timeStamp - st.t0 > 350) T.do(b.dataset.id); /* the second tap of a double tap on the button that led here */ } }); host.appendChild(ui); };
const put = (k, h) => { const p = part[k]; if (p.h !== h) { p.h = h; p.e.innerHTML = h; } };           // only touch what changed, so buttons survive a press
const hide = () => !st.on || !T.ownPanel || G.paused;
const btn = b => '<button type="button" data-id="' + esc(b.id) + '" class="' + b.kind + (b.on ? ' on' : '') + '"' + (b.kind === 'speed' || b.kind === 'toggle' ? ' aria-pressed="' + b.on + '"' : '') + '>' + esc(b.label) + '</button>';
const draw = () => { if (!ui) build(); if (!ui) return; ui.hidden = hide(); if (ui.hidden) return; const tr = st.kind === 'training'; ui.className = 'tr-panel' + (TF.opt.bigText ? ' tr-big' : '') + (tr ? ' tr-train' : '') + (st.coach && TF.ui && TF.ui.hud ? ' tr-coach' : '') + (tr && P.picker.open ? ' tr-open' : '') + (P.feedback && !st.over ? ' fbk' : '');
  put('meta', '<span>' + (P.mode === 'demo' ? 'Watching Genzo' : tr ? 'Training room' : st.over ? 'Genzo' : 'Lesson ' + P.step + ' of ' + P.n) + '</span>' + (P.clock !== null && !st.coach ? '<span>' + P.clock + ' s</span>' : ''));
  const pk = tr && P.picker.open;                  // the drill list needs the room, so the rest steps aside
  put('title', esc(P.title) + ' <small lang="ja">' + esc(P.jp) + '</small>');
  put('body', pk ? '' : (sm() && st.coach && P.how.text ? '' : '<p class="tr-line">' + esc(P.line) + '</p>') + (P.how.text ? '<p class="tr-how">' + esc(P.how.text) + '</p>' : '') + (!isTouch() && P.keys.length && !tr && !st.coach ? '<div class="tr-keys">' + P.keys.map(k => '<kbd>' + esc(k.act === 'press' ? 'Click / ' + k.key : k.key) + '</kbd>').join('') + '</div>' : '') + (P.need > 1 ? '<div class="tr-pips" role="img" aria-label="' + P.hits + ' of ' + P.need + ' done">' + Array.from({ length: P.need }, (_, i) => '<i class="' + (i < P.hits ? 'on' : '') + '"></i>').join('') + '</div>' : '') + (P.meter !== null && !(TF.ui && TF.ui.hud) ? '<div class="tr-meta" style="margin-top:8px"><span>Audience</span></div><div class="tr-bar"><i style="width:' + P.meter + '%"></i></div>' : '') + (P.drill && P.drill.locked ? '<span class="tr-lock">Trying it out, not owned</span>' : ''));
  put('fb', st.over || pk ? '' : '<div class="tr-fb ' + P.tone + '">' + esc(P.feedback) + '</div>');
  put('lane', !tr || pk ? '' : lane() + (st.lab ? '<div class="tr-chain">' + esc(P.chain) + '</div>' : ''));
  put('nums', !tr || pk ? '' : '<div class="tr-nums"><div><b>' + P.streak + '</b><span>' + (st.lab ? 'combo' : 'in a row') + '</span></div><div><b>' + P.best + '</b><span>best' + (st.speed < 1 ? ' at 100%' : '') + '</span></div></div>');
  put('spd', !tr || pk ? '' : P.buttons.filter(b => b.kind === 'speed').map(btn).join(''));
  put('mast', !tr || pk || !P.mastery ? '' : '<div class="tr-meta" style="margin-top:8px"><span>Mastery: ' + esc(P.mastery.name || P.mastery.rank) + '</span>' + (P.mastery.next ? '<span>' + P.mastery.count + ' of ' + P.mastery.next.count + '</span>' : '') + '</div><div class="tr-bar"><i style="width:' + Math.round(P.mastery.p * 100) + '%"></i></div>');
  put('btns', P.buttons.filter(b => b.kind !== 'speed').map(btn).join('')); put('pick', P.picker.open ? '<div class="tr-pick">' + P.picker.groups.map(g => '<h4>' + g.name + '</h4><div>' + g.items.map(i => '<button type="button" data-id="' + esc(i.id) + '" class="' + (i.on ? 'on' : '') + (i.locked ? ' lock' : '') + '"' + (i.locked ? ' aria-label="' + esc(i.label) + ', locked, free to try"' : '') + '>' + (i.locked ? LOCK : '') + esc(i.label) + '</button>').join('') + '</div>').join('') + '</div>' : ''); };
})();

