'use strict';
/* global d3 */
// A concept generator for a large modern city, made only to draw the design's pictures (not the app's code).
// Metres; x to the east, y to the south. The world is 24 x 15 km.
const WX = 24000, WY = 15000, KM = 1000;
const Z = { WATER: 0, FOREST: 1, FARM: 2, PARK: 3, CBD: 4, MIXED: 5, ROW: 6, ESTATE: 7, SUBURB: 8, NEWTOWER: 9, INDUSTRY: 10, PORT: 11, AIRPORT: 12, RAIL: 13, CIVIC: 14, CEMETERY: 15, SUBCENTRE: 16, FUTURE: 17 };
const ZN = 18;
const km = (pts) => pts.map(([x, y]) => [x * KM, y * KM]);
const URBAN_LOCAL = new Set([Z.CBD, Z.SUBCENTRE, Z.MIXED, Z.ROW, Z.ESTATE, Z.SUBURB, Z.NEWTOWER, Z.INDUSTRY]);

function makeCity(seed = 7) {
  const t0 = performance.now(); const log = (m) => console.log(`${((performance.now() - t0) / 1000).toFixed(1)}s ${m}`);
  const C = { WX, WY, Z, seed };
  const R = mulberry32(seed), rr = (a) => a[0] + (a[1] - a[0]) * R();
  const N1 = perlin(seed + 1), N2 = perlin(seed + 2), N3 = perlin(seed + 3), N4 = perlin(seed + 4), N5 = perlin(seed + 5), N6 = perlin(seed + 6), N7 = perlin(seed + 7);
  const C0 = [12500, 11000]; C.C0 = C0;
  const CENTRES = [
    { name: 'The Point', c: C0, w: 1, s: 2600, y0: 1850, rate: 19.5 },
    { name: 'Northgate', c: [10900, 4900], w: 0.5, s: 1300, y0: 1872, rate: 21 },
    { name: 'Westbay', c: [5200, 9400], w: 0.5, s: 1500, y0: 1886, rate: 21 },
    { name: 'Eastfield', c: [18900, 7400], w: 0.55, s: 1700, y0: 1905, rate: 20 },
    { name: 'Riverside', c: [13900, 7800], w: 0.42, s: 1100, y0: 1880, rate: 22 },
    // towns built after the war, where the suburbs grew from
    { name: 'Kestrel Vale', c: [16800, 4300], w: 0.22, s: 900, y0: 1956, rate: 11 },
    { name: 'Marrow Park', c: [3000, 7200], w: 0.22, s: 900, y0: 1958, rate: 11 },
    { name: 'Southmere', c: [1800, 11200], w: 0.2, s: 900, y0: 1962, rate: 12 },
    { name: 'Airport City', c: [21200, 8600], w: 0.25, s: 900, y0: 1974, rate: 11 },
    { name: 'Highfield', c: [7600, 3400], w: 0.2, s: 900, y0: 1966, rate: 12 },
    { name: 'Eastholme', c: [22800, 6000], w: 0.2, s: 900, y0: 1969, rate: 11 },
  ];
  C.CENTRES = CENTRES;

  // ------------------------------------------------------------------ coast, made land, rivers
  const COAST = km([[-1, 12.4], [0, 12.6], [1.5, 12.9], [3, 12.7], [4.5, 12.0], [5.6, 11.0], [6.6, 10.4], [7.8, 10.1], [9.2, 10.2], [10.4, 10.5], [11.2, 11.2], [11.9, 12.2], [12.6, 12.5], [13.3, 12.0], [13.8, 10.8], [14.4, 9.7], [15.4, 9.2], [16.8, 9.1], [18.2, 9.5], [19.6, 10.2], [20.8, 11.0], [22.0, 12.0], [23.2, 12.9], [24.2, 13.4], [25, 13.6]]);
  function coastY(x) {
    let i = 0; while (i < COAST.length - 2 && COAST[i + 1][0] < x) i++;
    const p0 = COAST[Math.max(0, i - 1)], p1 = COAST[i], p2 = COAST[i + 1], p3 = COAST[Math.min(COAST.length - 1, i + 2)];
    const t = clamp((x - p1[0]) / (p2[0] - p1[0]), 0, 1), t2 = t * t, t3 = t2 * t;
    return 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  }
  const amp = (x, y) => lerp(60, 330, smoothstep(1400, 3800, Math.hypot(x - C0[0], y - C0[1])));
  function landF(x, y) {
    let f = coastY(x) + amp(x, y) * fbm(N1, x / 2200, y / 2200, 5) - y;
    const ex = (x - 17200) / 800, ey = (y - 12500) / 420, e = ex * ex + ey * ey;
    f = Math.max(f, (1 - e) * 380 + 120 * fbm(N2, x / 600, y / 600, 3));
    return f;
  }
  // a point on the shore, walking from p along dir until the water
  const shore = (p, dir) => { let q = p.slice(); for (let i = 0; i < 400 && landF(q[0], q[1]) > 0; i++) q = add(q, mul(dir, 10)); return q; };

  // made land: the airport, the container port, the old piers (by year)
  const airAng = 0.64, airD = [Math.cos(airAng), Math.sin(airAng)], airN = [-airD[1], airD[0]];
  const airC = add([21400, 11500], mul(airN, 430));
  C.airport = { c: airC, ang: airAng, d: airD, n: airN, poly: rotRect(airC, 4400, 1700, airAng), year: 1956, name: 'Halvern International Airport' };
  C.port = { poly: rotRect([8350, 10480], 2500, 1250, 0.03), year: 1974, name: 'Port of Halvern' };
  const pierAng = 0.848, pd = [Math.cos(pierAng), Math.sin(pierAng)], pn = [-pd[1], pd[0]];
  C.piers = [];
  for (let i = 0; i < 5; i++) {
    const base = shore(add([10750, 10550], mul(pd, 290 * i)), pn), c = add(base, mul(pn, 150));
    C.piers.push({ poly: rotRect(c, 70, 400, pierAng), year: 1904, base });
  }
  // the future: Reach, built out from Gull Island
  const reachC = [16950, 11950];
  C.reach = { c: reachC, ang: 0.15, poly: chaikin(rotRect(reachC, 2500, 1300, 0.15), 3, true), year: 2041, name: 'Reach' };
  C.madeLand = [{ poly: C.airport.poly, year: 1956 }, { poly: C.port.poly, year: 1974 }, ...C.piers.map((p) => ({ poly: p.poly, year: 1904 }))];

  function makeRiver(ctrl, w0, w1, meander, off) {
    let pts = spline(km(ctrl), 60); const L = lengthOf(pts); let s = 0;
    pts = pts.map((p, i) => {
      if (i) s += dist(pts[i - 1], p);
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], n = perp(norm2(sub(b, a)));
      const k = meander * N3(s / 1400 + off, off) * smoothstep(1500, 3500, Math.hypot(p[0] - C0[0], p[1] - C0[1])) * smoothstep(0, 0.12, s / L);
      return [p[0] + n[0] * k, p[1] + n[1] * k];
    });
    pts = chaikin(pts, 2);
    const cum = cumLen(pts), Lt = cum[cum.length - 1];
    return { line: pts, cum, w: (s2) => w0 + (w1 - w0) * Math.pow(s2 / Lt, 1.4) };
  }
  C.river = makeRiver([[10.2, -0.4], [10.5, 1.0], [11.4, 2.2], [11.1, 3.6], [11.8, 4.8], [12.8, 5.7], [13.2, 6.9], [13.9, 8.0], [14.6, 9.2], [14.9, 10.2]], 50, 175, 170, 0.3);
  C.river.name = 'River Halver';
  C.creek = makeRiver([[4.0, -0.4], [4.4, 1.8], [5.3, 3.6], [5.5, 5.6], [6.1, 7.6], [6.7, 9.4], [7.1, 10.8]], 22, 55, 110, 5.1);
  C.creek.name = 'Wend Creek';
  C.rivers = [C.river, C.creek];

  // ------------------------------------------------------------------ land at 20 m (contours), water raster at 10 m
  const G2 = 20, NX2 = WX / G2, NY2 = WY / G2;
  const F2 = new Float32Array(NX2 * NY2);
  for (let j = 0; j < NY2; j++) for (let i = 0; i < NX2; i++) F2[j * NX2 + i] = landF((i + 0.5) * G2, (j + 0.5) * G2);
  { // lakes that the noise left: fill from the open sea, the rest becomes land
    const seen = new Uint8Array(NX2 * NY2), st = [];
    for (let i = 0; i < NX2; i++) { const k = (NY2 - 1) * NX2 + i; if (F2[k] <= 0) { seen[k] = 1; st.push(k); } }
    while (st.length) { const k = st.pop(), x = k % NX2, y = (k / NX2) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= NX2 || Y >= NY2) continue; const q = Y * NX2 + X; if (!seen[q] && F2[q] <= 0) { seen[q] = 1; st.push(q); } } }
    for (let k = 0; k < F2.length; k++) if (F2[k] <= 0 && !seen[k]) F2[k] = 4;
  }
  C.landF = landF;
  const toM = (r) => r.map(([x, y]) => [x * G2, y * G2]);
  C.landPolys = d3.contours().size([NX2, NY2]).thresholds([0])(F2)[0].coordinates.map((poly) => poly.map((r) => toM(r)));
  log('land');

  const R10 = 10, NX = WX / R10, NY = WY / R10; C.NX = NX; C.NY = NY; C.R10 = R10;
  const off = document.createElement('canvas'); off.width = NX; off.height = NY;
  const oc = off.getContext('2d', { willReadFrequently: true });
  const fillPolysPx = (polys, color, k = 1 / R10) => { oc.fillStyle = color; oc.beginPath(); for (const poly of polys) for (const ring of poly) { ring.forEach(([x, y], i) => (i ? oc.lineTo(x * k, y * k) : oc.moveTo(x * k, y * k))); oc.closePath(); } oc.fill('evenodd'); };
  const strokeRiver = (rv, color, k = 1 / R10, extra = 0) => { oc.strokeStyle = color; oc.lineCap = 'round'; const pl = rv.line; for (let i = 1; i < pl.length; i++) { oc.lineWidth = (rv.w(rv.cum[i]) + extra) * k; oc.beginPath(); oc.moveTo(pl[i - 1][0] * k, pl[i - 1][1] * k); oc.lineTo(pl[i][0] * k, pl[i][1] * k); oc.stroke(); } };
  oc.fillStyle = '#000'; oc.fillRect(0, 0, NX, NY);
  fillPolysPx(C.landPolys, '#fff');
  for (const m of C.madeLand) fillPolysPx([[m.poly]], '#fff');
  for (const rv of C.rivers) strokeRiver(rv, '#00f');
  // WATER raster: 0 land, 1 sea, 2 river
  const WAT = new Uint8Array(NX * NY);
  { const d = oc.getImageData(0, 0, NX, NY).data; for (let k = 0; k < NX * NY; k++) WAT[k] = d[k * 4] > 127 ? 0 : d[k * 4 + 2] > 127 ? 2 : 1; }
  C.WAT = WAT;
  const watAt = (x, y) => { const i = Math.floor(x / R10), j = Math.floor(y / R10); return i < 0 || j < 0 || i >= NX || j >= NY ? 1 : WAT[j * NX + i]; };
  C.watAt = watAt;
  log('water raster');

  // ------------------------------------------------------------------ heights (50 m nodes)
  const G5 = 50, NX5 = WX / G5 + 1, NY5 = WY / G5 + 1;
  const sea5 = new Uint8Array(NX5 * NY5), riv5 = new Uint8Array(NX5 * NY5);
  for (let j = 0; j < NY5; j++) for (let i = 0; i < NX5; i++) { const w = watAt(Math.min(WX - 1, i * G5), Math.min(WY - 1, j * G5)); sea5[j * NX5 + i] = w === 1; riv5[j * NX5 + i] = w === 2; }
  const dSea5 = distanceTransform(sea5, NX5, NY5, G5), dRiv5 = distanceTransform(riv5, NX5, NY5, G5);
  const H = new Float32Array(NX5 * NY5);
  const gauss = (x, y, c, s) => Math.exp(-((x - c[0]) ** 2 + (y - c[1]) ** 2) / (2 * s * s));
  for (let j = 0; j < NY5; j++) for (let i = 0; i < NX5; i++) {
    const x = i * G5, y = j * G5, k = j * NX5 + i;
    if (sea5[k]) { H[k] = -2 - Math.min(40, dSea5[k] * 0.01); continue; }
    const hm = smoothstep(7200, 900, y) * (0.62 + 0.38 * N3(x / 5200, y / 5200)) + 0.75 * gauss(x, y, [2400, 6200], 2300) + 0.6 * gauss(x, y, [17200, 2600], 2300) + 0.35 * gauss(x, y, [22600, 5200], 1800);
    let h = 0.8 + Math.min(dSea5[k], 9000) * 0.0105 + 430 * hm * clamp(0.5 + 0.55 * fbm(N4, x / 2700, y / 2700, 5), 0, 1.2);
    h = 1 + (h - 1) * (0.12 + 0.88 * smoothstep(40, 1100, dRiv5[k]));
    H[k] = h;
  }
  C.H = H; C.NX5 = NX5; C.NY5 = NY5; C.G5 = G5;
  const hAt = (x, y) => { const fx = clamp(x / G5, 0, NX5 - 1.001), fy = clamp(y / G5, 0, NY5 - 1.001), i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, k = j * NX5 + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + NX5] * (1 - u) + H[k + NX5 + 1] * u) * v; };
  const slopeAt = (x, y) => Math.hypot(hAt(x + 40, y) - hAt(x - 40, y), hAt(x, y + 40) - hAt(x, y - 40)) / 80;
  C.hAt = hAt; C.slopeAt = slopeAt;
  log('heights');

  // ------------------------------------------------------------------ fields: density, era, curviness
  const density = (x, y) => { let d = 0; for (const c of CENTRES) d += c.w * Math.exp(-((x - c.c[0]) ** 2 + (y - c.c[1]) ** 2) / (2 * c.s * c.s)); return Math.min(1, d); };
  const era = (x, y) => { let e = 3000; for (const c of CENTRES) e = Math.min(e, c.y0 + c.rate * Math.hypot(x - c.c[0], y - c.c[1]) / 1000); return e + 16 * fbm(N5, x / 2400, y / 2400, 3); };
  const curvy = (x, y) => smoothstep(1950, 1972, era(x, y)) * (1 - smoothstep(0.42, 0.6, density(x, y)));
  C.density = density; C.era = era; C.curvy = curvy;

  // ------------------------------------------------------------------ main lines: rail, motorways (drawn by hand in the concept; the design lets the user draw or let them be made)
  const railMain = spline(km([[-0.5, 8.2], [2.0, 8.5], [4.5, 8.7], [6.8, 9.0], [8.8, 9.3], [10.4, 9.45], [11.7, 9.45], [12.6, 9.2], [13.4, 8.4], [14.0, 7.2], [15.2, 6.0], [17.5, 5.2], [20.0, 4.6], [22.5, 3.9], [24.5, 3.5]]), 30);
  const railNorth = spline(km([[10.4, 9.45], [10.7, 8.2], [11.5, 6.6], [11.8, 5.0], [11.3, 3.3], [10.9, 1.6], [10.8, -0.5]]), 30);
  C.rail = [{ line: railMain, name: 'Main line', year: 1858 }, { line: railNorth, name: 'Northern line', year: 1871 }];
  { const cum = cumLen(railMain); let best = 0, bd = 1e9; for (let i = 0; i < railMain.length; i++) { const d = Math.abs(railMain[i][0] - 11650); if (d < bd) { bd = d; best = i; } } const a = atLen(railMain, cum, cum[best]); C.station = { c: a.p, dir: a.dir, name: 'Central Station', s: cum[best] }; }
  // the yard west of the station: tracks fanning out
  C.yard = [];
  { const cum = cumLen(railMain); for (let k = -4; k <= 4; k++) { if (!k) continue; const pts = []; for (let s = C.station.s - 1300; s <= C.station.s + 120; s += 30) { const a = atLen(railMain, cum, s), f = smoothstep(C.station.s - 1300, C.station.s - 900, s) * (1 - smoothstep(C.station.s - 40, C.station.s + 120, s)) * 0.6 + smoothstep(C.station.s - 900, C.station.s - 300, s) * 0.4; pts.push(add(a.p, mul(perp(a.dir), k * 14 * (0.4 + f)))); } C.yard.push(pts); } }
  C.yardPoly = (() => { const cum = cumLen(railMain); const a = atLen(railMain, cum, C.station.s - 560); return rotRect(a.p, 1250, 170, Math.atan2(a.dir[1], a.dir[0])); })();

  const MW = [
    { name: 'Harbour Freeway', ref: 'M1', year: 1964, pts: [[5.6, 10.1], [7.6, 9.7], [9.6, 9.75], [11.2, 9.95], [12.4, 9.75], [13.5, 9.95], [14.3, 10.45]] },
    { name: 'Bay Bridge', ref: 'M1', year: 1967, pts: [[14.3, 10.45], [15.5, 10.85], [16.9, 10.65], [18.2, 10.0], [19.4, 9.45]], bridge: true },
    { name: 'Eastern Motorway', ref: 'M1', year: 1971, pts: [[19.4, 9.45], [21.0, 8.7], [22.8, 8.1], [24.6, 7.7]] },
    { name: 'Northern Motorway', ref: 'M2', year: 1962, pts: [[11.2, 9.95], [11.6, 8.5], [12.15, 7.0], [12.3, 5.7], [11.75, 4.2], [11.15, 2.6], [10.75, 0.9], [10.55, -0.6]] },
    { name: 'Western Motorway', ref: 'M3', year: 1966, pts: [[5.6, 10.1], [4.1, 10.25], [2.2, 10.05], [0.6, 9.7], [-0.6, 9.6]] },
    { name: 'North-East Motorway', ref: 'M4', year: 1973, pts: [[13.5, 9.95], [14.75, 8.65], [16.1, 7.25], [18.1, 5.65], [20.4, 3.65], [22.6, 1.7], [24.6, 0.4]] },
    { name: 'Ring Road', ref: 'R', year: 1979, pts: [[3.0, 10.9], [3.3, 8.1], [5.0, 5.7], [7.9, 4.05], [11.0, 3.35], [14.2, 3.6], [17.2, 4.8], [19.6, 6.8], [20.9, 8.95], [21.5, 10.3]] },
    { name: 'Airport Link', ref: 'A', year: 1988, pts: [[19.4, 9.45], [20.5, 9.85], [21.25, 10.55]] },
  ];
  C.motorways = MW.map((m) => ({ ...m, line: spline(km(m.pts), 40) }));
  log('main lines');

  // ------------------------------------------------------------------ places drawn as stamps
  C.parks = [
    { name: 'Halvern Park', poly: chaikin(rotRect([12700, 8350], 1500, 520, 0.08), 1, true), zone: Z.PARK },
    { name: 'Northside Cemetery', poly: rotRect([7300, 7600], 650, 420, 0.3), zone: Z.CEMETERY },
    { name: 'Marrow Common', poly: chaikin(rotRect([4300, 7300], 900, 600, -0.4), 2, true), zone: Z.PARK },
    { name: 'Eastfield Park', poly: chaikin(rotRect([19400, 8300], 700, 450, 0.2), 2, true), zone: Z.PARK },
  ];
  C.civic = [
    { name: 'University of Halvern', poly: rotRect([8900, 6300], 900, 600, 0.15), zone: Z.CIVIC, kind: 'campus' },
    { name: 'Halvern Stadium', poly: rotRect([15100, 8000], 520, 420, -0.3), zone: Z.CIVIC, kind: 'stadium', c: [15100, 8000], ang: -0.3 },
  ];

  // ------------------------------------------------------------------ distances at 20 m for the zoning rules
  const railMask = new Uint8Array(NX2 * NY2), portMask = new Uint8Array(NX2 * NY2), airMask = new Uint8Array(NX2 * NY2), seaMask = new Uint8Array(NX2 * NY2), rivMask = new Uint8Array(NX2 * NY2);
  { oc.fillStyle = '#000'; oc.fillRect(0, 0, NX, NY); oc.strokeStyle = '#f00'; oc.lineWidth = 2; for (const r of C.rail) { oc.beginPath(); r.line.forEach(([x, y], i) => (i ? oc.lineTo(x / G2, y / G2) : oc.moveTo(x / G2, y / G2))); oc.stroke(); }
    const d = oc.getImageData(0, 0, NX2, NY2).data; for (let k = 0; k < NX2 * NY2; k++) railMask[k] = d[k * 4] > 60; }
  for (let j = 0; j < NY2; j++) for (let i = 0; i < NX2; i++) {
    const x = (i + 0.5) * G2, y = (j + 0.5) * G2, k = j * NX2 + i, w = watAt(x, y);
    seaMask[k] = w === 1; rivMask[k] = w === 2;
    portMask[k] = pointInPoly([x, y], C.port.poly) || C.piers.some((p) => pointInPoly([x, y], p.poly));
    airMask[k] = pointInPoly([x, y], C.airport.poly);
  }
  const dRail = distanceTransform(railMask, NX2, NY2, G2), dPort = distanceTransform(portMask, NX2, NY2, G2), dAir = distanceTransform(airMask, NX2, NY2, G2), dSea = distanceTransform(seaMask, NX2, NY2, G2), dRiv = distanceTransform(rivMask, NX2, NY2, G2);
  C.dSea = dSea; C.dRiv = dRiv; C.NX2 = NX2; C.NY2 = NY2;
  log('distances');

  // ------------------------------------------------------------------ zones at 20 m (the rules a user steers with paints)
  const ZG = new Uint8Array(NX2 * NY2);
  const inAny = (p, list) => { for (const o of list) if (pointInPoly(p, o.poly)) return o; return null; };
  for (let j = 0; j < NY2; j++) for (let i = 0; i < NX2; i++) {
    const x = (i + 0.5) * G2, y = (j + 0.5) * G2, k = j * NX2 + i, p = [x, y];
    if (seaMask[k] || rivMask[k]) { ZG[k] = Z.WATER; continue; }
    if (airMask[k]) { ZG[k] = Z.AIRPORT; continue; }
    if (portMask[k]) { ZG[k] = Z.PORT; continue; }
    if (pointInPoly(p, C.yardPoly)) { ZG[k] = Z.RAIL; continue; }
    const pk = inAny(p, C.parks); if (pk) { ZG[k] = pk.zone; continue; }
    if (((x - 17200) / 900) ** 2 + ((y - 12500) / 520) ** 2 < 1) { ZG[k] = Z.FOREST; continue; }
    const cv = inAny(p, C.civic); if (cv) { ZG[k] = Z.CIVIC; continue; }
    const h = hAt(x, y), sl = slopeAt(x, y), e = era(x, y), d = density(x, y);
    const urban = e <= 2021 && h < 170 && sl < 0.17;
    if (!urban) { ZG[k] = h > 55 || sl > 0.08 || N6(x / 900, y / 900) > 0.4 ? Z.FOREST : Z.FARM; continue; }
    if (sl > 0.125) { ZG[k] = Z.PARK; continue; }
    if (dRiv[k] < 45 && e < 2000) { ZG[k] = Z.PARK; continue; }
    if (dSea[k] < 35 && d < 0.5) { ZG[k] = Z.PARK; continue; }
    if (d > 0.86) { ZG[k] = Z.CBD; continue; }
    let sub = false; for (let c = 1; c < CENTRES.length; c++) if (Math.hypot(x - CENTRES[c].c[0], y - CENTRES[c].c[1]) < (c < 5 ? 520 : 300)) sub = true;
    if (sub) { ZG[k] = Z.SUBCENTRE; continue; }
    if (dSea[k] < 480 && e > 1870 && e < 1960 && d > 0.38 && N7(x / 1800, y / 1800) > -0.05) { ZG[k] = Z.NEWTOWER; continue; }
    const n7 = N7(x / 1500 + 9, y / 1500);
    if ((dRail[k] < 360 && e > 1872 && e < 1975 && n7 > -0.08) || dPort[k] < 1000 || (dAir[k] < 1300 && n7 > -0.3)) { ZG[k] = Z.INDUSTRY; continue; }
    if (e < 1922 && d > 0.42) { ZG[k] = Z.MIXED; continue; }
    if (e < 1948) { ZG[k] = Z.ROW; continue; }
    if (e < 1980 && N6(x / 1300 + 4, y / 1300) > 0.3) { ZG[k] = Z.ESTATE; continue; }
    ZG[k] = Z.SUBURB;
  }
  C.ZG = ZG;
  const zoneG = (x, y) => { const i = Math.floor(x / G2), j = Math.floor(y / G2); return i < 0 || j < 0 || i >= NX2 || j >= NY2 ? Z.WATER : ZG[j * NX2 + i]; };
  C.zoneG = zoneG;
  log('zones');

  // ------------------------------------------------------------------ the street directions: a tensor field (grids, a circus, coasts, rivers; turned by noise in post-war suburbs)
  const GRIDF = [
    { c: [12450, 10950], th: 0.10, r: 2400 }, { c: [10900, 4900], th: 0.55, r: 1500 }, { c: [5200, 9400], th: -0.28, r: 1800 },
    { c: [18900, 7400], th: 0.22, r: 2200 }, { c: [13700, 7700], th: -0.42, r: 1100 }, { c: [7600, 6000], th: 0.12, r: 1800, w: 0.8 },
    { c: [16200, 4300], th: -0.2, r: 2000, w: 0.8 }, { c: [3000, 4600], th: 0.38, r: 2400, w: 0.8 }, { c: [2500, 10600], th: -0.1, r: 1800, w: 0.8 }, { c: [21500, 6200], th: 0.5, r: 2000, w: 0.8 },
  ];
  GRIDF[0].w = 3.2; GRIDF[0].r = 1700;
  { const rg = mulberry32(seed + 99); for (let i = 0; i < 26; i++) { const c = [rg() * WX, 2000 + rg() * 11000]; if (dist(c, C0) < 3200) continue; GRIDF.push({ c, th: rg() * Math.PI, r: 700 + rg() * 900, w: 0.9 }); } }
  const RADIAL = [{ c: [8700, 8100], r: 700, w: 1.8 }];
  C.circus = RADIAL[0].c;
  const BND = [];
  const addBoundary = (pl, step, r, w) => { const cum = cumLen(pl), L = cum[cum.length - 1]; for (let s = 0; s < L; s += step) { const a = atLen(pl, cum, s); if (a.p[0] < 40 || a.p[1] < 40 || a.p[0] > WX - 40 || a.p[1] > WY - 40) continue; BND.push({ c: a.p, th: Math.atan2(a.dir[1], a.dir[0]), r, w }); } };
  for (const poly of C.landPolys) for (const ring of poly) if (Math.abs(ring.length) > 20) addBoundary(ring, 200, 430, 1.5);
  for (const b of BND) b.w *= 0.15 + 0.85 * smoothstep(900, 2600, dist(b.c, C0));
  for (const rv of C.rivers) addBoundary(rv.line, 200, 400, 1.4);
  const TX = WX / 50 + 1, TY = WY / 50 + 1, TA = new Float32Array(TX * TY), TB = new Float32Array(TX * TY), TA2 = new Float32Array(TX * TY), TB2 = new Float32Array(TX * TY);
  const bins = new Map(); for (const b of BND) { const key = Math.floor(b.c[0] / 1500) + ',' + Math.floor(b.c[1] / 1500); (bins.get(key) ?? bins.set(key, []).get(key)).push(b); }
  for (let j = 0; j < TY; j++) for (let i = 0; i < TX; i++) {
    const x = i * 50, y = j * 50; let A = 0.03 * Math.cos(0.2), B = 0.03 * Math.sin(0.2);
    for (const g of GRIDF) { const w = (g.w ?? 1) * Math.exp(-((x - g.c[0]) ** 2 + (y - g.c[1]) ** 2) / (g.r * g.r)); A += w * Math.cos(2 * g.th); B += w * Math.sin(2 * g.th); }
    for (const g of RADIAL) { const dx = x - g.c[0], dy = y - g.c[1], w = g.w * Math.exp(-(dx * dx + dy * dy) / (g.r * g.r)), th = Math.atan2(dy, dx); A += w * Math.cos(2 * th); B += w * Math.sin(2 * th); }
    const bx = Math.floor(x / 1500), by = Math.floor(y / 1500);
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const l = bins.get(bx + u + ',' + (by + v)); if (!l) continue; for (const b of l) { const d2 = (x - b.c[0]) ** 2 + (y - b.c[1]) ** 2; if (d2 > 9 * b.r * b.r) continue; const w = b.w * Math.exp(-d2 / (b.r * b.r)); A += w * Math.cos(2 * b.th); B += w * Math.sin(2 * b.th); } }
    const cv = curvy(x, y), rot = cv * (1.35 * N2(x / 650, y / 650) + 0.45 * N7(x / 2300, y / 2300)), c2 = Math.cos(2 * rot), s2 = Math.sin(2 * rot);
    TA[j * TX + i] = A * c2 - B * s2; TB[j * TX + i] = A * s2 + B * c2;
    // main roads: the same grids, plus spokes and rings around the centre, gently turned
    const dx = x - C0[0], dy = y - C0[1], dc = Math.hypot(dx, dy), wr = 1.3 * smoothstep(1400, 3600, dc) * (1 - 0.85 * smoothstep(7500, 10500, dc)), th = Math.atan2(dy, dx);
    const A2 = A + wr * Math.cos(2 * th), B2 = B + wr * Math.sin(2 * th), r2 = 0.35 * N7(x / 3000 + 5, y / 3000), c3 = Math.cos(2 * r2), s3 = Math.sin(2 * r2);
    TA2[j * TX + i] = A2 * c3 - B2 * s3; TB2[j * TX + i] = A2 * s3 + B2 * c3;
  }
  const TA1 = TA, TB1 = TB;
  const dirAt = (x, y, fam, art = false) => {
    const TA = art ? TA2 : TA1, TB = art ? TB2 : TB1;
    const fx = clamp(x / 50, 0, TX - 1.001), fy = clamp(y / 50, 0, TY - 1.001), i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, k = j * TX + i;
    const A = (TA[k] * (1 - u) + TA[k + 1] * u) * (1 - v) + (TA[k + TX] * (1 - u) + TA[k + TX + 1] * u) * v;
    const B = (TB[k] * (1 - u) + TB[k + 1] * u) * (1 - v) + (TB[k + TX] * (1 - u) + TB[k + TX + 1] * u) * v;
    const th = Math.atan2(B, A) / 2 + (fam ? Math.PI / 2 : 0);
    return [Math.cos(th), Math.sin(th)];
  };
  C.dirAt = dirAt;
  log('tensor field');

  // ------------------------------------------------------------------ barriers for streets: motorways and railways (10 m)
  const BAR = new Uint8Array(NX * NY);
  { oc.fillStyle = '#000'; oc.fillRect(0, 0, NX, NY); oc.strokeStyle = '#fff'; oc.lineCap = 'round';
    oc.lineWidth = 4.4; for (const m of C.motorways) { oc.beginPath(); m.line.forEach(([x, y], i) => (i ? oc.lineTo(x / R10, y / R10) : oc.moveTo(x / R10, y / R10))); oc.stroke(); }
    oc.lineWidth = 2.6; for (const r of C.rail) { oc.beginPath(); r.line.forEach(([x, y], i) => (i ? oc.lineTo(x / R10, y / R10) : oc.moveTo(x / R10, y / R10))); oc.stroke(); }
    const d = oc.getImageData(0, 0, NX, NY).data; for (let k = 0; k < NX * NY; k++) BAR[k] = d[k * 4] > 100; }
  const barAt = (x, y) => { const i = Math.floor(x / R10), j = Math.floor(y / R10); return i < 0 || j < 0 || i >= NX || j >= NY ? 1 : BAR[j * NX + i]; };

  // ------------------------------------------------------------------ streets: evenly spaced streamlines, two families, arterials first
  const ART_SEP = { [Z.CBD]: [400, 360], [Z.SUBCENTRE]: [560, 520], [Z.MIXED]: [600, 560], [Z.ROW]: [760, 700], [Z.NEWTOWER]: [560, 520], [Z.ESTATE]: [1000, 950], [Z.SUBURB]: [1250, 1150], [Z.INDUSTRY]: [1100, 1000], [Z.PARK]: [1400, 1300], [Z.FOREST]: [3600, 3300], [Z.FARM]: [2600, 2400], [Z.CIVIC]: [900, 900], [Z.CEMETERY]: [1000, 1000] };
  const LOC_SEP = { [Z.CBD]: [140, 100], [Z.SUBCENTRE]: [150, 100], [Z.MIXED]: [165, 90], [Z.ROW]: [175, 80], [Z.NEWTOWER]: [175, 120], [Z.ESTATE]: [300, 220], [Z.SUBURB]: [200, 120], [Z.INDUSTRY]: [430, 300] };
  const famHash = [new Map(), new Map()], HC = 100;
  const hkey = (x, y) => Math.floor(x / HC) * 100003 + Math.floor(y / HC);
  const hashAdd = (fam, p) => { const k = hkey(p[0], p[1]); const l = famHash[fam].get(k); if (l) l.push(p[0], p[1]); else famHash[fam].set(k, [p[0], p[1]]); };
  const nearFam = (fam, x, y, r) => { // is there a sample of this family within r?
    const r2 = r * r, n = Math.ceil(r / HC), ci = Math.floor(x / HC), cj = Math.floor(y / HC);
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const l = famHash[fam].get((ci + a) * 100003 + cj + b); if (!l) continue; for (let q = 0; q < l.length; q += 2) { const dx = l[q] - x, dy = l[q + 1] - y; if (dx * dx + dy * dy < r2) return true; } }
    return false;
  };
  const STREETS = [];
  function trace(seed, fam, kind) {
    const sepOf = (x, y) => { const z = zoneG(x, y), t = kind === 'art' ? ART_SEP[z] : LOC_SEP[z]; return t ? t[fam] : 0; };
    const ok0 = sepOf(seed[0], seed[1]); if (!ok0) return null;
    if (kind === 'loc' && (watAt(seed[0], seed[1]) || barAt(seed[0], seed[1]))) return null;
    if (kind === 'art' && watAt(seed[0], seed[1])) return null;
    if (nearFam(fam, seed[0], seed[1], ok0 * 0.85)) return null;
    const h = kind === 'art' ? 20 : 12, halves = [];
    for (const sign of [1, -1]) {
      const art = kind === 'art', pts = []; let p = seed, d = mul(dirAt(p[0], p[1], fam, art), sign), stop = 'max', waterRun = 0, bridge = [];
      const maxSteps = kind === 'art' ? 1400 : 700;
      for (let st = 0; st < maxSteps; st++) {
        let d1 = dirAt(p[0], p[1], fam, art); if (d1[0] * d[0] + d1[1] * d[1] < 0) d1 = mul(d1, -1);
        const pm = add(p, mul(d1, h / 2)); let d2 = dirAt(pm[0], pm[1], fam, art); if (d2[0] * d1[0] + d2[1] * d1[1] < 0) d2 = mul(d2, -1);
        if (d2[0] * d[0] + d2[1] * d[1] < 0.5) { stop = 'turn'; break; }
        const np = add(p, mul(d2, h));
        if (np[0] < -200 || np[1] < -200 || np[0] > WX + 200 || np[1] > WY + 200) { stop = 'edge'; pts.push(np); break; }
        const w = watAt(np[0], np[1]);
        if (w) {
          if (kind === 'art' && w === 2 && waterRun < 16) { waterRun++; pts.push(np); p = np; d = d2; continue; }
          stop = 'water'; break;
        }
        if (waterRun) { bridge.push(pts.length - waterRun - 1, pts.length); waterRun = 0; }
        const sp = sepOf(np[0], np[1]); if (!sp) { stop = 'zone'; break; }
        if (kind === 'loc' && barAt(np[0], np[1])) { stop = 'barrier'; break; }
        if (nearFam(fam, np[0], np[1], sp * 0.55)) { stop = 'near'; break; }
        // own loop
        let loop = false; const back = Math.ceil((sp * 1.2) / h);
        for (let q = 0; q < pts.length - back; q += 2) { const dx = pts[q][0] - np[0], dy = pts[q][1] - np[1]; if (dx * dx + dy * dy < (sp * 0.55) ** 2) { loop = true; break; } }
        if (loop) { stop = 'loop'; break; }
        pts.push(np); p = np; d = d2;
      }
      if (waterRun) pts.length -= waterRun; // ended in water: cut the unfinished bridge
      halves.push({ pts, stop, bridge });
    }
    const line = [...halves[1].pts.slice().reverse(), seed, ...halves[0].pts];
    const L = lengthOf(line);
    if (L < (kind === 'art' ? 400 : 45)) return null;
    for (const q of line) hashAdd(fam, q);
    const st = { line, fam, kind, stops: [halves[1].stop, halves[0].stop] };
    STREETS.push(st);
    return st;
  }
  function runPass(kind, seeds) {
    for (const fam of [0, 1]) {
      const queue = seeds(fam);
      let qi = 0;
      while (qi < queue.length) {
        const s = queue[qi++]; const st = trace(s, fam, kind); if (!st) continue;
        const cum = cumLen(st.line), L = cum[cum.length - 1];
        for (let s2 = 0; s2 < L; s2 += kind === 'art' ? 300 : 60) {
          const a = atLen(st.line, cum, s2), z = zoneG(a.p[0], a.p[1]), t = (kind === 'art' ? ART_SEP : LOC_SEP)[z]; if (!t) continue;
          const n = perp(a.dir); queue.push(add(a.p, mul(n, t[fam])), add(a.p, mul(n, -t[fam])));
        }
      }
    }
  }
  const gridSeeds = (step) => { const out = []; for (let y = step / 2; y < WY; y += step) for (let x = step / 2; x < WX; x += step) out.push([x + (R() - 0.5) * step * 0.5, y + (R() - 0.5) * step * 0.5]); out.sort((a, b) => density(b[0], b[1]) - density(a[0], a[1])); return out; };
  runPass('art', () => gridSeeds(1200));
  const arts = STREETS.slice();
  log(`arterials ${arts.length}`);
  runPass('loc', (fam) => { const out = []; for (const a of arts) { const cum = cumLen(a.line), L = cum[cum.length - 1]; for (let s = 0; s < L; s += 50) { const p = atLen(a.line, cum, s), z = zoneG(p.p[0], p.p[1]), t = LOC_SEP[z]; if (!t) continue; const n = perp(p.dir); out.push(add(p.p, mul(n, t[fam] * (a.fam === fam ? 1 : 0.5))), add(p.p, mul(n, -t[fam] * (a.fam === fam ? 1 : 0.5)))); } } return out.concat(gridSeeds(260)); });
  log(`streets ${STREETS.length}`);

  // ------------------------------------------------------------------ road list, then joins: dangling ends run on to the next street, or are cut back
  const ROADS = [];
  for (const m of C.motorways) ROADS.push({ line: m.line, cls: 'motorway', w: 34, year: m.year, name: m.name, ref: m.ref, bridge: !!m.bridge });
  for (const s of STREETS) { const major = s.kind === 'art' && lengthOf(s.line) > 3200; ROADS.push({ line: s.line, cls: s.kind === 'art' ? (major ? 'arterial' : 'secondary') : 'local', w: s.kind === 'art' ? (major ? 22 : 16) : 11, fam: s.fam, stops: s.stops }); }
  const SEGC = 40, segHash = new Map();
  const segAdd = (ri, i) => { const r = ROADS[ri], a = r.line[i - 1], b = r.line[i], m = r.w / 2 + 28; const x0 = Math.floor((Math.min(a[0], b[0]) - m) / SEGC), x1 = Math.floor((Math.max(a[0], b[0]) + m) / SEGC), y0 = Math.floor((Math.min(a[1], b[1]) - m) / SEGC), y1 = Math.floor((Math.max(a[1], b[1]) + m) / SEGC); for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = x * 100003 + y; const l = segHash.get(k); if (l) l.push(ri, i); else segHash.set(k, [ri, i]); } };
  const roadNear = (x, y, skip = -1) => { // nearest road edge distance (centre distance minus half width), and which road
    const l = segHash.get(Math.floor(x / SEGC) * 100003 + Math.floor(y / SEGC)); let m = Infinity, who = -1; if (!l) return { d: m, who };
    for (let q = 0; q < l.length; q += 2) { const ri = l[q]; if (ri === skip) continue; const r = ROADS[ri], a = r.line[l[q + 1] - 1], b = r.line[l[q + 1]]; if (!b) continue; const d = segDist(x, y, a[0], a[1], b[0], b[1]) - r.w / 2; if (d < m) { m = d; who = ri; } }
    return { d: m, who };
  };
  C.roadNear = roadNear;
  const rebuildSegs = () => { segHash.clear(); ROADS.forEach((r, ri) => { for (let i = 1; i < r.line.length; i++) segAdd(ri, i); }); };
  ROADS.forEach((r) => { if (r.cls !== 'motorway') r.line = simplify(r.line, 0.8); });
  rebuildSegs();
  let joined = 0, cut = 0;
  ROADS.forEach((r, ri) => {
    if (r.cls === 'motorway') return;
    for (const end of [0, 1]) {
      const why = r.stops[end]; if (why !== 'near' && why !== 'loop' && why !== 'turn') continue;
      const pl = r.line, n = pl.length; if (n < 2) continue;
      const p = end ? pl[n - 1] : pl[0], q = end ? pl[n - 2] : pl[1], dir = norm2(sub(p, q));
      const sep = (r.cls === 'arterial' || r.cls === 'secondary' ? ART_SEP : LOC_SEP)[zoneG(p[0], p[1])]; const maxExt = sep ? sep[r.fam] * 0.9 : 80;
      let hit = null;
      for (let e = 4; e <= maxExt; e += 4) { const x = p[0] + dir[0] * e, y = p[1] + dir[1] * e; if (watAt(x, y)) break; const rn = roadNear(x, y, ri); if (rn.d < -1) { hit = [x, y]; break; } }
      if (hit) { if (end) pl.push(hit); else pl.unshift(hit); joined++; continue; }
      // cut back to the last street crossed (walking in from the end)
      const cum = cumLen(pl), L = cum[n - 1], maxBack = Math.min(L * 0.6, (sep ? sep[r.fam] : 150) * 1.6);
      for (let b = 6; b <= maxBack; b += 4) {
        const sAt = end ? L - b : b, a = atLen(pl, cum, sAt), rn = roadNear(a.p[0], a.p[1], ri);
        if (rn.d < -2) { r.line = truncate(pl, cum, end ? 0 : sAt, end ? sAt : L); cut++; break; }
      }
    }
  });
  rebuildSegs();
  log(`joined ${joined}, cut ${cut}`);

  // cul-de-sacs in the post-war suburbs
  const CLOSES = [];
  ROADS.slice().forEach((r, ri) => {
    if (r.cls !== 'local') return;
    const cum = cumLen(r.line), L = cum[cum.length - 1]; let side = R() < 0.5 ? 1 : -1;
    for (let s = 60 + R() * 80; s < L - 40; s += 120 + R() * 110) {
      const a = atLen(r.line, cum, s); if (zoneG(a.p[0], a.p[1]) !== Z.SUBURB || curvy(a.p[0], a.p[1]) < 0.45) continue;
      side = -side; const n = mul(perp(a.dir), side), len = 70 + R() * 70; let ok = 0;
      for (let e = 14; e <= len; e += 6) { const x = a.p[0] + n[0] * e, y = a.p[1] + n[1] * e; if (watAt(x, y) || barAt(x, y) || zoneG(x, y) !== Z.SUBURB) break; const rn = roadNear(x, y, ri); if (rn.d < 24) break; ok = e; }
      if (ok < 50) continue;
      const end = add(a.p, mul(n, ok)), road = { line: [a.p, end], cls: 'close', w: 8, bulb: end };
      ROADS.push(road); CLOSES.push(road); segAdd(ROADS.length - 1, 1);
      ROADS.push({ line: [end, add(end, mul(n, 0.5))], cls: 'bulb', w: 24 }); segAdd(ROADS.length - 1, 1);
    }
  });
  log(`closes ${CLOSES.length}`);

  // ------------------------------------------------------------------ blocks: the land between streets (10 m), each with one zone
  oc.fillStyle = '#000'; oc.fillRect(0, 0, NX, NY);
  { const img = oc.createImageData(NX, NY); for (let k = 0; k < NX * NY; k++) { const v = WAT[k] ? 0 : 255; img.data[k * 4] = img.data[k * 4 + 1] = img.data[k * 4 + 2] = v; img.data[k * 4 + 3] = 255; } oc.putImageData(img, 0, 0); }
  oc.strokeStyle = '#000'; oc.lineCap = 'round'; oc.lineJoin = 'round';
  for (const r of ROADS) { oc.lineWidth = Math.max(1.6, r.w / R10); oc.beginPath(); r.line.forEach(([x, y], i) => (i ? oc.lineTo(x / R10, y / R10) : oc.moveTo(x / R10, y / R10))); oc.stroke(); }
  oc.lineWidth = 1.6; for (const r of C.rail) { oc.beginPath(); r.line.forEach(([x, y], i) => (i ? oc.lineTo(x / R10, y / R10) : oc.moveTo(x / R10, y / R10))); oc.stroke(); }
  const BLK = new Int32Array(NX * NY).fill(-1);
  const blocks = [];
  { const d = oc.getImageData(0, 0, NX, NY).data; const free = new Uint8Array(NX * NY); for (let k = 0; k < NX * NY; k++) free[k] = d[k * 4] > 160;
    const st = new Int32Array(NX * NY);
    for (let k0 = 0; k0 < NX * NY; k0++) {
      if (!free[k0] || BLK[k0] >= 0) continue;
      const id = blocks.length, cnt = new Int32Array(ZN); let n = 0, sp = 0, sx = 0, sy = 0; st[sp++] = k0; BLK[k0] = id;
      while (sp) { const k = st[--sp], x = k % NX, y = (k / NX) | 0; n++; sx += x; sy += y; cnt[ZG[((y >> 1) * NX2) + (x >> 1)]]++;
        if (x > 0 && free[k - 1] && BLK[k - 1] < 0) { BLK[k - 1] = id; st[sp++] = k - 1; }
        if (x < NX - 1 && free[k + 1] && BLK[k + 1] < 0) { BLK[k + 1] = id; st[sp++] = k + 1; }
        if (y > 0 && free[k - NX] && BLK[k - NX] < 0) { BLK[k - NX] = id; st[sp++] = k - NX; }
        if (y < NY - 1 && free[k + NX] && BLK[k + NX] < 0) { BLK[k + NX] = id; st[sp++] = k + NX; } }
      let best = 0; for (let z = 1; z < ZN; z++) if (cnt[z] > cnt[best]) best = z;
      blocks.push({ id, zone: best, area: n * R10 * R10, c: [(sx / n + 0.5) * R10, (sy / n + 0.5) * R10] });
    }
  }
  // a few small blocks become pocket parks and squares
  for (const b of blocks) if (b.area < 16000 && b.area > 1500 && [Z.MIXED, Z.ROW, Z.SUBURB, Z.ESTATE].includes(b.zone) && hash2(b.c[0], b.c[1], 3) < 0.05) b.zone = Z.PARK;
  C.BLK = BLK; C.blocks = blocks;
  const zoneB = (x, y) => { const i = Math.floor(x / R10), j = Math.floor(y / R10); if (i < 0 || j < 0 || i >= NX || j >= NY) return Z.WATER; const b = BLK[j * NX + i]; return b < 0 ? -1 : blocks[b].zone; };
  C.zoneB = zoneB;
  log(`blocks ${blocks.length}`);

  // ------------------------------------------------------------------ buildings
  const BLD = [], BH = new Map(), BHC = 60;
  const bKeys = (o, m) => { const r = Math.hypot(o.a, o.b) + m; const x0 = Math.floor((o.c[0] - r) / BHC), x1 = Math.floor((o.c[0] + r) / BHC), y0 = Math.floor((o.c[1] - r) / BHC), y1 = Math.floor((o.c[1] + r) / BHC); const ks = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) ks.push(x * 100003 + y); return ks; };
  const bAdd = (o) => { o.i = BLD.length; BLD.push(o); for (const k of bKeys(o, 0)) { const l = BH.get(k); if (l) l.push(o.i); else BH.set(k, [o.i]); } return o; };
  const bHits = (o, m, filter) => { const out = []; const seen = new Set(); for (const k of bKeys(o, m)) { const l = BH.get(k); if (!l) continue; for (const i of l) { if (seen.has(i)) continue; seen.add(i); const b = BLD[i]; if (filter && !filter(b)) continue; if (obbOverlap(o, b, m)) out.push(b); } } return out; };
  const fits = (o, need, zoneWanted, allowWaterEdge = false) => {
    const pts = obbCorners(o); pts.push(o.c, ...[0, 1, 2, 3].map((i) => mul(add(pts[i], pts[(i + 1) % 4]), 0.5)));
    for (const p of pts) { if (watAt(p[0], p[1]) && !allowWaterEdge) return false; if (roadNear(p[0], p[1]).d < need) return false; }
    if (zoneWanted != null) { const z = zoneB(o.c[0], o.c[1]); if (Array.isArray(zoneWanted) ? !zoneWanted.includes(z) : z !== zoneWanted) return false; }
    for (const p of pts) if (barAt(p[0], p[1])) return false;
    return true;
  };
  const NOW = 2026;
  const P = {
    [Z.CBD]: { w: [18, 36], d: [16, 30], set: [3, 4.5], gap: [0, 1.5], h: [18, 42], k: 'block' },
    [Z.SUBCENTRE]: { w: [12, 26], d: [12, 22], set: [2.5, 4], gap: [0, 1], h: [12, 28], k: 'block' },
    [Z.MIXED]: { w: [9, 22], d: [11, 19], set: [2.5, 3.5], gap: [0, 0.6], h: [10, 24], k: 'block' },
    [Z.ROW]: { w: [5.5, 8], d: [9, 13], set: [3.5, 6], gap: [0, 0.3], h: [7, 11], k: 'row' },
    [Z.SUBURB]: { w: [11, 17], d: [9, 14], set: [7, 11], gap: [7, 13], h: [5, 8], k: 'house' },
    [Z.NEWTOWER]: { w: [30, 70], d: [25, 60], set: [6, 14], gap: [14, 30], h: [8, 16], k: 'shed', gone: [1992, 2006] },
    [Z.INDUSTRY]: { w: [40, 110], d: [35, 85], set: [8, 18], gap: [12, 30], h: [8, 16], k: 'shed' },
  };
  function frontagePass(road, zones, Pof, opts = {}) {
    const pl = road.line, cum = cumLen(pl), L = cum[cum.length - 1], hw = road.w / 2;
    for (const side of [1, -1]) {
      let s = R() * 6;
      while (s < L - 3) {
        const a0 = atLen(pl, cum, s), n0 = mul(perp(a0.dir), side), probe = add(a0.p, mul(n0, hw + 9)), z = zoneB(probe[0], probe[1]);
        const pz = zones.includes(z) ? Pof(z, probe) : null;
        if (!pz) { s += 6; continue; }
        const w = rr(pz.w), d = rr(pz.d), set = rr(pz.set), gap = rr(pz.gap);
        const a = atLen(pl, cum, s + w / 2), n = mul(perp(a.dir), side);
        const o = { c: add(a.p, mul(n, hw + set + d / 2)), u: a.dir, a: w / 2, b: d / 2, z, k: pz.k, g: gap, n, set };
        if (fits(o, Math.max(0.6, set * 0.55), z) && !bHits(o, gap * 0.5 + 0.4, opts.against).length) {
          const e = era(o.c[0], o.c[1]);
          o.h = rr(pz.h) * (pz.k === 'block' ? 0.6 + 0.7 * Math.exp(-((dist(o.c, C0) / 1800) ** 2)) : 1);
          o.y0 = Math.round(clamp(e + R() * (pz.k === 'house' ? 12 : 30), 1850, 2025)); o.y1 = pz.gone ? Math.round(rr(pz.gone)) : 9999;
          if (opts.onPlace) opts.onPlace(o);
          bAdd(o);
          s += w + gap;
        } else s += 3;
      }
    }
  }
  // places first: the station, the stadium, the campus, the airport's terminal, the port's sheds
  { const st = C.station; bAdd({ c: add(st.c, mul(st.dir, -120)), u: st.dir, a: 170, b: 34, z: Z.RAIL, k: 'station', h: 28, y0: 1888, y1: 9999 }); }
  { const s = C.civic[1]; bAdd({ c: s.c, u: [Math.cos(s.ang), Math.sin(s.ang)], a: 118, b: 98, z: Z.CIVIC, k: 'stadium', h: 42, y0: 1998, y1: 9999 }); }
  { const cp = C.civic[0], ang = 0.15, u = [Math.cos(ang), Math.sin(ang)], v = perp(u), c = centroidOf(cp.poly);
    for (const [ox, oy, a, b, h] of [[-300, -200, 90, 22, 24], [-300, 200, 90, 22, 24], [-60, -210, 70, 20, 20], [-60, 210, 70, 20, 20], [180, -200, 100, 24, 30], [180, 200, 100, 24, 30], [-360, 0, 22, 120, 22], [340, 0, 30, 110, 34], [60, 0, 40, 40, 46]])
      bAdd({ c: add(add(c, mul(u, ox)), mul(v, oy)), u, a, b, z: Z.CIVIC, k: 'civic', h, y0: 1905 + Math.round(R() * 90), y1: 9999 }); }
  { const A = C.airport, u = A.d, v = A.n; // terminal between the runways, with three piers
    bAdd({ c: add(A.c, mul(v, -40)), u, a: 330, b: 55, z: Z.AIRPORT, k: 'terminal', h: 22, y0: 1972, y1: 9999 });
    for (const ox of [-250, 0, 250]) bAdd({ c: add(add(A.c, mul(u, ox)), mul(v, 190)), u: v, a: 150, b: 16, z: Z.AIRPORT, k: 'terminal', h: 14, y0: 1985, y1: 9999 });
    for (const ox of [-900, -760]) bAdd({ c: add(add(A.c, mul(u, ox)), mul(v, -300)), u, a: 60, b: 40, z: Z.AIRPORT, k: 'shed', h: 24, y0: 1960, y1: 9999 }); }
  { const pp = C.port.poly, c = centroidOf(pp), u = [Math.cos(0.03), Math.sin(0.03)], v = perp(u);
    for (let i = 0; i < 6; i++) bAdd({ c: add(add(c, mul(u, -1000 + i * 380)), mul(v, -470)), u, a: 150, b: 45, z: Z.PORT, k: 'shed', h: 16, y0: 1976 + i * 3, y1: 9999 }); }
  // the old waterfront first (sheds, gone when the towers came), then the town, street by street (main roads first)
  const order = ROADS.map((r, i) => i).filter((i) => ['arterial', 'secondary', 'local', 'close'].includes(ROADS[i].cls));
  order.sort((a, b) => (ROADS[a].cls === 'local' || ROADS[a].cls === 'close' ? 1 : 0) - (ROADS[b].cls === 'local' || ROADS[b].cls === 'close' ? 1 : 0));
  const FRONT = [Z.CBD, Z.SUBCENTRE, Z.MIXED, Z.ROW, Z.SUBURB, Z.NEWTOWER, Z.INDUSTRY];
  for (const i of order) frontagePass(ROADS[i], FRONT, (z) => P[z]);
  log(`frontage ${BLD.length}`);
  // back buildings in the old town (courtyards half filled)
  for (const o of BLD.slice()) {
    if (o.k !== 'block' || R() > 0.45) continue;
    const v = perp(o.u), side = [1, -1].find((s) => roadNear(o.c[0] + v[0] * s * (o.b + 6), o.c[1] + v[1] * s * (o.b + 6)).d > 4) ?? 0; if (!side) continue;
    const d = rr([8, 14]), w = o.a * 2 * rr([0.5, 0.9]), c = add(o.c, mul(v, side * (o.b + 4 + d / 2)));
    const b = { c, u: o.u, a: w / 2, b: d / 2, z: o.z, k: 'block', g: 1, h: o.h * rr([0.6, 0.9]), y0: o.y0 + Math.round(R() * 20), y1: 9999 };
    if (fits(b, 2, o.z) && !bHits(b, 1.5).length) bAdd(b);
  }
  // estates: slabs and point towers in green space (1950s to 1970s)
  for (let y = 25; y < WY; y += 52) for (let x = 25; x < WX; x += 52) {
    const px = x + (hash2(x, y, 11) - 0.5) * 30, py = y + (hash2(x, y, 12) - 0.5) * 30; if (zoneB(px, py) !== Z.ESTATE) continue;
    const u = dirAt(px, py, hash2(x, y, 13) < 0.5 ? 0 : 1), slab = hash2(x, y, 14) < 0.72;
    const o = { c: [px, py], u, a: slab ? 30 + hash2(x, y, 15) * 28 : 12, b: slab ? 7 : 12, z: Z.ESTATE, k: slab ? 'slab' : 'tower', g: 24 };
    if (!fits(o, 12, Z.ESTATE) || bHits(o, 22).length) continue;
    o.h = slab ? 15 + hash2(x, y, 16) * 21 : 40 + hash2(x, y, 17) * 35; o.y0 = Math.round(clamp(era(px, py), 1950, 1980) + hash2(x, y, 18) * 6); o.y1 = 9999;
    bAdd(o);
  }
  log(`estates ${BLD.length}`);
  // towers: the centre renewed from the 1960s, the old waterfront from the 1990s; older buildings under them are gone that year
  const TOWER = { w: [26, 56], d: [26, 50], set: [3, 7], gap: [10, 22], h: [60, 100] };
  for (const i of order) {
    const r = ROADS[i]; if (r.cls === 'close') continue;
    frontagePass(r, [Z.CBD, Z.SUBCENTRE, Z.NEWTOWER], (z, probe) => {
      const d = density(probe[0], probe[1]);
      const p = z === Z.CBD ? smoothstep(0.84, 0.97, d) * 0.85 + 0.15 : z === Z.NEWTOWER ? 0.55 : 0.22; if (R() > p) return null;
      return { ...TOWER, set: z === Z.NEWTOWER ? [8, 16] : TOWER.set, k: 'tower', z };
    }, {
      against: (b) => b.k === 'tower' || b.k === 'podium' || b.k === 'station' || b.k === 'stadium' || b.k === 'civic',
      onPlace: (o) => {
        const d = density(o.c[0], o.c[1]), dc = dist(o.c, C0);
        o.y0 = o.z === Z.NEWTOWER ? Math.round(rr([1997, 2025])) : Math.round(clamp(1962 + dc / 1500 * 30 + rr([-8, 30]), 1962, 2025));
        const core = Math.exp(-((dc / 1100) ** 2));
        o.h = o.z === Z.CBD ? 45 + 300 * core * Math.pow(R(), 1.2) + (R() < 0.05 && dc < 800 ? 160 : 0) : o.z === Z.NEWTOWER ? rr([45, 170]) : rr([35, 90]);
        o.y1 = 9999;
        for (const b of bHits(o, 1)) if (b.k !== 'tower' && b.k !== 'podium' && b.y0 < o.y0 && b.y1 > o.y0) b.y1 = o.y0;
        if (R() < 0.35 && o.h > 90) { o.podium = true; }
      },
    });
  }
  log(`towers ${BLD.filter((b) => b.k === 'tower').length}`);
  const standing = (b) => b.y1 === 9999;
  const afterGone = (o) => { let y = 0; for (const b of bHits(o, 0.5)) if (b.y1 !== 9999) y = Math.max(y, b.y1); return y; };
  for (const i of order) {
    const r = ROADS[i]; if (r.cls === 'close') continue;
    frontagePass(r, [Z.CBD, Z.SUBCENTRE], (z) => ({ ...P[z], d: [22, 44], gap: [0, 1] }), { against: standing, onPlace: (o) => { o.y0 = Math.max(afterGone(o), Math.round(rr([1966, 2022]))); o.h = rr([22, 60]); } });
  }
  // inner courtyards: built up in the centre, half built in the old town
  const FILL = { [Z.CBD]: 0.92, [Z.SUBCENTRE]: 0.7, [Z.MIXED]: 0.34, [Z.NEWTOWER]: 0.3 };
  for (let y = 15; y < WY; y += 30) for (let x = 15; x < WX; x += 30) {
    const z = zoneB(x, y), pf = FILL[z]; if (!pf || hash2(x, y, 71) > pf) continue;
    const u = dirAt(x, y, 0), o = { c: [x + (hash2(x, y, 72) - 0.5) * 8, y + (hash2(x, y, 73) - 0.5) * 8], u, a: 9 + hash2(x, y, 74) * 9, b: 8 + hash2(x, y, 75) * 8, z, k: 'block', g: 1 };
    if (!fits(o, 4, z) || bHits(o, 2, standing).length) continue;
    o.y0 = Math.max(afterGone(o), Math.round(clamp(era(x, y) + 15 + hash2(x, y, 76) * 40, 1870, 2022))); o.h = z === Z.CBD ? rr([20, 45]) : rr([8, 18]); o.y1 = 9999;
    bAdd(o);
  }
  log(`infill ${BLD.length}`);
  // the future (shown only from 2030): towers by the metro, the piers rebuilt, Reach
  const FUT = [];
  C.futureFrom = 2030;
  for (const o of BLD.slice()) {
    if (o.y1 !== 9999 || o.k !== 'block' || o.z !== Z.MIXED) continue;
    if (hash2(o.c[0], o.c[1], 21) > 0.035) continue;
    const t = { c: o.c, u: o.u, a: Math.max(16, o.a * 1.6), b: Math.max(16, o.b * 1.6), z: o.z, k: 'tower', g: 12, h: rr([60, 160]), y0: Math.round(rr([2032, 2075])), y1: 9999, future: true };
    if (!fits(t, 2, null) || bHits(t, 4, (b) => b.k === 'tower' || b.future).length) continue;
    for (const b of bHits(t, 1)) if (b.y1 > t.y0) b.y1 = t.y0;
    bAdd(t); FUT.push(t);
  }
  log(`future in town ${FUT.length}`);

  // ------------------------------------------------------------------ parking for big shops along main roads in the suburbs
  C.parking = [];
  for (const r of ROADS) {
    if (r.cls !== 'arterial' && r.cls !== 'secondary') continue;
    const cum = cumLen(r.line), L = cum[cum.length - 1];
    for (let s = 300 + R() * 800; s < L - 200; s += 900 + R() * 900) {
      const a = atLen(r.line, cum, s), side = R() < 0.5 ? 1 : -1, n = mul(perp(a.dir), side), z = zoneB(...add(a.p, mul(n, 40)));
      if (z !== Z.SUBURB && z !== Z.ESTATE && z !== Z.INDUSTRY) continue;
      const w = rr([100, 170]), d = rr([60, 100]), lot = rr([70, 110]);
      const box = { c: add(a.p, mul(n, r.w / 2 + lot + d / 2)), u: a.dir, a: w / 2, b: d / 2, z, k: 'box', g: 8, h: rr([8, 12]), y0: Math.round(rr([1975, 2015])), y1: 9999 };
      const park = { c: add(a.p, mul(n, r.w / 2 + 4 + lot / 2)), u: a.dir, a: w / 2 + 10, b: lot / 2 - 4 };
      const zz = [Z.SUBURB, Z.ESTATE, Z.INDUSTRY];
      if (!fits(box, 6, zz) || !fits(park, 1, zz)) continue;
      const hits = bHits({ ...park, a: park.a, b: park.b }, 2).concat(bHits(box, 6));
      if (hits.some((b) => b.k !== 'house' && b.k !== 'row')) continue;
      for (const b of hits) b.y1 = Math.min(b.y1, box.y0);
      bAdd(box); C.parking.push({ ...park, y0: box.y0 });
    }
  }
  log(`parking ${C.parking.length}`);

  C.roads = ROADS; C.buildings = BLD; C.now = NOW;
  // years for streets: when their area was first built (motorways keep theirs)
  for (const r of ROADS) if (r.year == null) { const m = r.line[r.line.length >> 1]; r.year = Math.round(clamp(era(m[0], m[1]) - 4, 1850, 2022)); }

  // metro lines (for the transit look and the future)
  const METRO = [
    { name: 'Red line', color: '#e2382f', pts: [[4.0, 9.3], [6.5, 9.6], [9.0, 10.0], [11.0, 10.6], [12.3, 10.9], [13.4, 10.6], [14.4, 9.6], [15.6, 8.6], [17.5, 7.9], [19.2, 7.5], [20.6, 7.2]], year: 1932 },
    { name: 'Blue line', color: '#1f6fd1', pts: [[10.9, 3.4], [10.9, 4.6], [11.5, 6.0], [12.4, 7.4], [12.6, 8.8], [12.5, 10.2], [12.6, 11.6], [12.75, 12.15]], year: 1951 },
    { name: 'Green line', color: '#1e9a54', pts: [[6.0, 6.2], [7.8, 7.0], [9.6, 8.0], [11.0, 8.6], [12.6, 8.8], [14.2, 8.4], [15.8, 7.0], [16.8, 5.6]], year: 1978 },
    { name: 'Airport line', color: '#e6a019', pts: [[11.65, 9.35], [12.5, 10.2], [13.6, 10.05], [14.3, 10.45], [15.5, 10.85], [16.9, 10.65], [18.2, 10.0], [19.4, 9.45], [20.5, 9.85], [21.2, 10.6]], year: 1996 },
  ];
  C.metro = METRO.map((m) => { const line = spline(km(m.pts), 40), cum = cumLen(line), L = cum[cum.length - 1], n = Math.max(2, Math.round(L / 950)); const stations = []; for (let i = 0; i <= n; i++) stations.push(atLen(line, cum, (L * i) / n).p); return { ...m, line, stations }; });
  C.maglev = { line: spline(km([[11.65, 9.35], [13.0, 10.4], [14.6, 11.2], [16.2, 11.7], [17.8, 11.9], [19.6, 11.4], [20.9, 10.9]]), 40), year: 2048, name: 'Maglev' };

  // Reach: its own grid, towers and megablocks (2041 on)
  C.reachRoads = []; C.reachBld = [];
  { const c = C.reach.c, ang = C.reach.ang, u = [Math.cos(ang), Math.sin(ang)], v = perp(u), poly = C.reach.poly;
    const inR = (p) => pointInPoly(p, poly);
    for (let a = -1300; a <= 1300; a += 210) { const line = []; for (let b = -700; b <= 700; b += 20) { const p = add(add(c, mul(u, a)), mul(v, b)); if (inR(p)) line.push(p); } if (line.length > 3) C.reachRoads.push({ line, cls: a % 630 === 0 ? 'arterial' : 'local', w: a % 630 === 0 ? 24 : 12, year: 2044 }); }
    for (let b = -600; b <= 600; b += 170) { const line = []; for (let a = -1300; a <= 1300; a += 20) { const p = add(add(c, mul(u, a)), mul(v, b)); if (inR(p)) line.push(p); } if (line.length > 3) C.reachRoads.push({ line, cls: b === -90 || b === 250 ? 'arterial' : 'local', w: 14, year: 2044 }); }
    for (let a = -1300 + 105; a < 1300; a += 210) for (let b = -600 + 85; b < 600; b += 170) {
      const p = add(add(c, mul(u, a)), mul(v, b)); if (!inR(p) || !inR(add(p, mul(u, 90))) || !inR(add(p, mul(u, -90)))) continue;
      const hsh = hash2(a, b, 31);
      if (hsh < 0.18) { C.reachBld.push({ c: p, u, a: 70, b: 55, k: 'park', h: 0, y0: 2046, y1: 9999 }); continue; }
      if (hsh < 0.42) { C.reachBld.push({ c: p, u, a: 78, b: 62, k: 'mega', h: 60 + hash2(a, b, 32) * 60, y0: 2048 + Math.round(hash2(a, b, 33) * 20), y1: 9999, court: true }); continue; }
      const nT = 2 + Math.floor(hash2(a, b, 34) * 3);
      for (let t = 0; t < nT; t++) { const q = add(add(p, mul(u, (t - (nT - 1) / 2) * 52)), mul(v, (hash2(a + t, b, 35) - 0.5) * 50)); C.reachBld.push({ c: q, u, a: 17 + hash2(a, t, 36) * 8, b: 17 + hash2(b, t, 37) * 8, k: 'tower', h: 90 + Math.pow(hash2(a + t, b - t, 38), 2) * 420, y0: 2046 + Math.round(hash2(a, b + t, 39) * 30), y1: 9999, future: true }); }
    }
  }
  C.seaLevel2080 = 0.6;
  log('done: ' + BLD.length + ' buildings, ' + ROADS.length + ' roads');
  C.stats = { buildings: BLD.filter((b) => b.y0 <= NOW && b.y1 > NOW).length, roadsKm: Math.round(ROADS.reduce((s, r) => s + lengthOf(r.line), 0) / 1000), blocks: blocks.length };
  return C;
}
function truncate(pl, cum, s0, s1) { // the part of a polyline between two arc lengths
  const out = [atLen(pl, cum, s0).p]; for (let i = 0; i < pl.length; i++) if (cum[i] > s0 && cum[i] < s1) out.push(pl[i]); out.push(atLen(pl, cum, s1).p); return out;
}
function centroidOf(poly) { let x = 0, y = 0; for (const p of poly) { x += p[0]; y += p[1]; } return [x / poly.length, y / poly.length]; }
