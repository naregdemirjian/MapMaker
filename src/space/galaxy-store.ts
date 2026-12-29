// The browser's own store for galaxies on this computer (D3041): pictures painted of the older ones (galaxy-pictures.ts),
// finished ones of the new look, part by part (galaxy6-shelf.ts), and the layers of their 2D maps (galaxy-map-source.ts). It
// has one name for all three and is opened here alone. (Until D3041 the first two opened it each for itself, and only the
// one that came first found its place in it: where an older galaxy's picture had been painted, no finished galaxy was ever kept.)

const DB = 'mapmaker-galaxies', VERSION = 2, PLACES = ['pictures', 'parts', 'maps'] as const;
/** What lies where. */
export type GalaxyPlace = (typeof PLACES)[number];
let opened: Promise<IDBDatabase> | null = null;
const open = (): Promise<IDBDatabase> => (opened ??= new Promise<IDBDatabase>((yes, no) => {
  if (typeof indexedDB === 'undefined') { no(new Error('This browser keeps nothing')); return; }
  const r = indexedDB.open(DB, VERSION);
  r.onupgradeneeded = () => { for (const p of PLACES) if (!r.result.objectStoreNames.contains(p)) r.result.createObjectStore(p); };
  r.onerror = () => { opened = null; no(r.error); };
  // (Another page still has it open as it was before: nothing is kept until that is closed, and nobody waits for it.)
  r.onblocked = () => { opened = null; no(new Error('The store is in use')); };
  r.onsuccess = () => { const d = r.result; d.onclose = () => { opened = null; }; d.onversionchange = () => { d.close(); opened = null; }; yes(d); };
}));
/** Done with something in one place of the store: once it is written, not only asked for. It may fail (no room, a private window). */
export async function inStore<T>(place: GalaxyPlace, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await open(); return new Promise<T>((yes, no) => { const t = d.transaction(place, mode), r = f(t.objectStore(place)); t.oncomplete = () => yes(r.result); t.onerror = t.onabort = () => no(t.error ?? new Error('The store')); });
}
