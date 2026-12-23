// Presentation's pages, Shots | Charts | Export (shell-69, D691): over the shot's preview, and in the bar over a chart.
import { store, useStore } from '../store.ts';
import { keyWords } from '../keys.ts';
import { PAGES } from '../shell/studios.ts';

export function PresentPages() {
  const page = useStore().pageNow();
  return (
    <div className="present-pages" role="tablist" aria-label="Pages of Presentation" data-testid="present-pages">
      {PAGES.filter((p) => p.studio === 'present').map((p) => (
        <button key={p.id} role="tab" aria-selected={p.id === page} className={`studio-page ${p.id === page ? 'on' : ''}`} onClick={() => store.setPage(p.id)} title={keyWords(`${p.name} (Alt+5: the next)`)} data-testid={`present-page-${p.id}`}>{p.name}</button>
      ))}
    </div>
  );
}
