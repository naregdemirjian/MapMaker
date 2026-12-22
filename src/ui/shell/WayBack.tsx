// Back and forward through everything that was opened (D656, D681), as in a web browser: two arrows before the map's name.
// Where a jump led here from another studio, the first of them says where it goes back to (D478).
import { nameOfThing } from '../things.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { Icon } from '../components/Icon.tsx';
import { keyWords } from '../keys.ts';
import { useStore, type MenuItem } from '../store.ts';
import { PAGES } from './studios.ts';

export function WayBack() {
  const s = useStore();
  if (!s.world || !s.spaceId) return null;
  const from = s.cameFrom && (PAGES.find((p) => p.id === s.cameFrom!.page)?.name ?? 'the page before'), back = s.canWalk(-1), on = s.canWalk(1);
  // (What was opened last, the newest first: a right click on either.)
  const list = (e: React.MouseEvent) => {
    const items = s.trail.recent().slice(0, 16).map((x): MenuItem | null => { const name = nameOfThing(x.selection); return name ? { label: name, note: x.space !== s.spaceId ? s.world!.get('map_space', x.space)?.name : undefined, run: () => s.revisit(x) } : null; }).filter((x): x is MenuItem => !!x);
    openMenu(e, items.length ? items : [{ label: 'Nothing opened yet', disabled: true, run: () => {} }], 'Opened last');
  };
  return (
    <span className={`way-back plan-away${from ? ' from' : ''}`} onContextMenu={list}>
      {from ? <button className="small back-jump" onClick={() => s.goBack()} data-testid="back-jump" title={`Back to where you came from, with the same thing chosen (${keyWords('Alt+←')}, or the mouse's Back button, goes back a step at a time)`}><Icon name="arrow-left" size={12} /> Back to {from}</button>
        : <button className="icon-only" disabled={!back} onClick={() => s.walk(-1)} aria-label="Back" title={`Back to what was open before (${keyWords('Alt+←')}). Right-click: what was opened last`} data-testid="way-back"><Icon name="arrow-left" size={14} /></button>}
      <button className="icon-only" disabled={!on} onClick={() => s.walk(1)} aria-label="Forward" title={`Forward again (${keyWords('Alt+→')})`} data-testid="way-on"><Icon name="arrow-right" size={14} /></button>
    </span>
  );
}
