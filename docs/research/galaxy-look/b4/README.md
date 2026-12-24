# b4: the default Milky Way's lot, trials of the look, its picture from above (D3012, D3013, D3015)

Galaxies made and photographed by the app's own code in the test browser, to compare by eye.

- Milky Ways by one lot after another (85 s each): `node run.mjs <folder> lots <first> <last> '{}' 90,180,0.153 28,-60,0.45` (views: latitude, longitude, zoom, and where the view looks, in units).
- Other numbers of the making: `'{"set":{"glow.steep":0.16}}'`; another kind of the study's: `'{"of":"m51"}'` (also `fleecy`, `lens`, `ragged`; give one lot, it is not used).
- Other smooth lights of one made galaxy, seven seconds a picture in place of eighty for each galaxy: `node run.mjs <folder> bars <list.json> 90,180,1.0 28,-60,0.45` (`list.json` in the folder: `{"make":{"set":{}},"sets":[["now",{}],["soft",{"light.bar":300}]]}`; 1,278 by 746).
- **Many of the studio's galaxies** (step 6a): `node run.mjs <folder> dials <list.json> <soft|tiny|draft|whole|old> 958 700 90,180,0 28,205,0` (`list.json`: `[["name",{"of":"studio","dials":{"winding":30}}], ...]`; `studio`: as the Galaxy Studio opens; `soft`: the picture while a dial moves, 2 s each; `tiny`: finished, small, 35 s; `whole`: 80 s; `old`: the look before, 12 s). Beside them `<list>-shapes.json`: where each one's shape says its arms lie (radius units, x and y).
- **The studio itself in the test browser** (step 6a): after a build, `B6_PORT=4571 node --disable-warning=ExperimentalWarning ../b6/studio.ts <stage> [tiny|on|off]`: `drag` (a dial dragged, then left alone; its pictures), `answers` (how long a step waits), `light` (a dial of the middle on a finished galaxy), `round` (Use pressed early or late, Before), `again` (closed and opened again), `fails` (a making that fails); (step 6b) `start <on> <id> "<lat,lon[,zoom]> ..."` (a start as a map has it, until it is finished), `dials <on> <id> "halo=0.6 warp=0.3 ..." [side]` (each dial put that far along its way: how long until it answers, its quick and its finished picture; alone on the computer, or the times mean nothing), `trace` (every picture and thing begun after a dial), `tiles` (a render in small tiles against one piece), `frames` (a film's frames and a see-through one).
- A start or little galaxies on the bench: `["name",{"start":"sombrero"}]`, `["name",{"of":"studio","little":{"count":8,"size":0.3,"kind":0.4,"dist":1.6}}]`.
- The soft picture beside the draft and the finished one, with each one's exposure: `node run.mjs <folder> soft <m51 or another> soft,draft,whole 28,205,0`.
- The pictures come as raw bytes (`.bin`, top row first, 1,916 by 1,118, three bytes a dot).

**The picture from above that comes with the software** (`data/galaxies/milky-way.webp`, and made small `milky-way-small.webp`): make both again whenever the default Milky Way or the look changes. After a build: `B3_PORT=4565 node --disable-warning=ExperimentalWarning app.ts above 4096 <file>.png` (the app's own large picture, straight from above, without a sky; 8 minutes here), then `python3 flat.py <file>.png <repository>/data/galaxies`. (The first one, made from the study's camera, was a mirror image: compare a new one with the map as it opens, `app.ts opens`.)

**The app itself** (after a build; what it prints and photographs is in `e2e/output/b4-<port>`): `B3_PORT=4561 node --disable-warning=ExperimentalWarning app.ts <stage>`

| Stage | What it does |
|---|---|
| `user [1 2 3 ...]` | the app as the user has it, nothing set by the test: a new Milky Way as it opens, from above, from the side, low, over an arm, close in |
| `first [shipped\|on\|tiny\|off]` | as a map opens, the Star systems tool, from the side, the Whole map button |
| `opens [shipped] [0.4,30,60,200]` | what is seen so many seconds after a map opens: the picture from above, then the galaxy |
| `passing [tiny] [40] [moved]` | the one passing into the other, forty times slower; `moved`: begun by a turn of the map while the galaxy is still a draft |
| `flat` | without 3D graphics |
| `above [4096] [file]` | the picture for `flat.py` |

`node globe-far.mjs <folder> <port> on` (or `off`: today's): the globe let out to the whole galaxy.
