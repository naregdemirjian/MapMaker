// Looks of your own (D413): at the side, with the map in view. The app's five looks stay as they are; a look of
// yours is made from one of them, and each colour changed shows on the map at once (and on every map that uses the
// look). Kept in the library, so it goes out and in with a pack.
import { useEscapeCloses } from '../keys.ts';
import { useStore } from '../store.ts';
import { flatOf, setFlat, MARK_NAMES, type FlatLookId } from '../../domain/flat.ts';
import { LOOK_PARTS, myLook, myLooks, makeLookFor, changeLook, deleteLook, type MyLook } from '../../domain/flat-looks.ts';
import { PALETTES, paletteOf } from '../../render-engine/flat-draw.ts';
import { hexOf } from './FlatKinds.tsx';
import { Icon } from './Icon.tsx';

export const APP_LOOKS: Array<{ id: FlatLookId; name: string }> = [
  { id: 'topographic', name: 'Topographic' }, { id: 'old', name: 'Old map' }, { id: 'blueprint', name: 'Blueprint' }, { id: 'film', name: 'Film (dark)' }, { id: 'plain', name: 'Plain (as before)' },
];
const GROUPS = [...new Set(LOOK_PARTS.map((p) => p.group))];
/** How see-through a colour is (1: not at all). */
const alphaOf = (c: string) => { const m = /rgba\([^)]*,\s*([\d.]+)\s*\)$/.exec(c); return m ? Number(m[1]) : 1; };
/** A colour picked (#rrggbb), as see-through as the one it stands for. */
const withAlpha = (hex: string, like: string | undefined) => { const a = like ? alphaOf(like) : 1; return a >= 1 ? hex : `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`; };

export function FlatLookDialog() {
  const s = useStore();
  const w = s.world, f = flatOf(w?.get('map_space', s.spaceId));
  const close = () => s.set({ dialog: null });
  // (dialogs-13, D552) Esc closes it, as it does every other window.
  useEscapeCloses(close);
  if (!w || !f) return null;
  const spaceId = s.spaceId, mine = myLook(w, f.own), baseId = mine?.base ?? f.look, base = PALETTES[baseId], pal = paletteOf(w, f) as unknown as Record<string, unknown>;
  const baseName = APP_LOOKS.find((l) => l.id === baseId)?.name ?? 'Topographic';
  const make = async (from?: MyLook) => {
    const name = await s.askText('A look of your own', 'Its name (kept in your library)', from ? `${from.name} 2` : `My ${baseName.toLowerCase().replace(/ \(.*/, '')}`, 'Make it');
    if (name?.trim()) s.execute((wd) => makeLookFor(wd, spaceId, name, baseId, from?.colours ?? {}));
  };
  // (flatcity-8, D584) The colours shown at once: the first change to an app's look makes a look of the user's own from
  // it by itself, named after it (renamed later here), and the map is drawn in that.
  const autoName = () => { const stem = `My ${baseName.toLowerCase().replace(/ \(.*/, '')}`, taken = new Set(myLooks(w).map((l) => l.name)); let n = stem, i = 2; while (taken.has(n)) n = `${stem} ${i++}`; return n; };
  const set = (key: string, v: string | string[] | number | null) => {
    if (mine) s.execute((wd) => changeLook(wd, mine.id, { colours: { [key]: v } }));
    else if (v !== null) { const name = autoName(); if (s.execute((wd) => makeLookFor(wd, spaceId, name, baseId, { [key]: v } as never)) !== undefined) s.result(`Your own look "${name}" made from ${baseName}: rename it here.`); }
  };
  const changed = (key: string) => !!mine && key in mine.colours;
  const back = (key: string) => changed(key) && <button className="small link" title={`As in ${baseName}`} onClick={() => set(key, null)} data-testid={`look-back-${key}`}>as it was</button>;
  const one = (key: string, name: string, optional?: boolean, hint?: string) => {
    const now = pal[key] as string | undefined, was = (base as unknown as Record<string, string | undefined>)[key];
    return (
      <div key={key} className="look-row" title={hint}>
        <span className="look-name">{name}</span>
        {optional && !was && <input type="checkbox" checked={!!now} onChange={(e) => set(key, e.target.checked ? '#888888' : null)} data-testid={`look-on-${key}`} />}
        {now ? <input type="color" value={hexOf(now)} onChange={(e) => set(key, withAlpha(e.target.value, now))} data-testid={`look-${key}`} /> : <span className="muted small">each kind's own</span>}
        {(!optional || !!was) && back(key)}
      </div>
    );
  };
  const many = (key: 'land' | 'sea', name: string) => {
    const now = pal[key] as string[];
    return (
      <div key={key} className="look-row">
        <span className="look-name">{name}</span>
        <span className="look-many">{now.map((c, i) => <input key={i} type="color" value={hexOf(c)} onChange={(e) => set(key, now.map((x, j) => (j === i ? e.target.value : x)))} data-testid={`look-${key}-${i}`} />)}</span>
        {back(key)}
      </div>
    );
  };
  return (
    // (D536, flatcity-99) Kept within the map's own height, so it never covers the timeline below the map.
    <div className="modal-back see-through" style={viewerBox()}>
      <div className="modal flat-look" role="dialog" aria-label="The look's colours" data-testid="flat-look-dialog">
        <div className="modal-head"><h2>The look's colours</h2><button className="close icon-only" onClick={close} aria-label="Close"><Icon name="close" /></button></div>
        {!mine && <>
          <p className="muted" data-testid="look-auto-note">{baseName} is one of the app's looks and stays as it is: the first colour you change makes a look of your own from it, and this map is drawn in yours.{myLooks(w).length > 0 ? ' Yours are under Look.' : ''}</p>
          <div className="look-actions"><button className="small" onClick={() => void make()} data-testid="look-make">Make a look of my own from {baseName}…</button></div>
        </>}
        {mine && <>
          <label className="look-title">Name<input key={mine.id} defaultValue={mine.name} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== mine.name) s.execute((wd) => changeLook(wd, mine.id, { name: v })); e.target.value = myLook(s.world, mine.id)?.name ?? mine.name; }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} data-testid="look-name" /></label>
          <p className="muted">Made from {baseName}. A colour changed here shows on the map at once, and on every map drawn in this look; nothing on the maps themselves changes.</p>
          <div className="look-actions">
            <button className="small" onClick={() => void make(mine)} title="Another look of yours that begins as this one" data-testid="look-copy">Copy as a new look…</button>
            <button className="small link danger" onClick={() => { s.execute((wd) => deleteLook(wd, mine.id)); }} title={`The maps drawn in it show ${baseName} again`} data-testid="look-delete">Delete this look</button>
          </div>
        </>}
        <section className="look-group" data-testid="look-marks">
          <h4>Drawn parts</h4>
          {MARK_NAMES.map((m) => (
            <label key={m.id} className="look-row" title={m.hint}>
              <span className="look-name">{m.name}</span>
              <input type="checkbox" checked={f.marks[m.id]} onChange={(e) => s.execute((wd) => setFlat(wd, spaceId, { marks: { [m.id]: e.target.checked } }, `${m.name} ${e.target.checked ? 'on' : 'off'}`))} data-testid={`look-mark-${m.id}`} />
            </label>
          ))}
        </section>
        {GROUPS.map((g) => (
            <section key={g} className="look-group">
              <h4>{g}</h4>
              {LOOK_PARTS.filter((p) => p.group === g).map((p) => (p.key === 'land' || p.key === 'sea' ? many(p.key, p.name) : one(p.key, p.name, p.optional, p.hint)))}
              {g === 'Paper and ground' && (
                <div className="look-row" title="How strongly the light and shade of the hills show">
                  <span className="look-name">Shading</span>
                  <input type="range" min={0} max={1.5} step={0.05} value={Number(pal.shade)} onChange={(e) => set('shade', Number(e.target.value))} data-testid="look-shade" />
                  {back('shade')}
                </div>
              )}
            </section>
          ))}
      </div>
    </div>
  );
}

/** The Look chooser along the top: the app's looks, yours, and the way to their colours. */
export function LookChooser({ spaceId }: { spaceId: string }) {
  const s = useStore();
  const w = s.world, f = flatOf(w?.get('map_space', spaceId));
  if (!w || !f) return null;
  const mine = myLooks(w), now = myLook(w, f.own);
  const choose = (v: string) => {
    // (flatcity-16) The list ends with the look's colours: Look and Colours… are one control.
    if (v === '__colours') { s.set({ dialog: 'flat-look' }); return; }
    if (v.startsWith('my:')) { const l = mine.find((x) => x.id === v.slice(3)); if (l) s.execute((wd) => setFlat(wd, spaceId, { look: l.base, own: l.id }, 'Change the look')); }
    else s.execute((wd) => setFlat(wd, spaceId, { look: v as FlatLookId, own: '' }, 'Change the look'));
  };
  return (
    <>
      {/* (words-112) A ready-made set of looks is a "theme", as on star maps. */}
      <label className="inline" title="A ready-made set of colours for the whole map">Theme
        <select value={now ? `my:${now.id}` : f.look} onChange={(e) => choose(e.target.value)} data-testid="flat-look">
          {APP_LOOKS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          {mine.length > 0 && <optgroup label="Yours">{mine.map((l) => <option key={l.id} value={`my:${l.id}`}>{l.name}</option>)}</optgroup>}
          <option disabled>──────────</option>
          <option value="__colours" data-testid="flat-look-colours">Change its colours…</option>
        </select>
      </label>
      {/* (D536, flatcity-86) The chosen look's colours beside its name: paper, land, water, buildings, ink. */}
      <LookChips pal={paletteOf(w, f)} />
    </>
  );
}

/** A look's main colours as small chips (D536, flatcity-86). */
function LookChips({ pal }: { pal: ReturnType<typeof paletteOf> }) {
  const cs = [pal.paper, pal.land[Math.floor(pal.land.length / 2)] ?? pal.paper, pal.water, pal.building, pal.ink];
  return <span className="look-chips" data-testid="flat-look-chips" title="The look's colours: paper, land, water, buildings, ink">{cs.map((c, i) => <span key={i} className="swatch" style={{ background: c }} />)}</span>;
}

/** The window placed over the map alone (D536, flatcity-99): from the map's top to its bottom, scrolling within. */
function viewerBox(): React.CSSProperties | undefined {
  const r = document.querySelector('[data-testid=map-canvas]')?.getBoundingClientRect();
  if (!r || r.height < 200) return undefined;
  return { top: r.top, bottom: window.innerHeight - r.bottom, height: 'auto', ['--modal-max' as string]: `${Math.round(r.height - 24)}px` };
}
