// The small "?" and help that folds (D500): one piece for every explanation, used anywhere.
//  <Help text="…" /> (or{'\u00a0'}<Help>…</Help>): a faint ? that shows the words on hover or focus, and holds them open on a
//    click (for touch and the keyboard; Escape, another click or a click elsewhere closes them).
//    Alone on its line (`said`) its label stands beside it.
//  <HelpNote id="…">…</HelpNote>: a panel's or a window's long explanation (or first-day help, `times={1}`): in full the
//    first few times it is shown, with a small ▴ that folds it; then one line, its ? holding all of it, and a click on
//    the line shows it in full again. Settings › Show help texts folds them all, or brings every one back (help.ts).
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useEscapeCloses } from '../keys.ts';
import { TIMES, foldNote, fullOnShow, useHelp, visitNote } from '../help.ts';
import { Icon } from './Icon.tsx';

/** The words of a "?", shown over everything beside it (kept within the window). */
function HelpPop({ anchor, children }: { anchor: React.RefObject<HTMLElement | null>; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const a = anchor.current?.getBoundingClientRect(), el = ref.current;
    if (!a || !el) return;
    const w = el.offsetWidth, h = el.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    const left = Math.max(6, Math.min(vw - w - 6, a.left - 8));
    const below = a.bottom + 6 + h <= vh - 6 || a.top - 6 - h < 6;
    el.style.left = `${left}px`;
    el.style.top = `${below ? a.bottom + 6 : a.top - 6 - h}px`;
    el.style.visibility = 'visible';
  });
  return createPortal(<div className="help-pop" ref={ref} role="tooltip" data-testid="help-pop">{children}</div>, document.body);
}

/** A faint "?" whose words show on hover or focus, and stay open on a click. */
export function Help({ text, children, label = 'What this is', className, said }: { text?: ReactNode; children?: ReactNode; label?: string; className?: string; said?: boolean }) {
  const [hover, setHover] = useState(false), [pinned, setPinned] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const open = hover || pinned;
  // (Held open, its keys are its own: Escape closes it, and none reaches the map, D497.)
  useEscapeCloses(() => setPinned(false), pinned);
  useEffect(() => {
    if (!pinned) return;
    const away = (e: PointerEvent) => { const t = e.target as Element | null; if (!ref.current?.contains(t) && !t?.closest?.('.help-pop')) setPinned(false); };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  }, [pinned]);
  const toggle = (e: React.SyntheticEvent) => { e.preventDefault(); e.stopPropagation(); setPinned(!pinned); };
  const q = (
    <span ref={ref} className={`help-q ${pinned ? 'on' : ''} ${className ?? ''}`} role="button" tabIndex={0} aria-label={label} aria-expanded={open}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onFocus={() => setHover(true)} onBlur={() => setHover(false)}
      onClick={toggle} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') toggle(e); }} data-testid="help-q">
      {/* (The ? is drawn by the style sheet, so the words of a title or a label it stands in stay as they were.) */}
      {open && <HelpPop anchor={ref}>{text ?? children}</HelpPop>}
    </span>
  );
  // (D665) Alone on its line, a ? says what it is about, and its words open it too.
  return said ? <span className="help-said">{q}<span onClick={toggle} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>{label}</span></span> : q;
}

/**
 * A long explanation that steps aside: in full for its first `times` sessions (first-day help: 1), then one line with
 * a "?" holding all of it. The ▴ folds it at once, a click on the line shows it in full again; either is kept.
 */
export function HelpNote({ id, times = TIMES, children, className, testId }: { id: string; times?: number; children: ReactNode; className?: string; testId?: string }) {
  const st = useHelp();
  useEffect(() => { visitNote(id, times); }, [id, times]);
  const full = fullOnShow(st, id, times);
  const t = testId ?? `help-note-${id}`;
  if (full) {
    return (
      <div className={`help-note ${className ?? ''}`} data-help="full" data-testid={t}>
        {children}
        <button type="button" className="help-fold" onClick={() => foldNote(id, true)} aria-label="Fold this help" data-testid={`${t}-fold`}
          title="Fold this help to one line: its ? keeps all of it (Settings › Show help texts brings every help back)"><Icon name="up" size={12} /></button>
      </div>
    );
  }
  return (
    <div className={`help-note folded ${className ?? ''}`} data-help="folded" data-testid={t}>
      <Help label="This help in full">{children}</Help>
      <span className="help-line" onClick={() => foldNote(id, false)} title="Show this help in full" data-testid={`${t}-open`}>{children}</span>
    </div>
  );
}
