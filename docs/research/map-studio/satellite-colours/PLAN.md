# Satellite colours for the terrain view: the plan (D4000)

22 December 2026. **Step 1 (the look on paper) is done in two rounds (D4001, D4002): the user found round one's sheets
(`pictures/step1/`) not good enough; the improved look is in `pictures/step1b/`. Awaits the user's word on it.** Nothing is built in the app. The pictures are in `pictures/`, the tools that made them in `kit/`.

## The wish, in the user's words

> Just letting you know, the priority for the map maker is the terrain view. Satellite view shouldn't be worked on
> since it is very hard to get right so we will push it aside.
> However I have a big task for you ahead. The terrain view lacks colour, this is not only for the map maker but
> also for the earth map. Keep the terrain view as it is, but under how the terrain looks, there should be options
> for colour. And the most important one being satellite colour. Where you need to design a method of colouring the
> terrain map so it looks like a proper world map, but just on the terrain map if you know what I mean. It doesn't
> need to look like a satellite map, but just enough to be a believable map. Extremely high quality, but without the
> imperfections of the satellite map.
> So before you start with this project, start with the default earth map. Look through many different satellite
> maps on earth just for reference, and then create your very own colouring of the earth terrain map. If you need to
> do this in steps so it is as high quality as possible going all the way down to zoom lengths. But just letting you
> know you don't need to do the details like grain and individual stuff. It needs to give the illusion, so also look
> at fantasy maps online and see how they colour it. It is almost like a simple colouring thing which doesn't
> actually get in the way of anything. Like the current terrain map looks beautiful but it is just missing the actual
> colours of biomes and stuff. Don't worry much about texture as well.
> But first plan it out, don't start yet and then report back

## In short

- **What it becomes**: one more choice in the list "Colours" under "How the terrain looks", named **Satellite
  colours**. It is the terrain view exactly as it is (its relief, its sea, its rivers and lakes) with the land
  coloured as the land is: forest green, grassland green-gold, desert sand and rock, tundra grey-green, lasting ice
  white. Drawn as a map, not photographed: no clouds, no stripes, no shadows of its own, no fields and towns, no
  winter snow, no grain.
- **What stays**: today's terrain view stays the first choice and is not touched; every other choice stays; a kept
  map changes only when the user picks the new choice for it.
- **How**: three layers (below). **The Earth first, in five steps**, each ending in pictures for the user; then
  invented maps, coloured by the same rule from their own climate.
- **Three rough sketches**, made for this plan outside the app, show the aim at three distances
  (`pictures/board-*.jpg`). The close one settles the plan's largest doubt: colour set from the heights alone reads
  as a proper map of the Alps.

## What is there today

Looked at in the test browser at the user's map size (1,916 × 1,118), eight places, three colour choices
(`kit/now.e2e.ts`, 22 December).

| | From afar | Close in |
|---|---|---|
| **The terrain view** (the first choice) | Fine relief and sea. The land is one olive green by height alone: the Sahara as green as the Congo, Greenland tan, Tibet white | Green valleys, brown slopes, pale heights: by height alone |
| **"Satellite" with photographs unticked**: an older colour choice, out of sight because photographs are on by default | Right in kind (the Sahara sand, the Congo dark green). But coarse (10 km cells), one flat tan for every desert, hard patches in Central Asia, a darker sea than the terrain view's, the relief washed out on the bright sand | A smear: the Nile's valley an olive blur; in the Alps a pale blob that does not follow the mountains |
| **"Satellite" with photographs** | A real picture with a real picture's faults: stripes over central Africa, glaring deserts | Sharp, but dark, with shadows of its own, one season's snow, towns |

A list of colour choices is there already (eight: Natural, Atlas, Satellite, Desert, Ice, Volcanic, Moon, Gas). The
new colouring is a ninth entry in it, not a new control.

A fault seen on the way, the Earth area's: the photographs are blurred and far too bright at middle distance (the
Nile, 1,600 km across: `pictures/board-2-middle.jpg`, picture 3). Not looked into.

## What the references taught

Looked at: NASA's Blue Marble (one picture for the plan; step 1 looked at January, April, July and October: below), the Sentinel-2 pictures the
app already shows, Natural Earth II (and Natural Earth I as the older colour choice has it), Tom Patterson's papers
on natural-colour maps (with Nathaniel Kelso, 2004, on Hal Shelton's painted maps) and on cross-blended tints (with
Bernhard Jenny, 2011), and how fantasy maps are coloured. Two satellite pictures and two hand-made maps so far:
step 1 looks at more.

- **A satellite picture is a poor map.** Clouds, snow and haze; colours that change for no reason a reader cares
  about; shadows lit from the south-east that turn mountains inside out; too dense, too strong. Patterson: "boring
  is better".
- **The cartographers' way.** A handful of kinds of land in flat, soft-edged colours (Shelton used ten). The kinds
  blended by how much forest, grass and bare ground a place has, not cut along borders. The colours bent by
  climate: tropical green fuller, northern green bluer, cold bare ground grey, hot bare ground warm. Relief in
  darker and lighter tones of the colour beneath, relief and colour equally strong. Deserts given back their real
  variety of tone, or they go dead. Lasting ice from its own data. Nothing man-made. Climate classes drawn as
  areas were tried by Patterson and dropped: "excess detail and abrupt boundaries".
- **Fantasy maps.** Light, quiet land colours in soft blocks; the relief on its own layer; one light from the
  north-west; the shading carries the detail, the colour only says what kind of land it is.
- **Where the references fall short for us.** Blue Marble is too dark and too busy; Natural Earth II is too pale for
  the app's dark map (it was made for print). The aim lies between, at the terrain view's own lightness.

**Step 1 added (D4001).** Blue Marble in January, April, July and October: snow covers the north for half the year,
the Sahel's green edge moves some 500 km with the rains, India and the prairies are green for a few months only. So
"each place in its green season" is not a nicety: one month's picture is wrong somewhere. The vegetation index of the
three greenest months gives it.

## The method: three layers

1. **What grows where.** Smooth pictures of the Earth, made once from public data and shipped with the app: how
   dense the plants are, how much of them is forest, the bare ground's own tone (light sand, dark rock, red earth),
   lasting ice. They hold what the land *is*, not finished colours, so one rule serves the Earth and invented
   planets alike.
2. **The palette: the software's own colouring.** A rule from those pictures to a colour. Green by plants; the
   green's kind by warmth; green through olive and gold to sand by dryness; bare ground in its real tone, calmed.
   Every colour inside one band of lightness (ice apart), so the relief reads as well on desert as on forest. Each
   place in its green season; snow only where it lasts.
3. **Close in, the colour follows the ground.** The data is too coarse for a view 100 km across. There the colour
   is set from the fine heights: forest up to the tree line, mountain meadow above it, bare rock on high and steep
   ground, snow above the snow line, valley floors a lighter green; each line at the altitude it has in that part
   of the world (read from layer 1, not guessed). An invented planet has nothing else to go by, so this is built
   once for both.

The terrain view's relief, sea, rivers and lakes are laid over and around these colours unchanged.

## The sketches

Made outside the app by a small script (`kit/`): the app's own picture of today's terrain view, its relief read off
it and laid on new land colours. Nothing in the software was changed.

- **From afar** (`board-1-far.jpg`) and **middle distance** (`board-2-middle.jpg`, `sketch-middle-alps.jpg`): the
  colours are Blue Marble's (August), smoothed and brought to the terrain view's lightness by a quick rule. That
  rule is not the palette: the palette is step 1.
- **Close in** (`board-3-close.jpg`): the colours come from the heights alone, the tree line (2,050 m) and the snow
  line (3,000 m) set by hand for this one valley.

**What they show**: the relief survives the colours, on sand too; the Nile's valley and delta come out crisp; close
in the mountains look like a map of mountains, near the photograph's own pattern and without its faults.

**Faults in them, for the real thing to mend**: farmland shows as brown and green speckle north of the Alps and
turns central Europe olive-brown; dried lakes (the Aral Sea, Toshka) leave wrong blots; glaciers' tongues below the
snow line are missing; flat valley floors are one plain green. Close in it was tried at one place: not yet in
desert, tundra, jungle or flat land.

**The pictures' sources**: the app's own views; its photographs are Sentinel-2 cloudless by EOX (contains modified
Copernicus Sentinel data 2016; CC BY 4.0), with their credit on the picture; the satellite picture for reference
is NASA's Blue Marble Next Generation (August 2004, by NASA GIBS); the hand-made map is Natural Earth II (public
domain). The sketches' far colours are made from Blue Marble.

## The steps

**A. The Earth**

| Step | What is built | What the user gets |
|---|---|---|
| 1. The look | The Earth's pictures of layer 1, roughly; two or three palettes. No change in the app | Sample sheets of fixed places at three distances, to pick from. Among them the Earth as it is today (farmland paler) beside the Earth without people |
| 2. From afar | The new choice in the Colours list; the whole Earth's picture, shipped with the app | The world and the continents in the app, before and after |
| 3. Middle distance | Finer pictures of layer 1 (about 2.4 km); the colour enlarged smoothly, no steps or seams while zooming | Regions 5,000 to 500 km across, in the app |
| 4. Close in | Layer 3: the colour from the fine heights | Mountains, valleys, coasts and deserts under 500 km across, in the app. If flat land is too plain then: finer real data fetched as needed, as the photographs are (asked first) |
| 5. Finish | Posters and exports, speed, working without the internet, tests, the sources named | The same maps on a poster; what it costs in speed and size, measured |

**B. Invented maps** (after A; in outline now, drawn up fully once the palette is chosen)

| Step | What is built |
|---|---|
| 6. Simulated planets | The same palette from the planet's own warmth, rain and ice; the same close-in rule from its heights |
| 7. Quick planets and painted land | The quick generator's warmth and wetness, and land painted by hand with the biome brush, through the same palette |

Each step is a session of its own (`docs/STREAMS.md`), says in a line beforehand what the user will see from it,
ends with before-and-after pictures at the user's map size beside the real Earth, and is joined only when its fast
checks pass.

## What is the user's to decide

1. **The go** for step 1.
2. **The look**, from step 1's sample sheets, and with it **the Earth as it is today or without people**.
   Recommended: today's, calmed. (For the other: the software's Earth maps show other centuries too.)
3. **The name.** Recommended: "Satellite colours", the user's word; the older "Satellite" choice then says plainly
   that it is photographs.
4. Later: whether a new map starts with the new colours. Recommended: not until the user has lived with them.
5. At step 3: the installer grows by a guessed 10 to 25 MB.

## Known, and guessed

| Known (checked 22 December) | Guessed |
|---|---|
| Today's views are as described (pictures) | The data's size: 10 to 25 MB (today's data is 67 MB) |
| The public data is reachable without a login: Blue Marble and the land cover from NASA, Natural Earth. Both NASA sets are among the app's recorded sources already | Drawing stays as fast: colours are made once for a view, as the heights are |
| The relief reads on the new colours, sand included (sketches) | Colour from heights works outside the Alps: desert, tundra, jungle, flat land |
| Colour from heights alone makes a believable close view of the Alps (sketch) | Farmland can be calmed enough to look like a map |
| The drawing already knows how to show a region's own colours close in: planets' close-ups use it (read in the code) | The drawing itself needs little or no change |

## Where it touches other areas

The Earth's ground and how terrain is drawn are the Earth area's; the window with the list of choices is shared. The
user gave this task here. Nearly all of it goes into new files of this area; what must go into others' files is a
few lines each (below). While it is built the Earth area should leave the terrain's colours alone, or the two
collide: the user tells that area, or the control room does.

## For the sessions that build it

**Fixed for every picture.** The user's map size, 1,916 × 1,118. The eight places of `kit/now.e2e.ts`, to grow by:
North America, Australia, Scandinavia, the Amazon's mouth, the Himalaya close, the Nile close (the bend at Qena), the
Grand Canyon, Iceland, the Netherlands, a sand sea. The same camera before and after. Beside Blue Marble and Natural
Earth II cut to the same box (`kit/refcrop.py`).

**Pass marks, set now.**
1. The first choice's pictures are the same before and after, pixel for pixel: nothing kept changes.
2. The relief reads: on mountain ground the spread of lightness in a window of 200 pixels is at least four fifths of
   today's terrain view's, on sand as on forest (a first mark; the eye settles it).
3. Zooming across a change of source, a fixed window's mean colour does not jump (a colour difference under 3).
4. A view is drawn in no more than a tenth more time than today's (timed in the app, as `kit/speed.e2e.ts` does).
5. Above all the user's eye on the pictures.

**Where it plugs in** (read 22 December; confirm before building).
- `src/terrain/look.ts` (the Earth's): one more name in `TerrainPalette` and one entry in `PALETTES`, beside
  `satellite`.
- `src/render-engine/map-renderer.ts` (shared), where the cover is chosen by the palette (`coverOf`, and the lines
  for `photographed` and `lastTerrain`): the new choice takes its own cover and never photographs; the sea stays
  the terrain view's.
- `src/render-engine/terrain-gl.ts` (the Earth's): the whole planet's cover (`u_cover`, smoothed close in) and a
  region's own colours (`u_detailColour` and the nested ones, D279, D433) are there. Expect no change, or one
  switch for the sea.
- `DetailGrid.colour` (`src/terrain/detail.ts`, the Earth's): a region's colours for the same cells as its heights.
  The Earth's regions do not fill it today; the new rule fills it (a call from `detail-maker.ts` or its worker, the
  rule itself in this area's file).
- `src/ui/components/ShowDialog.tsx` (shared): the list shows the entry by itself; the tick "Photographs from space"
  is hidden for it.
- New, this area's: `src/terrain/mapcolour.ts` (the palette and the rule), `src/terrain/mapcolour-earth.ts` (the
  Earth's pictures of layer 1), `scripts/build-mapcolour-earth.ts` (makes them from the sources),
  `test/mapcolour.test.ts`, `data/terrain/earth-mapcolour-*.webp`.
- No number only one may hold is expected (a look's colour choice is a name in the project file). If one is needed
  after all: `docs/streams/CLAIMS.md` first.

**Sources** (all answered on 22 December; record each in `data/datasets.json`, as the others are).

| What | From | Licence |
|---|---|---|
| The land's colour through the year | NASA Blue Marble Next Generation, the twelve months of 2004 at 1.9 km, from `assets.science.nasa.gov` (**NASA GIBS serves one picture only, whatever date is asked**: found in step 1) | public, with NASA's credit; a recorded source already |
| The kinds of land, 500 m | MODIS land cover, IGBP classes, by NASA GIBS; a recorded source already | public |
| How green, month by month | MODIS vegetation index (Terra, monthly, 1 km), by NASA GIBS; its colours are turned back into numbers with the layer's colour key | public |
| The Earth without people, 1.9 km | Natural Earth II (`NE2_HR_LC`) | public domain |
| Lasting ice | Natural Earth's glaciated areas and ice shelves (1:10m), with the land cover's ice | public domain |
| Heights | the app's own (shipped at 10 km; the Terrain Tiles to 40 m) | as today |

Not to be used: WorldClim (it may not be passed on). NASA's tree-cover fields (MODIS VCF) need a login. Copernicus
land cover would add a credit line (CC BY 4.0): only if step 4 needs finer data.

**The distances at the user's map size** (a pixel is 21,800 m / 2^zoom at the equator).

| Zoom | Across | A pixel | The colour comes from |
|---|---|---|---|
| 0 to 3 | the world to 5,000 km | 22 to 2.7 km | the whole Earth's picture (8,192 × 4,096) |
| 3 to 6.5 | 5,000 to 450 km | 2.7 km to 250 m | the finer pictures (16,384 × 8,192), enlarged smoothly |
| 6.5 to 9 | 450 to 80 km | 250 to 40 m | the same, laid out by the fine heights |

One rule makes all three, so they agree where they meet.

**A palette to start from** (superseded: the rule to build from is `colour` and `PALETTES` in `kit/step1b_paint.py`, D4002: a
colour for each of the land cover's kinds, weighed by the plants' density; round one's are in `kit/step1_paint.py`, somewhat
darker than this table; kept for the record; lightness on the scale where today's terrain land runs from
31 at the shore to 49 at 3,000 m).

| Kind of land | Colour | Lightness |
|---|---|---|
| Rainforest | `#2f4f2b` | 30 |
| Temperate forest | `#3b5733` | 34 |
| Northern forest | `#34503d` | 31 |
| Open woodland, savanna | `#66693a` | 43 |
| Grassland, steppe | `#7c7a48` | 50 |
| Farmland (the Earth as today) | `#69713f` | 46 |
| Dry scrub | `#8e7f57` | 54 |
| Sand desert | `#b79d6c` | 66 |
| Rock desert | `#8b7458` | 50 |
| Red earth | `#a26e4b` | 51 |
| Tundra | `#6f6e59` | 46 |
| Mountain meadow | `#75763f` | 48 |
| Bare high rock | `#8d857a` | 56 |
| Lasting ice and snow | `#e9edf1` | 94 |

The old colour choice's desert is far lighter (`#d6b680`, 76): that is what washes its relief out.

**To avoid.** Grain or texture of any kind (not wanted). A new control. Any change to the first choice's colours.
Shipping finished colours alone (a planet could not share the rule). Kinds of land drawn as areas with borders.

**What step 1 found about the close-in rule (D4001).** It works in high ranges (the Alps, Everest, the Andes) and is
worth starting earlier, from 1,000 km across. In desert it only keeps the ground's tone; flat jungle and flat farmland
stay one plain colour (nothing in the heights to go by). The tree line reads well from the land cover (the Alps: 2,112 m
against 2,150 by latitude; Everest: 3,939 against 3,900). **The snow line does not**: the land cover's ice put it
600 m too low in the Andes; it is now held within 400 m of a table by latitude, and that table is too low for dry cold
ranges (Alaska's Brooks Range comes out snowed over). Step 4 needs a better snow line (lasting ice from Natural Earth's
glaciers, or dryness).

**Not known yet.** How the choice should behave when the
Earth map shows another age (start from what the older colour choice does there). Whether the globe should show
the new colours (the Globe area's; only if the user asks).
