/* TeppanYaki: Freestyle — boot and main loop */
(() => {
'use strict';
const TF = window.TF, G = TF.game, I = TF.input, STEP = 1 / 120; let last = 0, acc = 0, hiddenPause = false;
const stage = document.getElementById('stage'), cv = document.getElementById('gl');
const size = () => { const r = stage.getBoundingClientRect(); I.rect = { left: r.left, top: r.top, width: Math.max(2, r.width), height: Math.max(2, r.height) }; if (TF.gl.gl) TF.gl.resize(I.rect.width, I.rect.height); };
/* title-screen show: the bot performs. No scores are kept. */
TF.attract = () => { if (G.mode === 'title' && !G.S && TF.career) { const l = TF.career.demoLevel ? TF.career.demoLevel() : TF.career.levels[0]; G.start(Object.assign({}, l, { noOpener: true, dessert: false }), { kind: 'demo', seed: 3 + (Math.random() * 1e6 | 0) }); G.mode = 'title'; G.running = false; TF.bot.start(.97); TF.emit('mode', { mode: 'title', kind: 'demo' }); } };
/* use this to start any real session */
TF.play = (level, o) => { TF.bot.stop(); const l = typeof level === 'string' ? TF.career.level(level) : level; TF.lastPlay = [level, o]; if (TF.set.show) TF.set.show(l.venue); const S = G.start(l, o); if (TF.audio.unlock) TF.audio.unlock(); return S; };
TF.retry = () => TF.play(...TF.lastPlay);
TF.toTitle = () => { TF.bot.stop(); G.quit(); TF.attract(); };
const stepAll = dt => { I.tick(dt); TF.bot.update(dt); G.update(dt * (G.S && G.S.kind !== 'demo' ? TF.opt.speed : 1)); };
const visual = dt => { TF.particles.update(G.paused ? 0 : dt * (G.S && G.S.kiaiT > 0 ? .6 : 1)); TF.hook('frame', dt); TF.cam.update(dt); TF.gl.render(dt); };
const loop = now => { requestAnimationFrame(loop); const real = Math.min(.25, (now - last) / 1000 || 0); last = now; if (document.hidden) return; TF.gl.govern(real); if (!G.paused) { acc += real; let n = 0; while (acc >= STEP && n++ < 32) { stepAll(STEP); acc -= STEP; } if (n >= 32) acc = 0; } if (G.S && G.S.phase === 'over' && G.endT > 0) { G.endT -= real; if (G.endT <= 0) { const S = G.S, r = G.last; if (S.kind === 'demo') { G.quit(); TF.attract(); } else { G.running = false; TF.emit('results', r); } } } visual(real); };
TF.debug = { advance(s) { for (let i = 0; i < s * 120; i++) { if (i % 2 === 0) TF.cam.update(1 / 60); stepAll(STEP); if (i % 4 === 3) { TF.particles.update(1 / 30); TF.gl.time += 1 / 30; TF.hook('frame', 1 / 30); } } }, draw() { visual(1 / 60); } };
const boot = () => { size(); if (!TF.initGL(cv)) { TF.emit('nogl'); const e = document.getElementById('nogl'); if (e) e.hidden = false; return; } size(); addEventListener('resize', size); if (window.ResizeObserver) { const ro = new ResizeObserver(size); ro.observe(stage); } TF.on('opt', size); TF.bindInput(stage.querySelector('#hit') || cv); TF.hook('init');
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.running && !G.paused) G.pause(true); TF.emit('visible', { on: !document.hidden }); });
  const go = () => { TF.emit('loading', { p: 1 }); TF.ready = true; if (!TF.capture) { TF.attract(); last = performance.now(); requestAnimationFrame(loop); } else { TF.cam.update(0); } TF.emit('ready'); };
  const wait = () => { const p = TF.warm(); TF.emit('loading', { p: p * .98 }); if (p >= 1) go(); else setTimeout(wait, 16); }; if (TF.capture) go(); else wait(); };
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', boot); else boot();
})();

