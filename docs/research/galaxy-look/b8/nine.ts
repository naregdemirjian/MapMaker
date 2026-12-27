// (D3030) The galaxies the finished pictures are compared on (pictures.ts; b9/moving.ts).
/** Nine galaxies in three views each: as it opens (or stands on its start's picture), from the side, close in. */
export const NINE: Record<string, { of: unknown; views: string[] }> = {
  milkyway: { of: null, views: ['50,-60,0', '4,-60,0.3', '50,-60,2.4,14000,9000,0'] },
  m51: { of: { start: 'm51' }, views: ['68,-60,0.18', '4,-60,0.3', '60,-60,2.4,12000,6000,0'] },
  ngc1300: { of: { start: 'ngc1300' }, views: ['-42,-142.8,0.42,0,0,0,-20', '4,-60,0.3', '60,-60,2.2,17000,0,0'] },
  fleecy: { of: { start: 'fleecy' }, views: ['35,-60,0.45,0,0,0,-25', '4,-60,0.3', '50,-60,2.4,9000,5000,0'] },
  sombrero: { of: { start: 'sombrero' }, views: ['6,-60,0.37,0,0,0,-5', '50,-60,0', '12,-60,2.2,16000,0,0'] },
  ragged: { of: { start: 'ragged' }, views: ['50,-60,0.4', '3,-60,0.5', '50,-60,2.2,2000,1000,0'] },
  starburst: { of: { start: 'starburst' }, views: ['10,-60,0.5,0,0,0,25', '60,-60,0.2', '8,-60,2.2,2000,0,0'] },
  ngc891: { of: { start: 'ngc891' }, views: ['0.5,-60,0.36', '50,-60,0', '1,-60,2.4,12000,0,0'] },
  hand: { of: { rings: [{ where: 1 }], strokes: [{ what: 'birth', size: 3000, strength: 0.6, spiral: [14000, 40000, 0.6, 14] }] }, views: ['50,-60,0', '3,-60,0.3', '50,-60,2.4,20000,12000,0'] },
};
