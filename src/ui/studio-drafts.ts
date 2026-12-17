// The studios' work kept on closing (D490; the Galaxy Studio plan, D488): each studio's design is written as a draft on
// every change, one for each map of each project (and one for a map not made yet). × closes a studio asking nothing and
// losing nothing; reopening goes on where it left off; only Use or Apply changes the project, as one step there. The
// keeping itself is the app's one way for every window (drafts.ts, D496): here is only what a studio's draft holds
// more (the design as it began, its name, its undo), its Use and Apply, and its note's words.
import { store } from './store.ts';
import * as cmd from '../domain/commands.ts';
import { spaceSettingsOf, simOf } from '../world-model/world-settings.ts';
import { galaxyCatalogue, type GalaxySettings } from '../space/galaxy.ts';
import { spaceCamera } from '../space/space-view.ts';
import { definitionProblems, type PlanetDefinition } from '../planet/model/definition.ts';
import { gregorian, PRESENT_YEAR } from '../core-time/index.ts';
import { VIEWER } from './shell/dock.ts';
import { heldSystems, type HeldSystems } from './galaxy-studio-model.ts';
import type { UndoState } from './studio-undo.ts';
import { readDraft, writeDraft, dropDraft, keptKind, type Draft } from './drafts.ts';

export type StudioKind = 'galaxy' | 'planet';
/** A studio's draft: the design as it began (`base`: the map's, or the start of a new one), as it is, its name, its undo. */
export interface StudioDraft<T> extends Draft<T> {
  base: T;
  name: string;
  undo: UndoState<T>;
  step?: string;
}

export const readStudioDraft = <T>(kind: StudioKind, target: string): StudioDraft<T> | null => readDraft<StudioDraft<T>>(kind, target);
/** (Too big for this computer's store, a planet's long undo: kept without its oldest steps.) */
export const writeStudioDraft = <T>(kind: StudioKind, target: string, d: StudioDraft<T>): void =>
  writeDraft(kind, target, d, { slim: (x) => ({ ...x, undo: { undo: x.undo.undo.slice(-20), redo: [] } }) });

/** The studio whose draft a map in view may hold: a galaxy of the user's own, a planet of the planet maker. */
export function studioKindOf(spaceId: string | null | undefined): StudioKind | null {
  const sp = spaceId ? store.world?.get('map_space', spaceId) : null;
  return sp && spaceSettingsOf(sp)?.galaxy?.kind === 'invented' ? 'galaxy' : sp && simOf(sp) ? 'planet' : null;
}

// ---------- The galaxy ----------

/** The six settings a galaxy map keeps (its look and render are the map's own, not the studio's). */
export const galaxyCore = (g: GalaxySettings): GalaxySettings => ({ kind: g.kind, seed: g.seed, systems: g.systems, arms: g.arms, pitch: g.pitch, radiusLy: g.radiusLy, bar: g.bar });

/** A kept galaxy map's settings, or null. */
export function keptGalaxy(spaceId: string | null | undefined): GalaxySettings | null {
  const sp = spaceId ? store.world?.get('map_space', spaceId) : null;
  const g = sp ? spaceSettingsOf(sp)?.galaxy : null;
  return g ? galaxyCore(g) : null;
}

/** The star systems a kept galaxy map must keep (none for a new map). */
export function galaxyHeld(spaceId: string | null | undefined): HeldSystems {
  if (!spaceId || !store.engine) return { kept: [], holders: 0, least: 0 };
  return heldSystems(store.engine, spaceId);
}

/** The held systems' mean distance from the galaxy's middle (light-years), for Apply's line. */
export function heldMeanRadius(g: GalaxySettings, held: HeldSystems): number {
  if (!held.kept.length) return 0;
  const cat = galaxyCatalogue(g);
  let sum = 0, n = 0;
  for (const id of held.kept) { const s = cat.byId.get(id); if (s) { sum += Math.hypot(s.x, s.y); n++; } }
  return n ? sum / n : 0;
}

/**
 * A galaxy used: Apply to its map (one step, renamed in it), or Use for a new map. Never below the map's highest held
 * star system: brought up to it, saying why. True when the project took it.
 */
export function applyGalaxy(work: GalaxySettings, name: string, spaceId: string | null): boolean {
  const s = store;
  let g = galaxyCore({ ...work, kind: 'invented' });
  if (spaceId) {
    // (Until star systems ride the galaxy, step 3, a kept map's arms, winding and pattern number are its own.)
    const k = keptGalaxy(spaceId);
    if (k) g = { ...g, arms: k.arms, pitch: k.pitch, seed: k.seed };
    const held = galaxyHeld(spaceId);
    if (g.systems < held.least) {
      s.toast(`Star systems brought up to ${held.least.toLocaleString('en-GB')}: fewer would take held ones off the map.`);
      g.systems = held.least;
    }
    const before = s.world?.get('map_space', spaceId);
    const hadRender = !!before && !!spaceSettingsOf(before)?.galaxy?.render;
    let ok = false;
    s.execute((w) => { const r = cmd.setGalaxy(w, spaceId, g, name); ok = true; return r; });
    if (!ok) return false;
    const after = s.world?.get('map_space', spaceId);
    const lost = hadRender && !!after && !spaceSettingsOf(after)?.galaxy?.render;
    dropDraft('galaxy', spaceId);
    s.toast(lost ? 'Applied to the map, as one step (Undo takes it back). Its finished picture was of the old shape: Look… makes a new one.' : 'Applied to the map, as one step (Undo takes it back).');
    return true;
  }
  const id = s.execute((w) => cmd.createSpaceMap(w, name.trim() || 'A galaxy', 'galaxy', undefined, g));
  if (!id) return false;
  // (As the New map page does: the map in front, seen at an angle, all of it in view.)
  s.set({ spaceId: id, layerId: s.world!.all('layer').find((l) => l.space_id === id && l.kind === 'partition')?.id ?? s.world!.all('layer').find((l) => l.space_id === id)?.id ?? '', selection: null, tool: 'select' });
  s.setCamera(spaceCamera());
  s.openPanel(VIEWER);
  dropDraft('galaxy', 'new');
  return true;
}

// ---------- The planet ----------

/** A planet used: Apply to its map, or Use for a new map (as the Planet Studio did, D156). True when the project took it. */
export function applyPlanet(def: PlanetDefinition, name: string, spaceId: string | null): boolean {
  const s = store;
  const problems = definitionProblems(def);
  if (problems.length) { s.toast(problems[0], 'error'); return false; }
  const title = name.trim() || def.name || 'New planet';
  if (spaceId) {
    let ok = false;
    s.execute((w) => { const r = cmd.setSimDefinition(w, spaceId, { ...def, name: title }); ok = true; return r; });
    if (!ok) return false;
    dropDraft('planet', spaceId);
    return true;
  }
  const id = s.execute((w) => cmd.createSimPlanet(w, title, def));
  if (!id) return false;
  s.set({ spaceId: id, layerId: s.world!.all('layer').find((l) => l.space_id === id)?.id ?? '', selection: null });
  s.fitTimeline();
  s.setTime(gregorian.fromCivil({ year: PRESENT_YEAR }));
  // (The map made: in front, where the gallery it was chosen in was, D235.)
  s.openPanel(VIEWER);
  dropDraft('planet', 'new');
  return true;
}

// ---------- Their notes after closing (components/Kept.tsx) ----------

for (const kind of ['galaxy', 'planet'] as const) {
  const fresh = (target: string) => target === 'new';
  keptKind(kind, {
    text: (target) => (fresh(target) ? `Your ${kind} design is kept, not made into a map yet` : `Your ${kind} changes are kept, not on the map yet`),
    back: { label: 'Back to the studio', run: (target, d) => store.set({ dialog: kind === 'galaxy' ? 'galaxy-studio' : 'planet-studio', studioSpaceId: fresh(target) ? null : target, studioName: (d as StudioDraft<unknown>).name, keptNote: null }) },
    apply: {
      label: (target) => (fresh(target) ? 'Use it for a new map' : 'Apply now'),
      run: (target, d) => (kind === 'galaxy' ? applyGalaxy(d.work as GalaxySettings, (d as StudioDraft<unknown>).name, fresh(target) ? null : target) : applyPlanet(d.work as PlanetDefinition, (d as StudioDraft<unknown>).name, fresh(target) ? null : target)),
    },
  });
}
