/* helpers: opens a page and puts a small finger / mouse player into it (synthetic pointer events on the real #hit element, between exact game steps) */
const H = require('../h.js'), fs = require('fs'), path = require('path');
exports.H = H; exports.NEW = 'index.html'; exports.OLD = 'orig/index.html';
exports.open = async (prof, o = {}) => { const s = await H.open(prof, o); await s.eval(() => {
  const hit = document.querySelector('#hit') || document.getElementById('gl');
  window.T = {
    log: [], kind: 'touch',
    ev(type, id, x, y, o = {}) { const r = hit.getBoundingClientRect(), k = o.kind || T.kind; hit.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: k, isPrimary: o.primary !== undefined ? o.primary : id === 1, clientX: x + r.left, clientY: y + r.top, bubbles: true, cancelable: true, button: type === 'pointermove' ? -1 : (o.button || 0), buttons: type === 'pointerup' ? 0 : 1 })); },
    down: (x, y, id = 1, o) => T.ev('pointerdown', id, x, y, o), move: (x, y, id = 1, o) => T.ev('pointermove', id, x, y, o), up: (x, y, id = 1, o) => T.ev('pointerup', id, x, y, o), cancel: (x, y, id = 1, o) => T.ev('pointercancel', id, x, y, o),
    adv: s => { const n = Math.max(1, Math.round(s * 120)); for (let i = 0; i < n; i++) TF.debug.advance(1 / 120); },
    /* a drag from a to b in sec seconds */
    drag(a, b, sec, id = 1, o) { const n = Math.max(1, Math.round(sec * 60)); for (let i = 1; i <= n; i++) { T.move(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, id, o); T.adv(1 / 60); } },
    px: (x, z, y = .05) => { const p = TF.cam.project([x, y, z]); return [p.x, p.y]; },
    shift(o = {}) { const l = TF.career.levels[0]; TF.bot.stop(); TF.play(Object.assign({}, l, { noOpener: true, dessert: false, dur: 9999 }, o), { kind: o.kind || 'shift', seed: o.seed || 5 }); TF.game.S.meter = 50; T.adv(.3); return TF.game.S; },
    verb(f) { window.__r = undefined; TF.game.run((function* () { window.__r = yield f(); })(), { id: 't' }); return TF.game.focus && TF.game.focus.v; },
    kill() { if (TF.game.focus) { TF.game.focus.kill(); TF.game.focus = null; } if (TF.input.down) { TF.input.down = false; } TF.input.pid = null; TF.input.late = []; TF.input.lag = 0; }
  };
}); return s; };
exports.run = f => f().then(() => { H.done(); process.exit(0); }).catch(e => { console.error(e); process.exit(1); });
fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true }); exports.save = (n, o) => fs.writeFileSync(path.join(__dirname, 'out', n), JSON.stringify(o, null, 1));
