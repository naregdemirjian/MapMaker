// What Plan shows on the map over the map's own picture (D668): the note's words and arrows, the line being drawn, what the
// hand would act on, lit, and the box words or a country's name are written in. The map itself is not drawn again for any
// of it. The mouse is the map's: every hand over these is map-hand.ts's.
import { useLayoutEffect, useReducer, useRef } from 'react';
import { type DrawnLine, type Pt } from '../../domain/plan-line.ts';
import type { View } from '../../render-engine/camera.ts';
import { labelFont } from '../../render-engine/label-style.ts';
import { store } from '../store.ts';
import { mapHere, type Look } from './ground.ts';
import { bowOn, carriedAt, frameNow, inkNow, liveLine, setOver, shut, useHand, wordAt, written, type Lit } from './map-hand.ts';
import { nameOpen } from './names.ts';
import { arrow, INK, stroke, trace, traceOn, UNDER } from './paint.ts';
import type { Picture } from './picture.ts';
import { usePlanPart } from './plan.ts';
import { useSides, writeOn } from './turn.ts';

function live(c: CanvasRenderingContext2D, k: DrawnLine): void {
  const l = liveLine(k);
  if (l.length < 2) return;
  trace(c, l, k.kind === 'ring'); stroke(c, UNDER, 3.4);
  stroke(c, INK, 1.5, k.kind === 'arrow' ? [] : [5, 5]);
}
/** What the hand is on: a border bright along its whole length, a country round its edge. */
function light(c: CanvasRenderingContext2D, pic: Picture, lit: Lit, look: Look | null): void {
  if (lit.kind === 'country' && look?.shown) {
    // (Seen in three dimensions, part of its edge may be out of sight: then only what is seen of it is lit.)
    const edge = look.plan.outline(lit.id);
    traceOn(c, pic, edge);
    if (edge.every((l) => l.every((q) => pic.on(q)))) { c.fillStyle = INK; c.globalAlpha = 0.12; c.fill('evenodd'); c.globalAlpha = 1; }
    stroke(c, INK, 3);
  } else if (lit.kind === 'country' && look && !look.shown) {
    const { view, plan, mask } = look;
    store.renderer.withFaces(c, view, plan.ground.arr, plan.facesOf(lit.id), (path, px) => { c.fillStyle = INK; c.globalAlpha = 0.12; c.fill(path, 'evenodd'); c.globalAlpha = 1; c.strokeStyle = INK; c.lineWidth = 3 * px; c.stroke(path); });
    // (Its parcels reach over the sea; its land does not.)
    if (mask) { c.globalCompositeOperation = 'destination-in'; c.drawImage(mask, 0, 0, mask.width, mask.height); c.globalCompositeOperation = 'source-over'; }
  }
  if (lit.kind === 'border') {
    traceOn(c, pic, lit.lines); stroke(c, UNDER, 5.5); stroke(c, INK, 3);
  }
}

/** `pic`: where places are on the map's box, `w` by `h`; `view`: a flat map's own, on which its names are placed. */
export function PlanOnMap({ pic, view, w, h, clip = null }: { pic: Picture; view?: View; w: number; h: number; clip?: number | null }) {
  const canvas = useRef<HTMLCanvasElement>(null), layer = useRef<HTMLDivElement>(null), ghost = useRef<HTMLDivElement>(null);
  const map = usePlanPart(mapHere), box = useHand((x) => x.box), carried = useHand((x) => x.carried), { on } = useSides();
  const here = on && !!frameNow();
  const [, again] = useReducer((n: number) => n + 1, 0);

  const draw = useRef(() => {});
  draw.current = () => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1, W = Math.round(w * dpr), H = Math.round(h * dpr), { line, lit, look } = inkNow();
    const arrows = here ? map?.arrows ?? [] : [], some = !!(arrows.length || line || lit);
    c.hidden = !some;
    if (some) {
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      const g = c.getContext('2d')!, v = frameNow()?.pic ?? pic;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.lineJoin = g.lineCap = 'round';
      if (lit) light(g, v, lit, look);
      for (const a of arrows) { const bow = bowOn(v, a); if (bow) arrow(g, bow, lit?.kind === 'arrow' && lit.id === a.id); }
      if (line) live(g, line);
    }
    // The words, each at its place (the one being dragged under the hand), and the name on its way.
    for (const el of layer.current?.querySelectorAll<HTMLElement>('[data-word]') ?? []) {
      const word = map?.words.find((x) => x.id === el.dataset.word), p = here && word ? wordAt(word.id, word.at) : null;
      el.style.visibility = p && p[0] > -300 && p[0] < w + 300 && p[1] > -300 && p[1] < h + 300 ? '' : 'hidden';
      if (p) el.style.transform = `translate(${Math.round(p[0])}px, ${Math.round(p[1])}px) translate(-1px, -50%)`;
    }
    const at = carriedAt();
    if (ghost.current && at) ghost.current.style.transform = `translate(${at[0]}px, ${at[1]}px) translate(-50%, -50%)`;
  };
  useLayoutEffect(() => {
    let raf = 0;
    const words = () => [...(layer.current?.querySelectorAll<HTMLElement>('[data-word]') ?? [])];
    setOver({
      soon: () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw.current(); }); },
      // (The box stands where the map just drawn has room for the name.)
      now: () => { draw.current(); again(); },
      wordAt: (p) => {
        const o = layer.current?.getBoundingClientRect(), x = p[0] + (o?.left ?? 0), y = p[1] + (o?.top ?? 0);
        return words().reverse().find((el) => { const r = el.getBoundingClientRect(); return el.style.visibility !== 'hidden' && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; })?.dataset.word ?? null;
      },
    });
    return () => { cancelAnimationFrame(raf); setOver(null); };
  }, []);
  useLayoutEffect(() => { draw.current(); });

  return (
    <div className="plan-over plan-only" ref={layer} style={clip === null ? undefined : { clipPath: `inset(0 calc(100% - ${clip}px) 0 0)` }}>
      <canvas ref={canvas} hidden />
      {here && map?.words.map((x) => (box?.kind === 'word' && box.id === x.id ? null : <div key={x.id} className="plan-word" data-word={x.id} data-testid="plan-word">{x.text}</div>))}
      {here && box && <WriteBox key={box.key} pic={pic} view={view} />}
      {carried && <div className="plan-carried" ref={ghost} data-testid="plan-carried" style={{ font: labelFont(carried.style, carried.size), color: carried.style.color, WebkitTextStroke: `${Math.max(1, carried.size * carried.style.haloWidth)}px ${carried.style.haloColor}`, letterSpacing: carried.style.letterSpacing * carried.size }}>
        {carried.lines.map((t, i) => <div key={i}>{t}</div>)}</div>}
    </div>
  );
}

/** Words being written on the map, or the name of a country where it will stand. Enter, or going elsewhere: done. Escape: as it was. */
function WriteBox({ pic, view }: { pic: Picture; view?: View }) {
  const b = useHand((x) => x.box)!, area = useRef<HTMLTextAreaElement>(null), name = b.kind === 'name';
  useLayoutEffect(() => { const el = area.current!; el.focus({ preventScroll: true }); el.select(); }, []);
  const label = name && view ? nameOpen(view) : null, p: Pt | null = label ? [label.x, label.y] : pic.on(b.at);
  const st = label?.style, power = view?.camera.projection === 'starPlane';
  // (A star map's typeface is a list of them.)
  const font = st ? { fontFamily: /[",]/.test(st.font) ? st.font : `"${st.font}", sans-serif`, fontWeight: st.weight, fontStyle: st.italic ? 'italic' : undefined, letterSpacing: `${st.letterSpacing}em`, textTransform: st.uppercase ? ('uppercase' as const) : undefined, fontSize: Math.max(13, Math.min(48, label!.size)) } : undefined;
  return (
    <textarea ref={area} rows={1} spellCheck={false} className={`plan-write${name ? ' name' : ''}`} defaultValue={b.text} aria-label={name ? `Name of the ${power ? 'power' : 'country'}` : 'Words on the map'} placeholder={name ? 'Name' : ''} data-testid={name ? 'plan-naming' : 'plan-writing'}
      style={{ ...font, visibility: p ? undefined : 'hidden', transform: p ? `translate(${Math.round(p[0])}px, ${Math.round(p[1])}px) translate(${name ? '-50%' : '-1px'}, -50%)` : undefined }}
      onChange={(e) => written(e.target.value)}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && (name || !e.shiftKey)) { e.preventDefault(); shut(); writeOn(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(false); writeOn(); }
      }}
      onBlur={(e) => { if (document.activeElement !== e.target) shut(); }}
      onWheel={(e) => document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.tagName === 'CANVAS')?.dispatchEvent(new WheelEvent('wheel', e.nativeEvent))} />
  );
}
