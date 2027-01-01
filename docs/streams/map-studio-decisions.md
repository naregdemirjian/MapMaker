# Map Studio: making invented maps: decisions (D4000 to D4999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D4000. The rules: `docs/STREAMS.md`.

### D4070. Land from the real Earth: the fifth round judged by the main session; the sixth round's order (1 January 2027)

**The main session's eye on the fifth round's sheet** (`pictures/step5a/`; 2, 4, 9 to 11, 21, 22, 38, 42, 56, 58, 64, 72
to 74, 78, 97, 201 to 207, 223, 224, 226, 228, 231 looked at). The best round so far. **Rivers**: from afar a planet
shows a handful of great rivers where 1,900 lines crowded it (201, 202); closer they thin towards their sources (205 to
207); the Earth map is the same pixel for pixel. **High land**: the user's named place is rugged high mountains all over
again (11), close in as sharp as the Alps (9, 10); planet 5's plateau kept (97). **The sea**: picture 42's stroke-drawn
ring is real deep-sea floor; a trench at sea reads as the Mariana Trench beside it (228). **Faults**: from afar the oceans
still show a score of short dark arcs (74): the user's "so many weird looking trenches" is not yet met; ridges too faint
(226); 58's knot has a straight edge and the hills round a lake basin south of it still read as a ring; scatters of small
lakes in warm lowlands (56, 64); a white coast range lost by another draw (38); close in no river shows in the mountain
valleys (9, 10); a planet takes 17 to 21 minutes.

**The height mark.** D4068 measured why it is not reached: a planet's own high land stands in a dozen roundish lumps, the
Earth's in two, and the Earth has almost no high land closed all round. So "not a third below the planet's own" asks for
what the Earth cannot give without cut-outs or the same real land twice. Planet 11 now 3.4 / 1.2 % above 2,000 / 3,000 m
(its own 6.1 / 3.5; the Earth 6.0 / 3.2). **The user is asked** whether the high land now is enough to the eye (2, 31),
or a real high land may come twice on a planet, turned and far apart. Not blocking.

**The sixth round** (`STEP5B.md`; a sub-session, the most able model at `xhigh`; started at once, as D4066: none of it
hangs on the user's reviews of the fourth and fifth sheets): the water finished: (A) the sea's last faults, trenches at
sea few and by their cause first; (B) lakes by climate; (C) rivers in their valleys, lakes in real basins, mouths.
**After it**, with the user's reviews: the high lands' edges and lobes, cold coasts, island seas, joins on land; the
library and the reader's rest; close in (speed); the user's tools; the big test.

### D4069. The fifth round, part C: the open sea's floor from real sea floor (1 January 2027)

**Why.** The user asked for the open sea; picture 42: far from land a planet's floor was the engine's own: trenches drawn
as strokes and rings, chains as rows of dots, all on a blank floor.

**Measured first** (`kit/step5a/sea.mts`: the sea farther than 300 km from land, cells of 20 km, 66° south to north):

| | the Earth | planet 11, its own | planet 11, now | planet 7, its own | planet 7, now |
|---|---|---|---|---|---|
| Shallower than 3,500 m / to 4,500 / to 6,000 / deeper (%) | 18 / 35 / 47 / 1.0 | 11 / 37 / 52 / 0.5 | 18 / 38 / 43 / 0.7 | 11 / 35 / 54 / 0.2 | 19 / 36 / 45 / 0.6 |
| Trenches (floor 1,200 m below the floor round it): % and km a million km² | 0.7, 83 | 0.8, 105 | 0.9, 117 | 0.6, 73 | 0.9, 113 |
| Stands 1,000 m above the floor round it (%) | 3.4 | 1.6 | 2.8 | 1.8 | 3.0 |
| Small relief at 60 km: the middle; nine tenths under (m) | 82; 359 | 10; 62 | 79; 342 | 9; 67 | 81; 354 |
| Smooth floor, under 40 m (%) | 30 | 84 | 30 | 83 | 30 |

So a planet's own deep sea was right in the large (as deep as the Earth's, with as much trench) and wrong in the small:
a tenth of the Earth's relief, five sixths of it blank. The planet's own depths stay the guide; the grain and the forms
come from real floor.

**What** (`src/planet/real-land/seafloor.ts`, a block at the end of `choosePieces`; the builder's version 5 still).
After all land is laid, the open sea (farther from land than the land's own shore zone, and deeper than 1,500 m) is
laid from real sea floor by the same machinery (a piece, its cheapest cut, its `sea` factors that bring the real floor
to the planet's depth from place to place): (1) along the planet's **trenches of today**, real trenches of the open ocean
(the Mariana, Izu-Bonin, Tonga, Kermadec, Aleutian, South Sandwich), the real line on the planet's line, its arc on the
side of the plate above, one real trench as far as it reaches, a piece to at most 800 km of it, a belt of 220 km to either
side its own; **a trench's stretch under 700 km in the open sea gets none** (see below); (2) along its **ridges**, real ridges that spread about as fast (the East Pacific Rise, the Southeast,
Central and Southwest Indian Ridges, the Mid-Atlantic Ridge north and south; the listed lines are laid onto the real
floor's deepest or shallowest within 150 km); (3) **between them**, every 900 km, real floor about as deep with no land
within 700 km and no listed line within 350 km, turned so that it deepens the way the planet's floor does, the best
joining of three. **A piece of the open sea lays no land** (`Piece.sunk`): what of its real ground stands above 200 m
under the sea is folded to a bank between 200 and 6 m deep, so a real arc's islands become banks and the planet's
outline is untouched. Near land nothing changes: the land's pieces keep their shelves and slopes, and the join runs in
the outer part of the shore zone where it shows least. Land kept by versions 1 to 4 stays in use.

**Checked.** Unit tests (`test/real-land-seafloor.test.ts`: the stretches in the open sea, a real line laid the right
way round and the right side, no land from a sunk piece, the recipe keeps the mark). The land is the same to the last
figure with and without the sea (the marks on height: the same). Time in Node without small pieces and islands: 296 s
before, 310 to 440 s now (600 pieces, then 1,007; planet 7: 255 s, then 320 to 390). In the app, four planets building
at once: some 1,100 s each with the high lands alone, 1,030 to 1,250 s with the sea in the last build (planet 7 17 min
9 s, planet 3 20 min 0 s, planet 5 20 min 12 s, planet 11 20 min 48 s; one planet alone before the sea was added: 930
to 1,000 s; the round before's record: 12 min 51 s to 13 min 59 s). A planet alone was not timed with the sea.

**Seen in the app and mended** (picture 42's place and planet 11's long trench, four builds): (1) a trench's stub of
350 km was a short gash with a pale square bank: no real trench under 700 km (5 of planet 11's 13 stretches); (2) a
ridge's rough floor ended at its belt's straight edge: a line's piece takes 160 km more round its belt, and floor laid
later fades into the belt's outer part; (3) a broad real bank by the Aleutian Trench lay as a flat pale wedge: of the
real stretches that suit, the one with the least ground above 400 m under the sea is taken; (4) the edge of (2) was
the piece's own rim (a Node build made as the app makes it, with islands and small pieces, showed it): a piece carries
at most 800 km of a line.

**The final pictures** (the sheet's part C, `pictures/step5a/`; the app, 1,916 x 1,118, the Earth's fine ground on).
Picture 42: real floor, no stroke or ring. A trench at sea (228, 229) and open floor (230) read as the real thing
beside the Mariana Trench and the South Pacific. Faults seen: ridges are too faint and read as no line (226, 227); a
patch of strong grain 900 km across stops where its piece ends (4), a straight step 400 km long between two pieces
(38); a real trench a little offset where two stretches meet (228); no trench along a coast in sea shallower than
1,500 m (231).

**Tried and not kept.** A piece every 600 km along a line: a real trench's run was offset at each join (two pieces
for 800 km). One piece to 1,200 km: see (4). Trenches by great lands in the list (the Philippine, Java, Kuril, Puerto Rico Trench): before
pieces were sunk, the Philippine Trench laid an island the size of Samar into planet 11's open sea; sunk, such a land
would be a huge bank: left out of the list.

**Not built, known faults.** Hot spots' chains (the builder is not told the planet's hot spots; seamounts come only
with the real floor). A planet has more and shorter trenches at sea than the Earth (its history, CLAUDE.md's open
list): from afar scattered short gashes. Its ridges are no long pale swells: the swell is the planet's own depth. Six
real trenches serve 8 to 12 stretches and six real ridges some 45, so they repeat, and a fast ridge can get a slow
one's rough floor; where the planet's line bends otherwise than the real one, a ridge's axis is offset at a join.

### D4068. The fifth round, part B: a planet's high lands from whole real high lands (1 January 2027)

**Why.** The fourth round took the cut-out plateaus away by not laying them: the user's named place (picture 11) was half
a smooth pale plain with a straight scarp, and land above 2,000 and 3,000 m had fallen to half and a third of the
planet's own.

**Measured first** (`kit/step5a/highlands.mts`, ground as it reads at 50 km). The Earth's high land stands in two great
lumps: above 2,500 m Tibet with its neighbours (3.4 M km²) and the Andes' high middle (0.98 M km²), then nothing above
0.1 M km². A planet's stands in 12 to 22 roundish lumps of 0.3 to 1.3 M km² (planet 11: 19 lumps above 2,500 m, 5.2 M km²
together, about the Earth's whole). **The Earth has almost no high land closed all round at a lump's size**: only the
Andes' high middle; every part of Tibet that covers a lump goes on high past it for half to four fifths of the way
round, and Tibet's inside is smooth (`kit/step5a/highland-try.mts`).

**What** (`src/planet/real-land/highlands.ts`, a block in `choosePieces` after the ranges; the builder's version 5,
version 4's land kept). Each lump of the planet's own land above 2,000 m of at least 40,000 km², the largest first:
(1) where a range lies on it, **that range's own real land goes on** over what of the lump is still free, by the
range's own motion of the ball, in as many pieces as its size needs: one real land with no join between range and
plateau (the named place: the Karakoram's and the Pamir's land behind its range, four pieces); (2) else the real high
ground whose heights at 50 km lie most like the lump's (real land lower than the planet's counts six times; closed
rims and rough ground are preferred): the Andes' high middle, Ethiopia, Iran, Armenia, the Colorado Rockies, lifted
by up to a quarter; (3) a range's low back on a lump (real ground under 1,200 m where the planet stands above 2,000)
is free for such a high land; (4) **a real place whose high ground goes on past the lump more than half the way round
is not taken**: it would be a plateau cut out of open high ground.

| Land above 2,000 / 3,000 m (% of land; builds without small pieces and islands) | the Earth | planet 11 | planet 5 | planet 3 | planet 7 |
|---|---|---|---|---|---|
| The planet's own | 6.0 / 3.2 | 6.1 / 3.5 | 7.7 / 4.0 | 4.5 / 2.3 | 3.5 / 1.4 |
| The round before | | 3.2 / 1.1 | 4.1 / 1.7 | 2.6 / 1.0 | 1.7 / 0.4 |
| Now | | 3.4 / 1.2 | 4.8 / 2.2 | 2.9 / 1.1 | 2.2 / 0.8 |
| The mark (not a third below its own) | | 4.1 / 2.3 | 5.1 / 2.7 | 3.0 / 1.5 | 2.3 / 0.9 |
| Great ranges (its own; the round before; now) | 2 | 12; 5; 5 | 10; 7; 7 | 7; 3; 3 | 8; 1; 1 |

**The marks on height are not reached** (near on planets 5, 3 and 7 at 2,000 m; far on planet 11), and cannot be with
real ground alone: a planet has as much high land as the whole Earth in a dozen lumps, the Earth's lies in two, no real
place is shown twice within 5,200 km, and the only way to more is the cut-out the user refused. The named place is a
knot of real high mountains with no smooth half (seen in the app). Great ranges are as few as the round before.

**The final pictures** (the sheet's part B, `pictures/step5a/`). Picture 11: rugged all over, deep real valleys at
330 and 80 km (9, 10). Gone: planet 3's row of pits (91 to 93), planet 5's cut corner (97, 98) and smooth west half
(102), planet 7's straight west edge (96). Faults seen: a straight edge where two pieces of one real land meet (planet
11's knot, 500 km along its west side: 58, 72, 79; planet 5: 68); smooth pale lobes where real ground is lifted or
fades (58, 69, 95, 96; 104 to 106 as the round before). Because the high lands and the sea are chosen before and
after it, much plain ground is another draw than the round before (13, 14, 34, 36, 38, 40, 108): one place lost a
white coast range by it (38: New Guinea's highlands before, central Mexico's upland now; not a range line). Scatters
of small lakes in warm lowlands (56, 63, 64, 88: the Canadian Shield's lake country near a planet's equator) show in
more places: the choice of plain ground does not look at the climate (for the round after).

**Tried and not kept.** High lands laid before the ranges by the outline alone: low plateaus of the right outline
(Angola, South Africa lifted a quarter) for lumps 3,700 m high. The same with the height weighed: central Tibet lowered
to four fifths in five pieces, 1.97 M km² for a lump of 0.8 M: a smooth white plateau, a third of its edge a cut. Cut-outs
let through where they were the most like (planet 11 at 2, 21: a lens of Tibet): the fourth round's fault again.

### D4067. The fifth round, part A: a planet's rivers drawn by the water they carry (1 January 2027)

**Why.** The user, 1 January: the invented maps' rivers "dominate the entire map", all "a similar thickness"; "in the
fully zoomed out view, I don't really want to see any rivers at all unless it really is massive. The thickness [...]
should [...] represent the true thickness in real life. Try to mimic it best from [...] the earth terrain map."

**Measured first** (the plain terrain view at 1,916 × 1,118; km of river drawn to a million km² of ice-free land, and its
shares in the three line widths 1.6 / 1.05 / 0.65 px; `kit/step5a/rivers-earth.mts`, `rivers.mts`, `lakes-earth.mts`):

| | far (zoom 0 to 1.4) | zoom 2 | zoom 3 and closer |
|---|---|---|---|
| The Earth map (685 lines, then 2,101) | 1,913 km: 21 / 47 / 32 % | 4,511: 9 / 22 / 69 % | the same |
| Planet 11, before (1,900 lines) | 2,851: 11 / 53 / 36 % | the same | the same |
| Planet 11, now | zoom 0: 71 (11 lines, all thick); zoom 1: 512 (123 lines: 51 / 49 / 0) | 1,499 (553 lines): 18 / 33 / 50 | 2,778 to 2,851: 9 / 17 / 74 |
| Planet 7, before (1,647 lines) | 2,298: 9 / 45 / 46 % | the same | the same |
| Planet 7, now | zoom 0: 40 (8 lines); zoom 1: 301 (73 lines) | 929 (359 lines): 17 / 31 / 52 | 2,231 to 2,298: 7 / 13 / 80 |

So the brief's "the Earth's far view keeps only the greater ranks" does not hold at the user's size (the Earth map
draws all 685 lines of its far set from zoom 0); what differs is that a planet drew two thirds of its length in the
two thicker widths, whole trees to their sources, where the Earth map draws two thirds hair thin. Natural Earth's
ranks go by a river's length and fame, not its water (the Nile is of the first rank).

**Built** (`src/render-engine/river-flows.ts`, new; three lines beside the planets' own in `map-renderer.ts`; drawing
only, no kept data changed, so kept planets and maps show it too). A planet's rivers carry their water in m³/s along
their length (rivers.ts); where it is known they are drawn by it:
- **Which show**: a stretch whose water is in truth at least a thirtieth of a pixel wide: the whole planet shows rivers
  of 10,000 m³/s and more (the Mississippi's, the Mekong's, the Amazon's kind; a planet without one shows none), each
  doubling of the zoom lets in a quarter of the flow, all are there from a zoom of 3. The user's wish outranks the
  Earth map here: the far view is far sparser than the Earth map's.
- **How thick**: by the square root of the flow, as the true width goes, made wider for all alike: 1.6 px from 5,000
  m³/s, a hair line (0.65 px) below 800: the Earth map's own thickest and thinnest, and about its shares. Along the
  river: thin at the source, thicker after each great tributary. The true width is drawn where it is more (the
  greatest rivers from a zoom of 4.5, all from 7.5).
- **No stubs**: a line of which less than 16 px would show is left out unless a river that shows runs into it.

**Checked**: in the app, planets 11 and 7 (the land of the round before, the same kept projects) whole and at four
closer zooms, before and after, beside the Earth map (the sheet's first part, `pictures/step5a/`); **the Earth map's
own rivers: twelve views at zooms 0 to 4.5 before and after, the same pixel for pixel**; `test/river-flows.test.ts`.
**Lakes (the brief's point 4)**: measured, not changed: a planet's lakes do not crowd the far view (planet 11: 1.0 /
3.2 / 6.0 / 7.0 lakes to a million km² at zoom 0 / 1 / 2 / 4; the Earth map 3.1, then 11.3); 36's scatter is the
land's own (a real lake district laid in a lowland), for the round after.

**Tried and not kept**: a first rule (rivers from 4,500 m³/s on the whole planet, widths against the least shown by
the power 0.3): at zoom 2 nearly all rivers were back as short side hairs, and close in half the length stood in the
middle width (the Earth map: a fifth). **Not built**: a planet's rivers whose water is not known (a quick planet, the
first calculation, a map by hand) are drawn as before; they would need a flow reckoned from the land they drain.
**A guess, not measured**: the real rivers' flows by Natural Earth's rank (from memory), used only to set 5,000 m³/s.

### D4066. Land from the real Earth: the fourth round judged by the main session; the fifth round's order (1 January 2027)

**The main session's eye on the fourth round's sheet** (`pictures/step4c/`; 2, 4, 5, 8, 11, 15, 23, 31, 36, 38, 39, 51 to
53, 58 to 61, 68 to 70, 78, 81, 95, 97, 101, 108, 110, 112, 114 looked at). **Better**: planet 7's massif is a real great
range (95, 114); planet 5's plateau has real edges all round (97: the look to reach); islands are real islands (39, 5);
the coast's mark 83 to 86 % (90 not reached). **Worse**: the user's own named place, picture 11, is half a smooth pale
plain with a straight scarp (the round before: rugged all over); at 58, 78 and 81 a plateau became low hills round a lake
basin (a ring again); planet 11's land above 2,000 / 3,000 m 4.0 / 1.7 to 3.1 / 1.1 % (its own 6.1 / 3.5); hills where the
planet's own land is flat (23); the cold coast plain (108, 15); a planet's land takes 13 to 14 minutes (was 3 to 4½).
A step sideways on the mountains, a gain on islands; accepted as a step, not as the mountains' end.

**Decided by the main session** (the fourth round's three questions): lower great ranges are not the right trade: the user
asked for colossal ranges where the cause is great, so the high land comes back with real edges (whole real highlands);
58's ring is a fault; no hills along an old join where the planet's own land is a flat lowland ("the similar conditions").

**The fifth round** (`STEP5A.md`; a sub-session, the most able model at `xhigh`; started without waiting for the user's
review of the fourth sheet, since none of it hangs on that review: the user's "continue on to the next step" and "I don't
really want this project to go on for too much longer"): (A) how rivers are drawn, (B) high land back with real edges,
(C) the open sea. The user's review of the fourth sheet goes into the running round or the one after. **After it**: rivers
in their valleys and lakes; cold coasts, island seas and joins on land (D4065's faults 4, 5, 9); the library; the reader's
rest; close in (speed); the user's tools; the big test.

### D4065. Land from the real Earth, the fourth round: every fault seen, what is not built (1 January 2027)

**The sheet**: `docs/research/map-studio/land-by-example/pictures/step4c/SHEET.pdf` (109 pages; the same places and
numbers, the round before beside now; new: 108 to 113, three coasts of planet 11 beside Norway, the Visayas and Morocco
at the same scale and about the same latitude, and 114, planet 7 large). Made by `kit/step4c/`; the app's pictures.

**What the pictures show.** The cut-out plateaus are gone (58, 77, 78, 81; 91 to 94; 68, 101 to 106): real ranges with
real edges, lower. Planet 7 has its massif (95, 96, 114). Islands are whole real islands (4, 5, 110; 39's ring is gone);
coasts follow the planet's own outline closer. The hand map works (27).

**Faults** (the sheet's last pages hold the list with the pictures):
1. **Less high land** (D4064): real ranges of 3,000 m where lines ask 4,100 to 5,200 m; picture 11's knot half smooth
   plain with one straight scarp (8, 11, 58).
2. The Altai's ranges round their lake basin may read as a ring (58, 78, 81; 102, 103): the user's eye must say.
3. Straight or soft edges left: planet 7's massif ends at a straight west edge (95, 96); smooth pale lobes where a
   plateau's piece is eased (69, 105, 106); dark blurred hollows on planet 3's plateau (92, 93). One great range is
   still laid with 45 % of its border a cut (planet 5's nearly great line, 69: nothing else fits).
4. **A cold coast is far too plain** (108, 109; 13 to 16): no fjords, no skerries at 61° north. The fjord coast of 15
   and 16 is not back: the place lies at 15° south, where by D4060's latitude rule it does not belong.
5. **An island sea has few, large, round islands** (110, 111; the Philippines' region 69 % of its coast). Islets of one
   cell are a third too many, also off smooth coasts (53). A real island comes up to five to eight times a planet,
   never nearer than 5,200 km (153 of planet 11's islands from 80 real ones); its sea floor ends at hard edges (52, 61).
6. A bay with square corners and inlets with straight sides (5), an angular bay (70, 88), a scatter of too many small
   lakes (36), a great island's two lakes (39).
7. Scandinavia's fjord-cut mountains at 12° north (39): the cold counts for coasts and islands, not for line ranges.
8. Weak coasts better, not good: 51 to 53 the same low hills (800 m where 1,300 m asked), three bare places (54);
   hills along an old join where the planet's own land is a lowland (19, 20, 23).
9. **Joins on land hardly better**: smooth ground without grain between ranges (34, 59, 60), a range's strip showing
   (59), a coast range ending in a knob (61); a straight shore softened, not mended (38).
10. Close in the land is too gentle on the Earth test (D4064). The Earth's great ranges run out as before (107, 69);
    weak lines still mix real ranges. Slow: 13 to 14 minutes a planet.

**Not built**: a plateau with real edges (only: no cut ones); neighbours that agree in kind; fjord and skerry coasts;
small islands where the planet has none. Not looked into: why the planet's own outline is angular at 70 and 88.

**Next, as this session sees it**: whole real highlands laid as the islands are (the Altiplano, Tibet's parts, the Pamir,
each with its rim), or a rim range along an open cut, so that high land comes back with real edges (faults 1, 3);
cold low coasts' pieces sought first along cold coasts, and small real islands laid with a great island's piece (4, 5);
the cold counted for line ranges (7); a real island once a planet (5); then neighbours that agree in kind (9); then
the rivers' drawing and the open sea, as planned (D4059). For the user to say: fault 2, the hills of fault 8, and whether lower
great ranges with real edges are the right trade for now.

### D4064. Land from the real Earth, the fourth round: the marks and the times (1 January 2027)

**High land** (% of the land above 1,000 / 2,000 / 3,000 / 4,000 m; the Earth 20.8 / 6.0 / 3.2 / 2.0; `kit/step4b/heights.mts`):

| planet | its own | the round before | now | belts above 1,000 / 2,000 m, km: before → now |
|---|---|---|---|---|
| 11 | 12.2 / 6.1 / 3.5 / 1.7 | 12.4 / 4.0 / 1.7 / 0.8 | **10.9 / 3.1 / 1.1 / 0.3** | 365 / 287 → 305 / 196 |
| 7 | 9.9 / 3.5 / 1.4 / 0.5 | 8.8 / 1.8 / 0.4 / 0.1 | **8.5 / 1.5 / 0.4 / 0.2** | 268 / 162 → 305 / 222 |
| 3 | 12.8 / 4.5 / 2.3 / 1.1 | 10.8 / 2.8 / 0.9 / 0.3 | **10.9 / 2.5 / 1.0 / 0.5** | 290 / 232 → 329 / 329 |
| 5 | 18.4 / 7.7 / 4.0 / 2.1 | 16.5 / 5.0 / 2.2 / 1.3 | **16.0 / 4.3 / 1.7 / 0.9** | 392 / 330 → 399 / 283 |

**The mark left open by D4057 (not a third below the planet's own above 2,000 and 3,000 m) is not reached**, and planets
11 and 5 stand lower than the round before: their cut-out plateaus were their high land (D4063). Never above the
planet's own. The form along the lines (above 1,000 / 2,000 m; the Earth 0.53 / 0.67), before → now: planet 11 0.27 /
0.33 → 0.26 / 0.29; 7 0.27 / 0.30 → 0.25 / 0.29; 3 0.23 / 0.30 → 0.29 / 0.33; 5 0.22 / 0.25 → 0.23 / 0.25. Pieces above
3,000 m of 60,000 km² or more, and the greatest: planet 11 5, 0.40 million km² (the round before 6, 0.46); 7 1, 0.40 million km²; 3 3, 0.81; 5 7, 0.89.

**Coasts and islands on the Earth's eight regions**: D4060's table (coast 86 %, at 80 km 86 %, islands 118 %; the mark
90: the islands' reached and over, the coast's not). **Step 1's near marks at 1 km** on the same regions
(`kit/step1/marks.mts`; the truth / the round before / now): pools by the sea 0.20 / 0.22 / **0.12 %** of the land (over
the truth in 2 of 8 regions; read at 10 km in 4 of 8); valleys with no way out 4.9 / 5.6 / **7.3 %** (worse: the Alps',
the Rockies', the Andes' regions); the middle slope 2.17° / 1.85° / **1.32°**, the steepest tenth 9.12° / 7.56° / 5.63°;
within a fifth of the truth in 2 and 2 regions of 8 before, **2 and 1 now** (steps 1 and 4A: 4 and 3, 5 and 2). The
built land is gentler close in: four times as many pieces, each eased into its neighbours.

**On whole planets** (coast in km and islands to a million km² of land; the Earth 5,007 and 8.7): planet 11 its own
4,865 and 3.3, the round before 5,116 and 7.6, now **5,402 and 8.4**; planet 7 3,658 and 2.5, 4,122 and 6.4,
**4,301 and 6.1**. The land's share, own / before / now: planet 11 29.3 / 28.5 / 29.1 %; 7 30.8 / 30.2 / 30.8; 3 27.9 /
27.4 / 27.7; 5 29.4 / 28.8 / 29.2.

**The times** (this session's computer, 4 cores, no graphics card; nothing tuned). A planet's land built once in the
app: planet 7 12 min 51 s, planet 5 12 min 54 s, planet 3 13 min 46 s, planet 11 (High) 13 min 59 s (the round before:
3 min 2 s to 4 min 33 s). Of it the Earth described 12 to 29 s, the pieces chosen 11 to 13 min (2,140 to
2,510 pieces; some 550 before), the relief laid 21 to 26 s. A map made by hand 4 min (631 pieces; step 1: 2 min
6 s, 152 pieces). A view once the land is built: as before. The app says how long is left, and building can be stopped.
In Node a planet takes 15 to 17 minutes, two at a time (`kit/step4a/build.mts`).

### D4063. Land from the real Earth, version 4: no range cut on two sides; one knot where lines meet (1 January 2027)

**Why.** With D4061's weight alone the first pictures from the app still showed the pale block of picture 58: two lines of
planet 11's greatest system took the Kunlun with Tibet behind it, cut at both ends (45 and 40 % of its border open):
nothing else fitted as well by cause and height. And picture 11's place, to be kept, had lost its stature.

**What.** (1) `OPEN_MOST`, `OPEN_OVER` (`choose.ts`): a range whose border would be a cut through open high ground on more
than a quarter of its length counts 3 more, so it is taken only where nothing else fits at all. (2) A line's place is
taken already where its middle lies in the strip of a range laid before (`strip`), besides the tests before: where lines
meet, the range of the greater cause goes on whole as one knot.

**Measured** (planet 11, Node). The two lines now take the Altai (0 % open) and the Rockies (10 %), each lifted by 1.25:
real ranges with basins and real edges where the block stood (58, 77, 78, 81). The price: they stand 3,000 to 3,400 m
where the lines ask 4,100 and 4,600 m, and the ranges they took are missing for two lesser lines (the Zagros and the
Sierra Madre instead). **Picture 11's place** (land above 3,000 m within 500 km of it): its own land 48 %, the round
before 42 %; with D4061 alone 29 %, with (1) 16 %: a line 570 km east of the knot's (an old join, 1,050 km, of the same
system), taken already the round before, now got a range of its own (the Rockies, then the Zagros at 2,570 m) laid
over the knot's east half: the change of D4061 to what counts as laid had tipped a close test. With (2) **38 %**, and the
knot is the planet's greatest piece above 3,000 m again (0.40 million km²). Asking the old way alone (by the strips, in
`lookAt`) changed nothing; kept beside (2), it costs nothing.

**On planets 3 and 5 the Himalaya is now laid with Tibet across its whole breadth** (own ground from 30 km before the line
to 930 km behind it: the Himalaya's front on one side, the Kunlun's on the other; 0 and 5 % open), as the brief asked.

**The bar was three tenths first.** The app's pictures then showed one block left, on planet 5 (the sheet's 104 to 106):
the Kunlun, two pieces along a line of 1,550 km, 30 % of its border open, a pale block with straight sides where the
round before had the Tian Shan and the Hengduan. At a quarter that line takes the Hengduan Mountains (1 % open, lifted by
1.2) and one stretch of the Kunlun (15 %): real deep valleys, a smaller smooth lobe left at the south (105). The price on
planet 5: land above 3,000 m 2.2 → 1.7 % (its own 4.0); and its nearly great line, which had the Zagros and the Qinling,
now takes the Zagros and a stretch of the Himalaya with 45 % of its border open (69): nothing else fits there, which is
what the bar allows. Planet 11's Hengduan (19 % open) reads as a range (84, 85).

**One try fewer changes a planet's whole dress.** With either bar planet 7 is built the same byte for byte, and planet 11
takes the same range on every line. Yet planet 11's land differs after its 342nd piece (36 % of the cells by more than
50 m): a range that is no longer tried and refused on one line leaves that line's lot, which draws the cuts' bends, one
draw behind; the cut differs by some cells, and every later choice with it. The kind of land is the same, the places
are not. So the pictures of planets 11, 5 and 3 were all taken again with the bar at a quarter. (It is also why the
coast's mark moves by three points from run to run, D4060.)

### D4062. Land from the real Earth, the fourth round: tried and not kept (1 January 2027)

- **The open border at a lower weight** (`OPEN` 1.8 for 2.5): the Kunlun blocks came back on planet 11 at once.
- **The weight alone, without a bar** (D4061 as first built): in the final order of the lines the Kunlun still won twice
  (D4063). A weight high enough to stop it would stop the Himalaya everywhere: its ends are open on every short line.
- **A landmark left out of a strip as an outline is** (D4061): a hole where a single mountain stood (Cotopaxi in the
  Andes). Landmarks are refused whole as before; only outlines are left out.
- **Small pieces judged cell by cell against the planet's outline**: smooth coasts won, since a ragged real coast never
  fits cell by cell. They are judged on the shares of land and the heights at some 70 km instead (D4060).
- **Not tried, though thought through**: a rim range laid along a plateau's open cut (the Himalaya's front as a rim); whole
  real highlands laid as islands are. Either could keep the high land that D4063 gives up. See D4065, "next".

### D4061. Land from the real Earth, version 4: the mountains' last faults (1 January 2027)

**Why.** The user accepted the third round's mountains; five faults were left (D4059, `STEP4C.md` part A).

**What** (`causes.ts`, `guide.ts`, `choose.ts`).
1. **No hard bar for "great".** A system of lines is as great as its size says, sliding from 500 to 1,000
   (`GREAT_FROM`, `greatness`): what a line may ask (strength, height up to 5,200 m, breadth), how broad its strip lies
   and how high the land behind it is sought all slide with it. Wholly great systems are laid first.
2. **No cut through open high ground.** The border of a strip's own ground (both edges, and its ends where it ends) is
   looked at on the real Earth: where the real land still stands above half the range's height and the planet's own does
   not, the strip would end in a cut. The share of such border counts against a range (`OPEN`; and D4063).
3. **The refusal mended, not the list.** Where a strip would show an outline known from afar, the known place's part is
   left out of the strip if that loses no more than three tenths of it; only then is the range refused. Landmarks as before.
4. **Less lift.** No range is lifted by more than 1.25 (1.4 before), a lift above 1 counts against a range (`LIFTED`), and
   the pieces of one row are lifted alike.
5. **What is laid is asked of the ground itself** (`which` of `layHeights`): where a strip's own ground was left out or
   the planet's own still shows, the next piece lies; and **small pieces close joins of high land** (a step of 700 m
   between two pieces: the ground within 60 km laid anew from a real place with such a front).

**Measured** (Node, the four planets; the round before's sources built again on them). Refusals as a known place:
planet 11 108 → 33, planet 7 54 → 7, planet 3 46 → 15, planet 5 20 → 8; 4 to 10 strips a planet have a known place's
part left out instead. **Weak coasts above a trench**: planet 11's places without a range 9 of 29 → 4 (its two weakest
lines; the ranges that fit are used up); they take the low Andes, Central America, the Cascades, the Great Dividing
Range, the Brooks Range, Sumatra. **Planet 7**: its near-polar system (size 939, greatness 0.88) takes the Himalaya
(5,100 m, unlifted), its massif's (856; 0.72) the Hengduan Mountains and the Andes. **The Earth by the same rule**: two
systems far above the rest (2,700 and 2,100; the third 300, greatness 0). Rebuilt from itself its Himalaya line takes
three stretches of the Himalaya unlifted (land above 1,000 / 2,000 m in the region 54.5 / 41.3 %; the truth 54.6 / 44.5),
the Andes' lines the Andes (35.1 / 22.8; 42.3 / 31.7). Lifted to the cap: 46 of planet 11's 62 places with a range (the
round before 47 lifted by 1.25 or more, up to 1.4): a planet's own crests stand higher than the real ranges of like cause.

### D4060. Land from the real Earth, version 4: whole real islands; the outline read finer along coasts (1 January 2027)

**Why.** The third round's marks on the Earth's eight regions: coast 83 %, islands 73 % of the truth (the mark 90); Italy,
Sardinia and the Adriatic came back as an open bay, since a piece is 1,400 km and the outline was read no finer than 200.

**What** (`islands.ts`, `choose.ts`; `REAL_LAND_VERSION` 4, versions 1 to 3 kept as they are).
1. **Whole real islands.** Every island of a planet of 600 to 250,000 km² gets one whole real island of about its size
   and form (0.55 to 1.8 times; the Earth's islands measured the same way), turned to lie as the planet's does, with its
   own sea round it, and is kept: no later piece lies over it. So no ring of hills round a lake and no lagoon shut in.
2. **Small pieces** (300 km across) after the pieces of places: where the built outline and the planet's differ at some
   70 km, or where a cut made a shore, the ground is laid anew from a real coast of like outline (five rings to 240 km).
   A piece is laid only if it mends more than it breaks. Some 1,500 to 1,750 a planet.
3. **A coast's kind goes by latitude**: how unlike the cold of the real place and the planet's is (fjord coasts lie beyond
   some 50°) counts in every choice of a coast, so that a fjord coast does not hang on the order of choices.

**Measured** (`kit/step4c/coasts.mts`: the Earth's eight regions rebuilt without their own ground, 10 km cells).

| | the truth | the round before | now |
|---|---|---|---|
| coast, km | 122,820 | 82.9 % | **86.4 %** (84 to 90 in six runs of the builder as it grew) |
| the coast as read at 80 km | 65,500 | 76.0 % | **86.2 %** |
| islands | 188 | 72.9 % | **118 %** |
| islands by size: 100 km², to 500, to 5,000, to 40,000 | 75, 56, 44, 13 | | 98, 55, 56, 13 |

**The islands' mark is reached, the coast's is not** (the mark 90). Fine raggedness to a kilometre of broad coast is the
truth's (1.86 against 1.875): what is missing is outline at some 80 km. Weakest: the Philippines (20,900 of 30,300 km:
the great islands come back fewer and rounder) and the Alps' region (24,500 of 28,550). Too many islets of one cell
where the real coast has none (the Persian Gulf 10 for 2, the Andes' coast 9 for 1). On the planets the land's share
stays nearer the planet's own (planet 11: 29.3 % own, 28.5 the round before, 29.1 now).

### D4059. Land from the real Earth: the third round judged, the user's third review; rivers' drawing and the open sea added to the plan (1 January 2027)

**The main session's eye on the third round's sheet**: picture 11's place is a colossal mountain land now, the ring of 58 is
gone, great ranges are few and by the history; but a great range's high land reads as a cut-out block (58, 78), the thin
coast range of the round before is low hills (51, 52: a weak coast by the history), high land is still a third to a half
short, planet 7 has no great range. Accepted as a step.

**The user** (1 January): the count of great ranges "really depends on the world itself [...] if it didn't suffer from any
then tough luck"; "A range like the andes should be done when the similar conditions are met"; "otherwise, everything looks
good". So no number is set by hand: a sliding scale by the cause takes the hard bar's place; a weak coast gets a weak coast's
modest real range.

**New from the user, added to the plan's water step** (not built; the user: "add in the steps of the sea and the rivers"):
1. **How rivers are drawn.** "the rivers are looking really weird [...] too many rivers [...] all the ones in these invented
   maps seem a similar thickness [...] the rivers really just look like they are dominating the entire map. So in the fully
   zoomed out view, I don't really want to see any rivers at all unless it really is massive. The thickness of the river
   should, at most times, represent the true thickness in real life. Try to mimic it best from what we have with the earth
   terrain map." Looked up: a planet's rivers carry their flow in m³/s and a rank of ten by it (`src/terrain/rivers.ts`;
   every river of 150 m³/s or more is one), so which river is a main one is known from its conditions (the rain on its
   basin). To build: the thickness by the flow and which rivers show at which zoom, matched to the Earth map's own (count
   the Earth map's rivers and their widths at each zoom first). Told to the user: a true width cannot be drawn from afar
   (the Amazon's 3 km against 21 km a dot); the order and the proportion can.
2. **The open sea.** Picture 42: "Weird ass curved line doesn't look real at all. And I'm seeing so many weird looking
   trenches in the seas". That is the planet's own trench drawn as a stroke (D344, D307; nothing of the builder's yet). To
   build, as the plan's step 5 had it: the sea floor far from land from real sea floor along the planet's plate lines
   (trenches, ridges, plains, chains of sea mountains), by the ranges' machinery.

**Pictures 91 to 94** ("stretched horizontally"): the range lies at 60° S on a flat map (twice as wide east to west there);
the real range beside it at 36° N. Not the builder; sheets now compare at like latitudes.

**A shorter plan was offered and refused** ("forget about the shorter plan"): the whole plan stands. **The order now**: the
fourth round (the mountains' last faults, then coasts, islands, joins: `STEP4C.md`; a sub-session, the most able model at
`xhigh`); the water (rivers in their valleys, how rivers are drawn, lakes, the open sea); the library; the reader's rest;
close in (speed); the user's tools; the big test.

### D4058. Land from the real Earth, the third round: every fault seen, what is not built (1 January 2027)

Seen in the app's own pictures (the sheet of D4057) and in the marks.

1. **The broad high land has a real edge on one side only.** Planet 11's greatest range: its north is a real knot (the Hindu
   Kush and the Karakoram), its south a block of northern Tibet (from the Kunlun) whose other edges are cuts through the
   plateau: a rounded, smooth slope (58, 77, 78, 81). On planet 3 a white wedge (91, 92); on planet 5 a wedge with three
   straight sides (68, 101 to 103) and a block with a real front on two sides (97 to 100).
2. **Weak coasts lost their range.** Planet 11's west coast (49 to 53): the round before a thin chain from end to end, now low
   hills (Sumatra's and the Great Dividing Range's ground, 500 m × 1.4): by its history this coast is weak (its own crest
   680 m). Trench and coast come from one real place, but there is hardly a range to go with them. 54, 55: no range at all.
   Fourteen places on planet 11's weakest lines get nothing: nearly every low range that fits is refused as a known outline
   (the Appalachians 34 times, the Dinarides 20).
3. **A line still takes different real ranges along its length** where its conditions change or the supply runs out (the
   Zagros, then the Sierra Madre Oriental on one line): "separate ranges put close together" can still be seen (planet 7's
   west; planet 5's fourth system, 107).
4. **The Earth's great ranges run out.** The third great system of a planet is built of lesser ranges lifted by 1.4 (planet
   11's third: the Tian Shan; planet 5's fourth: the Rockies, the Qinling, the Atlas). A real range lifted by 1.4 is steeper
   than any real one of its height. Pieces of one row can be lifted by different factors.
5. **Smooth ground between ranges** where the planet's own high land shows without grain (59, 60).
6. **Planet 7 has no great range**, though its own land has one great massif (0.82 million km² above 3,000 m at 15° E 32° N;
   built 0.21): its lines there are long but of middling strength (system size 856; the bar 1,000).
7. Steep ground is a little rarer on the whole planets than the round before (slope at 10 km, the steepest tenth: planet 11
   0.97° → 0.87°, planet 7 0.67° → 0.64°; the Earth 1.12°): fewer lines carry a rugged range.
8. The Alps rank low by their cause (D4053): no line of a planet asks for "the Alps" as the user may think of them.
9. **Single oddities**: an island whose hills stand in a ring round a lake (39); a round highland on planet 3's old join
   (67); planet 11's third great range bends like a hook where its line bends (70); Issyk-Kul, a lake many know, comes
   along with the Tian Shan (90); the fjord coast of 15 and 16 is a plain coast now (when the ranges change, every
   choice after them changes).

**Not built.** The coasts, islands and joins of D4049 (smaller pieces along coasts, straight shores, ranges that stop at a
line, the lagoon in an island, the islands of the Alps' region): the round did not reach them. A real edge all round a
plateau. A second source for great ranges (the Earth's are too few for a planet with three).

### D4057. Land from the real Earth, the third round: the marks and the times (1 January 2027)

**The sheet**: `docs/research/map-studio/land-by-example/pictures/step4b/SHEET.pdf` (101 pages; `kit/step4b/sheet.json`, `views.json`).

**Land above 1,000 / 2,000 / 3,000 / 4,000 m, % of the land** (`kit/step4b/heights.mts`; Node builds of the four kept planets;
the round before = its sources on the same planets, by today's tools). The Earth: 20.8 / 6.0 / 3.2 / 2.0.

| planet | its own land | the round before | now |
|---|---|---|---|
| 11 | 12.2 / 6.1 / 3.5 / 1.7 | 13.0 / 3.7 / 1.0 / 0.2 | 12.4 / 4.0 / 1.7 / 0.8 |
| 7 | 9.9 / 3.5 / 1.4 / 0.5 | 9.7 / 2.0 / 0.5 / 0.0 | 8.8 / 1.8 / 0.4 / 0.1 |
| 3 | 12.8 / 4.5 / 2.3 / 1.1 | 10.8 / 2.3 / 0.7 / 0.1 | 10.8 / 2.8 / 0.9 / 0.3 |
| 5 | 18.4 / 7.7 / 4.0 / 2.1 | 15.3 / 3.5 / 0.8 / 0.2 | 16.5 / 5.0 / 2.2 / 1.3 |

**The mark (not a third lower than the planet's own) is not reached**: above 2,000 m a third to a half is missing, above
3,000 m about half; better than the round before on planets 11, 3 and 5, a little worse on planet 7 (no great system). Never
higher than the planet's own. **A belt's width** above 1,000 / 2,000 m (the Earth 515 / 499 km; `form.mts`): planet 11
261 / 149 → 365 / 287; 7: 285 / 146 → 275 / 163; 3: 257 / 152 → 297 / 243; 5: 288 / 142 → 386 / 343. **Great ranges**
(systems that may ask for a great range): planet 11 three, 7 none, 3 one, 5 four; the Earth two. Pieces above 3,000 m of
60,000 km² or more: 6, 1, 4, 7 (the planets' own 12, 8, 7, 10; the Earth 2): the greatest 0.46, 0.21, 0.39 and 1.25 million
km² (Tibet: 2.5).

**The form's mark of the round before is not held** (ground above 1,000 / 2,000 m along its lines, 1 along, 0 chance; the same
lines before and now): planet 11 0.40 / 0.40 → 0.27 / 0.33; 7: 0.31 / 0.35 → 0.28 / 0.29 (D4048's 0.52 / 0.56 could not be
made again from its sources); 3: 0.30 / 0.36 → 0.27 / 0.32; 5: 0.24 / 0.29 → 0.22 / 0.22. Lines with a range: 34 / 24 →
19 / 15 %; 43 / 31 → 35 / 23; 22 / 16 → 16 / 12; 49 / 47 → 31 / 31 (the planets' own 17 to 28 %; the Earth 43 / 25). Why: a
weak line now gets a low range or none (by its cause), and a great line's broad block lies less along its line than a thin chain.

**Step 1's marks** (`../step1/marks.mts lines=`; eight regions of the Earth rebuilt; step 1, the round before, now): coast
79, 77, **83 %** of the truth; islands 78, 70, **73 %**; pools 0.13, 0.75, **0.22 %** (the truth 0.20); valleys without a
way out 5.0, 5.0, 5.6 % (4.9); steepness within a fifth of the truth in 4 and 3, 5 and 2, **2 and 2** of 8 regions (worse:
the Andes' region, the middle 3.1° real, 0.6° built, and the Rockies', 3.2° and 0.9°: with their own ground left out the
Earth has no second range of their cause, and the lines now take low ones). **Whole planets** (own, the round before, now;
the Earth): planet 11: land 28.7, 27.9, 28.0 % (29.1); coast 4,865, 5,079, 5,116 km to a million km² of land (5,007); islands
3.3, 7.7, 7.6 (8.7); valleys with no way out 1.1, 5.5, 5.5 % (5.5); slope at 10 km, the steepest tenth 1.05°, 0.97°, 0.87°
(1.12°). Planet 7: land 31.0, 30.2, 30.2; coast 3,710, 4,112, 4,122; islands 2.5, 6.4, 6.4; valleys 1.0, 5.2, 4.5; the steepest
tenth 0.70°, 0.67°, 0.64°. **Nothing on the coasts' and islands' marks is worse**; the steepest ground is a little rarer. Real ground shown twice (`twice.mts`):
planet 11 64 → 62 % of the land, planet 7 69 → 66 %.

**The times** (4 cores, nothing tuned): a planet's land built in the app in 3 min 2 s (planet 5, alone) to 4 min 33 s (planet
11 with the tests running beside it): the Earth described 10 to 26 s, some 550 pieces chosen in 150 to 213 s, laid in 9
to 12 s. The round before: 4 min 48 s to 5 min 50 s. In Node the choice takes 170 s.

### D4056. Land from the real Earth, the third round: tried and not kept (1 January 2027)

- **A line's range as high as it asks** (the height's weight 0.4 → 0.9, the bar on too great a cause dropped): planet 11
  above 2,000 m 4.1 → 3.9 %, along its lines 0.27 → 0.21; planet 7 1.8 → 1.6 %; the weak coast of 51 and 52 got the same
  low ground. The Earth has no middling range above a trench that is not a known outline.
- **The whole cost under one cap** (likeness of cause with the fit): lines whose cause no real range shares were left bare.
- **A row judged by its full length** though only part could be laid: ranges came as single pieces. Now whole rows only.
- **A lesser line's own ground as broad as its real range**: blocks broader than long on short lines. Now no broader than asked.
- **Lifting by at most 1.25**: the great lines stayed further under what they ask. 1.4 kept, with the fault of D4058, 4.
- **The great belt's reach** (620 km from the line, not 520): kept, but it hardly changed the plateau's cut edge.

### D4055. Land from the real Earth, the third round: the test on the real Earth, both ways (1 January 2027)

**Why.** The rule "the same conditions, the same range" can be proved on the Earth: told its own plate lines, does each line
take its own range back? (`kit/step4a/earth-test.mts`; `NEAR=0 FAMOUS=1`: from the whole Earth, itself included.)

**Measured.** From itself: the Himalaya's line (great; asks 1.00, 5,100 m, 790 km) takes three stretches of the Himalaya,
unlifted: its region's land above 1,000 / 2,000 m 56.0 / 44.0 % (the truth 54.6 / 44.5). The Andes' three coast lines take
the Andes; a fourth line there (a collision in Bird's model) takes the Zagros lifted by 1.4: 34.5 / 24.5 % (42.3 / 31.7).
With each region's own ground left out (2,600 km), as step 1 tested: the Andes' region 24.3 / 14.3 % (step 1 41.3 / 14.9:
massifs, not ranges), the Himalaya's 57.6 / 26.7 % (step 1 52.4 / 29.1): the lines take the Zagros, the Rockies, the Sayan,
the Sierra Madre: **the Earth has one Andes and one Tibet**, so this test cannot be passed by likeness of cause. The form's
mark over six regions: along the lines 0.39 / 0.45 (step 1 0.30 / 0.08; the truth 0.49 / 0.46); 114 s.

### D4054. Land from the real Earth, version 3: each range by the size of its cause (1 January 2027)

**Why.** D4052 and D4053: a line's strength is known; the builder is to use it, and to keep great ranges few.

**What** (`src/planet/real-land/choose.ts`, `guide.ts`, `causes.ts`, `ranges.ts`, `famous.ts`; `REAL_LAND_VERSION` 3 in
`src/ui/real-land.ts`; land kept by versions 1 and 2 stays in use as it is; a planet's history is not touched).
- **Chosen by the cause.** Every place along a line asks for a strength, a crest height and a breadth, read from the planet's
  own land there. The strongest lines choose first. A real stretch is judged by how alike its cause, its height, its breadth
  and its bend are; a line keeps one real range along its length where it can (whole rows only; its own range first).
- **Few great ranges.** Only a great system's lines (D4053) may ask for more than a middling range (strength 0.6, 3,300 m,
  650 km). A real stretch of far greater cause or height than asked is never laid. Nothing is asked or lifted above
  5,200 m; a stretch is lowered or lifted to its line's height by 0.8 to 1.4.
- **Broad high land by its cause.** A great line's belt is laid whole, to 620 km from the line; within 900 km of a great
  line the planet's own high land is not pressed under the roof of 1,500 m. Other lines' ground is no broader than they ask.
- **Known places turned round.** Only outlines known from afar and single landmarks stay out; a range's inside is free (the
  Alps, the Himalaya with the Ganges plain, western Tibet, the Tarim basin; Luzon, Mindanao, California's valley and Lake
  Titicaca pass turned round or mirrored). Eight real ranges more in the list (the Alps, the Carpathians, the Dinarides and
  the Pindus, the Elburz, the Alaska Range, the Saint Elias Mountains, the Hengduan Mountains, the Pyrenees). No stretch
  twice on a planet; a second line of the same kind takes other stretches.
- **Trench, coast and range from one real place**: a range above a trench is laid by its own real shore.
- **One knot where lines meet**: a place within reach of a stronger line's range is taken already; the ring of picture 58 is gone.

**Seen in the app** (1,916 × 1,118, the plain terrain view; the sheet of D4057; the faults: D4058). Planet 11 from afar: three great massifs,
white on their peaks, and fewer, lower ranges elsewhere. The place of the user's picture 11 is a colossal knot of real
ground (the Hindu Kush and the Karakoram, lifted by 1.17). Which cause chose each great range: D4057's sheet names them.

### D4053. Land from the real Earth, the third round: a plate line's strength, measured first (1 January 2027)

**Why.** The user's second review (D4052): ranges too thin and low, the really high land lost; the same conditions are to give
the same range; and not massive ranges everywhere. First: what does a planet's history keep that says how great a range a
line makes?

**Measured** (`kit/step4b/facts.mts` on four kept planets; `earth-rank.mts` on the Earth). A history is 21 pictures 25 Myr
apart (per cell: height, plate, kind of crust; of today also the crust's age and thickness, the boundary and its rate).
**It does not keep** how long a line has gone on, what met what, or how much crust went under: so a line's past is read from
what it has built. A line's facts: its kind, its closing rate, the land on each side, and across it the planet's own crest
and the breadth of its high ground. The strength made of them goes with the planet's own highest land (0.83 on planet 11,
0.71 on 7, 0.78 on 3): the strongest lines all lie at the white land of the planet's own picture. The Earth by the same
rule (Bird's lines, the real ground): the Himalaya 0.99, the Karakoram 0.74, the Kunlun 0.69, the Andes 0.52 (0.78 at
most), the Tian Shan 0.52, the Zagros 0.44, the Caucasus 0.30, **the Alps 0.15** (at 50 km they stand 1,400 m and close at
3 mm a year), old ranges 0. Bird's model has no line through the Alps, the Caucasus, the Tian Shan or the Pyrenees: their
rates are set in the list (`REAL_RATES`).

**What.** `strengthOf` (`src/planet/real-land/ranges.ts`): 0.65 × what the line has built (its crest, 700 to 4,700 m, and the
breadth of its high ground, to 700 km) + 0.35 × today (closing rate, land on both sides); an old join has no today. Every
real range gets its strength by the same rule from the real ground (`strengthsOf`). **Great systems** (`causes.ts`): lines
of strength 0.42 or more within 900 km of each other are one system; its size is the sum of strength² × km; a system of
1,000 or more is great (the Earth: the Himalaya's 2,700, the Andes' 2,100, then the Zagros 300). Planet 11 has three,
planet 7 none, planet 3 one, planet 5 four; the Earth two.

**The marks, set from the Earth before building** (`kit/step4b/heights.mts`): land above 1,000 / 2,000 / 3,000 / 4,000 m
20.8 / 6.0 / 3.2 / 2.0 %, not a third lower than the planet's own and not higher; belts 515 / 499 km broad; two pieces above
3,000 m of 60,000 km² or more.

**Not kept.** Lines joined within 450 km (a highland's lines lie farther apart: no system was great). The size as strength ×
km, before the square (a range's height times its breadth). The bar at 1,400: one great system a planet, half the Earth's; planet 5 (four
systems of 1,000 to 1,400) kept 4.2 / 1.5 / 0.5 % above 2,000 / 3,000 / 4,000 m where its own land has 7.7 / 4.0 / 2.1
(now 5.0 / 2.2 / 1.3).

### D4052. Land from the real Earth: the round of the ranges judged, the user's second review, the third round (1 January 2027)

**The main session's eye on step 4A's sheet**: close up the ranges are a real gain (49 to 53: a thin chain along a coast,
whole from end to end, beside the Andes; 55, 60); from afar the square massifs are gone but the mountains are too low and too
thin (2 beside 43); rings where lines meet (58). Accepted as a step, not as the mountains' end.

**The user's review** (1 January; whole in `docs/research/map-studio/land-by-example/STEP4B.md`): the ranges look thin, like
"3 really large and thinly stretched individual mountains" (31); "we've lost a lot on just very high mountain ranges in general
[...] a blocky looking mountain range shouldn't be completely off restriction"; trench and range "look more like [...] two
separate things" (51, 52); "weird mountain ranges", "separate mountain ranges put close together" (68); at picture 11's place
"some collosal mountain range [...] on average [...] above 5000m"; "Do not overdo this"; and the principle: a place with the
same conditions as a real one is built from "pieces of the same mountain range", and differs from it "BECAUSE [...] THEY DON'T
HAVE THE EXACT SAME CONDITIONS". Then: "Go on".

**Answered, and decided.** Right on every point. Two rules of the main session's own are turned round:
1. **Known places.** Outright bans of a range's ground go (western Tibet was banned at the main session's own word on sheet
   1, which took the high land behind collisions away). What stays out: an outline known from afar, and a single landmark
   (D4039). A range's inside is free to use; the invented range differs because its line does (length, bend, direction,
   stretches mirrored or in another order). A second range of the same real kind on one planet takes other stretches.
2. **Every line alike** goes: a line's strength from the planet's history, a real range's from its own cause; alike causes,
   the same range's ground; the strongest few colossal, the many middling and low; broad high land by its cause only.
Also: trench, coast, range and the land behind from one real place; one knot where lines meet; broad enough to read as a
range from afar. One correction given to the user: coast hills, a flat valley, then the range is a real kind (central Chile,
California): a variety, not a fault in itself.

**Not known yet**: how much of a cause's size a planet's history keeps (how long a collision has lasted): the round's first
thing to look up. **Started**: the third round as a sub-session, the most able model at `xhigh` (the brief: `STEP4B.md`).

### D4051. Land from the real Earth: the same real ground more than once, measured; a soft rule kept (31 December 2026)

**Why.** Step 4A's part B, 4: a planet shows the same real ground more than once (step 1 said 43 % of the land).

**Measured** (`kit/step4a/twice.mts`, a stricter measure than step 1's: a land cell counts where another piece shows the same
25 km of the Earth): planet 11 step 1's way 69 % of the land twice, 38 % three times; planet 7 68 and 33 %. A planet has as
much land as the Earth and needs the right kinds of it (coasts above all), so no rule can bring it near nothing.

**Kept.** A real place that is on the planet already (a piece from within 850 km) counts against using it again, 0.2 for each
time, three at most, in the measure of how unlike two places are (`AGAIN_MORE`; ranges' rows alike). Planet 11: 69 → 64 %
twice, 38 → 27 % three times, the fit 3 % worse (0.570 → 0.588); planet 7: no gain (68 → 69, 33 → 32). The hard rule
(none twice within 5,200 km) stays.

**Tried and not kept.** No real place twice on the whole planet: the choice ran dry (241 of 596 places after 8 minutes, then
none in a quarter of an hour). The soft rule at 0.5: 61 % and 22 %, but the fit 14 % worse and twice as many places along
lines left without a range.

### D4050. Land from the real Earth: two known places more; the lists (31 December 2026)

Step 1's sheet showed western Tibet (picture 4, turned by 26°) and Patagonia's fjords (38, in a mirror). Both are in the list
of outlines left out at any turn (`famous.ts`: `['western Tibet', 82, 33.2, 400]`, `['Patagonia’s fjords', -74.3, -49.5, 330]`).
A new place is one line: a name, its middle, how far it reaches; `OUTLINES` for a shape known turned or mirrored too,
`LESSER` for one known only upright, `LANDMARKS` for a single mountain or mark. Seen in the same list: Sumatra, Java, Luzon
and Mindanao are left out as outlines, so the real coast range "Sumatra and Java" can hardly ever be laid.

### D4049. Land from the real Earth, step 4A's part B: coasts, islands, joins: measured, one rule built, the rest not (31 December 2026)

**Coasts and islands** (the mark: 90 % of the truth on eight regions of the Earth rebuilt). Step 1: 79 and 78 %. With
ranges along the Earth's plate lines: 74 and 68 % at first. Looked for kind by kind (the regions rebuilt without the
lines of one kind each): **island arcs** took the Philippines' land (real arcs of small islands laid where great islands
stand above the trenches: coast 22,730 km without them, 17,520 with); **ranges inland by a sea** took the Mediterranean's
coasts (22,370 against 19,060 km, 24 islands against 14). **Built**: an island arc only where the planet's islands are
small (`ARC_MOST`: at most three tenths of the ground near is land); a great island's land is chosen as everywhere. Now
**77 and 70 %** (94,600 of 122,820 km; 131 of 188 islands): the coasts as good as step 1's, the islands fewer, nearly all
of it in the Alps' region (53 real, 25 at step 1, 14 now). On the whole planets nothing is lost (D4048's table): planet
11 has 5,079 km of coast to a million km² of land (step 1 4,955, the Earth 5,007) and 7.7 islands (7.4; 8.7), planet 7
4,112 km (3,886) and 6.4 islands (5.2).
**Why the mark is not reached, as far as seen**: a planet's outline is read no finer than some 200 km, on purpose (D4040),
so Italy, Sardinia and the Adriatic come back as an open bay at step 1 and now alike (`pictures/step4a/earth-alps.jpg`).
The brief's own mend, smaller pieces along the coasts, is a change to how places are spaced and described: **not built**.

**Tried and not kept** (two trials): an inland range's strip ended before the planet's shore (the Alps' region worse:
15,450 km, 8 islands); the shore counting double for inland ranges (the Alps' coasts back, 22,370 km and 24 islands, but
because no inland range is laid there any more; on planet 11 twelve of 74 range pieces lost and the form's marks lower).

**Middling islands, round with a ring** (picture 39): the same island now carries a real range along its plate line and
has a real island's shape; islands without a line are as at step 1. **Straight shores where a cut runs through the sea,
ranges that stop at a line** (38, 41): **not built**; the same places are on the sheet again, before and after.

### D4048. Land from the real Earth, step 4A: the marks and the times (31 December 2026)

**The form's mark** (`kit/step4a/form.mts`; ground above 1,000 m / above 2,000 m; against the plate lines a history gives
itself: trenches by a coast or under islands, collisions; the Earth against Bird's):

| | The Earth | 11 own | 11 step 1 | 11 now | 7 own | 7 step 1 | 7 now |
|---|---|---|---|---|---|---|---|
| share of the land, % | 20.8 / 6.0 | 12.2 / 6.1 | 12.5 / 5.3 | 13.0 / 3.7 | 9.9 / 3.5 | 9.5 / 2.7 | 9.7 / 2.0 |
| in long pieces, % | 95 / 93 | 63 / 29 | 78 / 41 | 80 / 80 | 48 / 57 | 43 / 32 | 70 / 90 |
| along its lines (1 along, 0 chance) | 0.53 / 0.67 | 0.18 / 0.13 | 0.15 / 0.10 | 0.41 / 0.39 | 0.22 / 0.05 | 0.29 / 0.17 | 0.52 / 0.56 |
| lines with a range, % | 43 / 25 | 22 / 9 | 7 / 5 | 26 / 21 | 30 / 17 | 17 / 9 | 26 / 28 |
| a belt's width, km | 515 / 499 | 365 / 277 | 435 / 315 | 261 / 149 | 383 / 260 | 490 / 283 | 285 / 146 |

Step 1 had made the ranges *less* tied to the plate lines than the planets' own land. Now the high ground lies along them
nearly as on the Earth. **Not like the Earth**: the belts are half as broad (no plateau behind a range: Tibet's kind is
left out by the rule against broad single pieces and as a known place) and ground above 2,000 m is a third rarer than on
the planets themselves.

**Step 1's marks** (`kit/step1/marks.mts lines=`; eight regions of the Earth rebuilt, now with the Earth's plate lines told
to the builder): coast 79 → 77 %, islands 78 → 70 % (D4049); steepness within a fifth of the truth in 5 and 2 of 8 regions
(the middle, the steepest tenth; step 1: 4 and 3); the middles of the three mountain regions far nearer (Zagros 1.7° real,
5.6 at step 1, 2.5 now; Rockies 3.2, 5.2, 2.8; Andes 3.1, 7.0, 2.7); pools **0.75 %** (0.13; the truth 0.20): worse, all of it one case, an island in the
Philippines' region with a lagoon shut inside it (5.7 % there; the other seven regions 0.05 %;
`pictures/step4a/earth-philippines.jpg`); valleys without a way out 5.0 % (5.0; 4.9). **Whole planets, from the lands the app built and kept** (own, step 1, now; the Earth):

| | planet 11 | planet 7 | the Earth |
|---|---|---|---|
| land, % | 28.7, 27.8, 27.9 | 31.0, 30.5, 30.2 | 29.1 |
| coast, km to a million km² of land | 4,865, 4,955, 5,079 | 3,710, 3,886, 4,112 | 5,007 |
| islands to a million km² of land | 3.3, 7.4, 7.7 | 2.5, 5.2, 6.4 | 8.7 |
| slope at 10 km: the middle, the steepest tenth | 0.18° / 1.05°, 0.12° / 0.85°, 0.13° / 0.97° | 0.17° / 0.70°, 0.12° / 0.62°, 0.12° / 0.67° | 0.17° / 1.12° |
| slope at 2.5 km | 0.29° / 1.81°, 0.28° / 1.89°, 0.29° / 2.28° | 0.32° / 1.30°, 0.27° / 1.65°, 0.31° / 2.03° | 0.33° / 2.91° |
| valleys with no way out, % | 1.1, 5.9, 5.5 | 1.0, 3.9, 5.2 | 5.5 |

Nothing on the whole planets is worse than at step 1; the coasts, the islands and the steep ground are nearer the Earth's.

**The times** (4 cores, no graphics card, nothing tuned). Building a planet's land in the app: planet 7 alone 4 min 48 s
(the Earth described 15 s, 549 pieces chosen 232 s, laid 11 s); planet 11 with other work beside it 5 min 20 s to 5 min 50 s
(566 pieces). Step 1: 4 minutes (492 pieces). In Node the choice takes 175 to 200 s, the laying 4 s. A view: as at step 1
(a region 30 s, the whole planet at once; the times are on the sheet).

### D4047. Land from the real Earth, ranges: tried and not kept (31 December 2026)

- **The planet's height from its wide field** (200 km): a thin range's place reads low, so low real ranges were chosen:
  the crest within 100 km of the line is used.
- **Single broad pieces** (a plateau for one place): came back as the square massifs the user named. A broad real range
  is laid only in a row long enough (`broadestFor`).
- **Rows of one or two places only**: the ranges ended every 800 km; rows of up to three, the longest that fits first.
- **A hard roof** (the planet's own high land cut at 1,500 m for the pieces beside a range): on the Earth test the Zagros'
  and Himalaya's high ground fell to a third. A soft one (above 1,500 m counted at 0.35) is kept.
- **Range pieces as whole rounds**: brought their own seas inland (a 250 km lake in the Andes' test). They are strips.
- **Height counting little in the choice** (0.15): Appalachians for a 4,000 m line. It counts 0.4, and a range is laid by
  one factor to the planet's height (0.75 to 1.35).
- Also not kept: D4049's two trials, D4051's two.

### D4046. Land from the real Earth, ranges: the test on the real Earth with its own plate lines (31 December 2026)

**Why.** Nothing reasoned from the planets alone is built (D310): the Earth is the test, with a truth beside it.

**What.** `kit/step4a/earth-test.mts`: six mountain regions of the Earth (the Andes, the Zagros, the Himalaya, the Alps,
the Rockies, Sumatra) are rebuilt by the app's builder from pieces none of which comes from within 2,600 km, once step 1's
way and once with the Earth's own plate lines (Bird's 2003 steps; `earth-lines.mts` fetches them, for measuring only: the
app carries none) told to it as a planet's history is. Each gets the form's mark within 1,200 km and a picture: the
truth, step 1, now.

**Measured** (the mean of the six; ground above 1,000 m / above 2,000 m):

| | in long pieces, % | along its lines | lines with a range, % |
|---|---|---|---|
| the Earth | 58 / 58 | 0.49 / 0.46 | 40 / 24 |
| step 1 | 43 / 47 | 0.31 / 0.06 | 28 / 21 |
| now | 73 / 71 | 0.42 / 0.48 | 48 / 36 |

By eye (`pictures/step4a/earth-*.jpg`): the Andes, the Zagros and the Himalaya are ranges along their lines again, where
step 1 gave patches and, in Tibet, an inland sea. **Not like the truth**: all three come out lower and narrower (the
Earth's two highest belts are unlike anything else on it, and the test forbids their own ground), and the Alps' region is
no better than at step 1.

### D4045. Land from the real Earth, step 4A: mountains as ranges along a planet's plate lines (31 December 2026)

**Why.** The user on step 1 (D4044): the mountains are "squarish, blob like"; a range is long and thin where one plate
meets another, in many variations. Measured first (`kit/step4a/lines.mts`, `form.mts`): the Earth's ground above 2,000 m
lies along its plate lines (0.67 of 1); planet 11's own does not (0.13) and step 1's less still (0.10): the builder chose
each piece by the land around its own place, and a planet's own mountains are broad patches.

**What** (`src/planet/real-land/causes.ts`, `ranges.ts`, `guide.ts`; `choose.ts`). Ranges are laid first.
1. **Where a range belongs**, from the planet's history as it is (nothing of it is changed): a trench with a coast
   within 700 km on the plate above (a coast range; the line 150 km off the coast, where the Earth's trenches lie); a
   trench at sea with the planet's own small islands above it (an island arc); a collision on land (the high side from
   the planet's heights); crust tagged as an old join (worn ranges; standing 1,800 m, as a collision); and the planet's
   other high land above 1,300 m, 500 km clear of every line (along its long axis). Planet 11: 21 coast lines
   (25,000 km), 20 collisions, 12 old joins, 5 arcs; planet 7: 12, 11, 18, 4.
2. **The real ranges**: 49 of the Earth's, each a line with its kind and its high side (8 above trenches by a continent,
   9 island arcs, 15 collisions, 17 old ones; a new one is one line in `REAL_RANGES`). Trenches are snapped to the deepest
   floor, arcs to their islands; each knows its crest, how broad its high ground is and how far its coast lies.
3. **Laying**: places every 800 km along a planet's line; a real range of the line's kind is laid along it, turned to
   the line, its high side on the planet's, **up to three places from consecutive stretches of one real range** (a range
   whole across the pieces). Chosen by where the land and sea lie, and by height (the planet's crest there against the
   real one's); laid by one factor so that it stands about as high as the planet's land (0.75 to 1.35). A range's piece
   is a **strip** along the line (its core, and 180 km more that later pieces may cut into), not a round. A broad real
   range only in a row long enough for its breadth. A range of another kind that stands by a sea may serve a coast.
   Above a trench a coast carries high mountains whatever the planet's own height says (at least 2,200 m sought).
4. **Beside the ranges** the other pieces are chosen with the planet's own high land counting for less (above 1,500 m
   at 0.35), so that its broad massifs do not come back as plateaus next to the ranges.
The app tells the builder a simulated planet's lines and crust (`makeRealRelief`); a map made by hand has none and is
built as before. **`REAL_LAND_VERSION` 2** (claimed); land built by version 1 and kept in a project stays in use as it
is (looked for under its own name; a test).

**Seen in the app** (`pictures/step4a/SHEET.pdf`, planets 11, 7, 3 and 5): step 1's white square massifs are gone on
all four. Planet 11 has a thin range 2,400 km long on the west coast of its eastern continent (pictures 49 to 53, beside
the Andes), another 2,500 km along a southern coast with a chain of islands off it (54, 55), a curved belt where its
square massif stood (56); planet 7 curved ranges at a collision (59), coast ranges (61), a range from north to south on
an old join (63). **Faults seen**: ranges close to a ring round a basin where several lines meet (58, 65); a strongly
curved real range (the Hindu Kush and the Karakoram) makes a horseshoe (69): the choice does not look at how much a
range bends; **seen from far the mountains are lower and thinner than the Earth's**, with no broad high land behind a
great collision (70); five places on planet 11's highest lines get no range (no real range that high is left unused
near them) and keep step 1's kind of land; a range's strip can show beside other ground (34, 61); rift shoulders and
rows of volcanoes are not built; arcs with no islands of the planet's own get none.

### D4044. Land from the real Earth: step 1 judged, the user's first review, the next step (31 December 2026)

**The main session's eye on step 1's sheet**: close in the land is real (pictures 8, 33); at middle distance a clear gain
(4, 5: crisp coasts, a sea floor by the land, no bubbles); the whole planet (2 beside 3) better but not yet like the Earth:
coasts too smooth, few small islands, mountains still patches. Known places seen: picture 4's high land (Tibet turned),
picture 38 (Patagonia's fjords). Step 1 accepted as the proof.

**The user's review** (31 December): "The mountain ranges are always looking too square. All the [invented] maps are just like
that, there is always just a couple of squarish, blob like mountain ranges and it doesn't look natural. For example: the
Chilean mountain range, it is when a long tectonic plate collides with another, and thus the Andes are a thin stretched
mountain range. There can be many variations. Otherwise it's looking good, and continue". Nothing else named; the outline
question (picture 24) not answered: it stays free for the software's own planets.

**Decided.** The order of the plan changes: the builder's open parts before the library and the reader. The next step
(`docs/research/map-studio/land-by-example/STEP4A.md`): **part A, mountains as ranges** along the planet's plate lines, of as
many kinds as their causes (D4038 called shapes above 600 km "outside this plan": the user's review takes that back; the
planet's history is still not changed, only the builder's reading of it); then part B, coasts, islands and joins. A
sub-session on the most able model at `xhigh` (the plan's effort for the builder; the rule of 24 December ran out on
31 December 08:00 UTC). The sheet comes back with the same places and numbers.

### D4043. Land from the real Earth, step 1: the marks and the times (31 December 2026)

**Why.** The plan's pass marks are to be measured from step 1 on, the same way at every step (D4038, 6).

**What.** One command (`docs/research/map-studio/land-by-example/kit/step1/marks.mts`, some two minutes) does two things:
eight regions of the real Earth of different kinds are rebuilt by the app's own builder from pieces none of which comes
from within 2,600 km, and measured beside the truth; and a planet's own land and its built land are measured beside the
Earth. `joins.mts` lists the steepest joins, `where.mts` says which real place lies under any place of a planet.

**The marks** (the final builder; the truth, and the same regions rebuilt; the plan's marks, p. 13):

| Region | Coast, km | Islands | Slope, middle / steepest tenth | Pools, % | No way out, % |
|---|---|---|---|---|---|
| Alps | 28,550 → 22,810 | 53 → 25 | 3.3 / 17.7° → 3.4 / 12.5° | 0.11 → 0.06 | 6.7 → 4.1 |
| Norway | 31,090 → 22,660 | 44 → 39 | 2.5 / 8.6 → 2.4 / 8.4 | 0.88 → 0.05 | 4.7 → 2.8 |
| Zagros | 11,770 → 11,110 | 6 → 15 | 1.7 / 10.0 → 5.6 / 13.7 | 0.20 → 0 | 7.4 → 6.7 |
| Philippines | 30,300 → 20,170 | 73 → 58 | 2.9 / 9.1 → 2.8 / 9.1 | 0.35 → 0.28 | 5.2 → 3.2 |
| West Africa | 4,140 → 4,820 | 3 → 5 | 0.4 / 1.0 → 0.4 / 1.8 | 0 → 0 | 0.3 → 4.1 |
| Rockies | 7,270 → 4,290 | 7 → 1 | 3.2 / 10.6 → 5.2 / 11.9 | 0 → 0 | 7.4 → 14.0 |
| Amazon | 3,550 → 3,250 | 0 → 3 | 0.3 / 0.9 → 0.2 / 0.5 | 0.05 → 0.16 | 3.7 → 0.1 |
| Andes | 6,150 → 7,460 | 2 → 1 | 3.1 / 15.1 → 7.0 / 22.9 | 0 → 0.53 | 3.8 → 4.9 |

Together: coast 79 %, islands 78 % (the mark 90: **not reached**); steepness within a fifth in 4 of 8 (the middle) and 3 of 8 (the steepest
tenth: **not reached**); pools 0.20 → 0.13 % (**reached**); valleys without a way out 4.9 → 5.0 % (as good as); as sharp as the Earth map
(**reached**: the same tiles, the same cells); no visible join at five zooms: **not reached** (no walls, but smeared strips and straight shores).

| Planets, whole | The Earth | 11 today | 11 built | 7 today | 7 built |
|---|---|---|---|---|---|
| land, % | 29.1 | 28.7 | 27.8 | 31.0 | 30.5 |
| coast, km a million km² of land | 5,007 | 4,865 | 4,955 | 3,710 | 3,886 |
| islands a million km² of land | 8.7 | 3.3 | 7.4 | 2.5 | 5.2 |
| slope at 10 km, middle / steepest tenth | 0.17 / 1.12° | 0.18 / 1.05 | 0.12 / 0.85 | 0.17 / 0.70 | 0.12 / 0.62 |
| slope at 2.5 km | 0.33 / 2.91° | 0.29 / 1.81 | 0.28 / 1.89 | 0.32 / 1.30 | 0.27 / 1.65 |
| pools at 2.5 km, % | 0.15 | 0.05 | 0.07 | 0.03 | 0.19 |
| no way out, % | 5.5 | 1.1 | 5.9 | 1.0 | 3.9 |

The built land is gentler from afar than the Earth's and than the planets' own (0.12° against 0.17 and 0.18): the cause was not looked for; the
reader (step 3) should choose by the kind of land.

**The times** (4 cores, no graphics card, nothing tuned): making planet 11 itself 518 s; building its land 4 minutes once (the Earth's 7,918
places described 14 s, 492 pieces chosen 200 s, the planet's relief laid 10 s), kept in the project (25 MB) and there again in 8 s; the
map made by hand 126 s (152 pieces). A view until it stands still, first seen and seen again: z2 19 to 27 s and 16 to 21; z3.5 39 to 46 and
36 to 40; z5 30 to 32 and 27; z7 13 to 31 and 12 to 24; z9 12 to 36 and 25. (The Earth map, with other work running: 1 to 4, 30 to 39, 21 to
45, 17 to 39, 20 to 36.) Seen again is nearly as slow because the pieces are laid anew each time: keeping a laid view is the plain gain (step 8).

**The sheet**: `docs/research/map-studio/land-by-example/pictures/step1/SHEET.pdf`, 42 numbered pictures; its last pages say every fault seen and
the step that mends it, and which real place each picture comes from.

### D4042. Land from the real Earth, step 1: how the pieces meet, and what is never shown (31 December 2026)

**Why.** The first planet built in the app showed plain faults where pieces meet: a wall some 1,000 m high through a
range, cuts running dead straight, and smooth curved shores where a cut ran between one piece's land and another's sea.
Later ones showed the same valley twice, the Red Sea, and the Alaska Peninsula, upright.

**What.**
1. **Both sides come down to one height** (`src/planet/real-land/ease.ts`): on some 100 km to each side of a join the land of
   both goes over into a height between theirs, nearer the lower. It is done with the factor each piece keeps for its land's
   height, so no shore moves and every finer level is the same land.
2. **Cuts bend**: ground by lot (spots 70 and 30 km wide) costs more or less to cut through, so a cut through alike land is
   no straight line.
3. **A shore made by a cut sinks**: there the two pieces go over into each other on some 70 km, and the shore comes to lie
   where the real hills and valleys put it.
4. **Out at sea a join fades over 100 km**, clear of land and islands (before: dark lines where a shelf ended).
5. **No ground twice near itself**: a piece that, as cut, shows ground another shows already within 5,200 km is refused.
   Before, neighbouring real places could show the same valley twice (3.5 % of planet 11's land, now 1.6 %, all of it from
   pieces farther apart than that).
6. **No hole**: where every candidate is refused, the place is searched again without the refused real places. (For one build
   an island of planet 7 had stayed a bare diamond of the planet's own land.)
7. **Two lists of known shapes** (`famous.ts`): 97 great ones never come; 89 lesser ones, known to who knows maps, only in a
   mirror or turned by more than 60°. One list of 186 that never come was tried first: it forbids the most ragged coasts there
   are, and the rebuilt test coasts fell from 81 to 66 % of the truth's length; with two lists 79 %.
8. **The Caspian's floor** close in is kept from the shipped Earth where a tile has only its surface, as the Earth map does (D355).

**Measured** (planet 11, land's steepness in m a km on the joins, 20 to 40 km beside them, 60 km and more off): before 6.8, 7.0,
7.4; now 6.2, 6.8, 7.2. No wall found; the steepest joins look like a range's front. 9.3 % of the shore lies within 25 km of a join.

**Tried and not kept.** For the middling islands (900 km; their shore is made by cuts, smooth, with a ridge round the shelf): a
cut through a shore costing more, and ten pieces cut and compared where it was four (twice the time to choose): the same
islands to the eye, no less shore beside a join. They need smaller pieces along coasts (step 4).

### D4041. Land from the real Earth, step 1: maps made by hand (31 December 2026)

**Why.** The brief's second part: a map made by hand dressed the same way, its outline followed closer.

**What.** A quick planet, as it is, sculpted or drawn, has the choice "Build its land from the real Earth" in the ☰ menu of its
terrain view and in the Show window's Terrain part. The pieces are chosen from the heights the map has at that moment
(cells of 20 km), with its land and sea weighed three times as much as for a simulated planet. The map keeps its strokes and
settings as they were; beside them it keeps that its land is built, and a mark of the heights it was built from. After a new
stroke the mark no longer fits: the map shows the user's own land, and the choice says so and offers to build again. Rivers
drawn and biomes painted do not count as a change. "Its own land" takes it off.

**Measured.** A map drawn with the app's own tools (`kit/step1/byhand.json`: three lands, a gulf, two ranges, four islands): 152 pieces,
126 s until shown. In the picture of its main continent land and sea are the same in 96 % of the points. A drawn range comes back as several
real massifs in its place, not as one line (steps 3 and 7).

**Left for later.** Which parts of a map should keep the user's exact shore and which may change (step 7, the user's tools).

### D4040. Land from the real Earth, step 1: a whole planet in the app (31 December 2026)

**Why.** The user, 31 December: "Ok begin" (D4039). Step 1 is the proof in the app itself, not in trial pictures.

**What.** `src/planet/real-land/` (its files say how), `src/ui/real-land.ts`, a worker of its own:
1. **Places** 960 km apart wherever land lies within 330 km. Each gets one real piece, 1,440 km across, in a flat plane of its own;
   the plane is carried onto the Earth and onto the planet by distance and direction, so poles and the date line are places
   like any other, and nothing is stretched on a planet of the Earth's size.
2. **The choice**: land and sea, height, roughness and depth on five rings and 24 directions, against 7,918 real places in every
   turn and in a mirror; how well it meets what is laid; the best cut against its neighbours along the cheapest line. A piece
   keeps its own sea level: its heights are only multiplied by a smooth factor (0.6 to 1.5).
3. **Known shapes are left out** (D4042, 7), 18 single mountains, and the ice sheets' smooth domes.
4. **Close in** the same pieces are laid again from the Earth map's own tiles, through the local data service, for the view at
   hand: as sharp as the Earth map at the same zoom, down to its closest. No new data is shipped. Without internet the land
   stays as sharp as the shipped Earth (10 km).
5. **The Earth's own lakes** come with their pieces; one that a join cuts through is left out.
6. **The richer relief** (D359) is on for built land.
7. **The switch**: "Build it from the real Earth" at the foot of a planet's map, once its land in detail is made. Off unless asked for;
   "Its own land" takes it off at once. The planet's own relief stays kept beside it.

**Kept planets and maps do not change**: nothing is read or written for a planet that was not asked (checked: the kept files' marks
before and after are the same, and so is the land once the choice is taken back). The built land is kept in the project as a
relief of its own (25 MB), with its pieces: opened again it is there in about 8 s. Version `REAL_LAND_VERSION` 1 (`CLAIMS.md`): a
change to how land is built needs the next number.

**Decided here.** The outline free below 600 km as the plan says (a version followed closer is on the sheet); pieces turned along
plate lines not tried (step 3 reads the lines); a planet whose land was sculpted by hand shows no close-ups, as before.

**In the Earth area's files nothing was changed.** Shared files: a few lines each in `MapView.tsx`, `ShowDialog.tsx`, `store.ts`, `commands.ts`,
`export-driver.ts`, `scripts/build.mjs`, marked D4040.

### D4039. Land from the real Earth: the user's choices before the start, and the start (31 December 2026)

**Why.** Between 29 and 31 December the user settled what the plan left open, added a way of working, and on 31 December
said "Ok begin". These lines come before the PDF where they differ from it (its page 13: download and speed).

**The user's choices** (their words on the area's page):
1. **Planets the software makes come first**; a map made by hand is tested too, second.
2. **The right-hand continent of the PDF's page 7**: first pieces of about 1,300 km; a planet's outline may change freely
   below some 600 km to be real.
3. **Famous shapes are a fault**: a known outline seen from afar most of all; close in less so, but a famous single
   landmark (the user named Mount Fuji) at any zoom too. The builder turns, mirrors, never uses a place twice nearby, cuts
   famous outlines smaller or leaves them out; what the user spots is switched off for good.
4. **The internet for the closest zooms is fine**: no set for offline close-ups.
5. **Review rounds** (the user's idea): after a step the user gets sheets of numbered pictures taken in the app (the whole
   map first, then smaller and smaller regions; versions of one place side by side where a choice is open), says what is
   wrong or which is best, the fault is fixed and the same places shown again. After step 1 (up to three rounds; also the
   gate: go on or stop), step 4, steps 5 and 6, step 7, step 8 (the mixed sheets: which one is real?). Steps 2 and 3 a quick
   look. Each sheet says what is not built yet. What the user teaches goes into the builder's rules and the marks.
6. **The satellite colours are left out of this work** ("forget about the satellite colours, lets just stick to what we
   already planned out"): sheets and marks in the plain terrain view. They follow the new heights by rule as they are.
7. **The library's size by what looks best, not by 150 MB** ("increase it to whatever you best see fit"): heights in steps
   of 1 m (104 MB on the sample), the sea floor at what it needs; a guess of 150 to 200 MB; the number told at step 2.
   Not the 300 to 400 MB that would only serve offline use.
8. **No limit on the time to make a map while building** (the 3 minutes are no mark for now): the look first, the time
   written down at every step, speed tuned at step 8. What makes it fast by design stays (one choice followed down; close
   detail only where looked at).

**Started**: step 1 as a sub-session on the second model at `max` (the brief: `docs/research/map-studio/land-by-example/
STEP1.md`). Nothing built by this entry.

### D4038. Invented land from the real Earth: the plan gone over, second version (29 December 2026)

**Why.** The user, 29 December: "Go over the entire plan, make sure the entire plan is perfect and makes your workflow for this
most efficient and quickest, and usage cost is efficient, all whilst making sure the quality of the end result will be top notch
[...] Go over each step, think more about what could improve what we are trying to make". Still nothing built: "Don't build
anything yet" stands, and no yes to step 1 has been given.

**What.** `docs/research/map-studio/land-by-example/PLAN.pdf`, second version (14 pages); five more rough trials outside the app
and a look through the code (the `README.md` there has every number, what was looked up, and the kit). Seven changes:
1. **One choice, followed down** (was: a new choice at each of three layers). The largest piece that fits is chosen once at
   10 km; its recipe lays every finer level from the same real place. Trials B and E: 960 km at 1 km in 4 s; 96 km at 100 m and
   29 km at 30 m in about a second each, with real valleys and single mountains.
2. **The closest zooms from the Earth map's own source**: finer than 1 km the same places are read through the local data
   service that draws the Earth map (Terrain Tiles, to zoom 12), kept once fetched. Nothing is shipped for them, close in the
   land is as sharp as the Earth map, and step 1 needs no new data. (Was: a shipped set of close pieces, to 150 m.)
3. **A piece keeps its own sea level** (rule `scale`: its heights times a smooth factor; was: its detail added to the map's
   broad shape). Trial A, the Alps: small pools shut in by land 0.54 % → 0.04 % of the land (truth 0.05); hollows 9.9 → 7.4 %
   (truth 7.1). Europe's coast 86 % of its length (was 89), 71 of its 75 islands (was 64).
4. **First pieces of about 1,300 km**, a planet's own shape trusted only above some 600 km (was 640 km and 300): its
   foundation's cells are 223 km. Trial D, planet 11's continent: coast 45,290 → 59,530 km, islands 21 → 81; Europe 87 %.
5. **Two labels**: how a place looks (measured) and why (from maps of the Earth). A simulated planet knows the same "why" of
   each place (looked up: rock, plate lines, tags of the crust's origin, climate, ice), so the rules are read off the Earth.
6. **The pass marks first**, set from the real Earth, the same at every step (the PDF's page 13).
7. **The build**: eight steps, about 4 to 5 days. Steps 1, 2, 6, 7, 8 on the second model at `max`; 3, 4, 5 on the most able at
   `xhigh`, none at `max` there (a part that falls short twice goes one level higher, alone). Step 6 beside step 5.

**Corrected.** D4037 held planet 11's ranges out of proportion ("like Tibet, to 8 km"). Trial C: its smoothed heights are in
proportion with the Earth's (95 % of the land below 2,519 m; the Earth 1,942 m). What differs is the form: patches, not belts.
Shapes above 600 km stay the planet's own: a matter of the planet's history, outside this plan.

**Seen, and in the plan as hard parts**: a straight join where sharp mountains met soft hills (neighbours must agree in kind);
hollows still 10 % along the joins of large pieces (the true window 6 %); a piece stretched 2.4 times looks false close in
(steepest tenth of slopes 45°), so pieces of about the right height and a small stretch; thin straight edges between surveys
in the real data. Offline and unprepared the new land would be sharp to 1 km only (the Earth map alike needs the internet).

**Tried and not kept**: `anchor` and `mix` (the pools stay or come back); a planet's heights brought to the Earth's proportions.
**Not done**: anything in the app; belts along plate lines; the reader; rivers made to fit; the data's licences (step 2).
**Waits for the user**: a yes to step 1.

### D4037. Invented land built from the real Earth: judged a good idea, planned, nothing built (29 December 2026)

**Why.** The user, 29 December: "a big database of references from the earth terrain map, each labelled by the conditions that made
them exist, a bunch of ifs [...] hundreds, maybe even thousands [...] made chunk by chunk [...] layers to the chunks [...] Don't
build anything yet. Think if this is a good idea. [...] make a simple pdf of the entire idea of the system". The aim, in their words:
"to make the terrain map of invented planets to look just as good as the terrain map of earth that we have".

**The answer: yes**, on the evidence of rough trials outside the app (`docs/research/map-studio/land-by-example/`; `PLAN.pdf` is what
the user got, `README.md` has the numbers and the kit). November's borrowing (`docs/PLANET_DETAIL_RESEARCH.md` §10.4) failed at the
large sizes with 8 × 8-cell patches, averaged where they met, from 24 regions. Whole large blocks chosen once, cut in along the
cheapest line and taken from the whole Earth do not fail there.

**Measured** (the Earth as its own test: a region smoothed to what a planet knows, rebuilt from pieces of elsewhere, compared with
the truth):
- Country layer (blocks of 640 km under a handover of some 300 km, cells of 10 km, the app's own shipped Earth, nothing from within
  5,000 km): Europe got back 68,070 km of 76,310 km of coast (smoothed: 30,730) and 64 of 75 islands, in 2 s.
- Landscape layer (blocks of 160 km under a handover of some 80 km, cells of 1 km, 50 regions): by shape alone the Alps came back
  soft (steepest tenth of slopes 4.1° against the true 14.6°); told how rough each place is, sharp (10.0°). **So the broad shape
  does not say what kind of land a place is: the user's labels are the core, shown.**
- Planet 11 (High): continents got real bays and islands; a range's steepest tenth went from 9.4° to 15.2°. Its ranges are like
  Tibet, to 8 km high, so the pieces came from the Himalaya and the Tien Shan first: a planet's broad shape must become more
  Earth-like too (ranges along the plate lines): planned, not tried.
- Water: 6.5 to 10.2 % of rebuilt land lay in hollows over 10 m (the real Alps' raw heights 7.1 %, the planet today 1.1 %); a plain
  by the sea broke into pools. The hard part.

**The plan** (the PDF): six parts (the reference library with labels measured by the software, the reader that draws a map of
kinds of land, the builder in layers, the water check, the user's tools in the Map Studio, the judge), three layers under the
planet's own shape (country about 600 km, landscape about 150 km, close about 20 km on demand), eight steps: 1 the proof in the
app (the gate), 2 the library, 3 the reader, 4 the builder for whole planets, 5 water, 6 close in, 7 the tools, 8 the big test.

**What it changes of the standing wishes**, knowingly, by the user's own idea: small shapes are borrowed from the Earth, not caused
by the planet's history (against "no shape without a cause in the planet's history"). In D194's sense nothing made up comes in:
every shape is a real one. A simulated planet keeps "land by the model" as a choice; kept planets and maps stay as they are (a new
version of the relief, to be claimed in `docs/streams/CLAIMS.md` when it is built).

**Tried in the trials and not kept**: heights split as square roots (fewer islands, smoother coasts); a sharp kind of land everywhere
(lowlands break into pools). **Not done**: anything in the app; rivers made to fit; the close layer; the sea floor's own look;
sizes and speed in the app (the trial code: a continent in 3 s, 1,240 km at 1 km in 9 s). **Waits for the user**: a yes to step 1.

### D4036. Land sculpted out of a simulated planet's sea has the colours of its climate (28 December 2026)

**Why.** Met while looking at the city lights, mended on the user's word ("yeah ok go ahead"): an island sculpted far from any shore
of a simulated planet was sea-blue in the look from space, on the map and on the globe. The picture of the land's colours held the
sea's blue wherever no land was near. (Quick planets' colours are worked out from the sculpted land: right already.)

**What** (`src/planet/life/raised.ts`, the `cover` stage's version 4, Planet Studio's file). The climate is known over the sea too, so
each cell of sea is asked what it would be as low land, by the rules the planet's own land goes by (kinds of land, the Earth's
measured colours, the star's light on its plants, none where nothing grows); the picture has that colour where no land is near. The
map and the globe draw the sea by its depth, never by this picture, so only ground is changed: islands sculpted, a floor the sea has
left, straits narrower than a cell. At every moment of the history, and in exports, which take the same picture.

**Where the land is made in detail** (`climateAtSea` in `detail/relief-map.ts`) the sea carried the nearest land's colour (D291), so an
island far out was a patchwork of the colours of whichever coasts lay nearest, with hard edges. Within 20 km of a shore it still does; from
160 km out it has the colour above; between them one runs into the other. Done last, on the finished pictures (the whole one and
close-ups), so that nothing of the land follows from it.

**Measured**, four planets: of some 119,000 to 219,000 dots of land 15 to 25 changed, on the frozen one 162 (all in straits); where
the sea is frozen is the same to the byte. In detail, one planet in the app: 4 of 732,000 dots of the screen changed outside the
islands. It adds about 0.1 s to a close-up with sea in it (made once the map rests), 1 s to the making of the whole picture.

**Seen**: `docs/research/map-studio/sculpted-islands/`; on the globe (the land not in detail); 100 million years ago; in the satellite
colours (right before too, from the climate everywhere).

**Not done**: planets of the first calculation (old ones; every new planet is of the second). The colour is that of low land: a high
mountain sculpted there has no snow of its own in the look from space. Close in, sculpted ground has no fine pattern: plainer than the
land beside it, as before.

**Tested**: `test/planet-map.test.ts` (far out at sea the colour of the planet's own land in that belt, no blue; frozen seas),
`test/planet-relief-map.test.ts` (the land and the alpha as they were, no hard edge, across the seam too). What
`test/planet-closeup-map.test.ts` expected of the sea was changed knowingly: the coast's exact colour by the shore, no longer 29 km out.
The whole suite: 2,930 of 2,931, the one being that test before its change.

### D4035. The globe shows a planet's land as the user shaped it (28 December 2026)

**Why.** Met while building the lights, then proved in the app: an island sculpted into the sea was on the flat map and in
the terrain view, and not on the globe as photographed: it drew the planet as it was made, without the user's sculpting and
painted biomes. A city on such an island would have shone on black sea.

**What** (`groundOf`, `globe-planet.ts`, the Globe area's file; the user's word to work on the lights "with globe view aswell"
is the leave). The globe takes the ground by the same step as the map: sculpted at the date viewed, with the biomes painted on
it. The clouds stay those of the planet as made, so that a stroke of the brush does not change the weather. The towns of the
lights stand on that land too, and people live by the rivers the user drew.

**Seen**: `docs/research/map-studio/city-lights/7-sculpted.jpg`. A planet never sculpted is as it was, to its key.

**Also mended on the way**: the Cast's "Cities and others" went on dimming the cities by the map open before when another map was
opened at the same date (`Lists.tsx`, shared, one word: the list's own mark now names the map).

**Tested**: a step of `e2e/city-lights.e2e.ts` (sculpted: the globe is made anew; Undo: as it was).

### D4034. City lights: the tool, on the globe (28 December 2026)

**Why.** The user (28 December): "there should be city lights during night time on globe view [...] it will be way to hard to
manually pinpoint but also very bad to just procedurally generate city lights all over the place because there will have to be
cities the user has made [...] Maybe a brush that allows us to show population/economic stuff [...] So think of some ways". And:
"this is very much just a very small feature [...] But it is infact something that the user can easily access if they didn't
even know they can add city lights to their map."

**The ways weighed.** One thing is kept, where people live and how many; each way says it differently:

| Way | For whom | Built |
|---|---|---|
| The user's own cities shine by themselves, as bright as they are large, at the date shown | everyone: nothing to do | yes, on from the start |
| "Towns around" them, none to very many | who has a few cities and wants the land between them lived in | yes, a slider |
| A brush of people: a few villages to city by city | a whole land in a few strokes | yes |
| One by one: a light at a click, with its size | who wants each by hand | yes |
| Rub out: it stays dark there | an empty land, a mistake | yes |
| A whole country at a click; "economy" beside people | the brush does the first in a stroke; the second is a second thing to paint for the same lights | no |

What each does to the same land: `docs/research/map-studio/city-lights/1-the-ways.jpg`; the tool: `2-the-tool.jpg`.

**What.** On the globe of a planet of the user's own that has ground, a button **City lights** beside "Globe look…"; also in the
Map menu, in Find, and "Night side" in "Go to". It opens a sheet (`GlobeLights.tsx`) and turns the globe to night: a look under a
lamp gives way to Photo for the while; with no light before the camera the planet is turned to the greatest; the land is faintly
seen while a tool is in hand. Closed again, hour and look are as before if nothing was changed. From the whole solar system it
flies to the planet first. No tool is in hand at first, so a drag turns the globe; with one, the left button is the tool's
(right-drag turns, the wheel comes closer, Esc puts it down, [ and ] change its size). A stroke is seen as it is made, and is one
step of Undo, as is a slider or the colour once let go. **On the flat map nothing shows and nothing is drawn anew.** Settings:
towns around, brightness, colour, and "Land at night" (dark to a full moon's).

**Not on**: maps of the real Earth (its night is NASA's photograph), gas giants.

**Kept planets**: one with cities on it shows their lights from now on; its map is as it was. One without any is as before.

**Tested**: `e2e/city-lights.e2e.ts` (five steps); by hand in an own solar system, on a bare moon, a gas giant, a simulated planet,
and an Earth map after a planet with green lights (its own warm lights, no green dot).

### D4033. City lights: how they are drawn (28 December 2026)

**Why.** "Make sure it looks absolutely beautiful." The Earth's lights come from a photograph, 5 km to a dot, soft close in. An
invented planet has none, and a picture made of its lights would be as soft.

**What** (`src/globe3d/towns.ts`). Each town is drawn by itself: from afar a point of light, close by its streets, main roads and
suburbs, a white heart and amber edges; between towns the roads that join them. How brightly each shines follows from a picture
of how many people live round it, which the card reads for each town: while the user paints only that picture changes, and
every town follows at once. They are drawn before the scene, into the picture of the stars, which the scene reads for the ground
where it reads it for the sky: its programs need no picture more (16 at most, D437). Clouds dim them, the dusk's band takes them
in slowly, and they are seen aslant at the rim, as the Earth's are. The land is faintly seen round them, blue as by moonlight.

**Measured.** Direct3D's own compiler takes every program: the towns' 766 steps, the planet's scene 2,939 (2,904 before); also
the programs that place the towns (324) and the roads (285). A great city whose middle has left the picture still shows its other
half (seen in the test browser). **Not
measured: the speed on a real graphics card** (the test browser draws by software). By count the lights are small beside the
scene; if they should cost too much, the tiles where nobody lives can be left out.

**Weighed, not built**: one picture of all the lights laid on the globe, as the Earth's (soft close in, and made anew at every
stroke). **Tried and mended**: a single stroke looked like a caterpillar with a sharp edge (people now thin out well past the
brush's ring, and fewer places shine where few live); a light set by hand was hardly seen from far out (it is never less than a
dot); standing on the ground, roads along the horizon were thick bent bars (what is seen flat is now squeezed as the ground is:
thin lines there, `8-on-the-ground.jpg`).

**Seen** at 1,916 × 1,118, `docs/research/map-studio/city-lights/`: whole, a region, near (`3-` to `5-`), and beside NASA's Earth at
night from the same heights, aslant and at dusk (`6-beside-the-earth.jpg`).

### D4032. City lights: where people live (28 December 2026)

**Why.** Lights strewn by lot look strewn. On the Earth they show where people live: coasts, river mouths, rivers, plains; few high
up, hardly any in deserts, none on ice.

**What.** Kept with the map: whether its cities shine, how many towns stand around them, the brush's strokes with how many people
each says, single lights, the colour, the land's faint light (`src/domain/city-lights.ts`; in the map's settings beside its look
on the globe; no new file format). Which spots of the land shine is worked out from the land and not
kept (`src/terrain/settle.ts`): places for towns every 320, 160, 80, 40 and 20 km, each moved to the best ground near it, each with
its share of the people round it, and the roads between them. The same land gives the same towns always; more people painted, and
towns grow and villages appear at those places.

**Measured.** An Earth-sized land: 513,000 places and 161,500 roads in 2.6 s, off the page, once for a planet. The brush says
people in the Earth's own range (Europe's plains to a great city's).

**Tested**: `test/city-lights.test.ts` (kept, one step each, no map drawn anew; painted, rubbed out; the same towns for the same
land, none on water or ice, more by coasts and rivers).

### D4031. The small pictures of planets and of the Earth's past come (25 December 2026)

**Why.** Tried in the app, in a project with a map of the Earth long ago and two simulated planets, each opened: 75 seconds
later the three places in the list of maps were still empty, also of the map in front
(`docs/research/map-studio/small-faults/2-looks.jpg`). Two causes, the first the greater: (1) a slow map's picture is drawn
only once its map has been open; asked for before that, it was struck off as one that cannot be drawn, and opening the map did
not ask again (quick planets' too); (2) a ground not there within three seconds was given up for good, but a quick planet's
(D1165).

**What** (`src/ui/map-pictures.tsx`, the General interface's, given to this mend). A picture of a slow map not open yet waits,
and is asked for as its map opens. The wait of three seconds stays, so that the others are not held up; a ground that comes
later is kept until its picture is drawn from it, so nothing is made or waited for twice. Still only maps that have been open:
a planet is not made for a small picture's sake.

**Seen after**, the same project: the Earth long ago after 2 s, the Earth's own map beside them after 3 s, the first planet
after 12 s, the second 10 s after its history was begun. Pictures kept from before stay until their project changes, as ever.

**Tested**: in the browser test's steps that make the two kinds of maps.

### D4030. Exports shaded near a planet's poles as its map on screen is (25 December 2026)

**Why.** Since D621 a planet's coasts near the poles are shaded by a rule of their own (else a row of black dots). The mark for
it was set where the map on screen asks for its heights, nowhere else. Seen in the app, the same still taken twice at 84° S
(`docs/research/map-studio/small-faults/2-looks.jpg`): of a quick planet not shown yet since the app opened, 107,529 of
518,400 pixels differ from the still taken after it was shown. And, not known before: a still, film, poster or small picture of
a **simulated** planet never had the mark, shown or not (its heights are made anew for each).

**What.** The frame itself marks a planet's heights as it takes them (`frameSetup`, `export-driver.ts`, one line): every export,
poster, small picture, and the map laid on the globe go through it. The Earth, now or long ago, is left as it was.

**Measured.** The same still before and after its map was shown: no pixel differs. Away from the poles nothing changed:
stills at 5° and 50° N the same to the last pixel in the app before and now, and of a whole map only what lies beyond 58°
north and south differs.

**Tested**: `test/planet-pole-shading.test.ts`. **Not mended, and not asked**: a planet whose land has been shaped by hand has
the dots still, on screen as in exports alike (the shaped heights are a copy without the mark).

### D4029. A quick planet says that it is being made (25 December 2026)

**Why.** Seen in the app: for the 3 to 5 seconds a new quick planet's heights take, its map is plain sea and nothing tells
that land will come (`docs/research/map-studio/small-faults/2-looks.jpg`). How far along it was had been counted since D97,
and shown nowhere.

**What.** One line beside the map's scale, where a simulated planet's history and the Earth's finer heights tell theirs:
"Making the planet's land… 45%"; gone when the land is there. Also when its settings are changed ("Change this planet's
land"). Each planet's own count, so two made at once do not mix (`planetMaking`, store.ts).

**Tested**: `test/planet-making.test.ts`, and in the browser test's step that makes one.

### D4028. A quick Ice planet is ice, a Volcanic one red, seen from space (25 December 2026)

**Why.** Seen in the app. An Ice planet's land in "Satellite", in the satellite colours and on the globe as photographed was
white only beyond some 30° from the equator, with a straight edge; the band between was tundra and forest, dark grey-green on
the globe: its climate's numbers (24 °C colder than the Earth) leave 3 °C at the equator. A Volcanic planet's land had its
map's own dark brown (as dark as the Earth's forests), which the blue of the air turned grey. (D4024 had called the first no
fault of the colours; the user's map is ice, so it is.)

**What.** The two kinds have a ground of their own, seen from space (`landClimateOf`, `biomes.ts`), the same in both looks:
an Ice planet's land the ice of its own map; a Volcanic one's lava, dark low down, rusted red above, three times as light as
before (2.4 times on the globe). Seven tones of it tried in the app on the globe and the flat map: darker ones were mauve
under the clouds, more orange ones loud on the map. Their maps' own looks ("Ice", "Volcanic"), heights, rivers and weather
are untouched. The globe opens both as photographed now, like the other quick planets (`PHOTO_LATER` is empty).

**Kept planets.** A kept Ice or Volcanic planet shows this in these looks (colours are not kept, D341); every other kind has
the climate it had, so the same picture to the last byte (`test/planet-land-from-space.test.ts`; the Globe's sums in
`test/planet-pieces.test.ts` stand as they were). A look "by the climate models" (D169) is the models' own, as before.

**Seen**: `docs/research/map-studio/small-faults/2-looks.jpg`.

### D4027. Methane, oxygen and argon in the Planet Studio (25 December 2026)

**Why.** Seen in the app: step 4 has a slider for carbon dioxide alone, though the description has four gases, the climate
reckons with them and the globe draws what follows (a methane world's orange haze, D1069; ozone's blue twilight, D1065). Worse:
carbon dioxide raised past 78 % on an Earth-like planet ended in "The gases … add up to more than the whole air", and there
was no setting to mend it with.

**What.** Under carbon dioxide, in the same form (parts in a million, from almost none to nearly all): **Methane**, **Oxygen**,
**Argon**; their lowest place is none at all. A line under them says what the rest is ("The rest, 78 %, is nitrogen."). A gas
goes up only as far as the others leave room, and moves none of them; the line then says to lower one. Each has its short
explanation, and Undo and "What changed" name oxygen and argon too. `src/ui/planet-air.ts`; `src/planet/why.ts`.

**Kept planets.** No new field, no other physics. Tested (`test/planet-air-gases.test.ts`): each gas set to what it is, or
changed and set back, leaves every kind of world's description as it was to the last byte; 4,000 random changes never give
more than the whole air; without oxygen a thousand parts of methane make the haze, with it none.

**Seen** in the app: no oxygen and 1,000 parts of methane: 14 to 21 °C, and on the globe a ball of ochre haze like Titan
(`docs/research/map-studio/small-faults/1-stars-moons-air.jpg`).

### D4026. A moon that keeps one face to its planet (25 December 2026)

**Why.** Seen in the app: a moon's map turns once in 24 hours whatever its orbit, and the Planet Studio offered one face to
the star only. So its planet goes all the way round its sky (measured with the globe's own reckoning: 180 degrees either way).

**What.** For a map that is a moon of a solar system (one of the user's own, or a real moon it is linked to), step 2 has a
switch **Always one face to ⟨its planet⟩**. The software works out the month from the system (`periodDays`; the real moons'
own) and writes it as the day; the line under the switch says so ("Its day is its month: 27.5 days (658.8 hours).") and how far
the planet swings north and south with the tilt, which stays the user's. A moon that goes round backwards is turned
backwards too. Off: the day it had before. `src/ui/planet-moon.ts`.

**Nothing new is kept**: the switch is on where the day is the month, so the description has no new field and no kept map
changes. What follows: if the moon's orbit is changed in the system afterwards, its day stays as it was; the studio then
shows the switch off and the new month, one click away. A planet, and a map without a link, have no switch.

**Measured** (`test/planet-moon.test.ts`): switched on, the planet stays within 11 degrees of its place over 40 years on the
usual orbit, 5 on a near round one, 9 on a backward one; the sway is the orbit's stretch and the tilt, as the Moon's. Off
again the description is as it was, to the last byte.

**Seen** in the app: on, put to the map, the studio opened anew (still on), off, Undo's names
(`docs/research/map-studio/small-faults/1-stars-moons-air.jpg`). The globe does not draw a planet in its moon's sky yet
(the Globe's step 5): not seen there.

### D4025. A second star in the Planet Studio (25 December 2026)

**Why.** Seen in the app: step 1 has settings for one star, though a planet's description holds two (D152), its climate
reckons with both and the globe draws both (D1120). The user could not have one.

**What.** In step 1, **+ Second star**. It stands in a box of its own with a × that takes it away, and has what the first
has: how heavy it is, its light and its surface temperature by hand. And where it stands, which the description asks:
close (the planet goes round both) or far (round the first), then how far off. It starts close and half as heavy as the
first: what the description itself fills in for a missing one. With two stars the first one's settings say "first star", the
orbit's drawing has both, and "Why it looks like this", "What changed", Undo's steps and the Star line under More name
both. With one star every word is as it was.
A far star cannot be set nearer than the planet's orbit can bear, by the same rule the globe places it (`besideReach`); if
the planet is moved out afterwards, a line says how far it would have to be. `src/ui/planet-stars.ts`; the words in
`src/planet/why.ts`.

**No third star**: the description holds one or two ("One star or two."). Three suns stand over a planet that is linked
to a solar system of the user's own with three (D1120).

**Kept planets.** The description's form is the same, and nothing that makes a planet was touched. Tested: a second star
added and taken away leaves every kind of world's description as it was, to the last byte; one star says the words it said.

**Seen** in the app at 1,916 x 1,118: added, far, near, typed, undone, redone, taken away; the planet made into a map, and
on the globe: "Light here, two suns: 0.67 and 0.36 × the Earth's sunlight", both over the horizon
(`docs/research/map-studio/small-faults/1-stars-moons-air.jpg`).

### D4024. Satellite colours: the small faults looked at and left, each with its reason (24 December 2026)

Ten lines each at most; pictures in `docs/research/map-studio/satellite-colours/pictures/small-faults/`.

- **A planet's frozen sea ends along a straight line: left.** Measured on planet 11 (`frozen-sea-three-ways.jpg`): along
  a latitude the share of the year its sea lies frozen differs by 0.07 at most, two degrees of latitude; the edge lies at
  68 to 70 degrees, and the engine's currents have faded by 65. Drawn three ways from that share (the hard line; soft
  bands 0.2 to 0.62 and 0.15 to 0.7): softer, one southern bay half iced, the line as straight. The planet has nothing
  to bend it. What would: sea temperatures that follow the currents to the pole, and the wind over the ice (the
  temperature model, dropped knowingly).
- **Rows of small black dots on a dry world's land in detail: left.** They are small volcanoes in the land itself, in
  the app's own look too (pale bumps there). These colours draw steep bare ground darker, as measured on the Earth
  (D4015), so each cone's shaded side is near black from afar. The land's shape (the page's point 7).
- **A quick frozen world bare within 30 degrees of its equator: left, not a fault of the colours.** Its own settings
  say so: "ice far from the poles", the Ice caps slider at 0.85 puts the ice from 30.5 degrees on, and its equator is
  at 4 to minus 3 degrees: tundra, and green in the wet lowlands. Its own look is white all over only because that
  palette tints by height. White here would overrule the slider (`quick-ice-world.jpg`).
- **A dry world opens in grey, then turns to sand: left.** A nearer foretaste needs a palette of its own in the
  Earth area's `look.ts` (D4019 tried the desert's: white continents).
- **The app's own look's brown pole (D4017's "Left"): not built.** Not a colour alone: the kind of land ("bare")
  is the biomes stage's, and that stage is part of a kept planet's foundation, so a kept planet would keep its brown
  pole from afar whatever the law says. The mend that follows D341 lies in two places that are made anew: the palette
  stage (its version, to claim) and the ground at 5 km (`kindOf`'s colour for ground the dry-snow rule made bare, white
  where the whole planet's fall is 40 mm or more, as D4017). A step of its own in the planet's stages, with a pinned
  history to prove land and water the same. Not tried here.
- **A planet of the first calculation given no water**: looked at once in the app. One flat white sheet in both
  looks, no land to see. The calculation's own (no new planet is of the first calculation); for the control room.

### D4023. Quick worlds without water have no rivers of their own (24 December 2026)

**Why.** A quick barren moon and a quick gas giant had blue rivers on their flat maps, in every look: the rivers follow
from the heights alone, whatever the world is.

**What** (`runsRivers`, `src/terrain/river-cache.ts`; tested). A quick planet whose climate is `barren` (the moon, the
gas giant, the volcanic world: `climateOf`) has no rivers of its own: on the map, in exports and posters, and none to
follow with the smart tools. Rivers the user draws stay, and can be followed. Other areas' files, two lines each:
`src/ui/components/MapView.tsx`, `src/presentation/export-driver.ts`.

**Seen** in the app, before and now (`quick-worlds-no-rivers.jpg`): the moon and the gas giant without them; a quick
ice world's six pictures (map, own look, satellite colours; far and near) the same to the last point.

**Found, not mended**: a quick moon's plain map view is one green sheet (the map view's land colour).

### D4022. Satellite colours: a planet's own rock where its own look knows the ground by it (24 December 2026)

**Why.** Two of the page's points. A world whose seas boiled away was sand and grey-brown by warmth and height alone:
its old sea floors did not stand out dark from its old continents, as in the app's own look. And a world baked on one
side only had sand there, where its own look has scorched rock (a world baked all over keeps its own look: D4016).

**What.** Both are the planet's own law (D259, `src/planet/life/kind.ts`), read from what its calculation left:

- **The crust's tone** on a world without seas: bare ground 0.76 as light on an ocean's floor (dark basalt), 0.9 on an
  island arc, 1.08 on a continent: the own look's numbers (`CRUST_TONE`; a test holds them to `kindOf`). Laid on after
  the band of lightness, which would press it to half.
- **Ground scorched dry**: where the warmest month is 100 degrees or more the ground is the rock's own colour by its
  heat (`rockColour`), toned by its crust. Soft over ten degrees either way of 100: by eye, no measure of it.

`src/ui/mapcolour-source.ts` reads both into the climate's picture (`tone`, `baked`); `src/terrain/mapcolour-climate.ts`
lays them on the bare ground's colours (close in, the land in detail) and `src/terrain/mapcolour-planet.ts` on the far
picture, under the snow (today's; an earlier moment of its history is as before). The far picture asks for the
climate's picture only where there can be any: no seas, or a year's mean of 40 degrees somewhere.

**Held the same.** A world with seas and no month that hot has neither: its numbers are the same to the last one
(test). In the app, before and now, point for point: planet 11's nine places and the Earth's ten (the Earth from afar
on a second run: the first was caught while still loading, 0.2 % of its points off by 10 of 255 at most), a quick ice
world's six; the own look of every world pictured. The other colour choices were not photographed: no line of theirs
changed.

**Seen** in the app (`dry-world-sea-floors.jpg`, `baked-on-one-side.jpg`): the dry world at 0.8 of the Earth's
distance, far and near, with its land in detail; two worlds lit on one side at 0.1 and 0.085, from afar.

**Known.** The edge between floor and continent is as wide as the foundation's cells (some 200 km), soft close in.
Scorching goes by the foundation's ground, not by each fine cell's height. A world lit on one side with seas and life
was not looked at: none of the kinds offered is that hot.

### D4021. A planet's snow: the Earth's measure of what coarse cells hide, built and not kept (24 December 2026)

**Why.** A planet's snow is a flat white sheet beside the Tian Shan's and Everest's. The idea: its cells of 5 km and
600 m hide the walls that shed snow and shade it; scale the rule by cell size, as measured on the Earth.

**Measured** (`kit/snow_hidden.py`: the Earth's heights at 120 m over twelve high regions, thinned to 300 m to 10 km).
What coarse cells hide goes by how rugged they are among themselves: at 5 km, rugged 4.5 degrees, 21 % of the ground
sheds snow; at 2.2 degrees 2 %; under 2 next to none. Planet 11 above its snow line: rugged 1.9 degrees at 5 km (65 %
under 2), and at 600 m its slopes are 3.3 degrees where the Earth's ranges have 15 to 25.

**Try 1: the measured rule, built** (`kit/not-kept-hidden-walls.patch`). In the range's picture 1.1 % of the points
moved by more than 10 of 255, the white's share 1.91 % before and after. Not kept: nothing to see.

**Try 2: the shade through the white, weighed in the app beside the Earth's own ice on smooth ground**
(`snow-beside-the-earth.jpg`, last row): Vatnajokull is a flat white sheet with next to nothing inside, the
Purogangri ice cap a white patch with a ragged edge. Shading the cells cannot see dims white to 0.93 to 1.0: nothing.

**So.** By the Earth's own measure a planet's snow ground hides nothing: it is smooth, and on smooth ground the
Earth's ice is a flat sheet too. The Tian Shan's look needs ridges that ice has cut, which the engine lacks (D327,
D329, dropped knowingly). The Earth stays the same to the last number: nothing of the rule changed.

**An idea with a cause, not built**: ice that flows. A planet's snow sits on its ridges with bare valleys between; on
the Earth's ranges the ice lies in the valleys. Snow routed downhill over the heights would give tongues. A step of
its own: it cannot be worked out cell by cell.

### D4020. The land in detail: its line counts on through the colours, and goes when they are there (23 December 2026)

**Why.** Found while looking at D4019. After any planet's land in detail was made, "Colouring the land in detail… 85 %, less
than a minute left" stayed under the map and in the status bar until the app was opened again; each further planet left
another. The colours were there. Since D502 (18 December), so in `main` (D660) too.

**The cause.** One job counts the land and its colours. The one whose colours were awaited was found again by its settings'
object, and `simOf` reads that anew at every call. And the map's drawing starts the colours a moment before the job waits
for them, so the bar had no job to move: a comparison put right would not have helped it.

**What** (`src/ui/relief-colouring.ts`, new; `src/ui/store.ts`). The jobs that wait for colours are kept by the relief's
key, each its own, and looked up at every step. A project closed takes them along, unsaid: they have no Stop, and would
have stood in the next project's bar with a note that leads nowhere. "Land of … ready" offers "Go to it" only where its map
is not in view. Other areas' files: `src/ui/store.ts` (the interface area's D502), these lines alone.

**Tested**: `test/relief-colouring.test.ts`, with the planet read afresh from its map at each step, as the app does.

**Seen** in the app, before and now (`docs/research/map-studio/land-in-detail/`: `sheet-land-line.jpg`, and `lands.e2e.ts`,
which tries it all again): one planet; two, the second waiting; another map and another project opened while the colours are
made, then back; stopped; a land and colours that fail; made finer meanwhile. Before, every one left its line, eight at
last, in the next project too. Now none: the bar runs on from 86 to 99 % and goes.

### D4019. Satellite colours: a planet whose seas have boiled away is coloured as the dry world it is (23 December 2026)

**Why.** The Globe area's note, by the control room. `ownRock` (D4016) and `tintsMeanwhile` (D4018) read the model's first
balance, which leaves the seas in place whatever the heat. An Earth-like planet at 0.6, 0.7, 0.8, 0.9 of the Earth's distance
is dry and at 61, 37, 17, 0 °C; there it came out at 1,729 to 1,362. So it counted as rock baked dry: no satellite colours,
and red-hot tints as it opened.

**What** (`src/ui/mapcolour-source.ts`; tested). Both rules read the planet as it is now: `asItIsNow` (D1017), moved beside
the laws it reads (`src/planet/model/physics.ts`); the Globe area's `src/ui/globe-paint.ts` hands it on as before. Looking
showed two things more:

- **Baked rock from 70 °C where no sea stands** (100, as before, where one does). By the planet's own law ground is
  scorched from 100 °C in its warmest month (D259), and dry land swings some 30 °C over the year. At 0.5 (93 °C) that is
  92 % of the ground: with the plain mend that world went from dark rock to sand.
- **Without seas nothing grows**, whatever plants its settings have (its climate has no rain at all): such a world opens
  in grey, as the airless ones do, and not in an Earth's greens.

**Measured.** 16,320 settings, before and now: where seas stand no world's colours change; airless ones no longer open
green. 212 dry worlds get the satellite colours. Worlds given no water, at 70 to 100 °C, now keep their rock too.

**Seen** in the app, before and now: five dry worlds as they open and coloured, far and near, 0.8 with its land in detail
too (`pictures/planets-2/sheet-dry-worlds.jpg`). Sand where it is warm, grey-brown where it is cold. Lava, scorched,
airless, frozen, desert, hothouse and the Earth-like kind, in both looks, opening and coloured: 28 pictures the same to the
last point. On the globe the world at 0.8 turns from rock to sand with its map; at 0.5, where the globe asks the same rule
(`bareGround`), hardly a difference shows (10 of 255 at most).

**Tried, not kept**: the desert's tints for the opening. A dry world's heights count from its deepest floor, so its old
continents came out white as snow.

**Left**: on the area's page, for the main session.

### D4018. A look on its way: the map keeps the one it had (22 December 2026)

**Why.** Seen while looking at D4017. On choosing the satellite colours the map fell back to its heights' tints: 1.3 s on
the Earth, 1.8 to 2.7 s on a planet (here, without a graphics card). And a planet opened shows those tints until its
colours are worked out, 4 to 7 s here: green lowlands on a dead world at −61 °C too, in the app's own look as well.

**What.** `coverMeanwhile` (`src/ui/store.ts`): while the look chosen is made, the flat map shows the other of the two
looks from space, where that is made already; nothing is started for it. Not the globe: it would make its pictures twice.
`tintsMeanwhile` (`src/ui/mapcolour-source.ts`): a simulated world with nothing green on it is tinted meanwhile by the
app's own palettes for such worlds (frozen over: ice; baked dry: volcanic; dead: desert with seas, moon without). A test
goes over all the app's kinds of worlds. Other areas' files: `src/ui/store.ts`, `src/ui/components/MapView.tsx`.

**Seen** in the app, every drawing noted: between the two looks none without either any more, on the Earth and on a
planet; the dead world opens grey, the frozen one white (`pictures/planets-2/sheet-opening.jpg`).

**Left.** The wait itself: a planet's climate is worked out again at each opening. An Earth-like one opens in the tints.

### D4017. Satellite colours: a pole that never thaws is white on a world with open sea (22 December 2026)

**Why.** The control room (D12003): planet 11's pole was bare brown inside a white ring. D4015's thinning did it (no snow
under 5 mm a year, all of it from 15): 3 to 9 mm fall there, 28 °C below freezing, 5 below in the warmest month.

**Measured.** The Earth's own land under the planets' climate gets under 15 mm on 62 % of the ground that never thaws,
and the real one is white there: the thinning was wrong on every world with open sea. The worlds it was made for have none.
The whole planet's fall in a year tells them apart: 0 mm (Mars-like), 7 (frozen over, six seeds: 6.7 to 7.4), 45 to 68 on
worlds lit on one side alone (six seeds), 760 and more on the others.

**What** (`wetAir`, `src/terrain/mapcolour.ts`). The thinning holds where the whole planet's fall is under 10 mm and is
gone from 40 up: close in, from afar and in the history alike. A test has planet 11's own numbers.

**Seen** in the app, before and now (`pictures/planets-2/sheet-pole.jpg`): both planets' poles white; the rest of their
land, the frozen, the Mars-like and the one-sided world the same to the last point.

**Left.** The app's own look has the same brown pole (seen): by the planet's own law ground with under 5 mm a year is bare
(D261, `src/planet/life/kind.ts`). The same mend would fit there, but it is a planet's stage and its version: for the
Planets area.

### D4016. Satellite colours: a world of bare rock keeps its own (22 December 2026)

**Why.** The Globe area's note: in these colours a lava world was "a pale desert with nothing molten". So were the
airless, the scorched and the hothouse world: four of the fifteen kinds the app offers, coloured as if a climate had made
soil on them.

**What** (`ownRock`, `src/ui/mapcolour-source.ts`). Where there is too little air for liquid water (D261) or the rock is
baked dry (from 100 °C, D259) the planet keeps its own rock's colours in this choice too, as a quick planet without life
does: on the map, close in, on the globe, in films and posters. Read from the planet's settings; a test names the four.
Other areas' files, a line beside the related ones each: `src/ui/store.ts` (`coverOf`), `src/ui/components/MapView.tsx`,
`src/presentation/export-driver.ts`.

**Seen** in the app, the four from afar, before and now: `pictures/planets-2/sheet-bare-rock.jpg`.

**Left.** The cold world with hardly any air (Mars's) lies just above the line and has the climate's grey ground. A
planet baked on one side only has sand there, where the app's own look has dark rock.

### D4015. Satellite colours on a planet: its snow and deserts beside the Earth's (22 December 2026)

**Why.** Beside the Earth's pictures a planet still showed (the main session's look): snow on smooth high deserts as
white ovals with a halo; dry land one sand colour; little between desert and forest; snow nearly unshaded.

**What** (`src/terrain/mapcolour*.ts`, `src/ui/mapcolour-source.ts`; a simulated planet's only: the Earth's rule gives
the same 9.6 million numbers as before). The marks came from the Earth: its picture in this look read by slope, warmth
and rain, and the planets' rule run over its land (`kit/planet-bench.ts`).
- **The snow line** counts the snow that dry air takes back unmelted, and the snow high ranges catch beyond the land
  they stand in; smooth high ground catches less. Set on real mountains (a test: Tibet, Peru, the Khumbu, the Alps
  within 350 m). Polar land whose warmest month stays below freezing keeps its snow: it was bare beside a white sea.
  Thin under 15 mm of fall a year, none under 5 (the planet's own amount, D261; D4017: only on worlds without open sea).
- **The snow's edge** is a line on the heights, as sharp as the cells; in a dry land lower in hollows, higher on
  ridges (wind) and thin at first. No halo: rock and meadow by height only where plants grow below.
- **Its shapes**: a soft shadow in the hollows, as the Earth's richer relief has (D359) and a planet's drawing not.
- **Bare ground** by its causes: pale where flat, darker the steeper, grey in the cold, redder and darker where the
  first shrubs grow. **The belts**: woods begin at more rain, the cool steppe is thinner grown.
- **Quicker**: a planet's 21 history pictures, coloured on the page for each small picture of its map, took 0.4 s each;
  now 0.04 s, from a table of the rule, one step of 255 off at most (a test). A quick planet's: 0.8 s, 2 before.

**Measured** (bare land's lowest and highest tenth; the belt from bare ground to closed forest, its middle width):

| | Lightness | Redness | Yellowness | The belt |
|---|---|---|---|---|
| The Earth's own | 44 to 59 | 3 to 11 | 18 to 26 | 999 km |
| Planet 11, before and now | 57 to 62; 47 to 58 | 4 to 5; 3 to 7 | 25 to 27; 15 to 25 | 607; 780 km |
| Planet 23, before and now | 59 to 62; 48 to 58 | 4 to 5; 4 to 7 | 26 to 27; 18 to 24 | 607; 823 km |

**Seen** in the app at the user's size (`pictures/planets-2/`: full size, before and now, `sheet-beside-the-earth`, and on
the globe, `sheet-globe`): no white ovals, no halos; the caps that stay end raggedly along the ground; wet ranges keep
their snow; the poles are white where snow falls; deserts have rocky uplands, pale basins, redder rims.

**Tried and not kept.** All the loss and no catch: no snow on a dry planet's highest ground. As strong a wind in a wet
land: bare crests (a test). "Redder in the hot core": the Earth's hot cores are its palest ground, the red lies at their
edges.

**Left.** Australia's strong reds (old weathered ground, unknown to the engine). It rains far too little on the engine's
high ranges: less snow than the Himalaya's, smoother on gentler slopes. Another area's file: `test/flat-linked.test.ts`
waits for a helper's words, not its empty file (a busy machine's false alarm).

### D4014. Satellite colours: the last proofs; a planet's large posters close in mended (22 December 2026)

**Why.** Five things photographed in the app, not reasoned, before the work is called done.

**Every other colour choice.** The app as it was before the satellite colours (42a7adbc) and the app of now, the same
settled views at the user's map size, compared point for point (`kit/compare.py`):

| | Pictures | The same to the last point | The others |
|---|---|---|---|
| The Earth: 10 choices, the world, the Himalaya, the Alps close in | 30 | 11 | the Himalaya: 1 point of 2.1 million by 1 step of 255; the world: 13 to 28 points by at most 3 |
| A planet made and **kept by the old app**, opened in the new: 8 choices, the world, a range, close in | 24 | 17 | the world: 14 to 18 points by at most 5 |

**The few points are not this work's.** The atlas look's world picture by the old app, by D4003's and by D4009's:
not one point differs; the difference first shows in 45929adf, where another area's work was taken in. (The
Himalaya's one point was not looked into.) Pictures, before and now: `pictures/proofs/sheet-1-…`, `sheet-2-…`.

**An export.** A poster of planet 11 in the satellite colours, A4 at 300 dots an inch (3,508 × 2,480 points):
`pictures/proofs/full-1-poster-300-dots.jpg` (made smaller; its snow and deserts as before D4015).

**A fault found on the way and mended (`src/planet/detail/closeup.ts`).** That poster first failed ("a close-up's level
above is missing a tile"), in the old app too and in its own colours: a planet close in keeps its last 300 pieces of
land in memory, and this poster needs 356 at once. The close-up now holds the pieces it needs until the next level is
made of them, then lets them go; the heights are the same (`test/planet-closeup.test.ts`, one more: a store of 3
pieces gives the same heights as one that keeps all).

**No internet.** `pictures/proofs/sheet-3-offline.jpg`: the world, the Alps at 150 km and close in with the network
off: the new choice works from what the app ships; close in it is softer, since the finest heights come from the net.

**Time until the picture rests** (this slow test machine, one choice a run, two runs each; beside the
planet's runs light work at the lowest priority):

| | The first choice | Satellite colours |
|---|---|---|
| The Earth: the Himalaya | 19.1 and 17.9 s | 28.1 and 30.7 s |
| The Earth: the Alps close in | 18.1 and 18.7 s | 30.2 and 30.3 s |
| Planet 11: a range at 5 km | 101.6 and 102.7 s | 116.5 and 121.9 s |
| Planet 11: close in | 38.8 and 39.2 s | 53.2 and 52.3 s |

Some 10 to 20 s more here; the relief shows first, the colours come last and fade in (D4011). **A guess, not
checked**: a second or two on the user's computer, where the graphics card draws what the processor draws here.

### D4013. Satellite colours on the Earth: the woods' patches keep their shapes; finer open land not kept (22 December 2026)

**Why.** Alaska's lowlands at 50 km were soft green blobs on olive (D4008 left it: "needs the open kinds at 2.4 km").

**The kit first.** By its documented commands the Earth's data came out again the same to the last point (64 tiles),
in 19 minutes with the downloads (the kit's `README.md`: `pyshp` was missing from its needs).

**Tried and not kept: the open land's colour at 2.4 km** (its seven kinds from the land cover's 2 km cells, coloured
by the app's rule, 32 more tiles of 1.3 to 3 MB, the app reading them). Measured in the data before any look: the
finer colour differs from the 4.9 km one made finer by under 1 step of 255 on average (Alaska 0.8, Siberia 1.0, the
Amazon 0.6, Europe 2.4; 95 of 100 cells under 2 to 6 steps). Nothing to see: the open land's colour comes from the
plants' density and the ground's tone (4 km data), hardly from its kinds. D4008's guess was wrong: the blobs are
the woods. Taken out again (not seen in the app: the data alone says it).

**What is kept (second try): the woods' share with less blur.** `pack_woods.py` blurred the land cover's forest
cells (2 km) by 1.3 cells before sampling them at 2.4 km; now by 0.7. The 32 woods tiles made again (2.6 MB before,
4.0 MB now); no change to the app's code, to the far picture or to the other tiles.

**Seen** (`pictures/finish-earth-3/sheet-3-woods-…`, `sheet-4-woods-…`, `full-rondonia.jpg`): woods' patches have
outlines with lobes and bays where they were round soft blobs: west Siberia's taiga edge and Rondônia's clearings
gain most; southern Germany and the Alps a little more small woods (2.7 and 5.6 % of points changed by more than 6
steps). **Alaska's lowlands at 50 km are only a little better**: a few more shapes, still soft. Single forest cells
show as small round dots (the Yukon's banks). What is left needs the land cover at 1 km or 500 m (NASA GIBS has it
at level 6 and 7: some 3,200 tiles for the world at 1 km, the woods' share then at 1.2 km, some 8 MB, and the app's
finer cells four to a side in `mapcolour-tiles.ts`): not built, a guess that it would be worth it.

**A lesson for the kit.** The build copies `data/` into `dist/ui/data`: after a change of data build again before
photographing (a first round here photographed the old data).

### D4012. Satellite colours on the Earth: the ice's white ends along the heights (22 December 2026)

**Why.** In the Karakoram and east of it the snow ended against bare rock along soft straight smears, and soft
white blobs lay on the plateau (`finish-earth-2/sheet-2`). The cause was not the snow line (it changes by 2 m a
kilometre there) but the white under it where the data has lasting ice: it was the ice's share times a band of
height, so its edge was the data's 4.9 km cell, blurred.

**What** (first try, kept; `gridColourer`'s Earth branch in `mapcolour-close.ts`, one line): the ice's share now
lowers the height from which the ground is white (by up to 475 m under the snow line where a cell is all ice, as
before there), in place of thinning the white. The white ends along a height, so along the ground's own shape.

**Seen** (`pictures/finish-earth-3/sheet-1-karakoram-before-after.jpg`, `full-karakoram.jpg`, `sheet-2-…`): the
smears and the soft blobs are gone; the plateau's small ice caps have firm edges that follow their hills. Everest's
north side has rock between its snow where smears lay. The Aletsch, Monte Rosa close in, Patagonia's ice field
and Denali: a little crisper, 0.5 to 4 % of the picture's points changed. A low glacier tongue in a cell that is
only part ice is no longer half white: it is white where it lies above the lowered height, else rock.
`test/mapcolour-close.test.ts` (one more). The far picture and the data are untouched.

### D4011. Satellite colours: the close-in colours come in over a moment (22 December 2026)

**Why.** Close in, a finer grid's own colours were ready a second or two after the map rested and replaced the far
picture's colours on it in one frame: a pop.

**What.**
- **The drawing** (the Earth area's `src/render-engine/terrain-gl.ts`, the smallest change found): a new uniform
  `u_colourFade`, one share for each of the three nested grids; `nestColour` mixes the whole picture's colour (and
  its frozen sea) to the grid's own by that share; `TerrainNest.colourFades`. Not given, the share is 1 and the
  routine takes its old path: every other colour choice draws as before. No new picture for the program (D437).
- **`src/ui/mapcolour-fade.ts`** (this area's): remembers the grids drawn without colours; when colours appear on
  one of them its share runs from 0 to 1 in 0.45 s (eased). A grid first seen with its colours shows them at once:
  going back to a place already coloured does not fade again, and posters and exports never fade.
- **Shared `src/ui/components/MapView.tsx`**, beside D4004's and D4009's lines (the Earth's branch and the
  planet's): the shares handed to the drawing, added to the picture's key, and the map drawn again at each frame
  while colours come in, as it already is while finer land fades in.

**Seen.** In the page, with the fade slowed for the test (`__mapmakerColoursInMs`), the map's key ran
`own:0`, `own:1|in:1`, 5, 10, 18 … 63, 64, `own:1` on the Earth (the Alps at 150 km) and on planet 11; photographs
on the way: `pictures/planets/fade-strip-earth.jpg` (before, a fifth in, more than half in, all in; the grey
square in the first three is a height tile still on its way). `test/mapcolour-fade.test.ts`.

**Said plainly.** The test browser draws by the processor, a frame of the terrain taking over a second: at true speed
only a frame or two fall inside the 0.45 s there, so that the blend is smooth on a graphics card is reasoned from
the slowed run, not seen. **Not faded**: an invented planet's whole picture from its detailed land, which replaces
the climate's picture once, some 5 s after the planet is opened (it is the cover itself: fading it needs a second
cover picture in the program, one of D437's sixteen).

### D4010. Satellite colours on the globe (22 December 2026)

**Why.** D4005 left the globe showing an invented planet in its present satellite colours whatever the map's choice.

**What.** One line in the Globe area's `src/ui/globe-planet.ts` (`inventedNow`): where the map's terrain view has the
satellite colours, the planet's picture for the globe is asked for in them (`coverOf`'s `own`), so the globe gets
D4009's picture of the whole planet from its detailed land. Nothing else of the globe is touched: no new picture
for its programs (D437's 16 stay as they were), no change to its drawing, so its speed is as before (reasoned, not
measured: the test browser draws by the processor).

**Seen** (`pictures/planets/globe-sheet-1-planet.jpg`, `globe-sheet-2-earth.jpg`, `globe-full-1` to `-3`;
`kit/globe-look.e2e.ts`), at the user's size:
- **The Earth, "Your map"**: already in the satellite colours before this (the globe draws the map as the flat view
  does): the far picture from afar, snow on the Himalaya closer. "Photo" stays NASA's photograph.
- **A planet, "Your map"**: in the satellite colours from afar, and closer with its relief, its snow and its woods.
- **A planet, "Photo"**: lit by the sun as before, its land in the satellite colours too (the planet has one
  picture for both of the globe's looks; a second for "Photo" alone would cost a wait at each change of look).

**Said plainly.** On the globe the planet's colours are the whole planet's picture (10 km cells), not the finer
close-in colours of the flat map. **A fault seen, the Globe area's, not mended**: opened on a planet's map after the
Earth's, the globe shows the Earth for a while (20 to 60 s in the test browser, less on a real card) before the
planet's picture is laid, with no notice; so too in the app before this work.

### D4009. Satellite colours: an invented planet's detailed land and close-ups by the Earth's close-in rule (22 December 2026)

**Why.** D4005 coloured a simulated planet from its climate at 40 km: no snow by height, no woods by slope.

**What.**
- **The planet's climate as a picture** (512 × 256; `mapcolour-source.ts`, `mapcolour-climate.ts`), read widely
  from its foundation: each month's warmth brought to sea level by the planet's own lapse rate, the year's rain,
  where ice lasts, the tone of its rock. Made once a planet, in slices.
- **Every cell of its detailed land** (the whole planet at 10 km, its relief at 5 km, its close-ups to 150 m) goes
  through the Earth's own routine (`gridColourer`): the cell's warmth is the sea level's less the lapse rate times
  its height; what grows comes from the far rule's kinds of land (a table by warmth and moisture, so near and far
  agree); the tree line is where the growing season's mean falls to 6.5 °C (Körner and Paulsen); the snow line is
  where a year's snow no longer melts, from the twelve months (`snowLineOf`: a month's fall is snow by its days
  under 1 °C, melt is 3.5 mm a day and degree; within 1.3 °C of Ohmura's 70 glaciers where there are seasons, near
  the freezing level in the wet tropics, none where nothing falls). Under lasting ice the line lies at the ground.
  Slopes by the planet's own size. A lifeless or airless planet: bare ground only.
- **From afar**, a planet with detailed land gets its picture from those heights by the same rule (5 s, once; the
  climate's picture meanwhile; while land is painted by hand the last one stays until the next is made).
- **Posters and exports** are handed the same pictures (photographed with the last proofs, not yet here). Colours
  are not kept (D341); no stage's version changes.

**Two mends after the first pictures (both kept).** Deserts' high plateaus turned green (the far rule's moisture
calls any cold place wet) and grey: with height the air takes back less, and the bare ground goes from sand to cold
stone, only half as fast as the cold alone says.

**Seen, in the app at 1,916 × 1,118** (`pictures/planets/`; `kit/planet-close.e2e.ts`): planet 11 at Standard,
nine views (`full-1` to `full-9`), each beside the present satellite colours and the choice before (`sheet-1` to
`sheet-3`); a second planet once (`sheet-4`); land painted by hand (`painted-by-hand.jpg`). Snow lies where the
planet's own present look has it, woods climb the wet ranges, deserts stay bare to the snow. Seven new tests
(`test/mapcolour-climate.test.ts`, `mapcolour-source.test.ts`); `npm test` 1,891 of 1,891, type check, build.

**Said plainly.** Polar land without an ice sheet is bare tundra now beside the white frozen sea (as the planet's
present look has it; before, white wherever the year's mean was under −16 °C). Smooth high ground gives soft-edged
snow. A month is taken as 30 days. **Not built.** A quick planet has no heights finer than 20 km: nothing closer to
colour. A history's earlier pictures have no detailed land: they keep the climate's picture. A planet with painted
strokes shows no finer land close in, in any look. Other stars' plants are Earth-green. The whole picture's
arrival after opening is seen once.

**Shared files touched** (new lines beside related ones): `src/ui/components/MapView.tsx` (a planet's close-in
grids wear these colours), `src/ui/store.ts` (`coverOf`), `src/presentation/export-driver.ts` (three places).

### D4008. Satellite colours: the Earth's last small round (22 December 2026)

**Why.** The parent's second review, and the second build's exact lines: the far north's olive, Tibet's white
patches, blurred lowlands beside sharp mountains, the woods' two greens in Europe, the Karakoram all white. Two
tries each at most.

**Kept.**
- **The far north** (`openColour`): where it is cold, what the land cover calls savanna is drawn as thin needle
  woods on tundra (40 % of the way from tundra to a grey-green, `taiga`), wooded savanna as that grey-green, wet
  ground as bog; they stay open kinds, never added to the woods. First try by the second build's warmth (1 to 12 °C)
  greyed France and Britain; second try (−2 to 5 °C) keeps it to the north. Hudson Bay's olive block is a soft
  grey-green now.
- **Ice counts only near mapped glaciers** (within some 25 km of Natural Earth's, or beyond 78 to 84°; `glnear.u8`):
  far-off specks go (east Siberia).
- **Tibet's soft white patches were not lake ice but the snow line**: the table by latitude lay too low inland at
  30 to 46° (the plateau itself stood above it). Raised (40°: 3,900 → 4,600 m; 46°: 2,950 → 3,150); the data's ice
  may lift the line up to 900 m over the table (the Karakoram: more rock between the snow); glacier white reaches
  350 to 600 m under the line, not 900. Tibet keeps snow on its ranges only. The raise is the north's alone: the south's table stays (the Andes and New
  Zealand as in D4007; the Alps' line 160 m higher, still white close in).
- **The woods one family of green**: needle woods lean 30 to 65 % to the leaf woods' green by warmth (before: 0 to
  50 %, so Poland's pines were blue-green beside Germany's mid green).
- **Firm edges close in**: where the grid's cells are much finer than the woods' data, the share is steepened
  (`firm`), so that the Amazon at 10 km shows shapes with an edge, not a blur.

**Not better after two tries, left.** Alaska's lowlands at 50 km: the firm edges (from a ratio of 1.5, then of 1)
hardly change it; the blur there is the open land's own colour at 4.9 km (wet ground, scrub, thin woods mixing), not
the woods' share. It needs the open kinds at 2.4 km too (some 6 MB more): for a later task.

**Checked.** `pictures/finish-earth-2/`: Hudson Bay, east Siberia, Canada, Scandinavia, Europe and the world in the
far picture before and after; in the app Tibet before and after, the Tian Shan, Colorado (no snow, rightly), the
Karakoram, the Amazon, Europe at 100 km, Alaska, the Alps close in, Patagonia. `npm test` 1,854 of 1,854, type check, build. Data: the far picture and the 32 colour tiles made again (same sizes).

### D4007. Satellite colours: the Earth's finishing round (22 December 2026)

**Why.** The parent's review of steps 3 to 7: close in on mountains very good; the middle distance bland (central
Europe nearly one green), India and northern China one flat green, Everest's neighbourhood all white, New Zealand's
snow too high, a band along the Po in the poster.

**What.**
- **Woods at 2.4 km** (`data/terrain/mapcolour/woods-<x>-<y>.webp`, 32 grey tiles of 2,048 × 2,048, **2.6 MB more**;
  `kit/pack_woods.py`): the woods' share from the land cover's 2 km cells (the other parts stay at 4.9 km), smoothed
  1.3 cells so that single cells do not speckle, its edges a little firmer. The close-in rule takes it in place of
  the coarse share (`LandPatch.fine`). Wooded hills and the plains' forests now read at 100 and 200 km to the bar.
- **Farmland by the year's greenness** (`kit/year_green.py`; `LandAt.year`): fields green most of the year stay
  green; fields bare for much of it take a dry field's tone leaning to the ground's own. India gets a quiet gradient
  to its dry west, the North China Plain is a shade lighter; Europe and the Midwest hardly change.
- **Snow**: the line from the data's ice lies 220 m higher, and 300 m more on the highest ranges (Everest 5,130 →
  5,650 m); walls steeper than about 30 to 44° are rock; the southern middle latitudes' line 750 m lower (Mount
  Cook 3,180 → 2,430 m); dry ranges raised less (Aconcagua 5,070 → 4,880 m).
- The far picture is made again with the farmland rule (same size).

**Checked.** `pictures/finish-earth/`: Europe at 200 and 100 km before and after; a strip of six zooms over
southern Germany (no jump where the far picture hands over); India, China, Alaska, the Amazon; Everest before and
after, the Himalaya, the Karakoram, the Andes, New Zealand, Mont Blanc.
**The first choice is unchanged**: six settled places photographed now against pictures taken before any of this
was built: of 2.1 million pixels at most 192 differ, by 2 levels at most (6 at the whole world), the same few
pixels' noise the second build saw (it found 13 of 15 places identical). The other colour choices and kept maps:
reasoned, not photographed: every new line runs only where the choice is this one (`own`), and nothing is written
to a map. **Credits**: the sources are in `data/datasets.json`, which the app's own "Data sources" list reads.
**The installer grew by 9.9 MB in all** (far picture 1.5, tiles 5.8, woods 2.6). Type check, build, `npm test` 1,777 of 1,777.

**The poster's two faults are the terrain view's own**: the band along the Po and the upright line are in the first
colour choice at the same place (`po-first-choice-and-new.jpg`: the first choice on top), fainter under its darker
green. Not this area's to mend; said to the parent.

**Not done.** A fade as the colours arrive (it needs the terrain view's shader, which this choice has not touched).
Alaska's lowlands at 50 km and the Amazon at 10 km are still soft blotches (the data's 4.9 km fields). The Karakoram
is nearly all white (it is the most glaciated range outside the poles; walls and valley floors show).

### D4006. Satellite colours: three mends to the far picture tried, not kept (22 December 2026)

**Why.** The parent's eye and a second build's notes on step 2's pictures: the north's thin needle woods olive (the
land cover calls them savanna), white specks by Tibet's salt lakes, forest edges blocky.
**Tried, one run, the same four regions before and after** (west of Hudson Bay, Tibet, the Amazon's south, east
Siberia): cold "savanna" turned to needle woods and scrub; ice counted only near other ice (11 cells' mean, twice);
the woods' shares made firm (`w + 0.6·(ss(w, 0.15, 0.85) − w)`).
**Seen.** The north became a dark slab with a hard edge (worse than the soft olive the user called good); Tibet's
white patches are larger than specks and stayed; the Amazon's edge hardly changed. Nothing kept; the script is as
it was. **Still open**: farmland one flat green (needs a layer of the year's greenness, not at hand here), the
north's olive, Tibet's lake ice. The first choice was proved unchanged by the second build: pixel for pixel at 13
of 15 places, the other two one late square of finer heights. Photographs are never asked for with this choice
(every such check also needs the cover's own photograph mark, which this cover lacks).

### D4005. Satellite colours, steps 5 to 7: posters and speed, invented planets (22 December 2026)

**Why.** The plan's last steps: the choice must hold in exports and cost little, and invented planets must be
coloured by the same rule from their own climate.

**What.**
- **Quick planets** (`src/terrain/mapcolour-planet.ts`, `planetMapColours`): the warmth and moisture their present
  satellite look works out (latitude, height, distance from the sea, rain belts) go into the satellite colours' rule
  through `landFromClimate` (`mapcolour.ts`): desert, scrub, steppe or savanna, woods (rainforest, leaf, needle),
  tundra, ice, one giving way to the next by degrees; high ground meadow, then rock. Ice caps as before. A world
  without life keeps its own bare ground.
- **Land painted by hand** takes this look's colour of its kind (`MAP_BIOMES`).
- **Simulated planets** (`src/ui/mapcolour-sim.ts`): from the climate model's yearly temperature, rain and snow, and
  where ice lies most of the year; today and at each earlier picture of the history (in the app and in exports).
  Frozen seas are the planet's own. Its detailed land and close-ups keep their heights; the colours on them are this
  picture's (1,024 × 512), not the detailed ground's.
- **Exports** take all of it: the Earth's close-in colours (D4004), a planet's.

**Files of other areas touched, as little as needed.** `src/terrain/cover.ts` (one more argument, `own`, on
`coverSoon`, `coverNow`, `paintedCover`); `src/ui/store.ts` (three lines in `coverOf`, one argument on `simCoverAt`);
`MapView.tsx` (two lines); `export-driver.ts` (six lines).

**Checked.** In the app: a quick planet and a simulated planet, the present satellite colours beside the new choice,
from afar and at middle distance (`pictures/step6-7/`; `kit/planets.e2e.ts`). `test/mapcolour-planet.test.ts` (3).
Type check, build, `npm test` 1,764 of 1,765 after the joined copy was taken in (the one: the plate history's "fast
enough for a preview", by the clock under load; it passes alone).
**A poster** of the Alps with the new choice (A4 across at 300 dots an inch, 3,508 × 2,480; `poster-alps-a4.jpg`):
the close-in colours are in it; 52 s here; no outside host asked during it. **Speed, measured in the test browser**
(the Alps and the Caucasus at 20 km to the scale bar, heights already downloaded): the first choice is at rest after
10.5 to 11.0 s, the new one after 12.9 s: the colours come about 2 s after the heights. Moving the map costs nothing
more (the same drawing path as a planet's close-ups). **Offline**: the far picture and the 32 tiles ship; the new
choice downloads nothing of its own (the finer heights are the terrain view's, as before).

**Not done, said plainly.** A simulated planet's detailed land (5 km and finer) is coloured from the climate's
picture at 40 km: mountains there get no snow by their own height yet, and its close-ups show no woods by slope as
the Earth's do. The detailed land with this choice was not photographed (its making takes long here). The globe
still shows the present satellite land. Colours arrive a second or two after the map rests, without a fade.

### D4004. Satellite colours, steps 3 and 4: middle distance and close in, from the fine heights (22 December 2026)

**Why.** D4003's picture is 4.9 km a pixel: closer in snow was soft blobs and Everest all white. The user: "the
highest mountain ranges don't seem like they have the snow that they should have."

**What.** Where the Earth's finer heights are drawn (from about 1,500 km across the screen inward), the new choice
colours every cell of them by rule (`src/terrain/mapcolour-close.ts`), and the terrain view draws those colours
through the path a simulated planet's close-ups already use (a finer grid's own colours). No shader change.
- **Data** (`data/terrain/mapcolour/`, 32 tiles of 1 km cells, **5.8 MB more in the installer**; `kit/pack_tiles.py`):
  the open land's colour, the woods' colour and share, the ice's share, the plants' density, the snow line. Smooth
  fields only; the sharp part comes from the heights.
- **The rule, by height and slope**: woods up to the tree line (a table by latitude, never within 600 m of the snow
  line), denser on slopes than on valley floors where the land is rugged; meadow above; thinning to rock; snow above
  the snow line, lower on shaded sides, higher on sunny ones, not on walls steeper than about 50°. Flat low land is
  the far picture's colour, so farmland and plains stay calm.
- **The snow line** is a table by latitude, pulled to the height of the data's ice where ice is near (so the Alps,
  Patagonia, Alaska, the Himalaya each get their own), raised a little where the land is dry.
- **Speed**: worked out in up to four background workers (`mapcolour-worker.ts`; `scripts/build.mjs` builds it), at
  half the cells for the largest grids, then spread. The map never waits: the far picture shows until the colours
  are in.

**Files of other areas touched.** `MapView.tsx` (five lines after the Earth's finer heights are chosen),
`export-driver.ts` (four), `scripts/build.mjs` (one block for the worker).

**Measured.** The rule costs about 360 ns a cell on one thread; a view's largest grid (14.7 million cells) about a
second and a half in four workers here. Snow lines printed by the packer: Alps 2,760 m, Everest 5,130, Aconcagua
5,070, Patagonia 1,170, Denali 1,800, Brooks Range 2,000, Colorado 4,300.

**Checked.** In the test browser at 1,916 × 1,118 (`pictures/step3-4/`, three sheets): Europe, India, China, the
Midwest at middle distance; the Alps at five zooms; Everest, the Himalaya, Patagonia, the Andes, Alaska, the Brooks
Range; the Hoggar, the Amazon, Iowa, the Nile. Snow follows the ridges; valleys are green; no hard-edged patches, no
speckle in the Amazon. `test/mapcolour-close.test.ts` (5): zones on a slope, flat land unchanged, bands equal the
whole.

**Tried and not kept.** The whole rule on the main thread in slices: far too slow (the colours never arrived in
time). A snow line from latitude alone: the Brooks Range all white, the Andes bare.

**Faults left.** Everest's dry north side is whiter than the real one. New Zealand's line is too high (3,180 m).
Snow in shade is grey (the terrain view's own shading). A faint bluish band along the Po (the data's wet land, smoothed). A thin dark upright line in the Brooks Range is in the
terrain view's heights themselves (seen in the first choice too), not in the colours.

### D4003. Satellite colours, step 2: in the app, from afar (22 December 2026)

**Why.** The user on round two's pictures: "Only problem I have right now is that the highest mountain ranges don't
seem like they have the snow that they should have. Other than that, it looks all good. Continue with the next steps
and keep continuing until you are done." The look built is D, "Clear colours", the Earth as it is today.

**What.** A new entry in the terrain view's Colours list, **"Satellite colours (the land as a clear world map)"**,
beside the others; nothing else changes and no map takes it by itself.
- **The rule is the app's own** (`src/terrain/mapcolour.ts`, round two's rule in the app's language): a colour for each
  kind of land, the plants' density, the bare ground's tone in a band of lightness, lasting ice white.
- **The Earth's picture is made once and ships** (`data/terrain/earth-mapcolour-8192.webp`, 8,192 × 4,096, 4.9 km a
  pixel, 1.5 MB): `kit/build_world_layer1.py` brings the Earth's data to one grid,
  `scripts/build-mapcolour-earth.ts` colours it by the rule, `kit/to_webp.py` saves it. Nothing is downloaded while
  the app runs. The sources are named in `data/datasets.json` (`mapcolour-earth`).
- **Snow on the high ranges**: lasting ice shows from a share of 6 % of a cell on (round two: from about 35 %), and
  Natural Earth's glaciers are added to the land cover's ice; not where it is warm (salt pans).
- **The sea and the relief are the terrain view's own**: the choice has the first choice's sea colours; the land's
  colours go the way the present satellite choice's do (the cover), so relief, rivers, lakes and coasts are untouched.
- "Photographs from space" is not offered with this choice: it never shows a photograph.

**Files of other areas touched, as little as needed.** `src/terrain/look.ts` (the Earth area's: one name in the
list of choices, one entry, one mark `own`); `src/terrain/cover.ts` (one loader); the shared `src/ui/store.ts` (one
loader's state, one branch in `coverOf`), `MapView.tsx` (two lines), `ShowDialog.tsx` (one), `export-driver.ts`
(two). The renderer and the shader are not touched.

**Checked.** In the test browser at 1,916 × 1,118, the 18 fixed places, the terrain view before and the new choice
(`pictures/step2/`: two sheets, two full pictures). From afar the picture is round two's, with snow on the Himalaya,
Karakoram, Tian Shan, Andes, Alps, Alaska. The first choice: its pictures against those taken before the change
differ by at most 2 to 6 levels in a few pixels at three of four places, and more at one (Asia) where finer heights
were still arriving; the change does not reach its path (it reads no cover). Type check, build, `npm test` 1,643 of
1,643; `test/mapcolour.test.ts` new (5).

**Not yet (the next steps).** At middle distance and close in the far picture is only stretched: snow in soft blobs
over the Alps, everything white at Everest. Steps 3 and 4 colour there from the fine heights. An invented planet with
this choice shows its present satellite land until steps 6 and 7. The globe shows the present satellite land.

### D4002. Satellite colours, step 1, round two: an improved look (22 December 2026)

**Why.** The user on round one's sheets: "I feel like it could be a little bit better"; then "Make better samples".
The parent session's eye named the faults: muddy greens, a soft and hazy picture, even deserts, too much snow, pale
smears along the Amazon, flat land one plain colour.

**What.** Still on paper, nothing in the app. `pictures/step1b/`: eight full-size pictures (the world, Africa and
Europe, Asia, the Americas, the Alps twice, the Nile) and three sheets. The rule (`kit/step1b_paint.py`):
- **A colour for each kind of land**: the land cover's kinds give the hue (rainforest deep green, broadleaf and mixed
  forest mid green, needle forest dark blue-green, savanna olive-gold, steppe from straw to green, scrub, farmland,
  wet ground, tundra where it is cold), the plants' density says how much of it shows over the bare ground.
- **Half a data cell of smoothing** in place of two or more: the data's own fineness (2 km from afar, 1 km at middle
  distance, 500 m close in) is kept; only farmland's plants are smoothed wider.
- **The bare ground's variety kept**: Blue Marble's tone mapped straight into the band of lightness (40 to 67), not
  flattened; its strength of colour nearly whole.
- **Snow, cautiously**: by height only where the land cover has lasting ice within 12 km; the snow line never more
  than 200 m below the latitude's, 250 m above it where the data is silent.
- **Wet ground, water and their banks** no longer count as "few plants": filled in from the land around.
- Two versions: **D Clear** and **E Rich** (fuller greens and sands).

**Looked at** beside Blue Marble (July) and Natural Earth II cut to the same box (`kit/step1b_refs.py`), at full size.
Two tries of three used: the first had open land too light and lime; the second deepened it.

**Honestly, against a published atlas map.** From afar and at middle distance D stands beside Natural Earth II and is
crisper than round one. Short of it still: farmland is one flat mid green over India, northern China and the Po
plain; the Nile's desert is softer than Blue Marble's (its 1.9 km is the limit there); cleared land in the Amazon
shows as pale patches (real, but man-made); a few white specks remain on salt pans in Central Asia; Alaska now has
rather too little snow; close in, flat farmland is still nearly plain (a river's woods show, no more).

**Round one's check.** One of 1,623 tests failed once and passed on a second whole run with no change (no program
file was touched). Round one was joined after that. Before round two's join it showed again and was named: the
plate history's speed mark in `test/planet-tectonics.test.ts` (20 s under the whole suite's load; it passes alone).

**Recommended.** D Clear, the Earth as it is today. **Waits for the user**: whether this look is good enough to
build (step 2), and D or E.

### D4001. Satellite colours, step 1: the look on paper: three palettes on sample sheets (22 December 2026)

**Why.** The user's go for step 1 ("Ok begin."): the look is theirs to pick, from pictures, before anything is built.

**What.** Nothing in the app. Six sample sheets and four full-size pictures in
`docs/research/map-studio/satellite-colours/pictures/step1/`, made outside the app as D4000's sketches were (the app's
own terrain picture at 1,916 x 1,118, its relief laid on new land colours; sea, lakes, rivers the picture's own), at 18
fixed places, three distances. The tools: the plan's `kit/` (`step1_*`, its `README.md`).
- **Layer 1, roughly**: plants from the MODIS vegetation index (2019), the mean of each place's three greenest months;
  forest, farmland, towns and lasting ice from the MODIS land cover (2020); the bare ground's tone from Blue Marble's
  twelve months, snowy months left out; all smoothed, water filled in from the land around, farmland smoothed wider
  (no speckle), ice only where it is cold (salt pans were classed as ice). Warmth from latitude and height alone.
- **Three palettes**, the same rule, different colours: **A Quiet** (muted, nearest today's view), **B Full** (strong
  greens and sands), **C Warm** (olive and ochre, like a painted map). Land's mean lightness 37 to 60 against today's 37
  to 41: forest and grass sit at today's, sand is lighter (59 to 62; the older choice's 76 washed the relief out).
- **Without people**: farmland and towns take the plants and forest that Natural Earth II's colour of the place stands
  for, learnt from the land with no farmland.
- **Close in**: the fine heights lay the colours out (woods on slopes, open valley floors, meadow above the tree line,
  rock, snow, glaciers' tongues from the land cover), also at middle distance from 1,000 km across.

**What was looked at.** Blue Marble in January, April, July and October beside the plan's one picture: the green
season moves too much for any one month (the Sahel's edge by 500 km). Every sheet by eye.

**Measured.** The relief's spread of lightness in 200-pixel windows against today's view: 1.00 to 1.27 in all three
looks (the Alps, Everest, the Andes, the Hoggar, the Nile, the Amazon): pass mark 2 is met, on sand too.

**Tried and not kept.** The snow line read from the land cover's ice: its lower third put it 600 m too low in the
Andes, its middle 400 m too high in the Alps and at Everest (two tries). Kept instead: the lower third, held within
400 m of a table by latitude. The tree line from the land cover is kept (within 40 m of the table at two places).
Natural Earth's glaciers were fetched and not used (the land cover's ice was enough for the sheets).

**Faults in the sheets.** Alaska's Brooks Range is snowed over (the table's snow line is too low for dry cold
ranges). Pale smears along the Amazon's rivers. Flat farmland and flat jungle are one plain colour close in. Close
in, the three looks differ little (rock and snow are nearly the same). Today against without people differs only
mildly. In B farmland is a strong grass green. **In the app, the Earth area's**: faint straight seams in the terrain
view over Egypt at 1,600 km across (they show in today's picture too).

**The plan corrected.** NASA GIBS serves one Blue Marble picture whatever the date: the months come from
`assets.science.nasa.gov`. The starting palette's table is superseded.

**Recommended.** A Quiet: it keeps the terrain view's character and gets least in the way; B if the user wants more
colour. The Earth as it is today (as D4000). **Waits for the user**: the look; today or without people.

### D4000. Satellite colours for the terrain view: planned, with three sketches of the aim (22 December 2026)

**Why.** The user: the terrain view "lacks colour", on the Earth map and on invented maps alike. It is to stay as
it is, with choices of colour under "How the terrain looks", the chief one "satellite colour": a colouring of the
software's own that makes the terrain map a believable world map, of the highest quality at every distance,
without a satellite picture's faults, and without grain. "But first plan it out, don't start yet and then report
back." The satellite view itself is pushed aside (too hard to get right).

**What.** A plan, nothing built: `docs/research/map-studio/satellite-colours/PLAN.md`, with picture boards and the
tools that made them (`pictures/`, `kit/`). One more entry in the Colours list. Three layers: smooth pictures of
what grows where, made once from public data; a palette of the software's own from those to a colour, all land in
one band of lightness so the relief reads on sand as on forest; and close in, the colour laid out by the fine
heights (tree line, bare rock, snow line, valley floors). The terrain view's relief, sea, rivers and lakes
unchanged; the first choice and every kept map untouched. The Earth in five steps (the look on paper; from afar;
middle distance; close in; finish), then invented maps by the same rule from their own climate.

**What was looked at.** Today's Earth in the test browser at the user's map size, eight places, three colour
choices: the terrain view colours land by height alone (the Sahara as green as the Congo); an older colour choice
lies out of sight behind the photographs and is right in kind but coarse (10 km), flat, and a smear close in; the
photographs carry stripes, glare and their own shadows. References: NASA's Blue Marble, Natural Earth I and II,
Patterson's papers (Shelton's natural colours; cross-blended tints), fantasy-map practice.

**What was tried.** Sketches outside the app, two tries each at most: the app's own terrain picture, its relief
read off it and laid on new colours. From afar and at middle distance (Blue Marble's colours, smoothed, at the
terrain view's lightness): reads as a proper map; the relief survives, on sand too; the first try's forests were
too close to the savanna, the second made greens fuller. Close in (the Alps, colour from the heights alone, tree
line and snow line set by hand): a believable map of mountains at the first try. So the plan's largest doubt,
whether heights alone can carry the colour close in, is answered for mountains; not yet for desert, tundra,
jungle or flat land.

**Faults seen.** In the sketches: farmland as speckle, dried lakes as blots, no glacier tongues, plain valley
floors. In the app, the Earth area's: the photographs are blurred and far too bright at middle distance (the Nile,
1,600 km across).

**Not kept.** Nothing was built to keep. Ruled out on paper: finished colours shipped alone (a planet could not
share the rule); climate classes drawn as areas (hard borders; Patterson dropped them too); WorldClim (may not be
passed on).

**Waits for the user.** The go for step 1. Then, from step 1's sample sheets: the look, and the Earth as it is
today or without people. The work touches the Earth area's files (how terrain is drawn, the Earth's data) by a few
lines each: that area should leave the terrain's colours alone meanwhile.
