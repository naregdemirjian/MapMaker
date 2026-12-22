// Send to… (D380 step 3, D384): a flat map for Photoshop, Illustrator or Inkscape, or After Effects, by the same
// layer groups and names as the Layers panel; written into a folder of the project's exports.
import { useState, useRef, useEffect } from 'react';
import { DialogFrame } from '../shell/DialogFrame.tsx';
import { InOutTabs } from './InOut.tsx';
import { wayTitle } from '../in-out.ts';
import { useStore, store } from '../store.ts';
import { Api } from '../api.ts';
import { flatOf, fieldUnit, toField } from '../../domain/flat.ts';
import { SEND_TARGETS, SEND_SIZES, sendLayers, sendSize, drawSendLayer, type SendTarget } from '../../presentation/flat-send.ts';
import { GAME_HEIGHTS, gameFlat } from '../../presentation/flat-game.ts';
import { gridSize } from '../../domain/flat-ground.ts';
import { jobFor, endOf, useJobs } from '../jobs.ts';
import { runSend } from '../flat-send-run.ts';
import { JobLine } from './Jobs.tsx';

/** (flatcity-83, D584) A small picture of what will be sent: its layers as shown, with the sheet when it is on. */
function SendPreview({ noSheet }: { noSheet?: boolean }) {
  const s = useStore();
  const ref = useRef<HTMLCanvasElement>(null);
  const sp = s.world?.get('map_space', s.spaceId), f = flatOf(sp);
  // (D638) A game's picture is the map alone, without the sheet.
  const [w, h] = f ? sendSize(noSheet ? gameFlat(f) : f, 200) : [0, 0];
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
  // (D640) Kept linked: listed in Linked files; a picture or drawing saved elsewhere brings back what was painted there;
  // kept in sync: sent again when the map changes, until it is saved elsewhere. Off unless chosen (nothing unasked).
  const [keep, setKeepNow] = useState(() => localStorage.getItem('mapmaker.send.keep') === '1');
  const [sync, setSyncNow] = useState(() => localStorage.getItem('mapmaker.send.sync') === '1');
  const setKeep = (v: boolean) => { localStorage.setItem('mapmaker.send.keep', v ? '1' : '0'); setKeepNow(v); };
  const setSync = (v: boolean) => { localStorage.setItem('mapmaker.send.sync', v ? '1' : '0'); setSyncNow(v); };
  const go = () => {
    held.set(sp.id, { to: target, across, heights });
    runSend({ spaceId: s.spaceId, to: target, across, heights, ...(keep ? { keep: { sync } } : {}) });
  };
  return (
    <DialogFrame title={wayTitle('export', 'Export for drawing programs')} label="Export for drawing programs" testId="flat-send-dialog" onClose={close} wide side>
      <InOutTabs kind="export" on="flat-send" />
      <div className="flat-send">
        <div className="send-targets" role="radiogroup">
          {SEND_TARGETS.map((x) => (
            <label key={x.id} className={`send-target ${shownTarget === x.id ? 'on' : ''}`} data-testid={`send-${x.id}`}>
              <input type="radio" name="send-target" checked={shownTarget === x.id} disabled={!!job} onChange={() => setTarget(x.id)} />
              <b>{x.name}</b><span className="muted">{x.what}</span>{/* (dialogs-123) Only the programs not already in the choice's name. */}
              {(() => { const also = x.apps.split(', ').filter((a) => !x.name.includes(a)); return also.length ? <span className="muted small">Also opens in {also.join(', ')}</span> : null; })()}
            </label>
          ))}
        </div>
        {/* (D645) The picture beside the choices of size, so the window is not taller than it needs to be. */}
        <div className="send-top"><SendPreview noSheet={game} /><div className="send-top-side">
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
        </div></div>
        {game
          ? <p className="muted" data-testid="send-layers">The map as one picture (its shown layers, without the sheet); everything on it as objects in a Tiled map, a layer for each kind; {f.ground ? 'the heights; ' : 'no heights (the map has no ground); '}a mask for each kind of land. A note in the folder says how Godot, Unity and Unreal take them.</p>
          : <p className="muted" data-testid="send-layers">{layers.length} layers in {groups.length} groups, the same as in Layers: {groups.join(', ')}. Hidden layers go too, hidden. A where-file goes beside, saying which metres each pixel shows.</p>}
        <div className="send-keep" data-testid="send-keep-box">
          <label className="check" title="Listed in Linked files (File menu); Map Maker watches the file while the project is open"><input type="checkbox" checked={keep} disabled={!!job} onChange={(e) => setKeep(e.target.checked)} data-testid="send-keep" /> Keep linked{shownTarget === 'photoshop' || shownTarget === 'drawing' ? ': what you add there and save comes back here, in place' : ''}</label>
          {keep && <label className="check" title="Only while nobody has saved the file elsewhere: what was saved there is never written over"><input type="checkbox" checked={sync} disabled={!!job} onChange={(e) => setSync(e.target.checked)} data-testid="send-sync" /> Keep in sync: send it again when the map changes</label>}
          {keep && sync && (shownTarget === 'photoshop' || shownTarget === 'drawing') && <p className="muted small-text">{shownTarget === 'photoshop' ? 'Photoshop' : 'Illustrator'} does not reload a file changed on the disk: open it again there to see the map as it is now.</p>}
        </div>
        {job && <JobLine job={job} testId="send-busy" stopTestId="send-stop" stopTitle="Stop sending (nothing is written)" />}
        {done && !job && <div className="send-done" data-testid="send-done">
          <p><b>Sent.</b> {done.files.length} files in <code>{done.dir}</code></p>
          <p>{SEND_TARGETS.find((x) => x.id === done.target)!.open}</p>
          <button onClick={() => void Api.showFolder(s.projectId!, 'exports', done.dir)}>Show in folder</button>
        </div>}
      </div>
      {/* (D645) The buttons are the window's own foot (they stay in view; the middle scrolls). */}
      <div className="modal-actions">
          <button className="link" onClick={() => s.set({ dialog: 'flat-linked' })} data-testid="send-linked">Linked files…</button>
          <button onClick={close}>Close</button>
          <button className="primary" disabled={!!job} onClick={go} data-testid="send-go">Export for {t.name}</button>
      </div>
    </DialogFrame>
  );
}
