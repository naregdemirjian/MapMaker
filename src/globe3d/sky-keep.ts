// (D1186) The skies made of places in the user's galaxies, kept on this computer so that each is made once (the browser's own
// store; nothing of the project is written, and nothing is lost if they go: they are made again). Used by the worker that
// makes them (sky-worker.ts). The glow as a picture without loss, the stars in their few bytes (sky-place.ts), deflated.
const DB = 'mapmaker-skies', STORE = 'skies';
/** The most kept (some 10 MB each); the ones not looked at for longest go. */
const KEPT = 12;
export interface KeptSky { glow: Blob; stars: Blob; W: number; H: number; seen: number }

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore(STORE); };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

/** The sky kept under a name (null: none, or not whole). It is noted as looked at now. */
export async function keptSky(key: string): Promise<KeptSky | null> {
  const d = await open();
  if (!d) return null;
  const got = await new Promise<KeptSky | null>((resolve) => {
    try {
      const tx = d.transaction(STORE, 'readwrite'), s = tx.objectStore(STORE), r = s.get(key);
      let k: KeptSky | null = null;
      r.onsuccess = () => { const v = r.result as KeptSky | undefined; if (v?.glow instanceof Blob && v.stars instanceof Blob && v.W > 0 && v.H > 0) { k = v; s.put({ ...v, seen: Date.now() }, key); } };
      tx.oncomplete = () => resolve(k); tx.onerror = tx.onabort = () => resolve(k);
    } catch { resolve(null); }
  });
  d.close();
  return got;
}

/** A sky kept under a name; of too many the ones not looked at for longest go. False: this computer keeps none. */
export async function keepSky(key: string, sky: Omit<KeptSky, 'seen'>): Promise<boolean> {
  const d = await open();
  if (!d) return false;
  const ok = await new Promise<boolean>((resolve) => {
    try {
      const tx = d.transaction(STORE, 'readwrite'), s = tx.objectStore(STORE), all: Array<[IDBValidKey, number]> = [], c = s.openCursor();
      c.onsuccess = () => {
        const at = c.result;
        if (at) { if (at.key !== key) all.push([at.key, (at.value as KeptSky).seen ?? 0]); at.continue(); return; }
        for (const [k] of all.sort((a, b) => a[1] - b[1]).slice(0, Math.max(0, all.length + 1 - KEPT))) s.delete(k);
        s.put({ ...sky, seen: Date.now() }, key);
      };
      tx.oncomplete = () => resolve(true); tx.onerror = tx.onabort = () => resolve(false);
    } catch { resolve(false); }
  });
  d.close();
  return ok;
}

const through = async (b: Blob, s: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> => new Uint8Array(await new Response(b.stream().pipeThrough(s as unknown as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer());
export const deflated = async (v: Uint8Array): Promise<Blob> => new Blob([await through(new Blob([v as Uint8Array<ArrayBuffer>]), new CompressionStream('deflate'))]);
export const inflated = (b: Blob): Promise<Uint8Array> => through(b, new DecompressionStream('deflate'));
