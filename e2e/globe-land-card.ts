// The light on the ground through Direct3D (D1220, D1221): a range of mountains under a low star with the shadows it throws, the
// star's picture in a sea, and the sheen of ice toward a low star. Three planets of the check's own, each of one kind, so that plain
// sums say what must be seen: how far the shadows reach (at the least by the range's true height, at the most as much steeper as the
// globe draws slopes: 2.5 times), and where in the sea the star's picture stands. Each view is held against the same one without it.
// Part of the Windows check (globe-direct3d.e2e.ts), which gives its own ways of waiting, of taking pictures and of failing.
import type { Page } from 'playwright';

interface Counted { lit: number; bright: number; n: number }

export async function landOnCard(page: Page, log: (...a: unknown[]) => void, fail: (why: string) => void, sharp: () => Promise<void>, picture: (name: string) => Promise<Counted>): Promise<void> {
  const from = Date.now();
  await page.evaluate(() => {
    const g = (window as any).__globe, deg = Math.PI / 180, R = 6371;
    const dot = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], unit = (p: number[]) => p.map((x) => x / Math.hypot(p[0], p[1], p[2]));
    /** The star's direction on the planet's own axes. */
    const star = () => { const f = g.frame(640, 360), m = f.planet.frame as number[], s = f.sun.p as number[]; return unit([0, 3, 6].map((r) => m[r] * s[0] + m[r + 1] * s[1] + m[r + 2] * s[2])); };
    /** The place on the evening side, due east of the point the star stands over, where it stands `high` degrees up. */
    const place = (high: number) => {
      const s = star(), east = unit([-s[1], s[0], 0]), a = (90 - high) * deg, p = s.map((x, i) => x * Math.cos(a) + east[i] * Math.sin(a));
      return { lon: Math.atan2(p[1], p[0]) / deg, lat: Math.asin(p[2]) / deg };
    };
    /** How high the range stands at a place, in km: along one meridian, 3,000 km long, its peaks 160 km from each other, from 2 to 8 km high. */
    let at = { lon: 0, lat: 0 };
    const high = (lon: number, lat: number) => {
      const x = ((((lon - at.lon + 540) % 360) + 360) % 360 - 180) * deg * R * Math.cos(lat * deg), y = (lat - at.lat) * deg * R;
      return Math.abs(y) > 1500 || Math.abs(x) > 120 ? 0 : (5 + 3 * Math.cos((2 * Math.PI * y) / 160)) * Math.exp(-((x / 24) ** 2));
    };
    const lay = (kind: 'range' | 'sea' | 'ice') => {
      const W = 64, H = 32, w = kind === 'range' ? 2048 : 32, h = w / 2, colour = new ImageData(W, H), water = new ImageData(W, H), km = new Float32Array(w * h);
      const [r, gr, b] = kind === 'range' ? [150, 130, 100] : kind === 'sea' ? [20, 40, 70] : [238, 243, 248];
      for (let i = 0; i < W * H; i++) { colour.data.set([r, gr, b, 255], 4 * i); water.data.set([kind === 'sea' ? 255 : 0, 0, 0, 255], 4 * i); }
      if (kind === 'range') for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) km[j * w + i] = high(((i + 0.5) / w) * 360 - 180, 90 - ((j + 0.5) / h) * 180);
      g.setInvented({
        key: `check-${kind}`, colour, water, heights: { width: w, height: h, km },
        spec: { name: 'Test', R, tiltDeg: 10, dayHours: 24, yearDays: 40, au: 1, locked: false, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8 },
      });
    };
    /** Every so many dots of the picture as it stands: what is asked of the ray there (the place it meets, on the planet's own axes; null: the sky). */
    const over = (ask: (p: number[] | null, ray: number[], x: number, y: number) => void) => {
      const c = g.farCamera(), m = g.frame(640, 360).planet.frame as number[], own = (v: number[]) => [0, 3, 6].map((r) => m[r] * v[0] + m[r + 1] * v[1] + m[r + 2] * v[2]);
      const eye = own(c.eye), fwd = own(c.fwd), right = own(c.right), up = own(c.up), t = Math.tan((c.fov * Math.PI) / 360), W = 240, H = Math.round((W * g.canvas.height) / g.canvas.width);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const x = ((2 * (i + 0.5)) / W - 1) * t, y = ((H - 2 * (j + 0.5)) / W) * t, d = unit(fwd.map((f, k) => f + x * right[k] + y * up[k])), b = dot(eye, d), h = b * b - dot(eye, eye) + c.R * c.R;
        ask(h > 0 && b < 0 ? unit(eye.map((e, k) => e + (-b - Math.sqrt(h)) * d[k])) : null, d, (i + 0.5) / W, (j + 0.5) / H);
      }
      return W * H;
    };
    (window as any).__land = {
      lay, place,
      /** The share of the picture the range's shadows cover, were it `k` times as high as it is. */
      shadow: (k: number) => {
        const s = star(); let dark = 0;
        const n = over((p) => {
          if (!p) return;
          const m = dot(p, s), flat = Math.sqrt(1 - m * m), to = s.map((x, i) => (x - m * p[i]) / flat), h0 = high(Math.atan2(p[1], p[0]) / deg, Math.asin(p[2]) / deg);
          for (let d = 5; d < 500; d += 5) {
            const q = p.map((x, i) => x * Math.cos(d / R) + to[i] * Math.sin(d / R));
            if (((high(Math.atan2(q[1], q[0]) / deg, Math.asin(q[2]) / deg) - h0) * k) / d - d / (2 * R) > m / flat) { dark++; return; }
          }
        });
        return dark / n;
      },
      /** Where in the picture the sea mirrors the star squarely (from the left and from the top, of 1), and how far from there the last picture's brightest dots lie. */
      mirror: () => {
        const s = star(), L = (window as any).__last; let best = -1, at = [0, 0];
        over((p, ray, x, y) => { if (!p) return; const c = dot(unit(s.map((v, i) => v - ray[i])), p); if (c > best) { best = c; at = [x, y]; } });
        let n = 0, sx = 0, sy = 0;
        for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const i = 4 * (y * L.w + x); if (L.d[i] + L.d[i + 1] + L.d[i + 2] > 700) { n++; sx += x; sy += y; } }
        return { at, bright: n / (L.w * L.h), off: n ? Math.hypot(sx / n / L.w - at[0], ((sy / n / L.h - at[1]) * L.h) / L.w) : 1 };
      },
      /** How much of the last picture is darker than the one before it, how much lighter; and how many times as light it is where it gained the most (of 12 x 6 patches). */
      against: () => {
        const W = window as any, a = W.__before.d as Uint8ClampedArray, b = W.__last.d as Uint8ClampedArray, n = a.length / 4, w = W.__last.w as number, h = W.__last.h as number, was = new Float64Array(72), is = new Float64Array(72); let darker = 0, lighter = 0;
        for (let i = 0; i < a.length; i += 4) { const p = a[i] + a[i + 1] + a[i + 2], q = b[i] + b[i + 1] + b[i + 2]; if (p > 60 && q < 0.85 * p) darker++; if (q > 1.2 * p + 40) lighter++; const j = i / 4, at = 12 * Math.min(5, ((6 * Math.floor(j / w)) / h) | 0) + (((12 * (j % w)) / w) | 0); was[at] += p; is[at] += q; }
        return { darker: darker / n, lighter: lighter / n, more: Math.max(...is.map((x, i) => x / Math.max(was[i], 1))) };
      },
    };
    g.setSystem(null);
    const kept = Object.fromEntries(['world', 'mapLook', 'clouds', 'heatGlow', 'camera', 'trueStops', 'relief', 'sunOnSea'].map((k) => [k, g.settings[k]])), from = g.view;
    (window as any).__land.leave = () => { g.set(kept); g.goTo(from, true); };
    // (At one brightness for each pair: the eye's own would go by the lit slopes and by the glint.)
    g.set({ world: 'invented', mapLook: 'photo', clouds: false, heatGlow: 0, camera: 'true', trueStops: 2, relief: 1, sunOnSea: true });
    // (The star stands over the planet as its own day and year say: asked once such a planet is shown.)
    lay('sea'); at = place(8);
  });
  /** One of the three planets, and the eye over a place of its evening where the star stands so high, `east` km farther on; straight down, or toward the star. */
  const view = (kind: 'range' | 'sea' | 'ice', up: number, km: number, east = 0, pitch = -90) => page.evaluate(async ([kind, up, km, east, pitch]) => {
    const A = await import(new URL('globe3d.js', document.baseURI).href), g = (window as any).__globe, L = (window as any).__land;
    L.lay(kind);
    const p = L.place(up - (east / 6371) * (180 / Math.PI));
    g.goTo(A.overPlace(p.lon, p.lat, km, pitch === -90 ? 0 : 270, pitch, 58), true);
  }, [kind, up, km, east, pitch] as const);
  const set = (s: Record<string, unknown>) => page.evaluate((s) => (window as any).__globe.set(s), s);
  const against = () => page.evaluate(() => (window as any).__land.against() as { darker: number; lighter: number; more: number });
  const pc = (x: number) => `${(100 * x).toFixed(1)}%`;

  await view('range', 8, 700, 90); await set({ relief: 0 }); await sharp(); await picture('low-star-flat');
  await set({ relief: 1 }); await sharp(); const land = await picture('low-star-mountains');
  const dark = await against(), [least, most] = await page.evaluate(() => [1, 2.5].map((k) => (window as any).__land.shadow(k) as number));
  const drawn = await page.evaluate(() => ((window as any).__globe.renderer.programs() as Array<{ name: string; done: boolean | null }>).filter((P) => P.name === 'shades').map((P) => P.done)[0]);
  log(`a range of mountains, its star 8 degrees high: ${pc(dark.darker)} of the picture darker than with the land flat (its shadows by plain sums ${pc(least)} at its true height, ${pc(most)} at 2.5 times), ${pc(dark.lighter)} lighter (its slopes to the star); ${pc(land.lit / land.n)} lit; the shadows' program ${drawn === undefined ? 'not asked for' : drawn === false ? 'not prepared' : 'prepared'}`);
  if (!least || land.lit / land.n < 0.5) fail('the range and its low star are not in the picture');
  if (dark.darker < 0.8 * least || dark.darker > 1.25 * most) fail('the mountains\' shadows are not as long as they should be');
  if (dark.lighter > 0.25 || dark.lighter < 0.005) fail('the mountains\' slopes to the star are not lit as they should be');

  await set({ trueStops: 3 });
  await view('sea', 40, 400, 0, -42); await set({ sunOnSea: false }); await sharp(); const dull = await picture('low-star-sea-dull');
  await set({ sunOnSea: true }); await sharp(); await picture('low-star-sea');
  const sea = await page.evaluate(() => (window as any).__land.mirror() as { at: number[]; bright: number; off: number });
  log(`a sea, its star 40 degrees high: ${pc(sea.bright)} of the picture burnt out by the star's picture in it (${pc(dull.bright / dull.n)} without), its middle ${pc(sea.off)} of the picture's width from where it must stand (${sea.at.map(pc).join(' from the left, ')} from the top)`);
  if (sea.bright < 0.002 || sea.bright > 0.25 || dull.bright / dull.n > 0.0005) fail('the star\'s picture in the sea is not as large as it should be');
  if (sea.off > 0.08) fail('the star\'s picture is not where the sea must mirror it');

  await set({ trueStops: 0 });
  await view('ice', 10, 300, 0, -32); await set({ sunOnSea: false }); await sharp(); await picture('low-star-ice-dull');
  await set({ sunOnSea: true }); await sharp(); await picture('low-star-ice');
  const ice = await against();
  log(`ice toward its star, 10 degrees high: where it shines the most ${ice.more.toFixed(2)} times as light as without its sheen (as shown), ${pc(ice.darker)} of the picture darker; ${((Date.now() - from) / 1000).toFixed(0)} s in all`);
  await page.evaluate(() => (window as any).__land.leave());
  if (ice.more < 1.1 || ice.more > 2 || ice.darker > 0.01) fail('ice does not shine toward a low star as it should');
}
