/* real touches (CDP Input.dispatchTouchEvent) on the page, in exact game time.
   const L=require('./lib.js'); const s=await L.open('iphoneP',{html,capture,save,opts,brain:true});
   s.down(x,y,id) s.move(x,y,id) s.up(id) s.cancel()   finger positions in CSS px of the page
   s.adv(sec)      step the game as the real loop does at FPS frames a second (s.fps(n))
   s.drive(max)    let the page-side finger (brain.js) decide, send what it does as real touches */
const H = require('../h.js'), fs = require('fs'), path = require('path');
exports.H = H; exports.done = H.done;
exports.MM = { iphoneP: .166, iphoneL: .166, sePortrait: .156, seL: .156, pixelP: .160, pixelL: .160, smallP: .179, smallL: .179 };
exports.open = async (prof, o = {}) => {
  const init = o.loop ? () => { let now = 1000, q = [], id = 0; const real = performance.now.bind(performance); window.__real = real; performance.now = () => window.__fake ? now : real(); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => { if (!window.__fake) return raf(cb); q.push(cb); return ++id; }; window.__fake = false; window.TAKE = () => { now = real(); window.__fake = true; return new Promise(r => raf(() => raf(r))); }; window.FRAME = ms => { now += ms; const l = q; q = []; for (const f of l) f(now); }; window.WAITING = () => q.length; } : undefined;
  const s = await H.open(prof, Object.assign({ html: 'index.html', capture: !o.loop }, o, init ? { init } : {})); s.name = prof; s.cdp = await s.c.newCDPSession(s.p); const T = new Map(); s.T = T; s.sent = 0;
  const pt = (x, y, id) => ({ x, y, id, radiusX: 9, radiusY: 9, force: .5 }), send = (type, touchPoints) => { s.sent++; return s.cdp.send('Input.dispatchTouchEvent', { type, touchPoints }); };
  s.down = async (x, y, id = 0) => { T.set(id, pt(x, y, id)); await send('touchStart', [...T.values()]); };
  s.move = async (x, y, id = 0) => { if (!T.has(id)) return; T.set(id, pt(x, y, id)); await send('touchMove', [...T.values()]); };
  s.up = async (id = 0) => { const g = T.get(id); T.delete(id); if (g) await send('touchEnd', T.size ? [g] : []); };
  s.cancel = async () => { if (!T.size) return; T.clear(); await send('touchCancel', []); };
  s.wait = ms => new Promise(r => setTimeout(r, ms));
  await s.eval(() => {
    const G = TF.game, I = TF.input, STEP = 1 / 120; window.FPS = 60; window.FR = 0;
    document.querySelectorAll('#load').forEach(e => { if (TF.capture) e.hidden = true; });
    /* one frame of the real loop (99_main.js), without drawing */
    window.STEPALL = dt => { TF.dt = dt; I.tick(dt); TF.bot.update(dt); G.update(dt * (G.S && G.S.kind !== 'demo' ? TF.opt.speed : 1)); };
    window.ADV = (real = 1 / FPS) => { if (!G.paused) { const n = window.FIXED ? Math.max(1, Math.round(real / STEP)) : Math.max(1, Math.ceil(real / STEP - .15)), d = window.FIXED ? STEP : real / n; for (let i = 0; i < n; i++) STEPALL(d); } TF.particles.update(G.paused ? 0 : real); TF.gl.time += real; TF.hook('frame', real); TF.cam.update(real); if (++FR % 8 === 0) TF.particles.clear(); };
    window.LOG = []; window.T0 = 0; const push = (k, d) => { if (LOG.length < 6000) LOG.push(Object.assign({ k, t: +(I.now).toFixed(3) }, d)); };
    TF.on('input', e => { if (e.type !== 'move') push('in', { ty: e.type, dir: e.d && e.d.dir, src: e.d && e.d.src }); });
    for (const n of ['land', 'fail', 'early', 'deny', 'tend', 'stride', 'plate', 'throw', 'dishStart', 'dishDone', 'trickStart', 'kiai', 'kiaiReady', 'burn', 'pause', 'second', 'scrape', 'phase', 'dishReady', 'dishLate', 'comboLost', 'train']) TF.on(n, d => { if (n === 'train' && /clock|feedback|line/.test(d.change)) return; push(n, { id: d && (d.id || (d.d && d.d.id)), name: d && d.name, q: d && d.q, line: d && d.line, hit: d && d.hit, on: d && d.on, phase: d && d.phase, ch: d && d.change }); });
    window.KIND = v => v.beats ? 'rhythm' : v.strokes ? 'slice' : v.pts ? 'trace' : v.zone ? 'hold' : v.a && v.a.targets ? 'throw' : v.targets ? 'aim' : v.opts ? 'choice' : v.to && v.spins ? (v.press ? 'catch+tap' : 'catch') : v.max && v.path ? 'push' : v.per && v.amp ? 'swing' : v.win && v.at ? 'press' : v.cx !== undefined && v.d !== undefined ? 'wipe' : v.dir && v.on !== TF.Verb.prototype.on ? 'flickdir' : v.label && v.at && v.time ? 'flick' : v.to ? 'reach' : v.l ? 'par' : 'other';
    const fin = TF.Verb.prototype.finish; TF.Verb.prototype.finish = function (r) { if (!this.done) { const k = KIND(this); if (r && typeof r === 'object' && r.ok !== undefined && !Array.isArray(r)) push('verb', { v: k, ok: r.ok, why: r.why, q: r.q, err: r.err === undefined ? undefined : +(+r.err).toFixed(3), n: r.n, of: r.of, hits: r.hits, score: r.score === undefined ? undefined : +r.score.toFixed(2), d: r.d === undefined ? undefined : +(+r.d).toFixed(2), r: r.r === undefined ? undefined : +(+r.r).toFixed(2), who: G.focus ? G.focus.info.id : this.__who, act: G.focus && G.focus.info.act, hab: this.__hab, lag: +(I.lag || 0).toFixed(3) }); else if (k === 'choice') push('choice', { r: typeof r === 'string' ? r : '?', by: this.__hab }); } return fin.call(this, r); };
    window.SC = p => { const q = TF.cam.project(p.length === 2 ? [p[0], .05, p[1]] : p); return { x: q.x + I.rect.left, y: q.y + I.rect.top + (window.SCOFF || 0) }; };
    /* a table for one test: chosen foods, no clock to speak of */
    window.PLAY = (o = {}, k = {}) => { TF.play(Object.assign({ id: 'x', name: 'x', venue: 'dojo', foods: ['egg', 'steak', 'shrimp', 'onion'], party: ['kid', 'granny', 'uncle', 'sumo'], noOpener: true, dessert: false, dur: 9999, mods: { requests: 0 } }, o), Object.assign({ seed: 3, kind: 'shift' }, k)); };
  });
  if (o.loop) { await s.p.waitForFunction(() => window.TF && TF.ready, null, { timeout: 60000 }); await s.eval(async () => { TF.gl.__render = TF.gl.render; TF.gl.render = () => { }; await TAKE(); let c = 0; window.ADV = (real = 1 / FPS) => { FRAME(real * 1000); if (++FR % 8 === 0) TF.particles.clear(); }; for (let i = 0; i < 3; i++) FRAME(16.6667); if (!WAITING()) throw Error('no loop'); }); }
  s.fps = n => s.eval(n => { FPS = n; }, n);
  s.adv = sec => s.eval(sec => { const n = Math.max(1, Math.round(sec * FPS)); for (let i = 0; i < n; i++) ADV(); }, sec);
  s.log = () => s.eval(() => { const l = LOG.slice(); LOG.length = 0; return l; });
  s.draw = () => s.eval(() => { TF.debug.draw(); });
  s.sc = p => s.eval(p => SC(p), p);
  /* finger gestures, 60 steps a second whatever the frame rate */
  s.tap = async (x, y, sec = .08, id = 0) => { await s.down(x, y, id); await s.adv(sec); await s.up(id); };
  s.swipe = async (x0, y0, x1, y1, sec = .12, id = 0, keep) => { await s.down(x0, y0, id); const n = Math.max(2, Math.round(sec * 60)); for (let i = 1; i <= n; i++) { await s.adv(1 / 60); const u = i / n; await s.move(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, id); } if (!keep) await s.up(id); };
  s.glide = async (x1, y1, sec = .4, id = 0) => { const a = T.get(id), n = Math.max(2, Math.round(sec * 60)); for (let i = 1; i <= n; i++) { await s.adv(1 / 60); const u = i / n, e = u * u * (3 - 2 * u); await s.move(a.x + (x1 - a.x) * e, a.y + (y1 - a.y) * e, id); } };
  s.where = sel => s.eval(sel => { const e = [...document.querySelectorAll(sel)].find(q => { const r = q.getBoundingClientRect(); return r.width && getComputedStyle(q).visibility === 'visible'; }); if (!e) return null; const r = e.getBoundingClientRect(); return { x: (Math.max(0, r.left) + Math.min(innerWidth, r.right)) / 2, y: (Math.max(0, r.top) + Math.min(innerHeight, r.bottom)) / 2, w: r.width, h: r.height, l: r.left, t: r.top }; }, sel);
  if (o.brain) { await s.eval(fs.readFileSync(path.join(__dirname, 'brain.js'), 'utf8')); }
  /* the page-side finger decides; every change is sent as a real touch */
  s.drive = async (maxFrames = 1e9, ms = 55000) => { const t0 = Date.now(); let n = 0; while (Date.now() - t0 < ms && n < maxFrames) { const r = await s.eval(k => GO(k), Math.min(600, maxFrames - n)); n = n + r.n; if (r.ch) for (const [k, id, x, y] of r.ch) { if (k === 'd') await s.down(x, y, id); else if (k === 'm') await s.move(x, y, id); else await s.up(id); } if (r.done) return true; } return false; };
  return s;
};
exports.run = f => f().then(() => { exports.done(); process.exit(0); }).catch(e => { console.error(e); process.exit(1); });
fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
exports.save = (n, o) => fs.writeFileSync(path.join(__dirname, 'out', n), typeof o === 'string' ? o : JSON.stringify(o));
exports.load = n => JSON.parse(fs.readFileSync(path.join(__dirname, 'out', n)));
exports.OPT = { quality: 'low' };
