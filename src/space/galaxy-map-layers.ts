// The layers of a galaxy its 2D map is drawn from (D3041): how much old light, young light, dust and glowing gas lies in each
// cell of a square laid over it, seen straight from above. The designs (galaxy-map-designs.ts) know nothing of where they come
// from: this file is the one door.

/** What a layer's byte stands for: v = (e^(byte/255 · ln(1 + k·most)) - 1) / k. Old and young light: Suns a square parsec; dust, glow: the columns of the made galaxy (galaxy6-making.ts). */
export const LAYERS = { old: { k: 1, most: 6000 }, young: { k: 1, most: 2000 }, dust: { k: 4, most: 60 }, glow: { k: 400, most: 1 } } as const;
export type LayerName = keyof typeof LAYERS;
export const LAYER_NAMES = ['old', 'young', 'dust', 'glow'] as const;

/** A galaxy's layers: `n` by `n` cells of four bytes (old, young, dust, glow), the upper row first, reaching `half` light-years to each side of its middle; what is much of each in this galaxy (`norm`), by which a design measures it; its radius (light-years); which layers show as a thing of their own in it (`has`: a middle of old stars, dust), for a sheet's key; (D3068) how its arms wind (`winds`: galaxy-map-facts.ts `windsOf`; none: not told). */
export interface MapLayers { key: string; n: number; half: number; cells: Uint8Array; norm: readonly [number, number, number, number]; radius: number; has: readonly LayerName[]; winds?: number }

/** A layer's byte for a value, and the value for a byte. */
export const toByte = (l: LayerName, v: number): number => { const { k, most } = LAYERS[l]; return Math.max(0, Math.min(255, Math.round((255 * Math.log1p(Math.max(v, 0) * k)) / Math.log1p(most * k)))); };
export const ofByte = (l: LayerName, b: number): number => { const { k, most } = LAYERS[l]; return Math.expm1((b / 255) * Math.log1p(most * k)) / k; };

/** Which share of a galaxy's cells hold less of a layer than what counts as much of it; and the least that ever does, as a share of its old light (young light), or by itself: a galaxy without dust does not have its faintest wisps blown up. */
const MUCH = { old: 0.75, young: 0.9, dust: 0.9, glow: 0.985 } as const;
const LEAST = { old: 0.5, dust: 0.3, glow: 0.008 } as const;
/** What is much of each layer in this galaxy, of the cells within its radius; and which show as a thing of their own: a middle where the old light is some four times much, dust where there is much, over more than a speck. */
export function measured(cells: Uint8Array, n: number, half: number, radius: number): Pick<MapLayers, 'norm' | 'has'> {
  const count = [0, 1, 2, 3].map(() => new Uint32Array(256)), step = Math.max(1, Math.floor(n / 512)); let all = 0;
  for (let j = 0; j < n; j += step) for (let i = 0; i < n; i += step) {
    const x = ((i + 0.5) / n - 0.5) * 2 * half, y = (0.5 - (j + 0.5) / n) * 2 * half; if (x * x + y * y > radius * radius) continue;
    all++; for (let c = 0; c < 4; c++) count[c][cells[(j * n + i) * 4 + c]]++;
  }
  const at = (c: number, share: number): number => { let s = 0; for (let b = 0; b < 256; b++) if ((s += count[c][b]) >= share * all) return ofByte(LAYER_NAMES[c], b); return 0; };
  const over = (c: number, v: number): number => { let s = 0; for (let b = 0; b < 256; b++) if (ofByte(LAYER_NAMES[c], b) > v) s += count[c][b]; return s / Math.max(1, all); };
  const old = Math.max(at(0, MUCH.old), LEAST.old), dust = Math.max(at(2, MUCH.dust), LEAST.dust);
  return { norm: [old, Math.max(at(1, MUCH.young), 0.12 * old), dust, Math.max(at(3, MUCH.glow), LEAST.glow)], has: [...(over(0, 3.9 * old) > 0.0004 ? ['old' as const] : []), ...(over(2, dust) > 0.004 ? ['dust' as const] : [])] };
}

/** (A worker's part) Layers read out of the pictures they are shipped as: one for each, in grey. */
export async function layersRead(files: readonly string[], n: number): Promise<Uint8Array> {
  const out = new Uint8Array(n * n * 4), c = new OffscreenCanvas(n, n), ctx = c.getContext('2d', { willReadFrequently: true })!; ctx.imageSmoothingQuality = 'high';
  for (let k = 0; k < files.length; k++) {
    const r = await fetch(files[k]); if (!r.ok) throw new Error(`${files[k]}: ${r.status}`);
    const pic = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); ctx.drawImage(pic, 0, 0, n, n); pic.close();
    for (let y = 0; y < n; y += 256) { const px = ctx.getImageData(0, y, n, Math.min(256, n - y)).data; for (let i = 0, o = y * n * 4 + k; i < px.length; i += 4, o += 4) out[o] = px[i]; }
  }
  return out;
}
