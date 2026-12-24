// (D6011) How much room a look's frame takes round the picture, by the frame's name (`frame.kind`). Plain
// arithmetic on a look's values, so that the screen (`StarMapView`), the furniture and a shot's date all ask the
// same question the same way. A new frame adds one entry here (and its drawing in render-engine/star-templates.ts).
import { frameInset } from './atlas-index.ts';

/** Reads one value of a look (`Look.get`, or a stored look over its theme). */
export type LookReader = (key: string) => unknown;

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** For each frame: how far in from the picture's edge its inner line stands (design pixels). */
export const FRAME_ROOMS: Record<string, (get: LookReader) => number> = {
  atlas: (get) => frameInset('atlas', num(get('frame.margin')), num(get('frame.band'))),
  // The chart's frame: the parchment round it and its ticked band.
  chart: (get) => Math.max(0, num(get('frame.margin'))) + Math.max(0, num(get('frame.band'))),
  // (D6015) The display's frame: only the room its corner marks stand in from the edge.
  display: (get) => Math.max(0, num(get('frame.margin'))),
  // (D6018) The diagram's frame draws nothing round the sheet: it only gives the panels its own hand.
  diagram: () => 0,
  // (D6019) The survey's frame draws nothing round the sheet either: plain panels in its own hand.
  survey: () => 0,
};

/** The room the look's frame takes (design pixels); 0 where it has none. */
export function frameRoomOf(get: LookReader): number {
  const room = hasFrame(get) ? FRAME_ROOMS[String(get('frame.kind'))] : null;
  return room ? Math.max(0, room(get)) : 0;
}

/** Whether the look has a frame at all. */
export function hasFrame(get: LookReader): boolean {
  return Object.prototype.hasOwnProperty.call(FRAME_ROOMS, String(get('frame.kind') ?? ''));
}
