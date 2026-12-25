# Step 5c's kit: the other worlds in a planet's sky, in the app

Pictures, times and proofs of planets with neighbours, made as the user makes them: a "Custom solar system" map with its star,
planets and moons, "Make its map too" ticked for the worlds stood on, that map opened, the globe chosen with the View button.
Nothing of the kit is in the app.

- `systems.mjs`: the systems. `vesh` (a planet with a big near moon and a sister; a giant with a mapped moon, Fern), `pair` (two suns
  like ours close together and a near moon), `twins` (a white sun and a far red giant, a near moon), `luna` (a planet with a moon as
  the app offers it: the measures of ours), `solar` (the real planets, with their own moons).
- `scenes.mjs`: the views of the sheet, by system. The moment of each is looked for by where the worlds stand (`when`). `odd.mjs`:
  rare cases, on `luna` with other neighbours put round it. `sheet.json`, `more.json`: the two sheets (`../bodies/sheet.py`).
- `photographer.mjs`: makes a system once (`KEEP`), then takes the views as stills. Its head says all it can do.
- `times.mjs`: what four balls and eight with six shadows cost, against the same planet without neighbours.
- `programs.mjs <older copy> <repository>`: every program of before compared letter for letter with today's.

From the repository's folder, after `node scripts/build.mjs`:

    K=docs/research/globe/overhaul/kit/moons
    KEEP=<folder> STAY=<folder> node $K/photographer.mjs "$PWD" <out> 5071 vesh $K/scenes.mjs

**The page kept open** (`STAY`): it takes a job whenever a file `<name>.json` is put into that folder and writes `<name>.done`:
`{"shots": file, "only": "1b,4b", "size": "958x559"}`; `"reload": true` after a new build; `"eval": code` and `"screen": file` for a
look at the interface; `"hand": [{ "at": code giving [x, y], "do": "click", "say": code }]` for a real mouse; `"quit": true`.

**The same views as an older build draws them**: copy the kept folder, run on the older build with `KEEP=<the copy>` and
`AGAIN=<out of the first run>`: the same cameras and moments.

**Look at a second opening too**: another planet's map, or the flat map, and back (D1137: the names had gone). The scenes switch the
names off (`worldNames`) on the page they leave open.

**Times**: `{"times": "<times.mjs>", "size": "640x373", "rounds": 8, "n": 2}` on `luna`, nothing else running; then
`python3 -I ../bodies/costs.py <out>/costs.json`.

**A world without neighbours as before**: `programs.mjs` above; `same.mjs` here (`solar`: the real worlds) and `../bodies/same.mjs` (a
planet of one's own) on both builds, then `../air/same.py`.

**What Windows does and this machine does not**: a card that prepares programs on its own time. `slow-card.mjs` gives the open page such
a card and says when the other worlds came (D1138: under two cameras they had never come).
