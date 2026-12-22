# Star maps (area 6)

Branch `claude/star-maps` · decisions in `docs/streams/star-maps-decisions.md`, D6000 to D6999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up, nothing started. The branch starts from the joined copy at D660.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "Star maps."

## What is yours

`src/ui/star/`; `src/star-borders/`; `src/star-look/`; `src/render-engine/star-*.ts`, `stars.ts`;
`src/world-model/star-*.ts`, `stars.ts`, `routes.ts`; `src/space/catalogue.ts`, `invented.ts`, `territory.ts`,
`realms.ts`; `src/ui/components/Stars.tsx`; `data/stars/`; `test/star-*`, `stars`, `invented`; `e2e/star-map.e2e.ts`;
`docs/star-maps-plan/`.

New files of the area are yours too: name them so that it shows.

## Neighbours

- **Galaxy maps** and **the solar system** share the space view with you (the 3D star maps, D110):
  `SpaceView.tsx`, `space-renderer.ts`, `space-view.ts`, `scene.ts` are shared among the three.
- Both kinds of star map are kept (19 December): the flat ones with borders and the 3D ones.

## Read first

`docs/STAR_MAPS_PLAN.md`; D452 to D482; D110 to D118.

## The area's checks

The tests above; `e2e/star-map.e2e.ts`.

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`). Nothing yet.
