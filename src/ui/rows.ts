// (D664) A list's row as a real control: reached with Tab and chosen with Enter, seen by screen readers as one of a list.
// Space stays Play, as everywhere on the map.
import type { KeyboardEvent } from 'react';

export const asRow = {
  role: 'option' as const,
  tabIndex: 0,
  onKeyDown: (e: KeyboardEvent<HTMLElement>): void => {
    if (e.key !== 'Enter' || e.target !== e.currentTarget) return;
    e.preventDefault(); e.stopPropagation();
    e.currentTarget.click();
  },
};
