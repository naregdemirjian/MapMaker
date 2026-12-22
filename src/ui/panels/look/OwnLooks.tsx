// (D7004) Looks of border changes of one's own, with names, in the Looks panel: the list of looks an event is given,
// what a change goes to where one is worn, a look's head with its name written in place, and where it is used.
import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon.tsx';
import { openMenu } from '../../components/ContextMenu.tsx';
import { fmt } from '../../inputs.tsx';
import { useStore, store } from '../../store.ts';
import { showOnMap } from '../../go-there.ts';
import { editAll } from '../../look-edit.ts';
import { TRANSITION_LOOKS } from '../../../presentation/sequence.ts';
import { fromStore } from '../../../core-time/index.ts';
import { isStrikeLook, strikeOf } from '../../../domain/strike-look-commands.ts';
import { strikeCount } from '../../../domain/disaster-things.ts';
import { chooseStrikes } from '../../strike-stage.ts';
import { CHANGE_LOOK } from '../../../domain/change-look-commands.ts';
import { PARTS, isPartLook, partsFor, type LookedKind } from '../../../domain/part-looks.ts';
import { takeInHand } from '../../look-hand.ts';
import { lookNamed, looksOf, marksFor, renameLook, takeLookOff, wearersOf, type Wearer } from '../../../domain/looks-store.ts';
import { eventSets, sameIds } from '../../look-sets.ts';
import { changesAll, eventsChosen, readEvents, giveNamed, giveReady, lookMenu, lookShown, naming, setChangesAll, setLook, type ChangeSubject } from '../../change-stage.ts';

/** The look of an event's changes, chosen from a list: as `none` says, one's own, a ready-made one. */
export function ChangeLookSelect({ event, none, testId }: { event: string; none: string; testId: string }) {
  const s = useStore(), w = s.world!, sub: ChangeSubject = { event }, { look, own, worn, changed } = lookShown(w, sub), mine = looksOf(w, CHANGE_LOOK), byHand = own && !worn && Object.keys(look!.set).length > 0;
  // (D7005) Of several chosen together: whether they look the same.
  const ids = eventsChosen(s), differs = ids.length > 1 && ids[0] === event && new Set(readEvents(w, ids).map((r) => JSON.stringify(r.shown.look))).size > 1;
  const pick = (v: string) => { if (v === 'own' || v === '?') return; if (v.startsWith('look:')) giveNamed(sub, v.slice(5)); else if (v) giveReady(sub, v); else setLook(event, null); };
  return (
    <select value={differs ? '?' : worn ? `look:${worn.id}` : byHand ? 'own' : own ? look!.look : ''} onChange={(e) => pick(e.target.value)} data-testid={testId}>
      {differs && <option value="?">They differ</option>}
      <option value="">{none}</option>
      {byHand && <option value="own">Its own, from {TRANSITION_LOOKS.find((l) => l.id === look!.look)?.name}</option>}
      {mine.length > 0 && <optgroup label="Yours">{mine.map((l) => <option key={l.id} value={`look:${l.id}`}>{l.name}{changed && worn?.id === l.id ? ', changed' : ''}</option>)}</optgroup>}
      <optgroup label="Ready-made">{TRANSITION_LOOKS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</optgroup>
    </select>
  );
}

/** What a change here goes to, where a look with a name is worn: this one alone, or all that wear it. */
export function ChangesGoTo({ event }: { event: string | null }) {
  const s = useStore(), w = s.world!, sub: ChangeSubject = { event }, { worn } = lookShown(w, sub), all = changesAll(w, sub);
  // (Another thing chosen: it alone again.)
  useEffect(() => () => setChangesAll(sub, null), [event]); // eslint-disable-line react-hooks/exhaustive-deps
  // (D7005) Several events: those chosen, and the sets this one belongs to.
  const chosen = event ? eventsChosen(s) : [], sets = event ? eventSets(s, event) : [], set = sets.find((x) => sameIds(x.ids, chosen));
  if (!worn && !sets.length && chosen.length < 2) return null;
  const n = worn ? wearersOf(w, worn.id).length : 0;
  const pick = (v: string) => {
    const to = sets.find((x) => x.v === v);
    if (to) { setChangesAll(sub, null); s.set({ selection: { kind: 'event', id: event! }, multi: { kind: 'event', ids: to.ids } }); return; }
    if (v === 'chosen') return;
    if (chosen.length > 1) s.set({ selection: { kind: 'event', id: event! }, multi: null });
    setChangesAll(sub, v === 'all' ? worn!.id : null);
  };
  return (
    <label className="lk-row" title="What a change here goes to"><span className="lk-name">Change</span><span className="lk-field">
      <select value={all ? 'all' : set ? set.v : chosen.length > 1 ? 'chosen' : 'this'} onChange={(e) => pick(e.target.value)} data-testid="look-change">
        <option value="this">{event ? 'Only this event' : 'Only these'}</option>
        {chosen.length > 1 && !set && <option value="chosen">The {chosen.length} chosen</option>}
        {sets.map((x) => <option key={x.v} value={x.v}>{x.name}</option>)}
        {worn && <option value="all">{n > 1 ? `The look itself: all ${n} that wear it` : 'The look itself'}</option>}
      </select>
    </span></label>
  );
}

/** A name written in place: Enter or a press elsewhere keeps it, Escape drops it. */
export function NameHere({ value, placeholder, onDone, testId }: { value: string; placeholder?: string; onDone: (name: string | null) => boolean; testId: string }) {
  const [name, setName] = useState(value);
  return <input type="text" className="lk-name-here" autoFocus value={name} maxLength={60} placeholder={placeholder} aria-label="The look's name" onFocus={(e) => e.target.select()} onChange={(e) => setName(e.target.value)} data-testid={testId}
    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onDone(name.trim() || null); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onDone(null); } }}
    onBlur={() => { if (!onDone(name.trim() || null)) onDone(null); }} />;
}

/** A look's name in the head, with its menu. */
export function LookTitle({ id }: { id: string }) {
  const w = useStore().world!, l = lookNamed(w, id);
  if (!l) return null;
  const menu = (e: React.MouseEvent) => openMenu(e, lookMenu(id), l.name), done = (name: string | null) => {
    if (name && name !== l.name && editAll((x) => renameLook(x, id, name)) === undefined && lookNamed(store.world!, id)?.name !== name.replace(/\s+/g, ' ')) return false;
    if (naming.id) { naming.id = null; store.notify(); }
    return true;
  };
  if (naming.id === id) return <NameHere value={l.name} onDone={done} testId="look-name-input" />;
  return <><h3 title={l.name} onContextMenu={menu} onDoubleClick={() => { naming.id = id; store.notify(); }} data-testid="looks-name">{l.name}</h3>
    <button type="button" className="small icon-only lk-dots" onClick={menu} title="Rename, copy, delete" aria-label="Rename, copy, delete" data-testid="look-dots"><Icon name="more" size={12} /></button></>;
}

/** Goes to a thing that wears a look. */
export function goToWearer(at: Wearer, part?: string): void {
  if (at.on === 'disaster') { chooseStrikes(at.id, [at.id]); return; }
  if (at.on === 'entity' || at.on === 'feature') { store.set({ designAll: null, multi: null, drawingId: null, ...(part ? { lookPart: part } : {}) }); showOnMap(at.on, at.id); store.openPanel('looks'); return; }
  if (at.on === 'group' || at.on === 'layer') { store.set({ designAll: null, multi: null, drawingId: null, selection: { kind: at.on, id: at.id }, ...(part ? { lookPart: part } : {}) }); return; }
  if (at.on === 'names' || at.on === 'cities' || at.on === 'people') { store.set({ selection: null, multi: null, designAll: at.on === 'names' ? 'labels' : at.on, ...(part ? { lookPart: part } : {}) }); return; }
  if (at.on === 'event') { store.set({ designAll: null, drawingId: null, changeOnMap: false }); showOnMap('event', at.id); store.openPanel('looks'); }
  else if (at.on === 'project') store.set({ selection: null, multi: null, designAll: 'changes', changeOnMap: false });
  else { store.jumpTo('shots'); store.set({ shotId: at.id, shotFrame: 0 }); }
}

const FEW = 6;
/** The events, the shots and the whole project that wear a look: pressed, gone to; ✕, it is taken off. */
export function WhereUsed({ id }: { id: string }) {
  const s = useStore(), w = s.world!, [all, setAll] = useState(false), l = lookNamed(w, id);
  useEffect(() => setAll(false), [id]);
  if (!l) return null;
  const rank: Record<string, number> = { project: 0, names: 0, cities: 0, people: 0, layer: 0, group: 1, disaster: 1, event: 1, entity: 2, feature: 2, shot: 2 }, mine = isPartLook(l) ? l : null, strike = isStrikeLook(l), held = mine ? Object.keys(mine.value.parts) : [];
  const rows = wearersOf(w, id).map((at) => {
    if (mine) {
      // (Which of its parts, where not all that it can wear.)
      const has = PARTS[mine.kind as LookedKind], parts = marksFor(w, id).filter((m) => m.on === at.on && m.id === at.id).map((m) => m.part!), can = held.filter((p) => partsFor(w, at).includes(p));
      return { at, day: 0, name: at.on === 'names' ? 'All names' : at.on === 'cities' ? 'All cities' : at.on === 'people' ? 'All people' : (at.on === 'group' ? w.get('entity_group', at.id) : at.on === 'layer' ? w.get('layer', at.id) : w.get(at.on as 'entity', at.id))?.name || 'Unnamed', note: parts.length < can.length ? parts.map((p) => has[p].name.toLowerCase()).join(', ') : at.on === 'group' || at.on === 'layer' ? at.on : '', part: parts.includes(s.lookPart) ? undefined : parts[0] };
    }
    if (strike) { const th = at.on === 'disaster' ? strikeOf(w, at.id) : null; return { at, day: th?.t?.day ?? 0, name: th?.name ?? 'Every new strike', note: th?.t ? (th.set ? `${strikeCount([th]).toLocaleString('en')} strikes` : fmt(th.t, 'day')) : '' }; }
    const ev = at.on === 'event' ? w.get('event', at.id) : undefined;
    return { at, day: ev?.start_day ?? 0, name: at.on === 'project' ? 'Every change without its own look' : at.on === 'event' ? ev?.name ?? '' : w.get('sequence', at.id)?.name ?? '', note: at.on === 'project' ? '' : ev ? fmt(fromStore(ev.start_day, ev.start_ms), 'year') : 'shot' };
  }).sort((a, b) => rank[a.at.on] - rank[b.at.on] || a.day - b.day || a.name.localeCompare(b.name));
  const shown = all || rows.length <= FEW + 1 ? rows : rows.slice(0, FEW);
  const off = (r: (typeof rows)[number]) => {
    if (mine) { if (editAll((x) => ({ ...takeLookOff(x, id, { ...r.at, layer: s.layerId || undefined }), result: true }))) store.result(`"${l.name}" is off ${r.at.on === 'names' || r.at.on === 'cities' || r.at.on === 'people' ? r.name.toLowerCase() : `"${r.name}"`}.`); return; }
    if (strike) { if (editAll((x) => ({ ...takeLookOff(x, id, r.at), result: true }))) store.result(r.at.on === 'project' ? 'New strikes come as at first.' : `"${l.name}" is off "${r.name}": it looks as before.`); return; }
    if (editAll((x) => { const done = takeLookOff(x, id, r.at); return { ...done, result: true }; })) store.result(r.at.on === 'project' ? 'The whole map\'s changes look as at first.' : `"${r.name}" looks as the whole project's changes again.`); };
  return (
    <div className="lk-apart" data-testid="look-used">
      <div className="lk-family">Where it is used</div>
      {!rows.length && <p className="muted small-text">{mine || strike ? 'Nowhere yet. Give it with the button below, or drag it from the Library onto what is to wear it.' : 'Nowhere yet. Choose an event and press this look, or drag it from the Library onto an event.'}</p>}
      <ul className="parts-list">
        {shown.map((r) => (
          <li key={`${r.at.on}:${r.at.id}`} className="part-li"><button className="part-row" onClick={() => (strike && r.at.on === 'project' ? store.set({ selection: null, multi: null, designAll: 'strikes', changeOnMap: false }) : goToWearer(r.at, 'part' in r ? r.part : undefined))} title={`To ${r.at.on === 'project' ? (strike ? 'what every new strike gets' : 'the whole project\'s border changes') : r.name}`} data-testid={`look-used-${r.at.on}`}><span className="part-name">{r.name}</span><span className="part-holds muted">{r.note}</span></button>
            <button type="button" className="small icon-only remove-x" onClick={() => off(r)} title="Take the look off it" aria-label={`Take the look off ${r.name}`} data-testid="look-used-off"><Icon name="close" size={12} /></button></li>
        ))}
      </ul>
      {shown.length < rows.length && <button className="small link" onClick={() => setAll(true)} data-testid="look-used-all">and {rows.length - shown.length} more</button>}
      {(mine || strike) && s.pageNow() === 'looks' && <div className="lk-foot"><button type="button" className="small" onClick={() => takeInHand(id)} title="The look in hand: press what is to wear it" data-testid="look-give">Give it to…</button></div>}
    </div>
  );
}
