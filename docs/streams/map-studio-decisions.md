# Map Studio: making invented maps: decisions (D4000 to D4999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D4000. The rules: `docs/STREAMS.md`.

### D4001. Satellite colours, step 1: the look on paper: three palettes on sample sheets (22 December 2026)

**Why.** The user's go for step 1 ("Ok begin."): the look is theirs to pick, from pictures, before anything is built.

**What.** Nothing in the app. Six sample sheets and four full-size pictures in
`docs/research/map-studio/satellite-colours/pictures/step1/`, made outside the app as D4000's sketches were (the app's
own terrain picture at 1,916 x 1,118, its relief laid on new land colours; sea, lakes, rivers the picture's own), at 18
fixed places, three distances. The tools: the plan's `kit/` (`step1_*`, its `README.md`).
- **Layer 1, roughly**: plants from the MODIS vegetation index (2019), the mean of each place's three greenest months;
  forest, farmland, towns and lasting ice from the MODIS land cover (2020); the bare ground's tone from Blue Marble's
  twelve months, snowy months left out; all smoothed, water filled in from the land around, farmland smoothed wider
  (no speckle), ice only where it is cold (salt pans were classed as ice). Warmth from latitude and height alone.
- **Three palettes**, the same rule, different colours: **A Quiet** (muted, nearest today's view), **B Full** (strong
  greens and sands), **C Warm** (olive and ochre, like a painted map). Land's mean lightness 37 to 60 against today's 37
  to 41: forest and grass sit at today's, sand is lighter (59 to 62; the older choice's 76 washed the relief out).
- **Without people**: farmland and towns take the plants and forest that Natural Earth II's colour of the place stands
  for, learnt from the land with no farmland.
- **Close in**: the fine heights lay the colours out (woods on slopes, open valley floors, meadow above the tree line,
  rock, snow, glaciers' tongues from the land cover), also at middle distance from 1,000 km across.

**What was looked at.** Blue Marble in January, April, July and October beside the plan's one picture: the green
season moves too much for any one month (the Sahel's edge by 500 km). Every sheet by eye.

**Measured.** The relief's spread of lightness in 200-pixel windows against today's view: 1.00 to 1.27 in all three
looks (the Alps, Everest, the Andes, the Hoggar, the Nile, the Amazon): pass mark 2 is met, on sand too.

**Tried and not kept.** The snow line read from the land cover's ice: its lower third put it 600 m too low in the
Andes, its middle 400 m too high in the Alps and at Everest (two tries). Kept instead: the lower third, held within
400 m of a table by latitude. The tree line from the land cover is kept (within 40 m of the table at two places).
Natural Earth's glaciers were fetched and not used (the land cover's ice was enough for the sheets).

**Faults in the sheets.** Alaska's Brooks Range is snowed over (the table's snow line is too low for dry cold
ranges). Pale smears along the Amazon's rivers. Flat farmland and flat jungle are one plain colour close in. Close
in, the three looks differ little (rock and snow are nearly the same). Today against without people differs only
mildly. In B farmland is a strong grass green. **In the app, the Earth area's**: faint straight seams in the terrain
view over Egypt at 1,600 km across (they show in today's picture too).

**The plan corrected.** NASA GIBS serves one Blue Marble picture whatever the date: the months come from
`assets.science.nasa.gov`. The starting palette's table is superseded.

**Recommended.** A Quiet: it keeps the terrain view's character and gets least in the way; B if the user wants more
colour. The Earth as it is today (as D4000). **Waits for the user**: the look; today or without people.

### D4000. Satellite colours for the terrain view: planned, with three sketches of the aim (22 December 2026)

**Why.** The user: the terrain view "lacks colour", on the Earth map and on invented maps alike. It is to stay as
it is, with choices of colour under "How the terrain looks", the chief one "satellite colour": a colouring of the
software's own that makes the terrain map a believable world map, of the highest quality at every distance,
without a satellite picture's faults, and without grain. "But first plan it out, don't start yet and then report
back." The satellite view itself is pushed aside (too hard to get right).

**What.** A plan, nothing built: `docs/research/map-studio/satellite-colours/PLAN.md`, with picture boards and the
tools that made them (`pictures/`, `kit/`). One more entry in the Colours list. Three layers: smooth pictures of
what grows where, made once from public data; a palette of the software's own from those to a colour, all land in
one band of lightness so the relief reads on sand as on forest; and close in, the colour laid out by the fine
heights (tree line, bare rock, snow line, valley floors). The terrain view's relief, sea, rivers and lakes
unchanged; the first choice and every kept map untouched. The Earth in five steps (the look on paper; from afar;
middle distance; close in; finish), then invented maps by the same rule from their own climate.

**What was looked at.** Today's Earth in the test browser at the user's map size, eight places, three colour
choices: the terrain view colours land by height alone (the Sahara as green as the Congo); an older colour choice
lies out of sight behind the photographs and is right in kind but coarse (10 km), flat, and a smear close in; the
photographs carry stripes, glare and their own shadows. References: NASA's Blue Marble, Natural Earth I and II,
Patterson's papers (Shelton's natural colours; cross-blended tints), fantasy-map practice.

**What was tried.** Sketches outside the app, two tries each at most: the app's own terrain picture, its relief
read off it and laid on new colours. From afar and at middle distance (Blue Marble's colours, smoothed, at the
terrain view's lightness): reads as a proper map; the relief survives, on sand too; the first try's forests were
too close to the savanna, the second made greens fuller. Close in (the Alps, colour from the heights alone, tree
line and snow line set by hand): a believable map of mountains at the first try. So the plan's largest doubt,
whether heights alone can carry the colour close in, is answered for mountains; not yet for desert, tundra,
jungle or flat land.

**Faults seen.** In the sketches: farmland as speckle, dried lakes as blots, no glacier tongues, plain valley
floors. In the app, the Earth area's: the photographs are blurred and far too bright at middle distance (the Nile,
1,600 km across).

**Not kept.** Nothing was built to keep. Ruled out on paper: finished colours shipped alone (a planet could not
share the rule); climate classes drawn as areas (hard borders; Patterson dropped them too); WorldClim (may not be
passed on).

**Waits for the user.** The go for step 1. Then, from step 1's sample sheets: the look, and the Earth as it is
today or without people. The work touches the Earth area's files (how terrain is drawn, the Earth's data) by a few
lines each: that area should leave the terrain's colours alone meanwhile.
