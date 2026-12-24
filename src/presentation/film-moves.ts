// Films made for the user show their borders moving (docs/research/borders/PLAN.md, section 9 step 6; D9008): every
// change, by itself; the film stands a moment before the first, gives the last its whole time, and rests on the
// finished map. The plain shot (`defaultShot`) stays what it is: it also draws posters, small pictures, the globe's map
// and other pictures of one date, which must show the map as on that date.
//
// How long a film must stand is worked out from the history as it stands, on the film's own clock, by asking the
// renderer what is still on its way after the last change (`movesAt`: nothing is drawn). A film whose standing is the
// software's (`standing.auto`) is read through `filmNow`, so a change recorded after the film was made is given its
// time as well. Its length, dates and everything set in it stay as they are.
import type { World } from '../world-model/world.ts';
import type { Engine, Assignment } from '../temporal-engine/engine.ts';
import { type Instant, compare, addMs, fromJSONValue, isNoDate } from '../core-time/index.ts';
import { MapRenderer } from '../render-engine/map-renderer.ts';
import { borderMovesOf, playWay } from '../domain/border-settings.ts';
import { givesLand, hasBorderMoves } from '../domain/border-switches.ts';
import { inTurn } from '../domain/border-moves.ts';
import { cameraMoves, eventScreenSeconds, rescaleShot, screenSecondsSince, shotTransitions, timeAt, type ShotSettings, type ShotTransitions } from './sequence.ts';
import { transitionOptions, visibleLayers } from './export-driver.ts';
import { datesWithin, standingFrames, standingNeeded, FOR_THE_DATES, STAND_BEFORE, type FilmChanges, type Standing } from './film-standing.ts';

/** The first and the last moment at which a film's borders change within its dates: a change sets off, or (the last) one recorded as moving arrives. Null: they never do. */
export function changesIn(world: World, engine: Engine, shot: ShotSettings): { first: Instant; last: Instant } | null {
  const from = fromJSONValue(shot.time[0].at), to = fromJSONValue(shot.time[shot.time.length - 1].at);
  if (!Number.isFinite(from.day) || !Number.isFinite(to.day) || compare(from, to) > 0) return null;
  let first: Instant | null = null, last: Instant | null = null;
  for (const layerId of visibleLayers(world, shot)) {
    if (world.get('layer', layerId)?.kind !== 'partition') continue;
    const list = engine.changesOf(layerId), counts = (a: Assignment) => engine.landOf(shot.spaceId, layerId, a).length > 0;
    let i0 = 0;
    while (i0 < list.length && compare(list[i0].t, from) < 0) i0++;
    for (let i = i0; i < list.length && compare(list[i].t, to) <= 0 && (!first || compare(list[i].t, first) < 0); i++) if (counts(list[i])) { first = list[i].t; break; }
    for (let i = list.length - 1; i >= i0 && (!last || compare(list[i].t, last) > 0); i--) if (compare(list[i].t, to) <= 0 && counts(list[i])) { last = list[i].t; break; }
    // (Also one that set off before the film: it is seen to arrive.)
    for (const a of list) if (a.transition && compare(a.end, a.t) > 0 && compare(a.end, to) <= 0 && compare(a.end, from) > 0 && (!last || compare(a.end, last) > 0) && counts(a)) last = a.end;
  }
  // (Only an arrival, nothing that sets off: the film need not stand at its start.)
  return last ? { first: first ?? last, last } : null;
}

/** Seconds in whole frames, never less than asked (a hair over a whole number is that number). */
const whole = (seconds: number, fps: number): number => Math.max(0, Math.ceil(seconds * fps - 1e-3));

/** A film whose dates take `dates` frames on screen, standing `s` before and after them; everything timed by frames keeps its place. */
function spread(shot: ShotSettings, dates: number, s: Standing): ShotSettings {
  const frames = whole(s.before, shot.fps) + Math.max(1, dates) + whole(s.after, shot.fps) + 1;
  return { ...(frames === shot.frames ? shot : rescaleShot(shot, shot.fps, frames)), standing: s };
}

/** How long a move is looked for after a film's last change (seconds of film): as long as any could take; longer where every change takes its full time and the next waits. (Where one is on its way to the very end of that, it is looked for longer: `LOOKED_AT_MOST`.) */
function lookedFor(world: World, tr: ShotTransitions): number {
  let own = 0;
  for (const e of world.all('event')) if (e.presentation?.includes('"screen"')) own = Math.max(own, eventScreenSeconds(e.presentation) ?? 0);
  // (D9028: what follows on from an event's own time waits for it, and arrives after it.)
  return Math.min(120, Math.max(8, 2 * tr.seconds + 4, own && own + 2 * tr.seconds + 2) * (tr.full ? 2 : 1));
}
/** (D9030) Events with a time of their own on the screen wait for one another, in a row as long as the user makes it. */
const LOOKED_AT_MOST = 480;
/** Two looks are this far apart (seconds): every move of a film lasts longer. */
const LOOKS_APART = 0.25;
let quiet: MapRenderer | null = null;

/** Where a film's changes fall in its dates, and how long after the last of them the borders are at rest when its dates take `dates` frames. */
function filmChanges(world: World, engine: Engine, shot: ShotSettings, dates: number, c = changesIn(world, engine, shot)): FilmChanges | null {
  if (!c) return null;
  // (Where in the dates: on the film without its standing.)
  const bare: ShotSettings = { ...shot, standing: undefined }, takes = Math.max(1e-6, (shot.frames - 1) / shot.fps);
  const at = (t: Instant) => { const s = -screenSecondsSince(bare, 0, t); return Number.isFinite(s) ? Math.max(0, Math.min(1, s / takes)) : 0; };
  const first = at(c.first), last = at(c.last);
  const r = (quiet ??= new MapRenderer());
  // A trial film whose dates take so long, with time enough after them for any move to arrive.
  for (let after = lookedFor(world, shotTransitions(shot)), least = 0; ; after *= 2) {
    const probe = spread(shot, dates, { before: STAND_BEFORE, after, uncut: true }), st = standingFrames(probe.standing!, probe.fps, probe.frames);
    if (!st) return { first, last, settles: 0 };
    const layers = visibleLayers(world, probe), n = probe.frames - 1;
    const onTheWay = (f: number) => r.movesAt(world, engine, shot.spaceId, layers, timeAt(probe, f), transitionOptions(probe, f));
    // What is still on its way at the very end and goes by history's own dates does not arrive in this film at all.
    const atEnd = onTheWay(n), never = new Set(atEnd.filter((m) => m.until).map((m) => m.effectId));
    const lastFrame = st.before + last * (n - st.before - st.after), step = Math.max(1, Math.round(Math.max(LOOKS_APART, after / LOOKED_AT_MOST) * shot.fps));
    const busy = (f: number) => onTheWay(f).some((m) => !never.has(m.effectId));
    let hi = n, lo = n - step;
    // (Pressed together to be there by the very end, or not there even then.)
    const stuck = atEnd.length > never.size;
    if ((stuck || busy(lo)) && after < LOOKED_AT_MOST) { least ||= (n - lastFrame) / shot.fps; continue; }
    // (What is not there after all that time is let be; the others are waited for.)
    if (stuck) for (const m of atEnd) never.add(m.effectId);
    while (lo > lastFrame && !busy(lo)) { hi = lo; lo -= step; }
    if (lo <= lastFrame) lo = Math.floor(lastFrame);
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (busy(mid)) lo = mid; else hi = mid; }
    return { first, last, settles: Math.max(stuck ? least : 0, (hi - lastFrame) / shot.fps) };
  }
}

/**
 * The standing a film of its present length needs: what is set by hand stays, the rest is worked out. How long the last
 * change takes hangs on how fast the dates go (a run of steps keeps its pace, and one a little further apart is no run),
 * so the length of the dates is looked for, in whole frames: each guess is tried on the film itself, between the longest
 * that fits so far and the shortest that does not. A standing that still does is left exactly as it is kept.
 */
function standingFor(world: World, engine: Engine, shot: ShotSettings): Standing {
  const now = shot.standing!, fps = shot.fps, n = shot.frames - 1, handBefore = now.auto === 'after', handAfter = now.auto === 'before';
  const by = { ...(handBefore ? { before: now.before } : {}), ...(handAfter ? { after: now.after } : {}) };
  const c = changesIn(world, engine, shot), least = Math.max(1, Math.ceil(n * FOR_THE_DATES));
  const given = (before: number, after: number): Standing => ({ before: handBefore ? now.before : before / fps, after: handAfter ? now.after : after / fps, auto: now.auto });
  if (!c) return !now.before && !now.after ? now : given(0, 0);
  const inFrames = (s: { before: number; after: number }) => ({ before: whole(by.before ?? s.before, fps), after: whole(by.after ?? s.after, fps) });
  // (A film that needs no standing is kept as one that stands 0 seconds.)
  const kept = standingFrames(now, fps, shot.frames) ?? (now.before || now.after ? null : { before: 0, after: 0 }), first = datesWithin(n / fps, { first: 0, last: 1, settles: shotTransitions(shot).seconds }, by);
  let fits = 0, over = n + 1, best: Standing | null = null, d = kept ? n - kept.before - kept.after : Math.round(first * fps);
  for (let k = 0; k < 9 && over - fits > 1; k++) {
    d = Math.max(least, Math.min(n, d));
    const seen = filmChanges(world, engine, shot, d, c), s = inFrames(standingNeeded(d / fps, seen)), left = n - d - s.before - s.after;
    if (left >= 0) {
      if (k === 0 && kept && left <= SLACK && kept.before >= s.before && kept.after >= s.after) return now;
      // (Room left over is rest at the end: the dates take exactly as long as was looked at.)
      fits = d; best = given(s.before, s.after + left);
      if (left <= SLACK || d >= n) break;
    } else { over = d; if (d <= least) break; }
    const next = Math.round(datesWithin(n / fps, seen, by) * fps);
    d = next > fits && next < over ? next : (Math.max(fits, least - 1) + over) >> 1;
    if (d <= fits || d >= over) break;
  }
  if (best) return best;
  // (Too short for all of it: the dates keep their share, and both ends give way alike.)
  const s = standingNeeded(least / fps, filmChanges(world, engine, shot, least, c));
  return { before: by.before ?? s.before, after: by.after ?? s.after, auto: now.auto };
}
/** Frames of rest more than asked for that are not worth another look. */
const SLACK = 1;

const worked = new WeakMap<World, Map<string, Standing>>();
/**
 * A film as the history stands now: one whose standing is the software's to work out has it worked out (the same
 * object when nothing differs; every other film is handed back as it is). Kept, so that asking costs nothing.
 */
export function filmNow(world: World, engine: Engine, shot: ShotSettings): ShotSettings {
  if (!shot.standing?.auto || !hasBorderMoves(world.get('map_space', shot.spaceId))) return shot;
  const key = JSON.stringify([engine.revision, world.arrangements.get(shot.spaceId)?.revision, world.tableRevision('event'), world.tableRevision('layer'), world.tableRevision('meta'), shot.spaceId, shot.branch, shot.time, shot.frames, shot.fps, shot.transitions, shot.layers, shot.standing]);
  let kept = worked.get(world);
  if (!kept) worked.set(world, (kept = new Map()));
  let st = kept.get(key);
  if (!st) { st = standingFor(world, engine, shot); if (kept.size >= 60) kept.clear(); kept.set(key, st); }
  return st.before === shot.standing.before && st.after === shot.standing.after ? shot : { ...shot, standing: st };
}

/** A film whose dates take `dates` frames, and so much longer as it must stand (what is set by hand of its standing stays). */
function withStanding(world: World, engine: Engine, film: ShotSettings, dates: number, now: Standing): ShotSettings {
  const n = standingNeeded(dates / film.fps, filmChanges(world, engine, { ...film, standing: now }, dates)), fps = film.fps;
  return spread(film, dates, { ...now, ...(now.auto === 'both' || now.auto === 'before' ? { before: whole(n.before, fps) / fps } : {}), ...(now.auto === 'both' || now.auto === 'after' ? { after: whole(n.after, fps) / fps } : {}) });
}

/**
 * A film made for the user, from the plain shot of its dates: every change of its borders moves, by itself (waiting for
 * one another or not as the map says); it stands before the first, gives the last its whole time and rests on the
 * finished map, and is so much longer than its dates take.
 */
export function movingFilm(world: World, engine: Engine, shot: ShotSettings): ShotSettings {
  const space = world.get('map_space', shot.spaceId);
  if (!hasBorderMoves(space)) return shot;
  const film: ShotSettings = { ...shot, transitions: { ...shotTransitions(shot), mode: 'all', inTurn: true, ...(borderMovesOf(space).full ? { full: true } : {}) } };
  return withStanding(world, engine, film, shot.frames - 1, { before: 0, after: 0, auto: 'both' });
}

/** When the last of some events is over on a map: the latest of their ends, and of the arrivals of the border moves recorded in them. */
export function eventsOver(world: World, engine: Engine, spaceId: string, eventIds: readonly string[], end: Instant): Instant {
  const mine = new Set(eventIds), of = (id: string) => mine.has(world.get('effect', id)?.event_id ?? '');
  let last = end;
  for (const f of world.all('effect')) {
    if (f.space_id !== spaceId || !givesLand(f) || !f.transition || !mine.has(f.event_id)) continue;
    const a = engine.arrivalOf(f.id, false);
    if (a && Number.isFinite(a.end.day) && compare(a.end, last) > 0) last = a.end;
  }
  // (D9014) One that waits behind a longer move arrives after its own date.
  const layers = engine.takesFull(spaceId) || partitionsOf(world, spaceId).some((id) => engine.handMoves(id).length || engine.recordedOver(id).length) ? partitionsOf(world, spaceId) : [];
  for (let k = 0, more = true; layers.length && more && k < 8; k++) {
    more = false;
    for (const m of (quiet ??= new MapRenderer()).movesAt(world, engine, spaceId, layers, last)) if (m.until && compare(m.until, last) > 0 && of(m.effectId)) { last = m.until; more = true; }
  }
  return last;
}
const partitionsOf = (world: World, spaceId: string): string[] => world.all('layer').filter((l) => l.space_id === spaceId && l.kind === 'partition').map((l) => l.id);

const over = new WeakMap<Engine, { key: string; at: Instant | null }>();
/**
 * (D9014) When the borders of a map are done: the last moment at which one of them sets off or, moving for a time that
 * is part of the history, arrives. History is not over before, whatever the date of its last event: Play goes on until
 * then, and the years shown reach so far. New work only: on a map whose Play moves its borders all of its changes, on
 * any other those recorded the new way. Null: none, or the map's borders jump in Play. (One that waits behind a longer
 * move arrives later still: whoever draws the picture knows it, `lastMoves`.)
 */
export function bordersOver(world: World, engine: Engine | null, spaceId: string): Instant | null {
  const space = world.get('map_space', spaceId), way = playWay(borderMovesOf(space));
  if (!engine || !hasBorderMoves(space) || way === 'jump') return null;
  // (A map made before, with nothing in it recorded the new way: no more is asked, its history is not even gone through.)
  if (way !== 'all' && !someNew(world, spaceId)) return null;
  const key = `${engine.revision}|${world.arrangements.get(spaceId)?.revision}|${spaceId}|${way}`, kept = over.get(engine);
  if (kept?.key === key) return kept.at;
  let at: Instant | null = null;
  for (const id of partitionsOf(world, spaceId)) for (const a of engine.changesOf(id)) {
    if ((way === 'all' || inTurn(a.transition?.inTurn)) && !isNoDate(a.t) && (!at || compare(a.end, at) > 0) && engine.landOf(spaceId, id, a).length) at = a.end;
  }
  over.set(engine, { key, at });
  return at;
}
function someNew(world: World, spaceId: string): boolean {
  for (const f of world.rows('effect')) if (f.space_id === spaceId && f.transition?.includes('"inTurn"')) return true;
  return false;
}

/** The moment after a film's last: what changed on its last date has been shown there, and is not shown again by a film that goes on from it. */
export const justAfter = (t: Instant): Instant => addMs(t, 1);

/** How long the dates of a film of the whole history take: a second for every eight years, 10 seconds to 2 minutes. */
export const secondsFor = (years: number): number => Math.max(10, Math.min(120, years / 8));
/** What the software gave such a film when it was made, told from the dates it has (for one that does not say so itself). */
export const wholeSeconds = (st: ShotSettings): number => secondsFor((fromJSONValue(st.time[st.time.length - 1].at).day - fromJSONValue(st.time[0].at).day) / 365.2425);

/**
 * A film of the whole history (or of a chapter) made again: its dates are the history's as they are now; everything the
 * user set in it stays: a length of their own, the pacing, the standing, the transitions, the camera, the texts.
 * `fresh`: the plain shot of the dates as they are now.
 */
export function broughtUpToDate(world: World, engine: Engine, old: ShotSettings, fresh: ShotSettings): ShotSettings {
  const now = old.frames / old.fps, own = Math.abs(now - (old.madeSeconds ?? wholeSeconds(old))) > 1.5 / old.fps, seconds = (fresh.frames - 1) / fresh.fps;
  const dated = (st: ShotSettings): ShotSettings => ({ ...st, time: [fresh.time[0], fresh.time[fresh.time.length - 1]].map((k, i) => ({ frame: i ? st.frames - 1 : 0, at: k.at, ease: old.time[0].ease === 'hold' ? k.ease : old.time[0].ease })) });
  if (own) return dated(old);
  // (A film made before the overhaul: as long as its dates take, as it always was.)
  if (!old.standing && !inTurn(old.transitions?.inTurn)) { const frames = Math.max(2, Math.round((fresh.frames / fresh.fps) * old.fps)); return dated(frames === old.frames ? old : rescaleShot(old, old.fps, frames)); }
  const film = withStanding(world, engine, dated(old), Math.round(seconds * old.fps), old.standing ?? { before: 0, after: 0, auto: 'both' });
  return { ...film, madeSeconds: film.frames / film.fps };
}

/**
 * How long a film stands at one of its ends, told by hand (seconds): the film is so much longer or shorter, and its
 * dates keep their pace. Null: worked out by the software again.
 */
export function standBy(shot: ShotSettings, which: 'before' | 'after', seconds: number | null): ShotSettings {
  const now = shot.standing ?? { before: 0, after: 0 }, other = which === 'before' ? 'after' : 'before', others = now.auto === 'both' || now.auto === other;
  if (seconds === null) return { ...shot, standing: { before: now.before, after: now.after, auto: others ? 'both' : which } };
  const st: Standing = { before: now.before, after: now.after, [which]: Math.max(0, seconds), ...(others ? { auto: other } : {}) };
  const was = standingFrames(now, shot.fps, shot.frames) ?? { before: 0, after: 0 }, frames = Math.max(2, shot.frames - was[which] + whole(st[which], shot.fps));
  const { standing: _s, ...film } = frames === shot.frames ? shot : rescaleShot(shot, shot.fps, frames);
  return st.before || st.after || st.auto ? { ...film, standing: st } : film;
}

// ---- a film made before the overhaul, switched over by hand

/** Whether nothing in a film is timed by hand to the frame but its two dates: its dates can then stand at the ends without anything falling out of step. */
function plainlyTimed(st: ShotSettings): boolean {
  const last = st.frames - 1;
  return st.time.length <= 2 && !cameraMoves(st) && !st.audio && !(st.cues ?? []).length && !(st.keys ?? []).length && st.overlays.every((o) => o.inFrame <= 0 && o.outFrame >= last);
}

/**
 * A film made before, its borders moving the new way: all of them, by themselves. Its dates, its length and everything
 * else in it stay; where nothing in it is timed to the frame, it stands at its ends as a new film does, within its
 * length. `filmBack` gives back the film it was.
 */
export function filmOver(st: ShotSettings): ShotSettings {
  const tr = shotTransitions(st);
  if (inTurn(tr.inTurn)) return st;
  const film: ShotSettings = { ...st, transitions: { ...tr, mode: 'all', inTurn: true, switched: tr.mode === 'recorded' ? 'recorded' : 'all' } };
  return !st.standing && plainlyTimed(st) ? { ...film, standing: { before: 0, after: 0, auto: 'both' } } : film;
}
/** A film switched over by hand, drawn as before again (what else was set in it since stays). */
export function filmBack(st: ShotSettings): ShotSettings {
  const { inTurn: _i, switched, fast: _f, full: _w, ...tr } = shotTransitions(st), { standing, ...rest } = st;
  return { ...rest, ...(standing && !standing.auto ? { standing } : {}), transitions: { ...tr, mode: switched && tr.mode === 'all' ? switched : tr.mode } };
}
