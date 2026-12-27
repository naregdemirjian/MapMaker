// Rings given to one planet of a solar system of one's own, and the sky from its ground (D1200 to D1209), in the desktop app as a
// user has them: "Globe look…" pressed at the planet, Rings ticked, a colour chosen that nothing else there has; then that planet
// among the others from outside, all drawn large; then a click on its ground and "Stand here". The dots of the rings' colour are
// counted in each picture; the look must be that planet's alone, kept with its map. Part of the Windows check (globe-direct3d.e2e.ts),
// after the flight, in the system it made (globe-flight-card.ts).
import type { Page } from 'playwright';
import { join } from 'node:path';

const GREEN = '#30ff50';

export async function ringsOnCard(page: Page, out: string, log: (...a: unknown[]) => void, fail: (why: string) => void, w: { map: string; a: number; b: number }): Promise<void> {
  const T = (id: string) => page.getByTestId(id), from = Date.now(), wait = (ms: number) => page.waitForTimeout(ms);
  /** The globe at rest at a body (or outside: -1), its picture sharp. */
  const rest = async (id: number, stands = false) => {
    await wait(600);
    await page.waitForFunction(([id, stands]) => { const v = (window as any).__globe; return v?.at === id && !v.flying && v.resting && v.settled() && (id < 0 || (v.stands === stands && v.isSeen() && v.cloudsShown() !== 'making')); }, [id, stands] as const, { timeout: 300000, polling: 300 });
    // (The card is done with it: what the screen shows is that picture, not one on the way there.)
    await page.evaluate(() => (window as any).__globe.renderer.sync());
    await wait(600);
  };
  /** The canvas alone, kept; how much of it has the rings' colour (percent): their green so many times as strong as red and as blue. */
  const picture = async (name: string, by = 1.35): Promise<number> => {
    const bare = await page.addStyleTag({ content: '[data-testid=globe-panel] * { visibility: hidden !important } [data-testid=globe-panel] [data-testid=globe-canvas] { visibility: visible !important }' });
    const shot = (await T('globe-canvas').screenshot({ path: join(out, `${name}.png`) })).toString('base64');
    await bare.evaluate((e) => (e as HTMLElement).remove());
    return page.evaluate(async ([b64, by]) => {
      const img = new Image(); await new Promise((r, j) => { img.onload = r; img.onerror = j; img.src = `data:image/png;base64,${b64}`; });
      const c = new OffscreenCanvas(img.width, img.height), x = c.getContext('2d')!; x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 40 && d[i + 1] > by * d[i] && d[i + 1] > by * d[i + 2]) n++;
      return (400 * n) / d.length;
    }, [shot, by] as const);
  };
  const shut = async () => { if (await T('globe-sheet-close').count()) await T('globe-sheet-close').click(); };
  // (The list of the worlds stands open beside the globe since the flight: open again at the end, as the pictures after this are as wide as it leaves them.)
  const list = await T('globe-worlds-list').count() > 0;
  // (All drawn large from the start: there a world given rings has the whole system told anew, which once ended the glide to them.)
  await shut(); await T('globe-sizes-enlarged').click(); await rest(-1);
  await page.evaluate((i) => (window as any).__globe.flyTo(i, true), w.b);
  await rest(w.b);
  const none = await picture('rings-none');
  await T('globe-open-look').click(); await rest(w.b);
  await T('globe-rings').check();
  await T('globe-ring-colour').evaluate((e, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, GREEN);
  await rest(w.b);
  const near = await picture('rings-own');
  // (Kept with the map of that planet, and with no other's.)
  const kept = await page.evaluate(({ map, a, b }) => {
    const s = (window as any).__mapmaker.store, of = (id: number) => { const row = s.world.all('map_space').find((r: any) => { const l = JSON.parse(r.settings || '{}').link; return JSON.stringify(l ?? r).includes(`"body":${id}`) && r.id !== map; }); return row ? JSON.parse(row.settings).globe?.look ?? null : 'no map'; };
    return { a: of(a), b: of(b) };
  }, w);
  await shut();
  await T('globe-system-whole').click(); await rest(-1);
  const afar = await picture('rings-afar');
  await page.evaluate((i) => (window as any).__globe.flyTo(i, true), w.b); await rest(w.b);
  const came = await page.evaluate(() => [...(window as any).__globe.view.pos] as number[]);
  // (A place well off the equator, where nothing lies over the globe: in the runner's small window the note on how to move does.)
  const spot = await page.evaluate(() => {
    const v = (window as any).__globe, c = v.canvas as HTMLCanvasElement, r = c.getBoundingClientRect(), x = r.width / 2; let best: [number, number, number] | null = null;
    for (let y = 0; y < r.height; y += 4) { const at = v.groundUnder(x, y) as [number, number] | null, lat = at ? Math.abs(at[1]) : 99; if (lat < 48 && lat > (best?.[2] ?? 0) && document.elementFromPoint(r.x + x, r.y + y) === c) best = [r.x + x, r.y + y, lat]; }
    return best;
  });
  if (!spot) { fail('no place of the ground to press'); return; }
  await page.mouse.click(spot[0], spot[1]);
  await T('globe-stand-here').click({ timeout: 60000 }); await rest(w.b, true);
  // (D1254: by day the eye is open there for the land and the sky, and the rings stand paler in a bright sky: more of them is asked for, of a paler green. Nothing else there is green.)
  const ground = await picture('rings-ground', 1.15), open = await page.evaluate(() => (window as any).__globe.light().eyeStops as number);
  await T('globe-leave-ground').click(); await rest(w.b);
  const back = await page.evaluate((p) => { const v = (window as any).__globe; return { off: Math.hypot(...[...v.view.pos].map((x: number, i: number) => x - p[i])) / Math.hypot(...p), sizes: v.settings.sizes as string }; }, came);
  await page.evaluate((i) => (window as any).__globe.flyTo(i, true), -1); await rest(-1); await T('globe-sizes-true').click(); await rest(-1);
  if (list) { await T('globe-open-worlds').click(); await T('globe-worlds-list').waitFor({ timeout: 30000 }); await rest(-1); }
  const looks = JSON.stringify(kept);
  log(`rings given to one planet of the system: their colour on ${none.toFixed(2)}% of its picture before, ${near.toFixed(1)}% after; from outside, among the others drawn large, ${afar.toFixed(2)}%; from its ground (${spot[2].toFixed(0)}° off its equator, the eye open by ${open.toFixed(1)} stops) ${ground.toFixed(1)}%; back up ${(100 * back.off).toFixed(2)}% from where it was; ${((Date.now() - from) / 1000).toFixed(0)} s in all`);
  if (none > 0.05 || near < 3) fail('a planet\'s own rings are not in its picture');
  if (afar < 0.02) fail('a planet\'s own rings are not seen from outside');
  if (ground < 4) fail('a planet\'s own rings are not in the sky from its ground');
  if (back.off > 0.01 || back.sizes !== 'enlarged') fail(`"Back up" does not lead back to where one was: ${JSON.stringify(back)}`);
  if (!(kept.b as any)?.rings || (kept.b as any).ringColour !== GREEN || (kept.a !== null && (kept.a as any).rings)) fail(`the look is not that planet's alone: ${looks}`);
}
