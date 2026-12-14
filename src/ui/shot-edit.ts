// Small helpers for editing the shot being worked on, shared by the Shots panels and the preview's tools.
import { store } from './store.ts';
import * as cmd from '../domain/commands.ts';
import type { ShotSettings, Cue } from '../presentation/sequence.ts';
import { visibleLayers } from '../presentation/export-driver.ts';
import { borderScene } from '../star-borders/scene.ts';
import type { Instant } from '../core-time/index.ts';
import type { World } from '../world-model/world.ts';
import type { Engine } from '../temporal-engine/engine.ts';

export function saveShot(id: string, next: ShotSettings): void {
  store.execute((w) => cmd.updateSequence(w, id, { settings: next }));
}

/** The shot with one cue changed. */
export function withCue(shot: ShotSettings, id: string, patch: Partial<Cue>): ShotSettings {
  return { ...shot, cues: (shot.cues ?? []).map((c) => (c.id === id ? ({ ...c, ...patch } as Cue) : c)) };
}

/** The power whose territory covers a place on a star map (light-years) at a moment, in the layers a shot shows. */
export function powerAt(world: World, engine: Engine, shot: ShotSettings, t: Instant, x: number, y: number): string | null {
  for (const layerId of [...visibleLayers(world, shot)].reverse()) {
    const sc = borderScene(world, engine, shot.spaceId, layerId, t);
    for (const p of sc?.powers ?? []) {
      if (p.hidden) continue;
      let inside = false;
      for (const r of p.territory.rings) {
        const n = r.length / 2;
        for (let i = 0, j = n - 1; i < n; j = i++) {
          const xi = r[i * 2], yi = r[i * 2 + 1], xj = r[j * 2], yj = r[j * 2 + 1];
          if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
        }
      }
      if (inside) return p.id;
    }
  }
  return null;
}
