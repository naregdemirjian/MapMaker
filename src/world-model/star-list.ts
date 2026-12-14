// Star lists in spreadsheets. Reads a table of stars (a CSV or Excel file, or cells copied from a
// spreadsheet and pasted) into stars for a map, and writes a map's stars out in the same form.
//
// Each column is given a role (name, a coordinate, type, brightness, rank, group, notes...), guessed
// from its heading and changeable by the user. Positions can be given four ways:
//   map         x (right) and y (up) on the map in light-years from its centre, with a height
//   galactic    galactic x, y, z from the Sun (x towards the galactic centre, z towards the north pole)
//   equatorial  right ascension, declination and distance (or parallax), as star catalogues give them
//   galacticAngles  galactic longitude, latitude and distance
// The last three are turned into the map's own positions through its frame (see star-frame.ts), with
// the same equatorial-to-galactic rotation the bundled catalogue was converted with.
import { frameGalacticToMap, type StarMapFrame, type Vec3 } from './star-frame.ts';
import { isStarClass, type StarSeed, type StarClass } from './stars.ts';
import type { World } from './world.ts';

export type Table = string[][];

// ---------------------------------------------------------------- reading tables

/** Rows of cells from delimited text: tabs (cells copied from a spreadsheet), semicolons or commas, whichever the first line uses. */
export function parseDelimited(text: string): Table {
  const src = text.replace(/^\uFEFF/, '');
  const first = src.split(/\r?\n/, 1)[0] ?? '';
  const count = (c: string) => first.split(c).length - 1;
  const sep = count('\t') > 0 ? '\t' : count(';') > count(',') ? ';' : ',';
  const rows: Table = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some((x) => x !== ''));
}

const u16 = (b: Uint8Array, at: number) => b[at] | (b[at + 1] << 8);
const u32 = (b: Uint8Array, at: number) => (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)) >>> 0;

/** The files inside a ZIP archive (as Excel's .xlsx files are), by name. */
export async function unzip(bytes: Uint8Array, wanted: (name: string) => boolean): Promise<Map<string, Uint8Array>> {
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) if (u32(bytes, i) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('That file is not a spreadsheet this version can read.');
  const entries = u16(bytes, end + 10);
  let at = u32(bytes, end + 16);
  const out = new Map<string, Uint8Array>();
  for (let n = 0; n < entries; n++) {
    if (u32(bytes, at) !== 0x02014b50) throw new Error('That spreadsheet file is damaged.');
    const method = u16(bytes, at + 10), size = u32(bytes, at + 20), nameLen = u16(bytes, at + 28);
    const extraLen = u16(bytes, at + 30), commentLen = u16(bytes, at + 32), local = u32(bytes, at + 42);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLen));
    at += 46 + nameLen + extraLen + commentLen;
    if (!wanted(name)) continue;
    const start = local + 30 + u16(bytes, local + 26) + u16(bytes, local + 28);
    const data = bytes.subarray(start, start + size);
    if (method === 0) out.set(name, data);
    else if (method === 8) {
      const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      out.set(name, new Uint8Array(await new Response(stream).arrayBuffer()));
    } else throw new Error('That spreadsheet is packed in a way this version cannot read. Save it as CSV and try again.');
  }
  return out;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
function xmlText(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e] ?? m));
}

/** The column number (0 for A) of a cell reference such as "BC12". */
function columnOf(ref: string): number {
  let n = 0;
  for (const ch of ref.toUpperCase()) { const c = ch.charCodeAt(0); if (c < 65 || c > 90) break; n = n * 26 + (c - 64); }
  return n - 1;
}

/** The first sheet of an Excel workbook (.xlsx) as rows of cells. */
export async function readXlsx(bytes: Uint8Array): Promise<Table> {
  const files = await unzip(bytes, (n) => n === 'xl/workbook.xml' || n === 'xl/_rels/workbook.xml.rels' || n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/[^/]+\.xml$/.test(n));
  const text = (n: string) => { const f = files.get(n); return f ? new TextDecoder().decode(f) : ''; };
  // The first sheet in the workbook's own order.
  let sheet = '';
  const rid = /<sheet\b[^>]*\br:id="([^"]+)"/.exec(text('xl/workbook.xml'))?.[1];
  if (rid) {
    const target = new RegExp(`<Relationship\\b[^>]*\\bId="${rid}"[^>]*\\bTarget="([^"]+)"`).exec(text('xl/_rels/workbook.xml.rels'))?.[1]
      ?? new RegExp(`<Relationship\\b[^>]*\\bTarget="([^"]+)"[^>]*\\bId="${rid}"`).exec(text('xl/_rels/workbook.xml.rels'))?.[1];
    if (target) sheet = target.startsWith('/') ? target.slice(1) : `xl/${target}`;
  }
  if (!files.has(sheet)) sheet = [...files.keys()].filter((n) => n.startsWith('xl/worksheets/')).sort()[0] ?? '';
  if (!sheet) throw new Error('That workbook has no sheets.');
  const shared = [...text('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => {
    const inner = m[1].replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
    return [...inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((t) => xmlText(t[1])).join('');
  });
  const rows: Table = [];
  for (const rm of text(sheet).matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const attrs = rm[1] ?? '';
    const r = Number(/\br="(\d+)"/.exec(attrs)?.[1] ?? rows.length + 1) - 1;
    const cells: string[] = [];
    let col = 0;
    for (const cm of (rm[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const a = cm[1], inner = cm[2] ?? '';
      const ref = /\br="([A-Z]+)\d*"/i.exec(a)?.[1];
      if (ref) col = columnOf(ref);
      const type = /\bt="([^"]+)"/.exec(a)?.[1] ?? 'n';
      const v = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1];
      let value = '';
      if (type === 's') value = shared[Number(v)] ?? '';
      else if (type === 'inlineStr') value = [...inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((t) => xmlText(t[1])).join('');
      else if (type === 'b') value = v === '1' ? 'TRUE' : 'FALSE';
      else if (v !== undefined) value = xmlText(v);
      while (cells.length < col) cells.push('');
      cells[col] = value.trim();
      col++;
    }
    while (rows.length < r) rows.push([]);
    rows[r] = cells;
  }
  return rows.filter((r) => r.some((x) => x !== ''));
}

/** A file of stars (by its name and bytes): an Excel workbook, or text with commas, semicolons or tabs. */
export async function readTableFile(name: string, bytes: Uint8Array): Promise<Table> {
  if (/\.xlsx$/i.test(name) || (bytes[0] === 0x50 && bytes[1] === 0x4b)) return readXlsx(bytes);
  if (/\.(xls|numbers|ods)$/i.test(name)) throw new Error('This version reads CSV and Excel .xlsx files. Save the sheet in one of those forms, or copy its cells and paste them here.');
  return parseDelimited(new TextDecoder().decode(bytes));
}

// ---------------------------------------------------------------- what each column means

export type ColumnRole =
  | 'ignore' | 'name' | 'designation' | 'x' | 'y' | 'z' | 'height' | 'distance' | 'parallax' | 'ra' | 'dec' | 'glon' | 'glat'
  | 'type' | 'spectrum' | 'absmag' | 'appmag' | 'lum' | 'rank' | 'group' | 'notes' | 'visibility' | 'system';

export const COLUMN_ROLES: Array<{ id: ColumnRole; name: string }> = [
  { id: 'ignore', name: '(not used)' }, { id: 'name', name: 'Name' }, { id: 'designation', name: 'Catalogue name' },
  { id: 'x', name: 'X' }, { id: 'y', name: 'Y' }, { id: 'z', name: 'Z' }, { id: 'height', name: 'Height' },
  { id: 'distance', name: 'Distance' }, { id: 'parallax', name: 'Parallax (mas)' },
  { id: 'ra', name: 'Right ascension' }, { id: 'dec', name: 'Declination' }, { id: 'glon', name: 'Galactic longitude' }, { id: 'glat', name: 'Galactic latitude' },
  { id: 'type', name: 'Type' }, { id: 'spectrum', name: 'Spectral type' }, { id: 'absmag', name: 'Absolute magnitude' },
  { id: 'appmag', name: 'Apparent magnitude' }, { id: 'lum', name: 'Luminosity (Suns)' },
  { id: 'rank', name: 'Rank' }, { id: 'group', name: 'Groups' }, { id: 'notes', name: 'Notes' }, { id: 'visibility', name: 'Shown or hidden' }, { id: 'system', name: 'System' },
];

export type PositionMode = 'map' | 'galactic' | 'equatorial' | 'galacticAngles';
export const POSITION_MODES: Array<{ id: PositionMode; name: string; needs: ColumnRole[] }> = [
  { id: 'map', name: 'X and Y on the map, from its centre (with a height)', needs: ['x', 'y'] },
  { id: 'galactic', name: 'Galactic X, Y and Z from the Sun', needs: ['x', 'y', 'z'] },
  { id: 'equatorial', name: 'Right ascension, declination and distance (as in star catalogues)', needs: ['ra', 'dec'] },
  { id: 'galacticAngles', name: 'Galactic longitude, latitude and distance', needs: ['glon', 'glat'] },
];

export interface ImportSettings {
  /** The first row holds the headings. */
  header: boolean;
  columns: ColumnRole[];
  position: PositionMode;
  /** Distances and coordinates are in light-years or parsecs. */
  unit: 'ly' | 'pc';
  /** Right ascension as plain numbers: hours (0 to 24) or degrees (0 to 360). Written as 14h 29m 43s it is always hours. */
  raUnit: 'hours' | 'degrees';
}

const ALIASES: Array<[ColumnRole, string[]]> = [
  ['name', ['name', 'star', 'starname', 'propername', 'proper', 'title']],
  ['designation', ['designation', 'catalogue', 'catalog', 'cataloguename', 'catalogname', 'catalogueid', 'id', 'hip', 'hd', 'gliese', 'gj']],
  ['x', ['x', 'mapx', 'posx', 'galacticx', 'gx']], ['y', ['y', 'mapy', 'posy', 'galacticy', 'gy']], ['z', ['z', 'mapz', 'posz', 'galacticz', 'gz']],
  ['height', ['height', 'elevation', 'altitude', 'h', 'heightabovemap', 'above']],
  ['distance', ['distance', 'dist', 'd', 'range', 'distancefromsun']],
  ['parallax', ['parallax', 'plx']],
  ['ra', ['ra', 'rightascension', 'raj2000', 'radeg', 'rah', 'rahours', 'alpha']],
  ['dec', ['dec', 'declination', 'dej2000', 'decj2000', 'decdeg', 'delta', 'de']],
  ['glon', ['l', 'glon', 'galacticlongitude', 'lii', 'glong']], ['glat', ['b', 'glat', 'galacticlatitude', 'bii']],
  ['type', ['type', 'class', 'kind', 'startype', 'spectralclass', 'cls']],
  ['spectrum', ['spectrum', 'spectraltype', 'spect', 'sptype', 'sp', 'spectral']],
  ['absmag', ['absmag', 'absolutemagnitude', 'absmagnitude', 'mabs', 'absolute', 'absolutemag']],
  ['appmag', ['mag', 'vmag', 'magnitude', 'apparentmagnitude', 'appmag', 'v']],
  ['lum', ['lum', 'luminosity', 'lsun']],
  ['rank', ['rank', 'importance']],
  ['group', ['group', 'groups', 'sector', 'category', 'tag', 'tags']],
  ['notes', ['notes', 'note', 'description', 'comment', 'comments', 'details']],
  ['visibility', ['visibility', 'visible', 'shown', 'hidden', 'show']],
  ['system', ['system', 'multiple', 'starsystem']],
];

/** A heading without units, spaces or punctuation: "Distance (ly)" is "distance". */
function headingKey(h: string): string {
  return h.toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[^a-z0-9]/g, '');
}

function roleOf(heading: string): ColumnRole {
  const k = headingKey(heading);
  for (const [role, names] of ALIASES) if (names.includes(k)) return role;
  return 'ignore';
}

const isNumberText = (t: string): boolean => num(t) !== null;

/** Guess what each column means from the headings and the values. */
export function guessSettings(table: Table): ImportSettings {
  const first = table[0] ?? [];
  const width = table.reduce((m, r) => Math.max(m, r.length), 0);
  const roles = first.map(roleOf);
  // Headings: some are known names, or a column has words at the top and numbers under them.
  const second = table[1] ?? [];
  const header = roles.some((r) => r !== 'ignore') || first.some((c, i) => !!c && !isNumberText(c) && isNumberText(second[i] ?? ''));
  const columns: ColumnRole[] = Array.from({ length: width }, (_, i) => (header ? roles[i] ?? 'ignore' : 'ignore'));
  // Each role once: the first column that claims it keeps it.
  const seen = new Set<ColumnRole>();
  columns.forEach((r, i) => { if (r !== 'ignore' && seen.has(r)) columns[i] = 'ignore'; seen.add(columns[i]); });
  if (!header) {
    // No headings: name, x, y and z in that order, as far as the columns look like them.
    const sample = table[0] ?? [];
    let next = 0;
    const order: ColumnRole[] = sample[0] && !isNumberText(sample[0]) ? ['name', 'x', 'y', 'z'] : ['x', 'y', 'z'];
    for (let i = 0; i < width && next < order.length; i++) columns[i] = order[next++];
  }
  const has = (r: ColumnRole) => columns.includes(r);
  const headings = header ? first.join(' ').toLowerCase() : '';
  const position: PositionMode = has('ra') && has('dec') ? 'equatorial' : has('glon') && has('glat') ? 'galacticAngles'
    : has('x') && has('y') && /galactic|\bg[xyz]\b/.test(headings) ? 'galactic' : 'map';
  if (position === 'map' && has('z') && !has('height')) columns[columns.indexOf('z')] = 'height';
  const unit = /\bpc\b|parsec/.test(headings) ? 'pc' : 'ly';
  let raUnit: 'hours' | 'degrees' = 'degrees';
  const ra = columns.indexOf('ra');
  if (ra >= 0) {
    const h = header ? first[ra].toLowerCase() : '';
    if (/\(h|hour|\bh\b|^ra_?h/.test(h)) raUnit = 'hours';
    else if (!/deg|°/.test(h)) {
      const values = table.slice(header ? 1 : 0).map((r) => angleIn(r[ra] ?? '', true)?.value ?? null).filter((v): v is number => v !== null);
      raUnit = values.length && values.every((v) => v >= 0 && v <= 24) ? 'hours' : 'degrees';
    }
  }
  return { header, columns, position, unit, raUnit };
}

// ---------------------------------------------------------------- values

/** A number in a cell: a plain decimal, with a comma or a full stop as the decimal point, and any kind of minus sign. */
export function num(text: string): number | null {
  let t = text.trim().replace(/[\u2212\u2012\u2013\u2014]/g, '-').replace(/\s+/g, '');
  if (!t) return null;
  if (!t.includes('.') && /^[-+]?\d+,\d+$/.test(t)) t = t.replace(',', '.');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

/**
 * An angle in a cell: a plain number, or written in parts ("14 29 43.2", "14:29:43", "14h 29m 43s",
 * "-62° 40′ 46″"). `hours` says the value is in hours (written with "h" it always is).
 */
export function angleIn(text: string, defaultHours: boolean): { value: number; hours: boolean } | null {
  const t = text.trim().replace(/[\u2212\u2012\u2013\u2014]/g, '-');
  // Parts parted by spaces ("16 42 58") are an angle in parts, not one number written with spaces.
  const plain = /\S\s+\S/.test(t) ? null : num(t);
  if (plain !== null) return { value: plain, hours: defaultHours };
  const hours = /h/i.test(t) || (defaultHours && !/[°d]/i.test(t));
  const m = /^([-+])?\s*(\d+(?:[.,]\d+)?)\s*(?:[h°d:\s]\s*(\d+(?:[.,]\d+)?)?\s*(?:[m′':\s]\s*(\d+(?:[.,]\d+)?)?\s*[s″"]?)?)?\s*$/i.exec(t);
  if (!m) return null;
  const part = (s: string | undefined) => (s ? Number(s.replace(',', '.')) : 0);
  const v = part(m[2]) + part(m[3]) / 60 + part(m[4]) / 3600;
  return { value: m[1] === '-' ? -v : v, hours };
}

const CLASS_WORDS: Array<[RegExp, StarClass]> = [
  [/white dwarf|^wd$/i, 'W'], [/brown dwarf.*\(t\)|t dwarf/i, 'T'], [/brown dwarf/i, 'L'], [/red dwarf|red giant|^red$/i, 'M'], [/orange/i, 'K'],
  [/yellow.?white/i, 'F'], [/yellow|sun.?like/i, 'G'], [/blue.?white/i, 'B'], [/blue/i, 'O'], [/^white$/i, 'A'], [/unknown|^\?$/i, '?'],
];

/** The class of a star from a type ("G", "red dwarf") or a spectral type ("M4.5Ve", "DA2"). */
export function classFrom(text: string): StarClass | null {
  const t = text.trim();
  if (!t) return null;
  if (t.length === 1 && isStarClass(t.toUpperCase())) return t.toUpperCase() as StarClass;
  if (/^(D[ABCOQZX]|WD)/.test(t)) return 'W';
  const m = /^(?:esd|sd|d|g|c)?\s*([OBAFGKMLTY])\d/i.exec(t) ?? /^(?:esd|sd|d|g|c)?\s*([OBAFGKMLTY])\b/i.exec(t);
  if (m) { const c = m[1].toUpperCase(); return c === 'Y' ? 'T' : c as StarClass; }
  for (const [re, c] of CLASS_WORDS) if (re.test(t)) return c;
  return null;
}

/** The equatorial (J2000) to galactic rotation of the IAU 1958 system with Hipparcos constants, as scripts/fetch-hyg.mjs uses. */
const EQ_TO_GAL: [Vec3, Vec3, Vec3] = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.44482963, 0.7469822445],
  [-0.867666149, -0.1980763734, 0.4559837762],
];
export const LY_PER_PARSEC = 3.2615637769;
const RAD = Math.PI / 180;

/** Galactic position (light-years from the Sun) of a star at right ascension and declination (degrees) and a distance. */
export function equatorialToGalactic(raDeg: number, decDeg: number, distanceLy: number): Vec3 {
  const a = raDeg * RAD, d = decDeg * RAD;
  const e: Vec3 = [distanceLy * Math.cos(d) * Math.cos(a), distanceLy * Math.cos(d) * Math.sin(a), distanceLy * Math.sin(d)];
  return EQ_TO_GAL.map((r) => r[0] * e[0] + r[1] * e[1] + r[2] * e[2]) as Vec3;
}

/** Galactic position (light-years from the Sun) of a star at galactic longitude and latitude (degrees) and a distance. */
export function galacticAnglesToGalactic(lDeg: number, bDeg: number, distanceLy: number): Vec3 {
  const l = lDeg * RAD, b = bDeg * RAD;
  return [distanceLy * Math.cos(b) * Math.cos(l), distanceLy * Math.cos(b) * Math.sin(l), distanceLy * Math.sin(b)];
}

// ---------------------------------------------------------------- rows to stars

export interface ImportedStar { row: number; seed: StarSeed; groups: string[] }
export interface ImportProblem { row: number; text: string }
export interface ImportResult { stars: ImportedStar[]; problems: ImportProblem[] }

/** What a set of column roles still lacks to place stars the chosen way (empty when nothing). */
export function missingColumns(s: ImportSettings): string[] {
  const need = POSITION_MODES.find((m) => m.id === s.position)!.needs;
  const out = need.filter((r) => !s.columns.includes(r)).map((r) => COLUMN_ROLES.find((c) => c.id === r)!.name);
  if ((s.position === 'equatorial' || s.position === 'galacticAngles') && !s.columns.includes('distance') && !s.columns.includes('parallax')) out.push('Distance or parallax');
  return out;
}

const RANKS: Record<string, number> = { capital: 2, '2': 2, homeworld: 2, home: 2, major: 1, '1': 1, important: 1, minor: 0, ordinary: 0, '0': 0, '': 0 };

/**
 * The stars a table describes, read with the given settings, and why any row was left out. Positions
 * given from the Sun go through `frame`; positions on the map are taken as they are. Rounded to
 * 0.0001 light-years.
 */
export function readStars(table: Table, s: ImportSettings, frame: StarMapFrame): ImportResult {
  const stars: ImportedStar[] = [], problems: ImportProblem[] = [];
  const col = (r: ColumnRole) => s.columns.indexOf(r);
  const idx = Object.fromEntries(COLUMN_ROLES.map((r) => [r.id, col(r.id)])) as Record<ColumnRole, number>;
  const missing = missingColumns(s);
  if (missing.length) return { stars, problems: [{ row: 0, text: `Say which column holds: ${missing.join(', ')}.` }] };
  const k = s.unit === 'pc' ? LY_PER_PARSEC : 1;
  // A column headed "Hidden" says yes for a hidden star; any other heading says yes for a shown one.
  const hiddenYes = s.header && idx.visibility >= 0 && headingKey(table[0][idx.visibility] ?? '') === 'hidden';
  const round = (v: number) => Math.round(v * 1e4) / 1e4 || 0;
  const start = s.header ? 1 : 0;
  for (let i = start; i < table.length; i++) {
    const row = table[i], line = i + 1;
    const cell = (r: ColumnRole): string => (idx[r] >= 0 ? (row[idx[r]] ?? '').trim() : '');
    const number = (r: ColumnRole): number | null => num(cell(r));
    const name = cell('name') || cell('designation') || `Star ${line}`;
    const fail = (why: string) => problems.push({ row: line, text: `Row ${line} (${name}): ${why}` });
    let pos: Vec3;
    let fromSun: number | null = null;
    if (s.position === 'map') {
      const x = number('x'), y = number('y');
      if (x === null || y === null) { fail('no position'); continue; }
      const hText = idx.height >= 0 ? cell('height') : cell('z');
      const h = hText ? num(hText) : 0;
      if (h === null) { fail('the height is not a number'); continue; }
      pos = [x * k, y * k, h * k];
    } else {
      let g: Vec3;
      if (s.position === 'galactic') {
        const x = number('x'), y = number('y'), z = number('z');
        if (x === null || y === null || z === null) { fail('no position'); continue; }
        g = [x * k, y * k, z * k];
      } else {
        let d = number('distance');
        if (d !== null) d *= k;
        else { const p = number('parallax'); if (p !== null && p > 0) d = (1000 / p) * LY_PER_PARSEC; }
        if (d === null || d < 0) { fail('no distance'); continue; }
        if (s.position === 'equatorial') {
          // Right ascension written in parts ("14 29 43", "14:29:43") is in hours, as catalogues always write it.
          const raText = cell('ra');
          const ra = angleIn(raText, s.raUnit === 'hours' || (/\d[\s:]+\d/.test(raText) && !/[°d]/i.test(raText))), dec = angleIn(cell('dec'), false);
          if (!ra || !dec) { fail('the right ascension or declination cannot be read'); continue; }
          g = equatorialToGalactic(ra.hours ? ra.value * 15 : ra.value, dec.value, d);
        } else {
          const l = angleIn(cell('glon'), false), b = angleIn(cell('glat'), false);
          if (!l || !b) { fail('the galactic longitude or latitude cannot be read'); continue; }
          g = galacticAnglesToGalactic(l.value, b.value, d);
        }
      }
      pos = frameGalacticToMap(frame, g);
      fromSun = Math.hypot(...g);
    }
    if (fromSun === null && idx.distance >= 0 && number('distance') !== null) fromSun = number('distance')! * k;
    const [x, y, z] = pos.map(round);
    if (![x, y, z].every(Number.isFinite)) { fail('the position cannot be read'); continue; }
    const cls = classFrom(cell('type')) ?? classFrom(cell('spectrum')) ?? undefined;
    const spectrum = cell('spectrum') || (cell('type').length > 1 && /\d/.test(cell('type')) ? cell('type') : '');
    // Brightness: given outright, or from how bright it looks and how far it is, or from its luminosity.
    let absMag = number('absmag') ?? undefined;
    if (absMag === undefined && number('appmag') !== null && fromSun && fromSun > 0) absMag = number('appmag')! - 5 * Math.log10(fromSun / LY_PER_PARSEC / 10);
    if (absMag === undefined) { const l = number('lum'); if (l !== null && l > 0) absMag = 4.83 - 2.5 * Math.log10(l); }
    const rank = RANKS[cell('rank').toLowerCase()] ?? (Number(cell('rank')) >= 2 ? 2 : Number(cell('rank')) >= 1 ? 1 : 0);
    const vis = cell('visibility').toLowerCase();
    const yes = /^(yes|y|true|1|x)$/.test(vis), no = /^(no|n|false|0)$/.test(vis);
    const visibility = /hid/.test(vis) || (hiddenYes ? yes : no) ? 2 : /dim|faint/.test(vis) ? 1 : 0;
    const designation = cell('designation') && cell('designation') !== name ? cell('designation') : '';
    const system = cell('system') ? `list:${cell('system').toLowerCase()}` : '';
    stars.push({
      row: line,
      seed: {
        x, y, z, name, original_name: name, designation, cls, spectrum, abs_mag: absMag === undefined ? undefined : Math.round(absMag * 100) / 100,
        system, source: 'own', rank, visibility, notes: cell('notes'),
      },
      groups: cell('group').split(/[;|]/).map((g) => g.trim()).filter((g) => g),
    });
  }
  return { stars, problems };
}

// ---------------------------------------------------------------- writing a map's stars out

const RANK_WORDS = ['Ordinary', 'Major', 'Capital'];
const VIS_WORDS = ['Shown', 'Dimmed', 'Hidden'];

function csvCell(v: string | number): string {
  const t = typeof v === 'number' ? (Number.isFinite(v) ? String(v) : '') : v;
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/** The headings of a saved star list; the importer reads them back without being told anything. */
export const LIST_HEADINGS = ['Name', 'Catalogue name', 'X (ly)', 'Y (ly)', 'Height (ly)', 'Type', 'Spectral type', 'Absolute magnitude', 'Rank', 'Visibility', 'Groups', 'Notes', 'System'];

/** Every star of a map as a CSV spreadsheet (with a byte-order mark, so Excel reads its letters right). */
export function starListCSV(world: World, spaceId: string): string {
  const groups = world.all('star_group').filter((g) => g.space_id === spaceId);
  const groupName = new Map(groups.map((g) => [g.id, g.name]));
  const memberOf = new Map<string, string[]>();
  for (const m of world.all('star_group_member')) {
    const n = groupName.get(m.group_id);
    if (n) memberOf.set(m.star_id, [...(memberOf.get(m.star_id) ?? []), n]);
  }
  const stars = world.all('star').filter((s) => s.space_id === spaceId)
    .sort((a, b) => Math.hypot(a.x, a.y, a.z) - Math.hypot(b.x, b.y, b.z) || (a.id < b.id ? -1 : 1));
  const systems = new Map<string, string>(), sizes = new Map<string, number>();
  for (const s of stars) if (s.system) { if (!systems.has(s.system)) systems.set(s.system, s.name); sizes.set(s.system, (sizes.get(s.system) ?? 0) + 1); }
  const lines = [LIST_HEADINGS.map(csvCell).join(',')];
  for (const s of stars) {
    const sharesSystem = s.system && (sizes.get(s.system) ?? 0) > 1;
    lines.push([
      s.name, s.designation, s.x, s.y, s.z, s.cls, s.spectrum, s.abs_mag, RANK_WORDS[s.rank] ?? 'Ordinary', VIS_WORDS[s.visibility] ?? 'Shown',
      (memberOf.get(s.id) ?? []).join('; '), s.notes, sharesSystem ? systems.get(s.system) ?? '' : '',
    ].map(csvCell).join(','));
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}
