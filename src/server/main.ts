// Entry point of the local data service. Starts the HTTP service on this computer and (with --open)
// opens the interface in the default browser.
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createAppServer } from './http.ts';

declare const __APP_VERSION__: string;
const version = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';

const args = process.argv.slice(2);
const arg = (name: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const port = Number(arg('--port') ?? process.env.MAPMAKER_PORT ?? 4317);
const projectsDir = arg('--projects') ?? process.env.MAPMAKER_PROJECTS ?? join(homedir(), 'Documents', 'Map Maker Projects');
const staticDir = arg('--static') ?? join(dirname(fileURLToPath(import.meta.url)), 'ui');

// Close-up terrain (D101): where downloaded tiles are kept and where they come from ("none" for the tests).
// Satellite photographs close in (D138): the same for their tiles.
const { server, registry, online } = createAppServer({ projectsDir, staticDir, appVersion: version, tileCacheDir: arg('--tile-cache'), tileSource: arg('--tile-source'), edgeSource: arg('--edge-source'), photoCacheDir: arg('--photo-cache'), photoSource: arg('--photo-source') });

function openBrowser(url: string) {
  const [cmd, cmdArgs] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try { spawn(cmd, cmdArgs as string[], { detached: true, stdio: 'ignore' }).unref(); } catch { /* the URL is printed anyway */ }
}

function listen(p: number, attempts = 10) {
  const running = () => {
    const url = `http://127.0.0.1:${p}/`;
    console.log(`Map Maker ${version} is running at ${url}`);
    console.log(`Projects folder: ${projectsDir}`);
    console.log('Keep this window open while you work. Close it to quit Map Maker.');
    if (args.includes('--open')) openBrowser(url);
  };
  server.once('error', (e: NodeJS.ErrnoException) => {
    // (D9031) Taken: this address is another's. (It was named and opened too, before the service's own.)
    server.off('listening', running);
    if (e.code === 'EADDRINUSE' && attempts > 0) listen(p + 1, attempts - 1);
    else { console.error(`Map Maker could not start: ${e.message}`); process.exit(1); }
  });
  server.listen(p, '127.0.0.1', running);
}

let leaving = false;
const shutdown = () => {
  if (leaving) return;
  leaving = true;
  // (D11000, D11002) What changed goes online before Map Maker quits (half a minute at most: the rest goes next time).
  const end = () => {
    registry.closeAll(true);
    server.close();
    process.exit(0);
  };
  void Promise.race([online.saveChanged(), new Promise((r) => setTimeout(r, 30_000))]).then(end, end);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('SIGHUP', shutdown); // Windows: the console window was closed

listen(port);
