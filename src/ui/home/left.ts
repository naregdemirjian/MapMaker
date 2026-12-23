// Where a project was left (D656, D683), kept on this computer with the rest of its view (store.saveViewNow): the room, the
// shot or the globe open in it, the event being recorded into, and when that was. The project opens on its home with that
// room under it as it was, or, by the user's choice (Settings), in the room at once.
import { globeOpensAt, globeViewNow } from '../globe-state.ts';
import { chooseShot } from '../shot-actions.ts';
import { isPage, presents, type Page } from '../shell/studios.ts';
import { store, type StarMode } from '../store.ts';

/** (`at` 0: the project has not been worked in on this computer.) */
export interface LeftOff { at: number; page?: Page; star?: StarMode; shot?: string; frame?: number; globe?: unknown; recording?: string }

/** The event being recorded into, or that was when the project was left. */
export function recordingNow(): string | null {
  const id = store.recordEventId ?? store.leftOff?.recording;
  return id && store.world?.get('event', id) ? id : null;
}

store.whereLeft = () => {
  const s = store, into = recordingNow(), globe = s.globeShown() ? globeViewNow() : null;
  if (!s.world?.get('map_space', s.spaceId)) return null;
  return {
    at: Date.now(), page: s.pageNow(), ...(s.onStarMap ? { star: s.starMode } : {}), ...(s.mode === 'present' && s.shotId ? { shot: s.shotId, frame: s.shotFrame } : {}),
    ...(globe ? { globe } : {}), ...(into ? { recording: into } : {}),
  };
};

/** The room as it was left. */
function putBack(l: LeftOff): void {
  const s = store, page = isPage(l.page) ? l.page : null, shot = typeof l.shot === 'string' && s.world?.get('sequence', l.shot) ? l.shot : null;
  if (!page) return;
  if (page !== s.pageNow()) s.setPage(page);
  if (presents(page)) { if (shot) { chooseShot(shot); s.set({ shotFrame: Number.isFinite(l.frame) ? l.frame! : 0 }); } return; }
  if (s.onStarMap && (['stars', 'territory', 'style'] as const).some((m) => m === l.star) && l.star !== s.starMode) s.setStarMode(l.star!);
  if (l.globe && s.viewsNow().some((v) => v.id === 'globe' && !v.disabled)) { s.chooseView('globe'); globeOpensAt(l.globe); }
}

/** Back to work where one was: the project's home put away, and recorded into the same event again. */
export function goOn(): void {
  const s = store, into = recordingNow();
  s.set({ home: null, leftOff: null, ...(into && into !== s.recordEventId ? { recordEventId: into } : {}) });
}

// ---- what a project opens on, the same for every project of this computer
const KEY = 'mapmaker.opensOn';
export type OpensOn = 'home' | 'left';
export const projectOpensOn = (): OpensOn => { try { return localStorage.getItem(KEY) === 'left' ? 'left' : 'home'; } catch { return 'home'; } };
export function setProjectOpensOn(to: OpensOn): void { try { localStorage.setItem(KEY, to); } catch { /* storage may be unavailable */ } }

/** The project opened from the projects window. (One with no map yet opens on the choice of its first.) */
store.opensOn = () => {
  const s = store, l = s.leftOff;
  if (!s.world?.get('map_space', s.spaceId)) return;
  if (l) putBack(l);
  if (projectOpensOn() === 'left') goOn(); else s.openHome();
};
