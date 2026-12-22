// The looks to choose from on top of a part (D7003, D7004; shared from D7007 by border changes and nuclear strikes): the
// ready-made ones as pictures, and one's own under them, the last given first. The stage plays the one pointed at.
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { useStore } from '../../store.ts';
import { looksOf, wearersOf, type LookKind, type NamedLook } from '../../../domain/looks-store.ts';
import { lookMenu } from '../../change-stage.ts';
import { setting } from '../../look-edit.ts';
import { openMenu } from '../../components/ContextMenu.tsx';
import { Icon } from '../../components/Icon.tsx';
import { NameHere } from './OwnLooks.tsx';

/** How many of one's own are beside the ready-made ones: two rows. */
const ROOM = 10;
export interface LookCard { id: string; name: string; title: string; on: boolean; testId: string; picture: ReactNode; give: () => void; point: () => void; drag?: (e: PointerEvent<HTMLElement>) => void }

export function LookCards<V>({ kind, ready, five, worn, on, thing, own, card, leave, make, prefix, give, wornBy }: {
  kind: LookKind<V>; ready: LookCard[]; /** Five in a row, else three. */ five: boolean; worn: string | null;
  /** The name shown under them where a narrow panel has the pictures alone. */ on: string | null;
  /** What is designed: the order of one's own is kept while it stays. */ thing: string; /** A look's own page has none of one's own, being one. */ own: boolean;
  card: (l: NamedLook<V>) => Pick<LookCard, 'picture' | 'point' | 'drag'>; leave: () => void; make: (name: string) => string | undefined; give: (id: string) => void; prefix: string; wornBy?: (l: NamedLook<V>) => string;
}) {
  const s = useStore(), w = s.world!, mine = looksOf(w, kind), [pointed, setPointed] = useState<string | null>(null), [making, setMaking] = useState(false);
  const named = pointed ?? (worn ? mine.find((l) => l.id === worn)?.name : on);
  const off = () => { setPointed(null); leave(); };
  useEffect(() => () => leave(), []); // eslint-disable-line react-hooks/exhaustive-deps
  // (The last given first; in the order they had when the thing was chosen, so that none moves away under the pointer.)
  const order = useRef<{ key: string; ids: string[] }>({ key: '-', ids: [] }), last = [...mine].sort((a, b) => b.used - a.used).map((l) => l.id);
  if (order.current.key !== thing) order.current = { key: thing, ids: last }; else { const had = order.current.ids.filter((id) => last.includes(id)), more = last.filter((id) => !had.includes(id)); if (more.length || had.length !== order.current.ids.length) order.current.ids = [...more, ...had]; }
  const at = worn ? order.current.ids.indexOf(worn) : -1;
  if (at >= ROOM) order.current.ids = [worn!, ...order.current.ids.filter((id) => id !== worn)];
  const yours = order.current.ids.slice(0, ROOM).map((id) => mine.find((l) => l.id === id)!);
  const done = (name: string | null): boolean => { if (!making) return true; if (name && !make(name)) return false; setMaking(false); return true; };
  const show = (k: LookCard, menu = false) => (
    <button key={k.id} type="button" className={`lk-card ${k.on ? 'on' : ''}`} aria-pressed={k.on} title={k.title} aria-label={k.name} onPointerEnter={() => { setPointed(k.name); k.point(); }} onPointerLeave={off}
      onPointerDown={k.drag} onContextMenu={menu ? (e) => openMenu(e, lookMenu(k.id), k.name) : undefined} onClick={() => { setting.name = k.name; k.give(); }} data-testid={k.testId}>
      <span className="lk-pic" aria-hidden="true">{k.picture}</span><span className="lk-card-name"><span>{k.name}</span></span>
    </button>
  );
  return <>
    <div className={`lk-ready ${five ? 'five' : 'three'} lk-changes`} data-testid={`${prefix}-looks`}>{ready.map((k) => show(k))}</div>
    {own && <div className="lk-yours">
      <span className="lk-family">Yours</span>
      {making ? <NameHere value="" placeholder="Its name, then Enter" onDone={done} testId={`${prefix}-new-name`} /> : <>
        {mine.length > ROOM && <button className="small link" onClick={() => s.openPanel('library')} data-testid={`${prefix}-looks-all`}>All {mine.length}</button>}
        <button className="small lk-end" onClick={() => setMaking(true)} title={`What is set now, kept as a look of your own to give to any ${prefix}`} data-testid={`${prefix}-new`}><Icon name="plus" size={12} /> New look</button></>}
    </div>}
    {own && yours.length > 0 && <div className="lk-ready five lk-changes" data-testid={`${prefix}-looks-yours`}>
      {yours.map((l) => show({ id: l.id, name: l.name, title: `${l.name}: worn by ${wornBy?.(l) ?? wearersOf(w, l.id).length}`, on: worn === l.id, testId: `${prefix}-look-${l.id}`, give: () => give(l.id), ...card(l) }, true))}
    </div>}
    {/* (A narrow panel has the pictures without their names: the one pointed at, or chosen, is named under them.) */}
    <p className="lk-changes-name" aria-hidden="true">{named ?? 'Changed by hand'}</p>
  </>;
}

/** Under a part: a look worn with something of its own, or a ready-made one changed, and the way back. */
export function LookFoot({ name, own, again, toThis, back, more }: { name: string; /** Of the look with a name it wears: something is its own. */ own: boolean; again: () => void; toThis?: () => void; back: () => void; more?: number }) {
  return own ? <div className="lk-foot" data-testid="look-changed"><span className="muted">{name}, changed.</span>
    <button className="small link lk-end" onClick={again} data-testid="look-again">As the look again</button>
    {toThis && <button className="small link" onClick={toThis} title={`"${name}" becomes what is set here${(more ?? 0) > 1 ? `, on all ${more} that wear it` : ''}`} data-testid="look-to-this">Change the look to this</button>}</div>
    : <div className="lk-foot"><span className="muted">{name}, changed.</span><button className="small link lk-end" onClick={back} data-testid="change-back">Back to {name}</button></div>;
}
