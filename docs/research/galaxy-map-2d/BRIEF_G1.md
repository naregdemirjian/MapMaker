# Step G1: the galaxy as a 2D map: the view and its first three designs (brief by the area's parent session, 29 December 2026)

You are a sub-session of area 3, "Galaxy maps and the Galaxy Studio". Push only to `claude/galaxy` and, at the join of the
finished, checked step, to `claude/new-features`. The user is not a programmer and never sees this text.

**Read first**: `CLAUDE.md`; `docs/STREAMS.md`; `docs/streams/galaxy.md` (its first lines); `docs/research/galaxy-map-2d/PLAN.md`
whole; D3040 in `docs/streams/galaxy-decisions.md`; the four sheets beside the plan, at full size; `trial/designs.py`,
`trial/stage.py`, `trial/kit.py` (the sketches' recipes: colours, levels, letters, how names keep clear of each other).

**The user, 29 December**: "Ok now it's time for us to work on 2d galaxy maps ... By 2d I don't mean just a standard top down
view, but more of just a 2d real 'map' like kind of view to it, instead of directly looking at a 3d object ... But most
importantly: is how the actual galaxy would look ... there will also be several templates to choose from of how the galaxy would
actually look in these 2d style maps." Shown the eight sketched designs, asked which to build: **"Build all eight"**.
Their taste, said to the star maps (22 December): "views that are extremely good looking ... not just being basic tweaks ...
complete new potentials and almost completely different looks for the set purpose."

## What G1 is

A third choice, **Map**, under the View button of a galaxy map, beside 3D and Picture. The same map: the same powers, held
systems, lanes, dates. In it the galaxy is *drawn*, by a design the user picks. G1 builds the view and three designs:
**Photograph**, **Luminous** (the default), **Atlas**. The other five follow in G2 on what you lay here, so build the designs
as one table of drawings where a new one is one more entry.

## What the parent had read in the code (check it before building on it)

| Fact | Where |
|---|---|
| View on a galaxy offers 3D and Picture only; `ViewId` already has `chart` (star and solar maps) | `src/ui/map-views.ts` (`viewsOf`), `viewNow` in `src/ui/store.ts` |
| A galaxy can already be seen straight down as a photograph ("flat chart"), hidden in Looks | `makeSpaceView(... chart)` in `src/space/space-view.ts`, `ortho` in `galaxy-volume.ts`, `galaxy6-view-eye.ts`, `GalaxyLook.tsx`, `SkyLook.tsx` |
| The galaxy's systems, its own places, its arms' names with a path each | `galaxyCached(g)` in `src/space/galaxy.ts`; the Sun is at x = -26,670 light-years |
| The arms' own lines, also spurs, with strengths along them; ground layers on the CPU at any size | `plan6Of`, `Course6` (`galaxy6-plan.ts`, `galaxy6-courses.ts`), `foundation6()` (`galaxy6-foundation.ts`) |
| The made galaxy's maps on the card: gas and dust, clouds, old light, young light | `Made6` in `galaxy6-making.ts` |
| Ready pictures from straight above | `MILKY_WAY_FACE`, `currentFace`, `faceSoon`, `faceShot` (`galaxy-pictures.ts`, `galaxy-volume.ts`) |
| Who holds a system: an effect of kind `system`, by the system's number, one holder, dated | `holdStars` (`src/domain/commands.ts`), `engine.systemsAt`, `holdingsAt` (`src/space/realms.ts`) |
| Realms in 3D are merged screen circles, not map shapes; reach per system max(R/200, 0.9 R/sqrt(systems)) | `src/space/territory.ts`, `scene.ts` |
| A lane: an effect of kind `lane` between two systems, a dashed straight line | `setLane`, `space-renderer.ts` |
| The star maps' border engine is one pure routine, no star limit, its maths without a scale of its own | `generateBorders` in `src/star-borders/generate.ts`; limits in `settings.ts` (reach 0.2 to 60, gap to 30) |
| Tools on a galaxy: Select, Star systems (S), Lanes (N) | `SPACE_TOOLS` in `src/ui/tools.ts`, pointer work in `SpaceView.tsx` |

## How (decided; the rest is yours)

- **A view, nothing stored anew for the map's content.** Holdings, lanes and dates are read and written by the commands that
  exist. Select, Star systems and Lanes work in the Map view as they do in 3D. The design chosen and its settings are kept with
  the map's look, so a kept map opens as it was left. No kept map changes by itself.
- **Borders are true map shapes from `generateBorders`**, fed with the held systems at the map's date. Its limits are in
  light-years for star maps: **first give it the galaxy in other units** (say 500 light-years a unit) and scale its rings back,
  in this area's own code, touching nothing of area 6. Only if that falls short may an optional scale be added in their file:
  with nothing passed the borders stay as today, held by a test, and a line on `docs/streams/star-maps.md` (the control room,
  D12016). The default reach is the one the 3D realms use, so both views tell the same story. Never compute borders inside a
  frame: keep them by what they were made from; off the main thread if they take longer than a frame.
- **The ground is drawn by the graphics card from layers of the galaxy**, so that lines stay sharp at every size and the map
  moves at full speed; lines, signs and letters lie over it. The layers (where stars are dense, old and young light, dust,
  glowing clouds, the arms' lines) come from the galaxy's own maps where they can be had; the picture from straight above is an
  allowed source in G1, as the sketches used it. Keep the source behind one door, so it can change without the designs.
- **Only galaxies of the new look** (the Milky Way of new maps, the Studio's): the user, 26 December, "don't worry about any of
  the old galaxy maps". An older galaxy simply does not offer Map.
- **A drawing that can be made at any size**, since posters come later (G6).
- New files in this area's names (`src/space/galaxy-map*.ts`, `src/ui/components/GalaxyMap*.tsx`, `test/galaxy-map*.test.ts`,
  `e2e/galaxy-map.e2e.ts`). Shared files as little as the step needs (`docs/STREAMS.md`).
- The software's own parts (the design picker, any panel) in its plain, neutral look (D662). Nothing the user did not ask for.

## The three designs

The sheets are the mark for the look; `trial/designs.py` holds each one's recipe (`photograph`, `luminous`, `atlas`). The app's
drawing should be **better** than the sketch, never a copy of its faults: the sketches' lanes are jagged and their names collide
here and there.

- **Photograph**: the galaxy's own picture from straight above; borders as soft light with a faint fill; white signs and names.
- **Luminous**: no grain; a chosen palette of deep blue, pale blue and a golden middle; dust as calm dark lanes; small pink
  clouds; borders as a glowing line with light inside it; lanes as warm lines of light; systems as small lights.
- **Atlas**: paper; six flat tints with thin level lines by star density; the middle warm; dust as a soft brown; each power a
  flat tint, a deeper band inside its border and a crisp line; rings every 10,000 light-years and lines of bearing; arms named
  along their lines; a frame with letters and numbers, a title, a key, a scale.

In all three: power names large and spaced along their grounds; arm names along the arms; system names by rank, more of them
the closer the view, none on top of another; rings that grow finer closer in; capitals marked (a galaxy has none today: the
system a power held first will do, unless the code knows better).

## The mark

1. In the app, the default Milky Way of a new map: View, Map. Each design at 1,916 x 1,118, whole (150,000 light-years across),
   at 52,000 and at 15,000, with five powers and four lanes set by the test. Beside its sketch it is at least as good, judged by
   eye at full size; say plainly where it is not.
2. The same on two Studio galaxies: one barred spiral, one without arms.
3. What is set in 3D shows in Map and the other way round (a test): a system given to a power, a lane, a change at a date.
4. Borders: closed, smooth, a gap between neighbours, no specks; they change with the date.
5. It moves at full speed: say what was measured, and where (this container draws without a graphics card).
6. 3D and Picture are as they were, to the byte where a test can hold it; all Node tests, types, build.

## Not in this step

The other five designs (G2). Sectors, brush, standings, moving borders (G3). Routes with stops (G4). Places, regions, text, the
other grids (G5). Settings of each design, pictures and posters out (G6). If one of these comes nearly free, leave it.

## Records and the end

Decisions from D3041 at the top of `docs/streams/galaxy-decisions.md`, short. Pictures in `docs/research/galaxy-map-2d/` as
`g1-*.jpg`, each sheet with the sketch beside the app. Bring `docs/streams/galaxy.md` up to date and the plan's part 6. Commit and
push in small steps, every title with `[skip ci]`. At the end: join as `docs/STREAMS.md` says, then one short message to the
parent (`send_message`, session "@parent"): the result first, what was checked, what falls short. Report once, at the end, or
when truly stuck.
