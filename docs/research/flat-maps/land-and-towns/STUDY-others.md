# Web research for the flat-map overhaul (28 December 2026)

**Marks.** [P] seen on page: the page, abstract or PDF text was read. [S] seen only as a search engine's extract of the page. [M] from memory, not verified.

## 1. Makers of towns and cities

**Watabou, city and village generators.** Its pages refused fetching.
- User: picks size and options, gets a whole city, re-rolls; a warp tool bends the result [M; the tool's existence S].
- Weak point: users ask how to save modifications [S]. No real terrain; no locking of parts [M].
- https://watabou.itch.io/medieval-fantasy-city-generator

**ProbableTrain City Generator.**
- User: automatic, or controlled at each stage; "American-style" cities; PNG, SVG and STL out [P].
- Stages: place grid and radial fields, then main roads, minor roads, blocks and buildings; changing an early stage loses the later ones [M].
- https://github.com/ProbableTrain/MapGenerator

**ArcGIS CityEngine.**
- User: grows streets, or draws them. A block forms wherever street centre lines close a loop; lots are its children [P]. Buildings rebuild while a street's width is edited [S].
- Terrain both ways: streets align to terrain, then terrain aligns to the shapes. The change is kept as a separate difference map that can be switched off [P].
- Weak point: to edit one generated lot by hand it must become "static", which cuts it from the system [S].
- https://doc.arcgis.com/en/cityengine/2021.0/tutorials/tutorial-2-terrain-and-dynamic-city-layouts.htm

**ProFantasy City Designer 3.**
- User: the Random Street command drops many houses along a street, mixing up to four roof styles [S].
- Roof shading is computed from one global sun setting, so turned houses stay right [S].
- Complaint: wrong settings give flat-coloured houses [S].
- https://www.profantasy.com/products/cd3_detail.asp

**Canvas of Kings**.
- User: draws paths, plots and rooms; objects fill them (a wall with towers, a forest); paths and plots can be adjusted at any time [P].
- Not offered: fully generated maps, landscape painting, text [P]. 93 % of 867 reviews positive [P].
- https://store.steampowered.com/app/2498570/Canvas_of_Kings/

**Dungeon Alchemist.**
- User: draws a room, picks its theme, it furnishes itself; single objects can then be moved [M].
- Maps grow by dragging the corners; object brushes [S].
- https://steamdb.info/patchnotes/19177793

**Manor Lords, burgage plots.**
- User: draws a four-cornered area [M]; it divides into house plots, with a plus or minus for how many [M]. Wide plots gain a second house; deep ones a yard [S].
- https://wiki.hoodedhorse.com/Manor_Lords/Burgage_plots

**Foundation.** Player paints zones; villagers build homes there and paths wear in by use [M].

**Tiny Glade.**
- User: draws walls freely, then moves single points; everything reacts: a path meeting a wall makes a door, a road near a fence makes a gate [S].
- Praised for discovery through few tools [S].
- https://www.pcgamer.com/uk/games/city-builder/tiny-glade-review/

**Townscaper.** One click adds or removes a block; neighbours decide its form on an irregular grid [M].

**Cities: Skylines II.**
- Roads grade the terrain, zones grow along them [M].
- Loud complaint: slight slopes warp roads, plots and buildings, so players flatten everything first; the first game was felt to cope better [S].
- https://steamcommunity.com/app/949230/discussions/0/3877095833476954030

### Newcomers
- **MapCity** (15 September 2026, early access): a 2D sandbox for drawing cities. Generates roads, parcels and buildings in a chosen area or along existing streets; **preview, adjust, then add**; all stays editable, one street or a whole area. 72 % of 48 reviews positive; maker admits usability and speed need work. No fantasy focus seen [P]. The closest rival found. https://store.steampowered.com/app/4964730/
- **Procedural City Architect** (Unreal add-on): outline, then street pattern (organic, random, grid), then painted districts, then buildings, then return to reshape the outline or extend; same seed, same layout. Terrain and locks not mentioned [P]. https://www.fab.com/listings/44b3efdc-22e1-4852-bb95-de87f31f89ec
- **AI map tools**: those found make a picture from a prompt or a sketch, not an editable map [S]. Sketch to editable map looks like an open gap (one search only).

## 2. Terrain and coast tools: what makes an edit blend in

**Wonderdraft.** Brush raises or lowers land with a roughness setting that breaks up the edge. Users' practice: big brush at low roughness first, then the same edge at higher roughness [S]. Complaint: the same roughness gives far too many inlets and dot-lakes on a large map [S]: **roughness must be in kilometres, not pixels**. https://www.scribd.com/document/827630328/Manual

**Inkarnate.** Land is a painted mask with rough brushes; no elevation [M]. A user request: roughness only scales the waves, never gives a calmer edge [S]. https://feedback.inkarnate.com/feature-requests/p/improved-edgy-brush-for-better-landshapes

**Mapgen4.** Paint ocean, shallow water, valley or mountain; wind, rain and rivers are recomputed [P]. Blends because rivers and climate are *results*, never painted. https://www.redblobgames.com/maps/mapgen4/

**Azgaar.** Brushes to raise, lower, smooth, disrupt, align, plus lines and blobs; can be limited to land or water cells [P]. Three modes [P]: *Erase* regenerates all; *Keep* forbids coast changes; *Risk* allows them and carries towns, borders, routes and labels over: land under a town is never sunk, regrown rivers inherit names and notes. The best model found for editing beneath an inhabited map. https://github.com/Azgaar/Fantasy-Map-Generator/wiki/Heightmap-customization

**World Creator.** Path layers for mountains, valleys, rivers or streets; rivers start from the terrain or from placed springs [S]. Erosion runs over drawn shapes, hence the blend [M]. https://docs.world-creator.com/reference/terrain/shape-layers

**Gaea.** Draw the big shape only; "the algorithm handles the smaller details" [S]; any step can be masked to an area, including erosion [S]. https://docs.quadspinner.com/Reference/Primitives/Draw.html

**Unreal, landscape splines.** The terrain rises or sinks to meet the road; width plus a "cosine-blended falloff" each side, left and right separately; "raise only" for embankments, "lower only" for ditches; lives in an edit layer and follows when a point moves [P]. https://dev.epicgames.com/documentation/en-us/unreal-engine/landscape-splines-in-unreal-engine

**Unreal, Landmass.** A closed line becomes an island or mountain; falloff distance sets the slope; curl noise, displacement and erosion roughen it; can add or cut; sits in non-destructive layers [S]. https://dev.epicgames.com/documentation/unreal-engine/landscape-blueprint-brushes-in-unreal-engine

**World Machine, Houdini.** Drawn shapes or masks feed noise and erosion in a chain that can be re-run [M]. **Unity Terrain Tools.** Clone, bridge (joins two points), noise and erosion brushes [M].

**Common ground (my conclusion).** Edits blend when (1) the hand gives only the big form, (2) fine shape comes from the same process as the rest of the land, (3) a wide band around the stroke is reworked as well, (4) water is recomputed afterwards, (5) the stroke is kept as an object.

## 3. Research (all exist; years from the publishers' index)

| Paper | Year | Take-away |
|---|---|---|
| Emilien et al., villages on arbitrary terrains | 2012 | Maps of "interest" place seeds and roads in turn, new roads attract houses; parcels spread by slope-aware conquest; house forms adapt to slope [S] |
| Galin et al., Generation of Roads | 2010 | Cheapest path by slope, water, forest; then the terrain is dug along it [P] |
| Galin et al., Authoring Hierarchical Road Networks | 2011 | Links towns by road class; merges paths that run close [P] |
| Vanegas et al., Generation of Parcels | 2012 | Each parcel is matched **from before an edit to after it**, so most customisations survive [P] |
| Chen et al., Interactive procedural street modeling | 2008 | Streets follow a direction field that the user paints or places [M; year P] |
| Parish and Müller, Modeling of cities | 2001 | Growing roads, then lots, then buildings [M; year P] |
| Weber et al., 4D Cities | 2009 | City grows through time with exact parcels and streets, about 1 second a step [P] |
| Lipp et al., City Layouts using Layers | 2011 | See below |
| Nishida et al., Example-Driven Urban Roads | 2015 | Sketch the area, choose an example; pieces of it plus its statistics grow, adapted to terrain [P] |
| Zhou et al., Terrain Synthesis from DEMs | 2007 | Sketch ridges and valleys; matching real patches are joined without seams [P] |
| Gain et al., Parallel Terrain Synthesis | 2015 | Points, curves, "paint by numbers" for local character; edits kept local; 0.165 s for 1,024 squared [P] |
| Génevaux et al., hydrology | 2013 | Rivers first, land built around them; from a simple sketch [P] |
| Guérin et al., conditional GANs | 2017 | Rough sketch of rivers and ridges to finished terrain [P] |

**How hand edits survive (Lipp, PDF read)** [P]. Changes are stored **apart from the layout** as tags + a position + an anchor. The anchor points at a street: move it and the change moves too. If the street is deleted or regenerated, the anchor passes to the nearest element of the same kind, and the tag is applied to the nearest parcel. Selected parts can be marked "protected" before regeneration. Weak points they admit: flat plane only (steep roads not noticed), tiny leftover parcels at seams, erratic seams when priorities are equal.

**Also worth having**
- *Urban Brush*, 2021 [P]: brushes with an inner circle and an outer band that absorbs the change, so the city stays consistent. Twelve testers built a city in 35 minutes on average; one called it "a Substance Painter for cities".
- *Large-scale Terrain Authoring through Interactive Erosion Simulation*, 2023 [P]: the user paints **uplift**, not height; erosion makes the relief, with ridge and river curves, copy-paste and warping. The best fit for "as if it had always been so".
- *Interactive Authoring of Terrain using Diffusion Models*, 2023 [P]: styles plus sketches, now also plains, cliffs and canyons; needs a trained model.
- *Hierarchical Co-generation of Parcels and Streets*, 2024 [P]: splits land in two repeatedly and adds a street whenever a parcel would have none: regular parcels, always reachable.
- Surveys: no broad survey of city generation from 2020 or later was confirmed.

Links: https://www.cg.tuwien.ac.at/research/publications/2011/lipp2011a/, https://doi.org/10.1007/s00371-012-0699-7, https://doi.org/10.1111/j.1467-8659.2009.01612.x, https://doi.org/10.1111/j.1467-8659.2011.02055.x, https://doi.org/10.1111/j.1467-8659.2012.03047.x, https://doi.org/10.1145/1360612.1360702, https://doi.org/10.1145/383259.383292, https://doi.org/10.1111/j.1467-8659.2009.01387.x, https://doi.org/10.1111/cgf.12728, https://doi.org/10.1109/tvcg.2007.1027, https://doi.org/10.1111/cgf.12545, https://doi.org/10.1145/2461912.2461996, https://doi.org/10.1145/3130800.3130804, https://doi.org/10.1145/3472749.3474787, https://doi.org/10.1145/3592787, https://doi.org/10.1111/cgf.14941, https://doi.org/10.1111/cgf.15053

## 4. The look: rules of thumb

**Fantasy maps**
- One light direction for the whole map; shade what faces away; shadow length shows height [P: fantasticmaps].
- Compute roof shade from the light and the roof's angle, never bake it in [S: ProFantasy].
- Ordinary houses plain, important ones rich: shape other than a rectangle, a courtyard, roof detail, stronger tone contrast. The eye goes to detail [P: fantasticmaps].
- Line weight in steps: heavier outlines, very fine roof texture [S: Wistedt's village tutorial].
- 80 to 100 % rectangles in most districts [S: ProFantasy].
- Against repetition: vary size, turn, ridge, tint and chimney by lot, but hold district-wide rules (material, density, angle to the street) [M].

**Town plans**
- Figure-ground: buildings one dark tone, everything else white, so streets and squares read as shapes [M].

**With scale** (swisstopo's case study for 1:50,000 [P])
- Smallest house drawn 20 by 20 m (0.4 mm on paper); smallest gap 11 m (about 0.2 mm). Smaller houses are enlarged, not shrunk away.
- In dense areas drop buildings under 60 square m, and small ones beside large ones; fill courtyards under 400 square m.
- Square off small buildings; keep large ones' outlines.
- Protect the rows along streets: without that, "the structure of the settlement was being lost".
- Swiss maps keep single houses to 1:100,000.
- Ordnance Survey: merge neighbours into one built-up area; drop minor streets in towns but keep a lone farm or lane in the country; draw roads wider than true [P].
- From these (my suggestion): switch by size on screen: roof detail, plain roof, footprint, block, built-up area.

Links: https://www.fantasticmaps.com/2013/04/highlighting-featured-buildings-shape-detail-and-contrast/, https://kartographie.geo.tu-dresden.de/downloads/ica-gen/workshop2015/genemr2015_submission_2.pdf, https://icaci.org/files/documents/ICC_proceedings/ICC2015/papers/3/fullpaper/T3-560_1430389427.pdf, https://docs.os.uk/more-than-maps/geographic-data-visualisation/guide-to-cartography/generalisation

## Gaps
Not checked on any page: Foundation, Townscaper, World Machine, Unity, Houdini, Gaea 2. Watabou's pages refused fetching. About 40 searches and fetches were made, over the limit of 30.
