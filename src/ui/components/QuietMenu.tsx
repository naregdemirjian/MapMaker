// A quiet map (D495): where a map is only to be looked at (the Timeline's small map; a map of space on History, on the
// Looks page and in Presentation with no shot chosen), it shows the picture alone. Its own choices (how it is seen,
// zoom, find, its notes) wait behind one faint ☰ in its top-left corner, and open from there: nothing is taken away.
// The buttons that remake a map (other stars, another galaxy, a render, the Galaxy Studio) are Map Studio's alone, and
// the Timeline's small map only moves and zooms, whatever tool is in hand. One piece, for every kind of map.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useEscapeCloses } from '../keys.ts';
import { createPortal } from 'react-dom';
import { useStore, store } from '../store.ts';
import { isBaseEvent } from '../../world-model/schema.ts';
import { listedHere } from '../events-here.ts';
import { drawsOn, type Page } from '../shell/studios.ts';
import { Icon } from './Icon.tsx';

/** How a map's own controls are shown on the page in hand. */
export interface MapCalm {
  /** The picture alone: every control of the map behind the ☰ (its zoom and its notes too). */
  quiet: boolean;
  /** The buttons that remake the map (other stars, another galaxy, a render, the Galaxy Studio): Map Studio's alone. */
  remakes: boolean;
  /** Adding to what the map holds (the bodies of a solar system of one's own): the pages that draw on the map. */
  adds: boolean;
  /** Clicks and drags only move and zoom the map, whatever tool is in hand (drawing and placing stay in History). */
  lookOnly: boolean;
}

/**
 * How calm a map is on a page (`space`: a map of space). `ownScreen`: a map with a screen of its own (a star map, D482),
 * whose modes are not the studios' pages: as it was.
 */
export function mapCalm(page: Page, space: boolean, ownScreen = false): MapCalm {
  if (ownScreen) return { quiet: false, remakes: true, adds: true, lookOnly: false };
  const timeline = page === 'timeline';
  return { quiet: timeline || (space && page !== 'map'), remakes: page === 'map', adds: drawsOn(page), lookOnly: timeline };
}

/**
 * The faint ☰ in a map's top-left corner and what it holds, opened by a click on it (and closed by another, a click
 * elsewhere or Escape). What it holds stays in place while closed, only hidden, so a choice half made (a name being
 * found) is there when it opens again. It opens over the page, so a small map does not cut it off.
 */
export function QuietMenu({ children, title = 'This map’s own choices: how it is seen, zoom and more' }: { children: ReactNode; title?: string }) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<{ left: number; top: number; maxHeight: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!button.current?.contains(t) && !panel.current?.contains(t)) setOpen(false);
    };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  }, [open]);
  // (While it is open the keys are its own, D497: Escape closes it, and none reaches the map.)
  useEscapeCloses(() => setOpen(false), open);
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = button.current?.getBoundingClientRect();
      if (!r) return;
      const top = r.bottom + 4, left = Math.max(4, Math.min(r.left, window.innerWidth - 280));
      setAt({ left, top, maxHeight: Math.max(120, window.innerHeight - top - 10) });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open]);
  return (
    <div className="quiet-menu" onPointerDown={(e) => e.stopPropagation()}>
      <button ref={button} className={`quiet-toggle ${open ? 'on' : ''}`} aria-haspopup="true" aria-expanded={open} title={title}
        onClick={() => setOpen(!open)} data-testid="quiet-menu"><Icon name="menu" /></button>
      {createPortal(
        <div ref={panel} className="quiet-panel" hidden={!open} style={at ? { left: at.left, top: at.top, maxHeight: at.maxHeight } : undefined}
          onPointerDown={(e) => e.stopPropagation()} data-testid="quiet-panel">{children}</div>,
        document.body)}
    </div>
  );
}

/** The map's views (Map, Terrain, Globe…) as the View button offers them, for a quiet map's ☰. Nothing of the map changes. */
export function QuietViews() {
  const s = useStore();
  const views = s.viewsNow().filter((v) => v.id !== 'globe' || s.pageNow() !== 'timeline');
  if (views.length < 2) return null;
  return (
    <div className="seg quiet-views" role="group" aria-label="How the map is seen">
      {views.map((v) => <button key={v.id} className={v.on ? 'on' : ''} disabled={!!v.disabled} title={v.disabled ?? v.hint} onClick={() => s.chooseView(v.id)} data-testid={`quiet-view-${v.id}`}>{v.name}</button>)}
    </div>
  );
}

/**
 * (D518, timeline-15, planets-2) The Timeline's small map in its ☰: it follows the chosen event (on at first), and
 * opens History at the date and the place it shows.
 */
export function PreviewChoices() {
  const s = useStore();
  if (s.pageNow() !== 'timeline' || s.mode !== 'world') return null;
  return (
    <div className="quiet-preview">
      <label className="check" title="When an event is chosen, the small map moves to the land and places it changes"><input type="checkbox" checked={s.previewFollow} onChange={(e) => s.set({ previewFollow: e.target.checked })} data-testid="preview-follow" /> Follow the chosen event</label>
      <button className="small" onClick={() => s.openInHistory()} title="History at this date and this place (a double-click on the small map does the same)" data-testid="preview-open-history">Open in History <Icon name="open" size={12} /></button>
    </div>
  );
}

/**
 * (D518, timeline-15) The Timeline's small map framed on the story's own region when it is first shown (where its
 * events change the map), and on the chosen event's places while "Follow the chosen event" is on.
 */
export function usePreviewFollow(on: boolean) {
  const s = store; // (The map calls it, and hears of changes itself: useLiveMap.)
  const ev = s.selection?.kind === 'event' ? s.selection.id : null;
  const first = on && !s.hasCamera();
  useEffect(() => {
    if (!on) return;
    const w = store.world;
    if (!w) return;
    // (Once the panel has its size: a frame worked out for another size would be off.)
    const t = setTimeout(() => {
      if (ev && store.previewFollow && !isBaseEvent(ev)) { store.frameEvents([ev]); return; }
      if (first) store.frameEvents(w.all('event').filter((e) => !isBaseEvent(e.id) && listedHere(e)).map((e) => e.id));
    }, 60);
    return () => clearTimeout(t);
  }, [on, ev, s.spaceId, s.previewFollow, first]);
}
