// A window of settings (D209): shown over everything as a dialog, or, inside a group of Properties, as part of it.
import { createContext, useContext, useEffect, useRef } from 'react';

// The dialogs open, the last opened on top: Escape closes only that one.
const open: object[] = [];
/**
 * Escape closes a dialog (the one on top). A dialog's own Escape (a prompt that cancels, a date picker that shuts,
 * which mark the key as used) goes first: this one waits until every other handler has had the key.
 */
export function useEscapeCloses(onClose: () => void): void {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const me = {};
    open.push(me);
    let live = true;
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape' || open[open.length - 1] !== me) return;
      setTimeout(() => { if (live && !ev.defaultPrevented && open[open.length - 1] === me) close.current(); }, 0);
    };
    window.addEventListener('keydown', key);
    return () => { live = false; window.removeEventListener('keydown', key); open.splice(open.indexOf(me), 1); };
  }, []);
}

/** Set by a group of Properties that shows a dialog's contents in place. */
export const InlineDialog = createContext(false);

export function DialogFrame({ title, label, testId, wide, className, onClose, children }: { title: React.ReactNode; label?: string; testId?: string; wide?: boolean; className?: string; onClose: () => void; children: React.ReactNode }) {
  const inline = useContext(InlineDialog);
  return inline ? <div className={`inline-dialog ${className ?? ''}`} data-testid={testId ? `${testId}-inline` : undefined}>{children}</div>
    : <FloatingDialog title={title} label={label} testId={testId} wide={wide} className={className} onClose={onClose}>{children}</FloatingDialog>;
}

function FloatingDialog({ title, label, testId, wide, className, onClose, children }: { title: React.ReactNode; label?: string; testId?: string; wide?: boolean; className?: string; onClose: () => void; children: React.ReactNode }) {
  useEscapeCloses(onClose);
  return (
    <div className="modal-back" onPointerDown={(ev) => ev.target === ev.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''} ${className ?? ''}`} role="dialog" aria-label={label ?? (typeof title === 'string' ? title : undefined)} data-testid={testId}>
        <div className="modal-head"><h2>{title}</h2><button className="close" onClick={onClose} aria-label="Close">×</button></div>
        {children}
      </div>
    </div>
  );
}
