// Planets' close-ups (the Planet Studio's overhaul, step 15, D287): the tiles of a planet's relief made finer where it
// is viewed (D286), kept on this computer for every project to use, in a hidden folder of the projects folder:
// `<key>/<level>/<face>-<x>-<y>.mmc`, the key the planet's (its foundation and the close-ups' own version). At most
// CLOSEUP_CAP bytes in all: those used longest ago are let go first. Safe to delete: a tile let go is made again when
// it is viewed (the same tile: each is a pure function of its place and the planet).
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync, statSync, unlinkSync, utimesSync, rmSync } from 'node:fs';
import { join } from 'node:path';

/** The most the close-ups' tiles may take on disk in all (bytes): 2 GB, the plan's (the user's answer). */
export const CLOSEUP_CAP = 2 * 2 ** 30;
/** The most one tile's file may be (bytes): several times one's usual 300 KB. */
export const CLOSE_TILE_LIMIT = 4 * 2 ** 20;
/** The finest close-up level, and the coarsest whose tiles are kept (the relief's). */
const FINEST = 8, COARSEST = 3;
const KEY = /^[a-f0-9]{32}$/;
const FILE = /^([0-5])-(\d+)-(\d+)\.mmc$/;

const bad = (message: string) => Object.assign(new Error(message), { status: 400 });

/** Where a tile is kept; refuses a tile that does not exist. */
function tilePath(root: string, key: string, level: number, face: number, x: number, y: number): string {
  if (!KEY.test(key)) throw bad('Bad planet key');
  if (!Number.isInteger(level) || level < COARSEST || level > FINEST) throw bad('No such close-up level');
  const k = 2 ** level;
  if (!Number.isInteger(face) || face < 0 || face > 5 || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= k || y >= k) throw bad('No such close-up tile');
  return join(root, key, String(level), `${face}-${x}-${y}.mmc`);
}

/** The close-ups kept on this computer (one for the service). */
export class CloseupStore {
  readonly root: string;
  readonly cap: number;
  private index: Map<string, { bytes: number; at: number }> | null = null;
  private total = 0;
  constructor(root: string, cap = CLOSEUP_CAP) { this.root = root; this.cap = cap; }

  /** Every tile kept, by its path: its size and when it was last used (read from the folder once). */
  private files(): Map<string, { bytes: number; at: number }> {
    if (this.index) return this.index;
    const index = new Map<string, { bytes: number; at: number }>();
    this.total = 0;
    if (existsSync(this.root)) for (const key of readdirSync(this.root)) {
      if (!KEY.test(key)) continue;
      const kd = join(this.root, key);
      for (const level of readdirSync(kd)) {
        const ld = join(kd, level);
        if (!/^[3-8]$/.test(level) || !statSync(ld).isDirectory()) continue;
        for (const f of readdirSync(ld)) {
          if (!FILE.test(f)) continue;
          const path = join(ld, f), st = statSync(path);
          index.set(path, { bytes: st.size, at: st.mtimeMs });
          this.total += st.size;
        }
      }
    }
    return (this.index = index);
  }

  /** A tile as kept, or null; reading it marks it as used now. */
  read(key: string, level: number, face: number, x: number, y: number): Buffer | null {
    const path = tilePath(this.root, key, level, face, x, y);
    if (!existsSync(path)) return null;
    const now = new Date(), entry = this.files().get(path);
    try { utimesSync(path, now, now); } catch { /* (Read-only folder.) */ }
    if (entry) entry.at = now.getTime();
    return readFileSync(path);
  }

  /** Keeps a tile; those used longest ago are let go while the tiles kept take more than the cap. */
  save(key: string, level: number, face: number, x: number, y: number, bytes: Buffer): { bytes: number; total: number } {
    const path = tilePath(this.root, key, level, face, x, y);
    if (bytes.length < 16 || bytes.subarray(0, 4).toString('latin1') !== 'MMC1') throw bad('That is not a close-up\'s tile.');
    const index = this.files();
    mkdirSync(join(this.root, key, String(level)), { recursive: true });
    const part = `${path}.${process.pid}.part`;
    writeFileSync(part, bytes);
    renameSync(part, path);
    this.total += bytes.length - (index.get(path)?.bytes ?? 0);
    index.set(path, { bytes: bytes.length, at: Date.now() });
    if (this.total > this.cap) this.trim(path);
    return { bytes: bytes.length, total: this.total };
  }

  /** Lets the tiles used longest ago go until the tiles kept take no more than nine tenths of the cap (`keep` kept). */
  private trim(keep: string): void {
    const index = this.files(), oldest = [...index.entries()].sort((a, b) => a[1].at - b[1].at);
    for (const [path, e] of oldest) {
      if (this.total <= 0.9 * this.cap) break;
      if (path === keep) continue;
      try { unlinkSync(path); } catch { /* (Gone already.) */ }
      index.delete(path);
      this.total -= e.bytes;
    }
  }

  /** How much is kept: bytes, tiles, and the cap. */
  usage(): { bytes: number; tiles: number; cap: number } {
    const index = this.files();
    return { bytes: this.total, tiles: index.size, cap: this.cap };
  }

  /** Lets every tile go. */
  clear(): { bytes: number; tiles: number; cap: number } {
    rmSync(this.root, { recursive: true, force: true });
    this.index = null;
    return this.usage();
  }
}
