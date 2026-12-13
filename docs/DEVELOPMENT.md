# Map Maker: development record

The running record of where the software stands. Read this first at the start of every development session.
Companion files: [REQUIREMENTS.md](REQUIREMENTS.md) (checklist against the master specification) and
[DECISIONS.md](DECISIONS.md) (architectural decisions and every deviation from the approved architecture).

The approved architecture is the Claude Doc "Map Maker — Technical Architecture & Development Plan"
(https://claude.ai/artifact/2JShAV3AWt6iECtNgBTsJN). All twelve of its decisions were approved on 15 November 2026. A full copy is in `docs/ARCHITECTURE.md`: read it before building any new stage. The user's original specification will be added as `docs/SPECIFICATION.md`.

## Status at a glance (13 December 2026, version 0.2.0 + Earth basemap + star maps)

- **Star maps overhaul: designed and planned, awaiting the user's approval (13 December). Nothing of it is built.**
  The full plan is `docs/STAR_MAPS_PLAN.md` (the same text as the user's document at
  https://claude.ai/artifact/LZn4wEEEXzyGDT4E2sbQZD). Its core: territory on a star map is generated from the stars
  each power holds (a reach round every held star, merged into smooth borders), border changes are dated claims made
  by tools (claim brush, expansion wave, war front, treaty line), looks come from themes, and the star map gets its
  own four-mode workspace. Eight build stages. The plan ends with seven questions the user has not answered yet:
  read their answers before starting stage 1. The mock-up pictures and the throwaway prototype that made them are in
  `docs/star-maps-plan/` (the prototype is not product code and is outside the build and the tests).
- **Nearby-stars maps done (13 December, branch `claude/youthful-lovelace-81yw8i`, not yet merged).** "+ World" offers
  a star map: the Sun's neighbourhood to 50 light-years with the 978 HYG stars, seen from above the galactic plane.
  Territory, history, transitions, shots and export work on it exactly as on a planet, with stars and star names as
  their own export passes. Depth aids (D27): a Star lane tool whose lanes arc with depth and show the real distance,
  height stalks, featured stars, and the real neighbours of a clicked star. Only the nearby-stars map was asked for (D23): no solar system or galaxy maps. The plane
  reuses the sphere kernel through the gnomonic projection (D24). Project file format 3.

- **Earth basemap done (second session, 16 November).** Natural Earth land, lakes and coastlines are drawn under the
  territories, with present-day borders as an optional drawing guide; a "Data sources and credits" dialog; exports carry
  the credit lines. Package installs and downloads now work in development sessions, and the code is on GitHub
  (`naregdemirjian/MapMaker`), so D1–D4 can now be reversed.
- **Testing and refinement stage done.** 84 automated tests and two interface tests (24 steps in Chrome) pass. The stage
  found and fixed 11 defects, including two that could damage history or geometry (an outline enclosing no area could
  repaint the whole world; territory commands accepted a layer from another world) and one that made separate export
  passes disagree with the full picture.
- **Performance.** Project files are about 30 times smaller and saves 30 times faster than in 0.1.0; recompiling history
  after an edit is 16 times faster. On very large maps (tens of thousands of parcels) drawing and rendering are still
  slow: see "Performance" below.
- **Roadmap position.** Stages 1 and 3 mostly done; 0 and 2 partly done; parts of 4, 5 and 6 built early. Stages 7–13
  (military, terrain, environment, heatmaps, space maps…) not started. `REQUIREMENTS.md` classifies every requirement.
- **Desktop app and Windows installer (D2 reversed).** Electron shell hosting the same service; NSIS installer built
  and every test run on Windows by GitHub Actions ("Windows build and tests"). The first Windows run found one real
  Windows bug (a damaged file left open, blocking recovery), now fixed; since then everything passes on Windows.
- **Event groups (D8).** Groups made on the timeline; an event can be in several; the timeline and events list show
  the chosen groups. First project-file upgrade (format 1 to 2), with a backup before upgrading.
- **Coastline clipping done.** Territory painted loosely over the sea ends at the coast (per-layer switch), lakes stay
  water, labels stay on land.
- **Biggest open issues.** (1) The geometry kernel rebuilds the whole map's structure on every edit; this must become incremental
  before real boundaries are loaded into it as parcel edges. (2) D1 (Canvas renderer instead of deck.gl) still to
  reverse; D2 and D4 are reversed.

## How to run it

On the user's Windows PC: install `Map Maker Setup <version>.exe`, downloaded from the latest "Windows build and tests"
run on GitHub (Actions tab, Artifacts). Or, without installing: install Node.js LTS (22.13 or newer) once, then
double-click `Start Map Maker.bat`; the browser opens on the app. Either way projects are stored in
`Documents\Map Maker Projects\<name>.mapmaker\`.

For development (Linux or Windows, Node 22.18 or newer):

| Command | What it does |
| --- | --- |
| `node scripts/build.mjs` | Builds `dist/server.mjs` (the data service), `dist/desktop/main.mjs` (the desktop app) and `dist/ui/` (the interface) |
| `npx electron .` (Linux without a screen: `xvfb-run -a npx electron --no-sandbox .`) | Runs the desktop app (build first) |
| `npm run dist:win` | Builds the Windows installer into `release/` (on Windows; on Linux it needs Wine) |
| `xvfb-run -a node --disable-warning=ExperimentalWarning e2e/desktop.e2e.ts` | The 5-step desktop app test (build first) |
| `node --disable-warning=ExperimentalWarning dist/server.mjs --port 4317 --projects <folder> [--open]` | Runs the app |
| `npm test` | 111 unit, randomised and scenario tests |
| `node --disable-warning=ExperimentalWarning test/geo-kernel.stress.ts <seeds> <rings>` | Long randomised kernel run |
| `node --disable-warning=ExperimentalWarning e2e/vertical-slice.e2e.ts` | The 17-step interface test in Chrome (build first); screenshots in `e2e/output/` |
| `node --disable-warning=ExperimentalWarning e2e/workflows.e2e.ts` | The 10-step workflow and export-inspection test; screenshots in `e2e/output/workflows/` |
| `node --disable-warning=ExperimentalWarning e2e/star-map.e2e.ts` | The 8-step star map test (build first); screenshots in `e2e/output/star-map/` |
| `node --disable-warning=ExperimentalWarning test/perf.bench.ts 100 300 1000 [--keep <folder>]` | Performance benchmark (minutes at 1000) |
| `node node_modules/typescript/bin/tsc -p tsconfig.json` | Type check (must report nothing) |

Run `npm install` once per fresh checkout. (Offline sessions without package installs could use
`scripts/link-local-packages.sh` to link preinstalled packages; no longer needed.)

Map data: `data/natural-earth/ne-110m.json` and `ne-50m.json` are committed, so nothing is downloaded at run time.
`node scripts/fetch-natural-earth.mjs` re-downloads Natural Earth and regenerates them and `data/datasets.json`.
`data/stars/hyg-50ly.json` is the committed star catalogue; `node scripts/fetch-hyg.mjs` re-downloads HYG (from Codeberg)
and regenerates it.

TypeScript runs directly under Node's type stripping: imports carry `.ts` extensions, type-only imports use
`import type`, and enums or constructor parameter properties are not allowed.

## Code map

| Folder | Role | Key facts |
| --- | --- | --- |
| `src/core-time/` | Instants and calendars | An instant is (whole days since 1970, milliseconds in the day): exact to the millisecond across ±24 trillion years. Proleptic Gregorian calendar with astronomical years (year 0 = 1 BCE). |
| `src/geo-kernel/` | The parcel map on a sphere | One planar subdivision per world: fixed-point vertices (1e-7 degree), exact orientation predicates, snapping and noding, parcel lineage (a split parcel becomes the parent of its pieces, which inherit its history), point location, validated vertex moves. Poles and the 180° line need no special cases. |
| `src/world-model/` | Tables and the in-memory world | Every row type, the diff format (`before`/`after` per row) used for saving and undo, and transactions. `star-map.ts`: how a star map's plane (light-years) sits on the kernel's sphere, and each star map's settings. |
| `src/temporal-engine/` | Reconstructs history | Compiles events into per-parcel timelines; answers "who holds this place at time t" exactly, including mid-transition; detects simultaneous, overlapping, stale and broken changes. Caches are rebuilt from the tables and never saved. |
| `src/domain/commands.ts` | Every user action | Each command returns its row diffs, which become one undo step. |
| `src/desktop/` | Desktop app | Electron main process: hosts the data service in-process and opens the interface in its own window. |
| `src/server/` | Local data service | SQLite project file (WAL, full sync, integrity check on open), journal for undo and redo, versions, rolling backups, export writer, HTTP bound to this computer only. |
| `src/render-engine/` | Drawing the map | Camera and projections (d3-geo), the map renderer (fills, borders, labels, transitions), the Earth basemap (`basemap.ts`: decoding, choice of detail, culling to the view), the stars of a star map (`stars.ts`: catalogue, star sizes and colours, names, distance rings), stroke processing for the freehand brush. The `starPlane` projection in `camera.ts` is the flat star-map view. |
| `data/` | Shipped map data | Natural Earth basemap files, the nearby-stars catalogue (`stars/hyg-50ly.json`) and `datasets.json` (source, version, licence, credit of every dataset); copied to `dist/ui/data/` by the build. |
| `src/presentation/` | Shots and export | Shot settings (time remap, camera keys, overlays) and the export driver that renders frames off screen at the exact output size. |
| `src/export/` | Files on disk | PNG encoder, export folders, `manifest.json`, `COMPOSITING_GUIDE.txt`. |
| `src/ui/` | The interface | React. `store.ts` holds the session state and saves every command; components for the map, timeline, panels, dialogs and presentation mode. |
| `test/`, `e2e/` | Tests | See "Tests" below. |

How an edit flows: a command changes the in-memory world and returns diffs → the interface redraws at once → the diffs
are sent to the data service, which checks them against the stored rows and writes them in one transaction (or refuses
if the project changed underneath) → the journal entry is the undo step.

## Roadmap position

The approved roadmap has 14 stages (0–13). Where each stands:

| Stage | Status | Done | Still to do |
| --- | --- | --- | --- |
| 0 Groundwork | Mostly done | Sphere-safe kernel, two-part time, SQLite storage, transparent PNG export, pannable/zoomable/rotatable map, Natural Earth basemap, Electron shell, Windows installer built automatically | Installer test on the user's PC; reference-image render tests |
| 1 Project, storage, world model | Mostly done | Projects, schema with upgrades (version 2; upgrade from 1 tested), undo journal, autosave, versions, backups with restore, crash safety, multiple worlds, entities with names, colours, notes; event groups with a timeline filter (D8); outliner and inspector | Automatic groups (by world, by country) if wanted |
| 2 Parcel map and territory editing | Partly done | Production kernel, territory brush, precise shape tool, border-point editing, snapping, smoothing, irregularity, political fills, derived borders, labels, present-day borders as a guide | Border pen, explicit split and merge tools, administrative boundaries as parcel edges, region picker, coastline clipping |
| 3 Time and event engine | Mostly done | Instants, Gregorian calendar, events, effects with intention, compiler, any-date reconstruction, zoomable timeline, edit prompt, record mode, History Health with keep and re-apply, precedence and overlap rules | Custom event types (interface), date comparison, dated border-point moves |
| 4 Layers, entities, lore | Started | Unlimited custom layers (territory kind), alternative versions of events | Area, line and point layers; relationships; lifespans; cities; search; GeoJSON and CSV export |
| 5 First shots and export | Mostly done | Shots, time remap, start and end camera, date and title overlays, PNG sequences with passes and transparency at any resolution up to 8K and every listed frame rate, preview, manifest, compositing guide, deterministic output | Multi-key camera, styles, version-pinned shots, the Premiere checklist on the user's PC |
| 6 Transitions | Started | Advancing front and fade; borders and labels follow the animation | Arrival-time fields, front keyframes, more styles, the approved per-event "out of sync" override |
| 11 Space maps | Started early (D23) | Nearby-stars map: HYG stars to 50 light-years, names, heights, star details, territory and history, shots, star export passes | Lanes with dates, proper motion, invented stars, links to system maps; solar system, exoplanets, Milky Way, galaxies (not asked for yet) |
| 7–10, 12–13 | Not started | | Military and movement, terrain, environment, presentation polish, smart brushes, branches and calendars |

## Tests

All pass as of 13 December 2026 on Linux (111 unit and randomised tests, 17 + 10 + 8 + 5 interface steps). The star map
tests have not yet run on Windows: the GitHub Actions run for this branch will do that.

| Suite | Count | What it proves |
| --- | --- | --- |
| `test/core-time.test.ts` | 8 | Known Gregorian dates; calendar round trips across trillions of years; exact arithmetic; parsing and formatting |
| `test/geo-kernel.test.ts` | 12 | Predicates; parcels across the poles and the 180° line; nested islands; snapping; randomised point location against d3; rollback; vertex edits never break validity |
| `test/geo-kernel.stress.ts` | CLI | 12 seeds × 50 random rings with full validation after each (0 refusals) |
| `test/temporal-engine.test.ts` | 14 | Editing events never changes earlier history; compiled timelines equal a naive replay; simultaneous and overlapping events; stale intentions; broken references; corrections; variants; undo |
| `test/scenarios.test.ts` | 9 | A region's history (secession, partition, insertion, deletion, moving events); order independence; simultaneous and overlapping events with durations; seconds and millennia apart; advancing fronts from minutes to years; occupation on its own layer; edits never corrupt unrelated data; formation, fragmentation, collapse |
| `test/geometry-worlds.test.ts` | 7 | Degenerate and self-crossing outlines refused cleanly; poles, the 180° line, more than a hemisphere, 20-metre shapes; splitting and merging; 1 cm precision after reopening; independent worlds of different sizes; undo per world |
| `test/storage.test.ts` | 6 | Reopening; undo and redo across reopening; atomic saves; process killed mid-save; versions and backups; PNG round trip |
| `test/recovery.test.ts` | 7 | Three kinds of file damage refused then recovered; damaged backups skipped; no usable backup; malformed rows; 120-step undo/redo compared state by state; old uncompressed history |
| `test/split-identity.test.ts` | 7 | The split-identity optimisation leaves history identical (6 random histories, with and without) and stops coastline relabelling |
| `test/stroke.test.ts` | 7 | Freehand outlines: closed, open, figure-eight, tiny, orientation, reproducible irregularity |
| `test/camera.test.ts` | 7 | Screen/map round trips in every projection, rotation and zoom 0–14; zoom keeps the cursor point fixed; city-level precision; panning across 180° |
| `test/basemap.test.ts` | 12 | Natural Earth files decode correctly at both scales (land about 29% of the planet, no inside-out polygons, known places on land and at sea across 180° and the poles); dataset record; per-world setting and per-layer clipping setting with undo; culling never drops anything on screen (160 random views) |
| `e2e/vertical-slice.e2e.ts` | 17 steps | The vertical slice in Chrome: projects, drawing, Earth's geography and data sources, border points, versions, events, dates, version restore and undo, full restart, animation, export with data credits, identical re-export, 1080p, coastline clipping |
| `e2e/desktop.e2e.ts` | 5 steps | The Electron app: own window, own data service on this computer only, project written to disk, one copy at a time, close and reopen with contents intact |
| `test/event-groups.test.ts` | 4 | Event group commands with undo (several groups per event, filter rules, deletion keeps events, alternatives keep groups); a version 1 project file upgraded on opening (backup first, content and undo history intact, old backups restorable without rolling the format back); a file from a newer version refused untouched |
| `test/star-map.test.ts` | 11 | The plane and the kernel's sphere convert exactly and match the gnomonic projection; straight borders are single parcel edges; the catalogue (978 stars, known stars at published distances and directions, companions); star filters and nearest star; star map commands with undo; interstellar territory with history and area; the star-map camera (round trips, zoom about the cursor, exact panning, preview equals 8K); saving, reopening and undo in format 3; lane arcs (flat at equal height, drawn length equal to the real distance, taller when deeper); real neighbours; lanes, featured stars and depth options with undo |
| `e2e/star-map.e2e.ts` | 8 steps | A star map in Chrome: creation beside Earth; real stars in place with details on hover and click; zooming; territory and a dated change; real neighbours, the Star lane tool, arcs on and off, stalks for featured stars; star options with undo; export with stars and star names as their own passes, the catalogue credited, passes stacking to the full picture; reopening |
| `e2e/workflows.e2e.ts` | 10 steps | Precise shapes; occupation layer; hiding layers; alternative versions; annexation; deleting and undoing events; fades; a second world; a camera move at 2.39:1 and 25 fps with frame timing, history in the pixels and pass stacking checked; square size, Natural Earth projection, 23.976 fps, transparency |

Checked by hand: 4K and 8K exports; the unzipped package starts and works; requests from other hosts are refused.

## Performance (measured 16 November 2026, development container, `test/perf.bench.ts`)

Random overlapping territories, each with its own dated event; 40 countries.

| Territories | Parcels | Border segments | Stroke | Save | Recompile after an edit | File |
| --- | --- | --- | --- | --- | --- | --- |
| 100 | 263 | 8,223 | 23 ms | 2 ms | 1 ms | 1.9 MB |
| 300 | 2,160 | 28,322 | 86 ms | 4 ms | 7 ms | 6.7 MB |
| 1,000 | 24,504 | 130,367 | about 0.6–1.4 s | 11 ms | about 50 ms | 35 MB |

Before this stage the same 300-territory project took 135 ms per stroke and 124 ms per save, and its file was 232 MB;
recompiling the 1,000-territory history took about 800 ms after every edit.

Rendering the 1,000-territory map in Chrome: about 210 ms per 1080p frame during a shot (about 5 frames a second when
scrubbing); 4K about 330 ms. Opening it: about 4 s. 8K export: about 6–9 s per frame per pass.

Remaining bottlenecks:
1. **The kernel rebuilds the whole map's structure on every edit** (`topology()`, `rebuildFaces()`), so stroke time grows
   with the size of the map. Real Earth coastlines (hundreds of thousands of points) would make strokes take seconds.
   Proposed: incremental updates limited to the area an edit touches. Needs the user's agreement (kernel redesign).
2. **Canvas 2D rendering** of tens of thousands of parcels. The approved WebGL renderer (deck.gl, D1) is the fix.

## Known bugs and limitations

1. **Not yet run on the user's PC.** The tests run on a Windows machine in GitHub Actions; the installer and the
   launcher have not yet been tried by the user.
2. **Coastline detail.** The basemap's finest detail is 1:50m (about 1 km); city-scale coastlines (1:10m, OpenStreetMap)
   are not included yet. Areas in the inspector include parts clipped away at the coast.
3. **Large maps are slow to edit and render** (see Performance).
4. **Two animations meeting.** Where two simultaneous animated changes touch, their shared border is drawn throughout instead of following each front.
5. **Animation taking over another animation.** When a change starts while an earlier one is still animating the same area, the earlier one is shown at its starting state.
6. **Event groups are made by hand** (D8). Automatic groups, such as "every event that changes this world", are not
   built; tell me if they would help.
7. **A control or occupation layer looks like a second fill** over the political layer; hatching and outline styles are needed.
8. **New layers and alternative versions are named in the browser's own small prompt box**, which is plain but works.
9. **View memory is per browser** and is lost if the app's port changes.

## Defects found and fixed in the testing stage (0.2.0)

| Defect | Severity | Fix |
| --- | --- | --- |
| An outline enclosing no area, folding back or crossing itself could repaint the whole world | Data | Out-and-back segments no longer seed the fill; every paint is checked against the area its outline encloses and refused cleanly otherwise |
| Territory commands accepted a layer from another world, or a missing event or owner | Data | Validated before anything is written |
| History Health's problem list could be read out of date | History | Always recompiled before it is read |
| Opening a damaged project showed nothing; no way back from inside the app | Recovery | Plain message and recovery from the newest healthy backup; damaged files kept |
| Separate export passes did not stack back into the full picture with several layers | Export | One drawing order everywhere: all fills, all borders, labels |
| Wheel zoom jumped away from the cursor (up to half the planet at world scale) | Navigation | Correction pan direction fixed, iterated to 0.01 px |
| Project files grew by about 1 MB per stroke on large maps (every coastline relabelled) | Storage | Split-identity optimisation (history proved identical), compressed undo history |
| Saves slowed to over 100 ms | Storage | As above |
| Recompiling history took about 0.8 s after every edit on large projects | Performance | Cached parcel family tree; overlap checks indexed by land |
| Background and grid passes reconstructed territory they never draw | Export speed | Skipped |
| Kernel face changes did not advance its revision counter | Latent | Fixed (caches rely on it) |

## Session log

| Date | Work | Commits |
| --- | --- | --- |
| 15–16 Nov 2026 | Stage work from an empty folder: time system and kernel; world model, engine and commands; data service; interface; end-to-end fixes; documentation (0.1.0) | `2a564fc` → `0966b07` |
| 16 Nov 2026 | Testing and refinement: scenario, geometry, world, recovery, camera and A/B tests; second interface test; benchmark; 11 defects fixed; performance work (0.2.0) | `6a3c64a` → `343d84c` |
| 16 Nov 2026 (2nd) | Package installs work; Natural Earth basemap (land, lakes, coastlines, present-day borders guide), land export pass, data sources dialog and export credits; coastline clipping with land-aware labels; real React types (D4 reversed); desktop app, Windows installer and Windows test run (D2 reversed); Windows fix; event groups and the first file-format upgrade | `071deac` → latest |
| 13 Dec 2026 | Nearby-stars maps (D23–D26): HYG catalogue conversion, plane maps on the sphere kernel, star drawing, names, heights, star details, star map options, star export passes and credits, file format 3, tests. Then depth aids (D27): lanes that arc with depth, stalks, featured stars, real neighbours | branch `claude/youthful-lovelace-81yw8i` |
| 13 Dec 2026 (2nd) | Design and plan for the star maps overhaul: online references read, border generation tried on the real catalogue in a throwaway prototype, mock-up pictures, the plan document `docs/STAR_MAPS_PLAN.md`. No product code changed | branch `claude/youthful-lovelace-81yw8i` |

## Known issue found this session (not star-specific)

A freehand stroke that crosses existing borders is sometimes refused with "This outline crosses or folds back on
itself" although it does not (about 8% of random overlapping strokes in a quick trial, the same on planets and star
maps). Drawing the stroke again usually works. Likely cause: the 4-pixel snapping pulls the new outline onto closely
spaced points of the old border, and the D17 safety check then refuses it. Not yet investigated.

## Next priorities

0. Star maps overhaul: wait for the user's answers to the seven questions at the end of `docs/STAR_MAPS_PLAN.md`,
   then build stage 1 (foundations) and stage 2 (borders from stars) unless they change the order.
1. The user installs the desktop app from the GitHub Actions artifact (or runs `Start Map Maker.bat`) and reports
   what happens.
2. Reverse D1 (deck.gl renderer).
3. With the user's agreement: make the geometry kernel's rebuild incremental (needed before real boundaries become parcel edges).
4. Finish Stage 2: border pen, split and merge tools, region picker, administrative boundaries, coastline clipping.
5. Finish Stage 3: custom event types, date comparison, dated border-point moves.
6. Stage 4: line, point and area layers, layer styles (hatching, outlines), relationships, lifespans.
