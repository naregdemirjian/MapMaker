# Border shifts and transitions (area 9)

Branch `claude/borders` · decisions in `docs/streams/borders-decisions.md`, D9000 to D9999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up, nothing started. The branch starts from the joined copy at D660.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "Border shifts and transitions."

## What is yours

`src/domain/border-shifts.ts`, `border-points.ts`, `spread.ts`, `reach.ts`; `src/ui/components/BorderShifts.tsx`,
`TransitionLook.tsx`, `ChangePanel.tsx`, `RecordLength.tsx`, `Reach.tsx`; `src/ui/record-length.ts`;
`src/render-engine/front-*.ts`; `test/border-shifts`, `front-*`, `spread`, `pincers`, `reach`,
`record-lengths`.

New files of the area are yours too: name them so that it shows.

## Neighbours

- **Looks**: how a border looks is theirs; how it moves is yours.
- **The timeline and the story line**: a change belongs to an event; the events' pages are theirs, a change's own
  panel (`ChangePanel.tsx`) is yours.
- **Disasters** (area 12): a condition spreading (fire, fallout, floods; `fields-gl.ts`) is theirs; a front moving
  through land is yours.
- **The Earth**: fronts follow its ground (`front-terrain.ts` reads the heights).
- The frame that draws a moving border is in the shared `map-renderer.ts`; who holds what, when, in the shared
  `temporal-engine/engine.ts`: take the greatest care there, every map's history runs through it.

## Read first

D136, D137, D142 (transitions), D195 (generated border shifts), D86, D210, D222, D223.

## The area's checks

The tests above; `test/temporal-engine`, `engine-*` after any change to history.

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`). Nothing yet.
