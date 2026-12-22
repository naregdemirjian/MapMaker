// (D11002) Saving online, as the open project shows it: a small cloud beside the project's name in the top bar (saved,
// not yet, off, something to see to), whose click gives "Save online now", the project's own switch and the window of
// the drives; and a line at the top when a newer save came from another computer, or both computers changed the
// project, with the buttons that settle it. The words and the cloud are also the Projects window's (OnlineSaving.tsx).
import { useEffect } from 'react';
import { useStore, type MenuItem } from '../store.ts';
import type { OnlineOne, OnlineProject, OnlineState } from '../api.ts';
import { openMenu } from './ContextMenu.tsx';
import { onlineNow, onlineWorking, onlineFrom, readOnline, saveOnlineNow, setOnlineAuto, saveOnlineAgain, loadOnline, openOnlineWindow } from '../online-now.ts';

/** What a state is in a few words (the cloud's hint, and the list in the window of online saves). */
export function onlineWords(p: OnlineProject): string {
  const w: Record<OnlineState, string> = {
    same: `Saved online (${onlineFrom(p)})`,
    save: 'Changed here: goes online by itself',
    get: `Newer online (${onlineFrom(p)}): comes by itself`,
    both: `Changed here and online (${onlineFrom(p)}): choose which to keep`,
    arriving: 'A save is still arriving from the drive',
    'newer-app': 'Saved online by a newer Map Maker: install it on this computer to get it',
    'removed-here': `Online (${onlineFrom(p)}), deleted on this computer`,
    'gone-online': 'Its online save was taken away on another computer',
    open: `Newer online (${onlineFrom(p)}): comes once it is loaded or closed here`,
    off: 'Not saved online from this computer: switched off',
  };
  return w[p.state];
}

export type CloudMark = 'ok' | 'up' | 'down' | 'off' | 'ask' | 'none';
/** The small sign inside the cloud for a state. */
export const cloudMark = (state: OnlineState): CloudMark => (state === 'same' ? 'ok' : state === 'save' ? 'up' : state === 'get' || state === 'arriving' || state === 'open' ? 'down' : state === 'off' ? 'off' : state === 'removed-here' ? 'none' : 'ask');

const MARKS: Record<CloudMark, string> = {
  ok: 'M9.4 13.4l1.9 1.9 3.4-3.9',
  up: 'M12 16.2v-5M9.9 13.2l2.1-2.1 2.1 2.1',
  down: 'M12 11v5M9.9 14l2.1 2.1 2.1-2.1',
  off: 'M5 4l14 17',
  ask: 'M12 10.6v3.1M12 16v.1',
  none: '',
};
export function Cloud({ size = 15, mark = 'none' }: { size?: number; mark?: CloudMark }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 19a4.6 4.6 0 0 1-.6-9.16A6 6 0 0 1 18 11.3a3.9 3.9 0 0 1-.5 7.7z" />
      {MARKS[mark] && <path d={MARKS[mark]} strokeWidth={mark === 'off' ? 1.7 : 1.6} />}
    </svg>
  );
}

function menuOf(now: OnlineOne): MenuItem[] {
  const p = now.project, drive = now.drive ?? 'The drive';
  const canSave = now.reachable && !!p && (p.state === 'save' || p.state === 'same' || p.state === 'off');
  const why = !now.reachable ? 'The drive’s folder cannot be found now' : p?.state === 'both' ? 'Choose first which to keep' : p?.state === 'open' || p?.state === 'get' ? 'Load the newer save first' : p?.state === 'arriving' ? 'A save is still arriving' : undefined;
  return [
    { heading: !now.reachable ? `${drive}: its folder cannot be found now. Is the drive’s program running?` : p ? onlineWords(p) : drive },
    ...(p?.state === 'open' ? [{ label: 'Load the newer save', run: () => void loadOnline(), testId: 'online-menu-load' }] : []),
    ...(p?.state === 'both' ? [{ label: 'Keep this computer’s', run: () => void saveOnlineNow(true), testId: 'online-menu-mine' }, { label: 'Keep the online one', run: () => void loadOnline(), testId: 'online-menu-theirs' }] : []),
    ...(p?.state === 'gone-online' ? [{ label: 'Save it online again', run: () => void saveOnlineAgain(), testId: 'online-menu-again' }] : []),
    { label: 'Save online now', disabled: !canSave, why: canSave ? undefined : why, run: () => void saveOnlineNow(), testId: 'online-menu-now' },
    { label: 'Save online automatically', checked: p?.state !== 'off', run: () => void setOnlineAuto(p?.state === 'off'), testId: 'online-menu-auto' },
    'divider',
    { label: 'Online saving…', run: () => openOnlineWindow(), testId: 'online-menu-window' },
  ];
}

/** The cloud in the top bar, and the line at the top for what must be settled. Nothing while online saving is off. */
export function OnlineCloud() {
  const s = useStore();
  const id = s.projectId, head = s.journal?.head;
  // Asked as the project opens, every 15 seconds while the window is looked at, and shortly after each change.
  useEffect(() => {
    if (!id) return;
    void readOnline();
    const t = setInterval(() => { if (typeof document === 'undefined' || document.visibilityState !== 'hidden') void readOnline(); }, 15000);
    return () => clearInterval(t);
  }, [id]);
  useEffect(() => {
    if (!id) return;
    const t = setTimeout(() => void readOnline(), 2000);
    return () => clearTimeout(t);
  }, [id, head]);
  const now = onlineNow();
  if (!id || !now?.connected) return null;
  const p = now.project, working = onlineWorking(), drive = now.drive ?? 'the drive';
  const mark: CloudMark = !now.reachable ? 'ask' : working === 'save' ? 'up' : p ? cloudMark(p.state) : 'none';
  const hint = !now.reachable ? `${now.drive ?? 'The drive'}: its folder cannot be found now. Is the drive’s program running?` : working === 'save' ? 'Saving online…' : p ? onlineWords(p) : 'Online saving';
  const label = !now.reachable ? 'Drive not found' : working === 'save' ? 'Saving online…' : '';
  const quiet = now.reachable && (!p || p.state === 'same' || p.state === 'save' || p.state === 'off');
  // (The line that says another window has the project open comes first: one line at a time.)
  const line = now.reachable && p && !working && !s.lookingOnly && s.alsoOpen === 0 ? p.state : null;
  return <>
    <button className={`online-cloud${quiet ? '' : ' warn'}${p?.state === 'off' ? ' off' : ''}`} title={`${hint} (online saving)`} aria-label={hint} data-testid="online-cloud" data-state={!now.reachable ? 'unreachable' : working ?? p?.state ?? ''}
      onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); openMenu({ clientX: Math.max(8, Math.min(r.left, window.innerWidth - 328)), clientY: r.bottom + 2, preventDefault: () => undefined }, menuOf(now)); }}>
      <Cloud mark={mark} />{label && <span>{label}</span>}
    </button>
    {line === 'open' && p && (
      <div className="not-saving-bar looking-bar" role="status" data-testid="online-newer-bar">
        <span>A newer save of this project came {onlineFrom(p)}.</span>
        <button className="small" title="The newer save is loaded here. What is here now stays in this project’s backups. (Changing things here first means choosing between the two afterwards.)" onClick={() => void loadOnline()} data-testid="online-load">Load it</button>
      </div>
    )}
    {line === 'both' && p && (
      <div className="not-saving-bar looking-bar" role="alert" data-testid="online-both-bar">
        <span>Changed here and online ({onlineFrom(p)}). Which do you keep?</span>
        <button className="small" title="This computer’s becomes the online save; the other computer then takes it" onClick={() => void saveOnlineNow(true)} data-testid="online-keep-mine">Keep this computer’s</button>
        <button className="small" title="The online save is loaded here; what is here now stays in this project’s backups" onClick={() => void loadOnline()} data-testid="online-keep-theirs">Keep the online one</button>
      </div>
    )}
    {line === 'arriving' && (
      <div className="not-saving-bar looking-bar" role="status" data-testid="online-arriving-bar">
        <span>A newer save of this project is still arriving from {drive}. Better wait before changing things here.</span>
      </div>
    )}
  </>;
}
