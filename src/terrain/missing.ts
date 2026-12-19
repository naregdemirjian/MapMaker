// (D548, feedback-45) Photographs or finer heights that could not be downloaded: said once, on the bottom line (the
// interface listens for this event; the terrain code knows nothing of it).
export const TILES_MISSING = 'mapmaker:tiles-missing';
let said = false;
export function tilesMissing(): void {
  if (said || typeof window === 'undefined') return;
  said = true;
  window.dispatchEvent(new Event(TILES_MISSING));
}
