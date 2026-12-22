// A drawing by hand in the Looks panel (S8, D251), as drawn: its name, "Drawing · part of" its country, and its
// fundamentals: its line (width and colour), its fill, its opacity and blend; shown or hidden, moved over or under the
// country's other drawings, taken away. And the options of the Looks studio's tools to draw with, in the options bar:
// the shape to draw, and the line and fill of the drawing being drawn into (of a new one, before there is one).
import { Help } from '../components/Help.tsx';
import { useStore, store } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { BLEND_MODES, BLEND_NAMES, EFFECTS, EFFECT_DEFAULTS, type BlendMode, type Effect } from '../../render-engine/country-look.ts';
import { PropGroup } from '../shell/Group.tsx';
import { NumberField } from '../inputs.tsx';
import { LABEL_FONTS } from '../../render-engine/label-style.ts';
import { makeView, lonLatToScreen, screenToLonLat } from '../../render-engine/camera.ts';
import { territoryPolygons } from '../../domain/data-export.ts';
import { boxOf, middleOf } from '../stage.ts';
import { toPattern, toLand, DRAWING_EFFECTS, type Drawing, type DrawStroke, type TextShape, type Pt } from '../../domain/drawings.ts';
import { Icon } from '../components/Icon.tsx';

/** The drawing designed: of the country chosen, the one chosen in its parts (null: none, or no longer there). */
export function drawingNow(s = store): { owner: string; drawing: Drawing } | null {
  const sel = s.selection, w = s.lookWorld ?? s.world;
  // (D567, looks-93: a layer's drawings too, over the whole map.)
  if (!w || (sel?.kind !== 'entity' && sel?.kind !== 'layer') || !s.drawingId) return null;
  const d = cmd.drawingsOfOwner(w, sel.id).find((x) => x.id === s.drawingId);
  return d ? { owner: sel.id, drawing: d } : null;
}

/** (D567) Where the design tools draw now: the country chosen (cut by its borders) or the layer chosen (over the whole map). */
export function drawTarget(s = store): { id: string; name: string; layer: boolean } | null {
  const sel = s.selection, w = s.lookWorld ?? s.world;
  if (!w) return null;
  if (sel?.kind === 'layer') { const l = w.get('layer', sel.id); return l ? { id: l.id, name: l.name, layer: true } : null; }
  const e = sel?.kind === 'entity' ? w.get('entity', sel.id) : null;
  return e && (e.type_id === 'polity' || e.type_id === 'faction') ? { id: e.id, name: e.name, layer: false } : null;
}

/**
 * A drawing made a pattern that follows the country, or laid on the land again (D254), from the map as seen: a pattern's
 * tile holds the drawing as it looks now; laid on the land, one tile goes to the middle of the country as seen.
 */
export function setDrawingMode(owner: string, d: Drawing, mode: 'land' | 'pattern') {
  const s = store, w = s.world, e = w?.get('entity', owner);
  if (!w || !e || d.mode === mode) return;
  const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="map-canvas"]');
  const v = makeView(s.camera, canvas?.clientWidth || 1200, canvas?.clientHeight || 800);
  if (mode === 'pattern') {
    const p = toPattern(d, (ll) => lonLatToScreen(v, ll[0], ll[1]) as Pt | null, v.unit);
    if (!p) { s.toast('Draw in it first, all of it in view.'); return; }
    s.executeLooks((wd) => cmd.setDrawing(wd, owner, d.id, p, `Make the drawing "${d.name}" a pattern that follows ${e.name}`));
    return;
  }
  const polys = s.engine ? [...territoryPolygons(w, s.engine, s.spaceId, s.layerId, s.time)].filter(([o]) => o === owner).flatMap(([, ps]) => ps) : [];
  const box = boxOf(polys), mid = box ? middleOf(box) : null;
  const at = (mid ? lonLatToScreen(v, mid[0], mid[1]) : null) ?? [v.width / 2, v.height / 2];
  const l = toLand(d, (q) => screenToLonLat(v, q[0], q[1]) as [number, number] | null, v.unit, at as Pt);
  if (!l) { s.toast(`Move the map so that the middle of ${e.name} is in view, then lay it on the land.`); return; }
  s.executeLooks((wd) => cmd.setDrawing(wd, owner, d.id, l, `Lay the drawing "${d.name}" of ${e.name} on the land`));
}

/** Whether a drawing is fixed to the land or a pattern that follows the country (D254), as a choice. */
function ModeChoice({ owner, d, testId }: { owner: string; d: Drawing; testId: string }) {
  return (
    <select value={d.mode} onChange={(ev) => setDrawingMode(owner, d, ev.target.value as 'land' | 'pattern')} title="Fixed: stays where drawn, cut by borders. Pattern: repeats over all its land." data-testid={testId}>
      <option value="land">Fixed to the land, shown only inside the country</option>
      <option value="pattern">Repeated over the whole country</option>
    </select>
  );
}

/** A drawing's line and fill, as fields: a box to have one, its colour (and the line's width). */
function LineAndFill({ stroke, fill, onStroke, onFill, prefix }: { stroke: DrawStroke | null; fill: string | null; onStroke: (v: DrawStroke | null) => void; onFill: (v: string | null) => void; prefix: string }) {
  const keep = (k: string, v: string) => sessionStorage.setItem(k, v);
  const last = (k: string, d: string) => sessionStorage.getItem(k) ?? d;
  return (
    <>
      <span className="inline draw-field">
        <label className="check" title="A line along its shapes"><input type="checkbox" checked={!!stroke} onChange={(e) => onStroke(e.target.checked ? { color: last('draw-stroke', '#2b1d12'), width: 2 } : null)} data-testid={`${prefix}-stroke-on`} /> Stroke</label>
        {stroke && <>
          <NumberField value={stroke.width} min={0.1} max={200} step={0.5} def={2} onCommit={(n) => onStroke({ ...stroke, width: n })} title="Its width, in pixels of a frame 1920 wide" testId={`${prefix}-stroke-width`} />
          <input type="color" value={stroke.color} onChange={(e) => { keep('draw-stroke', e.target.value); onStroke({ ...stroke, color: e.target.value }); }} title="The line's colour" data-testid={`${prefix}-stroke-color`} />
        </>}
      </span>
      <span className="inline draw-field">
        <label className="check" title="Its closed shapes filled"><input type="checkbox" checked={!!fill} onChange={(e) => onFill(e.target.checked ? last('draw-fill', '#c9a227') : null)} data-testid={`${prefix}-fill-on`} /> Fill</label>
        {fill ? <input type="color" value={fill} onChange={(e) => { keep('draw-fill', e.target.value); onFill(e.target.value); }} title="The fill's colour" data-testid={`${prefix}-fill-color`} /> : <span className="muted" title="Closed shapes are left open; a text then takes the line's colour">None: not filled</span>}
      </span>
    </>
  );
}

/** A text's words, size, font, weight, slant and turn, as fields (D253); `set` changes them. */
function TextFields({ t, set, prefix }: { t: Pick<TextShape, 'size' | 'font' | 'weight' | 'italic'> & Partial<Pick<TextShape, 'text' | 'angle'>>; set: (patch: Partial<TextShape>) => void; prefix: string }) {
  return (
    <span className="inline draw-field text-fields">
      {t.text !== undefined && <input className="text-words" defaultValue={t.text} key={t.text} onBlur={(ev) => { const v = ev.target.value.trim(); if (v && v !== t.text) set({ text: v }); }} onKeyDown={(ev) => { if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur(); }} title="Its words" data-testid={`${prefix}-words`} />}
      <select value={t.font} onChange={(ev) => set({ font: ev.target.value })} title="Its font" data-testid={`${prefix}-font`}>
        {(LABEL_FONTS.includes(t.font) ? LABEL_FONTS : [t.font, ...LABEL_FONTS]).map((f) => <option key={f} value={f}>{f}</option>)}
      </select>
      <NumberField value={t.size} min={4} max={400} step={1} def={28} onCommit={(n) => set({ size: n })} title="Its height, in pixels of a frame 1920 wide" testId={`${prefix}-size`} />
      <button className={`small ${t.weight >= 600 ? 'on' : ''}`} aria-pressed={t.weight >= 600} onClick={() => set({ weight: t.weight >= 600 ? 400 : 700 })} title="Bold" data-testid={`${prefix}-bold`}><b>B</b></button>
      <button className={`small ${t.italic ? 'on' : ''}`} aria-pressed={t.italic} onClick={() => set({ italic: !t.italic })} title="Italic" data-testid={`${prefix}-italic`}><i>I</i></button>
      {t.angle !== undefined && <NumberField value={t.angle} min={-360} max={360} step={5} def={0} onCommit={(n) => set({ angle: n })} title="Turned by so many degrees, clockwise" testId={`${prefix}-angle`} />}
    </span>
  );
}

/** The effects on a drawing (D255), as drawn: each with its settings, added by its button or dragged from the Effects panel. */
function DrawingEffects({ owner, d }: { owner: string; d: Drawing }) {
  const s = useStore();
  const put = (effects: Effect[]) => s.executeLooks((wd) => cmd.updateDrawing(wd, owner, d.id, { effects }));
  const setAt = (k: number, patch: Record<string, unknown>) => put(d.effects.map((e, j) => (j === k ? ({ ...e, ...patch } as Effect) : e)));
  return (
    <PropGroup id="drawing:effects" title="Effects on this drawing">
      {d.effects.map((e, k) => (
        <div key={k} className="drawing-effect" data-testid={`drawing-effect-${k}`}>
          <div className="drawing-effect-head">
            <label className="check"><input type="checkbox" checked={e.on} onChange={(ev) => setAt(k, { on: ev.target.checked })} data-testid={`drawing-effect-${k}-on`} /> {EFFECTS[e.kind].name}</label>
            <button className="small danger icon-only" onClick={() => put(d.effects.filter((_, j) => j !== k))} title="Take this effect away" data-testid={`drawing-effect-${k}-remove`}><Icon name="close" size={12} /></button>
          </div>
          <div className="two">
            {EFFECTS[e.kind].fields.filter((f) => f.key !== 'light' && f.key !== 'spread').map((f) => {
              const v = (e as unknown as Record<string, unknown>)[f.key];
              const id = `drawing-effect-${k}-${f.key}`;
              if (f.type === 'colour') return <label key={f.key}>{f.label}<input type="color" value={v as string} onChange={(ev) => setAt(k, { [f.key]: ev.target.value })} data-testid={id} /></label>;
              if (f.type === 'percent') return <label key={f.key}>{f.label}<NumberField value={Math.round((v as number) * 100)} min={0} max={100} step={5} onCommit={(n) => setAt(k, { [f.key]: n / 100 })} testId={id} /></label>;
              if (f.type === 'number') return <label key={f.key}>{f.label}<NumberField value={v as number} min={f.min} max={f.max} step={f.step} onCommit={(n) => setAt(k, { [f.key]: n })} testId={id} /></label>;
              return null;
            })}
          </div>
        </div>
      ))}
      <div className="buttons">
        {DRAWING_EFFECTS.map((kind) => <button key={kind} className="small" onClick={() => put([...d.effects, { ...EFFECT_DEFAULTS[kind] }])} data-testid={`drawing-add-${kind}`}>+ {EFFECTS[kind].name}</button>)}
      </div>
      {/* (D535, looks-79) Shown only while an effect is dragged (the page's effect-dragging mark). */}
      <p className="drop-here drop-while-dragging muted small-text" data-testid="drawing-drop">Or drag a shadow or glow here from the Effects panel.</p>
    </PropGroup>
  );
}

/** A drawing chosen in the Looks studio's parts: its looks, in the Looks panel. */
export function DrawingLooks({ owner, drawing: d }: { owner: string; drawing: Drawing }) {
  const s = useStore();
  // (D567) A country's, or a layer's: drawn over the whole map.
  const e = s.lookWorld?.get('entity', owner) ?? s.lookWorld?.get('layer', owner);
  if (!e || !s.lookWorld) return null;
  const onLayer = !s.lookWorld.get('entity', owner);
  const list = cmd.drawingsOfOwner(s.lookWorld, owner), at = list.findIndex((x) => x.id === d.id);
  const set = (patch: Partial<Omit<Drawing, 'id' | 'shapes'>>) => s.executeLooks((wd) => cmd.updateDrawing(wd, owner, d.id, patch));
  return (
    <div className="panel" data-testid="looks-drawing">
      <h3>{d.name}</h3>
      <p className="muted drawing-of">Drawing · part of <button className="small link" onClick={() => s.set({ drawingId: null })} title={`The looks of ${e.name}`} data-testid="drawing-owner">{e.name}</button></p>
      <PropGroup id="drawing:fundamentals" title="The drawing">
        <label>Name<input defaultValue={d.name} key={d.name} onBlur={(ev) => { const v = ev.target.value.trim(); if (v && v !== d.name) set({ name: v }); }} onKeyDown={(ev) => { if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur(); }} data-testid="drawing-name" /></label>
        <LineAndFill stroke={d.stroke} fill={d.fill} onStroke={(stroke) => set({ stroke })} onFill={(fill) => set({ fill })} prefix="drawing" />
        <label>Opacity
          <span className="inline"><input type="range" min={0} max={100} step={1} value={Math.round(d.opacity * 100)} onChange={(ev) => set({ opacity: Number(ev.target.value) / 100 })} data-testid="drawing-opacity" /><span className="muted">{Math.round(d.opacity * 100)}%</span></span>
        </label>
        <label>Blend
          <select value={d.blend} onChange={(ev) => set({ blend: ev.target.value as BlendMode })} data-testid="drawing-blend">
            {BLEND_MODES.map((b) => <option key={b} value={b}>{BLEND_NAMES[b]}</option>)}
          </select>
        </label>
        <label className="check"><input type="checkbox" checked={d.on} onChange={(ev) => set({ on: ev.target.checked })} data-testid="drawing-on" /> Shown</label>
        {!onLayer && <label>This drawing is<ModeChoice owner={owner} d={d} testId="drawing-mode" /></label>}
        <p className="muted small-text">{d.shapes.length === 1 ? 'One shape' : `${d.shapes.length} shapes`}{onLayer ? `, over the whole map: no border cuts it; shown with the layer "${e.name}".` : d.mode === 'pattern' ? `, a pattern repeated over all of the land of ${e.name} wherever it lies. Lay it on the land again to draw into it.` : `, fixed to the land: the borders of ${e.name} cut it.`}</p>
      </PropGroup>
      <DrawingEffects owner={owner} d={d} />
      {d.shapes.some((sh) => sh.kind === 'text') && (
        <PropGroup id="drawing:texts" title="Texts">
          {d.shapes.map((sh, k) => sh.kind !== 'text' ? null : (
            <div key={k} className="drawing-text" data-testid={`drawing-text-${k}`}>
              <TextFields t={sh} prefix={`drawing-text-${k}`} set={(patch) => s.executeLooks((wd) => cmd.updateDrawingShape(wd, owner, d.id, k, { ...sh, ...patch }))} />
              <button className="small danger icon-only" onClick={() => s.executeLooks((wd) => cmd.removeDrawingShape(wd, owner, d.id, k))} title="Take this text away" data-testid={`drawing-text-${k}-remove`}><Icon name="close" size={12} /></button>
            </div>
          ))}
          <Help text="Fill colour, outlined by the line. With Select: drag to move, double-click to edit." />
        </PropGroup>
      )}
      <div className="buttons">
        <button className="small" disabled={at >= list.length - 1} onClick={() => s.executeLooks((wd) => cmd.moveDrawing(wd, owner, d.id, 1))} title="Drawn after its other drawings: over them" data-testid="drawing-up">Bring forward</button>
        <button className="small" disabled={at <= 0} onClick={() => s.executeLooks((wd) => cmd.moveDrawing(wd, owner, d.id, -1))} title="Drawn before its other drawings: under them" data-testid="drawing-down">Send backward</button>
        <button className="small danger" onClick={() => s.removeDrawing(owner, d.id)} title="Delete" data-testid="drawing-remove">Delete drawing</button>
      </div>
    </div>
  );
}

/** The Shapes tool's options (S8, D251): the shape, then the line and fill of what is drawn into. */
export function DrawToolOptions() {
  const s = useStore();
  const now = drawingNow(s);
  const target = drawTarget(s);
  return (
    <div className="toolbar sub" data-testid="draw-options">
      {s.tool === 'draw-text' && <TextFields t={s.textStyle} prefix="text" set={(patch) => s.set({ textStyle: { ...s.textStyle, ...patch } })} />}
      {s.tool === 'shape' && (
        <span className="seg" role="group" aria-label="Shape">
          {(['rectangle', 'ellipse'] as const).map((k) => (
            <button key={k} className={`small ${s.shapeKind === k ? 'on' : ''}`} aria-pressed={s.shapeKind === k} onClick={() => s.set({ shapeKind: k })} data-testid={`shape-${k}`}>{k === 'rectangle' ? 'Rectangle' : 'Ellipse'}</button>
          ))}
        </span>
      )}
      {now && target && !target.layer && <label className="inline draw-field">This drawing is<ModeChoice owner={now.owner} d={now.drawing} testId="draw-mode" /></label>}
      {/* (D534, looks-112) What the line and fill here change: the whole drawing, or the next one. */}
      <span className="muted" data-testid="draw-applies">{now ? `Line and fill of all of "${now.drawing.name}":` : 'Line and fill of the next drawing:'}</span>
      {now ? (
        <LineAndFill stroke={now.drawing.stroke} fill={now.drawing.fill} prefix="draw"
          onStroke={(stroke) => s.executeLooks((wd) => cmd.updateDrawing(wd, now.owner, now.drawing.id, { stroke }))}
          onFill={(fill) => s.executeLooks((wd) => cmd.updateDrawing(wd, now.owner, now.drawing.id, { fill }))} />
      ) : (
        <LineAndFill stroke={s.drawNew.stroke} fill={s.drawNew.fill} prefix="draw" onStroke={(stroke) => s.set({ drawNew: { ...s.drawNew, stroke } })} onFill={(fill) => s.set({ drawNew: { ...s.drawNew, fill } })} />
      )}
      <span className="muted" data-testid="draw-into">
        {!target ? 'Choose a country to draw on its design, or a layer to draw over the whole map.' : target.layer ? (now ? `Into "${now.drawing.name}", over the whole map (layer "${target.name}").` : `Into a new drawing over the whole map (layer "${target.name}"): no border cuts it.`) : now?.drawing.mode === 'pattern' ? `"${now.drawing.name}" is a pattern that follows ${target.name}: lay it on the land to draw into it.` : now ? `Into "${now.drawing.name}" of ${target.name}.` : `Into a new drawing of ${target.name}.`}
      </span>
      {/* (D567, looks-93) A country chosen: its drawings are cut by its borders; one press draws over the whole map instead. */}
      {target && !target.layer && s.layerId && <button className="small link" onClick={() => s.set({ selection: { kind: 'layer', id: s.layerId }, multi: null, drawingId: null })} title="Draw on the layer itself: a symbol at sea, an arrow across borders, cut by no country" data-testid="draw-whole-map">Draw over the whole map</button>}
    </div>
  );
}
