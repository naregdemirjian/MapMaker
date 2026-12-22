// The head of the Looks panel (D7001), which never scrolls: what is designed and what a change here goes to, its look,
// and the strip of its parts.
import { Icon } from '../../components/Icon.tsx';
import { useStore, store, type MenuItem } from '../../store.ts';
import { keyWords } from '../../keys.ts';
import { groupMembers, groupLooksPlain, groupStyle } from '../../../domain/group-looks.ts';
import { PARTS, partOf } from '../../../domain/part-looks.ts';
import { wearersOf } from '../../../domain/looks-store.ts';
import { againDesigned, lookToDesigned, partsOffered, setItself, setMaking, staged, wornNow, type Designed } from '../../look-itself.ts';
import { openLook } from '../../change-stage.ts';
import { LookSelect } from './Yours.tsx';
import { openMenu } from '../../components/ContextMenu.tsx';
import { FillSwatch } from '../../components/CountryFill.tsx';
import { copyLook, pasteLook, lookCopied, lookThing, copyThing, pasteThing, pastes, LOOK_PARTS } from '../../looks-stage.ts';
import { manyChosen } from '../../look-edit.ts';
import { kindsOf, manyWords, tableOf, thingKind, type Many, type ManyTable } from '../../look-carry.ts';
import { choiceOf } from '../../choose-things.ts';
import { kindSets, sameIds, setsOf } from '../../look-sets.ts';
import { citiesInCountries } from '../CastRows.tsx';
import { ChangeLookSelect, ChangesGoTo } from './OwnLooks.tsx';
import { StrikeLookSelect, StrikesGoTo } from './StrikeHead.tsx';
import { partTabs, type LookKind, type PartTab } from '../../looks-parts.ts';
import type { World } from '../../../world-model/world.ts';
import { useEffect, useState, type ReactNode } from 'react';
import { groupsOver, heldWithin, isEmptyGroup } from '../../../domain/groups.ts';
import { setGroupNote } from '../../../domain/group-commands.ts';
import { renameEntityGroup, setEntityGroupColor } from '../../../domain/commands.ts';
import { setLookNote } from '../../../domain/looks-store.ts';
import type { Thing } from '../../choose-things.ts';
import { KIND_NAMES, kindOfEntity } from '../../library-source.ts';
import { chooseStrikes } from '../../strike-stage.ts';
import { ColourSquare, GrowText, NameInPlace } from '../PropParts.tsx';
import { useFocusRequest } from '../../keys.ts';

/** What is designed: its name, its kind in a word, its sign, and the rows of the head it has. */
export interface Subject { kind: LookKind; name: string; /** (D7005) Of several: who they are. */ names?: string; word: string; /** (D7003) Where it belongs, gone back to by a press. */ back?: { name: string; go: () => void }; /** (D7004) Its name with what is done to it, in the name's place; and a line under it. */ title?: ReactNode; note?: string; /** (D7009) Its name, changed in its place; and what is said and pressed under it. */ named?: ReactNode; below?: ReactNode; swatch?: ReactNode; ids: string[]; table?: 'entity' | 'entity_group' | 'layer'; /** (D7010) Of a group: whether its look is laid over something in it. */ laid?: boolean }

const S = (d: ReactNode) => <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const LAND = 'M3 6L8 3.5L16.5 5L15 14L9 16.5L4 14Z';
/** A part's sign on the strip (and in the Library). */
export const SIGNS: Record<string, ReactNode> = {
  fill: S(<path d={LAND} fill="currentColor" fillOpacity="0.45" stroke="none" />), border: S(<path d={LAND} />), coast: S(<><path d="M3 7C6 5 8 9 11 7S15 5 17 7" /><path d="M3 11C6 9 8 13 11 11S15 9 17 11" opacity="0.6" /><path d="M3 15C6 13 8 17 11 15S15 13 17 15" opacity="0.35" /></>),
  effects: S(<><rect x="7" y="7" width="10" height="10" rx="1" fill="currentColor" fillOpacity="0.3" stroke="none" /><rect x="3" y="3" width="10" height="10" rx="1" /></>), name: S(<path d="M4 16L10 4L16 16M6.2 12H13.8" />), drawings: S(<path d="M4 16L5 12L13.5 3.5L16.5 6.5L8 15Z" />),
  colour: S(<path d="M10 3C7 7 5.5 9.3 5.5 11.7A4.5 4.5 0 0 0 14.5 11.7C14.5 9.3 13 7 10 3Z" />), dot: S(<><circle cx="10" cy="10" r="3" fill="currentColor" stroke="none" /><circle cx="10" cy="10" r="6.5" /></>), symbol: S(<path d="M10 3L12 8H17L13 11.2L14.5 16.5L10 13.3L5.5 16.5L7 11.2L3 8H8Z" />), marker: S(<path d="M10 17.5C10 17.5 4.5 11.5 4.5 7.8A5.5 5.5 0 0 1 15.5 7.8C15.5 11.5 10 17.5 10 17.5Z" />),
  route: S(<path d="M4 16C4 9 9 13 10 9S13 4 16 4M13 3.5L16.5 4L15.5 7" />), line: S(<path d="M3 15C7 4 12 16 17 5" />), ends: S(<path d="M3 10H16M12 6L16 10L12 14" />), changes: S(<path d="M3 10H9M6.5 7.5L9 10L6.5 12.5M12 3C10 7 14 12 12 17" />), move: S(<path d="M3 10H15M11 6L15 10L11 14M17.5 4V16" />), front: S(<path d="M10 3V17" strokeWidth="2.5" />), edge: S(<path d="M9 3C13 5 6 7 10 10S6 14 11 17" />),
  behind: S(<><path d="M14 3V17" /><path d="M10.5 4V16" opacity="0.6" /><path d="M7 5V15" opacity="0.4" /><path d="M3.5 6V14" opacity="0.25" /></>), strength: S(<><circle cx="10" cy="10" r="6.5" /><path d="M10 3.5A6.5 6.5 0 0 1 10 16.5Z" fill="currentColor" stroke="none" /></>),
  cities: S(<><circle cx="6" cy="7" r="2" /><circle cx="14" cy="5" r="1.5" /><circle cx="12" cy="14" r="2.5" /></>), shown: S(<><path d="M2.5 10C5 6 7.5 5 10 5S15 6 17.5 10C15 14 12.5 15 10 15S5 14 2.5 10Z" /><circle cx="10" cy="10" r="2" /></>), terrain: S(<path d="M2.5 16L8 6L11 11L13 8.5L17.5 16Z" />),
  people: S(<><circle cx="10" cy="6.5" r="3" /><path d="M4 17C4 12.5 6.5 11.5 10 11.5S16 12.5 16 17" /></>),
  ready: S(<><rect x="3" y="3" width="6" height="6" /><rect x="11" y="3" width="6" height="6" /><rect x="3" y="11" width="6" height="6" /><rect x="11" y="11" width="6" height="6" /></>), planets: S(<><circle cx="10" cy="10" r="4" /><path d="M3 13C6 14 15 9.5 17 6.5" /></>), seen: S(<path d="M10 3L16.5 6.5V13.5L10 17L3.5 13.5V6.5ZM3.5 6.5L10 10L16.5 6.5M10 10V17" />),
  stars: S(<path d="M10 3V17M3 10H17M6 6L14 14M14 6L6 14" />), sky: S(<path d="M15 12.5A6.5 6.5 0 1 1 8 4.5A5 5 0 0 0 15 12.5Z" />), lines: S(<><circle cx="10" cy="10" r="7" /><circle cx="10" cy="10" r="3.5" /></>), realms: S(<path d="M3 10C5 5 9 9 10 10S15 15 17 10M10 10V3M10 10V17" />),
  strikes: S(<><circle cx="10" cy="10" r="2" fill="currentColor" stroke="none" /><circle cx="10" cy="10" r="5" /><circle cx="10" cy="10" r="8" opacity="0.4" /></>), sign: S(<><circle cx="10" cy="10" r="7" /><circle cx="10" cy="10" r="2.5" fill="currentColor" stroke="none" /></>), come: S(<path d="M10 3V13M6 9L10 13L14 9M4 17H16" />), waves: S(<><circle cx="10" cy="10" r="2.5" /><circle cx="10" cy="10" r="5" opacity="0.7" /><circle cx="10" cy="10" r="7.5" opacity="0.4" /></>), stays: S(<><circle cx="10" cy="10" r="7" /><path d="M10 6V10L13 12" /></>),
  play: S(<path d="M6 4L16 10L6 16Z" />), ball: S(<circle cx="10" cy="10" r="6" fill="currentColor" fillOpacity="0.45" />), shock: S(<><circle cx="10" cy="10" r="7" /><circle cx="10" cy="10" r="1" fill="currentColor" stroke="none" /></>), cloud: S(<path d="M6 15A3.5 3.5 0 0 1 6 8A4.5 4.5 0 0 1 14.5 8.5A3.3 3.3 0 0 1 14 15Z" />), ground: S(<path d="M3 12C6 9.5 14 9.5 17 12S14 16 10 16S0.5 14.5 3 12M7 7L6 5M10 6.5V4M13 7L14 5" />), rings: S(<><circle cx="10" cy="10" r="3" /><circle cx="10" cy="10" r="7" /></>),
  look: S(<circle cx="10" cy="10" r="6" />), kind: S(<path d="M4 5H16M4 10H16M4 15H16" />), own: S(<circle cx="10" cy="10" r="3.5" />),
};

/** The strip of parts. */
export function Strip({ tabs, open, pick, more }: { tabs: PartTab[]; open: string; pick: (id: string) => void; more?: ReactNode }) {
  if (tabs.length < 2 && !more) return null;
  return (
    <div className="lk-strip" role="tablist" aria-label="Its parts" data-testid="look-strip">
      {tabs.map((t) => <button key={t.id} role="tab" aria-selected={open === t.id} className={open === t.id ? 'on' : ''} onClick={() => pick(t.id)} data-testid={t.testId}>{SIGNS[t.id]}<span>{t.name}</span></button>)}{more}
    </div>
  );
}

/** What a change here goes to (D7005): this one, those chosen, the sets it belongs to, each with how many; last, the looks laid over many. */
function ChangeRow({ sub, part, d }: { sub: Subject; part: string; d: Designed | null }) {
  const s = useStore(), w = s.lookWorld!, id = sub.ids[0];
  const to: Array<{ v: string; name: string; go: () => void }> = [];
  const table: ManyTable = sub.kind === 'area' || sub.kind === 'line' || sub.kind === 'point' || (sub.kind === 'mixed' && !!w.get('feature', id)) ? 'feature' : 'entity';
  const kind = sub.kind === 'group' || !sub.ids.length ? null : thingKind(w, table, id);
  const choose = (ids: string[]) => s.set(choiceOf(ids.map((x) => ({ on: tableOf(w, x), id: x })), ids.includes(id) ? id : ids[0]));
  let now = 'this';
  if (sub.kind === 'group') {
    // (D7010) One with nothing its look is laid over: what is in it is chosen above, and changed itself.
    if (!sub.laid) return null;
    const members = groupMembers(w, id), alike = members.map((e) => thingKind(w, 'entity', e.id)), of = members.filter((_, i) => alike[i] === (alike.includes('country') ? 'country' : alike[0])).map((e) => e.id);
    to.push({ v: 'this', name: 'The group: laid over each in it', go: () => undefined });
    if (of.length > 1) to.push({ v: 'each', name: `Each of the ${of.length}${of.length < members.length && alike.includes('country') ? ' countries' : ''} in it, as its own`, go: () => choose(of) });
  } else if (kind && ['country', 'several', 'mixed', 'city', 'character', 'thing', 'area', 'line', 'point'].includes(sub.kind)) {
    const name = w.get(table, id)?.name || 'this one', many = sub.ids.length > 1, m: Many = { table, ids: sub.ids };
    const sets = setsOf(s, table, id, part, () => citiesInCountries(s)), set = many ? sets.find((x) => sameIds(x.ids, sub.ids)) : undefined;
    to.push({ v: 'this', name: many ? `Only ${name}` : 'Only this one', go: () => choose([id]) });
    if (many && !set) to.push({ v: 'chosen', name: `The ${sub.ids.length} chosen`, go: () => undefined });
    if (many) now = set ? set.v : 'chosen';
    for (const x of [...(sub.kind === 'mixed' ? kindSets(s, m) : []), ...sets]) to.push({ v: x.v, name: x.name, go: () => choose(x.ids) });
    // (The looks laid over many, each a look of its own.)
    const g = kind === 'country' ? w.get('entity_group', w.get('entity', id)?.group_id ?? '') : undefined, l = w.get('layer', table === 'feature' ? w.get('feature', id)!.layer_id : s.layerId);
    if (g) to.push({ v: 'group', name: `The look of the group ${g.name}, laid over each`, go: () => s.set({ selection: { kind: 'group', id: g.id }, multi: null }) });
    if (kind === 'city' || kind === 'person') to.push({ v: 'cities', name: `How ${kind === 'city' ? 'cities' : 'people'} are drawn that have no look of their own`, go: () => s.set({ selection: null, multi: null, designAll: kind === 'city' ? 'cities' : 'people' }) });
    else if (l && (table === 'feature' || (kind === 'country' && l.kind === 'partition'))) to.push({ v: 'layer', name: `The look of the layer ${l.name}, for those without their own`, go: () => s.set({ selection: { kind: 'layer', id: l.id }, multi: null }) });
  }
  // (D7006) The look worn in the part that is open, itself: not where the shot open is changed alone.
  const worn = d && !s.looksShot() ? wornNow(s.world!, d) : null, look = worn && !worn.differ ? worn.look : null, n = look ? wearersOf(s.world!, look.id).length : 0;
  if (look) {
    if (!to.length) to.push({ v: 'this', name: sub.kind === 'cities' ? 'All cities' : sub.kind === 'people' ? 'All people' : sub.kind === 'map' && d!.at[0].on !== 'layer' ? 'All names' : 'Only this layer', go: () => undefined });
    const at = to.findIndex((x) => x.v === 'group' || x.v === 'cities' || x.v === 'layer');
    to.splice(at < 0 ? to.length : at, 0, { v: 'look', name: n > 1 ? `The look itself: all ${n} that wear it` : 'The look itself', go: () => setItself(look.id) });
    if (staged(s)) now = 'look';
  }
  if (to.length < 2) return null;
  return (
    <label className="lk-row" title="What a change here goes to"><span className="lk-name">Change</span><span className="lk-field">
      <select value={now} onChange={(e) => { if (e.target.value !== 'look') setItself(null); to.find((t) => t.v === e.target.value)?.go(); }} data-testid="look-change">{to.map((t) => <option key={t.v} value={t.v}>{t.name}</option>)}</select>
    </span></label>
  );
}

/** The look it wears in the part that is open (D7006), another given, and in the dots: copy and paste, a new look of all its parts, the look worn. */
function LookRow({ sub, d, part }: { sub: Subject; d: Designed | null; part: string }) {
  const s = useStore(), w = s.lookWorld!, thing = lookThing(s), land = sub.table === 'entity';
  if (!d && !land && !sub.table && !thing) return null;
  const worn = d && wornNow(w, d), look = worn && !worn.differ ? worn.look : null, all = d ? partsOffered(w, d).some((p) => p.own) : false;
  const menu = (e: React.MouseEvent) => {
    const from = lookCopied(), items: MenuItem[] = [];
    if (land) {
      if (sub.kind === 'country') items.push({ label: 'Copy look', shortcut: keyWords('Ctrl+Alt+C'), testId: 'look-copy', run: () => { copyLook(sub.ids[0]); } });
      items.push({ label: from ? `Paste look of ${from}` : 'Paste look', shortcut: keyWords('Ctrl+Alt+V'), testId: 'look-paste', disabled: !from, why: from ? undefined : 'Copy a country\'s look first', run: () => { pasteLook(sub.ids); } });
      if (from) items.push({ heading: 'Paste only' }, ...LOOK_PARTS.map(([k, name]): MenuItem => ({ label: name, indent: true, testId: `look-paste-part-${k}`, run: () => { pasteLook(sub.ids, [k]); } })));
      items.push('divider');
    } else if (thing) {
      // (D7002) A city, a person, an area, a line, a point: its look copied, and one pasted.
      const how = pastes(thing.wearer), n = manyChosen(w)?.ids.length ?? 1;
      items.push({ label: n > 1 ? `Copy look of ${w.get(thing.where as 'entity', thing.ids[0])?.name}` : 'Copy look', shortcut: keyWords('Ctrl+Alt+C'), testId: 'thing-copy', run: () => { copyThing(); s.notify(); } },
        { label: how === 'effects' ? `Paste the effects of ${from}` : from ? `Paste look of ${from}` : 'Paste look', shortcut: keyWords('Ctrl+Alt+V'), testId: 'thing-paste', disabled: !how, why: from ? `Nothing in the look of ${from} works on it` : 'Copy a look first', run: () => { pasteThing(); } }, 'divider');
    }
    if (d && !staged(s)) items.push({ label: 'New look from all its parts…', testId: 'look-new-all', disabled: !all, why: 'It has nothing of its own yet', run: () => setMaking(true, true) });
    if (d && look && !s.looksShot()) items.push(staged(s) ? { label: 'Change only this one again', testId: 'look-not-itself', run: () => setItself(null) } : { label: 'Change the look itself', testId: 'look-itself', run: () => setItself(look.id) });
    if (d && look && worn!.changed && !staged(s)) items.push({ label: 'As the look again', testId: 'look-menu-again', run: () => againDesigned(d) }, ...(d.at.length === 1 && !s.looksShot() ? [{ label: 'Change the look to this', testId: 'look-menu-to-this', run: () => lookToDesigned(d) }] : []));
    if (look) items.push({ label: 'Its own page', testId: 'look-page', run: () => openLook(look.id) });
    openMenu(e, items);
  };
  const name = d ? PARTS[d.kind][d.part].name : '', prefix = d?.at[0].on === 'layer' ? 'layer' : d?.at[0].on === 'group' ? 'group' : d?.kind === 'country' && d.at[0].on === 'entity' ? 'country' : d && (d.at[0].on === 'names' || d.at[0].on === 'cities' || d.at[0].on === 'people') ? d.at[0].on : 'thing';
  const none = d?.at[0].on === 'entity' && d.kind === 'country' ? (d.part === 'name' ? 'As all names' : d.part === 'fill' ? 'None of its own' : 'As the layer\'s') : d?.at[0].on === 'entity' && d.kind === 'city' ? 'As all cities' : d?.at[0].on === 'entity' && d.part === 'name' ? 'As all people' : d?.at[0].on === 'feature' ? 'As its layer\'s' : 'None of its own';
  return (
    <div className="lk-row" title={d ? 'A look of yours, with a name, worn in this part' : undefined}><span className="lk-name">{d ? `${name === 'Ends and marks' ? 'Ends' : name} look` : 'Look'}</span><span className="lk-field">
      {d ? <LookSelect d={d} none={none} own={Object.keys(partOf(w, d.at[0], d.part) ?? {}).some((k) => k !== 'showName')} testId={`${prefix}-preset-use`} /> : <span className="muted">{part === 'border' ? 'one neighbour\'s border has none' : part === 'drawings' ? 'drawings have none' : 'different kinds of things'}</span>}
      <button type="button" className="small icon-only lk-dots lk-end" onClick={menu} title="Copy, paste, a new look" aria-label="Copy, paste, a new look" data-testid="look-menu"><Icon name="more" size={12} /></button>
    </span></div>
  );
}

/** (D7003) An event's changes: as the whole project's, or in a look of their own. */
const EventLookRow = ({ id }: { id: string }) => <label className="lk-row" title="How its changes look when they move, on the map and in every film"><span className="lk-name">Look</span><span className="lk-field"><ChangeLookSelect event={id} none="As the whole project's" testId="event-look" /></span></label>;

/** A member of a group with looks (D237): those looks are laid over its own; the way to them. */
export function GroupNote({ id }: { id: string }) {
  const s = useStore(), w = s.lookWorld!, own = w.get('entity', id)?.group_id;
  // (D7009: the nearest of the groups it is in that has looks.)
  const g = groupsOver(w, own).find((x) => !groupLooksPlain(groupStyle(x)));
  if (!g) return null;
  return <div className="lk-note" data-testid="looks-group-note" title="The group's effects are added to this one's own; a setting of its own wins.">
    <span className="muted">The look of its group is laid over it:</span> <button className="small link" onClick={() => s.set({ selection: { kind: 'group', id: g.id }, multi: null })} data-testid="looks-open-group">{g.name}</button></div>;
}

/** (D7009) A group's name, changed in its place. */
const GroupName = ({ id, name }: { id: string; name: string }) => <NameInPlace key={id} value={name} onRename={(n) => store.execute((w) => renameEntityGroup(w, id, n))} testId="looks-group-name" focusKey={useFocusRequest(useStore().focusName)} />;
/** (D7009) The user's own words on a group or a look, found by the Library's search. */
export function NoteBox({ value, save, testId }: { value: string; save: (v: string) => void; testId: string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return <div className="lk-words"><GrowText value={text} onChange={setText} onBlur={() => { if (text !== value) save(text); }} placeholder="Add a note…" testId={testId} /></div>;
}
/** A look's note (`below` in the head of its page). */
export const lookNoteBox = (l: { id: string; note?: string }): ReactNode => <NoteBox key={l.id} value={l.note ?? ''} save={(v) => store.execute((w) => setLookNote(w, l.id, v))} testId="look-note-box" />;
/** (D7009) A group's note, and all that is in it and in the groups in it: a press chooses those of a kind, or everything, to change together. */
function GroupIn({ id }: { id: string }) {
  const s = useStore(), w = s.world!, g = w.get('entity_group', id);
  if (!g) return null;
  const h = heldWithin(w, id), kinds = new Map<string, Thing[]>(), put = (k: string, t: Thing) => { const l = kinds.get(k); if (l) l.push(t); else kinds.set(k, [t]); };
  for (const x of h.entities) put(kindOfEntity(w.get('entity', x)?.type_id ?? ''), { on: 'entity', id: x });
  for (const x of h.features) put(w.get('layer', w.get('feature', x)?.layer_id ?? '')?.kind ?? 'other', { on: 'feature', id: x });
  const all = [...kinds.values()].flat(), list = KIND_NAMES.flatMap(([k, name]) => { const of = kinds.get(k); return of ? [{ name, of }] : []; });
  // (The first of them shown first, as where the first of several is pressed.)
  const chip = (name: string, of: Thing[], tip = of.length === 1 ? 'Choose it' : 'Choose them, to change together') => <button key={name} type="button" className="small" onClick={() => s.set(choiceOf(of, of[0].id))} title={tip} data-testid={`group-in-${name}`}>{name} <span className="muted">{of.length.toLocaleString('en')}</span></button>;
  return <>
    <NoteBox key={id} value={g.notes} save={(v) => s.execute((wd) => setGroupNote(wd, id, v))} testId="looks-group-note-box" />
    {all.length + h.strikes.length > 0 ? <div className="lk-row lk-in"><span className="lk-name">Choose</span><span className="lk-field" data-testid="looks-group-in">{list.length > 1 && chip('All', all, h.strikes.length ? 'Everything but the strikes, which are changed by themselves' : undefined)}{list.map((x) => chip(x.name, x.of))}
      {h.strikes.length > 0 && <button type="button" className="small" onClick={() => chooseStrikes(h.strikes[0], h.strikes)} title="Choose them, to change together" data-testid="group-in-Strikes">Strikes <span className="muted">{h.strikes.length}</span></button>}</span></div>
      : <p className="muted small-text">Nothing in it yet: drag things onto it in the Library, or right-click them.</p>}
  </>;
}

export function LookHead({ sub, tabs = partTabs(sub.kind), open, pick, d = null, more }: { sub: Subject; tabs?: PartTab[]; open: string; pick: (id: string) => void; /** (D7006) What is designed there, as what wears looks. */ d?: Designed | null; more?: ReactNode }) {
  const strike = sub.kind.startsWith('strike-');
  return (
    <div className="lk-headbox">
      <div className="lk-title">{sub.swatch}{sub.title ?? sub.named ?? <h3 title={sub.names ?? sub.name} data-testid={sub.names ? 'looks-multi-count' : 'looks-name'}>{sub.name}</h3>}{sub.names ? <button className="small icon-only lk-end" onClick={() => store.set({ selection: store.selection, multi: null })} title={keyWords('Back to the one (Escape)')} aria-label="Back to the one" data-testid="look-one"><Icon name="close" size={12} /></button> : sub.back ? <button className="small link lk-end" onClick={sub.back.go} data-testid="look-back"><Icon name="left" size={12} /> {sub.back.name}</button> : <span className="muted">{sub.word}</span>}</div>
      {sub.below}
      {strike && !sub.title && <><StrikesGoTo strike={sub.ids[0] ?? null} />{sub.ids[0] && <StrikeLookSelect strike={sub.ids[0]} />}</>}
      {!strike && !sub.title && <ChangeRow sub={sub} part={open} d={d} />}
      {strike ? null : sub.kind === 'event' ? tabs.length > 0 && <><ChangesGoTo event={sub.ids[0]} /><EventLookRow id={sub.ids[0]} /></> : sub.kind === 'changes' ? !sub.title && <ChangesGoTo event={null} /> : !sub.title && <LookRow sub={sub} d={d} part={open} />}
      {sub.note && <p className="muted small-text lk-note" data-testid="look-note">{sub.note}</p>}
      {sub.kind === 'country' && <GroupNote id={sub.ids[0]} />}
      <Strip tabs={tabs} open={open} pick={pick} more={more} />
    </div>
  );
}

/** What is chosen, for the head. */
export function subjectOf(w: World, kind: LookKind, ids: string[]): Subject | null {
  const s = store, id = ids[0];
  const dot = (color: string, round = false) => <span className={`swatch ${round ? 'round' : ''}`} style={{ background: color }} />;
  const e = w.get('entity', id);
  if (ids.length > 1 && kind !== 'event') {
    const table: ManyTable = e ? 'entity' : 'feature', names = ids.slice(0, 20).map((x) => w.get(tableOf(w, x), x)?.name || 'Unnamed').join(', ');
    return { kind, ids, ...(kind === 'several' ? { table: 'entity' as const } : {}), name: manyWords(kindsOf(w, { table, ids })), names: ids.length > 20 ? `${names} and ${ids.length - 20} more` : names, word: '', swatch: kind === 'several' ? <span className="look-chips">{ids.slice(0, 5).map((x) => <span key={x} className="swatch" style={{ background: w.get('entity', x)?.color }} />)}</span> : undefined };
  }
  if (e && (kind === 'country' || kind === 'city' || kind === 'character' || kind === 'thing')) return { kind, ids, ...(kind === 'country' ? { table: 'entity' as const } : {}), name: s.engine?.nameAt(id, s.time) ?? e.name, word: kind === 'country' ? (e.type_id === 'faction' ? 'faction' : 'country') : kind === 'city' ? 'city' : kind === 'character' ? 'person' : '', swatch: <FillSwatch entity={e} /> };
  if (kind === 'group') {
    const g = w.get('entity_group', id);
    if (!g) return null;
    const h = heldWithin(w, id), of = new Set(h.entities.map((x) => w.get('entity', x)?.type_id)), table = [...of].some((t) => t !== 'settlement' && t !== 'character') || isEmptyGroup(w, id) || !groupLooksPlain(groupStyle(g)) ? 'entity_group' as const : undefined;
    return { kind, ids, table, laid: !!table || of.has('character'), name: g.name, word: 'group', swatch: <ColourSquare key={id} color={g.color} onPick={(c) => s.execute((wd) => setEntityGroupColor(wd, id, c))} testId="looks-group-colour" />, named: <GroupName id={id} name={g.name} />, below: <GroupIn id={id} /> };
  }
  if (kind.startsWith('layer')) { const l = w.get('layer', id); return l ? { kind, ids, ...(kind === 'layer' && l.kind === 'partition' ? { table: 'layer' as const } : {}), name: l.name, word: 'layer' } : null; }
  if (kind === 'area' || kind === 'line' || kind === 'point') { const f = w.get('feature', id); return f ? { kind, ids, name: f.name || 'Unnamed', word: kind, swatch: undefined } : null; }
  if (kind === 'event') { const ev = w.get('event', id); return ev ? { kind, ids, ...(ids.length > 1 ? { name: `${ids.length} events`, names: ids.slice(0, 20).map((x) => w.get('event', x)?.name).join(', ') } : { name: ev.name }), word: 'event' } : null; }
  return null;
}
