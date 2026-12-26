// Fetches the stars within 50 light-years of the Sun for the globe's own view from far out (D1188), from Wikidata, whose
// structured data is in the public domain (CC0: https://www.wikidata.org/wiki/Wikidata:Licensing). Writes
// data/stars/near-free-50ly.json, in the form of the space maps' own list ("mapmaker-stars-1", scripts/fetch-stars.mjs),
// so that the same reader and the same drawing take it. The list is committed: run this only to renew it.
//
//   node scripts/fetch-near-stars.mjs [--keep <folder>] [--from <folder>] [--out <file>]
//
// It asks Wikidata's query service seven short questions, a second apart: everything with a parallax (P2214) of more than
// 65.2 thousandths of a second of arc: where it stands (P6257, P6258), its brightness in the bands V, G and J (P1215, P1227), its
// kind of spectrum (P215), what it is (P31), its name, its numbers in the known lists (P528), and what goes round it (P398). `--keep` writes the answers into a
// folder, `--from` reads them from there. Here in a cloud session run it with NODE_USE_ENV_PROXY=1.
//
// What is made of it: no planets, no brown dwarfs, no galaxies; a star listed twice once; a pair listed as a whole besides its
// two stars left out, its name given to them. The light in yellow-green (V) as listed, or from the Gaia satellite's band and
// an infrared one by a curve through the stars that have all three. Stars that stand together are one system. The numbers are
// Wikidata's own (a star keeps its number), the Sun's is 0.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const keep = arg('--keep'), from = arg('--from'), OUT = arg('--out') ?? join(root, 'data', 'stars', 'near-free-50ly.json');
const RADIUS_LY = 50, LY = 3.261563777, RAD = Math.PI / 180, BANDS = { V: 'Q4892529', G: 'Q66659648', J: 'Q15991308' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ask(name, query) {
  if (from) return readFileSync(join(from, `${name}.csv`), 'utf8');
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const res = await fetch(`https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`, { headers: { Accept: 'text/csv', 'User-Agent': 'sky-list-fetch/1.0' } });
      if (res.ok) { const body = await res.text(); if (keep) { mkdirSync(keep, { recursive: true }); writeFileSync(join(keep, `${name}.csv`), body); } await sleep(1000); return body; }
      console.error(`  ${name}: HTTP ${res.status}, once more`);
    } catch (e) { console.error(`  ${name}: ${e.message}, once more`); }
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
const table = (csv) => { const lines = csv.split(/\r?\n/).filter((l) => l.length), head = cells(lines[0]); return lines.slice(1).map((l) => Object.fromEntries(cells(l).map((v, i) => [head[i], v]))); };
const id = (url) => (url ?? '').split('/').pop();

// ---- ask
const near = `?s wdt:P2214 ?p . FILTER(?p > ${(1000 * LY / RADIUS_LY - 0.03).toFixed(2)} && ?p < 800)`;
const items = new Map(), of = (r) => { const k = id(r.s); let it = items.get(k); if (!it) items.set(k, (it = { q: k, p: [], ra: [], dec: [], V: [], G: [], J: [], spec: new Set(), types: new Set(), codes: [], name: '', kids: new Set() })); return it; };
for (const r of table(await ask('places', `SELECT ?s ?p ?ra ?dec WHERE { ${near} ?s wdt:P6257 ?ra ; wdt:P6258 ?dec . }`))) { const it = of(r); it.p.push(r.p); it.ra.push(r.ra); it.dec.push(r.dec); }
const known = (r) => items.get(id(r.s));
for (const r of table(await ask('mags', `SELECT ?s ?mag ?band WHERE { ${near} ?s p:P1215 ?st . ?st ps:P1215 ?mag . OPTIONAL { ?st pq:P1227 ?band . } }`))) for (const b of 'VGJ') if (id(r.band) === BANDS[b]) known(r)?.[b].push(Number(r.mag));
for (const r of table(await ask('kinds', `SELECT ?s ?spec WHERE { ${near} ?s wdt:P215 ?spec . }`))) known(r)?.spec.add(r.spec);
for (const r of table(await ask('types', `SELECT ?s ?t ?tLabel WHERE { ${near} ?s wdt:P31 ?t . SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }`))) known(r)?.types.add(r.tLabel);
for (const r of table(await ask('names', `SELECT ?s ?name ?lang WHERE { ${near} ?s rdfs:label ?name . BIND(LANG(?name) AS ?lang) FILTER(?lang IN ("en", "mul")) }`))) { const it = known(r); if (it && (r.lang === 'en' || !it.name)) it.name = r.name; }
for (const r of table(await ask('codes', `SELECT ?s ?code WHERE { ${near} ?s wdt:P528 ?code . FILTER(REGEX(?code, "^(Gl|GJ|HD|HIP|Gliese|HR) ")) }`))) known(r)?.codes.push(r.code);
for (const r of table(await ask('children', `SELECT ?s ?child WHERE { ${near} ?s wdt:P398 ?child . }`))) known(r)?.kids.add(id(r.child));

// ---- names as people write them ("* tet Per B": Theta Persei B)
const GREEK = { alf: 'Alpha', bet: 'Beta', gam: 'Gamma', del: 'Delta', eps: 'Epsilon', zet: 'Zeta', eta: 'Eta', tet: 'Theta', iot: 'Iota', kap: 'Kappa', lam: 'Lambda', mu: 'Mu', nu: 'Nu', ksi: 'Xi', omi: 'Omicron', pi: 'Pi', rho: 'Rho', sig: 'Sigma', tau: 'Tau', ups: 'Upsilon', phi: 'Phi', chi: 'Chi', psi: 'Psi', ome: 'Omega' };
const GENITIVE = {
  And: 'Andromedae', Ant: 'Antliae', Aps: 'Apodis', Aqr: 'Aquarii', Aql: 'Aquilae', Ara: 'Arae', Ari: 'Arietis', Aur: 'Aurigae', Boo: 'Boötis', Cae: 'Caeli', Cam: 'Camelopardalis', Cnc: 'Cancri', CVn: 'Canum Venaticorum', CMa: 'Canis Majoris', CMi: 'Canis Minoris',
  Cap: 'Capricorni', Car: 'Carinae', Cas: 'Cassiopeiae', Cen: 'Centauri', Cep: 'Cephei', Cet: 'Ceti', Cha: 'Chamaeleontis', Cir: 'Circini', Col: 'Columbae', Com: 'Comae Berenices', CrA: 'Coronae Australis', CrB: 'Coronae Borealis', Crv: 'Corvi', Crt: 'Crateris',
  Cru: 'Crucis', Cyg: 'Cygni', Del: 'Delphini', Dor: 'Doradus', Dra: 'Draconis', Equ: 'Equulei', Eri: 'Eridani', For: 'Fornacis', Gem: 'Geminorum', Gru: 'Gruis', Her: 'Herculis', Hor: 'Horologii', Hya: 'Hydrae', Hyi: 'Hydri', Ind: 'Indi', Lac: 'Lacertae', Leo: 'Leonis',
  LMi: 'Leonis Minoris', Lep: 'Leporis', Lib: 'Librae', Lup: 'Lupi', Lyn: 'Lyncis', Lyr: 'Lyrae', Men: 'Mensae', Mic: 'Microscopii', Mon: 'Monocerotis', Mus: 'Muscae', Nor: 'Normae', Oct: 'Octantis', Oph: 'Ophiuchi', Ori: 'Orionis', Pav: 'Pavonis', Peg: 'Pegasi',
  Per: 'Persei', Phe: 'Phoenicis', Pic: 'Pictoris', Psc: 'Piscium', PsA: 'Piscis Austrini', Pup: 'Puppis', Pyx: 'Pyxidis', Ret: 'Reticuli', Sge: 'Sagittae', Sgr: 'Sagittarii', Sco: 'Scorpii', Scl: 'Sculptoris', Sct: 'Scuti', Ser: 'Serpentis', Sex: 'Sextantis', Tau: 'Tauri',
  Tel: 'Telescopii', Tri: 'Trianguli', TrA: 'Trianguli Australis', Tuc: 'Tucanae', UMa: 'Ursae Majoris', UMi: 'Ursae Minoris', Vel: 'Velorum', Vir: 'Virginis', Vol: 'Volantis', Vul: 'Vulpeculae',
};
function said(name) {
  const s = name.replace(/^\*+\s*/, '').replace(/\s+/g, ' ').trim(), g = /^([a-z]{2,3})\.?\s?0?(\d{0,2}) ([A-Z][A-Za-z]{2})(?: ([A-D]))?$/.exec(s), f = /^(\d{1,3}) ([A-Z][A-Za-z]{2})(?: ([A-D]))?$/.exec(s), v = /^([A-Z]{1,2}|V\d{3,4}) ([A-Z][A-Za-z]{2})(?: ([A-D]))?$/.exec(s);
  if (g && GREEK[g[1]] && GENITIVE[g[3]]) return `${GREEK[g[1]]}${g[2]} ${GENITIVE[g[3]]}${g[4] ? ` ${g[4]}` : ''}`;
  if (f && GENITIVE[f[2]]) return `${f[1]} ${GENITIVE[f[2]]}${f[3] ? ` ${f[3]}` : ''}`;
  if (v && GENITIVE[v[2]]) return `${v[1]} ${GENITIVE[v[2]]}${v[3] ? ` ${v[3]}` : ''}`;
  return s.replace(/['’]s star$/i, "'s Star").replace(/^(Gliese|GJ|HD|HR|BD|CD) ?([-+]?\d[\d\s.+-]*?)([A-D])$/, '$1 $2 $3').replace(/\s+/g, ' ');
}
/** The names people have for stars Wikidata lists by their letter; the letter is then their other name. */
const CALLED = {
  'Alpha Ophiuchi': 'Rasalhague', 'Alpha Cephei': 'Alderamin', 'Iota Ursae Majoris': 'Talitha', 'Eta Boötis': 'Muphrid', 'Gamma Virginis': 'Porrima', 'Gamma Cephei': 'Errai', 'Delta Capricorni': 'Deneb Algedi', 'Beta Aquilae': 'Alshain', 'Alpha Fornacis': 'Dalim',
  'Beta Virginis': 'Zavijava', 'Upsilon Andromedae': 'Titawin', 'Pi3 Orionis': 'Tabit', 'Delta Eridani': 'Rana', 'Xi Ursae Majoris': 'Alula Australis', 'Omicron2 Eridani': 'Keid', 'Sigma Draconis': 'Alsafi', 'Eta Cassiopeiae': 'Achird', 'Gl 860': 'Kruger 60',
};
/** ...and the letters of those Wikidata lists by such a name. */
const LETTERED = { Sirius: 'Alpha Canis Majoris', Procyon: 'Alpha Canis Minoris', Vega: 'Alpha Lyrae', Altair: 'Alpha Aquilae', Arcturus: 'Alpha Boötis', Capella: 'Alpha Aurigae', Pollux: 'Beta Geminorum', Fomalhaut: 'Alpha Piscis Austrini', Denebola: 'Beta Leonis', Alchiba: 'Alpha Corvi' };
/**
 * A star that only has a number for a name: by its number in the list of near stars everybody uses (Gliese's: "Gl 681", its later part "GJ 1061"),
 * else by Draper's or the Hipparcos satellite's, else as it is; the one before is then its other name.
 */
const wordless = (n) => !/[a-zà-ž]{3}/.test(n.replace(/^Gliese /, ''));
function numberOf(name, codes) {
  const all = [name.replace(/^Gliese /, 'GJ '), ...codes], of = (r) => all.filter((c) => r.test(c)).sort((a, b) => parseFloat(a.replace(/^\D+/, '')) - parseFloat(b.replace(/^\D+/, '')))[0];
  const gj = of(/^(GJ|Gl) \d/)?.replace(/^(GJ|Gl) /, ''), one = gj ? `${parseFloat(gj) < 1000 ? 'Gl' : 'GJ'} ${gj}` : of(/^HD \d/) ?? of(/^HIP \d/), letter = letterOf(name) || letterOf(one ?? '');
  return one ? plain(one) + (letter && ` ${letter}`) : name;
}
/** The letter a star of a pair has at its name's end ('' none), and the name without it. */
const letterOf = (n) => /\s([A-D])$/.exec(n)?.[1] ?? '', plain = (n) => n.replace(/\s[A-D]$/, '');
/** A number from a catalogue, not a name anyone says. */
const numbered = (n) => /^(Gl|GJ|HD|HIP|UCAC|2MASS|TYC|WISE|SCR|LSPM|USNO|Gaia|DENIS|APMPM|CCDM|WDS|BU |SDSS|1R|LP |L |G |LHS|LTT|NLTT|PM |UPM|2MUCD|IRAS|SIPS|ADS)/.test(n) || !n;

// ---- sift
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : 0.5 * (s[s.length / 2 - 1] + s[s.length / 2]); };
const exact = (a) => Number([...a].sort((x, y) => y.length - x.length)[0]);
const NOT_STARS = /exoplanet|super-Earth|Jupiter|planet|galaxy|artifact|nebula|cluster|brown dwarf|substellar|quasar/i;
const all = [...items.values()].map((it) => ({ ...it, name: said(it.name || it.q) })).map((it) => (wordless(it.name) ? { ...it, was: it.name, name: numberOf(it.name, it.codes) } : it));
/** V from the bands G and J: a curve of the third degree through the stars that have all three (least squares). */
const curve = (() => {
  const pts = all.filter((s) => s.V.length && s.G.length && s.J.length).map((s) => [median(s.G) - median(s.J), median(s.V) - median(s.G)]).filter(([x, y]) => x > -0.5 && x < 5 && y > -0.5 && y < 4), n = 4, A = Array.from({ length: n }, () => new Float64Array(n + 1));
  for (const [x, y] of pts) for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += x ** (i + j); A[i][n] += y * x ** i; }
  for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; for (let k = 0; k < n; k++) if (k !== i) { const f = A[k][i] / A[i][i]; for (let j = i; j <= n; j++) A[k][j] -= f * A[i][j]; } }
  const c = A.map((r, i) => r[n] / r[i]), at = (x) => c[0] + c[1] * x + c[2] * x * x + c[3] * x ** 3;
  console.log(`V from G and J by ${pts.length} stars, off by ${median(pts.map(([x, y]) => Math.abs(at(x) - y))).toFixed(3)} in the middle`);
  return at;
})();
// Equatorial (J2000) to galactic axes (the IAU rotation).
const GAL = [[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.44482963, 0.7469822445], [-0.867666149, -0.1980763734, 0.4559837762]];
const count = { all: all.length, 'no star': 0, 'no light known': 0, 'too far': 0, 'listed twice': 0 };
let stars = [];
for (const s of all) {
  const kinds = [...s.spec];
  if ([...s.types].some((t) => NOT_STARS.test(t)) || (/\s[b-h]$|[A-D\d][b-h]$/.test(s.name)) || (kinds.length && kinds.every((k) => /^[a-z]*[LTY]\d/.test(k)))) { count['no star']++; continue; }
  const v = s.V.length ? median(s.V) : s.G.length ? median(s.G) + (s.J.length ? curve(median(s.G) - median(s.J)) : 0.9) : NaN, p = exact(s.p), ra = exact(s.ra) * RAD, dec = exact(s.dec) * RAD;
  if (!Number.isFinite(v)) { count['no light known']++; continue; }
  const r = (1000 / p) * LY, u = [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)], M = v + 5 * Math.log10(p / 100);
  if (r > RADIUS_LY || M > 20.5) { count['too far']++; continue; }
  // (Its spectrum: the shortest that names a class and says how large it is, else any that names a class; else by its light: the smallest stars are red.)
  const class1 = kinds.filter((k) => /^(sd|d|esd)?[OBAFGKM]|^D[ABOQZCX]/.test(k)).sort((a, b) => Number(/V|I|^D/.test(b)) - Number(/V|I|^D/.test(a)) || a.length - b.length)[0];
  stars.push({ ...s, v, M, r, u, x: GAL.map((g) => (g[0] * u[0] + g[1] * u[1] + g[2] * u[2]) * r), sp: (class1 ?? (M > 8.5 ? 'M' : M > 6 ? 'K' : M > 4.5 ? 'G' : 'F')).replace(/\s+/g, ''), system: 0 });
}
stars.sort((a, b) => a.v - b.v || a.q.localeCompare(b.q));
/** How far apart two stars are on the sky (seconds of arc). */
const apart = (a, b) => 2 * Math.asin(Math.min(1, 0.5 * Math.hypot(a.u[0] - b.u[0], a.u[1] - b.u[1], a.u[2] - b.u[2]))) / RAD * 3600;
const byU = [...stars].sort((a, b) => a.u[2] - b.u[2]), beside = new Map(stars.map((s) => [s, []]));
byU.forEach((a, i) => { for (let j = i + 1; j < byU.length && byU[j].u[2] - a.u[2] < 0.021; j++) { const b = byU[j], d = apart(a, b); if (d < 8 || (d < 60 && plain(a.name) === plain(b.name)) || (d < 4300 && Math.abs(a.r - b.r) < 0.06 * a.r && (d * a.r) / 206265 < 0.2)) { beside.get(a).push([b, d]); beside.get(b).push([a, d]); } } });
const gone = new Set(), WHOLE = /double star|binary|multiple star|triple star|star system/;
for (const s of stars) {
  if (gone.has(s) || letterOf(s.name)) continue;
  const here = beside.get(s).filter(([o, d]) => !gone.has(o) && d < 60);
  // (A star that is there again by its own name in the pair, or as good as in the same place and as bright.)
  const again = here.filter(([o, d]) => Math.abs(o.v - s.v) < 0.95 && (d < 3 || letterOf(o.name) === 'A')).sort((a, b) => a[1] - b[1]);
  if (!again.length) continue;
  const first = again[0][0], others = here.filter(([o]) => !again.some(([x]) => x === o));
  if (letterOf(first.name) && (others.length || [...s.types].some((t) => WHOLE.test(t)))) {
    gone.add(s);
    // (The pair's name, without letter, for its first star; the others by its name and their letters.)
    if (!numbered(s.name) || numbered(first.name)) { for (const [o] of here) if (letterOf(o.name) && letterOf(o.name) !== 'A') o.name = `${s.name} ${letterOf(o.name)}`; first.name = s.name; }
  } else for (const [o, d] of again) if (d < 3) gone.add(o);
}
count['listed twice'] = gone.size;
stars = stars.filter((s) => !gone.has(s));
let drawn = 0;
// ---- systems: the brightest is the first, the others are its companions, named after it where they have only a number
for (const s of stars) {
  if (s.system) continue;
  const reach = [s], num = (x) => Number(x.q.slice(1));
  for (let i = 0; i < reach.length; i++) for (const [o] of beside.get(reach[i])) if (!gone.has(o) && !reach.includes(o) && !o.system) reach.push(o);
  if (reach.length > 1 && letterOf(s.name) === 'A') s.name = plain(s.name);
  const taken = new Set(reach.map((o) => letterOf(o.name)).filter(Boolean));
  for (const o of reach.slice(1)) {
    o.system = num(s);
    // (Two that stand within two minutes of arc go round each other: as far off as the brighter, whatever each was measured at.)
    if (apart(o, s) < 120 && o.r !== s.r) { if (Math.abs(o.r - s.r) > 0.3) drawn++; o.M += 5 * Math.log10(o.r / s.r); o.x = o.x.map((v) => (v * s.r) / o.r); o.r = s.r; }
    if (((numbered(o.name) && !numbered(s.name)) || o.name === s.name) && !letterOf(s.name)) { const l = [...'BCDEF'].find((x) => !taken.has(x)); if (l) { taken.add(l); o.name = `${s.name} ${l}`; } }
  }
}
// (A first star, by a pair's name alone.)
const names = new Set(stars.map((s) => s.name));
for (const s of stars) if (letterOf(s.name) === 'A' && !names.has(plain(s.name))) s.name = plain(s.name);
// (By the name people have for it, and the other beside it; a companion's after its first star's.)
for (const s of stars) { const p = plain(s.name), l = s.name.slice(p.length); s.alt = CALLED[p] ? s.name : LETTERED[p] ? LETTERED[p] + l : s.was && plain(s.was) !== p ? s.was : ''; if (CALLED[p]) s.name = CALLED[p] + l; }
// (A number two stars claim is the brighter one's.)
for (const s of stars) if (s.was && stars.some((o) => o !== s && o.name === s.name && (o.v < s.v || !o.was))) { s.name = s.was; s.alt = ''; }
stars.sort((a, b) => a.r - b.r || a.v - b.v);
const round = (v, k) => Math.round(v * k) / k;
const list = [[0, 'Sol', 0, 0, 0, 4.83, 'G2V', 0, ''], ...stars.map((s) => [Number(s.q.slice(1)), s.name, round(s.x[0], 1000), round(s.x[1], 1000), round(s.x[2], 1000), round(s.M, 100), s.sp, s.system, s.alt])];
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `{"format":"mapmaker-stars-1","radiusLy":${RADIUS_LY},"axes":"galactic","source":"Wikidata (https://www.wikidata.org), its query service, public domain (CC0)","stars":[\n${list.map((s) => JSON.stringify(s)).join(',\n')}\n]}\n`);
console.log(count, `${drawn} companions drawn to their first star's distance by more than 0.3 light-years; ${list.length} stars, ${list.filter((s) => !s[7]).length} systems`);
