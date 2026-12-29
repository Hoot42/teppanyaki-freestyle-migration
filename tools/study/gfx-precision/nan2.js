/* what a NaN pixel does to the picture: node nan2.js profile level sec norm prop tag */
const H = require('../../h.js'), K = require('./hooks.js'); const [prof = 'iphoneP', lv = 'palace4', sec = '30', norm = '0', prop = '0', tag = 'nan'] = process.argv.slice(2);
(async () => { const s = await H.open(prof, { html: process.env.PAGE || 'orig/index.html', init: { content: K.probe + K.nan(+norm, +prop) } });
  await s.eval(([lv, sec]) => { const R = TF.gl; R.noGovern = true; TF.play(lv, { seed: 3 }); TF.bot.start(.9); TF.debug.advance(sec); }, [lv, +sec]); let good = 0, bad = 0;
  for (let f = 0; f < 45 && (!good || bad < 2); f++) { const n = await s.eval(() => { TF.debug.advance(1 / 30); PX.on = true; TF.debug.draw(); let n = 0; const b = PX.buf; for (let i = 0; i < b.length; i += 4) if (b[i] !== b[i] || b[i + 1] !== b[i + 1]) n++; return n; });
    if (!n && !good) { good = 1; await s.shot(`shots/gfx-precision/${tag}-ok.png`); console.log('frame', f, 'clean'); } if (n) { bad++; if (bad <= 2) { await s.shot(`shots/gfx-precision/${tag}-bad${bad}.png`); console.log('frame', f, 'NaN pixels', n); } } }
  console.log(s.errs.slice(0, 2)); await s.close(); H.done(); })();
