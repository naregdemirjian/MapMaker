# Map Maker: decisions and deviations

Architectural decisions taken during development, and every place where the software differs from the approved
architecture, with the reason and the way back. Newest first within each section.

## Deviations from the approved architecture

The approved development set-up assumed a session that can install packages and a private GitHub repository. The
first development session had neither: package installs were switched off and no repository was connected. D1–D4 follow
from that. **Update, second session of 16 November 2026:** `npm install` and downloads now work, and the project is on
GitHub, so each of D1–D4 can now be reversed; they are reversed one at a time, each with its own tests. Each is confined to one layer of the system, so returning to the approved form does not touch the world
model, the history engine, the parcel kernel, storage or the export writer.

### D1. Canvas 2D map renderer instead of deck.gl (interim)

- **Why.** deck.gl was not installed and could not be downloaded.
- **What was built.** `src/render-engine/map-renderer.ts` draws with the browser's 2D canvas, using the same inputs the
  deck.gl renderer will use: the world, the engine, a time and a camera.
- **Consequences.** Correct and deterministic output, including 8K frames. The cost is speed with very dense data
  (detailed terrain, thousands of features), which the planned WebGL renderer handles better. Measured on 16 November
  2026: about 210 ms per 1080p frame with 24,500 parcels (fine for export, about 5 frames a second when scrubbing).
- **Way back.** Replace this one module once packages can be installed.

### D2. Local service and browser instead of an Electron app (reversed, 16 November 2026)

- **Why it existed.** Electron could not be downloaded in the first session.
- **Reversed.** `src/desktop/main.ts` is the Electron main process: it hosts the same data service in-process (still
  HTTP on 127.0.0.1, on a stable port so remembered views survive restarts) and shows the interface in the app's own
  window; one copy at a time. electron-builder makes an NSIS installer (`Map Maker Setup <version>.exe`, per-user,
  installation folder can be changed, Start menu and desktop shortcuts). The GitHub Actions run "Windows build and
  tests" builds it on Windows and runs every test there first. Tested by `e2e/desktop.e2e.ts`.
- **Kept.** The browser version (`Start Map Maker.bat`) still works and uses the same files and projects.
- **Not done.** The installer is unsigned (Windows SmartScreen warns once); signing needs a certificate the user would
  buy. No automatic updates: a new version is installed over the old one, projects are untouched.
- **Building the installer on Linux** needs Wine; without it, `npx electron-builder --win --dir
  -c.win.signAndEditExecutable=false` produces the unpacked app for inspection.

### D3. Node's built-in SQLite instead of better-sqlite3

- **Why.** better-sqlite3 was not available; Node 22.13 and later include SQLite.
- **Consequences.** The same SQLite file format and features (write-ahead log, full sync, VACUUM INTO). Requires
  Node.js 22.13 or newer. This may simply be kept.

### D4. Minimal React type declarations (reversed, 16 November 2026)

- **Why it existed.** React's type package was missing in the first session.
- **Reversed.** `@types/react` and `@types/react-dom` 19.2 are installed and the shim is gone; the interface's event
  handlers lost their `any` annotations, so all of `src/ui/` is now checked as strictly as the rest. Doing so found two
  loosely typed menu values (now cast to their exact types); no behaviour changed.

### D5. Tests use Node's own test runner instead of Vitest and fast-check

- **Why.** Neither was available. The randomised tests use a seeded generator written for this project.
- **Consequences.** None for the user; the property tests run on every `npm test`.

### D6. Interface tests drive Chrome with Playwright, not Playwright for Electron

Follows from D2. The test drives the real interface exactly as a person would.

## Decisions taken during development

### D19. The Earth basemap is reference geography, outside the parcel map

Natural Earth land, lakes and coastlines are drawn in their own pass (`land`) between the grid and the territory fills.
They are not loaded into the geometry kernel, so they cost nothing when editing and never change history. Coastline
clipping and real boundaries as parcel edges will build on the same data later. The data ships with the app (1.6 MB),
converted by `scripts/fetch-natural-earth.mjs`; `data/datasets.json` records source, version, licence and credit line.
The grid is drawn beneath the land so the export passes stack back into the full picture.

### D20. Present-day borders are a drawing guide only

They are dashed, shown only while drawing (a switch under Worlds), never in shots or exports: the film's borders are
the ones drawn in the project.

### D22. Coastline clipping happens when drawing, not in the parcel map

Territory fills (including animated changes) and borders are clipped to the land minus lakes when drawn. The parcel map
and history keep the shapes as painted, so switching clipping off for a layer (sea claims, maritime zones) loses
nothing, and a later dated coastline (sea-level change, Stage 8) will reshape countries automatically, as the approved
architecture asks. Labels of clipped layers are placed and sized from the land part only, using a 1/8-degree land mask
and a 10 × 10 grid of sample points per parcel (cached until the map changes). Still to do: areas shown in the
inspector include the sea.

### D21. Which worlds show Earth's geography

Stored per world. The first world of a new project (Earth) shows it; worlds created later show it only if "Start with
Earth's geography" is ticked; worlds saved before this setting existed show it when they have Earth's radius.

### D14. One drawing order for the full picture and the export passes

All layers' fills, then all layers' borders, then labels. Borders stay visible on top of every layer, and the export
passes stacked in Premiere reproduce the full picture (tested to within 2.6 of 255 levels).

### D15. Splitting a parcel nothing refers to keeps its identity

When a parcel that no recorded change refers to is split, its largest piece keeps its id and the other pieces become its
siblings (same parent). History is identical (proved by `test/split-identity.test.ts`); without this, every new island
drawn in open ocean relabelled every coastline in the world, inflating saves and the undo history. Parcels that history
does refer to still split into new children as before.

### D16. The undo history is stored compressed

Journal entries are deflate-compressed (`z1:` prefix). Older plain entries still read. Files are about 30 times smaller.

### D17. Every paint is checked against the area its outline encloses

The kernel computes the area enclosed by the drawn outline directly from its points and compares it with the area of the
parcels about to change. A mismatch (an outline that folds back, crosses itself or collapses when snapped) refuses the
edit and undoes its geometry. Territory edits also check that the layer belongs to the world being edited.

### D18. Damaged projects are recovered from the newest healthy backup

A project that fails its integrity check is never opened. The interface offers recovery from the newest backup that passes
its own check; the damaged files are moved into the project's `damaged` folder, never deleted.


### D7. Territory layers are painted opaque off screen, then laid onto the map once

Neighbouring parcels drawn separately at partial opacity leave hairline seams where the ocean shows through. Painting
each territory layer fully opaque into a scratch buffer and compositing it once at the layer's opacity removes the
seams, and makes fades between two owners mix colours correctly.

### D8. Events belong to the project; the user groups them (decided by the user, 16 November 2026)

All events belong to the one project. The user decides how they are grouped: by country, by world, or in groups of their
own. The timeline gets a control to choose which groups (and so which events) it shows. Maps, layers and territorial
history still belong to each world. **Built 16 November 2026:** groups are made, renamed, recoloured and deleted from
"Groups" on the timeline; an event can be in several groups (the assumption to confirm; easy to restrict if not wanted);
"Not in a group" is its own choice; the filter changes only which events are listed, never the map; a new event joins
the groups being shown. Stored in project file format 2 (tables `event_group`, `event_group_member`).

### D9. Animated changes: borders and labels follow the animation

During an advancing front, borders inside the front follow the new owners and outside it the previous owners; the
front itself is drawn as the moving border. Fades cross-fade the old and new borders. Labels move gradually, in
proportion to how far the change has progressed. Before this, an area's full outline appeared before the front reached
it, giving away the end state.

### D10. A correction with no earlier history goes into the base world

"Correct this period" on land that no event has touched edits the base world, so the territory exists from the beginning
of time. This is how a starting map is drawn.

### D11. The advancing front starts where the user started drawing

When an animation is added later from the event panel, it starts from the centre of the changed area. Moving the origin
by hand is not built yet.

### D12. A failed save pauses editing

If a change cannot be saved (usually because the console window was closed), the app stops accepting edits, says which
change was not saved, and reloads the project from disk once the service is running again. The project file is never
left out of step with what the screen shows.

### D13. Backups are restored like versions

Restoring a version or a backup is recorded as a new step, so it can be undone.

### D23. Star maps are built before military movement and terrain, and only the nearby stars (decided by the user, 13 December 2026)

The roadmap puts space maps in Stage 11, after Stages 7 and 8. The user asked to start on star maps now and to limit
this work to the nearby-stars map: no solar-system maps, Milky Way or other galaxies yet, and no links between maps.
A star map with territory needs none of the stages it was scheduled after; only travel between worlds does.

### D24. A star map's plane is the kernel's sphere seen through the gnomonic projection

The architecture calls for "a plane version of the same kernel". Instead of a second kernel, a star map uses the
existing one unchanged: its plane is the tangent plane of the kernel's sphere at longitude 0, latitude 0, at 1,000
light-years per unit (`src/world-model/star-map.ts`). In the gnomonic projection every straight line on the plane is
exactly a great-circle arc, so parcel edges are straight lines on the map, and painting, border points, history,
transitions, labels and export work without any star-map code of their own. The 50 light-year neighbourhood covers
under 3° of that sphere, so distances and areas measured on the sphere match the plane to about a third of a percent
(an expanding front is a circle to the same accuracy). Positions are stored to about a millionth of a light-year.
Territory can be drawn out to about 360 light-years from the Sun. The map space has kind `plane`, unit `ly`, no radius
and no body. Project files with a star map are format 3 so that older versions refuse them cleanly.

### D25. Stars are reference data; the map looks down on the galactic plane

Like the Earth basemap (D19), the star catalogue is reference data outside the parcel map: it never changes history,
and each star map chooses whether to show it. Stars keep their true 3D positions (galactic coordinates) and are shown
where they lie over the galactic plane, seen from the north with the galactic centre at the top and the Sun at the
centre. Height above or below the plane can be written after each name. Territories are drawn in the plane, as the
architecture says: a deliberate 2D simplification, so two stars that look adjacent can be far apart in height.

### D26. The HYG catalogue is CC BY-SA 4.0

HYG v4.4 (978 stars within 50 light-years) is licensed Creative Commons Attribution-ShareAlike, not public domain. The
credit line is in the Data sources dialog and is written into the manifest and compositing guide of every export that
shows the catalogue. The film's end credits must carry it. The catalogue combines Hipparcos, Yale and Gliese: it has no
brown dwarfs and misses many faint red dwarfs found since, so the real neighbourhood is fuller than the map.

### D27. Depth on a flat star map: lanes that arc, stalks, and real neighbours (asked for by the user, 13 December 2026)

A flat star map hides depth: two stars that look adjacent can be tens of light-years apart. Three optional aids show it.

- **Lanes that arc with depth.** A lane joins two stars. Between stars at the same height it is a straight line; the
  further apart in height they are, the taller its arc. The arc is a parabola chosen so that its drawn length equals
  the real distance at the map's own scale (`laneArc` in `star-map.ts`), so a lane can be read literally: a longer line
  is a longer journey. Arcs always rise towards the top of the frame. The real distance is written on each lane. Both
  can be switched off per map (straight lanes, no numbers). A lane is drawn only while both its stars are shown.
- **Height stalks.** A line from each star to its real height at the map's scale: up and solid for above the plane, down
  and dashed for below.
- **Featured stars.** Stars the user picks out are ringed and always named; heights and stalks can be limited to them,
  which is how depth is shown "only for selected stars" in a way that also exports.
- **Really nearby (editing aid, never exported).** Clicking a star lists the stars truly within a chosen distance, with
  how near each only looks on the map, and draws a dashed arc to each.

Lanes and featured stars are stored in the star map's settings, not in its history: they are there on every date.
Lanes that appear, change or close at a date (trade routes, front lines) belong with line layers in Stage 4/7.
Lanes export as their own pass ("Star lanes"); stalks and rings are part of the "Stars" pass.
