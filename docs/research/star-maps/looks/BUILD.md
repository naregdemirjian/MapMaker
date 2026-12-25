# Star maps' looks: the builders' notes (D6003)

For the sessions that build the steps of `PLAN.md`. Read that first; this page says how.
The pictures were made by `trial/` (numpy and PIL): `space.py` is the arithmetic of the realistic view, `flat.py` the
flat map, `far.py` the dust far in (D6007), `deep.py` 3D as first tried and `deep2.py` 3D as designed (D6010),
`sketches.py` the four template sketches. **`space.py` and `flat.py` are the reference**: a
shader that does the same sums gives the plan's picture. `python3 flat.py flat out.png` remakes it (40 seconds).

## The steps

The user's go, 22 December 2026: "Yes do the templates you did. And ok the deep space looks good in the pictures but
also, maybe after you first build it, I want to be able to fully customise it in depth. Do not ask anymore questions or
stop until you're done the entire thing or if you really need to. Just do what you recommend."

One sub-session a step. Two tracks may run side by side while they share no files: Deep space (L2 to L5) and the
templates (L6 to L10). **Every file has one track that may edit it** (each brief lists them); a session that needs a
change in the other track's file asks the parent, who passes it on. The state of each step is kept in the table on
the area's page, by the parent session.

| Step | What | Done when |
|---|---|---|
| L1 | Groundwork (part 1) | a look can choose its drawings; the ten classic looks draw exactly as before, proved |
| L2 | Deep space on the flat map (part 2) | a map in the "Deep space" template looks like `design-flat.jpg` and `design-close.jpg` in the app, the user's nebulae and rifts included; every number of the look is a setting |
| L3 | Adjusting it in depth (part 3) | the short list, the moods and every setting work and are shown in pictures |
| L4 | Deep space in 3D (part 4) | the same dust and light in 3D, as `design-3d-sharp.jpg` (D6010) |
| L5 | Shots, exports, posters, small pictures (part 5) | each of them draws Deep space; **then** new maps start in it |
| L6 | Atlas (part 6) | the template, as good as its sketch promises, in pictures |
| L7 | Antique chart | the same |
| L8 | Command table | the same |
| L9 | Route diagram | the same (**built**, D6018) |
| L10 | Survey chart | the same (its sketch: `sketch-survey.jpg`) (**built**, D6019) |

**What every step's session does**

1. Reads `CLAUDE.md`, `docs/STREAMS.md`, the area's page, `PLAN.md`, this page, and looks at the pictures its step names.
2. Takes in the joined copy, then builds in small commits on `claude/star-maps`, pushed after each.
3. **Asks the user nothing** (their wish above). Where this page recommends, do that; where it is silent, choose what
   keeps kept maps unchanged and looks best, and write the choice into the decision entry.
4. Judges by looking, in the test browser at 1,916 × 1,118: its own pictures beside the design's, more than once, until
   the look holds up. The user asked for looks that are "extremely good looking": a first rendering that merely works is
   not the end of a step. Says plainly where the result falls short.
5. Leaves pictures in this folder (`L<step>-<what>.jpg`, before beside after, under 600 KB each).
6. Runs the fast checks: `npm run typecheck`, `npm test`, `npm run build`, `e2e/star-map.e2e.ts`, and its own tests.
7. Records, **in a file of its own** (`L<step>-notes.md` in this folder; since L6): the decision entry under the number
   its brief reserves, what the area's page must say, and corrections to this page. The parent session alone writes the
   shared records (the area's page, the decisions, this page, `PLAN.md`) and folds the notes in, so that two sessions
   never write the same file.
8. Joins as `docs/STREAMS.md` says (its step 4), and sends the parent session one short message: the result first,
   the checks' numbers, the pictures' names, what is not done, faults found.

## Rules that bind every step

- **A kept map never changes.** `storedLook` (`src/star-look/look.ts`) leaves the theme out when it is `DEFAULT_THEME`
  (a map's look is `settings.look` of its space). So "no theme" must go on meaning `deep-field` for ever: `DEFAULT_THEME`
  is for reading and never changes. Built in L1 (D6004): `NEW_MAP_THEME` (`themes.ts`) is the theme of new maps, and
  `createStarMap` writes `newMapLook()` into the new map (nothing while the two are the same). It stays `deep-field`
  until L5 has made every way of drawing a map work in Deep space; **L5 switches it by changing that one constant**.
  Done (D6016): `NEW_MAP_THEME` is `deep-space` and `newMapLook()` writes `{ theme: 'deep-space' }`.
- **Today's ten themes draw exactly as now.** Every chooser has today's drawing as its value in `BASE`. Their values
  are pinned (`test/star-look-classic.json`, checked by `test/star-look-drawings.test.ts`): a step may add settings to
  a classic theme and may never change a pinned one. A step that touches a shared drawing routine proves it in
  pictures: `trial/before-after.e2e.ts.txt` before and after, `trial/compare.py` (L1: largest difference 0). The
  pictures are compared between two builds, not against stored ones: typefaces differ between computers.
- **The passes still stack to the full picture** (`STAR_PASSES`, `export-driver.ts`, the check in `e2e/star-map.e2e.ts`).
  Light does not stack by itself; see "Layers" below.
- **Both views** (flat, 3D), shots, exports, posters at any size, small pictures: a step is not done until each is
  either working in the new look or falls back to the plain backdrop on purpose, and the page says which.
- **The same picture on every machine**, as `star-backdrop.ts` promises today: no `Math.random`, no clock. Noise from
  whole-number hashes (in a shader: `uint` arithmetic), so that clouds are the same on every graphics card and never
  visibly repeat; grain from a hash of the point (and of the frame's number in a film).
- **Names and ids.** Today's ten include Atlas (`atlas`), Old Chart (`old-chart`), Command Display (`command`), Holo
  Table, Blueprint, Night Sky and Ember. Each new template gets an id of its own; no classic id or value changes. Once
  the new Atlas exists the classic one is shown as "Atlas (classic)". Moods are named plainly (Natural, Cold, Warm,
  Clear, Heavy, Dawn): "Ember" is a classic look.
- WebGL2 as `star-depth.ts` uses it; at most 16 pictures to a program (D437); a lost graphics card must be survived
  (the galaxy's `loseGalaxyCard` shows how to test it); no float buffers: fall back to today's backdrop and say so.

## 1. Groundwork: a look chooses its drawings (L1)

Themes stay sets of values (`themes.ts`), so `applyTheme`, `setLook`, the panel (`src/ui/star/Style.tsx`), undo and the
stored form need no change. New settings of the choice kind pick the drawing; their own settings show through `when`:

| Setting | Values | Drawn by |
|---|---|---|
| `space.kind` | `plain` (today) · `deep` · `paper` · `screen` | `StarBackdrop.draw` is the `plain` one (`star-map-renderer.ts`, where `this.backdrop.draw` is called) |
| `stars.kind` | `dots` (today) · `lights` · `signs` · `blips` | `drawStars` in `stars.ts` (parts `glow`, `body`) |
| `territory.kind` | `glow` (today) · `light` · `wash` · `flat` · `hatch` | `star-borders.ts` |
| `routes.kind` | `lines` (today) · `diagram` | `star-routes.ts` |
| `frame.kind` | `none` (today) · `atlas` · `chart` · `display` | new: frame, title, key, compass rose, header |

**Built (L1, D6004).** The five settings are in `fields.ts` with one option each; `DRAWINGS` there names the classic
drawing of each part. A renderer asks `look.kind('space')` (and so on); each place is a `switch` with the classic
drawing as its `default`:

| Part | Where the switch is | The classic drawing |
|---|---|---|
| space | `StarMapRenderer.drawSpace` (`star-map-renderer.ts`; flat and 3D both go through it) | `StarBackdrop.draw` |
| stars | `drawStars` (`stars.ts`; the stalks go through it too: a new drawing must draw or pass on the part `stalks`) | `drawStarDots` |
| territory | `StarBorderPainter.drawFills` and `drawLines` (`star-borders.ts`; `drawFillsMoving` and `drawLinesMoving` call these) | `fillsGlow`, `linesGlow` |
| routes | `drawRoutes` (`star-routes.ts`) | `drawRouteLines` |
| frame | `drawFrame` (`star-routes.ts`), called just before `drawFurniture` in the `legend` pass, with the same facts | nothing |

To add a drawing: one more option of the setting, one more `case`, its own settings with `when: ['<part>.kind', [...]]`,
and the part's name in the list `choosers` of `e2e/star-map.e2e.ts` (the chooser then shows). Mind in the renderer:
the fills' buffer is laid with `Math.max(0.3, territory.fill)` (`star-map-renderer.ts`, pass `fills`), which is the
glow drawing's own; `territory.kind` is a setting of the whole map, not of one power. A theme's family is
`Theme.family` (the last argument of `theme()` in `themes.ts`); `galleryGroups` (`look.ts`) orders the gallery, whose
headings (`h3.theme-family`) have no styling of their own yet: L2, the first template, gives them one.

A chooser is a setting like any other (type `pick`), so the user can mix: an Atlas with stars as lights. A value is
offered only once its drawing exists, and a chooser with a single value is not shown. Each drawing's own settings are
shown by `when`. A theme gets a family (template or classic); the gallery shows the templates first and today's ten
under "Classic looks". Title block, legend, scale bar and compass exist already (category `legend`, `grid.compass`):
a frame builds on them, it does not double them.

## 2. Deep space on the flat map (L2)

Worked out on the graphics card into pictures that are then laid into the 2D canvas, as `star-depth.ts` lays its sheets.

1. **Noise** worked out in the program from whole-number hashes (built so in L2, D6005: no baked picture; a place is
   split into whole cells and a fraction, so far-in zooms stay exact and every machine gives the same lots).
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

**Every number is a setting from the start.** Each value the trial reads (`o.get(...)`: some sixty of them) becomes a
setting in `fields.ts`, shown `when` `space.kind` is `deep` (or `stars.kind` is `lights`), with a plain label, a hint
and a sensible range, so that today's Style panel lists them at once; the theme "Deep space" (`deep-space`, family
template, first in the gallery) holds the plan's values. Part 3 lists them. New categories are allowed where a group
has no home (dust, light, lens, mood).

**The app's noise need not be the trial's.** The arrangement of the clouds may differ from the plan's pictures; their
character may not: banks with billows, threads and dark knots, lit edges, shadows, stars as lights.

**Dust is of the map**: it slides and zooms with the map, and zooming in shows finer dust of the same clouds (more
octaves in the map's own coordinates), never a blur. **The far sky** follows today's rule for far things (`StarBackdrop`):
it slides a third as fast as the map and does not grow with the zoom.

**Since L4 (D6013)** a Deep space map in 3D draws its dust standing in space (part 4).

**Layers.** Let F0 be space through the lens without the map's stars, F1 with them. `as_layer(F0, F1)` in `space.py`
gives the ordinary layer that, laid over F0, is F1 exactly (alpha = the largest, over the three colours, of
`(F1 − F0) / (1 − F0)` and `(F0 − F1) / F0`). So: `background` = the far sky alone through the lens; `nebula` =
`as_layer` from that to F0 (dust, its light, nebulae, grain); `starGlow` and `stars` = `as_layer` from F0 to halos, and
from halos to all. The live picture is drawn as that same stack, the map's lines between, so the contract holds by
construction. Measured in the trial: largest difference 0.

**The map's own layers in this look** (`territory.kind: light`): line 1.5 wide and lighter (`territory.lineTone` 0.5),
fill about 0.03, a narrow glow; power names with a soft dark shadow, not an outline; star marks small (`stars.size`
0.6, no 2D glow) so that capital and held-star rings sit over the lights. All of today's settings keep working.

**Regions** (in L2: the dust map needs them, and the design shows one). `nebula`: the region's outline blurred by a
quarter of its size, broken up by noise so that no outline is left, bright in a few hearts, its colour cooler at the
thin edges and paler in the hearts, a few dark lanes. `rift`: the same shape as thick dust, lit like all dust (dark
where no star is near). So a rift is also **dust placed by hand**: with the look's own dust at nothing, the map shows
only the clouds the user drew. `hazard`, `zone`: as today. Each region's own name is drawn as now.

**Speed.** Not measurable here (the test browser imitates the graphics card). By count, a full-HD frame is some 200
million lookups if everything is redone, a few tens of millions with the dust and light maps kept. Build in: three
qualities chosen from a measured frame, half-size space while the view moves and a fine frame when it rests (the
`moving` flag and `StarMapView`'s calm frame exist), and "off" = `space.kind: plain`. "Automatic" must keep the test
browser usable too; tests and pictures set the quality by hand. Add a frame-time readout to the
test hooks so that the user's computer can be measured.

**As built (L2, D6005).** `render-engine/star-space.ts`; settings in `star-look/space-fields.ts` on the pages Dust,
Light on the dust, Lens and film. Beyond the trial: star light is balanced to the map's own stars (`light.even`,
`light.level`, `light.most`), because a map of bright real stars washed the dust out; a star's light ends at 40
light-years, not 25; rifts are thicker and thick dust gives back less light. The far sky slides 0.3 as fast as the
map (the classic dust's own number). Since L5 (D6016) every picture asks for Deep space (shots, exports, posters
and small pictures with `out: true`); the stand-in `deepStandIn` (plain space and dots) is drawn only where the
area's page says: Quality "Off", no graphics card or float buffers, a tile beyond the card's size, a card lost twice.
(The dust far in: "Far in" below.)

**Round 2 (D6006).** Added to the pipeline: clumps within clumps (equal layers, drawn along the flow; the relief
follows the dust without them); a hollow with a lit rim round each star (`hollowSize`); a rift's dust in the dust
map's fourth number (takes no light); reddening of light deep in thick dust; star light ending at a floor (0.0004,
reach 60 light-years); exposure from the picture's mean (tiles and posters in L5 must use the whole picture's);
dust regions' names in the `labels` pass.

**Far in (D6007): the same clouds again at an eighth of the size.** Round 1 was a haze far in (the design's layers
halve in strength with each halving of size: 8 times closer nothing is left); round 2's clumps of full strength down
to 9 points read as grain and ripple. The rule the trial's pictures say yes to (`trial/far.py`, `design-far.jpg`;
tried and not kept: `design-far-not-kept.jpg`):

- Let `cloud(S)` be the design's dust for clouds of size `S` (the sums of `FS_DUST`: banks, billows, threads, knots;
  amount 1). The dust is `amount · cloud(S) · G`, where `G` is the product, over k = 1, 2, …, of
  `1 − w_k + w_k · g_k` with `g_k = min(5, floor + (1 − floor) · cloud(S / 8^k) / mean)`: a smaller copy of the same
  clouds thins the dust where it has gaps and heaps it where it has banks. `floor` 0.12; `mean` = 0.142 + 0.087 ·
  threads + 0.011 · knots (measured: what the design's dust averages; 0.24 at the design's values).
- A generation comes in as its clouds grow large on the picture: `w_k = smooth(0.25, 0.8, r_k)`, `r_k = (S / 8^k) ·
  points per light-year / 212` (212 points: 24 light-years on the plan's whole-map picture). So the whole-map view
  and the plan's close-up stay the design's (2.3 times closer: w = 0.01); the second generation is in fully 6.4
  times closer, the third 51 times closer. The first generation is the map's own dust and always there.
- A generation is the whole formula: its own eight grids at its own size, placed by its own lot; its banks by the
  design's 0.47 and 0.63 whatever the look's are (so that `mean` holds); its bend, threads and knots the look's.
  Layers by the rule there is (`layers(S_k, f, most)`): one still small on the picture gets few, and nothing finer
  than two points is drawn.
- `G` multiplies all dust and all glow: the look's own, a rift's, a nebula's. The relief is taken from the whole dust,
  generations and all (the trial does so). Lumps of equal strength at every size go (`clumps`, `clumped`).
- No hollow round a star by default: it reads as a black hole with a ring. A star's clear surroundings come from the
  light's own sum (little light right beside it), as in the design.
- Exposure as built in round 2. The trial's numbers: `clamp((0.030 / m)^0.6, 0.35, 1)`, `m` = e to the mean of
  log(light + 0.004) over the picture, space without the stars' images.

**Round 3, as built (D6008).** As the recipe above, with these the build taught: the generations are drawn by the
dust program itself, run again with multiplying blending over the dust map and the glow, so regions need nothing of
their own; a size "on the picture" is counted in the design's points (the map's width over 1,274), so every window
gives the same clouds; settings `dust.again`, `.againStep`, `.againFloor`, `.againMost`, `.againFrom`, `.againTo`.
**The zoom needs more than the recipe says**: a dust map is stretched while the zoom moves, and a generation that
switches in when the view rests is a hard jump (24 of 255). The generations whose weight can change within the
stretch (2.4 times too fine to 0.45 of what is wanted) are kept apart, one a channel of `dustGens`, and the putting
together multiplies dust, slopes and glow by the ratio of the zoom's weights to the made ones (1 at rest). Each
generation costs as much as the first: the farthest zoom needs five. Pictures: `L2c-*.jpg`.

**Posters and tiles.** Dust and light are of the map, so tiles agree. Glow needs neighbours: draw each tile with a
margin of three times the widest blur. Corners and grain from the whole picture's coordinates. Give a star's light an
end (about 25 light-years) so that a tile's margin for shadows is bounded.

## 3. Adjusting it in depth (L3)

The user: "I want to be able to fully customise it in depth." Three levels, all on the same settings:

1. **Moods**: a row of pictures, one click each (natural, cold, ember, and a few more that truly differ: a thin clear
   sky, a heavy dark one, a pale dawn). A mood writes its handful of values in one step (one undo) and can then be
   adjusted. The trial's values (`design-adjust.jpg`), over the plan's own: cold `mood_shadows=[0.74,0.95,1.30]`
   `mood_lights=[0.90,1.0,1.10]` `tint_dust=[0.62,0.92,1.38]` `g_scatter=1.3`; ember `mood_shadows=[1.18,0.92,0.82]`
   `mood_lights=[1.10,1.0,0.88]` `tint_dust=[1.35,0.88,0.62]` `tint_light=[1.15,1.0,0.8]`; less dust `dust=0.45`;
   more `dust=1.7 dust_from=0.42`; arranged otherwise in larger clouds `dust_dx=3.7 dust_dy=-1.9 dust_size=34`.
2. **The short list**, first in the panel: about three sliders a group for dust, light, stars, far sky, lens.
   "Another arrangement" draws the same dust elsewhere (the trial's `dust_dx`, `dust_dy`, `seed`).
3. **Everything**: every number of part 2, grouped, each with a hint that says what is seen.

| Group | Settings (the trial's names) |
|---|---|
| Dust | amount `dust`; cloud size `dust_size`; where clouds start and end `dust_from`, `dust_to`; billows `warp`; threads; knots `cores`; fineness `more_octaves`; arrangement `seed`, `dust_dx`, `dust_dy`; how much it hides `opacity`; how much it reddens `kappa` |
| Dust's colour | the galaxy's light on it `ambient`, `ambient_gain`; its side `key_from`; relief `relief`, `key_relief`; a tint for thin and for thick dust |
| Star light on dust | strength `light`; bright against faint `light_curve`; the clear space round a star `light_soft`; reach; shadows `shadow`; how blue `scatter_tint`; how deep `scatter_depth`, `albedo` |
| Nebulae and rifts | glow `nebula_glow`; lit by stars `nebula_lit`; warm and cool colours `nebula_warm`, `nebula_cool`; raggedness; and for one region: its strength, its softness, its colour |
| The map's stars | brightness `star_gain`; bright against faint `star_curve`; the faintest `star_floor`; core `star_core`; halo `halo`, `star_halo`; rays `spikes`, `spike_from`, `spike_turn`; how strongly coloured |
| Far sky | how many `sky_stars`; brightness `sky_gain`; glow `sky_glow`, `sky_glow_gain`; arrangement `sky_seed` |
| Lens | exposure `exposure`; glow `bloom`, `bloom_size`; colour strength `saturation`; corners `vignette`; grain `grain` |
| Balance | how strong each part is: far sky `g_sky`, the dust's own light `g_ambient`, star light on dust `g_scatter`, nebulae `g_emis`, the map's stars `g_stars`; a tint for the dust `tint_dust` and for the star light `tint_light` |
| Mood | a cast on the shadows `mood_shadows` and on the lights `mood_lights` |
| Quality | automatic, fine, medium, coarse, off |

Also in this step: one nebula or rift can be set by itself (the fields' `per: 'region'`); a single star's own colour,
size and glow reach its light; every setting at both ends of its range still gives a sound picture (tested); a slider
moves the picture while it is dragged (the coarse frame), and only the caches that a setting touches are remade;
the Deep space look saved as a theme of one's own and loaded again is the same picture.

Added before the build (the parent, 22 December):
- **Dust placed by hand** (**built**, D6020: a region of the kind "Dust cloud"; in the other looks a region in a duller colour, `regions.dust`, each template in its own hand; notes `L3b-notes.md`) (a step of its own, "L3b", after L3: it needs the map's drawing routines, which the
  templates' track holds while L3 is built): a new kind of region, "dust cloud", lit like the look's own dust (a rift
  is dark dust that takes no light, a nebula glows). With the look's dust at nothing the map shows only the clouds the
  user drew. In the other looks it is drawn as today's regions are.
- **The cloud size suits the map**: set once, when the look is put on a map, to about a sixth of the map's width (24
  light-years on the plan's map of 50 light-years' radius), then the user's number; the setting's range widened for
  large maps. A map that has the look keeps its number.
- The moods are Natural (today's look), Cold, Warm, Clear, Heavy, Dawn.

**Built (D6012, notes in `L3-notes.md`).** The moods' values are those of `src/star-look/space-moods.ts`, tuned by eye in
the app (the trial's numbers above were the start for Cold, Warm, Clear and Heavy only; Dawn is new). Added to the
table: "Glow from one side" (`sky.side`, far sky), "Stronger towards that side" (`dust.sideMore`, dust), "Its light on
the dust" (`star.dustLight`, one star), and a region's five (`region.strength`, `.ragged`, `.glow`, `.hides`, `.seed`).
The cloud size is fitted by the gallery when the template is chosen (not by the renderer, not per frame); its range
is 2 to 400 light-years. The lens's exposure starts at 0.4. "Both ends of each range draw" means: a sound picture
(under 60 % black, mean lightness over 10 of 255, under 2 % burnt).

## 4. In 3D (L4)

**The design (D6010): the flat map's own picture of the dust, standing in space as a thin wavy layer** (`trial/deep2.py`,
`design-3d-sharp.jpg`). A star map opens in 3D (D6001), so this is the first picture a user sees. The first trial
(`deep.py`, `design-3d.jpg`) marched through a layer a light-year thick with the same dust at every height: soft, and
smeared into streaks (one pattern seen at many heights slides apart on the picture). The sharper trial:

- **Each place of the ground shows what the flat map shows there**: the dust's own light (the galaxy's and the stars',
  shadows and relief included, from the flat view's dust and light pictures), how much it hides, the nebulae's glow.
  So both views show the same clouds lit the same way, and 3D needs no light of its own.
- **The layer**: its middle waves up and down by some five light-years (`12 · fbm(place / 50, 3 layers)`); thick dust
  stands a little higher (`0.5 ·` the dust smoothed over 0.35 light-years, less its mean: more reads as sand dunes);
  and it is thin, a bell curve 0.12 to 0.33 light-years wide (`0.25 · (0.5 + 0.8 · noise)`). Thin is the point.
- **Slices**: the layer is cut into 5 to 11 slices through its thickness (−2 to +2 widths, weighted by the bell curve);
  every ray of the picture meets each slice exactly. A slice hides `tau · weight / |the ray's fall|` (the fall not
  under 0.16) and gives the light a thick layer of that dust would give, `A / (1 − e^−tau)`, times what it hides:
  seen from straight above, the slices together give the flat map's picture exactly. The trial steps to each crossing
  in six rounds and shows stripes where rays graze the layer: a build must stay calm there (no stripes, no shimmer).
- **The dust ends** beyond the map: it thins out from 1.2 to 1.6 of the map's radius.
- **Stars** stand where they are; one behind dust (on the camera's ray) is dimmed and reddened by it. The far sky all
  round, dimmed by the dust before it. Lens, film and the exposure rule as on the flat map.
- The map's lines, names and marks lie over the dust and are never hidden by it.
- Low quality: one slice. Off: today's plain 3D.

Tried, not kept: a layer a light-year thick in 14 slices (streaks); the light from a block of values in space, by each
star's true height (dimmer than the flat map, and another picture than the flat map's); relief of 1.5 (dunes).

For the build: the trial works the flat picture out once over the ground in view (2,200 points across 164
light-years) and is too coarse close in: the app needs the dust and light pictures over the ground, fine round the
place looked at and coarser far off (nested pictures, or the flat view's own pictures made for a square of ground).
The generations of clouds (part 2, "Far in") come in by the points to a light-year at the place looked at, and follow
the zoom as on the flat map (`dustGens`, `genShift`), or zooming jumps. The camera turns freely: nothing may swim or
shimmer while it moves (take the slices' places from the ground, never from the screen).

**Built (D6013; notes in `L4-notes.md`).** Where the build differs from the design above: a line of sight is followed
in steps, long away from the layer and short in it (4 widths of the layer over the number of slices), not to each
slice exactly, so that a line that only grazes a fold is met as smoothly as one that passes through (`followRay`,
tested). On the picture the layer is never thicker than 2.5 points of the design nor thinner than 0.8 of a point. Dust
nearer the camera than 0.06 to 0.22 of the way to the place circled thins out (`NEAR_FADE`). The dust ends from 1.2 to
1.6 of the radius when tilted 30 degrees or more; seen from nearly straight above four times further out (`endScale`),
or the glide from the flat map, whose dust has no end, would jump. Stars: up to 4 degrees of tilt by the flat map's
rule, from 25 by the dust on the camera's line, mixed between (`starBlend`); dust counts at most 2.6 against a star
(`STAR_DUST_MOST`). The ground: one to three squares of at most 2,304 points a side, not nested pictures of a fixed
number; the waves are one picture of 1,024 points a side for the whole ground. Files: `star-look/space-3d-math.ts`,
`render-engine/star-space-3d.ts`, `star-space-3d-shaders.ts`. **For L5**: ask for `deepSpace: { moving: false }`
without `bits`: such a picture is finished in one go (with `bits` it may not be: `StarMapRenderer.lastUnfinished`); in
a poster drawn in tiles, which ground is fine and which generations of clouds show go by the frame's size (`seenOf`),
as do the darker corners, "Glow from one side" and the film's own exposure: give every tile the whole picture's, or
the clouds change at the seams. (L5 did otherwise, D6016: one coarse pass over the whole picture is made first, and
the tiles read its lens, light and broad dust; in 3D they put the whole pass's ground together again for their part.)

## 5. Shots, exports, posters, small pictures (L5)

Each way a map is drawn outside the live view: shots and their films (with cues and changing borders), the export with
its layers (the stack must give the full picture: check it in numbers), posters at any size (tiles agree at their
seams: check a seam in numbers), the small pictures of the projects' list and of the gallery, `lookPreview` and the
panel's previews. Where the graphics card cannot be used (a worker, a size beyond the card's limit), draw in tiles or
fall back to `space.kind: plain`, and say which on the area's page. **Last of all** new maps start in Deep space (the
second constant of the rules above), with `e2e/star-map.e2e.ts` brought up to it.

**Built (D6016; notes in `L5-notes.md`).** `render-engine/star-space-out.ts`: a picture of up to 4.2 million points in
one go, a larger one in tiles of at most 2,048 by 1,024 after one coarse pass over the whole. Shots, films, an
export's layers, stills and every small picture (the projects' list too) go through `shotFrame`, which asks with
`deepSpace: { moving: false, out: true }`. No star map's picture is drawn in a worker today. A size beyond one go is
drawn in tiles; the fall back is as the area's page says.

## 6. The other templates (L6 to L10)

A template is a theme whose choosers pick other drawings; each new drawing gets its own settings, so that every
template can be adjusted as deeply as the classic looks. The sketches (`sketch-*.jpg`, made by `trial/sketches.py`)
show the direction, not the measure: the app's own drawing must be finer than they are. All in Canvas2D unless a part
needs more. Only typefaces the software ships (`FONTS` in `fields.ts`). Each is judged on the trial map and on one
larger map, flat and in 3D, and as a poster.

- **Atlas** (who holds what, at a glance). A calm paper ground (`space.kind: paper`); each power a flat tint with a
  deeper band along the inside of its border (`territory.kind: flat`), a crisp dark line; stars as small map signs in
  a few sizes, capitals with a sign of their own (`stars.kind: signs`); powers' names in spaced capitals in the
  power's dark tone, star names dark with a halo of paper; a frame of two lines with index letters and numbers and a
  fine index grid that stays with the map (`frame.kind: atlas`); the key lists the powers and the signs.
- **Antique chart** (a document from inside the story). Parchment, mottled and darker at the edges (a variety of
  `paper`); sepia ink; each power a colour wash along the inside of its border, fading inwards (`territory.kind:
  wash`); stars as engraved signs with four, six and eight points by rank; italic serif names; routes as dashed ink; a
  frame with a ticked scale, a compass rose and a framed title that holds the map's own name (`frame.kind: chart`).
  Nothing invented is written on the map: no made-up Latin, no directions the map does not define.
- **Command table** (operations). A dark display (`space.kind: screen`): rings of distance and bearings round the rim;
  zones hatched in the power's colour with a lit edge (`territory.kind: hatch`); stars as blips, capitals and major
  stars in corner brackets (`stars.kind: blips`); tags in capitals of a fixed-width face with a line of the star's own
  data (class, brightness, height); routes bright and thin; reach rings dashed and labelled; a header strip with the
  map's name, scale and where the view stands (`frame.kind: display`). A slight glow of a lit screen. (As built,
  D6015: the rings and bearings are a kind of grid, `grid.kind: bearings`; the header holds the title and the map's
  own facts, not where the view stands; the scale is a panel of its own.)
- **Route diagram** (travel). Routes as thick lines, each in a strong colour of its own, with round joins
  (`routes.kind: diagram`); stops as white discs with a dark ring, shared stops joined; distances along the legs;
  stars off every route small, faint and unnamed (a setting); powers as the faintest tints or off; the key lists the
  routes with their lengths. True places are kept: it stays a map. (As built, D6018: two gallery entries, pale and
  dark; the colours come by the routes' order of making, eight settings, or by kind (`diagram.colours`); the stars
  off every route are unnamed by `names.routes`; in 3D the diagram lies on the map's plane, `diagram.depth`, the
  true paths between the stars being its other value.)
- **Survey chart** (the stars themselves). Its sketch: `sketch-survey.jpg` (made after the plan, by the parent
  session; `trial/sketches.py`). A white ground (a dark-blue variety too);
  rings of distance and bearings, labelled; each star a disc sized by its true brightness and coloured by its class;
  under each name a line of data; heights as signed numbers with a small mark up or down; a key of classes, sizes and
  marks; powers hidden unless switched on. (As built, D6019: two gallery entries, white and dark blue; heights are
  marks on the flat map and true stalks in 3D, the signed number stands in the data line; names are thinned by zoom,
  `names.thin`, so not every star has a name or a data line from afar; the rings are L8's with figures in degrees.)

**Built so far.** *Atlas* (D6009, notes in `L6-notes.md`): the id is `atlas-plate`, and the classic `atlas` is shown as
"Atlas (classic)". The choosers now offer: space plain | deep | paper; stars dots | lights | signs; territory glow |
light | flat; frame none | atlas; routes still one drawing (`lines`: the Atlas's routes are the classic lines, thin and
dark). The paper's colour is the classic `background.colour`; its tooth `paper.tooth`, `paper.toothSize`. The index
letters are drawn in the `legend` layer with the frame, the squares' hairlines in `graticule`. A frame gives its room
by `frameRoom(look)`; the app's buttons lift by `frameInset` (`StarMapView.tsx`). Switches any template may use:
`names.capitalUpper`, `names.majorWeight`, `territory.nameUnder` (a power's name under the stars' names),
`regions.ragged`, `legend.panelLine`. The key drawn alone as a layer equals the key of the full picture only since
D6009. Tests never pin how many templates there are.

*Antique chart* (D6011, notes in `L7-notes.md`): the id is `antique-chart`; `old-chart` is not changed or renamed.
There is no single "ink" setting: the sepia is each part's own colour. The ruler's ticks and blocks are drawn in the
`legend` layer with the frame, the rose's long lines in `graticule`. The rose is the existing compass restyled
(`chart.rose`), in a corner of its own (`chart.rosePos`). General switches: `regions.style: engraved`,
`names.capitalUpright`.

**The templates' table (since D6011).** Where this page says the renderer chooses a drawing by `look.kind(...)`: it
asks `src/render-engine/star-templates.ts` now (`GROUNDS`, `FRAMES`, `STARS`, `TERRITORIES`; a frame's room in
`src/star-look/frame-room.ts`). A new template adds entries there and nothing in `star-map-renderer.ts` or
`StarMapView.tsx`; how, step by step: the area's page, row L7. The choosers now offer: space plain | deep | paper |
parchment; stars dots | lights | signs | engraved; territory glow | light | flat | wash; frame none | atlas | chart.
Routes still have one drawing. Shipped looks: 3 templates and the 10 classic ones. A shot's date is written by a table
frame in the look's own hand (`dateHand`; D6014): a later frame gets it with no further edit.

*Command table* (D6015, notes in `L8-notes.md`): the id is `command-table`; `command` and `holo-table` are unchanged.
The choosers now offer: space plain | deep | paper | parchment | screen; stars dots | lights | signs | engraved |
blips; territory glow | light | flat | wash | hatch; routes lines | display; frame none | atlas | chart | display;
grid rings | squares | hexagons | bearings; regions soft | engraved | display. The screen's light and lines are drawn
in the `background` layer, the blips' glow in the `stars` layer. `screen.hue` turns the whole display's colours
(through `displayInk`); `screen.colour` is the screen's light and lines alone. Parts of their own for any look: rings
with bearings (`grid.kind: bearings`), a star's data line (`names.data*`), `names.holderTint`, `territory.nameTag`. A
frame's furniture may carry `starCount`, `dated`, `dateShown`. Shipped looks: 4 templates and the 10 classic ones.

*Route diagram* (D6018, notes in `L9-notes.md`): the ids are `route-diagram` and `route-diagram-dark` (one entry in
`THEMES` each). The choosers now offer: routes lines | display | diagram; stars dots | lights | signs | engraved |
blips | stops; frame none | atlas | chart | display | diagram. Parts of their own for any look: the key's list of
routes (`legend.routeList`; the classic "Routes" part is then headed "Kinds of route"), `names.routes`,
`names.offLines`, `names.meetWeight`. The renderer hands the stars and the names the routes (`marks.travel`) and the
key the stars (`byId`). The drawings are in `star-diagram.ts`, the pure plan (colours by order, bundles, offsets,
stops, pills) in `star-look/route-diagram.ts`; the plan is kept from frame to frame. Shipped looks: 6 templates and
the 10 classic ones. **The comparison of the looks before and after a step (`trial/before-after.e2e.ts.txt`) reads the
looks from `THEMES`: every shipped look, flat and in 3D, 64 pictures in 4 minutes.**

*Survey chart* (D6019, notes in `L10-notes.md`): the ids are `survey-chart` and `survey-chart-dark` (one entry in
`THEMES` each, values `SURVEY`). The choosers now offer: stars … | stops | survey; frame … | diagram | survey. The
drawings are in `star-survey.ts`, the arithmetic (the curve from brightness to size, the classes' colours, the height
mark, the thinning) in `star-look/survey-marks.ts`. In the templates' table a star drawing may give `solid` (the boxes
of what it puts by its stars: names keep off them) and a frame's furniture `blocks` (blocks at the head of the key);
the furniture may carry `shown`. Parts of their own for any look: `names.thin`, `names.offStars`, `names.brightBold`,
`names.data: bright`, `names.dataForm`, `names.dataFont`, `territory.shown`, `bearings.form`, `places.clearNames` (on
in the Command table too). The height marks and the companions' ties stand in the `stalks` layer. Shipped looks: 8
templates and the 10 classic ones; `trial/before-after.e2e.ts.txt` photographs 18 looks, 72 pictures.

*Dust placed by hand* (D6020, notes in `L3b-notes.md`): the kinds of region are five; a dust cloud is lit dust placed
by hand, a rift stays dark dust that takes no light. In Deep space `FS_CLOUD` in `star-space-shaders.ts` draws each
cloud's mask into the raw dust (a tinted one into `dustTint`; maps without a coloured cloud run the programs as they
were); helpers in `space-math.ts`. Parts of their own for any look: `regions.dust`, `region.soft`. `places.clearNames`
now also gives the labels their order (flat, unturned map; `labelRoom()` in the renderer, `likelyNamed` in
`stars.ts`). Layers: the Command table's blips put their glow in `starGlow`; `needsBorders` covers it. The zoom
buttons keep clear of panels and frames (`clearOfPanels` in `StarMapView.tsx`). Hints say "Looks", not "Style".

## 7. What the trial does not cover

Borders in motion (`drawFillsMoving`), shots with cues, `lookPreview`, hidden stars, the look of single stars, groups
and powers (a star's own colour or size must reach its light), `depth.tint`, maps of thousands of stars, the Mac and
Windows builds. In the plan's pictures the territory is today's drawing with its fill at 22 % of its strength, the
nebula's name was written by the trial (and is missing in 3D), today's table under the map in 3D is left out, and the
3D dust is softer than a build should leave it.

## 8. Tests, step by step

- Groundwork (done, `test/star-look-drawings.test.ts`): each classic theme resolves to today's drawings and to its
  pinned values; a map with no stored look is `deep-field`; a new map stores the new theme; the gallery's order;
  all ten classic pictures and three in 3D unchanged (compared once, between the two builds).
- Deep space: the pure parts in `test/` (the light's fall-off, the star's brightness curve, `as_layer` exact in 8 bits);
  in `e2e/star-map.e2e.ts`: a new map opens in it, the passes stack, a lost card is survived, a classic map is as before.
- Every step: pictures at 1,916 × 1,118, today beside the new, into this folder.
- Adjusting: each setting changes the picture (a count of changed points), both ends of each range draw; a mood is one
  undo step.
- 3D, shots, exports, posters: the stack in numbers, a seam in numbers, a lost card survived in each.
- Each template: it resolves to its drawings; a classic look and Deep space are unchanged by it.

## 9. The test browser

It imitates the graphics card in software (SwiftShader). Measured, 22 December: WebGL2 there; float pictures can be
drawn into (`EXT_color_buffer_float`, half floats too) and read smoothly; pictures up to 8,192 points a side, blocks of
2,048; 32 pictures to a program (keep to 16, D437). **It is slow**: one full screen at 1,916 × 1,118 with a hundred
lookups a point takes 1.7 seconds. So wait for the resting frame before photographing, give the tests time, and never
read speed off it: the frame-time readout is for the user's computer.

**Two runs agree only with fixed ids**: a region's clouds are arranged by its id, and ids are drawn by chance. The
scratch test `trial/before-after.e2e.ts.txt` replaces `crypto.getRandomValues` in the page before it makes the map;
then two runs of one build give the same pictures point for point, on the flat map and in 3D.
