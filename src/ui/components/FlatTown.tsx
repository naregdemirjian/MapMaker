// The Town tool's panel (D8037): what the hand gives (where the city is, a part of it, its centre, a place kept
// clear), the list of its parts, and the chosen part's way with four plain controls. "More" opens the few numbers that
// matter most; "All numbers" is a page of its own with every number of the part's recipe, one group open at a time.
// Nothing is on the map before Build.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import { NumberField } from '../inputs.tsx';
import type { FlatSettings } from '../../domain/flat.ts';
import { STANDS, type Recipe, type Stand } from '../../domain/flat-fill.ts';
import { TOWN_PATTERNS, type TownNumbers, type TownPattern } from '../../domain/flat-town.ts';
import { REST } from '../../domain/flat-town-parts.ts';
import { byHand, mainsChanged, partedOf, townsOf, wishNow, type Town } from '../../domain/flat-town-plan.ts';
import { atMiddle, deleteWay, DIALS, MIDDLE, saveWay, waysOf, type Dials } from '../../domain/flat-town-ways.ts';
import { anotherOne, buildNow, changePlan, dropPart, dropTown, namePart, NEW_TOWN, partName, partNow, pickWay, setTownTool, sketchDone, townBuilding, townNow, townStates, townTodo, wish, wishOfPart } from '../flat-town-tool.ts';
import type { FlatToolState } from '../flat-tool-state.ts';
import { Help } from './Help.tsx';
import { Icon } from './Icon.tsx';
import { kindOptions, KindChooser } from './FlatKinds.tsx';
import { LenField, UnitShort } from './LenInput.tsx';
import { CornerMenu, FoldLine } from './MakerFoot.tsx';

type Hand = FlatToolState['town']['hand'];
const HANDS: Array<{ id: Hand; name: string; hint: string }> = [
  { id: 'city', name: 'City', hint: 'Where the city is: paint it, or draw round it. Paint again to add to it' },
  { id: 'part', name: 'Part', hint: 'A part of the city: paint it, then type its name (downtown, row houses, gardens…). The name calls a way of building' },
  { id: 'centre', name: 'Centre', hint: 'Click the city\'s middle: the main streets aim at it. Without one they aim at the part named a centre' },
  { id: 'clear', name: 'Keep clear', hint: 'Paint a place where nothing is built' },
];
const MAINS: Array<{ id: Town['mains']; name: string }> = [{ id: 'auto', name: 'To the centre, if any' }, { id: 'middle', name: 'To the middle' }, { id: 'grid', name: 'Crossing each other' }, { id: 'none', name: 'None' }];
const NONE = 'none';

export function TownOptions({ f: _f }: { f: FlatSettings }) {
  const s = useStore(), o = s.flatTool.town, t = townNow(), w = s.world;
  if (!w) return null;
  const all = townsOf(w, s.spaceId), part = partNow(t), todo = t ? townTodo(t) : { ids: [], anew: false, much: false }, busy = townBuilding(), never = !!t && !t.laid;
  const foot = t && <div className="maker-foot" data-testid="town-foot">
    <button className="small primary" onClick={() => void buildNow()} disabled={!todo.ids.length || todo.much || busy} data-testid="town-build" title="Put the streets and buildings on the map (Enter): what is not built yet, and what you changed since. What you changed by hand stays. One Undo takes it back">
      {busy ? 'Building…' : !todo.ids.length ? 'All built' : never ? 'Build the city' : todo.anew ? 'Build the city again' : todo.ids.length === 1 ? `Build ${partName(t, todo.ids[0])}` : `Build ${todo.ids.length} parts`} {todo.ids.length > 0 && !busy && <kbd>Enter</kbd>}
    </button>
  </div>;
  if (t && o.page === 'all') return <div className="layout-options town-options" data-testid="town-options"><AllNumbers t={t} part={part} />{foot}</div>;
  return (
    <div className="layout-options town-options" data-testid="town-options">
      <CornerMenu testId="town-menu" title="More: another city, build it all again, take it out">
        <button className="small link" onClick={() => setTownTool({ id: NEW_TOWN, part: REST, hand: 'city' })} data-testid="town-new">Begin another city</button>
        {t?.laid && <button className="small link" onClick={() => void buildNow('all')} data-testid="town-build-all" title="Its main streets and every part again; what you changed by hand stays">Build the whole city again</button>}
        {t && <KeepWay t={t} part={part} />}
        {t && part !== REST && <button className="small link" onClick={() => dropPart(part)} title="Take this part away, with what it built; its ground is the city's again" data-testid="town-part-out">Take {partName(t, part)} out</button>}
        {t && <button className="small link" onClick={() => dropTown(true)} data-testid="town-out" title="Its plan and what it built; what you changed by hand or locked stays">Take the city out</button>}
        {t?.laid && <button className="small link" onClick={() => dropTown(false)} data-testid="town-forget" title="The streets and buildings stay, as if drawn by hand">Forget the plan only</button>}
      </CornerMenu>
      {all.length > 1 && <select value={t?.id ?? ''} onChange={(e) => setTownTool({ id: e.target.value, part: REST })} aria-label="Which city" data-testid="town-which">{!t && <option value="">A new city</option>}{all.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
      <span className="seg" data-testid="town-hand">
        {HANDS.map((h) => <button key={h.id} className={`small ${o.hand === h.id ? 'on' : ''}`} aria-pressed={o.hand === h.id} title={h.hint} onClick={() => { s.set({ flatDraft: [] }); setTownTool({ hand: h.id }); }} data-testid={`town-hand-${h.id}`}>{h.name}</button>)}
      </span>
      {o.hand !== 'centre' && <>
        <span className="seg" data-testid="town-with">
          <button className={`small ${o.pen ? '' : 'on'}`} onClick={() => { s.set({ flatDraft: [] }); setTownTool({ pen: false }); }} title="Paint with a brush" data-testid="town-brush">Brush</button>
          <button className={`small ${o.pen ? 'on' : ''}`} onClick={() => setTownTool({ pen: true })} title="Draw round it, free hand or by clicks (double-click the last)" data-testid="town-pen">Pen</button>
        </span>
        {!o.pen && <label className="town-line" title="The brush's size on the screen: the same at every zoom"><span>Size</span><input type="range" min={6} max={200} step={2} value={o.size[o.hand]} onChange={(e) => setTownTool({ size: { ...o.size, [o.hand]: Number(e.target.value) } })} data-testid="town-size" /></label>}
        <label className="check inline" title="What you paint is taken away (or hold Shift)"><input type="checkbox" checked={o.away} onChange={(e) => setTownTool({ away: e.target.checked })} data-testid="town-away" /> Take away</label>
      </>}
      {o.hand === 'centre' && t?.centre && <button className="small" onClick={() => changePlan({ centre: null }, 'Take the centre away')} data-testid="town-centre-off">Take the centre away</button>}
      {!t ? <span className="muted" data-testid="town-hint">Paint where the city is.{'\u00a0'}<Help text="Paint where the city is. Then paint its parts and name them: downtown, blocks, row houses, gardens, closes, lanes, estate, old town. The streets show as a sketch. Enter builds it." /></span> : <>
        <Parts t={t} part={part} />
        <Chosen t={t} part={part} />
        {todo.ids.length > 0 && <span className="muted" data-testid="town-sketch" title="In orange on the map: the streets as Build will lay them">{busy ? 'Building…' : todo.much ? 'More than 200 km²: build it part by part.' : !sketchDone() ? 'Sketching the streets…' : never && !t.parts.length ? 'Now its parts, or Build.' : 'Orange: a sketch.'}</span>}
        {foot}
      </>}
    </div>
  );
}

/** The city's parts: each one's name, its way, and whether it stands. */
function Parts({ t, part }: { t: Town; part: string }) {
  const s = useStore(), w = s.world!, states = townStates(t), again = mainsChanged(t), parted = partedOf(t);
  const list = [...t.parts.map((p) => p.id), REST].filter((p) => p !== REST || !t.parts.length || states.has(REST) || part === REST);
  // (A long list scrolls by itself to the part in hand.)
  const box = useRef<HTMLDivElement>(null), few = s.flatTool.town.page === 'more', n0 = list.length;
  useEffect(() => { const el = box.current, on = el?.querySelector<HTMLElement>('.on'); if (!el || !on) return; const a = on.offsetTop - el.offsetTop, b = a + on.offsetHeight; if (a < el.scrollTop) el.scrollTop = a; else if (b > el.scrollTop + el.clientHeight) el.scrollTop = b - el.clientHeight; }, [part, few, n0]);
  return (
    <div className={`town-parts ${few ? 'few' : ''}`} data-testid="town-parts" ref={box}>
      {list.map((p) => {
        const st = states.get(p), n = st === 'built' && !again ? byHand(w, s.spaceId, t, p) : 0, q = wishOfPart(t, p), way = wishNow(w, t, p).way?.name ?? '', own = !!q.own || !atMiddle(q.dials);
        const said = !st ? 'covered' : st === 'new' ? 'not built' : st === 'changed' || again ? 'changed' : n ? `${n.toLocaleString('en')} by hand` : 'built';
        return (
          <button key={p} className={`town-part ${p === part ? 'on' : ''}`} aria-pressed={p === part} onClick={() => setTownTool({ part: p })} data-testid={`town-part-${p}`}
            title={`${partName(t, p)}: ${way}${own ? ', with your numbers' : ''}\n${!st ? 'No ground left: other parts lie over it' : st === 'new' ? 'Not built yet' : st === 'changed' || again ? 'Changed since it was built: Build makes it again' : n ? `Built; ${n.toLocaleString('en')} of its streets and buildings changed or taken away by hand (they stay so when it is built again)` : 'Built'}${st ? `\n${hectares(parted.parts.get(p)?.area ?? 0)}` : ''}`}>
            <b>{partName(t, p)}</b><i className={`town-state ${said === 'not built' || said === 'changed' ? 'todo' : ''}`}>{said}</i><span className="muted">{way}{own ? ' *' : ''}</span>
          </button>
        );
      })}
    </div>
  );
}
const hectares = (m2: number) => (m2 >= 1e6 ? `${(m2 / 1e6).toFixed(1)} km²` : `${(m2 / 1e4).toFixed(m2 < 1e5 ? 1 : 0)} ha`);

/** The chosen part: its name, its way, four plain controls, and the ways further in. */
function Chosen({ t, part }: { t: Town; part: string }) {
  const s = useStore(), w = s.world!, o = s.flatTool.town, q = wishOfPart(t, part), rest = part === REST, name = rest ? t.name : t.parts.find((p) => p.id === part)?.name ?? '', state = townStates(t).get(part), busy = townBuilding();
  const ways = waysOf(w), own = !!q.own;
  return <>
    <TextBox value={name} placeholder={rest ? 'The city\'s name' : 'Name of this part'} onCommit={(v) => namePart(part, v)} title={rest ? 'The city\'s name' : 'Its name; a name such as downtown or gardens calls a way of building'} testId="town-name" />
    <label className="town-line wide" title="The way it is built"><select value={own ? 'own' : q.way} onChange={(e) => pickWay(part, e.target.value)} aria-label="Its way of building" data-testid="town-way">
      {own && <option value="own">Own numbers</option>}
      {!rest && <option value="">As the city ({wishNow(w, t, REST).way?.name})</option>}
      {ways.some((x) => x.mine) && <optgroup label="Yours">{ways.filter((x) => x.mine).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>}
      <optgroup label="Ways of building">{ways.filter((x) => !x.mine).map((x) => <option key={x.id} value={x.id} title={x.hint}>{x.name}</option>)}</optgroup>
    </select></label>
    {DIALS.map((d) => <Dial key={`${t.id}.${part}.${d.id}`} d={d} value={q.dials[d.id]} onCommit={(v) => wish(part, (x) => ({ dials: { ...x.dials, [d.id]: v } }), `${d.name} of ${partName(t, part)}`)} />)}
    {rest && (o.page === 'more' || !t.parts.length) && <>
      <label className="town-line wide" title="The wide streets through the whole city"><span>Main streets</span><select value={t.mains} onChange={(e) => changePlan({ mains: e.target.value as Town['mains'] }, 'Change the main streets')} data-testid="town-mains">{MAINS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
      {t.mains !== 'none' && <Row label="Apart" hint="How far apart the main streets are"><LenField value={t.every} min={200} max={5000} step={50} onCommit={(v) => changePlan({ every: Math.round(v) }, 'Main streets so far apart')} testId="town-every" /><UnitShort /></Row>}
      <label className="check inline" title="A street along the city's edge"><input type="checkbox" checked={t.edge} onChange={(e) => changePlan({ edge: e.target.checked }, 'A street round the city')} data-testid="town-edge" /> A street round it</label>
    </>}
    <div className="town-buttons">
      {(!rest || t.parts.length > 0) && <button className="small" disabled={busy || !state} onClick={() => void buildNow(part)} title="Build this part alone, or again; everything outside it stays the very same" data-testid="town-build-part">Build it</button>}
      <button className="small" disabled={busy || !state} onClick={() => anotherOne(part)} title="The same way with another roll: other sizes, other empty plots, other bends" data-testid="town-another">Another one</button>
    </div>
    <span className="town-folds">
      <FoldLine open={o.page === 'more'} onToggle={(v) => setTownTool({ page: v ? 'more' : '' })} label="More" testId="town-more" />
      <button type="button" className="small link" onClick={() => setTownTool({ page: 'all' })} title="Every number of its streets and buildings" data-testid="town-all">All numbers…</button>
    </span>
    {o.page === 'more' && <Some t={t} part={part} />}
  </>;
}

/** A part's numbers kept as a way of the user's own, once they are not the way's; a way of theirs deleted. */
function KeepWay({ t, part }: { t: Town; part: string }) {
  const s = useStore(), w = s.world!, q = wishOfPart(t, part);
  if (!q.own && atMiddle(q.dials)) return waysOf(w).find((x) => x.id === q.way)?.mine ? <button type="button" className="small link" onClick={() => s.execute((x) => deleteWay(x, q.way))} title="Delete this way of yours (what is built stays; parts built so are built as the city)" data-testid="town-way-delete">Delete the way {waysOf(w).find((x) => x.id === q.way)!.name}</button> : null;
  const keep = async () => {
    const now = wishNow(w, t, part), text = await s.askText('Keep as a way of mine', 'Its name (kept in this project; naming a part so calls it)', part === REST ? `My ${now.way?.name.toLowerCase() ?? 'way'}` : partName(t, part), 'Keep');
    if (!text?.trim() || s.world !== w) return;
    const id = s.execute((x) => saveWay(x, text, now.recipe, now.numbers));
    if (id) wish(part, () => ({ way: id, own: undefined, dials: { ...MIDDLE } }), `Build ${partName(t, part)} as ${text.trim()}`);
  };
  return <button type="button" className="small link" onClick={() => void keep()} title="Keep these numbers as a way of building of your own: a name calls it" data-testid="town-keep-way">Keep its numbers as a way of mine…</button>;
}

/** One of the four controls: kept when the slider is let go. */
function Dial({ d, value, onCommit }: { d: (typeof DIALS)[number]; value: number; onCommit: (v: number) => void }) {
  const [v, setV] = useState(value), box = useRef<HTMLInputElement>(null), last = useRef({ value, onCommit });
  last.current = { value, onCommit };
  useEffect(() => setV(value), [value]);
  // (The browser's own "change": once, when the slider is let go or a key moved it.)
  useEffect(() => { const el = box.current; if (!el) return; const end = () => { const n = Number(el.value); if (n !== last.current.value) last.current.onCommit(n); }; el.addEventListener('change', end); return () => el.removeEventListener('change', end); }, []);
  return (
    <label className="town-line" title={`${d.name}: ${d.low} at the left, ${d.high} at the right. ${d.hint}. In the middle: as the way has it (double-click)`} onDoubleClick={() => onCommit(50)}>
      <span>{d.short ?? d.name}</span>
      <input ref={box} type="range" min={0} max={100} step={5} value={v} onChange={(e) => setV(Number(e.target.value))} data-testid={`town-dial-${d.id satisfies keyof Dials}`} />
    </label>
  );
}
/** A text kept on Enter or on leaving the box. */
function TextBox({ value, placeholder, onCommit, title, testId }: { value: string; placeholder: string; onCommit: (v: string) => void; title: string; testId: string }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return <input value={v} placeholder={placeholder} title={title} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onCommit(v)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} data-testid={testId} />;
}
const Row = ({ label, hint, pair, children }: { label: string; hint: string; /** Two boxes. */ pair?: boolean; children: React.ReactNode }) => <label className="town-line" title={hint}><span>{label}</span><span className={`town-box ${pair ? 'pair' : ''}`}>{children}</span></label>;

// ------------------------------------------------------------------------------------------------ the numbers

/** A part's numbers as they stand, and how one is changed: from then on they are the part's own, the four controls at the middle again. */
function useNumbers(t: Town, part: string) {
  const { recipe: r, numbers: n } = wishNow(useStore().world!, t, part);
  const set = (rp: Partial<Recipe>, np: Partial<TownNumbers> = {}) => wish(part, () => ({ own: { recipe: { ...r, ...rp }, numbers: { ...n, ...np } }, dials: { ...MIDDLE } }), `Numbers of ${partName(t, part)}`);
  type Key = 'short' | 'long' | 'bent' | 'closes' | 'fronts' | 'width' | 'depth' | 'gap' | 'unequal' | 'row' | 'open' | 'askew' | 'cover' | 'joined' | 'onFront';
  const len = (key: Key, label: string, lo: number, hi: number, hint: string, step = 1) => <Row label={label} hint={hint}><LenField value={r[key] ?? 0} min={lo} max={hi} step={step} onCommit={(v) => set({ [key]: v } as Partial<Recipe>)} testId={`town-${key}`} /><UnitShort /></Row>;
  const num = (key: Key, label: string, lo: number, hi: number, unit: string, hint: string, step = 1) => <Row label={label} hint={hint}><NumberField value={r[key] ?? 0} min={lo} max={hi} step={step} onCommit={(v) => set({ [key]: v } as Partial<Recipe>)} testId={`town-${key}`} />{unit}</Row>;
  return { r, n, set, len, num };
}
/** The street pattern and its numbers: a grid at any angle and spacing, rings and spokes, none. */
function Pattern({ t, part }: { t: Town; part: string }) {
  const { r, n, set, len } = useNumbers(t, part), rings = n.pattern === 'rings';
  return <>
    <label className="town-line" title={r.streets ? TOWN_PATTERNS.find((x) => x.id === n.pattern)?.hint : 'Only the main streets and the streets between the parts'}><span>Streets</span><select value={r.streets ? n.pattern : NONE} onChange={(e) => (e.target.value === NONE ? set({ streets: false }) : set({ streets: true }, { pattern: e.target.value as TownPattern }))} data-testid="town-pattern">
      {TOWN_PATTERNS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}<option value={NONE}>None</option>
    </select></label>
    {r.streets && <>
      {rings ? <>
        {len('short', 'Rings every', 10, 2000, 'How far apart the ring streets are')}
        <Row label="Spokes" hint="How many streets leave the middle"><NumberField value={n.spokes} min={3} max={64} step={1} onCommit={(v) => set({}, { spokes: Math.round(v) })} testId="town-spokes" /></Row>
      </> : <>
        {len('short', 'Blocks, short', 10, 2000, 'A block\'s short side, from street to street')}
        {len('long', 'Blocks, long', 10, 4000, 'A block\'s long side, from street to street')}
      </>}
      <AngleRow value={n.turn} onValue={(v) => set({}, { turn: v })} rings={rings} />
    </>}
  </>;
}
/** Which way the streets run: degrees from north, or by itself (an empty box). */
function AngleRow({ value, onValue, rings }: { value: number | null; onValue: (v: number | null) => void; rings: boolean }) {
  const [text, setText] = useState(value === null ? '' : String(value));
  useEffect(() => setText(value === null ? '' : String(value)), [value]);
  const keep = (v: string) => { const n = Number(v), next = !v.trim() || !Number.isFinite(n) ? null : Math.max(0, Math.min(360, n)); if (next !== value) onValue(next); setText(next === null ? '' : String(next)); };
  return <Row label="Angle" hint={rings ? 'Which way the first spoke runs: degrees from north, clockwise. Empty: north' : 'Which way the blocks\' long sides run: degrees from north, clockwise. Empty: along the nearest main street'}>
    <input type="number" min={0} max={360} step={5} value={text} placeholder="auto" onChange={(e) => { setText(e.target.value); if (!(e.nativeEvent as Event & { inputType?: string }).inputType) keep(e.target.value); }} onBlur={() => keep(text)} onKeyDown={(e) => e.key === 'Enter' && keep(text)} data-testid="town-turn" />°
  </Row>;
}
function Storeys({ t, part }: { t: Town; part: string }) {
  const { n, set } = useNumbers(t, part), [lo, hi] = n.floors;
  return <Row label="Storeys" hint="The fewest and the most storeys (0 and 0: as the kind of building has it)" pair>
    <NumberField value={lo} min={0} max={400} step={1} onCommit={(v) => set({}, { floors: [Math.round(v), Math.max(Math.round(v), hi)] })} testId="town-floors-lo" />–<NumberField value={hi} min={0} max={400} step={1} onCommit={(v) => set({}, { floors: [Math.min(lo, Math.round(v)), Math.round(v)] })} testId="town-floors-hi" />
  </Row>;
}
/** "More": the numbers that matter most. */
function Some({ t, part }: { t: Town; part: string }) {
  const { r, len } = useNumbers(t, part);
  return <div className="town-group" data-testid="town-some"><Pattern t={t} part={part} />{r.buildings && <>{len('width', 'House width', 2, 400, 'A building\'s usual width along the street', 0.5)}<Storeys t={t} part={part} /></>}</div>;
}

const GROUPS = [['streets', 'Street pattern'], ['roads', 'Kinds of street'], ['buildings', 'Buildings'], ['kinds', 'Storeys and kinds']] as const;
/** Every number of a part's recipe, one group open at a time. */
function AllNumbers({ t, part }: { t: Town; part: string }) {
  const [open, setOpen] = useState<(typeof GROUPS)[number][0] | ''>('streets'), { r, n, set, len, num } = useNumbers(t, part), s = useStore(), w = s.world!;
  const lots = r.stand === 'lot' || r.stand === 'free', mix = n.mix ?? [], setMix = (m: NonNullable<TownNumbers['mix']>) => set({}, { mix: m.length ? m : undefined });
  const check = (label: string, on: boolean, hint: string, f: (v: boolean) => void, id: string) => <label className="check inline" title={hint}><input type="checkbox" checked={on} onChange={(e) => f(e.target.checked)} data-testid={`town-${id}`} /> {label}</label>;
  return <>
    <button type="button" className="small link town-back" onClick={() => setTownTool({ page: '' })} title="Back to the city (Esc)" data-testid="town-back"><Icon name="back" size={12} /> {partName(t, part)}</button>
    <span className="muted">Change any number: from then on they are this part's own.</span>
    {GROUPS.map(([id, name]) => (
      <div key={id} className="town-group">
        <FoldLine open={open === id} onToggle={(v) => setOpen(v ? id : '')} label={name} testId={`town-group-${id}`} />
        {open === id && id === 'streets' && <>
          <Pattern t={t} part={part} />
          {r.streets && <>
            <Row label="Follows the land" hint="How far streets give way to run with the slopes (0: straight as drawn)"><NumberField value={n.bend} min={0} max={100} step={10} onCommit={(v) => set({}, { bend: v })} testId="town-bend" />%</Row>
            {num('bent', 'Bends', 0, 100, '%', 'How far streets bend by chance (0: straight)')}
            {num('closes', 'Dead ends', 0, 100, '%', 'Of a hundred streets, so many stop short')}
          </>}
        </>}
        {open === id && id === 'roads' && <>
          {r.streets && <KindChooser block="road" value={r.street} onChoose={(k) => set({ street: k.id })} testId="town-street" label="Side streets" tag="town" />}
          <KindChooser block="road" value={n.main} onChoose={(k) => set({}, { main: k.id })} testId="town-main" label="Its own main streets" tag="town-main" />
          <Row label="Every" hint="Main streets of its own where the city's are farther apart than this (0: none)"><LenField value={n.mainEvery} min={0} max={5000} step={50} onCommit={(v) => set({}, { mainEvery: Math.round(v) })} testId="town-main-every" /><UnitShort /></Row>
          {len('fronts', 'Front to front', 0, 400, 'From the buildings on one side of a street to those on the other', 0.5)}
          {check('A square in the middle', !!r.square, 'The middle block is left open and paved', (v) => set({ square: v || undefined }), 'square')}
        </>}
        {open === id && id === 'buildings' && <>
          {check('Buildings', r.buildings, 'Off: streets alone', (v) => set({ buildings: v }), 'buildings')}
          {r.buildings && <>
            <label className="town-line wide" title={STANDS.find((x) => x.id === r.stand)?.hint}><select value={r.stand} onChange={(e) => set({ stand: e.target.value as Stand })} aria-label="How they stand" data-testid="town-stand">{STANDS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            {len('width', 'Wide', 2, 400, 'A building\'s usual width along the street', 0.5)}
            {len('depth', 'Deep', 2, 400, 'A building\'s usual depth, from front to back', 0.5)}
            {lots && len('gap', 'Gap', 0.5, 200, r.stand === 'free' ? 'The least gap between two buildings' : 'The usual gap to the next', 0.5)}
            {num('unequal', 'Big against small', 1, 200, '×', 'How much larger the biggest are than the smallest (1: all alike)')}
            {num('open', 'Left empty', 0, 100, '%', 'Of a hundred plots, so many have no building')}
            {r.stand === 'row' && num('row', 'Houses in a row', 0, 200, '', 'So many, then a way through (0: unbroken)')}
            {r.stand === 'free' && <>{num('cover', 'Built on', 1, 90, '%', 'So much of a block\'s ground is built on')}{num('joined', 'Joined', 0, 100, '%', 'Of a hundred buildings, so many stand against another')}{num('onFront', 'On the street', 0, 100, '%', 'Of a hundred buildings, so many stand along the street')}</>}
            {num('askew', 'Off square', 0, 45, '°', 'Turned by chance by up to so much')}
            {r.stand !== 'court' && r.stand !== 'free' && check('On short sides too', r.ends, 'Buildings along the blocks\' short sides too', (v) => set({ ends: v }), 'ends')}
          </>}
        </>}
        {open === id && id === 'kinds' && <>
          <Storeys t={t} part={part} />
          <KindChooser block="building" value={r.kind} onChoose={(k) => set({ kind: k.id })} testId="town-kind" label="Kind of building" tag="town" />
          {mix.map((m, i) => (
            <span key={i} className="town-mix" data-testid={`town-mix-${i}`}>
              <select value={m.kind} onChange={(e) => setMix(mix.map((x, k) => (k === i ? { ...x, kind: e.target.value } : x)))} aria-label="Kind of building in the mix">{kindOptions(w, 'building', m.kind)}</select>
              <span className="town-box"><NumberField value={m.share} min={0} max={100} step={5} onCommit={(v) => setMix(mix.map((x, k) => (k === i ? { ...x, share: v } : x)).filter((x) => x.share > 0))} title="Of a hundred buildings, so many are of this kind" testId={`town-share-${i}`} />%</span>
              <button className="small link icon-only" onClick={() => setMix(mix.filter((_, k) => k !== i))} aria-label="Take it out of the mix" title="Take it out of the mix"><Icon name="close" size={12} /></button>
            </span>
          ))}
          {mix.length < 12 && <button className="small" onClick={() => setMix([...mix, { kind: 'hall', share: 10 }])} title="Some buildings of another kind among them, your own kinds too" data-testid="town-mix-add">Mix in another kind</button>}
        </>}
      </div>
    ))}
    <KeepWay t={t} part={part} />
  </>;
}
