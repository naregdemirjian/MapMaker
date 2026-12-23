# The galaxy's new look: study and plan (22 and 23 December 2026, six rounds)

Start with `PLAN.md`. Nothing here is in the app; nothing in the app was changed.

## The pictures

| File | What |
|---|---|
| `r6-1-milky-way.jpg`, `r6-2-close.jpg`, `r6-3-layers.jpg` | **Round 6, the newest** (`LOG.md` section 11, D3006): the Milky Way in both layouts beside today's app and the reference, below at 55°; close beside M51 and M83 at the same scale; its layers of light apart. Whole pictures: `full/r6-*.jpg`; the blind set: `blind-6.jpg` |
| `r2-1-milky-way.jpg`, `r2-2-close.jpg`, `r2-3-edge-on.jpg`, `r2-4-kinds.jpg` | **Round 2's proof sheets** (the plan's pictures): the Milky Way whole and tilted beside today's and the reference; close beside M51 and M83; from the side; five kinds over their twins |
| `today-why-it-fails.jpg` | Today's app (its own code) beside the reference and photographs; faults named |
| `study-1-from-above.jpg`, `study-2-tilted-edge-kinds.jpg` | What real galaxies look like: pieces of 28 photographs, each with the fact it shows |
| `proof-1-milky-way.jpg` | Round 1 (a record; round 2's sheets replace them): the new way: a Milky Way from above, 55°, 75°, edge on, beside today's, the reference, photographs |
| `proof-2-close.jpg` | Close in at full size: today, new, photographs |
| `proof-3-kinds.jpg` | Five other kinds, each from above, tilted, from the side, beside a photograph |
| `proof-4-turn.jpg` | The camera going round and over one galaxy |
| `proof-5-draft-and-finished.jpg` | The same design made as draft, working and finished, with measured times |
| `decision-colour.jpg` | A record only: colour framed as a choice, which trial C (`trials/C-…`) showed to be a fault of the camera instead |
| `full/` | Whole pictures at 1,916 × 1,118 |
| `trials/` | Pictures of trials, kept and not kept (`LOG.md` tells each) |
| `reference/` | The picture the user showed. Someone else's work: looked at only, never used in the app |

## The texts

`THE_WISH.md` the user's words · `PLAN.md` the plan · `LOG.md` every trial with its verdict · `BLIND.md` the blind
tests.

## The kit (`kit/`)

Python 3 with numpy, scipy, numba, Pillow. Paths at the top of each script point to a scratch folder; change them.

1. Photographs: download the ids below as `<scratch>/photos/<id>.jpg`
   (`https://cdn.esahubble.org/archives/images/large/<id>.jpg`, `https://cdn.eso.org/images/large/<id>.jpg`,
   `https://cdn.esawebb.org/archives/images/large/<id>.jpg`).
2. `python3 study.py`: the two study sheets.
3. Today's app: `docs/research/galaxy-studio/kit/shoot.mjs` with jobs for the Milky Way (camera lat 90, 35, 15, 2),
   `start:m51`, `set:ngc1300;ring=1` at 1,916 × 1,118; then `python3 today.py`.
4. `python3 kinds.py mw grand fleecy barring lens ragged`: makes the six galaxies (about 90 s each).
5. `python3 proofshots.py`: every view (about 30 s each). `python3 proof.py`: the proof sheets.
   `python3 times.py`: draft, working, finished. `python3 blind.py 1`: a blind set.

`glx.py` the foundation, the stars, the photograph · `hist.py` the history · `r.py` one view · `sheet.py` sheets ·
`t1.py`, `t2.py`, `trial.py`, `trial2.py` single trials.

## Round 2's kit (`kit2/`)

The same tools; scratch folder by `GLX_OUT` (galaxies and shots) and `GLX_PHOTOS`. Run inside `kit2/`.

1. The app's Milky Way arms, from the repository's root:
   `node --disable-warning=ExperimentalWarning docs/research/galaxy-look/kit2/export-arms.ts > docs/research/galaxy-look/kit2/mw-arms.json` (kept in the folder already).
2. `for k in mw@Q grand barred fleecy lens ragged; do python3 make2.py $k mid; done`: the six galaxies (3 minutes
   each on 4 cores). `python3 make2.py mw@Q mid reuse=1 key=value`: the same history with other dust, stars, light.
3. `sh shots.sh`: every view (a minute each). `python3 proof2.py`: the four sheets and `full/r2-*.jpg`.
   `python3 blind2.py`: the blind set and its key.
4. Photographs more than round 1's: `heic0506a`, `heic1403a`, `opo0501a`, `heic1104a`, `potw1535a`, `heic0905a`,
   `heic0711a`, `opo0107a`, `heic0602a` (ESA/Hubble), `eso0525a` (ESO).

`dyn.py` the history by forces · `found.py` the arms' ridge field · `make2.py` dust, stars, glowing gas, the kinds ·
`glx2.py` the march · `shot2.py` one view · `pair.py`, `layer.py`, `relight.py`, `sharp.py`, `g1.py` single trials.

## Rounds 4 to 6's kit (`kit5/`): the new way

No history is run: the design sets the composition, and the detail is made on it. Each round's `make` takes the one before
and replaces only what changes. **Round 6** (`LOG.md` section 11, with the commands): `make7.py` the galaxy (2 to 3 minutes
on 4 cores) · `flow7.py` the dust carried by flows · `cam7.py` the photograph, from any side and nearness, with the glowing
gas marched in three dimensions · `sky7.py` the sky behind, with far galaxies. To try a thing: `piece7.py` one piece in many
variants side by side, half a minute each; `near7.py` the same for a strip of the close view; `comb7.py` one spot's dust alone.
To measure: `measure7.py` light by rings and pink, `bands7.py` how strongly light and dark vary, `grain7.py` the stars' grain and
the dust's lines, each beside the reference and photographs. `spot7.py` finds a place worth a close look · `blind7.py` the
judges' sets and pairs · `sheets7.py` the sheets. Round 5: `make6.py`, `look6.py`, `shots6.py`,
`sheets6.py`, `blind6.py` (section 10). Round 4: `make5.py`, `look5.py`, `shots5.py`, `sheets5.py`, `blind5.py` (section 9).
Two leads, tried once each: `lead_walls.py`, `lead_flow.py`. `close-tries.diff`: the last two tries at the close dust, not kept.

## Round 3's second kit (`kit4/`)

`LOG.md` section 8. `found4.py` the foundation with broad arms and the kept history · `dyn4.py` the history with
ripening clouds · `make4.py` the light · `look4.py` the three layers of light exposed apart, any balance and
camera developed from them · `shots4.py` tilted and close · `sheets4.py` the sheets `r3-4`, `r3-5`, `r3-6` and
`full/r3b-*` (needs `heic0506a.jpg`, `heic1403a.jpg` in `GLX_PHOTOS`). How to run: `docs/streams/galaxy.md`.

## Round 3's kit (`kit3/`)

The Milky Way from above alone (`LOG.md` section 7). `dyn3.py` the history in physical units · `found3.py` the
foundation and the kept history · `make3.py` dust, stars, glowing gas · `glx3.py`, `shot3.py` the photograph ·
`look.py` one whole picture with its values · `sheets3.py` the sheets `r3-1`, `r3-3` and `full/r3-*` (`r3-2` is
`kit2/pieces.py`'s sheet). How to run: the notes on `docs/streams/galaxy.md`.

## Photographs: credits

Public pictures, used here only as small pieces on study sheets, for study. Whole downloads were not committed.
**No pixel of any of them, nor of the reference, goes into the app.** Credit as each archive asks: ESA/Hubble and
ESA/Webb pictures "ESA/Hubble & NASA" or "ESA/Webb, NASA & CSA" with the teams named on each picture's page
(`esahubble.org/images/<id>/`, `esawebb.org/images/<id>/`), ESO pictures "ESO" (`eso.org/public/images/<id>/`); all
under Creative Commons Attribution 4.0.

Shown on the sheets:

| Id | Galaxy | Archive |
|---|---|---|
| heic0506a | M51 | ESA/Hubble |
| heic0602a | M101 | ESA/Hubble |
| heic1403a | M83 | ESA/Hubble |
| opo0501a | NGC 1300 | ESA/Hubble |
| weic2403c | NGC 628 (infrared) | ESA/Webb |
| heic0719a | M74 | ESA/Hubble |
| heic1803a | NGC 3344 | ESA/Hubble |
| potw1542a | M94 | ESA/Hubble |
| heic0706a | NGC 1672 | ESA/Hubble |
| potw1535a | M96 (NGC 3368; called M63 in rounds 1 to 6 by mistake) | ESA/Hubble |
| heic1104a | NGC 2841 | ESA/Hubble |
| opo9925a | NGC 4414 | ESA/Hubble |
| heic1302a | M106 | ESA/Hubble |
| eso0525a | NGC 4565 | ESO |
| opo0107a | NGC 4013 | ESA/Hubble |
| potw1220a | an edge-on spiral ("Edge-on beauty") | ESA/Hubble |
| opo0328a | M104 | ESA/Hubble |
| heic0905a | NGC 7049 | ESA/Hubble |
| opo0624a | NGC 5866 | ESA/Hubble |
| heic0711a | NGC 4449 | ESA/Hubble |
| heic0604a | M82 | ESA/Hubble |
| eso0024a | NGC 1316 | ESO |
| opo0221a | Hoag's Object | ESA/Hubble |
| heic1513a | NGC 6503 | ESA/Hubble |
| heic1110a | Centaurus A | ESA/Hubble |

Thirty more were looked at and not shown (the list of all 63 ids downloaded is in `kit/photo-ids.txt`).
