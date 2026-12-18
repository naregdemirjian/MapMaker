// A window of settings (D209): shown over everything as a dialog, or, inside a group of Properties, as part of it.
import { createContext, useContext } from 'react';
import { useEscapeCloses } from '../keys.ts';
import { Help } from '../components/Help.tsx';

// Escape closes a dialog (the one on top; a prompt that cancels or a date picker that shuts in it goes first): one of
// the app's shared keys (keys.ts, D497), still found here by the windows that use it.
export { useEscapeCloses };

/** Set by a group of Properties that shows a dialog's contents in place. */
export const InlineDialog = createContext(false);

/**
 * `help`: what the window is for, behind a small ? by its title (D500). `side`: a window about how the map looks, at
 * the right with the map left clear and usable, so a look is judged while it is set (dialogs-8, D552).
 */
export function DialogFrame({ title, label, testId, wide, className, help, side, onClose, children }: { title: React.ReactNode; label?: string; testId?: string; wide?: boolean; className?: string; help?: React.ReactNode; side?: boolean; onClose: () => void; children: React.ReactNode }) {
  const inline = useContext(InlineDialog);
  return inline ? <div className={`inline-dialog ${className ?? ''}`} data-testid={testId ? `${testId}-inline` : undefined}>{children}</div>
    : <FloatingDialog title={title} label={label} testId={testId} wide={wide} className={className} help={help} side={side} onClose={onClose}>{children}</FloatingDialog>;
}

function FloatingDialog({ title, label, testId, wide, className, help, side, onClose, children }: { title: React.ReactNode; label?: string; testId?: string; wide?: boolean; className?: string; help?: React.ReactNode; side?: boolean; onClose: () => void; children: React.ReactNode }) {
  useEscapeCloses(onClose);
  return (
    <div className={`modal-back${side ? ' see-through' : ''}`} onPointerDown={(ev) => ev.target === ev.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''} ${className ?? ''}`} role="dialog" aria-label={label ?? (typeof title === 'string' ? title : undefined)} data-testid={testId}>
        <div className="modal-head"><h2>{title}{help != null && <Help label="What this window is for">{help}</Help>}</h2><button className="close" onClick={onClose} aria-label="Close">×</button></div>
        {children}
      </div>
    </div>
  );
}
