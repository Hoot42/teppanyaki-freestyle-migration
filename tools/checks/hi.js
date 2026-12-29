/* real page, real loop: quality High / Auto / Low / Medium by hand, window sizes in between; the controller must follow and nothing may break */
const H = require('../h.js'); const [html = 'index.html', prof, start] = process.argv.slice(2);
(async () => { const s = await H.open(prof, { html, capture: false, opts: { quality: start || 'high' } });
  const st = () => s.eval(() => { const R = TF.gl, c = document.getElementById('gl'), e = R.gl.getError(); return `${TF.opt.quality} scene ${R.pw}x${R.ph} canvas ${c.width}x${c.height} rung ${R.rung} now ${R.now} extra ${R.extra} ${R.Q ? 'why "' + R.Q.why + '" s30 ' + R.Q.steady30 : ''} bench ${Math.round(R.benchMs)} glerr ${e} errs ${(TF.errors || []).length}`; });
  console.log('start      ', await st()); for (let i = 0; i < 4; i++) { await s.p.waitForTimeout(3500); console.log(('+' + (i + 1) * 3.5 + ' s').padEnd(11), await st()); }
  for (const q of ['auto', 'low', 'medium', 'high', 'auto', 'high']) { await s.eval(q => TF.setOpt('quality', q), q); await s.p.waitForTimeout(900); console.log(q.padEnd(11), await st()); }
  const v = s.p.viewportSize(); for (const [w, h] of [[v.height, v.width], [900, 500], [500, 900], [v.width, v.height]]) { await s.p.setViewportSize({ width: w, height: h }); await s.p.waitForTimeout(900); console.log(`${w}x${h}`.padEnd(11), await st()); }
  console.log('page errors', s.errs.slice(0, 4)); await s.close(); H.done(); process.exit(0); })().catch(e => { console.error(e); process.exit(1); });
