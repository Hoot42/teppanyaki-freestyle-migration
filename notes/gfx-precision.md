# gfx-precision: what a real GPU does differently, and what it does to the picture
Dec 29 2026. Read-only on src/ and orig/ (rebuild from src/ is still byte-identical to orig/index.html). Nothing committed or published.
Labels: **MEASURED** = run here (software renderer, 32-bit maths everywhere). **SOURCED** = read in browser source or on the web, 2026-12-29. **INFERRED** = my conclusion about real devices, not seen on one.

## 1. In short
1. **16-bit precision is NOT the cause of the splotches.** The lowp depth read is real on Android but I could not see it in any photo (section 3).
2. **The automatic quality rule is the big one, and it is worse than it first looked.** Safari holds an embedded page at 30 fps until the first touch, so the title screen alone shrinks the picture to 154x263 in 10 s. It never comes back, and **choosing "High" by hand does not bring it back either** (343x584 instead of 624x1062 on the phone; 704x396 instead of 1280x720 on the PC). Only a reload does.
3. Flaws that every device has, PC included: sparkling magenta/yellow/white dots along the spatula and knife ribbons, the blade's engraving breaking into red and blue dots, the shirt moire, noisy shadow edges. All fixed and tested here.
4. Hidden traps that this renderer cannot show: powers of slightly negative numbers (NaN, then glow blotches), no recovery after the browser takes the graphics context away, a slow and crash-prone path in Safari, 621 MB of picture memory on a 4K monitor.

Full set of changes, tested together: `tools/scratch/gfx-precision/newsrc/` (6 changed files, 70 lines). See section 7 to apply.

## 2. Ranked: what is real and how visible

| # | Effect | Devices | Visible? | Basis | Fix (flag) |
|---|---|---|---|---|---|
| 1 | Quality rule mistakes a 30 fps cap for a slow GPU, only goes down | iPhone embedded page; any phone or PC at 30 fps | **Very**: 154x263 stretched over 1170x1992 | measured (rule), sourced (Safari, Chrome) | `gov` |
| 2 | "High" by hand is still multiplied by the shrunken scale | all | **Very** | measured | `gov` |
| 3 | Sub-pixel patterns with no fade: blade engraving, knit shirt; random-turned shadow taps | all, every setting | Yes, on the tool in the player's hand | measured, seen | `crest` `knit` `pcf` |
| 4 | Ribbon trails write negative light at 4x edge smoothing | all with MSAA (levels 1, 2) | Small: 1-9 flickering coloured pixels next to the tool | measured, seen | `trail` |
| 5 | pow(negative) = NaN on real GPUs, spread by the glow | phones; Windows PCs mostly safe | White blotch ~15 px, or a black hole over about a third of the screen | emulated here, inferred for phones | `nan` |
| 6 | Context lost = dead canvas for good | phones after switching apps | Total | measured | `ctx` |
| 7 | `flat` shader inputs: slow path, past context losses in Safari | iPhone, iPad, Mac | Speed / crash | sourced | `flat` |
| 8 | No ceiling on pixels: 4K at 150% = 621 MB | PC | Slow, then rule 1 | measured | `cap` |
| 9 | MSAA count taken from MAX_SAMPLES; black picture if RGBA16F is refused | rare | Total | measured (emulated) | `msaa` |
| 10 | Depth read at 16 bit | Android (Mali certain, Adreno probable); not Apple, not PC | **No** | emulated here | `prec` (one word) |
| 11 | No float colour targets | ~0.04-0.16% of devices | Glow nearly gone, orange/red bulbs go yellow-white; not darker, not broken | emulated here | none needed |

## 3. Precision (the original question): real, but invisible
FIN reads the 24-bit depth through a sampler with the default lowp (`20_gl.js:180`). It is the only depth read; every other lowp sampler reads RGBA8 or RGBA16F, which 16 bit holds exactly.

Depth step of a 16-bit read (near .1, far 60; MEASURED by enumerating half floats):

| distance | 5 | 8 | 10 | 14 | 25 | 40 |
|---|---|---|---|---|---|---|
| step, world units | .12 | .32 | .49 | .99 | 2.94 | 7.2 |

In the alley that makes the blur strength jump by about .10 per step.

MEASURED photos upright, before/after, mean and max change in levels of 255: alley3 .03/14, harbor4 .01/9, bamboo2 .05/12, palace4 .00/8; at most 0.2% of pixels change by more than 2. For scale, switching depth of field off changes 20/15/25/1% of pixels by more than 2. I looked at the pairs: no difference by eye (`shots/gfx-precision/depth16-sheet-alley.png`).

Whole classes at 16 bit (`class16-sheet.png`): all colour, reflection and picture reads mean .02-.05; world position mean .09, max 17; both invisible. Hashes at 16 bit: the film grain turns into a constant offset (mean 3.7). The shaders declare highp float, so that is not hit on any WebGL2 phone.

Hashes at 32 bit: `hash21(gl_FragCoord.xy)` repeats every 50x100 pixels (autocorrelation 1.000). The fraction of y*456.21 has steps of 1/64 at y=531, 1/32 at 1062, 1/16 at 2160, 1/8 at 3000; at 16 bit it has none and overflows above y=143. A proper hash changes the picture by a mean of .02, so the hash is **not** what makes the shadows noisy; the random turn itself is.

No mediump or lowp anywhere else; no gl_FragCoord in any pattern body. Reversed-edge smoothstep is used everywhere: undefined in the spec, works on every implementation I know of (from memory).

Fix, one word: `uniform sampler2D uA,uB,uC;uniform highp sampler2D uD;` Picture here is pixel-identical.

## 4. The effects that matter

### 4.1 Quality rule (`20_gl.js:260`, `:262`, `99_main.js:15`)
MEASURED in a real cross-origin iframe with Safari's rule played on requestAnimationFrame (`raf30-frame.js`; drawing stubbed so this machine's speed does not count):

| seconds | 0 | 1.8 | 3.4 | 5.2 | 6.9 | 8.7 | 10.2 | first touch 12.2 | 14.1 |
|---|---|---|---|---|---|---|---|---|---|
| live page | 624x1062 | 499x850 | 390x664 | 312x531 | 281x478 | 225x382 | **154x263** | 60 fps again | **154x263** |
| new rule | 624x1062 | = | = | = | = | = | = | 60 fps | 624x1062 |

("=" means unchanged. In the new rule's run the first touch came at 7.1 s and I watched to 11.2 s.)

By hand after the rule has bottomed out (`highbug.js`): phone High 343x584, Medium 215x365, Auto 154x263; PC High 704x396, Medium 704x396, Auto 507x285. Cause: `* (R.forceScale || R.scale)` in R.resize applies the automatic scale to every setting.

SOURCED: WebKit adds the half-speed reason `NonInteractedCrossOriginFrame` on the first requestAnimationFrame of a cross-origin frame and removes it on the first user gesture in that document; Low Power Mode, "visually idle" and heavy heat are further half-speed reasons. Present in every branch I checked, 7614 to 7624 and main (roughly Safari 16 to 26; branch-to-version mapping from memory).
INFERRED: on an iPhone, waiting ~10 s on the title screen is enough to get the "really splotchy" picture for the whole visit.

New rule (`snippet-govern.js`, 19 lines, replaces line 262): waits for the first touch or key; judges by the median of 40 frames, so hitches do not count; before giving anything up it looks once at the smallest picture for ~0.6 s, and if the pace does not improve by 15% the cap is somebody else's and the good picture stays; climbs back after 10, 20, 40 s; skips rungs that are not really smaller; floor .72 instead of .40. R.resize: `(R.forceScale || (q === 'auto' ? R.scale : 1))`, and choosing Auto again restarts from the top.

MEASURED in simulation, 60 s, pixels per CSS pixel (`govern-sim.js`):

| device | today | new |
|---|---|---|
| fast phone, Low Power Mode | .40 | 1.60 |
| fast phone, one hitch every 25 frames | 1.00 | 1.60 |
| middling phone (24 ms at top) | 1.00 | 1.00 |
| slow phone (45 ms at top) | .80 | .80 |
| very slow phone (200 ms at top) | .40, 60 fps | .72, 30 fps |
| PC, Energy Saver 30 fps | .40 | 1.00 |
| PC, weak graphics (28 ms at top) | .72 | .72 |
| PC, processor-bound at 40 fps | .40 | 1.00 |

Also played in the page's own loop, embedded, with Low Power Mode: one 0.7 s dip two seconds after the first touch, then full size for good. **Cost:** that one dip is visible. Hide it behind the shift's opening card if you can.

### 4.2 Flaws baked into every setting
- **Blade engraving** (`53_chef.js:88`). Lines are kept until they are about 1 pixel wide and bent as bumps, so they catch the lanterns as loose red and blue dots: `spatula-crop2.png`, left live, right fixed. Fix: `smoothstep(.07,.22,` -> `smoothstep(.03,.10,`. The dotted "stitching" on the blade's slanted edges remains; that is edge smoothing before tone mapping (gfx-look's subject).
- **Knit shirt** (`51_guests.js:87`), pattern period 1.4-1.8 px. Fix: `vec2 fw=fwidth(g);h=mix(abs(fract(g.x+abs(fract(g.y)-.5)*.6)-.5)*1.6,.4,smoothstep(.25,.6,max(fw.x,fw.y)));`. Moire gone (`q-crops.png`).
- **Shadow edges** (`20_gl.js:77`, `:253`). 9 fixed bilinear reads on a 1024 map instead of 8 randomly turned ones on 1536: clean edges, same softness, no acne seen in alley3 or bamboo2 (`r-crops.png`), 4.2 MB instead of 9.4. Code in `patch.py`, flag `pcf`.
- **Ribbon trails** (`20_gl.js:246`, TFr). With 4x MSAA a pixel's centre can lie outside a thin ribbon; `e` then runs past 1 and `1.-e*e` far below zero, so the ribbon writes negative light (-92 measured), which tone mapping turns into pure magenta, yellow, white. MEASURED: 20 of 40 frames in harbor4 upright (up to 4 px), 21 of 27 in alley3 on the PC (up to 9 px, part of them mild ones from vertex colours at silhouettes). `trail-crop.png`. Fix: `float a=clamp(vC.a,0.,1.)*max(0.,1.-e*e);` and `oC=vec4(max(c,0.)*s.alpha,s.alpha);` -> 0 in every frame.
- At the top setting the grill's reflection is a field of large boxy blobs on every device (`grill-crop.png`; half-size mirror with box-filtered mips, `20_gl.js:76`, `:295`). A device-independent candidate for the word "splotchy"; left to gfx-look.

### 4.3 pow() of a negative number
GLSL leaves pow(x<0, y) undefined. This renderer ignores the sign, so it never shows here. Real GPUs commonly compute exp2(y*log2(x)) = NaN. `1.-vh` and `1.-nv` dip just below 0 when a normalised dot product rounds above 1.

EMULATED here on the live page (any negative base = NaN, `nan1.js`):

| | rounding exact | normalize 1 ulp high |
|---|---|---|
| iphoneP alley3 | 4 of 24 frames | **40 of 40** (2-7 px) |
| iphoneP palace4 | 13 of 40 | - |
| iphoneL alley3 | 13 of 40 | - |
| desk alley3 | 1 of 35 | 34 of 34 |
| harbor4, bamboo2 | 0 of 40 | - |

Always the same screen spots, where the view lines up with the fixed fill light (`:94`): upright 94% across, 54% down. One such pixel becomes a ~15 px white glow with a black dot, or, if min() lets it through, a black hole ~55% x 60% of the screen (`nan-sheet.png`). If a compiler does not fold exponent 2 either, a freckled guest becomes a white glare and guests lose their lips (`strict-sheet.png`, `strict-faces.png`). The owner has not described that, so it is probably folded on their phone (INFERRED).
Windows: ANGLE's Direct3D 11 back end expands integer powers, and with those safe plus MSAA the count is 0 in five of six runs. So NaN does **not** explain the PC.

Fix (`nan`): multiplications instead of pow for 2, 3, 4, 5; `max(0.,base)` for the rest. Lines `20_gl.js:78-101`, `50_set.js:36,56,112,124,125`, `51_guests.js:32,46`, `52_food.js:169,225`, `70_tricks.js:43`; DOWN `c=clamp(c,0.,40.)`; FIN `max(texture(uA,p).rgb,0.)`. Picture unchanged (mean .00), survey 0 of 40. Do not guard with isnan(): it makes ANGLE Metal switch that program out of fast maths, and min/max may not drop NaN. Clamp the base.

### 4.4 Context loss (`20_gl.js:256`)
MEASURED: lose + restore on the live page = solid dark canvas for good, GL error 1282. Nobody listens to 'gllost'. With `ctx` the picture is back 0.7 s after restore, no errors (`ctx-sheet.png`). Still to add: pause the shift on 'gllost', resume on 'glback', and after ~3 s without a restore show "Tap to reload".

### 4.5 `flat` inputs in Safari (marks `:208/:211`, particles `:225/:228`)
SOURCED: for any draw with a flat input ANGLE's Metal back end first runs a compute step to rebuild the index buffer (all branches 7614-main; 7614 also breaks the render pass each time). WebKit bugs 246335, 251506 (very slow), 268071 (context lost, closed Aug 2024 for iOS 18), 286297/289601 (2025, iOS 18 context losses, cured by the provoking-vertex extension). Read as search snippets; the site itself is blocked here.
All four corners carry the same values, so `flat` buys nothing. Fix: drop the word in 6 places and use `floor(vA.w/2.+.001)` in MF. MEASURED: max change 1 level.

### 4.6 Memory and size
69 bytes per pixel at levels 1-2, plus the shadow map and ~16 B/px of canvas buffers.

| screen | canvas at top | share of native (linear) | total | with `cap` |
|---|---|---|---|---|
| iPhone 14 upright / sideways | 624x1062 / 1200x544 | **53%** | 63 / 62 MB | same |
| iPhone SE | 600x885 | 80% | 52 MB | same |
| Pixel 7 | 659x1342 | 61% | 81 MB | same |
| Galaxy S8 | 576x1184 | 53% | 64 MB | same |
| iPad Mini | 1229x1526 | 80% | 161 MB | same |
| 1080p at 125% / 150% | 1920x913 / 1920x890 | 100% | 151 / 148 MB | same |
| 1440p at 100% | 2560x1313 | 100% | 281 MB | same |
| 4K at 150% | 3840x1965 | 100% | **621 MB** | 2578x1319, 285 MB |
| 4K at 200% | 3072x1520 | 80% | 387 MB | 2608x1304, 285 MB |
| 1080p, browser zoom 90% | 2133x1014, shrunk to 1920 | - | 192 MB | 1920x913, 151 MB |

Even untouched, the top setting is only half sharp on a DPR 3 phone. With a rule that can recover, starting at 2.0-2.2 px per CSS px is affordable in memory (iPhone 14 about 93-111 MB, computed); speed is the question of `perf.md`.
Optional: R11F_G11F_B10F for the 4x buffer, its resolve and the mirror: 69 -> 48 B/px, but .6-.7 levels darker on average (`r11-crops.png`, flag `r11b`).

### 4.7 Float targets and MSAA
- RGBA16F multisampling refused (emulated): live page **completely black** (`msaa-fail-sheet.png`); with `msaa` it falls back to no edge smoothing. The spec allows fewer samples for RGBA16F than MAX_SAMPLES, even zero. I found no common phone that does this.
- getExtension returning null (RGBA8 everywhere): no errors; see table row 11 (`nofloat-sheet.png`, `nofloat-dark.png`).
- Legal as written: depth blit between equal formats, generateMipmap on RGBA16F with the extension, TEXTURE_COMPARE with LINEAR (how the four results are blended is up to the GPU).

## 5. Phones: worth doing now, in order
1. `gov` (rule + manual setting). 2. `nan` + `trail` + `prec` (shader text only, no visible change except the dots). 3. `flat`. 4. `ctx` plus pause and "Tap to reload". 5. `crest` + `knit` + `pcf`. 6. `cap` + `msaa`. 7. `inval`: `depth:false, stencil:false` for the canvas, invalidate the 4x buffer after the resolve, resolve depth only when depth of field is on; pixel-identical, saves memory traffic on tile GPUs (INFERRED).
8. **"Graphics info" in Options** (`snippet-gfxinfo.js`, `TF.gfxInfo()`, tested; needs R.dts from `gov`). One screenshot from the owner's phone and PC answers what we cannot see: GPU name, screen and picture size, level, frame rate, sample counts, whether pow() gives NaN there, 16- or 24-bit depth. Caught the emulated phone correctly.

## 6. The PC
- No precision problem: desktop GPUs run everything at 32 bit. 125%/150% scaling renders 1:1; zoom below 100% is slightly soft (fixed by `cap`).
- 30 fps caps feed the same rule: Chrome's Energy Saver throttles all frames to 30 Hz (automatic at 20% battery, SOURCED). A 30 Hz screen (4K over old HDMI) does the same (INFERRED).
- Chrome on Windows ignores powerPreference; a laptop normally runs the game on its built-in graphics (SOURCED from a WebGPU page; current WebGL state unconfirmed). 4x RGBA16F at full size is a lot for those (INFERRED).
- Hardware acceleration off: MEASURED here, which is exactly that case (4 shared cores): 1031 ms per frame at the top, 142 ms at the very bottom. Unplayable at any setting, so tell the player: renderer name matching /swiftshader|llvmpipe|softpipe|basic render|software/i -> "Your browser is drawing without the graphics card. Turn on graphics acceleration in its System settings."

## 7. Applying and re-running
All in `tools/study/gfx-precision/`. Any subset combines: `python3 patch.py out/x.html nan,trail,prec,msaa,inval,ctx,pcf,knit,crest,flat,gov,cap` builds a page from src/ without touching it; it stops if a line it expects has changed. `OUTSRC=folder` also writes the changed source files (done: `newsrc/`).
MEASURED for the full set: no GL, shader or page errors in alley3, harbor4, bamboo2, palace4 and skyline2; mean change .02-.08 levels; the odd-coloured pixels of the live page are gone; negative light 0 of 16 frames, NaN 0 of 40 (alley3). I compared harbor, bamboo, palace and skyline by eye: nothing lost (`rec-sheet1.png`, `rec-sheet2.png`, live left, new right). All of this at one moment per venue with the bot playing, not a full play-through.
Tools: `cmp.js` same moment from several builds, `diff.py`, `nan1.js`/`nan2.js`, `wild.js` finds bad pixels and the draw that made them, `raf30-frame.js`, `govern-sim.js`, `highbug.js`, `ctx.js`, `mem.js`, `emu.js`.
Traps: headless devicePixelContentBoxSize returns CSS pixels, so mem.js's "real pixels" and "linear" columns are wrong when DPR is not 1. `centroid` on all surface inputs is no clear win (plate rims cleaner, blade worse: `centroid-crops.png`).

## 8. Sources (all read 2026-12-29)
- WebKit, GitHub main and safari-7614..7624 branches: `Source/WebCore/platform/graphics/AnimationFrameRate.cpp`, `Source/WebCore/dom/Document.cpp`, `Source/WebCore/page/Page.cpp`; background: https://motion.dev/blog/when-browsers-throttle-requestanimationframe , https://popmotion.io/blog/20180104-when-ios-throttles-requestanimationframe
- Chromium `chrome/browser/performance_manager/user_tuning/battery_saver_mode_manager.cc`; https://developer.chrome.com/blog/memory-and-energy-saver-mode . Visible cross-origin iframes are not throttled: https://groups.google.com/a/chromium.org/g/blink-dev/c/_SRHebxivJs
- ANGLE main: `EmitMetal.cpp` (pow -> metal::powr, no half type), `mtl_utils.mm` (fast maths unless isnan/isinf), `renderer11_utils.cpp` (expandIntegerPowExpressions), `ProvokingVertexHelper.mm`; https://raw.githubusercontent.com/KhronosGroup/WebGL/main/extensions/WEBGL_provoking_vertex/extension.xml
- 16-bit: Arm engineer, "for all Mali GPUs lowp and mediump are the same - both are 16-bit": https://community.arm.com/support-forums/f/mobile-graphics-and-gaming-forum/49370/performance-implications-of-using-lowp-precision-qualifiers-on-varyings ; iOS depth thread https://discourse.threejs.org/t/depth-texture-issues-on-ios-devices/32286
- NaN plus glow elsewhere: https://issuetracker.unity3d.com/issues/android-urp-vulkan-nan-pixels-and-bloom-post-processing-generates-visual-artifacts (Mali-G76, Mali-T830, Adreno 640), https://discourse.threejs.org/t/bloom-produces-moving-black-patches/93028
- Float targets: EXT_color_buffer_float spec text; web3dsurvey snippet: 99.96% overall, Android 99.84%, iOS 100%. Sample-count rule: https://raw.githubusercontent.com/KhronosGroup/OpenGL-Refpages/main/es3/glRenderbufferStorageMultisample.xml
- Context loss on iOS after backgrounding: https://developer.apple.com/forums/thread/737042 . iOS canvas memory reports of 224/384/576 MB: https://developer.apple.com/forums/thread/687866 . Canvas area limit 16,777,216 px (pqina.nl).
- GPU choice on Windows: https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips . Software WebGL being phased out: https://groups.google.com/a/chromium.org/g/blink-dev/c/yhFguWS_3pM

## 9. Not confirmed
- Everything about the owner's own phone and PC. No real device was used.
- A 30 fps cap from Android Battery Saver in Chrome, or from Edge's efficiency mode: no source found for either.
- Whether Adreno returns lowp depth at 16 bit; whether Metal's compiler folds powr(x,2).
- An older snippet (WebKit bug 213344, 2020) says a touch did not always lift the 30 fps rule. The new quality rule handles that case too.
- Not reachable from the test machine, so read only as snippets or not at all: bugs.webkit.org, lists.webkit.org, registry.khronos.org, docs.imgtec.com, web3dsurvey.com.
