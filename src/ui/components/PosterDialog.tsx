// (D360) File → Export a poster: the map as it is seen now, printed on a chosen paper (A4 to A0, the American sizes),
// upright or lying across, at 150 or 300 dots an inch, as a PDF of exactly the paper's size or a PNG picture. A small
// picture of the sheet first, and what the Earth's heights for it would take to download. The sheet is drawn in
// pieces (presentation/poster.ts), so any size works; it can be stopped (nothing is kept then).
// (D375) The picture alone (no title, no credits on it). Or a size in pixels, the screen's shape, from 1,000 pixels
// across to 10,000 million pixels, as a PNG or a zoomable picture (a folder any web browser opens); the ground a pixel
// shows, the file's rough size, and the time left while it is drawn.
// (D909, the Galaxy Studio's step 6a) On a galaxy map: the galaxy as seen now, drawn through the one final path (as the
// map's Render…), at a quality (Quick, Good, Best, as Render…'s), without the map's marks; its small picture the
// studio's quick picture.
// (D911, step 6d) Its Stop holds it: the pieces sent and the tiles drawn are kept while Map Maker runs, Resume carries
// on (the file stays open meanwhile), a × throws it away. "Also give the map this photograph": a copy of at most
// 12,000 px a side, gathered as it is drawn, made the map's render once the poster is saved (one step: Undo takes it back).
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import { Api } from '../api.ts';
import { DialogFrame } from '../shell/DialogFrame.tsx';
import { InOutTabs } from './InOut.tsx';
import { wayTitle } from '../in-out.ts';
import { shownMapView } from './MapView.tsx';
import { sizeText } from './PrepareHeights.tsx';
import { PAPERS, PRINT_DPI, PIXEL_SIZES, clampDpi, dpiForAcross, mostDpi, LEAST_DPI, sheetMm, posterPlan, drawPosterPreview, makePoster, requestPixels, fullPixels, widthFor, clampWidth, type PosterFormat, type PosterPlan, type PosterRequest } from '../../presentation/poster.ts';
import { posterBytesGuess } from '../../export/poster-size.ts';
import { MOST_BLEED_MM } from '../../export/bleed.ts';
import { estimatePreparing } from '../../terrain/prepared.ts';
import { Help } from './Help.tsx';
import { startJob, guessSeconds, learnPace, timeWords, stopJob, jobFor, useJobs, type JobHandle } from '../jobs.ts';
import { JobBar, JobStops } from './Jobs.tsx';
import { store } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { shownSpace } from './SpaceView.tsx';
import { sayDrawing, STANDS_MS } from './GalaxyThumb.tsx';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { appearanceOf, galaxyShapeKey } from '../../space/galaxy-look.ts';
import { lensNote } from '../../space/galaxy6-view-on.ts';
import { galaxyVolume } from '../../space/galaxy-volume.ts';
import { galaxyPosterPlan, galaxyPosterPreviewReady, drawGalaxyPosterPreview, makeGalaxyPoster, type GalaxyPosterPlan } from '../../presentation/galaxy-poster.ts';
import { RENDER_QUALITIES, RENDER_MOST, renderPace, renderUnits, galaxyRenderJob } from '../galaxy-render-job.ts';

const mmText = (mm: number) => `${Math.round(mm).toLocaleString()} mm`;
const timeText = (s: number) => (s < 90 ? `${Math.max(1, Math.round(s))} s` : s < 5400 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`);
const groundText = (m: number) => (m >= 1000 ? `${(m / 1000).toLocaleString(undefined, { maximumFractionDigits: m >= 10000 ? 0 : 1 })} km` : m >= 10 ? `${Math.round(m)} m` : `${m.toFixed(1)} m`);
/** (D375) Past this, a PNG is more than most programs open. */
const PNG_OPENS = 500e6;
/** (dialogs-21, D552) The sheet's small picture: as large as the window's free side allows. */
const PREVIEW_W = 380;

// (D527, present-42) The last choices, kept on this computer: the dialog starts from them.
const POSTER_CHOICES = 'mapmaker.posterChoices';
type PosterChoices = { paperId?: string; dpi?: number; paperFormat?: PosterFormat; byPixels?: boolean; pixelFormat?: PosterFormat; bleed?: boolean; bleedMm?: number; samples?: number; photo?: boolean };
/** (D909) Light-years in a few digits. */
const lyText = (ly: number) => `${ly >= 100 ? Math.round(ly).toLocaleString('en-GB') : ly >= 10 ? ly.toFixed(0) : ly.toFixed(1)} light-years`;
function lastPosterChoices(): PosterChoices {
  try { return JSON.parse(localStorage.getItem(POSTER_CHOICES) ?? '{}') as PosterChoices; } catch { return {}; }
}

export function PosterDialog() {
  const last = useState(lastPosterChoices)[0];
  const s = useStore();
  const space = s.world?.get('map_space', s.spaceId);
  // (D909) A galaxy map's poster: the galaxy alone, through the final path.
  const settings = space ? spaceSettingsOf(space) : null;
  const galaxy = settings?.catalogue === 'galaxy' && settings.galaxy && galaxyVolume() ? settings.galaxy : null;
  const seen = galaxy ? shownSpace() : null;
  const [samples, setSamples] = useState<number>(() => (RENDER_QUALITIES.some((q) => q.key === last.samples) ? last.samples! : 128));
  // (D911) "Also give the map this photograph" (off unless ticked; remembered).
  const [givePhoto, setGivePhoto] = useState(last.photo ?? false);
  const [paperId, setPaperId] = useState(() => (last.paperId && PAPERS.some((p) => p.id === last.paperId) ? last.paperId : 'a2'));
  const shown = shownMapView()?.view ?? null;
  const dpr = window.devicePixelRatio || 1;
  // (A galaxy map's view: the space map's frame.)
  const screen: [number, number] = seen ? [Math.round(seen.frame.w * dpr), Math.round(seen.frame.h * dpr)] : shown ? [Math.round(shown.width * dpr), Math.round(shown.height * dpr)] : [1600, 900];
  const [landscape, setLandscape] = useState(screen[0] >= screen[1]);
  const [dpiAsked, setDpi] = useState<number>(last.dpi ?? 300);
  // (D375) The sharpness typed, or the pixels across typed and the sharpness worked out from them; each shows the other.
  const [dpiText, setDpiText] = useState<string | null>(null);
  const [acrossText, setAcrossText] = useState<string | null>(null);
  const [paperFormat, setPaperFormat] = useState<PosterFormat>(last.paperFormat ?? 'pdf');
  // (D375) Or a size in pixels: the width typed (the height the screen's shape), and its file a zoomable picture or a PNG.
  const [byPixels, setByPixels] = useState(last.byPixels ?? false);
  const [pixelsAsked, setPixelsAsked] = useState(() => widthFor(1000, screen));
  const [widthText, setWidthText] = useState(String(pixelsAsked));
  const [pixelFormat, setPixelFormat] = useState<PosterFormat>(last.pixelFormat ?? 'tiles');
  // (D637) A PDF with bleed and crop marks, for a printer: the picture runs this far beyond the paper's edge, marks at its corners.
  const [bleedOn, setBleedOn] = useState(last.bleed ?? false);
  const [bleedAsked, setBleedAsked] = useState<number>(last.bleedMm ?? 3);
  const [bleedText, setBleedText] = useState<string | null>(null);
  useEffect(() => {
    try { localStorage.setItem(POSTER_CHOICES, JSON.stringify({ paperId, dpi: dpiAsked, paperFormat, byPixels, pixelFormat, bleed: bleedOn, bleedMm: bleedAsked, samples, photo: givePhoto })); } catch { /* full or closed: nothing kept */ }
  }, [paperId, dpiAsked, paperFormat, byPixels, pixelFormat, bleedOn, bleedAsked, samples, givePhoto]);
  const [plan, setPlan] = useState<PosterPlan | null>(null);
  const [gplan, setGplan] = useState<GalaxyPosterPlan | null>(null);
  const [heights, setHeights] = useState<{ bytes: number; tiles: number; kept: number } | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; started: number } | null>(null);
  const [result, setResult] = useState<{ file: string; bytes: number; seconds: number; credits: string | null; photo?: boolean } | null>(null);
  const [error, setError] = useState('');
  const stop = useRef(false);
  const jobId = useRef(0);
  // (D911) Held by its Stop, and what Resume (or throwing it away) wakes.
  const held = useRef(false);
  const goOn = useRef<(() => void) | null>(null);
  const jobs = useJobs();
  const preview = useRef<HTMLCanvasElement>(null);
  const paper = PAPERS.find((p) => p.id === paperId) ?? PAPERS[0];
  const dpi = clampDpi(dpiAsked, paper, landscape);
  const dpiShown = (d: number) => String(Math.round(d * 10) / 10);
  const pixels = byPixels ? clampWidth(pixelsAsked, screen) : null;
  const format: PosterFormat = byPixels ? pixelFormat : paperFormat;
  const bleedMm = !byPixels && format === 'pdf' && bleedOn ? Math.min(MOST_BLEED_MM, Math.max(0.5, bleedAsked)) : null;
  const [w, h] = requestPixels({ paper, landscape, dpi, pixels, screen });
  const [fw, fh] = fullPixels({ paper, landscape, dpi, pixels, screen, bleedMm, format });
  const name = space?.name || 'Map';
  const [wMm, hMm] = sheetMm(paper, landscape);
  const running = !!progress;
  // (dialogs-22, D552) The window closes while the poster is drawn: the drawing goes on in the status bar (D502).
  const close = () => s.set({ dialog: null });
  const elsewhere = !running && !!jobFor('poster');
  // (D911) This window's poster, held or under way (its own Stop, Resume, ×).
  const myJob = running ? jobs.running.find((j) => j.id === jobId.current) ?? null : null;
  const otherJob = elsewhere ? jobFor('poster') : null;

  // The plan and the small picture, again whenever a choice changes (the camera and the date as they are now).
  const key = [paperId, landscape, dpi, pixels, format, bleedMm, s.spaceId, JSON.stringify(s.camera), JSON.stringify(s.time), s.branch, galaxy ? samples : 0, JSON.stringify(galaxy?.appearance ?? null)].join('|');
  useEffect(() => {
    if (!s.world || !s.engine || !space) return;
    let gone = false, late: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(async () => {
      // (A galaxy map: the camera as its view shows it, level as the 3D view is, D215; a flat chart as a chart.)
      const camera = galaxy && seen ? seen.view.camera : s.camera;
      const req: PosterRequest = { spaceId: s.spaceId, camera, time: s.time, branch: s.branch, screen, paper, landscape, dpi, pixels, format, name, bleedMm };
      if (galaxy) {
        const gp = galaxyPosterPlan(req, galaxy, appearanceOf(galaxy.appearance), samples, !!seen?.view.chart);
        setGplan(gp);
        // (D3029) One of the new look takes a while: meanwhile the sheet says that it is being drawn (it stood empty).
        late = setTimeout(() => sayDrawing(preview.current, PREVIEW_W, Math.round((PREVIEW_W * gp.height) / gp.width), 1), STANDS_MS);
        await galaxyPosterPreviewReady(gp, PREVIEW_W);
        clearTimeout(late);
        if (preview.current && !gone) drawGalaxyPosterPreview(preview.current, gp, PREVIEW_W);
        return;
      }
      try {
        const p = await posterPlan(s.world!, req);
        if (gone) return;
        setPlan(p);
        if (preview.current) await drawPosterPreview(preview.current, s.world!, s.engine!, p, PREVIEW_W);
        // What the Earth's heights for the sheet would take to download (zooms finer than our own overview).
        setHeights(null);
        if (p.heightsZoom !== null && p.heightsZoom >= 7 && p.bounds) {
          const b = p.bounds, area = { ...(b.east - b.west >= 360 ? { west: -180, east: 180 } : { west: Math.max(-180, b.west), east: Math.min(180, b.east) }), south: Math.max(-85, b.south), north: Math.min(85, b.north) };
          const est = await estimatePreparing(area, p.heightsZoom).catch(() => null);
          const z = est?.zooms.find((e) => e.z === p.heightsZoom);
          if (!gone && z) setHeights({ bytes: z.bytes, tiles: z.tiles, kept: z.kept });
        }
      } catch (e) { if (!gone) setError((e as Error).message); }
    }, 250);
    return () => { gone = true; clearTimeout(timer); clearTimeout(late); };
  }, [key]);

  const run = async () => {
    if (galaxy) return runGalaxy();
    if (!plan || !s.world || !s.engine || !s.projectId || plan.request.paper.id !== paperId) return;
    setError(''); setResult(null); stop.current = false;
    const started = performance.now();
    setProgress({ done: 0, total: 1, started });
    // (D502) A long job: in the status bar; its Stop asks past a minute (longwork-9).
    const units = (w * h) / 1e6;
    const handle: JobHandle = startJob({
      kind: 'poster', key: 'poster', name: `Poster of ${name}`, share: 0, guess: guessSeconds('poster', units), projectId: s.projectId,
      stop: () => { stop.current = true; }, losesWork: true, open: () => s.set({ dialog: 'poster' }), here: () => s.dialog === 'poster',
    });
    jobId.current = handle.id;
    try {
      const out = await makePoster({ projectId: s.projectId, world: s.world, engine: s.engine, plan, onProgress: (done, total) => { setProgress({ done, total, started }); handle.update({ share: done / Math.max(1, total) }); }, isCancelled: () => stop.current });
      setResult(out);
      learnPace('poster', units, (performance.now() - started) / 1000);
      const projectId = s.projectId, file = out.file;
      handle.done('Poster saved.', { label: 'Show in folder', run: () => void Api.showFolder(projectId, 'exports', file.replace(/[\\/][^\\/]*$/, '')) });
      // (longwork-13) The saved box in view, also at a laptop's size.
      setTimeout(() => document.querySelector('[data-testid=poster-result]')?.scrollIntoView({ block: 'nearest' }), 50);
    } catch (e) {
      setError(stop.current ? 'Stopped: nothing was kept.' : (e as Error).message);
      if (stop.current) handle.stopped('The poster was stopped: nothing was kept.'); else handle.failed(`The poster could not be made: ${(e as Error).message}`);
    }
    setProgress(null);
  };
  // (D909) A galaxy map's poster, through the final path; its pace a render's (both are drawn alike).
  const runGalaxy = async () => {
    if (!gplan || !s.projectId || !ready) return;
    setError(''); setResult(null); stop.current = false;
    const started = performance.now();
    setProgress({ done: 0, total: 1, started });
    const units = renderUnits(gplan.galaxy, fw, fh, gplan.samples);
    held.current = false; goOn.current = null;
    // (D911) Stop holds it (nothing lost, nothing asked); Resume carries on; thrown away, the unfinished file goes.
    const hold = {
      pause: () => { if (held.current) return; held.current = true; handle.update({ paused: true, step: 'Stopped: Resume carries on' }); },
      resume: () => { if (!held.current) return; held.current = false; handle.update({ paused: false, step: 'Drawing' }); goOn.current?.(); },
    };
    const handle: JobHandle = startJob({
      kind: 'poster', key: 'poster', name: `Poster of ${name}`, share: 0, step: 'Getting the galaxy ready', guess: guessSeconds(renderPace(gplan.galaxy), units), projectId: s.projectId,
      stop: () => { stop.current = true; goOn.current?.(); }, losesWork: true, hold, open: () => s.set({ dialog: 'poster' }), here: () => s.dialog === 'poster',
    });
    jobId.current = handle.id;
    const photo = givePhoto && !gplan.chart, spaceId = s.spaceId, projectId = s.projectId, plan = gplan;
    try {
      const out = await makeGalaxyPoster({
        projectId, plan, onProgress: (done, total) => { setProgress({ done, total, started }); if (!held.current) handle.update({ share: done / Math.max(1, total), step: 'Drawing' }); }, isCancelled: () => stop.current,
        onReady: (share) => { if (!held.current) handle.update({ step: `Getting the galaxy ready: ${Math.round(100 * share)} %` }); },
        isHeld: () => held.current, whenGoOn: () => new Promise<void>((r) => { goOn.current = r; }), photoMost: photo ? RENDER_MOST : undefined,
      });
      // (D911) The map's photograph: its copy kept with the project and made the map's render (one step of Undo).
      let gave = false;
      if (out.photo) {
        handle.update({ step: 'Giving the map its photograph' });
        const c = out.photo.canvas, exposure = out.photo.exposure, blob = await c.convertToBlob({ type: 'image/png' });
        const up = await Api.uploadAsset(projectId, new File([blob], 'galaxy-photograph.png', { type: 'image/png' }));
        if (store.projectId === projectId && store.world?.get('map_space', spaceId)) {
          const cam = plan.camera;
          store.execute((wd) => cmd.setGalaxyRender(wd, spaceId, {
            file: up.file, width: c.width, height: c.height,
            camera: { lon: cam.lon, lat: cam.lat, zoom: cam.zoom, rotation: 0, ...(cam.target ? { target: [cam.target[0], cam.target[1], cam.target[2]] as [number, number, number] } : {}) },
            shape: galaxyShapeKey(plan.galaxy), appearance: plan.look, exposure, samples: plan.samples, ...lensNote(plan.galaxy), at: new Date().toISOString(),
          }));
          store.setGalaxyMode(spaceId, 'picture', true);
          gave = true;
        }
      }
      setResult({ ...out, photo: gave });
      learnPace(renderPace(gplan.galaxy), units, out.seconds);
      const file = out.file;
      handle.done(gave ? 'Poster saved; the map shows it as its photograph.' : 'Poster saved.', { label: 'Show in folder', run: () => void Api.showFolder(projectId, 'exports', folderOf(file)) });
      setTimeout(() => document.querySelector('[data-testid=poster-result]')?.scrollIntoView({ block: 'nearest' }), 50);
    } catch (e) {
      setError(stop.current ? 'Stopped: nothing was kept.' : (e as Error).message);
      if (stop.current) handle.stopped('The poster was thrown away: nothing was kept.'); else handle.failed(`The poster could not be made: ${(e as Error).message}`);
    }
    held.current = false; goOn.current = null;
    setProgress(null);
  };
  const folderOf = (file: string) => file.replace(/[\\/][^\\/]*$/, '');
  const ready = galaxy ? !!gplan && gplan.width === fw && gplan.height === fh && gplan.request.format === format && gplan.samples === samples
    : !!plan && plan.request.paper.id === paperId && plan.width === fw && plan.height === fh && plan.request.format === format;
  // (D909) One final picture at a time: a render under way is done first.
  const renderElsewhere = !!galaxy && !running && !!galaxyRenderJob();
  const typeWidth = (text: string) => { setWidthText(text); const n = Number(text.replace(/[^\d]/g, '')); if (n > 0) setPixelsAsked(n); };
  const chooseMp = (mp: number) => { const wd = widthFor(mp, screen); setPixelsAsked(wd); setWidthText(wd.toLocaleString('en')); };
  const mpNow = PIXEL_SIZES.find((mp) => widthFor(mp, screen) === pixels) ?? '';
  // Time left: the pieces still to draw at the pace so far (after a few, so the pace is known).
  const left = progress && progress.done >= 2 ? ((performance.now() - progress.started) / 1000 / progress.done) * (progress.total - progress.done) : null;

  return (
    // (dialogs-20, D552) At the side, the map left clear: it can be moved and zoomed with the window open, and the
    // sheet's picture follows it.
    <DialogFrame title={wayTitle('export', 'Export a poster')} label="Export a poster" testId="poster-dialog" onClose={close} wide side className="poster-dialog">
      <InOutTabs kind="export" on="export-poster" />
      {galaxy ? <p className="muted">The galaxy as seen now: the picture alone, without the map's marks.<Help text="Another sheet shape shows more around the view; drawn in pieces that meet without a seam, so any size works." /></p>
        : <p className="muted">The map as shown now, at this date: the picture alone.<Help text="Another sheet shape shows more around the view; drawn in pieces, so any size works." /></p>}
      <div className="poster-body" style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 260 }}>
          <div className="range-row">Size
            <label className="check"><input type="radio" name="poster-by" checked={!byPixels} disabled={running} onChange={() => setByPixels(false)} data-testid="poster-by-paper" /> A paper, to print</label>
            <label className="check"><input type="radio" name="poster-by" checked={byPixels} disabled={running} onChange={() => setByPixels(true)} data-testid="poster-by-pixels" /> Pixels, to zoom into on a screen</label>
          </div>
          {galaxy && <label className="range-row">Quality
            <select value={samples} disabled={running} onChange={(e) => setSamples(Number(e.target.value))} data-testid="poster-quality">
              {RENDER_QUALITIES.map((q) => <option key={q.key} value={q.key}>{q.label}</option>)}
            </select>
          </label>}
          {galaxy && !seen?.view.chart && <label className="check" title={`Once the poster is saved, the map shows it flat as its render (at most ${RENDER_MOST.toLocaleString('en')} pixels a side); Undo takes it back`}>
            <input type="checkbox" checked={givePhoto} disabled={running} onChange={(e) => setGivePhoto(e.target.checked)} data-testid="poster-photo" /> Also give the map this photograph
          </label>}
          {byPixels ? (<>
            <label className="range-row">Pixels
              <select value={mpNow} disabled={running} onChange={(e) => e.target.value && chooseMp(Number(e.target.value))} data-testid="poster-mp">
                {mpNow === '' && <option value="">Your own size</option>}
                {PIXEL_SIZES.map((mp) => <option key={mp} value={mp}>{mp.toLocaleString('en')} million</option>)}
              </select>
            </label>
            <label className="range-row">Across
              {/* (dialogs-131) The words beside the box, on its line, as in paper mode. */}
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><input value={widthText} disabled={running} inputMode="numeric" onChange={(e) => typeWidth(e.target.value)} onBlur={() => setWidthText(pixels === null ? '' : pixels.toLocaleString('en'))} style={{ width: 110 }} data-testid="poster-width" /> pixels; down: as the screen's shape</span>
            </label>
            <label className="range-row">File
              <select value={pixelFormat} disabled={running} onChange={(e) => setPixelFormat(e.target.value as PosterFormat)} data-testid="poster-format">
                <option value="tiles">Zoomable picture (opens in any web browser)</option>
                <option value="png">PNG picture</option>
              </select>
            </label>
          </>) : (<>
            <label className="range-row">Paper
              <select value={paperId} disabled={running} onChange={(e) => setPaperId(e.target.value)} data-testid="poster-paper">
                {PAPERS.map((p) => <option key={p.id} value={p.id}>{p.name} ({mmText(p.mm[0])} × {mmText(p.mm[1])})</option>)}
              </select>
            </label>
            <div className="range-row">Turned
              <label className="check"><input type="radio" name="poster-turn" checked={!landscape} disabled={running} onChange={() => setLandscape(false)} data-testid="poster-upright" /> Upright</label>
              <label className="check"><input type="radio" name="poster-turn" checked={landscape} disabled={running} onChange={() => setLandscape(true)} data-testid="poster-across" /> Lying across</label>
            </div>
            <div className="range-row">Print resolution
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input value={dpiText ?? dpiShown(dpi)} disabled={running} inputMode="decimal" style={{ width: 80 }} data-testid="poster-dpi"
                  onChange={(e) => { setDpiText(e.target.value); const n = Number(e.target.value.replace(',', '.')); if (n > 0) setDpi(n); }} onBlur={() => setDpiText(null)} /> dots an inch
                {PRINT_DPI.map((d) => <button key={d} type="button" disabled={running} onClick={() => { setDpi(d); setDpiText(null); }} data-testid={`poster-dpi-${d}`} style={{ width: 'auto', padding: '2px 10px' }}>{d}</button>)}
              </span>
            </div>
            <label className="range-row">Or pixels across
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><input value={acrossText ?? w.toLocaleString('en')} disabled={running} inputMode="numeric" style={{ width: 110 }} data-testid="poster-paper-width"
                onChange={(e) => { setAcrossText(e.target.value); const n = Number(e.target.value.replace(/[^\d]/g, '')); if (n > 0) setDpi(dpiForAcross(n, paper, landscape)); }} onBlur={() => setAcrossText(null)} /> pixels; down: the paper's shape</span>
            </label>
            <p className="muted" style={{ fontSize: '0.85em' }}>300 dots an inch for prints looked at closely, 150 for large ones seen from further; from {LEAST_DPI} to {Math.floor(mostDpi(paper, landscape)).toLocaleString('en')} on this paper.</p>
            <label className="range-row">File
              <select value={paperFormat} disabled={running} onChange={(e) => setPaperFormat(e.target.value as PosterFormat)} data-testid="poster-format">
                <option value="pdf">PDF, exactly the paper's size (for printing)</option>
                <option value="png">PNG picture</option>
              </select>
            </label>
            {/* (D637) For a print shop: the picture runs past the paper's edge so a cut that is a hair off shows no white; the marks show where to cut. */}
            {paperFormat === 'pdf' && <div className="range-row">Printer's marks
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <label className="check"><input type="checkbox" checked={bleedOn} disabled={running} onChange={(e) => setBleedOn(e.target.checked)} data-testid="poster-bleed" /> Bleed and crop marks</label>
                {bleedOn && <><input value={bleedText ?? String(bleedAsked)} disabled={running} inputMode="decimal" style={{ width: 52 }} data-testid="poster-bleed-mm" title="How far the picture runs past the paper's edge: 3 mm is usual"
                  onChange={(e) => { setBleedText(e.target.value); const n = Number(e.target.value.replace(',', '.')); if (n > 0) setBleedAsked(n); }} onBlur={() => setBleedText(null)} /> mm of bleed</>}
              </span>
            </div>}
            {bleedMm && <p className="muted" style={{ fontSize: '0.85em' }} data-testid="poster-bleed-note">The page is the paper with {Number(bleedMm.toFixed(1))} mm of picture beyond each edge and crop marks outside that (a little larger than {mmText(wMm)} × {mmText(hMm)}); the PDF names the trim.</p>}
          </>)}
          {/* (dialogs-59, D555) The technical numbers under Details. */}
          <details className="more-fold poster-details" data-testid="poster-details"><summary>Details: {fw.toLocaleString('en')} × {fh.toLocaleString('en')} pixels</summary>
          <p className="muted" data-testid="poster-size">{fw.toLocaleString()} × {fh.toLocaleString()} pixels ({Math.round((fw * fh) / 1e6).toLocaleString()} million){byPixels ? '' : `, ${mmText(wMm)} × ${mmText(hMm)} at ${Number(dpiShown(dpi)).toLocaleString()} dots an inch`}.</p>
          {!galaxy && plan?.metresPerPixel && ready && <p className="muted" data-testid="poster-ground">A pixel shows about {groundText(plan.metresPerPixel)} of ground (at the middle).</p>}
          {galaxy && gplan && ready && <p className="muted" data-testid="poster-ground">A pixel spans about {lyText(gplan.lyPerPixel)} at the middle.</p>}
          <p className="muted" data-testid="poster-bytes">The {format === 'tiles' ? 'folder' : 'file'}: up to about {sizeText(posterBytesGuess(fw, fh, format))}.</p>
          </details>
          {format === 'png' && w * h > PNG_OPENS && <p className="muted" data-testid="poster-png-note">Too large for most programs: choose … instead.</p>}
          {!galaxy && heights && heights.bytes > 0 && <p className="muted" data-testid="poster-heights">The Earth's heights for this picture: about {sizeText(heights.bytes)} to download first ({heights.tiles.toLocaleString()} pieces{heights.kept ? `, ${heights.kept.toLocaleString()} already here` : ''}).</p>}
        </div>
        <div className="poster-preview-side">
          <canvas ref={preview} width={PREVIEW_W} height={Math.round(PREVIEW_W * 0.7)} style={{ maxWidth: '100%', border: '1px solid rgba(128,128,128,0.4)', opacity: ready ? 1 : 0.5 }} data-testid="poster-preview" />
          <p className="muted small-note">Move and zoom the map beside this window: the sheet shows what you see.</p>
        </div>
      </div>
      {/* (longwork-15) In the whole poster's words, not its pieces'. */}
      {progress ? (
        myJob?.hold ? <div className="poster-held-bar">
          {/* (D911) A galaxy's poster: Stop holds it; held, Resume and × (throw it away). */}
          <JobBar share={progress.done / Math.max(1, progress.total)} testId="poster-progress"
            words={myJob.paused ? `Stopped at ${Math.floor((100 * progress.done) / Math.max(1, progress.total))} %: what is drawn is kept` : progress.done === 0 ? 'Starting…' : `About ${Math.floor((100 * progress.done) / Math.max(1, progress.total))} % drawn`} />
          <JobStops j={myJob} prefix="poster" />
        </div>
        : <JobBar share={progress.done / Math.max(1, progress.total)} testId="poster-progress" stopTestId="poster-stop" onStop={() => void stopJob(jobId.current)} stopTitle="Stop (nothing is kept)"
          words={progress.done === 0 ? 'Starting…' : `About ${Math.floor((100 * progress.done) / Math.max(1, progress.total))} % drawn${left !== null ? `, about ${timeText(left)} left` : ''}`} />
      ) : (
        <div className="modal-actions">{(() => { const g = galaxy ? guessSeconds(renderPace(galaxy), renderUnits(galaxy, fw, fh, samples)) : guessSeconds('poster', (w * h) / 1e6); return g ? <span className="muted" data-testid="poster-guess">It takes {timeWords(g)} here.</span> : null; })()}<span className="spacer" /><button onClick={close} data-testid="poster-close">Close</button><button className="primary" disabled={!ready || !s.projectId || elsewhere || renderElsewhere} onClick={() => void run()} data-testid="poster-export">Export poster</button></div>
      )}
      {result && (
        <div className="ok-box" data-testid="poster-result">{/\.html$/.test(result.file) ? <>Saved the zoomable picture ({sizeText(result.bytes)}) in {timeText(result.seconds)}. Open this page in a web browser to see it:</> : <>Saved the poster ({sizeText(result.bytes)}) in {timeText(result.seconds)}.</>}<br />
          {/* (dialogs-82, D555) The path not written out: Show in folder opens the place. */}
          <span className="path" hidden data-testid="poster-file">{result.file}</span>
          {result.credits && <><br /><span className="muted">Credits file saved beside it.</span></>}
          {result.photo && <><br /><span data-testid="poster-photo-given">The map shows it now as its photograph (Undo takes it back).</span></>}<br />
          <button onClick={() => void Api.showFolder(s.projectId!, 'exports', folderOf(result.file))}>Show in folder</button>
          {/* (longwork-16) The result looked at: the poster, or the zoomable picture's page, in the computer's own program. */}
          <button onClick={() => void Api.openFile(s.projectId!, result.file).catch((e: Error) => s.toast(e.message, 'refusal'))} data-testid="poster-open">Open it</button></div>
      )}
      {error && <p className="error" data-testid="poster-error">{error}</p>}
      {/* (dialogs-19) Close sits beside Export poster; while it is drawn, the bar's Stop is there instead. */}
      {running && <p className="muted small-note" data-testid="poster-runs-on">{myJob?.paused ? 'You can close this window: the poster waits, its Resume also at the right of the status bar.' : 'You can close this window: the poster goes on being drawn, its progress at the right of the status bar.'}</p>}
      {elsewhere && (otherJob?.paused ? <div className="poster-held-bar muted small-note" data-testid="poster-held-elsewhere">A poster is stopped at {Math.floor((otherJob.share ?? 0) * 100)} %: resume it, or throw it away to make another. <JobStops j={otherJob} prefix="poster" /></div>
        : <p className="muted small-note">A poster is being drawn (see the status bar): another can be made when it is done.</p>)}
      {renderElsewhere && <p className="muted small-note" data-testid="poster-render-elsewhere">{galaxyRenderJob()?.paused ? 'A render of the galaxy is stopped (see the status bar): resume it or throw it away first.' : 'A render of the galaxy is being made (see the status bar): the poster can be made when it is done.'}</p>}
    </DialogFrame>
  );
}
