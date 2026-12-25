# Step 6a's hand-over: a solar system of one's own on the globe (for 5c and 6b)

**Built since (step 6b, 25 December 2026): D1167 to D1175; what it became is in `app/`; how it is made, on the area's page, Notes.**

25 December 2026. **In the app nothing is changed.** On the branch: the numbers (`src/globe3d/system-view.ts`,
`src/ui/globe-system.ts`, 18 tests; D1150). Tried in a scratch copy: the flights (`../kit/system/`; D1151). Pictures: `flight.jpg`
(planet to planet; the change of world), `outside.jpg`, `more-flights.jpg`; three films, `film-….mp4`.

## What it costs (this container; the drawing in software)

| | |
|---|---|
| From the click to the arrival | planet to planet 6.0 s, moon to its giant 4.0, from outside to a moon 4.9; planned in 8 ms (54 at most) |
| A world's pictures, its map not opened yet (a quick planet) | 4.2 to 5.2 s: land 3.1 to 4.0, heat and weather 0.7 to 1.2, all else 0.3. **They come about when the flight arrives.** Land made before: 0.3 s |
| **What holds the picture too long** | its colours, half a second in one go (370 to 890 ms); its land, in 21 pieces of 130 to 310 ms. Over two frames also: the ball's face 50 to 120, the weather prepared 25 to 90, the pictures' pieces 25 to 60, the laying on the card 20 to 50 (three pictures: one a frame) |
| Memory on the card | a quick planet 27 MB with clouds 2,048 across (two: 53); 107 with the app's widest, 8,192 (two: 213); a planet in detail 64 more each. The faces 5, the two small pictures 4 |
| A frame on the way | 0.62 to 1.00 of the dearer of the two worlds |
| The change of world, at one moment | in the sky no dot differs by more than 1 of 255; the world's light by 0.3 % at most; dot by dot the world by 3 to 4 of 255 (its sharpness) |

## How it is made (each point was tried another way first)

1. **One space, one camera.** `spaceOf` has the system in its own axes (km); the camera lives there (`Cam`). Each frame is handed to
   the world drawn (`viewOf`, `roundAbout`), the sky turned with it (`skyOf`, the frame's `celestial`). So nothing moves.
2. **Which world is drawn in full** (`stageOf`): the largest from 8 dots of radius, the one flown to counting double. Up to two others
   on the card are drawn by their own programs too, small, into a picture their ball wears: therefore the change is not seen.
   Where none is large: `openSpace`, a speck behind the camera. A world without a map stays a ball at every size.
3. **The light is the space's** (each star's, by distance), not the planet's own settings', in a linked planet's globe from the start
   (else it jumps at the click). The eye's light (`eyeS`) goes evenly from one world's to the other's; its opening is measured at both ends, small, never on the way.
   From outside it is set for four times the light there; at a star it closes until its face shows (`closedFor`).
4. **From point to world**: a point of light grows no brighter from 0.4 dots across and gives way to its ball by 4.5; the ball falls from
   white to its true light at 16. A mapped world's colour as a point is its map's (`afar`).
5. **Sizes enlarged**: every world lit alike (`Space.even`), no shadows, no neighbours' light. **No star**: one is lent (`lent`); the
   list says so.
6. **Names and orbit lines**: `namesShown`, `lineShown`; when they fade: `over` in the trial's `globe-system-trial.ts`.

## 5c takes from the patch

All of `bodies.ts` and of `bodies-frame.ts` that is marked (Step 6a) but faces and pictures (`face`, `pic`, `over`); and leaves two
places for pictures free in the balls' programs: with them an invented world reads 13, with two suns 14, a hot one 15, **a hot one with two suns
all 16**.

## 6b, in this order

1. **The page must not stand still** (`src/terrain/`, another area's): `generatePlanetAsync` rests by time (8 ms), not by 48 rows;
   `biomeColours` in pieces; or both in the worker that `planet-engine.ts` has. Without this every first flight stutters.
2. `globe-planet.ts`: `inventedNow`, `openSpec`, `openMayGlow`, `openSystem` take a map (the patch has the first three). `store.ts`:
   `simFor(def, spaceId)`, as `makeReliefFor` has it. All else that makes the pictures needs no open map.
3. `scene.ts` (`celestial`, `open`, `eyeS`, `closes`; `closes` in 5b's `suns.ts` too, line 184), `renderer.ts` and `shaders.ts` (faces, small
   pictures, the air's tables kept for four airs: without that up to 1.4 times the cost). Two stars or more: `suns: around.suns`.
4. `view.ts`: the planet worn is one of several: all that is its own (`WORN`; since 5b its suns too) is set aside and taken up again,
   nothing sent anew. The flight in the frame's loop; wheel and mouse about the body the camera is at (`plainStand`); `far()` passed by.
   Three worlds on the card at most, those not in full with clouds 2,048 across.
5. `globe-state.ts`: `refreshInvented`, `letOthersGo`, `globeForMap` go by the world worn, not the map open. At the click: the pictures begun,
   and the programs of the arrival's own frame asked for (`ready(kind, false, extra)`), or the card stops the picture on the way. Pictures that
   come late fade in over half a second (`came`); until then a plain ball (D1014).
6. **Faces of worlds not opened yet**: keep each face on this computer by its pictures' key (some 100 KB); make missing ones after the globe
   stands still, one at a time, only for quick planets and for land that is there.
7. `map-views.ts` (`globeScope`, `viewsOf`) and `Globe.tsx`: the list (`worldList`, `opensOn`), names, orbit lines, sizes, "The whole
   system", "Open its map"; an empty system says so. Clicks in the sky by `discOn`. Stills, films and saved views: body and camera.

## Tried and not kept

- Average clouds on a ball's face (a grey veil); its light matched by numbers, or a cross-fade by size (seen): the small picture instead.
- Drawn in full from 2.5 dots (dearer, no better). The point of light gone at once (a jump), or fading within the ball (a white spot).
- The eye measured on the way (the sky pumps as the star passes). From outside set for the light there (the glare hides the near
  orbits), or for ten times it (the far ones go dark).
- The clock running on in flight, up to 600 times (one flight in sixty met a moon on its way). Turning at an even speed (a whip).
- The flight out looking at the system's middle from the start (bare sky for half of the way).

## Short of the mark, and guesses

- **Nothing ran live**: the films' pictures were drawn one by one. 60 a second, and the programs' time on Windows, are not proven.
- Flown between quick planets only: no simulated one, no hot one, no two suns, no picture of a second click on the way (numbers only).
- On a flight past the star there is most of a second of nothing but sky (`flight.jpg`, 3), where the two worlds lie on opposite sides.
- With more than three mapped worlds in view (enlarged) the others wear their maps without clouds. The real Earth's map, linked, is a
  plain ball for now; giants without a map are plain balls (D194).
