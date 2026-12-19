// (D611, continuity-11) The interface's kept settings (layouts, views, places, choices) as well in a file of the desktop
// app's own data. The browser keeps them per address, and the desktop app takes another address when its usual one is
// taken (by the browser version, say): for that run they seemed lost. The file does not depend on the address.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** Only the interface's own keys are kept, each at most this long (a setting, not a store of work). */
export const KEPT_PREFIX = 'mapmaker.';
export const KEPT_VALUE_LIMIT = 512 * 1024;

export function readKept(file: string): Record<string, string> {
  if (!existsSync(file)) return {};
  try {
    const o = JSON.parse(readFileSync(file, 'utf8')) as { values?: Record<string, unknown> };
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(o.values ?? {})) if (k.startsWith(KEPT_PREFIX) && typeof v === 'string') out[k] = v;
    return out;
  } catch { return {}; }
}

/** Settings set and taken away, written at once (a whole new file put in place: never half written). */
export function changeKept(file: string, set: Record<string, unknown> = {}, remove: unknown[] = []): Record<string, string> {
  const values = readKept(file);
  for (const [k, v] of Object.entries(set)) {
    if (k.startsWith(KEPT_PREFIX) && typeof v === 'string' && v.length <= KEPT_VALUE_LIMIT) values[k] = v;
  }
  for (const k of remove) if (typeof k === 'string') delete values[k];
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify({ values }));
  renameSync(`${file}.tmp`, file);
  return values;
}
