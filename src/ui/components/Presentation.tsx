import { GraphicStyleEditor } from './GraphicStyleEditor.tsx';
import { eventsBox, cameraOn, boxInView } from '../event-places.ts';
import { settled } from '../keep-typed.ts';
import { RangeReset } from '../shell/Reset.tsx';
import { ANIMS_IN, ANIMS_OUT, ANIM_NAMES } from '../../presentation/graphic-style.ts';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useStore, useLive, store, type MenuItem } from '../store.ts';
import { eventsHere } from '../events-here.ts';
import { Api } from '../api.ts';
import * as cmd from '../../domain/commands.ts';
import { sortedGroups } from './EventGroups.tsx';
import { type Instant, fromJSONValue, toJSONValue, fromStore, compare, type Precision } from '../../core-time/index.ts';
import { inTurn } from '../../domain/border-moves.ts';
import { defaultShot, joinProblem, timeAt, cameraAt, RESOLUTIONS, FRAME_RATES, shotTransitions, withStillCamera, unspun, cameraMoves, resetCamera, newTextBox, textBoxOf, EXPORT_FORMATS, isVideoFormat, type ExportFormat, type ShotSettings, type Ease, type ShotTransitions, type Overlay, type TextBox, type TextEnter, type TextExit } from '../../presentation/sequence.ts';
import { PASS_DEFS, runExport, runJoinedExport, exportPassesOf, estimateExportBytes, formatBytes, layerPassDefs, passDefsFor, runFramePicture } from '../../presentation/export-driver.ts';
import { svgFrame } from '../../presentation/svg-frame.ts';
import { planVideo } from '../../presentation/video-encoder.ts';
import { VIDEO_QUALITIES, type VideoQuality } from '../../export/video-codecs.ts';
import { eventsBoxOf, DEFAULT_EVENTS_BOX, EVENTS_BOX_SIZES, sizingOf, withSizing, type EventsBox, type EventsBoxSizing } from '../../presentation/events-box.ts';
import { LOOKS, LOOK_IDS, GRADES, resolveLook, type LookId, type GradeId, type ShotLook } from '../../presentation/looks.ts';
import { isSpaceMap, calendarOfSpace, statisticsOf, spaceSettingsOf } from '../../world-model/world-settings.ts';
import { GALAXY_DRAWINGS, galaxyDrawingOf, type GalaxyDrawing } from '../../presentation/galaxy-frames.ts';
import { fillStatistics } from '../../presentation/statistics.ts';
import { spaceCamera } from '../../space/space-view.ts';
import { LABEL_FONTS } from '../../render-engine/label-style.ts';
import { PROJECTIONS, makeView, lonLatToScreen, type ProjectionName, type Camera } from '../../render-engine/camera.ts';
import { DateField, NumberField, fmt } from '../inputs.tsx';
import { currentShot, frameRect } from './MapView.tsx';
import { TransitionLookControls } from './TransitionLook.tsx';
import { isBaseEvent, MAIN_BRANCH } from '../../world-model/schema.ts';
import { branchTree, branchName } from '../../temporal-engine/branches.ts';
import { audioPlayer, audioPeaks, drawWaveform } from '../audio-track.ts';
import { ShotKeys } from './ShotKeys.tsx';
import { withTransitionLook } from '../../presentation/sequence.ts';
import { followsProject, projectChangeLook, shotOwnLook, withProjectLook } from '../../presentation/change-look.ts';
import { shotLooks } from '../change-stage.ts';
import type { ShotAudio } from '../../presentation/sequence.ts';
import { Help, HelpNote } from './Help.tsx';
import { jobFor } from '../jobs.ts';
import { startShotExport, startSeveralExport, SEVERAL, ShotExportPlace, exportUnits, exportGuessWords } from './ExportJob.tsx';
import { openMenu } from './ContextMenu.tsx';
import { keyWords } from '../keys.ts';
import { PAGES, presents } from '../shell/studios.ts';
import { shotsInOrder, settingsOf, chooseShot, goToShot, openShot, createShot, wholeHistoryShot, deleteShot, renameShot, shotMenu, moveShotTo, askMp4, exportedAt, noteExported, useShotPictures, shotToOpen } from '../shot-actions.ts';
import { Icon } from './Icon.tsx';
import { asRow } from '../rows.ts';

/**
 * The shot editor's tabs on Presentation's Shots page (D212; D527: shorter names, opened on Camera; the file settings
 * left to the Export page). Remembered on this computer. The Export page shows only the shot's file and its export.
 */
export const SHOT_TABS: Array<{ id: string; name: string; groups: string[] | null }> = [
  { id: 'all', name: 'All', groups: null },
  { id: 'camera', name: 'Camera', groups: ['Timing', 'Camera'] },
  { id: 'look', name: 'Map look', groups: ['Map look', 'Transitions'] },
  { id: 'graphics', name: 'Text', groups: ['Text', 'Current events box'] },
  { id: 'sound', name: 'Sound', groups: ['Sound'] },
];
const SHOT_TAB_KEY = 'mapmaker.shotTab';
function loadShotTab(): string {
  try { const v = localStorage.getItem(SHOT_TAB_KEY); return v && SHOT_TABS.some((t) => t.id === v) ? v : 'camera'; } catch { return 'camera'; }
}
/** (present-7) In "All", only these groups are open at first; each of the others opens with one click. */
const OPEN_IN_ALL = ['Timing', 'Camera'];

function saveShot(id: string, next: ShotSettings) {
  store.execute((w) => cmd.updateSequence(w, id, { settings: next }));
}

/** (present-80) "Exported 16 Dec, 12.43", or not yet. */
function exportedWords(at: number | null): string {
  if (!at) return 'Not exported yet';
  const d = new Date(at);
  return `Exported ${d.getDate()} ${d.toLocaleString('en-GB', { month: 'short' })}, ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
}

/** (present-109) What "+ Shot" makes. */
export const NEW_SHOT_HINT = 'A new shot: the dates of the event chosen in History, else a year from where the last shot ends (or from the date viewed); its size and file as the shot chosen';

/** (words-35) What a new shot can be made of: the date viewed, or an event by name (those near the date first). */
function shotFromMenu(): MenuItem[] {
  const near = eventsHere().map((x) => ({ x, d: Math.abs(x.start_day - store.time.day) })).sort((a, b) => a.d - b.d).slice(0, 20).map((o) => o.x).sort((a, b) => a.start_day - b.start_day);
  return [
    { label: `From the date viewed (${fmt(store.time)})`, testId: 'new-shot-date', run: () => { createShot('date'); } },
    ...(near.length ? ['divider' as const, { heading: 'An event' }] : []),
    ...near.map((x) => ({ label: x.name, testId: `new-shot-event-${x.id}`, run: () => { createShot(x.id); } })),
  ] as MenuItem[];
}

export function ShotsPanel() {
  const s = useStore();
  const w = s.world!;
  const shots = shotsInOrder(w);
  const exportPage = s.pageNow() === 'export';
  // (D674) In the other rooms the same list: a click goes to where and when the shot begins, a double-click opens it in Presentation.
  const here = s.mode === 'present';
  const pictures = useShotPictures();
  // (There a new shot is of what is in view: the event chosen, else the date viewed; it is said, with the way to it.)
  const make = (whole: boolean) => {
    const id = whole ? wholeHistoryShot() : createShot(here || s.selection?.kind === 'event' ? undefined : 'date');
    if (id && !here) s.result(`The shot “${s.world!.get('sequence', id)?.name ?? ''}” is ready.`, { label: 'Open in Presentation', run: () => openShot(id) });
  };
  const [renaming, setRenaming] = useState<string | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  useEffect(() => askMp4(), []);
  // (D499, session-18) With no dated change "+ Whole history" is grey, its reason on hover, so "+ Shot" is the clear choice.
  const hasHistory = s.changeTimes().some((t) => Number.isFinite(t.day));
  // (present-21) Which map each shot is on, where the shots are on more than one.
  const mapOf = (sh: { settings: string }) => settingsOf(sh)?.spaceId ?? '';
  const many = new Set(shots.map(mapOf)).size > 1;
  return (
    <div className="shots-panel" data-testid="shots-panel">
      <section className="section">
        {/* (present-65) The tab says "Shots": only the two buttons here. (present-80) On the Export page, none: what each was exported. */}
        {!exportPage && <div className="section-head shots-head plan-hide"><span /><span>
          <button className="small" onClick={() => make(true)} disabled={!hasHistory} title={hasHistory ? 'One shot of the whole history, first change to last, every change animated.' : 'No history yet: draw or import some.'} data-testid="list-new-shot-history">+ Whole history</button>{' '}
          <button className="small" onClick={() => make(false)} title={here ? NEW_SHOT_HINT : 'A shot of the event chosen; with none, a year from the date viewed, framed as the map is now'} data-testid="list-new-shot">+ Shot</button>
          {/* (words-35) A shot of the date viewed or of an event chosen by name, without choosing it elsewhere first. */}
          <button className="small list-more icon-only" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); openMenu({ clientX: r.left, clientY: r.bottom + 2, preventDefault: () => {} }, shotFromMenu(), 'A new shot of'); }} aria-haspopup="menu" title="A new shot of the date viewed, or of an event by name" data-testid="new-shot-from"><Icon name="down" size={12} /></button>
        </span></div>}
        <div className="section-body" onDragOver={(e) => { if (dragged) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); if (dragged && !over) moveShotTo(dragged, null); setDragged(null); setOver(null); }}>
          {/* (D522, scale-27) Numbered by their place, apart from their names. */}
          {shots.map((sh, i) => (
            <div {...asRow} data-looks="" key={sh.id} className={`row shot-row ${s.shotId === sh.id ? 'sel' : ''} ${over === sh.id ? 'drop-before' : ''}`} data-testid="shot-row" data-shot={sh.id}
              draggable={renaming !== sh.id}
              onDragStart={(e) => { setDragged(sh.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', sh.name); }}
              onDragOver={(e) => { if (!dragged || dragged === sh.id) return; e.preventDefault(); e.stopPropagation(); setOver(sh.id); }}
              onDragLeave={() => setOver((o) => (o === sh.id ? null : o))}
              onDrop={(e) => { e.preventDefault(); e.stopPropagation(); if (dragged) moveShotTo(dragged, sh.id); setDragged(null); setOver(null); }}
              onDragEnd={() => { setDragged(null); setOver(null); }}
              onClick={() => (here ? chooseShot(sh.id) : goToShot(sh.id))}
              onDoubleClick={() => (here ? setRenaming(sh.id) : openShot(sh.id))}
              onContextMenu={(e) => { if (here) chooseShot(sh.id); openMenu(e, [...(here ? [] : [{ label: 'Open in Presentation ↗', testId: 'shot-open', run: () => openShot(sh.id) } satisfies MenuItem]), ...shotMenu(sh.id)], sh.name); }}
              title={here ? 'Click to choose; double-click to rename; drag to put it elsewhere in the order; right-click for more' : 'Click: the map where and when it begins; double-click: open it in Presentation; right-click for more'}>
              {pictures[sh.id] ? <img className="shot-pic" src={pictures[sh.id]} alt="" /> : <span className="shot-pic none" />}
              <span className="shot-no">{i + 1}</span>
              <span className="shot-row-text">
                {renaming === sh.id
                  ? <InlineName value={sh.name} onDone={(n) => { setRenaming(null); if (n !== null) renameShot(sh.id, n); }} />
                  : <span className="shot-row-name">{sh.name}</span>}
                {many && <span className="muted shot-row-map" data-testid="shot-row-map">{w.get('map_space', mapOf(sh))?.name ?? ''}</span>}
                {exportPage && <span className="muted shot-row-exported" data-testid="shot-row-exported">{exportedWords(exportedAt(sh.id))}</span>}
              </span>
            </div>
          ))}
          {!shots.length && <div className="muted pad">A shot shows a stretch of history as a film. + Shot makes one.</div>}
        </div>
      </section>
    </div>
  );
}

/** (present-64) A name typed in place: Enter keeps it, Esc gives up. Null: given up. */
function InlineName({ value, onDone }: { value: string; onDone: (name: string | null) => void }) {
  const [v, setV] = useState(value);
  const done = useRef(false);
  const end = (n: string | null) => { if (done.current) return; done.current = true; onDone(n); };
  return <input className="inline-name" autoFocus value={v} onChange={(e) => setV(e.target.value)} onFocus={(e) => e.currentTarget.select()}
    onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}
    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); end(v); } else if (e.key === 'Escape') { e.preventDefault(); end(null); } }}
    onBlur={() => end(v)} data-testid="shot-rename" />;
}

/** (present-48) Short names for the projections, their explanation under the box. */
const PROJECTION_WORDS: Record<string, [string, string]> = {
  equirectangular: ['Flat, whole world', 'Every part of the planet, the poles included (equirectangular).'],
  equalEarth: ['Flat, true sizes', 'A world overview, each land at its true size (Equal Earth).'],
  naturalEarth: ['Flat, rounded', 'A world overview, easy on the eye (Natural Earth).'],
  mercator: ['Flat, true shapes', 'Regions keep their shapes; the poles are cut off (Mercator).'],
  globe: ['Globe', 'The planet as a ball, turning.'],
};
/** (present-49) Frame rates by what they give, the number after. */
const FPS_WORDS: Record<number, string> = {
  23.976: 'Film for television, 23.976 a second', 24: 'Film, 24 a second', 25: 'Television in Europe, 25 a second', 29.97: 'Television in America, 29.97 a second',
  30: '30 a second', 48: '48 a second', 50: '50 a second', 60: 'Smooth, 60 a second',
};
/** (present-57) The shot's length as typed: 60, not 60.033 (a shot made with one frame more than its seconds hold). */
export function secondsShown(frames: number, fps: number): number {
  const a = frames / fps, b = (frames - 1) / fps, off = (x: number) => Math.abs(x * 10 - Math.round(x * 10));
  return Number((off(b) + 1e-9 < off(a) ? b : a).toFixed(3));
}
/** (present-79) A text box's first words as they will read on the frame. */
function textHeading(text: string): string {
  const line = text.split('\n')[0].trim();
  if (line.length <= 40) return line;
  const cut = line.slice(0, 40), sp = cut.lastIndexOf(' ');
  return `${(sp > 20 ? cut.slice(0, sp) : cut).replace(/[\s.,;:]+$/, '')}…`;
}
/** (present-78) The camera that fills the frame with the map: no dark bands inside it. */
function fillCamera(shot: ShotSettings, cam: Camera): Camera {
  const base = { ...resetCamera(shot), rotation: cam.rotation }, w = shot.width, h = shot.height;
  const v = makeView(base, w, h);
  if (base.projection === 'globe') {
    const top = lonLatToScreen(v, 0, 89.9), mid = lonLatToScreen(v, 0, 0);
    const r = top && mid ? Math.abs(mid[1] - top[1]) : h / 2;
    return { ...base, zoom: Math.log2(Math.hypot(w, h) / 2 / Math.max(1, r)) };
  }
  const lat = base.projection === 'mercator' ? 84 : 89.9;
  const n = lonLatToScreen(v, 0, lat), sth = lonLatToScreen(v, 0, -lat);
  const mapH = n && sth ? Math.abs(sth[1] - n[1]) : h;
  return { ...base, zoom: Math.max(Math.log2(1 / 0.96), Math.log2(h / Math.max(1, mapH))) };
}

export function ShotEditor({ only }: { only?: 'export' } = {}) {
  const s = useStore();
  const w = s.world!;
  const shot = currentShot();
  const row = s.shotId ? w.get('sequence', s.shotId) : null;
  const [name, setName] = useState(row?.name ?? '');
  const [estimate, setEstimate] = useState<{ key: string; bytes: number } | null>(null);
  // Whether this computer can encode the video chosen, and how (D121).
  const [videoPlan, setVideoPlan] = useState<{ key: string; error?: string; codec?: string; bitrate?: number; size?: [number, number] } | null>(null);
  const [svgSaved, setSvgSaved] = useState<string | null>(null);
  const [svgBusy, setSvgBusy] = useState(false);
  const [tab, setTab] = useState(loadShotTab);
  const [customSize, setCustomSize] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => setName(row?.name ?? ''), [s.shotId, row?.name]);
  // (present-36, D527) A text, the date or the events box clicked on the preview: its group open and in view.
  useEffect(() => {
    const f = s.shotFocus, sh = currentShot();
    if (!f || !sh || only === 'export') return;
    const group = f.id === 'events-box' ? 'Current events box' : 'Text';
    if (tab !== 'all' && !SHOT_TABS.find((t) => t.id === tab)?.groups?.includes(group)) { setTab('graphics'); }
    setTimeout(() => {
      const g = panel.current?.querySelector<HTMLDetailsElement>(`details[data-group="${group}"]`);
      if (g) g.open = true;
      const el = panel.current?.querySelector<HTMLElement>(`[data-overlay="${f.id}"]`) ?? g;
      if (el instanceof HTMLDetailsElement) el.open = true;
      el?.scrollIntoView({ block: 'nearest' });
      el?.classList.add('flash');
      setTimeout(() => el?.classList.remove('flash'), 900);
    }, 30);
  }, [s.shotFocus?.n]);
  if (!shot || !row) {
    // (present-61) Headed as its tab, one short line; (present-58) on the Export page what needs no shot is still here.
    return <div className="shot-settings"><div className="panel">
      <h3>{only === 'export' ? 'Export' : 'Shot'}</h3>
      <p className="muted" data-testid="no-shot-line">{(() => {
        // (D622) The list on the left may be folded to a strip: say where the shots are, or that there are none.
        const none = !w.all('sequence').length;
        return only === 'export' ? (none ? 'No shots yet: + Shot, below, makes one to export.' : 'Choose a shot to export: in the clips below, or in the Shots strip on the left.')
          : none ? 'No shots yet: + Shot, below, makes one.' : 'Choose a shot: in the clips below, or in the Shots strip on the left.';
      })()}</p>
      {only === 'export' && <NoShotExports />}
    </div></div>;
  }
  const seconds = shot.frames / shot.fps;
  const passes = exportPassesOf(shot);
  const setPasses = (next: string[]) => update({ exportPasses: passDefsFor(w, shot).map((d) => d.name).filter((n) => next.includes(n)) });
  const startT = fromJSONValue(shot.time[0].at), endT = fromJSONValue(shot.time[shot.time.length - 1].at);
  const update = (patch: Partial<ShotSettings>) => saveShot(row.id, { ...shot, ...patch });
  const setFrames = (fps: number, secs: number) => {
    const frames = Math.max(2, Math.round(fps * secs));
    const scaleKey = <K extends { frame: number }>(k: K, i: number, arr: K[]) => ({ ...k, frame: i === arr.length - 1 ? frames - 1 : Math.round((k.frame / Math.max(1, shot.frames - 1)) * (frames - 1)) });
    update({ fps, frames, time: shot.time.map(scaleKey), camera: shot.camera.map(scaleKey), overlays: shot.overlays.map((o) => ({ ...o, inFrame: 0, outFrame: frames - 1 })) });
    s.set({ shotFrame: Math.min(s.shotFrame, frames - 1) });
  };
  const liveCamera = s.presentCamera ?? cameraAt(shot, s.shotFrame);
  // The camera stays still for the whole shot: framing the preview sets it, a reset clears it.
  const setCamera = (cam: typeof liveCamera) => { saveShot(row.id, withStillCamera(shot, unspun(shot, cam, s.shotFrame))); s.set({ presentCamera: null }); };
  const setTimeKey = (which: 'start' | 'end', t: Instant | null) => {
    if (!t) return;
    const keys = [...shot.time];
    const idx = which === 'start' ? 0 : keys.length - 1;
    keys[idx] = { ...keys[idx], at: toJSONValue(t) };
    update({ time: keys });
  };
  // (present-19) An event's dates for the shot, chosen from a list (this page has no list of events to choose from).
  const events = w.all('event').filter((e) => !isBaseEvent(e.id)).sort((a, b) => a.start_day - b.start_day || (a.start_ms ?? 0) - (b.start_ms ?? 0));
  const useEventDates = (id: string) => {
    const ev = w.get('event', id);
    if (!ev) return;
    const a = fromStore(ev.start_day, ev.start_ms), b = ev.end_day !== null ? fromStore(ev.end_day, ev.end_ms ?? 0) : null;
    const keys = shot.time.map((k, i, all) => (i === 0 ? { ...k, at: toJSONValue(a) } : i === all.length - 1 ? { ...k, at: toJSONValue(b ?? a) } : k));
    update({ time: keys });
  };
  const named = RESOLUTIONS.find((r) => r.width === shot.width && r.height === shot.height);
  const res = named && !customSize ? named.id : 'custom';
  const dateOverlay = shot.overlays.find((o) => o.kind === 'date');
  const title = shot.overlays.find((o) => o.id === 'title');
  const space = w.get('map_space', shot.spaceId);
  const stats = statisticsOf(space);
  const cal = calendarOfSpace(space);
  // (D502) A long job: it runs on when another page or shot is chosen; its place below shows it with this shot only.
  const doExport = async (scale: number) => {
    await s.flush();
    const shotId = row.id, shotName = row.name, sh = shot, engine = s.engineFor(shot.branch), world = w, projectId = s.projectId!, passNames = passes;
    startShotExport({
      shotId, shotName, preview: scale !== 1, frames: sh.frames,
      units: exportUnits(sh.frames, video ? 1 : passNames.length, sh.width * scale, sh.height * scale),
      open: () => { store.jumpTo('export'); store.set({ shotId }); },
      here: () => store.pageNow() === 'export' && store.shotId === shotId,
      run: (r) => runExport({ projectId, world, engine, shot: sh, shotName, passNames, scale, ...r }).then((x) => { noteExported(projectId, shotId); return x; }),
    });
  };
  // The frame shown in the preview as an SVG file (D115).
  const saveSvg = async () => {
    setSvgSaved(null);
    setSvgBusy(true);
    try {
      await s.flush();
      const f = await svgFrame({ world: w, engine: s.engineFor(shot.branch), shot, shotName: row.name, frame: s.shotFrame });
      const r = await Api.saveSvgFrame(s.projectId!, row.name, s.shotFrame, shot.exportDir ?? null, f.svg);
      setSvgSaved(r.file);
      s.result(`Frame ${s.shotFrame + 1} saved as a picture.`);
    } catch (e) {
      s.toast((e as Error).message, 'error');
    }
    setSvgBusy(false);
  };
  const box = eventsBoxOf(shot.eventsBox);
  const setBox = (patch: Partial<EventsBox>) => update({ eventsBox: { ...box, ...patch } });
  const uploadBoxImage = async (file: File | undefined) => {
    if (!file) return;
    // A new graphic becomes the box itself (its shape and proportions), the simplest start.
    try { const a = await Api.uploadAsset(s.projectId!, file); setBox({ image: a.file, imageFit: 'wrap' }); } catch (e) { s.toast((e as Error).message, 'error'); }
  };
  // Re-estimated when anything that changes the files changes (after a pause, in the background).
  const estimateKey = JSON.stringify([row.settings, passes, s.world?.revision]);
  const video = isVideoFormat(shot.format);
  const videoKey = videoKeyOf(shot);
  const videoBlocked = video && (videoPlan?.key !== videoKey || !!videoPlan.error);
  // (D7003) A shot without a look of its own shows the whole project's; chosen here, it is the shot's.
  const ownTr = shotTransitions(shot), tr = s.world ? withProjectLook(s.world, ownTr) : ownTr;
  const spaceMap = isSpaceMap(space);
  const look = resolveLook(shot.look);
  const setLook = (patch: Partial<ShotLook>) => update({ look: { ...(shot.look ?? { id: look.id }), ...patch } });
  const setTr = (patch: Partial<ShotTransitions>) => update({ transitions: patch.look ? { ...tr, ...patch, lookOwn: true } : { ...ownTr, ...patch } });
  const chooseFolder = async () => {
    try {
      const r = await Api.chooseFolder(shot.exportDir ?? undefined);
      if (r.path) update({ exportDir: r.path });
    } catch (e) {
      s.toast((e as Error).message, 'error');
    }
  };
  const fromEvent = shot.fromEvent ? w.get('event', shot.fromEvent) : null;
  const goToEvent = () => { if (!fromEvent) return; store.jumpTo('timeline'); store.set({ selection: { kind: 'event', id: fromEvent.id }, multi: null }); };
  // (present-55) A map in space lists only what it has: no land, borders, cities or people of the Earth's maps.
  // (D911) Its realms, lanes and names too, which it draws apart.
  const separate = spaceMap ? passDefsFor(w, shot).filter((d) => d.name !== 'all') : PASS_DEFS.filter((d) => d.name !== 'all');
  const exportPage = only === 'export';
  const groupsShown = exportPage ? EXPORT_GROUPS : SHOT_TABS.find((t) => t.id === tab)?.groups ?? null;
  const frameShape = (
    <>
      <label>{exportPage ? 'Size' : 'Frame shape and size'}<select value={res} onChange={(e) => { if (e.target.value === 'custom') { setCustomSize(true); return; } setCustomSize(false); const r = RESOLUTIONS.find((x) => x.id === e.target.value); if (r) update({ width: r.width, height: r.height }); }} data-testid="shot-size">
        {RESOLUTIONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        <option value="custom">{named ? 'Custom size…' : `Custom size: ${shot.width} × ${shot.height}`}</option>
      </select></label>
      {/* (present-101) Width and height for a size of one's own only. */}
      {res === 'custom' && <div className="two">
        <label>Width<NumberField min={16} max={16384} step={1} value={shot.width} onCommit={(n) => update({ width: Math.round(n) })} testId="shot-width" /></label>
        <label>Height<NumberField min={16} max={16384} step={1} value={shot.height} onCommit={(n) => update({ height: Math.round(n) })} testId="shot-height" /></label>
      </div>}
    </>
  );
  const shownSecs = secondsShown(shot.frames, shot.fps);
  const pictures = video ? 1 : passes.length;
  return (
    <div className="shot-settings" data-testid="shot-editor" ref={panel}>
      <SizeEstimate shot={shot} passes={passes} estimateKey={estimateKey} onEstimate={setEstimate} />
      {/* (present-45, D528) The shot's name and the history it shows above the tabs, always in view. */}
      <div className="shot-head" data-testid="shot-head">
        {fromEvent && <button className="link shot-from-event" onClick={goToEvent} title="The event this shot was made from, in the Timeline" data-testid="shot-from-event">From the event {fromEvent.name} <Icon name="open" size={12} /></button>}
        {/* (present-52) The name changes as it is typed; (scale-29) a long name takes two lines. */}
        <label>Name<textarea className="name-box" rows={name.length > 34 ? 2 : 1} value={name} onChange={(e) => { const v = e.target.value.replace(/\n/g, ' '); setName(v); if (v.trim()) renameShot(row.id, v); }} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} onBlur={() => setName(row.name)} data-testid="shot-name" data-keep="" /></label>
        {(w.all('branch').length > 0 || (shot.branch && shot.branch !== MAIN_BRANCH)) && (
          <label title="Which history the shot shows: the main timeline or one of its branches">Which history
            <select value={shot.branch && w.get('branch', shot.branch) ? shot.branch : MAIN_BRANCH} onChange={(e) => update({ branch: e.target.value === MAIN_BRANCH ? undefined : e.target.value })} data-testid="shot-branch">
              {branchTree(w).map((b) => <option key={b.id} value={b.id}>{'\u00a0\u00a0'.repeat(b.depth)}{branchName(w, b.id)}</option>)}
            </select>
          </label>
        )}
      </div>
      {!exportPage && (
        <div className="list-tabs shot-tabs" role="tablist" aria-label="Settings of the shot" data-testid="shot-tabs">
          {SHOT_TABS.map((t) => <button key={t.id} role="tab" aria-selected={tab === t.id} className={`list-tab ${tab === t.id ? 'on' : ''}`} onClick={() => { setTab(t.id); try { localStorage.setItem(SHOT_TAB_KEY, t.id); } catch { /* (not kept) */ } }} data-testid={`shot-tab-${t.id}`}>{t.name}</button>)}
        </div>
      )}
      <div className="panel shot-panel" key={exportPage ? 'export' : tab}>
        <GroupsShown.Provider value={{ only: groupsShown, all: !exportPage && tab === 'all' }}>
        {/* (present-14, D527) In the order of the work: timing, camera, the map's look, transitions, texts, the events box, sound; the file last. */}
        <Group title="Timing">
          {/* (present-95) From and to on one row. */}
          <div className="from-to">
            <label>From<DateField value={startT} onChange={(t) => setTimeKey('start', t)} testId="shot-from" /></label>
            <label>to<DateField value={endT} onChange={(t) => setTimeKey('end', t)} testId="shot-to" /></label>
          </div>
          {events.length > 0 && <label>Use an event's dates<select value="" onChange={(e) => { if (e.target.value) useEventDates(e.target.value); }} data-testid="shot-event-dates">
            <option value="">Choose an event…</option>
            {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name} ({cal.format(fromStore(ev.start_day, ev.start_ms), 'year')})</option>)}
          </select></label>}
          {/* (present-94) The same name and order as the transitions' pacing. */}
          <label>Pacing<select value={shot.time[0].ease} onChange={(e) => update({ time: shot.time.map((k) => ({ ...k, ease: e.target.value as Ease })) })} data-testid="shot-pacing">
            <option value="linear">Even</option><option value="smooth">Ease in and out</option>
          </select></label>
          <label>Screen time (seconds)<NumberField min={0.1} max={3600} step={0.5} value={shownSecs} onCommit={(n) => { if (n !== shownSecs) setFrames(shot.fps, n); }} testId="shot-seconds" /></label>
        </Group>
        {/* (D500, present-12) Framing is said by the status line; the rest behind the ?. (present-54) An older moving shot: only that it moves. */}
        <Group title="Camera" help={cameraMoves(shot) ? undefined : spaceMap ? 'The view stays still for the whole shot. Drag turns, Shift-drag moves, scroll zooms; double-click a star to circle it.' : 'The view stays still for the whole shot.'}>
          {cameraMoves(shot) && <p className="muted" data-testid="camera-moves">Moving camera: framing or resetting makes it still.</p>}
          <div className="buttons">
            <button onClick={() => setCamera(spaceMap ? spaceCamera() : resetCamera(shot))} data-testid="reset-camera" title={spaceMap ? 'All of it in view, from above at an angle' : 'The whole map, straight and centred'}>Reset camera</button>
            {!spaceMap && <button onClick={() => setCamera(fillCamera(shot, liveCamera))} data-testid="fill-frame" title="The map as large as fills the whole frame: no dark bands inside it">Fill the frame</button>}
          </div>
          {spaceMap ? null : <>
            <label>Projection<select value={shot.camera[0].camera.projection} onChange={(e) => update({ camera: shot.camera.map((k) => ({ ...k, camera: { ...k.camera, projection: e.target.value as ProjectionName } })) })} data-testid="shot-projection">
              {shot.camera[0].camera.projection === 'flat' ? <option value="flat">Flat map (plan)</option> : PROJECTIONS.map((p) => <option key={p.id} value={p.id}>{PROJECTION_WORDS[p.id]?.[0] ?? p.name}</option>)}
            </select></label>
            {PROJECTION_WORDS[shot.camera[0].camera.projection] && <p className="muted under-box">{PROJECTION_WORDS[shot.camera[0].camera.projection][1]}</p>}
          </>}
          <label>Rotation (degrees)<NumberField min={-360} max={360} step={1} value={Math.round(liveCamera.rotation)} def={0} onCommit={(n) => setCamera({ ...liveCamera, rotation: n })} testId="camera-rotation" /></label>
          {shot.camera[0].camera.projection === 'globe' && <>
            <label>Turn the globe (degrees a second)<Help>Below 0 turns backwards; 0 holds still; 15 is one turn in 24 s.</Help><NumberField min={-120} max={120} step={1} value={shot.spin ?? 0} def={0} onCommit={(n) => update({ spin: n })} testId="globe-spin" /></label>
          </>}
          {/* (present-13, D527) The frame's shape here; every other file setting on the Export page. */}
          {!exportPage && frameShape}
        </Group>
        <Group title="Map look">
          <label>Map look<select value={look.id} onChange={(e) => update({ look: { id: e.target.value as LookId } })} data-testid="shot-look">
            {LOOK_IDS.map((id) => <option key={id} value={id}>{LOOKS[id].name}</option>)}
          </select></label>
          <p className="muted" data-testid="shot-look-about">{LOOKS[look.id].about}. Map Studio and the other pages keep their own colours.</p>
          <div className="two">
            <label>Sea colour<input type="color" value={colourParts(look.ocean).hex} onChange={(e) => setLook({ ocean: e.target.value })} data-testid="look-ocean" /></label>
            <label>Land colour<input type="color" value={colourParts(look.land).hex} onChange={(e) => setLook({ land: e.target.value })} data-testid="look-land" /></label>
            <label>Border colour<input type="color" value={colourParts(look.border).hex} onChange={(e) => setLook({ border: e.target.value })} data-testid="look-border" /></label>
            <label>Border width<NumberField min={0} max={20} step={0.1} value={look.borderWidth} def={LOOKS[look.id].look.borderWidth} onCommit={(n) => setLook({ borderWidth: n })} testId="look-border-width" /></label>
            <label>Colour grade<Help>Grade, darker edges and paper cover the map in every layer, never the texts.</Help><select value={look.grade} onChange={(e) => setLook({ grade: e.target.value as GradeId })} data-testid="look-grade">
              {(Object.keys(GRADES) as GradeId[]).map((g) => <option key={g} value={g}>{GRADES[g].name}</option>)}
            </select></label>
            <label title="The frame's edges darkened, drawing the eye to the middle">Darker edges<input type="range" min={0} max={1} step={0.05} value={look.vignette} onChange={(e) => setLook({ vignette: Number(e.target.value) })} data-testid="look-vignette" /><RangeReset def={LOOKS[look.id].look.vignette} value={look.vignette} /></label>
            <label title="The fine grain of paper over the map">Paper grain<input type="range" min={0} max={1} step={0.05} value={look.grain} onChange={(e) => setLook({ grain: Number(e.target.value) })} data-testid="look-grain" /><RangeReset def={LOOKS[look.id].look.grain} value={look.grain} /></label>
          </div>
          <label className="check"><input type="checkbox" checked={look.blotches} onChange={(e) => setLook({ blotches: e.target.checked })} data-testid="look-blotches" /> Stains of old paper</label>
          {shot.look && Object.keys(shot.look).length > 1 && <div className="buttons"><button className="small" onClick={() => update({ look: { id: look.id } })} data-testid="look-reset">Reset to …</button></div>}
          <label className="check"><input type="checkbox" checked={shot.graticule} onChange={(e) => update({ graticule: e.target.checked })} /> Latitude and longitude grid</label>
          <label className="check"><input type="checkbox" checked={shot.labels} onChange={(e) => update({ labels: e.target.checked })} /> Country labels</label>
          <label className="check"><input type="checkbox" checked={shot.cities !== false} onChange={(e) => update({ cities: e.target.checked })} data-testid="shot-cities" /> Cities</label>
          <label className="check"><input type="checkbox" checked={shot.characters !== false} onChange={(e) => update({ characters: e.target.checked })} data-testid="shot-characters" /> Characters</label>
          {shot.characters !== false && <label className="check"><input type="checkbox" checked={!!shot.trails} onChange={(e) => update({ trails: e.target.checked })} data-testid="shot-trails" /> Their routes so far (trails)</label>}
          {shot.characters !== false && shot.trails && <>
            <label>Trails from<select value={shot.trailsFrom ?? 'all'} onChange={(e) => update({ trailsFrom: e.target.value === 'shot' ? 'shot' : undefined })} data-testid="shot-trails-from">
              <option value="all">Each route's start</option>
              <option value="shot">The shot's start</option>
            </select></label>
            <p className="muted under-box">{shot.trailsFrom === 'shot' ? 'Only the way travelled during the shot.' : 'The whole of each route so far.'}</p>
          </>}
        </Group>
        <Group title="Transitions" help="Each change keeps its own animation, drawn in this style.">
          <label>Border changes<select value={tr.mode} onChange={(e) => setTr({ mode: e.target.value as ShotTransitions['mode'] })} data-testid="transition-mode">
            <option value="recorded">As recorded</option>
            <option value="all">Animate every change</option>
            <option value="instant">No animation</option>
          </select></label>
          <p className="muted under-box">{tr.mode === 'recorded' ? 'Animated where you set an animation.' : tr.mode === 'all' ? 'Every change of borders is animated.' : 'Changes happen at once.'}</p>
          {tr.mode !== 'instant' && <>
            <TransitionLookControls tr={tr} onChange={(t) => update({ transitions: shotOwnLook(t) })} own={s.shotId ? shotLooks(s.shotId) : undefined} />
            {!!s.world && !!projectChangeLook(s.world) && (followsProject(ownTr)
              ? <p className="muted under-box" data-testid="transition-follows">As the whole project's border changes.</p>
              : <button className="small link" onClick={() => { const { lookOwn: _o, ...t } = shotOwnLook(withTransitionLook(ownTr, 'clean')); update({ transitions: t }); }} data-testid="transition-follow">As the whole project's</button>)}
            <label className="check"><input type="checkbox" checked={tr.restyleRecorded} onChange={(e) => setTr({ restyleRecorded: e.target.checked })} data-testid="transition-restyle" /> Also restyle changes that have their own animation</label>
            {/* (D9002, border moves) */}
            <label className="check" title="A change this shot animates is done when the change that follows on from it starts, and by the shot's last frame."><input type="checkbox" checked={inTurn(tr.inTurn)} onChange={(e) => setTr({ inTurn: e.target.checked })} data-testid="transition-in-turn" /> Each change arrives before the next one sets off</label>
            {(tr.mode === 'all' || tr.restyleRecorded) && <>
              <label>Style<select value={tr.style} onChange={(e) => setTr({ style: e.target.value as ShotTransitions['style'], look: 'custom' })} data-testid="transition-style-shot">
                <option value="border">Advancing front</option>
                <option value="advance">Expansion</option>
                <option value="dissolve">Dissolve</option>
                <option value="fade">Fade</option>
              </select></label>
              <p className="muted under-box">{tr.style === 'border' ? 'Through the land from the country\'s border.' : tr.style === 'advance' ? 'From where the drawing started, or the middle.' : tr.style === 'dissolve' ? 'Changing hands in patches.' : 'One colour fading into the other.'}</p>
              <label>Length<select value={tr.timing} onChange={(e) => setTr({ timing: e.target.value as ShotTransitions['timing'] })}>
                <option value="seconds">Fixed screen time</option>
                <option value="event">The event's length</option>
              </select></label>
              {tr.timing === 'event' && <p className="muted under-box">Events without an end use the screen time.</p>}
              <label>Screen time per change (seconds)<NumberField min={0.05} max={120} step={0.25} value={tr.seconds} onCommit={(n) => setTr({ seconds: n })} testId="transition-seconds" /></label>
              <label>Pacing<select value={tr.easing} onChange={(e) => setTr({ easing: e.target.value as ShotTransitions['easing'], look: 'custom' })} data-testid="transition-easing">
                <option value="linear">Even</option><option value="smooth">Ease in and out</option><option value="in">Ease in (start slow)</option><option value="out">Ease out (end slow)</option>
              </select></label>
            </>}
          </>}
        </Group>
        <Group title="Text">
          <label className="check" data-overlay="date"><input type="checkbox" checked={!!dateOverlay} onChange={(e) => update({ overlays: e.target.checked ? [...shot.overlays, defaultShot(shot.spaceId, liveCamera, startT, endT, shot.fps, seconds).overlays[0]] : shot.overlays.filter((o) => o.kind !== 'date') })} /> Show the date</label>
          {dateOverlay && <label>Date detail<select value={dateOverlay.datePrecision} onChange={(e) => update({ overlays: shot.overlays.map((o) => (o.kind === 'date' ? { ...o, datePrecision: e.target.value as Precision } : o)) })}>
            <option value="year">Year</option><option value="month">Month</option><option value="day">Day</option><option value="minute">Hour and minute</option><option value="second">Seconds</option>
          </select></label>}
          {shot.overlays.some((o) => !o.box) && <details>
            <summary>Style of the date and title{shot.overlays.some((o) => !o.box && o.style) ? ' (set)' : ''}</summary>
            <GraphicStyleEditor value={shot.overlays.find((o) => !o.box && o.style)?.style} idPrefix="date-title"
              onChange={(st) => update({ overlays: shot.overlays.map((o) => (o.box ? o : { ...o, style: st })) })}
              onTemplate={(tp) => update({ overlays: shot.overlays.map((o) => (o.box ? o : { ...o, style: tp.style, color: tp.colors.text, background: tp.colors.backgroundOpacity > 0 ? rgbaOf(tp.colors.background, tp.colors.backgroundOpacity) : null })) })} />
          </details>}
          <label data-overlay="title">Title<input value={title?.text ?? ''} placeholder="(none)" onChange={(e) => {
            const text = e.target.value;
            const rest = shot.overlays.filter((o) => o.id !== 'title');
            update({ overlays: text ? [...rest, { ...(title ?? { id: 'title', kind: 'text', x: 0.5, y: 0.1, size: 56, color: '#f4efe6', background: null, align: 'center', inFrame: 0, outFrame: shot.frames - 1, fade: Math.round(shot.fps / 2), datePrecision: 'day' }), text } as Overlay] : rest });
          }} data-testid="shot-title" data-keep="" /></label>
          <h4>Text boxes and callouts</h4>
          {/* (present-105) The help about braces once, above the list. */}
          {shot.overlays.some((o) => o.box) && <p className="muted small-text">Write {'{date}'} for the date shown, and a statistic's name in braces (such as {'{GDP}'}, from the map's Statistics) for its value then; or use Insert.</p>}
          <div className="buttons">
            <button className="small" onClick={() => update({ overlays: [...shot.overlays, newTextBox(shot, 'Your text')] })} data-testid="add-text-box" title="Your own text, shown at set times or between two dates.">+ Text box</button>
            <button className="small" onClick={() => { const o = newTextBox(shot, 'A place', [liveCamera.lon, liveCamera.lat]); update({ overlays: [...shot.overlays, o] }); s.set({ pickCallout: o.id }); }} data-testid="add-callout" title="Text with a line pointing at a place; click the preview to choose it.">+ Callout</button>
          </div>
          {s.pickCallout && <p className="muted" data-testid="callout-hint">Click the preview where it should point.</p>}
          {shot.overlays.filter((o) => o.box).map((o) => <TextBoxEditor key={o.id} o={o} shot={shot} update={update} camera={liveCamera} heading={textHeading(fillStatistics(o.text.replace(/\{date\}/g, cal.format(timeAt(shot, s.shotFrame), o.datePrecision)), stats, timeAt(shot, s.shotFrame)))} statNames={stats.map((x) => x.name)} />)}
        </Group>
        <Group title="Current events box" open={box.show}>
          <label className="check"><input type="checkbox" checked={box.show} onChange={(e) => setBox({ show: e.target.checked })} data-testid="events-box-show" /> Show the box</label>
          {box.show && <>
            {/* (present-90) No heading over "Size" and "Position": their labels say it. */}
            <label title="Fixed: as many as fit. Room: tall enough for the most. Grows: fits each moment.">Size<Help>Widths, heights and distances are in pixels of a frame 1920 wide (larger frames scale them).</Help><select value={sizingOf(box)} onChange={(e) => setBox(withSizing(box, e.target.value as EventsBoxSizing))} data-testid="events-box-size">
              <option value="fixed">Fixed size</option><option value="room">Room for the most events listed</option><option value="grow">Grows with the events</option>
            </select></label>
            {sizingOf(box) === 'fixed' && <label>Preset<select value={EVENTS_BOX_SIZES.find((z) => z.width === box.width && z.height === box.height)?.id ?? 'own'} onChange={(e) => { const z = EVENTS_BOX_SIZES.find((x) => x.id === e.target.value); if (z) setBox({ width: z.width, height: z.height }); }} data-testid="events-box-size-preset">
              {EVENTS_BOX_SIZES.map((z) => <option key={z.id} value={z.id}>{z.name} ({z.width} × {z.height})</option>)}
              <option value="own" disabled>Your own ({box.width} × {box.height})</option>
            </select></label>}
            <div className="two">
              <label>Width<NumberField min={80} max={1920} step={10} value={box.width} def={DEFAULT_EVENTS_BOX.width} onCommit={(n) => setBox({ width: n })} testId="events-box-width" /></label>
              {sizingOf(box) === 'fixed' && <label>Height<NumberField min={40} max={2000} step={10} value={box.height} def={DEFAULT_EVENTS_BOX.height} onCommit={(n) => setBox({ height: n })} testId="events-box-height" /></label>}
            </div>
            <label>Position<select value={box.corner} onChange={(e) => setBox({ corner: e.target.value as EventsBox['corner'] })} data-testid="events-box-corner">
              <option value="bottom-right">Bottom right</option><option value="bottom-left">Bottom left</option><option value="top-right">Top right</option><option value="top-left">Top left</option><option value="custom">Custom</option>
            </select></label>
            {box.corner === 'custom'
              ? <div className="two">
                <label>Left (% of width)<NumberField min={0} max={100} step={1} value={Math.round(box.x * 100)} def={Math.round(DEFAULT_EVENTS_BOX.x * 100)} onCommit={(n) => setBox({ x: n / 100 })} testId="events-box-x" /></label>
                <label>Top (% of height)<NumberField min={0} max={100} step={1} value={Math.round(box.y * 100)} def={Math.round(DEFAULT_EVENTS_BOX.y * 100)} onCommit={(n) => setBox({ y: n / 100 })} testId="events-box-y" /></label>
              </div>
              : <label>Distance from the edge<NumberField min={0} max={500} step={1} value={box.margin} def={DEFAULT_EVENTS_BOX.margin} onCommit={(n) => setBox({ margin: n })} testId="events-box-margin" /></label>}
            <h4>What it lists</h4>
            <label>Heading<input value={box.title} placeholder="(none)" onChange={(e) => setBox({ title: e.target.value })} data-testid="events-box-title" /></label>
            <label className="check"><input type="checkbox" checked={box.showDate} onChange={(e) => setBox({ showDate: e.target.checked })} /> Show the date</label>
            {box.showDate && <label>Date detail<select value={box.datePrecision} onChange={(e) => setBox({ datePrecision: e.target.value as Precision })}>
              <option value="year">Year</option><option value="month">Month</option><option value="day">Day</option><option value="minute">Hour and minute</option><option value="second">Seconds</option>
            </select></label>}
            {/* (present-91) The two boxes on one line, whatever their labels' length. */}
            <div className="two aligned">
              <label>Most events listed<NumberField min={0} max={20} step={1} value={box.maxEvents} def={DEFAULT_EVENTS_BOX.maxEvents} onCommit={(n) => setBox({ maxEvents: Math.round(n) })} /></label>
              <label>Events without an end stay (seconds)<NumberField min={0} max={60} step={0.5} value={box.linger} def={DEFAULT_EVENTS_BOX.linger} onCommit={(n) => setBox({ linger: n })} /></label>
            </div>
            <label>Fade in and out (seconds)<NumberField min={0} max={10} step={0.1} value={box.fade} def={DEFAULT_EVENTS_BOX.fade} onCommit={(n) => setBox({ fade: n })} /></label>
            <label className="check"><input type="checkbox" checked={box.showDescription} onChange={(e) => setBox({ showDescription: e.target.checked })} /> Show each event's description</label>
            <label className="check"><input type="checkbox" checked={box.hideWhenEmpty} onChange={(e) => setBox({ hideWhenEmpty: e.target.checked })} data-testid="events-box-hide-empty" /> Hide when empty</label>
            {w.all('event_group').length > 0 && <>
              <label className="check"><input type="checkbox" checked={box.groups === null} onChange={(e) => setBox({ groups: e.target.checked ? null : [] })} /> Events of every chapter</label>
              {box.groups !== null && sortedGroups(w).map((g) => (
                <label key={g.id} className="check"><input type="checkbox" checked={box.groups!.includes(g.id)} onChange={(e) => setBox({ groups: e.target.checked ? [...box.groups!, g.id] : box.groups!.filter((x) => x !== g.id) })} /><span className="swatch" style={{ background: g.color }} />{g.name}</label>
              ))}
            </>}
            {/* (present-18, D527) Every styling setting under one line. */}
            <details className="box-style" data-testid="events-box-style">
              <summary>Style…</summary>
              <h4>Box style</h4>
              <label>Font<select value={box.font} onChange={(e) => setBox({ font: e.target.value })}>{(LABEL_FONTS.includes(box.font) ? LABEL_FONTS : [box.font, ...LABEL_FONTS]).map((f) => <option key={f} value={f}>{f}</option>)}</select></label>
              <div className="two">
                <label>Heading size<NumberField min={6} max={200} step={1} value={box.titleSize} def={DEFAULT_EVENTS_BOX.titleSize} onCommit={(n) => setBox({ titleSize: n })} /></label>
                <label>Date size<NumberField min={6} max={200} step={1} value={box.dateSize} def={DEFAULT_EVENTS_BOX.dateSize} onCommit={(n) => setBox({ dateSize: n })} /></label>
                <label>Event size<NumberField min={6} max={200} step={1} value={box.textSize} def={DEFAULT_EVENTS_BOX.textSize} onCommit={(n) => setBox({ textSize: n })} /></label>
              </div>
              <div className="two">
                <label>Heading colour<input type="color" value={box.titleColor} onChange={(e) => setBox({ titleColor: e.target.value })} /></label>
                <label>Date colour<input type="color" value={box.dateColor} onChange={(e) => setBox({ dateColor: e.target.value })} /></label>
                <label>Event colour<input type="color" value={box.textColor} onChange={(e) => setBox({ textColor: e.target.value })} /></label>
                <label>Bullet colour<input type="color" value={box.accentColor} onChange={(e) => setBox({ accentColor: e.target.value })} /></label>
                <label>Background<input type="color" value={box.background} onChange={(e) => setBox({ background: e.target.value })} /></label>
                <label>Background opacity (%)<NumberField min={0} max={100} step={5} value={Math.round(box.backgroundOpacity * 100)} def={Math.round(DEFAULT_EVENTS_BOX.backgroundOpacity * 100)} onCommit={(n) => setBox({ backgroundOpacity: n / 100 })} /></label>
                <label>Border colour<input type="color" value={box.borderColor} onChange={(e) => setBox({ borderColor: e.target.value })} /></label>
                <label>Border width<NumberField min={0} max={40} step={0.5} value={box.borderWidth} def={DEFAULT_EVENTS_BOX.borderWidth} onCommit={(n) => setBox({ borderWidth: n })} /></label>
                <label>Corner rounding<NumberField min={0} max={200} step={1} value={box.radius} def={DEFAULT_EVENTS_BOX.radius} onCommit={(n) => setBox({ radius: n })} /></label>
                <label>Inner spacing<NumberField min={0} max={200} step={1} value={box.padding} def={DEFAULT_EVENTS_BOX.padding} onCommit={(n) => setBox({ padding: n })} /></label>
              </div>
              <h4>Kind of box</h4>
              <GraphicStyleEditor value={box.style} idPrefix="events-box"
                onChange={(st) => setBox({ style: st })}
                onTemplate={(tp) => setBox({ style: tp.style, titleColor: tp.colors.title, accentColor: tp.colors.accent, textColor: tp.colors.text, dateColor: tp.colors.text, background: tp.colors.background, backgroundOpacity: tp.colors.backgroundOpacity, font: tp.colors.font })} />
              <label>Events come in<select value={box.itemEnter ?? 'fade'} onChange={(e) => setBox({ itemEnter: e.target.value as 'fade' })} data-testid="events-box-item-enter">
                <option value="fade">Fading in</option><option value="slide">Sliding in</option><option value="blur">Coming into focus</option>
              </select></label>
              <h4>Your own graphic</h4>
              <div className="buttons">
                <label className="file-button">{box.image ? 'Replace the graphic…' : 'Choose a picture…'}<input type="file" accept="image/*" onChange={(e) => uploadBoxImage(e.target.files?.[0])} data-testid="events-box-image" /></label>
                {box.image && <button className="small" onClick={() => setBox({ image: null })}>Remove</button>}
              </div>
              {box.image && <>
                <label>Fit<Help>{box.imageFit === 'wrap'
                  ? '“Width” sets its size; “Inner spacing” keeps the text inside the frame.'
                  : 'Set the background opacity to 0 to show only your graphic.'}</Help><select value={box.imageFit} onChange={(e) => setBox({ imageFit: e.target.value as EventsBox['imageFit'] })} data-testid="events-box-fit">
                  <option value="wrap">Wrap the box around the graphic (the graphic is the box)</option>
                  <option value="cover">Cover the box</option><option value="contain">Fit inside the box</option><option value="stretch">Stretch to the box</option>
                </select></label>
                <label>Picture opacity (%)<NumberField min={0} max={100} step={5} value={Math.round(box.imageOpacity * 100)} def={Math.round(DEFAULT_EVENTS_BOX.imageOpacity * 100)} onCommit={(n) => setBox({ imageOpacity: n / 100 })} /></label>
              </>}
            </details>
          </>}
        </Group>
        {/* (present-96) What matters first: the sound is not put into exported videos. */}
        <Group title="Sound" open={!!shot.audio} help="Not put into exported videos: a copy goes beside each export, to line up in your editor. Music or a narration to time the shot to, heard while the shot plays here, its waveform under the frames.">
          {shot.audio ? <>
            <div className="row-inline"><span data-testid="shot-audio-name"><Icon name="sound" size={12} /> {shot.audio.name}</span>
              <button className="small" onClick={() => update({ audio: undefined })} data-testid="shot-audio-remove">Remove</button></div>
            <label title="The second of the track heard at the shot's first frame">Play the track from (s)<NumberField min={0} max={36000} step={0.1} value={shot.audio.offset} onCommit={(n) => update({ audio: { ...shot.audio!, offset: Math.max(0, n) } })} testId="shot-audio-offset" /></label>
            <label>Volume (%)<span className="row-inline amount"><input type="range" min={0} max={100} step={5} value={Math.round(shot.audio.volume * 100)} onChange={(e) => update({ audio: { ...shot.audio!, volume: Number(e.target.value) / 100 } })} data-testid="shot-audio-volume" /><RangeReset def={100} value={Math.round(shot.audio.volume * 100)} /><span className="muted amount-value">{Math.round(shot.audio.volume * 100)}</span></span></label>
          </> : (
            <label className="file-button">Choose a sound file…<input type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.opus" data-testid="shot-audio-file" onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              try { const a = await Api.uploadAsset(s.projectId!, file); update({ audio: { asset: a.file, name: file.name, offset: 0, volume: 0.8 } }); } catch (err) { s.toast((err as Error).message, 'error'); }
            }} /></label>
          )}
        </Group>
        <Group title="Output quality">
          {frameShape}
          <label>Frame rate<select value={shot.fps} onChange={(e) => setFrames(Number(e.target.value), seconds)} data-testid="shot-fps">{FRAME_RATES.map((f) => <option key={f} value={f}>{FPS_WORDS[f] ?? `${f} a second`} ({f} fps)</option>)}</select></label>
          <label>File format<select value={shot.format ?? 'png'} onChange={(e) => update({ format: e.target.value as ExportFormat })} data-testid="export-format">
            <optgroup label="One film (to play and share)">{EXPORT_FORMATS.filter((f) => f.video).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</optgroup>
            <optgroup label="Pictures, one a frame (for editing)">{EXPORT_FORMATS.filter((f) => !f.video).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</optgroup>
          </select></label>
          <p className="muted" data-testid="export-format-note">{EXPORT_FORMATS.find((f) => f.id === (shot.format ?? 'png'))!.note}</p>
          <label className="check" title={video ? 'Videos have no transparency: the background is drawn' : ''}><input type="checkbox" checked={shot.transparent && !video} disabled={video} onChange={(e) => update({ transparent: e.target.checked })} data-testid="export-transparent" /> See-through background, to lay over other video (the whole picture's files{video ? '; not in films' : ''})</label>
          <label title="Smears what moves, as on film; exports take 4 to 16 times longer.">Motion blur<select value={shot.motionBlur?.samples ?? 0} onChange={(e) => { const n = Number(e.target.value); update({ motionBlur: n > 1 ? { samples: n, shutter: shot.motionBlur?.shutter ?? 0.5 } : undefined }); }} data-testid="export-motion-blur">
            <option value={0}>None</option><option value={4}>Light (4 pictures a frame)</option><option value={8}>Film (8)</option><option value={16}>Smooth (16)</option>
          </select></label>
          {shot.motionBlur && <label title="How long each frame's blur lasts; 50 % is like a film camera.">Length of the blur (% of a frame's time; shutter)<NumberField min={5} max={100} step={5} value={Math.round(shot.motionBlur.shutter * 100)} def={50} onCommit={(n) => update({ motionBlur: { ...shot.motionBlur!, shutter: n / 100 } })} testId="export-shutter" /></label>}
          {/* (D910, the Galaxy Studio's step 6b) A galaxy map's frames at full detail through the one final path, or as before. */}
          {spaceMap && spaceSettingsOf(space)?.catalogue === 'galaxy' && <>
            <label title="How the galaxy is drawn in the files: at full detail, as Render… draws it (Quick, Good, Best), or the quicker picture made before">The galaxy<select value={galaxyDrawingOf(shot)} onChange={(e) => update({ galaxyDrawing: e.target.value as GalaxyDrawing })} data-testid="export-galaxy">
              {GALAXY_DRAWINGS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </select></label>
            <HelpNote id="galaxy-shots" times={1} testId="export-galaxy-note"><p className="muted">Galaxies now come out at full detail, as Render… draws them: sharper, and the same in every frame (a camera that stays still draws the galaxy once for the whole shot). “Draft (as today)” gives the quicker picture made before.</p></HelpNote>
          </>}
          {video && <>
            <label>Video quality<select value={shot.videoQuality ?? 'good'} onChange={(e) => update({ videoQuality: e.target.value as VideoQuality })} data-testid="export-video-quality">
              {VIDEO_QUALITIES.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
            </select></label>
            <VideoCheck shot={shot} onPlan={setVideoPlan} />
            {/* (present-53) Only whether this computer can make it, or what is wrong. */}
            {videoPlan?.key === videoKey && <p className={videoPlan.error ? 'error' : 'muted'} data-testid="export-video-check">{videoPlan.error ?? 'This computer can make this video.'}</p>}
          </>}
        </Group>
        <Group title="Export">
          <h4>What to export</h4>
          {video ? <p className="muted" data-testid="video-passes-note">A video holds the whole picture ("All"). For layers to stack and adjust in your video editor, choose pictures as the file format above.</p> : <>
          {PASS_DEFS.filter((d) => d.name === 'all').map((d) => (
            <label key={d.name} className="check" title={d.note ?? ''}><input type="checkbox" checked={passes.includes(d.name)} onChange={(e) => setPasses(e.target.checked ? [...passes, d.name] : passes.filter((p) => p !== d.name))} data-testid={`pass-${d.name}`} /> <b>{d.label}</b> <span className="muted">(the whole picture, in one set of files)</span></label>
          ))}
          {/* (present-39, D527) The parts on their own behind one closed line: "All" is the usual choice. */}
          <details className="pass-box" data-testid="separate-passes" open={passes.some((p) => p !== 'all')}>
            <summary>Each part on its own{passes.some((p) => p !== 'all') ? ` (${passes.filter((p) => p !== 'all').length} chosen)` : ''}</summary>
            <HelpNote id="shot-passes"><p className="muted" data-testid="separate-passes-note">Each of these is exported separately, as its own set of pictures, to stack and adjust in your video editor.</p></HelpNote>
            {separate.map((d) => (
              <label key={d.name} className="check" title={d.note ?? ''}><input type="checkbox" checked={passes.includes(d.name)} onChange={(e) => setPasses(e.target.checked ? [...passes, d.name] : passes.filter((p) => p !== d.name))} data-testid={`pass-${d.name}`} /> {d.label}</label>
            ))}
            {!spaceMap && layerPassDefs(w, shot).length > 1 && <>
              <p className="muted">Or each map layer on its own:</p>
              {layerPassDefs(w, shot).map((d) => (
                <label key={d.name} className="check" title={d.note ?? ''}><input type="checkbox" checked={passes.includes(d.name)} onChange={(e) => setPasses(e.target.checked ? [...passes, d.name] : passes.filter((p) => p !== d.name))} data-testid={`pass-layer-${d.label.slice(7)}`} /> {d.label}</label>
              ))}
            </>}
          </details>
          </>}
          <h4>Where</h4>
          <div className="folder-field">
            <input data-path value={shot.exportDir ?? ''} placeholder="The project's exports folder" onChange={(e) => update({ exportDir: e.target.value || null })} data-testid="export-dir" title="A full folder path. Each export makes its own folder inside it." />
            <button className="small" onClick={chooseFolder} data-testid="choose-export-dir">Choose…</button>
            {shot.exportDir && <button className="small" onClick={() => update({ exportDir: null })} title="Back to the project's exports folder">Reset</button>}
          </div>
          {/* (present-81) Always beside Where, not only after an export. */}
          <div className="buttons"><button className="small" onClick={() => void Api.showFolder(s.projectId!, 'exports', shot.exportDir ?? undefined)} data-testid="show-export-folder">Show the export folder</button></div>
          <h4>One frame, for print or a drawing program</h4>
          <div className="buttons">
            <button onClick={saveSvg} disabled={svgBusy} data-testid="export-svg" title="For print or drawing programs: borders and names stay editable; land and sea are pictures.">{svgBusy ? 'Saving…' : `Save frame ${s.shotFrame + 1} as SVG`}</button>
            {s.world?.get('map_space', s.spaceId)?.kind === 'plane' && <button onClick={() => s.set({ dialog: 'flat-send' })} data-testid="export-flat-send" title="Photoshop, Illustrator, Inkscape, After Effects: the flat map's layers, by the same groups and names">Send to…</button>}
          </div>
          {svgSaved && <div className="ok-box" data-testid="svg-result">Saved <span className="path">{svgSaved}</span></div>}
          <FramePicture shot={shot} name={row.name} />
        </Group>
        </GroupsShown.Provider>
        {/* (present-13, present-59) On the Shots page one way to the Export page; Delete apart from it, at the foot. */}
        {!exportPage && <div className="shot-foot">
          <button onClick={() => s.setPage('export')} title="The Export page: the file's size, format and frame rate, and the export itself" data-testid="go-export">Export…</button>
          <span className="spacer" />
          <button className="danger small" onClick={() => deleteShot(row.id)} title="Delete this shot (Undo brings it back)" data-testid="shot-delete">Delete shot</button>
        </div>}
      </div>
      {/* (present-6, D527) The page's main action pinned at the foot of the Export panel, always in view. */}
      {exportPage && <div className="export-foot" data-testid="export-foot">
        <p className="muted" data-testid="export-summary">{shownSecs.toLocaleString('en')} seconds ({shot.frames.toLocaleString('en')} pictures{!video && pictures > 1 ? ` × ${pictures} parts` : ''}) at {shot.width} × {shot.height}
          {estimate?.key === estimateKey ? <>, <b data-testid="export-size">{video ? 'at most ' : ''}about {formatBytes(estimate.bytes)}</b></> : passes.length || video ? ', working out the size' : ''}.{exportGuessWords(exportUnits(shot.frames, pictures, shot.width, shot.height))}</p>
        <ShotExportPlace shotId={row.id} where={shot.exportDir ? 'the folder chosen under Where' : 'this project\'s exports folder'}
          buttons={<div className="buttons">
            <button onClick={() => void doExport(0.25)} disabled={videoBlocked} data-testid="export-preview" title="A quick test at a quarter of the size, to check before the full export">Quick test export (¼ size)</button>
            <button className="primary" onClick={() => void doExport(1)} disabled={videoBlocked} data-testid="export-full">{video ? 'Export video' : 'Export'}</button>
          </div>}
          resultText={(r) => resultWords(r, shot)} />
        <SeveralShots />
      </div>}
    </div>
  );
}

/** (session-24) What was made, with its size: "A test film, 480 × 270, 4 seconds". */
function resultWords(r: { frames: number; file?: string; dir: string }, shot: ShotSettings): React.ReactNode {
  const test = /preview/i.test(r.dir) || /preview/i.test(r.file ?? '');
  const scale = test ? 0.25 : 1, w = Math.round(shot.width * scale), h = Math.round(shot.height * scale), secs = Math.round((r.frames / shot.fps) * 10) / 10;
  return r.file ? <>{test ? 'A test film' : 'A film'}, {w} × {h}, {secs} seconds.</> : <>{test ? 'Test pictures' : 'Pictures'}: {r.frames.toLocaleString('en')} frames, {w} × {h}, {secs} seconds.</>;
}

/** (present-58) The Export page with no shot chosen: what needs none, the map's data and a poster of the view. */
function NoShotExports() {
  const s = useStore();
  const space = s.world?.get('map_space', s.spaceId);
  return <div className="buttons stack">
    <button onClick={() => s.set({ dialog: 'data-export' })} data-testid="export-data-button">Export data (GeoJSON, CSV)…</button>
    <button onClick={() => s.set({ dialog: 'poster' })} disabled={!space || isSpaceMap(space)} data-testid="export-poster-button">Export a poster…</button>
    <SeveralShots />
  </div>;
}

/**
 * (D570, present-41) Several shots, or all, ticked and exported one after another in one go: each as its own file or
 * folder by its own settings, or joined in order as one film (at the first shot's size, frame rate and file kind).
 * The ticks and the join are kept while the app is open.
 */
let severalTicked: string[] = [], severalJoin = false, severalMade = { count: 0, joined: false };
function SeveralShots() {
  const s = useStore();
  const w = s.world!;
  const rows = shotsInOrder(w);
  const [ticked, setTickedNow] = useState<string[]>(severalTicked);
  const [join, setJoinNow] = useState(severalJoin);
  const setJoin = (v: boolean) => { severalJoin = v; setJoinNow(v); };
  // (Open at first when shots are ticked already or their export runs; then as the user leaves it.)
  const [startOpen] = useState(() => severalTicked.length > 0 || !!jobFor('film', SEVERAL));
  const setTicked = (ids: string[]) => { severalTicked = ids; setTickedNow(ids); };
  if (rows.length < 2) return null;
  const list = rows.filter((r) => ticked.includes(r.id)).map((r) => ({ id: r.id, name: r.name, shot: settingsOf(r) })).filter((x): x is { id: string; name: string; shot: ShotSettings } => !!x.shot);
  const problem = join && list.length ? joinProblem(list) : null;
  const frames = list.reduce((n, x) => n + x.shot.frames, 0);
  const units = list.reduce((n, x) => n + exportUnits(x.shot.frames, isVideoFormat(x.shot.format) ? 1 : exportPassesOf(x.shot).length, x.shot.width, x.shot.height), 0);
  const go = async (scale: number) => {
    await s.flush();
    const projectId = s.projectId!, world = w, chosen = list.map((x) => ({ ...x, engine: s.engineFor(x.shot.branch) }));
    const open = () => { store.jumpTo('export'); };
    severalMade = { count: chosen.length, joined: join };
    startSeveralExport({
      count: chosen.length, frames, units: units * scale * scale, joined: join, open, here: () => store.pageNow() === 'export',
      run: (i, r) => (join
        ? runJoinedExport({ projectId, world, shots: chosen.map((x) => ({ name: x.name, shot: x.shot, engine: x.engine })), name: chosen.map((x) => x.name).join(' + ').slice(0, 80), scale, ...r })
        : runExport({ projectId, world, engine: chosen[i].engine, shot: chosen[i].shot, shotName: chosen[i].name, passNames: exportPassesOf(chosen[i].shot), scale, ...r })),
      each: (i) => { if (join) chosen.forEach((x) => noteExported(projectId, x.id)); else noteExported(projectId, chosen[i].id); },
    });
  };
  return <details className="several-shots" data-testid="several-shots" open={startOpen || undefined}>
    <summary>Several shots at once…</summary>
    <div className="buttons">
      <button className="small" onClick={() => setTicked(rows.map((r) => r.id))} data-testid="several-all">All {rows.length}</button>
      <button className="small" onClick={() => setTicked([])} disabled={!ticked.length}>None</button>
    </div>
    <div className="several-list">
      {rows.map((r) => {
        const st = settingsOf(r);
        return <label key={r.id} className="check"><input type="checkbox" checked={ticked.includes(r.id)} onChange={(e) => setTicked(e.target.checked ? rows.filter((x) => x.id === r.id || ticked.includes(x.id)).map((x) => x.id) : ticked.filter((x) => x !== r.id))} data-testid="several-tick" />
          <span>{r.name}{st && <span className="muted"> · {secondsShown(st.frames, st.fps).toLocaleString('en')} s, {st.width} × {st.height}</span>}</span></label>;
      })}
    </div>
    <label className="check" title="One film of the shots in the order of the list, at the first one's size, frame rate and file kind"><input type="checkbox" checked={join} onChange={(e) => setJoin(e.target.checked)} data-testid="several-join" /> Join them in order as one film</label>
    {problem && <p className="muted" data-testid="several-problem">{problem}</p>}
    <ShotExportPlace shotId={SEVERAL}
      buttons={<div className="buttons">
        <button onClick={() => void go(0.25)} disabled={!list.length || !!problem} data-testid="several-preview" title="A quick test at a quarter of the size">Quick test (¼ size)</button>
        <button className="primary" onClick={() => void go(1)} disabled={!list.length || !!problem} data-testid="several-export">{!list.length ? 'Export the shots ticked' : join ? `Export ${list.length} shots as one film` : `Export ${list.length} shot${list.length > 1 ? 's' : ''}`}</button>
      </div>}
      resultText={(r) => (severalMade.joined ? <>{severalMade.count} shots joined as one {r.file ? 'film' : 'set of pictures'}: {r.frames.toLocaleString('en')} frames.</> : <>{severalMade.count} shots exported, each in its own folder: {r.frames.toLocaleString('en')} frames in all.</>)} />
  </details>;
}

/**
 * (present-9, D527) The frame shown saved as a picture: the shot's look, at its size or larger, with its texts or
 * without; and the poster of the view at a paper's size (File › Export a poster…).
 */
function FramePicture({ shot, name }: { shot: ShotSettings; name: string }) {
  const s = useStore();
  const [scale, setScale] = useState(1);
  const [text, setText] = useState(true);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const save = async () => {
    setBusy(true); setSaved(null);
    try {
      await s.flush();
      const r = await runFramePicture({ projectId: s.projectId!, world: s.world!, engine: s.engineFor(shot.branch), shot, shotName: name, frame: s.shotFrame, scale, text });
      setSaved(r.file);
      s.result(`Frame ${s.shotFrame + 1} saved as a picture, ${r.width.toLocaleString('en')} × ${r.height.toLocaleString('en')}.`);
    } catch (e) { s.toast((e as Error).message, 'error'); }
    setBusy(false);
  };
  return <details className="frame-picture" data-testid="frame-picture">
    <summary>Save this frame as a picture…</summary>
    <label>Size<select value={scale} onChange={(e) => setScale(Number(e.target.value))} data-testid="frame-picture-size">
      {[1, 2, 3].map((k) => <option key={k} value={k}>{k === 1 ? 'The shot\'s size' : `${k} times the shot's size`}, {(shot.width * k).toLocaleString('en')} × {(shot.height * k).toLocaleString('en')}</option>)}
    </select></label>
    <label className="check"><input type="checkbox" checked={text} onChange={(e) => setText(e.target.checked)} data-testid="frame-picture-text" /> With its texts and events box</label>
    <div className="buttons">
      <button onClick={() => void save()} disabled={busy} data-testid="frame-picture-save">{busy ? 'Saving…' : `Save frame ${s.shotFrame + 1} as a picture (PNG)`}</button>
      <button onClick={() => s.set({ dialog: 'poster' })} title="The view in the frame printed on a paper of your choice (the map's own colours)" data-testid="frame-poster">A poster to print…</button>
      {/* (D528, flatcity-18) A flat or city map's layers sent to a drawing or film program, from here too. */}
      {s.world?.get('map_space', s.spaceId)?.kind === 'plane' && <button onClick={() => s.set({ dialog: 'flat-send' })} title="Photoshop, Illustrator, Inkscape, After Effects: the map's layers, by the same groups and names" data-testid="present-flat-send">Send to…</button>}
    </div>
    {saved && <div className="ok-box" data-testid="frame-picture-result" title={saved}>Saved in this project's exports folder: <b>{saved.split(/[\\/]/).pop()}</b><br />
      <button onClick={() => void Api.showFolder(s.projectId!, 'exports', saved.replace(/[\\/][^\\/]*$/, ''))}>Show in folder</button></div>}
  </details>;
}

/**
 * Over the shot's preview (D527 to D529): the Shots | Export switch at the top of the page (shell-69); with no shot, one
 * large way to make one (present-25); the guides' ☰ (present-77); a text typed in place (present-37).
 */
export function PreviewExtras({ frame }: { frame: { x: number; y: number; w: number; h: number } }) {
  const s = useStore();
  const [guides, setGuides] = useState(false);
  if (!s.world || s.onStarMap) return null;
  const page = s.pageNow();
  const none = !s.world.all('sequence').length;
  const typing = s.shotTyping;
  return <>
    <div className="present-pages" role="tablist" aria-label="Pages of Presentation" data-testid="present-pages">
      {PAGES.filter((p) => presents(p.id)).map((p) => (
        <button key={p.id} role="tab" aria-selected={p.id === page} className={`studio-page ${p.id === page ? 'on' : ''}`} onClick={() => s.setPage(p.id)} title={keyWords(`${p.name} (Alt+5 switches)`)} data-testid={`present-page-${p.id}`}>{p.name}</button>
      ))}
    </div>
    {none && page === 'shots' && <button className="primary make-first-shot" onClick={() => createShot()} title={NEW_SHOT_HINT} data-testid="make-first-shot">Make a shot of this view</button>}
    {!none && s.shotId && <div className="preview-guides">
      <button className="small ghost icon-only" onClick={() => setGuides(!guides)} aria-haspopup="menu" title="Guides on the preview: the thirds, the safe margin for titles" data-testid="preview-guides"><Icon name="menu" /></button>
      {guides && <div className="preview-guides-menu" role="menu">
        <label className="check"><input type="checkbox" checked={s.shotGuides.thirds} onChange={(e) => s.set({ shotGuides: { ...s.shotGuides, thirds: e.target.checked } })} data-testid="guide-thirds" /> Thirds</label>
        <label className="check"><input type="checkbox" checked={s.shotGuides.safe} onChange={(e) => s.set({ shotGuides: { ...s.shotGuides, safe: e.target.checked } })} data-testid="guide-safe" /> Safe margin for titles</label>
      </div>}
    </div>}
    {typing && <TypeInPlace key={typing.id} at={typing} frame={frame} />}
  </>;
}

/** (present-37) A text of the shot typed in where it is drawn: Enter or a click away keeps it, Esc gives up. */
function TypeInPlace({ at }: { at: { id: string; x: number; y: number; w: number; h: number }; frame: { x: number; y: number; w: number; h: number } }) {
  const shot = currentShot(), id = store.shotId;
  const o = shot?.overlays.find((x) => x.id === at.id);
  const [text, setText] = useState(o?.text ?? '');
  const done = useRef(false);
  if (!shot || !o || !id) return null;
  const end = (keep: boolean) => {
    if (done.current) return;
    done.current = true;
    store.set({ shotTyping: null });
    const now = currentShot();
    if (keep && now && text !== o.text) store.execute((w) => cmd.updateSequence(w, id, { settings: { ...now, overlays: now.overlays.map((x) => (x.id === o.id ? { ...x, text } : x)) } }));
  };
  return <textarea className="type-in-place" autoFocus value={text} style={{ left: at.x, top: at.y, width: Math.max(120, at.w), height: Math.max(32, at.h) }}
    onChange={(e) => setText(e.target.value)} onBlur={() => end(true)}
    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); end(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(false); } }}
    data-testid="type-in-place" title="Enter keeps it (Shift+Enter: a new line); Esc gives up" />;
}

/** Which frame is shown is set to the shot last worked on, arriving on the Shots or Export page with none chosen (present-24). */
export function useShotOnArrival(): void {
  const s = useStore();
  const present = s.mode === 'present' && !s.onStarMap;
  useEffect(() => {
    if (!present || s.shotId || !s.world) return;
    const id = shotToOpen(s.world);
    if (id) chooseShot(id);
  }, [present, s.shotId, s.world?.all('sequence').length]);
}

/** A colour stored as rgba() or #rrggbb, as a hex colour and an opacity. */
function colourParts(c: string | null): { hex: string; a: number } {
  const m = c ? /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\)/i.exec(c) : null;
  if (m) return { hex: `#${[m[1], m[2], m[3]].map((x) => Math.min(255, Number(x)).toString(16).padStart(2, '0')).join('')}`, a: m[4] !== undefined ? Number(m[4]) : 1 };
  if (c && /^#[0-9a-f]{6}$/i.test(c)) return { hex: c, a: 1 };
  return { hex: '#080e16', a: 0.7 };
}
const rgbaOf = (hex: string, a: number) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${Math.round(Math.max(0, Math.min(1, a)) * 100) / 100})`;
const lonLatText = (p: [number, number]) => `${Math.abs(p[1]).toFixed(2)}° ${p[1] >= 0 ? 'N' : 'S'}, ${Math.abs(p[0]).toFixed(2)}° ${p[0] >= 0 ? 'E' : 'W'}`;

/** The settings of one text box or callout (D107): its text and look, when it shows, how it comes and goes, the place it points to. */
function TextBoxEditor({ o, shot, update, camera, heading, statNames }: { o: Overlay; shot: ShotSettings; update: (patch: Partial<ShotSettings>) => void; camera: Camera; heading: string; statNames: string[] }) {
  const s = useStore();
  const b = textBoxOf(o.box);
  const set = (patch: Partial<Overlay>, box?: Partial<TextBox>) => update({ overlays: shot.overlays.map((x) => (x.id === o.id ? { ...x, ...patch, box: { ...b, ...(box ?? {}) } } : x)) });
  const [text, setText] = useState(o.text);
  useEffect(() => setText(o.text), [o.id, o.text]);
  const area = useRef<HTMLTextAreaElement>(null);
  // (present-52) The words change on the frame as they are typed (one stay in the box is one step to undo).
  const type = (t: string) => { setText(t); set({ text: t }); };
  // (present-38) The date or a statistic put in where the cursor is, without typing its name in braces.
  const insert = (what: string) => {
    const el = area.current, at = el ? el.selectionStart : text.length, to = el ? el.selectionEnd : text.length;
    type(`${text.slice(0, at)}{${what}}${text.slice(to)}`);
  };
  const bg = colourParts(o.background), timing = b.timing;
  const fonts = LABEL_FONTS.includes(b.font) ? LABEL_FONTS : [b.font, ...LABEL_FONTS];
  return (
    <details className="text-box-editor" open data-testid="text-box" data-overlay={o.id}>
      <summary>{b.anchor ? 'Callout' : 'Text'}: {heading || '(empty)'}</summary>
      <label>Text<Help>Write {'{date}'} for the date shown, and a statistic's name between curly brackets (such as {'{GDP}'}, from the map's Statistics) for its value then; or choose one under Insert.</Help><textarea ref={area} rows={3} value={text} onChange={(e) => type(e.target.value)} data-testid="text-box-text" data-keep="" /></label>
      <label className="insert-row">Insert<select value="" onChange={(e) => { if (e.target.value) insert(e.target.value); }} data-testid="text-box-insert">
        <option value="">Choose…</option>
        <option value="date">The date</option>
        {statNames.map((n) => <option key={n} value={n}>{n}</option>)}
      </select></label>
      <div className="two">
        <label>Font<select value={b.font} onChange={(e) => set({}, { font: e.target.value })}>{fonts.map((f) => <option key={f} value={f}>{f}</option>)}</select></label>
        <label>Size<NumberField min={6} max={400} step={1} value={o.size} onCommit={(n) => set({ size: n })} testId="text-box-size" /></label>
        <label>Weight<select value={b.weight} onChange={(e) => set({}, { weight: Number(e.target.value) })}><option value={400}>Regular</option><option value={600}>Semibold</option><option value={700}>Bold</option><option value={800}>Heavy</option></select></label>
        <label>Align<select value={o.align} onChange={(e) => set({ align: e.target.value as Overlay['align'] })}><option value="left">Left</option><option value="center">Centre</option><option value="right">Right</option></select></label>
        <label>Colour<input type="color" value={o.color} onChange={(e) => set({ color: e.target.value })} data-testid="text-box-color" /></label>
        <label title="Wrap width in pixels of a 1920-wide frame; 0 wraps only at line breaks.">Wrap at<NumberField min={0} max={8000} step={10} value={b.wrap} onCommit={(n) => set({}, { wrap: n })} /></label>
      </div>
      <label className="check"><input type="checkbox" checked={b.italic} onChange={(e) => set({}, { italic: e.target.checked })} /> Italic</label>
      <label className="check"><input type="checkbox" checked={!!o.background} onChange={(e) => set({ background: e.target.checked ? rgbaOf(bg.hex, bg.a) : null })} data-testid="text-box-background" /> A box behind the text</label>
      {o.background && <div className="two">
        <label>Box colour<input type="color" value={bg.hex} onChange={(e) => set({ background: rgbaOf(e.target.value, bg.a) })} /></label>
        <label>Opacity (%)<NumberField min={0} max={100} step={5} value={Math.round(bg.a * 100)} onCommit={(n) => set({ background: rgbaOf(bg.hex, n / 100) })} /></label>
        <label>Inner spacing<NumberField min={0} max={400} step={1} value={b.padding} onCommit={(n) => set({}, { padding: n })} /></label>
        <label>Corner rounding<NumberField min={0} max={400} step={1} value={b.radius} onCommit={(n) => set({}, { radius: n })} /></label>
      </div>}
      <label className="check"><input type="checkbox" checked={!!b.outline} onChange={(e) => set({}, { outline: e.target.checked ? '#000000' : null })} /> A line around the letters</label>
      {b.outline && <div className="two">
        <label>Line colour<input type="color" value={b.outline} onChange={(e) => set({}, { outline: e.target.value })} /></label>
        <label>Line width<NumberField min={0} max={60} step={0.5} value={b.outlineWidth} onCommit={(n) => set({}, { outlineWidth: n })} /></label>
      </div>}
      <label>Shown<select value={timing.by} onChange={(e) => set({}, { timing: e.target.value === 'history' ? { by: 'history', from: toJSONValue(timeAt(shot, s.shotFrame)) as [number, number], to: null } : { by: 'shot', from: 0, to: null } })} data-testid="text-box-timing">
        <option value="shot">At times in the shot</option><option value="history">While history is between two dates</option>
      </select></label>
      {timing.by === 'shot' ? <div className="two">
        <label>From (seconds)<NumberField min={0} max={36000} step={0.1} value={timing.from} onCommit={(n) => set({}, { timing: { ...timing, from: n } })} testId="text-box-from" /></label>
        <label title="0: until the end of the shot">To (seconds)<NumberField min={0} max={36000} step={0.1} value={timing.to ?? 0} onCommit={(n) => set({}, { timing: { ...timing, to: n > 0 ? n : null } })} testId="text-box-to" /></label>
      </div> : <>
        <label>From<DateField value={fromJSONValue(timing.from)} onChange={(t) => t && set({}, { timing: { ...timing, from: toJSONValue(t) as [number, number] } })} testId="text-box-from-date" /></label>
        <label>To<DateField value={timing.to ? fromJSONValue(timing.to) : null} allowEmpty placeholder="(from then on)" onChange={(t) => set({}, { timing: { ...timing, to: t ? (toJSONValue(t) as [number, number]) : null } })} testId="text-box-to-date" /></label>
      </>}
      <div className="two">
        <label>Comes in<select value={b.enter} onChange={(e) => set({}, { enter: e.target.value as TextEnter })} data-testid="text-box-enter">
          {ANIMS_IN.map((a) => <option key={a} value={a}>{ANIM_NAMES[a]}</option>)}
        </select></label>
        <label>Goes<select value={b.exit} onChange={(e) => set({}, { exit: e.target.value as TextExit })} data-testid="text-box-exit">
          {ANIMS_OUT.map((a) => <option key={a} value={a}>{ANIM_NAMES[a]}</option>)}
        </select></label>
        <label>Taking (seconds)<NumberField min={0} max={60} step={0.1} value={b.seconds} onCommit={(n) => set({}, { seconds: n })} testId="text-box-seconds" /></label>
      </div>
      {b.anchor ? <>
        <p className="muted" data-testid="callout-place">Points to {lonLatText(b.anchor)}.</p>
        <div className="buttons">
          <button className="small" onClick={() => s.set({ pickCallout: o.id })} data-testid="callout-pick">Pick the place</button>
          <button className="small" onClick={() => set({}, { anchor: null })}>No pointer</button>
        </div>
        <label>Pointer colour<input type="color" value={b.pointer || o.color} onChange={(e) => set({}, { pointer: e.target.value })} /></label>
      </> : <div className="buttons"><button className="small" onClick={() => { set({}, { anchor: [camera.lon, camera.lat] }); s.set({ pickCallout: o.id }); }}>Point it at a place…</button></div>}
      <details className="text-box-style">
        <summary>Style{o.style ? ' (set)' : ''}</summary>
        <GraphicStyleEditor value={o.style} idPrefix="text-box"
          onChange={(st) => update({ overlays: shot.overlays.map((x) => (x.id === o.id ? { ...x, style: st } : x)) })}
          onTemplate={(tp) => update({ overlays: shot.overlays.map((x) => (x.id === o.id ? { ...x, style: tp.style, color: tp.colors.text, background: tp.colors.backgroundOpacity > 0 ? rgbaOf(tp.colors.background, tp.colors.backgroundOpacity) : null, box: { ...b, font: tp.colors.font } } : x)) })} />
      </details>
      <div className="buttons"><button className="small danger" onClick={() => update({ overlays: shot.overlays.filter((x) => x.id !== o.id) })} data-testid="text-box-delete">Delete this text</button></div>
    </details>
  );
}

/** Works out the export size estimate shortly after the settings stop changing. */
function SizeEstimate({ shot, passes, estimateKey, onEstimate }: { shot: ShotSettings; passes: string[]; estimateKey: string; onEstimate: (e: { key: string; bytes: number }) => void }) {
  const s = useStore();
  useEffect(() => {
    let stale = false;
    // (Drawing the sample frame takes a moment on a large map: it waits until the settings have
    // stopped changing and the page has nothing else to do, so it does not land in the middle of work.)
    let idle = 0;
    const run = () => {
      if (stale || (!passes.length && !isVideoFormat(shot.format)) || !s.world || !s.engine) return;
      estimateExportBytes(s.world, s.engineFor(shot.branch), shot, passes).then((bytes) => { if (!stale) onEstimate({ key: estimateKey, bytes }); }, () => undefined);
    };
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(run, { timeout: 2500 });
      else run();
    }, 700);
    return () => { stale = true; clearTimeout(timer); if (idle) window.cancelIdleCallback?.(idle); };
  }, [estimateKey]);
  return null;
}

/** What decides how a shot's video is encoded (D121). */
const videoKeyOf = (shot: ShotSettings) => JSON.stringify([shot.format, shot.width, shot.height, shot.fps, shot.videoQuality ?? 'good']);

/** Asks the browser whether it can encode the shot's video, and how (the answer in `onPlan`). */
function VideoCheck({ shot, onPlan }: { shot: ShotSettings; onPlan: (p: { key: string; error?: string; codec?: string; bitrate?: number; size?: [number, number] }) => void }) {
  const key = videoKeyOf(shot);
  useEffect(() => {
    let stale = false;
    if (!isVideoFormat(shot.format)) return;
    planVideo(shot.format, shot.width, shot.height, shot.fps, shot.videoQuality ?? 'good').then((p) => {
      if (stale) return;
      onPlan('error' in p ? { key, error: p.error } : { key, codec: p.config.codec, bitrate: p.bitrate, size: [p.width, p.height] });
    }, (e) => { if (!stale) onPlan({ key, error: (e as Error).message }); });
    return () => { stale = true; };
  }, [key]);
  return null;
}

/** The groups of a shot's settings shown (null: all of them), and whether the tab is "All". The Export page shows those of the export alone. */
const GroupsShown = createContext<{ only: string[] | null; all: boolean }>({ only: null, all: false });
const EXPORT_GROUPS = ['Output quality', 'Export'];

/** A collapsible group of settings. */
/** A group of the shot's settings; `help`: its standing explanation, behind a small ? by its name (D500). */
function Group({ title, children, open = true, help }: { title: string; children: React.ReactNode; open?: boolean; help?: React.ReactNode }) {
  const { only, all } = useContext(GroupsShown);
  if (only && !only.includes(title)) return null;
  // (present-7) In "All" only Timing and Camera open at first; (present-15) in a tab of its own, a group is open.
  const opened = all ? OPEN_IN_ALL.includes(title) : only ? true : open;
  return (
    <details className="settings-group" open={opened} data-group={title}>
      <summary>{title}{help != null && <Help label={`About ${title}`}>{help}</Help>}</summary>
      <div className="settings-body">{children}</div>
    </details>
  );
}

/**
 * A shot playing (Space, or Play): its frames moved on, its sound heard. Always there, beside the panels (D501): with
 * the shot's preview alone (\), or the Shot timeline panel closed, a shot still plays.
 */
export function ShotPlayer(): null {
  useShotOnArrival();
  const s = useLive();
  const shot = currentShot();
  const raf = useRef(0);
  useEffect(() => {
    if (!s.playing || !shot) return;
    const startWall = performance.now();
    const startFrame = s.shotFrame >= shot.frames - 1 ? 0 : s.shotFrame;
    // The audio reference track (D151), heard from the frame the shot plays from; while it sounds, its own
    // clock moves the frames, so picture and sound stay together.
    const au = shot.audio ? audioPlayer(shot.audio.asset) : null;
    let heard = false;
    if (au && shot.audio) {
      const at = shot.audio.offset + startFrame / shot.fps;
      au.volume = Math.max(0, Math.min(1, shot.audio.volume));
      if (at >= 0 && (!Number.isFinite(au.duration) || at < au.duration)) {
        au.currentTime = at;
        au.play().then(() => { heard = true; }, () => undefined);
      }
    }
    const tick = () => {
      const f = au && heard && !au.paused && shot.audio
        ? Math.floor((au.currentTime - shot.audio.offset) * shot.fps)
        : startFrame + Math.floor(((performance.now() - startWall) / 1000) * shot.fps);
      if (f >= shot.frames - 1) {
        // (present-72) Looped: again from the first frame. (present-33) Playing all: the next shot, as the film will play.
        if (store.playLoop) { au?.pause(); store.set({ shotFrame: 0, presentCamera: null, playing: false }); requestAnimationFrame(() => store.set({ playing: true })); return; }
        const w = store.world, ids = w ? shotsInOrder(w).map((r) => r.id) : [], next = store.playAll ? ids[ids.indexOf(store.shotId ?? '') + 1] : undefined;
        if (next) { au?.pause(); chooseShot(next); requestAnimationFrame(() => store.set({ playing: true })); return; }
        store.set({ shotFrame: shot.frames - 1, playing: false, playAll: false, presentCamera: null });
        return;
      }
      store.setLive({ shotFrame: Math.max(startFrame, f), presentCamera: null });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf.current); au?.pause(); };
  }, [s.playing, s.shotId]);
  return null;
}

export function ShotTimeline() {
  const s = useLive();
  const shot = currentShot();
  const none = !s.world?.all('sequence').length;
  // (present-88) With no shots at all, say so; else that none is chosen.
  if (!shot) return <div className="timeline shot-timeline"><ShotClips /><div className="muted pad">{none ? 'No shots yet: + Shot makes one.' : 'No shot chosen: choose one above.'}</div></div>;
  const t = timeAt(shot, s.shotFrame);
  // (input-30, D497) The wheel over the shot timeline steps through the chosen shot's frames (with Shift, a second at
  // a time): scrubbing a film by wheel is quick and precise. (Not over a part of it that scrolls.)
  const wheel = (e: React.WheelEvent<HTMLDivElement>) => {
    for (let el = e.target as HTMLElement | null; el && el !== e.currentTarget; el = el.parentElement) if (el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY !== 'visible') return;
    const d = e.deltaY || e.deltaX;
    if (!d) return;
    const to = Math.max(0, Math.min(shot.frames - 1, s.shotFrame + (d > 0 ? 1 : -1) * (e.shiftKey ? Math.max(1, Math.round(shot.fps)) : 1)));
    if (to !== s.shotFrame) s.setLive({ shotFrame: to, presentCamera: null, playing: false });
  };
  // (present-73) The date to the shot's own detail (its date's), not always to the minute.
  const precision: Precision = shot.overlays.find((o) => o.kind === 'date')?.datePrecision ?? 'day';
  return (
    <div className="timeline shot-timeline" onWheel={wheel}>
      <div className="shot-controls">
        <button onClick={() => s.set({ playing: !s.playing, playAll: false })} title={keyWords('Play or pause this shot (Space)')} data-testid="play">{s.playing && !s.playAll ? 'Pause' : 'Play'}</button>
        {/* (present-33) The shots one after another, as the film will play. */}
        <button onClick={() => { if (s.playing && s.playAll) { s.set({ playing: false, playAll: false }); return; } const first = s.world ? shotsInOrder(s.world)[0]?.id : null; if (first && first !== s.shotId) chooseShot(first); s.set({ playAll: true, playing: true, shotFrame: first && first !== s.shotId ? 0 : s.shotFrame }); }} title="Play every shot, one after another, from the first" data-testid="play-all">{s.playing && s.playAll ? 'Pause' : 'Play all'}</button>
        <button className="icon-only" onClick={() => s.set({ shotFrame: 0, presentCamera: null, playing: false })} title={keyWords('To the first frame (Home)')} data-testid="to-first-frame"><Icon name="to-start" /></button>
        <button className="icon-only" onClick={() => s.set({ shotFrame: shot.frames - 1, presentCamera: null, playing: false })} title={keyWords('To the last frame (End)')} data-testid="to-last-frame"><Icon name="to-end" /></button>
        {/* (present-72) Over and over, while its look is tuned. */}
        <label className="check loop-switch" title="Play this shot over and over"><input type="checkbox" checked={s.playLoop} onChange={(e) => s.set({ playLoop: e.target.checked })} data-testid="play-loop" /> Loop</label>
        <span className="frame-info" data-testid="frame-info">Frame {s.shotFrame + 1} / {shot.frames} · {(s.shotFrame / shot.fps).toFixed(2)} s · <b>{calendarOfSpace(s.world?.get('map_space', shot.spaceId)).format(t, precision)}</b></span>
      </div>
      <ShotClips />
      {shot.audio && <Waveform audio={shot.audio} seconds={shot.frames / shot.fps} at={s.shotFrame / shot.fps} />}
      <ShotKeys />
    </div>
  );
}

/**
 * The shots as clips one after another (D212), as long as they last: a click on one chooses it; on the one chosen, a
 * click or drag moves to that frame, its playhead showing where the preview is. (present-47, D527) The one playhead:
 * the frame slider lies unseen over the chosen clip. (present-10, -11, -63, -64, -75) Clips dragged into another order,
 * a right-click menu, a small picture, a double-click to rename, the number alone where the name does not fit.
 */
function ShotClips() {
  const s = useLive();
  const drag = useRef(false);
  const pictures = useShotPictures();
  const [renaming, setRenaming] = useState<string | null>(null);
  const hasHistory = s.changeTimes().some((t) => Number.isFinite(t.day));
  const [dragged, setDragged] = useState<string | null>(null);
  const w = s.world;
  if (!w) return null;
  const clips = shotsInOrder(w).map((sh) => {
    const st = settingsOf(sh);
    return { sh, st, secs: st ? st.frames / st.fps : 1 };
  });
  const total = clips.reduce((a, c) => a + c.secs, 0);
  const frameAt = (el: HTMLElement, x: number, frames: number) => { const r = el.getBoundingClientRect(); return Math.max(0, Math.min(frames - 1, Math.round(((x - r.left) / Math.max(1, r.width)) * (frames - 1)))); };
  // (present-27) "+ Shot" at the start of the clips, so the Shots list may be folded away.
  return (
    <div className="shot-clips" data-testid="shot-clips">
      {s.pageNow() === 'shots' && <button className="small clip-add" onClick={() => createShot()} title={NEW_SHOT_HINT} data-testid="new-shot">+ Shot</button>}
      {s.pageNow() === 'shots' && <button className="small clip-add" onClick={() => wholeHistoryShot()} disabled={!hasHistory} title={hasHistory ? 'One shot of the whole history, first change to last, every change animated.' : 'No history yet: draw or import some.'} data-testid="new-shot-history">+ Whole history</button>}
      {clips.map(({ sh, st, secs }, i) => {
        const on = sh.id === s.shotId;
        // (The shot chosen never narrower than a fifth of the row, so it can be scrubbed.)
        const grow = on ? Math.max(secs, total / 4) : secs;
        return (
          <div key={sh.id} className={`shot-clip ${on ? 'on' : ''} ${dragged && dragged !== sh.id ? 'drop' : ''}`} style={{ flexGrow: grow }} role="option" aria-selected={on} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) { e.preventDefault(); chooseShot(sh.id); } }} data-testid="shot-clip" data-shot={sh.id} title={on ? 'Click or drag to move through the shot; double-click to rename; right-click for more' : `Choose “${sh.name}” (drag to put it elsewhere)`}
            draggable={!on && renaming !== sh.id}
            onDragStart={(e) => { setDragged(sh.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', sh.name); }}
            onDragOver={(e) => { if (dragged && dragged !== sh.id) e.preventDefault(); }}
            onDrop={(e) => { e.preventDefault(); if (dragged) moveShotTo(dragged, sh.id); setDragged(null); }}
            onDragEnd={() => setDragged(null)}
            onContextMenu={(e) => { if (!on) chooseShot(sh.id); openMenu(e, shotMenu(sh.id), sh.name); }}
            onDoubleClick={() => setRenaming(sh.id)}
            onPointerDown={(e) => {
              if (e.button !== 0 || renaming === sh.id) return;
              if (!on || !st) { chooseShot(sh.id); return; }
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = true;
              store.setLive({ shotFrame: frameAt(e.currentTarget, e.clientX, st.frames), presentCamera: null, playing: false });
            }}
            onPointerMove={(e) => { if (drag.current && on && st) store.setLive({ shotFrame: frameAt(e.currentTarget, e.clientX, st.frames), presentCamera: null }); }}
            onPointerUp={() => { drag.current = false; }}
            onPointerCancel={() => { drag.current = false; }}>
            {pictures[sh.id] && <img className="shot-clip-pic" src={pictures[sh.id]} alt="" draggable={false} />}
            {renaming === sh.id
              ? <InlineName value={sh.name} onDone={(n) => { setRenaming(null); if (n !== null) renameShot(sh.id, n); }} />
              : <span className="shot-clip-name">{!sh.name.startsWith(`${i + 1} `) && <><span className="shot-clip-number">{i + 1}</span> </>}<span className="shot-clip-title">{sh.name}</span></span>}
            <span className="shot-clip-len">{secs < 10 ? secs.toFixed(1) : Math.round(secs)} s</span>
            {on && st && <span className="shot-clip-head" style={{ left: `${(s.shotFrame / Math.max(1, st.frames - 1)) * 100}%` }} />}
            {on && st && <input type="range" min={0} max={st.frames - 1} value={s.shotFrame} tabIndex={-1} aria-label="Frame shown" className="frame-slider" data-testid="frame-slider"
              onChange={(e) => s.setLive({ shotFrame: Number(e.target.value), presentCamera: null, playing: false })} />}
          </div>
        );
      })}
    </div>
  );
}

/** The audio reference track under the frames (D151): the part of it the shot covers, where the frame shown is. */
function Waveform({ audio, seconds, at }: { audio: ShotAudio; seconds: number; at: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [wave, setWave] = useState<{ duration: number; data: Float32Array } | null | undefined>(undefined);
  useEffect(() => { let live = true; setWave(undefined); audioPeaks(audio.asset).then((w) => { if (live) setWave(w); }); return () => { live = false; }; }, [audio.asset]);
  useEffect(() => { if (ref.current && wave) drawWaveform(ref.current, wave, audio.offset, seconds, audio.offset + at); }, [wave, audio.offset, seconds, at]);
  return (
    <div className="shot-waveform" data-testid="shot-waveform" title={`${audio.name}: from ${audio.offset.toFixed(2)} s of it at the first frame`}>
      {wave === null ? <span className="muted">The sound of "{audio.name}" could not be read here; it still goes beside the exports.</span> : <canvas ref={ref} />}
    </div>
  );
}

export { compare };
