// Star lists in spreadsheets: reading CSV, pasted cells and Excel files, guessing what each column
// holds, turning catalogue positions (right ascension and declination, galactic angles, parallax)
// into places on the map, the rows that cannot be read, and saving a map's stars so they read back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseDelimited, guessSettings, readStars, readTableFile, readXlsx, num, angleIn, classFrom, missingColumns, starListCSV, equatorialToGalactic,
  LY_PER_PARSEC, type ImportSettings, type Table,
} from '../src/world-model/star-list.ts';
import { DEFAULT_FRAME, frameGalacticToMap, type StarMapFrame } from '../src/world-model/star-frame.ts';
import { starScene, catalogueDistance, type StarFile } from '../src/world-model/stars.ts';
import { starMapSettings } from '../src/world-model/star-map.ts';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = JSON.parse(readFileSync(join(root, 'data', 'stars', 'hyg-100ly.json'), 'utf8')) as StarFile;
const hyg = (name: string) => { const s = file.stars.find((x) => x[1] === name); assert.ok(s, name); return s; };
const near = (got: number, want: number, slack: number, what: string) => assert.ok(Math.abs(got - want) <= slack, `${what}: ${got} is not within ${slack} of ${want}`);

function setup() {
  const world = new World();
  cmd.seedProject(world, 'Lists');
  return world;
}

test('delimited text: commas, semicolons or tabs, quoted cells, a byte-order mark, Windows line ends and blank rows', () => {
  assert.deepEqual(parseDelimited('﻿Name,X,Y\r\n"Haven, the first",1.5,-2\r\n\r\n"Say ""hi""",3,4\r\n'), [['Name', 'X', 'Y'], ['Haven, the first', '1.5', '-2'], ['Say "hi"', '3', '4']]);
  assert.deepEqual(parseDelimited('Name;X;Y\nVega;1,5;2,25\n'), [['Name', 'X', 'Y'], ['Vega', '1,5', '2,25']], 'semicolons, as European spreadsheets write');
  assert.deepEqual(parseDelimited('Name\tX\tY\nA star, with a comma\t1\t2'), [['Name', 'X', 'Y'], ['A star, with a comma', '1', '2']], 'cells pasted from a spreadsheet are split at tabs');
  assert.deepEqual(parseDelimited('"Two\nlines",1\n'), [['Two\nlines', '1']], 'a quoted cell may run over lines');
  assert.deepEqual(parseDelimited('  \n\n'), []);
});

test('numbers and angles are read the ways people write them', () => {
  assert.deepEqual([num('1.5'), num('1,5'), num('−3.2'), num(' 4 '), num('1e3'), num('abc'), num(''), num('1,234,5')], [1.5, 1.5, -3.2, 4, 1000, null, null, null]);
  const ra = angleIn('14h 29m 43s', false)!;
  assert.ok(ra.hours && Math.abs(ra.value - (14 + 29 / 60 + 43 / 3600)) < 1e-9, 'written with h, it is hours');
  const dec = angleIn('-62° 40′ 46″', false)!;
  assert.ok(!dec.hours && Math.abs(dec.value + (62 + 40 / 60 + 46 / 3600)) < 1e-9, 'degrees, minutes and seconds, with the sign on the whole');
  assert.ok(Math.abs(angleIn('14:29:43', true)!.value - 14.4952778) < 1e-6);
  assert.ok(Math.abs(angleIn('−16 42 58.02', false)!.value + 16.71611667) < 1e-6);
  assert.deepEqual(angleIn('217.5', false), { value: 217.5, hours: false });
  assert.equal(angleIn('north', false), null);
});

test('a star\'s class comes from a type word or a spectral type', () => {
  const cases: Array<[string, string | null]> = [
    ['G', 'G'], ['m', 'M'], ['M4.5Ve', 'M'], ['K0V', 'K'], ['sdM4', 'M'], ['DA2', 'W'], ['WD', 'W'], ['A0m...', 'A'], ['red dwarf', 'M'],
    ['White dwarf', 'W'], ['brown dwarf', 'L'], ['T dwarf', 'T'], ['Y0', 'T'], ['yellow-white', 'F'], ['Sun-like', 'G'], ['Dwarf', null], ['', null], ['?', '?'],
  ];
  for (const [text, want] of cases) assert.equal(classFrom(text), want, text);
});

test('what each column holds is guessed from the headings, and from the values when there are none', () => {
  const map = guessSettings(parseDelimited('Star name,X (ly),Y (ly),Z (ly),Class,Faction,Notes\nHaven,1,2,3,G,League,'));
  assert.deepEqual([map.header, map.columns, map.position, map.unit], [true, ['name', 'x', 'y', 'height', 'type', 'ignore', 'notes'], 'map', 'ly'], 'a z beside x and y on a map is a height');
  const gal = guessSettings(parseDelimited('Name,Galactic X (pc),Galactic Y (pc),Galactic Z (pc)\nA,1,2,3'));
  assert.deepEqual([gal.position, gal.unit, gal.columns], ['galactic', 'pc', ['name', 'x', 'y', 'z']]);
  const eq = guessSettings(parseDelimited('Name,RA,Dec,Dist (ly),Vmag,Spectral type,Sector\nSirius,6.7525,-16.7161,8.6,-1.46,A1V,Core'));
  assert.deepEqual([eq.position, eq.raUnit, eq.columns], ['equatorial', 'hours', ['name', 'ra', 'dec', 'distance', 'appmag', 'spectrum', 'group']], 'a right ascension under 24 everywhere is in hours');
  assert.equal(guessSettings(parseDelimited('Name,RA (deg),Dec,Plx\nA,101.28,-16.7,379.2')).raUnit, 'degrees');
  assert.equal(guessSettings(parseDelimited('Name,RAh,Dec,Plx\nA,6.75,-16.7,379.2')).raUnit, 'hours');
  const ang = guessSettings(parseDelimited('Name,l,b,Distance\nA,10,5,20'));
  assert.equal(ang.position, 'galacticAngles');
  const bare = guessSettings(parseDelimited('Haven,1,2,3\nAnvil,4,5,6'));
  assert.deepEqual([bare.header, bare.columns, bare.position], [false, ['name', 'x', 'y', 'height'], 'map'], 'with no headings: name, x, y and a height');
  assert.deepEqual(guessSettings(parseDelimited('1,2\n3,4')).columns, ['x', 'y']);
  // Each role once: a second column headed "Name" is left out rather than overwriting the first.
  assert.deepEqual(guessSettings(parseDelimited('Name,Name,X,Y\nA,B,1,2')).columns, ['name', 'ignore', 'x', 'y']);
  assert.deepEqual(missingColumns({ ...bare, columns: ['name', 'x', 'ignore', 'height'] }), ['Y']);
  assert.deepEqual(missingColumns({ ...eq, columns: ['name', 'ra', 'dec', 'ignore', 'appmag', 'spectrum', 'group'] }), ['Distance or parallax']);
});

test('stars on the map: positions, heights, types, brightness, rank, visibility, groups and notes', () => {
  const table = parseDelimited([
    'Name,Catalogue name,X,Y,Height,Type,Absolute magnitude,Rank,Hidden,Groups,Notes,System',
    'Haven,HD 1,1.5,-2,0.25,G2V,4.8,Capital,no,League; Core,The first world,Haven',
    'Anvil,,3,4,,red dwarf,,major,yes,League,,Haven',
    'Gloom,,abc,4,,,,,,,,',
    ',GJ 9,5,5,1,K,,,,,,',
  ].join('\n'));
  const s = guessSettings(table);
  const { stars, problems } = readStars(table, s, DEFAULT_FRAME);
  assert.deepEqual(problems.map((p) => p.text), ['Row 4 (Gloom): no position']);
  const [haven, anvil, gj] = stars;
  assert.deepEqual([haven.seed.x, haven.seed.y, haven.seed.z, haven.seed.cls, haven.seed.spectrum, haven.seed.abs_mag, haven.seed.rank, haven.seed.visibility, haven.seed.notes, haven.seed.designation],
    [1.5, -2, 0.25, 'G', 'G2V', 4.8, 2, 0, 'The first world', 'HD 1']);
  assert.deepEqual(haven.groups, ['League', 'Core']);
  assert.deepEqual([anvil.seed.cls, anvil.seed.abs_mag, anvil.seed.rank, anvil.seed.visibility, anvil.seed.z], ['M', undefined, 1, 2, 0], 'a "Hidden" column says yes for a hidden star');
  assert.equal(haven.seed.system, anvil.seed.system, 'stars naming the same system are tied together');
  assert.ok(haven.seed.system!.length > 0);
  assert.deepEqual([gj.seed.name, gj.seed.designation, gj.row], ['GJ 9', '', 5], 'a star with no name takes its catalogue name');
  // Parsecs are turned into light-years.
  const pc = readStars(table, { ...s, unit: 'pc' }, DEFAULT_FRAME).stars[0];
  near(pc.seed.x, 1.5 * LY_PER_PARSEC, 1e-4, 'x in parsecs');
  // A list that does not say where its stars are reads nothing, and says what is missing.
  assert.deepEqual(readStars(table, { ...s, columns: s.columns.map((c) => (c === 'y' ? 'ignore' : c)) }, DEFAULT_FRAME).problems.map((p) => p.text), ['Say which column holds: Y.']);
});

test('catalogue positions (right ascension, declination and distance) land where the bundled catalogue puts the same stars', () => {
  // J2000 positions as star catalogues give them, with the distances the bundled catalogue uses.
  const rows: Array<[string, string, string]> = [
    ['Sirius', '06h 45m 08.917s', '-16° 42′ 58.02″'],
    ['Proxima Centauri', '14 29 42.95', '-62 40 46.16'],
    ['Vega', '18h 36m 56.34s', '+38° 47′ 01.3″'],
    ['Altair', '19:50:46.999', '+08:52:05.96'],
  ];
  const table: Table = [['Name', 'RA', 'Dec', 'Distance (ly)'], ...rows.map(([n, ra, dec]) => [n, ra, dec, catalogueDistance(hyg(n)).toFixed(4)])];
  const s = guessSettings(table);
  assert.equal(s.position, 'equatorial');
  const { stars, problems } = readStars(table, s, DEFAULT_FRAME);
  assert.deepEqual(problems, []);
  for (const st of stars) {
    const h = hyg(st.seed.name!);
    const want = frameGalacticToMap(DEFAULT_FRAME, [h[2], h[3], h[4]]);
    const off = Math.hypot(st.seed.x - want[0], st.seed.y - want[1], (st.seed.z ?? 0) - want[2]);
    assert.ok(off < 0.002, `${st.seed.name} is ${off.toFixed(5)} light-years from where the catalogue has it`);
  }
  // A parallax instead of a distance; right ascension in degrees.
  const plx = readStars([['Name', 'RA (deg)', 'Dec', 'Parallax'], ['Sirius', '101.2871553', '-16.7161116', String(1000 / (catalogueDistance(hyg('Sirius')) / LY_PER_PARSEC))]], guessSettings([['Name', 'RA (deg)', 'Dec', 'Parallax'], ['Sirius', '101.2871553', '-16.7161116', '379']]), DEFAULT_FRAME).stars[0];
  const sirius = hyg('Sirius'), want = frameGalacticToMap(DEFAULT_FRAME, [sirius[2], sirius[3], sirius[4]]);
  assert.ok(Math.hypot(plx.seed.x - want[0], plx.seed.y - want[1]) < 0.002, 'parallax in milliarcseconds gives the distance');
  // How bright a star looks and how far it is give how bright it is.
  const mag = readStars([['Name', 'RA', 'Dec', 'Dist (pc)', 'Vmag'], ['Sirius', '6.7525', '-16.716', '2.637', '-1.46']], guessSettings([['Name', 'RA', 'Dec', 'Dist (pc)', 'Vmag'], ['Sirius', '6.7525', '-16.716', '2.637', '-1.46']]), DEFAULT_FRAME).stars[0];
  near(mag.seed.abs_mag!, 1.43, 0.01, 'absolute magnitude from apparent magnitude and distance');
  // Through a map's frame: centred on Sirius, Sirius is at the middle.
  const frame: StarMapFrame = { centre: [sirius[2], sirius[3], sirius[4]], axes: DEFAULT_FRAME.axes };
  const centred = readStars(table, s, frame).stars.find((x) => x.seed.name === 'Sirius')!;
  assert.ok(Math.hypot(centred.seed.x, centred.seed.y, centred.seed.z ?? 0) < 0.002);
});

test('galactic angles and galactic coordinates are read too', () => {
  const g = equatorialToGalactic(266.40499, -29.00781, 1000);
  assert.ok(g[0] > 999 && Math.abs(g[1]) < 2 && Math.abs(g[2]) < 2, 'the galactic centre is straight along galactic x');
  const t: Table = [['Name', 'GLON', 'GLAT', 'Distance'], ['Ahead', '0', '0', '10'], ['Left', '90', '0', '10'], ['Up', '0', '90', '10']];
  const { stars } = readStars(t, guessSettings(t), DEFAULT_FRAME);
  // On a new map the galactic centre is at the top, and galactic longitude 90° is to the left.
  assert.deepEqual(stars.map((x) => [x.seed.x, x.seed.y, x.seed.z]), [[0, 10, 0], [-10, 0, 0], [0, 0, 10]]);
  const xyz: Table = [['Name', 'Galactic X', 'Galactic Y', 'Galactic Z'], ['A', '10', '0', '0']];
  assert.deepEqual(readStars(xyz, guessSettings(xyz), DEFAULT_FRAME).stars.map((x) => [x.seed.x, x.seed.y, x.seed.z]), [[0, 10, 0]]);
});

/** A minimal Excel workbook: the parts readXlsx needs, packed as Excel does (deflated). */
async function workbook(rows: string[][], options: { stored?: boolean } = {}): Promise<Uint8Array> {
  const shared: string[] = [];
  const sheetRows = rows.map((r, i) => `<row r="${i + 1}">${r.map((v, j) => {
    const ref = `${String.fromCharCode(65 + j)}${i + 1}`;
    if (v === '') return '';
    if (/^-?\d+(\.\d+)?$/.test(v)) return `<c r="${ref}"><v>${v}</v></c>`;
    if (j === 3) return `<c r="${ref}" t="inlineStr"><is><t>${v.replace(/&/g, '&amp;')}</t></is></c>`;
    shared.push(v);
    return `<c r="${ref}" t="s"><v>${shared.length - 1}</v></c>`;
  }).join('')}</row>`).join('');
  const parts: Array<[string, string]> = [
    ['[Content_Types].xml', '<?xml version="1.0"?><Types/>'],
    ['xl/workbook.xml', '<?xml version="1.0"?><workbook><sheets><sheet name="Stars" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0"?><Relationships><Relationship Id="rId1" Type="worksheet" Target="worksheets/sheet1.xml"/></Relationships>'],
    ['xl/sharedStrings.xml', `<?xml version="1.0"?><sst>${shared.map((s) => `<si><t>${s.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</t></si>`).join('')}</sst>`],
    ['xl/worksheets/sheet1.xml', `<?xml version="1.0"?><worksheet><sheetData>${sheetRows}<row r="${rows.length + 3}"/></sheetData></worksheet>`],
  ];
  const enc = new TextEncoder();
  const local: Uint8Array[] = [], central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, text] of parts) {
    const raw = enc.encode(text);
    const data = options.stored ? raw : new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    const n = enc.encode(name), method = options.stored ? 0 : 8;
    const head = new Uint8Array(30 + n.length), hv = new DataView(head.buffer);
    hv.setUint32(0, 0x04034b50, true); hv.setUint16(8, method, true); hv.setUint32(18, data.length, true); hv.setUint32(22, raw.length, true); hv.setUint16(26, n.length, true);
    head.set(n, 30);
    const dir = new Uint8Array(46 + n.length), dv = new DataView(dir.buffer);
    dv.setUint32(0, 0x02014b50, true); dv.setUint16(10, method, true); dv.setUint32(20, data.length, true); dv.setUint32(24, raw.length, true); dv.setUint16(28, n.length, true); dv.setUint32(42, offset, true);
    dir.set(n, 46);
    local.push(head, data); central.push(dir);
    offset += head.length + data.length;
  }
  const size = central.reduce((m, c) => m + c.length, 0);
  const end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, parts.length, true); ev.setUint16(10, parts.length, true); ev.setUint32(12, size, true); ev.setUint32(16, offset, true);
  const all = [...local, ...central, end];
  const out = new Uint8Array(all.reduce((m, c) => m + c.length, 0));
  let at = 0;
  for (const c of all) { out.set(c, at); at += c.length; }
  return out;
}

test('Excel workbooks are read: shared and inline text, numbers, gaps between cells, packed or not', async () => {
  const rows = [['Name', 'X', 'Y', 'Notes'], ['Haven & Home', '1.5', '-2', 'First <world>'], ['Anvil', '3', '', 'Second'], ['', '', '', ''], ['Gloom', '7', '8', '']];
  for (const stored of [false, true]) {
    const table = await readTableFile('stars.xlsx', await workbook(rows, { stored }));
    assert.deepEqual(table, [['Name', 'X', 'Y', 'Notes'], ['Haven & Home', '1.5', '-2', 'First <world>'], ['Anvil', '3', '', 'Second'], ['Gloom', '7', '8']], stored ? 'stored' : 'deflated');
  }
  await assert.rejects(readXlsx(new TextEncoder().encode('not a zip at all, just words')), /not a spreadsheet/);
  await assert.rejects(readTableFile('old.xls', new Uint8Array([1, 2, 3])), /CSV and Excel \.xlsx/);
  assert.deepEqual(await readTableFile('stars.csv', new TextEncoder().encode('Name,X,Y\nA,1,2')), [['Name', 'X', 'Y'], ['A', '1', '2']]);
});

test('a map\'s stars saved as a spreadsheet read back into a new map just as they were, groups and systems too', () => {
  const world = setup();
  const spaceId = cmd.createStarMap(world, 'Home', { radiusLy: 30 }).result;
  const ids = cmd.addStars(world, spaceId, [
    { x: 0, y: 0, z: 0, name: 'Hearth', cls: 'G', spectrum: 'G2V', abs_mag: 4.83, rank: 2, notes: 'Capital, "the old world"' },
    { x: 3.25, y: -1.5, z: 2.125, name: 'Anvil', cls: 'M', rank: 1, visibility: 1, designation: 'GJ 42', system: 'sys-a' },
    { x: 3.3, y: -1.5, z: 2.1, name: 'Anvil B', cls: 'W', visibility: 2, system: 'sys-a' },
    { x: -12.5, y: 20, z: -4, name: 'Frontier; far', cls: '?' },
  ]).result;
  cmd.createStarGroup(world, spaceId, 'League', { starIds: [ids[0], ids[1]] });
  cmd.createStarGroup(world, spaceId, 'Rim', { starIds: [ids[1], ids[3]] });
  const csv = starListCSV(world, spaceId);
  assert.ok(csv.startsWith('﻿Name,Catalogue name,X (ly),Y (ly),Height (ly),Type'), 'headings first, with a byte-order mark for Excel');
  const table = parseDelimited(csv);
  const s: ImportSettings = guessSettings(table);
  assert.deepEqual([s.position, s.unit, s.header], ['map', 'ly', true], 'a saved list reads back without any choices');
  const { stars, problems } = readStars(table, s, DEFAULT_FRAME);
  assert.deepEqual(problems, []);
  const copy = cmd.createStarMap(world, 'Copy', { stars: stars.map((x) => x.seed), groupsOf: stars.map((x) => x.groups) }).result;
  const a = starScene(world, spaceId), b = starScene(world, copy);
  const pick = (sc: typeof a) => sc.stars.map((x) => [x.name, x.designation, x.x, x.y, x.height, x.cls, x.absMag, x.rank, x.visibility, x.notes, (sc.groupsOf.get(x.id) ?? []).map((g) => g.name).sort().join('|')]).sort((p, q) => String(p[0]).localeCompare(String(q[0])));
  assert.deepEqual(pick(b), pick(a));
  const sys = (sc: typeof a, n: string) => sc.stars.find((x) => x.name === n)!.system;
  assert.ok(sys(b, 'Anvil') !== '' && sys(b, 'Anvil') === sys(b, 'Anvil B') && sys(b, 'Hearth') === '', 'the two stars of one system are still one system');
  assert.equal(starMapSettings(world.get('map_space', copy))!.radiusLy, 50, 'given no size, the new map takes the usual one, as it reaches far enough');
});

test('importing into a map: groups found by name or made, one step to undo, and stars beyond the edge grow the map or are refused', () => {
  const world = setup();
  const spaceId = cmd.createStarMap(world, 'Home', { radiusLy: 10 }).result;
  cmd.addStars(world, spaceId, [{ x: 0, y: 0, name: 'Hearth' }]);
  cmd.createStarGroup(world, spaceId, 'League');
  const before = JSON.stringify([world.all('star'), world.all('star_group'), world.all('star_group_member'), world.all('map_space')]);
  const list = [
    { seed: { x: 2, y: 2, name: 'Near' }, groups: ['league', 'Pioneers'] },
    { seed: { x: 25, y: 0, name: 'Beyond' }, groups: ['Pioneers'] },
  ];
  assert.throws(() => cmd.importStars(world, spaceId, list), /beyond the edge of the map, which reaches 10/);
  const done = cmd.importStars(world, spaceId, list, { grow: true });
  assert.equal(done.label, 'Add 2 stars from a list');
  const sc = starScene(world, spaceId);
  assert.equal(starMapSettings(world.get('map_space', spaceId))!.radiusLy, 25, 'the map grows to take the furthest star');
  assert.deepEqual(sc.groups.map((g) => [g.name, [...g.members].map((id) => sc.byId.get(id)!.name).sort()]).sort(), [['League', ['Near']], ['Pioneers', ['Beyond', 'Near']]], 'a group of the same name, in any letter case, is used');
  assert.equal(sc.byId.get(done.result[0])!.source, 'own');
  assert.throws(() => cmd.importStars(world, spaceId, [{ seed: { x: 250, y: 0 } }], { grow: true }), /can reach 200 at most/);
  assert.throws(() => cmd.importStars(world, spaceId, []), /no stars to add/);
  world.applyDiffs(invertDiffs(done.diffs));
  assert.equal(JSON.stringify([world.all('star'), world.all('star_group'), world.all('star_group_member'), world.all('map_space')]), before, 'Undo takes the stars, the new group and the larger size away together');
});
