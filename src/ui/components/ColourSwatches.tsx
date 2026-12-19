// (looks-56) Every colour box offers the project's colours and the last ones used: one list of swatches beside the
// browser's own picker (its "suggestions"), which shows each change on the map as the colour is moved.
import { useEffect, useMemo } from 'react';
import { useStore } from '../store.ts';

const LIST_ID = 'mm-colours';
const RECENT_KEY = 'mapmaker.recentColours';

function recentColours(): string[] {
  try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) : []; } catch { return []; }
}
/** A colour chosen in any colour box, first in the list of the last used (eight kept, on this computer). */
export function noteColourUsed(c: string): void {
  if (!/^#[0-9a-f]{6}$/i.test(c)) return;
  const next = [c.toLowerCase(), ...recentColours().filter((x) => x !== c.toLowerCase())].slice(0, 8);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* full or closed: not kept */ }
}

/** The list of swatches, kept with the app, and every colour box pointed at it. */
export function ColourSwatches() {
  const s = useStore();
  const w = s.world;
  const version = s.version;
  const colours = useMemo(() => {
    const seen = new Map<string, number>();
    for (const c of recentColours()) seen.set(c, 1e9);
    if (w) for (const e of w.all('entity')) { const c = e.color?.toLowerCase(); if (c && /^#[0-9a-f]{6}$/.test(c)) seen.set(c, (seen.get(c) ?? 0) + 1); }
    return [...seen.entries()].sort((a, b) => b[1] - a[1]).slice(0, 24).map(([c]) => c);
  }, [w, version]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const point = (root: ParentNode) => root.querySelectorAll?.('input[type=color]:not([list])').forEach((el) => el.setAttribute('list', LIST_ID));
    point(document);
    const obs = new MutationObserver((ms) => { for (const m of ms) m.addedNodes.forEach((n) => { if (n instanceof HTMLElement) { if (n.matches('input[type=color]:not([list])')) n.setAttribute('list', LIST_ID); else point(n); } }); });
    obs.observe(document.body, { childList: true, subtree: true });
    const used = (ev: Event) => { const t = ev.target as HTMLInputElement; if (t?.type === 'color') noteColourUsed(t.value); };
    document.addEventListener('change', used, true);
    return () => { obs.disconnect(); document.removeEventListener('change', used, true); };
  }, []);
  return <datalist id={LIST_ID} data-testid="colour-swatches">{colours.map((c) => <option key={c} value={c} />)}</datalist>;
}
