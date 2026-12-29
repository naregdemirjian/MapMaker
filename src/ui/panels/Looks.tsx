// The Looks panel (S3 of the studios plan, D236): how the thing chosen is drawn, its fundamentals by kind: a country's
// colour, fill, look, borders and label; a person's marker; a city's showing; a group's looks, laid over its members'
// as an adjustment layer (D237); a layer's fill, look, borders and front lines; an area's, a line's or a point's look;
// an event's changes as they animate. The one place looks are set: Properties says what a thing is. "Design" (a button
// in Properties, and Ctrl+D) brings it to the front.
import { Icon, signed } from '../components/Icon.tsx';
import { keyWords } from '../keys.ts';
import { ofEvents } from '../shell/studios.ts';
import { useStore, store } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { parseJSON } from '../../temporal-engine/engine.ts';
import { restyleOf, restyled, withoutRestyle, tracksOf, keysRow, withoutRowKeys, type RestyleTable } from '../../presentation/shot-looks.ts';
import { KeyThing } from '../components/Keyed.tsx';
import type { ShotSettings } from '../../presentation/sequence.ts';
import { CharacterIconSection } from '../components/CharacterIcons.tsx';
import { Check } from '../components/LookFields.tsx';
import { FillPart } from './look/CountryParts.tsx';
import { CityPart, EntityColour } from './look/ThingParts.tsx';
import { lookPanel } from './look/LookPanel.tsx';
import { GroupNote } from './look/Head.tsx';
import { editLook, manyChosen } from '../look-edit.ts';
import { kindsOf, manyWords } from '../look-carry.ts';
import { ManyThings } from '../components/Many.tsx';
import { lookKindOf } from '../looks-parts.ts';
import { marksAway } from '../look-marks.ts';
import { Help } from '../components/Help.tsx';
import { visiblePanels } from '../shell/dock.ts';
import { undated } from '../../world-model/schema.ts';
import { fromJSONValue, compare, fromStore } from '../../core-time/index.ts';

/** In a panel's heading: its looks, in the Looks panel (brought to the front; Ctrl+D). */
export function DesignButton() {
  const s = useStore();
  // (D538, history-82) Not while the Looks panel is in view beside it (it would seem to do nothing); in Map Studio,
  // where it goes to the Looks page, it says so.
  const page = s.pageNow();
  if (page !== 'map' && s.mode === 'world' && visiblePanels(s.dockNow()).includes('looks')) return null;
  return <button className="small design-button" onClick={() => store.design()} title={keyWords('How it is drawn: in the Looks panel (Ctrl+D)')} data-testid="open-looks">{signed(page === 'map' ? 'Looks ↗' : 'Looks…')}</button>;
}

/** (D533, looks-82, -74, -121) Nothing chosen: one short line, said here only. */
function Hint() {
  // (present-46, D527) On the Shots page, what can be chosen there: a country on the preview.
  const s = useStore();
  const shots = s.pageNow() === 'shots';
  // (D537, history-16) The long words behind a small ? once the map has a country.
  // (flatcity-76, D584) A city's words on a flat or city map.
  const plane = s.world?.get('map_space', s.spaceId)?.kind === 'plane';
  const words = plane ? 'Choose a district, a road, a house or a layer.' : 'Choose a country, city, person, group, layer, area, line, point or event.';
  const any = !!s.world?.all('entity').some((e) => e.type_id === 'polity' || e.type_id === 'faction');
  return <div className="panel"><p className="muted" data-testid="looks-hint">{shots ? 'Click a country on the preview to change how it looks in the shots.' : <>Choose something on the map or in the lists to design it.{any && <> <Help label="What the Looks panel is">{words}</Help></>}</>}</p></div>;
}

/** (D533, looks-18) Outside the Looks page: the way to the whole of it. */
function StudioLink() {
  const s = useStore();
  if (s.pageNow() === 'looks') return null;
  return <div className="looks-studio-link"><button className="small link" onClick={() => s.jumpTo('looks')} title="Every setting of its looks, its effects and drawings, in the Looks studio" data-testid="looks-open-studio">Open in the Looks studio <Icon name="open" size={12} /></button></div>;
}

// ---- History and the Timeline: the quick looks

/** (D533, looks-18) On History and the Timeline, beside Properties: the colour, the fill, the name shown; the rest in the Looks studio. */
function QuickLooks() {
  const s = useStore();
  const w = s.lookWorld!, sel = s.selection;
  if (sel?.kind === 'entity') {
    // (D7005) Several together, as in the Looks studio: a change made goes to all of them.
    const many = manyChosen(w), kinds = many ? kindsOf(w, many) : [];
    const kind = new Set(kinds).size > 1 ? 'mixed' : lookKindOf(w, sel, many?.ids.length);
    if (!kind) return <Hint />;
    const t = { table: 'entity' as const, ids: [sel.id] };
    return <KeyThing table="entity" id={sel.id}><ManyThings many={many}><div className="panel" data-testid={many ? 'looks-multi' : 'looks-entity'}>
      {many && <h3 data-testid="looks-multi-count">{manyWords(kinds)}</h3>}
      {kind === 'country' && <GroupNote id={sel.id} />}
      {kind === 'country' || kind === 'several' ? <><FillPart t={t} /><QuickLabel ids={t.ids} /></>
        : kind === 'city' ? <CityPart id={sel.id} part="dot" /> : <><EntityColour id={sel.id} />{kind === 'character' && <CharacterIconSection id={sel.id} />}</>}
    </div></ManyThings></KeyThing>;
  }
  if (sel?.kind === 'group' && w.get('entity_group', sel.id)) return <div className="panel" data-testid="looks-group"><FillPart t={{ table: 'entity_group', ids: [sel.id] }} /></div>;
  if (sel?.kind === 'layer' || sel?.kind === 'feature' || sel?.kind === 'event' || sel?.kind === 'star' || sel?.kind === 'ground' || sel?.kind === 'flat' || sel?.kind === 'river') return null;
  return <Hint />;
}

/** Whether its name shows on the map. */
function QuickLabel({ ids }: { ids: string[] }) {
  const s = useStore();
  const shown = ids.some((id) => !cmd.entityStyle(s.lookWorld!.get('entity', id)).label?.hidden);
  return <Check label="Name" words="Shown on the map" on={shown} onChange={(on) => editLook((wd) => cmd.setLabelsWith(wd, ids, { hidden: on ? undefined : true } as Parameters<typeof cmd.setLabelsWith>[2], on ? 'Shown' : 'Hidden'))} testId="label-shown" />;
}

/** What is chosen, as a row a shot can have looks of its own for (D239). */
function restyleTarget(sel: ReturnType<typeof useStore>['selection']): { table: RestyleTable; id: string } | null {
  if (sel?.kind === 'entity') return { table: 'entity', id: sel.id };
  if (sel?.kind === 'group') return { table: 'entity_group', id: sel.id };
  if (sel?.kind === 'layer') return { table: 'layer', id: sel.id };
  if (sel?.kind === 'feature') return { table: 'feature', id: sel.id };
  return null;
}

/**
 * In Presentation with a shot open (D239): where a change of looks goes, everywhere (the project) or to this shot
 * only; and, when the shot has looks of its own for the thing chosen, the way back to everywhere's.
 */
function ScopeSwitch() {
  const s = useStore();
  if (s.mode !== 'present' || !s.shotId || !s.world) return null;
  const row = s.world.get('sequence', s.shotId);
  const settings = row ? parseJSON<ShotSettings | null>(row.settings, null) : null;
  if (!row || !settings) return null;
  const restyle = restyleOf(settings.restyle), tracks = tracksOf(settings.keys);
  const target = restyleTarget(s.selection);
  // (D7005) Several chosen together: said, and taken back, for all of them.
  const ids = target ? manyChosen()?.ids ?? [target.id] : [];
  const keyed = target ? tracks.filter((t) => t.table === target.table && ids.includes(t.id)).length : 0;
  const own = !!target && ids.some((id) => restyled(restyle, target.table, id) || keysRow(tracks, target.table, id));
  return (
    // (present-28, D527) Tinted while changes go everywhere, so a change meant for one shot is not made to all by mistake.
    <div className={`looks-scope ${s.looksScope === 'everywhere' ? 'everywhere' : ''}`} data-testid="looks-scope">
      <span className="muted">Changes go</span>
      <span className="seg">
        <button className={`small ${s.looksScope === 'everywhere' ? 'on' : ''}`} onClick={() => s.set({ looksScope: 'everywhere' })} title="To the project: every shot, and the map worked on" data-testid="looks-scope-everywhere">Everywhere</button>
        <button className={`small ${s.looksScope === 'shot' ? 'on' : ''}`} onClick={() => s.set({ looksScope: 'shot' })} title={`To the shot "${row.name}" alone, kept with it`} data-testid="looks-scope-shot">This shot only</button>
      </span>
      {own && target && (
        <p className="muted small-text" data-testid="looks-shot-own">
          This shot has looks of its own for {ids.length > 1 ? 'them' : 'it'}{keyed ? ` (${keyed === 1 ? 'one setting animated: its keys' : `${keyed} settings animated: their keys`} in the shot's timeline)` : ''}{s.looksScope === 'everywhere' ? ', drawn in it over these' : ''}.{' '}
          <button className="small link" onClick={() => s.execute((w) => ({ ...cmd.updateSequence(w, row.id, { settings: { ...settings, restyle: withoutRestyle(restyle, target.table, ids), keys: withoutRowKeys(tracks, target.table, ids) } }), label: 'Back to the looks of everywhere' }))} data-testid="looks-shot-clear">Back to everywhere's</button>
        </p>
      )}
    </div>
  );
}

/** (D533, scale-28) In a shot, an event chosen elsewhere that the shot does not reach: said, and left chosen for the other pages. */
function NotInShot() {
  const s = useStore();
  if (s.mode !== 'present' || !s.shotId || s.selection?.kind !== 'event' || !s.world) return null;
  const row = s.world.get('sequence', s.shotId), ev = s.world.get('event', s.selection.id);
  const settings = row ? parseJSON<ShotSettings | null>(row.settings, null) : null;
  if (!settings || !ev || !settings.time.length) return null;
  const ts = settings.time.map((k) => fromJSONValue(k.at)).filter((t) => Number.isFinite(t.day));
  if (!ts.length) return null;
  const lo = ts.reduce((a, b) => (compare(a, b) <= 0 ? a : b)), hi = ts.reduce((a, b) => (compare(a, b) >= 0 ? a : b));
  const start = fromStore(ev.start_day, ev.start_ms), end = ev.end_day !== null ? fromStore(ev.end_day, ev.end_ms ?? 0) : start;
  if (compare(end, lo) >= 0 && compare(start, hi) <= 0) return null;
  return <p className="muted small-text" data-testid="looks-not-in-shot">“{ev.name}” is not in this shot ({undated(ev) ? 'it has no date yet' : 'its dates lie outside it'}); it stays chosen for the other pages.</p>;
}

/** The Looks panel: the looks of the thing chosen, one part at a time (panels/look/); on History, the Timeline and beside a chart the quick ones. */
export function LooksPanel() {
  const s = useStore();
  const page = s.pageNow(), quick = page === 'history' || ofEvents(page), sel = s.selection;
  // (What has no quick looks of its own shows its parts there too.)
  const parts = !quick || (sel && sel.kind !== 'entity' && sel.kind !== 'group') ? lookPanel(s) : null;
  return (
    <div className="looks-panel" data-testid="looks-panel" data-drop="looks" onPointerEnter={() => marksAway(true)} onPointerDownCapture={() => marksAway(true)} onPointerLeave={() => marksAway(false)}>
      <StudioLink />
      <ScopeSwitch />
      {/* (D533, looks-50) In Shots with no shot open: where changes go. */}
      {page === 'shots' && !s.shotId && <p className="muted small-text looks-scope-note" data-testid="looks-scope-project">Changes here go to the whole project (open a shot to change it alone).</p>}
      <NotInShot />
      {parts ?? (quick ? <QuickLooks /> : <Hint />)}
    </div>
  );
}
