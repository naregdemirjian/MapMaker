// The last stroke of a brush that fits (Land, Sea; D8072, D8073: Range, Hills, Valley, Plain) stays live (step L1, D8061): its roughness, its height or depth and its lot form it
// again, from the ground as it was before it, until the next stroke or another tool. Nothing of this is saved with the
// project: a form is ground like any other, one step of Undo each. What is kept here, for this visit, is the stroke
// (the ground it began on and its way) and the rows of ground its forms left, so that after Undo and Redo it is known
// which form stands, or that none does.
import { World, Tx } from '../world-model/world.ts';
import type { FlatTileRow, RowDiff } from '../world-model/schema.ts';
import { heightsOf, showStroke, writeStroke, type GroundStroke, type Water } from './flat-ground.ts';
import { refit, type CellBox, type FitAsk, type FitBrush } from './flat-fit.ts';
import { FLAT_TILE } from './flat.ts';

export type FormAsk = Pick<FitAsk, 'height' | 'rough' | 'seed'>;
export interface KeptStroke {
  spaceId: string; st: GroundStroke;
  /** The rows of ground its forms changed, as they were before the stroke (null: there was none). */
  before: Map<string, FlatTileRow | null>;
  /** Each form it has had: its numbers, and the rows it left (null: none there). */
  forms: Array<{ ask: FormAsk; rows: Map<string, string | null> }>;
  seen?: { world: World; rev: number; form: number };
}
const askOf = (st: GroundStroke): FormAsk => { const { height, rough, seed } = st.fit!.o; return { height, rough, seed }; };
/** What a stroke of each brush made, for the step's name. */
const FORMED: Record<FitBrush, string> = { land: 'painted land', sea: 'painted sea', ridge: 'mountain range', hills: 'hills', valley: 'valley', plain: 'plain', lake: 'lake' };
/** How many forms are told apart after Undo (their rows are kept in memory). */
const FORMS = 24;

/** A fitted stroke just kept (`diffs`: what its step changed), ready to be formed again. Null for any other stroke. */
export function keepLive(spaceId: string, st: GroundStroke, diffs: readonly RowDiff[]): KeptStroke | null {
  if (!st.fit || !diffs.length) return null;
  const k: KeptStroke = { spaceId, st, before: new Map(), forms: [] };
  noteForm(k, diffs);
  return k;
}
/** Note a form just kept: the rows it left are those of the form it took the place of (`from`: after Undo, not the last one made), changed by its step. */
function noteForm(k: KeptStroke, diffs: readonly RowDiff[], from?: KeptStroke['forms'][number]): void {
  const rows = new Map(from?.rows ?? []);
  for (const d of diffs) {
    if (d.table !== 'flat_tile') continue;
    const id = ((d.after ?? d.before) as FlatTileRow).id;
    if (!k.before.has(id)) k.before.set(id, d.before as FlatTileRow | null);
    rows.set(id, (d.after as FlatTileRow | null)?.data ?? null);
  }
  k.forms.push({ ask: askOf(k.st), rows });
  if (k.forms.length > FORMS) k.forms.shift();
  k.seen = undefined;
}

/** The numbers of the form of the stroke that stands on the map now (null: none does; the ground was changed or the stroke undone). */
export function standing(world: World, k: KeptStroke): FormAsk | null {
  const rev = world.tableRevision('flat_tile');
  if (!k.seen || k.seen.world !== world || k.seen.rev !== rev) k.seen = { world, rev, form: whichForm(world, k) };
  return k.seen.form < 0 ? null : k.forms[k.seen.form].ask;
}
function whichForm(world: World, k: KeptStroke): number {
  let form = -1;
  for (let q = k.forms.length - 1; q >= 0 && form < 0; q--) {
    const rows = k.forms[q].rows;
    let same = true;
    for (const [id, was] of k.before) if ((world.get('flat_tile', id)?.data ?? null) !== (rows.has(id) ? rows.get(id)! : was?.data ?? null)) { same = false; break; }
    if (same) form = q;
  }
  if (form < 0) return -1;
  // The ground elsewhere is as it was when the stroke began (else forming it again would bring the old ground back there).
  const base = k.st.fine?.base ?? k.st.hs, now = heightsOf(world, k.spaceId, base.year);
  if (!now || now.cols !== base.cols || now.rows !== base.rows || now.cell !== base.cell || now.x0 !== base.x0 || now.y0 !== base.y0) return -1;
  const mine = new Set<string>();
  for (const id of k.before.keys()) { const p = id.split(':'); mine.add(`${p[p.length - 2]}:${p[p.length - 1]}`); }
  // (The tiles by their place on the ground's lattice, which the frame need not begin at, D8064.)
  const T = FLAT_TILE, C0 = base.c0 ?? 0, R0 = base.r0 ?? 0;
  for (let j = Math.floor(R0 / T); j * T < R0 + base.rows; j++) for (let i = Math.floor(C0 / T); i * T < C0 + base.cols; i++) {
    if (mine.has(`${i}:${j}`)) continue;
    const ca = Math.max(0, i * T - C0), cb = Math.min(base.cols, (i + 1) * T - C0);
    for (let r = Math.max(0, j * T - R0); r < Math.min(base.rows, (j + 1) * T - R0); r++) for (let q = r * base.cols + ca, e = r * base.cols + cb; q < e; q++) if (base.h[q] !== now.h[q]) return -1;
  }
  return form;
}

/** The stroke formed with other numbers, in its own heights: to be shown (`showStroke`), nothing is saved. Gives the cells that can differ from the form before. */
export function reshape(k: KeptStroke, to: Partial<FormAsk>): CellBox | null {
  const { st } = k, was = st.box, n = st.hs.cols;
  // (A river's bed may have been cut beyond the stroke's own cells: all goes back to the ground before.)
  if (was) for (let r = was[1]; r <= was[3]; r++) st.h.set(st.hs.h.subarray(r * n + was[0], r * n + was[2] + 1), r * n + was[0]);
  refit(st.fit!, to);
  st.o = { ...st.o, strength: st.fit!.o.height, rough: st.fit!.o.rough, seed: st.fit!.o.seed };
  st.box = st.fit!.box;
  return !was ? st.box : !st.box ? was : [Math.min(was[0], st.box[0]), Math.min(was[1], st.box[1]), Math.max(was[2], st.box[2]), Math.max(was[3], st.box[3])];
}

/** The stroke as it is formed now, kept in place of the form before: one step of Undo. */
export function keepForm(world: World, k: KeptStroke, waters: readonly Water[] = []): { label: string; diffs: RowDiff[]; result: undefined } {
  const name = `Form the ${FORMED[k.st.fit!.o.brush]} again`;
  // (What was shown of it while a slider moved goes: from here on the ground is asked as it is kept.)
  showStroke(world, k.spaceId, null);
  if (!k.st.box || !standing(world, k)) return { label: name, diffs: [], result: undefined };
  const from = k.forms[k.seen!.form];
  const tx = new Tx(world);
  let diffs: RowDiff[];
  try {
    for (const [id, was] of k.before) {
      const now = world.get('flat_tile', id);
      if (!was) { if (now) tx.remove('flat_tile', id); } else if (!now) tx.insert('flat_tile', was); else if (now.data !== was.data) tx.update('flat_tile', was);
    }
    writeStroke(tx, k.spaceId, k.st, waters);
    diffs = tx.finish();
  } catch (e) { tx.rollback(); throw e; }
  // (Each row once: from what stood to what stands.)
  const byRow = new Map<string, RowDiff>();
  for (const d of diffs) { const id = ((d.after ?? d.before) as FlatTileRow).id, first = byRow.get(id); if (first) first.after = d.after; else byRow.set(id, { ...d }); }
  const out = [...byRow.values()].filter((d) => (d.before as FlatTileRow | null)?.data !== (d.after as FlatTileRow | null)?.data);
  noteForm(k, out, from);
  return { label: name, diffs: out, result: undefined };
}
