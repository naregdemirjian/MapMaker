// The app's own space maps (the solar system, D113; the galaxy, D116), drawn by its own renderer into a picture, for
// the concept's 'zoom out' frames: the globe hands over to these maps as the camera pulls back.
import { spaceScene } from '../../../../src/space/scene.ts';
import { makeSpaceView } from '../../../../src/space/space-view.ts';
import { SpaceRenderer } from '../../../../src/space/space-renderer.ts';
import { presetLook, DEFAULT_SKY } from '../../../../src/space/sky-look.ts';
import { DEFAULT_GALAXY } from '../../../../src/space/galaxy.ts';
import { daysFromCivil } from '../../../../src/core-time/calendar.ts';

/** Draws a space map: `kind` 'solar' or 'galaxy'; `cam`: the app's camera (lon, lat, zoom, rotation, target). */
export function drawSpaceMap(W, H, kind, cam, look = null, date = [2026, 12, 10]) {
  const t = { day: daysFromCivil(...date), ms: 0 };
  const settings = kind === 'solar' ? { catalogue: 'solar', scale: 'compressed' } : { catalogue: 'galaxy', galaxy: DEFAULT_GALAXY };
  const scene = spaceScene(settings, t);
  const view = makeSpaceView({ projection: 'equirectangular', rotation: 0, ...cam }, W, H, scene.radius);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  new SpaceRenderer().render(ctx, view, scene.cat, {
    transparent: false, grid: true, dropLines: !!scene.dropLines, names: 'auto', rings: scene.rings, axisLabel: scene.axisLabel,
    orbits: scene.orbits, realmReach: scene.realmReach, dust: scene.dust, armNames: scene.armNames,
    look: look ? presetLook(look) : DEFAULT_SKY,
  });
  return c;
}
