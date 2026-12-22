// The menu bar (D197): File, Edit, View, Map, History, Window, Help, drawn from the list of commands.
import { useState } from 'react';
import { useStore, store } from '../store.ts';
import { STAR_TOOLS } from '../star/tools.ts';
import { TERRITORY_TOOLS } from '../star/territory.ts';
import { TOOLS } from '../tools.ts';
import { MENUS, STAR_MENUS, COMMANDS, OTHER_SHORTCUTS, menuItems } from '../commands.ts';
import { useEscapeCloses, keyWords, menuBar } from '../keys.ts';
import { Icon } from '../components/Icon.tsx';

/** Open a menu of the bar under its name. */
function open(id: string, el: HTMLElement) {
  const r = el.getBoundingClientRect();
  store.set({ menu: { x: r.left, y: r.bottom + 2, items: menuItems(id), bar: id } });
}
/** (shell-81) A menu of the bar opened from the keyboard: Alt and its letter, or the arrows beside an open one. */
export function openBarMenu(id: string): boolean {
  const el = document.querySelector<HTMLElement>(`[data-testid="menu-${id}"]`);
  if (!el) return false;
  open(id, el);
  // (Its first line in hand, so the arrows and Enter go on from there.)
  setTimeout(() => document.querySelector<HTMLElement>('.context-menu button:not(:disabled)')?.focus(), 0);
  return true;
}
/** (shell-81) The letter of each menu with Alt: the first of its name not taken by one before it. */
// (Worked out when first asked: the menus' module may not have run yet when this one loads.)
let keys: Record<string, string> | null = null;
export function menuKeys(): Record<string, string> {
  if (keys) return keys;
  const out: Record<string, string> = {};
  // (D620) The star map's screen's own menus (D609) have their letters too, worked out among themselves.
  for (const list of [MENUS, STAR_MENUS]) {
    const taken = new Set<string>();
    for (const m of list) { const k = [...m.name.toLowerCase()].find((c) => /[a-z]/.test(c) && !taken.has(c))!; taken.add(k); out[m.id] = k; }
  }
  return (keys = out);
}
menuBar.step = (dir) => {
  // (D527) The Shot menu only in Presentation: the arrows pass over it elsewhere.
  const list = STAR_MENUS.some((m) => m.id === store.menu?.bar) ? STAR_MENUS : MENUS;
  const shown = list.filter((m) => !m.when || m.when(store));
  const at = shown.findIndex((m) => m.id === store.menu?.bar);
  if (at < 0) return false;
  return openBarMenu(shown[(at + dir + shown.length) % shown.length].id);
};

/** `menus`: (D609) the star map's screen passes its own few. */
export function MenuBar({ menus = MENUS }: { menus?: typeof MENUS }) {
  const s = useStore();
  return (
    <div className="menubar-menus" role="menubar">
      {menus.filter((m) => !m.when || m.when(s)).map((m) => (
        <button key={m.id} role="menuitem" aria-haspopup="menu" aria-expanded={s.menu?.bar === m.id} className={`menubar-menu ${s.menu?.bar === m.id ? 'open' : ''}`} data-testid={`menu-${m.id}`}
          title={menuKeys()[m.id] ? keyWords(`Alt+${menuKeys()[m.id].toUpperCase()}`) : undefined}
          onClick={(e) => { if (s.menu?.bar === m.id) store.set({ menu: null }); else open(m.id, e.currentTarget); }}
          // (With a menu open, the others open as the pointer passes over them.)
          onPointerEnter={(e) => { if (s.menu?.bar && s.menu.bar !== m.id) open(m.id, e.currentTarget); }}>{m.name}</button>
      ))}
    </div>
  );
}

/** Where a tool of each group is used (dialogs-40, D552): a letter used by several tools says where each applies. */
const TOOL_WHERE: Record<string, string> = { select: 'every map', draw: 'History', borders: 'History', things: 'History', land: 'Map Studio', design: 'Looks', space: 'star maps', build: 'flat and city maps' };

/**
 * Every shortcut, read from the commands (D197), grouped by what they are for and where they work, with a search box
 * (dialogs-39, -40, -109, -161, D552). The app's own window frame, with its × (dialogs-105).
 */
export function ShortcutsDialog() {
  const close = () => store.set({ dialog: null });
  const [find, setFind] = useState('');
  const cmds = (ids: (id: string) => boolean) => COMMANDS.filter((c) => c.shortcut && ids(c.id) && c.id !== 'redo').map((c): [string, string] => [c.id === 'undo' ? c.shortcut! : c.shortcut!, c.name.replace(/…$/, '')]);
  const flatRows = OTHER_SHORTCUTS.filter(([, w]) => w.startsWith('Flat and city maps')).map(([k, w]): [string, string] => [k, w.replace(/^Flat and city maps(, )?:? ?/, '').replace(/^./, (c) => c.toUpperCase())]);
  const mapRows = OTHER_SHORTCUTS.filter(([k, w]) => !w.startsWith('Flat and city maps') && !/^(← →|Ctrl\+← →|Double-click the timeline)/.test(k) && !/globe|star map/i.test(w));
  const groups: Array<{ title: string; rows: Array<[string, string]> }> = [
    { title: 'Pages and windows', rows: [...COMMANDS.filter((c) => c.shortcut && c.id.startsWith('studio-')).map((c): [string, string] => [c.shortcut!, c.name]), ...cmds((id) => ['plan', 'map-alone', 'ui-larger', 'ui-smaller', 'ui-normal', 'shortcuts'].includes(id))] },
    { title: 'Changing things', rows: [['Ctrl+Z', 'Undo'], ['Ctrl+Y or Ctrl+Shift+Z', 'Redo'], ...cmds((id) => ['delete', 'design'].includes(id))] },
    { title: 'Time', rows: [...cmds((id) => ['new-event', 'stop-recording', 'play', 'go-to-date', 'previous-change', 'next-change'].includes(id)), ['← →', 'Previous / next day'], ['Ctrl+← →', 'Previous / next week (Shift: month; Shift+Alt: year)'],
      ['Double-click the years or an event’s bar', 'Fit the whole history'], ['Double-click empty time in a track', 'A new event there']] },
    // (words-21) The tools by where they work, so a letter used on two pages ('B') reads once in each.
    ...[...new Set(TOOLS.map((t) => TOOL_WHERE[t.group] ?? 'the map'))].map((where) => ({ title: `Tools: ${where}`, rows: TOOLS.filter((t) => (TOOL_WHERE[t.group] ?? 'the map') === where).map((t): [string, string] => [t.key, t.name]) })),
    { title: 'The map, the mouse and the touchpad', rows: mapRows },
    { title: 'Flat and city maps', rows: flatRows },
    { title: 'The globe and space maps', rows: OTHER_SHORTCUTS.filter(([, w]) => /globe|star map/i.test(w)) },
    { title: 'The star map’s screen: Stars mode', rows: STAR_TOOLS.map((t): [string, string] => [t.key, t.name]) },
    { title: 'The star map’s screen: Territory mode', rows: TERRITORY_TOOLS.map((t): [string, string] => [t.key, t.name]) },
  ];
  const q = find.trim().toLowerCase();
  const shown = groups.map((g) => ({ ...g, rows: g.rows.filter(([k, w]) => !q || keyWords(k).toLowerCase().includes(q) || keyWords(w).toLowerCase().includes(q) || g.title.toLowerCase().includes(q)) })).filter((g) => g.rows.length);
  useEscapeCloses(close);
  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal wide" role="dialog" aria-label="Keyboard shortcuts" data-testid="shortcuts-dialog">
        <div className="modal-head"><h2>Keyboard shortcuts</h2><button className="close icon-only" onClick={close} aria-label="Close"><Icon name="close" /></button></div>
        <input className="shortcuts-find" autoFocus value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a key or what it does" aria-label="Find" data-testid="shortcuts-find" />
        {shown.map((g) => (
          <section key={g.title}>
            <h4 className="shortcuts-group">{g.title}</h4>
            <table className="shortcuts"><tbody>
              {g.rows.map(([k, what]) => <tr key={k + what}><td><kbd>{keyWords(k)}</kbd></td><td>{keyWords(what)}</td></tr>)}
            </tbody></table>
          </section>
        ))}
        {!shown.length && <p className="muted">No key does “{find}”.</p>}
        <div className="modal-actions"><button onClick={close}>Close</button></div>
      </div>
    </div>
  );
}
