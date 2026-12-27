// The studios' work kept on closing (D490; the Galaxy Studio plan, D488): each studio's design is written as a draft on
// every change, one for each map of each project (and one for a map not made yet). × closes a studio asking nothing and
// losing nothing; reopening goes on where it left off; only Use or Apply changes the project, as one step there. The
// keeping itself is the app's one way for every window (drafts.ts, D496): here is only what a studio's draft holds
// more (the design as it began, its name, its undo), its Use and Apply, and its note's words.
import { store } from './store.ts';
import * as cmd from '../domain/commands.ts';
import { spaceSettingsOf, simOf } from '../world-model/world-settings.ts';
import { galaxyCatalogue, type GalaxySettings } from '../space/galaxy.ts';
import { newDesign, DESIGN_GEN, FACE_LOOK, type GalaxyFace } from '../space/galaxy-design.ts';
import { galaxyShapeKey, appearanceOf } from '../space/galaxy-look.ts';
import { draws6 } from '../space/galaxy6-view-on.ts';
import { galaxyVolume } from '../space/galaxy-volume.ts';
import { Api } from './api.ts';
import { definitionProblems, type PlanetDefinition } from '../planet/model/definition.ts';
import { gregorian, PRESENT_YEAR } from '../core-time/index.ts';
import { VIEWER } from './shell/dock.ts';
import { heldSystems, ridesGalaxy, type HeldSystems } from './galaxy-studio-model.ts';
import type { UndoState } from './undo.ts';
import { readDraft, writeDraft, dropDraft, keptKind, type Draft } from './drafts.ts';

export type StudioKind = 'galaxy' | 'planet';
/** A studio's draft: the design as it began (`base`: the map's, or the start of a new one), as it is, its name, its undo. */
export interface StudioDraft<T> extends Draft<T> {
  base: T;
  name: string;
  undo: UndoState<T>;
  step?: string;
}

export const readStudioDraft = <T>(kind: StudioKind, target: string): StudioDraft<T> | null => {
  const d = readDraft<StudioDraft<T>>(kind, target);
  return d && kind === 'galaxy' && target === 'new' ? newLookDraft(d as unknown as StudioDraft<GalaxySettings>) as unknown as StudioDraft<T> : d;
};
/**
 * (Too big for this computer's store, a planet's long undo: kept without its oldest steps; D921: with a galaxy's many
 * painted strokes in each step, fewer still, halved until it is under about 2 MB.)
 */
export const writeStudioDraft = <T>(kind: StudioKind, target: string, d: StudioDraft<T>): void =>
  writeDraft(kind, target, d, { slim: (x) => {
    let n = 20, y = x;
    do { y = { ...x, undo: { undo: x.undo.undo.slice(-n), redo: [] } }; n = n >> 1; } while (n > 0 && JSON.stringify(y).length > 2_000_000);
    return n > 0 || JSON.stringify(y).length <= 2_000_000 ? y : { ...x, undo: { undo: [], redo: [] } };
  } });

/** The studio whose draft a map in view may hold: a galaxy of the user's own, a planet of the planet maker. */
export function studioKindOf(spaceId: string | null | undefined): StudioKind | null {
  const sp = spaceId ? store.world?.get('map_space', spaceId) : null;
  return sp && spaceSettingsOf(sp)?.galaxy?.kind === 'invented' ? 'galaxy' : sp && simOf(sp) ? 'planet' : null;
}

// ---------- The galaxy ----------

/**
 * The six settings a galaxy map keeps, and a studio galaxy's design with them (D901: its record; its look and render are
 * the map's own, not the studio's).
 */
export const galaxyCore = (g: GalaxySettings): GalaxySettings => ({ kind: g.kind, seed: g.seed, systems: g.systems, arms: g.arms, pitch: g.pitch, radiusLy: g.radiusLy, bar: g.bar, ...(g.v === 2 && g.design ? { v: 2 as const, design: g.design } : {}) });

/** A new pattern or names number (as the New map page's). */
const newSeed = (): number => 1 + Math.floor(Math.random() * 999_999);

/**
 * (D3029) A galaxy not yet a map is a new one, whatever version of the software it was begun in: it has the look of the galaxies
 * made now. (One on a kept map keeps the map's: `setGalaxy`.)
 */
const withNewLook = (g: GalaxySettings): GalaxySettings => (g.design && g.design.gen.shape >= 1 && g.design.gen.look < DESIGN_GEN.look ? { ...g, design: { ...g.design, gen: { ...g.design.gen, look: DESIGN_GEN.look } } } : g);
/** The draft of a new galaxy as read back: that look in where it began, as it is, and every step of its undo (settings, or settings with a name beside them: `designSteps`). */
function newLookDraft(d: StudioDraft<GalaxySettings>): StudioDraft<GalaxySettings> {
  const at = (v: GalaxySettings | { g: GalaxySettings }): GalaxySettings => (v && 'g' in v ? { ...v, g: withNewLook(v.g) } as unknown as GalaxySettings : v && withNewLook(v));
  const each = (l: UndoState<GalaxySettings>['undo'] | undefined): UndoState<GalaxySettings>['undo'] => (l ?? []).map((e) => ({ ...e, before: at(e.before), after: at(e.after) }));
  return { ...d, base: withNewLook(d.base), work: withNewLook(d.work), undo: { undo: each(d.undo?.undo), redo: each(d.undo?.redo) } };
}

/** A new studio galaxy (D901): the New map page's kind, with its own record and a names seed of its own. */
export function newStudioGalaxy(seed = newSeed()): GalaxySettings {
  const g: GalaxySettings = { kind: 'invented', seed, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
  return { ...g, v: 2, design: newDesign(g, newSeed()) };
}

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
 * The galaxy Use or Apply takes (D490, D901): on a kept map its arms, winding and pattern number are its own until step
 * 3b, and the star systems never below its highest held one (`raised`: brought up to it). A studio galaxy's record
 * always: an older galaxy brought into the studio gets one that keeps today's arm names.
 */
export function galaxyToUse(work: GalaxySettings, spaceId: string | null): { g: GalaxySettings; raised: number | null } {
  let g = galaxyCore({ ...(spaceId ? work : withNewLook(work)), kind: 'invented' }), raised: number | null = null;
  if (spaceId) {
    // (Where its star systems do not ride the galaxy (made before step 3b, D902), a kept map's arms, winding and pattern
    // number are its own, and its star systems never fewer than its highest held one; where they ride, all can change:
    // its realms are kept whole when applied.)
    const k = keptGalaxy(spaceId);
    if (k && !ridesGalaxy(k)) g = { ...g, arms: k.arms, pitch: k.pitch, seed: k.seed, ...(!g.design && k.design ? { v: 2 as const, design: k.design } : {}) };
    else if (k && !g.design && k.design) g = { ...g, v: 2, design: k.design };
    const held = galaxyHeld(spaceId);
    if (!ridesGalaxy(k) && g.systems < held.least) { raised = held.least; g.systems = held.least; }
    if (!g.design) g = { ...g, v: 2, design: newDesign(k ?? g, k?.seed ?? g.seed, k ? 0 : 1) };
  } else if (!g.design) g = { ...g, v: 2, design: newDesign(g, newSeed()) };
  return { g, raised };
}

/**
 * The face-on picture of a galaxy to be used (D901), made by the graphics card and kept among the project's files, for
 * computers without 3D graphics; the one it has while it still shows this shape in this look. Null where the card cannot
 * draw it (those computers then paint the picture as before).
 */
export async function galaxyFace(g: GalaxySettings, spaceId: string | null): Promise<GalaxyFace | null> {
  // (D3014: a galaxy of look 6 has a face of its own look)
  const shape = galaxyShapeKey(g), had = g.design?.face, faceLook = draws6(g) ? 6 : FACE_LOOK;
  if (had && had.shape === shape && had.look === faceLook) return had;
  const vol = galaxyVolume(), projectId = store.projectId;
  if (!vol || !projectId) return null;
  const sp = spaceId ? store.world?.get('map_space', spaceId) : null;
  const look = appearanceOf(sp ? spaceSettingsOf(sp)?.galaxy?.appearance : null);
  try {
    const f = await vol.faceSoon(g, look);
    if (!f) return null;
    // (D3029: look 6 is single stars and grain to the pixel, 6 to 8 MB as a PNG: kept as the default Milky Way's is, a tenth of that and nothing to see of it. A browser that cannot write it gives a PNG.)
    const blob = await f.canvas.convertToBlob(faceLook === 6 ? { type: 'image/webp', quality: 0.95 } : { type: 'image/png' });
    const up = await Api.uploadAsset(projectId, new File([blob], `galaxy-face.${blob.type === 'image/webp' ? 'webp' : 'png'}`, { type: blob.type }));
    if (store.projectId !== projectId) return null;
    return { file: up.file, size: f.canvas.width, extent: f.extent, shape, look: faceLook, at: new Date().toISOString() };
  } catch (e) {
    console.warn('The galaxy\'s face-on picture could not be kept:', e);
    return null;
  }
}

/** Use or Apply with the face-on picture (D901): made first (a moment), then the one step. True when the project took it. */
export async function finishGalaxy(work: GalaxySettings, name: string, spaceId: string | null): Promise<boolean> {
  const { g } = galaxyToUse(work, spaceId);
  // (D3020: one of look 6 takes longer: the map opens at once with the galaxy as far as it is made, and the picture follows when it is done)
  if (draws6(g)) return applyGalaxy(g, name, spaceId);
  const face = await galaxyFace(g, spaceId);
  return applyGalaxy(face ? { ...g, design: { ...g.design!, face } } : g, name, spaceId);
}

/** The faces waited for: one of each galaxy of a map. */
const facesComing = new Set<string>();
/**
 * The face-on picture of a map's galaxy made once the map has its finished one, and kept with the map (no step of Undo). (D3029:
 * the map's view asks, whenever its galaxy has none: from the studio, made at once, made again as another, or its map closed
 * before it was finished; `rests` tells whether the view's picture is finished.)
 */
export async function faceLater(spaceId: string, rests: () => boolean): Promise<void> {
  const projectId = store.projectId, now = (): GalaxySettings | null => { const sp = store.projectId === projectId ? store.world?.get('map_space', spaceId) : null; return (sp && spaceSettingsOf(sp)?.galaxy) || null; }, first = now(), shape = first && galaxyShapeKey(first);
  if (!shape || !first.design || !draws6(first) || !galaxyVolume() || store.lookingOnly) return;
  const one = `${projectId} ${spaceId} ${shape}`; if (facesComing.has(one)) return; facesComing.add(one);
  try {
    const same = (): boolean => { const g = now(); return !!g && galaxyShapeKey(g) === shape; };
    // (The map goes first: all of its galaxy, then its picture at rest, then (D3030) the galaxy kept on this computer; waited for two minutes at most: a view that is turned on and on never rests.)
    for (let whole = 0; same(); await new Promise((r) => setTimeout(r, 1000))) {
      if (galaxyVolume()?.finished6(now()!) === false) continue;
      whole ||= performance.now(); if ((rests() && !galaxyVolume()?.lays6(now()!)) || performance.now() - whole > 120_000) break;
    }
    const g = now(), face = g && same() ? await galaxyFace(g, spaceId) : null;
    if (face && same() && face !== now()!.design?.face && !store.savingStopped && !store.lookingOnly) store.execute((w) => cmd.setGalaxyFace(w, spaceId, face));
  } finally { facesComing.delete(one); }
}

/**
 * A galaxy used: Apply to its map (one step, renamed in it), or Use for a new map. Never below the map's highest held
 * star system: brought up to it, saying why. True when the project took it.
 */
export function applyGalaxy(work: GalaxySettings, name: string, spaceId: string | null): boolean {
  const s = store;
  const { g, raised } = galaxyToUse(work, spaceId);
  if (spaceId) {
    if (raised !== null) s.toast(`Star systems brought up to ${raised.toLocaleString('en-GB')}: fewer would take held ones off the map.`);
    const before = s.world?.get('map_space', spaceId);
    const hadRender = !!before && !!spaceSettingsOf(before)?.galaxy?.render;
    let ok = false;
    s.execute((w) => { const r = cmd.setGalaxy(w, spaceId, g, name); ok = true; return r; });
    if (!ok) return false;
    const after = s.world?.get('map_space', spaceId);
    const lost = hadRender && !!after && !spaceSettingsOf(after)?.galaxy?.render;
    dropDraft('galaxy', spaceId);
    s.result(lost ? 'Applied. The finished picture shows the old shape: Render… makes a new one.' : 'Applied to the map, as one step (Undo takes it back).');
    return true;
  }
  const id = s.execute((w) => cmd.createSpaceMap(w, name.trim() || 'A galaxy', 'galaxy', undefined, g));
  if (!id) return false;
  // (As the New map page does: the map in front, seen at an angle, all of it in view.)
  s.set({ spaceId: id, layerId: s.world!.all('layer').find((l) => l.space_id === id && l.kind === 'partition')?.id ?? s.world!.all('layer').find((l) => l.space_id === id)?.id ?? '', selection: null, tool: 'select' });
  s.setCamera(s.spaceHome());
  s.openPanel(VIEWER);
  dropDraft('galaxy', 'new');
  return true;
}

// ---------- The planet ----------

/** A planet used: Apply to its map, or Use for a new map (as the Planet Studio did, D156). True when the project took it. */
export function applyPlanet(def: PlanetDefinition, name: string, spaceId: string | null): boolean {
  const s = store;
  const problems = definitionProblems(def);
  if (problems.length) { s.toast(problems[0], 'refusal'); return false; }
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
      // (A galaxy with its face-on picture, made first: D901. The note goes at once; the step a moment after.)
      run: (target, d) => (kind === 'galaxy' ? (void finishGalaxy(d.work as GalaxySettings, (d as StudioDraft<unknown>).name, fresh(target) ? null : target), true) : applyPlanet(d.work as PlanetDefinition, (d as StudioDraft<unknown>).name, fresh(target) ? null : target)),
    },
  });
}
