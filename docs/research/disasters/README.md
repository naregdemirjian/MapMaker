# Disasters overhaul: concept pictures (D361)

Mock-ups drawn over the app's own pictures of the Earth, to show the ideas of D361's plan before anything is built.
They are not the app: the effects are drawn by `concept/page.js` in a browser canvas.

`figures/`:

1. `1-today` — the app as it is (8 December 2026): plumes as straight cones cut off by a box, every splotch the
   same blob, an earthquake unchanged for a year.
2. `2-nuclear` — a 1 megaton strike in stages: the flash, fireball and shock wave, the mushroom cloud from above with
   its shadow, a day later (ruins, smoke, uneven fallout bending with the wind).
3. `3-map-rings` — the same as map rings with a legend; sizes compared (15 kt, 1 Mt, 50 Mt). Rough published sizes.
4. `4-radiation` — patchy fallout on the ground, danger zones, the cloud in the air on days 2 and 7.
5. `5-waves` — an earthquake (fault, shaking bands, waves, aftershocks), a tsunami hour by hour, a shock wave round
   the world.
6. `6-shapes` — droughts today and as planned: each its own shape, kept to the land.
7. `7-a-disaster-of-its-own` — a disaster's own panel and its stages in time.

Step 1 built (D362), the app before and after at the user's map size: `step1-1-winds`, `step1-2-shapes`,
`step1-3-land-sea`. Step 2 built (D363), the app with a disaster chosen: `step2-one-thing`. Step 3 built (D364), a strike in stages and as rings: `step3-strike`. Step 4 built (D365), radiation: `step4-radiation`. Step 5 built (D366), earthquakes and waves: `step5-waves`. Step 6 built (D367), the others before and after: `step6-level`.

To draw them again (a running data service on a port; Playwright):

```bash
CONCEPT_DIR=/some/folder node docs/research/disasters/concept/capture.mjs 4317
```

```bash
CONCEPT_DIR=/some/folder node docs/research/disasters/concept/draw.mjs
```

```bash
CONCEPT_DIR=/some/folder node docs/research/disasters/concept/draw.mjs cloud:clean
```

```bash
CONCEPT_DIR=/some/folder node docs/research/disasters/concept/panel.mjs
```

`capture.mjs` photographs the scenes in the terrain view and the plain view (the plain one gives the land mask) and
writes where places fall on the screen (`info.json`); `draw.mjs` draws each scene (`out-<scene>.png`; `:clean`
without titles); `panel.mjs` draws the panel over the clean cloud; `sheet.py` puts pictures side by side.
