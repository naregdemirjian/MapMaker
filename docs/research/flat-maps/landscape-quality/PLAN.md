# Flat landscape maps: the overhaul, planned (D8000)

22 December 2026. A plan with pictures. **Nothing is built yet; it waits for your go.**

## In short

- Your three complaints are real and each has a plain cause. All were reproduced in the app and photographed.
- The biggest finding: **a flat map has no terrain view at all**, and its one view shows relief so weakly that
  colour alone carries it. That colour is stretched over the whole map, so **one brush stroke anywhere recolours
  everything**: that is the quality drop.
- The plan: three looks of one map (**Flat**, **Light terrain**, **Terrain**), colours tied to real heights, relief
  that reads, and tools where **you draw a stroke and the software builds the land along it**.
- Twelve small steps, the most visible first. The first three alone remove the quality drop and give the terrain view.

The six sheets in `sheets/` show it at a glance:

| Sheet | Shows |
|---|---|
| `1-today-faults.jpg` | Six faults of today, in the app |
| `2-quality-drop.jpg` | The same island before and after a change, and why |
| `3-look-flat.jpg` | The Flat look: the app today, a real map, the aim |
| `4-look-between.jpg` | The in between (Light terrain): the same three |
| `5-look-terrain.jpg` | The Terrain view: the same three |
| `6-drawing-tools.jpg` | The same six strokes: what the app makes today, what it should make |

The "aim" pictures are sketches drawn by a small script, not the app. They show the direction, not the final pixels.

## 1. What is wrong today, and why

Checked in the app at your map size (1,916 × 1,118), on a Region map of 500 × 350 km.

| # | What you see | The cause |
|---|---|---|
| 1 | A lake, a wood, any area has straight sides | Areas are made by clicking corners, joined straight. Only roads are rounded. There is no free-hand drawing anywhere. |
| 2 | Rivers are straight pieces, a hair wide, and run on into the sea | Same clicking. The width is true to scale (24 m on a 500 km map is under a pixel). Nothing stops a river at the shore. |
| 3 | The first brush stroke does nothing | The brush starts 150 m wide and 10 m strong on every map, also one 500 km wide. |
| 4 | Brushes leave tubes with a chain of rings | A stroke is a row of round dabs, and only the strongest dab counts at each place. The stroke has no shape of its own: no ridges, no valleys. |
| 5 | A dug sea has the brush's outline; a "filled" lake is a brush mark | The shore is simply where the dab crossed sea level. |
| 6 | **Change one place and the whole map changes** (sheet 2) | Colours run from the map's lowest to its highest point. A new peak squeezes all other land into one green. The spacing of height lines and the choice of spot heights follow the same range. |
| 7 | Changed land looks smooth and dead beside the rest | The stroke overwrites the land's fine shape; nothing puts detail back. |
| 8 | Relief is hard to see even before any change | Hill shading is true to scale: on a large map slopes are too gentle to shade. One height every 500 m is stretched soft when you zoom in. |
| 9 | No terrain view | The View button offers a flat map only "Plain map". The five themes change colours, not the drawing. |
| 10 | Rivers and lakes do not follow a change of the ground | They are fixed drawings; nothing checks them against the land afterwards. |

Also seen: a river "found downhill" can run along the map's edge; a wood is nearly invisible on coloured land; the
land made for you ("Landscape", "Island") is soft lumps without valleys.

## 2. What good looks like

From real maps and other map software (the sources and rules are in `RESEARCH.md`).

**Real maps**

- **Light from the upper left**, flat land a calm middle tone, lit slopes warm, shaded slopes cool blue-grey
  (the Swiss manner, Imhof).
- **Relief made for the scale**: broad forms from far, fine ridges near; never an enlarged blur (Patterson).
- **Colours tied to real heights**, soft, lighter with height; not harsh green-to-red.
- **Thin brown height lines**, every fifth stronger, more of them only when near.
- **The in between**: modern outdoor web maps put relief on a pale flat map at about a quarter strength.
- **Textures you hardly notice**: a few per cent lighter and darker, never a pattern that competes with names.

**Other software**

- Land and water are **painted free hand** with one brush that adds or takes away (Wonderdraft, Inkarnate).
- The shore's small bays come from a **roughness you set** on your own stroke (Wonderdraft, Other World Mapper).
- Rivers **taper** to their source by themselves (Wonderdraft).
- A **ridge line** drawn becomes a range (World Machine); a line brush raises a ridge between two points (Azgaar).
- The best keep **your strokes as shapes** and rebuild the detail from them, so an edit never smears it.

## 3. What it should become

### Three looks of the same map

Chosen at the View button, as on the Earth. A view changes nothing on the map.

| View | What it is | Sheet |
|---|---|---|
| **Flat** | Calm and minimal: land, water, coast, rivers, woods, names. No heights. | 3 |
| **Light terrain** | The Flat look with gentle grey relief. The in between you asked for. | 4 |
| **Terrain** | Heights in colour and light, like an atlas plate or a park map. | 5 |

In all three:

- colours, height lines and spot heights follow **real heights**: a change in one place changes nothing elsewhere;
- relief is drawn **for the zoom**: sharp from far, finer when near;
- water is lighter at the shore; rivers widen to the mouth; woods are a quiet tint;
- textures are mild (paper grain, woods, rock, water) and can be switched off;
- today's five themes stay, as colour sets on top.

### Adjusting the land (sheet 6)

| You do | The software builds |
|---|---|
| Drag a ring free hand (lake, wood, any area) | A smooth shore exactly along your hand. Clicking corners stays, with curved or straight sides. |
| Paint land or sea with one brush | The coast along your edge; small bays and points by a roughness you set (0 = exactly as drawn). |
| Draw a ridge line | A mountain range along it, with ridges and valleys, at the height and width you set. |
| Draw a river free hand | A smooth river that widens, ends at the shore or lake, and can cut its bed. |
| Draw a lake on a slope | A level basin under it, if you wish, so ground and water agree. |
| Brush anything | A stroke with no rings, at a size that fits the map, that keeps the land's fine shape. |

After every change: nothing elsewhere moves. Rivers and lakes you drew stay yours; where the ground no longer fits
one, it is marked and one click settles it. Nothing is redrawn behind your back.

## 4. The steps, in order

Small steps, most visible first. Cost in working sessions (one session is roughly a day of this kind of work).

| # | Step | You will see | Cost | Whose |
|---|---|---|---|---|
| 1 | Colours, height lines and spot heights tied to real heights | The quality drop of sheet 2 gone | ½ | ours alone |
| 2 | Relief that reads: stronger, for the zoom, upper-left light, warm and cool | Hills and mountains visible at once on any map size | 1 | ours alone |
| 3 | The three views at the View button | Flat, Light terrain, Terrain on every flat map | 1 | ours, **touches shared files** (the View button's list) |
| 4 | Water and woods in the new looks | Shore glow, deeper sea, rivers that widen and stop at the shore, quiet woods | 1 | ours alone |
| 5 | Brushes mended | Sizes that fit the map, a ring showing the size, no beads, raise and lower that add up evenly | ½ | ours alone |
| 6 | Free-hand and curved drawing | Lakes, woods, areas and rivers drawn by dragging; smooth curves | 1 | ours alone |
| 7 | Land and sea brush with roughness | Coasts painted, natural along your edge | 1 | ours alone |
| 8 | Ridge line and hill line | A range built along your line | 1½ | ours alone; **near the line**, see decision 2 |
| 9 | Finer ground near you | Zooming in stays sharp (finer heights where you work) | 1½ | ours alone; must be measured first |
| 10 | Mild textures | Paper grain, woods, rock, water; each can be off | ½ | ours; **decision 3** |
| 11 | Rivers and lakes that keep fitting | A mark where ground and water disagree, one click to settle | 1 | ours alone |
| 12 | The starts remade ("Landscape", "Island"…) with the new builders | Starts that look like land, not lumps | ½ | ours alone |

About 11 sessions. Steps 1 to 3 (2½ sessions) already give the terrain view and end the quality drop.

**Neighbours.** All of it is in the flat-map files, which are this area's. Step 3 adds lines to the shared view
list. Nothing here changes how the Earth or planets are drawn (the Earth area's), nor Map Studio's planet tools.
If you later want the same looks on planets, that is for those areas; the colours and rules will be written so they
can be shared. Kept maps: a flat map kept in a project will look better after steps 1 and 2 (same land, new
drawing). That is a change to kept maps' looks; see decision 4.

**City maps**: later, as you said. Steps 1 to 4 improve a city's ground too (same drawing). Their own overhaul
(streets, blocks, less by hand) is a separate plan.

## 5. Decisions that are yours

| # | Question | Recommended |
|---|---|---|
| 1 | Three views named **Flat, Light terrain, Terrain**, at the View button? | Yes. |
| 2 | May a ridge line build **ridges and valleys you did not draw one by one**? It is the software finishing your stroke, but the fine shapes are its own. | Yes, with a "detail" setting (0 = a plain smooth range) and the same result every time for the same stroke. |
| 3 | **Mild textures** on flat maps? "No made-up texture" (D194) was written for planets. | Yes for flat maps: they are a drawing style, not fake detail of a world. Each can be switched off. |
| 4 | Kept flat maps get the new drawing at once? | Yes: the land itself does not change, only how it is drawn. |
| 5 | Coast **roughness** on by default? | A little by default; 0 gives exactly your line. |

## 6. What was checked, what is a guess

**Checked** (in the app, with pictures; and in the code): every fault in the table above and its cause.

**A guess, or a sketch**

- The "aim" pictures: drawn by a script from a made-up test landscape. The colours are a first proposal.
- The costs: rough.
- That the app can draw the new relief fast enough while you brush. **Must be measured before step 2.**
- That finer ground near you (step 9) fits in memory and in a kept project. **Must be measured before step 9.**
- How natural a built range looks at every size. The sketch's valleys took 10 seconds to work out in the script;
  in the app they must come in well under a second, or be built in the background.

**Not known**

- Which of the three looks you will use most (it decides where the polish goes).
- Whether you want hand-drawn mountain symbols (as fantasy map software has) as a fourth look. Not planned here.

## Where things are

- `sheets/`: the six sheets. `app/`: the app today. `aim/`: the sketches. `refs/`: real maps (sources in `refs/SOURCES.md`).
- `kit/`: the scripts (`tour*.mjs` drive the app; `land.py`, `looks.py`, `sheets.py` draw the sketches and sheets).
- `RESEARCH.md`: what was learnt from real maps and other software, with sources.
- `CAUSES.md`: where each fault sits in the code (for whoever builds it).
