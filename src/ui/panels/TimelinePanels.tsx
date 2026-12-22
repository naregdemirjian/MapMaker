// The Timeline studio's own panels (S6, D241): Types, Branches and Statistics, opened as tabs beside the five lists at
// its left (the chapters are the Story list's, D674). They hold what were dialogs (event types, branches, a map's
// statistics), which open in the studios without these panels.
import { useStore } from '../store.ts';
import { EventTypesBody } from '../components/EventTypes.tsx';
import { BranchesBody } from '../components/Branches.tsx';
import { StatisticsBody } from '../components/StatisticsDialog.tsx';

/** Event types (D75): each type's colour, name, how territory drawn into its events spreads, how long a new one lasts. */
export function TypesPanel() {
  return <div className="panel types-panel" data-testid="types-panel"><EventTypesBody compact /></div>;
}

/** Branches (D150): the timeline viewed, branches made from the date viewed, changed and deleted. */
export function BranchesPanel() {
  return <div className="panel branches-panel" data-testid="branches-panel"><BranchesBody /></div>;
}

/** The map's statistics (D171): numbers kept over time, shown in shots by name. */
export function StatisticsPanel() {
  const s = useStore();
  const space = s.world?.get('map_space', s.spaceId);
  if (!space) return <div className="panel muted">No map.</div>;
  // (Keyed by the map: another map viewed, its own statistics.)
  return <div className="panel statistics-panel" data-testid="statistics-panel"><StatisticsBody key={space.id} /></div>;
}
