// What Find looks through beside the project's own things, when words are typed (D681; each as the search box had it before):
// on a map of space its stars and planets, on a flat map what is drawn on it by name, on an Earth map today's countries and
// cities, the plan's notes, and the commands and tools.
import { fold } from '../../domain/fold.ts';
import { flatOf, lonLatOfPlan, radiusOf, thingsOf, type Thing } from '../../domain/flat.ts';
import { noteAnswers, noteGlimpse, writtenAt } from '../../domain/plan.ts';
import { findStars, solarKind, type Star } from '../../space/catalogue.ts';
import { exoplanetsNow, planetSize } from '../../space/exoplanets.ts';
import { spaceScene } from '../../space/scene.ts';
import { cameraToBody } from '../../space/space-view.ts';
import { basemapSourceOf } from '../../world-model/world-settings.ts';
import { COMMANDS, canRun, runCommand, type Command } from '../commands.ts';
import { loadCountries } from '../components/AddCountries.tsx';
import { loadPlaces } from '../components/Cities.tsx';
import { andBack } from './find.ts';
import { openNote, planNow } from '../plan/plan.ts';
import { planning } from '../plan/turn.ts';
import { keyWords } from '../keys.ts';
import { store, type AppStore } from '../store.ts';
import { toolsFor } from '../tools.ts';

export interface Extra { key: string; group: string; title: string; what: string; context?: string; go(): void }
/** `first`: before the project's things, `after`: after them. */
export interface Extras { first: Extra[]; after: Extra[] }

const spaceNow = () => store.world?.get('map_space', store.spaceId);
/** What there is to find on the map viewed beside what the project holds, for the box's own words. */
export function skyWords(): string {
  const st = store.seenSpace(spaceNow());
  return !st ? '' : st.catalogue === 'solar' ? ', planets and moons' : ', stars';
}

/** On a map of space, its stars or planets (D110, D113). */
function sky(words: string): Extra[] {
  const settings = store.seenSpace(spaceNow());
  if (!settings) return [];
  const scene = spaceScene(settings, store.time), cat = scene.cat;
  if (!cat) return [];
  const cap = (x: string) => (x ? x[0].toUpperCase() + x.slice(1) : '');
  const what = (st: Star) => (scene.unit === 'au' ? cap(solarKind(st))
    : scene.middle ? `${cap(st.kind ?? '') || 'Star system'}${st.id ? `, ${Math.round(st.dist).toLocaleString('en-GB')} light-years away` : ''}`
    : st.id === 0 ? 'The Sun' : `Star, ${st.dist.toFixed(1)} light-years`);
  // (A star or planet chosen, and the view brought to it, D215.)
  const line = (st: Star, title: string, w: string, context: string): Extra => ({ key: `star:${st.id}:${title}`, group: 'In the sky', title, what: w, context, go: () => andBack(() => {
    store.set({ selection: { kind: 'star', id: st.id }, mode: 'world', tool: 'select' });
    store.setCamera(cameraToBody(store.camera, st));
  }) });
  // (words-141: a planet or moon on one line, "Moon · a moon of Earth".)
  const out = findStars(cat, words, 8).map((st) => (scene.unit === 'au' && st.alt ? line(st, st.name, st.alt, '') : line(st, st.name, what(st), st.alt)));
  // Planets of other stars (D118): choosing one chooses its star. (Every word asked for begins a word of the name.)
  if (settings.catalogue === 'nearby') {
    const want = fold(words.trim()).split(/\s+/).filter(Boolean);
    for (const p of exoplanetsNow()?.planets ?? []) {
      const host = cat.byId.get(p.star), its = fold(p.name).split(/[\s-]+/);
      if (host && want.every((w) => its.some((x) => x.startsWith(w))) && out.length < 14) out.push(line(host, p.name, `Planet of ${host.name}`, planetSize(p)));
    }
  }
  return out;
}

/** On a flat map, its named streets, parks and buildings (flatcity-20): the view goes to the one chosen. */
function drawn(words: string): Extra[] {
  const w = store.world!, space = spaceNow(), want = fold(words.trim());
  if (!space || !flatOf(space)) return [];
  const go = (t: Thing) => andBack(() => {
    let x = 0, y = 0, n = 0;
    for (let i = 0; i + 1 < t.geom.length; i += 2) { x += t.geom[i]; y += t.geom[i + 1]; n++; }
    store.set({ selection: { kind: 'flat', id: t.id }, mode: 'world' });
    if (n) { const [lon, lat] = lonLatOfPlan(x / n, y / n, radiusOf(space)); store.setCamera({ ...store.camera, lon, lat }); }
  });
  return thingsOf(w, store.spaceId).filter((t) => t.name && fold(t.name).includes(want)).slice(0, 12).map((t) => ({ key: `flat:${t.id}`, group: 'On this map', title: t.name!, what: `On this map (${t.kind})`, go: () => go(t) }));
}

/** On an Earth map, today's countries and cities from the app's own data (session-15): the map goes there, nothing is added to it. */
interface Today { name: string; plain: string; what: string; lon: number; lat: number; zoom: number }
let today: { countries: Today[]; cities: Today[] } | null = null, asked = false;
/** Read once, the first time words are typed on an Earth map (`then`: it is there). */
export function readToday(then: () => void): void {
  const space = spaceNow();
  if (asked || !space || basemapSourceOf(space) !== 'natural-earth') return;
  asked = true;
  void Promise.all([loadCountries().catch(() => []), loadPlaces().catch(() => [])]).then(([cs, ps]) => {
    today = {
      countries: cs.map((c) => {
        const big = c.polygons.map((p) => p[0] ?? []).sort((a, b) => b.length - a.length)[0] ?? [];
        let x0 = 180, x1 = -180, y0 = 90, y1 = -90;
        for (const [x, y] of big) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        return { name: c.name, plain: fold(c.name), what: 'Country today', lon: (x0 + x1) / 2, lat: (y0 + y1) / 2, zoom: Math.max(1.5, Math.min(6, Math.log2(200 / Math.max(x1 - x0, y1 - y0, 1)))) };
      }),
      cities: ps.map((p) => ({ name: p.name, plain: fold(p.name), what: `City today, ${p.country}`, lon: p.lon, lat: p.lat, zoom: 6 })),
    };
    then();
  });
}
function places(words: string): Extra[] {
  const space = spaceNow(), want = fold(words.trim());
  if (!today || !space || basemapSourceOf(space) !== 'natural-earth') return [];
  const line = (p: Today): Extra => ({ key: `today:${p.what}:${p.name}`, group: 'Places today (the map goes there)', title: p.name, what: p.what, go: () => andBack(() => store.setCamera({ ...store.camera, lon: p.lon, lat: p.lat, zoom: Math.max(store.camera.zoom, p.zoom) })) });
  const first = (l: Today[], most: number) => { const out: Extra[] = []; for (const p of l) { if (p.plain.startsWith(want)) out.push(line(p)); if (out.length === most) break; } return out; };
  return [...first(today.countries, 4), ...first(today.cities, 5)];
}

/** The plan's notes, from either side (D667): the newest first; one chosen opens in Plan, at its date and place. */
const notes = (words: string): Extra[] => planNow().book.notes.filter((n) => noteGlimpse(n) && noteAnswers(n, words)).reverse().map((n) => ({ key: `note:${n.id}`, group: 'Notes', title: noteGlimpse(n, words, 60), what: writtenAt(n.made, Date.now()), go: () => openNote(n.id) }));

/** Commands, and the map's tools by name (starmap-47, shell-34): a tool taken in hand, in History where it is History's. */
function doable(words: string): Extra[] {
  const s = store, want = fold(words.trim()).split(/\s+/).filter(Boolean), says = (name: string) => want.every((x) => fold(name).includes(x));
  const cmds = COMMANDS.filter((c) => c.id !== 'find' && (!c.visible || c.visible(s)) && canRun(c) && says(c.name)).slice(0, 6);
  const tools: Command[] = !planning() && s.world && s.spaceId && s.mode === 'world' && !s.onStarMap
    ? toolsFor(s.world, s.spaceId, 'history').concat(toolsFor(s.world, s.spaceId, 'map').filter((t) => !toolsFor(s.world!, s.spaceId, 'history').some((h) => h.id === t.id)))
      .filter((t) => says(t.name)).slice(0, 4).map((t) => ({ id: `tool-${t.id}`, name: t.name, shortcut: t.key, run: (st: AppStore) => st.takeTool({ tool: t.id }) }))
    : [];
  return [...cmds, ...tools].map((c) => {
    const tool = c.id.startsWith('tool-');
    return { key: `cmd:${c.id}`, group: tool ? 'Tools' : 'Commands', title: c.name.replace(/…$/, ''), what: `${tool ? 'Tool' : 'Command'}${c.shortcut ? ` (${keyWords(c.shortcut)})` : ''}`, go: () => runCommand(c) };
  });
}

/** All of them for some words. (In Plan its notes come first; on a map of space its own stars, shell-89.) */
export function extrasFor(words: string): Extras {
  if (!words.trim() || !store.world) return { first: [], after: [] };
  const space = !!store.seenSpace(spaceNow()), plan = planning();
  return { first: [...(plan ? notes(words) : []), ...(space ? sky(words) : []), ...drawn(words)], after: [...(space ? [] : sky(words)), ...places(words), ...(plan ? [] : notes(words)), ...doable(words)] };
}
