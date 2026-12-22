// The side view's panel (D420), over the top of the map: what stands along the line drawn on the map, from the
// side, in true proportion (or heights drawn taller). A click chooses a building; its top dragged sets its height.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import { flatOf, thingById, shownThing, standsIn, updateThing, niceStep } from '../../domain/flat.ts';
import { sideView, sideItemAt, type SideItem, type SideView } from '../../domain/flat-side.ts';
import { heightStep } from '../../domain/flat-skyline.ts';
import { paletteOf, heightColour } from '../../render-engine/flat-draw.ts';
import { Help } from './Help.tsx';
import { chooseFlat } from '../flat-tool.ts';
import { uiFont } from '../ui-font.ts';

const HEAD = 26, HIGH = 250, LEFT = 52, RIGHT = 26, FOOT = 20, TOP = 12;

export function FlatSideView() {
  const s = useStore();
  const side = s.flatSide && s.flatSide.space === s.spaceId ? s.flatSide : null;
  const f = side ? flatOf(s.world?.get('map_space', s.spaceId)) : null;
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [hover, setHover] = useState<SideItem | null>(null);
  const [pull, setPull] = useState<{ id: string; base: number; height: number; moved: boolean } | null>(null);
  const world = s.world, W = Math.max(300, s.mapSize[0]), H = HIGH - HEAD;
  const year = s.renderer?.flatPainter.year ?? null;
  const revs = world ? `${world.tableRevision('flat_thing')}|${world.tableRevision('flat_chunk')}|${world.tableRevision('flat_kind')}|${world.tableRevision('flat_tile')}|${world.get('map_space', s.spaceId)?.settings.length ?? 0}` : '';
  const view = useMemo<SideView | null>(() => (side && f && world && !side.drawing ? sideView(world, s.spaceId, side.line, side.band, (t) => shownThing(f, t) && standsIn(t, year)) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [side?.line.join(','), side?.band, side?.drawing, revs, year, s.spaceId]);
  const tall = side?.tall ?? 1;
  // Across and up: one scale for both (heights times `tall`), as large as fits.
  const frame = useMemo(() => {
    if (!view) return null;
    const range = Math.max(10, view.high - view.low) * 1.06, k = Math.min((W - LEFT - RIGHT) / Math.max(1, view.length), (H - FOOT - TOP) / (range * tall));
    const x0 = LEFT + (W - LEFT - RIGHT - view.length * k) / 2;
    return { k, x: (d: number) => x0 + d * k, y: (h: number) => H - FOOT - (h - view.low) * k * tall, along: (px: number) => (px - x0) / k, up: (py: number) => view.low + (H - FOOT - py) / (k * tall) };
  }, [view, W, H, tall]);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv || !view || !frame || !f || !world) return;
    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const c = cv.getContext('2d')!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pal = paletteOf(world, f), { x, y } = frame;
    c.fillStyle = pal.paper; c.fillRect(0, 0, W, H);
    // The heights' lines.
    const span = Math.max(10, view.high - view.low), stepH = niceStep(span / 5), stepD = niceStep(view.length / 8);
    c.font = uiFont(11); c.textBaseline = 'middle';
    for (let h = Math.ceil(view.low / stepH) * stepH; h <= view.high + stepH * 0.5; h += stepH) {
      c.strokeStyle = pal.ink; c.globalAlpha = 0.12; c.lineWidth = 1; c.beginPath(); c.moveTo(LEFT - 4, Math.round(y(h)) + 0.5); c.lineTo(W - RIGHT + 4, Math.round(y(h)) + 0.5); c.stroke();
      c.globalAlpha = 0.75; c.fillStyle = pal.ink; c.textAlign = 'right'; c.fillText(`${Math.round(h).toLocaleString('en')} m`, LEFT - 8, y(h));
    }
    c.globalAlpha = 1;
    // The sea, the ground under the line.
    const ground = () => { c.beginPath(); c.moveTo(x(0), y(view.ground[0])); for (let k = 1; k < view.ground.length; k++) c.lineTo(x(Math.min(view.length, k * view.step)), y(view.ground[k])); };
    if (view.sea !== null && view.low < view.sea) { c.fillStyle = pal.water; c.fillRect(x(0), y(view.sea), x(view.length) - x(0), H - FOOT - y(view.sea)); }
    ground(); c.lineTo(x(view.length), H - FOOT); c.lineTo(x(0), H - FOOT); c.closePath();
    c.fillStyle = pal.ink; c.globalAlpha = 0.22; c.fill(); c.globalAlpha = 1;
    // What stands along it, far to near: the farther the paler.
    for (const it of view.items) {
      const pulled = pull && pull.id === it.id ? pull : null;
      const top = pulled ? pulled.base + pulled.height : it.top, xa = x(Math.max(0, it.a)), xb = x(Math.min(view.length, it.b)), ya = y(top), yb = y(it.base);
      const far = Math.max(0, Math.min(1, (it.depth + side!.band) / (2 * side!.band)));
      if (it.kind === 'deck') { c.fillStyle = pal.ink; c.globalAlpha = 0.75 - 0.4 * far; c.fillRect(xa, ya, Math.max(1, xb - xa), Math.max(1.5, yb - ya)); c.globalAlpha = 1; continue; }
      const step = f.heights || pulled ? heightStep(pulled ? pulled.height : it.height) : 0;
      c.fillStyle = it.known || pulled ? (step ? heightColour(pal, step) : pal.building) : pal.paper;
      c.fillRect(xa, ya, Math.max(1, xb - xa), yb - ya);
      if (far > 0.02 && (it.known || pulled)) { c.fillStyle = pal.paper; c.globalAlpha = 0.6 * far; c.fillRect(xa, ya, Math.max(1, xb - xa), yb - ya); c.globalAlpha = 1; }
      c.strokeStyle = pal.buildingEdge; c.lineWidth = hover?.id === it.id || pulled ? 2 : 0.8; c.globalAlpha = 1 - 0.5 * far;
      if (!it.known && !pulled) c.setLineDash([3, 3]);
      c.strokeRect(xa + 0.5, ya + 0.5, Math.max(1, xb - xa - 1), yb - ya - 1);
      c.setLineDash([]); c.globalAlpha = 1;
    }
    ground(); c.strokeStyle = pal.ink; c.lineWidth = 1.2; c.globalAlpha = 0.8; c.stroke(); c.globalAlpha = 1;
    // The distances; the line's ends as on the map.
    c.textBaseline = 'top'; c.textAlign = 'center'; c.fillStyle = pal.ink; c.globalAlpha = 0.75;
    for (let d = stepD; d < view.length - stepD * 0.3; d += stepD) { c.fillRect(Math.round(x(d)), H - FOOT, 1, 4); c.fillText(`${Math.round(d).toLocaleString('en')} m`, x(d), H - FOOT + 5); }
    c.globalAlpha = 1; c.font = uiFont(12, 600);
    c.fillText('A', x(0), H - FOOT + 4); c.fillText('B', x(view.length), H - FOOT + 4);
  }, [view, frame, W, H, f, world, hover, pull, side]);

  if (!side || !f) return null;
  const at = (e: React.PointerEvent): { item: SideItem | null; grip: boolean; up: number } => {
    if (!view || !frame) return { item: null, grip: false, up: 0 };
    const r = canvas.current!.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, slack = 4 / frame.k;
    const up = frame.up(py), item = sideItemAt(view, frame.along(px), up, slack / Math.max(1, tall));
    return { item, grip: !!item && item.kind === 'building' && Math.abs(frame.y(item.top) - py) <= 5, up };
  };
  const set = (patch: Partial<NonNullable<typeof s.flatSide>>) => s.set({ flatSide: { ...side, ...patch } });
  const said = pull ? `${pull.height} m high` : hover ? `${hover.name || (hover.kind === 'deck' ? 'A deck or tunnel' : 'A building')}${hover.kind === 'building' ? (hover.known ? ` · ${hover.height} m high` : ' · no height yet (drawn faint): drag its top') : ''}` : '';
  return (
    <div className="flat-side" style={{ height: HIGH }} data-testid="flat-side">
      <div className="flat-side-head">
        <b>Side view</b>
        <span className="muted" data-testid="flat-side-said">{side.drawing ? 'Let go where the line ends.' : view ? `A to B ${Math.round(view.length).toLocaleString('en')} m · ${view.items.filter((i) => i.kind === 'building').length.toLocaleString('en')} buildings${view.more ? ` (the ${view.more.toLocaleString('en')} farthest left out)` : ''}${said ? ` · ${said}` : ' · drag a building\'s top to set its height'}` : ''}{view && !side.drawing && !said && <> <Help text="Click a building to choose it; drag its top to set its height." /></>}</span>
        <span className="grow" />
        <label className="inline" title="Shows buildings up to this far from the line">Within m <input type="number" min={1} max={5000} step={10} value={side.band} onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= 1) set({ band: Math.min(5000, n) }); }} data-testid="flat-side-band" /></label>
        <label className="inline" title="Heights drawn taller than they are, to read a long line">Heights<select value={tall} onChange={(e) => set({ tall: Number(e.target.value) })} data-testid="flat-side-tall">{[1, 2, 4, 10].map((n) => <option key={n} value={n}>{n === 1 ? 'true' : `× ${n}`}</option>)}</select></label>
        <button className="small" onClick={() => set({ line: [side.line[2], side.line[3], side.line[0], side.line[1]] })} title="Look from the other side of the line" data-testid="flat-side-turn">Other side</button>
        <button className="small" onClick={() => s.set({ flatSide: null })} title="Close the side view" data-testid="flat-side-close">Close</button>
      </div>
      <canvas ref={canvas} style={{ width: W, height: H, cursor: pull ? 'ns-resize' : 'default' }} data-testid="flat-side-canvas"
        onPointerDown={(e) => {
          const hit = at(e);
          if (!hit.item) return;
          const th = world ? thingById(world, hit.item.id) : null;
          if (hit.grip && th && th.props.locked !== true) { (e.target as Element).setPointerCapture(e.pointerId); setPull({ id: hit.item.id, base: hit.item.base, height: hit.item.known ? hit.item.height : Math.round(hit.item.top - hit.item.base), moved: false }); }
          else chooseFlat([hit.item.id]);
        }}
        onPointerMove={(e) => {
          const hit = at(e);
          if (pull) { const h = Math.max(1, Math.min(3000, Math.round(hit.up - pull.base))); if (h !== pull.height || !pull.moved) setPull({ ...pull, height: h, moved: true }); return; }
          if ((hit.item?.id ?? null) !== (hover?.id ?? null)) setHover(hit.item);
          (e.target as HTMLElement).style.cursor = hit.grip ? 'ns-resize' : hit.item ? 'pointer' : 'default';
        }}
        onPointerUp={() => {
          if (!pull) return;
          const p = pull;
          setPull(null);
          if (p.moved) s.execute((w) => updateThing(w, p.id, { props: { height: p.height, sky: undefined } }, `Set the height: ${p.height} m`));
          else chooseFlat([p.id]);
        }}
        onPointerLeave={() => { if (!pull) setHover(null); }}
      />
    </div>
  );
}
