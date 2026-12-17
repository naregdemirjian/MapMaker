// A quiet map (D495): where a map is only to be looked at (the Timeline's small map; a map of space on History, on the
// Looks page and in Presentation with no shot chosen), it shows the picture alone. Its own choices (how it is seen,
// zoom, find, its notes) wait behind one faint ☰ in its top-left corner, and open from there: nothing is taken away.
// The buttons that remake a map (other stars, another galaxy, a render, the Galaxy Studio) are Map Studio's alone, and
// the Timeline's small map only moves and zooms, whatever tool is in hand. One piece, for every kind of map.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useEscapeCloses } from '../keys.ts';
import { createPortal } from 'react-dom';
import { useStore } from '../store.ts';
import { drawsOn, type Page } from '../shell/studios.ts';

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
        onClick={() => setOpen(!open)} data-testid="quiet-menu">☰</button>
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
  const views = s.viewsNow();
  if (views.length < 2) return null;
  return (
    <div className="seg quiet-views" role="group" aria-label="How the map is seen">
      {views.map((v) => <button key={v.id} className={v.on ? 'on' : ''} disabled={!!v.disabled} title={v.disabled ?? v.hint} onClick={() => s.chooseView(v.id)} data-testid={`quiet-view-${v.id}`}>{v.name}</button>)}
    </div>
  );
}
