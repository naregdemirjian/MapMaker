// Fetches what is known of the real sky's near dust clouds and glowing clouds, for the sky behind the globe (D1045):
// where each catalogued dark cloud and each catalogued cloud of glowing gas stands, from Wikidata, whose structured
// data is in the public domain (CC0: https://www.wikidata.org/wiki/Wikidata:Licensing, read 24 December 2026: "All
// structured data (i.e. the main, Property, Lexeme, and EntitySchema namespaces) is released into the public domain
// under Creative Commons Zero."). Facts only: places, which list a cloud stands in, a magnitude and a distance where
// Wikidata has one. No picture, no map of the sky's light or dust, is read. Writes scripts/sky-near-clouds.json,
// which scripts/build-globe-sky.ts gives the sky's maker as the Sun's place's known clouds. The list is committed: run
// this only to renew it.
//
//   node scripts/fetch-sky-clouds.mjs [--keep <folder>] [--from <folder>]
//
// It asks Wikidata's query service six short questions, two seconds apart. `--keep` writes each answer into a
// folder; `--from` reads them from there instead of asking. Here in a cloud session run it with NODE_USE_ENV_PROXY=1.
//
// The list: { dark: [[longitude, latitude (degrees, in the galaxy's own co-ordinates), kind, cloud], ...],
//             pink: [[longitude, latitude, magnitude or 0, distance in kiloparsecs or 0], ...] }.
// A dark cloud's kind: 2 a dense clump within a cloud (the clumps of Dobashi and others' atlas of 2005, "TGU H… P…"),
// 1 a cloud of that atlas with no clump named (a thin one), 0 a cloud of the older lists made by eye (Lynds 1962,
// Hartley and others 1986, Feitzinger and Stüwe 1984, Barnard 1927): mostly small. `cloud`: the atlas' number of the
// cloud a clump belongs to (its name says it), so that the maker knows which clumps are one great cloud; 0 for the
// older lists. Sizes and darkness are not in Wikidata: the sky's maker sets them by rule, from how many clumps a
// cloud holds and how close together they stand (sky-known.ts).
// The glowing clouds: Sharpless' list of 1959, Rodgers, Campbell and Whiteoak's of 1960 and Gum's of 1955.
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const keep = arg('--keep'), from = arg('--from');
const SERVICE = 'https://query.wikidata.org/sparql';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RAD = Math.PI / 180;

async function ask(query) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const res = await fetch(`${SERVICE}?query=${encodeURIComponent(query)}`, { headers: { Accept: 'text/csv', 'User-Agent': 'sky-list-fetch/1.0' } });
      if (res.ok) return await res.text();
      console.error(`  HTTP ${res.status}, once more`);
    } catch (e) { console.error(`  ${e.message}, once more`); }
    await sleep(8000 * (attempt + 1));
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
  if (from) return table(readFileSync(join(from, name), 'utf8'));
  const body = await ask(query);
  if (keep) { mkdirSync(keep, { recursive: true }); writeFileSync(join(keep, name), body); }
  await sleep(2000);
  return table(body);
};

/** The galaxy's own longitude and latitude (degrees) of a place given by right ascension and declination (2000). */
const AXES = (() => {
  const dir = (ra, dec) => [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)];
  const x = dir(266.40499, -28.93617), z0 = dir(192.85948, 27.12825), d = x[0] * z0[0] + x[1] * z0[1] + x[2] * z0[2];
  let z = [z0[0] - d * x[0], z0[1] - d * x[1], z0[2] - d * x[2]];
  const l = Math.hypot(...z);
  z = z.map((v) => v / l);
  return { x, y: [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], z };
})();
function galactic(ra, dec) {
  const v = [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)];
  const dot = (a) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
  return [((Math.atan2(dot(AXES.y), dot(AXES.x)) / RAD) + 360) % 360, Math.asin(Math.max(-1, Math.min(1, dot(AXES.z)))) / RAD];
}
const id = (uri) => uri.split('/').pop();
const round = (v, n = 2) => Number(v.toFixed(n));

// ---- the dark clouds: P31 what a thing is (Q204194 a dark nebula), P6257 and P6258 where it stands, P528 its
// names in the lists.
const darkAt = await cached('dark.csv', 'SELECT ?s ?ra ?dec WHERE { ?s wdt:P31 wd:Q204194 ; wdt:P6257 ?ra ; wdt:P6258 ?dec . }');
const darkCodes = await cached('dark-codes.csv', 'SELECT ?s ?code WHERE { ?s wdt:P31 wd:Q204194 ; wdt:P528 ?code . }');
const kindOf = new Map(), cloudOf = new Map();
for (const r of darkCodes) {
  let k = -1;
  const atlas = /^TGU H(\d+)( P\d+)?$/.exec(r.code);
  if (atlas) { k = atlas[2] ? 2 : 1; cloudOf.set(id(r.s), Number(atlas[1])); }
  else if (/^(LDN|DCld|FEST|Barnard) /.test(r.code)) k = 0;
  if (k >= 0) kindOf.set(id(r.s), Math.max(k, kindOf.get(id(r.s)) ?? -1));
}
let dark = [];
const seen = new Set();
for (const r of darkAt) {
  const k = kindOf.get(id(r.s)), ra = Number(r.ra), dec = Number(r.dec);
  if (k === undefined || seen.has(id(r.s)) || !Number.isFinite(ra) || !Number.isFinite(dec) || r.ra === '' || r.dec === '') continue;
  seen.add(id(r.s));
  const [l, b] = galactic(ra, dec);
  dark.push([round(l), round(b), k, cloudOf.get(id(r.s)) ?? 0]);
}
// (One for those that share a place: the densest kind.)
dark.sort((a, b) => a[0] - b[0] || a[1] - b[1] || b[2] - a[2]);
const merged = [];
for (const c of dark) {
  let same = false;
  for (let i = merged.length - 1; i >= 0 && c[0] - merged[i][0] < 0.06; i--) {
    if (Math.abs(merged[i][1] - c[1]) < 0.05 && (c[0] - merged[i][0]) * Math.cos(c[1] * RAD) < 0.05) { merged[i][2] = Math.max(merged[i][2], c[2]); merged[i][3] = merged[i][3] || c[3]; same = true; break; }
  }
  if (!same) merged.push(c);
}
dark = merged;

// ---- the glowing clouds: Q11282 an H II region; P1215 a magnitude, with P1227 its band (Q4892529 the V band);
// P2583 a distance.
const pinkAt = await cached('hii.csv', 'SELECT ?s ?ra ?dec WHERE { ?s wdt:P31 wd:Q11282 ; wdt:P6257 ?ra ; wdt:P6258 ?dec . }');
const pinkCodes = await cached('hii-codes.csv', 'SELECT ?s ?code WHERE { ?s wdt:P31 wd:Q11282 ; wdt:P528 ?code . }');
const pinkMag = await cached('hii-mag.csv', 'SELECT ?s ?v ?band WHERE { ?s wdt:P31 wd:Q11282 ; p:P1215 ?st . ?st ps:P1215 ?v . OPTIONAL { ?st pq:P1227 ?band . } }');
const pinkDist = await cached('hii-dist.csv', 'SELECT ?s ?d ?unit WHERE { ?s wdt:P31 wd:Q11282 ; p:P2583 ?st . ?st psv:P2583 ?n . ?n wikibase:quantityAmount ?d ; wikibase:quantityUnit ?unit . }');
const listed = new Set(), named = new Set();
for (const r of pinkCodes) {
  if (/^(SH 2-|RCW |GUM |Gum )/.test(r.code)) listed.add(id(r.s));
  if (/^(NGC|IC|M) /.test(r.code)) named.add(id(r.s));
}
// (A magnitude is taken for a cloud with a name in the old catalogues of nebulae only, and only a bright one: the
// fainter ones in Wikidata are a star's within the cloud.)
const mag = new Map();
for (const r of pinkMag) {
  const v = Number(r.v);
  if (id(r.band ?? '') !== 'Q4892529' || !Number.isFinite(v) || v > 8.05 || !(named.has(id(r.s)) || listed.has(id(r.s)))) continue;
  mag.set(id(r.s), Math.min(v, mag.get(id(r.s)) ?? 99));
}
const KPC = { Q11929860: 1, Q12129: 1e-3, Q531: 3.0660e-4, Q3773454: 1e3 };
const dist = new Map();
for (const r of pinkDist) {
  const k = KPC[id(r.unit)], d = Number(r.d) * (k ?? NaN);
  if (Number.isFinite(d) && d > 0.05 && d < 20) dist.set(id(r.s), d);
}
const pink = [], seenPink = new Set();
for (const r of pinkAt) {
  const q = id(r.s), ra = Number(r.ra), dec = Number(r.dec);
  if (seenPink.has(q) || !(listed.has(q) || mag.has(q)) || !Number.isFinite(ra) || !Number.isFinite(dec) || r.ra === '' || r.dec === '') continue;
  seenPink.add(q);
  const [l, b] = galactic(ra, dec);
  pink.push([round(l), round(b), round(mag.get(q) ?? 0, 1), round(dist.get(q) ?? 0, 2)]);
}
pink.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

const counts = [0, 0, 0];
for (const c of dark) counts[c[2]]++;
console.log(`${dark.length} dark clouds (${counts[2]} dense clumps, ${counts[1]} thin clouds, ${counts[0]} of the older lists); ${pink.length} glowing clouds (${pink.filter((p) => p[2] > 0).length} with a magnitude, ${pink.filter((p) => p[3] > 0).length} with a distance)`);
const lines = (rows) => rows.map((r) => JSON.stringify(r)).join(',\n');
writeFileSync(join(root, 'scripts', 'sky-near-clouds.json'), `{"dark": [\n${lines(dark)}\n],\n"pink": [\n${lines(pink)}\n]}\n`);
