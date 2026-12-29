/* Closed-loop test of the auto-quality controllers. A small model of a device (screen rhythm, browser cap, GPU time that depends on the quality rung, main-thread time, hitches) produces frame times; the present governor and the new one both run on the same device.
   usage: node simq.js            all traces, both controllers
          node simq.js drops      random-drop sweep for the present governor on a 60 Hz PC
          node simq.js gpu        what an ordinary PC ends up with, by GPU time at the top setting */
const AutoQuality = require('./autoq.js');
const GOAL = 1000 / 60;
/* measured on the software GPU (oldrungs.js, rungs.js): cost of each rung against today's top setting, and render pixels per CSS pixel */
const OLD = { phone: { cost: [1, .68, .47, .35, .17, .13, .09], px: [1.6, 1.28, 1, .8, .72, .58, .39], aa: [1, 1, 1, 1, 0, 0, 0] }, pc: { cost: [1, .67, 1, .67, .32, .22, .13], px: [1, .8, 1, .8, .72, .58, .40], aa: [1, 1, 1, 1, 0, 0, 0] } };
/* the five rungs of the combined patch (new.html), measured with newcost.js: phone = mean of alley1, alley3, palace4, pc = alley1 at 1920x969; each against its own rung 0. Rung 0 itself costs .84 (phone) and .75 (pc) of today's top: that is o.free */
const NEW = { phone: { cost: [1, .87, .73, .7, .59], px: [1.6, 1.44, 1.28, 1.28, 1.15] }, pc: { cost: [1, .87, .68, .64, .55], px: [1, .9, .8, .8, .72] } };
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* the present governor, line by line from src/20_gl.js:262 */
const oldGov = () => { let slow = 0, fast = 0, k = 0; const last = 6; return { tick(dt) { dt = Math.min(.25, dt / 1000); if (dt > 1 / 45) { slow++; fast = 0; } else { fast++; if (fast > 30) slow = 0; } if (slow > 50) { slow = 0; if (k < last) k++; } return true; }, done() { }, gpu() { }, check() { }, get rung() { return k; }, steady30: false }; };

/* device: hz, cap(t) = ms between callbacks when the browser holds them back (0 = none), gpu(t) = GPU ms at today's top setting, cpu(t) = main thread ms, hitch(i, t, rnd) = extra main-thread ms, away(t) = ms the tab is hidden from t on, deep = frames the browser lets queue up (1 or 2) */
const run = (dev, kind, which, secs, o = {}) => {
  const rnd = rng(o.seed || 7), tab = (which === 'old' ? OLD : NEW)[kind], free = o.free || 1, hist = [], cv = []; let now = 0, prev = 0, gpuEnd = [0, 0], i = 0, drawn = 0, lastDraw = 0, changes = 0, tapped = false, back = false; const away = (dev.away || []).slice();
  const Q = which === 'old' ? oldGov() : AutoQuality({ cost: tab.cost, free: dev.free, start: o.start || 0, set: (r, s, why) => { cv.push([+(now / 1000).toFixed(1), r, s ? 30 : 0, why]); } }); if (which !== 'old') Q.check(); let lr = Q.rung; const base = 1000 / dev.hz, fr = [];
  while (now < secs * 1000) { const dt = i ? now - prev : base; prev = now; if (dev.tap && !tapped && now > dev.tap * 1000) { tapped = true; Q.check(); } const draw = Q.tick(dt); if (back && which !== 'old') { back = false; Q.check(); } if (Q.rung !== lr) { changes++; if (which === 'old') cv.push([+(now / 1000).toFixed(1), Q.rung, 0, '']); lr = Q.rung; }
    const t = now / 1000, c = (dev.cpu ? dev.cpu(t) : 4) * (draw ? 1 : .3) * (.9 + .2 * rnd()), h = dev.hitch ? dev.hitch(i, t, rnd, draw) : 0; let end = gpuEnd[1];
    if (draw) { const g = dev.gpu(t) * Math.pow(tab.cost[Q.rung], which === 'old' ? 1 : dev.skew || 1) * (which === 'old' ? 1 : free) * (.94 + .12 * rnd()); const st = Math.max(now + c * .4, gpuEnd[1]); end = st + g; if (which !== 'old') { Q.done(c); if (!o.nogpu && drawn % 12 === 0) Q.gpu(Math.max(.5, end - now - c) * (.95 + .1 * rnd()) + 1); } gpuEnd = [gpuEnd[1], end]; if (drawn) fr.push([t, now - lastDraw, Q.rung, Q.steady30]); lastDraw = now; drawn++; }
    const cap = dev.cap ? dev.cap(t) : 0, step = Math.max(base, cap || 0), ready = Math.max(now + c + h, dev.deep === 1 ? gpuEnd[1] : gpuEnd[0]); let nx = Math.max(now + step, Math.ceil((ready - 1e-6) / base) * base); nx = Math.round(nx / base) * base; if (nx <= now) nx = now + base; if (away.length && nx > away[0][0] * 1000) { nx += away[0][1] * 1000; away.shift(); gpuEnd = [nx, nx]; back = true; } now = nx; i++; }
  const tail = fr.filter(f => f[0] > secs - 15), ms = tail.map(f => f[1]), mean = ms.reduce((a, b) => a + b, 0) / ms.length, uneven = ms.filter(x => Math.abs(x - mean) > .3 * mean).length / ms.length, tpx = {}; for (const f of fr) tpx[f[2]] = (tpx[f[2]] || 0) + f[1] / 1000; const early = fr.filter(f => f[0] < 20), em = early.reduce((a, f) => a + f[1], 0) / early.length; let minpx = 9; for (const f of fr) minpx = Math.min(minpx, tab.px[f[2]]);
  return { rung: Q.rung, px: tab.px[Q.rung], minpx, aa: which === 'old' ? tab.aa[Q.rung] : 1, fps: 1000 / mean, uneven, changes: cv.length, log: cv, steady: Q.steady30, bottomAt: which === 'old' ? (cv.find(c => c[1] === 6) || [null])[0] : null, avgpx: fr.reduce((a, f) => a + tab.px[f[2]] * f[1], 0) / fr.reduce((a, f) => a + f[1], 0) };
};
module.exports = { run, OLD, NEW };

const TR = {
  'steady 60 (phone)': ['phone', { hz: 60, gpu: () => 11 }, 120],
  'steady 30 cap, phone (low power mode)': ['phone', { hz: 60, cap: () => 2 * GOAL, gpu: () => 13 }, 120],
  'steady 30 cap, GPU busy 28 ms': ['phone', { hz: 60, cap: () => 2 * GOAL, gpu: () => 28 }, 120],
  '120 Hz phone, GPU 10 ms': ['phone', { hz: 120, gpu: () => 10 }, 120],
  '120 Hz phone, GPU 21 ms': ['phone', { hz: 120, gpu: () => 21 }, 120],
  'GPU-bound at 24 fps, phone': ['phone', { hz: 60, gpu: () => 41.7 }, 120],
  'GPU-bound at 24 fps, PC': ['pc', { hz: 60, gpu: () => 41.7 }, 120],
  'one 33 ms hitch in 25 frames': ['phone', { hz: 60, gpu: () => 10, hitch: i => i % 25 === 24 ? 20 : 0 }, 240],
  'one 100 ms hitch in 25 frames': ['phone', { hz: 60, gpu: () => 10, hitch: i => i % 25 === 24 ? 90 : 0 }, 240],
  'slow start (8 s at 25 fps), then fine': ['phone', { hz: 60, gpu: () => 11, hitch: (i, t) => t < 8 ? 34 : 0 }, 120],
  'slow start, GPU clock ramps up (8 s)': ['phone', { hz: 60, gpu: t => t < 8 ? 38 : 11 }, 120],
  'heat: GPU 13 ms, from 60 s on 22 ms': ['phone', { hz: 60, gpu: t => t < 60 ? 13 : 22 }, 300],
  'heat that goes away again at 180 s': ['phone', { hz: 60, gpu: t => t < 60 || t > 180 ? 12 : 24 }, 300],
  '144 Hz PC, GPU 5 ms': ['pc', { hz: 144, gpu: () => 5, free: true }, 120],
  '144 Hz PC, GPU 9 ms': ['pc', { hz: 144, gpu: () => 9, free: true }, 120],
  '144 Hz PC, GPU 26 ms': ['pc', { hz: 144, gpu: () => 26, free: true }, 120],
  'PC drops one frame in 20': ['pc', { hz: 60, gpu: () => 9, hitch: i => i % 20 === 19 ? 20 : 0 }, 240],
  'PC, random 10 % drops, GPU 9 ms': ['pc', { hz: 60, gpu: () => 9, hitch: (i, t, r) => r() < .1 ? 20 : 0 }, 240],
  'tab in the background for 60 s': ['phone', { hz: 60, gpu: () => 11, away: [[30, 60]] }, 150],
  'tab away five times, slow second after each': ['phone', { hz: 60, gpu: () => 11, away: [[20, 30], [70, 30], [120, 30], [170, 30], [220, 30]], hitch: (i, t) => [50, 100, 150, 200, 250].some(x => t > x && t < x + 1.2) ? 25 : 0 }, 300],
  '60 Hz, 16/33 ms in turn (GPU 25 ms)': ['phone', { hz: 60, gpu: () => 25, deep: 2 }, 120],
  '60 Hz, 16/33 ms in turn (main thread)': ['phone', { hz: 60, gpu: () => 8, cpu: () => 6, hitch: i => i % 2 ? 12 : 0 }, 120],
  'lockstep browser, GPU 19 ms': ['pc', { hz: 60, gpu: () => 19, deep: 1 }, 120],
  'framed page: 30 until first tap at 20 s, then 60': ['phone', { hz: 60, cap: t => t < 20 ? 2 * GOAL : 0, gpu: () => 13, tap: 20 }, 120],
  'same, GPU 24 ms': ['phone', { hz: 60, cap: t => t < 20 ? 2 * GOAL : 0, gpu: () => 24, tap: 20 }, 120],
  'battery saver starts at 60 s (30 cap), PC': ['pc', { hz: 60, cap: t => t > 60 ? 2 * GOAL : 0, gpu: () => 12 }, 180],
  'battery saver on and off, PC': ['pc', { hz: 60, cap: t => t > 60 && t < 120 ? 2 * GOAL : 0, gpu: () => 12 }, 240],
  'main thread 24 ms, GPU 9 ms (slow phone CPU)': ['phone', { hz: 60, gpu: () => 9, cpu: () => 24 }, 120],
  'old integrated GPU, 1080p, 70 ms': ['pc', { hz: 60, gpu: () => 70 }, 120],
  'very slow, 240 ms': ['pc', { hz: 60, gpu: () => 240 }, 120],
  'software rendering, 1500 ms': ['pc', { hz: 60, gpu: () => 1500 }, 120]
};
if (require.main === module) {
  const mode = process.argv[2] || 'all', f = (v, d = 0) => v.toFixed(d);
  const show = r => `px ${f(r.px, 2)}${r.aa ? '' : ' no AA'} (lowest ${f(r.minpx, 2)}), ${f(r.fps)} fps, uneven ${f(r.uneven * 100)}%, ${r.changes} changes`;
  if (mode === 'all') for (const n in TR) { if (process.argv[3] && !n.includes(process.argv[3])) continue; const [k, d, s] = TR[n]; const a = run(d, k, 'old', s), b = run(d, k, 'new', s), c = run(d, k, 'new', s, { nogpu: true }); console.log('\n' + n + '\n   old        ' + show(a) + (a.log.length ? '  steps at ' + a.log.map(x => x[0]).join(', ') + ' s' : '') + '\n   new        ' + show(b) + (b.steady ? ', steady 30' : '') + '  ' + b.log.map(x => x[0] + 's>R' + x[1] + (x[2] ? '@30' : '')).join(' ') + '\n   new, no GPU clock  ' + show(c) + (c.steady ? ', steady 30' : '') + '  ' + c.log.map(x => x[0] + 's>R' + x[1] + (x[2] ? '@30' : '')).join(' ')); if (process.argv[4]) for (const x of b.log) console.log('      ', x.join(' ')); }
  if (mode === 'drops') { console.log('present governor, 60 Hz PC, GPU 9 ms (plenty of room), dropped frames at random. Minutes until it reaches: the first step (0.8) | the picture without edge smoothing (0.72) | the bottom (0.40). Median of 41 runs of 40 minutes'); for (const p of [.03, .05, .07, .08, .09, .1, .12, .15, .2, .3]) { const A = [], B = [], C = []; for (let k = 0; k < 41; k++) { const r = run({ hz: 60, gpu: () => 9, hitch: (i, t, r) => r() < p ? 20 : 0 }, 'pc', 'old', 2400, { seed: k * 131 + 5 }); const at = n => { const e = r.log.find(x => x[1] >= n); return e ? e[0] / 60 : Infinity; }; A.push(at(1)); B.push(at(4)); C.push(at(6)); } const m = l => { const v = l.sort((x, y) => x - y)[20]; return v === Infinity ? 'never' : v.toFixed(1) + ' min'; }; console.log('  ' + f(p * 100).padStart(3) + ' % dropped   ', m(A).padStart(9), '|', m(B).padStart(9), '|', m(C).padStart(9)); } console.log('regular drops, one frame in n:'); for (const n of [10, 15, 20, 25, 30, 31, 32, 40]) { const r = run({ hz: 60, gpu: () => 9, hitch: i => i % n === n - 1 ? 20 : 0 }, 'pc', 'old', 2400); console.log('  one in', String(n).padStart(2), ' steps at (s)', r.log.map(x => x[0]).join(', ') || 'never'); } }
  if (mode === 'gpu') { console.log('a 60 Hz PC at 1920x969, by GPU time of ONE frame at today\'s top setting: what each controller settles on (120 s)'); for (const deep of [2, 1]) { console.log(deep === 2 ? ' browser lets one frame queue up' : ' browser waits for every frame (lockstep)'); for (const g of [12, 16, 17.5, 20, 25, 30, 35, 42, 50, 60, 80, 100, 130]) { const a = run({ hz: 60, gpu: () => g, deep }, 'pc', 'old', 120), b = run({ hz: 60, gpu: () => g, deep }, 'pc', 'new', 120, { free: 1 }), c = run({ hz: 60, gpu: () => g, deep }, 'pc', 'new', 120, { free: .75 }); console.log('  ' + String(g).padStart(5) + ' ms | old', show(a).padEnd(74), '| new', (show(b) + (b.steady ? ' @30' : '')).padEnd(72), '| new + free savings', show(c) + (c.steady ? ' @30' : '')); } } }
}
