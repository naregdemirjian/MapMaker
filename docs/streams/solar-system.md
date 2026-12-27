# The solar system: its maps and views (area 5)

Branch `claude/solar-system` · decisions in `docs/streams/solar-system-decisions.md`, D5000 to D5999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: **the side-by-side view laid out anew (D5000)** and **the orbits true to scale set right (D5001): done
  and joined.**
- 25 December 2026: **three small faults mended and joined**: Jupiter's moons at their true places (D5002), nothing over
  another thing in an own solar system's bar (D5003), a linked planet's map offered its system's light, year and size (D5004).
  Nothing else started; the next number is D5005.
- Seen and left, for whoever takes them up: the nine other moons start at made-up places, four of them a steady angle off that
  one number each would set right (the numbers: D5002). Galaxy maps': in the smallest window "Other star systems" lies partly
  under "Looks…".
- Waits for the user: nothing.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "Maps of the solar system. Solar system map (and its views and stuff like that)."
- 22 December 2026, asked whether those are two things: "maps of the solar system and solar system map are the same
  thing". One area.
- 22 December 2026, the first task: "In our solar system, in the side by side view. The fit screen options are a bit buggy.
  Make it so there is a button that prevents planets overlapping each other. Rotating in the side by side view actually is a
  bit buggy. Check it out, like it rotates over the wrong thing. In many instances, things like mercury and other planets
  overlap each other, especially going into the sun. So the side by side view of the solar system needs a bit of an
  overhaul. Make sure it looks perfect." Done: D5000.
- 22 December 2026, told that planets closed in on are drawn too large in the Orbits view with true sizes, and asked whether
  to set that right too: "Correct the orbits". Done: D5001.
- 25 December 2026, after a list of small faults was shown: "Fix the mistakes". Done: D5002 to D5004.

## What is yours

`src/space/solar.ts`, `solar-row.ts`, `row-drawing.ts`, `row-names.ts`, `own-system.ts`, `planet-photos.ts`, `exoplanets.ts`,
`sky-look.ts`;
`src/domain/own-system.ts`; `src/ui/components/SolarRow.tsx`, `OwnSystem.tsx`, `SkyLook.tsx`; `src/ui/own-drag.ts`;
`data/solar-textures/`; `test/solar`, `solar-orbits`, `solar-row`, `own-system`, `own-linked`, `own-bar`, `own-drag`, `planet-photos`,
`exoplanets`, `sky-look`, `space`.

New files of the area are yours too: name them so that it shows.

## Neighbours

- **Galaxy maps** and **Star maps** share the space view with you: `src/ui/components/SpaceView.tsx`,
  `src/space/space-renderer.ts`, `space-view.ts`, `scene.ts` are shared among the three; keep to your own lines.
- **Globe**: flies out to the bodies; their pictures and orbits are yours.
- **Map Studio**: a body's own map is made by its planet maker.
- **A wish of Globe view (26 December, D1202)**: a planet or moon of the user's own can wear rings now, kept with its map or, without one, in the system's
  (`lookOfMap`, `lookOfBody` in `src/domain/globe-look.ts`: `rings`, `ringInner`, `ringOuter`, `ringColour`). The globe draws them; the orbits and the row
  could, as they draw Saturn's. The button "Rings…" under a body's facts (`GlobeLookButton`) is ours.
- **Small wishes of Globe view (26 December, from the last look over the globe)**, all in Properties while the *globe* shows the system: "Drag it on the
  map: along its orbit…" stands there too, where a drag turns the globe; "Distances: True | Compressed" does nothing there (Orbits only); and "1.00 au away
  on average (1 times as far as the Earth from the Sun)" could leave out the bracket when it is 1.

## Read first

D191 to D193, D451 (a solar system of the user's own starts blank), D542, D572.

## The area's checks

The tests above; a look in the test browser at "Our solar system" and at a custom one.

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`).

- **The row (D5000)**: `solarRow(t, row, look)` lays everything out in map units (`Star.radius`, `fit`: how much of the map the
  whole takes). `spaceReach(scene, w, h, turn)` turns that into makeSpaceView's radius: **every caller that draws a space
  scene must ask it** (the app's view and `drawSpaceFrame` do), so that a camera with no place and zoom 0 shows the whole row
  in any window. Sizes count from what fits (`fitted`); a row stored before D5000 has none of the new settings and is read by
  `solarRowOf` with its old sizes.
- A new shape of star or a new ring: give its reach in `SHAPE_REACH` or `rowReach`, else it is not kept clear.
- The row's camera is kept under `<map>#row` (`#rowpreview` on the Timeline page), beside the orbits'.
- In a shot the row is the map's own layout; while working, a view kept on this computer (D498).
- To look at every setting of the row and be told what overlaps: `docs/research/solar-system/kit/row.mjs` (its head says how).
- **The orbits (D5001)**: a line of an orbit starts at its body (`orbitTurns`): draw any new one so, or it passes the body by
  when closed in on. True to scale (`Star.radius`), how large a body is on the screen comes from `trueRadius` alone, and what is
  drawn round or beside it from `DrawnStar.disc`. To measure it in the app: `kit/orbits.mjs`.
- **The moons (D5002)**: one set of numbers in `solar.ts` for the map and the globe. To hold every body against NASA's places on
  any dates: `kit/jpl.mjs` (6 seconds).
- **The bar over a map of space (D5003)** stands inside a wrapper (`.on-map`), but not on every map: a rule that sets it aside
  must name both forms, as `test/own-bar.test.ts` checks.
- **A planet's map and its system (D5004)**: the map takes from the system when it is made (`definitionForBody`) and when the
  user presses the button (`bodyNews` says what differs, `takeFromSystem` takes it), never by itself. Anything new the system is
  to give goes into the first two. Where another light is given to a planet, read its kept land first (`simFoundation` with
  `keptOnly`): so it stays also for planets of older versions.
