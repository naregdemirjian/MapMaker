// Your library (D393): everything you saved, kept in the project. Kinds, stamps (D396), layouts (D394), Fill's
// templates (D403), lists of names (D412) and looks (D413). A library goes out as a pack, one
// file, and into another project.
import { useState } from 'react';
import { DialogFrame } from '../shell/DialogFrame.tsx';
import { useStore } from '../store.ts';
import { kindsOf, restoreKind, packOf, packFrom, importPack, KIND_BLOCKS } from '../../domain/flat-kinds.ts';
import { myStamps, deleteStamp } from '../../domain/flat-stamps.ts';
import { myLayouts, deleteLayout, layoutKind } from '../../domain/flat-layout.ts';
import { myRecipes, deleteRecipe, STANDS } from '../../domain/flat-fill.ts';
import { nameLists, deleteNameList } from '../../domain/flat-names.ts';
import { myLooks, deleteLook } from '../../domain/flat-looks.ts';

export function FlatLibraryDialog() {
  const s = useStore();
  const [mine, setMine] = useState(false);
  const close = () => s.set({ dialog: null });
  if (!s.world) return null;
  const kinds = kindsOf(s.world);
  const stamps = myStamps(s.world), layouts = myLayouts(s.world), recipes = myRecipes(s.world), lists = nameLists(s.world), looks = myLooks(s.world);
  const own = packOf(s.world, 'Library').kinds.length + stamps.length + layouts.length + recipes.length + lists.length + looks.length;
  const save = async () => {
    const name = await s.askText('Save as a pack', 'Name of the pack (one file, to bring into another project)', 'My library', 'Save');
    if (!name?.trim()) return;
    const blob = new Blob([JSON.stringify(packOf(s.world!, name), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name.trim().replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-') || 'library'}.mapmakerpack.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  };
  const bring = async (file: File | undefined) => {
    if (!file) return;
    let json: unknown = null;
    try { json = JSON.parse(await file.text()); } catch { /* not a pack */ }
    const pack = packFrom(json);
    if (!pack) { s.toast('That file is not a pack.', 'error'); return; }
    if (!pack.kinds.length && !pack.saved?.length) { s.toast('That pack is empty.', 'error'); return; }
    const r = s.execute((w) => importPack(w, pack));
    if (r) s.result(`${pack.name}: ${r.added} added${r.changed ? `, ${r.changed} brought up to date` : ''}.`);
  };
  return (
    <DialogFrame title="Your library" testId="flat-library" onClose={close} wide>
      <div className="flat-library">
        <p className="muted">What this project keeps of yours. Kinds are made and changed in each tool's panel, under Kind; stamps with Select; layouts in the Layout tool.</p>
        <label className="check"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} data-testid="library-mine" /> Mine only</label>
        <div className="library-blocks">
          {KIND_BLOCKS.map((b) => {
            const all = [...kinds.by[b.id].values()].filter((e) => !e.into && (!mine || !e.starter || e.changed));
            return (
              <div key={b.id} className="library-block" data-testid={`library-${b.id}`}>
                <h4>{b.name}</h4>
                {all.length === 0 && <div className="muted">None of your own yet.</div>}
                {all.map((e) => (
                  <div key={e.kind.id} className={`library-kind ${e.gone ? 'gone' : ''}`}>
                    <span className="library-name">{e.kind.name}</span>
                    <span className="muted small">{e.gone ? 'deleted' : !e.starter ? 'yours' : e.changed ? 'changed by you' : ''}</span>
                    {e.gone && <button className="small link" onClick={() => s.execute((w) => restoreKind(w, b.id, e.kind.id))}>Bring back</button>}
                  </div>
                ))}
              </div>
            );
          })}
          <div className="library-block" data-testid="library-stamps">
            <h4>Stamps</h4>
            {stamps.length === 0 && <div className="muted">None yet: choose things with Select (Shift and a box), then "Save as a stamp".</div>}
            {stamps.map((m) => (
              <div key={m.id} className="library-kind">
                <span className="library-name">{m.name}</span>
                <span className="muted small">{m.count.toLocaleString('en')} thing{m.count === 1 ? '' : 's'}, {Math.round(m.w).toLocaleString('en')} × {Math.round(m.h).toLocaleString('en')} m</span>
                <button className="small link" onClick={() => s.execute((w) => deleteStamp(w, m.id))} data-testid={`library-stamp-delete-${m.id}`}>Delete</button>
              </div>
            ))}
          </div>
          <div className="library-block" data-testid="library-layouts">
            <h4>Layouts</h4>
            {layouts.length === 0 && <div className="muted">None yet: in the Layout tool, "Save as my layout".</div>}
            {layouts.map((m) => (
              <div key={m.id} className="library-kind">
                <span className="library-name">{m.name}</span>
                <span className="muted small">{layoutKind(m.ask.id).name}</span>
                <button className="small link" onClick={() => s.execute((w) => deleteLayout(w, m.id))} data-testid={`library-layout-delete-${m.id}`}>Delete</button>
              </div>
            ))}
          </div>
          <div className="library-block" data-testid="library-recipes">
            <h4>Fill templates</h4>
            {recipes.length === 0 && <div className="muted">None yet: in the Fill tool, "Save as my template".</div>}
            {recipes.map((m) => (
              <div key={m.id} className="library-kind">
                <span className="library-name">{m.name}</span>
                <span className="muted small">{STANDS.find((x) => x.id === m.recipe.stand)?.name}</span>
                <button className="small link" onClick={() => s.execute((w) => deleteRecipe(w, m.id))} data-testid={`library-recipe-delete-${m.id}`}>Delete</button>
              </div>
            ))}
          </div>
          <div className="library-block" data-testid="library-names">
            <h4>Lists of names</h4>
            {lists.length === 0 && <div className="muted">None yet: in Names, write a list and keep it.</div>}
            {lists.map((m) => (
              <div key={m.id} className="library-kind">
                <span className="library-name">{m.name}</span>
                <span className="muted small">{m.names.length.toLocaleString('en')} names</span>
                <button className="small link" onClick={() => s.execute((w) => deleteNameList(w, m.id))} data-testid={`library-names-delete-${m.id}`}>Delete</button>
              </div>
            ))}
          </div>
          <div className="library-block" data-testid="library-looks">
            <h4>Looks</h4>
            {looks.length === 0 && <div className="muted">None yet: beside Look at the top, "Colours…".</div>}
            {looks.map((m) => (
              <div key={m.id} className="library-kind">
                <span className="library-name">{m.name}</span>
                <span className="muted small">{Object.keys(m.colours).length} changed</span>
                <button className="small link" onClick={() => s.execute((w) => deleteLook(w, m.id))} title="The maps drawn in it show the look it was made from" data-testid={`library-look-delete-${m.id}`}>Delete</button>
              </div>
            ))}
          </div>
        </div>
        <div className="modal-actions">
          <label className="file-button" title="Kinds, stamps, layouts, Fill templates, lists of names and looks from a pack: new ones are added, ones this project has are brought up to date">Bring in a pack…<input type="file" accept=".json,application/json" onChange={(e) => { void bring(e.target.files?.[0]); e.target.value = ''; }} data-testid="library-bring" /></label>
          <button disabled={!own} onClick={() => void save()} title={own ? 'Your kinds (and the app\'s as you changed them), your stamps, your layouts, your Fill templates, your lists of names and your looks, in one file' : 'Nothing of your own to save yet'} data-testid="library-save">Save as a pack…</button>
          <button className="primary" onClick={close}>Done</button>
        </div>
      </div>
    </DialogFrame>
  );
}
