// The designs of a galaxy's 2D map (D3041, D3045; made over in D3063 to D3071). What a design says: galaxy-map-design.ts. Each has a
// file of its own; the Celestial plate's is galaxy-map-relief.ts, for it took the Relief's place.
import { ANTIQUE } from './galaxy-map-antique.ts';
import { ATLAS } from './galaxy-map-atlas.ts';
import { COMMAND } from './galaxy-map-command.ts';
import type { MapDesign } from './galaxy-map-design.ts';
import { LUMINOUS } from './galaxy-map-luminous.ts';
import { PHOTOGRAPH } from './galaxy-map-photograph.ts';
import { RELIEF } from './galaxy-map-relief.ts';
import { ROUTE } from './galaxy-map-route.ts';
import { SCHEMATIC } from './galaxy-map-schematic.ts';

/** All of them, in the order they are offered; a map without a choice shows the first. */
export const DESIGNS: readonly MapDesign[] = [LUMINOUS, ATLAS, PHOTOGRAPH, RELIEF, ANTIQUE, COMMAND, ROUTE, SCHEMATIC];
export const designOf = (id: string | undefined): MapDesign => DESIGNS.find((d) => d.id === id) ?? DESIGNS[0];
