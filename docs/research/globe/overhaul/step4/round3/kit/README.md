# Step 4's third round: the sky's marks and sheets (D1049 to D1052)

The sky is made as before (`scripts/build-globe-sky.ts`, nine and a half minutes on four processors). These tools
measure it beside the sky before and draw the round's sheets; the second round's kit (`../../round2/kit/`) does the
rest: `patch.ts` works out a part of the sky at full size (now also `REDDENS='[0.84,1,1.32]'` for the dust's
reddening and `SET='{"colBulge":[…]}'` for numbers of the sky's own), `look2.py` draws a view as the app's eye camera
shows it. They need Python 3 with numpy, scipy and Pillow.

- **The round's marks**: `marks.py <folder of the sky before> <a sky> [<a sky> …]` (a sky: a folder with
  `sky-glow.webp`, or the build's `--raw` `glow.f32`). Its head says how each mark is taken: the band's light in 90
  boxes, Carina's plane, north of the rift, the Coalsack, the middle's colour in six regions, the unevenness of the
  light between the clouds at three sizes, the glow's mean.
- **A part beside the sky before**: `pcmp.py <patch prefix> …` (light; unevenness at 1/3°, 2/3°, 4/3° as spread,
  middle half and tails; colour), `region.py` (a region's light and colour).
- **The sheets**: `sheets.py <the sky before> <the second round's files> <the sky now's files> <out> [<photograph>]`:
  the same views of the three skies side by side, and the sky now beside cuts of a photograph.

The sky before (NASA's Deep Star Maps 2020, from ESA's Gaia data: `stars-glow-2k.webp` and `stars-points.bin` of
commit `9509e2b8~1`) and the photograph (ESO/S. Brunier, eso0932a; its terms in the second round's `README.md`) are
yardsticks: measured and looked at, never copied; neither is kept in the repository. **No new source this round**:
the places are Wikidata's as before (D1046), the dust's reddening law is the textbooks' (Cardelli, Clayton and
Mathis 1989).
