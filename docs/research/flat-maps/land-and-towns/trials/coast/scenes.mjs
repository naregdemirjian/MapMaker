// The two scenes and their three strokes. Strokes in km of a 500 km wide map (east, north of the middle), scaled by the width.
const P = {
  bay: { mode: 'sea', r: 0.028, pts: [[-198, 28], [-168, 38], [-138, 32], [-108, 42], [-82, 58], [-62, 56]] },
  island: { mode: 'land', r: 0.024, pts: [[-214, -42], [-207, -56], [-209, -72], [-216, -82]] },
  peninsula: { mode: 'land', r: 0.018, pts: [[-144, 118], [-170, 124], [-192, 117], [-206, 98]] },
};
export function scene(k) {
  if (k === 'C') return { size: [500, 350], relief: 671, port: 4871, recipe: 'mountains', edits: { coast: { mode: 'sea', R: 45000, pts: [[-196, 185], [-186, 90], [-192, 0], [-183, -90], [-194, -185]], seed: 101 }, island: { mode: 'land', R: 20000, pts: [[-158, -126], [-148, -140], [-153, -154]], seed: 102 } }, looks: { north: [-165, 85], south: [-120, -20], island: [-152, -138] } };
  const [size, relief, port] = k === 'A' ? [[500, 350], 671, 4811] : [[6, 4], 73, 4841], f = size[0] / 500, edits = {};
  for (const [n, e] of Object.entries(P)) edits[n] = { mode: e.mode, R: e.r * size[0] * 1000, pts: e.pts.map(([x, y]) => [x * f, y * f]) };
  Object.values(edits).forEach((e, i) => { e.seed = 101 + i; });
  return { size, relief, port, edits, recipe: 'coast-west' };
}
