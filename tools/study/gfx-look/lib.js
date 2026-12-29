/* open the lab page at a frozen moment and render any job from it */
const path = require('path'), fs = require('fs'); const H = require(path.resolve(__dirname, '../../h.js'));
H.profiles.lap15 = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 };
H.profiles.lap125 = { viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 };
H.profiles.retina = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 };
const M = exports.moments = { alley: ['alley3', 3, 34], fire: ['alley3', 3, 42], harbor: ['harbor4', 4, 20], palace: ['palace4', 9, 36], alleyfire: ['alley3', 3, 21], bamboo: ['bamboo2', 5, 20], sky: ['skyline3', 3, 30], volc: ['volcano', 2, 30] };
const SEED = () => { let a = 12345; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const INPAGE = () => { let T_;
  const R = TF.gl, gl = R.gl, cv = document.getElementById('gl'), cam = TF.cam, L = TF.LAB; window.X = {};
  const f0 = TF.flash; let rec = null; TF.flash = (...a) => { if (rec) rec.push(JSON.parse(JSON.stringify(a))); return f0(...a); };
  X.freeze = () => { if (X.post) Object.assign(TF.post, JSON.parse(JSON.stringify(X.post))); TF.debug.draw(); rec = []; TF.debug.draw(); X.keep = rec; rec = null; X.post = JSON.parse(JSON.stringify(TF.post)); X.proj = new Float32Array(cam.proj); X.vp = new Float32Array(cam.vp); X.W = R.w; X.Hh = R.h; };
  X.setup = j => { Object.assign(TF.post, JSON.parse(JSON.stringify(X.post)), j.post || {}); if (L) { L.u.fill(0); L.u[10] = .35; L.u[11] = .9; L.u[6] = 1; for (const k in (j.u || {})) L.u[+k] = j.u[k]; L.ms = j.ms === undefined ? null : j.ms; L.bloomPx = j.bloomPx || 0; L.split = !!j.split; L.noTr = !!j.noTr; L.opq = !!j.opq; L.refDiv = j.refDiv || 0; L.noRef = !!j.noRef; L.chain = null; L.skip = j.skip ? new Function('n', 'isRef', 'return ' + j.skip) : null;
      if (j.chain) { const c = Object.assign({}, j.chain); c.w = Math.round(X.W * c.px); c.h = Math.round(X.Hh * c.px); L.chain = c; } }
    const lv = j.level === undefined ? 2 : j.level; R.auto = lv; TF.opt.quality = 'auto'; R.noGovern = true; const base = Math.min([.72, 1, 1.6][lv], Math.max(1, devicePixelRatio) * (lv ? 1 : .72)); R.scale = j.scale || 1; R.forceScale = j.px ? j.px / base : 0; if (R.ladder) { X.lad = X.lad || JSON.parse(JSON.stringify(R.ladder)); R.ladder.forEach((q, i) => Object.assign(q, X.lad[i], j.q || {})); R.rung = j.rung || 0; T_ = null; R.pw = 0; }
    const sz = j.shS || 1536; if (R.shS !== sz) { R.shS = sz; gl.deleteTexture(R.shT); R.shT = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.shT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, sz, sz); for (const [a, b] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.bindFramebuffer(gl.FRAMEBUFFER, R.shF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, R.shT, 0); }
    R.resize(X.W, X.Hh); };
  const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  X.draw = (jx = 0, jy = 0) => { const P = new Float32Array(X.proj); P[8] += jx * 2 / R.pw; P[9] += jy * 2 / R.ph; cam.proj = P; cam.vp = TF.m.mul(P, cam.view); X.keep.forEach(a => f0(...a)); const t = R.time; R.render(0); R.time = t; };
  X.read = () => { const w = cv.width, h = cv.height, b = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.pixelStorei(gl.PACK_ALIGNMENT, 1); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return { w, h, b }; };
  const LUT = new Float32Array(256); for (let i = 0; i < 256; i++) LUT[i] = Math.pow(i / 255, 2.2);
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  const rgb = (b, w, h) => { const o = new Uint8Array(w * h * 3); for (let y = 0; y < h; y++) { let s = (h - 1 - y) * w * 4, d = y * w * 3; for (let x = 0; x < w; x++, s += 4, d += 3) { o[d] = b[s]; o[d + 1] = b[s + 1]; o[d + 2] = b[s + 2]; } } return o; };
  /* one job -> {w,h,data(base64 rgb)} */
  X.run = j => { X.setup(j); const t0 = performance.now(); if (!j.jit) { X.draw(0, 0); if (j.twice) X.draw(0, 0); const r = X.read(); gl.finish(); return { w: r.w, h: r.h, pw: R.pw, ph: R.ph, ms: performance.now() - t0, d: b64(rgb(r.b, r.w, r.h)), tris: R.stats.tris, draws: R.stats.draws }; }
    let acc = null, w, h; for (let i = 0; i < j.jit; i++) { if (L) L.u[8] = j.hold ? 0 : i + 1; X.draw(hal(i + 1, 2) - .5, hal(i + 1, 3) - .5); const r = X.read(); w = r.w; h = r.h; if (!acc) acc = new Float32Array(w * h * 4); const b = r.b; for (let k = 0; k < b.length; k++) acc[k] += LUT[b[k]]; }
    const o = new Uint8Array(acc.length); for (let k = 0; k < o.length; k++) o[k] = Math.round(255 * Math.pow(acc[k] / j.jit, 1 / 2.2)); return { w, h, pw: R.pw, ph: R.ph, ms: performance.now() - t0, d: b64(rgb(o, w, h)), jit: j.jit }; };
};
exports.open = async (prof, moment, o = {}) => { const [lv, seed, secs] = Array.isArray(moment) ? moment : M[moment]; const t0 = Date.now();
  const s = await H.open(prof, { html: o.html || 'tools/study/gfx-look/lab.html', init: SEED, opts: o.opts }); await s.eval(INPAGE);
  await s.eval(([lv, seed, n, sk]) => { TF.gl.noGovern = true; TF.gl.auto = 2; TF.play(lv, { seed }); TF.bot.start(sk); TF.debug.advance(n); X.freeze(); }, [lv, seed, secs, o.skill || .9]);
  s.t = () => ((Date.now() - t0) / 1000).toFixed(1); return s; };
/* raw rgb files: name.rgb + name.json; analysis is in python */
exports.save = (dir, name, r) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name + '.rgb'), Buffer.from(r.d, 'base64')); const m = Object.assign({}, r); delete m.d; fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(m)); };
exports.H = H; exports.root = path.resolve(__dirname, '../../..');
exports.SEED = SEED; exports.INPAGE = INPAGE;
