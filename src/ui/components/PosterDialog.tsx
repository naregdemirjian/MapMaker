// (D360) File → Export a poster: the map as it is seen now, printed on a chosen paper (A4 to A0, the American sizes),
// upright or lying across, at 150 or 300 dots an inch, as a PDF of exactly the paper's size or a PNG picture; a title
// across the top and the data's credits in the corner if wanted. A small picture of the sheet first, and what the
// Earth's heights for it would take to download. The sheet is drawn in pieces (presentation/poster.ts), so any size
// works; it can be stopped (nothing is kept then).
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import { Api } from '../api.ts';
import { DialogFrame } from '../shell/DialogFrame.tsx';
import { shownMapView } from './MapView.tsx';
import { sizeText } from './PrepareHeights.tsx';
import { PAPERS, PRINT_DPI, posterPixels, sheetMm, posterPlan, drawPosterPreview, makePoster, type PosterFormat, type PosterPlan, type PosterRequest } from '../../presentation/poster.ts';
import { estimatePreparing } from '../../terrain/prepared.ts';

const mmText = (mm: number) => `${Math.round(mm).toLocaleString()} mm`;
const timeText = (s: number) => (s < 90 ? `${Math.max(1, Math.round(s))} s` : `${Math.round(s / 60)} min`);

export function PosterDialog() {
  const s = useStore();
  const [paperId, setPaperId] = useState('a2');
  const shown = shownMapView()?.view ?? null;
  const dpr = window.devicePixelRatio || 1;
  const screen: [number, number] = shown ? [Math.round(shown.width * dpr), Math.round(shown.height * dpr)] : [1600, 900];
  const [landscape, setLandscape] = useState(screen[0] >= screen[1]);
  const [dpi, setDpi] = useState<number>(300);
  const [format, setFormat] = useState<PosterFormat>('pdf');
  const [title, setTitle] = useState('');
  const [credits, setCredits] = useState(true);
  const [plan, setPlan] = useState<PosterPlan | null>(null);
  const [heights, setHeights] = useState<{ bytes: number; tiles: number; kept: number } | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ file: string; bytes: number; seconds: number; credits: string | null } | null>(null);
  const [error, setError] = useState('');
  const stop = useRef(false);
  const preview = useRef<HTMLCanvasElement>(null);
  const paper = PAPERS.find((p) => p.id === paperId) ?? PAPERS[0];
  const [w, h] = posterPixels(paper, landscape, dpi);
  const [wMm, hMm] = sheetMm(paper, landscape);
  const space = s.world?.get('map_space', s.spaceId);
  const running = !!progress;
  const close = () => { if (!running) s.set({ dialog: null }); };

  // The plan and the small picture, again whenever a choice changes (the camera and the date as they are now).
  const key = [paperId, landscape, dpi, format, title, credits, s.spaceId, JSON.stringify(s.camera), JSON.stringify(s.time), s.branch].join('|');
  useEffect(() => {
    if (!s.world || !s.engine || !space) return;
    let gone = false;
    const timer = setTimeout(async () => {
      const req: PosterRequest = { spaceId: s.spaceId, camera: s.camera, time: s.time, branch: s.branch, screen, paper, landscape, dpi, format, title, credits, name: title.trim() || space.name || 'Map' };
      try {
        const p = await posterPlan(s.world!, req);
        if (gone) return;
        setPlan(p);
        if (preview.current) await drawPosterPreview(preview.current, s.world!, s.engine!, p, 260);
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
    return () => { gone = true; clearTimeout(timer); };
  }, [key]);

  const run = async () => {
    if (!plan || !s.world || !s.engine || !s.projectId || plan.request.paper.id !== paperId) return;
    setError(''); setResult(null); stop.current = false;
    setProgress({ done: 0, total: 1 });
    try {
      const out = await makePoster({ projectId: s.projectId, world: s.world, engine: s.engine, plan, onProgress: (done, total) => setProgress({ done, total }), isCancelled: () => stop.current });
      setResult(out);
    } catch (e) {
      setError(stop.current ? 'Stopped: nothing was kept.' : (e as Error).message);
    }
    setProgress(null);
  };
  const folderOf = (file: string) => file.replace(/[\\/][^\\/]*$/, '');
  const ready = !!plan && plan.request.paper.id === paperId && plan.width === w && plan.height === h;

  return (
    <DialogFrame title="Export a poster" testId="poster-dialog" onClose={close} wide>
      <p className="muted">The map as you see it now, at the date shown, on paper of your choice. All of what you see is on the sheet; a sheet of another shape shows more around it. Drawn in pieces, so even the largest sizes work.</p>
      <div className="poster-body" style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 260 }}>
          <label className="range-row">Paper
            <select value={paperId} disabled={running} onChange={(e) => setPaperId(e.target.value)} data-testid="poster-paper">
              {PAPERS.map((p) => <option key={p.id} value={p.id}>{p.name} ({mmText(p.mm[0])} × {mmText(p.mm[1])})</option>)}
            </select>
          </label>
          <div className="range-row">Turned
            <label className="check"><input type="radio" name="poster-turn" checked={!landscape} disabled={running} onChange={() => setLandscape(false)} data-testid="poster-upright" /> Upright</label>
            <label className="check"><input type="radio" name="poster-turn" checked={landscape} disabled={running} onChange={() => setLandscape(true)} data-testid="poster-across" /> Lying across</label>
          </div>
          <label className="range-row">Sharpness
            <select value={dpi} disabled={running} onChange={(e) => setDpi(Number(e.target.value))} data-testid="poster-dpi">
              {PRINT_DPI.map((d) => <option key={d} value={d}>{d} dots an inch{d === 300 ? ' (for looking at closely)' : ' (large prints seen from further)'}</option>)}
            </select>
          </label>
          <label className="range-row">File
            <select value={format} disabled={running} onChange={(e) => setFormat(e.target.value as PosterFormat)} data-testid="poster-format">
              <option value="pdf">PDF, exactly the paper's size (for printing)</option>
              <option value="png">PNG picture</option>
            </select>
          </label>
          <label className="range-row">Title
            <input value={title} disabled={running} placeholder="None" onChange={(e) => setTitle(e.target.value)} data-testid="poster-title" />
          </label>
          <label className="check"><input type="checkbox" checked={credits} disabled={running} onChange={(e) => setCredits(e.target.checked)} data-testid="poster-credits" /> The data's credits in the bottom corner</label>
          <p className="muted" data-testid="poster-size">{w.toLocaleString()} × {h.toLocaleString()} pixels ({Math.round((w * h) / 1e6).toLocaleString()} million), {mmText(wMm)} × {mmText(hMm)}.</p>
          {heights && heights.bytes > 0 && <p className="muted" data-testid="poster-heights">The Earth's heights for this sheet: about {sizeText(heights.bytes)} to download first ({heights.tiles.toLocaleString()} pieces{heights.kept ? `, ${heights.kept.toLocaleString()} already here` : ''}).</p>}
          {credits && plan?.line && !running && <p className="muted" style={{ fontSize: '0.8em' }}>Credits written: {plan.line}</p>}
        </div>
        <div style={{ width: 262, textAlign: 'center' }}>
          <canvas ref={preview} width={260} height={180} style={{ maxWidth: 260, border: '1px solid rgba(128,128,128,0.4)', opacity: ready ? 1 : 0.5 }} data-testid="poster-preview" />
        </div>
      </div>
      {progress ? (
        <div className="progress" data-testid="poster-progress"><div className="bar"><div style={{ width: `${(100 * progress.done) / Math.max(1, progress.total)}%` }} /></div>
          <span>{progress.done === 0 ? 'Starting…' : `Piece ${progress.done.toLocaleString()} of ${progress.total.toLocaleString()} drawn`}</span>
          <button onClick={() => (stop.current = true)} data-testid="poster-stop">Stop</button></div>
      ) : (
        <div className="modal-actions"><button className="primary" disabled={!ready || !s.projectId} onClick={() => void run()} data-testid="poster-export">Export poster</button></div>
      )}
      {result && (
        <div className="ok-box" data-testid="poster-result">Saved the poster ({sizeText(result.bytes)}) in {timeText(result.seconds)}.<br />
          <span className="path" data-testid="poster-file">{result.file}</span>
          {result.credits && <><br /><span className="muted">The full credits are in a text file beside it.</span></>}<br />
          <button onClick={() => void Api.showFolder(s.projectId!, 'exports', folderOf(result.file))}>Show in folder</button></div>
      )}
      {error && <p className="error" data-testid="poster-error">{error}</p>}
      <div className="modal-actions close-only"><button onClick={close} disabled={running}>Close</button></div>
    </DialogFrame>
  );
}
