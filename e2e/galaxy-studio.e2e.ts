// The Galaxy Studio (D384 on; plan D383, docs/research/galaxy-studio/PLAN.md). Run after building:
//   node --disable-warning=ExperimentalWarning e2e/galaxy-studio.e2e.ts
// First, today's galaxies drawn by the graphics card at three views, against the pictures kept when the studio began
// (D384: the same within half a level in 255 on average; their numbers are checked in Node, test/galaxy-legacy.test.ts).
// GALAXY_FINGERPRINTS=write keeps new pictures (only with a decision entry saying why). Then the studio, clicked through
// at the user's window size (1,916 × 1,118) with small pictures of each screen in e2e/output/galaxy-studio.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync, inflateSync } from 'node:zlib';
import { Harness, ROOT, encodePng } from './harness.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const h = new Harness('galaxy-studio', 4431);
const REF = join(ROOT, 'e2e', 'reference', 'galaxy-stills');
const WRITE = process.env.GALAXY_FINGERPRINTS === 'write';
const ONLY = process.env.GALAXY_STUDIO_ONLY;

const GALAXIES: Array<[string, Record<string, unknown>]> = [
  ['milkyway', { kind: 'milkyway', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true }],
  ['own-default', { kind: 'invented', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true }],
  ['own-two-arms', { kind: 'invented', seed: 3, systems: 600, arms: 2, pitch: 14, radiusLy: 50000, bar: false }],
];
const VIEWS: Array<[string, Record<string, unknown>]> = [
  ['above', { lon: -60, lat: 89.9, zoom: 0, rotation: 0, projection: 'equirectangular' }],
  ['tilted', { lon: -60, lat: 28, zoom: 0, rotation: 0, projection: 'equirectangular' }],
  ['side', { lon: -60, lat: 0, zoom: 0, rotation: 0, projection: 'equirectangular' }],
];
const W = 240, H = 150;

async function main(): Promise<void> {
  await h.open();
  const { page } = h;

  if (!ONLY || ONLY === 'stills') await h.step('today\'s galaxies drawn by the graphics card as when the studio began: three galaxies, three views (D384)', async () => {
    mkdirSync(REF, { recursive: true });
    const report: string[] = [];
    for (const [gname, g] of GALAXIES) for (const [vname, cam] of VIEWS) {
      const rgb = await h.hook<number[] | null>('galaxyStill', g, cam, W, H, 12);
      assert.ok(rgb, 'the test browser draws the galaxy in three dimensions');
      const now = Uint8Array.from(rgb), file = join(REF, `${gname}-${vname}.rgb.z`);
      writeFileSync(join(h.out, `still-${gname}-${vname}.png`), encodePng(W, H, now));
      if (WRITE) { writeFileSync(file, deflateSync(now)); continue; }
      assert.ok(existsSync(file), `a kept picture of ${gname} ${vname}`);
      const kept = inflateSync(readFileSync(file));
      const hash = (b: Uint8Array) => createHash('sha256').update(b).digest('hex').slice(0, 16);
      let sum = 0, most = 0;
      for (let i = 0; i < now.length; i++) { const d = Math.abs(now[i] - kept[i]); sum += d; most = Math.max(most, d); }
      const mean = sum / now.length;
      report.push(`${gname} ${vname}: ${hash(now) === hash(kept) ? 'identical' : `mean ${mean.toFixed(3)}, most ${most}`}`);
      assert.ok(mean <= 0.5, `${gname} from ${vname}: on average ${mean.toFixed(3)} levels from the kept picture (at most 0.5)`);
    }
    console.log(report.join('; '));
  });
}

main().then(() => h.finish(), (e) => h.finish(e));
