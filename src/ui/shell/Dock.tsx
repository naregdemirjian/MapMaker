// The docking panels drawn (S1, D234; the layout and what is done to it: dock.ts). Each group of panels has a row of
// tabs: a tab dragged into another group joins its tabs, to an edge of one splits it there, anywhere else floats; a
// click brings it to the front; its × closes it. The edges between groups are dragged to resize them. A floating
// window is moved by its title row and resized by its corner.
//
// Each panel's contents are drawn once, into an element of their own that is moved to wherever the panel's tab is
// (React portals): moving a panel, or opening another page, does not draw the map again from nothing.
import { Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useStore, store, type MenuItem, type AppStore } from '../store.ts';
import { BUILD_TOOLS_W, buildToolsLeft } from '../components/FlatBuild.tsx';
import { panelsOf, removePanel, dockPanel, floatPanel, placeFloat, resizeAt, resetSizesAt, activate, topStacks, visiblePanels, holds, holderOf, holderById, canFoldGroup, MIN_W, MIN_H, VIEWER, type DockNode, type DockSplit, type DockStack, type DockFloat, type Zone, type PanelId } from './dock.ts';
import { asideAway, asideHere, cornerWanted, holdsMap, letAsideGo, useCornerRoom } from './aside.ts';
import { panelInfo, panelOn, panelFits, closableOn, homeDock, defaultDock, ORGANISER, type Page } from './studios.ts';
import { toolsFor } from '../tools.ts';
import { keyWords } from '../keys.ts';
import { PanelContent, panelTitle } from './panels.tsx';
import { openMenu } from '../components/ContextMenu.tsx';
import { Icon, Fold } from '../components/Icon.tsx';
import { NotesCell } from '../plan/PlanNotes.tsx';
import { planAlone } from '../plan/turn.ts';

// ---- each panel's own element, moved to where its tab is
const hosts = new Map<PanelId, HTMLDivElement>();
function hostFor(id: PanelId): HTMLDivElement {
  let h = hosts.get(id);
  if (!h) {
    h = document.createElement('div');
    h.className = 'dock-panel-host';
    h.dataset.panel = id;
    hosts.set(id, h);
  }
  return h;
}

/** Where a group shows the panel in front: that panel's element is put here. */
export function PanelSlot({ id, rests }: { id: PanelId; rests: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!, h = hostFor(id);
    el.appendChild(h);
    return () => { if (h.parentNode === el) el.removeChild(h); };
  }, [id]);
  return <div className={`dock-body${rests}`} ref={ref} />;
}

// ---- a tab being dragged
type Target = { id: string; zone: Zone; rect: DOMRect } | { float: true };
interface Drag { panel: PanelId; x: number; y: number; target: Target | null }
let dragNow: Drag | null = null;
const dragListeners = new Set<() => void>();
function setDrag(d: Drag | null) { dragNow = d; for (const f of dragListeners) f(); }
const useDrag = () => useSyncExternalStore((f) => { dragListeners.add(f); return () => { dragListeners.delete(f); }; }, () => dragNow);

/**
 * What lies under the pointer for a tab dropped there: a group (into its tabs, or one of its sides), or nothing (it
 * floats). Held with Ctrl, it floats wherever it is let go (as in Premiere).
 */
function targetAt(x: number, y: number, float = false): Target {
  if (float) return { float: true };
  for (const el of document.elementsFromPoint(x, y)) {
    const holder = (el as HTMLElement).closest?.('[data-dock-holder]') as HTMLElement | null;
    if (!holder) continue;
    const rect = holder.getBoundingClientRect(), id = holder.dataset.dockHolder!;
    if (holder.dataset.float || (el as HTMLElement).closest('.dock-tabs')) return { id, zone: 'center', rect };
    const sides: Array<[Zone, number]> = [['left', (x - rect.left) / rect.width], ['right', (rect.right - x) / rect.width], ['top', (y - rect.top) / rect.height], ['bottom', (rect.bottom - y) / rect.height]];
    sides.sort((a, b) => a[1] - b[1]);
    return { id, zone: sides[0][1] < 0.25 ? sides[0][0] : 'center', rect };
  }
  return { float: true };
}

function drop(d: Drag) {
  const l = store.dockNow(), t = d.target;
  if (!t) return;
  // (shell-24, D553) Said in a note whose Undo puts it back as it was.
  if (!('float' in t) && holderOf(l, d.panel)?.id === t.id && t.zone === 'center') return;
  setTimeout(() => { if (store.dockNow() !== l) store.toast(`${panelTitle(d.panel, store.pageNow())} moved.`, 'info', { label: 'Undo', run: () => store.setDock(l) }); });
  if ('float' in t) {
    const area = document.querySelector('.dock-area')!.getBoundingClientRect();
    store.setDock(floatPanel(l, d.panel, { x: Math.round(d.x - area.left - 60), y: Math.round(d.y - area.top - 12), w: 320, h: 420 }));
    return;
  }
  const across = t.zone === 'left' || t.zone === 'right';
  const size = across ? Math.max(160, Math.min(420, t.rect.width / 2)) : Math.max(100, Math.min(400, t.rect.height / 2));
  store.setDock(dockPanel(l, d.panel, t.id, t.zone, size));
}

/** A tab pressed: a click brings its panel to the front; dragged past a few pixels, it is carried to where it is let go. */
function pressTab(e: React.PointerEvent, panel: PanelId, holderId: string) {
  if (e.button !== 0) return;
  const x0 = e.clientX, y0 = e.clientY;
  // (Held by the tab while it is carried: what it passes over is not hovered.)
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  let moving = false;
  const move = (m: PointerEvent) => {
    if (!moving && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
    if (!moving) { moving = true; document.body.classList.add('dock-dragging'); }
    setDrag({ panel, x: m.clientX, y: m.clientY, target: targetAt(m.clientX, m.clientY, m.ctrlKey || m.metaKey) });
  };
  const end = (u: PointerEvent, cancelled: boolean) => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', cancel);
    window.removeEventListener('keydown', key, true);
    document.body.classList.remove('dock-dragging');
    const d = dragNow;
    setDrag(null);
    if (cancelled) return;
    if (moving && d) drop({ ...d, x: u.clientX, y: u.clientY, target: targetAt(u.clientX, u.clientY, u.ctrlKey || u.metaKey) });
    else if (!moving) {
      store.setDock(activate(store.dockNow(), holderId, panel));
      // (shell-20) A tab of a group folded down to its tabs opens the group with that panel in front.
      const h = holderOf(store.dockNow(), panel);
      if (h && 'size' in h && document.querySelector(`[data-dock-holder="${h.id}"].shut`)) store.shutGroup(h.panels[0], false);
    }
  };
  const up = (u: PointerEvent) => end(u, false), cancel = (u: PointerEvent) => end(u, true);
  // (shell-23, D553) Esc calls a drag off: the tab stays where it was.
  const key = (k: KeyboardEvent) => { if (k.key === 'Escape' && moving) { k.preventDefault(); k.stopPropagation(); end(new PointerEvent('pointercancel'), true); } };
  window.addEventListener('keydown', key, true);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
}

/** Where a dragged tab would go, shown while it is dragged. */
function DropMark() {
  const d = useDrag();
  if (!d) return null;
  const t = d.target;
  let box: { left: number; top: number; width: number; height: number } | null = null;
  if (t && !('float' in t)) {
    const r = t.rect;
    box = t.zone === 'left' ? { left: r.left, top: r.top, width: r.width / 2, height: r.height }
      : t.zone === 'right' ? { left: r.left + r.width / 2, top: r.top, width: r.width / 2, height: r.height }
      : t.zone === 'top' ? { left: r.left, top: r.top, width: r.width, height: r.height / 2 }
      : t.zone === 'bottom' ? { left: r.left, top: r.top + r.height / 2, width: r.width, height: r.height / 2 }
      : { left: r.left, top: r.top, width: r.width, height: r.height };
  }
  return <>
    {box && <div className="dock-drop-mark" style={box} data-testid="dock-drop-mark" />}
    {/* (shell-55, shell-111) The label says where the panel will land; Ctrl floats it. */}
    <div className="dock-drag-ghost" style={{ left: d.x + 12, top: d.y + 10 }} data-testid="dock-drag-ghost">{panelTitle(d.panel, store.pageNow())} · {landing(t)}</div>
  </>;
}

/** (shell-55) Where a dragged tab would land, in words: 'into Layers', 'right of the map', 'floating'. */
function landing(t: Target | null): string {
  if (!t || 'float' in t) return 'floating';
  const h = holderById(store.dockNow(), t.id), page = store.pageNow();
  const name = !h ? 'there' : h.panels.includes(VIEWER) ? 'the map' : panelTitle(h.active, page);
  return t.zone === 'center' ? `into ${name}` : t.zone === 'left' ? `left of ${name}` : t.zone === 'right' ? `right of ${name}` : t.zone === 'top' ? `above ${name}` : `below ${name}`;
}

/** (shell-24, D553) Panels closed by hand: a note says so, with Undo, and that the Window menu brings them back. */
function closeWithNote(ids: PanelId[]) {
  const before = store.dockNow(), page = store.pageNow();
  for (const q of ids) store.closePanel(q);
  if (store.dockNow() === before) return;
  const names = ids.map((q) => panelTitle(q, page)).join(', ');
  store.toast(`${names} closed. The Window menu brings ${ids.length > 1 ? 'them' : 'it'} back too.`, 'info', { label: 'Undo', run: () => store.setDock(before) });
}

// ---- sizes
/** How wide a folded column's strip is. */
const FOLDED_W = 22;
/** How tall a folded group of a column is. */
const FOLDED_H = 26;
const leastOf = (n: DockNode, along: 'w' | 'h'): number => {
  if (n.kind === 'stack') return Math.max(...n.panels.map((p) => (along === 'w' ? panelInfo(p)?.minW ?? MIN_W : panelInfo(p)?.minH ?? MIN_H)));
  const kids = n.children.map((c) => leastOf(c, along));
  return (n.dir === 'row') === (along === 'w') ? kids.reduce((a, b) => a + b + 4, -4) : Math.max(...kids);
};

/** The edge between two groups, dragged to resize them (shown as it goes, kept when let go). */
function Edge({ node, index, plan }: { node: DockSplit; index: number; plan: boolean }) {
  const row = node.dir === 'row';
  const a0 = node.children[index], b0 = node.children[index + 1];
  const press = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || a0.folded || b0.folded || [a0, b0].some((c) => c.kind === 'stack' && canFoldGroup(c.panels, store.pageNow()) && node.dir === 'col' && store.groupShut(c.panels[0]))) return;
    const el = e.currentTarget, a = el.previousElementSibling as HTMLElement, b = el.nextElementSibling as HTMLElement;
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    const measured: [number, number] = row ? [ra.width, rb.width] : [ra.height, rb.height];
    const least: [number, number] = [Number(a.dataset.least) || 0, Number(b.dataset.least) || 0];
    const was = [a.style.flex, b.style.flex], start = row ? e.clientX : e.clientY;
    el.setPointerCapture(e.pointerId);
    let by = 0;
    const move = (m: PointerEvent) => {
      by = Math.max(Math.min(least[0], measured[0]) - measured[0], Math.min(measured[1] - Math.min(least[1], measured[1]), (row ? m.clientX : m.clientY) - start));
      a.style.flex = `0 0 ${measured[0] + by}px`;
      b.style.flex = `0 0 ${measured[1] - by}px`;
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      a.style.flex = was[0]; b.style.flex = was[1];
      if (by) store.setDock(resizeAt(store.dockNow(), node.id, index, by, measured, least));
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  // (D501) On the edge of a side column, a small button folds it to a thin strip: the column away from the map.
  const fold = foldable(node, index);
  const near = folded(node, index);
  return (
    <div className={`dock-edge ${row ? 'across' : 'down'} ${near ? 'fixed' : ''}${plan ? '' : ' plan-away'}`} onPointerDown={press} data-testid={`dock-edge-${node.id}-${index}`} title={near ? undefined : 'Drag to resize; double-click to put back its first size'}
      // (shell-62) A clumsy resize undone in one go: the two sides back to their sizes in the saved (else the first) layout.
      onDoubleClick={() => { if (near) return; const p = store.dockKey(), saved = store.docks[p].saved; store.setDock(resetSizesAt(store.dockNow(), node.id, index, ...(saved ? [saved] : []), defaultDock(p), homeDock(p))); }}>
      {fold && <button className={`dock-fold ${fold.side}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => store.foldColumn(fold.node.id, true)}
        aria-label={`Fold ${namesIn(fold.node)}`} title={`Fold this column to a thin strip (${namesIn(fold.node)}); a click on the strip opens it again`} data-testid={`dock-fold-${fold.node.id}`}><Icon name={fold.side === 'left' ? 'left' : 'right'} size={12} /></button>}
    </div>
  );
}

/** (shell-53) The side column of panels left or right of the map (a column with a width of its own, folded or not). */
export function sideColumn(side: 'left' | 'right'): DockNode | null {
  const root = store.dockNow().root;
  if (root.kind !== 'split' || root.dir !== 'row') return null;
  const v = root.children.findIndex(holdsMap);
  if (v < 0) return null;
  const c = root.children[side === 'left' ? v - 1 : v + 1];
  if (!c || c.size <= 0 || (!c.folded && leastOf(c, 'w') < 100)) return null;
  return c;
}

/** The names on the tabs in a part of the layout. */
const namesIn = (n: DockNode): string => (n.kind === 'stack' ? n.panels : n.children.flatMap((c) => (c.kind === 'stack' ? c.panels : []))).map((p) => panelTitle(p, store.pageNow())).join(', ');

/**
 * (D501) The column an edge of a row folds: the one on the side away from the map, when it has a width of its own (a side
 * column, not the room that is left) and is wide enough to be worth it (not the narrow Tools strip).
 */
function foldable(node: DockSplit, index: number): { node: DockNode; side: 'left' | 'right' } | null {
  if (node.dir !== 'row') return null;
  const viewer = node.children.findIndex(holdsMap);
  if (viewer < 0) return null;
  const side = viewer > index ? 'left' : 'right', c = node.children[side === 'left' ? index : index + 1];
  if (c.folded || c.size <= 0 || leastOf(c, 'w') < 100) return null;
  return { node: c, side };
}
const folded = (node: DockSplit, index: number) => !!(node.children[index].folded || node.children[index + 1].folded);

/** (D501) A folded column: a thin strip with its panels' names; a click opens it again. */
function FoldedStrip({ node, side }: { node: DockNode; side: 'left' | 'right' | 'across' }) {
  const names = namesIn(node);
  return (
    <button className={`dock-folded ${side}`} onClick={() => store.foldColumn(node.id, false)} title={`Open again: ${names}`} aria-label={`Open ${names}`} data-testid={`dock-folded-${node.id}`}>
      <span className="dock-folded-sign" aria-hidden="true"><Icon name={side === 'right' ? 'left' : 'right'} size={12} /></span>
      <span className="dock-folded-names">{names}</span>
    </button>
  );
}

/**
 * (D547, properties-1 and -2) Properties over Looks, each taking what is left: shared by what each holds. With nothing to
 * design (nothing chosen, a change or a place) Looks shrinks to its tab, and Properties has the room; with something,
 * Properties three parts to Looks' two. In a laptop's window (under 1,000 pixels high) the two are as two tabs of one
 * column: the one not in use shrinks to its tab, and a click on it opens it. Sizes set by hand are kept as they are.
 */
const TAB_H = 28;
function pairOf(node: DockSplit): [number, number] | null {
  if (node.dir !== 'col' || node.children.length !== 2) return null;
  const [a, b] = node.children;
  if (a.kind !== 'stack' || b.kind !== 'stack' || a.size > 0 || b.size > 0) return null;
  return a.active === 'properties' && b.active === 'looks' ? [0, 1] : null;
}
/** (looks-45) The place in a column of a Looks group followed by an Effects group, neither sized by hand (else -1). */
function autoLooksAt(node: DockSplit): number {
  const i = node.children.findIndex((c) => c.kind === 'stack' && c.active === 'looks' && c.size <= 0 && !c.folded);
  const next = node.children[i + 1];
  return i >= 0 && next?.kind === 'stack' && next.active === 'effects' && next.size <= 0 && !next.folded ? i : -1;
}
const designable = (sel: ReturnType<typeof useStore>['selection']) => !!sel && sel.kind !== 'change' && sel.kind !== 'point';
function useWindowHeight(): number {
  const [h, setH] = useState(window.innerHeight);
  useEffect(() => { const on = () => setH(window.innerHeight); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  return h;
}

// ---- (D666) what stays in Plan
/** The panels that show the project and stay in Plan; every other one is for changing it and goes out of sight. */
const STAYS = new Set<string>([VIEWER, 'timebar', 'timeline', 'story-line', 'event-table', 'event-outline', 'types', 'statistics', 'calendar']);
/** (D674) Beside the timeline the five lists stay too, the Story as its table of contents; in the other rooms the map takes their room. */
const inSight = (id: PanelId): boolean => STAYS.has(id) || (ORGANISER.includes(id) && store.pageNow() === 'timeline');
/** At rest in Plan (plan/rest.ts): a panel that stays, but for the map and the time bar, which know Plan themselves. */
const rests = (id: PanelId): string => (inSight(id) && id !== VIEWER && id !== 'timebar' ? ' at-rest' : '');
const stays = (n: DockNode): boolean => (n.kind === 'stack' ? inSight(n.active) : n.children.some(stays));
/**
 * What each part of a row or a column is in Plan, said by a class alone (styles.css, "Plan"), so that the turn lays the
 * window out anew and draws nothing again. The parts that stay fill what the others leave: where each of them has a size
 * of its own, the one with the map does.
 */
function inPlan(node: DockSplit): { cell: (i: number) => string; edge: (i: number) => boolean } {
  const kept = node.children.map(stays), map = node.children.findIndex(holdsMap);
  const fills = node.children.some((c, i) => kept[i] && !(c.size > 0)) ? -1 : kept[map] ? map : kept.lastIndexOf(true);
  return {
    cell: (i) => `${kept[i] ? '' : ' plan-away'}${i === map ? ' holds-map' : ''}${i === fills ? ' plan-fills' : ''}`,
    // (Between two parts that stay, one edge.)
    edge: (i) => kept[i + 1] && kept.slice(0, i + 1).some(Boolean),
  };
}
/** The row the notes stand at the right end of: the outermost one with the map in it. */
function notesRow(n: DockNode): string | null {
  if (n.kind === 'stack' || !holdsMap(n)) return null;
  if (n.dir === 'row') return n.id;
  for (const c of n.children) { const r = notesRow(c); if (r) return r; }
  return null;
}
/** How wide the column of Work is that the notes stand in place of: the map's right edge stays where it is. */
function takenRight(node: DockSplit): number {
  const from = node.children.findIndex(holdsMap) + 1;
  let w = 0;
  node.children.forEach((c, i) => { if (i >= from && !stays(c)) w += (w ? 4 : 0) + (c.folded ? FOLDED_W : Math.max(c.size, leastOf(c, 'w'))); });
  return w;
}

function NodeView({ node, page, top, notes = null, inCol = false }: { node: DockNode; page: Page; top: Set<string>; notes?: string | null; inCol?: boolean }) {
  const st = useStore();
  const wide = buildToolsLeft(st);
  const height = useWindowHeight();
  const [want, setWant] = useState<'properties' | 'looks' | null>(null);
  const sel = st.selection, selKey = sel ? `${sel.kind}:${'id' in sel ? sel.id : ''}` : '';
  useEffect(() => { setWant(null); }, [selKey]);
  // (looks-45) On the Looks page, Looks over Effects with neither sized by hand: the line between them follows what
  // Looks holds (up to two thirds of the column), Effects taking the rest.
  const auto = node.kind === 'split' && node.dir === 'col' ? autoLooksAt(node) : -1;
  const [fit, setFit] = useState(0);
  useEffect(() => {
    if (auto < 0) return;
    const tick = () => {
      const el = document.querySelector('.looks-panel');
      const h = el ? [...el.children].reduce((n, c) => n + (c as HTMLElement).offsetHeight, 0) + TAB_H + 14 : 0;
      setFit((f) => (Math.abs(f - h) > 6 ? h : f));
    };
    tick();
    const t = setInterval(tick, 400);
    return () => clearInterval(t);
  }, [auto]);
  if (node.kind === 'stack') return <StackView s={node} page={page} top={top.has(node.id)} inCol={inCol} />;
  const pair = pairOf(node);
  const compact = height < 1000, hasLooks = designable(sel) || page === 'looks';
  // Which of the two shrinks to its tab, if either.
  const shrunk = !pair ? -1 : compact ? (want === 'looks' ? 0 : 1) : !hasLooks && want !== 'looks' ? 1 : -1;
  const share = pair && shrunk < 0 && hasLooks ? [3, 2] : [1, 1];
  const row = node.dir === 'row';
  // (shell-20, D553) A group of a column folded down to its row of tabs: the others take its room.
  const shut = (c: DockNode) => !row && c.kind === 'stack' && canFoldGroup(c.panels, page) && store.groupShut(c.panels[0]) && !(c.panels.length === 1 && c.panels[0] === 'timebar');
  // (D390) The Tools panel is as wide as a flat map's building tools need: the column, and the choices beside it.
  const least = (c: DockNode) => Math.max(leastOf(c, row ? 'w' : 'h'), row && wide && c.kind === 'stack' && c.active === 'tools' ? BUILD_TOOLS_W : 0);
  const viewer = node.children.findIndex(holdsMap);
  // (A folded column is a thin strip; one that has come to hold the map is never folded.)
  // (D528) In a column, a folded group is a thin bar with its names, one click opening it.
  const isFolded = (c: DockNode) => !!c.folded && !holdsMap(c);
  const plan = inPlan(node);
  return (
    <div className={`dock-split ${row ? 'dock-row' : 'dock-col'}`}>
      {/* (D685) The Timeline page's column of what is chosen: out of sight with nothing chosen. */}
      {node.children.map((c, i) => (row && asideAway(c) ? null :
        <Fragment key={c.id}>
          {i > 0 && <Edge node={node} index={i - 1} plan={plan.edge(i - 1)} />}
          {isFolded(c)
            ? row
              ? <div className={`dock-cell folded${plan.cell(i)}`} data-least={FOLDED_W} style={{ flex: `0 0 ${FOLDED_W}px`, minWidth: FOLDED_W }}><FoldedStrip node={c} side={viewer >= 0 && viewer < i ? 'right' : 'left'} /></div>
              : <div className={`dock-cell folded across${plan.cell(i)}`} data-least={FOLDED_H} style={{ flex: `0 0 ${FOLDED_H}px`, minHeight: FOLDED_H }}><FoldedStrip node={c} side="across" /></div>
            : shut(c) ? <div className={`dock-cell shut${plan.cell(i)}`} data-least={0} style={{ flex: '0 0 auto', minHeight: 0 }}><NodeView node={c} page={page} top={top} notes={notes} inCol /></div>
            : pair && shrunk === i
              ? <div className={`dock-cell shrunk${plan.cell(i)}`} data-least={TAB_H} style={{ flex: `0 0 ${TAB_H}px`, minHeight: TAB_H, overflow: 'hidden' }} data-testid={`dock-shrunk-${c.kind === 'stack' ? c.active : ''}`}
                onPointerDownCapture={() => setWant(i === 1 ? 'looks' : 'properties')} title="Click to open it">
                <NodeView node={c} page={page} top={top} notes={notes} inCol={!row} />
              </div>
            : auto === i && fit > 0
            ? <div className={`dock-cell fits${plan.cell(i)}`} data-least={least(c)} style={{ flex: `0 1 ${Math.max(fit, least(c))}px`, minHeight: least(c), maxHeight: '67%' }} data-testid="dock-looks-fits">
              <NodeView node={c} page={page} top={top} notes={notes} inCol={!row} />
            </div>
            : <div className={`dock-cell${plan.cell(i)}${row && asideHere(c) ? ' aside' : ''}`} data-least={least(c)}
              // (D677) The timeline under the map: in a low window no more than half, however high it was made.
              style={{ flex: c.size > 0 && !(node.children.length === 2 && node.children.some(shut)) ? `0 0 ${Math.max(c.size, least(c))}px` : `${pair ? share[i] : 1} 1 0px`, [row ? 'minWidth' : 'minHeight']: least(c), ...(!row && viewer >= 0 && viewer !== i && holds(c, 'timebar') ? { maxHeight: 'max(50%, 100% - 320px)' } : {}) }}>
              <NodeView node={c} page={page} top={top} notes={notes} inCol={!row} />
            </div>}
        </Fragment>
      ))}
      {notes === node.id && <NotesCell taken={takenRight(node)} />}
    </div>
  );
}

/**
 * A group's row of tabs. Tabs keep their width: more than fit, the row scrolls (the wheel scrolls it; the tab in front is
 * kept in view), and the group's menu, a » while some are out of sight, lists them all.
 */
function Tabs({ holder, page, onEmptyPress, shut }: { holder: DockStack | DockFloat; page: Page; onEmptyPress?: (e: React.PointerEvent<HTMLDivElement>) => void; shut?: boolean | null }) {
  const floating = store.dockNow().floats.some((f) => f.id === holder.id);
  // (A narrow panel alone shows a grip for a tab; the Tools panel as wide as a flat map's building tools, D390, its name.)
  const wide = buildToolsLeft(useStore()) && holder.active === 'tools';
  const lone = holder.panels.length === 1 && (panelInfo(holder.panels[0])?.minW ?? MIN_W) < 80 && !wide;
  // (D665) The Time bar alone in its group needs no row above it: its grip, × and ≡ stand at the bar's own right end.
  const inBar = !floating && holder.panels.length === 1 && holder.panels[0] === 'timebar';
  const strip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = strip.current, on = el?.querySelector<HTMLElement>('.dock-tab.on');
    if (!el || !on) return;
    const l = on.offsetLeft, r = l + on.offsetWidth;
    if (l < el.scrollLeft) el.scrollLeft = l;
    else if (r > el.scrollLeft + el.clientWidth) el.scrollLeft = r - el.clientWidth;
  }, [holder.active, holder.panels.length]);
  // (D665) One row always: the tabs that do not fit whole are not shown, and the group's menu becomes a ».
  // (D674) Before that they stand closer (five or more always, so that the five lists stand alike in every room): no × on
  // each then, the menu closes them.
  const [cut, setCut] = useState<PanelId[]>([]), [tight, setTight] = useState(false);
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const look = () => {
      const row = el.parentElement!, others = [...row.children].reduce((sum, c) => (c === el ? sum : sum + (c as HTMLElement).offsetWidth), 0);
      setTight(holder.panels.length > 4 || [...el.querySelectorAll<HTMLElement>('.dock-tab-name')].reduce((sum, c) => sum + c.offsetWidth + 24, 0) > row.clientWidth - others - 2);
      const l = el.scrollLeft - 1, r = el.scrollLeft + el.clientWidth + 1;
      const now = holder.panels.filter((_, i) => { const t = el.children[i] as HTMLElement | undefined; return !!t && (t.offsetLeft < l || t.offsetLeft + t.offsetWidth > r); });
      setCut((c) => (c.join() === now.join() ? c : now));
    };
    look();
    const ro = new ResizeObserver(look);
    ro.observe(el);
    for (const t of el.children) ro.observe(t);
    el.addEventListener('scroll', look);
    return () => { ro.disconnect(); el.removeEventListener('scroll', look); };
  }, [holder.panels.join(), holder.active]);
  const menu = (e: React.MouseEvent) => {
    const p = holder.active;
    // (D501, history-9, timeline-74) The panels whose place is this group but which are closed now (History's Layers,
    // Maps and Effects; the Timeline's Branches, Statistics and Calendar): one click opens one here, in front.
    const hd = homeDock(store.dockKey(page)), home = holderOf(hd, holder.panels.find((q) => holderOf(hd, q)) ?? '');
    const more = (home?.panels ?? []).filter((q) => panelOn(q, page) && !holderOf(store.dockNow(), q));
    openMenu(e, [
      ...(holder.panels.length > 1 ? [
        ...holder.panels.map((q): MenuItem => ({ label: panelTitle(q, page), checked: q === p, run: () => store.setDock(activate(store.dockNow(), holder.id, q)), testId: `dock-menu-show-${q}` })),
        'divider' as const,
      ] : []),
      ...(more.length ? [
        ...more.map((q): MenuItem => ({ label: `Open ${panelTitle(q, page)}`, run: () => store.openPanel(q), testId: `dock-menu-open-${q}` })),
        'divider' as const,
      ] : []),
      ...(floating ? [{ label: `Put ${panelTitle(p, page)} back`, run: () => store.putBack(p), testId: 'dock-menu-put-back' } as MenuItem] : []),
      ...(shut != null ? [{ label: shut ? 'Open the group again' : 'Fold the group to its tabs', run: () => store.shutGroup(holder.panels[0], !shut), testId: 'dock-menu-shut' } as MenuItem] : []),
      { label: store.bigPanel === p ? `${panelTitle(p, page)} back in its place` : `${panelTitle(p, page)} across the window`, run: () => store.toggleBigPanel(p), testId: 'dock-menu-big' },
      // (shell-54) Floated over the map (an empty part of it, its top left), not over the group it came from.
      { label: `Float ${panelTitle(p, page)}`, run: () => {
        const r = (e.target as HTMLElement).closest('[data-dock-holder]')!.getBoundingClientRect(), area = document.querySelector('.dock-area')!.getBoundingClientRect();
        const map = document.querySelector('.viewer-stack')?.getBoundingClientRect(), over = map && !holder.panels.includes(VIEWER) ? map : r;
        store.setDock(floatPanel(store.dockNow(), p, { x: Math.round(over.left - area.left + 30), y: Math.round(over.top - area.top + 40), w: Math.max(260, Math.min(420, r.width)), h: Math.max(200, Math.min(520, r.height)) }));
      }, testId: 'dock-menu-float' },
      { label: `Close ${panelTitle(p, page)}`, run: () => closeWithNote([p]), disabled: !closableOn(p, page), testId: 'dock-menu-close' },
      // (shell-110) Said plainly, and only where there are several tabs; no heading repeating the panel's name.
      ...(holder.panels.length > 1 ? [{ label: 'Close all these tabs', run: () => closeWithNote(holder.panels), disabled: holder.panels.some((q) => !closableOn(q, page)), testId: 'dock-menu-close-group' }] : []),
    ]);
  };
  // (shell-22, D553) A double-click on a floating window's title row (not a tab) puts its panel back.
  const dbl = (e: React.MouseEvent<HTMLDivElement>) => { if (floating && (e.target === e.currentTarget || e.target === strip.current)) store.putBack(holder.active); };
  const empty = (e: React.PointerEvent<HTMLDivElement>) => { if (e.target === e.currentTarget || e.target === strip.current) onEmptyPress?.(e); };
  return (
    <div className={`dock-tabs ${lone ? 'lone' : ''}${tight && !lone ? ' tight' : ''}`} onPointerDown={empty} onDoubleClick={dbl}>
      <div className="dock-tab-strip" role="tablist" ref={strip} onWheel={(e) => { if (strip.current) strip.current.scrollLeft += e.deltaY || e.deltaX; }}>
        {holder.panels.map((p) => {
          const title = panelTitle(p, page), on = p === holder.active;
          return (
            <div key={p} role="tab" tabIndex={0} aria-selected={on} className={`dock-tab ${on ? 'on' : ''}${cut.includes(p) ? ' cut' : ''}`} title={lone || inBar ? `Drag to move the ${title.toLowerCase()} (with Ctrl held: to float them); right-click to float or close them` : `${panelInfo(p)?.hint ?? title}. Drag to move it (with Ctrl held: to float it).`} data-testid={`dock-tab-${p}`}
              // (shell-60) The grip of a narrow panel (the tools) has the ≡ menu of the others on a right click.
              onContextMenu={lone ? (e) => { e.preventDefault(); menu(e); } : undefined}
              onPointerDown={(e) => pressTab(e, p, holder.id)} onDoubleClick={() => store.toggleBigPanel(p)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') store.setDock(activate(store.dockNow(), holder.id, p)); }}>
              <span className="dock-tab-name">{lone || inBar ? <Icon name="grip" size={12} /> : title}</span>
              {/* (shell-59) The × of any tab under the pointer, not only the one in front. */}
              {!lone && !tight && closableOn(p, page) && <button className="dock-tab-close" aria-label={`Close ${title}`} title={`Close ${title}`} data-testid={`dock-close-${p}`}
                onPointerDown={(e) => e.stopPropagation()} onClick={() => { if ('kind' in holder && asideHere(holder)) letAsideGo(); else closeWithNote([p]); }}><Icon name="close" size={12} /></button>}
            </div>
          );
        })}
      </div>
      {!lone && shut != null && <button className="dock-shut-button icon-only" aria-label={shut ? 'Open the group' : 'Fold the group to its tabs'} title={shut ? 'Open this group again' : 'Fold this group down to its tabs (a click opens it again)'} data-testid={`dock-shut-${holder.panels[0]}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => store.shutGroup(holder.panels[0], !shut)}><Fold open={!shut} /></button>}
      {!lone && <button className={`dock-menu-button icon-only${cut.length ? ' more' : ''}`} aria-label="Panel menu" title={cut.length ? `More tabs: ${cut.map((q) => panelTitle(q, page)).join(', ')}` : holder.panels.length > 1 ? 'The panels of this group; float or close one' : 'Float or close this panel'} data-testid={`dock-menu-${holder.active}`} onPointerDown={(e) => e.stopPropagation()} onClick={menu}><Icon name={cut.length ? 'far-right' : 'menu'} /></button>}
    </div>
  );
}

function StackView({ s, page, top, inCol = false }: { s: DockStack; page: Page; top: boolean; inCol?: boolean }) {
  // (shell-20) Groups of a column fold down to their tabs; (shell-30, history-62) a panel alone in its group shows its
  // row (name, ≡, ×) only while the pointer is over it, laid over its top, unless folded.
  // ((D677) The time bar alone folds itself, to a line of time.)
  const canShut = inCol && canFoldGroup(s.panels, page) && !(s.panels.length === 1 && s.panels[0] === 'timebar');
  const shut = canShut ? store.groupShut(s.panels[0]) : null;
  // (shell-30, D553) Only the map alone in its group shows its tab row under the pointer: over a list or Properties the
  // row would cover their own buttons at the top right (+ Map, + Layer, ☰), so they keep their row.
  const single = s.panels.length === 1 && s.panels[0] === VIEWER && !shut && (panelInfo(s.panels[0])?.minW ?? MIN_W) >= 80;
  return (
    <div className={`dock-stack ${top ? 'top' : ''} ${s.panels.includes(VIEWER) ? 'viewer-stack' : ''}${shut ? ' shut' : ''}${single ? ' single' : ''}${s.panels.length === 1 && s.panels[0] === 'timebar' ? ' in-bar' : ''}`} data-dock-holder={s.id} data-testid={`dock-stack-${s.panels.join('-')}`}>
      <Tabs holder={s} page={page} shut={shut} />
      {!shut && <PanelSlot id={s.active} rests={rests(s.active)} />}
    </div>
  );
}

/** A floating window: moved by its row of tabs (where there is no tab), resized by its corner. */
function FloatView({ f, page }: { f: DockFloat; page: Page }) {
  const ref = useRef<HTMLDivElement>(null);
  const press = (e: React.PointerEvent, kind: 'move' | 'size') => {
    if (e.button !== 0) return;
    // (From where it is shown, which may be kept within the area rather than where it was put.)
    const el = ref.current!, x0 = e.clientX, y0 = e.clientY, bx = el.offsetLeft, by = el.offsetTop;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    let dx = 0, dy = 0;
    const at = () => ({ x: Math.max(0, bx + dx), y: Math.max(0, by + dy) }), size = () => ({ w: Math.max(MIN_W + 40, f.w + dx), h: Math.max(MIN_H + 60, f.h + dy) });
    const move = (m: PointerEvent) => {
      dx = m.clientX - x0; dy = m.clientY - y0;
      if (kind === 'move') { el.style.left = `${at().x}px`; el.style.top = `${at().y}px`; }
      else { el.style.width = `${size().w}px`; el.style.height = `${size().h}px`; }
    };
    const t = e.target as HTMLElement;
    const up = () => {
      t.removeEventListener('pointermove', move);
      t.removeEventListener('pointerup', up);
      t.removeEventListener('pointercancel', up);
      if (dx || dy) store.setDock(placeFloat(store.dockNow(), f.id, kind === 'move' ? at() : size()));
    };
    t.addEventListener('pointermove', move);
    t.addEventListener('pointerup', up);
    t.addEventListener('pointercancel', up);
  };
  return (
    // (Kept within the area, should it have become smaller since.)
    <div className={`dock-float${inSight(f.active) ? '' : ' plan-away'}`} ref={ref} style={{ left: `clamp(0px, ${f.x}px, calc(100% - 80px))`, top: `clamp(0px, ${f.y}px, calc(100% - 30px))`, width: f.w, height: f.h }} data-dock-holder={f.id} data-float="1" data-testid={`dock-float-${f.panels.join('-')}`}>
      <Tabs holder={f} page={page} onEmptyPress={(e) => press(e, 'move')} />
      <PanelSlot id={f.active} rests={rests(f.active)} />
      <div className="dock-float-corner" onPointerDown={(e) => press(e, 'size')} title="Drag to resize" />
    </div>
  );
}

/** (start-44) Map Studio of a project with no map yet: the gallery alone. */
export const firstMapOnly = (s: AppStore): boolean => s.mode === 'world' && s.pageNow() === 'map' && !!s.world && !s.world.all('map_space').length && !s.onStarMap;

/** The panels of the page worked in, as arranged: the groups, the floating windows, and the panels' contents. */
export function DockArea() {
  const s = useStore();
  const page = s.pageNow(), sp = s.world?.get('map_space', s.spaceId);
  // (D530) Panels whose things the map viewed cannot hold are left out of sight (the layout itself keeps them).
  // (mapstudio-13) In Map Studio, where Select is the only tool (solar systems, star maps, galaxies, blank planets), no tool strip.
  const onlySelect = page === 'map' && !!s.world && toolsFor(s.world, s.spaceId, 'map').every((t) => t.id === 'select');
  const powers = sp?.kind !== 'space' || !!s.world?.all('entity').some((e) => e.type_id === 'polity' || e.type_id === 'faction');
  const layout = panelsOf(s.dockNow()).reduce((l, p) => (panelFits(p, page, sp, powers) && !(onlySelect && p === 'tools') ? l : removePanel(l, p)), s.dockNow());
  const top = topStacks(layout.root);
  // (D501) The map alone: its group only, filling the area, the map in front; the rest is as it was, out of sight. (The
  // panels' contents stay in the same place in the tree, so the map is not drawn again from nothing.)
  const own = s.bare ? holderOf(layout, VIEWER) : null;
  // (start-44, D552) Until a project's first map is made, Map Studio is the gallery alone, across the window: the empty
  // lists, the Timeline and the empty map come back, in their places, the moment the map is made.
  const first = !s.bare && firstMapOnly(s);
  const alone: DockStack = first ? { kind: 'stack', id: 'first-map', panels: ['gallery'], active: 'gallery', size: 0 } : { kind: 'stack', id: own?.id ?? 'alone', panels: [VIEWER], active: VIEWER, size: 0 };
  // (shell-21, D553) One panel across the window, from a double-click on its tab (while it is open here).
  const big = !s.bare && !first && s.bigPanel && visiblePanels(layout).includes(s.bigPanel) ? s.bigPanel : null;
  const own2 = big ? holderOf(layout, big) : null;
  const shown: DockStack = big ? { kind: 'stack', id: own2?.id ?? 'big', panels: [big], active: big, size: 0 } : alone;
  const lone = s.bare || first || !!big;
  // (D685) On the Timeline page the small map stands in the timeline's own corner; the column of what is chosen is not
  // drawn while it is out of sight.
  const roomy = useCornerRoom(), seen = visiblePanels(layout).filter((p) => { const h = holderOf(layout, p); return !(h && 'kind' in h && asideAway(h)); });
  if (!lone || big) { if (roomy && !seen.includes(VIEWER) && cornerWanted()) seen.push(VIEWER); }
  // (D666) In Plan the notes stand at the right of the map (with no row to stand in, at the window's right edge).
  const notes = lone ? null : notesRow(layout.root);
  // ((D607, timeline-136) Tracks and the story line are two tabs: asked for the story line (a key, a button of the
  // design panel, a project opened on it), its tab comes forward, and Tracks' likewise. Only when the choice changes,
  // so closing a tab is not undone.)
  const asked = useRef(s.timelineView);
  useEffect(() => {
    if (asked.current === s.timelineView) return;
    asked.current = s.timelineView;
    const want = s.timelineView === 'story' ? 'story-line' : 'timeline', other = want === 'story-line' ? 'timeline' : 'story-line';
    const shown = (id: PanelId) => { const h = holderOf(store.dockNow(), id); return !!h && h.active === id; };
    if (!shown(want) && (shown(other) || (want === 'story-line' && page === 'timeline')) && panelOn(want, page)) store.openPanel(want);
  }, [s.timelineView, page]);
  return (
    <div className={`dock-area ${s.bare ? 'bare' : ''}${first ? ' first-map' : ''}${big ? ' big-panel' : ''}`} data-page={page} data-testid="dock-area">
      <div className="dock-root">{lone ? <StackView s={shown} page={page} top={false} /> : <NodeView node={layout.root} page={page} top={top} notes={notes} />}{!notes && <NotesCell />}</div>
      {!lone && layout.floats.map((f) => <FloatView key={f.id} f={f} page={page} />)}
      {!lone && <DropMark />}
      {s.bare && <button className="small bare-back plan-away" onClick={() => s.toggleBare()} data-testid="bare-back" title={keyWords('Show the panels and bars again (Shift+\\)')}>Show the panels</button>}
      <button className="small bare-back plan-only notes-back" onClick={() => planAlone(false)} data-testid="notes-back" title={keyWords('Show the notes again (Shift+\\)')}>Show the notes</button>
      {big && <button className="small bare-back plan-away" onClick={() => s.toggleBigPanel(big)} data-testid="big-back" title="Put the panels back as they were (or double-click its tab)">Show the other panels</button>}
      {(s.bare ? [VIEWER] : first ? ['gallery'] : seen).map((id) => createPortal(<PanelContent id={id} />, hostFor(id), id))}
    </div>
  );
}
