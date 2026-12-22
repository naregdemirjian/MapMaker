// Where a star map's stars come from: the choices of a new star map (empty, generated, or the real
// stars) and the dialog that adds more stars to a map already made.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import { Help } from '../components/Help.tsx';
import { useEscapeCloses } from '../keys.ts';
import { starMapSettings, STAR_MAP_MIN_RADIUS_LY, STAR_MAP_MAX_RADIUS_LY, STAR_MAP_RADIUS_LY } from '../../world-model/star-map.ts';
import { loadStarFile, seedsFromCatalogue, findCatalogueStar, catalogueDistance, centreName, CATALOGUE_REACH_LY, type StarSeed, type StarFile } from '../../world-model/stars.ts';
import { GALACTIC_AXES, DEFAULT_FRAME, frameJSON, isDefaultFrame, type StarMapFrame } from '../../world-model/star-frame.ts';
import { generateStarField, DEFAULT_STAR_FIELD, STAR_FIELD_MAX, type StarFieldOptions, type StarMix, type StarNaming } from '../../world-model/star-generator.ts';
import { FieldPreview, PreviewSize } from './FieldPreview.tsx';
import { ListChoices, useListReader } from './ImportStars.tsx';
import * as cmd from '../../domain/commands.ts';
import { Icon } from '../components/Icon.tsx';

export type StarSource = 'empty' | 'generated' | 'real' | 'list';

const SOURCES: Array<{ id: StarSource; name: string; text: string }> = [
  { id: 'generated', name: 'Generated stars', text: 'Invented from a few choices; re-roll until you like it.' },
  { id: 'empty', name: 'An empty map', text: 'Place every star yourself.' },
  { id: 'real', name: 'The real stars', text: 'Real stars to 100 light-years from the Sun, at their measured places.' },
  { id: 'list', name: 'From a spreadsheet', text: 'Your own list: a CSV or Excel file, or pasted cells.' },
];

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
        <label className="slider" title="Thick: stars above and below the map; close-looking ones may be far apart.">
          <span>Flat</span><input type="range" min={0} max={1} step={0.05} value={options.thickness} onChange={(e) => set({ thickness: Number(e.target.value) })} data-testid="gen-thickness" /><span>Thick</span><output className="slider-num">{Math.round(options.thickness * 100)} %</output>
        </label>
        <label className="slider" title="Clustered: dense knots with empty space between, like natural borders.">
          <span>Even</span><input type="range" min={0} max={1} step={0.05} value={options.clustering} onChange={(e) => set({ clustering: Number(e.target.value) })} data-testid="gen-clustering" /><span>Clustered</span><output className="slider-num">{Math.round(options.clustering * 100)} %</output>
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
          {/* (start-65) The pattern's number in the button's hover. */}
          <button onClick={() => set({ seed: options.seed + 1 })} title={`Another pattern from the same choices (this is pattern ${options.seed})`} data-testid="gen-reroll">Try another</button>
        </div>
        {names && <div className="muted small-note" data-testid="gen-names">Names like {names}…</div>}
      </div>
    </div>
  );
}

/** The catalogue of real stars, once it has loaded (null until then). */
function useStarFile(wanted: boolean): StarFile | null {
  const [file, setFile] = useState<StarFile | null>(null);
  useEffect(() => {
    if (!wanted || file) return;
    let live = true;
    loadStarFile().then((f) => { if (live) setFile(f); }, () => undefined);
    return () => { live = false; };
  }, [wanted, file]);
  return file;
}

/** The names a real map can be centred on: every star with a name of its own, brightest first. */
function centreNames(file: StarFile): string[] {
  return file.stars.filter((x) => x[0] === 0 || x[9] !== '').sort((a, b) => a[7] - b[7]).map((x) => x[1]);
}

/** How a map of the real stars is cut from the catalogue: its centre and reach, and the stars that gives. */
export function realCut(file: StarFile, centreText: string, reachText: string): { ok: boolean; problem: string; frame: StarMapFrame; reach: number; seeds: StarSeed[]; centre: string; fromSun: number } {
  const star = findCatalogueStar(file, centreText);
  const reach = Math.max(STAR_MAP_MIN_RADIUS_LY, Math.min(CATALOGUE_REACH_LY, Number(reachText) || 50));
  if (!star) return { ok: false, problem: `No catalogued star is called “${centreText.trim()}”. Pick one from the list.`, frame: { centre: [0, 0, 0], axes: GALACTIC_AXES }, reach, seeds: [], centre: '', fromSun: 0 };
  const frame: StarMapFrame = { centre: [star[2], star[3], star[4]], axes: GALACTIC_AXES };
  return { ok: true, problem: '', frame, reach, seeds: seedsFromCatalogue(file, { frame, radiusLy: reach }), centre: star[0] === 0 ? 'the Sun' : star[1], fromSun: catalogueDistance(star) };
}

/** The choices of a new map of the real stars: its centre star and how far it reaches, with a picture. */
function RealChoices({ file, centre, setCentre, reach, setReach }: { file: StarFile | null; centre: string; setCentre: (v: string) => void; reach: string; setReach: (v: string) => void }) {
  const names = useMemo(() => (file ? centreNames(file) : []), [file]);
  const cut = useMemo(() => (file ? realCut(file, centre, reach) : null), [file, centre, reach]);
  if (!file || !cut) return <div className="choice-body muted">Loading the catalogue…</div>;
  const short = cut.fromSun + cut.reach > CATALOGUE_REACH_LY + 1e-6;
  return (
    <div className="choice-body generator" onClick={(e) => e.stopPropagation()}>
      <div className="generator-form">
        <div className="two">
          <label title="The star at the middle of the map; distances are measured from it">Centre<input list="real-centres" value={centre} onChange={(e) => setCentre(e.target.value)} data-testid="real-centre" /></label>
          <label title="How far the map reaches from its centre, in light-years">Reach (light-years)<input type="number" min={STAR_MAP_MIN_RADIUS_LY} max={CATALOGUE_REACH_LY} value={reach} onChange={(e) => setReach(e.target.value)} data-testid="real-reach" /></label>
        </div>
        <datalist id="real-centres">{names.map((n) => <option key={n} value={n} />)}</datalist>
        {cut.ok ? (
          <p className="muted" data-testid="real-summary">
            {cut.seeds.length.toLocaleString()} stars within {cut.reach} light-years of {cut.centre}{cut.centre === 'the Sun' ? '' : `, which is ${cut.fromSun.toFixed(1)} light-years from the Sun`}.
            {short ? ` The catalogue reaches ${CATALOGUE_REACH_LY} light-years from the Sun, so the side of the map away from the Sun is complete only to ${Math.max(0, CATALOGUE_REACH_LY - cut.fromSun).toFixed(0)} light-years.` : ''}
          </p>
        ) : <p className="error" data-testid="real-summary">{cut.problem}</p>}
        <p className="muted"><Help said text="Real stars start locked (any can be unlocked). The galaxy's centre is at the top." label="About real stars" /></p>
      </div>
      <div className="generator-preview"><FieldPreview seeds={cut.seeds} radiusLy={cut.reach} /></div>
    </div>
  );
}

/** (D617) A small picture for each way to start a star map. */
function SourceIcon({ id }: { id: StarSource }) {
  const dots = id === 'generated' ? [[8, 9], [15, 6], [21, 12], [11, 17], [18, 20], [6, 22], [24, 23]] : id === 'real' ? [[16, 16], [10, 10], [22, 9], [9, 21], [23, 22], [15, 7], [6, 15]] : [];
  return (
    <svg className="star-source-icon" viewBox="0 0 30 30" width="30" height="30" aria-hidden="true">
      <circle cx="15" cy="15" r="13" fill="#05070f" stroke="rgba(150,180,255,0.35)" />
      {dots.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 0 && id === 'real' ? 2 : 1.2} fill={i % 3 === 0 ? '#ffd27a' : '#cfe0ff'} />)}
      {id === 'list' && <g stroke="#cfe0ff" strokeWidth="1"><path d="M8 10h14M8 15h14M8 20h14" /><path d="M13 7v16" /></g>}
    </svg>
  );
}

/** The star-map half of the New world dialog. */
export function NewStarMapForm({ onDone, onCancel }: { onDone: (spaceId: string) => void; onCancel?: () => void }) {
  const s = useStore();
  const [name, setName] = useState('');
  const [source, setSource] = useState<StarSource>('generated');
  const [radius, setRadius] = useState(String(STAR_MAP_RADIUS_LY));
  const [options, setOptions] = useState<StarFieldOptions>({ ...DEFAULT_STAR_FIELD, seed: 1 + Math.floor(Math.random() * 9000) });
  const [busy, setBusy] = useState(false);
  const [realCentre, setRealCentre] = useState('Sun');
  const [realReach, setRealReach] = useState('50');
  const file = useStarFile(source === 'real');
  const reader = useListReader(DEFAULT_FRAME);
  const seeds = useMemo(() => (source === 'generated' ? generateStarField(options) : []), [source, options]);
  // (D617) The preview as wide as the form (between 260 and 440 pixels), drawn at that size.
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [preview, setPreview] = useState(260);
  useEffect(() => {
    const el = bodyRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setPreview(Math.max(260, Math.min(440, Math.floor(el.clientWidth - 2)))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const create = async () => {
    setBusy(true);
    try {
      let stars: StarSeed[] = [];
      let radiusLy = Math.max(STAR_MAP_MIN_RADIUS_LY, Math.min(STAR_MAP_MAX_RADIUS_LY, Number(radius) || STAR_MAP_RADIUS_LY));
      let frame: StarMapFrame | undefined;
      let groupsOf: string[][] | undefined;
      let fallback = source === 'real' ? 'Nearby stars' : 'Star map';
      if (source === 'generated') { stars = seeds; radiusLy = options.radiusLy; }
      if (source === 'real') {
        const cut = realCut(await loadStarFile(), realCentre, realReach);
        if (!cut.ok) throw new Error(cut.problem);
        stars = cut.seeds; radiusLy = cut.reach; frame = cut.frame;
        if (cut.centre !== 'the Sun') fallback = `Stars around ${cut.centre}`;
      }
      if (source === 'list') {
        const read = reader.result?.stars ?? [];
        if (!read.length) throw new Error(reader.table ? 'No stars read: choose the position columns.' : 'Open a spreadsheet first, or paste its cells.');
        stars = read.map((x) => x.seed); groupsOf = read.map((x) => x.groups);
        radiusLy = Math.max(STAR_MAP_MIN_RADIUS_LY, Math.ceil(stars.reduce((m, x) => Math.max(m, Math.hypot(x.x, x.y)), 0) - 1e-6));
        if (reader.fileName) fallback = reader.fileName.replace(/\.[^.]+$/, '');
      }
      const id = s.execute((w) => cmd.createStarMap(w, name.trim() || fallback, { radiusLy, stars, groupsOf, ...(frame && !isDefaultFrame(frame) ? { settings: { frame: frameJSON(frame) } } : {}) }));
      if (id) onDone(id);
    } catch (e) {
      s.toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {/* (start-69) Name first, then the short note, as in every kind's form. */}
      <label>Name<input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={source === 'real' ? 'Nearby stars' : 'Star map'} data-testid="new-world-name" /></label>
      <h4>Which stars to start with</h4>
      {/* (start-62, D617) The four ways to start as four small cards in one row at the top (each its small picture and
          name; what it is in a line under them); the chosen one's settings below, its preview as large as the form is wide. */}
      <div className="star-source-cards four" role="radiogroup">
        {SOURCES.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={source === o.id} className={`star-source-card ${source === o.id ? 'on' : ''}`} onClick={() => setSource(o.id)} title={o.text} data-testid={`star-source-${o.id}`}>
            <SourceIcon id={o.id} /><b>{o.name}</b>
          </button>
        ))}
      </div>
      <p className="muted star-source-about" data-testid="star-source-about">{SOURCES.find((o) => o.id === source)?.text}</p>
      <div className="star-source-body" ref={bodyRef} onClick={(e) => e.stopPropagation()} data-testid="star-source-body">
        <PreviewSize.Provider value={preview}>
          {source === 'generated' && <GeneratorForm options={options} onChange={setOptions} seeds={seeds} />}
          {source === 'empty' && <>
            <label title="Can be changed later.">The map reaches (light-years)<input type="number" min={STAR_MAP_MIN_RADIUS_LY} max={STAR_MAP_MAX_RADIUS_LY} value={radius} onChange={(e) => setRadius(e.target.value)} data-testid="new-map-radius" /></label>
            <div className="generator-preview"><FieldPreview seeds={[]} radiusLy={Math.max(STAR_MAP_MIN_RADIUS_LY, Number(radius) || STAR_MAP_RADIUS_LY)} testId="empty-preview" /></div>
          </>}
          {source === 'real' && <RealChoices file={file} centre={realCentre} setCentre={setRealCentre} reach={realReach} setReach={setRealReach} />}
          {source === 'list' && <ListChoices reader={reader} />}
        </PreviewSize.Provider>
      </div>
      <div className="modal-actions">
        {/* (start-63, D553) No Cancel in the gallery: another card is one click away. */}
        {onCancel && <button onClick={onCancel}>Cancel</button>}
        {/* (start-66) From a spreadsheet: only once stars are read from it. */}
        <button className="primary" disabled={busy || (source === 'list' && !reader.result?.stars.length)} title={source === 'list' && !reader.result?.stars.length ? 'Open a spreadsheet or paste its cells first' : undefined} onClick={() => void create()} data-testid="create-world">Create star map</button>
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
  const file = useStarFile(source === 'real');
  const real = useMemo(() => (file && cfg ? seedsFromCatalogue(file, { frame: cfg.frame, radiusLy: cfg.radiusLy, skip: new Set(scene.stars.map((x) => x.source)) }) : null), [file, cfg?.frame, cfg?.radiusLy, scene]);
  const close = () => s.set({ dialog: null });
  useEscapeCloses(close);
  if (!cfg) return null;
  const centre = scene.centre ? centreName(scene) : 'the centre of the map';
  const realBlocked = !real ? 'Loading the catalogue…' : real.length === 0 ? `Every catalogued star within ${cfg.radiusLy} light-years of ${centre} is on the map already. To take in more, make the map reach further first (Stars, the map's panel: “The map reaches”); the catalogue goes ${CATALOGUE_REACH_LY} light-years from the Sun.` : '';
  const add = async () => {
    setBusy(true);
    try {
      const stars = source === 'real' ? real ?? [] : seeds;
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
        <div className="modal-head"><h2>Add stars</h2><button className="close icon-only" onClick={close} aria-label="Close"><Icon name="close" /></button></div>
        <div className="seg">
          <button className={source === 'generated' ? 'on' : ''} onClick={() => setSource('generated')} data-testid="add-generated">Generated stars</button>
          <button className={source === 'real' ? 'on' : ''} onClick={() => setSource('real')} data-testid="add-real">The real stars</button>
        </div>
        {source === 'generated' ? <>
          <p className="muted">These are added to the {scene.stars.length.toLocaleString()} {scene.stars.length === 1 ? 'star' : 'stars'} already on the map, as one step you can undo. They arrive selected, so you can group or adjust them at once.</p>
          <GeneratorForm options={options} onChange={setOptions} seeds={seeds} fixedRadius={cfg.radiusLy} />
        </> : (
          <p className="muted" data-testid="add-real-text">{realBlocked || `Adds the ${real!.length.toLocaleString()} catalogued ${real!.length === 1 ? 'star' : 'stars'} within ${cfg.radiusLy} light-years of ${centre} that ${real!.length === 1 ? 'is' : 'are'} not on the map yet, exactly where they are measured to be. Their positions start locked. Stars already on the map stay as they are. The catalogue goes ${CATALOGUE_REACH_LY} light-years from the Sun.`}{!realBlocked && !scene.hasReal && <Help text="Placed around where this map puts the Sun." label="About placement" />}</p>
        )}
        <div className="modal-actions">
          <button onClick={close}>Cancel</button>
          <button className="primary" disabled={busy || (source === 'real' && !!realBlocked)} onClick={() => void add()} data-testid="add-stars-confirm">{source === 'real' ? `Add ${real?.length ? real.length.toLocaleString() : 'the'} real stars` : `Add ${seeds.length} stars`}</button>
        </div>
      </div>
    </div>
  );
}
