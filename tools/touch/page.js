/* helpers for first visits: Real page, real loop, real touches (CDP).
   open(prof,{html,save,stepped,raw}) ; stepped = the page's own loop runs on a clock we move (FRAME ms), so 60 frames a second whatever the machine does */
const H = require('../h.js'), fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright'); const root = path.resolve(__dirname, '../..');
exports.H = H; const SH = 'shots/first/'; fs.mkdirSync(path.join(root, SH), { recursive: true });
exports.open = async (prof, o = {}) => {
  const init = () => { let now = 1000, q = [], id = 0; const real = performance.now.bind(performance); window.__real = real; performance.now = () => window.__fake ? now : real(); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => { if (!window.__fake) return raf(cb); q.push(cb); return ++id; }; window.__fake = false; window.TAKE = () => { now = real(); window.__fake = true; return new Promise(r => raf(() => raf(r))); }; window.FRAME = ms => { now += ms; const l = q; q = []; for (const f of l) f(now); }; window.WAITING = () => q.length;
    /* count audio contexts */
    window.__ac = []; for (const n of ['AudioContext', 'webkitAudioContext']) if (window[n]) { const A = window[n]; window[n] = class extends A { constructor(...a) { super(...a); window.__ac.push({ c: this, t: real(), st: this.state }); } }; } };
  const s = await H.open(prof, { html: o.html || 'index.html', capture: false, opts: o.opts || undefined, save: o.save, init, args: ['--autoplay-policy=user-gesture-required', ...(o.args || [])] });
  return exports.wrap(s, o);
};
exports.wrap = async (s, o = {}) => { s.cdp = await s.c.newCDPSession(s.p); const T = new Map(); s.T = T;
  const pt = (x, y, id) => ({ x, y, id, radiusX: 9, radiusY: 9, force: .5 }), send = (type, touchPoints) => s.cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  s.down = async (x, y, id = 0) => { T.set(id, pt(x, y, id)); await send('touchStart', [...T.values()]); };
  s.move = async (x, y, id = 0) => { if (!T.has(id)) return; T.set(id, pt(x, y, id)); await send('touchMove', [...T.values()]); };
  s.up = async (id = 0) => { const g = T.get(id); T.delete(id); if (g) await send('touchEnd', T.size ? [g] : []); };
  s.wait = ms => new Promise(r => setTimeout(r, ms));
  s.pic = async n => { await s.shot(SH + n + '.png'); return n; };
  s.texts = () => s.eval(() => { const out = []; const vis = e => { for (let q = e; q && q !== document.body; q = q.parentElement) { const c = getComputedStyle(q); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < .05 || q.hidden) return false; } return true; }; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while (n = w.nextNode()) { const t = n.textContent.trim(); if (!t) continue; const e = n.parentElement; if (/^(SCRIPT|STYLE)$/.test(e.tagName)) continue; const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (!b.width || b.bottom < 0 || b.top > innerHeight || b.right < 0 || b.left > innerWidth) continue; if (!vis(e)) continue; out.push({ t, x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), fs: Math.round(parseFloat(getComputedStyle(e).fontSize) * 10) / 10 }); } return out; });
  s.buttons = () => s.eval(() => [...document.querySelectorAll('button,[data-a],[data-cmd],a,[role=button],input,select')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(e).visibility === 'visible' && +getComputedStyle(e).opacity > .05; }).map(e => { const r = e.getBoundingClientRect(); return { a: e.dataset.a || e.dataset.cmd || e.dataset.t || e.dataset.choose || '', v: e.dataset.v || '', t: (e.textContent || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 60), r: [r.left, r.top, r.width, r.height].map(Math.round), dis: e.disabled || e.getAttribute('aria-disabled') || '' }; }));
  s.where = (sel, n = 0) => s.eval(([sel, n]) => { const l = [...document.querySelectorAll(sel)].filter(q => { const r = q.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight && getComputedStyle(q).visibility === 'visible'; }), e = l[n]; if (!e) return null; const r = e.getBoundingClientRect(); return { x: (Math.max(0, r.left) + Math.min(innerWidth, r.right)) / 2, y: (Math.max(0, r.top) + Math.min(innerHeight, r.bottom)) / 2, w: r.width, h: r.height }; }, [sel, n]);
  s.tapAt = async (x, y, ms = 70) => { await s.down(x, y); await s.wait(ms); await s.up(); };
  s.tap = async (sel, n = 0) => { const b = await s.where(sel, n); if (!b) throw Error('not on screen: ' + sel); await s.tapAt(b.x, b.y); return b; };
  s.take = async (render = false) => { await s.eval(async render => { if (!render) { TF.gl.__render = TF.gl.render; TF.gl.render = () => { }; } await TAKE(); for (let i = 0; i < 3; i++) FRAME(16.667); if (!WAITING()) throw Error('no loop'); }, render); s.stepped = true; };
  s.adv = sec => s.eval(sec => { const n = Math.max(1, Math.round(sec * 60)); for (let i = 0; i < n; i++) FRAME(16.6667); }, sec);
  s.draw = () => s.eval(() => { if (TF.gl.__render) { TF.gl.__render.call(TF.gl, 1 / 60); } else TF.debug.draw(); });
  s.sc = p => s.eval(p => { const q = TF.cam.project(p.length === 2 ? [p[0], .05, p[1]] : p), I = TF.input; return { x: q.x + I.rect.left, y: q.y + I.rect.top }; }, p);
  return s; };
exports.run = f => f().then(() => { H.done(); process.exit(0); }).catch(e => { console.error(e); process.exit(1); });
