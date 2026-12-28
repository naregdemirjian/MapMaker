// (D358) View → Prepare the Earth's heights: downloaded ahead, so the terrain is sharp at once and offline. The whole
// Earth for wide views (about 1 GB; our own coarser zooms are made from it, truer than the tiles' own), or the area in view down to views of a chosen width, its size shown first. The job runs in the local
// data service: the map can be used meanwhile, and the dialog closed.
import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store.ts';
import { DialogFrame } from '../shell/DialogFrame.tsx';
import { shownMapView } from './MapView.tsx';
import { viewBounds } from '../../render-engine/camera.ts';
import { SOFTEST } from '../../terrain/detail.ts';
import { prepared, refreshPrepared, onPrepared, startPreparing, stopPreparing, estimatePreparing, type PrepareStatus, type ZoomEstimate } from '../../terrain/prepared.ts';
import { HelpNote } from './Help.tsx';
import { store } from '../store.ts';
import { startJob, type JobHandle } from '../jobs.ts';
import { JobBar } from './Jobs.tsx';
import type { PrepareJob } from '../../terrain/prepared.ts';

/** The most one area may take, and what is kept free on the disk besides. */
const MOST_BYTES = 20e9, SPARE_BYTES = 1e9;
/** A zoom-7 tile's mean size over the whole Earth, and our own overview made from them (D358's run). */
const PIECE = 42200, OVERVIEW = 0.3e9;
/** (D2001) The same of the far north's and south's land, which has a source of its own (EDGE_MEAN_BYTES). */
const EDGE_PIECE = 44800;
/** Metres a pixel of a zoom-0 tile covers at the equator. */
const Z0 = (2 * Math.PI * 6378137) / 256;

export const sizeText = (b: number) => (b >= 1e9 ? `${(b / 1e9).toFixed(b >= 1e10 ? 0 : 1)} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`);
/** A number of kilometres to two figures. */
const kmText = (km: number) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(km)) - 1); return `${(Math.round(km / p) * p).toLocaleString()} km`; };

/**
 * (D502, longwork-17) How the last preparing ended, in words: when nothing came, said plainly ("Nothing was
 * downloaded"), not "Done, but…".
 */
export function heightsEndWords(job: PrepareJob): { text: string; ok: boolean } {
  const got = job.bytes > 0 ? `${sizeText(job.bytes)} downloaded` : 'nothing new downloaded';
  if (job.stopped) return { text: `Stopped (${got}, kept).`, ok: true };
  if (job.failed > 0 && job.bytes === 0) return { text: `Nothing was downloaded: ${job.failed >= job.total ? `none of the ${job.total.toLocaleString()} parts could be downloaded` : `${job.failed.toLocaleString()} of the ${job.total.toLocaleString()} parts could not be downloaded`} (no internet?). The heights are not ready for use offline.`, ok: false };
  if (job.failed > 0) return { text: `Not all here: ${job.failed.toLocaleString()} of ${job.total.toLocaleString()} parts could not be downloaded (no internet?), ${got}.`, ok: false };
  return { text: `Done: all ${job.total.toLocaleString()} parts downloaded (${got}).`, ok: true };
}

/** The request that started a preparing, to start it again ("Try again"). */
const againOf = (j: PrepareJob): Parameters<typeof startPreparing>[0] => (j.kind === 'world' ? { kind: 'world' } : { kind: 'area', area: j.area!, zmax: j.zmax! });

/**
 * (D502, longwork-1) The Earth's heights being prepared (in the local data service) as one of the long jobs: in the
 * status bar while it runs (a click opens View › Prepare the Earth's heights), its end left there when it ends
 * elsewhere. Started once, from main.tsx.
 */
export function watchHeights(): void {
  let handle: JobHandle | null = null, started = 0, first = true;
  const update = () => {
    const st = prepared();
    if (!st) return;
    const j = st.job ?? null;
    // (One that was over before the app started is no news; one started and over between two looks is.)
    if (first) { first = false; if (j && j.phase === 'over') started = j.started; }
    if (j && j.phase === 'over' && !handle && j.started > started) {
      handle = startJob({ kind: 'heights', key: 'heights', name: j.kind === 'world' ? 'The Earth’s heights' : 'Heights of an area', share: 1, projectId: null, ownWindow: false, open: () => store.set({ dialog: 'prepare-heights' }), here: () => store.dialog === 'prepare-heights' });
      started = j.started;
    }
    if (j && j.phase !== 'over') {
      if (!handle || started !== j.started) {
        handle?.gone();
        started = j.started;
        handle = startJob({
          kind: 'heights', key: 'heights', name: j.kind === 'world' ? 'The Earth’s heights' : 'Heights of an area', share: 0, projectId: null, ownWindow: false,
          stop: () => void stopPreparing(), open: () => store.set({ dialog: 'prepare-heights' }), here: () => store.dialog === 'prepare-heights',
        });
      }
      handle.update(j.phase === 'overview'
        ? { share: j.made / Math.max(1, j.toMake), step: 'Making the overview' }
        : { share: j.done / Math.max(1, j.total), step: `${j.done.toLocaleString()} of ${j.total.toLocaleString()} parts (${sizeText(j.bytes)})` });
    } else if (handle && j && j.started === started) {
      const h = handle, end = heightsEndWords(j);
      handle = null;
      if (j.stopped) h.stopped(`Heights: ${end.text}`);
      else if (end.ok) h.done(`Heights: ${end.text}`);
      else h.failed(`Heights: ${end.text}`, { label: 'Try again', run: () => { store.set({ dialog: 'prepare-heights' }); void startPreparing(againOf(j)); } });
    }
  };
  onPrepared(update);
  update();
}

export function PrepareHeightsDialog() {
  const s = useStore();
  const close = () => s.set({ dialog: null });
  const [st, setSt] = useState<PrepareStatus | null>(prepared());
  const [error, setError] = useState('');
  useEffect(() => { void refreshPrepared(); return onPrepared(() => setSt(prepared())); }, []);
  // The area in view (with a tenth more around it), and the map's width in the screen's pixels.
  const shown = shownMapView();
  const view = shown && !shown.preview ? shown.view : null;
  const area = useMemo(() => {
    const b = view ? viewBounds(view, 0.1) : null;
    // (The tiles reach 85° north and south, D2001: what lies beyond ships with the app; a view of more than the whole round of the planet is the whole round.)
    return b && { ...(b.east - b.west >= 360 ? { west: -180, east: 180 } : { west: b.west, east: b.east }), south: Math.max(-90, b.south), north: Math.min(90, b.north) };
  }, [view]);
  const areaKey = area ? [area.west, area.south, area.east, area.north].map((v) => v.toFixed(3)).join(',') : '';
  const [est, setEst] = useState<{ zooms: ZoomEstimate[]; free: number | null } | null>(null);
  const [zmax, setZmax] = useState<number | null>(null);
  useEffect(() => {
    if (!area) return;
    let gone = false;
    setEst(null);
    estimatePreparing(area).then((e) => { if (!gone) setEst(e); }, (e) => { if (!gone) setError((e as Error).message); });
    return () => { gone = true; };
  }, [areaKey]);
  const job = st?.job ?? null, running = !!job && job.phase !== 'over';
  const free = est?.free ?? st?.free ?? null;
  const mid = area ? (area.south + area.north) / 2 : 0, cos = Math.max(0.05, Math.cos((mid * Math.PI) / 180));
  const widthPx = (view?.width ?? 1600) * (window.devicePixelRatio || 1);
  /** The closest view, of the map's width, a zoom's heights are as sharp as the screen for. */
  const closest = (z: number) => kmText(((Z0 * cos) / 2 ** z / SOFTEST) * widthPx / 1000);
  // Each choice: every zoom from 7 to this one.
  const options = (est?.zooms ?? []).map((e, i, all) => {
    const upTo = all.slice(0, i + 1), bytes = upTo.reduce((n, z) => n + z.bytes, 0), tiles = upTo.reduce((n, z) => n + z.tiles, 0), kept = upTo.reduce((n, z) => n + z.kept, 0);
    const why = bytes > MOST_BYTES ? 'too large: zoom in' : free !== null && bytes > free - SPARE_BYTES ? 'not enough free space' : '';
    return { z: e.z, bytes, tiles, kept, why };
  });
  const chosen = zmax ?? [...options].reverse().find((o) => !o.why && o.bytes <= 1.5e9)?.z ?? options.find((o) => !o.why)?.z ?? null;
  const pick = options.find((o) => o.z === chosen) ?? null;
  const areaSize = area ? `${kmText((area.east - area.west) * 111.32 * cos)} × ${kmText((area.north - area.south) * 111.32)}` : '';
  const start = (req: Parameters<typeof startPreparing>[0]) => { setError(''); startPreparing(req).catch((e) => setError((e as Error).message)); };
  const worldLeft = st ? st.total - st.kept : 0;
  // (D2001) The far north's and south's land, not yet here where the whole Earth was prepared before it had a source of its own.
  const edgesLeft = st?.edges ? st.edges.total - st.edges.kept : 0;
  // (dialogs-62) The view takes in the whole round of the Earth (or nearly): no area to choose in it.
  const wholeInView = !!area && area.east - area.west >= 300;
  // (longwork-17, -18) How the last one ended, under the button that started it, with "Try again" when pieces failed.
  const lastLine = (kind: 'world' | 'area') => {
    if (running || !job || job.kind !== kind) return null;
    const end = heightsEndWords(job);
    return <p className={end.ok ? 'muted' : 'warn-text'} data-testid="prepare-last">{end.text}{!end.ok && <> <button className="small" onClick={() => start(againOf(job))} data-testid="prepare-again">Try again</button></>}</p>;
  };
  return (
    <DialogFrame title="Prepare the Earth's heights" testId="prepare-dialog" onClose={close} beside>
      <HelpNote id="prepare-heights"><p className="muted">Download the heights ahead, so the terrain is sharp at once and also works offline. They come from a free public collection of the Earth's heights and are kept on this computer. You can go on working meanwhile, and close this window.</p></HelpNote>
      {running && job && (
        <section data-testid="prepare-running">
          <h3>{job.kind === 'world' ? 'Preparing the whole Earth' : 'Preparing the area'}</h3>
          <JobBar share={job.phase === 'overview' ? job.made / Math.max(1, job.toMake) : job.done / Math.max(1, job.total)}
            words={job.phase === 'overview' ? `Making the overview… ${Math.floor((100 * job.made) / Math.max(1, job.toMake))}%` : `${job.done.toLocaleString()} of ${job.total.toLocaleString()} downloads (${sizeText(job.bytes)})`}
            onStop={() => void stopPreparing()} stopTitle="Stop (what is in is kept)" stopTestId="prepare-stop" />
          {job.failed > 0 && <p className="muted">{job.failed.toLocaleString()} could not be downloaded so far (no internet?).</p>}
        </section>
      )}
      {!(running && job?.kind === 'world') && <section>
        <h3>The whole Earth, for wide views</h3>
        {st?.overview
          ? <>
            <p data-testid="prepare-world-ready">Ready: every view wider than about {closest(7)} is drawn at once, also offline.</p>
            {edgesLeft > 0 && <>
              <p data-testid="prepare-edges-size" title={`${edgesLeft.toLocaleString()} pieces`}>The far north and south have truer land now: about {sizeText(edgesLeft * EDGE_PIECE)} to download.</p>
              <div className="modal-actions prepare-part"><button disabled={running} onClick={() => start({ kind: 'world' })} data-testid="prepare-edges">Download it</button></div>
            </>}
          </>
          : <>
            {/* (dialogs-86) The count of pieces in the hover only. */}
            <p data-testid="prepare-world-size" title={`${(st?.total ?? 16384).toLocaleString()} pieces${st && st.kept ? `, ${st.kept.toLocaleString()} already here` : ''}`}>About {sizeText(Math.max(0, worldLeft) * PIECE + edgesLeft * EDGE_PIECE + OVERVIEW)} to download{st && st.kept ? ', part of it already here' : ''}. Then every view wider than about {closest(7)} is drawn at once, also offline.</p>
            <div className="modal-actions prepare-part"><button className="primary" disabled={running || !st} onClick={() => start({ kind: 'world' })} data-testid="prepare-world">Prepare the whole Earth</button></div>
          </>}
        {lastLine('world')}
      </section>}
      {/* (dialogs-62) With the whole Earth in view "this area" is the whole Earth again: said how to choose one instead. */}
      {wholeInView ? <section data-testid="prepare-zoom-in"><h3>An area in full detail</h3><p className="muted">Zoom in on your area to prepare it in full detail.</p></section> : <section>
        <h3>This area in full detail</h3>
        {!area ? <p className="muted">Show the area on the map first.</p> : (
          <>
            {/* (D530, mapstudio-75) The map stays free beside this window: the area is what is in view, outlined there. */}
            <p data-testid="prepare-area-words">The area outlined on the map, about {areaSize}: move or zoom the map to choose another.</p>
            {!est ? <p className="muted">Working out the size…</p> : (
              <label className="range-row">Sharp down to views this wide
                <select value={chosen ?? ''} onChange={(e) => setZmax(Number(e.target.value))} data-testid="prepare-zoom">
                  {options.map((o) => (
                    <option key={o.z} value={o.z} disabled={!!o.why} title={`${o.tiles.toLocaleString()} pieces`}>
                      {closest(o.z)}: {o.bytes > 0 ? `about ${sizeText(o.bytes)}` : 'all here already'}{o.why ? ` (${o.why})` : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {pick && <p className="muted" data-testid="prepare-area-size" title={`${pick.tiles.toLocaleString()} pieces${pick.kept ? `, ${pick.kept.toLocaleString()} already here` : ''}`}>About {sizeText(pick.bytes)} to download{pick.kept ? ', part of it already here' : ''}.{free !== null && <> Free on this computer: <span className="nowrap">{sizeText(free)}.</span></>}</p>}
            {/* (dialogs-58, dialogs-62) Blue only for the likely step: the whole Earth first; once it is here, an area. */}
            <div className="modal-actions prepare-part"><button className={st?.overview ? 'primary' : ''} disabled={running || !pick || !!pick.why || pick.bytes === 0} onClick={() => area && pick && start({ kind: 'area', area, zmax: pick.z })} data-testid="prepare-area">Prepare this area</button></div>
            {lastLine('area')}
          </>
        )}
      </section>}
      {error && <p className="error" data-testid="prepare-error">{error}</p>}
      <div className="modal-actions close-only"><button onClick={close}>Close</button></div>
    </DialogFrame>
  );
}
