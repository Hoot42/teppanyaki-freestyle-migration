/* layout helpers. const L=require('./lib.js'); const s=await L.open('390x664',{save:'pro',capture,opts,ins}); a size WxH is a phone or tablet, "390x844+up47" adds the insets of a notch; profile names of h.js work too */
const H = require('../h.js'), path = require('path'), fs = require('fs');
const UA = H.profiles.iphoneP.userAgent;
const INS = { up47: { top: 47, bottom: 34, left: 0, right: 0 }, up59: { top: 59, bottom: 34, left: 0, right: 0 }, side47: { top: 0, bottom: 21, left: 47, right: 47 }, side59: { top: 0, bottom: 21, left: 59, right: 59 } };
exports.SIZES = { upright: ['320x568', '360x640', '375x553', '390x664', '412x732', '430x739', '360x780'], side: ['568x320', '640x360', '667x331', '750x342', '780x360', '844x390', '915x412'], tablet: ['768x1024', '1024x768'], notchUp: ['390x844+up47', '393x852+up59', '430x932+up59', '375x812+up47'], notchSide: ['844x390+side47', '852x393+side59', '812x375+side47', '932x430+side59'] };
const OLD = require('../checks/saves.js'); exports.saves = OLD.saves;
exports.prof = n => { const m = /^(\d+)x(\d+)(?:\+(\w+))?$/.exec(n); if (!m) return null; return { p: { viewport: { width: +m[1], height: +m[2] }, deviceScaleFactor: +m[1] >= 768 && +m[2] >= 768 ? 1 : 2, isMobile: true, hasTouch: true, userAgent: UA }, ins: m[3] ? INS[m[3]] : null }; };
exports.open = async (n, o = {}) => {
  const q = exports.prof(n) || { p: H.profiles[n], ins: null };
  const s = await H.open(q.p, { html: o.html || 'index.html', capture: o.capture !== false, opts: Object.assign({ quality: 'low', hints: true }, o.opts || {}), save: typeof o.save === 'string' ? exports.saves[o.save] : o.save, init: o.init });
  const ins = o.ins || q.ins; if (ins) { const c = await s.p.context().newCDPSession(s.p); await c.send('Emulation.setSafeAreaInsetsOverride', { insets: ins }); s.cdp = c; }
  s.ins = ins || { top: 0, left: 0, right: 0, bottom: 0 }; s.name = n;
  await s.eval(({ ins, q }) => { TF.gl.noGovern = true; window.INS = ins; if (q) { TF.gl.auto = 0; TF.gl.scale = q; TF.gl.resize(TF.input.rect.width, TF.input.rect.height); } dispatchEvent(new Event('resize')); }, { ins: s.ins, q: o.scale === undefined ? .5 : o.scale });
  await s.p.addScriptTag({ path: path.join(__dirname, 'inpage0.js') }); await s.p.addScriptTag({ path: path.join(__dirname, 'inpage.js') });
  s.aud = (n, x) => s.eval(([n, x]) => LAY.all(n, x), [n, x]); s.wait = ms => s.p.waitForTimeout(ms); s.pic = f => s.shot('shots/layout/' + f); return s; };
fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true }); exports.done = H.done; exports.H = H; exports.out = (n, o) => fs.writeFileSync(path.join(__dirname, 'out', n), typeof o === 'string' ? o : JSON.stringify(o, null, 1)); exports.read = n => JSON.parse(fs.readFileSync(path.join(__dirname, 'out', n)));
exports.run = f => f().then(() => { exports.done(); process.exit(0); }).catch(e => { console.error(e); process.exit(1); });
