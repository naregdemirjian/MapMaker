# The galaxy's look: running log

Trial, picture, verdict. Newest at the end. Scratch folder: outside the repository; the kit draws everything again.

## 1. Photographs studied (22 December)

63 public photographs downloaded (ESA/Hubble, ESO, ESA/Webb; list in `README.md`). Looked at whole at the map's
scale (a galaxy about 1,100 pixels across) and close in. What they show, and what a picture must show to pass:

- **Under everything a smooth cream light** (old stars): broad, soft, brightest in the middle, no texture of its own.
  All texture is cut into it by dust or laid on it by young stars. Arms in old light are wide and weak.
- **Dust is a ragged web, not lines**: a main lane on the inner edge of each arm that keeps breaking, doubling and
  wandering; from it spurs leave outward at a steeper angle and bend over to trail, crossing the gap to the next
  arm (M51, M101). Between them thin wisps of every strength. Edges are sharp on one side, soft on the other.
  Where no bright light lies behind, the dust is simply not seen (outer disc): it only shows as a faint lack of stars.
- **Dust in infrared (Webb, NGC 628)** is a foam: round holes of every size (blown by young stars) with bright rims,
  stretched along the turning. The dark lanes of the visible picture are the walls of this foam.
- **Pink regions**: ragged knots with a white heart, always on or just outside a dust lane, in groups whose sizes
  are very unequal (one giant, three middling, twenty tiny), with a dark wisp across many of them. Never round.
- **Blue young stars**: grains, not blobs. A cloud of them is a denser patch of grain with a few bright points,
  lying just downstream of the pink. Outer arms are only this: blue grain patches with gaps.
- **Grain everywhere**: at full size the disc is a carpet of points over a glow (M83, M101), steeply more faint ones.
- **The middle** climbs smoothly to a small very bright heart; dust spirals right into it (M51, M63, M106).
- **Tilted**: dust shows strongly on the near side (dark brown fibres against the middle's light) and hardly at all
  on the far side (M63, M106, NGC 2841, M81); the bulge stands above the disc and hides the far lanes behind it.
- **Edge on**: a dark, lumpy, ragged lane with brown translucent edges, wisps and chimneys rising out of it, blue
  knots and pink dots peeping through, the bulge glowing above and below; the lane thinner than the star layer
  (NGC 4565, NGC 891, NGC 4013, M104, NGC 5866).
- **Colour**: cream to pale yellow in the middle, brown where dust reddens light, grey-white arms, blue-white young
  grain, pink-red knots, teal-grey faint outskirts; the black of space is not pure black (a little glow and noise).
- **Other kinds**: lens-shaped: smooth glow with thin brown rings of fibres on the near side only (NGC 7049, 2787);
  round: glow only, sometimes a small dust disc (NGC 4526, 1316); ragged: grain clouds, pink knots, no order (NGC 4449);
  starburst: brown fibres across a white disc and red filaments blown out of the plane (M82).

## 2. Trials (22 December)

Kit: `kit/glx.py` (design, stars, the picture, the camera), `kit/hist.py` (the gas history), `kit/t1.py`, `t2.py`.

- **A. Gas as wound noise, walls between bubbles** (ridges of random fields, each size wound by its age). Picture:
  marbling, curly worms. Reads as generated at once. **Not kept.**
- **A2. Gas as wound log-normal clouds**, winding restarted at each arm. Picture: smeared paint, hair-like streaks,
  "liquify" swirls where the winding changes. Painterly, exactly the user's "artistic lines". **Not kept.**
  Lesson: any picture made by bending a noise field shows the bending.
- **B. The made history** (`hist.py`): 5 to 8 million gas parcels moved for 260 million years in 65 steps: the disc's
  uneven turning, slow-down in the arms, stirring that neighbours share, stickiness, pressure, star birth in dense
  gas, the young pushing gas away and up. Gas map: a ragged forking web with cells, rims and feathers, very like
  Webb's dust pictures (`trials/B1-history-first.jpg` is its first whole picture). Stars are points born in the
  history's clusters, spread by age. Light marched through a true dust volume (12 slices), colour by colour, then
  the camera (blur, glow, asinh stretch, grain). **Kept as the way to go.** First faults: bar lanes are ruler lines
  (they were drawn in the starting map: whatever is drawn shows), too little thin dust, star clumps too hard.
  Times here (4 cores, no graphics card): making 95 to 115 s, a picture 12 to 20 s.
