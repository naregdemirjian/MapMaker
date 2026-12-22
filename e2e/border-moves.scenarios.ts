// The scenarios of the border moves' yardstick (docs/research/borders/PLAN.md, sections 2 and 8; D9001): small
// histories on simple shapes, as plain data. `e2e/border-moves.e2e.ts` builds each with the app's own commands on
// land and dates of its own, plays it and reads the picture.
//
// A scenario's land is a box 12 wide and 5 high (degrees). Land is a list of pieces: a rectangle [x0, y0, x1, y1],
// or an outline [x, y, x, y, ...] of more than two corners. Dates are days after the scenario's own first day.

export type Piece = number[];
export interface Moving {
  style: 'border' | 'advance' | 'fade' | 'dissolve';
  easing?: 'linear' | 'smooth';
  /** A length set by hand: for so many days, or until a day. Neither: through its event. */
  forDays?: number; until?: number;
  /** Recorded "until the next one I record" (D86). */
  next?: boolean;
  /** Where an expansion starts, in the box. */
  origin?: [number, number];
}
export interface Change {
  at: number;
  owner: string | null;
  land: Piece[];
  /** The lasting event it is drawn into (its number in `events`); none: an event of its own on its day, without an end. */
  ev?: number;
  /** Recorded as moving. */
  tr?: Moving;
  /** One change that divides `from`'s land among several (the app's "Divide land"). */
  divide?: { from: string; zones: Array<{ owner: string; land: Piece[] }> };
}
export type Play =
  | { clock: 'working' }
  | {
    clock: 'film'; mode: 'all' | 'recorded'; timing: 'seconds' | 'event'; seconds: number;
    /** Days of story in a second of film. */
    dps: number;
    restyle?: boolean; ease?: 'linear' | 'smooth' | 'hold';
    /** How the film moves the changes it animates (else an advancing front). */
    style?: 'border' | 'advance' | 'dissolve' | 'fade';
    /** The film's first and last day (else a little before the first change and after the last). */
    from?: number; to?: number;
  };
export type Edit =
  | { op: 'move'; change: number; to: number }
  | { op: 'delete'; change: number }
  | { op: 'insert'; change: Change }
  | { op: 'eventEnd'; ev: number; to: number | null }
  | { op: 'undo' };
export interface Scenario {
  name: string;
  kind: 'Fault' | 'Timing' | 'Land' | 'Owners' | 'How it moves' | 'Clock' | 'Editing' | 'By lot';
  /** A length is set by hand somewhere in it (rule 3 need not hold there before step 3). */
  hand?: boolean;
  start: Array<{ owner: string; land: Piece[] }>;
  events?: Array<{ start: number; end: number | null; seconds?: number }>;
  changes: Change[];
  plays: Play[];
  /** Made after the first measuring; then it is measured again. */
  edits?: Edit[];
  /** Its box lies across the 180th meridian. */
  dateLine?: boolean;
  /**
   * Nothing in it follows on from anything closely, and its fronts start from a plain border with their owners' land:
   * the planner (D9002) and the new starts (D9003) must leave its picture as it was, to the pixel.
   */
  pin?: boolean;
}

/** The owners a scenario may use, with their colours (far apart, so a pixel's owner can be read from its colour). */
export const OWNERS: Record<string, string> = { W: '#3b6fb5', M: '#9aa08a', E: '#b5483b', N: '#3f9a4a', S: '#8a4fb0', T: '#d0a020' };

const R = (x0: number, y0: number, x1: number, y1: number): Piece => [x0, y0, x1, y1];
/** West, Middle (eight wide) and East, side by side. */
const ROW: Scenario['start'] = [{ owner: 'W', land: [R(0, 0, 2, 5)] }, { owner: 'M', land: [R(2, 0, 10, 5)] }, { owner: 'E', land: [R(10, 0, 12, 5)] }];
/** The same with North along the top. */
const ROW_N: Scenario['start'] = [{ owner: 'W', land: [R(0, 0, 2, 4)] }, { owner: 'M', land: [R(2, 0, 10, 4)] }, { owner: 'E', land: [R(10, 0, 12, 4)] }, { owner: 'N', land: [R(0, 4, 12, 5)] }];
/** Strip k of Middle (1 to 4), or strips k to k2. */
const strip = (k: number, k2 = k): Piece => R(2 * k, 0, 2 * k2 + 2, 5);
const STAGE: Moving = { style: 'border', easing: 'smooth' };
const LIN: Moving = { style: 'border', easing: 'linear' };
const WORK: Play = { clock: 'working' };
const film = (dps: number, more: Partial<Extract<Play, { clock: 'film' }>> = {}): Play => ({ clock: 'film', mode: 'all', timing: 'seconds', seconds: 1.5, dps, ...more });
/** A year in ten seconds; forty years in ten seconds. */
const SLOW = 36.5, FAST = 1460;
/** Four plain steps westward to eastward, `gap` days apart. */
const steps = (gap: number, owner = 'W', tr?: Moving, ev?: number): Change[] => [1, 2, 3, 4].map((k) => ({ at: (k - 1) * gap, owner, land: [strip(k)], ...(tr ? { tr } : {}), ...(ev !== undefined ? { ev } : {}) }));

export function named(): Scenario[] {
  const s: Scenario[] = [];
  const add = (x: Scenario) => { s.push(x); };

  // ---- the faults of the plan's section 1
  add({ name: 'Four steps of one advance, stages of one event (picture 1)', kind: 'Fault', start: ROW, events: [{ start: 0, end: 120 }], changes: steps(30, 'W', STAGE, 0), plays: [WORK] });
  add({ name: 'Four plain steps, every change animated, a slow film (picture 3)', kind: 'Fault', start: ROW, changes: steps(30), plays: [film(SLOW)] });
  add({ name: 'Four plain steps, every change animated, a fast film (picture 2)', kind: 'Fault', start: ROW, changes: steps(30), plays: [film(FAST)] });
  add({
    name: 'A slow change cut into by a later one (picture 4)', kind: 'Fault', hand: true, start: ROW, events: [{ start: 0, end: 180 }],
    changes: [
      { at: 0, owner: 'W', land: [strip(1, 2)], ev: 0, tr: { ...STAGE, forDays: 30 } },
      { at: 0, owner: 'E', land: [strip(3, 4)], ev: 0, tr: { ...STAGE, forDays: 120 } },
      { at: 60, owner: 'W', land: [strip(3)], ev: 0, tr: { ...STAGE, forDays: 30 } },
    ], plays: [WORK],
  });
  add({
    name: 'The next step drawn overlapping the one before (picture 5)', kind: 'Fault', hand: true, start: ROW, events: [{ start: 0, end: 180 }],
    changes: [{ at: 0, owner: 'W', land: [strip(1, 2)], ev: 0, tr: { ...LIN, forDays: 60 } }, { at: 30, owner: 'W', land: [strip(2, 3)], ev: 0, tr: { ...LIN, forDays: 60 } }], plays: [WORK],
  });
  add({
    name: 'The user\'s example: two changes on one day, one longer', kind: 'Fault', hand: true, pin: true, start: ROW, events: [{ start: 0, end: 180 }],
    changes: [{ at: 0, owner: 'W', land: [R(2, 2.5, 10, 5)], ev: 0, tr: { ...LIN, forDays: 30 } }, { at: 0, owner: 'W', land: [R(2, 0, 10, 2.5)], ev: 0, tr: { ...LIN, forDays: 90 } }], plays: [WORK],
  });
  add({
    name: 'The user\'s example, the longer one overruled by a change that comes sooner', kind: 'Fault', hand: true, start: ROW, events: [{ start: 0, end: 180 }],
    changes: [
      { at: 0, owner: 'W', land: [R(2, 2.5, 10, 5)], ev: 0, tr: { ...LIN, forDays: 30 } }, { at: 0, owner: 'W', land: [R(2, 0, 10, 2.5)], ev: 0, tr: { ...LIN, forDays: 90 } },
      { at: 45, owner: 'E', land: [R(6, 0, 10, 2.5)], ev: 0, tr: { ...LIN, forDays: 30 } },
    ], plays: [WORK],
  });
  add({
    name: 'One change, three gainers (found by reading: one front for all)', kind: 'Fault', pin: true, start: ROW_N, events: [{ start: 0, end: 60 }],
    changes: [{ at: 0, owner: 'W', land: [], ev: 0, tr: STAGE, divide: { from: 'M', zones: [{ owner: 'W', land: [R(2, 0, 4.5, 4)] }, { owner: 'N', land: [R(4.5, 0, 7.5, 4)] }, { owner: 'E', land: [R(7.5, 0, 10, 4)] }] } }],
    plays: [WORK, film(SLOW)],
  });
  add({ name: 'A far colony overseas (found by reading: from a corner)', kind: 'Fault', start: [{ owner: 'W', land: [R(0, 0, 2, 5)] }, { owner: 'M', land: [R(7, 1, 10, 4)] }], events: [{ start: 0, end: 60 }], changes: [{ at: 0, owner: 'W', land: [R(7, 1, 10, 4)], ev: 0, tr: STAGE }], plays: [WORK, film(SLOW)] });
  add({ name: 'Two far islands in one change (found by reading: the front crosses the gap)', kind: 'Fault', start: [{ owner: 'W', land: [R(0, 0, 2, 5)] }, { owner: 'M', land: [R(4, 1, 6, 4), R(9, 1, 11, 4)] }], events: [{ start: 0, end: 60 }], changes: [{ at: 0, owner: 'W', land: [R(4, 1, 6, 4), R(9, 1, 11, 4)], ev: 0, tr: STAGE }], plays: [WORK] });
  add({ name: 'The film ends inside its last change (found by reading)', kind: 'Fault', start: ROW, changes: steps(30).slice(0, 2), plays: [film(SLOW, { from: -40, to: 40 })] });
  add({ name: 'A move drawn into an event without an end (found by reading: dropped)', kind: 'Fault', start: ROW, events: [{ start: 0, end: null }], changes: [{ at: 0, owner: 'W', land: [strip(1, 2)], ev: 0, tr: STAGE }], plays: [WORK] });
  add({ name: 'A click during a move through a bent land (found by reading: an older rule)', kind: 'Fault', start: [{ owner: 'W', land: [R(0, 3, 2, 5)] }, { owner: 'M', land: [[0, 0, 12, 0, 12, 5, 2, 5, 2, 3, 10, 3, 10, 2, 0, 2]] }], events: [{ start: 0, end: 90 }], changes: [{ at: 0, owner: 'W', land: [[0, 0, 12, 0, 12, 5, 2, 5, 2, 3, 10, 3, 10, 2, 0, 2]], ev: 0, tr: LIN }], plays: [WORK] });
  add({ name: 'An expansion from a place, clicked during the move', kind: 'Fault', start: ROW, events: [{ start: 0, end: 90 }], changes: [{ at: 0, owner: 'W', land: [strip(1, 3)], ev: 0, tr: { style: 'advance', easing: 'linear', origin: [3, 1] } }], plays: [WORK] });

  // ---- timing
  add({ name: 'One change alone, a stage', kind: 'Timing', pin: true, start: ROW, events: [{ start: 0, end: 60 }], changes: [{ at: 0, owner: 'W', land: [strip(1, 2)], ev: 0, tr: STAGE }], plays: [WORK] });
  add({ name: 'One change alone, a film', kind: 'Timing', pin: true, start: ROW, changes: [{ at: 0, owner: 'W', land: [strip(1, 2)] }], plays: [film(SLOW), film(FAST)] });
  add({ name: 'Two steps far apart, a film', kind: 'Timing', pin: true, start: ROW, changes: steps(200).slice(0, 2), plays: [film(SLOW)] });
  add({ name: 'Two steps closer than the film\'s seconds', kind: 'Timing', start: ROW, changes: steps(20).slice(0, 2), plays: [film(SLOW)] });
  add({ name: 'A run of six quick steps', kind: 'Timing', start: ROW, changes: [0, 1, 2, 3, 4, 5].map((k) => ({ at: k * 12, owner: 'W', land: [R(2 + k * 8 / 6, 0, 2 + (k + 1) * 8 / 6, 5)] })), plays: [film(SLOW)] });
  add({ name: 'Two touching pieces on one day, one owner', kind: 'Timing', start: ROW, changes: [{ at: 0, owner: 'W', land: [strip(1)] }, { at: 0, owner: 'W', land: [strip(2)] }], plays: [film(SLOW)] });
  add({ name: 'Two changes on one day, two owners', kind: 'Timing', start: ROW, changes: [{ at: 0, owner: 'W', land: [strip(1)] }, { at: 0, owner: 'E', land: [strip(4)] }, { at: 30, owner: 'W', land: [strip(2)] }, { at: 30, owner: 'E', land: [strip(3)] }], plays: [film(SLOW)] });
  add({ name: 'The next step of an advance before a set arrival', kind: 'Timing', hand: true, start: ROW, events: [{ start: 0, end: 180 }], changes: [{ at: 0, owner: 'W', land: [strip(1, 2)], ev: 0, tr: { ...LIN, forDays: 90 } }, { at: 30, owner: 'W', land: [strip(3)], ev: 0, tr: { ...LIN, forDays: 30 } }], plays: [WORK] });
  add({ name: 'Another owner from another side before a set arrival', kind: 'Timing', hand: true, start: ROW_N, events: [{ start: 0, end: 180 }], changes: [{ at: 0, owner: 'W', land: [R(2, 0, 10, 4)], ev: 0, tr: { ...LIN, forDays: 120 } }, { at: 30, owner: 'N', land: [R(5, 2, 9, 4)], ev: 0, tr: { ...LIN, forDays: 30 } }], plays: [WORK] });
  add({
    name: 'Three deep: a change cut into, and that one cut into again', kind: 'Timing', hand: true, start: ROW_N, events: [{ start: 0, end: 200 }],
    changes: [{ at: 0, owner: 'W', land: [R(2, 0, 10, 4)], ev: 0, tr: { ...LIN, forDays: 150 } }, { at: 30, owner: 'E', land: [R(6, 0, 10, 4)], ev: 0, tr: { ...LIN, forDays: 80 } }, { at: 50, owner: 'N', land: [R(7, 2, 10, 4)], ev: 0, tr: { ...LIN, forDays: 30 } }], plays: [WORK],
  });
  add({ name: 'Stages of one event, the last step long before its end', kind: 'Timing', start: ROW, events: [{ start: 0, end: 300 }], changes: steps(20, 'W', STAGE, 0), plays: [WORK] });
  add({ name: 'Stages of one event without an end', kind: 'Timing', start: ROW, events: [{ start: 0, end: null }], changes: steps(30, 'W', STAGE, 0), plays: [WORK] });
  add({ name: 'Recorded "until the next one I record" (D86)', kind: 'Timing', start: ROW, events: [{ start: 0, end: 150 }], changes: steps(30, 'W', { ...STAGE, next: true }, 0), plays: [WORK] });
  add({ name: 'Recorded "until the next one", the next one somewhere else (D86)', kind: 'Timing', start: ROW, events: [{ start: 0, end: 150 }], changes: [{ at: 0, owner: 'W', land: [strip(1)], ev: 0, tr: { ...STAGE, next: true } }, { at: 10, owner: 'E', land: [strip(4)], ev: 0, tr: { ...STAGE, next: true } }, { at: 60, owner: 'W', land: [strip(2)], ev: 0, tr: { ...STAGE, next: true } }], plays: [WORK] });
  add({ name: 'A film that starts inside a move', kind: 'Timing', start: ROW, events: [{ start: 0, end: 120 }], changes: steps(60, 'W', STAGE, 0).slice(0, 2), plays: [film(SLOW, { mode: 'recorded', from: 30, to: 160 })] });
  add({ name: 'Stages of one event in a film that restyles them, lengths through their events', kind: 'Timing', start: ROW, events: [{ start: 0, end: 120 }], changes: steps(30, 'W', STAGE, 0), plays: [film(SLOW, { mode: 'recorded', timing: 'event', restyle: true }), film(SLOW, { mode: 'all', timing: 'event' })] });
  add({ name: 'An event with its own time on screen (D92)', kind: 'Timing', start: ROW, events: [{ start: 0, end: 10, seconds: 3 }], changes: [{ at: 0, owner: 'W', land: [strip(1)], ev: 0 }, { at: 5, owner: 'W', land: [strip(2)], ev: 0 }], plays: [film(SLOW, { mode: 'recorded' })] });

  // ---- land
  const hub: Scenario['start'] = [{ owner: 'W', land: [R(5, 0, 7, 1.5)] }, { owner: 'M', land: [[0, 0, 5, 0, 5, 1.5, 7, 1.5, 7, 0, 12, 0, 12, 5, 0, 5]] }];
  const fan: Piece[] = [[0, 0, 5, 0, 5, 1.5, 3, 5, 0, 5], [5, 1.5, 7, 1.5, 9, 5, 3, 5], [7, 0, 12, 0, 12, 5, 9, 5, 7, 1.5]];
  add({ name: 'A fan: three wedges round a hub, in turn', kind: 'Land', start: hub, changes: fan.map((p, k) => ({ at: k * 30, owner: 'W', land: [p] })), plays: [film(SLOW)] });
  add({ name: 'A fan as stages of one event', kind: 'Land', start: hub, events: [{ start: 0, end: 90 }], changes: fan.map((p, k) => ({ at: k * 30, owner: 'W', land: [p], ev: 0, tr: STAGE })), plays: [WORK] });
  const both: Scenario['start'] = [{ owner: 'W', land: [R(0, 0, 2, 5), R(10, 0, 12, 5)] }, { owner: 'M', land: [R(2, 0, 10, 5)] }];
  add({ name: 'A pincer: from both sides, the middle last', kind: 'Land', start: both, changes: [{ at: 0, owner: 'W', land: [strip(1)] }, { at: 0, owner: 'W', land: [strip(4)] }, { at: 30, owner: 'W', land: [strip(2, 3)] }], plays: [film(SLOW)] });
  add({ name: 'A pocket that falls last', kind: 'Land', start: [{ owner: 'W', land: [R(0, 0, 2, 5)] }, { owner: 'M', land: [R(2, 0, 12, 5)] }], changes: [{ at: 0, owner: 'W', land: [R(2, 0, 12, 1.5), R(2, 3.5, 12, 5), R(2, 1.5, 5, 3.5), R(9, 1.5, 12, 3.5)] }, { at: 30, owner: 'W', land: [R(5, 1.5, 9, 3.5)] }], plays: [film(SLOW)] });
  add({ name: 'The mainland, then a near island', kind: 'Land', start: [{ owner: 'W', land: [R(0, 0, 2, 5)] }, { owner: 'M', land: [R(2, 0, 7, 5), R(7.6, 1, 10, 4)] }], changes: [{ at: 0, owner: 'W', land: [R(2, 0, 7, 5)] }, { at: 30, owner: 'W', land: [R(7.6, 1, 10, 4)] }], plays: [film(SLOW)] });
  add({ name: 'Several pieces in one change, then the land between', kind: 'Land', start: ROW, changes: [{ at: 0, owner: 'W', land: [R(2, 0, 4, 2), R(2, 3, 4, 5)] }, { at: 30, owner: 'W', land: [R(2, 2, 4, 3), R(4, 0, 6, 5)] }], plays: [film(SLOW)] });
  add({ name: 'Land with a hole', kind: 'Land', start: [{ owner: 'W', land: [R(0, 0, 2, 5)] }, { owner: 'M', land: [R(2, 0, 12, 5)] }, { owner: 'E', land: [R(6, 1.5, 9, 3.5)] }], events: [{ start: 0, end: 90 }], changes: [{ at: 0, owner: 'W', land: [R(2, 0, 12, 1.5), R(2, 3.5, 12, 5), R(2, 1.5, 6, 3.5), R(9, 1.5, 12, 3.5)], ev: 0, tr: STAGE }, { at: 45, owner: 'W', land: [R(6, 1.5, 9, 3.5)], ev: 0, tr: STAGE }], plays: [WORK] });
  add({ name: 'A sliver, then a giant', kind: 'Land', start: ROW, changes: [{ at: 0, owner: 'W', land: [R(2, 0, 2.4, 5)] }, { at: 30, owner: 'W', land: [R(2.4, 0, 10, 5)] }], plays: [film(SLOW)] });
  add({ name: 'Four steps across the 180th meridian', kind: 'Land', dateLine: true, start: ROW, changes: steps(30), plays: [film(SLOW)] });
  add({ name: 'Stages across the 180th meridian', kind: 'Land', dateLine: true, start: ROW, events: [{ start: 0, end: 120 }], changes: steps(30, 'W', STAGE, 0), plays: [WORK] });
  add({ name: 'A step overlapped in part by another owner, plain, a film', kind: 'Land', start: ROW, changes: [{ at: 0, owner: 'W', land: [strip(1, 3)] }, { at: 20, owner: 'E', land: [strip(3, 4)] }], plays: [film(SLOW)] });
  add({ name: 'A step drawn overlapping the one before, plain, a film', kind: 'Land', start: ROW, changes: [{ at: 0, owner: 'W', land: [strip(1, 2)] }, { at: 20, owner: 'W', land: [strip(2, 3)] }], plays: [film(SLOW)] });
  add({ name: 'Strips two rows deep, the lower row a step behind', kind: 'Land', start: ROW, changes: [1, 2, 3, 4].flatMap((k) => [{ at: (k - 1) * 30, owner: 'W', land: [R(2 * k, 2.5, 2 * k + 2, 5)] }, { at: (k - 1) * 30 + 15, owner: 'W', land: [R(2 * k, 0, 2 * k + 2, 2.5)] }]), plays: [film(SLOW)] });

  // ---- owners
  add({ name: 'The loser takes it back', kind: 'Owners', start: ROW, changes: [{ at: 0, owner: 'W', land: [strip(1, 2)] }, { at: 40, owner: 'M', land: [strip(2)] }, { at: 80, owner: 'M', land: [strip(1)] }], plays: [film(SLOW)] });
  add({ name: 'The loser takes it back, stages', kind: 'Owners', start: ROW, events: [{ start: 0, end: 120 }], changes: [{ at: 0, owner: 'W', land: [strip(1, 2)], ev: 0, tr: STAGE }, { at: 40, owner: 'M', land: [strip(2)], ev: 0, tr: STAGE }, { at: 80, owner: 'M', land: [strip(1)], ev: 0, tr: STAGE }], plays: [WORK] });
  add({ name: 'Back and forth five times', kind: 'Owners', start: ROW, changes: [0, 1, 2, 3, 4].map((k) => ({ at: k * 25, owner: k % 2 ? 'M' : 'W', land: [strip(1)] })), plays: [film(SLOW), film(FAST)] });
  add({ name: 'A third takes from the gainer', kind: 'Owners', start: ROW, changes: [{ at: 0, owner: 'W', land: [strip(1, 3)] }, { at: 25, owner: 'E', land: [strip(4)] }, { at: 50, owner: 'E', land: [strip(3)] }, { at: 75, owner: 'E', land: [strip(2)] }], plays: [film(SLOW)] });
  add({ name: 'A third takes from the gainer, stages', kind: 'Owners', start: ROW, events: [{ start: 0, end: 100 }], changes: [{ at: 0, owner: 'W', land: [strip(1, 3)], ev: 0, tr: STAGE }, { at: 25, owner: 'E', land: [strip(4)], ev: 0, tr: STAGE }, { at: 50, owner: 'E', land: [strip(3)], ev: 0, tr: STAGE }, { at: 75, owner: 'E', land: [strip(2)], ev: 0, tr: STAGE }], plays: [WORK] });
  add({ name: 'A new country in the middle', kind: 'Owners', start: ROW, changes: [{ at: 0, owner: 'N', land: [R(5, 1.5, 7, 3.5)] }, { at: 30, owner: 'N', land: [R(4, 0.5, 8, 4.5)] }], plays: [film(SLOW)] });
  add({ name: 'A country ends', kind: 'Owners', pin: true, start: ROW, changes: [{ at: 0, owner: 'W', land: [strip(1, 2)] }, { at: 30, owner: 'E', land: [strip(3, 4)] }], plays: [film(SLOW)] });
  add({ name: 'Land given to nobody, then taken', kind: 'Owners', start: ROW, changes: [{ at: 0, owner: null, land: [strip(2, 3)] }, { at: 40, owner: 'W', land: [strip(1, 2)] }], plays: [film(SLOW)] });
  add({ name: 'Land given to nobody, a stage', kind: 'Owners', start: ROW, events: [{ start: 0, end: 60 }], changes: [{ at: 0, owner: null, land: [strip(2, 3)], ev: 0, tr: STAGE }], plays: [WORK] });
  add({ name: 'Two swap land on one day', kind: 'Owners', start: ROW, changes: [{ at: 0, owner: 'W', land: [R(2, 0, 4, 2.5)] }, { at: 0, owner: 'M', land: [R(0, 2.5, 2, 5)] }], plays: [film(SLOW)] });
  add({ name: 'Two become one', kind: 'Owners', start: ROW, changes: [{ at: 0, owner: 'W', land: [strip(1, 2)] }, { at: 30, owner: 'N', land: [R(0, 0, 2, 5)] }, { at: 30, owner: 'N', land: [strip(1, 4)] }], plays: [film(SLOW)] });
  add({ name: 'Three divide a fourth, plain, a film', kind: 'Owners', pin: true, start: ROW_N, changes: [{ at: 0, owner: 'W', land: [], divide: { from: 'M', zones: [{ owner: 'W', land: [R(2, 0, 4.5, 4)] }, { owner: 'N', land: [R(4.5, 0, 7.5, 4)] }, { owner: 'E', land: [R(7.5, 0, 10, 4)] }] } }], plays: [film(SLOW)] });

  // ---- how it moves
  add({ name: 'An expansion from a place, then the next step', kind: 'How it moves', start: ROW, events: [{ start: 0, end: 90 }], changes: [{ at: 0, owner: 'W', land: [strip(1, 2)], ev: 0, tr: { style: 'advance', easing: 'smooth', origin: [2.2, 2.5] } }, { at: 45, owner: 'W', land: [strip(3)], ev: 0, tr: { style: 'advance', easing: 'smooth', origin: [6.2, 2.5] } }], plays: [WORK] });
  add({ name: 'Two dissolves in turn', kind: 'How it moves', start: ROW, events: [{ start: 0, end: 90 }], changes: [{ at: 0, owner: 'W', land: [strip(1, 2)], ev: 0, tr: { style: 'dissolve', easing: 'smooth' } }, { at: 45, owner: 'W', land: [strip(3)], ev: 0, tr: { style: 'dissolve', easing: 'smooth' } }], plays: [WORK] });
  add({ name: 'Two fades in turn', kind: 'How it moves', start: ROW, events: [{ start: 0, end: 90 }], changes: [{ at: 0, owner: 'W', land: [strip(1, 2)], ev: 0, tr: { style: 'fade' } }, { at: 45, owner: 'W', land: [strip(3)], ev: 0, tr: { style: 'fade' } }], plays: [WORK] });
  add({ name: 'Changes at once, standing on dates', kind: 'How it moves', pin: true, start: ROW, changes: steps(30), plays: [WORK] });
  add({ name: 'A fade overlapped by a front', kind: 'How it moves', hand: true, start: ROW, events: [{ start: 0, end: 120 }], changes: [{ at: 0, owner: 'W', land: [strip(1, 3)], ev: 0, tr: { style: 'fade', forDays: 90 } }, { at: 30, owner: 'E', land: [strip(3, 4)], ev: 0, tr: { ...LIN, forDays: 40 } }], plays: [WORK] });
  add({ name: 'A film that dissolves every change', kind: 'How it moves', start: ROW, changes: steps(30), plays: [film(SLOW, { style: 'dissolve' })] });

  // ---- the clock and the view
  add({ name: 'A film that eases in and out', kind: 'Clock', start: ROW, changes: steps(30), plays: [film(SLOW, { ease: 'smooth' })] });
  add({ name: 'A film that holds on its first frame, then jumps', kind: 'Clock', start: ROW, changes: steps(30), plays: [film(SLOW, { ease: 'hold' })] });
  add({ name: 'Centuries a second', kind: 'Clock', start: ROW, changes: steps(30), plays: [film(36525)] });
  add({ name: 'A film whose frames fall exactly on the changes\' dates', kind: 'Clock', start: ROW, changes: steps(30), plays: [film(30, { from: 0, to: 150 })] });
  add({ name: 'A day a second', kind: 'Clock', pin: true, start: ROW, changes: steps(3), plays: [film(1)] });
  add({ name: 'A day a second, stages of one event', kind: 'Clock', start: ROW, events: [{ start: 0, end: 12 }], changes: steps(3, 'W', STAGE, 0), plays: [film(1, { mode: 'recorded' })] });
  add({ name: 'Stages of one event, a film as recorded against the working view', kind: 'Clock', start: ROW, events: [{ start: 0, end: 120 }], changes: steps(30, 'W', STAGE, 0), plays: [WORK, film(SLOW, { mode: 'recorded' })] });

  // ---- editing
  add({ name: 'A plain step moved before the one before it', kind: 'Editing', start: ROW, changes: steps(30), plays: [film(SLOW)], edits: [{ op: 'move', change: 2, to: 15 }] });
  add({ name: 'A step put between two stages', kind: 'Editing', start: ROW, events: [{ start: 0, end: 120 }], changes: [{ at: 0, owner: 'W', land: [strip(1)], ev: 0, tr: STAGE }, { at: 60, owner: 'W', land: [strip(3)], ev: 0, tr: STAGE }], plays: [WORK], edits: [{ op: 'insert', change: { at: 30, owner: 'W', land: [strip(2)], ev: 0, tr: STAGE } }] });
  add({ name: 'A step deleted from a chain recorded "until the next one"', kind: 'Editing', start: ROW, events: [{ start: 0, end: 150 }], changes: steps(30, 'W', { ...STAGE, next: true }, 0), plays: [WORK], edits: [{ op: 'delete', change: 1 }] });
  add({ name: 'A step deleted from stages of one event', kind: 'Editing', start: ROW, events: [{ start: 0, end: 120 }], changes: steps(30, 'W', STAGE, 0), plays: [WORK], edits: [{ op: 'delete', change: 1 }] });
  add({ name: 'The event\'s end moved before its last stage is done', kind: 'Editing', start: ROW, events: [{ start: 0, end: 120 }], changes: steps(30, 'W', STAGE, 0), plays: [WORK], edits: [{ op: 'eventEnd', ev: 0, to: 100 }] });
  add({ name: 'A step put in, then undone', kind: 'Editing', start: ROW, events: [{ start: 0, end: 120 }], changes: [{ at: 0, owner: 'W', land: [strip(1)], ev: 0, tr: STAGE }, { at: 60, owner: 'W', land: [strip(2)], ev: 0, tr: STAGE }], plays: [WORK], edits: [{ op: 'insert', change: { at: 30, owner: 'E', land: [strip(1)], ev: 0, tr: STAGE } }, { op: 'undo' }] });
  add({ name: 'The next step moved before a set arrival', kind: 'Editing', hand: true, start: ROW, events: [{ start: 0, end: 200 }], changes: [{ at: 0, owner: 'W', land: [strip(1, 2)], ev: 0, tr: { ...LIN, forDays: 60 } }, { at: 90, owner: 'W', land: [strip(3)] }], plays: [WORK], edits: [{ op: 'move', change: 1, to: 30 }] });

  // ---- where a front starts (the plan's section 5; D9003). Put last, so that the scenarios above keep their land and dates.
  add({ name: 'A counter-attack during a slow advance', kind: 'Owners', hand: true, start: ROW, events: [{ start: 0, end: 180 }], changes: [{ at: 0, owner: 'W', land: [strip(1, 4)], ev: 0, tr: { ...LIN, forDays: 120 } }, { at: 45, owner: 'M', land: [strip(2, 4)], ev: 0, tr: { ...LIN, forDays: 40 } }], plays: [WORK] });
  add({ name: 'A counter-attack on land the advance had not reached', kind: 'Owners', hand: true, start: ROW, events: [{ start: 0, end: 180 }], changes: [{ at: 0, owner: 'W', land: [strip(1, 4)], ev: 0, tr: { ...LIN, forDays: 120 } }, { at: 45, owner: 'M', land: [strip(4)], ev: 0, tr: { ...LIN, forDays: 40 } }], plays: [WORK] });
  add({ name: 'The next step leans on a move still under way', kind: 'Timing', hand: true, start: ROW, events: [{ start: 0, end: 180 }], changes: [{ at: 0, owner: 'W', land: [strip(1, 2)], ev: 0, tr: { ...LIN, forDays: 60 } }, { at: 30, owner: 'W', land: [strip(3)], ev: 0, tr: { ...LIN, forDays: 60 } }], plays: [WORK] });
  add({ name: 'The mainland and a near island in one change', kind: 'Land', start: [{ owner: 'W', land: [R(0, 0, 2, 5)] }, { owner: 'M', land: [R(2, 0, 7, 5), R(7.4, 1, 10, 4)] }], events: [{ start: 0, end: 60 }], changes: [{ at: 0, owner: 'W', land: [R(2, 0, 7, 5), R(7.4, 1, 10, 4)], ev: 0, tr: STAGE }], plays: [WORK, film(SLOW)] });
  add({ name: 'A colony whose nearest coast is a corner', kind: 'Land', start: [{ owner: 'W', land: [R(0, 0, 2, 2)] }, { owner: 'M', land: [R(6, 2.5, 10, 5)] }], events: [{ start: 0, end: 60 }], changes: [{ at: 0, owner: 'W', land: [R(6, 2.5, 10, 5)], ev: 0, tr: STAGE }], plays: [WORK] });
  add({ name: 'A far colony overseas, plain, a film', kind: 'Land', start: [{ owner: 'W', land: [R(0, 0, 2, 5)] }, { owner: 'M', land: [R(7, 1, 10, 4)] }], changes: [{ at: 0, owner: 'W', land: [R(7, 1, 10, 4)] }], plays: [film(SLOW)] });
  add({ name: 'Two touching pieces on one day, one owner, stages', kind: 'Land', start: ROW, events: [{ start: 0, end: 60 }], changes: [{ at: 0, owner: 'W', land: [strip(1)], ev: 0, tr: STAGE }, { at: 0, owner: 'W', land: [strip(2)], ev: 0, tr: STAGE }], plays: [WORK] });
  add({ name: 'Two countries take a third on one day, the second beside the first\'s gain only', kind: 'Owners', start: ROW_N, events: [{ start: 0, end: 60 }], changes: [{ at: 0, owner: 'W', land: [R(2, 0, 6, 4)], ev: 0, tr: STAGE }, { at: 0, owner: 'E', land: [R(6, 0, 10, 4)], ev: 0, tr: STAGE }], plays: [WORK, film(SLOW)] });
  add({ name: 'Three divide a fourth, one of them with no border on it', kind: 'Owners', start: [{ owner: 'W', land: [R(0, 0, 2, 3.5)] }, { owner: 'M', land: [R(2, 0, 10, 3.5)] }, { owner: 'E', land: [R(10, 0, 12, 3.5)] }, { owner: 'N', land: [R(0, 4.5, 12, 5)] }], events: [{ start: 0, end: 60 }], changes: [{ at: 0, owner: 'W', land: [], ev: 0, tr: STAGE, divide: { from: 'M', zones: [{ owner: 'W', land: [R(2, 0, 4.5, 3.5)] }, { owner: 'N', land: [R(4.5, 0, 7.5, 3.5)] }, { owner: 'E', land: [R(7.5, 0, 10, 3.5)] }] } }], plays: [WORK] });
  return s;
}

/** A small generator of numbers by lot, the same for the same seed. */
function lots(seed: number) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, int: (n: number) => Math.floor(next() * n), pick: <T,>(l: readonly T[]): T => l[Math.floor(next() * l.length)] };
}

/**
 * Scenarios drawn by lot: a box of six by two cells; West, East and sometimes North and nobody hold cells at the
 * start, Middle the rest; two to five changes, each a block of cells for one owner, a few days to months apart, some
 * on one day; recorded plain, as stages of one event, or with lengths by hand; played standing on dates or in a film.
 */
export function byLot(seed: number, count: number): Scenario[] {
  const out: Scenario[] = [];
  const L = lots(seed);
  const cell = (cx: number, cy: number, cx2 = cx, cy2 = cy): Piece => R(cx * 2, cy * 2.5, cx2 * 2 + 2, cy2 * 2.5 + 2.5);
  for (let i = 0; i < count; i++) {
    const start: Scenario['start'] = [{ owner: 'W', land: [cell(0, 0, 0, 1)] }, { owner: 'E', land: [cell(5, 0, 5, 1)] }];
    const lay = L.int(4);
    if (lay === 0) start.push({ owner: 'M', land: [cell(1, 0, 4, 1)] });
    else if (lay === 1) start.push({ owner: 'M', land: [cell(1, 0, 4, 0)] }, { owner: 'N', land: [cell(1, 1, 4, 1)] });
    else if (lay === 2) start.push({ owner: 'M', land: [cell(1, 0, 2, 1), cell(3, 0, 4, 0)] });       // (3 to 4, top row: nobody's)
    else start.push({ owner: 'M', land: [cell(1, 0, 2, 1)] }, { owner: 'N', land: [cell(3, 0, 4, 1)] });
    const how = L.pick(['plain', 'plain', 'plain', 'stage', 'stage', 'hand', 'mixed'] as const);
    const n = 2 + L.int(4);
    const owners = L.pick([['W'], ['W'], ['W', 'E'], ['W', 'E'], ['W', 'E', 'N'], ['W', 'M'], ['W', 'E', null], ['S', 'W']] as const);
    const changes: Change[] = [];
    let at = 0, hand = false;
    // An advance for each owner: where it has come to.
    const reach: Record<string, number> = { W: 0, E: 5 };
    for (let k = 0; k < n; k++) {
      if (k) at += L.pick([0, 3, 8, 15, 15, 30, 30, 30, 60, 60, 120]);
      const owner = L.pick(owners);
      let land: Piece;
      const shape = L.int(10);
      if (owner === 'W' && shape < 6 && reach.W < 4) { const w = 1 + (L.int(3) === 0 ? 1 : 0); const to = Math.min(4, reach.W + w); const rows = L.int(3); land = cell(reach.W + 1, rows === 1 ? 1 : 0, to, rows === 0 ? 0 : 1); reach.W = to; }
      else if (owner === 'E' && shape < 6 && reach.E > 1) { const w = 1 + (L.int(3) === 0 ? 1 : 0); const to = Math.max(1, reach.E - w); const rows = L.int(3); land = cell(to, rows === 1 ? 1 : 0, reach.E - 1, rows === 0 ? 0 : 1); reach.E = to; }
      else { const x = 1 + L.int(4), y = L.int(2), w = L.int(2), hgt = L.int(2); land = cell(x, y, Math.min(4, x + w), Math.min(1, y + hgt)); }
      const c: Change = { at, owner, land: [land] };
      const moving = how === 'stage' || how === 'hand' || (how === 'mixed' && L.int(2) === 0);
      if (moving) {
        c.ev = 0;
        const style = L.pick(['border', 'border', 'border', 'border', 'advance', 'dissolve', 'fade'] as const);
        c.tr = { style, ...(style === 'fade' ? {} : { easing: L.pick(['smooth', 'linear'] as const) }) };
        if (how === 'hand' || (how === 'mixed' && L.int(2) === 0)) { c.tr.forDays = L.pick([10, 20, 30, 45, 60, 90]); hand = true; }
      }
      changes.push(c);
    }
    const anyEv = changes.some((c) => c.ev === 0);
    const noEnd = anyEv && how === 'stage' && L.int(8) === 0;
    const plays: Play[] = [];
    if (how === 'plain') plays.push(film(L.pick([SLOW, SLOW, SLOW, 120, FAST, 12]), L.int(5) === 0 ? { ease: 'smooth' } : {}));
    else { plays.push(WORK); if (L.int(3) === 0) plays.push(film(L.pick([SLOW, 120]), { mode: L.pick(['recorded', 'all'] as const), restyle: L.int(3) === 0, timing: L.pick(['seconds', 'event'] as const) })); }
    out.push({ name: `By lot ${i + 1}: ${how}, ${n} changes`, kind: 'By lot', ...(hand ? { hand } : {}), start, ...(anyEv ? { events: [{ start: 0, end: noEnd ? null : at + L.pick([30, 60, 120]) }] } : {}), changes, plays });
  }
  return out;
}
