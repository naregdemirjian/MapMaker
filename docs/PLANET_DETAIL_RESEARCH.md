# Earth-map quality for simulated worlds: research (29 November 2026)

What was asked: the maps of simulated planets should hold up next to the app's map of the Earth, at every zoom:
the look of a real map of somewhere, not detail added for its own sake. Step 9's look test (D272) was judged by the
user: **not realistic**, rough everywhere, where real land is rough only where it rises steeply; colours in blobs;
the foundation too coarse to say what a place is. This note records what was measured, tried and read before the
detailed map (Stage 2 of `PLANET_STUDIO_PLAN.md`) is planned again. Nothing here is built into the app. The
measurements were made with scratch scripts in the session; their methods are given so they can be made again.

## 1. What the Earth map's quality is made of

| Ingredient | On the Earth map (where it comes from) | On a simulated planet today |
|---|---|---|
| Heights | Real: 10 km shipped; close in, Terrain Tiles from 2.4 km to about 40 m a pixel (D94, D101) | The foundation: cells about 220 km, read smoothly |
| Colour | Land cover at 10 km (D100), or the planet as photographed: Sentinel-2 cloudless 2016, to 10 m (D138) | The foundation's cover, blurred |
| Rivers, lakes, coasts | Real lines: Natural Earth 1:50m and 1:10m (D99) | Rivers traced on the coarse heights (D271) |
| Sea floor | Real depths (shelves, ridges, trenches) | The foundation's |
| One planet at every zoom | By nature | Must be made so |

## 2. Measured: how much of real land is smooth

Random places on ice-free land, even over the sphere (200 on the Earth; 40 on step 9's test planet); the slope
between neighbouring cells of the Terrain Tile (or the step-9 tile) holding each place, pooled.

| Share of land with slope under 2 % | The Earth | Step 9's planet |
|---|---|---|
| Cells about 2 km (Earth's 2.1 km; planet's 2.4 km) | **76 %** | **25 %** |
| Cells about 300 m (270 m; 305 m) | **52 %** | **9 %** |

- Under 5 %: the Earth 90 % (2 km) and 72 % (300 m); the planet 46 % and 15 %.
- Tiles that are mostly rough (under a fifth of their land smooth): the Earth 1 % at 2 km and 25 % at 300 m; the
  planet 54 % and 90 %.
- At about 34 m the Earth's tiles are in whole metres, which makes flat land look sloped; only "52 % under 5 %,
  72 % under 10 %" is usable there.
- **A test for whatever is built next**: these shares, measured the same way, within a few points of the Earth's
  for an Earth-like planet.

Why step 9 was rough everywhere: its water only cuts, nothing settles (on the Earth what rivers carry fills basins
and plains flat); every level was held to the mean of the level above, cell by cell, so a valley floor could not
widen or fill; ruggedness was allowed wherever the level above sloped, whatever the place is; and nothing says what
a place is (a range's crest and grain, a plateau's edge, a volcano).

## 3. Tried: borrowing fine detail from real land

The simplest form of example-based detail. For each patch of a coarse map (8 × 8 cells, overlapping), the patch of
a library of real regions whose coarse heights are most like it (turned or mirrored as needed) lends what its own
finer heights add to its coarse ones; done once per halving of the cell size. Library: 24 real regions of about
300 km (Alps, Zagros, Andes, Colorado Plateau, Great Plains, Hoggar, Amazon, Norway and others), from the Terrain
Tiles at zoom 9, as cells of 300 m. The regions tested are not in the library.

| Start (real land, coarsened) | Result against the truth at the finest detail | Verdict |
|---|---|---|
| Pyrenees and Ebro, 1.2 km → 300 m | Half of slopes under 0.054 (truth 0.068); nine in ten under 0.22 (truth 0.30) | Believable: valleys in the ranges, the basin stays smooth; softer than the truth |
| Tibesti, 1.2 km → 300 m | 0.024 (truth 0.031); 0.11 (truth 0.16) | Believable: craters kept, plains smooth |
| Cyrenaica coast, 1.2 km → 300 m | 0.005 (truth 0.005); 0.023 (truth 0.029) | Smooth land stays smooth |
| Pyrenees, 4.8 km → 300 m | 0.032 (truth 0.068); 0.11 (truth 0.30) | Fails: stays blurred; the ranges are not recovered |
| Western Europe, 38 km → 2.4 km | 0.006 (truth 0.012); 0.026 (truth 0.068) | Fails: blurred ranges, coasts broken into specks |
| Japan and Korea, 38 km → 2.4 km | 0.005 (truth 0.010); 0.019 (truth 0.047) | Fails the same way |

- **What it shows.** Given a map that is already right at about 1 km, real detail can be borrowed below it and reads
  as real land (about three quarters of the true steepness with this simplest form; a gain matched to the place, a
  larger library and patches chosen with their neighbours would close some of the rest). From 5 km or coarser the
  coarse heights no longer say where the mountains are, and nothing borrowed can put them back.
- **Not done in the trial**: rivers made to run on through borrowed valleys; speed (the trial searched the whole
  library for every patch, minutes a region; an indexed search is a known technique, not measured here); coasts.
- Borrowed detail is real, not caused by the planet's own water. Published precedent: Cortial and others 2019
  (the plate model this engine follows) amplify their planets with real elevation data chosen by the kind of
  mountain and turned to the fold's direction.

## 4. Tried: a quick simulation with sediment settling

A mountain belt pushed up beside lowlands, 512 × 384 cells of 1.2 km, 15 million years in 600 steps: rivers cut
(stream power), and what they carry settles again in hollows and where much is carried over gentle ground, cutting
and settling solved together (Yuan and others 2019); bands of harder and softer rock along the belt. About two
minutes on one core.

- A range cut into branching valleys, ridges of hard rock along its flanks, lowlands left smooth: 76 % of cells
  under 2 % slope. The contrast the user asked for comes from the physics.
- Crude: the belt and its bands were drawn by hand as formulas, too straight and regular; lakes filled along single
  lines instead of spreading (basins that sank stayed under water); no coast, no climate.
- With real detail borrowed on top (300 m) it sharpens the range and leaves the lowlands smooth.
- A first, naive way of settling sediment (cut, then settle, as two passes) undid its own cutting every step; the
  two must be solved together.

## 5. A finer plate simulation is not the way to a dozen kilometres

Measured before (D168, D170): the plate history takes about 7 s at 240 km cells and 31 s at 110 km. A dozen
kilometres is three halvings further: from 45 minutes to several hours, by the same growth. And a finer run is
another planet: two detail levels of the same settings disagreed on land and sea in 38 % of places. What a place is
must come from the history that was run (its plates' edges, where they met, when, how fast), as lines, points and
areas with their causes, not from running it again finer.

## 6. What is published (shape of the land)

Read by a research assistant on 29 November 2026; items marked (not read) could not be opened and are from search
summaries or memory.

- **Uplift and river erosion for making terrain.** Cordonnier and others 2016: ranges from an uplift map;
  the authors' own limits: very regular valleys, no sediment. Braun and Willett 2013 (FastScape): the implicit,
  linear-time solver; about a quarter of a microsecond a cell a step in compiled code (Barnes 2019). Yuan and others
  2019: settling added, linear and implicit; fans at the mouths of valleys merging into a foreland basin. Cordonnier,
  Bovy and Braun 2019: hollows as a graph of basins, linear time. Barnes 2016, 2017: filling and gathering water
  tile by tile for grids larger than memory. goSPL: the same physics on a whole sphere at 5 to 100 km, used at about
  10 km for a hundred million years of the Earth. Tzathas and others 2024: the analytical solution at a chosen time
  instead of stepping, 1024² in 8 s. Schott and others 2023: on the graphics card, with approximate gathering of
  water.
- **Adding detail to a coarse map.** Schott and others 2024, multi-scale erosion: double the detail, erode, settle,
  repeat; graphics card; MIT code. Zhou 2007, Gain 2015, Guérin 2016: patches of real elevation data (real texture;
  rivers break across patches). Argudo 2019: peaks, saddles and rivers from a coarse map.
- **Learned models.** Terrain Diffusion (Goslin 2026): trained on the real Earth, code and weights MIT, seamless on
  a plane, takes coarse elevation and climate as soft guidance at 7.7 km (its 30 m model) or 23 km (90 m model) and
  invents everything finer; needs a graphics card (1.5 to 2 GB; "CPU inference works but is very slow"); trained on
  MERIT DEM and WorldClim for one model (non-commercial or share-alike data) and Copernicus GLO-30 for the other.
  Borg and others 2026: a whole sphere from 78 km sketches, hours on a graphics card, no geology. MESA, TerraFusion:
  non-commercial or no way to give a coarse map.
- **Whole planets.** Cortial 2019 (above); Cortial 2020: rule-based subdivision, main rivers first.
- **From features.** Hnaidi 2010: ridge, river and cliff curves filled in between. Génevaux 2013: the river network
  first, the land built round it. Johansen 2026 (after Quilez, de Carpentier, Fewes): gullies worked out for each
  point from the slope alone, seamless and cheap; lines can stop mid-slope; no true river network.
- **Kinds of land.** Ice-carved valleys, fjords and lakes (Cordonnier 2023; Argudo 2020); dunes (Paris 2019);
  folded layers (Cordonnier 2018); meanders as lines (Paris 2023); river beds carved (Peytavie 2019). Volcanoes,
  craters, coasts: no dedicated recent method found.
- **Tools and games.** World Machine, Gaea, World Creator, Houdini: erosion with sediment, level by level. Star
  Citizen: artist-made height maps of about 4 km blended over the planet. Outerra: real data refined by noise.
  SpaceEngine: noise with erosion-like shapes. None simulates a planet's rivers as a whole.
- **Nothing surveyed gives, ready-made**: a whole sphere, the same planet at every zoom, and causes.

## 7. What is published (colour like a photograph)

- **Colour tables measured from satellite pictures, applied through masks** of height, slope, flow, where sediment
  lies, curvature, wetness: the practice of the terrain tools (Gaea's "SatMaps", World Creator, World Machine,
  Houdini, Terragen). One table alone looks painted; several, blended and lit, look right.
- **Physical rules** for where things are: the tree line (a growing season of at least 94 days at about 6.4 °C),
  snow by temperature and the way a slope faces, greener valley floors by gathered water, bare ground by rock
  (iron reds, pale carbonates and salt, dark basalt), water by depth (red light lost first), plumes at river
  mouths.
- **How real cloud-free mosaics are made**: Sentinel-2 cloudless keeps, for each pixel, the values that are neither
  very bright (cloud) nor very dark (shadow), summer months, one stretch per band; photographed at about 10:30
  local time (light from the south-east in the northern hemisphere); no pure black, shadows slightly blue.
- **Learned translation from heights to pictures**: nothing open that may be used commercially; all need a graphics
  card.

## 8. Data that may be used, and how

Not legal advice. "With credit" means the stated attribution must be shown, also for tables or patches made from
the data.

| Data | Use in a product that may be shared or sold |
|---|---|
| SRTM, NASADEM, ASTER GDEM (heights, 30 m) | Yes |
| Copernicus DEM GLO-30, GLO-90 (heights) | With credit |
| ETOPO 2022 (CC0), GEBCO (public domain): heights and depths | Yes |
| Terrain Tiles (the app's close-up heights) | With each source's credit; no single licence (some sources "all rights reserved"): fine to fetch as now, not the best base for a shipped library |
| Sentinel-2 cloudless 2016 (EOX) | With credit (CC BY 4.0); the years 2018 on are non-commercial |
| NASA Blue Marble Next Generation (monthly, 500 m) | Yes |
| Landsat | Yes |
| ESA WorldCover (land cover, 10 m) | With credit |
| CHELSA climate (CC0) | Yes |
| SoilGrids; GLiM rock map (0.5° grid) | With credit |
| Natural Earth | Yes |
| Not for a product: WorldClim, MERIT DEM, FABDEM, HydroSHEDS v1, Sentinel-2 cloudless 2018 on, MESA | No |
| The Moon and Mars (NASA's elevation data), for airless and thin-air worlds | Not checked yet |

## 9. What follows from it

1. The large shapes of a planet (where ranges, basins, plateaus, volcanoes and coasts are, down to about 1 km)
   have to come from the planet itself: what each place is, from its plate history, as lines, points and areas;
   then erosion **with settling**, level by level. Borrowing fails at this scale; the published physics is known
   to work at it.
2. Below about 1 km, detail borrowed from real land of the same kind reads as real and stays smooth where the
   land is smooth; simulation all the way down is the alternative. To be shown side by side before one is chosen.
3. Colour: tables measured from open satellite pictures as a function of what the planet knows of a place
   (climate, height, slope, wetness, rock, snow, depth of water), with physical rules for where things are.
4. Rivers, lakes and coasts as lines kept from the level that decides them, so they stay where they are at every
   zoom.
5. Tests: the smooth shares above; pictures side by side with real places of the same kind at the same zoom; a
   blind test (which of these is real?).
6. A graphics-card model trained on the Earth is not the main way: it cannot follow the planet below about 8 km,
   needs a strong card, and its data's licences are in doubt for a product. Possibly an optional mode later.

## 10. Second round (29 November 2026, after the user's answers)

**The user's answers.** Close-up detail borrowed from real land: accepted. Colours measured from real satellite
photographs: accepted. The app may be shared or sold, so only data that allows it (section 8). A detail library of
50 to 150 MB to download: accepted. **Whole planets and continents come first, Earth-like worlds first.** Places
whose look is to be matched: Armenia, Australia, Iran, Siberia, the Amazon, the Sahara, and others of our choosing.

**The user's computer** (step 9's test): AMD Ryzen 7 3700X, 16 threads, 32 GB, Windows, 8 workers. A new planet
5.7 s; a fast setting 0.7 s; level 0 in 7 s; a tile about 1.0 s on one worker at every level; estimated, the whole
planet at 4.9 km in 71 s (504 tiles) and a screen of close-up at 150 m in 12 s. So a method four times as heavy
as step 9's still makes the whole planet at 5 km in about five minutes there.

### 10.1 What makes the reference places look real

Real pictures (Sentinel-2 cloudless 2016, about 1.2 km a pixel; Armenia at 300 m) were looked at one by one.

| Place | What the eye reads | What must exist on a planet to give it |
|---|---|---|
| Sahara | Hardly any relief. Dark old massifs and black lava fields, orange sandstone plateaus in curving bands, pale yellow sand seas, bright pans, pale dry river traces | A rock map (kinds of rock, in the pattern the land's structure gives them); where sand gathers; pans; dry drainage |
| Central Australia | Red old ground, dark ridges of folded rock, white salt lakes, pale braided channels, fields of long dunes, greener towards the wet north | Old, long-undisturbed ground reddening; folded layers as ridges; salt lakes at the low points of closed basins; dunes by the wind; a fine gradient of vegetation |
| Iran | Folded belts as curving colour bands; forest only on the rainy side of a range, bare on the other; salt deserts with swirls; pale shallows in the seas; a salt lake | Folded layers; rain and its shadow at the scale of a range; salt; the sea's colour by depth |
| Siberia | Dark forest; great rivers with wide flood plains; countless lakes; a plateau cut by long narrow lakes | Rivers with their width, winding and flood plains; lakes in thousands; lakes in ice-cut valleys |
| Amazon | One green, and rivers: brown from the mountains, black from the forest, winding, with islands and drowned side valleys | Rivers' shapes and the colour of their water by what they carry |
| Armenia | Green where it is high and wet, brown in dry valleys, a great lake, volcanoes, snow on the highest; the light on the slopes | Vegetation by height and moisture; lakes; volcanoes as points; snow lines; relief |

**At these zooms the look is mostly colour with causes (rock, sand, salt, plants, water), not relief.** Relief
shading is faint at 1 km a pixel except in high mountains. The plan needs, beside relief, a layer for what the
ground is made of and covered with.

### 10.2 Tried: colours measured from the real Earth

The engine's own climate, water and ice were worked out on the real Earth's land (its heights averaged into the
foundation's 220 km cells: what a simulated planet has), and a model was fitted from what the engine knows of a
place to the colour of the real satellite picture there, at about 20 km (temperatures of the warmest and coldest
months lowered by the real height above the cell's mean, rain of the year and of the wettest and driest months, rain
against evaporation, ice, run-off, slope).

| On land the model had not seen (one block of about 1,300 km in five) | Share of the colour's variety explained | Error (of 255) |
|---|---|---|
| What the engine draws today (its biomes' colours) | 61 % | 56 |
| Colours measured from the photograph, from climate alone | 86 % | 33 |
| The same with slope and height above the cell | 87 % | 32 |
| A simple smooth model of seven things | 86 % | 33 |

- The warmest month's temperature carries most, then rain against evaporation, the wettest month's rain, run-off.
- **What climate cannot say.** With a whole region left out, its colour is guessed from places of like climate:
  Australia comes out olive (real mean 135, 95, 70; guessed 113, 110, 78), the Sahara far too dark (245, 228, 151
  against 160, 145, 108), the Amazon too pale. Iran and Siberia come out near. Australia's red and the Sahara's
  brightness are the ground's own (old iron-stained ground; sand), not the climate's.
- **Inside one kind of climate, climate explains little**: of the colour's variety within deserts 35 %, dry lands
  27 %, moist lands 19 %, wet lands 27 %. The rest is rock, sand, water, relief and (on the Earth) people.
  Climate gives the palette; the patterns need their own causes.
- **Given to the simulated planet**, the palette is far nearer a real planet's than today's flat colours. A model
  free to bend (boosted trees over thirteen things) drew swirls where the planet's climates are unlike any on the
  Earth (27 % of its land lies outside what the Earth has, in these measures; the Earth run and the planet were
  also made by the engine's two calculations). The simple smooth model gave a clean picture with a few dark
  blotches in such places. So: few inputs, a smooth and physically ordered model (how much is plant, what plant,
  what ground, snow), measured with the same calculation the planets use, and held to the Earth's range.

- **A finer mesh does not give a finer climate.** Asked for cells of 110 km and of 55 km on the real Earth, the
  engine's climate took 4 s and 7 s on one core and explained no more of the colours (87 % at all three). Its rain
  is worked out on cells of about 480 km whatever the mesh, and laid smoothly onto it: rain on one side of a range
  and its shadow on the other (the forest on the Caspian side of Iran's northern range, bare ground behind it) is
  not in it. That needs a new piece: rain laid down to the land's own detail by the winds and the slopes they
  climb, the engine's totals kept.

### 10.3 Measured: coasts

Both at about 20 km. The Earth: 574,000 km of coast, 3.85 thousand km for each million km² of land; land masses
over 1,000 km²: 223; over 10,000 km²: 63; over 100,000 km²: 22; over a million: 5. The simulated planet (its
foundation read smoothly): 387,000 km, 2.58 for each million km²; 54, 41, 21 and 10. The planet has the Earth's
count of large lands and a quarter of its islands, and a third less coast for its land.

### 10.4 Tried: borrowing at the scale of continents, told where the land is rugged

The trial of section 3 from 38 km to 2.4 km, with the search also given how rough the land truly is in each
coarse cell (which a planet's features would say). Western Europe: half of slopes under 0.009 (truth 0.012; without
the knowledge 0.006), nine in ten under 0.036 (truth 0.068; without 0.026). Still blurred, no real ridges and
valleys in the Alps, coasts still broken into specks. **Patches of real land cannot make the shapes of regions**,
even told where they should be rough: those have to be simulated or built from features. Borrowing is for the last
kilometre.

### 10.5 Everything that can be done, as it stands after both rounds

"Tried" means a trial in this research; "known" means published or standard practice, not tried here; "idea" means
neither yet.

**What the ground is made of and covered with** (most of the look at the zooms that come first)

| Lever | What it gives | State |
|---|---|---|
| Colours measured from the real Earth, as a smooth function of what the engine knows (how much plant, which plant, what ground, snow), taught from wild land only (crops and towns left out with a land-cover map), with the calculation the planets use | The palette of a real planet, whole-planet and continent | Tried: 86 to 87 % against 61 % today |
| A rock map: the layers each region laid down through the planet's own history (limestone where a shallow sea stood, sandstone below mountains, salt in closed dry basins, lava where it erupted), bent by the structure and cut by erosion | Curving colour bands, dark massifs, black lava fields, pale plateaus; and hard layers as ridges and cliffs | Idea (layered rock with erosion is known: Cordonnier 2018) |
| Loose ground: sand where wind and basins gather it, with dunes by the wind's directions; salt pans at the low points of closed dry basins; river plains and fans from the erosion's own deposits; old undisturbed dry ground reddened | Sand seas, salt lakes, pale washes, red deserts | Idea; its rules' numbers are being checked against sources |
| Rain and temperature laid down to the land's own detail: more rain where the engine's winds climb, less behind; colder with height; the engine's totals for each of its cells kept | Green on the rainy side of ranges, belts by height, dry lee sides | Known physics, a new piece: the engine's rain is on 480 km cells (10.2) |
| Water: rivers as wide as their flow, winding or braided by slope and load, brown, black or clear by what they carry; flood plains; lakes by the water's balance, thaw lakes by the thousand in frozen lowlands, long lakes in ice-cut valleys; wetlands; deltas | What the Amazon and Siberia are made of | Known rules, their numbers being checked against sources; the app already winds drawn rivers |
| The sea: pale over shelves and shallows, plumes at river mouths, ice | Coasts that read as real from afar | Known |
| Snow and ice: glaciers from high wet mountains; by month if wanted (monthly colours can be measured from NASA's monthly pictures) | Snow lines, ice tongues, seasons | Known |
| The photograph's finish: light baked as in real mosaics, its tone curve, no hard edges between kinds of land | Reads as a photograph, not a painting | Known |

**Shape**

| Lever | What it gives | State |
|---|---|---|
| What each place is, as lines, points and areas with their causes, from the plate history | Sharp ranges, faults, volcano chains, basins, at any zoom | Idea (the user's); the history holds what is needed |
| Erosion with settling, level by level, with the rock map's hardness | Rough ranges, smooth basins and plains, fans, ridges of hard rock | Tried (crude); known to work at this scale |
| Coasts and islands: valleys drowned by the sea's rise, deltas, island arcs and hotspot chains from the features | The Earth's four times as many islands and half as much coast again | Measured gap; known causes |
| The sea floor: ridges broken by faults, trenches, seamount chains, shelves and slopes | Real-looking oceans in the relief | Known rules |
| Close-ups: real detail borrowed below about 1 km; height and photograph borrowed from the same real place, so texture, shadows and valleys agree | The last kilometre, photographic | Height tried; height with photograph is an idea |
| Shapes of single landforms taken from real ones (volcano cones, dune fields) | Sure realism for things hard to simulate | Idea (practice in games) |

**Making sure it is real**

| Lever | What it gives | State |
|---|---|---|
| The Earth as the test planet for every part: given the real Earth's input, does the part give back the real Earth? | A number for every part, and what to mend next | Used here for colour and for borrowed detail |
| Every rule's numbers measured on the Earth | No guessed constants | Used here (smooth shares, slopes, coasts) |
| The reference places side by side at the same zoom; a blind test (which is real?) | The user's eye as the judge | Planned |

**Not the main way**: patches of real land for the shapes of regions (tried twice, fails); a finer plate history
(hours, and another planet); a learned model on a graphics card (cannot follow the planet below about 8 km, data
licences in doubt for a product).

## Sources

Shape of the land: Cordonnier 2016 doi:10.1111/cgf.12820; Braun and Willett 2013 (Geomorphology 180–181), timed
in Barnes 2019 arXiv:1803.02977; Barnes 2014 arXiv:1511.04463, 2016 arXiv:1606.06204, 2017 arXiv:1608.04431;
Cordonnier, Bovy, Braun 2019 esurf.copernicus.org/articles/7/549/2019; Yuan 2019 doi:10.1029/2018JF004867; goSPL
csdms.colorado.edu/wiki/Model:Gospl; Tzathas 2024 doi:10.1111/cgf.15033; Schott 2023 doi:10.1145/3592787 and
github.com/H-Schott/StreamPowerErosion; Schott 2024 doi:10.1145/3658200 and github.com/H-Schott/MultiScaleErosion;
Jain 2024 (FastFlow) doi:10.1111/cgf.15243; Goslin 2026 arXiv:2512.08309 and github.com/xandergos/terrain-diffusion;
Borg 2026 doi:10.1111/cgf.70390; Lochner 2023 doi:10.1111/cgf.14941; Cortial 2019 hal.science/hal-02136820; Cortial
2020 hal.science/hal-02967067; Guérin 2016 hal.science/hal-01258986; Gain 2015 doi:10.1111/cgf.12545; Zhou 2007
doi:10.1109/TVCG.2007.1027; Argudo 2019 hal.science/hal-02326472; Hnaidi 2010; Génevaux 2013
hal.science/hal-01339224; Johansen 2026 blog.runevision.com/2026/03; Cordonnier 2023 doi:10.1145/3592422; Argudo
2020 hal.science/hal-02929531; Paris 2019 doi:10.1111/cgf.13815; Cordonnier 2018 (IEEE TVCG 24(5)); Paris 2023
hal.science/hal-04227965; Peytavie 2019 doi:10.1111/cgf.13814.

Colour and data: docs.quadspinner.com/Reference/Color/SatMaps.html; docs.gaea.app (SatMap, TextureBase,
ColorErosion); help.world-machine.com/topic/device-erosion; sidefx.com/docs/houdini (heightfield_erode,
heightfield_maskbyfeature); Körner 2012 (tree line) pmc.ncbi.nlm.nih.gov/articles/PMC3535059; Premože, Thompson,
Shirley 1999; eox.at/2017/03/sentinel-2-cloudless and cloudless.eox.at (licences); NASA Blue Marble Next Generation
science.nasa.gov/earth/earth-observatory/blue-marble-next-generation; esa-worldcover.org/en/data-access; Copernicus
DEM licence (dataspace.copernicus.eu, COP-DEM); registry.opendata.aws/terrain-tiles and
github.com/tilezen/joerd/blob/master/docs/attribution.md; ncei.noaa.gov/products/etopo-global-relief-model;
gebco.net; chelsa-climate.org; worldclim.org/about.html; global-hydrodynamics.github.io/MERIT_DEM;
isric.org/explore/soilgrids; doi.pangaea.de/10.1594/PANGAEA.788537 (GLiM); hydrosheds.org.
