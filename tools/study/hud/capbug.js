/* does the "hide key caps on touch" class survive a second shift? real taps on a phone profile */
const L = require('./lib.js'); (async () => { const s = await L.open(process.argv[3] || 'iphoneP', { html: process.argv[2], save: 'pro', fonts: false, scale: .4 }); const st = () => s.eval(() => ({ touch: TF.input.touch, cls: document.querySelector('#hud').className, caps: [...document.querySelectorAll('.card kbd,.h-second kbd')].filter(k => getComputedStyle(k).display !== 'none').map(k => k.textContent).join('') }));
  const play = lv => s.eval(lv => { TF.play(lv, { seed: 3, kind: 'shift' }); TF.debug.advance(2); }, lv);
  await play('alley3'); console.log('1st shift, before any touch on the picture', await st());
  await s.p.touchscreen.tap(195, 400); await s.eval(() => TF.debug.advance(.1)); console.log('1st shift, after one tap on the picture   ', await st());
  await play('alley3'); await s.eval(() => TF.debug.advance(.1)); console.log('2nd shift                                  ', await st()); await s.p.touchscreen.tap(195, 400); await s.eval(() => TF.debug.advance(.1)); console.log('2nd shift, after a tap on the picture       ', await st());
  await s.close(); L.done(); })().catch(e => { console.error(e); process.exit(1); });
