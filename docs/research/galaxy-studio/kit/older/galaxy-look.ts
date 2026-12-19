// The judging kit's preview of decision 1 (D907): see galaxy.ts beside this. A marked older galaxy's shape is kept apart
// from the same galaxy as the app draws it, so that the renderer never mixes their maps, clouds or exposures.
import * as app from '../../../../../src/space/galaxy-look.ts';
import { isOlder4 } from './galaxy.ts';

export * from '../../../../../src/space/galaxy-look.ts';

export const galaxyShapeKey = (g: Parameters<typeof app.galaxyShapeKey>[0]): string => app.galaxyShapeKey(g) + (isOlder4(g) ? '|older4' : '');
