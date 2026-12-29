/* node tools/beforeafter.js <old.html> <new.html> <outdir> [profiles] : the same shift on both pages, phone and computer, at the first calm moment (a dish on the grill, no banner, no close-up).
   Old page: at the step its automatic quality ends on after about ten seconds at 30 fps (auto 0, scale .55). New page: the step it holds on a phone or computer with room (rung -1). */
const H = require('./h.js'), fs = require('fs'); const [oldP, newP, out, profs = 'iphoneP,iphoneL,desk'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const SC = [['alley3', 24, 3], ['bamboo2', 30, 2], ['harbor4', 40, 4], ['palace2', 34, 5]];
(async () => { for (const pr of profs.split(',')) for (const [k, html] of [['old', oldP], ['new', newP]]) { const s = await H.open(pr, { html, opts: { hints: false, quality: 'auto' } });
  for (const [lv, sec, seed] of SC) {
    const r = await s.eval(([k, lv, sec, seed]) => { const G = TF.gl; G.noGovern = true; const R = TF.input.rect; TF.play(lv, { seed, kind: 'shift' }); TF.bot.start(.95); TF.debug.advance(sec);
      const busy = () => TF.cam.cut || !TF.game.focus || TF.game.S.kiaiT > 0;
      let n = 0; while (n++ < 240 && busy()) TF.debug.advance(.125); TF.debug.advance(.25);
      if (k === 'old') { G.auto = 0; G.scale = .55; } else { G.rung = -1; } G.resize(R.width, R.height); TF.debug.draw(); TF.debug.draw(); return { waited: n / 8, w: G.pw || G.w, h: G.ph || G.h, dish: TF.game.focus && (TF.game.focus.id || TF.game.focus.food) }; }, [k, lv, sec, seed]);
    await s.p.waitForTimeout(3200); /* the words run in real time: let them end */ await s.eval(() => { document.getAnimations().forEach(a => { try { if (a.effect.getTiming().iterations !== Infinity) a.finish(); } catch (e) { } }); TF.debug.draw(); }); await s.shot(`${out}/${k}-${pr}-${lv}.png`); console.log(k, pr, lv, JSON.stringify(r)); }
  console.log(k, pr, 'errors', s.errs.length, await s.eval(() => TF.errors.length)); await s.close(); } H.done(); process.exit(0); })().catch(e => { console.error(e); process.exit(1); });
