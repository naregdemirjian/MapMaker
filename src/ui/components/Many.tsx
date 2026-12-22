// Several things designed together (D7005): what the lines of the Looks panel know of the others chosen. A line that says
// which setting it is (`set`, LookFields.tsx) shows here that they differ in it, and makes them alike at a press.
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useStore } from '../store.ts';
import { seenWorld } from '../look-itself.ts';
import { makeAlike } from '../look-edit.ts';
import { differ, kindsOf, readMany, type Many, type Read, type ThingKind } from '../look-carry.ts';
import { usePlace } from './Keyed.tsx';
import type { PathStep } from '../../presentation/shot-looks.ts';

interface Together { many: Many | null; rows: Read[]; kinds: Set<ThingKind>; name: string; alike: (paths: PathStep[][], name: string) => void }
const Ctx = createContext<Together | null>(null);
/** The things designed together (null: one alone). */
export const useMany = (): Together | null => useContext(Ctx);

/** The fields inside are of several things: shown as the first has them, changed on all. */
export function ManyThings({ many, children }: { many: Many | null; children: ReactNode }) {
  const w = seenWorld(useStore())!, key = many ? many.ids.join() : '';
  const value = useMemo(() => (many ? { many, rows: readMany(w, many), kinds: new Set(kindsOf(w, many).filter((k): k is ThingKind => !!k)), name: w.get(many.table, many.ids[0])?.name ?? '', alike: makeAlike } : null), [key, many?.table, many?.layerId, w, w.revision]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The same for events: how each one's changes look (`rows`), and what gives all the first one's. */
export const ManyEvents = ({ rows, name, alike, children }: { rows: Read[]; name: string; alike: Together['alike']; children: ReactNode }) => <Ctx.Provider value={rows.length > 1 ? { many: null, rows, kinds: new Set(), name, alike } : null}>{children}</Ctx.Provider>;

/** The whole way to a setting named by a line: from the part it stands in. */
export function useSetting(set: PathStep[] | undefined): PathStep[] | null {
  const all = useMany(), place = usePlace();
  if (!all || !set) return null;
  if (!place || !all.many) return set;
  return place.table === all.many.table && place.id === all.many.ids[0] ? [...place.base, ...set] : null;
}

/** "they differ": pressed, all have the first one's. */
export function Differ({ set, also, name }: { set: PathStep[] | undefined; also?: PathStep[]; name: string }) {
  const all = useMany(), path = useSetting(set), more = useSetting(also), paths = [path, more].filter((p) => !!p);
  if (!all || !paths.some((p) => differ(all.rows, p))) return null;
  return <button type="button" className="small link lk-differ" onClick={(e) => { e.preventDefault(); e.stopPropagation(); all.alike(paths, name); }} title={`All as ${all.name} has it`} data-testid="they-differ">they differ</button>;
}

/** The foot of a part: all of it made as the first one has it. */
export function AlikeFoot({ paths, name }: { paths: PathStep[][]; name: string }) {
  const all = useMany();
  if (!all || !paths.some((p) => differ(all.rows, p))) return null;
  return <div className="lk-foot lk-apart"><button className="small" onClick={() => all.alike(paths, name)} title={`All of this part as ${all.name} has it`} data-testid="make-alike">Make all alike</button><span className="muted">as {all.name}</span></div>;
}
