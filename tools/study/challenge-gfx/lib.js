/* challenge-gfx harness. open(profile, {html, rend:'ss'|'lvp', capture, opts, init}) : ss = SwiftShader (what the others used), lvp = Mesa lavapipe, an independent rasteriser */
const { chromium } = require('playwright'); const H = require('../../h.js'); const path = require('path'), fs = require('fs'), http = require('http');
const root = path.resolve(__dirname, '../../..'); let srv = null, port = 0;
const serve = () => new Promise(r => { if (srv) return r(); srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { s.writeHead(404); s.end(); } else { s.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); s.end(b); } }); }).listen(0, '127.0.0.1', () => { port = srv.address().port; r(); }); });
exports.profiles = H.profiles; exports.root = root;
exports.open = async (prof, o = {}) => {
  await serve(); const d = typeof prof === 'string' ? H.profiles[prof] : prof; const lvp = o.rend === 'lvp'; const env = Object.assign({}, process.env);
  let args; if (lvp) { env.CHROMIUM_WEBGL_RENDERER = 'lavapipe'; env.CHROMIUM_LAVAPIPE_THREADS = 'auto'; args = ['--ignore-gpu-blocklist', '--use-angle=vulkan']; } else args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const b = await chromium.launch({ args: args.concat(o.args || []), env }); const { defaultBrowserType, ...dd } = d; const c = await b.newContext(dd), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 400)); });
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.addInitScript(({ cap, opts, save }) => { if (cap) window.TF = { capture: true }; try { if (!localStorage.getItem('tyfree_seeded')) { localStorage.setItem('tyfree_seeded', '1'); if (opts) localStorage.setItem('tyfree_opt', JSON.stringify(opts)); if (save) for (const k in save) localStorage.setItem('tyfree_' + k, JSON.stringify(save[k])); } } catch (e) { } }, { cap: o.capture !== false, opts: o.opts || null, save: o.save || null });
  if (o.init) await p.addInitScript(o.init, o.initArg);
  await p.goto(`http://127.0.0.1:${port}/${o.html || 'orig/index.html'}`); if (!o.nowait) await p.waitForFunction(() => window.TF && TF.ready, null, { timeout: 180000 });
  return { p, b, c, errs, port, prof: d, W: d.viewport.width, H: d.viewport.height, eval: (f, a) => p.evaluate(f, a), shot: async (f, clip) => { const q = path.resolve(root, 'shots/challenge-gfx', f); fs.mkdirSync(path.dirname(q), { recursive: true }); await p.screenshot({ path: q, timeout: 120000, ...(clip ? { clip } : {}) }); return q; }, close: () => b.close() };
};
exports.done = () => { if (srv) srv.close(); srv = null; };
