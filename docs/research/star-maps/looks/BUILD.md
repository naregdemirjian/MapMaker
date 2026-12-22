# Star maps' looks: the builders' notes (D6003)

For the sessions that build the steps of `PLAN.md`. Read that first; this page says how. Nothing here is built.
The pictures were made by `trial/` (numpy and PIL): `space.py` is the arithmetic of the realistic view, `flat.py` the
flat map, `deep.py` 3D, `sketches.py` the four template sketches. **`space.py` and `flat.py` are the reference**: a
shader that does the same sums gives the plan's picture. `python3 flat.py flat out.png` remakes it (40 seconds).

## Rules that bind every step

- **A kept map never changes.** `storedLook` (`src/star-look/look.ts`) leaves the theme out when it is `DEFAULT_THEME`,
  and `createStarMap` writes no look at all. So "no theme" must go on meaning `deep-field` for ever: keep `DEFAULT_THEME`
  as it is for reading, add a second constant for new maps, and have `createStarMap` write that theme into the new map.
- **Today's ten themes draw exactly as now.** Every new chooser below gets today's drawing as its value in `BASE`, and a
  test compares a picture of a classic theme before and after the groundwork.
- **The passes still stack to the full picture** (`STAR_PASSES`, `export-driver.ts`, the check in `e2e/star-map.e2e.ts`).
  Light does not stack by itself; see "Layers" below.
- **Both views** (flat, 3D), shots, exports, posters at any size, small pictures: a step is not done until each is
  either working in the new look or falls back to the plain backdrop on purpose, and the page says which.
- WebGL2 as `star-depth.ts` uses it; at most 16 pictures to a program (D437); a lost graphics card must be survived
  (the galaxy's `loseGalaxyCard` shows how to test it); no float buffers: fall back to today's backdrop and say so.

## 1. Groundwork: a look chooses its drawings

Themes stay sets of values (`themes.ts`), so `applyTheme`, `setLook`, the panel (`src/ui/star/Style.tsx`), undo and the
stored form need no change. New settings of the choice kind pick the drawing; their own settings show through `when`:

| Setting | Values | Drawn by |
|---|---|---|
| `space.kind` | `plain` (today) · `deep` · `paper` · `screen` | `StarBackdrop.draw` is the `plain` one (`star-map-renderer.ts`, where `this.backdrop.draw` is called) |
| `stars.kind` | `dots` (today) · `lights` · `signs` · `blips` | `drawStars` in `stars.ts` (parts `glow`, `body`) |
| `territory.kind` | `glow` (today) · `light` · `wash` · `flat` · `hatch` | `star-borders.ts` |
| `routes.kind` | `lines` (today) · `diagram` | `star-routes.ts` |
| `frame.kind` | `none` (today) · `atlas` · `chart` · `display` | new: frame, title, key, compass rose, header |

The gallery shows the new templates first and today's ten under "Classic looks".

## 2. Deep space on the flat map

Worked out on the graphics card into pictures that are then laid into the 2D canvas, as `star-depth.ts` lays its sheets.

1. **A noise picture**, baked once (256 points square, four channels, repeating). All clouds come from lookups of it.
2. **The dust map**, in the map's own light-years, kept until the look, the regions or the zoom change much:
   how much dust lies at each place (`ambient_dust`: banks, billows, threads, knots), plus the regions (below).
   Kept in map space so that sliding the map costs nothing.
3. **The light map**, at half size: each star adds `L / (d² + r²)` with little light right beside it (`lit_by`); the
   twelve brightest also cast shadows, by stepping through the dust map from the star to the place (14 steps).
   `L` is the star's luminosity to the power 0.36, from its absolute magnitude; the colour from its class.
4. **Putting it together**, for each point of the screen: the far sky dimmed and reddened by the dust; dust lit by the
   galaxy from one side (relief from the dust map's slope at two scales); star light scattered by the dust, bluer than
   the star; the nebulae's glow. Float values, not yet for the screen.
5. **The stars as lights**, each a small image of a point (core, halo, rays above a brightness), into a float picture
   of their own so that they can be a layer.
6. **Lens and film**: glow (four blurs, added: glow is plain addition, so space and stars are blurred apart), the film
   curve, the mood, corners, grain.

The numbers of the plan's pictures are the defaults in `space.py` and `flat.py`, with `g_scatter=1.2` and the mood
`[0.90, 0.97, 1.14]` (shadows), `[1.03, 1.0, 0.97]` (lights).

**Layers.** Let F0 be space through the lens without the map's stars, F1 with them. `as_layer(F0, F1)` in `space.py`
gives the ordinary layer that, laid over F0, is F1 exactly (alpha = the largest, over the three colours, of
`(F1 − F0) / (1 − F0)` and `(F0 − F1) / F0`). So: `background` = the far sky alone through the lens; `nebula` =
`as_layer` from that to F0 (dust, its light, nebulae, grain); `starGlow` and `stars` = `as_layer` from F0 to halos, and
from halos to all. The live picture is drawn as that same stack, the map's lines between, so the contract holds by
construction. Measured in the trial: largest difference 0.

**The map's own layers in this look** (`territory.kind: light`): line 1.5 wide and lighter (`territory.lineTone` 0.5),
fill about 0.03, a narrow glow; power names with a soft dark shadow, not an outline; star marks small (`stars.size`
0.6, no 2D glow) so that capital and held-star rings sit over the lights. All of today's settings keep working.

**Regions.** `nebula`: the region's outline blurred by a quarter of its size, broken up by noise so that no outline is
left, bright in a few hearts, its colour cooler at the thin edges and paler in the hearts, a few dark lanes. `rift`: the
same shape as thick unlit dust. `hazard`, `zone`: as today. Each region's own name is drawn as now.

**Speed.** Not measurable here (the test browser imitates the graphics card). By count, a full-HD frame is some 200
million lookups if everything is redone, a few tens of millions with the dust and light maps kept. Build in: three
qualities chosen from a measured frame, half-size space while the view moves and a fine frame when it rests (the
`moving` flag and `StarMapView`'s calm frame exist), and "off" = `space.kind: plain`. Add a frame-time readout to the
test hooks so that the user's computer can be measured.

**Posters and tiles.** Dust and light are of the map, so tiles agree. Glow needs neighbours: draw each tile with a
margin of three times the widest blur. Corners and grain from the whole picture's coordinates. Give a star's light an
end (about 25 light-years) so that a tile's margin for shadows is bounded.

## 3. In 3D

The trial (`deep.py`): the dust map times a thin profile in height (about one light-year thick, waving some five up
and down, its billows leaning a little), with fine 3D noise; marched at half size in 72 steps; light from a coarse
block of values in space, times the flat light map's shadows; each star dimmed by the dust before it. **A thick layer
with the same dust at every height smears into curtains when seen from the side: tried, not kept.** The map's lines
are laid over the dust and never hidden by it. Low quality: the dust map drawn as one more sheet on the plane, no march.
The far sky is today's all-round sky in the new stars' look; a band of glow along the map's plane is optional.

## 4. What the trial does not cover

Borders in motion (`drawFillsMoving`), shots with cues, `lookPreview`, hidden stars, the look of single stars, groups
and powers (a star's own colour or size must reach its light), `depth.tint`, maps of thousands of stars, the Mac and
Windows builds. In the plan's pictures the territory is today's drawing with its fill at 22 % of its strength, the
nebula's name was written by the trial (and is missing in 3D), today's table under the map in 3D is left out, and the
3D dust is softer than a build should leave it.

## 5. Tests, step by step

- Groundwork: each classic theme resolves to today's drawings; a map with no stored look is `deep-field`; a new map
  stores the new theme; one classic picture unchanged.
- Deep space: the pure parts in `test/` (the light's fall-off, the star's brightness curve, `as_layer` exact in 8 bits);
  in `e2e/star-map.e2e.ts`: a new map opens in it, the passes stack, a lost card is survived, a classic map is as before.
- Every step: pictures at 1,916 × 1,118, today beside the new, into this folder.
