// (D640, the flat maps' later step 5) The round trip, the page's side. While a project with linked files is open, the
// service is asked every two seconds how they stand on the disk (it has no way to call the page). A picture edited in
// another program and saved there is taken in at once (one step of Undo). A picture or drawing sent and kept linked,
// saved elsewhere, is said with "Bring in what's new" (what was added there comes back in place; a picture layer
// brought before and painted further puts its new pixels in place of the old). A file kept in sync is sent again a
// few seconds after the map last changed, unless it was saved elsewhere since Map Maker wrote it.
import { useSyncExternalStore } from 'react';
import { store } from './store.ts';
import { Api, type LinkView } from './api.ts';
import { updateThing, thingById } from '../domain/flat.ts';
import { exactPlace, bringRows } from '../domain/flat-bring.ts';
import { isFresh, linkState, mapSig, sinceBrought, repaintPlace, heightFor, shapeSig, type Brought0 } from '../domain/flat-linked.ts';
import { preloadImages } from '../render-engine/assets.ts';
import { runSend } from './flat-send-run.ts';
import { bringInFiles } from './flat-bring-files.ts';
import { shownMapView } from './components/MapView.tsx';
import type { SendTarget } from '../presentation/flat-send.ts';
import type { CommandResult } from '../domain/commands.ts';
import type { RowDiff } from '../world-model/schema.ts';

export interface ProgramInfo { id: string; name: string }
interface LinksNow { links: LinkView[]; programs: ProgramInfo[] | null; project: string | null; busy: ReadonlySet<string> }

export const LINK_EVERY_MS = 2000;
/** A file kept in sync is sent again once the map has been still this long. */
export const SYNC_QUIET_MS = 3000;

let now: LinksNow = { links: [], programs: null, project: null, busy: new Set() };
const listeners = new Set<() => void>();
const tell = () => { now = { ...now }; for (const l of listeners) l(); };
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const linksNow = (): LinksNow => now;
export function useLinks(): LinksNow { return useSyncExternalStore(subscribe, linksNow, linksNow); }

/** The picture whose Edit in… window is open. */
export let editInThing: string | null = null;
export function openEditIn(thingId: string): void { editInThing = thingId; store.set({ dialog: 'flat-edit-in' }); }

const busy = new Set<string>();
const setBusy = (id: string, on: boolean) => { if (on) busy.add(id); else busy.delete(id); now = { ...now, busy: new Set(busy) }; tell(); };

// ------------------------------------------------------------------------------------------------ watching

let asking = false;
let timer: ReturnType<typeof setInterval> | null = null;
/** Started once with the page: asks while a project with linked files is open (and once when a project opens). */
export function watchLinks(): () => void {
  if (!timer) timer = setInterval(() => void tick(), LINK_EVERY_MS);
  void tick();
  return () => { if (timer) clearInterval(timer); timer = null; };
}

async function tick(): Promise<void> {
  const pid = store.projectId;
  if (!pid) { if (now.project) { now = { links: [], programs: now.programs, project: null, busy: new Set() }; pending.clear(); tell(); } return; }
  if (pid !== now.project) { now = { ...now, links: [], project: pid }; pending.clear(); tell(); await refreshLinks(); return; }
  if (now.links.length) await refreshLinks();
}

/** Asks the service now how the linked files stand, and acts on what changed. */
export async function refreshLinks(): Promise<void> {
  const pid = store.projectId;
  if (!pid || asking) return;
  asking = true;
  try {
    const list = await Api.links(pid);
    if (store.projectId !== pid) return;
    now = { ...now, links: list, project: pid };
    tell();
    await act(pid, list);
  } catch { /* the service is asked again in two seconds */ } finally { asking = false; }
}

/** What the sync waits for: the map's signature first seen differing from the one sent, and when. */
const pending = new Map<string, { sig: string; at: number }>();
const sigs = new Map<string, { key: string; sig: string }>();
function sigNow(spaceId: string): string {
  const w = store.world;
  if (!w) return '';
  const key = `${w.serial}|${['map_space', 'flat_thing', 'flat_tile', 'flat_chunk', 'flat_kind'].map((t) => w.tableRevision(t as 'map_space')).join(',')}`;
  const had = sigs.get(spaceId);
  if (had?.key === key) return had.sig;
  const sig = mapSig(w, spaceId);
  sigs.set(spaceId, { key, sig });
  return sig;
}

async function act(pid: string, list: LinkView[]): Promise<void> {
  // (A window opened only to look, D613, leaves the files to the window that works on the project.)
  if (store.lookingOnly || !store.world) return;
  for (const l of list) {
    if (!store.world.get('map_space', l.space)) continue;
    if (isFresh(l) && !busy.has(l.id)) {
      if (!(await Api.linkClaim(pid, l.id, l.now!).catch(() => ({ ok: false }))).ok) continue;
      l.seen = l.now;
      if (l.kind === 'edit') await takeIn(pid, l);
      else if (l.target === 'photoshop' || l.target === 'drawing') store.toast(`${l.file} was saved in another program.`, 'info', { label: 'Bring in what\'s new', run: () => void bringBack(l.id) }, { stay: true });
      continue;
    }
    if (l.kind === 'send' && l.sync && linkState(l) === 'ours' && !busy.has(l.id)) {
      const sig = sigNow(l.space);
      if (sig === l.sig) { pending.delete(l.id); continue; }
      const p = pending.get(l.id);
      if (!p || p.sig !== sig) { pending.set(l.id, { sig, at: Date.now() }); continue; }
      if (Date.now() - p.at < SYNC_QUIET_MS) continue;
      pending.delete(l.id);
      sendAgain(l.id, { quiet: true });
    }
  }
}

// ------------------------------------------------------------------------------------------------ Edit in…

const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' };
export const EDITABLE = /\.(png|jpe?g|webp|gif|svg)$/i;

/** The picture's file, as saved in the other program, made the picture's own: one step of Undo. */
async function takeIn(pid: string, l: LinkView): Promise<void> {
  const world = store.world, t = l.thing ? thingById(world!, l.thing) : null;
  if (!world || !t || t.kind !== 'picture') return;
  setBusy(l.id, true);
  try {
    const { bytes } = await Api.linkFile(pid, l.id);
    if (!bytes.length) return; // (a program part-way through writing it: the next save is taken)
    const ext = (/\.([a-z]+)$/i.exec(l.file)?.[1] ?? 'png').toLowerCase();
    const blob = new Blob([bytes as BlobPart], { type: TYPES[ext] ?? 'image/png' });
    const size = await pictureSize(blob);
    if (!size) { store.toast(`${l.file} was saved, but it cannot be read as a picture: the map keeps the picture it had.`, 'refusal'); return; }
    const up = await Api.uploadAsset(pid, new File([blob], l.file, { type: blob.type }));
    await Api.linkPatch(pid, l.id, { asset: up.file, wrote: true });
    if (up.file === t.props.file) return;
    await preloadImages([up.file]);
    const w = Number(t.props.w ?? 100), h = Number(t.props.h ?? 100);
    const nh = t.props.on === 'screen' ? h : heightFor(w, h, size[0], size[1]);
    const name = t.name || l.name || 'the picture';
    const done = store.execute((wd) => updateThing(wd, t.id, { props: { file: up.file, ...(nh !== h ? { h: nh } : {}) } }, `Picture edited in another program: ${name}`));
    if (done !== undefined || store.world?.get('flat_thing', t.id)) store.result(`“${name}” was saved in the other program: the map shows it now. Undo takes it back.`);
  } catch (e) { store.toast(`The picture could not be taken in: ${(e as Error).message}`, 'error'); } finally { setBusy(l.id, false); }
}

/** A picture's size in pixels, or null when it is no picture. */
async function pictureSize(blob: Blob): Promise<[number, number] | null> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img.naturalWidth > 0 ? [img.naturalWidth, img.naturalHeight || img.naturalWidth] : null;
  } catch { return null; } finally { URL.revokeObjectURL(url); }
}

/** Edit in…: the picture copied into the project's linked folder and opened in the program chosen ('' the computer's own). */
export async function editIn(thingId: string, program: string): Promise<boolean> {
  const pid = store.projectId, t = store.world ? thingById(store.world, thingId) : null;
  if (!pid || !t || t.kind !== 'picture' || !EDITABLE.test(String(t.props.file ?? ''))) { store.toast('Only a picture (PNG, JPEG, WebP, GIF or SVG) can be edited in another program.', 'refusal'); return false; }
  try {
    const l = await Api.linkEdit(pid, { asset: String(t.props.file), name: t.name || 'Picture', thing: t.id, space: store.spaceId });
    const r = await Api.linkOpen(pid, l.id, program);
    await refreshLinks();
    store.result(`Opened ${l.file} in ${r.program ?? 'its program'}. Save it there: the map takes it in within a few seconds.`);
    return true;
  } catch (e) { store.toast(`It could not be opened: ${(e as Error).message}`, 'error'); return false; }
}

// ------------------------------------------------------------------------------------------------ the list's actions

export async function loadPrograms(): Promise<void> { try { now = { ...now, programs: await Api.programs() }; tell(); } catch { /* none */ } }
/** The system's picker; the program chosen, or null. */
export async function chooseProgram(): Promise<string | null> {
  try { const r = await Api.chooseProgram(); now = { ...now, programs: r.programs }; tell(); return r.chosen; } catch (e) { store.toast((e as Error).message, 'refusal'); return null; }
}
export async function forgetProgram(id: string): Promise<void> { try { now = { ...now, programs: await Api.forgetProgram(id) }; tell(); } catch (e) { store.toast((e as Error).message, 'error'); } }

const linkOf = (id: string) => now.links.find((l) => l.id === id) ?? null;

export async function openLink(id: string, program: string): Promise<void> {
  const pid = store.projectId;
  if (!pid) return;
  try { await Api.linkOpen(pid, id, program); } catch (e) { store.toast(`It could not be opened: ${(e as Error).message}`, 'error'); }
}
export async function revealLink(id: string): Promise<void> { const pid = store.projectId; if (pid) await Api.linkReveal(pid, id).catch((e) => store.toast((e as Error).message, 'error')); }
export async function forgetLink(id: string): Promise<void> {
  const pid = store.projectId;
  if (!pid) return;
  await Api.linkForget(pid, id).catch((e) => store.toast((e as Error).message, 'error'));
  await refreshLinks();
}
export async function setSync(id: string, on: boolean): Promise<void> {
  const pid = store.projectId, l = linkOf(id);
  if (!pid || !l) return;
  // (Turned on: the map as it is now is what the file shows only if nothing changed since; else it is sent soon.)
  await Api.linkPatch(pid, id, { sync: on }).catch((e) => store.toast((e as Error).message, 'error'));
  await refreshLinks();
}

/** Send again (or, `quiet`, kept in sync): into the file's own folder, under its names. `force`: over a file saved elsewhere. */
export function sendAgain(id: string, o: { quiet?: boolean; force?: boolean } = {}): boolean {
  const l = linkOf(id);
  if (!l || l.kind !== 'send' || !l.target) return false;
  if (!store.world?.get('map_space', l.space)) { store.toast('The map this file was sent from is no longer in the project.', 'refusal'); return false; }
  setBusy(id, true);
  const ok = runSend({ spaceId: l.space, to: l.target as SendTarget, across: l.across || 4000, heights: l.heights ?? 0, ...(l.time ? { time: l.time } : {}), link: { id, file: l.file, force: o.force }, quiet: o.quiet, after: () => setBusy(id, false) });
  if (!ok) { setBusy(id, false); if (!o.quiet) store.toast('This map is being sent already: send again when that is done.', 'refusal'); }
  return ok;
}

/**
 * Bring in what's new: the file and its where-file read back. Picture layers brought before and painted further are
 * put in place of what they made (one step of Undo); shapes brought before are left out; the rest go to the Bring in
 * window, and what comes in then is noted, so that the next time it is not offered again.
 */
export async function bringBack(id: string): Promise<void> {
  const pid = store.projectId, l = linkOf(id);
  if (!pid || !l) return;
  if (store.spaceId !== l.space) store.openMap(l.space);
  setBusy(id, true);
  try {
    const stem = l.file.replace(/\.[^.]+$/, '');
    const main = await Api.linkFile(pid, id);
    const files = [new File([main.bytes as BlobPart], l.file)];
    try { files.push(new File([(await Api.linkFile(pid, id, `${stem}.where.json`)).bytes as BlobPart], `${stem}.where.json`)); } catch { /* none beside it: placed by the map's sheet */ }
    const before: Brought0 = { shapes: l.brought?.shapes ?? [], pics: { ...(l.brought?.pics ?? {}) } };
    let repainted = 0, nothing = false;
    await bringInFiles(files, shownMapView()?.view ?? null, {
      prepare: async (b) => {
        const world = store.world!;
        const r = sinceBrought(b, l.brought, (tid) => !!world.get('flat_thing', tid));
        const place = exactPlace(b);
        if (r.repaint.length && place) {
          const changes: Array<{ id: string; props: Record<string, unknown>; geom: number[] }> = [];
          for (const rp of r.repaint) {
            const pic = rp.shape.pic!;
            if (!pic.data) continue;
            const blob = await pngOf(pic.data, pic.pw!, pic.ph!);
            const up = await Api.uploadAsset(pid, new File([blob], `${stem} - ${rp.layer.split(' › ').pop()}.png`.replace(/[^\w\- .]+/g, ' '), { type: 'image/png' }));
            const at = repaintPlace(rp.shape, place);
            changes.push({ id: rp.thing, props: { file: up.file, w: at.w, h: at.h }, geom: at.geom });
            before.pics[rp.layer] = { hash: rp.hash, thing: rp.thing };
          }
          await preloadImages(changes.map((c) => String(c.props.file)));
          const ok = store.execute((w): CommandResult<number> => {
            const diffs: RowDiff[] = [];
            for (const c of changes) diffs.push(...updateThing(w, c.id, { props: c.props, geom: c.geom }).diffs);
            return { label: `Painted further in ${l.file}`, diffs, result: changes.length };
          });
          if (ok) repainted = changes.length;
          await Api.linkPatch(pid, id, { brought: before });
        }
        // (Nothing but what was sent from the map, left out by its where-file: no window.)
        if (!bringRows(r.b).some((row) => !row.fromMap)) { nothing = !repainted; return null; }
        return r.b;
      },
      after: async (b, rows) => {
        for (const sh of rows.shapes) before.shapes.push(shapeSig(sh));
        for (const [layer, thing] of Object.entries(rows.pics)) { const s0 = b.layers.find((x) => x.name === layer)?.shapes[0]; if (s0) before.pics[layer] = { hash: shapeSig(s0), thing }; }
        await Api.linkPatch(pid, id, { brought: before }).catch(() => undefined);
        void refreshLinks();
      },
      quietIfNone: true,
    });
    if (repainted) store.result(`${repainted === 1 ? 'A picture layer' : `${repainted} picture layers`} painted further in ${l.file}: the map shows ${repainted === 1 ? 'it' : 'them'} now. Undo takes it back.`);
    else if (nothing) store.toast(`Nothing new in ${l.file} since it was ${l.brought ? 'brought in last' : 'sent'}.`, 'info');
  } catch (e) { store.toast(`${l.file} could not be read back: ${(e as Error).message}`, 'error'); } finally { setBusy(id, false); }
}

/** A picture's pixels (straight RGBA) as a PNG. */
async function pngOf(data: Uint8ClampedArray, w: number, h: number): Promise<Blob> {
  const cv = new OffscreenCanvas(w, h);
  cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(data), w, h), 0, 0);
  return cv.convertToBlob({ type: 'image/png' });
}
