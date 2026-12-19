// (storyline-16) Several things placed on the story line chosen at once. Pure.

/** The things chosen: the list while it holds the one chosen last, else that one alone (a story line's own line, none). */
export function chosenOf(item: string | null, many: string[]): string[] {
  if (!item || item.startsWith('line:')) return [];
  return many.length > 1 && many.includes(item) ? many : [item];
}
