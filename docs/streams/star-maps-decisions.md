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
