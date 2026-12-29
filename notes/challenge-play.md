# challenge-play: do the new camera, HUD and touch fit together?

For the lead engineer. Dec 29 2026. `src/` and `orig/` are untouched (a rebuild of `src/` is still byte-identical to `orig/index.html`). Nothing committed or published.

Labels: **MEASURED** = run here in an emulated browser on a software GPU. **READ** = read in the code. **INFERRED** = my conclusion about real phones; none was used.

Paths: scripts in `tools/study/challenge-play/`, pictures in `shots/challenge-play/`.

## 1. In short

1. **The three proposals fit together, and they need each other.** Ship camera, HUD and touch as one change. On all 8 phone screens the whole grill is visible, nothing covers it while a step runs (SE sideways 2 %), and a simulated thumb finishes 98 to 100 % of the steps. The live page gives 40 to 44 % on the iPhone.
2. **The merged base has one release blocker that nobody saw.** After loading, the title picture is white (computer) or black and white (phone) for several seconds. It comes from the speed patch, so every merged page has it, also `gfx-look/framed/` and `challenge-gfx/parts/framed-fix4.html`. One line fixes it (correction G).
3. **The merge brought one real regression:** a tap or click on a locked food card now reaches the grill and spoils the running step, on phones and on computers. Fixed (correction A).
4. **Eight small corrections, A to H, are ready:** `tools/scratch/challenge-play/fix.diff` against `tools/scratch/hud/with-touch/src`.
5. **A tree with everything agreed so far:** `tools/scratch/challenge-play/total/srcq/` (page `total/total-q.html`) = speed + precision + camera + HUD + touch + my corrections + look patch + challenge-gfx's controller repair.
6. **These three proposals do not cure the rough picture on the phone or the PC.** That is the quality rule (`perf.md`, `challenge-gfx.md`). Ship them with that fix, not instead of it.

## 2. Corrections, exact

Line numbers are those of `tools/scratch/hud/with-touch/src`. `fix/apply.py` makes the same replacements and stops if one does not match exactly.

| | Weight | File:line | What was wrong |
|---|---|---|---|
| **G** | **blocker** | 99_main.js:15 | negative first time step, white title |
| **A** | **blocker** | style.css:259, 283, 320; 85_ui.js:206, 241 | tap on a locked card spoils the step |
| B | must | style.css:330 | trick names on the crib sheet still missing sideways |
| C | must, with the pinch block | style.css:455 | 13 px text fields make Safari zoom in; pinching back is now blocked |
| H | should | 30_verbs.js:92 | mouth shuts while the zucchini chip flies: fixed for thumbs only |
| E | should | 85_ui.js:206, 211, 212, 214 | pop-up words hardly readable, fixed for phones only |
| F | should | 85_ui.js:285 | "Show time" banner explains the shift in 1.8 s |
| D | nice | 40_game.js:130 | tap on a waiting dish's card during a step was lost |

**G. White title.** `last` is set after the start-up benchmark, but the first frame carries a time stamp from before it. The first step is then minus 4.2 to 5.7 s here (live: -3 to +7 ms). `TF.damp` = exp(-k dt) explodes for dt < 0: `swell` (50_set.js:471) drives glow and exposure to -7e39. Before and after: `sheet-loop.png`.
```js
// 99_main.js:15
raw = Math.max(0, now - last), real = Math.min(.25, raw / 1000 || 0); last = Math.max(last, now);
```
How bad it is on a real device depends on how long the benchmark takes there. The error grows by e^(5 to 16 per second), so 1 s already means a blown picture and .3 s a visible flash (INFERRED).

**A. Locked cards.** The HUD set `.h-bot.busy .card{pointer-events:none}`. MEASURED per step type (`cardclick.js`): Press ends "early", Aim ends "wide" (food lost), Toss with a press ends early, Rhythm counts a wrong beat. Hold, Slice, Push and Trace do not care. On the live page such a tap is a harmless "no".

My first repair (cards always catch) was wrong too: on the SE sideways 9 cuts and drawings in 3 shifts began on a card and were lost, and 2 steps failed. The rule that serves both: **cards catch taps, except on a touch screen during a step where the finger stays down** (Hold, Slice, Push, Trace = every step with `grip()`).
```css
/* style.css:259 */ .h-bot.away button,.h-bot.drag .card{pointer-events:none!important}      /* was .h-bot.busy .card,.h-bot.away button */
/* style.css:283 */ .h-bot.many.busy .card:not(.r2){opacity:0;pointer-events:none!important}
/* style.css:320, after .k-training .h-bot.busy .h-cards{opacity:0} */ .k-training .h-bot.busy .card{pointer-events:none!important}
```
```js
// 85_ui.js, after LIN
const drags = v => !!v && (Array.isArray(v.l) ? v.l.some(q => !q.done && drags(q)) : !!v.grip);
// 85_ui.js:241, after cl(H.bot, 'busy', !!G.focus);
cl(H.bot, 'drag', !!TF.input.thumb && drags(G.focus && G.focus.v));
```
After it: 0 of 8 step types disturbed on computer, iPhone upright and sideways; 48 whole shifts on 8 screens with no stroke lost on a card; computer play with 51 stray clicks on cards equals the live page, 258 of 258 events.

**B. Crib sheet sideways.** hud.md says fixed; it is not. The shipped rule style.css:231 `.tkey .nm{display:none}` still wins: 0 of 8 names visible sideways, 8 of 8 upright (`crib.js`). After: 8 of 8 on four sideways screens, also with big text (`crib-close.png`).
```css
.tkey.s>.ic{display:none}#ui .tkey:not(.s)>.ic{grid-row:1;grid-column:1/3;justify-self:center}.tkey.s .seq{grid-column:1/3;justify-self:center}
.tkey .nm{display:block;grid-row:2;grid-column:1/3;...}   .tkey{padding:.1rem .1rem .3rem}   .tkey .seq i{width:1.1rem;height:1.1rem;font-size:.8rem}
```
**C.** `@media (pointer:coarse){#ui input,#ui textarea{font-size:16px!important}}` after `#hud button{touch-action:none}`. Fields are 16 px (names) and 13 px (save code) today. The Safari zoom itself is INFERRED.

**D.** `if (q) { if (G.focus) G.next = [q, 'flip', I.now]; else G.tend(q); } else if (id) G.startDish(id); return; }`

**E.** `const LIN = () => ({ easing: 'linear' });` and three times `easing: 'cubic-bezier(.2,.9,.3,1)'` instead of `small() ? ... : 'linear'`.

**F.** last number of the "Show time" banner 1.8 -> 2.6.

**H.** `op = f.o > .5 ? Math.max(o1, .6) : o1` (drop `I.thumb &&`). It changes results on levels with zucchini, for players and for the practice partner.

## 3. Conflicts and decisions

| Conflict | Decision |
|---|---|
| Which base | Speed + precision base with G. Then camera + HUD + touch in one step |
| Grill 20 % narrower upright, or full width | **Keep .8.** Catch ring .8 against 1.0: iPhone 65x46 / 52x37 px, SE 53x38 / 42x30, Pixel 68x49 / 54x39, S8 60x43 / 47x34. The dishes stay 63 to 81 px apart either way (`sheet-field.png`) |
| Locked cards: let taps through or catch them | A |
| Block pinch zoom | **Yes, but only together with C** |
| Pop-up words on the computer | **Fix there too** (E). Fully readable, live -> fixed: small trick 270 -> 750 ms, big trick 440 -> 1280, banner 580 -> 1550, shout 230 -> 750 |
| "Show time" 1.8 or 2.6 s | **2.6 s** |
| Shut mouth: thumbs only or mouse too | **Both.** Throw 300 to 700 ms after the mouth is half open: 0 % live with thumb and mouse, 100 % with H |
| Banners cross faces sideways | **Leave.** Nobody is fed while they show |
| Food cards lie on the front strip sideways with free hands | **Accept.** 17 to 24 % of the steel, but no tap zone of any dish, and they sink as soon as a step runs |
| Lesson buttons for a second finger | Later |

## 4. Does the camera put the grill where the HUD leaves room? (MEASURED, palace4, 7 guests, 6 foods)

| Screen | Grill covered, free hands: live -> new | During a step: live -> new | Grill cut off by the screen: live -> new | Ring width, px |
|---|---|---|---|---|
| iPhone 14 up | 0 -> 7 % | 0 -> 0 % | 13 -> 0 % | 63 -> 65 |
| iPhone 14 side | 29 -> 18.5 | 28 -> 0 | - | 67 -> 77 |
| SE up | 29 -> 20 | 27 -> 0 | 16 -> 0 | 53 -> 53 |
| SE side | 34 -> 24 | 32 -> 2 | - | 63 -> 65 |
| Pixel 7 up | 0 -> 8.5 | 0 -> 0 | 24 -> 0 | 77 -> 68 |
| Pixel 7 side | 22 -> 17 | 22 -> 0 | - | 71 -> 82 |
| S8 up | 0 -> 7.5 | 0 -> 0 | 24.5 -> 0 | 67 -> 60 |
| S8 side | 22 -> 17 | 22 -> 1 | - | 71 -> 82 |

- hud.md's "1/4/1 %" is true **only while a step runs**. With free hands the cards cover the front strip.
- While a question is open, the answer buttons cover 7 to 19 % sideways (live 39 to 45 %) and 0 % upright.
- Tap zones of the four dishes lost to buttons: 0 % everywhere (live SE up 7 to 35 %). No mouth under the HUD (live 5 to 6 of 7 under the request slip).
- 3,668 step positions upright and 3,727 sideways per screen: 0 targets hidden, 0 fingers on a button, 0 strokes near the edge on 7 of 8 screens. SE sideways 11 (final choice of one trick under the second hand; it is answered anywhere, so harmless).
- Also clean: iPhone with a notch, S8 with browser bars, iPhone and SE 50 px shorter, turning the phone in mid-shift.
- Pictures: `sheet-play-up.png`, `sheet-play-side.png`, `sheet-room-up.png`, `sheet-room-side.png`.

## 5. Touch on the combined page (MEASURED, simulated thumb: 1.5 mm scatter, 60 ms late)

- Whole shifts, corrected page, 6 per screen: iPhone 99 / 99 %, SE 99 / 98, Pixel 99 / 99, S8 100 / 99 (up / side). Live iPhone 40 / 44 %.
- All 12 lessons done on 8 screens (combined page), again on four with the corrected page. Live iPhone: 6 of 12 not done in 40 s (move, flip, egg, heart, flick, kiai).
- 12 tricks 90 to 100 % on SE side, Pixel up and side, S8 up. Heart 80 to 93 % at 1.5 mm, 73 to 83 % at 2 mm.
- Late phone, S8 up, 80 ms: perfect presses 33 -> 97 %, lobster hold 17 -> 83 %.
- The game inside another page's frame: a finger never scrolls or zooms the page around it.
- Stars stay at 0 to 1 because the simulated player is slow. This says nothing about balance.

## 6. Computer, tutorial, partner, pass and play (MEASURED, corrected page against live)

- **Mouse and keys:** alley3, harbor1 and harbor4, 154 to 258 events each, all equal, HUD included. Earlier on the combined page also 1920x1080, 1366x600, 1200x560 and 1024x640.
- **Small windows** (under 540 px high or narrower than 1.55:1) get the phone framing. 960x950 and 600x800 look better than live (`sheet-halfwindow.png`).
- **Lessons:** 12 of 12 with mouse and keys, events and words equal.
- **Practice partner:** 20 levels end with the same results as live before H. The published page itself gives two or three different outcomes from run to run, and the new ones are among them. With H, levels with zucchini differ (missed food per shift .10 -> .00 in one run of 20 levels).
- **Pass and play:** four turns, player change, table, winner on 6 phone screens and the computer (combined page), again on the iPhone with the corrected page.
- **The running game** (not the stopped test clock): loading, shift, pause, end, results on SE up, iPhone side and computer. No errors, no wild values.

## 7. Verdict on their claims

**touch.md.** Hold: pointer 34 px off, precision, early finger, delay, edge pushes, fixed flick sizes, lost taps, "Ready" card, touch cancel, shut mouth, label overlap. Pinch block: holds with C. "Mouse play identical": true for touch alone, not for the merge until A. Second finger on lesson buttons: true (Skip and Watch do not react while another finger rests on the grill, `second13.js`), minor. "The simulation is steady once the optimiser is off": not quite, the published page still gave 3 different outcomes in 4 runs. Safari magnifier: cannot be tested here.

**framing.md.** Hold: buttons take the touch sideways, trainer panel, cut grill, faces and hint. Not rerun: the arm hiding the ring (its percentages). "Computer unchanged": true for the picture; the locked-card click it mentions in passing is a real fault, not a detail.

**hud.md.** Hold: panel, results and title in reach, push-or-bail, faces free, key caps (live: 6 caps back in the second shift, now none), pop-up times. Partly: 1/4/1 %. Not rerun one by one: the smaller faults (floating texts, cut names, small text, map scroll, mouse in menus); I saw none of them in the pictures. **Refuted: crib names sideways.**

## 8. First release or later

**First release, in this order:** G; the quality rule with challenge-gfx's repair; camera + HUD + touch together; A; B; C; then H, E, F, D.

**Can wait:**
- "Put it back" shows the same tap picture as the main answer (85_ui.js:159; live too).
- "Tap it" tag covers part of the pop-up words sideways.
- Big text on the SE sideways: 8 push starts and 26 choices under the second-hand button.
- Empty dark band under the top bar on tall phones.
- Lesson buttons for a second finger. Banners over faces sideways.
- A trick swipe that starts on a food card with free hands starts that food (live too).

## 9. What only a real phone can show

Notch and home bar in an embedded page; browser bars that slide; back swipe from the edge; Safari's zoom into fields and its magnifier; the true delay; whether thumbs reach the corners; reading time of the pop-ups; how long the start-up benchmark takes.

## 10. How to apply

```
cp -r tools/scratch/hud/with-touch/src new && cd new && patch -p2 < ../tools/scratch/challenge-play/fix.diff     # camera + HUD + touch + A to H
patch -p1 < ../tools/scratch/gfx-look/look-on-framed.diff                                                       # look; applies cleanly
python3 ../tools/scratch/challenge-gfx/fixpage.py 20_gl.js 20_gl.js                                              # controller repair
```
Result = `tools/scratch/challenge-play/total/srcq/`.

Scripts: `cardclick.js` locked cards, `negdt.js` first time steps, `titleloop.js` title pictures, `soak.js` the running game, `pc.js` mouse and keys against live, `lessonpc.js`, `fit.js`, `steps.js`, `room.js`, `pass.js`, `crib.js`, `popt.js`, `keycaps.js`, `simvar.js`, `thumb/shift.js`, `thumb/lessons.js`, `thumb/mouth.js`, `thumb/timing.js`.
