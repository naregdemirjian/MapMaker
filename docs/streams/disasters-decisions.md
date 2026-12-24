# Disasters and effects on a map: decisions (D13000 to D13999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D13000. The rules: `docs/STREAMS.md`.

## D13010: On the globe, in films and exports, and by hand through everything (24 December 2026)

**Why.** The plan's step 6, second half, the overhaul's last: every look right on the globe, in a film, a still and a
poster as on the map, and all of it used as the user would, by hand, with thousands at once.
- **The globe** (by the Globe area's leave; their files touched: `src/ui/globe-map.ts`, `src/ui/globe-state.ts`, small
  lines beside Borders'; `globe-boxes.ts` not). Ours: `src/ui/disaster-globe.ts`. The globe is told when a look runs
  on the screen's clock (`looksUnderWay`); the moment is taken in `playMoment` and is part of the picture's key
  (`looksKey`: also a look tried by pointing and seconds held, which were outside the store); each picture is drawn as
  the working map has it then (`drawnWithLooks`, `asWorkingMap`). Seen: every kind in both looks, missiles in flight,
  attacks of 600 and 1,000 playing, as on the flat map (`c-2`, `c-3`, `c-11`, `c-14`).
- **Two faults found there, the flat map's too**: holes to the photographed Earth between dressed disasters when a
  picture was drawn again (Chrome empties a shown canvas before its first draw, and a copy is no draw: cleared first
  now, `disaster-dress.ts`); looks soft on any picture over 4,096 points a side (the stamps' canvas is capped there and
  was stretched: such a frame is drawn in pieces now, `drawDisasterLooks`; an 8K frame is sharp at its own pixels).
- **Films and exports**: frames of two shots (hours by the film's seconds, sixty days by the dates) made three times
  in different orders are the same to the pixel, in Symbol, Realistic and Rings; the war's film likewise; a still
  export twice is the same file; a shot in the Presentation shows the map's picture (`c-17`). **A poster's joins**:
  Realistic, every kind, 0.08 % of the pixels over 12 of 255 apart. In Symbol an area's hatching was counted from each
  piece's own corner and stepped at every join (1.06 %): counted from the whole picture's corner now (`fields-gl.ts`;
  two lines in the shared `map-renderer.ts` hand it the piece's place): 0.004 %, one drawn whole as before (`c-19`).
- **By hand** (`through.mjs`, `war.mjs`, `launch.mjs`): one of every kind, every condition, missiles, each look by its
  row, all of a kind, 1,000 and 5,000 with the brush, a mixed war through its hours and a year. Found and mended:
  **a condition just placed** showed its name alone: it lives its first days in ten seconds, as a slow disaster does
  (`playCondition`), and gives way when the date is moved. **A missile drawn by hand was never seen** (a line has no
  flight) and a salvo with strikes needed the command: its row says so and launches this one, all or those chosen
  from the date viewed, ending in nothing or in a strike with the look new strikes get (`launchMissiles`; one undo).
  **The tool's look row** was offered for one strike alone: for a brushed attack too (`Fields.tsx`).
- **The long test**: in a new step missiles' looks, one drawn by hand launched, a placed condition (play, panel, name,
  an own look saved and given), a strike taken out, a look changed with the globe open (`__disasterGlobe` counts its
  pictures); "Conditions: a radiation layer" makes its own shot when run alone. The area's 13 steps pass.
- **Measured** (software drawing): the map's whole frame with 1,000 by the brush 40 to 320 ms, with 5,000 55 to
  730, ours within it 35 to 85; the mixed war 130 to 670 (dressed floods and fires), ours 30 to 46. The globe at rest
  17 ms a frame with or without 1,000 strikes; while they play each new picture of the map holds it 2.6 to 3.3 s.
  **Checked**: type check, build, all 2,491 tests (11 new); 53 kept pictures the same to the pixel as before.
- **Left** (no plain cause, or not ours): on the globe signs and names are the picture's, small from far, and its
  ground is darker (asked of the Globe area, our page); a flood's straight sides; the dried land's cost; an eruption's
  shaded side from very near; a play ending at a thing's first moment leaves its name alone; 400 Symbol missiles tint
  where they bunch as they land (see-through strokes add up, `c-18`); "+ Layer" is out of reach at the user's map
  size until the Layers list is opened (not ours). The globe's speed on a real card is not measured: a guess.

## D13009: Missiles' looks, a placed condition's panel and looks, looks of one's own, a strike taken out of an attack (24 December 2026)

**Why.** The plan's step 6, first half: the same row of pictures everywhere. A missile had one drawing and no settings;
a condition from the Conditions tool could not be pressed, had no panel and no name; a look made by hand could not be
kept; one strike of a brushed attack could not be told from the rest.
- **Missiles** (`missile-looks.ts`, `missile-draw.ts`, `MissileLooks.tsx`): Symbol, the usual for a new one (its plain
  path so far, fainter towards its launch, an arrowhead, a ring where it lands) and Realistic (from above: a flash and
  puff at launch, a soft line of smoke that hangs where it was laid, a short flame, a white-hot head that flickers on
  the screen's clock). The row of pictures with "This one / All / Chosen"; head, trail, path, ring, launch; one undo.
  Each its own by lot of its id. Many in flight together are drawn lighter and shorter, so hundreds read as many. One
  kept from before is drawn as before, with an "As before" picture and the one button. A salvo (the command) can name
  its missiles' look and its strikes' look: each strike is then a strike as any other and takes over where its missile
  ends, without a burst of the missile's own.
- **A placed condition** (`condition-looks.ts`, `Conditions.tsx`): pressed on the map it has a panel (name, strength,
  size, over land or sea, delete) and its looks: Outline or Colours, the outline's colour, "Name on the map", for this
  one, all of its type, or those chosen (Ctrl+click). **The usual for a new one is the outline with its name** (the
  plan's table, and by eye: eighty in their colours close up to one bright mat; outlines with names stay apart and say
  what each is). The tool's "Shown as" says so and still offers the colours.
- **"My looks"** (`own-looks.ts`, `OwnLooksRow.tsx`), under the ready-made looks of every disaster, missile and
  condition: "Save this look…" keeps it under a name; a press gives it to this one, all or those chosen; a cross
  deletes it; one undo each. Kept in the Looks area's store as it is: a strike's are their `STRIKE_LOOK`, the rest
  kinds of ours beside it. None of their files changed; what their Library needs to list ours: our page, "Neighbours".
- **A strike taken out** (`takeFromSet`, `Scatter.out`): Alt+click on one of a brushed attack: a strike of its own at
  its place, size and moment, in the set's look and by its own lot; the rest stay one thing, each as it was. One undo.

**Checked** (on snapshots of the commits). Type check, build, all 2,480 tests (5 new: `disaster-step6b`); the
interface's style test caught two corners and two unnamed colours of ours, mended. Kept ones the same to the pixel
against the joined state before: 13 + 20 + 19 + 24 pictures and 4 of kept missiles. The long test's 13 disaster,
condition and route steps by name ("Conditions: a radiation layer" passes its colours and still needs another step's
shot when run alone). `step-6/panels.mjs`: 21 presses as a user makes them, all right. By eye at 1,916 × 1,118, terrain
and map view (`step-6/b-*.jpg`). A frame with 400 missiles in software drawing, from far: Realistic 110 to 150 ms,
Symbol 65 to 160, as before 80 to 130 (one run of the Realistic gave 240 to 340: this machine wavers).
**Not kept.** A Symbol path of one strength (forty were a red mat); smoke as ten pieces (a ruler with joints) and as
see-through strokes of a gradient (190 ms for 400).
**Guesses, faults left.** How light "many" is drawn is a rule by eye. A condition just placed has no strength at that
moment: only its name shows until the date moves on. Missiles' and conditions' own looks are recipes (given, not worn).
In the app a salvo with strikes is made by the command alone (the examples'); by hand a missile is a line set to
"A missile". The Looks page's Library does not list our kinds' looks until their line is in.

## D13008: A drought dries the land by the land, flood water is muddy, an accident is seen from far (24 December 2026)

**Why.** Sent back after step 5's pictures (D13007). A drought seen from above was a flat sand-yellow tint with a soft
round edge growing from its middle: the balloon the user named, back again. 300 floods far out read as 300 new lakes, and
close in their edge showed the blocks of the coarse heights. An accident true to size was a speck from country size
outwards. And the small faults of step 5's report.
- **A drought seen from above is the map's own ground losing its green, place by place** (the `dry` dress in
  `disaster-dress.ts`; `dries`, `dryShare` in `fields.ts`). It has one share of dryness for its whole reach, rising as it
  comes and falling as it leaves; each place turns when that share passes the place's own mark, read from the map
  beneath and the heights: low plains and south slopes first, river valleys, lake shores and high ground last, with a
  ragged lot of each drought's own. So it comes in patches that join and leaves the same thoughtful way; there is no
  wash and no round edge, and not all the land inside is taken. Straw and olive in a mosaic, pale land paler, a thin
  dust veil at its height alone. Kept to the land. Its stages ("an area") follow the share.
- **Flood water is muddy brown-grey with a pale sheen and brown shallows at its margin**; no pull to lake blue far out
  (usual colour `#62625c`): far out a flood is a grey-brown patch with a brown rim. Close in its shore is bent in the
  large by its own lot and frayed twice as far by the finer ground (dressed floods only: `RASTER_WAYS`, `flooded()`).
- **An accident has a floor on what is seen from far**, as the strike has ("Seen from far out"): dead forest, site,
  glow, flash and cloud about 1.7 times the least sizes of before, no brighter. "True size" switches it off as ever.
- **Small faults**: a set spread over days, played before most have begun, plays all of them (those yet to come are
  shown while the play lasts and are gone again after); a volcano at sea glows through its column while it erupts; a
  flood's dot far out is brown.
- **For whom**: every disaster with the Realistic look, those placed on 23 and 24 December too (how a look is drawn is
  not kept). Symbol, conditions as colours and everything kept from before: as they were.

**Checked** (on a snapshot of the commit). Type check, build, all 2,450 tests (4 new). Kept ones the same to the pixel
before and after: 13 + 20 + 19 pictures (`step-1/kept.mjs`, `step-3/same.mjs`, `same-kinds.mjs`) and 24 of a project
saved by the build before (`step-5/kept-project.mjs`). By eye at 1,916 × 1,118, before beside after, terrain and map
view (`overhaul/step-6/a-*.jpg`): a drought alone at 3,000 and 500 km through its life, sixty at 9,000 and 3,000 km;
floods near and far, 300 together; an accident from 3,000 km; a volcano at sea. A frame in software drawing (a graphics
card is far quicker: a guess): sixty droughts far out 170 to 190 ms (90 to 110 before; a new day's sums 310 to 330,
before 150 to 200), at 3,000 km 320 (180); 300 floods 690 (590); 300 accidents 80 playing, 40 at rest.
**Not kept.** A flood's sheen in small blotches (a brown cloud over the water); its shore mended in the spreading itself
(it would move Symbol floods and kept ones); three rounds of the drought's marks by eye before these.
**Guesses, faults left.** Which land dries first is a rough rule by eye, no water balance. A flood's straight sides
still show in places close in: the spreading runs on heights 10 km apart. The dry dress costs about twice the old one
in software drawing. From very near an eruption's shaded side still shows a few flat plates: the cause is in how the
cloud is lit, not plain; left as it is.

## D13007: The Realistic look of every other kind, seen from above (23 December 2026)

**Why.** Step 5 of the plan (D13000, design 8): only a strike had a look seen from above; an earthquake, eruption,
flood, wildfire, impact, drought or accident had its Symbol or clouds of colour.
- **Realistic beside Symbol** for these seven on a round map (a bombardment is placed on flat maps alone: none), from
  straight above, true to size. Sizes, moments, what is left after so many days: `src/domain/disaster-real.ts`.
- **What is sudden plays on the screen's clock** (20 s usual): a quake's fault tears both ways and the ground ripples
  out; an eruption's column bursts up and drifts off as a fan that thins; an impact streaks in, flashes, throws out jets
  of ground; an accident bursts and steams. Clouds are heaps on heaps however near, lit by the size of their heaps, and
  grow new ones as one zooms in, with no jump. The torn fault, ash, lava, crater, burnt land and dead forest stay by the
  dates, for years; the stages say when each has gone.
- **What is slow follows the days**, laid by a shader that reads what the map shows beneath (`disaster-dress.ts`): brown
  water in the low ground and its mud, a burning edge and black land, land that dries and keeps its relief, ash, lava.
  Burnt land, mud and cooled lava pale and green over where they lie, by degrees (`heals`), not patch by patch. Placed or
  played on the working map it lives its days in ten seconds; films and exports follow the dates alone.
- **Settings as the strike's**: each part on, off and how strong, up to three colours, how long it plays and stays,
  larger than life. Only when chosen: smoke, fallout, the zone, its name, aftershocks (new).
- **Many at once**: each its own by lot, the same in every frame of a film; what would lie in the sea is left out;
  floods seen from far are bluer, or they read as rock. From near fires are burning land, not lamps (`SPOT.fire`).
- **A new drought is one area with a soft edge** in every look, from its middle, leaving from its edge (sent back from
  step 4, D12003), its outline one line at any moment (loose loops in 29 of 100 before, in their first month). Seen from
  above it is a point until its land has paled, some five weeks in (`heartShare`; before, nothing was to be seen).
- **A new impact's crater is no lake.** Seen from above it is drawn, the heights left alone; under its Symbol it is cut
  into them as before, but dry where there was land (`dry` on the stamp). Kept droughts and craters stay as they were.
- **Mended on the way**: a brushed set's sizes were matched by their place in the plan (300 eruptions blackened the land;
  a kept set keeps its numbers); a poster in pieces is the same over each join; a lost graphics context draws once more;
  a look goes with its hidden layers and is not pressed there; "Conditions" can be exported alone.

**Checked.** Type check, build, all 2,316 tests (21 new); the disasters' steps of the long test, one new, by name (not
the whole). Kept ones: a project saved by the build before, every kind in every way it could be kept (150 conditions),
opened in both: 24 pictures the same but for one point by one shade (`kept-project.mjs`). By eye at 1,916 × 1,118 in the
terrain view, the map view and on the globe: `overhaul/step-5/`. Our part of a frame in software drawing (a graphics
card is far quicker: a guess): 300 of a kind far out 17 to 151 ms, all kinds 79 to 83, close in up to 327; 1,000 at once
104 to 291 playing, 101 to 210 at rest; a new day of 300 slow ones 0.2 (fires) to 1.9 s (floods).
**Not kept.** Clouds of hard-edged balls or lit in fixed points of the screen; thrown ground as long lumps (a dahlia) or
straight rays; an ash plume as wide by the vent as far off (a rope); a set's flood as a round pool; dried land in gold
(orange when small, gilded highlands: now straw, paler where the land is pale).
**Guesses, faults left.** Colours, lengths and how fast land heals: by eye and rough rules. 1,000 at once miss the mark
of 60 ms in software drawing. A volcano at sea has no glow; no play on the globe (step 6); a fire gets over water under 1.2 km.

## D13006: Faults mended before step 5: the long test, fires at water, a look taken off (22 December 2026)

**Why.** Faults known after steps 1 to 4, asked to be mended first and joined on their own.
- **A look taken off is off everywhere.** `setDisasterLooks(..., { appearance: null })` left the old look in the tags
  of the two conditions only a look has (fallout on the ground, thin smoke). A condition the plan no longer has is now
  kept, hidden and told what its disaster is (`replanDisaster` in `commands.ts`, 3 lines).
- **A Symbol with its name shown says its size once** (`signWords`): "1 Mt · 14 March 2031", not "1 Mt" twice.
- **A fire keeps to its side of open water.** The Earth's base heights are coarse: a strait often stands above the
  sea in them. Fire and lava of the new ways now read the coast and lakes the map itself draws, round their source
  (`src/render-engine/spread-land.ts`, 1,024 points), and cross no water wider than a river (`RIVER_KM` = 1.2). A fire
  before a strong wind also dies out by lot before its grid ends (it had a straight edge there). Fires placed since
  D13005 change so; older ones are drawn as before.
- **A Symbol wildfire shows where it burns now**: a soft bright band in the sign's colour inside its outline, a
  hundredth or two of its spreading time at each place (`FieldSource.dress: 'front'`). "Its area outlined" off
  takes both away. One placed before today shows it once its look is changed.
- **A chosen attack is marked by one line round it** (`setMark`), a ring only where a strike stands alone: the
  rings hid what had been brushed (found while running the long test).
- **The long test** (`e2e/workflows.e2e.ts`): six steps failed on the joined copy since D13001 to D13005 (the sixth:
  "Earthquakes and waves"). Each proves what it did: on a new one with its look where it is about placing and
  editing, on one kept from before (planned with the look of then) where it is about the old drawing. New step:
  "Looks of disasters": a look for one, for all, one undo each; 200 brushed as one thing; a kept one's button; a
  drought coloured on the land and not on the sea.
- The photographs' window gives the map its 1,916 × 1,118 again (`lib.mjs`: 2,582 × 1,558).

**Checked.** Type check, build, all 2,094 tests. In the test browser: the nine disaster steps of the long test
pass, run by name (not the whole test, 45 minutes); its two "Conditions" steps too (the first needs a shot made by an
earlier step, so it fails when run alone, as before). Kept ones and strikes on the build before and after: 41 of
41 pictures the same to the pixel (`kept.mjs` 13, `same.mjs` 20, `same-kinds.mjs` 8: it stopped early, before the
impact; the rest are proved in D13007). By eye: a
30 km fire by the Gulf of Corinth at days 1, 2 and 5; the front and the line round 200 strikes.

**Guesses, faults left.** The width of a river (1.2 km) and of the front were chosen by eye. A strait truly narrower
than that still lets a fire over (Chalkis). A 4K frame of 70,000 strikes' conditions takes 32 s in software drawing
(as then); the same by the new ways takes minutes: no strike can come to be drawn so, but thousands of another
kind brushed and shown as "Conditions" would.

## D13005: Land and sea by each part's nature; things come and go place by place (22 December 2026)

**Why.** Step 4 of the plan (D13000). The user: "placing a massive drought, the effects actually spreads over the
coast and into the sea ... And the animation of stuff like that looks really horrible." Only four kinds were "land
only", a spread's cells were not cut by the coast, and everything grew as a balloon from its middle.
- **Each part lies where its nature puts it** (`natureOf`): what lies on the ground (damage, fire, burnt land,
  drought, flood, fallout, contamination, ash on the ground, shaking) on land, by the coast the map draws; waves at
  sea; what is in the air over both. A new look word `ground: 'nature'`, the usual for new ones ("each part where
  it belongs"; land and sea, land only, sea only still to choose).
- **Place by place** (`ways: 4` on the look and each source; `placeAt`, `waysAt` in `fields.ts`; a third program in
  `fields-gl.ts`): a circle or line lies at its full size; each place has its moment to come (a front, or patches
  all over that join: the drought) and its staying power when the whole leaves (edges and thin places first). A
  plume leaves from its far end.
- **Fire, lava, flood** (`spread-ways.ts`, 256 cells; D103's ways stay for kept ones): read smoothly, cut by the
  map's coast. A fire is a thin bright front with embers, burnt land behind that greens again in patches. A flood
  runs along the lowest ground from its source, loses height on the way by lot, and drains back: no round limit.
- **A Symbol's outline** lies where the thing lies at all (a second number beside the sum): a drought's patches
  from its first weeks. No line along the coast (it drew every shore and island). **Plain, not dashed**: with
  patches and fronts a dashed line read as clutter (by eye; the dashed way stays in the program, off).
- **Many**: each of a brushed set has its own lot; a brushed flood or fire is its own patch (0.45 of its reach), no
  longer one very large area; a brushed sign of a land kind is not shown in the sea. Many large circles are summed
  at half size, the coast cut at full size (a new moment of 300 droughts: 3 s to 1 s in software drawing).
- **Kept ones** (no `ways`) are planned and drawn as before. "Give them the new look", and any change of a look,
  moves one to the new ways, every part planned anew: a kept drought on the sea is mended so. Flat maps: none of it.
  Shared files: `map-renderer.ts` (16 lines where conditions are drawn), `commands.ts` (1). Heights are only read.

**Checked** (test browser, Earth, 1,916 × 1,118, software drawing; pictures and scripts in
`docs/research/disasters/overhaul/step-4/`). By eye in the terrain view, map view and globe, Symbol and colours:
drought 500, 3,000 and 5,000 km (Mediterranean, Aegean islands, Messina, Africa), fire 30, 200, 800 km, flood 5,
12, 40 m, lava, a strike's plumes, through their whole lives. Kept ones the same to the pixel on the build before
and after: 13 of 13 (`kept.mjs`), 19 of 19 (`same-kinds.mjs`), 19 of 20 (`same.mjs`; the 20th has its look changed,
so it moves to the new ways). The same moment asked twice: 6 of 6 the same to the pixel. 300 by the brush, a whole
still frame: Symbol 40 to 200 ms, colours 27 to 70, as before; a new moment's sums: droughts 1.0 s (before 0.5 to
0.7), fires 0.1 s (as before), floods 0.3 s. Tests: `test/disaster-ways.test.ts` (9); all 1,955 pass.

**Faults, guesses, not done.** A fire can cross narrow water where the Earth's base heights are coarse. As a
Symbol a fire has no bright front (outline and tint). Close in on the globe the outline is coarse (the globe's
picture; step 6). A map with neither coast nor heights has no land to keep to. 300 Symbol fires or floods take 100
to 200 ms a still frame, as before. Smoothness was judged from strips of frames, not from a film watched.

**After it, the same day.** A look taken off a strike that stayed in its own fallout's and thin smoke's tags, a sign's
size said twice and the long test's steps were mended twice over, here and in the next step; the next step's are kept
(D13006).

## D13004: The Symbol look for every other kind: a sign each, an area's outline kept to the land (22 December 2026)

**Why.** Step 3 of the plan (D13000): every disaster says plainly what it is, in one family with the strike's sign.
- **A sign for each kind**, drawn as the strike's (dark disc, one colour, a soft glow, its size in words under it):
  earthquake (waves, white), eruption (cone, orange), flood (water, blue), wildfire (flame, orange), impact (falling
  stone, white), drought (sun over cracked ground, sand), nuclear accident (warning triangle, yellow), bombardment.
  The table is `KIND_LOOKS` in `disaster-looks.ts`; a kind's own sign and colour are the usual, so not stored.
- **A kind that covers ground** (flood, wildfire, drought) shows its true extent as a thin line with a faint hatched
  tint, in the sign's colour, **kept to the land**, following the days. It is the kind's own condition (burnt land,
  flood, drought) drawn another way: `FieldSource.outline` (a colour); `fields-gl.ts` sums outlined sources apart,
  colour by colour, and lays the line over the layer's colours (overlapping ones of a colour join). A spread's cells
  are read smoothly for it, so the line is rounded; a pond inside gets no line. "Its area outlined" switches it off.
- Every other condition of the kind is hidden (`asSymbol` in `disasters.ts`), the danger zone too unless chosen.
- **A new one's usual look** on a round map, from the tool, the brush and the famous ones. The tool offers
  "Symbol | Conditions"; the panel the same row of pictures, "This one / All (of its kind) / Chosen", the sign,
  size, "Larger for a larger one", colour, how long it stays, its size under it, its name, and "More". "Conditions"
  gives it its colours as before (`appearance: null`). **Kept ones** are drawn as before, with the one button.
- **Many at once** go the strike's way: a size is taken as a yield (`sizeAsYield`), so signs keep clear room, shrink
  and pass into points of light, here in the kind's colour; a brushed set is one thing; its outlines join.
- **The Conditions tool**: "Shown as: its colours | an outline" for a new condition; its colours stay the usual.
  Shared files touched: `commands.ts` (the look by kind in the disaster commands), `map-renderer.ts` (three lines).

**Checked** (test browser, Earth, 1,916 × 1,118; pictures `docs/research/disasters/overhaul/step-3/b-*.jpg`).
- By eye: every kind once, six of a kind, 300 of a kind and every kind together at three and four distances (told
  apart by sign and colour far out and close in), the map view, through time, the globe.
- By hand (`hand.mjs`): each kind placed with the tool; pressed on its sign; **clicks to change a look: 2 for one
  (its sign, then a picture or sign), 3 for all of its kind**; a kept one given its sign; one undo each.
- **Unchanged**: 19 photographs of every kind without a look (`same-kinds.mjs`), the 20 of strikes (`same.mjs`) and
  step 1's 13 kept scenes, on the build before and after: all the same to the pixel.
- **Frame times** (software drawing; whole frame / our part): 300 of a kind 50 to 84 ms / 21 to 64; every kind
  together 50 to 100 / 23 to 57. Tests: the kinds' table, the plan as a Symbol, one undo, conditions again, sets.

**Faults and not done.** A brush puts signs of land kinds on the sea too. A flood's outline shows the round limit
of how far its water is followed, and brushed floods are one very large area (as their colours were). A drought has
no outline in its first weeks (it grows). On the globe close in the outline is coarse. The line is plain, not
dashed as designed. A placed condition has no name label. Re-measured, not mended: 1,000 strikes with smoke and
fallout take 98 to 158 ms (our part) from Europe's size inwards: large soft stamps in software drawing.

## D13003: The settings of how a strike plays, for our panel's "More" and for the Looks page (22 December 2026)

**Why.** Agreed with the Looks area: their page gets a stage and a panel for how a strike plays (their plan's step
3) and waits for the settings from us. The user wants the looks "easily editable"; the main settings stay few.

**What.** All in the strike's `style` (`LookStyle`, `src/domain/disaster-looks.ts`); **all absent = as before**. Each
is checked and clamped by `appearanceChecked`, stored only where it differs from the usual.
- **Symbol**: `arrive` ('once', 'drop', 'fade', 'flash'; absent grows) in `arriveSeconds` (0.1 to 5; usual 0.32);
  `shake` (0 to 1); `waves` (0 to 5; usual 1), `waveReach` (0.5 to 8 sign widths; usual 1.6), `waveColour`; `flash`
  (0 to 1); `glow` (0 to 2; usual 1); `disc: false` (the mark alone); `faint` (0.15 to 1, once it has come); `image`
  (a picture of the project as the sign; the film's export loads it first: `disasterImages`).
- **Realistic**: `playSeconds` (4 to 90; usual 20); `parts` { `flash`, `fireball`, `shock`, `cloud`, `ground`,
  `fires` } each 0 (off) to 2 (usual 1); `fireColour`, `cloudColour`; `larger` (1 to 20 times; the pressing too).
- **Rings**: `ringsShown` { `light`, `burns`, `houses`, `heavy`, `fireball` }: false hides one; `ringColours` by the
  same names; `ringWidth` (0.5 to 5; usual 1.5); `ringTint` (0 to 3; usual 1); `ringSeconds` (0 to 10; usual 0.5).
- **`wears`** (a text: the id of a named look, the Looks area's) is let through beside `appearance`, `extras` and
  `style`, kept by `updateDisaster`, and handed on by `setDisasterLooks` (`LookChange.wears`; `null` takes it off).
- A change names only what changes; lists (`parts`, `ringsShown`, `ringColours`) are changed name by name
  (`styleAfter`). Helpers for a stage: `signArrival(sec, style, phase)`, `strikeMoment(sec, lot, style)`,
  `playLength`, `arrivalSeconds`, `partOf`; lists `SIGN_ARRIVES`, `REAL_PARTS`, `RINGS`, and each range by name.
- **In our panel** behind one button, "More", under the few settings (closed: nothing new is seen); "Back to the
  usual" clears the open look's. For one strike, all on the map, the chosen, or an attack, in one undo step.
- **For thousands**: the same rows on the graphics card. Rings with own colours, width or tint are summed and laid
  on as a batch of their own per style, so two attacks with different rings do not mix.

**Checked** (test browser, Earth, terrain, 1,916 × 1,118; pictures `docs/research/disasters/overhaul/step-3/a-*.jpg`).
- **Absent = as before**: a test repeats the arithmetic of before for 604 seconds, three styles and three lots and
  finds it equal; 20 photographs (one strike and a brushed 1,000, three looks, through their seconds) on the build
  before and after are the same to the pixel (`step-3/same.mjs`, `same.py`). A film's frames made three times: same.
- Each setting seen on one strike (`step-3/play.mjs`) and on a brushed 1,000 (`--many`); worked by hand in the panel,
  an own picture uploaded as the sign, one undo (`step-3/more.mjs`).
- **Speed** (a brushed 1,000 over France and Germany, software graphics, our drawing a frame): the same on the
  build before and after (Symbol 60 to 100 ms, Realistic 60 to 100, Rings 60 to 125). With the settings: Symbol
  with three waves 70 to 92; own rings 63 to 99; Realistic three times larger over 40 s 135 to 265 (it fills more).
- Type check; build; `npm test` 1,879 pass (the joined copy taken in).

**Not done, known.** An own picture is laid flat on the globe's ground like the signs. The fireball's colour tints
the fireball, not the fires that stay. A fault of step 2 seen here: this dense brushed thousand misses the 60 ms mark.

## D13002: Many at once: a brushed attack as one thing with a look; thousands drawn on the graphics card (22 December 2026)

**Why.** The user: "See how it would look if there were thousands going off at the same time ... Do this with all the
different views"; many at once "looks extremely repetitive"; their appearance then "is a top priority". The plan's
step 2. Step 1's 300 were weak: Realistic too quiet far out, Rings 300 like circles, Symbol's signs piled up.

**What.**
- **A brushed attack is one thing** (`src/domain/disaster-sets.ts`): the brush's three conditions carry one tag with
  the look; it is pressed and chosen as one, its panel says "An attack of N nuclear strikes" with the same row of
  pictures, and a look is given in one command and one undo (`setDisasterLooks`), whatever its count. Its strikes
  stay where brushed (not moved or resized one by one). One kept from before (no look named) is gathered too, drawn
  by the code before until "Give them the new look" is pressed.
- **Drawn as stamps on the graphics card** (`src/render-engine/disaster-stamps.ts`, WebGL2, one picture laid on the
  map's): one sheet of ready pictures, a row of numbers a strike; burnt ground, fires and fallout summed so that they
  join where dense; the smoke one pall at a quarter size; all cut by the land. Every strike differs by its own lot
  (shape, turn, tone, pace, moment), the same in every film frame.
- **Far out and crowded** (`src/domain/disaster-many.ts`): Symbol's signs keep clear room, shrink with crowding and
  pass smoothly into points of light that add up; Realistic keeps a least size (fires as light that adds up, soot
  dots, shock rings, flashes at each strike's own moment); **Rings far out are the joined reach**: one outline and
  tint per effect over all strikes, the heavy damage inside, a mark at each centre; close in, each strike's rings.
- A set plays over its own span, each strike at its moment, on the working map and by a film's clock. On the
  globe's picture signs, lights and words are laid true to the ground, so they are round on the sphere.

**Measured and seen** (test browser, Earth, 1,916 × 1,118; 300, 1,000 and 5,000 strikes on 130 cities and bases over
six hours; pictures in `docs/research/disasters/overhaul/step-2/`).
- Kept maps (`step-1/kept.mjs`): 13 photographs before and after the same to the pixel, a kept brushed thousand
  among them. A film (`step-2/film.mjs`): five frames of 1,000 strikes made three times, the same to the point.
- Our drawing a frame, software graphics (marks 60 and 120 ms): **1,000**: Symbol 20 to 34 ms, Realistic 22 to 45,
  Rings 19 to 42, close in with the screen covered 74 (misses by 14). **5,000**: Symbol 24 to 50, Realistic 25 to 83,
  Rings 18 to 89. Our own counting is 1 to 3 ms of it, the rest the software card's filling. On the user's
  computer (marks 4 and 8 ms): a guess that it passes, not measurable here.
- A look given to 5,000: 10 to 13 ms; brushed, chosen, a look, one undo in the interface (`step-2/ui.mjs`).
  `npm test` 1,834 pass (the joined copy taken in); type check; build.

**Tried and not kept.** Canvas 2D for thousands (20 to 44 ms at 300). Rings far out as a mark each. The summed
layers over the whole screen (85 to 107 ms: now only where stamps reach).

**Not done, known.** A strike cannot be taken out of an attack; its strikes are air bursts, unnamed; with smoke
and fallout 1,000 took 100 to 137 ms close in; the globe keeps its picture after a look is changed while open.

## D13001: The nuclear strike's ready-made looks: Symbol, Realistic, Rings; their settings; the editing place (22 December 2026)

**Why.** The user (22 December, after the plan and its pictures): "Ok build all the steps with utmost quality, do it
automatically". This is the plan's step 1, its three questions taken as recommended (a new disaster is a Symbol; the
Looks page shows our row through a seam of theirs; burnt ground on a coast keeps to the land).

**What.**
- **A look named on the strike** (`DisasterLook.appearance`, `extras`, `style`; `src/domain/disaster-looks.ts`). None
  named = a strike from before, planned and drawn by the code before, untouched. With one, every condition of the
  strike is hidden and it is drawn by `src/render-engine/disaster-draw.ts` (one call from the map's frame, Canvas 2D).
- **Symbol** (the usual): a sign of a fixed size on the screen (five signs; size, colour, larger for a larger yield),
  its yield under it where there is room; crowded, points of light that add up. **Realistic**: seconds on the
  screen's clock (flash, fireball, shock wave, cloud from above with its shadow), then what stays by the dates: burnt
  ground and fires, true to size from the real blast distances, each strike different by its own lot; far out a point
  of light in a dark dot. **Rings**: each effect's reach as a thin named ring, the tint on the land only; far out a
  small mark. Burnt ground and tints are cut by the map's own land picture.
- **Off unless chosen**: smoke, fallout on the ground, danger zone, name and date (two new conditions, `fallout` and
  `haze`, calmer than the radiation of before). Many with a brush stay conditions until step 2; their fallout is off.
- **Editing** (`DisasterLooks.tsx`, top of the strike's panel; a row in the tool): a row of pictures; hover tries it on
  the map, a press keeps it; for this one, all on the map, or the chosen (Ctrl+click strikes); one command
  (`setDisasterLooks`), one undo. The settings of before are under "More settings". A kept strike shows "As before"
  and one button, "Give them the new look". A strike plays when placed, given a look, or passed by the date.

**Measured and seen** (test browser, Earth map, 1,916 × 1,118, terrain; pictures in
`docs/research/disasters/overhaul/step-1/`).
- Kept maps: 13 photographs of kept disasters (a staged strike at four ages, map rings, a brushed set, a drought;
  terrain and map view) the same to the pixel before and after (`kept.mjs`); 39 kept plans pinned by a hash.
- A film: five frames made twice by two fresh drawings in different orders, the same to the point (`film.mjs`).
- Clicks: one strike 2 (press it, press a picture); all on the map 3; n chosen n + 1. One undo each.
- A frame (software drawing, slower than the user's computer): one strike or 42, 18 to 39 ms, as the empty map; with
  300, 24 to 75 ms, of which our own drawing: Symbol 0.2 to 2 ms, Realistic 9 to 30, Rings 20 to 44.
- `npm test` 1,732 pass (the joined copy taken in); type check; build.

**Tried and not kept.** The cloud as one soft white shape (a flat cut-out: now a heap of lit billows). Sizes on the
screen's scale alone (Realistic unseen far out: now from the blast distances, with a least size).

**Not done, known.** Thousands at once and a brushed set as one thing are step 2; Realistic far out is the quietest
of the three until then. On the globe the looks show through the map's picture, paler (the globe's own: step 6, as
the seam on the Looks page, written on the area's page).

## D13000: The overhaul of disasters and placeable effects, planned and designed (22 December 2026)

**Why.** The user (22 December; whole on `docs/streams/disasters.md`): editing disasters is "shitty and inconvenient";
they need "easily editable looks", "default looks for each one" (a symbol view, a realistic view from above); the
radiation smoke "shouldn't be a default"; thousands at once must give "a really good representation of a nuclear war";
many of a kind look "extremely repetitive"; a massive drought "spreads over the coast and into the sea". "Plan and
design": nothing is built in this step.

**What.** `docs/research/disasters/OVERHAUL_PLAN.md`, with photographs of the app today and designs in
`docs/research/disasters/overhaul/` (the scripts beside them). Decided there:

- Every kind gets a few ready-made looks, picked from a row of small pictures at the top of its panel, in the tool
  and on the Looks page: **Symbol** (the usual one for every kind: a plain sign that says what happened), **Realistic**
  (from above; seconds play on the screen's clock, what stays follows the dates), **Rings** where it serves.
- Smoke, fallout, danger zone, name: off unless chosen, in every look.
- Many at once: a brushed set is one thing; detail by distance (signs, then dots, then points of light that thin out
  with the crowd; one burnt ground and one pall far out); each thing differs by lot from its own number.
- What lies on the ground keeps to the land as its nature; spreading by an arrival time of each thing's own (a
  drought comes in patches and deepens; a fire has a front), not a balloon.
- Kept disasters are drawn as before until the user presses one button.
- Six steps, the strike's looks first, many at once second.

**What was found** (seen in the test browser; the plan's §1): a new drought is kept to the land in every view; one
kept from before D362 lies over the sea, as do a strike's ruins, an impact's blast and an accident's contamination,
because only four kinds are placed with "land only". A strike is true to size, so beyond a close-up only its fallout
smear is seen. A strike's panel has 33 controls; its look is one small list; fallout goes off with two ticks a strike;
nothing changes all of a kind; a brushed thousand cannot be chosen. A thousand strikes a day after
are one yellow-green band in every view; in the test browser they add 50 to 220 ms to a frame of 33 ms, five thousand
70 to 500 ms.

**Tried and not kept** (in the designs): signs for every strike far out (a white bar; changed to points of light that
shrink with the crowd); every burn drawn dark far out (a black pox; one summed picture instead); smoke as a flat grey
band (streaked, and off by default); a cloud of round puffs (a height-shaded cloud top instead).

**Not known.** The speed marks (1,000 strikes under 4 ms a frame, 5,000 under 8 ms on the user's computer) come from
the designs' canvas drawing, not from the app. How the Realistic cloud looks moving. Three questions wait for the user:
the usual look, the split with the Looks page (the plan's §7), coast towns.
