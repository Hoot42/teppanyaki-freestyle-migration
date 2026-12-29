/* start the game the way a player does: real clicks or taps from the title */
const H = require('../h.js');
const [html = 'index.html', prof = 'desk', tag = 'now', mode = 'new'] = process.argv.slice(2);
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = await H.open(prof, { html, capture: false, opts: { quality: 'low' }, save: mode === 'old' ? { profile: null } : null });
  const real = await s.eval(() => { const r = TF.gl.render; TF.gl.render = () => {}; window.RR = r; return 1; });
  const st = () => s.eval(() => ({ scr: TF.ui.current, mode: TF.game.mode, run: TF.game.running, kind: TF.game.S && TF.game.S.kind, t: TF.game.S && +TF.game.S.t.toFixed(1), hud: TF.ui.hud.on, scrHidden: document.querySelector('#scr').hidden }));
  const hit = async sel => { const b = await s.p.waitForSelector(sel, { timeout: 8000 }); const q = await b.boundingBox(); if (prof.startsWith('desk')) await s.p.mouse.click(q.x + q.width / 2, q.y + q.height / 2); else await s.p.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2); };
  await wait(1500); console.log(prof, html, 'title', JSON.stringify(await st()), 'buttons', await s.eval(() => [...document.querySelectorAll('#scr button')].map(b => b.dataset.a + ':' + (b.dataset.v || '') + ' ' + b.textContent.trim().slice(0, 24)).join(' | ')));
  if (mode === 'new') { await hit('#scr [data-a="play"]'); await wait(1500); console.log('after Play', JSON.stringify(await st())); }
  if (mode === 'attack') { await s.eval(() => TF.ui.show('attack')); await wait(300); await hit('#scr [data-a="start"][data-v="attack"]'); await wait(1500); console.log('after Trick Attack start', JSON.stringify(await st())); }
  if (mode === 'brief') { await s.eval(() => TF.ui.show('brief', 'alley1')); await wait(300); console.log(await s.eval(() => [...document.querySelectorAll('#scr button')].map(b => b.dataset.a + ':' + (b.dataset.v || '')).join(' | '))); await hit('#scr [data-a="start"]'); await wait(1500); console.log('after start of a table', JSON.stringify(await st())); }
  if (mode === 'train') { await s.eval(() => TF.ui.show('title')); await wait(300); await s.eval(() => document.querySelector('#scr [data-a="train"]').click()); await wait(1500); console.log('after Training', JSON.stringify(await st())); }
  await s.eval(() => { TF.gl.render = window.RR; }); await wait(1500); await s.shot(`shots/robust/launch-${tag}-${prof}-${mode}.png`);
  console.log('page errors', JSON.stringify(s.errs), 'TF.errors', JSON.stringify(await s.eval(() => TF.errors)));
  await s.close(); H.done();
})().catch(e => { console.error(e); process.exit(1); });
