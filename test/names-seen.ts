// The names of a map's countries in one picture, as the renderer places them, with the land each stands on. Nothing is drawn. (For the tests of names: border-names, border-waits.)
import { underOf } from '../src/render-engine/front-layers.ts';
import { levelAt } from '../src/render-engine/front-field.ts';
import { easeOf } from '../src/render-engine/front-moves.ts';
import type { View } from '../src/render-engine/camera.ts';
import type { MapRenderer } from '../src/render-engine/map-renderer.ts';
import type { World } from '../src/world-model/world.ts';
import type { Engine } from '../src/temporal-engine/engine.ts';
import type { Instant } from '../src/core-time/index.ts';
import { lonLatToVec } from '../src/geo-kernel/vec.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
(globalThis as any).Path2D ??= class { addPath() {} moveTo() {} lineTo() {} closePath() {} rect() {} arc() {} };

/** A name: its middle on the screen and on the map, its size, how much of it shows (0 to 1), and whose land shows there. */
export interface Seen { x: number; y: number; size: number; clear: number; lon: number; lat: number; on: string | null; lines: string }
export interface Names { names: Map<string, Seen>; /** Whose land a place shows as. */ shown(lon: number, lat: number): string | null }

/** Tells the names at an instant, in a film's picture or Play's where its `transitions` are given. */
export function namesSeen(w: World, engine: Engine, spaceId: string, layerId: string, view: View): (r: MapRenderer, t: Instant, transitions?: unknown) => Names {
  const arr = w.arrangements.get(spaceId)!, entities = new Map(w.all('entity').map((e) => [e.id, e])), nameOf = (id: string | null) => (id === null ? null : entities.get(id)?.name ?? null), lookOf = () => ({ roughness: 0, terrain: 0 });
  return (r, t, transitions) => {
    const R = r as any, { tl, states, changing, sig, clock } = R.bordersAt(w, engine, spaceId, layerId, t, arr, transitions, { eventLooks: new Map(), project: null, own: !!transitions, lookOf }), env = R.moveEnv(arr, engine, spaceId, layerId, clock, lookOf);
    const snap = R.snapFor(`${engine.revision}|${engine.stretchOf(tl)}|${sig}`, arr, states, changing, engine, spaceId, layerId), groups = new Map<string, any>();
    for (const cg of snap.groups.values()) {
      let st = states.get(cg.lead === undefined || cg.lead < 0 ? cg.region.faces[0] : cg.lead);
      if (cg.lead !== undefined && cg.lead < 0) { const u = underOf(st)!.find((x) => x.move === cg.id)!; st = { value: u.a.value, assignment: u.a, transition: { from: u.from, progress: u.progress, spec: u.spec } }; }
      const { spec, progress: raw } = st.transition, m = env.moves.byMoveId(cg.id), progress = spec.style === 'fade' ? raw : easeOf(spec.easing, raw);
      groups.set(cg.id, { a: st.assignment, ...(m ? { move: cg.id } : {}), spec, progress, raw, advance: spec.style !== 'fade', field: m && spec.style !== 'fade' && progress > 0 ? R.moveField(arr, env, m, st.assignment, spec, lookOf(), 108, 0) : null });
    }
    const labels = R.layerLabels(view, arr, snap, states, entities, null, null, { groups, engine, spaceId, layerId, tl, clock });
    const shown = (lon: number, lat: number): string | null => {
      const f = arr.locate(lonLatToVec(lon, lat)), st = states.get(f);
      if (!st?.transition) return nameOf(st?.value ?? null);
      const list = [{ move: snap.groupOf.get(f)?.id, value: st.value, progress: st.transition.progress, from: st.transition.from }, ...(underOf(st) ?? []).map((u) => ({ move: u.move, value: u.a.value, progress: u.progress, from: u.from }))];
      for (const l of list) { const g = groups.get(l.move); if (g && (g.field ? levelAt(g.field, lon, lat) <= g.progress : g.progress >= 0.5)) return nameOf(l.value); }
      return nameOf(list[list.length - 1].from);
    };
    return { shown, names: new Map(labels.map((l: any) => { const [lon, lat] = view.projection.invert!([l.x, l.y])!, kept = !l.stays || l.stays([l.x - 2 * l.size, l.y - l.size / 2, l.x + 2 * l.size, l.y + l.size / 2]); return [nameOf(l.entityId)!, { x: l.x, y: l.y, size: l.size, clear: kept ? l.style.opacity : 0, lon, lat, on: shown(lon, lat), lines: l.lines.join('/') }]; })) };
  };
}
