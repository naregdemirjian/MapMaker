// Bringing in (the flat maps' later list, step 2): GeoJSON, DXF, SVG and PSD read into layers of shapes; what each
// layer becomes; where it lands; one undo step; the app's own files back in place within a metre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPsd, initializeCanvas } from 'ag-psd';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { createFlatPlan, addThings, flatOf, thingsOf, eachThing, type FlatSettings } from '../src/domain/flat.ts';
import { kindsOf, addKind } from '../src/domain/flat-kinds.ts';
import { mapGeoJSON } from '../src/domain/data-export.ts';
import { parsePath, parseXml, parseTransform, readSvg, decodeId } from '../src/domain/bring-svg.ts';
import { readDxf, bulged, plainText, through, BINARY_REFUSED } from '../src/domain/bring-dxf.ts';
import { readBrought, readGeoJSON, readWhere, withWhere, psdBrought, bringRows, rowShapes, guessRow, layerChoice, targetsFor, exactPlace, fitPlace, sizedPlace, trueSizePlace, acrossOf, bringPlan, bringIn, PACK_FROM, type Brought, type BringChoice, type PsdNode } from '../src/domain/flat-bring.ts';
import { sendLayers, sendSize, whereFile, psdOf, svgOf, drawSendLayer } from '../src/presentation/flat-send.ts';
import { SvgPen, withSvgPaths } from '../src/export/svg-pen.ts';

initializeCanvas(() => { throw new Error('no canvas in the tests'); }, (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4), colorSpace: 'srgb' }) as unknown as ImageData);

const near = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol;
const map = (o: { width?: number; height?: number } = {}) => {
  const w = new World(); cmd.seedProject(w, 'Bring');
  const id = createFlatPlan(w, { name: 'Lowtown', width: o.width ?? 6000, height: o.height ?? 3000 }).result;
  return { w, id, f: () => flatOf(w.get('map_space', id))! as FlatSettings };
};
/** Every row's first guess. */
const guesses = (b: Brought, f: FlatSettings, w: World) => { const rows = bringRows(b); return { rows, choices: new Map<string, BringChoice>(rows.map((r) => [r.key, guessRow(b, r, f, kindsOf(w))])) }; };

// ------------------------------------------------------------------------------------------------ SVG

test('SVG path data: every command, relative and absolute, curves and arcs to their ends, packed arc flags', () => {
  const [a] = parsePath('M10 10 L20 10 H30 V20 l-10 0 z');
  assert.deepEqual(a.pts, [10, 10, 20, 10, 30, 10, 30, 20, 20, 20]);
  assert.equal(a.closed, true);
  const [c] = parsePath('M0,0 C0,10 10,10 10,0 S20,-10 20,0');
  assert.deepEqual(c.pts.slice(-2), [20, 0]);
  assert.ok(near(c.pts[16], 5) && near(c.pts[17], 7.5), 'the curve\'s middle at its true place');
  // A half circle of radius 5, flags written without spaces: it passes through (5, -5) or (5, 5).
  const [arc] = parsePath('M0 0a5 5 0 0110 0');
  assert.deepEqual(arc.pts.slice(-2), [10, 0]);
  const mid = arc.pts.length / 2;
  assert.ok(Math.abs(Math.abs(arc.pts[mid % 2 ? mid - 1 : mid + 1]) - 5) < 0.2 || arc.pts.some((v, i) => i % 2 === 1 && Math.abs(Math.abs(v) - 5) < 0.05));
  const [q] = parsePath('M0 0 Q5 10 10 0 T20 0');
  assert.deepEqual(q.pts.slice(-2), [20, 0]);
  // Two shapes in one path; numbers run together.
  assert.equal(parsePath('M0 0L1-1.5.5.5ZM5 5h1v1z').length, 2);
});

test('SVG: the XML reader, transforms, Illustrator ids', () => {
  const x = parseXml('<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY a "b">]><svg><!-- c --><g id="a&amp;b"><text>Hi <tspan>there</tspan></text></g><![CDATA[x]]></svg>');
  assert.equal(x.kids[0].tag, 'svg');
  assert.equal(x.kids[0].kids[0].attrs.id, 'a&b');
  const m = parseTransform('translate(10 20) scale(2) rotate(90)');
  // (1, 0) turned 90° (to 0, 1), doubled, moved: (10, 22).
  assert.ok(near(m[0] * 1 + m[4], 10) && near(m[1] * 1 + m[5], 22));
  assert.equal(decodeId('Main_x5F_roads_1_'), 'Main roads');
  assert.equal(decodeId('Buildings'), 'Buildings');
});

test('SVG: Inkscape layers, lines and areas by their paint, text, pictures, holes, hidden layers', () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="200" height="100">
    <g inkscape:groupmode="layer" inkscape:label="Roads"><path d="M0 50 L200 50" stroke="#000" stroke-width="4" fill="none"/>
      <polyline points="0 0 10 10 20 0" stroke="red"/></g>
    <g inkscape:groupmode="layer" inkscape:label="Buildings" transform="translate(100 0)"><rect x="0" y="0" width="10" height="20" fill="#c00"/>
      <path d="M0 60 h40 v40 h-40 z M10 70 h10 v10 h-10 z" fill="#888" fill-rule="evenodd"/></g>
    <g inkscape:groupmode="layer" inkscape:label="Names"><text x="50" y="20" font-size="10" text-anchor="middle">Lowtown</text></g>
    <g inkscape:groupmode="layer" inkscape:label="Old" style="display:none"><circle cx="5" cy="5" r="2" fill="blue"/></g>
    <g inkscape:groupmode="layer" inkscape:label="Pictures"><image x="0" y="0" width="20" height="10" href="data:image/png;base64,AAAA"/><image href="photo.jpg" width="4" height="4"/></g>
  </svg>`;
  const b = readSvg(svg, 'town.svg');
  const by = (n: string) => b.layers.find((l) => l.name === n)!;
  assert.deepEqual(b.layers.map((l) => l.name), ['Roads', 'Buildings', 'Names', 'Old', 'Pictures']);
  assert.deepEqual(by('Roads').shapes.map((s) => s.type), ['line', 'line'], 'stroked, unfilled: lines (a polyline is a line though filled black)');
  // y turned up: the drawing's row 50 is y = -50.
  assert.deepEqual(by('Roads').shapes[0].pts, [0, -50, 200, -50]);
  assert.equal(by('Roads').shapes[0].width, 4);
  const bl = by('Buildings').shapes;
  assert.equal(bl.length, 2, 'the hole is left out');
  assert.deepEqual(bl[0].pts, [100, 0, 110, 0, 110, -20, 100, -20]);
  assert.ok(b.notes.some((n) => /1 holes/.test(n)));
  const t = by('Names').shapes[0];
  assert.equal(t.type, 'text'); assert.equal(t.name, 'Lowtown'); assert.equal(t.size, 10);
  assert.ok(near(t.pts[0], 50) && near(t.pts[1], -16.5));
  assert.equal(by('Old').hidden, true);
  assert.equal(by('Pictures').shapes.length, 1);
  assert.deepEqual(by('Pictures').shapes[0].pts, [10, -5]);
  assert.ok(b.notes.some((n) => /linked to files outside/.test(n)));
});

test('SVG: Illustrator\'s layers (top groups by id and data-name), class rules, nested transforms, use', () => {
  const svg = `<svg viewBox="0 0 100 100"><defs><style>.st0{fill:none;stroke:#000;stroke-width:2}.st1{fill:#3a3}</style><path id="p" d="M0 0 L10 0"/></defs>
    <g id="Main_x5F_roads"><path class="st0" d="M0 0 L50 0"/><use href="#p" x="5" y="5" class="st0"/></g>
    <g id="Woods" data-name="Woods and parks"><g transform="scale(2)"><polygon class="st1" points="0,0 10,0 10,10"/></g></g>
    <circle cx="1" cy="1" r="1" fill="red"/></svg>`;
  const b = readSvg(svg, 'drawn.svg');
  assert.deepEqual(b.layers.map((l) => l.name), ['Main roads', 'Woods and parks', 'drawn.svg']);
  assert.deepEqual(b.layers[0].shapes.map((s) => s.type), ['line', 'line']);
  assert.deepEqual(b.layers[0].shapes[1].pts, [5, -5, 15, -5]);
  assert.equal(b.layers[1].shapes[0].type, 'area');
  assert.deepEqual(b.layers[1].shapes[0].pts, [0, 0, 20, 0, 20, -20]);
});

// ------------------------------------------------------------------------------------------------ DXF

const dxf = (body: string, units = 6) => ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', String(units), '0', 'ENDSEC',
  '0', 'SECTION', '2', 'BLOCKS', '0', 'BLOCK', '8', '0', '2', 'TREE', '10', '0', '20', '0', '0', 'CIRCLE', '8', '0', '10', '0', '20', '0', '40', '1', '0', 'ENDBLK', '0', 'ENDSEC',
  '0', 'SECTION', '2', 'ENTITIES', body, '0', 'ENDSEC', '0', 'EOF', ''].join('\r\n');

test('DXF: lines, polylines with bulges, circles, arcs, text, blocks placed, splines; the unit; binary refused', () => {
  const body = [
    '0', 'LINE', '8', 'Roads', '10', '0', '20', '0', '11', '100', '21', '0',
    '0', 'LWPOLYLINE', '8', 'Buildings', '90', '4', '70', '1', '10', '10', '20', '10', '10', '20', '20', '10', '10', '20', '20', '20', '10', '10', '20', '20',
    '0', 'LWPOLYLINE', '8', 'Roads', '90', '2', '70', '0', '10', '0', '20', '0', '42', '1', '10', '10', '20', '0',
    '0', 'ARC', '8', 'Roads', '10', '0', '20', '0', '40', '10', '50', '0', '51', '90',
    '0', 'TEXT', '8', 'Names', '10', '0', '20', '50', '40', '5', '1', 'Mill %%d Lane', '72', '1', '11', '30', '21', '50',
    '0', 'MTEXT', '8', 'Names', '10', '0', '20', '80', '40', '4', '71', '5', '1', '{\\fArial|b1;Old}\\PTown',
    '0', 'INSERT', '8', 'Trees', '2', 'TREE', '10', '50', '20', '50', '41', '3', '42', '3',
    '0', 'POINT', '8', 'Wells', '10', '7', '20', '8',
    '0', 'SPLINE', '8', 'Streams', '70', '8', '71', '3', '72', '8', '73', '4', '40', '0', '40', '0', '40', '0', '40', '0', '40', '1', '40', '1', '40', '1', '40', '1',
    '10', '0', '20', '0', '10', '10', '20', '10', '10', '20', '20', '10', '10', '30', '20', '0',
    '0', 'DIMENSION', '8', 'Dims',
  ].join('\r\n');
  const b = readDxf(dxf(body), 'site.dxf');
  assert.equal(b.unitMetres, 1); assert.equal(b.unitName, 'metres');
  const by = (n: string) => b.layers.find((l) => l.name === n)!;
  assert.deepEqual(by('Roads').shapes.map((s) => s.type), ['line', 'line', 'line']);
  assert.deepEqual(by('Roads').shapes[0].pts, [0, 0, 100, 0]);
  // A bulge of 1: a half circle from (0, 0) to (10, 0), its middle 5 from the chord.
  const half = by('Roads').shapes[1].pts;
  assert.deepEqual(half.slice(-2), [10, 0]);
  assert.ok(half.some((v, i) => i % 2 === 1 && near(Math.abs(v), 5, 0.01)), 'the arc swings 5 out');
  assert.ok(near(Math.max(...by('Roads').shapes[2].pts.filter((_v, i) => i % 2 === 1)), 10, 1e-9), 'the arc reaches its radius');
  assert.equal(by('Buildings').shapes[0].type, 'area');
  assert.equal(by('Buildings').shapes[0].pts.length, 8);
  const [t1, t2] = by('Names').shapes;
  assert.equal(t1.name, 'Mill ° Lane'); assert.deepEqual(t1.pts, [30, 50]); assert.equal(t1.size, 5);
  assert.equal(t2.name, 'Old Town'); assert.deepEqual(t2.pts, [0, 80]);
  // The block's circle on the layer of the INSERT, three times as large, at its place.
  const tree = by('Trees').shapes[0];
  assert.equal(tree.type, 'area');
  assert.ok(near(Math.max(...tree.pts.filter((_v, i) => i % 2 === 0)), 53, 1e-9));
  assert.deepEqual(by('Wells').shapes[0], { type: 'point', pts: [7, 8] });
  const sp = by('Streams').shapes[0].pts;
  assert.deepEqual([sp[0], sp[1]], [0, 0]); assert.deepEqual(sp.slice(-2), [30, 0]);
  assert.ok(b.notes.some((n) => /dimension left out/.test(n)));
  // Feet: its unit read; binary: refused in plain words.
  assert.equal(readDxf(dxf('', 2), 'ft.dxf').unitMetres, 0.3048);
  const bin = new Uint8Array([...new TextEncoder().encode('AutoCAD Binary DXF\r\n'), 0x1a, 0]);
  assert.throws(() => readBrought('cad.dxf', bin), { message: BINARY_REFUSED });
  assert.throws(() => readBrought('notes.txt', new Uint8Array()), /GeoJSON, DXF, SVG and PSD/);
});

test('DXF helpers: bulges both ways, text codes, a curve through fit points', () => {
  const ccw = bulged([{ x: 0, y: 0, b: 1 }, { x: 10, y: 0, b: 0 }], false), cw = bulged([{ x: 0, y: 0, b: -1 }, { x: 10, y: 0, b: 0 }], false);
  assert.ok(ccw.some((v, i) => i % 2 === 1 && v < -4.9), 'a positive bulge turns anticlockwise: below the chord going east');
  assert.ok(cw.some((v, i) => i % 2 === 1 && v > 4.9));
  assert.equal(plainText('\\A1;{\\C1;Red} \\U+00E9t\\P%%c 5'), 'Red ét Ø 5');
  // A spline by its fit points only: a smooth curve through each of them.
  const c = through([0, 0, 10, 10, 20, 0]);
  assert.deepEqual([c[0], c[1], c[24], c[25], c.at(-2), c.at(-1)], [0, 0, 10, 10, 20, 0]);
  assert.equal(c.length, 2 * 25);
});

// ------------------------------------------------------------------------------------------------ GeoJSON

test('GeoJSON in degrees: true metres round its middle; OpenStreetMap\'s tags become kinds; names from points', () => {
  const fc = { type: 'FeatureCollection', features: [
    { type: 'Feature', properties: { highway: 'residential', name: 'Mill Lane' }, geometry: { type: 'LineString', coordinates: [[0, 51], [0.01, 51]] } },
    { type: 'Feature', properties: { highway: 'primary' }, geometry: { type: 'LineString', coordinates: [[0, 51.001], [0.01, 51.001]] } },
    { type: 'Feature', properties: { building: 'yes' }, geometry: { type: 'Polygon', coordinates: [[[0, 51], [0.0002, 51], [0.0002, 51.0002], [0, 51]], [[0.00005, 51.00005], [0.0001, 51.00005], [0.0001, 51.0001], [0.00005, 51.00005]]] } },
    { type: 'Feature', properties: { natural: 'water' }, geometry: { type: 'MultiPolygon', coordinates: [[[[0.005, 51], [0.006, 51], [0.006, 51.001], [0.005, 51]]]] } },
    { type: 'Feature', properties: { place: 'town', name: 'Lowtown' }, geometry: { type: 'Point', coordinates: [0.005, 51.0005] } },
    { type: 'Feature', properties: { amenity: 'bench' }, geometry: { type: 'Point', coordinates: [0.004, 51.0005] } },
  ] };
  const b = readGeoJSON(JSON.stringify(fc), 'osm.geojson');
  assert.equal(b.frame, 'metres');
  const lane = b.layers.find((l) => l.name === 'highway: residential')!.shapes[0];
  assert.equal(lane.name, 'Mill Lane');
  // 0.01° of longitude at 51° is 699.8 m.
  assert.ok(near(lane.pts[2] - lane.pts[0], 699.8, 0.5), String(lane.pts[2] - lane.pts[0]));
  assert.ok(b.notes.some((n) => /1 holes/.test(n)));
  const { w, f } = map();
  const { rows, choices } = guesses(b, f(), w);
  const as = (src: string) => choices.get(rows.find((r) => r.source === src)!.key)!.as;
  assert.equal(as('highway: residential'), 'road:street');
  assert.equal(as('highway: primary'), 'road:main');
  assert.equal(as('building'), 'building:house');
  assert.equal(as('natural: water'), 'lake');
  assert.equal(as('place: town'), 'name:town');
  assert.equal(as('amenity: bench'), 'symbol:marker');
  // True size known; fitted to the view at first.
  const p = fitPlace(b, [-1000, -500, 1000, 500]);
  assert.ok(near(acrossOf(b, p), 1600, 1e-6), 'four fifths of the view across');
  assert.ok(near(trueSizePlace(b, p)!.k, 1));
  assert.ok(near(acrossOf(b, sizedPlace(b, p, 250)), 250, 1e-9));
});

test('what a layer becomes: the user\'s kinds by name, the group\'s layer by its name, the rest on a new layer', () => {
  const { w, f } = map();
  const cobbled = addKind(w, 'road', 'Cobbled lane').result;
  const b: Brought = { format: 'dxf', file: 'a.dxf', frame: 'units', notes: [], layers: [
    { name: 'Cobbled lane', shapes: [{ type: 'line', pts: [0, 0, 1, 0] }] },
    { name: 'Roads', shapes: [{ type: 'line', pts: [0, 0, 1, 0] }] },
    { name: 'Survey', shapes: [{ type: 'line', pts: [0, 0, 1, 0] }, { type: 'area', pts: [0, 0, 1, 0, 1, 1] }, { type: 'text', pts: [0, 0], name: 'A' }] },
    { name: 'Defpoints', shapes: [{ type: 'point', pts: [0, 0] }] },
  ] };
  const { rows, choices } = guesses(b, f(), w);
  const of = (src: string, type = 'line') => choices.get(rows.find((r) => r.source === src && r.type === type)!.key)!;
  assert.equal(of('Cobbled lane').as, `road:${cobbled}`);
  assert.equal(of('Cobbled lane').layer, 'new');
  const roadsLayer = f().layers.find((l) => l.group === 'roads')!.id;
  assert.deepEqual([of('Roads').as, of('Roads').layer], ['road:road', roadsLayer]);
  assert.deepEqual([of('Survey').as, of('Survey').layer, of('Survey').name], ['road:road', 'new', 'Survey']);
  assert.equal(of('Survey', 'area').as, 'area:built');
  assert.equal(of('Survey', 'text').as, 'name:label');
  assert.equal(of('Defpoints', 'point').as, 'leave');
  // A layer of that name in the target's group is used.
  assert.equal(layerChoice(f(), 'name:label', 'Place names').layer, f().layers.find((l) => l.group === 'names')!.id);
  // What a line can become: lines and rivers; an area: land, lakes, buildings, outlines.
  const ids = targetsFor('area', kindsOf(w), false).map((t) => t.id);
  assert.ok(ids.includes('lake') && ids.includes('area:wood') && ids.includes('building:house') && ids.includes(`road:${cobbled}`) && ids.at(-1) === 'leave');
});

test('brought in: placed, on new layers, one undo step; many buildings kept by the square kilometre', () => {
  const { w, id, f } = map();
  const b: Brought = { format: 'dxf', file: 'a.dxf', frame: 'units', unitMetres: 1, notes: [], layers: [
    { name: 'Survey', shapes: [{ type: 'line', pts: [0, 0, 10, 0, 10, 0, 20, 5] }, { type: 'line', pts: [0, 0, 10, 0, 20, 5] }, { type: 'text', pts: [5, 5], name: 'Ford', size: 2 }, { type: 'text', pts: [5, 5], name: '' }] },
  ] };
  const { rows, choices } = guesses(b, f(), w);
  const p = { k: 2, ox: 100, oy: -50 };
  const plan = bringPlan(b, rows, choices, p, f(), kindsOf(w));
  assert.equal(plan.things.length, 2);
  assert.equal(plan.skipped, 2, 'a text with no words makes no name; a line drawn twice alike is one');
  const road = plan.things.find((t) => t.kind === 'road')!;
  assert.deepEqual(road.geom, [100, -50, 120, -50, 140, -40], 'the repeated point dropped');
  assert.deepEqual(road.props, { cls: 'road', straight: true });
  assert.equal(plan.things.find((t) => t.kind === 'name')!.props!.size, 4);
  const before = thingsOf(w, id).length, layersBefore = f().layers.length;
  const r = bringIn(w, id, plan, 'Bring in a.dxf');
  assert.equal(thingsOf(w, id).length, before + 2);
  assert.equal(f().layers.length, layersBefore + 2, 'a new layer for the lines, one for the names');
  assert.ok(f().layers.some((l) => l.group === 'roads' && l.name === 'Survey'));
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(thingsOf(w, id).length, before, 'one undo takes it all back');
  assert.equal(f().layers.length, layersBefore);
  // Thousands of buildings: kept by the square kilometre, the same things.
  const many: Brought = { format: 'geojson', file: 'b.geojson', frame: 'metres', notes: [], layers: [{ name: 'building', shapes: Array.from({ length: PACK_FROM + 10 }, (_v, i) => ({ type: 'area' as const, pts: [i * 3, 0, i * 3 + 2, 0, i * 3 + 2, 2] })) }] };
  const g = guesses(many, f(), w);
  bringIn(w, id, bringPlan(many, g.rows, g.choices, { k: 1, ox: -3000, oy: 0 }, f(), kindsOf(w)), 'Bring in b');
  assert.equal(w.rows('flat_thing').length, before);
  let n = 0; eachThing(w, id, (t) => { if (t.kind === 'building') n++; });
  assert.equal(n, PACK_FROM + 10);
});

// ------------------------------------------------------------------------------------------------ the app's own files

test('our own GeoJSON comes back in place, kinds and settings kept; what is still on the map left out at first', () => {
  const { w, id, f } = map();
  addThings(w, id, [
    { kind: 'road', name: 'High Street', props: { cls: 'street', width: 7 }, geom: [-500.25, 10, 0, 30.5, 400, 12] },
    { kind: 'building', props: { cls: 'church' }, geom: [10, 10, 30, 10, 30, 40, 10, 40] },
    { kind: 'name', name: 'Lowtown', props: { nk: 'town', size: 80 }, geom: [0, 200] },
    { kind: 'symbol', props: { sym: 'castle', size: 30 }, geom: [-100, -100] },
  ]);
  const gj = JSON.stringify(mapGeoJSON(w, new Engine(w), id, { day: 0, ms: 0 } as never));
  const b = readBrought('Lowtown.geojson', new TextEncoder().encode(gj));
  assert.equal(b.frame, 'plan'); assert.equal(b.ownMap, 'Lowtown');
  assert.deepEqual(exactPlace(b), { k: 1, ox: 0, oy: 0 });
  // On the same map: everything is there already, so left out at first.
  const here = new Set(thingsOf(w, id).map((t) => t.id));
  const rows = bringRows(b, (x) => here.has(x));
  assert.ok(rows.every((r) => r.fromMap) && rows.every((r) => guessRow(b, r, f(), kindsOf(w)).as === 'leave'));
  // Into another map: back as they were, to the centimetre.
  const other = createFlatPlan(w, { name: 'Copy', width: 6000, height: 3000 }).result;
  const f2 = flatOf(w.get('map_space', other))!;
  const rows2 = bringRows(b);
  const ch = new Map(rows2.map((r) => [r.key, guessRow(b, r, f2, kindsOf(w))]));
  assert.ok([...ch.values()].every((c) => c.as === 'same'));
  bringIn(w, other, bringPlan(b, rows2, ch, exactPlace(b)!, f2, kindsOf(w)), 'Bring in');
  const was = thingsOf(w, id), now = thingsOf(w, other);
  assert.equal(now.length, was.length);
  for (const t of was) {
    const u = now.find((x) => x.kind === t.kind && x.name === t.name)!;
    assert.ok(u, t.kind);
    assert.deepEqual(u.props, t.props, `${t.kind}'s settings kept`);
    assert.ok(u.geom.length === t.geom.length && u.geom.every((v, i) => near(v, t.geom[i], 0.01)), `${t.kind} in place`);
  }
  // Its layers by name: the map's own where they are named alike.
  const lf = flatOf(w.get('map_space', other))!;
  assert.equal(lf.layers.length, f2.layers.length, 'no new layer: each name found');
});

test('our own PSD and its where-file: layers back as pictures in place; what was sent left out at first', () => {
  const { w, id } = map();
  addThings(w, id, [{ kind: 'road', props: { cls: 'street' }, geom: [-500, 0, 500, 0] }]);
  const [W, H] = sendSize(flatOf(w.get('map_space', id))!, 600);
  const px = (x0: number, y0: number, x1: number, y1: number) => { const d = new Uint8ClampedArray(W * H * 4); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d[(y * W + x) * 4 + 3] = 255; return d; };
  // A layer sent, and one painted in Photoshop afterwards: pixels 100 to 160 across, 50 to 80 down.
  const bytes = psdOf(W, H, [{ group: 'Roads', name: 'Roads and streets', blend: 'normal', hidden: false, data: px(0, 140, W, 160) }, { group: 'Painted', name: 'Fields', blend: 'multiply', hidden: false, data: px(100, 50, 160, 80) }], new Uint8ClampedArray(W * H * 4));
  const psd = readPsd(bytes, { useImageData: true, skipCompositeImageData: true, skipThumbnail: true }) as { width: number; height: number; children?: PsdNode[] };
  const where = readWhere(whereFile(w, id, W, H, [{ group: 'Roads', name: 'Roads and streets', blend: 'normal', hidden: false }], 'photoshop'))!;
  assert.ok(where && where.mpp === 10, String(where?.mpp));
  const b = withWhere(psdBrought(psd, 'Lowtown.psd'), where);
  assert.deepEqual(b.layers.map((l) => l.name), ['Roads › Roads and streets', 'Painted › Fields']);
  const rows = bringRows(b);
  const f = flatOf(w.get('map_space', id))!;
  const ch = new Map(rows.map((r) => [r.key, guessRow(b, r, f, kindsOf(w))]));
  assert.deepEqual(rows.map((r) => ch.get(r.key)!.as), ['leave', 'picture']);
  for (const s of b.layers.flatMap((l) => l.shapes)) s.pic!.file = 'fields.png';
  const plan = bringPlan(b, rows, ch, exactPlace(b)!, f, kindsOf(w));
  assert.equal(plan.things.length, 1);
  const t = plan.things[0];
  // Pixel 100 is 1,000 m from the left edge (-3,000): the picture's middle at x = -3000 + 130 × 10, y = 1500 - 65 × 10.
  assert.ok(near(t.geom[0], -1700, 1) && near(t.geom[1], 850, 1), JSON.stringify(t.geom));
  assert.ok(near(Number(t.props!.w), 600, 1) && near(Number(t.props!.h), 300, 1));
  assert.equal(t.props!.blend, 'multiply');
  assert.equal(plan.layers[0].name, 'Fields');
});

test('our own SVG and its where-file: roads and buildings back within a metre', () => {
  const { w, id } = map();
  addThings(w, id, [
    { kind: 'road', props: { cls: 'main', straight: true }, geom: [-1200, -300, 0, 100, 900, 250] },
    { kind: 'building', props: { cls: 'house' }, geom: [100, 100, 140, 100, 140, 130, 100, 130] },
  ]);
  const [W, H] = sendSize(flatOf(w.get('map_space', id))!, 2000);
  const job = { world: w, engine: new Engine(w), spaceId: id, time: { day: 0, ms: 0 } as never, width: W, height: H };
  const layers = sendLayers(w, id).filter((l) => l.group === 'Roads' || l.group === 'Buildings');
  const out = layers.map((l, i) => { const pen = new SvgPen(W, H, `l${i}`); withSvgPaths(() => drawSendLayer(pen.asContext(), l, job)); return { ...l, defs: pen.defs(), body: pen.body() }; });
  const svg = svgOf(W, H, 'Lowtown', out);
  const where = readWhere(whereFile(w, id, W, H, out, 'drawing'))!;
  const b = withWhere(readBrought('Lowtown.svg', new TextEncoder().encode(svg)), where);
  assert.equal(b.ownMap, 'Lowtown');
  const rows = bringRows(b);
  assert.ok(rows.every((r) => r.fromMap), 'every layer was sent');
  const f = flatOf(w.get('map_space', id))!;
  const ch = new Map(rows.map((r) => [r.key, r.type === 'line' ? { as: 'road:main', layer: 'new', name: 'Back' } : { as: 'building:house', layer: 'new', name: 'Back' }]));
  const plan = bringPlan(b, rows, ch, exactPlace(b)!, f, kindsOf(w));
  const road = plan.things.find((t) => t.kind === 'road')!, house = plan.things.find((t) => t.kind === 'building')!;
  assert.ok(road && house, plan.things.map((t) => t.kind).join());
  // Every point of the road that came back lies within a metre of the road sent, and its ends at its ends.
  const sent = [-1200, -300, 0, 100, 900, 250];
  const dist = (x: number, y: number) => { let d = Infinity; for (let i = 0; i + 2 < sent.length; i += 2) { const ax = sent[i], ay = sent[i + 1], dx = sent[i + 2] - ax, dy = sent[i + 3] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy)); } return d; };
  for (let i = 0; i < road.geom.length; i += 2) assert.ok(dist(road.geom[i], road.geom[i + 1]) < 1, `point ${i / 2} is ${dist(road.geom[i], road.geom[i + 1])} m off`);
  const ends = [Math.hypot(road.geom[0] - -1200, road.geom[1] - -300), Math.hypot(road.geom.at(-2)! - 900, road.geom.at(-1)! - 250)].sort((a, c) => a - c);
  assert.ok(ends[1] < 1 || Math.hypot(road.geom[0] - 900, road.geom[1] - 250) < 1, `ends ${ends}`);
  const xs = house.geom.filter((_v, i) => i % 2 === 0), ys = house.geom.filter((_v, i) => i % 2 === 1);
  assert.ok(near(Math.min(...xs), 100, 1) && near(Math.max(...xs), 140, 1) && near(Math.min(...ys), 100, 1) && near(Math.max(...ys), 130, 1), JSON.stringify(house.geom));
  void rowShapes;
});
