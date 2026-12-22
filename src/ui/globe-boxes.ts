// Where the map's flat pictures for the globe lie (D445): pure, for the tests. A picture is equirectangular, of a box
// of longitudes and latitudes (degrees: west, south, east, north; west may be below -180), at so many pixels a radian.
const RAD = Math.PI / 180;

/** A flat picture's place on the globe. */
export interface Placed { box: [number, number, number, number]; round: boolean; perRad: number; canvas: { width: number; height: number } }

/** A place on the picture (pixels) as a longitude and latitude (degrees). */
export const flatToLonLat = (m: Placed, x: number, y: number): [number, number] => {
  const lonMid = (m.box[0] + m.box[2]) / 2, latMid = (m.box[1] + m.box[3]) / 2;
  return [lonMid + (x - m.canvas.width / 2) / m.perRad / RAD, latMid - (y - m.canvas.height / 2) / m.perRad / RAD];
};

/**
 * The size of a picture of a box at so many pixels a radian, within what the card takes (8,192 a side) and a budget of
 * pixels: the pixels a radian it gets, and its width and height.
 */
export function pictureSize(box: [number, number, number, number], round: boolean, perRad: number, most = 16e6): { perRad: number; width: number; height: number } {
  const w = (round ? 360 : box[2] - box[0]) * RAD, h = (box[3] - box[1]) * RAD;
  let k = Math.min(perRad, 8192 / w, 8192 / h, Math.sqrt(most / (w * h)));
  const width = Math.max(2, Math.ceil(w * k)), height = Math.max(2, Math.ceil(h * k));
  // (All the way round: exactly, so that its two ends meet.)
  if (round) k = width / (2 * Math.PI);
  return { perRad: k, width, height };
}

/** Whether a picture's box holds all of what is in view (longitudes compared round the globe). */
export function holds(m: Pick<Placed, 'box' | 'round'>, fp: { west: number; east: number; south: number; north: number; round: boolean }): boolean {
  if (fp.south < m.box[1] - 1e-6 || fp.north > m.box[3] + 1e-6) return false;
  if (m.round) return true;
  if (fp.round) return false;
  // (Its west turned to within a turn east of the picture's.)
  const shift = -Math.floor((fp.west - m.box[0] + 1e-6) / 360) * 360;
  return fp.east + shift <= m.box[2] + 1e-6;
}

/**
 * (D1012) What is drawn next as the globe's map follows the project (`now`: the key of the map as it stands; `world`, `view`:
 * the keys its two pictures were drawn at). While the date moves (`moves`: played or dragged) one picture is drawn after
 * the other, each of the newest date: the whole world's, or `close` in, what is in view alone. Nothing is drawn while the
 * camera is held or glides (`held`), so that turning the globe stays smooth.
 *   'done'  the globe shows the map as it stands    'wait'   later: the camera is held, or the next date is awaited
 *   'view'  what is in view alone, quickly          'world'  the whole world's, then what is in view, sharp
 */
export function mapNext(o: { now: string; world: string; view: string; moves: boolean; close: boolean; held: boolean }): 'done' | 'wait' | 'view' | 'world' {
  const quick = o.moves && o.close;
  if (o.now === (quick ? o.view : o.world)) return o.moves ? 'wait' : 'done';
  return o.held ? 'wait' : quick ? 'view' : 'world';
}

/** Whether a place lies in a picture's box (where its names are the ones to draw). */
export function inBox(m: Pick<Placed, 'box' | 'round'>, lon: number, lat: number): boolean {
  if (lat < m.box[1] || lat > m.box[3]) return false;
  if (m.round) return true;
  const l = m.box[0] + ((((lon - m.box[0]) % 360) + 360) % 360);
  return l <= m.box[2];
}

