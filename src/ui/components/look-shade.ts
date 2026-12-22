/** A colour made darker (by below 0) or paler (by above 0), for the small pictures of looks. */
export function shade(color: string, by: number): string {
  const n = /^#[0-9a-f]{6}$/i.test(color) ? parseInt(color.slice(1), 16) : 0x5b7fb0, to = by < 0 ? 0 : 255, t = Math.abs(by);
  return `#${[16, 8, 0].map((s) => Math.round(((n >> s) & 255) + (to - ((n >> s) & 255)) * t).toString(16).padStart(2, '0')).join('')}`;
}
