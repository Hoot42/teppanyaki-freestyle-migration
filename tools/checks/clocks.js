/* the real AutoQuality on awkward clocks: NaN, 0, negative, 1 fps, an hour asleep, monitor changes, long pauses. Looks for NaN, a stuck "do not draw", a rung out of range */
const fs = require('fs'); const f = process.argv[2] || __dirname + '/../../src/20_gl.js'; const src = fs.readFileSync(f, 'utf8'); const i0 = src.indexOf('const AutoQuality = o => {'), i1 = src.indexOf('\n};\n', i0) + 4; const AQ = new Function(src.slice(i0, i1) + ';return AutoQuality;')();
const mk = (o = {}) => { const log = []; const Q = AQ(Object.assign({ cost: [1, .89, .73, .65, .57], set: (r, s, w) => log.push(r + (s ? 's ' : ' ') + w), free: true }, o)); Q.check(); return { Q, log }; };
const run = (Q, dts, cost = 3, play = true) => { let drawn = 0, gap = 0, worst = 0; for (const dt of dts) { const s = Q.tick(dt, typeof play === 'function' ? play() : play); if (s) { drawn++; worst = Math.max(worst, gap); gap = 0; Q.done(cost); } else gap++; } return { drawn, of: dts.length, longestSkip: Math.max(worst, gap) }; };
const rep = (v, n) => Array.from({ length: n }, () => v); const out = (n, q, r) => { const bad = !Number.isInteger(q.Q.rung) || q.Q.rung < 0 || q.Q.rung > 4 || !Number.isFinite(q.Q.rhythm); console.log((bad ? 'BAD ' : 'ok  ') + n.padEnd(58), JSON.stringify(r), 'rung', q.Q.rung, 'steady', q.Q.steady30, 'rhythm', q.Q.rhythm && +q.Q.rhythm.toFixed(2), '| changes', q.log.length, q.log.slice(-1)[0] || ''); };
{ const q = mk(); run(q.Q, rep(16.67, 600)); const r = run(q.Q, [NaN, NaN, ...rep(16.67, 1200)]); out('two NaN times, then 60 Hz', q, r); }
{ const q = mk(); run(q.Q, rep(16.67, 600)); const r = run(q.Q, [0, 0, 0, 0, 0, ...rep(16.67, 1200)]); out('five zero steps (same timestamp), then 60 Hz', q, r); }
{ const q = mk(); run(q.Q, rep(16.67, 600)); const r = run(q.Q, [-5, -1000, ...rep(16.67, 1200)]); out('negative steps', q, r); }
{ const q = mk(); const r = run(q.Q, rep(1000, 200)); out('1 fps for 200 s', q, r); const r2 = run(q.Q, rep(16.67, 60 * 200)); out('  then 60 Hz for 200 s', q, r2); }
{ const q = mk(); run(q.Q, rep(16.67, 600)); const r = run(q.Q, [3.6e6, ...rep(16.67, 1200)]); out('an hour asleep, then 60 Hz', q, r); }
{ const q = mk(); run(q.Q, rep(6.944, 3000)); const a = run(q.Q, rep(6.944, 1440)); out('144 Hz', q, a); const r = run(q.Q, rep(16.67, 3600)); out('  window moved to a 60 Hz screen', q, r); const b = run(q.Q, rep(6.944, 14400)); out('  and back to 144 Hz for 100 s', q, b); }
{ const q = mk(); run(q.Q, rep(6.944, 3000)); run(q.Q, [250, ...rep(6.944, 1440)]); const a = run(q.Q, rep(6.944, 14400)); out('144 Hz with one 250 ms hitch, 100 s later', q, a); }
{ const q = mk(); run(q.Q, rep(6.944, 3000)); run(q.Q, rep(40, 100), 38); const a = run(q.Q, rep(6.944, 144 * 400)); out('144 Hz, 4 s at 25 fps, 400 s later', q, a); }
{ const q = mk({ free: false }); const a = run(q.Q, rep(8.333, 6000)); out('120 Hz phone (free off)', q, a); }
{ const q = mk(); let k = 0; const a = run(q.Q, Array.from({ length: 6000 }, () => [16, 17, 17][k++ % 3])); out('Safari whole-millisecond clock 16/17/17', q, a); }
{ const q = mk(); let k = 0; const a = run(q.Q, Array.from({ length: 6000 }, () => [8, 9, 8][k++ % 3])); out('120 Hz with whole milliseconds 8/9/8', q, a); }
{ const q = mk(); let k = 0; const a = run(q.Q, Array.from({ length: 12000 }, () => k++ % 2 ? 33.3 : 16.7), 3); out('alternating 16.7 / 33.3 (3:2 pulldown)', q, a); }
{ const q = mk(); const a = run(q.Q, rep(33.33, 6000), 3); out('browser gives only 30 fps (iOS low power)', q, a); const b = run(q.Q, rep(16.67, 6000)); out('  power mode off: 60 Hz again, 100 s', q, b); }
{ const q = mk(); run(q.Q, rep(16.67, 600)); const a = run(q.Q, rep(16.67, 3600), 3, false); out('60 s paused', q, a); }
{ const q = mk(); for (let i = 0; i < 2000; i++) q.Q.gpu(NaN); const a = run(q.Q, rep(16.67, 3600)); out('GPU clock answers NaN', q, a); }
