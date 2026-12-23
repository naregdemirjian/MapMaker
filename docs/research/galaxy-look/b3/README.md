# b3: the new look in the real map (step 3a, D3011)

The app itself in the test browser at the user's map size, look 6 on (a test hook), driven by `app.ts`; its pictures are `../b3-*.jpg`. After a build:

`B3_PORT=4541 node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b3/app.ts <stage> [arguments]` (from the project's folder; what it prints and photographs is in `e2e/output/b3-<port>`)

| Stage | What it does |
|---|---|
| `all [on\|tiny\|off] [quick 0] [above,side,turn,zoom]` | the Milky Way from opening to rest, the views, a turn, the zoom; times, memory (on: some six minutes) |
| `turned`, `same`, `turning` | a slow turn in three moments; one view moving and at rest; a frame's time in a turn |
| `close` | closer than the whole galaxy's cells reach: that nothing breaks |
| `points`, `waits`, `trace`, `slow` | how many stars a moving picture draws at each zoom; what the work waits for |
| `dials`, `lost`, `skies`, `own`, `studio`, `hand`, `presentation` | the look dials, a lost card, light skies and charts, own galaxies, the studio over a map, click, drag, wheel and Plan, a shot |

`tiny`: small galaxies, made in 45 s. `quick`: how moving pictures are made (0: as on a fast card; left out: as this computer can). The area's browser test runs with
look 6 on by `GALAXY_LOOK6=tiny`. `sheet.py` lays pictures side by side (the map's part of a screenshot: `304,68,1258,830`).
