// Shots (sequences): presentation recipes that point at the world and never copy it.
// A shot maps screen time (frames) to historical time through its time-remap keys, and to a camera
// through its camera keys. Shot data lives in the `sequence` table, apart from the world data.
import { graphicStyleOf, drawPanel, writeText, animState, lineProgress, accentInset, ANIMS_IN, ANIMS_OUT, type GraphicStyle, type AnimIn, type AnimOut } from './graphic-style.ts';
import { type Instant, type Calendar, addMs, lerp, fromJSONValue, toJSONValue, gregorian, compare, diffMs, MONTHS as MONTH_NAMES, instant, MS_PER_DAY, type Precision } from '../core-time/index.ts';
import { type Camera, interpolateCamera, tiltOf, in3D, nearnessOf, depthPart, MAX_TILT } from '../render-engine/camera.ts';
import { fillStatistics, type Statistic } from './statistics.ts';
import { standingFrames, STANDS_AT, type StandingFrames } from './film-standing.ts';
import type { CueAnchor, ShotEffects, FocusEffect, CalloutEffect } from '../render-engine/star-shot.ts';
import type { PassName } from '../render-engine/map-renderer.ts';
import type { LookValues } from '../star-look/fields.ts';

/**
 * How a key moves on to the next one. Glide keeps moving through the key (a camera move or a
 * stretch of history with several keys flows as one), ease in and out settles at each key, even
 * keeps one speed, and hold stays put until the next key.
 */
export type Ease = 'linear' | 'smooth' | 'glide' | 'hold';

export const EASES: Array<{ id: Ease; name: string; hint: string }> = [
  { id: 'glide', name: 'Glide', hint: 'Keeps moving through the keys in between, slowing only where the move begins and ends' },
  { id: 'smooth', name: 'Ease in/out', hint: 'Eases in and out: starts gently and settles at the next key' },
  { id: 'linear', name: 'Even', hint: 'The same speed all the way to the next key' },
  { id: 'hold', name: 'Hold', hint: 'Stays as it is until the next key' },
];

export interface TimeKey { frame: number; at: [number, number] | '-inf' | '+inf'; ease: Ease }
export interface CameraKey { frame: number; camera: Camera; ease: Ease }
export interface Overlay {
  id: string; kind: 'date' | 'text'; text: string;
  x: number; y: number; // 0..1 of the frame
  size: number; // design pixels (1920-wide frame)
  color: string; background: string | null; align: 'left' | 'center' | 'right';
  inFrame: number; outFrame: number; fade: number; datePrecision: Precision;
  /** A text box of the user's own (D107): its look, when it shows, how it comes and goes, a place it points to. Absent on the date and the title. */
  box?: TextBox;
  /** Its look (D184): the panel's shape, gradient, glass, grain, shadow, glow and accent; the text's shadow, gradient, spacing; lines coming in one after another. Absent: as before. */
  style?: GraphicStyle;
}

/** When a text box shows: seconds into the shot (to null: until the end), or while history is between two dates (to null: from then on). */
export type TextTiming = { by: 'shot'; from: number; to: number | null } | { by: 'history'; from: [number, number]; to: [number, number] | null };
export type TextEnter = AnimIn;
export type TextExit = AnimOut;

/** A text box (D107). Its text, size, colour, background, place and alignment are the overlay's own. */
export interface TextBox {
  /** Font family (one of LABEL_FONTS, or any installed font), weight (400 to 800) and slant. */
  font: string; weight: number; italic: boolean;
  /** Lines wrap at this width (design pixels; 0: only where a new line is written). */
  wrap: number;
  /** A line around the letters for reading over the map (null: none) and its width (design pixels). */
  outline: string | null; outlineWidth: number;
  /** The background box (the overlay's `background` colour): inner spacing and corner rounding (design pixels). */
  padding: number; radius: number;
  timing: TextTiming;
  /** How it comes in and goes, and how long each takes (seconds of the shot). */
  enter: TextEnter; exit: TextExit; seconds: number;
  /** A callout: the place it points to (longitude, latitude), with a line from the box to a dot there. */
  anchor: [number, number] | null;
  /** The colour of the line and the dot (empty: the text's). */
  pointer: string;
}

export const DEFAULT_TEXT_BOX: TextBox = {
  font: 'Segoe UI', weight: 600, italic: false, wrap: 640, outline: null, outlineWidth: 3, padding: 14, radius: 8,
  timing: { by: 'shot', from: 0, to: null }, enter: 'fade', exit: 'fade', seconds: 0.5, anchor: null, pointer: '',
};

/** A text box's settings from what is stored (missing or broken values from the defaults). */
export function textBoxOf(b: Partial<TextBox> | null | undefined): TextBox {
  const d = DEFAULT_TEXT_BOX, o = b ?? {};
  const num = (v: unknown, lo: number, hi: number, dv: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dv);
  const day = (v: unknown): [number, number] | null => (Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'number' && Number.isFinite(x)) ? [v[0], v[1]] : null);
  let timing: TextTiming = d.timing;
  const t = o.timing as Partial<TextTiming> | undefined;
  if (t?.by === 'history' && day(t.from)) timing = { by: 'history', from: day(t.from)!, to: day(t.to) };
  else if (t?.by === 'shot') timing = { by: 'shot', from: num(t.from, 0, 1e6, 0), to: typeof t.to === 'number' && Number.isFinite(t.to) ? Math.max(0, t.to) : null };
  return {
    font: typeof o.font === 'string' && o.font.trim() ? o.font : d.font, weight: num(o.weight, 100, 900, d.weight), italic: o.italic === true,
    wrap: num(o.wrap, 0, 20000, d.wrap), outline: typeof o.outline === 'string' && o.outline ? o.outline : null, outlineWidth: num(o.outlineWidth, 0, 60, d.outlineWidth),
    padding: num(o.padding, 0, 400, d.padding), radius: num(o.radius, 0, 400, d.radius), timing,
    enter: (ANIMS_IN as readonly string[]).includes(o.enter as string) ? (o.enter as TextEnter) : d.enter,
    exit: (ANIMS_OUT as readonly string[]).includes(o.exit as string) ? (o.exit as TextExit) : d.exit,
    seconds: num(o.seconds, 0, 60, d.seconds),
    anchor: Array.isArray(o.anchor) && o.anchor.length === 2 && o.anchor.every((x) => typeof x === 'number' && Number.isFinite(x)) ? [o.anchor[0], o.anchor[1]] : null,
    pointer: typeof o.pointer === 'string' ? o.pointer : '',
  };
}

/** A new text box in a shot: in the middle of the frame (a callout: pointing at `anchor`, the box above and to its right). */
export function newTextBox(shot: ShotSettings, text: string, anchor: [number, number] | null = null): Overlay {
  const n = shot.overlays.filter((o) => o.box).length;
  return {
    id: `text-${Date.now().toString(36)}-${n}`, kind: 'text', text, x: anchor ? 0.62 : 0.5, y: anchor ? 0.3 : 0.5 + ((n % 5) - 2) * 0.08, size: 40,
    color: '#f4efe6', background: 'rgba(8,14,22,0.7)', align: anchor ? 'left' : 'center', inFrame: 0, outFrame: shot.frames - 1, fade: 0, datePrecision: 'day',
    box: { ...DEFAULT_TEXT_BOX, anchor },
  };
}

/**
 * Whether a text box shows at a frame, and how far it has come in (`enter`, 0 to 1) and how far it is
 * from leaving (`exit`, 1 until its last `seconds`, then down to 0). Null: not shown.
 */
export function textBoxState(shot: ShotSettings, box: TextBox, frame: number, t: Instant): { enter: number; exit: number } | null {
  const k = (x: number) => (box.seconds > 0 ? Math.max(0, Math.min(1, x / box.seconds)) : 1);
  if (box.timing.by === 'shot') {
    const secs = frame / shot.fps, { from, to } = box.timing;
    if (secs < from - 1e-9 || (to !== null && secs > to + 1e-9)) return null;
    return { enter: k(secs - from), exit: to === null ? 1 : k(to - secs) };
  }
  const from = fromJSONValue(box.timing.from), to = box.timing.to ? fromJSONValue(box.timing.to) : null;
  // (D9008) By the date the film says: a text from its first date is there while it stands on it, one until its last date stays to the end.
  const says = dateSaid(shot, t), ends = shot.standing ? shot.frames - 1 : 0;
  if (compare(says, from) < 0 || (to && compare(says, to) > 0)) return null;
  if (ends && (compare(from, dateAt(shot, 0)) === 0 || (to && compare(to, dateAt(shot, ends)) === 0))) {
    return { enter: k(compare(from, dateAt(shot, 0)) === 0 ? frame / shot.fps : screenSecondsSince(shot, frame, from)), exit: !to ? 1 : k(compare(to, dateAt(shot, ends)) === 0 ? (ends - frame) / shot.fps : -screenSecondsSince(shot, frame, to)) };
  }
  // (Seconds of the shot since history reached its start, and until it reaches its end.)
  return { enter: k(screenSecondsSince(shot, frame, from)), exit: to ? k(-screenSecondsSince(shot, frame, to)) : 1 };
}

/** A shot's audio reference track (D151): see ui/audio-track.ts. */
export interface ShotAudio {
  /** The project's asset file (content hash + extension). */
  asset: string;
  /** The file's own name, as chosen. */
  name: string;
  /** The second of the track heard at the shot's first frame. */
  offset: number;
  /** 0 to 1. */
  volume: number;
}

export type CueKind = 'focus' | 'draw' | 'names' | 'callout';
interface CueBase { id: string; kind: CueKind; inFrame: number; outFrame: number; fade: number }
/** A spotlight on chosen powers and stars between two frames. */
export interface FocusCue extends CueBase { kind: 'focus'; powers: string[]; stars: string[]; dim: number; grey: number; radius: number; soft: number }
/** Routes drawing themselves on, from the first frame to the second (empty list: every route). They stay drawn after. */
export interface DrawCue extends CueBase { kind: 'draw'; routes: string[] }
/** Names arriving: star names (empty list: every star's) or the names written across territories. */
export interface NamesCue extends CueBase { kind: 'names'; which: 'stars' | 'territory'; stars: string[] }
/** A line of text pointing at a star, a place or a point of the map. */
export interface CalloutCue extends CueBase { kind: 'callout'; text: string; anchor: CueAnchor; dx: number; dy: number; size: number; colour: string; box: boolean }
export type Cue = FocusCue | DrawCue | NamesCue | CalloutCue;

export interface ShotSettings {
  spaceId: string;
  /** (D5000) A solar system drawn as it is seen here, its orbits or its row, not as the map keeps it: in the project's small picture only, never stored. */
  spaceSeen?: import('../world-model/world-settings.ts').SpaceSettings;
  /** Music or a narration the shot is timed to (D151): heard while it plays here, copied beside its exports. */
  audio?: ShotAudio;
  /** The timeline the shot shows (D150): a branch's id; absent (or a branch no longer there): the main timeline. */
  branch?: string;
  width: number; height: number; fps: number; frames: number;
  time: TimeKey[];
  camera: CameraKey[];
  overlays: Overlay[];
  layers: string[]; // partition layers shown; empty = all visible layers of the world
  graticule: boolean;
  labels: boolean;
  /** Characters' markers and names (absent: shown). */
  characters?: boolean;
  /** Each character's route so far, drawn behind it. */
  trails?: boolean;
  /** Where trails start (D176): 'shot', the shot's first moment (only the way travelled during the shot); absent, each route's beginning. */
  trailsFrom?: 'shot';
  /** Cities' dots and names (absent: shown). */
  cities?: boolean;
  transparent: boolean;
  /** Folder to export into; empty or absent: the project's exports folder. */
  exportDir?: string | null;
  /** What to export (pass names, see export-driver.ts); absent: everything combined ('all') only. */
  exportPasses?: string[];
  /** (D9008, border moves) The film stands on its first date before it moves on, and on its last at the end; absent: neither. */
  standing?: import('./film-standing.ts').Standing;
  /** (D9008) A film of the whole history or of a chapter: the length the software gave it (seconds). Of another length, the length is the user's. */
  madeSeconds?: number;
  /** How border changes animate in this shot (absent: as recorded). */
  transitions?: ShotTransitions;
  /** The 'current events' box (absent: not shown). See events-box.ts. */
  eventsBox?: Partial<import('./events-box.ts').EventsBox>;
  /** (journeys-19, D527) The event the shot was made from: named at the top of its panel, a link back to it. */
  fromEvent?: string;
  /** (D676) The chapter it tells, where one was given to it (''. none, whatever it was made of); absent: that of the event it was made from. */
  chapter?: string;
  /** The map's look in this shot (D108; absent: classic, the colours of the working view). See looks.ts. */
  look?: import('./looks.ts').ShotLook;
  /** The files written (D109): PNG (absent), or TIFF uncompressed or ZIP-compressed; or one video file (D121). */
  format?: ExportFormat;
  /** A video's quality (D121; absent: good). */
  videoQuality?: import('../export/video-codecs.ts').VideoQuality;
  /** Motion blur in exports (D185): several pictures averaged into each frame; absent, one. See motion-blur.ts. */
  motionBlur?: import('./motion-blur.ts').MotionBlur;
  /**
   * (D910) A galaxy map's shot: how its galaxy is drawn in exports, through the one final path at full detail with the
   * samples of Quick, Good or Best, or as each frame's quick picture before step 6b ('draft'). Absent: Good (Draft where
   * an older shot's camera moves). See galaxy-frames.ts.
   */
  galaxyDrawing?: import('./galaxy-frames.ts').GalaxyDrawing;
  /**
   * A globe turning on its own (D127): degrees a second, as the Earth turns (west to east: the middle of the
   * view moves west); negative the other way. Absent or 0: still. Only for the globe.
   */
  spin?: number;
  /** Looks of this shot's own (D239): countries', groups' and layers' colours and styles as they are in it. See shot-looks.ts. */
  restyle?: import('./shot-looks.ts').Restyle;
  /** Settings of those looks keyed at frames of the shot (D240), each a track of the shot. See shot-looks.ts. */
  keys?: import('./shot-looks.ts').LookTrack[];
  /**
   * Star maps: the id of a theme this shot is drawn with instead of the map's own look (absent: the map's look).
   * (Called `look` in files of the star maps' own build, formats 3 to 6: renamed when such a file is opened.)
   */
  theme?: string;
  /** Star maps: settings of the look changed for this shot only, over the map's own (or the shot's theme). */
  lookSet?: LookValues;
  /** Kinds of element this shot leaves out (the grid and territory names have switches of their own). */
  hide?: PassName[];
  /** Things brought on at set frames. */
  cues?: Cue[];
}

export type ExportFormat = 'png' | 'tiff' | 'tiff-zip' | 'mp4' | 'webm';
export const EXPORT_FORMATS: Array<{ id: ExportFormat; name: string; note: string; video?: boolean }> = [
  // (present-49, session-25, D527) Named by what they give, the technical words after.
  { id: 'png', name: 'Pictures, small files (PNG)', note: 'A picture for each frame, see-through where nothing is drawn: small, read by every video editor (PNG, 8-bit with transparency).' },
  { id: 'tiff', name: 'Pictures, quick to edit (TIFF)', note: 'A picture for each frame, see-through where nothing is drawn: large (4 bytes a pixel), read by everything, quick to play in a video editor (TIFF, 8-bit, straight alpha, uncompressed).' },
  { id: 'tiff-zip', name: 'Pictures, quick to edit, smaller (TIFF, compressed)', note: 'As the TIFF pictures, about as small as PNG (compressed with ZIP, as Photoshop writes it).' },
  { id: 'mp4', name: 'Film that plays everywhere (MP4)', video: true, note: 'One film of the whole picture, ready to play and share: plays on every computer, phone and website, and goes straight into a video editor (H.264 in MP4).' },
  { id: 'webm', name: 'Film, sharper for its size (WebM)', video: true, note: 'One film of the whole picture, sharper for its size, for the web and players such as VLC; not every video editor reads it (VP9 in WebM).' },
];

/** Whether a shot exports a video file rather than image sequences (D121). */
export const isVideoFormat = (f: ExportFormat | undefined): f is 'mp4' | 'webm' => f === 'mp4' || f === 'webm';

/**
 * (D570, present-41) Why shots cannot be joined in order as one film (null: they can). The first shot gives the film
 * its size, frame rate and file kind; the others must share its size and frame rate.
 */
export function joinProblem(shots: ReadonlyArray<{ name: string; shot: ShotSettings }>): string | null {
  if (shots.length < 2) return 'Tick two shots or more to join them.';
  const a = shots[0].shot;
  for (const { name, shot: b } of shots.slice(1)) {
    if (b.width !== a.width || b.height !== a.height) return `To join, every shot must be the same size: "${name}" is ${b.width} × ${b.height}, the first ${a.width} × ${a.height}.`;
    if (b.fps !== a.fps) return `To join, every shot must have the same frame rate: "${name}" has ${b.fps}, the first ${a.fps} a second.`;
  }
  return null;
}

export type TransitionEasing = 'linear' | 'smooth' | 'in' | 'out';

/** How a shot shows border changes. Applied when drawing; history is never changed. */
export interface ShotTransitions {
  /** recorded: each change as recorded (animated or not); all: every change animates; instant: none do. */
  mode: 'recorded' | 'all' | 'instant';
  /**
   * Style for changes the shot animates. border ("Advancing front"): the new territory is reached through the
   * land from the border it shares with the country's land (D136), or from the side facing the country's
   * nearest land; advance ("Expansion"): from where the drawing started (or the middle); dissolve: in patches;
   * fade. 'wipe' is no longer offered; shots saved with it show the advancing front.
   */
  style: 'border' | 'advance' | 'fade' | 'wipe' | 'dissolve';
  /** No longer used (the direction of the old wipe); kept so older shots load unchanged. */
  angle: number;
  /** seconds: each change takes `seconds` of screen time; event: the event's own length (instant events use seconds). */
  timing: 'seconds' | 'event';
  seconds: number;
  easing: TransitionEasing;
  /** Also give changes recorded with their own animation this style and timing. */
  restyleRecorded: boolean;
  /**
   * Timed by the planner of border moves (D9002, domain/border-moves.ts): a change the shot animates has arrived when
   * the change that follows on from it sets off, and by the shot's last frame. A new shot says true; absent (a shot
   * made before): as `inTurn` there decides.
   */
  inTurn?: boolean;
  /**
   * (D9006, with `inTurn`) Steps that come too quick for the eye: 'flow', shown in one steady flow, at most a second and
   * a half behind the dates and caught up by the last frame; 'dates', each exactly on its date. Absent: flow.
   */
  fast?: 'flow' | 'dates';
  /**
   * (D9008, with `inTurn`) "Each change arrives before the next one sets off" switched off: every change takes its full
   * time, and the next step waits at the border. Absent: on.
   */
  full?: boolean;
  /** (D9008) A film made before the overhaul and switched over by hand: how it showed its changes before (it can be switched back). */
  switched?: 'recorded' | 'all';
  /** The moving front line of advancing fronts and expansions; its colour 'auto': the new owner's, lightened. */
  front: { show: boolean; color: string; width: number; glow: number; /** (D7003) Broken into dashes or dots. */ dash?: 'solid' | 'dashed' | 'dotted'; /** (D7003) The glow round the line; absent: as the line. */ glowColor?: string; /** (D7004) The country's border along a whole line; absent: drawn. */ border?: boolean };
  /** The look chosen (D137): a preset's id, or 'custom' once any part is changed by hand. */
  look?: string;
  /** How ragged fronts are (0: clean; 1: long fingers). */
  roughness?: number;
  /** The new owner's colour running softly ahead of the front (0: a sharp edge; 1: a quarter of the way). */
  soft?: number;
  /** A glow over the land just taken, fading behind the front (0: none; 1: a third of the way back). */
  wake?: number;
  /** (D7003) The glow behind the front: its colour (absent: as the line's), and how long it lasts (1: as `wake` says). */
  wakeColor?: string; wakeLong?: number;
  /** (D7003) A look chosen for this shot, the clean one too: it does not follow the project's (change-look.ts). */
  lookOwn?: boolean;
  /** (D7004) The look with a name it wears, by its id (domain/looks-store.ts). */
  wears?: string;
  /** How much fronts mind the land (D142; 0: not at all; 1: mountains up to four times slower, water to cross three and a half). */
  terrain?: number;
}

/** Transition looks to start from (D137): each a style and how its fronts look; any part can then be changed. */
export const TRANSITION_LOOKS: Array<{ id: string; name: string; note: string; set: Partial<ShotTransitions> }> = [
  { id: 'clean', name: 'Clean', note: 'A crisp front through the land with a fine glowing line: the default.', set: { style: 'border', roughness: 0, soft: 0, wake: 0, terrain: 0, easing: 'smooth', front: { show: true, color: '#ffe9a6', width: 2.2, glow: 10 } } },
  { id: 'minimal', name: 'Territory only', note: 'Only the territory moving: no line, no glow.', set: { style: 'border', roughness: 0, soft: 0, wake: 0, terrain: 0, easing: 'smooth', front: { show: false, color: '#ffe9a6', width: 2.2, glow: 10 } } },
  { id: 'soft', name: 'Soft tide', note: 'The colour comes in softly, with a gentle glow over the land just taken.', set: { style: 'border', roughness: 0.15, soft: 0.45, wake: 0.3, terrain: 0, easing: 'smooth', front: { show: false, color: 'auto', width: 1.6, glow: 8 } } },
  { id: 'ink', name: 'Ink', note: 'Spreading like ink: a ragged, soft edge and no line.', set: { style: 'border', roughness: 0.65, soft: 0.6, wake: 0, terrain: 0, easing: 'out', front: { show: false, color: 'auto', width: 1.6, glow: 6 } } },
  { id: 'campaign', name: 'Campaign', note: 'A ragged front line of fire, the land behind it glowing as it falls.', set: { style: 'border', roughness: 0.35, soft: 0.1, wake: 0.45, terrain: 0, easing: 'smooth', front: { show: true, color: '#ff7a45', width: 2.6, glow: 16 } } },
  { id: 'blitz', name: 'Blitz', note: 'Fast thrusts that slow as they go, a hot white edge and a bright wake.', set: { style: 'border', roughness: 0.5, soft: 0.05, wake: 0.7, terrain: 0, easing: 'out', front: { show: true, color: '#fff4cc', width: 3, glow: 26 } } },
  { id: 'overland', name: 'Overland', note: 'A front that minds the land: quick over plains, slowed by mountains and by water to cross (where the map has heights).', set: { style: 'border', roughness: 0.2, soft: 0.1, wake: 0.3, terrain: 0.8, easing: 'smooth', front: { show: true, color: '#ffe9a6', width: 2.4, glow: 12 } } },
  { id: 'owner', name: 'In their colours', note: 'The front line and glow in the new owner\'s own colour.', set: { style: 'border', roughness: 0.1, soft: 0.2, wake: 0.35, terrain: 0, easing: 'smooth', front: { show: true, color: 'auto', width: 2.4, glow: 14 } } },
  { id: 'dissolve', name: 'Dissolve', note: 'No front: the land changes hands in soft patches.', set: { style: 'dissolve', roughness: 0, soft: 0.5, wake: 0.2, terrain: 0, easing: 'smooth', front: { show: false, color: '#ffe9a6', width: 2.2, glow: 10 } } },
  { id: 'fade', name: 'Fade', note: 'The new colour fades in over the old.', set: { style: 'fade', roughness: 0, soft: 0, wake: 0, terrain: 0, easing: 'smooth', front: { show: false, color: '#ffe9a6', width: 2.2, glow: 10 } } },
];

/** A look applied to transition settings: its parts set, the rest (when, how long) kept. */
export function withTransitionLook(t: ShotTransitions, id: string): ShotTransitions {
  const look = TRANSITION_LOOKS.find((l) => l.id === id);
  if (!look) return t;
  return { ...t, ...look.set, front: { ...t.front, ...(look.set.front ?? {}) }, look: id };
}

export const DEFAULT_TRANSITIONS: ShotTransitions = {
  mode: 'recorded', style: 'border', angle: 0, timing: 'seconds', seconds: 1.5, easing: 'smooth', restyleRecorded: false,
  front: { show: true, color: '#ffe9a6', width: 2.2, glow: 10 }, look: 'clean', roughness: 0, soft: 0, wake: 0, terrain: 0,
};

export function shotTransitions(shot: ShotSettings): ShotTransitions {
  const t = shot.transitions;
  const out = { ...DEFAULT_TRANSITIONS, ...(t ?? {}), front: { ...DEFAULT_TRANSITIONS.front, ...(t?.front ?? {}) } };
  if (out.style === 'wipe') out.style = 'border';
  const unit = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);
  out.roughness = unit(out.roughness); out.soft = unit(out.soft); out.wake = unit(out.wake); out.terrain = unit(out.terrain);
  // A shot saved before looks (D137): the clean look if its settings are the clean look's, its own otherwise.
  if (t && t.look === undefined) {
    const clean = TRANSITION_LOOKS[0].set, f = clean.front!;
    const same = out.style === clean.style && out.easing === clean.easing && out.front.show === f.show && out.front.color === f.color && out.front.width === f.width && out.front.glow === f.glow;
    out.look = same ? 'clean' : 'custom';
  }
  return out;
}

/** An event's own transition look in presentations (D137): a look's id, from its presentation settings; null: the shot's. */
export function eventTransitionLook(presentation: string | null | undefined): string | null {
  try {
    const v = (presentation ? (JSON.parse(presentation) as { look?: unknown } | null) : null)?.look;
    return typeof v === 'string' && TRANSITION_LOOKS.some((l) => l.id === v) ? v : null;
  } catch { return null; }
}

/**
 * An event's own time on screen in presentations (D92), from its presentation settings: its changes then take
 * that many screen seconds from the moment they happen, however fast the shot's clock runs. Null:
 * it follows the clock (the shot's settings).
 */
export function eventScreenSeconds(presentation: string | null | undefined): number | null {
  try {
    const v = (presentation ? (JSON.parse(presentation) as { screen?: { seconds?: unknown } } | null) : null)?.screen?.seconds;
    return typeof v === 'number' && v > 0 && Number.isFinite(v) ? Math.min(600, v) : null;
  } catch { return null; }
}

/**
 * How far a change has come in a shot at instant t (0 to 1; outside: not under way). An event with a
 * time of its own on screen (D92) sets it; otherwise the shot's timing: its seconds of screen time, or the
 * change's own span in history when timed by events.
 */
export function shotProgress(a: { t: Instant; end: Instant }, t: Instant, o: { timing: 'seconds' | 'event'; seconds: number; secondsSince: (x: Instant) => number }, ownSeconds?: number | null): number {
  if (ownSeconds && ownSeconds > 0) return o.secondsSince(a.t) / ownSeconds;
  if (o.timing === 'event' && compare(a.end, a.t) > 0) return diffMs(a.t, t) / Math.max(1, diffMs(a.t, a.end));
  return o.secondsSince(a.t) / Math.max(1e-3, o.seconds);
}

/**
 * Screen seconds between the frame showing instant `t0` and frame `frame`: transitions timed in
 * screen seconds stay the same length whatever the shot's pacing. Infinity when t0 is before the
 * shot starts (that change is over).
 */
export function screenSecondsSince(shot: ShotSettings, frame: number, t0: Instant): number {
  return (frame - frameShowing(shot, t0)) / shot.fps;
}
/** The frame (and part of one) that shows an instant; before the shot starts −Infinity, after its end Infinity. */
function frameShowing(shot: ShotSettings, t0: Instant): number {
  const last = shot.frames - 1;
  const cmp = (f: number) => { const x = timeAt(shot, f); return x.day !== t0.day ? x.day - t0.day : x.ms - t0.ms; };
  if (cmp(0) > 0) return -Infinity;
  if (cmp(last) < 0) return Infinity;
  let lo = 0, hi = last;
  for (let i = 0; i < 40 && hi - lo > 1e-4; i++) { const mid = (lo + hi) / 2; if (cmp(mid) < 0) lo = mid; else hi = mid; }
  return hi;
}
const clocks = new Map<string, WeakMap<Instant, number>>();
/**
 * (D9008) The same for a picture of a film, which asks it of every change of the history: where each instant falls is
 * looked for once and kept (by the film's clock, `key`: all that says when it shows what), not anew for every frame.
 */
export function filmClock(shot: ShotSettings): { key: string; since: (frame: number) => (t0: Instant) => number } {
  const key = `${shot.fps}|${shot.frames}|${JSON.stringify(shot.time)}${shot.standing ? `|${shot.standing.before}|${shot.standing.after}` : ''}`;
  let at = clocks.get(key);
  if (!at) { if (clocks.size >= 12) clocks.delete(clocks.keys().next().value!); clocks.set(key, (at = new WeakMap())); }
  const places = at;
  return { key, since: (frame) => (t0) => { let f = places.get(t0); if (f === undefined) places.set(t0, (f = frameShowing(shot, t0))); return (frame - f) / shot.fps; } };
}

export const RESOLUTIONS = [
  // (present-49) Plain names first, the trade's after.
  { id: '1080p', name: 'Full HD, 1920 × 1080', width: 1920, height: 1080 },
  { id: '4k', name: '4K, 3840 × 2160 (UHD)', width: 3840, height: 2160 },
  { id: '8k', name: '8K, 7680 × 4320', width: 7680, height: 4320 },
  { id: 'dci4k', name: 'Cinema 4K, 4096 × 2160 (DCI 4K)', width: 4096, height: 2160 },
  { id: 'scope', name: 'Wide cinema, 1920 × 804 (Scope 2.39:1)', width: 1920, height: 804 },
];

export const FRAME_RATES = [23.976, 24, 25, 29.97, 30, 48, 50, 60];

/** Picture sizes for stills: paper sizes at a print resolution, and screen sizes. Paper sizes are given upright. */
export const STILL_SIZES: Array<{ id: string; name: string; mm?: [number, number]; px?: [number, number] }> = [
  { id: 'a3', name: 'A3 poster (297 x 420 mm)', mm: [297, 420] },
  { id: 'a2', name: 'A2 poster (420 x 594 mm)', mm: [420, 594] },
  { id: 'a1', name: 'A1 poster (594 x 841 mm)', mm: [594, 841] },
  { id: 'a0', name: 'A0 poster (841 x 1189 mm)', mm: [841, 1189] },
  { id: '4k', name: 'UHD 4K picture (3840 x 2160)', px: [3840, 2160] },
  { id: '8k', name: '8K picture (7680 x 4320)', px: [7680, 4320] },
  { id: '16k', name: '16K picture (15360 x 8640)', px: [15360, 8640] },
  { id: 'shot', name: 'The shot’s own size' },
];
/** The largest still side, in pixels (larger pictures cannot be opened by most programs). */
export const STILL_MAX_SIDE = 30000;

/** The pixel size of a still: a paper size at a resolution (in the orientation asked for), a screen size, or the shot's own. */
export function stillSize(id: string, landscape: boolean, dpi: number, shot: Pick<ShotSettings, 'width' | 'height'>): [number, number] {
  const sz = STILL_SIZES.find((s) => s.id === id);
  let w: number, h: number;
  if (sz?.mm) { w = Math.round((sz.mm[0] / 25.4) * dpi); h = Math.round((sz.mm[1] / 25.4) * dpi); if (landscape) [w, h] = [h, w]; }
  else if (sz?.px) { [w, h] = sz.px; if (!landscape) [w, h] = [h, w]; }
  else { w = shot.width; h = shot.height; }
  const k = Math.min(1, STILL_MAX_SIDE / Math.max(w, h));
  return [Math.max(16, Math.round(w * k)), Math.max(16, Math.round(h * k))];
}

export function defaultShot(spaceId: string, camera: Camera, start: Instant, end: Instant, fps = 24, seconds = 6): ShotSettings {
  const frames = Math.max(2, Math.round(fps * seconds));
  return {
    spaceId, width: 1920, height: 1080, fps, frames,
    // (History at an even pace by default, D190: a year takes as long at the start as in the middle; the camera eases.)
    time: [{ frame: 0, at: toJSONValue(start), ease: 'linear' }, { frame: frames - 1, at: toJSONValue(end), ease: 'linear' }],
    camera: [{ frame: 0, camera: { ...camera }, ease: 'smooth' }, { frame: frames - 1, camera: { ...camera }, ease: 'smooth' }],
    overlays: [{
      id: 'date', kind: 'date', text: '{date}', x: 0.05, y: 0.9, size: 44, color: '#f4efe6', background: 'rgba(8,14,22,0.55)',
      align: 'left', inFrame: 0, outFrame: frames - 1, fade: 0, datePrecision: 'day',
    }],
    layers: [], graticule: true, labels: true, transparent: false,
    // (D9002) A shot made from now on times border changes in turn.
    transitions: { ...DEFAULT_TRANSITIONS, front: { ...DEFAULT_TRANSITIONS.front }, inTurn: true },
  };
}

const easeFn = (e: Ease, f: number) => (e === 'hold' ? 0 : e === 'smooth' || e === 'glide' ? f * f * (3 - 2 * f) : f);
const clamp01 = (v: number): number => (v <= 0 ? 0 : v >= 1 ? 1 : v);
const sorted = <K extends { frame: number }>(keys: K[]): K[] => [...keys].sort((x, y) => x.frame - y.frame);

/** The segment of keys a frame falls in: the key before, the key after, and how far along (0 to 1, not yet eased). */
function segmentOf<K extends { frame: number }>(keys: K[], frame: number): { i: number; raw: number } {
  if (frame <= keys[0].frame) return { i: 0, raw: 0 };
  for (let i = 0; i + 1 < keys.length; i++) {
    const a = keys[i], b = keys[i + 1];
    if (frame <= b.frame) return { i, raw: b.frame === a.frame ? 1 : (frame - a.frame) / (b.frame - a.frame) };
  }
  return { i: keys.length - 1, raw: 0 };
}

/**
 * A value carried through keys that glide: a smooth curve through every key, which never swings past
 * a key (so history never runs backwards and a camera never overshoots). Its speed at a key is shared
 * by the stretches on both sides; it starts and ends at rest, and meets even stretches at their speed.
 */
function glideValue(frames: number[], values: number[], eases: Ease[], i: number, raw: number): number {
  const n = frames.length;
  const span = (j: number): number => frames[j + 1] - frames[j];
  const slope = (j: number): number => (span(j) > 0 ? (values[j + 1] - values[j]) / span(j) : 0);
  const tangent = (j: number): number => {
    if (j <= 0 || j >= n - 1) return 0;
    const before = eases[j - 1], after = eases[j], s0 = slope(j - 1), s1 = slope(j);
    if (before === 'glide' && after === 'glide') {
      if (s0 * s1 <= 0) return 0;
      const h0 = span(j - 1), h1 = span(j), w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
      return (w1 + w2) / (w1 / s0 + w2 / s1);
    }
    if (before === 'linear' && after === 'glide') return s0;
    if (before === 'glide' && after === 'linear') return s1;
    return 0;
  };
  const h = span(i), t = raw, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * values[i] + (t3 - 2 * t2 + t) * h * tangent(i) + (-2 * t3 + 3 * t2) * values[i + 1] + (t3 - t2) * h * tangent(i + 1);
}

/** Historical instant shown at a frame (the time remap). */
export function timeAt(shot: ShotSettings, frame: number): Instant {
  // (D9008) A film that stands at its start and end: its time keys fill what is between.
  const st = shot.standing ? standingFrames(shot.standing, shot.fps, shot.frames) : null;
  return st ? standingTimeAt(shot, frame, st) : keyedTimeAt(shot, frame);
}
/**
 * (D9008) While a film stands, its date all but stands: the last moments before its first date, then the first ones
 * after its last, a second of story a second and never quicker than the film itself goes. What it says is `dateAt`.
 */
function standingTimeAt(shot: ShotSettings, frame: number, st: StandingFrames): Instant {
  const n = shot.frames - 1, inner = n - st.before - st.after;
  if (frame >= st.before && frame <= n - st.after) return keyedTimeAt(shot, ((frame - st.before) / inner) * n);
  const first = keyedTimeAt(shot, 0), last = keyedTimeAt(shot, n);
  if (!Number.isFinite(first.day) || !Number.isFinite(last.day)) return frame < st.before ? first : last;
  const own = diffMs(first, last) / (inner / shot.fps), rate = own > 0 ? Math.min(STANDS_AT, own) : STANDS_AT;
  const by = (f: number) => Math.round((f / shot.fps) * rate);
  return frame < st.before ? addMs(first, -by(st.before - frame)) : addMs(last, by(frame - (n - st.after)));
}
/** (D9008) The date a film says when it shows a moment: while it stands, its first or its last date. */
export function dateSaid(shot: ShotSettings, t: Instant): Instant {
  if (!shot.standing) return t;
  const n = shot.frames - 1, a = keyedTimeAt(shot, 0), b = keyedTimeAt(shot, n);
  return compare(a, b) > 0 ? t : compare(t, a) < 0 ? a : compare(t, b) > 0 ? b : t;
}
/** The date a film says at a frame. */
export const dateAt = (shot: ShotSettings, frame: number): Instant => dateSaid(shot, timeAt(shot, frame));
function keyedTimeAt(shot: ShotSettings, frame: number): Instant {
  const keys = sorted(shot.time);
  const { i, raw } = segmentOf(keys, frame);
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  const ta = fromJSONValue(a.at), tb = fromJSONValue(b.at);
  if (a === b || raw <= 0) return ta;
  if (a.ease !== 'glide' || !Number.isFinite(ta.day) || !Number.isFinite(tb.day)) return lerp(ta, tb, easeFn(a.ease, raw));
  // Gliding: worked out in days from the first key, so the curve sees every key at once.
  const finite = keys.map((k) => fromJSONValue(k.at)).every((t) => Number.isFinite(t.day));
  if (!finite) return lerp(ta, tb, easeFn(a.ease, raw));
  const t0 = fromJSONValue(keys[0].at);
  const days = keys.map((k) => { const t = fromJSONValue(k.at); return (t.day - t0.day) + (t.ms - t0.ms) / MS_PER_DAY; });
  const v = glideValue(keys.map((k) => k.frame), days, keys.map((k) => k.ease), i, raw);
  const whole = Math.floor(v);
  return instant(t0.day + whole, t0.ms + Math.round((v - whole) * MS_PER_DAY));
}

/** The moment a shot's trails start (D176): its first moment when it asks for that; otherwise null (each route's beginning). */
export const trailsStart = (shot: ShotSettings): Instant | null => (shot.trails && shot.trailsFrom === 'shot' ? shotFirstMoment(shot) : null);

/** The earliest moment a shot shows (its trails can start there, D176). */
export function shotFirstMoment(shot: ShotSettings): Instant {
  let first = fromJSONValue(shot.time[0].at);
  for (const k of shot.time) { const t = fromJSONValue(k.at); if (compare(t, first) < 0) first = t; }
  return first;
}

/** The shot with one camera for its whole length (the view never moves during the shot). */
export function withStillCamera(shot: ShotSettings, camera: Camera): ShotSettings {
  return { ...shot, camera: shot.camera.map((k) => ({ ...k, camera: { ...camera } })) };
}

/** Whether the shot's camera moves (shots made before the camera became still could). */
export function cameraMoves(shot: ShotSettings): boolean {
  const a = shot.camera[0].camera;
  return shot.camera.some((k) => k.camera.lon !== a.lon || k.camera.lat !== a.lat || k.camera.zoom !== a.zoom || k.camera.rotation !== a.rotation);
}

/** The camera a reset gives: the whole map, straight, in the shot's projection. */
export function resetCamera(shot: ShotSettings): Camera {
  return { lon: 0, lat: 0, zoom: 0, rotation: 0, projection: shot.camera[0].camera.projection };
}

export function cameraAt(shot: ShotSettings, frame: number): Camera {
  const keys = sorted(shot.camera);
  const { i, raw } = segmentOf(keys, frame);
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  if (a === b || raw <= 0) return spun(shot, frame, interpolateCamera(a.camera, a.camera, 0));
  if (a.ease !== 'glide') return spun(shot, frame, interpolateCamera(a.camera, b.camera, easeFn(a.ease, raw)));
  // Gliding: each part of the camera is carried through all the keys. Longitude is unwrapped first,
  // so a move across the date line goes the short way, as between two keys.
  const lons: number[] = [keys[0].camera.lon];
  for (let j = 1; j < keys.length; j++) {
    let d = keys[j].camera.lon - keys[j - 1].camera.lon;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    lons.push(lons[j - 1] + d);
  }
  const fr = keys.map((k) => k.frame), es = keys.map((k) => k.ease);
  const along = (vals: number[]): number => glideValue(fr, vals, es, i, raw);
  const tilts = keys.map((k) => tiltOf(k.camera));
  const lon = along(lons);
  const nears = keys.map((k) => nearnessOf(k.camera)), highs = keys.map((k) => k.camera.height ?? 0);
  // (D6000: a star map seen in 3D can be looked at from below too.)
  const deep = nears.some((x) => x) || highs.some((x) => x) ? depthPart(Math.max(0, along(nears)), along(highs)) : {};
  const tilt = Math.max(0, Math.min('eye' in deep ? 180 : MAX_TILT, along(tilts)));
  // (A space map's camera circles a point: from key to key in a straight line, D180.)
  const target = interpolateCamera(a.camera, b.camera, raw).target;
  return spun(shot, frame, {
    lon: ((lon + 540) % 360 + 360) % 360 - 180,
    lat: along(keys.map((k) => k.camera.lat)),
    zoom: along(keys.map((k) => k.camera.zoom)),
    rotation: along(keys.map((k) => k.camera.rotation)),
    projection: raw < 0.5 ? a.camera.projection : b.camera.projection,
    ...(tilts.some((x) => x) ? { tilt } : {}),
    ...deep,
    ...(target ? { target } : {}),
  });
}

/** A turning globe's camera at a frame (see ShotSettings.spin): turned as far as it has by then. */
function spun(shot: ShotSettings, frame: number, cam: Camera): Camera {
  if (shot.spin && cam.projection === 'globe') cam.lon = wrapLon(cam.lon - spinAt(shot, frame));
  return cam;
}

const wrapLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;
/** How far a turning globe (see ShotSettings.spin) has turned by a frame (degrees). */
const spinAt = (shot: ShotSettings, frame: number) => ((shot.spin ?? 0) * frame) / shot.fps;

/** A camera framed at a frame of a turning globe, as the shot keeps it (before its turn up to that frame). */
export function unspun(shot: ShotSettings, cam: Camera, frame: number): Camera {
  return shot.spin && cam.projection === 'globe' ? { ...cam, lon: wrapLon(cam.lon + spinAt(shot, frame)) } : cam;
}

/** How fast history runs between two keys, in words ("2.5 years a second"), or '' when it stands still or runs to forever. */
export function speedText(shot: ShotSettings, i: number): string {
  const keys = sorted(shot.time);
  const a = keys[i], b = keys[i + 1];
  if (!a || !b || b.frame <= a.frame) return '';
  const ta = fromJSONValue(a.at), tb = fromJSONValue(b.at);
  if (!Number.isFinite(ta.day) || !Number.isFinite(tb.day)) return '';
  const days = Math.abs((tb.day - ta.day) + (tb.ms - ta.ms) / MS_PER_DAY);
  if (a.ease === 'hold' || days === 0) return 'standing still';
  const perSecond = days / ((b.frame - a.frame) / shot.fps);
  const back = tb.day < ta.day ? ' backwards' : '';
  const nice = (v: number, unit: string): string => `${v >= 100 ? Math.round(v) : v >= 10 ? v.toFixed(1) : v.toPrecision(2)} ${unit}${v === 1 ? '' : 's'} a second${back}`;
  if (perSecond >= 365.25) return nice(perSecond / 365.2425, 'year');
  if (perSecond >= 28) return nice(perSecond / 30.44, 'month');
  if (perSecond >= 1) return nice(perSecond, 'day');
  return nice(perSecond * 24, 'hour');
}

// ---- Editing keys (pure: each returns the keys to save)

/** Puts a key at a frame (replacing one already there). A new key moves on as the key before it did. */
export function withKey<K extends { frame: number; ease: Ease }>(keys: K[], key: Omit<K, 'ease'> & { ease?: Ease }): K[] {
  const list = sorted(keys);
  const at = list.findIndex((k) => k.frame === key.frame);
  if (at >= 0) { list[at] = { ...list[at], ...key, ease: key.ease ?? list[at].ease }; return list; }
  const before = [...list].reverse().find((k) => k.frame < key.frame);
  list.push({ ...key, ease: key.ease ?? before?.ease ?? 'glide' } as K);
  return sorted(list);
}

/** Takes a key out. The first and last keys always stay. */
export function withoutKey<K extends { frame: number }>(keys: K[], frame: number): K[] {
  const list = sorted(keys);
  if (list.length <= 2 || frame === list[0].frame || frame === list[list.length - 1].frame) return list;
  return list.filter((k) => k.frame !== frame);
}

/** History stops for a while at a frame: two keys showing the same moment. The stretch after plays faster to arrive on time. */
export function holdAt(shot: ShotSettings, frame: number, length: number): TimeKey[] {
  const keys = sorted(shot.time);
  const last = keys[keys.length - 1].frame;
  const start = Math.max(0, Math.min(last - 1, Math.round(frame)));
  const next = keys.find((k) => k.frame > start)?.frame ?? last;
  const end = Math.min(next === last ? last - 1 : next - 1, start + Math.max(1, Math.round(length)));
  const at = toJSONValue(timeAt(shot, start));
  // The hold's first key says so (the panel and the timeline show it); the key that ends it moves on as before.
  const onward = [...keys].reverse().find((k) => k.frame <= start)?.ease ?? 'glide';
  if (end <= start) return withKey(keys, { frame: start, at });
  return withKey(withKey(keys, { frame: start, at, ease: 'hold' }), { frame: end, at, ease: onward });
}

export type QuickMove = 'pushIn' | 'pullOut' | 'turnLeft' | 'turnRight' | 'layBack' | 'standUp';
export const QUICK_MOVES: Array<{ id: QuickMove; name: string; hint: string; stars?: boolean }> = [
  { id: 'pushIn', name: 'Push in', hint: 'The shot ends twice as close as it starts' },
  { id: 'pullOut', name: 'Pull out', hint: 'The shot ends twice as far away as it starts' },
  { id: 'turnLeft', name: 'Turn left', hint: 'The map turns a quarter turn to the left over the shot' },
  { id: 'turnRight', name: 'Turn right', hint: 'The map turns a quarter turn to the right over the shot' },
  { id: 'layBack', name: 'Lay back', hint: 'The flat map lays back into 3D over the shot', stars: true },
  { id: 'standUp', name: 'Stand up', hint: 'The map rises from 3D to straight above over the shot', stars: true },
];

/** A ready-made move: the end of the shot is set from its start. (`depth`, D6000: from how far a star map is seen in 3D once it is laid back; absent, it has no perspective.) */
export function quickMove(shot: ShotSettings, move: QuickMove, depth?: number): CameraKey[] {
  const keys = sorted(shot.camera);
  const first = keys[0].camera, last = keys[keys.length - 1];
  let end: Camera = { ...first };
  let start: Camera = first;
  if (move === 'pushIn') end = { ...first, zoom: first.zoom + 1 };
  if (move === 'pullOut') end = { ...first, zoom: first.zoom - 1 };
  if (move === 'turnLeft') end = { ...first, rotation: first.rotation - 90 };
  if (move === 'turnRight') end = { ...first, rotation: first.rotation + 90 };
  if (move === 'layBack') { start = { ...first, tilt: tiltOf(first) > 20 ? 0 : tiltOf(first) }; end = { ...first, tilt: 55, ...(depth && !in3D(first) && !tiltOf(first) ? { eye: depth } : {}) }; }
  if (move === 'standUp') {
    start = { ...first, tilt: tiltOf(first) < 20 ? 55 : tiltOf(first), ...(depth && !in3D(first) && !tiltOf(first) ? { eye: depth } : {}) };
    // (A map in 3D stands up into the flat map.)
    const { eye: _eye, height: _height, ...flat } = first;
    end = { ...flat, tilt: 0 };
  }
  return [{ ...keys[0], camera: start }, { ...last, camera: end, frame: last.frame }];
}

/** A shot made longer or shorter: keys, cues and text move with it, keeping their place in the shot. */
export function rescaleShot(shot: ShotSettings, fps: number, frames: number): ShotSettings {
  const oldLast = Math.max(1, shot.frames - 1), last = frames - 1;
  const at = (f: number): number => (f >= oldLast ? last : Math.max(0, Math.min(last, Math.round((f / oldLast) * last))));
  const scaleKey = <K extends { frame: number }>(k: K): K => ({ ...k, frame: at(k.frame) });
  const dedupe = <K extends { frame: number }>(list: K[]): K[] => list.filter((k, i) => i === list.length - 1 || k.frame !== list[i + 1].frame || i === 0);
  const fadeK = last / oldLast;
  return {
    ...shot, fps, frames,
    time: dedupe(sorted(shot.time).map(scaleKey)),
    camera: dedupe(sorted(shot.camera).map(scaleKey)),
    overlays: shot.overlays.map((o) => ({ ...o, inFrame: at(o.inFrame), outFrame: at(o.outFrame), fade: Math.round(o.fade * fadeK) })),
    ...(shot.cues ? { cues: shot.cues.map((c) => ({ ...c, inFrame: at(c.inFrame), outFrame: at(c.outFrame), fade: Math.round(c.fade * fadeK) })) } : {}),
  };
}

// ---- Cues

let cueSerial = 0;
const cueId = (): string => `cue_${Date.now().toString(36)}${(cueSerial++).toString(36)}`;

/** A new cue of a kind, starting at a frame and running to the end of the shot. */
export function newCue(kind: CueKind, shot: ShotSettings, frame: number, extra: Partial<Cue> = {}): Cue {
  const inFrame = Math.max(0, Math.min(shot.frames - 2, Math.round(frame)));
  const fade = Math.max(1, Math.round(shot.fps * 0.75));
  const base = { id: cueId(), inFrame, outFrame: shot.frames - 1, fade };
  if (kind === 'focus') return { ...base, kind, powers: [], stars: [], dim: 0.6, grey: 0.85, radius: 70, soft: 40, ...extra } as FocusCue;
  if (kind === 'draw') return { ...base, kind, routes: [], outFrame: Math.min(shot.frames - 1, inFrame + Math.round(shot.fps * 2)), ...extra } as DrawCue;
  if (kind === 'names') return { ...base, kind, which: 'stars', stars: [], ...extra } as NamesCue;
  return { ...base, kind: 'callout', text: 'Callout', anchor: { kind: 'point', x: 0, y: 0, height: 0 }, dx: 90, dy: -70, size: 26, colour: '#f4efe6', box: true, ...extra } as CalloutCue;
}

export const CUE_NAMES: Record<CueKind, string> = { focus: 'Focus', draw: 'Draw on', names: 'Names arrive', callout: 'Callout' };

/** How strongly a cue shows at a frame: on between its frames, fading in and out over its fade. */
export function cueStrength(c: Pick<Cue, 'inFrame' | 'outFrame' | 'fade'>, frame: number): number {
  if (frame < c.inFrame || frame > c.outFrame) return 0;
  if (c.fade <= 0) return 1;
  const v = clamp01(Math.min((frame - c.inFrame + 1) / c.fade, (c.outFrame - frame + 1) / c.fade));
  return v * v * (3 - 2 * v);
}

/** How much of a route a draw cue has drawn by a frame: nothing before it starts, all of it once it ends. */
export function drawnShare(c: Pick<Cue, 'inFrame' | 'outFrame'>, frame: number): number {
  if (frame < c.inFrame) return 0;
  if (frame >= c.outFrame) return 1;
  const v = clamp01((frame - c.inFrame) / Math.max(1, c.outFrame - c.inFrame));
  return v * v * (3 - 2 * v);
}

/** What a shot's cues ask of one frame. */
export function cuesAt(shot: ShotSettings, frame: number): ShotEffects {
  const focus: FocusEffect[] = [], callouts: CalloutEffect[] = [];
  let routes: Map<string, number> | null = null, starNames: Map<string, number> | null = null, territoryNames: number | null = null;
  const most = (m: Map<string, number>, id: string, v: number): void => { m.set(id, Math.max(m.get(id) ?? 0, v)); };
  for (const c of shot.cues ?? []) {
    if (c.kind === 'draw') {
      routes ??= new Map();
      const v = drawnShare(c, frame);
      for (const id of c.routes.length ? c.routes : ['*']) most(routes, id, v);
      continue;
    }
    const s = cueStrength(c, frame);
    if (c.kind === 'names') {
      if (c.which === 'territory') territoryNames = Math.max(territoryNames ?? 0, s);
      else { starNames ??= new Map(); for (const id of c.stars.length ? c.stars : ['*']) most(starNames, id, s); }
      continue;
    }
    if (s <= 0) continue;
    if (c.kind === 'focus' && (c.powers.length || c.stars.length)) focus.push({ powers: c.powers, stars: c.stars, strength: s, dim: c.dim, grey: c.grey, radius: c.radius, soft: c.soft });
    if (c.kind === 'callout' && c.text.trim()) {
      // The line grows out first, then the text fades in; going away, the other way round.
      callouts.push({ id: c.id, text: c.text, anchor: c.anchor, dx: c.dx, dy: c.dy, size: c.size, colour: c.colour, box: c.box, line: clamp01(s * 2), alpha: clamp01(s * 2 - 1) });
    }
  }
  return { focus, routes, starNames, territoryNames, callouts };
}

/** An overlay to draw at a frame; a text box with how far it has come in and is from leaving (see textBoxState). */
export interface OverlayDraw { overlay: Overlay; text: string; alpha: number; enter?: number; exit?: number; shows?: DateShows }

/** (present-112) The month names a shot's date shows, and whether any day of it takes two figures. */
export interface DateShows { months: string[]; twoFigureDays: boolean }
const showsMemo = new WeakMap<Calendar, Map<string, DateShows>>();
/** What a shot's date shows over the whole shot (looked at in sixty places, and at its ends). */
export function dateShows(shot: ShotSettings, p: Precision, cal: Calendar): DateShows {
  let memo = showsMemo.get(cal);
  if (!memo) showsMemo.set(cal, (memo = new Map()));
  const key = JSON.stringify([shot.time, shot.frames, p, shot.standing, shot.fps]);
  let out = memo.get(key);
  if (out) return out;
  const months = new Set<string>();
  let two = false;
  const names = MONTH_NAMES.join('|'), re = new RegExp(`\\b(?:${names})\\b`, 'g'), day = new RegExp(`\\d{2}(?=\\s+(?:${names})\\b)`);
  const n = Math.min(60, Math.max(1, shot.frames - 1));
  for (let i = 0; i <= n; i++) {
    const text = cal.format(dateAt(shot, Math.round((i / n) * (shot.frames - 1))), p);
    for (const m of text.match(re) ?? []) months.add(m);
    if (day.test(text)) two = true;
  }
  out = { months: [...months], twoFigureDays: two };
  if (memo.size > 200) memo.clear();
  memo.set(key, out);
  return out;
}

/** The overlays at a frame, their {date} written in `cal` (the calendar of the shot's map, D149). */
/** `full` (D506, present-4): every text that is on at the frame drawn fully, not part way in or out (while editing). */
export function overlaysAt(shot: ShotSettings, frame: number, t: Instant, cal: Calendar = gregorian, stats: Statistic[] = [], full = false): OverlayDraw[] {
  // ({date}, then each statistic's {name}, D171.)
  const says = dateSaid(shot, t), write = (text: string, p: Precision) => fillStatistics(text.replace(/\{date\}/g, cal.format(says, p)), stats, says);
  const out: OverlayDraw[] = [];
  for (const o of shot.overlays) {
    if (o.box) {
      const box = textBoxOf(o.box), st = textBoxState(shot, box, frame, t);
      if (st) out.push({ overlay: { ...o, box }, text: write(o.text, o.datePrecision), alpha: 1, enter: full ? 1 : st.enter, exit: full ? 1 : st.exit });
      continue;
    }
    if (frame < o.inFrame || frame > o.outFrame) continue;
    let alpha = 1;
    if (o.fade > 0 && !full) alpha = Math.min(1, (frame - o.inFrame + 1) / o.fade, (o.outFrame - frame + 1) / o.fade);
    out.push({ overlay: o, text: write(o.text, o.datePrecision), alpha, shows: /\{date\}/.test(o.text) ? dateShows(shot, o.datePrecision, cal) : undefined });
  }
  return out;
}

/** Where something was drawn on a frame (pixels of that frame). */
export interface OverlayRect { id: string; x: number; y: number; w: number; h: number }

/** The id of the current-events box among a shot's overlay rectangles. */
export const EVENTS_BOX_ID = 'events-box';

/**
 * The shot with one overlay moved by (dx, dy), as fractions of the frame. The current-events box is
 * placed where it was dragged (from its drawn top-left corner `from`, fractions of the frame).
 */
export function moveOverlay(shot: ShotSettings, id: string, dx: number, dy: number, from?: { x: number; y: number }): ShotSettings {
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  if (id === EVENTS_BOX_ID) {
    const box = shot.eventsBox ?? {};
    const x0 = from?.x ?? box.x ?? 0, y0 = from?.y ?? box.y ?? 0;
    return { ...shot, eventsBox: { ...box, corner: 'custom', x: clamp(x0 + dx), y: clamp(y0 + dy) } };
  }
  return { ...shot, overlays: shot.overlays.map((o) => (o.id === id ? { ...o, x: clamp(o.x + dx), y: clamp(o.y + dy) } : o)) };
}

/** The lines of a text: the lines written, each wrapped by words at `wrap` pixels (0: not wrapped); a word longer than that keeps a line of its own. */
export function wrapText(text: string, wrap: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    if (!(wrap > 0) || measure(para) <= wrap) { out.push(para); continue; }
    let line = '';
    for (const word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (!line || measure(next) <= wrap) line = next;
      else { out.push(line); line = word; }
    }
    out.push(line);
  }
  return out;
}

/** The point of a rectangle nearest to (x, y) (the point itself when inside). */
export function nearestOnRect(r: { x: number; y: number; w: number; h: number }, x: number, y: number): [number, number] {
  return [Math.min(r.x + r.w, Math.max(r.x, x)), Math.min(r.y + r.h, Math.max(r.y, y))];
}

const easeOut = (p: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, p)), 3);
const easeOutBack = (p: number) => { const c1 = 1.70158, c3 = c1 + 1, q = Math.max(0, Math.min(1, p)) - 1; return 1 + c3 * q * q * q + c1 * q * q; };

/**
 * A text box (D107): its lines (wrapped), on its background, with a line around the letters if set,
 * coming in and going as set; a callout's pointer drawn from the box to its place (growing as the box
 * comes in), with a dot there. Returns where the box went, or null when it is not seen.
 */
function drawTextBox(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, it: OverlayDraw, width: number, height: number, unit: number, project?: (lon: number, lat: number) => [number, number] | null): OverlayRect | null {
  const o = it.overlay, b = o.box!, size = Math.max(1, o.size * unit);
  const gs = o.style ? graphicStyleOf(o.style) : null;
  const family = /[\s,]/.test(b.font) && !b.font.includes('"') ? `"${b.font}"` : b.font;
  ctx.save();
  ctx.font = `${b.italic ? 'italic ' : ''}${Math.round(b.weight)} ${size}px ${family}, "Segoe UI", Arial, sans-serif`;
  if (gs && 'letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${((gs.text.spacing / 100) * size).toFixed(1)}px`;
  const lines = wrapText(gs?.text.upper ? it.text.toLocaleUpperCase() : it.text, b.wrap * unit, (x) => ctx.measureText(x).width);
  const lineH = size * (gs?.text.lineHeight ?? 1.25), pad = b.padding * unit;
  const w = Math.max(1, ...lines.map((l) => ctx.measureText(l).width)), h = lines.length * lineH;
  const x = o.x * width, y = o.y * height;
  const left = o.align === 'left' ? x : o.align === 'center' ? x - w / 2 : x - w;
  const enter = it.enter ?? 1, exit = it.exit ?? 1;
  let alpha = it.alpha, dy = 0, scale = 1, shown = Infinity;
  if (b.enter === 'fade') alpha *= enter;
  else if (b.enter === 'rise') { alpha *= enter; dy += (1 - easeOut(enter)) * size * 0.9; }
  else if (b.enter === 'pop') { alpha *= Math.min(1, enter * 2.5); scale = 0.55 + 0.45 * easeOutBack(enter); }
  else if (b.enter === 'type') shown = Math.round(enter * lines.reduce((n, l) => n + [...l].length, 0));
  if (b.exit === 'fade') alpha *= exit;
  else if (b.exit === 'sink') { alpha *= exit; dy += (1 - easeOut(exit)) * size * 0.9; }
  // (Slides, growing, blurring and wiping in and out, D184.)
  let dx = 0, blur = 0, wipe = 1;
  for (const [kind, p] of [[b.enter, enter], [b.exit, exit]] as const) {
    if (!['slide-left', 'slide-right', 'slide-up', 'scale', 'blur', 'wipe'].includes(kind) || (gs && gs.stagger > 0 && kind !== 'wipe' && kind !== 'scale')) continue;
    const st = animState(kind, p, size);
    dx += st.dx; dy += st.dy; scale *= st.scale; blur += st.blur; alpha *= st.alpha; wipe = Math.min(wipe, st.wipe);
  }
  const box = { x: left - pad + dx, y: y - h / 2 - pad + dy, w: w + 2 * pad, h: h + 2 * pad };
  if (alpha <= 0.002) { ctx.restore(); return null; }
  ctx.globalAlpha = Math.min(1, alpha);
  if (b.anchor && project) {
    const a = project(b.anchor[0], b.anchor[1]);
    if (a) {
      const [sx, sy] = nearestOnRect(box, a[0], a[1]);
      const grow = b.enter === 'none' ? 1 : easeOut(enter);
      const ex = sx + (a[0] - sx) * grow, ey = sy + (a[1] - sy) * grow, colour = b.pointer || o.color;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = Math.max(2, 4.5 * unit);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = colour;
      ctx.lineWidth = Math.max(1, 2.5 * unit);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      if (grow > 0.98) {
        ctx.beginPath();
        ctx.arc(a[0], a[1], Math.max(2, 6 * unit), 0, Math.PI * 2);
        ctx.fillStyle = colour;
        ctx.fill();
        ctx.lineWidth = Math.max(1, 1.8 * unit);
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.stroke();
      }
    }
  }
  if (scale !== 1) {
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    ctx.translate(cx, cy); ctx.scale(scale, scale); ctx.translate(-cx, -cy);
  }
  if (wipe < 1) { ctx.beginPath(); ctx.rect(box.x, box.y - box.h, box.w * wipe, box.h * 3); ctx.clip(); }
  if (blur > 0.05) ctx.filter = `blur(${blur.toFixed(1)}px)`;
  if (gs) drawPanel(ctx, box.x, box.y, box.w, box.h, b.radius * unit, o.background, gs.panel, unit);
  else if (o.background) {
    ctx.fillStyle = o.background;
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.w, box.h, Math.min(b.radius * unit, box.w / 2, box.h / 2));
    ctx.fill();
  }
  ctx.textBaseline = 'middle';
  ctx.textAlign = o.align;
  ctx.lineJoin = 'round';
  let left0 = shown;
  const inset = gs ? accentInset(gs.panel, unit) : 0;
  lines.forEach((line, i) => {
    let text = line;
    if (Number.isFinite(left0)) { const chars = [...line]; text = chars.slice(0, Math.max(0, left0)).join(''); left0 -= chars.length; }
    if (!text) return;
    const ly = y - h / 2 + dy + lineH * (i + 0.5);
    if (gs) {
      // Line after line (D184): each comes in on its own, a little after the one before.
      let lx = x + dx + (o.align === 'left' ? inset : 0);
      ctx.save();
      if (gs.stagger > 0) {
        const p = lineProgress(enter, i, lines.length, gs.stagger, b.seconds);
        const st = animState(['slide-left', 'slide-right', 'slide-up', 'blur', 'rise', 'fade'].includes(b.enter) ? b.enter : 'fade', p, size);
        ctx.globalAlpha *= st.alpha;
        lx += st.dx;
        if (st.blur > 0.05) ctx.filter = `blur(${st.blur.toFixed(1)}px)`;
        writeText(ctx, text, lx, ly + st.dy, size, o.color, { ...gs.text, upper: false }, unit, b.outline && b.outlineWidth > 0 ? { color: b.outline, width: 2 * b.outlineWidth * unit } : undefined);
      } else writeText(ctx, text, lx, ly, size, o.color, { ...gs.text, upper: false }, unit, b.outline && b.outlineWidth > 0 ? { color: b.outline, width: 2 * b.outlineWidth * unit } : undefined);
      ctx.restore();
      return;
    }
    if (b.outline && b.outlineWidth > 0) { ctx.strokeStyle = b.outline; ctx.lineWidth = 2 * b.outlineWidth * unit; ctx.strokeText(text, x + dx, ly); }
    ctx.fillStyle = o.color;
    ctx.fillText(text, x + dx, ly);
  });
  ctx.restore();
  return { id: o.id, ...box };
}

/**
 * Draw overlays onto a frame. Sizes are design pixels, scaled by `unit` (output width / 1920). Returns
 * where each went. `project` places a callout's point (D107) on the frame.
 */
/**
 * A text laid out steady, so that a date in it keeps its places as it changes from frame to frame:
 * every figure in a cell as wide as the widest figure, every month name centred in a cell as wide as the
 * widest month name; the rest as it is. The width is that of the steady layout (it does not change as the
 * figures and months do), and the runs are where each piece is drawn from the text's left end.
 */
export function steadyLayout(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, text: string, shows?: DateShows): { width: number; runs: Array<{ text: string; x: number; cell: number | null }> } {
  let digit = 0;
  for (const d of '0123456789') digit = Math.max(digit, ctx.measureText(d).width);
  let month = 0;
  // (present-112, D528) Room only for the month names the shot shows.
  for (const m of shows?.months.length ? shows.months : MONTH_NAMES) month = Math.max(month, ctx.measureText(m).width);
  const dayFigures = shows && !shows.twoFigureDays ? 1 : 2;
  const runs: Array<{ text: string; x: number; cell: number | null }> = [];
  let x = 0;
  const months = MONTH_NAMES.join('|');
  // (A day of the month, the number before a month's name, always takes two figures' room, set right.)
  const re = new RegExp(`(\\d{1,2})(?=\\s+(?:${months})\\b)|\\d|\\b(?:${months})\\b`, 'g');
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) { const t = text.slice(last, m.index); runs.push({ text: t, x, cell: null }); x += ctx.measureText(t).width; }
    if (m[1] !== undefined) {
      x += Math.max(0, dayFigures - m[1].length) * digit;
      for (const d of m[1]) { runs.push({ text: d, x, cell: digit }); x += digit; }
    } else {
      const cell = /\d/.test(m[0]) ? digit : month;
      runs.push({ text: m[0], x, cell });
      x += cell;
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) { const t = text.slice(last); runs.push({ text: t, x, cell: null }); x += ctx.measureText(t).width; }
  return { width: x, runs };
}

/** (D6009) What a shot's date keeps clear of on a map whose look has a frame: the frame's room from each side, and the panels inside it ([x, y, width, height], in the picture's points). */
export interface KeepClear {
  inset: number; panels: Array<[number, number, number, number]>;
  /** (D6011) The look's own hand for a shot's date, where its frame is a template's: the date is then written so, and the shot's plate is not drawn. */
  hand?: DateHand | null;
}

/** (D6011) How a look with a template's frame writes a shot's date: its typeface at a size, its ink, and its panel behind the date. */
export interface DateHand {
  font(size: number): string; colour: string;
  panel(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, x: number, y: number, w: number, h: number, unit: number): void;
}

/** (D6009) How far a box must move to stand inside the frame and clear of every panel: sideways only to come inside, then up from a panel in the lower half and down from one in the upper. */
export function clearOf(box: [number, number, number, number], width: number, height: number, keep: KeepClear, gap: number): [number, number] {
  const m = keep.inset + gap, [x0, y0, w, h] = box;
  const inside = (v: number, lo: number, hi: number): number => (hi < lo ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
  const x = inside(x0, m, width - m - w);
  let y = inside(y0, m, height - m - h);
  for (let n = 0; n < 6; n++) {
    const hit = keep.panels.find((p) => x < p[0] + p[2] + gap && x + w > p[0] - gap && y < p[1] + p[3] + gap && y + h > p[1] - gap);
    if (!hit) break;
    y = hit[1] + hit[3] / 2 > height / 2 ? hit[1] - gap - h : hit[1] + hit[3] + gap;
  }
  return [x - x0, y - y0];
}

export function drawOverlays(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, width: number, height: number, items: OverlayDraw[], unit: number, font: string, project?: (lon: number, lat: number) => [number, number] | null, keep?: KeepClear | null): OverlayRect[] {
  const rects: OverlayRect[] = [];
  for (const it of items) {
    const o = it.overlay;
    if (o.box) { const r = drawTextBox(ctx, it, width, height, unit, project); if (r) rects.push(r); continue; }
    const size = o.size * unit;
    ctx.save();
    ctx.globalAlpha = it.alpha;
    // (D6011) In the look's own hand where its frame is a template's (never a date the user gave a style of its own).
    const hand = o.kind === 'date' && !o.style ? keep?.hand ?? null : null;
    ctx.font = hand ? hand.font(size) : `600 ${size}px ${font}`;
    ctx.textBaseline = 'middle';
    let y = o.y * height;
    const x = o.x * width;
    // (Steady: a date's day and year keep their places, and the box its size, as the date changes. A text that
    // never changes, a title, is written as it is, D178: laid out steady, a month's name in it stood apart.)
    const lay = /\{[^}]+\}/.test(o.text) ? steadyLayout(ctx, it.text, it.shows) : { width: ctx.measureText(it.text).width, runs: [{ text: it.text, x: 0, cell: null }] };
    const w = lay.width;
    let left = o.align === 'left' ? x : o.align === 'center' ? x - w / 2 : x - w;
    const gs = o.style ? graphicStyleOf(o.style) : null;
    // (D6009) On a map with a frame the date keeps clear of the frame and of the panels inside it.
    if (keep && o.kind === 'date') { const [dx, dy] = clearOf([left - size * 0.35 - (gs ? accentInset(gs.panel, unit) : 0), y - size * 0.75, w + size * 0.7 + (gs ? accentInset(gs.panel, unit) : 0), size * 1.5], width, height, keep, 6 * unit); left += dx; y += dy; }
    if (hand) {
      const pad = size * 0.35;
      hand.panel(ctx, left - pad, y - size * 0.75, w + pad * 2, size * 1.5, unit);
      ctx.font = hand.font(size); ctx.textBaseline = 'middle'; ctx.fillStyle = hand.colour;
      for (const r of lay.runs) {
        ctx.textAlign = r.cell === null ? 'left' : 'center';
        ctx.fillText(r.text, r.cell === null ? left + r.x : left + r.x + r.cell / 2, y);
      }
      ctx.restore();
      rects.push({ id: o.id, x: left - pad, y: y - size * 0.75, w: w + pad * 2, h: size * 1.5 });
      continue;
    }
    if (gs) {
      // In a style of its own (D184): the date's or the title's panel and letters.
      const pad = size * 0.35, inset = accentInset(gs.panel, unit);
      drawPanel(ctx, left - pad - inset, y - size * 0.75, w + pad * 2 + inset, size * 1.5, size * 0.2, o.background, gs.panel, unit);
      for (const r of lay.runs) {
        ctx.textAlign = r.cell === null ? 'left' : 'center';
        writeText(ctx, r.text, r.cell === null ? left + r.x : left + r.x + r.cell / 2, y, size, o.color, { ...gs.text, upper: gs.text.upper, spacing: 0 }, unit);
      }
      ctx.restore();
      rects.push({ id: o.id, x: left - size * 0.35 - inset, y: y - size * 0.75, w: w + size * 0.7 + inset, h: size * 1.5 });
      continue;
    }
    if (o.background) {
      const pad = size * 0.35;
      ctx.fillStyle = o.background;
      ctx.beginPath();
      ctx.roundRect(left - pad, y - size * 0.75, w + pad * 2, size * 1.5, size * 0.2);
      ctx.fill();
    }
    ctx.fillStyle = o.color;
    for (const r of lay.runs) {
      ctx.textAlign = r.cell === null ? 'left' : 'center';
      ctx.fillText(r.text, r.cell === null ? left + r.x : left + r.x + r.cell / 2, y);
    }
    ctx.restore();
    rects.push({ id: o.id, x: left - size * 0.35, y: y - size * 0.75, w: w + size * 0.7, h: size * 1.5 });
  }
  return rects;
}
