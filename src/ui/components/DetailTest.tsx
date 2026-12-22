// The test of this computer for a planet's detailed map (Help menu; the Planet Studio's overhaul, step 9, D272):
// started by hand, it times the heavy calculations with the app's own workers and draws three regions of a test
// planet at four zooms, to judge the look; then the results, to copy and send.
// (D502) A long job: it runs on when this window is closed (in the status bar; a click opens it again); its bar moves
// while the test planet is made (longwork-19); the results start with the land in detail's times in the map's words,
// which the map's offer then uses (longwork-20); a failure offers Try again (longwork-21); the last results are kept
// with their date, and stay while it runs again, the run before beside the new (longwork-22).
import { useSyncExternalStore } from 'react';
import { store, useStore } from '../store.ts';
import { runDetailTest, say, type DetailTestResult } from '../detail-test.ts';
import { useEscapeCloses } from '../shell/DialogFrame.tsx';
import { HelpNote } from './Help.tsx';
import { startJob, jobFor, useJobs, type JobHandle } from '../jobs.ts';
import { JobLine } from './Jobs.tsx';
import { reliefSeconds, sayMinutes, learnTestPace } from '../planet-relief.ts';
import { defaultWorkers } from '../planet-engine.ts';
import { galaxyCardLine } from '../../space/galaxy-card-test.ts';
import { Icon } from './Icon.tsx';

/** What is kept of a run (its pictures only while the app runs). */
interface Kept { at: number; result: DetailTestResult }
const KEEP = 'mapmaker.detailTestLast';
const readKept = (): Kept | null => {
  try { const t = localStorage.getItem(KEEP); return t ? (JSON.parse(t) as Kept) : null; } catch { return null; }
};

interface TestState { state: 'ready' | 'running' | 'failed'; error: string; last: Kept | null; before: Kept | null }
let st: TestState = { state: 'ready', error: '', last: readKept(), before: null };
const listeners = new Set<() => void>();
const set = (patch: Partial<TestState>) => { st = { ...st, ...patch }; for (const f of [...listeners]) f(); };
const useTest = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => st);

/** (longwork-20) The land in detail's times on this computer, in the map's own words. */
const landWords = () => `On this computer the land in detail takes ${sayMinutes(reliefSeconds('standard', defaultWorkers()))} (Standard), ${sayMinutes(reliefSeconds('high', defaultWorkers()))} (High).`;

async function startTest(): Promise<void> {
  if (st.state === 'running') return;
  const ac = new AbortController();
  set({ state: 'running', error: '' });
  let creep = 0;
  const handle: JobHandle = startJob({
    kind: 'test', key: 'test', name: 'Test of this computer', share: 0, projectId: null, ownWindow: true,
    stop: () => ac.abort(), open: () => store.set({ dialog: 'detail-test' }), here: () => store.dialog === 'detail-test',
  });
  try {
    const quick = !!(window as unknown as { __mapmakerDetailQuick?: boolean }).__mapmakerDetailQuick;
    const r = await runDetailTest({
      signal: ac.signal, quick,
      onStep: (what, share) => {
        window.clearInterval(creep);
        handle.update({ share, step: what });
        // (longwork-19) The test planet takes about half a minute: the bar moves on meanwhile, not stuck at 2 %.
        if (share < 0.1) {
          const t0 = performance.now();
          creep = window.setInterval(() => handle.update({ share: share + (0.1 - share) * Math.min(0.95, (performance.now() - t0) / 30000) }), 500);
        }
      },
    });
    window.clearInterval(creep);
    if (!quick) learnTestPace(r.wholePlanet.seconds, r.machine.workers);
    const kept: Kept = { at: Date.now(), result: r };
    try { localStorage.setItem(KEEP, JSON.stringify({ at: kept.at, result: { ...r, pictures: [] } })); } catch { /* (kept for this visit only) */ }
    set({ state: 'ready', before: st.last, last: kept });
    handle.done('The computer test is done.', { label: 'See the results', run: () => store.set({ dialog: 'detail-test' }) });
  } catch (e) {
    window.clearInterval(creep);
    if ((e as Error).name === 'AbortError' || (e as Error).name === 'CancelledError') { set({ state: 'ready' }); handle.stopped('The computer test was stopped.'); return; }
    set({ state: 'failed', error: (e as Error).message });
    handle.failed(`The computer test stopped: ${(e as Error).message}`, { label: 'Try again', run: () => { store.set({ dialog: 'detail-test' }); void startTest(); } });
  }
}

const when = (at: number) => new Date(at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function DetailTestDialog() {
  const s = useStore();
  const t = useTest();
  useJobs();
  const job = jobFor('test', 'test');
  const close = () => s.set({ dialog: null });
  const result = t.last?.result ?? null, before = t.before?.result ?? null;
  const copy = () => { if (result) navigator.clipboard.writeText(result.text).then(() => s.toast('The results are copied.'), () => s.toast('Select the text below and copy it.', 'refusal')); };
  const regions = result ? [...new Set(result.pictures.map((p) => p.region))] : [];
  const zooms = result ? [...new Set(result.pictures.map((p) => p.zoom))] : [];
  useEscapeCloses(close);
  const row = (name: string, now: React.ReactNode, was: React.ReactNode, testId?: string) => <tr><th>{name}</th><td data-testid={testId}>{now}</td>{before && <td className="muted">{was}</td>}</tr>;
  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className={`modal detail-test${result ? ' has-result' : ''}`} role="dialog" aria-label="Test this computer for detailed planet maps" data-testid="detail-test-dialog">
        <div className="modal-head"><h2>Test this computer for detailed planet maps</h2><button className="close icon-only" onClick={close} aria-label="Close" title="Close (a test under way goes on; it is in the status bar)"><Icon name="close" /></button></div>
        <HelpNote id="detail-test"><p className="muted">
          This makes a test planet (the same on every computer), times the calculations the detailed map needs on this
          computer, using all its processor's cores, and draws three of the planet's regions at four zooms so that you
          can judge how they look. It takes a few minutes; you can close this window meanwhile. Nothing is kept but
          the results: your projects are not touched.
        </p></HelpNote>
        {t.state !== 'running' && !result && <div className="modal-actions"><button onClick={close} data-testid="detail-test-close">Close</button><button className="primary" onClick={() => void startTest()} data-testid="detail-test-start">Start the test</button></div>}
        {t.state === 'running' && (
          <div data-testid="detail-test-running">
            {job ? <JobLine job={job} testId="detail-test-progress" stopTestId="detail-test-stop" /> : <p className="muted">Starting…</p>}
            {/* (dialogs-113, D556) Closing does not end the test: said here, not only on the ×'s hover. */}
            <p className="muted small-note">Closing this window does not stop the test: it goes on in the status bar.</p>
          </div>
        )}
        {t.state === 'failed' && <p className="error" data-testid="detail-test-error">The test stopped: {t.error} <button className="small" onClick={() => void startTest()} data-testid="detail-test-again">Try again</button></p>}
        {result && (
          <>
            <p data-testid="detail-test-land"><b>{landWords()}</b></p>
            <p className="muted" data-testid="detail-test-when">{t.state === 'running' ? 'The last results, ' : 'Results of '}{when(t.last!.at)}{before ? `, beside those of ${when(t.before!.at)}` : ''}.</p>
            <table className="kv" data-testid="detail-test-results"><tbody>
              <tr><th>This computer</th><td>{result.machine.cpu || 'Processor not known'}, {result.machine.threads} threads{result.machine.memoryGb ? `, ${result.machine.memoryGb} GB` : ''}; {result.machine.workers} working at once</td>{before && <td className="muted">Before</td>}</tr>
              {row('A new planet', <>{say(result.foundation)} (its land, climate and surface)</>, before && say(before.foundation))}
              {row('A fast setting changed', say(result.fastSetting), before && say(before.fastSetting))}
              {row('Whole planet, coarsest detail', say(result.level0), before && say(before.level0))}
              {row('Whole planet at about 5 km', <>{say(result.wholePlanet.seconds)}, estimated from the tiles ({Math.round(result.wholePlanet.diskMb)} MB on disk)</>, before && say(before.wholePlanet.seconds), 'detail-test-whole')}
              {row('Close-up, about 150 m', <>{say(result.closeUp.seconds)} the first time, estimated</>, before && say(before.closeUp.seconds), 'detail-test-close')}
              {result.galaxy && row('Galaxies in 3D', galaxyCardLine(result.galaxy), before?.galaxy ? galaxyCardLine(before.galaxy) : null, 'detail-test-galaxy')}
            </tbody></table>
            {result.pictures.length > 0 && <div className="detail-test-grid" style={{ gridTemplateColumns: `repeat(${zooms.length}, 1fr)` }} data-testid="detail-test-pictures">
              {zooms.map((z) => <div key={z} className="detail-test-zoom">{z}</div>)}
              {regions.map((r) => result.pictures.filter((p) => p.region === r).map((p, i) => (
                <figure key={`${r}-${p.zoom}`}>
                  <img src={p.url} alt={`${r}, ${p.zoom}`} data-testid="detail-test-picture" />
                  <figcaption>{i === 0 ? <b>{r}</b> : null} {say(p.seconds)}</figcaption>
                </figure>
              )))}
            </div>}
                        <textarea readOnly value={result.text} rows={8} data-testid="detail-test-text" />
            <div className="modal-actions">
              <button onClick={() => void startTest()} disabled={t.state === 'running'} data-testid="detail-test-rerun">Run it again</button>
              <button className="primary" onClick={copy} data-testid="detail-test-copy">Copy the results</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** For the interface's tests: the kept results forgotten. */
export function forgetDetailTest(): void { try { localStorage.removeItem(KEEP); } catch { /* */ } set({ last: null, before: null, state: 'ready', error: '' }); }
