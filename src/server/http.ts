// The local data service's HTTP interface. It listens on this computer only (127.0.0.1) and is the
// only thing that writes to project databases. In the later Electron build, the same handlers move
// behind Electron's internal messaging; nothing else changes.
import { cpus as cpus_, totalmem } from 'node:os';
import { createServer, type IncomingMessage, type ServerResponse, type Server } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, renameSync, openSync, writeSync, closeSync } from 'node:fs';
import { join, extname, dirname, isAbsolute } from 'node:path';
import { spawn } from 'node:child_process';
import { ProjectRegistry, PLAN_FILE } from './projects.ts';
import { writeGeoPackage, type GpkgLayerIn, type GpkgWritten } from './gpkg.ts';
import { startJob, writeFrame, writeEncodedFrame, writeEncodedTiff, writeSvgFrame, writeVideoBytes, repeatFrame, finishJob, abortJob, type ExportJob, type ExportSettings } from '../export/writer.ts';
import { saveAsset, serveAsset } from './assets.ts';
import { SharedLibrary } from './library.ts';
import { PosterFile, TileSetFile, type PosterSettings } from '../export/poster-file.ts';
import { FOUNDATION_LIMIT, readFoundation, saveFoundation, RELIEF_LIMIT, readRelief, saveRelief } from './foundations.ts';
import { CloseupStore, CLOSE_TILE_LIMIT } from './closeups.ts';
import { readKept, changeKept } from './kept-settings.ts';
import { Presence } from './presence.ts';
import { OnlineSaving, findDrives } from './online.ts';
import { TerrainPreparer, OWN_MIN_ZOOM, type PrepareRequest } from './terrain-prepare.ts';
import { EdgeTiles, EDGE_MAX_ZOOM, MAPTERHORN, askTile, shippedMends } from './edge-tiles.ts';
import { EXAMPLES } from '../examples/index.ts';
import { startStill, writeStillRows, finishStill, abortStill, type StillJob, type StillSettings } from '../export/still.ts';
import type { RowDiff } from '../world-model/schema.ts';
import { LinkStore, LinkError, Programs, openWith, systemOpen, systemProgramPicker, sameStat, statOf } from './linked.ts';

export interface ServerOptions {
  projectsDir: string; staticDir: string; appVersion: string;
  /**
   * Close-up terrain (D101): where downloaded Terrain Tiles are kept (default: a hidden folder in the
   * projects folder), and where they come from ('none': only those kept are served, for the tests).
   */
  tileCacheDir?: string; tileSource?: string;
  /** (D2001) Where the land at the Earth's edges comes from ('none': only what is kept; so too by itself where `tileSource` is given: tests never reach the network). */
  edgeSource?: string;
  /**
   * Satellite photographs close in (D138): where downloaded picture tiles are kept (default: a hidden folder in
   * the projects folder), and where they come from ('none': only those kept are served, for the tests).
   */
  photoCacheDir?: string; photoSource?: string;
  /** Planets' close-ups (D287): where their tiles are kept (default: a hidden folder in the projects folder), and the most they may take (bytes). */
  closeupDir?: string; closeupCap?: number;
  /** Show the system's folder picker (the desktop app provides Electron's); returns the chosen path or null. */
  chooseFolder?: (start?: string) => Promise<string | null>;
  /**
   * (D440) The desktop app's window opens small, with the projects alone in it, and is made full once a project is
   * open (as in DaVinci Resolve). The browser version has no window of its own to size.
   */
  windowFull?: () => void;
  /** (D611, continuity-11) The desktop app: the interface's kept settings also in this file (not tied to the address). */
  settingsFile?: string;
  /**
   * (D640) Opens a file in the computer's own program for it, resolving with why not (or null). The desktop app gives
   * Electron's (it says when no program is set for the file's kind); the browser version starts the system's opener.
   */
  openFile?: (path: string) => Promise<string | null>;
  /** (D640) The system's picker for a program to open files with (the desktop app gives Electron's); the chosen path or null. */
  chooseProgram?: () => Promise<string | null>;
}

/** The system folder picker for the browser version: Windows' own dialog, or zenity on Linux. */
function systemFolderPicker(start?: string): Promise<string | null> | null {
  const run = (cmd: string, args: string[]) => new Promise<string | null>((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
    let out = '';
    p.stdout.on('data', (d: Buffer) => { out += d.toString('utf8'); });
    p.on('error', reject);
    p.on('exit', () => resolve(out.trim() || null));
  });
  if (process.platform === 'win32') {
    const init = start ? `$f.SelectedPath = '${start.replace(/'/g, "''")}';` : '';
    const script = `Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.FolderBrowserDialog; $f.Description = 'Where should Map Maker export?'; $f.ShowNewFolderButton = $true; ${init} $w = New-Object System.Windows.Forms.Form; $w.TopMost = $true; if ($f.ShowDialog($w) -eq 'OK') { [Console]::OutputEncoding = [Text.Encoding]::UTF8; $f.SelectedPath }`;
    return run('powershell.exe', ['-NoProfile', '-STA', '-Command', script]);
  }
  if (process.platform === 'linux' && existsSync('/usr/bin/zenity')) return run('zenity', ['--file-selection', '--directory', '--title=Where should Map Maker export?', ...(start ? [`--filename=${start}/`] : [])]);
  return null;
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.map': 'application/json', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
};

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

function readBody(req: IncomingMessage, limit = 1024 * 1024 * 1024): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > limit) { reject(new HttpError(413, 'Request too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function json<T>(req: IncomingMessage): Promise<T> {
  const b = await readBody(req);
  try { return (b.length ? JSON.parse(b.toString('utf8')) : {}) as T; } catch { throw new HttpError(400, 'Invalid JSON'); }
}

/**
 * (D667) A plan's file: its notes and how many times it was written. It is only written over the writing it was read from;
 * else the answer is what is there (409), and the window brings the two together. A file that cannot be read is put aside,
 * never written over.
 */
async function planFile(file: string, method: string, req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  const read = (): { rev: number; book: unknown } => {
    if (!existsSync(file)) return { rev: 0, book: null };
    try {
      const p = JSON.parse(readFileSync(file, 'utf8')) as { rev?: number; book?: unknown };
      return { rev: Number(p.rev) || 0, book: p.book ?? null };
    } catch { renameSync(file, `${file}.damaged-${Date.now()}`); return { rev: 0, book: null }; }
  };
  if (method === 'GET') {
    const there = read();
    if (url.searchParams.get('since') === String(there.rev)) { res.writeHead(204, { 'cache-control': 'no-store' }); res.end(); return; }
    return send(res, 200, there);
  }
  // (POST: the closing window's last word, sent as a beacon.)
  if (method !== 'PUT' && method !== 'POST') throw new HttpError(405, 'Not here');
  const body = await json<{ rev?: number; book?: { notes?: unknown } }>(req);
  if (!body.book || !Array.isArray(body.book.notes)) throw new HttpError(400, 'A plan is a list of notes.');
  const there = read();
  if ((Number(body.rev) || 0) !== there.rev) return send(res, 409, there);
  const now = { rev: there.rev + 1, book: body.book };
  writeFileSync(`${file}.tmp`, JSON.stringify(now));
  renameSync(`${file}.tmp`, file);
  return send(res, 200, { rev: now.rev });
}

function send(res: ServerResponse, status: number, body: unknown): void {
  sendText(res, status, JSON.stringify(body));
}

/** (D615) A kept JPEG, or 204 when there is none. */
function sendPicture(res: ServerResponse, bytes: Buffer | null): void {
  if (!bytes) { res.writeHead(204, { 'cache-control': 'no-store' }); res.end(); return; }
  res.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': bytes.length, 'cache-control': 'no-cache' });
  res.end(bytes);
}

/** Send JSON that is already text. */
function sendText(res: ServerResponse, status: number, text: string): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(text);
}

/**
 * (D640) What starts a program on this computer is asked only by Map Maker's own page: a web page elsewhere may send a
 * request to this service, but its browser says where it came from.
 */
function sameOrigin(req: IncomingMessage): void {
  const o = req.headers.origin;
  if (o && o !== `http://${req.headers.host ?? ''}`) throw new HttpError(403, 'Forbidden');
}

export function openInFileBrowser(path: string): void {
  const cmd = process.platform === 'win32' ? 'explorer' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  // (D640: a missing opener, xdg-open on a bare Linux, said as an 'error' event; unheard, it stopped the service.)
  try { spawn(cmd, [path], { detached: true, stdio: 'ignore' }).on('error', () => undefined).unref(); } catch { /* best effort */ }
}

/** The folder holding `path` opened with `path` chosen in it (where the system allows; else the folder alone). */
export function revealInFileBrowser(path: string): void {
  const [cmd, args] = process.platform === 'win32' ? ['explorer', [`/select,${path}`]] : process.platform === 'darwin' ? ['open', ['-R', path]] : ['xdg-open', [dirname(path)]];
  try { spawn(cmd, args, { detached: true, stdio: 'ignore' }).on('error', () => undefined).unref(); } catch { /* best effort */ }
}

/** The Terrain Tiles on AWS Open Data, "terrarium" encoding (the source of Earth's bundled heights, D94). */
export const TERRAIN_TILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';

/**
 * Sentinel-2 cloudless 2016 by EOX (CC BY 4.0), as tiles in longitude and latitude ("WGS84": level L has
 * 2^(L+1) columns and 2^L rows of 256-pixel tiles from the north-west corner), the source of Earth's bundled
 * photograph (D138).
 */
export const PHOTO_TILES = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless/default/WGS84';
/** The finest level of picture tiles worth having (about 10 m a pixel, the photographs' own detail). */
const PHOTO_MAX_LEVEL = 13;

export function createAppServer(opts: ServerOptions): { server: Server; registry: ProjectRegistry; online: OnlineSaving } {
  const registry = new ProjectRegistry(opts.projectsDir, join(opts.staticDir, 'data'));
  const jobs = new Map<string, ExportJob>();
  // (D360) Posters being made, one for each project at most: a new one stops the one before.
  const posters = new Map<string, { id: string; file: PosterFile | TileSetFile }>();
  /** (D384) Sendings under way: the folder of each. */
  const sends = new Map<string, string>();
  /** (D640) Sendings into a linked file's folder: which link, and the map's signature as sent. */
  const linkSends = new Map<string, { link: string; sig?: string }>();
  const programs = new Programs(join(opts.projectsDir, '.programs.json'));
  /** (D646) The shared library: packs every project sees, in a folder beside the projects. */
  const library = new SharedLibrary(registry.root);
  const tileDir = opts.tileCacheDir ?? join(opts.projectsDir, '.terrain-tiles');
  const tileSource = opts.tileSource ?? TERRAIN_TILES;

  /** A Terrain Tile (PNG): the one kept on this computer, else downloaded and kept; null when it cannot be had. */
  const terrainTile = (z: number, x: number, y: number): Promise<Buffer | null> => {
    const file = join(tileDir, String(z), String(x), `${y}.png`);
    if (existsSync(file)) return Promise.resolve(readFileSync(file));
    if (tileSource === 'none') return Promise.resolve(null);
    // (D356) A tile asked for twice while it downloads is downloaded once.
    const key = `${z}/${x}/${y}`;
    let p = tilesComing.get(key);
    if (!p) { p = downloadTile(z, x, y, file).finally(() => tilesComing.delete(key)); tilesComing.set(key, p); }
    return p;
  };
  const tilesComing = new Map<string, Promise<Buffer | null>>();
  const downloadTile = async (z: number, x: number, y: number, file: string): Promise<Buffer | null> => {
    try {
      const { r, bytes } = await askTile(`${tileSource}/${z}/${x}/${y}.png`);
      // (D2002) A page that is no picture (a hotel's sign-in) is not kept for a tile.
      if (!r.ok || !(r.headers.get('content-type') ?? 'image/png').startsWith('image/')) return null;
      mkdirSync(dirname(file), { recursive: true });
      const part = `${file}.${process.pid}.part`;
      writeFileSync(part, bytes);
      renameSync(part, file);
      return bytes;
    } catch { return null; }
  };

  // (D358) The Earth's heights prepared ahead, and our own coarser zooms made from them.
  // (D2001) With them the land at the Earth's edges, from its own source.
  const edges = new EdgeTiles(tileDir, opts.edgeSource ?? (opts.tileSource ? 'none' : MAPTERHORN));
  const preparer = new TerrainPreparer(tileDir, terrainTile, tileSource, edges, shippedMends(opts.staticDir));

  const photoDir = opts.photoCacheDir ?? join(opts.projectsDir, '.photo-tiles');
  const photoSource = opts.photoSource ?? PHOTO_TILES;
  /** A picture tile (JPEG): the one kept on this computer, else downloaded and kept; null when it cannot be had. */
  const photoTile = async (level: number, row: number, col: number): Promise<Buffer | null> => {
    const file = join(photoDir, String(level), String(row), `${col}.jpg`);
    if (existsSync(file)) return readFileSync(file);
    if (photoSource === 'none') return null;
    try {
      const r = await fetch(`${photoSource}/${level}/${row}/${col}.jpg`, { signal: AbortSignal.timeout(20000) });
      if (!r.ok || !(r.headers.get('content-type') ?? 'image/jpeg').startsWith('image/')) return null;
      const bytes = Buffer.from(await r.arrayBuffer());
      mkdirSync(dirname(file), { recursive: true });
      const part = `${file}.${process.pid}.part`;
      writeFileSync(part, bytes);
      renameSync(part, file);
      return bytes;
    } catch { return null; }
  };

  const presence = new Presence();
  // (D11000) Saving online: a project open in a window is not replaced under it; what changed goes online every ten
  // minutes while Map Maker runs (and as it quits, and whenever the Projects window is looked at).
  // (D11002) And a project goes online by itself two minutes after it was last written to (`touched`, `tick`).
  const online = new OnlineSaving(registry, (id, but = '') => presence.others(id, but) > 0);
  setInterval(() => { void online.tick(); }, 15_000).unref();
  const closeups = new CloseupStore(opts.closeupDir ?? join(opts.projectsDir, '.planet-closeups'), opts.closeupCap);
  const stills = new Map<string, StillJob>();

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    // Only this computer may talk to the service (guards against DNS-rebinding web pages).
    const host = (req.headers.host ?? '').split(':')[0];
    if (host !== '127.0.0.1' && host !== 'localhost') throw new HttpError(403, 'Forbidden');
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    const method = req.method ?? 'GET';
    // (D345) The interface may share memory with its background workers (a planet's whole pictures are made by all
    // of them at once from one copy of its relief): a browser allows that only to a page that loads nothing from
    // elsewhere and says so. Map Maker's pages load from this service alone.
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');

    if (parts[0] !== 'api') {
      const rel = parts.length === 0 ? 'index.html' : parts.join('/');
      if (rel.includes('..')) throw new HttpError(400, 'Bad path');
      const file = join(opts.staticDir, rel);
      if (!existsSync(file)) throw new HttpError(404, 'Not found');
      res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(readFileSync(file));
      return;
    }

    // (D611, continuity-11) The interface's kept settings, where the app keeps them in a file: read at start, changes sent.
    if (parts[1] === 'kept-settings') {
      if (method === 'GET') return send(res, 200, { values: opts.settingsFile ? readKept(opts.settingsFile) : null });
      if (method === 'POST') {
        if (!opts.settingsFile) return send(res, 200, { ok: false });
        const body = await json<{ set?: Record<string, unknown>; remove?: unknown[] }>(req);
        changeKept(opts.settingsFile, body.set && typeof body.set === 'object' ? body.set : {}, Array.isArray(body.remove) ? body.remove : []);
        return send(res, 200, { ok: true });
      }
    }
    if (parts[1] === 'app' && method === 'GET') return send(res, 200, { version: opts.appVersion, projectsDir: registry.root, platform: process.platform, desktop: !!opts.windowFull });
    // The computer's processor and memory, for the test of what it can do (D272); shown to the user only.
    if (parts[1] === 'system' && method === 'GET') {
      const cpus = cpus_();
      return send(res, 200, { cpu: cpus[0]?.model?.trim() ?? '', threads: cpus.length, memoryGb: Math.round((totalmem() / 2 ** 30) * 10) / 10, platform: process.platform, arch: process.arch });
    }
    // (D356) Many tiles of one zoom in one answer (`?t=x.y,x.y,…`, at most 32), downloaded side by side: the browser asks
    // a service only a few things at a time, and each tile from the internet takes about a quarter of a second. The
    // answer: each tile's length (4 bytes, little-endian; 0 when it cannot be had), then the tiles one after another.
    if (parts[1] === 'terrain-tiles' && parts.length === 3 && method === 'GET') {
      const z = /^\d+$/.test(parts[2]) ? Number(parts[2]) : NaN;
      const list = (url.searchParams.get('t') ?? '').split(',').filter(Boolean).map((t) => t.split('.').map((v) => (/^\d+$/.test(v) ? Number(v) : NaN)));
      if (!Number.isInteger(z) || z > 15 || !list.length || list.length > 32 || list.some((t) => t.length !== 2 || !t.every((v) => Number.isInteger(v) && v < 2 ** z))) throw new HttpError(400, 'No such terrain tiles.');
      // (D358) `own=1`: our own coarser zooms (made from the whole Earth's zoom 7 once prepared), not their maker's.
      const own = url.searchParams.get('own') === '1' && z >= OWN_MIN_ZOOM && z <= 6;
      const pngs = await Promise.all(list.map(([x, y]) => (own ? Promise.resolve(preparer.ownTile(z, x, y)) : terrainTile(z, x, y))));
      const head = Buffer.alloc(4 * pngs.length);
      pngs.forEach((png, i) => head.writeUInt32LE(png?.length ?? 0, 4 * i));
      res.writeHead(200, { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(Buffer.concat([head, ...pngs.filter((png): png is Buffer => !!png)]));
      return;
    }
    // (D2001) The land at the Earth's edges, in the same way (a tile that has none, all of it sea: its length 0xffffffff).
    if (parts[1] === 'edge-tiles' && parts.length === 3 && method === 'GET') {
      const z = /^\d+$/.test(parts[2]) ? Number(parts[2]) : NaN;
      const list = (url.searchParams.get('t') ?? '').split(',').filter(Boolean).map((t) => t.split('.').map((v) => (/^\d+$/.test(v) ? Number(v) : NaN)));
      if (!(z <= EDGE_MAX_ZOOM) || !list.length || list.length > 32 || list.some((t) => t.length !== 2 || !t.every((v) => v < 2 ** z))) throw new HttpError(400, 'No such tiles.');
      const all = await edges.answer(z, list);
      res.writeHead(200, { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(all);
      return;
    }
    // (D358) Preparing the Earth's heights ahead: how it stands; what an area would take; start; stop.
    if (parts[1] === 'terrain-prepare') {
      if (parts.length === 2 && method === 'GET') return send(res, 200, preparer.status());
      if (parts.length === 2 && method === 'POST') {
        try { return send(res, 200, preparer.start(await json<PrepareRequest>(req))); } catch (e) { throw new HttpError(e instanceof HttpError ? e.status : 400, (e as Error).message); }
      }
      if (parts.length === 2 && method === 'DELETE') { preparer.stop(); return send(res, 200, preparer.status()); }
      if (parts[2] === 'estimate' && parts.length === 3 && method === 'POST') {
        const b = await json<{ area?: { west: number; south: number; east: number; north: number }; zmax?: number }>(req), a = b.area;
        if (!a || ![a.west, a.south, a.east, a.north].every(Number.isFinite) || a.east <= a.west || a.north <= a.south || a.east - a.west > 360) throw new HttpError(400, 'No such area.');
        return send(res, 200, await preparer.estimate(a, Math.min(12, Math.max(7, Math.round(b.zmax ?? 12)))));
      }
    }
    if (parts[1] === 'terrain-tile' && method === 'GET') {
      const [z, x, y] = parts.slice(2, 5).map((p) => (/^\d+$/.test(p ?? '') ? Number(p) : NaN));
      if (!Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y) || z > 15 || x >= 2 ** z || y >= 2 ** z) throw new HttpError(400, 'No such terrain tile.');
      const png = await terrainTile(z, x, y);
      if (!png) throw new HttpError(404, 'The terrain tile could not be had (offline?).');
      res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'max-age=604800' });
      res.end(png);
      return;
    }
    // Planets' close-ups (D287): kept on this computer for every project, by the planet's key; how much, and let go.
    if (parts[1] === 'closeups') {
      if (parts.length === 2 && method === 'GET') return send(res, 200, closeups.usage());
      if (parts.length === 2 && method === 'DELETE') return send(res, 200, closeups.clear());
      if (parts.length === 7) {
        const [level, face, x, y] = parts.slice(3, 7).map((v) => (/^\d+$/.test(v) ? Number(v) : NaN));
        if (method === 'GET') {
          const bytes = closeups.read(parts[2], level, face, x, y);
          if (!bytes) { res.writeHead(204, { 'cache-control': 'no-store' }); res.end(); return; }
          res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': bytes.length, 'cache-control': 'no-store' });
          res.end(bytes);
          return;
        }
        if (method === 'PUT') return send(res, 200, closeups.save(parts[2], level, face, x, y, await readBody(req, CLOSE_TILE_LIMIT)));
      }
      throw new HttpError(404, 'Not found');
    }
    if (parts[1] === 'photo-tile' && method === 'GET') {
      const [level, row, col] = parts.slice(2, 5).map((p) => (/^\d+$/.test(p ?? '') ? Number(p) : NaN));
      if (!Number.isInteger(level) || !Number.isInteger(row) || !Number.isInteger(col) || level > PHOTO_MAX_LEVEL || row >= 2 ** level || col >= 2 ** (level + 1)) throw new HttpError(400, 'No such picture tile.');
      const jpg = await photoTile(level, row, col);
      if (!jpg) throw new HttpError(404, 'The picture tile could not be had (offline?).');
      res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'max-age=604800' });
      res.end(jpg);
      return;
    }
    // (D640) The programs chosen to open linked files with: listed, one more chosen in the system's picker, one forgotten.
    if (parts[1] === 'programs') {
      if (parts.length === 2 && method === 'GET') return send(res, 200, programs.list().map(({ id, name }) => ({ id, name })));
      if (parts[2] === 'choose' && method === 'POST') {
        sameOrigin(req);
        const pick = opts.chooseProgram ? opts.chooseProgram() : systemProgramPicker();
        if (!pick) throw new HttpError(501, 'This computer has no picker Map Maker can open to choose a program with.');
        const path = await pick;
        if (path) programs.add(path);
        return send(res, 200, { chosen: path ? programs.list().find((p) => p.path === path)?.id ?? null : null, programs: programs.list().map(({ id, name }) => ({ id, name })) });
      }
      if (parts.length === 3 && method === 'DELETE') { programs.remove(parts[2]); return send(res, 200, programs.list().map(({ id, name }) => ({ id, name }))); }
    }
    // (D11000) Saving online: what is so, the drives found on this computer, and the things to do.
    if (parts[1] === 'online') {
      if (parts.length === 2 && method === 'GET') return send(res, 200, { ...(await online.status()), drives: findDrives().map(({ id, name }) => ({ id, name })) });
      // (D11002) What is being carried now (answered at once, also while a large project is on its way).
      if (parts[2] === 'doing' && method === 'GET') return send(res, 200, { doing: online.doing });
      // (D11002) One project's state, for the window that has it open.
      if (parts[2] === 'project' && method === 'GET') return send(res, 200, await online.project(url.searchParams.get('name') ?? ''));
      if (parts.length === 3 && method === 'POST') {
        const body = await json<{ drive?: string; folder?: string; name?: string; window?: string; on?: boolean; force?: boolean }>(req);
        const name = String(body.name ?? '');
        if (parts[2] === 'connect') return send(res, 200, await online.connect({ drive: body.drive, folder: body.folder }));
        if (parts[2] === 'disconnect') return send(res, 200, await online.disconnect());
        if (parts[2] === 'sync') return send(res, 200, await online.sync());
        // (`force`: over another computer's save, the user's choice when both had changed.)
        if (parts[2] === 'save') { await online.save(name, body.force === true); return send(res, 200, await online.status()); }
        // (`window`: the window that asks has it open, and reads it again afterwards.)
        if (parts[2] === 'get') { const got = await online.get(name, typeof body.window === 'string' && /^[\w-]{1,40}$/.test(body.window) ? body.window : undefined); return send(res, 200, { ...(await online.status()), got: got.name }); }
        if (parts[2] === 'remove') { await online.removeOnline(name); return send(res, 200, await online.status()); }
        if (parts[2] === 'forget') { await online.forget(name); return send(res, 200, await online.status()); }
        if (parts[2] === 'auto') return send(res, 200, await online.setAuto(name, body.on !== false));
      }
    }
    if (parts[1] === 'choose-folder' && method === 'POST') {
      const body = await json<{ start?: string }>(req);
      const pick = opts.chooseFolder ? opts.chooseFolder(body.start) : systemFolderPicker(body.start);
      if (!pick) throw new HttpError(501, 'This computer has no folder picker Map Maker can open. Type the folder path instead.');
      return send(res, 200, { path: await pick });
    }
    // Example projects (D171): listed, and built into the projects folder when chosen (a new project each time).
    if (parts[1] === 'examples') {
      if (parts.length === 2 && method === 'GET') return send(res, 200, EXAMPLES.map(({ id, name, about }) => ({ id, name, about })));
      const ex = EXAMPLES.find((e) => e.id === parts[2]);
      if (!ex || method !== 'POST') throw new HttpError(404, 'There is no such example.');
      // (D498) It opens with nothing to undo, as a new project does.
      const built = ex.build(registry, join(opts.staticDir, 'data'));
      registry.get(built.id).settleHistory();
      return send(res, 201, built);
    }
    // The projects page (D372): the projects folder opened; Recently deleted listed, restored, emptied.
    if (parts[1] === 'window' && method === 'POST') { opts.windowFull?.(); return send(res, 200, { ok: true }); }
    if (parts[1] === 'projects-folder' && method === 'POST') { openInFileBrowser(registry.root); return send(res, 200, { ok: true }); }
    // (D646) The shared library: its packs listed, one read, one saved (a name again: written over), its folder opened.
    if (parts[1] === 'library') {
      if (parts.length === 2 && method === 'GET') return send(res, 200, library.list());
      if (parts.length === 2 && method === 'PUT') return send(res, 201, library.save(url.searchParams.get('name') ?? '', (await readBody(req, 2 * 1024 * 1024 * 1024)).toString('utf8')));
      if (parts.length === 3 && method === 'GET') return sendText(res, 200, library.read(parts[2]));
      if (parts.length === 3 && parts[2] === 'folder' && method === 'POST') { mkdirSync(library.dir, { recursive: true }); openInFileBrowser(library.dir); return send(res, 200, { ok: true }); }
    }
    // (D667) The notes that belong to no project, written on the start window.
    if (parts[1] === 'plan' && parts.length === 2) return planFile(join(registry.root, PLAN_FILE), method, req, res, url);
    if (parts[1] === 'deleted') {
      if (parts.length === 2 && method === 'GET') return send(res, 200, registry.deleted());
      if (parts.length === 4 && parts[3] === 'restore' && method === 'POST') return send(res, 200, registry.restore(parts[2]));
      if (parts.length === 3 && method === 'DELETE') { registry.purge(parts[2]); return send(res, 200, { ok: true }); }
    }
    // (D616, start-40) A project folder dropped on the Projects window: begun, its files one by one, finished (or given up).
    if (parts[1] === 'incoming') {
      if (parts.length === 2 && method === 'POST') return send(res, 201, { token: registry.incomingStart(String((await json<{ name?: string }>(req)).name ?? 'Project')) });
      if (parts.length === 3 && method === 'PUT') { const b = await readBody(req, 4 * 1024 * 1024 * 1024); registry.incomingFile(parts[2], url.searchParams.get('path') ?? '', new Uint8Array(b.buffer, b.byteOffset, b.byteLength)); return send(res, 200, { ok: true }); }
      if (parts.length === 4 && parts[3] === 'finish' && method === 'POST') return send(res, 201, registry.incomingFinish(parts[2]));
      if (parts.length === 3 && method === 'DELETE') { registry.incomingCancel(parts[2]); return send(res, 200, { ok: true }); }
    }
    if (parts[1] !== 'projects') throw new HttpError(404, 'Unknown API');

    if (parts.length === 2) {
      if (method === 'GET') return send(res, 200, registry.list());
      if (method === 'POST') {
        // (world: null, a project with no map yet: its first is chosen in Map Studio's gallery, D235.)
        const body = await json<{ name: string; world?: { name: string; radiusKm: number } | null }>(req);
        if (!body.name || !body.name.trim()) throw new HttpError(400, 'Give the project a name.');
        return send(res, 201, registry.create(body.name, body.world));
      }
    }

    const id = parts[2];
    const action = parts[3];
    // (D11002) Something is written to this project: it goes online by itself once that stops for two minutes.
    if (method !== 'GET' && action !== 'presence') online.touched(id);
    if (action === 'recover' && method === 'POST') return send(res, 200, registry.recover(id));
    if (action === 'recover' && method === 'GET') return send(res, 200, { backup: registry.recoverPreview(id) });
    // What the projects page does to a project, without opening it for work (no backup taken on the way).
    if (action === 'rename' && method === 'POST') {
      const body = await json<{ name?: string }>(req);
      if (!body.name || !body.name.trim()) throw new HttpError(400, 'Give the project a name.');
      return send(res, 200, registry.rename(id, body.name));
    }
    // (D613, continuity-27) Which windows have it open: asked before opening, said every 15 seconds while open, and gone
    // (a beacon as a window closes: always a POST, `gone`). Each answer says how many other windows work on it.
    if (action === 'presence') {
      const win = url.searchParams.get('window') ?? '';
      if (!/^[\w-]{1,40}$/.test(win)) throw new HttpError(400, 'Which window?');
      if (method === 'POST') {
        const body = await json<{ looking?: boolean; gone?: boolean }>(req);
        if (body.gone) presence.gone(id, win); else presence.here(id, win, !!body.looking);
      } else if (method === 'DELETE') presence.gone(id, win);
      else if (method !== 'GET') throw new HttpError(405, 'Not here');
      return send(res, 200, { others: presence.others(id, win) });
    }
    // (D614, continuity-29) Save a copy elsewhere: the whole project into a folder the user chose.
    if (action === 'copy-to' && method === 'POST') {
      const body = await json<{ folder?: string }>(req);
      return send(res, 200, registry.copyTo(id, String(body.folder ?? '')));
    }
    if (action === 'duplicate' && method === 'POST') return send(res, 201, registry.duplicate(id));
    if (action === 'delete' && method === 'POST') return send(res, 200, registry.remove(id));
    if (action === 'details' && method === 'GET') return send(res, 200, registry.details(id));
    if (action === 'reveal' && method === 'POST') { revealInFileBrowser(registry.dirOf(id)); return send(res, 200, { ok: true }); }
    if (action === 'thumbnail') {
      if (method === 'GET') {
        const bytes = registry.thumbnail(id);
        if (!bytes) { res.writeHead(204, { 'cache-control': 'no-store' }); res.end(); return; }
        res.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': bytes.length, 'cache-control': 'no-cache' });
        res.end(bytes);
        return;
      }
      // (`?own=1`: a picture the user chose, D373; made a JPEG of at most 1,280 × 720 by the app before it is sent.)
      const own = url.searchParams.get('own') === '1';
      if (method === 'PUT') { registry.saveThumbnail(id, await readBody(req, 8 * 1024 * 1024), own); return send(res, 200, { ok: true }); }
      // (D612, continuity-28) The picture sent by the closing window's beacon (always a POST): the app's own, a JPEG.
      if (method === 'POST' && !own) {
        const bytes = await readBody(req, 256 * 1024);
        if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new HttpError(400, 'Not a picture.');
        if (!registry.hasOwnThumbnail(id)) registry.saveThumbnail(id, bytes);
        return send(res, 200, { ok: true });
      }
      if (method === 'DELETE' && own) { registry.removeOwnThumbnail(id); return send(res, 200, { ok: true }); }
    }
    const db = registry.get(id);

    // (The snapshot is written as text by the database: see ProjectDb.snapshotJson.)
    if (!action && method === 'GET') return sendText(res, 200, `{"id":${JSON.stringify(id)},"snapshot":${db.snapshotJson()},"journal":${JSON.stringify(db.journalState())},"dir":${JSON.stringify(db.dir)}}`);
    if (action === 'commit' && method === 'POST') {
      const body = await json<{ label: string; diffs: RowDiff[]; baseHead: number; join?: number | null }>(req);
      return send(res, 200, { journal: db.commit(body.label, body.diffs, body.baseHead, false, body.join) });
    }
    // Border drafts (unfinished border-pen lines): working notes kept in the project folder, outside
    // the history, so they survive closing the app and never clutter undo.
    if (action === 'drafts') {
      const file = join(db.dir, 'drafts.json');
      if (method === 'GET') return send(res, 200, existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []);
      if (method === 'PUT') {
        const drafts = await json<unknown>(req);
        if (!Array.isArray(drafts)) throw new HttpError(400, 'Drafts must be a list.');
        writeFileSync(`${file}.tmp`, JSON.stringify(drafts));
        renameSync(`${file}.tmp`, file);
        return send(res, 200, { ok: true });
      }
    }
    // (D667) The project's plan: its notes, beside the database and outside the history (never in an export).
    if (action === 'plan') return planFile(join(db.dir, PLAN_FILE), method, req, res, url);
    if (action === 'assets') {
      if (parts.length === 4 && method === 'POST') {
        const name = url.searchParams.get('name') ?? '';
        const saved = saveAsset(db.dir, name, await readBody(req, 4 * 1024 * 1024 * 1024));
        return send(res, 201, { ...saved, url: `/api/projects/${encodeURIComponent(id)}/assets/${saved.file}` });
      }
      if (parts.length === 5 && method === 'GET') return serveAsset(db.dir, parts[4], req, res);
    }
    // A simulated planet's foundation (D269): what was worked out for it at every point, by the key of its definition.
    if (action === 'foundations' && parts.length === 5) {
      if (method === 'GET') {
        const bytes = readFoundation(db.dir, parts[4]);
        // (None kept is an answer, not a fault: the planet is then worked out and kept.)
        if (!bytes) { res.writeHead(204, { 'cache-control': 'no-store' }); res.end(); return; }
        res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': bytes.length, 'cache-control': 'no-store' });
        res.end(bytes);
        return;
      }
      if (method === 'PUT') return send(res, 200, saveFoundation(db.dir, parts[4], await readBody(req, FOUNDATION_LIMIT)));
    }
    // A simulated planet's relief at about 5 km (D277), by its key.
    if (action === 'reliefs' && parts.length === 5) {
      if (method === 'GET') {
        const bytes = readRelief(db.dir, parts[4]);
        if (!bytes) { res.writeHead(204, { 'cache-control': 'no-store' }); res.end(); return; }
        res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': bytes.length, 'cache-control': 'no-store' });
        res.end(bytes);
        return;
      }
      if (method === 'PUT') return send(res, 200, saveRelief(db.dir, parts[4], await readBody(req, RELIEF_LIMIT)));
    }
    if (action === 'undo' && method === 'POST') return send(res, 200, db.undo() ?? { diffs: [], journal: db.journalState() });
    if (action === 'redo' && method === 'POST') return send(res, 200, db.redo() ?? { diffs: [], journal: db.journalState() });
    if (action === 'history' && method === 'GET') return send(res, 200, db.history());
    // (D680) The steps with what each touched, for the diary: the newest first, a part at a time.
    if (action === 'diary' && method === 'GET') { const before = Number(url.searchParams.get('before')); return send(res, 200, db.diary(before > 0 ? before : undefined)); }
    if (action === 'versions') {
      if (parts.length === 4 && method === 'GET') return send(res, 200, db.versions());
      if (parts.length === 4 && method === 'POST') {
        const body = await json<{ label: string }>(req);
        return send(res, 201, db.createVersion(body.label?.trim() || 'Saved version'));
      }
      if (parts[5] === 'restore' && method === 'POST') return send(res, 200, db.restoreVersion(Number(parts[4])));
      // (D615, dialogs-44) The picture kept with it (none: 204).
      if (parts[5] === 'picture' && method === 'GET') return sendPicture(res, db.versionPicture(Number(parts[4])));
      // (dialogs-75, D555) Renamed or removed.
      if (parts.length === 5 && method === 'PATCH') {
        const body = await json<{ label: string }>(req);
        if (body.label?.trim()) db.renameVersion(Number(parts[4]), body.label.trim());
        return send(res, 200, db.versions());
      }
      if (parts.length === 5 && method === 'DELETE') { db.deleteVersion(Number(parts[4])); return send(res, 200, db.versions()); }
    }
    if (action === 'backups') {
      if (parts[4] === 'picture' && method === 'GET') return sendPicture(res, db.backupPicture(url.searchParams.get('name') ?? ''));
      if (parts[4] === 'restore' && method === 'POST') return send(res, 200, db.restoreBackup(url.searchParams.get('name') ?? '', url.searchParams.get('when') ?? ''));
      if (method === 'GET') return send(res, 200, db.backups());
      if (method === 'POST') return send(res, 201, db.backupNow());
    }
    // (D502, longwork-16) A file just made, opened in the computer's own program for it ("Open it"): only a picture,
    // a PDF, a video or a zoomable picture's page that is there.
    if (action === 'open-file' && method === 'POST') {
      const file = url.searchParams.get('file') ?? '';
      if (!isAbsolute(file) || !/\.(png|pdf|html|mp4|webm|tif|tiff|svg|jpg|jpeg)$/i.test(file) || !existsSync(file)) throw new HttpError(400, 'That file cannot be opened from here.');
      openInFileBrowser(file);
      return send(res, 200, { ok: true });
    }
    // (D640) The round trip: the project's linked files (edited in another program, or sent and kept linked).
    if (action === 'linked') {
      const store = new LinkStore(db.dir);
      try {
        if (parts.length === 4 && method === 'GET') return send(res, 200, store.list());
        if (parts.length === 4 && method === 'POST') {
          const body = await json<{ kind?: string; asset?: string; name?: string; thing?: string; space?: string; dir?: string; file?: string; target?: string; across?: number; heights?: number; time?: { day: number; ms: number }; sync?: boolean; sig?: string }>(req);
          if (body.kind === 'edit') return send(res, 201, store.edit({ asset: String(body.asset ?? ''), name: String(body.name ?? ''), thing: String(body.thing ?? ''), space: String(body.space ?? '') }));
          if (body.kind === 'send') return send(res, 201, store.send({ dir: String(body.dir ?? ''), file: String(body.file ?? ''), name: body.name, space: String(body.space ?? ''), target: String(body.target ?? ''), across: Number(body.across) || 0, heights: Number(body.heights) || 0, time: body.time, sync: !!body.sync, sig: body.sig }));
          throw new HttpError(400, 'Edit in… or Send to… only.');
        }
        const lid = parts[4];
        if (parts.length === 5 && method === 'PATCH') return send(res, 200, store.patch(lid, await json(req)));
        if (parts.length === 5 && method === 'DELETE') { store.remove(lid); return send(res, 200, { ok: true }); }
        if (parts[5] === 'claim' && method === 'POST') {
          const b = await json<{ now?: { mtimeMs?: number; size?: number } }>(req);
          return send(res, 200, { ok: store.claim(lid, { mtimeMs: Number(b.now?.mtimeMs), size: Number(b.now?.size) }) });
        }
        if (parts[5] === 'file' && method === 'GET') {
          const file = store.fileOf(lid, url.searchParams.get('name'));
          const bytes = readFileSync(file);
          res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': bytes.length, 'cache-control': 'no-store', 'x-file-stat': JSON.stringify(statOf(file)) });
          res.end(bytes);
          return;
        }
        if (parts[5] === 'open' && method === 'POST') {
          sameOrigin(req);
          const body = await json<{ program?: string }>(req);
          const file = store.fileOf(lid);
          const prog = body.program ? programs.list().find((p) => p.id === body.program) : null;
          if (body.program && !prog) throw new HttpError(404, 'That program is no longer in the list: choose it again.');
          const why = prog ? await openWith(prog.path, file) : opts.openFile ? await opts.openFile(file) : await systemOpen(file);
          if (why) throw new HttpError(500, why);
          store.patch(lid, { program: prog?.id ?? '' });
          return send(res, 200, { ok: true, program: prog?.name ?? null });
        }
        if (parts[5] === 'reveal' && method === 'POST') { revealInFileBrowser(store.fileOf(lid)); return send(res, 200, { ok: true }); }
      } catch (e) { if (e instanceof LinkError) throw new HttpError(e.status, e.message); throw e; }
    }
    if (action === 'show-folder' && method === 'POST') {
      const which = url.searchParams.get('which');
      const custom = url.searchParams.get('dir');
      const folder = custom && existsSync(custom) ? custom : which === 'exports' ? join(db.dir, 'exports') : db.dir;
      mkdirSync(folder, { recursive: true });
      openInFileBrowser(folder);
      return send(res, 200, { ok: true });
    }
    // Data export (GeoJSON, CSV; a flat map as glTF and as an OpenStreetMap file, D425, and as a GeoPackage, D427): files written into a new folder of the project's exports.
    if (action === 'data-export' && method === 'POST') {
      const body = await json<{ name?: string; files?: Array<{ name: string; text: string }>; gpkg?: { name: string; layers: GpkgLayerIn[]; srs?: number } }>(req);
      const files = Array.isArray(body.files) ? body.files : [];
      // (D427) A flat map's layers, written beside the text files as a GeoPackage (a database: made here, not sent as text).
      const gpkg = body.gpkg && typeof body.gpkg.name === 'string' && Array.isArray(body.gpkg.layers) ? body.gpkg : null;
      if (gpkg && (!/^[\w\- .]+\.gpkg$/i.test(gpkg.name) || gpkg.name.startsWith('.'))) throw new HttpError(400, `Not a file name Map Maker writes: ${String(gpkg.name).slice(0, 80)}`);
      if (!files.length && !gpkg) throw new HttpError(400, 'Nothing to export.');
      for (const f of files) if (typeof f.name !== 'string' || !/^[\w\- .]+\.(geojson|csv|json|txt|gltf|osm)$/i.test(f.name) || f.name.startsWith('.') || typeof f.text !== 'string') throw new HttpError(400, `Not a file name Map Maker writes: ${String(f.name).slice(0, 60)}`);
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const base = `${(body.name ?? 'data').replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '') || 'data'}_${stamp}`;
      const root = join(db.dir, 'exports');
      let dir = join(root, base);
      for (let n = 2; existsSync(dir); n++) dir = join(root, `${base}_${n}`);
      mkdirSync(dir, { recursive: true });
      for (const f of files) writeFileSync(join(dir, f.name), f.text, 'utf8');
      let wrote: GpkgWritten | null = null;
      if (gpkg) { try { wrote = writeGeoPackage(join(dir, gpkg.name), gpkg.layers, gpkg.srs === 4326 ? 4326 : undefined); } catch (e) { throw new HttpError(400, `The GeoPackage could not be written: ${(e as Error).message}`); } }
      return send(res, 201, { dir, files: [...files.map((f) => f.name), ...(gpkg ? [gpkg.name] : [])], ...(wrote ? { gpkg: wrote } : {}) });
    }
    // (D384) Send to…: a folder of the project's exports, then its files one by one (a layered picture or drawing,
    // pictures of layers, scripts for other software, the where-file).
    if (action === 'send') {
      if (parts.length === 4 && method === 'POST') {
        const body = await json<{ name?: string; link?: string; force?: boolean; sig?: string }>(req);
        // (D640) Into a linked file's own folder (Keep in sync, Send again): written beside, put in place at the end, so
        // that a program that reloads never reads half a file. Not over a file saved elsewhere since, unless asked.
        if (body.link) {
          const store = new LinkStore(db.dir);
          let l;
          try { l = store.get(String(body.link)); } catch (e) { throw new HttpError(404, (e as Error).message); }
          const now = statOf(store.pathOf(l));
          if (!body.force && now && !sameStat(now, l.wrote)) throw Object.assign(new HttpError(409, `${l.file} was saved in another program since Map Maker wrote it: it is left as it is.`), { code: 'saved-elsewhere' });
          const job = Math.random().toString(36).slice(2, 10);
          const staged = join(store.dirOf(l), `.sending-${job}`);
          mkdirSync(staged, { recursive: true });
          sends.set(`${id}/${job}`, staged);
          linkSends.set(`${id}/${job}`, { link: l.id, sig: typeof body.sig === 'string' ? body.sig : undefined });
          return send(res, 201, { job, dir: store.dirOf(l) });
        }
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const base = `${(body.name ?? 'map').replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '') || 'map'}_${stamp}`;
        const root = join(db.dir, 'exports');
        let dir = join(root, base);
        for (let n = 2; existsSync(dir); n++) dir = join(root, `${base}_${n}`);
        mkdirSync(dir, { recursive: true });
        const job = Math.random().toString(36).slice(2, 10);
        sends.set(`${id}/${job}`, dir);
        return send(res, 201, { job, dir });
      }
      const dir = sends.get(`${id}/${parts[4]}`);
      if (!dir) throw new HttpError(404, 'This sending is over.');
      if (parts.length === 5 && method === 'POST') {
        const name = url.searchParams.get('file') ?? '';
        // (D577, feedback-27) Also the story line's pictures and the globe's films; (D638) a game's Tiled map, heights and masks.
        if (!/^(layers\/|photos\/|masks\/|map_files\/\d{1,2}\/)?[\w\- .]{1,120}\.(psd|psb|svg|jsx|json|png|mp4|webm|html|webp|jpe?g|gif|tmx|tmj|raw|txt)$/i.test(name) || name.includes('..') || /(^|\/)\./.test(name)) throw new HttpError(400, `Not a file name Map Maker writes: ${name.slice(0, 60)}`);
        // (In pieces: `at` is where this piece goes; the first piece begins the file.)
        const at = Math.max(0, Number(url.searchParams.get('at')) || 0);
        const body = await readBody(req);
        const file = join(dir, name);
        mkdirSync(join(file, '..'), { recursive: true });
        const fd = openSync(file, at === 0 ? 'w' : 'r+');
        try { writeSync(fd, new Uint8Array(body.buffer, body.byteOffset, body.byteLength), 0, body.byteLength, at); } finally { closeSync(fd); }
        return send(res, 201, { file });
      }
      if (parts.length === 5 && method === 'DELETE') {
        sends.delete(`${id}/${parts[4]}`);
        const ls = linkSends.get(`${id}/${parts[4]}`);
        if (ls) {
          linkSends.delete(`${id}/${parts[4]}`);
          try { const v = new LinkStore(db.dir).sent(ls.link, dir, ls.sig); return send(res, 200, { dir: dirname(v.path), link: v }); } catch (e) { if (e instanceof LinkError) throw new HttpError(e.status, e.message); throw e; }
        }
        return send(res, 200, { dir });
      }
    }
    // An SVG frame of a shot (D115): written into the export folder.
    if (action === 'svg-frame' && method === 'POST') {
      const body = await readBody(req);
      const file = writeSvgFrame(db.dir, url.searchParams.get('dir'), url.searchParams.get('shot') ?? 'shot', Math.max(0, Number(url.searchParams.get('frame')) || 0), new Uint8Array(body.buffer, body.byteOffset, body.byteLength));
      return send(res, 201, { file });
    }
    // (D360) A poster: its file written as its pieces come (one band at a time), then finished, or stopped and taken away.
    if (action === 'posters') {
      if (parts.length === 4 && method === 'POST') {
        const settings = await json<PosterSettings>(req);
        posters.get(id)?.file.cancel();
        // (D375: or a zoomable picture, a folder of tiles.)
        const file = settings.format === 'tiles' ? new TileSetFile(db.dir, { ...settings, appVersion: opts.appVersion }) : new PosterFile(db.dir, { ...settings, appVersion: opts.appVersion });
        const jobId = Math.random().toString(36).slice(2, 10);
        posters.set(id, { id: jobId, file });
        return send(res, 201, { jobId, file: file.file });
      }
      const poster = posters.get(id);
      if (!poster || poster.id !== parts[4]) throw new HttpError(404, 'This poster is no longer being made.');
      if (parts[5] === 'pieces' && method === 'POST') {
        const n = (k: string) => Number(url.searchParams.get(k));
        const body = await readBody(req);
        try {
          await poster.file.addPiece(n('x'), n('y'), n('w'), n('h'), new Uint8Array(body.buffer, body.byteOffset, body.byteLength));
        } catch (e) { if ((e as { status?: number }).status !== 400) { poster.file.cancel(); posters.delete(id); } throw e; }
        return send(res, 200, { rows: poster.file.rows });
      }
      if (parts[5] === 'finish' && method === 'POST') {
        posters.delete(id);
        try { return send(res, 200, await poster.file.finish()); } catch (e) { poster.file.cancel(); throw e; }
      }
      if (parts.length === 5 && method === 'DELETE') {
        poster.file.cancel();
        posters.delete(id);
        return send(res, 200, { ok: true });
      }
    }
    if (action === 'exports') {
      if (parts.length === 4 && method === 'POST') {
        const settings = await json<ExportSettings>(req);
        const job = startJob(db.dir, { ...settings, appVersion: opts.appVersion, projectHead: db.journalState().head });
        jobs.set(`${id}/${job.id}`, job);
        return send(res, 201, { jobId: job.id, dir: job.dir });
      }
      const job = jobs.get(`${id}/${parts[4]}`);
      if (!job) throw new HttpError(404, 'Unknown export job');
      if (parts[5] === 'frames' && method === 'POST') {
        const pass = url.searchParams.get('pass') ?? '';
        const frame = Number(url.searchParams.get('frame'));
        // The same picture as an earlier frame: its file is copied.
        const same = url.searchParams.get('same');
        if (same !== null) { await readBody(req); return send(res, 200, repeatFrame(job, pass, frame, Number(same))); }
        // Already encoded (by the browser), or raw pixels to encode here.
        if (url.searchParams.get('format') === 'tiff') {
          const tiff = await readBody(req);
          return send(res, 200, writeEncodedTiff(job, pass, frame, new Uint8Array(tiff.buffer, tiff.byteOffset, tiff.byteLength)));
        }
        if (url.searchParams.get('format') === 'png') {
          const png = await readBody(req);
          return send(res, 200, writeEncodedFrame(job, pass, frame, new Uint8Array(png.buffer, png.byteOffset, png.byteLength)));
        }
        const w = Number(url.searchParams.get('w')), h = Number(url.searchParams.get('h'));
        const body = await readBody(req);
        const out = writeFrame(job, pass, frame, w, h, new Uint8Array(body.buffer, body.byteOffset, body.byteLength));
        return send(res, 200, out);
      }
      // A video export's bytes at their place in the file (D121).
      if (parts[5] === 'video' && method === 'POST') {
        const body = await readBody(req);
        return send(res, 200, writeVideoBytes(job, Number(url.searchParams.get('at')), new Uint8Array(body.buffer, body.byteOffset, body.byteLength)));
      }
      // (D502, longwork-5) Stopped: its half-made folder taken away.
      if (parts[5] === 'cancel' && method === 'POST') {
        jobs.delete(`${id}/${job.id}`);
        abortJob(job);
        return send(res, 200, { ok: true, removed: !existsSync(job.dir) });
      }
      if (parts[5] === 'finish' && method === 'POST') {
        const out = finishJob(job);
        jobs.delete(`${id}/${job.id}`);
        return send(res, 200, { dir: job.dir, ...out, checksums: job.checksums });
      }
    }
    if (action === 'stills') {
      if (parts.length === 4 && method === 'POST') {
        const settings = await json<StillSettings>(req);
        const job = startStill(db.dir, { ...settings, appVersion: opts.appVersion, projectHead: db.journalState().head });
        stills.set(`${id}/${job.id}`, job);
        return send(res, 201, { stillId: job.id, file: job.file });
      }
      const job = stills.get(`${id}/${parts[4]}`);
      if (!job) throw new HttpError(404, 'Unknown still');
      if (parts[5] === 'rows' && method === 'POST') {
        const y = Number(url.searchParams.get('y')), h = Number(url.searchParams.get('h')), w = Number(url.searchParams.get('w'));
        const body = await readBody(req);
        try {
          return send(res, 200, await writeStillRows(job, y, h, w, new Uint8Array(body.buffer, body.byteOffset, body.byteLength)));
        } catch (e) { abortStill(job); stills.delete(`${id}/${job.id}`); throw e; }
      }
      if (parts[5] === 'finish' && method === 'POST') {
        stills.delete(`${id}/${job.id}`);
        return send(res, 200, await finishStill(job));
      }
      if (parts[5] === 'cancel' && method === 'POST') {
        abortStill(job);
        stills.delete(`${id}/${job.id}`);
        return send(res, 200, { ok: true });
      }
    }
    throw new HttpError(404, 'Unknown API');
  };

  const server = createServer((req, res) => {
    handle(req, res).catch((e: Error & { status?: number }) => {
      const status = e.status ?? 500;
      if (status >= 500) console.error(e);
      if (!res.headersSent) send(res, status, { error: e.message, code: (e as { code?: string }).code });
      else res.end();
    });
  });
  return { server, registry, online };
}
