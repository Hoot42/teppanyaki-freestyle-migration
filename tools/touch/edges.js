/* cases on top of the tester's: a finger from before the step, the tail of the last tap, a finger that rests after a cut, a cancelled touch */
const L = require('./lib.js'); const [prof = 'iphoneP', html = 'index.html', tag = 'new'] = process.argv.slice(2);
L.run(async () => { const s = await L.open(prof, { html, opts: L.OPT, args: ['--disable-frame-rate-limit', '--disable-gpu-vsync'] });
  await s.eval(() => { const G = TF.game; window.START = (list) => { PLAY({ foods: [] }, { tricks: [] }); G.S.lockInput = false; window.RES = []; const V = TF.verbs; G.run((function* () { for (const [n, o] of list) { const v = V[n](o); window.VV = v; const r = yield v; RES.push({ n, ok: r && r.ok, why: r && r.why, q: r && r.q, c: r && r.n, err: r && r.err !== undefined ? +r.err.toFixed(2) : undefined }); } })(), { id: 't', act: 't' }); }; });
  const res = () => s.eval(() => JSON.stringify(RES) + ' now ' + (TF.game.focus && TF.game.focus.v ? VV.constructor.name + ' t ' + VV.t.toFixed(2) : 'idle'));
  const toss = { from: [0, .1, .5], to: [.8, .5], T: 1, press: true, win: .2, r: .5 };
  const at = async (x, z) => s.sc([x, z]);
  /* 1: finger lands during a wait before the step, stays, lifts as the rings meet */
  for (const lift of [.95, 1.1, .5]) { await s.eval(o => START([['wait', .6], ['toss', o]]), toss); await s.adv(.2); const c = await at(.8, .5); await s.down(c.x, c.y); await s.adv(.4 + lift); await s.up(0); await s.adv(.5); console.log(tag, prof, `finger from before the catch, lifts at ${lift} s of 1 s:`, await res()); }
  /* 2: tap that ends one press must not feed the next, short one */
  await s.eval(() => START([['press', { at: [0, .05, .5], T: .6, win: .2 }], ['press', { at: [.3, .05, .5], T: .3, win: .22 }]])); await s.adv(.6); let c = await at(0, .5); await s.down(c.x, c.y); await s.adv(.1); await s.up(0); await s.adv(.02); console.log(tag, prof, 'tail of the last tap, next ring opens at once:', await res()); await s.adv(1);
  /* 3: finger one makes a cut and rests, finger two makes the others */
  await s.eval(() => START([['slice', { strokes: [-1, -.5, 0, .5, 1].map(x => [[x, .1], [x, .9]]), time: 9, free: true }]])); await s.adv(.2);
  const cut = async (x, id) => { const a = await at(x, .1), b = await at(x, .9); await s.down(a.x, a.y, id); for (let i = 1; i <= 6; i++) { await s.move(a.x + (b.x - a.x) * i / 6, a.y + (b.y - a.y) * i / 6, id); await s.adv(.03); } };
  await cut(-1, 0); await s.adv(.5); for (const x of [-.5, 0, .5, 1]) { await cut(x, 1); await s.up(1); await s.adv(.1); } await s.adv(.2); console.log(tag, prof, 'finger 1 cuts once and rests, finger 2 cuts the other four:', await res()); await s.up(0); await s.adv(.2);
  /* 4: the browser cancels the touch as the rings meet */
  await s.eval(o => START([['toss', o]]), toss); await s.adv(.3); c = await at(.8, .5); await s.down(c.x, c.y); await s.adv(.72); if (s.cancel) await s.cancel(0); else await s.eval(() => document.querySelector('#hit').dispatchEvent(new PointerEvent('pointercancel', { pointerType: 'touch', pointerId: TF.input.pid, bubbles: true }))); await s.adv(.5); console.log(tag, prof, 'touch cancelled as the rings meet:', await res());
  console.log('errors', JSON.stringify(s.errs || []), await s.eval(() => JSON.stringify(TF.errors))); });
