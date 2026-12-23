// The lines of the Find window (D681): each thing found with a small picture of it, its name, what it is, and the words it
// was found by in their sentence (or, found by its name, what it did to the land, or how its text begins).
import { memo, useMemo, type ReactNode } from 'react';
import { calendarNow } from '../calendar-now.ts';
import { chapterCounts } from '../../domain/chapters.ts';
import { sayAgo } from '../../domain/diary.ts';
import { chapterOf, eventText, wordsIn, type Found } from '../../domain/find.ts';
import { chapterSettings } from '../../domain/chapters.ts';
import { eventFacts } from '../../domain/event-table.ts';
import { typeColor } from '../../domain/event-types.ts';
import { lookedEntity } from '../../domain/group-looks.ts';
import { sentenceAt } from '../../domain/mentions.ts';
import { period, periodRows, periodWhen, rowName } from '../../domain/periods.ts';
import { sayWhen, sayYears } from '../../domain/plan-time.ts';
import { drawnTest, statusOf, type StatusKind } from '../../domain/status.ts';
import { landChangedIn } from '../../domain/thing-history.ts';
import { savedView } from '../../domain/views.ts';
import type { Instant } from '../../core-time/index.ts';
import { isStarMap } from '../../world-model/star-map.ts';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { FillSwatch } from '../components/CountryFill.tsx';
import { timesOf } from '../diary.ts';
import { boxOf } from '../event-places.ts';
import { allHere } from '../events-here.ts';
import { storySettings } from '../../domain/story.ts';
import { chartSays } from '../charts/ChartList.tsx';
import { landNow, landUnit } from '../land.ts';
import { MapPicture, type PictureOf } from '../map-pictures.tsx';
import { cameraFor, chapterEvents, coverOf, eventsFrame, landFrame, nearAngle, roundEvent } from '../page-facts.ts';
import { citiesInCountries } from '../panels/CastRows.tsx';
import { Lit } from '../panels/NamedParts.tsx';
import { plusMinus } from '../panels/PageParts.tsx';
import { pictureOfView, viewSays } from '../saved-views.ts';
import { StatusMark } from '../status.tsx';
import { store } from '../store.ts';
import { nameOfThing } from '../things.ts';
import { dated, placeOf } from './find.ts';

/** The pictures' size. */
export const PIC = { w: 120, h: 68 };

/** What a thing's small picture shows; null: it has none (nothing of it is on a map). */
function pictureOf(f: Found): PictureOf | null {
  const s = store, w = s.world!, e = s.engine, { w: W, h: H } = PIC, branch = s.branch;
  switch (f.kind) {
    case 'shot': return { shot: f.id };
    case 'view': { const v = savedView(w, f.id); return v && pictureOfView(v); }
    case 'map': return { space: f.id, t: s.time, branch, camera: s.seenCamera(f.id) };
    case 'chapter': return coverOf(f.id, chapterEvents(f.id), W, H)?.pic ?? null;
    case 'event': {
      const at = e && eventsFrame(`event:${f.id}`, [f.id]), t = at?.box ? roundEvent(f.id)?.after : null;
      return t ? { space: at!.space, t, branch, ...cameraFor(at!.space, at!.box, W, H) } : null;
    }
    case 'entity': {
      const line = landNow()?.lines.get(f.id), box = line && landFrame(line), top = box && line.marks.find((m) => m.area >= line.most);
      if (top) return { space: s.spaceId, t: dated(top.end) ?? s.time, branch, ...cameraFor(s.spaceId, box, W, H), plain: { who: f.id } };
      const p = placeOf(f.id), d = (nearAngle() * 180) / Math.PI, wide = p ? d / Math.max(0.2, Math.cos((p.lat * Math.PI) / 180)) : 0;
      return p ? { space: s.spaceId, t: dated(p.t) ?? s.time, branch, ...cameraFor(s.spaceId, { west: p.lon - wide, east: p.lon + wide, south: Math.max(-89, p.lat - d), north: Math.min(89, p.lat + d) }, W, H) } : null;
    }
    case 'feature': {
      const space = w.get('layer', w.get('feature', f.id)?.layer_id ?? '')?.space_id, steps = (space && e?.featureHistory(f.id)) || [], step = [...steps].reverse().find((x) => x.parts?.length);
      if (!space || !step) return null;
      const pts: Array<[number, number]> = [];
      for (const p of step.parts!) for (let i = 0; i + 1 < p.length; i += 2) pts.push([p[i], p[i + 1]]);
      return { space, t: dated(step.t) ?? s.time, branch, ...cameraFor(space, boxOf(pts), W, H) };
    }
    default: return null;
  }
}
/** Whether there is a picture of it (told before one is drawn: a line with one is higher). */
export function pictured(f: Found): boolean {
  const drawn = eventFacts(store.world!);
  switch (f.kind) {
    case 'relation': case 'layer': case 'period': case 'chart': return false;
    case 'event': return drawn.has(f.id);
    case 'entity': return !!landNow()?.lines.has(f.id) || !!placeOf(f.id);
    case 'chapter': return chapterEvents(f.id).some((e) => drawn.has(e.id));
    default: return true;
  }
}

/** What a map is. */
function mapWord(id: string): string {
  const m = store.world!.get('map_space', id);
  if (!m) return 'Map';
  if (isStarMap(m)) return 'Star map';
  if (m.kind === 'space') { const c = spaceSettingsOf(m)?.catalogue; return c === 'solar' ? 'Map of a solar system' : c === 'galaxy' ? 'Map of a galaxy' : 'Map of stars'; }
  return m.kind === 'plane' ? 'Flat map' : 'Map of a planet';
}
const LAYER = { area: 'An area', line: 'A line', field: 'A source' } as Record<string, string>;

/** What it is, when, and in which chapter. */
function whatOf(f: Found): string {
  const s = store, w = s.world!, cal = calendarNow(), years = (a?: Instant | null, b?: Instant | null) => (a ? sayYears(a, b ?? a, cal) : '');
  switch (f.kind) {
    case 'event': {
      const e = w.get('event', f.id)!, type = e.type_id === 'general' ? 'Event' : w.get('event_type', e.type_id)?.name ?? 'Event';
      return [e.variant_group && !e.variant_active ? `${type} (inactive variant)` : type, f.start && sayWhen(f.start, f.end ?? null, cal), chapterOf(w, f.id)].filter(Boolean).join(' · ');
    }
    case 'entity': {
      if (f.as === 'country') {
        // (From its first land to its last; it may have been there from the beginning, or be there still.)
        const m = landNow()?.lines.get(f.id)?.marks ?? [], from = m[0] && dated(m[0].t), last = m[m.length - 1], to = last && !last.parcels ? last.t : null;
        return ['Country', from && to ? years(from, to) : from ? `from ${cal.format(from, 'year')}` : to ? `until ${cal.format(to, 'year')}` : m.length ? '' : 'no land on this map'].filter(Boolean).join(' · ');
      }
      const p = placeOf(f.id), holder = f.as === 'city' ? citiesInCountries(s).get(f.id) : undefined;
      return [f.as === 'city' ? 'City' : f.as === 'person' ? 'Person' : w.get('entity', f.id)?.type_id === 'unit' ? 'Military unit' : 'Other', holder && w.get('entity', holder)?.name, p ? (p.t && dated(p.t) ? `from ${cal.format(p.t, 'year')}` : '') : 'not on this map'].filter(Boolean).join(' · ');
    }
    case 'chapter': { const n = chapterCounts(w, allHere()).get(f.id) ?? 0, theme = w.get('event_group', f.id)?.kind === 'theme'; return [theme ? 'Theme' : 'Chapter', years(f.start, f.end), `${n} ${n === 1 ? 'event' : 'events'}`].filter(Boolean).join(' · '); }
    case 'period': { const p = period(w, f.id); return p ? ['Period', p.name && periodWhen(p, cal), p.row && rowName(periodRows(w).find((r) => r.id === p.row))].filter(Boolean).join(' · ') : ''; }
    // (shell-90: in plain words, "A point in “Battles and sieges”".)
    case 'feature': { const l = w.get('layer', w.get('feature', f.id)?.layer_id ?? ''); return `${LAYER[l?.kind ?? ''] ?? 'A point'} in “${l?.name ?? 'a layer'}”${l && l.space_id !== s.spaceId ? ` · on ${w.get('map_space', l.space_id)?.name ?? 'another map'}` : ''}`; }
    case 'shot': return ['Shot', years(f.start, f.end)].filter(Boolean).join(' · ');
    case 'chart': return `Chart · ${chartSays(storySettings(w, f.id))}`;
    case 'view': { const v = savedView(w, f.id); return v ? `Saved view · ${viewSays(v)}` : ''; }
    case 'map': return mapWord(f.id);
    case 'relation': return 'Relationship';
    case 'layer': return `A layer of “${w.get('map_space', w.get('layer', f.id)?.space_id ?? '')?.name ?? 'a map'}”`;
  }
}

/** The words of its own that were looked through. */
function textOf(f: Found): string {
  const w = store.world!;
  if (f.kind === 'event') return eventText(w.get('event', f.id)!);
  if (f.kind === 'chapter') return chapterSettings(w.get('event_group', f.id)!).summary ?? '';
  if (f.kind === 'period') return period(w, f.id)?.notes ?? '';
  if (f.kind === 'shot') { try { const o = (JSON.parse(w.get('sequence', f.id)!.settings) as { overlays?: Array<{ kind: string; text: string }> }).overlays ?? []; return o.filter((x) => x.kind === 'text').map((x) => x.text).join('\n'); } catch { return ''; } }
  return f.kind === 'entity' || f.kind === 'feature' || f.kind === 'relation' ? w.get(f.kind, f.id)?.notes ?? '' : '';
}
/** Under it: how it was found, else what it did, else how its text begins. */
function moreOf(f: Found, words: string): ReactNode {
  const w = store.world!;
  if (f.by === 'former') return f.kind === 'map' ? `The map of ${f.also}` : `Also called ${f.also}`;
  if (f.by === 'who') return `With ${f.also}`;
  const text = textOf(f);
  if (f.by === 'text') { const m = wordsIn(text, words); if (m) { const line = sentenceAt(text, m.at, m.length); return <Lit words={line.words} at={line.at} length={m.length} />; } }
  const land = f.kind === 'event' ? landNow() : null, moved = land ? landChangedIn(land, [w.get('event', f.id)!]) : [];
  if (moved.length) { const unit = landUnit(land!); return <>{moved.slice(0, 3).map((x, i) => <span key={x.id}>{i > 0 && ' · '}{w.get('entity', x.id)?.name} <span className="figures">{plusMinus(x.gained, x.lost, unit)}</span></span>)}{moved.length > 3 ? ` · and ${moved.length - 3} more` : ''}{unit.name === 'km²' || unit.name === 'm²' ? ` (${unit.name})` : ''}</>; }
  return text.trim() ? sentenceAt(text.trim(), 0, 0).words : null;
}

/** The mark before its name: a country's colour or picture, an event's type, a chapter's dot. */
function Mark({ f }: { f: Found }) {
  const w = store.world!;
  if (f.kind === 'entity' && f.as !== 'person' && f.as !== 'city') { const e = w.get('entity', f.id); return e ? <FillSwatch entity={lookedEntity(w, e)} /> : null; }
  if (f.kind === 'event') { const c = typeColor(w, w.get('event', f.id)?.type_id ?? ''); return <span className={`swatch event-mark${drawnTest(w)(f.id) ? '' : ' undrawn'}`} style={c ? { color: c } : undefined} />; }
 if (f.kind === 'period') return <span className="swatch period-mark" style={{ background: period(w, f.id)?.color }} />;
  if (f.kind === 'chapter') return <span className="swatch round" style={{ background: w.get('event_group', f.id)?.color }} />;
  return null;
}

/** The part of its name that was typed. */
export function NameLit({ name, words }: { name: string; words: string }) { const m = words ? wordsIn(name, words) : null; return m ? <Lit words={name} {...m} /> : <>{name}</>; }

/** Everything a line says but what depends on the hand: drawn again only when the project or what is asked changes (`sig`). */
export const FoundSaid = memo(function FoundSaid({ f, words, ago, note, pics }: { sig: string; f: Found; words: string; /** The list has pictures: the room of one is kept. */ pics: boolean; /** Its last change is said too. */ ago: boolean; /** Said under it in place of the rest. */ note?: string }) {
  const w = store.world!, pic = useMemo(() => (pics && pictured(f) ? pictureOf(f) : null), [f, pics]), t = ago && f.kind !== 'relation' && f.kind !== 'layer' && f.kind !== 'chart' && f.kind !== 'view' ? timesOf(f.kind, f.id) : null, more = note ?? moreOf(f, words);
  return (
    <>
      {pics && <span className={`find-pic${pic ? '' : ' none'}`}>{pic && <MapPicture id={'shot' in pic ? `shot:${pic.shot}` : `find:${f.kind}:${f.id}`} of={pic} w={PIC.w} h={PIC.h} />}</span>}
      <span className="find-said">
        <span className="find-name"><Mark f={f} /><b className="cut"><NameLit name={f.name || (f.kind === 'period' && nameOfThing({ kind: 'period', id: f.id })) || 'Unnamed'} words={words} /></b>{f.kind !== 'relation' && f.kind !== 'layer' && f.kind !== 'chart' && f.kind !== 'view' && f.kind !== 'period' && <StatusMark at={statusOf(w, f.kind as StatusKind, f.id)} />}</span>
        <span className="muted find-line cut">{whatOf(f)}{t ? ` · changed ${sayAgo(t.changed.at, Date.now())}` : ''}</span>
        {more && <span className="find-line cut">{more}</span>}
      </span>
    </>
  );
}, (a, b) => a.sig === b.sig && a.words === b.words && a.ago === b.ago && a.note === b.note && a.pics === b.pics && a.f.kind === b.f.kind && a.f.id === b.f.id && a.f.by === b.f.by);
