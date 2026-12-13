// What the star-map workspace's parts share: the tools of Stars mode, the star list's filter, and
// the small actions several parts offer (new group, add a star, delete the selection).
import { store, type StarFilter, type StarTool } from '../store.ts';
import type { Star, StarScene } from '../../world-model/stars.ts';
import { neighboursOf } from '../../world-model/stars.ts';
import { inventName } from '../../world-model/star-generator.ts';
import * as cmd from '../../domain/commands.ts';

export const STAR_TOOLS: Array<{ id: StarTool; name: string; key: string; icon: string; hint: string }> = [
  { id: 'select', name: 'Select', key: 'V', icon: '➤', hint: 'Click a star to select it; Ctrl+click or Shift+click adds or removes one; Shift+drag selects many. Drag to move the map, wheel to zoom. Right-click a star for more.' },
  { id: 'add', name: 'Add star', key: 'A', icon: '✦', hint: 'Click an empty place on the map to put a new star there, then type its name. Its height and type are set above the map.' },
  { id: 'move', name: 'Move', key: 'M', icon: '✥', hint: 'Drag a star to a new place. Drag a selected star to move the whole selection. Real stars are locked in place until you unlock them.' },
  { id: 'group', name: 'Group brush', key: 'G', icon: '◎', hint: 'Click or drag across stars to put them in the group chosen above the map. A star already in the group is taken out; Alt always takes out.' },
  { id: 'lane', name: 'Lane', key: 'L', icon: '⌒', hint: 'Click a star, then another, to join them with a lane. Doing it again removes the lane. A lane shows the real distance between its stars.' },
  { id: 'measure', name: 'Measure', key: 'R', icon: '⟷', hint: 'Click two stars or places to measure between them. Between stars you get the real distance in space as well as the distance on the map.' },
];

/** The stars a filter lets through, in the scene's order (nearest the centre first). */
export function filterStars(scene: StarScene, f: StarFilter): Star[] {
  const q = f.text.trim().toLowerCase();
  const group = f.group !== 'any' && f.group !== 'none' ? scene.groupById.get(f.group) : null;
  return scene.stars.filter((s) => {
    if (q && !s.name.toLowerCase().includes(q) && !s.original.toLowerCase().includes(q) && !s.designation.toLowerCase().includes(q)) return false;
    if (f.rank !== 'any' && s.rank !== f.rank) return false;
    if (f.visibility !== 'any' && s.visibility !== f.visibility) return false;
    if (f.cls !== 'any' && s.cls !== f.cls) return false;
    if (f.source !== 'any' && (f.source === 'real' ? !s.source.startsWith('hyg:') : s.source !== f.source)) return false;
    if (f.group === 'none' && scene.groupsOf.has(s.id)) return false;
    if (group && !group.members.has(s.id)) return false;
    if (f.group !== 'any' && f.group !== 'none' && !group) return false;
    return true;
  });
}

export function filterIsOn(f: StarFilter): boolean {
  return !!f.text.trim() || f.rank !== 'any' || f.visibility !== 'any' || f.cls !== 'any' || f.group !== 'any' || f.source !== 'any';
}

/** A name for a new group that no group of this map has yet. */
export function freshGroupName(scene: StarScene): string {
  const taken = new Set(scene.groups.map((g) => g.name.toLowerCase()));
  for (let n = scene.groups.length + 1; ; n++) if (!taken.has(`group ${n}`)) return `Group ${n}`;
}

/** Make a group (of the given stars, if any), choose it for the Group brush and open it for naming. */
export function newGroup(starIds: string[] = [], open = true): string | undefined {
  const id = store.execute((w) => cmd.createStarGroup(w, store.spaceId, freshGroupName(store.scene), { starIds }));
  if (id) store.set({ brushGroupId: id, ...(open ? { selection: { kind: 'starGroup', id }, starList: 'groups', focusName: store.focusName + 1 } : {}) });
  return id;
}

/** Put a new star at a place on the map (light-years), select it and open it for naming. */
export function addStarAt(x: number, y: number): string | undefined {
  const scene = store.scene;
  const round = (v: number) => Math.round(v * 1000) / 1000;
  let name: string | undefined;
  if (store.newStar.naming === 'invented') {
    const taken = new Set(scene.stars.map((s) => s.name.toLowerCase()));
    for (let i = 0; i < 50 && !name; i++) { const n = inventName(Math.random); if (!taken.has(n.toLowerCase())) name = n; }
  }
  const ids = store.execute((w) => cmd.addStars(w, store.spaceId, [{ x: round(x), y: round(y), z: store.newStar.height, cls: store.newStar.cls, name }]));
  if (ids?.length) store.set({ selection: { kind: 'stars', ids }, focusName: store.focusName + 1 });
  return ids?.[0];
}

export function deleteSelectedStars(): void {
  const ids = store.starIds;
  if (!ids.length) return;
  store.execute((w) => cmd.deleteStars(w, ids));
}

/** Add to the selection every star really within `range` light-years of a star already selected. */
export function growSelection(range: number): number {
  const scene = store.scene;
  const now = new Set(store.starIds);
  const add = new Set<string>();
  for (const id of now) {
    const s = scene.byId.get(id);
    if (!s) continue;
    for (const n of neighboursOf(scene.stars, s, range)) if (!now.has(n.star.id) && (n.star.visibility !== 2 || store.showHiddenStars)) add.add(n.star.id);
  }
  if (add.size) store.selectStars([...add], 'add');
  return add.size;
}

/** The name of whoever holds the place a star sits at on the current date and layer (null: nobody). */
export function holderOf(star: Pick<Star, 'lon' | 'lat'>, lonLatToVec: (lon: number, lat: number) => [number, number, number]): { name: string; color: string } | null {
  if (!store.world || !store.engine || !store.layerId) return null;
  const v = store.engine.valueAtPoint(store.spaceId, store.layerId, lonLatToVec(star.lon, star.lat), store.time);
  const e = v ? store.world.get('entity', v) : null;
  return e ? { name: e.name, color: e.color } : null;
}
