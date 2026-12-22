# The galaxy's new look: the plan

22 December 2026. A study and a plan. **Nothing in the app is changed yet.** Every picture named here is in this
folder and can be drawn again with the scripts in `kit/`.

## At a glance

**The pictures first, in this order:**

1. `today-why-it-fails.jpg`: today's app beside your reference and real photographs, each fault named.
2. `proof-1-milky-way.jpg`: the new way: a Milky Way from above, tilted and edge on, beside today's, your
   reference and photographs.
3. `proof-2-close.jpg`: close in, full size: today, the new way, a photograph.
4. `proof-3-kinds.jpg`: five other kinds of galaxy, each from above, tilted and from the side, beside a photograph
   of its kind.
5. `proof-4-turn.jpg`: one galaxy as the camera goes round and over it.
6. `proof-5-draft-and-finished.jpg`: what the studio would show while you work, and at the end.

**What I found**

- Today's galaxies are *drawn*: arms are bands, dust is pen strokes, star clouds are stamped blobs, pink is beads on
  a line. However fine the pieces, the eye sees that they were laid. That is the "generated" look. And the dust is
  paint on a flat plate, so tilted and edge on it is wrong.
- Two more ways of drawing (finer noise, bent and wound) failed the same way: marbling and smeared paint.
- **What works is not drawing at all: the software lets the galaxy happen.** Millions of bits of gas are moved
  through a quarter of a billion years: the disc turns faster inside than outside, gas piles up in the arms, clouds
  stick together, stars are born where gas is dense and blow the gas about. Dust, stars and glowing gas are then
  simply *where they ended up*. Nothing is placed, so nothing repeats and there is no stroke to see.
- Then the picture is taken the way a telescope takes it: every star is a point of light, the light travels through
  the real dust cloud in 3D to the camera, colour by colour (dust takes blue first, so light through dust goes
  brown). So the galaxy is right from every side, and near and far side differ as in photographs.

**How good is it, honestly**

- By my own eye beside photographs: whole, tilted and close in, the new pictures look like telescope pictures of
  a galaxy with faults, where today's look like drawings. That is my judgement; the blind test is the harder one.
- Checked blind: **it does not pass yet.** Twice a fresh judge, given our pictures mixed among photographs, named every one of ours (5 of 5, then 7 of 7) and no photograph wrongly. After the first round's mends the judge was a little less sure and said of our best that "at a smaller size I would likely have called it real". What still gives it away: small marks that repeat (red knots of one size, a combed middle), dust that is soft where a photograph has sharp threads, grain that is too even.
- **It does not yet reach your reference**: the arms are thin rings where yours are broad bright bands; the dust is
  soft; the middle and the close view from the side are weak. The proof sheets are also too brown: that was a
  fault of the camera's settings, cured in a last trial (`trials/C-young-light-and-white-highlights.jpg`).
- All proof pictures come from a trial kit outside the app (slow, on the processor). In the app the same steps would
  run on the graphics card. The times for that are estimates, marked as such.

**What it costs**

- A galaxy must be *made* before it can be shown: about a minute and a half for the finished one (measured here on
  a small machine without a graphics card). A quick draft within seconds is planned but not proved. Once made, it
  turns freely.
- About ten working sessions to build, each ending in something you can see. Today's look stays in the app, whole
  and working, until you say the new one is better.

**What I need from you**: two decisions, at the end ("Decisions for you"). My advice: one more round of study
before building.

---

## 1. What real galaxies look like

Sheets: `study-1-from-above.jpg`, `study-2-tilted-edge-kinds.jpg` (pieces of 28 galaxies; 55 photographs studied
whole and close; credits in `README.md`). The facts a picture must show, by how close one looks:

| Seen | What a photograph shows |
|---|---|
| Whole | A smooth warm glow, brightest in the middle. Arms that fork, kink and fade; no two alike. The edge fades, it is not an outline. |
| Arms | A dark dust lane on each arm's inner edge that breaks and doubles; spurs leave it and cross to the next arm. Pink knots on the lane, blue grain just beside it. |
| Close | Dust is a web of threads with thick and thin, hard and soft edges; light glows through it. Pink knots are ragged, of very unequal size. Stars are grains, never blobs. Grain everywhere. |
| Tilted | Dust is dark on the near side, nearly unseen on the far side. The middle stands above the disc. |
| Edge on | A dark lumpy lane, thinner than the layer of stars, with wisps rising from it. |
| Other kinds | Lens-shaped: smooth glow, thin rings of dust. Round: glow only. Ragged: clouds of grain and pink, no order. Fleecy: hundreds of short arcs, no long arm. |

## 2. Why today's look fails

Sheet: `today-why-it-fails.jpg` (today's Milky Way and two invented galaxies, drawn by the app's own code at the
map's size).

1. Arms are bands of even width; the disc's edge is a clean oval.
2. Pink dots of one size strung like beads on a red line.
3. Blue star clouds are blobs of a few shapes, strewn like confetti.
4. Dust is thin brown pen strokes of one length, laid along the turning: a brush pattern.
5. Tilted, near and far side look the same: the dust is paint on a plate.
6. Edge on there is no dark lane, only a blue line in a smooth lens.

The cause is the same in all six: the picture is one flat map on which thousands of ready pieces are laid. The
light only passes through the dust straight toward the eye; no star lights anything.

## 3. How the new galaxy is made and lit

Four steps. Only the first is edited by hand.

1. **The foundation** (instant). What the studio's dials set, as today: kind, size, middle, bar, arms, winding,
   rings, and so on. From them soft maps: where the old stars are, where the arms run, where there is gas. The arms'
   courses are the very ones the app uses today, so star systems stay on their arms.
2. **The history** (the making). Some millions of bits of gas start spread over the disc and are moved for 260
   million years in small steps. They turn with the disc (faster inside), slow down and crowd in the arms, are
   stirred by a slowly changing push that neighbours share, stick where they are dense, push apart where too
   crowded. Where gas is dense, star clusters are born; the newborn push the gas away and up, out of the plane.
   What comes out: **a 3D cloud of dust**, and **a list of star clusters with their ages**.
3. **The stars**. Each cluster becomes many single stars: points, never blobs. Young clusters are tight and
   blue-white; old ones have spread, drifted and sheared, and are paler. A few bright stars, very many faint. The
   old stars are a smooth warm glow plus a fine grain of points.
4. **The photograph**. From the camera a ray goes through the galaxy for every pixel. It gathers the glow of old
   stars and of the gas lit by newborn stars, and loses light in the dust it passes, blue most. Every star point is
   dimmed by the dust between it and the camera. Then the camera: a slight blur, glow round bright things, a
   brightness curve as telescopes' pictures use, a little grain.

Because the dust is a true cloud and the stars true points, the picture is right from above, tilted, edge on and
from inside, and things shift against each other as the camera moves.

**Lighting through the dust**: the browning and dimming of light through dust, the near side darker than the far,
and gas glowing round newborn stars are all in the proof pictures. **Not yet in**: dust itself lit by nearby stars
(a faint blue haze round bright clusters). The app tried that once in the old look and dropped it (D906). It is a
build step of its own here, kept only if the eye says it helps.

## 4. The proof

All by the trial kit, each beside a photograph at the same scale. Whole pictures at 1,916 × 1,118 are in `full/`.

- `proof-1-milky-way.jpg`, `proof-2-close.jpg`, `proof-3-kinds.jpg`, `proof-4-turn.jpg`.
- **Blind tests**: `BLIND.md`, `blind-1.jpg`, `blind-2.jpg`. Round 1: 5 of 5 of ours caught (85 to 97 % sure). Round 2, after mends and with other pictures: 7 of 7 caught (85 to 90 % sure). No photograph was called computer-made in either round. The sky (foreground stars, far galaxies) and the overall glow now pass; the judge's hardest were the lens-shaped galaxy tilted and the barred galaxy.

**What the critic still sees** (worst first):

1. **Dust is soft.** At the map's size and closer a photograph shows sharp tangled threads; ours are cloudy. The dust cloud's finest cell is too coarse. (Build step 8; unproven.)
2. **Red knots too alike**: round, one size, one red. Real ones have shells and holes and range from specks to giants.
3. **The middle**: combed rings and squiggles in barred and round galaxies; weak bar lanes.
4. **Arms too quiet and too ring-like.** The two-armed galaxy does not have M51's bold arms.
5. **Edge on, close**: a band with an orange rim; too few lumps and wisps; the disc runs out too evenly.
6. **Pale patches with rust rims** beside lanes (holes blown in the dust): fewer than before, not gone.
7. **The ragged galaxy** is a tidy oval with wormy dark lanes; NGC 4449 is a loose swarm.
8. **The lens-shaped galaxy's dust** is rows of small dashes; NGC 7049's is long fine hair.
9. **Colour** is browner and duller than the best photographs; pinks lean to red.

## 5. What the studio shows, and how long things take

| When | What you see | Time |
|---|---|---|
| While a dial moves | The foundation as a soft picture: shape, arms, bar, rings, tilt. Honest sketch, no fine dust. | at once (as today's quick picture: 13 to 48 ms) |
| A moment after you let go | A **draft** galaxy: the same history with few gas bits. Same arms and large shapes, coarser dust, fewer stars. | **estimate**: a few seconds. Measured in the kit: 49 s, but nearly all of that is the kit's fixed work at full size, not the gas bits (see the note) |
| While you look | The draft sharpens by itself to working quality, with a small "Making…" bar. You can turn it meanwhile. | measured in the kit: 53 s (1.5 million gas bits) |
| At "Use" / "Finish", The render, posters, films | The **finished** galaxy: most gas bits, finest dust, most stars. With Stop and Resume. | measured in the kit: 81 to 117 s (6 million gas bits). Posters would use more and take a few minutes: **estimate** |
| Turning a made galaxy | The photograph is retaken for each view. | here 25 to 45 s a picture on the processor; **estimate** with a graphics card: under a tenth of a second |

Measured on this study's machine (4 processor cores, no graphics card) in the kit's slow language: `proof-5-draft-and-finished.jpg`. **Honest note on the draft**: in the kit a draft is hardly faster than the finished galaxy, because the kit does its field work at full size whatever the number of gas bits. A fast draft needs that work done small; this is not proved and is the first thing build step 1 must show. If it cannot be made fast, the studio shows the soft sketch until the galaxy is made (about a minute).

**The same galaxy on every computer**: the history runs in the app's exact arithmetic (WebAssembly, as the planets'
erosion does since D345), with numbered lots, never on the graphics card. So a design gives the same galaxy
everywhere. Only the photograph is taken on the graphics card.

**Kept with the project**: the design, as today (a few lines of text), and the face-on picture, as today. The made
galaxy (some 30 to 100 MB) is kept on this computer only and made again when missing. The Milky Way comes ready
made with the app (made once by the app's own code), so it never makes you wait.

## 6. What happens to every feature

Nothing is removed. Today's look stays selectable until the new one is accepted.

**The studio's steps and dials**

| Feature | In the new look |
|---|---|
| Start: 19 starting points, My galaxies, This project's galaxies | All kept. Each is a set of dial values. Each is checked beside the photograph of its real twin (a build step). |
| Kind of galaxy (round … spiral … ragged) | Sets how much gas, how strong the arms, how young the stars, how wild the stirring. Round: almost no gas. Ragged: no arms, strong stirring. Proved for five kinds. |
| The middle, Middle's light, Roundness | The middle's glow (as today, smooth light), which the dust then crosses. |
| Bar | Old light of the bar plus gas drawn along it; the history makes the bar's lanes. |
| Size | The galaxy's true size. Clouds keep their true size, so a small galaxy looks coarser, as real dwarfs do. |
| Star birth, Where stars are born | How many clusters the history bears, and where. |
| How faint | The exposure, as today. |
| Lopsided | The foundation's maps shifted, as today; the history follows. |
| From the side: Boxy, Thick disc, Flare, Bent edges, Dust above the plane | Old light as today. Bent edges bend dust, stars and star systems alike (in the kit already). Dust above the plane: how hard the newborn lift the gas (proved: the edge-on wisps). |
| Around it: Faint glow, Its size, Star clusters round it | As today (smooth glow, points). |
| "New random details" buttons | A new lot number for the history. |
| Arms: number, Winding, Where they start, How far they reach, Pattern number, Arm names | The arms' courses, exactly as today. |
| Tidy or fleecy | Tidy: gas held to the arms. Fleecy: free gas, strong stirring (proved). |
| Branching | Side arms in the foundation; the history frays them. |
| Arm shape (curved … angular), Corners | The angular course goes into the foundation. **Unsure**: the history will round the corners a little. To be seen. |
| Rings (up to 4, all eight dials) | A ring of gas and old light in the foundation (proved: the barred galaxy with a ring). |
| Little galaxies | First as today (soft glows). Later each a small made galaxy of its own. |
| Brushes: Star birth, Stars, Dust, Clear dust, Old light, Tint | Strokes change the foundation before the history: more gas here, none there, birth here. The history then makes natural shapes from them, so a stroke never shows as a stroke. Tint colours the light as today. |
| Map step: star systems, where they lie, home, pins, realms, names | Untouched. Systems ride the arms' courses, which do not change. A check sheet (systems over the picture) is a build step. |
| Surprise me, variations, Before, locks, undo, drafts, What it is, About this | Untouched (they work on dials). |
| The five views, Full screen | The same camera. Close in is where the new look gains most. |

**The rest of the software**

| Feature | In the new look |
|---|---|
| The Milky Way | The same measured arms and the same Sun's place. Comes ready made. |
| Star systems riding the galaxy | Untouched: same carriers, same push, same warp. |
| The map's 3D view | The new photograph, retaken as you turn. Marks, names and realms over it as today. |
| The Look… window (Brightness, Dust, Young stars, Glowing gas, Bulge and bar, Single stars, Far galaxies, Glow) | Each slider has its plain twin in the new photograph. None needs the galaxy made again. |
| "The render" (the kept photograph) | Made from the finished galaxy. Renders already kept stay as they are and stay shown. |
| The quick picture, thumbnails | From the foundation (while dials move) or from the made galaxy seen from above. |
| The picture without 3D (fallback) | The face-on photograph, taken once on the processor by the same code (the kit does exactly this), laid flat as today. |
| The globe's zoom out to the galaxy | The Milky Way's new face-on picture in place of the old painted one. |
| Posters, zoomable pictures, shots, export layers | The finished galaxy, photographed piece by piece. Stars stay sharp points at any size; the dust is made finer for large pictures. |
| Films round and through the galaxy | Frame by frame as today. Now with true depth: stars and dust shift as the camera moves. |
| Galaxies kept in projects (D908) | Shapes, star systems, names and kept renders never change. Their look follows the app, as you decided: shown to you first. |
| Graphics card limits (D437, D900) | The photograph needs 5 pictures a program (16 allowed) and is cut into short slices as today. |

## 7. Build steps

Each is one session and ends in something seen. Today's look keeps working throughout.

1. **The history in the app's own code**, exact on every computer. Seen: gas pictures of six kinds, the same as
   this study's.
2. **The photograph on the processor.** Seen: whole pictures of six kinds from the app's code beside the kit's.
   This is also the fallback picture.
3. **The photograph on the graphics card**, in the map, for the Milky Way, behind a switch. Seen: the Milky Way in
   the app from four sides, with measured times on a real card.
4. **The camera**: exposure, glow, foreground stars, far galaxies, the Look… sliders. Seen: a sheet of each slider.
5. **The studio**: sketch while dragging, draft, sharpening, "Making…" bar; every Shape and Arms dial. Seen: a sheet
   of each dial at two values.
6. **Extras and the side**: rings, bent edges, flare, thick disc, glow, clusters, brushes into the foundation.
   Seen: a sheet of each.
7. **The 19 starting points**, each beside its real twin; the kinds tuned (round, lens, ragged, starburst, faint).
8. **Finished pictures**: The render, posters, zoomables, shots, films, Stop and Resume; finer dust close in.
9. **Old galaxies and the Milky Way**: the measured arms, the star systems check, the globe's zoom out, thumbnails.
10. **Dust lit by stars**: a trial; kept only if the eye says so.
11. **Windows and a real card**: times, memory, the computer test. Then you look, and the new look becomes the
    usual one when you say so.

## 8. Risks, and what I am unsure of

- **Times on a graphics card are estimates.** Nothing here ran on one. The app's own rule (work in short slices)
  fits the method, but step 3 is where it is proved.
- **The making time** (a minute or two for a finished galaxy) is measured in the kit's language, not the app's. In
  the app's exact code I expect the same or faster; proved in step 1.
- **Very close in** (closer than about 25 light-years a pixel) the dust goes soft, because the dust cloud has a
  finest cell. Stars stay sharp. Step 8 makes the dust finer in the part in view; how far that goes is not known.
- **The middle of a barred galaxy** still shows a few wormy dust lines, and the bar's lanes are weak.
- **Kinds not proved**: starburst with blown-out red filaments, faint dwarfs, the Sombrero, the square spiral.
- **Tuning**: each kind needed its own settings for the history. The studio's dials must reach all of them
  smoothly. Step 7.
- **Bold arms**: the proof's arms are quieter than your reference's. Stronger arms were not tried to the end.

**The next round** (not tried; the parent session's reading of the pictures, which the colour trial already bore
out in one point):

- *Rings instead of arms*: in the history every clump lives for the whole 260 million years and is wound to a
  circle. Real clouds live 10 to 30 million years; only the arms' pattern stands. Try: lifetimes tied to the local
  turning time, random speeds of the gas bits (about 8 km/s), clouds that bore stars broken up by random kicks.
  Judge on the gas picture alone: feathers at 20 to 50 degrees, no closed rings.
- *Arms as broad bright bands*: about half of a disc's blue and green light from stars under a billion years;
  stars under 50 million years outlining the arm as a band; two arms bolder than the others.
- *Sharp dust*: smoothing by the local spacing of gas bits, less pressure at small sizes, a last sharpening move
  down the slope of the density (the "adhesion" step cosmologists use for filaments), small bits born in dense cells.
- *Edge on*: lumpy dust with holes, young stars in and just outside the dust, a greyer dust law.

## 9. Tried and not kept

- Gas as ridges of wound noise: marbling. Gas as wound clouds: smeared paint. (Anything made by bending a pattern
  shows the bending.)
- Dust lanes drawn into the foundation: ruler lines.
- Softer dust law: a grey veil, no feathers.
- Strong push of newborn stars on the gas: clean holes with clawed rims ("plates").
- Mending those plates on the stars' side (smaller clusters, shear, colour): no cure; the cause was the dust.
- Details: `LOG.md`.

## 10. Decisions for you

1. **Build now, or study one more round first?** I recommend **one more round of study first**. The way is right
   (nothing drawn, right from every side) but the Milky Way from above does not yet stand beside your reference:
   its arms are thin rings, its dust is fog, and a fresh judge tells it from a photograph every time. The next
   round has clear things to try (section 8, "The next round"). Build when a Milky Way from above and tilted stands
   beside the reference without excuse. Today's look stays until then.
2. **Colour** is no longer a decision. The brown look of the proof sheets was a fault, not "true telescope
   colour": too little young light, and a brightness curve that turns everything bright orange. A last trial
   (`trials/C-young-light-and-white-highlights.jpg`) gives blue-white arms and a cream-white middle, as Hubble's
   pictures and your reference have. The proof sheets were drawn before it and are too brown.
3. **Waiting.** A finished galaxy takes a minute or two to make the first time. I recommend: a soft sketch at once, a
   draft as soon as it can be made (seconds if build step 1 proves it, else about a minute), sharpening while you
   look; only "Use" waits for the finished one.

## Appendix: for the builder

- **Kit**: `kit/glx.py` (foundation maps, stars, the march, the camera), `kit/hist.py` (the history), `kit/kinds.py`
  (six designs), `kit/r.py` (one view), `kit/proofshots.py`, `kit/proof.py`, `kit/study.py`, `kit/today.py`,
  `kit/blind.py`. Python with numpy, scipy, numba, Pillow (BSD and MIT-like licences; **study only, nothing of them
  goes into the app**). The app needs no third-party code for this: a small FFT or summed waves for the stirring
  fields, written here.
- **History** (`hist.history`): parcels x, y, z, v in the pattern's rotating frame; flat curve 220 km/s; step 4 Myr,
  65 steps; dwell in the arm map (`armc`); stirring potential of four scales (3, 1.2, 0.45, 0.18 kpc), renewed every
  20 Myr, looked up at each parcel's place when the stirring began (so it moves with the gas); damping rising with
  density (`tau`); pressure from the smoothed log density (`press`); pull to the arm's ridge (`armpull`); clusters
  drawn from parcels with chance rising as density^1.6 times a per-parcel fertility; mass law M^-2; push from the
  last five batches of clusters (`feedback` 0.12, in plane) and lift (`lift` 0.6, out of plane); vertical
  oscillation 70 Myr. Output: 2,048² × 16 slices over ±0.56 kpc, adaptively smoothed; 100,000 clusters.
- **Dust law**: column c (face on, in the green) → × (c/1.3)^0.8 / (1 + c/9): thin gas clear, lanes dark, capped.
  Per colour 0.72, 1.0, 1.38.
- **Stars**: 3 to 6 million young points from clusters (spread 10 pc × M^0.33 + 4.5 pc/Myr × age, five sub-clumps,
  shear, own drift 7 km/s), luminosity law slope 1.6 over a thousandfold, fading as (age + 3 Myr)^-0.85, colour by
  age, 3 % red supergiants; 1.5 million old-disc grain points.
- **In the app**: the history in C compiled to WebAssembly in a worker (deterministic: own exp/log, integer
  hashing, fixed order; no threads inside one history, or threads with fixed partition). Products: dust as an R8 3D
  texture (2,048² × 16 = 64 MB finished; 1,024² × 16 = 16 MB working), HII map, old-light map, height map, star
  points in a buffer (12 bytes each). The march: one program reading 5 textures. Star dimming: the march also
  writes the transmittance to the camera at four depths (one RGBA target); the points program reads it once per
  star. Slices as D900. Exposure metered once per design face on, as today (`designExposure`).
- **Draft**: fewer parcels on smaller maps. The stirring fields must be built from a fixed list of waves, so that
  draft and finished share the large shapes (in the kit they are random fields of the map's size: see
  `proof-5-draft-and-finished.jpg` for what that gives).
- **Old galaxies**: the foundation's arm map comes from `drawnModel`'s arms' field (D916), not from the kit's own
  log spirals. Not tried here.
