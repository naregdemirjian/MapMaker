// Your library (D393): everything you saved, kept in the project. Kinds, stamps (D396), layouts (D394), Fill's
// templates (D403), lists of names (D412) and looks (D413); (D646) starts of the user's own and pictures. A library
// goes out as a pack, one file with the pictures it uses, and into another project; or into the shared library, a
// folder every project sees.
import { Help } from './Help.tsx';
import { useEffect, useState } from 'react';
import { DialogFrame } from '../shell/DialogFrame.tsx';
import { useStore } from '../store.ts';
import { takeStep } from '../flat-tool.ts';
import { roadClass } from '../../domain/flat-things.ts';
import { setFlat, flatOf } from '../../domain/flat.ts';
import { Api, type LibraryPack } from '../api.ts';
import { packWithFiles, bringFiles, packOfText, sharedPacks } from '../packs.ts';
import { myStarts, deleteStart, saveStart, myPictures, deletePicture } from '../../domain/flat-pack.ts';
import { formatLength, UNITS } from '../../domain/flat.ts';
import { assetUrl } from '../../render-engine/assets.ts';
import type { Pack } from '../../domain/flat-kinds.ts';
import { kindsOf, restoreKind, packOf, packFrom, importPack, KIND_BLOCKS } from '../../domain/flat-kinds.ts';
import { myStamps, deleteStamp } from '../../domain/flat-stamps.ts';
import { myLayouts, deleteLayout, layoutKind } from '../../domain/flat-layout.ts';
import { myRecipes, deleteRecipe, STANDS } from '../../domain/flat-fill.ts';
import { nameLists, deleteNameList } from '../../domain/flat-names.ts';
import { myLooks, deleteLook } from '../../domain/flat-looks.ts';

export function FlatLibraryDialog({ onClose }: { onClose?: () => void } = {}) {
  const s = useStore();
  const [mine, setMine] = useState(false);
  const [busy, setBusy] = useState('');
  const [shared, setShared] = useState<LibraryPack[] | null>(null);
  useEffect(() => { let on = true; void sharedPacks().then((l) => { if (on) setShared(l); }); return () => { on = false; }; }, []);
  const close = () => { s.set({ dialog: null }); onClose?.(); };
  if (!s.world) return null;
  const kinds = kindsOf(s.world);
  const rank = (e: { starter?: boolean; changed?: boolean }) => (!e.starter ? 0 : e.changed ? 1 : 2);
  /** (flatcity-23) An entry clicked: its tool comes in hand with it ready, and the library closes. */
  const take = (patch: Partial<typeof s.flatTool>) => { takeStep(patch.step!); s.set({ tool: 'build', flatTool: { ...s.flatTool, ...patch }, dialog: null }); onClose?.(); };
  const pickKind = (block: string, id: string) => {
    const ft = s.flatTool;
    if (block === 'road') take({ step: 'roads', roads: { ...ft.roads, mode: 'road', cls: id, width: roadClass(id).width } });
    else if (block === 'area') take({ step: 'land', land: { cover: id } });
    else if (block === 'building') take({ step: 'buildings', buildings: { ...ft.buildings, mode: 'draw', cls: id } });
    else take({ step: 'names', names: { ...ft.names, nk: id } });
  };
  const stamps = myStamps(s.world), layouts = myLayouts(s.world), recipes = myRecipes(s.world), lists = nameLists(s.world), looks = myLooks(s.world);
  const starts = myStarts(s.world), pictures = myPictures(s.world);
  const own = packOf(s.world, 'Library').kinds.length + stamps.length + layouts.length + recipes.length + lists.length + looks.length + starts.length + pictures.length;
  const flatNow = flatOf(s.world.get('map_space', s.spaceId));
  /** (D646) The pack with the pictures it uses; a picture that could not be read is said. */
  const withFiles = async (name: string): Promise<Pack | null> => {
    setBusy('Gathering the pictures…');
    try {
      const { pack, missing } = await packWithFiles(s.world!, name);
      if (missing) s.toast(`${missing} picture${missing === 1 ? '' : 's'} could not be read and ${missing === 1 ? 'is' : 'are'} not in the pack.`, 'refusal');
      return pack;
    } catch (e) { s.toast((e as Error).message, 'error'); return null; } finally { setBusy(''); }
  };
  const save = async () => {
    const name = await s.askText('Save as a pack', 'Name of the pack file', 'My library', 'Save');
    if (!name?.trim()) return;
    const pack = await withFiles(name);
    if (!pack) return;
    const blob = new Blob([JSON.stringify(pack)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name.trim().replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-') || 'library'}.mapmakerpack.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  };
  /** (D646) Into the shared library: every project sees it. */
  const saveShared = async () => {
    const name = await s.askText('Save to the shared library', 'Name of the pack (every project sees it)', 'My library', 'Save');
    if (!name?.trim()) return;
    const pack = await withFiles(name);
    if (!pack) return;
    setBusy('Saving…');
    try { await Api.saveLibraryPack(name, JSON.stringify(pack)); s.result(`Saved “${name.trim()}” in the shared library: every project sees it.`); setShared(await sharedPacks()); }
    catch (e) { s.toast(`The pack could not be saved: ${(e as Error).message}`, 'error'); } finally { setBusy(''); }
  };
  /** A pack brought in: its pictures put in the project first, then what it holds (one undo). */
  const bringIn = async (pack: Pack | null) => {
    if (!pack) { s.toast('That file is not a pack.', 'error'); return; }
    if (!pack.kinds.length && !pack.saved?.length) { s.toast('That pack is empty.', 'error'); return; }
    if (pack.files?.length) {
      if (!s.projectId) { s.toast('Open a project first.', 'refusal'); return; }
      setBusy('Bringing in the pictures…');
      try { await bringFiles(pack, s.projectId); } catch (e) { s.toast(`Its pictures could not be brought in: ${(e as Error).message}`, 'error'); return; } finally { setBusy(''); }
    }
    const r = s.execute((w) => importPack(w, pack));
    if (r) s.result(`${pack.name}: ${r.added} added${r.changed ? `, ${r.changed} brought up to date` : ''}${pack.files?.length ? `, with ${pack.files.length} picture${pack.files.length === 1 ? '' : 's'}` : ''}.`);
  };
  const bring = async (file: File | undefined) => {
    if (!file) return;
    let json: unknown = null;
    try { json = JSON.parse(await file.text()); } catch { /* not a pack */ }
    await bringIn(packFrom(json));
  };
  const bringShared = async (p: LibraryPack) => {
    setBusy('Reading the pack…');
    let text = '';
    try { text = await Api.libraryPack(p.file); } catch (e) { s.toast((e as Error).message, 'error'); return; } finally { setBusy(''); }
    await bringIn(packOfText(text));
  };
  const saveAsStart = async () => {
    const sp = s.world!.get('map_space', s.spaceId);
    const name = await s.askText('Save this map as a start', 'Name of the start (offered under Start with, for new maps)', sp?.name ?? 'My start', 'Save');
    if (!name?.trim()) return;
    const id = s.execute((w) => saveStart(w, s.spaceId, name));
    if (id) s.result(`Saved “${name.trim()}” as a start: New map › Start with.`);
  };
  return (
    <DialogFrame title="Your library" testId="flat-library" onClose={close} wide>
      <div className="flat-library">
        <p className="muted">What this project keeps of yours. Click a name to draw with it: its tool comes in hand with it ready. Kinds are made and changed in each tool's panel, under Kind; stamps with Select; layouts in the Layout tool.</p>
        <label className="check"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} data-testid="library-mine" /> Mine only</label>
        <div className="library-blocks">
          {KIND_BLOCKS.map((b) => {
            // (flatcity-97) The user's own kinds first, then those they changed, then the app's.
            const all = [...kinds.by[b.id].values()].filter((e) => !e.into && (!mine || !e.starter || e.changed)).map((e, i) => ({ e, i })).sort((a, z) => rank(a.e) - rank(z.e) || a.i - z.i).map((x) => x.e);
            return (
              <div key={b.id} className="library-block" data-testid={`library-${b.id}`}>
                <h4>{b.id === 'road' ? 'Roads and lines' : b.name}</h4>
                {all.length === 0 && <div className="muted">None of your own yet.</div>}
                {all.map((e) => (
                  <div key={e.kind.id} className={`library-kind ${e.gone ? 'gone' : ''}`}>
                    {e.gone ? <span className="library-name">{e.kind.name}</span> : <button className="small link library-name" onClick={() => pickKind(b.id, e.kind.id)} title="Draw with it: its tool comes in hand with this kind" data-testid={`library-use-${b.id}-${e.kind.id}`}>{e.kind.name}</button>}
                    <span className="muted small">{e.gone ? 'deleted' : !e.starter ? 'yours' : e.changed ? 'changed by you' : ''}</span>
                    {e.gone && <button className="small link" onClick={() => s.execute((w) => restoreKind(w, b.id, e.kind.id))}>Bring back</button>}
                  </div>
                ))}
              </div>
            );
          })}
          <div className="library-block" data-testid="library-stamps">
            <h4>Stamps</h4>
            {stamps.length === 0 && <div className="muted">None yet{'\u00a0'}<Help text="Choose things with Select (Shift and a box), then &quot;Save as a stamp&quot;." /></div>}
            {stamps.map((m) => (
              <div key={m.id} className="library-kind">
                <button className="small link library-name" onClick={() => take({ step: 'stamp', stamp: { ...s.flatTool.stamp, id: m.id } })} title="Place it: Copies comes in hand holding it" data-testid={`library-use-stamp-${m.id}`}>{m.name}</button>
                <span className="muted small">{m.count.toLocaleString('en')} thing{m.count === 1 ? '' : 's'}, {Math.round(m.w).toLocaleString('en')} × {Math.round(m.h).toLocaleString('en')} m</span>
                <button className="small link" onClick={() => s.execute((w) => deleteStamp(w, m.id))} data-testid={`library-stamp-delete-${m.id}`}>Delete</button>
              </div>
            ))}
          </div>
          <div className="library-block" data-testid="library-layouts">
            <h4>Layouts</h4>
            {layouts.length === 0 && <div className="muted">None yet{'\u00a0'}<Help text="Made in the Layout tool with &quot;Save as my layout&quot;." /></div>}
            {layouts.map((m) => (
              <div key={m.id} className="library-kind">
                <button className="small link library-name" onClick={() => { const l = s.flatTool.layout; take({ step: 'layout', layout: { ...l, id: m.ask.id, numbers: { ...l.numbers, [m.ask.id]: { ...l.numbers[m.ask.id], ...m.ask.numbers } }, main: m.ask.main, wide: m.ask.wide, cover: m.ask.cover, steep: m.ask.steep, seed: m.ask.seed } }); }} title="Lay it out: the Layout tool comes in hand with it" data-testid={`library-use-layout-${m.id}`}>{m.name}</button>
                <span className="muted small">{layoutKind(m.ask.id).name}</span>
                <button className="small link" onClick={() => s.execute((w) => deleteLayout(w, m.id))} data-testid={`library-layout-delete-${m.id}`}>Delete</button>
              </div>
            ))}
          </div>
          <div className="library-block" data-testid="library-recipes">
            <h4>Fill templates</h4>
            {recipes.length === 0 && <div className="muted">None yet{'\u00a0'}<Help text="Made in the Fill tool with &quot;Save as my template&quot;." /></div>}
            {recipes.map((m) => (
              <div key={m.id} className="library-kind">
                <button className="small link library-name" onClick={() => take({ step: 'fill', fill: { ...s.flatTool.fill, template: `my:${m.id}`, recipe: { ...m.recipe }, seed: 1 } })} title="Fill with it: the Fill tool comes in hand with this template" data-testid={`library-use-recipe-${m.id}`}>{m.name}</button>
                <span className="muted small">{STANDS.find((x) => x.id === m.recipe.stand)?.name}</span>
                <button className="small link" onClick={() => s.execute((w) => deleteRecipe(w, m.id))} data-testid={`library-recipe-delete-${m.id}`}>Delete</button>
              </div>
            ))}
          </div>
          <div className="library-block" data-testid="library-names">
            <h4>Lists of names</h4>
            {lists.length === 0 && <div className="muted">None yet{'\u00a0'}<Help text="In the Names tool, write a list and keep it." /></div>}
            {lists.map((m) => (
              <div key={m.id} className="library-kind">
                <button className="small link library-name" onClick={() => take({ step: 'names', names: { ...s.flatTool.names, list: m.id } })} title="Name with it: Names comes in hand with this list" data-testid={`library-use-names-${m.id}`}>{m.name}</button>
                <span className="muted small">{m.names.length.toLocaleString('en')} names</span>
                <button className="small link" onClick={() => s.execute((w) => deleteNameList(w, m.id))} data-testid={`library-names-delete-${m.id}`}>Delete</button>
              </div>
            ))}
          </div>
          <div className="library-block" data-testid="library-looks">
            <h4>Looks</h4>
            {looks.length === 0 && <div className="muted">None yet{'\u00a0'}<Help text="Made with &quot;Colours…&quot; beside Look at the top." /></div>}
            {looks.map((m) => (
              <div key={m.id} className="library-kind">
                <button className="small link library-name" onClick={() => { s.execute((wd) => setFlat(wd, s.spaceId, { look: m.base, own: m.id }, 'Change the look')); }} title="Show this map in it" data-testid={`library-use-look-${m.id}`}>{m.name}</button>
                <span className="muted small">{Object.keys(m.colours).length} changed</span>
                <button className="small link" onClick={() => s.execute((w) => deleteLook(w, m.id))} title="The maps drawn in it show the look it was made from" data-testid={`library-look-delete-${m.id}`}>Delete</button>
              </div>
            ))}
          </div>
          <div className="library-block" data-testid="library-starts">
            <h4>Starts</h4>
            {starts.length === 0 && <div className="muted">None yet{'\u00a0'}<Help text="A map of yours, saved with &quot;Save this map as a start…&quot; below; offered for new maps under Start with." /></div>}
            {starts.map((m) => (
              <div key={m.id} className="library-kind">
                <span className="library-name" title="Offered for new maps: New map › Start with">{m.name}</span>
                <span className="muted small">{formatLength(m.w, flatNow?.unit ?? UNITS[0])} × {formatLength(m.h, flatNow?.unit ?? UNITS[0])}, {m.n.toLocaleString('en')} thing{m.n === 1 ? '' : 's'}</span>
                <button className="small link" onClick={() => s.execute((w) => deleteStart(w, m.id))} data-testid={`library-start-delete-${m.id}`}>Delete</button>
              </div>
            ))}
          </div>
          <div className="library-block" data-testid="library-pictures">
            <h4>Pictures</h4>
            {pictures.length === 0 && <div className="muted">None yet{'\u00a0'}<Help text="Choose a picture on the map, then &quot;Keep in the library&quot; in its settings." /></div>}
            {pictures.map((m) => (
              <div key={m.id} className="library-kind">
                <button className="small link library-name" onClick={() => take({ step: 'pictures', pictures: { ...s.flatTool.pictures, file: m.file } })} title="Place it: Pictures comes in hand holding it" data-testid={`library-use-picture-${m.id}`}><img className="library-thumb" src={assetUrl(m.file)} alt="" />{m.name}</button>
                <button className="small link" onClick={() => s.execute((w) => deletePicture(w, m.id))} title="Out of the library; the pictures on maps stay" data-testid={`library-picture-delete-${m.id}`}>Delete</button>
              </div>
            ))}
          </div>
        </div>
        <div className="library-shared" data-testid="library-shared">
          <h4>Shared library <span className="muted small">every project sees it</span></h4>
          {shared === null ? <div className="muted">Looking…</div> : shared.length === 0 ? <div className="muted">Nothing there yet{'\u00a0'}<Help text="&quot;Save to the shared library…&quot; puts all of yours there; packs dropped in its folder show here too." /></div> : shared.map((p) => (
            <div key={p.file} className="library-kind" data-testid={`library-shared-${p.file}`}>
              <span className="library-name">{p.name}</span>
              <span className="muted small">{p.bad ? 'cannot be read' : packSummary(p)}</span>
              {!p.bad && <button className="small" disabled={!!busy} onClick={() => void bringShared(p)} title="Adds what it holds to this project; ones this project has are updated" data-testid={`library-shared-bring-${p.file}`}>Bring in</button>}
            </div>
          ))}
          <button className="small link" onClick={() => void Api.showLibraryFolder().catch((e) => s.toast((e as Error).message, 'error'))} title="Packs put in this folder show here, in every project" data-testid="library-shared-folder">Show the folder</button>
        </div>
        {busy && <p className="muted" data-testid="library-busy">{busy}</p>}
        <div className="modal-actions">
          <button disabled={!flatNow} onClick={() => void saveAsStart()} title={flatNow ? 'This map, whole, as a start for new maps (New map › Start with); it travels in packs' : 'Open a flat map to save it as a start'} data-testid="library-save-start">Save this map as a start…</button>
          <label className="file-button" title="Adds what a pack holds; ones this project has are updated">Bring in a pack…<input type="file" accept=".json,application/json" onChange={(e) => { void bring(e.target.files?.[0]); e.target.value = ''; }} data-testid="library-bring" /></label>
          <button disabled={!own || !!busy} onClick={() => void save()} title={own ? 'All of yours (kinds, stamps, layouts, looks, starts, pictures…) in one file with the pictures they use, for other projects' : 'Nothing of your own to save yet'} data-testid="library-save">Save as a pack…</button>
          <button disabled={!own || !!busy} onClick={() => void saveShared()} title={own ? 'All of yours into the shared library, which every project sees' : 'Nothing of your own to save yet'} data-testid="library-save-shared">Save to the shared library…</button>
          <button onClick={close}>Done</button>
        </div>
      </div>
    </DialogFrame>
  );
}

/** What a pack of the shared library holds, in a few words. */
function packSummary(p: LibraryPack): string {
  const names: Record<string, [string, string]> = { stamp: ['stamp', 'stamps'], layout: ['layout', 'layouts'], recipe: ['fill template', 'fill templates'], names: ['list of names', 'lists of names'], look: ['look', 'looks'], start: ['start', 'starts'], picture: ['picture', 'pictures'] };
  const bits = [...(p.kinds ? [`${p.kinds} kind${p.kinds === 1 ? '' : 's'}`] : []), ...Object.entries(p.saved).map(([b, n]) => `${n} ${(names[b] ?? [b, b])[n === 1 ? 0 : 1]}`)];
  return bits.join(', ') || 'empty';
}
