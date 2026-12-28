// Shared helpers for the interface tests: the local service, test steps, map/page conversions, PNG reading.
import { chromium, type Browser, type BrowserContext, type Locator, type Page } from 'playwright';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { inflateSync, deflateSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { tileXY, tileLonLat, TILE } from '../src/terrain/detail.ts';
import { photoTileDegrees, PHOTO_TILE } from '../src/terrain/photo.ts';

export type LL = [number, number];
export type Pt = [number, number];
export const ROOT = resolve(import.meta.dirname, '..');

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
/** A PNG of RGB pixels (row by row). */
export function encodePng(width: number, height: number, rgb: Uint8Array): Buffer {
  const crc = (b: Buffer) => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const chunk = (type: string, data: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type, 'latin1'), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const raw = Buffer.alloc(height * (width * 3 + 1));
  for (let y = 0; y < height; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * width * 3, width * 3).copy(raw, y * (width * 3 + 1) + 1);
  const head = Buffer.alloc(13); head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/**
 * Terrain Tiles of heights `f(lon, lat)` at zoom `z` over a box [west, south, east, north], kept where
 * the data service looks for them (D101: the tests' service serves only kept tiles). Returns how many.
 */
export function writeTerrainTiles(projects: string, z: number, box: [number, number, number, number], f: (lon: number, lat: number) => number): number {
  const [x0, y0] = tileXY(box[0], box[3], z).map(Math.floor), [x1, y1] = tileXY(box[2], box[1], z).map(Math.floor);
  let n = 0;
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const rgb = new Uint8Array(TILE * TILE * 3);
    for (let py = 0; py < TILE; py++) for (let px = 0; px < TILE; px++) {
      const [lon, lat] = tileLonLat(x + (px + 0.5) / TILE, y + (py + 0.5) / TILE, z);
      const v = Math.max(0, Math.min(65535.99, f(lon, lat) + 32768)), o = (py * TILE + px) * 3;
      rgb[o] = Math.floor(v / 256); rgb[o + 1] = Math.floor(v) % 256; rgb[o + 2] = Math.floor((v % 1) * 256);
    }
    const dir = join(projects, '.terrain-tiles', String(z), String(x));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${y}.png`), encodePng(TILE, TILE, rgb));
    n++;
  }
  return n;
}

/**
 * Picture tiles of the colours `f(lon, lat)` (red, green, blue) at a level over a box [west, south, east, north],
 * kept where the data service looks for them (D138: the tests' service serves only kept tiles; PNG files under
 * the tiles' names, which the browser reads by their content). Returns how many.
 */
export function writePhotoTiles(projects: string, level: number, box: [number, number, number, number], f: (lon: number, lat: number) => [number, number, number]): number {
  const d = photoTileDegrees(level), cols = 2 ** (level + 1);
  const c0 = Math.floor((box[0] + 180) / d), c1 = Math.floor((box[2] + 180) / d), r0 = Math.floor((90 - box[3]) / d), r1 = Math.floor((90 - box[1]) / d);
  let n = 0;
  for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
    const rgb = new Uint8Array(PHOTO_TILE * PHOTO_TILE * 3);
    for (let py = 0; py < PHOTO_TILE; py++) for (let px = 0; px < PHOTO_TILE; px++) {
      const colour = f(c * d - 180 + ((px + 0.5) / PHOTO_TILE) * d, 90 - r * d - ((py + 0.5) / PHOTO_TILE) * d);
      rgb.set(colour, (py * PHOTO_TILE + px) * 3);
    }
    const dir = join(projects, '.photo-tiles', String(level), String(r));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${((c % cols) + cols) % cols}.jpg`), encodePng(PHOTO_TILE, PHOTO_TILE, rgb));
    n++;
  }
  return n;
}

/**
 * A picture of the page for the record. The browser now and then cannot give one at that instant
 * ("Unable to capture screenshot": seen once on a Windows runner, on the very first picture of a
 * run, before anything was drawn): asked again a moment later, up to three times. A page that
 * still gives none fails the step.
 */
export async function capture(page: Page, path: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await page.screenshot({ path });
      return;
    } catch (e) {
      if (attempt >= 3 || !/Unable to capture screenshot/.test(String((e as Error)?.message ?? e))) throw e;
      console.log(`(no picture of the page at the ${attempt === 1 ? 'first' : 'second'} asking; asking again)`);
      await page.waitForTimeout(400 * attempt);
    }
  }
}

export class Harness {
  server: ChildProcess | null = null;
  baseUrl = '';
  browser!: Browser;
  context!: BrowserContext;
  page!: Page;
  results: Array<{ name: string; ok: boolean; ms: number }> = [];
  pageErrors: string[] = [];
  private shotNo = 0;
  readonly projects: string;
  readonly out: string;
  readonly port: number;

  constructor(name: string, port: number) {
    this.projects = join(ROOT, '.tmp', `${name}-projects`);
    this.out = join(ROOT, 'e2e', 'output', name);
    // (Two copies of the software tested at the same time: the second one's ports so much higher.)
    this.port = port + (Number(process.env.MAPMAKER_E2E_PORT_ADD) || 0);
    rmSync(this.projects, { recursive: true, force: true });
    rmSync(this.out, { recursive: true, force: true });
    mkdirSync(this.projects, { recursive: true });
    mkdirSync(this.out, { recursive: true });
  }

  async startServer(): Promise<void> {
    const p = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(ROOT, 'dist', 'server.mjs'), '--port', String(this.port), '--projects', this.projects, ...(process.env.MAPMAKER_TILES_ONLINE ? [] : ['--tile-source', 'none', '--photo-source', 'none'])], { stdio: ['ignore', 'pipe', 'pipe'] });
    this.server = p;
    this.baseUrl = await new Promise<string>((res, rej) => {
      let out = '';
      const timer = setTimeout(() => rej(new Error(`The service did not start:\n${out}`)), 20000);
      p.stdout!.on('data', (d) => { out += d; const m = /running at (http:\/\/\S+)/.exec(out); if (m) { clearTimeout(timer); res(m[1]); } });
      p.stderr!.on('data', (d) => { out += d; });
      p.on('exit', (code) => { clearTimeout(timer); rej(new Error(`The service exited (${code}):\n${out}`)); });
    });
  }

  async stopServer(): Promise<void> {
    const p = this.server;
    this.server = null;
    if (!p || p.exitCode !== null) return;
    await new Promise<void>((res) => { p.once('exit', () => res()); p.kill('SIGTERM'); setTimeout(res, 5000); });
  }

  async open(): Promise<void> {
    await this.startServer();
    this.browser = await chromium.launch({ channel: 'chrome', headless: true });
    // (MAPMAKER_E2E_VIEWPORT=1500x900 tries another window size: no step should depend on exactly
    // where things fall on screen, since fonts differ between systems and with them the map's size.)
    const size = /^(\d+)x(\d+)$/.exec(process.env.MAPMAKER_E2E_VIEWPORT ?? '');
    const viewport = size ? { width: Number(size[1]), height: Number(size[2]) } : { width: 1600, height: 950 };
    this.context = await this.browser.newContext({ viewport, deviceScaleFactor: 1 });
    this.page = this.watch(await this.context.newPage());
    await this.page.goto(this.baseUrl);
    // Everything worked out from what was there before is also worked out afresh, and must be the same (see main.tsx).
    await this.page.waitForFunction(() => !!(window as any).__mapmaker);
    await this.page.evaluate(() => (window as any).__mapmaker.verify());
    // (Every list open at once, each in a group of its own down the left, as the steps written before the lists were
    // panels of their own expect; the panels have steps of their own.)
    await this.page.evaluate(() => (window as any).__mapmaker.allLists());
  }

  watch(p: Page): Page {
    p.on('pageerror', (e) => this.pageErrors.push(`page error: ${e.message}`));
    p.on('console', (m) => { if (m.type() === 'error') this.pageErrors.push(`console: ${m.text()}`); });
    return p;
  }

  private reached = false;
  async step(name: string, fn: () => Promise<void>): Promise<void> {
    // (MAPMAKER_E2E_FROM: start at the first step whose name begins so, for a quick rerun; steps before are skipped, but for the first and those
    // beginning as MAPMAKER_E2E_ALSO says, | between them.)
    const from = process.env.MAPMAKER_E2E_FROM;
    const also = (process.env.MAPMAKER_E2E_ALSO ?? '').split('|').filter(Boolean);
    if (from && !this.reached && this.results.length && !also.some((a) => name.startsWith(a))) { if (!name.startsWith(from)) return; this.reached = true; }
    const t0 = Date.now();
    process.stdout.write(`• ${name} … `);
    try {
      await fn();
      this.results.push({ name, ok: true, ms: Date.now() - t0 });
      console.log(`ok (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    } catch (e) {
      this.results.push({ name, ok: false, ms: Date.now() - t0 });
      console.log('FAILED');
      await this.page?.screenshot({ path: join(this.out, 'FAILED.png') }).catch(() => undefined);
      // (MAPMAKER_E2E_KEEP_GOING: for looking at every step a change breaks in one run; the run still fails.)
      if (process.env.MAPMAKER_E2E_KEEP_GOING) {
        await this.page?.screenshot({ path: join(this.out, `failed-${this.results.length}.png`) }).catch(() => undefined);
        console.log(String((e as Error)?.message ?? e).slice(0, 700));
        const at = String((e as Error)?.stack ?? '').match(/\w+\.e2e\.ts:\d+/g);
        if (at) console.log(`  at ${at.slice(0, 3).join(', ')}`);
        // (So one failure does not fail the steps after it: a window or menu it left open is closed.)
        await this.page?.keyboard.press('Escape').catch(() => undefined);
        await this.page?.evaluate(() => (window as any).__mapmaker?.store?.set({ dialog: null })).catch(() => undefined);
        process.exitCode = 1;
        return;
      }
      throw e;
    }
  }

  /** Opens a page (D234): its studio by the studios bar, and in Presentation the page by its tab. */
  async goto(p: 'map' | 'history' | 'timeline' | 'looks' | 'shots' | 'charts' | 'export'): Promise<void> {
    const studio = p === 'shots' || p === 'export' ? 'present' : p === 'charts' ? 'timeline' : p;
    await this.page.getByTestId(`studio-${studio}`).click();
    // (D10000) The Timeline page's own switch: its events, or the story line.
    if (studio === 'timeline') { const way = this.page.getByTestId(p === 'charts' ? 'timeline-as-line' : 'timeline-as-story'); if (await way.count() && (p === 'charts' || (await this.page.getByTestId('timeline-as-line').getAttribute('aria-pressed')) === 'true')) await way.click(); }
    if (studio === 'present') await this.page.getByTestId(`present-page-${p}`).click();
  }

  /**
   * A control of a quiet map (D495): where the map shows only its picture, its own choices wait behind a faint ☰ in
   * its corner, opened here first when the control is hidden there. The control, to click or fill.
   */
  async quiet(testId: string): Promise<Locator> {
    const it = this.page.getByTestId(testId).first();
    if (await it.isVisible()) return it;
    const menu = this.page.getByTestId('quiet-menu').first();
    if (await menu.count() && !(await this.page.getByTestId('quiet-panel').first().isVisible())) await menu.click();
    return it;
  }

  /**
   * Take a tool in hand from the tool strip (D205): its own button, or, for a tool stacked under another, the
   * stack's button rested on until the others slide out.
   */
  async chooseTool(id: string): Promise<void> {
    const b = this.page.getByTestId(`tool-${id}`);
    if (await b.count() && await b.isVisible()) { await b.click(); return; }
    // (D578, history-67) The stack's corner mark clicked slides the others out (a pointer passing by no longer does).
    await this.page.locator('[data-testid^="tool-stack-more-"]').first().click();
    await b.waitFor();
    await b.click();
  }

  async screenshot(name: string): Promise<void> {
    await this.page.waitForTimeout(150);
    await capture(this.page, join(this.out, `${String(++this.shotNo).padStart(2, '0')}-${name}.png`));
  }

  async finish(error?: unknown): Promise<void> {
    if (error) { console.error(error); process.exitCode = 1; }
    await this.browser?.close().catch(() => undefined);
    await this.stopServer();
    const ok = this.results.filter((r) => r.ok).length;
    console.log(`\n${ok} of ${this.results.length} steps passed${process.exitCode ? ' (stopped at the first failure)' : ''}. Screenshots: ${this.out}`);
    if (this.pageErrors.length) { console.log('Browser errors:\n' + this.pageErrors.join('\n')); process.exitCode = 1; }
  }

  // --- the map
  async centre(): Promise<{ cx: number; cy: number }> {
    const b = (await this.page.getByTestId('map-canvas').boundingBox())!;
    return { cx: b.x + b.width / 2, cy: b.y + b.height / 2 };
  }
  hook<T>(fn: string, ...args: unknown[]): Promise<T> {
    return this.page.evaluate(([f, a]) => (window as any).__mapmaker[f as string](...(a as unknown[])), [fn, args] as const) as Promise<T>;
  }
  async toLL(p: Pt): Promise<LL> { const ll = await this.hook<LL | null>('pageToLonLat', p[0], p[1]); assert.ok(ll, `point ${p} is not on the map`); return ll; }
  async toPage(ll: LL): Promise<Pt> { const p = await this.hook<Pt | null>('lonLatToPage', ll[0], ll[1]); assert.ok(p, `${ll} is not visible`); return p; }
  ownerAt(ll: LL, date: string): Promise<string | null> { return this.hook<string | null>('ownerAt', ll[0], ll[1], date); }
  /** Owner on a named layer of the world being viewed. */
  ownerOnLayer(ll: LL, date: string, layerName: string): Promise<string | null> {
    return this.page.evaluate(([lon, lat, d, ln]) => {
      const m = (window as any).__mapmaker, s = m.store;
      const layer = s.world.all('layer').find((l: any) => l.space_id === s.spaceId && l.name === ln);
      const saved = s.layerId;
      s.layerId = layer.id;
      try { return m.ownerAt(lon, lat, d); } finally { s.layerId = saved; }
    }, [ll[0], ll[1], date, layerName] as const);
  }
  async waitOwner(ll: LL, date: string, owner: string | null): Promise<void> {
    await this.page.waitForFunction(([lon, lat, d, o]) => (window as any).__mapmaker.ownerAt(lon, lat, d) === o, [ll[0], ll[1], date, owner] as const, { timeout: 8000 });
  }
  saved(): Promise<unknown> { return this.page.evaluate(() => (window as any).__mapmaker.store.flush()); }
  async setDate(text: string): Promise<void> {
    const f = this.page.getByTestId('current-date');
    await f.fill(text);
    await f.press('Enter');
    await this.page.waitForTimeout(60);
  }
  async drawLasso(pts: Pt[]): Promise<void> {
    const { page } = this;
    await page.mouse.move(pts[0][0], pts[0][1]);
    await page.mouse.down();
    for (const p of pts.slice(1)) await page.mouse.move(p[0], p[1], { steps: 3 });
    await page.mouse.move(pts[0][0], pts[0][1], { steps: 3 });
    await page.mouse.up();
  }
  /** (D530) A map viewed: by the map chooser at the top, or in Map Studio (which has none) by its row in the Maps list. */
  async chooseMap(name: string, options?: { timeout?: number }): Promise<void> {
    const sel = this.page.getByTestId('map-select');
    if (await sel.isVisible()) { await sel.selectOption({ label: name }, options); return; }
    await this.page.getByTestId(`map-row-${name}`).first().click(options);
  }

  async newCountry(name: string): Promise<void> {
    await this.page.getByTestId('new-country').click();
    await this.page.getByTestId('new-entity-name').fill(name);
    await this.page.getByTestId('new-entity-create').click();
    // (D537: Looks a tab behind Properties; a step before may have left it in front.)
    const props = this.page.getByTestId('dock-tab-properties');
    if (!(await this.page.getByTestId('entity-panel').isVisible()) && await props.count()) await props.first().click();
    await this.page.getByTestId('entity-panel').waitFor();
  }
}

export function blob(cx: number, cy: number, rx: number, ry: number, n = 40): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const wob = 1 + 0.05 * Math.sin(5 * a) + 0.03 * Math.cos(3 * a + 1);
    pts.push([cx + rx * wob * Math.cos(a), cy + ry * wob * Math.sin(a)]);
  }
  return pts;
}

/** A PNG's pixels as red, green, blue and opacity (an RGB one, as posters are written (D909), read as opaque). */
export function decodePNG(buf: Buffer): { width: number; height: number; data: Uint8Array } {
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'not a PNG file');
  let off = 8, width = 0, height = 0, channels = 4;
  const idat: Buffer[] = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off), type = buf.toString('ascii', off + 4, off + 8), body = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); assert.equal(body[8], 8); assert.ok(body[9] === 6 || body[9] === 2, 'expected RGBA or RGB'); channels = body[9] === 6 ? 4 : 3; }
    if (type === 'IDAT') idat.push(body);
    off += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat)), n = channels, stride = width * n, rows = new Uint8Array(height * stride);
  let p = 0;
  for (let y = 0; y < height; y++) {
    const f = raw[p++], row = y * stride, prev = (y - 1) * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= n ? rows[row + x - n] : 0, b = y ? rows[prev + x] : 0, c = y && x >= n ? rows[prev + x - n] : 0;
      let v = raw[p++];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      rows[row + x] = v & 255;
    }
  }
  if (n === 4) return { width, height, data: rows };
  const out = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) { out[i * 4] = rows[i * 3]; out[i * 4 + 1] = rows[i * 3 + 1]; out[i * 4 + 2] = rows[i * 3 + 2]; out[i * 4 + 3] = 255; }
  return { width, height, data: out };
}
export const readPNG = (file: string) => decodePNG(readFileSync(file));
export const pixel = (img: { width: number; data: Uint8Array }, x: number, y: number) => {
  const i = (Math.round(y) * img.width + Math.round(x)) * 4;
  return [img.data[i], img.data[i + 1], img.data[i + 2], img.data[i + 3]];
};
export const hexRGB = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const near = (a: number[], b: number[], tol = 3) => a.every((v, i) => Math.abs(v - b[i]) <= tol);

/** Composite RGBA layers bottom to top with Premiere's Normal blend (straight alpha "over"). */
export function compositeOver(layers: Array<{ data: Uint8Array }>, n: number): Float64Array {
  const out = new Float64Array(n * 4);
  for (const L of layers) {
    const d = L.data;
    for (let i = 0; i < n; i++) {
      const a = d[i * 4 + 3] / 255, ab = out[i * 4 + 3];
      const ao = a + ab * (1 - a);
      for (let c = 0; c < 3; c++) out[i * 4 + c] = ao > 0 ? (d[i * 4 + c] * a + out[i * 4 + c] * ab * (1 - a)) / ao : 0;
      out[i * 4 + 3] = ao;
    }
  }
  return out;
}
