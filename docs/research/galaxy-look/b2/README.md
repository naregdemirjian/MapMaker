# The photograph in the app's own code, set against the study's (step 2, D3010)

Tools that prove `src/space/galaxy6-photo*.ts`; nothing here is part of the app. Their data (some 5 GB for the Milky Way with its five views) goes to a
scratch folder, never into a commit.

**Use.** `GLX_OUT=<kit's galaxies> python3 export.py` lays out a galaxy of the kit and its views in a folder. Then
`node run.mjs <folder> <stage> ...` runs a stage in the test browser and `python3 cmp.py <rays|stars|glow|layers|tone> <folder> <view>`
sets it against the kit's own layer. `whole <view>` and `pictures.py` take whole photographs; `made <name> [lat,lon,zoom ...]` makes a galaxy
with step 1's code and photographs it (the first of both: `../b2-5-made-and-photographed.jpg`); `dials`, `lift`, `bright`, `counts` try the look dials, the lifted
gas, the bright middle, the numbers of stars (the pink clouds' own stage, `glow`, went with their points: D3016). `sheets.py` makes the sheets `../b2-*.jpg`.

| Stage, fed with the kit's own galaxy (the Milky Way) | Against the kit's own layer | Time in the test browser |
|---|---|---|
| the rays | 0.04 to 0.11 of 255 on the galaxy in the mean (the mark: 3); light within 0.03 % | 2.4 to 13.5 s |
| the stars | light within 0.7 % (2 pc a pixel: 1.6 %); grain 0.93 to 1.04; as many bright points at every level | 1.3 to 2.3 µs a star, 6 from the side |
| the pink clouds | light 0.99 as a map opens, 0.97 from the side, 1.0 to 1.02 at 8 pc; of 255: 0.2, 0.2, 1.0 | 2 to 18 s |
| the sky | as many stars and far galaxies at each brightness | 0.1 s |
| the developing | 0.06 to 0.3 of 255 | 0.7 s |
| the whole picture | light 20.3 against 20.4 (as it opens), 35.5 against 35.7 (above), 11.4 against 11.6 (side), 81.2 against 81.6 (8 pc), 95.7 against 95.8 (2 pc) | 9 to 16 s; side 37; close 40 to 50 |

**The judges** (23 December): two agents that knew nothing, seven pairs each, sides and order changed about, JPEGs of one quality. As it opens, from above, two arms: "no difference
that matters", both. From the side, 8 and 2 pc a pixel, fleecy: **ours the better, both** (sure 3 to 6 of 10), always for the red clouds: the study's stand in fine upright strokes, ours do not.
None for the study's. Both named one fault that both ways share: between the arms, aslant and close in, the thin dark wisps lie level and repeat one small arch.
