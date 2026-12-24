# b3: the new look in the real map (step 3a, D3011)

The app itself in the test browser at the user's map size, look 6 on (a test hook), driven by `app.ts`; its pictures are `../b3-*.jpg`. After a build:

`B3_PORT=4541 node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b3/app.ts <stage> [arguments]` (from the project's folder; what it prints and photographs is in `e2e/output/b3-<port>`)

| Stage | What it does |
|---|---|
| `all [on\|tiny\|off] [quick 0] [above,side,turn,zoom]` | the Milky Way from opening to rest, the views, a turn, the zoom; times, memory (on: some six minutes) |
| `turned`, `same`, `turning [on\|off] [seconds] [latitude]` | a slow turn in three moments; one view moving and at rest; a frame's time in a turn (28 degrees above the disc if not said) |
| `close` | closer than the whole galaxy's cells reach: that nothing breaks |
| `points`, `waits`, `trace`, `slow` | how many stars a moving picture draws at each zoom; what the work waits for |
| `dials`, `lost`, `skies`, `own`, `studio`, `hand`, `presentation` | the look dials, a lost card, light skies and charts, own galaxies, the studio over a map, click, drag, wheel and Plan, a shot |

`tiny`: small galaxies, made in 45 s. `quick`: how moving pictures are made (0: as on a fast card; left out: as this computer can). The area's browser test runs with
look 6 on by `GALAXY_LOOK6=tiny`. `sheet.py` lays pictures side by side (the map's part of a screenshot: `304,68,1258,830`).

## Step 3b (D3014): close in, and every other picture

More stages of `app.ts`:

| Stage | What it does |
|---|---|
| `zooming [on\|tiny] [1.5,2.5,3.5] [speed]` | a zoom towards one place: at each nearness photographed while it moves, as it stops, and at rest (`../b3-14-*.jpg`) |
| `render [on\|tiny] [2400x1400] [tile] [zoom]` | a "Photo-like picture" stopped half way by the status bar and taken up again, against the same made at once |
| `opening [on\|tiny] [1.1,1.5] [degrees a frame]` | a map opens: what is there when, from the whole galaxy's own cells first, then from pieces; three slants, a turn, passing over to the finer ones, out again; memory |
| `small [on\|tiny] [seconds]` | the project's first page (map cards), the poster window, the studio's gallery so many seconds after opening |

**The finer pieces** (`src/space/galaxy6-near.ts`): 1,024 cells a side, two cells more on each edge, 5.81 MB each on the card, 32 kept: 186 MB, whatever is looked at (as many as the coarsest level needs for any view from 15 parsecs a pixel on). What they are made with (45 MB) and a second haze while it
is made (57 MB) go again. The whole galaxy keeps 30 MB for them (the diffuse gas, the wide light).

**How they are matched to the whole galaxy** (`TIGHTER`, `DENSER` there): one place photographed with the whole galaxy's cells and with each level's pieces, seen from above; the share of light the dust takes and the pink light of the ground are to
stay. The Milky Way: dust within a fiftieth, pink within a tenth, at all five levels. Two others with the same numbers: dust 1.00 to 1.11 of the whole's, once 1.16; pink 0.51 to 1.09.

**The small arches** (the look's worst known fault close in) came from the height of the sheet the threads lie in: it heaves by small waves within a few hundred parsecs, and a sheet a few parsecs deep then folds over itself where it is seen aslant.
The pieces take the same height blurred by 0.35 kiloparsecs, without the small waves (`CALM`).

**Tried and not kept: the whole galaxy's own dust calmed in the same way**, so that nothing at all changes as the pieces come in. Two tries (0.35 without waves; 0.15 with four tenths of them): the arches go, and with them the ragged dust that makes
the whole view rich; the middle looks smeared. The first view stays as it was accepted.

**Whole views from pieces** (`WIDE_PIECES`; the parent's choice, `../b3-17-*.jpg`): the 32 of the first level, of which only the cells twice and four times as wide are kept (1.6 MB each, 51 MB). They serve every view of more than 18.6 parsecs a pixel, and lie under the finer ones until those are there. Turned back by `wides` in `WHOLE`
(`src/space/galaxy6-make.ts`). Small galaxies (map cards, thumbs) have none: their own cells are 39 parsecs wide, and a card differs from the map made small by 0.4 to 0.7 of 255.

**The dark lanes** (`../b3-18-*.jpg`) were paler from the pieces. Measured from above, cell by cell: the dust is the same (in the lanes 2.26 against 2.29, the same contrast at every width from 13 to 200 parsecs, correlation 0.98 to 1), but the calmed sheet is 12 parsecs deep where the whole galaxy's is 43 with waves of 34: so more stars stood
before it (light of young stars left in the lanes 0.525 against 0.488, of old ones 0.590 against 0.574). What the calming takes (`UNEVEN_FS`: the square of what lies between the two heights, blurred as far) is now in the sheet's depth: 0.477 and 0.578. All of it in whole views, 0.31 in the first level, none from the second on, as the clouds' own depth goes
(`roughly`): the step from whole views to the first level is half as large as without (0.69 of 255 against 1.24).

**A large picture** (`src/space/galaxy6-final.ts`) is the map's view first (what counts in the map's pixels: the lens's glow, the holding back of the bright middle), then parts of 1,024 pixels, each with the pieces its own pixels ask for, all of one
level. **A small one** is the map's picture made small.
