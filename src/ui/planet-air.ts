// (D4027) The gases of a planet's air as the Planet Studio sets them: each a share of the whole air, nitrogen the rest
// (AtmosphereSpec). Together they are never more than the air there is: a gas goes up only as far as the others leave room.
import type { PlanetDefinition } from '../planet/model/definition.ts';

export type Gas = 'co2' | 'ch4' | 'o2' | 'ar';
const GASES: readonly Gas[] = ['co2', 'ch4', 'o2', 'ar'];

/** The least methane, oxygen or argon their sliders go down to: a tenth of a part in a million. Their lowest place is none at all. */
export const GAS_LEAST = 1e-7;

/** What all the gases but one take of the air. */
const others = (d: PlanetDefinition, but?: Gas): number => GASES.reduce((s, g) => (g === but ? s : s + d.atmosphere[g]), 0);

/** Nitrogen's share of the air (0 to 1): what the others leave. */
export const nitrogenOf = (d: PlanetDefinition): number => Math.max(0, 1 - others(d));

/** A gas set to a share of the air (0 to 1), or to as much as there is room for. In place. */
export function setGas(d: PlanetDefinition, gas: Gas, v: number): void {
  const room = Math.max(0, 1 - others(d, gas));
  // (Carbon dioxide just as given, as ever.)
  d.atmosphere[gas] = Math.min(room, gas === 'co2' ? v : v <= GAS_LEAST * 1.05 ? 0 : Number(v.toPrecision(4)));
}
