/* page-side finger: a program (t, verb) -> {x,y} | null runs once per frame and becomes pointer events on the page's own listeners.
   Same path as a real touch from the listener on (checked against DevTools touches in real.js). */
exports.inject = p => p.evaluate(() => {
  const G = TF.game, I = TF.input, el = document.getElementById('hit');
  TF.on('toss', e => { window.LASTTO = e.to.slice(); }); let sd = 1; window.SEED = n => { sd = n >>> 0 || 1; }; const rnd = window.RND = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  window.GAUSS = (s = 1) => { const u = Math.max(1e-9, rnd()), v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * s; };
  const ev = window.EV = (type, x, y, id = 1, prim = true) => { if (window.REC) REC.push([window.FR || 0, type, +x.toFixed(2), +y.toFixed(2), id]); const h = document.elementFromPoint(x, y); el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: window.PTR || 'touch', isPrimary: prim || window.PTR === 'mouse', clientX: x, clientY: y, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, width: 40, height: 40 })); return h; };
  let cur = {}, uid = 10; /* like a browser: a touch is primary when no other touch was down as it landed; every new touch gets a new id */
  const set = (slot, f) => { const c = cur[slot]; if (f && !c) { const prim = !Object.keys(cur).length; cur[slot] = { x: f.x, y: f.y, id: ++uid, prim }; ev('pointerdown', f.x, f.y, uid, prim); } else if (f && c) { if (f.x !== c.x || f.y !== c.y) ev('pointermove', f.x, f.y, c.id, c.prim); c.x = f.x; c.y = f.y; } else if (!f && c) { delete cur[slot]; ev('pointerup', c.x, c.y, c.id, c.prim); } }; window.TOUCH = set;
  window.SC = p => { const q = TF.cam.project(p.length === 2 ? [p[0], .05, p[1]] : p), r = I.rect; return { x: q.x + r.left, y: q.y + r.top }; };
  /* gen(k) -> generator with one verb; prog(t, v, st) -> finger or null; hz = frame rate the phone manages */
  window.TRIAL = (gen, prog, o = {}) => { if (window.ONLYGEN) return ONLYGEN(gen); cur = {}; I.down = false; I.now += 1; G.freeAt = 0; let res, done = false; const k = G.kit(null, 't'), st = {}; G.run(gen(k), { id: 't' }, v => { res = v; done = true; }); let t = 0; window.FR = 0; const hz = o.hz || 60, max = o.max || 9;
    while (!done && t < max) { const f = prog(t - (window.LATE || 0), G.focus && G.focus.v, st); if (f && f.multi) { f.multi.forEach((q, i) => { if (!q) set(i + 1, q); }); f.multi.forEach((q, i) => { if (q) set(i + 1, q); }); } else set(1, f); if (done) break; const n = Math.round(120 / hz); for (let i = 0; i < n / 2; i++) { TF.debug.advance(1 / 60); window.FR++; } t += n / 120; }
    window.CLEAN = Object.keys(cur).length > 0; for (const id of Object.keys(cur)) set(id, null); if (G.focus) { G.focus.kill(); G.focus = null; } I.down = false; TF.tricks.reader.reset(); G.dishes.length = 0; return res; };
  /* tap at time t0 for `sec` */
  window.TAPAT = (t, t0, p, sec = .09) => t >= t0 && t < t0 + sec ? p : null;
});
/* slow smooth wobble with a given standard deviation, for tracing */
