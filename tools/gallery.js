/* node tools/gallery.js <html> <tag> <profile,profile..> [screens|play|all]  -> shots/<tag>/<profile>-<name>.png + contact sheets */
const H = require('./h.js'); const [html = 'index.html', tag = 'g', profs = 'iphoneP,iphoneL', what = 'all'] = process.argv.slice(2);
const save = { profile: undefined };
(async () => {
  for (const pr of profs.split(',')) {
    const s = await H.open(pr, { html, opts: { hints: true } }); const sh = n => s.shot(`shots/${tag}/${pr}-${n}.png`);
    const issues = {}; const audit = async n => { issues[n] = await s.eval(() => { const W = innerWidth, Hh = innerHeight, out = []; const vis = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 1 && r.height > 1 && c.visibility !== 'hidden' && +c.opacity > .05 && e.offsetParent !== null; };
      document.querySelectorAll('button,input,[data-cmd],[data-a]').forEach(b => { if (!vis(b)) return; const r = b.getBoundingClientRect(); if (Math.min(r.width, r.height) < 40) out.push('small target ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + (b.className || b.id) + ' "' + (b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 24) + '"'); if (r.right > W + 1 || r.left < -1) out.push('off side ' + (b.className || b.id)); });
      const seen = new Set(); document.querySelectorAll('#ui *').forEach(e => { if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return; if (!vis(e)) return; const f = parseFloat(getComputedStyle(e).fontSize); if (f < 13) { const k = (e.className && e.className.baseVal === undefined ? e.tagName + '.' + e.className : e.tagName) + '@' + f.toFixed(1); if (!seen.has(k)) { seen.add(k); out.push('small text ' + k + ' "' + e.textContent.trim().slice(0, 24) + '"'); } } if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible') { const k = 'clip ' + e.className; if (!seen.has(k)) { seen.add(k); out.push('clipped ' + e.tagName + '.' + e.className + ' "' + e.textContent.trim().slice(0, 24) + '"'); } } }); return out.slice(0, 40); }); };
    if (what !== 'play') { await s.eval(() => { TF.debug.draw(); });
      for (const [n, a] of [['title'], ['career'], ['brief', 'alley3'], ['attack'], ['daily'], ['shop'], ['book'], ['records'], ['options'], ['how']]) { await s.eval(([n, a]) => { TF.ui.show(n, a); }, [n, a]); await s.p.waitForTimeout(450); await sh('s-' + n); await audit(n); } await s.eval(() => TF.ui.hideScreen()); }
    if (what !== 'screens') {
      for (const [n, lv, sec, seed] of [['alley1', 'alley1', 17, 5], ['alley3', 'alley3', 40, 3], ['harbor4', 'harbor4', 46, 4], ['palace4', 'palace4', 55, 9], ['attack', 'attack', 30, 2]]) {
        await s.eval(([lv, sec, seed]) => { try { TF.play(lv, { seed, kind: lv === 'attack' ? 'attack' : 'shift' }); } catch (e) { TF.play(TF.career.levels[0], { seed }); } TF.bot.start(.75); TF.debug.advance(sec); TF.debug.draw(); }, [lv, sec, seed]); await sh('p-' + n); await audit('p-' + n); }
      await s.eval(() => { TF.bot.stop(); TF.game.pause(true); }); await s.p.waitForTimeout(400); await sh('p-pause');
      await s.eval(() => { TF.game.pause(false); TF.play('alley3', { seed: 3 }); TF.bot.start(.9); let n = 0; while (TF.game.S && TF.game.S.phase !== 'over' && n++ < 200) TF.debug.advance(1); TF.bot.stop(); TF.emit('results', TF.game.last); }); await s.p.waitForTimeout(3500); await sh('p-results'); await audit('results');
    }
    console.log('== ' + pr, JSON.stringify(issues, null, 1)); console.log(pr, 'errors', s.errs, await s.eval(() => TF.errors)); await s.close(); }
  H.done(); })().catch(e => { console.error(e); process.exit(1); });
