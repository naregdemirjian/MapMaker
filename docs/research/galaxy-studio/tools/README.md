# The planning's scripts (D488)

Small scripts the Galaxy Studio plan measured with, kept so a later session can run them again. They import the
app's code by absolute paths (`/home/user/MapMaker/src/...`); run the TypeScript ones with `node <file>`.

| File | What it measures |
|---|---|
| `ride.ts` | The prototype of star systems riding the galaxy: each system placed from its own random numbers in the galaxy's own frame (share of the radius, its arm chosen by weighted rendezvous, its offset in arm widths), against today's rule on the same edits |
| `move.ts` | How far today's star systems move, and how many keep their names, when one setting changes (the 27,900 light-years) |
| `time.ts` | Today's catalogue of 5,000 systems, the dust and 200,000 single stars, timed in Node |
| `ride-measure.ts` | Step 3b's measures (D902): neighbours kept for 1° of winding over many galaxies and windings; twelve realms of 28 held through every change the studio makes, then 7° more (none cut off, by realms.mjs's rule and the map's); 500 random designs to the settings' far ends (everything finite, every arm drawn, every system placed and named once, realms whole after a random change). `node ride-measure.ts [designs]` |
| `realms.mjs` | Whether realms (a held system and its nearest neighbours) stay whole with `ride.ts`'s rule when arms or rings are added |
| `chorus.py` | Surprise me's variety: how many different pictures a family-at-equal-chance rule gives |
| `measlib.py` | The look's measures of a picture: fine structure at three scales, colour by region, red knots, dark detail (kept, with knots from 3 px and the new measures, in `../kit/measure.py`, D903) |
| `exp9.py` | The four Hubble spirals (M51, M101, NGC 1300, NGC 4414) measured at the judging scale; its paths are the planning session's. Step 4a's kit (`../kit/run.py`) does the same with the photographs it keeps, and its figures come back to the digit |
| `harness.ts`, `engine/` | The engine prototype run in the test browser: the quick picture against the 3D, map and draw timings (`engine/run*.log`, `engine/measurements.log`). Bundle `harness.ts` into `engine/harness.js` (one file, for the browser), then in `engine/` run `node shoot.mjs jobs1.json`. Not `e2e/harness.ts` |
| `sheet_sim.py` | The 3D's steps through the plane simulated for one ray (D491): why it dims the thin sheet of young stars more than the dust in front, which the quick picture copies |
