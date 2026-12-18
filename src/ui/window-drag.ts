// (dialogs-16, D552) Every window is moved by dragging its title row, and opens again where it was left (kept on this
// computer, by the window's name). One listener for the whole page, so each window needs nothing of its own.

const KEY = 'mapmaker.windowPlaces';
type Places = Record<string, [number, number]>;
const read = (): Places => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Places; } catch { return {}; } };
const write = (p: Places) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage may be unavailable */ } };
const nameOf = (win: HTMLElement) => win.getAttribute('aria-label') ?? win.dataset.testid ?? '';

/** A window's offset kept within the screen, so its title row can always be reached again. */
function within(win: HTMLElement, dx: number, dy: number): [number, number] {
  const r = win.getBoundingClientRect(), [ox, oy] = offsetOf(win);
  const left = r.left - ox, top = r.top - oy;
  const x = Math.min(window.innerWidth - left - 80, Math.max(-left - r.width + 80, dx));
  const y = Math.min(window.innerHeight - top - 30, Math.max(-top, dy));
  return [Math.round(x), Math.round(y)];
}
function offsetOf(win: HTMLElement): [number, number] {
  const [x, y] = (win.style.translate || '0px 0px').split(' ').map((v) => parseFloat(v) || 0);
  return [x ?? 0, y ?? 0];
}
const place = (win: HTMLElement, x: number, y: number) => { win.style.translate = x || y ? `${x}px ${y}px` : ''; };

let on = false;
/** Called once: windows can be moved from then on. */
export function moveableWindows(): void {
  if (on || typeof document === 'undefined') return;
  on = true;
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const t = e.target as HTMLElement | null;
    const head = t?.closest<HTMLElement>('.modal > .modal-head');
    if (!head || t!.closest('button, input, select, textarea, a, label, [role="button"]')) return;
    const win = head.parentElement as HTMLElement;
    const [x0, y0] = offsetOf(win), sx = e.clientX, sy = e.clientY;
    let moved = false;
    const move = (m: PointerEvent) => {
      if (!moved && Math.hypot(m.clientX - sx, m.clientY - sy) < 4) return;
      moved = true;
      const [x, y] = within(win, x0 + m.clientX - sx, y0 + m.clientY - sy);
      place(win, x, y);
    };
    const up = () => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      if (!moved) return;
      const name = nameOf(win);
      if (name) { const p = read(); p[name] = offsetOf(win); write(p); }
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
  });
  // A window opened again: where it was left.
  const seen = (el: Element) => {
    for (const win of el.matches?.('.modal') ? [el as HTMLElement] : Array.from(el.querySelectorAll?.<HTMLElement>('.modal') ?? [])) {
      const at = read()[nameOf(win)];
      if (at) requestAnimationFrame(() => { const [x, y] = within(win, at[0], at[1]); place(win, x, y); });
    }
  };
  new MutationObserver((list) => { for (const m of list) for (const n of m.addedNodes) if (n instanceof HTMLElement && (n.matches('.modal-back, .modal') || n.querySelector('.modal'))) seen(n); }).observe(document.body, { childList: true, subtree: true });
}
