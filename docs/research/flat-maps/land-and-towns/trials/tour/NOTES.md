# Tour of today's tools: village and land by hand (28 December 2026)

Test browser (headless, no graphics card), 1,916 x 1,118, the app as built in `dist/`. Pictures: `pics/`; scripts `t1.mjs` to `t5c.mjs`, `village.mjs`, helpers `my.mjs`; raw logs `*.log`.
**Counting**: a click on a button or on the map = 1 (a double-click = 1), a drag = 1, a key = 1, a list chosen or a number typed = 1 "field". Zooming and moving the map are not counted. Times are the script's, not a person's; most of each is the script's own pauses.
**Console errors: none**, on any run. No page errors.

## T1. Tool panels
- City map: opens at 20 x 14 km, plain level ground at 20 m, tool Roads > Layout. **The gallery offers a city no starting land (no coast, island...)**; Region and Blank flat map have six. Land for a city is made after with Ground > Whole land (8 kinds, four of them with sea on one side).
- Region: opens on Ground. Same tools, except that Years sits behind "More makers" there.
- Left column: By hand: Ground, Water, Land, Roads, Buildings, Symbols, Names, Sheet. Made for you: Copies, Years. Aids: More (Guides).
- Ground: Whole land | Brushes (Land, Sea, Mountain range, Hills, Raise, Lower, Smooth, Flatten, Roughen, Terrace: a list; Size and Strength typed numbers; Roughness or Detail slider for four of them).
- Water: River, Stream, Fill a hollow, Draw a lake. Land: Draw, Strip (12 templates), Site (7). Roads: Draw, Street grid, Layout (6), Connect. Buildings: Draw one, Along a road, Houses round a block, Fill (9 templates), Divide, Skyline.
- Taller than the 936 px panel, so scrolled: Fill 1,711 px (all numbers shown), Site 1,210, Strip 1,108.
- The wall is one of the kinds in the Roads list, or a tick in Fill.

## T2. A village on level ground (city map, 20 x 14 km)
Sequence (after 7 wheel notches to reach a view 1.3 km wide):
1. Roads, Draw, kind Street (3 actions); 6 streets clicked point by point, double-click to end (20 clicks).
2. Buildings, Along a road (2); one click on each street (6): **312 houses**, both sides, each click about 30 to 40 ms.
3. Land, Site, Square, Draw round it (4); 4 clicks round; Keep (1).
4. Roads, Draw, kind Wall (3); 10 clicks round.
5. Buildings, Draw one (2); kinds Church, Hall, House chosen (3); 10 drags.
6. Escape.

**69 actions: 53 clicks, 10 drags, 5 lists, 1 key. 27.0 s by script, 20.4 s of it pauses.** Result: 6 streets, 1 wall, 1 square, 321 buildings, 1 symbol.

What happened:
- **9 of the 10 single buildings were made.** After each building, a floating bar (kind, Copy, turn, Delete) appears just under it, over the map. The next drag began on that bar and made nothing, without a word. Same place both times; it worked once the bar was gone. **The wheel does nothing either while the pointer is on the bar** (5 notches, no change).
- **Single houses come out as slivers near slanting streets.** A drag of 12 x 10 m is squared to the direction of a street within 60 m: made as 2.0 x 15.6 m, 15.3 x 3.3, 3.3 x 15.3, 2.8 x 15.4 (4 of the 7 made).
- The church adds a large cross symbol that covers the building in the village-wide view.
- The wall runs straight across the streets and through houses along them: no gate, no opening. Drawn by hand its closing point stays a sharp corner; the other corners are rounded.
- Where a street joins another, its round end shows past the far side at two of the joins; the south-west street stops short of the one it was clicked to meet, at the houses.
- All houses along the streets have the same kind and colour.
- **Terrain, Light and Flat views are the same picture on level ground** (compared point by point: no visible difference, at both zooms compared).
- At the whole-map view the village is some 25 pixels wide: a cross on green.
- For comparison, **Fill's "Old town inside a wall": 12 clicks** (4 to choose, 7 round, Keep) made 30 streets, 815 buildings, a square, a wall with 5 gates; 4.9 s, 4.5 of it pauses. Seen from outside the wall it has the outline's straight sides and corners; there is no road out of it.

## T3. The same village on a slope by the sea
- Coast: Ground, Whole land, "Sea to the west", Make the ground: 4 actions (with the variant as it stood). Heights -78 to 125 m.
- Village placed 430 m inland of the shore; ground there 0 to 52 m high, 2.7 to 37.8 m within 260 m of its middle.
- The same **69 actions, 27.8 s**. Result: 314 houses along the streets, 323 buildings in all.
- **No response to the slope.** Streets are where clicked, straight up the slope (steepest 12.5 %); houses line them exactly as on level ground; up to 1.9 m of height under one house. The ground is not changed; nothing is drawn differently.
- The sea: no part of this village reached it, so its response was not tested here. (By the panels' words and the code: houses and Fill keep off water; Connect and Layout's "steepest" are the only tools with a slope setting. The road pen has a tick "Find the way round hills", off at first; not tried.)
- Flattening: Ground, Brushes, Flatten. The brush stood at **Size 1,000 m, Strength 50 m** (fitted to the map, not to the view, which was 1.3 km wide).
  - One stroke round the village as it stood: everything level at 16.5 m, **and the shore gone: the sea beside the village became land** (`t3-f`). Undone.
  - Size 120, Strength 20, the same stroke four times: highest ground 37.8 > 31.7 > 29.6 > 27.9 > 26.5 m; middle level at 16.5 m; a round shelf with a steep rim, crossed by the main street (`t3-g`).
  - 11 actions in all, first attempt and Undo included; 57.8 s, 9.0 of it pauses (the long strokes, with many mouse steps, drew slowly: 5 strokes took most of 48 s; not measured further).
- Flatten levels to where the stroke starts; no field for a height, no "flatten this area/under these things". Streets and houses stay as they were.

## T4. Water and coast by hand (city map and region, same steps)
| Thing | Actions after opening Water | Free hand? |
|---|---|---|
| Lake, Fill a hollow | button + 1 click | no, takes the hollow's shape |
| Lake, Draw a lake | button + 1 drag | yes |
| River, downhill | button + 1 click | no, finds its way |
| River, Follows my line | list + 1 drag | yes |

- The hand-drawn lake was reported at once: "1 lake no longer fits the ground", button Fit the ground (1 more click), which worked. After the rivers "2 waters no longer fit"; the button was pressed and the ground changed.
- **The downhill river ran in long straight diagonal pieces, straight through the hand-drawn lake and off the map's north edge**, not to the sea in the west.
- The free-hand river kept the corners of the script's line (the script drags in straight pieces: a real hand would be rounder).
- **Harbour bay and island, brushes as they stood** (Sea, Land; size 1,000 m; region 20,000 m): 6 actions, 2 strokes. Bay about 1.5 km across with a round end and flat sides, a dark stepped cliff line along its edge; island a round blob over 2 km wide (`t4-city-e`, `e2`).
- **With small brushes** (90 and 110 m typed; region 25 times that): 9 actions, 5 strokes. Bay with a narrow mouth and an island of three lobes. Depth stayed 50 m (200 on the region) as size was changed: the strokes in the sea floor show as a straight trench out to sea, and the 110 m island stands some 50 m high with steep sides (`t4-city-g`, `h`). Edges are finely crinkled where the coast beside them is smooth.
- No harbour, quay-basin or island tool among the ground brushes; Strip has Quay and Marina (not tried).
- "Sea to the west" with the same variant makes **the same land on a 20 km city and a 500 km region**, only scaled (compare `t4-city-a` and `t4-region-a`).

## T5. Speed (test browser)
- A 3 km street filled by one click: **509 houses, 45 ms** to the picture. Fill's 815 buildings kept: 69 ms.
- Zooming on the village (1,320 m to 21 m wide and back; 7 km to 109 m and back): middle frame 17 ms, 95 % within 17 ms, worst 33 ms.

## What failed in the driving
- One earlier zoom timing was thrown away: the pointer was on the floating bar, so nothing zoomed. The figures above are from a run that checked the view changed.
- A first T2 run was thrown away: points lay outside the window.
- T3 shows the village about 40 m clear of the sea, not running into it.

## Pictures (`pics/`)
- `t1-city-00-opened`, `t1-region-00-opened`: a new city; a new region (Landscape start).
- `t1-city-01..23`, `t1-region-01..23`: each tool and way in turn, named by the tool (`-17-build-fill`, `-08-build-strip`...); `-21..23-brush-*`: Land, Mountain range, Flatten brushes.
- `t1-city-24..29`, `t1-region-24..30`: the More lists, Copies, Years, Guides, Choose by rule, Library.
- `t1-city-scrolled-build-fill`, `-strip`, `-site`: the lower part of the three long panels.
- `t2-a-streets`, `t2-b-along`, `t2-c-square-wall`: the village growing.
- `t2-d-village-terrain-window`; `t2-d-village-*`, `t2-e-close-*`, `t2-f-far-*`: the village in each view at three zooms.
- `t3-a-coast-map`, `t3-b-land-before`: the coast; the slope before the village.
- `t3-a-streets`, `t3-b-along`, `t3-c-square-wall`: the village growing on the slope.
- `t3-d-village`, `t3-d-village-window`, `t3-e-close`: the village on the slope.
- `t3-f-flatten-default`: one flatten stroke with the brush as it stood; the sea is gone.
- `t3-g-flattened`, `t3-g-flattened-window`, `t3-h-flattened-close`, `t3-i-flattened-wide`: after four strokes of a 120 m brush.
- `t4-city-*` and `t4-region-*`: `a` before; `b` lake drawn; `b2` fitted; `c`, `c2` rivers, before and after fitting; `d` lake close; `e`, `e2` bay and island with brushes as they stood; `f` shore before; `g`, `h`, `i` bay and island with small brushes (close, near, whole).
- `t5-long-street`, `t5-walled-fill-window`, `t5-walled-fill`, `t5-walled-fill-close`: the 3 km street; Fill's walled town.
- `t5-chosen-bar`: the floating bar over the map just after a house is placed.

## T6. Changing a map's size
A new Region of 4 x 3 km, "Hills and ridges" (cells of 5 m). One 40 m building on a hilltop 810 m east, 80 m north of the middle, a road of 3 points to it. (`t6.mjs`, `t6b.mjs`; no console error.)
- **Height 3 to 4 km: the ground slides 500 m north under the things** (half of what was added). Found by laying the heights before over those after: they match exactly at 500 m north. Ground under the building: 72.3 m before, **49.6 m after**; building and road keep their places on the plan. No message.
- The added land is all at the south: a strip of about 200 m with the old edge's heights drawn out in straight stripes, then 800 m of dead level ground at 20 m, with a straight step between them (`t6-2-after-whole`).
- **Undo brings everything back exactly** (greatest difference in height 0.000 m).
- **Width 4 to 5 km: refused without a word.** The field turns 5 into 4.01 and the map becomes 4.01 km wide. Only the field's tooltip says "At most 4.01 km". The same for the height: 5 becomes 4.01. So a map cannot outgrow its first longer side (10 m more here). Shrinking the width to 3.5 km works.
- Ctrl+Z straight after typing a size did not undo it in this run (the pointer had not left the field); the Undo button did.
- **Height 3 to 2 km**: the ground slides 500 m south against the things (ground under the building 72.5 to 50.0 m). Two more houses 1,210 m north and south of the middle fall outside the frame: not shown, no message, but kept and still counted ("Buildings 3").
- **Set back to 3 km: houses and ground return**, the building on its hilltop again (72.51 m, as before); what lies outside the frame is kept.
- Pictures: `t6-1-before-window`, `-whole`, `-close`; `t6-2-after-window`, `-whole`, `-close`; `t6-3-undone`; `t6-4-width-5-message`, `t6-4-flat-width-5`, `t6-4-flat-height-5` (the fields saying 4.01); `t6-5-shrunk-window`, `t6-5-back-window`.
