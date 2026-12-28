# Brief for step T1: the builder (28 December 2026)

**Read first**: `CLAUDE.md`, `docs/STREAMS.md`, `docs/streams/flat-city.md`. Then, beside this brief:
`BUILD-PLAN.md` (part 3.5 to 3.8, 3.10, and step T1 in part 4), `DESIGN.md` (sections 0, 3, 4, 5, 6, 11),
`STUDY-what-exists.md` (part 3, the city tools as they are), `trials/town/NOTES.md` with `gen.mjs` (a throwaway
builder whose methods worked: take the methods and its lessons, write the code anew), sheets 3 and 4.

**The user's words that rule this step** (28 December): "the priority is modern and future cities, not medieval
towns. But those are a second priority"; "it doesn't need to be perfect, it just needs to work according to the
plan"; "I am running out of usage … save periodically … If we do run out of usage then we will just continue
where we left off."

## Build exactly this

A builder that turns **a painted part** (an outline, a way of building, a roll) **on the real ground** into
ordinary streets and buildings, as pure functions in `src/domain/` (ground window, lines, areas and a seed in;
things out), so that it runs in Node tests and can run in a worker.

1. **The street net** read from lines (`netOf`: junctions, stretches, blocks), `DESIGN.md` 3.
2. **Quarter by quarter**: main streets split a part into quarters; where side streets may join a main street
   is settled from that street alone, so quarters can be built in any order and one alone (`DESIGN.md` 11).
3. **Stages** (`DESIGN.md` 5): site (slope, water); main streets by cheapest ways (`connectWay`); side streets
   by pattern; plots cut from the blocks' true shapes (not walked along streets); buildings by the way's mix;
   landmarks and edges only as far as time allows.
4. **Patterns, in this order**: grid (a lattice at any angle, turned to the nearest main street, bent with the
   ground), rings and spokes by numbers, closes, tangled, along the slope. Houses first (villages) last.
5. **Ways, in this order**: the seven modern fill templates the app has (`FILL_TEMPLATES`: towers, courts, rows,
   lots, closes, lanes, slabs), their recipes' numbers carried over as they are; then old centre and old town;
   then village. The density paint (D405) is read.
6. **Remembered**: a built part keeps outline, way, numbers, seed and version as today's remembered fill does
   (`Filled`, D407), its things carry their part and a stable key, hand-changed things become the user's own as
   today. Things are added packed (`addThings(..., { packed: true })`), one Undo.
7. **A door in the app**, the smallest that shows it: for instance a choice in today's Fill ("on the land") for
   an outlined area, with a preview of the streets before Build. The real Town tool is step T2: build no panel
   for it now.

## Not in this step

The Town tool (T2); the look (T3, see below); ground works (T4: do not change the ground); the background queue
and its progress note (T6: only keep the functions pure and per quarter); templates (T7); railways, levels,
large sites.

## Another session works beside you

Step T3 (the look) runs at the same time on the same branch and owns the drawing (`src/domain/flat-draw.ts`,
`flat-looks.ts` and what draws buildings and roads). Do not edit those. Shared files (`store.ts`, `MapView.tsx`,
the schema): the least change. Both sessions append to `docs/streams/flat-city-decisions.md`: when a push is
refused, fetch and merge, keeping both sides. **Your decision numbers: D8030 to D8049.** Your line on the area's
page is the bullet "**Towns track**": keep only that one true.

## Good enough when

- On a city map with hills and sea ("Sea to the west"), a part of about 2 km² built with each of three modern
  ways, one of them across a slope, and one part by rings and spokes: no building on water, in a street or in
  another; no loose street ends; streets over their kind's limit are counted and said.
- The same wishes give the same things twice (compared); one part built again leaves every other thing
  identical.
- A square kilometre in about 4 s (say what it is).
- Kept maps open the same (`DESIGN.md` 0); type check, `npm test`, build, `e2e/city-maps.e2e.ts`.
- **Pictures** from the test browser at 1,916 × 1,118, three zooms of each built part, saved under
  `trials/T1/` (JPEG, under 400 KB each), and named in your report. Not perfect is fine: list the faults you
  see instead of chasing them.

## Saving and ending

Commit and push to `claude/flat-city` after each working piece and at least every half hour (`[skip ci]` in every
title), with the "Towns track" bullet saying what works, what is half done and what comes next, so that another
session can carry on if usage ends. At the end: decision entries (short), join as `docs/STREAMS.md` step 4 says,
and one message to the parent: what works, what does not, the pictures' paths, the faults seen.
