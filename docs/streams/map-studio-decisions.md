# Map Studio: making invented maps: decisions (D4000 to D4999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D4000. The rules: `docs/STREAMS.md`.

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
