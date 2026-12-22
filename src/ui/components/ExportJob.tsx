// (D502) A shot's export (the Export page's and a star map's Shots) as a long job: it runs on when another page, shot or
// map is chosen, and shows in the status bar. Its own place in the shot's panel shows it only with its own shot,
// named (longwork-6), in frames of the shot (longwork-11), with the time left (longwork-3), one Stop that asks past a
// minute (longwork-9, -10); stopped, its half-made folder is taken away (longwork-5); failed, the panel says so with
// "Try again" (longwork-4); done, "Show in folder" opens the export's own folder (longwork-12) and a video has
// "Open it" (longwork-16). Before it starts, the time it takes here, once one has been timed (longwork-31).
import { useEffect, useRef } from 'react';
import { store, useStore } from '../store.ts';
import { Api } from '../api.ts';
import { startJob, jobFor, endOf, forgetEnd, guessSeconds, learnPace, timeWords, useJobs } from '../jobs.ts';
import { JobLine } from './Jobs.tsx';
import type { ExportResult } from '../../presentation/export-driver.ts';
import { Icon } from './Icon.tsx';

/** (D570, present-41) The key of the export of several shots at once (one at a time on this computer). */
export const SEVERAL = 'several-shots';

export interface ShotExportRun {
  onProgress: (done: number, total: number) => void;
  isCancelled: () => boolean;
  onStarted: (job: { jobId: string; dir: string }) => void;
}

/** The size of an export for its pace: frames × layers × million pixels. */
export const exportUnits = (frames: number, layers: number, width: number, height: number): number => frames * Math.max(1, layers) * ((width * height) / 1e6);

/** Starts a shot's export as a long job. `run` is the export itself, given its progress, its Stop and its folder. */
export function startShotExport(o: {
  shotId: string; shotName: string; preview: boolean; frames: number; units: number;
  open: () => void; here: () => boolean;
  run: (r: ShotExportRun) => Promise<ExportResult>;
}): void {
  if (jobFor('film', o.shotId)) return;
  const projectId = store.projectId;
  let cancelled = false, folder: { jobId: string; dir: string } | null = null;
  const name = `${o.preview ? 'Preview of' : 'Film'} “${o.shotName}”`;
  const job = startJob({
    kind: 'film', key: o.shotId, name, share: 0, step: 'Getting ready', guess: guessSeconds('film', o.units), projectId,
    stop: () => { cancelled = true; }, losesWork: true, open: o.open, here: o.here,
  });
  const again = () => { o.open(); startShotExport(o); };
  const t0 = performance.now();
  o.run({
    // (longwork-11) In frames of the shot, not frames times layers.
    onProgress: (done, total) => {
      const per = Math.max(1, Math.round(total / Math.max(1, o.frames)));
      job.update({ share: done / Math.max(1, total), step: `Frame ${Math.min(o.frames, Math.floor(done / per)).toLocaleString('en')} of ${o.frames.toLocaleString('en')}` });
    },
    isCancelled: () => cancelled,
    onStarted: (f) => { folder = f; },
  }).then(
    (r) => {
      learnPace('film', o.units, (performance.now() - t0) / 1000);
      const dir = r.dir;
      job.done(r.file ? `${name}: video saved.` : `${name}: ${r.frames.toLocaleString('en')} frames saved.`,
        { label: 'Show in folder', run: () => { if (projectId) void Api.showFolder(projectId, 'exports', dir); } }, r);
    },
    async (e: Error) => {
      if (cancelled || e.message === 'Export cancelled.') {
        // (longwork-5) Its half-made folder taken away; if it stays, where it is is said.
        const gone = folder && projectId ? await Api.cancelExport(projectId, folder.jobId).then((x) => x.removed, () => false) : true;
        job.stopped(gone ? `${name} stopped: its unfinished folder was taken away.` : `${name} stopped: its unfinished folder is at ${folder!.dir}.`);
      } else job.failed(`${name} could not be finished: ${e.message}`, { label: 'Try again', run: again }, { error: e.message, again });
    },
  );
}

/**
 * (D570, present-41) Several shots exported one after another in one go, as one long job: each in its own folder, or
 * (`joined`) all in one film. Stopped, the shot under way has its half-made folder taken away; those done stay.
 */
export function startSeveralExport(o: {
  count: number; frames: number; units: number; joined: boolean; open: () => void; here: () => boolean;
  /** Each shot's export in turn (`i` of `count`), or the joined film's (`i` 0). */
  run: (i: number, r: ShotExportRun) => Promise<ExportResult>;
  /** Called after each shot is done (for "exported" marks). */
  each?: (i: number) => void;
}): void {
  if (jobFor('film', SEVERAL)) return;
  const projectId = store.projectId;
  let cancelled = false, folder: { jobId: string; dir: string } | null = null;
  const name = o.joined ? `${o.count} shots joined as one film` : `${o.count} shots`;
  const job = startJob({
    kind: 'film', key: SEVERAL, name, share: 0, step: 'Getting ready', guess: guessSeconds('film', o.units), projectId,
    stop: () => { cancelled = true; }, losesWork: true, open: o.open, here: o.here,
  });
  const again = () => { o.open(); startSeveralExport(o); };
  const t0 = performance.now();
  void (async () => {
    let last: ExportResult | null = null, framesDone = 0;
    const runs = o.joined ? 1 : o.count;
    for (let i = 0; i < runs; i++) {
      folder = null;
      const before = framesDone;
      last = await o.run(i, {
        onProgress: (done, total) => {
          const share = total ? done / total : 0;
          job.update({ share: o.joined ? share : (i + share) / o.count, step: o.joined ? `Frame ${Math.min(o.frames, done).toLocaleString('en')} of ${o.frames.toLocaleString('en')}` : `Shot ${i + 1} of ${o.count}` });
        },
        isCancelled: () => cancelled,
        onStarted: (f) => { folder = f; },
      });
      framesDone = before + last.frames;
      o.each?.(i);
    }
    return { ...last!, frames: framesDone, seconds: (performance.now() - t0) / 1000,
      // (Each in its own folder: the folder they are all in.)
      ...(o.joined ? {} : { dir: last!.dir.replace(/[\\/][^\\/]+$/, '') || last!.dir, file: undefined }) } as ExportResult;
  })().then(
    (r) => {
      learnPace('film', o.units, (performance.now() - t0) / 1000);
      job.done(o.joined ? `${name}: saved.` : `${name}: exported, each in its own folder.`,
        { label: 'Show in folder', run: () => { if (projectId) void Api.showFolder(projectId, 'exports', r.dir); } }, r);
    },
    async (e: Error) => {
      if (cancelled || e.message === 'Export cancelled.') {
        const gone = folder && projectId ? await Api.cancelExport(projectId, folder.jobId).then((x) => x.removed, () => false) : true;
        job.stopped(gone ? `${name} stopped: the unfinished folder was taken away.` : `${name} stopped: the unfinished folder is at ${folder!.dir}.`);
      } else job.failed(`${name} could not be finished: ${e.message}`, { label: 'Try again', run: again }, { error: e.message, again });
    },
  );
}

/**
 * The export's own place in the shot's panel: its progress with Stop while it runs (for this shot only), else its two
 * buttons and the time it takes here, then what came of the last one (saved, failed, stopped).
 */
export function ShotExportPlace({ shotId, buttons, resultText, where = 'this project\'s exports folder' }: { shotId: string; buttons: React.ReactNode; resultText: (r: ExportResult) => React.ReactNode; where?: string }) {
  useJobs();
  const s = useStore();
  const box = useRef<HTMLDivElement>(null);
  const job = jobFor('film', shotId);
  const end = endOf('film', shotId);
  const other = jobFor('film');
  const r = end?.how === 'done' ? (end.result as ExportResult) : null;
  const failed = end?.how === 'failed' ? (end.result as { error: string; again: () => void } | undefined) : null;
  // (session-1, D528) The result in view as it comes, with its buttons.
  useEffect(() => { if (r && !job) box.current?.scrollIntoView({ block: 'nearest' }); }, [r, !!job]);
  return <>
    {job ? <JobLine job={job} testId="export-progress" stopTestId="export-stop" stopTitle="Stop the export (its unfinished folder is taken away)" />
      : <>{buttons}{other && other.key !== shotId && <p className="muted" data-testid="export-elsewhere">{other.name} is being exported: <button className="link" onClick={() => other.open?.()}>show it</button>.</p>}</>}
    {r && !job && (
      <div className="ok-box" data-testid="export-result" ref={box}>{resultText(r)}<br />
        {/* (session-21, D529) Where, in words, with the file's name; the full path on hover. */}
        <span className="muted" title={r.file ?? r.dir} data-testid="export-path">Saved in {where}: <b>{(r.file ?? r.dir).split(/[\\/]/).pop()}</b></span>
        <details className="full-path"><summary>The full path</summary><span className="path" data-testid={r.file ? 'export-video-file' : undefined}>{r.file ?? r.dir}</span></details>
        <button onClick={() => void Api.showFolder(s.projectId!, 'exports', r.dir)} data-testid="export-show-folder">Show in folder</button>
        {r.file && <button onClick={() => void Api.openFile(s.projectId!, r.file!).catch((e: Error) => s.toast(e.message, 'refusal'))} data-testid="export-open">Open it</button>}
        <button className="link icon-only" onClick={() => forgetEnd('film', shotId)} title="Put this away"><Icon name="close" size={12} /></button>
      </div>
    )}
    {failed && !job && <p className="error" data-testid="export-failed">The export could not be finished: {failed.error} <button className="small" onClick={() => failed.again()} data-testid="export-again">Try again</button></p>}
    {end?.how === 'stopped' && !job && <p className="muted" data-testid="export-stopped">{end.text}</p>}
  </>;
}

/** (longwork-31) "About 4 min here", once an export has been timed on this computer. */
export function exportGuessWords(units: number): string {
  const g = guessSeconds('film', units);
  return g ? ` It takes ${timeWords(g)} here.` : '';
}
