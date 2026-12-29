/* hud audit helpers. const L=require('./lib.js'); const s=await L.open('iphoneP',{html,save:'pro'|'new'|{...},opts,capture}); await s.aud('name') -> issues; await s.shot('file') */
const H = require('../../h.js'), path = require('path'), fs = require('fs');
const U = H.profiles.iphoneP.userAgent, ph = (w, h, d, ins) => ({ viewport: { width: w, height: h }, deviceScaleFactor: d, isMobile: true, hasTouch: true, userAgent: U, ins });
const X = exports.X = {
  iphoneP50: ph(390, 614, 3), iphoneL50: ph(750, 290, 3), smallL50: ph(740, 310, 3), smallP50: ph(360, 690, 3), seL50: ph(568, 270, 2),
  iphoneLcover: ph(844, 340, 3, { top: 0, left: 47, right: 47, bottom: 21 }),       /* Safari sideways, page asks viewport-fit=cover (it does) */
  iphonePfull: ph(390, 844, 3, { top: 47, left: 0, right: 0, bottom: 34 }),            /* home-screen app or full-screen web view */
  iphoneLfull: ph(844, 390, 3, { top: 0, left: 47, right: 47, bottom: 21 }), smallPbars: ph(360, 612, 3), smallLbars: ph(740, 280, 3),
  desk1600: { viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 }, desk1024: { viewport: { width: 1024, height: 700 }, deviceScaleFactor: 1 }, deskNarrow: { viewport: { width: 760, height: 700 }, deviceScaleFactor: 1 }, ipadP: Object.assign(ph(820, 1106, 2), { isMobile: true }), ipadL: ph(1180, 746, 2)
};
exports.names = Object.keys(H.profiles).concat(Object.keys(X));
const LV = ['alley1', 'alley2', 'alley3', 'alley4', 'bamboo1', 'bamboo2', 'bamboo3', 'bamboo4', 'harbor1', 'harbor2', 'harbor3', 'harbor4', 'skyline1', 'skyline2', 'skyline3', 'skyline4', 'palace1', 'palace2', 'palace3', 'palace4'];
const TR = ['flip', 'spin', 'toss', 'sky', 'shaker', 'drum', 'double', 'behind', 'eggroll', 'thunder', 'hattrick', 'steam', 'cyclone', 'flamewrite'];
exports.saves = {
  new: null,
  mid: { profile: { v: 1, money: 214.5, stars: { alley1: 3, alley2: 2, alley3: 2, alley4: 1, bamboo1: 1 }, owned: ['flip', 'spin', 'toss', 'shaker', 'drum'], setList: ['spin', 'toss', 'shaker', 'drum'], plays: { alley1: 2, alley2: 2, alley3: 3, alley4: 2, bamboo1: 1 }, tutorialDone: true, totals: { shifts: 10, tips: 214, plates: 55 } } },
  pro: { profile: { v: 1, money: 12480.75, stars: Object.fromEntries(LV.map((l, i) => [l, i < 15 ? 3 : i < 19 ? 2 : 1])), best: Object.fromEntries(LV.map((l, i) => [l, { tips: 40.25 + i * 3, score: 4000, combo: 12 + i, diff: 'normal' }])), owned: TR, setList: TR.slice(1, 9), plays: Object.fromEntries(LV.map(l => [l, 4])), mastery: { egg: { count: 60, perfects: 40, rank: 2 }, spin: { count: 120, perfects: 70, rank: 3 } }, tutorialDone: true, attackBest: 1240, endlessBest: { score: 5820, tips: 90, time: 312 }, chefRank: 5, totals: { shifts: 84, tips: 3120.5, plates: 602, perfectPlates: 210, bestCombo: 31, requests: 77, missed: 140, burnt: 22, kiai: 61 }, achievements: { first: '2026-12-20', hearts: '2026-12-21', train: '2026-12-22', noburn: '2026-12-22' }, cosmetics: { owned: ['hat_toque', 'coat_white', 'spat_steel', 'flame_classic', 'hat_band', 'coat_wave'], equipped: { hat: 'hat_band', coat: 'coat_wave', spatula: 'spat_steel', flame: 'flame_classic' } }, daily: { date: '2026-12-28', best: 41.2, plays: 2, days: 6 } } }
};
exports.done = H.done; exports.H = H;
/* the real web fonts, from a local cache (the page skips its font link in capture mode, so the plain harness measures fallback fonts) */
const FD = __dirname + '/../../fonts/';
exports.fonts = async p => { await p.unroute(/fonts\.(googleapis|gstatic)\.com/).catch(() => { }); await p.route(/fonts\.googleapis\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(FD + 'css2.css', 'utf8') }));
  await p.route(/fonts\.gstatic\.com/, r => { const f = FD + 'files/' + r.request().url().replace('https://fonts.gstatic.com/', '').replace(/\//g, '_'); if (fs.existsSync(f)) r.fulfill({ status: 200, contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) }); else r.abort(); });
  await p.evaluate(async () => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Zen+Kaku+Gothic+New:wght@500;700;900&display=swap'; const ok = new Promise(r => { l.onload = r; l.onerror = r; }); document.head.appendChild(l); await ok; await Promise.all(['400 16px "Dela Gothic One"', '500 16px "Zen Kaku Gothic New"', '700 16px "Zen Kaku Gothic New"', '900 16px "Zen Kaku Gothic New"'].map(f => document.fonts.load(f, 'Aa0$気合焼群'))); }); };
exports.open = async (prof, o = {}) => {
  const P = X[prof] || H.profiles[prof] || prof, ins = o.ins || P.ins; const d = Object.assign({}, P); delete d.ins;
  const s = await H.open(d, { html: o.html || 'orig/index.html', capture: o.capture !== false, opts: Object.assign({ quality: 'low', hints: true }, o.opts || {}), save: typeof o.save === 'string' ? exports.saves[o.save] : o.save, init: o.init, fonts: false });
  if (o.fonts !== false) await exports.fonts(s.p);
  if (ins) { const c = await s.p.context().newCDPSession(s.p); await c.send('Emulation.setSafeAreaInsetsOverride', { insets: ins }); s.cdp = c; }
  s.ins = ins || { top: 0, left: 0, right: 0, bottom: 0 }; s.name = prof;
  await s.eval(({ ins, q }) => { TF.gl.noGovern = true; window.INS = ins; if (q) { TF.gl.auto = 0; TF.gl.scale = q; TF.gl.resize(TF.input.rect.width, TF.input.rect.height); } }, { ins: s.ins, q: o.scale === undefined ? .8 : o.scale });
  await s.p.addScriptTag({ path: path.join(__dirname, 'inpage.js') });
  s.aud = (n, x) => s.eval(([n, x]) => AUD.run(n, x), [n, x || {}]);
  s.wait = ms => s.p.waitForTimeout(ms);
  return s; };
