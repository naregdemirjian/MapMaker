// (D518, journeys-15) Lists and the Timeline's tracks come back where they were scrolled after a visit to another page.
import { useEffect } from 'react';

/** (D518, journeys-15) Where each list was scrolled, by its name: kept while the app is open. */
const scrolled = new Map<string, number>();

/**
 * (D518, journeys-15) A list comes back where it was scrolled after a visit to another page: the scroll of the box
 * holding `el` (itself or the nearest that scrolls) is noted as it moves and put back when the list is shown again.
 */
export function useKeptScroll(key: string, el: { current: HTMLElement | null }): void {
  useEffect(() => {
    const at = (): HTMLElement | null => {
      for (let n: HTMLElement | null = el.current; n && n !== document.body; n = n.parentElement) {
        const o = getComputedStyle(n).overflowY;
        if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight) return n;
      }
      return null;
    };
    let box: HTMLElement | null = null, tries = 0, raf = 0;
    const note = () => { if (box) scrolled.set(key, box.scrollTop); };
    const settle = () => {
      box = at();
      const want = scrolled.get(key) ?? 0;
      if (box) { if (want && Math.abs(box.scrollTop - want) > 1) box.scrollTop = want; box.addEventListener('scroll', note, { passive: true }); return; }
      if (++tries < 20) raf = requestAnimationFrame(settle);
    };
    raf = requestAnimationFrame(settle);
    return () => { cancelAnimationFrame(raf); box?.removeEventListener('scroll', note); };
  }, [key]);
}
