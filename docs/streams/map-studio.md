# Map Studio: making invented maps (area 4)

Branch `claude/map-studio` · decisions in `docs/streams/map-studio-decisions.md`, D4000 to D4999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up, nothing started. The branch starts from the joined copy at D660.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "The map making studio for fictional maps."

## What is yours

`src/ui/components/PlanetStudio.tsx`, `RiverPanel.tsx`, `SeaLevelDialog.tsx`, `PrepareHeights.tsx`,
`BrushTip.tsx`, `SmartBrush.tsx`, `Features.tsx`; `src/ui/planet-*.ts`, `sculpt-brush.ts`, `smart-*.ts`; in
`src/terrain/`: `sculpt*.ts`, `river*.ts`, `planet*.ts`, `sea-level.ts`, `stroke-edit.ts`;
`src/render-engine/smart-brush.ts`, `follow-*.ts`, `stroke.ts`; `src/planet/` (the engine: only as the user asks, by
`CLAUDE.md`'s planet rules); `test/planet*` (but `planet-photos`: the solar system's), `sculpt`, `river*`, `rivers`,
`sea-level`, `smart-brush`, `follow-land`, `stroke*`.

New files of the area are yours too: name them so that it shows.

## Neighbours

- **The Earth** shares `src/terrain/` and the terrain's drawing: see its page.
- **Flat maps and city maps** are another area, though made in the same studio.
- The gallery of new maps (`MapGallery.tsx`) and the studio's page (`shell/`) are shared.
- **Globe**: shows invented planets on the sphere.

## Read first

`docs/PLANET_STUDIO_PLAN.md`, `docs/STUDIOS_PLAN.md`; D97, D98, D169, D218, D220, D235, D433; `CLAUDE.md` on
planets (kept planets never change; a change to the laws is a new version, claimed in `CLAIMS.md`).

## The area's checks

The tests above (the planet tests are the slow ones). Looks in the app: `kit/looks.e2e.ts` when the ground changes.

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`). Nothing yet.
