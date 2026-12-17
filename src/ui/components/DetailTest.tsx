// The test of this computer for a planet's detailed map (Help menu; the Planet Studio's overhaul, step 9, D272):
// started by hand, it times the heavy calculations with the app's own workers and draws three regions of a test
// planet at four zooms, to judge the look; then the results, to copy and send.
import { useRef, useState } from 'react';
import { useStore } from '../store.ts';
import { runDetailTest, say, type DetailTestResult } from '../detail-test.ts';
import { useEscapeCloses } from '../shell/DialogFrame.tsx';
import { HelpNote } from './Help.tsx';

export function DetailTestDialog() {
  const s = useStore();
  const [state, setState] = useState<'ready' | 'running' | 'done' | 'failed'>('ready');
  const [what, setWhat] = useState('');
  const [share, setShare] = useState(0);
  const [result, setResult] = useState<DetailTestResult | null>(null);
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);
  const close = () => { abort.current?.abort(); s.set({ dialog: null }); };
  const start = async () => {
    const ac = new AbortController();
    abort.current = ac;
    setState('running'); setResult(null); setError('');
    try {
      const quick = !!(window as unknown as { __mapmakerDetailQuick?: boolean }).__mapmakerDetailQuick;
      const r = await runDetailTest({ signal: ac.signal, quick, onStep: (w, f) => { setWhat(w); setShare(f); } });
      setResult(r); setState('done');
    } catch (e) {
      if ((e as Error).name === 'AbortError' || (e as Error).name === 'CancelledError') { setState('ready'); return; }
      setError((e as Error).message); setState('failed');
    }
  };
  const copy = () => { if (result) navigator.clipboard.writeText(result.text).then(() => s.toast('The results are copied.'), () => s.toast('Select the text below and copy it.', 'refusal')); };
  const regions = result ? [...new Set(result.pictures.map((p) => p.region))] : [];
  const zooms = result ? [...new Set(result.pictures.map((p) => p.zoom))] : [];
  useEscapeCloses(() => { if (state !== 'running') close(); });
  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && state !== 'running' && close()}>
      <div className="modal detail-test" role="dialog" aria-label="Test this computer for detailed planet maps" data-testid="detail-test-dialog">
        <div className="modal-head"><h2>Test this computer for detailed planet maps</h2><button className="close" onClick={close} aria-label="Close">×</button></div>
        <HelpNote id="detail-test"><p className="muted">
          This makes a test planet (the same on every computer), times the calculations the detailed map needs on this
          computer, using its background workers, and draws three of the planet's regions at four zooms so that you
          can judge how they look. It takes a few minutes. Nothing is kept: your projects are not touched.
        </p></HelpNote>
        {state === 'ready' && <div className="modal-actions"><button className="primary" onClick={start} data-testid="detail-test-start">Start the test</button></div>}
        {state === 'running' && (
          <div data-testid="detail-test-running">
            <div className="progress"><div style={{ width: `${Math.round(100 * share)}%` }} /></div>
            <p className="muted">{what}…</p>
            <div className="modal-actions"><button onClick={() => abort.current?.abort()}>Stop</button></div>
          </div>
        )}
        {state === 'failed' && <p className="error" data-testid="detail-test-error">The test stopped: {error}</p>}
        {result && (
          <>
            <table className="kv" data-testid="detail-test-results"><tbody>
              <tr><th>This computer</th><td>{result.machine.cpu || 'Processor not known'}, {result.machine.threads} threads{result.machine.memoryGb ? `, ${result.machine.memoryGb} GB` : ''}; {result.machine.workers} background workers</td></tr>
              <tr><th>A new planet</th><td>{say(result.foundation)} (its land, climate and surface)</td></tr>
              <tr><th>A fast setting changed</th><td>{say(result.fastSetting)}</td></tr>
              <tr><th>Whole planet, coarsest detail</th><td>{say(result.level0)}</td></tr>
              <tr><th>Whole planet at about 5 km</th><td data-testid="detail-test-whole">{say(result.wholePlanet.seconds)}, estimated from the tiles ({Math.round(result.wholePlanet.diskMb)} MB on disk)</td></tr>
              <tr><th>A close-up filling the screen at about 150 m</th><td data-testid="detail-test-close">{say(result.closeUp.seconds)} the first time, estimated</td></tr>
            </tbody></table>
            <div className="detail-test-grid" style={{ gridTemplateColumns: `repeat(${zooms.length}, 1fr)` }} data-testid="detail-test-pictures">
              {zooms.map((z) => <div key={z} className="detail-test-zoom">{z}</div>)}
              {regions.map((r) => result.pictures.filter((p) => p.region === r).map((p, i) => (
                <figure key={`${r}-${p.zoom}`}>
                  <img src={p.url} alt={`${r}, ${p.zoom}`} data-testid="detail-test-picture" />
                  <figcaption>{i === 0 ? <b>{r}</b> : null} {say(p.seconds)}</figcaption>
                </figure>
              )))}
            </div>
            <p className="muted">To send the results, copy them and paste them into your message.</p>
            <textarea readOnly value={result.text} rows={8} data-testid="detail-test-text" />
            <div className="modal-actions">
              <button onClick={start}>Run it again</button>
              <button className="primary" onClick={copy} data-testid="detail-test-copy">Copy the results</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
