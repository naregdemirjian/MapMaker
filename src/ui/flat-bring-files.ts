// Bringing in (the flat maps' later list, step 2), the page's side: files dropped on a flat map or chosen are read
// (a PSD by ag-psd, the rest by the app's own readers), a where-file joined to the picture or drawing sent with it,
// and the window opened to say what each layer becomes.
import { readPsd } from 'ag-psd';
import { store } from './store.ts';
import { flatOf, sheetBox, GROUPS, type FlatSettings } from '../domain/flat.ts';
import { readBrought, readWhere, withWhere, psdBrought, type Brought, type BroughtShape, type Box, type PsdNode, type Where } from '../domain/flat-bring.ts';
import { toPlan } from './flat-tool.ts';
import type { View } from '../render-engine/camera.ts';

/** The files waiting in the window, one at a time, and the part of the map in view when they came. */
export interface BringPending { list: Brought[]; view: Box | null; hooks?: BringHooks }
/**
 * (D640) A linked file brought back: what was brought before taken out first (`prepare`; null: nothing left to offer),
 * and told what came in (its shapes, and the thing each picture layer made) once it has.
 */
export interface BringHooks {
  prepare?: (b: Brought) => Promise<Brought | null>;
  after?: (b: Brought, came: { shapes: BroughtShape[]; pics: Record<string, string> }) => Promise<void> | void;
  /** Nothing said when nothing is left to bring in (the caller says it). */
  quietIfNone?: boolean;
}
let pending: BringPending | null = null;
export const bringPending = (): BringPending | null => pending;
export function bringNext(): void { if (pending) { pending = { ...pending, list: pending.list.slice(1) }; if (!pending.list.length) pending = null; } }
export function bringClear(): void { pending = null; }

/** The part of the plan a view shows (metres), or null. */
export function viewBox(view: View | null | undefined): Box | null {
  if (!view) return null;
  const pts = [[0, 0], [view.width, 0], [0, view.height], [view.width, view.height]].map((p) => toPlan(view, p as [number, number])).filter((p): p is [number, number] => !!p);
  if (pts.length < 4) return null;
  return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
}

export const BRING_ACCEPT = '.geojson,.json,.dxf,.svg,.psd,application/geo+json,image/svg+xml,image/vnd.adobe.photoshop';
const stem = (name: string) => name.replace(/\.where\.json$/i, '').replace(/\.[^.]+$/, '').toLowerCase();

/**
 * A picture or drawing of this very map sent without its where-file: our SVG names the map; a PSD has the groups
 * Send to… writes. If its shape is the map's (with its sheet), it shows the whole of it: it comes back in place.
 */
export function guessWhere(b: Brought, f: FlatSettings, mapName: string): Where | null {
  if (!b.pixels || b.where) return null;
  const ours = b.format === 'svg' ? b.ownMap === mapName : b.format === 'psd' && b.layers.length > 0 && b.layers.every((l) => [...GROUPS.map((g) => g.name), 'Districts and owners'].includes(l.name.split(' › ')[0]));
  if (!ours) return null;
  const bx = sheetBox(f), [w, h] = b.pixels;
  if (Math.abs((bx[2] - bx[0]) / (bx[3] - bx[1]) - w / h) > 0.005 * (w / h)) return null;
  return { tl: [bx[0], bx[3]], mpp: (bx[2] - bx[0]) / w, map: mapName, layers: b.layers.map((l) => l.name) };
}

/** Reads files and opens the window (or says plainly what could not be read). */
export async function bringInFiles(files: File[], view: View | null, hooks?: BringHooks): Promise<void> {
  const sp = store.world?.get('map_space', store.spaceId), f = flatOf(sp);
  if (!sp || !f) { store.toast('Open a flat map first: files are brought in onto a flat map.', 'refusal'); return; }
  const wheres = new Map<string, Where>();
  const read: Brought[] = [], refused: string[] = [];
  for (const file of files) {
    if (/\.where\.json$/i.test(file.name)) { const w = readWhere(await file.text()); if (w) wheres.set(stem(file.name), w); else refused.push(`${file.name}: not a where-file of Map Maker`); }
  }
  for (const file of files) {
    if (/\.where\.json$/i.test(file.name)) continue;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let b: Brought;
      if (/\.(psd|psb)$/i.test(file.name)) {
        const psd = readPsd(bytes, { useImageData: true, skipCompositeImageData: true, skipThumbnail: true, skipLinkedFilesData: true }) as unknown as { width: number; height: number; children?: PsdNode[] };
        b = psdBrought(psd, file.name);
      } else b = readBrought(file.name, bytes, (planet) => store.world?.all('map_space').find((sp) => sp.name === planet && sp.kind === 'sphere')?.radius_m ?? null);
      if (!b.layers.length) { refused.push(`${file.name}: nothing in it that a map can show`); continue; }
      // Its where-file: by name, or the only one dropped with it.
      const w = wheres.get(stem(file.name)) ?? (wheres.size === 1 && (b.format === 'svg' || b.format === 'psd') ? [...wheres.values()][0] : null);
      if (w && (b.format === 'svg' || b.format === 'psd')) b = withWhere(b, w);
      else { const g = guessWhere(b, f, sp.name); if (g) b = withWhere(b, g); }
      if (hooks?.prepare) { const left = await hooks.prepare(b); if (!left) continue; b = left; }
      read.push(b);
    } catch (e) { refused.push(`${file.name}: ${(e as Error).message}`); }
  }
  if (refused.length) store.toast(refused.join(' '), 'refusal');
  if (!read.length) { if (!refused.length && !hooks?.quietIfNone) store.toast('Drop GeoJSON, DXF, SVG or PSD files (with the where-file sent beside them, if they were exported from here).', 'refusal'); return; }
  pending = { list: read, view: viewBox(view), ...(hooks ? { hooks } : {}) };
  store.set({ dialog: 'flat-bring' });
}
