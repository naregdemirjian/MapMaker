# The solar system: its maps and views (area 5)

Branch `claude/solar-system` · decisions in `docs/streams/solar-system-decisions.md`, D5000 to D5999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up, nothing started. The branch starts from the joined copy at D660.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "Maps of the solar system. Solar system map (and its views and stuff like that)."
- 22 December 2026, asked whether those are two things: "maps of the solar system and solar system map are the same
  thing". One area.

## What is yours

`src/space/solar.ts`, `own-system.ts`, `planet-photos.ts`, `exoplanets.ts`, `sky-look.ts`;
`src/domain/own-system.ts`; `src/ui/components/SolarRow.tsx`, `OwnSystem.tsx`, `SkyLook.tsx`; `src/ui/own-drag.ts`;
`data/solar-textures/`; `test/solar`, `own-system`, `own-drag`, `planet-photos`, `exoplanets`, `sky-look`, `space`.

New files of the area are yours too: name them so that it shows.

## Neighbours

- **Galaxy maps** and **Star maps** share the space view with you: `src/ui/components/SpaceView.tsx`,
  `src/space/space-renderer.ts`, `space-view.ts`, `scene.ts` are shared among the three; keep to your own lines.
- **Globe**: flies out to the bodies; their pictures and orbits are yours.
- **Map Studio**: a body's own map is made by its planet maker.

## Read first

D191 to D193, D451 (a solar system of the user's own starts blank), D542, D572.

## The area's checks

The tests above; a look in the test browser at "Our solar system" and at a custom one.

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`). Nothing yet.
