/* node tools/extras.js : pictures of the new small screens; losing and regaining the graphics in the running game */
const H = require('./h.js');
(async () => { for (const pr of ['iphoneP', 'smallL', 'desk']) {
  const s = await H.open(pr, { capture: false, opts: { quality: 'auto' } }); await s.p.waitForTimeout(2500); await s.shot(`shots/x/${pr}-notice.png`);
  await s.eval(() => { TF.ui.show('options'); }); await s.p.waitForTimeout(500); await s.p.evaluate(() => document.querySelector('[data-v="options:display"]').click()); await s.p.waitForTimeout(700); await s.eval(() => { const b = document.querySelector('#scr .body'); b.scrollTop = 1e5; }); await s.p.waitForTimeout(300); await s.shot(`shots/x/${pr}-display.png`); console.log(pr, await s.eval(() => document.querySelector('#gi').textContent));
  await s.eval(() => { TF.ui.hideScreen(); TF.play('alley1', { seed: 3 }); }); await s.p.waitForTimeout(2500);
  const st = () => s.eval(() => ({ paused: TF.game.paused, lost: !!TF.gl.lost, gone: !document.getElementById('gone').hidden, scr: document.getElementById('scr').className, err: TF.gl.gl.getError() }));
  console.log(' playing', JSON.stringify(await st())); await s.eval(() => { window.__x = TF.gl.gl.getExtension('WEBGL_lose_context'); window.__x.loseContext(); }); await s.p.waitForTimeout(700); console.log(' lost .7 s', JSON.stringify(await st())); await s.p.waitForTimeout(1500); console.log(' lost 2.2 s', JSON.stringify(await st())); await s.shot(`shots/x/${pr}-gone.png`);
  await s.eval(() => window.__x.restoreContext()); await s.p.waitForFunction(() => !TF.gl.lost, null, { timeout: 60000 }); await s.p.waitForTimeout(600); console.log(' back', JSON.stringify(await st())); await s.shot(`shots/x/${pr}-back.png`); await s.eval(() => TF.game.pause(false)); await s.p.waitForTimeout(3500); console.log(' resumed', JSON.stringify(await st()), s.errs.slice(0, 3)); await s.close(); }
  H.done(); })().catch(e => { console.error(e); process.exit(1); });
