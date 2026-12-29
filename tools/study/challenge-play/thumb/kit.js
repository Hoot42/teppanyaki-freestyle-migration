/* page-side helpers shared by the experiments: PLAY(level bits), COOK(list of foods) puts finished dishes on the grill */
exports.inject = p => p.evaluate(() => {
  const G = TF.game, I = TF.input;
  window.PLAY = (o = {}, k = {}) => { TF.play(Object.assign({ id: 'x', name: 'x', venue: 'dojo', foods: ['egg', 'steak', 'shrimp', 'onion'], party: ['kid', 'granny', 'uncle', 'sumo'], noOpener: true, dessert: false, dur: 9999, mods: { requests: 0 } }, o), Object.assign({ seed: 3, kind: 'shift' }, k)); const q = TF.cam.project([0, .06, .8]); I.to(q.x, q.y); TF.hand.pos = [0, .1, .8]; TF.debug.advance(.1); };
  window.NOBOT = { tricks: false, cook: false, second: false, kiai: false };
  /* let the practice partner do the prep, then hand over */
  window.COOK = l => { const out = []; for (const id of l) { G.S.cool = {}; const d = G.startDish(id); if (!d) { out.push(id + ' refused'); continue; } TF.bot.start(1, NOBOT, 5); let n = 0; while (d.phase === 'prep' && n++ < 900) TF.debug.advance(1 / 20); TF.bot.stop(); out.push(id + ':' + d.phase + '@' + d.slot + ' ' + (n / 20).toFixed(1) + 's'); } TF.debug.advance(.6); I.down = false; return out; };
  /* make every dish exactly ready (u = how far into the ready window) */
  window.READY = (u = .1) => { for (const d of G.dishes) if (d.phase === 'cook') { const c = G.stageDef(d); d.t = c.side + c.win * u; } };
  /* free hands: nothing running, no leftovers */
  window.FREE = () => { I.now += .5; G.freeAt = 0; };
  window.OVERLAY = () => { let c = document.getElementById('ov'); if (!c) { c = document.createElement('canvas'); c.id = 'ov'; c.width = innerWidth * 2; c.height = innerHeight * 2; c.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:99999;pointer-events:none'; document.body.append(c); } const g = c.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); return g; };
  document.querySelectorAll('#load').forEach(e => { e.hidden = true; });
});
