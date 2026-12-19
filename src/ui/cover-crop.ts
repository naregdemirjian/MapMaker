// (D612) The middle of a picture that fills another size without stretching (the closing window's picture).

/** The part of a picture `sw` × `sh` that fills `w` × `h` without stretching (its middle). */
export function coverCrop(sw: number, sh: number, w: number, h: number): { x: number; y: number; w: number; h: number } {
  if (sw <= 0 || sh <= 0) return { x: 0, y: 0, w: 0, h: 0 };
  const k = Math.min(sw / w, sh / h);
  const cw = Math.round(w * k), ch = Math.round(h * k);
  return { x: Math.round((sw - cw) / 2), y: Math.round((sh - ch) / 2), w: cw, h: ch };
}
