// (D610, continuity-18, continuity-20) The desktop window's place and the Mac's menus, worked out without Electron so
// that they can be tested: the main process reads the kept place, asks these where the window goes, and writes it back.

export interface Rect { x: number; y: number; width: number; height: number }
export interface DisplayLike { id: number; workArea: Rect }

/** What is kept between runs: the screen the window was last on, and its size and place while a project was open. */
export interface WindowPlace {
  displayId?: number;
  /** The window's own (not maximised) bounds with a project open. */
  bounds?: Rect;
  /** Whether it filled its screen with a project open. */
  maximized?: boolean;
}

const isRect = (r: unknown): r is Rect => !!r && typeof r === 'object'
  && ['x', 'y', 'width', 'height'].every((k) => Number.isFinite((r as Record<string, unknown>)[k]))
  && (r as Rect).width > 0 && (r as Rect).height > 0;

/** The kept place read from its file's text; anything broken or strange is left out (the window then opens as before). */
export function readPlace(text: string | null | undefined): WindowPlace {
  if (!text) return {};
  try {
    const o = JSON.parse(text) as Record<string, unknown>;
    const out: WindowPlace = {};
    if (Number.isFinite(o.displayId)) out.displayId = Number(o.displayId);
    if (isRect(o.bounds)) out.bounds = { x: Math.round(o.bounds.x), y: Math.round(o.bounds.y), width: Math.round(o.bounds.width), height: Math.round(o.bounds.height) };
    if (typeof o.maximized === 'boolean') out.maximized = o.maximized;
    return out;
  } catch { return {}; }
}

const overlap = (a: Rect, b: Rect): number => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
  * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

/** The screen a kept place belongs to: the one with its id, else the one most of its bounds lie on; null when gone. */
export function displayOf(place: WindowPlace, displays: DisplayLike[]): DisplayLike | null {
  const byId = place.displayId != null ? displays.find((d) => d.id === place.displayId) : undefined;
  if (byId) return byId;
  if (!place.bounds) return null;
  let best: DisplayLike | null = null, most = 0;
  for (const d of displays) { const o = overlap(place.bounds, d.workArea); if (o > most) { most = o; best = d; } }
  return best;
}

/**
 * The small window at the start, with the projects alone in it (D440): centred on the screen it was last on, or on the
 * main screen when that one is gone or nothing is kept. Never larger than that screen's free area.
 */
export function startRect(place: WindowPlace, displays: DisplayLike[], primary: DisplayLike, size: [number, number]): Rect {
  const d = displayOf(place, displays) ?? primary;
  const a = d.workArea;
  const width = Math.min(size[0], a.width), height = Math.min(size[1], a.height);
  return { x: Math.round(a.x + (a.width - width) / 2), y: Math.round(a.y + (a.height - height) / 2), width, height };
}

/**
 * Where the window goes when a project opens: the size and place it had with a project open last time, if most of it
 * still lies on a screen that is there (moved inside that screen if it hangs over its edge); null when nothing usable is
 * kept (the window then fills its screen, as before).
 */
export function projectRect(place: WindowPlace, displays: DisplayLike[]): { bounds: Rect; maximized: boolean } | null {
  const b = place.bounds;
  if (!b) return null;
  const d = displayOf(place, displays);
  if (!d) return null;
  const a = d.workArea;
  // (Most of it must be on that screen: a screen made smaller or moved since leaves the old place unusable.)
  if (overlap(b, a) < 0.5 * b.width * b.height && !place.maximized) return null;
  const width = Math.min(b.width, a.width), height = Math.min(b.height, a.height);
  const x = Math.min(Math.max(b.x, a.x), a.x + a.width - width), y = Math.min(Math.max(b.y, a.y), a.y + a.height - height);
  return { bounds: { x, y, width, height }, maximized: !!place.maximized };
}

/** A menu item as Electron's `Menu.buildFromTemplate` takes it (only what is used here). */
export interface MenuItemLike { role?: string; label?: string; type?: 'separator'; submenu?: MenuItemLike[] }

/**
 * The application menu: none on Windows and Linux (the app's own top bar is its menu, D214); on a Mac the standard app
 * menu (About, Hide, Quit with Cmd+Q), the Edit menu (Cmd+Z, X, C, V, A in text boxes) and the Window menu, because a
 * Mac gives those keys to the menu bar and without one they do nothing.
 */
export function menuTemplate(platform: string): MenuItemLike[] | null {
  if (platform !== 'darwin') return null;
  return [
    { role: 'appMenu' },
    { role: 'editMenu' },
    { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'zoom' }, { role: 'togglefullscreen' }, { type: 'separator' }, { role: 'front' }] },
  ];
}
