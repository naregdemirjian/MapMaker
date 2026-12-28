# The natural coast brush: a trial in pictures

Four rounds. Judge by `sheet-A.jpg` (500 x 350 km), `sheet-B.jpg` (6 x 4 km), `sheet-C.jpg` (a whole coast by one stroke, then an
island). The function: `natural.mjs` (round 4); the rounds before: `natural-round1.mjs` to `natural-round3.mjs`.

| Round | Rule | Verdict |
|---|---|---|
| 1 | the brush's edge wanders | fails: tables with walls |
| 2 | the land scaled down towards the stroke | no walls, but the coast is the stroke |
| 3 | the land sinks; new land's hills are in before the shore is found | coasts and islands pass; crust at a peninsula's root, crumpled hills |
| 4 | new land is the map's own land field; a wide weak sink beside the deep one; pools filled | new land smoother, its root less marked; no arms; new edges to see |

**My choice to build on: round 4's sea rule, and round 4's land field but with a softer shore (below).** Best single proof: sheet C.

# Round 4

## Numbers adjusted (the one pass)
As given (`r4-pass0/`), new land had the inland's full height across a narrow brush: blocks of 580 m with cliffs, the peninsula's
root far worse than in round 3. The bay's core, falling from 0.5 to 1.2 brushes, made a cliff along the bank. Changed together:
- New land's height times min(1, 14 x brush radius / map width): roughly what a start's own coast has reached as far inland as the
  brush is wide (0.25 for the peninsula, 0.34 for the island, 0.56 in C). The shore's rule is unchanged, both sides being scaled alike.
- The bay's core falls from 0.3 to 1.9 brushes, and its sinking is less by what the wide band already gives.
- C's island was moved: my first place for it joined it to the land in the west.
One liberty: C's start is "Hills and ridges", so its own formula is the land field there, not the coast's.

## Checked
Nothing outside the coverage moved after any stroke (cell by cell, to the last bit). Heights arrive right to 0.0001 m.

## Time of one stroke (ms, two maps at once on the machine; before keeping and drawing)
A: bay 306 to 396, land 143 to 213. B: bay 433 to 586, land 199 to 300. C: whole coast 870, island 373.

## What works
- New land is smooth like the map's own, no longer crumpled. At roughness 0.3 the peninsula's root is nearly gone in A and B.
- The bay's banks keep the old ridges, and the bay opens wide at its mouth.
- C: the first coast with real variety (a long cape, coves, islets, a broken shore in the west). Nothing in its main coast
  gives it away to me.
- The Flat view: capes, coves and islets pass for a drawn coast.
- Bays leave no pools.

## What still gives the edit away
1. NO ARMS. The bay is still a broad finger: its coast lies as in round 3 (0.67 to 1.87 brushes from the stroke; round 3: 0.71 to 1.91),
   also at arms 0.9 (`r4/A-new07a-bay.png`), which widens it all along but sends nothing up the valleys. The cause is the land,
   not the numbers: this start has no valleys that run down to a coast, only closed hollows between ridges. A sink can only
   drown valleys that are there. Arms need land with rivers worn into it, or arms drawn on purpose.
2. New land is now rather empty: a flat green shelf 150 to 200 m high (A), 20 m (B). The map's hills are longer than the brush is wide.
   Round 3 had too many hills, round 4 too few; the island of C is the plainest case.
3. New land's shore on the shaded side is a small steep edge with dents, about twice as steep as round 3's (0.063 against 0.036 in A).
   Seen as a dark line round islands and along the peninsula.
4. The peninsula's root at 0.7 and 1.0: short dark scars on the old plain where the wander folds the brush's rim. Fainter than
   round 3's crust, but still a sign. The sharp corner where new coast meets old stays.
5. Land strokes leave holes of water in new land at 1.0 and in "another one" (285 cells in B at 1.0): the pool rule was for sea only.
6. Fine bends in the new coast beside the start's very smooth one, as before.
7. C: land left in the west beyond the band, as before; the island runs off the map's south edge (my placing).

## What I would do in the app (not tried)
- Fill pools after land strokes too (unless the user wants lagoons).
- Shore of new land: wander by its two longest waves only, and a gentler rise from the shore: mends 3 and 4 together.
- New land's hills: half the map's field, half one of the brush's size.
- Arms: wear valleys into the land first (the app's erosion), then sink; or a "branches" setting that draws them.
- Live: work on a coarser grid while the hand moves, the full one when it lets go.

Pictures for laying out: `r4/{A,B}-{new07,today03}-{bay,island,peninsula}.png`, and the same with `-flat`.

---

# Round 3: details

Sheets: `r3/sheets/`. The function: `natural-round3.mjs`. Full pictures: `r3/` (A's Flat view: `r3/A-new07-whole-flat.png`).

# Round 3: the shore comes out of the relief

The sea brush lets the land sink as it is; the land brush adds hills of the brush's own size before the shore is found.
The brush only says how much, over a wide band.

## Numbers adjusted, two passes, then stopped
The rules as given first: `r3-pass0/`. Their faults: the island came out 6 m high (the only "land near" was the lowest strip
of beach); the peninsula was a 340 m block with a cliff on the plain; the wander hardly showed; the bay was still a finger.
1. (`r3-pass1/`) Wander 0.75 R -> 1.5 R. Band 0.5 to 1.9 R -> 0.3 to 2.5 R (sea), 0.1 to 1.9 R (land).
   H 1.2 x the median -> 0.6 x, and never under 0.2 x the relief. Then the sea's wander dug pits and lumps into the banks.
2. (the final one) Sea's wander 0.9 R. Ridges of the new land 1.0 R -> 1.6 R. H 0.5 x the median, never under 0.16 x the relief.

One thing of my own in the land rule: its effect is brought in over the outermost fifth of the coverage. Where the old floor
is deeper than H the new land's foot would else end in a step under water. The "- s / 2" is left out (it would lower all the sea).

## Checked
- Nothing outside the coverage moves: compared cell by cell after every stroke in A, B and C, to the last bit.
- No new depth further off: the shoals of round 2 that ran to the map's edge are gone.
- Heights arrive in the app right to 0.0001 m.

## Time of one stroke (ms, in the page, two maps at once on the machine; before keeping and drawing)
| | bay | island | peninsula | whole coast |
|---|---|---|---|---|
| A | 200 to 309 | 118 to 197 | 119 to 192 | |
| B | 285 to 411 | 169 to 268 | 171 to 263 | |
| C | | | | 655 |

Longer with more roughness (more cells are asked). Noise is worked out for every cell near the stroke, so doing this
live needs only the new part of the stroke, or a coarser grid while the hand moves.

## Measured
| | today | round 2, 0.7 | new 0.3 | new 0.7 | new 1.0 | another 0.7 |
|---|---|---|---|---|---|---|
| Bay's coast from the stroke, A (brushes, 5 to 95 %) | 0.97-1.07 | 0.89-1.26 | 0.94-1.83 | 0.71-1.91 | 0.59-1.94 | 0.31-1.99 |
| the same, B | 0.96-1.06 | 0.88-1.31 | 1.06-1.69 | 0.89-1.76 | 0.71-1.82 | 0.87-1.84 |
| Island's coast from the stroke, A | 0.92-1.05 | 0.90-1.27 | 0.82-1.33 | 0.46-1.57 | 0.47-1.77 | 0.59-1.99 |
| the same, B | 0.92-1.05 | 0.87-1.25 | 0.79-1.35 | 0.57-1.68 | 0.40-1.92 | 0.46-1.78 |
| Slope at the new shore, A (old coast 0.003) | 0.27 | 0.030 | 0.027 | 0.036 | 0.048 | 0.033 |
| Bay's reach against the land's height, A | -0.28 | -0.49 | -0.58 | -0.51 | -0.40 | -0.60 |
| the same, B | 0.09 | -0.51 | -0.18 | -0.14 | -0.20 | -0.09 |

(Last two rows: -1 would be a bay that reaches furthest exactly where the land is lowest. In B the link is weak: this rule
goes by the height itself, the measure by the height against its surroundings.)

## What works
- C is the proof of the sinking rule: one stroke gives a coast with headlands, a cape, coves and islets that follow the old
  hills. On the whole map I find nothing that gives it away as painted, but the evenness of its southern half.
- The island no longer shows its stroke: capes, coves, islets off it. "Another one" is truly another island.
- The peninsula narrows and widens, with coves. In the Flat view all three pass for drawn coasts.
- Roughness 0.3, 0.7 and 1.0 differ clearly for new land; for the bay less so.

## What still gives the edit away
1. THE PENINSULA'S ROOT. The new hills end on the old plain in a rough edge with a shadow, like a crust laid on it. The worst
   fault left, plain in A and B, at every roughness. The larger maximum lets any new hill above the plain stand on it.
2. TEXTURE. New land is lumpy like crumpled paper, evenly all over; the map's own land has long bent ridges and valleys. The
   island is a low table of lumps without a main height. Worst in A, at 0.7 and 1.0.
3. THE BAY IS STILL A BROAD FINGER in A and B: wider than the brush (about 1.25 brushes a side) with one or two coves, no arms.
   The old hills there are short beside the depth of the sinking (about 690 m over two brushes' width), so the brush still
   wins. In C, with a brush three times as broad, the relief wins. The rule wants broad strokes or land with deep valleys.
4. The bay's northern bank is lumpy above the water at 0.7 and 1.0, with a few pits and pools on land ("another one" of A and
   B, 1.0 of B): the wander itself dents the ground, as sinking is some 690 m times the coverage.
5. New coast beside old: fine bends against the start's very smooth ones, with a sharp corner where they meet (bay's south
   mouth, peninsula's north side).
6. Sea floor: round the island the depth lines crowd into a steep foot, as the floor is left alone (rule 3). In the bay there
   is a low sill of depth lines at its mouth in B, where the old floor begins.
7. In C land is left along the west edge, beyond the band: right by the rule, but a user who paints "the sea is on the west"
   will want it gone. The brush needs "and all beyond it", or a second stroke.

## What I would change next (not tried)
- Root: let the new land's hills fade out with the old land's height, so the plain stays plain.
- Texture: fewer fine octaves, and one main height for an island; or water worn into it (the app has an erosion routine).
- Bay: sink by the height left above the valley floors near by, not by the highest hill: a smaller sinking lets the relief win.
- Sea wander: only its two longest waves for the sinking, so it does not dent the banks.

Not looked at: other seeds of the map, strokes that cross or lie side by side, a second stroke over the first, small brushes.

---

# Rounds 1 and 2 (the coast followed the brush)

Judge by `r2/sheet-A.jpg` (500 x 350 km) and `r2/sheet-B.jpg` (6 x 4 km). Full pictures: `r2/`. The function: `natural-round2.mjs`.

## What was built
- Round 1 (`natural-round1.mjs`, `r1/sheet-A.jpg`, `r1/sheet-B.jpg`): the plan to the letter. It fails.
- Round 2 (`natural-round2.mjs`, `r2/`, its two sheets): the causes mended, nothing tuned after. It departs from the plan (below).
- "Today": the app's Paint sea and Paint land by the mouse, same strokes and sizes, the app's own default height or depth (A 200 m, B 20 m).
- Heights: `heightsFromPicture` smooths over 3 x 3 points of the picture. Given a picture three times finer, heights arrive
  right to 0.0001 m and no cell changes between land and sea.
- Close-ups: three notches in is a good framing (about 160 km, or 1.9 km, across). The sheets cut 760 x 620 pixels out of each.
  The part ring at top left in the close-ups is the app's brush pointer.

## Time of one stroke (ms, in the page, whole grid, before keeping or drawing)
| | bay | island | peninsula |
|---|---|---|---|
| A, 1,000 x 700 cells, round 1 | 32 to 51 | 53 to 58 | 52 to 53 |
| A, round 2 | 144 to 169 | 149 to 161 | 135 to 139 |
| B, 1,200 x 800 cells, round 1 | 53 to 65 | 74 to 78 | 75 to 76 |
| B, round 2 | 244 to 277 | 222 to 242 | 188 to 203 |

Two maps were run at once, so these are rough. Fine after letting go; too slow for every movement of the hand
unless only the part under the brush is worked out. Most of round 2's extra is likely whole-map passes (not measured apart).

## Round 1: why the plan as written fails
- Bay: the relief did not steer the coast. With D only 0.08 of the relief, ground of 300 m and of 600 m goes under at
  almost the same place (link between reach and height 0.10 and 0.01, where -1 would be perfect).
- The wander hardly shows: the coast stayed within 0.84 to 0.95 brushes of the stroke at roughness 0.7.
- Island and peninsula: a high flat table with a wall round it; at the peninsula's root a round cliff stands on the plain.
- Depth lines: a tight ring at the brush's rim, kinks where the old floor begins. The stroke's corners show.

## Round 2: what changed
- The distance to the stroke wanders, not the coverage; waves up to three brushes long. The stroke's corners are rounded.
- Sea: the land is let down by 1.7 times the mean height round about, so what is low for its surroundings floods first.
- Land: climbs from coast to middle, by the start's own hills at half height; hills push the coast out, valleys pull it in;
  it fades out over land that stands already.
- Floor: the start's own law, met with the old floor where the two are equally deep.
- The price: land may change up to about 2.3 brushes from the stroke (the plan: 1.35).

## Measured, round 2 against today
| | today, default | today, highest | natural 0.3 | natural 0.7 | natural 1.0 |
|---|---|---|---|---|---|
| Slope at the new shore, A (the old coast: 0.003) | 0.27 | 0.27 | 0.029 | 0.030 | 0.030 |
| Slope at the new shore, B (the old coast: 0.027) | 2.98 | 2.88 | 0.25 | 0.26 | 0.27 |
| Bay's coast from the stroke, A (brushes, 5 to 95 %) | 0.97-1.07 | 0.86-1.17 | 0.88-1.20 | 0.89-1.26 | 0.86-1.32 |
| Bay's reach against the land's height, A / B | -0.28 / 0.09 | -0.20 / 0.06 | -0.69 / -0.66 | -0.49 / -0.51 | -0.34 / -0.39 |

(-1: the bay reaches furthest exactly where the land is lowest. More roughness hides the link: lot outweighs land.)

## What works
- No wall at the shore: about ten times gentler than today's.
- The bay's sides keep the land's own ridges and valleys, running down into the water. The best result of the trial.
- The new coast's small bends are smooth, without the crumbs and cell steps of today's highest roughness.
- Depth lines go round the island and into the bay without a ring or a ditch.
- Roughness 0.7 looks best to me; 0.3 and 1.0 differ from it less than a slider should.

## Faults still to be seen
1. THE STROKE STILL SHOWS. On the whole map the bay is a finger of even width with a round end, the island a bean, the
   peninsula a sausage. The coast leaves the stroke by a third of a brush at most; a real one would branch, narrow and widen.
   The Flat view shows this most plainly. No side arms up the valleys, though those were the point of the trial.
2. The peninsula's root: its ridge ends in a round hump on the plain, with a shadow, and it meets the old coast at a
   sharp corner on the north side. It is worst on A.
3. Island and peninsula have one ridge along the stroke's middle: a roof. On A the lit and the dark side meet in a line.
   They are higher at the shore than the mainland, whose first strip is low and green.
4. The new land has few hills: the start's hills are larger than the island, so "the map's own relief" gives it one or two forms.
5. The new coast has finer bends than the start's own, which is very smooth. Side by side they do not match; the start's coast is the odd one.
6. The bay's banks are ten times steeper than the old coast: right for a fjord, too steep for a plain's estuary.
7. Depth lines have sharp points half way between coasts, and straight stretches (distance measured in 8 directions).
8. The shoals change the sea's floor far beyond the brush, to the map's edge:
   A sea cells whose floor moved by over 1% of relief: 72% of the sea; at the map edge (column 0) by up to 313.2 m; deepened anywhere -90.9
   B sea cells whose floor moved by over 1% of relief: 73% of the sea; at the map edge (column 0) by up to 34.5 m; deepened anywhere -9.7
   In A the deepest floor also rose from 402.6 to 397.4 m: a slip in the soft meeting of floors, left as it is.
9. The floor's law, relief and seed are the start's. On a map made otherwise (a picture, the user's own hand) they are not
   known and must be read from the land round about. Not tried.

## What I would change next (not tried)
- Bay: flood by height and way from the stroke together (water climbs up valleys from the stroke at a cost for height and
  distance), so side arms form; vary the width along the stroke, and taper its end.
- New land: hills to the brush's size, spurs running off a wandering ridge, height held down near the old coast.
- Peninsula: tell a stroke that begins on land, and let its height grow from the old coast outwards.
- Finer bends for the start's own coasts too, so that old and new match.

Not looked at: other seeds, a coast to another side, strokes that cross, small brushes, two strokes beside each other.
