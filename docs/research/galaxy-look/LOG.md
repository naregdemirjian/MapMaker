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
