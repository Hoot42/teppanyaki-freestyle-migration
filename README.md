# TeppanYaki: Freestyle

You are the chef at a hot teppan grill: cook, juggle and throw food to the guests, do tricks between the dishes and keep the crowd with you. Made for the phone first, upright and sideways, and playable on tablets and computers with mouse and keys. One HTML page with its own WebGL2 engine and sound, no libraries; only two web fonts are loaded from outside.

![Phone and computer picture, December 22 build on the left, phone-first build on the right](notes/pictures/before-after.jpg)

## Build and play

```sh
python3 tools/build.py          # joins src/ into index.html, checks syntax and unknown names
python3 -m http.server 8000     # then open http://localhost:8000/index.html
```

The page needs nothing else. `index.html` is not saved here because the build makes it, byte for byte the same every time. The build of December 29, 2026 has the sha256 `09868d0153e0b591ba9be41ad03b4de030c95d69b535d729f2476cf66f1be907`.

Building needs Python 3 and Node (for the syntax check); with `eslint` installed it also finds names that do not exist.

## What is where

| folder | content |
|---|---|
| `src/` | the game: `page.html` is the frame, `style.css` the styles, the scripts run in the order of their numbers |
| `orig/index.html` | the December 22 page as it was published, the yardstick for comparisons |
| `tools/` | build, test harness and checks, see [tools/README.md](tools/README.md) |
| `notes/` | what was found out and why things are as they are; start with [notes/phone-first-build.md](notes/phone-first-build.md) |

| in `src/` | |
|---|---|
| `00_core` | helpers, saves, settings, palette, input (mouse, keys, touch) |
| `10_geo`, `20_gl` | shapes; renderer, camera, automatic quality |
| `30_verbs`, `40_game` | the moves a player makes (press, hold, push, draw, throw, catch); the rules of a shift |
| `50_set`, `51_guests`, `52_food`, `53_chef`, `54_fx` | venues, guests, food, chef, fire and splashes |
| `60_…` to `66_…` | one file per kind of dish, desserts included |
| `70_tricks`, `72_career`, `74_train`, `76_events` | tricks, career and shop, lessons and training room, hidden combos and requests |
| `80_audio`, `85_ui` | sound, made at run time; everything on the screen that is not 3D |
| `90_bot`, `99_main` | the practice partner, who also plays the tests; start and main loop |

## State, December 29, 2026

- The phone-first build is finished and published. It repairs the splotchy picture (the automatic quality could only go down) and reworks touch, camera and layout for phones.
- **Checked by bots only,** with the picture drawn in software. No person, no real phone and no real graphics card had tried it yet. The list of things to look at on a real device is at the end of [notes/phone-first-build.md](notes/phone-first-build.md).

## Working on it

1. Change files in `src/`, never the built page.
2. `python3 tools/build.py`
3. Run the checks that fit the change ([tools/README.md](tools/README.md)). For a change of the rules: `tools/regress.js`, then `tools/regdiff.py` against `notes/regress/`.
4. Phones come first: look at every change upright and sideways, then on a computer.
