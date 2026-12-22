# Disasters and effects on a map (area 12)

Branch `claude/disasters` · decisions in `docs/streams/disasters-decisions.md`, D13000 to D13999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up. The branch starts from the joined copy at D7001 (Looks' step 1).
- 22 December 2026: **the overhaul is planned and designed** (D13000): `docs/research/disasters/OVERHAUL_PLAN.md`, with
  photographs of today and designs in `docs/research/disasters/overhaul/`. Nothing built yet. **Next: its step 1** (the
  nuclear strike's looks: Symbol, Realistic, Rings; the row of pictures that picks them), once the user has answered
  the two questions still open at the end of the plan's §9 (the split with the Looks page; coast towns).
- 22 December 2026, the user: **"Symbol as usual look"**: a new disaster of every kind gets the Symbol look.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026: "disasters and that sort of stuff, like nuclear bombs and those kind of effects", "that I could add
  onto an earth map". Not the effects of the Looks page: those are area 7's.
- 22 December 2026: "Ok so disasters and effects on the map need a big overhaul. I'm talking about placeable effects
  like disasters, nuclear bombs, droughts, and all the sorts. Not stuff like drop shadow and stuff like that. These
  things need a massive overhaul. And the main problem I'm getting now is that it's so shitty and inconvenient trying to
  edit them. They need easily editable looks, and appearances. Default looks for each one. I'll give you an example,
  and you should use this example to help with all the other disasters and placeable effects: A nuclear bomb. I place
  it down and it gives me this look I don't want, so I should be able to go somewhere and there is a couple options for
  the appearance of the nuclear bomb. One default is a symbol view, which is pretty much just a very minimalistic view
  of the nuclear bomb, that clearly clarifies to any viewers of this map that a nuclear bomb dropped here. And then
  other defaults like a realistic one which actually plays a birds eye view animation of a nuclear bomb. And the size
  depends on what the user clarifies. And also options for the radiation smoke and everything like that. Right now the
  radiation smoke looks absolutely horrible. I don't want to see that shit. It shouldn't be a default. So plan out the
  looks, the appearance of nuclear bombs. See how it would look if there were thousands going off at the same time, if
  it looks bad when there's thousands or if it works together to actually give a really good representation of a
  nuclear war. Do this with all the different views, and with all the different disasters. One important thing as well
  is that if multiple happen at the same time, for anything, it looks extremely repetitive. And another thing is, some
  effects work very poorly in terms of, sometimes placing a massive drought, the effects actually spreads over the
  coast and into the sea which is really strange. And the animation of stuff like that looks really horrible. So yeah
  plan and design and truly think how this will be done. As appearance of these, especially when a lot of them is
  happening, is a top priority."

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

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`).

- **The plan of the overhaul** is `docs/research/disasters/OVERHAUL_PLAN.md` (D13000): its steps table and its
  progress table say what is next. Build one step a sub-session.
- **Photographing the app**: `docs/research/disasters/overhaul/README.md`; `lib.mjs` there opens an Earth map at the
  user's size (the window must be 2,552 × 1,308 for a map of 1,916 × 1,118) and holds the helpers. A photograph in
  software drawing takes 10 to 90 seconds; a thousand strikes placed one by one take 3 seconds, by the brush 10 ms.
- **Where things lie on the sea today**: only drought, earthquake, wildfire and bombardment are placed with "land
  only" (`defaultLook` in `disasters.ts`); a thing without a look (kept from before D362, or made by the Conditions
  tool) lies on everything. `fieldLand()` in `map-renderer.ts` gives the land's picture, and none where a map has
  neither an Earth coast nor heights.
- **A brushed set** (`addDisasterScatter`) is three conditions for all its strikes and carries no `disaster` tag: it
  cannot be chosen. The plan's step 2 makes it one thing.
- **The globe** shows conditions only in its "Map" look (it lays the map's picture over the sphere).
- `src/world-model/view-fields.ts`, listed above as this area's, is about how maps are seen, not about conditions:
  left alone until the parent says whose it is.
- With the Looks area: the split recommended in the plan's §7 waits for the user's yes. Until then change none of
  their files and do not build the strike's looks.
