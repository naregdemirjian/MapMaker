// The Looks panel, one part at a time (D7001): the head (what is designed, what a change goes to, its look, its parts)
// and under it the part that is open, and nothing else. Which part is open is kept from one thing to the next.
import { useStore, store } from '../../store.ts';
import { seenWorld } from '../../look-itself.ts';
import { flatOf } from '../../../domain/flat.ts';
import { ownSystemOn } from '../../../domain/own-system.ts';
import { isSpaceMap, spaceSettingsOf, terrainSourceOf } from '../../../world-model/world-settings.ts';
import { KeyThing } from '../../components/Keyed.tsx';
import { FeatureLookSection } from '../../components/Features.tsx';
import { CharacterIconSection } from '../../components/CharacterIcons.tsx';
import { FlatThingLooks } from '../../components/FlatBuild.tsx';
import { FlatThingKindLooks } from '../../components/FlatKinds.tsx';
import { LookChooser } from '../../components/FlatLooks.tsx';
import { RiverLooks } from '../../components/RiverPanel.tsx';
import { AllLabelsSection, AllPeopleMarkers, CityStyleEditor } from '../../components/LabelStyles.tsx';
import { SkyLookDialog } from '../../components/SkyLook.tsx';
import { More } from '../../components/LookFields.tsx';
import { CitiesShownSection } from '../../components/Cities.tsx';
import { ShowDialog } from '../../components/ShowDialog.tsx';
import { drawingNow } from '../DrawingLooks.tsx';
import { lookKindOf, partOpen, partTabs, sharedTabs, type LookKind, type PartTab } from '../../looks-parts.ts';
import { BorderPart, EffectsPart, FillPart, NamePart } from './CountryParts.tsx';
import { BodyPart, CityPart, DrawingsPart, EntityColour, FeatureLayerPart, FieldLayerPart, LayerPart, RoutePart } from './ThingParts.tsx';
import { ThingEffects } from './ThingEffects.tsx';
import { ChangePart } from './ChangeParts.tsx';
import { LookTitle, WhereUsed } from './OwnLooks.tsx';
import { lookNamed, wearersOf, type NamedLook } from '../../../domain/looks-store.ts';
import { PARTS, isPartLook, type LookedKind, type PartLook } from '../../../domain/part-looks.ts';
import { designedOf, pagePart, setHeld, staged } from '../../look-itself.ts';
import { DesignedHere, WornFoot, Yours } from './Yours.tsx';
import { openMenu } from '../../components/ContextMenu.tsx';
import { Icon } from '../../components/Icon.tsx';
import type { AppStore } from '../../store.ts';
import { manyChosen, setting } from '../../look-edit.ts';
import { kindsOf, partPaths, sharedPaths, thingKind } from '../../look-carry.ts';
import { eventsChosen } from '../../change-stage.ts';
import { chooseStrikes, strikeKind, strikePart, strikeShown, strikeSubject, strikesChosen, strikesNote, type StrikeSubject } from '../../strike-stage.ts';
import { strikeOf } from '../../../domain/strike-look-commands.ts';
import { disasterThings, strikeCount, strikesOn } from '../../../domain/disaster-things.ts';
import { fmt } from '../../inputs.tsx';
import { StrikePart } from './StrikeParts.tsx';
import { DisasterLooks } from '../../components/DisasterLooks.tsx';
import type { World } from '../../../world-model/world.ts';
import type { Wearers } from '../../../domain/look-commands.ts';
import { AlikeFoot, ManyThings } from '../../components/Many.tsx';
import { bearerOf } from '../../../domain/thing-looks.ts';
import { LookHead, lookNoteBox, subjectOf, type Subject } from './Head.tsx';
import type { ReactNode } from 'react';

const ROOT: Partial<Record<LookKind, string>> = {
  country: 'looks-entity', city: 'looks-entity', character: 'looks-entity', thing: 'looks-entity', several: 'looks-multi', mixed: 'looks-multi', group: 'looks-group', area: 'looks-feature', line: 'looks-feature', point: 'looks-feature', event: 'looks-event',
  layer: 'looks-layer', 'layer-field': 'looks-layer', 'layer-area': 'looks-layer', 'layer-line': 'looks-layer', 'layer-point': 'looks-layer',
};
/** A part opened: a drawing left, and with it the tool it was drawn with (D7002). */
const pick = (id: string) => store.set({ lookPart: id, drawingId: null, ...(id !== 'drawings' && (store.tool === 'shape' || store.tool.startsWith('draw-')) ? { tool: 'select' as const } : {}) });
/** (Pressed outside its lines: a change there is called by what it is, not by the line changed before.) */
const nameless = () => { setting.name = null; };
const Body = ({ kind, part, children, testId }: { kind: string; part: string; children: ReactNode; testId?: string }) => <div className="lk-body" onPointerDownCapture={nameless} onKeyDownCapture={nameless} onClickCapture={nameless} key={`${kind}:${part}`} data-testid={testId ?? ROOT[kind as LookKind] ?? 'looks-body'} data-part={part}>{children}</div>;

/** The part open of a thing chosen. */
function partBody(kind: LookKind, ids: string[], part: string): ReactNode {
  if (part === 'colour' && kind !== 'mixed') return kind === 'country' ? <FillPart t={{ table: 'entity', ids }} /> : kind === 'city' || kind === 'character' ? <EntityColour id={ids[0]} /> : <FeatureLookSection id={ids[0]} part="colour" />;
  const id = ids[0];
  switch (kind) {
    case 'country': case 'several': case 'group': {
      const t = { table: kind === 'group' ? 'entity_group' as const : 'entity' as const, ids };
      return part === 'border' ? <BorderPart t={t} /> : part === 'effects' ? <EffectsPart t={t} /> : part === 'name' ? <Named t={t} /> : part === 'drawings' ? <DrawingsPart owner={id} /> : <FillPart t={t} />;
    }
    case 'city': return part === 'name' ? <Named t={{ table: 'entity', ids: [id] }} /> : part === 'effects' ? <Effects sel={{ kind: 'entity', id }} /> : <CityPart id={id} part={part} />;
    case 'character': return part === 'name' ? <Named t={{ table: 'entity', ids: [id] }} /> : part === 'effects' ? <Effects sel={{ kind: 'entity', id }} /> : part === 'route' ? <RoutePart id={id} /> : <><EntityColour id={id} /><CharacterIconSection id={id} /></>;
    case 'thing': return <EntityColour id={id} />;
    case 'mixed': {
      const w = seenWorld(store)!, table = w.get('entity', id) ? 'entity' as const : 'feature' as const;
      if (part === 'name') return <Named t={{ table, ids: [id] }} />;
      if (table === 'feature') return part === 'effects' ? <Effects sel={{ kind: 'feature', id }} /> : <FeatureLookSection id={id} part={part} />;
      const country = thingKind(w, table, id) === 'country';
      return part === 'effects' ? (country ? <EffectsPart t={{ table, ids: [id] }} /> : <Effects sel={{ kind: 'entity', id }} />) : part === 'symbol' ? <CharacterIconSection id={id} city={thingKind(w, table, id) === 'city'} /> : <EntityColour id={id} />;
    }
    case 'layer': return part === 'drawings' ? <DrawingsPart owner={id} /> : <LayerPart id={id} part={part} />;
    case 'layer-field': return <FieldLayerPart id={id} />;
    case 'layer-area': case 'layer-line': case 'layer-point': return part === 'drawings' ? <DrawingsPart owner={id} /> : part === 'name' ? <Named t={{ table: 'layer', ids: [id] }} /> : part === 'effects' ? <Effects sel={{ kind: 'layer', id }} /> : <FeatureLayerPart id={id} part={part} />;
    case 'area': case 'line': case 'point': return part === 'name' ? <Named t={{ table: 'feature', ids: [id] }} /> : part === 'effects' ? <Effects sel={{ kind: 'feature', id }} /> : <FeatureLookSection id={id} part={part} />;
    case 'event': return <ChangePart sub={{ event: id }} part={part} />;
    default: return null;
  }
}
/** The effects of a city, a person, an area, a line, a point, or a layer of them. */
function Effects({ sel }: { sel: { kind: string; id: string } }) { const b = bearerOf(seenWorld(useStore())!, sel); return b && <ThingEffects b={b} />; }
const Named = ({ t }: { t: Wearers }) => <KeyThing table={t.table} id={t.ids[0]}><NamePart t={t} /></KeyThing>;

const strikesOf = (w: World, spaceId: string, event: string): string[] => strikesOn(w, spaceId).filter((th) => th.eventId === event).map((th) => th.id);

const WHOLE_OF: Record<string, 'labels' | 'cities' | 'people' | 'borders' | 'changes' | 'strikes' | 'map' | 'terrain'> = { name: 'labels', cities: 'cities', people: 'people', border: 'borders', changes: 'changes', strikes: 'strikes', shown: 'map', terrain: 'terrain' };
const PART_OF = Object.fromEntries(Object.entries(WHOLE_OF).map(([k, v]) => [v, k]));

/** The parts the whole map's look has, on the map viewed. */
export function wholeParts(s: AppStore): PartTab[] {
  const w = seenWorld(s)!, space = w.get('map_space', s.spaceId), any = (type: string) => w.all('entity').some((e) => e.type_id === type), partition = w.get('layer', s.layerId)?.kind === 'partition';
  return partTabs('map').filter((t) => (t.id !== 'cities' || any('settlement')) && (t.id !== 'people' || any('character')) && ((t.id !== 'border' && t.id !== 'changes') || partition) && (t.id !== 'strikes' || space?.kind === 'sphere') && (t.id !== 'terrain' || !!terrainSourceOf(space)));
}
/** One of them opened. */
export const openWhole = (id: string): void => store.set(id === 'changes' ? { lookPart: 'move', designAll: 'changes', changeOnMap: false, drawingId: null } : id === 'strikes' ? { lookPart: '', designAll: 'strikes', changeOnMap: false, drawingId: null } : id === 'cities' || id === 'people' ? { designAll: id, drawingId: null } : { lookPart: id, designAll: WHOLE_OF[id] });

/** (D7006) A look's own page: the parts it holds as tabs, + for one more; every change goes to all that wear it. */
function LookPage({ look }: { look: NamedLook<PartLook> }) {
  const s = useStore(), w = s.world!, kind = look.kind as LookedKind, st = staged(s)!, part = pagePart(s, look), held = Object.keys(look.value.parts), n = wearersOf(w, look.id).length, has = PARTS[kind], one = has[part].name;
  const tabs = held.map((id): PartTab => ({ id, name: has[id].name, testId: `part-${id}` })), other = Object.keys(has).filter((p) => !held.includes(p));
  const add = (e: React.MouseEvent) => openMenu(e, other.map((p) => ({ label: has[p].name, testId: `look-add-${p}`, run: () => { setHeld(look, p, true); s.set({ lookPart: p }); } })), 'It holds this too');
  return <>
    <LookHead sub={{ kind: kind === 'person' ? 'character' : kind, name: look.name, word: '', ids: [st.at.id], title: <LookTitle id={look.id} />, below: lookNoteBox(look), note: n > 1 ? `A change here goes to all ${n} that wear it.` : n ? 'A change here goes to the one that wears it.' : 'Worn by nothing yet.', back: { name: 'The Library', go: () => s.openPanel('library') } }} tabs={tabs} open={part} pick={pick}
      more={other.length > 0 && <button type="button" className="lk-strip-more" onClick={add} title="One more part for it to hold" aria-label="One more part for it to hold" data-testid="look-add-part"><Icon name="plus" size={16} /><span>Part</span></button>} />
    <Body kind={`look:${look.id}`} part={part} testId="looks-own-look">
      <ManyThings many={null}>{partBody(kind === 'person' ? 'character' : kind, [st.at.id], part)}</ManyThings>
      {held.length > 1 && <div className="lk-foot"><button type="button" className="small link" onClick={() => setHeld(look, part, false)} title="What wears it there keeps what it has" data-testid="look-take-part">Take the {one.toLowerCase()} out of the look</button></div>}
      <WhereUsed id={look.id} />
    </Body></>;
}

/** (D7007) Nuclear strikes: one of them, what every new one gets, or a look's own page. */
function Strikes({ sub }: { sub: StrikeSubject }) {
  const s = useStore(), w = s.world!, l = strikeShown(w, sub).look, kind = strikeKind(l), part = strikePart(s, l), mine = sub.look ? lookNamed(w, sub.look) : undefined, whole = { name: 'The whole map', go: () => s.set({ designAll: null, lookPart: 'name' }) };
  const th = sub.strike ? strikeOf(w, sub.strike) : null, chosen = th ? strikesChosen(th.id) : [], n = strikeCount(chosen);
  const head: Subject = mine ? { kind, ids: [], name: mine.name, word: '', title: <LookTitle id={mine.id} />, below: lookNoteBox(mine), note: strikesNote(w, mine.id), back: { name: 'Nuclear strikes', go: () => s.set({ designAll: 'strikes' }) } }
    : th ? { kind, ids: [th.id], name: chosen.length > 1 ? `${n.toLocaleString('en')} strikes` : th.name, word: chosen.length > 1 ? '' : th.set ? `${n.toLocaleString('en')} strikes` : th.t ? fmt(th.t, 'day') : '' }
    : { kind, ids: [], name: 'Nuclear strikes', word: '', note: 'What every new strike gets. Those that are there stay as they are.', back: whole };
  return <><LookHead sub={head} open={part} pick={pick} />
    <Body kind={mine ? `look:${mine.id}` : `strike:${sub.strike ?? ''}`} part={part} testId={mine ? 'looks-own-look' : th ? 'looks-strike' : 'looks-strikes'}><StrikePart sub={sub} part={part} />{mine && <WhereUsed id={mine.id} />}</Body></>;
}

/** Another kind of disaster (D13004): its look, as Properties has it. On a flat map none has one. */
function OtherDisaster({ id }: { id: string }) {
  const th = disasterThings(useStore().world!).get(id);
  if (!th) return null;
  return <><LookHead sub={{ kind: 'thing', ids: [id], name: th.name, title: <h3 title={th.name} data-testid="looks-name">{th.name}</h3>, word: th.t ? fmt(th.t, 'day') : '' }} tabs={[]} open="" pick={pick} />
    <Body kind={`disaster:${id}`} part="look" testId="looks-disaster">{th.look?.flat ? <p className="muted">On a flat map a disaster is drawn by its conditions: Properties has them.</p> : <DisasterLooks th={th} />}</Body></>;
}

/** Nothing chosen on the Looks page: the looks of the whole map, by parts as a thing's. */
function WholeMap() {
  const s = useStore();
  const w = seenWorld(s)!, space = w.get('map_space', s.spaceId);
  if (!space) return null;
  if (isSpaceMap(space)) {
    const cat = spaceSettingsOf(space)?.catalogue, kind: LookKind = cat === 'galaxy' ? 'galaxy' : cat === 'solar' ? 'solar' : 'space';
    const tabs = partTabs(kind).filter((t) => t.id !== 'planets' || !spaceSettingsOf(space)?.own), part = partOpen(kind, tabs.some((t) => t.id === s.lookPart) ? s.lookPart : 'ready');
    return <><LookHead sub={{ kind, name: 'The whole map', word: space.name, ids: [space.id] }} tabs={tabs} open={part} pick={pick} />
      <Body kind={kind} part={part} testId="looks-space">{kind === 'galaxy' ? <SkyLookDialog inPanel /> : <SkyLookDialog inPanel part={part} />}</Body></>;
  }
  const tabs = wholeParts(s);
  // (D7004) A look of one's own, designed for all that wear it.
  const mine = s.designAll?.startsWith('look:') ? lookNamed(w, s.designAll.slice(5)) : undefined;
  if (isPartLook(mine)) return <LookPage look={mine} />;
  if (strikeSubject(s)) return <Strikes sub={strikeSubject(s)!} />;
  if (mine) {
    const part = partOpen('changes', s.lookPart), n = wearersOf(w, mine.id).length;
    return <><LookHead sub={{ kind: 'changes', name: mine.name, word: '', ids: [space.id], title: <LookTitle id={mine.id} />, below: lookNoteBox(mine), note: n > 1 ? `A change here goes to all ${n} that wear it.` : n ? 'A change here goes to the one that wears it.' : 'Worn by nothing yet.', back: { name: 'Border changes', go: () => s.set({ designAll: 'changes' }) } }} open={part} pick={pick} />
      <Body kind={`look:${mine.id}`} part={part} testId="looks-own-look"><ChangePart sub={{ event: null, look: mine.id }} part={part} /><WhereUsed id={mine.id} /></Body></>;
  }
  // (D7003) Its border changes: a thing of their own, designed on the stage.
  if (s.designAll === 'changes' || s.designAll?.startsWith('look:')) {
    const part = partOpen('changes', s.lookPart);
    return <><LookHead sub={{ kind: 'changes', name: 'Border changes', word: '', ids: [space.id], note: 'Every change without a look of its own.', back: { name: 'The whole map', go: () => s.set({ designAll: null, lookPart: 'name' }) } }} open={part} pick={pick} />
      <Body kind="changes" part={part} testId="looks-changes"><ChangePart sub={{ event: null }} part={part} /></Body></>;
  }
  // (D7008) All cities, all people: things of their own, with a strip.
  if (s.designAll === 'cities' || s.designAll === 'people') {
    const kind = s.designAll, part = partOpen(kind, s.lookPart), d = designedOf(s, kind, [], part);
    return <><LookHead sub={{ kind, name: kind === 'cities' ? 'All cities' : 'All people', word: '', ids: [space.id], note: `Every ${kind === 'cities' ? 'city' : 'person'} without a look of its own.`, back: { name: 'The whole map', go: () => s.set({ designAll: null, lookPart: 'shown' }) } }} open={part} pick={pick} d={d} />
      <Body kind={kind} part={part} testId={`looks-all-${kind}-panel`}><DesignedHere value={d}>
        {part === 'name' ? <NamePart t={{ table: kind, ids: [] }} /> : part === 'effects' ? <ThingEffects b={{ where: 'cities', wearer: 'city', ids: [] }} prefix="cities" quiet />
          : kind === 'people' ? <div className="lk-fields"><AllPeopleMarkers /></div> : <><Yours /><CityStyleEditor />{space.kind === 'sphere' && <More id="which-cities" words="which cities are shown"><CitiesShownSection spaceId={space.id} /></More>}</>}
        {d && <WornFoot d={d} />}</DesignedHere></Body></>;
  }
  const want = s.designAll ? PART_OF[s.designAll] : partOpen('map', s.lookPart), part = tabs.some((t) => t.id === want) ? want : tabs[0].id;
  const sub: Subject = { kind: 'map', name: 'The whole map', word: space.name, ids: [space.id] }, d = designedOf(s, 'map', [], part);
  return <>
    <LookHead sub={sub} tabs={tabs} open={part} pick={openWhole} d={d} />
    <Body kind="map" part={part} testId={part === 'name' ? 'looks-all-labels' : 'looks-map-itself'}>
      <DesignedHere value={d}>
      {!s.designAll && <p className="muted small-text" data-testid="looks-hint">Press something on the map or in the lists to change only that.</p>}
      {part === 'name' ? <><AllLabelsSection /><ThingEffects b={{ where: 'names', wearer: 'name', ids: [] }} prefix="names" quiet /></> : part === 'border' ? <LayerPart id={s.layerId} part="border" />
        : part === 'terrain' ? <ShowDialog inPanel part="terrain" /> : <>
          {flatOf(space) && <div className="looks-flat-look" data-testid="looks-flat-look"><LookChooser spaceId={space.id} /> <button className="small" onClick={() => s.set({ dialog: 'flat-look' })} data-testid="looks-flat-colours">Colours…</button></div>}
          <ShowDialog inPanel part="shown" /></>}
      {d && <WornFoot d={d} />}</DesignedHere>
    </Body>
  </>;
}

/** The panel's head and open part for what is chosen (null: nothing that has looks); it is told the state, being called, not mounted. */
export function lookPanel(s: ReturnType<typeof useStore>): ReactNode {
  const w = seenWorld(s), sel = s.selection;
  if (!w) return null;
  if (!sel) return s.pageNow() === 'looks' ? <WholeMap /> : null;
  if (sel.kind === 'star' && ownSystemOn(w.get('map_space', s.spaceId))) {
    const body = ownSystemOn(w.get('map_space', s.spaceId))!.bodies.find((b) => b.id === sel.id);
    return body ? <><LookHead sub={{ kind: 'body', name: body.name, word: body.kind, ids: [String(sel.id)] }} open="look" pick={pick} /><Body kind="body" part="look" testId="looks-own-body"><BodyPart id={sel.id} /></Body></> : null;
  }
  if (sel.kind === 'flat') {
    const part = partOpen('flat', s.lookPart);
    return <><LookHead sub={{ kind: 'flat', name: 'On this map', word: '', ids: [sel.id] }} open={part} pick={pick} /><Body kind="flat" part={part} testId="looks-flat">{part === 'kind' ? <FlatThingKindLooks id={sel.id} /> : <FlatThingLooks id={sel.id} />}</Body></>;
  }
  if (strikeSubject(s)) return <Strikes sub={strikeSubject(s)!} />;
  if (sel.kind === 'disaster') return <OtherDisaster id={sel.id} />;
  if (sel.kind === 'river') return <Body kind="river" part="look" testId="looks-river"><RiverLooks id={sel.id} spaceId={sel.spaceId} /></Body>;
  // (D7005) Several together: the first one's settings, and what the others have beside them.
  const id = (sel as { id: string }).id, many = manyChosen(w), kinds = new Set(many ? kindsOf(w, many) : []);
  const kind = many && kinds.size > 1 ? 'mixed' : lookKindOf(w, sel, many?.ids.length);
  if (!kind) return null;
  if (kind === 'event') {
    // (D7003) One that changes no border has no looks: said, and nothing offered. (D7005: of several, those are left out.)
    const chosen = s.multi?.kind === 'event' ? s.multi.ids.length : 1, ids = eventsChosen(s), sub = subjectOf(w, kind, ids.length ? ids : [id]), part = partOpen(kind, s.lookPart), out = chosen - ids.length;
    if (!sub) return null;
    if (!ids.length) return <><LookHead sub={chosen > 1 ? { ...sub, name: `${chosen} events` } : sub} tabs={[]} open="" pick={pick} /><Body kind={`event:${id}`} part="none" testId="looks-event"><p className="muted" data-testid="event-no-change">{chosen > 1 ? `None of the ${chosen} chosen changes a border of this map.` : 'This event changes no border of this map.'}</p>{strikesOf(w, s.spaceId, id).length > 0 && <button type="button" className="small" onClick={() => chooseStrikes(strikesOf(w, s.spaceId, id)[0], strikesOf(w, s.spaceId, id))} data-testid="event-strikes">The look of its nuclear strikes</button>}</Body></>;
    return <><LookHead sub={out > 0 && chosen > 1 ? { ...sub, note: `${out} of the ${chosen} chosen ${out === 1 ? 'changes' : 'change'} no border: left out.` } : sub} open={part} pick={pick} /><Body kind={`event:${ids[0]}`} part={part} testId={ROOT[kind]}>{partBody(kind, ids, part)}</Body></>;
  }
  const ids = many ? many.ids : [id], sub = subjectOf(w, kind, ids);
  if (!sub) return null;
  // (A group of people without countries has a colour only: its people drawn in it.)
  const colourOnly = kind === 'group' && !sub.table && sub.laid === true;
  // (D7009) One with neither (D7010: cities have no colour of a group's) has no looks to lay over anything: what is in it, chosen, is changed itself.
  if (kind === 'group' && !sub.table && !colourOnly) return <LookHead sub={sub} tabs={[]} open="" pick={pick} />;
  const tabs = colourOnly ? partTabs('thing') : kind === 'mixed' ? sharedTabs([...kinds].filter((k) => !!k)) : partTabs(kind);
  const part = drawingNow(s) && !many ? 'drawings' : colourOnly ? 'fill' : partOpen(kind, s.lookPart, tabs);
  // (D7006) Where the look worn there is changed itself, its settings are shown, not those of the several chosen.
  const d = kind === 'mixed' || part === 'drawings' ? null : designedOf(s, kind, ids, part), its = !!staged(s);
  const paths = !many || its ? [] : kind === 'mixed' ? sharedPaths(many.table, part) : part === 'border' && s.lookBorder === 'layer' ? [] : partPaths(thingKind(w, many.table, id)!, part, s.lookBorder === 'coast' ? 'coast' : 'border');
  return <>
    <LookHead sub={sub} tabs={tabs} open={part} pick={pick} d={d} />
    <Body kind={`${kind}:${id}`} part={part} testId={ROOT[kind]}><ManyThings many={its ? null : many}><DesignedHere value={d}>{colourOnly ? <FillPart t={{ table: 'entity_group', ids: [id] }} colour /> : partBody(kind, [id], part)}</DesignedHere>{d && <WornFoot d={d} />}<AlikeFoot paths={paths} name={tabs.find((t) => t.id === part)?.name ?? 'Look'} /></ManyThings></Body>
  </>;
}
