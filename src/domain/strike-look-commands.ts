// How a nuclear strike looks, as a look with a name (D7007): what every new strike gets (the project's own), and looks
// of one's own worn by strikes and by the project. What a look is, its settings and how it is drawn are the disasters'
// own (disaster-looks.ts, D13001 to D13003); a strike is written only through their one command (`setDisasterLooks`),
// so that its smoke, its fallout and its brushed attacks follow as they do there. Each command is one undo step.
// Another kind of disaster with looks of its own later: a `lookKind` beside this one, made of its own appearances.
import { run, setDisasterLooks, type CommandResult } from './commands.ts';
import { styleAfter, type LookChange } from './disasters.ts';
import { EXTRAS, REAL_PARTS, RINGS, APPEARANCES, appearanceChecked, type Appearance, type LookExtras, type LookStyle } from './disaster-looks.ts';
import { disasterThings, strikeCount, type DisasterThing } from './disaster-things.ts';
import { lookKind, lookNamed, type NamedLook, type Wearer } from './looks-store.ts';
import type { Tx, World } from '../world-model/world.ts';

/** A strike's look, whole: which of the ready-made ones, what is shown with it, and its settings (an absent one: its usual value). */
export interface StrikeLook { appearance: Appearance; extras: LookExtras; style: LookStyle }
/** What a new strike gets where nothing was set. */
export const USUAL_STRIKE: StrikeLook = { appearance: 'symbol', extras: {}, style: {} };

/** The strike as what wears a look; none: the project, for every new strike. */
export const strikeWearer = (id: string | null): Wearer => (id ? { on: 'disaster', id } : { on: 'project', id: '' });

const ROW = 'strike_look';
const NESTED: Record<string, readonly string[]> = { parts: REAL_PARTS.map((p) => p.id), ringsShown: RINGS.map((r) => r.id), ringColours: RINGS.map((r) => r.id) };
const PLAIN = ['sign', 'size', 'byYield', 'colour', 'stays', 'yieldText', 'trueSize', 'ringNames', 'arrive', 'arriveSeconds', 'shake', 'waves', 'waveReach', 'waveColour', 'flash', 'glow', 'disc', 'faint', 'image',
  'playSeconds', 'fireColour', 'cloudColour', 'larger', 'ringWidth', 'ringTint', 'ringSeconds'] as const satisfies ReadonlyArray<keyof LookStyle>;

export function strikeLookOf(v: unknown): StrikeLook | null {
  if (!v || typeof v !== 'object') return null;
  const o = appearanceChecked(v as Record<string, unknown>);
  return o.appearance ? { appearance: o.appearance, extras: o.extras ?? {}, style: o.style ?? {} } : null;
}
/** A look after a change of it. */
export function strikeLookWith(l: StrikeLook, c: LookChange): StrikeLook {
  return strikeLookOf({ appearance: c.appearance ?? l.appearance, extras: { ...l.extras, ...c.extras }, style: styleAfter(l.style, c.style) })!;
}
/** The change that makes any strike look as this and nothing else: every setting said, one at its usual value as such. */
export function wholeStrikeLook(l: StrikeLook, wears: string | null): LookChange {
  const style: Record<string, unknown> = {}, has = l.style as Record<string, Record<string, unknown> | undefined>;
  for (const k of PLAIN) style[k] = l.style[k];
  for (const [k, names] of Object.entries(NESTED)) style[k] = has[k] ? Object.fromEntries(names.map((n) => [n, has[k]![n]])) : undefined;
  return { appearance: l.appearance, extras: Object.fromEntries(EXTRAS.map((x) => [x.id, !!l.extras[x.id]])), style: style as LookChange['style'], wears };
}

/** What can be set of a look, each by one name (`extras.smoke`, `parts.cloud`); null: its usual value. */
function settingsOf(l: StrikeLook): Record<string, unknown> {
  const out: Record<string, unknown> = { appearance: l.appearance }, has = l.style as Record<string, Record<string, unknown> | undefined>;
  for (const x of EXTRAS) out[`extras.${x.id}`] = !!l.extras[x.id];
  for (const k of PLAIN) out[k] = l.style[k] ?? null;
  for (const [k, names] of Object.entries(NESTED)) for (const n of names) out[`${k}.${n}`] = has[k]?.[n] ?? null;
  return out;
}
/** The settings a change sets, by the same names. */
export function strikeSettingsIn(c: LookChange): string[] {
  const under = (k: string, o: object) => Object.keys(o).map((n) => `${k}.${n}`);
  return [...(c.appearance ? ['appearance'] : []), ...under('extras', c.extras ?? {}), ...Object.entries(c.style ?? {}).flatMap(([k, v]) => (NESTED[k] ? under(k, v && typeof v === 'object' ? v : Object.fromEntries(NESTED[k].map((n) => [n, null]))) : [k]))];
}

const isStrike = (th: DisasterThing | undefined): th is DisasterThing => !!th && th.kind === 'nuclear' && !th.look?.flat;
/** A strike that can take a look, by its id. */
export const strikeOf = (w: World, id: string): DisasterThing | null => { const th = disasterThings(w).get(id); return isStrike(th) ? th : null; };
const rowOf = (w: World): Record<string, unknown> | null => { try { const v = JSON.parse(w.get('meta', ROW)?.value ?? 'null'); return v && typeof v === 'object' ? v : null; } catch { return null; } };
/** What every new strike gets (null: nothing set, the usual Symbol). */
export const projectStrikeLook = (w: World): StrikeLook | null => strikeLookOf(rowOf(w));

function writeRow(tx: Tx, l: StrikeLook | null, wears: string | null): void {
  const had = tx.world.get('meta', ROW), value = l && JSON.stringify({ ...l, ...(wears ? { wears } : {}) });
  if (!value) { if (had) tx.remove('meta', ROW); } else if (!had) tx.insert('meta', { key: ROW, value }); else if (had.value !== value) tx.update('meta', { key: ROW, value });
}

/** The look of nuclear strikes, as a look with a name. */
export const STRIKE_LOOK = lookKind<StrikeLook>({
  id: 'strike',
  clean: strikeLookOf,
  settings: settingsOf,
  over(v, some) {
    const c: { appearance?: Appearance; extras: Record<string, unknown>; style: Record<string, unknown> } = { extras: {}, style: {} };
    for (const [k, x] of Object.entries(some)) {
      const [a, b] = k.split('.'), val = x ?? undefined;
      if (k === 'appearance') c.appearance = val as Appearance; else if (a === 'extras') c.extras[b] = val; else if (b) c.style[a] = { ...(c.style[a] as object | undefined), [b]: val }; else c.style[k] = val;
    }
    return strikeLookWith(v, c as LookChange);
  },
  marked(w) {
    const out: Array<{ at: Wearer; look: string }> = [], own = rowOf(w)?.wears;
    if (typeof own === 'string') out.push({ at: strikeWearer(null), look: own });
    for (const th of disasterThings(w).values()) if (isStrike(th) && th.look?.wears) out.push({ at: strikeWearer(th.id), look: th.look.wears });
    return out;
  },
  read: (w, at) => (at.on === 'project' ? projectStrikeLook(w) : strikeLookOf(strikeOf(w, at.id)?.look)),
  write(tx, at, v, look) { this.writeAll!(tx, [{ at, v, look }]); },
  // (Those that are to look alike written at once. The disasters' command reads every strike of the project anew after
  // each change of the world: as each is written once here, all are read once, by the revision held till the last.)
  writeAll(tx, list) {
    const jobs = new Map<string, { ids: string[]; change: LookChange }>();
    for (const { at, v, look } of list) {
      if (at.on === 'project') { writeRow(tx, v, look); continue; }
      if (!strikeOf(tx.world, at.id)) continue;
      // (Nothing of its own again: a strike has always a look, so it keeps how it looks and is no longer the look's.)
      const change: LookChange = v ? wholeStrikeLook(v, look) : { wears: null }, key = v ? JSON.stringify([settingsOf(v), look]) : '';
      const job = jobs.get(key);
      if (job) job.ids.push(at.id); else jobs.set(key, { ids: [at.id], change });
    }
    const w = tx.world, at = w.revision;
    for (const j of jobs.values()) { tx.recordKernel(setDisasterLooks(w, j.ids, j.change).diffs); w.revision = at; }
    if (jobs.size) w.revision = at + 1;
  },
  words: (n) => (n === 1 ? 'strike' : 'strikes'),
  nameOf: (w, at) => (at.on === 'project' ? 'every new strike' : `"${strikeOf(w, at.id)?.name ?? ''}"`),
});

/** The look with a name that a strike (null: every new one) wears, by its id (null: none, or one no longer there). */
export function wornStrikeLook(w: World, id: string | null): string | null {
  const wears = id ? strikeOf(w, id)?.look?.wears : rowOf(w)?.wears;
  return typeof wears === 'string' && lookNamed(w, wears)?.kind === 'strike' ? wears : null;
}
export const isStrikeLook = (l: NamedLook | undefined): l is NamedLook<StrikeLook> => l?.kind === 'strike';
/** How many strikes wear a look (an attack brushed at once: as many as it holds), and whether every new one does. */
export function strikesWearing(w: World, at: Wearer[]): { n: number; every: boolean } {
  return { n: strikeCount(at.flatMap((x) => (x.on === 'disaster' ? strikeOf(w, x.id) ?? [] : []))), every: at.some((x) => x.on === 'project') };
}

/** What every new strike gets from now on (null: the usual Symbol). Strikes that are there stay as they are. */
export function setProjectStrikeLook(world: World, look: StrikeLook | null, wears: string | null = null): CommandResult {
  const name = look && (lookNamed(world, wears)?.name ?? APPEARANCES.find((a) => a.id === look.appearance)!.name);
  return run(world, look ? `New strikes: ${name}` : 'New strikes as at first', (tx) => writeRow(tx, look, wears));
}
