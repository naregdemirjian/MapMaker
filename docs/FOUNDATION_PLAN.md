# The foundation, judged in the plain view: diagnosis and plan

Written 1 December 2026, before anything is built, at the user's request ("plan, plan and more planning"). The user
wants invented planets to be as good in the **plain view** (the Earth's plain map: land, sea, the coast's line,
rivers, lakes) as in the satellite view. The plain view has nothing to hide behind: the shapes of the land are all
there is. So the foundation is judged there.

**Agreed by the user on 1 December 2026** (the order of the phases, and that making new land may take up to about
a minute): start at phase 0. Nothing in this document is built yet. It replaces the short list in `PLANET_STUDIO_PLAN.md` (step 16's row) as the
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

## 3. The causes

**A. Too many plates, so too many pieces of continent** (the world's size). Measured above. Read in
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

In the plate history's rules for splitting and fusing (`reorganise.ts`), nothing else:

- the number and sizes of plates as the Earth's (a few great, many small: Bird 2003), through the whole history
  and not only at its end;
- continents that come together as often as they part (the supercontinent cycle), so that today's planet has
  some four to seven great land masses, the two greatest holding most of the land;
- the sea floor's age kept where D166 and D170 set it (mean about 64 million years): fewer plates make older floor,
  so both are tuned together.

Marks (16 planets, their middle and spread): land masses over 1 million km² 4 to 7; the two greatest 65 to 85 % of
the land; blocks of continental crust 2 to 5; plates over 1 million km² 10 to 20; the 7 greatest over 75 % of the
surface; land with nothing wider than 800 km under 20 %; D298's levels kept (land under 200 m, median height, sea
beside land). Expected besides, to be measured: fewer mountain belts, lower peaks, wider interiors, longer smooth
coasts.

### Phase 2. The regional size (50 to 1,000 km)

Which way is decided by phase 0's experiments. In order of preference:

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

### Phase 3. Interiors and peaks

After phases 1 and 2, measured again: ground between 500 and 1,500 m, low land far inland, peaks. Then what is
still wrong: broad swells and basins that move with the plates (D298's fixed ones were worn away), crust that
cannot stand higher than rock bears.

### Phase 4. Rivers and lakes as lines; the plain view in the app

The planet's rivers and lakes drawn as the Earth's are in the plain view (trunks, tributaries, deltas, lakes),
measured against the Earth's; the plain look offered for planets as for the Earth (whether it is offered today has
not been checked).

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
