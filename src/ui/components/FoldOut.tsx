// (D537) A small "… ▾" button whose rarer settings open beside it, over everything (drawn at the window's level, so a
// bar that cuts off what overflows it, as the Time bar does, cannot hide them). A click beside it or Escape closes it.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useEscapeCloses } from '../keys.ts';
import { Icon } from './Icon.tsx';

export function FoldOut({ label, title, children, testId, className, up, inward }: { label: ReactNode; title?: string; children: ReactNode; testId?: string; className?: string; up?: boolean; /** (D1257) Its right edge under the button's: for a button at the right end of a view. */ inward?: boolean }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  useEscapeCloses(() => setOpen(false), open);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Element | null;
      // (A list opened from inside, or a menu of the app, counts as inside.)
      if (btn.current?.contains(t) || pop.current?.contains(t) || t?.closest?.('.context-menu, .help-pop, .date-popover')) return;
      setOpen(false);
    };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  }, [open]);
  useLayoutEffect(() => {
    if (!open) { setAt(null); return; }
    const r = btn.current?.getBoundingClientRect(), p = pop.current?.getBoundingClientRect();
    if (!r) return;
    const h = p?.height ?? 0, w = p?.width ?? 280;
    const top = up || r.bottom + h + 8 > window.innerHeight ? Math.max(4, r.top - h - 4) : r.bottom + 4;
    const left = Math.max(4, Math.min(inward ? r.right - w : r.left, window.innerWidth - w - 8));
    if (!at || at.left !== left || at.top !== top) setAt({ left, top });
  });
  return (
    <>
      <button ref={btn} type="button" className={`small fold-out-button ${open ? 'on' : ''} ${className ?? ''}`} aria-haspopup="dialog" aria-expanded={open} aria-label={label ? undefined : title} title={title} onClick={() => setOpen(!open)} data-testid={testId}>{label}{label ? ' ' : ''}<Icon name="down" size={12} /></button>
      {open && createPortal(
        <div ref={pop} className="fold-out" role="dialog" aria-label={(typeof label === 'string' && label) || title} style={{ left: at?.left ?? -9999, top: at?.top ?? -9999 }} data-testid={testId ? `${testId}-pop` : undefined}>{children}</div>,
        document.body)}
    </>
  );
}
