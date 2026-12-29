// Ground by hand on a galaxy's 2D map, in the interface (D3060): the options of the brush, the shape and the treaty line above
// the map, the panel of what is picked, and what a power holds there, in its own panel. The hand itself: ground-hand.ts.
import { useEffect } from 'react';
import * as cmd from '../../domain/commands.ts';
import { compare, type Instant } from '../../core-time/index.ts';
import type { GroundPart } from '../../space/galaxy-map-hand.ts';
import { cellsOf } from '../../space/galaxy-map-hand.ts';
import { codeOf } from '../../space/galaxy-map-sectors.ts';
import { holdingsAt } from '../../space/realms.ts';
import { spaceScene } from '../../space/scene.ts';
import { standsAt } from '../../space/system-standing.ts';
import type { GroundStep } from '../../temporal-engine/engine.ts';
import { isBaseEvent } from '../../world-model/schema.ts';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { brushNow, choosePair, deleteDrawn, finish, handCanvas, handKeys, pairChosen, pairNow, setBrush, setSoFar, takeBack, toolInHand, useHand } from '../ground-hand.ts';
import { fmt } from '../inputs.tsx';
import { outlinerLists } from '../panels/CastRows.tsx';
import { asRow } from '../rows.ts';
import { PropGroup } from '../shell/Group.tsx';
import { store, useStore } from '../store.ts';

/** Over the map's canvas, while it is seen: what the hand draws there. */
export function GroundOver({ w, h }: { w: number; h: number }) {
  useEffect(() => handKeys(), []);
  return <canvas ref={handCanvas} className="ground-over" style={{ width: w, height: h }} aria-hidden="true" data-testid="ground-over" />;
}

const nameOf = (id: string): string => store.world?.get('entity', id)?.name ?? '?';
const setOf = (spaceId: string) => spaceSettingsOf(store.world?.get('map_space', spaceId));
/** A galaxy's scene: how far a system reaches, how large it is. */
function useScene(spaceId: string): { reach: number; radius: number } { const s = useStore(), scene = spaceScene(setOf(spaceId), s.time, () => s.notify()); return { reach: scene.realmReach ?? scene.radius / 50, radius: scene.radius }; }
const ly = (n: number): string => `${(n >= 1000 ? Math.round(n / 10) * 10 : Math.round(n)).toLocaleString('en-GB')}`;

/** Whose: a power, a new one, nobody (kept clear), or, with `takes`, what was drawn taken away. */
function Whose({ value, onChange, takes, testId }: { value: string; onChange: (v: string) => void; takes?: boolean; testId: string }) {
  const s = useStore(), w = s.world!, owners = outlinerLists(s).political;
  const fresh = (): void => { void s.askText('New country or faction', 'Its name', '', 'Make it').then((name) => { if (!name?.trim()) return; const id = s.execute((wd) => cmd.createEntity(wd, { type_id: 'polity', name: name.trim() })); if (id) onChange(id); }); };
  return <select value={value} onChange={(e) => (e.target.value === '__new' ? fresh() : onChange(e.target.value))} data-testid={testId}>
    {owners.map((o) => { const locked = cmd.isLocked(w, o.id); return <option key={o.id} value={o.id} disabled={locked}>{o.name}{locked ? ' (locked)' : ''}</option>; })}
    <option value="__new">New country or faction…</option>
    <option value="" title="No border reaches in">Nobody: kept clear</option>
    {takes && <option value="-" title="Where it was drawn by hand, the borders are the systems’ own again">Take away what was drawn</option>}
  </select>;
}
/** A power of the project (`not`: one that it cannot be). */
function Power({ value, not, none, onChange, testId }: { value: string; not?: string; none?: string; onChange: (v: string) => void; testId: string }) {
  const s = useStore(); return <select value={value} onChange={(e) => onChange(e.target.value)} data-testid={testId}>{none && <option value="">{none}</option>}{outlinerLists(s).political.filter((o) => o.id !== not).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>;
}

/** The options of the brush, the shape and the treaty line. */
export function GroundOptions() {
  useHand(); const s = useStore(), { reach } = useScene(s.spaceId), tool = toolInHand(), rec = s.recordEventId ? s.world!.get('event', s.recordEventId) : null, by = !!setOf(s.spaceId)?.look?.galaxyMap?.sectors?.by; if (!tool) return null;
  const from = `from ${rec ? `“${rec.name}”` : fmt(s.time)}`, n = setSoFar(), whose = s.groundTakes ? 'taken away' : s.paintValue ? `${nameOf(s.paintValue)}’s` : 'nobody’s', size = brushNow(reach), log = Math.log(size.most / size.least);
  const ends = n > 0 && <span data-testid="ground-draft">{n} {tool === 'shape' ? (n === 1 ? 'corner' : 'corners') : n === 1 ? 'point' : 'points'} <button className="small" disabled={n < (tool === 'shape' ? 3 : 2)} onClick={finish} data-testid="ground-finish">Finish (Enter)</button> <button className="small" onClick={() => takeBack(true)} data-testid="ground-cancel">Cancel (Esc)</button></span>;
  if (tool === 'line') {
    const two = pairNow(), own = pairChosen();
    return <div className="toolbar sub" data-testid="treaty-options">
      <label className="inline" title="The two powers whose border follows it">Between<Power value={own?.a ?? ''} none={two && n > 0 ? `${nameOf(two.a)} and ${nameOf(two.b)}` : 'The two it runs beside'} onChange={(a) => { const b = own?.b && own.b !== a ? own.b : outlinerLists(s).political.find((o) => o.id !== a)?.id; choosePair(a && b ? { a, b } : null); }} testId="treaty-a" /></label>
      {own && <label className="inline">and<Power value={own.b} not={own.a} onChange={(b) => choosePair({ ...own, b })} testId="treaty-b" /></label>}
      {ends || <span className="muted" data-testid="ground-hint">{by ? 'Borders run along the sectors on this map: a treaty line changes nothing until that is turned off.' : `Click points along it: their border follows it ${from}. A double click ends it.`}</span>}
    </div>;
  }
  return <div className="toolbar sub" data-testid="ground-options">
    <label className="inline">Give to<Whose value={s.groundTakes ? '-' : s.paintValue ?? ''} takes={tool === 'brush'} onChange={(v) => s.set(v === '-' ? { groundTakes: true } : { paintValue: v || null, groundTakes: false })} testId="ground-owner" /></label>
    {tool === 'brush' && !by && <label className="inline" title="How wide the brush paints ([ and ])">Size
      <input type="range" className="brush-slider" min={0} max={1} step={0.001} value={Math.log(size.wide / size.least) / log} onChange={(e) => setBrush(size.least * Math.exp(Number(e.target.value) * log), reach)} aria-label="Size" data-testid="ground-size" /> <span className="slider-value" data-testid="ground-size-said">{ly(size.wide)} ly</span>
    </label>}
    {(tool === 'shape' && ends) || <span className="muted" data-testid="ground-hint">{tool === 'shape' ? `Click corner by corner${by ? ' round the sectors’ middles' : ''}: ${whose} ${from}. A double click ends it.` : s.groundTakes ? `Drag over what was drawn: there no more ${from}.` : `Drag${by ? ' over sectors' : ''}: ${whose} ${from}${s.paintValue ? ', whatever systems lie in it' : ', no border reaches in'}. Alt: take away.`}</span>}
  </div>;
}

/** What something drawn is, in words. */
function madeOf(parts: readonly GroundPart[], radius: number): string {
  const cells = parts.flatMap((q) => ('cells' in q ? cellsOf(q).map((c) => codeOf(q.of, c, radius)) : [])), rings = parts.flatMap((q) => ('ring' in q ? [q.ring.length / 2] : [])), painted = parts.some((q) => 'p' in q);
  if (cells.length && !painted && !rings.length) return `${cells.length === 1 ? 'Sector' : `${cells.length} sectors:`} ${cells.slice(0, 12).filter(Boolean).join(', ')}${cells.length > 12 ? ' …' : ''}`; if (painted) return 'Painted by hand'; return rings.length === 1 ? `A shape of ${rings[0]} corners` : `${rings.length} shapes`;
}
const dateOf = (t: Instant): string => (t.day === -Infinity ? 'the beginning' : fmt(t));

/** The panel of what is picked of what is drawn by hand. */
export function GroundPanel({ id, spaceId }: { id: string; spaceId: string }) {
  const s = useStore(), w = s.world!, { radius } = useScene(spaceId), steps = s.engine?.groundSteps(spaceId).filter((x) => x.ground.id === id) ?? [], step = steps.find((x) => !x.ground.end), end = steps.find((x) => x.ground.end);
  if (!step) return <div className="panel"><p className="muted" data-testid="ground-gone">It is no longer on this map.</p></div>;
  const { entity, clear, parts, line } = step.ground, who = entity ? w.get('entity', entity) : null, ev = w.get('event', step.eventId), begun = compare(s.time, step.t) > 0, there = compare(s.time, step.t) >= 0 && (!end || compare(s.time, end.t) < 0), change = (o: Omit<Parameters<typeof cmd.changeGround>[1], 'spaceId' | 'id'>) => s.execute((wd) => cmd.changeGround(wd, { spaceId, id, ...o }));
  return <div className="panel ground-panel" data-testid="ground-panel">
    <h3>{(line ? [line.a, line.b] : who ? [who.id] : []).map((k) => <span key={k} className="swatch big" style={{ background: w.get('entity', k)?.color }} />)} <span data-testid="ground-name">{line ? 'Treaty line' : who ? `Ground of ${who.name}` : 'A place kept clear'}</span></h3>
    <div className="muted">{line ? `Between ${nameOf(line.a)} and ${nameOf(line.b)}: their border follows it` : `${madeOf(parts ?? [], radius)}${clear ? ': no border reaches in' : ''}`}</div>
    {line ? <><label className="inline">Between<Power value={line.a} not={line.b} onChange={(a) => change({ line: { a } })} testId="ground-line-a" /></label> <label className="inline">and<Power value={line.b} not={line.a} onChange={(b) => change({ line: { b } })} testId="ground-line-b" /></label></>
      : <label className="inline">Whose<Whose value={entity ?? ''} onChange={(v) => change(v ? { entity: v } : { clear: true })} testId="ground-whose" /></label>}
    <table className="facts"><tbody>
      <tr><td>From</td><td data-testid="ground-from">{dateOf(step.t)}{ev && !isBaseEvent(ev.id) && <> · <button className="link" data-looks="" onClick={() => s.follow({ kind: 'event', id: ev.id }, step.t)}>{ev.name}</button></>}</td></tr>
      {end && <tr><td>Until</td><td data-testid="ground-until">{dateOf(end.t)}</td></tr>}
    </tbody></table>
    <div className="buttons">
      {!there && <button className="small" onClick={() => s.setTime(step.t)} data-testid="ground-go">Go to {dateOf(step.t)}</button>}
      {end ? <button className="small" onClick={() => s.execute((wd) => cmd.endGround(wd, { spaceId, id, mode: null }))} title="It is there from then on without an end" data-testid="ground-goes-on">Let it go on</button>
        : begun && <button className="small" onClick={() => s.execute((wd) => cmd.endGround(wd, { spaceId, id, mode: { kind: 'change', t: s.time } }))} title="It is there no more from the date viewed on" data-testid="ground-end">End it on {fmt(s.time)}</button>}
      <button className="small danger" onClick={() => deleteDrawn(spaceId, id)} title="As if it had never been drawn (Delete)" data-testid="ground-delete">Delete</button>
    </div>
    {(line || parts?.some((q) => 'ring' in q)) && <p className="muted small-note">On the map: drag a {line ? 'point' : 'corner'} to move it, the dot between two for a new one, one onto the next to take it away.</p>}
  </div>;
}

/** What a power holds on a galaxy's map at the date viewed, in its own panel (in the place of its land on other maps). */
export function PowerOnGalaxy({ id, folded }: { id: string; folded?: boolean }) {
  const s = useStore(), w = s.world!, eng = s.engine, { radius } = useScene(s.spaceId); if (!eng) return null;
  const { stands, holdings } = standsAt(w, eng, s.spaceId, s.time, holdingsAt(w, eng, s.spaceId, s.time)), { name } = w.get('entity', id)!;
  let own = 0, lost = 0, taken = 0, leaning = 0; for (const h of holdings.values()) if (h.owner === id) own++; for (const h of stands.values()) { if (h.standing?.kind === 'occupied') { if (h.standing.other === id) lost++; if (h.entity === id) taken++; } if (h.standing?.kind === 'sphere' && h.standing.other === id) leaning++; }
  const here = eng.groundsAt(s.spaceId, s.time), drawn = here.filter((x) => x.ground.entity === id || x.ground.line?.a === id || x.ground.line?.b === id), ground = drawn.some((x) => x.ground.entity), n = own - lost + taken, held = n || ground;
  /** The first date at which it holds something here, if that is another. */
  const first = held ? null : [...eng.systemStars(s.spaceId)].flatMap((star) => eng.systemSteps(s.spaceId, star).filter((x) => x.entity === id).map((x) => x.t)).concat(eng.groundSteps(s.spaceId).filter((x) => x.ground.entity === id).map((x) => x.t)).filter((t) => Number.isFinite(t.day)).sort(compare)[0];
  const lines = [taken ? `${taken} of them taken from others` : '', lost ? `${lost} of its own occupied by others` : '', leaning ? `${leaning} in its sphere of influence` : ''].filter(Boolean), row = (x: GroundStep) => ({ ...asRow, onClick: () => s.set({ selection: { kind: 'ground' as const, id: x.ground.id, spaceId: s.spaceId }, multi: null }) });
  return <PropGroup id={folded ? 'entity:galaxy-folded' : 'entity:galaxy'} title="On this map" folded={folded}>
    <div className="stat" data-testid="entity-systems">On {fmt(s.time)}: {n ? `${n.toLocaleString('en-GB')} star ${n === 1 ? 'system' : 'systems'}${ground ? ', and ground drawn by hand' : ''}` : ground ? 'ground drawn by hand, no star systems' : 'nothing held'}</div>
    {lines.length > 0 && <div className="muted" data-testid="entity-systems-more">{lines.join(' · ')}</div>}
    {first && <div className="buttons"><button className="small" data-looks="" onClick={() => s.setTime(first)} data-testid="entity-systems-go">Go to {fmt(first)}</button></div>}
    {drawn.map((x) => <div key={x.ground.id} className="row" {...row(x)} data-testid="entity-ground">{x.ground.line ? `Treaty line with ${nameOf(x.ground.line.a === id ? x.ground.line.b : x.ground.line.a)}` : madeOf(x.ground.parts ?? [], radius)} <span className="muted">· from {dateOf(x.t)}</span></div>)}
    <div className="buttons">
      <button onClick={() => s.takeTool({ paintValue: id, tool: 'systems' })} title="The Star systems tool in hand" data-testid="give-systems-to">Give star systems to {name}</button>
      {s.galaxyMap() && <button onClick={() => s.takeTool({ paintValue: id, tool: 'lasso' })} title="The brush in hand: ground of its own, whatever systems lie in it" data-testid="paint-ground-for">Paint ground for {name}</button>}
    </div>
  </PropGroup>;
}
