// (scale-16) The map's own buttons in its corner (+ − ⌂), which the names on the map keep clear of.

/**
 * (scale-16) The boxes (view pixels) of the map's own buttons in its corner (+ − ⌂), with a little room round them,
 * which names keep clear of; none when they are not shown.
 */
export function cornerKeepOut(wrap: HTMLElement | null, canvas: HTMLElement | null): Array<[number, number, number, number]> | undefined {
  const el = wrap?.querySelector('.hud-corner');
  if (!el || !canvas) return undefined;
  const c = canvas.getBoundingClientRect(), r = el.getBoundingClientRect();
  if (!r.width || !r.height) return undefined;
  return [cornerBox([r.left - c.left, r.top - c.top, r.right - c.left, r.bottom - c.top])];
}

/** A box with room round it (view pixels): names stand a few pixels off the buttons. */
export function cornerBox(b: [number, number, number, number], room = 4): [number, number, number, number] {
  return [b[0] - room, b[1] - room, b[2] + room, b[3] + room];
}
