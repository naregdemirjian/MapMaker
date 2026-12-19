// (D611, continuity-11) The interface's kept settings (layouts, views, places, choices: every "mapmaker.…" key of the
// browser's local storage) mirrored into a file of the desktop app, which does not depend on the address. The browser
// keeps local storage per address, and the desktop app takes another address when its usual one is taken: for that
// run every setting seemed lost. Imported first by the app, so that the settings are in place before anything reads
// them. Where the service keeps no such file (the browser version), nothing changes.

export const KEPT_PREFIX = 'mapmaker.';
const LIMIT = 512 * 1024;

/**
 * At start: the file's settings win (they are the newest, written from whichever address the app ran at); the browser's
 * own that the file lacks are sent to it (kept from before this file existed).
 */
export function startMerge(file: Record<string, string>, local: Array<[string, string]>): { apply: Array<[string, string]>; push: Record<string, string> } {
  const here = new Map(local);
  const apply: Array<[string, string]> = [];
  for (const [k, v] of Object.entries(file)) if (k.startsWith(KEPT_PREFIX) && here.get(k) !== v) apply.push([k, v]);
  const push: Record<string, string> = {};
  for (const [k, v] of local) if (k.startsWith(KEPT_PREFIX) && !(k in file) && v.length <= LIMIT) push[k] = v;
  return { apply, push };
}

export function installKeptSettings(): void {
  if (typeof window === 'undefined' || typeof XMLHttpRequest === 'undefined') return;
  let store: Storage;
  try { store = window.localStorage; } catch { return; }
  let file: Record<string, string> | null = null;
  try {
    // (Synchronous, once, before the app's first line reads a setting: a request to this computer, a few milliseconds.)
    const x = new XMLHttpRequest();
    x.open('GET', '/api/kept-settings', false);
    x.send();
    if (x.status === 200) file = (JSON.parse(x.responseText) as { values: Record<string, string> | null }).values;
  } catch { return; }
  if (!file) return;
  const setItem = Storage.prototype.setItem, removeItem = Storage.prototype.removeItem;
  const local: Array<[string, string]> = [];
  for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k) local.push([k, store.getItem(k) ?? '']); }
  const { apply, push } = startMerge(file, local);
  for (const [k, v] of apply) { try { setItem.call(store, k, v); } catch { /* full: the browser's own stays */ } }

  const set: Record<string, string> = { ...push };
  const remove = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  const body = () => {
    const b = JSON.stringify({ set: { ...set }, remove: [...remove] });
    for (const k of Object.keys(set)) delete set[k];
    remove.clear();
    return b;
  };
  const flush = () => {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!Object.keys(set).length && !remove.size) return;
    void fetch('/api/kept-settings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body() }).catch(() => undefined);
  };
  const soon = () => { if (!timer) timer = setTimeout(flush, 1000); };
  Storage.prototype.setItem = function (this: Storage, k: string, v: string) {
    setItem.call(this, k, v);
    if (this === store && String(k).startsWith(KEPT_PREFIX) && String(v).length <= LIMIT) { set[k] = String(v); remove.delete(k); soon(); }
  };
  Storage.prototype.removeItem = function (this: Storage, k: string) {
    removeItem.call(this, k);
    if (this === store && String(k).startsWith(KEPT_PREFIX)) { delete set[k]; remove.add(k); soon(); }
  };
  // (Leaving the page: what waits is sent at once, by the beacon the browser sends even as the page goes.)
  window.addEventListener('pagehide', () => {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!Object.keys(set).length && !remove.size) return;
    const b = body();
    if (!navigator.sendBeacon?.('/api/kept-settings', new Blob([b], { type: 'application/json' }))) {
      void fetch('/api/kept-settings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: b, keepalive: true }).catch(() => undefined);
    }
  });
  if (Object.keys(set).length) soon();
}

installKeptSettings();
