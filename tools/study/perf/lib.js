/* perf lab harness: own static server with cross-origin isolation (5 us timers), CDP session, and helpers that run inside the page */
const { chromium, devices } = require('playwright'); const path = require('path'), fs = require('fs'), http = require('http');
const root = path.resolve(__dirname, '../../..');
const H = require('../../h.js');
const P = Object.assign({}, H.profiles, {
  pc1080: { viewport: { width: 1920, height: 969 }, deviceScaleFactor: 1 },          // 1080p monitor, Chrome maximised (tab strip + address bar)
  pc1080full: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 },
  pc125: { viewport: { width: 1536, height: 742 }, deviceScaleFactor: 1.25 },         // laptop 1080p at 125 %
  pc1440: { viewport: { width: 2560, height: 1329 }, deviceScaleFactor: 1 },
  pc4k150: { viewport: { width: 2560, height: 1329 }, deviceScaleFactor: 1.5 }
});
exports.profiles = P;
let srv = null, port = 0;
const serve = () => new Promise(r => { if (srv) return r(); srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { s.writeHead(404); s.end(); } else { s.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-resource-policy': 'same-origin' }); s.end(b); } }); }).listen(0, '127.0.0.1', () => { port = srv.address().port; r(); }); });
exports.open = async (prof, o = {}) => {
  await serve(); const d = P[prof] || prof;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', ...(o.args || [])] });
  const { defaultBrowserType, ...dd } = d; const c = await b.newContext(dd); const p = await c.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 600)); });
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.addInitScript(({ cap, opts, save }) => { if (cap) window.TF = { capture: true }; try { if (!localStorage.getItem('tyfree_seeded')) { localStorage.setItem('tyfree_seeded', '1'); if (opts) localStorage.setItem('tyfree_opt', JSON.stringify(opts)); if (save) for (const k in save) localStorage.setItem('tyfree_' + k, JSON.stringify(save[k])); } } catch (e) { } }, { cap: o.capture !== false, opts: o.opts || null, save: o.save || null });
  if (o.init) await p.addInitScript(o.init, o.initArg);
  const cdp = await c.newCDPSession(p); const t0 = Date.now();
  await p.goto(`http://127.0.0.1:${port}/${o.html || 'orig/index.html'}`, { waitUntil: o.waitUntil || 'load' });
  if (o.wait !== false) await p.waitForFunction(() => window.TF && TF.ready, null, { timeout: 180000 });
  return { p, b, c, cdp, errs, prof: d, tReady: Date.now() - t0, eval: (f, a) => p.evaluate(f, a), shot: async f => { fs.mkdirSync(path.dirname(path.resolve(root, f)), { recursive: true }); await p.screenshot({ path: path.resolve(root, f), timeout: 120000 }); return f; }, close: async () => { await b.close(); } };
};
exports.done = () => { if (srv) srv.close(); srv = null; };
exports.root = root;
/* page-side: replace GL calls. mode 'stub' = every per-frame call is a no-op (pure JS cost); 'discard' = real calls, rasteriser off (JS + browser binding cost, no pixels) */
exports.glMode = (s, mode) => s.eval(mode => { const g = TF.gl.gl; if (!window.__gl0) window.__gl0 = {}; const names = ['drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced', 'clear', 'blitFramebuffer', 'generateMipmap', 'bindFramebuffer', 'viewport', 'useProgram', 'bindVertexArray', 'bindBuffer', 'bufferSubData', 'bufferData', 'activeTexture', 'bindTexture', 'uniform1f', 'uniform1i', 'uniform2f', 'uniform3f', 'uniform4f', 'uniform1fv', 'uniform2fv', 'uniform3fv', 'uniform4fv', 'uniformMatrix4fv', 'vertexAttrib4f', 'vertexAttrib4fv', 'enable', 'disable', 'depthMask', 'depthFunc', 'blendFunc', 'polygonOffset', 'clearColor'];
  for (const n of names) delete g[n]; if (mode === 'real') { g.disable(g.RASTERIZER_DISCARD); return; }
  if (mode === 'discard') { g.enable(g.RASTERIZER_DISCARD); return; }
  if (mode === 'stub') { const nop = () => { }; for (const n of names) g[n] = nop; } }, mode);
