// Any height, any level, a year built and gone (D393): the map's levels (in Layers), and a chosen thing's height,
// level and years (in its settings). Nothing here is checked or limited: the numbers are the user's.
import { LenInput, UnitShort } from './LenInput.tsx';
import { useState } from 'react';
import { useStore } from '../store.ts';
import { groundYears } from '../../domain/flat-ground.ts';
import { flatOf, thingsOf, setFlat, addLevel, changeLevel, deleteLevel, updateThing, GROUND_LEVEL, type FlatSettings, type Thing } from '../../domain/flat.ts';
import { kindOfThing, levelOf } from '../../domain/flat-kinds.ts';
import { Help } from './Help.tsx';
import { Icon } from './Icon.tsx';

/** A number typed, or nothing (an empty box means "not set"). */
const typed = (v: string): number | undefined => { const n = Number(v); return v.trim() !== '' && Number.isFinite(n) ? n : undefined; };

/** The levels of a flat map: which is in front, how the others show, and levels of your own. */
export function LevelsSection({ f, spaceId }: { f: FlatSettings; spaceId: string }) {
  const s = useStore();
  const add = async () => {
    const name = await s.askText('New level', 'Name (e.g. "Underground")', '', 'Make it');
    if (name?.trim()) s.execute((w) => addLevel(w, spaceId, name));
  };
  const front = (id: string) => s.execute((w) => setFlat(w, spaceId, { front: id }, 'Bring a level to the front'));
  return (
    <div className="flat-levels" data-testid="flat-levels">
      <div className="flat-group-head"><span className="flat-group-name">Levels</span><button className="small link" onClick={() => void add()} title="A level of your own: under ground, in the air, on the water, anything. Everything lies on the ground until a level is added, for what lies under it or over it" data-testid="level-new">+ Level</button></div>
      {f.levels.length === 0 ? null : <>
        {[...f.levels].sort((a, b) => b.z - a.z).filter((l) => l.z >= 0).map((l) => <LevelRow key={l.id} f={f} spaceId={spaceId} id={l.id} />)}
        <label className="flat-level-row" data-testid="level-ground"><input type="radio" name="flat-level-front" checked={f.front === GROUND_LEVEL} onChange={() => front(GROUND_LEVEL)} /> <span className="flat-layer-name">Ground</span></label>
        {[...f.levels].sort((a, b) => b.z - a.z).filter((l) => l.z < 0).map((l) => <LevelRow key={l.id} f={f} spaceId={spaceId} id={l.id} />)}
        <label className="inline">The other levels<select value={f.others} onChange={(e) => s.execute((w) => setFlat(w, spaceId, { others: e.target.value as FlatSettings['others'] }, 'Show the other levels'))} data-testid="level-others"><option value="faint">faint</option><option value="hidden">hidden</option><option value="full">as the one in front</option></select></label>
        <Help text="You draw on the level in front; a kind can keep its own level." />
      </>}
    </div>
  );
}
function LevelRow({ f, spaceId, id }: { f: FlatSettings; spaceId: string; id: string }) {
  const s = useStore();
  const l = f.levels.find((x) => x.id === id)!;
  return (
    <div className="flat-level-row" data-testid="level-row">
      <input type="radio" name="flat-level-front" checked={f.front === l.id} onChange={() => s.execute((w) => setFlat(w, spaceId, { front: l.id }, 'Bring a level to the front'))} title="In front: drawn in full, and what you draw goes here" />
      <span className="flat-layer-name" title="Double-click to rename" onDoubleClick={async () => { const n = await s.askText('Rename level', 'Name of the level', l.name, 'Rename'); if (n?.trim()) s.execute((w) => changeLevel(w, spaceId, l.id, { name: n })); }}>{l.name}</span>
      <label className="inline" title="Metres above ground (minus: below); for side view, 3D"><LenInput value={l.z} onValue={(z) => s.execute((w) => changeLevel(w, spaceId, l.id, { z }))} onBlank={() => undefined} testId="level-z" /></label>
      <button className="small link icon-only" onClick={() => s.execute((w) => deleteLevel(w, spaceId, l.id))} title="Take the level away: what lay on it lies on the ground then"><Icon name="close" size={12} /></button>
    </div>
  );
}

/** A chosen thing's height, floors, level and years. */
export function ThingStanding({ thing, level = true }: { thing: Thing; level?: boolean }) {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const f = flatOf(s.world?.get('map_space', s.spaceId));
  if (!f) return null;
  const years = typeof thing.props.built === 'number' || typeof thing.props.gone === 'number' || s.flatFromYear || mapUsesTime(s.world!, s.spaceId);
  const k = kindOfThing(thing) as { height?: number; floors?: number; level?: string } | null;
  const up = (patch: Record<string, unknown>, label: string) => s.execute((w) => updateThing(w, thing.id, { props: patch }, label));
  const p = thing.props, tall = thing.kind === 'building' || thing.kind === 'road' || thing.kind === 'area';
  const numOrBlank = (v: unknown) => (typeof v === 'number' ? v : '');
  return (
    <div className="flat-standing" data-testid="flat-standing">
      {tall && <div className="two">
        <label title={thing.kind === 'road' ? 'Given a height, the line stands as a wall from the ground up (a wall, an aqueduct) in 3D. Empty: flat on the ground, as a road (or its kind\'s)' : 'How high it stands: any number. Empty: its kind\'s'}>{thing.kind === 'road' ? 'Height as a wall' : 'Height'} (<UnitShort />)<LenInput unit={false} value={typeof p.height === 'number' ? p.height : null} placeholder={k?.height !== undefined ? k.height : ''} onValue={(v) => up({ height: v }, 'Change the height')} onBlank={() => up({ height: undefined }, 'Change the height')} testId="thing-height" /></label>
        {thing.kind === 'building' && <label title="Its floors: any number. Empty: its kind's">Floors<input type="number" value={numOrBlank(p.floors)} placeholder={k?.floors !== undefined ? String(k.floors) : ''} onChange={(e) => up({ floors: typed(e.target.value) }, 'Change the floors')} data-testid="thing-floors" /></label>}
      </div>}
      {level && f.levels.length > 0 && <label>Level<select value={typeof p.lvl === 'string' && (p.lvl === GROUND_LEVEL || f.levels.some((l) => l.id === p.lvl)) ? p.lvl : ''} onChange={(e) => up({ lvl: e.target.value || undefined }, 'Move to another level')} data-testid="thing-level">
        <option value="">{k ? `Its kind's (${levelName(f, levelOf(f, { kind: thing.kind, props: { ...p, lvl: undefined } }))})` : 'Ground'}</option>
        {k && <option value={GROUND_LEVEL}>Ground</option>}
        {f.levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select></label>}
      {/* (flatcity-71) Built and Gone wait under "Years" until the map uses time (or the thing has a year). */}
      {!years && !open ? <button className="small link fold-line" onClick={() => setOpen(true)} data-testid="thing-years-open"><Icon name="right" size={12} /> Years</button> : <div className="two">
        <label title="Not on the map before this year. Empty: always there">Built (year)<input type="number" value={numOrBlank(p.built)} onChange={(e) => up({ built: typed(e.target.value), spr: undefined }, 'Change the year built')} data-testid="thing-built" /></label>
        <label title="Off the map from this year. Empty: still stands">Gone (year)<input type="number" value={numOrBlank(p.gone)} onChange={(e) => up({ gone: typed(e.target.value) }, 'Change the year gone')} data-testid="thing-gone" /></label>
      </div>}
    </div>
  );
}
/** (flatcity-72) A chosen thing's level alone (behind its ☰), on a map with levels. */
export function ThingLevel({ thing }: { thing: Thing }) {
  const s = useStore();
  const f = flatOf(s.world?.get('map_space', s.spaceId));
  if (!f || !f.levels.length) return null;
  const k = kindOfThing(thing) as { level?: string } | null;
  const p = thing.props, up = (patch: Record<string, unknown>, label: string) => s.execute((w) => updateThing(w, thing.id, { props: patch }, label));
  return <label>Level<select value={typeof p.lvl === 'string' && (p.lvl === GROUND_LEVEL || f.levels.some((l) => l.id === p.lvl)) ? p.lvl : ''} onChange={(e) => up({ lvl: e.target.value || undefined }, 'Move to another level')} data-testid="thing-level">
    <option value="">{k ? `Its kind's (${levelName(f, levelOf(f, { kind: thing.kind, props: { ...p, lvl: undefined } }))})` : 'Ground'}</option>
    {k && <option value={GROUND_LEVEL}>Ground</option>}
    {f.levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
  </select></label>;
}
/** Whether the map uses time: a thing with a year of its own, or the ground changed in a year (looked at a little: what is kept singly). */
const usesTime = new WeakMap<object, { rev: string; v: boolean }>();
function mapUsesTime(w: import('../../world-model/world.ts').World, spaceId: string): boolean {
  const rev = `${spaceId}/${w.tableRevision('flat_thing')}`, kept = usesTime.get(w);
  if (kept && kept.rev === rev) return kept.v;
  const v = thingsOf(w, spaceId).some((t) => typeof t.props.built === 'number' || typeof t.props.gone === 'number') || groundYears(w, spaceId).length > 0;
  usesTime.set(w, { rev, v });
  return v;
}
export const levelName = (f: FlatSettings, id: string) => (id === GROUND_LEVEL ? 'Ground' : f.levels.find((l) => l.id === id)?.name ?? 'Ground');
