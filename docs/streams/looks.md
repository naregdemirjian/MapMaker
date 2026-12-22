# Looks (area 7)

Branch `claude/looks` · decisions in `docs/streams/looks-decisions.md`, D7000 to D7999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up, nothing started. The branch starts from the joined copy at D660.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "The looks menu."

## What is yours

`src/ui/panels/Looks.tsx`, `LookParts.tsx`, `DrawingLooks.tsx`, `Effects.tsx`; `src/ui/components/LookEditor.tsx`,
`BorderEditor.tsx`, `GraphicStyleEditor.tsx`, `LabelStyles.tsx`, `CountryFill.tsx`, `ColourSwatches.tsx`,
`StageBar.tsx`, `Keyed.tsx`; `src/ui/stage.ts`, `looks-stage.ts`, `effects.ts`, `effect-drag.ts`;
`src/render-engine/country-look.ts`, `border-look.ts`, `textures.ts`, `label-style.ts`, `effects-catalogue.ts`,
`fill-clusters.ts`; `src/domain/group-looks.ts`; `src/presentation/graphic-style.ts`, `looks.ts`, `shot-looks.ts`;
`test/looks`, `look-*`, `country-look`, `border-look`, `label-style`, `group-looks`, `graphic-style`,
`effects-catalogue`, `stage`, `fills`, `fill-clusters`, `shot-looks`.

New files of the area are yours too: name them so that it shows.

## Neighbours

- **Border shifts and transitions**: how a border looks is yours; how it moves is theirs (`TransitionLook.tsx`
  is theirs).
- **Star maps**, **flat maps** and **galaxies** have looks of their own (`src/star-look/`, `FlatLooks.tsx`,
  `GalaxyLook.tsx`): theirs.
- The drawing itself is in the shared `map-renderer.ts`.

## Read first

D181 to D186, D221, D236 to D240, D248 to D251, D533.

## The area's checks

The tests above; a look at the Looks page in the test browser.

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`). Nothing yet.
