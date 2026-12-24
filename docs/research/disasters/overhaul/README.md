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

## Step 2 (D13002): `step-2/`

Pictures `1-` to `14-`: the same 300 before and after; 1,000 and 5,000 in each look at four sizes, playing and after;
through time; a film's strip; the map view; the globe; the panel.

| Script | What it makes |
|---|---|
| `step-2/war.mjs 4317 --count 1000 [--looks ...] [--views ...] [--when during,after,h3,d7] [--extras smoke,fallout] [--mode map] [--time]` | a war placed on 130 cities and bases over six hours, photographed in each look and size; `--time` prints frame times |
| `step-2/before-after.mjs 4317 <tag>` | the same 300 single strikes over Europe in each look (run on the build before and after) |
| `step-2/film.mjs 4317 [look] [count]` | five frames of a war's film made three times and compared; a strip of its frames |
| `step-2/ui.mjs 4317` | the brush, the attack's panel, a look and its undo, a kept attack given the new look |
| `step-2/globe.mjs 4317 <look> <lon> <lat> <km up> <name>` | the war on the globe (a fresh visit a picture) |

## Step 3 (D13003, D13004): `step-3/`

Part A, the settings of how a strike plays (`a-1-one-strike.jpg` to `a-4-own-picture.jpg`):

| Script | Makes |
|---|---|
| `step-3/play.mjs 4317 [--many]` | one strike with each setting changed, its seconds held; `--many`: a brushed 1,000 with them, with frame times |
| `step-3/same.mjs <port>`, `same.py <before> <after>` | 20 photographs of looks without the new settings, for the build before and after; the comparison to the pixel |
| `step-3/more.mjs 4317 <a picture file>` | "More" in the strike's panel worked by hand, an own picture as the sign, one undo |

Part B, the Symbol look of every other kind (`b-1-every-kind.jpg` to `b-9-a-condition-as-an-outline.jpg`):

| Script | Makes |
|---|---|
| `step-3/kinds.mjs 4317 [once] [six] [many] [mixed views time]` | every kind once; six of a kind; 300 of a kind at three distances with frame times (`KIND=wildfire` for one kind); every kind together at four distances, in the map view and through time |
| `step-3/hand.mjs 4317` | each kind placed with the tool, pressed on the map, its look changed in its panel for one and for all of its kind, a kept one given its sign; the clicks counted |
| `step-3/same-kinds.mjs <port>`, `same.py <before> <after>` | every kind without a ready-made look, for the build before and after; the comparison to the pixel |
| `step-3/globe.mjs 4317` | the kinds on the globe |

## Step 4 (D13005): `step-4/`

Land and sea, and how things spread (`a-drought-before-after.jpg` to `l-floods-in-their-colours.jpg`):

| Script | Makes |
|---|---|
| `step-4/spread.mjs <port> [coast] [views] [drought] [fade] [fire] [flood] [lava] [streak] [many] [same] [globe]` | each spreading kind at three sizes on coasts, as strips of frames through its life; 300 by the brush at three distances; the same moment asked twice; the globe. `LOOK=colours` in its colours, `KEPT=1` as kept from before, `BEFORE=1` on a build before D13005 |
| `step-4/moment.mjs <port> <kind>` | what a new moment costs with 300 by the brush: each drawing of the conditions, the signs, whole still frames |
| `step-1/kept.mjs`, `step-3/same.mjs`, `step-3/same-kinds.mjs` with `same.py` | run again on the build before and after: kept ones to the pixel |

## Step 5 (D13006, D13007): `step-5/`

Photographs of the app: each kind through its play and its days (`a-` to `c-`), close up (`d-`), six of a kind (`e-`),
hundreds (`f-`), all kinds together (`g-`), the map view and the globe (`h-`), each kind as before, as its Symbol and
as seen from above (`i-`), the panel (`j-`).

| Script | Makes |
|---|---|
| `step-5/strip.mjs 4317 '<json>'` | one of a kind in its Realistic look (or its Symbol, or as one was placed before these looks) through its seconds and its days, in the terrain view, the map view or on the globe (what to ask for: the top of the file) |
| `step-5/many.mjs 4317 '<json>'` | hundreds or thousands of a kind, or of all kinds together, by the brush, far and near, with frame times |
| `step-5/life.mjs 4317 '<json>'` | a flood, a fire, a drought living its days on the screen after "Play"; a look tried by pointing at its picture |
| `step-5/panel.mjs 4317 [kinds]` | each kind placed with the tool, its panel, "More" open, a part switched off, a colour changed, each one undo |
| `step-5/seams.mjs 4317 '<json>'` | a piece of a large poster drawn in one go and in the pieces a poster is drawn in: how far they differ |
| `step-5/passes.mjs 4317 '<json>'` | the conditions exported by themselves laid over the map without them, beside the full picture; which layer's own pictures hold the looks |
| `step-5/kept-project.mjs make 4318 <name>`, then `see 4317 <name>` | a project with every kind in every way it could be kept, saved by the build before, opened and photographed in each build (`ONLY=<part of a name>` for some of the pictures); `same.py` compares. The truest test: the scripts below place anew with each build's own command, and an impact placed anew has a dry crater since D13007 |
| `step-1/kept.mjs`, `step-3/same.mjs`, `step-3/same-kinds.mjs` with `same.py` | run on the build before step 5 and after: kept ones to the pixel (`lib.mjs` opens a window whose map is 1,916 × 1,118) |

## Step 6, first half (D13008, D13009): `step-6/`

What was sent back after step 5 (`a-*.jpg`: before above, after below) and missiles, placed conditions, looks of one's
own and a strike taken out (`b-*.jpg`). Part A's pictures are made with `step-5/strip.mjs` and `step-5/many.mjs`.

| Script | Makes |
|---|---|
| `step-6/missiles.mjs 4317 '<json>'` | one missile, a salvo of dozens or hundreds in a look (or as before the looks), through its flight, with strikes at its end or none, far and near, terrain or map view, with frame times |
| `step-6/conditions.mjs 4317 '<json>'` | conditions placed by themselves, as colours or outlines, named or not, a few and many |
| `step-6/panels.mjs 4317` | the new panels pressed as a user presses them (a condition, a missile, a disaster's "My looks", Alt+click on one of an attack); each line says ok or FAIL |

## Step 6, second half (D13010): `step-6/`

The globe, films and exports, and the test through everything (`c-*.jpg`; `c-1-before-after.jpg` is the same scenes as
`today-*.jpg`, before and now).

| Script | Makes |
|---|---|
| `step-6/globe.mjs 4317 [looks] [close]` | every kind, a salvo and two conditions in each look on the flat map and on the globe at the same moments (playing, day 12, day 200); the globe entered once, every change made while it is open |
| `step-6/films.mjs 4317 [look] [twice] [strip] [large]` | a film's frames of the scene made three times and compared to the pixel; a strip; a frame at 1,920 and 7,680 across |
| `step-6/exports.mjs 4317 [look]` | a still export made twice (its files' checksums), and a shot in the Presentation |
| `step-6/through.mjs 4317` | by hand through the interface: one of every kind, every condition, missiles drawn; each look changed by its row; all of a kind; says ok or FAIL |
| `step-6/launch.mjs 4317` | a salvo by hand: missiles drawn, launched from their row with strikes, one undo |
| `step-6/war.mjs 4317 [a,b,c]` | by hand with the brush: an attack of 1,000 (a), of 5,000 (b), a mixed war (c) through its hours and months, in each look and view, with frame times and a film's frames made twice |
| `step-6/before-after.mjs 4317`, `before-after.py <folder> out.jpg` | the scenes of `today-*.jpg` with the look before, the Symbol and from above; the sheet |

`scene.mjs` holds the scene the first three share. The poster's joins: `step-5/seams.mjs` with every kind.

`lib.mjs`: `globe(lon, lat, altKm, days, wait)` is the globe's camera; `run(fn, arg)` runs `fn(m, s, arg)` in the app (`m`:
`window.__mapmaker` with `bench.commands`; `s`: the store). An undo goes by the server: wait for `!s.stepping` before the
next command.
