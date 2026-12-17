// Number boxes and sliders that take effect as they move (D228, D483). Every number box and slider of the app gets
// this, whichever panel made it.
// - A number box pressed and dragged up raises its number, down lowers it, as in After Effects or Blender, also when
//   the cursor is already in it (there a drag more sideways than up or down chooses text, as ever). A press without
//   moving puts the cursor in the box to type, with its text chosen; a press on the box's own arrows is the browser's.
// - The up and down arrow keys in a number box step it as its own arrows do, at most once a frame however fast a held
//   key repeats: the number never runs ahead of the map.
// - Each such press (a drag, the box's arrows held, an arrow key held, a slider dragged or stepped with the keys) is
//   one gesture: what it changes is seen at once, and saved as one step when it is let go (the store's beginGesture
//   and endGesture, given to installNumberScrub).

/** Pixels of mouse movement for one step of the box. */
export const PX_PER_STEP = 4;
/** Movement smaller than this is a click, not a drag. */
const DEAD_PX = 3;

/** The number a drag reaches: `steps` steps of `step` from `start` (Shift: ten times as far; Alt: a tenth), kept within the box's limits. */
export function scrubValue(start: number, steps: number, opts: { step?: number; min?: number; max?: number; fast?: boolean; fine?: boolean }): number {
  const step = opts.step && opts.step > 0 ? opts.step : 1;
  const by = step * (opts.fast ? 10 : opts.fine ? 0.1 : 1);
  // (On the box's grid of steps from its least, as its own arrows go: a number between two steps goes first to the
  // next one in the direction moved.)
  const base = opts.min !== undefined && Number.isFinite(opts.min) ? opts.min : 0;
  const at = (start - base) / by;
  // (Shift and Alt move from where it is, off the grid.)
  const g = steps === 0 || opts.fast || opts.fine ? at + steps : steps > 0 ? Math.floor(at + 1e-9) + steps : Math.ceil(at - 1e-9) + steps;
  let v = steps === 0 ? start : opts.fast || opts.fine ? start + steps * by : base + g * by;
  if (opts.min !== undefined && Number.isFinite(opts.min)) v = Math.max(opts.min, v);
  if (opts.max !== undefined && Number.isFinite(opts.max)) v = Math.min(opts.max, v);
  // (Written without the float dust of adding 0.1 many times: as many decimals as the step has.)
  const decimals = Math.min(10, Math.max(decimalsOf(by), decimalsOf(start)));
  return Number(v.toFixed(decimals));
}

function decimalsOf(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const s = String(n);
  const e = s.match(/e-(\d+)$/);
  if (e) return Number(e[1]);
  const dot = s.indexOf('.');
  return dot < 0 ? 0 : s.length - dot - 1;
}

/**
 * What the first movement of a press in a number box makes of it: nothing yet (within the dead zone), a drag of the
 * number (up or down), or, in a box being typed in, a choice of text (more sideways than up or down: left to the browser).
 */
export function pressBecomes(dx: number, dy: number, typing: boolean): 'wait' | 'drag' | 'text' {
  if (Math.abs(dy) < DEAD_PX) return typing && Math.abs(dx) >= DEAD_PX ? 'text' : 'wait';
  return typing && Math.abs(dx) > Math.abs(dy) ? 'text' : 'drag';
}

/** The keys that step a slider (each press, or a key held, is one gesture). */
const SLIDER_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End']);

const num = (s: string | null): number | undefined => (s === null || s === '' || s === 'any' ? undefined : Number.isFinite(Number(s)) ? Number(s) : undefined);

/** Set a box's value as typing would, so the panel that owns it hears of it (React listens for 'input'). */
function setValue(input: HTMLInputElement, v: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  setter.call(input, v);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

/** The number the box's own arrows would give from `from`, `n` steps up (down if negative); null where it has no steps ("any"). */
function arrowValue(input: HTMLInputElement, from: string, n: number): string | null {
  // (A copy of the box keeps its limits, its steps and what they count from, so this is exactly the browser's own.)
  const k = input.cloneNode() as HTMLInputElement;
  k.value = from;
  try { if (n > 0) k.stepUp(n); else k.stepDown(-n); } catch { return null; }
  return k.value;
}

/** Width of the box's own up and down arrows at its right edge (left to the browser). */
const SPINNER_PX = 18;

/** A gesture's beginning and end (the store's beginGesture and endGesture). */
export interface Gestures { begin(): void; end(): void }

export function installNumberScrub(doc: Document = document, gestures: Gestures = { begin() {}, end() {} }) {
  const win = doc.defaultView ?? window;
  const isBox = (t: EventTarget | null): t is HTMLInputElement => t instanceof HTMLInputElement && t.type === 'number' && !t.disabled && !t.readOnly;
  const isSlider = (t: EventTarget | null): t is HTMLInputElement => t instanceof HTMLInputElement && t.type === 'range' && !t.disabled;
  // Every gesture begun here and not yet ended, by what holds it, so that none outlives its press (the window losing
  // the focus ends them all: the key or the button may then be let go elsewhere).
  const open = new Set<string>();
  const begin = (who: string) => { if (open.has(who)) return; open.add(who); gestures.begin(); };
  const end = (who: string) => { if (open.delete(who)) gestures.end(); };

  // Held on a slider or on a box's own arrows: the browser moves it; one gesture until it is let go. (Ended after the
  // events of the release, the slider's last change among them.)
  const held = (e: PointerEvent) => {
    const who = `press:${e.pointerId}`;
    begin(who);
    const up = (u: PointerEvent) => {
      if (u.pointerId !== e.pointerId) return;
      doc.removeEventListener('pointerup', up, true);
      doc.removeEventListener('pointercancel', up, true);
      setTimeout(() => end(who), 0);
    };
    doc.addEventListener('pointerup', up, true);
    doc.addEventListener('pointercancel', up, true);
  };

  doc.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const input = e.target;
    if (isSlider(input)) { held(e); return; }
    if (!isBox(input)) return;
    if (e.clientX > input.getBoundingClientRect().right - SPINNER_PX) { held(e); return; }
    // In a box being typed in, the press places the cursor as ever until it turns out to be a drag; in any other, it
    // neither puts the cursor in nor chooses text while it is held.
    const typing = doc.activeElement === input;
    if (!typing) e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY;
    const start = Number(input.value) || 0;
    const opts = { step: num(input.getAttribute('step')), min: num(input.getAttribute('min')), max: num(input.getAttribute('max')) };
    const who = `drag:${e.pointerId}`;
    let dragging = false;
    let last = start;
    const stop = () => {
      doc.removeEventListener('pointermove', move, true);
      doc.removeEventListener('pointerup', up, true);
      doc.removeEventListener('pointercancel', up, true);
    };
    const move = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      const dy = y0 - m.clientY;
      if (!dragging) {
        const becomes = pressBecomes(m.clientX - x0, dy, typing);
        if (becomes === 'wait') return;
        if (becomes === 'text') { stop(); return; }
        dragging = true;
        doc.body.classList.add('number-scrubbing');
        try { input.setPointerCapture(e.pointerId); } catch { /* (a synthetic press) */ }
        begin(who);
      }
      const v = scrubValue(start, Math.round(dy / PX_PER_STEP), { ...opts, fast: m.shiftKey, fine: m.altKey });
      if (v !== last) { last = v; setValue(input, String(v)); }
    };
    const up = (u: PointerEvent) => {
      if (u.pointerId !== e.pointerId) return;
      stop();
      if (dragging) {
        doc.body.classList.remove('number-scrubbing');
        input.dispatchEvent(new Event('change', { bubbles: true }));
        end(who);
      } else if (!typing) { input.focus(); input.select(); }
    };
    doc.addEventListener('pointermove', move, true);
    doc.addEventListener('pointerup', up, true);
    doc.addEventListener('pointercancel', up, true);
  }, true);

  // The arrow keys in a number box: a step as its own arrows go, the box and its panel taking the last one at the next
  // frame (a held key repeats faster than a large map is drawn: each step drawn in turn, they queued up and the number
  // ran on after the key was let go).
  let keyBox: HTMLInputElement | null = null;
  let keyValue: string | null = null;
  let frame = 0;
  const apply = () => {
    if (frame) { win.cancelAnimationFrame(frame); frame = 0; }
    const v = keyValue;
    keyValue = null;
    if (keyBox && v !== null) setValue(keyBox, v);
  };
  const keyDone = () => {
    if (!keyBox) return;
    apply();
    const box = keyBox;
    keyBox = null;
    box.dispatchEvent(new Event('change', { bubbles: true }));
    end('key');
  };
  doc.addEventListener('keydown', (e) => {
    const input = e.target;
    if (e.ctrlKey || e.metaKey || e.isComposing) return;
    if (isSlider(input)) { if (SLIDER_KEYS.has(e.key)) begin('slider-key'); return; }
    if ((e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || e.altKey || !isBox(input)) return;
    if (keyBox && keyBox !== input) keyDone();
    const next = arrowValue(input, keyValue ?? input.value, e.key === 'ArrowUp' ? 1 : -1);
    if (next === null) return;
    e.preventDefault();
    if (!keyBox) { keyBox = input; begin('key'); }
    keyValue = next;
    if (!frame) frame = win.requestAnimationFrame(() => { frame = 0; apply(); });
  }, true);
  doc.addEventListener('keyup', (e) => {
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && keyBox) keyDone();
    if (SLIDER_KEYS.has(e.key) && open.has('slider-key')) setTimeout(() => end('slider-key'), 0);
  }, true);
  // (input-2, D497) The wheel always scrolls the panel: over a number box clicked in before, it changed the number
  // instead (three notches took an opacity from 50 to 35, restyling the map and leaving three undo steps). The box
  // gives up the keyboard as the wheel turns, so the browser scrolls and steps nothing.
  doc.addEventListener('wheel', (e) => { if (isBox(e.target) && doc.activeElement === e.target) e.target.blur(); }, { capture: true, passive: true });
  doc.addEventListener('focusout', (e) => {
    if (e.target === keyBox) keyDone();
    if (isSlider(e.target)) end('slider-key');
  }, true);
  win.addEventListener('blur', () => {
    keyDone();
    for (const who of [...open]) end(who);
  });
}
