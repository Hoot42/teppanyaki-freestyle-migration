# framing: what the 3D camera shows on phones, and a camera that fits

Dec 29 2026. For the lead engineer. `src/` and `orig/` are untouched (`tools/build.py` on `src/` still gives a file identical to `orig/index.html`). Nothing committed or published.

Labels: **MEASURED** = run here, in an emulated browser. **READ** = read in the code. **INFERRED** = my conclusion about real phones; no real phone was used. **SOURCED** = from public device data.

## 1. In short

1. **Sideways, the page's own buttons lie on the grill.** At the size an iPhone 14 should give the page sideways (844x340, INFERRED, see 2.1) 861 of 10 846 logged steps want the finger where a food card or the second-hand button is, and 623 have their target hidden under the HUD. At the harness's own 750x340 it is 711 and 172. A true touch, placed so that the game's pointer meets the start dot of the egg's heart, is taken by a card and nothing happens (details in 2.4). The hint box and the cards hide the whole heart. Picture: `shots/framing/sheet-G-cover.png` (left = today).
2. **Sideways, the training covers the grill.** On an iPhone 14 (cover) and a Pixel 7 the trainer's panel hides 17-22 % of the grill and 29 % of the first lesson's ring. In the training room **"Change drill", "Watch it done" and "Leave" cannot be reached at all**: they sit at y 343-417 on a stage 340 or 360 px high, and the page does not scroll (the pause button still works). On the smallest SE (568x320) the panel hides 71-86 % of the grill. Picture: `sheet-tr.png`, tools `trainbox.js`, `trainbtn.js`.
3. **Upright, both sides of the grill are cut off**, by 13-33 % of its half width at the front edge. Two thirds of the height are ceiling and counter; the grill gets 19-21 %. Some targets are off screen: 40 % of the onion train's pushes on an iPhone 14, 40 % of the flame writing on a Pixel 7.
4. **A new camera, together with a few moves in the HUD (section 4), fixes this on every phone and tablet size I tried** (21 screens). After the patch 0 steps are off screen, cut, under a button or in the edge strips; 7 of 10 846 steps stay under the second-hand button, on the two SE sizes sideways only.
5. **The computer view is unchanged**: 1 068 fingerprints of the whole 3D scene (28 runs: all foods, all tricks, opener, big text, left hand, lesson 1) are equal, at 1280x720 and 1024x640.

**Ready to take**
- `tools/scratch/framing/framing.diff` (against `src/`, 36 hunks, applies cleanly). `patch.py` holds the same changes with a comment on each. Page: `tools/scratch/framing/patched.html`.
- `tools/scratch/framing/merged/` = the same **on top of** `tools/scratch/perf/merged/`. 34 hunks apply by themselves, 3 lines are set by `mkmerged.sh`. Starts and plays without errors; its computer picture equals `perf/merged.html`.

**One decision for you:** upright, my version plays on a grill that is 20 % narrower (5.28 instead of 6.6 units). Food gets about a quarter larger on screen than with the full width. If you want the full-width grill, set `TF.fieldMin = 1`; everything still fits, but the rings shrink to about 47-54 x 35-40 px (`sheet-AB-slots.png`: A = full width, B = recommended).

## 2. What the shipped camera shows (MEASURED)

`cam` is at `src/20_gl.js:113-132`: eye [0,3.55,4.75], at [0,.42,-1], fov 45. Below aspect 1.55 it widens the lens (x1.75 at most), below .95 it also steps back. Upright that gives fov 71.9. A wide lens close by makes the front edge huge and everything behind it small. That is why the grill's front overflows while food and guests shrink.

### 2.1 Screens

Stage sizes come from the harness's device profiles, some with browser bars, and "-50" = 50 px shorter for a host page's header. One size is mine: **"cover" = 844x340 with 47 px cut-outs left and right and 21 px at the bottom.** `src/page.html:5` asks for `viewport-fit=cover`, so a real iPhone 14 gives the page its full width. That is INFERRED from how iOS works; I emulated the cut-outs with the browser's safe-area override. The harness's own 750x340 is too narrow for a real one.

mm per CSS px (SOURCED): iPhone 14 .166, SE .156, Pixel 7 .160, Galaxy S8 .179, iPad .156, desktop about .26.

### 2.2 Shipped against new

"Cut" = how much of the front edge is missing on each side, in px and % of half the grill. "Ring" = the ring around a dish in a back slot, about the size of the food. Bands = share of the height above the heads / guests / grill / below the grill.

| screen | cut, shipped | ring px (mm), shipped | bands, shipped | cut, new | ring px (mm), new | bands, new |
|---|---|---|---|---|---|---|
| iPhone 14 up 390x664 | 63 px, 24 % | 61x37 (10.2x6.1) | 34/14/20/30 | 0 | 65x46 (10.9x7.7) | 37/16/22/22 |
| iPhone 14 up -50 | 51, 21 % | 58x34 (9.6x5.7) | 34/14/20/29 | 0 | 66x47 (10.9x7.7) | 33/17/24/22 |
| SE1 up 320x568 | 57, 26 % | 52x31 (8.1x4.9) | 34/14/19/30 | 0 | 53x38 (8.3x5.9) | 39/15/21/22 |
| SE3 up, bars 375x553 | 40, 18 % | 53x31 (8.3x4.8) | 34/15/20/29 | 0 | 63x45 (9.8x7.0) | 30/18/26/22 |
| Pixel 7 up 412x839 | 101, 33 % | 75x45 (11.9x7.2) | 35/14/19/31 | 0 | 68x49 (10.9x7.8) | 49/13/19/17 |
| S8 up 360x740 | 90, 33 % | 66x40 (11.7x7.1) | 35/14/19/31 | 0 | 60x43 (10.7x7.6) | 47/13/19/19 |
| S8 up, bars 360x612 | 58, 24 % | 57x34 (10.1x6.0) | 34/14/20/30 | 0 | 60x43 (10.8x7.7) | 37/16/22/22 |
| iPad up 768x1024 | 58, 13 % | 102x59 (15.9x9.1) | 34/15/21/28 | 0 | 130x92 (20.2x14.4) | 32/20/29/15 |
| iPhone 14 side 750x340 | 0 | 65x35 (10.8x5.8) | 20/28/39/9 | 0 | 75x40 (12.4x6.6) | 12/32/44/8 |
| iPhone 14 side, cover 844x340 | 0 | 65x35 (10.8x5.8) | 20/28/39/9 | 0 | 69x37 (11.5x6.1) | 12/30/41/13 |
| SE1 side 568x320 | 0 | 61x33 (9.6x5.2) | 20/28/39/9 | 0 | 64x39 (9.9x6.0) | 13/30/44/8 |
| Pixel 7 side 863x360 | 0 | 69x37 (11.1x6.0) | 20/28/39/9 | 0 | 80x43 (12.8x6.8) | 11/33/45/7 |
| S8 side, bars 740x280 | 0 | 54x29 (9.6x5.2) | 20/28/39/9 | 0 | 58x31 (10.4x5.5) | 15/30/41/9 |
| iPad side 1024x768 | 66, 11 % | 127x69 (19.8x10.7) | 25/24/34/14 | 0 | 118x79 (18.4x12.4) | 20/24/37/15 |
| desktop 1280x720 | 0 | 138x75 (36x19) | 20/28/39/9 | same | same | same |
| desktop 1024x640 | 48, 9 % | 123x66 (32x17) | 20/28/39/9 | same | same | same |

Be aware: on tall phones (Pixel 7, S8 without bars) the ring gets a bit narrower and taller; its area stays about the same. There the gain is that nothing is cut. Nearly half of a tall phone's height stays above the heads, because four slots side by side are limited by the width. The HUD uses the top 25 % of it. A 2x2 slot layout would use that space, but that is a design change; I did not test it.

Guests' heads, smallest to largest: iPhone 14 upright 34-46 px -> 42-52 px (5.6-7.6 -> 7.0-8.6 mm), sideways 35-47 -> 40-54 px.

Sideways the shipped food cards cover the front 24-38 % of the grill all the time (iPhone 14 cover 51 px = 38 %). New: 24-34 % while you choose, **0 while a routine runs**.

### 2.3 Every step the game really asks for

I wrapped the constructors in `TF.verbs` and logged every point during bot runs of all 13 foods and all tricks: 7 791 + 3 055 = 10 846 steps. Each was projected on 24 screens and compared with the real boxes of the HUD. A step counts if **any** of its points is affected. "Finger" = the finger, which works 34 px below its own point (`src/00_core.js:116`), would be on a page button; only for the seven verbs that need a finger at a place.

| 3 foods | off screen | ring cut | target under HUD | finger on a button | in the edge strip | after the patch |
|---|---|---|---|---|---|---|
| iPhone 14 up | 28 | 245 | 60 | 0 | 63 | all 0 |
| SE1 up | 59 | 273 | 240 | 60 | 129 | all 0 |
| SE3 up, bars | 0 | 119 | 236 | 60 | 15 | all 0 |
| Pixel 7 up | 203 | 685 | 0 | 0 | 404 | all 0 |
| S8 up | 225 | 695 | 0 | 0 | 405 | all 0 |
| iPhone 14 side 750 | 0 | 0 | 172 | 711 | 0 | all 0 |
| **iPhone 14 side, cover** | 0 | 0 | **623** | **861** | 0 | all 0 |
| iPhone 14 side -50 | 0 | 0 | 458 | 915 | 0 | all 0 |
| SE1 side / SE3 side | 0 | 0 | 234 / 185 | 775 / 730 | 0 | 7 under HUD |
| Pixel 7 side / S8 side, bars | 0 | 0 | 58 / 622 | 535 / 978 | 0 | all 0 |
| **6 foods:** SE1 up | 59 | 273 | **2 532** | 899 | 129 | all 0 |
| 6 foods: iPhone 14 side, cover | 0 | 0 | 795 | 979 | 0 | all 0 |

The edge strips (iOS 20 px, Android 24 px, where a swipe means "back") are INFERRED widths. Full tables: `tools/scratch/framing/alltab.sh`; per routine: `node classify.js shipped base alley3 "<screen>" 1`.

Worst cases, shipped:
- **iPhone 14 upright:** onion train lane at x -2.93 off screen in 40 % of the pushes, cyclone choice off in 22 %, steam and thunder rings cut in 56-59 %, the right-most guest hidden by the kiai flag (every zucchini throw at that guest).
- **Pixel 7 / S8 upright:** rings of slots 1 and 4 cut in every lobster and noodle turn, flame writing off in 40 %.
- **iPhone 14 sideways, cover:** finger on a card or on the second hand in 100 % of the traces of egg, rice, noodles, crepe and flame writing, and of the slices of onion, shrimp, steak, crepe and flambe.

### 2.4 True touches (MEASURED with real touch events)

- Shipped, sideways, finger where the game's pointer meets the heart's start dot: the card takes it, the game sees nothing (750x340, cover, -50, SE1). Patched: the grill takes it on all of them.
- **How bad is it really?** A drag that starts on open steel keeps working when it runs over a card, because `#hit` captures the pointer. A player who puts the finger right **on** the dot does reach the steel (0 of 12 hearts blocked), but then the pointer is 34 px above the dot. For cuts, 17 of 46 strokes (750x340) and 22 of 46 (cover) start under a card even then; from the far end they can be started. With the 34 px offset, 32 of 46 strokes (cover) have no free end at all. Tool: `ends.js`.

### 2.5 Cinematic shots

- `cam.shot()` (`src/20_gl.js:118`) uses a pose made for a wide screen without adapting it. Used at `61_r_onion.js:144`, `66_r_dessert.js:23`, `70_tricks.js:298`, `51_guests.js:551`.
- Upright today: the volcano's flames fill the frame and the tower stands behind the cards; the opener's fire wall hides the guests; the outer plates of the dessert are cut. Pictures: `sheet-old-cine-up.png`, `sheet-D-cine.png` (before / after).
- The fly-in ends on `cam.base` (`53_chef.js:547-549`), but upright the game is played from another pose, so the picture jumps at the end. After the patch it ends on the play pose (`sheet-D-intro.png`).

### 2.6 Arms (MEASURED, share of the ring hidden by arm and hand, finger on the ring)

| verb | upright shipped -> new | over a third hidden | worst | sideways shipped -> new |
|---|---|---|---|---|
| Press (foods) | 25 -> 7 % | 24 -> 0 % of samples | 72 -> 23 % | 21 -> 11 % |
| Swing (onion tower) | 13 -> 0.5 % | 0 -> 0 % | 23 -> 16 % | 12 -> 0.6 % |
| Rhythm | 12 -> 6 % | 3 -> 0 % | 42 -> 33 % | 15 -> 15 % |
| Hold | 11 -> 5 % | 1 -> 0 % | 41 -> 26 % | 11 -> 7 % |
| Toss | 4 -> 1 % | 4 -> 1 % | 62 -> 39 % | 6 -> 4 % |

A see-through arm counts with its share. Without that weight the shipped arm hides 30 % of the tower on average, more than 35 % in 38 % of the samples. Flame writing, lighting it: over a third hidden in 50 % of samples -> 0 %. Sideways the rhythm rings gain nothing.

## 3. The new camera

### 3.1 The free area comes from the HUD

`UI.safe()` (patch, `85_ui.js`) returns `{l, r, top, t, b, cards}` in CSS px from the real element boxes and the phone's cut-outs. The camera recomputes only when the size or the HUD changes.

| | upright | sideways phone (height <= 480) | mouse |
|---|---|---|---|
| `l`, `r` | cut-out + 4 | same | same |
| `top` | below tips and clock | max(clock, 44) | below tips and clock |
| `t`, heads start | top + 58 (room for a bubble) | top + 2 | top + 2 |
| `b`, front edge of the grill | cards - 38 - clamp((cards - 480) / 4, 0, 22) | H - 26, but at least 24 above a cut-out at the bottom | cards - 10 (tablet sideways: cards - 24) |

`cards` = top of the **last** card row, because the other rows sink while a routine runs; sideways H - 20.

### 3.2 Formulas

With `a = W/H` and `S(x, y, v)` = smoothstep:

- blend from the computer pose: `m = max(S(1.55, 1.34, a), S(540, 440, H))`. m = 0 on computers. A browser window lower than 540 px or narrower than 1.55:1 does get the new framing (the old camera changed below 1.55 too).
- grill width: `fx = lerp(.8, 1, S(.72, 1.1, a))`, `GRILL.w = 6.6 fx`
- distance to [0, 0, .1]: `D = lerp(5.93, 12.5, S(1.3, .75, a))`
- pitch: 48 degrees, or the steepest one between 36.8 and 48 at which the width still sets the scale
- eye = `[0, D sin p, .1 + D cos p]`; `at` and `fov` in closed form in `frameAt()`: the front edge (half width X at z 1.5) lands on `b`, the lens is the longest that keeps it between `l` and `r` and the heads (y 1.42, z -2.95) below `t`. No lens shift: the chef's portrait and the kiai picture (`54_fx.js:301`) need a centred lens.

| screen | eye | at | fov | pitch | focus / fog offset |
|---|---|---|---|---|---|
| iPhone 14 up | 0, 9.29, 8.46 | 0, 1.22, -1.08 | 44.1 | 48 | 6.05 / 5.94 |
| iPhone 14 up -50 | 0, 9.29, 8.46 | 0, 1.04, -.93 | 41.0 | 48 | 6.03 / 5.94 |
| SE1 up | 0, 9.29, 8.46 | 0, 1.33, -1.17 | 46.1 | 48 | 6.07 / 5.94 |
| SE3 up, bars -50 | 0, 8.91, 8.87 | 0, .69, -.55 | 35.3 | 45.4 | 6.09 / 6.06 |
| Pixel 7 up | 0, 9.29, 8.46 | 0, 2.11, -1.77 | 52.8 | 48 | 6.10 / 5.94 |
| S8 up | 0, 9.29, 8.46 | 0, 1.91, -1.63 | 53.1 | 48 | 6.10 / 5.94 |
| iPad up | 0, 9.29, 8.46 | 0, 1.14, -1.01 | 35.0 | 48 | 6.04 / 5.94 |
| iPhone 14 side | 0, 3.55, 4.85 | 0, .60, -.29 | 39.3 | 36.8 | .05 / .09 |
| iPhone 14 side, cover | 0, 3.55, 4.85 | 0, .50, -.24 | 42.0 | 36.8 | .01 / .09 |
| SE1 side | 0, 4.02, 4.46 | 0, .60, -.39 | 43.4 | 42.6 | -.20 / -.12 |
| Pixel 7 side | 0, 3.55, 4.85 | 0, .59, -.29 | 38.7 | 36.8 | .04 / .09 |
| S8 side, bars | 0, 3.55, 4.85 | 0, .63, -.31 | 41.5 | 36.8 | .06 / .09 |
| iPad side | 0, 4.41, 4.07 | 0, .60, -.48 | 54.9 | 48 | -.45 / -.33 |
| computer | 0, 3.55, 4.75 | 0, .42, -1 | 45 | base | 0 / 0 |

I checked the sight lines from pitch 33 to 55 and distance 7.5 to 13 in all six venues: no scenery stands before grill, plates or heads (`occl.js`).

**Focus and fog must follow the distance.** They are tuned for the base pose (`focus 8.8`, fog from 12). The camera adds `cam.dz` to uFocus and `cam.dr` to the fog start, at the uniforms, because `50_set.js show()` sets the values anew for each venue. Without it the guests are half as sharp (13.8 -> 7.1; shipped 12.9). Picture: `sheet-focus.png`.

**Shots** go through `cam.fit(pose)`: step back and widen by equal parts, `k = sqrt(lerp(1, clamp(1.5 / a, 1, 2.2), .75))`, and aim so the subject sits in the middle of the free area.

### 3.3 Where the grill sits for the thumb

- iPhone 14 upright: the grill spans y 357-520 of 664, that is 24-51 mm above the stage's lower edge. With the browser's bar about 37-64 mm above the phone's lower edge, comfortable for one thumb (INFERRED).
- The caption band under the grill's front (38-60 px) has a purpose: the finger works 34 px below its point, so it needs that room before the cards begin.
- Sideways the front edge ends 26 px above the lower edge (45 px on the iPhone 14 with its cut-outs). The middles of slots 1 and 4 are 22 mm (SE1) to 44 mm (iPhone 14, cover) from the nearer screen edge.

### 3.4 Arms

1. **While rings are dropped on the tower with a tap** (Swing), the spatula waits beside the tower instead of on it: `get park()` in `61_r_onion.js`, used by the hand in `40_game.js` step, touch only.
2. **Upright the elbow moves out** to the lower corner where the player's own hand comes from: `1.12` -> `1.12 + .9 clamp((.95 - a) / .3)`, `53_chef.js:477`.
3. **An arm that still lies over the active ring turns to glass**: arm 28 %, hand 40 %, touch only (one condition to change if you want it on computers too).

Picture: `sheet-arm.png`.

### 3.5 Positions that must move in on a narrow grill

Written for the full width and multiplied by `fx` through `TF.fxd(x)` (values at fx .8):

| what | file | today -> narrow |
|---|---|---|
| cooking slots | `40_game.js:25` | +-2.3, +-.77 -> +-1.84, +-.62 |
| toss landing range, fallback | `30_verbs.js:20` | 2.5 / 2.4 -> 2.0 / 1.92 |
| guests' spacing | `51_guests.js:353` | 1.55 -> 1.24; 7 guests 1.03 -> .83 |
| onion train lanes | `61_r_onion.js:69` | -3, -1.53, 0, 1.53, 3 -> only between slots: +-1.23, 0 |
| onion loose rings | `61_r_onion.js` | one row -> two staggered rows |
| shrimp wave / mochi melt ring | `62_r_shrimp.js`, `66_r_dessert.js` | 1.5 -> 1.2 / 2.35 -> 1.88 |
| tricks: hand, double, behind, cyclone, drum, eggroll, flamewrite | `70_tricks.js` | 2.6, 2.5, 2.4, 1.7, 2.1, 2.4, 1.8 -> x .8 |
| steam: wipe centre | `70_tricks.js:258` | hand -> clamped to +-1.44, its arrows reach 1.16 to both sides |
| opener: oil path, film, spark, flames; dessert flames | `70_tricks.js`, `66_r_dessert.js` | x .8 |
| catching the hat, resting second hand | `53_chef.js`, `40_game.js` | 2.5 -> 2.0 / -3.2 -> -2.56 |

May stay, they fit (READ + projected): egg bowl -1.45, steak, rice, noodles, gyoza, scallop, flambe +-1.83, crepe ring 1.9, lobster turn, training ring +-1.5, targets +-1.8, push +-1.9.

Turning the phone during a shift: slots, food, guests, grill and counter follow. 12 forced turns while a dish was sliding: no dish beside its slot, no error. Known gap: guests who are still walking in keep the old spacing until they sit.

**The game's balance hardly moves** (MEASURED, 80 simulated shifts each, upright): skill .85: tips 53.42 -> 53.40, plates 8.20 -> 8.36. Skill .6: tips 37.58 -> 40.50, plates 6.06 -> 6.28.

## 4. What the camera needs from the HUD

Needed (in the patch):
- **Cards get out of the way while a routine runs.** They are locked then anyway (`85_ui.js:232`). Class `busy`: no pointer events; sideways they sink to a 20 px strip; upright only one row stays. The pointer rule is the only part that also works on computers: a click on a locked card now reaches the grill instead of getting lost.
- **Second hand sideways** at the left edge at mid height (right for left-handers), under the resting thumb.
- **Captions off the food:** upright in the band under the grill, sideways in the top strip.
- Nothing between the heads' top and the plates. Heads start at y 241 on an iPhone 14 upright, 200 at -50, 162 on an SE3 with bars, 121 at -50.

Suggested (in the patch, the layout study decides):
- Upright **order slip** in the compact form of the sideways one, beside the lantern. Today it covers five of seven faces: `sheet-G-slip.png`.
- **Order bubbles** upright sit above the hair and hide no face. Sideways there is no room above the heads (bubbles would lie under the HUD), so there they hang over the plate: `sheet-F-bubbles.png`.
- Clock sideways beside the pause button, smaller lantern without caption, kiai flag upright at the top right.
- **Trainer's panel sideways as a flat strip on top**: covers 0 % of the grill on all five sideways phones tried (`sheet-tr.png`, `sheet-tr2.png`). Its phone layout stops at 760 px width (`74_train.js:321`); a real iPhone 14 sideways is 844 px wide.
- Shorten "Hold and drag along the arrows, not too fast"; at 360 px it fills the whole width.

## 5. Checks on the final patch

| check | result |
|---|---|
| computer, whole 3D scene, 28 runs, 1280x720 and 1024x640 | 1 068 of 1 068 fingerprints equal, twice. The same test upright: 1 068 of 1 068 differ, so it can see a change |
| computer, pictures of 3 levels at 1280x720 | every pixel equal |
| computer, 205 HUD boxes at 3 sizes | same places; only the chef's shout has another width (it picks a random phrase) |
| computer, 40 simulated shifts | same tips, plates and results |
| bot, all foods and tricks, upright and sideways | 0 errors |
| phone turned during a shift | 0 errors, everything follows |
| left-handed, big text, training, all six venues, 3 to 7 guests | looked at in pictures: `sheet-H-modes.png`, `sheet-F-bubbles.png`, `sheet-E-venues-up.png`, `sheet-E-venues-side.png` |

## 6. Not proven, and leftovers

- **No real phone was used.** Stage sizes, cut-outs, gesture strips, thumb reach and mm are emulated, sourced or inferred. Please try one iPhone sideways first: that is where the shipped page is worst and where I rely most on the emulation.
- Whether the bot's perfect finger says anything about how it *feels* is open; the bot does not cover anything with a real hand.
- What the new view costs in GPU time was not measured. It draws the same scene at the same resolution, but other parts of it are in view.
- Left: the cyclone's choice lies under the second-hand button on SE sideways (7 steps). On an SE1 sideways the training strip hides the guests' faces, a problem for lessons where you throw at a guest. With 7 guests upright on an iPhone 14 the heads are about 49 px apart and up to 52 px wide, so neighbours touch.
- **This is not the cause of the "rough" graphics.** It makes food larger on phones, but the computer view is the same as before. For the roughness see the other notes.

## 7. Pictures (all in `shots/framing/`, all looked at)

- Before / after: `sheet-G-cover.png` (iPhone sideways), `sheet-G-slip.png` (upright, six foods; far left = today), `sheet-tr.png` (training), `sheet-D-cine.png`, `sheet-D-intro.png`, `sheet-arm.png`, `sheet-focus.png`
- New on other phones: `sheet-D-phones-up.png` (taken before the compact slip), `sheet-E-side.png`
- On top of the perf package: `sheet-M-merged.png`

Tools in `tools/study/framing/`: `measure.js`, `table.js`, `log.js`, `classify.js`, `press.js`, `ends.js`, `arm.js`, `trainbox.js`, `rot.js`, `rot2.js`, `samescene.js`, `samehud.js`, `same.js`, `simup.js`, `snap.js`. Each file's first line says what it does.
