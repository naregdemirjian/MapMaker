# The galaxy's new look: the building plan

*23 December 2026, by the area's parent session, after seven rounds of study. It replaces the plan of round 2 whole (that one built on a
made history of the gas; the way found since is another: `LOG.md`, sections 9 to 13). Written for the sessions that build; the first section is for the user.*

## At a glance

- **The look is found in the study**, for the Milky Way and four other kinds, from above, as a map opens, from the side and close in.
  Pictures: `r7-1-milky-way.jpg` (beside today's app and the user's reference), `r7-2-kinds.jpg`, `r7-3-close.jpg`. **None of it is in the app yet.**
- **What fresh judges say**: chosen every time over today's app (15 of 15, round 6) and mostly over the reference picture (9 of 10, round 6).
  But put among real photographs of galaxies, **all five of ours are still named, by three judges of three** (85 to 95 % sure). The rest of the
  way is made in the app, where a try takes seconds and not five minutes (step 5).
- **The app can do it**: the app's own graphics made the study's dust, cell for cell, in 6 s without any graphics card (the study: 15 s).
- **How it will feel**: in the studio you change the foundation and see the galaxy follow; when you stop, and when you finish, it is made in full.
- **Order**: the Milky Way first, whole, with everything a map does; then the studio's galaxies with every dial; then the galaxies already
  kept in projects (their look only, before and after shown to the user first). Today's look stays until each is ready. Nothing is removed.

## 1. Settled (do not open again)

| What | By |
|---|---|
| The default Milky Way gets layout (b): two great arms from the bar, two lesser between them, a spur, the Sun in a gap | the user, 22 December |
| Quality first, then speed; a made galaxy may take its time; the studio may edit "the foundation" and make the galaxy after | the user, 22 December |
| Kept galaxies: shape, star systems, names and kept renders never change; their look follows the app, shown to the user first (D908) | the user, 19 December |
| Dust is carried by flows (`flow7.py`), stars come from one list by keys (`stars8.py`), the camera is `cam8.py` with `tone9.py` | rounds 6 and 7 |
| Four numbers a cell in one flat picture stand for the whole volume of dust (`cheap8.py`) | measured, `LOG.md` 13 |
| Galaxy maps get a long lens: the eye 15 radii off, not 3, the field narrowed to match | the parent session, 23 December |
| Pink over about 1 % of the disc, by the law of hydrogen; no number is fitted to anybody's picture | round 7 |

## 2. How a galaxy is made

Everything follows from the design and its lot. Large things are worked out on the processor, fine ones on the graphics card.

| | Step | From | Where | How |
|---|---|---|---|---|
| A | **The foundation**: gas by the design (arms with a sharp inner side, bar, rings, gaps, a ragged rim); the arms' pull to their lanes; how strongly gas is stirred; old light; where stars may be born | the design's courses and dials | processor, in a worker (plain TypeScript, so Node tests it too), 1,024 cells a side | `make7.composition7`, `laneflow`, `bar_lanes`, `more_courses`; `make5.composition`; `light8.py`. The distance to a course: from a grid of its points, not a search tree. Random fields: sums of `pnd` (or a Fourier transform once), not numpy's |
| B | **The fine gas**: 38 million parcels, four a cell, each pushed once by ten sizes of flow (1,600 to 40 pc), largest first, wound by the turning, and twice by the arms' pull | A | graphics card: a parcel is a point without data (`gl_VertexID`), added into a float picture; in batches | `flow7.carry`; **done in the browser: `kit5/card/`** |
| C | **Height and depth** of the dust's sheet; the diffuse share; the glow of the pink knots | A, B, D | graphics card, passes over the picture | `make8.dust9`, `rounded` (blurs of seven widths), `even`; `make7.pink7` |
| D | **Births**: about a million clusters (place, mass, age), those of an age born in the gas of that age | nine more gas pictures, 1,024 cells, each with the flows of its age | pictures on the card, read back once; lots on the processor, **keyed by cell and age**, so that a changed dial moves few of them | `make7.birth7`, `clusters7`, `make6.clusters6` |
| E | **Smooth lights**: old disc; bar and bulge with their depth; stars of middle age; young light too faint to draw; light thrown about by dust; thin hydrogen | A, B, D | card | `light8.py`, `cam8.stars`, `cam8.pink_law` |
| F | **Stars**: about 4.5 million in a whole view, up to 27 million close in, each from a key: place, light, colour | D, E | card, worked out in the point's program; nothing kept but the clusters' list | `stars8.py` (its 64-bit keys become 32-bit ones; compare by statistics, not star by star) |

**What a made galaxy holds** (all in half numbers; the contract between the making and the photograph; E is half the map's width, lengths in light-years):

| Picture | Cells | Four numbers |
|---|---|---|
| gas | 3,072² | dust's column, already cleared where gas glows (once, in the making); height of the sheet's middle (the warp in it); its depth; the glow's column |
| clouds | 768² | one number: how wide the pink cloud is there (`flat8.widths`); from it and a key each glowing cell has its own height |
| light | 1,536² | old disc; bar and bulge; their depth; stars of middle age |
| haze | 1,536² | young light not drawn as stars, and light thrown about (anew for each nearness); thin hydrogen; two free (changed in step 1: thin hydrogen had no place but in "second") |
| tint | 1,536² | red, green, blue: a picture of its own, held only where a galaxy is painted |
| lifted | 1,024 × 1,024 × 48, one number | dust above the layer: made and read only when seen from the side (under 25°, measured in step 2) |

And the clusters' list as a picture (23 MB), and some twenty plain numbers. In the code: `Made6` (`src/space/galaxy6-making.ts`), which gives each its unit. **Measured in step 1**: 147 MB on the card, 247 with the lifted gas, never more while it is made; the computer test already asks a card for 704.
**Close in**: the same pictures for the piece in view, 2,048², with 14, 16 or 19 sizes of flow (8, 2, 0.6 pc a pixel). Larger sizes stay as they
were, so nothing seen before changes. **Nearer than some 25 pc a pixel (*guess*) the dust needs two sheets** (measured, `kit5/close8.py`, `trials/R7-28`): the cold
threads as above, and the diffuse gas in a picture of its own (column, height, depth; 512²); with one sheet threads blur and thin bridges are lost.

## 3. How it is photographed

1. **Rays**, one a pixel, 30 steps from above and aslant, 20 to 180 from the side: `cheap8.march` as it stands (step length by the height over the
   sheet; dust and light in a step in closed form). It has no grain of its own, so 4 to 8 samples a pixel for smooth edges do, not 40.
2. **Stars**, each dimmed and reddened by the dust before it (`cheap8.project`: 12 to 55 readings). Drawn as crisp points, never dots of
   changing size. **A star stays in its place**: every sample of the running mean may draw its own share of the stars, the same share every
   time; a moving view draws the brightest share, its light made up from the haze. **How they reach the card without a list: D3010.**
3. **The pink clouds as soft points**, not in the ray (`flat8.py`, `trials/R7-27`): each glowing cell four times, at heights by key, as tall as its cloud is wide, dimmed by
   the dust before it as a star is; 1.4 million in a whole view. Clusters under 8 million years rise with their cloud. Thin hydrogen stays in the ray. *Close in* fine upright
   fibres were left: weaker small folds cured them (step 2, `FOLDS`).
   The sky behind (`sky8`: stars before it, far galaxies) is fixed on the sphere.
4. **Developing** (`tone9.develop`): the camera sets itself by the arms' light; the bright middle held back broadly, its detail left alone. **Last, the colour (not the light) softened
   by one pixel** (step 2: two washed out the small pink clouds): every picture judged was a JPEG, which does so; a screen would show orange and blue dust between the clouds that no judge ever saw.
5. **The lens**: `makeSpaceView` takes the distance as a parameter: 15 radii for galaxy maps, 3 for star maps and solar systems as now. Everything
   drawn over the galaxy uses the same. A render kept in a project notes its lens (no note: 3), and the marks over it use that one. A flight
   (`galaxy-film.ts`, "through") keeps a lens of its own.

## 4. Where it lives in the app

- **The engine's frame stays** (`galaxy-volume.ts`): slices, running mean, close maps, final passes, a lost card regained, the processor-drawn card,
  films, posters. The new look is **look 6**: another prepared galaxy, another ray program, another star program, another developing. New code in files of
  its own (`src/space/galaxy6-*.ts`); the big file gets only the places where it branches.
- **Looks 4 and 5 stay** until every galaxy they draw is served by 6. Until then a switch for tests turns 6 on.
- **The Milky Way's mark**: a project keeps only "milkyway". New maps get a mark for layout (b); **no mark means today's arms and star systems**
  (`legacy/galaxy-v1.ts`), wearing the new look when their turn comes (step 7). An optional field; if it needs a number that only one may hold, claim it first (`docs/streams/CLAIMS.md`).
- **Its arms are data**: the accepted layout's 5 courses and 30 small ones (`make6.layout_b`, `make7.more_courses`, the lot of `trials/R7-20`), some 20 kB. Its
  lot is chosen by eye among some twenty made in the app.
- **Limits**: a program reads at most 16 pictures (D437): here 6 to 9. Windows draws through Direct3D: its time to prepare the parcels' program is not
  known; if it is long, one size of flow a pass, the places kept in a float picture. Where the processor draws, batches of 250,000 parcels.
- **Made once and kept on this computer** (never in the project) only if making takes more than some 10 s on the user's machine; else made anew at each opening, the last picture shown meanwhile.

## 5. Every dial and part

Before a dial counts as served: a picture at two values, and none of the others changed. "As now" means today's rule feeds the new making.

| Dial | What it changes in the new making | Proved in the study |
|---|---|---|
| Kind of galaxy | shares of gas, births, middle, arms' strength (`kinds8.settings`) | five kinds; not round, not starburst |
| The middle, Roundness, Middle's light | the bulge's body and its light | yes, spirals (6a) |
| Bar | old light of the bar; its two lanes; gas swept from its path; arms leave from its tips | yes |
| Size | true size: a small galaxy has fewer stars and larger clouds against it (`unit`) | yes |
| Arms, Winding, Where they start, How far they reach, Pattern number | the courses **as the app has them now** (star systems ride them) | yes (6a) |
| Tidy or fleecy, Branching | courses broken and scattered, stronger flows; side courses | yes (6a) |
| Arm shape, Corners per turn | courses with corners; the flows round them a little | yes (6a) |
| Star birth, Where stars are born, Lopsided | how many clusters and where; the fields moved aside | yes (6a) |
| Rings (eight dials) | a closed course with its own gas, births, width, clumps, oval, dust | one ring |
| Brushes: Star birth, Stars, Dust, Clear dust, Old light | strokes added to the foundation **before** the flows, so they get natural threads; each stays where it was painted | no |
| Tint | a colour over the light, as now | as now |
| Boxy, Thick disc, Flare, Bent edges | the old light's layers and body; the sheet's height and depth | bent edges yes |
| Dust above the plane | the lifted gas | yes |
| How faint, Faint glow, Its size, Star clusters round it, Little galaxies (five) | as now, first; little galaxies later small galaxies of their own | no |
| Brightness, Dust, Young stars, Glowing gas, Bulge and bar, Single stars, Far galaxies, Glow | plain numbers in the photograph; nothing is made again | exposure, dust |
| Star systems, realms, names, home, pins | untouched | |

**The studio.** While a dial moves: the foundation at 512 cells, flows at 1,024 to 1,536, births from that same picture, half of the stars. In a whole
view that is close to the finished galaxy (a pixel is wider than its cells). At rest and at Apply: in full. *Guess*: 0.2 to 0.5 s a change on a usual card.

**The rest of the software.** The gallery's small pictures, faces, the picture for computers without 3D, Before, variations, Surprise me: from a small made galaxy
(768 cells). Renders, posters, zoomable pictures, shots, layers, films: the made galaxy through the final path in tiles, as now. The globe far out: the Milky Way's
new picture from above in place of the painted one (`galaxy-pictures.ts` hands it out; `globe-space.ts` belongs to the globe's area: tell it first).

## 6. Steps, one sub-session each

Every step ends with pictures at the map's true size (1,916 × 1,118) beside the study's, in `docs/research/galaxy-look/`, and the fast checks. Nothing half-done is seen by a user.

| | Step | Seen at the end | Passes when |
|---|---|---|---|
| 1, **done (D3009)** | **The making** (A to E) in the app's code, for the Milky Way and the study's four kinds; files of its own | gas and light from above, beside the kit's | from the kit's own foundation the same gas (cells alike 0.999); from our own foundation the same by eye and by the spread of the gas; the time written down |
| 2 | **The photograph** (section 3) from the kit's exported pictures, so that it does not wait for 1 | five views beside the kit's | rays within 3 of 255 on the mean; stars alike in number, light and colour; two fresh judges cannot say which is the study's |
| 3a, **done (D3011)** | **Into the engine, whole views**: slices, a draft first, moving and resting, a lost card, the processor-drawn card, the long lens, marks over it | the Milky Way in the real map, turned and zoomed to some 25 pc a pixel | everything the map does now works; marks and star systems lie where the galaxy says; nothing shimmers |
| 3b, **done (D3014)** | **Close in, and every other picture**: finer pieces to 0.6 pc a pixel with two sheets of gas; small and final pictures (gallery, renders, posters, films, exports) | a zoom from the whole galaxy to the nearest; a poster | no jump on zooming; a poster is the map's picture, sharper |
| 4, **done (D3012, D3015)** | **The default Milky Way whole** (4a: mark, arms, names, star systems, lot; 4b the rest): layout (b) with its mark, star systems along the new arms, names, the note, the gallery, renders, posters, films, exports, the globe's picture | new map from the gallery to a poster | a map made before opens as before; joined; **pictures from the app go to the user** |
| 5 | **The look tuned in the app** (section 7; the pink done early, D3013) | before and after, beside photographs | judges, as in round 7: fewer than three of three name it, or two tries bring no more |
| 6, **6a done (D3020), 6b done (D3021), 6c done (D3022), 6d done (D3023), 6s done (D3024), 6e done (D3025), 6u the studio's layout (D3027), 6f done (D3026, D3029)** | **The studio's galaxies**: 6a the working picture (soft, draft, finished), kinds, arms, middle, bar, birth; 6b galaxies of old stars as true bodies (round, giant, lens-shaped, Sombrero), how faint, glow, star clusters, little galaxies, the view from the side; 6c what still looks drawn: dust above the plane and the peanut from the side (`b6-15-from-the-side-to-mend.jpg`), ragged, starburst, compact dwarf, arms one can count; 6d rings, brushes, tint; **6s the small galaxies alone** (`BRIEF_6S.md`: compact dwarf, ragged, starburst fell short in 6c; `CAUSES_6S.md`); 6e the 19 starts beside their twins (a long bar for the barred one, the starburst from low down; `BRIEF_6E.md`); 6f, first part (`BRIEF_6F.md`): the starts' shipped pictures, small pictures, variations, the default Milky Way from the side, and how the switch tells a new galaxy from a kept one (`docs/streams/galaxy.md`, "The switch"); second part (`BRIEF_6F2.md`): the switch itself for new ones, all that shows or tells of a galaxy, the whole browser test. What the starts look like after 6a: `b6-6-the-starts-after-6a.jpg` | every dial at two values; the starts beside their real twins | no dial lost; a kept design opens the same in shape |
| 7 **(dropped by the user, 26 December: "don't worry about any of the old galaxy maps ... I just want the new ones": they stay as they are, in the look they have)** | **Kept galaxies** take the look (studio ones and those from before; today's Milky Way arms too) | before and after of each sort, **to the user first** | shapes and star systems the same to the light-year |
| 8, **first part done (D3030)** | **Speed**: first part (`BRIEF_8.md`): everything that can be done and proved without a graphics card, and the run for a real one made ready; then real cards (Windows through Direct3D, Mac; by GitHub's machines, with the user's leave), memory, weak cards | times before and after | the map moves as smoothly as now |
| 9, **done (D3031, D3033)** | **Moving** (`BRIEF_9.md`; the user, 27 December): every frame of a moving galaxy a true picture from where the camera is, and (second part) as it looks finished: the finest a card makes some 30 times a second, of full size; without a graphics card the last picture on a net in space | pictures out of a drag beside the finished ones, before and now; a small film | no flat sheet, no border, 60 frames a second on an ordinary Apple card, no jump when let go, at rest to the byte |

1 and 2 share no files and may run beside one another; so may 3a and the first half of 4 (the mark, the star systems, the names, the lot). Each is ordered by the area's parent session, looked at by it full size, and closed on `docs/streams/galaxy.md`.

## 7. What the look still lacks, for step 5 (worst first)

1. Pink: clouds too alike in size and strength. The law to change is known (`LOG.md` 12, 1b; `kit5/pinklaw.py`): a cloud's light by its cluster's mass itself, not its 1.84th power
   (`pk_steep` 0.16), and the richest groups of clusters far richer (`cx_most` 15,000). On numbers it gives the Milky Way's published shares; no picture was made of it.
2. Dust lanes that the eye can follow like lines; short wavy threads close in.
3. A bright point in the middle of two-armed and ragged galaxies. 4. Stars too even: no loose groups, no gaps.
5. One hand in all: the lot must also choose the sky, the warmth, the pink's strength, the depth of the developing.
6. From the side: few wisps. 7. Nearest: pink clouds without an inside.

## 8. Measured, and guessed

- **Measured**: the dust in the browser (`kit5/card/README.md`); four numbers for the volume, 30 steps for 250, two sheets close in (`LOG.md` 13); what judges say (`BLIND.md`).
- **Settled by step 1**: memory (section 2); births come from the fine gas itself, the foundation has 1,024 cells, and the photographs show no difference by eye. A galaxy takes 73 to 77 s in the test browser without a graphics card.
- **Guessed**: every time on a real graphics card; the draft's speed; that half of the stars do in a moving view.
- **Risks**: the look may stay a little short of a photograph for a trained eye; Direct3D may be slow to prepare the programs; weak cards may need 5 to 15 s for a
  galaxy; angular arms, brushes and starbursts were never tried in the new way.

## 9. For the builder

- One unit of the kit is a kiloparsec (3,261.56 light-years); its map reaches 20 from the middle; the app's Milky Way has a radius of 60,000 light-years (its size of
  50,000 times 1.2). The kit's angles, handedness and first view are the app's. What has a true size or brightness of its own (clusters, clouds, sheets, stars) is reckoned
  with `unit` 0.833 for the Milky Way: that is what was judged, keep it.
- The kit's numbers: `make7.F7`, `make8.F9`, `cam8.F8`, `CAM8`, `light8.L8`, `tone9.py`, over them the galaxy's own (`kinds8.settings`). They are kept as they are: this is a port,
  not a new trial. A number changed for the app's sake is written down.
- `hsh` and `pnd` are whole-number exact in WebGL2; `flow7`'s size tables, turnings and offsets come from numpy's lots: export them for the comparison, make our own by `hsh` in the app.
- The kit's results of g21 and R7-20 for comparisons: made again by `kinds8.py` (4 to 5 minutes, 6 GB).
- Tried and not kept: `LOG.md`, in each section; `trials/`. Look there before a new idea.
