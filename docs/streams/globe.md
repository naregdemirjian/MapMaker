# Globe view (area 1)

Branch `claude/globe` · decisions in `docs/streams/globe-decisions.md`, D1000 to D1999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up, nothing started. The branch starts from the joined copy at D660.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "Globe view."

## What is yours

`src/globe3d/`; `src/ui/globe-*.ts`; `src/ui/components/Globe.tsx`; `src/render-engine/globe-gl.ts`;
`data/globe/`; `test/globe3d-*.test.ts`; `e2e/globe-direct3d.e2e.ts`; `docs/research/globe/`.

New files of the area are yours too: name them so that it shows.

## Neighbours

- **The Earth** and **Map Studio**: the globe shows their ground; the pictures it is given are theirs, how it
  shows them is yours.
- **The solar system**: out past the Moon (`globe-space.ts`, `globe3d/far.ts`, `worlds.ts`) the bodies are its.
- The View button and what a view keeps (`src/ui/map-views.ts`) are shared.

## Read first

`docs/GLOBE_PLAN.md`; D443 to D448, D437 (Direct3D: a program reads 16 pictures at most), D439. 60 frames a
second first (`CLAUDE.md`).

## The area's checks

`test/globe3d-*.test.ts`. On Windows only when the user asks: the build's `check: globe` (4 minutes).

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`). Nothing yet.
