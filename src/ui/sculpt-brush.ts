/**
 * The sculpting brush's choices (D531): each brush keeps its own size and strength while the app is open
 * (mapstudio-51), the common brushes have number keys (mapstudio-52), and [ ] change the size, Shift+[ ] the strength
 * (mapstudio-50).
 */
import { store } from './store.ts';
import { SCULPT_TOOLS, type SculptTool } from '../terrain/sculpt.ts';

/** The brushes shown as buttons, in the order of their keys 1 to 8. */
export const COMMON_BRUSHES: readonly SculptTool[] = ['raise', 'lower', 'mountains', 'valley', 'smooth', 'land', 'sea', 'river'];
/** The rest, under More, in groups. */
export const MORE_BRUSHES: ReadonlyArray<{ group: string; ids: readonly SculptTool[] }> = [
  { group: 'Shape', ids: ['crater', 'island', 'roughen'] },
  { group: 'Even out', ids: ['flatten', 'erode'] },
  { group: 'Land and sea', ids: ['coast-land', 'coast-sea', 'biome'] },
];

const kept = new Map<SculptTool, { radiusKm: number; strength: number }>();

/** Take a brush: the one in hand keeps its size and strength; the new one gets back its own (or its defaults). */
export function chooseBrush(id: SculptTool): void {
  const b = store.sculpt;
  if (b.tool === id) return;
  kept.set(b.tool, { radiusKm: b.radiusKm, strength: b.strength });
  const t = SCULPT_TOOLS.find((x) => x.id === id)!;
  const own = kept.get(id);
  const radiusKm = own?.radiusKm ?? (id === 'river' ? 30 : b.tool === 'river' ? 300 : b.radiusKm);
  const strength = own?.strength ?? (t.strength || b.strength);
  store.set({ sculpt: { ...b, tool: id, radiusKm, strength }, riverDraft: [] });
}

/** [ and ] (a quarter smaller or larger); with Shift, the strength. */
export function nudgeBrush(strength: boolean, up: boolean): void {
  const b = store.sculpt, f = up ? 1.25 : 0.8;
  if (strength) store.set({ sculpt: { ...b, strength: Math.max(1, Math.min(10000, Math.round(b.strength * f))) } });
  else store.set({ sculpt: { ...b, radiusKm: Math.max(1, Math.min(5000, Math.round(b.radiusKm * f))) } });
}

/** The brush keys heard by the map while Terrain is in hand: true when the key was used. */
export function brushKey(e: KeyboardEvent): boolean {
  if (store.tool !== 'sculpt' || e.ctrlKey || e.metaKey || e.altKey) return false;
  if (e.code === 'BracketLeft' || e.code === 'BracketRight') { nudgeBrush(e.shiftKey, e.code === 'BracketRight'); return true; }
  if (!e.shiftKey && /^[1-8]$/.test(e.key) && !store.riverDraft.length) { chooseBrush(COMMON_BRUSHES[Number(e.key) - 1]); return true; }
  return false;
}
