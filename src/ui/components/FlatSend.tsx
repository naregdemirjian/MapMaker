// Send to… (D380 step 3, D384): a flat map for Photoshop, Illustrator or Inkscape, or After Effects, by the same
// layer groups and names as the Layers panel; written into a folder of the project's exports.
import { useState, useRef, useEffect } from 'react';
import { DialogFrame } from '../shell/DialogFrame.tsx';
import { useStore, store } from '../store.ts';
import { Api } from '../api.ts';
import { flatOf, fieldUnit, toField } from '../../domain/flat.ts';
import { SEND_TARGETS, SEND_SIZES, sendLayers, sendSize, sendFiles, drawSendLayer, type SendTarget } from '../../presentation/flat-send.ts';
import { GAME_HEIGHTS, gameFlat } from '../../presentation/flat-game.ts';
import { gridSize } from '../../domain/flat-ground.ts';
import { startJob, jobFor, endOf, useJobs } from '../jobs.ts';
import { JobLine } from './Jobs.tsx';

/** (flatcity-83, D584) A small picture of what will be sent: its layers as shown, with the sheet when it is on. */
function SendPreview({ noSheet }: { noSheet?: boolean }) {
  const s = useStore();
  const ref = useRef<HTMLCanvasElement>(null);
  const sp = s.world?.get('map_space', s.spaceId), f = flatOf(sp);
  // (D638) A game's picture is the map alone, without the sheet.
  const [w, h] = f ? sendSize(noSheet ? gameFlat(f) : f, 260) : [0, 0];
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c || !f || !s.world || !s.engine) return;
    c.clearRect(0, 0, w, h);
    const job = { world: s.world, engine: s.engine, spaceId: s.spaceId, time: s.time, width: w, height: h, noSheet, noPins: noSheet };
    try {
      for (const l of sendLayers(s.world, s.spaceId)) {
        if (l.hidden || (noSheet && l.only.part === 'sheet')) continue;
        // (Each layer on a canvas of its own, as when sent: drawing one may clear what it is drawn on.)
        const one = document.createElement('canvas'); one.width = w; one.height = h;
        drawSendLayer(one.getContext('2d')!, l, job);
        c.globalCompositeOperation = l.blend === 'multiply' ? 'multiply' : 'source-over'; c.drawImage(one, 0, 0);
      }
    } catch { /* (A picture only: what is sent is drawn again in full.) */ }
  }, [s.world, s.spaceId, s.time, w, h, noSheet]);
  if (!f) return null;
  return <canvas ref={ref} width={w} height={h} className="send-preview" style={{ width: w, height: h }} data-testid="send-preview" title="What will be sent, small" />;
}

/** (longwork-36) What is being sent, by map: shown, and held, until it is done. */
const held = new Map<string, { to: SendTarget; across: number; heights: number }>();

export function FlatSendDialog() {
  const s = useStore();
  const sp = s.world?.get('map_space', s.spaceId), f = flatOf(sp);
  // (flatcity-82) The last program and size chosen are remembered.
  const [target, setTargetNow] = useState<SendTarget>(() => (localStorage.getItem('mapmaker.send.target') as SendTarget | null) ?? 'photoshop');
  const [across, setAcrossNow] = useState<number>(() => Number(localStorage.getItem('mapmaker.send.across')) || 4000);
  const setTarget = (v: SendTarget) => { localStorage.setItem('mapmaker.send.target', v); setTargetNow(v); };
  const setAcross = (v: number) => { localStorage.setItem('mapmaker.send.across', String(v)); setAcrossNow(v); };
  // (D638) The height picture's size for a game: the ground's own cells, or a square Unreal or Unity likes.
  const [heights, setHeightsNow] = useState<number>(() => { const v = Number(localStorage.getItem('mapmaker.send.heights')); return GAME_HEIGHTS.some((x) => x.id === v) ? v : 0; });
  const setHeights = (v: number) => { localStorage.setItem('mapmaker.send.heights', String(v)); setHeightsNow(v); };
  // (D502) A long job: in the status bar (closing this window does not stop it), with a bar and Stop (longwork-37);
  // what is being sent is held until it is done (longwork-36); its end said in the status bar when elsewhere.
  useJobs();
  const close = () => s.set({ dialog: null });
  if (!sp || !f || !s.world) return null;
  const job = jobFor('send', sp.id), end = endOf('send', sp.id);
  const done = end?.how === 'done' ? (end.result as { dir: string; target: SendTarget; files: string[] }) : null;
  const sending = job ? held.get(sp.id) : null;
  const shownTarget = sending?.to ?? target, shownAcross = sending?.across ?? across, shownHeights = sending?.heights ?? heights;
  const game = shownTarget === 'game', fs = game ? gameFlat(f) : f;
  const [w, h] = sendSize(fs, shownAcross);
  const layers = sendLayers(s.world, s.spaceId);
  const groups = [...new Set(layers.map((l) => l.group))].reverse();
  const t = SEND_TARGETS.find((x) => x.id === shownTarget)!;
  const go = () => {
    const world = s.world!, engine = s.engine!, spaceId = s.spaceId, time = s.time, projectId = s.projectId!, name = sp.name, to = target;
    let stopped = false, writing = false;
    const handle = startJob({
      kind: 'send', key: sp.id, name: `Sending “${name}” to ${t.name}`, share: 0, step: 'Starting', projectId,
      stop: () => { if (!writing) stopped = true; }, open: () => { store.openMap(spaceId); store.set({ dialog: 'flat-send' }); }, here: () => store.dialog === 'flat-send' && store.spaceId === spaceId,
    });
    held.set(sp.id, { to, across, heights });
    void (async () => {
      try {
        const files = await sendFiles({ world, engine, spaceId, time, width: w, height: h, heights }, to, (i, n) => {
          if (stopped) throw new Error('stopped');
          handle.update({ share: (0.85 * i) / Math.max(1, n), step: `Drawing the layers: ${i} of ${n}` });
        });
        if (stopped) throw new Error('stopped');
        writing = true;
        handle.update({ share: 0.85, step: 'Writing the files', stop: undefined });
        const { job: jid, dir } = await Api.startSend(projectId, name);
        for (const [k, file] of files.entries()) { await Api.sendFile(projectId, jid, file.name, file.bytes); handle.update({ share: 0.85 + (0.15 * (k + 1)) / files.length }); }
        await Api.endSend(projectId, jid);
        handle.done(`Sent to ${SEND_TARGETS.find((x) => x.id === to)!.name}.`, { label: 'Show in folder', run: () => void Api.showFolder(projectId, 'exports', dir) }, { dir, target: to, files: files.map((x) => x.name) });
      } catch (e) {
        if (stopped) handle.stopped('Send to… stopped: nothing was written.');
        else handle.failed(`Could not send the map: ${(e as Error).message}`, { label: 'Try again', run: () => { store.openMap(spaceId); store.set({ dialog: 'flat-send' }); } });
      }
    })();
  };
  return (
    <DialogFrame title="Send to…" testId="flat-send-dialog" onClose={close} wide>
      <div className="flat-send">
        <SendPreview noSheet={game} />
        <div className="send-targets" role="radiogroup">
          {SEND_TARGETS.map((x) => (
            <label key={x.id} className={`send-target ${shownTarget === x.id ? 'on' : ''}`} data-testid={`send-${x.id}`}>
              <input type="radio" name="send-target" checked={shownTarget === x.id} disabled={!!job} onChange={() => setTarget(x.id)} />
              <b>{x.name}</b><span className="muted">{x.what}</span>{/* (dialogs-123) Only the programs not already in the choice's name. */}
              {(() => { const also = x.apps.split(', ').filter((a) => !x.name.includes(a)); return also.length ? <span className="muted small">Also opens in {also.join(', ')}</span> : null; })()}
            </label>
          ))}
        </div>
        <label className="inline">Size
          <select value={shownAcross} disabled={!!job} onChange={(e) => setAcross(Number(e.target.value))} data-testid="send-size">
            {SEND_SIZES.map((n) => { const [a, b] = sendSize(fs, n); return <option key={n} value={n}>{a.toLocaleString()} × {b.toLocaleString()} pixels</option>; })}
          </select>
        </label>
        {game && f.ground && <label className="inline" title="The ground's heights as a 16-bit grey picture: as many pixels as the ground has cells, or a square of the size Unreal or Unity makes terrains of">Heights
          <select value={shownHeights} disabled={!!job} onChange={(e) => setHeights(Number(e.target.value))} data-testid="send-heights">
            {GAME_HEIGHTS.map((x) => { const g = gridSize(f, f.ground!); return <option key={x.id} value={x.id}>{x.id ? x.name : `${x.name}: ${g.cols.toLocaleString()} × ${g.rows.toLocaleString()}`}</option>; })}
          </select>
        </label>}
        <span className="muted"> {/* (D619, flatcity-92) In the map's unit. */}{(fieldUnit(f.unit).metres === 1 ? f.width / w : toField(f.width / w, fieldUnit(f.unit))).toLocaleString(undefined, { maximumFractionDigits: 2 })} {fieldUnit(f.unit).short} a pixel</span>
        {game
          ? <p className="muted" data-testid="send-layers">The map as one picture (its shown layers, without the sheet); everything on it as objects in a Tiled map, a layer for each kind; {f.ground ? 'the heights; ' : 'no heights (the map has no ground); '}a mask for each kind of land. A note in the folder says how Godot, Unity and Unreal take them.</p>
          : <p className="muted" data-testid="send-layers">{layers.length} layers in {groups.length} groups, the same as in Layers: {groups.join(', ')}. Hidden layers go too, hidden. A where-file goes beside, saying which metres each pixel shows.</p>}
        {job && <JobLine job={job} testId="send-busy" stopTestId="send-stop" stopTitle="Stop sending (nothing is written)" />}
        {done && !job && <div className="send-done" data-testid="send-done">
          <p><b>Sent.</b> {done.files.length} files in <code>{done.dir}</code></p>
          <p>{SEND_TARGETS.find((x) => x.id === done.target)!.open}</p>
          <button onClick={() => void Api.showFolder(s.projectId!, 'exports', done.dir)}>Show in folder</button>
        </div>}
        <div className="modal-actions">
          <button onClick={close}>Close</button>
          <button className="primary" disabled={!!job} onClick={go} data-testid="send-go">Send to {t.name}</button>
        </div>
      </div>
    </DialogFrame>
  );
}
