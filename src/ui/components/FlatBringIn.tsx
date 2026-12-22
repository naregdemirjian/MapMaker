// Bringing in (the flat maps' later list, step 2): the window that says what each layer of a file becomes on the flat
// map (roads, the user's kinds, a new layer…), all of it changeable, where it lands, and brings it in as one undo step.
import { useEffect, useMemo, useRef, useState } from 'react';
import { DialogFrame } from '../shell/DialogFrame.tsx';
import { InOutTabs } from './InOut.tsx';
import { wayTitle } from '../in-out.ts';
import { useStore, store } from '../store.ts';
import { Api } from '../api.ts';
import { flatOf, groupName, thingById, type FlatGroup } from '../../domain/flat.ts';
import { isPackedId } from '../../domain/flat-chunks.ts';
import { kindsOf } from '../../domain/flat-kinds.ts';
import { bringRows, rowShapes, guessRow, targetsFor, layerChoice, groupOfTarget, exactPlace, fitPlace, sizedPlace, trueSizePlace, acrossOf, bringPlan, bringIn, lastPart, TYPE_WORDS, type Brought, type BringChoice, type BringRow, type Placement, type Box } from '../../domain/flat-bring.ts';
import { bringPending, bringNext, bringClear, bringInFiles, viewBox, BRING_ACCEPT } from '../flat-bring-files.ts';
import { ontoHere, chooseFlat } from '../flat-tool.ts';
import { shownMapView } from './MapView.tsx';
import { LenInput } from './LenInput.tsx';
import { preloadImages } from '../../render-engine/assets.ts';

const FORMAT: Record<Brought['format'], string> = { geojson: 'GeoJSON', dxf: 'DXF drawing', svg: 'SVG drawing', psd: 'Photoshop file' };
const COLOUR: Record<FlatGroup, string> = { roads: '#6b6257', water: '#3b82c4', land: '#79a85a', buildings: '#b0563a', symbols: '#222', names: '#222', pictures: '#999', ground: '#999', sheet: '#999' };

export function FlatBringInDialog() {
  const s = useStore();
  const p = bringPending();
  const close = () => { bringClear(); s.set({ dialog: null }); };
  const sp = s.world?.get('map_space', s.spaceId), f = flatOf(sp);
  if (!sp || !f || !s.world) return null;
  if (!p) return <BringChooser onClose={close} />;
  const b = p.list[0];
  return <BringOne key={`${b.file}|${p.list.length}`} b={b} more={p.list.length - 1} view={p.view} onClose={close} />;
}

/** Opened from the menu: files chosen, or dropped on the window. */
function BringChooser({ onClose }: { onClose: () => void }) {
  const [over, setOver] = useState(false);
  const read = (fl: FileList | null) => { if (fl?.length) void bringInFiles([...fl], shownMapView()?.view ?? null); };
  return (
    <DialogFrame title={wayTitle('import', 'Import drawings and data')} label="Import drawings and data" testId="flat-bring" onClose={onClose} wide side>
      <InOutTabs kind="import" on="flat-bring" />
      <div className={over ? 'drop-over' : ''} onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files); }}>
        <p className="muted">GeoJSON, DXF (text), SVG and Photoshop files, as things of this map: roads, land, buildings, names, pictures. Files sent from here (with their where-file) come back in place. You can also drop files on the map.</p>
        <label className="file-button">Choose files… <span className="muted">or drop them here</span><input type="file" multiple accept={BRING_ACCEPT} onChange={(e) => { read(e.target.files); e.target.value = ''; }} data-testid="flat-bring-files" /></label>
        <div className="modal-actions"><button onClick={onClose}>Close</button></div>
      </div>
    </DialogFrame>
  );
}

function BringOne({ b, more, view, onClose }: { b: Brought; more: number; view: Box | null; onClose: () => void }) {
  const s = useStore();
  const world = s.world!, spaceId = s.spaceId, f = flatOf(world.get('map_space', spaceId))!;
  const kinds = kindsOf(world);
  const onMap = (id: string) => (isPackedId(id) ? id.startsWith(`${spaceId}:`) : world.get('flat_thing', id)?.space_id === spaceId) && !!thingById(world, id);
  const rows = useMemo(() => bringRows(b, onMap), [b]); // eslint-disable-line react-hooks/exhaustive-deps
  const [choices, setChoices] = useState(() => new Map<string, BringChoice>(rows.map((r) => [r.key, guessRow(b, r, f, kinds)])));
  const exact = exactPlace(b);
  const mapBox: Box = [-f.width / 2, -f.height / 2, f.width / 2, f.height / 2];
  const fitTo = () => fitPlace(b, view ?? viewBox(shownMapView()?.view) ?? mapBox);
  const [place, setPlace] = useState<Placement>(() => exact ?? fitTo());
  const [busy, setBusy] = useState(false);
  // (What came from the map is left out at first: folded away below the rest, opened to bring any of it back.)
  const [showSent, setShowSent] = useState(false);
  const [how, setHow] = useState<'fit' | 'true' | 'size'>('fit');
  const choose = (r: BringRow, c: Partial<BringChoice>) => setChoices(new Map(choices).set(r.key, { ...choices.get(r.key)!, ...c }));
  const coming = rows.filter((r) => choices.get(r.key)?.as !== 'leave').reduce((n, r) => n + r.count, 0);
  const trueSize = trueSizePlace(b, place);
  const go = async () => {
    setBusy(true);
    try {
      // Pictures first: each one added to the project as a file of its own.
      const pics = rows.filter((r) => choices.get(r.key)?.as === 'picture').flatMap((r) => rowShapes(b, r).map((sh) => ({ sh, layer: b.layers[r.layer].name })));
      const pics0 = pics;
      for (const [i, { sh, layer }] of pics.entries()) {
        if (!sh.pic || sh.pic.file) continue;
        const blob = sh.pic.data ? await pngOf(sh.pic.data, sh.pic.pw!, sh.pic.ph!) : sh.pic.href ? await (await fetch(sh.pic.href)).blob() : null;
        if (!blob) continue;
        const ext = blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/webp' ? 'webp' : blob.type === 'image/gif' ? 'gif' : 'png';
        const name = `${b.file.replace(/\.[^.]+$/, '')} - ${lastPart(layer)}${pics.length > 1 ? ` ${i + 1}` : ''}`.replace(/[^\w\- ]+/g, ' ').replace(/\s+/g, ' ').trim();
        sh.pic.file = (await Api.uploadAsset(store.projectId!, new File([blob], `${name}.${ext}`, { type: blob.type }))).file;
      }
      if (pics.length) await preloadImages(pics.map((x) => x.sh.pic?.file).filter((x): x is string => !!x));
      const plan = bringPlan(b, rows, choices, place, f, kinds);
      const ids = store.execute((w) => bringIn(w, spaceId, plan, `Import ${b.file}`, (t) => ontoHere(w, t)));
      if (ids) {
        // (D640) A linked file: what came in noted, so that the next time it is not offered again.
        const hooks = bringPending()?.hooks;
        if (hooks?.after) {
          const shapes = rows.filter((r) => { const a = choices.get(r.key)?.as; return a && a !== 'leave'; }).flatMap((r) => rowShapes(b, r));
          const byFile = new Map<string, string>();
          for (const id of ids) { const t = store.world?.get('flat_thing', id); if (t?.kind === 'picture') { const file = (JSON.parse(t.props) as { file?: string }).file; if (file) byFile.set(file, id); } }
          const pics: Record<string, string> = {};
          for (const { sh, layer } of pics0) if (sh.pic?.file && byFile.has(sh.pic.file)) pics[layer] = byFile.get(sh.pic.file)!;
          void hooks.after(b, { shapes, pics });
        }
        // (Chosen, so that it can be moved, turned or sized as one.)
        if (ids.length <= 20000) chooseFlat(ids);
        store.result(`Brought in ${ids.length.toLocaleString('en')} thing${ids.length === 1 ? '' : 's'} from ${b.file}${plan.layers.length ? `, on ${plan.layers.length} new layer${plan.layers.length === 1 ? '' : 's'}` : ''}${plan.skipped ? ` (${plan.skipped} left out: drawn twice alike, too few points, or a name with no words)` : ''}. Undo takes it all back.`);
        bringNext();
        if (!bringPending()) onClose(); else store.set({});
      }
    } catch (e) { store.toast(`Could not bring it in: ${(e as Error).message}`, 'error'); } finally { setBusy(false); }
  };
  return (
    <DialogFrame title={`Import ${b.file}`} testId="flat-bring" onClose={onClose} wide>
      <div className="flat-bring">
        <p className="muted" data-testid="flat-bring-what">{FORMAT[b.format]}{b.unitName ? `, in ${b.unitName}` : ''}: {rows.reduce((n, r) => n + r.count, 0).toLocaleString('en')} shapes in {b.layers.length} layer{b.layers.length === 1 ? '' : 's'}.{more > 0 ? ` Then ${more} more file${more === 1 ? '' : 's'}.` : ''}</p>
        <div className="flat-bring-top">
          <BringPreview b={b} rows={rows} choices={choices} place={place} f={f} />
          <div className="flat-bring-place" data-testid="flat-bring-place">
            {exact ? <p><b>In place.</b> {b.ownMap ? `Made with Map Maker${b.ownMap ? ` from “${b.ownMap}”` : ''}` : 'Its metres are known'}{b.where ? ', by its where-file' : ''}: it lands where it was.</p> : <>
              <p>In the middle of the view, {how === 'true' ? 'at its true size' : how === 'fit' ? 'fitted to it' : 'at the size you gave'}. What comes in is chosen afterwards, to move, turn or size together.</p>
              <label className="inline">Across <LenInput value={Math.round(acrossOf(b, place) * 10) / 10} min={0.01} onValue={(m) => { setPlace(sizedPlace(b, place, m)); setHow('size'); }} testId="flat-bring-across" /></label>
              <span className="flat-bring-sizes">
                {trueSize && <button className={`small ${how === 'true' ? 'on' : ''}`} onClick={() => { setPlace(trueSize); setHow('true'); }} title={b.unitName ? `One of the drawing's ${b.unitName} is so much on the map` : 'Its true size, from its coordinates'} data-testid="flat-bring-true">Its true size</button>}
                <button className={`small ${how === 'fit' ? 'on' : ''}`} onClick={() => { setPlace(fitTo()); setHow('fit'); }} data-testid="flat-bring-fit">Fit to the view</button>
              </span>
            </>}
            {b.notes.length > 0 && <ul className="muted small-text" data-testid="flat-bring-notes">{b.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
          </div>
        </div>
        <div className="flat-bring-table">
        <table className="facts flat-bring-rows" data-testid="flat-bring-rows">{(showSent || rows.some((r) => !r.fromMap)) && <thead><tr><th>In the file</th><th>What</th><th>Becomes</th><th>On the layer</th></tr></thead>}<tbody>
          {[...rows.filter((r) => !r.fromMap), ...(showSent ? rows.filter((r) => r.fromMap) : [])].map((r) => {
            const c = choices.get(r.key)!, targets = targetsFor(r.type, kinds, b.frame === 'plan'), g = groupOfTarget(c.as);
            const parts = [...new Set(targets.map((t) => t.part))];
            return (
              <tr key={r.key} className={c.as === 'leave' ? 'muted' : ''} data-testid="flat-bring-row" data-source={r.source} data-type={r.type}>
                <td>{r.source}{r.fromMap && <div className="muted small-text">{b.frame === 'plan' ? 'already on this map' : 'sent from this map'}</div>}{r.hidden && !r.fromMap && <div className="muted small-text">hidden in the file</div>}</td>
                <td>{r.count.toLocaleString('en')} {TYPE_WORDS[r.type][r.count === 1 ? 0 : 1]}{r.named > 0 && r.type !== 'text' ? <div className="muted small-text">{r.named.toLocaleString('en')} named</div> : null}</td>
                <td><select value={c.as} onChange={(e) => choose(r, { as: e.target.value, ...(e.target.value === 'same' ? { layer: 'auto' } : layerChoice(f, e.target.value, r.source)) })} data-testid="flat-bring-as">
                  {parts.map((part) => part ? <optgroup key={part} label={part}>{targets.filter((t) => t.part === part).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>
                    : targets.filter((t) => !t.part).map((t) => <option key={t.id} value={t.id}>{t.name}</option>))}
                </select></td>
                <td>{c.as === 'leave' ? '' : c.as === 'same' ? <span className="muted">Their own layers</span> : <>
                  <select value={c.layer} onChange={(e) => choose(r, { layer: e.target.value })} data-testid="flat-bring-layer">
                    {f.layers.filter((l) => l.group === g).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                    <option value="new">New layer in {g ? groupName(g) : ''}</option>
                  </select>
                  {c.layer === 'new' && <input value={c.name} onChange={(e) => choose(r, { name: e.target.value })} placeholder="Its name" style={{ width: '9em', marginLeft: 4 }} data-testid="flat-bring-name" />}
                </>}</td>
              </tr>
            );
          })}
          {rows.some((r) => r.fromMap) && <tr><td colSpan={4}><button className="link" onClick={() => setShowSent(!showSent)} data-testid="flat-bring-sent">
            {showSent ? 'Fold away' : 'Show'} what {b.frame === 'plan' ? 'is already on this map' : 'was sent from this map'} ({rows.filter((r) => r.fromMap).reduce((n, r) => n + r.count, 0).toLocaleString('en')} shapes{showSent ? '' : ', left out: on the map already'})</button></td></tr>}
        </tbody></table>
        </div>
        <div className="modal-actions">
          <button onClick={onClose}>Cancel</button>
          {more > 0 && <button onClick={() => { bringNext(); store.set({}); }}>Skip this file</button>}
          <button className="primary" disabled={busy || !coming} onClick={() => void go()} data-testid="flat-bring-go">{busy ? 'Importing…' : coming ? `Import ${coming.toLocaleString('en')} shape${coming === 1 ? '' : 's'}` : 'Every layer is left out'}</button>
        </div>
      </div>
    </DialogFrame>
  );
}

/** A picture's pixels (straight RGBA) as a PNG. */
async function pngOf(data: Uint8ClampedArray, w: number, h: number): Promise<Blob> {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(data), w, h), 0, 0);
  return new Promise((ok, no) => cv.toBlob((bl) => (bl ? ok(bl) : no(new Error('the picture could not be made'))), 'image/png'));
}

/** Small: the map's sheet, and what comes in where it lands, coloured by what it becomes. */
function BringPreview({ b, rows, choices, place, f }: { b: Brought; rows: BringRow[]; choices: Map<string, BringChoice>; place: Placement; f: { width: number; height: number } }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const W = 300, H = 190;
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    c.clearRect(0, 0, W, H);
    // The box shown: the map and what comes in.
    let x0 = -f.width / 2, y0 = -f.height / 2, x1 = f.width / 2, y1 = f.height / 2;
    const shown = rows.filter((r) => choices.get(r.key)?.as !== 'leave');
    let n = 0;
    for (const r of shown) for (const sh of rowShapes(b, r)) { if (++n > 20000) break; for (let i = 0; i + 1 < sh.pts.length; i += 2) { const x = place.ox + place.k * sh.pts[i], y = place.oy + place.k * sh.pts[i + 1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    const k = 0.92 * Math.min(W / (x1 - x0 || 1), H / (y1 - y0 || 1)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const X = (x: number) => W / 2 + (x - cx) * k, Y = (y: number) => H / 2 - (y - cy) * k;
    c.fillStyle = '#f4efe2'; c.strokeStyle = '#9a8f78'; c.lineWidth = 1;
    c.fillRect(X(-f.width / 2), Y(f.height / 2), f.width * k, f.height * k); c.strokeRect(X(-f.width / 2), Y(f.height / 2), f.width * k, f.height * k);
    n = 0;
    for (const r of shown) {
      const g = groupOfTarget(choices.get(r.key)!.as === 'same' ? '' : choices.get(r.key)!.as);
      c.strokeStyle = c.fillStyle = g ? COLOUR[g] : '#555';
      for (const sh of rowShapes(b, r)) {
        if (++n > 20000) break;
        const pts = sh.pts;
        if (sh.type === 'picture' && sh.pic) { const w = sh.pic.w * place.k * k, h = sh.pic.h * place.k * k; c.strokeRect(X(place.ox + place.k * pts[0]) - w / 2, Y(place.oy + place.k * pts[1]) - h / 2, w, h); continue; }
        if (sh.type === 'point' || sh.type === 'text') { c.fillRect(X(place.ox + place.k * pts[0]) - 1.5, Y(place.oy + place.k * pts[1]) - 1.5, 3, 3); continue; }
        c.beginPath();
        for (let i = 0; i + 1 < pts.length; i += 2) { const x = X(place.ox + place.k * pts[i]), y = Y(place.oy + place.k * pts[i + 1]); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
        if (sh.type === 'area') { c.closePath(); c.globalAlpha = 0.5; c.fill(); c.globalAlpha = 1; } else { c.lineWidth = 1; c.stroke(); }
      }
    }
  }, [b, rows, choices, place, f.width, f.height]);
  return <canvas ref={ref} width={W} height={H} className="flat-bring-preview" style={{ width: W, height: H }} data-testid="flat-bring-preview" title="Where it lands on the map (the sheet is the map)" />;
}
