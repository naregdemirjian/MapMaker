// Look 6 in the app's maps (D3011; docs/research/galaxy-look/PLAN.md, section 4): a galaxy made while the map goes on, a
// draft first and the finished one in its place later, and its pictures: a quick one while the view moves, all of it at
// rest. In the Galaxy Studio (D3020) a soft picture comes before the draft, and follows the dials. All the card's work goes in the engine's short slices (galaxy-volume.ts, D900), which hands out the time and
// learns what each kind of work costs; the processor's part is the workers' (galaxy6-view-work.ts).
//
// What is on the canvas is always a picture that is finished: the last one, laid where the view of now has it
// (galaxy6-view-eye.ts, `follows`), passing softly into the next.
import { type Card6, doJobs, type Pic } from './galaxy6-card.ts';
import { liftKind, liftPrograms } from './galaxy6-lifted.ts';
import { slightPrograms } from './galaxy6-make.ts';
import { along, small6 } from './galaxy6-light.ts';
import { AROUND_PROGRAM } from './galaxy6-around.ts';
import type { Going6 } from './galaxy6-live-stars.ts';
import { aroundJobs, deepIn, type Deep6, emptyJob, type Eye6, type Held6, leftOf, type Left6, longLens, type Look6, palePrograms, perPixel, type PhotoJob, type PhotoKind, photoPrograms, raysJob, showsLifted } from './galaxy6-photo.ts';
import { SAME_FS, WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { aheadOf, finePrograms, Live6, liveKind, livePrograms, starsOf } from './galaxy6-live.ts';
import { costOf, type Pace6, PACES, Pacer6, Way6 } from './galaxy6-live-pace.ts';
import { done6, LOST_MS, mark6, told6 } from './galaxy6-marks.ts';
import { allOf, between6, hasAll, netPrograms, Nets6, sameView, within } from './galaxy6-net.ts';
import { FROM_AFAR, youngShare } from './galaxy6-photo-stars.ts';
import { curveOf, tonePrograms } from './galaxy6-photo-tone.ts';
import type { Print6 } from './galaxy6-print.ts';
import type { Plan6 } from './galaxy6-plan.ts';
import { ALL, begun, Frame6, Galaxy6, type Jobs6, type Kind6, MOST_PIXELS, nearer, once, type Parts6, type Ready6, SAMPLES } from './galaxy6-ready.ts';
import { BROWSER, Shelf6 } from './galaxy6-shelf.ts';
import { layAway } from './galaxy6-shelved.ts';
import { exposureAt, eyeAt, eyeKey, eyeOf, follows, shownIn } from './galaxy6-view-eye.ts';
import { COARSER_FS, GROWN_FS, SHOW_FS } from './galaxy6-view-glsl.ts';
import type { On6 } from './galaxy6-view-on.ts';
import { askTables } from './galaxy6-view-work.ts';
import type { SpaceView } from './space-view.ts';

/** What the engine gives and takes. */
export interface Host6 {
  /** The time (ms) that may be asked of the card now (0: not now); what was sent; work to go on with between two frames; what a unit of a kind costs. */
  allow(): number; sent(parts: Parts6): void; pump(f: () => void): void; unit(kind: Kind6): number;
  /** (D3030) Nothing is fetched from what is kept on this computer, and nothing laid there: a galaxy made to be timed. */
  apart?: boolean;
}

/** How long a view counts as moving after its last change; how long one picture takes to pass into the next: into and out of the quick picture, to the finished galaxy (ms). */
const MOVING_MS = 140, FADE_MS = 220, FINISH_MS = 500;
/**
 * (D3031) The same of a view that is drawn whole in every frame. Once the camera has stood still for so long (ms) it gets so many frames more, made more finely
 * (and in all no later than so long after the movement, ms). Then the picture at rest is begun, and comes in over the last of them, which shows the same. What the galaxy's making (or its
 * stars being laid in lists) may have of a frame at the most (ms): what the frame itself leaves of so much; and what keeps it as fine as at rest while it moves, so much at the least. One such picture is made for every frame of the screen, for every other one of a fast screen: none so
 * soon after the last (ms); and it is to take the card no longer than such a share of the time from one to the next, of a 60th of a second at the most (ms). For so long after a movement (ms) the work at rest
 * comes in shorter slices, for the next to begin at once. How often it is asked whether what a movement begins with is there (ms).
 */
const LIVE_MS = 90, STANDS_LIVE = 30, STILLS = 3, STILLS_MS = 300, LIVE_FADE_MS = 160, FRAME_MS = 13.5, BESIDE_MS = 3, EARLY_MS = 10, BEHIND_MS = 150, SIXTIETH = 1000 / 60, WAKE_MS = 1500, READY_MS = 100;
/**
 * The studio (D3020): how long one soft picture takes to pass into the next (ms), or until the one after it comes, on a dial turned on and on; how long after a dial's last
 * change the draft is begun, and the finished galaxy; while another picture has the card the soft one takes a share of it (and
 * what it missed of that waiting for a slow page's frame, so much at most); how long a dial must stand where the finished galaxy
 * is still there before a soft picture in the making is given up for it: a dial dragged over that place goes on being answered (D3029).
 */
const PASS_MS = 300, DRAFT_AFTER = 300, HELD_SHARE = 0.1, OWED_MS = 400, STANDS_MS = 150;
const WHOLE_AFTER = 2500;
/** The time the making may take of a frame while the view moves (ms). */
const MAKE_MOVING = 8;
/** A view at rest whose galaxy or picture is being made is drawn again only so often (ms): the work goes on between the frames (the engine's pumps, which wait at most 300 ms for a frame). */
const LATER_MS = 120;
/** (D3030) How often the map at rest asks whether anything is new (ms; `waits`): that costs next to nothing, a frame of the map does. */
const ASKED_MS = 50;
/** (D3030) A new picture waits for the card to have done all else: how soon it is to be asked again (ms). */
const SOON_MS = 8;
/** (D3031) What a moving view owes since its last frame is done before the next one only if nothing was for so long (ms): a hand that goes on and on would never be answered by a new picture. */
const WAITS_MS = 65;
/** Not asked for a frame for so long (ms), it lets go of what is soon made again (half of what it holds on the card). */
const AWAY_MS = 60e3;
/** How a moving picture is made: its size, how many of its pixels share a ray (along one side), how many fewer stars (in steps of the zoom: 1 is a quarter of them). */
interface Quick6 { scale: number; by: number; fewer: number }
/** The soft picture at rest: it holds nothing finer. */
const SOFTLY: Quick6 = { scale: 1, by: 3, fewer: 0 };
/** The finest that keeps up is taken as a movement begins. */
const QUICK: readonly Quick6[] = [{ scale: 1, by: 2, fewer: 0 }, { scale: 1, by: 3, fewer: 0.5 }, { scale: 0.75, by: 2, fewer: 1 }, { scale: 0.5, by: 2, fewer: 1.5 }];
/** While a render, poster or film has the card, a picture has a tenth of it (D3029): without a graphics card, one that costs a quarter as much, or a dial would be answered once a minute. */
const HELD: readonly Quick6[] = [...QUICK, { scale: 0.5, by: 4, fewer: 2 }];
/**
 * A moving picture is to take no longer than this on a card (ms), in slices so short that the page keeps its 60 frames a
 * second: the last picture follows the view meanwhile. (Without a card the page is slower than that anyway.) What the
 * developing costs a pixel (in the card's units of `tone`).
 */
const QUICK_MS = 28, MOVING_SLICE = 14, TONE_UNITS = 32;
/** About how many stars a moving picture draws on the first of these ways, by the zoom (counted on the Milky Way). */
const QUICK_STARS = [[0.5, 1.5, 2.5], [0.4e6, 1.1e6, 3e6]] as const;
/**
 * (D3031) What lies beyond an older picture's edges is told by a small one of all the galaxy (`wide`): so many pixels wide and high; made how; made anew at rest where the view has turned by more than so many
 * degrees since.
 */
const WIDE = 640, WIDELY: Quick6 = { scale: 1, by: 3, fewer: 1 }, WIDE_TURN = 12;
/** The stars of a moving view are counted for one so many times as wide and high: they serve until it has moved beyond that. */
const ROOM = 1.25;

/** What a frame gets: the canvas; the samples of what it shows (0: a moving view's, or a soft picture); all done; not yet the finished galaxy; how far the making of that is (of 1); whether the canvas holds a new picture. */
export interface Seen6 { canvas: OffscreenCanvas | ImageBitmap; samples: number; done: boolean; draft: boolean; share: number; fresh: boolean }

/** (D3030) A picture as the map can draw it at once: which lies there, how, of which view and galaxy, with how many samples. */
interface Sheet6 { c: OffscreenCanvas; laid: string; of: string; key: string; samples: number }
/** A finished picture: of which view, seen how, how many samples it has (0: a moving view's), of which galaxy, developed how. */
interface Shown6 { pic: Pic; at: number; key: string; eye: Eye6; samples: number; of: Ready6; tone: string; /** How strong its far sky is; whether the gas above the layer was there; how much of what is drawn close in (`Ready6.far`). */ lifted: boolean; far: number; /** (D3031) A moving view's, as it was in its own frame. */ live?: boolean }
interface More6 { list: Jobs6; at: { n: number } }
interface Job6 { what: 'quick' | 'rest' | 'finer' | 'tone' | 'lift' | 'near' | 'lists' | 'net' | 'wide'; key: string; tone: string; list: Jobs6; at: { n: number }; begun: boolean }
/** What the map's frame asks for (`key`: the galaxy, the camera and what its light depends on; `seen`: without the galaxy). */
interface Wish6 { key: string; seen: string; /** (What its light depends on beside the camera.) */ lit: string; tone: string; eye: Eye6; look: Look6; dials: Look6 }

/** (D3030) Where finished galaxies are kept on this computer; one of a map is laid away when it has been at rest for so long (ms). */
export const SHELF = new Shelf6(BROWSER);
const SHELVE_AFTER = 1500;

export class View6 {
  readonly card: Card6;
  /** (Tests) What the studio's soft pictures have cost beside renders, by the prices known (ms). */
  beside = 0;
  private host: Host6; private canvas: OffscreenCanvas; private soft: boolean; private shelf: Shelf6 | null;
  private galaxy: Galaxy6 | null = null; private frames: Frame6[] = [];
  /** The studio's: the galaxy of the dials as they are now, while the soft picture of a moment before is finished; the last one that was more than a soft picture, kept until the next is made: Before, a start under the pointer and back again cost nothing. When its dials last changed, and to what. */
  private coming: Galaxy6 | null = null; private parked: Galaxy6 | null = null; private turned = 0; private asked = -1e9; private mapped = 0; private dials = ''; private heldNext = 0; private laid = ''; private saw = ''; private count = 0;
  /** The picture shown and the one before it, while that passes into it. */
  private is: Shown6 | null = null; private was: Shown6 | null = null; private spare: Pic | null = null; private since = 0; private lasts = 0;
  private job: Job6 | null = null; private wish: Wish6 | null = null; private changed = 0; private quick: Quick6 = QUICK[QUICK.length - 1];
  /** The programs of what a galaxy may have of its own (galaxy6-own.ts) were begun: for one that has it, and in the studio, where a dial may ask for it, as soon as something is shown. */
  private owns = false; private lifts = '';
  /** Likewise what a small galaxy has for itself (D3024). */
  private smalls = false;
  /** When it was last looked at. */
  private looked = 0; private away: ReturnType<typeof setTimeout> | undefined;
  /** (D3030) When the picture's size last changed; whether the last frame left the work to the moment after it. */
  private sized = -1e9; private owes = false;
  /** (D3031) The moment after a frame, when the page has its picture: the work it owes is done then. Whether what lies on the canvas is as small as the picture shown: a view at rest wants it large. */
  private after: ReturnType<typeof setTimeout> | undefined; private small = false; private worked = 0;
  /** (D3031) How long the view counts as moving after its last change, by how it is drawn; whether a moving view is drawn whole in every frame here (a graphics card, or a test asks for it). */
  private pause = MOVING_MS; private solid = false;
  /** (D3031) What lets a picture follow the camera where no frame can be one of its own: how deep lies what each shows; all the galaxy in a small one; room to lay them in for a sky that is seen through. */
  private nets: Nets6; private wide: Shown6 | null = null; private under: Pic | null = null;
  constructor(card: Card6, canvas: OffscreenCanvas, host: Host6, soft: boolean) {
    this.nets = new Nets6(card); this.card = card; this.canvas = canvas; this.host = host; this.soft = soft; this.shelf = host.apart ? null : SHELF; void this.shelf?.look(); void askTables();
    // (every program of its pictures begun at once, while the processor lays the foundation; those of its making: galaxy6-ready.ts, unless it lies finished on this computer)
    if (!soft) for (const [vs, fs] of [...photoPrograms(), ...tonePrograms(), ...[COARSER_FS, GROWN_FS, SAME_FS, SHOW_FS].map((f) => [WHOLE_VS, f] as const), ...liftPrograms(), ...netPrograms()]) card.ahead(vs, fs);
  }

  /** How things stand, for the tests: how far the making is, its times (ms), what the pictures take on the card now and took at most (MB), how the last moving picture was made; how many pictures were made, and the last of them that lies on the map. */
  get state(): { done: number; times: Record<string, number>; held: number; most: number; quick: Quick6; job: string; error: string | null; answered: boolean; pictures: number; seen: number; kept: boolean; waits: string; /** (D3031) A moving view's frames: how finely the last was made (PACES), how many times as long as counted they take this card, what the page has of each (ms), whether it was found too slow for them, how many it had since the camera stands, the times of the last ones (Way6). */ live: { pace: number; ratio: number; page: number; known: number; barred: boolean; judged: readonly number[]; stills: number; times: Array<readonly [number, number, number, number]> } | null } | null {
    const g = this.galaxy; return g && { done: g.done, times: { ...g.times }, held: Math.round(this.card.held / 1e6), most: Math.round(this.card.most / 1e6), quick: this.quick, job: this.job ? `${this.job.what} ${this.job.list.length} ${this.job.list[0]?.kind} ${this.job.at.n}/${this.job.list[0]?.units}` : '', error: g.error ? String(g.error) : null, answered: this.answered, pictures: this.count, seen: parseInt(this.laid) || 0, kept: g.kept6, waits: `${g.waits}; ${g.now ? (g.now.faint ? 'soft there' : 'one there') : 'none there'}; lent ${g.lent}; shown ${this.is ? 'yes' : 'no'}`, live: this.way && { pace: this.pacer.at, ratio: this.pacer.ratio, page: this.pacer.page, known: this.known.size, barred: this.pacer.barred, judged: this.pacer.judged, stills: this.stills, times: this.way.times } };
  }
  /** (D3030) Whether a program is still in the making. */
  get making(): boolean { return this.card.making; }
  /** (D3031) Whether the page waits for all the card has been given with every picture it takes from it: without a graphics card, and with one too slow for whole frames. */
  private get slowly(): boolean { return this.soft || this.pacer.barred; }
  /**
   * After a frame: nothing new to show for so long (ms; 0: ask again at once). (D3031: so too without a graphics card between two steps of the hand: the map drew the same view three times over, and waited each time for all
   * the card had been given; the next step came the later.)
   */
  get later(): number { const now = performance.now(), moves = now - this.changed < this.pause; return moves && (!this.slowly || this.was || this.is?.live) ? 0 : moves || this.onWay || this.owes ? SOON_MS : this.was || this.job?.what === 'tone' ? 0 : LATER_MS; }
  /**
   * (D3031) The map's next frame waits for the screen's next one: the last picture of a moving view was made for this very frame; or the card has two of them still to do (for no longer than so many ms): a frame now
   * would show what lies over the galaxy ahead of it, and the card would have more to do for nothing.
   */
  get early(): boolean {
    const now = performance.now(); if (!this.is?.live) return false; if (now - this.lived < EARLY_MS) return true; if (this.asked6 || now - this.lived > BEHIND_MS || !this.way || this.way.many(now) < 2) return false;
    return true;
  }
  /** Whether a test asks for a way of its own. */
  private asked6 = false;
  /**
   * (D3031) The usual time from one step of the hand to the next (ms), and how many frames came by since the last one. The camera stands still only once the next step is long overdue, and two frames had none (a page
   * that was held up has yet to hear of it): a larger frame between two steps takes longer and holds up the next, and all it is made in, the canvas too, would be made anew for it, and again for that.
   */
  private gap = SIXTIETH; private idle = 0;
  private stands(now: number): boolean { return this.idle > 1 && now - this.changed >= Math.min(Math.max(STANDS_LIVE, 2.5 * this.gap), LIVE_MS); }
  /** ... and whether the view moves so now: every frame of the screen wants a picture of its own. */
  get lively(): boolean { return !!this.is?.live && performance.now() - this.changed < this.pause; }
  /** What a frame would tell the map: the picture it would show, whether all is done, how far the making is, in steps of five in a hundred. */
  private told(now: number): string {
    const g = this.galaxy, is = this.is; if (!g || !is) return ''; const s = this.quietly(now) ? this.sheetOf() : undefined;
    return [s === undefined ? this.laying(1) : s?.laid, this.over(now), !g.whole || !!g.next || is.of !== g.now, Math.floor(20 * g.share)].join('|');
  }
  /**
   * (D3030) The map's view rests and its galaxy is still being made: asked in place of a frame. A frame laid on the canvas what lay there already, had it fetched from the card, and had the map's
   * own stars and names drawn anew, eight times a second: a fourth of all the time without a graphics card. The making goes on as after a frame (`held`: nothing is made, another picture has the
   * card). How long till this is to be asked again (ms); 0: a frame would show something new.
   */
  waits(now: number, held: boolean): number {
    const g = this.galaxy, w = this.wish; if (!g || !w || g.error || !this.later || (this.small && !this.is?.live && now - this.changed >= this.pause)) return 0;
    if (this.quietly(now)) { this.fetched(now); this.leave(); } if (this.told(now) !== this.saw) return 0;
    clearTimeout(this.away); this.away = setTimeout(() => { if (!this.card.gl.isContextLost()) this.rest(); }, AWAY_MS);
    this.looked = now; this.backFrom(g, now, held); if (held || g.lent) return ASKED_MS;
    this.clearParked(g, now); this.owes = false;
    try { this.work(now); if (!this.settled(performance.now())) this.host.pump(() => { if (this.wish === w && !g.lent) this.work(performance.now()); }); } finally { this.leave(); }
    return this.told(performance.now()) !== this.saw ? 0 : this.onWay || now - this.changed < this.pause ? SOON_MS : ASKED_MS;
  }
  /** The studio's galaxy, kept beside the map's own for a while, is let go of when the map's needs the room. */
  private clearParked(g: Galaxy6, now: number): void { if (this.parked && (g.done > 1 && !g.whole || now - this.asked > AWAY_MS)) { this.parked.release(); this.parked = null; } }
  /** Its galaxy for a picture other than the map's view, if it is this one (`make`: it has none yet); null: that picture has one of its own made. */
  lend(key: string, make: () => Galaxy6): Galaxy6 | null { if (this.parked?.key === key && this.galaxy?.key !== key) this.turnTo(this.parked); const g = (this.galaxy ??= make()); if (g.key !== key || g.error) return null; g.aim('whole'); return g; }
  /**
   * Whether the map's view moves, or moved a moment ago, or a dial of the studio's was turned that no picture shows yet: small pictures wait then; and (D3029) while a map just opened has not
   * shown its galaxy with all its shapes: they ask for the card every few ms, and could have it for themselves for ten seconds while the map stood empty.
   */
  get moves(): boolean {
    const now = performance.now(), studio = now - this.asked < 1000;
    return now - this.changed < 3 * MOVING_MS || (studio ? now - this.turned < 3 * MOVING_MS || !this.answered : now - this.looked < 1000 && !!this.galaxy && !this.galaxy.error && (!this.is || this.is.of.faint));
  }
  /** (D3030) Whether nothing moves and no dial waits for an answer: no frame is held up by what is under way. */
  get still(): boolean { const now = performance.now(); return now - this.changed >= MOVING_MS && (now - this.asked >= 1000 || (now - this.turned >= MOVING_MS && this.answered)); }
  /** Whether what is shown is of the galaxy as its dials are now. */
  private get answered(): boolean { const g = this.galaxy; return !!g && !this.coming && !!this.is && this.is.of === g.now && !!g.now; }
  /** Something went wrong with this galaxy: it is drawn as before look 6. */
  failed(key: string): boolean { return this.galaxy?.key === key && !!this.galaxy.error; }

  /** Whether this galaxy is made and seen with all it has. */
  has(key: string): boolean { return this.galaxy?.key === key && this.settled(performance.now()); }
  /** (D3030) Whether this galaxy, once finished, is still to be laid away on this computer: a few seconds; what else is made of it then waits for that. */
  lays(key: string): boolean { const g = this.galaxy; return g?.key === key && !!g.name && !g.kept6 && !g.error; }
  /** (D3041) This galaxy as far as it is made, for the layers of its 2D map; null: there is not more than a soft picture of it yet (`whole`: not the finished one), or another picture has it. */
  made(key: string, whole: boolean): Galaxy6 | null { const g = this.galaxy; return g?.key === key && !g.error && !g.lent && g.now && !g.now.faint && (!whole || (g.whole && !g.next)) ? g : null; }
  /** (D3030) This galaxy as the map has it, finished and at rest, for a small picture to be taken of it; 'soon': it or its picture is still on its way; null: the map has another, or is no longer looked at. (`mine`: it is lent for that small picture already.) */
  rested(key: string, mine = false): Galaxy6 | 'soon' | null {
    const g = this.galaxy, now = performance.now(); if (!g || g.key !== key || g.error) return null;
    return this.settled(now) && g.lent === mine ? g : now - this.looked < 2000 ? 'soon' : null;
  }

  /** Another galaxy takes the place of the one in hand, which is parked if there is more of it than a soft picture. The picture shown stays until the next. */
  private turnTo(next: Galaxy6, park = true): void {
    const was = this.galaxy; if (was === next) return;
    this.job = null; if (this.coming !== next) this.coming?.release(); this.coming = null;
    if (this.parked === next) this.parked = null;
    if (was) { if (park && was.now && !was.now.faint && !was.error) { this.parked?.release(); this.parked = was; } else was.release(); }
    this.galaxy = next;
  }
  /**
   * The studio's galaxy for these dials. The soft picture in hand is finished and shown before the next is begun, or a dial
   * dragged on would never be answered; of all the dials' places meanwhile only the last one is made.
   */
  private follow(key: string, plan: () => Plan6, fine: On6, now: number, held: boolean): Galaxy6 {
    this.asked = now; if (this.dials !== key) { this.dials = key; this.turned = now; }
    const g = this.galaxy, make = (): Galaxy6 => new Galaxy6(this.card, key, plan(), fine, this.soft, true, 'soft', this.shelf);
    const busy = !!g && !g.error && !g.lent && this.is?.of !== g.now && (!g.now || g.now.faint);
    if (g?.key === key) { this.coming?.release(); this.coming = null; }
    else if (this.parked?.key === key) { if (!busy || now - this.turned > STANDS_MS) this.turnTo(this.parked); }
    else {
      if (this.coming?.key !== key && (!busy || !this.coming)) { this.coming?.release(); this.coming = make(); }
      if (!busy) this.turnTo(this.coming!);
    }
    const on = this.galaxy!, rest = now - this.turned, shown = this.is?.of === on.now && !!on.now;
    if (on.key === key && !held) {
      // (a dial of the middle's light: the finished galaxy is still there, and takes the new light on)
      if (rest > DRAFT_AFTER && shown && on.now!.faint && this.parked?.becomes(on.ground)) { const p = this.parked; p.relight(key, plan()); this.turnTo(p); return p; }
      if (rest > DRAFT_AFTER && shown) on.aim('draft');
      if (rest > WHOLE_AFTER && shown && !on.now!.faint) { on.aim('whole'); this.parked?.release(); this.parked = null; }
    }
    return on;
  }
  /**
   * The galaxy as the map shows it now, on the engine's canvas; null while there is nothing yet. `held`: another picture
   * has the card (D909): nothing is made, the last picture stays. `studio`: the Galaxy Studio asks (D3020): a dial changed is
   * answered by a soft picture, and the galaxy is made on as the dials rest; `again`: the canvas is wanted even if nothing on it is new.
   */
  view(key: string, plan: () => Plan6, fine: On6, look: Look6, view: SpaceView, k: number, alpha: boolean, now: number, held = false, studio = false, again = true): Seen6 | null {
    clearTimeout(this.away); this.away = setTimeout(() => { if (!this.card.gl.isContextLost()) this.rest(); }, AWAY_MS);
    let g = this.galaxy;
    if (studio) g = this.follow(key, plan, fine, now, held);
    else {
      if (!g || g.key !== key) {
        if (held) return null;
        // (the studio's galaxy, or the map's own after the studio, if it is still there; and the studio's stays for a while: it may be opened again)
        const from = this.parked?.key === key ? this.parked : this.coming?.key === key ? this.coming : new Galaxy6(this.card, key, plan(), fine, this.soft, true, 'whole', this.shelf);
        this.turnTo(from, now - this.asked < AWAY_MS); g = from; if (this.is) this.dropPictures();
      }
      this.coming?.release(); this.coming = null; g.aim('whole');
      this.clearParked(g, now);
    }
    if (g.error) { if (this.is) this.dropPictures(); return null; }
    if (!this.owns && !this.soft && (g.plan.s.own || (studio && this.is))) { this.owns = true; for (const [vs, fs] of [...photoPrograms(false, true), AROUND_PROGRAM]) this.card.ahead(vs, fs); }
    const l = liftKind(g.plan.s), own = !!g.plan.s.own, lifts = `${l.blown ? 'blown' : l.broad ? 'broad' : l.web ? 'web' : ''} ${own} ${this.owns}`;
    if (this.lifts !== lifts && !this.soft) { this.lifts = lifts; for (const [vs, fs] of [...liftPrograms(own, l), ...(this.owns ? liftPrograms(true, l) : []), ...aheadOf(g.plan.s)]) this.card.ahead(vs, fs); }
    if (!this.smalls && !this.soft && small6(g.plan.s.unit) > 0) { this.smalls = true; for (const [vs, fs] of [...slightPrograms(), ...palePrograms()]) this.card.ahead(vs, fs); }
    const full = eyeOf(view, k, g.plan.ly), cap = Math.min(1, Math.sqrt(MOST_PIXELS / (full.eye.width * full.eye.height))), eye = eyeAt(full.eye, cap), dials: Look6 = { ...look, background: alpha ? 0 : look.background };
    // (what its light depends on; and what the developing alone does)
    const lit = [look.dust, look.gas, look.young, look.core, look.stars].join(','), seen = `${eyeKey(eye)}|${lit}`, wish: Wish6 = { key: `${g.key}|${seen}`, seen, lit, tone: [dials.exposure, dials.background, dials.glow].join(','), eye, look: { ...look, exposure: 1, background: 1, glow: 1 }, dials };
    const was = this.wish?.eye; this.looked = now;
    if (was?.width !== eye.width || was.height !== eye.height) this.sized = now;
    const begins = now - this.changed > this.pause; if (wish.seen !== this.wish?.seen) { if (begins) { this.quick = fine.quick === undefined ? this.pace(eye) : QUICK[Math.max(fine.quick, 0)]; this.gap = SIXTIETH; } else { const d = Math.min(now - this.changed, LIVE_MS) - this.gap; this.gap += d * (d > 0 ? 0.5 : 0.15); } this.changed = now; this.stills = this.idle = 0; } else this.idle++;
    this.wish = wish; const on = g; this.backFrom(on, now, held); this.asked6 = fine.quick !== undefined; this.solid = fine.quick === undefined ? !this.soft && !this.pacer.barred : fine.quick < 0; const lives = !held && !!on.now && !!this.is && this.lives(on.now, eye, fine.quick); this.pause = lives ? this.lingers : MOVING_MS; if ((this.solid || (fine.quick === undefined && !this.soft && this.pacer.asks(true))) && this.trying === undefined && !held) this.rehearse();
    const show = (): Seen6 | null => this.show(performance.now(), eye, full.at.map((v) => v * cap) as [number, number], Math.max(1, Math.round(full.w * cap)), Math.max(1, Math.round(full.h * cap)), alpha, again);
    try {
      // (D3030: without a graphics card shown first, then more work: the page, or the picture on its way, would wait for that. Lent to a small picture it is given back before the next frame.)
      // (So too the map's first frame after the studio's: what the studio showed, as the map has it.)
      // (D3031: and while the view moves: the work goes on while the page draws, and no frame waits for what was begun with it. Did nobody come by since the last one, its work is done before this one.)
      const first = (this.soft && (this.still || (!studio && this.asked > this.mapped))) || (this.slowly && !!this.is && !this.still && !lives && (!this.owes || now - this.worked < WAITS_MS)), seen = first ? show() : null; if (!studio) this.mapped = now;
      // (A picture the page takes from the card's canvas waits for all the card was given: the work comes after it. And while the picture's size changes, a map being opened or a window drawn larger, the picture in hand follows, and nothing is made for sizes gone a moment later: the page stood still for 0.4 s at the click on Use this galaxy.)
      this.owes = !!seen?.fresh && seen.canvas === this.canvas; const waits = this.owes || (this.soft && !!this.is && now - this.sized < MOVING_MS);
      if (lives && now - this.changed < this.pause) { if (!(this.is!.live && now - this.lived < EARLY_MS) && this.liveFrame(on, wish, now, begins, fine.quick) && !on.lent) this.besides(on, wish); return show(); }
      if (this.owes && !this.still && !held) this.after ??= setTimeout(() => { this.after = undefined; const g = this.galaxy; if (!this.owes || !g || g.error || g.lent) return; this.owes = false; try { this.work(performance.now()); } finally { this.leave(); } }, SOON_MS);
      if (!held) { if (!on.lent) { if (!waits) this.work(now); if (now - this.changed >= this.pause && !this.settled(performance.now())) this.host.pump(() => { if (this.wish === wish && !on.lent) this.work(performance.now()); }); if (!studio) this.shelveSoon(on); } }
      else if (studio && now >= this.heldNext) { const ms = this.work(now, true); this.beside += ms; this.heldNext = Math.max(this.heldNext, now - OWED_MS) + ms / HELD_SHARE; }
      if (on.error) { this.dropPictures(); return null; }
      return first ? seen : show();
    } catch (e) { g.error = e ?? new Error('look 6'); console.error('A galaxy of look 6 could not be drawn:', e); return null; }
    finally { this.leave(); }
  }

  /** (D3030) The galaxy that is being laid away on this computer, or will be in a moment. */
  private shelving: Galaxy6 | null = null;
  /** The map's galaxy, finished and at rest, is kept on this computer (galaxy6-shelved.ts): a part at a time, and only while nothing moves and nobody else asks for the card. */
  private shelveSoon(g: Galaxy6): void {
    if (this.shelving || !g.name || g.kept6 || !this.settled(performance.now())) return;
    this.shelving = g; setTimeout(() => { void this.shelve(g).catch(() => {}).finally(() => { this.shelving = null; }); }, SHELVE_AFTER);
  }
  private async shelve(g: Galaxy6): Promise<void> {
    const r = g.now, { name } = g, all = r?.all6 ?? null; if (!r || !all || this.galaxy !== g) return;
    const same = (): boolean => this.galaxy === g && g.now === r && g.name === name && !g.error && !this.card.gl.isContextLost();
    // (whether it is kept or not to be had room for: it is not tried again)
    if (await layAway(this.card, this.shelf!, name, all, async () => { for (;;) { await new Promise((then) => { setTimeout(then, 10); }); if (!same()) return false; if (this.still && !this.job && !g.lent && this.host.allow() > 0) return true; } }, () => this.leave()) || same()) g.kept6 = true;
  }
  /** The finest way of making the moving pictures that keeps up on this card, by what each kind of work has cost. */
  private pace(e: Eye6, ways = QUICK, rays: 'rays' | 'soft' = 'rays'): Quick6 {
    const u = this.host.unit, n = e.width * e.height, stars = along(nearer(e), ...QUICK_STARS);
    return ways.find((q) => n * q.scale ** 2 * (u(rays) / q.by ** 2 + TONE_UNITS * u('tone')) + stars * 4 ** -q.fewer * u('stars') + u('sky') < QUICK_MS) ?? ways[ways.length - 1];
  }
  /** Whether all of the view of now is made and shown. */
  private settled(now: number): boolean {
    const g = this.galaxy, w = this.wish, is = this.is; if (!g?.now || !g.whole || g.next || !w || this.job || is?.key !== w.key || is.samples < SAMPLES.length || is.tone !== w.tone || is.of !== g.now || now - this.since < this.lasts) return false;
    // (D3033: with nothing left to do for it, it is done, whatever may be missing)
    return this.spent === w || (is.far >= ALL && (!this.lists || this.listing(g.now, w)) && !this.fainter(g.now, w));
  }
  /** The view at rest there was found to be nothing left to do for. */
  private spent: Wish6 | null = null;
  /** ... and whether the map is told so: as soon as it rests. (D3033: asked in two ways, it was found done once and never told.) */
  private over(now: number): boolean { return now - this.changed >= Math.max(this.pause, MOVING_MS) && this.settled(now); }
  /** (D3033) A small picture that has the galaxy on loan gives it back between two slices once the map's view wants it. One that does not, whatever holds it, loses it after so long: it finds that out at its next step. */
  private backFrom(g: Galaxy6, now: number, held: boolean): void { if (held || !g.lent || this.settled(now)) this.missed = 0; else if (now - (this.missed ||= now) > LOST_MS) { this.missed = 0; g.lent = false; } }
  private missed = 0;

  /** A slice of the work. What goes wrong is told by the galaxy: it is drawn as before look 6. */
  private work(now: number, held = false): number {
    const g = this.galaxy; if (!g || g.error || this.card.gl.isContextLost() || (!held && this.soft && this.still && this.was)) return 0;
    try { const ms = this.slice(g, now, held); if (ms > 0) this.worked = now; return ms; } catch (e) { g.error = e ?? new Error('look 6'); console.error('A galaxy of look 6 could not be drawn:', e); return 0; }
  }
  /** The view's pictures first, the making with what time is left. */
  private slice(g: Galaxy6, now: number, held: boolean): number {
    const unit = this.host.unit;
    const has = this.host.allow(), moving = now - this.changed < this.pause, ms = !this.soft && (moving || now - this.changed < WAKE_MS) ? Math.min(has, MOVING_SLICE) : has;
    if (!(ms > 0)) return 0;
    const parts: Parts6 = []; let left = ms;
    for (let n = 0; n < 6 && left > 0.1 * ms; n++) {
      if (this.job && this.job.key !== this.wish!.key && (this.job.what !== 'quick' || !this.job.begun)) this.job = null;
      const j = (this.job ??= this.next(moving, held)); if (!j) { if (!moving && !held) this.spent = this.wish; break; }
      const did = doJobs<Kind6>(j.list, j.at, left, unit); j.begun ||= did.some((p) => p.units > 1);
      for (const p of did) left -= p.est; parts.push(...did);
      if (j.list.length) break;
      this.job = null;
    }
    if (g.done < 2 && (left > 0.15 * ms || !parts.length)) parts.push(...g.work(moving ? Math.min(left, MAKE_MOVING) : left, unit));
    if (parts.length) this.host.sent(parts);
    this.card.stop(); return parts.reduce((a, p) => a + p.est, 0);
  }
  /** What the view wants next. */
  private next(moving: boolean, held = false): Job6 | null {
    const g = this.galaxy!, w = this.wish!, is = this.is;
    if (!g.now) return null;
    if (!is || is.key !== w.key || (g.now.faint && is.of !== g.now)) return held ? this.quickJob(g.now, w, undefined, this.pace(w.eye, HELD, g.now.faint ? 'soft' : 'rays'), true) : this.quickJob(g.now, w);
    if (held) return is.tone !== w.tone ? this.toneJob(is, w) : null;
    if (!moving && g.next) {
      // (from the side the gas above the layer is made first (D3021): or the dust standing there would go, and come again with the next picture)
      g.finish(); const r = g.now; if (showsLifted(w.eye) && !r.h.lifted) { const l = r.lift(); return this.jobOf('lift', w, l.list, l.at); }
      return this.restJob(r, w, FINISH_MS);
    }
    if (is.tone !== w.tone) return this.toneJob(is, w);
    if (moving) return null;
    // (the very first picture came without its net, the sooner: that is made at once after it)
    const r = g.now, side = showsLifted(w.eye), bare = !is.samples && !is.live && !this.nets.has(w.key) ? this.netJob(r, w) : null;
    if (r.faint) return is.eye.width < w.eye.width ? this.quickJob(r, w, 1, SOFTLY) : bare; if (bare) return bare;
    if (side && !r.h.lifted) { const l = r.lift(); return this.jobOf('lift', w, l.list, l.at); }
    if (!side && r.h.lifted && !this.solid && Math.abs(w.eye.forward[2]) > 0.6) r.settle();
    if (!is.samples || is.of !== r || (side && !is.lifted)) return this.restJob(r, w, is.of !== r ? FINISH_MS : is.live ? LIVE_FADE_MS : FADE_MS);
    { const n = this.netJob(r, w); if (n) return n; }
    // close in: a picture as soon as coarser pieces cover it, then with all of them; a whole view has all its rays first (its own cells are as fine), then the pieces for whole views
    // (D3031: then what the next movement will ask for: its stars in lists; the gas above the layer, for a view turned down to the side)
    if (this.lists) { const l = this.listed(r, w); if (l) return this.jobOf('lists', w, l.list, l.at); } if (this.solid && !r.h.lifted) { const l = r.lift(); return this.jobOf('lift', w, l.list, l.at); }
    const far = r.far(w.eye), all = is.samples >= SAMPLES.length; if (far > is.far && far >= 2) return this.restJob(r, w, FINISH_MS, all);
    if (far < ALL && (all || !r.whole(w.eye))) { const n = r.nearer(w.eye); if (n) return this.jobOf('near', w, n.list, n.at); is.far = ALL; }
    if (is.samples < SAMPLES.length && g.whole) return this.finerJob(g.now, w);
    // (D3033: last the stars too faint for a moving frame to draw one by one, as this view has them)
    const l = this.fainter(r, w); return l && this.jobOf('lists', w, l.list, l.at);
  }

  private frame(w: number, h: number): Frame6 {
    let f = this.frames.find((x) => x.w === w && x.h === h);
    if (!f) { for (const old of this.frames.splice(1)) old.free(); f = new Frame6(this.card, w, h); }
    this.frames = [f, ...this.frames.filter((x) => x !== f)];
    return f;
  }
  /** The camera set for this view and these dials, the light developed, the picture shown. */
  private developed(f: Frame6, r: Ready6, e: Eye6, dials: Look6, then: (pic: Pic) => void): PhotoJob[] {
    const x = { smooth: f.smooth, points: f.points, sky: f.heaven }, gl = this.card.gl;
    return [
      once(() => { const m = exposureAt(r.meter, e); f.tone.level = m.level; f.tone.share = m.share; }),
      // (the exposure is the galaxy's own: nothing is brought back to measure it by)
      ...f.tone.develop(x, dials, r.h.facts).filter((j) => j.units > 1),
      once(() => {
        const p = this.spare && this.spare.w === f.w && this.spare.h === f.h ? this.spare : (this.card.free(this.spare), this.card.pic(f.w, f.h, gl.RGBA8, true)); this.spare = null;
        this.card.into(f.tone.picture); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, f.w, f.h); then(p);
      }),
    ];
  }
  /** A picture takes the shown one's place, at once or softly. */
  private put(next: Shown6, ms: number): void {
    const now = performance.now(), fading = !!this.was && now - this.since < this.lasts;
    if (!this.is) { this.is = next; this.since = now; this.lasts = 0; return; }
    // (a moving view's pictures come one after the other: the one at rest goes on passing into them; those of a dial's places pass into each other)
    if (this.soft) { const { gl } = this.card; gl.deleteSync(this.there); this.there = mark6(gl); }
    if (next.of !== this.is.of) ms ||= now - this.since < 3 * PASS_MS ? now - this.since : PASS_MS;
    if (!next.samples && (!this.is.samples || !ms) && next.of === this.is.of) { this.letGo(this.is); this.is = next; if (!fading) { this.lasts = 0; this.letWas(); } return; }
    this.letWas(); this.was = this.is; this.is = next; this.since = now; this.lasts = ms;
  }
  /** A picture done with: kept for the next one to be laid in, if none is. */
  private letGo(p: Shown6): void {
    // (D3031: one of all the galaxy tells later what lies beyond the edges of a nearer one)
    if (!p.live && this.galaxy?.now === p.of && hasAll(p.eye)) { const was = this.wide; this.wide = p; if (!was) return; p = was; }
    if (this.spare) this.card.free(p.pic); else this.spare = p.pic;
  }
  private keepNets(): void { this.nets.keep(this.is?.key, this.was?.key, this.wide?.key, this.job?.key); }
  private letWas(): void { if (this.was) { const { was } = this; this.was = null; this.letGo(was); this.keepNets(); } }

  /** What is left of the smooth lights in a moving view, whose young stars are fewer than the haze was made for. */
  private leftFew(h: Held6, d: Deep6, much: number): Left6 {
    const l = leftOf(d, much, h.facts.thrown), on = (m: number): number => (1 - h.facts.thrown) * youngShare(m);
    return { ...l, young: Math.max((1 - much * on(d.young)) / (1 - on(h.faintest)), 0) };
  }
  /** How faint a moving view's stars are drawn: some sixth of those at rest, always the brightest; more of them the nearer, in steps, as fewer lie in the picture. */
  private fewDeep(r: Ready6, e: Eye6): Deep6 {
    const z = Math.floor(2 * (nearer(e) + 1e-6)) / 2 - this.quick.fewer, d = deepIn(r.h, e);
    // (never fainter than from afar: at rest the bright places leave out no star above that)
    return { old: Math.min(d.old, FROM_AFAR, -3.75 + 0.7 * z), aged: Math.min(d.aged, FROM_AFAR, -3.75 + 0.7 * z), young: Math.min(d.young, -4 + 1.5 * z), strays: d.strays };
  }
  /** A moving view's picture: fewer rays through coarser gas, the brightest stars, everything else in the haze. (`spare`: beside a render the far sky of the soft picture before is taken again, if the view is the same.) */
  private quickJob(r: Ready6, w: Wish6, full?: number, q = this.quick, spare = false): Job6 {
    return this.jobOf('quick', w, this.quickly(r, w, full, q, spare, (x) => { this.put(x, this.is?.samples || full ? FADE_MS : 0); this.keepNets(); }));
  }
  /** (D3031) At rest, what lets the picture follow the camera where no frame can be one of its own: its net; where the view does not show all of the galaxy, a small picture of that, from about the same side. */
  private netJob(r: Ready6, w: Wish6): Job6 | null {
    if (!this.nets.has(w.key)) return this.jobOf('net', w, this.nets.jobs(w.key, r.heldFor(w.eye, 4 * perPixel(w.eye)), w.eye, w.look, r.faint));
    const all = this.wide; if (hasAll(w.eye) || (all && all.of === r && all.tone === w.tone && all.key.endsWith(`|${w.lit}`) && between6(all.eye, w.eye) < WIDE_TURN)) return null;
    return this.jobOf('wide', w, this.quickly(r, { ...w, key: `all ${w.key}`, eye: allOf(w.eye, WIDE) }, 0, WIDELY, false, (x) => { this.card.free(this.wide?.pic); this.wide = x; this.keepNets(); }));
  }
  private quickly(r: Ready6, w: Wish6, full: number | undefined, q: Quick6, spare: boolean, then: (x: Shown6) => void): Jobs6 {
    const card = this.card, sky = full ?? 1, lifted = showsLifted(w.eye) && !!r.h.lifted, veil = lifted ? 'moving' : null, e = eyeAt(w.eye, q.scale), f = this.frame(e.width, e.height), few = f.few(q.by), small: Eye6 = { ...e, width: few.light.w, height: few.light.h, focal: e.focal / q.by }, d = this.fewDeep(r, w.eye), h = r.heldFor(w.eye, q.by * perPixel(e));
    const deep = [d.old, d.aged, d.young].join(','), counts: PhotoJob[] = r.metering(w.eye), set = r.moving, { lot, print, unit } = r.h.facts, under = [lot, print.front, print.far, unit, eyeKey(e), sky.toFixed(2)].join(), same = spare && r.faint && f.under === under;
    if (!r.faint && (set.deep !== deep || !set.at || !shownIn(e, set.at, r.h.facts.own ? 6 : 1))) { const wide: Eye6 = { ...e, width: ROOM * e.width, height: ROOM * e.height }; counts.push(once(() => { set.deep = ''; }), ...set.stars.count(r.h, wide, d), once(() => { set.at = wide; set.deep = deep; })); }
    const grown = (from: Pic, into: Pic): PhotoJob => card.pass<PhotoKind>('tone', into, WHOLE_VS, GROWN_FS, () => ({ u_from: from, u_size: [f.w, f.h], u_by: q.by }), 1.5);
    return [
      ...counts, once(() => { f.holds = ''; if (!same) f.under = ''; }), raysJob(card, h, small, w.look, this.leftFew(h, d, r.faint ? 0 : w.look.stars), few, { lifted: veil, soft: r.faint }), ...(this.is ? this.nets.jobs(w.key, h, e, w.look, r.faint) : []), grown(few.light, f.smooth), grown(few.through, f.through), emptyJob(card, f.points), ...(same ? [] : [emptyJob(card, f.heaven)]),
      ...(r.faint ? [] : set.stars.draw(h, e, w.look, d, f.points, { lifted: veil })), ...aroundJobs(card, h, e, f.through, f.points, 1 / q.scale), ...(same ? [] : [r.sky.draw(e, f.through, sky, f.heaven, q.scale)]), once(() => { f.holds = w.key; f.under = under; }),
      ...this.developed(f, r, e, w.dials, (pic) => then({ pic, at: ++this.count, key: w.key, eye: e, samples: 0, of: r, tone: w.tone, lifted, far: 0 })),
    ];
  }
  /** (D3031) Its stars in lists: what is still to be done for this view. */
  private listed(r: Ready6, w: Wish6): Going6 | null { return r.faint || !(w.look.stars > 0) ? null : r.lists.next(r.h, r.heldFor(w.eye, perPixel(w.eye), r.h), w.eye); }
  /** (D3033) Its faintest stars, laid for the frames of the next movement, or (`runs`) of this one: what is still to be done for this view. */
  private fainter(r: Ready6, w: Wish6, runs = false): Going6 | null { const e = w.eye; if (!this.solid || r.faint || !(w.look.stars > 0) || !this.listing(r, w)) return null; const h = r.heldFor(e, perPixel(e), r.h); return r.lists.nextFaint(h, e, w.look, starsOf(r, h, e, w.look, PACES[this.pacer.at]).to, runs); }
  /** Whether the view at rest is to have its stars in lists: for its next movement; or for a card found too slow for that to be judged again, by all there is to draw. */
  private get lists(): boolean { return this.solid || (!this.soft && !this.asked6 && this.pacer.barred && this.pacer.asksIn <= 0); }
  /** Whether a view of it has a list of stars, all of it laid (they are let go of when the map is not looked at for a while). */
  private listing(r: Ready6, w: Wish6): boolean { return r.faint || !(w.look.stars > 0) || !!r.lists.of(w.eye)?.ready; }
  /**
   * (D3031) While the camera moves every frame is a whole picture of its own, as the camera sees the galaxy in it (galaxy6-live.ts): on a graphics card, as soon as the programs for that are there.
   * (`quick`: tests ask for a way of their own: -1 and less this one, always at the pace so far down.)
   */
  private lives(r: Ready6, e: Eye6, quick?: number): boolean {
    if (quick !== undefined) return quick < 0; if (this.soft || this.pacer.hopeless(this.counted(r, e)(PACES.length - 1))) return false;
    return this.ready(r, e);
  }
  /** What a frame of such a view counts at each pace. */
  private counted(r: Ready6, e: Eye6): (k: number) => number { const stars = r.faint ? 0 : r.lists.of(e)?.many ?? 0, side = showsLifted(e); return (k) => costOf(e, PACES[k], stars, side); }
  private kindOf(r: Ready6, e: Eye6): { kind: string; h: Held6; side: boolean; lifted: 'moving' | null } { const h = r.heldFor(e, perPixel(e), r.h), side = showsLifted(e), lifted = side && h.lifted ? 'moving' : null; return { kind: `${r.faint} ${liveKind(h, side, lifted)}`, h, side, lifted }; }
  /** Whether the programs for such a view are there (asked for now, if they were not); `fine`: those of its finest frames too, which no movement waits for. */
  private ready(r: Ready6, e: Eye6, fine = false): boolean {
    const { kind, h, side, lifted } = this.kindOf(r, e), of = fine ? `finely ${kind}` : kind; let all = this.can.get(of); if (!all) this.can.set(of, (all = fine && !r.faint ? finePrograms(h, side, lifted) : livePrograms(h, side, lifted, !r.faint)));
    if (all.length) { all = all.filter(([vs, fs]) => !this.card.ahead(vs, fs)); this.can.set(of, all); } return !all.length;
  }
  /** The programs each kind of a moving view still waits for. */
  private can = new Map<string, ReadonlyArray<readonly [string, string]>>();
  /** (D3033) For so long after the hand's last step (ms) it goes on as while it moved: till so many frames had the camera where it stands now. */
  private get lingers(): number { return this.stills < STILLS ? STILLS_MS : LIVE_MS; }
  private live: Live6 | null = null; /** How many frames it had since the camera stands still. */ private stills = STILLS;
  private lived = -1e9; private pacer = new Pacer6(); private way: Way6 | null = null;
  /** A frame of it given to the card in one piece; false: the card is still busy with two, and the last one stays. */
  private liveFrame(g: Galaxy6, w: Wish6, now: number, begins: boolean, quick?: number): boolean {
    const { card } = this, { gl } = card, r = g.now!, is = this.is!, side = showsLifted(w.eye), cost = this.counted(r, w.eye), way = (this.way ??= new Way6(gl, this.pacer)); this.pacer.finished = g.whole && !g.next && !r.faint;
    const stands = this.stands(now); this.job = null; if (quick === undefined && way.many() > 1) return false; if (stands) this.stills++;
    const at = quick === undefined ? (stands ? this.pacer.still(cost) : this.pacer.next(cost, begins)) : Math.min(-1 - quick, stands ? 2 : PACES.length - 1), e = eyeAt(w.eye, PACES[at].scale), live = (this.live ??= new Live6(card)); if (is.of !== r || !is.live) live.begins();
    const { width, height } = e, pic = this.spare && this.spare.w === width && this.spare.h === height ? this.spare : (card.free(this.spare), card.pic(width, height, gl.RGBA8, true)); this.spare = null;
    const jobs = live.frame(r, { eye: e, look: w.look, dials: w.dials, sky: 1 }, PACES[at], begins ? 1000 / 60 : Math.min(now - this.lived, 100), pic, false, stands); this.lived = now;
    for (const j of jobs) j.draw(0, j.units); this.letWas(); this.lasts = 0;
    this.put({ pic, at: ++this.count, key: w.key, eye: e, samples: 0, of: r, tone: w.tone, lifted: side && !!r.h.lifted, far: 0, live: true }, 0); way.sent(cost(at)); return true;
  }
  /** What time a frame of a moving view leaves goes to what is still being made: its stars in lists, the galaxy itself; and (D3033, a few ms in any case) to what keeps it as fine as at rest. */
  private besides(g: Galaxy6, w: Wish6): void {
    const r = g.now!, made = g.done >= 2, l: More6 | null = this.listed(r, w) ?? (made ? this.fresher(r, w) : null); if (!l && made) return;
    const ms = Math.min(this.host.allow(), Math.max(FRAME_MS - this.pacer.long(this.counted(r, w.eye)), l ? BESIDE_MS : 0)); if (!(ms > 1)) return;
    const { unit } = this.host, parts: Parts6 = l ? doJobs<Kind6>(begun(l.list), l.at, ms, unit) : g.work(Math.min(ms, MAKE_MOVING), unit); if (parts.length) this.host.sent(parts); this.card.stop(); if (l && !l.list.length) this.gasNext = !this.gasNext; this.way?.beside();
  }
  /** (D3033) As a view moves on: its faintest stars laid anew, and the finer pieces of gas it comes to see, in turns. */
  private fresher(r: Ready6, w: Wish6): More6 | null { const stars = (): More6 | null => this.fainter(r, w, true), gas = (): More6 | null => (r.faint || r.far(w.eye) >= ALL ? null : r.nearer(w.eye)); return this.gasNext ? gas() ?? stars() : stars() ?? gas(); }
  private gasNext = false;
  /**
   * (D3031) What a card is to have done once before anything moves, at rest, in small pictures nobody sees. It lays a program out only as it is first drawn with, for as long as several frames: so, as soon as they are
   * there, those for the view of now; then that view is drawn twice, coarsely, to learn how fast the card is, and whether whole frames are for it at all, and once more as finely as it should manage; and once the stars are in lists and the gas above the layer is
   * there, the programs for a view from above and from the side: as near as this one, which asks for the finer pieces or not. Of the finished galaxy it is drawn twice once more, and a card found too slow is asked again.
   */
  private rehearse(): void {
    const again = (ms = READY_MS): void => { this.trying = setTimeout(() => { this.trying = undefined; this.rehearse(); }, ms); }, g = this.galaxy, r = g?.now, w = this.wish, { gl } = this.card; if (!g || !r || !w || g.error || gl.isContextLost() || performance.now() - this.looked > AWAY_MS) return;
    const { eye } = w, { card, pacer } = this, small = (lat?: number): Eye6 => { const e = { ...eye, width: 160, height: 96 }; if (lat === undefined) return e; const { right, up, forward } = longLens(lat, 0, 0, 1, 1); return { ...e, right, up, forward }; };
    const whole = g.whole && !g.next && !r.faint && this.listing(r, w), free = !this.asked6, slow = free && pacer.hopeless(this.counted(r, eye)(PACES.length - 1)), asks = free && pacer.asks(whole), left = slow ? [] : [50, 4].map((lat) => small(lat)).filter((e) => !this.known.has(this.kindOf(r, e).kind));
    if (!asks && !left.length) { if (slow || (free && pacer.asks(true))) again(Math.max(pacer.asksIn, READY_MS)); return; }
    let idle = false; if (this.laidOut) { if (!done6(gl, this.laidOut)) return again(); idle = told6(gl, this.laidOut); gl.deleteSync(this.laidOut); this.laidOut = null; }
    if (!(asks ? [eye] : left).map((e) => this.ready(r, e, true)).every((x) => x) || !this.still || this.job || g.lent || (this.way?.many() ?? 0) > 0 || (!asks && (!this.listing(r, w) || (!r.faint && !r.h.lifted)))) return again();
    const draw = (e: Eye6, pace: Pace6): void => { const trial = new Live6(card), pic = card.pic(e.width, e.height, gl.RGBA8, true); for (const j of trial.frame(r, { eye: e, look: w.look, dials: w.dials, sky: 1 }, pace, SIXTIETH, pic, true)) j.draw(0, j.units); trial.free(); card.free(pic); };
    const own = `now ${this.kindOf(r, eye).kind}`, first = asks ? (this.known.has(own) ? [] : [small()]) : left;
    if (first.length) { for (const e of first) for (const k of [0, 2]) draw(e, { ...PACES[k], stars: 2e5 }); if (asks) this.known.add(own); else for (const e of left) this.known.add(this.kindOf(r, e).kind); }
    // (timed is only a card that is known to have done all it had: Way6.sent; one known to be quick from its first frame on: it wakes with that)
    // (and those timed are given to it once that one is done: beside it they seemed three times as quick as they are where the page heard late that it was done, GitHub's Mac at two pixels to a point)
    else if (idle) {
      const at = pacer.trial(this.counted(r, eye), whole), way = (this.way ??= new Way6(gl, pacer)), e = eyeAt(eye, PACES[at].scale);
      const timed = (): void => {
        if (way.many() > 0) { this.trying = setTimeout(timed, 2); return; } if (this.galaxy !== g || g.now !== r || !this.still || this.job || g.lent || gl.isContextLost()) return again();
        const from = performance.now(); draw(e, PACES[at]); draw(e, PACES[at]); way.sent(-2 * this.counted(r, eye)(at), from, whole); this.leave(); again();
      };
      if (pacer.known) { draw(e, PACES[at]); way.beside(); this.leave(); } return timed();
    }
    this.laidOut = mark6(gl); gl.flush(); this.leave(); return again(first.length ? READY_MS : EARLY_MS);
  }
  private known = new Set<string>(); private trying: ReturnType<typeof setTimeout> | undefined; private laidOut: WebGLSync | null = null;
  /** A view at rest: every pixel its ray (or `all` of them), every star. */
  private restJob(r: Ready6, w: Wish6, fade: number, all = false): Job6 {
    const e = w.eye, f = this.frame(e.width, e.height), far = r.far(e), h = r.heldFor(e, perPixel(e), r.h), lifted = showsLifted(e) && !!h.lifted;
    return this.jobOf('rest', w, [
      once(() => { f.holds = ''; }), ...r.light(f, h, e, w.look, { lifted, to: all ? SAMPLES.length : 1 }), once(() => { f.holds = w.key; }),
      ...this.developed(f, r, e, w.dials, (pic) => this.put({ pic, at: ++this.count, key: w.key, eye: e, samples: all ? SAMPLES.length : 1, of: r, tone: w.tone, lifted, far }, fade)),
    ]);
  }
  /** The view at rest once more: more rays round each pixel's middle, for smooth edges. */
  private finerJob(r: Ready6, w: Wish6): Job6 {
    const e = w.eye, f = this.frame(e.width, e.height), h = r.heldFor(e, perPixel(e), r.h), lifted = showsLifted(e) && !!h.lifted, far = this.is!.far;
    if (f.holds !== w.key) return this.restJob(r, w, FADE_MS);
    return this.jobOf('finer', w, [...r.light(f, h, e, w.look, { lifted, from: 1, to: SAMPLES.length }), ...this.developed(f, r, e, w.dials, (pic) => this.put({ pic, at: ++this.count, key: w.key, eye: e, samples: SAMPLES.length, of: r, tone: w.tone, lifted, far }, FADE_MS))]);
  }
  /** Another brightness, glow or sky: the light in hand developed anew. */
  private toneJob(is: Shown6, w: Wish6): Job6 {
    const f = this.frames.find((x) => x.holds === w.key && x.w === is.eye.width && x.h === is.eye.height);
    return f ? this.jobOf('tone', w, this.developed(f, is.of, is.eye, w.dials, (pic) => { this.letWas(); this.lasts = 0; this.letGo(this.is!); this.is = { ...is, pic, at: ++this.count, tone: w.tone }; })) : this.quickJob(this.galaxy!.now!, w);
  }
  private jobOf(what: Job6['what'], w: Wish6, list: Jobs6, at = { n: 0 }): Job6 { return { what, key: w.key, tone: w.tone, list: begun(list), at, begun: false }; }

  /** An empty drawing's corners. */
  private none: WebGLVertexArrayObject | null = null;
  private get empty(): WebGLVertexArrayObject { return (this.none ??= this.card.gl.createVertexArray()!); }
  /** Lays the pictures in hand on the canvas as the view of now has them. */
  private show(now: number, e: Eye6, at: readonly [number, number], w: number, h: number, alpha: boolean, again: boolean): Seen6 | null {
    const is = this.is, c = this.canvas; if (!is) { this.saw = ''; return null; }
    // (D3031: a moving view's coarser frame lies on a canvas as small as itself, and the map lays that as large as it is to be: filling a large one and copying it cost a small card half as much as the frame;
    // so too a small picture that follows the camera over its net: without a graphics card that costs a third)
    const by = is.live || (!is.samples && !this.was && now - this.changed < this.pause) ? Math.min(is.eye.width / e.width, 1) : 1; this.small = by < 1; const of = [this.wish!.seen, alpha, w, h, by].join('|'), of1 = (v: number): number => Math.max(Math.round(v * by), 1);
    this.asks = by < 1 ? { e: { ...eyeAt(e, by), width: is.eye.width, height: is.eye.height }, at: [at[0] * by, at[1] * by], w: of1(w), h: of1(h), alpha, of } : { e, at, w, h, alpha, of };
    // (`draft`: what is shown is not yet the galaxy with all its detail)
    const g = this.galaxy!, seen = (samples: number, done: boolean): Omit<Seen6, 'fresh'> => ({ canvas: c, samples, done: done && this.over(now), draft: !g.whole || !!g.next || is.of !== g.now, share: g.share });
    if (this.quietly(now)) {
      const s = this.fetched(now), was = this.laid; this.saw = this.told(now);
      if (s) { this.laid = s.laid; return { ...seen(s.key === this.wish!.key ? s.samples : 0, s.laid === this.laying(1)), canvas: s.c, fresh: again || was !== s.laid }; }
      // (nothing seen yet: it is on its way; the studio goes on showing what it has)
      if (!was) return null; if (!again) return { ...seen(0, false), fresh: false };
    }
    const t = this.passed(now), laid = this.laying(t), fresh = laid !== this.laid; this.saw = this.told(now); this.laid = laid;
    if (fresh || again) { const a = this.asks; if (c.width !== a.w || c.height !== a.h) { c.width = a.w; c.height = a.h; } this.lay(t, null); this.given?.close(); this.given = is.live && !this.soft && c.transferToImageBitmap ? c.transferToImageBitmap() : null; }
    return { ...seen(is.key === this.wish!.key ? is.samples : 0, true), canvas: this.given ?? c, fresh: fresh || again };
  }
  /** (D3031) A moving view's frame as the page has it, till the next: handed over as it is, where a canvas would be copied first, each time into a new picture. */
  private given: ImageBitmap | null = null;
  /** How far the picture before has passed into the one shown (1: wholly; it is let go of). */
  private passed(now: number): number { const t = this.was && this.lasts > 0 ? Math.min((now - this.since) / this.lasts, 1) : 1; if (t >= 1) { this.letWas(); this.lasts = 0; } return t; }
  /** What lies on the canvas then: which picture, developed how, how far passed into, as which view shows it. */
  private laying(t: number): string { const is = this.is!; return [is.at, is.tone, this.was ? t : 1, this.asks?.of].join('|'); }
  /** The view the last frame asked for: where the pictures lie in it. */
  private asks: { e: Eye6; at: readonly [number, number]; w: number; h: number; alpha: boolean; of: string } | null = null;
  /** Draws the pictures in hand where the last frame wants them, into a picture (null: the canvas). */
  private lay(t: number, into: Pic | null): void {
    const { e, at, w, h, alpha } = this.asks!, is = this.is!, { card } = this, { gl } = card, was = this.was ?? is, p = card.program(WHOLE_VS, SHOW_FS);
    // (D3031: a moving view's last picture stays as it is where the card is late with the next: a true one of a frame before, and all the window full)
    const its = (x: Shown6): boolean => x.key === this.wish!.key || (!!x.live && Math.abs(x.eye.width * e.height - e.width * x.eye.height) < 2 * Math.max(e.width, e.height)), whole = (x: Shown6): number[] => (its(x) ? null : follows(e, x.eye)) ?? [1 / e.width, 0, 0, 0, 1 / e.height, 0, 0, 0, 1];
    if ([was, is].some((x) => !its(x) && !sameView(x.eye, e))) return this.follow6(t, into);
    this.onto(into, w, h);
    card.use(p, { u_was: was.pic, u_is: is.pic, u_wasAt: whole(was), u_isAt: whole(is), u_mix: this.was ? t * t * (3 - 2 * t) : 1, u_clear: alpha, u_dark: skyShown(is.of.h.facts.print), u_at: at });
    gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  private onto(into: Pic | null, w: number, h: number): void { const { gl } = this.card; if (into) this.card.into(into); else gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.colorMask(true, true, true, true); }
  /** (D3031) The same for a view that has moved on since: each picture as what it shows lies in space, behind them the small one of all the galaxy where they do not fill the window (galaxy6-net.ts). */
  private follow6(t: number, into: Pic | null): void {
    const { e, at, w, h, alpha } = this.asks!, { card, was, wide } = this, is = this.is!, { gl } = card, dark = alpha ? [0, 0, 0] : skyShown(is.of.h.facts.print), behind = wide?.of === is.of && !within(is.eye, e, at, w, h) ? wide : null;
    // (seen through: laid together first, and then as much of it as there is light)
    let to = into; if (alpha) { if (this.under?.w !== w || this.under.h !== h) { card.free(this.under); this.under = card.pic(w, h, gl.RGBA8, false); } to = this.under; }
    this.onto(to, w, h); const sky = alpha ? skyShown(is.of.h.facts.print) : [0, 0, 0]; gl.clearColor(sky[0], sky[1], sky[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.clearColor(0, 0, 0, 0);
    if (behind) this.nets.draw(behind, e, at, w, h, dark, 1, false); if (was) this.nets.draw(was, e, at, w, h, dark, 1, !!behind); this.nets.draw(is, e, at, w, h, dark, was ? t * t * (3 - 2 * t) : 1, !!behind);
    if (!alpha) return; const p = card.program(WHOLE_VS, SHOW_FS), one = [1 / w, 0, 0, 0, 1 / h, 0, 0, 0, 1]; this.onto(into, w, h);
    card.use(p, { u_was: to!, u_is: to!, u_wasAt: one, u_isAt: one, u_mix: 1, u_clear: true, u_dark: sky, u_at: [0, 0] }); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /**
   * (D3030) Without a graphics card the page stands still until the card has done all it was given, whenever a picture is taken from its canvas. So while the view rests the picture is drawn
   * into one of its own (`pane`) and brought back as numbers beside the page (`onWay`), and lies then on a sheet, to be drawn as often as the map likes; the card has more to do behind it.
   */
  private quietly(now: number): boolean { return this.soft && now - this.changed >= MOVING_MS && !!this.asks && !this.asks.alpha && typeof OffscreenCanvas !== 'undefined'; }
  private sheet: Sheet6 | null = null; private pane: Pic | null = null; private there: WebGLSync | null = null;
  private onWay: (Omit<Sheet6, 'c'> & { b: WebGLBuffer; f: WebGLSync; w: number; h: number }) | null = null;
  /** The sheet, if it shows the view asked for. */
  private sheetOf(): Sheet6 | null { return this.sheet?.of === this.asks?.of ? this.sheet : null; }
  /** The same after what was on its way was laid on it, if it is there by now; and the next picture sent for, if there is something new. */
  private fetched(now: number): Sheet6 | null {
    const { card } = this, { gl } = card, a = this.asks!, is = this.is, r = this.onWay, come = (f: WebGLSync): boolean => done6(gl, f);
    if (!is || gl.isContextLost()) return this.sheetOf();
    if (r && come(r.f)) {
      const { w, h } = r, row = 4 * w, px = new Uint8Array(row * h), up = new Uint8ClampedArray(row * h); this.onWay = null;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(r.b); gl.deleteSync(r.f);
      if (r.of === a.of) {
        for (let y = 0; y < h; y++) up.set(px.subarray((h - 1 - y) * row, (h - y) * row), y * row);
        const { c } = (this.sheet = { c: this.sheet?.c ?? new OffscreenCanvas(w, h), laid: r.laid, of: r.of, key: r.key, samples: r.samples }); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        c.getContext('2d', { willReadFrequently: true })!.putImageData(new ImageData(up, w, h), 0, 0);
      }
    }
    // (one picture passes into the next from when that is there)
    if (this.there) {
      const on = come(this.there); if (on) { gl.deleteSync(this.there); this.there = null; }
      if (this.was) { this.since = on ? now - 0.2 * this.lasts : now; if (!on) return this.sheetOf(); }
    }
    if (!this.onWay) {
      const t = this.passed(now), laid = this.laying(t), { w, h } = a;
      if (this.sheetOf()?.laid !== laid) {
        if (this.pane?.w !== w || this.pane.h !== h) { card.free(this.pane); this.pane = card.pic(w, h, gl.RGBA8, false); }
        this.lay(t, this.pane); const b = gl.createBuffer()!; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, 4 * w * h, gl.STREAM_READ);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.onWay = { b, f: mark6(gl), w, h, laid, of: a.of, key: is.key, samples: is.samples }; gl.flush();
      }
    }
    return this.sheetOf();
  }
  /** Nothing of a galaxy let go of is to be shown again. */
  private unlaid(): void { const { gl } = this.card, r = this.onWay; if (r) { gl.deleteBuffer(r.b); gl.deleteSync(r.f); } gl.deleteSync(this.there); this.onWay = this.there = this.sheet = null; this.laid = ''; this.card.free(this.pane); this.pane = null; }
  /** Leaves the card as the engine's other work expects it. */
  private leave(): void {
    const gl = this.card.gl;
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.colorMask(true, true, true, true); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }

  /** Lets go of what a moving view is made in. */
  private unlive(): void { this.live?.free(); this.live = null; this.way?.free(); this.way = null; this.given?.close(); this.given = null; }
  /** Lets go of the galaxy and its last pictures. */
  private drop(): void { this.dropPictures(); for (const g of [this.galaxy, this.coming, this.parked]) g?.release(); this.galaxy = this.coming = this.parked = null; this.dials = ''; }
  private dropPictures(): void { this.job = null; this.unlaid(); this.card.free(this.is?.pic, this.was?.pic, this.wide?.pic, this.spare); this.is = this.was = this.wide = this.spare = null; this.nets.keep(); this.lasts = 0; for (const f of this.frames) f.holds = ''; }
  /** Lets go of all but the made galaxy and the picture shown: the studio, or a final picture, wants the card, or the map is no longer looked at. */
  rest(): void {
    if (!this.frames.length && !this.galaxy?.busy && !this.live) return;
    this.job = null; this.letWas(); this.lasts = 0; this.card.free(this.spare, this.pane, this.wide?.pic, this.under); this.spare = this.pane = this.wide = this.under = null; for (const f of this.frames.splice(0)) f.free(); this.unlive();
    this.galaxy?.rest(); this.parked?.rest(); this.leave();
  }
  /** Lets go of all it holds on the card (another look's galaxy is drawn now). */
  clear(): void { clearTimeout(this.away); clearTimeout(this.after); clearTimeout(this.trying); this.after = this.trying = undefined; this.unlive(); this.nets.free(); this.card.free(this.under); this.under = null; if (!this.galaxy && !this.parked && !this.frames.length) return; this.drop(); for (const f of this.frames.splice(0)) f.free(); }
}
/** The dark sky as the developing shows it (of 1). */
export const skyShown = (print: Print6): number[] => { const c = curveOf(print), m = print.skyColour.reduce((a, v) => a + v, 0) / 3; return print.skyColour.map((v) => Math.asinh((v * c.dark) / m / c.knee) / c.stretch); };
