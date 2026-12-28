# Can today's app hold a city of 100 x 100 km with 10 to 12 million buildings? (28 December 2026)

Answer: made, saved and drawn, yes, at 11.0 million. Reopened, no: 9.3 million opens, 11.0 million does not.

## Method
- `scale.cjs` (here), after `docs/research/city-maps/kit/big-city.cjs` (the kit of D428): same pattern of streets and
  houses, same seed, same door (`addThings(..., { packed: true })`), 100 squares a step. Map 100 x 100 km, accepted by
  the form (the code allows 5,000 km across, flat.ts:359), ground made ("Rolling hills").
  Run: `node scale.cjs <label> <city side km> <density> <port>`. Fresh server, browser and project for each step.
- City side and density: 50 km / 2; 74 km / 2; 100 km / 2; 100 km / 2.4 (a fifth denser than the record).
- Machine: 4 cores, 15 GB memory, 14 to 15 GB available before each step, no graphics card. Chromium headless, 1,916 x 1,118 (map canvas 1,278 wide).
- Frames a second: requestAnimationFrame counted over 3 s while the mouse drags the map (as D428). This says how often
  the page kept time, not that each frame was freshly drawn. The map's shift was logged in the last two steps: it moved.
- "Made" includes the saving of every step to disk. One run a step (2.3 million: two, 15.8 s the first time).
- Memory: page = resident memory of the page's process; JS = JSHeapUsedSize (rises and falls with garbage collection).
- All looked at in the plain look; heights, tilt, editing, search and exports were NOT measured.

## Results
| Buildings (roads) | City | Made and saved | project.db | JS after making / reopened | Page process, most seen | Server, most seen | Reopen: read / map on screen / whole city drawn | Frames: whole / 10 km / 500 m |
|---|---|---|---|---|---|---|---|---|
| 2,317,775 (62,500) | 50 km | 14.6 s | 175 MB | 0.5 / 0.5 GB | 2.0 GiB | 0.4 GiB | 2.1 / 2.8 / 4.9 s | 61 / 61 / 61 |
| 5,075,023 (136,900) | 74 km | 36.7 s | 371 MB | 0.6 / 0.9 GB | 2.7 GiB | 0.8 GiB | 3.4 / 4.1 / 8.6 s | 61 / 61 / 61 |
| 9,273,087 (250,000) | 100 km | 67.6 s | 671 MB | 1.0 / 1.4 GB | 3.5 GiB | 1.4 GiB | 5.6 / 6.2 / 13.5 s | 54 (5 frames over 50 ms, slowest 97) / 61 / 61 |
| 10,997,015 (250,000) | 100 km | 78.6 s | 790 MB | 1.2 GB / - | 3.3 GiB | 0.9 GiB | FAILED after 2.2 s | 54 (5 over 50 ms, slowest 109) / 61 / 61 |

A write-ahead file of 12 MB stands beside each project.db. After a zoom, the 10 km view took 4.5 to 7.4 s to be reached
and complete, the 500 m view 3.2 to 3.5 s (the test's own zooming, some 120 ms a notch, is in these).

## The failure
Opening the 11.0 million again: server error 500, "RangeError: Invalid string length" at ProjectDb.snapshotJson;
the app says "Could not open the project: Invalid string length". The file itself is sound (SQLite quick_check ok, all
11,247,015 things counted in it). Nothing warned while it was made and saved.
Cause: the whole project is joined into one text; the engine's longest text is 536,870,888 characters. Measured
(`jl.cjs`): 118.5 / 252.6 / 456.8 / 538.6 million characters for the four steps. So 11.0 million is over by 0.3 %; between
the last two steps a building costs some 47 characters, which puts the edge at about 10.9 million (worked out, not run).
That is for this pattern: plain four-cornered houses without names. More corners, names or other data take more characters each.
Memory was not the limit on this machine.
First attempt at step 1's reopening failed through the test script (it did not press "Continue" on the project page); mended.

## Pictures
<step>-whole.png, -10km.png, -500m.png, -reopened.png. The whole-map view shows the city as a shade of brown, darker
toward the middle, under a grid of main roads that dominates it; at 10 km rows of houses are seen; at 500 m single ones.
c-11M-reopen-failed.png: the message.

## Code facts
- All squares are in memory at once, as packed text: chunksOf (src/domain/flat-chunks.ts:55) lists every row of the world.
  Unpacked by view: chunksIn picks the squares in view, chunkThings keeps the last 360 unpacked (KEEP, same file).
  The far form (chunkFar) is kept for every square once seen from far.
- On disk: a folder <Name>.mapmaker with one SQLite database, project.db (src/server/db.ts:97); one row a square in
  flat_chunk, its things as JSON text (src/world-model/schema.ts:186).
- Read whole on opening: snapshotJson joins all tables into one JSON text (src/server/db.ts:259), sent in one answer
  (src/server/http.ts:503), read as one text and parsed (src/ui/api.ts, call), all rows put in memory
  (src/ui/store.ts, openProject; src/world-model/world.ts, fromSnapshot).
