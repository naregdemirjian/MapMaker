# The foundation, judged in the plain view: diagnosis and plan

Written 1 December 2026, before anything is built, at the user's request ("plan, plan and more planning"). The user
wants invented planets to be as good in the **plain view** (the Earth's plain map: land, sea, the coast's line,
rivers, lakes) as in the satellite view. The plain view has nothing to hide behind: the shapes of the land are all
there is. So the foundation is judged there.

**Agreed by the user on 1 December 2026** (the order of the phases, and that making new land may take up to about
a minute). **Phase 0 is done** (1 December 2026, D299 and D300; section 9 holds its numbers, its pass marks and
what it changed in this plan): one cause was found to be measured wrongly (cause A: the planets do not have too
many plates) and the way of phase 2 is chosen. **Phase 1 is done too** (1 December 2026, D301; section 10): new
planets have larger, fewer continents (the two greatest hold 78 % of the land, 62 % before, the Earth 81 %), at
two costs said there (half the Earth's high ground; rivers shut in on the larger continents). **Phase 2 is begun**
(D302: a probe set its way: the regional shapes are the relief's to make, along the plate boundaries). It replaces the short list in `PLANET_STUDIO_PLAN.md` (step 16's row) as the
order of work. Stage 3 (colour) and stage 4 (a trained model) of `PLANET_REALISM_BLUEPRINT.md` come after it.

What is **measured** below was measured this day on planets made by the current engine (after D298); what is
**read** was read in the code; what is a **guess** is marked so. Scripts: `research/planet-realism/scripts/foundation/`.

---

## 1. Who makes which size of shape

| Size of shape | On the Earth | Made by, in the engine | State |
|---|---|---|---|
| Over 1,000 km: continents, oceans | Five great land masses, two of them four fifths of the land | The plate history (cells of 240 km) | **Wrong**: too many pieces (cause A) |
| 50 to 1,000 km: peninsulas, island arcs, narrow and enclosed seas, gulfs, straits | Italy, Japan, Java, the Red Sea, the Aegean, the Persian Gulf | **Nothing** | **Missing** (cause B) |
| Under 50 km: bays, small islands, the coast's wiggle | Everywhere, more on some coasts than others | The relief engine (39 km, then 5 km, then close-ups) | About right in numbers (D296: nine marks of ten on the Earth as test planet); the same everywhere |

The user's own pictures (South-East Asia, the Mediterranean, the Persian Gulf, Australia) are all of the middle
size: the one nothing makes.

## 2. What was measured

**The plain view drawn from heights** (the Earth; the Earth blurred to the foundation's cells and put through the
relief engine; four invented planets): `plain.py`.

- Invented planets: lobed blobs, each lobe about the size of two or three of the foundation's cells; the coast as
  ragged in one place as in another; no long narrow land, no arcs of islands, no long smooth coasts.
- **The Earth blurred to the foundation's cells, then our relief**: as a whole world still the Earth. Region by
  region not: no Malay peninsula, Sumatra, Java or Philippines (blobs in their place), no Italy, Greece or Black
  Sea. So with the right continents handed down, the world's view comes right and the regional view does not: the
  two faults are separate.

**Land masses** (10 km grids, `shape2.py`):

| | The Earth | Four invented planets |
|---|---|---|
| Land masses over 1 million km² | 5 | 9, 9, 10, 9 |
| The greatest two, share of all land | 79 % | 60, 69, 84, 81 % |
| Land with nothing wider than 800 km (narrow or small pieces) | 15 % | 26 to 29 % |
| Land with nothing wider than 200 km | 4.4 % | 6.3 to 7.7 % |
| Sea with nothing wider than 200 km | 1.4 % | 1.7 to 2.2 % |
| Land masses over 1,000 km² | 230 | 115 to 217 |

The planets have **more** narrow land and narrow sea than the Earth, not less: what is missing is not narrowness
but its kind. The Earth's narrow shapes are long and run in lines (arcs, peninsulas, rift seas) in a few places,
between long smooth coasts round great solid continents. The planets' are round lobes everywhere.

**Through a history** (four planets, every 50 million years, at the foundation's cells; `hist.ts`):

| | The Earth today | Planets, start of the history | Planets, today |
|---|---|---|---|
| Plates | about 15 that matter (7 great ones cover about nine tenths) | 22 to 28 | **46 to 55** |
| The 7 greatest plates, share of the surface | about 90 % | 57 to 62 % | **40 to 50 %** |
| Blocks of continental crust over 1 million km² | 3 | 2 to 8 | **10 to 12** |
| Land masses over 1 million km² (at the cells) | 5 | 4 to 8 | 8 to 11 |
| Plates under one land mass | one or two, seldom more | | up to **13** |

The plates double in number through a history and the continents break into more and more pieces; they seldom
come together again.

**Corrected in phase 0 (D299):** the rows of plates above count each plate the history numbers, also those welded
to another and moving with it. By what moves as one, a planet has 15 plates today (10 to 31 over sixteen planets;
17 on average through a history), the seven greatest covering 94 % of the surface, and its greatest land mass
lies on one plate on most planets (five at most): no more plates than the Earth (Bird's 52, of them 20 over 1 million km², the seven greatest
81 %). The rows of continental blocks and land masses stand.

## 3. The causes

**A, as phase 0 found it (D299): the continents are in too many pieces, but not from too many plates.** A planet's
continents weld where they collide and move as one; then, about every 125 million years, a welded group grown large
or old breaks **every one of its welds at once**, each of its old parts moving away from the group's middle
(`reorganise.ts`, `breakWelds`). A supercontinent so becomes ten or more pieces in one moment, most of them small
(1 to 10 million km²), and too few have come together again by today. (On one planet followed every 5 million
years: breaks 290 and 165 million years ago took the plates from 16 to 25 and from 11 to 24; blocks of continental
crust went from 2 at the start to 10 today, eight of them between 1 and 8 million km².) What follows from it below
still holds, but for "plate boundaries inside every continent": a land mass lies on one or two plates that move.
The first writing of this cause is kept below as it was.

**A (first writing; its count of plates was wrong). Too many plates, so too many pieces of continent** (the world's size). Measured above. Read in
`tectonics/reorganise.ts`: a plate splits when it has grown large or has carried a large continent for long; old
sea floor that begins to go down becomes a plate of its own; plates fuse only beyond twice the planet's set number
moving on their own. Splitting outruns fusing. What follows from it:

- nine or ten continents where the Earth has five, the excess all between 1 and 10 million km²;
- plate boundaries inside every continent (one land mass on up to 13 plates), so mountains nearly everywhere, the
  single cells of doubled crust that make spikes (peaks to 17 km on some planets), and lobes and gulfs at every
  boundary;
- no great quiet interiors and few long smooth coasts (the Earth's are the trailing edges of large plates).
- (Guess) part of "too little ground between 500 and 1,500 m" and "little low land far inland" (D298).

**B. Nothing makes shapes between 50 and 1,000 km** (the regional size). Shown on the Earth itself.

- The foundation's cells are 240 km: nothing narrower than about 500 km can be in it, and every coast bends at the
  cells' size.
- The relief engine spreads the foundation smoothly between cells and adds detail of its own only under about
  50 km. Where plates meet under the sea it raises a ridge whose crests are islands (D296); that is the only
  shape it makes in lines.
- On the Earth these shapes are made where plates meet: arcs of islands over a sinking plate (Japan, Java, the
  Aleutians), seas opened behind them (the Sea of Japan), young rifts (the Red Sea, the Gulf of California),
  ranges running into the sea (Italy, Malaya, Kamchatka), seas shut in by a collision (the Mediterranean, the Black
  Sea, the Persian Gulf), shelves flooded between them (the Sunda shelf, the Aegean). The plate history knows
  where each of these happens; it cannot draw them at 240 km.

**C. Interiors and peaks** (carried from D298, not solved there): too little ground between 500 and 1,500 m; low
land far inland 5 % of the land (the Earth's 15 %); peaks. Partly A; the rest a guess until A is mended.

**D. Rivers and lakes as lines: not yet measured.** The satellite view draws rivers as coloured corridors (D293);
how they look as plain lines beside the Earth's (long trunks, branching, deltas, lakes' sizes and places) has not
been looked at.

**E. Small faults seen in the pictures, to be looked into**: on some coasts a comb of small even teeth; thin
straight slivers of land near the poles.

## 4. The plan

Order: the yardstick first; then the world's size (A), since everything else stands on it; then the regional size
(B); then interiors (C); then rivers and lakes (D). Each phase ends with pictures for the user and one Windows
build.

### Phase 0. The yardstick (changes nothing in the app)

1. **The plain-view sheet**: for any planet, the plain view at three sizes (world; 5,000 km; 1,000 km) beside the
   Earth's, with rivers and lakes. The first two exist in rough form (`plain.py`).
2. **Numbers for each size**, on 16 planets, the Earth, and the blurred Earth:
   - world: plates (number, the 7 greatest's share); blocks of continental crust and land masses (number, shares),
     through the history and today;
   - regional: how long and narrow the narrow shapes are; islands in rows; seas nearly shut in; how the coast's
     raggedness differs from one stretch to the next (the Earth's differs much, the planets' little);
   - rivers and lakes as lines against the Earth's mapped ones (Natural Earth, HydroSHEDS, HydroLAKES).
3. **Two experiments that decide phase 2**:
   - the Earth blurred to cells of 120 km and of 60 km, then our relief: at which size do Italy, Japan and the Red
     Sea survive? That is how fine the foundation has to be, or it shows the relief engine itself smooths them away;
   - how long the plate history takes at those sizes.
4. Pass marks written down from the Earth's numbers before any change is made.

### Phase 1. Plates and continents (the world's size)

In the plate history's rules for welding and breaking (`reorganise.ts`, `state.ts`), nothing else. After phase 0
the aim is the same and the means are other (the plates' number is already the Earth's):

- a welded continent breaks **along one line at a time** into two parts (as Pangaea did over 100 million years),
  not into all its old parts at once; welds that have held long heal for good (cratons);
- small pieces of continent come to rest against great ones (they weld too seldom today: a weld needs a wide
  front);
- so that today's planet has some four to seven great land masses, the two greatest holding most of the land;
- the sea floor's age kept where D166 and D170 set it (mean about 64 million years): fewer plates make older floor,
  so both are tuned together.

Marks: section 9's table, the world's size (16 planets, their middle). First written here as: land masses over
1 million km² 4 to 7; the two greatest 65 to 85 % of the land; blocks of continental crust 2 to 5; plates over
1 million km² 10 to 20; the 7 greatest over 75 % of the surface; land with nothing wider than 800 km under 20 %;
D298's levels kept (land under 200 m, median height, sea beside land). Expected besides, to be measured: fewer mountain belts, lower peaks, wider interiors, longer smooth
coasts.

### Phase 2. The regional size (50 to 1,000 km)

**Decided again after a probe (D302): way 2b, in the relief.** Four planets whose whole history ran at 120 km
cells have no more long narrow lands, long narrow seas, islands in rows or seas nearly shut in than planets from
240 km; the Earth's own true cells of 60 km hold a quarter of such shapes at most: they are narrower than any cell
that can be afforded. On the Earth nine tenths of the long narrow lands lie within 600 km of a plate boundary, of
every kind. So the relief's own shapes (round blocks, the same everywhere) are to run along the plate boundaries
near them, be quieter far from any, and be cut by ice where ice sheets lay; judged on the Earth as test planet
first. Ways 2a and 2c are set aside. **First trial (D303), not kept**: turning the relief's grain to run along the
boundaries moved nothing on the Earth test: a long narrow land is a structure kilometres high beside a trough as
deep, not grain. What is left: such structures made by rule, kind by kind (the sea behind an arc first), or the
trained model. **Second trial (D304), held back**: the arc raised at the Earth's distance behind its trench (180 km;
it stood 64 to 190) doubles the long narrow lands on the Earth test (8 to 16; the Earth 20) and does nothing on
the planets, because **the planets' plate boundaries are not the Earth's**: twice its trenches, almost no rifts on
land (the Earth has 27 thousand km), a quarter of its collision belts. A third of the Earth's long narrow lands
and seas lie along rifts and collisions. That lack is upstream of the relief and is phase 3's too (mountains), so
doing phase 3's boundaries first was recommended, **and the user chose so on 1 December 2026: phase 3 comes before
the rest of phase 2.** What D300 decided before the probe:

**(D300, set aside) Decided by phase 0's experiments: way 2a, with the relief changed to match.** A foundation of 120 km
cells holds the Earth's peninsulas, arcs and rift seas (Italy, Japan, the Red Sea, Sumatra, Central America); one
of 60 km holds islands of Sardinia's and Java's size besides. But the relief engine, as it is, destroys them at
any cell size: the shapes it makes of its own (blocks from 400 km down, ridges under the sea) are for a foundation
of 240 km. So phase 2 is two things: the recent past made finer (120 km first: about 12 s more; 60 km about 90 s
more, beyond the agreed minute unless made faster), and the relief adding only what is finer than the
foundation's cells. Not known: whether the plate rules make arcs and peninsulas at 120 km at all (run as they are
at 120 km they make a planet's continents more broken, not less: some rules count cells).

The ways as first written, in order of preference:

- **2a. The recent past made finer.** The last 100 to 150 million years of crust worked again on cells of 60 to
  120 km, following the same plate motions (the history already keeps its states every 50 million years). Arcs,
  rifts, young ranges and the seas between them are then made by the same physics at a size where they can exist.
- **2b. What plates do where they meet, handed to the relief as lines**: arcs as arcs, rift seas, ranges running
  into the sea, seas behind arcs (the relief already takes ridges under the sea this way).
- **2c. The whole history finer** (simplest, slowest).

Marks: on the Earth as test planet, shapes like Italy, Japan and the Red Sea survive the chain; on planets the
regional numbers within the Earth's ranges; the plain-view sheet. A new land then takes longer to make: how much
longer is acceptable is the user's to say (question below).

This is the hardest part and the least sure. If rules cannot make these shapes well, this is the one place where
the trained model of stage 4 would be used (trained on the Earth for this size of shape only), and it will be said
so plainly, not covered with made-up detail (D194).

### Phase 3. Interiors and peaks (now before the rest of phase 2, by the user's choice of 1 December 2026)

After phases 1 and 2's probe its task is sharper than first written: **the Earth's kinds of plate boundary, and
mountains that rise without continents crushing each other.** The planets have twice the Earth's trenches, almost
no rifts on land and a quarter of its collision belts (D304); half its high ground (D301). To look into, each
measured first: ranges along a coast where the sea floor goes down (the Andes; the crust above a slab thickens
too slowly and thick crust is spread flat at 2 km, D298); rifts on land that last (a parting continent moves
apart at an ocean's speed from the first day); belts where continents have just welded still counted and standing
as mountains; then the interiors (low land far inland).

**First part tried and not kept (D305)**: a continent above a sinking sea floor squeezed into a range built of its
own edge (no crust made). At the cells it gave the Earth's levels and nearly twice the highest ground; through the
whole chain it gave back most of phase 1's gain in the plain view (great land masses 7.5 to 9.5), because the edge
drawn into the range is drowned and the planets have twice the Earth's trenches. So **the trenches come first**
(91 thousand km against the Earth's 51). **Found (D305)**: the surplus is out at sea: 68 to 88 thousand km of
trench between plates of the ocean floor (the Earth 17) and only 8 to 19 along continents (the Earth 34), because
old sea floor founders in mid-ocean where it should go down against a continent. The cause, found and mended in part
(**D306, kept; the tectonics stage is version 11**): one welded plate held three quarters of the planet, every
continent and most of the ocean floor moving as one, with some twenty small plates of ocean floor swimming in
it. Now a welded group over 0.3 of the sphere that holds several continents parts into a plate for each. On 64
planets at the cells: land masses 8 to 6, blocks 6 to 4, land over 1,500 m 4.7 to 7.4 % (the Earth 9.3),
collision belts doubled, the greatest plate 76 to 56 % of the planet (the Earth 20). Through the whole chain on
the 16: land masses 7.5 to 6.5, solid lands 9 to 6.5, the two greatest 78 to 82 %. **Not mended: the trenches
out at sea** (107 thousand km of trench; the small ocean plates are still there, each ringed by its trench), and
rivers are a seventh shorter (phase 4's). **Still open in phase 3**: the trenches out at sea (**D307, parked**: they lie between middle-sized
plates of sea floor, not round small ones; a planet makes 4.8 million km² of floor in a million years where the
Earth makes 3, because floor goes down without regard to its age; nine settings and one rule tried, none kept; it
needs trenches that hold at continents' edges); the squeeze again along coasts, leaving the edge a shelf; rifts on land that
last; young sutures counted as mountain belts. What was first written:

After phases 1 and 2, measured again: ground between 500 and 1,500 m, low land far inland, peaks. Then what is
still wrong: broad swells and basins that move with the plates (D298's fixed ones were worn away), crust that
cannot stand higher than rock bears.

### Phase 4. Rivers and lakes as lines; the plain view in the app

The planet's rivers and lakes drawn as the Earth's are in the plain view (trunks, tributaries, deltas, lakes),
measured against the Earth's; the plain look offered for planets as for the Earth (whether it is offered today has
not been checked).

**Begun (D308, kept; the relief's version is 3).** Measured first: the climate at the cells is not the fault (the
real Earth's land and the planets' get alike); the real Earth's land through our relief and water has the
planets' faults in full, so the fault is the relief's and the water's. The lakes were large hollows, a cell of the
foundation wide, **shut by the relief's last step**, which makes each cell's land its mean height again and so
tilts river valleys shut. Mended (a hollow so shut is a plain): on the 16 planets lakes on 1.7 % of the land (4.5
before; the Earth 1.2), 26.5 % of the land draining to no sea (40.6; 22), rivers of 1,000 m³/s 606 km for each
million km² (524; 1,274), the greatest basin 2.65 % of the land (1.95; 4.4). A planet's detailed land already kept
stays as it was made. **Left in phase 4**: great rivers half the Earth's length and their basins' shape; rivers
on plains side by side in stripes close up (D286); lakes in the wrong latitudes (the relief has no ice-cut
hollows); the plain look in the app for planets (not checked).

**Found on the user's report of wrinkled, lobed coasts (D309).** The lobes are the mouths of small streams drowned
by the relief's long low sea; shortening it does not mend them. Under them: the planets' rivers do not gather
(11 % of the land that drains to the sea lies in basins over 1 million km², the Earth's 38.5 %; twice the Earth's
share in basins under 1,000 km²), because the continents are domes: of the land beyond 840 km from the sea 2 % is
under 300 m, the Earth's 22 %. (Corrected by D310: the next step first written here, low interiors, was checked on
the real Earth's land through our relief and is not the cause of the coasts' faults; it matters for great rivers.)

**Checked on the Earth's land through our relief (D310, asked by the user).** The coasts' faults are the
relief's. The real Earth's coast is more wrinkled at the small size than ours, unevenly; ours evenly lobed. The
greatest difference is phase 2's: shapes of a few hundred km lost and rounded. **Order from here: measure where
the Earth's shapes are lost between its map, its cells and each part of the relief; then mend what the measure
names, each change judged on the Earth's land beside the real Earth first.**

**Measured and mended in part (D311 to D313; the relief's version is 4).** The relief's moving blocks made the
coasts' lumps, and its low sea flooded every small stream's mouth (scalloped coasts). Now the blocks are quiet on
low ground and only rivers over 1,000 m³/s flood their mouths: on the 16 planets lakes on 1.1 % of the land (the
Earth 1.2), 22.7 % draining to no sea (21.9), land in basins under 1,000 km² 7 % (7), rivers of 100 m³/s a third
longer; on the Earth's land the six places 86.8 % as the map (84.7) and the giant basins 31.5 % of the land (24;
the Earth 38.5). **The cost the user accepted**: coasts smoother than the Earth's at the small and middle size,
islands 82 for each 100 million km² (188 before; the Earth 334). **Next, phase 2's work in earnest**: islands,
narrow seas and the coast's wrinkles from causes.

### Phase 5. The whole chain again

Blueprint section 10.1's marks, the app, the long suites; then stage 3 (colour).

## 5. Rules of working

- One change at a time. Every change judged on 16 planets, before and after (one planet says nothing: the same
  seed with a setting a twentieth different is another planet), and on the Earth as test planet.
- Only what helps on the Earth's test is kept; trials not kept are recorded.
- Planets kept in a project are never changed: new laws are a new version of the stage (D269).
- No shape without a cause in the planet's history; no texture to fake detail (D194).
- Pictures for the user at the end of each phase.

## 6. What is not known

- Whether phase 1 can bring the continents to the Earth's number without the sea floor growing too old.
- Whether 2a is fast enough, and whether rule-made arcs and peninsulas look right.
- Rivers and lakes as lines: not measured at all yet.
- How much of C is left once A is mended.

## 7. Asked of the user, and answered

1. The order (the yardstick, then continents, then the regional shapes, then interiors, then rivers and lakes):
   agreed.
2. Making new land may take longer than today's few seconds, perhaps half a minute to a minute (to be measured in
   phase 0): agreed.

## 8. Starting in a new session

`CLAUDE.md` at the repository's root holds the user's standing wishes and the routine.
`research/planet-realism/kit/setup.sh <scratch folder>` rebuilds the measuring bench (its README lists the tools).
The pictures and numbers of section 2 are made again with `plain.py`, `shape2.py` and `hist.ts` from the kit.

## 9. Phase 0: the yardstick, its numbers and the pass marks (D299, D300)

Tools: `research/planet-realism/scripts/phase0/` (the kit's README says how each is run). Pictures:
`research/planet-realism/figures/phase0/`; the whole table: `figures/phase0/table.md`. Sixteen planets (the
Earth-like preset, seeds 1 to 16) made in Node through the whole chain (foundation, relief at 5 km, the engine's
own water on the relief), the Earth as mapped (Natural Earth 1:10m, HydroRIVERS, HydroLAKES, Bird's plates), all
laid on the same grid (10 km) and measured by the same code; south of 60° S left out of every world.

**The marks** are for the middle of 16 planets, set from the Earth's numbers before any change. "Now" is the
middle of the 16 (least to most).

| | The Earth | Now | Mark | Phase |
|---|---|---|---|---|
| **The world's size** | | | | |
| Land masses over 1 million km² | 5 (7 were Suez and Panama cut) | 10.5 (6 to 15) | 4 to 7 | 1 |
| of them from 1 to 10 million km² | 2 | 7.5 (3 to 11) | 4 or fewer | 1 |
| The two greatest land masses, % of the land | 81 | 62 (40 to 86) | 65 to 85 | 1 |
| Solid lands over 1 million km² (necks under 200 km cut) | 8 | 11.5 (6 to 21) | 6 to 9 | 1 |
| Land with nothing wider than 800 km, % | 14.5 | 22.6 (15 to 34) | under 18 | 1 |
| Blocks of continental crust over 1 million km² (at the cells) | 3 | 10 (4 to 14) | 2 to 5 | 1 |
| Plates that move as one, over 1 million km² | 20 | 14 (9 to 31) | 10 to 20 (kept) | 1 |
| The 7 greatest plates, % of the surface | 81 | 94 today, 85 through the history | 70 to 90 | 1 |
| Land under 200 m, %; the land's middle height, m (D298) | 27.7; 400 | 27.4; 395 | 22 to 32; 330 to 470 (kept) | 1 |
| **The regional size** | | | | |
| Long narrow land (under 200 km wide, length² over area 4 or more): pieces over 500 km long | 20 | 5.5 (1 to 11) | 12 or more | 2 |
| Narrow land: length² over area, middle by area | 4.5 | 3.3 (3.2 to 3.5) | 4 or more | 2 |
| Long narrow sea: pieces over 500 km long | 42 | 11 (4 to 19) | 25 or more | 2 |
| Narrow sea: length² over area | 5.9 | 4.2 (3.9 to 4.4) | 5 or more | 2 |
| Islands (300 km² to 1 million km²) for each 100 million km² of land | 334 | 205 (136 to 308) | 230 to 450 | 2 |
| Islands over 5,000 km²: length² over area | 4.1 | 2.9 (2.5 to 3.3) | 3.5 or more | 2 |
| Islands in rows of four or more, % | 57 | 11 (0 to 24) | 35 or more | 2 |
| Seas nearly shut in (straits under 100 km), % of the sea | 3.0 | 0.5 (0.2 to 1.4) | 1.5 to 5 | 2 |
| Coast raggedness by stretch of 640 km: highest tenth over lowest tenth | 2.56 | 2.04 (1.98 to 2.18) | 2.3 or more | 2 |
| stretches very ragged, %; nearly smooth, % | 23; 22 | 16; 17 | 17 to 28 each | 2 |
| The Earth as test planet, six places (Italy, Japan, the Red Sea, the Aegean, South-East Asia, the Caribbean): land and sea as the map | | 81 to 91 % | 90 % or more each | 2 |
| **Rivers and lakes** (the relief's own, at 5 km) | | | | |
| Lakes over 1,000 km² for each 100 million km² of land | 96 | 564 (451 to 705) | 50 to 200 | 4 |
| Land under lakes over 50 km², % | 1.2 | 4.4 (3.3 to 6.9); 6.2 as the app lays them today | 0.6 to 2.5 | 4 |
| Rivers of 1,000 m³/s or more, km for each million km² of land | 1,274 | 626 (371 to 1,034) | 800 to 1,800 | 1, 4 |
| The greatest river basin, % of the land | 4.4 | 1.9 (1.0 to 5.5) | 2.5 to 7 | 1, 4 |
| Land draining to no sea, % | 22 | 30 (26 to 46) | 12 to 28 | 4 |
| Basins over 50,000 km²: the main river's length over the root of the area | 2.51 | 2.14 (2.05 to 2.19) | 2.3 to 2.8 | 4 |
| Rivers of 100 m³/s or more: path over straight line across 100 km | 1.25 | 1.18 (1.18 to 1.19) | 1.2 to 1.35 | 4 |

**The Earth's column read again (D329).** The measure's map of the real Earth had false walls of land one dot
wide across some seas (one cut the Mediterranean in two); mended, the Earth's figures are: long narrow land 19
pieces, narrow land's length² over area 4.3, long narrow sea **35** pieces (not 42), narrow sea's length² over
area 5.6, islands 332, in rows 56 %, **seas nearly shut in 1.8 % of the sea** (not 3.0), solid lands 9, land
with nothing wider than 800 km 14.8 %, very ragged stretches 20 %, nearly smooth 24 %. The marks that leaned on
the false figures are set again: long narrow seas **20 or more**, seas nearly shut in **1 to 3 %** of the sea.
And D329 found that a quarter of the Earth's islands and narrow seas, and nearly half of its long narrow seas
and seas nearly shut in, are the last ice age's work, which the planets do not have.

Not given a mark: where lakes lie (two thirds of the Earth's are beyond 45° of latitude, where ice sheets lay;
a quarter of the planets'); it is recorded each time.

**The Earth through our relief** (its true cells of 240 km handed down, D294's test) loses much of the regional
size by itself: islands 334 to 124, islands in rows 57 to 20 %, seas nearly shut in 3.0 to 0.9 % of the sea, long
narrow seas 42 to 16, very ragged stretches 23 to 11 %. So the regional marks need the relief changed as well as
the foundation.

**Faults found on the way, not asked for** (for phases 3 and 4, recorded so they are not lost):

- **Too many lakes, in the wrong places**: five or six times the Earth's great lakes, a planet's wet lands dotted
  with them (every hollow the relief leaves fills; real land worn by rivers has few hollows but where ice or
  faults made them).
- **Rivers on plains run side by side like a comb** and do not gather; many run dead straight along the grid for
  100 km and more (a known limit, D286); great rivers are half as long as the Earth's for the land (smaller
  continents, smaller basins).
- **A comb of small even teeth on some coasts** (cause E of this plan): the relief's drowned valleys, evenly
  spaced; seen also on the Earth through our relief.
- The plate history is not the same at finer cells: at 120 km a planet's continents break into more pieces (14 to
  19 blocks against 10): some of its rules count cells.

**How long the plate history takes here** (500 million years, one planet): 7 s at 240 km, 40 s at 120 km, 294 s at
60 km. The relief from a finer foundation takes no longer (about 3 minutes on the bench either way).

## 10. Phase 1: what was done and what it reached (D301)

**The laws** (new planets of the second calculation with water; kept planets and every other world as they were):
a welded continent parts in two along one fresh line, as one plate would, seldom and unevenly; subduction may
begin at the old margin of a welded plate too; a weld needs more collision; a parting continent stretches less;
high ground far inland stays dry, and the land dries half as fast with distance from the sea.

**The same 16 planets through the whole chain** (the table in full: `research/planet-realism/figures/phase1/table.md`;
pictures beside it):

| | The Earth | Before | After | Mark | |
|---|---|---|---|---|---|
| Land masses over 1 million km² | 5 | 10.5 | 7.5 | 4 to 7 | at the edge (8 on 64 planets at the cells) |
| of them from 1 to 10 million km² | 2 | 7.5 | 4.5 | 4 or fewer | at the edge |
| The two greatest, % of the land | 81 | 62 | 78 | 65 to 85 | reached |
| Solid lands over 1 million km² | 8 | 11.5 | 9 | 6 to 9 | reached |
| Blocks of continental crust (cells) | 3 | 10 | 4.5 | 2 to 5 | reached |
| Plates that move as one, over 1 million km² | 20 | 14 | 17 | 10 to 20 | kept |
| The sea floor's mean age, Myr (64 planets) | 64 | 75 | 59 | 55 to 75 | kept |
| Land under 200 m, %; middle height, m | 27.7; 400 | 27.4; 395 | 25.4; 418 | 22 to 32; 330 to 470 | kept |
| Land with nothing wider than 800 km, % | 14.5 | 22.6 | 20.6 | under 18 | not reached |
| The 7 greatest plates, % of the surface | 81 | 93.5 | 94 | 70 to 90 | not reached |
| Land over 1,500 m, % (64 planets, cells) | 9.3 | 8.2 | 4.7 | | **worse** |
| Rivers of 10 m³/s or more, thousand km for each million km² | 17.6 | 14.0 | 11.6 | | **worse** |
| Land draining to no sea, % | 22 | 30 | 38 | 12 to 28 | **worse** |
| Land masses over 1,000 km² | 223 | 204 | 165 | | worse |

**What it leaves to the later phases**, more sharply than before:

- **Phase 2** (the regional size) is untouched by it, as expected: its marks stand where they were.
- **Phase 3** (interiors and peaks) now has a named task: **mountains that do not come from crushing continents**.
  In this engine high ground comes only from collisions; the laws before had the Earth's amount of it by crushing a
  fifth of the planet's surface in every history, which is what broke the continents. Ranges along a coast where
  the sea floor goes down (half of the Earth's high ground) hardly rise here; making the crust above a slab
  thicken faster was tried and gave none.
- **Phase 4** (rivers and lakes): larger continents shut more rivers in (38 % of the land drains to no sea), because
  the relief leaves hollows everywhere (the lakes' fault) and land far from the sea is still dry.
- Seen and not mended: the ocean floor's plates have mazy, ragged edges; one welded group still covers most of
  the sphere on most planets; many planets show land at a pole in thin straight strips (cause E).
- **Sixteen planets are too few to judge a rule of the plate history**: their middles wander by a land mass from
  one set of planets to another. Rules were told apart on 64 planets at the cells, then checked on 16 through
  the chain.

## 11. The sea floor's plates: the plan (written 2 December 2026, after D314; not begun)

**Why this, now.** Three things the planets lack are one fault: island chains (D314), ranges along coasts (D305)
and the Earth's few long trenches (D307). An arc or a range is built over tens of millions of years above one
trench. On the planets closing boundaries lie within 300 km of 45 % of the surface and do not stay; and **the
plates are in shreds**: the greatest holds 57 to 69 % of the planet in 16 to 33 pieces, with 54 to 82 million
km² of crust lying apart from its plate's main piece. Six tries at single rules changed nothing (D307, D314):
with plates in shreds a boundary is everywhere.

**What is known.**
- The Earth: about 20 plates over 1 million km², each one piece; the greatest a fifth of the planet; an edge about
  twice a round plate's; trenches 51 thousand km, 34 under continents; closing boundaries near a tenth of the
  planet; the sea floor's mean age 64 million years with half the planets' boundaries, because floor crosses an
  ocean from its ridge to its trench and the oldest goes down first.
- The planets: old floor goes down without regard to its age; subduction begun at a margin cuts all of a plate's
  ocean loose (a stray trench at sea on the far side); small plates are welded for good to a neighbour; old floor
  founders in mid-ocean at every reconsideration. Each was added to mend the one before (D154, D166, D170, D301).

**What is not known.** Which of those rules shreds the plates (it has not been measured through a history);
whether whole plates alone bring the closing boundaries down; whether the floor then stays young.

**The order of work** (each step measured before the next; 64 planets at the cells, then 16 through the whole
chain and the plain view; a new version of the tectonics stage only for what is kept):
1. **Measure the shredding through a history**: at every reconsideration, each plate's pieces and the crust
   apart from its main piece, and which rule made each piece (a split, a capture, a parting, a weld). Tool to
   write: beside `scripts/phase3/plates.ts`.
2. **Whole plates**: mend the rule or rules found, so that a plate is one piece (a piece cut off becomes a plate
   of its own or joins the plate round it). Marks: crust apart from its plate's main piece under 5 million km²;
   the greatest plate under 35 % of the planet; a plate's edge under 3 times a round plate's.
3. **Then the trenches**, with D314's marks: closing boundaries near 7 to 15 % of the planet; over 60 % of them
   closing in the same place 100 million years before; trenches 35 to 70 thousand km, 20 to 45 under
   continents; the sea floor's mean age 55 to 75 million years. The rules already tried and kept as patches
   (`sector.patch`: only the floor facing an old margin begins to go down; `jump.patch`: a trench at sea goes to
   the edge of the continent above; `ahead.patch`) are tried again on whole plates before anything new.
4. **Then what is built on them**: arcs behind trenches at sea (a ridge with land on a tenth to a quarter of it:
   `behind-trench.ts`), the range behind a trench under a continent (D305's squeeze, `squeeze.patch`), judged on
   the plain view with pictures: islands in rows, seas behind arcs, high ground along coasts.

**Step 1 done (D315).** A counter in the plate history (kept as `scripts/phase5/sector-with-trace.patch`), six
planets: of the crust put apart from its plate's main piece through a history, **subduction begun at a margin
puts 150 million km²** (it cuts off all of a plate's ocean floor, which lies in several pieces round and between
its continents), old floor foundering 44, the parting of welded groups 3; plates moving and welding between
reconsiderations take 133 back. No one rule switched off makes plates whole (49 to 59 million km² apart in 85 to
115 pieces either way). **With the margin's rule cutting off one joined stretch only (`sector.patch`) it puts 17
apart, not 150**; foundering then puts 96; with foundering off as well the crust apart falls to 15 to 22 million
km² in 45 pieces (59 to 65 in 115 today). But then too little floor goes down (its mean age 105 million years,
the greatest plate 71 to 79 % of the planet), even with a margin beginning subduction at every reconsideration.
**The next question (step 2's first)**: a trench begun at a margin does not last as a trench under the continent.
Three to ten are begun at each reconsideration, and at the next one, 50 to 90 million years on, trench cells
under continents are 7 to 38 (the Earth's 34 thousand km would be 140) against 43 to 130 at sea. To follow one
such trench through time and see what ends it (the floor before it used up; the continent's edge turned to
ocean floor; the plate's motion changed), before any rule is written.

**That question answered, and the plan turned (D316).** A trench begun at a margin ends because its floor is
small and is used up in 20 to 45 million years (after the rule that sets the motions has turned it aside at
birth); no form of the one-stretch rule is kept. Following it showed **three faults below the rules, in the step
that moves the plates**: (1) a jagged edge is read as closing where plates only slide; (2) at a trench at sea
both plates go down by turns, cell by cell, so both are eaten, no arc can grow, and twice the Earth's floor is
consumed; (3) a trench cell is marked only in the step that consumes a cell there, an eighth of the time, so arcs
get an eighth of their crust. With (1) and (2) mended in trial the plates are whole and the ridges and trenches
near the Earth's lengths. So the steps are now: **2a** fault 1 mended (`wide`), through the chain; **2b** one
plate going down at a trench (`polar`), with the rules above it set again so the floor's age and the continents'
parting hold (the floor then grows old, 94 million years, because trenches take floor of any age: the open
question of this step); **3** as before, few trenches that stay, now with whole plates; **4** arcs fed at every
real trench cell at a rate that holds the planet's crust, and the relief's part (an arc is narrower than a cell).
The marks of this section stand; D314's "within 300 km of a closing boundary" is to be measured again by the
boundary's direction over 3 rings (its first measure counted sliding on jagged edges as closing).

**Step 2a done (D317).** `wide=3` through the whole chain on 16 planets: the plain view the same within what 16
planets tell, the foundation's marks better. Ready as `scripts/phase5/wide-final.patch`; it goes into the app
with step 2b as one new version of the plate history.

**Step 2b tried once through the chain, not kept (D318).** One plate going down at a trench, the Earth's speeds,
welds parting at every reconsideration and arcs at half the law's rate: near the Earth's ridges and trenches at
the cells, but in the plain view fewer, more gathered lands and no more islands. The order from here: `wide` and
`polar` at today's speeds with the continents' parting set again until phase 1's land marks hold; then old floor
first; then arcs with the relief's part.

**Steps 2a and 2b in the app (D319).** `wide` and `polar` at today's speeds, welds parting at 0.6 of the
reconsiderations: the lands nearer the Earth's through the chain, plates far more whole, trenches 78 thousand km
(107 before; the Earth 51). **The mark for the floor's age is missed (94 Myr).** Left of this section: old floor
first (step 3's trenches that stay, with it), and step 4, the arcs.

**The floor's age mended (D320).** Old floor goes down at the continents' margins as great plates (the floor cut
off takes the welded plates of sea floor behind it, aimed at its continent, at every reconsideration): 64 Myr in
the middle of 64 planets, 41 of them within the mark. Trenches are 72 thousand km (the Earth 51), 20 of them
under continents (34). Left: step 4, the arcs, now in the relief (its arc stands too near the trench and too
low; judged on the Earth's trenches first).

**Step 4 done in its first form (D321).** Arcs are fed in every step wherever sea floor goes down, at the law's
rate at sea, thin arcs going down with their plate; the relief's arc stands where the Earth's do. Islands 154 for
each 100 million km² of land (88 before; the Earth 334), islands in rows 17 (3; 190). What this section set out
to do is done but for its marks on trenches (72 thousand km against the Earth's 51; 20 to 24 under continents
against 34) and the greatest plate (38 %). The next work is chosen from what is left in the plain view: islands
still under half, coasts' small wrinkles, large lakes, and the boundaries the planets lack (rifts on land,
collision belts).

**What must not be lost on the way** (phase 1's and D306's gains): land masses over 1 million km² 4 to 7, the two
greatest 65 to 85 % of the land, blocks of continental crust 2 to 5, the land's levels.
