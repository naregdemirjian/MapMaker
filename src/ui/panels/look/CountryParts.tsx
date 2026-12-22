// The parts of a country, of several countries chosen together, and of a group (D7001): its fill, its border, its
// effects, its name. One set of fields for the three: of several, what is shown is the first one's, and a change made on
// it is carried on to the others (look-edit.ts, D7005).
import { createContext, useContext, useMemo, useState } from 'react';
import { useStore } from '../../store.ts';
import { seenWorld } from '../../look-itself.ts';
import * as cmd from '../../../domain/commands.ts';
import { worksOn } from '../../../domain/thing-looks.ts';
import { changeStyles, ownBorder, pairBorder, setLayerBorder, setOwnBorder, setPairBorder, type Wearers } from '../../../domain/look-commands.ts';
import { groupStyle, groupLooked } from '../../../domain/group-looks.ts';
import { parseJSON } from '../../../temporal-engine/engine.ts';
import { EFFECTS, countryLookOf, effectsFor, layerLookOf, type CountryLook, type EffectKind, type EffectWearer } from '../../../render-engine/country-look.ts';
import { DEFAULT_BORDER, layerBordersOf, type BorderStyle } from '../../../render-engine/border-look.ts';
import { ownBordersOf } from '../../../render-engine/own-borders.ts';
import { catalogue, filterItems, givenEffect } from '../../../render-engine/effects-catalogue.ts';
import { LABEL_PLACE_KEYS, labelPlaceOf, type CountryLabel } from '../../../render-engine/label-style.ts';
import { Keyed, KeyPart, KeyThing } from '../../components/Keyed.tsx';
import { BorderStyleEditor, neighboursOf } from '../../components/BorderEditor.tsx';
import { FillEditor } from '../../components/CountryFill.tsx';
import { LookEditor, MapLightField } from '../../components/LookEditor.tsx';
import { LabelStyleEditor } from '../../components/LabelStyles.tsx';
import { Row, Line, Head, Check, Num, Percent, ReadyRow } from '../../components/LookFields.tsx';
import { editLook, editUsual, editWhole, giveLook } from '../../look-edit.ts';
import { changeName, isWhole, nameKind, nameOwn, nameSeen, nameShown, showNames, type NameAt, type NameKind } from '../../../domain/name-looks.ts';
import { differ, type ThingKind } from '../../look-carry.ts';
import { useMany } from '../../components/Many.tsx';
import { startEffectDrag } from '../../effect-drag.ts';
import { ThingEffects } from './ThingEffects.tsx';
import { whichBorder, type WhichBorder } from '../../looks-parts.ts';
import { letterStyle } from '../../components/LookPicture.tsx';
import { NotHeld, Yours } from './Yours.tsx';
import { holds, staged } from '../../look-itself.ts';
import { EffectPicture } from '../../components/EffectPicture.tsx';
import type { World } from '../../../world-model/world.ts';

const EMPTY: CountryLook = { elevation: 0, opacity: 1, effects: [] };
const isGroup = (t: Wearers) => t.table === 'entity_group';
/** The first one's row, and its style. */
function first(w: World, t: Wearers) {
  const row = w.get(t.table as 'entity' | 'entity_group', t.ids[0]);
  return { row, style: isGroup(t) ? groupStyle(row) : cmd.entityStyle(row) };
}
const Keys = ({ t, path, children }: { t: Wearers; path?: string[]; children: React.ReactNode }) => <KeyThing table={t.table} id={t.ids[0]} base={path}>{children}</KeyThing>;

// ---- Fill

export function FillPart({ t, colour }: { t: Wearers; /** (D7010) A group whose look is a colour only. */ colour?: boolean }) {
  const s = useStore(), several = !!useMany();
  const w = seenWorld(s)!, { row, style } = first(w, t);
  if (!row) return null;
  const e = isGroup(t) ? null : w.get('entity', row.id)!;
  const g = groupLooked(w, e?.group_id);
  // (D237) In a group drawing its members in its colour: that colour, until one is chosen here.
  const groups = !!g && !!groupStyle(g).colorMembers, own = !isGroup(t) && cmd.entityStyle(e).ownColor === true;
  const color = groups && !own ? g!.color : row.color;
  const layer = w.get('layer', s.layerId), layerLook = layerLookOf(parseJSON<{ look?: unknown }>(layer?.style ?? '{}', {}).look);
  const look = countryLookOf((style as { look?: unknown }).look);
  const base: CountryLook = look ?? (!isGroup(t) && layerLook ? { elevation: layerLook.elevation, opacity: layerLook.opacity, effects: layerLook.effects } : EMPTY);
  const setColor = (c: string) => editLook((wd) => (isGroup(t) ? cmd.setEntityGroupColor(wd, t.ids[0], c) : cmd.setEntityColor(wd, t.ids[0], c)));
  const testId = isGroup(t) ? 'group' : several ? 'multi' : 'entity';
  return (
    <Keys t={t}>
      <div className="lk-fields">
        {!holds(s, 'colour') ? !staged(s)?.page && <NotHeld words="Colour" /> : <Row label="Colour" set={['color']}>
          <Keyed path={['color']} value={color} label="Colour" testId={`${testId}-color`}><input type="color" value={color} onChange={(ev) => setColor(ev.target.value)} data-testid={`${testId}-color`} /></Keyed>
          {groups ? (own ? <button type="button" className="small link" onClick={(ev) => { ev.preventDefault(); giveLook('Colour', (wd) => cmd.setEntityColor(wd, row.id, null, false)); }} title={`Drawn in the colour of the group "${g!.name}" again`} data-testid="entity-group-color">The group's colour</button> : <span className="muted">the group's</span>) : null}
        </Row>}
        {!holds(s, 'fill') && !staged(s)?.page && <NotHeld words="The rest" />}
        {isGroup(t) && <Check label="Members" words="Drawn in this colour" on={!!groupStyle(row).colorMembers} onChange={(on) => editLook((wd) => cmd.setGroupStyle(wd, row.id, { colorMembers: on }))} testId="group-color-members" title="Members with a colour of their own keep it" />}
        {!colour && holds(s, 'fill') && <Row label="Strength (%)" title="How strongly the fill covers the map; its effects keep their own strength" set={['style', 'look', 'opacity']}>
          <KeyPart path={['style', 'look']} label="Look"><Keyed path={['opacity']} value={look ? look.opacity : undefined} label="Strength of the fill (%)" testId={`${testId}-strength`}>
            <Percent value={base.opacity} def={1} onCommit={(n) => editLook((wd) => changeStyles(wd, t, 'Strength of the fill', (st) => ({ ...st, look: { ...(countryLookOf(st.look) ?? base), opacity: n } })))} testId={`${testId}-strength`} />
          </Keyed></KeyPart>
        </Row>}
      </div>
      {colour ? null : !holds(s, 'fill') ? <Yours /> : <FillEditor fill={(style as cmd.EntityStyle).fill} color={color} many={isGroup(t) || several}
        change={(next) => (wd) => changeStyles(wd, t, 'Fill', (st) => { const { fill: _f, ...rest } = st; return next && next.kind !== 'color' ? { ...rest, fill: next } : rest; })} yours={<Yours />} />}
    </Keys>
  );
}

// ---- Border

/** Which border: with one neighbour, all its own, its coasts, or all on the layer. */
export function BorderPart({ t }: { t: Wearers }) {
  const s = useStore(), several = useMany();
  const w = seenWorld(s)!, id = t.ids[0], layer = w.get('layer', s.layerId), one = !isGroup(t) && !several;
  const partition = layer?.kind === 'partition' ? layer : null;
  // (Worked out once for each date, country and change of the map: a big map has many borders.)
  const near = useMemo(() => (one && partition ? neighboursOf(s, partition.id, id) : []), [partition?.id, id, one, s.time.day, s.time.ms, w]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = layerBordersOf(parseJSON<{ borders?: unknown }>(partition?.style ?? '{}', {}).borders);
  const special = one ? (all?.pairs ?? []).filter((p) => p.a === id || p.b === id).map((p) => (p.a === id ? p.b : p.a)) : [];
  if (!partition) return <p className="muted">Borders are on a layer of countries: choose one in the Layers list.</p>;
  const name = (o: string) => w.get('entity', o)?.name ?? '?';
  const byName = (a: string, b: string) => name(a).localeCompare(name(b));
  const nearIds = [...new Set([...near, ...special])].sort(byName);
  const its = staged(s);
  const which: WhichBorder = its?.page ? (holds(s, 'coast') ? 'coast' : 'all') : !one && s.lookBorder.startsWith('pair:') ? 'all' : whichBorder(s.lookBorder, id, (o) => (nearIds.length ? nearIds.includes(o) : !!w.get('entity', o)));
  const rest = one && !nearIds.length ? w.all('entity').filter((e) => (e.type_id === 'polity' || e.type_id === 'faction') && e.id !== id).map((e) => e.id).sort(byName) : [];
  const other = which.startsWith('pair:') ? which.slice(5) : null;
  const pick = (v: WhichBorder) => s.set({ lookBorder: v });
  const width = parseJSON<{ borderWidth?: number }>(partition.style, {}).borderWidth ?? 1.3;
  const between = all?.between ?? null, coast = all?.coast ?? null;
  const ownAll = ownBorder(first(w, t).row, 'border'), ownCoast = ownBorder(first(w, t).row, 'coast');
  const own: BorderStyle | null = other ? pairBorder(w, partition.id, id, other) : which === 'all' ? ownAll : which === 'coast' ? ownCoast : between;
  const drawn = other ? ownBordersOf([id, other], (x) => w.get('entity', x), (x) => groupLooked(w, x), all) ?? { between: () => between } : null;
  // (What is drawn there while it has none of its own, so the fields start from what is seen.)
  const seen = own ?? (other ? drawn?.between(id, other) ?? null : which === 'all' ? between : which === 'coast' ? coast : null) ?? DEFAULT_BORDER;
  const change = (v: BorderStyle | null) => (wd: World) => (other ? setPairBorder(wd, partition.id, id, other, v) : which === 'layer' ? setLayerBorder(wd, partition.id, 'between', v) : setOwnBorder(wd, t, which === 'coast' ? 'coast' : 'border', v));
  const fields = <BorderStyleEditor value={seen} none={!own} change={change} layerWidth={width} idPrefix={other ? 'pair' : which === 'layer' ? 'border-between' : which === 'coast' ? 'own-coast' : 'own-border'} yours={<Yours />} />;
  const theirs = one ? 'its' : 'their';
  return (
    <div data-testid="border-part">
      {!its?.page && <div className="lk-which" role="group" aria-label="Which border" data-testid="which-border">
        {one && <select className={other ? 'on' : ''} value={other ?? ''} onChange={(e) => e.target.value && pick(`pair:${e.target.value}`)} title="The border with one neighbour" data-testid="pair-border-other">
          <option value="">With one neighbour…</option>
          {other && !nearIds.includes(other) && !rest.includes(other) && <option value={other}>With {name(other)}</option>}
          {[...nearIds, ...rest].map((o) => <option key={o} value={o}>With {name(o)}{special.includes(o) ? ' (its own look)' : ''}</option>)}
        </select>}
        {([['all', `All ${theirs} neighbours`, `The borders with ${theirs} neighbours`], ['coast', 'Coasts, open edges', `Where ${one ? 'it meets' : 'they meet'} the sea or land that is nobody's`], ['layer', 'Whole layer', 'Every border between countries of this layer']] as Array<[WhichBorder, string, string]>).map(([v, n, tip]) => (
          <button key={v} className={`small ${which === v ? 'on' : ''}`} aria-pressed={which === v} onClick={() => pick(v)} title={tip} data-testid={`which-${v}`}>{n}</button>
        ))}
      </div>}
      {other ? <KeyThing table="layer" id={partition.id} base={['style', 'borders', 'pairs', { where: pairWhere(all, id, other), nth: 0 }, 'style']} label={`Border of ${name(id)} and ${name(other)}`}>{fields}</KeyThing>
        : which === 'layer' ? <KeyThing table="layer" id={partition.id} base={['style', 'borders', 'between']} label="Borders between countries">{fields}</KeyThing>
          : <Keys t={t} path={['style', which === 'coast' ? 'coast' : 'border']}>{fields}</Keys>}
      {!its && <div className="lk-foot">
        {(own || (several && which !== 'layer' && differ(several.rows, ['style', which === 'coast' ? 'coast' : 'border']))) && <button className="small" onClick={() => giveLook('Border taken away', change(null))} title="Its own style taken away" data-testid="border-plain">{other ? 'As its other borders' : which === 'layer' ? 'Plain again' : 'As the layer\'s'}</button>}
        {own && other && <button className="small" onClick={() => { editLook((wd) => setOwnBorder(wd, t, 'border', own)); pick('all'); }} title="This look for every border with its neighbours" data-testid="border-use-all">Use for all its neighbours</button>}
        {!own && <span className="muted" data-testid="border-none">{other ? 'As its other borders, until you change it.' : 'As the layer\'s, until you change it.'}</span>}
      </div>}
    </div>
  );
}
/** The two ends of a pair as kept (either way round), for finding it again. */
function pairWhere(all: ReturnType<typeof layerBordersOf>, a: string, b: string): Record<string, string> {
  const p = all?.pairs.find((q) => (q.a === a && q.b === b) || (q.a === b && q.b === a));
  return p ? { a: p.a, b: p.b } : { a, b };
}

// ---- Effects

const NOTES = new Map(catalogue().flatMap((i) => (i.folder === 'countries' ? [[i.kind, i.note] as const] : [])));
/** The effects that can be given to it, by family, each shown in the thing's own colour; one pressed goes on top of those there. */
/** In the Effects window (panels/Effects.tsx): the cards are the same, their names to find them by too. */
export const InWindow = createContext<{ filter: string } | null>(null);
const ITEMS = new Map(catalogue().flatMap((i) => (i.folder === 'countries' ? [[i.kind, i] as const] : [])));

/** The effects that work on a kind of thing, in families: pointed at, shown on it; pressed, given to it; dragged, given to another (`all`: of all cities or names, given and not shown before). */
export function EffectCards({ wearer, color, give, all, after }: { wearer: EffectWearer; color?: string; give: (kind: EffectKind) => (w: World) => cmd.CommandResult; all?: boolean; after?: React.ReactNode }) {
  // (Of different things chosen together: those that work on all of them.)
  const many = useMany(), kinds = wearer === 'name' ? [] : [...many?.kinds ?? []].filter((k): k is Exclude<ThingKind, 'thing'> => k !== 'thing');
  const win = useContext(InWindow), found = new Set(filterItems([...ITEMS.values()], win?.filter ?? '').map((i) => i.id));
  const families = effectsFor(wearer).map((f) => ({ ...f, kinds: f.kinds.filter((k) => found.has(`countries:${k}`) && kinds.every((x) => worksOn(k, x))) })).filter((f) => f.kinds.length);
  return (
    <div className="lk-families" data-testid="add-effect">
      <Head>Add an effect</Head>
      {!families.length && <p className="muted small-text">No effect for it is called that.</p>}
      {families.map((f) => (
        <div key={f.name}><div className="lk-family">{f.name}</div>
          <ReadyRow testId="add-effect" items={f.kinds.map((k) => ({ id: k, name: EFFECTS[k].name, title: NOTES.get(k), picture: <EffectPicture kind={k} color={color} wearer={wearer} />, testId: win ? `effect-countries:${k}` : undefined, drag: (ev) => startEffectDrag(ITEMS.get(k)!, ev), ...(all ? { run: () => { editUsual(give(k)); } } : { edit: give(k) }) }))} />
        </div>
      ))}
      {after}
    </div>
  );
}

export function EffectsPart({ t }: { t: Wearers }) {
  const s = useStore(), several = useMany();
  const w = seenWorld(s)!, { row, style } = first(w, t);
  if (!row) return null;
  const own = countryLookOf((style as { look?: unknown }).look), prefix = isGroup(t) ? 'group' : 'country';
  const same = !several || !differ(several.rows, ['style', 'look']);
  const put = (look: CountryLook | null) => (look ? editLook : (fn: Parameters<typeof editLook>[0]) => giveLook('Effects taken away', fn))((wd) => changeStyles(wd, t, 'Effects', (st) => { const { look: _l, ...rest } = st; return look ? { ...rest, look } : rest; }));
  const color = 'color' in row && typeof row.color === 'string' ? row.color : undefined;
  const cards = <EffectCards wearer={isGroup(t) ? 'group' : 'country'} color={color} give={(kind) => (wd) => changeStyles(wd, t, EFFECTS[kind].name, (st) => ({ ...st, look: givenEffect(countryLookOf(st.look), kind, (wd.get(t.table, t.ids[0]) as { color?: string } | undefined)?.color ?? color) }))} after={<Yours />} />;
  const lit = own?.effects.some((x) => 'light' in x && x.light === 'map'), layerHas = !!layerLookOf(parseJSON<{ look?: unknown }>(w.get('layer', s.layerId)?.style ?? '{}', {}).look)?.effects.length;
  return (
    <Keys t={t}>
      <Line label="On it" name="Effects" set={['style', 'look', 'effects']}><span className="muted">{isGroup(t) ? 'laid over each member\'s own' : several && own?.effects.length ? (same ? 'the same on all' : '') : own ? 'its own' : layerHas ? 'those of its whole layer' : 'none yet'}</span>
        {(own || !same) && !staged(s) && <button className="small link lk-end" onClick={() => put(null)} data-testid={`${prefix}-look-reset`}>{isGroup(t) || !layerHas ? 'Take them away' : 'Use its layer\'s'}</button>}
      </Line>
      <LookEditor value={own ?? EMPTY} onChange={(next) => put(next)} idPrefix={prefix} keyPath={own || several ? ['style', 'look'] : undefined} ready={cards} color={color} strength={false} extra={lit ? <MapLightField idPrefix={prefix} /> : undefined} />
    </Keys>
  );
}

// ---- Name

const LETTERS: Array<{ id: string; name: string; set: CountryLabel }> = [
  { id: 'capitals', name: 'Capitals', set: { uppercase: true, letterSpacing: 0.12 } }, { id: 'bold', name: 'Bold', set: { weight: 800 } }, { id: 'light', name: 'Light', set: { weight: 300 } }, { id: 'italic', name: 'Italic', set: { italic: true } },
  { id: 'spaced', name: 'Spaced', set: { letterSpacing: 0.35 } }, { id: 'outline', name: 'Outlined', set: { haloWidth: 0.3 } }, { id: 'no-outline', name: 'No outline', set: { haloWidth: 0 } }, { id: 'old-map', name: 'Old map', set: {} },
];
const OLD_MAP = catalogue().find((i) => i.id === 'labels:old-map');
for (const l of LETTERS) if (l.id === 'old-map' && OLD_MAP?.folder === 'labels') l.set = OLD_MAP.patch;

/** What a name is without letters of its own, in words, and where those are changed. */
const AS: Record<NameKind, [string, string, 'labels' | 'cities' | 'people' | null]> = { country: ['As all names', 'All names…', 'labels'], city: ['As all cities', 'All cities\' names…', 'cities'], person: ['As all people', 'All people\'s names…', 'people'], area: ['As its layer\'s', 'All its layer\'s names…', null], line: ['As its layer\'s', 'All its layer\'s names…', null], point: ['As its layer\'s', 'All its layer\'s names…', null] };

/** The name of whatever has one (D7008): the same page for a country, a city, a person, an area, a line and a point, several of them, a group or a layer of them, all cities and all people. */
export function NamePart({ t }: { t: NameAt }) {
  const s = useStore(), several = useMany(), its = staged(s), w = seenWorld(s)!;
  const all = isWhole(t), kind = nameKind(w, t), country = kind === 'country', group = t.table === 'entity_group', layer = t.table === 'layer', shape = t.table === 'feature' || layer, one = !all && !group && !layer && !several;
  const row = isWhole(t) ? undefined : (w.get(t.table, t.ids[0]) as { id: string; name: string; group_id?: string; layer_id?: string } | undefined), own = nameOwn(w, t);
  const [text, setText] = useText(row?.id ?? '', own.text ?? '');
  if (!row && !all) return null;
  const gRow = one ? groupLooked(w, row!.group_id) : undefined, fromGroup = gRow && country ? groupStyle(gRow).label : undefined, shown = nameShown(w, t);
  const lookKeys = Object.keys(own).filter((k) => !['hidden', 'text', 'effects'].includes(k) && !LABEL_PLACE_KEYS.includes(k));
  const place = labelPlaceOf(own), prefix = all ? `${t.table}-label` : group ? 'group-label' : shape ? 'feature-label' : country ? 'country-label' : 'name-label';
  const change = (patch: Partial<Record<keyof CountryLabel, unknown>>) => (wd: World) => changeName(wd, t, 'Name', (l) => ({ ...l, ...patch }) as CountryLabel);
  // (Of all cities or all people: the project's own, never one shot's.)
  const edit = all ? editWhole : editLook, set = (patch: Partial<Record<keyof CountryLabel, unknown>>) => edit(change(patch));
  const bare = (wd: World) => changeName(wd, t, 'Name', (l) => Object.fromEntries(Object.entries(l).filter(([k]) => k === 'hidden' || k === 'text' || k === 'effects' || LABEL_PLACE_KEYS.includes(k))) as CountryLabel, true);
  const has = (p: CountryLabel) => Object.entries(p).every(([k, v]) => (own as Record<string, unknown>)[k] === v);
  const [as, link, to] = AS[kind], layerId = shape && !layer ? row!.layer_id : null;
  const go = () => (s.pageNow() !== 'looks' ? s.set({ dialog: 'label-style' }) : s.set(layerId ? { selection: { kind: 'layer', id: layerId }, multi: null } : { selection: null, multi: null, designAll: to }));
  const back = all || layer ? 'As at first' : several && several.kinds.size > 1 ? 'As all others' : as;
  return (
    <div data-testid={prefix}>
      <Check set={['style', shape ? 'showName' : 'label', ...(shape ? [] : ['hidden'])]} label="On the map" words={one ? 'Shown' : 'Their names shown'} on={shown} onChange={(on) => edit((wd) => showNames(wd, t, on))} testId={shape ? 'feature-show-name' : 'label-shown'} />
      {fromGroup?.hidden && <p className="muted small-text">The group "{gRow!.name}" hides its members' names; this one {shown ? 'is shown anyway' : 'too'}.</p>}
      {shown && <>
        {one && !its && <Row label="Text" title="Written instead of its name, at every date. Empty: its name.">
          <input value={text} placeholder={(t.table === 'entity' ? s.engine?.nameAt(row!.id, s.time) : undefined) ?? row!.name} onChange={(ev) => setText(ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur(); }} onBlur={() => { if (text !== (own.text ?? '')) set({ text: text || undefined }); }} data-testid="label-text" />
        </Row>}
        <ReadyRow testId="letters" items={LETTERS.map((l) => { const next = change(has(l.set) ? Object.fromEntries(Object.keys(l.set).map((k) => [k, undefined])) : l.set); return { id: l.id, name: l.name, picture: <span className="lk-abc" style={letterStyle(l.set)}>Abc</span>, on: has(l.set), ...(all ? { run: () => { editWhole(next); } } : { edit: next }) }; })} />
        <Yours />
        <KeyPart path={['style', 'label']} label="Name" make>
          <LabelStyleEditor value={nameSeen(w, t)} onChange={(patch) => set(patch)} idPrefix={prefix} fits={country} more={one && country && !its ? <Row label="Turned (°)" title="0: level. On the map, drag the small round handle beside the name."><Num min={-180} max={180} step={5} def={0} value={Math.round(place.angle)} onCommit={(v) => set({ angle: v || undefined })} testId="label-angle" /></Row> : undefined} />
        </KeyPart>
        <ThingEffects b={isWhole(t) ? { where: t.table === 'cities' ? 'cityNames' : 'peopleNames', wearer: 'name', ids: [] } : { where: 'name', wearer: 'name', table: t.table, ids: t.ids }} prefix="name" quiet />
        {!its && <div className="lk-foot">
          {one && place.at && <button className="small" onClick={() => set({ at: undefined })} title="The map puts it where its land has most room" data-testid="label-unpin">Let the map place it</button>}
          <button className="small" disabled={!lookKeys.length && !(several && differ(several.rows, ['style', 'label']))} onClick={() => (all ? editWhole(bare) : giveLook('Name as all names', bare))} title="Its own look of letters taken away" data-testid="label-reset">{back}</button>
          {!all && !layer && !(several && several.kinds.size > 1) && <button className="small link lk-end" onClick={go} data-testid="label-all-link">{link}</button>}
        </div>}
        {one && country && !its && !place.at && <p className="muted small-text">Drag the name on the map to put it where you want.</p>}
      </>}
    </div>
  );
}
/** A text being typed, taken up again when another thing or another text comes. */
function useText(id: string, value: string): [string, (v: string) => void] {
  const [st, setSt] = useState({ id, value, text: value });
  const now = st.id === id && st.value === value ? st.text : value;
  return [now, (text) => setSt({ id, value, text })];
}
