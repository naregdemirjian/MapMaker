# Where each fault sits in the code (D8000)

For whoever builds the plan. Read on 22 December 2026 (the joined copy at D667). Line numbers drift: search the names.

| Fault | Where | What happens |
|---|---|---|
| Colours shift over the whole map | `render-engine/flat-draw.ts`, `groundPicture`: `landLo = max(sea, hs.min)`, `landHi = hs.max` | The land ramp is stretched from the map's lowest to its highest cell. Mend: stops at absolute heights (a ramp in metres), kept in the look. |
| Height lines' spacing jumps | `domain/flat-ground.ts`, `contourIntervalOf` → `autoInterval(max − min)` | Auto follows the whole map's range (25 m → 100 m after one peak). Mend: Auto from the zoom and the local slope, not the range; or fixed at making. |
| Spot heights vanish | `flat-ground.ts`, `spotHeights`: `drop = 0.03 × (max − min)`, `most = 60`, highest first | A high new peak raises the drop needed and takes the list's places. Mend: prominence in metres by zoom; chosen in view. |
| Relief invisible on large maps | `groundPicture`: `ex = clamp(20 / √cell, 1, 4)` (1 at 500 m cells); `sh = 1 + (lam − lz) × 1.6 × shade` | True-scale slopes of a region are a few per cent. Mend: exaggeration from metres per pixel on screen, several lights, warm and cool. |
| Blur near | `groundPicture`: one pixel a cell, drawn enlarged with smoothing; `flat.ts` `groundCellFor`: about a million cells a map (500 m for 500 × 350 km) | Mend: shade per screen pixel from interpolated heights (bicubic) in view tiles; later finer heights where worked (step 9). |
| First stroke does nothing | `ui/flat-tool-state.ts`: ground `radius: 150, strength: 10` for every map | Mend: from the map's size (as `startRelief` does for relief) and the zoom. |
| Beads along a stroke | `flat-ground.ts`, `sculptGround`: dabs a quarter radius apart, weight = the largest `fall()` of any dab | The largest of cosine bells is scalloped. Mend: weight from the distance to the stroke's line (a capsule), then the fall-off. |
| Tubes, no natural form | `sculptGround`: `h = v ± strength × f` | Mend: builders along a line (ridge, hills, coast) with seeded detail; brushes that add to the land's broad form and keep its fine part. |
| Lake and areas straight | `ui/flat-tool.ts`: `addDraftPoint` on each click (`case 'land'`, `draw-lake`); drawn by `ringPath` | Mend: a drag gathers points (thinned), closed rings smoothed (`chaikin` exists in `flat-things.ts`), a `curved` property as roads have `straight`. |
| River straight, hair-thin, into the sea | `flat-things.ts`, `riverOutline`: `chaikin(geom, 2)`, true widths `source`, `mouth` | Mend: stronger smoothing, a least width on screen by zoom, cut at the first sea cell, snap ends to lake rings. |
| "Fill a hollow" gives a brush mark | `flat-tool.ts`, `makeLake` → `lakeOutline` at the level | Right in itself; the hollow is the brush's tube. Follows from the brushes. |
| River found downhill runs along the edge | `flat-ground.ts`, `downhill` (priority flood from the edges) | On flat ground the way out is the nearest edge. Mend with step 11. |
| No terrain view | `ui/flat-views.ts` (ticks only); the view list is the shared View button's | Mend: three views kept in the flat map's settings (`setFlatView`), listed for flat maps. |
| Water and woods not following the ground | rivers and lakes are things with fixed geometry (`flat.ts`) | Kept so on purpose (the user's drawings). Mend: a check after a ground change, a mark, one click (step 11). |

Not faults, to keep: tiles of heights with undo by tile (`writeTiles`), the ground by year (D426), the sea by year
(D424), hachures (D639), the five themes and looks of your own (D413), sending parts to other software (D384).
