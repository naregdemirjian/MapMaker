# The overhaul's pictures (D13000)

`today-*.jpg`: photographs of the app (test browser, an Earth map, 1,916 × 1,118). `design-*.jpg`: designs drawn over
the app's photographs; **not the app**. The plan: `../OVERHAUL_PLAN.md`.

To make them again (the app built, `node dist/server.mjs --port 4317 --projects <folder>` running; `OUT_DIR` a scratch
folder, ending in `/`):

| Script | Makes |
|---|---|
| `today-kinds.mjs 4317` | each kind once, through its ages |
| `today-faults.mjs 4317` | droughts by the coast, the strips of spreading |
| `today-side.mjs 4317` | six of each kind side by side |
| `today-coast-more.mjs 4317` | a kept drought, strikes and accidents on a coast |
| `today-thousands.mjs 4317` | 1,000 and 5,000 strikes, far and near, with frame times (`thousands.json`, kept here as `today-thousands.json`); half an hour |
| `today-empty.mjs 4317` | a frame of the empty map, the yardstick for those times |
| `today-editing.mjs 4317` | the panel, the tool, the Looks page |
| `backgrounds.mjs 4317` | clean photographs the designs are drawn over (`BG_DIR`) |
| `design/draw.mjs [scene…]` | the designs (`BG_DIR`, `OUT_DIR`); the drawing kit is `design/page.js` |
| `design/panel.mjs` | the editing place (`BG_DIR`, `SHOT_DIR`, `OUT_DIR`) |
| `sheet.py out.jpg columns "title" a.png "caption" …` | a sheet of several photographs |

`lib.mjs` opens the app at the user's size and holds the helpers.

## Step 1 (D13001): `step-1/`

Photographs of the app after the step (`1-before-after.jpg` to `8-editing.jpg`), and its scripts:

| Script | Makes |
|---|---|
| `step-1/kept.mjs 4317` | 13 photographs of disasters kept from before; `--compare <before> <after>` says whether two runs are the same to the pixel |
| `step-1/looks.mjs 4317` | one strike and 42 in each look, at three sizes, the seconds of the Realistic look, the extras, a coast town; prints frame times |
| `step-1/film.mjs 4317` | five frames of a film made twice by two fresh drawings and compared; a strip of its frames |

