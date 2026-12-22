# The galaxy's new look: study and plan (22 December 2026)

Start with `PLAN.md`. Nothing here is in the app; nothing in the app was changed.

## The pictures

| File | What |
|---|---|
| `today-why-it-fails.jpg` | Today's app (its own code) beside the reference and photographs; faults named |
| `study-1-from-above.jpg`, `study-2-tilted-edge-kinds.jpg` | What real galaxies look like: pieces of 28 photographs, each with the fact it shows |
| `proof-1-milky-way.jpg` | The new way: a Milky Way from above, 55°, 75°, edge on, beside today's, the reference, photographs |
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
| potw1535a | M63 | ESA/Hubble |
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
