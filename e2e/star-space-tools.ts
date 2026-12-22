// (D6006) Shared by the app tests of Deep space: the map drawn through the app's renderer, and what a picture holds.
import type { Page } from 'playwright';

export const PASSES = ['background', 'nebula', 'graticule', 'regions', 'land', 'fills', 'borderGlow', 'borders', 'routes', 'stalks', 'starGlow', 'stars', 'places', 'starNames', 'labels', 'legend', 'callouts'];

/**
 * (D6012) The plan's map, made in the test browser: an invented star map of 50 light-years with three powers, two
 * routes, a nebula and a rift, put in Deep space at the finest quality and seen flat. Every id is the same in
 * every run (a region's clouds are arranged by its id), so that two runs draw the same picture point for point.
 */
export async function planMap(p: Page, name = 'Plan'): Promise<void> {
  await p.evaluate(() => { (window as any).__r = Math.random; Math.random = () => 0.4242;
    let n = 12345; crypto.getRandomValues = ((a: Uint8Array) => { for (let i = 0; i < a.length; i++) { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; a[i] = n >>> 24; } return a; }) as any; });
  await p.getByTestId('project-new').click(); await p.getByTestId('project-name').fill(name); await p.getByTestId('project-create').click();
  await p.getByTestId('new-map-starmap').check(); await p.getByTestId('new-map-starworld').check();
  await p.getByTestId('create-world').first().click();
  await p.evaluate(() => { Math.random = (window as any).__r; });
  await p.getByTestId('map-canvas').waitFor(); await p.waitForTimeout(700);
  await p.evaluate(() => {
    const m = (window as any).__mapmaker, s = m.store, c = m.bench.commands, sp = s.spaceId;
    const stars = s.scene.stars.filter((x: any) => x.visibility === 0);
    const spots: Array<[string, number, number, number, string]> = [['Karaz League', -24, 14, 19, '#3f8fd2'], ['Vostra', 20, 16, 17, '#d2603f'], ['Free Suns of Emer', 4, -24, 17, '#4fb286']];
    s.setStarMode('territory');
    for (const [name, x, y, r, color] of spots) {
      const id = s.execute((w: any) => c.createEntity(w, { type_id: 'polity', name, color }));
      const ids = stars.filter((q: any) => Math.hypot(q.x - x, q.y - y) < r).map((q: any) => q.id);
      s.execute((w: any, e: any) => c.claimStars(w, e, { spaceId: sp, layerId: s.layerId, starIds: ids, value: id, slot: 'owner', mode: { kind: 'correct', t: s.time } }));
    }
    const named = stars.filter((q: any) => !q.numbered).sort((a: any, b: any) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
    s.execute((w: any) => c.addRoute(w, sp, { stops: named.slice(0, 5).map((q: any) => ({ star: q.id })), type: 'lane' }));
    s.execute((w: any) => c.addRoute(w, sp, { stops: named.slice(5, 8).map((q: any) => ({ star: q.id })), type: 'trade' }));
    s.execute((w: any) => c.addRegion(w, sp, { kind: 'nebula', name: 'Veil of Ash', points: [[-10, 34], [10, 40], [24, 34], [12, 28], [-6, 27]] }));
    s.execute((w: any) => c.addRegion(w, sp, { kind: 'rift', name: 'The Gap', points: [[-40, -20], [-30, -14], [-22, -24], [-34, -30]] }));
    s.execute((w: any) => c.applyTheme(w, sp, 'deep-space'));
    s.execute((w: any) => c.setLook(w, sp, { level: 'map' }, { 'space.quality': 'fine' }));
    s.setStarMode('stars'); s.set({ selection: null });
  });
  await p.getByTestId('view-map').click();
  await p.waitForTimeout(1500);
  for (let i = 0; i < 6; i++) await p.locator('.toast .x').first().click({ timeout: 300 }).catch(() => undefined);
}

/** (D6012) The real stars round the Sun (50 light-years) in Deep space at the finest quality, seen flat, with a nebula and a rift drawn in. */
export async function realMap(p: Page, name = 'Real'): Promise<void> {
  await p.evaluate(() => { let n = 54321; crypto.getRandomValues = ((a: Uint8Array) => { for (let i = 0; i < a.length; i++) { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; a[i] = n >>> 24; } return a; }) as any; });
  await p.getByTestId('project-new').click(); await p.getByTestId('project-name').fill(name); await p.getByTestId('project-create').click();
  await p.getByTestId('new-map-starmap').check(); await p.getByTestId('new-map-starworld').check();
  await p.getByTestId('star-source-real').click(); await p.waitForTimeout(500);
  await p.getByTestId('create-world').first().click();
  await p.getByTestId('map-canvas').waitFor(); await p.waitForTimeout(1200);
  await p.evaluate(() => {
    const m = (window as any).__mapmaker, s = m.store, c = m.bench.commands, sp = s.spaceId;
    s.execute((w: any) => c.addRegion(w, sp, { kind: 'rift', name: 'Dark River', points: [[-6, -14], [6, -10], [20, -12], [30, -4], [32, -9], [20, -18], [4, -17], [-6, -19]] }));
    s.execute((w: any) => c.addRegion(w, sp, { kind: 'nebula', name: 'Lantern Nebula', points: [[-34, 14], [-22, 22], [-12, 16], [-18, 6], [-30, 4]] }));
    s.execute((w: any) => c.applyTheme(w, sp, 'deep-space'));
    s.execute((w: any) => c.setLook(w, sp, { level: 'map' }, { 'space.quality': 'fine' }));
    s.set({ selection: null });
  });
  await p.getByTestId('view-map').click();
  await p.waitForTimeout(1500);
  for (let i = 0; i < 6; i++) await p.locator('.toast .x').first().click({ timeout: 300 }).catch(() => undefined);
}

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
  /**
   * (D6008) The mark against grain: the mean difference (of 255) between a kept picture's lightness and the same
   * blurred by two points of the design, its outer 40 points left out. Ripple, scales and noise raise it; smooth billows do not.
   */
  const grain = (name: string) => p.evaluate((name) => {
    const c = (window as any).__pics[name as string] as OffscreenCanvas, W = c.width, H = c.height, d = c.getContext('2d')!.getImageData(0, 0, W, H).data;
    const l = new Float32Array(W * H), t = new Float32Array(W * H), k: number[] = [];
    for (let i = 0; i < W * H; i++) l[i] = Math.round(0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]);
    // (Points of the design: its pictures are 1,274 wide, and the map is drawn to the width it has.)
    const u = W / 1274, sg = 2 * u, R = Math.ceil(3 * sg), M = Math.round(40 * u);
    let ks = 0; for (let i = -R; i <= R; i++) { k.push(Math.exp(-(i * i) / (2 * sg * sg))); ks += k[i + R]; }
    for (let y = 0; y < H; y++) for (let x = R; x < W - R; x++) { let s = 0; for (let i = -R; i <= R; i++) s += k[i + R] * l[y * W + x + i]; t[y * W + x] = s / ks; }
    let sum = 0, n = 0;
    for (let y = M; y < H - M; y++) for (let x = M; x < W - M; x++) { let s = 0; for (let i = -R; i <= R; i++) s += k[i + R] * t[(y + i) * W + x]; sum += Math.abs(l[y * W + x] - s / ks); n++; }
    return sum / n;
  }, name);
  /** Where a star lies on the drawn picture, in its points. */
  const starAt = async (star: string) => { const at = await p.evaluate((star) => { const st = (window as any).__mapmaker.store.scene.stars.find((x: any) => x.name === star); return [st.x, st.y] as [number, number]; }, star); return placeOf(at[0], at[1]); };
  /** The mean lightness of a kept picture right round a place (within 30 points of the design) and further out (60 to 120 points): a hollow round a star is dark within and light without. */
  const around = (name: string, at: [number, number]) => p.evaluate(([name, at]) => {
    const c = (window as any).__pics[name as string] as OffscreenCanvas, u = c.width / 1274, R = Math.round(120 * u), N = 2 * R + 1, x0 = Math.round((at as number[])[0]) - R, y0 = Math.round((at as number[])[1]) - R, d = c.getContext('2d')!.getImageData(x0, y0, N, N).data;
    let near = 0, nn = 0, far = 0, nf = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const r = Math.hypot(x - R, y - R) / u, i = (y * N + x) * 4, l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      if (r <= 30) { near += l; nn++; } else if (r >= 60 && r <= 120) { far += l; nf++; }
    }
    return { near: near / nn, far: far / nf };
  }, [name, at] as const);
  /** (D6012) A kept picture as a PNG file. */
  const save = async (name: string, path: string) => {
    const b64 = await p.evaluate(async (name) => {
      const c = (window as any).__pics[name as string] as OffscreenCanvas, blob = await c.convertToBlob({ type: 'image/png' }), buf = new Uint8Array(await blob.arrayBuffer());
      let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000)); return btoa(bin);
    }, name);
    (await import('node:fs')).writeFileSync(path, Buffer.from(b64, 'base64'));
  };
  /**
   * (D6012) Two kept pictures compared: how many of their points differ by more than `by` (of 255) in some colour, the
   * largest difference and the share of points that differ.
   */
  const changed = (a: string, b: string, by = 2) => p.evaluate(([a, b, by]) => {
    const A = (window as any).__pics[a as string] as OffscreenCanvas, B = (window as any).__pics[b as string] as OffscreenCanvas, W = A.width, H = A.height;
    const da = A.getContext('2d')!.getImageData(0, 0, W, H).data, db = B.getContext('2d')!.getImageData(0, 0, W, H).data;
    let n = 0, most = 0;
    for (let i = 0; i < da.length; i += 4) { const e = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2])); if (e > (by as number)) n++; if (e > most) most = e; }
    return { points: n, most, share: n / (W * H) };
  }, [a, b, by] as const);
  /** (D6012) Whether a kept picture is sound: `black`, the share of its points darker than 6 of 255; `burnt`, the share lighter than 250; its mean lightness. */
  const sound = (name: string) => p.evaluate((name) => {
    const c = (window as any).__pics[name as string] as OffscreenCanvas, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let black = 0, burnt = 0, sum = 0; const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) { const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; sum += l; if (l < 6) black++; if (l > 250) burnt++; }
    return { black: black / n, burnt: burnt / n, mean: sum / n };
  }, name);
  /** (D6012) The settings of the map's look changed in one step, as the panel would. */
  const set = (values: Record<string, unknown>, scope: Record<string, unknown> = { level: 'map' }) => p.evaluate(([values, scope]) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setLook(w, s.spaceId, scope, values)); }, [values, scope] as const);
  return { draw, measure, home, goTo, placeOf, grain, starAt, around, save, changed, sound, set };
}
