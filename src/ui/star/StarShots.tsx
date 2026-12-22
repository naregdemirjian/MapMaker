import { useEffect, useRef, useState, type ReactNode } from 'react';
import { settled } from '../keep-typed.ts';
import { useStore, store } from '../store.ts';
import { Api } from '../api.ts';
import * as cmd from '../../domain/commands.ts';
import { type Instant, add, fromJSONValue, toJSONValue, fromStore, compare, gregorian, type Precision } from '../../core-time/index.ts';
import {
  defaultShot, timeAt, cameraAt, RESOLUTIONS, FRAME_RATES, EASES, QUICK_MOVES, CUE_NAMES, STILL_SIZES, stillSize,
  withKey, withoutKey, holdAt, quickMove, rescaleShot, newCue, speedText,
  type ShotSettings, type Ease, type Cue, type CueKind, type FocusCue, type DrawCue, type NamesCue, type CalloutCue,
} from '../../presentation/sequence.ts';
import { passDefsFor, runExport, runStill, shotTheme, mattePowers } from '../../presentation/export-driver.ts';
import { isStarMap, starMapSettings } from '../../world-model/star-map.ts';
import { themeList, themeLibrary, resolveLook, mapLook } from '../../star-look/look.ts';
import { THEME_FIELDS, CATEGORIES, FIELD, FONTS, fontCss, showValue, type LookField, type LookValue } from '../../star-look/fields.ts';
import { isPower } from '../../star-borders/settings.ts';
import { PROJECTIONS, MAX_TILT, tiltOf, in3D, eyeFor, type ProjectionName, type Camera } from '../../render-engine/camera.ts';
import type { PassName } from '../../render-engine/map-renderer.ts';
import { parseJSON } from '../../temporal-engine/engine.ts';
import { DateField, NumberField, deleteNow } from './StarPanels.tsx';
import { Help } from '../components/Help.tsx';
import { currentShot } from './StarMapView.tsx';
import { saveShot, withCue } from '../shot-edit.ts';
import { to3D, toFlat } from './depth-view.ts';
import { startShotExport, ShotExportPlace, exportUnits, exportGuessWords } from '../components/ExportJob.tsx';
import { JobBar } from '../components/Jobs.tsx';
import { progressWords } from '../jobs.ts';
import { Icon, Fold } from '../components/Icon.tsx';

export function ShotsPanel() {
  const s = useStore();
  const w = s.world!;
  const shots = w.all('sequence').sort((a, b) => a.created_seq - b.created_seq);
  const create = () => {
    let start: Instant = s.time, end: Instant = add(s.time, 365);
    // (starmap-44) A new shot covers the whole story, from the first change to the last.
    const changes = s.engine?.changeInstants() ?? [];
    if (changes.length) { start = changes[0]; end = changes[changes.length - 1]; if (compare(end, start) <= 0) end = add(start, 365); }
    if (s.selection?.kind === 'event') {
      const ev = w.get('event', s.selection.id);
      if (ev && ev.id !== 'evt_base') {
        start = fromStore(ev.start_day, ev.start_ms);
        end = ev.end_day !== null ? fromStore(ev.end_day, ev.end_ms ?? 0) : add(start, 30);
      }
    }
    const settings = defaultShot(s.spaceId, s.camera, start, end);
    const id = s.execute((wd) => cmd.createSequence(wd, `Shot ${shots.length + 1}`, settings));
    if (id) s.set({ shotId: id, shotFrame: 0, presentCamera: null, cueId: null });
  };
  return (
    <aside className="left">
      <section className="section">
        <div className="section-head"><span>Shots</span><button className="small" onClick={create} data-testid="new-shot">+ Shot</button></div>
        <div className="section-body">
          {shots.map((sh) => (
            <div key={sh.id} className={`row ${s.shotId === sh.id ? 'sel' : ''}`} onClick={() => s.set({ shotId: sh.id, shotFrame: 0, presentCamera: null, cueId: null, spaceId: parseJSON<ShotSettings | null>(sh.settings, null)?.spaceId ?? s.spaceId })}>{sh.name}</div>
          ))}
          {!shots.length && <div className="muted pad">No shots yet. A shot turns a stretch of history into a camera move you can export. Press + Shot for the whole story, or choose an event in Territory to base a shot on its dates.</div>}
        </div>
      </section>
    </aside>
  );
}

// ---------------------------------------------------------------- small pieces

const closed = new Set<string>(['look-settings']);

/** A part of the panel that can be folded away (remembered while the program runs). */
function Part({ id, title, children, extra, help }: { id: string; title: string; children: ReactNode; extra?: ReactNode; help?: ReactNode }) {
  const [, force] = useState(0);
  const open = !closed.has(id);
  return (
    <div className={`fold ${open ? 'open' : ''}`} data-testid={`fold-${id}`}>
      <h4 className="fold-head" onClick={() => { if (open) closed.add(id); else closed.delete(id); force((n) => n + 1); }}><span><Fold open={open} /> {title}</span>{help && <span onClick={(e) => e.stopPropagation()}><Help text={help} label={`About ${title}`} /></span>}{extra}</h4>
      {open && <div className="fold-body">{children}</div>}
    </div>
  );
}

const secs = (frame: number, fps: number): string => `${(frame / fps).toFixed(2)} s`;

function EaseSelect({ value, onChange, testId }: { value: Ease; onChange: (e: Ease) => void; testId?: string }) {
  return (
    <select className="ease" value={value} onChange={(e) => onChange(e.target.value as Ease)} title={EASES.find((x) => x.id === value)?.hint} data-testid={testId}>
      {EASES.map((x) => <option key={x.id} value={x.id} title={x.hint}>{x.name}</option>)}
    </select>
  );
}

/** Chosen stars as chips, with a list to add more (named stars of the map). */
function StarChooser({ ids, onChange, testId }: { ids: string[]; onChange: (ids: string[]) => void; testId: string }) {
  const s = useStore();
  const named = s.scene.stars.filter((x) => x.name && !x.numbered).sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name));
  return (
    <div className="chips">
      {ids.map((id) => <span key={id} className="chip">{s.scene.byId.get(id)?.name ?? id}<button className="link icon-only" onClick={() => onChange(ids.filter((x) => x !== id))} title="Leave this star out"><Icon name="close" size={12} /></button></span>)}
      <select value="" onChange={(e) => e.target.value && onChange([...ids, e.target.value])} data-testid={testId}>
        <option value="">Add a star…</option>
        {named.filter((x) => !ids.includes(x.id)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
    </div>
  );
}

// ---------------------------------------------------------------- the shot editor

export function ShotEditor() {
  const s = useStore();
  const w = s.world!;
  const shot = currentShot();
  const row = s.shotId ? w.get('sequence', s.shotId) : null;
  const [name, setName] = useState(row?.name ?? '');
  useEffect(() => setName(row?.name ?? ''), [s.shotId]);
  if (!shot || !row) return <aside className="right"><div className="panel"><h3>Shots</h3><p className="muted">Pick a shot on the left, or press + Shot.</p></div></aside>;
  const update = (patch: Partial<ShotSettings>) => saveShot(row.id, { ...shot, ...patch });
  const starMap = isStarMap(w.get('map_space', shot.spaceId));
  const seconds = shot.frames / shot.fps;
  const setFrames = (fps: number, secsWanted: number) => {
    const frames = Math.max(2, Math.round(fps * secsWanted));
    saveShot(row.id, rescaleShot(shot, fps, frames));
    s.set({ shotFrame: Math.min(s.shotFrame, frames - 1) });
  };
  const res = RESOLUTIONS.find((r) => r.width === shot.width && r.height === shot.height)?.id ?? 'custom';
  return (
    <aside className="right" data-testid="shot-editor">
      <div className="panel shot-panel">
        <h3>Shot</h3>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => settled(name) && name.trim() && name !== row.name && s.execute((wd) => cmd.updateSequence(wd, row.id, { name: name.trim() }))} data-keep="" /></label>
        <div className="two">
          <label>Seconds<NumberField min={0.1} max={3600} step={0.5} value={Number(seconds.toFixed(3))} onCommit={(n) => setFrames(shot.fps, n)} testId="shot-seconds" /></label>
        </div>
        <HistoryKeys shot={shot} id={row.id} />
        <CameraKeys shot={shot} id={row.id} starMap={starMap} />
        {starMap && <Cues shot={shot} id={row.id} />}
        <TextOverlays shot={shot} id={row.id} />
        <ShotLook shot={shot} id={row.id} starMap={starMap} />
        {/* (starmap-45) Frame rate and picture size matter only for the export: they are in its fold. */}
        <ShotExport shot={shot} name={row.name} format={<>
          <label>Frame rate<select value={shot.fps} onChange={(e) => setFrames(Number(e.target.value), seconds)}>{FRAME_RATES.map((f) => <option key={f} value={f}>{f} fps</option>)}</select></label>
        <label>Resolution<select value={res} onChange={(e) => { const r = RESOLUTIONS.find((x) => x.id === e.target.value); if (r) update({ width: r.width, height: r.height }); }}>
          {RESOLUTIONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}{res === 'custom' && <option value="custom">Custom {shot.width} x {shot.height}</option>}
        </select></label>
        <div className="two">
          <label>Width<NumberField min={16} max={16384} step={1} value={shot.width} onCommit={(n) => update({ width: Math.round(n) })} /></label>
          <label>Height<NumberField min={16} max={16384} step={1} value={shot.height} onCommit={(n) => update({ height: Math.round(n) })} /></label>
        </div>
        </>} />
        <ShotStill shot={shot} name={row.name} />
        {/* (D528, present-59) Delete shot stands apart from the export buttons. */}
        <div className="shot-foot"><span className="spacer" /><button className="danger small" onClick={() => deleteNow(row.name, (wd) => cmd.deleteSequence(wd, row.id), () => store.set({ shotId: null, cueId: null }))} data-testid="shot-delete">Delete shot</button></div>
      </div>
    </aside>
  );
}

// ---------------------------------------------------------------- history

function HistoryKeys({ shot, id }: { shot: ShotSettings; id: string }) {
  const s = useStore();
  const keys = [...shot.time].sort((a, b) => a.frame - b.frame);
  const last = keys.length - 1;
  const setKeys = (time: ShotSettings['time']) => saveShot(id, { ...shot, time });
  const setAt = (frame: number, t: Instant | null) => { if (t) setKeys(keys.map((k) => (k.frame === frame ? { ...k, at: toJSONValue(t) } : k))); };
  const here = s.shotFrame;
  const eases = new Set(keys.slice(0, last).map((k) => k.ease ?? 'glide'));
  const pace: Ease | '' = eases.size === 1 ? [...eases][0] : '';
  return (
    <Part id="history" title="History shown" help={'Each key fixes the date shown then; history runs between keys, a hold pauses it.'}>
      <label title="Sets how history moves between every pair of keys at once">Pacing
        <select value={pace} onChange={(e) => { if (e.target.value) setKeys(keys.map((k, i) => (i < last ? { ...k, ease: e.target.value as Ease } : k))); }} data-testid="time-pacing">
          {pace === '' && <option value="">Mixed</option>}
          {EASES.map((x) => <option key={x.id} value={x.id} title={x.hint}>{x.name}</option>)}
        </select>
      </label>
      <div className="keys">
        {keys.map((k, i) => (
          <div key={k.frame} className={`key-row ${k.frame === here ? 'here' : ''}`}>
            <button className="link key-time" onClick={() => s.set({ shotFrame: k.frame, presentCamera: null, playing: false })} title="Go to this key">{i === 0 ? 'From' : i === last ? 'To' : secs(k.frame, shot.fps)}</button>
            <DateField value={fromJSONValue(k.at)} onChange={(t) => setAt(k.frame, t)} testId={i === 0 ? 'shot-from' : i === last ? 'shot-to' : `time-key-${i}`} />
            {i < last ? <EaseSelect value={k.ease} onChange={(e) => setKeys(keys.map((x) => (x.frame === k.frame ? { ...x, ease: e } : x)))} testId={`time-ease-${i}`} /> : <span />}
            {i > 0 && i < last ? <button className="link icon-only" title="Take this key out" onClick={() => setKeys(withoutKey(keys, k.frame))}><Icon name="close" size={12} /></button> : <span />}
            {i < last && <div className="key-speed muted">{speedText(shot, i)}</div>}
          </div>
        ))}
      </div>
      <div className="buttons">
        <button onClick={() => setKeys(withKey(keys, { frame: here, at: toJSONValue(timeAt(shot, here)) }))} disabled={here === 0 || here === shot.frames - 1} title="Adds a key here; change its date to speed history up or slow it down." data-testid="add-time-key">Add a key here</button>
        <button onClick={() => setKeys(holdAt(shot, here, shot.fps))} disabled={here >= shot.frames - 2} title="History pauses here 1 s; the rest plays faster to arrive on time." data-testid="hold-time">Hold here for 1 s</button>
      </div>
    </Part>
  );
}

// ---------------------------------------------------------------- camera

function cameraWords(c: Camera, starMap: boolean): string {
  // (present-84) In plain words, against the whole map: "the whole map", "3 times closer".
  const r = c.zoom / Math.max(1e-9, store.homeCamera().zoom);
  const parts = [r > 0.85 && r < 1.18 ? 'the whole map' : r >= 1.18 ? `${r < 10 ? r.toFixed(1).replace(/\.0$/, '') : Math.round(r)} times closer` : `${(1 / r).toFixed(1).replace(/\.0$/, '')} times further out`];
  if (Math.round(c.rotation)) parts.push(`turned ${Math.round(c.rotation)}°`);
  if (starMap && in3D(c)) parts.push(`in 3D, from ${Math.round(tiltOf(c))}°`);
  else if (starMap && tiltOf(c)) parts.push(`tilt ${Math.round(tiltOf(c))}°`);
  return parts.join(' · ');
}

function CameraKeys({ shot, id, starMap }: { shot: ShotSettings; id: string; starMap: boolean }) {
  const s = useStore();
  const keys = [...shot.camera].sort((a, b) => a.frame - b.frame);
  const last = keys.length - 1;
  const live = s.presentCamera ?? cameraAt(shot, s.shotFrame);
  const radius = starMapSettings(s.world?.get('map_space', shot.spaceId))?.radiusLy ?? 50;
  const setKeys = (camera: ShotSettings['camera']) => saveShot(id, { ...shot, camera });
  const store_ = (frame: number) => { setKeys(withKey(keys, { frame, camera: { ...live } })); s.set({ presentCamera: null, shotFrame: frame }); };
  return (
    <Part id="camera" title="Camera" help={starMap && in3D(live) ? <>Drag turns, right-drag moves, scroll zooms, middle-drag flies in and out; then store the view at a key. The camera moves from key to key, also between the flat map and 3D.</> : <>Drag to pan, scroll to zoom{starMap ? '; middle button or Alt+right-drag leans the map back into 3D' : ''}, then store it at a key. The camera moves from key to key: pan, zoom, turn{starMap ? ' and tilt' : ''}.</>}>
      {/* (D6000) The flat map or 3D, as on the map itself. */}
      {starMap && <div className="seg" role="group" aria-label="How the shot sees the map">
        <button className={in3D(live) ? '' : 'on'} aria-pressed={!in3D(live)} title="The flat map, seen from straight above" onClick={() => s.set({ presentCamera: toFlat(live) })} data-testid="shot-map">Map</button>
        <button className={in3D(live) ? 'on' : ''} aria-pressed={in3D(live)} title="The stars where they stand in space" onClick={() => s.set({ presentCamera: to3D(live, radius) })} data-testid="shot-3d">3D</button>
      </div>}
      {/* (starmap-57) Turn and tilt first, then the buttons that store them; a view not yet stored says so. */}
      <div className="two">
        <label>Turn (degrees)<input type="number" value={Math.round(live.rotation)} onChange={(e) => s.set({ presentCamera: { ...live, rotation: Number(e.target.value) } })} data-testid="shot-rotation" /></label>
        {starMap && <label title={in3D(live) ? 'From where the map is seen: 0 is straight above, 90 from the side, 180 straight below.' : 'Lays the map back like a table top; 0 is straight above.'}>Tilt (degrees)<input type="number" min={0} max={in3D(live) ? 180 : MAX_TILT} value={Math.round(tiltOf(live))} onChange={(e) => s.set({ presentCamera: { ...live, tilt: Math.max(0, Math.min(in3D(live) ? 180 : MAX_TILT, Number(e.target.value) || 0)) } })} data-testid="shot-tilt" /></label>}
      </div>
      {s.presentCamera && <p className="hint unstored" data-testid="camera-unstored">This view is not stored yet: store it at a key below, or it is lost when the shot moves.</p>}
      <div className="buttons">
        <button onClick={() => store_(0)} data-testid="set-start-view">Set start view</button>
        <button onClick={() => store_(shot.frames - 1)} data-testid="set-end-view">Set end view</button>
        <button onClick={() => store_(s.shotFrame)} disabled={s.shotFrame === 0 || s.shotFrame === shot.frames - 1} data-testid="add-camera-key">Add a key here</button>
      </div>
      <div className="keys">
        {keys.map((k, i) => (
          <div key={k.frame} className={`key-row camera ${k.frame === s.shotFrame ? 'here' : ''}`}>
            <button className="link key-time" onClick={() => s.set({ shotFrame: k.frame, presentCamera: null, playing: false })} title="Go to this key">{i === 0 ? 'Start' : i === last ? 'End' : secs(k.frame, shot.fps)}</button>
            <span className="key-words">{cameraWords(k.camera, starMap)}</span>
            {i < last ? <EaseSelect value={k.ease} onChange={(e) => setKeys(keys.map((x) => (x.frame === k.frame ? { ...x, ease: e } : x)))} testId={`camera-ease-${i}`} /> : <span />}
            {i > 0 && i < last ? <button className="link icon-only" title="Take this key out" onClick={() => setKeys(withoutKey(keys, k.frame))}><Icon name="close" size={12} /></button> : <span />}
          </div>
        ))}
      </div>
      <div className="quick-moves">
        <span className="muted">Quick moves:</span>
        {QUICK_MOVES.filter((m) => starMap || !m.stars).map((m) => <button key={m.id} className="small" title={m.hint} onClick={() => { setKeys(quickMove(shot, m.id, starMap ? eyeFor(radius) : undefined)); s.set({ presentCamera: null }); }} data-testid={`move-${m.id}`}>{m.name}</button>)}
      </div>
      {!starMap && <label>Projection<select value={shot.camera[0].camera.projection} onChange={(e) => setKeys(shot.camera.map((k) => ({ ...k, camera: { ...k.camera, projection: e.target.value as ProjectionName } })))}>
        {PROJECTIONS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select></label>}
    </Part>
  );
}

// ---------------------------------------------------------------- cues

function cueWords(c: Cue, names: (id: string) => string): string {
  if (c.kind === 'focus') return [...c.powers.map(names), ...c.stars.map(names)].join(', ') || 'nothing chosen yet';
  if (c.kind === 'draw') return c.routes.length ? c.routes.map(names).join(', ') : 'every route';
  if (c.kind === 'names') return c.which === 'territory' ? 'territory names' : c.stars.length ? c.stars.map(names).join(', ') : 'every star name';
  return `“${c.text}”`;
}

function Cues({ shot, id }: { shot: ShotSettings; id: string }) {
  const s = useStore();
  const w = s.world!;
  const cues = shot.cues ?? [];
  const nameOf = (x: string): string => w.get('entity', x)?.name ?? s.scene.byId.get(x)?.name ?? w.get('star_route', x)?.name ?? x;
  const addCue = (kind: CueKind) => {
    const c = newCue(kind, shot, s.shotFrame);
    saveShot(id, { ...shot, cues: [...cues, c] });
    s.set({ cueId: c.id, shotTool: kind === 'focus' ? 'focus' : kind === 'callout' ? 'callout' : s.shotTool });
  };
  const chosen = cues.find((c) => c.id === s.cueId) ?? null;
  return (
    <Part id="cues" title="Cues" help={'Cues bring things on at set moments; border changes follow their own events.'}>
      <div className="buttons">
        <button className="small" onClick={() => addCue('focus')} data-testid="add-focus">+ Focus</button>
        <button className="small" onClick={() => addCue('draw')} data-testid="add-draw">+ Draw routes on</button>
        <button className="small" onClick={() => addCue('names')} data-testid="add-names">+ Names arrive</button>
        <button className="small" onClick={() => addCue('callout')} data-testid="add-callout">+ Callout</button>
      </div>
      {cues.map((c) => (
        <div key={c.id} className={`row cue-row ${c.id === s.cueId ? 'sel' : ''}`} onClick={() => s.set({ cueId: c.id, shotFrame: c.inFrame, presentCamera: null, playing: false })} data-testid={`cue-${c.kind}`}>
          <span className={`cue-kind ${c.kind}`}>{CUE_NAMES[c.kind]}</span>
          <span className="cue-words">{cueWords(c, nameOf)}</span>
          <span className="muted">{(c.inFrame / shot.fps).toFixed(1)}–{(c.outFrame / shot.fps).toFixed(1)} s</span>
          <button className="link icon-only" title="Take this cue out" onClick={(e) => { e.stopPropagation(); saveShot(id, { ...shot, cues: cues.filter((x) => x.id !== c.id) }); if (s.cueId === c.id) s.set({ cueId: null }); }}><Icon name="close" size={12} /></button>
        </div>
      ))}
      {chosen && <CueEditor shot={shot} id={id} cue={chosen} />}
    </Part>
  );
}

function CueEditor({ shot, id, cue }: { shot: ShotSettings; id: string; cue: Cue }) {
  const s = useStore();
  const w = s.world!;
  const set = (patch: Partial<Cue>) => saveShot(id, withCue(shot, cue.id, patch));
  const last = shot.frames - 1;
  const frameOf = (sec: number) => Math.max(0, Math.min(last, Math.round(sec * shot.fps)));
  const powers = w.all('entity').filter((e) => isPower(e)).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="cue-editor" data-testid="cue-editor">
      <div className="three">
        <label title={cue.kind === 'draw' ? 'When the routes start drawing' : 'When it comes on'}>Starts (s)<NumberField min={0} max={last / shot.fps} step={0.1} value={Number((cue.inFrame / shot.fps).toFixed(2))} onCommit={(n) => set({ inFrame: Math.min(frameOf(n), cue.outFrame) })} testId="cue-in" /></label>
        <label title={cue.kind === 'draw' ? 'When they are drawn whole (they stay drawn)' : 'When it has gone'}>{cue.kind === 'draw' ? 'Drawn by (s)' : 'Ends (s)'}<NumberField min={0} max={last / shot.fps} step={0.1} value={Number((cue.outFrame / shot.fps).toFixed(2))} onCommit={(n) => set({ outFrame: Math.max(frameOf(n), cue.inFrame) })} testId="cue-out" /></label>
        {cue.kind !== 'draw' && <label title="How long it takes to come on and to go">Fade (s)<NumberField min={0} max={10} step={0.1} value={Number((cue.fade / shot.fps).toFixed(2))} onCommit={(n) => set({ fade: Math.max(0, Math.round(n * shot.fps)) })} testId="cue-fade" /></label>}
      </div>
      {cue.kind === 'focus' && <FocusFields cue={cue} set={set} powers={powers} />}
      {cue.kind === 'draw' && (
        <div className="checks">
          <p className="muted">None ticked: all routes.</p>
          {w.all('star_route').filter((r) => r.space_id === shot.spaceId).map((r) => (
            <label key={r.id} className="check"><input type="checkbox" checked={(cue as DrawCue).routes.includes(r.id)} onChange={(e) => set({ routes: e.target.checked ? [...(cue as DrawCue).routes, r.id] : (cue as DrawCue).routes.filter((x) => x !== r.id) })} /> {r.name || 'Unnamed route'}</label>
          ))}
        </div>
      )}
      {cue.kind === 'names' && (
        <>
          <label>Names<select value={(cue as NamesCue).which} onChange={(e) => set({ which: e.target.value as NamesCue['which'] })} data-testid="names-which">
            <option value="stars">Star names</option><option value="territory">Names of territories</option>
          </select></label>
          {(cue as NamesCue).which === 'stars' && <><p className="muted">None chosen: all stars.</p><StarChooser ids={(cue as NamesCue).stars} onChange={(stars) => set({ stars })} testId="names-add-star" /></>}
        </>
      )}
      {cue.kind === 'callout' && <CalloutFields cue={cue} set={set} />}
    </div>
  );
}

function FocusFields({ cue, set, powers }: { cue: FocusCue; set: (p: Partial<FocusCue>) => void; powers: Array<{ id: string; name: string; color: string }> }) {
  return (
    <>
      <p className="muted">Choose below, or click stars and territories on the preview (Focus tool).</p>
      <div className="checks">
        {powers.map((p) => <label key={p.id} className="check"><input type="checkbox" checked={cue.powers.includes(p.id)} onChange={(e) => set({ powers: e.target.checked ? [...cue.powers, p.id] : cue.powers.filter((x) => x !== p.id) })} data-testid={`focus-power-${p.name}`} /> <span className="swatch" style={{ background: p.color }} /> {p.name}</label>)}
      </div>
      <StarChooser ids={cue.stars} onChange={(stars) => set({ stars })} testId="focus-add-star" />
      <div className="two">
        <label title="How far the rest fades toward the background">Fade the rest<input type="range" min={0} max={1} step={0.05} value={cue.dim} onChange={(e) => set({ dim: Number(e.target.value) })} data-testid="focus-dim" /><output className="slider-num">{Math.round(cue.dim * 100)} %</output></label>
        <label title="How much colour the rest loses">Take colour away<input type="range" min={0} max={1} step={0.05} value={cue.grey} onChange={(e) => set({ grey: Number(e.target.value) })} data-testid="focus-grey" /><output className="slider-num">{Math.round(cue.grey * 100)} %</output></label>
      </div>
      <div className="two">
        <label title="The lit circle round each chosen star (pixels of a 1920-wide frame)">Light round stars<NumberField min={10} max={600} step={5} value={cue.radius} onCommit={(n) => set({ radius: n })} /></label>
        <label title="How soft the edge of the light is">Soft edge<NumberField min={0} max={300} step={5} value={cue.soft} onCommit={(n) => set({ soft: n })} /></label>
      </div>
    </>
  );
}

function CalloutFields({ cue, set }: { cue: CalloutCue; set: (p: Partial<CalloutCue>) => void }) {
  const s = useStore();
  const w = s.world!;
  const [text, setText] = useState(cue.text);
  useEffect(() => setText(cue.text), [cue.id]);
  const places = w.all('star_place').filter((p) => p.space_id === s.spaceId);
  const anchorValue = cue.anchor.kind === 'point' ? 'point' : `${cue.anchor.kind}:${cue.anchor.id}`;
  const named = s.scene.stars.filter((x) => x.name && !x.numbered).sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name));
  return (
    <>
      <label>Text<textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text !== cue.text && set({ text })} data-testid="callout-text" data-keep="" /></label>
      <label title="Choose here; clicking the preview (Callout tool) adds a new callout instead.">Points at<select value={anchorValue} onChange={(e) => {
        const v = e.target.value;
        if (v === 'point') return;
        const [kind, ref] = v.split(':');
        set({ anchor: kind === 'star' ? { kind: 'star', id: ref } : { kind: 'place', id: ref } });
      }} data-testid="callout-anchor">
        {cue.anchor.kind === 'point' && <option value="point">The point clicked</option>}
        <optgroup label="Stars">{named.map((x) => <option key={x.id} value={`star:${x.id}`}>{x.name}</option>)}</optgroup>
        {places.length > 0 && <optgroup label="Places">{places.map((p) => <option key={p.id} value={`place:${p.id}`}>{p.name || 'Unnamed place'}</option>)}</optgroup>}
      </select></label>
      <div className="three">
        <label title="Sideways offset in pixels (1920-wide frame); negative is left.">Across<NumberField min={-1500} max={1500} step={10} value={cue.dx} onCommit={(n) => set({ dx: n })} /></label>
        <label title="Where the text sits, up or down from what it points at (negative: above)">Down<NumberField min={-1000} max={1000} step={10} value={cue.dy} onCommit={(n) => set({ dy: n })} /></label>
        <label>Size<NumberField min={8} max={120} step={1} value={cue.size} onCommit={(n) => set({ size: n })} /></label>
      </div>
      <div className="two">
        <label>Colour<input type="color" value={cue.colour} onChange={(e) => set({ colour: e.target.value })} /></label>
        <label className="check"><input type="checkbox" checked={cue.box} onChange={(e) => set({ box: e.target.checked })} /> In a box</label>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- text

function TextOverlays({ shot, id }: { shot: ShotSettings; id: string }) {
  const s = useStore();
  const update = (patch: Partial<ShotSettings>) => saveShot(id, { ...shot, ...patch });
  const dateOverlay = shot.overlays.find((o) => o.kind === 'date');
  const title = shot.overlays.find((o) => o.id === 'title');
  const startT = fromJSONValue(shot.time[0].at), endT = fromJSONValue(shot.time[shot.time.length - 1].at);
  const live = s.presentCamera ?? cameraAt(shot, s.shotFrame);
  return (
    <Part id="text" title="Text">
      <label className="check"><input type="checkbox" checked={!!dateOverlay} onChange={(e) => update({ overlays: e.target.checked ? [...shot.overlays, defaultShot(shot.spaceId, live, startT, endT, shot.fps, shot.frames / shot.fps).overlays[0]] : shot.overlays.filter((o) => o.kind !== 'date') })} /> Show the date</label>
      {dateOverlay && <label>Date detail<select value={dateOverlay.datePrecision} onChange={(e) => update({ overlays: shot.overlays.map((o) => (o.kind === 'date' ? { ...o, datePrecision: e.target.value as Precision } : o)) })}>
        <option value="year">Year</option><option value="month">Month</option><option value="day">Day</option><option value="minute">Hour and minute</option><option value="second">Seconds</option>
      </select></label>}
      <label>Title<input value={title?.text ?? ''} placeholder="(none)" onChange={(e) => {
        const text = e.target.value;
        const rest = shot.overlays.filter((o) => o.id !== 'title');
        update({ overlays: text ? [...rest, { id: 'title', kind: 'text', text, x: 0.5, y: 0.1, size: 56, color: '#f4efe6', background: null, align: 'center', inFrame: 0, outFrame: shot.frames - 1, fade: Math.round(shot.fps / 2), datePrecision: 'day' }] : rest });
      }} data-testid="shot-title" data-keep="" /></label>
    </Part>
  );
}

// ---------------------------------------------------------------- look for this shot

const STAR_SWITCHES: Array<{ pass: PassName; name: string }> = [
  { pass: 'background', name: 'Colour of space' }, { pass: 'nebula', name: 'Nebula, dust and grain' }, { pass: 'graticule', name: 'Grid' },
  { pass: 'regions', name: 'Regions' }, { pass: 'fills', name: 'Territory fills' }, { pass: 'borderGlow', name: 'Border glow' }, { pass: 'borders', name: 'Border lines' },
  { pass: 'routes', name: 'Routes' }, { pass: 'stalks', name: 'Stalks' }, { pass: 'starGlow', name: 'Star glow' }, { pass: 'stars', name: 'Stars' },
  { pass: 'places', name: 'Places' }, { pass: 'starNames', name: 'Star names' }, { pass: 'labels', name: 'Territory names' },
  { pass: 'legend', name: 'Legend and titles' }, { pass: 'callouts', name: 'Callouts' },
];
const PLANET_SWITCHES: Array<{ pass: PassName; name: string }> = [
  { pass: 'graticule', name: 'Latitude and longitude grid' }, { pass: 'land', name: 'Land' }, { pass: 'fills', name: 'Territory fill' }, { pass: 'borders', name: 'Border lines' }, { pass: 'labels', name: 'Country labels' },
];

function ShotLook({ shot, id, starMap }: { shot: ShotSettings; id: string; starMap: boolean }) {
  const s = useStore();
  const w = s.world!;
  const update = (patch: Partial<ShotSettings>) => saveShot(id, { ...shot, ...patch });
  const themes = starMap ? themeList(themeLibrary(w)) : [];
  const hide = new Set(shot.hide ?? []);
  const on = (p: PassName): boolean => (p === 'graticule' ? shot.graticule : p === 'labels' ? shot.labels : !hide.has(p));
  const flip = (p: PassName, v: boolean) => {
    if (p === 'graticule') return update({ graticule: v });
    if (p === 'labels') return update({ labels: v });
    const next = new Set(hide);
    if (v) next.delete(p); else next.add(p);
    update({ hide: next.size ? [...next] : undefined });
  };
  return (
    <Part id="look" title="Look for this shot">
      {starMap && (
        <label title="A theme for this shot only; own looks of stars, groups and powers still apply.">Theme
          <select value={shot.theme && themes.some((t) => t.id === shot.theme) ? shot.theme : ''} onChange={(e) => update({ theme: e.target.value || undefined })} data-testid="shot-theme">
            <option value="">The map’s own look</option>
            {themes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
      )}
      <p className="muted">Shown in this shot:</p>
      <div className="checks switches">
        {(starMap ? STAR_SWITCHES : PLANET_SWITCHES).map((x) => <label key={x.pass} className="check"><input type="checkbox" checked={on(x.pass)} onChange={(e) => flip(x.pass, e.target.checked)} data-testid={`switch-${x.pass}`} /> {x.name}</label>)}
      </div>
      <label className="check"><input type="checkbox" checked={shot.transparent} onChange={(e) => update({ transparent: e.target.checked })} /> Transparent background (beauty pass)</label>
      {starMap && <ShotSettingsList shot={shot} id={id} />}
    </Part>
  );
}

/** Settings of the look changed for this shot only, over the map's own (or the shot's theme). */
function ShotSettingsList({ shot, id }: { shot: ShotSettings; id: string }) {
  const s = useStore();
  const w = s.world!;
  const [find, setFind] = useState('');
  const set = shot.lookSet ?? {};
  const space = w.get('map_space', shot.spaceId);
  const base = space ? resolveLook(mapLook(space), { theme: shotTheme(w, shot), library: themeLibrary(w) }) : null;
  const write = (key: string, v: LookValue | undefined) => {
    const next = { ...set };
    if (v === undefined) delete next[key]; else next[key] = v;
    saveShot(id, { ...shot, lookSet: Object.keys(next).length ? next : undefined });
  };
  // (starmap-110) One list to search, every setting in it as "Section › Group: Setting".
  const catName = new Map(CATEGORIES.map((c) => [c.id, c.name]));
  const words = (f: (typeof THEME_FIELDS)[number]) => `${catName.get(f.cat) ?? f.cat} › ${f.group}: ${f.label}`;
  const fields = THEME_FIELDS.filter((f) => set[f.key] === undefined);
  const add = (text: string) => {
    const f = fields.find((x) => words(x) === text || x.key === text);
    if (f && base) { write(f.key, base.get(f.key)); setFind(''); } else setFind(text);
  };
  return (
    <div className="shot-settings">
      <p className="muted">Settings for this shot only:</p>
      {Object.keys(set).map((key) => { const f = FIELD.get(key); return f ? <ShotSetting key={key} field={f} value={set[key]} onChange={(v) => write(key, v)} /> : null; })}
      <input list={`shot-settings-${id}`} value={find} placeholder="Change a setting: type to search…" onChange={(e) => add(e.target.value)} data-testid="shot-setting-find" />
      <datalist id={`shot-settings-${id}`}>{fields.map((f) => <option key={f.key} value={words(f)} />)}</datalist>
    </div>
  );
}

function ShotSetting({ field, value, onChange }: { field: LookField; value: LookValue; onChange: (v: LookValue | undefined) => void }) {
  const [live, setLive] = useState<number | null>(null);
  const tid = `shot-look-${field.key}`;
  let body: ReactNode;
  if (field.type === 'num') {
    const n = live ?? (typeof value === 'number' ? value : 0);
    // (Each step takes effect at once; the whole drag is saved as one step when it is let go, D483.)
    const step = (x: number) => { setLive(x); if (x !== value) onChange(x); };
    const save = () => setLive(null);
    body = <><input type="range" min={field.min} max={field.max} step={field.step} value={n} onChange={(e) => step(Number(e.target.value))} onPointerUp={save} onKeyUp={save} onBlur={save} data-testid={tid} /><span className="look-value">{showValue(field, n)}</span></>;
  } else if (field.type === 'bool') body = <input type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} data-testid={tid} />;
  else if (field.type === 'color') body = <><input type="color" value={String(value) || '#888888'} onChange={(e) => onChange(e.target.value)} data-testid={tid} /><span className="look-value">{String(value)}</span></>;
  else if (field.type === 'font') body = <select value={String(value)} onChange={(e) => onChange(e.target.value)} style={{ fontFamily: fontCss(value) }} data-testid={tid}>{FONTS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>;
  else body = <select value={String(value)} onChange={(e) => onChange(e.target.value)} data-testid={tid}>{field.options!.map((o) => <option key={o[0]} value={o[0]}>{o[1]}</option>)}</select>;
  return (
    <div className={`look-row own ${field.type}`} title={field.hint}>
      <span className="look-label">{CATEGORIES.find((c) => c.id === field.cat)?.name ?? ''}: {field.label}</span>
      {body}
      <button className="look-reset icon-only" title="Back to the map’s own setting" onClick={() => onChange(undefined)}><Icon name="reset" /></button>
    </div>
  );
}

// ---------------------------------------------------------------- export

function ShotExport({ shot, name, format }: { shot: ShotSettings; name: string; format: ReactNode }) {
  const s = useStore();
  const w = s.world!;
  const passDefs = passDefsFor(w, shot);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [mattes, setMattes] = useState(false);
  // (D528, present-44) It starts with the full picture alone, as the main Export page does; 'Tick every layer' ticks them all.
  const passes = picked ?? passDefs.filter((d) => d.name === 'all').map((d) => d.name);
  const chosen = passDefs.filter((d) => passes.includes(d.name)).length;
  const powers = mattes ? mattePowers(w, s.engine!, shot).length : 0;
  // (D502) A long job, as on the Export page: it runs on when another shot or mode is chosen.
  const doExport = async (scale: number) => {
    await s.flush();
    const shotId = s.shotId!, world = w, engine = s.engine!, projectId = s.projectId!, passNames = passes, withMattes = mattes;
    startShotExport({
      shotId, shotName: name, preview: scale !== 1, frames: shot.frames, units: exportUnits(shot.frames, chosen + powers, shot.width * scale, shot.height * scale),
      open: () => { if (store.mode !== 'present') store.set({ mode: 'present' }); store.set({ shotId }); },
      here: () => store.mode === 'present' && store.shotId === shotId,
      run: (r) => runExport({ projectId, world, engine, shot, shotName: name, passNames, scale, mattes: withMattes, ...r }),
    });
  };
  return (
    <Part id="export" title="Export in layers for video editing" help={'Each layer is a picture sequence of its own; stacked in this order they give back the full picture.'}>
      {format}
      <div className="checks">
        {passDefs.map((d) => (
          <label key={d.name} className="check" title={d.note}><input type="checkbox" checked={passes.includes(d.name)} onChange={(e) => setPicked(e.target.checked ? [...passes, d.name] : passes.filter((p) => p !== d.name))} /> {d.label}</label>
        ))}
      </div>
      <div className="buttons"><button className="small" onClick={() => setPicked(passDefs.map((d) => d.name))} data-testid="shot-passes-all">Tick every layer</button><button className="small" onClick={() => setPicked(passDefs.filter((d) => d.name === 'all').map((d) => d.name))}>The full picture only</button></div>
      <label className="check" title="White where one power holds territory and empty elsewhere: use it in your video editor to change the colours of one territory alone"><input type="checkbox" checked={mattes} onChange={(e) => setMattes(e.target.checked)} data-testid="shot-mattes" /> A cut-out (mask) for each power{mattes ? ` (${powers})` : ''}</label>
      <p className="muted">{shot.frames} frames × {chosen + powers} passes at {shot.width} x {shot.height}, PNG with transparency.{exportGuessWords(exportUnits(shot.frames, chosen + powers, shot.width, shot.height))}</p>
      <ShotExportPlace shotId={s.shotId ?? ''}
        buttons={<div className="buttons">
          <button onClick={() => void doExport(0.25)} data-testid="export-preview">Export preview (¼ size)</button>
          <button className="primary" onClick={() => void doExport(1)} data-testid="export-full">Export</button>
        </div>}
        resultText={(r) => <>Wrote {r.frames} frames in {r.seconds.toFixed(1)} s.</>} />
    </Part>
  );
}

// ---------------------------------------------------------------- stills

/** (D502's leftover) A still in progress says how far it is and, once it can tell, the time left. */
function stillWords(share: number, started: number): string {
  return `${progressWords({ share, started, guess: null, left: null }, Date.now())} drawn`;
}

function ShotStill({ shot, name }: { shot: ShotSettings; name: string }) {
  const s = useStore();
  const [size, setSize] = useState('a2');
  const [landscape, setLandscape] = useState(true);
  const [dpi, setDpi] = useState(300);
  const [text, setText] = useState(true);
  const [progress, setProgress] = useState<null | { done: number; total: number }>(null);
  const started = useRef(0);
  const [result, setResult] = useState<null | { file: string; bytes: number; seconds: number }>(null);
  const cancel = useRef(false);
  const paper = !!STILL_SIZES.find((x) => x.id === size)?.mm;
  const [wPx, hPx] = stillSize(size, landscape, dpi, shot);
  const doStill = async () => {
    cancel.current = false;
    setResult(null);
    setProgress({ done: 0, total: 1 });
    started.current = Date.now();
    try {
      await s.flush();
      const r = await runStill({
        projectId: s.projectId!, world: s.world!, engine: s.engine!, shot, shotName: name, frame: s.shotFrame, width: wPx, height: hPx, dpi: paper ? dpi : 72, text,
        onProgress: (done, total) => setProgress({ done, total }), isCancelled: () => cancel.current,
      });
      setResult(r);
      s.result(`Picture saved, ${wPx.toLocaleString('en')} × ${hPx.toLocaleString('en')} pixels.`);
    } catch (e) {
      s.toast((e as Error).message, 'error');
    }
    setProgress(null);
  };
  return (
    <Part id="still" title="Still picture" help={'One poster-size picture of the frame shown; a taller shape shows more above and below.'}>
      <label>Size<select value={size} onChange={(e) => setSize(e.target.value)} data-testid="still-size">{STILL_SIZES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <div className="two">
        {size !== 'shot' && <label>Turned<select value={landscape ? 'wide' : 'tall'} onChange={(e) => setLandscape(e.target.value === 'wide')} data-testid="still-shape"><option value="wide">Lying across</option><option value="tall">Upright</option></select></label>}
        {paper && <label title="Dots an inch on paper">Print resolution (dots an inch)<NumberField min={72} max={1200} step={50} value={dpi} onCommit={(n) => setDpi(Math.round(n))} testId="still-dpi" /></label>}
      </div>
      <label className="check"><input type="checkbox" checked={text} onChange={(e) => setText(e.target.checked)} /> With date and title</label>
      <p className="muted" data-testid="still-pixels">{wPx.toLocaleString('en')} × {hPx.toLocaleString('en')} pixels ({((wPx * hPx) / 1e6).toFixed(1)} million){paper ? `, at ${dpi} dots an inch` : ''}.</p>
      {progress ? (
        <JobBar share={progress.done / Math.max(1, progress.total)} words={stillWords(progress.done / Math.max(1, progress.total), started.current)} onStop={() => (cancel.current = true)} testId="still-progress" />
      ) : <button onClick={doStill} data-testid="export-still">Make a still of this frame</button>}
      {result && <div className="ok-box" data-testid="still-result">Wrote {(result.bytes / 1e6).toFixed(1)} MB in {result.seconds.toFixed(1)} s.<br /><span className="path">{result.file}</span><br /><button onClick={() => Api.showFolder(s.projectId!, 'exports', result.file.replace(/[\\/][^\\/]*$/, ''))}>Show in folder</button> <button onClick={() => void Api.openFile(s.projectId!, result.file).catch((e: Error) => s.toast(e.message, 'refusal'))}>Open it</button></div>}
    </Part>
  );
}


/** (starmap-56) What a click on the preview does, above the preview itself (cues are for star maps, D477). */
export function ShotToolBar() {
  const s = useStore();
  const shot = currentShot();
  if (!shot || !isStarMap(s.world?.get('map_space', shot.spaceId))) return null;
  return (
    <div className="toolbar options shot-tools">
      <div className="seg" title="What a click on the preview does" data-testid="shot-tools">
        {(['camera', 'focus', 'callout'] as const).map((t) => (
          <button key={t} className={s.shotTool === t ? 'on' : ''} onClick={() => s.set({ shotTool: t })} data-testid={`shot-tool-${t}`}
            title={t === 'camera' ? 'Drag and scroll to frame the view' : t === 'focus' ? 'Click stars or territories to light them in the chosen focus cue' : 'Click a star or any spot to add a callout there.'}>
            {t === 'camera' ? 'Camera' : t === 'focus' ? 'Focus' : 'Callout'}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- timeline

export function ShotTimeline() {
  const s = useStore();
  const shot = currentShot();
  const raf = useRef(0);
  useEffect(() => {
    if (!s.playing || !shot) return;
    const startWall = performance.now();
    const startFrame = s.shotFrame >= shot.frames - 1 ? 0 : s.shotFrame;
    const tick = () => {
      const f = startFrame + Math.floor(((performance.now() - startWall) / 1000) * shot.fps);
      if (f >= shot.frames - 1) { store.set({ shotFrame: shot.frames - 1, playing: false, presentCamera: null }); return; }
      store.set({ shotFrame: f, presentCamera: null });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [s.playing, s.shotId]);
  if (!shot) return <div className="timeline shot-timeline"><div className="muted pad">No shot selected.</div></div>;
  const t = timeAt(shot, s.shotFrame);
  const last = Math.max(1, shot.frames - 1);
  const pct = (f: number) => `${(100 * f) / last}%`;
  const go = (frame: number, cueId?: string) => s.set({ shotFrame: frame, presentCamera: null, playing: false, ...(cueId ? { cueId } : {}) });
  const cues = shot.cues ?? [];
  // Cues are for star maps (D477): a planet shot's timeline has no track for them.
  const starMap = isStarMap(s.world?.get('map_space', shot.spaceId));
  // Each cue goes in the first lane where it overlaps no other, so no bar hides another.
  const lanes = { of: new Map<string, number>(), count: 0 };
  const ends: number[] = [];
  for (const c of [...cues].sort((a, b) => a.inFrame - b.inFrame)) {
    let lane = ends.findIndex((end) => end < c.inFrame);
    if (lane < 0) { lane = ends.length; ends.push(0); }
    ends[lane] = c.outFrame;
    lanes.of.set(c.id, lane);
  }
  lanes.count = ends.length;
  // (starmap-46) A middle key or a cue bar can be dragged along its track; a click without a drag still goes there.
  const id = s.shotId!;
  const slide = (e: React.PointerEvent, from: number, lo: number, hi: number, save: (to: number) => void, cueId?: string) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const track = (e.currentTarget as HTMLElement).parentElement!.getBoundingClientRect();
    const x0 = e.clientX;
    let to = from, moved = false;
    const move = (m: PointerEvent) => {
      if (!moved && Math.abs(m.clientX - x0) < 3) return;
      moved = true;
      to = Math.max(lo, Math.min(hi, from + Math.round(((m.clientX - x0) / Math.max(1, track.width)) * last)));
      store.set({ shotFrame: Math.max(0, Math.min(last, to)), presentCamera: null, playing: false });
    };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
      if (!moved) go(from, cueId); else if (to !== from) save(to);
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  };
  const moveKey = <K extends { frame: number }>(keys: K[], from: number, to: number): K[] => [...keys].map((k) => (k.frame === from ? { ...k, frame: to } : k)).sort((a, b) => a.frame - b.frame);
  const keyRange = (frames: number[], f: number): [number, number] | null => {
    const sorted = [...frames].sort((a, b) => a - b), i = sorted.indexOf(f);
    if (i <= 0 || i >= sorted.length - 1) return null; // the first and last keys stay at the shot's ends
    return [sorted[i - 1] + 1, sorted[i + 1] - 1];
  };
  return (
    <div className="timeline shot-timeline">
      <div className="shot-grid">
        <div className="shot-left">
          <button onClick={() => s.set({ playing: !s.playing })} data-testid="play"><Icon name={s.playing ? 'stop' : 'play'} size={12} /> {s.playing ? 'Stop' : 'Play'}</button>
          <button className="icon-only" onClick={() => go(0)} title="Go to the shot's first frame"><Icon name="to-start" /></button>
          <button className="icon-only" onClick={() => go(shot.frames - 1)} title="Go to the shot's last frame"><Icon name="to-end" /></button>
        </div>
        <span className="frame-info" data-testid="frame-info">Frame {s.shotFrame + 1} / {shot.frames} · {(s.shotFrame / shot.fps).toFixed(2)} s · <b>{gregorian.format(t, 'minute')}</b></span>
        <div className="shot-left muted" />
        <input type="range" min={0} max={shot.frames - 1} value={s.shotFrame} onChange={(e) => go(Number(e.target.value))} className="frame-slider" data-testid="frame-slider" />
        <div className="shot-left muted">Camera</div>
        <div className="shot-track" data-testid="track-camera">
          {shot.camera.map((k) => <button key={k.frame} className="diamond camera" style={{ left: pct(k.frame) }} title={`Camera key at ${secs(k.frame, shot.fps)}`} onClick={(e) => { if (e.detail === 0) go(k.frame); }}
            onPointerDown={(e) => { const r = keyRange(shot.camera.map((x) => x.frame), k.frame); if (r) slide(e, k.frame, r[0], r[1], (to) => saveShot(id, { ...shot, camera: moveKey(shot.camera, k.frame, to) })); else go(k.frame); }} />)}
          <div className="playhead" style={{ left: pct(s.shotFrame) }} />
        </div>
        <div className="shot-left muted">History</div>
        <div className="shot-track" data-testid="track-history">
          {shot.time.map((k, i, all) => <button key={k.frame} className={`diamond history ${k.ease === 'hold' || (all[i + 1] && JSON.stringify(all[i + 1].at) === JSON.stringify(k.at)) ? 'hold' : ''}`} style={{ left: pct(k.frame) }} title={`${gregorian.format(fromJSONValue(k.at), 'day')} at ${secs(k.frame, shot.fps)}`} onClick={(e) => { if (e.detail === 0) go(k.frame); }}
            onPointerDown={(e) => { const r = keyRange(shot.time.map((x) => x.frame), k.frame); if (r) slide(e, k.frame, r[0], r[1], (to) => saveShot(id, { ...shot, time: moveKey(shot.time, k.frame, to) })); else go(k.frame); }} />)}
          <div className="playhead" style={{ left: pct(s.shotFrame) }} />
        </div>
        {starMap && <div className="shot-left muted">Cues</div>}
        {starMap && (
          <div className="shot-track cues" data-testid="track-cues" style={{ height: `${Math.max(3, lanes.count) * 15 + 4}px` }}>
            {cues.map((c) => (
              <button key={c.id} className={`cue-bar ${c.kind} ${c.id === s.cueId ? 'sel' : ''}`} style={{ left: pct(c.inFrame), width: `calc(${(100 * Math.max(0, c.outFrame - c.inFrame)) / last}% + 4px)`, top: `${lanes.of.get(c.id)! * 15 + 2}px` }}
                title={`${CUE_NAMES[c.kind]}, ${secs(c.inFrame, shot.fps)} to ${secs(c.outFrame, shot.fps)}. Drag to move it.`} onClick={(e) => { if (e.detail === 0) go(c.inFrame, c.id); }}
                onPointerDown={(e) => slide(e, c.inFrame, 0, last - (c.outFrame - c.inFrame), (to) => saveShot(id, { ...shot, cues: cues.map((x) => (x.id === c.id ? { ...x, inFrame: to, outFrame: to + (c.outFrame - c.inFrame) } : x)) }), c.id)}>{CUE_NAMES[c.kind]}</button>
            ))}
            <div className="playhead" style={{ left: pct(s.shotFrame) }} />
          </div>
        )}
      </div>
    </div>
  );
}

export { compare };
