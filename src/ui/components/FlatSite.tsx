// The Site tool's panel (D414): a template to start from, its numbers (each the user's to change), and, once a place
// is given, what they make in it, with Keep, Try another, Cancel. It is tried on the map as the numbers change;
// nothing is on the map until Keep.
import { useStore } from '../store.ts';
import { SITE_TEMPLATES, PITCH_SIZES, type SiteRecipe } from '../../domain/flat-site.ts';
import { sitePlace, siteTried, keepSite, peekTemplate } from '../flat-tool.ts';
import { coverOf, roadClass } from '../../domain/flat-things.ts';
import type { FlatToolState } from '../flat-tool-state.ts';
import { KindChooser } from './FlatKinds.tsx';
import { MakerFoot } from './MakerFoot.tsx';
import { HelpNote } from './Help.tsx';

const num = (v: string, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

export function SiteOptions() {
  const s = useStore();
  const t = s.flatTool.site, r = t.r, place = sitePlace(), n = s.flatDraft.length / 2;
  const set = (patch: Partial<FlatToolState['site']>) => s.set({ flatTool: { ...s.flatTool, site: { ...s.flatTool.site, ...patch } } });
  const rec = (patch: Partial<SiteRecipe>) => set({ r: { ...r, ...patch } });
  const made = place && !n ? siteTried() : null;
  const tpl = SITE_TEMPLATES.find((x) => x.id === t.template), asIs = !!tpl && JSON.stringify(tpl.recipe) === JSON.stringify(r);
  const number = (key: keyof SiteRecipe, label: string, lo: number, hi: number, hint: string, step = 1) => (
    <label className="inline site-num" title={hint}>{label} <input type="number" min={lo} max={hi} step={step} value={r[key] as number} onChange={(e) => rec({ [key]: num(e.target.value, lo, hi, r[key] as number) } as Partial<SiteRecipe>)} data-testid={`site-${key}`} /></label>
  );
  const part = (name: string, on: boolean, toggle: (v: boolean) => void, id: string, hint: string, body: React.ReactNode) => (
    <div className="strip-band" data-testid={`site-part-${id}`}>
      <label className="check site-part-head" title={hint}><input type="checkbox" checked={on} onChange={(e) => toggle(e.target.checked)} data-testid={`site-on-${id}`} /> <b>{name}</b></label>
      {on && body}
    </div>
  );
  const what: string[] = [];
  if (made) {
    what.push(`${made.ha < 10 ? made.ha.toFixed(2) : Math.round(made.ha).toLocaleString('en')} ha`);
    if (made.pathM > 0) what.push(`${Math.round(made.pathM).toLocaleString('en')} m of paths (${Math.round(made.pathM / made.ha)} a hectare)`);
    if (r.pitches > 0) what.push(`${made.pitches} pitch${made.pitches === 1 ? '' : 'es'}${made.pitches < r.pitches ? ` of ${r.pitches} (no more fit)` : ''}`);
    if (r.built > 0) what.push(`built on ${made.built.toFixed(made.built < 3 ? 1 : 0)} %`);
    if (made.stalls > 0) what.push(`${made.stalls.toLocaleString('en')} stalls`);
  }
  return (
    <div className="layout-options strip-options" data-testid="site-options">
      {/* (flatcity-39) The templates as a grid of small pictures; (citybuild-24) shown on the map while the pointer rests on one. */}
      <div className="layout-list template-grid" data-testid="site-templates" onMouseLeave={() => peekTemplate('site', null)}>
        {SITE_TEMPLATES.map((x) => (
          <button key={x.id} className={`layout-item ${t.template === x.id && asIs ? 'on' : ''}`} title={x.hint} onMouseEnter={() => { if (place) peekTemplate('site', x.recipe); }} onClick={() => { peekTemplate('site', null); set({ template: x.id, r: { ...x.recipe }, seed: 1 }); }} data-testid={`site-template-${x.id}`}>
            <SitePicture r={x.recipe} />
            <span>{x.name}</span>
          </button>
        ))}
      </div>
      <HelpNote id="tool-site" times={0}><span data-testid="site-from">{asIs && tpl ? tpl.hint + '.' : tpl ? `Your own site (begun from ${tpl.name}).` : 'Your own site.'}</span></HelpNote>
      {made && <span className="muted" data-testid="site-made">{what.join(' · ')}</span>}
      {place?.on && <span className="muted" data-testid="site-on-area">The area you clicked stays as it is; the rest is made on it.</span>}
      {!place ? <>
        <span className="seg" data-testid="site-way">
          {/* (flatcity-116) In the same order and words as Fill's and Buildings': a click first, then by hand. */}
          <button className={`small ${t.pick ? 'on' : ''}`} onClick={() => set({ pick: true })} data-testid="site-pick" title="An area of land you made, or the land closed in by streets">Click a place</button>
          <button className={`small ${!t.pick ? 'on' : ''}`} onClick={() => set({ pick: false })} data-testid="site-draw">Draw round it</button>
        </span>
        <span className="muted" data-testid="site-hint">{n ? `${n} point${n === 1 ? '' : 's'} · Enter or double-click closes it, Backspace takes one back, Esc gives up`
          : t.pick ? 'Click an area of land on the map, or land closed in by streets.' : 'Click round the place; double-click the last point.'}</span>
      </> : <>
        <MakerFoot id="site" onKeep={keepSite} keepOff={!made || (!made.areas.length && !made.lines.length && !made.buildings.length)} keepTitle="Put it on the map (Enter). One Undo takes it back." onAnother={() => set({ seed: t.seed + 1 })} anotherTitle="The same numbers, the paths and trees drawn by lot again" onBack={t.seed > 1 ? () => set({ seed: t.seed - 1 }) : null} onCancel={() => s.set({ flatSite: null })} cancelTitle="Give this place up (Esc); nothing is made" />
      </>}
      <div className="strip-bands" data-testid="site-parts">
        {part('Ground', !!r.ground, (v) => rec({ ground: v ? tpl?.recipe.ground || 'park' : '' }), 'ground', 'The land of the whole place', <KindChooser block="area" value={r.ground} onChoose={(c) => rec({ ground: c.id })} testId="site-ground" tag="ground" />)}
        {part('A line round it', !!r.edge, (v) => rec({ edge: v ? 'hedge' : '' }), 'edge', 'A wall, a hedge or a fence along the outline', <KindChooser block="road" value={r.edge} onChoose={(c) => rec({ edge: c.id })} testId="site-edge" tag="edge" />)}
        {part('Paths', r.paths > 0 || r.ring, (v) => rec(v ? { paths: 450, ring: true } : { paths: 0, ring: false }), 'paths', 'Paths inside the place', <>
          <KindChooser block="road" value={r.path} onChoose={(c) => rec({ path: c.id })} testId="site-path" tag="paths" />
          {number('paths', 'Paths: m a hectare', 0, 3000, 'How many metres of path for each hectare of the place (real parks: 310 to 630 in small ones, 140 to 350 above 4 ha)', 10)}
          <label className="check" title="A path all the way round, just inside the edge"><input type="checkbox" checked={r.ring} onChange={(e) => rec({ ring: e.target.checked })} data-testid="site-ring" /> One round</label>
          <label className="check" title="Straight paths in a grid (a cemetery); off: winding from side to side (a park)"><input type="checkbox" checked={r.straight} onChange={(e) => rec({ straight: e.target.checked })} data-testid="site-straight" /> Straight, in a grid</label>
        </>)}
        {part('Trees', r.trees > 0, (v) => rec({ trees: v ? 15 : 0 }), 'trees', 'Trees in clumps, off the paths', <>
          <KindChooser block="area" value={r.tree} onChoose={(c) => rec({ tree: c.id })} testId="site-tree" tag="trees" />
          {number('trees', '% of the ground', 0, 90, 'How much of the place lies under trees')}
        </>)}
        {part('Pitches', r.pitches > 0, (v) => rec({ pitches: v ? 1 : 0 }), 'pitches', 'Pitches or courts, side by side', <>
          <KindChooser block="area" value={r.pitchCover} onChoose={(c) => rec({ pitchCover: c.id })} testId="site-pitchCover" tag="pitches" />
          {number('pitches', 'At most', 0, 60, 'How many: as many of them as fit are made')}
          <label className="inline" title="Sizes to pick from; the measured ones are the middles of real pitches in eight cities">Size<select value={PITCH_SIZES.find((p) => p.long === r.pitchLong && p.short === r.pitchShort)?.name ?? ''} onChange={(e) => { const p = PITCH_SIZES.find((x) => x.name === e.target.value); if (p) rec({ pitchLong: p.long, pitchShort: p.short }); }} data-testid="site-pitch-size">
            <option value="">Your own</option>
            {PITCH_SIZES.map((p) => <option key={p.name} value={p.name}>{p.name} ({p.long} × {p.short}{p.measured ? '' : ', by the rules'})</option>)}
          </select></label>
          {number('pitchLong', 'Long m', 2, 400, 'A pitch\'s length')}
          {number('pitchShort', 'Wide m', 2, 400, 'A pitch\'s width')}
        </>)}
        {part('Buildings', r.built > 0, (v) => rec({ built: v ? 30 : 0 }), 'built', 'Buildings at one side of the place', <>
          <KindChooser block="building" value={r.building} onChoose={(c) => rec({ building: c.id })} testId="site-building" tag="buildings" />
          {number('built', 'Built on %', 0, 90, 'The share of the ground the buildings stand on (real schools: 17 to 49)', 0.5)}
          {number('buildings', 'In', 1, 40, 'How many buildings share it')}
        </>)}
        {part('Aisles', r.aisles > 0, (v) => rec({ aisles: v ? 17 : 0 }), 'aisles', 'The ways between the rows of a car park', <>
          <KindChooser block="road" value={r.aisle} onChoose={(c) => rec({ aisle: c.id })} testId="site-aisle" tag="aisles" />
          {number('aisles', 'One every m', 0, 200, 'From one aisle to the next: two rows of cars and the way between (real car parks: 15 to 25 m)', 0.5)}
        </>)}
        {part('Stalls', r.stalls > 0, (v) => rec({ stalls: v ? 3 : 0 }), 'stalls', 'Market stalls in double rows (a guess: stalls are not on the maps measured)', <>
          <KindChooser block="building" value={r.stall} onChoose={(c) => rec({ stall: c.id })} testId="site-stall" tag="stalls" />
          {number('stalls', 'Each m', 0, 30, 'A stall\'s width and depth', 0.5)}
          {number('between', 'Rows apart m', 1, 30, 'The way between one double row and the next', 0.5)}
        </>)}
      </div>
    </div>
  );
}

/** (flatcity-39) A site template in a small picture: its ground, edge, paths, trees, pitches and buildings. */
function SitePicture({ r }: { r: SiteRecipe }) {
  const ground = r.ground ? coverOf(r.ground).fill : '#f4f0e4';
  return (
    <svg className="template-pic" viewBox="0 0 60 26" width={60} height={26} aria-hidden="true">
      <rect x={1} y={1} width={58} height={24} fill={ground} stroke={r.edge ? roadClass(r.edge).fill : '#bbb'} strokeWidth={r.edge ? 1.6 : 0.5} />
      {r.ring && r.paths > 0 && <rect x={5} y={5} width={50} height={16} fill="none" stroke="#a08868" strokeWidth={0.9} />}
      {r.paths > 0 && (r.straight ? <path d="M5 13h50M30 5v16" stroke="#a08868" strokeWidth={0.9} /> : <path d="M5 18C20 4 38 24 55 8" fill="none" stroke="#a08868" strokeWidth={0.9} />)}
      {r.trees > 0 && [[12, 9], [16, 11], [44, 17], [48, 15], [40, 8]].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r={2.2} fill="#6f9f58" />)}
      {r.pitches > 0 && <rect x={22} y={8} width={16} height={10} fill={coverOf(r.pitchCover).fill} stroke="#fff" strokeWidth={0.6} />}
      {r.built > 0 && [[8, 4], [46, 4], [8, 18]].slice(0, Math.max(1, Math.min(3, r.buildings))).map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width={7} height={5} fill="#9a8470" />)}
    </svg>
  );
}
