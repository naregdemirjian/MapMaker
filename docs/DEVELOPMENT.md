# Map Maker: development record

The running record of where the software stands. Read this first at the start of every development session.
Companion files: [REQUIREMENTS.md](REQUIREMENTS.md) (checklist against the master specification) and
[DECISIONS.md](DECISIONS.md) (architectural decisions and every deviation from the approved architecture).

The approved architecture is the Claude Doc "Map Maker — Technical Architecture & Development Plan"
(https://claude.ai/artifact/2JShAV3AWt6iECtNgBTsJN). All twelve of its decisions were approved on 15 November 2026. A full copy is in `docs/ARCHITECTURE.md`: read it before building any new stage. The user's original specification will be added as `docs/SPECIFICATION.md`.

## Status at a glance (14 December 2026, version 0.2.0 + Earth basemap + star maps, overhaul stages 1 to 8)

- **Star maps overhaul: all eight stages built (stage 8 on 14 December, branch `claude/youthful-lovelace-81yw8i`,
  not merged).** The plan is `docs/STAR_MAPS_PLAN.md` (the same text as the user's document at
  https://claude.ai/artifact/LZn4wEEEXzyGDT4E2sbQZD); the user answered its seven questions and approved the build
  order, and the answers are recorded at the end of the plan. What stage 8 (more stars) delivered:
  - **The real stars to 100 light-years, round any star (D479).** A second catalogue file of the 4,049 HYG stars
    within 100 light-years of the Sun (the 978 within 50 are exactly the earlier ones). A new real map asks for its
    centre (any named star) and reach (5 to 100). Each star map now has a frame (where its centre is in real space and
    which way it faces), so the real stars added later land in place on a re-centred or turned map and the compass
    follows the turn.
  - **Star lists (D480).** "Import a star list…" reads CSV, Excel .xlsx or pasted cells; a preview table shows what
    each column was taken to hold, and any guess can be changed. Positions on the map, galactic, by right ascension
    and declination with distance or parallax, or by galactic angles; types, brightness, rank, visibility, groups,
    notes and systems. Rows that cannot be read are listed. A new map can start from a spreadsheet. "Save the star
    list" writes the map's stars as CSV that reads back unchanged.
  - **Re-centring and turning (D481).** "Centre and direction…" (also on a star's right-click menu and in Ctrl+K)
    puts any star at the centre and lays the map flat along the galaxy, flat through selected stars, or turns and
    tips it freely, with a preview from above and edge-on. Distances never change; routes, places, regions, borders,
    drawn areas, war fronts and shot cameras move with the stars; stars beyond the edge grow the map or are deleted;
    one step of Undo.
  What stage 7 (shots and export) delivered:
  - **Shots that move (D476).** Any number of camera and history keys; each moves on by Glide (one smooth curve
    through all its keys that never overshoots), Ease in/out, Even or Hold; holds, speed in words, quick moves
    (push in, pull out, turn, lay back, stand up). Changing a shot's length keeps everything at its place in it.
    Shots made earlier play exactly as before.
  - **Cues and a look for one shot (D477).** Focus (a spotlight on powers and stars: the rest fades and loses its
    colour), routes that draw themselves on, names that arrive, callouts with a leader line; Focus and Callout tools
    on the preview; a cue track on the timeline. Any setting of the look changed for one shot, and switches for
    every kind of element. The map itself is never changed.
  - **Export (D478).** Seventeen layers for a star map (nebula, grid, border glow, stalks, star glow and callouts are
    new) that stack exactly to the beauty pass, focus included; one matte per power for grading a territory; poster
    stills (A3 to A0 at a print resolution, 4K to 16K) drawn in strips and written to disk as they are drawn.
  What stage 6 (depth) delivered:
  - **The tilt view (D473).** A star map can be laid back like a table top, up to 75 degrees, and turned; each star
    stands above or below its place on the map at its real height, on a stalk. No perspective, so distances stay
    true. Territory, grid and regions lie on the table with every style they have in the top view; stars, names,
    routes and places stand upright and are never squashed. Drawn the same on screen and in every export pass.
  - **The map's layer, the slice and the tint (D474).** A layer of space round a chosen height: the stars outside
    it can be dimmed or left out (slab), and the borders can be made to count only the held stars in it (slice),
    with every star still held and ringed. A depth tint draws stars above the map larger and brighter and stars
    below smaller and dimmer. Stalks can be limited to major stars and capitals, capitals, named stars or a group.
    All of it off by default. 182 look settings now (six new, in Depth).
  - **Working with depth (D475).** "Tilt view" and "Side view" buttons beside the zoom buttons, with Tilt and Turn
    sliders; middle-button drag turns and tilts. Selecting, claiming, routes, places and measuring work in the
    tilt view; drawing areas by hand stays in the top view. The side strip under the map shows every star in view
    from the side and is linked to the map both ways. A shot's start and end views carry tilt.
  What stage 5 (routes, places, regions) delivered:
  - **Routes, places and regions in the project (D470).** Routes of any number of stops in six shipped kinds and the
    map's own, travelling stop to stop (arcing with depth), on a free path or by jumps; dates for opening and
    closing; a speed and travel time; a traveller moving between two dates. Networks in one step (within a distance,
    nearest few, shortest web). Places (station, battle, fleet, anomaly, marker with eight symbols, free text that can
    be turned and curved, range rings) at a star or in open space, with dates. Regions (nebula, hazard, rift, zone)
    drawn by hand or wrapped round stars. **Project file format 6**: the old two-star lanes become routes of the kind
    "Lane" on opening, after a backup.
  - **Their look (D471).** Ten style categories (Routes, Places and regions, Legend and titles join), 176 settings; a
    level for each kind of route; a look for one route, place or region. Title block, a legend that builds itself,
    scale bar, compass to the galactic centre, date stamp; sector names on the grid; the regions, routes, places and
    legend as export passes of their own.
  - **Working with them (D472).** Route (L), Place (P), Text (T) and Region (E) tools; Routes and Places lists; panels
    for a route, a place and a region; "Start a route here" and "Put a place here" from a star; "Join stars…" for
    networks; Ctrl+K finds them.
  What stage 4 (the look) delivered:
  - **One list of settings, four levels (D467).** 102 settings in eight categories (Background, Grid and guides,
    Stars, Star names, Territory, Lanes, Depth, Motion), each settable for the whole map, for a kind of star (major,
    capital), for a group, for one star, or for one power. Every control shows where its value comes from and hands
    it back with a click; every change is one undo step. Copy and paste of a look between stars and between powers.
  - **Themes (D468).** Ten shipped themes (Deep Field, Atlas, Holo Table, Old Chart, Command Display, Blueprint, Night
    Sky, Ember, Plain White, Bare) chosen from a gallery drawn from the user's own map; themes of one's own, theme
    files, a theme for one shot; six palettes for the powers and a warning when two colours look alike.
  - **Drawing (D469).** Backgrounds with clouds, dust, darkened corners, paper grain and scan lines; three kinds of
    grid; star glow, light spikes and eight symbols; territory fills, glows, patterns and six line styles; territory
    names that curve along their territory; five shipped typefaces. Screen and export draw the same.
  - Style mode is rebuilt round this (`src/ui/star/Style.tsx`). The old "Colour" and "Borders" sliders of a star-map
    layer are no longer read.
  What stage 3 (changing borders) delivered:
  - **Tools that write history (D464).** Expansion wave, retreat, war front, cession across a treaty line, break-away,
    merger and change of reach. Each shows its plan on the map and can be played before it is accepted; accepting
    writes one event; every star's date stays editable in that event, and the tool can be run again from it.
  - **Borders that move (D465).** Between two dates the border is on its way: five styles (flow, bloom, front line,
    fade, cut), set for the map and for any event, with a length and a pace. Screen and exports show the same.
  - **Seeing change while working (D466).** Play on the timeline, the ghost of another date, gains and losses, a star
    count graph, and a ribbon of who held the selected star.
  What stage 2 (borders from stars) delivered:
  - **Who holds a star is history (D461).** Each star has a holder, an occupier, a rival claimant and a sphere it lies
    in, each dated like any other change. Stars are given with the Claim tool (a click, a sweep, number keys for the
    power, Alt to release), from the right-click menu, or in a star's panel; either as how things stand (set up or
    correct) or as a change on the map's date, kept on the timeline as "Border changes, <date>".
  - **Borders work themselves out (D462).** Every power's border is generated from the stars it holds, on every date,
    from five numbers (reach, roundness, bridging, strength, tidying) set for the map, for a power or for one star.
    All eight statuses are drawn: held, occupied, disputed, sphere of influence, neutral zone, alliance, sectors,
    known space. Borders are shaped by hand with handles, treaty lines and drawn areas. Nothing about a border's
    shape is stored: it is worked out from the claims and the settings each time.
  - **Territory mode rebuilt round claiming (D463)**: eight tools, lists of powers, neutral zones, alliances, treaty
    lines and handles, sliders that try on the map before they save, and an inspector for whatever is selected.
  - **Project file format 5** with automatic upgrade from 4 (backup first; the undo history is kept).
  What stage 1 (foundations) delivered:
  - **Stars belong to the project (D457).** Each star of a star map is a row the user can rename (the name it came with
    is kept and can be given back), rank (ordinary, major, capital), show, dim or hide, retype, move, lock, annotate
    and delete, one or many at a time, every change one undo step with a plain label. Stars sit in any number of
    user-made groups (a name, a colour, a ring on the map), which replace "featured stars".
  - **Invented stars first, the real ones as a template (D458).** A new star map starts from a generated field (count,
    reach, flat to thick, even to clustered, kinds of star, naming; previewed and re-rolled before it is made), from
    nothing, or from the 978 real stars exactly as catalogued (locked in place until unlocked). Stars are added by hand
    with the Add star tool, or many at once (generated or real) into a map that exists.
  - **The star-map workspace (D459).** Star maps have their own screen: mode tabs Stars, Territory, Style and Shots; a
    tool rail with one-letter keys; searchable, filterable lists; tool options above the map; a hint bar with the last
    change and Undo; inspectors for one star, many stars, a group and the map; Shift+drag box or lasso selection;
    a right-click menu; a Ctrl+K finder. Planet maps keep their earlier screen.
  - **Project file format 4** with automatic upgrade from 3 (backup first; the undo history is closed at the upgrade).
  - **The refused-stroke fault is fixed (D460).**
- **Star maps as they stand.** History, shots and export work on a star map as on a planet, with regions, routes,
  stars, places, star names and the legend as their own export passes; territory comes from held stars (stage 2) and can still be drawn by hand. Depth aids (D456): lanes that arc with depth
  and show the real distance, height stalks (for all stars or one group), and the real neighbours of a star. Only the
  nearby-stars kind of map was asked for (D452): no solar system or galaxy maps. The plane reuses the sphere kernel
  through the gnomonic projection (D453). A map reaches 5 to 200 light-years from its centre, and can be re-centred on
  any star and turned (D481).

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
| `npm test` | 218 unit, randomised and scenario tests |
| `node --disable-warning=ExperimentalWarning test/geo-kernel.stress.ts <seeds> <rings>` | Long randomised kernel run |
| `node --disable-warning=ExperimentalWarning e2e/vertical-slice.e2e.ts` | The 17-step interface test in Chrome (build first); screenshots in `e2e/output/` |
| `node --disable-warning=ExperimentalWarning e2e/workflows.e2e.ts` | The 10-step workflow and export-inspection test; screenshots in `e2e/output/workflows/` |
| `node --disable-warning=ExperimentalWarning e2e/star-map.e2e.ts` | The 18-step star map test (build first); screenshots in `e2e/output/star-map/` |
| `node --disable-warning=ExperimentalWarning test/perf.bench.ts 100 300 1000 [--keep <folder>]` | Performance benchmark (minutes at 1000) |
| `node node_modules/typescript/bin/tsc -p tsconfig.json` | Type check (must report nothing) |

Run `npm install` once per fresh checkout. (Offline sessions without package installs could use
`scripts/link-local-packages.sh` to link preinstalled packages; no longer needed.)

Map data: `data/natural-earth/ne-110m.json` and `ne-50m.json` are committed, so nothing is downloaded at run time.
`node scripts/fetch-natural-earth.mjs` re-downloads Natural Earth and regenerates them and `data/datasets.json`.
`data/stars/hyg-100ly.json` is the committed star catalogue new star maps are made from (`hyg-50ly.json`, its first
978 stars, is kept because project files from before format 4 are upgraded from exactly those stars); `node scripts/fetch-hyg.mjs` re-downloads HYG (from Codeberg) and
regenerates both (`--radius 50,100`).

TypeScript runs directly under Node's type stripping: imports carry `.ts` extensions, type-only imports use
`import type`, and enums or constructor parameter properties are not allowed.

## Code map

| Folder | Role | Key facts |
| --- | --- | --- |
| `src/core-time/` | Instants and calendars | An instant is (whole days since 1970, milliseconds in the day): exact to the millisecond across ±24 trillion years. Proleptic Gregorian calendar with astronomical years (year 0 = 1 BCE). |
| `src/geo-kernel/` | The parcel map on a sphere | One planar subdivision per world: fixed-point vertices (1e-7 degree), exact orientation predicates, snapping and noding, parcel lineage (a split parcel becomes the parent of its pieces, which inherit its history), point location, validated vertex moves. Poles and the 180° line need no special cases. |
| `src/world-model/` | Tables and the in-memory world | Every row type, the diff format (`before`/`after` per row) used for saving and undo, and transactions. `star-map.ts`: how a star map's plane (light-years) sits on the kernel's sphere, and each star map's settings. `stars.ts`: a star map's stars and groups read into one cached scene (`starScene`), distances and neighbours, and how new stars are described. `star-generator.ts`: invented star fields from a few choices and a seed. `star-upgrade.ts`: the format 3 to 4 upgrade of star maps and the format 5 to 6 move of lanes into routes. `routes.ts`: a star map's routes, places and regions read into one cached scene (`routeScene`), the kinds of route, the geometry of stops, legs, free paths and region outlines, travel time and the traveller's position, and the pairs a network joins. |
| `src/temporal-engine/` | Reconstructs history | Compiles events into per-parcel timelines; answers "who holds this place at time t" exactly, including mid-transition; detects simultaneous, overlapping, stale and broken changes. Caches are rebuilt from the tables and never saved. Also compiles claims: who holds, occupies and disputes each star of a star map and whose sphere it is in, at any moment (`claimState`, `claimHistory`). |
| `src/star-look/` | The look of a star map | `fields.ts`: the one list of every setting (category, label, control, limits, levels). `themes.ts`: the ten shipped themes. `look.ts`: the stored look, the levels and which wins, themes of one's own, theme files, and the settled look the renderer reads. `colour.ts`: colour arithmetic, palettes, the look-alike check. `name-path.ts`: the line a territory's name follows. No drawing and no interface in here. |
| `src/star-borders/` | Borders from held stars | `settings.ts`: the border settings kept with a layer (the five shaping numbers, gaps, handles, treaty lines, alliances) and their limits. `generate.ts`: the generator, a pure function from held stars and settings to the shape of every territory, in light-years. `grid.ts`: the lattice work under it (distance fields, tracing outlines, areas). `plan.ts`: the tools that write history (a recipe and the project make a plan: which star goes to whom on which date; distances straight or along lanes). `motion.ts`: the border at a moment with the change under way (`borderFrame`: the stretch before a change, the eased progress, the blended shape of a Flow). `scene.ts`: the borders of a project at a moment (`borderScene`), kept while nothing changes. |
| `src/domain/commands.ts` | Every user action | Each command returns its row diffs, which become one undo step. |
| `src/desktop/` | Desktop app | Electron main process: hosts the data service in-process and opens the interface in its own window. |
| `src/server/` | Local data service | SQLite project file (WAL, full sync, integrity check on open), journal for undo and redo, versions, rolling backups, format upgrades on opening (`db.ts`; `resources.ts` finds the bundled star catalogue the 3 to 4 upgrade needs), export writer, HTTP bound to this computer only. |
| `src/render-engine/` | Drawing the map | Camera and projections (d3-geo), the map renderer (fills, borders, labels, transitions), the Earth basemap (`basemap.ts`: decoding, choice of detail, culling to the view), the stars of a star map (`stars.ts`: which stars are shown, star sizes and colours by type and rank, group rings, holder rings, lanes, names, distance rings), the generated borders of a star map (`star-borders.ts`: fills, stripes for occupied and disputed ground, glowing border lines, sphere, alliance and known-space lines, names, handles and treaty lines as editing aids), the background, grid and sector names of a star map (`star-backdrop.ts`), routes, travellers, places, free text, range rings, regions and the title block, legend, scale bar, compass and date stamp (`star-routes.ts`), the shipped typefaces (`fonts.ts`), stroke processing for the freehand brush. The `starPlane` projection in `camera.ts` is the flat star-map view; the same file holds the tilt (`tiltOf`, `standPoint`, `applyFloor`): what lies on a star map is drawn through one canvas transformation, what stands upright is placed point by point at its height (D473). Everything on a star map is drawn from its look (`src/star-look/`). |
| `data/` | Shipped map data | Natural Earth basemap files, the nearby-stars catalogue (`stars/hyg-100ly.json`, and `stars/hyg-50ly.json` for upgrading old project files) and `datasets.json` (source, version, licence, credit of every dataset); copied to `dist/ui/data/` by the build. |
| `src/presentation/` | Shots and export | `sequence.ts`: shot settings (history and camera keys with Glide, Ease, Even and Hold; holds, quick moves, cues, a look for one shot, still sizes) and what a frame shows. `export-driver.ts`: the export layers, mattes and stills, rendered off screen at the exact output size (stills in strips). |
| `src/export/` | Files on disk | PNG encoder, export folders, `manifest.json`, `COMPOSITING_GUIDE.txt` (with how to use mattes); `still.ts` writes a poster still to disk strip by strip with its print resolution and credits. |
| `src/ui/` | The interface | React. `store.ts` holds the session state and saves every command; components for the map, timeline, panels, dialogs and presentation mode. `star/` is the star-map workspace: `StarWorkspace.tsx` (layout, tool rail, lists, tool options, hint bar), `StarInspector.tsx` (panels for a star, many stars, a group, the map), `Style.tsx` (Style mode: the theme card and gallery, the categories and their controls built from the list of settings, the panels for the look of a star, a group and a power, palettes), `StarMenus.tsx` (right-click menu, Ctrl+K finder), `StarDialogs.tsx` (new star map, generator, add stars), `tools.ts` (the tools and shared actions), `Territory.tsx` (Territory mode: lists, tool options, the panels for the map's borders, a power, a star, a handle, a treaty line, an alliance, a neutral zone, and the right-click menu) and `territory.ts` (its tools and shared actions), `Routes.tsx` (the Route, Place and Region tool options, the panels for a route, a place and a region, and the network dialog), `Changes.tsx` (the panel of the open history tool, how changes look for the map and for an event, the dates of the stars inside an event), `SideStrip.tsx` and `side-strip.ts` (the side-on strip under the map and where it puts each star). The star and territory tools' pointer handling, the Tilt view and Side view buttons and the tilt panel are in `components/MapView.tsx`; play, ghost, gains, star count and the history ribbon are in `components/Timeline.tsx`. |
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
| 5 First shots and export | Mostly done | Shots, time remap with any number of keys, holds and Glide, multi-key camera, date and title overlays, PNG sequences with passes and transparency at any resolution up to 8K and every listed frame rate, preview, manifest, compositing guide, deterministic output | Styles, version-pinned shots, the Premiere checklist on the user's PC |
| 6 Transitions | Started | Advancing front and fade; borders and labels follow the animation | Arrival-time fields, front keyframes, more styles, the approved per-event "out of sync" override |
| 11 Space maps | Started early (D452); all eight overhaul stages built | Star maps of invented, hand-made, imported or real stars (HYG to 100 light-years, round any star), re-centred and turned at will; stars renamed, ranked, hidden, moved, grouped; lanes, heights, real neighbours; stars claimed with dated history; borders generated from held stars with all eight statuses, handles, treaty lines and drawn areas; the tools that write border history and the five change styles; the look in ten categories and its levels with ten themes; routes with kinds, dates, networks and travellers, places, free text, range rings, regions, title block, legend, scale bar and compass; the tilt view, the map's layer (slab and slice), depth tint and side strip; the star-map workspace; shots with keys, focus, timed reveals, callouts and a look of their own; seventeen export layers, mattes and poster stills; star lists from and to spreadsheets | Links from a star to its system; vector export for print. Solar system, exoplanets, Milky Way, galaxies (not asked for) |
| 7–10, 12–13 | Not started | | Military and movement, terrain, environment, presentation polish, smart brushes, branches and calendars |

## Tests

All pass as of 14 December 2026 on Linux (218 unit and randomised tests, 17 + 10 + 20 + 5 interface steps). On
Windows (GitHub Actions) the stage 1 commit `da803b2`, the stage 2 commit `48c64ea`, the stage 3 commit `6b5bc83`,
stage 4 at commit `18067d6`, stage 5 at commit `996feb3` (run 49200310967), stage 6 at commit `e29302a` (run
49206787018), stage 7 at commit `78e64b1` (run 49220165385) and stage 8 at commit `17f84dc` (run 49227785958)
each passed every step: type check, all
unit tests, all four interface suites and the installer build. (While stage 7 was finished on Linux, one full run
failed the check that the depth route passes through its highest point; the same check passed in every other run, before
and after it, on Linux and on Windows, and nothing was changed for it.) (Stage 5's first commit, `aa9be2b`, was not run to the
end on Windows: the follow-up commit `996feb3`, which makes place names keep clear of each other and tidies the list
of kinds of route, replaced it while it ran.) (The first stage 4 run, on `a3598f7`, failed one check of the star-map interface test: it
counted bright pixels after territory names were switched off, which depends on how each system draws letters. The
picture was right; the check now waits for the picture to change. Nothing in the software was altered.)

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
| `test/star-map.test.ts` | 11 | The plane and the kernel's sphere convert exactly and match the gnomonic projection; straight borders are single parcel edges; a map started from the real stars holds them exactly as catalogued (978 stars, known stars at published distances and directions, companions); which stars are shown and the nearest star; a star map as a map space of its own with undo; interstellar territory with history and area; the star-map camera (round trips, zoom about the cursor, exact panning, the whole map fitted to any panel); saving, reopening and undo with stars; lane arcs (flat at equal height, drawn length equal to the real distance); real neighbours; lanes and depth options with undo |
| `test/stars.test.ts` | 8 | Stars added by hand (defaults, kept inside the map, undo); renaming, ranking, dimming, hiding, retyping and notes for one star or many, each one labelled step; moving and locking; groups, and tidy deletion of stars and groups; the generator (same choices and seed give the same field, inside the map, names never repeat); the format 3 to 4 upgrade as a pure function; the data service finding the bundled catalogue; a format 3 file upgraded on opening (backup first, undo history closed, older backups still restore, a missing catalogue refuses and leaves the file untouched) |
| `test/strokes.test.ts` | 5 | Freehand strokes across existing borders are accepted and paint exactly what was drawn (planet and star map, hundreds of random strokes); a new outline along a finely drawn border follows it; a figure of eight is refused and changes nothing; a self-crossing stroke with one tiny loop still paints |
| `test/star-borders.test.ts` | 14 | The border generator on its own: the lattice tools against plain geometry; a lone star's circle of exactly its reach; bridging and roundness; neighbours sharing one border midway between equal stars; strength, and no star ever swallowed; a gap exactly as wide as asked and a named neutral zone; tidying; a treaty line never crossed; handles; drawn areas and keep-clear areas; occupied and disputed ground and sectors; the same input always giving exactly the same shapes, and the coarse pass staying close; spheres, known space and alliance outlines; settings (defaults, limits, damaged values put right) |
| `test/star-claims.test.ts` | 12 | Claims as history (set up, dated changes in an event made for the date, undo, plain labels); who may hold stars and the refusals; occupied, disputed and sphere beside ownership; simultaneous changes flagged and locked powers left alone; every border setting through its command and within limits; a layer's look; handles, treaty lines and alliances with dates; the borders of a project following its claims through time and reworked only when something changes; all eight statuses from a project; saving, reopening and undo; a format 4 file upgraded to 5 after a backup |
| `test/star-changes.test.ts` | 12 | The tools that write history, each on a hand-made map: a wave nearest first at a speed, by a date or along lanes; a retreat; a war front with and without occupation; a cession; a break-away founding a power; a merger; a change of reach. Accepting writes one event and undoes as one step; running a tool again rewrites the same event; one star's date moved inside an event. How a change looks (map default, an event's own, nonsense in a file ignored). The border on its way between two dates: nothing before its stretch, complete on the date, area growing steadily through a flow, the other styles, a plan watched before it is written, a hand-drawn area flowing in, the star count through time. All of it after saving and reopening |
| `test/star-look.test.ts` | 10 | The look on its own: the list of settings is sound (every key once, defaults inside their limits); the ten themes are complete, valid and different, and their typefaces are shipped; a stored look is made whole and bad values dropped; which level wins (theme, map, kind, groups in order, one star; theme, map, one power); what a control shows and where it comes from, and handing a value back; theme files out and in, damaged and newer files refused; the look commands with undo, and looks tidied away when a star, group or power is deleted; choosing, saving, importing, renaming and deleting themes, a theme in use not deleted, a shot's theme; palettes giving distinct colours for many powers and the look-alike warning for full and colour-blind sight; the line a territory's name follows |
| `test/routes.test.ts` | 10 | Routes, places and regions: every command with undo and plain labels, limits and refusals; deleting stars tidies routes, places, regions and their looks; networks (within a distance, nearest few, shortest web, pairs already joined skipped, one undo step); kinds of route of the map's own; places of every kind, free text and range rings; regions drawn and wrapped; travel time and the traveller's position; the format 5 to 6 upgrade of lanes; the looks of kinds, routes, places and regions through themes and levels; the new passes, and saving, reopening and undo through the data service |
| `test/star-shots.test.ts` | 8 | Shots: Glide passes through every key, never runs backwards or swings past a key, starts and ends at rest and keeps its speed through a middle key; a hold stands still; camera keys with zoom, turn and tilt, a full turn, the short way across the date line; adding, taking out and holding keys, quick moves, speed in words, a longer shot keeping its timing; cue timing (focus fading in and out, routes drawn on and staying, names, a callout's line before its text); a look for one shot over the map's own and switches; the export layers cover every part of a star map once in drawing order, matte names; still sizes; a still written in strips is the same picture as one written whole, with its print resolution and credits |
| `test/star-depth.test.ts` | 10 | Depth: the tilt view's arithmetic (the map laid back by the cosine of the tilt, a star standing by the sine of it, the same at the far edge as the near one: no perspective); exact round trips, zooming and dragging on a tilted and turned map; tilt for star maps alone, its limits, and a shot moving through it; the layer's defaults, limits, damaged values and undo; which stars the layer shows; a slice for borders (only held stars in the layer claim space, every star still held and counted, undo gives the old borders back exactly); the depth tint; crowded stalks; the six new look settings in every theme; where the side strip puts each star |
| `test/star-list.test.ts` | 10 | Star lists: CSV with commas, semicolons or tabs, quotes, a byte-order mark and blank rows; numbers with a decimal comma and any minus sign; angles in hours or degrees, plain or in parts; a star's class from a letter, spectral type or words; what each column holds guessed from headings or values, each role once; stars read with heights, types, brightness, rank, a "Hidden" column, groups, notes and systems, bad rows listed; right ascension and declination with a distance or parallax landing within 0.002 light-years of the bundled catalogue's Sirius, Proxima, Vega and Altair, through a map's frame too; galactic angles and coordinates; Excel workbooks packed and unpacked; a map saved as CSV and read back into a new map with the same stars, groups and systems; importing into a map (groups by name, growing the map or refusing, one undo step) |
| `test/star-reframe.test.ts` | 8 | More stars: frames (the default places stars as before; into a frame and out again is exact; the compass on a turned map; a stored frame read back, a damaged one ignored); free turns, laying flat and the plane through chosen stars; a reframe moves stars and the frame together so real positions never change, and reframes compose; the 100 light-year catalogue (4,049 stars, the first 978 identical to the 50 light-year file); real maps centred on another star with every distance exact; re-centring and turning a map with routes, places, text, a region, a handle, a treaty line, an area drawn by hand, a war front and a shot with callouts, all moving together and coming back with Undo; growing or trimming at the edge, refusals, tilting; a re-centred real map still matching the catalogue through its new frame |
| `e2e/star-map.e2e.ts` | 20 steps | The star-map workspace in Chrome: an invented field (choices, preview, re-roll); one star (hover card, rename, rank, hide, bring back, undo); many stars (filter, select all, bulk change, group, box selection, Group brush); own stars (add, name, height, move, refusal outside the map, delete, undo); a route that arcs with depth, its look and undo, and measuring; the Ctrl+K finder; routes of many stops and kinds, a traveller between two dates (a later departure carrying the arrival along), a kind of the map's own, a network from the dialog, places, free text, a range ring, regions drawn and wrapped, the title block and legend; the real stars as a template (exact, locked, renamed); Territory mode in three steps: claiming (a click, a sweep, Alt to release, undo, the map's reach and a power's own, a slider, the colour of the ground), shaping (a handle placed, dragged, resized, turned and deleted, a treaty line, a neutral zone, an area drawn by hand) and change (a claim on a date, a conquest, "only unclaimed", occupied and disputed stars, a star's history, a sphere, an alliance, the finder); Style mode in three steps: the categories with their switches in place, a setting changed, tried live, handed back and undone; the theme gallery drawn from this map, a theme chosen, a theme of one's own saved, a theme file added, renamed and deleted; a look for one star, copied to another, for one power, for capitals, and a palette for the powers; a shot exported with star passes (regions, routes, places and legend among them), the fills changing hands between frames, the passes stacking to the full picture and a theme for the shot alone, then the same shot ending in the tilt view (a star drawn at its raised place in the stars pass, the passes still stacking exactly); depth (the Tilt view button, pointing at and selecting a star where it stands, turning and straightening, the refusal to draw areas by hand on a tilted map, the side strip linked to the map both ways, stalks for chosen stars, the tint, the layer leaving stars out, a slice changing the borders and its undo); reopening with claims, settings, the look, the handle, the treaty line, routes, places, regions, the traveller, the title and the map's own kind of route intact and Earth untouched; history written by tools (a wave planned, played and accepted with Enter, its look and one star's date changed, the tool run again on the same event; ghost, gains and losses, star count, play and stop; a war front dragged as an arrow with occupation until the peace; Esc puts a tool down; a break-away looped with Shift+drag founds a power); more stars (a real map centred on Vega with a 30 light-year reach, a star list pasted with its columns guessed, a bad row listed and a star beyond the edge left out, the star list saved and read, the map re-centred on a star from the right-click menu and turned with every distance kept and the compass turned, Undo, and the map laid flat through three selected stars) |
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

Star maps at their largest (measured 14 December 2026, headless Chrome in the development container, a scratch script
driving the interface): a real map of all 4,049 stars within 100 light-years is made in about 0.9 s; each redraw takes
about 50 ms in the top view and about 75 ms laid back 50° (about 20 and 13 frames a second while the view moves);
re-centring it on Altair with a 30° turn takes about 0.4 s (the preview in the window follows each change in under
50 ms); saving its star list takes about 0.2 s. The overhaul's aim was hundreds of stars, with three to ten in most
scenes, so this is a margin rather than the everyday case.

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
10. **Areas on large star maps read slightly low far from the centre.** The area read-out is exact near the centre of
    a star map and up to about 1.5% low at 100 light-years out, 6% at 200 (the plane sits on the kernel's sphere, D453).
    Distances between stars are always exact: they come from the stars' own coordinates. The area of a territory
    generated from held stars is measured on the plane itself and does not have this error.
11. **Star maps: what the overhaul does not do.** Real stars beyond 100 light-years from the Sun; older spreadsheet
    files (.xls, Numbers, OpenDocument: save as CSV or .xlsx); importing routes, places or territory. The stops of a route and the points of a region cannot be dragged once made (the panels reorder and
    remove stops); a traveller does not wait at stops; text is not yet dragged with the mouse (its panel moves it).
    Place names keep clear of each other but not of star names or of the distances written on routes.
    Planet maps have not been given the new workspace.
12. **Star-map shortcuts wait for the pointer to leave a text box.** One-letter tool keys do nothing while the cursor is
    in a name or number box (so typing a name never changes tool); click the map or press Enter first.
13. **Fine points of moving borders (D465).** During a Flow only the outline and fill of each territory slide; the
    things drawn on top of them (occupied and disputed hatching, sector lines, neutral strips, spheres of influence,
    alliance outlines, the edge of known space, neutral zones drawn by hand) switch from old to new at the half-way
    point. A change that only alters a reach has no stars to bloom from or sweep across, so Bloom and Front line show
    it as a Flow. A change on the very first day of an event that takes time shows no lead-in when another change
    comes just before it. On a star map, a hand-drawn area's own "advancing front" or "fade" setting is not used: it
    moves the border with the map's (or its event's) change style instead. While the map's date sits in the stretch
    before a change, the map shows the border on its way, which can surprise when editing: step to the change's date
    (the arrows beside the date) to see it complete.
15. **Fine points of the history tools (D464).** A wave "at a speed" measures from the furthest star the power already
    holds nearer than the first star it takes. A war front's arrow takes every star whose place along the arrow lies
    between its tail and its head, however far to the side, unless a width is given. Running a tool again rewrites
    only its own event: later events that changed the same stars are left as they are, and History Health does not
    flag the overlap. The preview on the map shows a plan's stars and borders; the star count graph and the history
    ribbon show only what is written.
14. **Fine points of generated borders (D462).** Strength only moves a border where two reaches overlap. A border
    can round the very end of a treaty line: extend the line past the place it should hold. The occupied or disputed
    part of a territory is the ground nearest the occupied or disputed stars, so among many close stars it is small
    and angular. On a window under about 1,350 pixels wide the Claim tool's settings run past the edge of their
    strip (scroll the strip sideways).
16. **Fine points of the tilt view (D473–D475).** Territory names and free labels lie on the table with the map, so at
    a steep tilt they are squashed and hard to read (star names and place names stand upright and are not). The
    background's clouds turn with the map but are not laid back. Areas cannot be drawn by hand on a tilted map, and
    new stars and places are put on the map's own plane, whatever is under the pointer. The sliders of the map's
    layer redraw the map when let go, not while they are dragged. The marks of a selected border point and a few
    other editing aids of Territory mode lie on the table. The side strip is for the screen only and is never part
    of an export. On a planet map that is turned, the outline round the selected owner is not turned with it (as
    before this stage).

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

Found on 13 December and fixed in overhaul stage 1 (D460):

| Defect | Severity | Fix |
| --- | --- | --- |
| A freehand stroke crossing existing borders was sometimes refused with "This outline crosses or folds back on itself" although it did not (about 8% of random overlapping strokes, planets and star maps alike) | Editing | New outlines follow an existing border they run along instead of weaving through its points; knots made by snapping are untied; "inside" is decided by winding numbers; a too-small loop of a self-crossing stroke is skipped instead of refusing the stroke. Hundreds of random strokes are now part of the tests |

## Session log

| Date | Work | Commits |
| --- | --- | --- |
| 15–16 Nov 2026 | Stage work from an empty folder: time system and kernel; world model, engine and commands; data service; interface; end-to-end fixes; documentation (0.1.0) | `2a564fc` → `0966b07` |
| 16 Nov 2026 | Testing and refinement: scenario, geometry, world, recovery, camera and A/B tests; second interface test; benchmark; 11 defects fixed; performance work (0.2.0) | `6a3c64a` → `343d84c` |
| 16 Nov 2026 (2nd) | Package installs work; Natural Earth basemap (land, lakes, coastlines, present-day borders guide), land export pass, data sources dialog and export credits; coastline clipping with land-aware labels; real React types (D4 reversed); desktop app, Windows installer and Windows test run (D2 reversed); Windows fix; event groups and the first file-format upgrade | `071deac` → latest |
| 13 Dec 2026 | Nearby-stars maps (D452–D455): HYG catalogue conversion, plane maps on the sphere kernel, star drawing, names, heights, star details, star map options, star export passes and credits, file format 3, tests. Then depth aids (D456): lanes that arc with depth, stalks, featured stars, real neighbours | branch `claude/youthful-lovelace-81yw8i` |
| 13 Dec 2026 (2nd) | Design and plan for the star maps overhaul: online references read, border generation tried on the real catalogue in a throwaway prototype, mock-up pictures, the plan document `docs/STAR_MAPS_PLAN.md`. No product code changed | branch `claude/youthful-lovelace-81yw8i` |
| 13 Dec 2026 (3rd) | Star maps overhaul stage 1 (D457–D460): the refused-stroke fault fixed in the kernel; stars and groups as project rows with their commands; the star generator; file format 4 with upgrade; renderer and export drawing from the project's stars; the star-map workspace; tests | branch `claude/youthful-lovelace-81yw8i`, `0a66b99` → latest |
| 13 Dec 2026 (5th) | Star maps overhaul stage 3 (D464–D466): dated reach and change moments in the engine; plans from recipes (wave, retreat, front, cession, split, merge, reach) with accept, re-run and per-star dates; borders in motion (flow by blended distance fields, bloom, front line, fade, cut) in the renderer and exports; plan preview and play; Wave and War front tools, tool panels, power and treaty-line entry points; timeline play, ghost, gains and losses, star count and history ribbon; tests | branch `claude/youthful-lovelace-81yw8i` |
| 14 Dec 2026 (2nd) | Star maps overhaul stage 5 (D470–D472): routes, places and regions as project rows with file format 6 and the lanes moved into routes; their commands (networks, kinds of route, travellers, dates); the look of routes, places, regions and the map's furniture (three new categories, the kind-of-route level); drawing of routes, travellers, places, text, range rings, regions, sector names, title block, legend, scale bar, compass and date stamp, with four new export passes; the Route, Place, Text and Region tools, lists, panels, network dialog, right-click and Ctrl+K entries; tests | branch `claude/youthful-lovelace-81yw8i` |
| 14 Dec 2026 (3rd) | Star maps overhaul stage 6 (D473–D475): tilt in the camera and the renderer split into what lies on the map and what stands upright; stalks, feet and the table in the tilt view; the map's layer (slab and slice) in the settings, the commands, the star filter and the border scene; depth tint and six new look settings; Tilt view and Side view buttons, the tilt panel, mouse turning, picking and selecting stars where they stand; the side strip; tilt in shots; `test/star-depth.test.ts` and a depth step in the star-map interface test | branch `claude/youthful-lovelace-81yw8i`, `e29302a` |
| 14 Dec 2026 (4th) | Star maps overhaul stage 7 (D476–D478): shot keys with Glide, Ease, Even and Hold, holds, quick moves and rescaling; cues (focus, draw on, names, callouts) and a look for one shot over the map's own with switches; the renderer split into seventeen layers (nebula, grid, border glow, stalks, star glow, callouts new), the focus, routes drawing on, names fading in, callouts and mattes; mattes and poster stills in the export (stills drawn in strips and streamed to disk); the shot panel rebuilt in sections with Focus and Callout tools and timeline tracks; `test/star-shots.test.ts` and a shots step in the star-map interface test | branch `claude/youthful-lovelace-81yw8i` |
| 14 Dec 2026 (5th) | Star maps overhaul stage 8 (D479–D481): the HYG catalogue converted to 100 light-years; real maps centred on any star; a frame for every star map (centre and orientation in real space) used by the catalogue, the compass and the grid; star lists read from CSV, Excel and pasted cells with a column preview, four ways of giving positions and groups by name, and saved as CSV; re-centring and turning a map with everything on it moving together; the Import, Centre and direction and Save dialogs and menu entries; `test/star-list.test.ts`, `test/star-reframe.test.ts` and a "More stars" step in the star-map interface test | branch `claude/youthful-lovelace-81yw8i` |
| 14 Dec 2026 | Star maps overhaul stage 4 (D467–D469): the list of settings, levels, themes and theme files (`src/star-look/`); the renderer drawing everything on a star map from its look (background, grid, stars, names, territory, lanes, stalks, fronts), curved territory names, five shipped typefaces; the look commands; Style mode rebuilt (theme card and gallery, categories, item panels, copy and paste, palettes); a theme for a shot; tests | branch `claude/youthful-lovelace-81yw8i` |
| 13 Dec 2026 (4th) | Star maps overhaul stage 2 (D461–D463): claims as dated history in the engine with their commands; file format 5; the border generator and the borders of a project at a moment; drawing of fills, stripes, glowing lines, spheres, alliances, known space and names; Territory mode rebuilt (Claim, Border handle and Treaty line tools, lists, sliders with live preview, panels, right-click menu); Style settings for territory; tests | branch `claude/youthful-lovelace-81yw8i` |

## Next priorities

0. Star maps overhaul: all eight stages are built. The user tries them on their own project and reports what to
   change; then the branch can be merged.
1. The user installs the desktop app from the GitHub Actions artifact (or runs `Start Map Maker.bat`) and reports
   what happens.
2. Reverse D1 (deck.gl renderer).
3. With the user's agreement: make the geometry kernel's rebuild incremental (needed before real boundaries become parcel edges).
4. Finish Stage 2: border pen, split and merge tools, region picker, administrative boundaries, coastline clipping.
5. Finish Stage 3: custom event types, date comparison, dated border-point moves.
6. Stage 4: line, point and area layers, layer styles (hatching, outlines), relationships, lifespans.
