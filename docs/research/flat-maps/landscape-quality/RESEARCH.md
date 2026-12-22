# What good looks like: real maps and other map software (D8000)

Gathered 22 December 2026. The parts on other software were read from their manuals and wikis (links below); some
points on Wonderdraft and Inkarnate rest on search summaries only. The parts on real maps: the table gives the rules as our marks; the
published numbers behind them are in "Read, with numbers" at the end. Patterson's own site (shadedrelief.com) could
not be reached; his rules come from two of his papers.

## Real landscape maps, as marks ours can be judged by

| Rule | From | Our mark |
|---|---|---|
| Light from the upper left (north-west); a little light from other sides so no slope goes black | Imhof, *Cartographic Relief Presentation*; multidirectional hill shading (USGS) | The main light at 315°, two weak helpers; no slope darker than 40 % |
| Flat land is a calm middle tone; only slopes are modelled | Imhof; Patterson, shadedrelief.com | A flat plain has the same colour with relief on and off (within 2 %) |
| Lit slopes warm (yellowish), shaded slopes cool (blue-violet): the Swiss manner | Imhof; Swisstopo's sheets | Terrain view: shade tinted cool, light tinted warm |
| Relief generalised for the scale: broad forms from far, fine forms near; never an enlarged blur | Patterson, "Resolution bumping", "Getting real" (shadedrelief.com) | Shading worked out at the screen's own pixels, from heights smoothed for that zoom |
| Height colours tied to heights, soft, lighter with height; avoid loud green to red | Imhof; Patterson's cross-blended tints (Natural Earth) | One ramp in metres; nothing on the map changes its colour when another place changes |
| Height lines thin and brown, every fifth stronger and labelled; the spacing fits the scale | USGS, Swisstopo, Ordnance Survey sheets | Lines 0.5 to 0.7 px, index 1 px; spacing from the zoom, not from the map's range |
| The in between: relief at about 10 to 30 % under a pale flat map | Google's Terrain, Mapbox Outdoors, Stamen Terrain, US National Park Service maps | Light terrain: shadows at most a quarter dark; names readable everywhere |
| Water: one family of blue; lighter at the shore, or fine shore lines; names italic blue | Park Service maps; atlas practice | A soft light band a few pixels wide at every shore |
| Rivers widen from source to mouth | Natural Earth's rivers; atlas practice | A least width on screen at the source, growing to the mouth |
| Textures calm: a few per cent, larger than a pixel, never a pattern that fights the names | Patterson (texture shading, land cover), Park Service maps | Each texture within ±2 to 4 % of the colour beneath; can be switched off |

Links: shadedrelief.com (Patterson's articles and Natural Earth's rasters) · naturalearthdata.com ·
nps.gov/carto (the Park Service's maps and map symbols) · usgs.gov (The National Map) · opentopomap.org ·
Imhof, *Cartographic Relief Presentation* (1965; English 1982, ESRI Press 2007).

## Other map-making software

**Land and coast.** Wonderdraft: land painted with Raise and Lower Landmass brushes, with Roughness and Detail
settings; the coast's look is automatic. Inkarnate: a mask brush that adds and subtracts, with roughness. Other World
Mapper: outlines kept as shapes, drawn free hand, as curves, or as "fractal" pieces that can be re-rolled; add and
subtract. Campaign Cartographer 3+: outlines drawn as a path or "fractal". World Machine: shapes sketched by dragging,
their edges broken up by a noise the user sets.

**Lakes and seas.** Wonderdraft: Lower Landmass for seas; lakes and rivers are freshwater things of their own.
Dungeondraft: a water brush, or free-form shapes; shallow and deep colours blend by distance from the edge. Other
World Mapper: a Body of Water tool with the same pens as land.

**Rivers.** Wonderdraft: click a few points; the river tapers and fades at its source by itself. Azgaar: rivers are
worked out from the heights; an overlay shows where water would run; hand rivers can be kept ("Allow water erosion"
off). Campaign Cartographer: fixed width (users fake the taper by hand: a known complaint).

**Mountains and hills.** Fantasy-map tools paint symbols (Wonderdraft, Inkarnate, Campaign Cartographer). With real
heights: Azgaar's brushes (Raise, Elevate, Lower, Depress, Align, Smooth, Disrupt, Fill, and **Line**: a ridge or a
trench between two points), with "only land / only water" so the coast does not move. World Machine: a path with a
fall-off profile and heights at its points becomes a ridge. Gaea: a drawn mask, blurred and warped, then erosion.

**Automatic from the stroke.** Coast effects and shore lines (Wonderdraft, Other World Mapper), shallow-to-deep water
(Dungeondraft), glow and fade effects by layer (Campaign Cartographer).

**Staying good after a change.** The best keep the user's strokes as shapes and work the detail out again from them
(Other World Mapper, World Machine, Gaea), or put sculpting in layers (Unreal). Azgaar offers three ways to edit
heights: start over, keep everything but forbid coast changes, or allow them at a risk.

**Complaints to avoid.** Rivers that are ugly or need many passes (Inkarnate); artefacts along the coast needing
clean-up (Wonderdraft); hand rivers that cannot be locked when the land is worked out again (Azgaar); no taper
(Campaign Cartographer).

**Taken into the plan.** One free-hand brush for land and sea; strokes kept and detail rebuilt from them; roughness
as a setting of the stroke with a kept seed; rivers free hand, smoothed, tapering, snapping; a ridge line; strokes
joined by the greatest height, not piled up; "only land / only water"; hand-drawn rivers never redrawn silently.

Sources: github.com/Azgaar/Fantasy-Map-Generator/wiki/Heightmap-customization · otherworldmapper.com/engine.html,
/tools.html · help.world-machine.com (Layout Generator) · docs.quadspinner.com (Draw and Modify) ·
dungeondraft-encyclopaedia.gitbook.io (Water Brush) · rpgmaps.profantasy.com (the CC3+ tutorial) ·
dev.epicgames.com (Landscape Sculpt Mode). Not reached: Wonderdraft's manual, World Creator's pages.

## Read, with numbers (real maps)

**Shaded relief** (ETH Zurich's pages on Imhof's manner, ikgrelief.ethz.ch/design/; Patterson and others,
ica-proc.copernicus.org/articles/1/90/2018/)
- Light from the upper left, about 45° up; turned a little locally so no ridge is equally grey on both sides. No
  cast shadows.
- Contrast strongest on the highest peaks, softer toward the lowland (a grey-blue veil).
- Flat land a calm light tone, never white. The US Park Service's old print values: densest shadow 15 % black,
  flats 4 %, highlights 1 %.
- Swiss colour: yellow on lit slopes (kept off plains and rock), cool blue in shade.
- Texture shading mixed 40 : 60 with the relief, then lightened; rock texture only on the steepest slopes.
- Too much detail is the usual fault: smooth the heights for the scale. "Resolution bumping": blend heights
  smoothed five to ten times with the fine ones, 40 : 60 (Patterson, Cartographica 38).

**Height colours** (naturalearthdata.com, cross-blended hypsometric tints; ikgrelief.ethz.ch/colours/hypsometric/)
- Green lowland to red-brown highland is misread as vegetation. Softer ramps; "higher is brighter".
- Classes at chosen heights (so the same colour means the same height); some six to ten blended steps.

**Height lines** (US Topo's published standard, usgs.gov; Mapbox Terrain's and MapTiler's styles)
- US Topo: index line 0.5 pt #915828, others 0.2 pt #B38659; every fifth is an index line, and only those are
  labelled.
- By zoom (Mapbox Terrain): every 500 m far out, then 200, 100, 50, 20, 10 m; all lines only when near.
- A web outdoor style (MapTiler Terrain): lines 0.6 px at 30 %, index 1.1 px at 40 %.

**The in between, published colours**
| Style | Land | Wood | Water | Relief |
|---|---|---|---|---|
| Stamen Terrain | #dde0bd | #7c9e61 | #99b3cc | shadow only (#404040), strength 0.6, light at 300° |
| MapTiler Terrain | #e8e5d8 | #c0d897 | #94c1e1 | 15 % |
| Stadia Outdoors | #f9f3ea | #90d86c at 15 % | #adcceb | light |
| OpenStreetMap standard (flat) | #f2efe9 | #add19e | #aad3df | none |

Water names italic blue (#4d7499, #115AA7, #4d80b3). Shores: a darker blue edge a pixel off, or a soft glow of 5 to
10 px. Woods' edges feathered read calmer than hard ones. The Park Service: all type one sans family, water names
italic blue, relief printed light so it never competes with names (nps.gov/subjects/hfc/upload/map-standards.pdf).

**Textures.** No published figure was found for how faint; "2 to 6 %" is the craft's habit, to be judged by eye.

Not reached: shadedrelief.com, web.archive.org; no published default colours for Google's, Apple's or Esri's maps.
