# Brief for step T3: the look of towns and cities (28 December 2026)

**Read first**: `CLAUDE.md`, `docs/STREAMS.md`, `docs/streams/flat-city.md`. Then, beside this brief:
`BUILD-PLAN.md` (part 3.14 and step T3 in part 4), `DESIGN.md` (sections 0 and 9), `STUDY-what-exists.md` (part 4,
how it is drawn today), `STUDY-others.md` (part 4, rules of thumb for the look), `trials/town/draw.js` (a
throwaway drawing whose look the user liked: sheets 4 and 6), `trials/tour/NOTES.md` (today's faults), sheets
1, 4, 6 and 8.

**The user's words that rule this step** (28 December): "the actual city, like the buildings, the roads, how
they look … so it doesn't just look like its repeating … the graphics, the building, the art, the aesthetic
needs great improvement"; "the priority is modern and future cities, not medieval towns. But those are a second
priority"; "it doesn't need to be perfect, it just needs to work according to the plan"; "I am running out of
usage … save periodically".

## Build exactly this

Buildings and streets **drawn by their size on screen** (`DESIGN.md` 9's table), in the software's plain look:

1. **Close** (under about 2 m a pixel): roofs lit and shaded by the map's one light, each building's tone and
   roof varied by lot from its own id inside its kind's range (no two alike, none loud); **shadows as long as
   the building is high**, so towers and slabs read as tall; flat roofs for towers, slabs, sheds; ridged roofs
   for houses and rows.
2. **Middle** (2 to 6 m): footprints; rows kept; the smallest enlarged, not dropped.
3. **Far** (6 to 25 m): blocks tinted by how built they are; main streets. **Further**: the built-up area as a
   tint under the main roads (sheet 8 shows today's far view: a brown shade under a road grid). It must be
   drawn without opening the buildings (a small "how built" picture kept with each packed square).
4. **Two looks for towns**: Lit roofs (on the terrain view) and Plan (plain footprints). Today's colour looks
   go on working.
5. **A kept map keeps its present drawing** until the user picks the new one: the drawing has a version kept
   with the map; new maps get the new one.
6. **Mended on the way** (each small): a house drawn near a slanting street becomes a sliver (12 × 10 m drawn,
   2 × 15.6 m made); the small bar that appears after each building swallows the next drag and the wheel.

**Modern first**: judge on a city made with today's Fill templates (towers on a grid, blocks round courtyards,
row houses, houses on lots, slabs) with Skyline heights; then on "Old town inside a wall".

## Not in this step

More looks (Figure-ground, Night, Heights by colour); kept trees and fields; anything that makes or changes
streets and buildings.

## Another session works beside you

Step T1 (the builder) runs at the same time on the same branch and owns the making of streets and buildings (new
files in `src/domain/`, Fill's door). **You own the drawing** (`flat-draw.ts`, the looks). Shared files
(`store.ts`, `MapView.tsx`, the schema): the least change. Both sessions append to
`docs/streams/flat-city-decisions.md`: when a push is refused, fetch and merge, keeping both sides. **Your
decision numbers: D8050 to D8069.** Your line on the area's page is the bullet "**Look and land track**": keep
only that one true.

## Good enough when

- One modern city and one old town at five sizes on screen (0.3, 1, 4, 12 and 40 m a pixel), before and after,
  from the test browser at 1,916 × 1,118: towers read as towers, rows as rows, the far view as a city and not
  as specks or a brown shade.
- As fast as today on the city of 2.3 million buildings (`docs/research/city-maps/kit/big-city.cjs`; dragging,
  within a tenth of today's frames a second: say both numbers).
- A map made before opens with the same picture as before (compared).
- Type check, `npm test`, build, `e2e/city-maps.e2e.ts`.
- **Pictures** saved under `trials/T3/` (JPEG, under 400 KB each), named in your report. Not perfect is fine:
  list the faults you see instead of chasing them.

## Saving and ending

Commit and push to `claude/flat-city` after each working piece and at least every half hour (`[skip ci]` in every
title), with the "Look and land track" bullet saying what works, what is half done and what comes next, so that
another session can carry on if usage ends. At the end: decision entries (short), join as `docs/STREAMS.md` step 4
says, and one message to the parent: what works, what does not, the pictures' paths, the faults seen.
