// Branches in the interface (Stage 13, D150): the timeline viewed, switched from the title bar; the Branches
// dialog, or the Timeline studio's Branches panel (D241), that makes a branch from the date viewed and renames,
// recolours, moves or deletes branches.
import { useState } from 'react';
import { useStore } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { MAIN_BRANCH, isBaseEvent } from '../../world-model/schema.ts';
import { branchTree, branchName, branchStart, branchAndBelow } from '../../temporal-engine/branches.ts';
import { fromStore, type Instant } from '../../core-time/index.ts';
import { DateField } from '../inputs.tsx';
import { calendarNow } from '../calendar-now.ts';
import { useEscapeCloses } from '../shell/DialogFrame.tsx';
import { HelpNote } from './Help.tsx';

const indent = (depth: number) => '   '.repeat(depth);

/** The timeline viewed, in the title bar: a list of the main timeline and its branches, and the Branches dialog. */
export function BranchSwitcher() {
  const s = useStore();
  const w = s.world!;
  const tree = branchTree(w);
  const row = s.branch !== MAIN_BRANCH ? w.get('branch', s.branch) : null;
  return (
    <span className="branch-switch" data-testid="branch-switch">
      {tree.length > 1 && (
        <select value={s.branch} onChange={(e) => s.setBranch(e.target.value)} style={row ? { borderLeft: `4px solid ${row.color}` } : undefined}
          title="Which timeline you are looking at and drawing in: the main timeline or one of its branches (alternative histories)" data-testid="branch-select">
          {tree.map((b) => <option key={b.id} value={b.id}>{indent(b.depth)}{branchName(w, b.id)}</option>)}
        </select>
      )}
      {/* (dialogs-34, D553) Only once there is a second timeline, with its word; the first branch is made from History ›
          Branches… or the Timeline page's Branches. Never on Map Studio, the page of the ground, (D535, looks-84) nor
          on the Looks page, which designs looks, not history. */}
      {tree.length > 1 && s.pageNow() !== 'map' && s.pageNow() !== 'looks' && <button className="small" onClick={() => s.panelOrDialog('branches', 'branches')} data-testid="open-branches" aria-label="Branches"
        title="Branches: an alternative history that splits off at the date viewed, shares everything before it and has its own events after it">⑂ Branches</button>}
    </span>
  );
}

/** Making, changing and deleting branches: in a dialog, or the Timeline studio's Branches panel (D241). */
export function BranchesDialog() {
  const s = useStore();
  const close = () => s.set({ dialog: null });
  useEscapeCloses(close);
  return (
    <div className="modal-back" onPointerDown={(ev) => ev.target === ev.currentTarget && close()}>
      <div className="modal wide branches-dialog" role="dialog" aria-label="Branches" data-testid="branches-dialog">
        <div className="modal-head"><h2>Branches</h2><button className="close" onClick={close} aria-label="Close">×</button></div>
        <BranchesBody onDone={close} />
      </div>
    </div>
  );
}

/** The branches: viewed, made from the date viewed, changed and deleted (`onDone`: the dialog closes after a choice). */
export function BranchesBody({ onDone }: { onDone?: () => void }) {
  const s = useStore();
  const w = s.world!;
  const cal = calendarNow();
  const tree = branchTree(w);
  const [name, setName] = useState(`Branch ${w.all('branch').length + 1}`);
  // (D520, timeline-76) The date follows the date viewed until one is typed.
  const [typedFrom, setFrom] = useState<Instant | null>(null);
  const from = typedFrom ?? s.time;
  const [parent, setParent] = useState<string>(s.branch);
  const [editing, setEditing] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const done = () => { setNewOpen(false); onDone?.(); };
  const make = () => {
    const id = s.execute((wd) => cmd.createBranch(wd, { name, from, parent }));
    if (id) { s.setBranch(id); done(); setName(`Branch ${s.world!.all('branch').length + 1}`); s.result(`Now viewing the branch "${name.trim()}": what you draw from ${cal.format(from, 'day')} on is its own.`); }
  };
  const own = (id: string) => w.all('event').filter((e) => e.branch_id === id && !isBaseEvent(e.id)).length;
  return (
    <>
        <HelpNote id={onDone ? 'branches' : 'branches-panel'} times={onDone ? 3 : 1}><p className="muted">A branch is an alternative history. It splits off at a date: everything before then it shares with the timeline it comes from, live (fixing early history fixes both), and after it, it has events of its own. Countries, cities and characters are shared by every branch.</p></HelpNote>
        <div className="branch-list">
          {tree.map((b) => {
            const r = b.row;
            const sel = b.id === s.branch;
            return (
              <div key={b.id} className={`branch-row ${sel ? 'sel' : ''}`} data-testid={`branch-row-${branchName(w, b.id)}`}>
                <div className="branch-line">
                  <span style={{ paddingLeft: `${b.depth * 16}px` }} />
                  <span className={`swatch ${r ? '' : 'swatch-main'}`} style={{ background: r ? r.color : '#9aa7b4' }} />
                  <b>{branchName(w, b.id)}</b>
                  <span className="muted">{r ? ` · splits from ${branchName(w, r.parent_id)} on ${cal.format(branchStart(r), 'day')} · ${own(b.id)} event${own(b.id) === 1 ? '' : 's'} of its own` : ' · the history every branch starts from'}</span>
                  <span className="row-tools">
                    {!sel && <button className="small" onClick={() => { s.setBranch(b.id); done(); }} data-testid={`branch-view-${branchName(w, b.id)}`}>View</button>}
                    {sel && <span className="muted">viewing</span>}
                    {r && <button className="small" onClick={() => setEditing(editing === b.id ? null : b.id)} data-testid={`branch-edit-${r.name}`}>Edit…</button>}
                    {r && <button className="small danger" onClick={() => {
                      const below = branchAndBelow(w, b.id).size - 1;
                      const events = w.all('event').filter((e) => branchAndBelow(w, b.id).has(e.branch_id) && !isBaseEvent(e.id)).length;
                      // (dialogs-47, D553) Done at once and said in a note with Undo, not the browser's grey question.
                      const parent = branchName(w, r.parent_id);
                      if (s.execute((wd) => cmd.deleteBranch(wd, b.id)) === undefined) return;
                      s.result(`Deleted the branch "${r.name}"${below ? ` and the ${below} branch${below === 1 ? '' : 'es'} that split from it` : ''}, with ${events} event${events === 1 ? '' : 's'} of ${below ? 'their' : 'its'} own. What it shared with ${parent} stays.`, { label: 'Undo', run: () => s.undo() });
                    }} data-testid={`branch-delete-${r.name}`}>Delete</button>}
                  </span>
                </div>
                {r && editing === b.id && <BranchEditor id={b.id} onDone={() => setEditing(null)} />}
              </div>
            );
          })}
        </div>
        {/* (D523, timeline-122) In the panel the form waits behind "+ Branch"; the dialog opens to make one. */}
        {!onDone && !newOpen && <div className="buttons"><button className="small" onClick={() => setNewOpen(true)} data-testid="new-branch-open">+ Branch</button></div>}
        {(onDone || newOpen) && <>
        <h3>New branch</h3>
        <div className="branch-new">
          <label>Name<input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') make(); }} data-testid="new-branch-name" /></label>
          <label title="The timeline it splits from">From
            <select value={parent} onChange={(e) => setParent(e.target.value)} data-testid="new-branch-parent">
              {tree.map((b) => <option key={b.id} value={b.id}>{indent(b.depth)}{branchName(w, b.id)}</option>)}
            </select>
          </label>
          <label title="Everything up to and including this moment is shared; from it on, the branch has its own history">Splits off on
            <DateField value={from} onChange={(t) => t && setFrom(t)} testId="new-branch-date" />
          </label>
        </div>
        <div className={onDone ? 'modal-actions' : 'buttons'}>
          {onDone && <button onClick={done}>Close</button>}
          {!onDone && <button onClick={() => setNewOpen(false)}>Cancel</button>}
          <button className="primary" onClick={make} data-testid="new-branch-make">Make the branch and view it</button>
        </div>
        </>}
    </>
  );
}

/** A branch's name, colour, notes and the moment it splits off. */
function BranchEditor({ id, onDone }: { id: string; onDone: () => void }) {
  const s = useStore();
  const r = s.world!.get('branch', id)!;
  const [name, setName] = useState(r.name);
  const [color, setColor] = useState(r.color);
  const [notes, setNotes] = useState(r.notes);
  const [from, setFrom] = useState<Instant>(fromStore(r.from_day, r.from_ms));
  const save = () => {
    const moved = from.day !== r.from_day || from.ms !== r.from_ms;
    const ok = s.execute((wd) => cmd.updateBranch(wd, id, { name, color, notes, ...(moved ? { from } : {}) }));
    if (ok !== undefined) onDone();
  };
  return (
    <div className="branch-editor" data-testid="branch-editor">
      <div className="two">
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} data-testid="branch-name-edit" /></label>
        <label>Colour<input type="color" value={color} onChange={(e) => setColor(e.target.value)} /></label>
      </div>
      <label title="Moving it changes what the branch shares with the timeline it comes from, at once">Splits off on
        <DateField value={from} onChange={(t) => t && setFrom(t)} testId="branch-date-edit" />
      </label>
      <label>Notes<textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      <div className="row-inline">
        <button className="small" onClick={onDone}>Cancel</button>
        <button className="small primary" onClick={save} data-testid="branch-save">Save</button>
      </div>
    </div>
  );
}
