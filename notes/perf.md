# perf: what a frame costs, why the picture falls apart on phone and PC, and how to run smoothly without that

Dec 29 2026. For the lead engineer. `src/` and `orig/` untouched (`python3 tools/build.py` still gives a file identical to `orig/index.html`), nothing committed or published.

Labels: **MEASURED** = run here. **SIMULATED** = the real controller code on a model of a device. **SOURCED** = read on the web. **INFERRED** = my conclusion about real phones and PCs; no real device was used.
The GPU here is software. Its milliseconds mean nothing; only **ratios** between two versions of the same frame are used.

## 1. In short

1. **The automatic quality rule is broken by design, on PCs as much as on phones** (`src/20_gl.js:262`). It counts late frames, whatever made them late, only ever goes down, and "High" by hand does not undo it. On a PC with plenty of GPU power left, one late frame in 20 takes a 1920x969 window to **760x384 without edge smoothing in 107 s**; 10 % late frames at random do it in 2.7 minutes; a battery saver (30 fps) in 10 s. (MEASURED rule, SIMULATED devices. Section 3.)
2. **A new controller is ready, tested and hooked up** (section 5). It tells a browser cap, a slow main thread and a slow GPU apart, ignores hitches, never goes below a sharp floor, and climbs back.
3. **The same picture can cost 17-28 % less GPU time** (six scenes, this GPU), mostly by not computing the same light terms again for every lamp and not testing lamps that cannot reach. The picture differs by .02-.75 of 255 on average.
4. **Half of all WebGL calls are waste** (−55 %, picture bit-identical). The renderer's main-thread time falls by 30-40 %. This matters on mid-range phones: they need about as much main-thread time per frame as 60 fps allows (INFERRED from throttled runs), and lowering resolution cannot help there. The present rule lowers it anyway.
5. If the GPU is really too slow, the new floor is .72 of the top resolution **with** edge smoothing and a sharp upscale. It costs 41-50 % of today's top and looks close to it (`shots/perf/sheet-new-phone.png`, `sheet-new-pc.png`; I looked at both).

**Ready to take, both start without errors:**
- `tools/scratch/perf/newsrc/` (20_gl, 99_main, 85_ui) = everything in this report. Page: `new.html`.
- `tools/scratch/perf/merged/` (8 files) = the same **plus** the fixes of `notes/gfx-precision.md`. Page: `merged.html`. Recommended.

**One decision for you:** a GPU that needs 35-60 ms per frame today gets a blurry 60 fps. The new rule gives it a sharp, even 30 fps. If you prefer 60, see the end of section 5.

## 2. What a frame costs

### 2.1 Main thread (MEASURED, iPhone 14 upright, 390x664 at 3x)

Scale: this machine scores 2145 on Lighthouse's benchmark (a good PC or recent iPhone); throttled 4x it scores 492, 6x 336 (mid-range and cheap Android phones; the mapping is INFERRED).

| JavaScript per frame, WebGL stubbed, median / 95 % (ms) | x1 | throttled 4x | throttled 6x |
|---|---|---|---|
| title | .78 / 1.36 | 3.1 / 9.4 | 6.1 / 13.9 |
| alley3 | .56 / 2.06 | 3.4 / 9.0 | not run |
| harbor4 | .54 / .99 | 2.5 / 5.1 | 7.6 / 14.4 |
| palace4 (7 guests) | .58 / 1.21 | 2.8 / 3.9 | 4.6 / 9.4 |
| volcano | .35 / .70 | 1.9 / 4.5 | 7.2 / 10.2 |

- With real WebGL calls (drawing itself off): alley3 2.2 ms, palace4 2.4 ms; at 4x 8.3 and 10.4 ms.
- **Whole main thread per frame in the real loop** (rules, renderer, HUD, page layout), palace4: **3.8 ms, 12.0 ms at 4x, 19.5 ms at 6x**. PC window 4.5 ms. 60 fps allows 16.7 ms. The patch takes about 1.3 ms off at 4x in the renderer (3.77 -> 2.43) plus the HUD part in row 8.
- palace4 split at x1 (ms): scene walk .10, rules .10, guests .06, particle build .06, main draws .06, culling and sorting .06, reflection .05, shadow .04, HUD .04, effects .03, particles .02, lights .01.
- Style, layout and paint: 1.5 ms per frame, 4.9 at 4x, 7.6 at 6x. The HUD forces one layout in **every** frame (`src/85_ui.js:224, 228, 247`). 27 layers, 3.8 screens of layer area.

### 2.2 Garbage (MEASURED)

128-202 KB per frame, 9-13.5 MB/s. A small collection every 1.5-2 s: 2 ms at x1, 4.7 (worst 9) at 4x, 11-13 at 6x. No large ones. Largest sources in palace4, KB per frame: ribbon trails 39, guest animation 17-25, `at` 23, scene walk 21, `Math.hypot` 18, `pass` 12. At worst that is one late frame every two seconds on a slow phone (INFERRED), so it is worth little compared with the rest.

### 2.3 Draws (MEASURED, average over the shift, worst frame in brackets)

| | draws | shadow / reflection / main / post | thousand triangles | WebGL calls |
|---|---|---|---|---|
| title | 263 (326) | 85 / 50 / 115 / 13 | 381 (427) | 3716 |
| alley1 | 165 (195) | 44 / 43 / 65 / 13 | 174 (184) | 2602 |
| alley3 | 223 (290) | 63 / 57 / 90 / 13 | 219 (261) | 3250 |
| bamboo4 | 204 (303) | 58 / 52 / 82 / 13 | 307 (350) | 3044 |
| harbor4 | 227 (289) | 62 / 61 / 91 / 13 | 255 (285) | 3272 |
| skyline3 | 232 (314) | 65 / 58 / 96 / 13 | 257 (299) | 3431 |
| palace4 | 270 (300) | 79 / 66 / 112 / 13 | 315 (359) | 3799 |

Shadow and reflection together are half of all draws. In palace4, 1948 of the 3834 calls are uniforms; 795 of those are the same per-pass values sent again to every program, and 708 calls set the same three vertex attributes again before every draw.

### 2.4 Pixels (MEASURED at the top setting)

| shaded per screen pixel | main pass | reflection |
|---|---|---|
| phone: title | 1.66 | .18 |
| phone: alley1 | 1.47 | .57 |
| phone: alley3 in kiai | 3.53 | .60 |
| phone: harbor4 / skyline3 | 2.56 / 2.12 | .27 / .19 |
| phone: palace4 / in kiai | 2.29 / 2.66 | .44 / .46 |
| phone: volcano / flambe | 1.72 / 1.70 | .64 / .45 |
| PC 1920x969: alley3 / palace4 | 3.58 / 1.82 | .98 / .71 |

- Where the time goes (alley1): main pass 68 %, reflection 13 %, bloom and final pass 11 %, shadow map 4 %. Inside that: lamps 28 %, 4x edge smoothing 18 %, procedural noise 9-14 %, the 8 shadow reads 7 %.
- 8 lamps are tested per pixel; 1.1-3.3 are in range and .3-2.1 make a difference.
- Texture reads: 8 for the shadow per lit pixel, about 5 per screen pixel for bloom, up to 12 in the final pass.
- **Effects are cheap, pixels are dear:** depth of field off saves 2 %, reflection off 12 %, resolution 1.6 -> 1.3 saves 27 %.

### 2.5 Picture size and memory of the present ladder (sizes MEASURED, memory computed from the buffer formats)

| screen | top | bottom | sharpness top / bottom, against the screen's own pixels | graphics memory at the top |
|---|---|---|---|---|
| iPhone 14, 390x664 at 3x | 624x1062 | **154x263** | 53 % / 13 % | 66 MB |
| iPhone SE | 600x885 | 149x219 | 80 % / 20 % | 55 MB |
| Pixel 7 | 659x1171 | 163x290 | 61 % / 15 % | 75 MB |
| Galaxy S8 | 576x979 | 143x242 | 53 % / 13 % | 57 MB |
| PC 1366x641 | 1366x641 | 541x254 | 100 % / 40 % | 84 MB |
| PC 1920x969 | 1920x969 | **760x384** | 100 % / 40 % | 168 MB |
| 2560x1329 | 2560x1329 | 1014x526 | 100 % / 40 % | 299 MB |
| 4K at 150 % | 3840x1994 | 1014x526 | 100 % / 26 % | **660 MB** |

On an ordinary monitor levels 2 and 1 are the same picture, so two of the six steps down save nothing and only bring the bottom closer.

### 2.6 Loading (MEASURED, x1)

- Page 1,198,397 bytes; 401,046 with gzip, 373,665 with brotli.
- 52 shader programs. 46 are prepared at boot; **6 shadow programs are built during the first frames or in the middle of play** (first batter: 9 ms).
- Boot script about .5-.6 s (geometry 170 ms, guests 109 ms). First title frame 283 ms.
- Starting a venue 65-133 ms, so about .3-.5 s on a mid-range phone (INFERRED). First use of a sign or card texture 3-13 ms.

All of these are single long frames. The present rule counts them; the new one does not.

## 3. How easily the old rule fires on a PC

**A. GPU with plenty of room (9 ms per frame), late frames from anything else** (another tab, a video, a virus scan). SIMULATED, median of 41 runs:

| late frames, at random | first step (.80) | no edge smoothing (.72) | bottom (.40) |
|---|---|---|---|
| 5 % or fewer | never in 40 min | never | never |
| 7 % | 6.2 min | 37.6 min | never |
| 8 % | 1.6 min | 8.0 min | 13.8 min |
| 10 % | .4 min | 1.8 min | 2.7 min |
| 15 % | .1 min | .5 min | .8 min |

Evenly spaced late frames are worse, because 30 clean frames in a row never happen: one in 10 reaches the bottom in 56 s, one in 20 in 107 s, one in 25 in 133 s, one in 31 in 163 s. One in 32 or rarer: never.

**B. GPU too slow at the top setting.** SIMULATED, 60 Hz, 1920x969, resolution share and frame rate after 2 minutes. "Lockstep" = a browser that waits for every frame:

| GPU time per frame at today's top | today | today, lockstep | new rule alone | new rule + cheaper frame |
|---|---|---|---|---|
| 12 ms | 1.00 @60 | 1.00 @60 | 1.00 @60 | 1.00 @60 |
| 16 ms | 1.00 @60 | 0.80 @60 | 1.00 @60 | 1.00 @60 |
| 17.5 ms | 0.80 @60 | 0.80 @60 | 1.00 @57 (5 % uneven) | 1.00 @60 |
| 20 ms | 0.80 @60 | 0.80 @60 | 0.80 @60 | 1.00 @60 |
| 25 ms | 0.80 @60 | 0.72 no AA @60 | 0.80 @60 | 0.80 @60 |
| 30 ms | 0.72 no AA @60 | 0.72 no AA @60 | 0.72 @60 | 0.80 @60 |
| 35 ms | 0.72 no AA @60 | 0.72 no AA @60 | 0.90 @30 | 0.80 @59 |
| 42 ms | 0.72 no AA @60 | 0.72 no AA @60 | 0.80 @30 | 0.72 @58 |
| 50 ms | 0.72 no AA @60 | 0.58 no AA @60 | 0.72 @30 | 0.80 @30 |
| 60 ms | 0.58 no AA @60 | 0.58 no AA @60 | 0.72 @30 | 0.80 @30 |
| 80 ms | 0.40 no AA @60 | 0.40 no AA @60 | 0.72 @23 | 0.72 @30 |
| 100 ms | 0.40 no AA @60 | 0.40 no AA @60 | 0.72 @18 | 0.72 @24 |
| 130 ms | 0.40 no AA @59 | 0.40 no AA @30 | 0.72 @14 | 0.72 @19 |

**C. Browser caps at 30 fps**: bottom in 10 s, for good. Chrome does this in Energy Saver (SOURCED).

**What this says about the owner's PC (INFERRED).** Intel UHD 630 graphics peaks at about .42-.46 TFLOPS (SOURCED). I count roughly 2.7-10 GFLOP for one 1080p frame at the top setting; at about half of peak speed that is 10-55 ms. That is exactly the range where today's rule settles at .80 or .72 without edge smoothing. A faster integrated GPU (Iris Xe, 2.1 TFLOPS) should hold 1080p, is borderline at 1440p and too slow for 4K. So either cause, A or B, is enough on an ordinary PC. The untouched top setting has flaws of its own (grain, moire, noisy shadows); those are the other investigators' subject.

## 4. The plan, ranked

"Saves" = share of one finished frame's time on this GPU unless it says otherwise. All rows marked "in patch" are in `newsrc/` and `merged/`. Rows 3-6 partly save the same work, so they do not add up; the table below the plan shows them together.

| # | Change | Saves (MEASURED) | Visible? | Where (new file) |
|---|---|---|---|---|
| 1 | **AutoQuality instead of `R.govern`** (section 5). In patch | the picture itself | yes: it stays sharp | `newsrc/20_gl.js:301-364`, `99_main.js` loop |
| 2 | **Scene size apart from canvas size; the last pass scales up sharply** (5-read Catmull-Rom), five rungs, floor .72 (PC) / 1.15 px (phone), never more than 3.7 million scene pixels. "High/Medium/Low" by hand = fixed rungs 0 / 2 / 4. In patch | rung 4 costs .41 (PC) to .50 (phone) of today's top | slightly softer on the lower rungs | `:204, 283-291` |
| 3 | **Light maths without repetition**: per-pixel terms once, not once per lamp; no `pow`; no sine in the shadow reads; lamps that face away or are out of range skipped first. In patch | 13-17 % | no (max 1 of 255) | `:100-101, 114` |
| 4 | **Lamp list per object** (strongest lamps that reach it; 8 for large, 5 for small objects at rung 0). In patch | 1-15 % by scene | no | `:381`, `reach()` |
| 5 | **No `discard`** except in the patterns that cut holes, so that hidden pixels are dropped before shading; the mirror clips with its near plane instead. In patch | 4 points on top of 3; more expected on phones (INFERRED) | no | `:68, 376` |
| 6 | **Reflection only where a mirror shows** (scissor, 12 % margin), with 3 lamps and 1 shadow read. In patch | 3-4 % + 7-15 % | faint tint in the blurred grill reflection | `:378` |
| 7 | **One uniform buffer per frame, materials as one array, constant attributes once.** In patch | WebGL calls 3834 -> 1723, 3238 -> 1424, 2799 -> 1282; renderer's main thread .71 -> .44 ms, 3.18 -> 1.88 at 4x | **bit-identical** | `:43, 373-374` |
| 8 | **HUD text and lantern written at most 8 times a second**, the hidden fps box only on change. In patch | layout .55 -> .13 ms, page lifecycle 2.33 -> 1.67, commit 1.17 -> .64 per frame | no | `85_ui.js:219-248` |
| 9 | **Shadow programs prepared at boot; first frames drawn behind the loading screen.** In patch | no 9 ms link in play, no 283 ms first frame in view | no | `:169, 364` |
| 10 | Ribbon trails written into one fixed array. In patch | garbage 276 -> 231 KB per frame | no | `:410` |
| 11 | Depth resolved only when depth of field is on; finished buffers handed back (`invalidateFramebuffer`). In patch | **nothing here** (553 and 553 ms; 479 and 479). SOURCED as a gain on phones | no | `:414-416` |
| 12 | Tell players without graphics acceleration. `R.soft` is set in the patch, the message is not built | unplayable at any setting (about 1 s per frame at the top on this machine) | text | "Your browser is drawing without the graphics card. Turn on graphics acceleration in its settings." |

Rows 3-7 together, same scene size, `new.html` at rung 0 against the live page:

| | time | mean difference of 255 | largest | pixels off by more than 16 |
|---|---|---|---|---|
| palace4, phone | .77 | .75 | 53 | .002 % |
| alley3, phone | .72 | .26 | 41 | .037 % |
| harbor4, phone | .79 | .02 | 13 | 0 |
| title, phone | .79 | .04 | 5 | 0 |
| alley1, 1280x720 | .75 | .46 | 28 | .21 % |
| skyline3, 1280x720 | .83 | .15 | 66 | .04 % |

GL errors 0, draw counts unchanged. The differences I looked at (`new-pc-alley1-compare.png`, last panel x8) are faint tints in the grill's blurred reflection.

**The rungs** (cost against today's top; three phone scenes, one 1920x969 scene):

| rung | scene px per CSS px, phone / PC | lamps large / small object | reflection | depth of field | edge smoothing asked | cost phone | cost PC |
|---|---|---|---|---|---|---|---|
| 0 | 1.60 / 1.00 | 8 / 5 | 1/2 | on | 4x | .83-.85 | .75 |
| 1 | 1.44 / .90 | 8 / 4 | 1/2 | on | 4x | .71-.74 | .65 |
| 2 | 1.28 / .80 | 6 / 4 | 1/3 | on | 4x | .61 | .51 |
| 3 | 1.28 / .80 | 6 / 3 | 1/3 | off | 2x | .56-.62 | .48 |
| 4 | 1.15 / .72 | 5 / 3 | 1/3 | off | 2x | .48-.50 | .41 |

Two things to know about rungs 3 and 4:
- **2x edge smoothing could not be judged here**: this GPU gives 4 samples when asked for 2. My pictures of rungs 3 and 4 therefore flatter them a little. If edges look rough on a real device, set `ms: 4`.
- Without depth of field the wet wall behind the guests is sharper and shows harder edges (visible side by side in both sheets). It saves only 2-3 % here. It is off because the depth copy it needs is reported as slow on Windows (SOURCED). Set `dof: 1` if you want the same look on every rung.

**Do not bother with:**
- Reflection every other frame: frame costs then alternate, which is uneven at exactly the moment the GPU is short (reasoned, not tested).
- Quarter-size reflection: shimmers with bright flecks. R11F bloom buffers: shift colours.
- Dropping reflection or depth of field before resolution: large visual loss for 12 % and 2 %.
- Rebuilding the marks more rarely: 2-4 microseconds per step.
- Fewer shadow reads: 6 / 5 / 4 instead of 8 save 1 / 2 / 4 %. The whole shadow map is 4 %, so a smaller one gains little speed (the other report has a better-looking 1024 one).
- A hard cap of 4-6 lamps for every object: saves 6-11 % in palace4, but a red lamp visibly disappears (up to 190 of 255). The patch caps small objects only.
- Sorting front to back: no gain here, the draw order already puts the venue last.
- A sixth rung: saved another 1-2 %.

## 5. The controller

**Idea.** Frame time alone cannot tell *why* a frame is late. Two cheap measurements can:
- **Listening:** draw nothing for 5 callbacks and time them. If the browser still calls every 33 ms, it is a cap, not us. Done at boot, venue start, first tap and tab return, and once before the first step down (83 ms at 60 Hz).
- **GPU clock:** `fenceSync` after every 12th drawn frame, polled through a `MessageChannel`. MEASURED against the true frame time: 225 / 242, 95 / 102, 52 / 50, 37 / 37 ms. If a browser does not answer, everything still works, it just has to try things out.

**Decision table.** Windows of 1.5 s; "goal" = 16.7 ms or the browser's own rhythm if that is slower; 33.3 ms in steady 30. The slowest 8 % of a window are treated as hitches and left out of the mean.

| What it sees | What it does |
|---|---|
| gap of more than 250 ms (tab away, dialog) | ignore, 1.5 s grace; four in a row count as a very slow machine |
| mean above 1.15 x goal or more than 15 % late frames (1.06 / 7 % if the GPU clock says it is near its limit, or just after a step) | "slow" window. One proves nothing; act on the second, or at once above 2 x goal |
| slow, and not listened in the last 45 s (8 min if it is the same trouble as last time) | listen first |
| callbacks come faster than thought | a cap was lifted: listen again |
| GPU busy for less than 35 % of the frame, or GPU + main thread fit the goal | not the GPU: **picture stays**. If frames are more than 30 % over the goal or more than 30 % late: steady 30 |
| late frames, but GPU below 60 % of the goal and the picture is not at its best | counts as clean, so the picture climbs |
| GPU too slow, and even the floor is predicted to miss 60 | steady 30 at once, on the best rung that fits 30 ms |
| GPU too slow otherwise | straight to the rung predicted to fit 90 % of the goal (at most 3 at a time, 2 without a clock) |
| still slow on the floor | steady 30, picture back up; if still slow then, accept |
| 5 s clean (10 s without a clock) and the next rung predicted at 88 % of the goal or less | up, over several rungs if the clock allows |
| worse within 9 s of going up | back down; that rung is blocked for 30 s, then x4 each time, up to 8 min |
| steady 30, 12 s clean, floor predicted at 75 % of 16.7 ms or less, main thread below 60 % | try 60 again (without a clock, or if the main thread was the brake: after 3 min, then x4) |
| screen faster than 60 Hz | phones: an even 60 (every 2nd callback at 120). PCs: full rate if they hold it, else an even half |

**Traces asked for, and more.** SIMULATED with `simq.js`: this very code in a closed loop with a model of screen, browser cap, GPU and main thread. Pixels per CSS pixel (phone top 1.60, PC top 1.00) and frame rate at the end; "no AA" = no edge smoothing. Without the savings of section 4, so this is the worst case.

| trace | today | new | new, no GPU clock |
|---|---|---|---|
| steady 60 (phone) | 1.60, 60 fps | 1.60, 60 fps | 1.60, 60 fps |
| steady 30 cap, phone (low power mode) | 0.39 no AA, 30 fps (last step at 10.2 s) | 1.60, 30 fps | 1.60, 30 fps |
| steady 30 cap, GPU busy 28 ms | 0.39 no AA, 30 fps (last step at 10.2 s) | 1.60, 30 fps | 1.60, 30 fps |
| 120 Hz phone, GPU 10 ms | 1.60, 100 fps, 20 % uneven | 1.60, 60 fps | 1.60, 60 fps |
| 120 Hz phone, GPU 21 ms | 1.28, 70 fps, 29 % uneven (last step at 2 s) | 1.28, 60 fps; 1 change, last at 4.6 s | 1.28, 60 fps; 3 changes, last at 28.7 s |
| GPU-bound at 24 fps, phone | 0.80, 60 fps (last step at 9.7 s) | 1.28, 30 fps; 1 change, last at 3.1 s | 1.28, 30 fps; 6 changes, last at 38.6 s |
| GPU-bound at 24 fps, PC | 0.72 no AA, 60 fps (last step at 8.5 s) | 0.80, 30 fps; 1 change, last at 3.1 s | 0.80, 30 fps; 5 changes, last at 33.3 s |
| one 33 ms hitch in 25 frames | 0.39 no AA, 58 fps (last step at 132.6 s) | 1.60, 58 fps | 1.60, 58 fps |
| one 100 ms hitch in 25 frames | 0.39 no AA, 50 fps (last step at 153 s) | 1.60, 50 fps | 1.60, 50 fps |
| slow start (8 s at 25 fps), then fine | 0.80, 60 fps (last step at 7.7 s) | 1.60, 60 fps | 1.60, 60 fps |
| slow start, GPU clock ramps up (8 s) | 1.00, 60 fps (last step at 4.3 s) | 1.60, 60 fps; 8 changes, last at 114.7 s | 1.60, 60 fps; 6 changes, last at 96 s |
| heat: GPU 13 ms, from 60 s on 22 ms | 1.28, 60 fps (last step at 63.5 s) | 1.28, 60 fps; 1 change, last at 64 s | 1.28, 60 fps; 5 changes, last at 213.9 s |
| heat that goes away again at 180 s | 1.28, 60 fps (last step at 62.8 s) | 1.60, 60 fps; 4 changes, last at 260.2 s | 1.60, 60 fps; 5 changes, last at 230.6 s |
| 144 Hz PC, GPU 5 ms | 1.00, 144 fps | 1.00, 144 fps | 1.00, 144 fps |
| 144 Hz PC, GPU 9 ms | 1.00, 111 fps, 30 % uneven | 1.00, 72 fps | 1.00, 72 fps |
| 144 Hz PC, GPU 26 ms | 0.80, 57 fps (last step at 1.7 s) | 0.80, 60 fps; 1 change, last at 4.6 s | 0.80, 57 fps; 3 changes, last at 48.3 s |
| PC drops one frame in 20 | 0.40 no AA, 57 fps, 5 % uneven (last step at 107.1 s) | 1.00, 57 fps, 5 % uneven | 1.00, 57 fps, 5 % uneven |
| PC, random 10 % drops, GPU 9 ms | 0.40 no AA, 54 fps, 11 % uneven (last step at 164.1 s) | 1.00, 55 fps, 9 % uneven | 1.00, 55 fps, 9 % uneven |
| tab in the background for 60 s | 1.60, 60 fps | 1.60, 60 fps | 1.60, 60 fps |
| tab away five times, slow second after each | 1.60, 60 fps | 1.60, 60 fps | 1.60, 60 fps |
| 60 Hz, 16/33 ms in turn (GPU 25 ms) | 1.28, 59 fps (last step at 2.5 s) | 1.28, 57 fps, 5 % uneven; 1 change, last at 4.6 s | 1.15, 60 fps; 4 changes, last at 29.4 s |
| 60 Hz, 16/33 ms in turn (main thread) | 0.39 no AA, 40 fps, 100 % uneven (last step at 15.3 s) | 1.60, 30 fps; 1 change, last at 4.6 s | 1.60, 30 fps; 6 changes, last at 46.4 s |
| lockstep browser, GPU 19 ms | 0.80, 60 fps (last step at 1.7 s) | 0.80, 60 fps; 1 change, last at 3.1 s | 0.80, 60 fps; 4 changes, last at 68.9 s |
| framed page: 30 until first tap at 20 s, then 60 | 0.39 no AA, 60 fps (last step at 10.2 s) | 1.60, 60 fps | 1.60, 60 fps |
| same, GPU 24 ms | 0.39 no AA, 60 fps (last step at 10.2 s) | 1.28, 60 fps; 1 change, last at 23.3 s | 1.28, 57 fps, 5 % uneven; 3 changes, last at 56.6 s |
| battery saver starts at 60 s (30 cap), PC | 0.40 no AA, 30 fps (last step at 70.2 s) | 1.00, 30 fps | 1.00, 30 fps |
| battery saver on and off, PC | 0.40 no AA, 60 fps (last step at 70.2 s) | 1.00, 60 fps | 1.00, 60 fps |
| main thread 24 ms, GPU 9 ms (slow phone CPU) | 0.39 no AA, 30 fps (last step at 10.2 s) | 1.60, 30 fps; 1 change, last at 3.1 s | 1.60, 30 fps; 7 changes, last at 73.1 s |
| old integrated GPU, 1080p, 70 ms | 0.58 no AA, 60 fps (last step at 15.3 s) | 0.72, 26 fps, 31 % uneven; 2 changes, last at 5.4 s | 0.72, 26 fps, 30 % uneven; 5 changes, last at 50.3 s |
| very slow, 240 ms | 0.40 no AA, 32 fps, 13 % uneven (last step at 47.9 s) | 0.72, 8 fps; 1 change, last at 12.6 s | 0.72, 8 fps; 3 changes, last at 15.6 s |
| software rendering, 1500 ms | 0.80, 1 fps (last step at 77 s) | 0.72, 1 fps; 3 changes, last at 19.9 s | 0.72, 1 fps; 3 changes, last at 21.8 s |

**600 made-up devices** (GPU 4-60 ms, wobbling load, random hitches, caps, heat), 4 minutes each:

| | today | new | new, no GPU clock | new, wrong price table |
|---|---|---|---|---|
| end without edge smoothing | 45 % | 0 % | 0 % | 0 % |
| lowest resolution share | .24 | .72 | .72 | .72 |
| frame rate, median / worst 5 % | 60 / 30 | 55 / 26 | 55 / 26 | 55 / 25 |
| quality changes, median / 90 % | 2 / 6 | 1 / 5 | 5 / 11 | 1 / 5 |
| still changing more than twice in the last minute | 1.3 % | 3.2 % | 13 % | 5.2 % |

"Wrong price table": every device's true rung prices differ from mine (exponent .6 to 1.4). The prices come from this software GPU, so this column matters.

**Live, in the page's real loop** (slow GPU here, tiny window; MEASURED):
- Emulated browser cap, started at the top (`e2e.js`, experiment page with this controller): 24 s, no change, still at the top. The present rule steps down in the same test.
- Same cap on the final page: its boot test put this slow GPU on the floor. It tried the top after 34-42 s; in the runs that went on long enough it came back 8 s later because frames had become 6 % slower. A clean climb is therefore only SIMULATED (a fast phone or PC that starts on the floor is back at the top after 7.6 s).
- GPU really too slow: floor and steady 30, no errors. The present rule in the same test: 72x122 without edge smoothing after 24 s.

**Hook-up** (`newsrc/99_main.js`). The rules keep running at 120 steps a second in every callback; only drawing is skipped. Input is therefore judged as often as before, it is only shown up to 17 ms later in steady 30.

```js
// loop: t0 = performance.now(), raw = now - last (rAF time stamps)
const show = TF.gl.tick(raw, !G.paused); seen = Math.min(.25, seen + real);
/* ... rules as before ... */
if (!show) return; visual(seen); seen = 0; TF.gl.tock(performance.now() - t0);
// boot, behind the loading screen:  TF.gl.autoStart(TF.gl.bench(() => visual(1 / 60)));
// TF.play, first pointerdown/keydown, tab visible again:  TF.gl.check();
```

`TF.gl.auto` holds the last window's numbers (handy for the "Graphics info" line in `notes/gfx-precision.md`, which reads `R.dts` from its own rule), and `TF.emit('quality', { rung, steady30, why })` fires on every change.

**If you prefer more frames to an even 30:** delete the two lines in `down()` that return `steady(true, ...)`. I would not. SIMULATED with the savings included: a 42 ms GPU holds 58 fps on the floor either way, but a 50 ms one then runs at 49 fps with 23 % uneven frames and a 60 ms one at 40 fps with every frame uneven; browsers that wait for each frame fall to 30 anyway.

**Source** (`tools/study/perf/autoq.js`, no DOM, no WebGL):

```js
/* AUTO QUALITY for phones and computers. Pure logic: no DOM and no GL in here, so it can be tested on frame-time traces (simq.js) and dropped into 20_gl.js as it is.

   const Q = AutoQuality({ cost: [1, .86, .74, .67, .57, .54], set: (rung, steady30, why) => {...} });
   cost[i]        price of rung i against rung 0 (0 = best picture, last = the sharp floor)
   Q.tick(dt, on) once per requestAnimationFrame. dt = ms since the last callback (rAF timestamps). Returns true when this callback should draw. on = false in menus and while paused
   Q.done(ms)     after a drawn frame: main-thread time of the frame
   Q.gpu(ms)      optional: from "all commands sent" to "GPU finished" (fenceSync), a few times a second. Without it everything still works, it only has to try things out
   Q.check()      "nobody is looking": boot, new venue, first tap, tab came back. Listens to the browser's own rhythm for 5 callbacks without drawing */
const AutoQuality = o => {
  const GOAL = 1000 / 60, WIN = 1500, cost = o.cost, last = cost.length - 1, set = o.set || (() => { });
  let r = o.start || 0, pace = 1, cad = 0, free = !!o.free;       // rung; 1 = full rate, 2 = steady 30; the browser's own rhythm in ms; free = may draw faster than 60 on fast screens
  let T = 0, hold = 1500, since = 0, a = [], raw = [], span = 0, bad = 0, good = 0, cs = 0, cn = 0, gs = [];
  let gaps = 0, blank = 0, heard = [], sure = -1e9, up = null, watch = false, back60 = 0, wait60 = 180e3, r30 = -1, other = false, peak = 0, asked = 0;      // peak = the heaviest load of the last minute or so, in ms at rung 0
  const tryAt = cost.map(() => 0), wait = cost.map(() => 30e3);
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
    const late = a.filter(x => x > 1.5 * lim).length / n, q = raw.sort((x, y) => x - y)[raw.length * .2 | 0], c = cn ? cs / cn : 0, g = gs.length > 2 ? mid(gs) : 0, w = span;
    if (!cad || q < .8 * cad) { fresh(0); blank = 5; heard = []; return; }                              // callbacks come faster than we thought: a cap was lifted, listen again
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
    if (pace === 2 && cad < 25 && good > 12e3 && (T > back60 || (g && !other)) && (!g || (fits(last, .75 * GOAL) && c < .6 * GOAL))) { watch = true; sure = T; r30 = r; return to(g ? best(.85 * GOAL) : last, 1, 'try 60 again'); }
    if (r > 0 && good > (g ? 5e3 : 10e3)) { let i = r - 1; if (T < tryAt[i] || !fits(i, .88 * lim)) return; while (g && i > 0 && T > tryAt[i - 1] && fits(i - 1, .85 * lim)) i--; up = { from: r, to: i, t: T, late, mean }; to(i, pace, 'room to spare: up'); }
  };

  const Q = {
    why: '', get rung() { return r; }, get steady30() { return pace === 2; }, get rhythm() { return cad; }, get goal() { return Math.max(GOAL, want()); },
    tick(dt, on = true) {
      T += dt; gaps = dt > 250 ? gaps + 1 : 0; if (gaps && gaps < 4) { fresh(1500); since = 0; blank = 0; bad = 0; return true; }      // tab was away, dialog, breakpoint; four in a row are no accident but a very slow machine
      if (blank) { heard.push(dt); if (--blank) return false; cad = mid(heard.slice(-3)); sure = T; if (cad > 25 && pace === 2) pace = 1; since = 0; fresh(200); return true; }
      raw.push(dt); since += dt; const gap = pace === 2 ? 2 * GOAL : cad * div(); if (cad && since < gap - .4 * cad) return false;                              // even pacing
      const f = since; since = 0; if (hold > 0) { hold -= f; raw = []; return true; } if (!on) { fresh(0); return true; }
      a.push(f); span += f; if (span > WIN && (a.length > 20 || span > 2 * WIN)) judge(); return true; },
    done(ms) { cs += ms; cn++; }, gpu(ms) { if (hold > 0) return; gs.push(ms); if (gs.length > 9) gs.shift(); },
    check() { if (!blank) { blank = 5; heard = []; } }
  };
  return Q;
};
```

## 6. Taking it over

- `python3 tools/scratch/perf/mknew.py [folder]` rebuilds the patch from `src/` or another folder. Every replacement must match exactly once; it stops if a line has changed.
- `python3 tools/scratch/perf/mkmerge.py` builds the merged version.
- **Only 8 places collide with `gfx-precision`**, settled in `mkmerge.py`: shadow reads (theirs, but 1 read in the reflection), three `pow` lines (mine, same protection), sample count (both), colour read in the last pass (both), depth resolve (same idea), and the quality rule (**use one: mine**; theirs has no GPU clock, no steady 30 and shows a short blurry dip when it probes). After a lost context my buffer and fence must be reset too (`ubo = null; fen = null;`, done).
- MEASURED: merged against their full set alone: the same small differences as in section 4 (mean .75 / .26 / .46), time .84 / .87 / .90, no GL or script errors through title, all four quality settings, play, pause, turning the phone and resizing. After a lost and restored context the picture is complete again.

## 7. Not confirmed

- **No real phone, no real PC GPU, no Safari, no Firefox.** All GPU savings are ratios from a software GPU. Real ones will differ, most for rows 5, 6 and 11.
- Row 11 may cost instead of gain: with drawing stubbed, the call itself took 1.3-1.4 ms in the GPU process here (cause unknown). If a phone shows no gain, remove the two calls.
- 2x edge smoothing (section 4). The owner's own cause: section 3 shows it is easy, not that it happened.
- If the published page runs inside a frame from another site, iPhones hold it at 30 fps until the first tap (SOURCED), and the title alone reaches the bottom in 10 s. Check with `self !== top`.
- Tested with the bot at chosen moments and short live runs, not a full play-through.
- Not done, small: reuse of the other arrays (2.2), uploading a venue's geometry and textures before the curtain opens (2.6).

## 8. Files

In `tools/study/perf/`: `autoq.js` controller; `simq.js [all|gpu|drops]`, `simmc.js [wrong]` simulations with saved output in `out-sim-*.txt`; `mknew.py`, `mkmerge.py`; `newdiff.js` picture and time against the live page; `newcost.js` rung prices; `newab.js`, `uboab.js` paired main-thread tests; `newlive.js`, `e2e.js` controller in the real loop; `newuse.js` ordinary use; `lost.js` lost context; `inval.js` row 11; `jstime.js`, `trace.js`, `domtrace.js`, `alloc.js`, `draws.js`, `frag.js`, `ablate.js`, `load.js`, `firstuse.js` the numbers of section 2.
Pictures in `shots/perf/`: `sheet-new-phone.png` (live top, rungs 0, 2, 4, live bottom), `sheet-new-pc.png`, `new-pc-alley1-compare.png`, `sheet-palace4-variants.png`, `crop-palace4-refl.png`.

## 9. Sources (read 2026-12-29)

- 30 fps rules in Safari: [AnimationFrameRate.cpp](https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebCore/platform/graphics/AnimationFrameRate.cpp), [AnimationFrameRate.h](https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebCore/platform/graphics/AnimationFrameRate.h) (Low Power Mode, cross-origin frame without a touch, idle, heat)
- Chrome's Energy Saver at 30 Hz: `battery_saver_mode_manager.cc` in the Chromium source
- Throttling and device classes: [Lighthouse, throttling.md](https://raw.githubusercontent.com/GoogleChrome/lighthouse/main/docs/throttling.md)
- Peak speed: [UHD 630](https://www.cpu-monkey.com/en/igpu-intel_uhd_graphics_630), [Iris Xe 96 EU](https://www.techpowerup.com/gpu-specs/iris-xe-graphics-96eu-mobile.c3881) (search results only)
- Row 11: [MDN, invalidateFramebuffer](https://developer.mozilla.org/docs/Web/API/WebGL2RenderingContext/invalidateFramebuffer), [ANGLE](https://chromium.googlesource.com/angle/angle/+/refs/heads/chromium/6385), [slow depth copy on Direct3D 11](https://groups.google.com/g/webgl-dev-list/c/iwIYWPPJwoQ) (search results only)
- Not reachable from the test machine, not read: bugs.webkit.org, developer.chrome.com, motion.dev, registry.khronos.org
