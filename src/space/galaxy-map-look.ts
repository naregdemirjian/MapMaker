// How each design of a galaxy's 2D map is set (D3063). Whatever a design does by itself (how many single systems it shows, how
// strongly the galaxy, how it is engraved) has a control here, a knob. Each design has them at its own best (galaxy-map-designs.ts,
// `MapDesign.knobs`); what is set otherwise is kept with the map's look (sky-look.ts), for each design by itself, and only that:
// a map with nothing set has every design as it is.

/** A rule of a design with its control: what it is called there, what it does, the design's own best, how far it goes (from `least`, 0, to `most`, 1), and how its value is said (a share: 35 %; how much nearer than the whole galaxy: 4 ×; how many: 3). */
export interface Knob { key: string; name: string; hint: string; best: number; least?: number; most?: number; step?: number; as?: 'share' | 'nearer' | 'count' }
/** What was set: by design, by knob. */
export type MapLooks = Record<string, Record<string, number>>;
/** A design's knobs as they are now, each by its key. */
export type Look = Readonly<Record<string, number>>;
type Knobbed = { id: string; knobs: readonly Knob[] };

/** The knobs all designs have, at one design's own best: how many of the single systems show with the whole galaxy in sight (of 1), and how much nearer the map is when all do (doublings); how many names (0.5: as the design has them); how strongly the galaxy shows, and the powers' grounds (1: as the design has it). Then what more it has. */
export const knobsOf = (best: { systems: number; soon: number; names?: number; galaxy?: number; powers?: number }, more: readonly Knob[] = []): readonly Knob[] => [
  { key: 'systems', name: 'Single systems', hint: 'How many of the star systems show while the whole galaxy is in sight. Capitals and the system chosen always do', best: best.systems },
  { key: 'soon', name: 'All of them at', hint: 'The others come in as the map is brought nearer: how near it is when all of them are there', best: best.soon, most: 6, step: 0.25, as: 'nearer' },
  { key: 'names', name: 'Names', hint: 'None at all; the powers and their capitals alone; or more, up to all that find room', best: best.names ?? 0.5 },
  { key: 'galaxy', name: 'The galaxy', hint: 'How strongly the galaxy itself shows', best: best.galaxy ?? 1, most: 2, step: 0.05 },
  ...more,
  { key: 'powers', name: 'The powers’ grounds', hint: 'How strongly the powers’ grounds are tinted; their borders stay', best: best.powers ?? 1, most: 2, step: 0.05 },
];
/** A knob of how many of some things there are, the most telling first. */
export const many = (key: string, name: string, hint: string, best: number, most = best): Knob => ({ key, name, hint, best, most, step: 1, as: 'count' });
/** A knob of a strength: 0 leaves it out, 1 is as the design has it. */
export const strength = (key: string, name: string, hint: string, best = 1, most = 2): Knob => ({ key, name, hint, best, most, step: 0.05 });

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
/** A design's knobs as they are with what was set. */
export function lookOf(d: Knobbed, set: MapLooks | null | undefined): Look { const own = set?.[d.id], out: Record<string, number> = {}; for (const k of d.knobs) { const v = own?.[k.key]; out[k.key] = v === undefined ? k.best : clamp(v, k.least ?? 0, k.most ?? 1); } return out; }
/** What tells one setting of a design from another (nothing set: nothing), for what is kept of a drawing. */
export const lookKey = (d: Knobbed, set: MapLooks | null | undefined): string => { const own = set?.[d.id]; return own ? d.knobs.flatMap((k) => (own[k.key] === undefined ? [] : [`${k.key}${own[k.key]}`])).join() : ''; };
/** Whether a design is as it is by itself. */
export const asItIs = (id: string, set: MapLooks | null | undefined): boolean => !set?.[id];

/** The settings with one knob of a design set (undefined, or the design's own best: as the design has it); without a key all of it as the design has it. Nothing set at all: undefined. */
export function withKnob(set: MapLooks | null | undefined, d: Knobbed, key?: string, value?: number): MapLooks | undefined {
  const { [d.id]: had, ...rest } = set ?? {}, own = key === undefined ? {} : { ...had, [key]: value }; if (key !== undefined && (value === undefined || value === d.knobs.find((k) => k.key === key)?.best)) delete own[key];
  return mapLooksOf({ ...rest, [d.id]: own });
}
/** The settings as kept, made whole: what is no number goes, and so does a design nothing is set of (how far each knob goes is its design's: `lookOf`). */
export function mapLooksOf(o: unknown): MapLooks | undefined {
  const table = (v: unknown): Array<[string, unknown]> => (v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v).filter(([k]) => /^[a-z0-9-]{1,40}$/.test(k)).slice(0, 40) : []), out: MapLooks = {};
  for (const [id, v] of table(o)) { const own = table(v).flatMap(([k, n]) => (typeof n === 'number' && Number.isFinite(n) ? [[k, clamp(n, -1e6, 1e6)] as const] : [])); if (own.length) out[id] = Object.fromEntries(own); } return Object.keys(out).length ? out : undefined;
}
/** How a knob's value is said. */
export const saysKnob = (k: Knob, v: number): string => (k.as === 'count' ? ((k.most ?? 1) < 2 ? (Math.round(v) ? 'on' : 'off') : `${Math.round(v)} of ${k.most}`) : k.as === 'nearer' ? `${(2 ** v).toFixed(v < 2 && v % 1 ? 1 : 0)} × nearer` : `${Math.round(100 * v)} %`);

/** How large a share of the single systems shows, by how much nearer than the whole galaxy the map is (doublings; `MapDrawn`): from the design's share, more and more, to all of them. */
export function shareShown(look: Look, nearer: number): number { const { systems: s = 1, soon = 0 } = look; if (s >= 1 || nearer >= soon) return 1; const t = clamp((nearer - WHOLE) / Math.max(soon - WHOLE, 1e-6), 0, 1); return s + (1 - s) * t ** 1.6; }
/** How large a system is drawn that comes in at a share (0: not yet; 1: whole), where `share` of them are there: the last to come grow. */
export const grownAt = (at: number, share: number): number => clamp((share * (1 + COMING) - at) / COMING, 0, 1);
const COMING = 0.08;
/** So little nearer (doublings) it is still the whole galaxy that is in sight. */
const WHOLE = 0.1;
