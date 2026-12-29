/* node popt.js <profile> <html>  -> how long a trick name, a banner and a shout are really readable (computed opacity sampled every 10 ms on the page's own clock) */
const L = require('./lib.js'); const [pr = 'iphoneP', html = 'orig/index.html'] = process.argv.slice(2);
(async () => { const s = await L.open(pr, { html, save: 'pro', scale: .2 }); const r = await s.eval(async () => { TF.game.paused = false; TF.play('palace4', { seed: 4 }); TF.debug.advance(14); TF.debug.draw(); const U = TF.ui, out = {};
    U.hud.call('Warm up', 'good', 5, 1, 0); await new Promise(r => setTimeout(r, 300));
    const run = (name, sel, f, ms) => new Promise(done => { document.getAnimations().forEach(a => { try { a.finish(); } catch (x) { } }); f(); const e = document.querySelector(sel); const t0 = performance.now(); let full = 0, half = 0, last = t0; const k = setInterval(() => { const t = performance.now(), o = +getComputedStyle(e).opacity; if (o > .95) full += t - last; if (o > .5) half += t - last; last = t; if (t - t0 > ms) { clearInterval(k); out[name] = `fully visible ${Math.round(full)} ms, more than half visible ${Math.round(half)} ms`; done(); } }, 10); });
    await run('trick name, small trick (declared 1050 ms)', '.c0', () => U.hud.call('Spatula Spin', 'good', 5, 1, 0), 1500);
    await run('trick name, big trick (declared 1750 ms)', '.c0', () => U.hud.call('Behind the Back', 'perfect', 14, 1, 1), 2200);
    await run('banner "No dessert tonight" (declared 2000 ms)', '.h-ban', () => U.banner('残念', 'No dessert tonight', 'The crowd had to be above 60', 2), 2400);
    await run('banner "Show time" (declared 1800 ms)', '.h-ban', () => U.banner('本番', 'Show time', 'Pick a food. Fill the gaps with tricks', 1.8), 2200);
    await run('shout splash (declared 1150 ms)', '.h-yell', () => TF.emit('yell', { jp: 'いらっしゃい！', text: 'Irasshai!', en: 'Welcome!' }), 1500);
    return out; }); console.log(pr, html); for (const k in r) console.log('  ' + k.padEnd(48), r[k]); await s.close(); L.done(); })().catch(e => { console.error(e); process.exit(1); });
