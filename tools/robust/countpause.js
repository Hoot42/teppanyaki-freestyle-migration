/* the on-screen pause button during the count-in */
const H = require('../h.js'); const [html = 'index.html', prof = 'iphoneP'] = process.argv.slice(2); const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => { const s = await H.open(prof, { html, capture: false, opts: { quality: 'low' } }); await s.eval(() => { TF.gl.render = () => {}; }); await wait(700);
  const tap = async sel => { const b = await s.p.$(sel), q = await b.boundingBox(); if (prof.startsWith('desk')) await s.p.mouse.click(q.x + q.width / 2, q.y + q.height / 2); else await s.p.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2); };
  const st = n => s.eval(n => JSON.stringify({ n, paused: TF.game.paused, scr: TF.ui.current, t: +TF.game.S.t.toFixed(2), dishes: TF.game.dishes.length, focus: !!TF.game.focus }), n);
  await s.eval(() => { TF.ui.hideScreen(); TF.play(Object.assign({}, TF.career.levels[0], { noOpener: true, dessert: false, dur: 60 }), { seed: 3 }); }); await wait(2500);
  await tap('.h-pause'); await wait(400); console.log(html, prof, await st('pause pressed')); await tap('#scr [data-a="resume"]'); await wait(250); console.log(await st('count-in shows 3')); await tap('.h-pause'); await wait(120); console.log(await st('pause pressed in the count-in, 0.12 s later')); await wait(1500); console.log(await st('1.6 s later'));
  if (!(await s.eval(() => TF.game.paused))) { await s.eval(() => TF.game.pause(true)); await wait(300); } await tap('#scr [data-a="resume"]'); await wait(250); await s.p.keyboard.press('Escape'); await wait(150); console.log(await st('Esc in the count-in')); 
  console.log(s.errs); await s.close(); H.done(); })().catch(e => { console.error(e); process.exit(1); });
