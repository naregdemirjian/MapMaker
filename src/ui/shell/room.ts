// What has no room in a bar goes, the least needed first (D687): as many steps as it takes until all the rest fits. What
// each step leaves out stands in the style sheet (`[data-less~="3"]`: the third step is taken); the bar's menu has it then.
import { useLayoutEffect, useRef, type RefObject } from 'react';
import { store } from '../store.ts';

/** `w`: the bar's width; `steps`: how many there are (none: nothing is left out). Measured only when the width or what stands in the bar has changed. */
export function useRoom(bar: RefObject<HTMLElement | null>, w: number, steps: number): void {
  const had = useRef('');
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const key = [w, steps, el.childElementCount, store.fontsLoaded, el.textContent].join('|');
    if (key === had.current) return;
    had.current = key;
    const right = (e: Element) => e.getBoundingClientRect().right, taken: number[] = [];
    delete el.dataset.less;
    for (let n = 1; n <= steps && right(el.lastElementChild!) > right(el) - parseFloat(getComputedStyle(el).paddingRight) + 0.5; n++) { taken.push(n); el.dataset.less = taken.join(' '); }
  });
}
