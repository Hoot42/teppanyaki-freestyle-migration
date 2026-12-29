/* AUTO QUALITY for phones and computers. Pure logic: no DOM and no GL in here, so it can be tested on frame-time traces (simq.js) and dropped into 20_gl.js as it is.

   const Q = AutoQuality({ cost: [1, .86, .74, .67, .57, .54], set: (rung, steady30, why) => {...} });
   cost[i]        price of rung i against rung 0 (0 = best picture, last = the sharp floor)
   Q.tick(dt, on) once per requestAnimationFrame. dt = ms since the last callback (rAF timestamps). Returns true when this callback should draw. on = false in menus and while paused
   Q.done(ms)     after a drawn frame: main-thread time of the frame
   Q.gpu(ms)      optional: from "all commands sent" to "GPU finished" (fenceSync), a few times a second. Without it everything still works, it only has to try things out
   Q.check()      "nobody is looking": boot, new venue, first tap, tab came back. Listens to the browser's own rhythm for 5 callbacks without drawing */
const AutoQuality = o => {
  const BL = 40e3, GOAL = 1000 / 60, WIN = 1500, cost = o.cost, last = cost.length - 1, set = o.set || (() => { });
  let r = o.start || 0, pace = 1, cad = 0, free = !!o.free;       // rung; 1 = full rate, 2 = steady 30; the browser's own rhythm in ms; free = may draw faster than 60 on fast screens
  let T = 0, hold = 1500, since = 0, a = [], raw = [], span = 0, bad = 0, good = 0, cs = 0, cn = 0, gs = [];
  let gaps = 0, blank = 0, heard = [], sure = -1e9, up = null, watch = false, back60 = 0, wait60 = 60e3, r30 = -1, other = false, peak = 0, asked = 0;      // peak = the heaviest load of the last minute or so, in ms at rung 0
  const tryAt = cost.map(() => 0), wait = cost.map(() => 30e3); let nextL = 0, gapL = 3e3;                  // when a "faster than we thought" may make us listen again: at once, then after 9 s, 27 s, 81 s, then every 4 minutes
  const mid = l => { const s = l.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  const div = () => !cad || free ? 1 : Math.max(1, Math.floor(GOAL / cad + .1));                        // 120 Hz -> every 2nd callback, 144 -> 2nd, 240 -> 4th; 60, 75, 90 -> all
  const want = () => pace === 2 ? Math.max(2 * GOAL, cad) : Math.max(GOAL, (cad || GOAL) * div());      // the frame time we ask for
  const fresh = ms => { a = []; raw = []; span = 0; cs = cn = 0; hold = Math.max(hold, ms); };
  const to = (rung, p, why) => { const n = r !== rung || pace !== p; r = rung; pace = p; gs = []; bad = good = 0; fresh(700); Q.why = why; if (n) set(r, pace === 2, why); };
  const fits = (i, ms) => peak * cost[i] <= ms, best = ms => { let i = 0; while (i < last && !fits(i, ms)) i++; return i; };
  const steady = (gpu, why) => { const i = !gpu ? r : r30 >= 0 ? r30 : best(1.8 * GOAL); other = !gpu; back60 = T + wait60; wait60 = Math.min(wait60 * 4, 1800e3); for (let k = 0; k < i; k++) tryAt[k] = Math.max(tryAt[k], T + 10e3); watch = false; to(i, 2, why); };      // r30: the rung that was good at 30 before

  const down = (mean, late, lim, g, c) => {
    if (g && (g < .35 * mean || g + c < lim)) { const cpu = c > .6 * mean ? 'main thread' : 'something else'; if (pace === 1 && cad < 25 && (mean > 1.3 * lim || late > .3)) return steady(false, cpu + ' is the brake: steady 30, picture stays'); Q.why = cpu + ' is the brake: picture stays'; return; }
    if (g && pace === 1 && cad < 25 && !fits(last, 1.05 * GOAL)) return steady(true, 'even the floor cannot hold 60: steady 30');
    if (r < last) { const most = r + (g || mean > 2 * lim ? 3 : 2); let i = r + 1; while (i < last && i < most && !fits(i, .9 * lim)) i++; for (let k = r; k < i; k++) tryAt[k] = Math.max(tryAt[k], T + 10e3); watch = true; return to(i, pace, 'GPU too slow: down'); }
    if (pace === 1 && cad < 25) return steady(true, 'floor reached: steady 30, picture back up');
    Q.why = 'floor at 30: accept';
  };

  const judge = () => {
    const s = a.slice().sort((x, y) => x - y), n = s.length, lim = Math.max(GOAL, want()), k = Math.ceil(n * .92); let mean = 0; for (let i = 0; i < k; i++) mean += s[i] / k;      // the worst 8 % are hitches, not load
    const late = a.filter(x => x > 1.5 * lim).length / n, q = raw.slice(1).map((x, i) => (x + raw[i]) / 2).sort((x, y) => x - y)[raw.length * .2 | 0], c = cn ? cs / cn : 0, g = gs.length > 2 ? mid(gs) : 0, w = span;
    if ((!cad || q < .8 * cad) && T >= nextL) { gapL = Math.min(gapL * 3, 240e3); nextL = T + gapL; fresh(0); blank = 5; heard = []; return; }                              // callbacks come faster than we thought: a cap was lifted, listen again
    if (free && a.filter(x => x > 1.5 * cad).length > .1 * n) free = false;                             // cannot hold 120/144: take an even half of it
    fresh(0); const near = watch || (g && g + .5 * c > .8 * lim), slow = near ? mean > 1.06 * lim || late > .07 : mean > 1.15 * lim || late > .15;    // stricter when the GPU clock says it is at its limit, and after a step down
    const now = (g ? Math.min(g + .5 * c, mean) : slow ? mean : 0) / cost[r]; peak = now + Math.max(0, peak - now) * Math.exp(-w / (g ? 45e3 : 90e3));      // submit-to-finish and frame time are both upper bounds of the GPU's work
    if (o.trace) o.trace({ t: T, rung: r, ms: mean, goal: lim, late, gpu: g, cpu: c, peak, slow, good });
    if (up && T - up.t < 9000 && (mean > Math.max(1.06 * lim, 1.05 * up.mean) || late > up.late + .05)) { tryAt[up.to] = T + wait[up.to] * (g ? 1 : 4); wait[up.to] = Math.min(wait[up.to] * 4, 480e3); const f = up; up = null; return to(f.from, pace, 'climb was too much: back'); }
    const idle = g && g + .5 * c < .6 * lim;                                                            // the GPU has plenty of room: late frames are not the picture's fault
    if (slow && !(idle && r > 0)) { good = 0; bad++;
      if (bad < 2 && mean < 2 * lim) return;                                                            // one bad window (1.5 s) proves nothing
      if (T - sure > (Math.abs(mean - asked) < .15 * asked ? 480e3 : 45e3)) { asked = mean; blank = 5; heard = []; return; }      // the browser's rhythm or our load? stop drawing for 5 callbacks and listen; the same trouble again: not before 8 minutes
      return down(mean, late, lim, g, c); }
    bad = 0; watch = false; if (up && T - up.t > 9000) up = null;
    if (late < .08 || idle) good += w; else good = Math.max(0, good - w);
    if (pace === 2 && cad < 25 && good > 12e3 && (T > back60 || (g && !other)) && (!g || (fits(last, .75 * GOAL) && c < .6 * GOAL) || (T > back60 && good > BL && c < .6 * GOAL))) { watch = true; sure = T; r30 = r; return to(g ? best(.85 * GOAL) : last, 1, 'try 60 again'); }
    if (r > 0 && good > (g ? 5e3 : 10e3)) { let i = r - 1; const blind = good > BL; if (T < tryAt[i] || (!blind && !fits(i, .88 * lim))) return; while (g && !blind && i > 0 && T > tryAt[i - 1] && fits(i - 1, .85 * lim)) i--; up = { from: r, to: i, t: T, late, mean }; to(i, pace, 'room to spare: up'); }
  };

  const Q = {
    why: '', get rung() { return r; }, get steady30() { return pace === 2; }, get rhythm() { return cad; }, get goal() { return Math.max(GOAL, want()); },
    tick(dt, on = true) {
      T += dt; gaps = dt > 250 ? gaps + 1 : 0; if (gaps && gaps < 4) { fresh(1500); since = 0; blank = 0; bad = 0; return true; }      // tab was away, dialog, breakpoint; four in a row are no accident but a very slow machine
      if (blank) { heard.push(dt); if (--blank) return false; const was = cad; cad = mid(heard.slice(-3)); if (was && cad < .8 * was) { gapL = 3e3; nextL = 0; } sure = T; if (cad > 25 && pace === 2) pace = 1; since = 0; fresh(200); return true; }
      raw.push(dt); since += dt; const gap = pace === 2 ? 2 * GOAL : cad * div(); if (cad && since < gap - .4 * cad) return false;                              // even pacing
      const f = since; since = 0; if (hold > 0) { hold -= f; raw = []; return true; } if (!on) { fresh(0); return true; }
      a.push(f); span += f; if (span > WIN && (a.length > 20 || span > 2 * WIN)) judge(); return true; },
    done(ms) { cs += ms; cn++; }, gpu(ms) { if (hold > 0) return; gs.push(ms); if (gs.length > 9) gs.shift(); },
    check() { if (!blank) { blank = 5; heard = []; } }
  };
  return Q;
};
if (typeof module !== 'undefined') module.exports = AutoQuality;
