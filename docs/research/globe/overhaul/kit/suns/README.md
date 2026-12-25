# Step 5b's kit: two and three suns, in the app

Pictures and times of planets with several suns, made as the user makes them: a "Custom solar system" map with its stars, a
planet on it with "Make its map too" ticked, that planet's map opened, the globe chosen with the View button. Nothing of
the kit is in the app.

- `systems.mjs`: the four systems (`home` two suns as bright as each other; `three`; `giant` a red giant near by with a
  white star round it; `forge` a hot world between an orange star and a white one).
- `scenes.mjs`: the views of the sheet, by system. The moment is found by how far apart the suns stand in the sky.
- `photographer.mjs`: makes the system and its planet once (`KEEP`), then takes the views as stills. Its head says all it can do.
- `times.mjs`: the views timed with the system's suns and with one star.

From the repository's folder, after `node scripts/build.mjs`:

    K=docs/research/globe/overhaul/kit/suns
    KEEP=<folder> node $K/photographer.mjs "$PWD" <out> 5071 home $K/scenes.mjs

With `RELIEF=1` the planet's land is made in detail first (three minutes more, once). `STAY=<folder>` keeps the page open for
more; the quickest way to work.

**The same views as an older build draws them**: copy the kept folder, run the photographer on the older build with
`KEEP=<the copy>` and `AGAIN=<out of the first run>`: the same cameras and moments.

**Times**: put `{"times": "<times.mjs>", "size": "640x373", "rounds": 8, "n": 2}` into the `STAY` folder, nothing else running;
then `python3 -I ../bodies/costs.py <out>/costs.json`.

**One star as before**: `../bodies/programs.mjs <repository> <older copy>` (its programs letter for letter), `../bodies/same.mjs`
(13 views, dot for dot, with `../air/same.py`).
