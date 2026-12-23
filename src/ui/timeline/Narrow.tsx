// What the List is narrowed to (D690), over its columns: each thing asked, to be changed or taken away, and how many events
// answer; it is asked from the link beside them, from a column's heading, or by one of the user's lists, and kept as one.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { removeList, saveList, type Ask } from '../../domain/find.ts';
import { chapterTree } from '../../domain/chapters.ts';
import { newId } from '../../world-model/world.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { Icon } from '../components/Icon.tsx';
import { askedBy, NAMES, partName, Under, WITHOUT, type Part } from '../find/Filters.tsx';
import { findNow } from '../find/find.ts';
import { useLand } from '../land.ts';
import { planning } from '../plan/turn.ts';
import { store, type MenuItem } from '../store.ts';
import { ASK_PARTS, askFor, isAsked, listsHere, ofEvents, saysOf, type AskPart } from './narrow.ts';

/** The keyboard back to the lines. */
const back = () => (document.querySelector('.tl-lines') as HTMLElement | null)?.focus({ preventScroll: true });
/** Everything shown again. */
export const showAll = (): void => { askFor(null); if (store.timelineFind) store.set({ timelineFind: '' }); };

/** What the link offers: the parts to ask by, the user's lists, everything again. */
export function askItems(open: (part: AskPart) => void): MenuItem[] {
  const w = store.world!, a = store.timelineAsk, said = askedBy(a ?? {}, w), lists = planning() ? [] : listsHere(w), parts = ASK_PARTS.filter((p) => (p !== 'chapter' || chapterTree(w).length || said.chapter) && (p !== 'changed' || !planning()));
  const words: Partial<Record<AskPart, string>> = { who: 'Who takes part', changed: 'Last changed' };
  return [
    ...parts.map((p): MenuItem => ({ label: `${words[p] ?? NAMES[p]}…`, checked: !!said[p], testId: `list-ask-${p}`, run: () => open(p) })),
    ...(lists.length ? ['divider' as const, { heading: 'Your lists' }, ...lists.map((l): MenuItem => ({ label: l.name, checked: isAsked(l, a), testId: `list-ask-list-${l.name}`, run: () => askFor(isAsked(l, a) ? null : l.ask) }))] : []),
    ...(a ? ['divider' as const, { label: 'Show all events', testId: 'list-ask-all', run: showAll } satisfies MenuItem] : []),
  ];
}

/** The list of one part, under what opened it; put away by Escape or a press elsewhere. */
export function AskBox({ part, from, done }: { part: Part; from: HTMLElement; done: () => void }) {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState<CSSProperties>({ left: 0, top: 0 }), [near, setNear] = useState(false), a = store.timelineAsk ?? {}, land = useLand();
  useLayoutEffect(() => {
    const r = from.getBoundingClientRect(), w = box.current!.offsetWidth;
    setAt({ left: Math.max(8, Math.min(r.left, innerWidth - w - 8)), top: r.bottom + 4, maxHeight: Math.max(160, Math.min(560, innerHeight - r.bottom - 16)) });
  }, [part, from]);
  useEffect(() => {
    const away = (e: Event) => { const t = e.target as HTMLElement; if (!box.current?.contains(t) && !from.contains(t)) done(); };
    window.addEventListener('pointerdown', away, true); window.addEventListener('resize', done);
    return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('resize', done); };
  });
  const set = (p: Partial<Ask>, stays?: boolean) => { askFor({ ...a, ...p }); if (!stays) { done(); back(); } };
  return <div ref={box} className="tl-ask-box" style={at} data-testid="list-ask-box"><Under part={near ? 'near' : part} ask={a} set={set} shut={() => { done(); back(); }} toNear={() => setNear(true)} land={land} answers={(without) => findNow(ofEvents({ ...a, ...without }), land, null)} /></div>;
}

const CHIPS: readonly Part[] = ['type', 'chapter', 'who', 'when', 'status', 'where', 'changed'];
/** What is asked now. `shown` of `all`: how many lines there are; `besides`: of them, those that no longer answer. */
export function Asked({ shown, all, besides, again, open }: { shown: number; all: number; besides: number; again: () => void; open: (part: Part, from: HTMLElement) => void }) {
  const w = store.world!, a = store.timelineAsk!, said = askedBy(a, w), plan = planning(), its = listsHere(w).find((l) => isAsked(l, a)), [naming, setNaming] = useState<string | null>(null), name = useRef<HTMLInputElement>(null);
  const named = useMemo(() => (naming ? listsHere(w).find((l) => l.id === naming) : undefined), [naming, w.revision]);
  useEffect(() => { if (named) { name.current?.focus(); name.current?.select(); } }, [named?.id]);
  const keep = () => { const id = newId('list'); if (store.did((wd) => saveList(wd, { id, name: saysOf(a, w).slice(0, 80), ask: ofEvents(a) }))) setNaming(id); };
  const away = (p: Partial<Ask>) => { askFor({ ...a, ...p }); back(); };
  return (
    <div className="tl-asked" data-testid="list-asked">
      <div className="tl-asked-by">
        {a.words && <span className="find-filter on"><span className="tl-asked-words cut">“{a.words}”</span><button className="small icon-only" aria-label="Not by these words" title="Take it away" onClick={() => away({ words: undefined })} data-testid="list-not-words"><Icon name="close" size={12} /></button></span>}
        {CHIPS.filter((p) => said[p]).map((p) => <span key={p} className="find-filter on">
          <button className="small" aria-haspopup="listbox" onClick={(e) => open(p, e.currentTarget)} title={`${partName(p, a)}: ${said[p]}. Click: change it`} data-testid={`list-by-${p}`}><span className="cut"><span className="muted">{partName(p, a)}</span> {said[p]}</span></button>
          <button className="small icon-only" aria-label={`Not by ${NAMES[p].toLowerCase()}`} title="Take it away" onClick={() => away(WITHOUT[p])} data-testid={`list-not-${p}`}><Icon name="close" size={12} /></button>
        </span>)}
      </div>
      <div className="tl-asked-line">
        <span data-testid="list-asked-count">{shown.toLocaleString('en')} of {all.toLocaleString('en')} events</span>
        {besides > 0 && <button className="link" onClick={again} title="Written or changed since it was asked, or by its date no longer one of them. Click: only those that answer now" data-testid="list-asked-besides">{besides === 1 ? '1 no longer fits' : `${besides} no longer fit`}</button>}
        <span className="spacer" />
        {plan ? null : named ? <input ref={name} className="tl-asked-name" defaultValue={named.name} aria-label="The list’s name" data-testid="list-asked-name"
          onKeyDown={(e) => { if (e.key !== 'Enter' && e.key !== 'Escape') return; e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') e.currentTarget.value = named.name; back(); }}
          onBlur={(e) => { const v = e.target.value.trim(); setNaming(null); if (v && v !== named.name) store.execute((wd) => saveList(wd, { ...named, name: v })); }} />
          : its ? <button className="link" aria-haspopup="menu" title={`Your list “${its.name}”: in Find, and under Filter here`} onClick={(e) => openMenu(e, [{ label: 'Rename', testId: 'list-asked-rename', run: () => setNaming(its.id) }, 'divider', { label: 'Delete the list', danger: true, testId: 'list-asked-delete', run: () => store.execute((wd) => removeList(wd, its.id)) }], its.name)} data-testid="list-asked-its"><span className="cut">{its.name}</span><Icon name="down" size={12} /></button>
            : <button className="link" onClick={keep} title="Keeps what is asked in the project: the list always shows what answers it then, here and in Find" data-testid="list-asked-keep">Save as a list</button>}
        <button className="link" onClick={() => { showAll(); back(); }} data-testid="list-asked-all">Show all</button>
      </div>
    </div>
  );
}
