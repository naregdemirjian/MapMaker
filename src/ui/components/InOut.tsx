// (D684) All that leaves the app from one Export window, all that comes in from one Import window. The ways to do it stand
// as tabs at the window's top; each opens the window it always was.
import { useEffect } from 'react';
import { useStore } from '../store.ts';
import { canRun, command, runCommand } from '../commands.ts';
import { waysNow, wayUsed, type WayKind } from '../in-out.ts';
import { Icon } from './Icon.tsx';

export function InOutTabs({ kind, on }: { kind: WayKind; on: string }) {
  const s = useStore();
  const ways = waysNow(kind, s);
  useEffect(() => wayUsed(kind, on), [kind, on]);
  if (ways.length < 2) return null;
  return (
    <div className="seg in-out" role="tablist" aria-label={kind === 'export' ? 'What to export' : 'What to import'}>
      {ways.map((w) => (
        <button key={w.command} role="tab" aria-selected={w.command === on} className={w.command === on ? 'on' : ''} disabled={!canRun(command(w.command), s)}
          onClick={() => { if (w.command === on) return; if (w.page) s.set({ dialog: null }); runCommand(command(w.command), s); }} title={w.about} data-testid={`${kind}-${w.command}`}>
          {w.name}{w.page && <Icon name="open" size={12} />}
        </button>
      ))}
    </div>
  );
}
