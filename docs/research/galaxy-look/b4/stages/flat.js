// The default Milky Way from straight above, without perspective or sky (D3015): the picture the app keeps for computers without
// 3D graphics and for the globe's far view.   node run.mjs <folder> flat [pixels across] [light-years from its middle to its edge]
const { card, PHOTO } = B, n = Number(A[0] ?? 4096), extent = Number(A[1] ?? 64800);
const g = await B.fromPlan(B.milkyWayTrial({})), p = new PHOTO.Photo6(card, g.held, n, n), far = 1000, ly = g.held.facts.ly;
// (no camera's noise: the picture is laid on the disc, not looked at; x to the right, y up, as a galaxy map's chart; the eye so far off that nothing is seen at a slant)
const eye = { right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1], target: [0, 0, 0], distance: far, focal: (n / 2 / (extent / ly)) * far, width: n, height: n, chart: true };
const t = await B.run(p.still(eye, undefined, { grain: 0 })); await B.save(`flat-${n}.bin`, B.readBytes(p.picture)); return { made: g.ms, photographed: t.ms, ly };
