// Names in the project's own texts (D656, D679): a text box that offers names after an @, the things a text names as links
// under it, and on a thing's page the places it is named in. The texts themselves stay plain words.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { store, type Selection } from '../store.ts';
import { mentionsOf, namedIn, namesLike, type Former, type NamedKind, type NamedThing } from '../../domain/mentions.ts';
import { typeColor } from '../../domain/event-types.ts';
import { period } from '../../domain/periods.ts';
import { asRow } from '../rows.ts';
import { openThing } from '../things.ts';
import { openShot } from '../shot-actions.ts';
import { Icon } from '../components/Icon.tsx';
import { PropGroup } from '../shell/Group.tsx';
import { GrowText } from './PropParts.tsx';

const formerly: Former = { get key() { return store.branch; }, of: (id) => (store.engine?.namesOf(id) ?? []).map((n) => n.name) };
const colourOf = (n: { kind: NamedKind | 'shot'; id: string }): string | undefined => { const w = store.world!; return n.kind === 'entity' ? w.get('entity', n.id)?.color : n.kind === 'chapter' ? w.get('event_group', n.id)?.color : n.kind === 'period' ? period(w, n.id)?.color : n.kind === 'event' ? typeColor(w, w.get('event', n.id)?.type_id ?? '') ?? undefined : undefined; };
/** What it is, in a word ("country", "city", "event"). */
export const kindWord = (n: { kind: NamedKind | 'shot'; id: string }): string => {
  if (n.kind !== 'entity') return n.kind === 'feature' ? 'area' : n.kind;
  const t = store.world!.get('entity', n.id)?.type_id;
  return t === 'polity' ? 'country' : t === 'settlement' ? 'city' : t === 'character' ? 'person' : t ?? '';
};
const open = (n: { kind: NamedKind | 'shot'; id: string }): void => { if (n.kind === 'shot') openShot(n.id); else openThing({ kind: n.kind, id: n.id } as Selection); };

/** What stands after an @ before the cursor, and where the @ is (null: nothing is being named). */
function typedName(text: string, at: number): { from: number; typed: string } | null {
  const m = /(?:^|[^\p{L}\p{N}])@((?:[\p{L}\p{N}'’-]+ ?){0,4})$/u.exec(text.slice(0, at));
  return m ? { from: at - m[1].length - 1, typed: m[1] } : null;
}

/** A thing's text, as tall as its words: an @ and the first letters offer the names of the project; what it names stands under it (and what its own name does: `title`). */
export function OwnText({ self, title, value, onChange, onBlur, placeholder, testId }: { self: string; title: string; value: string; onChange: (v: string) => void; onBlur: () => void; placeholder: string; testId?: string }) {
  const box = useRef<HTMLTextAreaElement>(null), [asked, setAsked] = useState<{ from: number; typed: string } | null>(null), [at, setAt] = useState(0), [left, setLeft] = useState(true);
  const w = store.world!, offered = asked ? namesLike(w, asked.typed, formerly).filter((n) => n.id !== self) : [], list = useRef<HTMLDivElement>(null);
  // (Below the box: brought into sight where the page ends there.)
  useEffect(() => { list.current?.scrollIntoView({ block: 'nearest' }); }, [offered.length > 0]);
  const look = () => { const el = box.current; if (el) { const next = el.selectionStart === el.selectionEnd ? typedName(el.value, el.selectionStart) : null; setAsked((was) => (was?.from === next?.from && was?.typed === next?.typed ? was : next)); if (next?.typed !== asked?.typed) setAt(0); } };
  const take = (n: NamedThing) => {
    const el = box.current!, end = el.selectionStart, next = value.slice(0, asked!.from) + n.name + value.slice(end), to = asked!.from + n.name.length;
    onChange(next); setAsked(null);
    requestAnimationFrame(() => { if (document.activeElement === el) el.setSelectionRange(to, to); });
  };
  const key = (e: KeyboardEvent) => {
    if (!offered.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt((at + (e.key === 'ArrowDown' ? 1 : offered.length - 1)) % offered.length); }
    else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); take(offered[Math.min(at, offered.length - 1)]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setAsked(null); }
  };
  return (
    <>
      <GrowText box={box} value={value} onChange={(v) => { onChange(v); requestAnimationFrame(look); }} onBlur={() => { setLeft(true); setAsked(null); onBlur(); }} onFocus={() => setLeft(false)} onKeyDown={key} onSelect={look} placeholder={placeholder} testId={testId} />
      {offered.length > 0 && <div ref={list} className="names-offered" role="listbox" aria-label="Names" data-testid="names-offered">
        {offered.map((n, i) => <div key={`${n.kind}:${n.id}`} role="option" aria-selected={i === at} className={`row one-line${i === at ? ' sel' : ''}`} onPointerDown={(e) => { e.preventDefault(); take(n); }} onPointerMove={() => i !== at && setAt(i)} data-testid="name-offered">
          <span className="swatch round" style={{ background: colourOf(n) ?? 'transparent' }} /><span className="row-name">{n.name}</span><span className="row-count muted">{kindWord(n)}</span>
        </div>)}
      </div>}
      {left && <NamedHere title={title} text={value} self={self} />}
    </>
  );
}

const FEW = 8;
/** The things a name and a text name, each once, each a link to its page. */
function NamedHere({ title, text, self }: { title: string; text: string; self: string }) {
  const [all, setAll] = useState(false), w = store.world!;
  const list = useMemo(() => { const inTitle = namedIn(w, title, formerly, self); return [...inTitle, ...namedIn(w, text, formerly, self).filter((n) => !inTitle.some((x) => x.id === n.id))]; }, [w, w.revision, title, text, self]);
  if (!list.length) return null;
  const shown = all || list.length <= FEW + 1 ? list : list.slice(0, FEW);
  return (
    <div className="named-here" data-testid="named-here">
      <span className="muted" title="Named here"><Icon name="link" size={12} /></span>
      {shown.map((n) => <button key={n.id} className="link" data-looks="" onClick={() => open(n)} title={`${n.name}: ${kindWord(n)}`} data-testid={`named-${n.name}`}>{n.name}</button>)}
      {shown.length < list.length && <button className="link" data-looks="" onClick={() => setAll(true)}>{list.length - shown.length} more</button>}
    </div>
  );
}

/** Words with a stretch of them lit. */
export function Lit({ words, at, length }: { words: string; at: number; length: number }): ReactNode {
  return <>{words.slice(0, at)}<mark>{words.slice(at, at + length)}</mark>{words.slice(at + length)}</>;
}

/** On a thing's page: the others whose names or texts name it, the sentence with it. */
export function NamedIn({ id }: { id: string }) {
  const [all, setAll] = useState(false), w = store.world!, list = useMemo(() => mentionsOf(w, id, formerly), [w, w.revision, id]);
  if (!list.length) return null;
  const most = 4, shown = all || list.length <= most + 1 ? list : list.slice(0, most);
  return (
    <PropGroup id="thing:named" title={`Named in (${list.length})`}>
      {shown.map((m) => (
        <div {...asRow} key={`${m.kind}:${m.id}`} data-looks="" className="row mention" onClick={() => open(m)} title={m.in ? undefined : `In the name of this ${kindWord(m)}`} data-testid={`named-in-${m.name}`}>
          <span className="mention-name"><span className="cut">{m.name}</span><span className="muted row-count">{kindWord(m)}</span></span>
          {m.in && <span className="muted mention-words"><Lit {...m.in} /></span>}
        </div>
      ))}
      {list.length > most + 1 && <button className="small page-more" data-looks="" onClick={() => setAll(!all)}>{all ? 'Fewer' : `${list.length - most} more`}</button>}
    </PropGroup>
  );
}
