# L3: Deep space adjusted in depth: notes for the area's records

## Decision entry (D6012)

**Why.** The user: "the deep space looks good in the pictures but … I want to be able to fully customise it in depth."

**What.** (Pictures: `looks/L3-moods-plan.jpg`, `L3-moods-real.jpg`, `L3-panel-short.jpg`, `L3-panel-all.jpg`,
`L3-own.jpg`, `L3-dust.jpg`; remade with `trial/capture-l3.e2e.ts.txt`.)
- **A first page "Deep space"** in the look's panel, shown while the look draws it and opened first, once a map a
  sitting: six **moods** as small true pictures of the user's own whole map (Natural, Cold, Warm, Clear, Heavy,
  Dawn), then **the short list** (16 sliders in five groups, and "Another arrangement"), then links to the full pages.
- **A mood** writes its settings in one step (one Undo) and takes every other mood's back; Natural is the look as
  it was. Each can be adjusted afterwards; the panel then says no mood is in use as given (`space-moods.ts`).
- **Every setting** gone through: plain label, a hint that says what is seen, ranges whose ends draw a sound picture
  (exposure now starts at 0.4, not 0.2: at 0.2 three quarters of the picture were black).
- **One region by itself** (its panel, "Its cloud in Deep space"): strength, raggedness, how much it glows, how much
  it hides, another arrangement; its colour as before. A rift shows those that mean something for it. The settings
  hang on the region, not on the kinds "nebula" and "rift" (`REGION_CLOUD`), so L3b's dust cloud can list its own.
- **One star by itself**: its own colour, size, glow and light spikes now reach its light and its light on the
  dust; new: "Its light on the dust" (0 to 4).
- **New in the look**: "Glow from one side" (far sky) and "Stronger towards that side" (the galaxy's light on the
  dust), both 0 by default; Dawn uses them. The cloud size's range is 2 to 400 light-years.
- **Cloud size suits the map**: choosing the template in the gallery sets it to 24 light-years at a radius of 50, in
  proportion, in the same Undo step; a map that already has the look keeps its number.
- **Answers at once**: a value tried by hand is drawn coarsely (as while the view moves); a newer value replaces one
  not yet drawn; the fine picture follows 0.3 s after the last picture was shown. Dust, light, and lens are remade
  only by their own settings (as before; now tested).
- **Small true pictures** in files of their own (`ui/star/space-picture.ts`) for L5; the gallery uses them.

**Measured.** Test browser (software drawing, 1,100 × 680): dragging "How much" dust, a coarse picture 0.42 s, the
fine one 1.1 s; dragging "Exposure" 0.23 s and 0.5 s; a mood's small picture 0.2 s. **A real graphics card was not
measured.** 88 settings: every one changes the picture between the ends of its range (the least: the star's core,
46 points, far in; the rest over 300) and both ends are sound (under 60 % black, mean lightness over 10 of 255,
under 2 % burnt). Before and after, 30 pictures at 1,916 × 1,118 (ten classic looks flat, Deep space flat and close,
three in 3D; drawn and on screen): **largest difference 0, no point differs**. Checks: see "For the area's page".

**Choices made without asking.** The page is the value `'space'` of the store's `styleCat` (no change to shared
files). The cloud size is fitted only by the gallery and only for the software's own template, not when "Space"
is switched to deep by hand or a user's theme is chosen (their number is theirs). Mood pictures show the whole map
without names. A mood leaves cloud size, arrangement, the stars' brightness, exposure and quality alone.

**Tried and not kept.** Dawn with a strong glow from the side (1.6): a flat rose fog over half the picture that hid
the far stars; kept at 0.65 with rose dust. The fine picture 0.3 s after a value was *asked for*: on a slow card it
cut in between two moves of the hand (40 moves took 52 s in the test browser; now 16 s).

**Where it falls short.** Dawn's light from one side is a soft wash, not a lit horizon, and is the weakest of the
six; on a wide window it greys the far stars on that side. Clear and Natural are alike in colour (they differ in
dust and far stars). A nebula at its strongest with its glow at most burns out to white. The star light's reach is
not fitted to a large map, only the cloud size. "Its light on the dust" set for all stars at once shows only with
"Hold the bright back" below 1 (the light is evened out otherwise). The gallery's fitting is tested in its sums,
not by a click in the app. Speed on a real card is unknown.

## For the area's page

- **State**: L3 built and joined. Not in it: dust placed by hand (L3b). L4 not started.
- **Checks**: typecheck clean; `npm test` (numbers in the message to the parent); build; `e2e/star-space-settings.e2e.ts`
  (new, 8 steps, 5 minutes), `e2e/star-space.e2e.ts`, `e2e/star-space-real.e2e.ts`, `e2e/star-map.e2e.ts`.
- **For 3D and exports**: nothing changes where Deep space is not drawn (the stand-in is as it was). A builder who
  brings Deep space there must hand each star its own look (`SpaceStar.own = starLookOf(look, scene, star)`, as
  `star-map-renderer.ts` now does twice), and read a region's cloud with `look.cloud(id)`. "Glow from one side" is
  measured across the picture (`uSide`, `uMiddle`, `uHalf` in the compose step): a poster or a tile must give the
  whole picture's middle and half-size, not the tile's, or the glow breaks at the seams.
- **For L5**: `drawSmallPicture(canvas, { width, height, theme?, over?, whole? })` and `queuePicture(job)` in
  `src/ui/star/space-picture.ts` draw any look of the present map small and true, one at a time.
- **For L3b**: a region's own settings are `region.strength`, `.ragged`, `.glow`, `.hides`, `.seed`
  (`SPACE_ITEM_DEFAULTS`); which of them a kind shows is one line in `REGION_CLOUD` (space-fields.ts).
- **While trying a value** the renderer draws coarsely when `spaceAdjusting()` is true (`setSpaceAdjusting`,
  star-space.ts); `spaceMeter.tried` says a frame was such a one.
- The test hook `window.__spaceTry` (counts of values tried and drawn) is for the tests only.

## Corrections to BUILD.md

- Part 3, point 1: the moods' values are those of `src/star-look/space-moods.ts`, tuned by eye in the app; the
  trial's numbers were the start for Cold, Warm, Clear and Heavy only. Dawn is new (it needs the two "side" settings).
- Part 3's table: add "Glow from one side" (`sky.side`) under the far sky, "Stronger towards that side"
  (`dust.sideMore`) under dust, "Its light on the dust" (`star.dustLight`) under one star, and the region's five.
- Part 3, cloud size: fitted by the gallery when the template is chosen (not by the renderer, not per frame); the
  range is 2 to 400.
- Tests (line 374): "both ends of each range draw" is now "draw a sound picture" with the three marks above; lenses'
  exposure starts at 0.4.
