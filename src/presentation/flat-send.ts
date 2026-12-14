// Send to… (D380 step 3, D384): a flat map for other software, by the same layer groups and names everywhere.
// Photoshop (and Affinity Photo, Krita): a layered picture, PSD, a folder for each group and a layer for each layer.
// Illustrator and Inkscape (and Affinity Designer): a layered drawing, SVG, with real shapes and text, the ground as
// pictures; and a small script that makes Illustrator's layers of its groups. After Effects: a see-through picture for
// each layer and a script that builds the composition. A where-file beside each says which metres each pixel shows,
// so that what comes back lands in place. Every layer is drawn by the map's own painter, one at a time.
import { writePsd, type Psd, type Layer as PsdLayer } from 'ag-psd';
import type { World } from '../world-model/world.ts';
import type { Engine } from '../temporal-engine/engine.ts';
import type { Instant } from '../core-time/index.ts';
import { flatOf, thingsOf, radiusOf, groupName, unitOf, sheetBox, lonLatOfPlan, type FlatGroup, type FlatSettings } from '../domain/flat.ts';
import { FlatPainter, FLAT_PASSES, type FlatOnly } from '../render-engine/flat-draw.ts';
import { packedCounts } from '../domain/flat-chunks.ts';
import { preloadImages, prepareVideos } from '../render-engine/assets.ts';
import { MapRenderer, EXPORT_QUALITY, type PassName } from '../render-engine/map-renderer.ts';
import { makeView, FLAT_EXTENT_DEG, type Camera, type View } from '../render-engine/camera.ts';
import { renderFrame, type ExportPassDef } from './export-driver.ts';
import { defaultShot } from './sequence.ts';
import { SvgPen, withSvgPaths, esc } from '../export/svg-pen.ts';

export type SendTarget = 'photoshop' | 'drawing' | 'aftereffects';
export const SEND_TARGETS: Array<{ id: SendTarget; name: string; apps: string; what: string; open: string }> = [
  { id: 'photoshop', name: 'Photoshop', apps: 'Photoshop, Affinity Photo, Krita, GIMP', what: 'A layered picture (PSD): a folder for each group, a layer for each layer; hill shading on Multiply.', open: 'Open the .psd file.' },
  { id: 'drawing', name: 'Illustrator or Inkscape', apps: 'Illustrator, Inkscape, Affinity Designer', what: 'A layered drawing (SVG): roads, buildings, names and lines as shapes and text you can edit; the ground as pictures.', open: 'Inkscape: open the .svg file. Illustrator: open the .svg file, then File → Scripts → Other Script… → make-layers.jsx (it makes the layers).' },
  { id: 'aftereffects', name: 'After Effects', apps: 'After Effects', what: 'A see-through picture (PNG) for each layer and a script that builds the composition from them, in order, blends set.', open: 'In After Effects: File → Scripts → Run Script File… → build-composition.jsx.' },
];
/** Sizes offered, pixels along the longer side. */
export const SEND_SIZES = [2000, 4000, 8000] as const;

/** A layer as it is sent: its group's name and its own, how it blends, whether it is hidden, what is drawn on it. */
export interface SendLayer { group: string; name: string; blend: 'normal' | 'multiply'; hidden: boolean; only: FlatOnly; picture: boolean }

/**
 * The layers of a flat map, bottom first, in groups as the Layers panel has them: the ground's parts, then each group's
 * own layers (those with something on them), the districts and owners between the pictures and the roads (as the
 * map draws them), the names along roads and rivers with the names, and the sheet or the map's edge on top.
 */
export function sendLayers(world: World, spaceId: string): SendLayer[] {
  const f = flatOf(world.get('map_space', spaceId));
  if (!f) return [];
  const things = thingsOf(world, spaceId);
  const out: SendLayer[] = [];
  const g = f.ground;
  const ground = groupName('ground');
  out.push({ group: ground, name: 'Paper', blend: 'normal', hidden: false, only: { part: 'paper' }, picture: false });
  if (g) {
    out.push({ group: ground, name: 'Colours by height', blend: 'normal', hidden: false, only: { part: 'colours' }, picture: true });
    out.push({ group: ground, name: 'Hill shading', blend: 'multiply', hidden: !g.shading, only: { part: 'shading' }, picture: true });
    out.push({ group: ground, name: 'Contours', blend: 'normal', hidden: !g.contours, only: { part: 'contours' }, picture: false });
    out.push({ group: ground, name: 'Heights', blend: 'normal', hidden: !g.contours && !g.spots, only: { part: 'heights' }, picture: false });
  }
  // (The layers with something on them: the things kept singly, and a city's kept by the square kilometre, D391.)
  const packed = packedCounts(world, spaceId);
  const used = new Set([...things.map((t) => t.layer), ...Object.keys(packed.layers)]);
  const groupLayers = (grp: FlatGroup) => {
    // (The panel lists a group's layers top first; here they go bottom first.)
    for (const l of [...f.layers.filter((x) => x.group === grp)].reverse()) if (used.has(l.id)) out.push({ group: groupName(grp), name: l.name, blend: 'normal', hidden: !!l.hidden, only: { layer: l.id }, picture: grp === 'pictures' });
  };
  groupLayers('water');
  groupLayers('land');
  groupLayers('pictures');
  out.push({ group: 'Districts and owners', name: 'Districts and owners', blend: 'normal', hidden: false, only: { part: 'districts' }, picture: true });
  groupLayers('roads');
  groupLayers('buildings');
  groupLayers('symbols');
  groupLayers('names');
  if (things.some((t) => (t.kind === 'road' || t.kind === 'river') && t.name)) out.push({ group: groupName('names'), name: 'Along roads and rivers', blend: 'normal', hidden: false, only: { part: 'along' }, picture: false });
  if (f.sheet.on) out.push({ group: groupName('sheet'), name: 'Sheet', blend: 'normal', hidden: false, only: { part: 'sheet' }, picture: false });
  else if (f.look !== 'plain') out.push({ group: groupName('sheet'), name: 'Map edge', blend: 'normal', hidden: false, only: { part: 'sheet' }, picture: false });
  return out;
}

type Sized = Pick<FlatSettings, 'width' | 'height'> & Partial<Pick<FlatSettings, 'look' | 'sheet'>>;
const boxOf = (f: Sized) => sheetBox(f as Pick<FlatSettings, 'width' | 'height' | 'look' | 'sheet'>);

/** The picture's size for `across` pixels along its longer side: the map, with its sheet when that is on (D386). */
export function sendSize(f: Sized, across: number): [number, number] {
  const b = boxOf(f), bw = b[2] - b[0], bh = b[3] - b[1], k = across / Math.max(bw, bh);
  return [Math.max(16, Math.round(bw * k)), Math.max(16, Math.round(bh * k))];
}

/** A camera that shows the whole map (and its sheet) edge to edge in a picture `w` pixels wide. */
export function sendCamera(f: Sized, radiusM: number, w: number): Camera {
  const base = (w * 0.96) / (2 * Math.tan((FLAT_EXTENT_DEG * Math.PI) / 180)), b = boxOf(f);
  const [lon, lat] = lonLatOfPlan((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, radiusM);
  return { lon, lat, rotation: 0, projection: 'flat', zoom: Math.log2((w * radiusM) / (b[2] - b[0]) / base) };
}

/** The where-file: which plan metres each pixel shows, and what was sent (JSON). */
export function whereFile(world: World, spaceId: string, w: number, h: number, layers: Array<Pick<SendLayer, 'group' | 'name' | 'blend' | 'hidden'> & { file?: string }>, target: SendTarget, made = new Date()): string {
  const sp = world.get('map_space', spaceId)!, f = flatOf(sp)!, u = unitOf(f), b = sheetBox(f);
  const mpp = (b[2] - b[0]) / w;
  return JSON.stringify({
    made_with: 'Map Maker',
    map: sp.name,
    made: made.toISOString(),
    for: SEND_TARGETS.find((t) => t.id === target)!.name,
    map_size_m: [f.width, f.height],
    unit: { name: u.name, metres: u.metres },
    pixels: [w, h],
    metres_per_pixel: mpp,
    how: 'Plan metres are east (x) and north (y) of the map\'s middle. A pixel\'s middle at column c, row r (from the top left, from 0) is at x = top_left_corner_m[0] + (c + 0.5) * metres_per_pixel, y = top_left_corner_m[1] - (r + 0.5) * metres_per_pixel.' + (f.sheet.on ? ' The picture shows the sheet round the map too.' : ''),
    top_left_corner_m: [b[0], b[3]],
    layers: layers.map((l) => ({ group: l.group, name: l.name, blend: l.blend, hidden: l.hidden, ...(l.file ? { file: l.file } : {}) })),
  }, null, 2) + '\n';
}

// ------------------------------------------------------------------------------------------------ drawing a layer

export interface SendJob { world: World; engine: Engine; spaceId: string; time: Instant; width: number; height: number }

/** Draws one layer on `c` (a canvas context or an SVG pen): by the map's painter, or the districts by the renderer. */
export function drawSendLayer(c: CanvasRenderingContext2D, l: SendLayer, job: SendJob): void {
  const sp = job.world.get('map_space', job.spaceId)!, f = flatOf(sp)!;
  const camera = sendCamera(f, radiusOf(sp), job.width);
  if (l.only.part === 'districts') {
    const shot = defaultShot(job.spaceId, camera, job.time, job.time, 24, 0);
    shot.width = job.width; shot.height = job.height; shot.overlays = [];
    const def: ExportPassDef = { name: 'districts', label: 'Districts and owners', blend: 'Normal', passes: ['fills', 'borders', 'features', 'cities', 'labels', 'characters'] as PassName[], overlays: false, background: false };
    const renderer = new MapRenderer();
    renderer.quality = { ...EXPORT_QUALITY };
    renderFrame(c, renderer, job.world, job.engine, shot, 0, def, job.width, job.height);
    return;
  }
  const view: View = makeView(camera, job.width, job.height);
  const p = new FlatPainter();
  p.only = l.only;
  p.mediaChannel = 'export';
  const passes = new Set<string>(FLAT_PASSES);
  p.under(c, view, job.world, job.spaceId, passes, false);
  p.overShapes(c, view, job.world, job.spaceId, passes);
  p.overTop(c, view, job.world, job.spaceId, passes, 0);
}

/** The smallest box holding every pixel that is not fully see-through ([left, top, right, bottom]), or null. */
export function opaqueBox(d: Uint8ClampedArray, w: number, h: number): [number, number, number, number] | null {
  let l = w, t = h, r = -1, b = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    let first = -1;
    for (let x = 0; x < w; x++) if (d[row + x * 4 + 3]) { first = x; break; }
    if (first < 0) continue;
    let last = first;
    for (let x = w - 1; x > first; x--) if (d[row + x * 4 + 3]) { last = x; break; }
    if (first < l) l = first;
    if (last > r) r = last;
    if (y < t) t = y;
    b = y;
  }
  return r < 0 ? null : [l, t, r + 1, b + 1];
}

/** A layer drawn as pixels (straight, not premultiplied, RGBA). */
function layerPixels(l: SendLayer, job: SendJob): { data: Uint8ClampedArray; canvas: OffscreenCanvas } {
  const cv = new OffscreenCanvas(job.width, job.height);
  const c = cv.getContext('2d')! as unknown as CanvasRenderingContext2D;
  drawSendLayer(c, l, job);
  return { data: c.getImageData(0, 0, job.width, job.height).data, canvas: cv };
}

async function pngOf(cv: OffscreenCanvas): Promise<Uint8Array> {
  return new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer());
}

/** A file to write, its path within the export's folder. */
export interface SendFile { name: string; bytes: Uint8Array }

const fileSafe = (s: string) => s.replace(/[^\w\- ]+/g, ' ').replace(/\s+/g, ' ').trim() || 'map';

// ------------------------------------------------------------------------------------------------ Photoshop

/**
 * The PSD of the layers (bottom first): a folder for each group, open; each layer trimmed to what is on it; the
 * picture as a whole (layers blended as their blends say) for programs that show the file without its layers.
 */
export function psdOf(width: number, height: number, layers: Array<{ group: string; name: string; blend: 'normal' | 'multiply'; hidden: boolean; data: Uint8ClampedArray | null }>, composite: Uint8ClampedArray): Uint8Array {
  const groups: PsdLayer[] = [];
  for (const l of layers) {
    let g = groups[groups.length - 1];
    if (!g || g.name !== l.group) { g = { name: l.group, opened: true, children: [] }; groups.push(g); }
    const box = l.data ? opaqueBox(l.data, width, height) : null;
    if (!box || !l.data) continue;
    const [x0, y0, x1, y1] = box, w = x1 - x0, h = y1 - y0;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) data.set(l.data.subarray(((y0 + y) * width + x0) * 4, ((y0 + y) * width + x1) * 4), y * w * 4);
    g.children!.push({ name: l.name, blendMode: l.blend, hidden: l.hidden, top: y0, left: x0, bottom: y1, right: x1, imageData: { width: w, height: h, data } });
  }
  const psd: Psd = { width, height, children: groups.filter((g) => g.children!.length), imageData: { width, height, data: composite } };
  const big = Math.max(width, height) > 30000;
  return new Uint8Array(writePsd(psd, { noBackground: true, psb: big }));
}

// ------------------------------------------------------------------------------------------------ drawings

/** An id drawing programs keep as the group's name (Illustrator reads ids; spaces as underscores). */
const svgId = (s: string, used: Set<string>) => { const base = s.replace(/[^\w\-]+/g, '_').replace(/^(\d)/, '_$1') || 'layer'; let id = base; for (let n = 2; used.has(id); n++) id = `${base}_${n}`; used.add(id); return id; };

/** A layered SVG: groups as layers and their layers as sublayers (Inkscape), shapes and text, pictures embedded. */
export function svgOf(width: number, height: number, title: string, layers: Array<{ group: string; name: string; blend: 'normal' | 'multiply'; hidden: boolean; body: string; defs: string }>): string {
  const used = new Set<string>(), groups: Array<{ name: string; parts: string[] }> = [];
  for (const l of layers) {
    if (!l.body.trim()) continue;
    let g = groups[groups.length - 1];
    if (!g || g.name !== l.group) { g = { name: l.group, parts: [] }; groups.push(g); }
    const style = [l.hidden ? 'display:none' : '', l.blend === 'multiply' ? 'mix-blend-mode:multiply' : ''].filter(Boolean).join(';');
    g.parts.push(`<g id="${svgId(l.name, used)}" inkscape:groupmode="layer" inkscape:label="${esc(l.name)}"${style ? ` style="${style}"` : ''}>\n${l.body}\n</g>`);
  }
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" version="1.1" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<title>${esc(title)}</title>`,
    `<desc>${esc(`"${title}", made with Map Maker. Each group is a layer and each of its layers a sublayer (in Illustrator, run make-layers.jsx).`)}</desc>`,
    `<defs>\n${layers.map((l) => l.defs).filter(Boolean).join('\n')}\n</defs>`,
    ...groups.map((g) => `<g id="${svgId(g.name, used)}" inkscape:groupmode="layer" inkscape:label="${esc(g.name)}">\n${g.parts.join('\n')}\n</g>`),
    '</svg>',
  ].join('\n') + '\n';
}

/** Illustrator's script: it opens an SVG's groups as groups in one layer; this makes them layers and sublayers again. */
export const ILLUSTRATOR_SCRIPT = `// Map Maker: makes Illustrator layers of the groups of a map opened from its SVG.
// (Illustrator opens an SVG's groups inside one layer.) Run it with File > Scripts > Other Script...
(function () {
  if (!app.documents.length) { alert('Open the map\\'s SVG file first, then run this script.'); return; }
  var doc = app.activeDocument;
  var nameOf = function (s) {
    return String(s).replace(/_x([0-9A-Fa-f]{2})_/g, function (m, h) { return String.fromCharCode(parseInt(h, 16)); }).replace(/_\\d+$/, '').replace(/_/g, ' ');
  };
  // Each group in the container becomes a layer in it, the lowest first, so the order stays as it was.
  function lift(groups, into) {
    var list = [];
    for (var i = 0; i < groups.length; i++) list.push(groups[i]);
    for (var j = list.length - 1; j >= 0; j--) {
      var g = list[j];
      var layer = into.layers.add();
      layer.name = nameOf(g.name);
      if (g.hidden) layer.visible = false;
      var inner = [];
      for (var k = 0; k < g.pageItems.length; k++) inner.push(g.pageItems[k]);
      var subGroups = [];
      for (var q = 0; q < inner.length; q++) if (inner[q].typename === 'GroupItem' && inner[q].name) subGroups.push(inner[q]);
      if (subGroups.length && subGroups.length === inner.length && into === doc) lift(subGroups, layer);
      else for (var r = inner.length - 1; r >= 0; r--) inner[r].move(layer, ElementPlacement.PLACEATBEGINNING);
      if (g.pageItems.length === 0) g.remove();
    }
  }
  var top = doc.layers[0], groups = [];
  for (var i = 0; i < top.groupItems.length; i++) if (top.groupItems[i].parent === top) groups.push(top.groupItems[i]);
  lift(groups, doc);
  if (top.pageItems.length === 0) top.remove();
  alert('Map Maker: ' + doc.layers.length + ' layers made.');
})();
`;

// ------------------------------------------------------------------------------------------------ After Effects

/** After Effects' script: imports the layers' pictures beside it and builds a composition of them, in order. */
export function afterEffectsScript(title: string, width: number, height: number, layers: Array<{ group: string; name: string; blend: 'normal' | 'multiply'; hidden: boolean; file: string }>): string {
  const list = layers.map((l) => `  { file: ${JSON.stringify(l.file)}, name: ${JSON.stringify(`${l.group}: ${l.name}`)}, multiply: ${l.blend === 'multiply'}, hidden: ${l.hidden} }`).join(',\n');
  return `// Map Maker: builds a composition of the map "${title.replace(/[\r\n]/g, ' ')}" from the pictures beside this script.
// Run it with File > Scripts > Run Script File...
(function () {
  var here = File($.fileName).parent;
  var layers = [
${list}
  ];
  app.beginUndoGroup('Map Maker: ${title.replace(/['\\\r\n]/g, ' ')}');
  var folder = app.project.items.addFolder(${JSON.stringify(title)});
  var comp = app.project.items.addComp(${JSON.stringify(title)}, ${width}, ${height}, 1, 10, 25);
  comp.parentFolder = folder;
  for (var i = 0; i < layers.length; i++) {
    var f = new File(here.fsName + '/' + layers[i].file);
    if (!f.exists) continue;
    var item = app.project.importFile(new ImportOptions(f));
    item.parentFolder = folder;
    var layer = comp.layers.add(item);
    layer.name = layers[i].name;
    if (layers[i].multiply) layer.blendingMode = BlendingMode.MULTIPLY;
    if (layers[i].hidden) layer.enabled = false;
  }
  comp.openInViewer();
  app.endUndoGroup();
})();
`;
}

// ------------------------------------------------------------------------------------------------ the whole send

/**
 * The files of a send: drawn layer by layer (`progress` told after each), then packed for the target. Names of
 * files are the map's name; After Effects' pictures go in a folder of their own.
 */
export async function sendFiles(job: SendJob, target: SendTarget, progress: (done: number, of: number) => void = () => undefined): Promise<SendFile[]> {
  const sp = job.world.get('map_space', job.spaceId)!;
  const name = fileSafe(sp.name), layers = sendLayers(job.world, job.spaceId), W = job.width, H = job.height;
  const files: SendFile[] = [];
  const tell = (i: number) => { progress(i, layers.length); return new Promise((r) => setTimeout(r, 0)); };
  // (Every picture loaded first, so none goes out as an empty frame; D386.)
  const media = thingsOf(job.world, job.spaceId).filter((t) => (t.kind === 'picture' || t.kind === 'symbol') && t.props.file).map((t) => String(t.props.file));
  await preloadImages(media.filter((f) => !/\.(mp4|webm|mov)$/i.test(f)));
  await prepareVideos(media.filter((f) => /\.(mp4|webm|mov)$/i.test(f)).map((file) => ({ file, play: { play: 'loop' as const } })), 0);
  if (target === 'photoshop') {
    const comp = new OffscreenCanvas(W, H), cc = comp.getContext('2d')!;
    const drawn: Parameters<typeof psdOf>[2] = [];
    for (let i = 0; i < layers.length; i++) {
      const l = layers[i], { data, canvas } = layerPixels(l, job);
      if (!l.hidden) { cc.globalCompositeOperation = l.blend === 'multiply' ? 'multiply' : 'source-over'; cc.drawImage(canvas, 0, 0); }
      drawn.push({ group: l.group, name: l.name, blend: l.blend, hidden: l.hidden, data });
      await tell(i + 1);
    }
    files.push({ name: `${name}.psd`, bytes: psdOf(W, H, drawn, cc.getImageData(0, 0, W, H).data) });
    files.push({ name: `${name}.where.json`, bytes: new TextEncoder().encode(whereFile(job.world, job.spaceId, W, H, layers.filter((l, i) => drawn[i].data && opaqueBox(drawn[i].data!, W, H)), target)) });
  } else if (target === 'drawing') {
    const out: Parameters<typeof svgOf>[3] = [];
    for (let i = 0; i < layers.length; i++) {
      const l = layers[i];
      if (l.picture) {
        // The ground's colours and shading, pictures and the districts: a picture, trimmed to what is on it.
        const { data, canvas } = layerPixels(l, job), box = opaqueBox(data, W, H);
        if (box) {
          const [x0, y0, x1, y1] = box, part = new OffscreenCanvas(x1 - x0, y1 - y0);
          part.getContext('2d')!.drawImage(canvas, -x0, -y0);
          const png = await pngOf(part);
          out.push({ ...l, defs: '', body: `<image x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" preserveAspectRatio="none" xlink:href="data:image/png;base64,${base64(png)}"/>` });
        }
      } else {
        const pen = new SvgPen(W, H, `l${i}`);
        withSvgPaths(() => drawSendLayer(pen.asContext(), l, job));
        out.push({ ...l, defs: pen.defs(), body: pen.body() });
      }
      await tell(i + 1);
    }
    files.push({ name: `${name}.svg`, bytes: new TextEncoder().encode(svgOf(W, H, sp.name, out)) });
    files.push({ name: 'make-layers.jsx', bytes: new TextEncoder().encode(ILLUSTRATOR_SCRIPT) });
    files.push({ name: `${name}.where.json`, bytes: new TextEncoder().encode(whereFile(job.world, job.spaceId, W, H, out.filter((l) => l.body.trim()), target)) });
  } else {
    const written: Array<SendLayer & { file: string }> = [];
    for (let i = 0; i < layers.length; i++) {
      const l = layers[i], { data, canvas } = layerPixels(l, job);
      if (opaqueBox(data, W, H)) {
        const file = `layers/${String(written.length + 1).padStart(2, '0')} ${fileSafe(l.group)} - ${fileSafe(l.name)}.png`;
        files.push({ name: file, bytes: await pngOf(canvas) });
        written.push({ ...l, file });
      }
      await tell(i + 1);
    }
    files.push({ name: 'build-composition.jsx', bytes: new TextEncoder().encode(afterEffectsScript(sp.name, W, H, written)) });
    files.push({ name: `${name}.where.json`, bytes: new TextEncoder().encode(whereFile(job.world, job.spaceId, W, H, written, target)) });
  }
  return files;
}

function base64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}
