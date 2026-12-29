/* node tools/study/cause/govern.js : THE CAUSE of the splotchy picture. Replays the old quality rule of the December 22 page at given frame patterns (30 frames a second, small hitches, a slow start) and photographs each step it lands on: it only ever goes down */
const H = require('../../h.js'); const html = process.argv[2] || 'orig/index.html', tag = process.argv[3] || 'gov';
(async () => {
  const s = await H.open('iphoneP', { html });
  const sim = await s.eval(() => {
    const R = TF.gl, out = {}; const orig = R.resize; let log;
    const run = (name, dtAt, secs) => { R.auto = undefined; R.scale = 1; R.noGovern = false; orig(390, 664); log = [[0, R.level, R.scale, +(R.pw / 390).toFixed(2), R.pw + 'x' + R.ph]]; let t = 0, i = 0; while (t < secs) { const dt = dtAt(i++); t += dt; R.govern(dt); const l = log[log.length - 1]; const px = +(R.pw / 390).toFixed(2); if (px !== l[3] || R.level !== l[1]) log.push([+t.toFixed(1), R.level, R.scale, px, R.pw + 'x' + R.ph]); } out[name] = log; };
    run('steady 30 fps (browser or battery-saver cap)', () => 1 / 30, 120);
    run('steady 60 fps', () => 1 / 60, 120);
    run('60 fps, one slow frame in every 25 (small hitches)', i => i % 25 ? 1 / 60 : 1 / 28, 600);
    run('60 fps after a 4 s slow start', i => i < 120 ? 1 / 30 : 1 / 60, 120);
    return out; });
  for (const k in sim) { console.log('\n' + k); console.log('   at s, level, scale, px per css px, drawn'); sim[k].forEach(r => console.log('  ', r.join(', '))); }
  await s.eval(() => { TF.gl.noGovern = true; TF.play(TF.career.levels[0], { seed: 5 }); TF.bot.start(.9); TF.debug.advance(12); });
  for (const [lv, sc] of [[2, 1], [2, .8], [1, 1], [1, .8], [0, 1], [0, .8], [0, .55]]) { await s.eval(([l, c]) => { TF.gl.auto = l; TF.gl.scale = c; TF.gl.resize(390, 664); TF.debug.draw(); TF.debug.draw(); }, [lv, sc]); await s.shot(`shots/${tag}-L${lv}-${sc}.png`); }
  console.log(s.errs); await s.close(); H.done(); })();
