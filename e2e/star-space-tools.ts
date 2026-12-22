// (D6006) Shared by the app tests of Deep space: the map drawn through the app's renderer, and what a picture holds.
import type { Page } from 'playwright';

export const PASSES = ['background', 'nebula', 'graticule', 'regions', 'land', 'fills', 'borderGlow', 'borders', 'routes', 'stalks', 'starGlow', 'stars', 'places', 'starNames', 'labels', 'legend', 'callouts'];

export function spaceTools(p: Page) {
  /** The map (or some of its layers) drawn at the map's own size with Deep space on, kept in the page under `name`. */
  const draw = (name: string, passes: string[] | null = null) => p.evaluate(([name, passes, all]) => {
    const m = (window as any).__mapmaker, s = m.store, el = document.querySelector('[data-testid="map-canvas"]') as HTMLCanvasElement;
    const W = Math.round(el.getBoundingClientRect().width), H = Math.round(el.getBoundingClientRect().height);
    const canvas = new OffscreenCanvas(W, H), ctx = canvas.getContext('2d')!;
    const layers = s.world.all('layer').filter((l: any) => l.space_id === s.spaceId && l.kind === 'partition' && l.visible).map((l: any) => l.id);
    s.renderer.render(ctx, m.viewFor(W, H), s.world, s.engine, s.spaceId, s.time, { passes: new Set((passes ?? all) as string[]), transparent: false, layerIds: layers, basemap: null, deepSpace: { moving: false } });
    ((window as any).__pics ??= {})[name as string] = canvas;
    return name as string;
  }, [name, passes, PASSES] as const);
  /**
   * What a kept picture holds, optionally in a box (left, top, width, height): `dark`, the share of its points that
   * are dark space (lightness under 34 of 255); `contrast`, the lightness of its light tenth less that of its dark
   * tenth; `mean`, its mean lightness; `warm`, red over blue of its lit points (over 1: warm).
   */
  const measure = (name: string, box?: [number, number, number, number]) => p.evaluate(([name, box]) => {
    const c = (window as any).__pics[name as string] as OffscreenCanvas, b = (box as number[] | undefined) ?? [0, 0, c.width, c.height];
    const x0 = Math.max(0, Math.round(b[0])), y0 = Math.max(0, Math.round(b[1])), w = Math.min(c.width - x0, Math.round(b[2])), h = Math.min(c.height - y0, Math.round(b[3]));
    const d = c.getContext('2d')!.getImageData(x0, y0, w, h).data, hist = new Uint32Array(256);
    let n = 0, sum = 0, red = 0, blue = 0;
    for (let i = 0; i < d.length; i += 4) {
      const l = Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]);
      hist[l]++; n++; sum += l;
      if (l >= 34) { red += d[i]; blue += d[i + 2]; }
    }
    const at = (q: number) => { let k = 0; for (let v = 0; v < 256; v++) { k += hist[v]; if (k >= q * n) return v; } return 255; };
    let dark = 0; for (let v = 0; v < 34; v++) dark += hist[v];
    return { dark: dark / n, contrast: at(0.9) - at(0.1), mean: sum / n, warm: red / Math.max(1, blue) };
  }, [name, box] as const);
  const home = () => p.evaluate(() => ({ ...(window as any).__mapmaker.store.camera }) as Record<string, number>);
  /** The view moved to a star (or kept where `cam` looks), `closer` doublings nearer than `cam`. */
  const goTo = (cam: Record<string, number>, star: string | null, closer: number) => p.evaluate(([cam, star, closer]) => {
    const s = (window as any).__mapmaker.store, st = star ? s.scene.stars.find((x: any) => x.name === star) : null;
    s.setCamera({ ...(cam as any), ...(st ? { lon: st.lon, lat: st.lat } : {}), zoom: (cam as any).zoom + (closer as number) });
  }, [cam, star, closer] as const);
  /** Where a place of the map (light-years) lies on the drawn picture, in its points. */
  const placeOf = (x: number, y: number) => p.evaluate(([x, y]) => {
    const m = (window as any).__mapmaker, s = m.store, el = document.querySelector('[data-testid="map-canvas"]') as HTMLCanvasElement, b = el.getBoundingClientRect();
    // Light-years to the map's own degrees are one scale: read it from the star furthest from the middle.
    const far = [...s.scene.stars].sort((a: any, q: any) => Math.hypot(q.x, q.y) - Math.hypot(a.x, a.y))[0];
    const k = Math.hypot(far.lon, far.lat) / Math.hypot(far.x, far.y), sy = Math.sign(far.lat * far.y) || 1, sx = Math.sign(far.lon * far.x) || 1;
    const pg = m.lonLatToPage((x as number) * k * sx, (y as number) * k * sy) as [number, number];
    return [pg[0] - b.left, pg[1] - b.top] as [number, number];
  }, [x, y] as const);
  return { draw, measure, home, goTo, placeOf };
}
