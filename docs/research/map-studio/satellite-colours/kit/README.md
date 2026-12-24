# The pictures of the plan: how they are made again

Everything runs from the repository's folder; `W` is a scratch folder outside it. Twelve minutes in all.

```sh
W=<scratch folder>; K=docs/research/map-studio/satellite-colours/kit
node scripts/build.mjs                                   # the app, as the test browser shows it
cp $K/now.e2e.ts e2e/_now.e2e.ts                         # (never committed there)
NOW_OUT=$W/now MAPMAKER_TILES_ONLINE=1 NODE_USE_ENV_PROXY=1 node --disable-warning=ExperimentalWarning e2e/_now.e2e.ts
sh $K/fetch-refs.sh $W                                   # the reference maps (public domain)
mkdir -p $W/work $W/sketch $W/boards
WORK=$W python3 -I $K/refcrop.py $W/work/refs world africa-europe nile alps himalaya
node --disable-warning=ExperimentalWarning $K/heights.mts $W/work/earth-4096.i16
WORK=$W python3 -I $K/sketch_far.py africa-europe 15 22 1.6 $W/sketch/far-b.png 2.0 b
WORK=$W TILE_Z=8 python3 -I $K/sketch_far.py nile 31.5 27.5 4.5 $W/sketch/mid-nile.png 1.6 b
WORK=$W TILE_Z=8 python3 -I $K/sketch_far.py alps 10.5 46.3 5 $W/sketch/mid-alps.png 1.6 b
WORK=$W python3 -I $K/sketch_close.py alps-close 7.9 46.0 8 11 $W/sketch/close-a.png
WORK=$W python3 -I $K/boards.py $W/boards/
```

- `now.e2e.ts` photographs the Earth's Terrain view at the user's map size (1,916 × 1,118) at eight fixed places,
  in each colour choice (`NOW_LOOKS`, `NOW_VIEWS`). The places: name, longitude, latitude, zoom, in the file.
  At zoom z the map shows 0.96 × 1,916 / 360 × 2^z pixels to a degree, both ways (the flat map is equirectangular).
- The sketches change nothing in the app: they take the app's own picture of the terrain view, read its relief
  off it (the picture's lightness against the height colours it was drawn with) and lay that relief on new land
  colours; the sea, the lakes and the rivers are the picture's own.
  - `sketch_far.py`: the land's colours from Blue Marble, smoothed and re-toned (a quick rule, not the palette).
  - `sketch_close.py`: the land's colours from the heights alone (forest, meadow, rock, snow), with the tree line
    and the snow line set by hand for the Valais.
- Needs Python with numpy and Pillow, and the test browser (`CLAUDE.md`).

## Step 1: the sample sheets (`pictures/step1/`, D4001)

Forty minutes in all, most of it waiting; 2.5 GB in the scratch folder; one heavy job at a time (the grids take 5 GB of memory).

```sh
W=<scratch folder>; K=docs/research/map-studio/satellite-colours/kit
node scripts/build.mjs
cp $K/now.e2e.ts e2e/_now.e2e.ts                         # (never committed there)
NOW_OUT=$W/now NOW_LOOKS=terrain NOW_VIEWS="$(cat $K/step1-views.json)" MAPMAKER_TILES_ONLINE=1 NODE_USE_ENV_PROXY=1 node --disable-warning=ExperimentalWarning e2e/_now.e2e.ts
sh $K/fetch-refs.sh $W && sh $K/step1-fetch.sh $W        # the public data (6,000 files)
mkdir -p $W/work && node --disable-warning=ExperimentalWarning $K/heights.mts $W/work/earth-4096.i16
python3 -I $K/step1_layer1.py $W $K/step1-views.json     # the rough layer 1: the bare tone, the world, each view's box
for v in $(python3 -I -c "import json,sys; print(' '.join(v[0] for v in json.load(open(sys.argv[1]))))" $K/step1-views.json); do
  python3 -I $K/step1_paint.py $W $K/step1-views.json $v $W/paint ABC; done
for v in europe india china-east midwest; do python3 -I $K/step1_paint.py $W $K/step1-views.json $v $W/paint ABC nopeople; done
python3 -I $K/step1_sheets.py $W docs/research/map-studio/satellite-colours/pictures/step1 A
```

- `step1-views.json`: the 18 fixed places (name, longitude, latitude, zoom): five from afar, six at middle distance, seven close in.
- `step1_fetch.py`, `step1-fetch.sh`: the downloads (Blue Marble's twelve months, the vegetation index's twelve months,
  the land cover, their colour keys), kept under `$W/ref`, read with `python3 -I`.
- `step1_layer1.py`: layer 1 as plain grids: plants (the three greenest months), forest, farmland, towns, ice, water,
  the bare ground's tone, and the look-up for the Earth without people (from Natural Earth II).
- `step1_paint.py`: **the palettes are in it** (`PALETTES`: A Quiet, B Full, C Warm) and the rule from layer 1 to a
  colour (`colour`); from zoom 4.4 the fine heights lay the colours out (tree line, meadow, rock, snow). It keeps a
  view's fields in `$W/cache` between tries: delete that folder after changing anything but the palettes.
- `step1_sheets.py`: the six sheets and four full-size pictures, each under 1 MB.
- Needs Python with numpy, Pillow and scipy.

## Step 1, round two: the improved look (`pictures/step1b/`, D4002)

After round one's commands (the grids must be made by today's `step1_layer1.py`: it now keeps the land cover's kinds):

```sh
for v in world africa-europe asia north-america south-america alps nile alps-close brooks amazon iowa hoggar andes everest; do
  python3 -I $K/step1b_paint.py $W $K/step1-views.json $v $W/paint2 DE; done
python3 -I $K/step1b_refs.py $W $K/step1-views.json $W/refs2 africa-europe asia alps nile      # Blue Marble and Natural Earth II, same box
python3 -I $K/step1b_sheets.py $W docs/research/map-studio/satellite-colours/pictures/step1b
```

- `step1b_paint.py`: **the improved rule and its two palettes** (`PALETTES`: D Clear, E Rich): a colour for each kind
  of land, half a data cell of smoothing, the bare ground's variety kept, snow only near the data's ice. It keeps a
  view's fields in `$W/cache2`: delete that folder after changing anything but the palettes.
- `step1b_refs.py`: the two reference maps cut to a view's box, to judge ours beside them.
- `step1b_sheets.py`: eight full-size pictures (under 600 KB) and three sheets.

## The app's data (D4003, D4004)

```sh
python3 -I $K/build_world_layer1.py $W                      # the Earth's data on one grid of 8,192 × 4,096 ($W/l1/world8192)
node scripts/build-mapcolour-earth.ts $W/l1/world8192 $W/l1/world8192/earth-mapcolour2.rgb $W/parts   # coloured by the app's rule; the parts for the tiles
python3 -I $K/to_webp.py ...                                # the far picture: data/terrain/earth-mapcolour-8192.webp
python3 -I $K/pack_tiles.py $W $W/parts data/terrain/mapcolour   # the 32 tiles for close in, with the snow line
```

- **Made again on 22 December (D4012's round) by these commands, the 64 tiles came out the same to the last point,
  in 19 minutes**: the downloads 7 (`fetch-refs.sh`, `step1-fetch.sh`), `heights.mts` and `step1_layer1.py` 2,
  `year_green.py` and `build_world_layer1.py` 8, the colouring 1, the two packers 1.5. Needed and not said before:
  Python's `pyshp` beside numpy, Pillow and scipy (`pip install pyshp scipy`); `mkdir -p $W/parts $W/work` first.
- **The build copies `data/` into `dist/ui/data`** (D4013): after changing a data file build again before
  photographing, or the test browser shows the old data (or copy the file into `dist/ui/data` as well).
- `pack_tiles.py`: each tile holds six parts one under the other (the open land's colour, the woods' colour, the woods'
  share, the ice's share, the plants' density, the snow line in steps of 25 m). **The snow line** is a table by
  latitude, pulled to the height of the data's ice where there is ice near, raised where the land is dry; it prints the
  line at eleven known places. Change the table there, pack again, build, look.
- `planets.e2e.ts`: a quick and a simulated planet in the app, the present satellite colours beside the new choice.
- `year_green.py` (D4007): the year's mean greenness as a share of the green season's, for farmland (run before
  `build_world_layer1.py`, which then writes `year.u8`). `pack_woods.py`: the woods' share at 2.4 km, 32 grey tiles.

## An invented planet close in (`pictures/planets/`, D4009)

Twenty minutes for the planet, then a minute or two a view; one run at a time (a planet's land in detail is heavy).

```sh
W=<scratch folder>; K=docs/research/map-studio/satellite-colours/kit
node scripts/build.mjs
cp $K/planet-close.e2e.ts e2e/_planet-close.e2e.ts       # (never committed there)
SEED=11 KEEP=$W/kept11 DUMP=$W/dump11 OUT=$W/now node --disable-warning=ExperimentalWarning e2e/_planet-close.e2e.ts
VIEWS='[["world",0,0,0],["continent",8,22,3],["range",-81.5,-22.5,5.3],["coast",-77.5,-20.5,5.8],["edge",-21,-41,4.5],["south",39.8,-47.2,5.3],["crest",-79,-23,7],["close",-79,-23,8.5],["massif",-0.7,23.2,5.3]]'
SEED=11 KEEP=$W/kept11 OUT=$W/now VIEWS="$VIEWS" TIMES=1 node --disable-warning=ExperimentalWarning e2e/_planet-close.e2e.ts
python3 -I $K/planet_sheets.py $W/now $W/before docs/research/map-studio/satellite-colours/pictures/planets
```

- `planet-close.e2e.ts` makes a simulated planet with its land in detail (Standard), keeps the project in `KEEP` and
  opens it again in later runs; it photographs the places of `VIEWS` (name, longitude, latitude, zoom) in each colour
  choice (`LOOKS`), waiting for the planet's whole picture and for the close-in colours. `DUMP` writes the planet's
  heights and climate, to choose places from; `PAINT='[lon, lat]'` paints land by hand there and photographs it.
- `$W/before`: the same views from the app as it was before D4009 (a copy of the repository at b96e9286, built, run
  with `WHOLE=0 LOOKS=mapcolour`).
- `planet_sheets.py`: nine full-size pictures (under 1 MB) and three sheets of three columns.
- The second planet (`sheet-4`): `SEED=23`, the places
  `[["world",0,0,0],["range",-34,39.5,5.3],["equator",-8.4,-9,5.3],["east",27,3,5.3]]`.

## The globe and the fade (D4010, D4011)

```sh
cp $K/globe-look.e2e.ts e2e/_globe-look.e2e.ts           # (never committed there)
KEEP=$W/kept11 OUT=$W/globe node --disable-warning=ExperimentalWarning e2e/_globe-look.e2e.ts
SEED=11 KEEP=$W/kept11 OUT=$W/fade LOOKS=mapcolour FADE='[-79,-23,7]' node --disable-warning=ExperimentalWarning e2e/_planet-close.e2e.ts
```

- `globe-look.e2e.ts` opens the project `planet-close.e2e.ts` kept, and photographs the globe of its Earth map and
  of its planet's map, far and near (`PLACES`), in the present satellite colours and in the satellite colours
  (`LOOKS`), shown as "Your map" and as "Photo" (`SHOWN`). Ten minutes: the globe is drawn by the processor here.
  It opens the globe once on each map before photographing: at its first opening on a map the globe shows the map it
  showed before for a while. `WAIT=40000` waits longer before each picture (the present colours' finer picture
  is laid late).
- `FADE='[lon, lat, zoom]'` in `planet-close.e2e.ts` slows the colours' coming in from 0.45 s to a minute and
  photographs the map on the way (`fade-NN.png`, NN of 64 in). `FADE_WORLD=earth` does it on the project's Earth map
  (with `MAPMAKER_TILES_ONLINE=1 NODE_USE_ENV_PROXY=1`): very slow here, a drawing of the Earth close in takes
  the processor many seconds.

## The last proofs (D4014)

The app as it was before the satellite colours (42a7adbc), in a copy of the repository with this one's packages, and
the app of now, photographed alike and compared point for point.

```sh
mkdir -p $W/old && git archive 42a7adbc | tar -x -C $W/old && ln -s $PWD/node_modules $W/old/node_modules
cp $K/now.e2e.ts $W/old/e2e/_now.e2e.ts; cp $K/planet-close.e2e.ts $W/old/e2e/_planet-close.e2e.ts; (cd $W/old && node scripts/build.mjs)
# The Earth: the same line in $W/old and here, NOW_OUT=$W/earth-old and $W/earth-new
NOW_OUT=$W/earth-new NOW_LOOKS=terrain,natural,atlas,cover,photo,desert,ice,volcanic,moon,gas NOW_VIEWS='[["world",10,15,0],["himalaya",85,28.5,5],["alps-close",7.9,46.0,8]]' MAPMAKER_TILES_ONLINE=1 NODE_USE_ENV_PROXY=1 node --disable-warning=ExperimentalWarning e2e/_now.e2e.ts
# A planet made and kept by the old app (run twice there: the first run makes its land), then opened here
(cd $W/old && SEED=11 KEEP=$W/keptold OUT=$W/planet-old WHOLE=0 LOOKS=natural,atlas,satellite,desert,ice,volcanic,moon,gas VIEWS='[["world",0,0,0],["range",-81.5,-22.5,5.3],["close",-79,-23,8.5]]' node --disable-warning=ExperimentalWarning e2e/_planet-close.e2e.ts)
python3 -I $K/compare.py $W/earth-old $W/earth-new $W/diff
# A poster (A4 across, 300 dots an inch); how long each choice takes to come to rest (one choice a run, nothing else running)
SEED=11 KEEP=$W/kept11 OUT=$W/poster LOOKS=mapcolour VIEWS='[]' POSTER='[-81.5,-22.5,5.3]' node --disable-warning=ExperimentalWarning e2e/_planet-close.e2e.ts
NOW_TIMES=1 NOW_OUT=$W/times NOW_LOOKS=mapcolour NOW_VIEWS='[["himalaya",85,28.5,5]]' MAPMAKER_TILES_ONLINE=1 NODE_USE_ENV_PROXY=1 node --disable-warning=ExperimentalWarning e2e/_now.e2e.ts
```

- `now.e2e.ts` shows a map's own first choice only as the first look of a run ("terrain"); `natural` is the same one, asked for.
- The very first picture of a run (the whole Earth) is sometimes taken before the map has quite settled: compare a
  second run before believing a difference there.
- Without `MAPMAKER_TILES_ONLINE=1` the app runs offline, with nothing but what it ships.

## The rule tried outside the app (D4015)

`planet-bench.ts` colours a planet kept by `planet-close.e2e.ts` (`KEEP`) with the app's own rule and shades it about
as the map does: four seconds for a few views, where the app takes minutes. For trying a rule; the app judges the look.

```sh
V='[["world",0,0,0],["continent",8,22,3],["range",-81.5,-22.5,5.3]]'
node --disable-warning=ExperimentalWarning $K/planet-bench.ts $W/kept11 $W/bench "$V" stats
# The real Earth's land as if it were a planet's (the engine's own climate over it): beside the Earth's own picture
node --disable-warning=ExperimentalWarning $K/planet-bench.ts earth $W/bench-earth '[["world",0,0,0],["himalaya",86.5,28,4]]' stats dump
```

- Views closer than the planet's cells (`crest`, `close`) need its close-ups: made once in some minutes, or copied from
  a run of the app (`cp -r .tmp/planetclose11-projects/.planet-closeups $W/kept11/`); a run of the app then uses them
  too (not when timing: `TIMES=1` with a kept folder without them).
- `dump` writes what the rule reads (heights, warmth, rain, snow line) as raw numbers, 2,048 × 1,024.

The pictures of D4015 (`pictures/planets-2/`): the views of both planets as above, by the app before (`$W/before11`,
`$W/before23`) and now, then

```sh
python3 -I $K/planet_sheets.py $W/now11 $W/before11 docs/research/map-studio/satellite-colours/pictures/planets-2 pair
python3 -I $K/planet_sheets.py $W/now23 $W/before23 docs/research/map-studio/satellite-colours/pictures/planets-2 pair second
```

`opening.e2e.ts` (D4018): what a planet's map shows before its colours are there, on changing the look and on opening its
project; every drawing noted, the first land photographed (`sheet-opening.jpg`: the app before and now, `PRESET=inactive`
and `frozen`).

A planet at another distance from its star (D4019): `PRESET=earthlike@0.8` for `opening.e2e.ts` and `planet-close.e2e.ts`,
`PRESETS=earthlike@0.8,earthlike@0.9` for `planets.e2e.ts`. `planet-close.e2e.ts` waits for the whole planet's picture in
the satellite colours: a world that keeps its own rock's never gets one, so `WHOLE=0` there (so too on the app before
D4019). `sheet-dry-worlds.jpg`: the app before and now, as it opens, coloured, nearer.

- Two runs of `planet-close.e2e.ts` at once need an address each (`PORT=4471` for the second): without it both
  browsers open the one app, and one planet is photographed under the other's name.

## The small faults (D4021 to D4024)

- `snow_hidden.py`: the Earth's heights (public Terrarium tiles, 120 m) over twelve high regions, thinned to cells of
  300 m to 10 km: what coarse cells hide of the slopes, by how rugged they are. `planet-slopes.ts <kept folder>`: the
  same of a kept planet's land above its snow line. `not-kept-hidden-walls.patch`: the rule built from it, not kept.
- `planet-frozen.ts <kept folder> <out folder>`: a kept planet's sea by latitude (its temperatures, the share of the
  year it lies frozen) and its frozen sea drawn three ways.
- `quick-worlds.e2e.ts`: a quick moon, gas giant and ice world in the app: plain map, own look, satellite colours.
- `planets.e2e.ts` with `PRESETS=tidally-locked@0.085` (a dry world lit on one side) or `first-dry:earthlike`.
- `sheet.py <out.jpg> <columns> <width> "label=picture[#x,y,w,h]" ...`: pictures side by side with their labels.
  `diff.py <before folder> <after folder>`: every picture both hold, point for point.
- The app as it was, beside the new one: `git archive <commit> | tar -x -C <scratch>/old`, `node_modules` linked, built
  there; the tests copied into its `e2e/` and run from it with a `PORT` of their own.

## What holds the page (D4015)

`page-held.e2e.ts` records the page's own thread while a kept project's planet comes onto the globe (or, `VIEW=terrain`,
onto the flat map) and writes down each moment it did not answer; `page_held.py` reads the recording: which functions,
called by whom, when. A colour rule made on the page rather than in the workers shows here and nowhere else: the pictures
look the same. Its times are this machine's (no graphics card: `transferToImageBitmap` is the drawing, short on a real one).
