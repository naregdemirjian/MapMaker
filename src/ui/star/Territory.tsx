// Territory mode of a star map: the powers and what they hold on the left, the options of the tool
// in hand above the map, and on the right the borders themselves: of the whole map, of one power,
// of one star, or of a handle, treaty line or alliance. Stars are given to powers; the borders are
// worked out from them (star-borders/), so there is very little to draw.
import { useEffect, useRef, useState } from 'react';
import { useStore, store, type Tool } from '../store.ts';
import { Section, LayersSection, EventsSection, EntityPanel, EventPanel, DateField, NumberField, BrushSettings, RecordBanner, powersOf, powerKeys, fmt, deleteNow } from './StarPanels.tsx';
import { TextField, useFocusRequest } from './StarInspector.tsx';
import { starMapSettings, lonLatToPlane } from '../../world-model/star-map.ts';
import { nearestStar, starDistance, STAR_RANKS, type Star } from '../../world-model/stars.ts';
import { shownStars, STAR_COLOURS } from '../../render-engine/stars.ts';
import { BASE_EVENT_ID } from '../../world-model/schema.ts';
import { CLAIM_SLOTS, parseJSON, type ClaimSlot, type ClaimResolution, type Resolution } from '../../temporal-engine/engine.ts';
import { fromStore, toStore, compare } from '../../core-time/index.ts';
import { isPower, isZone, shapeOf, pairKey, inForce, LIMITS, type PowerShape, type StoredInstant } from '../../star-borders/settings.ts';
import { starReach } from '../../star-borders/scene.ts';
import { TERRITORY_TOOLS, SLOT_WORDS, zonesOf, claimOf, giveStars, newEntity, previewBorders, neighboursOf, handleName, tidyNumber, holderAt, startChange, startCession } from './territory.ts';
import { GenPanel, MapChangeLook, EventChanges } from './Changes.tsx';
import * as cmd from '../../domain/commands.ts';
import { Help } from '../components/Help.tsx';

const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

// ------------------------------------------------------------------ the lists on the left

export function TerritoryLists() {
  const s = useStore();
  const w = s.world!;
  const powers = powersOf(w), zones = zonesOf(w);
  const keyOf = new Map(powerKeys(w).map((e, i) => [e.id, i + 1]));
  const b = s.borderSettings;
  const others = w.all('entity').filter((e) => !isPower(e) && !isZone(e) && e.type_id !== 'body').sort((x, y) => x.name.localeCompare(y.name));
  const held = new Map<string, number>();
  if (s.engine && s.layerId) for (const c of s.engine.claimState(s.layerId, s.time).stars.values()) if (c.owner) held.set(c.owner, (held.get(c.owner) ?? 0) + 1);
  const layers = w.all('layer').filter((l) => l.space_id === s.spaceId);
  const selected = (kind: string, id: string) => s.selection?.kind === kind && (s.selection as { id: string }).id === id;
  const newAlliance = () => {
    const taken = new Set(b.alliances.map((a) => a.name.toLowerCase()));
    let name = '';
    for (let n = b.alliances.length + 1; !name; n++) if (!taken.has(`alliance ${n}`)) name = `Alliance ${n}`;
    const id = s.execute((wd) => cmd.createAlliance(wd, s.layerId, name));
    if (id) s.set({ selection: { kind: 'alliance', id }, focusName: s.focusName + 1 });
  };
  return (
    <aside className="left" data-testid="territory-lists">
      {/* (starmap-36) With one layer, Layers is folded into a small ☰ at the top; a second layer brings the section back. */}
      {layers.length <= 1 && (
        <details className="list-menu" data-testid="territory-list-menu">
          <summary title="Layers: more than one drawing of who holds what (religion, trade…)">☰</summary>
          <div className="popover"><LayersSection /></div>
        </details>
      )}
      <Section title="Powers" onAdd={() => newPowerNow('polity')} addLabel="Power" addTestId="new-power">
        {powers.map((e) => {
          const pb = b.powers[e.id];
          return (
            <div key={e.id} className={`row nowrap ${selected('entity', e.id) ? 'sel' : ''} ${s.paintValue === e.id ? 'painting' : ''} ${pb?.hidden ? 'dim' : ''}`}
              onClick={() => s.set({ selection: { kind: 'entity', id: e.id }, paintValue: e.id })} data-testid="entity-row">
              <input type="checkbox" checked={!pb?.hidden} title="Show or hide this power's territory on the map (it keeps its stars)" onClick={stop}
                onChange={(ev) => s.execute((wd) => cmd.setPowerBorder(wd, s.layerId, e.id, { hidden: !ev.target.checked }))} data-testid="power-shown" />
              <span className="swatch" style={{ background: e.color }} />
              <span className="grow ellipsis">{e.name}</span>
              {pb?.locked && <span className="tag" title="Locked: what it holds cannot be changed until it is unlocked in its panel">locked</span>}
              <span className="muted" title={`Stars held on ${fmt(s.time)}`} data-testid="power-stars">{held.get(e.id) ?? 0} ★</span>
              {keyOf.has(e.id) && <span className="kbd" title={`Press ${keyOf.get(e.id)} to claim stars for ${e.name}`}>{keyOf.get(e.id)}</span>}
            </div>
          );
        })}
        {!powers.length && <div className="muted pad">No powers yet. A power is anyone who can hold stars: a country, an empire, a company, a rebel fleet. Press + Power, then give it stars with the Claim tool (C).</div>}
      </Section>
      {/* (starmap-35) Events right under Powers; the rarer sections below. */}
      <EventsSection />
      <Section title="Neutral zones" onAdd={() => newPowerNow('zone')} addLabel="Zone" addTestId="new-zone" help="An area nobody may hold: borders stop at its edge. Press + Zone, then draw it with the Area brush (B).">
        {zones.map((e) => (
          <div key={e.id} className={`row nowrap ${selected('entity', e.id) ? 'sel' : ''} ${s.paintValue === e.id ? 'painting' : ''}`} onClick={() => s.set({ selection: { kind: 'entity', id: e.id }, paintValue: e.id })} data-testid="zone-row">
            <span className="swatch" style={{ background: e.color }} /><span className="grow ellipsis">{e.name}</span>
          </div>
        ))}
      </Section>
      <Section title="Alliances" onAdd={newAlliance} addLabel="Alliance" addTestId="new-alliance" help="Several powers shown as one bloc, with one outline round all of them.">
        {b.alliances.map((a) => (
          <div key={a.id} className={`row nowrap ${selected('alliance', a.id) ? 'sel' : ''} ${inForce(a, s.time) ? '' : 'dim'}`} onClick={() => s.set({ selection: { kind: 'alliance', id: a.id } })} data-testid="alliance-row">
            <span className="swatch" style={{ background: a.color }} /><span className="grow ellipsis">{a.name}</span><span className="muted">{a.members.length}</span>
          </div>
        ))}
      </Section>
      <Section title="Lines and handles" extra={<button className="small" onClick={() => s.set({ tool: 'handle', treatyDraft: [] })} title="Pick the Border handle tool (H), then click empty space" data-testid="new-handle">+ Handle</button>} onAdd={() => s.set({ tool: 'treaty', treatyDraft: [] })} addLabel="Line" help="A treaty line (L) is a line borders may not cross. A handle (H) pulls a border out into empty space, or pushes it back.">
        {b.lines.map((l) => (
          <div key={l.id} className={`row nowrap ${selected('treaty', l.id) ? 'sel' : ''} ${inForce(l, s.time) ? '' : 'dim'}`} onClick={() => s.set({ selection: { kind: 'treaty', id: l.id } })} data-testid="treaty-row">
            <span className="glyph">╱</span><span className="grow ellipsis">{l.name}</span>
          </div>
        ))}
        {b.handles.map((h) => (
          <div key={h.id} className={`row nowrap ${selected('handle', h.id) ? 'sel' : ''} ${inForce(h, s.time) ? '' : 'dim'}`} onClick={() => s.set({ selection: { kind: 'handle', id: h.id } })} data-testid="handle-row">
            <span className="glyph">◈</span><span className="grow ellipsis">{handleName(w, h)}</span>
          </div>
        ))}
      </Section>
      {layers.length > 1 && <LayersSection />}
      {others.length > 0 && (
        <Section title="Characters, cities and others">
          {others.map((e) => (
            <div key={e.id} className={`row ${selected('entity', e.id) ? 'sel' : ''}`} onClick={() => s.set({ selection: { kind: 'entity', id: e.id } })}><span className="swatch" style={{ background: e.color }} />{e.name}</div>
          ))}
        </Section>
      )}
    </aside>
  );
}

/** (starmap-8, -33) A new power or neutral zone at once, chosen, with its name ready to type (its kind is changed later in its panel). */
export function newPowerNow(type: 'polity' | 'zone'): string | undefined {
  const w = store.world;
  if (!w) return undefined;
  const base = type === 'zone' ? 'Neutral zone' : 'New power';
  const taken = new Set(w.all('entity').map((e) => e.name.toLowerCase()));
  let name = base;
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} ${n}`;
  const id = newEntity(name, type);
  if (id) store.set({ focusName: store.focusName + 1 });
  return id;
}

// ------------------------------------------------------------------ the options above the map

/** A list to choose a power from (and, where it makes sense, nobody, every power, or a neutral zone). */
function PowerSelect({ value, onChange, none, zones, testId, disabled }: { value: string | null; onChange: (id: string | null) => void; none?: string; zones?: boolean; testId?: string; disabled?: boolean }) {
  const s = useStore();
  const powers = powersOf(s.world!);
  const zoneList = zones ? zonesOf(s.world!) : [];
  return (
    <select value={value ?? ''} disabled={disabled} onChange={(e) => (e.target.value === NEW_ONE ? newPowerNow('polity') : onChange(e.target.value || null))} data-testid={testId}>
      {none !== undefined && <option value="">{none}</option>}
      {none === undefined && !value && <option value="">Choose a power…</option>}
      {powers.map((o, i) => <option key={o.id} value={o.id}>{o.name}{i < 9 ? `   · key ${i + 1}` : ''}</option>)}
      {!powers.length && <option value={NEW_ONE}>+ New power</option>}
      {zoneList.length > 0 && <optgroup label="Neutral zones">{zoneList.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</optgroup>}
    </select>
  );
}

/** (starmap-33) The choice in a list of powers that makes a new one. */
const NEW_ONE = '__new_power__';

const SWEEPS: Array<[number, string]> = [[0, 'One star'], [22, 'Narrow sweep'], [45, 'Wide sweep'], [90, 'Widest sweep']];

/**
 * Whether giving and taking stars now sets the map up (or corrects it), or is a change on the map's
 * date. It applies to every way of giving a star: the Claim tool, the right-click menu, a star's panel.
 * (starmap-34) A small two-way switch beside the date in the top bar, its notes on hover, yellow while changes are made.
 */
export function WhenSwitch() {
  const s = useStore();
  const ev = s.recordEventId ? s.world!.get('event', s.recordEventId) : null;
  if (ev) return <span className="chip when-rec" data-testid="claim-when" title="Every star given or taken goes into the event being recorded">● Into <b>{ev.name}</b></span>;
  return (
    <span className={`seg when-switch${s.claimWhen === 'change' ? ' changing' : ''}`} data-testid="claim-when">
      <button className={s.claimWhen === 'setup' ? 'on' : ''} onClick={() => s.set({ claimWhen: 'setup' })} data-testid="when-setup"
        title="Set up / correct: what you do now is how things stand, from the beginning or from whenever the present state began. Nothing is added to the timeline. Use it to set the map up, and to put right a mistake.">Set up</button>
      <button className={s.claimWhen === 'change' ? 'on change' : ''} onClick={() => s.set({ claimWhen: 'change' })} data-testid="when-change"
        title={`Change on ${fmt(s.time)}: what you do now happens on that date; before it the map stays as it was. The changes of one date are kept together on the timeline as "Border changes" of that date.`}>Change on this date</button>
    </span>
  );
}

export function TerritoryOptions() {
  const s = useStore();
  const w = s.world!;
  const t = s.tool;
  const tool = TERRITORY_TOOLS.find((x) => x.id === t) ?? TERRITORY_TOOLS[0];
  const b = s.borderSettings;
  const scene = s.scene;
  const paint = s.paintValue ? w.get('entity', s.paintValue) : null;
  const power = isPower(paint) ? paint! : null;
  const end = (i: number) => { const m = s.measure[i]; if (!m) return null; if ('starId' in m) { const st = scene.byId.get(m.starId); return st ? { x: st.x, y: st.y, star: st as Star | null, name: st.name } : null; } return { x: m.x, y: m.y, star: null as Star | null, name: 'a place' }; };
  const ma = end(0), mb = end(1);
  const finishLine = () => {
    const id = s.execute((wd) => cmd.addTreatyLine(wd, s.layerId, { points: s.treatyDraft }));
    if (id) s.set({ treatyDraft: [], selection: { kind: 'treaty', id }, focusName: s.focusName + 1 });
  };
  return (
    <>
      <div className="toolbar options" data-testid="tool-options">
        <b className="tool-name">{tool.name}</b>
        {!b.on && <span className="chip warn" data-testid="borders-off">Borders from stars are off <button className="small" onClick={() => s.execute((wd) => cmd.setMapBorders(wd, s.layerId, { on: true }))}>Turn on</button></span>}
        {t === 'claim' && <>
          {power && <span className="swatch big" style={{ background: power.color }} />}
          <label className="inline" title="The power the stars are given to. Keys 1 to 9 choose it, 0 nobody."><PowerSelect value={power?.id ?? null} onChange={(id) => s.set({ paintValue: id })} none="Nobody (release)" testId="claim-power" /></label>
          <span className="seg" title="Held: it is theirs. Occupied: it stays its owner's, under this power's control. Disputed: this power claims it too. Sphere: it lies in this power's sphere of influence, held or not.">
            {CLAIM_SLOTS.map((slot) => <button key={slot} className={s.claim.slot === slot ? 'on' : ''} onClick={() => s.set({ claim: { ...s.claim, slot } })} data-testid={`claim-slot-${slot}`}>{SLOT_WORDS[slot].verb}</button>)}
          </span>
          {s.claim.slot === 'owner' && (
            <label className="check inline" title="Stars somebody already holds are passed over, so a sweep never takes a star from anyone">
              <input type="checkbox" checked={s.claim.onlyFree} onChange={(e) => s.set({ claim: { ...s.claim, onlyFree: e.target.checked } })} data-testid="claim-only-free" /> Only unclaimed
            </label>
          )}
          <select value={s.claim.brush} title="How many stars a drag takes at once" onChange={(e) => s.set({ claim: { ...s.claim, brush: Number(e.target.value) } })} data-testid="claim-sweep">
            {SWEEPS.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
          </select>
        </>}
        {t === 'wave' && (s.gen && (s.gen.recipe.kind === 'wave' || s.gen.recipe.kind === 'retreat')
          ? <span className="muted">{s.planView?.plan.problem ?? s.planView?.plan.name} · set it up in the panel on the right, then <b>Accept</b>.</span>
          : <>
            {power && <span className="swatch big" style={{ background: power.color }} />}
            <label className="inline" title="The power that spreads. Keys 1 to 9 choose it."><PowerSelect value={power?.id ?? null} onChange={(id) => s.set({ paintValue: id })} none="Whoever holds the star" testId="wave-power" /></label>
          </>)}
        {t === 'front' && (s.gen?.recipe.kind === 'front'
          ? <span className="muted">{s.planView?.plan.problem ?? s.planView?.plan.name} · set it up in the panel on the right, then <b>Accept</b>.</span>
          : <>
            {power && <span className="swatch big" style={{ background: power.color }} />}
            <label className="inline" title="The attacker. Keys 1 to 9 choose it.">Attacker <PowerSelect value={power?.id ?? null} onChange={(id) => s.set({ paintValue: id })} none="Whoever holds it" testId="front-power" /></label>
          </>)}
        {t === 'handle' && <>
          <span className="seg">
            <button className={s.newHandle.kind === 'pull' ? 'on' : ''} onClick={() => s.set({ newHandle: { ...s.newHandle, kind: 'pull' } })} title="The chosen power's border reaches out to the handle, as if it held a star there" data-testid="handle-pull">Pull out</button>
            <button className={s.newHandle.kind === 'push' ? 'on' : ''} onClick={() => s.set({ newHandle: { ...s.newHandle, kind: 'push' } })} title="Borders keep away from the handle: a bay, a notch, a hole" data-testid="handle-push">Push away</button>
          </span>
          <label className="inline">{s.newHandle.kind === 'pull' ? 'the border of' : 'the border of'} <PowerSelect value={power?.id ?? null} onChange={(id) => s.set({ paintValue: id })} none={s.newHandle.kind === 'push' ? 'every power' : undefined} testId="handle-power" /></label>
          <label className="inline" title="How far the handle's effect extends">Size <NumberField value={s.newHandle.radius} min={LIMITS.radius[0]} max={LIMITS.radius[1]} step={0.5} onCommit={(n) => s.set({ newHandle: { ...s.newHandle, radius: n } })} testId="handle-size" /> ly</label>
        </>}
        {t === 'treaty' && (s.treatyDraft.length
          ? <span data-testid="treaty-draft">{s.treatyDraft.length} {s.treatyDraft.length === 1 ? 'point' : 'points'} <button className="small" disabled={s.treatyDraft.length < 2} onClick={finishLine} data-testid="treaty-finish">Finish (Enter)</button> <button className="small" onClick={() => s.set({ treatyDraft: [] })}>Cancel (Esc)</button></span>
          : <span className="muted">Click where the line starts. {b.lines.length} {b.lines.length === 1 ? 'treaty line' : 'treaty lines'} on this map.</span>)}
        {(t === 'lasso' || t === 'polygon') && <>
          <label className="inline">Give the area to <PowerSelect value={s.paintValue} onChange={(id) => s.set({ paintValue: id })} none="Nobody (clear it)" zones testId="paint-owner" /></label>
          {t === 'lasso' && <BrushSettings />}
        </>}
        {t === 'measure' && (ma && mb
          ? <span data-testid="measure-result">{ma.name} to {mb.name}: {ma.star && mb.star ? <><b>{starDistance(ma.star, mb.star).toFixed(2)} light-years</b> in space · </> : null}{Math.hypot(ma.x - mb.x, ma.y - mb.y).toFixed(2)} light-years on the map <button className="small" onClick={() => s.set({ measure: [] })}>Clear</button></span>
          : ma && <span className="muted">From {ma.name}</span>)}
      </div>
      <RecordBanner />
    </>
  );
}

/** Finish the treaty line being drawn (Enter, or a double-click on the map). */
export function finishTreatyLine(): void {
  if (store.treatyDraft.length < 2) { store.set({ treatyDraft: [] }); return; }
  const id = store.execute((w) => cmd.addTreatyLine(w, store.layerId, { points: store.treatyDraft }));
  if (id) store.set({ treatyDraft: [], selection: { kind: 'treaty', id }, focusName: store.focusName + 1 });
}

// ------------------------------------------------------------------ the inspector on the right

export function TerritoryInspector() {
  const s = useStore();
  const sel = s.selection;
  const e = sel?.kind === 'entity' ? s.world!.get('entity', sel.id) : null;
  return (
    <aside className="right" data-testid="territory-inspector">
      {s.gen ? <GenPanel /> : <>
      {(!sel || (sel.kind === 'entity' && !e)) && <BordersPanel />}
      {e && isPower(e) && <PowerPanel key={e.id} id={e.id} />}
      {e && isZone(e) && <ZonePanel key={e.id} id={e.id} />}
      {e && !isPower(e) && !isZone(e) && <EntityPanel id={e.id} />}
      {sel?.kind === 'event' && <EventPanel id={sel.id} extra={<EventChanges id={sel.id} />} />}
      {sel?.kind === 'point' && <PlacePanel lon={sel.lon} lat={sel.lat} />}
      {sel?.kind === 'handle' && <HandlePanel key={sel.id} id={sel.id} />}
      {sel?.kind === 'treaty' && <TreatyPanel key={sel.id} id={sel.id} />}
      {sel?.kind === 'alliance' && <AlliancePanel key={sel.id} id={sel.id} />}
      </>}
    </aside>
  );
}

/**
 * A slider with its number beside it. Dragging tries the value on the map at once (a quicker,
 * coarser drawing); letting go saves it as one step. `own` says whether this is the thing's own
 * value (true: with a way back to the map's value) or the map's value showing through (false).
 */
function Slide({ label, title, value, min, max, sliderMax, step, unit, own, onTry, onSave, onReset, testId }: {
  label: string; title: string; value: number; min: number; max: number; sliderMax?: number; step: number; unit?: string;
  own?: boolean; onTry?: (v: number) => void; onSave: (v: number) => void; onReset?: () => void; testId: string;
}) {
  const [live, setLive] = useState<number | null>(null);
  const shown = live ?? value;
  const save = (v: number) => { setLive(null); if (v !== value) onSave(v); previewBorders(null); };
  const top = sliderMax ?? max;
  return (
    <div className="slide" title={title}>
      <div className="slide-head">
        <span>{label}</span>
        {own === false && <span className="muted">the map's value</span>}
        {own === true && onReset && <button className="link" onClick={onReset} title="Reset: back to the map's value" data-testid={`${testId}-reset`}>↺ Reset</button>}
      </div>
      <div className="slide-row">
        <input type="range" min={min} max={top} step={step} value={Math.min(shown, top)}
          onChange={(e) => { const v = Number(e.target.value); setLive(v); onTry?.(v); }}
          onPointerUp={() => live !== null && save(live)} onKeyUp={() => live !== null && save(live)} onBlur={() => live !== null && save(live)} data-testid={testId} />
        <NumberField value={Number(shown.toFixed(2))} min={min} max={max} step={step} onCommit={save} testId={`${testId}-number`} />
        <span className="unit muted">{unit ?? ''}</span>
      </div>
    </div>
  );
}

const SHAPE_SLIDES: Array<{ key: keyof PowerShape; label: string; title: string; sliderMax?: number; step: number; unit?: string }> = [
  { key: 'reach', label: 'Reach', title: 'How far control extends round each held star, in light-years. A lone star gets a circle of exactly this size.', sliderMax: 20, step: 0.1, unit: 'ly' },
  { key: 'roundness', label: 'Roundness', title: 'Low: the border hugs each star, with bays and fingers. High: one calm outline with the hollows filled in.', step: 0.01 },
  { key: 'bridging', label: 'Bridging', title: 'Low: stars join into one territory only where their reaches touch. High: nearby clusters join readily, across wider gaps.', step: 0.01 },
  { key: 'strength', label: 'Strength', title: 'Where the reaches of two powers overlap, the stronger one takes more of the overlap. 1 is even. It never takes a star, or the ground right beside one.', sliderMax: 3, step: 0.05 },
  { key: 'tidy', label: 'Tidying', title: 'Drops pieces smaller than this: detached scraps and enclosed pockets under this many square light-years are tidied away. 0 keeps every scrap.', sliderMax: 40, step: 0.5, unit: 'square light-years' },
];

/** Nothing selected: the borders of the whole map. */
function BordersPanel() {
  const s = useStore();
  const w = s.world!;
  const space = w.get('map_space', s.spaceId)!;
  const b = s.borderSettings;
  const scene = s.borders;
  const powers = powersOf(w);
  const held = s.engine && s.layerId ? [...s.engine.claimState(s.layerId, s.time).stars.values()].filter((c) => c.owner).length : 0;
  const set = (patch: cmd.MapBorderPatch) => s.execute((wd) => cmd.setMapBorders(wd, s.layerId, patch));
  if (!s.layerId) return <div className="panel"><h3>Borders</h3><div className="muted">This map has no layer for countries.</div></div>;
  const steps = (
    <ol className="steps">
      <li>Make the <b>powers</b> in the list on the left.</li>
      <li>Pick <b>Claim stars</b> <span className="kbd">C</span>, press a power's number, and click or sweep across its stars. The border draws itself.</li>
      <li>Shape it with the sliders: here for every power, or in a power's own panel.</li>
      <li>To make history, move the date, choose <b>Change on this date</b> beside the date at the top, and claim again.</li>
      <li>Or let a tool write it: <span className="nowrap"><b>Wave</b> <span className="kbd">W</span>,</span> <span className="nowrap"><b>War front</b> <span className="kbd">F</span>,</span> or the buttons in a power's panel.</li>
    </ol>
  );
  // (starmap-27) Until a power exists: a short start, the settings folded away (they unfold with the first power).
  const settings = (
    <>
      <label className="check" title="On: every power's border is worked out from the stars it holds, and follows them as they change hands. Off: only areas drawn by hand are shown, as on a planet.">
        <input type="checkbox" checked={b.on} onChange={(e) => set({ on: e.target.checked })} data-testid="borders-on" /> Work borders out from the stars each power holds
      </label>
      {b.on ? <>
        <div className="stat column" data-testid="borders-summary">
          <div><b>{scene?.powers.length ?? 0}</b> of {powers.length} {powers.length === 1 ? 'power holds' : 'powers hold'} territory on <span className="nowrap">{fmt(s.time)}</span></div>
          <div><b>{held}</b> of {s.scene.stars.length.toLocaleString()} stars are held</div>
        </div>
        <h4>Every power starts from</h4>
        {SHAPE_SLIDES.filter((d) => d.key !== 'strength').map((d) => (
          <Slide key={d.key} label={d.label} title={d.title} value={b.defaults[d.key]} min={LIMITS[d.key][0]} max={LIMITS[d.key][1]} sliderMax={d.sliderMax} step={d.step} unit={d.unit}
            onTry={(v) => previewBorders((x) => { x.defaults = { ...x.defaults, [d.key]: v }; })} onSave={(v) => set({ [d.key]: v })} testId={`map-${d.key}`} />
        ))}
        <div className="muted small-note">A power can set any of these for itself: select it in the list on the left.</div>
        <h4>Between neighbours</h4>
        <Slide label="Gap" title="An empty strip this wide is left between any two neighbouring powers, unless the two set their own. 0: their borders touch." value={b.gap} min={LIMITS.gap[0]} max={LIMITS.gap[1]} sliderMax={6} step={0.1} unit="ly"
          onTry={(v) => previewBorders((x) => { x.gap = v; })} onSave={(v) => set({ gap: v })} testId="map-gap" />
        <h4>Important stars reach further</h4>
        {/* (starmap-144) Sliders with a unit, as every other border value. */}
        <Slide label="Major stars" title="How many times further a major star reaches than an ordinary one" value={b.rankReach[1]} min={LIMITS.rankReach[0]} max={LIMITS.rankReach[1]} step={0.1} unit="× reach"
          onTry={(v) => previewBorders((x) => { x.rankReach = [x.rankReach[0], v, x.rankReach[2]]; })} onSave={(n) => set({ rankReach: [b.rankReach[0], n, b.rankReach[2]] })} testId="map-rank-major" />
        <Slide label="Capitals" title="How many times further a capital reaches than an ordinary star" value={b.rankReach[2]} min={LIMITS.rankReach[0]} max={LIMITS.rankReach[1]} step={0.1} unit="× reach"
          onTry={(v) => previewBorders((x) => { x.rankReach = [x.rankReach[0], x.rankReach[1], v]; })} onSave={(n) => set({ rankReach: [b.rankReach[0], b.rankReach[1], n] })} testId="map-rank-capital" />
        <h4>Known space</h4>
        <label title="Stars beyond the edge of known space are dimmed and lose their names, and the edge is drawn as a dotted line. How far each power has charted is set in its own panel.">Show the edge of
          <select value={b.known ?? ''} onChange={(e) => set({ known: e.target.value || null })} data-testid="map-known">
            <option value="">nothing (every star is known)</option>
            <option value="all">what all the powers have charted</option>
            {powers.map((p) => <option key={p.id} value={p.id}>what {p.name} has charted</option>)}
          </select>
        </label>
        {b.known && !powers.some((p) => (b.powers[p.id]?.known ?? 0) > 0 && (b.known === 'all' || b.known === p.id)) && <div className="muted small-note">No distance is set yet: open a power and give it a “Known space” distance.</div>}
        <h4>How changes of border look</h4>
        <MapChangeLook />
        <div className="muted small-note">Any event can have its own: select it on the timeline.</div>
      </> : <p className="muted">Only areas drawn by hand are shown, as on a planet. Stars keep whoever holds them, so the borders return as they were when this is switched back on.</p>}
    </>
  );
  return (
    <div className="panel" data-testid="borders-panel">
      {/* (starmap-24) Once the map has a power, the steps are behind a small ? beside the heading. */}
      <h3>Borders of {space.name}{powers.length > 0 && <Help label="How to work">{steps}</Help>}</h3>
      {powers.length ? settings : <>
        <p data-testid="borders-begin">Make a power to begin.</p>
        <div className="buttons"><button className="primary" onClick={() => newPowerNow('polity')} data-testid="borders-new-power">+ Power</button></div>
        {steps}
        <details className="more-fold" data-testid="borders-settings-fold"><summary>Border settings</summary>{settings}</details>
      </>}
    </div>
  );
}

/** The events in which a power gains or loses stars or areas, in order of date. */
function historyOf(w: NonNullable<typeof store.world>, id: string) {
  const ids = new Set<string>();
  for (const f of w.all('effect')) {
    if (f.kind === 'claim') { const r = parseJSON<Partial<ClaimResolution>>(f.resolution, {}); if (Array.isArray(r.stars) && r.stars.some(([, , v]) => v === id)) ids.add(f.event_id); }
    else if (parseJSON<Resolution>(f.resolution, { set: [] }).set?.some(([, v]) => v === id)) ids.add(f.event_id);
  }
  return [...ids].map((e) => w.get('event', e)).filter((e): e is NonNullable<typeof e> => !!e).sort((a, c) => a.start_day - c.start_day || a.start_ms - c.start_ms);
}

function EventRows({ events }: { events: ReturnType<typeof historyOf> }) {
  const s = useStore();
  return (
    <>
      {events.map((ev) => (
        <div key={ev.id} className="row" onClick={() => s.set({ selection: { kind: 'event', id: ev.id }, time: ev.id === BASE_EVENT_ID ? s.time : fromStore(ev.start_day, ev.start_ms) })}>
          {ev.id === BASE_EVENT_ID ? 'From the beginning (set-up)' : <><span className="date">{fmt(fromStore(ev.start_day, ev.start_ms))}</span> {ev.name}</>}
        </div>
      ))}
      {!events.length && <div className="muted">None yet.</div>}
    </>
  );
}

function PowerPanel({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!;
  const e = w.get('entity', id)!;
  const [notes, setNotes] = useState(e.notes);
  useEffect(() => setNotes(e.notes), [id, e.notes]);
  const focusKey = useFocusRequest();
  const b = s.borderSettings;
  const pb = b.powers[id] ?? {};
  const shape = shapeOf(b, id);
  const scene = s.borders;
  const mine = scene?.powerById.get(id);
  const stars = s.engine && s.layerId ? [...s.engine.claimState(s.layerId, s.time).stars.values()].filter((c) => c.owner === id).length : 0;
  const set = (patch: cmd.PowerBorderPatch) => s.execute((wd) => cmd.setPowerBorder(wd, s.layerId, id, patch));
  const tryIt = (key: string, v: number) => previewBorders((x) => { x.powers[id] = { ...x.powers[id], [key]: v }; });
  const neighbours = scene ? neighboursOf(scene, id) : [];
  return (
    <div className="panel" data-testid="entity-panel">
      <h3 className="name-head" title="Click to rename"><span className="swatch big" style={{ background: e.color }} /><TextField value={e.name} onCommit={(name) => s.execute((wd) => cmd.updateEntity(wd, id, { name }))} testId="power-name" focusKey={focusKey} /></h3>
      <div className="two">
        <label>Colour<input type="color" value={e.color} onChange={(ev) => s.execute((wd) => cmd.updateEntity(wd, id, { color: ev.target.value }))} data-testid="power-colour" /></label>
        <label>Kind<select value={e.type_id} onChange={(ev) => s.execute((wd) => cmd.updateEntity(wd, id, { type_id: ev.target.value }))}><option value="polity">Country or territory</option><option value="faction">Faction or organisation</option></select></label>
      </div>
      <div className="stat column" data-testid="power-facts">
        <div>On {fmt(s.time)}: holds <b>{stars}</b> {stars === 1 ? 'star' : 'stars'}</div>
        {b.on && <div>{mine ? <>about <b>{Math.round(mine.territory.area).toLocaleString()}</b> square light-years on the map</> : 'no territory'}</div>}
      </div>
      <div className="buttons">
        <button onClick={() => s.set({ paintValue: id, tool: 'claim', claim: { ...s.claim, slot: 'owner' } })} data-testid="power-claim">Claim stars for {e.name}</button>
        <button onClick={() => s.set({ paintValue: id, tool: 'lasso' })} title="Give it an area whatever stars lie in it">Draw an area</button>
      </div>
      <h4>Change it over time</h4>
      <div className="buttons" data-testid="power-changes">
        <button onClick={() => startChange('wave', id)} title="It spreads from a star, taking the stars around it nearest first, each on its own date" data-testid="power-wave">Expand (wave)…</button>
        <button onClick={() => startChange('retreat', id)} title="It falls back towards a star, letting go of the furthest stars first" data-testid="power-retreat">Fall back…</button>
        <button onClick={() => { s.set({ paintValue: id, tool: 'front' }); s.toast('Drag an arrow on the map, the way the attack goes.', 'info', undefined, { while: () => store.tool === 'front' && store.paintValue === id }); }} title="It attacks along arrows you draw: stars fall in the order the front reaches them" data-testid="power-front">Attack (war front)…</button>
        <button onClick={() => startChange('split', id)} title="Some of its stars become a new power, or join another" data-testid="power-split">Split off stars…</button>
        <button onClick={() => startChange('merge', id)} title="It and another power become one" data-testid="power-merge">Merge with…</button>
        <button onClick={() => startChange('reach', id)} title="Its border swells or shrinks from a date on, with no star changing hands" data-testid="power-reach-change">Change its reach…</button>
      </div>
      {b.on && <>
        {/* (starmap-37) The border's five sliders and what lies beyond it, each under a heading that opens with a click. */}
        <details className="more-fold" data-testid="power-border-fold"><summary>Its border</summary>
        {SHAPE_SLIDES.map((d) => (
          <Slide key={d.key} label={d.label} title={d.title} value={shape[d.key]} min={LIMITS[d.key][0]} max={LIMITS[d.key][1]} sliderMax={d.sliderMax} step={d.step} unit={d.unit}
            own={d.key === 'strength' ? undefined : pb[d.key] !== undefined} onTry={(v) => tryIt(d.key, v)} onSave={(v) => set({ [d.key]: v })} onReset={() => set({ [d.key]: null })} testId={`power-${d.key}`} />
        ))}
        </details>
        <details className="more-fold" data-testid="power-beyond-fold"><summary>Beyond its border</summary>
        <Slide label="Sphere of influence" title="Soft control this far beyond its border, drawn as a dashed line in its colour. 0: none. Single stars are put in its sphere with the Claim tool." value={pb.sphere ?? 0} min={0} max={LIMITS.sphere[1]} sliderMax={15} step={0.1} unit="ly"
          onTry={(v) => tryIt('sphere', v)} onSave={(v) => set({ sphere: v })} testId="power-sphere" />
        <Slide label="Known space" title="How far beyond its stars it has charted. Used when the map shows the edge of known space (set with nothing selected)." value={pb.known ?? 0} min={0} max={LIMITS.known[1]} sliderMax={60} step={0.5} unit="ly"
          onTry={(v) => tryIt('known', v)} onSave={(v) => set({ known: v })} testId="power-known" />
        <label className="check" title="Its territory is not drawn. It keeps its stars, and they still hold their ground against its neighbours."><input type="checkbox" checked={!!pb.hidden} onChange={(ev) => set({ hidden: ev.target.checked })} data-testid="power-hidden" /> Hide its territory</label>
        <label className="check" title="Nothing can be taken from it or given to it until it is unlocked."><input type="checkbox" checked={!!pb.locked} onChange={(ev) => set({ locked: ev.target.checked })} data-testid="power-locked" /> Locked: what it holds cannot be changed</label>
        </details>
        <h4>Neighbours</h4>
        {neighbours.map((nid) => {
          const n = w.get('entity', nid);
          if (!n) return null;
          const pair = b.pairs[pairKey(id, nid)] ?? {};
          const pset = (patch: Parameters<typeof cmd.setPairBorder>[4]) => s.execute((wd) => cmd.setPairBorder(wd, s.layerId, id, nid, patch));
          return (
            <div key={nid} className="neighbour" data-testid="neighbour-row">
              <div className="row plain nowrap">
                <span className="swatch" style={{ background: n.color }} /><span className="grow ellipsis"><a onClick={() => s.set({ selection: { kind: 'entity', id: nid } })}>{n.name}</a></span>
                <Slide label="Gap" title="The empty strip kept between these two, in light-years" value={pair.gap ?? b.gap} min={0} max={LIMITS.gap[1]} sliderMax={6} step={0.1} unit="ly" own={pair.gap !== undefined} onSave={(g) => pset({ gap: g })} onReset={() => pset({ gap: null })} testId="pair-gap" />
              </div>
              <div className="row plain nowrap sub">
                <label className="check" title="The strip between them is drawn as a neutral zone, with a name if you give it one"><input type="checkbox" checked={!!pair.neutral} onChange={(ev) => pset({ neutral: ev.target.checked, ...(ev.target.checked && !(pair.gap ?? b.gap) ? { gap: 1 } : {}) })} data-testid="pair-neutral" /> Neutral zone</label>
                {pair.neutral && <TextField value={pair.name ?? ''} allowEmpty placeholder="Its name" onCommit={(name) => pset({ name })} testId="pair-name" />}
                
              </div>
            </div>
          );
        })}
        {!neighbours.length && <div className="muted">No other power's territory lies beside it on this date.</div>}
      </>}
      <h4>History</h4>
      <EventRows events={historyOf(w, id)} />
      <label>Notes<textarea rows={4} value={notes} onChange={(ev) => setNotes(ev.target.value)} onBlur={() => notes !== e.notes && s.execute((wd) => cmd.updateEntity(wd, id, { notes }))} data-keep="" /></label>
      <button className="danger" onClick={() => deleteNow(e.name, (wd) => cmd.deleteEntity(wd, id))} title="Its stars are released from that moment on; events that refer to it are flagged in History Health. Undo brings it back." data-testid="power-delete">Delete this power</button>
    </div>
  );
}

function ZonePanel({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!;
  const e = w.get('entity', id)!;
  const focusKey = useFocusRequest();
  const drawn = s.borders?.zones.some((z) => z.id === id);
  return (
    <div className="panel" data-testid="zone-panel">
      <h3><span className="swatch big" style={{ background: e.color }} /> {e.name}</h3>
      <label>Name<TextField value={e.name} onCommit={(name) => s.execute((wd) => cmd.updateEntity(wd, id, { name }))} testId="zone-name" focusKey={focusKey} /></label>
      <label>Colour<input type="color" value={e.color} onChange={(ev) => s.execute((wd) => cmd.updateEntity(wd, id, { color: ev.target.value }))} /></label>
      <div className="stat">{drawn ? `It has an area on ${fmt(s.time)}. No border crosses its edge.` : `It has no area on ${fmt(s.time)} yet.`}</div>
      <div className="buttons">
        <button onClick={() => s.set({ paintValue: id, tool: 'lasso' })} data-testid="zone-draw">Draw its area</button>
        <button onClick={() => s.set({ paintValue: id, tool: 'polygon' })}>Draw it point by point</button>
      </div>
      <p className="muted">A neutral zone is an area nobody may hold: a demilitarised strip, a quarantine, a nebula. Draw it like any area; to remove part of it, draw over that part for “Nobody”. A neutral strip <i>between two powers</i> needs no drawing: open either power and tick “Neutral zone” beside its neighbour.</p>
      <h4>History</h4>
      <EventRows events={historyOf(w, id)} />
      <button className="danger" onClick={() => deleteNow(e.name, (wd) => cmd.deleteEntity(wd, id))} data-testid="zone-delete">Delete this zone</button>
    </div>
  );
}

/** A place on the map: the star there and who holds it, or whose territory the empty place lies in. */
function PlacePanel({ lon, lat }: { lon: number; lat: number }) {
  const s = useStore();
  const w = s.world!;
  const cfg = starMapSettings(w.get('map_space', s.spaceId))!;
  const scene = s.scene;
  const [px, py] = lonLatToPlane(lon, lat);
  const near = nearestStar(shownStars(scene, cfg), px, py, Infinity);
  const away = near ? Math.hypot(near.x - px, near.y - py) : Infinity;
  const star = near && away < 0.05 ? near : null;
  const b = s.borderSettings;
  const inside = holderAt(px, py);
  const insideOf = inside ? w.get('entity', inside) : null;
  const paint = s.paintValue ? w.get('entity', s.paintValue) : null;
  const addHandle = (kind: 'pull' | 'push', power: string | null) => {
    const id = s.execute((wd) => cmd.addHandle(wd, s.layerId, { x: px, y: py, power, kind, radius: s.newHandle.radius }));
    if (id) s.set({ selection: { kind: 'handle', id } });
  };
  if (!s.layerId) return null;
  if (!star) {
    return (
      <div className="panel" data-testid="point-panel">
        <h3>Place</h3>
        <div className="muted">{Math.hypot(px, py).toFixed(2)} light-years from {scene.centre ? scene.centre.name : 'the centre of the map'} on the map</div>
        <div className="stat" data-testid="point-owner">On {fmt(s.time)}: {insideOf ? <>in the territory of <span className="swatch" style={{ background: insideOf.color }} /> <b>{insideOf.name}</b></> : <b>nobody's</b>}</div>
        {insideOf && <button onClick={() => s.set({ selection: { kind: 'entity', id: insideOf.id }, paintValue: isPower(insideOf) || isZone(insideOf) ? insideOf.id : s.paintValue })}>Open {insideOf.name}</button>}
        {near && <div className="stat column" data-testid="point-star"><div>Nearest star: <b>{near.name}</b>, {away.toFixed(2)} light-years from here on the map</div></div>}
        {b.on && <>
          <h4>Shape the border here</h4>
          <div className="buttons column">
            {isPower(paint) && <button onClick={() => addHandle('pull', paint!.id)} data-testid="place-pull">Pull the chosen power’s border ({paint!.name}) out to here</button>}
            <button onClick={() => addHandle('push', null)} data-testid="place-push">Push every border away from here</button>
          </div>
          {!isPower(paint) && <div className="muted small-note">To pull a border out to here, first choose the power in the list on the left.</div>}
        </>}
      </div>
    );
  }
  const c = claimOf(star.id);
  const owner = c.owner ? w.get('entity', c.owner) : null;
  const own = b.stars[star.id] ?? {};
  const history = s.engine!.claimHistory(s.layerId, star.id, 'owner');
  return (
    <div className="panel" data-testid="point-panel">
      <h3><span className="dot big" style={{ background: STAR_COLOURS[star.cls] }} /> {star.name}</h3>
      <div className="muted">{star.rank > 0 ? `${STAR_RANKS[star.rank]} · ` : ''}{Math.hypot(px, py).toFixed(2)} light-years from {scene.centre && scene.centre.id !== star.id ? scene.centre.name : 'the centre of the map'}</div>
      <div className="stat" data-testid="point-owner">On {fmt(s.time)}: {owner ? <>held by <span className="swatch" style={{ background: owner.color }} /> <b>{owner.name}</b></> : insideOf ? <>not claimed, inside the territory of <b>{insideOf.name}</b></> : <b>held by nobody</b>}</div>
      <h4>Who holds it</h4>
      {CLAIM_SLOTS.map((slot) => (
        <label key={slot} title={slot === 'owner' ? 'Whose star it is' : slot === 'occupier' ? 'It stays its owner\'s, under this power\'s control: drawn in the owner\'s colour with the occupier\'s stripes' : slot === 'rival' ? 'This power claims it too: drawn with broad stripes of both colours' : 'It lies in this power\'s sphere of influence, whoever holds it'}>
          {SLOT_WORDS[slot].name}
          <PowerSelect value={c[slot]} disabled={(slot === 'occupier' || slot === 'rival') && !c.owner} onChange={(v) => giveStars([star.id], v, slot)} none={slot === 'owner' ? 'Nobody' : '—'} testId={`star-${slot}`} />
        </label>
      ))}
      <div className="muted small-note">{s.recordEventId ? 'Changes here go into the event being recorded.' : s.claimWhen === 'change' ? `Changes here happen on ${fmt(s.time)} (chosen at the top of the list on the left).` : 'Changes here set up or correct how things stand (chosen at the top of the list on the left).'}</div>
      {owner && b.on && <>
        <h4>This star's own border</h4>
        <Slide label="Reach" title="How far control extends round this one star, where it should differ from the rest of its holder's stars." value={own.reach ?? shapeOf(b, owner.id).reach} min={LIMITS.reach[0]} max={LIMITS.reach[1]} sliderMax={20} step={0.1} unit="ly" own={own.reach !== undefined}
          onTry={(v) => previewBorders((x) => { x.stars[star.id] = { ...x.stars[star.id], reach: v }; })} onSave={(v) => s.execute((wd) => cmd.setStarBorder(wd, s.layerId, [star.id], { reach: v }))} onReset={() => s.execute((wd) => cmd.setStarBorder(wd, s.layerId, [star.id], { reach: null }))} testId="star-reach" />
        <Slide label="Strength" title="How firmly this star holds its ground where its reach overlaps a neighbour's. 1 is even." value={own.strength ?? 1} min={LIMITS.strength[0]} max={LIMITS.strength[1]} sliderMax={3} step={0.05} own={own.strength !== undefined}
          onTry={(v) => previewBorders((x) => { x.stars[star.id] = { ...x.stars[star.id], strength: v }; })} onSave={(v) => s.execute((wd) => cmd.setStarBorder(wd, s.layerId, [star.id], { strength: v }))} onReset={() => s.execute((wd) => cmd.setStarBorder(wd, s.layerId, [star.id], { strength: null }))} testId="star-strength" />
        {star.rank > 0 && <div className="muted small-note">As a {STAR_RANKS[star.rank].toLowerCase()} it reaches {tidyNumber(b.rankReach[star.rank])} times further: {tidyNumber(starReach(b, star, owner.id))} light-years in all.</div>}
      </>}
      <h4>History</h4>
      {history.map((h, i) => {
        const who = h.value ? w.get('entity', h.value) : null;
        const ev = w.get('event', h.eventId);
        return (
          <div key={i} className="row" onClick={() => ev && s.set({ selection: { kind: 'event', id: ev.id }, time: ev.id === BASE_EVENT_ID ? s.time : h.t })} data-testid="star-history-row">
            <span className="date">{ev?.id === BASE_EVENT_ID ? 'From the beginning' : fmt(h.t)}</span> {who ? <><span className="swatch" style={{ background: who.color }} /> {who.name}</> : 'released'}
          </div>
        );
      })}
      {!history.length && <div className="muted">Nobody has ever held it.</div>}
      <button className="link" onClick={() => { s.setStarMode('stars'); s.selectStars([star.id]); }} data-testid="point-open-star">Open {star.name} in Stars mode</button>
    </div>
  );
}

function StoredDate({ label, value, onChange, testId }: { label: string; value: StoredInstant | undefined; onChange: (v: StoredInstant) => void; testId?: string }) {
  return <label>{label}<DateField value={value ? fromStore(value[0], value[1]) : null} allowEmpty placeholder="(no limit)" onChange={(t) => onChange(t ? toStore(t) : null)} testId={testId} /></label>;
}

/** When something with dates is in force, in words. */
function inForceText(d: { from?: StoredInstant; until?: StoredInstant }, now: Parameters<typeof inForce>[1]): string {
  if (inForce(d, now)) return `In force on ${fmt(now)}.`;
  const from = d.from ? fromStore(d.from[0], d.from[1]) : null;
  return from && compare(now, from) < 0 ? `Not yet in force on ${fmt(now)}.` : `No longer in force on ${fmt(now)}.`;
}

function HandlePanel({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!;
  const h = s.borderSettings.handles.find((x) => x.id === id);
  if (!h) return null;
  const up = (patch: Parameters<typeof cmd.updateHandle>[3]) => s.execute((wd) => cmd.updateHandle(wd, s.layerId, id, patch));
  const powers = powersOf(w);
  return (
    <div className="panel" data-testid="handle-panel">
      <h3>◈ Border handle</h3>
      <div className="muted small-note">{handleName(w, h)}. {inForceText(h, s.time)} Drag it on the map to move it.</div>
      <label>What it does</label>
      <div className="seg fill">
        <button className={h.kind === 'pull' ? 'on' : ''} onClick={() => h.kind !== 'pull' && up({ kind: 'pull', power: h.power ?? powers[0]?.id ?? null })} data-testid="handle-kind-pull">Pulls a border out</button>
        <button className={h.kind === 'push' ? 'on' : ''} onClick={() => h.kind !== 'push' && up({ kind: 'push' })} data-testid="handle-kind-push">Pushes borders away</button>
      </div>
      <label>{h.kind === 'pull' ? 'Whose border it pulls' : 'Whose border it pushes'}
        <PowerSelect value={h.power} onChange={(v) => up({ power: v })} none={h.kind === 'push' ? 'Every power\'s' : undefined} testId="handle-of" />
      </label>
      <Slide label="Size" title="How far the handle's effect extends, in light-years" value={h.radius} min={LIMITS.radius[0]} max={LIMITS.radius[1]} sliderMax={20} step={0.1} unit="ly"
        onTry={(v) => previewBorders((x) => { x.handles = x.handles.map((o) => (o.id === id ? { ...o, radius: v } : o)); })} onSave={(v) => up({ radius: v })} testId="handle-radius" />
      <h4>Position (light-years)</h4>
      <div className="two">
        <label>Across<NumberField value={Number(h.x.toFixed(3))} step={0.5} onCommit={(n) => up({ x: n })} testId="handle-x" /></label>
        <label>Up<NumberField value={Number(h.y.toFixed(3))} step={0.5} onCommit={(n) => up({ y: n })} testId="handle-y" /></label>
      </div>
      <h4>When it applies</h4>
      <div className="two">
        <StoredDate label="From" value={h.from} onChange={(v) => up({ from: v })} testId="handle-from" />
        <StoredDate label="Until" value={h.until} onChange={(v) => up({ until: v })} testId="handle-until" />
      </div>
      <div className="muted small-note">Leave both empty for a handle that always applies.</div>
      <button className="danger" onClick={() => { s.execute((wd) => cmd.deleteHandle(wd, s.layerId, id)); }} data-testid="handle-delete">Delete this handle</button>
    </div>
  );
}

function TreatyPanel({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!;
  const l = s.borderSettings.lines.find((x) => x.id === id);
  const focusKey = useFocusRequest();
  if (!l) return null;
  const up = (patch: Parameters<typeof cmd.updateTreatyLine>[3]) => s.execute((wd) => cmd.updateTreatyLine(wd, s.layerId, id, patch));
  const powers = powersOf(w);
  const bound = l.powers === 'all' ? null : new Set(l.powers);
  let length = 0;
  for (let i = 1; i < l.points.length; i++) length += Math.hypot(l.points[i][0] - l.points[i - 1][0], l.points[i][1] - l.points[i - 1][1]);
  return (
    <div className="panel" data-testid="treaty-panel">
      <h3>╱ {l.name}</h3>
      <label>Name<TextField value={l.name} onCommit={(name) => up({ name })} testId="treaty-name" focusKey={focusKey} /></label>
      <div className="muted small-note">{l.points.length} points, {length.toFixed(1)} light-years long. {inForceText(l, s.time)} Drag its points on the map to reshape it.</div>
      <h4>Who may not cross it</h4>
      <label className="check"><input type="radio" checked={!bound} onChange={() => up({ powers: 'all' })} data-testid="treaty-all" /> Every power</label>
      <label className="check"><input type="radio" checked={!!bound} onChange={() => up({ powers: powers.slice(0, 2).map((p) => p.id) })} data-testid="treaty-some" /> Only these</label>
      {bound && powers.map((p) => (
        <label key={p.id} className="check indent"><input type="checkbox" checked={bound.has(p.id)} onChange={(e) => up({ powers: powers.filter((q) => (q.id === p.id ? e.target.checked : bound.has(q.id))).map((q) => q.id) })} /><span className="swatch" style={{ background: p.color }} /> {p.name}</label>
      ))}
      <h4>When it applies</h4>
      <div className="two">
        <StoredDate label="From" value={l.from} onChange={(v) => up({ from: v })} testId="treaty-from" />
        <StoredDate label="Until" value={l.until} onChange={(v) => up({ until: v })} testId="treaty-until" />
      </div>
      <div className="muted small-note">A treaty signed in 2310 starts in 2310: before that date the borders ignore the line.</div>
      <div className="buttons"><button onClick={() => startCession(id)} title="Every star on one side of the line passes from one power to another on a date: a cession" data-testid="treaty-cede">Hand over the stars across this line…</button></div>
      <button className="danger" onClick={() => { s.execute((wd) => cmd.deleteTreatyLine(wd, s.layerId, id)); }} data-testid="treaty-delete">Delete this treaty line</button>
    </div>
  );
}

function AlliancePanel({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!;
  const a = s.borderSettings.alliances.find((x) => x.id === id);
  const focusKey = useFocusRequest();
  if (!a) return null;
  const up = (patch: Parameters<typeof cmd.updateAlliance>[3]) => s.execute((wd) => cmd.updateAlliance(wd, s.layerId, id, patch));
  const powers = powersOf(w);
  const members = new Set(a.members);
  return (
    <div className="panel" data-testid="alliance-panel">
      <h3><span className="swatch big" style={{ background: a.color }} /> {a.name}</h3>
      <label>Name<TextField value={a.name} onCommit={(name) => up({ name })} testId="alliance-name" focusKey={focusKey} /></label>
      <label>Colour of its outline<input type="color" value={a.color} onChange={(e) => up({ color: e.target.value })} data-testid="alliance-colour" /></label>
      <div className="muted small-note">One outline is drawn round all its members, just outside their own borders, with its name at the top. {inForceText(a, s.time)}</div>
      <h4>Members</h4>
      {powers.map((p) => (
        <label key={p.id} className="check"><input type="checkbox" checked={members.has(p.id)} onChange={(e) => up({ members: powers.filter((q) => (q.id === p.id ? e.target.checked : members.has(q.id))).map((q) => q.id) })} data-testid="alliance-member" /><span className="swatch" style={{ background: p.color }} /> {p.name}</label>
      ))}
      {!powers.length && <div className="muted">There are no powers yet.</div>}
      <h4>When it exists</h4>
      <div className="two">
        <StoredDate label="From" value={a.from} onChange={(v) => up({ from: v })} testId="alliance-from" />
        <StoredDate label="Until" value={a.until} onChange={(v) => up({ until: v })} testId="alliance-until" />
      </div>
      <button className="danger" onClick={() => { s.execute((wd) => cmd.deleteAlliance(wd, s.layerId, id)); }} data-testid="alliance-delete">Delete this alliance</button>
    </div>
  );
}

// ------------------------------------------------------------------ the right-click menu

/** Right-click in Territory mode: give the star under the pointer to a power, or shape the border at an empty place. */
export function ClaimContextMenu() {
  const s = useStore();
  const w = s.world!;
  const ref = useRef<HTMLDivElement | null>(null);
  const m = s.contextMenu!;
  const star = m.starId ? s.scene.byId.get(m.starId) ?? null : null;
  const close = () => s.set({ contextMenu: null });
  useEffect(() => {
    const el = ref.current, wrap = el?.parentElement;
    if (!el || !wrap) return;
    const over = (v: number, size: number, room: number) => (v + size > room ? Math.max(4, v - size) : v);
    el.style.left = `${over(m.x, el.offsetWidth, wrap.clientWidth)}px`;
    el.style.top = `${over(m.y, el.offsetHeight, wrap.clientHeight)}px`;
  });
  const act = (fn: () => void) => () => { fn(); close(); };
  const powers = powersOf(w);
  const paint = s.paintValue ? w.get('entity', s.paintValue) : null;
  const b = s.borderSettings;
  if (!star) {
    const addHandle = (kind: 'pull' | 'push', power: string | null) => {
      if (!m.at) return;
      const id = s.execute((wd) => cmd.addHandle(wd, s.layerId, { x: m.at![0], y: m.at![1], power, kind, radius: s.newHandle.radius }));
      if (id) s.set({ selection: { kind: 'handle', id } });
    };
    return (
      <div className="ctx-menu" ref={ref} style={{ left: m.x, top: m.y }} data-testid="star-menu" onContextMenu={(e) => e.preventDefault()}>
        {b.on && m.at && isPower(paint) && <button onClick={act(() => addHandle('pull', paint!.id))} data-testid="menu-pull">Pull the chosen power’s border ({paint!.name}) out to here</button>}
        {b.on && m.at && <button onClick={act(() => addHandle('push', null))} data-testid="menu-push">Push every border away from here</button>}
        {m.at && <button onClick={act(() => s.set({ tool: 'treaty' as Tool, treatyDraft: [m.at!] }))}>Start a treaty line here</button>}
        <button onClick={act(() => s.goHome())}>Show the whole map</button>
      </div>
    );
  }
  const c = claimOf(star.id);
  const owner = c.owner ? w.get('entity', c.owner) : null;
  const slotRow = (slot: ClaimSlot) => (
    <div className="ctx-row" key={slot}><span>{SLOT_WORDS[slot].name}</span>
      <PowerSelect value={c[slot]} onChange={(v) => { giveStars([star.id], v, slot); close(); }} none="—" testId={`menu-${slot}`} />
    </div>
  );
  return (
    <div className="ctx-menu" ref={ref} style={{ left: m.x, top: m.y }} data-testid="star-menu" onContextMenu={(e) => e.preventDefault()}>
      <div className="ctx-head">{star.name} <span className="muted">· {owner ? owner.name : 'nobody\'s'}</span></div>
      <div className="ctx-label">Give to{s.recordEventId ? ' (recorded into the event)' : s.claimWhen === 'change' ? ` on ${fmt(s.time)}` : ''}</div>
      <div className="ctx-scroll">
        {powers.map((p, i) => (
          <button key={p.id} onClick={act(() => giveStars([star.id], p.id))} data-testid="menu-give">
            <span className="tick">{c.owner === p.id ? '✓' : ''}</span><span className="swatch" style={{ background: p.color }} /> <span className="grow">{p.name}</span>{i < 9 && <span className="kbd">{i + 1}</span>}
          </button>
        ))}
      </div>
      {!powers.length && <button onClick={act(() => newPowerNow('polity'))} data-testid="menu-new-power"><span className="tick">+</span> New power</button>}
      {c.owner && <button onClick={act(() => giveStars([star.id], null))} data-testid="menu-release"><span className="tick" /> Nobody (release it)</button>}
      {powers.length > 0 && <>
        <div className="ctx-sep" />
        {c.owner && slotRow('occupier')}
        {c.owner && slotRow('rival')}
        {slotRow('sphere')}
      </>}
      <div className="ctx-sep" />
      <button onClick={act(() => s.set({ selection: { kind: 'point', lon: star.lon, lat: star.lat } }))}>Open this star's border and history</button>
      <button onClick={act(() => { s.setStarMode('stars'); s.selectStars([star.id]); })}>Open it in Stars mode</button>
      <button onClick={act(() => s.centreOn(star))}>Centre the view here</button>
    </div>
  );
}
