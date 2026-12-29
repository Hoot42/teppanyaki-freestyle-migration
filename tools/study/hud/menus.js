/* node menus.js <profiles,> [html] [tag] [big]  -> every menu screen and tab: measurements to out/<tag>-<profile>.json, pictures to shots/hud/<tag>/<profile>-<screen>.png */
const L = require('./lib.js'), fs = require('fs'); const [profs, html = 'orig/index.html', tag = 'menus', big] = process.argv.slice(2); const RES = JSON.parse(fs.readFileSync(__dirname + '/res.json', 'utf8')); fs.mkdirSync(__dirname + '/out', { recursive: true });
(async () => { for (const pr of profs.split(',')) { const all = {}, errs = []; const t0 = Date.now();
  for (const save of ['new', 'pro']) { const s = await L.open(pr, { html, save, opts: { bigText: !!big } }); await s.eval(() => TF.debug.draw());
    const snap = async (n, f, a, ms = 230) => { await s.eval(f, a); await s.wait(ms); all[n] = await s.aud(n); await s.shot(`shots/hud/${tag}/${pr}-${n}.png`); };
    const scr = (n, name, a, tab) => snap(n, ([name, a, tab]) => { TF.ui.show('title'); if (tab) { TF.ui.show(name, a); const b = document.querySelector(`[data-v="${name}:${tab}"]`); if (b) b.click(); if (name === 'shop' && tab !== 'tricks') { TF.debug.advance(.7); TF.debug.draw(); } } else TF.ui.show(name, a); }, [name, a, tab]);
    if (save === 'new') { await scr('title-new', 'title'); await scr('career-new', 'career'); await scr('brief-first', 'brief', 'alley1'); }
    else { await scr('title', 'title'); await scr('career', 'career'); await snap('career-end', () => { const b = document.querySelector('#scr .body'); b.scrollTop = 1e5; b.scrollLeft = 1e5; }); await scr('brief', 'brief', 'palace4'); await snap('brief-end', () => { document.querySelector('#scr .body').scrollTop = 1e5; });
      await scr('attack', 'attack'); await snap('attack-end', () => { TF.ui.party = ['Player 1', 'Player 2', 'Grandmother', 'Player 4']; TF.ui.show('attack'); document.querySelector('#scr .body').scrollTop = 1e5; }); await scr('daily', 'daily');
      for (const t of ['tricks', 'hat', 'coat', 'spatula', 'flame']) await scr('shop-' + t, 'shop', undefined, t); await snap('shop-end', () => { document.querySelector('#scr .body').scrollTop = 1e5; });
      for (const t of ['tricks', 'foods', 'combos']) await scr('book-' + t, 'book', undefined, t); await scr('records', 'records'); await snap('records-end', () => { document.querySelector('#scr .body').scrollTop = 1e5; });
      for (const t of ['gameplay', 'controls', 'sound', 'display', 'access', 'data']) await scr('options-' + t, 'options', undefined, t); await scr('how', 'how'); await snap('how-end', () => { document.querySelector('#scr .body').scrollTop = 1e5; });
      await snap('pass', () => { const t = TF.career.party.start(['Player 1', 'Grandmother', 'Player 3'], 2); TF.ui.show('pass', t); });
      await snap('pause', () => { TF.ui.hideScreen(); TF.play('alley3', { seed: 3 }); TF.bot.start(.8); TF.debug.advance(24); TF.bot.stop(); TF.debug.draw(); TF.game.pause(true); }, null, 350);
      await snap('count', () => { const b = document.querySelector('[data-a="resume"]'); b.click(); }, null, 120); await s.wait(900);
      for (const [n, k] of [['shift', 'res-shift'], ['long', 'res-3star'], ['fail', 'res-fail'], ['attack', 'res-attack'], ['daily', 'res-daily']]) { await snap(k, r => { TF.game.paused = false; TF.ui.show('title'); TF.ui.hud.hide(); TF.ui.show('results', r); }, RES[n], 2500); }
      await snap('res-party', r => { const q = Object.assign({}, r); q.level = Object.assign({}, r.level, { party_: true }); TF.ui.show('results', q); }, RES.attack, 2300);
      await snap('toast', () => { TF.ui.show('career'); TF.ui.toast('Win 2 more stars to open this table', 'lock'); }, null, 350); }
    errs.push(...s.errs, ...await s.eval(() => TF.errors)); await s.close(); }
  fs.writeFileSync(__dirname + `/out/${tag}-${pr}.json`, JSON.stringify(all, null, 1)); console.log(pr, Object.keys(all).length, 'screens', Math.round((Date.now() - t0) / 1000) + 's', errs.length ? errs : 'no errors'); }
  L.done(); })().catch(e => { console.error(e); process.exit(1); });
