# b6: the studio with look 6, and a bench that stays open (D3020 to D3029)

- `studio.ts`: the app itself in the test browser: a dial dragged, dials of the light, a start on a map from any side (its head says how).
  By hand (D3023): `paint on lens "birth:3000+dust:1000+tint:8000"` paints strokes as a user does and tells how soon each is
  answered, its quick picture, draft and finished one, then takes them back by Undo (the picture before, to the last number?);
  `ring on lens "ringLight=0.8 ringClumps=0.8"` a ring's dials likewise; `paces tiny lens birth:3000` how soon the pictures follow
  a ring's dial dragged and a stroke painted on one galaxy, with the page's own profile of each; `still on <settings in a file> <view> "320x200 640x400"`
  its small pictures; (D3026) `pages on m51 variations some` a start's six variations on their page in the studio, `pages on m51 start` the page of
  the starting galaxies, `pages on m51 map` the project's page with its map's picture, once every small picture is there; `design` prints the settings a painted galaxy has. `start`, `tiles`, `frames` and `pictures` (the
  most pictures read by any one program) take `"hand:ring+birth:3000"`. On a map a galaxy that does not go on for half a minute is told
  ("STANDS STILL"), with what it waits for.
- (D3029) `save-kept.ts`: the kept galaxies of `test/galaxy6-kept.test.ts`, saved by the versions of the program that made them (its head says how; made once, for good).
- `live.mjs`: a bench that stays open, so that a galaxy is made once and photographed again and again with changed code:
  `node live.mjs <folder for its pictures> <port>` starts it, `node live.mjs ask <port> <stage> <arguments>` asks. Every
  question bundles the code anew. What was made stays until `forget` (all, or those whose key begins so).
- `stages/side.js`: galaxies from any side: `ask 4701 side draft 1278x420 try1 '{"ngc4013":{"start":"ngc4013"},"mw":{}}' 2,205,1.35`.
  `tiny` 10 s a galaxy, `draft` 25 s, `whole` with its finer pieces some minutes. In the list: `start`, `dials`, `set`
  (b4/trial.ts), `rings` (`[{"where":2,"birth":1.5}]`), `strokes` (`[{"what":"dust","size":1000,"strength":0.8,"soft":0.3,"arc":[20000,0,2]}]`,
  or `spiral`, or `pts`), `pieces: false` (no finer ones), `lift: false` (no dust above the plane), `look` (the photograph's own
  dials), `ground` (a name of its own for a galaxy whose dials change more than its light: without it a kept one is taken).
- `stages/soft.js`: the same list as the studio's soft picture; `stages/old.js`: in the look before (two minutes each);
  `stages/births.js`: how many star groups a kept galaxy has, by the distance from its middle; `stages/across.js`: how much dust
  lies across a kept galaxy's rings.
- (6s) `stages/parts.js`: a picture with one part after another left out (sky, haze, old light ...); `stages/maps.js`: the maps under a galaxy
  (its star groups by age, gas, glow, hazes, old light); `stages/mix.js`: its lights weighed otherwise (`stars`: those of the sky; `share`: how fast light may rise where it is held back), the camera
  set anew. What they told: `CAUSES_6S.md`. `stages/fullest.js`: every picture of a galaxy's making and photograph read back: how full its fullest cell is, for what its
  numbers hold, and whether any holds no number (a black picture: try it on more pattern numbers after any change of flows, births or blurs).
- (6e) `starts.py`: every starting galaxy at its twin's angle, and small from above, aslant and from the side:
  `python3 starts.py 4701 now whole` (or `draft`; at the end the ids wanted, by commas). `starts.json` has the angles, each twin's photograph with
  its address and credit, and how it is turned. `stages/moving.js`: a view as it is while it turns beside the one at rest, and the mean colour of
  the band about the plane in both. `stages/paces.js`: where the time of one photograph goes, by kinds of work (`paces whole 1278x746 '{..}' 3,-60,0.9`).
  In a list `barHalf` gives a bar's own length.
- (D3026) **Small pictures**: `stages/small.js`: a galaxy's as the app itself makes it (the studio's tiles, a map's card): `ask 4701 small 132x100 now
  '{"m51":{"start":"m51"}}' 28,-60,0.35`. Never `side` at so small a size: the sky's stars have a fixed size in dots, and there they are giants (`b6-49`).
  `stages/vary.js`: a start and its variations, framed as the studio frames them: `ask 4701 vary 304x236 now m51 0 some own,0,1,2,3,4,5 28,-60,0.1`.
  `start-pictures.py`: **the starting galaxies' pictures that come with the software** (`data/galaxies/starts/`): made again after any change of a
  start's numbers or of the look: `python3 start-pictures.py <folder> 4701 m51,lens` (all without the ids); `test/galaxy6-starts.test.ts` says which no longer fit.
  Their angles: `picture` in `starts.json`, or the first of `views` where the galaxy fills so high a frame as well.
- **`tiny` (here and in the app's tests) has only 2 % of the star groups**: painted young stars hardly show there. Judge a stroke
  or a ring in `draft`, and once in `whole`.
- What a change of the making's laws did is seen only after `forget`; one of the light or of the lifted gas at once.
- **What a stroke changes, beside the look before** (D3023; the mean over the stroke's place against the same galaxy without it, of 255; drafts
  from above; one stroke of each brush at strength 0.6 to 0.7, a tenth of the galaxy's radius broad, dust half as broad, the teal tint twice; the look before → now):

  | | star birth | stars | dust | dust, at the lane's darkest | old light | tint (what it takes of the red) |
  |---|---|---|---|---|---|---|
  | lens-shaped | 58 → 51 | 42 → 42 | −5 → −11 | −20 → −42 | 32 → 33 | −58 → −25 |
  | two arms (M 51) | 39 → 40 | 38 → 61 | −13 → −4 | −29 → −37 | 23 → 19 | −56 → −30 |
  | smooth, round | 74 → 42 | 58 → 35 | 0 → −10 | −17 → −30 | 0 → 31 | −9 → −15 |
  | faint dwarf | 49 → 36 | 43 → 17 | 1 → 4 | −5 → −2 | 0 → 11 | −5 → −8 |

  The look before drew bright round dots, now it is clouds of stars. A lane narrows to a cord and opens to a veil: darker where it lies, less over the
  brush's whole breadth; in the faint dwarf there is hardly any light behind it.
