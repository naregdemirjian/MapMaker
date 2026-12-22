// Kinds of your own (D392): in a tool's panel, the kind is chosen, made new and changed; a chosen thing is saved as
// a kind. A kind is a named set of settings: change it and everything of that kind follows.
import { LenInput } from './LenInput.tsx';
import { useState } from 'react';
import { Help } from './Help.tsx';
import { createPortal } from 'react-dom';
import { useStore } from '../store.ts';
import { Api } from '../api.ts';
import { assetUrl, preloadImages } from '../../render-engine/assets.ts';
import { flatOf, updateThing, thingById, type Thing } from '../../domain/flat.ts';
import { ROOFS, roofOfKind } from '../../domain/flat-close.ts';
import { kindsOf, addKind, changeKind, deleteKind, joinKind, resetKind, sizeForMap, overWater, meetsOf, KIND_BLOCKS, type KindBlock, type KindOf, type RoadClass, type Cover, type BuildingClass, type NameKind } from '../../domain/flat-kinds.ts';

/** Any colour as #rrggbb (a colour box shows nothing else). */
export function hexOf(colour: string | undefined, fallback = '#888888'): string {
  if (!colour) return fallback;
  if (/^#[0-9a-f]{6}$/i.test(colour)) return colour;
  if (/^#[0-9a-f]{3}$/i.test(colour)) return `#${[...colour.slice(1)].map((c) => c + c).join('')}`;
  const m = /rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(colour);
  return m ? `#${[m[1], m[2], m[3]].map((v) => Math.max(0, Math.min(255, Number(v))).toString(16).padStart(2, '0')).join('')}` : fallback;
}
const mix = (a: string, b: string, k: number) => { const p = (h: string) => [1, 3, 5].map((i) => parseInt(hexOf(h).slice(i, i + 2), 16)); const x = p(a), y = p(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
/** A number typed, or nothing (an empty box means "not said"). */
const blank = (v: string): number | undefined => { const n = Number(v); return v.trim() !== '' && Number.isFinite(n) ? n : undefined; };
const num = (v: string, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

const LINE_STYLES: Array<[RoadClass['style'], string]> = [['road', 'A road (a band with edges)'], ['dash', 'Dashes'], ['rail', 'Railway'], ['wall', 'Solid line'], ['hedge', 'Dots']];
const NEW_KIND = '__new-kind', CHANGE_KIND = '__change-kind';
const PATTERNS: Array<[Cover['pattern'], string]> = [['none', 'Plain'], ['trees', 'Trees'], ['rows', 'Rows'], ['dots', 'Dots'], ['tufts', 'Tufts'], ['marsh', 'Marsh'], ['rocks', 'Rocks']];
const SERIF = '"Georgia", serif', SANS = '"Inter", system-ui, sans-serif';

/**
 * The kind of what a tool makes: the list of kinds, "+ New kind…" (a copy of the chosen one under a name of yours),
 * and "Change…", which opens the chosen kind's settings right here.
 */
export function KindChooser<B extends KindBlock>({ block, value, onChoose, testId, label = 'Kind', tag = '' }: { block: B; value: string; onChoose: (k: KindOf[B]) => void; testId: string; /** What the chooser is for, where a panel has two ("Main roads"); `tag` tells their buttons apart. */ label?: string; tag?: string }) {
  const s = useStore();
  const [open, setOpen] = useState<{ x: number; y: number } | null>(null);
  if (!s.world) return null;
  const kinds = kindsOf(s.world), now = kinds.get(block, value), one = KIND_BLOCKS.find((b) => b.id === block)!.one;
  const openAt = (el: Element) => { const panel = el.closest('.build-side, .flat-options') ?? el, r = panel.getBoundingClientRect(), y = Math.max(60, Math.min(window.innerHeight - 420, el.getBoundingClientRect().top - 20)); setOpen({ x: Math.min(window.innerWidth - 330, r.right + 6), y }); };
  const make = async () => {
    const name = await s.askText('New kind', `Name of the new kind of ${one} (it starts as a copy of ${now.name})`, '', 'Make it');
    if (!name?.trim()) return;
    const id = s.execute((w) => addKind(w, block, name, { from: now.id }));
    if (id) { onChoose(kindsOf(s.world!).get(block, id)); setOpen({ x: Math.min(window.innerWidth - 330, 300), y: 120 }); }
  };
  return (
    <div className="kind-chooser" data-testid={`kinds-${block}${tag}`}>
      {/* (flatcity-64) "+ New kind…" and "Change…" are the list's last entries, not a row of links under it. */}
      <label className="inline" title={`The kind of ${one} to draw. Tip: I over the map takes the kind under the mouse`}>{label}<select value={now.id} onChange={(e) => { if (e.target.value === NEW_KIND) void make(); else if (e.target.value === CHANGE_KIND) openAt(e.currentTarget); else onChoose(kinds.get(block, e.target.value)); }} data-testid={testId}>{kinds.listed(block, value).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}<option disabled>──────</option><option value={NEW_KIND}>+ New kind…</option><option value={CHANGE_KIND}>Change {now.name}…</option></select></label>
      {/* (The links stay for the keyboard and for tests, out of sight: the list's entries do the same.) */}
      <div className="kind-buttons sr-only">
        <button className="small link" onClick={() => void make()} title={`A kind of ${one} of your own: a copy of ${now.name} to change as you like`} data-testid={`kind-new-${block}${tag}`}>+ New kind…</button>
        <button className={`small link ${open ? 'on' : ''}`} onClick={(e) => (open ? setOpen(null) : openAt(e.currentTarget))} title={`The settings of ${now.name}: change them and everything of this kind follows`} data-testid={`kind-change-${block}${tag}`}>{open ? 'Done' : 'Change…'}</button>
      </div>
      {/* (flatcity-63) A kind's settings open in a small window beside the tools, not inside the narrow panel. */}
      {open && createPortal(<div className="kind-window" style={{ left: open.x, top: open.y }} data-testid={`kind-window-${block}${tag}`}>
        <div className="kind-window-head"><b>{now.name}</b><span className="muted"> · its settings: all of this kind follow</span><button className="small link" onClick={() => setOpen(null)} aria-label="Done" data-testid={`kind-done-${block}${tag}`}>Done</button></div>
        <KindEditor block={block} id={now.id} onChoose={onChoose} />
      </div>, document.body)}
    </div>
  );
}

/** A kind's settings; every change is one step that can be undone, and the map follows at once. */
function KindEditor<B extends KindBlock>({ block, id, onChoose }: { block: B; id: string; onChoose: (k: KindOf[B]) => void }) {
  const s = useStore();
  const kinds = kindsOf(s.world!), e = kinds.entry(block, id), k = e.kind;
  const sp = s.world!.get('map_space', s.spaceId), f = flatOf(sp), long = f ? Math.max(f.width, f.height) : 6000;
  const set = (patch: Record<string, unknown>) => { s.execute((w) => changeKind(w, block, k.id, patch as Partial<KindOf[B]>)); onChoose(kindsOf(s.world!).get(block, k.id)); };
  const others = kinds.listed(block).filter((o) => o.id !== k.id);
  const [joining, setJoining] = useState(false);
  const road = k as RoadClass, cover = k as Cover, bld = k as BuildingClass, nm = k as NameKind;
  return (
    <div className="kind-editor" data-testid="kind-editor">
      <label>Name<input value={k.name} onChange={(ev) => ev.target.value.trim() && set({ name: ev.target.value })} data-testid="kind-name" /></label>
      {block === 'road' && <>
        <label>Drawn as<select value={road.style} onChange={(ev) => set({ style: ev.target.value })} data-testid="kind-style">{LINE_STYLES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
        <label>Width<span className="with-unit"><LenInput min={0.1} max={2000} step={0.5} value={road.width} onValue={(v) => set({ width: v })} testId="kind-width" /></span></label>
        <label>Colour<input type="color" value={hexOf(road.fill)} onChange={(ev) => set({ fill: ev.target.value, own: true })} data-testid="kind-colour" /></label>
        {road.style === 'road' && <label>Edges<input type="color" value={hexOf(road.casing, '#8a8a8a')} onChange={(ev) => set({ casing: ev.target.value, own: true })} /></label>}
        <label title="Higher numbers are drawn on top.">Drawn above others<input type="number" min={0} max={99} step={1} value={road.rank} onChange={(ev) => set({ rank: Math.round(num(ev.target.value, 0, 99, road.rank)) })} /></label>
        <label className="check" title="Off: it leaves the map when it would be thinner than a hair"><input type="checkbox" checked={road.hideBelow === 0} onChange={(ev) => set({ hideBelow: ev.target.checked ? 0 : 0.25 })} /> Shown from far out</label>
        <label title="How high it stands (a wall, a deck): any number. Empty: not said">Height<span className="with-unit"><LenInput value={road.height} onValue={(v) => set({ height: v })} onBlank={() => set({ height: undefined })} testId="kind-height" /></span></label>
        <label title="Made by itself where these lines cross water">Over water<select value={overWater(road)} onChange={(ev) => set({ water: ev.target.value })} data-testid="kind-water"><option value="bridge">A bridge</option><option value="tunnel">A tunnel</option><option value="none">Runs on as it is</option></select></label>
        <label title="Where these lines meet others: join them, pass over (a flyover) or under">Roads and rivers it meets<select value={meetsOf(road)} onChange={(ev) => set({ meets: ev.target.value })} data-testid="kind-meets"><option value="join">Joins them</option><option value="over">Passes over</option><option value="under">Passes under</option></select></label>
        <b className="kind-group" data-testid="kind-close" title="Drawn close in, when Close-up is ticked at the top. Empty or 0: none">Close-up</b>
        {road.style === 'road' && <label title="A pavement at either side of the carriageway, so wide">Pavement<span className="with-unit"><LenInput min={0} max={100} step={0.5} value={road.pave} zeroBlank onValue={(v) => set({ pave: v })} onBlank={() => set({ pave: 0 })} testId="kind-pave" /></span></label>}
        {road.style === 'road' && <label title="Lane lines; solid middle from 4 lanes. 0 or 1: none">Lanes<input type="number" min={0} max={16} step={1} value={road.lanes || ''} onChange={(ev) => set({ lanes: blank(ev.target.value) ?? 0 })} data-testid="kind-lanes" /></label>}
        <label title="A tree at either side, one every so many metres">Trees every<span className="with-unit"><LenInput min={0} max={1000} step={1} value={road.treesEvery} zeroBlank onValue={(v) => set({ treesEvery: v })} onBlank={() => set({ treesEvery: 0 })} testId="kind-trees-every" /></span></label>
        <label title="A lamp every so many metres, at one side and the other in turn">Lamps every<span className="with-unit"><LenInput min={0} max={1000} step={1} value={road.lampsEvery} zeroBlank onValue={(v) => set({ lampsEvery: v })} onBlank={() => set({ lampsEvery: 0 })} testId="kind-lamps-every" /></span></label>
      </>}
      {block === 'area' && <>
        <label>Colour<input type="color" value={hexOf(cover.fill)} onChange={(ev) => set({ fill: ev.target.value, own: true, film: undefined })} data-testid="kind-colour" /></label>
        <label>Pattern<select value={cover.pattern} onChange={(ev) => set({ pattern: ev.target.value })} data-testid="kind-pattern">{PATTERNS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}<option value="picture">A picture of my own</option></select></label>
        {/* (D646) A picture of the user's own, repeated: its size on the ground is one picture across. */}
        {cover.pattern === 'picture' && <>
          <PatternPicture value={cover.tile ?? ''} onChange={(tile) => set({ tile: tile || undefined })} />
          <label title="How wide one picture is on the ground; it repeats every so far">One picture across<span className="with-unit"><LenInput min={0.1} max={100000} value={cover.spacing} onValue={(v) => set({ spacing: v })} testId="kind-tile-size" /></span></label>
        </>}
        {cover.pattern !== 'none' && cover.pattern !== 'picture' && <>
          <label>Pattern's colour<input type="color" value={hexOf(cover.mark)} onChange={(ev) => set({ mark: ev.target.value, treeEdge: ev.target.value, tree: mix(cover.fill, ev.target.value, 0.45), own: true })} /></label>
          <label>Spacing<span className="with-unit"><LenInput min={1} max={10000} value={cover.spacing} onValue={(v) => set({ spacing: v })} testId="kind-spacing" /></span></label>
        </>}
        <label className="check"><input type="checkbox" checked={!!cover.edge} onChange={(ev) => set({ edge: ev.target.checked ? hexOf(cover.mark) : undefined, dash: undefined })} /> A line round it</label>
        <b className="kind-group" title="Drawn only when you come near, on maps that show the close-up; nothing is added to the map">Close-up</b>
        <label title="A hedge round its edge, so wide. Empty or 0: none">Hedge<span className="with-unit"><LenInput min={0} max={50} step={0.5} value={cover.hedge} zeroBlank onValue={(v) => set({ hedge: v })} onBlank={() => set({ hedge: 0 })} testId="kind-hedge" /></span></label>
        <label title="A tree round its edge every so many metres. Empty or 0: none">Trees every<span className="with-unit"><LenInput min={0} max={1000} step={1} value={cover.edgeTrees} zeroBlank onValue={(v) => set({ edgeTrees: v })} onBlank={() => set({ edgeTrees: 0 })} testId="kind-edge-trees" /></span></label>
      </>}
      {block === 'building' && <>
        <label className="check" title="Off: the colour of the map's look"><input type="checkbox" checked={!!bld.colour} onChange={(ev) => set({ colour: ev.target.checked ? '#8f7b69' : undefined })} data-testid="kind-own-colour" /> A colour of its own</label>
        {bld.colour && <label>Colour<input type="color" value={hexOf(bld.colour)} onChange={(ev) => set({ colour: ev.target.value })} data-testid="kind-colour" /></label>}
        <label className="check" title="Drawn stronger, and kept on the map from far out"><input type="checkbox" checked={bld.landmark} onChange={(ev) => set({ landmark: ev.target.checked })} /> A landmark</label>
        <label title="How high buildings of this kind stand: any number. Empty: not said">Height<span className="with-unit"><LenInput value={bld.height} onValue={(v) => set({ height: v })} onBlank={() => set({ height: undefined })} testId="kind-height" /></span></label>
        <label title="Their floors: any number. Empty: not said">Floors<input type="number" value={bld.floors ?? ''} onChange={(ev) => set({ floors: blank(ev.target.value) })} data-testid="kind-floors" /></label>
        <b className="kind-group" title="Drawn only when you come near, on maps that show the close-up; nothing is added to the map">Close-up</b>
        <label title="Drawn close in. Ridged and hipped roofs need four corners. Front: the street side, or the first side drawn.">Roof<select value={roofOfKind(bld.roof) ?? ''} onChange={(ev) => set({ roof: ev.target.value })} data-testid="kind-roof"><option value="">None</option>{ROOFS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
      </>}
      {block === 'name' && <>
        <label title="How large the letters are on the ground, on this map">Size<span className="with-unit"><LenInput min={0.1} max={1e6} value={sizeForMap(nm.size, long)} onValue={(v) => set({ size: Math.round((v / Math.max(0.05, long / 6000)) * 100) / 100 })} testId="kind-size" /></span></label>
        <label>Letters<select value={nm.font.includes('Georgia') ? 'serif' : 'sans'} onChange={(ev) => set({ font: ev.target.value === 'serif' ? SERIF : SANS })}><option value="serif">With serifs</option><option value="sans">Plain</option></select></label>
        <label className="check"><input type="checkbox" checked={Number(nm.weight) >= 600} onChange={(ev) => set({ weight: ev.target.checked ? '600' : '400' })} /> Bold</label>
        <label className="check"><input type="checkbox" checked={nm.italic} onChange={(ev) => set({ italic: ev.target.checked })} /> Slanted</label>
        <label className="check"><input type="checkbox" checked={nm.caps} onChange={(ev) => set({ caps: ev.target.checked })} /> Capitals</label>
        <label className="check"><input type="checkbox" checked={nm.spacing > 0} onChange={(ev) => set({ spacing: ev.target.checked ? 0.35 : 0 })} /> Letters spread out</label>
        <label>Colour<select value={nm.colour.startsWith('#') ? 'own' : nm.colour} onChange={(ev) => set({ colour: ev.target.value === 'own' ? '#2b2620' : ev.target.value })}><option value="ink">The look's ink</option><option value="water">The look's water</option><option value="land">The look's green</option><option value="own">A colour of its own</option></select></label>
        {nm.colour.startsWith('#') && <label>Its colour<input type="color" value={hexOf(nm.colour)} onChange={(ev) => set({ colour: ev.target.value })} data-testid="kind-colour" /></label>}
      </>}
      {f && f.levels.length > 0 && <label title="The level things of this kind lie on, whatever level is in front">Level<select value={(k as { level?: string }).level ?? ''} onChange={(ev) => set({ level: ev.target.value || undefined })} data-testid="kind-level"><option value="">the one in front</option><option value="ground">Ground</option>{f.levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>}
      <div className="kind-buttons">
        {others.length > 0 && <button className="small link" onClick={() => setJoining(!joining)} title="Its things become another kind's, and this kind is gone" data-testid="kind-join">Join into…</button>}
        {others.length > 0 && <button className="small link danger" onClick={() => { s.execute((w) => deleteKind(w, block, k.id)); onChoose(others[0]); }} title="The kind leaves the list; the things of this kind stay as they are" data-testid="kind-delete">Delete</button>}
        {e.starter && e.changed && <button className="small link" onClick={() => { s.execute((w) => resetKind(w, block, k.id)); onChoose(kindsOf(s.world!).get(block, k.id)); }} title="This kind as it came with Map Maker" data-testid="kind-reset">As it came</button>}
      </div>
      {joining && <label>Join {k.name} into<select value="" onChange={(ev) => { const into = ev.target.value; if (!into) return; s.execute((w) => joinKind(w, block, k.id, into)); setJoining(false); onChoose(kindsOf(s.world!).get(block, into)); }} data-testid="kind-join-into"><option value="">choose a kind…</option>{others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
      <p className="muted small">Changes here reach everything of this kind.{'\u00a0'}<Help text="Changes reach everything of this kind; a thing's own settings still win." /></p>
    </div>
  );
}

/** (D646) The picture a kind of land repeats: one of the user's own, put in the project. */
function PatternPicture({ value, onChange }: { value: string; onChange: (file: string) => void }) {
  const s = useStore();
  const [busy, setBusy] = useState(false);
  const upload = async (file: File | undefined) => {
    if (!file || !s.projectId) return;
    setBusy(true);
    try { const r = await Api.uploadAsset(s.projectId, file); await preloadImages([r.file]); onChange(r.file); } catch (e) { s.toast((e as Error).message, 'error'); } finally { setBusy(false); }
  };
  return <div className="own-picture">
    {value && <img className="flat-thumb" src={assetUrl(value)} alt="" data-testid="kind-tile-thumb" />}
    <label className="file-button small">{busy ? 'Adding…' : value ? 'Another picture…' : 'Choose a picture…'}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} data-testid="kind-tile-upload" /></label>
  </div>;
}

const BLOCK_OF: Partial<Record<Thing['kind'], KindBlock>> = { road: 'road', area: 'area', building: 'building', name: 'name' };
const KIND_PROP: Record<KindBlock, string> = { road: 'cls', area: 'cover', building: 'cls', name: 'nk' };

/**
 * "Save as a kind…" (the short way to a kind: draw a thing, set it as you like, save it): a new kind with the
 * thing's kind and what the thing itself was given; the thing is of that kind from then on.
 */
export function SaveAsKind({ thing }: { thing: Thing }) {
  const s = useStore();
  const block = BLOCK_OF[thing.kind];
  if (!block || !s.world) return null;
  const save = async () => {
    const kinds = kindsOf(s.world!), from = kinds.get(block, thing.props[KIND_PROP[block]]);
    const name = await s.askText('Save as a kind', 'Name of the new kind', thing.name || '', 'Save');
    if (!name?.trim()) return;
    const f = flatOf(s.world!.get('map_space', s.spaceId)), long = f ? Math.max(f.width, f.height) : 6000;
    const p = thing.props, own: Record<string, unknown> = {};
    // (What the thing was given itself goes into the kind, and the thing then simply follows it.)
    if (block === 'road' && typeof p.width === 'number') own.width = p.width;
    if (block === 'area' && typeof p.spacing === 'number') own.spacing = p.spacing;
    if (block === 'building' && typeof p.colour === 'string') own.colour = p.colour;
    if (block === 'name') { if (typeof p.size === 'number') own.size = Math.round((p.size / Math.max(0.05, long / 6000)) * 100) / 100; if (typeof p.colour === 'string') own.colour = p.colour; }
    s.execute((w) => {
      const a = addKind(w, block, name, { from: from.id, settings: own as Partial<KindOf[typeof block]> });
      const now: Record<string, unknown> = { [KIND_PROP[block]]: a.result };
      if (block === 'road') now.width = undefined;
      if (block === 'area') now.spacing = undefined;
      if (block === 'building' || (block === 'name' && typeof p.colour === 'string')) now.colour = undefined;
      const b = updateThing(w, thing.id, { props: now });
      return { label: `Save as the kind ${name.trim()}`, diffs: [...a.diffs, ...b.diffs], result: a.result };
    });
  };
  return <button className="small" onClick={() => void save()} title="A new kind from this thing, to draw more like it" data-testid="save-as-kind">Save as a kind…</button>;
}

/** The kinds a chosen thing can be: those in the list, and its own if that was deleted since. */
export function kindOptions(world: import('../../world-model/world.ts').World, block: KindBlock, value: unknown) {
  return kindsOf(world).listed(block, value).map((c) => <option key={c.id} value={c.id}>{c.name}</option>);
}

/** (flatcity-12, D584) On the Looks page, a chosen road, house, land or name: the settings of its kind, which all of that kind follow. */
const THING_KIND: Record<string, [KindBlock, string] | undefined> = { road: ['road', 'cls'], area: ['area', 'cover'], building: ['building', 'cls'], name: ['name', 'nk'] };
export function FlatThingKindLooks({ id }: { id: string }) {
  const s = useStore();
  const t = s.world ? thingById(s.world, id) : null, b = t ? THING_KIND[t.kind] : undefined;
  if (!t || !b) return <div className="panel"><p className="muted" data-testid="looks-flat-none">This has no kind to design: its own settings are in Properties.</p></div>;
  const kinds = kindsOf(s.world!), now = kinds.entry(b[0], String(t.props[b[1]] ?? '')).kind;
  return (
    <div className="panel" data-testid="looks-flat-kind">
      <h3>{now.name} <span className="muted">· every {KIND_BLOCKS.find((k) => k.id === b[0])!.one} of this kind follows</span></h3>
      <KindEditor block={b[0]} id={now.id} onChoose={(k) => s.execute((w) => updateThing(w, t.id, { props: { [b[1]]: k.id } }, 'Change the kind'))} />
    </div>
  );
}
