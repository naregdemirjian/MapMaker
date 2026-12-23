// What has no room in a bar goes, the least needed first (D687): as many steps as it takes until all the rest fits. What
// each step leaves out stands in the style sheet (`[data-less~="3"]`: the third step is taken); the bar's menu has it then.
import { useLayoutEffect, useRef, type RefObject } from 'react';
import { store } from '../store.ts';

const right = (e: Element): number => e.getBoundingClientRect().right;
/** The last thing in the bar ends inside it. */
const lastFits = (el: HTMLElement): boolean => right(el.lastElementChild!) <= right(el) - parseFloat(getComputedStyle(el).paddingRight) + 0.5;
/** `w`: the bar's width; `steps`: how many there are (none: nothing is left out); `fits`: whether all of it has room. Measured only when the width or what stands in the bar has changed. */
export function useRoom(bar: RefObject<HTMLElement | null>, w: number, steps: number, fits: (bar: HTMLElement) => boolean = lastFits): void {
  const had = useRef('');
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const key = [w, steps, el.childElementCount, store.fontsLoaded, el.textContent].join('|');
    if (key === had.current) return;
    had.current = key;
    const taken: number[] = [];
    delete el.dataset.less;
    for (let n = 1; n <= steps && !fits(el); n++) { taken.push(n); el.dataset.less = taken.join(' '); }
  });
}
