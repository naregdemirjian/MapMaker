// "My looks" for disasters, missiles and placed conditions (D13009, the disasters overhaul's step 6): a look of one's
// own, saved with a name from a thing's panel and given again. The looks are kept by the Looks area's store as it is
// (`looks-store.ts`, D7004): each kind of thing here is one `LookKind` beside their `STRIKE_LOOK` (a nuclear strike's
// looks are theirs: used as they are). A disaster wears its look by the mark its look has always had (`wears`): the
// look changed in their page is carried to all that wear it. A missile and a placed condition take a look as a recipe
// (no mark: it is theirs from then on).
import { setDisasterLooks, updateFieldSource, type CommandResult } from './commands.ts';
import type { Tx, World } from '../world-model/world.ts';
import { DISASTERS, styleAfter, type DisasterId, type LookChange } from './disasters.ts';
import { APPEARANCES, appearanceChecked, coloursOf, extrasOf, partsOf, type Appearance, type LookExtras, type LookStyle } from './disaster-looks.ts';
import { disasterThings, type DisasterThing } from './disaster-things.ts';
import { lookKind, lookNamed, looksOf, makeLook, wearLook, deleteNamedLook, type LookKind, type NamedLook, type Wearer } from './looks-store.ts';
import { STRIKE_LOOK, strikeWearer } from './strike-look-commands.ts';
import { missileOf, missileStyleAfter, missileStyleChecked, type MissileStyle } from './missile-looks.ts';
import { setMissileLooks } from './missile-look-commands.ts';
import { conditionLookChecked, conditionLookOf, conditionOf, conditionPatch, type ConditionLook } from './condition-looks.ts';

/** A disaster's look, whole (as a strike's): which ready-made one, what is shown with it, its settings. */
export interface KindLook { appearance: Appearance; extras: LookExtras; style: LookStyle }
export type OtherKind = Exclude<DisasterId, 'nuclear' | 'bombardment'>;

const PLAIN = ['sign', 'size', 'byYield', 'colour', 'stays', 'yieldText', 'trueSize', 'area', 'arrive', 'arriveSeconds', 'shake', 'waves', 'waveReach', 'waveColour', 'flash', 'glow', 'disc', 'faint', 'image',
  'playSeconds', 'fireColour', 'cloudColour', 'groundColour', 'larger'] as const satisfies ReadonlyArray<keyof LookStyle>;

function kindLookOf(v: unknown, kind: DisasterId): KindLook | null {
  if (!v || typeof v !== 'object' || typeof (v as { appearance?: unknown }).appearance !== 'string') return null;
  const o = appearanceChecked(v as Record<string, unknown>, kind);
  return o.appearance ? { appearance: o.appearance, extras: o.extras ?? {}, style: o.style ?? {} } : null;
}
/** The change that makes any disaster of the kind look as this and nothing else: every setting said. */
function wholeChange(l: KindLook, kind: DisasterId, wears: string | null): LookChange {
  const style: Record<string, unknown> = {};
  for (const k of PLAIN) style[k] = l.style[k];
  style.parts = Object.fromEntries(partsOf(kind).map((p) => [p.id, l.style.parts?.[p.id]]));
  return { appearance: l.appearance, extras: Object.fromEntries(extrasOf(kind, 'realistic').map((x) => [x.id, !!(l.extras as Record<string, unknown>)[x.id]])), style: style as LookChange['style'], wears };
}
function settingsOf(l: KindLook, kind: DisasterId): Record<string, unknown> {
  const out: Record<string, unknown> = { appearance: l.appearance };
  for (const x of extrasOf(kind, 'realistic')) out[`extras.${x.id}`] = !!(l.extras as Record<string, unknown>)[x.id];
  for (const k of PLAIN) out[k] = l.style[k] ?? null;
  for (const p of partsOf(kind)) out[`parts.${p.id}`] = l.style.parts?.[p.id] ?? null;
  return out;
}

const made = new Map<string, LookKind<KindLook>>();
/** The looks of one kind of disaster (not the nuclear strike: `STRIKE_LOOK`), as looks with names. */
export function disasterLookKind(kind: OtherKind): LookKind<KindLook> {
  const had = made.get(kind);
  if (had) return had;
  const mine = (th: DisasterThing | undefined): th is DisasterThing => !!th && th.kind === kind && !th.look?.flat;
  const of = (w: World, id: string) => { const th = disasterThings(w).get(id); return mine(th) ? th : null; };
  const one = DISASTERS.find((d) => d.id === kind)!.name.toLowerCase();
  const k = lookKind<KindLook>({
    id: `disaster-${kind}`,
    clean: (v) => kindLookOf(v, kind),
    settings: (v) => settingsOf(v, kind),
    over(v, some) {
      const c: { appearance?: Appearance; extras: Record<string, unknown>; style: Record<string, unknown> } = { extras: {}, style: {} };
      for (const [n, x] of Object.entries(some)) {
        const [a, b] = n.split('.'), val = x ?? undefined;
        if (n === 'appearance') c.appearance = val as Appearance; else if (a === 'extras') c.extras[b] = val; else if (b) c.style[a] = { ...(c.style[a] as object | undefined), [b]: val }; else c.style[n] = val;
      }
      return kindLookOf({ appearance: c.appearance ?? v.appearance, extras: { ...v.extras, ...c.extras }, style: styleAfter(v.style, c.style as LookChange['style']) }, kind)!;
    },
    marked(w) {
      const out: Array<{ at: Wearer; look: string }> = [];
      for (const th of disasterThings(w).values()) if (mine(th) && th.look?.wears) out.push({ at: { on: 'disaster', id: th.id }, look: th.look.wears });
      return out;
    },
    read: (w, at) => (at.on === 'disaster' ? kindLookOf(of(w, at.id)?.look, kind) : null),
    write(tx, at, v, look) { this.writeAll!(tx, [{ at, v, look }]); },
    // (As the strike's: those that are to look alike written at once, the disasters read once.)
    writeAll(tx, list) {
      const jobs = new Map<string, { ids: string[]; change: LookChange }>();
      for (const { at, v, look } of list) {
        if (at.on !== 'disaster' || !of(tx.world, at.id)) continue;
        const change: LookChange = v ? wholeChange(v, kind, look) : { wears: null }, key = v ? JSON.stringify([settingsOf(v, kind), look]) : '';
        const job = jobs.get(key);
        if (job) job.ids.push(at.id); else jobs.set(key, { ids: [at.id], change });
      }
      const w = tx.world, at = w.revision;
      for (const j of jobs.values()) { tx.recordKernel(setDisasterLooks(w, j.ids, j.change).diffs); w.revision = at; }
      if (jobs.size) w.revision = at + 1;
    },
    words: (n) => (n === 1 ? one : `${one}s`),
    nameOf: (w, at) => `"${of(w, at.id)?.name ?? ''}"`,
  });
  made.set(kind, k);
  return k;
}
// (Every kind known from the start: a look of any of them in a project can be read, renamed and deleted.)
for (const d of DISASTERS) if (d.id !== 'nuclear' && d.id !== 'bombardment') disasterLookKind(d.id as OtherKind);

/** The kind of look a disaster takes: the strike's own (the Looks area's), or its kind's. */
export const lookKindOfDisaster = (kind: DisasterId): LookKind<KindLook> | null => (kind === 'nuclear' ? (STRIKE_LOOK as unknown as LookKind<KindLook>) : kind === 'bombardment' ? null : disasterLookKind(kind));
/** What wears a disaster's look. */
export const disasterWearer = (kind: DisasterId, id: string): Wearer => (kind === 'nuclear' ? strikeWearer(id) : { on: 'disaster', id });
/** A disaster's look as it stands, to be saved (null: it has no ready-made look). */
export const lookToSave = (th: DisasterThing): KindLook | null => kindLookOf(th.look, th.kind);
/** The look of one's own a disaster wears (null: none, or one no longer there). */
export function wornBy(w: World, th: DisasterThing): string | null {
  const id = th.look?.wears, k = lookKindOfDisaster(th.kind);
  return id && k && lookNamed(w, id)?.kind === k.id ? id : null;
}

/** A missile's look as a look with a name: a recipe, given and from then on the missile's own. */
export const MISSILE_LOOK = lookKind<MissileStyle>({
  id: 'missile',
  clean: (v) => { const s = missileStyleChecked(v); return s.missile ? s : null; },
  settings: (v) => ({ missile: v.missile, trail: v.trail ?? null, head: v.head ?? null, path: v.path ?? null, ring: v.ring ?? null, launch: v.launch ?? null }),
  over: (v, some) => missileStyleChecked(missileStyleAfter({ ...v }, Object.fromEntries(Object.entries(some).map(([k, x]) => [k, k === 'path' || k === 'ring' || k === 'launch' ? x !== false : x ?? null])))),
  marked: () => [],
  read: (w, at) => { const m = at.on === 'feature' ? missileOf(w, at.id) : null; return m?.look ? m.style : null; },
  write(tx, at, v) { if (v && at.on === 'feature' && missileOf(tx.world, at.id)) tx.recordKernel(setMissileLooks(tx.world, [at.id], wholeMissile(v)).diffs); },
  words: (n) => (n === 1 ? 'missile' : 'missiles'),
  nameOf: (w, at) => `"${missileOf(w, at.id)?.name ?? ''}"`,
});
/** The change that makes a missile look as this and nothing else. */
export const wholeMissile = (v: MissileStyle) => ({ missile: v.missile ?? null, trail: v.trail ?? null, head: v.head ?? null, path: v.path !== false, ring: v.ring !== false, launch: v.launch !== false });

/** A placed condition's look as a look with a name: a recipe. */
export const CONDITION_LOOK = lookKind<ConditionLook>({
  id: 'condition',
  clean: conditionLookChecked,
  settings: (v) => ({ shown: v.shown, colour: v.colour ?? null, name: !!v.name }),
  over: (v, some) => conditionLookChecked({ ...v, ...Object.fromEntries(Object.entries(some).map(([k, x]) => [k, x ?? undefined])) })!,
  marked: () => [],
  read: (w, at) => { const c = at.on === 'feature' ? conditionOf(w, at.id) : null; return c ? conditionLookOf(c.source) : null; },
  write(tx: Tx, at, v) { const c = v && at.on === 'feature' ? conditionOf(tx.world, at.id) : null; if (c && v) tx.recordKernel(updateFieldSource(tx.world, at.id, conditionPatch(c.type, v)).diffs); },
  words: (n) => (n === 1 ? 'condition' : 'conditions'),
  nameOf: (w, at) => `"${conditionOf(w, at.id)?.name ?? ''}"`,
});

/**
 * Our kinds of looks with a name for a list (the Looks page's Library, should it list them: see our page, "Neighbours"):
 * every disaster's but the strike's, which is the Looks area's own, then missiles' and conditions'.
 */
const MANY: Record<string, string> = { earthquake: 'Earthquakes', volcano: 'Volcanic eruptions', flood: 'Floods', wildfire: 'Wildfires', meteor: 'Meteor impacts', drought: 'Droughts', accident: 'Nuclear accidents' };
export function ownLookKinds(): Array<{ kind: LookKind<unknown>; name: string }> {
  const out: Array<{ kind: LookKind<unknown>; name: string }> = [];
  for (const d of DISASTERS) if (d.id !== 'nuclear' && d.id !== 'bombardment') out.push({ kind: disasterLookKind(d.id as OtherKind) as unknown as LookKind<unknown>, name: MANY[d.id] ?? d.name });
  out.push({ kind: MISSILE_LOOK as unknown as LookKind<unknown>, name: 'Missiles' }, { kind: CONDITION_LOOK as unknown as LookKind<unknown>, name: 'Conditions' });
  return out;
}

/** A look saved from a thing, which wears it at once where its kind keeps marks. Its id. */
export function saveOwnLook<V>(world: World, kind: LookKind<V>, name: string, value: V, wearer?: Wearer): CommandResult<string> { return makeLook(world, kind, name, value, wearer); }
/** A look of one's own given to things. */
export function giveOwnLook(world: World, id: string, to: Wearer[]): CommandResult { return wearLook(world, id, to); }
export { looksOf as ownLooksOf, deleteNamedLook as deleteOwnLook, lookNamed as ownLookNamed };
export type { NamedLook, LookKind, Wearer };
export const usualNameFor = (kind: DisasterId | 'missile' | 'condition', appearance: string): string => `${kind === 'missile' ? 'Missile' : kind === 'condition' ? 'Condition' : DISASTERS.find((d) => d.id === kind)!.name}: ${(APPEARANCES.find((a) => a.id === appearance)?.name ?? appearance).toLowerCase()}`;
/** The colours a look of one's own of a kind can change (for its small picture). */
export const coloursFor = (kind: DisasterId) => coloursOf(kind);
