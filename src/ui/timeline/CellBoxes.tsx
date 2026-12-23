// What opens at a cell of the List to change it in its place where a word is not enough (D690): under it who takes part, or
// what the event is part of; over it its text. Closed by Escape, by a press elsewhere, or when the lines are scrolled.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import * as cmd from '../../domain/commands.ts';
import { takeOut, putInList } from '../../domain/event-place.ts';
import { eventFacts } from '../../domain/event-table.ts';
import { canTakePart, sameOne, setTakesPart, takesPartOf, toggled, type TakesPart } from '../../domain/takes-part.ts';
import { undated, type EventRow } from '../../world-model/schema.ts';
import { fromStore } from '../../core-time/index.ts';
import { PickList, thingLine, type PickItem } from '../find/Filters.tsx';
import { offered } from '../panels/PartOf.tsx';
import { GrowText } from '../panels/PropParts.tsx';
import { store } from '../store.ts';
import { partOfOf } from './columns.ts';

export type Boxed = 'who' | 'partof' | 'text';
export const BOXED: ReadonlySet<string> = new Set<Boxed>(['who', 'partof', 'text']);
/** (Pixels.) How wide a list is at least, and a text; how high they get. */
const LIST = 280, TEXT = 360, HIGH = 340, TALL = 240;

/** `done`: put away (`kept`: what was typed is kept). */
export function CellBox({ c, e, done }: { c: Boxed; e: EventRow; done: (kept: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState<CSSProperties>({ left: 0, top: 0, width: LIST }), over = useRef(false);
  const end = (kept: boolean) => { if (over.current) return; over.current = true; done(kept); }, leave = useRef(() => end(true));
  useLayoutEffect(() => {
    const r = box.current!.parentElement!.getBoundingClientRect(), text = c === 'text', w = Math.max(r.width, text ? TEXT : LIST), left = Math.max(8, Math.min(r.left, innerWidth - w - 8)), under = innerHeight - r.bottom - 8, high = text ? TALL : HIGH, up = under < high && r.top > under;
    setAt({ left, width: w, ...(text ? (up ? { bottom: innerHeight - r.bottom } : { top: r.top }) : up ? { bottom: innerHeight - r.top, maxHeight: Math.min(high, r.top - 8) } : { top: r.bottom, maxHeight: Math.min(high, under) }) });
  }, [c]);
  useEffect(() => {
    const away = (q: Event) => { if (!box.current?.contains(q.target as Node)) leave.current(); };
    window.addEventListener('pointerdown', away, true); window.addEventListener('wheel', away, true); window.addEventListener('resize', away);
    return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('wheel', away, true); window.removeEventListener('resize', away); };
  });
  return <div ref={box} className="tl-cell-box" style={at} data-testid={`list-edit-${c}`}>{c === 'who' ? <Who e={e} end={end} /> : c === 'partof' ? <Part e={e} end={end} /> : <Text e={e} end={end} leave={leave} />}</div>;
}

/** Those who take part, ticked; then those what is drawn in it names; then everyone else. A name typed that is nobody's on the map can take part too. */
function Who({ e, end }: { e: EventRow; end: (kept: boolean) => void }) {
  const w = store.world!, list = takesPartOf(e.presentation, w), nameOf = (one: TakesPart): string => ('name' in one ? one.name : (!undated(e) && store.engine?.nameAt(one.entity, fromStore(e.start_day, e.start_ms))) || w.get('entity', one.entity)!.name);
  const [top, setTop] = useState(list), items = useMemo((): PickItem[] => {
    // (One ticked with the mouse stays where it is, under the hand; one found by typing goes to the others at the top.)
    const said = top, on = (one: TakesPart) => list.some((o) => sameOne(o, one)), had = new Set(said.flatMap((o) => ('entity' in o ? [o.entity] : [])));
    const drawn = (eventFacts(w).get(e.id)?.involves ?? []).filter((id) => !had.has(id) && canTakePart(w.get('entity', id)?.type_id ?? 'body')), seen = new Set([...had, ...drawn]);
    const line = (id: string): PickItem => ({ ...thingLine(w, id), label: nameOf({ entity: id }), on: on({ entity: id }) }), byName = (a: PickItem, b: PickItem) => a.label.localeCompare(b.label);
    const others = w.rows('entity').filter((x) => canTakePart(x.type_id) && !seen.has(x.id)).map((x) => line(x.id)).sort(byName);
    return [...said.map((o): PickItem => ('entity' in o ? line(o.entity) : { key: `name:${o.name}`, label: o.name, mark: <span className="find-blank" />, end: 'a name', on: on(o) })), ...(drawn.length ? [{ key: 'h1', label: 'In what is drawn', heading: true }, ...drawn.map(line).sort(byName)] : []), ...(others.length && (said.length || drawn.length) ? [{ key: 'h2', label: 'Others', heading: true }] : []), ...others];
  }, [e, top, w.tableRevision('entity'), w.tableRevision('effect')]);
  const pick = (key: string, typed: boolean) => {
    const one: TakesPart = key.startsWith('name:') ? { name: key.slice(5) } : { entity: key }, had = list.some((o) => sameOne(o, one));
    if (typed && !had && !top.some((o) => sameOne(o, one))) setTop([...top, one]);
    store.execute((wd) => setTakesPart(wd, e.id, toggled(list, one), had ? `${nameOf(one)} no longer takes part in "${e.name}"` : `${nameOf(one)} takes part in "${e.name}"`));
  };
  return <PickList items={items} find="Who takes part?" pick={pick} close={() => end(true)} stays other={(words) => ({ key: `name:${words}`, label: words, mark: <span className="find-blank" />, end: 'not on the map' })} testId="list-who" />;
}

/** The events it could be part of, as on its page; and none. */
function Part({ e, end }: { e: EventRow; end: (kept: boolean) => void }) {
  const has = !!partOfOf(e), items = useMemo((): PickItem[] => [...(has ? [{ key: '', label: 'No other event' }] : []), ...offered([e.id])], [e.id]);
  return <PickList items={items} find="Part of which event?" pick={(key) => { store.execute((wd) => (key ? putInList(wd, [e.id], { under: key }) : takeOut(wd, [e.id]))); end(true); }} close={() => end(true)} testId="list-partof" />;
}

/** `leave`: what a press elsewhere does: what is written is kept. */
function Text({ e, end, leave }: { e: EventRow; end: (kept: boolean) => void; leave: { current: () => void } }) {
  const [text, setText] = useState(e.description), box = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => { const el = box.current!; el.focus({ preventScroll: true }); el.setSelectionRange(el.value.length, el.value.length); }, []);
  const gone = useRef(false), keep = () => { if (gone.current) return; gone.current = true; const now = text.trim() ? text : ''; if (now !== e.description) store.execute((wd) => cmd.updateEvent(wd, e.id, { description: now })); end(true); };
  leave.current = keep;
  return <GrowText box={box} value={text} onChange={setText} placeholder="What happens in it" testId="list-text" onBlur={() => { if (document.activeElement !== box.current) keep(); }}
    onKeyDown={(q) => { if (q.nativeEvent.isComposing) return; if (q.key === 'Escape') { q.preventDefault(); q.stopPropagation(); gone.current = true; end(false); } else if (q.key === 'Enter' && !q.shiftKey) { q.preventDefault(); q.stopPropagation(); keep(); } }} />;
}
