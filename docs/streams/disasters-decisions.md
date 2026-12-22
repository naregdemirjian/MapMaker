# Disasters and effects on a map: decisions (D13000 to D13999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D13000. The rules: `docs/STREAMS.md`.

## D13002: Many at once: a brushed attack as one thing with a look; thousands drawn on the graphics card (22 December 2026)

**Why.** The user: "See how it would look if there were thousands going off at the same time ... Do this with all the
different views"; "if multiple happen at the same time, for anything, it looks extremely repetitive"; their
appearance "when a lot of them is happening, is a top priority". The plan's step 2. Step 1's 300 were weak: Realistic
too quiet far out, Rings 300 like circles, Symbol's signs piled up.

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
- Kept maps: `step-1/kept.mjs`, 13 photographs before and after the step the same to the pixel, a kept brushed
  thousand among them. A film (`step-2/film.mjs`): five frames of 1,000 strikes made three times, the same to the
  point (a fault found by it and mended: the first frame after a change of size read the wrong picture).
- Our drawing a frame, software graphics (marks 60 and 120 ms): **1,000**: Symbol 20 to 34 ms, Realistic 22 to 45,
  Rings 19 to 42, close in with the screen covered 74 (misses by 14). **5,000**: Symbol 24 to 50, Realistic 25 to 83,
  Rings 18 to 89. Of it our own counting 1 to 3 ms; the rest is the software card filling and handing over the
  picture. On the user's computer (marks 4 and 8 ms): a guess that it passes, not measurable here.
- A look given to 5,000: 10 to 13 ms. In the interface: brushed, chosen, a look pressed, one undo
  (`step-2/ui.mjs`). `npm test` 1,738 pass; type check; build.

**Tried and not kept.** Canvas 2D for thousands (20 to 44 ms at 300). Rings far out as a mark each. The summed
layers laid over the whole screen (85 to 107 ms: now only where stamps reach).

**Not done, known.** A strike cannot be taken out of an attack; its strikes are air bursts and get no names; a
picture wider than 4,096 points is drawn softer; with smoke and fallout at 1,000 a frame was 100 to 137 ms from
country size inwards. The globe keeps its picture after a look is changed while it is open (the globe's own).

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
