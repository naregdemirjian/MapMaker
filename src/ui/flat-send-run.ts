// Send to… as a long job (D384, D502), from the window or (D640) again for a linked file: drawn layer by layer, the
// files written into a new folder of the project's exports, or into a linked file's own folder (Keep in sync, Send
// again), and the file kept linked when asked.
import { store } from './store.ts';
import { Api, ApiError } from './api.ts';
import { flatOf } from '../domain/flat.ts';
import { SEND_TARGETS, sendSize, sendFiles, fileSafe, type SendTarget } from '../presentation/flat-send.ts';
import { gameFlat } from '../presentation/flat-game.ts';
import { mapSig, renameSent, mainFile } from '../domain/flat-linked.ts';
import { startJob, jobFor } from './jobs.ts';
import type { Instant } from '../core-time/index.ts';

export interface SendRun {
  spaceId: string; to: SendTarget; across: number; heights: number;
  /** The date shown in what is sent (default: the date shown now). */
  time?: Instant;
  /** (D640) Into this linked file's folder, under its names; over a file saved elsewhere since only with `force`. */
  link?: { id: string; file: string; force?: boolean };
  /** (D640) Kept linked once sent (and kept in sync, when asked). */
  keep?: { sync: boolean };
  /** (D640) Said nowhere when it goes well (a file kept in sync). */
  quiet?: boolean;
  /** Told when it is over (sent, or not). */
  after?: (ok: boolean) => void;
}

export function runSend(o: SendRun): boolean {
  const world = store.world, engine = store.engine, projectId = store.projectId;
  const sp = world?.get('map_space', o.spaceId), f = flatOf(sp);
  if (!world || !engine || !projectId || !sp || !f) return false;
  if (jobFor('send', sp.id)) return false;
  const time = o.time ?? store.time, name = sp.name, to = o.to, t = SEND_TARGETS.find((x) => x.id === to)!;
  const [w, h] = sendSize(to === 'game' ? gameFlat(f) : f, o.across);
  const spaceId = o.spaceId;
  let stopped = false, writing = false;
  const handle = startJob({
    kind: 'send', key: sp.id, name: o.link ? `${o.quiet ? 'Keeping' : 'Exporting'} “${o.link.file}”${o.quiet ? ' in sync' : ' again'}` : `Exporting “${name}” for ${t.name}`, share: 0, step: 'Starting', projectId,
    stop: () => { if (!writing) stopped = true; }, open: () => { store.openMap(spaceId); store.set({ dialog: o.link ? 'flat-linked' : 'flat-send' }); }, here: () => store.dialog === (o.link ? 'flat-linked' : 'flat-send') && store.spaceId === spaceId,
    ...(o.quiet ? { quietFor: 4000 } : {}),
  });
  void (async () => {
    try {
      const sig = mapSig(world, spaceId);
      let files = await sendFiles({ world, engine, spaceId, time, width: w, height: h, heights: o.heights }, to, (i, n) => {
        if (stopped) throw new Error('stopped');
        handle.update({ share: (0.85 * i) / Math.max(1, n), step: `Drawing the layers: ${i} of ${n}` });
      });
      if (stopped) throw new Error('stopped');
      writing = true;
      handle.update({ share: 0.85, step: 'Writing the files', stop: undefined });
      const stem = fileSafe(name);
      if (o.link) files = renameSent(files, stem, o.link.file.replace(/\.where\.json$/i, '').replace(/\.[^.]+$/, ''));
      const { job: jid, dir } = await Api.startSend(projectId, name, o.link ? { link: o.link.id, force: o.link.force, sig } : undefined);
      for (const [k, file] of files.entries()) { await Api.sendFile(projectId, jid, file.name, file.bytes); handle.update({ share: 0.85 + (0.15 * (k + 1)) / files.length }); }
      await Api.endSend(projectId, jid);
      if (o.keep) await Api.linkSend(projectId, { dir, file: mainFile(to, stem), space: spaceId, target: to, across: o.across, heights: o.heights, time: { day: time.day, ms: time.ms }, sync: o.keep.sync, sig });
      if (o.link || o.keep) void import('./linked.ts').then((m) => m.refreshLinks());
      const folder = { label: 'Show in folder', run: () => void Api.showFolder(projectId, 'exports', dir) };
      if (o.quiet) handle.gone();
      else handle.done(o.link ? `Sent again: ${o.link.file}.` : `Sent to ${t.name}${o.keep ? ', kept linked' : ''}.`, folder, { dir, target: to, files: files.map((x) => x.name) });
      o.after?.(true);
    } catch (e) {
      o.after?.(false);
      if (stopped) handle.stopped('The export was stopped: nothing was written.');
      else if (e instanceof ApiError && e.code === 'saved-elsewhere') { handle.gone(); void import('./linked.ts').then((m) => m.refreshLinks()); }
      else handle.failed(`Could not send the map: ${(e as Error).message}`, { label: 'Try again', run: () => { store.openMap(spaceId); store.set({ dialog: o.link ? 'flat-linked' : 'flat-send' }); } });
    }
  })();
  return true;
}
