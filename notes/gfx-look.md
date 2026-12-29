# gfx-look: what makes the picture splotchy on a phone and rough on a computer

Dec 29 2026. For the lead engineer. `src/` and `orig/` are untouched (`tools/build.py` still gives a file identical to `orig/index.html`). Nothing committed or published.

Labels: **MEASURED** = run here, in an emulated browser on a software GPU (pictures right, speed only as ratios). **READ** = read in the code. **INFERRED** = my conclusion about real phones and PCs; none was used.

Paths: scripts in `tools/study/gfx-look/`, pictures in `shots/gfx-look/`.

## 1. In short

1. **Both devices share the main cause: the quality governor.** At its bottom step the visible error is 6.5 to 14 times that of the best step (phone 1.0-1.7 -> 8.2-13.5, PC 0.8-1.4 -> 8.7-10.8). It takes away the pixels, the grill's mirror and the edge smoothing. It also spreads the glow so wide that lamps lose their halo and the night sky turns grey.
2. **A PC is rough even at the best step it can get.** Clothes patterns finer than a pixel turn into dots (clothes 4.72 -> 1.84 when fixed), film grain covers everything, and the painted edges of the eyes are stair-stepped.
3. **White splotches are a separate bug, on both devices.** The light trail behind the tool (`20_gl.js:246`) computes light of up to 32 752 in single pixels when edge smoothing is on. The glow spreads one such pixel into a white ball up to 85 CSS px wide, for one frame. `gfx-precision.md` has the right fix but calls it small; I measured it in 3 of 22 finished phone frames and 2 of 6 PC frames of the harbor.
4. **The speed patch alone does not make the best PC picture better** (1.37 against 1.35 today). It needs the look patch below: 0.85.
5. **Ready to take: `tools/scratch/gfx-look/framed/`** = speed + precision + new camera + look, all four, tested together. Without the new camera: `merged/`. Both are full replacements for the `src/` files of the same names.

**Two things only the owner can decide.** The film grain is gone (it was a style choice, but it is the biggest source of shimmer on a PC). And the blade's engraving is now a clean drawn line instead of glinting dots.

## 2. The number I use

"Error" = difference in lightness to an ideal picture of the same frozen moment, after the blur of the human eye at normal viewing distance (`an.py`, column *vis*). Ideal = 16 to 32 pictures shifted by parts of a pixel and averaged, no grain. From comparing numbers with pictures, about 0.3 is just visible, 1 is plain, above 2 is ugly. That scale is my own reading, not a standard.

Two limits. Rendering at more pixels draws more of the steel's fine lines, so a part of the grill's error is a difference in look, not a fault. And grain changes every frame, so the eye averages some of it: a still overstates it, but it shows as shimmer (section 6c).

## 3. Result (MEASURED)

Whole picture / faces. "Now" = the live page. "Speed" = `perf/merged`. "+ look" = my patch on top.

| scene | now, best | now, bottom | speed, best | speed, lowest (.72) | + look, best | + look, .8 | + look, .72 | + look, lowest (.64) |
|---|---|---|---|---|---|---|---|---|
| PC 1280 harbor | 1.35 / 1.45 | 8.76 / 4.89 | 1.37 / 1.45 | 3.48 / 2.49 | **0.85 / 0.74** | 1.66 / 1.60 | 1.85 / 1.94 | **2.36 / 2.19** |
| PC 1280 palace | 1.21 / 1.39 | - | 1.27 / 1.39 | 2.90 / 2.40 | **0.95 / 0.88** | 1.66 / 1.61 | 1.92 / 1.91 | **2.28 / 2.28** |
| PC 1280 alley | 0.87 / 1.68 | - | 0.90 / 1.68 | 2.84 / 2.39 | **0.69 / 0.89** | 1.18 / 1.67 | 1.44 / 2.13 | **1.74 / 2.57** |
| PC 1280 bamboo | 0.93 / 1.87 | 9.27 / 6.45 | 1.08 / 1.88 | 2.55 / 2.96 | **0.91 / 1.21** | 1.39 / 2.07 | 1.56 / 2.63 | **1.78 / 3.16** |
| PC 1920 harbor | 1.10 / 1.14 | 8.73 / 4.59 | 1.13 / 1.14 | 2.83 / 2.14 | **0.75 / 0.73** | 1.31 / 1.23 | 1.71 / 1.51 | **1.88 / 1.81** |
| laptop 1.5x palace | 0.78 / 0.88 | 10.79 / 6.51 | 0.88 / 0.89 | 2.29 / 1.71 | **0.72 / 0.70** | 1.22 / 1.03 | 1.54 / 1.28 | **1.75 / 1.49** |
| iPhone 14 up harbor | 1.54 / 1.27 | 11.53 / 7.63 | 1.56 / 1.44 | 3.72 / 2.56 | **1.35 / 1.41** | 1.78 / 1.82 | 1.99 / 2.26 | **2.26 / 2.53** |
| iPhone 14 up alley | 1.21 / 1.17 | 9.29 / 9.34 | 1.20 / 0.97 | 2.87 / 3.27 | **1.16 / 0.88** | 1.26 / 1.33 | 1.58 / 1.53 | **1.66 / 1.81** |
| iPhone 14 up palace | 1.37 / 1.34 | 9.72 / 6.66 | 1.43 / 1.30 | 3.29 / 2.36 | **1.31 / 1.24** | 1.70 / 1.71 | 2.07 / 2.03 | **2.28 / 2.51** |
| iPhone 14 up bamboo | 0.98 / 1.79 | 8.19 / 10.22 | 1.01 / 1.71 | 2.55 / 3.53 | **0.96 / 1.76** | 1.29 / 2.50 | 1.47 / 3.10 | **1.56 / 3.61** |
| Pixel 7 up alley | 1.04 / 0.97 | 9.12 / 10.43 | 1.01 / 0.80 | 2.55 / 3.01 | **0.96 / 0.64** | 1.11 / 1.04 | 1.26 / 1.34 | **1.42 / 1.58** |
| iPhone 14 side harbor | 1.72 / 1.26 | 13.52 / 8.35 | 1.77 / 1.47 | 3.61 / 2.57 | **1.60 / 1.52** | 2.23 / 1.95 | 2.42 / 2.32 | **2.78 / 2.64** |

"Now, best" is 1.6 px per CSS px on a phone, the screen's own pixels on a PC. "Now, bottom" is 0.40 px ("-" = not photographed). The new lowest step has fewer pixels than the speed patch's lowest. The whole picture is still better in all 12 scenes, faces in 7 of 12 and slightly worse in the other 5.

At a phone's best step the harbor faces measure slightly worse than now (1.41 against 1.27). That comes from the speed patch, which stretches the picture twice, 1.6 -> 2 -> 3 px. A canvas at the phone's full 3 px gives 1.25 for about 10 % more time, but at 2x zoom I cannot see the difference (`ph-best-face.png`), so leave it.

Pictures: `new-lowest.png` (start here: phone and PC, ideal / now best / new lowest / now bottom), `ph-best-face.png`, `pc-merged.png`, `ph-merged.png`, `ph-merged-alley.png`, `pc-other-venues.png`.

**With the new camera** (whole picture; ideal made from the framing page itself, so no region map): `ph-framed.png`, `ph-framed-faces.png`.

| scene | 3 patches, best | + look, best | 3 patches, lowest (.72) | + look, lowest (.64) |
|---|---|---|---|---|
| iPhone 14 up harbor | 1.14 | 0.76 | 2.82 | 1.56 |
| iPhone 14 up alley | 0.69 | 0.57 | 2.70 | 1.64 |
| iPhone 14 side harbor | 1.23 | 0.76 | 3.24 | 1.96 |

## 4. Ranking: phone

First number = error now, second = after giving back or fixing only that one thing.

| # | contributor | measured | picture | fix |
|---|---|---|---|---|
| 1 | **Too few pixels** at the governor's low steps | bottom, faces: harbor 7.63 -> 1.35, palace 6.66 -> 1.58, Pixel alley 10.43 -> 2.05, sideways 8.35 -> 1.38. Whole: 11.53 -> 5.05, 9.72 -> 6.86, 9.12 -> 7.12, 13.52 -> 6.68 | `ph-alley-steps-face.png`, `ph-lowest-face.png` | never below 1.0 px per CSS px (section 7) |
| 2 | **Mirror switched off** at level 0 | bottom, grill: palace 14.84 -> 8.15, Pixel alley 15.81 -> 7.26. Alone at the best step: whole 1.37 -> 6.72, 1.04 -> 6.98, 1.72 -> 6.54 | `ph-alley-steps-grill.png` | mirror on at every step |
| 3 | **Glow spread too wide** when pixels drop (`20_gl.js:169`: the glow pictures are halvings of the render size, so at the bottom it is 4 times as wide and too faint). Lamps lose their halo, the night sky turns an even grey | bottom, background: harbor 13.00 -> 4.82, sideways 13.39 -> 6.73, Pixel 7.15 -> 4.78. Mean light around the harbor's lamps: ideal 118, bottom 88, glow size given back 109. Also at 1.0 px: whole 2.88 -> 2.05 | `ph-glow.png` | size the glow in CSS px |
| 4 | **White balls** from the tool's light trail, levels 2 and 1 | pixels brighter than 60 (real highlights stay under 66): 3 of 46 frames at 1.6 px, 5 of 46 at 1.0 px (harbor), 11 of 54 (alley, 1.0 px); after the fix 0 | `trail-blotch.png`, `ph-flash.png` | one line, section 5 |
| 5 | **Clothes patterns finer than a pixel** | clothes, best step: harbor 3.99 -> 1.87, palace 3.15 -> 1.62, sideways 3.81 -> 1.85; at 1.0 px 7.21 -> 3.10 | `ph-best-face.png`, `ph-gap.png` | average the pattern over the pixel |
| 6 | **No edge smoothing** at level 0 | edges 1.90 against 2.40 without (1.6 px), 3.03 against 3.94 (1.0 px) | `ph-harbor-give.png` | 4x at every step |
| 7 | **Film grain**, one dot per render pixel | whole 1.37 -> 1.33, 1.04 -> 0.99, 1.72 -> 1.68. Small in numbers, but at 1.0 px one dot covers 3x3 screen pixels and shows as blotches in dark areas | `ph-banding.png` | dither instead |

The bottom step is the sum of 1, 2, 3 and 6: no single one of them explains it. Restoring only edge smoothing at the bottom gives 11.11 of 11.53.

## 5. Ranking: computer

**First, the best a PC can get today** (level 2, 1 render pixel per screen pixel; harbor 1.35, palace 1.21, alley 0.87):

| # | contributor | measured | picture | fix |
|---|---|---|---|---|
| 1 | **Clothes patterns finer than a pixel**: wave print `51_guests.js:102`, knit `:92`, stripes `:95`, pinstripe `:96` | clothes, with the whole look patch: harbor 4.72 -> 1.84, palace 3.81 -> 1.52, 1920 harbor 3.64 -> 1.73, 1.5x laptop 2.35 -> 1.14. Taking only this fix out of the harbor recipe: clothes 1.68 -> 4.69, whole 0.79 -> 1.21 | `pc-cloth-harbor.png`, `pc-cloth-palace.png`, `pc-stripes.png` | average over the pixel |
| 2 | **Film grain** `20_gl.js:193` | grill 0.81 -> 0.61, 0.65 -> 0.40, 0.66 -> 0.42; background 0.72 -> 0.53. Pixels jumping by more than 8 steps from one frame to the next: 1.86 % -> 0.88 % | `pc-specks.png`, `z-face.png` | `.035` -> dither `.0039` |
| 3 | **Painted eye edges** narrower than a pixel `51_guests.js:58-74` | faces, with and without the fix in the recipe: 0.74 / 1.37 harbor, 0.89 / 1.62 alley, 0.88 / 1.32 palace | `pc-eyes.png` | edge at least a pixel wide |
| 4 | **White balls and coloured pixels** from the light trail `20_gl.js:246` | 10 of 46 frames hold a pixel brighter than 60 | `trail-blotch.png`, `pc-msaa-blotch.png` | one line, below |
| 5 | **Normals and colours read outside the triangle** `20_gl.js:47,64` | edges 2.39 -> 2.21, stray bright dots in one harbor frame 12 -> 3 (with the other fixes) | `pc-centroid.png` | `centroid` |
| 6 | **Blade engraving, metal buttons**: bumps finer than a pixel turn into glints `53_chef.js:88,90`, `51_guests.js:108` | small areas, seen in pictures | `pc-blade2.png` | bump fades out, drawn line stays |

**Then the governor**, which outweighs all of the above once it steps down: 1280 harbor 8.76, bamboo 9.27, 1920 harbor 8.73, 1.5x laptop 10.79. Giving back one thing at 8.76: mirror 5.80, pixels 7.45, glow size 8.29, no grain 8.74.

**The light-trail bug.** With 4x edge smoothing a pixel is shaded at its centre even if the centre lies outside a very thin triangle, so the trail's cross coordinate `e` and its fade run past their ends: `vC.a*(1.-e*e)` becomes large or negative. I read light from -31 872 to +32 752. Without edge smoothing (level 0) it cannot happen. **So do not switch edge smoothing on at low steps without this fix**: at today's bottom step it makes the harbor worse, 8.76 -> 9.77, with two white balls on the blade (`pc-msaa-blotch.png`). Fix, already in the speed patch from `gfx-precision`:
```glsl
float a=clamp(vC.a,0.,1.)*max(0.,1.-e*e);        // 20_gl.js:246, was  float a=vC.a*(1.-e*e);
```
That real GPUs do the same is INFERRED. The standard allows it.

## 6. Contributor by contributor

**(a) Resolution and upscaling.** Error against pixels per CSS px with the fixed shaders, whole / faces:

| | 2.0 | 1.6 | 1.25 | 1.0 | .85 | .8 | .75 | .72 | .65 | .6 | .5 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| iPhone harbor | 1.09/.85 | 1.34/1.25 | 1.63/1.85 | 2.05/2.46 | | 2.60/3.38 | | 3.08/3.72 | | 4.17/4.46 | 4.25/5.56 |
| PC harbor | | | 1.13/.79 | .79/.74 | 1.29/1.23 | | 1.49/1.52 | | 1.84/1.93 | | 2.63/3.03 |

A better upscaler gains almost nothing. Phone alley at 1.0 px: bilinear 1.60, Catmull-Rom 1.58, edge-directed 1.60, the same + sharpening 1.60, + FXAA 1.69. PC at .75: 1.49 / 1.45 / 1.47. The speed patch's Catmull-Rom is the right choice; the edge-directed one also draws rings around the eyes.

**(b) Edge smoothing and mirror.** See the rankings. When speed is short, give up pixels and mirror size first, edge smoothing last. Bamboo, moving, visible false change between two frames: 1.0 px with 4x 2.31, without 4.02; 0.75 px **with** 4x 3.36.

**(c) Grain.** False change between two frames 1/60 s apart, 8-bit steps, and share of pixels jumping by more than 8:

| | now | now without grain | speed patch, best | + look, best | speed, lowest | + look, .72 |
|---|---|---|---|---|---|---|
| PC harbor | 4.31, 1.86 % | 2.62, .88 % | 4.30, 1.87 % | 1.71, .57 % | 4.97, 3.06 % | 2.58, 1.37 % |
| iPhone harbor | 6.14, 3.67 % | 5.11, 2.36 % | 4.08, 1.87 % | 2.06, .93 % | 4.62, 2.47 % | 2.81, 1.55 % |

Best size for grain: one level (`.0039`), triangular, in the existing last pass. A separate pass per screen pixel gives the same numbers. If the owner wants grain back, use at most `.012` (whole 0.81 against 0.79) and only at 1.6 px on a phone or 1.0 px on a PC.

**(d) Shadow noise: cleared.** Switching it off changes nothing in six scenes (shadow edges 2.59 / 2.59, 2.07 / 2.06, 1.89 / 1.88). Noise touches 3.3 % of the frame. Filters, error at shadow edges on a PC: today's 8 random taps 1.26, 8 fixed 1.28, interleaved gradient noise 1.26, 16 fixed 1.25, 9-tap tent on a 1024 map 1.35, 4-tap on 1024 1.63. Take the 9-tap one: it is already in the speed patch, cheaper and free of noise. It is a speed choice, not a look fix. Picture: `pc-shadow-resolve.png`.

**(e) Material patterns.** Faulty: guests' clothes, counter lacquer (`50_set.js:50`), blade engraving, metal buttons, cord wrap (`53_chef.js:98`). Fine: steel, wood and the food, rice and steak included. Fading the noise patterns out by pixel size changes nothing (0.74 -> 0.74-0.75), and switching all bumps off is worse (food 0.78 -> 2.08), so leave both alone.

**(f) Mirror blur: cleared, one correction.** Against a truly round blur the read is only 0.43 off (grill 0.77). Four reads give 0.40, sideways reads 0.75-1.13. The lamps are slightly boxy, `pc-mirror-shape.png`. But a smaller mirror needs its softness corrected, or the grill turns to fog: phone at the .72 step, mirror 1/3, grill 4.03 -> 2.66 (alley), 5.68 -> 3.52 (harbor), 4.13 -> 2.76 (palace).

**(g) Depth of field on guests: cleared.** The blur weight on guests is at most 0.02 on every upright phone shape and 0 sideways and on a PC. The background is meant to be soft: without the blur its error rises (0.72 -> 2.02 PC), so keep it at every step or the look changes when the step changes. Its six extra reads are invisible (mean .06 of 255, more than 4 in under .03 % of pixels) and can go. The new camera shifts the focus with it (`framing.md`), so this still holds.

**(h) Glow, haze, rain.** Glow is part of the look, only its size is at fault (phone rank 3). Haze moves pixels by at most 1.3. Rain is no fault of its own: level 0 without rain 8.36 against 8.38. `ph-rain.png`.

**(i) Banding: none today**, because the grain hides it. With no noise at all a dark sky has runs of equal value up to 330 px long; with the dither the mean run is 2.8 px. `ph-banding.png`.

**(j) Resolve before tone mapping: not a cause.** Weighting samples by 1/(1+k*light) is worse: 0.83 -> 1.05, 1.18, 1.32 for k = 1, 2, 4. The harm is in the background, where the lamps are (0.53 -> 1.06 to 1.52). Capping the light at 6 spoils the food (0.87 -> 2.05). `pc-shadow-resolve.png`.

**(k) PC at 1 pixel per pixel.** See section 5. Rendering at 1.25x or 1.5x lowers the error at edges (2.21 -> 1.71 / 2.03) but not in the whole picture (0.79 -> 1.13 / 1.24, mostly steel lines). It is not worth 1.6 to 2.3 times the pixels. `pc-supersample.png`.

**Edge methods, PC alley, error at edges / whole:** 4x 2.41 / 0.74. 4x + FXAA 2.44 / 0.79. FXAA alone 2.82 / 0.94. 2x pixels per side + 4x 1.93 / 0.91. Highlight softening 2.49-2.57 / 0.82-0.91, and it dulls the chef's tools. **Keep plain 4x + `centroid`, nothing else.** No extra step earned its place: FXAA makes the picture worse, and 2x per side needs four times the pixels for the last bit of edge.

## 7. Recipe

| | phone | computer |
|---|---|---|
| best step | 1.6 px per CSS px | the screen's own pixels, at most 1.6 (1.0 on a normal monitor); never more than 3.7 million, as in the speed patch |
| steps | 1.60, 1.44, 1.28, 1.15, 1.02 | 1.00, .90, .80, .72, .64 |
| **lowest good** | **1.0** | **.72-.75** |
| last resort, faces still readable | .8 | .64 |
| falls apart | .6 (muddled), .5 (mush) | .5 (eyes mushy, cloth flat) |
| every step | mirror (1/2, 1/2, 1/3, 1/3, 1/3), 4x edge smoothing, background blur | same |

2.0 px on a phone gives 1.09 instead of 1.34 for 1.56 times the pixels; only for a phone with time to spare. Not measured: a PC with pixel ratio 2.

I changed the last two rungs of the speed patch from `s .8 / .72, no blur, 2x` to `s .72 / .64, blur, 4x`. Same cost, and the look no longer jumps between steps. New cost table for `COST` (`merged/20_gl.js:298`), two scenes each: phone `[1, .89, .76, .68, .6]`, PC `[1, .89, .73, .65, .57]`.

**Cost, software GPU, paired runs.** Look patch against the speed patch at the best step: 0.95 to 1.02. Against today's page at its best: best step 0.87 (phone), lowest step 0.50 (phone) and 0.48 (PC). On a real phone 4x smoothing should cost less than here (INFERRED: phone GPUs do it in tile memory).

## 8. Exact changes

Each diff applies with `patch -p1` in a folder with the base files, and I checked that it reproduces the tested files byte for byte.

| base | diff | full files | test page |
|---|---|---|---|
| speed + precision + new camera | `look-on-framed.diff` | `framed/` | `framed-look.html` |
| speed + precision | `look-on-merged.diff` | `merged/` | `merged-look.html` |
| plain `src/` | `look-on-src.diff` | `newsrc/` | `look.html` |

`python3 tools/scratch/gfx-look/patch_look.py framed|merged|src [parts]` rebuilds them; parts can be left out one at a time. Line numbers below are those of `src/`.

| part | where | change |
|---|---|---|
| `avg` | `20_gl.js:64` | five helpers: `pulse` (stripe), `tri` (zigzag), `snc` (sine), `pxl` (pixel width) and `tri1`, each giving the mean over the pixel |
| | `51_guests.js:87-108` | knit, stripes, pinstripe, waves, zip teeth, metal buttons use them. Waves fade to their mean `.34` between .2 and .4 rows per pixel |
| | `50_set.js:50-52,94` | lacquer ornament, wood rings, rain rings |
| | `53_chef.js:70,98` | sleeve weave, cord wrap |
| `eye` | `51_guests.js:58-74` | half width of iris and pupil edge `max(.03, .65*pixel)`; catch lights capped at `.05` |
| `cen` | `20_gl.js:47,64` | `centroid` on `vN` and `vC`, in both shaders |
| `glow` | `20_gl.js:169` | `let bw = Math.round(R.w * R.px0), bh = Math.round(R.h * R.px0)`; `R.px0` = scene px per CSS px at the best step, set in `R.resize` (on plain `src/`: `Math.min(1.6, Math.max(1, devicePixelRatio))`) |
| `lod` | `20_gl.js:76` | `textureLod(uRefl, uv, rough*7. + off)`, `off = Math.log2(T.rw * 2 / (R.w * R.px0))` |
| `dith` | `20_gl.js:111,193` | `grain: .0039`; `vec2 gp=uv*uRes+fract(uTime)*61.; c+=(h(gp)+h(gp+vec2(37.,11.))-1.)*uGrain;` |
| `dof1` | `20_gl.js:189` | `c=mix(c,texture(uC,p).rgb,k);` |
| `trail`, `neg`, `shad` | `20_gl.js:246,102,77,253` | as in `gfx-precision` |
| `crest` | `53_chef.js:88,90` | **replaces the one in `gfx-precision`**, which makes the engraving vanish: the bump fades between .03 and .10, the drawn line stays (`.85` instead of `.55`) |
| `rungs` | `merged/20_gl.js:296,298` | section 7 |

Never call `pxl` or any derivative inside a branch that differs from pixel to pixel. The patch takes them all at the top.

What each part adds to the speed patch, whole picture, harbor, lowest step (at .72): phone 3.72 -> background blur 3.34, glow 3.23, mirror softness 3.26, patterns + eyes + centroid 3.52, dither 3.71, **all 1.99**. PC 3.48 -> 3.24, 3.28, 3.03, 3.18, 3.45, **all 1.85**.

If you keep the old levels instead of the speed patch, `newsrc/` gives: phone level 1 3.31 -> 2.05, level 0 7.15 -> 5.91, PC level 0 7.59 -> 7.42. It cannot save level 0: the mirror is gone there.

## 9. Checks

- My test page with all switches off is the live page: 0 of 2 764 800 and 0 of 433 485 bytes differ (`check.js`).
- The plain-code patch equals the test page's recipe within 2 of 255.
- No GL or script error (`errs.js`) in 8 scenes of the final `merged-look.html` over all six venues, 7 of `framed-look.html` (upright, sideways, PC), and 18 more before the last two small changes; none in the page's own loop either (`live.js`).
- `framed/` was built from the current speed patch: the base differs from it only by the framing patch.

## 10. Not proven

- Speed and heat on a real phone or PC, and whether the owner's devices really stepped down. `gfx-precision.md` explains why an iPhone would, already on the title screen.
- That real GPUs read colours outside thin triangles the way this one does. The fixes cost nothing if they do not.
- READ, not tested: `guest_cloth` calls `bump()` inside a branch on `vC.a` (`51_guests.js:87` ff.). The result is undefined at the border between skin and cloth on a real GPU; could show as single wrong pixels there. Moving the height out of the branch would settle it.
- I looked at the pattern fixes in all six venues, but not at every guest outfit.
- The lowest steps were judged from stills and pairs of frames, not from a person playing.
