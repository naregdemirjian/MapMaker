// (D3030) The page of pictures.ts: the software's own engine makes a galaxy and takes the map's finished picture of it, to compare one state of the code with another.
import { DEFAULT_GALAXY, galaxyModel } from '../../../../src/space/galaxy.ts';
import { summaryOf } from '../../../../src/space/galaxy-design.ts';
import { DEFAULT_APPEARANCE } from '../../../../src/space/galaxy-look.ts';
import { GalaxyVolume, shotOf } from '../../../../src/space/galaxy-volume.ts';
import { galaxyLens, newMilkyWay, setLook6 } from '../../../../src/space/galaxy6-view-on.ts';
import { makeSpaceView, spaceCamera } from '../../../../src/space/space-view.ts';
import { trialDesign, type Trial } from '../b4/trial.ts';

const w = window as any; let vol: GalaxyVolume | null = null;
const settings = (o: Trial | null): any => { if (!o) return { ...DEFAULT_GALAXY, ...newMilkyWay() }; const d = trialDesign(o); return { ...summaryOf(d), kind: 'invented', v: 2, design: d }; };
/** The finished pictures of a galaxy (none: the Milky Way of new maps) in views ("latitude,longitude,zoom[,x,y,z[,turn]]": a place looked at in light-years); red, green, blue, as base64. `final`: by the way every picture but the map's is made. */
w.pictures = async (o: Trial | null, views: string[], W: number, H: number, size: true | 'tiny', final = false): Promise<Array<{ rgb: string; ms: number }>> => {
  setLook6(size); vol ??= new GalaxyVolume(); const g = settings(o), out: Array<{ rgb: string; ms: number }> = [];
  for (const view of views) {
    const [lat, lon, zoom = 0, x = 0, y = 0, z = 0, rotation = 0] = view.split(',').map(Number), v = makeSpaceView({ ...spaceCamera(zoom), lat, lon, rotation, target: [x, y, z] } as any, W, H, galaxyModel(g).radiusLy, false, galaxyLens(g)), t0 = performance.now(); let from: any = null;
    if (final) from = (await vol.render(g, DEFAULT_APPEARANCE, shotOf(v, 1), { samples: 24 })).canvas;
    else for (;;) { const r = vol.view(g, DEFAULT_APPEARANCE, v, 1, false); if (r?.done) { from = r.canvas; break; } const s = vol.look6State; if (s?.error) throw new Error(s.error); await new Promise((q) => setTimeout(q, 60)); }
    const c = new OffscreenCanvas(W, H), t = c.getContext('2d')!; t.drawImage(from, 0, 0); const a = t.getImageData(0, 0, W, H).data, b = new Uint8Array(3 * W * H); for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) b[3 * i + k] = a[4 * i + k];
    let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); out.push({ rgb: btoa(s), ms: Math.round(performance.now() - t0) });
  }
  return out;
};
