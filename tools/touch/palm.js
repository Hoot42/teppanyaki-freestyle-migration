/* a second, unwanted touch (palm, other thumb) while the first finger works. node tools/touch/palm.js <profile> <html> */
const L = require('./lib.js'); const [prof = 'iphoneP', html = 'index.html', tag = 'new'] = process.argv.slice(2);
L.run(async () => { const s = await L.open(prof, { html, opts: L.OPT, args: ['--disable-frame-rate-limit', '--disable-gpu-vsync'] });
  await s.eval(() => { const G = TF.game; window.START = (name, o) => { PLAY({ foods: [] }, { tricks: [] }); G.S.lockInput = false; RES = undefined; const V = TF.verbs; G.run((function* () { const v = V[name](o); window.VV = v; const r = yield v; window.RES = r; })(), { id: 't', act: 't' }); }; window.RES = null; });
  const res = () => s.eval(() => RES === undefined ? 'running' : typeof RES === 'object' ? { ok: RES.ok, why: RES.why, q: RES.q, d: RES.d && +RES.d.toFixed(2), n: RES.n, hits: RES.hits, score: RES.score && +RES.score.toFixed(2), v: RES.v && +RES.v.toFixed(2) } : RES);
  const W = await s.eval(() => ({ w: innerWidth, h: innerHeight })); const off = tag === 'old' ? 34 : 0;
  const palms = { none: null, edge: [W.w - 5, W.h * .62], low: [W.w * .75, W.h * .78] };
  const out = {};
  for (const [pn, p] of Object.entries(palms)) for (const stay of p ? [true, false] : [true]) { const key = pn + (p ? stay ? ' stays' : ' brush' : ''), o = out[key] = {};
    const palm = async () => { if (!p) return; await s.down(p[0], p[1], 1); if (!stay) { await s.adv(.08); await s.up(1); } };
    /* 1 toss: finger rests on the ring, palm lands .2 s before landing */
    await s.eval(() => START('toss', { from: [0, .1, .5], to: [.8, .5], T: 1.2 })); await s.adv(.3); let c = await s.sc([.8, .5]); await s.down(c.x + 6, c.y + 8 + off); await s.adv(.6); await palm(); await s.adv(.6); o.catch = await res(); await s.up(0); await s.up(1); await s.adv(.2);
    /* 2 hold: palm in the middle */
    await s.eval(() => START('hold', { at: [0, .05, .4], zone: [.6, .8], speed: .5 })); await s.adv(.3); c = await s.sc([0, .4]); await s.down(c.x, c.y); await s.adv(.7); await palm(); await s.adv(1.4 - .7 - (p && !stay ? .08 : 0)); await s.up(0); await s.adv(.1); o.hold = await res(); await s.up(1); await s.adv(.2);
    /* 3 push along a straight lane */
    await s.eval(() => { const n = TF.node({ geo: TF.geo.sphere(.12, 8, 6), mat: TF.mat({ color: '#fff' }), pos: [-1, .1, .4] }); TF.root.add(n); START('push', { path: Array.from({ length: 11 }, (_, i) => [-1 + i * .2, .4]), node: n, max: 2.4, time: 6 }); }); await s.adv(.3); c = await s.sc([-1, .4]); await s.down(c.x, c.y + 10 + off); for (let i = 1; i <= 90; i++) { const q = await s.sc([-1 + 2.1 * i / 90, .4]); await s.adv(1 / 60); await s.move(q.x, q.y + 10 + off); if (i === 40) await palm(); } await s.adv(.1); o.push = await res(); await s.up(0); await s.up(1); await s.adv(.1);
    /* 4 trace a line, palm while drawing */
    await s.eval(() => START('trace', { path: Array.from({ length: 21 }, (_, i) => [-1 + i * .1, .4 + .2 * Math.sin(i * .5)]), time: 6 })); await s.adv(.3); for (let i = 0; i <= 90; i++) { const q = await s.sc([-1 + 2 * i / 90, .4 + .2 * Math.sin(i / 90 * 20 * .5)]); if (!i) await s.down(q.x, q.y + 4 + off); else { await s.adv(1 / 60); await s.move(q.x, q.y + 4 + off); } if (i === 40) await palm(); } await s.adv(.1); await s.up(0); await s.adv(.1); o.trace = await res(); await s.up(1); await s.adv(.1);
    /* 5 slice, palm between cut 2 and 3 */
    await s.eval(() => START('slice', { strokes: Array.from({ length: 5 }, (_, i) => [[-1 + i * .5, -.1], [-1 + i * .5, .7]]), time: 5 })); await s.adv(.3); for (let i = 0; i < 5; i++) { const a = await s.sc([-1 + i * .5, -.12]), b = await s.sc([-1 + i * .5, .74]); await s.swipe(a.x, a.y + off, b.x, b.y + off, .18); await s.adv(.08); if (i === 1) await palm(); } await s.adv(.1); o.slice = await res(); await s.up(1); await s.adv(.1);
    /* 6 rhythm, palm between beats */
    await s.eval(() => START('rhythm', { beats: [.8, 1.2, 1.6, 2.0, 2.4, 2.8], at: [0, .4] })); c = await s.sc([0, .4]); let t = 0; for (let i = 0; i < 6; i++) { const b = .8 + i * .4; await s.adv(b - t); t = b; await s.tap(c.x, c.y, .05); t += .05; if (i === 2) { await palm(); if (p && !stay) t += .08; } } await s.adv(.4); o.rhythm = await res(); await s.up(1); await s.adv(.1);
    /* 7 aim: resting palm first, then the tap on the mouth */
    await s.eval(() => START('aim', { targets: () => [{ id: 0, pos: [0, 1, -1.8], r: .3, open: 1 }], time: 4 })); await s.adv(.3); await palm(); await s.adv(.2); c = await s.sc([0, 1, -1.8]); await s.tap(c.x + 6, c.y + 6, .08); await s.adv(.8); o.aim = await res(); await s.up(1); await s.adv(.1); }
  for (const k in out) console.log(tag, prof, k.padEnd(12), Object.entries(out[k]).map(([v, r]) => v + ' ' + (r === 'running' ? 'RUNNING' : r.ok ? 'ok' + (r.n !== undefined ? ' ' + r.n : '') + (r.hits !== undefined ? ' ' + r.hits : '') : 'MISS ' + (r.why || '') + (r.d !== undefined ? ' d' + r.d : '') + (r.n !== undefined ? ' ' + r.n : ''))).join(' | '));
  console.log('errors', JSON.stringify([...s.errs, ...await s.eval(() => TF.errors)]).slice(0, 300)); await s.close(); });
