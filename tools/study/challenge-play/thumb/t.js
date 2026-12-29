/* Real touches through the DevTools protocol, in exact game time.
   const T=require('./t.js'); const t=await T.open('iphoneP',{html}); await t.down(x,y); await t.adv(.05); await t.move(..); await t.up(); await t.close()
   The page runs with capture:true: game time moves only in adv(), 1/60 s per frame, so every gesture has an exact speed whatever this machine does.
   x,y = where the FINGER is, CSS px on the page. */
const H = require('../../../h.js');
/* what a real iPhone 14 sideways gives a page with viewport-fit=cover (framing report): 844x340, 47 px side cut-outs. env() stays 0 here */
const EXTRA = { cover: { viewport: { width: 844, height: 340 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: H.profiles.iphoneL.userAgent } };
const MM = { iphoneP: .166, iphoneL: .166, cover: .166, sePortrait: .156, seL: .156, pixelP: .160, pixelL: .160, smallP: .179, smallL: .179, ipadP: .156, ipadL: .156, desk: .26 };
exports.MM = MM;
exports.open = async (prof, o = {}) => {
  const s = await H.open(EXTRA[prof] || prof, Object.assign({ html: 'orig/index.html', capture: true, args: process.env.NOOPT ? ['--js-flags=--no-opt --no-maglev --no-sparkplug'] : [], init: process.env.PIN ? () => { let z = 777; Math.random = () => { z = (z * 1664525 + 1013904223) >>> 0; return z / 4294967296; }; } : undefined }, o)); const cdp = await s.c.newCDPSession(s.p); let pts = [];
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const t = { s, p: s.p, cdp, name: prof, mm: MM[prof], errs: s.errs, eval: s.eval, shot: s.shot,
    adv: sec => s.p.evaluate(n => { for (let i = 0; i < n; i++) TF.debug.advance(1 / 60); }, Math.max(1, Math.round(sec * 60))),
    down: async (x, y, id = 0) => { pts = pts.filter(q => q.id !== id).concat({ x, y, id }); await send('touchStart', pts); },
    move: async (x, y, id = 0) => { pts = pts.map(q => q.id === id ? { x, y, id } : q); await send('touchMove', pts); },
    /* touchEnd names the fingers that LEAVE (checked in two.js) */
    up: async (id = 0) => { const g = pts.filter(q => q.id === id); pts = pts.filter(q => q.id !== id); if (g.length) await send('touchEnd', pts.length ? g : []); },
    cancel: async () => { pts = []; await send('touchCancel', []); },
    /* a finger that goes down, rests `sec`, comes up, with an optional slip (dx,dy) spread over the contact */
    tap: async (x, y, sec = .08, dx = 0, dy = 0, id = 0) => { await t.down(x, y, id); const n = Math.max(1, Math.round(sec * 60)); for (let i = 1; i <= n; i++) { await t.adv(1 / 60); if (dx || dy) await t.move(x + dx * i / n, y + dy * i / n, id); } await t.up(id); },
    /* swipe from a to b in `sec`; ease: speed is highest at the end like a real flick */
    swipe: async (x0, y0, x1, y1, sec = .12, id = 0) => { await t.down(x0, y0, id); const n = Math.max(1, Math.round(sec * 60)); for (let i = 1; i <= n; i++) { await t.adv(1 / 60); const u = i / n, e = u * u * (1.6 - .6 * u); await t.move(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, id); } await t.up(id); },
    /* follow a list of points [{x,y}] in `sec` with the finger down */
    draw: async (path, sec, id = 0, opt = {}) => { if (!opt.held) await t.down(path[0].x, path[0].y, id); const n = Math.max(1, Math.round(sec * 60)); for (let i = 1; i <= n; i++) { await t.adv(1 / 60); const u = i / n * (path.length - 1), k = Math.min(path.length - 2, Math.floor(u)), f = u - k, a = path[k], b = path[k + 1]; await t.move(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, id); } if (!opt.keep) await t.up(id); },
    proj: p => s.p.evaluate(q => { const r = TF.cam.project(q); return { x: r.x + TF.input.rect.left, y: r.y + TF.input.rect.top }; }, p),
    close: async () => { await s.close(); } };
  /* page side: a log of every gesture and result */
  await s.p.evaluate(() => { window.LOG = []; const push = (k, d) => LOG.push(Object.assign({ k, t: +TF.input.now.toFixed(3) }, d)); TF.on('input', e => { if (e.type !== 'move') push('in', { ty: e.type, dir: e.d && e.d.dir, src: e.d && e.d.src }); });
    for (const n of ['land', 'fail', 'early', 'deny', 'tend', 'stride', 'plate', 'throw']) TF.on(n, d => push(n, { id: d && (d.id || (d.d && d.d.id)), name: d && d.name, q: d && d.q, line: d && d.line, hit: d && d.hit }));
    const fin = TF.Verb.prototype.finish; TF.Verb.prototype.finish = function (r) { if (!this.done && r && typeof r === 'object' && TF.game.focus && TF.game.focus.v === this) push('verb', { v: this.beats ? 'rhythm' : this.strokes ? 'slice' : this.pts ? 'trace' : this.zone ? 'hold' : this.targets ? 'aim' : this.opts ? 'choice' : this.spins && this.to ? (this.press ? 'tossP' : 'toss') : this.max && this.path ? 'push' : this.win && this.at ? 'press' : 'other', ok: r.ok, why: r.why, q: r.q, err: r.err === undefined ? undefined : +r.err.toFixed(3), n: r.n, of: r.of, hits: r.hits, score: r.score === undefined ? undefined : +r.score.toFixed(2), d: r.d === undefined ? undefined : +(+r.d).toFixed(2), r: this.r }); return fin.call(this, r); }; });
  t.log = async () => s.p.evaluate(() => { const l = LOG.slice(); LOG.length = 0; return l; });
  return t;
};
exports.done = H.done; exports.H = H;
