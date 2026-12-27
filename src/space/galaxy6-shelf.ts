// Look 6 of the galaxies in the app (D3030): where finished galaxies are kept on this computer, so that a map opened again
// has its galaxy at once. It is the browser's own store, as the skies' is (globe3d/sky-keep.ts): nothing of the project is
// written, and nothing is lost if they go: they are made again. Each part of a galaxy lies there for itself, a few
// megabytes, laid and fetched by the workers (galaxy6-view-work.ts); the list of its parts is written last, so that a
// galaxy half laid is none, and is cleared away. How a galaxy is taken apart and put together again: galaxy6-shelved.ts.
import { keyOf } from '../planet/state/hash.ts';

/** To be raised whenever a finished galaxy is worked out another way, on the card or beside it, or those kept would stay as they were (test/galaxy6-shelf.test.ts tells when). */
export const MADE = 1;
/** The most that are kept (some 270 MB each); of more, those not looked at for longest go. */
export const MOST = 4;

/** Long lists of numbers, as they are laid away. */
export type Cells = Float32Array | Uint32Array | Uint16Array | Uint8Array;
/** A picture as it lies there: its size and kind, how many numbers a cell has, and so many rows to a part. */
export interface LaidPic { w: number; h: number; deep: number; apart: boolean; format: number; smooth: boolean; few: number; rows: number }
/** A galaxy that lies there: how it goes together again (its plain numbers, and which of its pictures and lists belongs where), its pictures, how many lists; how much it is (bytes), and when it was last taken. */
export interface Entry6 { made: number; seen: number; bytes: number; how: unknown; pics: LaidPic[]; lists: number }

/** A place for things under names. Any of it may fail (no room, a private window): then nothing is kept, and all is as without it. */
export interface Store6 { get(name: string): Promise<unknown>; put(name: string, v: unknown): Promise<void>; names(): Promise<string[]>; /** All whose names begin so. */ drop(begin: string): Promise<void> }

const DB = 'mapmaker-galaxies', PARTS = 'parts';
let opened: Promise<IDBDatabase> | null = null;
const open = (): Promise<IDBDatabase> => (opened ??= new Promise<IDBDatabase>((yes, no) => {
  if (typeof indexedDB === 'undefined') { no(new Error('This browser keeps nothing')); return; }
  const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { r.result.createObjectStore(PARTS); }; r.onerror = () => no(r.error);
  r.onsuccess = () => { const d = r.result; d.onclose = () => { opened = null; }; d.onversionchange = () => { d.close(); opened = null; }; yes(d); };
}));
/** Done with something in the store: once it is written, not only asked for. */
const within = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const d = await open(); return new Promise<T>((yes, no) => { const t = d.transaction(PARTS, mode), r = f(t.objectStore(PARTS)); t.oncomplete = () => yes(r.result); t.onerror = t.onabort = () => no(t.error ?? new Error('The store')); });
};
export const BROWSER: Store6 = {
  get: (name) => within('readonly', (s) => s.get(name)),
  put: async (name, v) => { await within('readwrite', (s) => s.put(v, name)); },
  names: async () => (await within('readonly', (s) => s.getAllKeys())) as string[],
  drop: async (begin) => { await within('readwrite', (s) => s.delete(IDBKeyRange.bound(begin, `${begin}\uffff`)) as IDBRequest<unknown>); },
};

/** The name a galaxy is kept under: what it is (`key`, all its dials) and how finely it is made. */
export const nameOnShelf = (key: string, fine: object): string => keyOf([MADE, key, { ...fine }]);
/** The names of its parts begin so. */
export const partsOf = (name: string): string => `of/${name}/`;
const LIST = 'is/';

/** What the app knows of the store: read once, when the first galaxy asks. */
export class Shelf6 {
  private store: Store6; private known: Map<string, Entry6> | null = null; private asked: Promise<void> | null = null; private most: number;
  /** (Tests) How many were fetched and laid away since. */
  fetched = 0; laid = 0;
  constructor(store: Store6, most = MOST) { this.store = store; this.most = most; }
  /** Whether it is known by now what lies there. */
  get told(): boolean { return !!this.known; }
  /** A galaxy that lies there. */
  at(name: string): Entry6 | null { return this.known?.get(name) ?? null; }
  /** What lies there is read, and what is of no use any more cleared away. (No galaxy waits longer for it than `patience`, ms: long enough for a page that is busy opening. What is told later counts from then on.) */
  look(patience = 8000): Promise<void> {
    return (this.asked ??= new Promise<void>((done) => {
      const told = (m: Map<string, Entry6>): void => { clearTimeout(late); if (!this.known) { this.known = m; done(); } else for (const [n, e] of m) if (!this.known.has(n)) this.known.set(n, e); }, late = setTimeout(() => told(new Map()), patience);
      this.read().then(told, () => told(new Map()));
    }));
  }
  private async read(): Promise<Map<string, Entry6>> {
    const names = await this.store.names(), out = new Map<string, Entry6>();
    for (const n of names) if (n.startsWith(LIST)) { const e = await this.store.get(n) as Entry6 | undefined; if (e?.made === MADE) out.set(n.slice(LIST.length), e); else await this.store.drop(n); }
    for (const p of new Set(names.filter((n) => n.startsWith('of/')).map((n) => n.slice(0, n.indexOf('/', 3) + 1)))) if (![...out.keys()].some((n) => partsOf(n) === p)) await this.store.drop(p);
    return out;
  }
  /** All parts of a galaxy are there: from now on it is kept. Of too many the ones not looked at for longest go. */
  async note(name: string, e: Entry6): Promise<void> {
    await this.store.put(LIST + name, e); this.known?.set(name, e); this.laid++;
    for (const [n] of [...(this.known ?? [])].sort((a, b) => b[1].seen - a[1].seen).slice(this.most)) await this.drop(n);
  }
  /** It is taken now. */
  took(name: string): void { const e = this.at(name); this.fetched++; if (e) { e.seen = Date.now(); void this.store.put(LIST + name, e).catch(() => {}); } }
  /** It goes (its list first: without that it is none). */
  async drop(name: string): Promise<void> { this.known?.delete(name); await this.store.drop(LIST + name); await this.store.drop(partsOf(name)); }
}
