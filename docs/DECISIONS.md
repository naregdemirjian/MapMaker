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

### D452. Star maps are built before military movement and terrain, and only the nearby stars (decided by the user, 13 December 2026)

The roadmap puts space maps in Stage 11, after Stages 7 and 8. The user asked to start on star maps now and to limit
this work to the nearby-stars map: no solar-system maps, Milky Way or other galaxies yet, and no links between maps.
A star map with territory needs none of the stages it was scheduled after; only travel between worlds does.

### D453. A star map's plane is the kernel's sphere seen through the gnomonic projection

The architecture calls for "a plane version of the same kernel". Instead of a second kernel, a star map uses the
existing one unchanged: its plane is the tangent plane of the kernel's sphere at longitude 0, latitude 0, at 1,000
light-years per unit (`src/world-model/star-map.ts`). In the gnomonic projection every straight line on the plane is
exactly a great-circle arc, so parcel edges are straight lines on the map, and painting, border points, history,
transitions, labels and export work without any star-map code of their own. The 50 light-year neighbourhood covers
under 3° of that sphere, so distances and areas measured on the sphere match the plane to about a third of a percent
(an expanding front is a circle to the same accuracy). Positions are stored to about a millionth of a light-year.
Territory can be drawn out to about 360 light-years from the Sun. The map space has kind `plane`, unit `ly`, no radius
and no body. Project files with a star map are format 3 so that older versions refuse them cleanly.

### D454. Stars are reference data; the map looks down on the galactic plane

Like the Earth basemap (D19), the star catalogue is reference data outside the parcel map: it never changes history,
and each star map chooses whether to show it. Stars keep their true 3D positions (galactic coordinates) and are shown
where they lie over the galactic plane, seen from the north with the galactic centre at the top and the Sun at the
centre. Height above or below the plane can be written after each name. Territories are drawn in the plane, as the
architecture says: a deliberate 2D simplification, so two stars that look adjacent can be far apart in height.

### D455. The HYG catalogue is CC BY-SA 4.0

HYG v4.4 (978 stars within 50 light-years) is licensed Creative Commons Attribution-ShareAlike, not public domain. The
credit line is in the Data sources dialog and is written into the manifest and compositing guide of every export that
shows the catalogue. The film's end credits must carry it. The catalogue combines Hipparcos, Yale and Gliese: it has no
brown dwarfs and misses many faint red dwarfs found since, so the real neighbourhood is fuller than the map.

### D456. Depth on a flat star map: lanes that arc, stalks, and real neighbours (asked for by the user, 13 December 2026)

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

### D457. A star map's stars are rows of the project (star maps overhaul, stage 1; 13 December 2026)

D454 treated the star catalogue as reference data that a map only chose to show. The overhaul needs stars the user owns:
renamed, ranked, hidden, moved, grouped, invented. So from file format 4 every star of a star map is a row of the
project (`star`), with groups (`star_group`) and memberships (`star_group_member`); a map's stars are read into one
cached scene (`starScene`) that the renderer, the export driver and the interface all draw from. Every change to a
star is a command with its own undo step. Consequences:

- **The real stars are a starting template, exactly as catalogued.** A map made from them copies the 978 HYG stars in
  as rows: positions to the catalogue's own precision, locked until the user unlocks them, each keeping the name it
  came with and its catalogue name. The catalogue file is no longer read to draw a map, only to make or upgrade one.
- **Stars are not dated.** A star is the same on every date; who holds it is history, drawn in Territory mode.
- **Groups replace "featured stars"** (D456): a star can be in several, and heights and stalks can be limited to one.
- **Lanes join stars by their ids**, not by catalogue numbers, so they work between invented stars.
- **A map reaches 5 to 200 light-years** from its centre (50 by default) and cannot be made smaller than its furthest
  star. A map holds at most 20,000 stars.
- **Upgrade from format 3.** On opening, after a backup, each star map's catalogue is copied in (hidden-by-setting
  becomes the same picture), featured stars become a group, and lanes are re-pointed. Star ids are derived from the
  catalogue number and the map, so upgrading the same file twice gives the same rows. The undo history is closed at
  the upgrade (steps before it can no longer be undone), because old steps describe settings that no longer exist;
  versions and backups from before the upgrade still restore, upgraded as they are read. If Map Maker's own catalogue
  file is missing, the project is refused untouched with a message to reinstall.
- **Known limit.** Areas are measured on the kernel's sphere (D453): exact near the centre, about 1.5% low 100
  light-years out and 6% low at 200. Distances between stars come from their own coordinates and are exact.

### D458. Invented stars are the main case (decided by the user, 13 December 2026)

The user's answer to the plan's first question: "There should be an option for real (as a template) but the main
priority is fake. However the real one should be 100% accurate." So the New star map dialog offers a generated field
first, then an empty map, then the real stars; making stars by hand and by generator moved from stage 8 of the plan
into stage 1. The generator (`star-generator.ts`) is seeded: the same choices and field number always give the same
stars, which is what makes the preview honest (what is shown is what is made) and re-rolling cheap. Its choices are
count, reach, thickness (flat to thick), clustering (even to clustered), the mix of star types, and naming (invented
names, catalogue-style numbers, or names for the brighter stars only). Stage 8 becomes the real catalogue out to 100
light-years, import of the user's own star lists, and re-centring.

### D459. Star maps have their own workspace; planets keep theirs for now

The plan's workspace is built for star maps only: four modes in the top bar (Stars, Territory, Style, Shots), a tool
rail with one-letter keys, lists on the left, the tool's options above the map, a hint bar under it with the last
change and Undo, and an inspector on the right. Reasons for the split: Stars mode has tools a planet has no use for,
the plan asks that planet maps keep their present screen until the star-map work has proved the layout, and keeping
the two apart meant no planet test had to change. Territory mode on a star map reuses the planet's tools and panels
unchanged (stage 2 replaces them); Shots is the existing presentation mode. Details worth knowing:

- Stars mode never changes territory, and Style mode changes nothing on the map by pointer, so neither can damage
  history by a stray drag.
- "The whole map" fits the map to the panel in hand and stays fitted while the panel changes size, until the user
  moves the view.
- Hidden stars are off the finished map and out of every export; while editing they can be shown as ghosts so they
  can be found and brought back.

### D460. New outlines follow the borders they run along (the refused-stroke fault)

A freehand stroke over existing borders was refused about one time in twelve by the D17 safety check. Cause: each
point of the new outline snapped on its own to the nearest existing point, so along a finely drawn border the outline
could weave through the border's points, tie small knots, and enclose a different area from the one drawn. Fix, in the
kernel: an inserted piece that lies within the snapping distance of an existing border follows that border's own
points; an existing edge is split where a new point lands on it; knots left by snapping are untied before the area
check; whether a face is inside the outline is decided by winding number instead of by which side of the edges it
lies on; and in a stroke that crosses itself, a loop too small to hold anything is skipped instead of refusing the
whole stroke. D17's check itself is unchanged and still refuses a true figure of eight. `test/strokes.test.ts` paints
hundreds of random strokes over existing borders on a planet and on a star map and checks each against the area drawn.

### D461. Who holds a star is dated history; the border is never stored

Stage 2 of the star maps overhaul. A star map's territory now starts from facts about stars, kept as history like
every other change:

- **Four facts about each star, each with its own history**: who holds it, who occupies it, who disputes it, and whose
  sphere of influence it lies in. They are a new kind of effect (`claim`) inside ordinary events, so they are dated,
  ordered, undone, recorded, checked by History Health and saved exactly like drawn territory. Giving a star to a new
  holder, or releasing it, ends any occupation or dispute of it; a sphere of influence stays until it is changed.
- **Only powers hold stars** (countries and factions), and only on a star map. A locked power can be neither given
  nor relieved of stars until it is unlocked.
- **Three ways to record**, chosen where the work is done: *Set up / correct* changes how things stand in the period
  the map's date falls in and adds nothing to the timeline; *Change on <date>* makes the change happen on the map's
  date, and the changes of one date are kept together in one event the software makes ("Border changes, <date>");
  while an event is being recorded, changes go into that event. The plan put the date chip in stage 3; the choice
  between setting up and a dated change arrived in stage 2 because claiming stars is unusable without it.
- **The border is worked out, never stored.** For any moment it is computed from who holds what at that moment and
  the layer's border settings, kept in memory while nothing changes, and thrown away. A project file therefore holds
  no border shapes for star maps, and an old border can never disagree with the stars.
- **Project file format 5.** Upgrade from 4 on opening, after a backup: the "neutral zone" kind of entity is added.
  Nothing else in a format 4 file changes, and its undo history is kept.

### D462. How a border is generated from held stars

The generator (`src/star-borders/generate.ts`) is a pure function working in the map's own space (light-years), so a
border is identical at every zoom, on every computer and in every export. In outline: every held star spreads
presence as far as its reach; presences of one power that come near each other join (bridging) and are rounded off
(roundness); where two powers overlap, each point goes to the power whose star is nearer, counted in reaches and
strength, so no star is ever swallowed by a larger neighbour; neighbours that keep a gap both step back by half of
it; areas drawn by hand override all of that; scraps and pockets under each power's tidy size are cleared. The result
is one grid of ownership with the outlines traced from it, so two neighbours always share exactly the same line.

- **Five numbers shape a border** (reach, roundness, bridging, strength, tidying), set for the whole map, overridden
  by any power for itself, and reach and strength by any single star. Major stars and capitals reach further (1.2 and
  1.5 times by default). A lone star gets a circle of exactly its reach.
- **Eight statuses** come out of the same data: held, occupied (the owner's colour with the occupier's thin stripes),
  disputed (broad stripes), sphere of influence (a dashed line beyond the border, or round single stars), neutral
  zone (a strip two neighbours agree to keep, or an area drawn by hand that keeps every border out), alliance (one
  outline round several powers), sectors (a star group marked as a sector divides its holder's territory), and known
  space (stars beyond what the powers have charted are dimmed and unnamed).
- **Three ways to shape a border by hand**: a handle (pulls one power's border out to a place, or pushes borders
  away), a treaty line (a line borders may not cross, for all powers or some), and an area drawn with the brush
  (given to a power whatever stars lie in it). Handles, treaty lines and alliances can carry a from and an until
  date; the shape settings themselves apply on every date.
- **Where the settings live.** With the layer, under `borders` in its style, changed only through commands (one
  labelled undo step each) and kept within fixed limits. Who holds which star is not there: that is history (D461).
- **Speed.** Measured in the development container: about 0.2 to 0.5 seconds to work out a map of 600 stars and 10
  powers after a change, 0.1 seconds for the coarser pass shown while a slider or handle is dragged, and nothing when
  only the date moves between two changes. Sized for hundreds of powers, tuned for three to ten.
- **Known limits.** While borders from stars are on, a change to a hand-drawn area of a power appears at once: the
  animated change styles for star borders are stage 3. Strength only moves a border inside the overlap of two
  reaches. A border can round the very end of a treaty line. Areas on the map are read from the generated shapes on
  the plane, so they do not carry D453's small error.

### D463. Territory mode on a star map is built round claiming

The Territory screen of a star map was rebuilt (planets keep theirs, as D459 says):

- **Tools**: Select (V), Claim stars (C), Border handle (H), Treaty line (T), Area brush (B), Precise area (P), Area
  points (E), Measure (R). Number keys 1 to 9 choose the power and, from a tool that gives nothing, take up the Claim
  tool; 0 is nobody. Alt releases. A right-click on a star gives it away or sets its status without changing tool.
- **Sliders try before they save.** Dragging a slider or a handle redraws the map with a quicker pass and saves one
  undo step when it is let go; the number beside each slider can be typed.
- **The strip of tool settings has one fixed height**, so the map never moves when the tool changes. The choice
  between setting up and a dated change sits at the top of the left-hand list, because it applies to every way of
  giving a star (the tool, the right-click menu, the star's panel).
- **The inspector follows the selection**: nothing selected shows the borders of the whole map; a power, its own
  border, its neighbours (gap, neutral zone) and its history; a star, who holds it and its history; a handle, a
  treaty line, an alliance or a neutral zone, its own settings.
- **Exports are unchanged in structure**: generated fills go in the fills pass and border lines in the borders pass,
  names in labels, and the passes still stack to the full picture.

### D464. Tools that write history make one event from a recipe (star maps overhaul, stage 3; 13 December 2026)

Seven tools write border history on a star map: expansion wave, retreat, war front, cession across a treaty line,
break-away (split), merger, and change of reach.

- **A tool is a recipe, and a recipe makes a plan.** What the user chooses (power, starting star, arrows, dates,
  speed…) is a small record; `buildPlan` turns it, with the project as it stands, into a plan: which star goes to whom
  on which date. Building a plan changes nothing, so the map can show it, and play it, before anything is written.
- **Accepting writes one event**: one dated change inside it for every distinct date, however many stars. A war of
  forty stars is one bar on the timeline and one undo step.
- **The event keeps its recipe**, so the tool can be opened again from the event with the same settings; writing it
  again replaces that event's star changes and keeps its name, groups and look. The plan for a re-run is worked out
  as if the event had never happened.
- **A wave's clock starts at the edge of what the power already holds**, not at the starting star, so the first star
  falls one stride after the start date. Distances are real distances in space (depth counted); "along lanes" follows
  the lanes drawn in Stars mode by the shortest way.
- **A front** takes the stars its arrows pass, in the order the arrows reach them. With "occupied first" a star shows
  as occupied when the front reaches it and changes owner on the day the war ends.
- **Reach is dated too.** A change of reach is stored beside star claims (the same kind of change, no new file
  format); it overrides the power's slider value from that date until another change of reach. No star changes hands.
- **A new power in a plan** (a break-away or a merger into a new power) is a stand-in until the plan is accepted;
  then it is an ordinary power.
- **The power chosen above the map wins.** For the Wave and War front tools the power in the tool's strip is the one
  that acts; only with none chosen does the tool take whoever holds the star or the ground that was clicked.
- Project file format stays 5: the additions are optional fields that older projects simply do not have.

### D465. How a border change is shown (star maps overhaul, stage 3)

- **A change arrives on its date.** It is shown over a stretch of time *before* its date and is complete exactly on
  it. So the date in the history is the date the map shows the new border, and a change made on the map's date is
  seen at once. The stretch never starts before the change that precedes it; inside an event that takes time (a war,
  a wave) each star's change runs from the one before it, so the border never stands still between two stars.
- **Five styles**: Flow (the border slides from the old shape to the new; the default), Bloom (the new territory
  swells out from the stars that changed hands), Front line (a bright line sweeps across with hatching behind it),
  Fade (the old colours dissolve into the new), Cut (at once). The map sets the default style, length (one year) and
  pace; any event may set its own.
- **Flow is worked out, not stored.** For each power whose shape differs between two dates, the distance-to-border
  of both shapes is blended and the outline traced again, about half a millisecond a frame once set up. Exports use
  exactly the same picture as the screen.
- **Who holds a star does not change until the date.** During the stretch before it, panels, the star count and
  lookups still give the old holder; only the drawing is on its way.
- An area drawn by hand on a star map is a moment the border changes too, and is shown the same way. (The older
  "advancing front" and "fade" settings of a hand-drawn change apply to planet maps.)

### D466. Seeing change while working (star maps overhaul, stage 3)

- Beside a star map's timeline: **Play** (the date runs forward at a chosen number of years a second), **Ghost**
  (the border of a marked date as a broken outline), **Gains** (space won since the marked date striped green, space
  lost striped red; with a power selected, only its own) and **Count** (a graph of how many stars each power holds
  through time). The marked date is a flag on the timeline and can be dragged.
- With one star selected, a **ribbon** along the top of the timeline shows who held it through time.
- These are aids for working: none of them appears in a shot or an export.
- In Territory mode the tools are Select, Claim, Border handle, Treaty line, Wave (W), War front (F), Area brush,
  Precise area, Area points, Measure. Retreat, break-away, merger and change of reach start from a power's panel;
  a cession starts from a treaty line's panel.


### D467. The look of a star map: one list of settings, four levels (star maps overhaul, stage 4; 14 December 2026)

- **One declared list.** Every setting of a star map's look is one entry in a single list (`src/star-look/fields.ts`:
  102 settings): its category, its plain label, its kind of control, its limits, and the levels it may be set at.
  Themes, the checking of stored values, the Style screen and theme files are all driven from that list, so a new
  setting is added in one place and appears everywhere.
- **Eight categories now**: Background, Grid and guides, Stars, Star names, Territory, Lanes, Depth, Motion. "Places
  and regions" and "Legend and titles" join with the things they style (stage 5). Each category opens on its
  most-used controls; "More" shows the rest.
- **Four levels, the most specific wins**: the theme; the map's own changes to it; a kind of star (all major stars,
  all capitals); a group (when a star is in several, the one listed later); one star. For territory: the theme, the
  map's own changes, one power. Every control shows whether its value is the theme's or set here, and hands it back
  with one click.
- **Where it is kept.** In the star map's own settings (`map_space.settings.look`): the chosen theme, the map's
  changes, and the looks of kinds, groups, stars and powers. A map whose look was never touched stores nothing and is
  drawn with the default theme. No change of file format (still 5). Deleting a star, a group or a power removes its
  look in the same undo step.
- **Every change is one command and one undo step** with a plain label ('Change "Glow" in the look of Vega', 'Use
  the theme "Old Chart" on …'). Sliders and colours try the value on the map as they move and save once on release.
- **Copy and paste a look** between stars and between powers. Where a name was nudged by hand is not copied.
- **The old sliders are gone.** A star-map layer's old "fill strength" and "border width" numbers are no longer read:
  the look alone decides how territory is drawn. A star map made before this stage is drawn with Deep Field.
  (Planet-map layers keep their settings and their screen.)

### D468. Themes (star maps overhaul, stage 4)

- **Ten shipped themes**, each a complete set of all 102 settings: Deep Field (the default), Atlas, Holo Table, Old
  Chart, Command Display, Blueprint, Night Sky, Ember, Plain White and Bare. The plan named six and two plain ones to
  follow; the user asked for more and better, so the two plain ones were brought forward and Night Sky and Ember
  added. A test holds every theme complete, valid and different from the others.
- **Choosing a theme keeps your items.** It replaces the map's own changes to the old theme, and keeps the looks of
  kinds, groups, single stars and powers. It is one undo step.
- **The gallery draws your own map.** Each theme's picture is this map on its present date, drawn with the real
  renderer; nothing is a stock image.
- **A theme of one's own** is saved from the map as it looks now (the theme, the map's changes and the looks of
  kinds folded together); the map moves onto it and looks the same. Own themes are kept with the map they were made
  on and can be used by every star map of the project. Renamed and deleted from the gallery; a theme a map or a shot
  still uses cannot be deleted. Shipped themes cannot be changed or deleted.
- **Theme files** (`.mapmaker-theme`, plain text) carry a theme to another project. A file is checked setting by
  setting when read: settings this version does not know, and values that make no sense, are dropped and filled from
  Deep Field; a file that is not a theme, or comes from a newer version, is refused with a plain message.
- **A shot may have its own theme**, chosen in the shot's panel; the map itself is not changed. A shot's theme
  replaces the map's theme, the map's own changes to it and the map's looks of kinds; the looks of groups, single
  stars and powers stay.
- **Colours of powers.** Six suggested palettes; two ("Clear" and "Bright") stay distinct for colour-blind viewers.
  A warning names any two powers whose colours look alike, measured both for full colour sight and for the three
  common kinds of colour blindness. A power can also be given a colour for this map only, leaving its own colour
  everywhere else.

### D469. How the look is drawn (star maps overhaul, stage 4)

- **Background** (`star-backdrop.ts`): a colour running from centre to edge, soft clouds in two colours from a
  numbered pattern (the same number always gives the same clouds), fine dust, darkened corners, paper grain and scan
  lines. Clouds and dust are fixed to the map, not the screen, so they travel with the camera.
- **Grid**: distance rings, a square grid or hexagons, with spokes, an outer edge, distance labels and a compass.
- **Stars**: size by brightness with a contrast setting, real colours or one colour, a soft glow, light spikes,
  eight symbols (plain, ring, ring with ticks, double ring, diamond, square, star, cross-hairs).
- **Star names**: typeface, size, weight, spacing, outline; which names show (every star there is room for, stars
  with real names, major stars and capitals only); for one star, whether it is named (when there is room, always,
  never), the side its name sits on and a nudge. Names never overlap: the more important star keeps its name.
- **Territory**: fill strength, inner and outer glow, patterns (hatching, cross-hatching, dots, broad bands), line
  styles (solid, dashed, dotted, double, ink, none), tint; each power in its own colour or all in one colour with a
  second colour for the powers that are marked. **Territory names follow the territory**: the
  name lies along the long axis of its largest part, curved when the shape bends, sized and spaced to fit, moved
  aside from major stars and capitals where it can be, and left out when it will not fit.
- **Five typefaces are shipped** in `data/fonts/` (Inter, Rajdhani, JetBrains Mono, Cormorant Garamond, Cinzel; SIL
  Open Font Licence, licence texts beside them, listed with the other data sources). They are loaded before the
  first drawing and before every export, so a picture looks the same on any computer.
- **Screen and export draw the same**: the export uses the same look, including a shot's own theme, and the
  background is its own pass.
- Not in this stage, by decision: dragging a name with the mouse (a side and a nudge by numbers stand in), typefaces
  of the user's own, saved presets and rules ("stars in group X use the ring") — copy and paste and the kind and
  group levels cover the same ground for now.

### D470. Routes, places and regions belong to the project (star maps overhaul, stage 5; 14 December 2026)

- **Three new kinds of row, file format 6.** A route (`star_route`) has a name, a kind, a way of travelling, any
  number of stops (each a star or a point in open space), an opening and a closing date, a speed, an optional
  traveller with two dates, notes and a visible switch. A place (`star_place`) is a station, battle, fleet,
  anomaly, marker of the user's own symbol, free text or range ring, at a star or in open space, with dates for
  appearing and vanishing. A region (`star_region`) is a nebula, hazard, rift or other zone, drawn round points or
  wrapped round chosen stars with a margin, with dates. Facts only: how each looks is kept in the look (D467).
- **Lanes become routes.** The two-star lanes kept in a star map's settings since D456 are turned into routes of the
  kind "Lane" when a format 5 file is opened (backup first). The old "arcs" and "distances" switches become look
  values ("Arcs that show depth", "Written on it"). Because lanes move out of the settings, the undo history before
  the upgrade is closed, as at the format 4 upgrade; versions and backups still restore. Files with no lanes keep
  their undo history.
- **Three ways to travel**, chosen per route (the user's answer to question 3): from stop to stop (between stars the
  line can arc to show depth), a free path (a smooth curve through the stops), and jumps (stop to stop with nothing
  drawn between, like a wormhole or a gate).
- **Six kinds of route ship** (Lane, Trade lane, Jump route, Patrol line, Frontier road, Journey) and a map can add
  its own, rename and delete them (not while a route uses one). Only the Route tool's own "+ New kind" also makes the
  new kind the one the tool lays; making a kind in the Routes list leaves the tool alone.
- **Dates.** A route, place or region exists from its opening date to its closing date; either may be empty. Waves
  that travel "only along routes" (D464) use the routes open on the date the wave starts.
- **Networks** are made in one step: every pair of chosen stars within a distance, each star to its nearest few, or
  the shortest web that joins them all (a minimum spanning tree). Pairs already joined by a route of the same kind
  are skipped. The dialog says
  how many routes it will make before anything is written; the whole network is one undo step.
- **A journey** is a route with a traveller: between its two dates the traveller moves from the first stop to the
  last at an even pace along the drawn line. Moving one date past the other carries the other along, keeping the
  journey's length, rather than refusing.
- **Deleting a star** takes it out of the routes through it (a route left with fewer than two stops is deleted),
  removes the places at it, and takes it out of the regions wrapped round it (a region left with no stars is
  deleted), in the same undo step; their looks go with them.
- **The title and subtitle** of the title block are facts of the map (its settings), not of the look, so a theme
  change never loses them.

### D471. The look of routes, places, regions and the map's furniture (star maps overhaul, stage 5)

- **Ten categories now**, as the plan had them: Routes, "Places and regions" and "Legend and titles" join the eight
  of stage 4. 176 settings in all.
- **A new level for kinds of route.** The order is: theme, the map's own changes, the theme's look for a kind of
  route, the map's look for that kind, one route. A theme's look for a kind beats the map's "every route" value, as
  a kind of star's look does. Places and regions have a map level and a level for one place or region.
- **Furniture in the corners.** Title block, legend, scale bar, compass and date stamp each choose a corner; pieces
  that share a corner stack. The title block is drawn only when the map has a title, so maps made before this stage
  look the same. The legend builds itself from what is on the map on its present date: the powers, the kinds of
  route that are open and shown, and the kinds of place and region. The compass points to the galactic centre on a
  map of the real stars and to the top of the map ("Coreward") on an invented one, and turns with the camera. The
  scale bar keeps a round number of light-years true at every zoom; when it is on, the screen's own scale bar steps
  aside and the zoom buttons stand above it.
- **Sector names** on the grid: a letter and number in every square or hexagon, or in every piece between two rings
  and two spokes.
- **Place names keep clear.** A place's symbol sits just above its star, so the star stays in sight. Its name takes
  the first side (right, left, above, below) where it covers no other place's symbol or name; when every side is
  taken it sits on the right. Unlike star names, a place's name is never left out.
- **Export passes**, in stacking order: background, regions, (land), fills, borders, routes, stars, places, star
  names, labels, legend, overlays, then the beauty pass. Regions sit under territory; places and the legend over
  the stars. The passes stack to exactly the full picture (checked by the star-map interface test).

### D472. Working with routes, places and regions (star maps overhaul, stage 5)

- **Stars mode tools**: Select (V), Add star (A), Move (M), Group brush (G), Route (L), Place (P), Text (T),
  Region (E), Measure (R). The Route tool lays a route star after star (or through empty places); double-click or
  Enter finishes, Backspace takes back the last stop, Esc lets it go. Region draws an outline point by point, or
  wraps chosen stars.
- **Lists**: Stars, Groups, Routes (search, a kind filter, the kinds of route with Style, Rename and Delete, and
  "Join stars…" for a network) and Places (places, free text and regions).
- **Panels** on the right for one route (stops in order, reversing, kind, way of travelling, dates, speed and
  travel time, traveller), one place (kind, symbol, at a star or loose, size, angle and curve for text, reach for a
  range ring, dates) and one region (kind, margin, stars it wraps, dates). A star's panel lists the routes through
  it and the places at it, with "Start a route here" and "Put a place here"; the same are in the right-click menu, and
  with several stars selected the menu offers "Join these stars with routes…".
- **Ctrl+K** finds routes, places and regions by name. In Style mode a click on a route, place or region opens its
  own look. The look of a whole kind is reached from a route's panel ("Style every trade lane"), from the kind
  chooser in the Routes category, or from "Style" beside a kind in the Routes list.
- Not in this stage, by decision: dragging stops or region points with the mouse after the route or region is made
  (the panels reorder and remove stops, and Undo covers mistakes); a traveller that waits at stops; routes that
  follow the shortest path through a network by themselves.

### D473. The tilt view: a map laid back, with no perspective (star maps overhaul, stage 6; 14 December 2026)

- **What it is.** A star map's camera has a fourth number beside position, zoom and turn: **tilt**, from 0 (seen
  from straight above, as before) to 75 degrees. A tilted map lies back like a table top; each star stands above or
  below its place on the map by its real height, at the map's own scale. Planet maps never tilt.
- **No perspective** (the plan's choice, and the reference essay's). Far things are the same size as near things:
  a light-year across the screen is the same everywhere, a light-year up the map is shortened by the cosine of the
  tilt everywhere, and a light-year of height is the sine of the tilt everywhere. Measured distances stay true.
- **Two ways of drawing.** The renderer draws a star map as two kinds of thing. *What lies on the map* (grid, the
  table, regions, territory fills and borders, territory names, labels) is drawn exactly as in the top view and
  laid back by one transformation of the canvas, so every border style, glow and pattern works in the tilt view
  without being written twice. *What stands upright* (stars, their names, stalks, routes, places, range rings) is
  placed point by point at its height and drawn at its usual size, facing the viewer. Symbols and lettering are
  never squashed.
- **Names and symbols stay upright when the map is turned.** Before this stage a turned star map turned its star
  names with it. Now a turn (with or without tilt) moves the stars and leaves their names level. With no turn and
  no tilt nothing changes, and the pictures of earlier stages are the same pixel for pixel.
- **The background is not laid back.** Clouds, dust and paper turn with the map but stay flat behind it, like a
  backdrop; grain, darkened corners and scan lines belong to the frame.
- **The table.** In the tilt view a faint disc with a rim shows the map's own extent, so the eye has a floor to
  read heights against. Its strength is a setting of the look ("The table"); it is not drawn in the top view.
- **From the top view to the tilt view without a jump.** The cues of the top view (stalks ending in a small bar,
  routes that arc with depth) give way to the tilt view's own (stalks from the map up to the star, routes that run
  straight between stars at their real heights) over the first 12 degrees of tilt.
- **Stalks.** In the tilt view a stalk joins a star to its place on the map: solid above, broken below, with a
  small mark on the map where it stands. Which stars have one is the map's "Heights and stalks for" setting, which
  now offers all stars, major stars and capitals, capitals only, stars with a name of their own, or one group. The
  stars not chosen can keep a fainter stalk (a setting of the look, off by default). **A crowd is drawn finer:**
  past sixty stalks, those of ordinary stars are drawn thinner and fainter the more there are (never below a fifth
  of their strength), so hundreds read as a hatching that shows the shape of the field; major stars and capitals
  keep their full stalk.
- **Export quality** (the user's answer to question 5). The tilt view is drawn by the same code on screen and in
  export, at any size, and every pass (stars, routes, borders and the rest) is drawn tilted the same way, so the
  passes still stack to exactly the full picture (checked by the star-map interface test).

### D474. The map's layer, the slice for borders and the depth tint (star maps overhaul, stage 6)

- **One layer, two uses.** A star map has a *layer*: the space within a chosen distance above and below a chosen
  height (by default 10 light-years either side of the map itself). It is a fact of the map, kept with its other
  settings, and is used two ways, each off by default:
  - **Slab** ("Stars outside the layer"): shown as ever, dimmed, or left out. Leaving out applies to major stars
    and capitals too, unlike the brightness limit: the layer is about where a star is, not which star it is.
  - **Slice** ("Borders count only the stars in the layer"): borders are worked out from the held stars in the
    layer alone. Nothing about who holds what changes: every held star is still held, still counted for its power
    and still wears its owner's ring; a star outside the layer simply claims no space on this map. The footprint
    (every held star counts, whatever its height) stays the default, as D462 had it.
- **One height for both**, rather than a slab height and a slice height: what the map shows and what its borders
  count are then always the same piece of space, and one slider moves both.
- **Why facts and not look.** The layer changes which stars are on the map and where the borders run, so it
  belongs with the map's facts (like the brightness limit), is undone like them, and a change of theme never moves
  it. How strongly the tint and the table show is look.
- **Depth tint** (look, off by default). Stars above the map are drawn larger and brighter, stars below smaller and
  dimmer; a star on the map is as ever. Two settings: strength, and the height at which the whole effect is
  reached (25 light-years by default). It works in the top view and in the tilt view.
- **Six new settings of the look**, all in Depth (182 in all): mark where each stands, stalks of the other stars,
  tint strength, tint reach, how far the Tilt button lays the map back (55 degrees by default), the table.
- **In the tilt view the layer is drawn**: when the slab or the slice is on, the outline of the map is drawn at the
  layer's top and at its bottom (broken), with two posts between, so the piece of space can be seen.

### D475. Working with depth (star maps overhaul, stage 6)

- **Two buttons beside the zoom buttons**: "Tilt view" (lays the map back to the angle set in the look; pressed
  again, "Top view", lays it flat; a turn is kept until "Straighten") and "Side view". While the map is tilted or turned a small
  panel holds a Tilt slider, a Turn slider, "Straighten" and the "Stalks" chooser, because the first thing a tilted
  map of many stars needs is fewer stalks.
- **By mouse**: dragging with the middle button, or with Alt and the right button, turns and tilts the map; Alt,
  Shift and the wheel tilts it.
- **Editing in the tilt view** (as planned): pointing, selecting, box and lasso selection, claiming, moving stars,
  laying routes, placing places and measuring all work on the stars where they stand. A click picks the star whose
  drawn position is nearest. **Drawing areas by hand stays in the top view**: the area brush, the precise shape
  tool and border-point editing say so in a short message and leave a tilted map alone. New stars and places are
  put on the map's own plane (height 0); a star's height is set in its panel.
- **The side strip** ("Side view"). A narrow band under the map shows every star in view from the side: straight
  below its place on the map, at its height, on a scale that ends at a round number of light-years. It is linked to
  the map both ways: pointing at a star in either rings it in the other, and a click in the strip selects it. The
  layer shows as a band. It is an aid for the screen only and is never exported.
- **Shots.** A shot's start and end views carry tilt; a shot between a flat view and a tilted one lays the map back
  steadily, and a turn with tilt reveals depth through motion. The shot panel has a "Tilt (degrees)" box beside
  the turn. Multi-key moves and the rest of the shot work are stage 7.
- Not in this stage, by decision: perspective; dragging the layer's edges on the map or in the strip (the sliders
  in Style > Depth do it); drawing areas in the tilt view.

### D476. Shots that move: keys, glide, holds and quick moves (star maps overhaul, stage 7; 14 December 2026)

- **Any number of keys.** A shot's camera and its history each have keys: a frame and what it shows there (a view
  with its position, zoom, turn and tilt; a moment of history). Keys are added at the frame shown, moved by changing
  what they hold, and taken out; the first and the last always stay. A shot made before this stage has two keys of
  each, as before, and plays exactly as before.
- **How it moves from one key to the next**, chosen key by key: *Glide* (the default for every new key),
  *Ease in/out*, *Even* and *Hold*. Glide runs one smooth curve through all its keys: it starts and ends at rest, carries its
  speed through a middle key instead of stopping there, and never swings past a key (a monotone cubic, so a
  camera that climbs from one key to the next never overshoots and comes back, and history never runs backwards).
  Position, zoom, turn and tilt are each carried this way; a turn can go past a full circle. Next to an Even stretch
  a glide meets it at its speed. Ease in/out stops at each key, as every shot did before. *Pacing*, above the keys,
  sets every key's choice at once (it reads *Mixed* when they differ), as the one Pacing choice of earlier shots did.
- **History at a speed you set.** Each history key's row says how fast history runs after it, in words ("2.5 years a
  second", "standing still"). *Hold here for 1 s* puts in two keys showing the same moment; the stretch after it
  plays faster to arrive on time. Speed ramps are a key's date moved, with glide smoothing the change of speed.
- **Quick moves** set the end of the shot from its start in one click: push in, pull out (twice and half as close),
  turn left, turn right (a quarter turn), and for star maps lay back (to 55 degrees) and stand up.
- **A longer or shorter shot keeps its timing**: changing the length moves every key, cue and line of text with it,
  so each stays at the same place in the shot.
- **The timeline** shows a track of camera keys, a track of history keys (holds marked) and, for star maps, a track of cues, each
  cue in the first lane where it overlaps no other; a click on a key or a cue goes to its frame.

### D477. Cues and a look for one shot (star maps overhaul, stage 7)

- **Four kinds of cue**, each with a start, an end and a fade, laid on top of the map without changing it:
  - **Focus.** A spotlight on chosen powers (their territory, as drawn on that frame) and chosen stars (a lit circle
    round each, with a smaller one round every star a lit power holds, and its stalk in the tilt view). Everything
    else fades toward the colour of space and loses its colour, by two amounts, with a soft edge that lies outside
    what is chosen: a territory is lit right to its border and the light fades beyond it. Several focus cues add up. It is applied after the names and before the legend and the callouts, which stay at full strength.
  - **Draw routes on.** Before the cue a route is not there; between its start and end it draws itself along its
    length with a glowing tip; after it the route stays. Its name, arrows and traveller wait until it is whole. A
    cue with no route ticked draws every route; routes no cue names are drawn as usual.
  - **Names arrive.** Every star name, chosen star names, or the territory names, faded in on cue. Names keep the
    places they would have anyway, so nothing jumps as they arrive.
  - **Callout.** Text pointing at a star, a place or a point of the map, with a leader line that grows from what it
    points at before the text fades in; in a box or not, in a colour and size of its own, set off by a distance
    measured in pixels of a 1920-wide frame. Callouts have an export layer of their own.
  Borders change in the style their own events set (D465), so a border reveal is an event, not a cue.
- **Why the focus stacks.** Dimming and greying are done the same way on each export layer, and both are linear in
  the layer's colour and its transparency, so the dimmed layers stacked give exactly the dimmed full picture
  (checked by the star-map interface test). A focus that turned everything outside a power into one grey sheet
  would not have had that property.
- **Tools.** Shots mode has three tools for clicks on the preview: Camera (as before), Focus (a click on a star or on
  a power's territory lights it in the chosen focus cue, or starts one) and Callout (a click on a star or on open
  map starts a callout pointing there).
- **A look for one shot.** Beside its own theme (D468), a shot can change any setting of the look for itself; those
  settings lie over the map's own look and over the shot's theme. Switches turn every kind of element on or off for
  the shot: colour of space, nebula, grid, regions, territory fill, border glow, border lines, routes, stalks, star
  glow, stars, places, star names, territory names, legend and callouts. The map itself is never changed.

### D478. Export layers, mattes and poster stills (star maps overhaul, stage 7)

- **Seventeen layers for a star map**, bottom to top: background, nebula, grid, regions, territory fill, border
  glow, border lines, routes, stalks, star glow, stars, places, star names, territory names, legend and titles,
  callouts, and the shot's text; then the beauty pass. Each part of the picture is drawn in exactly one layer, in the
  same order as in the beauty pass, so the layers stack back to it with Premiere's Normal blend. The glows are layers
  of their own so they can be set to Screen or Add. Planet maps keep their layers.
- **The stalks layer** also holds the outlines of the map's layer in the tilt view, which before this stage were
  drawn with the territory and could stack slightly wrong.
- **Mattes**, ticked in the export panel: one picture sequence per power, white where it holds ground on each frame
  and empty elsewhere, moving with the border's own change style. They are named `matte-` and the power's name, and
  the compositing guide says how to use one in Premiere (Track Matte Key, matte alpha) and Resolve.
- **Stills.** One picture of the frame shown at poster size: A3, A2, A1 or A0 at a print resolution from 72 to 1,200
  pixels per inch, 4K, 8K or 16K, or the shot's own size; lying or standing; never more than 30,000 pixels a side.
  The view is as wide as the shot's; a taller shape shows more above and below. It is drawn in strips of about four
  million pixels, each with a margin so glows and names cross the joins cleanly, and written to disk strip by strip
  as a PNG that records its print resolution, its colour space, the moment of history shown and the data credits,
  with a credits file beside it. So a still is limited by disk space, not memory. Vector export for print is later,
  as planned.

### D479. The real stars out to 100 light-years, round any star (star maps overhaul, stage 8; 14 December 2026)

- **A second catalogue file**, `data/stars/hyg-100ly.json`: the 4,049 stars of the HYG database (version 4.4) within
  100 light-years of the Sun, converted by `scripts/fetch-hyg.mjs` exactly as the 50 light-year file was. The stars
  within 50 light-years are the same 978 stars at the same positions in both files (checked by a test). New maps and
  "Add the real stars" use the larger file; the smaller one is kept only so that projects from before format 4 open
  exactly as they were when upgraded.
- **Any catalogued star at the middle.** A new map of the real stars asks for its centre (any named star or catalogue
  name, the Sun by default) and its reach (5 to 100 light-years, 50 by default). When the centre is not the Sun and
  centre plus reach goes past 100 light-years from the Sun, the dialog says on which side the map is incomplete. A
  star at the centre is ranked major; so is the Sun on every real map, as a landmark.
- **Each star map has a frame**: where its centre is in real space (light-years from the Sun) and which ways its
  right, up and height point. A new map's frame is the Sun with the galactic centre at the top, which is where every
  map before it was, so nothing changes for them. Through the frame, stars added from the catalogue later land
  exactly where they belong even after the map is re-centred or turned (D481), and the compass and the grid's
  "galactic centre" label point the right way on a turned map.
- **Distances in space**: a map of the real stars takes the stars within its reach in space (not only on the flat
  map), as before.

### D480. Star lists from spreadsheets, and a map's stars saved as one (star maps overhaul, stage 8)

- **What is read**: a CSV file (commas, semicolons or tabs, quoted cells, any line ends, a byte-order mark), an Excel
  workbook (.xlsx, its first sheet; read inside the app, with no extra package), or cells copied from any
  spreadsheet and pasted. Older Excel (.xls), Numbers and OpenDocument files are refused with the advice to save as
  CSV or .xlsx.
- **What each column holds** is guessed from the headings (118 common names and abbreviations, with units in
  brackets ignored) and shown under each column of a preview table, where any guess can be changed. A list with no
  headings is read as name, x, y and height. A role belongs to one column at a time.
- **Four ways to give positions**: x and y on the map from its centre (with a height); galactic x, y, z from the Sun;
  right ascension, declination and distance (or parallax), as star catalogues give them; galactic longitude, latitude
  and distance. The last three go through the map's frame (D479) with the same rotation the bundled catalogue was
  converted with, so a star typed in from a catalogue lands where the bundled one is (checked to 0.002 light-years
  for Sirius, Proxima, Vega and Altair). Light-years or parsecs. Angles as plain numbers or in parts ("14h 29m 43s",
  "14 29 43", "-62° 40′ 46″"); right ascension in parts is always hours, as plain numbers it is hours or degrees.
- **Everything else a star has**: name, catalogue name, type (a letter, a spectral type or words such as "red
  dwarf"), spectral type, brightness (absolute magnitude, or apparent magnitude and distance, or luminosity in Suns),
  rank (words or 0 to 2), shown or hidden (a column headed "Hidden" says yes for hidden), groups (several split by
  ";" or "|"; a group of that name on the map is used, any other is made), notes and system (stars naming the same
  system are tied together).
- **Rows that cannot be read are left out and listed** with the reason. Stars beyond the edge of an existing map
  either make the map larger (up to 200 light-years) or are left out, as the user chooses; stars whose names are on
  the map already are left out unless the user says otherwise. Imported stars are the user's own (not locked, not
  credited to a catalogue). One import is one step of Undo.
- **Saving a star list** writes every star of the map as CSV, nearest the centre first, with headings the importer
  reads back without any choices: name, catalogue name, x, y, height, type, spectral type, absolute magnitude, rank,
  visibility, groups, notes and system. A map saved and read back into a new map gives the same stars, groups and
  systems (checked by a test). It opens in Excel with its letters right.

### D481. Re-centring and turning a map (star maps overhaul, stage 8)

- **Any star at the centre**, from the map panel ("Centre and direction…"), the right-click menu ("Make this the
  centre of the map…") or Ctrl+K. The old menu item that only moved the view is now called "Centre the view here".
- **Three ways to turn the map**: back to the flat of the galaxy with its centre at the top; flat through stars the
  user selects (the plane through the centre that runs closest to them; the dialog says how far from it the
  furthest of them lies); or turned and tipped freely (a turn in the plane, and the top and the right side tipped
  towards or away from the viewer). A tilt of the plane is limited to 80 degrees, past which what is drawn on the
  map would be squashed flat.
- **Stars keep their true distances**: each moves by one turn about the new centre, so heights change when the plane
  is tilted and nothing else does. The map's frame (D479) records the change.
- **Everything with a place on the map moves with it**: routes' stops in open space, places (those at a star stay
  at it; text and fleets turn with the map), regions drawn by hand, border handles and treaty lines, areas drawn by
  hand in the parcel map, the arrows of war fronts and lines of cessions kept with their events, the way fronts
  sweep and where drawn changes start, the camera of every shot of the map (which keeps showing the same stars,
  turned with them) and callouts at a point. Claims, groups and looks belong to stars and are untouched. Things
  drawn on the plane move with the plane: when it is tilted they are laid onto the new plane, so a shape drawn on
  the map keeps its place among the stars as seen from above.
- **Stars that would end up beyond the edge** either make the map larger (up to 200 light-years) or are deleted as
  Delete would delete them (routes mended, claims and looks dropped), as the user chooses. The dialog shows the
  result from above and edge-on before anything changes. The whole change is one step of Undo.
