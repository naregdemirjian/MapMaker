// (D4025) A planet's second star, as the Planet Studio adds it, moves it and takes it away. The description holds one
// star or two (D152): both close together with the planet round the two, or the second far off beside the one the
// planet goes round. Nothing here is asked of a planet with one star, whose description stays as it was.
import type { PlanetDefinition } from '../planet/model/definition.ts';
import { besideReach } from '../globe3d/bodies.ts';

/** How far off a second star is put when it is first set far off (times the Earth's distance from the Sun). */
const FAR_AU = 100;

/**
 * The nearest a far second star can be: nearer, it would pull the planet away from its own star. The same rule the
 * globe places it by (`pairSystem`), so that it stands there where the studio says.
 */
export function nearestFar(d: PlanetDefinition): number {
  const a = d.star.stars[0].massSun, b = d.star.stars[1]?.massSun ?? a / 2;
  return Math.max(1, d.orbit.semiMajorAu / Math.max(0.05, besideReach(0, b / (a + b))));
}

/** A second star beside the first, half as heavy (as the description fills one in that is missing), the planet round both. In place. */
export function addSecondStar(d: PlanetDefinition): void {
  const first = d.star.stars[0];
  d.star.arrangement = 'circumbinary';
  d.star.stars = [first, { massSun: Math.max(0.1, Number((first.massSun / 2).toPrecision(3))) }];
}

/** The second star taken away: the description as one that never had it. In place. */
export function removeSecondStar(d: PlanetDefinition): void {
  d.star.arrangement = 'single';
  d.star.stars = d.star.stars.slice(0, 1);
  delete d.star.companionAu;
}

/** Where the second star stands: close to the first (the planet round both), or far off. In place. */
export function placeSecondStar(d: PlanetDefinition, where: 'circumbinary' | 'companion'): void {
  d.star.arrangement = where;
  if (where === 'companion') d.star.companionAu = Number(Math.max(FAR_AU, nearestFar(d) * 1.01).toPrecision(3));
  else delete d.star.companionAu;
}
