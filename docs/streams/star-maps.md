# Star maps (area 6)

Branch `claude/star-maps` · decisions in `docs/streams/star-maps-decisions.md`, D6000 to D6999 · the rules: `docs/STREAMS.md`

## Where things stand

Kept true by the area's sessions at the end of every step: what is done, what is next, what waits for the user.

- 22 December 2026: **the star map with borders is seen flat or in 3D** (D6000): done, joined in. Next: whatever the user asks.
- 22 December 2026: **a star map opens in 3D, and then as it was last seen; no Tilt and Turn sliders** (D6001),
  **nor Turn and Tilt boxes in its shots** (D6002).
- Open, small: how smoothly 3D turns on the user's own computer (not measured; to be asked).

## What the user asked for

In the user's words, added to as they give the tasks.

- 22 December 2026, the list of areas: "Star maps."
- 22 December 2026: "Star systems need to act as 3d. It should either be a 3d view where I can wonder and rotate and move
  around it like proper 3d. Or the 2d map like style. The default map for stars around the sun does this right, but not
  generated star maps." (D6000)
- 22 December 2026: "the default should be 3d, but it remains as how they chose it last"; "and remove the whole tilt and
  turn thing, the camera should be hand controlled". (D6001)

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

What a later session of the area must know (in place of `docs/DEVELOPMENT.md`).

- **3D (D6000)**: `View.deep` is there only when the camera has an `eye`. In it `applyFloor` does nothing: a thing that lies on
  the map belongs on a sheet (`SHEETS` in `star-map-renderer.ts`), one that stands in space is placed with `standPoint` or
  `deepPoint` and sized by `nearerBy`. A new thing drawn on the map must be checked in both views.
- A sheet is reused when only the view changes. While the view moves (`moving`) a sheet a little too coarse will do, and
  `StarMapView` draws a calm frame after it.
- `src/ui/star/depth-view.ts`: into 3D, back to flat, the glide between, and how each map was last seen
  (3D when nothing was chosen yet, D6001). A test that reads places off the screen chooses the flat map first.
- `e2e/star-map.e2e.ts` takes some 4 minutes; `MAPMAKER_E2E_KEEP_GOING=1` runs past a failure.
