// Find (D411): the rules of a question, how many things answer it, "Choose them" (what can be done to many chosen
// things can then be done to them), and the questions kept on this map, each with its count as the map is now.
// Also what the panel for many chosen things offers to change in all of them at once: kind, height, years.
import { useState } from 'react';
import { useStore } from '../store.ts';
import { thingCount, thingById, type FlatSettings, type FlatKind, type Thing } from '../../domain/flat.ts';
import { kindsOf, type KindBlock } from '../../domain/flat-kinds.ts';
import { fillsOf } from '../../domain/flat-fill.ts';
import { changeThings } from '../../domain/flat-stamps.ts';
import { FIND_WHAT, hasKinds, findThings, ruleCount, keptQuestions, keepQuestion, dropQuestion, type Question } from '../../domain/flat-find.ts';
import { chooseFlat, flatManyThings } from '../flat-tool.ts';
import { HelpNote } from './Help.tsx';

const BLOCK: Record<string, KindBlock> = { building: 'building', road: 'road', area: 'area' };
const closed = (k: string) => k === 'building' || k === 'area' || k === 'lake';
/** Above so many things, kept questions are counted when asked, not all the time. */
const COUNT_ALWAYS = 400_000;

/** (flatcity-40) The rules Find can be given, offered one by one under "+ Add a rule". */
const RULES: Array<{ id: string; name: string; ok: (what: string, ground: boolean) => boolean }> = [
  { id: 'size', name: 'Size', ok: (w) => !!FIND_WHAT.find((x) => x.id === w)?.size },
  { id: 'high', name: 'How high', ok: (w) => w === 'building' || w === 'any' },
  { id: 'built', name: 'Year built', ok: () => true },
  { id: 'ground', name: 'Ground height', ok: (_, g) => g },
  { id: 'steeper', name: 'Steeper than', ok: (_, g) => g },
  { id: 'near', name: 'Within so far of something', ok: () => true },
  { id: 'inside', name: 'Inside what is chosen', ok: () => true },
  { id: 'made', name: 'Made by hand or by a fill', ok: () => true },
  { id: 'locked', name: 'Locked or not', ok: () => true },
  { id: 'name', name: 'Its name has', ok: () => true },
];
export function FindOptions({ f, spaceId }: { f: FlatSettings; spaceId: string }) {
  const s = useStore();
  const [counted, setCounted] = useState<Record<string, boolean>>({});
  const [asked, setAsked] = useState<string[]>([]);
  const w = s.world;
  if (!w) return null;
  const q = s.flatTool.find.q, what = FIND_WHAT.find((x) => x.id === q.what) ?? FIND_WHAT[0];
  const set = (patch: Partial<Question>) => { const next: Question = { ...q, ...patch }; for (const k of Object.keys(next) as Array<keyof Question>) if (next[k] === undefined) delete next[k]; s.set({ flatTool: { ...s.flatTool, find: { q: next } } }); };
  const kinds = kindsOf(w), fills = fillsOf(w, spaceId), kept = keptQuestions(w, spaceId), total = thingCount(w, spaceId), big = total > COUNT_ALWAYS;
  const rules = ruleCount(q), ids = rules > 0 || q.what !== 'any' ? findThings(w, spaceId, q) : null;
  // (What is chosen now, many or one: its closed outlines can be the place to look in.)
  const chosen = flatManyThings(), single = !chosen.length && s.selection?.kind === 'flat' ? thingById(w, s.selection.id) : undefined;
  const rings = (): number[][] => (chosen.length ? [...chosen] : single ? [single] : []).filter((t) => closed(t.kind) && t.geom.length >= 6).map((t) => t.geom.slice());
  const number = (key: 'sizeMin' | 'sizeMax' | 'highMin' | 'highMax' | 'builtBefore' | 'builtFrom' | 'groundMin' | 'groundMax' | 'steeper', hint: string, min?: number) => (
    <input type="number" min={min} value={q[key] ?? ''} placeholder={key === 'steeper' ? 'any' : ''} title={hint} onChange={(e) => set({ [key]: e.target.value === '' || !Number.isFinite(Number(e.target.value)) ? undefined : Number(e.target.value) } as Partial<Question>)} data-testid={`find-${key}`} />
  );
  const keep = async () => {
    const name = await s.askText('Keep this question', 'Its name (it stays on this map; its count follows the map)', '', 'Keep');
    if (name?.trim()) s.execute((wd) => keepQuestion(wd, spaceId, name, q));
  };
  const unit = what.size === 'length' ? 'm' : 'm²';
  // (flatcity-40) A rule's row shows once asked for, or while it holds a value.
  const has: Record<string, boolean> = { size: q.sizeMin !== undefined || q.sizeMax !== undefined, high: q.highMin !== undefined || q.highMax !== undefined, built: q.builtFrom !== undefined || q.builtBefore !== undefined, ground: q.groundMin !== undefined || q.groundMax !== undefined, steeper: q.steeper !== undefined, near: !!q.near, inside: !!q.inside, made: !!q.made, locked: q.locked !== undefined, name: !!q.name };
  const shown = (id: string) => asked.includes(id) || !!has[id];
  return (
    <div className="layout-options find-options" data-testid="find-options">
      <HelpNote id="tool-find" times={0}>Ask by rule; every rule you give must hold. What is found can be chosen, and then moved, changed, locked, copied or deleted together.</HelpNote>
      <label className="inline">What<select value={q.what} onChange={(e) => set({ what: e.target.value as Question['what'], kind: undefined })} data-testid="find-what">{FIND_WHAT.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      {hasKinds(q.what) && <label className="inline">Kind<select value={q.kind ?? ''} onChange={(e) => set({ kind: e.target.value || undefined })} data-testid="find-kind"><option value="">any</option>{kinds.listed(BLOCK[q.what], q.kind ?? '').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
      {what.size && shown('size') && <div className="find-row" title={what.size === 'length' ? 'Its length' : 'The ground it covers'}><span>Size</span>{number('sizeMin', 'At least so big', 0)}<span>to</span>{number('sizeMax', 'At most so big', 0)}<span>{unit}</span></div>}
      {(q.what === 'building' || q.what === 'any') && shown('high') && <div className="find-row" title="How high a building stands: its own height, its kind's, or three metres a floor"><span>High</span>{number('highMin', 'At least so high', 0)}<span>to</span>{number('highMax', 'At most so high', 0)}<span>m</span></div>}
      {shown('built') && <div className="find-row" title="The year it was built (things without a year are not found by this rule)"><span>Built</span>{number('builtFrom', 'In this year or after')}<span>to before</span>{number('builtBefore', 'Before this year')}</div>}
      {f.ground && <>
        {shown('ground') && <div className="find-row" title="The height of the ground at its middle"><span>Ground height</span>{number('groundMin', 'At least so high')}<span>to</span>{number('groundMax', 'At most so high')}<span>m</span></div>}
        {shown('steeper') && <div className="find-row" title="The slope of the ground at its middle: metres up in a hundred along"><span>Steeper than</span>{number('steeper', 'Per cent', 0)}<span>%</span></div>}
      </>}
      {shown('near') && <div className="find-row" title="Within so many metres of a thing of the sort (and kind) chosen"><span>Within</span>
        <input type="number" min={0} value={q.near?.within ?? ''} placeholder="any" onChange={(e) => set({ near: e.target.value === '' ? undefined : { what: q.near?.what ?? 'road', kind: q.near?.kind, within: Math.max(0, Number(e.target.value) || 0) } })} data-testid="find-near-within" /><span>{q.near ? 'm of' : 'm of something'}</span></div>}
      {q.near && <div className="find-row">
        <select value={q.near.what} onChange={(e) => set({ near: { what: e.target.value as FlatKind, within: q.near!.within } })} data-testid="find-near-what">{FIND_WHAT.filter((x) => x.id !== 'any').map((x) => <option key={x.id} value={x.id}>{x.name.toLowerCase()}</option>)}</select>
        {hasKinds(q.near.what) && <select value={q.near.kind ?? ''} onChange={(e) => set({ near: { ...q.near!, kind: e.target.value || undefined } })} data-testid="find-near-kind"><option value="">of any kind</option>{kinds.listed(BLOCK[q.near.what], q.near.kind ?? '').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
      </div>}
      {shown('inside') && (q.inside
        ? <span className="muted" data-testid="find-inside-now">Inside {q.inside.length === 1 ? 'the outline' : `the ${q.inside.length} outlines`} you gave. <button className="small link" onClick={() => set({ inside: undefined })} data-testid="find-inside-off">Anywhere</button></span>
        : <button className="small" disabled={!rings().length} onClick={() => set({ inside: rings() })} title="Only what lies inside the areas, lakes or buildings chosen now (choose them with Select, Shift and a click for several; then come back here)" data-testid="find-inside">Inside what is chosen</button>)}
      {shown('made') && <label className="inline">Made<select value={q.made ?? ''} onChange={(e) => set({ made: e.target.value || undefined })} data-testid="find-made"><option value="">any way</option><option value="hand">by hand</option><option value="fill">by a fill</option>{fills.map((x) => <option key={x.id} value={x.id}>by fill {x.n}: {x.name}</option>)}</select></label>}
      {shown('locked') && <label className="inline">Locked<select value={q.locked === undefined ? '' : q.locked ? 'yes' : 'no'} onChange={(e) => set({ locked: e.target.value === '' ? undefined : e.target.value === 'yes' })} data-testid="find-locked"><option value="">either</option><option value="yes">locked</option><option value="no">not locked</option></select></label>}
      {shown('name') && <label className="inline">Name has<input type="text" value={q.name ?? ''} placeholder="any" onChange={(e) => set({ name: e.target.value || undefined })} data-testid="find-name" /></label>}
      {/* (flatcity-40) The other rules are added one by one, as they are asked for. */}
      {RULES.some((r) => !shown(r.id) && r.ok(q.what, !!f.ground)) && <label className="inline find-add"><select value="" onChange={(e) => { if (e.target.value) setAsked([...asked, e.target.value]); }} data-testid="find-add"><option value="">+ Add a rule…</option>{RULES.filter((r) => !shown(r.id) && r.ok(q.what, !!f.ground)).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>}
      <b data-testid="find-count">{ids ? `${ids.length.toLocaleString('en')} found` : 'Give a rule, or a sort of thing.'}</b>
      <button className="small primary" disabled={!ids?.length} onClick={() => chooseFlat(ids!)} title="Choose all that was found: their outlines show on the map, and what can be done to them is at the right" data-testid="find-choose">Choose them</button>
      <div className="layout-buttons">
        <button className="small" disabled={!ids} onClick={() => void keep()} title="Keep this question on this map under a name: a counter of your own, always up to date" data-testid="find-keep">Keep it…</button>
        <button className="small" disabled={!rules && q.what === 'any'} onClick={() => { setAsked([]); s.set({ flatTool: { ...s.flatTool, find: { q: { what: 'any' } } } }); }} data-testid="find-clear">Start again</button>
      </div>
      {kept.length > 0 && <div className="find-kept" data-testid="find-kept">
        <span className="muted">Kept questions</span>
        {kept.map((k) => {
          const show = !big || counted[k.id], n = show ? findThings(w, spaceId, k.q).length : null;
          return (
            <div key={k.id} className="find-kept-row" data-testid={`find-kept-${k.name}`}>
              <button className="small link" onClick={() => { s.set({ flatTool: { ...s.flatTool, find: { q: k.q } } }); setCounted({ ...counted, [k.id]: true }); }} title="Ask this question again: its rules above, what it finds to choose">{k.name}</button>
              <b data-testid={`find-kept-n-${k.name}`}>{n === null ? '…' : n.toLocaleString('en')}</b>
              <button className="small link" onClick={() => s.execute((wd) => dropQuestion(wd, spaceId, k.id))} title="Let this question go" data-testid={`find-kept-out-${k.name}`}>×</button>
            </div>
          );
        })}
      </div>}
    </div>
  );
}

/** Many things chosen: what can be changed in all of them at once (D411). */
export function ManyChange({ things }: { things: readonly Thing[] }) {
  const s = useStore();
  const [height, setHeight] = useState('');
  const [built, setBuilt] = useState('');
  const [gone, setGone] = useState('');
  const w = s.world;
  if (!w || !things.length) return null;
  const ids = things.map((t) => t.id), free = things.filter((t) => t.props.locked !== true).length;
  const sort = things.every((t) => t.kind === things[0].kind) ? things[0].kind : null, block = sort ? BLOCK[sort] : undefined;
  const kinds = kindsOf(w), key = block === 'area' ? 'cover' : 'cls';
  const now = block ? new Set(things.map((t) => kinds.get(block, t.props[key]).id)) : null;
  const year = (v: string) => (v.trim() === '' || !Number.isFinite(Number(v)) ? null : Math.round(Number(v)));
  const anyBuilding = things.some((t) => t.kind === 'building');
  return (
    <div className="many-change" data-testid="many-change">
      <span className="muted">Change them all</span>
      {block && now && <label className="inline">Kind<select value={now.size === 1 ? [...now][0] : ''} disabled={!free} onChange={(e) => { if (e.target.value) s.execute((wd) => changeThings(wd, ids, { [key]: e.target.value }, `Make ${free.toLocaleString('en')} things ${kinds.get(block, e.target.value).name}`)); }} data-testid="many-kind">{now.size !== 1 && <option value="">(several kinds)</option>}{kinds.listed(block, now.size === 1 ? [...now][0] : '').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
      {anyBuilding && <div className="many-row">
        <label className="inline" title="A height of their own for the buildings among them, metres (empty: their kind's again)">Height <input type="number" min={0} value={height} style={{ width: 70, flex: 'none' }} onChange={(e) => setHeight(e.target.value)} data-testid="many-height" /> m</label>
        <button className="small" disabled={!free} onClick={() => { const b = things.filter((t) => t.kind === 'building').map((t) => t.id), h = height.trim() === '' ? null : Math.max(0, Number(height) || 0); s.execute((wd) => changeThings(wd, b, { height: h }, h === null ? 'Heights as their kinds say' : `Make ${b.length.toLocaleString('en')} buildings ${h} m high`)); }} data-testid="many-height-set">Set</button>
      </div>}
      <div className="many-row" title="The year they were built and the year they were gone (empty: none). The map then shows them only in their years">
        <label className="inline">Built <input type="number" value={built} style={{ width: 62, flex: 'none' }} onChange={(e) => setBuilt(e.target.value)} data-testid="many-built" /></label>
        <label className="inline">gone <input type="number" value={gone} style={{ width: 62, flex: 'none' }} onChange={(e) => setGone(e.target.value)} data-testid="many-gone" /></label>
        <button className="small" disabled={!free} onClick={() => s.execute((wd) => changeThings(wd, ids, { built: year(built), gone: year(gone) }, year(built) === null && year(gone) === null ? 'Take their years away' : 'Set their years'))} data-testid="many-years-set">Set</button>
      </div>
    </div>
  );
}
