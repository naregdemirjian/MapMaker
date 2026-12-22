# Galaxy maps and the Galaxy Studio: decisions (D3000 to D3999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D3000. The rules: `docs/STREAMS.md`.

## D3000 (22 December 2026): the galaxy's new look: study and plan; nothing built

**Why**: the user finds the galaxies "generated", with "hard spots" and "artistic lines", and wants the quality of
a photograph from every side (`docs/research/galaxy-look/THE_WISH.md`).

**What**: a study and a plan in `docs/research/galaxy-look/` (`PLAN.md` first). The app is unchanged.

- 55 photographs studied; the facts a picture must show: `study-1…`, `study-2…`.
- Today's faults named beside photographs: `today-why-it-fails.jpg`. One cause: a flat map with laid pieces.
- **Chosen way: the made history.** Gas bits moved through 260 million years (turning, crowding in arms, stirring,
  sticking, star birth, the newborn pushing and lifting gas); dust and stars lie where they end. Stars are points;
  light is marched through a true 3D dust cloud, colour by colour; then a camera.
- Proof pictures by a trial kit outside the app (`proof-1…` to `proof-5…`), six kinds, from every side.

**Measured / seen**: by eye beside photographs the new pictures read as photographs, today's as drawings.
**Blind tests (a fresh judge, ours among photographs): failed twice**, 5 of 5 and 7 of 7 of ours named, no photograph wrongly (`BLIND.md`); tells: repeating small marks, soft dust, evenness. Making a finished galaxy: 81 to 117 s; a picture 25 to 45 s (4 cores, no graphics card,
the kit's language). Times on a graphics card are estimates only.

**Tried and not kept**: gas as ridges of wound noise (marbling); gas as wound clouds (smeared paint); dust lanes
drawn into the foundation (ruler lines); a softer dust law (grey veil); strong feedback (clean holes with clawed
rims: the "plates"; found by drawing the dust alone); mending the plates on the stars' side.

**Open**: sharp dust threads close in; patterns in the middle; bold arms; edge on close; kinds not proved
(starburst, faint dwarfs, Sombrero, square spiral); nothing run on a graphics card. The brown colour was a fault of the
camera (too little young light, a stretch that turns highlights orange), cured in trial C. **Not ready to
build: a second round of study comes first** (`PLAN.md` section 8, "The next round").

## D3001 (23 December 2026): the new look, round 2: the history by real forces; better than today's, not yet beside the reference; nothing built

**Why**: round 1's Milky Way had thin rings, fog for dust and an orange edge-on ribbon; beside the user's
reference it would have read as worse than today's. Round 2 was to bring it beside the reference.

**What** (study only; `docs/research/galaxy-look/`, kit in `kit2/`): the gas now moves by real forces (turning,
arms' and bar's pull as turning patterns, pressure, shocks, own gravity, shared stirring, push and lift of newborn
stars; spent clouds). Lanes on the arms' inner edges, feathers, bar lanes, a ring at the heart and fleecy pieces
then come by themselves. The Milky Way uses the app's own arm courses (`drawnModel`). Dust from the gas in 24
layers; pink from each cluster's own newborn stars times dense gas; faint stars a glow, bright ones points; the
camera's exposure falls toward edge on; finer dust on demand close in. Six kinds from one method. `PLAN.md`
rewritten whole.

**Measured**: making a galaxy 155 to 215 s, relighting 55 s, a picture 50 to 65 s (4 cores, no graphics card).
**Blind judge: 7 of 7 of ours named** (75 to 95 % sure), no photograph miscalled. **Critic beside the reference:
plainly better than today's; does not stand beside the reference** (arms as near-circles, dust as beads, pink on
every bead, no clear long bar, soft and cold close in). Edge on and steep tilt: right by eye beside NGC 4565.

**Found**: the Milky Way reads as rings because its measured courses are wound tight (Perseus 9°); the two-armed
galaxy of the same method has bold open arms. The gas layer came out twice as thick as set (the lift), which hid
the star layer edge on. A kind with few young stars needs fainter stars, not fewer clusters.

**Tried and not kept**: strong own gravity or push (blobs); random speeds per gas bit (washes out); a thin dust
sheet with a strong law (orange lace); a steep birth law (white plates); pink as a share of gas (equal dots);
3 million bits at half steps (fainter dust); a sharpening move on children (hardly seen).

**Open**: arms as rings (the user's decision: strengths, or courses); dust beads; pink too even; close view soft;
the middle; quality levels give different galaxies (no trusted draft); ragged weak; starburst, dwarf, Sombrero
not tried; the feature table not checked again against the code; nothing run on a graphics card.

## D3003 (22 December 2026): the new look, round 3, second part: bold arms and dark gaps; two critics say no, "plainly better than today's"; nothing built

**Why**: after the first part the Milky Way from above was pale and thin beside the reference: arms as thin rings,
pink as beads, dust as hairlines, a plain oval middle, two tubes at the rim (D3002).

**What** (study only, `docs/research/galaxy-look/kit4/`; nothing in `src/`):

- The arms' pull as broad wells (0.8 kpc for the two strong arms, 0.3 to 0.4 for the weak), none where the
  pattern turns with the stars. A cloud ripens 10 to 40 Myr before it bears stars.
- A second, broader field from the same courses for the stars: the old light swells on it, and stars past their
  first youth are weighted by it (ragged, uneven along each arm).
- The layers of light weighed apart: old × 0.45, stars × 2, a steeper tone curve; warm inside, blue outside.
- Dust strength 0.15, a layer of 65 pc, none beyond 16 kpc. Pink from each young cluster's own scattered stars.
- A long thin bar with a steep climb and a small heart, dim bays, dust from 2.2 kpc.

**Seen**: the rim's tubes are gone; newborn stars lie in ragged groups across the arm, not on a string; the
picture has bold bands with dark gaps, cream to blue. Ring colours 206/176/166, 148/119/118, 81/73/84 (the
reference 221/194/176, 134/118/123, 76/75/93); no white pixel. **Two fresh critics: no**, the middle first ("a
flat, cream, blown-out oval with a hard rim"), then the hard right rim, arms as shells, thin dust lines, even
pink. Against today's app: "plainly better". Close in, beside M51 and M83, it is soft. Pictures:
`r3-4-milky-way.jpg`, `r3-5-pieces.jpg`, `r3-6-close.jpg`, `full/r3b-*`, `trials/R3-08` to `R3-13`.

**Tried and not kept**: the wave at full strength (two white bands, a near ring); pink by the gas's shape (loops)
or without it (balls); for the middle: no dust inside 2.5 kpc (an egg), dust kept (a whorl of loops), the loops
blurred (a target), a bar pull a third as strong (the same ring).

**Open**: the middle (its cause is the history's gas ring round the bar); the great arm's hard outer rim; arms as
shells; dust banks; the close view's softness; the blind test (not run); the 20 pc level; the other kinds.
Details and guesses: `LOG.md` section 8.

## D3002 (22 December 2026): the new look, round 3: threads in place of beads, light from points; a fresh critic still says no; nothing built

**Why**: round 2 was plainly better than today's but not beside the user's reference: the picture was carried by
chains of black lumps on airbrushed bands (the parent session's verdict on `trials/R2-06-…`).

**What** (study only, `docs/research/galaxy-look/kit3/`; the Milky Way from above alone; nothing in `src/`):

- The history's laws in solar masses per square parsec and parsecs; the level is the softening alone.
- A cloud's life: gas in a newborn cluster's reach is torn for 25 Myr (no star birth, little pull, ragged kicks
  its neighbours share). Gas colder where denser (pressure as density to the 0.6), stirring down to 50 pc.
- Every cluster's stars are free bodies in the history (8 million) and drift, shear and come apart there; all
  light under 300 Myr is drawn from them as points; the generations before as groups of very unequal size grown
  from the history's oldest members.
- Dust by real strength (doubled), richer inward; each parcel's children laid along the line of its neighbours.
- Pink by cluster (power as mass to the 1.3, size with power, 10 Myr, the gas's own shape). A tone curve with a
  long shoulder; the bar's pillar mended; dark bays beside the bar; Scutum–Centaurus and Perseus 1.45, the rest
  0.3 to 0.5.

**Seen**: a coarse run (h 80 pc, 2 minutes) is a blurred copy of a fine one (h 40 pc, 18 minutes): the same lanes
in the same places. The beads are gone at both levels; with the colder gas the whole disc is a web of threads.
Ring colours 234/209/201, 158/132/136, 86/78/91 against the reference's 221/194/176, 134/118/123, 76/75/93; no
white pixel. **A fresh critic (before the last mend): no**: "the core, the bead-string nebulae and the ring-like
arms give it away at a glance"; equal or better: crisp stars, a sharp surface, one convincing star-forming ridge.
Pictures: `r3-1-milky-way.jpg`, `r3-2-pieces.jpg`, `r3-3-close.jpg`, `trials/R3-*`.

**Tried and not kept**: tearing with one reach for every cluster (two thirds of the gas torn, no clouds); the
older light as a smooth share of the old disc (haze) or as even points (airbrushed); real dust strength undoubled
(hardly seen); round pink glows (balls); the bar's dust lanes kept inside 2.5 kpc (squiggles on a bright oval).

**Open** (the round stopped for want of room, not finished): the middle as a long bar; arms as rings; pink only
on the lanes; dust without body; tubes at the rim; the level of 20 pc; a critic on the last mend; the blind test;
the close view beside M51 and M83; the other kinds with the new laws. Details: `LOG.md` section 7.

