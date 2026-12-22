// The app's messages (D499; the rules are messages.ts, the store keeps them): one piece on every page and screen. Each
// has a × and at most one button; the rest of it lets clicks through to the panels under it (D238). A hint or a
// refusal is grey, a result blue, a real failure red and kept until closed. The newest four are shown, a failure never
// pushed out ("+2 more" opens the rest); the pointer resting on them holds them. The note after closing a window with
// work kept (`KeptNote`, D496) is one of them. The last twenty are kept in a list opened from the bottom line.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useStore, store, type Toast } from '../store.ts';
import { visibleMessages } from '../messages.ts';
import { KeptNote } from './Kept.tsx';
import { useEscapeCloses } from '../keys.ts';
import { JobsPlace, JobQuestionWindow } from './Jobs.tsx';
import { Icon } from './Icon.tsx';

const KIND_WORD: Record<Toast['kind'], string> = { info: 'Note', refusal: 'Not done', done: 'Done', error: 'Failed' };

function MessageCard({ t }: { t: Toast }) {
  return (
    <div className={`toast ${t.kind}`} role={t.kind === 'error' ? 'alert' : 'status'} data-testid={`toast-${t.kind}`} data-message={t.id}>
      <div className="toast-body">
        <span className="toast-text">{t.text}{t.count > 1 && <span className="toast-count" title={`Said ${t.count} times`}> ×{t.count}</span>}</span>
        {t.details && <span className="toast-details" data-testid="toast-details">Details: {t.details}</span>}
      </div>
      {t.action && <button className="small toast-do" onClick={() => { t.action!.run(); store.dropToast(t.id); }} data-testid="toast-do">{t.action.label}</button>}
      <button className="toast-close icon-only" onClick={() => store.dropToast(t.id)} aria-label="Close this message" title="Close (it stays in the list of messages, on the bottom line)" data-testid="toast-close"><Icon name="close" size={12} /></button>
    </div>
  );
}

/** The time a message was said, as the list shows it. */
const clock = (at: number): string => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** The last twenty messages, the newest first, the failures marked. */
function MessageList() {
  const s = useStore();
  useEscapeCloses(() => store.showMessages(false), s.messagesOpen);
  if (!s.messagesOpen) return null;
  return (
    <div className="messages-list" role="log" aria-label="The last messages" data-testid="messages-list">
      <div className="messages-head"><b>The last messages</b><button className="toast-close icon-only" onClick={() => store.showMessages(false)} aria-label="Close the list" data-testid="messages-list-close"><Icon name="close" size={12} /></button></div>
      {!s.messageLog.length ? <p className="muted">No messages yet.</p> : <ol>
        {s.messageLog.map((m) => (
          <li key={m.id} className={m.kind} data-testid={`messages-row-${m.kind}`}>
            <span className="messages-when">{clock(m.at)}</span>
            <span className="messages-mark" title={KIND_WORD[m.kind]}><Icon name={m.kind === 'error' ? 'warning' : m.kind === 'refusal' ? 'minus' : m.kind === 'done' ? 'check' : 'info'} size={12} /></span>
            <span className="messages-text">{m.text}{m.count > 1 && <span className="toast-count"> ×{m.count}</span>}{m.details && <span className="toast-details">Details: {m.details}</span>}</span>
          </li>
        ))}
      </ol>}
    </div>
  );
}

/** The bottom line's way to the list: "Messages", marked when a failure came since it was last opened. */
export function MessagesButton({ corner = false }: { corner?: boolean }) {
  const s = useStore();
  if (corner && !s.messageLog.length) return null;
  // (Only failures not seen: not in the list since it was last open, and not among those shown now.)
  const missed = s.messageLog.filter((m) => m.id > s.messagesSeen && m.kind === 'error' && !s.toasts.some((t) => t.id === m.id)).length;
  return (
    <button className={`small messages-open${s.messagesOpen ? ' on' : ''}${missed ? ' failed' : ''}${corner ? ' corner' : ''}`} onClick={() => store.showMessages()}
      title="The last twenty messages, the newest first (one missed can be read again here)" aria-expanded={s.messagesOpen} data-testid="messages-open">
      Messages{missed ? <span className="messages-missed" data-testid="messages-missed"> {missed} failed</span> : null}
    </button>
  );
}

/**
 * (feedback-15) A refusal said while a window was open, inside that window above its buttons, in red: the window's own
 * complaint ("Choose the property that holds the names"), not a note in the corner behind it.
 */
function WindowComplaint({ t }: { t: Toast }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const win = t.win;
    if (!win || !win.isConnected) return;
    const el = document.createElement('div');
    el.className = 'window-complaint';
    el.setAttribute('role', 'alert');
    el.setAttribute('data-testid', 'window-complaint');
    const actions = [...win.querySelectorAll('.modal-actions')].pop();
    if (actions?.parentElement) actions.parentElement.insertBefore(el, actions); else win.appendChild(el);
    setHost(el);
    return () => { el.remove(); };
  }, [t.win]);
  return host ? createPortal(<><span>{t.text}{t.count > 1 && <span className="toast-count"> ×{t.count}</span>}</span><button className="toast-close icon-only" onClick={() => store.dropToast(t.id)} aria-label="Close" data-testid="window-complaint-close"><Icon name="close" size={12} /></button></>, host) : null;
}

/** The messages shown, the kept-work note among them, and the list of the last ones. */
export function Messages() {
  const s = useStore();
  const ref = useRef<HTMLDivElement>(null);
  // (feedback-15) A window's complaints are said inside it; once it is closed they go.
  const inWindow = s.toasts.filter((t) => t.win);
  const { shown, more } = visibleMessages(s.toasts.filter((t) => !t.win));
  const complaint = inWindow.filter((t) => t.win!.isConnected).pop();
  useEffect(() => { for (const t of inWindow) if (!t.win!.isConnected) store.dropToast(t.id); });
  // (Where there is no bottom line, the start and a star map's Shots, the way to the list is in the corner.)
  const noBar = !s.world || (s.onStarMap && s.mode !== 'world');
  // (feedback-28) The pointer resting on a message holds them all; the stack lets clicks through, so it is followed here.
  useEffect(() => {
    if (!s.toasts.length) { store.holdToasts(false); return; }
    const move = (e: PointerEvent) => {
      const box = ref.current;
      const over = !!box && [...box.children].some((c) => { const r = c.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
      store.holdToasts(over);
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [s.toasts.length > 0]);
  // (D7010) On the Looks page over the stage, left of the map's buttons and above the bar of an example: the panel the changes are made in stays free.
  const [place, setPlace] = useState<{ right: number; bottom?: number }>(), looks = !!s.world && s.pageNow() === 'looks';
  useLayoutEffect(() => {
    const stage = looks && s.toasts.length ? document.querySelector('.viewer-panel')?.getBoundingClientRect() : null, bar = stage && document.querySelector('.viewer-panel .loop-bar')?.getBoundingClientRect();
    setPlace(stage ? { right: Math.round(window.innerWidth - stage.right + 58), ...(bar?.height ? { bottom: Math.round(window.innerHeight - bar.top + 12) } : {}) } : undefined);
  }, [looks, s.toasts.length > 0, s.selection, s.designAll]);
  return (
    <>
      <div className={`toasts${noBar ? ' no-bar' : ''}`} style={place} ref={ref}>
        <KeptNote />
        {more > 0 && <button className="small toast-more" onClick={() => store.showMessages(true)} data-testid="toast-more" title="The messages not shown: in the list of the last messages">+{more} more</button>}
        {shown.map((t) => <MessageCard key={t.id} t={t} />)}
        {noBar && <JobsPlace corner />}
        {noBar && <MessagesButton corner />}
      </div>
      <MessageList />
      <JobQuestionWindow />
      {complaint && <WindowComplaint key={complaint.id} t={complaint} />}
    </>
  );
}

/**
 * (D499, feedback-33) The cover while the app is busy ("Adding 242 countries…", "Opening project…"): its words in a small
 * box with a moving sign, not loose on the dimmed page.
 */
export function BusyCover({ text }: { text: string }) {
  return <div className="busy" data-testid="busy"><div className="busy-box" role="status"><span className="busy-spin" aria-hidden="true" />{text}</div></div>;
}
