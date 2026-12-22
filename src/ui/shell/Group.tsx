// A group of Properties that folds (D200). Whether a group is folded is remembered by its name for the kind
// of thing shown (fold a country's Relationships and it stays folded for every country), with the project's view.
import { useStore } from '../store.ts';
import { Fold } from '../components/Icon.tsx';

/** `action` (D530, dialogs-25): a small button on the title, beside the fold (such as one opening it in its own window). */
export function PropGroup({ id, title, children, folded = false, action, onToggle }: { id: string; title: string; children: React.ReactNode; folded?: boolean; action?: React.ReactNode; onToggle?: (open: boolean) => void }) {
  const s = useStore();
  // (A group that starts folded remembers being opened; one that starts open, being folded.)
  const key = `prop:${id}`, toggled = s.collapsed.includes(key), open = folded ? toggled : !toggled;
  return (
    <section className={`prop-group ${open ? 'open' : ''}`} data-testid={`group-${id}`}>
      <button className="prop-head" aria-expanded={open} onClick={() => { s.toggleCollapsed(key); onToggle?.(!open); }} data-testid={`group-head-${id}`}><span className="twisty" aria-hidden="true"><Fold open={open} /></span>{title}</button>
      {action && <span className="prop-action">{action}</span>}
      {open && <div className="prop-body">{children}</div>}
    </section>
  );
}
