# Flat maps and city maps (area 8)

Branch `claude/flat-city` · decisions in `docs/streams/flat-city-decisions.md`, D8000 to D8999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up, nothing started. The branch starts from the joined copy at D660.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "Flat maps and city maps."

## What is yours

`src/domain/flat*.ts`, `bring-dxf.ts`, `bring-svg.ts`, `region-maps.ts`; `src/ui/flat-*.ts`, `region-maps.ts`,
`linked.ts`, `packs.ts`; `src/ui/components/Flat*.tsx`; `src/render-engine/flat-*.ts`; `src/presentation/flat-*.ts`;
`src/export/game.ts`; `src/server/gpkg.ts`, `library.ts`, `linked.ts`; `scripts/flat/`; `test/flat-*`, `region-maps`,
`shared-library`; `e2e/city-maps.e2e.ts`; `docs/research/flat-maps/`, `city-maps/`.

New files of the area are yours too: name them so that it shows.

## Neighbours

- **Map Studio**: flat and city maps are made in its studio; the gallery of new maps is shared.
- **Looks**: `FlatLooks.tsx` is yours.
- The point of the software holds hardest here: the user invents, the software builds; templates only for the
  makers, of common real parts (D387, D388).

## Read first

`docs/FLAT_MAPS_PLAN.md`, `docs/FLAT_MAPS_LATER_PLAN.md` (three costly steps not wanted, 20 December),
`docs/CITY_MAPS_PLAN.md`; D380 to D431, D631 to D647.

## The area's checks

`test/flat-*.test.ts`; `e2e/city-maps.e2e.ts`.

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`). Nothing yet.
