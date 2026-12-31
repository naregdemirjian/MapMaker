// Builds the two runnable parts of Map Maker:
//   dist/ui/      the browser interface (React + map engine), one bundled script, the planet engine's worker, the finer heights' worker
//                 and the globe (D444: its own script, loaded when its studio first opens)
//   dist/server.mjs  the local data service (Node built-ins only, no native modules)
//   dist/desktop/main.mjs  the desktop app (Electron main process hosting the same service)
// Both are self-contained, so the dist folder runs on any machine with Node.js >= 22.18.
import { build } from 'esbuild';
import { mkdirSync, copyFileSync, writeFileSync, readFileSync, cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
mkdirSync(join(out, 'ui'), { recursive: true });

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const define = { __APP_VERSION__: JSON.stringify(pkg.version) };

await build({
  entryPoints: [join(root, 'src/ui/main.tsx')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'chrome120',
  outfile: join(out, 'ui/app.js'),
  sourcemap: true,
  jsx: 'automatic',
  define: { ...define, 'process.env.NODE_ENV': '"production"' },
  logLevel: 'warning',
});

// The planetary engine's worker (D152): its stages run off the interface's thread.
await build({
  entryPoints: [join(root, 'src/planet/worker/entry.ts')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'chrome120',
  outfile: join(out, 'ui/planet-worker.js'),
  sourcemap: true,
  define,
  logLevel: 'warning',
});

// The worker that makes the Earth's finer heights (D357): tiles decoded and grids built off the interface's thread.
await build({
  entryPoints: [join(root, 'src/terrain/detail-worker.ts')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'chrome120',
  outfile: join(out, 'ui/detail-worker.js'),
  sourcemap: true,
  define,
  logLevel: 'warning',
});
// (Map Studio, D4004) The worker that colours the Earth's finer heights for the satellite colours.
await build({
  entryPoints: [join(root, 'src/terrain/mapcolour-worker.ts')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'chrome120',
  outfile: join(out, 'ui/mapcolour-worker.js'),
  sourcemap: true,
  define,
  logLevel: 'warning',
});

// (Map Studio, D4032) The worker that finds where people would live on a planet's land, for its city lights on the globe.
await build({
  entryPoints: [join(root, 'src/terrain/settle-worker.ts')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'chrome120',
  outfile: join(out, 'ui/settle-worker.js'),
  sourcemap: true,
  define,
  logLevel: 'warning',
});

// (Map Studio, D4040) The worker that builds a planet's land from pieces of the real Earth, and lays its close-ups.
await build({
  entryPoints: [join(root, 'src/planet/real-land/worker.ts')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'chrome120',
  outfile: join(out, 'ui/land-worker.js'),
  sourcemap: true,
  define,
  logLevel: 'warning',
});

// (Flat maps, D8040) The worker that lays a great city's main roads and builds its quarters in the background.
await build({
  entryPoints: [join(root, 'src/domain/flat-town-worker.ts')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'chrome120',
  outfile: join(out, 'ui/town-worker.js'),
  sourcemap: true,
  define,
  logLevel: 'warning',
});

// (Globe, D1186) The worker that makes the sky a planet sees from its place in a galaxy of the user's own.
await build({
  entryPoints: [join(root, 'src/globe3d/sky-worker.ts')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'chrome120',
  outfile: join(out, 'ui/sky-worker.js'),
  sourcemap: true,
  define,
  logLevel: 'warning',
});

// The globe (D444): its own bundle, loaded only when the Globe studio first opens (the app's own does not grow).
await build({
  entryPoints: [join(root, 'src/globe3d/entry.ts')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'chrome120',
  outfile: join(out, 'ui/globe3d.js'),
  sourcemap: true,
  define,
  logLevel: 'warning',
});

await build({
  entryPoints: [join(root, 'src/server/main.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  outfile: join(out, 'server.mjs'),
  sourcemap: true,
  define,
  logLevel: 'warning',
});

// The desktop app's main process (Electron). Electron itself is provided at run time.
await build({
  entryPoints: [join(root, 'src/desktop/main.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  outfile: join(out, 'desktop/main.mjs'),
  external: ['electron'],
  sourcemap: true,
  define,
  logLevel: 'warning',
});

// (D503) The desktop window's preload: the page's one call into it, the interface size (sandboxed: CommonJS).
await build({
  entryPoints: [join(root, 'src/desktop/preload.ts')],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  target: 'node22',
  outfile: join(out, 'desktop/preload.cjs'),
  external: ['electron'],
  logLevel: 'warning',
});

copyFileSync(join(root, 'src/ui/index.html'), join(out, 'ui/index.html'));
copyFileSync(join(root, 'src/ui/styles.css'), join(out, 'ui/styles.css'));
// (D482) The star map's screen has its style sheet of its own, kept inside that screen.
copyFileSync(join(root, 'src/ui/star/star.css'), join(out, 'ui/star.css'));
// Map data (Natural Earth basemap and the dataset licence records) is served with the interface.
cpSync(join(root, 'data'), join(out, 'ui/data'), { recursive: true });
writeFileSync(join(out, 'BUILD.txt'), `Map Maker ${pkg.version}\nBuilt ${new Date().toISOString()}\n`);
console.log('Built dist/ui/app.js, dist/ui/planet-worker.js, dist/ui/detail-worker.js, dist/ui/globe3d.js, dist/server.mjs and dist/desktop/main.mjs');
