// Send to… (D380 step 3, D384): a flat map for Photoshop, Illustrator or Inkscape, or After Effects, by the same
// layer groups and names as the Layers panel; written into a folder of the project's exports.
import { useState } from 'react';
import { DialogFrame } from '../shell/DialogFrame.tsx';
import { useStore } from '../store.ts';
import { Api } from '../api.ts';
import { flatOf } from '../../domain/flat.ts';
import { SEND_TARGETS, SEND_SIZES, sendLayers, sendSize, sendFiles, type SendTarget } from '../../presentation/flat-send.ts';

export function FlatSendDialog() {
  const s = useStore();
  const sp = s.world?.get('map_space', s.spaceId), f = flatOf(sp);
  const [target, setTarget] = useState<SendTarget>('photoshop');
  const [across, setAcross] = useState<number>(4000);
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<{ dir: string; target: SendTarget; files: string[] } | null>(null);
  const close = () => s.set({ dialog: null });
  if (!sp || !f || !s.world) return null;
  const [w, h] = sendSize(f, across);
  const layers = sendLayers(s.world, s.spaceId);
  const groups = [...new Set(layers.map((l) => l.group))].reverse();
  const t = SEND_TARGETS.find((x) => x.id === target)!;
  const go = async () => {
    setBusy('Starting…'); setDone(null);
    try {
      const files = await sendFiles({ world: s.world!, engine: s.engine!, spaceId: s.spaceId, time: s.time, width: w, height: h }, target, (i, n) => setBusy(`Drawing the layers: ${i} of ${n}…`));
      setBusy('Writing the files…');
      const { job, dir } = await Api.startSend(s.projectId!, sp.name);
      for (const file of files) await Api.sendFile(s.projectId!, job, file.name, file.bytes);
      await Api.endSend(s.projectId!, job);
      setDone({ dir, target, files: files.map((x) => x.name) });
    } catch (e) {
      s.toast(`Could not send the map: ${(e as Error).message}`, 'error');
    } finally { setBusy(null); }
  };
  return (
    <DialogFrame title="Send to…" testId="flat-send-dialog" onClose={close} wide>
      <div className="flat-send">
        <div className="send-targets" role="radiogroup">
          {SEND_TARGETS.map((x) => (
            <label key={x.id} className={`send-target ${target === x.id ? 'on' : ''}`} data-testid={`send-${x.id}`}>
              <input type="radio" name="send-target" checked={target === x.id} onChange={() => { setTarget(x.id); setDone(null); }} />
              <b>{x.name}</b><span className="muted">{x.what}</span><span className="muted small">Also: {x.apps}</span>
            </label>
          ))}
        </div>
        <label className="inline">Size
          <select value={across} onChange={(e) => setAcross(Number(e.target.value))} data-testid="send-size">
            {SEND_SIZES.map((n) => { const [a, b] = sendSize(f, n); return <option key={n} value={n}>{a.toLocaleString()} × {b.toLocaleString()} pixels</option>; })}
          </select>
        </label>
        <span className="muted"> {(f.width / w).toLocaleString(undefined, { maximumFractionDigits: 2 })} m a pixel</span>
        <p className="muted" data-testid="send-layers">{layers.length} layers in {groups.length} groups, the same as in Layers: {groups.join(', ')}. Hidden layers go too, hidden. A where-file goes beside, saying which metres each pixel shows.</p>
        {busy && <p data-testid="send-busy">{busy}</p>}
        {done && <div className="send-done" data-testid="send-done">
          <p><b>Sent.</b> {done.files.length} files in <code>{done.dir}</code></p>
          <p>{SEND_TARGETS.find((x) => x.id === done.target)!.open}</p>
          <button onClick={() => void Api.showFolder(s.projectId!, 'exports', done.dir)}>Show in folder</button>
        </div>}
        <div className="modal-actions">
          <button onClick={close}>Close</button>
          <button className="primary" disabled={!!busy} onClick={() => void go()} data-testid="send-go">Send to {t.name}</button>
        </div>
      </div>
    </DialogFrame>
  );
}
