// (D619, planets-38) Planet Studio's picture is worked out at the size it is shown.
/** The picture's width in pixels for the room it has: its size on the screen, 720 to 1,440, in steps of 90. */
export function pictureWidth(cssWidth: number, dpr: number): number {
  return Math.max(720, Math.min(1440, Math.round((cssWidth * dpr) / 90) * 90));
}
