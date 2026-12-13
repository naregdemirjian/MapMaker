// Where a star map's stars come from: the choices of a new star map (empty, generated, or the real
// stars) and the dialog that adds more stars to a map already made.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import { starMapSettings, STAR_MAP_MIN_RADIUS_LY, STAR_MAP_MAX_RADIUS_LY, STAR_MAP_RADIUS_LY } from '../../world-model/star-map.ts';
import { loadStarFile, seedsFromCatalogue, isStarClass, type StarSeed } from '../../world-model/stars.ts';
import { generateStarField, DEFAULT_STAR_FIELD, STAR_FIELD_MAX, type StarFieldOptions, type StarMix, type StarNaming } from '../../world-model/star-generator.ts';
import { STAR_COLOURS, starRadius } from '../../render-engine/stars.ts';
import * as cmd from '../../domain/commands.ts';

export type StarSource = 'empty' | 'generated' | 'real';

const SOURCES: Array<{ id: StarSource; name: string; text: string }> = [
  { id: 'generated', name: 'Generated stars', text: 'An invented star field made from a few choices. You see it before it is made, and can re-roll it until you like it.' },
  { id: 'empty', name: 'An empty map', text: 'No stars at all. Place every star yourself with the Add star tool.' },
  { id: 'real', name: 'The real stars', text: 'The 978 catalogued stars within 50 light-years of the Sun, exactly where they are measured to be. Rename, hide, rank and add to them freely.' },
];

/** A picture of a star field as the map will show it, seen from above. */
function FieldPreview({ seeds, radiusLy }: { seeds: StarSeed[]; radiusLy: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1, size = 260;
    c.width = size * dpr; c.height = size * dpr;
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#05070f'; ctx.fillRect(0, 0, size, size);
    const k = (size / 2 - 8) / radiusLy, mid = size / 2;
    ctx.strokeStyle = 'rgba(150,180,255,0.18)'; ctx.lineWidth = 1;
    for (const f of [0.5, 1]) { ctx.beginPath(); ctx.arc(mid, mid, radiusLy * f * k, 0, Math.PI * 2); ctx.stroke(); }
    // Faintest first, so the bright stars end on top.
    for (const s of [...seeds].sort((a, b) => (b.abs_mag ?? 9) - (a.abs_mag ?? 9))) {
      const cls = s.cls && isStarClass(s.cls) ? s.cls : '?';
      ctx.fillStyle = STAR_COLOURS[cls];
      ctx.globalAlpha = (s.abs_mag ?? 9) > 9 ? 0.75 : 1;
      ctx.beginPath(); ctx.arc(mid + s.x * k, mid - s.y * k, Math.max(0.7, starRadius(s.abs_mag ?? 9, 0, s.rank ?? 0) * 0.55), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }, [seeds, radiusLy]);
  return <canvas ref={ref} className="field-preview" style={{ width: 260, height: 260 }} data-testid="field-preview" />;
}

/** The generator's choices, with the preview beside them. `maxRadius` keeps a field inside a map that already exists. */
function GeneratorForm({ options, onChange, seeds, fixedRadius }: { options: StarFieldOptions; onChange: (o: StarFieldOptions) => void; seeds: StarSeed[]; fixedRadius?: number }) {
  const set = (patch: Partial<StarFieldOptions>) => onChange({ ...options, ...patch });
  const num = (v: string, lo: number, hi: number, fallback: number) => { const n = Number(v); return Number.isFinite(n) && v.trim() ? Math.max(lo, Math.min(hi, n)) : fallback; };
  const names = seeds.filter((s) => !s.numbered).slice(0, 7).map((s) => s.name).join(', ');
  return (
    <div className="generator" data-testid="generator">
      <div className="generator-form">
        <div className="two">
          <label>How many stars<input type="number" min={2} max={STAR_FIELD_MAX} value={options.count} onChange={(e) => set({ count: Math.round(num(e.target.value, 1, STAR_FIELD_MAX, options.count)) })} data-testid="gen-count" /></label>
          <label title="How far from the centre the stars reach">Reach (light-years)<input type="number" min={STAR_MAP_MIN_RADIUS_LY} max={fixedRadius ?? STAR_MAP_MAX_RADIUS_LY} value={options.radiusLy} onChange={(e) => set({ radiusLy: num(e.target.value, 1, fixedRadius ?? STAR_MAP_MAX_RADIUS_LY, options.radiusLy) })} data-testid="gen-radius" /></label>
        </div>
        <label className="slider" title="Flat keeps every star on the map's plane. Thick spreads them far above and below it, so stars that look close can be far apart.">
          <span>Flat</span><input type="range" min={0} max={1} step={0.05} value={options.thickness} onChange={(e) => set({ thickness: Number(e.target.value) })} data-testid="gen-thickness" /><span>Thick</span>
        </label>
        <label className="slider" title="Even spreads the stars out. Clustered gathers them into dense knots with empty space between: natural borders.">
          <span>Even</span><input type="range" min={0} max={1} step={0.05} value={options.clustering} onChange={(e) => set({ clustering: Number(e.target.value) })} data-testid="gen-clustering" /><span>Clustered</span>
        </label>
        <label>Kinds of star<select value={options.mix} onChange={(e) => set({ mix: e.target.value as StarMix })} data-testid="gen-mix">
          <option value="realistic">Like the real sky: mostly dim red dwarfs</option>
          <option value="bright">A brighter sky: many Sun-like and hotter stars</option>
          <option value="dim">A dim backwater: red and brown dwarfs</option>
        </select></label>
        <label>Names<select value={options.naming} onChange={(e) => set({ naming: e.target.value as StarNaming })} data-testid="gen-naming">
          <option value="mixed">Names for the brighter stars, numbers for the rest</option>
          <option value="invented">Every star gets an invented name</option>
          <option value="catalogue">Catalogue numbers only</option>
        </select></label>
        <label className="check"><input type="checkbox" checked={options.centreStar} onChange={(e) => set({ centreStar: e.target.checked })} data-testid="gen-centre" /> A home star at the very centre</label>
      </div>
      <div className="generator-preview">
        <FieldPreview seeds={seeds} radiusLy={Math.max(1, options.radiusLy)} />
        <div className="buttons">
          <button onClick={() => set({ seed: options.seed + 1 })} title="Another field from the same choices" data-testid="gen-reroll">Re-roll</button>
          <span className="muted">Field no. {options.seed}</span>
        </div>
        {names && <div className="muted small-note" data-testid="gen-names">Names like {names}…</div>}
      </div>
    </div>
  );
}

/** The star-map half of the New world dialog. */
export function NewStarMapForm({ onDone, onCancel }: { onDone: (spaceId: string) => void; onCancel: () => void }) {
  const s = useStore();
  const [name, setName] = useState('');
  const [source, setSource] = useState<StarSource>('generated');
  const [radius, setRadius] = useState(String(STAR_MAP_RADIUS_LY));
  const [options, setOptions] = useState<StarFieldOptions>({ ...DEFAULT_STAR_FIELD, seed: 1 + Math.floor(Math.random() * 9000) });
  const [busy, setBusy] = useState(false);
  const seeds = useMemo(() => (source === 'generated' ? generateStarField(options) : []), [source, options]);
  const create = async () => {
    setBusy(true);
    try {
      let stars: StarSeed[] = [];
      let radiusLy = Math.max(STAR_MAP_MIN_RADIUS_LY, Math.min(STAR_MAP_MAX_RADIUS_LY, Number(radius) || STAR_MAP_RADIUS_LY));
      if (source === 'generated') { stars = seeds; radiusLy = options.radiusLy; }
      if (source === 'real') { stars = seedsFromCatalogue(await loadStarFile()); radiusLy = 50; }
      const fallback = source === 'real' ? 'Nearby stars' : 'Star map';
      const id = s.execute((w) => cmd.createStarMap(w, name.trim() || fallback, { radiusLy, stars }));
      if (id) onDone(id);
    } catch (e) {
      s.toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <p className="muted">A star map is a flat map in light-years, seen from above. It has its own stars, territories and history, drawn and animated exactly as on a planet.</p>
      <label>Name<input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={source === 'real' ? 'Nearby stars' : 'Star map'} data-testid="new-world-name" /></label>
      <h4>Which stars to start with</h4>
      {SOURCES.map((o) => (
        <div key={o.id} className={`choice ${source === o.id ? 'on' : ''}`} onClick={() => setSource(o.id)} data-testid={`star-source-${o.id}`}>
          <label className="check"><input type="radio" name="star-source" checked={source === o.id} onChange={() => setSource(o.id)} /> <b>{o.name}</b></label>
          <div className="muted">{o.text}</div>
          {source === o.id && o.id === 'generated' && <div className="choice-body" onClick={(e) => e.stopPropagation()}><GeneratorForm options={options} onChange={setOptions} seeds={seeds} /></div>}
          {source === o.id && o.id === 'empty' && (
            <div className="choice-body" onClick={(e) => e.stopPropagation()}>
              <label title="How far the map reaches from its centre. It can be changed later.">The map reaches (light-years)<input type="number" min={STAR_MAP_MIN_RADIUS_LY} max={STAR_MAP_MAX_RADIUS_LY} value={radius} onChange={(e) => setRadius(e.target.value)} data-testid="new-map-radius" /></label>
            </div>
          )}
          {source === o.id && o.id === 'real' && <div className="choice-body muted">Their positions start locked, so the map stays accurate; any star can be unlocked. The Sun sits at the centre and the centre of the galaxy is at the top.</div>}
        </div>
      ))}
      <div className="modal-actions">
        <button onClick={onCancel}>Cancel</button>
        <button className="primary" disabled={busy} onClick={() => void create()} data-testid="create-world">Create star map</button>
      </div>
    </>
  );
}

/** Add many stars to the current star map: a generated field, or the real stars. */
export function AddStarsDialog() {
  const s = useStore();
  const scene = s.scene;
  const cfg = starMapSettings(s.world!.get('map_space', s.spaceId));
  const [source, setSource] = useState<'generated' | 'real'>('generated');
  const [options, setOptions] = useState<StarFieldOptions>({ ...DEFAULT_STAR_FIELD, count: 60, radiusLy: cfg?.radiusLy ?? 50, centreStar: false, seed: 1 + Math.floor(Math.random() * 9000) });
  const [busy, setBusy] = useState(false);
  const taken = useMemo(() => scene.stars.map((x) => x.name), [scene]);
  const seeds = useMemo(() => (source === 'generated' ? generateStarField(options, taken) : []), [source, options, taken]);
  const close = () => s.set({ dialog: null });
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  });
  if (!cfg) return null;
  const realBlocked = scene.hasReal ? 'This map already has the real stars.' : cfg.radiusLy < 50 ? `The real stars reach 50 light-years from the Sun; this map reaches ${cfg.radiusLy}. Make it larger first (Style mode, Grid and size).` : '';
  const add = async () => {
    setBusy(true);
    try {
      const stars = source === 'real' ? seedsFromCatalogue(await loadStarFile()) : seeds;
      const ids = s.execute((w) => cmd.addStars(w, s.spaceId, stars, source === 'real' ? 'Add the real stars' : `Generate ${stars.length} stars`));
      if (ids) { s.setStarMode('stars'); s.selectStars(ids); close(); }
    } catch (e) {
      s.toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal wide" role="dialog" aria-label="Add stars" data-testid="add-stars-dialog">
        <div className="modal-head"><h2>Add stars</h2><button className="close" onClick={close} aria-label="Close">×</button></div>
        <div className="seg">
          <button className={source === 'generated' ? 'on' : ''} onClick={() => setSource('generated')} data-testid="add-generated">Generated stars</button>
          <button className={source === 'real' ? 'on' : ''} onClick={() => setSource('real')} data-testid="add-real">The real stars</button>
        </div>
        {source === 'generated' ? <>
          <p className="muted">These are added to the {scene.stars.length.toLocaleString()} {scene.stars.length === 1 ? 'star' : 'stars'} already on the map, as one step you can undo. They arrive selected, so you can group or adjust them at once.</p>
          <GeneratorForm options={options} onChange={setOptions} seeds={seeds} fixedRadius={cfg.radiusLy} />
        </> : (
          <p className="muted">{realBlocked || 'Adds the 978 catalogued stars within 50 light-years of the Sun, exactly where they are measured to be, with the Sun at the centre of the map. Their positions start locked. Stars already on the map stay as they are.'}</p>
        )}
        <div className="modal-actions">
          <button onClick={close}>Cancel</button>
          <button className="primary" disabled={busy || (source === 'real' && !!realBlocked)} onClick={() => void add()} data-testid="add-stars-confirm">{source === 'real' ? 'Add the real stars' : `Add ${seeds.length} stars`}</button>
        </div>
      </div>
    </div>
  );
}
