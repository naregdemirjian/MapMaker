// (D513, flatcity-6, citybuild-14) Keep, Try another and Cancel of every maker in one place: a bar at the foot of the
// tool's panel that stays in view while its numbers are tuned (the style sheet holds it there), with Enter and Esc
// written on Keep and Cancel, and a ◀ beside Try another that goes back to the try before, so a liked try is never lost.

import { useState } from 'react';
import { Icon, Fold } from './Icon.tsx';
export interface MakerFootProps {
  /** The start of each button's test id: `${id}-keep`, `${id}-another`, `${id}-back`, `${id}-cancel`. */
  id: string;
  onKeep: () => void;
  keepOff?: boolean;
  keepTitle: string;
  onCancel: () => void;
  cancelTitle: string;
  /** Try another (left out where nothing is drawn by lot). */
  onAnother?: () => void;
  anotherOff?: boolean;
  anotherTitle?: string;
  anotherLabel?: string;
  /** Back to the try before (null: this is the first). */
  onBack?: (() => void) | null;
}

export function MakerFoot({ id, onKeep, keepOff, keepTitle, onCancel, cancelTitle, onAnother, anotherOff, anotherTitle, anotherLabel = 'Try another', onBack }: MakerFootProps) {
  return (
    <div className="maker-foot" data-testid={`${id}-foot`}>
      <button className="small primary" onClick={onKeep} disabled={keepOff} data-testid={`${id}-keep`} title={keepTitle}>Keep <kbd>Enter</kbd></button>
      {onAnother && <span className="maker-tries">
        <button className="small maker-back icon-only" onClick={onBack ?? undefined} disabled={!onBack} data-testid={`${id}-back`} aria-label="The try before" title="Back to the try before (each try is drawn the same way again)"><Icon name="back" /></button>
        <button className="small" onClick={onAnother} disabled={anotherOff} data-testid={`${id}-another`} title={anotherTitle}>{anotherLabel}</button>
      </span>}
      <button className="small" onClick={onCancel} data-testid={`${id}-cancel`} title={cancelTitle}>Cancel <kbd>Esc</kbd></button>
    </div>
  );
}

/** (flatcity-7) A fold of a tool's panel kept open or shut on this computer ("More numbers"). */
export function useKeptFold(key: string, open = false): [boolean, (v: boolean) => void] {
  const k = `mapmaker.fold.${key}`;
  const [v, setV] = useState<boolean>(() => { try { const x = localStorage.getItem(k); return x === null ? open : x === '1'; } catch { return open; } });
  return [v, (x: boolean) => { setV(x); try { localStorage.setItem(k, x ? '1' : '0'); } catch { /* (not kept) */ } }];
}

/** The line that opens or shuts such a fold. */
export function FoldLine({ open, onToggle, label, testId }: { open: boolean; onToggle: (v: boolean) => void; label: string; testId: string }) {
  return <button type="button" className="small link fold-line" aria-expanded={open} onClick={() => onToggle(!open)} data-testid={testId}><Fold open={open} /> {label}</button>;
}

/** (flatcity-30) A small ☰ at the corner of a tool's panel, holding its rarer actions. */
export function CornerMenu({ children, testId, title, shuts }: { children: React.ReactNode; testId: string; title: string; /** It shuts once something in it is chosen (it would lie over the panel's list). */ shuts?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="corner-menu">
      <button type="button" className="small link icon-only" aria-expanded={open} aria-label={title} title={title} onClick={() => setOpen(!open)} data-testid={testId}><Icon name="menu" /></button>
      {open && <div className="corner-menu-list" data-testid={`${testId}-list`} onClick={shuts ? (e) => { if ((e.target as Element).closest('button')) setOpen(false); } : undefined}>{children}</div>}
    </div>
  );
}
