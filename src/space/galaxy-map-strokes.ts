// What more than one design of a galaxy's 2D map draws with on the card (D3068, D3069): lots, lumps by them, points of light, and
// lines that wind as a galaxy's arms do. All of it stands still on the galaxy; the nearer the map is brought, the more of it there is.

/** Lots for a cell: three numbers from 0 to 1. (The others here need it.) */
export const LOTS = `
vec3 lots(ivec3 c) { uvec3 v = uvec3(c) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3(v) / 4294967295.0; }
`;

/** For the card: points of light. The plane is cut into squares, each cut in four again and again; each has one star at most, the smaller the square the fainter it is; so that the nearer the map is brought the more there are, and none ever moves. `want`: how many of the squares have one. Gives how bright it is, and its lot. */
export const POINTS = `
vec2 stars(vec2 at, float px, float want) {
  float l = log2(px * 5.0), i = floor(l), f = l - i; vec2 all = vec2(0.0);
  for (int n = 0; n < 4; n++) {
    int level = int(i) + n; float cell = exp2(float(level)), a = 1.3 * float(level); vec2 q = vec2(cos(a) * at.x - sin(a) * at.y, sin(a) * at.x + cos(a) * at.y) / cell; ivec2 c = ivec2(floor(q)); vec3 r = lots(ivec3(c, level)); float grown = n == 0 ? 1.0 - f : 1.0; vec2 to = (vec2(c) + 0.18 + 0.64 * r.xy - q) * cell / px;
    float bright = (0.34 + 0.26 * float(n)) * grown * step(r.z, want * (n == 0 ? 1.0 : 0.62)), size = 0.42 + 0.10 * float(n), light = bright * exp(-dot(to, to) / (2.0 * size * size)); if (light > all.x) all = vec2(light, fract(r.z * 97.0 + r.x * 31.0));
  }
  return all;
}`;

/** For the card: lumps by lots, and the engraver's lines. */
export const LINES = `
float lump(vec2 p, int seed) { ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(lots(ivec3(i, seed)).x, lots(ivec3(i + ivec2(1, 0), seed)).x, f.x), mix(lots(ivec3(i + ivec2(0, 1), seed)).x, lots(ivec3(i + 1, seed)).x, f.x), f.y); }
/** Lumps about \`size\` of the design's pixels across at any nearness, that stand still on the galaxy. */
float lumpy(vec2 at, float px, float size, int seed) { float l = log2(px * size), i = floor(l); return mix(lump(at / exp2(i), seed + 7 * int(i)), lump(at / exp2(i + 1.0), seed + 7 * int(i) + 7), l - i); }
/** Lines cut round the galaxy's middle as its arms wind, \`tone\` of the paper covered: they swell where it is darker and break into strokes and points where it is light. From \`every\` of the design's pixels apart to twice that; the nearer the map is brought, others grow in between, so that none ever moves. \`winds\`: \`uWinds\`, or another way across those; \`push\`: how far they are bent aside (of the way round); \`u\`: how far out it is, by powers of e of the galaxy’s radius. */
float engraved(float r, float u, float a, float px, float winds, float every, float tone, float push, int seed) {
  float lean = sqrt(1.0 + winds * winds), whole = 6.2831853 * r * abs(winds) / (lean * px), l = log2(max(whole / every, 1.0)), i = min(floor(l), 13.0), f = l - i, many = exp2(i), wide = whole / many;
  float turn = fract(u / (winds * 6.2831853) - a / 6.2831853 + push), q = turn * many, no = floor(q + 0.5), off = abs(q - no) * wide, between = abs(fract(q) - 0.5) * wide, more = smoothstep(0.25, 1.0, f);
  // strokes along them: as long as the tone lets them be, each line's begun somewhere else
  float along = 6.2831853 * r * lean / px, m = log2(max(along / 11.0, 1.0)), n = floor(m), way = (winds * u + a) / 6.2831853 * exp2(n), part = along / exp2(n), full = smoothstep(0.10, 0.34, tone);
  vec2 s = vec2(way) + 7.0 * vec2(lots(ivec3(int(mod(no, many)), int(i), seed)).x, lots(ivec3(int(mod(floor(q), many)), int(i) + 20, seed)).x), e = abs(fract(s) - 0.5) * part;
  vec2 cut = clamp(0.5 * part - 0.5 * mix(0.42 * part, -1.0, full) - e + 0.5, 0.0, 1.0);
  float cover = tone * wide, base = cover * (1.0 - 0.5 * more), extra = cover * 0.5 * more;
  return max(clamp(0.5 * max(base, 0.7) + 0.5 - off, 0.0, 1.0) * min(1.0, base / 0.7) * cut.x, clamp(0.5 * max(extra, 0.6) + 0.5 - between, 0.0, 1.0) * min(1.0, extra / 0.6) * cut.y);
}
`;
