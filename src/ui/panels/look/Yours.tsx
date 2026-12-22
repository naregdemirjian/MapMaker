// (D7006) One's own looks in every part of the Looks panel, one way for a country, a city, a person, an area, a line, a
// point: the row Yours under the ready-made pictures with + New look, the list in the head, what is worn said at the foot.
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/Icon.tsx';
import { openMenu } from '../../components/ContextMenu.tsx';
import { ReadyRow } from '../../components/LookFields.tsx';
import { LookPicture } from '../../components/LookPicture.tsx';
import { useStore, store, type MenuItem } from '../../store.ts';
import { againDesigned, bareDesigned, giveDesigned, givenTo, looksFor, lookToDesigned, making, newDesigned, partsOffered, partsTicked, setMaking, staged, wornNow, type Designed } from '../../look-itself.ts';
import { PARTS, kindWords, type LookedKind } from '../../../domain/part-looks.ts';
import { wearersOf } from '../../../domain/looks-store.ts';
import { startLookDrag } from '../../effect-drag.ts';
import { lookMenu } from '../../change-stage.ts';

/** What is designed in the part that is open, for the row there (null: no looks for it, as in a dialog). */
const Ctx = createContext<Designed | null>(null);
export const DesignedHere = Ctx.Provider;

/** One row of them; the rest in the Library. */
const ROOM = 4;

/** The row Yours: pressed, given to all that is designed; dragged onto a thing, given to that. */
export function Yours() {
  const s = useStore(), d = useContext(Ctx), key = d ? `${d.kind}|${d.part}|${d.at[0].on}|${d.at[0].id}` : '';
  const order = useRef<{ key: string; ids: string[] }>({ key: '-', ids: [] });
  // (The maker closes when another thing, or another part, is opened.)
  useEffect(() => () => { making.open = false; }, [key]);
  if (!d || staged(s)?.page) return null;
  const w = s.lookWorld!, mine = looksFor(w, d), { look, differ } = wornNow(w, d), worn = differ ? null : look?.id ?? null;
  // (The last given first; in the order they had when the thing was chosen, so that none moves away under the pointer.)
  const last = [...mine].sort((a, b) => b.used - a.used).map((l) => l.id);
  if (order.current.key !== key) order.current = { key, ids: last }; else { const had = order.current.ids.filter((id) => last.includes(id)); order.current.ids = [...last.filter((id) => !had.includes(id)), ...had]; }
  if (worn && order.current.ids.indexOf(worn) >= ROOM) order.current.ids = [worn, ...order.current.ids.filter((id) => id !== worn)];
  const row = order.current.ids.slice(0, ROOM).map((id) => mine.find((l) => l.id === id)!);
  return <>
    <div className="lk-yours">
      <span className="lk-family">Yours</span>
      {making.open ? <Maker d={d} /> : <>
        {mine.length > ROOM && <button type="button" className="small link" onClick={() => s.openPanel('library')} data-testid="looks-yours-all">All {mine.length}</button>}
        <button type="button" className="small lk-end" onClick={() => setMaking(true)} title="What is set now, kept as a look of your own to give to others" data-testid="look-new"><Icon name="plus" size={12} /> New look</button></>}
    </div>
    {row.length > 0 && !making.open && <ReadyRow testId="looks-yours" items={row.map((l) => ({ id: l.id, name: l.name, title: `${l.name}: worn by ${wearersOf(w, l.id).length}`, picture: <LookPicture kind={d.kind} look={l.value} only={l.value.parts[d.part] ? d.part : d.also} />, on: worn === l.id, testId: `look-yours-${l.name}`,
      run: () => giveDesigned(d, l.id), pre: givenTo(d, l.id), drag: (ev) => startLookDrag(l, ev), menu: (ev) => openMenu(ev, [...onlyItems(d, l), ...lookMenu(l.id)], l.name) }))} />}
  </>;
}
/** In a look's own menu: one of its parts given alone. */
export function onlyItems(d: Designed, l: { id: string; value: { parts: object } }): MenuItem[] {
  const parts = Object.keys(l.value.parts);
  return parts.length > 1 && parts.includes(d.part) ? [{ label: `Only its ${PARTS[d.kind][d.part].name.toLowerCase()}`, testId: 'look-only', run: () => giveDesigned(d, l.id, d.part) }, 'divider'] : [];
}

/** The name of a new look, typed in place, and a tick for each part it is to hold. */
function Maker({ d }: { d: Designed }) {
  const w = store.lookWorld!, box = useRef<HTMLDivElement>(null), [name, setName] = useState(''), [ticked, setTicked] = useState(() => partsTicked(w, d, making.all));
  const offered = partsOffered(w, d).filter((p) => p.own || p.part === d.part || p.part === 'colour' || ticked.includes(p.part));
  const done = (keep: boolean) => { if (!making.open) return true; if (keep && name.trim() && !newDesigned(d, name.trim(), ticked)) return false; setMaking(false); return true; };
  return (
    <div className="lk-maker" ref={box} tabIndex={-1} data-testid="look-maker" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (ticked.length) done(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } }}
      onBlur={(e) => { if (box.current?.contains(e.relatedTarget as Node | null)) return; if (!done(ticked.length > 0)) done(false); }}>
      <input type="text" className="lk-name-here" autoFocus value={name} maxLength={60} placeholder="Its name, then Enter" aria-label="The look's name" onChange={(e) => setName(e.target.value)} data-testid="look-new-name" />
      <div className="lk-holds" role="group" aria-label="It holds"><span className="muted">It holds</span>
        {offered.map((p) => <label key={p.part} className="check"><input type="checkbox" checked={ticked.includes(p.part)} onChange={(e) => setTicked(e.target.checked ? [...ticked, p.part] : ticked.filter((x) => x !== p.part))} data-testid={`look-holds-${p.part}`} /> {p.part === 'colour' ? `The ${kindWords(d.kind, 1)}'s colour` : p.name}</label>)}</div>
    </div>
  );
}

/** The look worn in the open part, chosen from a list: none of its own, one of yours, its own without a name. */
export function LookSelect({ d, none, own, testId }: { d: Designed; none: string; own: boolean; testId: string }) {
  const w = store.lookWorld!, { look, differ, changed } = wornNow(w, d), mine = looksFor(w, d);
  return (
    <select value={differ ? '?' : look ? look.id : own ? 'own' : ''} aria-label="Look" data-testid={testId}
      onChange={(e) => { const v = e.target.value; if (v === '') bareDesigned(d, PARTS[d.kind][d.part].name); else if (v !== 'own' && v !== '?') giveDesigned(d, v); }}>
      {differ && <option value="?">They differ</option>}
      <option value="">{none}</option>
      {mine.length > 0 && <optgroup label="Yours">{mine.map((l) => <option key={l.id} value={l.id}>{l.name}{changed && look?.id === l.id ? ', changed' : ''}</option>)}</optgroup>}
      {!differ && !look && own && <option value="own">Its own, without a name</option>}
    </select>
  );
}

/** Under a part where what is designed has something otherwise than the look it wears there. */
export function WornFoot({ d }: { d: Designed }) {
  const s = useStore(), w = s.lookWorld!, { look, changed, differ } = wornNow(w, d), st = staged(s);
  if (!look || differ || !changed || st) return null;
  const n = wearersOf(w, look.id).length;
  return <div className="lk-foot" data-testid="look-changed"><span className="muted">{look.name}, changed.</span>
    <button type="button" className="small link lk-end" onClick={() => againDesigned(d)} data-testid="look-again">As the look again</button>
    {d.at.length === 1 && !s.looksShot() && <button type="button" className="small link" onClick={() => lookToDesigned(d)} title={`"${look.name}" becomes what is set here${n > 1 ? `, on all ${n} that wear it` : ''}`} data-testid="look-to-this">Change the look to this</button>}</div>;
}
/** What a look itself does not hold, where its fields would be. */
export const NotHeld = ({ words }: { words: string }) => <div className="lk-row"><span className="lk-name">{words}</span><span className="lk-field muted">each its own</span></div>;
export type { LookedKind };
