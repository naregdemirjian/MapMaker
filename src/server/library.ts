// The shared library (D646): a folder beside the projects, "Library", that every project sees. It holds packs
// (`.mapmakerpack.json`, the same files "Save as a pack…" writes): saved there from any project, brought into any
// other, and dropped there by hand too. Listing reads each pack's name, what it holds, and its starts.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const LIBRARY_EXT = '.mapmakerpack.json';
export interface LibraryPack {
  file: string; name: string; modified: string; bytes: number;
  /** How many kinds, and how many of each saved block (stamp, layout, start, picture…). */
  kinds: number; saved: Record<string, number>; files: number;
  /** Its starts (D646), for the gallery: id, name, size in metres. */
  starts: Array<{ id: string; name: string; w: number; h: number }>;
  /** Not a pack that can be read. */
  bad?: boolean;
}

export class SharedLibrary {
  readonly dir: string;
  private cache = new Map<string, { mtime: number; size: number; info: LibraryPack }>();
  constructor(projectsDir: string) { this.dir = join(projectsDir, 'Library'); }

  list(): LibraryPack[] {
    if (!existsSync(this.dir)) return [];
    const out: LibraryPack[] = [];
    for (const f of readdirSync(this.dir)) {
      if (!f.endsWith(LIBRARY_EXT)) continue;
      const path = join(this.dir, f);
      let st;
      try { st = statSync(path); } catch { continue; }
      if (!st.isFile()) continue;
      const kept = this.cache.get(f);
      if (kept && kept.mtime === st.mtimeMs && kept.size === st.size) { out.push(kept.info); continue; }
      const info = summary(f, path, st.mtime.toISOString(), st.size);
      this.cache.set(f, { mtime: st.mtimeMs, size: st.size, info });
      out.push(info);
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }
  /** A pack's text, by its file name (a name of this folder only). */
  read(file: string): string {
    const path = this.path(file);
    if (!existsSync(path)) throw Object.assign(new Error('That pack is no longer in the shared library.'), { status: 404 });
    return readFileSync(path, 'utf8');
  }
  /** Save a pack under a name (the same name again: written over). Returns its file name. */
  save(name: string, text: string): { file: string } {
    let json: { kind?: unknown } | null = null;
    try { json = JSON.parse(text); } catch { /* checked below */ }
    if (!json || json.kind !== 'mapmaker-pack') throw Object.assign(new Error('That is not a pack.'), { status: 400 });
    const base = name.trim().replace(/[^\w\- ]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Library';
    const file = `${base}${LIBRARY_EXT}`;
    mkdirSync(this.dir, { recursive: true });
    const path = join(this.dir, file);
    writeFileSync(`${path}.tmp`, text);
    renameSync(`${path}.tmp`, path);
    return { file };
  }
  private path(file: string): string {
    if (!file.endsWith(LIBRARY_EXT) || file.includes('/') || file.includes('\\') || file.startsWith('.')) throw Object.assign(new Error('Bad pack name'), { status: 400 });
    return join(this.dir, file);
  }
}

function summary(file: string, path: string, modified: string, bytes: number): LibraryPack {
  const info: LibraryPack = { file, name: file.slice(0, -LIBRARY_EXT.length), modified, bytes, kinds: 0, saved: {}, files: 0, starts: [] };
  try {
    const j = JSON.parse(readFileSync(path, 'utf8')) as { kind?: unknown; name?: unknown; kinds?: unknown[]; saved?: Array<{ block?: unknown; id?: unknown; name?: unknown; props?: { w?: unknown; h?: unknown } }>; files?: unknown[] };
    if (j.kind !== 'mapmaker-pack' || !Array.isArray(j.kinds)) return { ...info, bad: true };
    if (typeof j.name === 'string' && j.name.trim()) info.name = j.name.trim().slice(0, 80);
    info.kinds = j.kinds.length;
    info.files = Array.isArray(j.files) ? j.files.length : 0;
    for (const x of Array.isArray(j.saved) ? j.saved : []) {
      if (!x || typeof x.block !== 'string') continue;
      info.saved[x.block] = (info.saved[x.block] ?? 0) + 1;
      if (x.block === 'start' && typeof x.id === 'string' && typeof x.name === 'string' && x.props) info.starts.push({ id: x.id, name: x.name, w: Number(x.props.w) || 0, h: Number(x.props.h) || 0 });
    }
  } catch { return { ...info, bad: true }; }
  return info;
}
