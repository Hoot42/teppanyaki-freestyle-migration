# touch: the controls for a finger

Dec 29 2026. For the lead engineer. `src/` and `orig/` are untouched; nothing is committed or published.

Labels: **MEASURED** = run here in an emulated phone browser. **READ** = read in the code. **SOURCED** = public papers or bug trackers. **INFERRED** = my conclusion about real phones. **No real phone was used.**

Two ways to aim appear all through this report. **A** = the finger goes where the game points. **B** = the finger stays 34 px below that spot, which is what the live page needs. It says so only on the settings page (85_ui.js:394).

## 1. In short

**On the live page, a finger that goes where the game points misses almost every time.** The game's pointer floats 34 px (5.6 mm) above the finger.

1. **Lesson 1 cannot be passed that way.** "Drag a finger to the ring": finger on the ring gives 0 of 3 rings on all four phones, 34 px below it 3 of 3. A tap in the middle of ready food spins the spatula instead of serving.
2. **Even habit B needs more precision than a finger has.** Cuts lie 2.0 to 2.5 mm apart, a drawn line may stray 1 mm, the egg's ring shrinks to 1.7 x 1.2 mm. B gets 38-80 % of the shrimp cuts and 15-53 % of hearts drawn with a 1.5 mm wobble.
3. **A finger that lands early, or a thumb that rests, ruins timed steps.** A thumb cannot hover, so players put it down early: 0 % success. While one thumb rests, the other thumb's taps are ignored.
4. **A phone's delay is as big as the timing windows.** With picture and touch 80 ms late, perfect presses fall from 97 to 33 %, and the lobster hold from 90 to 17 % (delay on real phones: INFERRED 40 to 90 ms).
5. **The push that opens every shift starts 14 px from the left edge upright** (7 px on the small SE), inside the strip where browsers take a swipe for "back" (INFERRED).
6. **Flicks are measured in shares of the stage height**, so upright they must be twice as long and fast as sideways. A double toss with 9 mm flicks works 18 % of the time upright on an iPhone 14 (98 % patched).
7. **Taps on food around the end of a step are thrown away**, a touch that the system takes away counts as "let go too early", and a pinch on the title zooms the page 3.3 x, and during play nothing can zoom it back.

**Ready to take** (section 4)
- `tools/scratch/touch/touch-merged.diff`: on top of the layout study's tree (`tools/scratch/hud/build-merged/src`). Recommended. Page: `tools/scratch/touch/touch-merged.html`.
- `tools/scratch/touch/touch-shipped.diff`: the same on the shipped `src/`. Page: `touch-shipped.html`.
- Apply inside the source folder: `patch -p1 < touch-merged.diff`. `patch.py` holds every change with a comment.

**With the patch (MEASURED)**
- Every step works for A and B, upright and sideways: 95 to 100 %. Drawing gives 90 to 100 %, or 80 to 90 % with a very shaky finger (section 5).
- Whole shifts played by a simulated thumb, on levels I had not used while tuning: 99.5 % of steps done, live 64 % (section 11).
- The 12 short lessons pass on all four phones, 3 tries of 3. Live, A cannot finish four of them on any phone. (Lesson 13 is a 45-second shift; section 11 covers that.)
- Mouse, keyboard and practice partner play exactly as before (section 12).

**For you to decide**
1. The rule "a mouth that was open when you threw stays open" is on for thumbs only (`30_verbs.js`, class Aim, `I.thumb && f.o > .5`). The same trap hits the mouse: throws started 300 to 700 ms after the mouth was half open failed every time, although it still looked open. Take `I.thumb &&` out and the PC is fixed too.
2. Pinch zoom is now off on every screen, menus included. That ends the stuck zoom, but it also takes zoom away from people who need it. The big-text option stays.
3. Rings never get smaller than a fingertip, on any difficulty. The settings still get harder: from Easy to Normal, Hard and Shokunin the mean crowd falls from 64 to 54, 36 and 24, and misses rise from .3 to .5, 1.8 and 2.6 a shift (iPhone 14 upright; the S8 sideways gives 63, 54, 38, 23).
4. Upright, a yolk heart is only 12 x 9 mm, less than a fingertip. It works, but drawing it 1.4 x larger on phones should feel better. That is an idea; I did not build or test it.

**Not proven here:** everything only a real phone can show. A ten-minute check list is in section 13.

## 2. How I tested

- **Real touches.** `Input.dispatchTouchEvent` through the DevTools protocol, on the harness's iphoneP (390x664), iphoneL (750x340), sePortrait (320x568) and smallL (740x360). Game time moves only between touches, so speeds are exact whatever this machine does.
- **Many tries.** For percentages a finger inside the page sends the same pointer events. I checked it against real touches: 152 of 152 real-touch tries on the four phones gave the same result.
- **The finger.** It lands with a scatter of 1.5 mm (standard deviation, each axis). Published values: .71 to 1.75 mm, mean 1.16 mm (SOURCED: arxiv.org/pdf/2101.05244). Timing scatter 35 ms and a 60 ms delay in whole shifts are my assumptions (INFERRED).
- **Limits of this.** The simulated thumb knows the rules and never gets confused. It shows which build is easier, not how well a person will score. I tuned the patch on 7 levels with seeds 1 and 2; the table in section 11 therefore uses 7 other levels, played only after the code was final.
- mm per CSS px (SOURCED in notes/framing.md): iPhone 14 .166, SE .156, Galaxy S8 .179, desktop about .26.

## 3. What is wrong on the live page

| # | problem | evidence (MEASURED unless marked) | where in src/ | in the patch |
|---|---|---|---|---|
| 1 | **Pointer 34 px above the finger; no lesson says so** | A succeeds in 0-18 % of catches, aims, cuts and drawings. Lesson 1: 0 of 3 rings. Food: a finger -20 to +10 px around ready food never serves it | 00_core.js:116 | the finger's own spot counts; the pointer goes to what the finger touches |
| 2 | **Precision finer than a finger** | room either side of a line 1.1 x .8 mm (egg), cuts 1.6 to 3.1 mm apart, egg ring down to 1.7 x 1.2 mm; finger scatter 1.2 to 1.5 mm | 30_verbs.js:24, 54, 85; 60_r_egg.js:127 | floors in px; cuts read by movement |
| 3 | **Early finger = miss; second thumb ignored** | press after an early finger 0 %; drum with a resting thumb 0 %; a thumb on a shout button also blocks the grill | 30_verbs.js:24, 38; 00_core.js:117-118 | landing, lifting or a short tap in the window counts; the newest finger plays; beats take every finger |
| 4 | **Delay against windows of 54 to 116 ms** | table in section 10 | 30_verbs.js:38, 45, 77 | the game learns the lateness from the player's own taps, at most 100 ms |
| 5 | **Opening push starts at the screen edge** | 14 px (iPhone 14 up), 7 px (SE up) | 70_tricks.js:286, 289 | layout tree: 50 and 42 px. On the shipped layout the finger may start 80 px further right (100 %) |
| 6 | **Flick sizes scale with the stage** | table in section 7 | 00_core.js:110, 113; 70_tricks.js:109, 127 | fixed px, all screens alike |
| 7 | **Taps at the end of a step are lost** | tap on ready food up to the moment the step ends: ignored, or one more spin | 40_game.js:122 (`G.freeAt`) | remembered for 1.2 s, served when the hands are free |
| 8 | **The "Ready" card starts a second dish** | tapping the card that says "Ready" or "Late!" starts another plate; tag, food middle and flick on food do nothing useful | 85_ui.js:274; 40_game.js:122 | the card tends the dish that waits |
| 9 | **System takes the touch away = failed hold** | touchcancel during a hold: "early" | 30_verbs.js:45; 00_core.js:120 | the hold starts again from zero, no penalty |
| 10 | **Pinch zoom from title, pause, menus** | zooms 2.7 to 3.3 x; in play nothing can be pinched back. Inside a host page the host zooms too, 2.1 to 3.1 x | style.css; page.html:5 | `touch-action` on every screen |
| 11 | **Mouse words and key caps** | section 9 | 85_ui.js:158 | touch known at boot |
| 12 | **Open mouth shuts during the throw** (zucchini) | a throw 300 to 700 ms after the mouth is half open: 0 %; mouse too | 65_r_quick.js:168; 30_verbs.js:67 | see decision 1 |

Pictures (all looked at): `shots/touch/heart-three-iphoneP.png`, `heart-three-iphoneL.png` (drawing: live, patched on the line, patched beside it), `foodtap-both-iphoneP.png`, `foodtap-both-sePortrait.png` (where a tap on food works: live left, patched right), `lesson1-both-iphoneL.png`, `cards-both-iphoneL.png`, `cards-both-iphoneP.png`.

## 4. The patch

Everything new sits behind `TF.input.thumb` = "the last pointer was a finger and the practice partner is off". Mouse, pen, keys and partner take the old code path.

| file | change | values |
|---|---|---|
| 00_core.js | touch known at boot; tap, flick, hold in px | `(pointer:coarse)`; tap <= 20 px and < .5 s; flick > 20 px, > 50 px/s, < .7 s; hold .32 s within 14 px |
| 00_core.js | the newest finger plays; a hold or stroke in progress keeps its finger; only its own `pointercancel` counts | `land()`, `lost()`, `I.pid` |
| 00_core.js | pointer offset chosen by the running step when the finger lands | `v.grab(x, y)`, else [0, -34] |
| 00_core.js | learned lateness | median of the last 15 timed taps minus 10 ms, 0 to 100 ms |
| 30_verbs.js, 74_train.js | Catch, first lesson: finger or spatula counts, the spatula slips under the finger | ring >= 24 px; `slip` 14/s |
| 30_verbs.js | Press, Catch and tap, onion spin: `tapped()` | a finger that lands early is not a miss; its lift inside the window, or a short tap, counts |
| 30_verbs.js | Draw: pen jumps to the glowing dot or the end of the ink and moves with the finger | within 100 px; line >= 12 px |
| 30_verbs.js | Aim: finger lands on the target; an open mouth stays open for the throw | circle >= 18 px; perfect inside .8 |
| 30_verbs.js | Slice: a swipe along the next cut makes it, wherever it starts | 16 px or 72 % of the cut |
| 30_verbs.js | Push: the finger takes hold of the thing | within 100 px |
| 40_game.js | food, its ring and its tag are one target; the waiting dish's card tends it; early taps remembered | 42 px ready, 26 px cooking; 1.2 s |
| 70_tricks.js | pause between two flicks; two moves as one bent stroke; circles against a fixed size | .4 s (was .28); bend >= 20 px a side; 500 px |
| 74_train.js, 85_ui.js | wording; a card press says that it came from a card (`card: true`) | |
| style.css | no pinch or double-tap zoom, no callout, no selection | `touch-action:pan-x pan-y` |

The heart of it, shortened (the diff has the full text):

```js
// 00_core.js: a finger, in CSS px (about 6 to the mm), not in shares of the stage
const far = Math.hypot(I.fx - I.fdx, I.fy - I.fdy);
if (t < .7 && far > 20 && far > t * 50) I.send('flick', ...);
else if (!I.held && t < .5 && far <= 20 && I.fmoved < 32) I.send('tap', { src });

// where the pointer sits is up to the step that runs
I.off = (w && w.grab && w.grab(I.fx, I.fy)) || [0, -34];

// 30_verbs.js: distance to a ring as seen on the glass; the spot under the finger counts as much as the spatula
const reach = (x, z, q) => { const d = g => Math.hypot(g[0] - x, (g[2] - z) * q.k), a = d(I.g);
  return I.down && I.src === 'ptr' ? Math.min(a, d(I.fg)) : a; };
if (I.thumb) this.r = Math.max(this.r, 24 / this.q.u);          // q.u = px per unit there

// a thumb cannot hover: early and staying down is only "getting there"
const tapped = (v, ty, near, after) => {
  if (ty === 'down') { if (near()) { v.dn = undefined; return true; } if (v.t > after) v.dn = I.now; return false; }
  if (ty !== 'up' || v.dn === undefined) return false;
  const s = I.now - v.dn; v.dn = undefined; return near() || (s < .2 && I.fmoved < 14); };
```
```css
html,body{touch-action:pan-x pan-y;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
input,textarea{-webkit-user-select:text;user-select:text}
#hud button{touch-action:none}
```

## 5. Every step, verb by verb

Success of a finger with 1.5 mm scatter, 40 tries a cell (MEASURED). "Up" = iPhone 14 and SE upright, "side" = iPhone 14 and S8 sideways; a range covers both phones and all variants of the step. Verdict from the worst cell: good >= 95 %, fair >= 80 %. Travel in mm on the layout tree's grill.

| step | code (src/) | finger travel | time or speed | precision asked, live | precision, patched | live: finger on target, up / side | live: 34 px below, up / side | patched, worst case, up / side |
|---|---|---|---|---|---|---|---|---|
| **Catch** | 30_verbs.js:24 `Toss` | 11 mm up, 14 mm side | .6 to 1.2 s, so 11 to 24 mm/s | ring radius (across x deep): egg 3.8 x 2.6 mm, flip 5.0 x 3.5 mm; egg ring shrinks to 1.7 x 1.2 mm | a circle of at least 24 px (4 mm) on the glass, for the finger or the spatula | 0-3 % / 0-3 % | 60-98 % / 80-98 % | 95-100 % **good** / 100 % **good** |
| **Catch and tap** | 30_verbs.js:24 `Toss` with `press` | 11 to 14 mm, or none (one tap on the ring) | 1.1 to 1.45 s | same ring, tap within +-125 to 230 ms; the first touch counts as the tap | same ring floor; landing, lifting or a short tap inside the window counts, an early finger does not | 0-3 % / 0-3 % | 0-88 % / 0-98 % | 95-100 % **good** / 98-100 % **good** |
| **Timed press** | 30_verbs.js:38 `Press`, 61_r_onion.js:52 `Swing` | none, anywhere | - | +-140 to 240 ms; a finger that is already down has lost | same window, minus the learned delay; early finger is fine | 0-100 % / 0-100 % | 0-100 % / 0-100 % | 100 % **good** / 100 % **good** |
| **Hold and let go** | 30_verbs.js:45 `Hold` | none, anywhere | .5 to 1.3 s | +-54 ms (lobster) to +-116 ms (opener) | same band, minus the learned delay | 100 % / 100 % | 100 % / 100 % | 100 % **good** / 100 % **good** |
| **Draw** | 30_verbs.js:54 `Trace` | line of 24 to 68 mm, drawing only 9 to 23 mm wide | 4 to 18 mm/s | +-1.0 mm across, +-.7 mm deep (rice, iPhone up); SE .8 / .5 | +-12 px (1.9 to 2.1 mm) on the glass; pen starts at the dot from up to 100 px away | 0 % / 0 % | 15-65 % / 38-83 % | 93-100 % **fair** / 90-100 % **fair** |
| **Aim** | 30_verbs.js:67 `Aim` | a tap | 2.4 to 6 s | circle of 14 px (2.3 mm) at least, 1.6 x that still hits | 18 px (3 mm) at least; perfect inside .8 of it | 3-15 % / 3-13 % | 90-100 % / 98-100 % | 98-100 % **good** / 100 % **good** |
| **Beats** | 30_verbs.js:77 `Rhythm` | none, anywhere | gaps .17 to .48 s | +-63 to 150 ms; a second finger is ignored | same windows, minus the learned delay; every finger counts | 0-100 % / 0-100 % | 0-100 % / 0-100 % | 100 % **good** / 100 % **good** |
| **Slice** | 30_verbs.js:85 `Slice` | 4 x 9 mm, 8 x 6 mm, 5 x 5 mm | .45 to .9 s a cut | start and end of each cut within 2.9 x 2.0 mm (shrimp, zucchini) or 3.8 x 2.6 mm (onion); cuts lie 2.0 and 2.5 mm apart. SE: 2.3 x 1.6 mm, 1.6 mm apart | any swipe along the next cut, 16 px or 72 % of its length, wherever it starts | 0-10 % / 0-18 % | 10-100 % / 43-100 % | 95-100 % **good** / 100 % **good** |
| **Push** | 30_verbs.js:95 `Push` | 27 mm (egg roll) to 61 mm (opener), 19 to 87 mm (onion train) | at most 30 to 52 mm/s | pointer within .9 units of the thing (10 x 7 mm); 34 px too high already uses up .7 of it upright | finger takes hold from up to 100 px away and keeps its distance | 0 % / 100 % | 100 % / 100 % | 100 % **good** / 100 % **good** |

Every cell, "live A, live B -> **patched A, patched B**":

| step | iPhone 14 up | iPhone 14 side | SE up | S8 side |
|---|---|---|---|---|
| Catch, big ring (.44) | 0, 98 -> **100, 100** | 0, 98 -> **100, 100** | 0, 93 -> **95, 100** | 0, 98 -> **100, 100** |
| Catch, small ring (.33) | 3, 75 -> **100, 100** | 3, 80 -> **100, 100** | 3, 60 -> **100, 98** | 3, 95 -> **100, 100** |
| Catch and tap: one tap on the ring | 3, 85 -> **95, 100** | 3, 90 -> **100, 100** | 0, 65 -> **95, 100** | 3, 98 -> **100, 100** |
| Catch and tap: slide in, lift, tap | 0, 0 -> **100, 100** | 0, 0 -> **100, 100** | 0, 0 -> **100, 100** | 0, 0 -> **100, 100** |
| Catch and tap: slide in at .25 s, lift, tap | 0, 88 -> **95, 98** | 0, 88 -> **98, 98** | 0, 75 -> **95, 95** | 0, 88 -> **100, 100** |
| Timed press: one tap | 100, 100 -> **100, 100** | 100, 100 -> **100, 100** | 100, 100 -> **100, 100** | 100, 100 -> **100, 100** |
| Timed press: finger down early, then tap | 0, 0 -> **100, 100** | 0, 0 -> **100, 100** | 0, 0 -> **100, 100** | 0, 0 -> **100, 100** |
| Hold and let go | 100, 100 -> **100, 100** | 100, 100 -> **100, 100** | 100, 100 -> **100, 100** | 100, 100 -> **100, 100** |
| Aim: mouth (.26) | 5, 100 -> **100, 100** | 5, 100 -> **100, 100** | 5, 100 -> **100, 100** | 3, 100 -> **100, 100** |
| Aim: mouth (.17) | 13, 98 -> **100, 100** | 13, 98 -> **100, 100** | 15, 98 -> **100, 100** | 10, 100 -> **100, 100** |
| Aim: plate (.34) | 5, 98 -> **100, 98** | 8, 98 -> **100, 100** | 3, 90 -> **100, 98** | 10, 100 -> **100, 100** |
| Beats: one finger | 100, 100 -> **100, 100** | 100, 100 -> **100, 100** | 100, 100 -> **100, 100** | 100, 100 -> **100, 100** |
| Beats: two thumbs, overlapping | 100, 100 -> **100, 100** | 100, 100 -> **100, 100** | 100, 100 -> **100, 100** | 100, 100 -> **100, 100** |
| Beats: one thumb rests, the other taps | 0, 0 -> **100, 100** | 0, 0 -> **100, 100** | 0, 0 -> **100, 100** | 0, 0 -> **100, 100** |
| Slice: onion, 4 cuts | 10, 100 -> **100, 100** | 18, 100 -> **100, 100** | 8, 93 -> **100, 100** | 18, 100 -> **100, 100** |
| Slice: onion, page at 30 fps | 3, 95 -> **100, 100** | 5, 98 -> **100, 100** | 3, 90 -> **100, 100** | 8, 100 -> **100, 100** |
| Slice: zucchini, 8 cuts | 0, 88 -> **100, 100** | 0, 93 -> **100, 100** | 0, 63 -> **100, 100** | 0, 98 -> **100, 100** |
| Slice: zucchini, 30 fps | 0, 75 -> **100, 100** | 0, 80 -> **100, 100** | 0, 40 -> **100, 100** | 0, 90 -> **100, 100** |
| Slice: shrimp, 5 cuts | 0, 60 -> **100, 100** | 0, 60 -> **100, 100** | 0, 38 -> **98, 100** | 0, 80 -> **100, 100** |
| Slice: shrimp, 30 fps | 0, 40 -> **100, 100** | 0, 43 -> **100, 100** | 0, 10 -> **100, 95** | 0, 50 -> **100, 100** |
| Draw a heart, finger wobbles 1 mm | 0, 65 -> **100, 100** | 0, 73 -> **100, 100** | 0, 20 -> **100, 100** | 0, 83 -> **100, 100** |
| Draw a heart, wobble 1.5 mm | 0, 28 -> **98, 93** | 0, 38 -> **95, 90** | 0, 15 -> **100, 93** | 0, 53 -> **100, 93** |
| Draw a heart, wobble 2 mm | 0, 0 -> **83, 85** | 0, 3 -> **80, 88** | 0, 0 -> **83, 83** | 0, 8 -> **80, 90** |
| Push (egg roll), brisk | 0, 100 -> **100, 100** | 100, 100 -> **100, 100** | 0, 100 -> **100, 100** | 100, 100 -> **100, 100** |
| Push (egg roll), slow | 0, 100 -> **100, 100** | 100, 100 -> **100, 100** | 0, 100 -> **100, 100** | 100, 100 -> **100, 100** |

- A range from 0 to 100 on the live page means: works if the finger comes down exactly at the beat, fails if it is already there.
- The one weak spot left is drawing with a very unsteady finger (2 mm wobble: 80 to 90 %). The line cannot get much wider before it stops being a line.
- Buttons (Choice): 146-196 x 50-66 px live, 135-183 x 59-80 px new. No problem on either.

## 6. Every trick

The number is how often a natural thumb flick of 9 mm, then of 18 mm, gives the trick that was meant (MEASURED, 40 tries). All tricks can be done with a finger (taps, flicks, one hold, one circle); none needs a key.

| trick | gesture | then | live, up: iPhone, SE | live, side: iPhone, S8 | patched, worst, up / side |
|---|---|---|---|---|---|
| **Spin** | tap on bare steel | nothing more | 100, 100 / 100, 100 | 100, 100 / 100, 100 | 100 % **good** / 100 % **good** |
| **Toss** | flick up | catch and tap, 1 x | 65, 93 / 83, 100 | 100, 100 / 98, 100 | 100 % **good** / 100 % **good** |
| **Double toss** | up, up | catch and tap, 2 x | 18, 55 / 30, 55 | 43, 57 / 38, 57 | 98 % **good** / 98 % **good** |
| **Behind the back** | left, right | timed press | 28, 48 / 35, 50 | 40, 50 / 38, 50 | 95 % **good** / 95 % **good** |
| **Drum** | flick down | 7 to 8 beats, shortest gap .17 s | 63, 98 / 78, 98 | 93, 100 / 90, 100 | 100 % **good** / 100 % **good** |
| **Thunder** | down, down | hold, band +-87 ms | 35, 60 / 48, 60 | 55, 60 / 55, 60 | 98 % **good** / 95 % **good** |
| **Shaker** | right, left | catches, each faster | 28, 57 / 38, 60 | 57, 63 / 53, 63 | 98 % **good** / 98 % **good** |
| **Egg roll** | down, right | push 27 mm | 23, 43 / 43, 45 | 60, 45 / 55, 45 | 90 % **fair** / 90 % **fair** |
| **Hat trick** | down, up | catch, 1.2 s | 30, 53 / 35, 53 | 60, 55 / 57, 55 | 100 % **good** / 100 % **good** |
| **Steam** | hold .32 s | hold, then wipe 14 mm or a flick | 100, 100 / 100, 100 | 100, 100 / 100, 100 | 100 % **good** / 100 % **good** |
| **Fire writing** | up, right or up, circle | draw 17 to 68 mm in 4 s, then press | 18, 43 / 25, 45 | 40, 50 / 33, 50 | 98 % **good** / 98 % **good** |
| **Cyclone** | circle | 3 presses, +-135 to 175 ms | 100, 100 / 100, 100 | 100, 100 / 100, 100 | 100 % **good** / 100 % **good** |

- **How fast must the second flick follow?** Live within .25 s; from .3 s on, two separate tricks start. Patched .35 s.
- **One bent stroke** (down and across, there and back) gives nothing live, 100 % patched.
- **Circles:** live, upright on an iPhone 14, the radius must be 4 mm and the circle done within .8 s (6 mm: 1.2 s); on the other three 2 to 3 mm is enough. Patched: 3 mm, up to 1.8 s, on every phone.

## 7. The old thresholds in px and mm

READ in 00_core.js:110-116 and 70_tricks.js:127, computed.

| screen | stage height | flick longer than = tap may drift | flick faster than | circle: smallest / largest / shortest line | shift |
|---|---|---|---|---|---|
| iPhone 14 up | 664 | 30 px (5.0 mm) | 365 px/s (61 mm/s) | 23 / 498 / 100 px | 34 px (5.6 mm) |
| iPhone 14 side | 340 | 15 px (2.5 mm) | 187 px/s (31 mm/s) | 12 / 255 / 51 px | 34 px, 10 % of the height |
| SE up | 568 | 26 px (4.0 mm) | 312 px/s (49 mm/s) | 20 / 426 / 85 px | 34 px (5.3 mm) |
| S8 side | 360 | 16 px (2.9 mm) | 198 px/s (35 mm/s) | 13 / 270 / 54 px | 34 px (6.1 mm) |
| Pixel 7 up | 839 | 38 px (6.0 mm) | 461 px/s (74 mm/s) | 29 / 629 / 126 px | 34 px (5.4 mm) |
| desktop | 720 | 32 px (8.4 mm) | 396 px/s (103 mm/s) | 25 / 540 / 108 px | none |
| **patched, every phone** | - | **20 px (3.3 mm)** | **50 px/s (8 mm/s)** | **18 / 375 / 75 px** | by step |

A tap longer than .26 s was already a hold; now .32 s. Between a tap and a flick there is a dead zone, too long for a tap and too slow for a flick: live, an upright 5 mm stroke of .08 s or more does nothing. Patched, only strokes of 4 to 6 mm that take .3 s or longer do nothing.

**Food on the grill (`r < .62`, 40_game.js:122):** a circle of .62 units is 37 x 22 px upright on an iPhone 14 (6.1 x 3.6 mm), 39 x 21 px sideways, 31 x 19 px on the SE. The 34 px shift is 1.1 units there, so a finger on the food's middle always falls outside it.

## 8. The 34 px shift, place by place

- **On food, rings, mouths, plates:** wrong. See section 3, row 1.
- **Near the top:** guests' mouths sit at y 274-278 upright and 115-120 sideways, so nothing runs off the top. Aiming fails for the same reason as everywhere.
- **At the lower edge:** sideways the live cards cover 56 % of the spots where B has to put the finger on an iPhone 14, 48 % on the S8. On the layout tree 0 % while a step runs.
- **On buttons:** not used there. HUD buttons take the raw touch.
- **What stays visible:** A fingertip in true size (16 mm wide, an assumed typical value) hides 16 % of a yolk heart when it works 34 px below the line, and 59 % upright or 47 % sideways when it is right on the line. Beside the line (62 px right, 58 px down), which the patch allows, it hides nothing (MEASURED; pictures `shots/touch/heart-three-iphoneP.png` and `heart-three-iphoneL.png`: live, patched on the line, patched beside it). Live and sideways that heart could not be drawn at all: the finger for it lands on the Shrimp card, and the prompt lies over the line. With the finger 34 px below a ring, the upper half of the ring stays visible (computed).
- **Patched rule:** Press, Hold, Beats, onion spin, flicks and cuts: put the finger anywhere. Drawing and pushing: up to 100 px away, the pen keeps its distance, so the thumb can work beside the drawing. Catch, aim and food: on the thing itself or up to 34 px below, both count.

## 9. Fingers, keys, words, page gestures

**Keys and their touch way (READ, all present):** Space = tap; W A S D = flicks; F = second-hand button; Q = shout button; E = the button in the question; 1 to 8 = cards; Esc = pause button. HUD buttons listen to their own `pointerdown` (85_ui.js:272), so they work while the other thumb draws (MEASURED, live and patched). Two exceptions: the lesson panel (74_train.js:336) and the menus (85_ui.js:476) listen to `click`, and a second finger never makes a click. Suggested, not in the patch: `pointerup` with `!e.isPrimary` at 74_train.js:336.

**Interruptions and page gestures (MEASURED unless marked):**

| event | live | patched |
|---|---|---|
| system takes the touch (`pointercancel`) during a hold | fails "early" | hold starts again |
| app goes to the background | game pauses (READ, 99_main.js:18) | same |
| second finger touches during a hold or stroke | ignored | ignored, stroke goes on |
| two-finger zoom on title, pause, menus | 2.7 to 3.3 x | 1 x |
| two-finger zoom or drag on the grill | no zoom | no zoom |
| double tap, long press .9 s, pull down | no zoom, no selection, no menu, no scroll | same |
| game inside a scrolling host page | host never scrolls; pinch from title or pause zooms it 2.1 to 3.1 x | 1 x |
| lists in menus | scroll and click | same |
| back swipe at the left edge | opening push starts at 14 px | 50 px. The strip is about 20 to 30 px (INFERRED) |
| magnifier on iOS 15+ | appears on a long press in spite of `user-select:none` (SOURCED: bugs.webkit.org 231161, 240011) | `touchstart` with `preventDefault` on the grill is the known workaround (SOURCED); effect INFERRED |

**Words on a phone that name a mouse or a key.** Seen on screen on the live page (MEASURED): key caps 1 to 4 and F during shifts and F in every lesson; "Click it" on food in lessons 2 and 3; "No clicking needed. Just glide over the glowing ring." (lesson 1); "Start at the glowing dot. Keep the button down." (the heart). In the code but on fewer screens (READ): 85_ui.js:161, 195, 237, 266, 386, 390, 394; 74_train.js:74, 80, 105, 113, 116, 139; 70_tricks.js:187.
- **Why:** `TF.input.touch` is false until the first touch, so the first screens speak mouse. At boot use `matchMedia('(pointer:coarse)').matches`; a later mouse or finger still switches it.
- **Layout tree plus patch:** a scan of shifts, all lessons, waiting, failing and menus finds none left. On the shipped tree plus patch, "Click it" is gone, but the key caps and the waiting lines of lessons 1 and 8 stay: the layout tree hides the caps and brings touch texts (`nudgeT`).
- "Press" stays in the waiting lines of the lessons (74_train.js:116, 119, 122, 125, 130, 131, 133, 142, 147, 160), in the training tips (:182) and in four trick tips (70_tricks.js:164, 170, 180, 270). It is right for a finger. "Tap" would be plainer, for example "Tap the food to serve it.", "One quick tap.", "Tap as the rings meet." Optional.

**Touch targets** (MEASURED): pause 48x48 px live, 44x44 new (7.3 mm); shout 45x99, new 46-54 x 70-78; cards 70x78 upright and 66x59 sideways, new 95x70 and 104x46. On the SE the live page cuts the first card to 39 px and the second-hand button to 47 px; the layout tree shows both whole.

## 10. A late phone

Picture and finger reach the game late. I delayed both and let the player's timing scatter by 35 ms (MEASURED on iPhone 14 upright; before -> **patched**; the real delay is INFERRED at 40 to 90 ms).

| % of 60 tries, delay | 0 ms | 50 ms | 80 ms | 110 ms |
|---|---|---|---|---|
| Timed press, perfect | 97 -> **95** | 63 -> **90** | 33 -> **97** | 10 -> **97** |
| Drum, perfect | 87 -> **88** | 82 -> **83** | 20 -> **93** | 0 -> **87** |
| Scallop beats hit | 93 -> **93** | 57 -> **93** | 30 -> **94** | 9 -> **90** |
| Rice heartbeat hit | 89 -> **91** | 56 -> **93** | 35 -> **91** | 33 -> **86** |
| Hold, wide band | 100 -> **100** | 97 -> **100** | 90 -> **100** | 75 -> **100** |
| Hold, gyoza | 93 -> **93** | 65 -> **98** | 32 -> **95** | 7 -> **93** |
| Hold, lobster | 90 -> **87** | 42 -> **82** | 17 -> **83** | 2 -> **78** |
| delay the game has learned | 0 ms | 48 ms | 81 ms | 100 ms |

The game needs six timed taps before it corrects anything. The learned value lives in `TF.input.lag` until the page is closed. Keeping it for the next visit would be easy (`TF.save.set('lag', I.lag)` at the end of a shift, `TF.save.get('lag', 0)` at boot); that is an idea, I did not build it.

## 11. Whole shifts and lessons

A simulated thumb plays complete shifts with all tricks. Cell: steps done / mean crowd / misses per shift, 14 shifts.

**Seven levels I never used while tuning** (bamboo2, harbor2, harbor3, skyline2, skyline4, palace2, palace3; two shifts each):

| screen, habit | live | layout tree, no patch | **layout tree + patch** | live + patch |
|---|---|---|---|---|
| iPhone 14 up, A | 58 % / 10 / 12.6 | 58 % / 11 / 12.6 | 100 % / 53 / 0.4 | 99.4 % / 53 / 0.6 |
| iPhone 14 up, B | 88 % / 25 / 5.4 | 89 % / 27 / 4.1 | 99.6 % / 53 / 0.4 | 99.6 % / 52 / 0.5 |
| iPhone 14 side, A | 54 % / 10 / 13.3 | 59 % / 11 / 12.8 | 100 % / 54 / 0.4 | 100 % / 53 / 0.4 |
| iPhone 14 side, B | 51 % / 11 / 11.9 | 91 % / 28 / 4.1 | 99.6 % / 53 / 0.4 | 99.4 % / 52 / 0.5 |
| SE up, A | 53 % / 9 / 11.2 | 57 % / 10 / 13.5 | 99 % / 52 / 0.8 | 98 % / 49 / 0.9 |
| SE up, B | 84 % / 23 / 4.9 | 86 % / 23 / 5.7 | 99 % / 50 / 0.9 | 98 % / 46 / 0.8 |
| S8 side, A | 57 % / 11 / 12.8 | 60 % / 11 / 12.4 | 100 % / 55 / 0.4 | 99.8 % / 54 / 0.5 |
| S8 side, B | 61 % / 14 / 10.6 | 93 % / 29 / 3.6 | 99.6 % / 54 / 0.4 | 99 % / 52 / 0.8 |

On the SE the shipped layout shows only 39 px of the first food card. With the patch alone the thumb finishes 2.1 to 2.3 plates a shift there, on the layout tree 2.5 to 2.8.

Other runs agree. Same levels, seeds 11 and 12, the test I had fixed beforehand: 99.2 % patched, 66 % live. The seven levels I tuned on: 99.2 % and 62 %. In both of these my random numbers were nearly alike from one seed to the next, and my simulated thumb had two faults (in the steam trick it waited twice for the late picture; on a card cut off by the screen edge it aimed at the hidden middle). The table above is the repeat with both corrected, on the final pages.

A thumb with 2.5 mm scatter: patched 96 % (iPhone up, A), 95 % (up, B), 97 % (side, A); live 83 % (up, B; the only live run).

**Food by food**, all runs above, four phones, A and B together. Fewer live steps mean that dishes broke off earlier.

| food | live: steps done of steps tried | patched |
|---|---|---|
| Opening | push 237/336, hold 326/336 | push 336/336, hold 336/336 |
| Egg | draw 14/28, catch and tap 29/133, catch 106/292, press 7/7 | draw 109/109, catch and tap 110/112, catch 194/197, press 23/23 |
| Onion | slice 35/165, push 5/5, spin tap 150/159, hold 24/25, press 25/25 | slice 96/96, spin tap 506/506, hold 94/94, press 94/94 |
| Shrimp | beats 33/36, slice 17/93, catch 11/26, aim 165/176, throw 165/176 | beats 60/60, slice 89/89, catch 70/83, aim 443/444, throw 443/444 |
| Steak | beats 626/696, slice 28/59, hold 92/126, catch and tap 168/504, flick 66/67 | beats 479/479, slice 136/139, hold 354/364, catch and tap 424/424, flick 193/193 |
| Rice | beats 563/651, draw 51/257, press 166/255, aim 6/15 | beats 571/572, draw 153/153, press 153/153, aim 69/69 |
| Noodles | hold 158/222, draw 60/143, catch 51/139, press 50/56 | hold 178/192, draw 112/112, catch 109/111, press 47/47 |
| Gyoza | beats 75/75, hold 90/123, catch and tap 15/22, press 86/93 | beats 52/52, hold 120/124, catch and tap 36/36, press 87/87 |
| Scallop | beats 112/196, hold 402/514 | beats 206/207, hold 439/439 |
| Zucchini | beats 51/92, slice 18/90, aim 2/6 | beats 94/94, slice 45/45, aim 10/10 |
| Lobster | beats 104/107, push 14/54, hold 88/205, press 89/108 | beats 113/113, push 71/71, hold 160/170, press 142/142 |
| Crepe | not reached | beats 87/87, slice 87/87, draw 87/87, catch and tap 159/159 |
| Mochi | beats 4/4, hold 12/19, press 2/4 | beats 38/38, hold 181/181, press 38/38 |
| Flambe | slice 1/1, hold 1/1, aim 4/4 | slice 38/38, hold 74/76, aim 174/174 |

I found no step that fails for another reason than the scatter of finger and timing. In the main run 18 of 3,804 patched steps go wrong. The lobster hold is the hardest (60 of 65): its band is only +-54 ms wide. Two foods look weaker in this table than they are, because one unlucky shift was replayed on all four phones: with independent numbers the noodles holds are 48 of 48, and the shrimp catch is 54 of 55 on an upright iPhone 14 and 52 of 56 on the SE.

**Lessons**, 3 tries each on iPhone up / iPhone side / SE / S8 side (MEASURED):

| build, habit | move | flip | serve | spin | press | egg | crack | heart | hold | flick | second | kiai |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| live, A | 0/0/0/0 | 0/0/0/0 | 3/2/1/2 | 3/3/3/3 | 3/3/3/3 | 0/0/0/0 | 1/1/0/2 | 0/0/0/0 | 3/3/3/3 | 0/0/0/1 | 3/3/3/3 | 0/0/0/0 |
| live, B | 3/3/2/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/2 | 3/2/3/3 | 3/0/3/0 | 3/3/3/3 | 3/3/3/3 |
| patched, A | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 |
| patched, B | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 | 3/3/3/3 |

## 12. Mouse, keyboard and partner are unchanged

The same input on the untouched page and on the patched page gives the same game, event by event (MEASURED):
- Practice partner on a PC page: 20 of 20 levels equal, 8,602 events, on each of the two source trees.
- Practice partner on an iPhone page (layout tree): 20 of 20 levels equal, 8,951 events.
- Six sessions with 220 random clicks, drags and keys each: all equal, 2,754 events, same end state.
- Every step tried 40 times with a mouse: result files identical on both trees.

A tip for your own checks: with Chrome's optimiser on, `TF.sim` can differ between two runs of the *same untouched* page. Start it with `--js-flags=--no-opt --no-maglev --no-sparkplug` and pin `Math.random` (guests' sway uses it); then runs repeat exactly.

## 13. Still open

**Check on real phones (about ten minutes, iPhone and one Android, inside the page where it is published):**
1. Lesson 1 with the finger on the ring: three rings.
2. Hold on the grill for two seconds: no magnifier, no menu, and the hold ends when the finger lifts. This also proves that pointer events still arrive after `touchstart.preventDefault()`; I could check that in Chromium only.
3. Start a shift and push from the far left: the browser must not go back.
4. Pinch on the title and in pause: nothing zooms. Menus still scroll.
5. Pull down the control centre during a hold: the hold starts again.
6. Play a scallop or rice twice and read `TF.input.lag`: 0 to .1, steady.
7. Sound starts on the first tap and comes back after the phone was locked. (READ: 80_audio.js:452 waits for `pointerup` and `touchend`; the patch blocks neither.)

**Not tested:** left-hand mode, tablets, a pen.

**For the layout study:** sideways, the hand icon of the second-hand button reaches 3.8 px into the words below it (iPhone 14 and S8, MEASURED on the 07:35 tree; picture `shots/touch/second-hand-label.png`). `.h-second .i0,.h-second .i1{font-size:1.4rem;top:.2rem}` in the sideways rule should leave about 2 px of air (computed, not built).

## 14. Files

- `tools/scratch/touch/`: `patch.py`, `touch-merged.diff`, `touch-shipped.diff`, `touch-merged.html`, `touch-shipped.html`; test scripts (first line says what each does); raw results in `out/`.
- `final.sh` to `final7.sh` repeat every check in this report (about an hour); results in `out/final*.txt`. The first five ran on the pages as of 06:59 UTC, the last two on the pages as they lie here now (built 07:37). In between only two things changed: `gesturestart` is now blocked for touch only, and the layout study refined the lettering of trick names, speech lines and card labels. The step tests gave the same percentages on both.
- If the layout tree moves on: `python3 tools/scratch/touch/patch.py merged` applies the changes to its newest state, builds the page, and stops if a line to be changed no longer matches.
- Pictures: `shots/touch/`.
