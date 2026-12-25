# b6: the studio with look 6, and a bench that stays open (D3020 to D3022)

- `studio.ts`: the app itself in the test browser: a dial dragged, dials of the light, a start on a map from any side (its head says how).
- `live.mjs`: a bench that stays open, so that a galaxy is made once and photographed again and again with changed code:
  `node live.mjs <folder for its pictures> <port>` starts it, `node live.mjs ask <port> <stage> <arguments>` asks. Every
  question bundles the code anew. What was made stays until `forget` (all, or those whose key begins so).
- `stages/side.js`: galaxies from any side: `ask 4701 side draft 1278x420 try1 '{"ngc4013":{"start":"ngc4013"},"mw":{}}' 2,205,1.35`.
  `tiny` 10 s a galaxy, `draft` 25 s, `whole` with its finer pieces some minutes. In the list: `start`, `dials`, `set`
  (b4/trial.ts), `pieces: false` (no finer ones), `lift: false` (no dust above the plane), `ground` (a name of its own
  for a galaxy whose dials change more than its light: without it a kept one is taken).
- What a change of the making's laws did is seen only after `forget`; one of the light or of the lifted gas at once.
