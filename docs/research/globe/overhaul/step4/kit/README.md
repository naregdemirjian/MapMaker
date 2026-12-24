# Step 4's kit: the sky behind the globe (D1040 to D1043)

The sky is made by `scripts/build-globe-sky.ts` from `src/globe3d/sky-maker.ts` (fourteen minutes; its header says
how). These tools look at it and make the step's sheets. They need Node 22, Python 3 with numpy, scipy and Pillow,
and the test browser.

- **A quick look** (40 seconds, no build): `look.sh` works out a strip of the glow about one longitude of the
  galaxy (`strip.ts`) and shows it above the sky before through the globe's own film (`applook.py`, `look.py`),
  with the light of both by latitude. Under the eye's camera settled on the sky alone the globe shows the star
  map's numbers straight through its film (fitted on a shot: 1.00), so this is what the app will show, without
  the stars.
- **In the app**: `sky-views.mjs <out> <port> [camera] [views]` opens the Earth's globe in the built app
  (`dist/`) and photographs the sky view by view; `own-views.mjs <out> <port>` makes a simulated planet and
  photographs its sky. To photograph the sky before, use a copy of the app from before D1042 (`git archive
  <commit before> | tar -x` into a scratch folder, `node_modules` linked, built there) and run the same scripts
  in it (they drive the copy they stand in).
- **The whole sky and the charts**: `whole.py <out> <data/globe of the copy before> <data/globe now>` draws both
  skies unrolled, stars and all, through the film, and charts of three constellations from the list of real
  bright stars.
- **The sheets**: `sheets.py <shots before> <shots now> <out> [<whole.py's folder>]`.
- `measure_today.py <data/globe of the copy before>`: the sky before, measured (stars by brightness, the glow by
  latitude): the scale the new sky was set against.

Real photographs of the night sky were looked at to judge by, on the web only; none is in the app or on a sheet.

The overhaul's first trial of a sky (`../../kit/make_sky.py`, the plan's sheet 21) is replaced by this maker; its
script is kept for the record only.
