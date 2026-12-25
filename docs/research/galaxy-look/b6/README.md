# b6: the studio with look 6, and a bench that stays open (D3020 to D3023)

- `studio.ts`: the app itself in the test browser: a dial dragged, dials of the light, a start on a map from any side (its head says how).
  By hand (D3023): `paint on lens "birth:3000+dust:1000+tint:8000"` paints strokes as a user does and tells how soon each is
  answered, its quick picture, draft and finished one, then takes them back by Undo (the picture before, to the last number?);
  `ring on lens "ringLight=0.8 ringClumps=0.8"` a ring's dials likewise; `paces tiny lens birth:3000` how soon the pictures follow
  a ring's dial dragged and a stroke painted on one galaxy, with the page's own profile of each; `still on <settings in a file> <view> "320x200 640x400"`
  its small pictures; `design` prints the settings a painted galaxy has. `start`, `tiles`, `frames` and `pictures` (the
  most pictures read by any one program) take `"hand:ring+birth:3000"`. On a map a galaxy that does not go on for half a minute is told
  ("STANDS STILL"), with what it waits for.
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
- **`tiny` (here and in the app's tests) has only 2 % of the star groups**: painted young stars hardly show there. Judge a stroke
  or a ring in `draft`, and once in `whole`.
- What a change of the making's laws did is seen only after `forget`; one of the light or of the lifted gas at once.
