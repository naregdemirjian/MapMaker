# The town prototype: notes

Input: `input.json` (areas, marks, seed) and the app's own heights. Run in this order: `probe.mjs` (heights from the app), `mkland.mjs` (the bay), `gen.mjs` (the town, `counts.json`), `shoot.mjs` (the app's Terrain pictures), `pics.mjs` (the drawing, `draw.js`), `check.mjs` (independent check). Two rounds of tuning were used.

## Real
- The heights are the app's (`coast-west`, seed 7, relief 110), with the bay cut in; the ground in every Terrain picture is the app's own picture of them. The land came back right to 0.3 m; land plus works to 1.1 m (3 cells over 1 m).
- Every street, plot, building, wall run, tower, gate, pier and tree is placed by rules. None was placed or moved by hand.
- The same input gives the same town (built twice, compared). With the Hill quarter built again as a grid, all other streets (Main, Harbour, Old town, Outskirts), the wall and all other buildings are identical (compared).
- Checked apart from the builder, on 2,901 footprints (wings counted): none on a street's centre line, none on the wall, none with its middle inside another, no side street with a loose end. In the grid variant 4 footprints lie on a street's centre line.
- The works are a separate layer (`raw/diff.f32`); the land is untouched (`raw/land.f32`).

## Changed from the brief, or helped
- **The bay's rule alone gave an impossible site.** Cut into 50 m hills it left a slope of about 45 degrees all round the bay. I let the land behind the head down towards the water over about 600 m (its heights multiplied down) and smoothed the shore a little. Without this there is no harbour town here. A real coast brush needs this "approach" as a setting.
- The areas were chosen by me after looking at the land: Old town 605 x 739 m, Hill quarter 319 x 523 m (the brief: 500 x 400), Castle 154 m. The harbour strip is about 80 m deep on average, not 120, and part of it is over water, which is filled for the quay.
- The castle's knoll is found by a search, but the search was nudged towards the north-east side of the town. The bay's head is given to it as a point.
- The wall's line comes before the streets, not after, so that streets and houses keep clear of it. A lane inside the wall was added: it gives lanes somewhere to end.
- The castle and quay streets are made to stay inside the wall (in round 1 the castle's street left by one gate and came back by another).
- The Old town got an extra step: a lane through the middle of each block still too large.
- Grade limits give way where they would need more than 3 m of cut or fill: about 300 m of 10,600 m of main road and 360 m of 17,100 m of side street stay too steep (worst 37 % and 64 %, on short pieces). Stairs may reach 50 %.

## Faked, or drawn only
- Roofs, ridges, chimneys, church, town hall, castle, garden beds, paving and window lights are drawn on simple footprints. Building heights are drawn by lot; shadows are flat (they do not climb walls or follow the slope).
- The town is drawn over a photograph of the app, not by the app. The three other looks have no relief.
- The land's 5 m cells are too coarse for house pads and lanes 4 m wide.

## Faults still to be seen
- Picture 6, right: the works look bumpy, like dimples, over the whole town: thousands of small pads on 5 m cells. In F2 and F3 the houses hide most of it.
- Old town: several long open strips inside blocks (north, and south-east of the market); some lanes form tiny blocks or loops; a few bare lane pieces without houses; open ground behind the town hall.
- The lanes near the castle and the open slope south-west of it look unplanned.
- Roads north and east share one gate, so the wall has two gates, and the east road loops round the castle hill.
- The main street east of the market wiggles (the 15 m grid of the path search shows).
- Farm tracks have straight pieces and sharp corners and do not follow the land.
- The wall turns in and out at the castle: a user would expect it to run round more simply.
- Harbour: a small spit of land stands outside each end of the quay; one short warehouse; piers all alike.
- Old-town roofs are all close to one red: at F2 the town reads as one mass.
- Grid variant: rows are very regular, 4 footprints on a street line, a short stub at the north, and it ignores the slope (as such grids do).
- F1: the open strips show as green holes in the town's tone.
- Picture 2: areas are the smoothed shapes; the outskirts' edge is ragged near the shore.

## Timings (this machine, Node, one thread, first run)
Whole town about 2.1 s: site 0.5, main streets 0.5, side streets 0.2, plots and buildings 0.8, ground works 0.1, wall 0.03 (exact figures in `counts.json`). The variant run also built the whole town; the time for one part alone was not measured.

## In a real build
1. Ground works need a finer layer (1 m) under a town, or pads merged by row into terraces; only streets, squares and quays should go into the 5 m land.
2. Find the blocks between the streets as real shapes and divide those into plots, instead of walking along streets: this removes the open strips and tells where another lane is needed.
3. Keep a proper street graph (junctions, no thin triangles, smallest block size), and smooth main streets against the land, not only for looks.
4. Each part keeps its own seed and its joins on its edge (it worked: this is what let the Hill quarter be rebuilt alone).
5. Show warnings where the land is too steep for what is asked, and offer to ease the land, rather than failing silently.
6. Draw it with the app's own building and road things, so that every house can be edited.
