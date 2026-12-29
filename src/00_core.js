/* TeppanYaki: Freestyle — core: namespace, maths, bus, saves, settings, palette, input */
window.TF = window.TF || {};
(() => {
'use strict';
const TF = window.TF;
/* ---------- small helpers ---------- */
TF.PI = Math.PI; TF.TAU = Math.PI * 2;
TF.clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
TF.lerp = (a, b, t) => a + (b - a) * t;
TF.smooth = (a, b, v) => { const t = TF.clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
TF.damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
TF.rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);   // visual only
TF.pick = a => a[Math.floor(Math.random() * a.length)];
TF.ease = {
  out: t => 1 - (1 - t) ** 3, in: t => t * t * t, inOut: t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2,
  back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, elastic: t => t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-10 * t) * Math.sin((t * 10 - .75) * 2.094) + 1,
  bounce: t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; }
};
/* seeded generator: use TF.rng(seed) for anything that must repeat (daily shift, level scripts) */
TF.rng = seed => { let s = (seed >>> 0) || 1; const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.range = (a, b) => a + f() * (b - a); f.int = (a, b) => Math.floor(f.range(a, b + 1)); f.pick = a => a[Math.floor(f() * a.length)]; return f; };
TF.hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/* ---------- event bus ---------- */
const subs = {};
TF.on = (ev, fn) => { (subs[ev] = subs[ev] || []).push(fn); return () => { subs[ev] = subs[ev].filter(f => f !== fn); }; };
TF.emit = (ev, d) => { const l = subs[ev]; if (l) for (const f of l.slice()) { try { f(d || {}); } catch (e) { TF.err(e, 'event ' + ev); } } };
TF.errors = [];
TF.err = (e, where) => { const m = where + ': ' + (e && e.stack || e); if (TF.errors.length < 60) TF.errors.push(m); console.error(m); };

/* ---------- modules: every content file registers one; hooks are all optional ----------
   init()               once, after GL is ready
   venue(def)           a venue is about to be shown
   shiftStart(S)        a shift (or training/tutorial) begins
   update(dt, S)        fixed game step (1/120 s of game time), only while a shift runs
   frame(dt)            once per drawn frame in real seconds, in every mode (also title)
   shiftEnd(S, result)  */
TF.mods = []; TF.dt = 1 / 120;   /* length of the current rule step, s */
TF.mod = m => { TF.mods.push(m); return m; };
TF.hook = (name, a, b) => { for (const m of TF.mods) if (m[name]) { try { m[name](a, b); } catch (e) { TF.err(e, (m.name || '?') + '.' + name); } } };

/* ---------- saves ---------- */
const mem = {}, PRE = 'tyfree_';
TF.save = {
  get(k, d) { try { const v = localStorage.getItem(PRE + k); if (v !== null) return JSON.parse(v); } catch (e) { } return k in mem ? mem[k] : d; },
  set(k, v) { mem[k] = v; try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch (e) { } },
  clear() { for (const k in mem) delete mem[k]; try { Object.keys(localStorage).filter(k => k.startsWith(PRE)).forEach(k => localStorage.removeItem(k)); } catch (e) { } }
};
/* ---------- settings: read TF.opt.x, write TF.setOpt('x', v) (emits 'opt') ---------- */
const mq = q => { try { return matchMedia(q).matches; } catch (e) { return false; } };
TF.optDefaults = { diff: 'normal', cb: false, motion: mq('(prefers-reduced-motion:reduce)'), flash: false, quality: 'auto', master: .9, music: .7, sfx: .9, voice: .9, crowd: .7, subs: true, bigText: false, speed: 1, assist: false, shake: 1, haptics: true, hints: true, holdToggle: false, contrast: false, leftHand: false, fps: false, binds: null };
TF.opt = Object.assign({}, TF.optDefaults, TF.save.get('opt', {}));
TF.setOpt = (k, v) => { TF.opt[k] = v; TF.save.set('opt', TF.opt); if (k === 'cb' || k === 'contrast') TF.applyPalette(); TF.emit('opt', { k, v }); };

/* ---------- signal palette: ALWAYS use TF.pal.x for gameplay signals so colourblind mode works ---------- */
const STD = { cook: '#7fb4d8', ready: '#53e08a', late: '#ff9d2e', burnt: '#ff3d2e', gold: '#ffc94a', perfect: '#fff2b0', good: '#8de8ff', bad: '#ff4d3d', aim: '#ffffff', trick: '#ff5f9e', kiai: '#ffb000' };
const CB = { cook: '#b9b3c4', ready: '#4db8ff', late: '#ffb000', burnt: '#e867b5', gold: '#ffe27a', perfect: '#ffffff', good: '#9fd8ff', bad: '#e867b5', aim: '#ffffff', trick: '#c9a2ff', kiai: '#ffe27a' };
TF.pal = {}; TF.applyPalette = () => { Object.assign(TF.pal, TF.opt.cb ? CB : STD); TF.emit('palette'); }; TF.applyPalette();
/* dash pattern per cooking phase: shape backs up colour. 0 = solid */
TF.palDash = { cook: 0, ready: 12, late: 28, burnt: 6 };

/* ---------- colour ---------- */
TF.hex = h => { if (Array.isArray(h)) return h; if (typeof h === 'number') return [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]; h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255]; };
TF.lin = h => TF.hex(h).slice(0, 3).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);   // sRGB hex -> linear rgb
TF.mixHex = (a, b, t) => { const x = TF.hex(a), y = TF.hex(b); return x.map((v, i) => v + (y[i] - v) * t); };

/* ---------- vectors & matrices (column major, plain arrays) ---------- */
const V = TF.v = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
};
const M = TF.m = {
  id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mul(a, b, o) { o = o || new Float32Array(16); for (let c = 0; c < 4; c++) { const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3]; for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * x + a[4 + r] * y + a[8 + r] * z + a[12 + r] * w; } return o; },
  /* rotation order Y * X * Z */
  trs(p, r, s, o) { o = o || new Float32Array(16); const cx = Math.cos(r[0]), sx = Math.sin(r[0]), cy = Math.cos(r[1]), sy = Math.sin(r[1]), cz = Math.cos(r[2]), sz = Math.sin(r[2]);
    o[0] = (cy * cz + sy * sx * sz) * s[0]; o[1] = cx * sz * s[0]; o[2] = (-sy * cz + cy * sx * sz) * s[0]; o[3] = 0;
    o[4] = (-cy * sz + sy * sx * cz) * s[1]; o[5] = cx * cz * s[1]; o[6] = (sy * sz + cy * sx * cz) * s[1]; o[7] = 0;
    o[8] = sy * cx * s[2]; o[9] = -sx * s[2]; o[10] = cy * cx * s[2]; o[11] = 0; o[12] = p[0]; o[13] = p[1]; o[14] = p[2]; o[15] = 1; return o; },
  persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
  ortho(l, r, b, t, n, f) { return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]); },
  look(e, c, up = [0, 1, 0]) { const z = V.norm(V.sub(e, c)), x = V.norm(V.cross(up, z)), y = V.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]); },
  inv(m) { const o = new Float32Array(16), a = m, b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6], b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14]; let d = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; d = d ? 1 / d : 0;
    o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d; o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d; o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d; o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d; return o; },
  point: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14], m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]]
};

/* ---------- input ----------
   One vocabulary for mouse, touch and keys. The game receives:
   down / up / move  (pointer button, or Space as a second button at the pointer position)
   tap, hold, flick{dir:'up'|'down'|'left'|'right'}   (gestures; WASD / arrows send flicks)
   cmd names: second, kiai, bail, pause, food1..food8 */
TF.bindDefaults = { press: 'Space', up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', second: 'KeyF', kiai: 'KeyQ', bail: 'KeyE', food1: 'Digit1', food2: 'Digit2', food3: 'Digit3', food4: 'Digit4', food5: 'Digit5', food6: 'Digit6', food7: 'Digit7', food8: 'Digit8', pause: 'Escape' };
TF.binds = Object.assign({}, TF.bindDefaults, TF.opt.binds || {});
TF.setBind = (act, code) => { for (const k in TF.binds) if (TF.binds[k] === code && k !== act) TF.binds[k] = TF.binds[act]; TF.binds[act] = code; TF.setOpt('binds', TF.binds); };
TF.resetBinds = () => { TF.binds = Object.assign({}, TF.bindDefaults); TF.setOpt('binds', null); };
TF.keyName = act => { const c = TF.binds[act] || act; return ({ Space: 'Space', Escape: 'Esc', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' })[c] || c.replace(/^Key|^Digit/, '').replace('Numpad', 'Num '); };
const I = TF.input = {
  x: 0, y: 0, nx: 0, ny: 0, g: [0, 0, .5], down: false, touch: (() => { try { return matchMedia('(pointer:coarse)').matches; } catch (e) { return false; } })(), vx: 0, vy: 0, rect: { left: 0, top: 0, width: 1280, height: 720 },
  sink: null,            // game sets this: fn(type, data)
  hist: [], downAt: 0, dx0: 0, dy0: 0, moved: 0, held: false, spaceDown: false, now: 0,
  /* a finger: where it is (fx, fy on the glass, fg on the grill), where it landed (fdx, fdy), how far it strayed. The pointer sits `off` px away from it: just above the fingertip, or exactly on the thing the finger picked up (a verb answers grab) */
  fx: 0, fy: 0, fg: [0, 0, .5], fdx: 0, fdy: 0, fmoved: 0, off: [0, -34], mx: 0, my: 0, mvAt: 0, pid: null, calm: true, lag: 0, late: [],
  /* true for a finger only: not the mouse, not a key, not the practice partner */
  get thumb() { return I.touch && !(TF.bot && TF.bot.on); },
  /* a phone shows the picture late and reports the finger late. The player's own timed taps tell by how much: the middle one of the last 15, 0 to 100 ms, is taken off */
  due(e) { if (!I.thumb) return e; const r = e - I.lag; if (Math.abs(e) < .2) { I.late.push(e); if (I.late.length > 15) I.late.shift(); if (I.late.length > 5) I.lag = TF.clamp(I.late.slice().sort((a, b) => a - b)[I.late.length >> 1] - .01, 0, .1); } return r; },
  /* put the pointer at (x, y) while the finger stays where it is */
  carry(x, y) { I.off = [x - I.fx, y - I.fy]; I.to(x, y); },
  send(type, d = {}) { TF.emit('input', { type, d }); if (I.sink) try { I.sink(type, d); } catch (e) { TF.err(e, 'input ' + type); } },
  /* pointer position in CSS px relative to the stage */
  to(x, y) { if (Math.hypot(x - I.mx, y - I.my) > 6) { I.mx = x; I.my = y; I.mvAt = I.now; } I.x = x; I.y = y; I.nx = x / I.rect.width * 2 - 1; I.ny = 1 - y / I.rect.height * 2; if (TF.cam) I.g = TF.cam.grillAt(I.nx, I.ny); I.hist.push([I.now, x, y]); while (I.hist.length > 2 && I.now - I.hist[0][0] > .12) I.hist.shift(); const h = I.hist[0], dt = Math.max(.008, I.now - h[0]); I.vx = (x - h[1]) / dt; I.vy = (y - h[2]) / dt; if (I.down) I.moved = Math.max(I.moved, Math.hypot(x - I.dx0, y - I.dy0)); I.send('move'); },
  press(src = 'ptr') { if (I.down) return; I.down = true; I.src = src; I.downAt = I.mvAt = I.now; I.dx0 = I.x; I.dy0 = I.y; I.moved = 0; I.held = false; I.hist = [[I.now, I.x, I.y]]; I.send('down', { src }); },
  release(src = 'ptr') { if (!I.down || I.src !== src) return; I.down = false; const t = I.now - I.downAt, unit = I.rect.height, sp = Math.hypot(I.vx, I.vy), ddx = I.x - I.dx0, ddy = I.y - I.dy0, dist = Math.hypot(ddx, ddy);
    I.send('up', { src, t });
    if (src === 'ptr' && I.thumb) { const fx = I.fx - I.fdx, fy = I.fy - I.fdy, far = Math.hypot(fx, fy); if (t < .7 && far > 20 && far > t * 50) I.send('flick', { dir: Math.abs(fx) > Math.abs(fy) ? (fx > 0 ? 'right' : 'left') : (fy > 0 ? 'down' : 'up'), src }); else if (!I.held && t < .5 && far <= 20 && I.fmoved < 32) I.send('tap', { src }); return; }
    if (src === 'ptr' && dist > unit * .045 && sp > unit * .55 && t < .7) I.send('flick', { dir: Math.abs(ddx) > Math.abs(ddy) ? (ddx > 0 ? 'right' : 'left') : (ddy > 0 ? 'down' : 'up'), src });
    else if (t < .28 && dist < unit * .045) I.send('tap', { src }); },
  cmd(name) { I.send(name === 'up' || name === 'down' || name === 'left' || name === 'right' ? 'flick' : name, { dir: name, src: 'key' }); },
  tick(dt) { I.now += dt; const f = I.thumb && I.src === 'ptr'; if (I.down && !I.held && I.now - I.downAt > (f ? .32 : .26) && (f ? I.fmoved < 14 : I.moved < I.rect.height * .045)) { I.held = true; I.send('hold', { src: I.src }); } }
};
TF.bindInput = el => {
  const bot = () => TF.bot && TF.bot.on; const at = e => { const r = I.rect = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; I.touch = e.pointerType === 'touch'; I.mouse = e.pointerType === 'mouse'; if (!I.touch) return [x, y]; I.fx = x; I.fy = y; if (TF.cam) I.fg = TF.cam.grillAt(x / r.width * 2 - 1, 1 - y / r.height * 2); if (I.down) I.fmoved = Math.max(I.fmoved, Math.hypot(x - I.fdx, y - I.fdy)); return [x + I.off[0], y + I.off[1]]; };
  const verb = () => TF.game && TF.game.focus && TF.game.focus.v, mine = e => e.pointerType === 'touch' ? e.pointerId === I.pid : e.isPrimary;
  addEventListener('pointerdown', e => { I.touch = e.pointerType === 'touch'; I.mouse = e.pointerType === 'mouse'; }, true);
  /* a finger lands. The newest finger plays, so a thumb resting on the glass blocks nothing; only a hold or a stroke in progress keeps its finger. Drums take every finger */
  const land = e => { const v = verb(); I.touch = true; if (I.down && I.src === 'ptr' && I.pid !== null && I.pid !== e.pointerId) { if (v && v.thumbs) { I.send('down', { src: 'ptr', extra: true }); return; } if (v && ((v.grip && v.grip()) || (v.keep && v.keep()))) return; I.release('ptr'); } else if (I.down) return;
    I.pid = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (_) { } I.fmoved = 0; I.off = [0, -34]; at(e); I.fdx = I.fx; I.fdy = I.fy; const w = verb(); I.calm = !w || w.on === TF.Verb.prototype.on; I.off = (w && w.grab && w.grab(I.fx, I.fy)) || [0, -34]; I.to(...at(e)); I.press('ptr'); };
  const lost = e => { if (e.pointerType === 'touch') { if (e.pointerId !== I.pid) return; I.pid = null; } if (I.down) { I.down = false; I.send('up', { src: 'ptr', t: 9 }); } };
  el.addEventListener('pointermove', e => { if (mine(e) && !bot()) I.to(...at(e)); });
  el.addEventListener('pointerdown', e => { if (bot()) return; if (e.pointerType === 'touch') return land(e); if (!e.isPrimary) return; if (e.button === 2) { I.cmd('second'); return; } if (e.button) return; try { el.setPointerCapture(e.pointerId); } catch (_) { } I.to(...at(e)); I.press('ptr'); });
  /* a thumb that taps a card and slides on to the grill without lifting */
  el.addEventListener('pointerenter', e => { if (e.pointerType === 'touch' && e.buttons && !bot() && !I.down && I.pid === null && verb()) land(e); });
  const up = e => { if (!mine(e) || bot()) return; I.to(...at(e)); I.release('ptr'); if (e.pointerType === 'touch') I.pid = null; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', lost); el.addEventListener('lostpointercapture', e => { if (e.pointerType === 'touch') lost(e); });
  /* iOS: the magnifier, double-tap zoom and the edge swipe start from an unclaimed touch. Pointer events still arrive */
  el.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); document.addEventListener('gesturestart', e => { if (I.touch) e.preventDefault(); });
  el.addEventListener('contextmenu', e => e.preventDefault());
  /* while one mouse button is down, the other one sends no pointerdown or pointerup of its own, only the old mouse events */
  el.addEventListener('mousedown', e => { if (bot() || (e.buttons & 3) !== 3) return; if (e.button === 2) I.cmd('second'); else if (!e.button) { I.to(...at(e)); I.press('ptr'); } });
  el.addEventListener('mouseup', e => { if (!bot() && !e.button && e.buttons) { I.to(...at(e)); I.release('ptr'); } });
  addEventListener('keydown', e => {
    if (TF.capturingKey) return; const t = e.target; if (t && /INPUT|SELECT|TEXTAREA/.test(t.tagName) && e.code !== 'Escape') return;
    const arrows = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }; let act = null; for (const k in TF.binds) if (TF.binds[k] === e.code) act = k; if (!act) act = arrows[e.code];
    if (!act) return; if (bot() && act !== 'pause') return; const playing = TF.game && TF.game.running; if (!playing) { if (act === 'pause') I.cmd('pause'); return; }   // menus keep native keys
    e.preventDefault(); if (e.repeat) return; if (act === 'press') { I.spaceDown = true; I.press('key'); } else I.cmd(act);
  });
  addEventListener('keyup', e => { if (e.code === TF.binds.press && I.spaceDown) { I.spaceDown = false; I.release('key'); } });
  addEventListener('blur', () => { if (I.down) { I.down = false; I.spaceDown = false; I.send('up', { src: I.src, t: 9 }); } });
};
})();

