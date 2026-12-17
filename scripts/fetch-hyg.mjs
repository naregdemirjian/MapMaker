// Downloads the HYG star catalogue and converts the stars near the Sun into Map Maker's compact star
// format (data/stars/hyg-<radius>ly.json), one file for each radius asked for. The converted files are
// committed, so the app and the tests never need the network; run this only to update the data.
// hyg-100ly.json is the catalogue new star maps are made from; hyg-50ly.json is what star maps showed
// before file format 4, kept so those projects are upgraded exactly as they were.
//
//   node scripts/fetch-hyg.mjs [--from <folder with hyg_v44.csv.gz>] [--radius <light-years>[,<light-years>...]]
//
// Format "mapmaker-stars-1": positions are light-years from the Sun in galactic coordinates
// (x towards the galactic centre, y towards galactic longitude 90°, z towards the north galactic pole).
// Each star is [id, name, x, y, z, class, spectrum, absoluteMagnitude, systemId, designation]:
//   class        one letter: O B A F G K M (main classes), L T (brown dwarfs), W (white dwarf), ? (unknown)
//   systemId     the id of the system's primary star (its own id for single stars)
//   designation  the catalogue designation when the name is something else, otherwise ""
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = 'v4.4';
const FILE = 'hyg_v44.csv.gz';
const URL_ = `https://codeberg.org/astronexus/hyg/media/branch/main/data/hyg/CURRENT/${FILE}`;
const LY_PER_PARSEC = 3.2615637769;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'data', 'stars');
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const from = arg('--from');
const RADII = (arg('--radius') ?? '50,100').split(',').map(Number).filter((r) => r > 0).sort((a, b) => a - b);

const gz = from ? readFileSync(join(from, FILE)) : Buffer.from(await (async () => {
  const res = await fetch(URL_);
  if (!res.ok) throw new Error(`${FILE}: HTTP ${res.status}`);
  return res.arrayBuffer();
})());
const sha256 = createHash('sha256').update(gz).digest('hex');
const lines = gunzipSync(gz).toString('utf8').split(/\r?\n/).filter((l) => l.length);

/** One CSV line (the catalogue quotes its text fields). */
function parseLine(line) {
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

const header = parseLine(lines[0]);
const col = Object.fromEntries(header.map((h, i) => [h, i]));
const rows = lines.slice(1).map(parseLine).map((f) => Object.fromEntries(header.map((h) => [h, f[col[h]] ?? ''])));

// Equatorial (J2000) to galactic rotation (IAU 1958 system, Hipparcos constants).
const G = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.44482963, 0.7469822445],
  [-0.867666149, -0.1980763734, 0.4559837762],
];

const GREEK = {
  Alp: 'α', Bet: 'β', Gam: 'γ', Del: 'δ', Eps: 'ε', Zet: 'ζ', Eta: 'η', The: 'θ', Iot: 'ι', Kap: 'κ', Lam: 'λ', Mu: 'μ',
  Nu: 'ν', Xi: 'ξ', Omi: 'ο', Pi: 'π', Rho: 'ρ', Sig: 'σ', Tau: 'τ', Ups: 'υ', Phi: 'φ', Chi: 'χ', Psi: 'ψ', Ome: 'ω',
};
const SUPER = { 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };

function bayerName(r) {
  if (!r.bayer || !r.con) return '';
  const [letter, n] = r.bayer.split('-');
  return `${GREEK[letter] ?? letter}${n ? SUPER[n] ?? n : ''} ${r.con}`;
}

function designation(r) {
  if (r.gl) return r.gl.replace(/\s+/g, ' ').trim();
  if (r.hip) return `HIP ${r.hip}`;
  if (r.hd) return `HD ${r.hd}`;
  return `HYG ${r.id}`;
}

function classOf(spect) {
  const s = spect.trim();
  if (!s) return '?';
  if (/^(D|WD)/.test(s)) return 'W';
  const m = /^(?:esd|sd|d|g|c)?\s*([OBAFGKMLT])/i.exec(s);
  return m ? m[1].toUpperCase() : '?';
}

function convert(RADIUS) {
  const near = rows.filter((r) => r.dist !== '' && Number(r.dist) * LY_PER_PARSEC <= RADIUS);
  const byId = new Map(near.map((r) => [r.id, r]));
  const ownName = (r) => r.proper || bayerName(r) || (r.flam && r.con ? `${r.flam} ${r.con}` : '');

  const letterOf = (r) => 'ABCDEFGH'[Number(r.comp) - 1] ?? '';
  const named = near.map((r) => {
    const des = designation(r);
    let name = ownName(r);
    if (!name) {
      // A companion without a name of its own is named after its primary (Sirius B).
      const primary = r.comp_primary !== r.id ? byId.get(r.comp_primary) : null;
      const pn = primary ? ownName(primary) : '';
      name = pn && letterOf(r) && Number(r.comp) > 1 ? `${pn} ${letterOf(r)}` : des;
    }
    return { r, des, name, system: byId.has(r.comp_primary) ? r.comp_primary : r.id };
  });
  // Stars of one system that share a name (61 Cyg) are told apart by their component letters.
  const counts = new Map();
  for (const n of named) counts.set(`${n.system}|${n.name}`, (counts.get(`${n.system}|${n.name}`) ?? 0) + 1);
  for (const n of named) if (counts.get(`${n.system}|${n.name}`) > 1 && letterOf(n.r)) n.name = `${n.name} ${letterOf(n.r)}`;

  const stars = named.map(({ r, des, name, system }) => {
    const e = [Number(r.x), Number(r.y), Number(r.z)].map((v) => v * LY_PER_PARSEC);
    const [x, y, z] = G.map((row) => Math.round((row[0] * e[0] + row[1] * e[1] + row[2] * e[2]) * 1e4) / 1e4);
    const isSun = r.id === '0';
    return [
      Number(r.id), isSun ? 'Sun' : name, isSun ? 0 : x, isSun ? 0 : y, isSun ? 0 : z, classOf(r.spect), r.spect.trim(),
      Math.round(Number(r.absmag) * 100) / 100, Number(system), name === des || isSun ? '' : des,
    ];
  }).sort((a, b) => Math.hypot(a[2], a[3], a[4]) - Math.hypot(b[2], b[3], b[4]) || a[0] - b[0]);

  mkdirSync(outDir, { recursive: true });
  const file = join(outDir, `hyg-${RADIUS}ly.json`);
  writeFileSync(file, JSON.stringify({ format: 'mapmaker-stars-1', dataset: 'hyg', version: VERSION, radiusLy: RADIUS, frame: 'galactic', stars }).replace(/\],\[/g, '],\n['));
  console.log(`wrote ${file}: ${stars.length} stars within ${RADIUS} light-years`);
  return stars.length;
}

const counts = Object.fromEntries(RADII.map((r) => [r, convert(r)]));
const widest = RADII[RADII.length - 1];
const words = (r) => `${counts[r].toLocaleString('en-GB')} catalogued stars within ${r} light-years of the Sun (hyg-${r}ly.json)`;

const record = {
  id: 'hyg',
  name: 'HYG star database',
  version: VERSION,
  source: 'https://www.astronexus.com/projects/hyg (files from https://codeberg.org/astronexus/hyg)',
  licence: 'Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0)',
  credit: 'Star data: HYG database by David Nash (astronexus.com), CC BY-SA 4.0, combining the Hipparcos, Yale Bright Star and Gliese catalogues.',
  usedFor: `Nearby-stars maps: positions, names, spectral types and brightness of the ${RADII.map(words).join(', and of the ')}`,
  retrieved: new Date().toISOString().slice(0, 10),
  converted: `Stars within ${widest} light-years kept${RADII.length > 1 ? ` (and within ${RADII.slice(0, -1).join(', ')} in the smaller file${RADII.length > 2 ? 's' : ''})` : ''}; positions turned from equatorial parsecs to galactic light-years (rounded to 0.0001); display names composed from the catalogue's name fields.`,
  sources: [{ file: FILE, sha256 }],
};
const datasetsFile = join(root, 'data', 'datasets.json');
const all = existsSync(datasetsFile) ? JSON.parse(readFileSync(datasetsFile, 'utf8')) : [];
// The record keeps its place in the list.
const at = all.findIndex((d) => d.id === record.id);
if (at >= 0) all[at] = record; else all.push(record);
writeFileSync(datasetsFile, JSON.stringify(all, null, 2) + '\n');
console.log(`updated ${datasetsFile}`);
