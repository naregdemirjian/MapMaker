# Step 4's second round: the band as rich as the sky it replaced (D1045 to D1048)

The sky is made by `scripts/build-globe-sky.ts` from `src/globe3d/sky-maker.ts`, `sky-clouds.ts` and `sky-known.ts`
(ten minutes on four processors; the script's header says how). These tools look at a part of it without making the
whole, photograph it in the app and make the round's sheets. They need Node 22, Python 3 with numpy, scipy and
Pillow, the test browser, and the first round's kit beside them (`../../kit/`).

- **A part of the sky at full size** (two to three minutes): `patch.ts <out prefix> <lon from> <lon to> <lat from>
  <lat to> [dots a degree]` works out the glow, and with `STARS=1` the stars, of a part of the sky by the galaxy's own
  longitude and latitude. `FACTS=scripts/sky-near-clouds.json` gives the Sun's place its real clouds; left out, the
  place has clouds by lot only (the way step 7 will take). For trying rules without touching the sources:
  `RULES='{…}'` (a cloud's shapes, `sky-clouds.ts`), `KNOWN='{…}'` (the known clouds' rule, `sky-known.ts`),
  `DUST='{…}'` and `BULGE='{…}'` (the galaxy's own numbers), `LOT=0` (no clouds by lot), `THIN=<times>` (the thin dust).
  `look2.py <out.jpg> <l> <b> <lens> before | files:<built folder> | patch:<prefix>` draws a view as the app's eye
  camera shows it in the dark, sources stacked (`BEFORE=<folder of the sky before>`).
- **In the app**: `sky-views2.mjs <out> <port> [camera] [views]` is the first round's `sky-views.mjs` with more views
  (the rift, Cygnus, the far side, Vela, Carina, wide lenses, south of and above the middle, each Magellanic Cloud).
  It drives the copy of the app it stands in: copy it into `<copy>/docs/research/globe/overhaul/step4/round2/kit/`.
  Three copies were photographed: the sky before (`git archive 9509e2b8~1`), D1042's (`git archive fa8a0bbf`) and the
  new one (the same with the four new files in `data/globe/`), each with `node_modules` linked and built there.
- **The sheets**: `sheets3.py <shots before> <shots D1042> <shots now> <out> [<whole-sky folder> [<photograph's
  cuts>]]`; the whole-sky pictures and charts from `../../kit/whole.py`, run once for D1042's sky and once for the new.
- **The numbers of the records**: `built-strip.py <built folder> <out prefix> <lon from> <lon to> <lat from> <lat to>
  <dots a degree>` lays a part of a built sky (the build's `--raw` glow) out as `patch.ts` does, and `before-strip.py`
  with the same words the sky before's picture (`stars-glow-2k.webp` of commit `9509e2b8~1`, in a folder). Then `mid.py <before> <ours>` (the middle's light in boxes), `scales.py <before> <ours>` (how broken a part is,
  size by size), `kinds.py <no dust> <before> <ours>` (the dimming fitted to the catalogue's three kinds of cloud);
  `band3.py <the sky before's folder> <D1042's data/globe> <built folder>` (the whole band in boxes, three skies).
- **A photograph to judge by**: `photo.py <out.jpg> <panorama> <l> <b> <lens>` cuts a view from a photograph of the
  whole sky at the globe's lens.

## What is taken from where, and on what terms

A reading of the sources' own words, not a lawyer's.

- **The real sky's clouds: places only, from Wikidata** (`scripts/fetch-sky-clouds.mjs` writes
  `scripts/sky-near-clouds.json`): 7,128 catalogued dark clouds (2,791 dense clumps and 1,457 clouds with no clump
  named of Dobashi and others' atlas of 2005; 2,880 of the older lists made by eye: Lynds, Hartley and others,
  Feitzinger and Stüwe, Barnard) and 504 clouds of glowing gas (Sharpless, Rodgers–Campbell–Whiteoak, Gum; 16 with a
  magnitude, 135 with a distance). Wikidata's page Wikidata:Licensing
  (https://www.wikidata.org/wiki/Wikidata:Licensing, read 24 December 2026) says: "All structured data (i.e. the main,
  Property, Lexeme, and EntitySchema namespaces) is released into the public domain under Creative Commons Zero."
  **Wikidata has no sizes and no darkness for these clouds, and distances for few**: how wide, how dense and how far
  each is drawn is the app's own rule (`sky-known.ts`). No picture and no map of the sky's light or dust is read.
- **The sky before** (NASA's Deep Star Maps 2020, from ESA's Gaia data) was measured, never copied: its light in boxes
  of the sky set the rule's few numbers, the same numbers for the whole sky, none for a place.
- **A photograph, on sheet 12 only, to judge by; nothing of it is in the app**: the European Southern Observatory's
  panorama of the Milky Way, https://www.eso.org/public/images/eso0932a/, credit **ESO/S. Brunier**. ESO's page
  "Usage of images, videos, music and web texts" (https://www.eso.org/public/outreach/copyright/, read 24 December
  2026) says: "Unless specifically noted, the images, videos, and music distributed on the public ESO website, along
  with the texts of press releases, announcements, pictures of the week, blog posts and captions, are licensed under a
  Creative Commons Attribution 4.0 International License, and may on a non-exclusive basis be reproduced without fee
  provided the credit is clear and visible." and "The license allows to modify ESO material, provided that you
  indicate what those modifications are." On the sheet it is cut to four views, brought to the globe's lens and
  reduced, and the sheet says so beside the credit. The panorama itself is not kept in the repository.
