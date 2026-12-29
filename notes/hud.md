# hud: layout and text over the picture on phones

Dec 29 2026. For the lead engineer. `src/` and `orig/` are untouched; nothing is committed or published.

Labels: **MEASURED** = run here in headless Chromium that imitates a phone. **READ** = read in the code. **SOURCED** = from a document. **INFERRED** = my conclusion about real phones. **No real phone was used.** Line numbers are those of the shipped `src/`.

## 1. In short

**On a phone, the panels and texts cover the game.** All numbers are MEASURED.

1. **Sideways, the HUD hides half of the grill.** On average 46 % (iPhone 14), 53 % (SE) or 61 % (iPhone with 50 px less height), and 59 to 77 % while a push-or-bail question is open.
2. **Upright, the order slip lies on the guests' faces the whole time**, and an open question hides up to 63 % of the grill on the SE.
3. **Trick names do not fit.** Upright on an iPhone, 102 of the 145 names run off the screen and all 145 lie on the order slip. Sideways, 142 of 145 lie on the clock.
4. **Training sideways is close to unusable.** On the SE the panel hides 66 to 68 % of the grill in the short lessons and 77 to 99 % in the training room. On the Pixel, and on an iPhone that uses the notch area, its lowest 115 to 135 px, with buttons, are below the screen.
5. **The results page shows 125 of 830 px** upright on an iPhone, 45 of 926 px on the SE.
6. **Pop-ups are gone too fast, on the computer too.** A 2-second banner is fully readable for .58 s. One easing value bends the whole animation (85_ui.js:151).
7. **Key caps come back on phones** from the second shift on, and tapping does not remove them.

**The patch** fixes these on 12 phone sizes, normal and big text. Grill under the HUD: 1 to 4 % on average. The computer layout at 1280x720 stays the same, box by box.

**What I need from you** is in section 8. The main one: take this patch on top of the speed and camera patches, not on the shipped source.

## 2. Ready to take

| file (all in `tools/study/hud/`) | what it is |
|---|---|
| `hud-merged.diff` | **recommended**: the change on top of `tools/scratch/framing/merged/src` (speed + camera) |
| `hud-shipped.diff` | the same on the shipped `src/`; weaker, see section 8 |
| `patch.py`, `menus.py`, `css/hud-phone.css`, `css/train.css`, `css/menus.css` | the same change as a commented list; `python3 patch.py merged` rebuilds everything. Each replacement must match exactly once |
| `hud-merged.html` | page with speed + camera + HUD |
| `hud-touch.html`, `all-four.diff` | **all four** patches together (speed, camera, HUD, touch): the page, and one diff from the shipped `src/`. The graphics changes of `gfx-look` and `gfx-precision` are not in it |

Apply any of the diffs inside its source folder with `patch -p1 < file.diff`. I tried each one on a fresh copy: the result equals the tree I tested.

Order: speed, camera, HUD, touch. The touch study's `touch-merged.diff` was made against a build of mine from 07:35; it applies cleanly to the final one. I tested the four together (MEASURED): no layout problem on iPhone upright and SE sideways in the full text sweep, the same real-play numbers, and the computer layout the same (section 5).

**See it first** (pictures in `shots/hud/`, all looked at; live above, new below)
- `ba-up.png` shift upright, `ba-side.png` and `ba-side2.png` shift sideways
- `ba-train-up.png`, `ba-train-side.png` lessons and training
- `ba-menu-up.png` (SE), `ba-menu-side.png` (SE), `ba-menu-side2.png` (iPhone, notch area used)
- `cb-up.png`, `cb-side.png` colorblind and high contrast; `ip-P.png`, `ip-L.png` tablets

## 3. What is wrong in play on the live page

| # | problem | evidence (MEASURED unless marked) | where |
|---|---|---|---|
| 1 | **Food cards, hint and subtitle lie on the grill sideways** | real play: 46 / 53 / 61 % of the grill on average, 75 / 83 / 85 % at most | style.css:227-232 |
| 2 | **Push-or-bail question covers the food it asks about** | iPhone side 64 %, 50 px shorter 77 %, SE upright 63 % (its answers wrap into two rows), big text up to 83 % | style.css:217, 232 |
| 3 | **Order slip on the guests' faces** | upright a face is covered 100 % of the time; the slip holds a portrait and a sentence at 1.2:1 contrast | style.css:171, 207; 85_ui.js:186, 215 |
| 4 | **Trick names too wide** | off the screen: 102 of 145 names on iPhone up, 139 on SE up. On the order slip: all. On the clock: 142 on iPhone side, 131 on SE side. The size is guessed from the number of letters | style.css:172, 248; 85_ui.js:206 |
| 5 | **Floating jokes run off the screen** | 26 of 215 texts on iPhone up (66 px over), 73 on SE up (136 px), e.g. "Snapped. The front row is wearing noodles." | style.css:177; 85_ui.js:204 |
| 6 | **Food cards run off the screen upright** | 5 of 20 tables on iPhone, 10 of 20 on SE; the outer card or the second-hand button is cut | 85_ui.js:198; style.css:216 |
| 7 | **Hint and subtitle on top of the food cards upright** | hint on cards 59 % of the time, subtitle on cards 24 % (iPhone) and 49 % (SE) | style.css:180, 217 |
| 8 | **Key caps on a phone** | 1, 2, 3 and F show before the first touch, vanish after it, and are back from the 2nd shift on. `build()` empties the class list, but the cached state says "touch is already set" | 85_ui.js:158, 177 |
| 9 | **Pop-ups readable for a third of their time** | trick name set to 1.05 s: .26 s; banner 2 s: .58 s; "Show time" 1.8 s: .51 s; shout 1.15 s: .23 s. Same on the computer | 85_ui.js:151, 206, 207, 209 |
| 10 | **Small and pale text** | upright 46 to 53 texts under 12.8 px over 26 states (card names 12 px). Order name 1.0:1 in its worst spots, subtitle 2.0, "Perfect +14" 1.3, combo number 1.3, goal 1.4 | style.css:164, 172, 177, 216, 217 |
| 11 | **Trick Attack sheet** | upright one row of 8 tiles runs off both sides; sideways the names are hidden | style.css:216, 231 |
| 12 | **Kiai flag has no word**, only two Japanese characters | READ and seen | 85_ui.js:184 |
| 13 | **Floating texts pile up** | "In stride!", "Kiai ready", "From the heart!", "Draw a Heart" and "Good +$0.72" at the same time (`ba-up.png`, 5th picture) | 85_ui.js:204, 264 |

## 4. The new HUD

### 4.1 Rules

- **While a step runs, the grill belongs to the finger.** Upright, nothing with a fixed place lies between the guests' hats and the front edge of the grill. Sideways, only the thumb buttons touch its outer corners, and only on small phones.
- **What still lies on the grill, on purpose:** texts that belong to the food ("Good +$0.72", "Tap it"); with free hands the food cards, on the front edge (upright only the upper row of 4 to 6 foods); sideways the answers of a question, in the two front corners.
- **One thumb per corner.** Second hand under the left thumb, kiai under the right one, food between them. Left-handed mode mirrors all three.
- **One message per place.** While a banner is up, shout and subtitle wait; the subtitle then gets its full 1.7 s. Upright a trick name also holds back the shout. While a question is open, hint and (upright) kiai are hidden.
- **Cards step aside while a step runs.** The game refuses them then anyway (READ, 40_game.js:65). Upright the upper row fades; sideways they sink to a 20 px strip of pictures. The class `busy` comes from the camera patch.
- **Removed on phones:** the guest's sentence and portrait on the order slip, the 4th to 6th trick chip, all key caps, the floating "Kiai ready" (the flag pulses instead).
- **Smallest text 13 px, smallest target 44 px.**

Phones upright: `@media (max-width:640px) and (max-aspect-ratio:1/1)`. Phones sideways: `@media (max-height:480px) and (min-aspect-ratio:5/4)`. Everything else keeps today's layout; for tablets upright see 4.4.

### 4.2 Upright

```css
#ui{--t:max(6px,env(safe-area-inset-top));--b:max(6px,env(safe-area-inset-bottom));--l:max(8px,env(safe-area-inset-left));--r:max(8px,env(safe-area-inset-right));
    --rh:4.4rem;--kw:3.4rem;--sw:4rem;--gap:8px}
/* set by the code: --hd = y of the guests' hat line, --gf = y of the grill's front edge, --w = real width of the trick name in em, --c = columns of food cards */
```

| part | place | size |
|---|---|---|
| money, stars, goal | left `--l`, top `--t` | 9rem wide; money 1.35rem, goal 13 px |
| clock | centre, top `--t` | 3.6rem |
| pause | right `--r`, top `--t` | 44 x 44 px |
| crowd lantern | left `--l`, top t + 4.1rem | 2.5rem wide, caption 13 px with outline |
| order | left l + 3rem, top t + 4.1rem | at most 50vw - 3.2rem; name 15 px, picture, timer |
| combo | right r + 2px, top t + 4rem | number 2.6rem, fuse 6rem x 10 px, last three tricks 1.35rem |
| shout | left l + 3.3rem, top t + 7.5rem | 5rem wide |
| subtitle | left l + 8.7rem, top t + 7.9rem | 13 px, two lines, at most 100vw - l - r - 15rem |
| trick name | centre, top max(t + 7.9rem, hd - 3.5rem) | `min(1.8rem,(100vw - 2l - 5.8rem)/w)`; gain on its own line, 1rem |
| banner | centre, top max(t + 4.3rem, hd - 7.2rem) | title min(1.5rem, 6.2vw), line 15 px |
| hint | centre, top gf + 4px: the band under the grill | 15 px, one line, 34 px high |
| **second hand** | **left corner**, bottom `--b` | 64 x 70 px |
| **food** | between, bottom `--b` | cards 70 px high, at most 6rem wide, gaps 6 and 8 px, names 13 px. 1 to 3 foods one row, 4 = 2 x 2, 5 and 6 = 3 x 2 |
| **kiai** | **right corner**, bottom `--b` | 54 x 70 px, now with the word "Kiai" |
| question | replaces the bottom row | **one row, 80 px high**: push (wide), answer, bail (4.6rem); timer line below |
| Trick Attack sheet | instead of food | 4 x 2 tiles with name and arrows |

Measured boxes on the final page: x, y, width, height in CSS px (`iphoneP50` = the same iPhone with 50 px less height).

| part | iphoneP | iphoneP50 | sePortrait | pixelP |
|---|---|---|---|---|
| money, stars, goal | 8, 6, 144, 57 | 8, 6, 144, 57 | 6, 6, 144, 57 | 8, 6, 144, 57 |
| clock | 166, 6, 58, 58 | 166, 6, 58, 58 | 141, 6, 53, 53 | 177, 6, 58, 58 |
| pause | 338, 6, 44, 44 | 338, 6, 44, 44 | 270, 6, 44, 44 | 360, 6, 44, 44 |
| crowd lantern | 8, 72, 40, 112 | 8, 72, 40, 112 | 6, 72, 34, 78 | 8, 72, 40, 112 |
| order | 56, 72, 144, 48 | 56, 72, 144, 48 | 48, 72, 133, 46 | 56, 72, 155, 48 |
| shout (Japanese) | 61, 126, 80, 64 | 61, 126, 80, 64 | 48, 112, 74, 59 | 61, 126, 80, 64 |
| subtitle | 147, 132, 95, 23 | 147, 132, 70, 23 | 124, 116, 89, 38 | 147, 132, 111, 23 |
| combo | 273, 70, 107, 88 | 273, 70, 107, 88 | 216, 70, 96, 82 | 295, 70, 107, 88 |
| combo fuse | 284, 116, 96, 10 | 284, 116, 96, 10 | 216, 110, 96, 10 | 306, 116, 96, 10 |
| last three tricks | 273, 130, 107, 28 | 273, 130, 107, 28 | 216, 124, 96, 28 | 295, 130, 107, 28 |
| trick name | 55, 184, 280, 47 | 55, 141, 280, 47 | 24, 160, 271, 45 | 66, 345, 280, 47 |
| its gain | 56, 216, 279, 32 | 56, 174, 279, 32 | 26, 191, 271, 32 | 67, 378, 279, 32 |
| banner | 64, 133, 264, 56 | 64, 90, 264, 56 | 29, 108, 264, 52 | 75, 294, 264, 56 |
| hint | 69, 531, 252, 34 | 69, 489, 252, 34 | 34, 454, 252, 30 | 80, 706, 252, 34 |
| second hand | 8, 588, 64, 70 | 8, 538, 64, 70 | 6, 492, 54, 70 | 8, 763, 64, 70 |
| food, whole block | 80, 509, 240, 149 | 80, 459, 240, 149 | 66, 414, 195, 148 | 80, 684, 262, 149 |
| one food card | 244, 588, 76, 70 | 244, 538, 76, 70 | 200, 492, 62, 70 | 258, 763, 83, 70 |
| kiai | 328, 588, 54, 70 | 328, 538, 54, 70 | 268, 492, 46, 70 | 350, 763, 54, 70 |
| hat line `--hd` | 248px | 205px | 223px | 409px |
| front edge of the grill `--gf` | 527px | 485px | 450px | 702px |
| grill, corners | back -2,375 .. 392,375  front -44,527 .. 434,527 | back -3,333 .. 393,333  front -44,485 .. 434,485 | back -1,326 .. 321,326  front -35,450 .. 355,450 | back 1,539 .. 411,539  front -46,702 .. 458,702 |

"Food, whole block" is two rows here (six foods). The upper row is faded while a step runs.

### 4.3 Sideways

```css
#ui{--t:max(4px,env(safe-area-inset-top));--b:max(5px,env(safe-area-inset-bottom));--l:max(8px,env(safe-area-inset-left));--r:max(8px,env(safe-area-inset-right));
    --rh:2.9rem;--x0:calc(var(--l) + 12.9rem);--rq:8.8rem;--x1:calc(var(--r) + 6.7rem);--side:4.1rem}
@media (max-width:680px){#ui{--x0:calc(var(--l) + 9.2rem);--rq:7.6rem}}   /* small phones: the goal goes under the stars */
```

| part | place | size |
|---|---|---|
| money, stars, goal | left `--l`, top `--t` | 12.6rem, one line of 13 px |
| order | left `--x0`, top strip | at most 8.8rem; name 14 px, picture, timer |
| hint | right `--x1`, top strip | 14 px, two lines |
| trick name | between order and clock, centred in the strip | one line up to 1.35rem or two lines up to 1.1rem; gain as a small dark tag |
| clock, pause | right corner, top strip | 3.1rem, 44 x 44 px |
| crowd lantern | left `--l`, top t + 3.2rem | clamp(30px, 11.5vh, 44px), no caption |
| shout | left l + 3.2rem, top t + 3.1rem | 5rem; not shown up to 680 px width |
| subtitle | left l + 3rem, top t + 7.7rem | 13 px, two lines, at most 7.2rem |
| combo | right r + 2px, top t + 3.2rem | number 2rem, last three tricks |
| banner | centre, top t + 3.3rem | title 1.5rem, line 15 px |
| **second hand** | left `--l`, bottom b + 4.1rem | 59 x 58 px |
| **kiai** | right `--r`, bottom b + 4.1rem | 51 x 78 px |
| **food** | bottom, one row over the full width | cards 46 px high, at most 6.5rem wide, 8 px gaps (6 px with six cards on small phones); picture and 13 px name side by side |
| question | bottom corners | push right, answer and bail left, 59 px high; food in sight between them; its label in the strip, timer in the middle below |

| part | iphoneL | iphoneL50 | seL | pixelL |
|---|---|---|---|---|
| money, stars, goal | 8, 4, 202, 37 | 8, 4, 202, 37 | 8, 4, 144, 51 | 8, 4, 202, 37 |
| clock | 640, 1, 50, 50 | 640, 1, 50, 50 | 458, 1, 50, 50 | 753, 1, 50, 50 |
| pause | 698, 4, 44, 44 | 698, 4, 44, 44 | 516, 4, 44, 44 | 811, 4, 44, 44 |
| crowd lantern | 8, 55, 39, 91 | 8, 55, 33, 78 | 8, 62, 30, 70 | 8, 55, 41, 97 |
| order | 214, 1, 141, 44 | 214, 1, 141, 44 | 155, 1, 122, 44 | 214, 1, 141, 44 |
| shout (Japanese) | 59, 54, 80, 64 | 59, 54, 80, 64 | not shown | 59, 54, 80, 64 |
| subtitle | 56, 127, 99, 22 | 77, 127, 99, 22 | 45, 106, 115, 36 | 56, 127, 115, 36 |
| combo | 645, 55, 95, 74 | 645, 55, 95, 74 | 463, 55, 95, 74 | 758, 55, 95, 74 |
| combo fuse | 654, 90, 86, 9 | 654, 90, 86, 9 | 472, 90, 86, 9 | 767, 90, 86, 9 |
| last three tricks | 645, 103, 95, 26 | 645, 103, 95, 26 | 463, 103, 95, 26 | 758, 103, 95, 26 |
| trick name | 424, 6, 95, 41 | 424, 6, 95, 41 | 301, 7, 91, 40 | 424, 10, 210, 33 |
| its gain | 524, 20, 41, 21 | 524, 20, 41, 21 | 394, 22, 35, 19 | 638, 10, 41, 21 |
| banner | 237, 57, 278, 53 | 237, 57, 278, 53 | 146, 66, 278, 53 | 294, 57, 278, 53 |
| hint | 397, 4, 238, 40 | 397, 4, 238, 40 | 283, 4, 170, 38 | 510, 4, 238, 40 |
| second hand | 8, 212, 59, 58 | 8, 170, 59, 58 | 8, 192, 59, 58 | 8, 232, 59, 58 |
| food, whole block | 8, 320, 734, 46 | 8, 270, 734, 46 | 8, 300, 552, 46 | 8, 340, 847, 46 |
| one food card | 603, 320, 104, 46 | 603, 270, 104, 46 | 473, 300, 87, 46 | 660, 340, 104, 46 |
| kiai | 691, 191, 51, 78 | 691, 149, 51, 78 | 509, 171, 51, 78 | 804, 211, 51, 78 |
| hat line `--hd` | 34px | 36px | 35px | 33px |
| front edge of the grill `--gf` | 314px | 264px | 294px | 334px |
| grill, corners | back 161,161 .. 589,161  front 38,314 .. 712,314 | back 201,140 .. 549,140  front 101,264 .. 649,264 | back 102,149 .. 466,149  front 4,294 .. 564,294 | back 202,170 .. 661,170  front 70,334 .. 793,334 |

Food is listed in its sunk position (20 px visible, a step is running). With free hands the row stands 31 px higher.

### 4.4 Other sizes

| size | what changes |
|---|---|
| upright, height up to 650 px | the three trick chips fade while a trick name shows |
| upright, height up to 600 px | lantern 2.1rem without caption; big text: no chips |
| upright, height up to 540 px | no chips, no shout; subtitle in the band under the grill |
| upright, width up to 345 px | `--kw:2.9rem --sw:3.4rem --gap:6px`, margins 6 px, bail 3.7rem |
| sideways, height up to 300 px | `--side:3.6rem` |
| tablets upright, and computer windows taller than wide | hint in the band under the grill, subtitle under the clock, shout and trick name above the heads. Without this the camera patch would put the old hint on the food |
| tablets sideways, computer | unchanged |

### 4.5 Code changes for the HUD

| line | change |
|---|---|
| 85_ui.js:158 | `const coarse = matchMedia('(pointer:coarse)'), touch = UI.touch = () => TF.input.touch \|\| coarse.matches;` (in the patch inside a try) |
| 85_ui.js:177 | after the class list is written: `for (const k of ['touch','cine','over','ask','hinting','ban','cal','no2','kiaion']) el['_c' + k] = undefined;` **This is the key-cap bug.** |
| 85_ui.js:198 | `many` from 4 cards on; `--c` = 2 columns for 4 cards, else 1 to 3 |
| 85_ui.js:204 | on phones at most three floating texts, never the same one twice; width limited to the screen. style.css:177: `.say{width:max-content;max-width:calc(100vw - 1.5rem);white-space:normal;text-align:center;text-wrap:balance}` |
| 85_ui.js:206 | trick name: measure the letters (`emw`, canvas `measureText`) and set `--w`; sideways split a long name into two even lines (`two`) |
| 85_ui.js:206, 207, 209 | pop-up timing: `easing:'linear'` for the animation, `cubic-bezier(.2,.9,.3,1)` only on its first keyframe |
| 85_ui.js:209, 245 | shout held back while a banner or (upright) a trick name runs; the subtitle's clock waits for the banner |
| 85_ui.js:212, 222, 245 | classes `ask`, `ban`, `cal`, `hinting` on the HUD, so that the styles know what is up |
| 85_ui.js:221 | `--hd` from `TF.cam.project([0,1.62,-2.95])`, every .4 s |
| 85_ui.js:235 | "Save it" / "Scrape it" on phones; the picture says what |
| 85_ui.js:237 | two "Tap it" tags close together stand 27 px apart |
| 85_ui.js:244 | nine hints rewritten for a finger, each fits one line at 320 px, e.g. "Drag along the arrows, slowly" |
| 85_ui.js:264 | full kiai: the flag pulses, no floating text |
| 85_ui.js:481 | big text 17.5 px instead of 19 px also at height up to 480 px |

## 5. Proof

**Real play, 42 s of one shift, practice partner cooking** (the game's own loop, one sample every tenth of a second; live -> new):

| phone | grill under the HUD: mean / worst 5 % / most | time with a guest's face covered |
|---|---|---|
| iPhone 14 upright 390x664 | 9 / 36 / 57 % -> **1 / 5 / 10 %** | 100 % -> **0 %** |
| SE upright 320x568 | 34 / 56 / 68 % -> **2 / 19 / 23 %** | 100 % -> **1 %** |
| iPhone 14 sideways 750x340 | 46 / 66 / 75 % -> **1 / 6 / 13 %** | 30 % -> **12 %** |
| the same, 50 px shorter | 61 / 76 / 85 % -> **1 / 8 / 15 %** | 31 % -> **13 %** |
| SE sideways 568x320 | 53 / 72 / 83 % -> **4 / 16 / 25 %** | 35 % -> **15 %** |

What still covers a face sideways is mostly a banner ("Show time", "Kiai!"). Key caps seen: 9 -> 0.

**Still pictures of 26 situations on 12 phone sizes** (percent of the grill under the HUD; in brackets the number of faces at least partly covered). All of them: `out/table-hud.md`; pictures: `shots/hud/hud0/` (live) and `shots/hud/fin/` (new).

| phone | 4 foods | 6 foods | order | question, 3 answers | hint | Trick Attack | "Tap it" tag | big text, question |
|---|---|---|---|---|---|---|---|---|
| iphoneP | 36 -> **0** | 0 (6) -> **0** | 0 (6) -> **4** | 18 (6) -> **0** | 9 (6) -> **9** | 0 (1) -> **0** | 0 (1) -> **16** | 35 (6) -> **0** |
| sePortrait | 52 (1) -> **0** | 28 (7) -> **0** | 28 (7) -> **5** | 63 (7) -> **5** | 41 (2) -> **11** | 0 (2) -> **0** | 35 (2) -> **33** | 76 (7) -> **7** |
| smallP | 27 -> **0** | 0 (2) -> **0** | 0 (3) -> **4** | 10 (3) -> **0** | 2 (5) -> **11** | 0 (1) -> **0** | 0 (1) -> **20** | 12 (6) -> **0** |
| pixelP | 19 -> **0** | 0 (2) -> **0** | 0 -> **3** | 6 (1) -> **0** | 1 (2) -> **10** | 0 (1) -> **0** | 0 (1) -> **13** | 2 (1) -> **0** |
| iphoneL | 49 -> **0** | 34 -> **0** | 33 -> **0** | 64 -> **18** | 56 -> **4** | 35 -> **3** | 31 -> **15** | 67 -> **19** |
| iphoneL50 | 56 -> **0** | 48 -> **0** | 49 -> **0** | 77 -> **18** | 75 -> **6** | 51 -> **4** | 45 -> **18 (3)** | 83 -> **22** |
| iphoneLcover | 53 -> **0** | 43 -> **0** | 44 -> **0** | 61 -> **16** | 66 -> **2** | 48 -> **0** | 42 -> **9** | 66 -> **18** |
| seL | 61 (1) -> **2** | 37 -> **2 (1)** | 38 -> **2** | 60 -> **27** | 62 (1) -> **7 (7)** | 42 -> **4** | 45 -> **20** | 76 (1) -> **28** |
| smallL | 49 -> **0** | 27 -> **0** | 28 -> **0** | 59 -> **18** | 51 -> **5** | 32 -> **3** | 24 -> **12** | 62 -> **19** |
| pixelL | 44 -> **0** | 26 -> **0** | 27 -> **0** | 60 -> **13** | 51 -> **3** | 33 -> **3** | 26 -> **13** | 65 -> **13** |

- **Some upright cells are higher than live.** 4 to 9 % are floating texts at the food ("Good +$0.72"); live shows them as well, partly beside the grill. In "hint" the kiai zoom also pushes the edge of the grill under the hint (3 to 6 %).
- **"Tap it" tag:** the hands are free, so all cards are up. Upright the upper row covers 7 % of the grill on the iPhone and 17 % on the SE (live 0 and 28 %), always at the front edge, where no food lies. The rest is the tag and floating texts.
- **Question, sideways:** 13 to 28 % are the answers in the two front corners.
- SE sideways, hint, 7 faces: the "Kiai!" banner happened to be up in that picture.

**Every text the game can print** (145 trick names, 215 floating texts at three places, 53 shouts, 27 orders, 58 questions, 20 tables' food cards, 23 combos and banners):

| | iPhone up | SE up | iPhone side | SE side | new, all sizes |
|---|---|---|---|---|---|
| trick names off the screen | 102 of 145 | 139 | 0 | 5 | **0** |
| trick names on order, clock, goal, combo or kiai | 145 | 145 | 142 | 139 | **0** |
| floating texts off the screen | 26 of 215 | 73 | not run | 0 | **0** |
| tables with cut food cards | 5 of 20 | 10 | 0 | 0 | **0** |
| orders leaving their slip or on the clock | 0 | 0 | 0 | 27 of 27 | **0** |

New page: checked on 12 phone sizes with normal text and 6 with big text (floating texts and shouts: 10 sizes). Smallest trick name: 14.7 px (SE side), 17.6 px (iPhone side), 19.4 px (SE up), 20.6 px (iPhone up). Smallest gap between buttons in a question: 6 px.

**Readable time of pop-ups**, fully visible in ms:

| | set to | live, phone and computer | new, phones |
|---|---|---|---|
| trick name, small trick | 1050 | 260 | **750** |
| trick name, big trick | 1750 | 430 | **1280** |
| banner | 2000 | 590 | **1550** |
| "Show time" | 1800 | 520 | **1400** |
| shout | 1150 | 230 | **750** |

**Contrast** in the worst tenth of the letters' edge, over the bright palace: order name 1.0 -> 14.7, subtitle 2.0 -> 11.1, goal 3.6 -> 8.4 upright and 1.4 -> 7.3 sideways, "Crowd" 3.0 -> 14.7, "Perfect +14" 1.3 -> 11.4. Trick names stay at 11.4 (perfect), 3.8 (good) and 5.9 (repeated); they are heavy letters of 14.7 px or more. Left as they are: the clock 3.8, the second line of banners 3.4.

**Options.** Left-handed, big text, colorblind and colorblind with high contrast: no cut, small or overlapping text, no face covered.

**Computer.** `desk.js` compares the text, box, size and colour of every element on all screens at 1280x720: identical for my page. For all four patches together 4 of 5 runs were identical; one run reported one screen, which I did not catch and could not repeat. 1600x900 with big text: identical except one label in the first lesson that differs by 1 px of rounding. A page compared with itself has shown that too, so it is chance and probably also explains the one run.

## 6. Lessons and training room

Grill under the panel in %, faces covered in brackets:

| phone | lesson: move | lesson: serve | lesson: heart | lesson: kiai | lesson: real shift | training room | training, trick lab | panel below the screen |
|---|---|---|---|---|---|---|---|---|
| iphoneP | 32 (3) -> **0** | 30 -> **0** | 29 -> **0** | 0 (3) -> **0** | 29 -> **0** | 0 (3) -> **0** | 10 (3) -> **11** | 0 px -> **0 px** |
| sePortrait | 48 (3) -> **0** | 56 (3) -> **0** | 56 (3) -> **0** | 62 (3) -> **0** | 56 (2) -> **0** | 0 (3) -> **0** | 61 (3) -> **23** | 0 px -> **0 px** |
| iphoneL | 28 (3) -> **0** | 27 (3) -> **0** | 28 (3) -> **0** | 27 (3) -> **0** | 28 -> **6** | 39 (3) -> **5** | 58 (3) -> **18** | 0 px -> **0 px** |
| seL | 68 (3) -> **1** | 66 (3) -> **1** | 66 (3) -> **1** | 66 (3) -> **2** | 41 (3) -> **10** | 77 (3) -> **2** | 99 (3) -> **20** | 2 px -> **0 px** |
| pixelL | 25 -> **0** | 31 -> **0** | 31 -> **0** | 24 -> **0** | 37 (1) -> **5** | 43 -> **5** | 39 -> **16** | 115 px -> **0 px** |
| iphoneLcover | 31 -> **0** | 35 -> **0** | 35 -> **0** | 35 -> **0** | 47 (1) -> **7** | 47 -> **0** | 51 -> **20** | 135 px -> **0 px** |

Live, the small print is 12 px (74_train.js:304-315), buttons are 34 to 40 px high and 6 px apart (:312, :321).

- **Upright:** one block between the top edge and the hats. The pause button sits in its first row. Text 14 px, buttons 44 px, 8 px apart.
- **Sideways:** a 46 px strip: name, what to do, buttons. Genzo's comment, the progress dots and the speed buttons go to the empty left side.
- **Drill list:** a full opaque sheet that scrolls, with "Close" always in sight. It covers everything on purpose.
- **Kiai lesson:** it teaches the real flag now. Live it uses a button inside the panel that does not exist in play.
- **Changes:** 74_train.js:105, 113, 116, 138, 210, 264, 274, 278, 280, 321, 340, 344, and `css/train.css`. Labels are shorter on phones: "Watch", "Drills", "Auto", "+ Locked", "More food". "Leave" is gone there, because Pause has it.

## 7. Menus

Height of the page that is visible, of its full height in px (live -> new; "all" = no scrolling needed):

| screen | iPhone up | SE up | iPhone side | iPhone side, notch area used | SE side |
|---|---|---|---|---|---|
| results, first win | 125/830 -> **359/932** | 45/926 -> **253/1011** | 217/802 -> **221/839** | 214/791 -> **208/846** | 197/1016 -> **201/961** |
| results, 3 stars | 125/500 -> **359/601** | 67/532 -> **253/594** | 217/472 -> **221/497** | 214/479 -> **208/504** | 197/489 -> **201/584** |
| results, failed | 186/400 -> **359/501** | 128/432 -> **253/494** | 217/372 -> **221/454** | 214/379 -> **208/461** | 197/388 -> **201/484** |
| table brief | 507/1857 -> **507/1838** | 405/2006 -> **408/1964** | 226/1257 -> **274/1257** | 226/1257 -> **261/1257** | 206/1423 -> **254/1423** |
| Trick Attack | 584/1213 -> **584/984** | 488/1264 -> **485/1056** | 278/1153 -> **274/591** | 278/1153 -> **261/591** | 258/1167 -> **254/662** |
| daily | 507/1309 -> **507/1272** | 411/1461 -> **408/1438** | 226/1025 -> **274/1057** | 226/1025 -> **261/1057** | 206/1136 -> **254/1140** |
| shop, tricks | 558/1423 -> **538/1339** | 477/1813 -> **442/1726** | 216/1414 -> **274/936** | 216/1414 -> **261/936** | 199/1799 -> **254/1303** |
| shop, hats | 343/477 -> **343/410** | 293/620 -> **293/573** | 216/468 -> **274/395** | 216/468 -> **261/395** | 199/605 -> **254/558** |
| options, controls | 525/1332 -> **all** | 429/1472 -> **all** | 216/901 -> **all** | 216/901 -> **all** | 199/1285 -> **all** |
| options, access | 525/750 -> **531/770** | 429/773 -> **390/787** | 216/742 -> **274/763** | 216/742 -> **261/763** | 199/727 -> **254/747** |
| how to play | 584/1517 -> **584/1335** | 488/1887 -> **485/1612** | 278/1267 -> **274/1112** | 278/1267 -> **261/1112** | 258/1241 -> **254/1063** |
| records | 584/2994 -> **584/2874** | 488/3441 -> **485/3357** | 278/2754 -> **274/2704** | 278/2754 -> **261/2704** | 258/2749 -> **254/2698** |

Sideways the visible part of the results hardly grows. What changes is its content: money and stars first, every button with its word.

| # | screen | problem (MEASURED) | where | change (`css/menus.css`, `menus.py`) |
|---|---|---|---|---|
| 1 | every screen | **Nothing shows that there is more below** | style.css:45; 85_ui.js:427-428 | `more()` sets `data-more` on `.body`; its last 44 px fade out through a mask |
| 2 | options, shop, book | **Tabs hidden off the side**: 390 of 669 px visible, 2 of 6 tabs out of sight, sometimes the chosen one | style.css:58, 212, 228 | `.tabs{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}`, picture over a 13 px word; options in 3 x 2 up to 345 px width |
| 3 | results upright | only 125 of 830 px visible, see the table above | style.css:223; 85_ui.js:413 | `.res{padding-top:25vh}`; the guest's quote scrolls with the bill; buttons in one row |
| 4 | results sideways | "Again", "Shop" and "Menu" have no words, 5.6 px apart | style.css:229 | word under every picture, 8 px gaps |
| 5 | results | white subtitle on the chef's white hat | style.css:223 | dark strip behind it |
| 6 | results | "Next: <table name>" breaks into three lines or leaves the button | 85_ui.js:415 | "Next table" on phones |
| 7 | title, new player | **Sideways the menu ends below the screen** (SE: words at y 353-375 of 320; iPhone 334-356 of 340). SE upright: the red sign covers the game's name, "Trick Attack" ends at x 331 of 320 | style.css:221, 227-228, 250; 85_ui.js:327-328 | sideways the sign and "skip" share a row, menu in 3 columns of 44 px rows; upright the paper follows the menu; no row of zeros for new players |
| 8 | all, with a notch | **The notch distance is lost**: later `padding` rules overwrite the one with `env()`. 57 texts and buttons under the cut-out or home bar sideways, 37 upright | style.css:221, 223, 227, 250 | `env()` on all four sides on every screen. 57 -> 2, 37 -> 0 (the 2 are rows scrolling past) |
| 9 | shop | **You pick an item, its price button is out of sight**; the tricks tab opens without showing a single item | style.css:109, 204, 222; 85_ui.js:356-366 | `.side{display:contents}`; picked item with its button sticks to the top, the shelf comes next, "Your set" last |
| 10 | Trick Attack | "Go" is below the fold sideways | style.css:205; 85_ui.js:345 | picture beside the heading; sideways two columns, "Go" beside the best score |
| 11 | tables | sideways over 860 px width five columns that scroll in both directions | style.css:77, 204-206 | `.map{display:block;overflow:hidden auto}`; two columns, four from 800 px |
| 12 | brief, daily | sideways the start button costs 50 px of height; the date breaks badly | style.css:227-229 | button in the header row; date over the full width |
| 13 | how to play, options > controls | "Click", 11 key caps, 17 key settings on a phone | 85_ui.js:378-386, 389, 394 | finger words; the keys are listed only where there is a mouse |
| 14 | options | slider names squeezed into five lines | 85_ui.js:293; style.css:223, 229 | name on its own line, slider over the full width |
| 15 | all | "$12480.75" pushes the title off a 320 px screen; "$3120.50" leaves its box in the records | 85_ui.js:287, 375 | no cents there on phones |
| 16 | tables | "Boss table" cut by the "Next up" tag | style.css:86; 85_ui.js:334 | tag in the card's corner |
| 17 | all, big text | cut words on small phones | - | tighter rules up to 375 px; pause title `min(4.4rem,15vw)` |

Over 40 screens on each of 12 phone sizes, live -> new: cut texts 5 to 30 -> 0; key caps 14 to 24 -> 0; mouse words 3 to 4 -> 0; no target under 44 px before or after. Buttons closer than 8 px fell from 40-51 to 19-24 sideways; upright they stay at about 20. What is left is almost all tabs, 2 px apart and at least 44 px each.

## 8. For you to decide

1. **Base.** Take `hud-merged.diff`. On the shipped source my patch runs without errors, but the cards do not step aside and the hint touches the upper row of cards, because `busy`, `--gf` and `UI.safe` come from the camera patch.
2. **Pop-up time on the computer.** It has the same bug and I left it alone. To fix it too, take the `small() ?` conditions out of 85_ui.js: the helper `LIN` and three `easing:` entries. I recommend it.
3. **"Show time" banner** (85_ui.js:266): 1.8 s for "Pick a food. Fill the gaps with tricks". It is now readable for 1.4 s. I would set 2.6 s (INFERRED, not tested with people).
4. **Banners sideways** still cross the faces, about 1.5 s each. The only other free place is the top strip, where a banner would hide the order and the trick name. I kept the faces version. I did not build the other one.

## 9. What gets worse, and what is not solved

- The guest's portrait and sentence are gone from the order slip on phones. The guest still holds a sign with the order and says the sentence in a bubble for 2.6 s (READ, 76_events.js:81); upright the live slip covers exactly that. Who asked does not matter for play: any dish or trick of that kind fills the order (READ, 76_events.js:82).
- Sideways the food names are hidden while a step runs; only the pictures stay.
- Sideways a perfect trick is told by its gold brush and gain, not by the word "Perfect".
- "Burning!" and "Tap it" tags can cover a face when the food is in the back row (3 faces on the 290 px high stage, two dishes burning at once).
- On the SE sideways the combo number touches the last guest at some moments.
- On the SE upright the buttons are 6 to 7 px apart, not 8.
- The order slip closes by a wall-clock timer (85_ui.js:216), not by game time, so it also runs during pause (READ). Not changed.
- On upright tablets the goal line runs a little over its brush. It does so on the live page too.

## 10. To check on a real phone

1. **Notch and home bar.** I imitated the insets of an iPhone. The host of the published page says that with `viewport-fit=cover` (page.html:5) its iPhone app draws the page under its top bar, and to use it only together with `env()` padding (SOURCED: the host's publishing guide). The patch has that padding on every screen.
2. **Browser bars** that slide in and out in the middle of a shift. The boxes follow; I tested full, normal and 50 px shorter stages, not the sliding itself.
3. **Thumbs.** Do both reach second hand and kiai without letting go of the phone? (INFERRED from their place in the corners.)
4. **Safari.** The styles use `:has()`, `translate`, `mask` and `text-wrap:balance`. Old versions without them lose fine points only: uneven line breaks, a trick name some px lower, no fade at the lower edge (INFERRED).
5. **Reading time** of trick names and banners while you play.

## 11. How I tested

- Harness `tools/h.js`, its phone profiles, plus an iPhone with 50 px less height (`iphoneP50`, `iphoneL50`) and one with notch and home bar (`iphonePfull`, `iphoneLcover`).
- The page's real web fonts come from a local copy in my `lib.js`. The other studies' pictures use narrower replacement fonts, so texts look shorter there than on a phone.
- "Covered" is computed from the drawn letters and papers, not from their outer boxes, against the grill and the heads projected from the 3D scene.
- With `capture:true` nothing runs by itself, so classes set in `frame()` stay as they are. Timing and overlaps in time were therefore measured in the real loop.
- Phones come first and the computer must stay playable: the owner's decision.

Scripts, all in `tools/study/hud/`: `states.js` (HUD situations; add `cb,hc` for the color modes), `real.js` (real play), `sweep.js` (all names, orders, questions), `says.js` (floating texts, shouts), `popt.js` and `yellreal.js` (pop-up time), `ctcall.js` + `contrast.py`, `menus.js`, `train.js`, `names.js`, `capbug.js`, `desk.js` (computer before/after), `pos.js` (boxes). Results in `out/`. `mkreport.py` rebuilds this file from them.
