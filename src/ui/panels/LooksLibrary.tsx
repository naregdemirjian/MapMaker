// The Library (D7004, D7009), the first of the lists at the left on the Looks page: the whole map's looks by their
// parts, and everything of the project, by the user's own groups, by kind or by the looks it wears, each with a small
// picture of itself. A press opens a thing, a look or a group at the right, with Ctrl several are chosen; what is dragged
// onto a group goes into it, a look dragged onto a thing is given to it. Only the rows seen are drawn.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { useStore, store, type MenuItem } from '../store.ts';
import { entityMenu, featureMenu, groupMenu, openMenu } from '../components/ContextMenu.tsx';
import { ChangePicture } from '../components/ChangePicture.tsx';
import { FillSwatch } from '../components/CountryFill.tsx';
import { Fold, Icon } from '../components/Icon.tsx';
import { SIGNS } from './look/Head.tsx';
import { openWhole, wholeParts } from './look/LookPanel.tsx';
import { startEffectDrag, startLookDrag } from '../effect-drag.ts';
import { startThingsDrag } from '../library-drag.ts';
import { askNewGroup, groupThings, groupingItems } from '../group-things.ts';
import { chosenLookMenu } from '../looks-stage.ts';
import { showOnMap } from '../go-there.ts';
import { choiceOf } from '../choose-things.ts';
import { ownChangeItem, ownStrikeItem } from '../../render-engine/effects-catalogue.ts';
import { lookNamed, wearersOf, type NamedLook } from '../../domain/looks-store.ts';
import type { ChangeLook } from '../../presentation/change-look.ts';
import { isPartLook, pictured, wearing, wornWords, type LookedKind, type PartLook } from '../../domain/part-looks.ts';
import { lookedEntity } from '../../domain/group-looks.ts';
import { heldWithin } from '../../domain/groups.ts';
import type { GroupThing } from '../../domain/group-commands.ts';
import { LookPicture } from '../components/LookPicture.tsx';
import { lookMenu, openLook } from '../change-stage.ts';
import { chooseStrikes, strikeShown, strikesChosen, wornStrikes } from '../strike-stage.ts';
import { isStrikeLook, type StrikeLook } from '../../domain/strike-look-commands.ts';
import { StrikePicture } from './look/StrikeParts.tsx';
import { librarySig, librarySource, strikeWorn } from '../library-source.ts';
import { ROW, libraryRows, seen, wornBy, type LibraryLook, type LibraryOrder, type LibraryRow, type LibraryThing } from '../library-rows.ts';

const HERE = ['name', 'cities', 'people', 'border', 'changes', 'strikes'];
const WHOLE_OPENS: Record<string, string> = { name: 'labels', cities: 'cities', people: 'people', border: 'borders', changes: 'changes', strikes: 'strikes' };
const ORDERS: Array<[LibraryOrder, string, string]> = [['groups', 'Groups', 'By your own groups'], ['kinds', 'Kinds', 'By what they are'], ['looks', 'Looks', 'By the looks they wear']];
const keyOf = (t: GroupThing) => `${t.on}:${t.id}`;

/** Who wears a look, in words; `short`: for the narrow list. */
export function wornSaid(look: LibraryLook, short: boolean): string {
  const w = store.world!, at = wearersOf(w, look.id);
  if (look.kind === 'change') return wornBy(at, 'change', 'changes', short);
  if (look.kind === 'strike') return wornStrikes(w, look.id, short);
  const n = at.length, l = lookNamed(w, look.id);
  return !n || !l ? 'not used' : short && n === at.filter((a) => a.on === 'entity' || a.on === 'feature').length ? String(n) : wornWords(w, l);
}
/** A look's small picture. */
export function PictureOfLook({ id }: { id: string }) {
  const l = lookNamed(store.world!, id);
  return !l ? null : isPartLook(l) ? <LookPicture kind={l.kind as LookedKind} look={l.value as PartLook} /> : isStrikeLook(l) ? <StrikePicture look={l.value as StrikeLook} row /> : <ChangePicture look={(l as NamedLook<ChangeLook>).value} />;
}
/** Starts carrying a look: onto what is to wear it, or onto a group. */
export function carryLook(id: string, e: PointerEvent<HTMLElement>): void {
  const l = lookNamed(store.world!, id);
  if (!l) return;
  if (isPartLook(l)) startLookDrag(l, e); else startEffectDrag(isStrikeLook(l) ? ownStrikeItem(l) : ownChangeItem(l as NamedLook<ChangeLook>), e);
}
/** A thing as it is drawn on the map, small. */
function PictureOf({ t }: { t: LibraryThing }) {
  const w = store.world!;
  if (t.on === 'disaster') return <StrikePicture look={strikeShown(w, { strike: t.id }).look} row />;
  const e = t.on === 'entity' ? w.get('entity', t.id) : undefined, drawn = e && lookedEntity(w, e);
  if (t.kind === 'other') return drawn ? <FillSwatch entity={drawn} /> : null;
  return <LookPicture kind={t.kind as LookedKind} look={pictured(w, { on: t.on, id: t.id }, drawn?.color)} thing />;
}

/** How many of these can be chosen together: strikes only where there is nothing else. */
const canChoose = (things: LibraryThing[] | undefined): number => things?.filter((t) => t.on !== 'disaster').length || things?.length || 0;

export function LooksLibrary() {
  const s = useStore(), w = s.world, box = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState(''), [view, setView] = useState({ top: 0, height: 600 });
  // Looks, strikes and groups marked with Ctrl beside what is chosen, to be carried together: known to the list alone.
  const [marks, setMarks] = useState<GroupThing[]>([]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const look = () => setView((v) => (v.top === el.scrollTop && v.height === el.clientHeight ? v : { top: el.scrollTop, height: el.clientHeight })), size = new ResizeObserver(look);
    size.observe(el); el.addEventListener('scroll', look, { passive: true });
    return () => { size.disconnect(); el.removeEventListener('scroll', look); };
  }, []);
  const at = s.designAll?.startsWith('look:') ? s.designAll.slice(5) : null, grouped = !!w && w.rows('entity_group').length > 0;
  const by: LibraryOrder = s.libraryBy && (s.libraryBy !== 'groups' || grouped) ? s.libraryBy : grouped ? 'groups' : 'kinds';
  const parts = w ? wholeParts(s).filter((t) => HERE.includes(t.id)).map((t) => ({ id: t.id, name: t.name, note: '' })) : [], partSig = parts.map((p) => p.id).join(), sig = w ? librarySig(s) : '';
  const { rows, found } = useMemo(() => (w ? libraryRows(librarySource(store, parts), by, search, (key, first) => store.collapsed.includes(key) !== first) : { rows: [], found: [] }), [sig, partSig, by, search, s.collapsed]); // eslint-disable-line react-hooks/exhaustive-deps
  const sel = s.selection, strikes = sel?.kind === 'disaster' ? strikesChosen(sel.id).map((th) => th.id) : [];
  const chosen = useMemo(() => new Set([...s.chosen('entity'), ...s.chosen('feature'), ...strikes, ...(sel?.kind === 'group' ? [sel.id] : []), ...(at ? [at] : []), ...marks.map((m) => m.id)]), [sel, s.multi, s.also, at, marks, strikes.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  // (What was opened from elsewhere, just made or renamed is brought into view.)
  const shown = at ?? (sel && 'id' in sel ? String(sel.id) : null), index = shown ? rows.findIndex((r) => r.id === shown) : -1;
  useEffect(() => { const el = box.current; if (el && index >= 0 && (index * ROW < el.scrollTop || (index + 1) * ROW > el.scrollTop + el.clientHeight)) el.scrollTop = Math.max(0, (index - 3) * ROW); }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps
  const [from, to] = seen(rows.length, view.top, view.height);

  /** What a row taken hold of takes with it: everything chosen and marked, where it is one of them. */
  const carried = (t: GroupThing): GroupThing[] => {
    const all = [...(store.selection?.kind === 'group' ? [] : groupThings()), ...marks], open = at ? [{ on: 'look', id: at } as const] : [];
    const list = [...new Map([...all, ...(marks.length ? [] : open), ...(store.selection?.kind === 'group' ? groupThings() : [])].map((x) => [keyOf(x), x])).values()];
    return list.some((x) => keyOf(x) === keyOf(t)) ? list : [t];
  };
  const toggleMark = (t: GroupThing) => setMarks((m) => {
    const rest = m.filter((x) => keyOf(x) !== keyOf(t)), had = rest.length < m.length;
    // (The look or the group open is the first of them.)
    const first: GroupThing[] = m.length || had ? [] : at && at !== t.id ? [{ on: 'look', id: at }] : store.selection?.kind === 'group' && store.selection.id !== t.id ? [{ on: 'group', id: store.selection.id }] : [];
    return had ? rest : [...first, ...m, t];
  });
  const order = useRef<LibraryRow[]>([]);
  order.current = rows;
  const pressThing = (t: LibraryThing, e: MouseEvent | KeyboardEvent) => {
    const many = e.ctrlKey || e.metaKey;
    if (!many) setMarks([]);
    if (t.on === 'disaster') {
      const now = store.selection?.kind === 'disaster' ? strikesChosen(store.selection.id).map((th) => th.id) : null;
      if (many && now) { const next = now.includes(t.id) ? now.filter((x) => x !== t.id) : [t.id, ...now]; if (next.length) chooseStrikes(next[0], next); } else if (many) toggleMark({ on: 'disaster', id: t.id }); else chooseStrikes(t.id, [t.id]);
      return;
    }
    store.pick(t.on, t.id, e, [...new Set(order.current.flatMap((r) => (r.row === 'thing' && r.thing.on === t.on ? [r.id] : [])))]);
  };
  const several = (n: number) => `${n} chosen`;
  /** (D7010) What a new group made by the button is made of: what is chosen and marked (a group open is not put in it). */
  const toGroup = (): GroupThing[] => [...new Map([...(store.selection?.kind === 'group' ? [] : groupThings()), ...marks].map((t) => [keyOf(t), t])).values()];
  /** (D7010) Everything under a heading, or found, chosen at once: strikes only where there is nothing else. */
  const chooseAll = (things: LibraryThing[]) => {
    const list = things.filter((t) => t.on !== 'disaster').map((t) => ({ on: t.on as 'entity' | 'feature', id: t.id })), only = things.map((t) => t.id);
    setMarks([]);
    if (list.length) store.set(choiceOf(list)); else if (only.length) chooseStrikes(only[0], only);
  };
  const menuOf = (r: LibraryRow, e: MouseEvent) => {
    if (r.row === 'head') { const n = canChoose(r.all); if (n > 1) openMenu(e, [{ label: `Choose all ${n.toLocaleString('en')}`, testId: 'menu-choose-all', run: () => chooseAll(r.all!) }], r.name); return; }
    const wd = store.world!, t: GroupThing | null = r.row === 'thing' ? { on: r.thing.on, id: r.id } : r.row === 'look' ? { on: 'look', id: r.id } : r.row === 'group' ? { on: 'group', id: r.id } : null;
    if (!t) return;
    const all = carried(t);
    if (all.length > 1 && !all.every((x) => x.on === 'entity')) {
      const plain = all.every((x) => x.on === 'entity' || x.on === 'feature');
      openMenu(e, plain ? chosenLookMenu() : groupingItems(all), several(all.length));
      return;
    }
    if (all.length === 1 && marks.length) setMarks([]);
    let items: MenuItem[] = [];
    if (r.row === 'look') items = [...lookMenu(r.id).slice(0, -2), ...groupingItems(all), 'divider', ...lookMenu(r.id).slice(-1)];
    else if (r.row === 'group') items = groupMenu(wd, r.id, heldWithin(wd, r.id).entities);
    else if (r.row === 'thing') {
      if (all.length === 1 && !chosen.has(r.id)) pressThing(r.thing, { ctrlKey: false, metaKey: false, shiftKey: false } as MouseEvent);
      items = t.on === 'entity' ? entityMenu(wd, all.map((x) => x.id)) : t.on === 'feature' ? featureMenu(wd, [r.id]) : [{ label: 'Show on the map', testId: 'menu-show-on-map', run: () => chooseStrikes(r.id, [r.id]) }, ...groupingItems(all)];
    }
    openMenu(e, items, all.length === 1 ? r.name : several(all.length));
  };
  const press = (r: LibraryRow, e: MouseEvent | KeyboardEvent) => {
    const many = e.ctrlKey || e.metaKey;
    if (r.row === 'head') { if (r.fold) store.toggleCollapsed(r.fold); return; }
    if (r.row === 'thing') { pressThing(r.thing, e); return; }
    if (many && (r.row === 'look' || r.row === 'group')) { toggleMark({ on: r.row, id: r.id }); return; }
    setMarks([]);
    if (r.row === 'look') openLook(r.id);
    else if (r.row === 'group') { if (!store.inHand?.('group', r.id)) store.set({ selection: { kind: 'group', id: r.id }, multi: null, designAll: null }); }
    else if (r.row === 'whole') { store.set({ selection: null, multi: null }); openWhole(r.id); store.openPanel('looks'); }
  };
  const can = canChoose(found);

  const drawn = useMemo(() => {
    const wd = store.world;
    if (!wd) return null;
    return rows.slice(from, to).map((r, i): ReactNode => {
      const top = (from + i) * ROW, depth = 'depth' in r ? r.depth : 0, style = { top, paddingLeft: 8 + depth * 14 }, fold = 'fold' in r ? r.fold : undefined, folds = !!fold;
      if (r.row === 'words') return <div key={r.id} className="library-row muted" style={{ top }}>{r.name}</div>;
      const twisty = folds ? <span className="twisty" title={(r as { open: boolean }).open ? 'Fold it away' : 'Show what is in it'} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); store.toggleCollapsed(fold!); }} data-testid={`library-fold-${r.name}`}><Fold open={(r as { open: boolean }).open} /></span> : <span className="twisty blank" aria-hidden="true" />;
      const keys = { role: 'button', tabIndex: 0, onClick: (e: MouseEvent) => press(r, e), onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(r, e); } } };
      // (D7010) What is chosen and folded away in here: said by a tint.
      const holds = (r.row === 'group' ? r.away : r.row === 'head' && !r.open ? r.all : undefined)?.some((t) => chosen.has(t.id)) ? ' holds' : '';
      if (r.row === 'head') return <div key={`h-${r.id}`} {...(r.fold ? keys : {})} className={`library-row head${r.fold ? ' press' : ''}${r.depth ? ' under' : ''}${holds}`} style={style} data-drop={r.drop} data-into={r.into} aria-expanded={r.fold ? r.open : undefined} onContextMenu={(e) => menuOf(r, e)} data-testid={`library-head-${r.id}`}>{twisty}<span className="row-name">{r.name}</span>
        {canChoose(r.all) > 1 && <button className="link choose-all" title={`Choose all ${canChoose(r.all).toLocaleString('en')} at once`} onClick={(e) => { e.stopPropagation(); chooseAll(r.all!); }} onKeyDown={(e) => e.stopPropagation()} data-testid={`library-all-${r.id}`}>Choose all</button>}
        {r.count !== undefined && <span className="muted">{r.count.toLocaleString('en')}</span>}</div>;
      if (r.row === 'whole') return <div key={r.id} {...keys} className={`library-row press${!store.selection && store.designAll === WHOLE_OPENS[r.id] ? ' on' : ''}`} style={style} title={r.name} data-testid={`library-${r.id}`}>{twisty}<span className="part-sign">{SIGNS[r.id]}</span><span className="row-name">{r.name}</span></div>;
      const on = chosen.has(r.id) ? ' on' : '', menu = (e: MouseEvent) => menuOf(r, e);
      if (r.row === 'group') {
        const g = wd.get('entity_group', r.id);
        return <div key={r.id} {...keys} className={`library-row press group${on || holds}`} style={style} title={r.note || r.name} data-drop={`group:${r.id}`} data-opens={folds && !r.open ? fold : undefined} data-plays="" onPointerDown={(e) => startThingsDrag(carried({ on: 'group', id: r.id }), e)} onContextMenu={menu} data-testid={`library-group-${r.name}`}>{twisty}<span className="swatch" style={{ background: g?.color }} /><span className="row-name">{r.name}</span><span className="muted">{r.count.toLocaleString('en')}</span></div>;
      }
      if (r.row === 'look') {
        const full = wornSaid(r.look, false), onto = r.look.kind === 'change' ? 'an event' : r.look.kind === 'strike' ? 'a nuclear strike' : 'what is to wear it';
        return <div key={r.id} {...keys} className={`library-row press${on}`} style={style} data-plays="" data-drop={r.into === undefined ? undefined : `group:${r.into}`} title={`${r.name}: ${full}.${r.look.note ? ` “${r.look.note}”` : ''} Press to change it, or drag it onto ${onto} or a group`}
          onPointerDown={(e) => { const all = carried({ on: 'look', id: r.id }); if (all.length > 1) startThingsDrag(all, e); else carryLook(r.id, e); }} onContextMenu={menu} data-testid={`library-look-${r.name}`}>{twisty}<span className="part-pic" aria-hidden="true"><PictureOfLook id={r.id} /></span><span className="row-name">{r.name}</span><span className="muted">{said(r.name, r.look.note) ?? wornSaid(r.look, true)}</span></div>;
      }
      const t = r.thing, { looks, byHand } = t.on === 'disaster' ? strikeWorn(wd, t.id) : wearing(wd, { on: t.on, id: t.id }), names = looks.filter((l) => l !== r.under).map((l) => lookNamed(wd, l)?.name).filter(Boolean), space = t.on === 'feature' ? wd.get('layer', wd.get('feature', t.id)?.layer_id ?? '')?.space_id : undefined, away = !!space && space !== store.spaceId;
      return (
        <div key={`${top}-${r.id}`} {...keys} className={`library-row press thing${on}${away ? ' away' : ''}`} style={style} data-plays="" data-drop={t.on === 'disaster' ? undefined : `${t.on}:${t.id}`} data-into={r.into} title={[r.name + (names.length ? `: ${names.join(', ')}${byHand ? ', and something set by hand' : ''}` : ''), t.note, away ? `On the map ${wd.get('map_space', space!)?.name}` : ''].filter(Boolean).join('\n')}
          onDoubleClick={() => { if (t.on !== 'disaster') showOnMap(t.on, t.id); }} onPointerDown={(e) => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey) startThingsDrag(carried({ on: t.on, id: t.id }), e); }} onContextMenu={menu} data-testid={`library-thing-${r.name}`}>
          {twisty}<span className="part-pic" aria-hidden="true"><PictureOf t={t} /></span><span className="row-name">{r.name}</span>
          {said(r.name, t.note, ...(t.also ?? [])) ? <span className="muted">{said(r.name, t.note, ...(t.also ?? []))}</span> : t.on === 'disaster' && t.also?.length ? <span className="muted">{t.also[0]}</span> : names.length ? <span className="muted">{names[0]}{names.length > 1 ? ` +${names.length - 1}` : ''}</span> : byHand ? <span className="by-hand" title="Something of its looks is set by hand" /> : null}
        </div>
      );
    });
  }, [rows, from, to, chosen, marks, search, s.designAll, s.selection, sig]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Found by its note or a name it had: those words, not what it wears. */
  function said(name: string, ...others: Array<string | undefined>): string | undefined {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return words.length && !words.every((x) => name.toLowerCase().includes(x)) ? others.find((o) => o && words.some((x) => o.toLowerCase().includes(x))) : undefined;
  }
  if (!w) return null;
  return (
    <div className="library" data-testid="library">
      <div className="list-filter"><input type="search" value={search} placeholder="Find anything" aria-label="Find anything" onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape' && search) { e.stopPropagation(); setSearch(''); } }} data-testid="library-search" />
        {can > 1 && <button className="small" onClick={() => chooseAll(found)} title="Every thing found" data-testid="library-choose-all">Choose all {can.toLocaleString('en')}</button>}</div>
      {!search.trim() && <div className="library-by"><span className="seg" role="group" aria-label="The order of the Library">{ORDERS.filter(([id]) => id !== 'groups' || grouped).map(([id, name, tip]) => <button key={id} className={`small ${by === id ? 'on' : ''}`} aria-pressed={by === id} title={tip} onClick={() => { store.set({ libraryBy: id }); if (box.current) box.current.scrollTop = 0; }} data-testid={`library-by-${id}`}>{name}</button>)}</span>
        <button className="small library-new" title={(() => { const n = toGroup().length; return n ? `A new group from ${n === 1 ? 'what is' : `the ${n}`} chosen` : 'A new group, to drag things into'; })()} onClick={() => void askNewGroup(toGroup()).then((id) => { if (id) { setMarks([]); store.set({ libraryBy: 'groups' }); } })} data-testid="library-new-group"><Icon name="plus" size={12} /> Group</button></div>}
      <div className="library-rows" ref={box} data-testid="library-rows"><div style={{ height: rows.length * ROW }}>{drawn}</div></div>
    </div>
  );
}
