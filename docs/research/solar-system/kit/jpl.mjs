// Our solar system's bodies held against JPL Horizons (D5002): how far each stands from its true place on a list of dates,
// in degrees along the ecliptic, the planets seen from the Sun, the moons from their planet. Needs curl and the network.
//   node docs/research/solar-system/kit/jpl.mjs [julian day …]     (another build's numbers: SOLAR=<its solar.ts>)
import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const { BODIES, MOONS, bodyAt, moonAt } = await import(pathToFileURL(resolve(process.env.SOLAR ?? 'src/space/solar.ts')).href);
// 10 August 1976, 1 January 2000 at noon, 24 January 2015 (Hubble's three shadows), 25 December 2026, 2100.
const dates = process.argv.slice(2).map(Number), JD = dates.length ? dates : [2443000.5, 2451545, 2457046.77, 2461399.5, 2488069.5];
const HORIZONS = { 1: 199, 2: 299, 3: 399, 4: 499, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 31: 301, 41: 401, 42: 402, 51: 501, 52: 502, 53: 503, 54: 504, 61: 606, 62: 602, 63: 605, 71: 703, 72: 704, 81: 801, 91: 901 };
/** Where a body stands from another (km, the ecliptic of 2000) on each date: [day, x, y, z]. */
const ask = (body, from) => new Promise((done) => {
  const q = { format: 'text', COMMAND: `'${body}'`, OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'", EPHEM_TYPE: "'VECTORS'", CENTER: `'500@${from}'`, TLIST: `'${JD.join(' ')}'`, TLIST_TYPE: "'JD'", REF_PLANE: "'ECLIPTIC'", REF_SYSTEM: "'ICRF'", OUT_UNITS: "'KM-D'", VEC_TABLE: "'1'", CSV_FORMAT: "'YES'" };
  execFile('curl', ['-sS', '-m', '40', '-G', 'https://ssd.jpl.nasa.gov/api/horizons.api', ...Object.entries(q).flatMap(([k, v]) => ['--data-urlencode', `${k}=${v}`])], (_, out) => {
    const m = /\$\$SOE\n([\s\S]*?)\$\$EOE/.exec(out ?? '');
    done(m ? m[1].trim().split('\n').map((l) => l.split(',')).map((c) => [c[0], c[2], c[3], c[4]].map(Number)) : null);
  });
});
const lon = (p) => (Math.atan2(p[1], p[0]) * 180) / Math.PI, off = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
const line = async (name, id, from, at) => {
  const rows = await ask(HORIZONS[id], from);
  console.log(name.padEnd(12), rows ? rows.map((r) => off(lon(at((r[0] - 2451545) / 36525)), lon(r.slice(1))).toFixed(1).padStart(8)).join('') : '  JPL gives no answer for these dates');
};
console.log(' '.repeat(12), JD.map((j) => new Date((j - 2440587.5) * 864e5).toISOString().slice(0, 7).padStart(8)).join(''), '  (degrees drawn too far on)');
for (const b of BODIES) if (HORIZONS[b.id]) await line(b.name, b.id, 10, (T) => bodyAt(b, T));
for (const m of MOONS) await line(`${m.name}${m.placed ? '' : ' (made up)'}`, m.id, HORIZONS[m.planet] < 10 ? HORIZONS[m.planet] * 100 + 99 : HORIZONS[m.planet], (T) => moonAt(m, T, [0, 0, 0], 'true'));
