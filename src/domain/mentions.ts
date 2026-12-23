// Who and what is named in the project's own texts (D656, D679). A name written in a text, as it is spelled, is a link by
// itself: nothing has to be marked. The texts stay plain words. Read both ways: the things named in a text, and the texts
// a thing is named in (their names too: "The fall of Kiev" names Kiev).
import type { World } from '../world-model/world.ts';
import { isBaseEvent } from '../world-model/schema.ts';
import { chapterSettings } from './chapters.ts';
import { periods, type Period } from './periods.ts';

export type NamedKind = 'entity' | 'event' | 'feature' | 'chapter' | 'period';
export interface NamedThing { kind: NamedKind; id: string; /** As it stands in the text. */ name: string }
export interface Named extends NamedThing { /** Where in the text it stands first. */ at: number }
/** A text of the project: whose it is, and which (its name, and its words). */
export interface OwnText { kind: NamedKind | 'shot'; id: string; name: string; words: string }
/** Every name a thing has gone by (the engine knows them), and for which timeline. */
export interface Former { key: string; of: (id: string) => readonly string[] }

const LETTER = /[\p{L}\p{N}]/u;
/** A name too short, or the app's own for something not named yet, links nothing. */
const nameable = (name: string): boolean => name.length >= 3 && LETTER.test(name) && !/^(new|untitled|unnamed)\b/i.test(name);
const bounded = (text: string, from: number, to: number): boolean => !(from > 0 && LETTER.test(text[from - 1]) && LETTER.test(text[from])) && !(to < text.length && LETTER.test(text[to]) && LETTER.test(text[to - 1]));

interface Names { key: string; periods: readonly Period[]; /** Every name with whose it is, in an order of its own (rows move when they change). */ all: readonly string[]; /** By their first word, the longest first. */ by: Map<string, NamedThing[]>; /** What each of the project's own texts, read with them, names. */ read: Map<string, { t: OwnText; inName: readonly Named[]; inWords: readonly Named[] }> }
const names = new WeakMap<World, Names>();
const firstWord = (s: string): string => /[\p{L}\p{N}]+/u.exec(s)?.[0] ?? '';
const RANK: Record<NamedKind, number> = { entity: 0, event: 1, chapter: 2, period: 3, feature: 4 };
const NAMED_TABLES = ['entity', 'event', 'event_group', 'feature'] as const;
/** The names there are: worked out again only when one of them changed (not for a border drawn). */
function index(w: World, former?: Former): Names {
  const key = [...NAMED_TABLES, ...(former ? ['effect' as const] : [])].map((t) => w.tableRevision(t)).join('|') + (former ? `|${former.key}` : ''), was = names.get(w), of = periods(w);
  if (was?.key === key && was.periods === of) return was;
  const all: NamedThing[] = [];
  const add = (kind: NamedKind, id: string, name: string) => { const n = name.trim(); if (nameable(n)) all.push({ kind, id, name: n }); };
  for (const e of w.rows('entity')) if (e.type_id !== 'body') { add('entity', e.id, e.name); for (const n of former?.of(e.id) ?? []) if (n !== e.name) add('entity', e.id, n); }
  for (const e of w.rows('event')) if (!isBaseEvent(e.id)) add('event', e.id, e.name);
  for (const g of w.rows('event_group')) add('chapter', g.id, g.name);
  for (const p of of) add('period', p.id, p.name);
  for (const f of w.rows('feature')) add('feature', f.id, f.name);
  const listed = all.map((n) => `${n.id}\t${n.name}`).sort();
  if (was && was.all.length === listed.length && was.all.every((x, i) => x === listed[i])) { was.key = key; was.periods = of; return was; }
  const by = new Map<string, NamedThing[]>();
  for (const n of all) { const f = firstWord(n.name), l = by.get(f); if (l) l.push(n); else by.set(f, [n]); }
  // (Of two with one name: a country or a person before an event, an event before a chapter or an area.)
  for (const l of by.values()) l.sort((a, b) => b.name.length - a.name.length || RANK[a.kind] - RANK[b.kind] || (a.id < b.id ? -1 : 1));
  const out: Names = { key, periods: of, all: listed, by, read: was ? stillRead(was, listed) : new Map() };
  names.set(w, out);
  return out;
}

/** Of the texts read, those no changed name can be in: a name made or changed has a thousand long texts not read again. */
function stillRead(was: Names, listed: readonly string[]): Names['read'] {
  const before = new Set(was.all), now = new Set(listed), changed = [...listed.filter((x) => !before.has(x)), ...was.all.filter((x) => !now.has(x))];
  if (changed.length > 40) return new Map();
  const words = [...new Set(changed.map((x) => firstWord(x.slice(x.indexOf('\t') + 1))))];
  return new Map([...was.read].filter(([, r]) => !words.some((x) => r.t.words.includes(x) || r.t.name.includes(x))));
}

/** The things named in a text, each once, in the order they come (`self`: whose text it is; it names itself nowhere, so "The fall of Kiev" names Kiev). */
export function namedIn(w: World, text: string, former?: Former, self?: string): readonly Named[] {
  return text ? namesIn(index(w, former), text, self) : [];
}
function namesIn({ by }: Names, text: string, self?: string): readonly Named[] {
  if (!text) return [];
  const out: Named[] = [], seen = new Set<string>();
  let from = 0;
  for (const m of text.matchAll(/[\p{L}\p{N}]+/gu)) {
    if (m.index < from) continue;
    // (A name may begin with a sign before its first word: "'s-Hertogenbosch".)
    const list = by.get(m[0]);
    if (!list) continue;
    const start = (n: NamedThing) => m.index - n.name.indexOf(m[0]), fits = (n: NamedThing) => text.startsWith(n.name, start(n)) && bounded(text, start(n), start(n) + n.name.length);
    let hit = list.find(fits);
    if (hit && hit.id === self) { const own = hit.name.length; hit = list.find((n) => n.name.length < own && fits(n)); }
    if (!hit) continue;
    from = start(hit) + hit.name.length;
    if (!seen.has(hit.id)) { seen.add(hit.id); out.push({ ...hit, at: start(hit) }); }
  }
  return out;
}
/** What one of the project's own texts names, in its name and in its words: read again only when it or the names changed. */
function ownNames(names: Names, t: OwnText): { inName: readonly Named[]; inWords: readonly Named[] } {
  const was = names.read.get(t.id);
  if (was && was.t.name === t.name && was.t.words === t.words) return was;
  const out = { t, inName: namesIn(names, t.name, t.id), inWords: namesIn(names, t.words, t.id) };
  names.read.set(t.id, out);
  return out;
}

const texts = new WeakMap<World, { key: string; periods: readonly Period[]; all: OwnText[] }>();
/** Every text of the project that can name something. */
export function ownTexts(w: World): readonly OwnText[] {
  const key = [...NAMED_TABLES, 'sequence' as const].map((t) => w.tableRevision(t)).join('|'), was = texts.get(w), of = periods(w);
  if (was?.key === key && was.periods === of) return was.all;
  const all: OwnText[] = [];
  for (const g of w.rows('event_group')) all.push({ kind: 'chapter', id: g.id, name: g.name, words: chapterSettings(g).summary ?? '' });
  for (const p of of) all.push({ kind: 'period', id: p.id, name: p.name, words: p.notes });
  for (const e of [...w.rows('event')].sort((a, b) => a.start_day - b.start_day || a.start_ms - b.start_ms)) if (!isBaseEvent(e.id)) all.push({ kind: 'event', id: e.id, name: e.name, words: e.description });
  for (const e of w.rows('entity')) if (e.type_id !== 'body') all.push({ kind: 'entity', id: e.id, name: e.name, words: e.notes });
  for (const f of w.rows('feature')) all.push({ kind: 'feature', id: f.id, name: f.name, words: f.notes });
  for (const s of w.rows('sequence')) all.push({ kind: 'shot', id: s.id, name: s.name, words: '' });
  texts.set(w, { key, periods: of, all });
  return all;
}

/** The sentence a place of a text stands in, no longer than `most`, and where in it that place is. */
export function sentenceAt(text: string, at: number, length: number, most = 140): { words: string; at: number } {
  let from = Math.max(0, ...['. ', '! ', '? ', '\n'].map((x) => text.lastIndexOf(x, at - 1)).filter((i) => i >= 0).map((i) => i + 1));
  let to = Math.min(text.length, ...['. ', '! ', '? ', '\n'].map((x) => text.indexOf(x, at + length)).filter((i) => i >= 0).map((i) => i + 1));
  if (to - from > most) {
    const room = Math.max(0, most - length);
    if (at - from > room / 2) { const space = text.indexOf(' ', Math.max(from, at - Math.round(room / 2))); if (space >= 0 && space < at) from = space + 1; }
    if (to - from > most) { const space = text.lastIndexOf(' ', from + most); to = Math.max(at + length, space); }
  }
  while (/\s/.test(text[from] ?? '') && from < at) from++;
  const cutFrom = from > 0 && !/[.!?\n]\s*$/.test(text.slice(0, from)), cutTo = to < text.length && !/[.!?]$/.test(text.slice(from, to).trimEnd()) && text[to] !== '\n' && text[to - 1] !== '\n';
  return { words: `${cutFrom ? '…' : ''}${text.slice(from, to).trimEnd()}${cutTo ? '…' : ''}`, at: at - from + (cutFrom ? 1 : 0) };
}

export interface Mention { kind: OwnText['kind']; id: string; name: string; /** The sentence it is named in, and where (null: in the name itself). */ in: { words: string; at: number; length: number } | null }
/** Where a thing is named: the texts that link to it, and the names of others with its own in them (each other thing once). */
export function mentionsOf(w: World, id: string, former?: Former): Mention[] {
  const out: Mention[] = [], names = index(w, former);
  for (const t of ownTexts(w)) {
    if (t.id === id) continue;
    const own = ownNames(names, t), hit = own.inWords.find((n) => n.id === id);
    if (hit) out.push({ kind: t.kind, id: t.id, name: t.name, in: { ...sentenceAt(t.words, hit.at, hit.name.length), length: hit.name.length } });
    else if (own.inName.some((n) => n.id === id)) out.push({ kind: t.kind, id: t.id, name: t.name, in: null });
  }
  return out;
}

/** Names that begin with what is being typed after an @: those that begin with it first, then those with a word that does. */
export function namesLike(w: World, typed: string, former?: Former, most = 8): NamedThing[] {
  const fold = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), q = fold(typed.trim());
  const { by } = index(w, former), first: NamedThing[] = [], then: NamedThing[] = [], seen = new Set<string>();
  for (const l of by.values()) for (const n of l) {
    if (seen.has(n.id)) continue;
    const f = fold(n.name);
    if (!q || f.startsWith(q)) first.push(n); else if (f.includes(` ${q}`)) then.push(n); else continue;
    seen.add(n.id);
  }
  const order = (a: NamedThing, b: NamedThing) => RANK[a.kind] - RANK[b.kind] || a.name.localeCompare(b.name);
  return [...first.sort(order), ...then.sort(order)].slice(0, most);
}
