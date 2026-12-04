# Map Maker: how to work here

This file is read at the start of every session. It holds the user's standing wishes and the working routine, so
the user never has to repeat them. Keep it short and true; change it when the user changes a wish.

## Where things stand

- **The work is on the branch `claude/youthful-ride-mvbzzt`, about 300 commits ahead of `main`** (`main` is old).
  Base your work on that branch. If the session was given another branch to push to, start that branch from it.
- Read `docs/DEVELOPMENT.md` first (what exists, how to run, the routine in full). For planet work then read
  `docs/FOUNDATION_PLAN.md` (the agreed plan: what is wrong with invented planets and the phases to mend it) and
  the newest entries of `docs/DECISIONS.md` (the next number is D341). Phases 0 and 1 of the plan are done (D299 to
  D301): the numbers and pass marks are the plan's sections 9 and 10. Phase 2 is begun (D302 to D304: its way is in the
  relief, judged on the Earth as test planet first; two rules tried, neither moved the planets; what the planets
  lack is boundaries like the Earth's: rifts on land, collision belts). **The user chose on 1 December 2026 to do
  phase 3 (boundaries and mountains) before the rest of phase 2.** Phase 3's first part (ranges squeezed up along
  trenches, D305) was tried through the whole chain and not kept: it made the plain view worse. Its second part
  is kept (D306): each continent on its own plate (one welded plate held three quarters of the planet); larger,
  more solid continents and more high ground. Still open in phase 3, parked (D307): the planets have twice the Earth's
  trenches, most out at sea between middle-sized plates of sea floor; no setting mends it (fewer plates give the
  Earth's boundaries but sea floor half as old again); it needs trenches that hold at continents' edges. Also
  open: the squeeze again; rifts on land that last. **Phase 4 is begun (D308, kept)**: the lakes came from the relief's last
  step (making each cell's mean height right shut river valleys); mended, lakes cover 1.7 % of the land (4.5 %
  before; the Earth 1.2 %) and 26.5 % drains to no sea (41 %; 22 %). Left in phase 4: great rivers half the
  Earth's length, rivers on plains in stripes close up, lakes in the wrong latitudes (no ice-cut hollows).
  **The user reported wrinkled, lobed coasts (D309) and asked that the next step be made sure of (D310).** Sure:
  the lobes are stream mouths drowned by the relief's low sea; the coasts' faults are the relief's (the real
  Earth's land through our relief has them all). Not the cause: the continents' shape (low interiors matter for
  great rivers only). Not mends: no low sea (too smooth), every stream cutting its valley (speckles of lakes).
  The greatest difference from the Earth is that shapes of a few hundred km are lost and rounded (phase 2).
  **Measured (D311, D312) and put in by the user's choice of 2 December (D313; the relief's version is 4)**: the
  relief's moving blocks made the coasts' lumps and the low sea flooded every small stream's mouth (the scallops
  the user reported twice: "you never see these on the Earth"). Now the blocks are quiet on low ground and only
  rivers over 1,000 m³/s flood their mouths: on the 16 planets lakes, land draining to no sea, small basins and
  land masses at the Earth's figures, rivers a third longer, no scallops. **Known cost, accepted by the user**:
  coasts smoother than the Earth's, half the islands and narrow seas. **Next**: what makes a coast wrinkled the
  Earth's way, and islands and narrow seas, from real causes (phase 2: an arc and the sea behind it, a rift's
  sea, ranges running out to sea, ice-cut coasts); rivers in stripes on steep islands.
  **Measured for the islands (D314; nothing built yet)**: nothing stands behind the planets' trenches (no arc,
  no coast range), because closing boundaries lie within 300 km of 45 % of the planet (the Earth about a tenth)
  and do not stay: the rule that begins subduction at old margins cuts a plate's whole ocean loose, again and
  again. One fault with D305's and D307's. Six single rules tried, none helps, because **the plates are in
  shreds** (the greatest holds 57 to 69 % of the planet in 16 to 33 pieces). **The plan is the plan's section 11.**
  Its step 1 is done (D315): subduction begun at a margin shreds the plates (it cuts off all of a plate's ocean
  floor); cutting off one joined stretch mends that (`sector.patch`), and with foundering off plates are mostly
  whole, but too little floor then goes down. **Followed (D316; nothing in the app changed)**: a margin trench's
  floor is small and used up in 20 to 45 Myr; no one-stretch rule is kept. **Three faults found in the step that
  moves the plates, below all the rules**: (1) jagged edges read as closing; (2) at a trench at sea both plates go
  down by turns (35 % the lesser way), which shreds the plates, doubles the floor consumed and lets no arc grow;
  (3) a trench cell is marked an eighth of the time, so arcs get an eighth of their crust. Trials
  (`scripts/phase5/trials-d316.patch`, switches in `WELD`): `wide=3` mends 1 (floor's age to the Earth's; through
  the chain next); `polar=30` mends 2 (plates whole, ridges and trenches near the Earth's) but the floor grows old
  (94 Myr: trenches take floor of any age) and with the Earth's speeds the continents gather: **the rules above
  the step were each set while both plates went down, and must be set again**; `arcs` mends 3 but at the law's
  rate the crust grows (35 to 42 % of the planet). **`wide` through the whole chain (D317)**: the plain view the
  same, the foundation better; ready as `scripts/phase5/wide-final.patch` (version 12, tests), **to go in with
  `polar` as one version**. **The whole candidate through the chain (D318: `polar`, the Earth's speeds, welds
  parting every time, arcs at half rate): the plain view is worse (3.5 land masses, the two greatest 94 % of the
  land, no more islands); not kept in this form.** The rules that make and part continents were set on the
  history with both plates going down, and do not hold the continents apart on one that moves like the Earth's.
  **In the app since D319 (the tectonics stage's version 12)**: `wide=3`, `polar=30` at today's speeds, welds
  parting at 0.6 of the reconsiderations: through the chain the lands are nearer the Earth's (7 solid lands, the
  two greatest 79 % of the land) and the sea floor is calm with clear ridges. **Known cost: the sea floor is old
  (94 Myr; the Earth 64).** **Mended (D320, version 13)**: where subduction begins at an old margin the floor
  going down is one great plate with the sea-floor plates welded behind it, aimed at its continent, at every
  reconsideration: the floor's age is the Earth's (64 Myr), the continents' crust and shelves the Earth's,
  narrow lands and seas a fifth more; land 32.5 % on the 16 planets (cost). **Island arcs (D321, tectonics
  version 14, relief version 5)**: arcs fed in every step wherever sea floor goes down, at the law's rate at
  sea, thin arcs (under 20 km) going down with their plate so the crust holds; in the relief an arc stands 40 to
  280 km behind its trench (judged on the Earth's own trenches). Through the chain: islands 88 to 154 for each
  100 million km² of land (the Earth 334), rows of islands begun, narrow lands and seas more, coasts less
  smooth (48 % of stretches; the Earth 22), rivers a third more, land 30 %. **Left, found with it**: shelf seas
  a little too wide (9.6 % of the sea shallower than 200 m in the middle of 16 planets; the Earth 7.2, 8.2 through our relief); no sea behind any arc (the Earth's relief test
  shows our relief joins Japan to Asia: `figures/phase5/07-...jpg`; the plate above a trench never stretches);
  the planets have as many islands as our relief can show of the Earth's own (138 of 515), so the rest of the
  islands' gap is the relief's and the 240 km cells'; large lakes too many (144; the Earth 96); coasts' small
  wrinkles; trenches half again the Earth's length and too shallow in the relief; no rifts on land.
  **Tried after it and not kept (D322)**: the sea behind an arc made in the plate history (the arc's strip coming
  away from its plate for 18 Myr: fine at the cells, worse through the chain: islands 154 to 120, narrow seas
  fewer); arcs counted as continent only from 30 km (no change to the shelf seas); the shelf drawn less deep (on
  the Earth test the narrow shapes go); ice-cut valleys by the rivers' water under ice-age ice (on the Earth test
  the sea ran up every river of the northern plains: `figures/phase5/08-...jpg`); the Earth's foundation at 120
  km cells through today's relief (no gain, as D300 found). **Since D316 every mend of the plate history helped
  and every rule in the relief did not. Next: the plate history again: rifts on land (none; the Earth 27
  thousand km: rift seas, long lakes) and collision belts (half the Earth's).** A parting kept slow at first
  changes nothing (rifts still 0.5): the planets lack the Earth's many slow rifts that fail; measure those on the
  Earth first (how many fail, what they add to the plain view), then a rule. Known and open besides: the
  engine's ice age hardly grows its ice (3.4 % of the surface against 3.1 today); through our relief the
  Earth's North Sea is land and Britain no island.
  **Measured (D323)**: the foundation's cells hold 12 of the Earth's 348 islands (any affordable cell size
  holds almost none): islands and the coast's wrinkles must be made in the relief from causes. Of the Earth's
  515 islands, 259 stand on a great land's shelf (drowned high ground), 126 by trenches, 130 out at sea; the
  Earth through our relief keeps 87, 43, 8; the planets lack the shelf islands most. The Earth's continents
  are mosaics of slowly moving blocks (76 thousand km of boundaries within them); a planet's continent is one
  stiff plate.
  **The user chose on 3 December 2026: islands and coasts next** (over the continents' inner blocks, lakes and
  rivers, or pausing): a study on the real Earth first (what its shelves and coastal lands look like at 10 to
  100 km and which causes the relief has for each), then build.
  **The study's first part (D324)**: on the Earth a flat coast is as wrinkled as a hilly one (1.6 against our
  1.2) with as many islands; ours are wrinkled only where the land by the sea is hilly, and that land is half as
  hilly as the Earth's. Not mends (Earth test): more grain; smaller rivers flooding their mouths; the land worn
  to a low sea all along and drowned (best numbers yet, and a comb of finger inlets to the eye:
  `figures/phase5/09-...jpg`). The Earth's wrinkles are arms, gulfs and island groups 50 to 500 km long:
  structures of the crust. Also measured: the relief wears away the foundation's own lands of one cell (shown
  over 12 to 43 % of their area) and half fills its gulfs; reading the two crusts apart, sharpening the cells,
  true shelf depths and ice troughs each mend one thing and lose another (`coast-trials.patch`): **today's
  wrinkles and shelf islands are the grain laid on a shelf drawn a few metres deep. The root is the land by the
  sea: low and smooth almost everywhere (cells average a coast's mountains with its sea; the ground under 300 m
  is kept quiet). Next: the Earth's last 100 km before the sea, coast by coast, against what the crust is there,
  so the relief keeps a range to the shore where the crust says there is one.**
  **The study's second part (D325)**: the land by our seas stands at a third to a half of the Earth's height at
  every distance from the shore; the planets' continents are domes (low at the edge, rising all the way in);
  and **at the foundation's cells the lands' outline is frayed where the Earth's is solid** (half again the coast
  for their land, twice the scraps; it frays steadily through a history; no single rule off mends it).
  **Tried through the whole chain and not kept as it is (D326)**: rivers filling a sheltered gulf to land
  (`gulf-final.patch`, would be tectonics version 15): the outline comes to the Earth's and the planets then
  match what the Earth's own cells give through our relief on nearly every count, but that is a third fewer
  islands and narrow seas than today: **half of today's islands and narrow shapes are the frayed outline seen
  through the relief** (and the grain on a shelf drawn a few metres deep, D324), not the Earth's kinds. The
  picture was sent to the user (figure 11) with the offer to put it in if the more solid look is liked. A truer
  reading of the foundation in the relief (`shelfTrue`, `sharp`, `apart`) is right on the Earth test by eye
  (the Sea of Japan, the North Sea, Hudson Bay; the relief draws wide shallow seas as land) but on planets it
  shows the cells' honeycomb: not kept. **Of the Earth's islands 29 % lie under the last ice age's ice (with its
  most wrinkled coasts), 48 % in belts where plates close, 17 % by neither** (`island-causes.py`). The engine's
  own ice in a colder climate grows too little and partly in the wrong places (`ice-earth` in D327's notes).
  **Ice carving tried three ways outside the engine and not built (D327)**: a shortcut draws rays; the true
  ice flow (the engine's own ice.ts at 60 km) hardly changes our coasts, because our land has no valleys and
  grain for the ice to follow. Parked. **Next: the plate history's part of islands and narrow seas (belts where
  plates close, rifts on land, the continents' inner blocks), measured on the Earth first.**
  **Island arcs measured and the relief's part mended (D328, relief version 6)**: on the Earth land stands behind
  58 % of the trenches at sea, on the planets behind 18 %. Two causes. (1) In the plate history the arcs are thin
  (9 km of crust; three fifths of their crust goes down again; a piece is fed 20 Myr, the Earth's arcs 40 to 55):
  trenches at sea are four times the Earth's length and last half as long (D307's fault; two single rules tried,
  `arcRow`, `marginTop`, no gain; `arc-trials.patch`). (2) **The relief lost three quarters of the islands of the
  Earth's own arcs** (51 → 14): an arc's crest stands some 2,000 m above the mean of the 240 km round it, the
  relief's stood 800 m above. Mended: an island arc's ridge under the sea is twice as high (`TRIAL.arcRidge = 2`).
  On the Earth test the arcs keep 27 islands; on the 16 planets islands 154 → 193 for each 100 million km² of
  land (the Earth 334), in rows 17 → 33 (190), land masses 141 → 181 (250), land the same; rivers and lakes
  within a hundredth. Not kept: heights not read across a trench (`trenchApart`: straight cuts in the sea floor).
  **Left**: the relief still loses a third of the islands of lands of Japan's kind and half of the arcs';
  steadier, fewer trenches at sea in the plate history (D307); no sea behind an arc; rifts on land (the relief
  loses the Earth's Red Sea: a sea one cell wide over continental crust is drawn 50 m deep and the grain closes it).
  **What made the Earth's shapes, and the yardstick mended (D329; nothing in the app changed)**: the measure's
  map of the real Earth had false walls of land one dot wide across some seas (the app's coast data is in tiles;
  one wall cut the Mediterranean in two). Mended; **the Earth's figures now**: islands 332 for each 100 million
  km² of land, in rows 186, land masses 258, narrow land 417 pieces (19 long), narrow sea 326 (**35** long, not
  42), **seas nearly shut in 16, 1.8 % of the sea** (not 23, 3.0), the two greatest solid lands **54 %** of the
  land (not 68; the planets 72), smooth stretches of coast 24 %, very ragged 20 %, land 29.3 %. By cause
  (`shape-causes.py`): **the last ice age made a quarter of the Earth's islands and narrow seas, 15 of its 35
  long narrow seas, half its seas nearly shut in and half its great lakes; the planets have no such cause**
  (without the ice's shapes the Earth has 248 islands; the planets 193). Rifts on land add little (the Red Sea,
  11 great lakes; a tenth of the gap at most): no rule built. Where plates close the planets have the Earth's
  number of islands but not its kind: the Earth's are gathered in a broken continent's margin (South-East Asia)
  and a sea caught between continents (the Mediterranean: 7 seas nearly shut in, 3.9 million km²; the planets 2
  and 0.4). Away from boundaries the planets have twice the Earth's scraps of narrow land and sea (the frayed
  outline). **Tried after it, not kept** (4 planets, relief only): the sea behind an arc again on today's relief,
  as in D322 and as a bow held at its ends (`backarcBow`): both make every narrow shape fewer (islands 235 →
  158, 191). **The Earth's small plates measured (D330)**: 32 plates under 1 million km² on 2 % of the surface
  hold 18 % of its islands (the planets have 2 such plates); 76 thousand km of slow boundaries lie inside the
  Earth's continents (the planets 19 or less, fast); small plates stand above 30 of the Earth's 51 thousand km
  of trench, half of them moving to the trench with a sea opening behind (so the trial's motion was right). It
  adds nothing on planets because **the strips above the planets' trenches are drowned thin crust (23 % above
  the sea), not strips of old continent like Japan**. Three studies end at one root (D328, D329, D330): **too
  many trenches out at sea, each short-lived, too few holding at a continent's edge (D307).**
  **D307 again (D331; nothing in the app changed)**: no rule, age or kind of plate marks the trenches at sea,
  and no setting moves them to the continents' edges; arcs welded onto the margin they meet drown as thin crust
  (not kept). A continent's edge loses its trench in the step itself: new sea floor of the continent's own
  plate appears before it. **A fourth fault in the step**: a cell no plate claims is filled with new crust
  though nothing parts there (a sixth of all crust made; the plates' own crust adds up to 113 % of the sphere).
  A mend tried in three forms: such a cell showing the crust beside it draws continents twice (land 30.5 →
  33.4 %, a third fewer islands and rivers: **islands and rivers fall steeply as the land's share rises**, some
  19 islands and 245 km of rivers a point of land); filled from the continent beside it the continents spread
  thin; **showing sea floor only is true** (trenches along continents a seventh longer, collision belts a fifth,
  the greatest plate 46 → 38 % of the planet) **but through the chain the shapes are the same and the rivers a
  tenth fewer (cause not found): not put in, ready as `scripts/phase5/holes-final.patch`** (would be tectonics
  version 15; six tests bound to one planet's figures need their marks set again with it: D331 names them; to go
  in with the next mend of the plate history that it helps). The fault is not
  D307's root: with the mend a continent's edge still loses its trench as often (floor made since lies before
  18 % of the edges after 40 Myr; 23 today). **Measured (D332; nothing in the app changed)**: that floor is laid nowhere in particular (a scatter at
  kinks and corners of the boundaries; the trenches at continents' edges do hold 50 Myr): no one event to mend.
  At a cell's size the planets' lands above trenches are as high as the Earth's own (Japan's kind is under the
  sea in the mean of 240 km); more arc crust on continents (`arcLand`, `arcCap`, `arcEdge`;
  `arc-land-trials.patch`) makes more land, not higher coasts: not kept. Through today's relief the planets'
  strips of continent above trenches match the real Earth's (length, height, 44 islands for each 10,000 km).
  **Islands by place** (`island-places.py`; the real Earth, the Earth through our relief, the 16 planets): on a
  great land's shelf **257, 80, 102**; by a trench **125, 72, 141**; out at sea **132, 9, 25**. **By trenches
  the planets have the Earth's islands now; D307's root no longer costs islands and is left.** The gap: the
  ice's islands (149 of the Earth's; parked, D327), the shelves' away from the ice (151 against 102) and those
  out at sea (96 against 25: half of the Earth's are hotspots' volcanoes).
  **Hotspot islands (D333, relief version 7)**: the Earth has 47 hotspots at sea, 17 with an island of 300 km²
  or more (46 islands; within 150 km of the plume 450 to 1,100 km² and 570 to 1,250 m high on the 10 km map).
  The planets' stood four times as high (to 7,200 m) and twice as large, one round island at the plume. Now a
  hotspot's volcano at sea has a shield's gentle slopes above the water, is cut back with age and sinks as its
  plate carries it off the plume's swell: heights and areas the Earth's, two islands a chain (the Earth 2.65),
  every other measure the same (the picture: `figures/phase5/17-...jpg`). **Left**: the planets have 7 chains at
  sea against the Earth's 47 (the Earth-like preset has 10 plumes); the islands are round and single
  (the Earth's great groups are volcanoes grown together); the relief spreads every island's land to 1.7 times
  its start.
  **More plumes tried and not kept (D334; nothing in the app changed)**: 24 plumes instead of the preset's 10
  give 28 hotspot islands a planet instead of 11 (47 out at sea instead of 27), but 21 fewer by the trenches,
  a fifteenth fewer rivers, lower land (64 planets at the cells: middle height 360 → 335 m, trenches along
  continents 23.8 → 19.7 thousand km, more crust). Cause: each of the engine's plumes lays a strong plume's
  crust (Hawaii's kind) all the time; the Earth's 47 are mostly weak. Found besides: the supercontinent event
  gathers the continents to its test's mark on 5 of 12 seeds only.
  **Lesser plumes (D335, relief version 8, the features stage's version 2; the tectonics stage stays 14)**: a
  world with seas has 5.6 weak hotspots for each plume (56 for the preset's 10), a quarter of them island
  builders; the plate history does not read them (no crust; every foundation the same to the bit); the features
  stage follows their volcanoes on the sea floor and the relief builds them. On the same 16 foundations:
  hotspots at sea 7 → 41 (the Earth 47), with an island 5.4 → 14 (17), islands on them 11 → 24 (46), islands
  out at sea 27 → 38, islands for each 100 million km² of land 197.5 → 214 (332); lands, coasts, rivers and
  lakes the same (the picture: `figures/phase5/18-...jpg`). **Left**: an island-building hotspot shows 1.7
  islands (the Earth 2.7); the deep sea floor is smooth between chains where the Pacific is strewn with
  seamounts.
  **The shelves' islands one by one (D336; nothing in the app changed)** (`shelf-islands.py`; the real Earth
  away from the ice, the Earth through our relief, the planets): low ones (highest ground under 50 m) **47, 21,
  59**; larger hilly ones (over 3,000 km²) **32, 21, 33**; **small hilly ones 73, 13, 12**. The planets have the
  Earth's low shelf islands and its large hilly ones; they lack the small hilly island (20 to 60 km across, 100
  to 1,000 m high, mostly within 30 km of the shore), and the relief loses it from the Earth's own land too.
  Fifty of the Earth's 73 stand in South-East Asia, round Japan and in the Mediterranean (broken margins where
  plates close). It needs land with structure at 20 to 100 km by the sea (D324 to D326 found no rule; nothing
  new tried). **Islands now, for each 100 million km² of land: the Earth 332, without its ice's shapes 248, the
  planets 214.** What is left of the islands' gap: the ice's (parked, D327: needs an ice age whose ice lies
  where the planet's storms put it, and land with valleys for it to follow), the small hilly shelf islands
  (some 60 a planet), the hotspots' groups (some 10).
  **A planet looked at in the app's own views for the first time (D337)** (`kit/looks.e2e.ts`: made in the app,
  photographed from space, in the atlas' colours and as the plain map at three sizes, beside the app's Earth).
  Two faults mended, no law of the planets changed: **a planet's rivers on its map** were straight lines with
  corners in the map's eight directions (59 % of their length along those, 19 % dead straight for 50 km and
  more; the Earth 14 % and 0.5 %); now each line is laid evenly through its cells and drawn as a curve (23.5 %
  and 12 %): the same rivers in the same cells, on every planet's map, also kept ones. **A close-up in the
  atlas' colours** showed the land in the space look's dark ground; mended. Not kept: other ways over level
  ground, the rivers on the valleys' floors (no gain in the lines' shape). **Left**: the lines are smoother
  than the Earth's rivers (from 5 km up they wind as the Earth's; bends under 5 km are below the map's 10 km
  cells) and do not lie in the valleys the close-ups carve; bends drawn by lot would be made-up shapes (the
  user's decision); from space close up the land is flat in colour with blocky patches at coasts.
  **A planet's lakes on its plain map (D338)**: the plain map and the looks coloured by height drew no lakes
  (only the look from space did). Now the lakes are outlined from the cells the ground lays as lakes and drawn
  in every look, cut out of countries that end at the coast, hidden and sized by "What is shown" (which now
  offers a simulated planet's rivers too: they could not be hidden). No law changed. **Found with it: a planet
  made in the app has a third of the lakes the bench counts** (the app's water is worked out at 20 km, the
  bench's at 5 km): in the app lakes cover 0.35 % of the land (the Earth 1.15), 66 are over 1,000 km² (the
  Earth 115, some 69 away from its ice age's ice), 11 over 10,000 km² (14). So in the app the large lakes are
  about the Earth's away from its ice; the bench's lake figures above (1.7 %, 144 large lakes) are three
  times what a user sees: **count lakes the app's way** (`scripts/phase4/lakes-app.ts`, `lake-sizes.py`).
  **Left**: shores straight along the water's 20 km cells in places; lakes only on today's land in detail.
  **Great rivers measured (D339; nothing in the app changed)** (the picture: `figures/phase5/21-...jpg`): rivers
  of 1,000 m³/s, km for each million km² of land: the Earth 1,314, the Earth through our relief and water 831,
  the planets 736; of 10,000 m³/s: 181, 124, 45. The water reaching the sea is right in total. Two causes of
  about equal weight on planets. (1) **No great basins**: land in basins over a million km² 14 % (the Earth 30;
  the Earth test 29): the continents climb steadily inland (D298, D309; no rule found). (2) **The rain's
  place**: by belt of latitude the runoff is, in mm (the Earth; the planets): 0 to 15°: 581; 945. **15 to 35°
  (a third of the land): 187; 103.** 35 to 55°: 181; 244. 55 to 90°: 185; 155. So on planets great rivers run
  almost only in the tropics. Against the Earth's **measured climate (WorldClim, new on the bench:
  `kit/fetch-climate.sh`)** the engine's monsoons and the wet east sides of the subtropics are too weak (India
  gets 40 % of its rain, the east sides 77 %), the tropics rain 17 % too much, the land within 300 km of the
  sea a third too much; it shows from space too (steppe where the Earth has forest: the American south-east,
  southern China, India). On the Earth test a perfect rain would add 6 % to the great rivers in all (much more
  in the subtropics, less in the tropics), a perfect runoff 22 %; the rest is the network. **Tried, not kept**:
  a month-by-month water balance with snow and soil water (better in monsoon lands, worse in Africa, no better
  in Siberia); the plate history's inland drying set to the Earth's measure (the rule is 4 to 9 times too dry
  beyond 700 km, but wetter interiors lower the whole land, and with the land's height held the interiors are
  no lower: 64 planets, four settings). **The rain's place looked into (D340; nothing in the app changed)**: nineteen settings of the rain model one
  at a time: none mends the map (India stays at 34 to 47 % of its rain). The engine's seas are 2 to 5 °C too
  cold in the northern subtropics (measured against NOAA OISST, new on the bench; a fault of the temperature
  model), but given the measured temperatures the rain is no better. Four changes to the model's structure
  (`scripts/phase4/rain-trials.patch`): the monsoon's pull by temperatures at one level (a true fault: every
  plateau counts as cold and pushes air out), high ground as a barrier to vapour, a gentler slope term,
  easterlies kept at the rain belt. The best (pull at one level with the barrier) is a little nearer the
  measured map (India 39 → 55 %) and gives the planets a tenth more great rivers (on their own land:
  `planet-rain.ts`, `planet-rain-score.py`), half of it by more rain where there is too much already; to the
  eye the map of errors is the same (`figures/phase5/23-...jpg`): **not kept**. The errors are of the model's
  kind (rates and winds laid down by belts of latitude: the sea's vapour falls on the first land it meets;
  the Earth's rain falls where the winds gather it). A rain model of another kind is a large work with an
  uncertain end, worth a tenth of the great rivers and the forests of the humid subtropics: a plan and a
  proof first, if ever. **Next: the look from space close up in the app (D337's left: the land flat in
  colour), beside the app's Earth at the same sizes.**
  **The user's eye outranks a number that likes a wrong look** (D312: a measure liked the scallops).
- No pull requests unless the user asks.

## The user

- Not a programmer, and reads little. **Short answers in plain words.** The result first; a list or a small table;
  no jargon, no file names or function names unless asked. A status update is one sentence.
- For anything that is seen, **send pictures** (before and after, beside the real Earth), not descriptions.
- Say plainly what was checked and what is a guess. Promise nothing that is not checked. Report faults found, also
  ones not asked about.
- Never remove or break a feature. Planets and maps kept in a project never change by themselves.
- Ask only for decisions that are truly the user's; otherwise recommend and carry on. Do not stop early.
- When asked a side question, answer it shortly and carry on with the work.
- Private: the user's name, email and project are never sent to outside services. No secrets in commits.

## What the user wants from planets

- Invented planets that pass for real ones, in the satellite view **and in the plain view** (land, sea, coast,
  rivers, lakes), from physical causes: plates, erosion, climate. The foundation matters most.
- No made-up texture to fake detail (D194). No shape without a cause in the planet's history.
- Only what helps on the test against the real Earth is kept; what was tried and not kept is written down.
- Planning before building when the work is large or uncertain: measure first, say what is known and what is not.

## The routine

- **Small steps; commit and push after each one.** Every step: tests, a decision entry in `docs/DECISIONS.md`
  (why, what, what was measured, what was tried and not kept), `docs/DEVELOPMENT.md` brought up to date.
- **Fast checks on every part**: type check, `npm test`, build. **The long suites** (`sh scripts/check-all.sh`, about
  an hour) only when a part changes the interface, and at the end of each step.
- **One Windows build per step**, on its last part, and it must end green. Earlier parts are pushed with
  `[skip ci]` in the commit's title. The build starts by itself on a push that touches code, or by hand:
  `gh api -X POST repos/naregdemirjian/MapMaker/actions/workflows/windows.yml/dispatches -f ref=<branch>`.
  A new push cancels a build that is running: **do not push code while one runs** (documents alone start none).
  Watch it with `gh api "repos/naregdemirjian/MapMaker/actions/runs?branch=<branch>&per_page=3"`.
- Only `gh api` works here (no `gh pr`, `gh run` and the like).
- Never commit `e2e/_*.e2e.ts` (scratch interface tests; ignored by git). Never use git commands that throw away
  work that is not committed.
- When the working tree is in flux, run checks on a snapshot (`git archive HEAD | tar -x` into a scratch folder,
  the changed files copied over, `node_modules` linked, `data/` copied) and commit exactly what was checked.

## Working fast

- Long runs (suites, benches, Windows builds) go in the background; carry on with other work meanwhile and wait
  with an `until ...; do sleep 60; done` loop, not by polling by hand.
- Measure before changing, and set the pass marks from the Earth before trying anything. Then one change at a
  time. No long rounds of tuning: if a few tries do not move the mark, stop, record it, and think again.
- Do not work out again what `docs/DECISIONS.md` already records.
- The scratch folder fills the disk's allowance (it stopped a suite once): delete old snapshots and bench outputs
  that are done with. Give `rm -rf` plain paths, not shell variables.
- Heavy test files one at a time (`--test-concurrency=1`) if memory runs short.

## Planet work

- **One planet says nothing.** The plate history is chaotic: the same seed with a setting a twentieth different is
  another planet, and Node and the app make different planets from the same settings. Judge every change on 16
  planets, before and after, and on the Earth as test planet. Look at looks in the app; measure in Node.
- A change to the laws is a new version of its stage, so kept planets stay as they were (the tectonics stage is 14,
  the relief's version 8; D269). A relief kept by a version before stays in use (D308). New laws of the plate
  history are for the second calculation's worlds with water only (`weldOf`, `graded`): every other world keeps
  the laws before, and a pinned history proves it.
- **A rule of the plate history is judged on the plain view through the whole chain** (16 planets, `chain.sh`,
  `measure.py`), not at the cells alone: D305 looked right at the cells and broke the continents up again.
- **Sixteen planets are too few to tell two rules of the plate history apart** (their middles wander by a land
  mass): use 64 at the foundation's cells (`scripts/phase1/p1.sh`, 2 minutes), then 16 through the whole chain.
- Do not edit `src/` while bench runs are queued (each run reads the sources when it starts).
- A plate is what moves as one: the history numbers welded plates apart (D299). Count them by their motion
  (`scripts/phase0/world.ts`).
- The water of a planet at 5 km takes 6 GB of memory: one at a time, and nothing else heavy beside it.
- **Coasts, lands and rivers are judged first on the real Earth's land through our relief, beside the real
  Earth** (D310; the user's wish): numbers and a picture of the same places (`earth1.sh` in D310's notes,
  `scripts/phase4/coastscales.py`, `mouths.py`, `sheet.py` with `REGIONS='110,5;15,42'`); then on the 16 planets.
  Nothing reasoned from the planets' numbers alone is built: D309's plan was, and the Earth test showed it wrong.
  (The Earth test overstates lakes: its cells' means hide the true gorges, D308.)
- **Looks are judged in the app itself too**: `kit/looks.e2e.ts` makes a planet there and photographs its three
  looks at three sizes beside the app's Earth (8 minutes). The bench's pictures draw the engine's water; the app's
  maps draw a planet's rivers by their own routine (D337) and its lakes from the water at 20 km (D338: a third
  of the bench's).
- **The measuring bench** is rebuilt in a scratch folder with
  `sh docs/research/planet-realism/kit/setup.sh <scratch folder>` (about half a minute; see the kit's README for
  what each tool does), and the Earth's mapped rivers, lakes and plates for the yardstick with
  `kit/fetch-earth.sh <scratch folder>`. The quick interface run of the planet steps: `python3
  docs/research/planet-realism/kit/make-quick.py`, then run `e2e/_quick.e2e.ts`.
