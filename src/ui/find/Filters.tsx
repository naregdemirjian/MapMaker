// What a search is narrowed by (D681): a row of buttons, each with a small list under it (what is in the results first, the
// rest as it is typed); one that is set says so and has its own ×.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { chapterCounts, chapterTree, UNSORTED } from '../../domain/chapters.ts';
import { asks, askTypes, CHANGE_ASKED, FIND_KINDS, KIND_WORDS, listedAs, LOOSE_WORDS, narrows, STATUS_ASKED, typesAsked, type Ask, type AskedChange, type AskedStatus, type FindKind, type Found, type Sort } from '../../domain/find.ts';
import { eventTypes, typeColor } from '../../domain/event-types.ts';
import { fold } from '../../domain/fold.ts';
import { periods } from '../../domain/periods.ts';
import { sayYears } from '../../domain/plan-time.ts';
import { lookedEntity } from '../../domain/group-looks.ts';
import { whoIsIn } from '../../domain/thing-history.ts';
import type { EventRow } from '../../world-model/schema.ts';
import type { World } from '../../world-model/world.ts';
import { FillSwatch } from '../components/CountryFill.tsx';
import { Icon } from '../components/Icon.tsx';
import { calendarNow } from '../calendar-now.ts';
import { allHere } from '../events-here.ts';
import { canBeInView } from '../in-view.ts';
import { useEscapeCloses } from '../keys.ts';
import type { LandLedger } from '../../domain/land-ledger.ts';
import { planning } from '../plan/turn.ts';
import { store } from '../store.ts';
import { spanSays } from '../time/span.ts';
import { toApproxYear } from '../../core-time/index.ts';
import { placeOf, whenRead } from './find.ts';

/** One line of a small list. */
export interface PickItem { key: string; label: string; mark?: ReactNode; end?: string; on?: boolean; inside?: number; heading?: boolean }
type Item = PickItem;
/** As many as this are listed at once; the others as they are typed. */
const MOST = 200;

/** A country, person or city as a line of such a list. */
export function thingLine(w: World, id: string): Item {
  const e = w.get('entity', id)!, as = listedAs(e);
  return { key: id, label: e.name, mark: as === 'country' ? <FillSwatch entity={lookedEntity(w, e)} /> : <span className="find-blank" />, end: KIND_WORDS[as].one.toLowerCase() };
}
/** A small list under a button: with a box to type in, where it may be long. */
export function PickList({ items, find, pick, close, testId, stays, other }: { items: Item[]; find?: string; /** `typed`: found by typing. */ pick: (key: string, typed: boolean, /** With Ctrl or Shift. */ also: boolean) => void; close: () => void; testId: string; /** (D690) It stays open: several can be picked, one after the other. */ stays?: boolean; /** A line for words that are nothing's name. */ other?: (words: string) => Item }) {
  const [words, setWords] = useState(''), [at, setAt] = useState(-1), list = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null);
  const want = fold(words.trim()), all = want ? items.filter((x) => !x.heading && fold(x.label).includes(want)).sort((a, b) => Number(!fold(a.label).startsWith(want)) - Number(!fold(b.label).startsWith(want))) : items, shown = other && want && !all.some((x) => fold(x.label) === want) ? [...all.slice(0, MOST), other(words.trim())] : all.slice(0, MOST);
  const lines = shown.flatMap((x, i) => (x.heading ? [] : [i])), hand = want && at < 0 ? lines[0] ?? -1 : at;
  useEscapeCloses(close);
  const take = (key: string, also: boolean) => { pick(key, !!want, also); if (stays) { setWords(''); setAt(-1); (find ? box.current?.querySelector('input') : box.current)?.focus(); } };
  useEffect(() => { (find ? box.current?.querySelector('input') : box.current)?.focus(); }, [find]);
  useEffect(() => { list.current?.querySelector('.hand')?.scrollIntoView({ block: 'nearest' }); }, [hand]);
  return (
    <div ref={box} tabIndex={-1} className="find-list" data-testid={testId} onKeyDown={(e) => {
      const i = lines.indexOf(hand);
      if (e.key === 'ArrowDown') setAt(lines[Math.min(lines.length - 1, i + 1)] ?? -1);
      else if (e.key === 'ArrowUp') setAt(lines[Math.max(0, i - 1)] ?? -1);
      else if (e.key === 'Enter' && shown[hand]) take(shown[hand].key, e.ctrlKey || e.metaKey || e.shiftKey);
      else return;
      e.preventDefault(); e.stopPropagation();
    }}>
      {find && <input value={words} placeholder={find} aria-label={find} onChange={(e) => { setWords(e.target.value); setAt(-1); }} data-testid={`${testId}-find`} />}
      <div className="find-list-rows" ref={list}>
        {shown.map((x, i) => (x.heading ? <div key={x.key} className="find-list-head muted">{x.label}</div>
          : <div key={x.key} role="option" aria-selected={!!x.on} className={`row one-line${i === hand ? ' hand' : ''}${x.end === '0' ? ' dim' : ''}`} style={x.inside ? { paddingLeft: 8 + 16 * x.inside } : undefined} onPointerMove={() => i !== hand && setAt(i)} onClick={(e) => take(x.key, e.ctrlKey || e.metaKey || e.shiftKey)} data-testid={`${testId}-${x.label}`}>
            <span className="find-tick">{x.on && <Icon name="check" size={12} />}</span>{x.mark}<span className="row-name">{x.label}</span>{x.end && <span className="row-count muted">{x.end}</span>}
          </div>))}
        {!shown.length && <div className="muted find-list-head">Nothing called that.</div>}
        {all.length > MOST && <div className="muted find-list-head">And {(all.length - MOST).toLocaleString()} more: type to find them.</div>}
      </div>
    </div>
  );
}

export type Part = 'when' | 'kind' | 'type' | 'chapter' | 'who' | 'where' | 'status' | 'changed' | 'sort';
export const NAMES: Record<Part, string> = { when: 'When', kind: 'Kind', type: 'Type', chapter: 'Chapter', who: 'Who', where: 'Where', status: 'Status', changed: 'Changed', sort: 'Sort' };
const SORTS: Array<[Sort | '', string]> = [['', 'Best match'], ['date', 'Date'], ['name', 'Name'], ['changed', 'Last changed']];

/** What each part of it asks, in words ('': nothing). */
export function askedBy(ask: Ask, w: World): Record<Part, string> {
  const name = (id: string) => w.get('entity', id)?.name ?? '?', types = typesAsked(ask).map((t) => w.get('event_type', t)?.name ?? '?').join(', '), place = ask.where && ask.where !== 'view' ? ask.where.near : null;
  return {
    when: ask.when?.trim() ?? '', type: types, kind: types || (ask.kind ? KIND_WORDS[ask.kind].many : ''),
    chapter: !ask.chapter ? '' : ask.chapter === UNSORTED ? 'none' : w.get('event_group', ask.chapter)?.name ?? '?', who: ask.who?.length ? `${name(ask.who[0])}${ask.who.length > 1 ? ` + ${ask.who.length - 1}` : ''}` : '',
    where: place ? `near ${name(place)}` : ask.where ? 'in view' : '', status: ask.loose ? LOOSE_WORDS[ask.loose].name : ask.status ? STATUS_ASKED[ask.status] : '', changed: ask.changed ? CHANGE_ASKED[ask.changed].replace(/^(Not c|C)hanged /, (m) => (m.startsWith('Not') ? 'not ' : '')) : '', sort: '',
  };
}
/** Each of them taken away. */
export const WITHOUT: Record<Part, Partial<Ask>> = { when: { when: undefined }, kind: { kind: undefined, type: undefined }, type: { type: undefined }, chapter: { chapter: undefined }, who: { who: undefined }, where: { where: undefined }, status: { status: undefined, loose: undefined }, changed: { changed: undefined }, sort: { sort: undefined } };
/** What a part's button is called. */
export const partName = (p: Part, ask: Ask): string => (p === 'status' && ask.loose ? 'Loose end' : NAMES[p]);

export function Filters({ ask, change, back, land, answers }: { ask: Ask; change: (a: Ask) => void; /** The keyboard back to the words. */ back: () => void; land: LandLedger | null; /** What answers with this left out of what is asked. */ answers: (without: Partial<Ask>) => Found[] }) {
  const s = store, w = s.world!, [open, setOpen] = useState<Part | null>(null), [near, setNear] = useState(false), bar = useRef<HTMLDivElement>(null), [x, setX] = useState(0);
  const shut = () => { setOpen(null); setNear(false); }, done = () => { shut(); back(); }, set = (p: Partial<Ask>, stays?: boolean) => { if (!stays) shut(); change({ ...ask, ...p }); };
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { const t = e.target as HTMLElement; if (!t.closest('.find-under') && !t.closest(`[data-part="${open}"]`)) shut(); };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  }, [open]);
  // (Under its button, but never out of the window.)
  useLayoutEffect(() => {
    const b = open && bar.current?.querySelector<HTMLElement>(`[data-part="${open}"]`), u = bar.current?.querySelector<HTMLElement>('.find-under');
    if (b && u) setX(Math.max(0, Math.min(b.offsetLeft, bar.current!.clientWidth - u.offsetWidth)));
  }, [open, near]);

  const said = askedBy(ask, w);
  const parts: Part[] = ['when', 'kind', ...(chapterTree(w).length || ask.chapter ? ['chapter' as const] : []), 'who', 'where', 'status', ...(planning() ? [] : ['changed' as const])];
  const toggle = (p: Part) => { setNear(false); if (open === p) done(); else setOpen(p); };
  return (
    <div className="find-filters" ref={bar} role="group" aria-label="Narrow it by" data-testid="find-filters">
      {parts.map((p) => (
        <span key={p} className={`find-filter${said[p] ? ' on' : ''}`} data-part={p}>
          <button className="small" aria-expanded={open === p} aria-haspopup="listbox" onClick={() => toggle(p)} title={said[p] ? `${NAMES[p]}: ${said[p]}` : undefined} data-testid={`find-by-${p}`}><span className="cut">{said[p] ? <><span className="muted">{partName(p, ask)}</span> {said[p]}</> : NAMES[p]}</span><Icon name="down" size={12} /></button>
          {said[p] && <button className="small icon-only" aria-label={`Not by ${NAMES[p].toLowerCase()}`} title="Take it away" onClick={() => set(WITHOUT[p])} data-testid={`find-not-${p}`}><Icon name="close" size={12} /></button>}
        </span>
      ))}
      {asks(ask) && <span className="find-filter find-sort" data-part="sort"><button className="small" aria-expanded={open === 'sort'} aria-haspopup="listbox" onClick={() => toggle('sort')} data-testid="find-by-sort"><span className="cut"><span className="muted">Sort</span> {ask.sort ? SORTS.find(([k]) => k === ask.sort)![1] : ask.words?.trim() ? 'Best match' : 'Date'}</span><Icon name="down" size={12} /></button></span>}
      {open && <div className="find-under" style={{ left: x }}><Under part={near ? 'near' : open} ask={ask} set={set} shut={done} toNear={() => setNear(true)} land={land} answers={answers} /></div>}
    </div>
  );
}

/** The list of one part. `stays`: more than one can be picked, it stays open. */
export function Under({ part, ask, set, shut, toNear, land, answers }: { part: Part | 'near'; ask: Ask; set: (p: Partial<Ask>, stays?: boolean) => void; shut: () => void; toNear: () => void; land: LandLedger | null; answers: (without: Partial<Ask>) => Found[] }) {
  const s = store, w = s.world!, dot = (c: string | null | undefined, cls = 'swatch round') => <span className={cls} style={c ? (cls.includes('event-mark') ? { color: c } : { background: c }) : undefined} />;
  const list = useMemo((): { items: Item[]; find?: string; stays?: boolean; pick: (key: string, typed: boolean, also: boolean) => void } => {
    const types = typesAsked(ask), mark = (id: string) => dot(typeColor(w, id), 'swatch event-mark'), other = (id: string) => askTypes(types.includes(id) ? types.filter((t) => t !== id) : [...types, id]);
    switch (part) {
      case 'type': {
        const n = new Map<string, number>();
        for (const f of answers({ type: undefined })) if (f.kind === 'event') { const t = w.get('event', f.id)!.type_id; n.set(t, (n.get(t) ?? 0) + 1); }
        const all = eventTypes(w).filter((t) => t.id !== 'base');
        return { find: all.length > 14 ? 'Which type?' : undefined, stays: true, items: all.map((t): Item => ({ key: t.id, label: t.name, mark: mark(t.id), end: (n.get(t.id) ?? 0).toLocaleString(), on: types.includes(t.id) })), pick: (k) => set({ type: other(k) }, true) };
      }
      case 'kind': {
        const found = answers({ kind: undefined, type: undefined }), n = new Map<string, number>(), up = (k: string) => n.set(k, (n.get(k) ?? 0) + 1), some = !!ask.words?.trim() || narrows({ ...ask, kind: undefined, type: undefined });
        for (const f of found) { up(f.as); if (f.kind === 'event') up(`type:${w.get('event', f.id)!.type_id}`); }
        const end = (k: string) => (some ? (n.get(k) ?? 0).toLocaleString() : undefined);
        return {
          items: [...FIND_KINDS.map((k): Item => ({ key: k, label: KIND_WORDS[k].many, end: end(k), on: ask.kind === k && !types.length })), { key: 'h', label: 'Events of a type', heading: true },
            ...eventTypes(w).filter((t) => t.id !== 'base').map((t): Item => ({ key: `type:${t.id}`, label: t.name, mark: mark(t.id), end: end(`type:${t.id}`), on: types.includes(t.id) }))],
          // (With Ctrl: that one too, or no longer.)
          pick: (k, _typed, also) => { const t = k.startsWith('type:') ? k.slice(5) : ''; set(t ? { type: also ? other(t) : types.length === 1 && types[0] === t ? undefined : t, kind: undefined } : { kind: ask.kind === k ? undefined : k as FindKind, type: undefined }, also && !!t); },
        };
      }
      case 'chapter': {
        const n = chapterCounts(w, allHere()), tree = chapterTree(w);
        return { find: tree.length > 9 ? 'Which chapter?' : undefined, items: [...tree.map((c): Item => ({ key: c.id, label: c.row.name, mark: dot(c.row.color), end: String(n.get(c.id) ?? 0), on: ask.chapter === c.id, inside: c.depth })), { key: UNSORTED, label: 'In no chapter', mark: dot('transparent'), end: String(n.get(UNSORTED) ?? 0), on: ask.chapter === UNSORTED }], pick: (k) => set({ chapter: ask.chapter === k ? undefined : k }) };
      }
      case 'who': {
        // (Those in the events found first, the ones in most of them at the top.)
        const events = answers({ kind: 'event' }).map((f) => w.get('event', f.id)).filter((e): e is EventRow => !!e), had = ask.who ?? [], first = whoIsIn(w, land, events, undefined).filter((x) => !had.includes(x.id)), n = new Map(first.map((x) => [x.id, x.n]));
        const line = (id: string): Item => ({ ...thingLine(w, id), ...(n.has(id) ? { end: `${n.get(id)} ${n.get(id) === 1 ? 'event' : 'events'}` } : {}), on: had.includes(id) });
        const others = w.rows('entity').filter((e) => e.type_id !== 'body' && !n.has(e.id) && !had.includes(e.id)).sort((a, b) => a.name.localeCompare(b.name));
        return { find: had.length ? 'And who else?' : 'Who is in it?', items: [...had.filter((id) => w.get('entity', id)).map(line), ...first.filter((x) => w.get('entity', x.id)).map((x) => line(x.id)), ...others.map((e) => line(e.id))], pick: (k) => set({ who: had.includes(k) ? had.filter((x) => x !== k) : [...had, k] }) };
      }
      case 'where': return { items: [...(canBeInView() ? [{ key: 'view', label: 'In view on the map', on: ask.where === 'view' }] : []), { key: 'near', label: 'Near a city…', on: !!ask.where && ask.where !== 'view' }], pick: (k) => (k === 'near' ? toNear() : set({ where: ask.where === 'view' ? undefined : 'view' })) };
      case 'near': {
        const now = ask.where && ask.where !== 'view' ? ask.where.near : null;
        return { find: 'Near which city?', items: w.rows('entity').filter((e) => e.type_id === 'settlement' && placeOf(e.id)).sort((a, b) => a.name.localeCompare(b.name)).map((e) => ({ key: e.id, label: e.name, on: e.id === now })), pick: (k) => set({ where: { near: k } }) };
      }
      case 'status': return { items: (Object.keys(STATUS_ASKED) as AskedStatus[]).map((k) => ({ key: k, label: STATUS_ASKED[k], on: ask.status === k })), pick: (k) => set({ status: ask.status === k ? undefined : k as AskedStatus, loose: undefined }) };
      case 'changed': return { items: (Object.keys(CHANGE_ASKED) as AskedChange[]).map((k) => ({ key: k, label: CHANGE_ASKED[k], on: ask.changed === k })), pick: (k) => set({ changed: ask.changed === k ? undefined : k as AskedChange }) };
      case 'sort': return { items: SORTS.filter(([k]) => k !== '' || !!ask.words?.trim()).map(([k, label]) => ({ key: k, label, on: (ask.sort ?? (ask.words?.trim() ? '' : 'date')) === k })), pick: (k) => set({ sort: (k || undefined) as Sort | undefined }) };
      default: return { items: [], pick: () => {} };
    }
  }, [part, ask, w.revision, land]);
  if (part === 'when') return <When ask={ask} set={set} shut={shut} />;
  return <PickList key={part} {...list} close={shut} testId={`find-${part}`} />;
}

/** The stretch of time, typed as anywhere in the app; the year viewed and what the timeline shows a click away. */
function When({ ask, set, shut }: { ask: Ask; set: (p: Partial<Ask>, stays?: boolean) => void; shut: () => void }) {
  const [text, setText] = useState(ask.when ?? ''), box = useRef<HTMLInputElement>(null), s = store, cal = calendarNow(), bad = !!text.trim() && !whenRead(text);
  useEscapeCloses(shut);
  useEffect(() => { box.current?.focus(); box.current?.select(); }, []);
  const year = cal.format(s.time, 'year'), shows = spanSays(s.timeline.start, s.timeline.end, cal), y = toApproxYear(s.time);
  const ready = [{ text: year, says: 'the year viewed' }, ...(shows !== year && Number.isFinite(y) ? [{ text: shows, says: 'what the timeline shows' }] : [])];
  // (D687) The user's periods, each by its name: a search kept so goes with it where it goes. While something is typed, those it is in the name of.
  const typed = text.trim().toLowerCase(), named = periods(s.world!).filter((p) => p.name && (!typed || text === ask.when || p.name.toLowerCase().includes(typed)));
  return (
    <div className="find-list find-when" data-testid="find-when">
      <input ref={box} value={text} placeholder="1235 – 1245" aria-label="From when to when" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key !== 'Enter') return; e.preventDefault(); e.stopPropagation(); if (!bad) set({ when: text.trim() || undefined }); else if (named.length) set({ when: named[0].name }); }} data-testid="find-when-text" />
      <div className={`find-list-head ${bad && !named.length ? 'warn' : 'muted'}`}>{bad ? (named.length ? 'Enter: the first of these.' : 'Not a date it can read.') : 'A year, a month, a day, or from one to another. Enter.'}</div>
      {ready.map((r) => <div key={r.says} role="option" aria-selected={ask.when === r.text} className="row one-line" onClick={() => set({ when: r.text })}><span className="row-name">{r.text}</span><span className="row-count muted">{r.says}</span></div>)}
      {named.length > 0 && <>
        <div className="find-list-head muted">Periods</div>
        <div className="find-list-rows">{named.map((p) => <div key={p.id} role="option" aria-selected={ask.when === p.name} className="row one-line" onClick={() => set({ when: p.name })} data-testid={`find-period-${p.name}`}>
          <span className="swatch period-mark" style={{ background: p.color }} /><span className="row-name">{p.name}</span><span className="row-count muted">{sayYears(p.start, p.end, cal)}</span></div>)}</div>
      </>}
    </div>
  );
}
