/* Automatic quality that cannot be fooled by a frame-rate cap (Safari holds an embedded page at 30 until the first touch, Low Power Mode, Energy Saver, a 30 Hz screen, a slow processor).
   A long frame only matters if drawing LESS makes it shorter. So before giving anything up, look once at the smallest picture for about half a second: if the pace does not change, something else sets it and the good picture stays.
   Climbs back up too: tries again after 10, 20 and 40 s, then settles. Uses R.auto (level) and R.scale exactly as R.resize does. */
const RUNGS = [[2, 1], [2, .8], [1, 1], [1, .8], [0, 1]], SLOW = 1 / 48, WIN = 40, LOOK = 14, rpx = ([q, s]) => Math.min(Math.min(QS[q].px, Math.max(.5, window.devicePixelRatio || 1) * (q ? 1 : .72)) * s, R.pxCap ? R.pxCap(q) : 99);
/* on a screen with 1 pixel per CSS pixel "high" and "medium" are the same size, so keep only rungs that really are smaller */
const ladder = () => RUNGS.reduce((l, r) => { if (!l.length || rpx(r) < rpx(l[l.length - 1]) - .01) l.push(r); return l; }, []);
let rung = 0, win = [], hold = 0, mode = 'run', base = 0, cap = 0, from = 0, good = 0, wait = 15, touched = window.top === window; R.dts = [];
const wake = () => { if (!touched) { touched = true; hold = 20; } }; addEventListener('pointerdown', wake, { capture: true, passive: true }); addEventListener('keydown', wake, { capture: true, passive: true });
const rungTo = k => { const l = ladder(); rung = Math.max(0, Math.min(l.length - 1, k)); R.auto = l[rung][0]; R.scale = l[rung][1]; R.resize(R.w, R.h); hold = 6; win.length = 0; };
/* R.resize calls this when the player picks Auto again: start from the best picture */
const autoTop = () => { rung = 0; mode = 'run'; cap = good = 0; wait = 15; win.length = 0; hold = 6; R.auto = 2; R.scale = 1; };
R.govern = dt => { if (dt < .25) { R.dts.push(dt); if (R.dts.length > 240) R.dts.shift(); }
  if (TF.opt.quality !== 'auto' || R.noGovern) return; if (dt >= .25) { win.length = 0; return; }        // a tab switch or a loading hitch says nothing about drawing speed
  if (!touched) return; if (hold > 0) { hold--; return; } win.push(dt); if (win.length < (mode === 'probe' ? LOOK : WIN)) return;
  const m = win.slice().sort((a, b) => a - b)[win.length >> 1], last = ladder().length - 1; win.length = 0;
  if (mode === 'probe') { if (m > base * .85) { cap = m; mode = 'run'; good = 0; rungTo(from); } else { mode = 'down'; rungTo(from + 1); } return; }
  if (cap && m < cap * .75) cap = 0;                                                                     // the cap is gone, so the next slow spell gets a fresh look
  if (m > SLOW && !(cap && m < cap * 1.2)) { good = 0; if (mode === 'up') { wait *= 2; mode = 'run'; rungTo(rung + 1); return; } if (rung >= last) return; if (mode === 'down') { rungTo(rung + 1); return; } base = m; from = rung; mode = 'probe'; rungTo(last); return; }
  if (mode !== 'run') mode = 'run'; if (rung > 0 && wait < 100 && ++good >= wait) { good = 0; mode = 'up'; rungTo(rung - 1); } };
