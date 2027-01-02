# Map Studio: making invented maps (area 4)

Branch `claude/map-studio` · decisions in `docs/streams/map-studio-decisions.md`, D4000 to D4999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up. The branch starts from the joined copy at D660.
- 22 December 2026: **satellite colours for the terrain view: planned, nothing built (D4000).** The plan, its
  pictures and the tools that made them: `docs/research/map-studio/satellite-colours/` (`PLAN.md` first).
  **Waits for the user**: from step 1's sheets, the look and whether the Earth is shown as it is today or without
  people; later the name, whether new maps start with it, and the installer's size.
- 22 December 2026: **step 1 done (D4001): the look on paper.** Six sample sheets and four full-size pictures in
  `docs/research/map-studio/satellite-colours/pictures/step1/` (sheet 1 first): today's terrain view beside three
  looks (A Quiet, B Full, C Warm) from afar, at middle distance and close in; other kinds of land close in; the Earth
  as it is today beside without people. Nothing changed in the app. Recommended: A, today's Earth.
  The user: "it could be a little bit better"; "Make better samples".
- 22 December 2026: **step 1, round two done (D4002): the improved look.** Eight full-size pictures and three sheets
  in `docs/research/map-studio/satellite-colours/pictures/step1b/` (`full-1-world.jpg` first): a colour for each kind
  of land, far less smoothing, varied deserts, cautious snow. Two versions: D Clear (recommended), E Rich.
- 22 December 2026: **the user's go for all the building, steps 2 to 7**: "Ok build them all, you don't need me, just
  do what you recommend for all of them. Change the effort and model for what you recommend for each one, I do not
  care if you use a lot of usage as well, so if you want to, do it on fast mode as well." So these stand, as the
  parent recommended, and no step waits for the user:
  - **the look: D Clear** (`kit/step1b_paint.py`); the Earth as it is today; the name in the list "Satellite colours";
    a new map does not start with it; the installer may grow by what the data needs (measured and said).
  - **Faults of round two to mend while building** (the parent's eye): close in, snow in hard-edged white patches
    (the Alps) and none at all in Alaska: round one's snow, laid out by height, looked better; the Amazon close in
    speckled with cleared land (man-made, reads as grain); forest edges blocky from afar in places (the Amazon's
    south edge); farmland one flat green (India, northern China, the Po plain); white specks on salt pans.
  - **One sub-session carried on through all the steps** (on the user's word to it, 22 December; the plan had been
    one a step), the parent showing each step's pictures to the user:

    | Step | What | Model, effort |
    |---|---|---|
    | 2 | From afar, in the app: the choice in the list, the whole Earth's picture | the most able model, high |
    | 3 | Middle distance: finer data, no steps or seams while zooming | the most able model, very high |
    | 4 | Close in: the colour laid out by the fine heights | the most able model, very high |
    | 5 | Finish: posters and exports, speed, offline, tests, sources | the most able model, high |
    | 6 | Simulated planets by the same rule from their own climate | the most able model, very high |
    | 7 | Quick planets and land painted by hand | the most able model, high |
  The user: "Only problem I have right now is that the highest mountain ranges don't seem like they have the snow
  that they should have. Other than that, it looks all good. Continue with the next steps and keep continuing until
  you are done."
- 22 December 2026: **step 2 done (D4003): in the app, from afar.** A new choice in the terrain view's Colours list,
  "Satellite colours": the Earth's land by the app's own rule, the picture shipped (4.9 km), more snow on the high
  ranges. Pictures: `docs/research/map-studio/satellite-colours/pictures/step2/`. **Next**: steps 3 and 4 (middle
  distance and close in: colour from the fine heights), 5 (exports, speed, tests), 6 and 7 (invented planets).
- 22 December 2026: **steps 3 and 4 done (D4004): middle distance and close in.** Where the Earth's finer heights
  are drawn, every cell is coloured by rule from its height and slope: woods to the tree line, meadow, rock, snow above
  the snow line (lower in shade). 32 data tiles, 5.8 MB more in the installer. Pictures: `pictures/step3-4/`.
- 22 December 2026: **steps 5 to 7 done (D4005): posters and speed; quick planets, painted land and simulated
  planets by the same rule from their own climate.** Pictures: `pictures/step6-7/`. **The plan's seven steps are
  built.** **Left, for a later task if the user wants it**: a simulated planet's detailed land is coloured from its
  climate at 40 km (no snow by its own height, no woods by slope yet); the globe shows the present satellite land;
  the colours arrive a second or two after the map rests, without a fade; Everest's north side too white, New
  Zealand's snow line too high.
- 22 December 2026: **the Earth's finishing round done (D4007)**, on the parent's review: woods at 2.4 km so that
  wooded hills read at middle distance; farmland by the year's greenness; less snow on walls and dry valleys at
  Everest, New Zealand's line lower. Pictures: `pictures/finish-earth/`. Three mends to the far picture tried and
  not kept (D4006). **Next, by the parent's plan**: one fresh session for the invented planets' detailed land and the
  globe. Left on the Earth: no fade as the colours arrive; soft blotches in Alaska's lowlands and the Amazon close in.
- 22 December 2026: **the Earth's last small round done (D4008)**: the far north a soft grey-green in place of
  olive; Tibet's plateau no longer white (the inland snow line raised); the woods one family of green; firm edges
  close in (the Amazon). Pictures: `pictures/finish-earth-2/`. Left: Alaska's lowlands at 50 km still soft (needs the
  open land at 2.4 km), the fade. **This sub-session has stopped; the planets' detailed land, the globe and the fade
  go to a fresh session.**
- 22 December 2026: **an invented planet's detailed land done (D4009).** A simulated planet with detailed land is
  coloured cell by cell as the Earth is close in, from its own heights and climate: snow on its high ranges, woods
  climbing the wet slopes, deserts bare, from afar and in close-ups. Pictures: `pictures/planets/` (`full-1` to
  `full-9`, then the sheets).
- 22 December 2026: **the globe and the fade done (D4010, D4011).** On the globe a planet whose map has the
  satellite colours is shown in them (one line in the Globe area's `globe-planet.ts`); the Earth's "Your map"
  already was. Close in, the colours now come in over 0.45 s in place of a pop (a share for each nested grid in the
  Earth area's `terrain-gl.ts`). Pictures: `pictures/planets/globe-sheet-*.jpg`, `fade-strip-earth.jpg`.
- 22 December 2026: **two Earth faults and the last proofs done (D4012 to D4014).** The ice's white ends along the
  heights (the Karakoram); the woods' patches keep their shapes (Alaska's lowlands only a little better). Proven in
  pictures: every other colour choice and a map kept by the old app show as before; a poster, no internet, times
  (`pictures/finish-earth-3/`, `pictures/proofs/`). A planet's large posters close in, broken from before, mended.
- 22 December 2026: **a planet's snow and deserts brought beside the Earth's (D4015).** Snow ends at a ragged line on
  the heights and no longer lies as white ovals in the deserts; the poles are white where snow falls; uplands rocky,
  basins pale, the deserts' edges redder; a wider belt between desert and forest. Pictures: `pictures/planets-2/`. Left: Australia's
  strong reds have no cause on a planet; the engine rains too little on high ranges, so a dry planet's have less snow
  than the Himalaya. The satellite colours are done: nothing more is planned for them.
- 22 December 2026: **a world of bare rock keeps its own rock's colours in the satellite colours too (D4016)**: lava,
  airless, scorched and hothouse worlds were Earth-like deserts. `pictures/planets-2/sheet-bare-rock.jpg`.
- 22 December 2026: **a pole that never thaws is white on a world with open sea (D4017); a look just chosen no longer
  passes through the heights' tints, and a dead or frozen world does not open in green (D4018).** The control room's
  look at the poles. `pictures/planets-2/sheet-pole.jpg`, `sheet-opening.jpg`. For the Planets area: the app's own look
  has the same brown pole, by the planet's own law (D261).
- 22 December 2026: **for the main session to judge, seen while looking, nothing built** (points 1 to 3 the control
  room's, D12003):
  1. From afar the frozen sea ends along an almost ruler-straight line, north and south; the Earth's own picture in
     this look shows no sea ice at all.
  2. High dry land close in shows smooth tubes, one like a paperclip: the uplift's strokes where no rain wears them.
     The land's shape, not the colours. A highland's foot can be a dead straight line too (planet 11, 60° S, 175° E).
  3. A dry world's first, coarse land has edges in steps like building blocks. With its land in detail they are gone
     (looked at on a lava world, `pictures/planets-2/sheet-lava-steps.jpg`), but that land is then two flat greys with
     smooth outlines: no relief to see.
  4. A lava world's glow ends in soft waves some 800 km long, in the app's own look alike (a guess: the climate's
     coarse cells).
- 23 December 2026: **a planet whose seas have boiled away has the satellite colours of the dry world it is (D4019)**, no
  longer a baked rock's. `pictures/planets-2/sheet-dry-worlds.jpg`. **More for the main session, seen while looking, nothing
  built**:
  5. In these colours such a world is sand and grey-brown by its warmth and height alone: its old sea floors do not stand
     out from the old continents, as they do (dark) in the app's own look.
  6. It opens in grey and then turns to sand. A closer foretaste needs a palette of its own ground's two colours.
  7. With its land in detail the foot of its old continents runs in steps, and rows of small round bumps cross the land
     (volcanoes, evenly spaced): the land's shape, in both looks. Under water they were not seen.
  8. (Mended, D4020: "Colouring the land in detail… 85 %" stayed under every planet whose land was made.)
  9. A planet of the first calculation given no water comes out at −296 °C in Node; not looked at in the app.
- 23 December 2026: **the line of a planet's land in detail counts on through its colours and goes when they are there
  (D4020)**; since D502 it had stayed at 85 % for good, in `main` (D660) too. Every way it can go is tried in the app by
  `docs/research/map-studio/land-in-detail/lands.e2e.ts`.
- 24 December 2026 (the control room, on the user's word): **effort by the work** (`docs/STREAMS.md`, "Effort"): the small
  faults left go together into one fresh session, `high`.

- 24 December 2026: **D4012 to D4020 judged by the main session, once, in the pictures that are there** (made while it
  was out). **Good enough, stays**: the Karakoram's ice edge (D4012); the woods' shapes (D4013); the proofs (D4014: every
  other colour choice and a kept planet as before); a planet's deserts and belts (D4015); bare-rock worlds (D4016); the
  white pole (D4017); the look kept while a new one comes (D4018); dry worlds (D4019); the land's line (D4020).
  **Not good enough, goes back** (one fresh session, `high`, with the small faults below):
  - a planet's snow is a flat white sheet with hard edges, its ground hardly seen under it; a white blob is left on smooth
    high ground (`planets-2/sheet-beside-the-earth.jpg` rows 2 and 5, `full-3-range.jpg`);
  - from afar a planet's frozen sea ends along a ruler-straight line (`planets-2/full-1-world.jpg`);
  - with them: points 5, 6 and 9 above; rows of black dots on a dry world's land in detail
    (`planets-2/sheet-dry-worlds.jpg`, top right); a planet baked on one side only; the brown pole in the app's own look
    (D261); blue rivers on a quick barren moon's and a quick gas giant's flat maps; a quick frozen world bare near its
    equator.
  **Left out, no known cheap mend** (said to the user): Alaska's lowlands at 50 km (needs some 6 MB more data); the land's
  own shapes (points 2, 3, 4, 7: tubes, steps, a dry world's flat land in detail, the lava's wavy edge); a planet's whole
  picture swapping in unfaded (a second cover picture, D437); the globe's 10 km colours; quick planets finer than 20 km.
- 24 December 2026: **the small faults, one round (D4021 to D4024).** Pictures:
  `docs/research/map-studio/satellite-colours/pictures/small-faults/`.
  - **Mended**: a dry world's old sea floors are dark again and ground baked on one side is its own scorched rock
    (D4022: `dry-world-sea-floors.jpg`, `baked-on-one-side.jpg`); a quick barren moon, gas giant and volcanic world
    have no rivers of their own (D4023: `quick-worlds-no-rivers.jpg`).
  - **Not mended, with the reason** (D4021, D4024): a planet's snow (its snow ground is smooth, and on smooth ground
    the Earth's own ice is a flat sheet too: `snow-beside-the-earth.jpg`; the measured rule changed nothing seen; what
    is missing is ice that cuts and flows); the frozen sea's straight line (the planet has nothing to bend it:
    `frozen-sea-three-ways.jpg`); the dots (small volcanoes in the land); a quick frozen world (its own slider says ice
    from 30 degrees: `quick-ice-world.jpg`); the grey opening of a dry world (a palette in the Earth area's file).
  - **For the control room**: the app's own look's brown pole is not a colour alone (the biomes stage is part of a kept
    planet's foundation; D4024 has the plan: the palette stage's version and the ground's colours). A planet of the
    first calculation given no water is one flat white sheet in the app, in both looks. A quick moon's plain map view
    is one green sheet.
- 24 December 2026: **the small faults' round (D4021 to D4024) judged by the main session in its pictures: accepted.**
  Mended and good: a dry world's old sea floors, a world baked on one side, no rivers on quick worlds without water.
  Left with a reason that holds: a planet's snow (its high ground is smooth, and the Earth's own ice on smooth ground is
  a flat sheet too) and the frozen sea's straight edge (the planet has nothing to bend it). Not sent a level higher: the
  cause is the land and the climate, not the colours. **The satellite colours are done.** Open, for the user to ask for:
  ice that flows into the valleys (D4021's idea, a step of its own). Passed to the control room: the own look's brown
  pole (a step in the planet's stages, D4024), a first-calculation planet without water, a quick moon's plain map one
  green sheet, a dry world's grey foretaste (the Earth area's palettes).
- 25 December 2026: **by the Globe area, with the control room's leave** (D1165, `globe-decisions.md`): a quick planet's land and both its looks are worked out in pieces of 8 ms (`src/terrain/pieces.ts`, `planet.ts`, `biomes.ts`, `mapcolour-planet.ts`, `cover.ts`; the same to the last byte, `test/planet-pieces.test.ts`), so that the globe can fly on while a planet is made. For you, not mended: an export of a planet's map not yet on the screen is shaded a touch otherwise near the poles (`terrainFor` lacks D621's mark; mended: D4030).
- 25 December 2026: **by the Globe area, the same for a planet's rivers** (D1166, `globe-decisions.md`): pieces of 8 ms, before 0.5 to 2.8 s in one go (`rivers.ts`, `river-bends.ts`, `river-cache.ts`; the same to the last byte, `test/river-pieces.test.ts`); they come onto a map one to three seconds after its land. Whoever draws a frame and can wait names it to `terrainFor`, which then makes its rivers beforehand.
- 25 December 2026: **seven small faults mended, on the user's word ("Fix the mistakes")** (D4025 to D4031), each seen in the
  app first; pictures before and after: `docs/research/map-studio/small-faults/` (two sheets). No planet's land or weather
  changed, and a description without the new things is the same to the last byte. (Colours seen from space follow the app,
  D341: a kept quick Ice or Volcanic planet shows its new ground.)
  - The Planet Studio has a second star (D4025), a switch that keeps a moon's one face to its planet (D4026), and methane,
    oxygen and argon in the air (D4027).
  - A quick Ice planet is ice and a Volcanic one red ground seen from space, on the map and on the globe (D4028).
  - One line says that a quick planet is being made (D4029).
  - Exports are shaded near a planet's poles as the map on screen is (D4030); before, a simulated planet's never were.
  - The small pictures of planets and of the Earth's past come (D4031); many never came, as the map had not yet been open
    when they were first asked for.
  - **Good to know**: a planet's description holds two stars at most; three suns come only with a planet linked into a solar
    system of one's own. A moon's day set by the switch stays if its orbit is changed later in the system: the studio then
    shows the switch off, and the new month.
  - **Met on the way, not mended**: a planet whose land has been shaped by hand, anywhere, has the black dots along its polar
    coasts again (D621's), on screen and in exports: `applyStamps` in `sculpt.ts` leaves the mark `evenCells` out of its copy,
    one line. The globe does not draw a planet in its moon's sky (the Globe's). In Properties, "This map", a lone "·" begins
    the line before "Link this map to another…" where "Not linked" wraps (the General interface's).
- 28 December 2026: **city lights at night on the globe, for invented planets: done (D4032 to D4035).** The user's own cities
  shine by themselves; around them as many towns as wanted; a brush of people; lights one by one; rubbing out; brightness,
  colour, and how far the land is seen by night. The button "City lights" is over the globe of a planet of one's own (also: Map
  menu, Find, "Night side" in "Go to"). Nothing of it shows on the flat map. Pictures: `docs/research/map-studio/city-lights/`.
  - The globe now also shows land the user has sculpted and biomes painted by hand (D4035); before, neither.
  - **Not known**: its speed on a real graphics card (by count small beside the globe's own drawing).
  - An island sculpted into the sea of a *simulated* planet was sea-blue in the look from space: mended (D4036), on the user's word.
  - **Not built, for the user to ask for**: the same tool on maps of the real Earth (the lights of an invented history there);
    a whole country lit at a click.
- 29 December 2026: **invented land built from the real Earth: judged a good idea, planned twice, nothing built (D4037,
  D4038).** The plan as the user got it, second version: `docs/research/map-studio/land-by-example/PLAN.pdf` (14 pages); its
  trials, numbers, what was looked up in the code, and the kit: the `README.md` beside it. In short: the largest real piece
  that fits is chosen once and the same real place supplies every finer level (to 1 km from a packed library, closer through
  the Earth map's own tile service); a piece keeps its own sea level; first pieces of about 1,300 km; every place of the Earth
  labelled twice (how it looks, why); the pass marks set first.
  **31 December: the user said "Ok begin"; step 1 is done as a sub-session** (its brief:
  `docs/research/map-studio/land-by-example/STEP1.md`; D4040 to D4043; the next line). **Before it the user chose (D4039, which
  comes before the PDF)**:
  the software's own planets first; first pieces of 1,300 km and the outline free to change; famous outlines and landmarks
  a fault; the internet for close-ups fine; **review rounds with the user after steps 1, 4, 5 and 6, 7, 8** (sheets of
  numbered pictures in this chat, the plain terrain view; the satellite colours left out of this work); the library's size
  by what looks best (a guess of 150 to 200 MB); no limit on the time to make a map while building, the time written down,
  speed at step 8.
  **Step 1** (the proof in the app: the builder's core for one simulated planet and one map made
  by hand, from far away to the closest zoom, with no new data; the marks' kit; the richer shading on; photographed beside the
  Earth at the user's map size; the gate: the user says go on or stop).
  **The steps, each a sub-session** (`docs/STREAMS.md`, "Sub-sessions" and "Effort"): 1 the proof in the app and the marks,
  2 the reference library (the Earth's land at 1 km packed, cleaned, labelled twice, families), 3 the reader, 4 the builder
  complete, 5 water and sea floor, 6 close in (beside step 5: they share no files), 7 the user's tools, 8 the big test.
  **Model and effort (D4038)**: steps 1, 2, 6, 7, 8 on the second model at `max`; steps 3, 4, 5 on the most able model at
  `xhigh`; **none is named for `max` on the most able model** (a part that falls short of its marks twice goes one level
  higher, that part alone). Until 31 December 08:00 UTC a sub-session names the second model outright (the parent runs on the
  most able one and must not hand it down); step 1 can start before then.
  **A brief for a step carries**: the way of working (the README's "design in short"), the trial code as a model (`kit/dress2.py`,
  `trialE.py`), where it plugs into the app (the README's "Looked up for the plan"), the marks (the PDF's page 13), and the
  rule that the Earth area's files (`src/terrain/detail.ts`, the tile service) are used, not edited.

- 2 January 2027: **the sixth round was stopped from the app at 01:02 UTC, 2 h 13 min in** (its turn interrupted from
  the interface; no word from the user to either session). **Nothing is running and nothing was restarted: wait for the
  user's word.** Where it stands: part A (the sea by the size of its cause) half built on `claude/map-studio` at
  `d0e86ae3` ("version 6, in work"; no entry, no pictures, not joined); parts B and C not begun. The joined copy holds the
  fifth round whole and version 6's claim only. Checked by the main session on `d0e86ae3`: type check clean, the
  builder's 28 tests pass. To go on: a new sub-session with the same brief (`STEP5B.md`), told to finish part A from
  `d0e86ae3`; decisions still from D4071.
- 1 January 2027: **the fifth round judged; the sixth round ran as a sub-session** (D4070; the most able model at
  `xhigh`; its brief: `docs/research/map-studio/land-by-example/STEP5B.md`): the water finished: (A) the sea's last faults
  (trenches at sea few and by their cause: from afar a planet's oceans still show a score of short dark arcs; ridges that
  read; no patches), (B) lakes by climate, (C) rivers in their valleys close in, lakes in real basins, river mouths. The
  fourth and fifth sheets are with the user; asked, not blocking: is the high land enough to the eye, or may a real high
  land come twice on a planet. **After it**: the high lands' edges, cold coasts, island seas, joins on land; the library
  and the reader's rest; close in (speed: a planet takes 17 to 21 minutes, a view 20 to 40 s); tools; the big test.
- 1 January 2027: **the fifth round, parts B and C: high lands from whole real high lands, and the open sea's floor
  from real sea floor** (D4068, D4069; the land's version 5, land built by versions 1 to 4 and kept stays as it is).
  Behind a range the range's own real land goes on over the planet's high land (the user's named place, picture 11, is a
  knot of real high mountains again, no smooth half); closed real high lands (the Andes' high middle, Ethiopia, Iran)
  where they fit; never a plateau cut out of open high ground. **The marks on height are not reached** (land above
  2,000 / 3,000 m: planet 11 3.4 / 1.2 % against a mark of 4.1 / 2.3; planets 5, 3 and 7 near at 2,000 m): the Earth's
  high land lies in two lumps, a planet's in a dozen. The open sea: real trenches along the planet's trenches of
  today (not for a stub under 700 km), real ridges along its ridges by their rate, real deep floor between, all brought to the planet's own depths;
  a piece of the open sea lays no land (`Piece.sunk`). The deep sea's small relief: 10 m before, 80 m now, the Earth's
  82; smooth floor 84 %, now 30, the Earth's 30. **Not built**: hot spots' chains; the coast's mark and the joins on land
  are as the round before. **Faults seen in the final pictures**: straight edges where two pieces of one real high land
  meet (58, 68) and smooth pale lobes (58, 69, 95, 104 to 106); ridges at sea too faint; the sea floor's grain changes
  from piece to piece; scatters of small lakes in warm lowlands (the Canadian Shield's lake country near a planet's
  equator); much plain ground is another draw than the round before. Building in the app: 17 to 21 min a planet, four
  at once (the round before 13 to 14 min, one at a time). **The sheet, three parts and the rest, 133 pictures**:
  `docs/research/map-studio/land-by-example/pictures/step5a/SHEET.pdf` (and `SHEET.html`); the marks, the times and
  every fault seen are on its last pages. **Next, for the user to choose**: the faults above; hot spots' chains need
  the planet's hot spots handed to the builder; more high land needs the cut-out the user refused, or real high lands
  used twice on a planet.
- 1 January 2027: **the fifth round, part A: a planet's rivers are drawn by the water they carry** (D4067; drawing
  only, so kept planets and maps show it too; the Earth map's own rivers unchanged, proved pixel for pixel). From afar
  only rivers of 10,000 m³/s and more (planet 11: 11 lines on the whole planet, before 1,900), more at each zoom, all
  from a zoom of 3; thick by the water (1.6 px from 5,000 m³/s, a hair line for the small, the true width close in);
  no stubs. Pictures: the fifth sheet's first part, `docs/research/map-studio/land-by-example/pictures/step5a/`.
  Not built: rivers whose water is not known (quick planets, maps by hand) are drawn as before. Lakes measured: they
  do not crowd the far view; unchanged. **Next in the round**: (B) high land back with real edges, (C) the open sea.
- 1 January 2027: **the fourth round judged; the fifth round runs as a sub-session** (D4066; the most able model at
  `xhigh`; its brief: `docs/research/map-studio/land-by-example/STEP5A.md`): (A) how rivers are drawn (thickness by the
  flow, from afar only the greatest, matched to the Earth map's), (B) high land back with real edges (the user's picture 11
  is worse than the round before: whole real highlands), (C) the open sea from real sea floor along the plate lines. The
  fourth sheet is with the user; their review goes into the running round or the one after. **After it**: rivers in their
  valleys and lakes; cold coasts, island seas, joins on land; the library; the reader's rest; close in; tools; the big test.
- 1 January 2027: **land from the real Earth, the fourth round: the cut-out plateaus are gone, islands are whole real
  islands, coasts follow the outline closer; high land is lower, and the coast's mark and the joins on land are not
  reached** (D4060 to D4065; the land's version 4; land built before and kept stays as it is).
  - **The sheet for the user's fourth round**: `docs/research/map-studio/land-by-example/pictures/step4c/SHEET.pdf` (109
    pages; the same places and numbers, the round before beside now, in the order asked; new: 108 to 113, three coasts of
    planet 11 beside Norway, the Visayas and Morocco at the same scale and about the same latitude, and 114, planet 7
    large; the marks, the times and every fault seen on its last pages).
  - **The mountains (part A), built**: how great a range may be slides with its cause (no bar: planet 7 now has the
    Himalaya near its pole and its massif; the Earth by the same rule still has two). No range is laid with more than a
    quarter of its border a cut through open high ground where anything else fits: the block of 58 and the wedges of 91
    and 68 are gone (the Altai with its lake basin, the Rockies, the Himalaya with Tibet across its whole breadth). The
    refusal is mended (an outline's part is left out of a strip; planet 11: 108 refusals → 33, bare places on its weak
    coasts 9 → 4 of 29). No lift above 1.25. One knot where lines meet: picture 11's place is kept.
  - **Its price**: land above 2,000 / 3,000 m on planet 11 4.0 / 1.7 → **3.1 / 1.1 %** (its own 6.1 / 3.5), on planet 5
    5.0 / 2.2 → 4.3 / 1.7 (7.7 / 4.0); planets 7 and 3 as before. The mark (not a third below the planet's own) is not
    reached: the Earth has too few high lands with edges all round.
  - **Coasts and islands (part B), built**: a planet's islands of 600 to 250,000 km² are whole real islands; small
    pieces (300 km) mend the outline along coasts and along cuts (some 1,600 a planet); a coast's kind goes by
    latitude. On the Earth's eight regions: coast 83 → **86 %** of the truth (the mark 90: not reached), the coast as
    read at 80 km 76 → 86 %, islands 73 → **118 %** (reached, and over), pools by the sea under the truth's on average.
    On planet 11 coast and islands to a million km² of land: 5,116 and 7.6 → **5,402 and 8.4** (the Earth 5,007
    and 8.7).
  - **Faults, plainly** (the list with pictures: D4065 and the sheet's last pages): less high land; the Altai's ranges
    round a basin may read as a ring (58, 102); a cold coast is far too plain, no fjords (108, 109; the fjord coast of 15
    and 16 is not back: the place lies at 15° south); an island sea has few, large, round islands (110, 111); islets a
    third too many; a real island comes up to eight times a planet; straight or soft edges left in places (95, 69, 105);
    Scandinavia's mountains at 12° north (39); the joins on land (smooth ground, strips: 34, 59, 60) and the straight
    shore of 38 hardly better; close in the land is gentler than the round before on the Earth test.
  - **The times**: a planet's land is built in 13 to 14 minutes (the round before 3 to 4½): four times as many pieces.
  - **For the user to say**: whether 58 reads as a ring; whether an old join should get hills where the planet's own
    land is flat (23); whether lower great ranges with real edges are the right trade for now.
  - **Next, as the sub-session sees it**: whole real highlands laid as the islands are, so that plateaus come back with
    their own rims; cold coasts and island seas; neighbours on land that agree in kind; then the rivers' drawing and
    the open sea (D4059).
- 1 January 2027: **land from the real Earth, the third round: mountains by the size of their cause: built; the coasts,
  islands and joins not reached** (D4053 to D4058; the land's version 3; land built before and kept stays as it is).
  - **The sheet for the user's third round**: `docs/research/map-studio/land-by-example/pictures/step4b/SHEET.pdf` (the same
    places and numbers; the pictures the user named first, each as the round before beside now; then the whole planets; then
    each great range from afar and at zooms 2 to 5 beside the real range it is built from).
  - **What is built**: every plate line gets a strength from what it has built on the planet and how it closes today; every
    real range the same from the real ground. A range is chosen by how alike the causes are and laid as high and broad as
    its line asks. **Great ranges are few by history**: only a great system of lines (strong lines close together; the
    Earth has two: the Himalaya's and the Andes') may ask for a great range: planet 11 has three, planet 7 none, planet 3
    one, planet 5 four. Behind a great line the real belt is laid whole (broad high land by its cause). A range's inside
    is free to use (the Alps, the Himalaya, Tibet); only outlines known from afar and landmarks stay out.
  - **What it shows**: the place of the user's picture 11 is a colossal knot of real ground (the Hindu Kush and the
    Karakoram), white on its peaks; from afar planet 11 has three great massifs and fewer, lower ranges elsewhere; belts
    above 2,000 m are twice as broad as the round before (149 → 287 km; the Earth 499); land above 3,000 m 1.0 → 1.7 % on
    planet 11 (its own 3.5; the Earth 3.2). A planet's land is built in 3 to 4½ minutes (the round before 4 min 50 s).
  - **Faults, plainly**: (1) a great range's plateau has a real edge on one side only: its other sides are cuts, a rounded
    smooth block or wedge (58, 68, 77, 78, 81, 91, 101 to 103); (2) weak coasts lost their range (49 to 55): by their history they are weak, but the
    user asked for trench and range as one thing there; (3) the marks on high land are still a third to a half under the
    planets' own, and the form's mark along the lines fell (planet 11: 0.40 → 0.27 above 1,000 m); (4) a line still takes
    different real ranges along its length where the supply runs out: the Earth has too few great ranges for a planet with
    three; lesser ranges are lifted by up to 1.4; (5) planet 7 gets no great range though its own land has one massif.
  - **For the user to say**: how many great ranges a planet may have (the bar is one number: now the Earth's count on
    average); whether a weak coast above a trench should get a range like the Andes all the same.
  - **Next**: a real edge all round a plateau; then the coasts, islands and joins of D4049; then the rivers (step 5).
- 1 January 2027: **the user's third review; the fourth round runs as a sub-session** (D4059; the most able model at
  `xhigh`; its brief: `docs/research/map-studio/land-by-example/STEP4C.md`): the mountains' last faults (a great range's high
  land with a real edge all round, no hard bar for "great", a weak coast's modest range), then coasts, islands and joins.
  **The plan after it, whole (the user refused a shorter one)**: the water step, now with **how rivers are drawn** (thickness
  by the flow, from afar only the greatest, matched to the Earth map's) and **the open sea** (real sea floor along the plate
  lines; picture 42's stroke-drawn trenches) added at the user's word; the library; the reader's rest; close in (speed: a view
  takes 20 to 40 s); the user's tools; the big test. A review round by the user after each step that is seen.
- 1 January 2027: **the user's second review; the third round ran as a sub-session** (D4052; the most able model at
  `xhigh`; its brief, with the review whole: `docs/research/map-studio/land-by-example/STEP4B.md`). The user: ranges too thin
  and low, really high land lost, trench and range two separate things, odd ranges "put close together"; "Do not overdo
  this"; and the principle that the same conditions give the same range's ground, different "BECAUSE [...] THEY DON'T HAVE THE
  EXACT SAME CONDITIONS". So: mountains by the size of their cause (a line's strength, few colossal ranges, broad high land by
  its cause, a range's inside free to use, one knot where lines meet), then coasts, islands, joins. After it the rivers
  (step 5), the library (2), the reader's rest (3).
- 31 December 2026: **land from the real Earth, step 4A: mountains are ranges along a planet's plate lines; part B measured,
  little of it built** (D4045 to D4051; the land's version 2; land built before and kept stays as it is).
  - **The sheet for the user's second round**: `docs/research/map-studio/land-by-example/pictures/step4a/SHEET.pdf` (step 1's
    places under step 1's numbers, before and after; the ranges beside real ones at the same scale from 43 on; planets 11, 7,
    3 and 5; the marks, the times, every fault seen).
  - **Part A, done**: where a planet's history gives a reason (a trench by a coast, a trench under its own small islands, a
    collision, an old join, its other high land), a real range of that kind is laid first, along the line, up to three
    pieces of one real range in a row, as a strip, at about the planet's height. The form's mark (how far the high ground
    lies along the plate lines; the Earth 0.53 and 0.67): planet 11 0.18 and 0.13 own, 0.15 and 0.10 at step 1, **0.41 and
    0.39 now**; planet 7 0.52 and 0.56. On the Earth rebuilt with its own plate lines 0.42 and 0.48 (step 1 0.31 and 0.06).
  - **Faults seen**: ranges close to a ring round a basin (pictures 58, 65); a strongly curved real range makes a horseshoe
    (69); **from far the mountains are lower and thinner than the Earth's**, no broad high land behind a great collision
    (70); five of planet 11's highest places without a range; rift shoulders and rows of volcanoes not built; on the Earth
    test the Andes and the Himalaya come out lower and narrower than they are; one test region has a lagoon shut inside
    an island (the pools' mark worse: 0.75 % against the truth's 0.20).
  - **Part B**: coasts 77 % and islands 70 % of the truth (step 1 79 and 78; the mark 90): **not reached, islands worse**,
    the loss in the Mediterranean's region; on whole planets 11 and 7 coasts and islands are a little better than step 1's. The mend (smaller pieces along coasts) not
    built. Round islands: mended where the island has a plate line. Straight shores and joins in mountains: not built.
    The same ground twice: a soft rule (planet 11 69 → 64 % by a new, stricter measure; planet 7 no gain). Two known places
    out (western Tibet, Patagonia's fjords).
  - **Next, as the sub-session sees it**: the user's second round on the sheet; the ring and the horseshoe (a rule where
    lines meet; choosing a real range by how much it bends), a high land behind great collisions; then the joins and
    straight shores (step 4's rest), then the outline read finer along coasts. The times: 4 min 50 s to build a planet's land (step 1: 4 minutes).
- 31 December 2026: **step 1 reviewed by the user; the next step runs as a sub-session** (D4044; the most able model at
  `xhigh`; its brief: `docs/research/map-studio/land-by-example/STEP4A.md`). The user: "The mountain ranges are always looking
  too square [...] squarish, blob like mountain ranges [...] the Andes are a thin stretched mountain range. There can be many
  variations. Otherwise it's looking good, and continue". So: part A, mountains as ranges along the planet's plate lines;
  part B, coasts, islands, joins. Then the same sheet again for the user's second round; after it the rivers (step 5), the
  library (2) and the reader (3).
- 31 December 2026: **land from the real Earth, step 1: done** (D4040 to D4043). In the app, off
  unless asked for: "Build it from the real Earth" at the foot of a simulated planet's map (its land in detail made first;
  4 minutes, in the background); "Build its land from the real Earth" in the ☰ menu of the terrain view of a map made by hand
  (2 minutes). "Its own land" takes it off. Kept planets and maps stay as they are.
  - **The sheet for the user**: `docs/research/map-studio/land-by-example/pictures/step1/SHEET.pdf` (42 numbered pictures from
    the app at 1,916 × 1,118; the marks, the times, every fault seen with the step that mends it, the real place behind each picture).
  - **What it shows**: beside the real Earth the built land holds at all five zooms in three places. The marks: pools and
    sharpness reached; coasts and islands four fifths of the real ones, steepness and unseen joins not yet.
  - **The user's to say**: go on or stop; the outline freely or closely (pictures 24 and 25; recommended: freely for planets
    the software makes, closely for maps made by hand); every shape recognised (it goes into `famous.ts`).
  - **Recommended next**: step 4 before steps 2 and 3 (smaller pieces along coasts and closed joins: the faults seen from
    afar), the rivers of step 5 right after. A change to how land is built: `REAL_LAND_VERSION` 2 (`CLAIMS.md`).

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "The map making studio for fictional maps."
- 22 December 2026, asked what that covers: "yep the map studio, and also just map making in terms of actual terrain
  and stuff in general."
- 22 December 2026, the first task (whole in `docs/research/map-studio/satellite-colours/PLAN.md`): "the priority
  for the map maker is the terrain view. Satellite view shouldn't be worked on since it is very hard to get right so
  we will push it aside." And: "The terrain view lacks colour, this is not only for the map maker but also for the
  earth map. Keep the terrain view as it is, but under how the terrain looks, there should be options for colour.
  And the most important one being satellite colour. [...] It doesn't need to look like a satellite map, but just
  enough to be a believable map. Extremely high quality, but without the imperfections of the satellite map. [...]
  you don't need to do the details like grain and individual stuff. It needs to give the illusion [...] But first
  plan it out, don't start yet and then report back".
- 22 December 2026, on step 1's samples: "I feel like it could be a little bit better"; then, on round two and the
  seven steps: "Ok build them all, you don't need me, just do what you recommend for all of them."
- 22 December 2026, on round two's pictures: "Only problem I have right now is that the highest mountain ranges don't
  seem like they have the snow that they should have. Other than that, it looks all good. Continue with the next
  steps and keep continuing until you are done."
- 28 December 2026: "For fantasy maps and stuff there should be city lights during night time on globe view. Meaning we will
  have to have a way to define where those city lights will be somehow. And it will be way to hard to manually pinpoint but also
  very bad to just procedurally generate city lights all over the place because there will have to be cities the user has made
  and stuff. Maybe a brush that allows us to show population/economic stuff. Or literally just a brush and settings somehow,
  multiple ways to do it maybe [...] this shouldn't actually really show in the actual map of it, it only starts to show in
  globe view. So you need to work on it with globe view aswell. Make sure it looks absolutely beautiful. [...] this is very much
  just a very small feature, and it shouldn't be prioritised in terms of when the user is making their maps. But it is infact
  something that the user can easily access if they didn't even know they can add city lights to their map."
- 29 December 2026 (whole in `docs/research/map-studio/land-by-example/REQUEST.md`; `PLAN.pdf` there answers it): "I have a bold idea on how we can make the appearance of
  invented maps look impecable [...] the top goal and mission for the invented maps is for the aesthetic, appearance, the quality
  of the lands, and to look just like earth's terrain map that we have currently. [...] making a big database of references from
  the earth terrain map, each labelled by the conditions that made them exist, a bunch of ifs, and the surroundings [...] By
  conditions I don't mean scientific conditions of plate tectonics and stuff necessarily, but conditions of how things appear.
  [...] hundreds, maybe even thousands of photographs of different areas on earth [...] individual mountains, and coastlines
  [...] the entire invented planet map will most likely need to be processed [...] chunk by chunk [...] And it all needs to
  blend together into one map perfectly. And not just small chunk by chunk and that's it. But layers to the chunks [...] the
  larger ones, country like chunks, to mend them all together, to make sure they align with the foundation [...] Don't build
  anything yet. Think if this is a good idea. Truly think of everything. If it is a good idea, make a simple pdf of the entire
  idea of the system, how we will build it, every component of it. [...] The number one goal is to make the terrain map of
  invented planets to look just as good as the terrain map of earth that we have. I am not limiting you just to the terrain map
  as well, if this project needs stuff from other parts of the software, like the actual map studio as well, then so be it."
- 29 December 2026, on the plan (answered by its second version, D4038): "Go over the entire plan, make sure the entire plan is
  perfect and makes your workflow for this most efficient and quickest, and usage cost is efficient, all whilst making sure the
  quality of the end result will be top notch quality. Go over each step, think more about what could improve what we are trying
  to make, and reach the goal closer. I want you to put full effort into trying to plan this out, and design a perfect,
  world-class and professional system for map making. Acheiving the goal of creating beautiful in-detail and realistic
  earth-like maps, that achieve the same level of quality and beauty as the earth terrain map that we already have." Earlier
  the same day the user asked whether the steps on the most able model truly need `max`: "be brutally honest [...] double
  check" (the answer: none does).
- 31 December 2026, on step 1's sheet (D4044): "The mountain ranges are always looking too square. All the [invented] maps are
  just like that, there is always just a couple of squarish, blob like mountain ranges and it doesn't look natural. For
  example: the Chilean mountain range, it is when a long tectonic plate collides with another, and thus the Andes are a thin
  stretched mountain range. There can be many variations. Otherwise it's looking good, and continue". 1 January 2027, on the
  ranges' sheet (D4052; whole in `docs/research/map-studio/land-by-example/STEP4B.md`): a place with the same conditions as a
  real one is built from "pieces of the same mountain range"; it differs "BECAUSE [...] THEY DON'T HAVE THE EXACT SAME
  CONDITIONS"; few massive ranges ("Do not overdo this"); "a blocky looking mountain range shouldn't be completely off
  restriction".
- 1 January 2027, on the third sheet (D4059): great ranges by the world's own history ("if it didn't suffer from any then
  tough luck"); "A range like the andes should be done when the similar conditions are met"; the rivers "dominating the entire
  map [...] in the fully zoomed out view, I don't really want to see any rivers at all unless it really is massive. The
  thickness of the river should, at most times, represent the true thickness in real life. Try to mimic it best from what we
  have with the earth terrain map"; the sea: "Weird ass curved line doesn't look real at all [...] so many weird looking
  trenches"; "I don't really want this project to go on for too much longer", then, of a shorter plan: "forget about the
  shorter plan, add in the steps of the sea and the rivers".
- 30 and 31 December 2026, before the start (D4039). On working together: "I want you to generate the entire planet map,
  with the planned thing, and I will tell you everything I find wrong with it, and you keep on improving the generation
  [...] not only with the entire map, but also smaller and smaller regions [...] You show me a landscape, or varients, and
  I choose which ones the best, or i just say what can be improved, and we keep doing it, with several of them, until its
  good." On what comes first: "Mostly the planets the software creates, the priority is the planet the software creates."
  Of the two continents on the PDF's page 7: "I prefer the right". On real shapes: "Yes it would bother me if I saw famous
  shapes, especially in the zoomed out more. Not so much though when highly zoomed in. But if I saw a famous mountain in my
  world like mount fuji just there in my world when zoomed in, that would also be bad". "yes, internet is fine." On the
  colours: "forget about the satellite colours, lets just stick to what we already planned out". On the library's size:
  "ok increase it to whatever you best see fit". On the time to make a map: "don't worry about how long it takes for now
  [...] And then we can do performance later?" (answered: yes, the time written down at each step). 31 December: "Ok begin".

So the area is the Map Studio and the making of a map's ground itself: heights, sculpting, rivers, seas, the planet
maker, whatever map it is for. **The terrain view comes first; the satellite view is not worked on** (the user, 22
December).

## What is yours

`src/ui/components/PlanetStudio.tsx`, `RiverPanel.tsx`, `SeaLevelDialog.tsx`, `PrepareHeights.tsx`,
`BrushTip.tsx`, `SmartBrush.tsx`, `Features.tsx`; `src/ui/planet-*.ts`, `sculpt-brush.ts`, `smart-*.ts`; in
`src/terrain/`: `sculpt*.ts`, `river*.ts`, `planet*.ts`, `sea-level.ts`, `stroke-edit.ts`;
`src/render-engine/smart-brush.ts`, `follow-*.ts`, `stroke.ts`; `src/planet/` (the engine: only as the user asks, by
`CLAUDE.md`'s planet rules); `test/planet*` (but `planet-photos`: the solar system's), `sculpt`, `river*`, `rivers`,
`sea-level`, `smart-brush`, `follow-land`, `stroke*`.

New files of the area are yours too: name them so that it shows. So far: `docs/research/map-studio/`. Planned
(D4000): `src/terrain/mapcolour*.ts`, `scripts/build-mapcolour-earth.ts`, `test/mapcolour*`,
`data/terrain/earth-mapcolour-*`. The city lights (D4032 to D4034): `src/domain/city-lights.ts`, `src/terrain/settle.ts`,
`settle-worker.ts`, `src/ui/globe-lights.ts`, `src/ui/components/GlobeLights.tsx`, `src/globe3d/towns.ts`,
`test/city-lights.test.ts`, `e2e/city-lights.e2e.ts` (in the Globe's files a few lines, marked D4033 to D4035). Land from
the real Earth (D4040 to D4043): `src/planet/real-land/`, `src/ui/real-land.ts`, `src/world-model/hand-land.ts`,
`src/ui/components/HandLand.tsx`, `test/real-land.test.ts` (elsewhere a few lines each, marked D4040); its ranges (D4045):
`test/real-land-ranges.test.ts` (in `src/ui/planet-relief.ts` a few lines, marked D4045).

## Neighbours

- **The Earth**: making terrain is yours; the Earth's own ground (its heights, photographs and detail as shipped)
  and how terrain is drawn (`terrain-gl.ts`, `look.ts`) are the Earth area's. The two meet there: take in the joined
  copy before touching the drawing, and keep the change small.
  The satellite colours (D4000) were given to this area and start on the Earth map: the rule and its data are this
  area's new files; in the Earth's files and the shared ones only the few lines the plan lists.
- **Flat maps and city maps** are another area, though made in the same studio; a region map's ground
  (`flat-ground.ts`) is theirs.
- The gallery of new maps (`MapGallery.tsx`) and the studio's page (`shell/`) are shared.
- **Globe**: shows invented planets on the sphere.
- **A wish of Globe view (26 December, from the last look over the globe)**: a small world without air made by the planet maker (a moon of 1,737 km, also with its
  land in detail) has no craters and no mountains: two flat greys with soft shores, and from low orbit a smooth beige ball. Beside its planet it is the plainest
  thing on the globe.

## Read first

`docs/PLANET_STUDIO_PLAN.md`, `docs/STUDIOS_PLAN.md`; D97, D98, D169, D218, D220, D235, D433; `CLAUDE.md` on
planets (kept planets never change; a change to the laws is a new version, claimed in `CLAIMS.md`).

## The area's checks

The tests above (the planet tests are the slow ones). Looks in the app: `kit/looks.e2e.ts` when the ground changes.

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`).

- **The test browser in a cloud session** (22 December): `ELECTRON_SKIP_BINARY_DOWNLOAD=1
  PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci --no-audit --no-fund`, then `node scripts/build.mjs`. A test that needs the
  Earth's finer heights or photographs: `MAPMAKER_TILES_ONLINE=1 NODE_USE_ENV_PROXY=1` before `node`. The app opens
  with the projects popup: click `project-new` before filling `project-name`. The map has settled when
  `store.renderer.lastTerrain` stands still (six looks 0.7 s apart).
- **Photographing the Earth's terrain view at the user's map size**, and laying reference maps beside it:
  `docs/research/map-studio/satellite-colours/kit/` (its `README.md`). At zoom z the flat map shows
  0.96 × 1,916 / 360 × 2^z pixels to a degree, both ways.
- **The colour choices today**: the list "Colours" (`PALETTES` in `look.ts`) has eight. "Satellite" draws the
  Earth's photographs unless "Photographs from space" is unticked; then it draws a coarse picture of ten kinds of
  land (D100). The satellite colours of D4000 are a ninth entry, not a change to any of these.
- **Step 1's tools** (D4001): `kit/step1_*` make layer 1 roughly from public data and paint a view in a palette
  outside the app; the palettes are `PALETTES` in `kit/step1_paint.py`. Two heavy Python jobs at once run out of
  memory here (15 GB): one at a time. NASA GIBS serves one Blue Marble picture only; the months are at
  `assets.science.nasa.gov`. The snow line cannot be read from the land cover's ice alone. Round two's rule (the one to build from) is `kit/step1b_paint.py`.
  The whole world at once needs every second cell only, or memory runs out.
- **A planet's satellite colours close in** (D4009): its climate becomes a small picture
  (`src/ui/mapcolour-source.ts`), the Earth's close-in routine colours each cell from it
  (`src/terrain/mapcolour-climate.ts`, `mapcolour-close.ts`), `src/ui/mapcolour-sim.ts` hands the pictures to the
  map. Photograph a planet with `kit/planet-close.e2e.ts` (its `README.md`): making a planet with Standard land
  takes 6 minutes here, a view 30 to 140 s to rest (the relief's detail, in any look). The test browser draws by
  software: a redraw of the terrain takes seconds, so nothing about smooth motion can be judged here.
- **Not only the map asks for a planet's pictures** (D4015): each small picture in the Maps list, the plan's and the
  globe's drawing of the map (`terrainFor`) ask for its whole history, 21 at once. A colour rule that runs on the page
  must take hundredths of a second a picture (a table) or go to the workers. `kit/page-held.e2e.ts` shows what holds the page.
- **A test that fails by the clock** (22 December): `test/planet-tectonics.test.ts`, "fast enough for a preview", misses its
  mark now and then when the whole suite runs on a cloud session's four cores; it passes alone. Not mended.
- **Land from the real Earth, the trials' tools** (D4037, D4038): `docs/research/map-studio/land-by-example/kit/` (the `README.md`
  one folder up): a planet's kept land as a square of heights (`planet-heights.mts`), the app's Earth as plain numbers, real
  regions from the Terrain Tiles, the trials' builders (`dress.py`, `dress2.py`), a water test (`rivers.py`), one land laid from
  far to very close (`trialE.py`). A trial picture is drawn by a stand-in for the terrain view (`shade.py`): say so on every one
  shown, the user once took first samples for the final look. Close in, a planet's mountains in the app are one feathery
  pattern (the close-up levels).
- **How land is made and drawn today, looked up for that plan** (29 December; the README's "Looked up for the plan"): close-ups
  never read the relief's heights (the model runs again a tile); after sculpting they are off; a quick planet has cells of 20 km
  and no detail; the Earth's richer relief is kept from planets by one line; the Earth map's close detail comes from the Terrain
  Tiles through the local data service (the Earth area's files).
- **Land from the real Earth, step 1's kit** (D4043): `kit/step1/` there (the README's last part but one). `marks.mts` measures the
  marks in some two minutes: run it before and after every change to the builder. `where.mts` says which real place lies under a
  picture. `app.e2e.ts` photographs the app; a plain view is ready in 1 to 50 s, a planet built in 4 minutes. A build of the same
  planet gives the same pieces every time, so a picture taken before a change can be taken again after it.
- **Land from the real Earth, step 4C's kit** (D4060 to D4065): `kit/step4c/` there (the README's part on it). `coasts.mts` is the
  coasts' test on the Earth's eight regions (6 minutes; the mark moves by three points from run to run: judge on the five
  regions with much coast). A rule of the ranges is tried with `../step4a/build.mts` and `NOSMALL=1 NOISLANDS=1` (4 minutes;
  whole 15). **One range tried less on one line changes every later piece of a planet** (D4063): after the last change
  build and photograph every planet again; build from a copy of the sources. `make-sheet.py` makes the sheet's list from
  the round before's (`captions.json`, `after.html`). In a kept project the land from the real Earth is the relief file
  whose head says `"land"`.
- **Land from the real Earth, step 4B's kit** (D4053 to D4058): `kit/step4b/` there (the README's part on it). `facts.mts` says
  what a planet's history keeps of each line and the strength it gets; `heights.mts` the land above 1,000 to 4,000 m and the
  great pieces; `build.mts` with `TELL=1` what every place of a line asked for and got. **The round before's builder on the
  same planets is the "before"**: a snapshot of its commit (`git archive`), its own `build.mts`, today's measuring tools.
  `sheet.py` there puts the round before's panels (cut from its sheet's pictures) beside today's. The bar for a great
  system (`GREAT_SIZE`, `causes.ts`) says how many great ranges a planet gets: judge it on planets 11, 5 and 7 together.
- **Land from the real Earth, step 4A's kit** (D4045 to D4051): `kit/step4a/` there (the README's part on it). Try a rule in
  Node first (`build.mts`, 4 minutes a planet; `TELL=1` says what each line got), judge it on the Earth with its own plate
  lines (`earth-test.mts`, 2 minutes, a picture a region: the truth, step 1, now) and on step 1's marks with the lines told
  (`../step1/marks.mts lines=`), then look in the app. **A mark can fall on the Earth test for a reason no planet has**: the
  Mediterranean's coasts and the Philippines' great islands lost length to ranges and arcs, while planets 11 and 7 lost none.
- **What decides how built land looks** (D4042): which shapes are forbidden matters more for coasts than how the cuts are
  priced: with all 186 known places forbidden outright the rebuilt coasts fell from 81 to 66 % of the truth's length. Name a new one as lesser (`LESSER`: only
  mirrored or well turned) unless it is known from afar whichever way it lies.
- **The standing-wishes page (`CLAUDE.md`) is at its word limit**: the wish "the satellite view is not worked on" is
  on this page only, until the control room puts it there.
