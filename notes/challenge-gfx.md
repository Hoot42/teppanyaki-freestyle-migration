# challenge-gfx: trying to refute the graphics claims

For the lead engineer. Checked against `notes/gfx-look.md` (L), `notes/gfx-precision.md` (P) and `notes/perf.md` (F).

Labels: **MEASURED** = run here, my own scripts. **SIMULATED** = the page's own rule or controller code on a model device. **SOURCED** = read in browser source or a specification. **INFERRED** = my conclusion about real devices.

No real phone, PC graphics chip, Safari or Firefox was available. I used two independent software renderers: SwiftShader (what the others used) and Mesa lavapipe (mine). `src/` and `orig/` are untouched.

## 1. Result

1. **One explanation fits both devices: the live page's automatic quality rule only goes down** (`src/20_gl.js:260,262`). I could not refute it. The bottom picture has 7 to 17 times the error of the best one (MEASURED).
   - iPhone: near certain. Safari holds an untouched embedded page at 30 fps (SOURCED), so about 10 s on the title screen leaves 154x263 pixels, for good (MEASURED on a virtual clock).
   - PC: likely with integrated graphics, unlikely with a gaming card that has no regular hitches (INFERRED). Nothing here proves it fired on the owner's PC.
2. **"NaN does not explain the PC" is wrong for the harbor.** The lighthouse beam (`src/50_set.js:125`, `pow(vU.y,1.6)`) gets a negative base. Direct3D 11 returns NaN for it, and the glow makes a white glare of it. The candidate already has the clamp.
3. **The proposed quality controller breaks in two ways.** I have a tested repair: eight one-line replacements (section 5).
4. **Everything else is polish.** Grain is the largest part of it on a PC, then the clothes patterns in the harbor. Do not present those fixes as the cure.

## 2. Which explanation fits which word

| Explanation | "Really splotchy" (phone) | "Rough" (PC) | Rank |
|---|---|---|---|
| Quality rule at its low steps | Blocks of 7-8 screen pixels, no reflections, a large coloured heat ring on bare steel, wide glow | Same: 507x285 on a 1280x720 window, jagged edges | **Main cause** |
| Glow width tied to the picture size | Lamps lose their halo; about 40 % of the harbor's damage at the bottom | Same, smaller | Part of the main cause |
| NaN from the light beam | White glare with black dots, harbor, skyline, palace | Harbor (17-18 of 20 samples), palace (8 of 20, tiny) | Strong but only from the third venue on |
| NaN from whole powers (`metal::powr`) | Small blinking white box at the grill's right end in shifts 1-2; big glare over a guest from shift 3 | Not on Windows (ANGLE multiplies these out) | Open on the phone, see section 4 |
| White balls from the tool's trail | 1 of 120 frames in the first shift | 0 of 90 in the first shift, 5 of 90 in harbor4 | Real bug, rare |
| Grain, clothes patterns, eye edges | Small | What is left at the best step | Secondary |
| Uneven motion above 60 Hz | 90 Hz phones | 72, 75, 144, 165 Hz screens | Secondary, not a picture fault |

By eye: at its best step the live PC picture looks good as a whole. I only see grain, white dots on glasses and broken-up cloth patterns at about 4x zoom. A person who says "rough" without zooming in probably saw a lower step (INFERRED).

Pictures (all were in `shots/challenge-gfx/`):
- `ph-alley1-steps.png`: phone, live best, 1.0 px and bottom, then the candidate's best and lowest.
- `pc-alley1-whole.png`: PC, best, ideal, step 5, bottom.
- `nan-lvp-desk-harbor4-frac.png`, `nan-venues.png`, `nan-first-venue.png`: NaN on a PC, on a phone, and in the first three shifts.
- `trail-strip-lvp.png`: white balls.
- `pc-harbor-cloth.png`, `pc-harbor-cloth-new.png`, `pc-eyes.png`, `ph-pixels.png`: details.

## 3. Error at every step (MEASURED, Mesa)

Mean lightness difference from an ideal picture, after a blur of half a CSS pixel. My yardstick, not gfx-look's, so compare ratios only.

| Scene | Best | Best, no grain | Step 2 | Step 3 | Step 4 | Step 5 | Bottom | Candidate best | Candidate lowest |
|---|---|---|---|---|---|---|---|---|---|
| Phone alley1 | .36 | .23 | 1.26 | 2.11 | 2.90 | 5.15 | 6.30 | .20 | .66 |
| Phone harbor4 | .55 | .39 | 1.39 | 2.13 | 2.67 | 5.07 | 8.28 | .30 | .86 |
| PC alley1 | .68 | .32 | 1.43 | .68 | - | 5.83 | 7.27 | .32 | .96 |
| PC harbor4 | .90 | .51 | 1.38 | .90 | - | 4.58 | 6.25 | .44 | 1.27 |

Candidate here = `tools/scratch/gfx-look/merged-look.html`. Its lowest step beats today's step 2 in all four scenes.

**One part left out of the look patch at a time, PC best step** (whole picture / guests' band):

| | Harbor | Alley |
|---|---|---|
| Everything in | .44 / .58 | .32 / .38 |
| Without the grain part | .81 / .93 | .66 / .68 |
| Without the pattern part | .53 / 1.00 | .34 / .42 |
| Without the eye part | .44 / .58 | .32 / .38 |

Inside the eye boxes only, the eye part takes the error from .77 to .66, .80 to .72 and .65 to .58.

## 4. Verdicts on the critical and major claims

### gfx-look
| Claim | Verdict | Why |
|---|---|---|
| L1 Low steps are the main cause on both devices | **Holds** | 7x to 17x the best step's error. That the owner's PC stepped down is INFERRED |
| L2 The trail's white splotches are critical | **Partly** | Bug confirmed on Mesa (up to 16376 where highlights stay under 66). Over whole shifts it is rare: phone alley1 1 of 120 frames, PC alley1 0 of 90, PC harbor4 5 of 90. SOURCED: Direct3D 11.3 allows this extrapolation, so real PCs do it. After the fix 0 of 90 |
| L3 Clothes patterns are the top fault at a PC's best step | **Partly** | True on the harbor's wave print (guests' band 1.00 against .58). Over the whole picture grain is larger in both scenes |
| L4 The speed patch alone does not improve the best PC picture | **Holds** | PC harbor .90 today, .91 with speed, .44 with look |
| L5 Grain is the biggest shimmer on a PC | **Holds** | Removing it halves the best step's error (.68 to .32, .90 to .51) |
| L6 Glow spreads too wide at low steps | **Holds** | Only that line changed on the live page: phone bottom 8.29 to 5.03 and 6.30 to 5.12; at 1.0 px 2.13 to 1.25 and 2.10 to .87. Top third in the harbor 12.4 to 3.7 |
| L7 Eye edges are a major PC fault | **Partly** | Direction right, size small. I need 9x zoom to see it |
| L8 Give up pixels first, keep 4x smoothing at every step | **Partly** | See below |
| L9 Lowest good scale 1.0 px phone, .72 PC; more than 1.6 is not worth it | **Partly** | PC floor fine. At 1.0 px on a 3x phone the eyes are visibly ragged: a floor, not "good". 2.1 px is visibly crisper than 1.6 (.43 against .60) for about 1.4 times the cost here (`ph-pixels.png`) |

**L8 in numbers** (PC harbor, same shaders). At equal cost on this renderer, full pixels without smoothing win:

| | Processor time | Still error | False change between frames, harbor / bamboo | Pixels wrong by more than 40, harbor / bamboo |
|---|---|---|---|---|
| 1.0 px, 4x | 890 ms | .41 | .43 / .71 | .02 % / .07 % |
| 1.0 px, none | 635 ms | .54 | .49 / .86 | .06 % / .33 % |
| .72 px, 4x | 628 ms | .96 | .65 / .96 | .05 % / .11 % |
| .8 px, none | 428 ms | .89 | .64 / 1.05 | .10 % / .36 % |

4x does cut strong sparkle about threefold in the bamboo garden. The advice is right only where 4x is nearly free. That is generally said of phone chips (INFERRED) and unknown for an old PC chip. Keep the candidate's ladder; this does not block it.

### gfx-precision
| Claim | Verdict | Why |
|---|---|---|
| P1 Any 30 fps cap is mistaken for a slow GPU, only downwards | **Holds** | 624x1062, 499x850, 390x664, 312x531, 281x478, 154x263 after 10.5 s; unchanged after 60 s at 60 fps. The cap is in WebKit's source (`NonInteractedCrossOriginFrame`) |
| P2 "High" by hand does not restore the picture | **Holds** | Phone 343x584, PC 704x396. Only a reload helps |
| P3 Blade, knit and shadow noise | **Partly** | Blade and knit break into dots. Shadow noise refuted: with their filter the picture changes but the error does not (.31 / .31 and .47 / .47) |
| P4 pow() of negative numbers, "does not explain the PC" | **Partly** | Fix right, PC statement wrong. See below |
| P5 No recovery after a lost context | **Holds** | Mean brightness 96 before, 11 after restore; candidate 95 and 92 |
| P6 `flat` inputs take a slow path in Safari | **Partly** | Holds for the slow path (SOURCED: `ContextMtl.mm`, `requiresIndexRewrite`). The link to lost contexts is **untested**; I could not read the bug pages |
| P7 No ceiling on pixels | **Holds** | Recomputed from the buffer formats: 630 MB for a 4K monitor at 150 % |
| P8 Top setting is about half sharp on phones | **Holds** | 1.6 of 3 px |

**P4 in detail.**
- The beam's coordinate really is negative at its rim, on both renderers: harbor1 on a PC, 8 of 10 samples, 20 to 171 pixels.
- SOURCED: ANGLE for Direct3D 11 multiplies out whole exponents from -5 to 9 only, so 1.6 stays `pow`. HLSL gives NaN for a negative base. `min(NaN, 40)` is 40 there, so the glow pass (`c=min(c,40.)`) turns each bad pixel into the brightest light allowed.
- MEASURED with only fractional powers strict: PC harbor1 18 of 20 samples, harbor4 17 of 20, palace1 8 of 20 (tiny), alley, bamboo and skyline 0. Phone harbor1 17, skyline1 18, palace1 13 of 20. Worst frame about 2.5 % pure white plus a wide glare.
- The precision survey missed it because SwiftShader turns NaN into 65504 when blending, and only NaN was counted.
- SOURCED for Safari: every GLSL `pow` becomes `metal::powr`, whole exponents too, with fast maths on (`EmitMetal.cpp`, `mtl_utils.mm`). Whether Apple's compiler then turns `powr(x,2)` into a multiplication is not knowable here.
- MEASURED with every power strict, phone: alley1 4 of 8 samples and alley2 7 of 8, but only a tiny white box at the grill's right end (.05 % of the picture). alley3 8 of 8, up to 1.6 % white, from a guest's lips (`51_guests.js:32`).
- Candidate `framed-look.html`: 0 bad frames in the four cases I ran.

### perf
| Claim | Verdict | Why |
|---|---|---|
| F1 Old rule never recovers; new controller cures it | **Partly** | Old rule: confirmed. New one: its own traces reproduce exactly, but it breaks as in section 5 |
| F2 The rule fires easily on an ordinary PC | **Holds** | Late at random: 8 % reaches the bottom in 12 min, 10 % in 2.5 min, 15 % in 45 s, 6 % and less never. One in 31 regularly: 2.7 min; one in 32: never. "Easily" needs steady lateness |
| F3 17-28 % of GPU time is waste | **Partly** | Their renderer: 23 % and 17 % saved. Mesa: 11 %, 7 %, 9 % and nothing measurable. Do not plan with 28 % |
| F4 Resolution is the only brake and goes too low | **Holds** | Section 3 |
| F5 More than half of all WebGL calls are redundant | **Holds** | 3852 to 1732 and 2544 to 1147. The one-buffer step is bit-identical on Mesa too |
| F6 Mid-range phones are limited by the main thread | **Partly** | Load reproduces: 3.7, 13.2 and 16.3 ms per frame at 1x, 4x and 6x slowdown. Which phones that stands for is INFERRED |
| F7 Uneven frames at 120 and 144 Hz | **Partly** | Display timing gets even, motion does not. See section 6 |

## 5. The controller: how it breaks, and a tested repair (SIMULATED)

**Break 1: chips that lower their clock when they have little to do never climb back.** The controller reads a long GPU time as "no room", but at a low step the chip is just running slowly. 219 random devices able to hold 60 fps, one heavy spell of 2-8 s, watched for 420 s:

| Clock kept at | Below their best step | Two or more below | Stuck at 30 fps | Mean fps | Repaired |
|---|---|---|---|---|---|
| 90 % use | 32 % | 24 % | 17 % | 50.0 | 0 / 0 / 0 %, 57.5 fps |
| 80 % use | 30 % | 24 % | 17 % | 50.2 | 0 / 0 / 0 %, 57.6 fps |
| 65 % use | 2 % | 1 % | 11 % | 51.7 | 0 / 0 / 0 %, 57.3 fps |
| Steady clock | 0 % | 0 % | 0 % | 55.7 | 0 / 0 / 0 %, 57.8 fps |

Example: PC with a 9 ms GPU and one 26 ms spell at 60 s stays at .72 px. Repaired, it is back at full size at 188 s. That real chips behave like this is general knowledge, not measured here.

**Break 2: the controller freezes the picture every 2-3 s, for good.** In Safari with 22-26 ms of main thread per drawn frame at steady 30, light and heavy callbacks alternate. It takes the short gaps for a faster browser and stops drawing for 5 callbacks to listen: 17 to 33 freezes of over 70 ms per minute. A 100 ms privacy clock does the same. Repaired: 0 to .8 per minute.

**Attacks that failed:** 30 fps cap until the first tap, first tap with slow frames queued, flames every 14 or 30 s, stamp jitter up to 4 ms, a 16.67 ms clock, "Low" by hand.

**Repair.** `tools/study/challenge-gfx/autoq-fix4.js` is the whole controller. `python3 tools/scratch/challenge-gfx/fixpage.py in out` makes the same eight replacements in any file that contains `AutoQuality` and stops if one does not match:
```js
const BL = 40e3, GOAL = 1000 / 60, ...                                   // 40 s without trouble: try one step up without asking the GPU clock
wait60 = 60e3                                                            // was 180e3: first new try at 60 fps after one minute
... wait = cost.map(() => 30e3); let nextL = 0, gapL = 3e3;              // pause between two "is the browser faster than I thought?"
q = raw.slice(1).map((x, i) => (x + raw[i]) / 2).sort((x, y) => x - y)[raw.length * .2 | 0]      // judge pairs of gaps, not single ones
if ((!cad || q < .8 * cad) && T >= nextL) { gapL = Math.min(gapL * 3, 240e3); nextL = T + gapL; fresh(0); blank = 5; heard = []; return; }
(!g || (fits(last, .75 * GOAL) && c < .6 * GOAL) || (T > back60 && good > BL && c < .6 * GOAL))
let i = r - 1; const blind = good > BL; if (T < tryAt[i] || (!blind && !fits(i, .88 * lim))) return; while (g && !blind && i > 0 && ...
const was = cad; cad = mid(heard.slice(-3)); if (was && cad < .8 * was) { gapL = 3e3; nextL = 0; } sure = T;
```
**Price** in perf's own 600-device run: still changing in the last minute 3.2 % to 5.2 %, changes at the 90th percentile 5 to 9, median fps 55 to 54, no edge smoothing still 0 %. A failed try lasts 2-4 s.

**Live check:** `parts/framed-fix4.html` (candidate plus repair) ran title and play for 28 s without errors. This machine is too slow to show a climb.

## 6. Causes they may have missed

| Suspect | Result |
|---|---|
| image-rendering, CSS transform, filter, blend mode or opacity on the canvas | None set. Computed styles checked |
| Canvas pixels against screen pixels | Exact at 100 and 125 %; 1-2 levels mean difference at odd sizes |
| sRGB textures, mipmaps, anisotropy | `SRGB8_ALPHA8` with full mipmaps, anisotropy 4 (`20_gl.js:139`). In order |
| Premultiplied alpha, dark fringes | Not premultiplied, but only 1 to 4 textures have soft transparent edges (.4-.8 % of their pixels). Not a cause |
| Z-fighting | Moving the depth by 1e-6 or 1e-5 changes at most .002 % of pixels in 6 scenes |
| Shadow acne, offset, 1536 map | Three times the offset changes at most .41 % of pixels, all soft contact shadow, no speckle (`acne.png`) |
| Frame ghosting | Nothing is carried from frame to frame (read in code) |
| Colour banding | None in the harbor's night sky with today's grain or with the candidate's one level of dither (flat runs of 12 pixels or more: 0 %). Without either, 1 % on a phone, so keep the dither |
| **Uneven motion** | **Found.** Rules advance in fixed 1/120 s steps with no in-between positions (`99_main.js:15`) |

Share of pictures in which things move more than 30 % too far or too little: 30, 60 and 120 per second 0 %, 72 33 %, 75 40 %, 90 33 %, 144 17 %, 165 and 240 100 %. So the new controller's "even 72 fps" on a 144 Hz PC still moves unevenly. Fix, optional: draw between the last two rule states, or let PCs above 60 Hz draw 60 or 120.

## 7. What stays unknown without the owner's devices

- Whether either device stepped down, and how far.
- The PC's graphics chip, window size, screen rate, battery saver, and whether graphics acceleration is on.
- Which venue the owner saw. The harbor is third.
- Whether Apple's compiler folds `powr(x,2)`.
- Whether the page that hosts the game scales its frame. It cannot be seen from inside.
- Real cost of 4x smoothing, and whether the chip's clock follows the load as I modelled.

**Cheapest test, on the live page:** Options > Graphics quality > High, then reload. Clearly sharper = the quality rule was the cause.

**Or one screenshot:** no reflections and a large coloured ring on the grill = lowest level. Blocky with reflections = steps 2 to 4. White glare with black dots = NaN. Sharp but speckled = grain and patterns.

One caution: my count of the arithmetic in a frame (about 13 billion operations at 1280x720) includes work a real chip does in fixed hardware, so it is an upper limit. It fits perf's view that integrated graphics cannot hold 60 fps at 1080p at the top step.

## 8. What to ship, in order

1. `tools/scratch/gfx-look/framed/` with the controller repair from section 5. It contains the rule change and the fix for "High" by hand.
2. In the same release, already in `framed/`: all `max(0.,base)` clamps including `50_set.js:125`, the trail fix, the fixed glow width, context recovery.
3. "Graphics info" in Options, so one screenshot settles section 7.
4. Grain down to one level of dither. The biggest gain at a PC's best step, but a style choice: ask the owner.
5. Patterns and eyes as they are in `framed/`.
6. Optional: a 2.1 px top step for phones that hold it, and in-between positions for fast screens.

Check on a real phone before calling it done: the lowest phone step (1.02 px) has ragged eyes. It is far better than today's bottom, but not crisp.

## 9. Scripts

All in `tools/study/challenge-gfx/`: `err.js` + `err.py` (error), `rungs.js` (rungs of my own), `flick.js` + `flick.py` (motion), `eyes.py`, `bg.py`, `parts/` (look patch with one part missing), `gov.js`, `govrandom.js` (old rule), `nan.js`, `survey.js`, `beamneg.js` (NaN), `flash2.js` (white balls), `breakq.js`, `breakq2.js`, `stress.js`, `simcopy/` (controller), `zf.js`, `acne.js`, `map1to1.js`, `judder.js` (missed causes), `cputime.js`, `calls.js`, `same.js`, `mainthread.js`, `lost.js`, `livectl.js`.

Weak spots of my own work: single runs for main-thread load; frame costs vary by about 10 % on this shared machine; my error measure blurs by half a pixel, so it is kind to single-pixel flaws such as eye edges.
