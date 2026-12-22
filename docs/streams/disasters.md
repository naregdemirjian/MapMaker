# Disasters and effects on a map (area 12)

Branch `claude/disasters` · decisions in `docs/streams/disasters-decisions.md`, D13000 to D13999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up, nothing started. The branch starts from the joined copy at D7001 (Looks' step 1).

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026: "disasters and that sort of stuff, like nuclear bombs and those kind of effects", "that I could add
  onto an earth map". Not the effects of the Looks page: those are area 7's.

## What is yours

What a disaster or a condition is, how it is placed, how it spreads and how it is drawn on a map: nuclear strikes,
fallout and radiation, fire, smoke, floods, lava, earthquakes, waves, missiles, many at once.

`src/domain/disasters.ts`, `disaster-things.ts`, `fields.ts`, `scatter.ts`; `src/world-model/view-fields.ts`;
`src/ui/components/Disasters.tsx`, `Fields.tsx`; `src/render-engine/fields-gl.ts`; `test/disasters`, `fields`,
`missiles`, `view-fields`; `docs/research/disasters/`.

New files of the area are yours too: name them so that it shows.

## Neighbours

- **The Earth**: you draw over its ground and change nothing of it. Two meeting places: `fields-gl.ts` takes the
  terrain's own maths from the Earth's `terrain-gl.ts` (`PROJ`, `INVERT_PLANE`, `TerrainFrame`), and conditions that
  spread over the land (fire, lava, floods: D103) read its heights. Read them, do not reshape them; if the Earth
  area changes one, fit yours to it when you take in the joined copy.
- **Looks**: its plan's step 3 (`docs/research/looks/PLAN.md`: the nuclear detonation's looks, as animation, symbol
  or rings) was agreed with the user before this area was made, and may change `DisasterLook` and the strike's
  drawing as that plan says. Before changing how a strike is drawn, read that plan's progress table (§6): while its
  step 3 runs, work elsewhere; after it has joined, build on it. Choosing a look on the Looks page is theirs; what
  a disaster is and does is yours.
- **Flat maps and city maps** have disasters of their own (`src/domain/flat-disasters.ts`): theirs.
- **Border shifts and transitions**: a front moving through land is theirs (`front-*.ts`); a condition spreading is yours.
- A disaster is an event with changes: the events' pages are the timeline area's. The frame that draws everything
  is the shared `map-renderer.ts`.

## Read first

D361 to D367 (the disasters overhaul: shapes of their own, a disaster as one thing, a nuclear strike in stages,
radiation, earthquakes and waves, famous disasters), D102 to D105 (conditions, spreading over terrain, templates,
thousands of strikes), D171 (missiles), D233 (many at once, with a brush); the pictures in
`docs/research/disasters/`. The user invents, the software builds: no disasters of the software's own idea
(`CLAUDE.md`).

## The area's checks

The tests above; a look in the test browser on an Earth map at the user's size (1,916 × 1,118), in pictures.

## Notes

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`). Nothing yet.
