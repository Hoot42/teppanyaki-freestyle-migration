/* second finger on menu buttons: how many clicks arrive? real touch events through the browser's own input path */
const H = require('../h.js'); const html = process.argv[2] || 'index.html';
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = await H.open('iphoneP', { html, capture: false, opts: { quality: 'low' } }); const cdp = await s.c.newCDPSession(s.p);
  await s.eval(() => { TF.gl.render = () => {}; window.LOG = []; for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'click', 'pointerenter']) document.addEventListener(t, e => { if (e.target && e.target.closest) LOG.push([t, e.pointerId, e.isPrimary, e.isTrusted, (e.target.closest('button') || e.target).id || (e.target.closest('button') || { dataset: {} }).dataset.a || e.target.tagName, e.buttons]); }, true); });
  await wait(700);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, x, y]) => ({ id, x, y, radiusX: 5, radiusY: 5, force: 1 })) });
  const show = async n => { const l = await s.eval(() => LOG.splice(0)); console.log('--', n); console.log('   ' + l.filter(x => x[0] !== 'pointerenter').map(x => x.join(' ')).join('\n   ')); };
  // options screen with a switch: a thumb rests on empty paper, the other finger taps the switch
  await s.eval(() => { TF.ui.show('options'); }); await wait(400); await s.eval(() => LOG.splice(0));
  const box = await s.eval(() => { const q = [...document.querySelectorAll('#scr [data-a="toggle"]')].map(b => { const r = b.getBoundingClientRect(); return [b.dataset.v, r.left + r.width / 2, r.top + r.height / 2]; }); return q; }); console.log('switches', JSON.stringify(box));
  const [name, bx, by] = box[0]; const val = () => s.eval(n => TF.opt[n], name); console.log(name, 'before', await val());
  await touch('touchStart', [[1, 20, 300]]); await wait(60); await touch('touchStart', [[1, 20, 300], [2, bx, by]]); await wait(60); await touch('touchEnd', [[1, 20, 300]]); await wait(450); console.log(name, 'after second finger tap', await val()); await show('second finger tapped, first still down'); await touch('touchEnd', []); await wait(400); console.log(name, 'after both up', await val()); await show('first up');
  // same button, both fingers
  const v0 = await val(); await touch('touchStart', [[1, bx, by]]); await touch('touchStart', [[1, bx, by], [2, bx + 6, by + 3]]); await wait(50); await touch('touchEnd', [[1, bx, by]]); await touch('touchEnd', []); await wait(450); console.log('two fingers on one switch', v0, '->', await val()); await show('two fingers, one button');
  // first finger lifts first
  const v1 = await val(); await touch('touchStart', [[1, 20, 300]]); await touch('touchStart', [[1, 20, 300], [2, bx, by]]); await wait(40); await touch('touchEnd', [[2, bx, by]]); await wait(60); await touch('touchEnd', []); await wait(450); console.log('first finger lifts first', v1, '->', await val()); await show('first finger lifts first');
  console.log('errs', s.errs, await s.eval(() => TF.errors)); await s.close(); H.done();
})().catch(e => { console.error(e); process.exit(1); });
