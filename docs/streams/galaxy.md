# Galaxy maps and the Galaxy Studio (area 3)

Branch `claude/galaxy` · decisions in `docs/streams/galaxy-decisions.md`, D3000 to D3999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up, nothing started. The branch starts from the joined copy at D660.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "The galaxy maps, and the Galaxy Studio."

## What is yours

`src/space/galaxy*.ts`, `src/space/legacy/`; `src/ui/components/Galaxy*.tsx`; `src/ui/galaxy-*.ts`,
`my-galaxies.ts`, `studio-drafts.ts`; `src/presentation/galaxy-*.ts`; `data/galaxies/`; `test/galaxy*.test.ts`;
`e2e/galaxy-studio.e2e.ts`; `docs/research/galaxy-studio/`.

New files of the area are yours too: name them so that it shows.

## Neighbours

- **The solar system** and **Star maps** share the space view with you: `src/ui/components/SpaceView.tsx`,
  `src/space/space-renderer.ts`, `space-view.ts`, `scene.ts` are shared among the three; keep to your own lines.
- Posters and exports go through the shared `poster.ts` and `export-driver.ts`.

## Read first

`docs/research/galaxy-studio/PLAN.md` (its faults in §11); D434, D435, D487 to D491, D900 to D922. Galaxies
kept in a project never change shape; looks follow the app (D908).

## The area's checks

`test/galaxy*.test.ts`; `e2e/galaxy-studio.e2e.ts` (long: one part at a time).

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`). Nothing yet.
