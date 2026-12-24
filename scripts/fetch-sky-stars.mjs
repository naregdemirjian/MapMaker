// Fetches the real bright stars for the real Earth's sky behind the globe (D1040): every star the eye can see
// (to magnitude 7), where it stands, how bright it is and its colour's temperature, from Wikidata, whose
// structured data is in the public domain (CC0: https://www.wikidata.org/wiki/Wikidata:Licensing, read 24
// December 2026: "All structured data (i.e. the main, Property, Lexeme, and EntitySchema namespaces) is released
// into the public domain under Creative Commons Zero."). Writes scripts/sky-bright-stars.json, which
// scripts/build-globe-sky.ts makes the stars' file from. The list is committed: run this only to renew it.
//
//   node scripts/fetch-sky-stars.mjs [--keep <folder>] [--from <folder>]
//
// It asks Wikidata's query service once for each of the 88 constellations (asking for the whole sky at once is cut
// off), a second apart. `--keep` writes each answer into a folder; `--from` reads them from there instead of asking.
// Here in a cloud session run it with NODE_USE_ENV_PROXY=1.
//
// The list: { stars: [[right ascension, declination (degrees, equator and equinox of 2000), magnitude (V),
// temperature (K)], ...] }, brightest first.
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const keep = arg('--keep'), from = arg('--from');
const SERVICE = 'https://query.wikidata.org/sparql';
const FAINTEST = 7.05;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ask(query) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const res = await fetch(`${SERVICE}?query=${encodeURIComponent(query)}`, { headers: { Accept: 'text/csv', 'User-Agent': 'sky-list-fetch/1.0' } });
      if (res.ok) return await res.text();
      console.error(`  HTTP ${res.status}, once more`);
    } catch (e) { console.error(`  ${e.message}, once more`); }
    await sleep(5000 * (attempt + 1));
  }
  throw new Error('Wikidata did not answer');
}

/** One line of the service's CSV (text fields may be quoted). */
function cells(line) {
  const out = [];
  let cur = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else quoted = false; } else cur += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}
const table = (csv) => {
  const lines = csv.split(/\r?\n/).filter((l) => l.length), head = cells(lines[0]);
  return lines.slice(1).map((l) => Object.fromEntries(cells(l).map((v, i) => [head[i], v])));
};
const cached = async (name, query) => {
  if (from) return readFileSync(join(from, name), 'utf8');
  const body = await ask(query);
  if (keep) { mkdirSync(keep, { recursive: true }); writeFileSync(join(keep, name), body); }
  await sleep(1000);
  return body;
};

// ---- ask: the constellations, then each one's stars. V and B are the magnitudes in yellow-green and in blue
// (P1215 with the band as P1227), P6257 and P6258 where the star stands, P215 its spectral class, P31 what it is.
const constellations = table(await cached('constellations.csv', 'SELECT ?c WHERE { ?c wdt:P31 wd:Q8928 }')).map((r) => r.c.split('/').pop());
console.log(constellations.length, 'constellations');
const items = new Map();
for (const q of constellations) {
  const name = `${q}.csv`;
  if (from && !existsSync(join(from, name))) { console.error('  missing', name); continue; }
  const rows = table(await cached(name, `SELECT ?s ?v ?b ?ra ?dec ?sp ?t WHERE {
  ?s wdt:P59 wd:${q} ; p:P1215 ?st . ?st ps:P1215 ?v ; pq:P1227 wd:Q4892529 . FILTER(?v < ${FAINTEST})
  OPTIONAL { ?s wdt:P6257 ?ra . } OPTIONAL { ?s wdt:P6258 ?dec . }
  OPTIONAL { ?s p:P1215 ?sb . ?sb ps:P1215 ?b ; pq:P1227 wd:Q6746395 . }
  OPTIONAL { ?s wdt:P215 ?sp . } OPTIONAL { ?s wdt:P31 ?t . } }`));
  for (const r of rows) {
    const id = r.s.split('/').pop();
    let it = items.get(id);
    if (!it) items.set(id, (it = { id, v: [], b: [], ra: r.ra, dec: r.dec, sp: r.sp ?? '', types: new Set() }));
    if (r.v !== '') it.v.push(Number(r.v));
    if (r.b !== undefined && r.b !== '') it.b.push(Number(r.b));
    if (!it.sp && r.sp) it.sp = r.sp;
    if (r.t) it.types.add(r.t.split('/').pop());
  }
  process.stdout.write(`\r${items.size} items`);
}
console.log();

// ---- sift: stars only (no cluster, galaxy, nebula, exploded star or figure of stars), each with a place and a
// magnitude no brighter than the brightest star's.
const NOT_STARS = new Set([
  'Q11387', 'Q11276', 'Q168845', 'Q650001', 'Q736194', 'Q12046080', 'Q9262',          // open, globular and other clusters, association, moving group, asterism
  'Q3937', 'Q582000', 'Q6458', 'Q4366498', 'Q22247', 'Q207436', 'Q4360',              // supernova, nova, recurrent nova, gamma-ray burst, supernova remnant, pulsar
  'Q318', 'Q190438', 'Q190397', 'Q71965638', 'Q46587', 'Q726611', 'Q192078', 'Q217012', 'Q2014003', 'Q195385', 'Q130640765', 'Q2488', 'Q3272595',   // galaxies of every kind
  'Q11282', 'Q203958', 'Q204194', 'Q854857', 'Q202265', 'Q27150479', 'Q50048',        // nebulae: H II region, reflection, dark, diffuse, emission; star-forming region, Herbig-Haro object
  'Q44559',                                                                           // exoplanet
]);
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : 0.5 * (s[s.length / 2 - 1] + s[s.length / 2]); };
/** A star's temperature (K): by its colour (B − V; Ballesteros' formula), or else by its spectral class. */
const CLASS = { O: 35000, B: 17000, A: 8600, F: 6700, G: 5600, K: 4500, M: 3500, C: 3100, S: 3300, N: 3000, R: 4200, W: 40000 };
const NEXT = { O: 'B', B: 'A', A: 'F', F: 'G', G: 'K', K: 'M', M: 'M' };
function temperature(it) {
  if (it.v.length && it.b.length) {
    const bv = median(it.b) - median(it.v);
    if (bv > -0.4 && bv < 2.5) return 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
  }
  const m = /([OBAFGKMCSNRW])\s*(\d(?:\.\d)?)?/.exec(it.sp.replace(/^[a-z+ ]+/, ''));
  if (!m) return 5800;
  const a = CLASS[m[1]], b = CLASS[NEXT[m[1]] ?? m[1]], f = m[2] !== undefined ? Number(m[2]) / 10 : 0.5;
  return Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * f);
}
let stars = [];
const dropped = { 'not a star': 0, 'no place': 0, 'too bright to be a star': 0 };
for (const it of items.values()) {
  if ([...it.types].some((t) => NOT_STARS.has(t))) { dropped['not a star']++; continue; }
  const ra = Number(it.ra), dec = Number(it.dec);
  if (it.ra === '' || it.dec === '' || it.ra === undefined || !Number.isFinite(ra) || !Number.isFinite(dec)) { dropped['no place']++; continue; }
  const v = median(it.v);
  if (v < -1.5) { dropped['too bright to be a star']++; continue; }
  stars.push({ id: it.id, ra, dec, v, t: temperature(it) });
}
// (A star and its pair are often both listed at one place: of entries within 3 seconds of arc the brightest is kept.)
stars.sort((a, b) => a.v - b.v);
{
  const CELL = 0.02, grid = new Map(), keepers = [];
  const key = (i, j) => `${i},${j}`;
  for (const s of stars) {
    const i = Math.floor(s.dec / CELL), cd = Math.max(Math.cos((s.dec * Math.PI) / 180), 0.01), j = Math.floor((s.ra * cd) / CELL);
    let twin = false;
    for (let di = -1; di <= 1 && !twin; di++) for (let dj = -1; dj <= 1 && !twin; dj++) for (const o of grid.get(key(i + di, j + dj)) ?? []) {
      const dra = (((s.ra - o.ra + 540) % 360) - 180) * cd, dd = s.dec - o.dec;
      if (dra * dra + dd * dd < (3 / 3600) ** 2) { twin = true; break; }
    }
    if (twin) continue;
    keepers.push(s);
    const k = key(i, j);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(s);
  }
  dropped['listed twice'] = stars.length - keepers.length;
  stars = keepers;
}
// (A pair of stars is often listed as well as its members: an entry whose light is that of its fainter neighbours
// within a minute of arc together is the pair itself, and left out; and of two within 6 seconds of arc, of which one is
// much the brighter, that one's magnitude is the pair's, and the fainter is left out.)
{
  const near = (a, b, arcsec) => {
    const cd = Math.cos((a.dec * Math.PI) / 180), dra = (((a.ra - b.ra + 540) % 360) - 180) * cd, dd = a.dec - b.dec;
    return dra * dra + dd * dd < (arcsec / 3600) ** 2;
  };
  const byDec = [...stars].sort((a, b) => a.dec - b.dec), out = new Set();
  for (let i = 0; i < byDec.length; i++) {
    const s = byDec[i], group = [];
    for (let j = i - 1; j >= 0 && s.dec - byDec[j].dec < 60 / 3600; j--) if (near(s, byDec[j], 60)) group.push(byDec[j]);
    for (let j = i + 1; j < byDec.length && byDec[j].dec - s.dec < 60 / 3600; j++) if (near(s, byDec[j], 60)) group.push(byDec[j]);
    const fainter = group.filter((o) => o.v > s.v);
    if (fainter.length >= 2 || (fainter.length === 1 && group.length === 1)) {
      const sum = -2.5 * Math.log10(fainter.reduce((t, o) => t + Math.pow(10, -0.4 * o.v), 0));
      if (fainter.length >= 2 && Math.abs(sum - s.v) < 0.3) { out.add(s); continue; }
    }
    for (const o of fainter) if (o.v - s.v >= 0.5 && near(s, o, 6)) out.add(o);
  }
  dropped['a pair listed with its members'] = out.size;
  stars = stars.filter((s) => !out.has(s));
}
console.log(stars.length, 'stars kept; left out:', JSON.stringify(dropped));
for (const m of [0, 1, 2, 3, 4, 5, 6, 6.5, 7]) console.log(`  brighter than ${m}: ${stars.filter((s) => s.v < m).length}`);

const out = {
  format: 'mapmaker-sky-stars-1',
  source: 'Wikidata (https://www.wikidata.org), its query service: apparent magnitude (P1215) in the V and B bands, right ascension (P6257), declination (P6258), spectral class (P215), of everything in a constellation (P59) brighter than magnitude 7',
  licence: 'Public domain (Creative Commons Zero): https://www.wikidata.org/wiki/Wikidata:Licensing',
  retrieved: new Date().toISOString().slice(0, 10),
  columns: ['right ascension (degrees, 2000)', 'declination (degrees, 2000)', 'magnitude (V)', 'temperature (K)'],
  stars: stars.map((s) => [Number(s.ra.toFixed(4)), Number(s.dec.toFixed(4)), Number(s.v.toFixed(2)), Math.round(s.t / 10) * 10]),
};
const file = join(root, 'scripts', 'sky-bright-stars.json');
writeFileSync(file, JSON.stringify(out).replace('"stars":[', '"stars":[\n').replace(/\],\[/g, '],\n[').replace(/\]\]\}$/, ']\n]}\n'));
console.log('written', file);
