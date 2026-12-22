// The Looks studio's Parts panel (S7, D248), as agreed in the drawing of the studio: the thing being designed and its
// parts, each with what it holds now; a part chosen brings its settings forward in the Looks panel, opened and lit.
// Under them, the way to design something else.
// (D533) The parts in the Looks panel's order, each saying what is set now, with an eye to show or hide it at once
// and lit on the map while the pointer rests on it; the looks of the whole map as things to design too (all labels,
// all cities, the map itself); the things designed last first, then one row per kind with a short list to choose from.
import { useStore, store } from '../store.ts';
import type { CountryLook } from '../../render-engine/country-look.ts';
import * as cmd from '../../domain/commands.ts';
import { countryLookOf, EFFECT_NAMES } from '../../render-engine/country-look.ts';
import { groupStyle, groupMembers } from '../../domain/group-looks.ts';
import { isFeatureKind } from '../../render-engine/feature-style.ts';
import { layerBordersOf } from '../../render-engine/border-look.ts';
import { parseJSON } from '../../temporal-engine/engine.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { HelpNote } from '../components/Help.tsx';
import { recentDesigned } from '../looks-stage.ts';
import type { World } from '../../world-model/world.ts';
import type { MenuItem } from '../store.ts';
import { isSpaceMap, spaceSettingsOf } from '../../world-model/world-settings.ts';
import { Icon } from '../components/Icon.tsx';

/** A part of a thing's design: its Looks panel group (and the place in it), and what it holds now. */
export interface Part { id: string; name: string; group: string; inner?: string; holds: string; drawing?: string; chip?: string; shown?: boolean; toggle?: (on: boolean) => void }

const on = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const political = (t?: string) => t === 'polity' || t === 'faction';
/** (D567, looks-93) A layer's drawings by hand, over the whole map (the last drawn uppermost), as parts. */
function layerDrawingParts(id: string): Part[] {
  const s = store, w = s.lookWorld ?? s.world;
  if (!w) return [];
  return cmd.drawingsOfOwner(w, id).slice().reverse().map((d) => ({ id: `drawing:${d.id}`, name: d.name, group: 'drawing:fundamentals', holds: `over the whole map${d.stroke ? ', a line' : ''}${d.fill ? ', filled' : ''}`, chip: d.fill ?? d.stroke?.color, drawing: d.id,
    shown: d.on, toggle: (v: boolean) => s.executeLooks((wd) => cmd.updateDrawing(wd, id, d.id, { on: v })) }));
}

/** What is designed, and its parts (null: nothing chosen that has looks). */
export function partsOf(w: World, sel: ReturnType<typeof useStore>['selection']): { name: string; kind: string; parts: Part[] } | null {
  const s = store;
  if (sel?.kind === 'entity') {
    const e = w.get('entity', sel.id);
    if (!e) return null;
    const st = cmd.entityStyle(e);
    if (political(e.type_id)) {
      const look = countryLookOf(st.look);
      const fx = look?.effects ?? [];
      const layer = w.get('layer', s.layerId);
      const pairs = layer?.kind === 'partition' ? (layerBordersOf(parseJSON<{ borders?: unknown }>(layer.style, {}).borders)?.pairs ?? []).filter((p) => p.a === e.id || p.b === e.id).length : 0;
      const labelOwn = Object.keys(st.label ?? {}).filter((k) => k !== 'hidden' && k !== 'text' && k !== 'at' && k !== 'angle').length;
      const picture = st.fill && st.fill.kind !== 'color' ? (st.fill.kind === 'image' ? (st.fill.asset?.startsWith('data/flags/') ? 'a flag' : 'a picture') : 'a video') : null;
      const anyOn = fx.some((x) => x.on);
      return {
        name: e.name, kind: e.type_id === 'faction' ? 'Faction' : 'Country',
        parts: [
          { id: 'fill', name: 'Colour and fill', group: 'entity:fill', chip: e.color, holds: picture ? `${picture}${st.fill?.off ? ' (hidden)' : ''}` : 'its colour',
            ...(picture ? { shown: !st.fill?.off, toggle: (v: boolean) => s.executeLooks((wd) => cmd.setFillsShown(wd, [e.id], v)) } : {}) },
          // (looks-70) The stack of effects named as in the Looks panel.
          { id: 'effects', name: look ? 'Effects: its own' : 'Effects: same as its layer', group: 'entity:look', inner: '.country-look', holds: !look ? '' : fx.length ? fx.map((x) => EFFECT_NAMES[x.kind]).join(', ') : 'none',
            ...(look && fx.length ? { shown: anyOn, toggle: (v: boolean) => s.executeLooks((wd) => cmd.setCountryLook(wd, e.id, { ...look, effects: look.effects.map((x) => ({ ...x, on: v })) })) } : {}) },
          { id: 'border', name: 'Border', group: 'entity:look', inner: '.country-borders', holds: pairs ? on(pairs, 'special border', 'special borders') : 'as its layer\'s' },
          { id: 'label', name: 'Label', group: 'entity:label', holds: st.label?.hidden ? 'hidden' : `${st.label?.text ? `“${st.label.text}”, ` : ''}${labelOwn ? 'its own look' : 'as all labels'}${st.label?.at ? ', placed by hand' : ''}`,
            shown: !st.label?.hidden, toggle: (v: boolean) => s.executeLooks((wd) => cmd.setEntityStyle(wd, e.id, { label: { ...(st.label ?? {}), hidden: v ? undefined : true } })) },
          // (Its drawings by hand, D251: the last drawn uppermost.) (looks-132) Named once.
          ...cmd.drawingsOfEntity(e).slice().reverse().map((d) => ({ id: `drawing:${d.id}`, name: d.name, group: 'drawing:fundamentals', holds: `${d.mode === 'pattern' ? 'repeated over it' : 'on the land'}${d.stroke ? ', a line' : ''}${d.fill ? ', filled' : ''}`, chip: d.fill ?? d.stroke?.color, drawing: d.id,
            shown: d.on, toggle: (v: boolean) => s.executeLooks((wd) => cmd.updateDrawing(wd, e.id, d.id, { on: v })) })),
        ],
      };
    }
    // (looks-73, -125) A person's colour sits in its Marker, a city's in its Dot and name: one name in both panels.
    if (e.type_id === 'character') return { name: e.name, kind: 'Person', parts: [{ id: 'marker', name: 'Marker', group: 'entity:marker', chip: e.color, holds: st.icon ? 'an icon' : 'a round marker' }] };
    if (e.type_id === 'settlement') return { name: e.name, kind: 'City', parts: [{ id: 'dot', name: 'Dot and name', group: 'entity:showing', chip: e.color, holds: `${st.cityLook?.dot ? 'its own dot' : 'as all cities'}, ${st.alwaysShown ? 'shown however far out' : 'shown by its importance'}` }] };
    return { name: e.name, kind: 'Thing', parts: [{ id: 'colour', name: 'Colour', group: 'entity:fill', chip: e.color, holds: '' }] };
  }
  if (sel?.kind === 'group') {
    const g = w.get('entity_group', sel.id);
    if (!g) return null;
    const gs = groupStyle(g), fx = (gs.look?.effects ?? []).filter((x) => x.on);
    const members = groupMembers(w, g.id).length;
    return {
      name: g.name, kind: `Group of ${on(members, 'member', 'members')}`,
      parts: [
        { id: 'fill', name: 'Colour and fill', group: 'group:fill', chip: g.color, holds: gs.colorMembers ? 'its members in its colour' : 'its members in their own colours' },
        { id: 'effects', name: 'Effects', group: 'group:look', holds: fx.length ? fx.map((x) => EFFECT_NAMES[x.kind]).join(', ') : 'none' },
        { id: 'labels', name: 'Labels', group: 'group:label', holds: gs.label?.hidden ? 'hidden' : gs.label && Object.keys(gs.label).length ? 'a look of its own' : 'as all labels' },
      ],
    };
  }
  if (sel?.kind === 'layer') {
    const l = w.get('layer', sel.id);
    if (!l) return null;
    // (looks-99) A layer of areas, lines or points, or of conditions, has no look of its own: its things, each with theirs.
    if (isFeatureKind(l.kind) || l.kind === 'field') {
      const things = w.all('feature').filter((f) => f.layer_id === l.id);
      return { name: l.name, kind: 'Layer', parts: [...layerDrawingParts(l.id), ...things.slice(0, 12).map((f) => ({ id: `feature:${f.id}`, name: f.name || 'Unnamed', group: '', holds: 'its own look' }))] };
    }
    const st = parseJSON<{ fill?: string; fillOpacity?: number; borders?: unknown; look?: unknown }>(l.style, {});
    const b = layerBordersOf(st.borders);
    return { name: l.name, kind: 'Layer', parts: [
      { id: 'fill', name: 'Fill and look', group: 'layer:fill', holds: `${({ solid: 'Solid', hatch: 'Stripes', cross: 'Crossed stripes', dots: 'Dots' } as Record<string, string>)[st.fill ?? 'solid'] ?? 'Solid'}, ${Math.round((st.fillOpacity ?? 0.78) * 100)} %${st.look ? ', with effects' : ''}` },
      { id: 'borders', name: 'Borders and front lines', group: 'layer:borders', holds: b?.between || b?.coast ? 'styled' : 'a plain line' },
      ...layerDrawingParts(l.id),
    ] };
  }
  if (sel?.kind === 'feature') {
    const f = w.get('feature', sel.id);
    if (!f) return null;
    const fs = parseJSON<{ color?: string; dash?: string; width?: number }>(f.style, {});
    return { name: f.name || 'Unnamed', kind: 'Drawn on a layer', parts: [{ id: 'look', name: 'Look', group: 'feature:look', chip: fs.color, holds: `${fs.dash && fs.dash !== 'solid' ? fs.dash : 'solid'} line${fs.width ? `, ${fs.width} px` : ''}` }] };
  }
  if (sel?.kind === 'event') {
    const ev = w.get('event', sel.id);
    if (!ev) return null;
    const look = parseJSON<{ transitionLook?: string; look?: string }>(ev.presentation, {});
    return { name: ev.name, kind: 'Event', parts: [{ id: 'changes', name: 'How its changes appear', group: 'event:look', holds: look.transitionLook || look.look ? 'a look of their own' : 'like the rest of the shot' }] };
  }
  return null;
}

/**
 * A part's settings brought forward (D248): the Looks panel in front, its group opened, scrolled to and lit for a
 * moment; a place within the group (a fold of it) opened too.
 */
export function focusPart(p: Part) {
  // (A drawing: its own looks in the Looks panel, D251.)
  if (p.drawing) { store.set({ drawingId: p.drawing }); store.design(); return; }
  // (A thing of a layer of areas, lines or points: chosen.)
  if (p.id.startsWith('feature:')) { store.set({ selection: { kind: 'feature', id: p.id.slice(8) }, multi: null }); return; }
  if (store.drawingId) store.set({ drawingId: null });
  store.design();
  const key = `prop:${p.group}`;
  if (store.collapsed.includes(key)) store.toggleCollapsed(key);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const group = document.querySelector<HTMLElement>(`.looks-panel [data-testid="group-${p.group}"]`);
    if (!group) return;
    const el = (p.inner && group.querySelector<HTMLElement>(p.inner)) || group;
    if (el instanceof HTMLDetailsElement) el.open = true;
    el.scrollIntoView({ block: 'nearest' });
    el.classList.remove('part-lit');
    void el.offsetWidth;
    el.classList.add('part-lit');
  }));
}

/** The stack of effects of the thing designed (a country's own look, a group's), if it has one. */
function stackOf(w: World, sel: ReturnType<typeof useStore>['selection']): CountryLook | null {
  if (sel?.kind === 'entity') { const e = w.get('entity', sel.id); return e && political(e.type_id) ? countryLookOf(cmd.entityStyle(e).look) : null; }
  if (sel?.kind === 'group') { const g = w.get('entity_group', sel.id); return g ? groupStyle(g).look ?? null : null; }
  return null;
}

/** The stack saved as a look of its own (D250): in the Effects panel, under Saved looks, to give to anything. */
async function saveAsEffect(look: CountryLook, of: string) {
  const name = await store.askText('Save this look', 'Its name in the Effects panel, under Saved looks (for example "Raised, gold edge")', of, 'Save');
  if (!name) return;
  const pid = store.execute((wd) => cmd.saveLookPreset(wd, name, look));
  if (pid === undefined) return;
  if (store.collapsed.includes('fx:saved')) store.toggleCollapsed('fx:saved');
  store.openPanel('effects');
  // (Scrolled to, where the folder runs on below the panel's edge.)
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector(`[data-testid="effect-saved:${pid}"]`)?.scrollIntoView({ block: 'nearest' })));
  store.result(`Saved as "${name.trim()}", under Saved looks.`, { label: 'Show it', run: () => { if (store.collapsed.includes('fx:saved')) store.toggleCollapsed('fx:saved'); store.openPanel('effects'); requestAnimationFrame(() => document.querySelector(`[data-testid="effect-saved:${pid}"]`)?.scrollIntoView({ block: 'nearest' })); } });
}

/** The name of something designed before, for the list of the last ones. */
function nameOf(w: World, r: { kind: string; id: string }): string | null {
  if (r.kind === 'entity') return w.get('entity', r.id)?.name ?? null;
  if (r.kind === 'group') return w.get('entity_group', r.id)?.name ?? null;
  if (r.kind === 'layer') { const l = w.get('layer', r.id); return l ? `Layer: ${l.name}` : null; }
  if (r.kind === 'feature') { const f = w.get('feature', r.id); return f ? f.name || 'Unnamed area' : null; }
  if (r.kind === 'event') return w.get('event', r.id)?.name ?? null;
  return null;
}

/** Chooses something to design. */
function choose(kind: string, id: string) {
  store.set({ selection: { kind, id } as never, multi: null, designAll: null, drawingId: null });
}

/** (looks-28) One row per kind of thing, opening a short list of them. */
function kinds(w: World, s: ReturnType<typeof useStore>): Array<{ label: string; testId: string; items: Array<{ name: string; kind: string; id: string }> }> {
  const ents = (pred: (t: string) => boolean) => w.all('entity').filter((e) => pred(e.type_id)).sort((a, b) => a.name.localeCompare(b.name)).map((e) => ({ name: e.name, kind: 'entity', id: e.id }));
  return [
    { label: 'A country…', testId: 'parts-kind-country', items: ents(political) },
    { label: 'A group…', testId: 'parts-kind-group', items: w.all('entity_group').map((g) => ({ name: g.name, kind: 'group', id: g.id })) },
    { label: 'A layer…', testId: 'parts-kind-layer', items: w.all('layer').filter((l) => l.space_id === s.spaceId).map((l) => ({ name: l.name, kind: 'layer', id: l.id })) },
    { label: 'A city…', testId: 'parts-kind-city', items: ents((t) => t === 'settlement') },
    { label: 'A character…', testId: 'parts-kind-person', items: ents((t) => t === 'character') },
    { label: 'An area, a line or a point…', testId: 'parts-kind-feature', items: w.all('feature').map((f) => ({ name: f.name || 'Unnamed', kind: 'feature', id: f.id })) },
    { label: 'An event…', testId: 'parts-kind-event', items: w.all('event').filter((e) => !e.id.startsWith('evt_base')).map((e) => ({ name: e.name, kind: 'event', id: e.id })) },
  ].filter((k) => k.items.length);
}

/** The looks of the whole map, designed as things are (looks-9, -60). */
const WHOLE: Array<{ id: 'labels' | 'cities' | 'map'; name: string; holds: string }> = [
  { id: 'labels', name: 'All labels', holds: 'the look of every country\'s name' },
  { id: 'cities', name: 'All cities', holds: 'their dots and names' },
  { id: 'map', name: 'The map itself', holds: 'terrain, relief, lakes, what is shown' },
];

/** (looks-91) A part lit on the map while the pointer rests on it. */
const lite = (p: Part | null) => { const want = p && !p.id.startsWith('feature:') ? p.id : null; if (store.partLit !== want) store.set({ partLit: want }); };

/** (space-103, D583) The parts of a map of space, as the Looks panel's look of it holds them. */
function skyParts(solar: boolean): Array<{ id: string; name: string; holds: string }> {
  return [
    ...(solar ? [{ id: 'planets', name: 'Sun and planets', holds: 'as photographed or drawn' }] : []),
    { id: 'seen', name: 'Seen as', holds: 'in three dimensions or a flat chart' },
    { id: 'stars', name: 'Stars', holds: 'colours, sizes, glows' },
    { id: 'sky', name: 'Sky', holds: 'its colour and glow' },
    { id: 'lines', name: solar ? 'Orbits, lines and names' : 'Lines, lanes and names', holds: 'grid, orbits, names' },
    { id: 'realms', name: 'Realms', holds: 'held stars, borders' },
  ];
}

/** Brings a part of the look of a map of space forward in the Looks panel: opened, scrolled to and lit. */
function focusSkyPart(id: string) {
  store.set({ selection: null, multi: null, designAll: 'map', drawingId: null });
  store.openPanel('looks');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>(`.looks-panel [data-sky-part="${id}"]`);
    if (!el) return;
    if (el instanceof HTMLDetailsElement) el.open = true;
    el.scrollIntoView({ block: 'start' });
    el.classList.remove('part-lit'); void el.offsetWidth; el.classList.add('part-lit');
  }));
}

export function LookPartsPanel() {
  const s = useStore();
  const w = s.lookWorld ?? s.world!;
  const sel = s.selection;
  const what = partsOf(w, sel);
  const stack = stackOf(w, sel);
  const ent = sel?.kind === 'entity' ? w.get('entity', sel.id) : null;
  const group = ent?.group_id ? w.get('entity_group', ent.group_id) : null;
  const curKey = sel && 'id' in sel ? `${sel.kind}:${String(sel.id)}` : '';
  const recent = recentDesigned().filter((r) => `${r.kind}:${r.id}` !== curKey).map((r) => ({ ...r, name: nameOf(w, r) })).filter((r) => r.name).slice(0, 5);
  const whole = !sel && s.designAll ? WHOLE.find((x) => x.id === s.designAll) : null;
  const nothingYet = !w.all('entity').length && !w.all('feature').length;
  const sp = w.get('map_space', s.spaceId);
  const spaceParts = !sel && isSpaceMap(sp) && (!s.designAll || s.designAll === 'map') ? skyParts(spaceSettingsOf(sp)?.catalogue === 'solar') : null;
  // (looks-17) On a space map, what is about countries only once the project has powers.
  const political = w.get('map_space', s.spaceId)?.kind !== 'space' || w.all('entity').some((e) => e.type_id === 'polity' || e.type_id === 'faction');
  // (looks-81) A new drawing begins with the design tool used last.
  const lastTool = s.tool === 'shape' || s.tool === 'draw-pen' || s.tool === 'draw-brush' || s.tool === 'draw-text' ? s.tool : (s.lastDesignTool ?? 'shape');
  return (
    <div className="panel look-parts" data-testid="parts-panel">
      {what ? (
        <>
          <div className="parts-title" data-testid="parts-title"><b>{what.name}</b> <span className="muted">{what.kind}</span></div>
          <ul className="parts-list">
            {what.parts.map((p) => (
              <li key={p.id} className="part-li" onPointerEnter={() => lite(p)} onPointerLeave={() => lite(null)}>
                {p.toggle ? <button className={`icon-only part-eye ${p.shown ? 'on' : ''}`} onClick={() => p.toggle!(!p.shown)} title={p.shown ? `Hide ${p.name.toLowerCase()}` : `Show ${p.name.toLowerCase()}`} aria-pressed={!!p.shown} data-testid={`part-eye-${p.id}`}><Icon name={p.shown ? 'eye' : 'eye-off'} size={14} /></button> : <span className="part-eye none" aria-hidden="true" />}
                <button className={`part-row ${p.drawing && p.drawing === s.drawingId ? 'on' : ''}`} onClick={() => focusPart(p)} title={`${p.name}: its settings in the Looks panel`} data-testid={`part-${p.id}`}>
                  <span className="part-name">{p.name}</span>
                  <span className="part-holds muted">{p.chip && <span className="swatch part-chip" style={{ background: p.chip }} data-testid="part-chip" />}{p.holds}</span>
                </button>
              </li>
            ))}
          </ul>
          {((sel?.kind === 'entity' && (what.kind === 'Country' || what.kind === 'Faction')) || sel?.kind === 'layer') && (
            <button className="small parts-add" onClick={() => { const cur = s.selection; if (cur?.kind !== 'entity' && cur?.kind !== 'layer') return; const id = s.executeLooks((wd) => cmd.addDrawing(wd, cur.id, { stroke: s.drawNew.stroke, fill: s.drawNew.fill })); if (id !== undefined) { s.set({ drawingId: id, tool: lastTool }); s.design(); } }}
              title="A new drawing, part of its design, drawn on the map with the design tool used last" data-testid="parts-add-drawing">+ Drawing</button>
          )}
          {/* (looks-80) Shown once there are effects of its own to save. */}
          {(sel?.kind === 'entity' || sel?.kind === 'group') && what.kind !== 'City' && what.kind !== 'Person' && !!stack?.effects.length && (
            <button className="small parts-save" onClick={() => stack && void saveAsEffect(stack, `${what.name}'s look`)}
              title="Its effects (with its elevation and opacity) saved as a look of its own, under Saved looks, to give to anything" data-testid="parts-save-effect">Save this look…</button>
          )}
        </>
      ) : spaceParts ? (
        // (space-103, D583) A map of space: its own parts, each bringing its settings forward in the Looks panel.
        <>
          <div className="parts-title" data-testid="parts-title"><b>The map</b> <span className="muted">{spaceParts.length} parts</span></div>
          <ul className="parts-list" data-testid="parts-space">
            {spaceParts.map((p) => <li key={p.id} className="part-li"><span className="part-eye none" aria-hidden="true" /><button className="part-row" onClick={() => focusSkyPart(p.id)} title={`${p.name}: its settings in the Looks panel`} data-testid={`part-sky-${p.id}`}><span className="part-name">{p.name}</span><span className="part-holds muted">{p.holds}</span></button></li>)}
          </ul>
        </>
      ) : whole ? (
        <div className="parts-title" data-testid="parts-title"><b>{whole.name}</b> <span className="muted">{whole.holds}</span></div>
      ) : nothingYet ? (
        // (looks-97) Nothing yet to design: where things are made.
        <p className="muted" data-testid="parts-none">Countries, cities and areas are made in History. <button className="small link" onClick={() => s.jumpTo('history')} data-testid="parts-to-history">History <Icon name="open" size={12} /></button></p>
      ) : (
        <p className="muted" data-testid="parts-none">Nothing chosen.</p>
      )}
      <div className="parts-sub muted">Looks of something else</div>
      <ul className="parts-list">
        {group && <li><button className="part-row" onClick={() => choose('group', group.id)} data-testid="parts-other-group"><span className="part-name">Its group: {group.name}</span></button></li>}
        {recent.map((r) => <li key={`${r.kind}:${r.id}`}><button className="part-row" onClick={() => choose(r.kind, r.id)} data-testid={`parts-recent-${r.kind}`}><span className="part-name">{r.name}</span><span className="part-holds muted">designed last</span></button></li>)}
        {kinds(w, s).map((k) => (
          <li key={k.testId}><button className="part-row" data-testid={k.testId} onClick={(ev) => {
            const items: MenuItem[] = k.items.slice(0, 40).map((it) => ({ label: it.name, run: () => choose(it.kind, it.id) }));
            if (k.items.length > 40) items.push({ heading: `and ${k.items.length - 40} more, in the lists` });
            openMenu(ev, items, k.label.replace('…', ''));
          }}><span className="part-name">{k.label}</span></button></li>
        ))}
        {/* (Kept for the way to the layer viewed, D248.) */}
        {political && w.get('layer', s.layerId) && !(sel?.kind === 'layer' && sel.id === s.layerId) && <li><button className="part-row" onClick={() => choose('layer', s.layerId)} data-testid="parts-other-layer"><span className="part-name">Layer: {w.get('layer', s.layerId)!.name}</span></button></li>}
        {WHOLE.filter((x) => (x.id !== 'cities' || w.all('entity').some((e) => e.type_id === 'settlement')) && (x.id !== 'labels' || political)).map((x) => (
          <li key={x.id}><button className={`part-row ${whole?.id === x.id ? 'on' : ''}`} onClick={() => s.set({ selection: null, multi: null, designAll: x.id, drawingId: null })} data-testid={`parts-all-${x.id}`}><span className="part-name">{x.name}</span><span className="part-holds muted">{x.id === 'map' && isSpaceMap(sp) ? 'stars, sky, lines and names, realms' : x.holds}</span></button></li>
        ))}
      </ul>
      <HelpNote id="looks-parts"><p className="muted">A part chosen brings its settings forward in the Looks panel; its eye shows or hides it at once.</p></HelpNote>
    </div>
  );
}
