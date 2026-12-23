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
- **The middle** climbs smoothly to a small very bright heart; dust spirals right into it (M51, M96, M106).
- **Tilted**: dust shows strongly on the near side (dark brown fibres against the middle's light) and hardly at all
  on the far side (M96, M106, NGC 2841, M81); the bulge stands above the disc and hides the far lanes behind it.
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

## 3. Mending trial B (22 December)

Each line: the fault seen, what was tried, the verdict. Pictures of the steps stayed in the scratch folder; the
proof sheets show where it ended.

- **Bar lanes ruler-straight**: they were drawn into the starting map. Whatever is drawn shows. Now only a faint,
  bent, frayed hint; the history makes the lane. Better; still the weakest part of the Milky Way's middle.
- **Arms erased, wormy**: the arms' wander was too strong and the largest stirring (3 kpc) too strong. Both cut.
- **Dust an even veil, no feathers**: the dust was there (a with-and-without picture showed 3 % to 75 % dimming,
  well textured) but dimmed everything a little. Softening the law only greyed the picture (not kept). Kept: thin
  gas is nearly clear, lanes dark, the densest capped. Feathery dust then shows across the disc.
- **"Plates": flat pale slabs with a clawed edge beside every lane.** The worst tell for hours. Tried on the stars
  (more and smaller clusters, shear, colour, own motions, a "fertility" map): no cure, some worse. **Cause found by
  drawing the dust alone: the plates are holes the young stars blow in the dust**, clean and hard-rimmed, through
  which the smooth old light shows. Feedback cut from 0.45 to 0.12: plates and claws nearly gone, the close view
  reads as a photograph. Kept. Lesson: draw each layer alone before mending.
- **Lens-shaped galaxy's dust a fish-scale pattern; ragged galaxy petals**: the stirring and feedback of a spiral
  do not suit them. Lens: calm (stirring 0.3, no feedback, a longer history). Ragged: more young stars, rigid turning.
- **Edge on a razor line**: the disc now waves and warps a little; the exposure is deeper. Better, still thin.
- **Whole view dim and brown, arms hardly blue**: young stars twice as bright, exposure 1.6 times deeper. Kept.

## 4. After the blind tests (22 December)

- **Blind test 1**: all 5 of ours caught (`BLIND.md`). Mends: the disc's edge wanders and one side reaches
  further; less gas in the very middle; glowing gas tied closer to the gas; a far steeper spread of old stars'
  brightness; foreground stars with spikes and far galaxies in the camera. Seen: clearly more like a photograph.
  **Not kept on the way**: glowing gas with giants (mass to the power 1.5): red rings with dark hearts, worse;
  a finer wander of the disc's edge (3 kpc): smoky lobes round every disc.
- **Bolder arms for the two-armed galaxy** (less stirring, stronger pull and dwell): an inner S shows; still far
  from M51. Kept, weak.
- **Lift** (the newborn lift gas out of the plane, with its own strength; taller dust cloud, 16 slices): clouds rise
  off the edge-on lane (`trials/B4-lift.jpg`). Kept. A plain thicker dust layer (`trials/B3-…`): a fat band. Not kept.
- **Blind test 2**: all 7 caught, a little less surely; the sky passes. Stopped mending here: the open faults are
  in `PLAN.md` section 4.
- **Times** (4 cores, no graphics card): finished galaxy 81 to 117 s; working 53 s; "draft" 49 s (the kit's fixed
  work, not the gas bits: a fast draft is unproved); a 1,916 x 1,118 picture 25 to 45 s, 958 x 559 9 to 16 s.
  Today's app on the same machine (software graphics): 3 to 14 minutes a picture, the close view 33.

## 5. Trial C, and the hand-over (22 December)

- **Trial C** (`kit/rolloff.py`, `trials/C-young-light-and-white-highlights.jpg`): young stars 2.5 times brighter,
  old light 0.8, a slight white balance, and bright parts losing colour toward white (the hue-keeping stretch made
  every highlight orange). Blue-white arms, cream-white middle: far nearer Hubble's pictures and the reference.
  **Kept; the proof sheets predate it and are too brown.** So colour is not a user's choice of warm or cool
  (`decision-colour.jpg` is kept only as a record of that mistaken framing).
- **Round 2 is owed** (the parent's reading, 22 December): rings and wood grain come from clumps that live the whole
  history; arms must be broad bands of young light; dust must be threads; edge on needs lumps. What to try is in
  `PLAN.md` section 8, "The next round". Order: the gas picture alone; then the Milky Way from above and at 55
  degrees beside the reference; then edge on; then the kinds and a third blind test.

## 6. Round 2 (22 and 23 December): the history as gas dynamics

Kit: `kit2/` (`found.py` the foundation from the app's own arm courses, `dyn.py` the history, `make2.py` the made
galaxy, `glx2.py` and `shot2.py` the photograph, `layer.py` one layer alone, `pair.py` beside today's and the
reference). The Milky Way's arms are the app's (`export-arms.ts` writes `mw-arms.json`: seven courses, the bar).

- **R1. Real forces in place of round 1's rules** (`dyn.py`). Parcels move under the disc's pull, the arms' wave and
  the bar (turning patterns; the arms end where the design puts them), pressure, shocks (a parcel that runs into a
  crowd takes the crowd's motion), the gas's own gravity, star birth and the newborn's push. First gas picture
  (1 million parcels, 44 s): lanes on the arms' inner edges, a ring round the bar, bar lanes, feathers, by
  themselves. **Kept: this replaces round 1's history.**
- **R2. Gravity and the newborn's push by strength**: gravity 2 = beads on strings (not kept); push 1 = round
  bubbles, "pearls" (not kept); gravity 0.4, push 0.3 = threads and feathers (kept).
- **R3. Random speeds per parcel** (2 to 3 km/s a step): washes the structure out, pink in bead strings. Not kept.
  **Shared stirring** (a push neighbours share, four sizes, renewed every 20 Myr): 1.0 = a fleecy galaxy (arms gone:
  kept as the fleecy kind's setting), 0.3 to 0.45 = ragged lanes with feathers on bold arms. Kept at 0.3.
- **R4. Why the dust was orange lace**: half the old stars lie in front of a thin dust sheet, so no lane gets dark.
  Mends kept: the dust layer's real thickness, a soft envelope round the threads (0.1 kpc, a third), a greyer law
  (0.8 / 1 / 1.25), old stars' layer 0.2 kpc. Lanes are then dark brown and ragged.
- **R5. Each layer alone** (`layer.py`): glowing gas was strings of equal dots (now: lit gas, brightness as gas
  density squared within a cluster's reach, star birth in unequal complexes: ragged and unequal); stars were flat
  white patches ("plates" again: old clusters too tight and too bright); dust on old light alone already reads as
  a photograph.
- **R6. The bar**: its light 4 times stronger and longer; no star birth inside 3 kpc; the gas ring inside the bar
  (an "eye") taken out of the dust.
- The app's own view of the Milky Way: camera from above, turned 180 degrees (the Sun below the middle).
- **R7. Star birth law was far too steep** (a parcel's chance rose as density to the 1.5 on top of the parcels' own
  crowding): all young light in a few saturated patches. Now a chance rising as density to the 0.6 above a
  threshold. **A cloud that bore a cluster is spent for some 40 Myr**: without it dense clumps bore stars for the
  whole history at one place (the flat white patches). Young groups are loose, lopsided, in five sub-groups;
  glowing gas takes its shape from each cluster's own stars times the gas squared, and stands taller than the dust.
  First pair that stands in the reference's family: `trials/R2-01-from-above-pair.jpg`, `R2-01-tilted-pair.jpg`
  (2 million parcels, made in 176 s, a picture 30 s). Open: a clean oval rim, the middle burnt out with faint nested
  rings, pink too much on the outer arms, the arms' pale band airbrushed.
- **R8. Quality levels differ in look**: at 3 million parcels and half the step the threads are finer and the lanes
  fainter than at 2 million (the standard since: `mid`, 2 million parcels, 1 Myr steps, made in about 155 s). The
  plan must make draft and finished share the dust's strength (open).
- **R9. The middle**: bar light that climbs to a small bright heart (no flat top); dust cleared inside 2.3 kpc.
  Outer arms break into patches (`patch` 0.9). Standing pair: `mw@Q`.
- **R10. Close in beside M51 and M83 at the same scale** (10.7 pc a pixel): ours is salt-and-pepper grain (every old
  star a point), dust soft, pink dull. Photographs: smooth cream light, crisp brown webs, vivid pink with white
  hearts, little grain. Next: steeper brightness law for old points, sharper dust (children of parcels and a
  sharpening move), brighter hearts.

**R11. Finer dust on demand, soft and sharp stars.** For a close view the dust and glowing gas of the part in
view are rebuilt finer from the parcels' children (`make2.local`). Faint young stars are drawn as a glow, only
the bright as points. Whole view: bar drawn narrower, pale arm bands bolder (`trials/R2-02-from-above-pair.jpg`).
Verdict: whole view holds beside the reference; close view better but still speckled, dust soft, pink dull.

**R12. First edge on and 75° (`trials/R2-02-tilted75-and-edge-first.jpg`).** 75° reads as a real tilted
spiral. Edge on fails: the middle is a wide white slab with a glow far above the disc, the lane is a thin even
line, young stars smear into blue plates. To mend next.

**R13. Edge on mended (`trials/R2-03-edge-on-and-above.jpg`).** Three causes found. (1) The camera kept the
from-above exposure, so the piled-up light was a white slab: the exposure now falls toward edge on, as a
photographer's would. (2) The lane was an even line: the gas layer is now uneven (puffed in places, thicker
outward, a few wisps thrown high). (3) Measured: the gas layer had come out twice as thick as meant (0.12 to
0.17 kpc against 0.07; the young stars' push lifts it), so the lane hid the whole star layer: heights × 0.6,
old stars' thick share 14 → 22 %. Young stars kept inside the gas (no blue plates). Verdict: lumpy brown-black
lane inside a visible star layer, middle above the disc, no orange glow; 84° has the dark near side and clean
far side. From above not harmed (the lanes stay dark). Still: a flat grey sheet of thick-disc light.

**R14. The other kinds are the same method with other dials** (`make2.KINDS`). First two-armed galaxy
(`trials/R2-04-two-armed-first.jpg`): reads as a real grand design at first glance; lanes a little too clean a
ribbon, the space between arms an even fog.

**R15. Lens-shaped and ragged kinds (two tries each).** First: blue-white fog and rays. Cause: a kind with few
young stars got few clusters but the same number of star points, so each cluster was a streak of thousands.
Mend: fainter stars, not fewer clusters (`star_lum`). Lens-shaped now reads as NGC 7049's kind. Ragged: better,
still a tidy swirl, not a loose swarm; left there (budget of two).

**R16. Close view: the finer dust must cover the whole frame** (it covered a part: bare straight-edged bands,
`r2-2-close.jpg` before the mend). Sharp star points only for the truly bright (`sharp_over` 8 → 30): less sand.

**R17. The blind tests (`BLIND.md`, round 2 of the study).** 7 of 7 of ours named, no photograph miscalled.
The critic: plainly better than today's, not beside the reference. One mend round after it
(`trials/R2-05-after-the-judges.jpg`): bar light with a softer, longer fall (no flat plate), more old light and
less young (warmer inner disc), pink less even. A gain, kept; the judges' deeper marks stay (arms as rings, dust
as beads, pink on every bead). The proof sheets are drawn after this mend; the judges saw the pictures before it.

## 7. Round 3 (22 December): the Milky Way from above alone, beside the reference

Kit: `kit3/` (`dyn3.py` the history, `found3.py` the foundation in physical units and the history kept on disc,
`make3.py` dust, stars, glowing gas, `glx3.py` and `shot3.py` the photograph, `look.py` one whole picture with its
values). Mark: the whole picture at 1,916 × 1,118 and `kit2/pieces.py`'s sheet. Baseline here: round 2's Milky Way
made again (198 s, a picture 40 s).

- **S1. The laws in physical units (kept).** Gas in solar masses per square parsec (10 at the Sun, 18 at 4.5 kpc,
  6 × 10⁹ in all); pressure, gravity, star birth and the spent clouds written in them and in parsecs. The level is
  the softening h alone (mesh cells h/2, step h × 12.5 Myr/kpc); random fields are made on fixed meshes. **Proof**:
  h 80 pc with 2 million parcels (118 s) and h 40 pc with 8 million (19 minutes, two jobs sharing the processor)
  give the same galaxy, the fine one a sharper copy: the same lanes in the same places (`trials/R3-01-…`).
- **S2. A cloud's life (kept).** Gas within a newborn cluster's reach (none for the least clusters, 25 pc at mass 3,
  110 pc at mass 300) is torn for some 25 Myr: it bears no stars, pulls on its neighbours at 15 %, and gets ragged
  kicks its neighbours share (10, 8, 6 km/s at 0.3, 0.1, 0.04 kpc, renewed every 5 Myr). No round push from the
  cluster. First try wrong: the reach was 120 pc for every cluster, two thirds of all gas was torn and no cloud
  formed (smooth scalloped gas). With the reach by mass a quarter is torn. **The beads are gone at both levels**:
  lanes are ragged fronts with threads and feathers. So the beads were the spent cloud that stayed, more than the
  mesh.
- **S3. Star members (kept).** Each cluster's stars are born as free bodies (6 for a unit of mass, in sub-groups
  with 4 km/s between groups and 3 km/s within) and move in the galaxy's field: 8 million in all. Drawn by age
  (`trials/R3-02-…`): the newborn sit in knots on the lanes, those of 10 to 50 Myr in a band 0.3 to 0.5 kpc wide
  beside them, the older in broad bands and through the inner disc. Near the pattern's own turning (11 kpc) all
  ages stay on the arm: two bright tubes at the rim (mended in S6).
- **S4. Dust in real numbers (kept).** Optical depth 0.055 for a solar mass per square parsec, richer inward
  (0.05 dex a kpc), no law bent by hand; the layer scaled to 45 pc (rms); children of each parcel laid along the line
  of its ten nearest neighbours (long along a thread, narrow across). The dust reads at once as thin brown threads
  and see-through mottling in place of black chains; the colour rings fall in the reference's family without tuning
  (156/136/143 and 80/76/91 against 134/118/123 and 76/75/93).
- **S5. The camera (kept).** A tone curve with a long shoulder (asinh, knee 0.15, white 9): no pixel is white; the
  bar's light mended in the march (round 2's stood out of the disc as a pillar: its height now falls as the disc's).
- **S6. The older generations as points (kept), and what did not work first.** The history holds only 270 Myr of
  stars; the light of those before (0.3 to 1 billion years) was first added as a smooth share of the old disc (a
  haze with thin arms, `trials/R3-03`), then as 12 million even points spread 0.22 kpc round the history's oldest
  members (broad pale bands with dark gaps, but airbrushed, `trials/R3-04`), then as 400,000 groups of very unequal
  size grown from old members and drawn out by the turning, with a third of their stars loose (`trials/R3-05`:
  bands with body, still soft, a combed look in the gaps). Kept: the groups, with a steeper brightness law and
  half the points (slope 1.35: few bright points carry the light, so the bands are speckled, not fogged).
- **S7. Gas that is colder where it is denser (kept; the round's largest gain).** With one temperature the fine
  gas is smooth sheets behind sharp fronts (`trials/R3-01`, right). Pressure rising as density to the 0.6, and
  stirring down to 50 pc: the whole disc becomes a web of ragged threads and knots, no beads
  (`trials/R3-06-gas-colder-when-denser.jpg`). 8 million parcels, h 40 pc, 18 minutes alone on 4 cores (an hour
  beside other jobs).
- **S8. Dust strength, pink, rim.** Real dust strength (0.055) on this gas is hardly seen from above; doubled
  (0.11: the threads are denser than the mesh shows). Pink: power as mass to the 1.3, size as power to the 0.33,
  glow for 10 Myr, shape the gas's own (power 2.6): unequal and ragged; before that round balls ("Christmas
  lights"). Star birth thinned outward and the young light faded beyond 9.5 kpc: the two rim tubes are weaker, not
  gone.
- **S9. The first fresh critic (on `trials/R3-07-whole.jpg` and `R3-07-pieces.jpg`), worst first, its words**:
  "Core: a blown-out white oval with odd dark squiggles inside, like a smudged thumbprint." "Pink nebulae: round,
  same-sized glowing dots strung like beads on thin lines." "Arm shape: near-circular rings of even width, like
  grooves on a record." "Dust: thin brown hairlines drawn along the arms; the reference has broad, billowing,
  mottled dust banks." "Colour: one lavender-grey from the middle to the edge." "Outer edge: a hard rim against
  pure black on the right." "A soft white fog patch and an orange-brown smudge at the bottom; the even salt-grain
  speckle looks procedural." Equal or better: "individual stars are crisper", "the surface is sharp, where the
  reference looks painted", "the star-forming ridge on the lower-right arm is convincing". Verdict: "No: the core,
  the bead-string nebulae and the ring-like arms give it away at a glance."
- **S10. One mend after the critic (kept; not seen by a critic).** No dust inside 2.5 kpc (the squiggles were the
  gas ring inside the bar), a warmer narrower bar and old light (gold middle, blue rim), dark bays beside the
  bar, ragged pink, a farther fading old disc. `r3-1-milky-way.jpg`, `r3-2-pieces.jpg`, `r3-3-close.jpg`.
  Ring colours now 234/209/201, 158/132/136, 86/78/91 (the reference 221/194/176, 134/118/123, 76/75/93); no
  pixel white.
- **Not done in this session** (it ran out of room): the run at h 20 pc with 32 million parcels (estimated 3 to 5
  hours here); a critic on the last mend; the blind test; the close view beside M51 and M83 (only beside round 2's:
  finer threads, an even salt of stars, pink still strung on the lanes); a fluid on a grid (not needed: parcels
  make threads).
- **Still wrong, by my own eye, worst first**: the middle is a pale oval, not a long bar with arms from its tips;
  the arms read as rings (the courses; the two strong arms help less than hoped); pink sits on the lane like a
  necklace (star birth happens only in the shock); the dust is hairlines, not banks with body (the dense gas is
  thin threads: it needs the cold clouds' width, or a thicker layer); two bright tubes at the rim where the
  pattern turns with the stars; the rim on the right is cut.

## 8. Round 3, second part (22 December): bold arms, the bar, two critics

Kit: `kit4/` (`found4.py` the foundation with broad arms, `dyn4.py` the history with ripening clouds, `make4.py`
the light, `look4.py` the layers of light exposed apart, `shots4.py` tilted and close, `sheets4.py` the sheets).
Mark as before: the whole picture at 1,916 × 1,118 and the pieces sheet beside the reference. Coarse history 3
minutes, fine 20; a made galaxy 80 s, a picture of its three layers 2 minutes.

- **T1. Arms as broad waves (kept).** Each arm's well has its own width: the two strong arms 0.8 kpc (spread),
  the weak ones 0.3 to 0.4; no strength of the strong arms inside 4.2 kpc; the pull fades to nothing within
  1.5 kpc of where the pattern turns with the stars (11 kpc). Gas alone (`trials/R3-08`, middle): broader banks
  along the two strong arms; **the two bright tubes at the rim are gone**. The newborn still sit on the lanes.
- **T2. A cloud ripens before it bears (kept).** Gas must have been dense for 10 to 40 Myr (each parcel its own
  time) before it may bear stars, and may then bear at lower density. Newborn alone (`trials/R3-08`, right): ragged
  groups across the bank, **no string**. So the necklace was star birth at the instant of the squeeze.
- **T3. Which light carries the picture (kept).** The three layers exposed apart, each through the dust: in the
  disc the smooth old light was 60 % of all. With old × 0.45, stars × 2, a steeper tone curve (knee 0.6) the arms
  stand out and the gaps darken (`trials/R3-09`, lower row). Highlights keep their colour (cream, not white).
- **T4. Stars past their first youth follow the arms' wave (kept; the largest gain).** A second, broader field
  from the same courses (1.1 kpc for the strong arms): the old light swells by up to 1.5 times on it, members older
  than some 50 Myr and the older generations' groups are weighted by it. **Bold bands with dark gaps**
  (`trials/R3-10`). First try too strong (a near ring of two white bands, weak arms gone): the weak arms got
  light weights of their own (0.6 to 0.9), the floor was raised, the wave made ragged at 2 and 0.6 kpc and more
  uneven along each arm.
- **T5. The disc's reach, the speckle, the colour (kept).** Arms and young light now fade between 11 and 19 kpc
  (they ended at 10: the disc was smaller than the reference's); a faint far haze; more of the stars drawn as a
  soft mottle, fewer as salt grains; the older generations warm inside 3 kpc, blue-white beyond 9. No dust beyond
  16 kpc (the black cracks in the outskirts).
- **T6. Pink.** The gas's own shape (power 2.6) drew loops at the fine level (shells round torn clouds); power 1
  drew round balls (not kept, as in the first part). Kept: a young cluster's glow is shared among its own stars
  where they are now (groups within groups), each unequal: ragged knots of mixed size.
- **T7. Dust with body (kept, by eye).** Strength 0.15 (the real number 0.055; the first part had 0.11), the layer
  65 pc. The share that falls outward was already in the kit (0.05 dex a kpc).
- **T8. The middle: five tries, not solved.** (a) A long thin bar as flat light with a steep climb, a small
  heart: better than the oval. (b) No dust inside 2 to 2.5 kpc: an egg with a hard rim. (c) Dust kept: a whorl of
  thin loops (the gas inside the bar turns in closed loops). (d) The loops blurred: a soft target; not kept. (e) A
  bar pull a third as strong (a coarse history): the same ring and whorl. Kept: (a) with dim bays beside the bar
  and dust from 2.2 kpc. **The cause is in the history**: the kit's bar sweeps the gas into an oval ring round
  itself, and between the bar's reach and the arms' start nothing leads gas from the ring to the arms.
- **C1. The first critic (on a state before T5 to T8's last tries), worst first**: "a smooth cream oval with a hard
  rim, like a clipped egg with thin brown scribbles"; "the disc stops abruptly against pure black"; "nearly closed
  concentric rings"; pink "same-size round blobs ... like beads on a string"; dust "thin, even-width brown lines,
  drawn like pen strokes"; "airbrushed lilac-white with a uniform sprinkle of white dots"; "a flat tan-brown wash,
  then lilac". Good: sharp sky stars, "palette family ... plausible", "crisp thin lanes hold fine detail". No.
- **C2. The second critic (on `trials/R3-13-whole-fine.jpg`, `R3-13-pieces-fine.jpg`), worst first**: "Core: a
  flat, cream, blown-out oval with a hard rim and a thin brown curl drawn across it"; "Right edge: the disc stops
  at a hard white, scalloped rim and drops to pure black"; "concentric shells around a hole, like onion rings";
  dust "thin, dark brown, even-width squiggles like cracks or veins"; pink "round, same-size, speckled pink blobs
  sprinkled evenly"; inner disc "a smoky brown-mauve wash with tree-ring banding"; outer left "grey smears and
  streaks like motion blur"; "almost no true blue". Good: "fine crisp filaments in the bright lower-right arm, and
  natural lopsidedness with no repeated stamp". **Verdict: no** ("the hard-edged, flat, cream core inside
  ring-like shells"). **Against today's app: "plainly better"** ("real cloud structure and depth").
- **Tilted 55° and close** (`r3-4-milky-way.jpg`, `r3-6-close.jpg`): tilted it reads as one body in space. Close
  (8 pc a pixel) beside M51 and M83 it is soft and airbrushed where the photographs are a crisp web: the soft
  mottle that helps the whole picture hurts here. Not shown to a critic.
- **Not done**: the blind test (two critics said no; a blind judge would name it); the level of 20 pc; the other
  kinds.
- **Still wrong, worst first**: the middle (above); the right rim of the great arm ends hard against black; the
  arms still read as shells (the tight courses; the two strong arms wrap more than once round); dust lanes thin
  and even beside the reference's broad mottled banks; pink too even; little true blue; the close view soft.
- **Guesses for the next try, none proven**: a bar and arms as one pull (the strong arms' wells reaching the
  bar's tips, so that gas streams from the ring into the arms) or the bar's pattern turning with the arms'; the
  great arm's light fading outward across its width; dust drawn from the gas at two sizes (threads and the bank
  round them); point sharpness chosen by the view's scale (soft from afar, sharp close in).


## 9. Round 4 (22 December): two ways of making the detail, compared

Why: four sessions of the made history ("way A") each mended named faults and met new ones; a fresh critic said no
every time. By the user's rule (no long rounds of tuning) the parent session thought again: A composes badly (rings,
shells, an egg, tubes), its dust is lines (a flat fluid's shocks), it cannot be sharp close in (40 pc), and every
change of composition costs minutes. So the other way, done properly: **way F: the design sets the composition,
shaped random fields give the detail.** Kit: `kit5/` (`make5.py` the galaxy, `look5.py`, `shots5.py`, `sheets5.py`,
`blind5.py`); it hands kit4's camera the same things `make4` does, and the camera is kit4's, unchanged (one
exception, T9). No history is run. Run inside `kit5/` with `GLX_OUT` (and `GLX_PHOTOS`) set: `python3 make5.py f10`
(77 s; `N=1024` for a draft in 21 s), `python3 look5.py f10 F10`, `python3 shots5.py f10` (`nearer` for 2.7 pc a
pixel), `python3 sheets5.py f10 F10`, `python3 blind5.py <picture>`.

**What F is** (all in `make5.py`):

- *Composition* from the app's own courses (`found.mw_strands`), the app's weights with the two great arms at 1.25:
  for every arm the distance across and along; gas rises sharply on the inner edge (the lane) and falls slowly
  behind it; gaps along the arm; places pushed about by eddies of every size (so no lane follows its course to the
  letter); two faint lanes on the bar's leading edges; bays empty; a ragged rim. Old light: kit4's.
- *Detail*: the dust's density is the composition times e to the power of a sum of 8 random fields (1.5 kpc down to
  37 pc, each 1.7 times finer and weaker), in three dimensions, asked at any place (gradient noise from a hash: no
  grid, no tile, nothing repeats); each size turned back by the disc's turning for its own short life only (35 Myr
  at 1 kpc, 5 at 50 pc, never past a shear of 1.8); its coordinates swirled by a third of its size; three tenths of
  each as ridges (sheets in 3D); finer sizes stronger where the coarser are dense. A heaving layer of 65 pc.
- *Stars by process*: 1.4 million clusters born where the gas is dense (the column to the power 1.3, ten times
  fewer for ten times heavier), over 300 Myr; a complex bears within a few Myr; each carried away from the lane
  since its birth; its stars spread and shear (kit4's `stars3` draws them). Young clusters open holes in the dust,
  dense gas giving way last. Pink: each young cluster lights the gas round it, shaped by the gas there.
- *Close views*: the same fields asked finer for the part in view, more sizes added below (to 22 pc at 8 pc a
  pixel, to 7 pc at 2.7 pc a pixel).

**Times** (4 cores, no graphics card): a galaxy 77 s (the arm maps 30 s, the fields 32 s, stars 10 s); a draft at
half size 21 s; A's history took 20 minutes and its galaxy 80 s more. A picture, as before, 2 minutes.

**Trials, in order**:

- **T1. First whole picture (not kept as it was).** Flat lilac-white arm bands with hard edges; the inner disc
  buried in brown (gas as rich as round 3's, floor 0.28); round black holes in the dust (holes too strong); the
  bar's lanes one squiggle with a loop. The gas alone: the detail (spread 1.1) hid the arms.
- **T2. Less gas between arms, weaker holes, the arms' pattern no clockwork (kept in part).** Softer; pink in
  ragged knots. Still flat white bands at 8 to 10 kpc.
- **T3. A draft size (kept).** Half the cells and a quarter of the stars: 48 s for galaxy and picture. A draft is
  not a small copy of the full picture (other fields by lot, softer): good for composition, not for texture.
- **T4. Lanes with scalloped edges (mended).** The push on the places came from fields of one size: a wave of one
  length along every lane. Fields of every size (a power law) cured it.
- **T5. The layers apart (the round's most useful look; `trials/R4-02-F-layers-apart.jpg`).** The old light alone
  through F's dust: banks, clumps and threads, **dust with body**. The young stars alone: smooth flat bands and a
  hard ring round the bar. So F's dust is good and is buried by its star light.
- **T6. Why the bands were flat (mended).** With one pattern speed for the arms, stars of every age stay on the
  lane where the pattern turns with the disc (11 kpc) and drift far from it further in: a white pile at 9 to
  10 kpc. Replaced by: stars leave the lane at one speed across the arm everywhere (12 pc a Myr), each complex a
  little sooner or later. Kit4's weighting of older stars by the arms' wave doubled what the drift already does:
  turned down (power 0.3). `trials/R4-01-F-first-whole.jpg` is this state.
- **T7. The ring round the bar (mended, not gone).** All arms began to bear stars at one radius, and 300 Myr of
  drift drew that into a clean circle. Star birth now rises slowly between 2.4 and 6.9 kpc and follows the arms'
  gas; the bays less dim (0.35). The inner disc still ends at a plain edge where the innermost lane runs.
- **T8. Pink (two tries).** Kit4's pink on F's clusters: round balls close in (F's young stars have not drifted
  apart as the history's had). Own rule: a reach by mass and age, the glow shaped by the gas within 60 pc: first
  too strong and blotted with hard edges (gain 1.5, power 1.8), then gain 0.6, power 1.
- **T9. The close view (8 pc a pixel).** First: airbrushed stars (the camera's soft mottle of 40 pc, the fault
  named in section 8), one blown white band, soft dust. The camera's mottle now follows the view's nearness
  (40 pc from 36 kpc up, 10 pc from 9): stars as grains. This is the one change to the camera, and A would gain
  from it as well; A's close picture was not made again (its history is not kept).
- **T10. Last mends before judging.** Star birth less steep and less uneven (power 1.3), dust strength 0.2, a
  star's streak stops growing after 60 Myr (parallel streaks close in looked like brush strokes).
- **T11. Nearer still (2.7 pc a pixel; `trials/R4-04-F-nearer-2.7pc.jpg`).** The fields drawn down to 7 pc for a
  part 5 kpc wide, in a minute. Made, not judged: the galaxy's 12 million star points are too few for so near a
  view, so the test of "sharp at any nearness" is of the dust alone and is not proven by this picture.

**The comparison** (A: `full/r3b-*`, as round 3 left them; F: `full/r4-F-*`; sheets `r4-1-two-ways.jpg`,
`r4-2-pieces.jpg`, `r4-3-close.jpg`):

- **Blind test** (`blind-3.jpg`, `BLIND.md`): A, F and today's app among 7 photographs, one judge. **All three
  named, no photograph miscalled. F was the easiest to tell (97 % sure), then A (93 %), today's app the hardest
  (80 %).** F: "smeared, brush-like streaks around the core and flat white painted arm bands", "hot-pink blobs all
  the same hue". A: "hard-edged pasted-looking core and a thin pencil-line dust lane looping round like a drawn
  stroke". Today's: "same-sized confetti dots sprinkled evenly". All three: centred, round, no far galaxies.
- **A fresh critic on F beside the reference** (quality, not likeness): **no.** Worst first: "flat, blown-out
  lilac-white slabs with cut edges, like spilt paint"; the middle "an empty, smooth cream bowl"; pink "hard-edged
  neon discs ... like stickers"; "straight combed streaks all running one way ... motion blur or brushed metal";
  the bar's dust "a row of short parallel dashes, like claw marks"; "a sharp-edged dark ring where the cream middle
  meets the arms"; the outer disc "dies into pure black too soon". Good: "the fine star grain in the arms close
  in", the tilted view "holds together". Marks: brush strokes strongly, repeating dashes, even speckle, softness
  in the middle and between arms, hard outlines, balls; no marbling ("that is A's mark").
- **A against F, the same critic**: from above A ("texture and colour change everywhere; F has empty zones and
  slabs"); tilted F, narrowly; close in A; dust A ("but its thin black lines look like cracks"); stars even;
  middle F slightly ("a real bar shape but empty"); rim A slightly. **"Work further on A: its faults are local ...
  while F's are in its basic substance (flatness, slabs, streaks)."**
- **My own eye**: agreed on the whole pictures. F composes as told (bar, bays, lanes where the design puts them,
  no shells, tubes or egg) and its dust under old light has body (T5); its star light is its weak part: bands with
  no grain of their own, streaks, a blank inner disc. Close in both are far from M51 and M83.

**Result: F, as built in this round, does not beat A; by the blind judge and the critic it is the worse picture.**

**What is proven and what is not**: proven: F is made in a minute and a draft in 20 s; the design's composition
comes out as designed; fields turned by age do not marble or wind; the named faults of F's picture. Not proven
(my reading only): that F's faults lie in its stars and pink and not in its dust (the critic judged whole
pictures; T5 is my eye alone); that close views can be sharp (T11). Not tried, for want of room: **the two
together** (A's stars and placement with F's dust fields below the size of lanes), which the layers-apart look
and the critic's split (A for placement and texture, F for the middle's shape, the grain and the speed) both
point to.

**Still wrong with F, worst first**: flat star bands (stars born by a smooth rule have no grain of their own);
streaks of sheared stars all one way; a blank inner disc; pink as flat discs; the bar's lanes as dashes; a plain
edge round the middle; the outer disc ends too soon.

**After the judging: the parent session's eye on the first picture, and one trial of it (T12).** Its main point: A
and F alike read as rings because between 4 and 10 kpc five or six of the app's courses run 1 to 1.5 kpc apart and
our bright bands are 2 kpc wide: bands wider than gaps. Asked: few bright arms, never two closer than some 3 kpc,
widths by the room, dark gaps, the disc out to 18 kpc.

- **T12. A cast of few bright arms (kept as a trial; `trials/R4-05-F-a-cast-of-few-bright-arms.jpg`).** Perseus the
  great arm (1.25, band 0.8 kpc), Norma–Outer and Scutum–Centaurus next (1.0 and 1.1, 0.6 kpc; Scutum–Centaurus
  fades at 9.5 kpc, before it nears Perseus), Sagittarius thin (0.6, 0.35 kpc), Orion and the two unnamed as faint
  spurs (0.25); star birth and dust out to 19 to 20 kpc. Run: `python3 make5.py c2 weights=[1.1,1.25,0.6,1.0,0.25,
  0.25,0.25] wold=[1.2,1.3,0.6,1.1,0.3,0.3,0.3] sigma=[0.6,0.8,0.35,0.6,0.25,0.25,0.25] sig_old=[0.7,0.9,0.4,0.7,
  0.3,0.3,0.3] arm_end=[9.5,0,0,0,0,0,0] sf_out=20.0 dust_out=19.0`. A draft in 26 s showed it, the full picture
  confirmed it: **the galaxy fills the frame and reads as arms** (a great outer arm sweeping round with a dark gap
  inside it, fainter bluer sweeps beyond), where every picture before read as a ring. By my eye alone; no critic
  and no blind judge saw it (no room left). Still there: one bright ring at 6 to 7 kpc where Sagittarius, Norma
  and Scutum–Centaurus still run together, the flat patches on it, the streaks, the blank inner disc, the bar's
  dashes. The parent's other points (2 to 7: plates, the middle's edge, mottle in the inner disc, pink as many
  small knots, the stars' own mottle) agree with the critic's and are not mended.
- **What this shows**: the cast, not the way of making the detail, decides "rings or arms", and F tries a cast in
  half a minute. The rule holds for A as well, where a cast costs 20 minutes.

## 10. Round 5 (22 December): the new way's star light and arms mended by their causes

Why: round 4's three causes (section 9's end; `docs/streams/galaxy.md`). Kit: `kit5/make6.py` (takes `make5`,
replaces only what changes), `look6.py` (the picture, its layers apart, the amounts), `shots6.py`, `sheets6.py`,
`blind6.py`. The camera is kit4's, unchanged. Run inside `kit5/` with `GLX_OUT` and `GLX_PHOTOS` set:
`python3 make6.py b4 "layout='b'"` (2 minutes; `N=1024` a draft in 30 s), `python3 look6.py b4 b4`,
`python3 shots6.py b4`, `python3 sheets6.py a4 b4 b`, `python3 blind6.py <a's picture> <b's picture>`.

**What changed in the making** (all in `make6.py`):

- *Stars of an age are born in the gas of that age.* Ten groups by age (0–4, 4–8, 8–14, 14–22, 22–35, 35–55,
  55–85, 85–130, 130–200, 200–300 Myr), births by the group's length. A group's birth field is the same
  composition with the detail drawn afresh for every size whose life is shorter than the group's age (a thin
  sheet through the layer, sizes thinner than the layer evened out), and its own unevenness field; the youngest
  group is born in today's dust column. Then carried as before. A cluster's stars are a round patch that grows
  with age; no streak past 20 Myr (the stars' own circling mixes it away).
- *The stars of 0.3 to 1 billion years* are an even blue-cream haze over the whole disc, faintly mottled, a little
  stronger on the arms; no longer groups strung on the oldest clusters.
- *Amounts*: the old light's arm wave 0.45 (was 1.1); the old disc reaches further out (`mid_disc` 0.35, `outer`
  0.4); young light 0.33 (was 0.4), the haze 0.22 (was 0.6).
- *Arms*: stars leave the lane at 8 pc a Myr (layout a) or 14 (layout b, bold bands), so the bright part of a band
  (stars under 60 Myr) is 0.5 to 0.8 kpc. **Layout (a)**: the app's courses, cast as T12, the ring at 6 to 7 kpc
  undone (Sagittarius, all but a circle there, faint; Perseus bright only from 7 kpc; Norma–Outer lesser).
  **Layout (b)**, by rule, traced from nothing: the app's bar; two like great arms from just beyond its tips
  (5 kpc), pitch 11.2°, one turn and a little, to 19 kpc, fading; two lesser thin arms between them from 3.8 kpc;
  a short spur 0.4 kpc outside the Sun's place. At the Sun's direction the arms cross at 5.5 (great), 6.6
  (lesser), 8.6 (spur) and 10.2 kpc (great): the Sun at 8.2 lies in the gap. Every course wanders by lot.
- *The middle*: star birth begins at the bar's ends (a ragged ramp from 2.3 to 4.8 kpc, was 2.4 to 6.9); seven
  thin ragged dust courses by lot spiral into the heart; the bar's two drawn lanes left out; gas and star birth
  between the inner arms (floor 0.18, was 0.07).
- *Pink*: a knot's width by its cluster's mass and age (4 to 80 pc), its brightness by a steep law of the mass,
  overlapping knots lit once, the shape taken from the gas within 60 pc.

**Trials, in order**:

- **T1. Births by age groups (kept; `trials/R5-01-F-young-light-alone-and-whole.jpg`).** The young light alone:
  knots and patches strung along the arms on a grainy haze; the combed streaks gone, two or three white patches
  left. A helper on GALEX's ultraviolet M51 and M83: "strings of beads on a faint, thin ribbon", haze a tenth to a
  quarter of the arms (M83 a third to a half), arms a third to a half of the gaps. Ours agrees in kind; our haze
  was too strong (turned down after).
- **T2. Amounts measured (kept).** By one measure (`look6.amounts`) on ours and on the reference: ring means
  230/198/187, 127/109/113, 73/65/80 against 222/195/176, 138/121/125, 90/88/105; gaps to arms 0.65 against 0.67.
  The parent's first marks (under 0.5 % near white, gaps at most half the arms) are stricter than the reference
  itself; the reference by this measure is the mark.
- **T3. Star birth from the bar's ends, dust into the heart, two layouts (kept; `trials/R5-02-F-two-layouts-draft.jpg`).**
  With birth ramped up only by 6.9 kpc the inner 7.5 kpc had no arms. Both layouts read as spirals in draft.
- **T4. Pink, first try (not kept; `trials/R5-03-F-pink-as-like-discs-not-kept.jpg`).** A smaller reach and a
  steeper law of brightness: rows of like magenta discs. The cause: brightness unequal by a thousand, so every
  knot blew out to the same disc.
- **T5. Pink, second try (kept).** Equal glow a square parsec, width by mass: small ragged knots on the lanes.
- **T6. First judging (a3, b3; `blind-4.jpg`, `BLIND.md`).** Three blind judges named all four of ours. A fresh
  critic on (b): no (below).
  Critic, worst first: "pale flat plate with a cut-out edge" (the whole inner disc to 10 kpc), "a ring, not a
  spiral", "hot-pink confetti", "white paint smear" (one patch in the left arm), "no bar", "dust only at the
  centre"; even speckle strong; tilted "a flat printed dish", pink "smears into short vertical rain streaks".
  The parent's eye on T1, the same day: pink rules the picture (wants a steep law, fewer, a white heart); no
  dust along the arms outside 7 kpc (the old glow must reach further out); three like arcs on the left; blue
  leaning lavender; no edge where the young haze begins.
- **T7. One round of mends for those, by their causes (kept; drafts, then a4 and b4).** Pink's brightness by a
  steep law of the cluster's mass (the many all but unseen); the old disc's glow further out and the dust a half
  stronger (lanes now show along the arms out to 12 kpc); the old arm wave 0.45; the haze weaker, wider, of
  fainter points (less salt); a longer bar in old light; star birth less steep; Norma–Outer lesser in (a); young
  blue a little whiter. **The plate**: its cause was that nothing was born inside the first winding of the arms
  (gas between arms 7 % of the arms'): gas between the inner arms raised to 18 %, lesser arms from 3.8 kpc. In
  the full pictures arms and dust wind into the middle in both layouts.
- **T8. Second judging (a4, b4; `blind-5.jpg`).** Three fresh judges: all four named again; the new way 93 %
  sure in both layouts, A 90 %, today's app 83 %. A fresh critic on (b): **no**, "a neat computer rendering ...
  closest in the close view". Worst first: "pink sweets scattered on top" (one flat colour, round dots), "a
  cream plate set in a grey ring" (the warm middle ends at the inner arm), "grey fog between the arms" (the outer
  disc smooth where the reference is mottled with broken arm pieces), "smeared charcoal dashes" (the middle's
  dust: short soft strokes of one length and direction), "a white paint patch" (lower left arm), "small and
  lonely" (fades to black too soon). Good: the colours and the middle's glow, "the fine star dust along the arms
  in the close view", the lanes on the arms' inner edges. Tilted: "a flat printed disc tipped over", pink "smears
  into little vertical drips". Close: "the best view: the star grain and the blue arm are nearly believable";
  pink "cut-out blobs with hard rims", dust "out-of-focus smears beside sharp stars".

**Amounts at the end** (`look6.amounts`; ring means from the middle outward, then gaps to arms): layout (b)
234/198/184, 141/119/123, 76/67/80, 0.63; layout (a) 237/203/190, 131/110/111, 81/72/86, 0.62; the reference
222/195/176, 138/121/125, 90/88/105, 0.67. No pixel of the disc white in all three colours.

**Times** (4 cores): a galaxy 1.5 to 2 minutes (ten birth fields add 20 s), a draft 30 s, a picture with its layers
2 minutes, tilted and close 4.

**Result**: the two causes this round was for are mended, and the pictures did not become harder to tell.
*Mended, by the layers apart and by every critic since*: the combed streaks and the painted bands are gone (the
young light is knots and patches on a haze); both layouts read as spirals with arms, not rings. *Not gained*: a
stranger's eye (93 % against today's 83 %), and the critic's no.

**What is proven and what is a guess**. Proven: births by age remove the smear (T1); the cast and the band's width
decide arms or rings (both layouts); the plate's cause (T7); three judges agree within a few points; a second
layout costs two minutes. Guesses, mine: that half of the judges' tells lie outside the galaxy (centred, whole in
the frame, an empty sky, no sensor grain: named by every judge for every picture of ours, today's app too), so
that no mend of the galaxy alone reaches today's 80 %; that the pink's roundness and its "drips" when tilted
come from the camera, which takes the glowing gas as a flat map and blurs it (the camera was not to be changed
this round); that the middle's "dashes" are the seven dust courses of T3, cut by the detail field into pieces
of one length.

**Still wrong, worst first**: pink as flat round dots of one colour (camera and rule); dust in the middle as
soft dashes, dust nowhere a branching web (step 5, the walls lead, **not reached**); the warm middle still ends
at the first arm; the disc between and beyond the arms is fog (no broken arm pieces, no outer arms past 14 kpc);
a white patch where much young light piles up; tilted, no thickness and no bulge standing above the disc; the
framing, the sky and the grain.

**Not tried, for want of room**: step 5 (the dust close in, `lead_walls.py` multiplied into F's dust); a test of
the framing guess (ours cropped off-centre with a photograph's sky and grain, in the same blind set), which is
cheap and would say how much of 93 % is not the galaxy; the two together (A's placement, F's fields).

## 11. Round 6 (22 December): dust made by flow, pink as glowing gas, the judges calibrated

Why: round 5's two weakest things (dust as dabs and dashes, pink as flat discs), and a blind test with no known
mark. Kit: `kit5/make7.py` (takes `make6`, replaces only what changes), `flow7.py` (the dust), `cam7.py` (the camera),
`measure7.py`, `bands7.py` (ours beside the reference and photographs by numbers), `piece7.py` (one piece, many
variants side by side in half a minute), `blind7.py`, `sheets7.py`. Run inside `kit5/` with `GLX_OUT` and `GLX_PHOTOS`
set: `python3 make7.py g21` (3 minutes; `N=1024` a draft), `python3 cam7.py g21 f6 layers=1` (a minute),
`python3 measure7.py g21 f6`, `python3 grain7.py f6`; tilted: `cam7.py g21 f6_55 incl=55`; close: `cam7.py g21 f6_close h=9 half=8.1
N=2048 tx=3.25 ty=5.75`, nearest `h=3 half=2.6`. Layout (a): `make7.py a2 layout="'a'"`. A thing is tried on one
piece: `piece7.py g21 out.jpg "key=value ..." "..."`, close in `near7.py`.

**The recipe as it stands** (settings' names in brackets; "suns" are solar masses, Myr a million years; all chance comes from the galaxy's
one lot, `seed`). *Made once for a galaxy*, steps 1 to 5; *for each view*, 6 to 8.

1. **The plan** (`composition7`; maps of 1,024 cells a side over 40 kpc). Arm courses from the design: (b) two like great arms at 11.2° from the
   bar's tips, two lesser between, a spur; by lot 16 spurs (leaving an arm at 32 to 48°, bending over to 9 to 16°) and 14 short pieces. Each
   course's strength wanders along its way. *Gas*: exponential, scale 8 kpc (2.5 times the stars' 3.3), 8 suns a square parsec at the Sun, thinning
   out from 11.5 to 18.5 kpc; 0.85 between the arms, plus 5 times the arm's strength in them: a steep rise where the gas comes in, a
   slow fall behind; uneven by a quarter; 40 long shades by lot within 7 kpc, every ring keeping its gas (`swirls`); the bar's path swept clear.
2. **The dust, by flow** (`flow7.py`). A hundred million parcels are laid smooth by the plan, in an uneven layer (spread 65 pc) cut in 24 slices, and
   carried by one size of flow after another, **the largest first**: 1,600 pc, each next 1.45 times smaller, down to 2.5 cells
   (10 sizes to 56 pc for the whole; 12 to 27 pc at 8 pc a pixel; 15 to 9 pc at 2.7).
   - A flow is the slope of a random field, so gas gathers in its valleys. Squeeze 0.42 x (size / 100 pc)^0.2, at most 0.65 (1: all of
     it on a line); a swirl of 0.8 of that, left and right by turns; stronger by the arms, weaker to the rim, wandering.
   - **A flow lives 8 Myr x (size / 100 pc)²**, and the disc's turning draws it out for that long: strain 5 at most, none within 1 kpc.
   - Gas has pressure: at every size the parcels scatter by 3 % of it.
   - Where the flows are looked up is bent by a slow field (60 pc over 1.7 kpc), **asked where the parcel is, not where it came from**.
   - *The arms' own flow* to the lane's line (95 % of the way in front, 70 % behind, reaching some 300 pc) comes after the sizes over 250 pc,
     and once more, unevenly, after those over 100 pc; the smallest then net the lanes.
   - *The smoke*: a second hundred million, moved only by the flows over 120 pc (squeeze 0.58, half the swirl, long-lived), in 20 pc cells
     blurred by 25 pc. It is 45 % of the gas where the gas is clearly denser than its ring's mean (0.7 to 2.1 times), **90 % elsewhere**,
     70 % within 4 kpc (there moved by the flows over 1 kpc only): threads stand only where the gas is dense.
   - Dimming: 0.2 for a sun a square parsec at 8 kpc, 8 % less a kpc outward; red 0.60, blue 1.38 of green's.
3. **Clusters** (`clusters7`, `birth7`): 1.4 million over 300 Myr, in ten groups by age; **each group is born in the gas of its own time**: the
   same flows, but those that live shorter than that age drawn afresh. Chance of birth: gas^1.15 in the arms, uneven, holding itself in where much is
   born; number as 1 / mass² from 1 to 300 suns' worth; 65 % of those under 15 Myr in ragged complexes of some 70 pc. Then carried by the turning.
4. **Pink** (`pink7`), in three dimensions: a cluster under 8 Myr lights the gas within 9 pc x mass^0.42 x (0.5 + age / 8); glow = light x d² x
   e^-d, d the gas's density over 60 suns a square parsec a kpc of depth: rims and threads, dark where too thick; hollow with age, ragged by lot.
5. **Smooth light and own points**: old stars an exponential disc with a weak wave on the arms (`old_arm` 0.45), the middle a soft spindle, a round
   glow and a heart (`middle7`); stars of 0.3 to 1 billion years a mottled haze, scale 5.6 kpc; 18.5 million faint points (light by age as
   age^-0.88 after 6 Myr), of the older of them 70 % run together into star clouds of 24 to 88 pc (`stream7`), held back where they pile up (`hold`).
6. **The star grain** (`grain7`): 97,500 points in the whole view, their number as 1 / light from 1.2 to 60; 87 % where young clusters lie, 13 % over
   the old haze; gathered by lot and toward the arms (both 0.7). Nearer, they reach down to fainter stars by nearness^2.7, so as many stand out again.
7. **The exposure** (`cam7.py`): every pixel's ray marched through the layer (steps of some 11 pc of height, never over 90 pc), gathering old light, pink and young haze apart,
   dimmed colour by colour; every point through the dust before it. **Faint stars stay sharp** (none blurred over neighbours). **The light itself is
   grain**: times exp(0.045 x √(1.6 / light) x noise of half a pixel), 16 % at most.
8. **The camera**: old 0.45, young 2.4, pink 1.6; blur 0.5 pixel; glare 7 % over 3 pixels and 3 % over 14; exposure 3.2, an asinh curve (knee 0.6,
   white 9), the brightest toward white; a faint sky with some 300 far galaxies and 150 stars by lot (`sky7.py`). The grain's and
   the sky's lots are drawn for each picture: in an app they must stay in their places.

*A nearer view* makes 2 and 4 again for the part in sight, in finer cells: the same flows, smaller ones added after them.
*Times* (Python on 4 cores): plan 21 s, dust 60 to 80, clusters 70, stars and pink 20: a galaxy in 168 to 218 s; whole view 50 to 90 s; close 6½ minutes
and nearest 8½, two at once, of which the dust 4½ and 7. *Memory*: the kept galaxy 2.2 GB (dust and pink 0.4 GB each, 2,048 x 2,048 x 24; the rest points); a view
2.8 GB while it lays its dust (its peak was not measured).

**What bought most**, by the judges: (1) stars sharp and the light as grain (46, 48): from 5 to 9 of 10 against the reference, at no cost; (2) dust
by flow, its combing cured at the cause (33) and large flows living longer (39): from named by all to named by 1 of 10; (3) as many star
points as photographs have (10, 11): the first of ours that beat today's app 5 of 5; (4) pink from the gas itself, in many small knots (10, 29). **Bought
nothing or did harm**: brighter gathered points alone, dust feathers between the arms, a brighter or slimmer bar (43 to 45).

**The middle, what was tried**: darker bays and a brighter heart (12: a slab), a spindle, a glow and a heart mixed apart (12, 22), longer or dimmer bars (26:
beams, an egg), the gas and the starlight beside it given back (27, 28), smoky shades (41), a slim bar with a nucleus (45: "a soft beam"). *My
best guess at the cause*: all of the bar's light lies above what the camera can part (253/241/238 at the very middle), so neither its shape nor its
grain can show there. Next: less exposure for the brightest part only (a longer shoulder), streaks of light along the bar, then the heart.

**Numbers fitted to the reference picture**, and what could stand in their place. None is a pixel of it; each was set beside it, by measure or by eye.

| Number | Fitted to | A rule of our own |
|---|---|---|
| twelve ring brightnesses (`lit_r`, `lit_m`) | its light by rings | **no factors, and no cut at the rim.** Measured: with them the old light is, from 3 to 17 kpc, one exponential disc of 4.35 kpc (1.3 times the design's) within -12 to +35 %, the haze one of 5.7 kpc within -17 to +21 %, which is its own rule: they mostly undo our own cut-offs. Not yet tried in a picture |
| the middle: `mid_bar`, `mid_a`, `mid_b`, `mid_glow`, `mid_glow_r`, `mid_bay`, `heart`, `heart_r`, `heart_wide` | mixed by eye beside it | the design's bar (length, width) as an exponential spindle, its bulge by share and size |
| pink's hue (`HIIA`, `HIIB` in `cam7.py`) | its pink tones, dim to bright | the lines glowing gas gives off (hydrogen's red and blue-green in their fixed ratio, nitrogen, oxygen), through the dust |
| pink's strength (`pk_gain`) | its share of pink, 1.08 % | the light hydrogen gives for the stars being born, from the design's star birth |
| shares of old and young light: `star_lum`, `gen_lum`, `old_gain`, `mid_disc`, `outer`; the camera's 0.45, 2.4, 1.6 | its colours by rings | star birth over time as the design says, each age with its own light and colour |
| star colours (`young_col`, `gen_col`, `OLDCOL`, `BULGE`) | by eye, beside it and photographs | colours of stars by age and temperature |
| exposure and curve (`ex`, `knee`, `white`, `hl`, `wb`, `hold_light`, `toe`) | its tones, its share of burnt white (0.10 %, ours 0.05) | the camera sets itself: the arms' middle light at a fixed grey, at most 0.1 % burnt. Needed for other galaxies in any case |
| layout (a)'s bright and faint arms (`CAST_A`) | its two bold arms | the design's own weights |

*Fitted to several photographs together* (M51, M83, M101, NGC 1300: ways of nature, no likeness of one): how many points stand out and how steeply they
thin out, how gathered they are, the grain's strength, how dark the lines are (22 % of the light; the reference 18, M51 23), how long a line
stays like itself. *To one photograph alone*: I looked through the code and this log and found none. The dust's three colours are near the usual law
of dust at the telescope's three filters (from memory; to be looked up).

**Trials, in order**

1. **A first piece by flow beside M51 and M83** (`R6-01`; sent to the parent): reads as made, not drawn. Kept.
2. **First wholes** (d1, g1, d2, g2): hairs, a dark crescent by the bar, slits. More spurs and pieces did not cure it.
3. **Swirl, complexes, light by rings** (`R6-02`): the light came right, the hairs stayed.
4. **Large flows first, with width** (`R6-03`, `R6-06`): bold strands far off, smeared close in. **Not kept for the cold gas
   then**; small flows first (`R6-07`, `R6-08`) gave crisp nets close in and combed hairs far off.
5. **Star birth that holds itself in** (g4, `R6-04`) and **stars by nearness** (`R6-05`): kept.
6. **g5** (`R6-10`): less salt, a golden middle, the dust too timid.
7. **The diffuse half of the gas moved by the large flows alone** (`R6-09`), clusters in complexes (g6, `R6-11`): the
   first bold smoky dust. Kept.
8. **Older young light as a stream, half the haze** (g7, `R6-12`): the first judging. Ours 97 %, the reference 92 %.
9. **Small flows that live briefly, cloudlets along the lines** (`R6-13`): the combing gone. Kept.
10. **Star grain, star clouds, ragged pink** (`R6-14`; g8, `R6-15`): points a thousand pixels 5.8 against the reference's
    5.1 (g7: 1.9). Kept.
11. **Lanes gathered a second time, clearer gaps** (`R6-16`; g9, `R6-17`): the second judging. **Ours beats today's app 5 of 5,
    the reference beats ours 5 of 5**; the bar "a slab" for 13 of 16 judges.
12. **The middle, three tries.** Two with darker bays and a brighter heart (still a slab: two bays multiplied gave the bar
    straight edges and blunt ends). The third laid every part of the light apart and mixed them beside the reference
    (`R6-18`): a spindle, a round glow, a heart. Kept.
13. **Close views of g9** (`R6-19`): star crumbs of one size at 8 pc, clusters as white fog at 2.7 pc. The grain now follows
    the camera's nearness, heavy clusters come apart into their stars. Kept.
14. **Longer threads, unequal glowing pink** (`R6-20`): large flows first again, now with little width and the diffuse half
    apart: woollier, no line that looks drawn. Kept. **g10** (`R6-21`): the heart glows; pink twice the reference's share.
15. **g11** (`R6-22`): pink's strength by measure, the old stars' rim round (the gas's wavy rim had bitten a notch out of it),
    the inner disc lighter: ring light within 9 % of the reference from the middle to 15 kpc. **The third judging: ours over
    today's app 5 of 5 again, the reference over ours 5 of 5 again; the bar named by 4 of 13, not 13 of 16. But trial 14 had
    made the dust between the arms worse**: "short dark scratches", 10 of 13.
16. **Dust drawn out by the disc's turning** (`R6-23`, `R6-24`). Beside M51 and M83 at one scale, theirs is a dense net of
    thin, long, brown lines along the arms, ours was few, thick, black, short strokes at every angle. A flow now lives as long
    as it is large (100 pc: 10 million years, 1 kpc: 100), so the turning draws the large ones into trailing strands and
    leaves the small ones be; not within the bar (there it wound rings round the heart); a larger flow added (1.6 kpc), sizes
    closer together, flows weaker between the arms; red light dimmed less (Hubble's red is a deep red): brown, not black. Kept.
17. **Stars in clouds, not an even powder** (the grain drawn from heavier, younger clusters); **the heart again** (`R6-25`): a dimmer
    bar, a small whiter heart; the bar's two dust lanes unlike each other; more faint pink knots. Kept.
18. **g12** (`R6-26`): the disc swirls, lanes run long and brown. Enlarged, the middle had a dust lane like a horn (its gas laid
    wider than the flow that gathers it), two straight light seams above and below the heart (the bar's flow reached so far
    out that its halves tore apart), and nested thin curves like a fingerprint (the turning wound too much inside 5 kpc).
    Each mended at its cause (`R6-27`). Kept.
19. **g13** (`R6-28`): the whole with those mends. **The fourth judging: over today's app 5 of 5, three of them "by far"; the
    reference over ours 5 of 5.** All thirteen judges named the inner disc's dust ("short, hair-like strokes", "combed fur") and
    ten the dust lane on the bar ("a squiggle like a crack": my last mend had made it wriggle).
20. **The inner disc, enlarged beside the reference** (`R6-30`): theirs has broad, long, soft shades with the finest threads on them
    and nothing in between; ours had only the in-between, for every middle-sized flow left a short stroke of its own. Mended:
    within 5 kpc the middle flows are weak and seven tenths of the gas is diffuse and drawn out long; two dozen broad long
    shades by lot, every ring keeping its gas (`swirls`); the bar's gas no longer swept to one line. First try too empty
    (`R6-29a`), second kept (`R6-29`).
21. **Star birth in bursts**: one stretch of an arm glows, the next has nothing under 8 million years; the star grain follows
    (`burst`). Beads on a string became clumps of many sizes (`R6-29a`, below: left new, right old). Kept.
22. **g14** (`R6-31`, `R6-33`): the best till then by far to my eye. Its heart was dull: four mixes of light (`R6-32`), a brighter, narrower one
    kept, light by rings set again (this is the camera's: no new galaxy needed).
    **The fifth judging: ours 92 %, the reference 93 %, today's app 99 %: the round's mark is met.** The reference over ours 5 of 5
    still, but four times "narrow". Named now: the middle "out of focus" (5 of 8), the disc's even round fade (4 of 8): both
    side effects of my own mends.
23. **The middle in focus** (`R6-34`, `R6-35`): the finest flows strong across the bar, so veins of dust cross it (they had been silenced
    there); half the gas there diffuse, not seven tenths; the bar's light with a little more shape and darker bays: between the
    "slab" of g9 and the "smear" of g14. Kept.
24. **A lane that is not one pen line**: close in, a faint arm's gas had been squeezed to a single long hair. The second gathering now
    varies along the way, crisp here, feathered there. Kept.
25. **The rim** (`R6-36`), the camera's business: patches wound along the turning made grooves like a gramophone record; patches of
    1 to 2 kpc read as smoke; lopsided, with wide soft unevenness only: kept (and mended in 27).
26. **g15** (`R6-37`, `R6-38`): 23 to 25 together, and a rosier pink. **The sixth judging: ours 92 %, the reference 94 %; the
    reference over ours 5 of 5 (two "narrow"); the middle named by 8 of 8.** Bars longer or dimmer beside it (`R6-39`, `R6-40`)
    read as beams or as an egg: not kept. **g14 beside g15: g14 4 of 5, "narrow" each time**: g15 has the better colour, pink,
    dust and outline, but "a milky blue haze" over the outer disc; g14 is crisper, with an even round rim.
27. **Two causes found by measuring, after several tries by eye had not** (`R6-41`, the middle enlarged beside the reference's).
    *The haze*: my lopsided rim brightened the smooth blue light on one side up to 1.9 times; it may now only dim it. *The
    smooth middle*: within 4 kpc the dust's fine detail was a fifth of its mean, 0.6 to 1.2 of it further out. Three
    dampers lay on each other: 92 % of the gas beside the bar taken away (a setting of round 4), the stirring halved there,
    and 80 % of the starlight taken from the bays to stand in for the dust that was not there. **A false trial on the way**:
    the trial tool passed over that round 4 setting in silence, so four tiles were one picture; it now stops at a name it
    does not know (every other setting given to it in this round was looked up: none was passed over).
28. **The net beside a clear bar** (`R6-42`, `R6-43`): half the gas given back, stirred by the same flows as the disc further out,
    the bar's own path swept clear (without that the bar was cut in two); the starlight back behind it (`R6-46`). Kept.
29. **Pink in many small knots** (`R6-45`): births less in bursts, a lower cap on the brightest, a smaller reach, fainter
    clusters lit as well. Kept.
30. **g16, the last** (`R6-44`, `R6-47`): light by rings within 8 % of the reference out to 13 kpc. **The seventh judging: ours
    94 %, the reference 93 %; ours over the reference 2 of 5, for the first time (0 of 25 before).** Pink and haze are named by
    nobody. Named still, all in the middle: the bar "a blank glow" (6 of 8), the dust beside it "short brown brush-strokes that
    don't read as real dust lanes" (7 of 8).
31. **A critic on g16** (one fresh eye; the reference, and Hubble's M51 at the close view's own scale, beside it): whole "nearly", tilted
    "nearly", close **no** ("soft smudges under oversized stars"), nearest **no** ("dots over blurred paint"). Named: dust and
    gas blurred behind sharp stars; dust in short strokes; "combed", "drawn like scratches", "stamped" places close in.
32. **Stars close in** (`R6-48`): most of them faint grain, few that stand out (`near_deep`, `near_dim`). Kept. Finer cells for the
    dust in the same trial: nothing to be seen, at three times the work. Not kept.
33. **The cause of the combed and blurred dust, found at last** (`R6-49`, `comb7.py`: one spot's dust alone, one thing switched off
    at a time, twenty seconds a tile). The first clue: squeezing the smallest flows harder made the dust *more* blurred. Four
    causes lay on each other, the first two in the rules since the first trial:
    - *The bend.* A slow field bends where the flows are looked up, so that nets never lie one way. It was asked at the place
      each parcel **came from**, not where it **is**: gas brought together from different places was then carried apart again
      by every smaller flow. That smeared the threads one way and left streaks the other way: "combed". Now asked at the present place.
    - *The bend was too steep* (0.3 kpc over 1.7 kpc): in places it stretched the net without limit, into hair. The rule made against
      combing was what combed. Now 0.06: cells a little drawn out along the turning, as in real arms.
    - *The soft side of a line* was laid last and always one way: a motion blur that drew each small knot into a streak. Taken out.
    - *The smallest threads leaned* through the layer, so that from above each was a smear. They now stand nearly upright.
    The dust is now **cells within cells, thick dark walls, thin threads, no combing**; its unevenness at one place went from 1.5 to
    3.3 times the mean. The second gathering to the lanes comes before the smallest flows, which then net the lanes too.
34. **g17** (`R6-50` the middle at three strengths, `R6-51` whole beside g16 and the reference): the first at full strength; weaker, single
    lines read as cracks. The brush strokes beside the bar are gone, thin branching dust crosses it.
    Close in (8 pc a pixel) the difference is greatest: a branching web with pink nebulae set in it. **The eighth judging: ours 91 %,
    the lowest yet, the reference 89 %; the pair 5 of 5 to the reference, three "narrow".** Named by 8 of 8: threads "of much
    the same size, scattered over the disc"; by 5 of 8: round soft clusters.
35. **An order of sizes, and threads where the cold gas is** (`R6-52`): the large flows squeeze more than the small ones; between the arms
    four fifths of the gas is diffuse, so broad shades there and few lines. Kept.
36. **Ragged star clouds**: each group of clusters had been a round cloud, and a great one could stand alone at the rim: "glowing
    balls". A group is now a few clumps along a bent, drawn-out patch, as rich as its neighbourhood allows; so is each cluster.
    That crowded the light: 0.63 % of the arms burnt white, 0.10 % in the reference. Where young light piles up it is now held
    back (`R6-53`): 0.05 %. Kept.
37. **g18** (`R6-54`), 35 and 36 together. **The ninth judging: ours 94 %, the reference 91 %; the pair 5 of 5 to the reference.** Still the
    dust, 8 of 8: "short worm-like strokes ... not continuous lanes".
38. **How long is a dark line?** Drawn out alone and measured (`grain7.py`, "lines"): 20 pixels further along, the reference's and M51's
    lines are still like themselves (0.11), ours no longer (0.04). The lanes were too short, not too few.
39. **Large flows live longer** (`R6-55`): a flow's life now grows with the square of its size, so the turning draws the large ones out into
    long lanes and leaves the small ones whole (a longer life for all alike combed the small ones). Dust a little thinner: the darkest
    lines take 22 % of the light, before 25, the reference's 18, M51's 23. Kept (g19).
40. **Crackle between the lanes** (`R6-56`). First guess, weaker smallest flows: wrong, nothing changed. The cause: threads were laid over a
    half of the disc's area; now only where the gas is clearly denser than its ring's mean (a quarter of the area, two thirds of the
    gas). And the design's gas was so beaded along the arms that it cut the lanes: smoother gas, unbroken lanes. Kept (g20).
41. **The middle** (`R6-57`): hairs within 4 kpc. More of its gas diffuse, moved by broader flows, and more broad shades: smoky brown bands. Kept.
42. **The sky** (`sky7.py`): judges missed "background galaxies"; now far galaxies by lot, very many small ones, few large. **g21** (`R6-58`).
    **The tenth judging: the dust named by 1 of 10, no longer by all; ours 94 %, the reference 93 %; the pairs level**, 5 of 10, all "narrow",
    each judge for the picture shown first. Named now: a flat haze between the arms (7 of 10), "an even sprinkle of dots" (6).
43. **Star points gathered, a few much brighter** (`R6-59`); 44. **dust feathers between the arms** (`R6-60`); 45. **a slim bar with a small
    nucleus**, its heart turned down, its sides dark (`R6-61`; the heart turned up only swelled the blank glow). Together **g22** (`R6-62`),
    to my eye the best so far. **The eleventh judging: ours 96 %, the reference 91 %, the pairs 0 of 10**: "glitter strewn over fog", "short
    scratchy dashes", "a soft beam of light". **None of the three kept** (their rules: commit `8950df59`).
46. **The cause of "dots over fog" was the camera** (`R6-63`). It blurred every star but the brightest over three pixels: a few dots on a haze made of
    all the others. In photographs starlight is grain all through: from pixel to pixel it differs by 3.8 to 7.5 % between the arms, ours by
    1.9. Faint stars now stay sharp. **Six judges, the same galaxy with and without: 6 of 6 for the grain.** Kept.
47. **Points gathered in the arms once more, now fewer and with more light beneath** (`R6-64`): as gathered as M51's by measure; 3 of 6 against 46,
    level: "the outer disc goes soft and smoky".
48. **The light itself as grain** (`R6-64`): no light of stars is smooth; the fewer stars make it, the grainier it is (as one over the root of the
    light). Laid over 47. **The last picture: g21 with its stars laid so** (46 to 48 are the camera's; no new galaxy). **The thirteenth
    judging: ours 91 %, the reference 93 %; ours over the reference 9 of 10.**
49. **The close view, two tries** (`R6-65`), after the critic's "no". The cause, read in the rules: the smoke is 45 to 90 % of the gas, but only flows over
    120 pc moved it and it was blurred over 25 pc *at every nearness*: at 2.7 pc a pixel, a blur ten pixels wide under threads a pixel thin,
    "nothing of middle size". And the smallest flows swirled as much as they squeezed, which bends every thread: "wriggly". *First try*: smoke in cells
    as fine as the view, with small flows of its own: middle sizes appear, but as a net of round cells. *Second*: those small flows live twelve
    times longer, so the turning draws them out; the flows under 44 pc without a swirl and at a third of their strength: shades lie along the lanes,
    threads fork and taper. The whole view has no flow that small and stays as judged. **Two fresh judges, sides swapped,
    each view apart: the rules as they were, 4 of 4** (three "narrow", one "plain"). The second try covers the outer disc with strokes "like
    combed fur" and lays "rows of small scales" in the brown smoke. **Not kept** (its lines: `kit5/close-tries.diff`); on the strip my eye had
    liked it. Both judges like one thing in it: "torn, crisp dust" where ours has "blurred blots". *Lead*: smoke of middle size with torn, crisp
    edges, not all one way; threads that grow out of it, "taper, branch and join", not laid on it.
50. **Colour in the grain.** Between the arms red against blue differs from pixel to pixel by 4 to 8 % in four photographs, by 0.9 in the reference and
    1.0 in ours. Laid into the noise at two strengths: blue and orange blotches from afar, orange sparks in the dark dust close in; and a grain as strong
    as M83's by measure is noise to the eye, not stars. **Not kept.** *Lead*: grain and its colour must come from many faint stars, each a point
    with a colour of its own, not from noise laid on a haze.

**Result.** *The mark is met*: ours is named by the judges no more surely than the reference (91 against 93 %), and in pairs ours is now chosen over
it by 9 of 10 (0 of 25 in runs 2 to 6; over today's app earlier galaxies of the round won 15 of 15). *Dust by flow*: long lanes with a net
in them, in three dimensions, askable at any nearness; named as the worst fault by 1 judge of 10 where it had been by all. *Pink as glowing
gas*: named as a fault by nobody in the last five runs, and by all nine who chose ours as a reason for it. `BLIND.md` has every run. **What
ours wins by is being a photograph** (black sky, light that breaks up into stars, sharp to the rim), not by its dust or its bar: all ten still
find the reference's dust richer or finer, seven its bar or middle better.

**Amounts at the end** (`measure7.py`, `grain7.py`; g21 is layout (b), a2 layout (a), made by the same rules in one go):

| | the reference | layout (b) | layout (a) | four photographs |
|---|---|---|---|---|
| light by rings to 15 kpc: what ours still needs | 1 | 0.85 to 1.01 | 0.90 to 1.11 | |
| pink, share of the disc; knots, the largest in pixels | 1.08 %; 424, 575 | 1.29 %; 198, 1631 | 1.17 %; 244, 1789 | |
| star points a thousand pixels, standing out by 15 / 30 / 60 | 5.1 / 1.7 / 0.29 | 5.8 / 1.9 / 0.28 | 6.0 / 2.0 / 0.30 | 7.6 to 18 / 2.6 to 7.7 / 0.5 to 1.8 |
| grain from pixel to pixel, between the arms and in them | 2.0, 2.5 % | 3.8, 3.4 % | 3.8, 3.5 % | 3.8 to 7.5, 2.4 to 5.1 % |
| points gathered (1: strewn evenly), cells of 24 pixels | 2.8 | 3.8 | 3.3 | 3.9 to 5.3 |
| dark lines like themselves 12 and 20 pixels on | 0.24, 0.11 | 0.21, 0.07 | 0.15, 0.04 | 0.13 to 0.26, 0.02 to 0.11 |

**Times** (4 cores): a galaxy 2¾ to 3½ minutes, the whole photographed in 50 s, tilted 80 s; close (8 pc a pixel) and nearest (2.7 pc) 5 to 9
minutes, for they lay the dust anew, finer, where it is seen.

**What is proven and what is a guess.** Proven: a painted Milky Way cannot pass the set test either, so "named by a judge" is no mark; pairs
must show each side first equally often (level pictures are chosen by their order); how the stars' light is laid outweighs everything else
tried: the same galaxy went from level to 9 of 10 by it alone; a lane's length can be measured, and was what the dust lacked; smooth places
come from missing gas, not from the flows (27). Guesses, mine: that people see it as these judges do (they are sessions of one language
model); that the flat veil between the arms wants colour and dust of its own, as the reference has; that the bar looks blank because all its
light lies above what the camera can part. **Not tried: whether this grain can stay with its place while a view turns**; here it is laid for
each picture anew, and in an app it must not swim. That is the first question for a building plan.

**Still wrong, worst first.** (1) The disc between and beyond the arms: "a flat, even grey-blue veil that ends in a neat round fade" (9 of 10).
(2) "Loose scraps of arm" at the rim, joined to nothing (5 of 10). (3) The bar: no nucleus, its ends do not flow into the arms. (4) The
reference's dust forks and frays more finely. (5) Close in, few and crinkled dust threads over smooth shade (the critic, below). (6) One small crackled patch left of the middle, in both
layouts (the same lot), and two or three round pink balls.

**The critic on the last pictures** (one fresh eye, the reference and Hubble's M51 at the close view's scale beside it; the same four answers as
for g16): whole **nearly** ("arms, star grain and colour hold up, but the centre is a blurred smear without a nucleus, and the outer dust is thin
and broken"); tilted **nearly** ("convinces at a glance, but reads as picture 1 squashed flat: no bulge rises from the disc"); close **no** ("the
dust is blurred strokes with wriggly threads on top, where picture 5's is one crisp branching web"); nearest **no** ("cracks drawn over coloured
fog, sprinkled with near-identical white dots"). Good, to the same eye: the plan with two uneven arms, the restrained colour, the star grain.

**Not reached.** Other kinds of galaxies and an edge-on view through this making (rounds 1 and 2 showed them only in their own older kits); the
way and the history's stars together.

## 12. Round 7 (23 December): made to be seen from every side

Why: the app opens a galaxy aslant (62 degrees from face on), turns it live and goes in 64 times; round 6 was made for one
picture from above. Kit (`kit5/`, run with `PYTHONPATH=kit5`, `GLX_OUT` and `GLX_PHOTOS` set): `make8.py` (the galaxy, 3 minutes), `stars8.py`
(its stars, once and for all), `light8.py` (its old light by rules), `cam8.py` (the app's camera, 1 minute a view), `sky8.py` (the sky
behind, fixed on the sphere), `tone8.py` (the developing), `turn8.py` (eight frames, the same stars), `blind8.py` (the judges' sets).

**Step 1, stars that stay.**
- *Every star comes from one catalogue.* Each number of chance is worked out from a key (the galaxy's lot, a cell of its map or one of its
  clusters, a kind of star): any part can be asked for alone and gives the same stars. A view only chooses how faint a star it still draws;
  the light of the drawn ones is taken out of the smooth haze, so nothing is added and nothing jumps.
- *Laws of real stars, nothing fitted*: masses by Kroupa's law; light and colour by mass and age; red giants as many as make a real
  old disc grainy (Tonry and others 2001). The whole shines as the Milky Way does, 2e10 Suns; light 1 = 45 Suns a square parsec.
- *Measured*: two views one degree apart, the fine detail alike 0.83 / 0.75 / 0.90 (three sizes) once the shift is undone, 0.03 / 0.01 / 0.16 as it
  stands. 2.7 million stars in place of 18.8 million points.

**Step 2, the first view.** What was mended, and by what cause:
- *A middle with a body*: a long bar with blunt ends, a boxy waisted bulge, a wide thin old body round both, a small heart, each with its own
  height, so that it stands above the disc and the far side's dust drowns behind it. One disc by the design's own scale, breaking near its rim.
  The twelve brightnesses by rings and the hand-mixed middle of round 6 are gone.
- *Gas in thin heaving sheets.* It lay as one layer 75 pc deep, alike at every height: from above nothing was wrong with that; aslant every thread
  was a wall and rows of walls looked like combed tassels. Now each kind of gas is a sheet 20 to 35 pc deep that heaves by 50 pc (the
  Milky Way's nearest wave of clouds: 160), raised after the flows, so that a thread lies at one height.
- *Two mistakes of round 6 found*: the young stars did not follow the warp that their dust followed; the outer gas was cut into round islands.
- *One rule for every colour* (step 6's first part): a star's or a population's true colour (B-V, V-I), shown at half strength, white at
  0.42 and 0.62. The hand-chosen colours and the violet cast of rounds 3 to 6 are gone; hydrogen's pink by its true lines. By my eye the
  greatest gain of the round.
- *Crisper points*, *calmer gaps* (the gas between the arms halved, `floor` 0.45), *a camera that sets itself* by the arms' own light, and the
  bright middle held back (the parent session's lead, 0.4 above level 2).
- *A long lens* (the parent session's decision): the eye 15 radii off, not 3; from 3 the near half of the disc looked 1.6 times as deep as the far half,
  the first tell of all judges.
- *Dust's own reddening measured right* (0.594, 1, 1.335; ten photographs' dark threads: red dims 0.66 times, blue 1.25 times as much as green); at half
  strength it was wrong. A camera's filters overlap: deep red never shows purer than so, and goes to brown.
- *Light thrown about by dust*: half of the young stars' light comes back as a glow round them (30 and 110 pc), most where gas is: the arms' own glow, on
  cells of 20 pc fixed to the disc.
- *Broken pieces of arm by lot* outside the bar (46, from 1 to 4.5 kpc long); the haze of middle-aged stars mottled as star birth left it.

**Judges, first two sets.** Tilted, ours among 7 famous photographs: named 3 of 3 (96 %), twice. From above against round 6 (each side first equally often):
2 of 4, then 1 of 4: "arms of glitter without glow", "airbrushed grey between the arms", "dull"; round 6 lost on its middle, ink strokes and magenta.

**Then, all by causes** (the second try):
- *More young stars* (2.2 times: 4 suns a year). *One cluster in eight stays bound* and shines on as a dot for some hundred million years: the many faint
  dots between the arms of every near spiral.
- *White is the light of a spiral's disc* (B-V 0.55, V-I 0.90), colour at 0.6 of its true strength: gold within, blue in the arms. Against 14 photographs
  (red and blue over green): old light ours 1.34 / 0.74, theirs 1.23 / 0.76; young 0.80 / 1.32, theirs 0.91 / 1.23, before the last step from 0.65 to 0.6.
- *Threads as wide as a cell each*: the parcels gathered in lines one cell wide that broke into dashes ("ink strokes"). Less gas, half of it diffuse only within.
- *The sky by real counts*, as for a galaxy 60 million parsecs off: few faint stars for each bright one, rays that grow with brightness, hundreds of far
  galaxies as bright as ours would be. It was five times too faint.
**From above against round 6: chosen 4 of 4, each "clearly"**: the mark is met (`R7-08`). What was better in round 6: the middle (broad dust, a bar).
**Tilted, among 7 little-known galaxies (Hubble's pictures of the week, whole in the frame): named 3 of 3 (96, 93, 90 %)**; one: "at a glance attractive and
plausible". No photograph miscalled. Tells: no round bulge standing over the disc, so that far dust shows as strongly as near dust; combed threads inside;
two upright star crosses; a neat ellipse.

**Step 3, the turn** (`R7-10`; the first view `R7-11`, from above `R7-12`). Mended for it, and with it those tells:
- *A round body of old stars* (3e9 Suns, 0.55 kpc, nearly a ball) over the bar and the box: near dust now lies dark on it, far dust drowns behind it.
- *Broad diffuse dust within* in place of threads; rays of the front stars aslant and longer in red; a rim that wanders.
- *Edge on*: thinner sheets, each height wandering by itself, diffuse gas with depth, purity held: a dark, ragged brown lane under a glowing bulge. Still short of
  NGC 4565: fewer standing wisps, less mottling, no star clouds in front of the lane.
Eight frames, 0 to 90 degrees, the same stars: no slabs, steps, drips or streaks. Judges have not seen these last pictures.

**Step 4, close in** (`R7-13`: 8, 2 and 0.6 parsecs a pixel beside Andromeda and M33). Two tries.
- *Before*: a cloud was a wall as deep as a slice (33 pc): upright edges, combs, steps.
- *Kept, the gas*: a close view's gas is carried once, as a map, and stands in space as one thin sheet that waves by some 25 pc. Its slices follow the sheet (1 pc in
  its middle, wider outward), a ray's steps shorten near it: no steps at any nearness, and quicker. A cloud is as soft at its edge as it is deep (2 to 12 pc, by its
  column); half of its gas lies in wings of 20 pc: without them, hairs. *For the app*: three maps (column, height, depth) can stand for the volume.
- *Kept, the stars*: from 16 to 2 pc a pixel single stars show their own colour up to 1.8 times as strongly against the broad light round them, whose colour stays.
  Measured on M33 (red over green, tenth to ninetieth part): 0.8 to 3.0; ours was 0.5 to 1.5.
- *Still missing*: M33's orange carpet (old stars as thick as young ones; our arm is bluer); shaded dust goes blue-black, theirs brown; the pink has no inner build
  (bubbles, pillars), and its rings round dark cores look alike; hardly a bright star in front. Not judged.

**Step 5, four other kinds** (`kinds8.py`: from the studio's own dials, one maker for all; first `R7-14` to `R7-17`). What has a size of its own in space (clusters, knots, the sheets' depth)
keeps it, whatever the galaxy's size. Two tries each; what the first lacked: *two arms*, lanes thin as hairs; *fleecy*, too smooth; *lens*, dust in blotches (now one old, long-wound flow);
*ragged*, long streaks and a lone star for a heart.
**Three judges, twelve pictures, five of them ours: all five named by all three**, no photograph miscalled. How sure: the Milky Way 86 % (rounds before: 90 to 97), two arms 92, lens 93, ragged 94,
fleecy 95. All three gave the same first reason: *the dust*. "Loose scraps", "puffs", "storm cloud"; no net from broad veils to threads as thin as hairs. Then: pink beside the blue clusters, not round
them; a flat cream middle without a bright point; upright hairs at the rim; square front stars of one colour.

**The net of dust: the round's second great gain.** *Measured* (`bands.py`): the finest contrast (under 1 pixel) against the broad (8 to 16) is 0.59 to 1.33 in six photographs, 0.40 in ours:
"airbrushed", in numbers; 0.58 now. *Cause*: 60 to 70 % of the gas outside the arms lay as a smooth veil. *Now*: every size of flow squeezes alike and 80 % of the gas is in the net, laid for the whole galaxy as
step 4's thin waving sheet, in cells of 13 pc; its contrast within 300 pc softened (power 0.6): real gas varies less than flows alone would make it. With it: a bulge that rises to a bright point
(Sersic's law, 2 in middle spirals, 4 in lenses); front stars small and round with thin long rays and more colours.

**Step 6, our own numbers.** What was still fitted to the reference: the camera and the pink.
- *The camera* (`tone9.py`), by four statements: the arms' broad light comes out at middle grey (0.46), with contrast 1.35 there; the sky at 9 of 255; the middle's brightest hundredth at four fifths of
  white, only the nucleus and stars beyond; each colour through the same curve by itself, colours true (before: 0.6 of their strength, and four more numbers).
- *The pink*, by laws alone (below). *Star birth*: 2.5 Suns a year for this Milky Way (the real one: some 2).
- *Left as they are*: how much gas an arm gathers, and the lots' sizes; they come from the design or from published averages, none from the reference.

**The Milky Way's three losses** (the parent session's finding: pink over 0.14 % of the disc, arms teal, the bar a round glow, too little dust within).
- *Pink and lavender*. By the kit's rule Hubble's pictures that carry hydrogen's own narrow band have: M51 2.2 %, M83 1.3, NGC 1300 0.6, NGC 2841 0.4; those without it M101 0.0, NGC 4414 0.0,
  NGC 7038 0.1, IC 1954 0.15. So our camera has that band: 1.26e41 erg a second for a Sun of stars born a year (Kennicutt 1998), nitrogen's line beside it, a filter 121 A wide (Hubble's), 1.3 magnitudes
  hidden. Four parts in ten come from the knots, six from thin gas (published: 30 to 70 %), which takes up only so much light: evenly along the arms, in the gas's own threads. **0.98 % of the disc.**
- *The bar*: the round body held three times the bar's light. Where there is a bar the bulge is the bar itself seen thick. Its light falls steadily outward and meets the arms: with an even middle
  and firm sides it was "a slab laid on the disc". Along it a lane as heavy as real ones (20 to 40 Suns a square parsec).
- *The dust within*: three settings had each taken a third of it; now broad shades with threads in them.
- *Judged twice, four judges each, from above against `R7-12`, each side first twice.* First (`R7-18`; pink 1.64 %): **4 of 4 for the old one**, "plain": "short flecks that do not flow", "a slab laid on", "confetti".
  Mended by those reasons: a swirl lives as long as gas needs to cross it (at 10 km/s: 10 million years at 100 pc, 90 at 900) and is wound all that while, so large ones lie in long lanes that curl inward; the
  middle sizes are weak in the old inner disc (there they lay as ripples); the lanes gather their gas harder; smaller knots of pink. Then (`R7-20`): **4 of 4 for the new one** (1 plain, 3 narrow), all for the
  bar. Asked "what kind of galaxy is this?" a fresh eye says "barred spiral, SBbc".
- *The depth of a thread* (found by my eye, edge on): at 17 pc the smooth sheet folded into dark wavy wires, aslant into short level strokes. Crumpling the sheet: scribbles, not kept. Threads 35 pc deep for the
  whole galaxy, their column as it was: both gone, the dust reads as clouds (`R7-22`, `R7-23`; at 50 pc they stood up as teeth).
- *A small galaxy's gas is deeper for its size, not steeper* (`kinds8.py`): heaving more, its sheet stood in little arches aslant (fleecy, two arms). Mended for the last pictures.

**The kinds judged once more, the last** (three fresh judges, the same photographs, words and orders as before; ours with the net, the threads' depth, the new bar and pink). **All five named by all three again**, no
photograph miscalled:

| | before | now | what the three said first |
|---|---|---|---|
| Fleecy | 95 % | **85** (78, 90, 88) | dark "stains" on the disc that belong to no lane |
| The Milky Way | 86 | 90 (87, 92, 92) | dust "like smoke", "short fibres of one size" |
| Lens-shaped | 93 | 91 (88, 93, 92) | its ring "like combed fur", where NGC 7049's is crossing threads |
| Two arms | 92 | 93 (91, 93, 94) | "short, separate, parallel dabs"; pink "strung like beads" |
| Ragged | 94 | 95 (94, 95, 95) | the pink "with comb-like teeth" |

So the net of dust was chosen in pairs (4 of 4) but does not carry ours past a judge who sees real dust beside it. All three also said that ours give one another away: one blue-black sky, one cream middle,
one pink; "I did not judge each one entirely on its own". Five of ours in one set is therefore a harder test than one among strangers.

**What is left, worst first** (nothing more was tried, by the order; 1a came after, in section 13):
1. *The pink.* (a) Aslant a cloud was a flat smear with upright teeth, worst in the small ragged galaxy. **Mended in whole views** (section 13, `trials/R7-27`): each glowing cell has a height of its own. At 8 pc a pixel fine upright fibres are left.
   (b) Sizes and brightness too alike: many small, few great. *No trial. The law to change is how strongly a cluster lights its gas, not how far*: a cloud's light now goes as its cluster's mass to the power 1.84, hydrogen's law wants 1, so `pk_steep` from 1.0 to 0.16;
   and in the births the richest group of clusters, `cx_most`, from 120 to 15,000 (some 420 clusters, now 17), each group as wide as the cube root of its number (a guess). On numbers alone (`kit5/pinklaw.py`) the brightest cloud, the first ten and the first hundred
   then hold 1.6, 11 and 35 % of the pink, as in the Milky Way (1.8, 12, 35: McKee and Williams 1997); now 1.2, 10, 49, with too few small ones (numbers go as light to the power -0.7, in real galaxies -1: Kennicutt and others 1989).
   (The steep law is from round 5, when pink ruled the picture; since then hydrogen's law holds its total.)
2. *The dust*: long lanes that branch and can be followed from the middle out, sharp here and soft there, darker on the near side; no short strokes of one length. In rings, threads that cross.
   *Going in, at some 8 pc a pixel* (`r7-3-close.jpg`, top), the thin dust between the arms lies in short wavy lines of one width: "lines instead of dust". Threads 35 pc deep there too soften them, no more (one try, not kept). At 2 and
   0.6 pc it holds.
3. *The middle*: a small bright point in every kind that has one; now a cream glow (two arms, ragged).
4. *The stars*: more unequal in light, gathered in clumps, orange and red ones among the blue; crisper grain.
5. *One hand in all*: let the lot vary the sky's tone, the pink and the middle's cream a little, as different telescopes do, and put more far galaxies in the sky.
6. *Edge on*, few wisps stand out of the lane. *Nearest*, the pink has no inner build.

## 13. What the app must hold (23 December, for the building plan)

Counted on the Milky Way of round 7 at the map's size (1,916 × 1,118), on this machine: 4 ordinary processor cores, no graphics card, Python. *Guess* marks what was not measured. A map covers the
whole galaxy (120,000 light-years); a number takes 4 bytes unless said.

**Lengths**: a parsec here is a thousandth of the kit's unit. 18.4 units go to a galaxy's radius, in the app 1.2 times its size dial, so for the Milky Way a unit is a kiloparsec there. *But the kit takes the dial itself for the radius* when it
reckons what has a size or a brightness of its own (`unit` = 0.833 for the Milky Way: clusters, clouds, sheets of gas, how many stars and how faint). That is what was judged, so the port keeps 0.833; with 1 it would have 1.4 times the stars, each fainter.

**In one line**: the whole volume of gas can be four numbers a cell in one flat picture (close in, a second and coarser one beside it); with them a ray needs 20 to 30 steps from above and aslant, up to 180 from the side, and the picture is the same by eye.

**What is held.**

| | What | Cells a side | Numbers a cell | MB here | Enough for the app | Made from |
|---|---|---|---|---|---|---|
| 1 | Gas by the design: arms, bar, gaps | 2,048 | 1 | 17 | 1,024 (guess) | the design's curves |
| 2 | The arms' pull to their lanes; how strongly gas is stirred | 2,048 | 2 + 1 | 50 | 1,024 (guess) | the design's curves |
| 3 | Heights and depths of the two sheets of gas (cold, warm); the disc's slow warp | 2,048; 256 | 4; 1 | 67 | 512 (guess); not needed after 4 | the lot, 1 |
| 4 | **The dust**, fine | 3,072 × 24 slices | 1 | 906 | **3,072, 3 numbers**: column, height, depth (measured) | 1 to 3, by flows |
| 5 | **The glowing gas** (pink knots), fine | 3,072 × 24 slices | 1 | 906 | **1 number more** in the same picture: its column (measured). Its height needs none, only a small picture of 768 cells a side: how wide the cloud is there (measured, below) | 4 and 9 |
| 6 | Hydrogen's thin glow along the arms | 1,536 | 1 | 9 | the same | 4 and 5 |
| 7 | Gas lifted above the layer | 1,024 × 48 slices | 1 | 201 | leave out but from the side: 3 % of the dust | the lot, 1 |
| 8 | Old light: the disc; the bar and bulge with their depth; stars of middle age | 2,048 | 1; 2; 1 | 67 | 1,024 (guess) | the design; 9's older gas |
| 9 | **The list of clusters**: 972,228 | | 5 each: place, mass, age | 19 | the same | gas of ten ages, by flows |
| 10 | Light of stars too faint to draw, and starlight thrown about by dust | 2,048 | 1 | 17 | 1,024 (guess) | 9, 4; anew for each nearness |

4 and 5 together: 151 MB at 4 bytes, 75 at 2, in place of 1,812 (and 2 for the clouds' width). 6, 8 and 10 fit in two pictures of four numbers. 1 to 3 serve every flow, the births and the dust alike. **Nothing else is held: no star, no flow.**
A star's place, light and colour, and a flow's push at any place, are worked out from a key (the galaxy's lot, a cell or cluster, a number): the same star comes back in every view, and any part can be asked for alone.

**How it is made, in this order** (255 to 267 s for the Milky Way; other kinds 200 to 340 with others running beside; 6 GB of memory here, most of it for the slices that the four numbers replace).

| Step | Seconds | How it is worked out | A graphics card can do it |
|---|---|---|---|
| 1. The composition (1, 2, 3, 8) | 31 | each cell by itself; its distance to the arms' curves by a search tree | yes, if the distance is drawn as a picture of the curves |
| 2. A first flow of the gas | 81 | 38 million parcels (four a cell), each alone, pushed once by each of ten sizes of flow (1,600 to 56 pc) and twice by the arms' pull (2), then added up cell by cell | yes: each parcel drawn as a point that adds its weight |
| 3. Births | 93 | nine more flows, one for each age (4 million parcels each); then lots drawn against each map | the flows yes; the lots run in order here, but can be keyed like the stars (guess: easily) |
| 4. Lifted gas | 3 | each cell by itself | yes |
| 5. The fine dust and its glow | 66 + 20 | 38 million parcels through eleven sizes (1,600 to 39 pc); then each cloud's depth from its column, in blurs of seven widths | yes |

Step 2 only feeds step 3: with births taken from step 5's own map it falls away (guess: nothing would be seen of it). Only two things run in order: a parcel's sizes, one after another, from large to small (for each parcel by itself),
and the steps of a ray.

**Made once**: 1 to 9. **Made for each nearness**: a finer piece of 4 and 5 where the eye is (2,048 cells a side), the same flows with more, smaller sizes, so nothing seen before changes: 14 sizes at 8 pc a pixel (56 s alone), 16 at 2 pc,
19 at 0.6 pc; how faint a star is drawn, and 10 with it. **Made for each view**: the stars' places on the picture, the dust before each, the ray through every pixel, the sky, the developing (80 s here: 24 + 18, 27, 6, the rest reading).

| View | Stars drawn (millions) | Of them old, bar and bulge, middling, young | Steps of a ray here: middle (most) | Pixels whose ray meets the galaxy |
|---|---|---|---|---|
| As it opens, 36 pc a pixel | 4.5 | 1.8, 1.5, 0.2, 1.0 | 253 (274) | 44 % |
| From above, 32 pc | 4.5 | the same | 244 (259) | 77 % |
| From the side, 36 pc | 4.5 | the same | 48 (656) | 34 % |
| 8 pc a pixel | 9.1 | 2.9, 3.2, 0.7, 2.3 | 269 | all |
| 2 pc | 16.1 | 8.5, 0.4, 2.6, 4.6 | 282 | all |
| 0.6 pc, the nearest | 27.2 | 18.9, 0.4, 5.4, 2.4 | 282 | all |

(Lens-shaped 2.6, two arms 3.0 as they open.) A star is drawn if it gives a seventh of what shines behind it in a pixel. It needs seven numbers (place, light, colour) and the dust between it and the eye. *Fewer stars*: down to
magnitude -3 in place of -2.6 (old) and -2 (young) the whole views draw 2.3 million, half; the light of the rest then lies in the haze: a softer grain, not tried on judges.

**The four numbers put to the test** (`kit5/three8.py`, `cheap8.py`; `trials/R7-24`, `R7-25`, `R7-26`). The same galaxy, stars and camera; differences in the finished picture, of 255, on the galaxy: mean / worst hundredth.

| | First view | From above | From the side |
|---|---|---|---|
| The volume, as now | 253 steps a ray | 244 | 48 (most 656) |
| Four numbers, the same steps | 0.9 / 8 | | 1.6 / 11 |
| **Four numbers, steps set by where the sheet lies** | **30 (most 55)**: 1.1 / 9 | **30 (42)**: 0.3 / 1.3 | **19, nine in ten under 109 (178)**: 2.2 / 13 |
| The same, longer steps | 18 (34): 1.9 / 15 | 17 (25): 0.3 / 2 | 19, under 65 (99): 3.2 / 18; some grain |
| 30 steps, without the lifted gas | 1.4 / 10 | 0.6 / 3 | 4.8 / 16: keep it there |
| Longer still | 12: 6.5 / 43, breaks into grain | 10: 1.1 / 9 | |

- *How a step is set*: its length is 0.35 of the height over the sheet (the map of heights says where that is), plus 10 pc, divided by how steeply the ray falls; never over 100 pc near the layer. What lies in a step is taken in
  closed form (dust and light are bells of known height and depth), not at a point: that is why long steps do.
- *Each star's dust the same way*: 14 readings a star in the first view, 12 from above, 55 from the side (nine in ten under 98).
- *So a picture is*, in readings of the four numbers: 19 million for the rays and 60 million for the stars as it opens; 40 and 54 from above; 11 and 244 from the side. At the longer steps 12 and 25, 23 and 21, 8 and 140. The stars' dust is the larger
  part, and changes slowly as the view turns: it can be worked out for a share of the stars each frame (guess).

**The pink's own height** (`kit5/flat8.py`, `trials/R7-27`; two tries, the second kept). **No new number in the fine picture.** The small picture says how wide the cloud is at each place (from the glow's own column, blurred by 40 to 320 pc).
From it and a key each glowing cell works out its height over the dust's sheet: a noise as wide as the cloud, crumpled by smaller ones, so that a cloud is about as tall as wide; 5 to 9 pc thin. The cells are drawn as soft points like the stars, each with
the dust before it, and the ray no longer reads the glow. Clusters under 8 million years rise with their cloud (none from 14). First try, one crumpled sheet: loops of wire. Kept: four sheets, each with folds of its own and a quarter of the light.
- *First view*: the flat smears with teeth are round ragged clouds with hollows, plainest in the ragged galaxy; in the Milky Way a small gain. *From the side* small clouds stand where dashes lay. *From above* nothing changes (pink 1.01 % of the disc, before 0.98).
- *8 pc a pixel, aslant: not better.* Rounder, but with fine upright fibres where the old clouds had smooth arcs. More points do not cure them. Cause, reckoned, not tried: the smallest folds stand nearly three times as steep as
  the great ones (`gl_p` 0.6). To try in the app: 1 or more, or no fold under 50 pc.
- *How many points*: 351,000 cells glow, 1.4 million points in a whole view (ragged galaxy 3.2). At 8 pc a pixel four points a cell show as a net of dots, sixteen do not (6.5 million for a piece a quarter of the map wide): a sheet's points no farther
  apart than some third of a pixel.

**Close in the app needs two sheets** (`kit5/close8.py`, `trials/R7-28`; one test, aslant). The cold threads are 7 pc deep (3 at 2 pc a pixel), the diffuse gas 50, and they stand 30 pc apart. One sheet has to call all of it 28: threads blur into smudges and
thin bridges between clouds are lost. The same stars and pink in all; difference from the volume, of 255: mean / worst hundredth; steps of a ray; readings a star.

| | 8 pc a pixel | 2 pc a pixel |
|---|---|---|
| One sheet, four numbers | 2.7 / 18; 35; 15 | 3.9 / 25; 36; 16 |
| **Two sheets, eight numbers** | **0.9 / 9; 42; 20** | **1.0 / 7; 48; 24** |
| The same, the diffuse sheet in cells four times as wide | the same | the same |

So the second sheet costs a sixteenth more memory (4¼ numbers a cell), and a second reading at every step. The whole galaxy does with one (1.1 of 255). Where to change over: at some 25 pc a pixel, where 30 pc become more than a pixel (guess).

**What JPEGs hid.** Every picture judged so far was a JPEG, which keeps colour at half the size. The same picture as a screen gets it has four to eight times the finest grain of colour (first view 3.8 against 0.8, 8 pc a pixel 9.0 against 1.1; the grain of light
is the same): orange and blue dust between the clouds. So the app's last step should soften colour, not light, by about two pixels (guess: as a JPEG does), and its pictures be compared with the kit's as files of one kind.

**A draft in 10 seconds** (a proposal, not made): one fine map of 1,536 cells in place of 3,072 (a quarter of the parcels), births from that same map, no lifted gas, half of the stars. It would leave out the finest threads
(under some 80 pc) and the finest grain. Parcels, blurs, stars and rays are all work that a graphics card does side by side; I cannot time one here.
