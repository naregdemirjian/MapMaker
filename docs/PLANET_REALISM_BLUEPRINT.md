# Planet realism blueprint: fictional planets that look like real satellite maps

30 November 2026. This is the repository's copy of the research document; the same document, shared: https://claude.ai/artifact/69gUhvyZXFygTFTDBoCafP. Its scripts and pictures are in `docs/research/planet-realism/`. Nothing in the app was changed by it (decision D289).

## Summary in plain words

You are right on every point you raised, and the measurements show why. The planets can reach the look of a real satellite map at whole-world and regional zooms, but not by adding detail to what exists. Three things have to change, in this order: the levels of the land, how colour is made, and how the map is drawn. After that, and only if it passes its proof, a model that has learned from the real Earth adds what simulation cannot. Nothing in the app was changed for this document.

### What is wrong today

| Your complaint | What the measurements say | The cause |
| --- | --- | --- |
| Blobby continents and coasts | The coast is 30 % shorter than the Earth's and has a quarter of its islands | The land stands more than twice as high as the Earth's and meets the sea six times more steeply, so the shore has no flat ground to wander over. Only 8 % of the land is lowland, against 28 % on Earth |
| The six-sided foundation showing | Confirmed in the app's own colour picture | Colours and the sea's edge are partly read from whole foundation cells, 220 km across |
| No detail smaller than the blobs | The real Earth keeps only a third of its coast and 4 % of its islands when seen at the foundation's scale. Japan vanishes | Two thirds of a real outline lives below the foundation's cells, and today's relief is only allowed to decorate the foundation |
| Wrinkly everywhere | 36 to 63 % of the map's fine contrast is relief shading. On the real Earth it is 0.3 % | The map draws every slope 6 to 12 times steeper than it is |
| Mountains everywhere | Lowlands are twice as bumpy as the Earth's, uplands smoother than the Earth's | Random bumps were added to all land in step 12 |
| Flat, patchy colour | A third of the land is one flat colour, against 3 % on Earth | Land is sorted into a dozen kinds, each with one colour |

### The plan, in five stages

1. **Draw it true.** Light with real slopes, colour from the fine relief only, the sea by its depth, rivers as coloured corridors. This removes the wrinkles and the six-sided patches. Small, certain work.
2. **Right levels.** Old land is worn down towards sea level and plains and shelves are built, as on Earth, and the fine relief is freed to move coasts. This gives lowlands, wandering shores, inland seas and more islands, with mountains only where plates meet.
3. **Colour from causes.** Colour becomes a mix of how much tree, grass, bare ground, snow and water covers each place, with rock, sand, salt and wetness giving the pattern.
4. **Learned parts.** A model trained on the real Earth fills in shapes between the foundation and the valleys, and the last share of colour variety. Each comes behind a proof of concept that can fail without harming stages 1 to 3.
5. **Closer in.** Ice-cut coasts, deltas, island arcs, and the same quality at closer zooms.

Every stage has pass marks measured on the real Earth (section 10). New kinds of world wait until the whole-world view passes.

### What was tested for this document

| Test | Result |
| --- | --- |
| Re-levelling the planet's land to the Earth's proportions, on numbers only | Its coast more than doubles in length and its islands rise from 56 to as many as 199 (Earth 223). The blobby outline is mostly the wrong levels |
| Colour from climate and terrain alone, on the real Earth | The broad pattern comes out (67 % of colour). The fine pattern does not (14 %). So colour needs more causes and a learned part |
| A small model that learns shapes from the Earth, trained here for two hours, tried on regions of the Earth it never saw | On unseen Earth it draws coasts as intricate as real ones and recovers 50 to 80 % of the true coast length in East Asia. It cannot bring back land the foundation never had. On the test planet itself it added almost nothing (a tenth more coast), because our foundation's coarse shapes are unlike the Earth's. That is the main risk of the learned route |

### What is not yet known

- Whether erosion alone, with the right levels, reaches the Earth's numbers. The first job of the roadmap measures this.
- Whether a properly trained model passes the tests on invented planets. The small one tried here did not. This needs a graphics card for training, and a foundation whose coarse shapes look like the Earth's.
- Whether rain shadows can be made from the engine's coarse winds. A first try failed in step 13.

### What I need from you

1. Whether to train on a rented graphics card when stage 4 is reached. Stages 1 to 3 need none.
2. Whether "new land" may take some tens of seconds to sharpen, in place of 6 s, from stage 2 on.
3. Whether to start with stage 1 now, as I recommend.

The sections below give the measurements, the science, each solution with its equations, the tests and the sources. Section 11 says how far each source was checked.

## 1. Diagnosis: what is wrong today, measured

The planets fail for three measured reasons, in this order: the shape of the land, the colours laid on it, and the way the map is drawn. Every figure below compares the test planet (Earth-like preset, seed 4, Standard relief at 5 km) with the real Earth, measured the same way.

![The real Earth, whole-world view, as a cloud-free satellite composite](research/planet-realism/figures/01-earth-whole-world.jpg)

*The real Earth at whole-world zoom (Sentinel-2 cloudless, 2016).*

![The test planet at the same zoom, as the app draws it today](research/planet-realism/figures/02-planet-today-whole-world.jpg)

*The test planet at the same zoom, as the app draws it today. Smooth outlines, a pale halo of constant width round every coast, flat patches of colour, and shading that wrinkles all the land.*

### 1.1 The shape of the land

The land stands twice as high as the Earth's, meets the sea six times more steeply, and is equally bumpy everywhere.

| Measure (grids of 20 km) | Earth | Test planet |
| --- | --- | --- |
| Coast length with a 20 km ruler | 574,000 km | 400,000 km |
| Coast length with a 160 km ruler | 324,000 km | 307,000 km |
| Coast's fractal dimension, 20 to 160 km | 1.27 | 1.12 |
| Land masses over 1,000 km² | 223 | 56 |
| Land masses over 1 million km² | 5 | 5 |
| Land below 200 m (latitudes under 60°) | 27.7 % | 7.9 % |
| Land below 500 m | 58.2 % | 20.5 % |
| Median height of land | 400 m | 952 m |
| Rise of the land where it meets the sea, at the foundation's scale | 0.59 m per km | 3.86 m per km |
| Bumps finer than the foundation, on low land (100 to 200 m) | 175 m | 359 m |
| The same on uplands (1,000 to 1,500 m) | 465 m | 291 m |

- **Seen with a coarse ruler the two coasts are nearly equal; seen with a fine one the Earth's is over 40 % longer.** All of the missing coast is detail finer than about 150 km.
- **The steep rise at the coast is why the outline is blobby.** On the Earth a hill or hollow of 100 m moves the shoreline by about 170 km. On the planet it moves it by 26 km, so the shore cannot wander.
- **The bumps are in the wrong places.** The Earth is smoothest on its low plains and nearly three times rougher in its uplands. The planet is twice as bumpy as the Earth on its lowlands and smoother than the Earth in its uplands. This is the "wrinkly everywhere" and "mountains everywhere" look, and the land standing more than twice as high adds to it.
- **Not at fault:** the number of continents (5 and 5), the share of land (31.5 % against 29.2 %), the share of shallow sea, and the amount of relief in each octave from 20 to 160 km, which is within 2 % of the Earth's. The relief is the right size. It is in the wrong places.
- A note on the test planet. These figures are for the planet as the app makes it today (Earth-like preset, seed 4, named Aster in the test). Step 12's record (D276) measured an earlier build of the same seed and gave slightly better figures (82 land masses, 11 % under 200 m).

### 1.2 The colours

A third of the planet's land is flat colour with no variation at all, against 3 % on the Earth.

| Measure (pictures of 10 km a pixel, land within 55° of the equator) | Earth, as photographed | Test planet, colours alone |
| --- | --- | --- |
| Variety of lightness finer than 80 km (L\* units) | 7.3 | 4.1 |
| Land pixels identical to their neighbours | 3.1 % | 31.9 % |
| Share of all colour change packed into the sharpest 1 % of pixels | 6.5 % | 19.5 % |
| Distinct colours in a window of 320 km | 102 | 20 |

- The planet's colours change in steps at edges; the Earth's change everywhere, gently.
- The kinds of land are decided for whole foundation cells, so their borders are six-sided and 220 km across. Where the fine relief and the foundation disagree about land and sea, whole six-sided cells of land colour show in the water. This confirms what you saw in the lakes.
- Rain is worked out on cells of about 480 km, so a mountain range has no wet side and dry side.

![The planet's colours seen close, about 6,000 km across, with six-sided patches](research/planet-realism/figures/03-planet-colours-six-sided-cells.jpg)

*The planet's own colour picture, about 6,000 km across, before shading. The six-sided patches are foundation cells: whole cells of one land colour, some of them standing in the sea.*

### 1.3 The way the map is drawn

The map draws every slope 6 to 12 times steeper than it is.

| Share of the fine contrast (finer than 80 km) that is relief shading |  |
| --- | --- |
| The Earth as photographed | 0.3 % |
| The planet's map at whole-world zoom (slopes drawn 12 times steeper) | 63 % |
| The planet's map at 10 km a pixel (slopes drawn 6 times steeper) | 36 % |
| The planet's map if slopes were drawn true | 1.5 % |

From space the real Earth shows almost no relief shading: what the eye reads is colour (plants, rock, sand, snow, water). Our map gets most of its texture from exaggerated shading, so every small bump is drawn as a range.

### 1.4 Three tests that locate the faults

1. **How much can the foundation carry at all?** The real Earth, smoothed to the foundation's scale (cells of 220 km), keeps 36 % of its coast length (209,000 of 574,000 km) and 9 of its 223 islands. Japan disappears altogether. Two thirds of a real outline lives below the foundation's cells, so it must be made there, whatever the foundation is.
2. **What does the steep coast cost?** The planet's heights were re-levelled, rank for rank, to the Earth's proportions at the foundation's scale, and its own fine detail put back unchanged. Its coast grew from 400,000 km to 1,050,000 km, far past the Earth's, and its islands from 56 to 89. With the detail also made as strong as the Earth's at each height, islands rose to 199 (Earth 223) and the number-area exponent to 0.55 (Earth 0.50). So the outline's blobbiness is mostly the wrong levels. The overshoot in coast length says the planet's fine detail is too ragged for flat ground, where real shores are smoothed by waves and sediment. This was a what-if on numbers, not a build.
3. **Is the fine relief too strong?** No. Its amount matches the Earth's in every octave from 20 to 160 km. The fault is where it sits: about 350 m of bumps on the lowlands, most likely the random blocks added in D276 as "the crust's grain" (not yet separated from other causes), and the exaggerated drawing.

### 1.5 Where the faults sit in the code

| Fault | Where | What happens there |
| --- | --- | --- |
| Land too high, coast too steep | `src/planet/tectonics/isostasy.ts` | A normal continent floats 500 m above the sea and drops to the ocean floor within one or two cells. Nothing wears continents down to sea level or builds plains and shelves over geological time. |
| Coasts cannot move | `src/planet/detail/relief.ts` (D276) | The 5 km relief is held to each foundation cell's mean height, so it can only decorate the foundation's outline. |
| Bumps everywhere | `relief.ts`, "the crust's grain" | Random blocks of 50 to 400 km, 80 to 260 m high, on all land. |
| Six-sided colour patches | `src/planet/detail/ground.ts`, the cover picture | Part of what decides a kind of land is read from the nearest foundation cell, and the picture drawn wherever the relief has sea is the foundation's own, cell by cell. |
| No rain shadow | the climate, D278 | Rain on cells of 480 km. |
| Wrinkled look | `src/render-engine/terrain-gl.ts`, `src/terrain/look.ts` | Slopes multiplied by 6, and by more the further out the view. |

## 2. Why the real Earth looks the way it does

Seen from space the Earth is a map of colour, and a handful of processes each leave a signature in it that can be measured. A generator has to reproduce the signatures; if it does, the look follows.

### 2.1 The outline: two kinds of crust and a sea that finds the step between them

- **Two levels.** Continental crust floats high and ocean crust low, so heights cluster at two levels: a few hundred metres above the sea, and four to five kilometres below it ([NOAA's hypsographic curve](https://www.ncei.noaa.gov/products/etopo-global-relief-model)).
- **A wide flat step at sea level.** Rivers wear land down towards the sea's level and stop there. What they carry builds plains and shelves up to that level and stops there too. Over tens of millions of years this makes the low, flat margin of every old continent.
- **Measured here:** 27.7 % of the Earth's ice-free land lies below 200 m, and shallow sea (under 200 m deep) covers another 4.3 % of the globe. Across this step the surface rises only about 0.6 m per km.
- **Why that matters most.** The shoreline is where the sea's level cuts this nearly flat surface. Any small rise or hollow moves it a long way. That is the source of bays, peninsulas, inland seas and offshore islands.
- **The sea has moved.** Twenty-one thousand years ago it stood 134 m lower ([Lambeck and others 2014](https://doi.org/10.1073/pnas.1411762111)). River valleys cut then are drowned now: estuaries, rias, fjords and island-strewn shelves.
- **Signatures.** Rocky coasts have a fractal dimension near 4/3 and sedimentary coasts near 1 ([Sapoval and others 2004](https://arxiv.org/abs/cond-mat/0311509); [Boffetta and others 2008](https://arxiv.org/abs/0712.3076)). Islands follow a number-area rule, N(larger than A) proportional to A to the power minus b, with b about 0.65, from 0.5 to 0.75 by region ([Mandelbrot 1975](https://pmc.ncbi.nlm.nih.gov/articles/PMC433088/)). Measured here on a 20 km grid: dimension 1.27, b = 0.50.

### 2.2 Plates: where the high ground is, and why it is rare

- The surface is seven large plates and a population of small ones, laid out by where the ocean floor sinks back into the mantle ([Mallard and others 2016](https://doi.org/10.1038/nature17992)); the standard model counts 52 plates plus zones too broken to divide ([Bird 2003](https://doi.org/10.1029/2001GC000252)).
- Mountains rise only where plates meet or have met: collision belts hundreds of kilometres wide, volcanic arcs above sinking plates, rift shoulders, hotspot swells. Everywhere else the land is old and worn low.
- Island arcs, ocean plateaus and continental slivers ride the ocean floor and are later welded onto continents, adding islands, peninsulas and ragged margins ([Tetreault and Buiter 2014](https://doi.org/10.5194/se-5-1243-2014)).
- The ocean floor deepens with its age as it cools ([Stein and Stein 1992](https://doi.org/10.1038/359123a0)), which gives mid-ocean ridges, abyssal plains and trenches.
- **Signature, measured here:** relief is concentrated. Bumps finer than 300 km are 175 m high on the Earth's lowlands and 465 m on its uplands. Only 9 % of land between 20° and 55° N is steeper than 3 % at a 10 km scale.

### 2.3 Water on land: valleys, plains, deltas, lakes

- Rivers cut where they are steep and carry much water, and drop their load where they slow. One law (the stream power law, section 4.2) gives branching valleys, a river's concave long profile, evenly spaced ridges and valleys ([Perron and others 2009](https://doi.org/10.1038/nature08174)), and the length of a river from its basin's area, L = 1.4 A^0.6 in miles and square miles ([Hack 1957](https://doi.org/10.3133/pp294B)).
- What rivers drop builds fans, flood plains, foreland basins and deltas; 40 % of 5,399 coastal rivers studied end in a delta ([Caldwell and others 2019](https://doi.org/10.5194/esurf-7-773-2019)). Sandy shores are 31 % of the ice-free coast ([Luijendijk and others 2018](https://doi.org/10.1038/s41598-018-24630-6)).
- Lakes: 1.42 million of at least 10 hectares, 1.8 % of the land ([Messager and others 2016](https://doi.org/10.1038/ncomms13603)). Most lie where ice sheets scraped the ground or where the ground is frozen.

### 2.4 Ice

Glaciers cut U-shaped valleys, cirques, fjords and lake basins, and ice sheets scour whole shields into thousands of lakes and skerries ([Cordonnier and others 2023](https://doi.org/10.1145/3592422); [Liebl and others 2023](https://doi.org/10.5194/gmd-16-1315-2023)). The intricate coasts of Norway, Chile, British Columbia and Arctic Canada are ice-cut, not river-cut.

### 2.5 Climate, plants and the colour of the ground

- Air circulates in belts set by the planet's rotation and heating, which fixes the wet tropics, the dry subtropics and the stormy middle latitudes. Mountains wring rain from the wind on one side and leave the other dry ([Smith and Barstad 2004](<https://doi.org/10.1175/1520-0469(2004)061%3C1377:ALTOOP%3E2.0.CO;2>); [Roe 2005](https://doi.org/10.1146/annurev.earth.33.092203.122541)).
- Plants follow water and warmth. Trees stop where the growing season is shorter than 94 days or cooler than 6.4 °C ([Paulsen and Körner 2014](https://doi.org/10.1007/s00035-014-0124-0)). Between about 1,000 and 2,500 mm of rain, land is either forest or savanna, and fire decides which ([Hirota and others 2011](https://doi.org/10.1126/science.1210657); [Staver and others 2011](https://doi.org/10.1126/science.1210465)).
- **Measured in this project (29 November):** climate alone explains 86 % of the Earth's colour at 20 km. Inside one kind of climate it explains only 19 to 35 %. The rest is rock, sand, salt, water and relief. Climate gives the palette; the pattern needs its own causes.
- Bare ground takes its colour from its rock and its age: iron reddens old stable surfaces, sand gathers downwind of its sources, salt whitens the floors of closed dry basins, fresh lava is black (numbers in `PLANET_DETAIL_RESEARCH.md`, section 10.6).
- Water is dark blue where deep, pale over shelves and sandbanks, and brown, green or black by what rivers carry.

### 2.6 Light, and how the pictures are made

- Whole-Earth satellite maps are not photographs. They are composites: for each place, the clearest of many views over months, corrected to one sun angle. Google built its global view from Landsat 7 in 2013 and mostly Landsat 8 in 2016, choosing the clearest pixels from nearly a petabyte of images ([Google 2013](https://blog.google/products/earth/only-clear-skies-on-google-maps-and/); [Google 2016](https://blog.google/products/earth/keeping-earth-up-to-date-and-looking/)). Sentinel-2 cloudless sorts each pixel's views by brightness and keeps the middle ones ([EOX 2017](https://eox.at/2017/03/sentinel-2-cloudless/)).
- The result has no clouds, almost no shadows and even lighting. **Measured here:** at 10 km a pixel, relief shading explains 0.3 % of the picture's fine contrast.
- The detail is real at every scale: the variety of lightness is about the same in every octave from 10 km to 160 km (4 to 5 L\* units each), and only 3 % of land pixels equal their neighbours.

### 2.7 What follows for a generator

1. Get the heights near sea level right first. The outline depends on them more than on anything else.
2. Put roughness only where the planet's history puts it.
3. Give colour causes at every scale: climate for the palette, then relief, water, rock, sand and salt for the pattern.
4. Draw it as a composite satellite map is drawn: colour first, true light, no exaggeration.

## 3. The fundamental problems, from first principles

The whole task reduces to one requirement: every octave of scale, from 10,000 km down to the finest zoom, must carry real information that has a cause. Each problem below is that requirement applied to one part of the planet. For each, the table gives what a correct answer must satisfy and how far today's system is from it.

|  | Problem | What a correct answer must satisfy | Today |
| --- | --- | --- | --- |
| A | **The planet's large structure.** Where continents, oceans, mountain belts, basins, arcs and rifts are. | Heights with the Earth's two levels and its flat step at sea level. High ground only along present and past plate edges. Shapes with content at every scale from 200 km to 10,000 km. | The plate history gives sound large shapes. Its heights are wrong near sea level (land more than twice too high, coast six times too steep), and it has no content below 220 km. |
| B | **Terrain between 5 and 220 km.** Ranges, valleys, plains, coasts, islands. | The Earth's statistics, band by band: coast dimension about 1.27, islands by the number-area rule, roughness three times stronger in uplands than lowlands, 28 % of land under 200 m. | Dimension 1.12, a quarter of the islands, lowlands twice too bumpy, 8 % under 200 m. The relief may only decorate the foundation. |
| C | **Surface appearance.** The colour of every place. | A continuous field with variety in every octave (4 to 5 L\* units each on Earth), from causes: plants, soil, rock, sand, salt, snow, water. | Half the Earth's variety. A third of the land is flat colour. Patches in six-sided cells. |
| D | **Rivers and water.** Networks, lakes, deltas, wetlands, the sea's colour. | Rivers that run downhill to the sea at every zoom, with width, flood plains and deltas in proportion to their flow. Lakes in the right number and places. Water coloured by depth and load. | Networks are sound (they come from the erosion model). Rivers are drawn as lines of one colour. No flood plains, deltas or green corridors. Uniform pale halo for shelves. |
| E | **Climate and living cover.** Temperature, rain, ice, plants. | Wet and dry sides of ranges. Vegetation as amounts (how much tree, grass, bare ground), not classes. Snow lines and tree lines that follow relief. | Rain on 480 km cells, no rain shadow. Land sorted into classes, each with one measured colour. |
| F | **Detail across scales.** One planet at every zoom. | Each finer level adds only what the coarser one cannot hold, and averages back to it. No seams. Fast enough to make on a home computer and keep on disk. | Built and working for heights from 39 km to 150 m (steps 12 to 15). It refines whatever it is given, so it inherits faults A and B. |

Three points decide the order of work.

- **A and B come first.** Colour is computed from heights, slopes and water, so wrong shapes make wrong colours however good the colour model is.
- **The whole-world view is decided between 10 and 300 km.** That is exactly the band where today's system has the least information: below the foundation's cells and above the relief's valleys.
- **F is the part already built well.** The level-by-level engine (D276, D283, D286) stays. What changes is what it is fed and what it is held to.

## 4. Solutions, problem by problem

Each solution gives the problem, the science, the model in equations, the method, the data, the output, how it fits the rest, its limits, the alternatives and a recommendation, and ends with how strong the evidence is. They are numbered 4.1 to 4.6 in the order in which each feeds the next: problems A, B, D, E, C and F.

## 4.1 Solution A: the planet's structure, from 220 km down to 10 km

Keep the plate history for where things are. Repair its heights with the grading law of section 4.2. Make everything finer than its cells with a model that has learned the Earth's shapes and is told what the plates know. Then let erosion make the result obey water.

**The problem.** The plate history works on cells of 220 km. Section 1.4 showed that the real Earth, seen at that scale, keeps a third of its coast and 4 % of its islands. So two thirds of any believable outline has to be made below the foundation, and made with real structure, not noise.

**The science.** Between 10 and 220 km the Earth's shape comes from many things acting together: sheets of rock folded and stacked every 10 to 40 km along collision belts; blocks dropped and tilted along rifts; volcanic arcs 100 to 300 km behind trenches; seas opened behind arcs, which leave island chains like Japan; slivers welded onto margins; shelves drowned by the last rise of the sea; ice. Nobody simulates all of these for a whole planet in minutes. The published tectonic planet generator keeps a crust of 50 to 500 km and adds everything finer from real elevation data ([Cortial and others 2019](https://doi.org/10.1111/cgf.13614)).

**Three ways to make this band.**

| Way | What it is | Strength | Weakness |
| --- | --- | --- | --- |
| Rules and erosion | Today's way, improved as in section 4.2 | Causes; any kind of world | Only as rich as the rules written |
| Learned from the Earth | A generative model conditioned on the plate history | The Earth's own statistics | One planet to learn from; no physics |
| Both | The learned model proposes, erosion disposes | Richness and physics | Most to build. Recommended if it passes its tests |

**The learned model, exactly.** A conditional diffusion model.

- **What it is given, for every place:** the smoothed, graded heights; how near the place is to each kind of plate boundary (trench, collision, ridge or rift, transform), and on which side; crust kind and age; arc and hotspot volcanoes; latitude.
- **What it returns:** heights at 10 km. A second pass, or erosion alone, takes them to 5 km.
- **Its working variable** is a signed square root of height, so that the few hundred metres either side of sea level, where coasts are decided, are well resolved:

```math
t(h) = \operatorname{sign}(h)\,\frac{\sqrt{|h|}}{40}, \qquad r = t(h) - t(\bar h)
```

- **Training** (the EDM formulation, [Karras and others 2022](https://arxiv.org/abs/2206.00364)): noise n of strength σ is added to the true remainder r, and the network D learns to remove it, given the conditions c:

```math
\min_\theta\ \mathbb{E}_{\sigma,n}\ \lambda(\sigma)\,\big\|D_\theta(r + \sigma n;\ \sigma,\ c) - r\big\|^2
```

- **Making a planet:** start from pure noise and follow the network down to no noise, in 20 steps, or 1 to 4 after distillation:

```math
\frac{dr}{d\sigma} = \frac{r - D_\theta(r;\ \sigma,\ c)}{\sigma}, \qquad D = D_{\emptyset} + w\,\big(D_c - D_{\emptyset}\big)
```

- The second formula strengthens what the plate boundaries contribute by a factor w ([Ho and Salimans 2022](https://arxiv.org/abs/2207.12598)).
- **Tiles.** The network is built with no layer that looks at the whole picture, so a tile worked out with a margin equals the same area cut from a larger run. The noise comes from the planet's seed and the tile's address.
- **Afterwards.** Scales above about 500 km are held to the foundation by section 4.6's projection. Erosion then runs the last few million years: it fills false pits, cuts valleys where the rain is, builds deltas and shelves, and sets lakes.

**Data.** ETOPO 2022 for the Earth's land and sea floor (public domain). Bird's plate boundaries (open data). Crust age and kind: sources to be chosen and their licences checked. The whole Earth at 5 km is 25 million cells: small. Regions are kept out of training for testing.

### 4.1.1 Tried for this document: a first proof on a processor

A small version was built and trained here, to find out whether the idea works at all before recommending it.

- **The model:** 2.9 million parameters. **The data:** the Earth's heights at 10 km, 70° S to 70° N, and Bird's plate boundaries as four maps.
- **Kept out of training, for the test:** East Asia (115 to 150° E, 20 to 50° N) and the Caribbean with Central America.
- **Training:** about two hours on four processor cores, 14,000 steps. A proper training is of the order of a hundred times more, on a graphics card.
- **The test:** the model is given only the smoothed heights of an unseen region, with or without its plate boundaries, and asked for the finer shapes. Each figure is the mean of two random draws.

| East Asia (never seen in training) | Coast length, share of the truth | Coast's fractal dimension | Islands over about 600 km² | Relief at 20 to 160 km, share of the truth |
| --- | --- | --- | --- | --- |
| The truth | 100 % | 1.26 | 14 | 100 % |
| Smoothed heights, as given | 21 % | 1.01 | 1 | about 10 % |
| Model, heights only | 40 % | 1.23 | 6 | 35 % |
| Model, with plate boundaries | 52 % | 1.31 | 8 | 44 % |
| Model, plate boundaries strengthened 3 times | 81 % | 1.40 | 18 | 70 % |

| Caribbean and Central America (never seen) | Coast length, share of the truth | Dimension | Islands | Land, share of the area |
| --- | --- | --- | --- | --- |
| The truth | 100 % | 1.32 | 18 | 21 % |
| Smoothed heights, as given | 18 % | 1.01 | 2 | 11 % |
| Model, with plate boundaries | 30 % | 1.24 | 9 | 11 % |
| Model, plate boundaries strengthened 3 times | 37 % | 1.29 | 12 | 11 % |

![East Asia: the truth, the smoothed heights given, and two results from the model](research/planet-realism/figures/05-learned-shapes-east-asia.jpg)

*East Asia, never shown to the model. From left: the truth; the smoothed heights it was given; its result with plate boundaries; its result with them strengthened 3 times. Heights only, in plain map colours. The coasts it draws look natural. Japan does not return.*

![The Caribbean and Central America: the truth, the smoothed heights given, and two results](research/planet-realism/figures/06-learned-shapes-caribbean.jpg)

*The Caribbean and Central America, the same four panels.*

What this shows.

1. **Learning gives real-looking coasts.** From a smooth blob the model draws a shore with bays, headlands and offshore islands whose intricacy matches the real coast's (dimension 1.2 to 1.4 against 1.26 and 1.32). No rule in the app does this today.
2. **Telling it where plates meet helps, measurably.** In East Asia: a third more coast, a third more islands and a quarter more relief than from heights alone. Strengthened, it reaches four fifths of the true coast length.
3. **It cannot bring back what the smoothing erased.** Japan is gone from the smoothed heights and no draw restores it. In the Caribbean the land stays at half its true share. Large islands and narrow lands must already exist in what the model is given. So they must come from the plate history: see below.
4. **It is timid.** Relief is half the truth unless strengthened. This is what an under-trained model does: it leans to the average. It is the main thing proper training would change, and the main thing not yet shown.
5. **It invents, it does not recall.** Its detail is unrelated to the true detail of these regions (correlation 0.1 and below), as it should be for places it never saw.

**Then the same model was given the test planet, and there it failed.** It was asked for the whole planet between 68° S and 68° N, once from the planet's smoothed heights as they are and once from the re-levelled ones, with the planet's own plate boundaries strengthened twice. (This used the step-12 build of seed 4, for which the boundaries were at hand.)

| Whole map, 68° S to 68° N, grid of 20 km | Coast, 20 km ruler | Dimension | Land masses over 1,000 km² | Land below 200 m |
| --- | --- | --- | --- | --- |
| The Earth | 456,000 km | 1.24 | 168 | 27.7 % |
| The planet as it is, made by erosion | 374,000 km | 1.09 | 70 | 11.0 % |
| Its smoothed heights, as given to the model | 237,000 km | 1.01 | 20 | 8.4 % |
| The model's result from those | 254,000 km | 1.04 | 33 | 9.1 % |
| Its smoothed heights re-levelled to the Earth's | 226,000 km | 1.01 | 19 | 23.0 % |
| The model's result from those | 251,000 km | 1.06 | 34 | 23.8 % |

![The test planet's heights: as it is today, and two results from the learned model](research/planet-realism/figures/07-learned-shapes-test-planet.jpg)

*Top: the planet as today's erosion makes it. Middle: the learned model's result from its smoothed heights. Bottom: the same from re-levelled heights. Heights only, in plain map colours. The model's planets are smoother than today's.*

6. **On the planet it added about a tenth more coast, where on unseen parts of the Earth it added two to three times as much.** Its planet is less detailed than the one erosion makes today.
7. **The settings are not the cause.** With the same settings, East Asia's coast still tripled (860 to 2,567 cells).
8. **So the cause is the planet's own coarse shapes.** They are unlike anything on the Earth: steep, featureless margins with none of the hints (a submerged rise where an arc stands, a shallow sea behind it) that the Earth's smoothed heights still carry. Shown the unfamiliar, an under-trained model falls back on the average, which is a smooth coast. Exactly which difference matters most was not established.
9. **What follows.** A model that learns from the Earth works only on input that looks like the Earth at the scale it is given. The foundation's coarse shapes must be made Earth-like first (the right levels, arcs and marginal seas), and the model must be trained on the Earth as the foundation would see it. This is the main risk of the learned route, and it sets the order of the roadmap.

### 4.1.2 What the plate history must add

Because a learned model cannot create large land from nothing, the foundation has to mark, as crust that stands above the sea, the things that are smaller than its cells but large on a map.

- **Island arcs and the seas behind them.** Where an old, heavy ocean plate sinks, its trench retreats and a sea opens behind the arc, leaving a chain of islands off the continent. A rule of this kind in the plate history would give Japans and Antilles. The geology is standard; the rule and its numbers are still to be worked out.
- **Slivers and plateaus welded onto margins** (section 2.2), kept as lines and patches with their own crust.
- **Hotspot chains**, which the features already hold as points.

These go to the model as conditions, and to the erosion model as crust.

**Limits.**

- **One Earth.** The model's vocabulary is the Earth's. That suits Earth-like worlds, which come first. Other worlds fall back on rules and erosion. One published system adds Mars to its training for this reason (Borg and others 2026).
- **Copying.** With so little data a model can memorise real places. Section 6.3 lists the guard. Both published planet systems report this scarcity.
- **No history.** Learned heights carry no ages, so the rock map still comes from the plate history.
- **Training needs a graphics card.**

**Alternatives.** More rules, each published: folds laid out from lines drawn on a map ([Michel and others 2015](https://doi.org/10.2312/egsh.20151019)); ranges grown from layers of rock under them ([Cordonnier and others 2018](https://doi.org/10.1109/TVCG.2017.2689022)); uplift maps cut by rivers ([Cordonnier and others 2016](https://doi.org/10.1111/cgf.12820)). A finer plate history was ruled out on 29 November: hours of computing, and a different planet at each resolution.

**Recommendation.** First the stages that need no learning: the grading law and the release of the relief (section 4.2), with Proof 1 of section 9.3 to measure how far erosion alone goes. Then train this model properly and judge both by section 10. Build the arc rule either way, since both ways need it.

**Evidence.** That a learned model can turn coarse planet maps into detailed heights is demonstrated in a peer-reviewed system (Borg and others 2026, 78 km to 2.4 km). That the idea works on this project's own kind of input is shown here in a small, under-trained form, on unseen regions of the Earth. That a properly trained model, followed by erosion, passes section 10 on invented planets is not shown, and the small version here failed on the test planet for the reason given in 4.1.1.

## 4.2 Solution B: terrain between 5 and 220 km

Keep the erosion engine already built, change what drives it and what holds it, and add the three processes it lacks: grading to sea level, shelves, and ice.

**The problem.** Fill the band between the foundation's cells and single valleys with shapes that have the Earth's statistics and this planet's causes.

**The science.** Land rises where plates push it up and is worn down everywhere else. Rivers cut in proportion to their water and slope and drop their load where they slow. Slopes creep and fail above a limiting angle. Ice cuts hardest where it slides fastest. The crust floats, so unloading it lets it rise and loading it makes it sink. The sea's level is the floor for cutting and the ceiling for filling.

**The model.** One equation for the height h of every cell, with five terms:

```math
\frac{\partial h}{\partial t} = U \;-\; K_f\,\tilde{A}^{m} S^{n} \;+\; \frac{G\,Q_s}{\tilde{A}} \;+\; \nabla\!\cdot\!\left(\frac{K_d\,\nabla h}{1-(|\nabla h|/S_c)^2}\right) \;-\; K_g\,u_s^{2}
```

- U is uplift or sinking from the plates and from the crust's floating. Ã is the water gathered upstream (area weighted by run-off), S the slope, Q\_s the load carried in.
- Cutting: the stream power law, with m/n about 0.45 ([Whipple and Tucker 1999](https://doi.org/10.1029/1999JB900120); [Lague 2014](https://doi.org/10.1002/esp.3462)).
- Settling: [Yuan and others 2019](https://doi.org/10.1029/2018JF004867), after [Davy and Lague 2009](https://doi.org/10.1029/2008JF001146). G near 0 gives bare-rock gorges; G above 0.4 gives rivers that fill their valleys ([Guerit and others 2019](https://doi.org/10.1130/G46356.1)).
- Slopes: creep that runs away near a limiting slope S\_c ([Roering and others 1999](https://doi.org/10.1029/1998WR900090)).
- Ice: erosion in proportion to the square of the sliding speed u\_s ([Herman and others 2015](https://doi.org/10.1126/science.aab2386)), solved the same way as rivers by treating ice flux like water ([Hergarten 2021](https://doi.org/10.5194/esurf-9-937-2021)).

The crust's floating, as a plate that bends under load ([Wickert 2016](https://doi.org/10.5194/gmd-9-997-2016)):

```math
D\,\nabla^{4} w + (\rho_m-\rho_{fill})\,g\,w = q(x), \qquad D=\frac{E\,T_e^{3}}{12(1-\nu^{2})}
```

Below the sea, what rivers deliver spreads by diffusion and builds the shelf up to the sea's level, as in the global model goSPL ([Salles and others 2020](https://doi.org/10.21105/joss.02804)).

**The missing piece at continental scale: grading to sea level.** In the foundation, each continental cell keeps a crust thickness H. Its height follows by floating. It is worn in proportion to its relief ([Ahnert 1970](https://doi.org/10.2475/ajs.268.3.243)), and what is worn goes to the nearest margin:

```math
e = \left(1-\frac{\rho_c}{\rho_m}\right)H - e_0, \qquad \frac{\partial H}{\partial t} = T(x,t) - k_r\,R - \varepsilon_0\,[e>s] + D_{sed}
```

- T is thickening by collision, R the local relief, s the sea's level, D\_sed the sediment received.
- Because the crust floats, removing 6.6 m of rock lowers the surface by only 1 m. Mountain relief decays to a tenth in 11 to 18.5 million years (Ahnert 1970). The last few hundred metres above the sea take far longer, of the order of hundreds of millions of years at the slow wear of flat land (my estimate from these rates, not a published figure).
- So old crust ends low and flat, young mountain belts stay high, and margins that have received sediment for long carry wide plains and shelves. This one law gives the Earth's flat step at sea level, which section 1.4 showed to be the main cause of the blobby outline.

**The method.** As built in `lem.ts`: water routed to the sea with hollows filled ([Barnes and others 2014](https://arxiv.org/abs/1511.04463); or the linear-time basin graph of [Cordonnier and others 2019](https://doi.org/10.5194/esurf-7-549-2019)), then the equation solved implicitly from the outlets upstream in one pass ([Braun and Willett 2013](https://doi.org/10.1016/j.geomorph.2012.10.008)). Cost is linear in the number of cells. Measured here: 0.64 microseconds a cell a step on one slow core.

```
foundation (220 km):   plates -> crust thickness -> grading law -> heights, sea level
level 0   (39 km):     whole planet, 150 to 300 million years in about 100 long steps
                       uplift from features, bending crust, shelves, the sea rising and falling
level 3   (5 km):      tiles, the last 8 million years, held to level 0 (as now)
levels 4-8 (2.5 km to 150 m): as built in steps 14 and 15
```

**What changes from today.**

1. The relief is no longer held to each foundation cell's mean height. It is held to the foundation's forces (uplift, sinking, crust type) and to its heights only at scales over about 500 km.
2. The uniform "grain" of random blocks is removed. Roughness comes from uplift on features, from hard and soft rock, and from ice.
3. Level 0 runs a long history, not 15 million years, so plains and shelves have time to form.
4. Ice erosion is added where the climate's cold periods put glaciers.

**Data needed.** No new data in the app. Constants are measured on the Earth: erodibility by rock (GLiM), the limiting slope by cell size (D272), G from the smooth-land shares (D276). For testing: ETOPO 2022 (public domain) and Copernicus GLO-90.

**Output.** Heights, sediment thickness, drainage, lakes, and for each cell whether it was cut or filled. The colour model reads all of them.

**Limits.** The stream power law is a fitted rule, not a law of physics, and fails for small streams and for single floods (Lague 2014). At 39 km a cell is a whole landscape, so valleys there are a parameter, not a shape. Folds and faults must be supplied (section 4.1). The ice term gives troughs and overdeepened basins in outline only ([Liebl and others 2023](https://doi.org/10.5194/gmd-16-1315-2023)).

**Alternatives.** A model that learns the band from the Earth's own terrain (section 4.1 and section 6). Steady-state shortcuts that skip the time steps ([Tzathas and others 2024](https://doi.org/10.1111/cgf.15033)). Erosion on the graphics card ([Schott and others 2023](https://doi.org/10.1145/3592787)). Patches of real terrain: tried twice in this project and failed at this scale.

**Recommendation.** Build the grading law and release the relief from the foundation first. Both are small changes to code that exists, and section 1.4 measured their effect. Then add shelves and ice. Judge the result by section 10's numbers before deciding how much the learned model has to add.

**Evidence.** The solver and its physics are established science, used for a 100-million-year global study at 10 km ([Salles and others 2023](https://doi.org/10.1126/science.add2541)). That the grading law repairs the outline is shown here only by the re-levelling test (coast length 400,000 to 1,050,000 km), which overshoots and is not a build. That the full chain reaches the Earth's numbers is not yet shown.

## 4.3 Solution D: rivers, lakes, coasts and the sea

The river networks are already sound, because they come out of the erosion model. What is missing is everything a river does to the land beside it, and drawing water as area with a colour, not as a line.

**The problem.** Water must run downhill to the sea at every zoom, be as wide as its flow, shape the ground it crosses, and colour what it touches.

**The science, with its numbers.**

| What | Rule | Source |
| --- | --- | --- |
| Flow | Q is the run-off summed over everything upstream | The erosion model's own routing |
| Width, depth, speed | w proportional to Q^0.5, d to Q^0.4, v to Q^0.1 | [Leopold and Maddock 1953](https://doi.org/10.3133/pp252); world database in [Andreadis and others 2013](https://doi.org/10.1002/wrcr.20440) |
| One thread or many | Braided where the slope exceeds 0.0125 Q^-0.44 (Q in m³/s) | [Leopold and Wolman 1957](https://doi.org/10.3133/pp282B), converted; refined by [Eaton and others 2010](https://doi.org/10.1016/j.geomorph.2010.04.010) |
| Bends | Wavelength 10 to 14 widths; bends migrate where curvature is high | [Leopold and Wolman 1960](<https://doi.org/10.1130/0016-7606(1960)71[769:RM]2.0.CO;2>); [Howard and Knutson 1984](https://doi.org/10.1029/WR020i011p01659); [Sylvester and others 2019](https://doi.org/10.1130/G45608.1) |
| Junction angles | Near 72° in wet climates, narrower in dry ones | [Devauchelle and others 2012](https://doi.org/10.1073/pnas.1215218109); [Seybold and others 2017](https://doi.org/10.1002/2016GL072089) |
| Flood plains | Flat valley floors built by the river; mapped worldwide at 250 m from terrain alone | [Nardi and others 2019](https://doi.org/10.1038/sdata.2018.309) |
| Deltas | Where sediment supply beats waves and tides; 40 % of coastal rivers | [Caldwell and others 2019](https://doi.org/10.5194/esurf-7-773-2019); [Nienhuis and others 2015](https://doi.org/10.1130/G36518.1), [2020](https://doi.org/10.1038/s41586-019-1905-9) |
| Lakes | A hollow fills until inflow equals evaporation or it spills | D281 (built); census in [Messager and others 2016](https://doi.org/10.1038/ncomms13603) |
| Capes, spits, barrier coasts | Waves striking at a high angle make a straight sandy shore unstable | [Ashton and others 2001](https://doi.org/10.1038/35104541) |
| Fjords | Ice steered by valleys cuts deep troughs into a margin | [Kessler and others 2008](https://doi.org/10.1038/ngeo201) |
| Reefs and atolls | Built by carbonate growth following the sea's rise and fall | [Toomey and others 2013](https://doi.org/10.1130/G34109.1); [Droxler and Jorry 2021](https://doi.org/10.1146/annurev-marine-122414-034137) |

**The sea's colour.** Light from the bottom fades with depth, red first, so shallow water looks pale and turquoise and deep water dark blue. The standard shallow-water model, for each colour band (from memory of the remote-sensing literature, not opened in this research):

```math
R(\lambda) = R_{deep}(\lambda) + \big(R_{bottom}(\lambda) - R_{deep}(\lambda)\big)\,e^{-2K_d(\lambda)\,z}
```

K\_d is how fast water dims that band, z the depth. Mud from rivers raises R\_deep near their mouths in proportion to the load delivered.

**The method.** Each level keeps a river graph beside its heights.

```
RiverNode { cell, downstream, Q (m3/s), Qs (sediment, m3/yr), slope, width, pattern }
for each level L (coarse to fine):
    route water on heights[L]; Q = sum of run-off upstream
    width = a * Q^0.5 ; pattern = braided if slope > 0.0125 * Q^-0.44 else single thread
    waterFraction[cell] = min(1, width / cellSize)          # a river narrower than a cell
    floodplain[cell]    = deposited[cell] and heightAboveRiver[cell] < d(Q)
    wetness[cell]       = f(heightAboveRiver, Q, climate)   # feeds plants, section 4.4
    at a river's mouth: delta if Qs is large against wave and tide energy
lakes: as D281; closed lakes in dry basins leave salt (section 4.5)
sea: colour from depth by the formula above, plus plumes from Qs at mouths
```

**The drawing rule.** A river is drawn by the share of each pixel it covers, mixed into the ground's colour, with its flood plain's plants. At whole-world zoom the Nile then shows as a green thread 10 to 20 km wide through desert, and the Amazon as a pale ribbon, as on a real satellite map. No lines are drawn at that zoom.

**Output.** River graph per level, water share per cell, flood plain and wetness masks, lake surfaces, delta outlines, sea colour.

**How it fits.** Wetness and flood plains feed the plant cover (section 4.4). Sediment load feeds the sea's colour and the shelves (section 4.2). Closed basins feed salt and sand (section 4.5).

**Limits.** At 5 km, bends, braids and delta lobes are smaller than a cell. They are amounts there and become shapes only in close-ups. Published models exist for those shapes: [meanderpy](https://github.com/zsylvester/meanderpy) for bends, [DeltaRCM](https://doi.org/10.5194/esurf-3-67-2015) for deltas. Wave-built coasts and reefs are smaller than a world-view pixel and can wait.

**Alternative.** Draw rivers first and build the land round them ([Génevaux and others 2013](https://hal.science/hal-01339224)). It gives good networks but the land then has no history, so it was not chosen.

**Recommendation.** Build water share, flood plains, wetness and the sea's colour by depth. They are cheap, they use fields the engine already has, and they are what the eye reads at the whole-world view.

**Evidence.** Every rule in the table is established and measured on the Earth. Their combination into one picture is standard practice in terrain tools but has not been tested here.

## 4.4 Solution E: climate, ice and living cover

Bring the climate down from 480 km to the relief's own scale, and describe the living cover as amounts, not classes.

**The problem.** Colour follows water and warmth. Today both are smooth fields on cells of 220 to 480 km, so a range has no wet and dry side, and land is sorted into a dozen kinds with hard edges.

**The science.**

- **Belts.** A rotating planet's air overturns in cells whose width depends on rotation rate, size and heating ([Held, lecture notes 2000](https://courses.physics.ucsd.edu/2020/Winter/physics218b/HeldReview%5B1%5D.pdf); [Kaspi and Showman 2015](https://arxiv.org/abs/1407.6349); [Showman and others 2013](https://arxiv.org/abs/1306.2418)). The engine has this.
- **Mountains and rain.** Air forced up a slope cools and its vapour condenses. It takes time to form drops and time for them to fall, so rain lands downwind of the steepest rise and the lee is dry. The linear theory gives rain from terrain by one multiplication in wave-number space ([Smith and Barstad 2004](<https://doi.org/10.1175/1520-0469(2004)061%3C1377:ALTOOP%3E2.0.CO;2>)):

```math
\hat{P}(k,l) = \frac{C_w\, i\sigma\, \hat{h}(k,l)}{(1 - i\,m\,H_w)(1 + i\sigma\tau_c)(1 + i\sigma\tau_f)}, \qquad \sigma = Uk + Vl
```

- ĥ is the terrain's transform, (U, V) the wind, τ\_c and τ\_f the delays for forming and falling, H\_w the depth of the moist layer, m the vertical wave number. A second published model follows the vapour along the wind with two length scales instead ([Hergarten and Robl 2022](https://doi.org/10.5194/gmd-15-2063-2022)) and was made for erosion models.
- **Cold with height.** Temperature falls with height at the lapse rate. The engine has this (D278).
- **Snow and glaciers.** A glacier's balance line lies where summer warmth and yearly snowfall meet a measured curve ([Ohmura and others 1992](https://doi.org/10.3189/S0022143000002276)).
- **Trees.** The tree line sits where the growing season's mean ground temperature is 6.7 ± 0.8 °C ([Körner and Paulsen 2004](https://doi.org/10.1111/j.1365-2699.2003.01043.x)). Where it is warm enough, the most tree cover possible rises with rain up to about 650 mm a year ([Sankaran and others 2005](https://doi.org/10.1038/nature04070)), and between 1,000 and 2,500 mm land is either forest or savanna, by fire ([Hirota and others 2011](https://doi.org/10.1126/science.1210657)).

**The method, in three layers.**

1. **Coarse climate (kept, with one change).** The engine's energy-balance climate stays, since a slider must answer in under a second. The change: its monthly winds and moisture become outputs the next layer can use.
2. **Downscaling to 5 km (new).** For each month and each coarse wind direction, rain is redistributed over the relief by the linear model above, with the coarse cell's total kept. Temperature by lapse rate. Cost: one Fourier transform a tile a month, a few milliseconds.
3. **Cover as amounts (new).** Each cell gets shares that sum to one: tree, shrub and grass, bare ground, snow and ice, open water. Each share is a smooth function of growing-season warmth, water balance (rain plus run-on from section 4.3's wetness, less evaporation), and slope. The functions are fitted to the Earth's measured cover shares.

```
for each tile at 5 km:
    T[m]  = coarseT[m] - lapse * (h - coarseH)                      # 12 months
    P[m]  = redistribute(coarseP[m], wind[m], h)                    # keeps the cell's total
    snow, melt, glacier balance from T[m], P[m]
    water = P - evaporation(T, sun) + runOn(wetness)
    shares = softmax(tree(T, water), grass(T, water), bare(T, water, slope), snow, open water)
    tree line: tree share -> 0 where growing-season mean < 6.7 C
```

**Data needed.** For fitting only, not shipped: climate normals (CHELSA, licence to be confirmed; TerraClimate at 4 km), cover shares (MODIS continuous fields, public domain; Copernicus land cover fractions, CC BY 4.0). The fitted functions are a few kilobytes.

**Output.** Monthly temperature and rain at 5 km, snow line, glacier extent, cover shares per cell.

**How it fits.** Shares and their causes are the inputs of the colour model (section 4.5). Glacier extent in cold periods tells the erosion model where ice cut (section 4.2).

**Limits, stated plainly.**

- **A first trial failed here.** In step 13 (D278) rain moved by mountains was tried on the real Earth with the engine's winds, and the colours got worse. The likely cause is that the winds themselves are on 480 km cells. This is not confirmed. The Earth test must pass before this layer ships.
- The coarse climate is an energy-balance model, not a circulation model. It cannot make a monsoon or a storm track from first principles.

**Alternatives.**

- **A real circulation model in the app.** ExoPlaSim simulates a year of climate in under a minute at about 600 km ([Paradise and others 2022](https://arxiv.org/abs/2107.07685)); SpeedyWeather runs about 1,400 model years a day at 400 km ([its repository](https://github.com/SpeedyWeather/SpeedyWeather.jl)). Both are separate programs in Fortran or Julia under GPL-2.0 and EUPL-1.2. They cannot ship inside this app.
- **A learned stand-in for one.** Run such a model a few thousand times on random planets, off-line, and train a small network to give the same monthly maps from the planet's settings and land. A 2026 benchmark does this for exoplanets with about 1,700 runs of five models ([Stevenson and others 2026](https://arxiv.org/abs/2606.18338)); learned models already reproduce the Earth's own climate statistics ([Kochkov and others 2024](https://arxiv.org/abs/2311.07222); [Watt-Meyer and others 2024](https://arxiv.org/abs/2411.11268)). This would give real monsoons and storm tracks in milliseconds. It is a research project of its own, and its accuracy on planets unlike its training set is unknown.

**Recommendation.** Do layers 2 and 3 now with the engine's climate, and hold them to the Earth test. Keep the learned circulation model as a later upgrade, after the look is right.

**Evidence.** The physics of each layer is established. That the engine's coarse winds are good enough to drive layer 2 is in doubt (D278). Cover as fitted shares was tried in step 10 and gave muddy colours where the coarse climate could not tell places apart; section 4.5 explains why and what replaces it.

## 4.5 Solution C: the colour of every place

Colour is built in three layers: a physical mix of what covers the ground, more causes for the pattern, and a learned model for the share of the pattern that has no simulated cause. Each layer is tested alone on the real Earth.

**The problem.** Given everything the planet knows about a place, give the colour a cloud-free satellite composite would record there, with the Earth's variety in every octave.

**Why the two obvious ways fail. Both were tried here.**

- **Classes with one colour each (today, D273).** Flat patches with hard edges: a third of the land has no variation.
- **A smooth function of climate (tried in step 10).** Every prediction is an average of all places with that climate, so the result is correct on average and muddy everywhere. Deserts went grey and forests olive.

**Measured for this document (colour oracle).** A model that looks at one place at a time was fitted to the real Earth at 20 km and tested on land it had not seen.

| What the model was given | Colour explained overall | Fine pattern (under 80 km) explained | Fine variety drawn, against the photograph's |
| --- | --- | --- | --- |
| The engine's climate alone | 62 % | 7 % | 55 % |
| Climate and the real land's shape (height, slopes, relief at three scales, distance to the sea) | 67 % | 14 % | 62 % |

- The broad pattern comes out: at 160 to 640 km the model draws 85 to 88 % of the photograph's variety.
- The fine pattern does not. Its strength (2.3 to 2.7 L\* units an octave) is what today's planet already has (2.3 to 2.9). No better formula of climate and terrain will close the gap to the Earth's 3.9 to 4.1.
- So the missing fine variety is not a tuning problem. It has causes the engine does not yet compute, and causes no engine can compute.

![Left: the Earth as photographed. Right: colours drawn by the test model from climate and the land's shape](research/planet-realism/figures/04-colour-oracle-photograph-and-model.jpg)

*Left: the Earth as photographed. Right: what the place-by-place model draws from climate and the land's shape, for land it was not shown. The broad pattern is right. The fine pattern is missing and the colours are muddier. The faint squares on the right are the test's own blocks of unseen land, not a fault of the method.*

**Layer 1: a physical mix (replaces classes).** A pixel's colour is the area-weighted mix of what covers it, lit by the sun:

```math
\rho(\lambda) = f_{snow}\,\rho_{snow} + f_{water}\,\rho_{water}(z, load) + f_{veg}\,\rho_{veg}(kind, season) + f_{bare}\,\rho_{ground}(rock, age, wetness)
```

- The shares f come from section 4.4 and section 4.3 and sum to one.
- Each colour ρ is measured from real satellite pictures of pure examples, as step 10 did for classes.
- A mix changes smoothly wherever a share changes, so belts, snow lines and river corridors come out as gradients.

**Layer 2: more causes for the pattern.** Each is a field the engine can compute from what it has. The numbers and rules are in `PLANET_DETAIL_RESEARCH.md`, section 10.6.

| Cause | Where | What it adds to the picture |
| --- | --- | --- |
| Rock at the surface, in the pattern the structure gives it | Rock map (D275), folded and cut by the relief | Curving bands, dark massifs, black lava, pale plateaus |
| Age of the surface | Time since last cut or buried, from the erosion model | Red old ground against pale young ground |
| Sand | Downwind of dry river beds, lakes and coasts, where the wind's carrying power falls | Sand seas with sharp edges |
| Salt | Floors of closed basins where evaporation beats inflow | White pans ringed by grey mud |
| Wetness | Height above the nearest river, and its flow | Green corridors, dark wetlands, flood plains |
| Fire and tree cover | Two stable states between 1,000 and 2,500 mm of rain | Sharp forest and savanna mosaics |

**Layer 3: a learned model for the remainder.** After layers 1 and 2, real pictures still hold variety with no cause in the model: patches of different plants, old burns, soil differences, small water. A generative model trained on real pictures draws this remainder, conditioned on the planet's own fields.

```math
I = \underbrace{M(\text{fields})}_{\text{layers 1 and 2}} + \underbrace{G_\theta(\text{fields},\, M,\, \text{noise})}_{\text{learned remainder}}, \qquad \mathcal{D}(G_\theta) = 0
```

- G is a conditional diffusion model. It sees the fields (height, slope, shares, wetness, rock, climate) and the picture M, and samples the fine band. The condition D(G) = 0 is section 4.6's rule: it may add detail but may not change the average colour of any coarser pixel.
- Because it samples instead of averaging, it does not go muddy. Because it is tied to the fields, a ridge it draws sits on a ridge.
- The same thing has been published for real imagery: generation controlled by elevation ([D2-CDIG, 2026](https://arxiv.org/abs/2605.14326)), by climate records and land cover ([EcoMapper, 2025](https://proceedings.mlr.press/v267/goktepe25a.html)), jointly with terrain ([MESA, 2025](https://arxiv.org/abs/2504.07210); [TerraFusion, 2025](https://arxiv.org/abs/2505.04050)), and between any of elevation, land cover and optical images ([TerraMind, 2025](https://arxiv.org/abs/2504.11171); [COP-GEN, 2026](https://arxiv.org/abs/2603.03239)).

**Data needed for training (not shipped).**

| Scale | Pictures | Licence |
| --- | --- | --- |
| 500 m to 20 km a pixel | NASA Blue Marble Next Generation, 12 months | Free to use |
| 10 to 500 m | Sentinel-2 surface reflectance | Free, full and open, commercial use included, with credit |
| 30 m | Landsat | Free to use |
| Fields to condition on | Copernicus DEM (credit), ESA WorldCover and Dynamic World (CC BY 4.0), GLiM rock map (credit), climate normals | As stated |

Ready-made pairings exist (TerraMesh, 9 million samples; Major TOM, 2.2 million Sentinel-2 patches) but are share-alike (CC BY-SA 4.0), which is a risk for a product. Building pairs from the sources above avoids it.

**Output.** Colour tiles at every level, plus the shares and causes behind each pixel, so "why is it this colour here" can be answered.

**Cost.** Layers 1 and 2 are arithmetic per cell: milliseconds a tile. Layer 3 is a small network. One-step distilled image models of 0.9 billion parameters make a 512 by 512 picture in 0.8 to 1.7 s on a desktop processor without a graphics card ([FastSD CPU's measurements](https://github.com/rupeshs/fastsdcpu)); a model sized for this job would be 10 to 50 times smaller.

**Limits.**

- Layer 3 learns the Earth. On a planet with red plants or no plants it has nothing to go on; layers 1 and 2 must carry those worlds.
- Real pictures contain fields, roads and towns. Training must mask them out with a land-cover map, or the model will draw farmland on a wild planet.
- A generative model can draw things that are not there. The projection rule and the conditioning limit it to texture; section 6 lists the checks.

**Alternatives.** Texture laid by example, with no learning ([Heitz and Neyret 2018](https://eheitzresearch.wordpress.com/722-2/)): cheap and seamless, right for close-up ground texture, but it has no knowledge of terrain. Tiny self-organising texture models that run in a shader ([Niklasson and others 2021](https://distill.pub/selforg/2021/textures/)): promising for the finest zooms, experimental.

**Recommendation.** Build layers 1 and 2 first and measure them on the Earth with the oracle above. They are needed whatever else is done, and they work for every kind of world. Then train layer 3 for the whole-world scale only (500 m to 20 km), where the data is small and free and the model is tiny. Extend it to closer zooms only if the whole-world result passes section 10's tests.

**Evidence.** Layer 1's physics is established. Layer 2's rules are established one by one; no published system combines them for whole planets. Layer 3 is demonstrated on real imagery by several groups, at 10 m to 100 m scales, with large models. A small one for whole-planet scales, tied to a simulated planet's fields, has not been published as far as this research found. It is the main new piece, and the first proof of concept in section 9 tests it.

## 4.6 Solution F: one planet at every zoom

Keep the level-by-level engine that exists, and apply its one rule to everything, colour included: a finer level is the coarser level plus only what the coarser one cannot hold.

**The problem.** Ten metres a pixel over a whole planet is about 8 trillion pixels. Nothing can make that in advance. Detail must be made where it is looked at, yet agree with what was shown before zooming in, and meet its neighbours without seams.

**The rule.** Write a field X at level L+1 as the level above, enlarged, plus a remainder:

```math
X_{L+1} = \mathcal{U}(X_L) + R_{L+1}, \qquad \mathcal{D}(R_{L+1}) = 0
```

U enlarges by two, D averages back by two. The second condition says the remainder holds only detail finer than the level above. Any generator, simulated or learned, is forced to obey it by one projection after it runs:

```math
R \leftarrow R - \mathcal{U}(\mathcal{D}(R))
```

**What each scale must show.** Real satellite maps carry different things at different scales. Each level is responsible for one band and must not fake another's.

| Kilometres a pixel | What a real satellite map shows there | Level that carries it |
| --- | --- | --- |
| 10 to 40 (whole world) | Continents, climate belts, great ranges as bands of colour, the corridors of great rivers, pale shelves, ice | Foundation and levels 0 to 2 |
| 1 to 10 | Ranges with snow, forest and rock in belts by height; valleys; lakes; deltas; sand seas; salt pans | Levels 3 and 4 (5 and 2.5 km, built) |
| 0.15 to 1 | Single valleys, channels and flood plains, glaciers, dune ridges, the mosaic of forest and open ground | Levels 5 to 8 (built for heights) |
| under 0.15 | Trees, banks, boulders | Not attempted. Past the finest level the picture gets smoother, never invented (D194). |

**The method, as built for heights (D276, D283, D286).** A cube of six faces, each cut into tiles of 256 by 256 cells, level after level. A tile is a pure function of its inputs, so it is the same whoever makes it. Each is worked out with a margin and blended with its neighbours over a band of cells. Tiles are made when the map rests on a view, kept on disk up to 2 GB, and read back instead of made again.

**The same for colour (new).** Colour gets its own tiles at the same levels, made from that level's heights, cover and water. A level's colour is held to the level above by the projection, so zooming in sharpens the picture and never changes it.

**If a learned generator makes the remainder** (sections 4.1, 4.5), three published techniques make it fit this scheme.

- **Cascade.** Each level's model takes the level above as input and adds one band ([Ho and others 2021](https://arxiv.org/abs/2106.15282)). A cascade of such models reaches a 1,024-fold zoom on satellite imagery with consistent content ([Sharma and others 2024](https://arxiv.org/abs/2409.01491)); another generates the whole globe at chosen resolutions ([Yu and others 2024, MetaEarth](https://arxiv.org/abs/2405.13570)).
- **Seamless tiles.** Overlapping windows are denoised together and averaged at every step ([Bar-Tal and others 2023](https://arxiv.org/abs/2302.08113)). Terrain Diffusion extends this to an endless plane where any tile can be made alone, in any order, and comes out the same ([Goslin 2026](https://arxiv.org/abs/2512.08309)).
- **Fixed seeds.** The random numbers of a tile come from the planet's seed and the tile's address, so a tile made today equals the same tile made next year.

```
makeTile(level L, face, x, y):
    parent  = tile(L-1, ...)                      # made first, or read from disk
    inputs  = heights, cover, water of this tile and a margin
    R       = generator_L(enlarge(parent), inputs, noise(seed, L, face, x, y))
    R       = R - enlarge(average(R))             # only this level's band
    tile    = enlarge(parent) + R
    blend the margin with neighbours already made; write to disk
```

**Cost, measured.** A height tile takes about 1 s on one core of your computer at every level (step 9's test). The whole planet at 5 km is 384 tiles, about 1.5 minutes on 8 workers. A screen of close-up at 150 m is about 12 s.

**Limits.** Rivers must keep their course between levels; today they are handed down as fixed lines, which makes great rivers too straight over 100 km. Tiles made apart can disagree slightly at joins; blending hides it for heights and has to be tested for colour.

**Alternatives.** Endless detail from layered noise: fast, seamless, and it reads as noise (D194). Everything at the finest level in advance: impossible at this size.

**Evidence.** Built and tested here for heights. For colour by simulation it is the same code path. For learned generators it is published and demonstrated on real imagery, but not built here.

## 5. The architecture: a world model, and pictures made from it

A different architecture is needed in one respect: the planet's scientific state and its picture must become separate things. Today the picture is the model: colours are worked out inside the terrain steps and nothing else is kept. In the new design the planet is a stack of measured quantities, and the picture is made from it by a separate stage that can be improved, tested and swapped without touching the science.

### 5.1 The layers

| Layer | What it holds | Scale | Made by | Time on your computer |
| --- | --- | --- | --- | --- |
| 0 Definition | Sliders and seed |  | You |  |
| 1 Coarse causes | Plates, crust (kind, thickness, age), features as lines and points, monthly climate and winds, sea level, ice | 220 km | Simulation (exists; grading law added) | 6 s new land, under 1 s other sliders (measured) |
| 2 Structure | Heights with the right levels, coasts, ranges, basins, shelves | 39 to 10 km | Learned model conditioned on layer 1, then erosion | Tens of seconds (estimate) |
| 3 Surface state | Heights, drainage, lakes, sediment, rock, surface age, climate at this scale, cover shares, wetness, sand, salt | 5 km (2.5 km for High) | Erosion, downscaling and rules (mostly exists) | 1.5 minutes (measured estimate, step 9) |
| 4 Close-up state | The same fields, finer | 1.2 km to 150 m | As built in step 15 | About 12 s a screen |
| 5 Appearance | Colour tiles at every level | all | Physical mix, cause layers, learned remainder | Milliseconds a tile, plus the model |
| 6 Drawing | Light, water, tone | screen | Renderer | Every frame |

### 5.2 The rules between layers

1. **Each layer is a pure function** of the layers above it and the seed. The same settings give the same planet, tile for tile. The pipeline already works this way (stage keys, the product cache).
2. **Coarser is truth for finer.** A finer level may add only its own band (section 4.6).
3. **Causes flow down, never up.** No picture or learned model may change a height, a river or a coast. Learned parts sit only in two places: making structure in layer 2, where erosion then enforces physics, and the colour remainder in layer 5, which cannot alter anything else.
4. **What is made is kept.** Whatever a learned model produced for a planet is saved with the project. Graphics cards and processors do not compute to the last bit alike, so re-making on another machine could differ. Saved, the planet never changes.

### 5.3 The world model's fields at 5 km

| Field | Unit | Bytes a cell | Kept or re-derived |
| --- | --- | --- | --- |
| Height | m | 2 | Kept |
| Water surface (lakes, rivers' share) | m, share | 2 | Kept |
| Sediment thickness, cut or filled | m (logarithmic) | 1 | Kept |
| Rock kind, surface age | class, years (logarithmic) | 2 | Kept |
| Water gathered upstream | km² (logarithmic) | 2 | Kept at level 3, re-derived in close-ups |
| Warmest and coldest month, yearly rain, snow months | °C, mm | 4 | Re-derived from layer 1 and height |
| Cover shares: tree, grass and shrub, bare, snow | share | 4 | Re-derived |
| Wetness, sand, salt | index | 3 | Re-derived |

Kept fields come to 9 bytes a cell: about 230 MB raw for the 25 million cells of a planet at 5 km, and roughly 50 to 80 MB packed (estimate from the present relief's packing).

### 5.4 What stays, what changes, what goes

|  |  |
| --- | --- |
| **Stays** | The plate history and its timeline. The fast climate and every slider's behaviour. The erosion solver. Levels, tiles, joins, the disk store. Lakes. The rock map. The colours measured from the Earth, as the pure colours of layer 5's mix |
| **Changes** | Heights from crust (grading law). The relief held to forces, not to cell means. Ground as shares, not kinds. How relief is lit. How rivers are drawn |
| **Goes** | The uniform grain. A class's single colour as the final colour. Slopes multiplied for drawing. The foundation's own picture showing through in six-sided cells |
| **New** | A learned structure model, if section 4.1's tests hold on the full build. Climate at the relief's scale. Cause layers for colour. The learned colour remainder. A runtime for small neural networks (ONNX Runtime) |

### 5.5 One consequence you will notice

The planet's identity moves from the 220 km foundation to the 39 km structure. After a "new land" slider the Studio would show the plates' result at once (6 s, as now), then sharpen to the real outline some tens of seconds later. Other sliders stay under a second and keep the land. The promise that the preview and the full map are the same planet is kept at 39 km instead of 220 km, which is what makes a real outline possible.

### 5.6 Why separate the model from the picture

- **Each part can be tested alone against the Earth** (section 10.4). Today a wrong colour could be the fault of any step.
- **Other tools read the model, not the picture:** territories at coasts, floods, "why is this here", exports of data.
- **The look can change without re-making the land:** seasons, a different star's light, plants of another colour, a painted map style.
- **Learned parts are fenced in.** They can make the picture richer but cannot make water run uphill.

## 6. Procedural generation, learning from the Earth, and real data

None of the three is enough alone. Simulation gives causes but not the Earth's richness. Learning gives richness but no causes. Real data is the truth, of one planet only. The system that works uses each where it is strong: simulation decides what is where, learning supplies how it looks, and real data teaches and tests both.

### 6.1 What each family can and cannot do

| Family | Strength | Limit, with the evidence | Role in the plan |
| --- | --- | --- | --- |
| Layered noise | Endless, instant, seamless | No causes. Reads as noise. Tried and withdrawn here (D194) | None |
| Simulation of processes | Causes; works for any world; one planet at every zoom | Needs inputs that already hold structure. Measured here: right slopes, wrong outline (section 1) | Decides what is where |
| Patches of real terrain | Real texture | Cannot make the shapes of regions. Tried twice here from 38 km (PLANET\_DETAIL\_RESEARCH, sections 3 and 10.4). Published: [Zhou and others 2007](https://doi.org/10.1109/TVCG.2007.1027), [Gain and others 2015](https://doi.org/10.1111/cgf.12545) | The last kilometre only |
| Learned generation of terrain | The Earth's statistics at every scale it was shown | Needs a graphics card to train; the Earth is one sample at large scales; no physics unless added | Supplies structure and look between what simulation can decide |
| Learned generation of imagery | Photographic look | Same, plus it draws what people built unless taught not to | The remainder of the colour (section 4.5) |
| Real data used directly | Exact | Only the Earth | Training and testing |

### 6.2 What has been shown with learned models

| Work | What it shows | Status for us |
| --- | --- | --- |
| [Guérin and others 2017](https://hal.science/hal-01583706) | Terrain from sketched ridges and rivers by a conditional adversarial network | Established; first of its kind |
| [Löchner and others 2023](https://doi.org/10.1111/cgf.14941) | The same with diffusion models, more stable and varied | Established |
| [Goslin 2026, Terrain Diffusion](https://arxiv.org/abs/2512.08309) | Endless terrain at 30 or 90 m, tiles made in any order and always the same, real-time on a graphics card (0.4 megapixels a second on an RTX 3090 Ti). Code and weights under MIT | Demonstrated. Its world layout is noise; it trains on data not free for a product; trainable in about a week on one top consumer card |
| [Borg and others 2026](https://doi.org/10.1111/cgf.70390) | A whole globe: sketches of height, cover, temperature and rain at 78 km in, heights and satellite colour at 2.4 km out, on a cube of tiles, with a river network worked out first and fed to the model. 1.5 to 5 hours a planet on a data-centre card | Demonstrated, peer-reviewed. The closest published system to what is needed |
| [Sharma and others 2024](https://arxiv.org/abs/2409.01491) | Satellite imagery through a 1,024-fold zoom, consistent between levels, by a cascade of models | Demonstrated; trained on Bing Maps tiles, which a product cannot use |
| [Yu and others 2024, MetaEarth](https://arxiv.org/abs/2405.13570) | Imagery of any region at chosen resolutions, unbounded size; over 600 million parameters | Demonstrated; no released weights found |
| [TerraMind 2025](https://arxiv.org/abs/2504.11171), [COP-GEN 2026](https://arxiv.org/abs/2603.03239) | Any of elevation, land cover, radar and optical imagery generated from any other. Open weights (Apache-2.0 for TerraMind) | Demonstrated at 10 m scale; large models |
| [EcoMapper 2025](https://proceedings.mlr.press/v267/goktepe25a.html) | Sentinel-2 imagery conditioned on climate records and land cover, 2.9 million training images | Demonstrated |

The two works that generate planets both name the same two limits, in their own words. Borg and others: the model "lacks global information on tectonics or erosion", which "may result in inconsistent large-scale structures"; and training a coarse-scale model "significantly decreases the training corpus", with over-fitting. Goslin: "the main limitation of our method arises from data scarcity at the coarsest levels". Borg and others add that their system could take its sketches from a plate simulation instead of a user. That is exactly the join this project can make, because it has the simulation.

### 6.3 Your questions, answered directly

**Can a model conditioned on elevation, slope, geology, climate, water and cover generate realistic imagery?** Yes at 10 m to 2.4 km a pixel: demonstrated by the works above. At whole-planet scale tied to a simulated planet: not published. Our own measurement says the deterministic part recovers 67 % of colour and 14 % of the fine pattern, so the generative part is needed for the look and is small.

**Can it hold together through zoom levels?** Yes, by a cascade in which each level is conditioned on the one above (Sharma and others; MetaEarth), plus section 4.6's projection, which makes agreement exact instead of approximate.

**Can separate tiles agree?** Yes: overlapping windows averaged at every denoising step ([Bar-Tal and others 2023](https://arxiv.org/abs/2302.08113)), made order-independent and repeatable by Goslin's method.

**Which data may be used?** Section 4.5's table. The short form: Sentinel-2, Landsat, Blue Marble, SRTM, ETOPO and Copernicus DEM are usable in a product, some with credit. MERIT DEM, WorldClim, imagery from commercial map services such as Bing and Google are not. Ready-made training sets under share-alike licences are a risk.

**How is invention kept out?** Six guards, each a test in section 10.

1. The model may only fill its own band. Averages of coarser pixels are fixed by projection.
2. It is conditioned on every field the planet has, so it has little freedom about what is where.
3. Water is checked against the planet's water map: water-coloured pixels outside it are redrawn.
4. Learned heights are passed through the erosion model for a few steps, which fills false pits and makes every river run downhill ([Scott and Dodgson 2021](https://doi.org/10.1016/j.cag.2021.06.012) do the same for patch methods).
5. Training pictures are masked with a land-cover map so fields, roads and towns are never learned.
6. Generated tiles are compared with the training set to catch copies of real places. With one Earth, a model can memorise Italy.

**What is the best hybrid?** Section 5. In one line: plates and climate by simulation at coarse scale; a learned model, conditioned on them and trained on the Earth, for shapes from 220 km down to 10 km; erosion to make water and the sea obey physics; physical colour, then a learned remainder.

### 6.4 What it costs

- **Training** is done once, off this computer. Terrain Diffusion's whole stack trains in about a week on one top consumer graphics card (its author's figure). The models proposed here are smaller and coarser. Renting such a card for a few days is a modest sum; no price was checked for this document.
- **Running** in the app. One-step image models of 0.9 billion parameters draw 512 by 512 pixels in 0.8 to 1.7 s on a desktop processor ([FastSD CPU](https://github.com/rupeshs/fastsdcpu)). The whole-world picture is 8 megapixels: about 32 such tiles. A model a tenth the size would take under a minute for the planet on a processor alone, and seconds on a graphics card through ONNX Runtime with WebGPU or DirectML. These are estimates from published figures, to be measured.
- **Size** to download: tens of megabytes for the models, within the 50 to 150 MB you accepted on 29 November.

### 6.5 What changed since the last research (29 November)

That note judged a learned model "not the main way", for three reasons. Each is reconsidered here.

| Reason then | Now |
| --- | --- |
| It cannot follow the planet below about 8 km | True of that one model. A model trained for this job is conditioned on the planet's own fields at every level |
| It needs a strong graphics card | For 30 m detail in real time. For a whole-world picture made once, a processor is enough (section 6.4) |
| Its data's licences are in doubt | For those weights. Training our own on free data removes the doubt |

The verdict on patches of real terrain and on a finer plate history stands.

## 7. The visual target: what a real satellite map is, and what counts as real detail

The target is not a photograph. It is a cloud-free composite: the ground's own colour, evenly lit, with real variety at every scale. Detail counts as real only if it has a cause and agrees with every other layer.

### 7.1 What the reference pictures are

| Property | Real composite maps | Source |
| --- | --- | --- |
| How they are made | For each place, the clearest of many views over months | [Google 2013](https://blog.google/products/earth/only-clear-skies-on-google-maps-and/), [2016](https://blog.google/products/earth/keeping-earth-up-to-date-and-looking/) |
| Clouds, haze | Removed. Sentinel-2 cloudless sorts each pixel's views by brightness and keeps the middle | [EOX 2017](https://eox.at/2017/03/sentinel-2-cloudless/) |
| Light | Corrected to one geometry: looking straight down, sun 45° from overhead | [EOX processing notes](https://cloudless.eox.at/documentation/processing) |
| Tone | One fixed stretch for each colour band over the whole planet | EOX 2017 |
| Relief shading at 10 km a pixel | 0.3 % of the fine contrast | Measured here |
| Variety of lightness | 3.9 to 4.7 L\* units in each octave from 20 to 160 km | Measured here |
| Pixels equal to their neighbours | 3 % | Measured here |
| The sea at whole-world zoom | A shaded picture of sea-floor depth, tinted blue, not a photograph of water | Observed on Google Maps; its makers' description was not found |

### 7.2 The finish: how to draw it

1. **Colour first.** The picture is the ground's reflectance from section 4.5. Nothing else may add contrast at whole-world zoom.
2. **True light.** Slopes are used as they are, never multiplied. Light comes from the sun and from the sky, by the formula below.
3. **Shadow colour.** The sky's share is blue, so shaded slopes go slightly blue, not grey.
4. **Water** by depth and load (section 4.3). Sea-floor relief may be shaded for the ocean, as the reference maps do.
5. **One tone curve** for the whole planet, fitted once to the reference pictures.

```math
I = \rho\,\Big[(1-a)\,\frac{\max(0,\ \mathbf{n}\cdot\mathbf{s})}{\cos z} + a\Big], \qquad a \approx 0.25,\ z = 45^\circ
```

Here n is the true surface normal at the pixel's own scale, s the sun's direction (from the south-east in the north, as at a satellite's mid-morning pass), z the sun's angle from overhead and a the share of light from the sky. On flat ground the bracket is 1. At 10 km a pixel it stays within a few percent of 1 except in the highest ranges, which is what the Earth shows.

This replaces the present drawing, in which slopes are multiplied by 6 and by more the further out the view (`look.ts`), a setting made for a different purpose: showing the real Earth's relief on flat political maps.

### 7.3 Real detail and artificial complexity

Detail is real when all three hold.

- **It has a cause in the planet.** A ridge is there because rock was lifted and rivers cut beside it. A green strip is there because a river is.
- **It agrees with the other layers.** Snow sits on the heights, forest on the wet side, the river in the valley floor, the pale shelf round the land. On the Earth these agreements are strong and can be measured (section 10).
- **It changes from place to place as its causes change.** A plain is smooth, a range rough, a desert banded by its rock.

Artificial complexity has none of the three. These are its marks, and each is a test in section 10.

| Mark | Seen today? |
| --- | --- |
| The same roughness everywhere | Yes: about 300 to 360 m of bumps at every height below 1,500 m |
| Texture that shows relief nowhere agreed by colour | Yes: shading carries 36 to 63 % of the fine contrast |
| Hard edges between flat patches | Yes: 19.5 % of all change sits in 1 % of pixels |
| The grid's own shape showing | Yes: six-sided cells |
| Bands of constant width (halos round coasts, straight edges along a latitude) | Yes: shelf halo, desert edge, ice edge |
| Lines drawn on top (rivers of one width and colour) | Yes |
| Repeating texture | No |
| Tell-tale grain of a neural network (regular high-frequency patterns) | Not yet; a risk once a learned model is used ([Durall and others 2020](https://arxiv.org/abs/2003.01826); [Dzanic and others 2020](https://arxiv.org/abs/1911.06465)) |

### 7.4 What "as good as Google Maps" can and cannot mean

- **Can mean:** at whole-world, continental and regional zooms, a viewer shown our planet beside real places cannot reliably say which is invented. Section 10 makes this a blind test.
- **Cannot mean:** street-level detail, or the works of people. A wild planet has no fields, roads or towns, and those are much of what fills real imagery below 100 m a pixel.
- **Honest floor.** The finest level made is about 150 m. Below that the picture stays smooth unless a texture model for the last step is added later.

## 8. Performance and scale

The home computer does not limit the quality of the whole-world view. What limits it is training, done once and elsewhere, and how much is made before it is looked at. So nothing in this plan gives up quality for speed. It gives up waiting, by showing the coarse answer at once and sharpening it.

### 8.1 Three clocks

| Clock | What runs on it | Budget | Basis |
| --- | --- | --- | --- |
| Instant | Climate, water, ice, life sliders. The land does not move | Under 1 s | 0.7 s measured on your computer (step 9) |
| Short | New land: plates, then structure at 39 km | 6 s for the plates, then under 1 minute to the real outline | Plates 5.7 s and level 0 erosion 7 s measured. The long-history run is about 100 steps over 393,000 cells at 0.64 microseconds each on one slow core: about 25 s. The learned structure pass is not yet measured |
| Long, once a planet | The full map at 5 km: heights, state, colour | 2 to 5 minutes | 71 s estimated for the heights from step 9's timings, 384 tiles on 8 workers. Colour layers add little |
| On demand | Close-ups, 2.5 km to 150 m, for the view in hand | About 12 s a screen, then instant from disk | Step 9's estimate; built in step 15 |

### 8.2 Rules

1. **Coarse first, then sharpen.** Every view is drawn at once from the coarsest level that exists and replaced as finer tiles arrive. This is how the map already behaves.
2. **Make once, keep.** Every tile is a pure function of its key. It is kept on disk and read back. The store is capped (2 GB for close-ups) and safe to delete.
3. **Only what is looked at.** The planet at 150 m would be a hundred billion cells. Nothing below 5 km is made in advance.
4. **Learned models are trained elsewhere and shipped as files.** In the app they only run.

### 8.3 Running learned models on a home computer

- **Runtime.** ONNX Runtime runs a network on the processor everywhere and on a graphics card where one exists (WebGPU in the app's browser engine, DirectML on Windows). The same file serves both.
- **Few steps.** A diffusion model normally needs 20 to 50 passes. Distilled versions need 1 to 4 for nearly the same result ([Luo and others 2023](https://arxiv.org/abs/2310.04378); [Sauer and others 2023](https://arxiv.org/abs/2311.17042); [Yin and others 2024](https://arxiv.org/abs/2405.14867)). Terrain Diffusion ships this way: its decoder runs in one or two steps.
- **Measured here.** The experiment's small model (2.9 million parameters) made 0.35 megapixels in 30 s with 30 passes on four slow cores. One pass over the whole map of 9.3 megapixels therefore takes about 27 s there, and a 20-step run about a quarter of an hour. That is a floor, not a forecast: the code is plain PyTorch, your processor has twice the cores and faster ones, and a model distilled to 4 passes needs a seventh of the work. Together those bring a whole planet to about a minute (an estimate, to be measured).
- **Published.** A 0.9-billion-parameter image model draws 0.26 megapixels in 0.8 to 1.7 s in one pass on a desktop processor ([FastSD CPU](https://github.com/rupeshs/fastsdcpu)). On a mid-range graphics card (RTX 3070) the planet model of Borg and others runs 6 to 12 passes a second over a tile of 256 by 256, and uses 100 passes a tile, so a planet takes hours. Distilling to a few passes is what makes such a model practical.

### 8.4 Where the cost really is

| Item | Cost | Paid |
| --- | --- | --- |
| Training the structure model (10 to 40 km scales, the Earth's heights) | Small data: the whole Earth at 5 km is 25 million cells. Hours to a few days on one rented graphics card | Once |
| Training the colour remainder for the whole-world scale | Blue Marble at 500 m is 3.7 billion pixels, about a billion of them land. Days on one card | Once |
| Building training pairs for closer zooms (Sentinel-2 with terrain and cover) | Terabytes to fetch and mask. The largest single job in the plan | Once, later, and only if the whole-world result earns it |
| Download size | Tens of megabytes of weights | Each install |
| Disk for one finished planet at 5 km | About 50 to 80 MB of state, plus colour | Each planet |

The figures in this table are estimates. None has been run.

## 9. The blueprint: what to build, and in what order

Build in five stages. Each is something you can see, and each has a pass mark from section 10. The first three need no new technology and remove the faults you named. The fourth adds the learned parts, each behind a proof of concept that can fail without harming the rest. No new kind of world is started until the whole-world view passes.

### 9.1 The system on one page

```
settings, seed
  -> plates (220 km): crust kind, thickness, age; boundary lines; volcano points      exists
  -> grading: crust worn towards sea level, sediment to the margins; sea level        new, small
  -> coarse climate: monthly temperature, rain, winds; ice                            exists
  -> structure (39 km, then 10 km): learned shapes from the above, then erosion       new
  -> full map (5 km tiles): erosion with settling, shelves, ice; lakes; river graph   exists, driven differently
  -> state (5 km): climate at this scale, cover shares, wetness, rock, age, sand, salt  partly exists
  -> colour: physical mix -> cause layers -> learned remainder, projected             new
  -> drawing: true light, sea by depth, rivers by area, one tone curve                changed
  -> close-ups (2.5 km to 150 m), the same chain for each tile, on demand             exists for heights
```

### 9.2 The stages

| Stage | What you will see | The work | Pass mark | Risk |
| --- | --- | --- | --- | --- |
| 1. Draw it true | No wrinkles. No six-sided patches. Pale shelves and dark deeps by real depth. Rivers as coloured corridors, not lines | Light with true slopes (section 7.2). Colour and sea read from the relief, never from foundation cells. Water by depth. Rivers by the share of a pixel they cover | Shading under 3 % of fine contrast. No cell edges findable in the picture | Low. Days of work |
| 2. Right levels | Wide lowlands. Coasts that wander. Inland seas and more islands. High ground only along the belts | The grading law in the foundation. The relief released from cell means. The grain removed. A long history at 39 km. Shelves | Section 10.1: lowland 22 to 33 %, coast rise 0.4 to 1.0 m/km, dimension 1.22 to 1.32, uplands at least twice as rough as lowlands | Medium. Needs tuning against the Earth. Changes what "the same planet" means (section 5.5) |
| 3. Colour from causes | Gradients in place of patches. Green river corridors in deserts. Deserts banded by rock, with sand seas and salt. Forest on the wet side of ranges | Cover as shares. Wetness. Rock and surface age. Sand and salt. Rain moved by mountains, if it passes the Earth test this time | Section 10.2: equal pixels under 6 %, edges under 9 %. Colour oracle at least 75 % overall | Medium |
| 4. Learned parts | The Earth's intricacy in outline and in colour | Two proofs of concept (below), then the runtime, the models, saving their output with the project | All of sections 10.1 to 10.3. Blind pairs at whole-world zoom picked right no more than 60 % of the time | High. Needs training on a graphics card. If a proof fails, stages 1 to 3 stand on their own |
| 5. Closer in | Ice-cut coasts, deltas, island arcs. The learned colour at closer zooms | Section 4.2's ice, section 4.3's deltas, more training data | The benchmark places of section 10.6 at 300 km and 40 km | Medium |

After stage 4 passes, the kinds of world (step 16 of the earlier plan) resume. Hot, cold and airless worlds keep layers 1 and 2 of the colour and skip the learned remainder, which knows only the Earth.

### 9.3 The first proofs of concept

These test the three things this document is least sure of. They are ordered by cost.

**Proof 1: how far can erosion alone go? (no graphics card, the first job).** Smooth the real Earth to 220 km. Give the erosion model that, the Earth's real plate boundaries (public data, used in section 4.1) and real rock classes. Run stage 2's chain. Measure section 10.1 against the true Earth. This says, with a number, how much of the outline simulation can make, and so how much the learned model must add. It also tunes the grading law.

**Proof 2: learned structure.** A first, small version was run for this document on a processor (section 4.1.1). It worked on unseen parts of the Earth and failed on the test planet, whose coarse shapes are unlike the Earth's. So this proof comes after stage 2 has made them Earth-like, and the model is trained on the Earth as the foundation would see it. The real proof needs: training on a graphics card to convergence; output on the cube's own tiles at 10 km and then 5 km; more of what the plates know as input (crust kind and age, arc and hotspot points, which side of a trench); a few-pass distilled sampler; the erosion pass after it. Go if, on regions of the Earth kept out of training, coast dimension is within 0.05 and island counts within 30 % of the truth, and if ten different planets pass section 10.1 with no copied real places. Stop if not.

**Proof 3: the colour remainder at whole-world scale.** Train a small model on Blue Marble (500 m, reduced to 2 to 20 km) with real heights, climate normals and cover shares as its conditions, wild land only. Apply it to the test planet after stage 3. Go if section 10.2's variety is within 15 % of the Earth's, no grain shows in the spectrum, and blind pairs pass. Stop if not.

### 9.4 What will still be limited when all this is done

- **The learned parts know one planet.** Variety in the large shapes comes from the plate history, not from the model. Worlds unlike the Earth rely on simulation alone.
- **No works of people,** and nothing finer than about 150 m.
- **The climate stays simple** unless the learned circulation model of section 4.4 is built.
- **Rock patterns are only as good as the structure under them.** Folded bands in deserts need folds, which the engine does not yet have ([Cordonnier and others 2018](https://doi.org/10.1109/TVCG.2017.2689022) show one way).
- **A planet made with learned parts is saved, not re-made,** so a planet opened on another computer is identical only because its tiles travel with the project.

### 9.5 What is yours to decide

1. **Training on a rented graphics card** for stage 4. Nothing in stages 1 to 3 needs it. I cannot train to full quality in this session: it has a processor only.
2. **"New land" sharpening over some tens of seconds** in place of 6 s, from stage 2 on (section 5.5).
3. **The order.** My recommendation: stage 1 now, proof 1 beside it, then stages 2 and 3, then the proofs for stage 4.

## 10. Objective tests of quality

A build passes when its numbers match the Earth's on the same measurements, when every stage gives back the Earth if fed the Earth, and when people cannot tell its pictures from real ones. Every measurement below already exists as a script from this research unless marked new.

### 10.1 Shape

| Measure (grid of 20 km unless said) | Earth | Today | Pass |
| --- | --- | --- | --- |
| Coast's fractal dimension, rulers of 20 to 160 km | 1.27 | 1.12 | 1.22 to 1.32 |
| Coast length at a 20 km ruler, thousand km for each million km² of land | 3.85 | 2.49 | 3.4 to 4.3 |
| Land masses over 1,000 km², for the Earth's land area | 223 | 56 | 150 to 300 |
| Number-area exponent for islands, 1,000 to 100,000 km² | 0.50 | 0.35 | 0.40 to 0.70 |
| Land below 200 m, latitudes under 60° | 27.7 % | 7.9 % | 22 to 33 % |
| Median land height | 400 m | 952 m | 330 to 500 m |
| Rise of the land at the coast, foundation scale | 0.59 m/km | 3.86 | 0.4 to 1.0 |
| Fine bumps, uplands against lowlands | 2.7 times | 0.8 times | 2.0 to 3.5 |
| Relief in each octave from 20 to 160 km | section 1 | within 2 % | within 15 % |
| Relief in each octave from 320 to 1,280 km | section 1 | 16 to 19 % too high | within 15 % |
| Relief near sea level (within 300 m of it), octaves from 160 to 640 km | 435 and 629 m | 634 and 966 m | within 20 % |
| River length against basin area (Hack's exponent) | 0.6 | new | 0.5 to 0.65 |
| Lakes over 100 km²: count and share of land | to be measured from HydroLAKES | new | within 30 % |
| Mix of landform shapes (valleys, ridges, slopes, flats) by region | [geomorphons](https://doi.org/10.1016/j.geomorph.2012.11.005), as scored in [Rajasekaran and others 2022](https://doi.org/10.1145/3514244) | new | within the spread of real regions of that kind |

### 10.2 Appearance

| Measure (pictures of 10 km a pixel) | Earth | Today | Pass |
| --- | --- | --- | --- |
| Variety of lightness in each octave, 20 to 160 km (L\* units) | 3.9 to 4.7 | 2.3 to 3.3 | within 15 % |
| Land pixels equal to their neighbours | 3.1 % | 31.9 % | under 6 % |
| Share of change in the sharpest 1 % of pixels | 6.5 % | 19.5 % | under 9 % |
| Distinct colours in 320 km | 102 | 20 | over 70 |
| Fine contrast that is relief shading | 0.3 % | 36 to 63 % | under 3 % |
| Agreement between layers: greenness with wetness, snow with height, pale water with shallow depth | to be measured on the Earth | new | within 0.1 of the Earth's correlation |
| Distance to real pictures in a network's feature space | 0 by definition | new | no worse than real pictures against other real pictures |
| Regular grain in the fine spectrum | none | none | none ([Durall and others 2020](https://arxiv.org/abs/2003.01826)) |

On the feature-space distance. The usual score ([FID](https://arxiv.org/abs/1706.08500)) is biased by sample size and by its network, which was trained on everyday photographs ([Chong and Forsyth 2020](https://arxiv.org/abs/1911.07023); [Stein and others 2023](https://arxiv.org/abs/2306.04675)). Use instead a kernel distance ([KID](https://arxiv.org/abs/1801.01401) or [CMMD](https://arxiv.org/abs/2401.09603)) on features from a network trained on satellite pictures, such as the satellite model of [DINOv3](https://arxiv.org/abs/2508.10104), with [precision and recall](https://arxiv.org/abs/1904.06991) reported apart. A score is only a guard against regressions. It does not replace the blind test.

### 10.3 One planet at every zoom

| Measure | Pass |
| --- | --- |
| A level averaged back equals the level above | Heights within 2 m, colour within 1 L\* unit |
| Change across tile joins against change inside tiles | Ratio 0.9 to 1.1 |
| Every river cell's downstream neighbour is no higher | 100 % at every level |
| A river's mouth stays put between levels | Within one cell of the coarser level |
| The same tile made twice | Identical, byte for byte |

### 10.4 The Earth as the test planet (oracle tests)

Each stage is given the real Earth as input and must give the real Earth back. A stage that fails this cannot be right on an invented planet.

| Stage | Given | Must return | Result so far |
| --- | --- | --- | --- |
| Colour, layers 1 and 2 | Real heights, the engine's climate | The photograph's colours | 67 % overall, 14 % of the fine pattern (section 4.5) |
| Climate downscaling | Real heights, coarse climate | Real rain and temperature at 5 km | Failed once (D278) |
| Erosion | The Earth smoothed to 220 km, real rock and uplift zones | The Earth's shape statistics | Not run. The first job of the roadmap |
| Learned shapes | The Earth smoothed to 220 km, regions kept out of training | The Earth's shape statistics there | On unseen Earth: 52 to 81 % of the coast length, the right dimension. On the test planet: failed (section 4.1.1) |
| Drawing | Real heights and the photograph as colour | The photograph | Passes once slopes are drawn true (1.5 %) |

One more test follows from the experiment of section 4.1.1. **The foundation's coarse shapes must look like the Earth's.** Cut both worlds' smoothed heights into patches of 2,000 km and train a small classifier to tell planet from Earth. Pass: it is right no more than 60 % of the time. Today it would be right nearly always, since the planet's margins are four times steeper.

### 10.5 People

- **Blind pairs.** A real tile and a generated tile of the same kind of country at the same zoom, side by side. At least 30 pairs at each of three zooms. Pass: the real one is picked no more than 60 % of the time (chance is 50 %).
- Two cautions from published studies. People find some real landscapes less believable than others, so pairs must be of the same kind of terrain. Experts in landforms and maps detect fakes better than artists or lay viewers, so one expert viewer is worth many ([Scott and Dodgson 2022](https://doi.org/10.1145/3531526)).
- **Your verdict** on the reference places, at whole-world zoom first.

### 10.6 The benchmark places

Each kind of environment is judged against two or three real regions at three zooms: about 2,000 km, 300 km and 40 km across. All are wild or nearly so, to keep fields and towns out of the comparison.

| Environment | Real references | The signature to match |
| --- | --- | --- |
| High mountains | Himalaya with Tibet, the Andes at 30° S, Alaska Range | Relief by octave; snow line; forest only on the wet side |
| Valleys in worn uplands | Appalachians, Massif Central, Drakensberg | Even spacing of ridges and valleys; ridges of hard rock |
| Deserts | Sahara (Tibesti to the Great Sand Sea), central Australia, Iran's Lut and Kavir | Sand on about a fifth; pans; rock in coloured bands; red old ground |
| Rainforest | Amazon, Congo, Borneo | One green, patterned only by rivers and their colours |
| Temperate and cold forest | British Columbia, central Siberia, Tasmania | Dark forest; mires; tree line |
| Grasslands | Mongolia, Patagonian steppe, Serengeti | Pale gradients; fire mosaics; dry drainage |
| Great rivers | Lena, Mackenzie, Congo, Paraná | Width by flow; flood plain width; belts of bends |
| Deltas | Lena, Niger, Okavango | Fan shape; split channels; green against surroundings |
| Coasts | Norway (ice-cut), Dalmatia (drowned ridges), Galicia (drowned valleys), the Sunda shelf (drowned plain) | Dimension near 4/3 on rock, near 1 on sediment; islands by the number-area rule |
| Ice-shaped land | Canadian Shield, Finland, Patagonia's icefields | Lakes by the thousand; troughs; fjords |
| Volcanic land | Kamchatka, Iceland, Hawaii, Afar | Cones in chains; shields; black young lava |
| Plains | West Siberia, the Pampas, the Ganges plain | Slopes under 0.5 %; thaw lakes; winding rivers |
| Your reference places (29 November) | Armenia, Australia, Iran, Siberia, the Amazon, the Sahara | As listed in `PLANET_DETAIL_RESEARCH.md`, section 10.1 |

## 11. Sources, and how far each was checked

No source here is invented. Each carries one of three marks for how far it was checked on 30 November 2026.

- **No mark:** its full text or page was fetched, and the figures quoted from it in this document were checked against that text by search.
- **(A):** only its abstract and bibliographic record were fetched. Used only for what the abstract states.
- **(N):** not opened in this research. Cited from memory or from the 29 November note. Treat its figures as unverified.

Reading was done partly by six background reading tasks that were stopped part-way. Their downloaded papers were used; their conclusions were not, because they never wrote any.

### The Earth's shape

- [NOAA, hypsographic curve of the Earth from ETOPO1](https://www.ncei.noaa.gov/products/etopo-global-relief-model)
- [Lambeck and others 2014](https://doi.org/10.1073/pnas.1411762111), sea level since the last ice age (A)
- [Sapoval and others 2004](https://arxiv.org/abs/cond-mat/0311509); [Boffetta and others 2008](https://arxiv.org/abs/0712.3076): coasts' fractal dimension
- [Mandelbrot 1975](https://pmc.ncbi.nlm.nih.gov/articles/PMC433088/), relief, coasts and the number-area rule for islands (A); its exponents as restated in [arXiv:1303.1610](https://arxiv.org/abs/1303.1610)
- [Gagnon and others 2006](https://doi.org/10.5194/npg-13-541-2006), the Earth's relief is not simple fractal noise
- [Mallard and others 2016](https://doi.org/10.1038/nature17992); [Bird 2003](https://doi.org/10.1029/2001GC000252), with its boundaries as data from [the PB2002 collection](https://github.com/fraxen/tectonicplates); [Tetreault and Buiter 2014](https://doi.org/10.5194/se-5-1243-2014); [Coltice and others 2019](https://doi.org/10.1126/sciadv.aax4295): plates
- [Stein and Stein 1992](https://doi.org/10.1038/359123a0), depth of ocean floor by age (N)
- [Kim and Wessel 2011](https://doi.org/10.1111/j.1365-246X.2011.05076.x), seamounts

### Erosion, rivers, coasts, ice

- [Braun and Willett 2013](https://doi.org/10.1016/j.geomorph.2012.10.008) (A); [Yuan and others 2019](https://doi.org/10.1029/2018JF004867); [Davy and Lague 2009](https://doi.org/10.1029/2008JF001146); [Guerit and others 2019](https://doi.org/10.1130/G46356.1); [Hergarten 2020](https://doi.org/10.5194/esurf-8-841-2020); [Hergarten 2022](https://doi.org/10.5194/esurf-10-671-2022): cutting and settling
- [Whipple and Tucker 1999](https://doi.org/10.1029/1999JB900120) (A); [Lague 2014](https://doi.org/10.1002/esp.3462) (A): the stream power law and its limits
- [Barnes and others 2014](https://arxiv.org/abs/1511.04463); [Cordonnier and others 2019](https://doi.org/10.5194/esurf-7-549-2019); [Barnes and others 2021](https://doi.org/10.5194/esurf-9-105-2021): routing water through hollows
- [Roering and others 1999](https://doi.org/10.1029/1998WR900090); [Perron and others 2009](https://doi.org/10.1038/nature08174); [Hack 1957](https://doi.org/10.3133/pp294B); [Mudd and others 2018](https://doi.org/10.5194/esurf-6-505-2018): slopes, valley spacing, river profiles
- [Ahnert 1970](https://doi.org/10.2475/ajs.268.3.243) (A); [Baldwin and others 2003](https://doi.org/10.1029/2001JB000550) (A); [Larsen and others 2014](https://doi.org/10.1130/G35136.1) (A); [Willenbring and others 2013](https://doi.org/10.1130/G33918.1) (A): how fast land wears down
- [Wickert 2016](https://doi.org/10.5194/gmd-9-997-2016), bending of the crust; [Salles and others 2020](https://doi.org/10.21105/joss.02804) and [2023](https://doi.org/10.1126/science.add2541), global erosion model
- [Herman and others 2015](https://doi.org/10.1126/science.aab2386) (A); [Hergarten 2021](https://doi.org/10.5194/esurf-9-937-2021); [Liebl and others 2023](https://doi.org/10.5194/gmd-16-1315-2023); [Kessler and others 2008](https://doi.org/10.1038/ngeo201) (A); [Egholm and others 2009](https://doi.org/10.1038/nature08263) (A): ice
- [Leopold and Maddock 1953](https://doi.org/10.3133/pp252); [Leopold and Wolman 1957](https://doi.org/10.3133/pp282B), [1960](<https://doi.org/10.1130/0016-7606(1960)71[769:RM]2.0.CO;2>) (A); [Eaton and others 2010](https://doi.org/10.1016/j.geomorph.2010.04.010) (A); [Andreadis and others 2013](https://doi.org/10.1002/wrcr.20440) (A); [Howard and Knutson 1984](https://doi.org/10.1029/WR020i011p01659) (A); [Sylvester and others 2019](https://doi.org/10.1130/G45608.1) (A): rivers' size and form
- [Devauchelle and others 2012](https://doi.org/10.1073/pnas.1215218109) (A); [Seybold and others 2017](https://doi.org/10.1002/2016GL072089) (A): junction angles
- [Nardi and others 2019](https://doi.org/10.1038/sdata.2018.309) (A); [Caldwell and others 2019](https://doi.org/10.5194/esurf-7-773-2019); [Nienhuis and others 2015](https://doi.org/10.1130/G36518.1) (A), [2020](https://doi.org/10.1038/s41586-019-1905-9) (A); [Liang and others 2015](https://doi.org/10.5194/esurf-3-67-2015): flood plains and deltas
- [Messager and others 2016](https://doi.org/10.1038/ncomms13603); [Cael and Seekell 2016](https://doi.org/10.1038/srep29633): lakes
- [Luijendijk and others 2018](https://doi.org/10.1038/s41598-018-24630-6); [Ashton and others 2001](https://doi.org/10.1038/35104541) (A); [Toomey and others 2013](https://doi.org/10.1130/G34109.1) (A); [Droxler and Jorry 2021](https://doi.org/10.1146/annurev-marine-122414-034137) (A): shores and reefs

### Climate and living cover

- [Held 2000](https://courses.physics.ucsd.edu/2020/Winter/physics218b/HeldReview%5B1%5D.pdf); [Kaspi and Showman 2015](https://arxiv.org/abs/1407.6349); [Showman and others 2013](https://arxiv.org/abs/1306.2418): circulation
- [Smith and Barstad 2004](<https://doi.org/10.1175/1520-0469(2004)061%3C1377:ALTOOP%3E2.0.CO;2>) (N), its formula checked in [Barstad and Smith 2005](https://doi.org/10.1175/JHM-404.1); [Roe 2005](https://doi.org/10.1146/annurev.earth.33.092203.122541); [Hergarten and Robl 2022](https://doi.org/10.5194/gmd-15-2063-2022): rain over mountains
- [Paradise and others 2022, ExoPlaSim](https://arxiv.org/abs/2107.07685); [SpeedyWeather](https://github.com/SpeedyWeather/SpeedyWeather.jl); [Stevenson and others 2026](https://arxiv.org/abs/2606.18338); [Kochkov and others 2024](https://arxiv.org/abs/2311.07222); [Watt-Meyer and others 2024](https://arxiv.org/abs/2411.11268): climate models and learned stand-ins
- [Ohmura and others 1992](https://doi.org/10.3189/S0022143000002276), glaciers' balance line
- [Körner and Paulsen 2004](https://doi.org/10.1111/j.1365-2699.2003.01043.x) (A); [Paulsen and Körner 2014](https://doi.org/10.1007/s00035-014-0124-0) (N); [Sankaran and others 2005](https://doi.org/10.1038/nature04070) (A); [Hirota and others 2011](https://doi.org/10.1126/science.1210657) (A); [Staver and others 2011](https://doi.org/10.1126/science.1210465) (N): trees
- [Beck and others 2018](https://doi.org/10.1038/sdata.2018.214), climate classes at 1 km

### Terrain made by computer

- [Galin and others 2019](https://doi.org/10.1111/cgf.13657), review of the field
- [Cortial and others 2019](https://doi.org/10.1111/cgf.13614), tectonic planets with a crust of 50 to 500 km, detail added from real data; [Cortial and others 2020](https://doi.org/10.1007/s00371-020-01923-4)
- [Cordonnier and others 2016](https://doi.org/10.1111/cgf.12820), [2018](https://doi.org/10.1109/TVCG.2017.2689022), [2023](https://doi.org/10.1145/3592422); [Schott and others 2023](https://doi.org/10.1145/3592787), [2024](https://doi.org/10.1145/3658200); [Tzathas and others 2024](https://doi.org/10.1111/cgf.15033): simulated terrain
- [Génevaux and others 2013](https://doi.org/10.1145/2461912.2461996); [Argudo and others 2019](https://doi.org/10.1145/3355089.3356535); [Paris and others 2019](https://doi.org/10.1111/cgf.13815); [Peytavie and others 2019](https://doi.org/10.1111/cgf.13814)
- [Zhou and others 2007](https://doi.org/10.1109/TVCG.2007.1027) (A); [Gain and others 2015](https://doi.org/10.1111/cgf.12545); [Scott and Dodgson 2021](https://doi.org/10.1016/j.cag.2021.06.012), [2022](https://doi.org/10.1145/3531526): terrain from real examples, and how people judge it
- [Beckham and Pal 2017](https://arxiv.org/abs/1707.03383); [Guérin and others 2017](https://hal.science/hal-01583706); [Löchner and others 2023](https://doi.org/10.1111/cgf.14941); [Hu and others 2023](https://arxiv.org/abs/2308.16725); [Goslin 2026](https://arxiv.org/abs/2512.08309) with [its code](https://github.com/xandergos/terrain-diffusion); [Borg and others 2026](https://doi.org/10.1111/cgf.70390): learned terrain
- [Rajasekaran and others 2022](https://doi.org/10.1145/3514244); [Jasiewicz and Stepinski 2013](https://doi.org/10.1016/j.geomorph.2012.11.005) (A): measuring how real terrain looks

### Satellite pictures, real and generated

- [Google 2013](https://blog.google/products/earth/only-clear-skies-on-google-maps-and/), [2016](https://blog.google/products/earth/keeping-earth-up-to-date-and-looking/); [EOX 2017](https://eox.at/2017/03/sentinel-2-cloudless/), [processing](https://cloudless.eox.at/documentation/processing), [licence](https://cloudless.eox.at/documentation/license): how the reference maps are made
- [Stöckli and others 2005, Blue Marble Next Generation](https://neo.gsfc.nasa.gov/archive/bluemarble/bmng/bmng.pdf) (N)
- [Sharma and others 2024](https://arxiv.org/abs/2409.01491); [Yu and others 2024](https://arxiv.org/abs/2405.13570); [Khanna and others 2024, DiffusionSat](https://arxiv.org/abs/2312.03606); [Sastry and others 2024, GeoSynth](https://arxiv.org/abs/2404.06637); [TerraMind](https://arxiv.org/abs/2504.11171); [COP-GEN](https://arxiv.org/abs/2603.03239); [EcoMapper](https://proceedings.mlr.press/v267/goktepe25a.html) (A); [MESA](https://arxiv.org/abs/2504.07210); [TerraFusion](https://arxiv.org/abs/2505.04050); [D2-CDIG](https://arxiv.org/abs/2605.14326): generated imagery
- [Ho and others 2021](https://arxiv.org/abs/2106.15282); [Bar-Tal and others 2023](https://arxiv.org/abs/2302.08113); [Zhang and others 2023, ControlNet](https://arxiv.org/abs/2302.05543); [Luo and others 2023](https://arxiv.org/abs/2310.04378); [Sauer and others 2023](https://arxiv.org/abs/2311.17042); [Yin and others 2024](https://arxiv.org/abs/2405.14867); [FastSD CPU](https://github.com/rupeshs/fastsdcpu): methods and speed. Also the training method used in this document's experiment, [Karras and others 2022](https://arxiv.org/abs/2206.00364) (N), and guidance, [Ho and Salimans 2022](https://arxiv.org/abs/2207.12598) (N)
- [Heitz and Neyret 2018](https://eheitzresearch.wordpress.com/722-2/); [Niklasson and others 2021](https://distill.pub/selforg/2021/textures/): texture without large models
- [Heusel and others 2017](https://arxiv.org/abs/1706.08500); [Bińkowski and others 2018](https://arxiv.org/abs/1801.01401); [Jayasumana and others 2024](https://arxiv.org/abs/2401.09603); [Kynkäänniemi and others 2019](https://arxiv.org/abs/1904.06991); [Chong and Forsyth 2020](https://arxiv.org/abs/1911.07023); [Stein and others 2023](https://arxiv.org/abs/2306.04675); [DINOv3](https://arxiv.org/abs/2508.10104); [Durall and others 2020](https://arxiv.org/abs/2003.01826); [Dzanic and others 2020](https://arxiv.org/abs/1911.06465): scoring generated pictures

### Data and licences (pages opened)

- [ESA WorldCover](https://esa-worldcover.org/en/data-access), CC BY 4.0; [Dynamic World](https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_DYNAMICWORLD_V1), CC BY 4.0; [Copernicus terms](https://dataspace.copernicus.eu/terms-and-conditions), Sentinel data free, full and open
- [TerraMesh](https://huggingface.co/datasets/ibm-esa-geospatial/TerraMesh) and [Major TOM](https://huggingface.co/datasets/Major-TOM/Core-S2L2A), CC BY-SA 4.0; [SSL4EO-S12](https://github.com/zhu-xlab/SSL4EO-S12), CC BY 4.0
- Not confirmed in this round, to check before use: NASA's and the USGS's data policies (pages did not load), CHELSA's licence (not stated on its front page), and the Sentinel legal notice itself.

### This project's own measurements

All figures marked "measured here" come from scratch scripts run on 30 November 2026 against the app's bundled Earth data (heights at 10 km, the Sentinel-2 cloudless picture of 2016) and the test planet as the app makes it. The scripts are listed in the repository copy of this document.
