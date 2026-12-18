// The Fill tool's panel (D400): a template to start from, the recipe's numbers and choices (all the user's to
// change), where (a block or an area clicked, or an area drawn), and, once there is an area, what the recipe
// makes there, with Keep, Try another, Cancel. It is tried on the map as the numbers change; nothing is on the map
// until Keep.
import { useStore } from '../store.ts';
import type { FlatSettings } from '../../domain/flat.ts';
import { FILL_TEMPLATES, STANDS, templateOf, sameRecipe, myRecipes, saveRecipe, deleteRecipe, lengthOf, type Recipe, type Stand } from '../../domain/flat-fill.ts';
import { fillPlace, fillTried, keepFill, fillLast, changeLastFill, fillOld, changeOldFill, takeOutOldFill, fillOldBlock, cancelFill } from '../flat-tool.ts';
import type { FlatToolState } from '../flat-tool-state.ts';
import { KindChooser } from './FlatKinds.tsx';
import { paintOf, clearPaint } from '../../domain/flat-paint.ts';
import { MakerFoot, useKeptFold, FoldLine, CornerMenu } from './MakerFoot.tsx';

const num = (v: string, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

export function FillOptions({ f: _f }: { f: FlatSettings }) {
  const s = useStore();
  const t = s.flatTool.fill, r = t.recipe, place = fillPlace(), n = s.flatDraft.length / 2;
  const set = (patch: Partial<FlatToolState['fill']>) => s.set({ flatTool: { ...s.flatTool, fill: { ...s.flatTool.fill, ...patch } } });
  const rec = (patch: Partial<Recipe>) => set({ recipe: { ...r, ...patch } });
  const made = place && !n ? fillTried() : null;
  const tpl = templateOf(s.world, t.template), asIs = !!tpl && sameRecipe(tpl.recipe, r), mine = s.world ? myRecipes(s.world) : [];
  // Pointing at a template shows it on the map in the area chosen; leaving it shows the panel's recipe again.
  const peek = (id: string) => ({ onPointerEnter: () => { if (place) s.set({ flatFillPeek: id }); }, onPointerLeave: () => { if (s.flatFillPeek) s.set({ flatFillPeek: null }); } });
  const choose = (id: string, recipe: Recipe) => { s.set({ flatFillPeek: null }); set({ template: id, recipe: { ...recipe }, seed: 1 }); };
  const save = async () => {
    const name = await s.askText('Save as my template', 'Its name (this recipe with all its numbers and kinds, kept in this project)', tpl?.mine ? tpl.name : `My ${(tpl?.name ?? 'template').toLowerCase()}`, 'Save');
    if (!name?.trim()) return;
    const id = s.execute((w) => saveRecipe(w, name, r));
    if (id) set({ template: `my:${id}` });
  };
  const number = (key: 'short' | 'long' | 'bent' | 'closes' | 'fronts' | 'width' | 'depth' | 'gap' | 'unequal' | 'row' | 'open' | 'askew' | 'cover' | 'joined' | 'onFront' | 'gates', label: string, lo: number, hi: number, unit: string, hint: string, step = 1) => (
    <label className="inline" title={hint}>{label} <input type="number" min={lo} max={hi} step={step} value={r[key] ?? 0} onChange={(e) => rec({ [key]: num(e.target.value, lo, hi, r[key] ?? 0) } as Partial<Recipe>)} data-testid={`fill-${key}`} /> {unit}</label>
  );
  const hectares = made ? made.area / 10000 : 0, paint = s.world ? paintOf(s.world, s.spaceId) : null;
  const old = !place && !n ? fillOld() : null;
  // (flatcity-7) The template sets the numbers: the few that matter most show, the rest fold under "More numbers".
  const [more, setMore] = useKeptFold('fill-more');
  return (
    <div className="layout-options fill-options" data-testid="fill-options">
      <CornerMenu testId="fill-menu" title="More: save as my template, like a place on the map, paint how dense">
        <button className="small link" onClick={() => void save()} data-testid="fill-save" title="Keep this recipe with all its numbers and kinds under a name of yours, in this project: it stands first in this list, and goes with your library into a pack">Save as my template…</button>
        <button className={`small ${t.like ? 'on' : ''}`} onClick={() => { s.set({ flatDraft: [], flatFill: null, flatFillOld: null }); set({ like: !t.like, paint: false }); }} data-testid="fill-like" title="Point at a place you made by hand: its streets and buildings are measured (how far apart, how big, how they stand), and those numbers become the recipe below. Nothing is made until you give a place to fill">Copy the numbers of a place you made…</button>
        <label className="check inline" title="A brush for the whole map, in broad strokes: where you paint, only so many lots in a hundred of those a recipe would build are built (100: all, as where nothing is painted; 0: none). Every fill made afterwards follows it; what is on the map already stays"><input type="checkbox" checked={t.paint} onChange={(e) => { s.set({ flatDraft: [] }); set({ paint: e.target.checked, like: false }); }} data-testid="fill-paint" /> Paint how dense</label>
      </CornerMenu>
      <div className="layout-list" data-testid="fill-templates">
        {mine.map((m) => (
          <span key={m.id} className="layout-mine fill-mine" data-testid="fill-mine">
            <button className={`layout-item ${t.template === `my:${m.id}` && asIs ? 'on' : ''}`} title={`Yours: ${STANDS.find((x) => x.id === m.recipe.stand)?.name ?? ''}, with the numbers and kinds you saved`} onClick={() => choose(`my:${m.id}`, m.recipe)} {...peek(`my:${m.id}`)} data-testid={`fill-template-my-${m.id}`}>
              <svg width={30} height={30} viewBox="0 0 30 30" dangerouslySetInnerHTML={{ __html: PICTURES[STAND_PICTURE[m.recipe.stand]] ?? '' }} /><b>{m.name}</b>
            </button>
            <button className="small link" aria-label={`Delete the template ${m.name}`} title="Delete this template of yours (what it filled stays)" onClick={() => s.execute((w) => deleteRecipe(w, m.id))} data-testid={`fill-delete-${m.id}`}>×</button>
          </span>
        ))}
        {FILL_TEMPLATES.map((x) => (
          <button key={x.id} className={`layout-item ${t.template === x.id && asIs ? 'on' : ''}`} title={x.hint} onClick={() => choose(x.id, x.recipe)} {...peek(x.id)} data-testid={`fill-template-${x.id}`}>
            <svg width={30} height={30} viewBox="0 0 30 30" dangerouslySetInnerHTML={{ __html: PICTURES[x.id] ?? '' }} /><b>{x.name}</b>
          </button>
        ))}
      </div>
      <span className="muted" data-testid="fill-from">{t.template === 'like' ? 'Measured from the place you pointed at. Every number below is yours to change.' : asIs && tpl ? (tpl.mine ? `${tpl.name}: a template of yours.` : `${tpl.name}, as measured. Every number below is yours to change.`) : tpl ? `Your own recipe (begun from ${tpl.name}).` : 'Your own recipe.'}{place ? ' Point at a template to see it here.' : ''}</span>
      {t.like && <span className="muted" data-testid="fill-like-hint">{t.pick ? 'Click a block of the place to measure' : 'Click round the place to measure; double-click the last point'}. Its numbers become the recipe; nothing is made.</span>}
      <span className="seg" data-testid="fill-where">
        <button className={`small ${t.pick ? 'on' : ''}`} onClick={() => { s.set({ flatDraft: [] }); set({ pick: true }); }} data-testid="fill-pick" title="Click inside a block closed in by roads or water, or on an area of land: it is filled">Click a block</button>
        <button className={`small ${t.pick ? '' : 'on'}`} onClick={() => set({ pick: false })} data-testid="fill-draw" title="Click round the area to fill; double-click the last point">Draw round it</button>
      </span>
      {t.paint && <>
        <label className="inline" title="So many lots in a hundred are built where you paint (100: as the recipe says; 0: none)">Built <input type="number" min={0} max={100} step={5} value={t.dense} onChange={(e) => set({ dense: num(e.target.value, 0, 100, t.dense) })} data-testid="fill-dense" /> %</label>
        <label className="inline" title={`The brush's radius. The paint is in broad strokes: its cells are ${paint ? Math.round(paint.cell).toLocaleString('en') : '?'} m on this map`}>Brush <input type="number" min={1} max={20000} step={10} value={t.brush} onChange={(e) => set({ brush: num(e.target.value, 1, 20000, t.brush) })} data-testid="fill-brush" /> m</label>
        <span className="muted" data-testid="fill-paint-hint">Drag over the map. Darker: less is built there. Paint 100 % to take it off again.</span>
        <button className="small link" disabled={!paint?.any} onClick={() => s.execute((w) => clearPaint(w, s.spaceId))} data-testid="fill-paint-clear" title="Take all the paint off this map (what is built stays)">Clear the paint</button>
      </>}
      {made && <span className="muted" data-testid="fill-made">{made.streets.length.toLocaleString('en')} street{made.streets.length === 1 ? '' : 's'} · {made.buildings.length.toLocaleString('en')} building{made.buildings.length === 1 ? '' : 's'}{made.buildings.length && hectares > 0 ? <> · <span className="nowrap">{(made.buildings.length / hectares).toFixed(1)} buildings a hectare</span> · <span className="nowrap">built on {Math.round((made.covered / made.area) * 100)} %</span></> : ''}{made.walls?.length ? ` · a wall with ${(made.gates?.length ?? 0) / 2} gate${made.gates?.length === 2 ? '' : 's'}` : ''}{made.cut ? ' · no more in one fill: fill the rest in a second go' : ''}</span>}
      {old && <div className="fill-old" data-testid="fill-old">
        <span data-testid="fill-old-what"><b>Filled before</b> with {old.fill.name}: {old.streets.toLocaleString('en')} street{old.streets === 1 ? '' : 's'}, {old.buildings.toLocaleString('en')} building{old.buildings === 1 ? '' : 's'} still as made{old.stay ? `; ${old.stay.toLocaleString('en')} locked` : ''}.</span>
        <button className="small primary" onClick={changeOldFill} data-testid="fill-old-change" title="Its area and its recipe come back in hand (Enter): change a number, try another, choose another template. Nothing leaves the map before Keep; what you locked or changed by hand since stays, and the fill is made round it">Change it</button>
        <div className="layout-buttons">
          <button className="small" onClick={takeOutOldFill} data-testid="fill-old-out" title="Take what this fill made off the map: all but what you locked or changed by hand since. One Undo brings it back">Take it out</button>
          <button className="small" onClick={cancelFill} data-testid="fill-old-cancel" title="Leave it as it is (Esc)">Not this</button>
        </div>
        {old.block && <button className="small link" onClick={fillOldBlock} data-testid="fill-old-block" title="Leave that fill as it is, and fill only the block you clicked: buildings keep off what is there">Fill only the block clicked</button>}
      </div>}
      {!place && !n && !old && fillLast() && <button className="small" onClick={changeLastFill} data-testid="fill-change-last" title="Takes back the fill just kept and puts its area back, with the recipe below: change a number or choose another template, then Keep again">Take the last fill back and change it</button>}
      {old ? null : !place ? (
        <span className="muted" data-testid="fill-hint">{n ? `${n} point${n === 1 ? '' : 's'} · Enter or double-click finishes, Backspace takes one back, Esc gives up`
          : t.pick ? 'Click inside a block closed in by roads or water, or on an area of land.' : 'Click round the area to fill; double-click the last point.'}</span>
      ) : <>
        <MakerFoot id="fill" onKeep={keepFill} keepOff={!made || (!made.streets.length && !made.buildings.length)} keepTitle="Put these streets and buildings on the map (Enter). One Undo takes them back." onAnother={() => set({ seed: t.seed + 1 })} anotherTitle="The same recipe, drawn by lot again: other sizes, other lots left open" onBack={t.seed > 1 ? () => set({ seed: t.seed - 1 }) : null} onCancel={cancelFill} cancelTitle="Give this area up (Esc); nothing is made, nothing changed" />
        {place.again && <span className="muted" data-testid="fill-again">Changing the fill made here before: on Keep it goes and this comes, in one step. What you locked or changed by hand stays.</span>}
        <span className="muted">Streets stop at water and at buildings; buildings keep off water and off what is on the map{paint?.any ? ', and are fewer where less is painted' : ''}.</span>
      </>}
      <label className="check inline"><input type="checkbox" checked={r.streets} onChange={(e) => rec({ streets: e.target.checked })} data-testid="fill-streets" /> Streets</label>
      {r.streets && <>
        <KindChooser block="road" value={r.street} onChoose={(k) => rec({ street: k.id })} testId="fill-street" />
        {number('short', 'Blocks: short side', 10, 2000, 'm', 'A block\'s short side, from the middle of one street to the middle of the next')}
        {number('long', 'Long side', 10, 4000, 'm', 'A block\'s long side, from the middle of one street to the middle of the next')}
        {more && <>
        <label className="check inline" title="The blocks' long sides run along the area's own length"><input type="checkbox" checked={r.turn === null} onChange={(e) => rec({ turn: e.target.checked ? null : place ? lengthOf(place.outline) : 0 })} data-testid="fill-turn-auto" /> Along the area's length</label>
        {r.turn !== null && <label className="inline" title="Which way the blocks' long sides run: degrees clockwise from north">Long sides run <input type="number" min={0} max={180} value={r.turn} onChange={(e) => rec({ turn: num(e.target.value, 0, 180, 0) })} data-testid="fill-turn" /> °</label>}
        {number('bent', 'Bends', 0, 100, '%', 'Streets bent by lot: each crossing is moved by up to so much of a third of its block (0: straight). Try another bends them another way')}
        {number('closes', 'Dead ends', 0, 100, '%', 'Closes: so many stretches in a hundred of the streets along the blocks\' long sides stop short of the street they would meet (0: every street runs through). A house stands across the end where houses stand on the short ends too')}
        <label className="check inline" title="A street along the area's outline too: for an area in open land (a block between streets has them already)"><input type="checkbox" checked={r.edge} onChange={(e) => rec({ edge: e.target.checked })} data-testid="fill-edge" /> A street round the edge</label>
        </>}
      </>}
      <label className="check inline" title="A wall where the area's outline runs: a line of the kind you choose, the streets and buildings a little inside it"><input type="checkbox" checked={!!r.wall} onChange={(e) => rec(e.target.checked ? { wall: 'wall', gates: r.gates ?? 4 } : { wall: undefined, gateAt: undefined })} data-testid="fill-wall" /> A wall round it</label>
      {r.wall && <>
        <KindChooser block="road" value={r.wall} onChoose={(k) => rec({ wall: k.id })} testId="fill-wall-kind" label="Wall" tag="wall" />
        {r.gateAt?.length
          ? <span className="muted" data-testid="fill-gates-clicked">{made?.gates ? made.gates.length / 2 : r.gateAt.length} gate{(made?.gates ? made.gates.length / 2 : r.gateAt.length) === 1 ? '' : 's'}, where you clicked. <button className="small link" onClick={() => rec({ gateAt: undefined, gates: r.gates || 4 })} data-testid="fill-gates-number">By number again</button></span>
          : number('gates', 'Gates', 0, 200, '', 'So many gates, spread round the wall, each where a street ends at it. Try another moves them. Or click the wall on the map')}
        <span className="muted" data-testid="fill-gates-hint">Click the wall on the map where a gate is to be; click a gate to close it.</span>
      </>}
      {r.streets && <label className="check inline" title="The block nearest the middle is left open, paved: a market square. Its size is a block's"><input type="checkbox" checked={!!r.square} onChange={(e) => rec({ square: e.target.checked || undefined })} data-testid="fill-square" /> A square in the middle</label>}
      <label className="check inline"><input type="checkbox" checked={r.buildings} onChange={(e) => rec({ buildings: e.target.checked })} data-testid="fill-buildings" /> Buildings</label>
      {r.buildings && <>
        <KindChooser block="building" value={r.kind} onChoose={(k) => rec({ kind: k.id })} testId="fill-kind" />
        <label className="inline" title={STANDS.find((x) => x.id === r.stand)?.hint}><select value={r.stand} onChange={(e) => rec({ stand: e.target.value as Stand })} data-testid="fill-stand">{STANDS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        {number('width', 'Wide', 2, 400, 'm', 'A building\'s usual width along the street', 0.1)}
        {more && <>
        {number('fronts', 'Front to front, across the street', 0, 400, 'm', r.stand === 'free' ? 'The least from the fronts on one side of a street to the fronts on the other: no building stands nearer the street\'s middle than half of this' : 'From the fronts on one side of a street to the fronts on the other: each front stands half of this from the street\'s middle', 0.5)}
        {r.stand === 'free' && number('cover', 'Built on', 1, 90, '%', 'So much of each block\'s ground is built on: buildings are placed until it is reached, or no more find room')}
        {number('depth', 'Deep', 2, 400, 'm', 'A building\'s usual depth, from its front to its back', 0.5)}
        {(r.stand === 'lot' || r.stand === 'free') && number('gap', 'Gap', 0.5, 200, 'm', r.stand === 'free' ? 'The least gap between one building and the next' : 'The usual gap between one house and the next', 0.5)}
        {number('unequal', 'Unequal', 1, 30, 'times as big', 'How unequal the buildings are: the footprints of the biggest tenth against those of the smallest tenth (1: all alike)', 0.1)}
        {r.stand === 'row' && number('row', 'Rows of', 0, 200, 'houses', 'A row is so many houses, then a narrow way through (0: rows unbroken)')}
        {r.stand === 'free' && number('joined', 'Against another', 0, 100, '%', 'So many buildings in a hundred stand against another: on in line with it, or square to it at its end')}
        {r.stand === 'free' && number('onFront', 'On the street front', 0, 100, '%', 'So many buildings in a hundred stand with their front on a street\'s front line; the rest stand inside the block')}
        {number('askew', 'Off square', 0, 45, '°', r.stand === 'free' ? 'Each building stands along its block or across it, turned off that by lot, by up to so many degrees' : r.stand === 'lot' ? 'Each house is turned off its street by lot, by up to so many degrees (0: square to it)' : 'The side walls of a block lean by lot, by up to so many degrees, as lots laid out askew of their streets (0: square)')}
        {r.stand !== 'free' && number('open', 'Lots left open', 0, 95, '%', 'So many lots in a hundred stay empty, drawn by lot')}
        {r.stand !== 'free' && <label className="check inline" title="Buildings along a block's short ends too"><input type="checkbox" checked={r.ends} onChange={(e) => rec({ ends: e.target.checked })} data-testid="fill-ends" /> On the short ends too</label>}
        </>}
      </>}
      {(r.streets || r.buildings) && <FoldLine open={more} onToggle={setMore} label={more ? 'Fewer numbers' : 'More numbers'} testId="fill-more" />}
    </div>
  );
}

/** The picture of a template of the user's own: by how its buildings stand. */
const STAND_PICTURE: Record<Stand, string> = { row: 'rows', lot: 'lots', court: 'courts', free: 'slabs' };
/** A small picture of each template: its streets and how its buildings stand. */
const PICTURES: Record<string, string> = {
  slabs: '<path class="w" d="M2 2h26v26H2z" style="stroke-width:1.2"/><path d="M6 7h9M19 6v8M7 13l8 1.500M6 20h6M16 18v7M21 20l5-1M22 24h4" style="stroke-width:2.6;stroke-linecap:butt"/>',
  towers: '<path class="w" d="M2 2v26M15 2v26M28 2v26M2 2h26M2 28h26" style="stroke-width:1.4"/><path d="M6.500 4v9M6.500 15v4M6.500 21v5M10.500 4v4M10.500 10v16M19.500 4v14M19.500 20v6M23.500 4v6M23.500 12v14" style="stroke-width:3.4;stroke-linecap:butt"/>',
  old: '<path class="w" d="M2 9l9 2 8-3 9 2M2 20l10-1 7 3 9-2M11 2l1 9-1 8 2 9M20 2l-1 6 1 14-2 6" style="stroke-width:1.2"/><path d="M3.500 4l5 1-0.500 3-5-1zM13.500 4l4 0.500-0.500 2-4 0.500zM22 4h5v3l-5-1zM3.500 12l5 1.500-0.500 4-5 0.500zM14 13l4-1 0.500 6-4.500-1.500zM22 11l5 1v5l-5 1zM3.500 23h6l0.500 4h-6.500zM15 23l2.500 1-0.500 3h-3zM22 24l5-1v4h-5z" fill="currentColor" stroke="none"/>',
  walled: '<path d="M9 3h8l8 4 3 8-3 9-9 4-9-2-5-8 2-9z" fill="none" style="stroke-width:2.2"/><path class="w" d="M15 3.5l-0.500 10 1 13.500M4 15l11-1.500 12.500 1.500" style="stroke-width:1"/><path d="M8 8l4-1 0.500 4-4 1zM18 7l4 1.500-0.500 3.500-4-0.500zM7 18l5-0.500 0.500 4-4.500 0.500zM18.500 17.500l4.500 0.500-1 4-4-0.500z" fill="currentColor" stroke="none"/>',
  lanes: '<path class="w" d="M2 3h26M2 15h26M2 27h26" style="stroke-width:1"/><path d="M3 5l3 0.500v3l-3-0.500zM8 5.500l3-1v3.500l-3 0.500zM13 5h3.500v3l-3.500 0.500zM18.500 5.500l3-0.500 0.500 3-3 0.500zM24 5l3 0.500v3h-3zM3 10l3.500 0.500v3h-3.500zM8.500 10.500l3-0.500v3l-3 0.500zM14 10l3 0.500-0.500 3-3-0.500zM19 10.500h3.500v2.500l-3.500 0.500zM24.500 10l2.500 0.500v3l-3-0.500zM3 17l3 0.500v3l-3-0.500zM8 17.500l3-1v3.500l-3 0.500zM13 17h3.500v3l-3.500 0.500zM18.500 17.500l3-0.500 0.500 3-3 0.500zM24 17l3 0.500v3h-3zM3 22l3.500 0.500v3h-3.500zM8.500 22.500l3-0.500v3l-3 0.500zM14 22l3 0.500-0.500 3-3-0.500zM19 22.500h3.500v2.500l-3.500 0.500zM24.500 22l2.500 0.500v3l-3-0.500z" fill="currentColor" stroke="none"/>',
  rows: '<path class="w" d="M2 3h26M2 15h26M2 27h26" style="stroke-width:1.6"/><path d="M4 5.500h22M4 12.500h22M4 17.500h22M4 24.500h22" style="stroke-width:3;stroke-dasharray:2.400 0.600"/>',
  closes: '<path class="w" d="M3 2v26M27 2v26M3 9h17M10 21h17" style="stroke-width:1.6"/><path d="M6 4.500h17M6 13.500h15M9 16.500h15M9 25.500h15" style="stroke-width:2.800;stroke-dasharray:3 2.400"/><path d="M22 7.500h3v3h-3zM5 19.500h3v3h-3z" fill="currentColor" stroke="none"/>',
  lots: '<path class="w" d="M2 3h26M2 15h26M2 27h26" style="stroke-width:1.6"/><path d="M4 6.500h22M4 11.500h22M4 18.500h22M4 23.500h22" style="stroke-width:2.6;stroke-dasharray:2.600 2.200"/>',
  courts: '<path class="w" d="M2 2v26M15 2v26M28 2v26M2 2h26M2 15h26M2 28h26" style="stroke-width:1.4"/><path d="M4.500 4.500h8v8h-8zM17.500 4.500h8v8h-8zM4.500 17.500h8v8h-8zM17.500 17.500h8v8h-8z" style="stroke-width:2.2"/>',
};
