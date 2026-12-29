/* Test harness. const H=require('./h.js'); const s=await H.open('iphoneP',{html:'index.html'}); ... await s.close()   (html: a path inside the project folder)
   Profiles are what a phone's browser really gives a page (bars included), at the phone's real pixel ratio. */
const { chromium, devices } = require('playwright'); const path = require('path'), fs = require('fs'), http = require('http');
const P = {
  iphoneP: devices['iPhone 14'], iphoneL: devices['iPhone 14 landscape'],
  sePortrait: devices['iPhone SE'], seL: devices['iPhone SE landscape'],
  pixelP: devices['Pixel 7'], pixelL: devices['Pixel 7 landscape'],
  smallP: Object.assign({}, devices['Galaxy S8'], {}), smallL: devices['Galaxy S8 landscape'],
  ipadP: devices['iPad Mini'], ipadL: devices['iPad Mini landscape'],
  desk: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }, deskBig: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }, deskSmall: { viewport: { width: 1024, height: 640 }, deviceScaleFactor: 1 }
};
exports.profiles = P;
let srv = null, port = 0; const root = path.resolve(__dirname, '..');
const serve = () => new Promise(r => { if (srv) return r(); srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { s.writeHead(404); s.end(); } else { s.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); s.end(b); } }); }).listen(0, '127.0.0.1', () => { port = srv.address().port; r(); }); });
/* o: {html:'index.html', capture:true (no loop: you step it), opts:{quality:'high',...}, init: fn run before the page's scripts, args} */
exports.open = async (prof, o = {}) => {
  await serve(); const d = P[prof] || prof; const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(o.args || [])] });
  const { defaultBrowserType, ...dd } = d; const c = await b.newContext(dd); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 600)); });
  const FD = path.join(root, 'tools/fonts/'), local = o.fonts !== false && fs.existsSync(FD + 'css2.css');   /* the page's real web fonts from a local copy (tools/getfonts.py), so text has its real width; without it the system's fonts stand in */
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => { if (!local) return r.abort(); const u = r.request().url(), h = { 'access-control-allow-origin': '*' }; if (/googleapis/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', headers: h, body: fs.readFileSync(FD + 'css2.css', 'utf8') }); const f = FD + 'files/' + u.replace('https://fonts.gstatic.com/', '').replace(/\//g, '_'); return fs.existsSync(f) ? r.fulfill({ status: 200, contentType: 'font/woff2', headers: h, body: fs.readFileSync(f) }) : r.abort(); });
  await p.addInitScript(({ cap, opts, save }) => { if (cap) window.TF = { capture: true }; try { if (!localStorage.getItem('tyfree_seeded')) { localStorage.setItem('tyfree_seeded', '1'); if (opts) localStorage.setItem('tyfree_opt', JSON.stringify(opts)); if (save) for (const k in save) localStorage.setItem('tyfree_' + k, JSON.stringify(save[k])); } } catch (e) { } }, { cap: o.capture !== false, opts: o.opts || null, save: o.save || null });
  if (o.init) await p.addInitScript(o.init);
  await p.goto(`http://127.0.0.1:${port}/${o.html || 'index.html'}`); await p.waitForFunction(() => window.TF && TF.ready, null, { timeout: 180000 });
  if (local) await p.evaluate(async () => { if (![...document.querySelectorAll('link')].some(l => /googleapis/.test(l.href))) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Zen+Kaku+Gothic+New:wght@500;700;900&display=swap'; const ok = new Promise(r => { l.onload = r; l.onerror = r; }); document.head.appendChild(l); await ok; } try { await Promise.all(['400 16px "Dela Gothic One"', '500 16px "Zen Kaku Gothic New"', '700 16px "Zen Kaku Gothic New"', '900 16px "Zen Kaku Gothic New"'].map(f => document.fonts.load(f, 'Aa気合'))); } catch (e) { } });
  return { p, b, c, errs, prof: d, eval: (f, a) => p.evaluate(f, a), shot: async f => { fs.mkdirSync(path.dirname(path.resolve(root, f)), { recursive: true }); await p.screenshot({ path: path.resolve(root, f), timeout: 120000 }); return f; }, close: async () => { await b.close(); } };
};
exports.done = () => { if (srv) srv.close(); srv = null; };
