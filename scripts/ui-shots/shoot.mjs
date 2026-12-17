// Before-and-after pictures of the interface for each step of the overhaul (plan D486, D494): the same scenes at the
// user's window size (1,916 × 1,118) and a laptop's (1,440 × 900), into one folder per run.
//
//   npm run build && node scripts/ui-shots/shoot.mjs <out folder> [scene ...]   (no scene: all; --big or --laptop: one size)
//
// Each scene builds its own project in a projects folder of its own (nothing of the user's is touched). A scene that
// fails is logged and skipped, so one broken screen never hides the others. Compare two runs with
// `python3 scripts/ui-shots/sheet.py <before> <after> <sheet.jpg>`.
import { join } from 'node:path';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import * as L from './lib.mjs';

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith('-') && (a.includes('/') || a.startsWith('.')));
if (!out) { console.log('usage: node scripts/ui-shots/shoot.mjs <out folder> [scene ...] [--big|--laptop]'); process.exit(1); }
const wanted = args.filter((a) => !a.startsWith('-') && a !== out);
const sizes = args.includes('--big') ? [['big', L.VIEWPORT]] : args.includes('--laptop') ? [['laptop', L.LAPTOP]] : [['big', L.VIEWPORT], ['laptop', L.LAPTOP]];
mkdirSync(out, { recursive: true });

const page = (id) => async (p) => L.gotoPage(p, id);
/** The scenes: a name, how to set it up from nothing, then the pictures (name → what to do before it). */
const SCENES = {
  // The Mongols example: an Earth map with history, events, a story.
  mongols: { setup: (p, base) => L.openExample(p, base, 'mongols'), shots: {
    map: page('map'), history: page('history'), timeline: page('timeline'), looks: page('looks'), shots: page('shots'), export: page('export'),
  } },
  solar: { setup: (p, base) => L.newProjectWithMap(p, base, 'Solar', 'solar'), shots: { map: page('map'), timeline: page('timeline'), shots: page('shots') } },
  customsolar: { setup: (p, base) => L.newProjectWithMap(p, base, 'Own system', 'customsolar'), shots: { map: page('map') } },
  galaxy: { setup: (p, base) => L.newProjectWithMap(p, base, 'Galaxy', 'galaxy'), shots: { map: page('map'), history: page('history') } },
  'galaxy-studio': { setup: async (p, base) => {
    await p.goto(base); await p.waitForFunction(() => !!window.__mapmaker);
    await p.getByTestId('project-new').click(); await p.getByTestId('project-name').fill('Galaxy design'); await p.getByTestId('project-create').click();
    await p.getByTestId('map-gallery').waitFor(); await p.getByTestId('new-map-galaxies').check(); await p.getByTestId('new-map-galaxy').check();
    await p.getByTestId('new-map-galaxy-studio').click(); await p.getByTestId('galaxy-studio').waitFor(); await L.wait(p, 6000);
  }, shots: { studio: async () => {} } },
  starmap: { setup: (p, base) => L.newProjectWithMap(p, base, 'Star map', 'starworld'), shots: { screen: async () => {} } },
  city: { setup: (p, base) => L.newProjectWithMap(p, base, 'City', 'city'), shots: { map: page('map'), looks: page('looks') } },
  planet: { setup: (p, base) => L.newProjectWithMap(p, base, 'Planet', 'sim'), shots: { studio: async (p) => L.wait(p, 4000) } },
  start: { setup: async (p, base) => { await p.goto(base); await p.waitForFunction(() => !!window.__mapmaker); await L.wait(p, 1500); }, shots: { projects: async () => {} } },
};

const browser = await L.launch();
const index = [];
let port = 4600;
try {
  for (const [name, sc] of Object.entries(SCENES)) {
    if (wanted.length && !wanted.includes(name)) continue;
    for (const [tag, vp] of sizes) {
      const server = await L.startServer(port++, `shots-${name}-${tag}`);
      const p = await L.newPage(browser, vp);
      try {
        const ok = await L.tryStep(`${name} (${tag}) set up`, () => sc.setup(p, server.base), 300000);
        if (!ok) continue;
        for (const [shot, before] of Object.entries(sc.shots)) {
          await L.tryStep(`${name}-${shot} (${tag})`, async () => {
            await before(p);
            const file = `${name}-${shot}-${tag}.jpg`;
            await p.screenshot({ path: join(out, file), type: 'jpeg', quality: 84, timeout: 120000 });
            index.push({ file, scene: name, shot, size: tag });
            console.log('shot', file);
          }, 120000);
        }
      } finally { await p.context().close(); server.stop(); }
    }
  }
} finally {
  await browser.close();
  // A run of some scenes keeps the other scenes' entries of an earlier run.
  const path = join(out, 'index.json');
  let old = [];
  try { old = JSON.parse(readFileSync(path, 'utf8')); } catch {}
  const mine = new Set(index.map((e) => e.file));
  writeFileSync(path, JSON.stringify([...old.filter((e) => !mine.has(e.file)), ...index], null, 1));
}
