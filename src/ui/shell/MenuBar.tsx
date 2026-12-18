// The menu bar (D197): File, Edit, View, Map, History, Window, Help, drawn from the list of commands.
import { useStore, store } from '../store.ts';
import { TOOLS } from '../tools.ts';
import { MENUS, COMMANDS, OTHER_SHORTCUTS, menuItems } from '../commands.ts';
import { useEscapeCloses, keyWords, menuBar } from '../keys.ts';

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
  const out: Record<string, string> = {}, taken = new Set<string>();
  for (const m of MENUS) { const k = [...m.name.toLowerCase()].find((c) => /[a-z]/.test(c) && !taken.has(c))!; taken.add(k); out[m.id] = k; }
  return (keys = out);
}
menuBar.step = (dir) => {
  // (D527) The Shot menu only in Presentation: the arrows pass over it elsewhere.
  const shown = MENUS.filter((m) => !m.when || m.when(store));
  const at = shown.findIndex((m) => m.id === store.menu?.bar);
  if (at < 0) return false;
  return openBarMenu(shown[(at + dir + shown.length) % shown.length].id);
};

export function MenuBar() {
  const s = useStore();
  return (
    <div className="menubar-menus" role="menubar">
      {MENUS.filter((m) => !m.when || m.when(s)).map((m) => (
        <button key={m.id} role="menuitem" aria-haspopup="menu" aria-expanded={s.menu?.bar === m.id} className={`menubar-menu ${s.menu?.bar === m.id ? 'open' : ''}`} data-testid={`menu-${m.id}`}
          title={keyWords(`Alt+${menuKeys()[m.id].toUpperCase()}`)}
          onClick={(e) => { if (s.menu?.bar === m.id) store.set({ menu: null }); else open(m.id, e.currentTarget); }}
          // (With a menu open, the others open as the pointer passes over them.)
          onPointerEnter={(e) => { if (s.menu?.bar && s.menu.bar !== m.id) open(m.id, e.currentTarget); }}>{m.name}</button>
      ))}
    </div>
  );
}

/** Every shortcut, read from the commands. */
export function ShortcutsDialog() {
  const close = () => store.set({ dialog: null });
  const rows: Array<[string, string]> = [
    ...COMMANDS.filter((c) => c.shortcut).map((c): [string, string] => [c.shortcut!, c.id.startsWith('studio-') ? `Studio: ${c.name}` : c.name.replace(/…$/, '')]),
    ['Ctrl+Shift+Z', 'Redo'],
    ...TOOLS.map((t): [string, string] => [t.key, `Tool: ${t.name}`]),
    ...OTHER_SHORTCUTS,
  ];
  useEscapeCloses(close);
  return (
    <div className="modal-back" onClick={close}>
      <div className="modal" role="dialog" aria-label="Keyboard shortcuts" data-testid="shortcuts-dialog" onClick={(e) => e.stopPropagation()}>
        <h3>Keyboard shortcuts</h3>
        <table className="shortcuts"><tbody>
          {rows.map(([k, what]) => <tr key={k + what}><td><kbd>{keyWords(k)}</kbd></td><td>{keyWords(what)}</td></tr>)}
        </tbody></table>
        <div className="modal-actions"><button onClick={close}>Close</button></div>
      </div>
    </div>
  );
}
