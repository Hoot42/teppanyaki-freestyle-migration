# Notes

Start with **[phone-first-build.md](phone-first-build.md)**: the cause of the splotchy picture, what changed, what was checked, which choices can be turned back.

Below are the study reports it rests on. Eight studies ran side by side on December 29, 2026: four on the picture, four on camera, layout and touch. Two of them (`challenge-…`) had only one job, to prove the others wrong.

| report | question |
|---|---|
| [perf.md](perf.md) | What does a frame cost, why does the picture fall apart, how does it run without that? The design of the new quality controller |
| [gfx-precision.md](gfx-precision.md) | What does a real graphics chip do differently from the test machine? |
| [gfx-look.md](gfx-look.md) | What does the eye see: error of each quality step, grain, patterns, edges |
| [challenge-gfx.md](challenge-gfx.md) | Which of these claims hold? |
| [framing.md](framing.md) | What does the camera show on phones, and which camera fits? |
| [hud.md](hud.md) | Buttons and words over the picture |
| [touch.md](touch.md) | Can a finger do what the game asks for? |
| [challenge-play.md](challenge-play.md) | Do camera, layout and touch fit together? |

**How to read them**
- They were written before the build was put together. "Live", "shipped" and "today" mean the **December 22 page** (`orig/index.html`), and line numbers are those of its source (first source commit). "Patch" and "candidate" mean a proposal; the build contains the merged and corrected version, not always the wording of the report.
- Labels: MEASURED = run in an emulated browser with a software renderer. SIMULATED = the real code on a model of a device. READ = read in the code. SOURCED = from documents or browser source. INFERRED = a conclusion about real devices.
- The measuring scripts they name are in `tools/study/`. Not saved: the patches and candidate pages (`tools/scratch/…`, `*.diff`; the result is in `src/`), several hundred one-off test scripts, and the pictures (`shots/…`, about 15 GB).

**`regress/`** holds results of the bot regression (`tools/regress.js`): `dec22-…` is the December 22 page, `dec29-…` the present build. Compare a new build with them (`tools/regdiff.py`).

**`pictures/before-after.jpg`** comes from `tools/beforeafter.js` and `tools/basheet.py`.
