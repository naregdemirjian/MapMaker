# Weathering a flat map's land with the planet's engine: a picture trial

`SHEET.jpg`: rows = scenes and the brush, columns = before | after | after with the engine's rivers. Single pictures: `app/`.
Made by `weather.ts` (`r2.json`), `tour.mjs`, `sheet.py`. Engine, `recipeHeights` and app unchanged; no tracked file touched.
Seed 7, base 20, sea 0. Heights read back from the app: right to under 0.0001 m.
Scene 3 has cells of **5 m** (1,200 x 800): that is what the app gives 6 x 4 km, not 6 m.

## Settings (round 2 of 2; one set for all scenes but Sc)

| | |
|---|---|
| K, dt, steps, m | 1e-5, 20,000 years, 30, 0.5 |
| Water | 0.5 m a year, the same everywhere |
| G (settling) | 0.3 |
| Sc (steepest slope) | 0.25 at 500 m cells; 0.6 at 5 m |
| channelCells | 10 |
| Creep | 0.05 cell² a step |
| Isostasy | off |
| Uplift | not by starting height: each step raises land where its **broad mean** (box ±20 cells, twice) has fallen below the start's, a fifth of the lack a step. Valleys cut, the broad heights stay |
| Hollows, before the first step | half filled, then a way out cut down to them |

K x dt has no length in it, so the same numbers work at 500 m and 5 m cells. The "years" mean nothing at 5 m.
Round 1 (channelCells 4, creep 0.02, G 0.5, hollows left alone): all valleys equally fine, closed hollows filled to
flat floors with combs of grooves, pits up to 180 m deep. Not used.

## Times (Node, WebAssembly, one thread; the app was not timed)

| | Cells | A step | Whole run |
|---|---|---|---|
| 1. Region | 700,000 | 0.33–0.36 s | 11–12 s |
| 2. Region, coast | 700,000 | 0.27–0.30 s | 9–10 s |
| 3. 6 x 4 km | 960,000 | 0.51 s | 17 s |
| **Brush window, 256 x 256** | 65,536 | **0.015–0.017 s** | **0.59–0.67 s** |

The run includes the grid's graph and holding the broad heights. The window was run once warmed up.

## What held

| | Mean before → after | 95 of 100 below | Highest | Coast cells changed |
|---|---|---|---|---|
| 1 | 252 → 251 m | 513 → 514 | 661 → 674 | no sea |
| 2 | 406 → 409 | 547 → 549 | 649 → 669 | 0 of 700,000 |
| 3 | 45 → 45 | 73 → 73 | 90 → 90 | no sea |

Branching valleys with ridges between them, at 500 m and at 5 m cells. No terraces on the hills.
The coast cannot move, because sea cells are held: so no drowned valleys, deltas or bays either.

## Faults seen

1. **Flat ground: rivers run straight along the grid's eight directions**, in combs (all scenes; worst on scene 1's
   plains, scene 2 inland and scene 3's large plain). It is the routing over filled, level ground. The engine's rivers cannot
   be shown there as they are. The final routing for the pictures also left out the engine's random choice of way
   (`pick`); the weathering used it. Not tried: whether that choice alone mends it (level ground offers it little).
2. **Scene 2 inland loses character**: its ground is mostly closed hollows (235,000 cells). They become flat floors
   between thin ridges, with a few straight steps and grooves along the grid. The hills are not worn down but the land
   between them is levelled.
3. **Pits are left**: scene 1: 168,000 → 25,000 cells, deepest 39 m; scene 2: 235,000 → 53,000, deepest 69 m; scene 3:
   190,000 → 21,000, deepest 7 m.
4. **Dotted diagonal valleys** close in: a stream one cell wide on a diagonal is drawn as a string of beads. Seen
   in scenes 1 and 3 and the brush.
5. **All streams are about as dense**: hills look evenly combed, more like badlands than a mix of rocks. K varied by
   place would help (not tried).
6. **Brush edge**: no step or wall, but the valleys fade out within the band and do not join the smooth land's
   own; on the plain a faint line shows at the right. Water from outside the window is not counted. The largest change
   within the band was 103 m. (K, uplift and the hollows' cutting were faded over the 15 km as well as the result.)
7. Valleys are 1 to 3 cells wide, so on a region a valley is 0.5 to 1.5 km at least.

## View

**Can a brush's window be weathered in about a second? Yes for 256 x 256 cells**: 0.6 s here, in a worker, after the stroke is
let go, not live under it. Time goes by cells: 512 x 512 should take about 2.5 s (reckoned). A brush that covers a whole region
takes 10 s and needs a progress note or coarser cells first.

**Can water-cut valleys be promised? On hills and slopes down to a coast, yes.** On plains and inside closed basins not yet:
that needs a way for water over level ground that does not follow the grid (for instance a small random tilt before
routing, and bends for drawn rivers), and a choice whether a hollow becomes a lake, a plain or a valley.
Judged on one seed and by my eye alone. The user's eye decides.
