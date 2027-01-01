# Invented land built from the real Earth: the plan and its trials (D4037, D4038)

The user's idea of 29 December 2026: a library of labelled pieces of the real Earth, and every invented map built
out of them in layers. **`PLAN.pdf` is the plan as the user got it, in its second version** (14 pages, D4038;
`plan.html` is its source, `pictures/` its pictures and the first version's, `node kit/pdf.mjs plan.html PLAN.pdf`
makes it again). The
user's words: `REQUEST.md`. **Step 1 is built in the app** (31 December 2026, D4040 to D4043; `STEP1.md` was its brief): the
sheet of numbered pictures for the user is `pictures/step1/SHEET.pdf`, its kit `kit/step1/` (below). **Step 4A, mountains as
ranges, is built too** (D4045 to D4051; `STEP4A.md` was its brief; the sheet: `pictures/step4a/SHEET.pdf`; its kit
`kit/step4a/`, below). **The third round, mountains by the size of their cause, is built** (1 January 2027, D4053 to D4058;
`STEP4B.md` was its brief; the sheet: `pictures/step4b/SHEET.pdf`; its kit `kit/step4b/`, below). **The fourth round, the
mountains' last faults, then coasts and islands, is built** (1 January 2027, D4060 to D4065; `STEP4C.md` was its brief; the
sheet: `pictures/step4c/SHEET.pdf`; its kit `kit/step4c/`, below). Of step 4 the coast's mark, the joins on land and a
plateau's real edge are open (D4065); steps 2, 3 and 5 to 8 are not built. **The fifth round** (1 January 2027, D4067 on;
`STEP5A.md` was its brief; the sheet: `pictures/step5a/SHEET.pdf`, 139 pages, and `SHEET.html`; its kit `kit/step5a/`, below), **built**: how rivers are
drawn (D4067), a planet's high lands from whole real high lands (D4068; the marks on height not reached), the open
sea's floor from real sea floor (D4069; hot spots' chains not built). The land's version is 5.

## The design in short (second version)

1. **One choice, followed down.** The largest real piece that fits is chosen once, at cells of 10 km. Its recipe
   (which real place, turned and mirrored how, cut where, stretched how much) then lays every finer level from the
   same place: no new choice. Smaller pieces only where a piece does not fit, the kind of land changes, along joins,
   or where the user paints.
2. **Where the heights come from**: for choosing, the app's shipped Earth (10 km); down to 1 km, a packed library of
   the Earth's land (step 2); closer, the Terrain Tiles through the Earth map's own local data service (to zoom 12).
3. **A piece keeps its own sea level** (rule `scale` in `kit/dress2.py`): its heights times a smooth factor that
   brings its broad height to the map's. The stretch must stay small (seen: 2.4 times looks false close in), so
   pieces of about the right height are preferred.
4. **First pieces of about 1,300 km**, the map's own shape trusted only above some 600 km for a simulated planet (its
   foundation's cells are 223 km); closer for a coast the user drew; "as drawn" adds nothing.
5. **Two labels on every place of the Earth**: how it looks (measured from the heights) and why (from maps of the
   Earth: kind of ground, plate line nearby, climate, ice). A simulated planet knows the same "why" per place.
6. **Joins**: neighbours agree in kind, the cut runs along a natural line, small pieces close it; a valley cut off
   gets an outlet carved or becomes a lake by the climate; rivers are traced again on the finished land.
7. **The marks come first** (page 13 of the PDF), the same at every step.

## What the trials showed (all outside the app, rough)

| Trial | What | Result |
|---|---|---|
| Country layer on the Earth | Europe and the Mediterranean (4,960 km, cells of 10 km), every shape under some 300 km smoothed away, rebuilt from 100 blocks of 640 km out of the app's own shipped Earth, none from within 5,000 km | Coast 68,070 km of the true 76,310 (smoothed: 30,730); islands 64 of 75 (smoothed: 1); 2 s |
| Landscape layer on the Earth, by shape alone | The Alps (760 km, cells of 1 km), every shape under some 80 km smoothed away, rebuilt from 160 km blocks of 50 other regions | Soft: middle slope 0.75° and steepest tenth 4.1°, against the true 2.2° and 14.6° |
| The same, told how rough each place should be | The roughness of the true land, block by block of 20 km, as a second thing to match | Sharp: 1.7° and 10.0°. Fault: the plain by the sea broke into pools |
| A planet's continents (planet 11, High) | Three squares of 4,960 km | Real bays, capes, islands, plains; coast 35,200 to 40,630 km, 20,460 to 36,110 km, 57,750 to 76,610 km |
| A planet's range | 1,240 km at 1 km, from 54 regions | Steepest tenth 15.2° against 9.4° today; 9 s |
| Water | Hollows filled lowest first, rivers traced | 6.5 to 10.2 % of rebuilt land in hollows over 10 m (the real Alps' raw heights: 7.1 %; the planet today: 1.1 %); rivers cross filled hollows in straight lines |
| **A: how a piece is brought to the map's broad shape** (`trialA.py`) | The Alps (1 km, told the roughness) and Europe (10 km): the piece's detail added (`add`, the first trials); added but faded near sea level (`anchor`); the piece's own heights times a smooth factor (`scale`); chosen as `add`, laid as `scale` (`mix`) | Alps, small pools shut in by land as a share of the land: truth 0.049 %, `add` 0.541, `anchor` 0.207, **`scale` 0.039**, `mix` 0.217. Hollows: truth 7.1 %, `add` 9.9, `anchor` 9.7, **`scale` 7.4**, `mix` 9.8. Slopes `scale` 1.61° and 9.82° (`add` 1.7 and 10.04). Europe: `scale` coast 65,670 km (86 %), 71 of 75 islands, pools 0.110 % (truth 0.112); `anchor` 77,650 km but 114 islands. Seen with `scale`: one straight join where sharp mountains met soft hills |
| **B: follow down** (`trialB.py`) | Europe's country layer at 10 km (`scale`); a window of 960 km laid again at 1 km from the same real places by the same recipe | 4 s from 9 pieces of 6 regions; real hills, valleys and river networks; faint joins; hollows 10.1 % (the true window 5.9 %), pools 0.025 % |
| **C: are the planet's heights out of proportion?** (`trialC.py`) | Smoothed land heights by share of land, planet 11 beside the Earth | No: 20/45/70/90/95/99 % of land below 120/277/465/1,560/2,519/4,247 m (the Earth 155/353/689/1,376/1,942/4,465). What differs is the form: patches, not belts. A remap to the Earth's proportions changed little: not kept |
| **D: larger first pieces** (`trialD.py`) | Pieces of 1,280 km under a handover of some 600 km (σ 20 cells), beside 640 km under 300 km, on the same 4,160 km | Europe: coast 56,760 km and 66 islands of the true 65,070 and 70 (640 km: 55,970 and 66). Planet 11's continent: coast 45,290 → 59,530 km, islands 21 → 81, land 60 → 54 % (640 km: 55,150 km, 56, 56 %); laid in 0.2 s |
| **E: one land from far to very close** (`trialE.py`) | The continent of D; windows of 960 km, 96 km and 29 km inside one piece (south-west Alaska, mirrored and turned) laid at 1 km, 100 m and 30 m from the Terrain Tiles, by the same recipe | 0.8 s, 0.7 s, 1.3 s (tiles fetched); real valleys and single mountains at 30 m. Where the factor was 2.4 (a window in the Katmai mountains) the steepest tenth of slopes was 45° at 100 m: false. Thin straight edges between surveys show in places (the real data's own) |

What made it work where November's borrowing failed (`docs/PLANET_DETAIL_RESEARCH.md` §10.4): whole large blocks
chosen once (not 8 × 8-cell patches at every halving), cut in along the cheapest line through the overlap (not
averaged), a library from the whole Earth.

**The lessons that shape the design**: the broad shape alone does not say what kind of land a place is (labels);
a real piece must keep its own sea level (water); a planet's foundation knows nothing under some 450 km (larger
first pieces); the same real place can supply every finer level (one choice).

## Looked up for the plan (29 December 2026)

- **The relief**: `makeRelief` (`src/ui/planet-relief.ts`), `RELIEF_VERSION` 10. A valid relief file of another
  maker would be shown; the ground's colours, lakes, frozen sea and the map's rivers are made again from its heights
  on loading, and the globe draws the map's heights. Four reliefs are kept a project.
- **Close-ups never read the relief's heights**: `closeUpStack` and `closeGrid` (`src/ui/planet-closeups.ts`) call
  `makeCloseUp` (`src/planet/detail/closeup.ts`), which runs the erosion model again for each tile (levels 5 to 8,
  about 1.2 km to 150 m), keyed by the foundation, the relief's version and `CLOSEUP_VERSION`. New land needs its
  own provider there and its own key.
- **After sculpting, close-ups are off** (`MapView.tsx`: `!strokes.length`; exports alike).
- **A quick planet** is 2,048 × 1,024 cells (some 20 km), made again from its settings, only smoothed close in.
- **The Earth's richer relief (D359)** is kept from planets by one line of `src/domain/commands.ts`.
- **The Earth map's close detail** (`src/terrain/detail.ts`, the Earth area's: use, do not edit): Terrain Tiles on AWS
  Open Data, zoom 6 to 12 (38 m at the equator), through the local data service, which keeps what it fetched; the
  whole Earth at zoom 7 can be prepared (0.7 GB, `src/server/terrain-prepare.ts`); zoom 6 and coarser are smoothed
  by their maker (D355); beyond 59.2° N and 41° S the app lays other tiles (D2001).
- **What a simulated planet knows of each place** (10,242 cells of some 223 km): plate, kind and age of crust, its
  thickness and sediment, the kind and rate of a plate boundary, tags of the crust's origin, the boundaries as
  lines, volcanoes as points, 12 kinds of rock, monthly climate, ice, runoff, rivers, lakes, biome.
- **Size, measured** on the 54 regions (mountain-heavy; lzma on predicted differences): all the Earth's land at
  cells of 1 km 104 MB at steps of 1 m, 87 MB at 2 m, 72 MB at 4 m; at 2 km 31, 27, 22 MB.
- **Hosts a cloud session reaches** (asked for headers only): the Copernicus 90 m heights, USGS GMTED2010 (public
  domain), GEBCO, SRTM15+, zenodo, the Terrain Tiles. NOAA's ETOPO 2022 file host gave no answer. Licences are to be
  confirmed at step 2: only data that may be sold with the app.

## The kit (`kit/`)

Python 3 with numpy, scipy and Pillow; run with `python3 -I`. Scratch folders by environment: `LBE_OUT` (results and
the trials' inputs; default `out`), `LBE_TILES` (fetched height tiles), `LBE_EARTH` (the app's Earth as plain numbers).

```sh
node kit/earth-heights.mts $LBE_EARTH                       # the app's shipped Earth (4096 x 2048) as int16
python3 -I kit/sources.py                                   # 54 real regions of 800 km at 1 km (fetches Terrain Tiles)
python3 -I kit/trial2.py earth 15 42 e1 lin                 # the country layer's test on the Earth
node kit/planet-heights.mts <a kept planet's .mmr> 12 12 2480 10 $LBE_OUT/p11-A.f32   # a planet's land as a square (B: 72 14, C: 20 -42)
python3 -I kit/trial2.py planet $LBE_OUT/p11-A.f32 496 a1 lin   # ... dressed in country pieces
python3 -I kit/trial1.py region alps ea alps,apennines,dinarides,pyrenees          # the Alps by shape alone
KIND=true python3 -I kit/trial1.py region alps eb alps,apennines,dinarides,pyrenees # ... told the roughness
python3 -I kit/figures.py layers; python3 -I kit/figures.py page                   # the two explaining pictures
python3 -I kit/trialA.py alps add anchor scale mix; python3 -I kit/trialA.py europe add anchor scale mix
python3 -I kit/trialB.py 112 208; python3 -I kit/trialC.py A B; python3 -I kit/trialD.py A
python3 -I kit/trialE.py build; python3 -I kit/trialE.py win z2b 0 320 96 960 z3b 61.2 362.2 9.6 960 z4c 65.36 367.76 2.88 960
```

`dress.py` is the first trials' builder (the handover by a smoothing, the match by coarse shape and roughness, the
cut, eight turnings); `dress2.py` the second (the ways to bring a piece to the map's shape, each block's weights
kept for laying finer cells, the count of pools); `rivers.py` the water test, `shade.py` a stand-in for the terrain
view, `tiles.py` the Terrain Tiles. A planet's kept land comes from `satellite-colours/kit/planet-close.e2e.ts` with
`KEEP=` (planet 11 at High: 9 minutes here). Checked after the move into the kit: `trialA.py` gives the table's
numbers, `trialE.py` the picture's very heights.

## Step 1's kit (`kit/step1/`)

The builder is the app's own (`src/planet/real-land/`); these scripts run it outside the app, look at it in the app, and measure
it. Node 22, from the repository's folder; the ones that need the Earth's finer heights after a build (`node scripts/build.mjs`),
with `MAPMAKER_TILES_ONLINE=1 NODE_USE_ENV_PROXY=1` in a cloud session.

| Script | What it does | Time |
|---|---|---|
| `build.mts <heights.i16> <out> [seed] [outline]` | A planet's land built outside the app, to try a rule | 3 to 4 min |
| `view.mts <base.i16> <out.png> lon lat zoom` | A quick picture of it by the app's arithmetic (not the app's picture) | seconds |
| `joins.mts <.mmr or folder> [n]` | How steep the land is on the joins, and the worst ones | 20 s |
| `where.mts <.mmr or folder> [lon,lat …]` | Which real place lies under a place of the planet; without places, its great lakes | 10 s |
| `marks.mts tiles=<folder> [regions=…] [own=<.mmr> real=<.mmr>] [out=…]` | The marks (D4043): regions of the real Earth rebuilt, a planet's two lands beside the Earth | 2 to 5 min |
| `app.e2e.ts` (copied to `e2e/_real-land.e2e.ts`) | The app itself: a kept planet's own land, the built one, the Earth map, a map made by hand; any views, 1,916 × 1,118 | 4 min to build, a view 1 to 50 s |
| `sheet.py` with `sheet.json`, then `../pdf.mjs` | The numbered pictures (`<n>.jpg`), and the sheet as a page and a PDF; `sheet.json` holds its words and which of the app's pictures each one is made of | seconds |

A planet's kept land for these: `satellite-colours/kit/planet-close.e2e.ts` with `KEEP=` and `DUMP=` (planet 11: `SEED=11
QUALITY=high`, 9 minutes). `byhand.json` is the map made by hand of the sheet.

## Step 4A's kit (`kit/step4a/`)

Mountains as ranges (D4045). Node 22, from the repository's folder. A kept planet with its land in detail and its heights
dumped comes from `satellite-colours/kit/planet-close.e2e.ts` (`KEEP=`, `DUMP=`), as for step 1.

| Script | What it does | Time |
|---|---|---|
| `lines.mts <kept project> <heights.i16> <out>` | A planet's plate lines by kind over its own land, and how far its high ground lies from them (the first measure) | 20 s |
| `form.mts <heights.i16> [lines.json]` | The form's mark: high ground in belts or patches, how long, how broad, how far along the lines | 10 s |
| `earth-lines.mts <out.json>` | The Earth's plate lines by kind (Bird's 2003 steps, fetched; for measuring only) | 10 s |
| `earth-ranges.mts <out.png>` | The builder's list of real ranges drawn over the Earth, with each one's crest | 20 s |
| `build.mts <kept project> <heights.i16> <out>` | A planet's land built outside the app with its range lines (`PLAIN=1`: step 1's way; `TELL=1`: what each line got) | 4 min |
| `crop.mts`, `../step1/view.mts` | Quick pictures of a build | seconds |
| `earth-test.mts <earth-lines.json> <out> [regions]` | Six mountain regions of the Earth rebuilt step 1's way and with its plate lines; marks and pictures (`philippines`, `norway` by name) | 2 min |
| `twice.mts <a build's folder>` | How much of a planet's land is real ground shown more than once (D4051) | 30 s |
| `../step1/marks.mts … lines=<earth-lines.json>` | Step 1's marks with the Earth's plate lines told to the builder | 2 min |
| `sheet.json` with `../step1/sheet.py` and `../pdf.mjs` | The sheet; `../step1/views.json` holds step 1's places, the new ones are in `views.json` here | seconds |

A new real range is one line in `REAL_RANGES` (`src/planet/real-land/ranges.ts`): its name, kind, the side its high ground
lies on, and its line; check it with `earth-ranges.mts`.

## Step 4B's kit (`kit/step4b/`)

Mountains by the size of their cause (D4053 to D4058). Node 22, from the repository's folder; kept planets as for step 4A.

| Script | What it does | Time |
|---|---|---|
| `facts.mts <kept project> <heights.i16> <out prefix>` | What a planet's history keeps of each line a range belongs on, the strength the builder gives it, and a picture of the lines by strength over the planet's own land | 30 s |
| `earth-rank.mts <earth-lines.json> <out prefix>` | The same ranking on the Earth: every real range of the list and the Earth's own plate lines (the Himalaya's and the Andes' must stand on top) | 30 s |
| `heights.mts <name>=<heights.i16> …` | Land above 1,000, 2,000, 3,000 and 4,000 m, the belts' breadth, the great pieces above 3,000 m (`EARTH=1`: the Earth first) | 10 s |
| `../step4a/build.mts` with `TELL=1` | What each place of each line asked for and got (strength, height, breadth, the real range, its lift, what was refused) | 4 min |
| `../step4a/earth-test.mts` with `NEAR=0 FAMOUS=1` | The Earth rebuilt from the whole Earth, itself included: does each line take its own range back? | 2 min |
| `sheet.json`, `views.json`, `sheet.py`, `../pdf.mjs` | The sheet: the round before's panels (cut from its own sheet's pictures) beside today's; `ONLY=11,58` makes single pictures | seconds |

**How to judge a change**: one build a planet in Node (`build.mts`, then `heights.mts` and `../step4a/form.mts` on its
`base.i16`), on planets 11 and 5 (great systems) and 7 (none); the round before's sources on the same planets give the
"before" (a snapshot of the commit, its own `build.mts`). The bar for a great system (`GREAT_SIZE` in `causes.ts`) is the one
number that says how many great ranges a planet gets.

## Step 4C's kit (`kit/step4c/`)

The mountains' last faults, then coasts and islands (D4060 to D4065). Node 22, from the repository's folder; kept planets as
for step 4A.

| Script | What it does | Time |
|---|---|---|
| `coasts.mts <earth-lines.json> <out folder> [regions=…]` | The coasts' test: the Earth's eight regions rebuilt without their own ground, beside the truth: coast length, the coast as read at 80 km, islands by size, pools; a picture a region (`TELL=1`: every piece; `AT=lon,lat,halfKm`: one place) | 6 min |
| `../step4a/build.mts` with `NOSMALL=1 NOISLANDS=1` | A planet's ranges and pieces of places alone, to try a rule of the ranges | 4 min (whole: 13 to 17) |
| `../step4b/heights.mts`, `../step4a/form.mts`, `../step1/marks.mts lines=` | The marks on high land, the form and step 1's table, as before | |
| `views.json`, `make-sheet.py`, `captions.json`, `after.html`, `sheet.py`, `../pdf.mjs` | The sheet: `make-sheet.py` makes `sheet.json` from step 4B's list (the same places and numbers; what was "now" there is "the round before" here), `sheet.py` the pictures and the page (a panel of the round before is found in its picture by the dark gaps; a grid's panel can be taken too) | seconds |

**How to judge a change**: a rule of the ranges on planet 11 with `NOSMALL=1 NOISLANDS=1` (look at the lines' `TELL`, then
`heights.mts` and a Node picture of the place, `../step1/view.mts`); a rule of the coasts with `coasts.mts` (the mark moves
by some three points from run to run as the order of choices shifts: judge on the five regions with much coast). Then
one whole build of planets 11 and 7 and the app's pictures. **Build from a copy of the sources** when the working ones are
being edited (a build reads them when it starts). **A small change to a rule changes a planet's whole dress** (D4063):
one range tried less on one line moves that line's lot, and every later piece with it; the kind of land stays, the
places do not. So after the last change every planet is built and photographed again, and a single place is never
judged from one build.

## Step 5A's kit (`kit/step5a/`)

How rivers are drawn (D4067), then high land (D4068) and the open sea (D4069). Node 22, from the repository's folder; kept planets as for
step 4A.

| Script | What it does | Time |
|---|---|---|
| `rivers-earth.mts` | The Earth map's rivers at each zoom of the plain view at 1,916 × 1,118: lines, km to a million km² of land, shares by line width: the marks | seconds |
| `../step1/app.e2e.ts` with `RIVERS=<folder>` | Writes out of the app what a map's rivers are worked out from (heights, run-off) and its lakes' sizes | with a run |
| `rivers.mts <folder> <land> …` | A planet's rivers measured the same way, before (three widths by rank) and now (by the water: `src/render-engine/river-flows.ts`) | seconds |
| `lakes-earth.mts [<folder> <land> …]` | The Earth map's lakes by scale beside the lakes a planet's rule draws at each zoom | seconds |
| `highlands.mts <name>=<heights.i16> …` | The high lands of the Earth and of planets, level by level (`LEVELS`, `LEAST`, `SHOW`, `NOEARTH=1`): how many lumps, how large | seconds |
| `highland-try.mts <planet-heights.i16> [lumps] [each]` | For a planet's largest lumps the real high places most like each (`MORE=1`: sixty a lump, with how much each covers, how much of its ring is high, how rough) | a minute |
| `lumps.mts <own heights.i16> <a build's heights.i16>` | Where a planet's own high land is lost: lump by lump, its own ground above 2,000 and 3,000 m and what the build has there | seconds |
| `place.mts <heights.i16> <out.png> <lon> <lat> <zoom> [range-lines.json] [w h]` | A Node picture of a place with the planet's range lines (not the app's picture: for a first look only) | seconds |
| `../step4a/build.mts` with `ONLY=lon,lat,km` (`NOHIGH=1`, `NOBACKS=1`, `NOSEA=1`) | A build of one region alone (15 to 25 s): to try a rule of the high lands or the sea; the switches leave a part of this round out | seconds |
| `sea.mts <name>=<heights.i16> …` (`EARTH=1`) | What the deep sea is made of: shares by depth, trenches, what stands above its surroundings, the small relief, the smooth share: the Earth's marks and a planet's | seconds |
| `views.json` | The places photographed: for each planet and for the Earth's sea, the app test's `VIEWS` (name, longitude, latitude, zoom) | |
| `make-sheet.py` with `captions.json` and `plan.json` | Makes `sheet.json`: part A as it stands; for parts B and C and the rest the round before's "now" panel becomes "the round before" beside the new picture; the words by picture number, the parts and the closing tables from `plan.json` | seconds |
| `sheet.json` with `../step4c/sheet.py` and `../pdf.mjs` | The sheet (`python3 -I kit/step4c/sheet.py kit/step5a/sheet.json <the app's pictures> pictures/step5a pictures/step5a/SHEET.html pictures/step4c kit/step4c/sheet.json`) ; then `node kit/pdf.mjs pictures/step5a/SHEET.html pictures/step5a/SHEET.pdf` (it says which pages overflow) | half a minute |

**The app's pictures of this round** were taken with the Earth's fine ground on (`TILES=<folder> MAPMAKER_TILES_ONLINE=1
NODE_USE_ENV_PROXY=1`): without it a planet's close views come out blurred. One run builds a planet's land, photographs
its views and keeps the land in the project at its end (`SAVE=1`).

**Before and after of a change to drawing alone**: the same kept project photographed by two builds of the app (a copy
of the sources as they were, with its own `dist`, and today's), each on its own `PORT`; the Earth map's pictures
compared pixel for pixel (without the bar at the foot).

## Tried and not kept

Splitting heights as square roots (coasts smoother, fewer islands: 51,910 km and 47 against 76,610 and 64 on the
same continent). A sharp kind of land everywhere (lowlands break into pools). `anchor` (pools only halved, and 114
islands where the truth has 75) and `mix` (the range stays continuous, the pools come back). Bringing a planet's
heights to the Earth's proportions before dressing (they are close already: land over 3 km 7.0 → 5.2 %).

Step 4A's (ranges, coasts, repeats): the decisions' D4047, D4049 and D4051. Step 4B's: D4056. Step 4C's: D4062.
