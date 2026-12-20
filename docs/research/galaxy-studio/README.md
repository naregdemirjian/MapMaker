# The Galaxy Studio: the plan and its pictures (16 December 2026)

The plan is `PLAN.md` (nothing built; the user's choices open). Its decision entry is D488; the review of the
design, finding by finding, is `review-log.md`.

| File | What it shows |
|---|---|
| `real-galaxy-kinds.jpg` | Today's custom spiral beside 19 kinds of real galaxy: what the studio must be able to make |
| `today-custom-galaxies.jpg` | Six of today's custom galaxies, tilted 55°: two arms wound tight with a bar; two arms open; six arms; one arm; eight arms open with a bar; four arms nearly circular. They look like one kind |
| `quick-picture-vs-3d.jpg` | The quick picture (the face-on maps laid on the galaxy's plane, 13 to 48 ms) beside the full 3D picture (29 s for 8 samples), both in the test browser without a graphics card |
| `fault-studio-undo.jpg` | A fault found on the way, in the test browser: Ctrl+Z pressed in the Planet Studio undid the map made before, behind the studio (mended in step 1) |
| `step-1a/`, `step-1b/`, `step-2a/` | Pictures of each part as built (D489 to D491): 2a's dial dragged before and now, letting go, the quick picture against the 3D from four views, Brightness on the map, the star systems' words |
| `step-2b/` | Step 2b (D900): how long a dial waited for the picture, before slices and now; the studio's picture while the graphics card is reset and after it rebuilt itself; the map's 3D back after a reset; the computer test's results with its galaxy row (its quick form, in the test browser) |
| `kit/` | Step 4a's judging kit (D903): today's galaxies and Hubble's four spirals measured alike at the judging scale, plain noise as controls, the gap sheet; its photographs and their credits in `kit/README.md` |
| `step-4a/` | Step 4a: today's default spiral beside Hubble's at the same scale with pieces one pixel to one and the two controls (`1-today-beside-hubble.jpg`); every measure with its band, where today's spirals fall and which gate (`2-gap-measure-by-measure.jpg`) |
| `step-4b/`, `step-5a/`, `step-5b/` | Steps 4b to 5b (D904 to D906): the look built in parts (star clouds; dust placed by them and colours from star ages; the camera's stars, sky and grain, one brightness for every view, the edge-on lane), each before and after, beside Hubble's, measure by measure |
| `step-5c/` | Step 5c (D907), the look check prepared: the blind sheet (`1-blind-whole.jpg`, `2-blind-one-to-one.jpg`; its key apart in `step-5c/key/`, to open only after judging), the new default spiral beside Hubble's four (`3-look-sheet.jpg`), the 1:1 kit beside Hubble's full M51 and M101 (`4-one-to-one-M51.jpg`, `5-one-to-one-M101.jpg`), older galaxies now and in look 4 for decision 1 (`6-older-milky-way.jpg`, `7-older-custom.jpg`), every start measured (`8-every-start-measured.jpg`) |
| `step-6a/` | Step 6a (D909), one final path: a picture drawn in tiles against the same drawn whole, before and now (`1-pieces-against-whole.jpg`); the Milky Way on an A2 poster lying across, the sheet small with the piece marked (`2-a2-sheet.jpg`) and the piece one pixel to one (`3-a2-piece-one-to-one.jpg`); a zoomable picture opened in a browser, whole and about one to one (`4-zoomable-whole.jpg`, `4-zoomable-one-to-one.jpg`; the picture itself in `zoomable/`, its page `The_Milky_Way.html`); the poster window on a galaxy map (`5-poster-window.jpg`); the studio beside a render, its sharp picture waiting, and a galaxy map waiting (`6-studio-and-map-beside-a-render.jpg`) |
| `roadmap.jpg` | The 17 build steps in five phases, what each shows, its sessions, and the four places where your eye decides (step 15, encounters, since dropped by you on 19 December: too much) |
| `screen-1-start.jpg` | Mock-up: the first visit, the 30 starting points in seven groups, the real twin and About this |
| `screen-2-shape.jpg` | Mock-up: the Shape step, Bar set by hand (its band, tick, hatched end and tipping mark), what moved with it |
| `screen-3-extras.jpg` | Mock-up: Extras, the Ring card open, the neighbour folded, a suggestion greyed (new parts drawn as outlines: today's renderer cannot draw them) |
| `screen-4-photograph.jpg` | Mock-up: the Photograph step, the seven cameras, the Save sheet with sizes, times and disk |

The mock-ups use today's renderer for the galaxy and rough recolourings of it for the cameras; they show the layout,
not the finished look. Times written on them are estimates or examples. They are drawn at 1,916 × 1,118 from HTML
over the app's own styles by the scripts in `mock/` (the icons are schematic drawings, not renders). To draw them
again, copy this folder to a scratch folder and, with its absolute path as `<copy>`:

```bash
python3 <copy>/mock/icons.py <copy>/mock/icons.json
```

```bash
python3 <copy>/mock/screens.py <copy>
```

```bash
node <copy>/mock/shot.mjs <copy>/mock/2-shape.html <copy>/mock/2-shape.png 1916 1118 1
```

The road map: `python3 <copy>/mock/roadmap.py <copy>/mock/roadmap.json <copy>/mock/roadmap.html`, then the same
screenshot.

## Credits of the real photographs

On the sheet `real-galaxy-kinds.jpg` (cropped and scaled; used here for study and comparison). Images from
ESA/Hubble (`heic`, `potw`) and NOIRLab are under the Creative Commons Attribution 4.0 licence; images from
NASA/STScI's Hubble Heritage (`opo`) are not under copyright in the United States, with credit asked; the two from
the NASA image library are ESA/Hubble pictures (Creative Commons Attribution 4.0).

| Tile | Galaxy | Image | Credit |
|---|---|---|---|
| Grand-design spiral | M51, the Whirlpool | ESA/Hubble heic0506a | NASA, ESA, S. Beckwith (STScI), and the Hubble Heritage Team (STScI/AURA) |
| Many-armed spiral | M101, the Pinwheel | ESA/Hubble heic0602a | European Space Agency & NASA |
| Barred spiral | NGC 1300 | opo0501a | NASA, ESA, and the Hubble Heritage Team (STScI/AURA) |
| Fleecy (flocculent) spiral | NGC 4414 | opo9925a | Hubble Heritage Team (AURA/STScI/NASA/ESA) |
| Big-bulge spiral | M81 | ESA/Hubble heic0710a | NASA, ESA and the Hubble Heritage Team (STScI/AURA); acknowledgment A. Zezas and J. Huchra (CfA) |
| Bulge with dust ring | M104, the Sombrero | opo0328a | NASA/ESA and the Hubble Heritage Team (STScI/AURA) |
| Edge-on spiral | NGC 5907 | NOIRLab noao-n5907ehrhorn | KPNO/NOIRLab/NSF/AURA |
| Lens-shaped (lenticular) | NGC 5866 | opo0624a | NASA, ESA, and the Hubble Heritage Team (STScI/AURA) |
| Elliptical | NGC 3610 | NASA image library GSFC_20171208_Archive_e000504 (an ESA/Hubble picture) | ESA/Hubble & NASA; acknowledgement Judy Schmidt |
| Ring galaxy | Hoag's Object | opo0221a | NASA/ESA and the Hubble Heritage Team (STScI/AURA) |
| Collision ring | The Cartwheel | opo9502a | Kirk Borne (STScI), and NASA/ESA |
| Polar ring | NGC 4650A | opo9916a | The Hubble Heritage Team (AURA/STScI/NASA/ESA) |
| Colliding pair | NGC 6670 | ESA/Hubble heic0810ah | NASA, ESA, the Hubble Heritage Team (STScI/AURA)-ESA/Hubble Collaboration and A. Evans (University of Virginia, Charlottesville/NRAO/Stony Brook University) |
| Tidal tails | The Mice, NGC 4676 | ESA/Hubble heic0206h | NASA, H. Ford (JHU), G. Illingworth (UCSC/LO), M. Clampin (STScI), G. Hartig (STScI), the ACS Science Team, and ESA |
| Long tidal tail | The Tadpole, UGC 10214 | ESA/Hubble heic0206a | NASA, Holland Ford (JHU), the ACS Science Team and ESA |
| Starburst | M82 | ESA/Hubble heic0604a | NASA, ESA and the Hubble Heritage Team (STScI/AURA); acknowledgment J. Gallagher, M. Mountain and P. Puxley |
| Irregular dwarf | NGC 4449 | ESA/Hubble heic0711a | NASA, ESA, A. Aloisi (STScI/ESA), and the Hubble Heritage (STScI/AURA)-ESA/Hubble Collaboration |
| Merger | NGC 6240 | ESA/Hubble potw1520a | NASA, ESA, the Hubble Heritage (STScI/AURA)-ESA/Hubble Collaboration, and A. Evans (University of Virginia, Charlottesville/NRAO/Stony Brook University) |
| Giant elliptical, soft halo | NGC 2768 | NASA image library GSFC_20171208_Archive_e000500 (an ESA/Hubble picture) | ESA/Hubble, NASA and S. Smartt (Queen's University Belfast) |

The "What it is" photograph on the mock-ups (`mock/img/real-ngc1300.jpg`) is a crop of NGC 1300 (opo0501a, credit as
above).
