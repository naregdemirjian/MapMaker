# The judging kit (step 4a, D903; edge on and the sky, step 5b, D906)

The Galaxy Studio's yardstick for the look (the plan, section 6): Hubble's photographs of four spirals and today's
galaxies measured alike, plain noise as controls, and the honest gap sheet. It changes nothing in the app: today's
galaxies are drawn by the app's own code in the test browser. The pictures of its last run are in `../step-4a/`, its
figures in `results/`.

## The rules

- **The judging scale.** Every picture is cropped as recorded (`twins.json`: M51's left 72 %, its companion left out),
  resampled (Lanczos) so its half-light radius is 220 px, saved once as a JPEG at quality 85 and read back. Then
  measured, on its display values. Today's galaxies are drawn face on, 1,280 px square (half-light radius about 306 px),
  16 samples (4 give the same figures).
- **Knots count from 3 px.** The band of a measure is the four twins' range; a picture passes it inside the range
  widened by a quarter (an eighth of its width each side).
- **The controls** (`controls.py`): a round disc with the twins' mean light by radius, plain grey or in the twins' mean
  colours by radius, with fractal noise (grey; its power falling as the scale's −2.5th power, the twins' own slope) or
  white grain (each colour apart) as a factor on its light, at the strength that gives the twins' fine detail; two seeds:
  eight pictures. A measure any of them comes within, even at the range widened by half (a quarter each side), only
  informs: it cannot tell a galaxy from noise. At half and twice that strength (sixteen more) they show how far a gate
  holds. The colour of a region (the middle's, the outer disc's) is not tested by them: plain noise has none of its
  own. The outskirts inform while the photographs show under nine tenths of them.

## The measures (`measure.py`)

The planning's (`../tools/measlib.py`), kept as they were with knots from 3 px: fine detail at three scales, the
middle's, the arms' and the outer colour, large-scale colour variety, pink knots (pinker than red by 0.07) and their
largest over the median, the dark share, the spectrum slope. New: small-scale colour variety (blue over red at a knot's
size against 0.1 radii round it); pink and blue knots by hue contrast (a tenth pinker or bluer than around, and brighter);
the slope of knot sizes and the biggest over the typical one; dust on the arms (darker and redder features, from 3 px,
on the brighter half of each ring) and how much of it lies along them; arm contrast and order (round rings of the
galaxy's plane); the outskirts at 1.6 to 2.6 radii, point sources apart (their light, clumps, colour, point sources).
The new measures read colours above the sky (each colour less its own). Step 5a's (D905): dust as dark places redder than
the light round them (on the arms, places darker by a twentieth at a knot's size than the light within 0.05 radii, their
colour against that light's with its brighter places, the knots, left out; the mean, signed: plain noise has none on
average, so it gates), and the long dust features' width and length (px at the judging scale; they inform). Not kept
(trial 1): dust darker and redder on the arms' inner side than their outer, across each ridge of the arms: Hubble's twins
do not agree (M51 0.09 redder inside, NGC 1300 0.04 bluer), and noise comes within.

## Edge on and the sky (step 5b, D906)

`edge.py`: a galaxy seen from its side, photographs and renders alike at their own size (shares and colours, not
sizes): the plane found from the light's moments and turned level, then column by column along the disc (the bulge left
out) the lane's depth (its darkest row against the brightest on both sides; 0 black, 1 no lane), the same of the summed
columns (D487's), blue over red at the lane's edges (where the light first climbs halfway out), at its floor and at its
shoulders (the brightest rows beside it, against the disc two half-heights out: look 3's orange lane), the edges' and the
disc's saturation, the lane's width in the light's half-heights. The twins (`twins-edge.json`, `refs/edge/`): NGC 891 and
NGC 4565 close in (Hubble), NGC 4013 (Hubble), NGC 5907 and NGC 4565 whole (from the ground). Plain noise on a disc with no
lane gives depths of 0.61 to 0.72 and grey colours: these measures inform (the edge-on kind's gates come with step 13).
`sky.py`: a picture's sky as its camera leaves it: its level, its grain (what a 1.5-px blur leaves, robustly), how much
of it neighbouring pixels share, and point sources a million pixels of sky above 12, 30, 60 and 120 levels.

```bash
python3 -I docs/research/galaxy-studio/kit/edge.py "NGC 891=docs/research/galaxy-studio/kit/refs/edge/potw1220a.jpg" "now=<render.png>"
```

```bash
python3 -I docs/research/galaxy-studio/kit/sky.py "M51=docs/research/galaxy-studio/kit/refs/heic0506a.jpg" "now=<render.png>"
```

## The look check's sheets (step 5c, D907)

Nothing in the app changes; the pictures are in `../step-5c/`.

- **The blind sheet** (`blind.py`, `blind.json`): six look-4 renders (`blind-*` jobs: the default spiral from above,
  tilted and edge on; three other designs) and six Hubble photographs the user had not seen, all in one 4:3 frame at the
  screen's height (1,490 × 1,118: a render drawn so; a photograph cut round its galaxy and made smaller, never larger),
  shuffled from the seed; page 1 whole, page 2 a piece of each one pixel to one, cut by one rule (0.8 half-light radii
  out along the long axis); the key apart (`key/`), the photographs' credits in it and in `blind.json`.
- **The look sheet** (`look.py`): the new default spiral beside the four twins at the judging scale, whole and in
  pieces one pixel to one, from `run.py`'s judged pictures.
- **The 1:1 kit** (`onetoone.py`, `onetoone.json`): arm, inter-arm and middle pieces of the default spiral drawn at
  Hubble's own scale beside its full M51 (6.06 light-years a pixel) and M101 (5.57), at ESA/Hubble's distances.
- **Older galaxies before and after** (`older.py`; `older/`): a job marked `older4` draws one of today's galaxies as
  look 4 would, on its own shape: its arms (the Milky Way's painted far side too) carry look 4's star clouds and the
  dust they place, with its colours and camera; its arms, bar, middle and places are its own. `shoot.mjs` puts
  `older/` between the renderer and the app's galaxy modules for the kit's bundle only; an unmarked galaxy goes through
  the app's own code (the same pictures byte for byte without it: `KIT_NO_OLDER=1`). Decision 1's pictures, not the app.
- **Every start in one table** (`starts.py`): each render named measured against the last run's bands, standings and
  controls, gates first.

```bash
sh docs/research/galaxy-studio/kit/fetch-blind.sh <scratch>/photos
```

```bash
node docs/research/galaxy-studio/kit/shoot.mjs <jobs.json> <scratch>/renders
```

```bash
python3 -I docs/research/galaxy-studio/kit/onetoone.py jobs <scratch>/onetoone-jobs.json
```

```bash
python3 -I docs/research/galaxy-studio/kit/blind.py <scratch>/renders <scratch>/photos <scratch>/sheets
```

```bash
python3 -I docs/research/galaxy-studio/kit/onetoone.py pages <scratch>/renders <scratch>/photos <scratch>/sheets
```

```bash
python3 -I docs/research/galaxy-studio/kit/older.py <scratch>/renders <scratch>/sheets
```

```bash
python3 -I docs/research/galaxy-studio/kit/look.py <scratch>/out <scratch>/sheets/look.jpg
```

```bash
python3 -I docs/research/galaxy-studio/kit/starts.py <scratch>/out <scratch>/renders <scratch>/starts.md studio-default="The default" ...
```

The jobs of step 5c are in `jobs-5c.json` (renders of the blind sheet, older galaxies, the table of starts); the 1:1
kit's are written by `onetoone.py jobs`.

## Running it

The renders of today's galaxies (about 40 minutes without a graphics card; `jobs.json`; a job may name a camera of the
map instead of face on, `camera` and `height`, and `render.ts` knows two more studio galaxies, `studio-two-arms` and
`studio-eight-arms`, and the default as made at step 4b, `studio-default-look2`):

```bash
node docs/research/galaxy-studio/kit/shoot.mjs docs/research/galaxy-studio/kit/jobs.json <scratch>/renders
```

The measures, the controls, the bands and the table (about 8 minutes; Python 3 with numpy and Pillow):

```bash
python3 -I docs/research/galaxy-studio/kit/run.py <scratch>/renders <scratch>/out
```

The gap sheet (two pages, `<scratch>/out/sheet/pictures.jpg` and `measures.jpg`); given a render of the spiral as it was
before a change (D904: step 4a's), both pages show it beside the spiral now:

```bash
python3 -I docs/research/galaxy-studio/kit/sheet.py <scratch>/out [<before.png> "Before (step 4a)"]
```

```bash
node docs/research/galaxy-studio/kit/sheet.mjs <scratch>/out
```

One picture's measures alone: `python3 -I docs/research/galaxy-studio/kit/measure.py name=<picture>[@x0,y0,x1,y1]`.
The photographs are kept in `refs/` (1,280 px, as published); `fetch.sh <folder>` downloads them again and checks them.

## Step 9a's sheets (D915)

`render.ts` draws a design with dials set, `set:<start id or default>;<key>=<value>;…` (the kind as the studio moves it).
`step9a.py <before renders> <after renders> <out>` makes the two sheets of `../step-9a/` from renders of the code before
and after (the same jobs, 800 px, 8 samples): the faults the new way of drawing arms mends beside M51, M81 and Hubble's
M51 one pixel to one (cut from `../step-5c/4-one-to-one-M51.jpg`); fleecy, branching and angular arms beside NGC 4414 and
M101; smooth and lens-shaped galaxies before and after.

## Step 9c's sheets (D916)

From step 9c the app itself draws today's galaxies and the studio's made at steps 4b and 5a as look 5 on their own shapes
(`drawnModel` in `src/space/galaxy.ts`, the preview of `older/` brought into the app): a job needs no `older4` mark for
it, and `older/` is kept only for step 5c's pictures (a job marked `older4` is drawn as look 4). `step9c.py <before
renders> <after renders> <out> [<first view before.png> <first view after.png>]` makes the pages of `../step-9c/` from
renders of the code before and after (the same jobs: the Milky Way at 924 × 500 from above and tilted, today's eight
custom galaxies and the studio's made at steps 4b and 5a tilted at 840 × 490, 12 samples; Fleecy and Sa face on at 640 px,
8 samples) and two screenshots of the Milky Way's first view (start-92). The table of the look kit: `results/starts-9c.md`.

## Step 11a's sheet (D917)

`render.ts`'s `set:` takes rings too: `ring=<0 nuclear, 1 inner, 2 outer>` adds one, a ring setting after it
(`ringLight=1.5`, `ringBirth=0.3`, …) sets the last one added. `step11a.py <renders> <out> <photographs folder>` makes the
page of `../step-11a/` from renders of `step11a.json` (560 px, 10 samples) beside three ESA/Hubble photographs of ringed
galaxies (downloaded for the sheet only, credited on it: `heic1712a` NGC 1512, `potw1427a` NGC 1433, `potw2433a`
MCG+07-07-072; `fetch11a.sh <folder>` gets them again).

## Step 12a's sheet (D918)

`render.ts`'s `start:` and `set:` take the lively starts (`start:ragged`, `start:starburst`, `start:bcd`) and the new
dials (`set:default;where=0.05`, `lop=0.45`, `kind=9`). `step12a.py <renders> <before render> <out> <photographs folder>`
makes the page of `../step-12a/` from renders of `step12a.json` (560 px, 10 samples) beside three ESA/Hubble photographs
(`heic0711a` NGC 4449, `heic0604a` M82, `heic0716a` I Zwicky 18; `fetch12a.sh <folder>` gets them again; their small
copies are the app's twins in `data/galaxies/`), and the default spiral with an outer ring rendered by the code before
step 12a (`h-default-outer-ring` in a snapshot of D917's commit) for the exposure before and after.

## Step 13a's sheets (D919)

`render.ts`'s `start:` and `set:` take the side starts (`start:ngc891`, `start:ngc4013`) and the side dials
(`set:default;warp=4;boxy=1;flare=2;thick=0.3;lifted=0.8`). `step13a.py <before renders> <after renders> <out>` makes
the two pages of `../step-13a/` from renders of `step13a.json` by the code before step 13a (D918's commit) and of
`step13a-after.json` by the code after it (900 × 330, 12 samples, 24 close in): the default spiral from the side and
close in before and after beside Hubble's NGC 891 and NGC 4013 (`refs/edge/`, turned level); the two new starts, the
lens-shaped galaxy and the Sombrero before and after, the Milky Way, a tilted view.

## Step 14a's sheets (D920)

`render.ts`'s `set:` takes the dials round the galaxy (`set:default;halo=4;haloSize=3`, `set:giant;clusters=6000`,
`faint=25`) and the Little galaxies card (`little=1;littleCount=8`, its settings after it); `start:` the faint starts
(`start:fornax`, `start:df2`, `start:malin1`). `step14a.py <before renders> <after renders> <out>` makes the two pages
of `../step-14a/` from renders of `step14a.json` by the code before step 14a (D919's commit) and of `step14a-after.json`
by the code after it (560 × 360, 10 samples, 8 for the little galaxies and the clusters, rendered after their last change): the giant smooth galaxy and the Sombrero before and after beside NGC 1132
and M104 (`data/galaxies/`); the default spiral with a glow round it; the faint starts beside the Fornax dwarf and NGC
1052-DF2; Malin 1's (no photograph); little galaxies; star clusters close in. Run with `KIT_CHROME=0` where Chrome is not
installed (the bundled Chromium).

## The photographs and their credits

For measuring and the sheets only, never in the app. Each is ESA/Hubble's 1,280 px picture as published (`twins.json`
holds its source, download, checksum and crop).

| Galaxy | Picture | Credit | Licence |
|---|---|---|---|
| M51, the Whirlpool | `refs/heic0506a.jpg` (esahubble.org/images/heic0506a) | NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA) | CC BY 4.0 |
| M101, the Pinwheel | `refs/heic0602a.jpg` (esahubble.org/images/heic0602a) | European Space Agency & NASA. Acknowledgements: K.D. Kuntz (GSFC), F. Bresolin (University of Hawaii), J. Trauger (JPL), J. Mould (NOAO), Y.-H. Chu (University of Illinois, Urbana); image processing Davide De Martin (ESA/Hubble); CFHT image: Canada-France-Hawaii Telescope/J.-C. Cuillandre/Coelum; NOAO image: George Jacoby, Bruce Bohannan, Mark Hanna/NOAO/AURA/NSF | CC BY 4.0 |
| NGC 1300 | `refs/opo0501a.jpg` (esahubble.org/images/opo0501a) | NASA, ESA, and The Hubble Heritage Team (STScI/AURA) | Hubble Heritage (NASA/STScI): not under copyright in the United States, credit asked |
| NGC 4414 | `refs/opo9925a.jpg` (esahubble.org/images/opo9925a) | Hubble Heritage Team (AURA/STScI/NASA/ESA) | Hubble Heritage (NASA/STScI): not under copyright in the United States, credit asked |
| NGC 891 (edge on) | `refs/edge/potw1220a.jpg` (esahubble.org/images/potw1220a) | ESA/Hubble & NASA; acknowledgement: Nick Rose | CC BY 4.0 |
| NGC 4565 (edge on, close in) | `refs/edge/potw1228a.jpg` (esahubble.org/images/potw1228a) | ESA/Hubble & NASA | CC BY 4.0 |
| NGC 4013 (edge on) | `refs/edge/opo0107a.jpg` (esahubble.org/images/opo0107a) | NASA/ESA and The Hubble Heritage Team (STScI/AURA) | Hubble Heritage (NASA/STScI): not under copyright in the United States, credit asked |
| NGC 5907 (edge on) | `refs/edge/noao-n5907ehrhorn.jpg` (noirlab.edu/public/images/noao-n5907ehrhorn) | KPNO/NOIRLab/NSF/AURA/Brad Ehrhorn/Adam Block | CC BY 4.0 |
| NGC 4565 (edge on, whole) | `refs/edge/eso0525a.jpg` (eso.org/public/images/eso0525a) | ESO | CC BY 4.0 |
