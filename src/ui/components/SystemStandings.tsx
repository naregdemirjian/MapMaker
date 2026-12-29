// What a star system of a galaxy is beside "held" (D3054): occupied, disputed, in a sphere of influence. Chosen beside the power in
// the options of the Star systems tool and in the system's panel; the 2D map draws it (space/system-standing.ts says what each is).
import * as cmd from '../../domain/commands.ts';
import { compare, fromStore, type Instant } from '../../core-time/index.ts';
import { heldAt, heldBy, type Held, standAs, type StandingKind } from '../../space/system-standing.ts';
import type { SystemStep } from '../../temporal-engine/engine.ts';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { store, useStore } from '../store.ts';
import { placementMode } from './Characters.tsx';

type As = 'held' | StandingKind;
const CHOICES: ReadonlyArray<{ as: As; name: string; title: string }> = [
  { as: 'held', name: 'Held', title: 'Theirs.' },
  { as: 'occupied', name: 'Occupied', title: 'They hold it now, but it stays its owner\'s.' },
  { as: 'disputed', name: 'Disputed', title: 'They claim it too; it stays with who holds it.' },
  { as: 'sphere', name: 'Sphere of influence', title: 'It leans to them without being their ground.' },
];
let chosen: As = 'held';
const nameOf = (id: string): string => store.world?.get('entity', id)?.name ?? '?';
/** Whether a map is a galaxy's: the others have holders alone. */
const galaxy = (spaceId: string): boolean => spaceSettingsOf(store.world?.get('map_space', spaceId))?.catalogue === 'galaxy';
const asNow = (spaceId: string): As => (galaxy(spaceId) ? chosen : 'held');

/** As what the power chosen is to have it (galaxy maps alone); `row`: in a panel, over the choice of the power. */
export function StandingChoice({ testId, row }: { testId: string; row?: boolean }) {
  const s = useStore(); if (!galaxy(s.spaceId)) return null;
  return <label className="inline" style={row ? { marginBottom: 4 } : undefined} title={CHOICES.find((c) => c.as === chosen)!.title}>As
    <select value={chosen} onChange={(e) => { chosen = e.target.value as As; s.notify(); }} data-testid={testId}>{CHOICES.map((c) => <option key={c.as} value={c.as} title={c.title}>{c.name}</option>)}</select>
  </label>;
}
/** What the tool in hand does with a system, in words: "held by Karaz League". */
export function givenWords(spaceId: string, power: string | null): string {
  const as = asNow(spaceId), who = power ? nameOf(power) : '', seen = as === 'held' || store.galaxyMap(spaceId) ? '' : ' (seen on the 2D map)';
  if (as === 'occupied') return (who ? `occupied by ${who}` : 'no longer occupied') + seen;
  if (as === 'disputed') return (who ? `claimed by ${who} too` : 'no longer disputed') + seen;
  if (as === 'sphere') return (who ? `in the sphere of influence of ${who}` : 'in nobody\'s sphere of influence') + seen;
  return who ? `held by ${who}` : 'held by nobody';
}

/** The moment a change made now takes hold. */
function moment(mode: cmd.EditMode): Instant {
  if (mode.kind !== 'new') return mode.t; const ev = store.world?.get('event', mode.eventId); return mode.at ?? (ev ? fromStore(ev.start_day, ev.start_ms) : store.time);
}
/** Why none of the systems asked for can be so. */
function refusal(as: StandingKind, power: string, label: string, now: Held): string {
  const of = label[0].toUpperCase() + label.slice(1), who = power ? nameOf(power) : '';
  if (!power) return as === 'occupied' ? `${of}: not occupied.` : as === 'disputed' ? `${of}: not disputed.` : `${of}: in no sphere of influence.`;
  if (as === 'sphere' || now.entity === power) return `${of}: held by ${who} already.`; if (as === 'occupied' && now.standing?.kind === 'occupied') return `${of}: ${who}'s own.`;
  return as === 'occupied' ? `${of}: held by nobody, so there is no owner to occupy it from. Give it to its owner first.` : `${of}: held by nobody, so there is nobody to dispute it with. Give it to its holder first.`;
}
/** Star systems given to a power ('': nobody) as is chosen: held, or with a standing beside who holds them. Of several, those it makes sense for. */
export function giveSystems(spaceId: string, stars: number[], power: string, label: string): void {
  const as = asNow(spaceId), mode = placementMode(); if (as === 'held' || !store.engine) { store.execute((w) => cmd.holdStars(w, { spaceId, stars, entity: power, mode, label })); return; }
  const t = moment(mode), was = new Map(stars.map((id) => [id, heldAt(store.engine!, spaceId, id, t)])), each = new Map([...was].flatMap(([id, h]) => { const to = standAs(h, as, power); return to ? [[id, to] as const] : []; }));
  if (!each.size) { store.toast(refusal(as, power, label, [...was.values()][0]), 'refusal'); return; }
  const who = power ? nameOf(power) : '', what = `${label[0].toUpperCase()}${label.slice(1)}`, said = !power ? `${what}: ${as === 'occupied' ? 'no longer occupied' : as === 'disputed' ? 'no longer disputed' : 'in no sphere of influence'}` : as === 'occupied' ? `${what} occupied by ${who}` : as === 'disputed' ? `${what} claimed by ${who} too` : `${what} in the sphere of influence of ${who}`;
  store.execute((w) => cmd.holdStars(w, { spaceId, stars: [...each.keys()], entity: '', mode, each, said }));
}

/** What a step of a system's history says beside who holds it; `row`: on a line of its own, in the list of its steps. */
export function StandingOf({ step, row }: { step: SystemStep; row?: boolean }) {
  const { standing } = heldBy(step), e = standing && store.world?.get('entity', standing.other); if (!e) return null;
  return <span className="muted" style={row ? { flexBasis: '100%' } : undefined} data-testid="star-standing" data-kind={standing!.kind}>{row ? '' : ', '}{standing!.kind === 'occupied' ? 'occupying it from ' : standing!.kind === 'disputed' ? 'disputed by ' : 'in the sphere of influence of '}<span className="swatch" style={{ background: e.color }} />{e.name}</span>;
}
/** The last step at a date, for what a system is now. */
export const stepAt = (steps: readonly SystemStep[], t: Instant): SystemStep | undefined => steps.filter((x) => compare(x.t, t) <= 0).pop();
