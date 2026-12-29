/* ways to leave a press stuck. node tools/robust/stuck.js html ; prints input state after each */
const H = require('../h.js'); const html = process.argv[2] || 'index.html';
(async () => { const s = await H.open('deskSmall', { html, opts: { quality: 'low' } }); const p = s.p; const st = () => s.eval(() => { const I = TF.input; return { down: I.down, src: I.src, pid: I.pid, space: I.spaceDown }; });
  await s.eval(() => { TF.play('alley1', { seed: 5 }); TF.debug.advance(12); TF.debug.draw(); window.LOG = []; TF.on('input', e => { if (e.type !== 'move') LOG.push(e.type + (e.d.src ? ':' + e.d.src : '') + (e.d.dir ? '/' + e.d.dir : '')); }); });
  const log = () => s.eval(() => { const l = LOG.slice(); LOG.length = 0; return l.join(' '); }); const say = async n => { console.log(html, '|', n, '|', JSON.stringify(await st()), '|', await log()); await s.eval(() => { TF.input.down = false; TF.input.spaceDown = false; TF.input.pid = null; }); };
  const X = 500, Y = 380; const go = async f => { await s.eval(() => TF.debug.advance(.05)); await f(); await s.eval(() => TF.debug.advance(.1)); };
  await p.mouse.move(X, Y); await log();
  await go(async () => { await p.mouse.down(); await p.mouse.down({ button: 'right' }); await p.mouse.up(); await p.mouse.up({ button: 'right' }); }); await say('left down, right down, left up, right up');
  await go(async () => { await p.mouse.down(); await p.mouse.down({ button: 'right' }); await p.mouse.up({ button: 'right' }); await p.mouse.up(); }); await say('left down, right down, right up, left up');
  await go(async () => { await p.mouse.down({ button: 'right' }); await p.mouse.down(); await p.mouse.up({ button: 'right' }); await p.mouse.up(); }); await say('right down, left down, right up, left up');
  await go(async () => { await p.mouse.down(); await p.mouse.down({ button: 'middle' }); await p.mouse.up(); await p.mouse.up({ button: 'middle' }); }); await say('left down, middle down, left up, middle up');
  await go(async () => { await p.keyboard.down('Space'); await p.mouse.down(); await p.keyboard.up('Space'); await p.mouse.up(); }); await say('space down, mouse down, space up, mouse up');
  await go(async () => { await p.mouse.down(); await p.keyboard.down('Escape'); await p.keyboard.up('Escape'); await p.mouse.up(); }); await say('mouse held, Esc (pause), mouse up'); await s.eval(() => { if (TF.game.paused) TF.game.pause(false); });
  await go(async () => { await p.keyboard.down('Space'); await p.keyboard.down('Escape'); await p.keyboard.up('Escape'); await p.keyboard.up('Space'); }); await say('space held, Esc (pause), space up'); await s.eval(() => { if (TF.game.paused) TF.game.pause(false); });
  await go(async () => { await p.mouse.down(); await s.eval(() => window.dispatchEvent(new Event('blur'))); await p.mouse.up(); }); await say('mouse held, window loses focus, mouse up');
  console.log('errors', s.errs.length, await s.eval(() => TF.errors.length)); await s.close(); H.done(); })();
