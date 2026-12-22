# Flat maps and city maps (area 8)

Branch `claude/flat-city` · decisions in `docs/streams/flat-city-decisions.md`, D8000 to D8999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: set up. The branch starts from the joined copy at D660.
- **22 December 2026, D8000: the overhaul of flat landscape maps is planned, not built; it awaits the user's go.**
  The plan, six sheets for the user and the study: `docs/research/flat-maps/landscape-quality/` (`PLAN.md` first).
  Five decisions are the user's (the plan's part 5). Next, on the go: the plan's steps 1 to 3 (colours and lines
  tied to real heights; relief that reads; the three views), measuring the drawing's speed before step 2.

- **22 December 2026, the go given** ("start the steps and do them all automatically"; the five decisions as
  recommended). Built: steps 1 to 8 and 10 to 12 (D8001 to D8012), and the brush as paint (D8013). **Open: step 9, finer ground** (measured, D8009: needs a
  session of its own); textures of woods, rock and water; valleys carved by water in a built range; city maps'
  own overhaul. The user has not yet seen the result in their own app.

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "Flat maps and city maps."
- 22 December 2026 (D8000): "Creating a flat map, for both city and landscape ones, it's just extremely bad and feels
  very inconvenient. From small tools like a lake only being able to be drawn with a straight tool. And then
  everything feels extremely manual. And whenever I change some parts of the land, the quality of the actual map
  drops down severely. So this needs a good overhaul for the actual quality of the map. The terrain, and also just
  basic flat views of the maps. So plan how we can extremely improve the quality of these flat maps. For now
  especially focus on landscapes. And how we adjust the landscapes themselves. So maybe first focus on the quality of
  just the maps alone, how good they look, and the different views of them (especially a terrain view of the a flat
  map). This is a big improvement I'm hoping you understand. So plan how we will do this, analyse other flat maps,
  and also just overall maps of landscapes and stuff like that, including terrain maps and the lot. And the inbetween
  of a decently looking terrain but also very minimalistic. Everything all the sort. The colours, the mild textures
  and everything like that"

- 22 December 2026 (the go for D8000's steps): "Ok start the steps and do them all automatically including changing
  the model and effort. Go ahead and finish this quickly. And if you need to, use fast mode as well"
- 22 December 2026 (D8013, through the area's parent): "also something to consider as well, just a little idea that
  you could add. Changing how the brush works for stuff like raise land and stuff like that. It should be
  automatically applied alongside the brush, like a paint brush, not so you need to hold down, drag the brush
  around, and then when you let go it applies. It should apply on the fly so you could circle around the same place
  and it goes higher and higher and that sort of stuff. But anyways keep that in mind and continue"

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

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`).

- **Looking at a flat map in the test browser**: `docs/research/flat-maps/landscape-quality/kit/lib.mjs` opens a
  new Region at 1,916 × 1,118 and gives the user's hands (clicks, strokes, the wheel) at places in kilometres;
  `tour2.mjs` to `tour5.mjs` use it (build first; each needs a free port). Heights can be given whole through
  `__mapmaker.bench.flat.heightsFromPicture` (`tour5.mjs`).
- **Where each fault of D8000 sits in the code**: `landscape-quality/CAUSES.md`.
- A Region of 500 × 350 km has heights every 500 m (about a million cells for any map); the brush's first size is
  150 m on every map.
- The sheets are remade with `kit/sheets.py <scratch> sheets` from the tours' pictures in a scratch folder (`t2` to
  `t5`, `mock`, `refs`); the sketches with `land.py` then `looks.py`.
