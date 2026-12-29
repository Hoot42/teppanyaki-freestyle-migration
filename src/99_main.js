/* TeppanYaki: Freestyle — boot and main loop */
(() => {
'use strict';
const TF = window.TF, G = TF.game, I = TF.input, STEP = 1 / 120; let last = 0, acc = 0, seen = 0, ratio = window.devicePixelRatio;
const stage = document.getElementById('stage'), cv = document.getElementById('gl');
const size = () => { const r = stage.getBoundingClientRect(); I.rect = { left: r.left, top: r.top, width: Math.max(2, r.width), height: Math.max(2, r.height) }; if (TF.gl.gl) TF.gl.resize(I.rect.width, I.rect.height); };
/* title-screen show: the bot performs. No scores are kept. */
TF.attract = () => { if (G.mode === 'title' && !G.S && TF.career) { const l = TF.career.demoLevel ? TF.career.demoLevel() : TF.career.levels[0]; G.start(Object.assign({}, l, { noOpener: true, dessert: false }), { kind: 'demo', seed: 3 + (Math.random() * 1e6 | 0) }); G.mode = 'title'; G.running = false; TF.bot.start(.97); TF.emit('mode', { mode: 'title', kind: 'demo' }); } };
/* use this to start any real session */
TF.play = (level, o) => { TF.bot.stop(); const l = typeof level === 'string' ? TF.career.level(level) : level; TF.lastPlay = [level, o]; if (TF.set.show) TF.set.show(l.venue); const S = G.start(l, o); if (TF.audio.unlock) TF.audio.unlock(); TF.gl.check && TF.gl.check(); return S; };
TF.retry = () => TF.play(...TF.lastPlay);
TF.toTitle = () => { TF.bot.stop(); G.quit(); TF.attract(); };
const stepAll = dt => { TF.dt = dt; I.tick(dt); TF.bot.update(dt); G.update(dt * (G.S && G.S.kind !== 'demo' ? TF.opt.speed : 1)); };
const visual = dt => { TF.particles.update(G.paused ? 0 : dt * (G.S && G.S.kiaiT > 0 ? .6 : 1)); TF.hook('frame', dt); TF.cam.update(dt); TF.hook('lens', dt); TF.gl.render(dt); };   /* lens: things glued to the camera, placed after it has moved */
/* The rules take as many equal steps of about 1/120 s as fit into this frame, so everything moves exactly as far as time has passed. Fixed steps moved things unevenly on 75, 90, 144 and 165 Hz screens and with Safari's whole-millisecond clock */
const loop = now => { requestAnimationFrame(loop); const t0 = performance.now(), raw = Math.max(0, now - last), real = Math.min(.25, raw / 1000 || 0); last = Math.max(last, now); if (document.hidden) return; if (devicePixelRatio !== ratio) { ratio = devicePixelRatio; size(); }   /* dragged to a monitor with another scale: not every browser says so */
  const show = TF.gl.tick(raw, !G.paused); seen = Math.min(.25, seen + real); if (!G.paused) { acc = Math.min(.25, acc + real); if (acc > .0035) { const n = Math.max(1, Math.ceil(acc / STEP - .15)), d = acc / n; acc = 0; for (let i = 0; i < n; i++) stepAll(d); } } if (G.S && G.S.phase === 'over' && G.endT > 0) { G.endT -= real; if (G.endT <= 0) { const S = G.S, r = G.last; if (S.kind === 'demo') { G.quit(); TF.attract(); } else { G.running = false; TF.emit('results', r); } } } if (!show && !TF.gl.stale) return; TF.gl.stale = false; visual(seen); seen = 0; TF.gl.tock(performance.now() - t0); };
TF.debug = { advance(s) { for (let i = 0; i < s * 120; i++) { if (i % 2 === 0) TF.cam.update(1 / 60); stepAll(STEP); if (i % 4 === 3) { TF.particles.update(1 / 30); TF.gl.time += 1 / 30; TF.hook('frame', 1 / 30); TF.hook('lens', 1 / 30); } } }, draw() { visual(1 / 60); } };
const boot = () => { size(); if (!TF.initGL(cv)) { TF.emit('nogl'); const e = document.getElementById('nogl'); if (e) e.hidden = false; return; } size(); addEventListener('resize', size); if (window.ResizeObserver) { const ro = new ResizeObserver(size); ro.observe(stage); } TF.on('opt', () => { TF.cam.dirty = true; size(); }); TF.bindInput(stage.querySelector('#hit') || cv); TF.hook('init');
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.running && !G.paused) G.pause(true); TF.emit('visible', { on: !document.hidden }); if (!document.hidden) TF.gl.check(); });
  { let b0 = null; const btn = e => { const el = document.elementFromPoint(e.clientX, e.clientY), b = el && el.closest('button'); return b && !b.closest('#hud') ? b : null; }, second = e => e.pointerType === 'touch' && !e.isPrimary; addEventListener('pointerdown', e => { if (second(e)) b0 = btn(e); }, true); addEventListener('pointerup', e => { if (!second(e)) return; const b = btn(e); if (b && b === b0) b.click(); b0 = null; }, true); }
  addEventListener('blur', () => { if (!I.touch && TF.ui.current === 'count') return TF.ui.show('pause'); if (!I.touch && G.running && !G.paused && G.S && !G.S.noClock && G.S.kind !== 'demo') G.pause(true); });   /* a click beside the game or another window takes the keyboard away: the shift waits */
  let touched = false; for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => { if (!touched) { touched = true; TF.gl.check(); } }, true);   /* Safari lifts its 30 fps limit for framed pages with the first touch */
  const go = () => { TF.ready = true; if (!TF.capture) { TF.attract(); let n = 0; try { n = TF.gl.bench(() => visual(1 / 60)); } catch (e) { TF.err(e, 'first frames'); } TF.gl.autoStart(n); last = performance.now(); requestAnimationFrame(loop); } else { TF.cam.update(0); } TF.emit('loading', { p: 1 }); TF.emit('ready'); };   /* the first frames (uploads, first use of every program) happen behind the loading screen */
  const wait = () => { const p = TF.warm(); TF.emit('loading', { p: p * .98 }); if (p >= 1) go(); else setTimeout(wait, 16); }; if (TF.capture) go(); else wait(); };
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', boot); else boot();
})();

