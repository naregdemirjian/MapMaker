/** Lower case without accents, for matching ("Zürich" matches "zurich"). */
export function fold(s: string): string {
  return s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
