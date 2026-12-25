# Star maps: decisions (D6000 to D6999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D6000. The rules: `docs/STREAMS.md`.

## D6000 (22 December 2026): the star map with borders is seen as the flat map or in 3D, nothing between

**Why.** The user: "Star systems need to act as 3d. It should either be a 3d view where I can wonder and rotate and move
around it like proper 3d. Or the 2d map like style. The default map for stars around the sun does this right, but not
generated star maps." Looked at in the app, all four kinds: the stars around the Sun and the custom 3D star map already
behave alike. The fault was the "Star map with borders": its "Tilt view" laid the map back like a table top without
perspective, at most 75 degrees, a left drag slid it, and zoomed in there was nothing but table.

**What.**
- **Map | 3D** at the bottom left (in place of "Tilt view"; also the ` key and Ctrl+K). Kept on the computer, map by
  map, no step of Undo. A new map opens flat, as before (in 3D since D6001).
- **3D is the 3D of the stars around the Sun**: perspective from three times the map's reach; left drag turns
  (0.35 degrees a pixel), right or Shift drag moves, middle drag flies, the wheel zooms about the middle, a double-click
  on a star circles it (in Stars it still opens the name), from straight above through level to straight below.
- **A camera** has two more optional numbers: `eye` (how far it stands from what it circles) and `height` (of that
  point over the map). Without them everything is drawn as before: flat maps and kept shots do not change.
- **What lies on the map** (grid, regions, land, borders) is drawn as ever from straight above on three sheets, and
  each sheet is laid in space by the graphics card (`star-depth.ts`; without a card, row by row). Sheets are kept while
  nothing on them changes. **What stands in space** (stars, stalks, routes, places, names) is placed point by point.
  Names of powers and regions stand upright letter by letter along their line, readable from below too. The far stars
  and clouds are a sky all round.
- **Shots**: Map | 3D beside the camera's numbers; keys glide between the two; exported layers still stack to the whole
  picture. "Lay back" and "Stand up" go into and out of 3D. A shot kept with the old tilt plays as it did.
- Areas are drawn by hand on the flat map only (until D6001); every other tool works in 3D (Alt+right-drag turns with any tool).

**Measured** (test browser, no graphics card, so slow all round; 1,916 x 1,118): turning in 3D 190 to 220 ms a frame,
of which some 150 is the three sheets laid by a card that is only imitated there; the flat map moved 136 ms, zoomed 183;
the Sun's 3D map 24 ms. With a real card the laying should cost next to nothing: **not measured, to be asked of the user**.
Its test `e2e/star-map.e2e.ts` 20 of 20 (two steps that failed before this only read old wording: mended), a shot into 3D
exported layer by layer included; 1,645 unit tests.

**Not kept.** The View button of the other maps on this screen as well: two places for one choice, on a bar that has none
of the main bar's buttons.

## D6001 (22 December 2026): a star map opens in 3D; the camera is moved by hand alone

**Why.** The user, asked whether a new map should open flat or in 3D: "the default should be 3d, but it remains as how they
chose it last"; and: "remove the whole tilt and turn thing, the camera should be hand controlled".

**What.**
- **A star map with borders opens in 3D** until Map is chosen for it; then as it was last seen, map by map, on this computer.
  Maps made before open in 3D once too, since nothing was chosen for them. A new shot begins with the view on the screen, as ever.
- **The Tilt and Turn sliders and "Straighten" are gone** from the bottom left: the map is turned by dragging, and Home puts
  it straight. "Heights and stalks for", which stood with them, is in Looks (Depth), where it was already.
- **Areas are drawn by hand in 3D too** (lasso, corner by corner, moving and adding border points), from above and from below:
  with 3D the default, the old "draw it on the flat map" would have met everyone. With such a tool in hand Alt+right-drag
  turns the map, and the line at the bottom says so.

**Checked** in the test browser: `e2e/star-map.e2e.ts` 20 of 20 (opens in 3D, reopens as left, one map flat and one in 3D; areas
drawn from above and from below, only what is inside the line); by hand a shape corner by corner, a border point dragged
(lands where it is dropped) and one added.

**Kept, knowingly** (until D6002): a shot's camera still has its two numbers, Turn and Tilt.

## D6002 (22 December 2026): a star map's shot has no Turn and Tilt boxes either

**Why.** The user, asked whether the two boxes in Shots should go as well: "yep do what you must".

**What.** The Turn and Tilt boxes are gone from a star map's shot: its view is set by hand on the picture (drag turns, right-drag
moves, the wheel zooms, the middle button flies), then stored at a key. Map puts a turned view straight again. The quick moves
(Turn left, Lay back, ...) stay, and the keys' words still say how each view is turned. A shot of the Earth or of another planet
opened on this screen keeps its Turn box: there it is the only way to turn. Shots kept with their numbers play as they did.

## D6003 (22 December 2026): the looks' overhaul planned; nothing built

**Why.** The user: "I also want a big overhaul on the actual appearance of star maps. But first just plan it out. [...]
we see dust and there's great realistic lighting [...] almost completely different looks for the set purpose. Ok but
the big priority here is the aesthetic realistic view - which is a new main view of star maps." (In full on the
area's page.)

**What was found.** Today's ten looks are one drawing in other colours and typefaces: a theme is a set of values over
`BASE` (`themes.ts`), and the photographs of all ten on one map show the same shapes, dots and names. Space is a colour
with a haze that knows nothing of the stars; stars are dots; nothing is lit.

**What is planned** (`docs/research/star-maps/looks/PLAN.md`, the builders' notes in `BUILD.md`):

- A new main view, working name **Deep space**: stars as lights, dust lit by the map's own stars (with shadows), the
  user's nebulae and rifts as real glowing and dark dust, a far sky, a lens and film; the map's lines thin over it.
  The same dust in the flat map and in 3D. The default of new maps.
- Its controls in six short groups (dust, light, stars, far sky, lens, mood), the full list behind as today.
- **Templates as different drawings**: a look chooses the drawing of space, stars, territory, routes and the frame.
  Proposed: Atlas, Antique chart, Command table, Route diagram, Survey chart; Plain White and Bare kept.
- Today's ten stay as "Classic looks", drawn exactly as now.
- Steps, each a sub-session after the user's go: groundwork; Deep space on the flat map; its controls and the
  regions; 3D; shots, exports, posters; then the other templates one by one.

**What was measured.**

- The design pictures were worked out in numpy by the arithmetic a graphics card would do, on a map made in the app
  (120 stars, three powers, a route, a nebula) with the app's own borders and names laid over: the flat map, a
  close-up, 3D, six settings. The copy in the repository gives the same picture (largest difference 1 of 255).
- The stars' light as an ordinary layer, laid over space, gives the same picture exactly (difference 0): the export's
  layers can be kept.
- The app's 3D camera, found from where it drew the stars, is a true camera (misses of 0.000 points).
- A kept map in the default look stores no theme (`storedLook`), and `createStarMap` writes no look: changing
  `DEFAULT_THEME` would change every such map. The plan writes the new theme into new maps instead.

**Tried and not kept** (in the trial). Dust as flowing marble (two strong bends of the noise): reads as paint, not
cloud. A thick layer of dust in 3D with the same dust at every height: smears into curtains seen from the side; a thin
wavy layer does not. A nebula as a filled outline: looks pasted on; it must thin out raggedly.

**Not known.** Speed on a real graphics card (the test browser has none); the cost of the dust in 3D; maps of
thousands of stars. The four template sketches are drawn by script, not by the app.

## D6004 (22 December 2026): the looks' overhaul, step L1: a look chooses its drawings; the ten classic looks pinned

**Why.** The overhaul (D6003) adds looks that are different drawings. Until now a look was one drawing with other
values. This step makes the room and changes nothing that is seen.

**What.**
- **Five choosers**, ordinary settings of a look (`fields.ts`, `DRAWINGS`): `space.kind` plain, `stars.kind` dots,
  `territory.kind` glow, `routes.kind` lines, `frame.kind` none. Each has today's drawing as its only value; `BASE`
  holds them, so all ten shipped themes do. `Look.kind(part)` answers, and a look that names none (a theme from
  before) gets today's drawing.
- **Asked where each drawing starts**, as a `switch` whose only case is today's drawing, moved whole into a routine
  of its own: space in `StarMapRenderer.drawSpace` (flat and 3D), stars in `drawStars` (now `drawStarDots`),
  territory in `StarBorderPainter.drawFills` and `drawLines` (`fillsGlow`, `linesGlow`; the moving ones go through
  them), routes in `drawRoutes` (`drawRouteLines`), the frame in a new `drawFrame`, called just before the
  furniture in the `legend` pass (it draws nothing yet).
- **A chooser with a single value is not shown** (`fieldOffered`): not in the Style panel, not in a shot's list.
- **A theme has a family**: the ten are `classic`; a theme of the user's own has none. `galleryGroups` lists
  templates first, then "Classic looks", then "Your themes"; with no template it is one list without headings.
- **New maps**: `NEW_MAP_THEME` beside `DEFAULT_THEME` (still `deep-field`). `createStarMap` writes
  `newMapLook()` into the new map: nothing while the two are the same, else the theme's name. `DEFAULT_THEME` is
  marked never to change. `createStarMap` also takes a `theme` (used by the test).
**Chosen where the notes were silent.** The territory's chooser is for the whole map, not for one power (two
drawings of territory side by side would not meet at a border); the frame belongs to the `legend` pass; the pin
is a file of values, not a stored picture (typefaces differ between computers, values do not).
**Measured.**
- **The pin**: `test/star-look-classic.json`, taken from the code before any change: every value of the ten
  themes (170 each), their kinds of star and of route, their palette. `test/star-look-drawings.test.ts` fails if
  a pinned value changes or goes; a new setting may be added.
- **Pictures, before and after**, in the test browser at 1,916 × 1,118: one map (three powers, two routes, a
  nebula, a rift) in each of the ten looks on the flat map, and Deep Field, Old Chart and Command Display in 3D;
  each both drawn through the renderer and photographed from the screen (26 pictures). **Largest difference: 0**
  (no point differs). Two takes of the old code also differ by 0, once ids are fixed: a region's clouds are
  arranged by its id, and with chance ids two takes differed in 45,000 points. The sheet:
  `docs/research/star-maps/looks/L1-classic-before-after.jpg`; the tools: `trial/before-after.e2e.ts.txt`,
  `trial/compare.py`.
- Type check clean; `npm test` 1,803 of 1,803; build; `e2e/star-map.e2e.ts` 20 of 20 steps (with two new checks:
  no chooser shown, no heading in the gallery).
**Changed in an older test.** `test/star-look.test.ts` asked every list setting for two choices; a chooser may now
hold one. Shared file touched: `src/domain/commands.ts` (three lines in `createStarMap`).

## D6005 (22 December 2026): the looks' overhaul, step L2: "Deep space" on the flat map

**Why.** The plan's main view (D6003): space drawn by light, in the app. **What a user sees**: the template "Deep
space", first in the gallery under "Templates"; on the flat map the far sky behind dust, dust lit by the map's own
stars with shadows, drawn nebulae and rifts as real dust, stars as lights, borders as thin lines of light.
**What.**
- **Where it lives**: `src/render-engine/star-space.ts` (the pipeline, WebGL2, float pictures),
  `star-space-shaders.ts` (its programs), `src/star-look/space-math.ts` (the sums, tested in Node),
  `space-fields.ts` (the settings, their values, the stand-in). `StarMapRenderer` asks it once a frame for four
  layers and lays them in the passes `background`, `nebula`, `starGlow`, `stars`.
- **Kept pictures**: the dust map (map coordinates, a margin round the view; made anew when the zoom, a dust
  setting or a region changes, or the view leaves it), the light map (half size; made anew with a light setting or
  a star), the four layers (kept while nothing changes, so every pass of a frame and an export reuse them).
  Lens, mood and mix settings remake only the last step.
- **Noise is worked out in the program, not read from a baked picture**: whole-number hashes (PCG), each place
  split into whole cells and a fraction, so far-in zooms stay exact and every machine gives the same lots. No
  sine, no clock, no `Math.random` (a test reads the sources for them).
- **Settings**: 72, each with label, hint and range, on three new pages (Dust, Light on the dust, Lens and film)
  and in Background and Stars; shown only for Deep space. Choosers: `space.kind: deep`, `stars.kind: lights`,
  `territory.kind: light` (with `territory.core`).
- **Quality**: `space.quality` automatic, fine, medium, coarse, off. Half size while the view moves, a fine frame
  at rest; "automatic" steps down by measured frame time, at its lowest it slides the kept picture while moving.
  The readout: the test hook `starSpace()` (ms, size, step, the map's usual light).
- **Where it cannot be drawn** (no WebGL2 or float pictures, the card lost, quality off, and for now 3D, shots,
  exports, posters and small pictures): plain space and dots stand in (`deepStandIn`); the picture comes back.
**Chosen where the notes were silent.**
- **Star light is balanced to the map** (`light.even`, `light.level`) with a soft limit (`light.most`): the trial's
  numbers fit its map of faint stars; the real stars round the Sun throw four times the light and washed the dust
  out white. The trial map sits under the level and is not changed by it.
- A star's light ends at 40 light-years (`light.reach`; the notes said about 25: too dark between far stars).
- Rifts are thicker (2.5) and thick dust gives back less light, so a rift is dark also among bright stars.
- The far sky slides 0.3 as fast as the map, exactly as the classic dust does.
**Measured** (test browser, imitated card).
- Classic looks before and after, 26 pictures at 1,916 × 1,118: **largest difference 0**. The pin is green.
- Layers stacked against the full picture: largest difference 3 of 255 (rounding of 8-bit layers), mean 0.03.
- Dust moved 90 points with the map: mean difference 0.6 against 17 unmoved. Four times closer the dust holds as
  much fine detail (0.70 against 0.74); the far sky the same (0.66, 0.66). Drawn twice: the same point for point.
- A fine frame at rest, 1,274 × 970: 4 to 8 seconds here (no real card); the user's computer is not measured.
- Type check clean; `npm test` 1,887 of 1,887 (on the joined state); build; `e2e/star-space.e2e.ts` 4 of 4; `e2e/star-map.e2e.ts` 20 of 20.
**Where the look falls short of the design** (pictures `looks/L2-*.jpg`): the dust is greyer, dimmer on the whole map and a little softer,
with fewer crisp combed threads; 64 times closer than the whole map it is a smooth haze (its finest detail is too
faint); a rift reads as darker cloud, not as a marked gap; a region's name can sit under star names.
**Tried and not kept.** A limit on the light alone (no balance): the real-stars map stayed white at any limit that
left the trial map as designed.
**Shared files touched**: `map-renderer.ts` (one option), `main.tsx` (three test hooks, one import).

## D6006: Deep space, round 2: the look (22 December)

**Why.** Round 1 drew the design's pipeline, but its pictures fell short: the whole map grey and dim, a flat veil
far in, dense maps white marble, rifts only darker cloud, region names under the stars' light.
**What changed** (the template's values and five new parts; classic looks untouched).
- **Clumps within clumps**: the dust is multiplied by up to 16 layers of equal strength, each half the size of the
  last, down to 9 points on screen, drawn out along the dust's own flow. The clouds' relief follows the dust without
  its clumps (else every clump is embossed: a dimpled skin).
- **A hollow round each star**, wider the brighter it is (`hollowSize`: a faint dwarf 0.2 light-years, the Sun 0.9,
  Sirius 1.9), with a lit rim outside it. Close to a bright star: dark space, the star, the far sky, lit wisps.
- **A rift's dust is kept apart** (the dust map's fourth number): it takes almost no light, hides the far sky and
  dims the glow behind it.
- **Colour**: the star light's far reach is kept (it ends at a floor of 0.0004, not 0.0012; reach 60 light-years:
  the faint orange stars' summed light was cut by 10 to 40 %), and light scattered deep in thick dust reddens.
  The balance of round 1 changes strength only; each star's colour reaches the dust.
- **The film exposes lower where the view is mostly lit dust**, from the picture's own mean (the widest blur halved
  down to one point): the same view gives the same picture.
- **Region names of dust regions** are written in the `labels` pass, above the stars' light.
- Values: star light 1.6 (was 1.2), dust 1.2, clumps 0.36 of size 1.5 light-years.
**Measured** (1,916 by 1,118; pictures `looks/L2b-*.jpg`). Share of dark space and the dust's contrast (light tenth
less dark tenth, of 255): real stars round Sirius 8 times closer 0.31 and 116, 64 times 0.37 and 72 (round 1: a veil,
no dark space); trial map round Khasia 0.07 and 89, 0.24 and 105. A rift among bright stars: 13 against 106 beside it.
Held by `e2e/star-space.e2e.ts` (5 steps) and the new `e2e/star-space-real.e2e.ts`; the marks sit well under these.
Classic looks before and after: largest difference 0. Layers stacked: largest 3 of 255. `npm test` 1,892 of 1,892.
**Where it still falls short of the design**: the clouds are finer-grained and less smoothly billowed than the
design's, with a faint ripple far in; the whole trial map is a little dimmer in the Karaz League; a bright star's
lit rim can show as a thin ring (Rigil Kentaurus).
**Tried and not kept.** Clumps at strength 0.6 down to 2 points: sand. Each clump layer bent by the one before:
a crinkled skin. Relief from the clumped dust: dimples. Hollow of one size for all stars: Sirius sat in fog.
**For L5**: tiles and posters must take the exposure from the whole picture's mean, not each tile's.

## D6007: Deep space far in: the same clouds again at an eighth of the size (22 December)

**Why.** Round 2 (D6006) did not pass the parent's look at its pictures: 2.3, 8 and 64 times closer the dust was a
rippled, scaly texture (lumps of full strength down to 9 points, embossed), and a star sat in a black hollow with a
ring. Round 1 had the opposite fault: a haze. The plan's pictures never went closer than 2.3 times, so the builders
had nothing to build to. A design matter: settled in pictures first, as the plan was.
**What a user sees.** Far in, clouds with dark gaps, heaps and combed threads, as rich as the whole-map view, at
every zoom; nothing changes in the whole-map view or the plan's close-up.
**The rule** (`looks/trial/far.py`; pictures `looks/design-far.jpg`; the sums in BUILD.md, "Far in"). The design's
dust is multiplied by smaller copies of itself: each generation an eighth the size of the last, thinning the dust
where it has gaps and heaping it where it has banks, and coming in as its clouds grow large on the picture (from a
quarter to four fifths of the size the first generation has on the whole-map view). The relief is taken from the
whole dust. No hollow round a star: the light's own sum leaves little light right beside it.
**Checked** (the trial; 1,274 by 970; round Khasia and round Gleisralon). Share of clear space (dust under 0.08):
whole map 0.54 (unchanged), 2.3 times closer 0.32, 4 times 0.14, 8 times 0.40 and 0.72, 64 times 0.59 and 0.62; the
design's dust alone 64 times closer: 0.00 (haze). The trial's copy in the repository gives the judged pictures
exactly (largest difference 0). Looked at by the parent: 3, 4, 5.6, 8, 16 and 64 times closer.
**Tried and not kept** (`looks/design-far-not-kept.jpg`). Heaps with gaps at every size above 200 points, each
bent by the size above, with stretched threads: pulled taffy and stripes. A hollow blown clear round each star, with
a ragged edge: black rings. A smaller clear space round the star close in: the picture burns out. Fewer layers for
a generation still small on the picture: kept, though hardly seen (it keeps grain finer than two points out).
**Not known.** How the rule looks on the map of real stars (many bright stars close together), on nebulae and rifts
far in, and what it costs on a real graphics card: the builder's pictures of round 3 must show the first two.

## D6008: Deep space, round 3: far in, the same clouds again; no hollow round a star (22 December)

**Why.** Round 2's dust far in was a ripple of scales (D6007 says why and gives the recipe); a star sat in a black hole.
**What a user sees.** Zoomed in, a Deep space map shows clouds with dark gaps, soft heaps and combed threads at every
zoom, in nebulae and rifts too; stars sit before a lit cloud or before clear space. The whole-map views are as before.
**Built.** The dust program runs once for the map's own dust and once more for each smaller generation (an eighth
the size each time, own place and lots, the design's banks, the look's bend, threads and knots, layers by its size on
the picture); each multiplies all dust and glow drawn before it: the look's, the rifts', the nebulae's. The relief is
taken from the whole dust. `dust.clumps` and `dust.clumpSize` are gone (a kept look that names them opens: unknown
settings are dropped on reading; tested). `light.hollow` is 0 in the template; its three settings stay.
**Settings** (page Dust, group "Closer in"; the dust map is remade when one changes): clouds within the clouds 1, how
much smaller each time 8, dust left in the gaps 0.12, thickest heaps 5, begin at 53 points and full at 170.
**The zoom.** First build: when the view came to rest a generation switched in at once (mean jump 24 of 255; round
2: 5.7). So the generations whose weight can change while a dust map is stretched (up to four) are kept apart in a
picture of their own and counted in at the weights of the zoom as it is; a view at rest is the recipe exactly.
Jump now 2.5 to 4.6 (round 2: 3.2 to 6.9, the same five zooms).
**Measured** (1,916 by 1,118, fine; pictures `looks/L2c-*.jpg`, the design's from `trial/far.py`).
- Grain (mean difference between the lightness and the same blurred by two points, no film grain, no far sky, of
  255): the design 0.90 and 1.11 (Khasia 8 and 64 times closer), 0.63 and 1.04 (Gleisralon); the app 1.01 and 0.52,
  0.84 and 0.70; real stars round Sirius 1.02 and 0.53, round the Sun 1.08 and 0.37; round 2 gave 1.90 and 1.92. The
  worst against the design: a third coarser (Gleisralon 8 times closer, where the app has more lit cloud in view).
- Held by the tests (medium quality): grain under 1.2 and 1.48 (the design's and a third), dark space, contrast, no
  hole round the star (lightness within 30 points against 60 to 120: Khasia 37 against 65, Sirius 45 against 72, the
  Sun 26 against 46), dust slid 90 points far in (0.8 against 25 not moved), the zoom's jump (3.4, limit 8).
- The real stars without hollows are not grey-white: the whole view is as round 2's; the light's balance is unchanged.
- Classic looks before and after (13 pictures): largest difference 0. Layers stacked: largest 3 of 255, as before.
- `npm test` 1,964 of 1,964; `e2e/star-map.e2e.ts` 20 of 20; `e2e/star-space.e2e.ts` 5 of 5; the real stars' 1 of 1.
- Time in the test browser (it imitates the graphics card), before and after. Dust remade, fine: 6.2 to 8.2 s (8
  times closer, 2 generations), 6.7 to 9.8 s (64 times, 3), 6.6 to 11.8 s (the farthest zoom, some 2,900 times closer:
  5 generations). A resting fine frame with the dust in hand: 1.3 to 1.6 s, unchanged. "Automatic" (it settles on
  half size): dust 1.5 to 2.1 s, 1.6 to 2.7 s, 1.7 to 2.8 s; a resting frame 0.5 to 0.6 s. **On a real graphics card:
  not measured, cannot be here.**
**Where it falls short of the design.** The app's lot differs, so a star stands in clear space more often than in its
own bright cloud; the warm banks 8 times closer have darker, crisper creases than the design's paler billows; a
generation that is counted in while the zoom moves has its relief only roughly until the view rests.
**Tried and not kept.** Multiplying each generation straight into the dust map alone (the first build): the jump above.
**Faults found.** `test/star-space.test.ts` and `e2e/star-space.e2e.ts` counted one template and failed once the
Atlas (D6009) came in: they now ask only that Deep space is the first. This session's first push after taking in the
branch went out with that test failing (mended two commits later).

## D6009: the template "Atlas": the first that is another drawing, not other colours (22 December)

**Why.** Templates are to be other drawings for a set purpose. The Atlas's: who holds what, read at a glance.
**What.** A template `atlas-plate`, shown as "Atlas", second in the gallery after Deep space. The classic `atlas` keeps
its id and every value and is shown as "Atlas (classic)". Four new drawings, each offered in its part's chooser and
mixable with the others:
- **Paper** (`space.kind: paper`): the classic background colour with a faint tooth (whole-number hashes; it stays
  still when the map slides, as paper does).
- **Flat tints** (`territory.kind: flat`): the classic fill at a light strength, a deeper band inside the border
  (strength, width, softness; each settable for one power), the classic line thin and dark. Moving borders, contested
  space, enclaves and a power's own settings are the classic routines', so they all work.
- **Map signs** (`stars.kind: signs`): a capital a boxed square, a major star a dot in a ring, others a dot in three
  sizes by brightness; no glow. A star's own colour is the sign's ink, its own size scales the sign; glow and spikes
  mean nothing here. Rings for held stars are off (the tint says who holds). Stalks and heights in 3D are drawn.
- **Atlas frame** (`frame.kind: atlas`): two fine lines, letters across and numbers down. The index squares belong to
  the map (their size follows the map's radius, never the zoom), their hairlines lie under the tints; turned, tilted
  or in 3D the letters stand on the map's edge. Title, key and scale are paper panels inside the frame; the key
  lists the powers and the signs in use. Nothing is written that the user did not write.
- Names: powers in spaced capitals under the star names; capitals in capitals, major stars bolder. Regions: dashed
  outline, faintest tint, italic name. 26 new settings; five are general switches, off in every other look.
**Round 2, after the parent's look at the pictures.** *A power's name reads whole on a crowded map*: lesser star names
keep clear of it as in the classic looks; the names of capitals and major stars look for a place clear of it and
cross it only when there is none, and then the power's letters give way to the star name's letters alone; the name's
tone is stronger (`L6-real-stars.jpg`, before | after: all four names whole on the real stars). *A shot's date keeps
clear of the frame and its panels* (`clearOf`, `keepClear`; only where a look has a frame; a hook each in the shared
`src/presentation/sequence.ts` and `export-driver.ts`). A film's first and middle frame looked at: right.
**Measured.** The ten classic looks and Deep space, flat and 3D, before and after in the app at 1,916 × 1,118 (30
pictures), in both rounds: largest difference 0. Layers stacked against the full picture: flat largest 3 of 255, 3D
largest 23 (mean 0.08). A border in motion draws day by day. Each of the 26 settings changes the picture. `npm test`
2,004 of 2,004 at the join; `e2e/star-atlas.e2e.ts` 8 of 8, `e2e/star-map.e2e.ts` 20 of 20.
**Faults found.** The key drawn alone as an export layer did not list the powers (any look): mended. The projects
list's timed small picture is never made for a star map, only the one at closing (`thumbnail.ts`, not this area's):
not mended.
**Tried and not kept.** A coarser paper tile (wallpaper); ragged region edges (fought the dashed line); the key bottom
left (under the app's buttons); large names for capitals.
**Falls short.** In 3D on a crowded map the stalks crowd the plate. On screen the app's own buttons cover the frame's
bottom corners (not in shots or posters). A major star standing on a power's name may have its name a line away.
Pictures: `looks/L6-*.jpg`. The builder's own notes: `looks/L6-notes.md`.

## D6010: Deep space in 3D, designed in pictures: the flat map's own dust standing in space (22 December)

**Why.** A star map opens in 3D (D6001), so 3D is the first picture of Deep space a user sees, and the plan's 3D
picture (`design-3d.jpg`) was a coarse, blurred trial: too weak a target to build to. Designed afresh by the parent
session before L4 starts; nothing built.
**What a user will see.** The same clouds as on the flat map, lit the same way, standing in space as a thin sheet of
dust that waves gently up and down. From above it is the flat map's picture; from low down a thin luminous band
with dark lanes; close in, banks of dust with stars before and behind them. Stars stand at their true heights; one
behind dust is dimmer and redder.
**The rule** (`looks/trial/deep2.py`, picture `looks/design-3d-sharp.jpg`, BUILD.md part 4). Each place of the ground
shows what the flat map shows there: the dust's own light `A` (the galaxy's and the stars', shadows and relief
included), how much it hides `tau`, the nebulae's glow. The layer's middle waves by some five light-years
(`12 · fbm(place / 50)`), thick dust stands a little higher (`0.5 ·` the dust smoothed over 0.35 light-years, less its
mean), and it is a bell curve 0.12 to 0.33 light-years wide. It is cut into 7 slices from −2 to +2 widths, weighted by
the bell curve; every ray meets each slice exactly; a slice hides `tau · weight / |the ray's fall|` (the fall not under
0.16) and gives `A / (1 − e^−tau)` times what it hides, so that from straight above the slices give the flat map's
picture exactly. The dust thins out from 1.2 to 1.6 of the map's radius. A star is dimmed by the dust on the
camera's ray to it. Far sky, lens, film and exposure as on the flat map; the map's lines lie over the dust.
**Checked in the trial.** The repository's `deep2.py` reproduces the judged picture point for point (largest
difference 0). Looked at by eye: the app's own 3D camera with the map's lines laid over; a low camera (tilted 76
degrees); a near camera (31 points to a light-year).
**Tried and not kept.** A layer a light-year thick in 14 slices with the same dust at every height: streaks (one
pattern seen at many heights slides apart). The light from a block of values in space, by each star's true height:
dimmer, and another picture than the flat map's. Relief of 1.5: the banks read as sand dunes.
**Not known.** Close in the trial is too coarse (its ground grid is 0.075 light-years), so how fine the dust looks
at 30 points to a light-year and more is not shown; where rays graze the layer the trial shows faint terraces that a
build must not have; whether it stays calm while the camera turns; the cost on a real graphics card.

## D6011: the template "Antique chart", and the templates' table (22 December)

**Why.** The second template that is another drawing: a chart from inside the story, drawn by hand and engraved. And
the next templates must not have to edit the renderer or the screen: from here on those two files are the Deep space
track's (3D is built in them, beside the next template).
**What** (sub-session L7; its notes: `looks/L7-notes.md`; pictures `looks/L7-*.jpg`). A template `antique-chart`,
third in the gallery after the Atlas. `old-chart` keeps its id and every value.
- **Parchment** (`space.kind: parchment`): the classic background colour, mottled, darker towards a wandering edge, a
  few stains with a tide mark, fold lines, the paper's tooth. Whole-number hashes; it is the sheet's, so it stays
  still as the map slides and is the same in a window and on a poster.
- **Washes** (`territory.kind: wash`): a thin tint, a band that fades inwards from the border as a loaded brush
  leaves it, pigment pooled at the edge and settled unevenly; the border one thin ink line (an optional second).
  Moving borders, contested space, enclaves and a power's own settings are the classic routines'.
- **Engraved stars** (`stars.kind: engraved`): four points (two sizes; the faintest dots), six for a major star,
  eight in a ring for a capital. A star's own colour, size and symbol mean what they mean for map signs.
- **Chart frame** (`frame.kind: chart`): a heavy and a hair line, a ruler of light-years counted from the map's
  middle that slides with the map, a neat line. The compass as a rose with long lines across the sheet; the map's own
  title and subtitle in a double-lined cartouche; the scale as alternating blocks; the key a framed panel. Nothing is
  written that the user did not write.
- Names: stars italic, capitals upright in capitals (`names.capitalUpright`), powers in spaced capitals under them.
  Routes: the classic lines in ink, dashed. Regions (`regions.style: engraved`): a nebula stippled (dots on a grid of
  light-years, so they stay put), a rift cross-hatched, a hazard hatched, a zone a dashed outline. 33 new settings.
- **The templates' table** (`render-engine/star-templates.ts`, `star-look/frame-room.ts`): grounds, frames, star
  drawings and territory drawings by name. The renderer, `StarMapView.tsx`, `stars.ts` and `star-borders.ts` ask the
  table; none names a drawing any more. How a template adds one: the area's page.
**Measured (the builder's numbers; not run again by the parent).** The twelve other looks, flat and five in 3D, in
the app at 1,916 × 1,118 before and after (34 pictures): largest difference 0. Layers stacked against the full
picture: flat largest 4 of 255 (mean 0.24), 3D largest 28 (mean 0.29): rounding where the translucent parchment is
laid on as a layer of its own; no part is missing. Each of the 33 settings changes the picture. `npm test` 2,046 of
2,046; type check and build pass; `e2e/star-antique.e2e.ts` 8 of 8, `star-atlas` 8 of 8, `star-map` 20 of 20.
**Looked at by the parent.** All eight pictures, and the parent's own run of the app (the plan's map, flat and in
3D): it reads as a chart from inside the story and is far from the Old Chart; on the crowded real stars' map every
power's name reads whole; the poster's corner at full size is the standard for the templates to come.
**Fault found.** `e2e/star-atlas.e2e.ts` failed before this step too (layers largest 4, mark 3): mended in the test.
**Tried and not kept.** One "ink" setting for the whole chart (each part's own colour holds it). The rose bottom left
and the key bottom right (under the app's buttons). A strongly wandering edge (dark clouds in the corners).
**Falls short.** Stars and names are smaller than the sketch's, most of all closer in. A capital's name can lie
across its power's name. In 3D the ruler has no ticks and the rose's long lines lie over the sky, not on the map's
plane. The pigment's pattern slides with the map but does not grow with the zoom. Washes are evenly pale inside.

## D6012: Deep space adjusted in depth: moods, a short list, every setting, one region and one star (22 December)

**Why.** The user: "the deep space looks good in the pictures but … I want to be able to fully customise it in depth."
**What** (sub-session L3; its notes: `looks/L3-notes.md`; pictures `looks/L3-*.jpg`, remade with
`trial/capture-l3.e2e.ts.txt`).
- **A first page "Deep space"** in the look's panel, shown while the look draws it: six **moods** as small true
  pictures of the user's own whole map (Natural, Cold, Warm, Clear, Heavy, Dawn), then **the short list** (16 sliders
  in five groups, and "Another arrangement"), then links to the full pages (Dust, Light, Lens and film).
- **A mood** writes its settings in one step (one Undo) and takes every other mood's back; Natural is the look as it
  was. Each can be adjusted afterwards (`star-look/space-moods.ts`). A mood leaves cloud size, arrangement, the
  stars' brightness, exposure and quality alone.
- **Every setting** (88) gone through: a plain label, a hint that says what is seen, ranges whose ends draw a sound
  picture (exposure now starts at 0.4: at 0.2 three quarters of the picture were black).
- **One region by itself** ("Its cloud in Deep space"): strength, raggedness, how much it glows, how much it hides,
  another arrangement; its colour as before. **One star by itself**: its own colour, size, glow and spikes reach its
  light and its light on the dust; new: "Its light on the dust".
- **New in the look**: "Glow from one side" (far sky) and "Stronger towards that side" (the galaxy's light on the
  dust), both 0 by default; Dawn uses them. The cloud size's range is 2 to 400 light-years.
- **Cloud size suits the map**: choosing the template in the gallery sets it to 24 light-years at a radius of 50, in
  proportion, in the same Undo step; a map that already has the look keeps its number.
- **Answers at once**: a value tried by hand is drawn coarsely; the fine picture follows 0.3 s after the last
  picture was shown. Dust, light and lens are remade only by their own settings.
- **Small true pictures** of any look of the present map (`ui/star/space-picture.ts`); the gallery uses them.
**Measured (the builder's numbers; not run again by the parent).** Test browser (software drawing, 1,100 × 680):
dragging "How much" dust, a coarse picture 0.42 s, the fine one 1.1 s; "Exposure" 0.23 s and 0.5 s; a mood's small
picture 0.2 s. **A real graphics card was not measured.** Every one of the 88 settings changes the picture between
the ends of its range, and both ends are sound (under 60 % black, mean lightness over 10 of 255, under 2 % burnt).
Before and after, 30 pictures at 1,916 × 1,118 (ten classic looks flat, Deep space flat and close, three in 3D):
largest difference 0. Type check clean, `npm test` 2,058 of 2,058, build passes (at e6d9fd8b); in the app
`star-space-settings` (new) 8 of 8, `star-space` 5 of 5, `star-space-real` 1 of 1, `star-map` 20 of 20.
**Looked at by the parent.** The six moods on both maps (truly different; Dawn the weakest), the panel's first page
and the Dust page, a nebula, a rift and a star set by themselves, the dust at nothing and at most, clouds of 10 and
60 light-years; and the Cold mood in the parent's own run of the app (the plan's map, 1,916 × 1,118).
**Tried and not kept.** Dawn with a strong glow from the side (a flat rose fog that hid the far stars; kept at 0.65).
The fine picture 0.3 s after a value was asked for (on a slow card it cut in between two moves of the hand).
**Falls short.** Dawn's light from one side is a soft wash, not a lit horizon. Clear and Natural are alike in
colour. A nebula at its strongest with its glow at most burns out to white. The star light's reach is not fitted to
a large map, only the cloud size. "Its light on the dust" set for all stars at once shows only with "Hold the bright
back" below 1. Speed on a real card is unknown. Not in it: dust placed by hand (L3b).

## D6013: Deep space in 3D: the flat map's own dust standing in space (22 December; judged 24 December)

**Why.** A star map opens in 3D (D6001), and there a Deep space map showed plain space with dots. Designed in D6010.
**What** (sub-session L4; its notes: `looks/L4-notes.md`; pictures `looks/L4-*.jpg`: `design` beside the design's,
`plan` and `real` seven views of both maps beside the stand-in, `glide`, `turn`, `zoom`, `fly` in motion, `app`;
remade with `trial/capture-l4.e2e.ts.txt`).
- **The flat map's own dust, standing in space**: a thin layer in waves of some five light-years, a little higher
  where it is thick, ending beyond the map. What the flat map shows at a place is worked out by its own programs for
  one to three squares of ground (fine in the middle of the picture, coarser round it), and every line of sight is
  followed through the layer over them. So both views show the same clouds in the same light.
- **Stars** are lights at their true heights; one behind dust is dimmer and redder, never out. The far sky lies all
  round. Lines, names and marks lie over the dust. **Flown through, the dust is mist**: right before the camera it
  thins out, so nothing is cut off with an edge.
- **Coarse while the view moves or a value is tried, fine at rest**; ground not yet made comes a square to a frame.
- **Nine settings** (page Dust, group "In 3D"): "Rise and fall" and "Thick clouds stand higher" at once, seven behind
  "More settings", the table under the map among them (0: none). Quality: Coarse one slice, Medium five, Fine as set
  (seven); Off, no graphics card or no float buffers: the stand-in. The theme chooser's pictures stand in 3D too.
- **Shots, exports and posters still draw the stand-in** until L5. New files: `star-look/space-3d-math.ts`,
  `render-engine/star-space-3d.ts`, `star-space-3d-shaders.ts`, `test/star-space-3d.test.ts`,
  `e2e/star-space-3d.e2e.ts`. Shared file touched: `map-renderer.ts`, the type and comment of `deepSpace` only.
**Measured (the builder's numbers; test browser, software drawing; not run again by the parent).** Straight above, 3D
against flat: mean difference 0.88 of 255, close in 1.13; no jump at either end of the glide. A slow turn changes a
frame by 2.6 as the map opens, 2.4 low down, 4.3 close in (without dust 2.2, 2.5, 3.1). The worst jump of one frame
over its neighbours in 40: turn 0.04, tilt 0.10, glide 0.10, zoom 0.43 (once 2.6: ground made anew late), flying 1.5.
A frame at 1,274 × 970: 2.9 s at rest and 0.7 s moving as the map opens, closer 3.9 and 0.9 s, after a zoom two frames
of 11 to 12 s; the stand-in 0.1 to 0.2 s, the flat map 1.1 and 0.4 s. **No real graphics card was measured.** Graphics
memory 145 MB at rest, 223 close in. The other looks before and after, 54 pictures: largest difference 0. Type check
and build clean; `npm test` 2,168 of 2,168; `star-space-3d` (new) 14 of 14, `star-map` 20 of 20.
**Looked at by the parent** (24 December; all eight sheets beside the design): very good, nothing goes back. As the
map opens and in flight it is the picture promised; the glide from the flat map keeps every cloud in its place.
**Tried and not kept.** The design's slices met one by one (stripes where a line of sight grazes a fold); denser dust
where the layer is seen along a fold (dark outlines; kept as a setting, at 0); the layer's full thickness close in (a
blur); no limit to how much dust dims a star (Sirius was gone behind the dark rift).
**Falls short.** Speed on a real card is unknown (to be asked of the user; if 3D turns badly: Looks › Background ›
"Quality"). Low down the foremost veils are softer and bluer than the design's, and the ground reads as streaks
towards the horizon. The dust is one thin layer: from the side a band, and the nebulae lie flat in it.

## D6014: A shot's date in the look's own hand (22 December; judged 24 December)

**Why.** Found by the parent in the Antique chart's shot and poster (D6011): the date stood on the app's grey plate in
white plain letters, on a chart that is otherwise all of one hand.
**What** (L7's second round; `looks/L7-notes.md`). Where the look's frame is one of the templates' table (Atlas,
chart, any later one), "Show the date" is written in the look's title typeface and ink on the look's own panel
(`dateHand` in `render-engine/star-templates.ts`), with the shot's own detail, place and size, clear of the frame's
panels as before; the grey plate is not drawn there. A date the user gave a style of its own keeps that style. Every
other look keeps the plate. Shared file: `src/presentation/sequence.ts` only (`KeepClear.hand`, the type `DateHand`, a
small branch in `drawOverlays`).
**Measured (the builder's numbers).** Two classic looks in a shot (Deep Field, Old Chart), the build from before L7
against this one: difference 0. Type check and build pass; `npm test` 2,096 of 2,096; `star-antique` 8 of 8.
**Looked at by the parent** (24 December): `looks/L7-shot.jpg` (Antique chart and Atlas, before | after) and
`L7-poster.jpg` (a real exported still): right in both. **Not checked**: a film (its frames go through the same
drawing as the still); the date in 3D.

## D6015: The template "Command table" (24 December)

**Why.** A tactical display for giving orders: the third template that is another drawing. **What.** (L8, two rounds;
notes `looks/L8-notes.md`, pictures `looks/L8-*.jpg`.) Template `command-table`, after the Antique chart; `command`
and `holo-table` untouched; 40 new settings.
- **Display** (`space.kind: screen`): the sketch's blue-black ground, barely lit towards the middle, fine level lines:
  the sheet's, still as the map slides. **Glow** (`screen.glow`, 0 = crisp): wide faint strokes under bright ones, no
  blur filter. **One setting recolours the display** (`screen.hue`, degrees): its light and lines, rings, frame,
  panels, header, date, names and unclaimed blips turn; powers, routes and warnings never.
- **Rings with bearings are the grid's** (`grid.kind: bearings`): every tenth light-year stronger and labelled; a rim
  with ticks every 5°, figures every 30°, 000 where the map's compass points; in 3D all in the map's plane.
- **Hatched zones** (`territory.kind: hatch`): each power's own Pattern settings as fine hatching, a short lit band, a
  bright thin line; ground held of another, or disputed, hatched across in the other's colour. Spacing in points of
  the sheet; moving borders are the classic routines'.
- **Blips** (`stars.kind: blips`): held a solid diamond in the holder's colour, unclaimed a hollow square; capitals
  and major stars in corner brackets; a star's own colour, size and symbol still count.
- **Tags**: names in spaced capitals of the fixed-width face, a held star's name tinted by its holder
  (`names.holderTint`, any look; 0.7 here); under capitals and major stars (`names.data`) the star's own class,
  brightness and height. A power's name is a boxed tag (`territory.nameTag`).
- Routes (`routes.kind: display`) with each leg's length (**in every look a leg that rounds to 0.0 now gets none**);
  range rings dashed; regions (`regions.style: display`), **an unknown kind drawn as a nebula**.
- **Frame** (`frame.kind: display`): corner marks; a header with title and the map's own facts (radius, powers holding
  ground, stars shown, the date unless a shot writes it large: `dateShown`); lit-cornered panels; a ticked scale.
**Measured** (the builder's). Empty ground, sketch | built: outside the rings 3, 11, 14 | 3, 10, 14; inside 3, 11, 14
| 4, 13, 16. The 13 other looks flat and 6 in 3D at 1,916 by 1,118 before and after (38 pictures): largest difference
0 (run before the last three shared lines and before L5 came in). Layers against the full picture: flat largest 4 of
255 (mean 0.05), 3D 30 (0.07). One flat frame, software drawing: Atlas 41 ms, Command Display 22, Command table 56.
`npm test` 2,473 of 2,473; `e2e/star-command` 9 of 9, `star-map` 20, `star-atlas` 8, `star-antique` 8.
**Looked at by the parent** (the builder's pictures beside `sketch-command.jpg`): the template promised, in every
part, flat, in 3D, in a shot and a poster. Round 2 asked for and got: the ground as the sketch (it was three times as
bright, and green), names tinted by holder, one date in a shot, no "0.0 ly", one colour setting. Accepted.
**Shared files touched** (one line each, by the parent's leave): `star-map-renderer.ts` (`starCount`, `dated`,
`dateShown` in the furniture; `holders` to `drawStarNames`), `map-renderer.ts` (`dateShown` on `RenderOptions`),
`export-driver.ts` (`shotFrame` sets it from the date overlay's frames).
**Tried and not kept.** The screen's light as a layer of its own; the blips' glow in the glow layer; a green, well-lit
ground. **Falls short.** The hue setting does not turn the ground nor regions. Closer in a power's tag can lie partly
outside the picture. The hatching does not grow with the zoom. An export's glow layer stays empty. A flat frame costs
a third more than the Atlas's. On screen the view's zoom buttons lie over the key's end while the pointer is over the
map (for L3b).

## D6016: Deep space in every picture that leaves the screen; new star maps start in it (24 December)

**Why.** Shots, exports, posters and small pictures of a Deep space map showed plain space with dots (D6010, D6013).
**What.** (L5; notes `looks/L5-notes.md`, pictures `looks/L5-*.jpg`.) Every picture that leaves the screen is drawn in
Deep space: a shot's frame and film, each layer of an export, a still of any size, the small pictures of maps, shots,
Plan's notes and the projects' list. They share one Deep space of their own, apart from the screen's. Up to 4.2
million points in one go, by the screen's own programs at their finest whatever "Quality" says (but "Off"): the
screen's fine picture, point for point. Larger in tiles of at most 2,048 by 1,024: one coarse pass over the whole
picture gives what must be one for the whole poster (the lens, the stars' light on the dust and their shadows, the
broad relief, a nebula's soft glow); each tile makes its own fine dust on one common net of points and its own fine
stars, so a poster twice as wide is the same picture twice as fine. An export's layers share one Deep space; in a film
every frame is fine and the grain stands. The card lost: one more try with a new card; never two looks in one picture
or film (the export or still stops and says so). Last of all **new star maps start in Deep space** (`NEW_MAP_THEME`);
kept maps are as they were. New file `render-engine/star-space-out.ts`.
**Measured** (the builder's; test browser, software drawing, grain off; the plan's map and the real stars, flat and in
3D). A shot's frame against the screen's fine picture: 0 in all four. Layers stacked against the full picture: mean
0.009 to 0.060 of 255 (largest 4). A poster 4 times as wide made small against the screen, space alone: mean 0.37 to
0.49. Across its seams 0.21 to 0.67, beside 0.31 to 1.06 between rows inside the tiles; 3 of 20 seams a little over
the rows sampled near them. The 13 other looks (screen, shot, stack, poster: 52 pictures) before and after: largest 0.
Type check, build; `npm test` 2,469 of 2,469; `e2e/star-space-out` 9 of 9, `star-map` 20 of 20, the seven other star
browser tests pass. **Times, software drawing only (no real card was measured)**, the stand-in before and Deep space
now: a frame of 1,920 by 1,080 flat 0.09 and 6.2 s, in 3D 0.6 and 10 to 17 s; a poster 8,000 by 4,500 3.3 and 5.9 s,
now 94 and 71 s.
**Looked at by the parent** (24 December, the builder's pictures): screen, shot, stacked layers and poster are one
picture, flat and in 3D; where four tiles meet nothing shows, and the flat poster's dust is finer than the screen's; a
new map opens in Deep space. Accepted, nothing goes back.
**Falls short.** Speed on a real card is unknown (to be asked of the user: a film, a large still). In 3D a poster's
dust is as fine as the screen's, not finer; in a flat poster the stars' light, their shadows and the broad relief are
the coarse pass's. **Falls back** to plain space with dots, in every layer alike: Quality "Off"; no graphics card or
no float buffers; a tile larger than the card's largest picture; a lost card that does not come back.
**Faults found.** Mended: the stars' lights were kept from the picture before when only the shown stars changed. Older
than L5 and in every look: a still drawn in strips differs a little from the picture drawn whole in the map's own
lines. Looked at by the parent (the classic look, 1,916 by 1,604, strips of 500 rows): flat 2 points over 24 of 255;
in 3D one in 3,000, thin traces along border lines, none at the strips' edges; enlarged four times not to be seen.
Left. Two browser tests made sound (`star-space-3d` rests far off first; `star-space`'s stack mark 4).
**Shared files touched.** `export-driver.ts` (in `shotFrame` the option `deepSpace: { moving: false, out: true }`;
`renderer.stars.oneLook = true` in an export, a joined export and a still), `map-renderer.ts` (type and comment of
`deepSpace`), `ui/main.tsx` (the test hook `starSpaceOut()`).

## D6017: The star map screen's top bar gives way step by step in a narrow window (24 December)

**Why.** Passed on by the control room (D12004): under 1,200 wide the bar ran over itself. Measured by the parent on
the plan's map: "+ Map" lay over the date's step button from 1,280 down, the map's list under the date at 1,120, and
at 1,024 the bar's end was cut off; in the Territory tab, whose switch takes 188 points more, sooner still. The
desktop app's smallest window is 1,000 wide.
**What.** The app's own way for a crowded bar (`useRoom`, D687). Nothing in the bar shrinks under its neighbour any
more; what has no room goes in eleven steps, the least needed first: the date's box narrower, the map's name cut,
words left out ("+ Map" to "+", "Change on this date" to "Change", "History Health (3)" to "(3)"), the map's sign, the
project's name (it is in the menus), the steps by change, tighter tabs, the house without its word, the "+" (New map…
is in the menus). The project's name still gives way first, but never to nothing. Files: `src/ui/star/StarPanels.tsx`,
`Territory.tsx` (one word), `star.css`. No shared file is touched.
**Measured** (the parent's scratch test: every control of the bar against every other and against the window's edge,
in the Stars and the Territory tab, at 1,916, 1,520, 1,440, 1,320, 1,280, 1,199, 1,120, 1,060, 1,024 and 1,000 wide).
Before, in the Stars tab: controls over one another at every width from 1,280 down. After: none, in both tabs, at all
ten widths; at 1,916 (the user's) nothing is left out and the bar is as it was. Type check and build clean; `npm test`
2,446 of 2,446 (the full run had one failure, `test/star-bar.test.ts`, which reads the bar's source: its pattern now
allows the tag's new attribute, and run again it passes); `e2e/star-map.e2e.ts` 20 of 20. Picture:
`looks/bar-narrow.jpg`.
**Not checked.** With "History Health" showing in the bar; a project with a very long name; a map list of many maps
with long names (the list is cut at 96 points from the second step on).

## D6018: The template "Route diagram" (24 December)

**Why.** For travel, trade and supply: the routes are the picture's subject. **What.** (L9, two rounds; notes
`looks/L9-notes.md`, pictures `looks/L9-*.jpg`.) Templates `route-diagram` (pale) and `route-diagram-dark`, after the
Command table; every other look untouched; 35 new settings.
- **Lines** (`routes.kind: diagram`): thick, round. Each route in its own colour where the user gave one, else from a
  list of eight (`diagram.c1`…`c8`) **by the order the routes were made**: a route keeps its colour (or by kind:
  `diagram.colours`). **Shared legs run side by side**, the bundle centred on the true path.
- **Stops**: a disc; one capsule across a bundle; larger where routes meet. **Lengths**: each leg's true length in a
  pill on the line; left out where the leg is too short or near a stop (`diagram.pillRoom`). `hops`, `free`, `jump`
  stay true (a jump is round dots); a traveller is a ringed marker, the way ahead faint. `lanes.glow` does nothing
  here.
- **Stars** (`stars.kind: stops`): a star on a route is its stop's disc (ring = its own colour); one on no route a
  small faint dot. **Names** (`names.routes`, `.meetWeight`, `.offLines`): stops named, heavier where routes meet,
  where they cover least of the lines, never on a pill or another stop.
- Powers: flat tints. **Frame** (`frame.kind: diagram`): rounded panels, a thin scale bar. **The key lists the
  routes** with lengths and times (`legend.routeList`, any look). Steady in films: a route drawn on moves nothing
  else.
- **In 3D** (`diagram.depth`: plane | stars) **the template's value is the map's plane**: stops at their stars' feet,
  the flat map's diagram tilted; each star a small dot at its true height on a stalk from its stop (`diagram.stalks`).
  Between the stars (the first round, the plan's word) the real stars' lines stood as a sheaf of steep strokes
  (`L9-3d-both.jpg`).
- **The network's plan is kept** from frame to frame while look, routes, stars and date stand; its layout while the
  view stands. Screen and export each keep their own (the screen measures words some 7 % wider: a pill can differ).
**Measured** (the builder's). All 16 looks flat and in 3D before and after (64 pictures): the 14 others and the
diagram's flat map 0. Layers against the full picture: flat largest 4 of 255, 3D 3. A whole frame, Plain White | Atlas
| diagram, first round → second: the plan's map standing 16–20 | 37–45 | 36–46 → 18–19 | 39–43 | 34–35 ms; moving
49–54 → 48–51; the real stars with 54 routes 84–101 → 34–43. `npm test` 2,513 of 2,513; `e2e/star-diagram` 9 of 9,
`star-map` 20.
**Looked at by the parent**: the builder's pictures beside `sketch-routes.jpg` (flat: the diagram promised, pale and
dark, on both maps; 3D sent back once; accepted), and the first round in the app, chosen by its card: no error.
**Shared files touched**: `star-map-renderer.ts`, three lines (`marks.travel`, `travel` to the names, `byId` to the
key). `trial/before-after.e2e.ts.txt` now reads the looks from `THEMES`.
**Tried and not kept.** Stops' shapes by the lines that have reached them (names jumped in a film); more room for
names (half the pills lost); curved power names; one kept plan for every surface; a shot's date in word spaces (the
parent's mistake: the gaps are `steadyLayout`'s). **Falls short.** While the view moves the diagram costs what the
Atlas does. In 3D a click finds a star where it stands, not at its stop (for L3b); on the real stars few lengths have
room. A traveller's tag can cover a name; in a crowd a stop can lose its name until closer in. No portal rings. More
than eight routes without own colours repeat the list.

## D6019: The template "Survey chart" (24 December)

**Why.** For the stars themselves: where each stands, how bright it truly is, of what class, how high: the
astronomer's sheet, with nobody's borders on it. **What.** (L10; notes `looks/L10-notes.md`, pictures
`looks/L10-*.jpg`.) Templates `survey-chart` (white) and `survey-chart-dark` (dark blue), after the Route diagram; 45
new settings.
- **Stars** (`stars.kind: survey`): a disc sized by true brightness on a curve with two ends and a bend
  (`survey.large`, `.small`, `.bright`, `.dim`, `.bend`), coloured by class (eleven settings: the true colours
  deepened for white paper, lighter on the dark sheet), a thin darker rim. A star's own colour and size still count.
- **Heights** on the flat map: a mark up (above the plane) or down, with a foot, as long as the height; none in the
  plane. In 3D the true stalks take over; the stars singled out carry one (`survey.stalksFor`), the rest none.
- **Names** upright, bold for the brightest; under the name the star's data in plain figures ("G2V · 4.8 · 0 ly").
  **Thinned by zoom alone** (`names.thin`): from afar the brightest and the nearest to the middle (48 with the whole
  map in view), four times as many each time the map is twice as large. A name never covers another star's disc or
  mark (`names.offStars`). Companions of one system are tied by a short thin line.
- **Rings** are L8's (`grid.kind: bearings`) in thin grey, figures in degrees. **Powers hidden** (`territory.shown:
  false`); switched on: thin outlines in the power's colour, a small name. Routes and regions thin and grey.
- **Frame** (`frame.kind: survey`): a title panel with the map's own facts (stars shown, radius; the date where the
  map has one and no shot writes it large); a key in blocks: the classes on the map, sizes with their magnitudes, the
  height marks; a thin ticked scale bar.
- **Words on each other** (`places.clearNames`; on in this chart and the Command table, off in every classic look): a
  ring's figure, a range ring's label, a region's name and a route's length move away from a star's name and data
  line, or are left out. On the Command table: "10 LY" off Khasia's data line, "CUSTOMS ZONE" off "SHIO", "PATROL
  REACH" off "KHAFOXAR", "16.4 LY" off the data line (`L8-shot.jpg`, `L8-whole.jpg` remade).
**Measured** (the builder's). The 16 looks before, flat and in 3D, 64 pictures: largest difference 0 in 62; the
Command table's two flat pictures differ (646 points: the moved labels). A shot's 17 layers stacked against the full
picture: 3 of 255 flat, 3 dark, 4 in 3D. One frame on the real stars: 32 ms flat (Plain White 27), 68 ms in 3D (70).
`npm test` 2,534 of 2,534; `e2e/star-survey` 8 of 8, `star-map` 20, `star-command` 9; `star-atlas`, `star-antique`,
`star-diagram` pass.
**Looked at by the parent** (the builder's pictures beside `sketch-survey.jpg`): the plate promised, white and dark,
on the plan's map and on the real stars (978 discs; the Sun, Sirius, Arcturus, Vega read at once), flat, in 3D, in a
shot, with the powers switched on. Accepted without a second round.
**Shared files touched**: `star-map-renderer.ts`, two lines (`shown` in the furniture; a star's point in the call of
`drawStarGrid` tells whether it has a name of its own). `test/star-command.test.ts` one line.
**Tried and not kept.** Thinning by a fixed magnitude per zoom (cannot suit a map of 120 stars and one of 978); the
key bottom left and the scale bottom right (under the app's buttons); routes' lengths written by default. **Falls
short.** In 3D on the real stars it is crowded, though the great names read. The labels of rings, routes, ranges and
regions keep clear of the names, not of each other (Command table: "10 LY" by "25.0 LY"); in 3D they do not give way.
The projects list's small picture was not looked at (the parent's final check).

## D6020: Dust placed by hand: a region of the kind "Dust cloud"; five small mends (24 December)

**Why.** The user wants Deep space adjustable in depth: a cloud of dust where they want one, and a sky with only the
clouds they drew. **What.** (L3b; notes `looks/L3b-notes.md`, pictures `looks/L3b-*.jpg`.) A fifth kind of region,
**Dust cloud** (`dust`), made with the Region tool as a nebula is (drawn or wrapped round stars). No new tool, panel
or format number.
- **In Deep space** it is the look's own dust: its outline becomes a soft mask, broken up by the dust's noise and
  added to the dust before the light is reckoned: lit, hiding and reddening as all dust, flat, in 3D and in large
  pictures. Its own settings: amount, softness (new, `region.soft`), raggedness, arrangement, a colour of its own as a
  tint. The look's dust at nothing leaves only the drawn clouds; a button on the Deep space page ("Only my own clouds"
  / "The look's dust too") gets there and back.
- **In the other 17 looks** a region in a duller colour (`regions.dust`), with its name and a key row: the classic
  looks a soft cloud, the Atlas fine dots, the Antique chart ink dots thinning outwards, the Command table a dot
  screen, the Survey chart a grey of its own.
- **Five small mends.** (1) The map's zoom buttons move clear of the map's panels and a look's frame (72 views
  checked). (2) `needsBorders` has `starGlow`; the Command table's blips put their glow in the glow layer. (3) Three
  hints said "Style" for "Looks". (4) Route diagram in 3D: a click or a rest on a stop's disc finds its star. (5)
  Where `places.clearNames` is on, labels have an order (route length, range ring's label, region name, last a ring's
  figure), reckoned once a picture; all count only the names the look writes at this zoom (`likelyNamed`).
**Measured** (the builder's). No dust cloud, 18 looks flat and 3D, 72 pictures before and after: the 36 of the map
alone the same point for point but three (Command table flat, 143 points: "10 LY" off "25.0 LY"; both Survey charts
flat, 146 points: one ring figure). A cloud alone changes 7,122 points inside its outline, 0 outside; layers stack
(largest 5 of 255); no seam across tiles. A resting frame 91 to 93 ms without clouds, 104 to 130 with five (software
drawing). `npm test` 2,589 of 2,589; `star-space-clouds` 7 of 7, `star-map` 20, the other star tests pass.
**Looked at by the parent**: the builder's pictures (three clouds with the look's dust at nothing, whole, close, in
3D; nebula, rift and cloud side by side; a cloud in all 18 looks; the buttons before and after): accepted without a
second round. The parent's final check on the joined head (type check, build, `npm test` 2,589 of 2,589,
`star-antique` 8 of 8; in the app a cloud drawn by hand, "Only my own clouds" and back, a still, the map through every
template flat and in 3D): nothing amiss.
**Shared files.** `src/domain/commands.ts` one word; `src/world-model/routes.ts` the kind and its row. Mended besides:
`e2e/star-space.e2e.ts` (failing at its first step since D6016).
**Tried and not kept.** A stronger tint; a mask softened by the cloud's whole size (a thin ribbon fell apart); a finer
reckoning of each name's room. **Falls short / not done.** A cloud round a bright star burns near white at its heart,
close in; with the look's dust on, a drawn cloud is found only by its name; in 3D a cloud's name lies on the floor
under the star names, and the labels' order is not applied there or on a turned map; on the real stars the Survey
chart still writes "Lantern Nebula" under Altair's name (names are placed after regions).
