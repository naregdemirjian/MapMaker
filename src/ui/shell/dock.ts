// Panels that dock (S1 of the studios, D234), as Premiere's do. A page's layout is a tree: groups of panels shown as
// tabs ("stacks"), side by side or one above the other in "splits", plus panels floating over everything. A panel is
// dragged by its tab into another group (it joins its tabs), to an edge of one (the group is split there), or out
// (it floats); groups are resized by the edges between them. Only data and pure functions here: Dock.tsx draws it.
//
// Sizes run along the split a node is in: pixels, or 0 for "takes what is left" (shared equally when several do);
// every split keeps at least one such flexible child, so the layout always fills its room.

export type PanelId = string;
export type Dir = 'row' | 'col';
// (D501) `folded`: a side column folded to a thin strip (its panels kept, shown again with one click; kept with the
// workspace like every other part of the layout).
export interface DockStack { kind: 'stack'; id: string; panels: PanelId[]; active: PanelId; size: number; folded?: boolean }
export interface DockSplit { kind: 'split'; id: string; dir: Dir; children: DockNode[]; size: number; folded?: boolean }
export type DockNode = DockStack | DockSplit;
export interface DockFloat { id: string; panels: PanelId[]; active: PanelId; x: number; y: number; w: number; h: number }
export interface DockLayout { root: DockNode; floats: DockFloat[] }
/** Where a panel is dropped on a group: into its tabs, or beside it on one side. */
export type Zone = 'center' | 'left' | 'right' | 'top' | 'bottom';

/** The panel every layout must hold (the map, or the shot's preview): it can be moved but not closed. */
export const VIEWER = 'viewer';
/** The least a group may measure, pixels, across and down. */
export const MIN_W = 120, MIN_H = 60;

let seq = 0;
const newId = (p: string) => `${p}${(++seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** A group of tabs, its first panel shown. */
export const stack = (panels: PanelId[], size = 0, active?: PanelId): DockStack => ({ kind: 'stack', id: newId('s'), panels, active: active ?? panels[0], size });
/** Groups side by side ('row') or one above the other ('col'). */
export const split = (dir: Dir, children: DockNode[], size = 0): DockSplit => ({ kind: 'split', id: newId('d'), dir, children, size });

function* stacks(n: DockNode): Generator<DockStack> {
  if (n.kind === 'stack') yield n;
  else for (const c of n.children) yield* stacks(c);
}

/** Every panel open in a layout: the groups' in order, then the floating ones'. */
export function panelsOf(l: DockLayout): PanelId[] {
  const out: PanelId[] = [];
  for (const s of stacks(l.root)) out.push(...s.panels);
  for (const f of l.floats) out.push(...f.panels);
  return out;
}

/**
 * (timeline-93) Whether a group of a column can fold down to its tabs: any but the map's, and on the Timeline page the
 * small map's too (the timeline is the work there; one click on its tab, or Window › Small map, brings it back).
 */
/**
 * (D607) A tab put just after another in the group holding it, where the layout lacks it (a panel added in an update,
 * shown where it belongs); a layout without `after`, or with the tab already, is left as it is.
 */
export function withTabAfter(l: DockLayout, after: PanelId, tab: PanelId): DockLayout {
  if (holderOf(l, tab) || !holderOf(l, after)) return l;
  const put = <T extends { panels: PanelId[] }>(x: T): T => (x.panels.includes(after) ? { ...x, panels: [...x.panels.slice(0, x.panels.indexOf(after) + 1), tab, ...x.panels.slice(x.panels.indexOf(after) + 1)] } : x);
  return { root: mapNode(l.root, (n) => (n.kind === 'stack' ? put(n) : n)), floats: l.floats.map(put) };
}
/** (D674) A layout with those of `tabs` it lacks put after the last of them there is, in the group that has most of `among`; one without such a group is left as it is. */
export function withTabs(l: DockLayout, tabs: PanelId[], among: PanelId[]): DockLayout {
  const missing = tabs.filter((t) => !holderOf(l, t));
  if (!missing.length) return l;
  const groups: Array<DockStack | DockFloat> = [...stacks(l.root), ...l.floats], many = (g: { panels: PanelId[] }) => g.panels.filter((p) => among.includes(p)).length;
  const best = groups.reduce<DockStack | DockFloat | null>((a, g) => (many(g) > (a ? many(a) : 0) ? g : a), null);
  if (!best) return l;
  const at = Math.max(-1, ...best.panels.map((p, i) => (tabs.includes(p) ? i : -1))), panels = at < 0 ? [...best.panels, ...missing] : [...best.panels.slice(0, at + 1), ...missing, ...best.panels.slice(at + 1)];
  const put = <T extends { id: string; panels: PanelId[] }>(x: T): T => (x.id === best.id ? { ...x, panels } : x);
  return { root: mapNode(l.root, (n) => (n.kind === 'stack' ? put(n) : n)), floats: l.floats.map(put) };
}
/** (D7004) A layout with a tab put first in the group that holds another, if it is nowhere and that one is somewhere. */
export function withTabFirst(l: DockLayout, beside: PanelId, tab: PanelId): DockLayout {
  if (holderOf(l, tab) || !holderOf(l, beside)) return l;
  const put = <T extends { panels: PanelId[] }>(x: T): T => (x.panels.includes(beside) ? { ...x, panels: [tab, ...x.panels] } : x);
  return { root: mapNode(l.root, (n) => (n.kind === 'stack' ? put(n) : n)), floats: l.floats.map(put) };
}
export const canFoldGroup = (panels: PanelId[], page: string): boolean => !panels.includes(VIEWER) || page === 'timeline';

/** The groups not folded away (D501): those of a folded column are out of sight. */
function* openStacks(n: DockNode): Generator<DockStack> {
  if (n.folded) return;
  if (n.kind === 'stack') yield n;
  else for (const c of n.children) yield* openStacks(c);
}

/** The panels shown at this moment: the tab in front in each group not folded away, and each floating window. */
export function visiblePanels(l: DockLayout): PanelId[] {
  return [...[...openStacks(l.root)].map((s) => s.active), ...l.floats.map((f) => f.active)];
}

/** Whether a node holds a panel. */
export const holds = (n: DockNode, panel: PanelId): boolean => contains(n, panel);

/**
 * (D501) A side column folded to a thin strip, or opened again: a part of a row of the layout (a group or a column of
 * groups) that does not hold the viewer; (D528) or a group of a column, folded to a thin bar at its place (Presentation's
 * Looks and Effects under the Shot panel). Anything holding the viewer is left as it is.
 */
export function foldNode(l: DockLayout, id: string, folded: boolean): DockLayout {
  let ok = false;
  const visit = (n: DockNode): DockNode => {
    if (n.kind !== 'split') return n;
    const kids = n.children.map((c) => {
      if (c.id === id && !contains(c, VIEWER)) { ok = true; return folded ? { ...c, folded: true } : (({ folded: _f, ...rest }) => rest as DockNode)(c); }
      return visit(c);
    });
    return { ...n, children: kids };
  };
  const root = visit(l.root);
  return ok ? { ...l, root } : l;
}

/** A panel's column opened again, if it was folded away (a panel asked for is never left out of sight). */
export function unfoldFor(l: DockLayout, panel: PanelId): DockLayout {
  const open = (n: DockNode): DockNode => {
    const m: DockNode = n.folded && contains(n, panel) ? (({ folded: _f, ...rest }) => rest as DockNode)(n) : n;
    return m.kind === 'split' ? { ...m, children: m.children.map(open) } : m;
  };
  return { ...l, root: open(l.root) };
}

/** Where a panel is: the group or the floating window holding it, if it is open. */
export function holderOf(l: DockLayout, panel: PanelId): DockStack | DockFloat | null {
  for (const s of stacks(l.root)) if (s.panels.includes(panel)) return s;
  return l.floats.find((f) => f.panels.includes(panel)) ?? null;
}

/** A group or a floating window, by its id. */
export function holderById(l: DockLayout, id: string): DockStack | DockFloat | null {
  for (const s of stacks(l.root)) if (s.id === id) return s;
  return l.floats.find((f) => f.id === id) ?? null;
}

const contains = (n: DockNode, panel: PanelId): boolean => (n.kind === 'stack' ? n.panels.includes(panel) : n.children.some((c) => contains(c, panel)));

/** A node with each node under it (itself included) passed through `fn`, children first. */
function mapNode(n: DockNode, fn: (n: DockNode) => DockNode): DockNode {
  return fn(n.kind === 'split' ? { ...n, children: n.children.map((c) => mapNode(c, fn)) } : n);
}

/**
 * A tree put in order: empty groups taken away, a split of one child replaced by that child (taking the split's
 * size), a split inside one of the same direction opened into it, and at least one flexible child in every split
 * (the one holding the viewer, else the timeline's, else the last). Null when nothing is left.
 */
export function normalize(n: DockNode): DockNode | null {
  if (n.kind === 'stack') {
    if (!n.panels.length) return null;
    return n.panels.includes(n.active) ? n : { ...n, active: n.panels[0] };
  }
  const kids: DockNode[] = [];
  for (const c of n.children) {
    const k = normalize(c);
    if (!k) continue;
    if (k.kind === 'split' && k.dir === n.dir) kids.push(...k.children);
    else kids.push(k);
  }
  if (!kids.length) return null;
  if (kids.length === 1) return { ...kids[0], size: n.size, ...(n.folded ? { folded: true } : {}) };
  if (!kids.some((k) => k.size <= 0)) {
    const main = [VIEWER, 'timeline'].map((id) => kids.findIndex((k) => contains(k, id))).find((at) => at >= 0) ?? -1;
    const i = main >= 0 ? main : kids.length - 1;
    kids[i] = { ...kids[i], size: 0 };
  }
  return { ...n, children: kids };
}

function withRoot(l: DockLayout, root: DockNode | null, floats = l.floats): DockLayout {
  if (root) return { root, floats };
  // (Nothing left docked, the viewer floating: the first floating window docks, filling the area.)
  const [first, ...rest] = floats;
  return first ? { root: stack(first.panels, 0, first.active), floats: rest } : { root: stack([VIEWER]), floats };
}

/** A layout without a panel (where it was, the next tab comes to the front; an emptied group or window goes). */
export function removePanel(l: DockLayout, panel: PanelId): DockLayout {
  const drop = (panels: PanelId[], active: PanelId) => {
    const i = panels.indexOf(panel);
    const rest = panels.filter((p) => p !== panel);
    return { panels: rest, active: active === panel ? rest[Math.min(i, rest.length - 1)] ?? '' : active };
  };
  const root = mapNode(l.root, (n) => (n.kind === 'stack' && n.panels.includes(panel) ? { ...n, ...drop(n.panels, n.active) } : n));
  const floats = l.floats.map((f) => (f.panels.includes(panel) ? { ...f, ...drop(f.panels, f.active) } : f)).filter((f) => f.panels.length);
  return withRoot(l, normalize(root), floats);
}

/** A group's (or a floating window's) tab brought to the front. */
export function activate(l: DockLayout, holderId: string, panel: PanelId): DockLayout {
  l = unfoldFor(l, panel);
  return {
    root: mapNode(l.root, (n) => (n.kind === 'stack' && n.id === holderId && n.panels.includes(panel) ? { ...n, active: panel } : n)),
    floats: l.floats.map((f) => (f.id === holderId && f.panels.includes(panel) ? { ...f, active: panel } : f)),
  };
}

/**
 * A panel dropped on a group (or a floating window) `targetId`: into its tabs ('center'), or beside it on a side, in
 * a group of its own `newSize` pixels across (or down; 0: sharing what is left). Dropped on its own group's side while
 * alone in it: nothing changes. A floating window takes panels into its tabs only.
 */
export function dockPanel(l: DockLayout, panel: PanelId, targetId: string, zone: Zone, newSize = 280): DockLayout {
  const target = holderById(l, targetId);
  if (!target) return l;
  const floating = !('kind' in target);
  if (floating) zone = 'center';
  if (target.panels.includes(panel) && (zone === 'center' || target.panels.length === 1)) return activate(l, targetId, panel);
  const removed = removePanel(l, panel);
  if (zone === 'center') {
    const add = <T extends { id: string; panels: PanelId[]; active: PanelId }>(h: T): T => (h.id === targetId ? { ...h, panels: [...h.panels, panel], active: panel } : h);
    return { root: mapNode(removed.root, (n) => (n.kind === 'stack' ? add(n) : n)), floats: removed.floats.map(add) };
  }
  const dir: Dir = zone === 'left' || zone === 'right' ? 'row' : 'col';
  const before = zone === 'left' || zone === 'top';
  const fresh = stack([panel], newSize > 0 ? Math.max(1, Math.round(newSize)) : 0);
  const place = (n: DockNode): DockNode => {
    if (n.kind === 'stack') return n.id === targetId ? split(dir, before ? [fresh, { ...n, size: 0 }] : [{ ...n, size: 0 }, fresh], n.size) : n;
    const i = n.children.findIndex((c) => c.kind === 'stack' && c.id === targetId);
    if (i >= 0 && n.dir === dir) {
      const kids = [...n.children];
      kids.splice(before ? i : i + 1, 0, fresh);
      return { ...n, children: kids };
    }
    return { ...n, children: n.children.map(place) };
  };
  return withRoot(removed, normalize(place(removed.root)));
}

/** A panel taken out of its place to float, at `rect` (pixels within the area the panels fill). */
export function floatPanel(l: DockLayout, panel: PanelId, rect: { x: number; y: number; w: number; h: number }): DockLayout {
  const removed = removePanel(l, panel);
  return { ...removed, floats: [...removed.floats, { id: newId('f'), panels: [panel], active: panel, ...rect }] };
}

/** A floating window moved or resized. */
export function placeFloat(l: DockLayout, floatId: string, rect: Partial<{ x: number; y: number; w: number; h: number }>): DockLayout {
  return { ...l, floats: l.floats.map((f) => (f.id === floatId ? { ...f, ...rect } : f)) };
}

/**
 * The edge between children `index` and `index + 1` of split `splitId` dragged by `by` pixels (right or down
 * positive), the two measuring `measured` on screen now. A fixed child changes size, a flexible one gives or takes
 * what is left; two flexible ones: the first becomes fixed. Neither is made smaller than its least (`least`; else the
 * least a group may be), nor than it is already when smaller.
 */
export function resizeAt(l: DockLayout, splitId: string, index: number, by: number, measured: [number, number], least?: [number, number]): DockLayout {
  const root = mapNode(l.root, (n) => {
    if (n.kind !== 'split' || n.id !== splitId || index < 0 || index + 1 >= n.children.length) return n;
    const a = n.children[index], b = n.children[index + 1];
    const min = n.dir === 'row' ? MIN_W : MIN_H, [la, lb] = least ?? [min, min];
    const d = Math.max(Math.min(la, measured[0]) - measured[0], Math.min(measured[1] - Math.min(lb, measured[1]), by));
    const kids = [...n.children];
    if (a.size > 0 || b.size <= 0) kids[index] = { ...a, size: Math.round(measured[0] + d) };
    if (b.size > 0) kids[index + 1] = { ...b, size: Math.round(measured[1] - d) };
    return { ...n, children: kids };
  });
  return withRoot(l, normalize(root));
}

/**
 * (shell-62) The edge between children `index` and `index + 1` of split `splitId` double-clicked: the two take the
 * sizes they had in `originals` (the page's saved layout, then its first), found there by the panels they hold. A part the original
 * has not in that shape keeps its size.
 */
export function resetSizesAt(l: DockLayout, splitId: string, index: number, ...originals: DockLayout[]): DockLayout {
  const key = (n: DockNode) => [...panelsIn(n)].sort().join('|');
  const was = new Map<string, number>();
  // (The first layout named that holds a part decides its size.)
  const walk = (n: DockNode) => { if (!was.has(key(n))) was.set(key(n), n.size); if (n.kind === 'split') n.children.forEach(walk); };
  for (const o of originals) walk(o.root);
  const root = mapNode(l.root, (n) => {
    if (n.kind !== 'split' || n.id !== splitId || index < 0 || index + 1 >= n.children.length) return n;
    const kids = [...n.children];
    for (const i of [index, index + 1]) { const size = was.get(key(kids[i])); if (size !== undefined) kids[i] = { ...kids[i], size }; }
    return { ...n, children: kids };
  });
  return withRoot(l, normalize(root));
}

/** (D677) How high the part of a column with a panel in it is (0: it has no height of its own), and that part made as high as said (a floating window: as high). */
export function heightOf(l: DockLayout, panel: PanelId): number {
  let size = l.floats.find((f) => f.panels.includes(panel))?.h ?? 0;
  mapNode(l.root, (n) => { const c = n.kind === 'split' && n.dir === 'col' ? n.children.find((x) => contains(x, panel)) : null; if (c && c.size > 0 && !size) size = c.size; return n; });
  return size;
}
export function withHeight(l: DockLayout, panel: PanelId, size: number): DockLayout {
  let done = false;
  const root = mapNode(l.root, (n) => {
    if (done || n.kind !== 'split' || n.dir !== 'col' || !n.children.some((c) => c.size > 0 && contains(c, panel))) return n;
    done = true;
    return { ...n, children: n.children.map((c) => (contains(c, panel) ? { ...c, size } : c)) };
  });
  return { root, floats: l.floats.map((f) => (f.panels.includes(panel) ? { ...f, h: Math.max(MIN_H, size) } : f)) };
}

/** Every panel in a node. */
const panelsIn = (n: DockNode): PanelId[] => [...stacks(n)].flatMap((st) => st.panels);

/**
 * What a panel lay beside in a layout: of the groups sharing its row or column there (or the parts holding them), the
 * nearest that still has a panel open in `now`: that part's panels, one of them open, which way and side, how large the
 * panel's own part was.
 */
function besideOpen(original: DockLayout, now: DockLayout, panel: PanelId): { within: Set<PanelId>; anchor: PanelId; dir: Dir; before: boolean; size: number } | null {
  const path: DockSplit[] = [];
  const find = (n: DockNode): boolean => {
    if (n.kind === 'stack') return n.panels.includes(panel);
    path.push(n);
    if (n.children.some(find)) return true;
    path.pop();
    return false;
  };
  if (!find(original.root)) return null;
  // From the split holding its group outwards; in each, the parts nearest to it first.
  for (let k = path.length - 1; k >= 0; k--) {
    const sp = path[k], i = sp.children.findIndex((c) => contains(c, panel));
    const order = sp.children.map((_, j) => j).filter((j) => j !== i).sort((a, b) => Math.abs(a - i) - Math.abs(b - i));
    for (const j of order) {
      const within = new Set(panelsIn(sp.children[j]));
      const anchor = [...within].find((p) => { const h = holderOf(now, p); return !!h && 'kind' in h; });
      if (anchor) return { within, anchor, dir: sp.dir, before: i < j, size: sp.children[i].size };
    }
  }
  return null;
}

/**
 * A panel in a group of its own beside a part of the layout (the largest holding `anchor` with only panels of `within`):
 * next to it in the row or column it is in when that runs the way wanted, else the two of them in one of their own.
 */
function placeBeside(l: DockLayout, panel: PanelId, within: Set<PanelId>, anchor: PanelId, dir: Dir, before: boolean, size: number): DockLayout {
  const fresh = stack([panel], size > 0 ? Math.round(size) : 0);
  const isPart = (n: DockNode) => contains(n, anchor) && panelsIn(n).every((p) => within.has(p));
  let done = false;
  const visit = (n: DockNode): DockNode => {
    if (done) return n;
    if (isPart(n)) { done = true; return split(dir, before ? [fresh, { ...n, size: 0 }] : [{ ...n, size: 0 }, fresh], n.size); }
    if (n.kind === 'stack') return n;
    const i = n.dir === dir ? n.children.findIndex(isPart) : -1;
    if (i >= 0) {
      done = true;
      const kids = [...n.children];
      kids.splice(before ? i : i + 1, 0, fresh);
      return { ...n, children: kids };
    }
    return { ...n, children: n.children.map(visit) };
  };
  return withRoot(l, normalize(visit(l.root)));
}

/**
 * A panel opened again: in front where it is, if it is open; else in the group it shares in `original` (the page's
 * first layout) with a panel open now, in its place among them; else in a group of its own beside the part it lay
 * beside there (the nearest with a panel open now; on the same side, as large); else (not in that layout at all)
 * floating.
 */
export function openPanel(l: DockLayout, panel: PanelId, original: DockLayout): DockLayout {
  const here = holderOf(l, panel);
  if (here) return activate(l, here.id, panel);
  const home = holderOf(original, panel);
  for (const other of home?.panels ?? []) {
    const h = holderOf(l, other);
    if (!h) continue;
    // (Among them in its place as at first: before the first of those after it there that is with them now.)
    const after = home!.panels.slice(home!.panels.indexOf(panel) + 1).find((q) => h.panels.includes(q));
    const panels = [...h.panels];
    panels.splice(after ? panels.indexOf(after) : panels.length, 0, panel);
    const put = <T extends { id: string; panels: PanelId[]; active: PanelId }>(x: T): T => (x.id === h.id ? { ...x, panels, active: panel } : x);
    return { root: mapNode(l.root, (n) => (n.kind === 'stack' ? put(n) : n)), floats: l.floats.map(put) };
  }
  const near = besideOpen(original, l, panel);
  if (near) return placeBeside(l, panel, near.within, near.anchor, near.dir, near.before, near.size);
  const n = l.floats.length;
  return { ...l, floats: [...l.floats, { id: newId('f'), panels: [panel], active: panel, x: 120 + 24 * n, y: 60 + 24 * n, w: 320, h: 420 }] };
}

/** (D674) Panels that have another's name now: the Events list and the chapters' are the Story list. */
const NOW_CALLED: Record<string, PanelId> = { events: 'story', groups: 'story' };
export const nowCalled = (p: PanelId): PanelId => NOW_CALLED[p] ?? p;

/**
 * Whatever was kept, made valid: unknown panels and second copies taken away, sizes made sensible, the tree put in
 * order. Without a required panel (the viewer), or not a layout at all: `fallback`.
 */
export function cleanLayout(raw: unknown, known: (p: PanelId) => boolean, fallback: DockLayout, required: PanelId[] = [VIEWER]): DockLayout {
  const seen = new Set<PanelId>();
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const panelsFrom = (v: unknown): PanelId[] => (Array.isArray(v) ? v : []).filter((p): p is string => typeof p === 'string').map(nowCalled).filter((p) => known(p) && !seen.has(p) && !!seen.add(p));
  const front = (v: unknown, panels: PanelId[]): PanelId => { const p = typeof v === 'string' ? nowCalled(v) : ''; return panels.includes(p) ? p : panels[0]; };
  const id = (v: unknown, p: string) => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : newId(p));
  const node = (v: unknown, depth: number): DockNode | null => {
    if (!v || typeof v !== 'object' || depth > 12) return null;
    const r = v as Record<string, unknown>;
    const size = Math.max(0, Math.min(4000, Math.round(num(r.size, 0))));
    if (r.kind === 'stack') {
      const panels = panelsFrom(r.panels);
      return panels.length ? { kind: 'stack', id: id(r.id, 's'), panels, active: front(r.active, panels), size, ...(r.folded === true ? { folded: true } : {}) } : null;
    }
    if (r.kind === 'split' && (r.dir === 'row' || r.dir === 'col') && Array.isArray(r.children)) {
      return { kind: 'split', id: id(r.id, 'd'), dir: r.dir, children: r.children.map((c) => node(c, depth + 1)).filter((c): c is DockNode => !!c), size, ...(r.folded === true ? { folded: true } : {}) };
    }
    return null;
  };
  if (!raw || typeof raw !== 'object') return fallback;
  const r = raw as Record<string, unknown>;
  const root = node(r.root, 0);
  const floats: DockFloat[] = [];
  for (const f of Array.isArray(r.floats) ? r.floats : []) {
    if (!f || typeof f !== 'object') continue;
    const v = f as Record<string, unknown>;
    const panels = panelsFrom(v.panels);
    if (!panels.length) continue;
    floats.push({ id: id(v.id, 'f'), panels, active: front(v.active, panels),
      x: Math.round(num(v.x, 80)), y: Math.round(num(v.y, 60)), w: Math.max(MIN_W, Math.round(num(v.w, 320))), h: Math.max(MIN_H, Math.round(num(v.h, 400))) });
  }
  const tidy = root ? normalize(root) : null;
  if (!tidy || required.some((p) => !seen.has(p))) return fallback;
  return { root: tidy, floats };
}

/** The groups whose top edge is the top of the area (under the tool options, which may hang over them). */
export function topStacks(n: DockNode, top = true, out = new Set<string>()): Set<string> {
  if (n.kind === 'stack') { if (top) out.add(n.id); return out; }
  n.children.forEach((c, i) => topStacks(c, top && (n.dir === 'row' || i === 0), out));
  return out;
}

/** Two layouts the same in shape and panels (ids and exact sizes aside, as Save and Reset compare them). */
export function sameShape(a: DockLayout, b: DockLayout): boolean {
  const sig = (n: DockNode): string => (n.kind === 'stack' ? `[${n.panels.join(',')}]` : `${n.dir}(${n.children.map(sig).join(' ')})`);
  return sig(a.root) === sig(b.root) && a.floats.map((f) => f.panels.join(',')).join('|') === b.floats.map((f) => f.panels.join(',')).join('|');
}
