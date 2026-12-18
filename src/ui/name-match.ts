// Filters of lists by name (D199).

/** Whether a name answers what is typed in a list's filter (every word of it, in any order, whatever the case). */
export function nameMatches(name: string, filter: string): boolean {
  const n = name.toLowerCase();
  return filter.toLowerCase().split(/\s+/).filter(Boolean).every((word) => n.includes(word));
}

const typed = new WeakMap<HTMLElement, { text: string; at: number }>();

/**
 * (D537, history-28, history-96) Typing in a closed list finds an option by any word of its name, not only by its first
 * letters, as a browser's list does: "ind" finds "Battle of the Indus". Letters typed within a moment add up.
 */
export function findByAnyWord(e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; currentTarget: HTMLSelectElement; preventDefault: () => void }, pick: (value: string) => void): void {
  if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
  const el = e.currentTarget, now = performance.now(), was = typed.get(el);
  const text = ((was && now - was.at < 900 ? was.text : '') + e.key).toLowerCase();
  typed.set(el, { text, at: now });
  const want = text.trim();
  if (!want) return;
  const opts = [...el.options].filter((o) => !o.disabled);
  const hit = opts.find((o) => o.text.toLowerCase().split(/[^\p{L}\p{N}]+/u).some((w) => w.startsWith(want))) ?? opts.find((o) => o.text.toLowerCase().includes(want));
  e.preventDefault();
  if (hit && hit.value !== el.value) pick(hit.value);
}
