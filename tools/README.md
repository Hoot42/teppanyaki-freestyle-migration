# Tools

Everything runs in an emulated browser (Playwright with Chromium) whose graphics are drawn in software. **Pictures are right, speeds are only good for comparing two versions.** No check here replaces a look on a real phone.

Needs: Node with `playwright` (and `eslint` for the name check), Python 3 (`Pillow` for the picture sheets). Paths of pages are inside the project folder, for example `index.html` (the build) or `orig/index.html` (the December 22 page). Pictures go to `shots/`, results to `out/` folders; neither is saved in git. One browser takes about one processor core, so not more than two or three at once.

`python3 tools/getfonts.py` once fetches a local copy of the two web fonts. Without it the words are set in a system font and come out in other widths than on a real device.

## Every day

| command | what it does |
|---|---|
| `python3 tools/build.py` | `src/` to `index.html`, syntax and names checked |
| `python3 tools/split.py page.html folder` | the way back: a published page into source files |
| `node tools/regress.js index.html <tag> <profile> levels` | the practice partner plays 24 whole shifts, all 20 tables and four with a weak partner (also `foods`, `tricks`); result in `notes/regress/` |
| `python3 tools/regdiff.py a.json b.json` | what changed between two such runs. The same build gives the same numbers every time (the browser's code optimizer is off for that). After a change single shifts scatter, so look at the averages |
| `node tools/gallery.js index.html <tag> iphoneP,iphoneL all` | pictures of every menu and of play |
| `node tools/checks/buttons.js index.html iphoneP new` | presses every button of every menu for real |
| `node tools/layout/names.js iphoneP index.html <tag>` | every name and text the game can print: cut off, or on top of something? |
| `bash tools/touch/suite.sh index.html <tag>` | a simulated thumb does lessons, food and tricks with real touch events; three browsers at once, so run nothing beside it |

`h.js` is the harness: `H.open(profile, {html, capture, opts, save})` gives a page. With `capture: true` the page has no loop of its own: `TF.debug.advance(seconds)` steps the game, `TF.debug.draw()` draws. Profiles: `iphoneP/L`, `sePortrait/seL`, `pixelP/L`, `smallP/L`, `ipadP/L`, `desk`, `deskBig`, `deskSmall`. Many checks also take a size such as `1280x720`, with `b` for bigger text and `l` for left-handed.

## Picture and speed

| script | question |
|---|---|
| `simlux.js [phone\|pc\|big\|high]` | what does the automatic quality do on model devices? |
| `checks/clocks.js`, `checks/waits.js`, `checks/quality.js`, `checks/hi.js` | the same on odd clocks, after hiccups, in the running page, by hand |
| `lux.js`, `checks/tone.js`, `checks/five.js` | quality steps against an ideal picture; the same moment on several pages; five venues |
| `even.js`, `dtsim.js` | is motion even on 60 to 165 Hz screens; do the rules care about the step length? |
| `checks/boot.js`, `checks/startsizes.js`, `checks/dpr.js`, `checks/sizes.js` | loading; odd window sizes at the start; scaled monitors; picture sizes |
| `checks/lost.js`, `checks/lostloading.js`, `extras.js` | the browser takes the graphics away |
| `checks/materials.js`, `checks/leak.js`, `checks/lens.js`, `checks/realloop.js` | broken numbers, leaks, things glued to the camera, the real loop on a virtual clock |
| `beforeafter.js`, `basheet.py`, `sheet.py`, `grid.py`, `wdiff.py` | picture sheets; a readable diff of long lines |

## Touch (`touch/`)

`lessons`, `foods`, `tricks`, `shift` play with the finger of `brain.js` and `player.js`. The others ask one question each: `palm`, `resting`, `twothumbs`, `twofinger`, `shorttap`, `edges`, `wrong`, `interrupted`, `parhold`, `turned`, `ontodish`, `slidecard`, `slidedish`, `reach`, `hits`, `lefthand`, `menus`, `fuzz` (a toddler with four fingers), and for the first visits `real`, `waysin`, `firsttouch`, `secondvisit`, `double`, `oldsave`.

## Layout (`layout/`)

`names`, `states`, `training`, `menus` measure every text, every state of the display, every lesson step and every menu. `hud`, `hintbox`, `subtitle`, `panel`, `cover`, `plate`, `lesson13`, `shoutpic`, `fit` watch whole shifts for things that lie on each other. `keys` checks the key letters after a key was changed. Two more stand in `checks/`: `shop` (are all buy buttons in reach on a sideways phone) and `talkover` (do a guest's bubble and the chef's subtitle ever meet).

## Mouse and keyboard (`mouse/`)

`old` stands for the December 22 page, `new` for the build: `drill`, `tricks`, `shift`, `inputs`, `hudbuttons`, `binds`, `hybrid` (touch and mouse on one device), `loop` (window switched, hidden, resized), `frame` (inside another page), `request`, `requestcard`, `results`.

## Things that must not get stuck (`robust/`)

`monkey` and `monkeytraining` press at random. `pauseverbs`, `countpause`, `stuck`, `stucktouch`, `optionsinplay`, `dessert`, `launch`, `talk`, `oldsave` each try one way to get into trouble.

## Helpers

`lib.js` in each folder opens the page for its checks. `touch/brain.js` is the simulated finger, `touch/player.js` decides what a careful person would do, `touch/page.js` prepares first visits, `mouse/drv.js` moves a real mouse, `layout/inpage0.js` and `inpage.js` measure inside the page. `checks/saves.js` holds saved games for tests (new player, in the middle, everything owned), `checks/simcmp.js` the model of a device, `layout/names-all.json` and `prompts-all.json` every name and every question of the game.

## Studies (`study/`)

The measuring scripts behind the reports in `notes/`, kept as evidence and not maintained: some of them look for parts of the December 22 page that no longer exist. `study/cause/govern.js` shows the cause of the splotchy picture.
