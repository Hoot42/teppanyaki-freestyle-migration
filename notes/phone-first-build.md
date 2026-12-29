# The phone-first build of December 29, 2026

What was wrong with the December 22 page, what changed, what was checked and what is still open. The long reports behind it are listed in [README.md](README.md).

**How sure is this?** Everything here comes from bots and measurements in an emulated browser with a software renderer. Pictures are right there, speeds only as ratios. No person, no real phone and no real graphics card had tried the build when this was written.

## 1. Why the picture was splotchy on phones and rough on computers

**The automatic quality could only go down.** The old rule (`R.govern`) counted late frames, whatever made them late, lowered the resolution, and never raised it again. Choosing "High" by hand did not undo it either, only a reload did.

- **Phone.** By its source code, Safari on the iPhone holds a page that sits inside another site's page at 30 frames a second until the first touch, and the published game sits inside such a page. The rule took that for a slow phone. After about ten seconds on the title screen the game drew 154x263 pixels for a 390x664 screen, and kept doing so.
- **Computer.** The same rule. One late frame in twenty is enough to end at 507x285 pixels for a 1280x720 window.

`node tools/study/cause/govern.js` replays the old rule and shows the steps.

| suspected | verdict |
|---|---|
| resolution that only falls | the main cause, on both devices |
| cap of 1.6 pixels per CSS pixel | real, minor |
| film grain | minor on phones, the largest flaw left at a computer's best step |
| shadows, blur, 16-bit precision | not at fault |

## 2. What changed

| | December 22 | now |
|---|---|---|
| phone picture, 390x664 screen | fell to 154x263 | 399x680 to 780x1328 |
| computer picture, 1280x720 window | fell to 507x285 | 819x461 to 1920x1080, averaged down |
| part of the grill under buttons and words, phone sideways | 46 to 61 % | 1 to 4 % |
| time with a guest's face covered, phone upright | 100 % | 0 to 1 % |
| graphics work per frame | 100 % | 72 to 93 % |
| WebGL calls per frame | 100 % | 45 % |

**Picture** (`src/20_gl.js`)
- `AutoQuality` replaces the old rule. It times the graphics chip, tells a browser cap, a slow main thread and a slow chip apart, ignores hitches, has a sharp floor and climbs back. A device that is too slow for 60 gets a steady 30 with a sharp picture.
- One extra step above the best (`LUX`), only with proof that there is room: 2 pixels per CSS pixel on phones, 1.5 times the screen's own pixels on ordinary monitors, full resolution (up to 4K) on dense and very large ones.
- Repaired: white flashes from the light trail behind the tool, values that turn into "not a number" on real chips, lights read wrongly by chips with 16-bit integers, a dead picture after the browser takes the graphics away, uneven motion on 75, 90, 144 and 165 Hz screens.
- Film grain went from .035 to .0039, clothes patterns fade out before they flicker, dark tones no longer cut off hard.

**Touch** (`src/00_core.js`, `src/30_verbs.js`)
- The spot under the finger counts. The old pointer floated 34 px above it, so touching the marked spot usually missed.
- The newest finger plays. A resting thumb, an early landing, a late lift and a slide from a food card to the grill all work.

**Camera, layout, words** (`src/20_gl.js`, `src/85_ui.js`, `src/style.css`)
- Upright and sideways cameras of their own; the whole grill is visible.
- Hints, subtitles, trick names and the order slip have places where they cover neither the grill nor the guests, on phones, tablets, square and low windows, with bigger text and for left-handed players.

**Rules**
- The dessert finale failed in about one of four earned finales because a step was still open. Fixed.
- The second hand did nothing in the last lesson. Fixed.
- In a new player's first three shifts the opening step waits up to nine seconds for the first touch; waiting pays nothing.

## 3. Checks on this build

| check | result |
|---|---|
| 24 whole shifts each on six screens (phones, tablet, computer) | no crash, no error, average tips $49.2 to $51.0 (December 22: $49.6 to $50.2) |
| every food (13) and every trick (12) by the practice partner, same six screens | no crash, no error; tricks as on December 22, foods 4 % more tips |
| simulated thumb, real touch events | about 95 % of some 220 food steps, upright and on a small phone sideways (a few more or less from run to run), all 42 trick steps, all 12 short lessons |
| every button of every menu, two phone shapes | 380 presses, none wrong |
| every name and text the game can print, six phone settings (upright and sideways, three with bigger text) | nothing cut, nothing on top of another part |
| 24 shifts on 12 tablet and square windows, 30 shifts in 15 computer windows | hint and subtitle touch nothing at normal text size |
| inside a sandboxed frame of another origin | starts and plays |

With bigger text in small windows the subtitle and the red shout can meet; all words stay readable. On the lowest phone step the drawn edges of the eyes are slightly ragged.

## 4. Choices that can be turned back

| choice | where | to turn it back |
|---|---|---|
| upright, the grill is 20 % narrower, so food is larger | `fx = TF.lerp(TF.fieldMin \|\| .8, …)` in `src/20_gl.js` | `TF.fieldMin = 1` |
| almost no film grain | `grain: .0039` in `src/20_gl.js` | at most .012, else it flickers again (see `gfx-look.md`) |
| pinch zoom is off | `gesturestart` in `src/00_core.js`, `touch-action` in `src/style.css` | remove both |
| slow devices: sharp at 30 instead of blurry at 60 | `steady` in `AutoQuality` | delete the two lines in `down()` that return `steady(true, …)`. Advised against, see section 5 of `perf.md` |
| the first three shifts wait for the first touch | `const wait` in `src/70_tricks.js` | 0 instead of 9 |

## 5. What only a real device can show

1. Leave the title alone for 30 seconds, then play a few minutes: does the picture stay sharp?
2. Lesson 1 with the finger right on the ring.
3. A finger held on the grill for two seconds: no magnifier, no menu.
4. A swipe in from the far left: the browser does not go back.
5. Both ways sideways: the notch and the home bar cover no button.
6. Second hand and Kiai: can the thumbs reach them?
7. Sound after the first tap, and after locking the phone.
8. Warmth after ten minutes.
9. On a computer: sharpness in a window and full screen.

Options → Display shows a line "Picture now" with what the device really draws.
