// Style mode of a star map: how the map is drawn. On the left the theme in use and the categories of
// settings; on the right the settings of the chosen category, or, when a star, a group or a power is
// selected, what that one thing changes for itself. Every control is made from the one list of
// settings (star-look/fields.ts), shows where its value comes from, and can hand it back.
import { Fragment, useEffect, useRef, useState } from 'react';
import { useStore, store } from '../store.ts';
import { Help } from '../components/Help.tsx';
import { NumberField, powersOf } from './StarPanels.tsx';
import { TextField } from './StarInspector.tsx';
import { shownStars } from '../../render-engine/stars.ts';
import { starMapSettings, STAR_MAP_MIN_RADIUS_LY, STAR_MAP_MAX_RADIUS_LY, DEPTH_FOR, SLAB_MIN_REACH, SLAB_MAX_REACH, SLAB_MAX_HEIGHT, type StarMapSettings } from '../../world-model/star-map.ts';
import type { Star } from '../../world-model/stars.ts';
import { isPower } from '../../star-borders/settings.ts';
import {
  mapLook, themeLibrary, themeList, galleryGroups, findTheme, shownValue, withValues, ownValues, countOwn, scopeFields, themeFileText, readThemeFile,
  FROM_WORDS, THEME_FILE_EXTENSION, type MapLook, type LookScope, type Theme, type StarKind,
} from '../../star-look/look.ts';
import { CATEGORIES, FIELDS, FONTS, fontCss, fieldInUse, fieldOffered, categoryShown, showValue, type CategoryId, type LookField, type LookValue } from '../../star-look/fields.ts';
import { PALETTES, paletteColours, alikePairs, SIGHT_WORDS } from '../../star-look/colour.ts';
import { routeScene, routeTypesOf, routeTypeName, routeTitle } from '../../world-model/routes.ts';
import { placeTitle, regionTitle } from './Routes.tsx';
import * as cmd from '../../domain/commands.ts';
import { Icon, type IconName } from '../components/Icon.tsx';
import { SpacePanel, SpacePageRow, SPACE_PAGE, drawsDeepSpace, tryLook, endTry } from './SpacePanel.tsx';
import { queuePicture, drawSmallPicture } from './space-picture.ts';
import { cloudSizeFor, regionFieldFor } from '../../star-look/space-fields.ts';

const CAT_ICONS: Record<CategoryId, IconName> = { dust: 'cloud', light: 'sun', lens: 'eye', background: 'picture', grid: 'grid', stars: 'stars', names: 'text', territory: 'half', routes: 'curve', places: 'key', legend: 'list', depth: 'depth', motion: 'arrow-right' };

/** Choices for hiding faint stars (by absolute magnitude; the Sun is 4.85). */
const STAR_LIMITS: Array<{ value: number | null; name: string }> = [
  { value: null, name: 'Every star' },
  { value: 12, name: 'Without the faintest dwarfs' },
  { value: 9, name: 'Brighter stars only' },
  { value: 6, name: 'Sun-like and brighter' },
];

/** What an item's settings are worked out with: a star's rank and groups, a route's kind. */
type ItemFacts = { rank?: number; groups?: string[]; type?: string };
type LookSort = 'star' | 'power' | 'route' | 'place' | 'region';

const KIND_TABS: Array<{ id: 'all' | StarKind; name: string; hint: string }> = [
  { id: 'all', name: 'All stars', hint: 'Every star, unless something more particular says otherwise' },
  { id: 'major', name: 'Major stars', hint: 'Only stars ranked major' },
  { id: 'capital', name: 'Capitals', hint: 'Only stars ranked capital' },
];

function useLook() {
  const s = useStore();
  const space = s.world!.get('map_space', s.spaceId)!;
  const saved = mapLook(space);
  const look = s.lookPreview ?? saved;
  const library = themeLibrary(s.world!);
  return { s, space, saved, look, library, theme: findTheme(look.theme, look, library) };
}

// ---------------------------------------------------------------- one control

interface ControlProps {
  field: LookField;
  /** The levels the control writes to: one, or (several stars selected) each star. */
  scopes: LookScope[];
  star?: ItemFacts;
  /** (D6012) Another, shorter label than the setting's own (the short list of Deep space). */
  label?: string;
}

/** One setting: its control, its value in words, where the value comes from, and a way to hand it back. */
export function Control({ field, scopes, star, label }: ControlProps) {
  const { s, saved, look, library } = useLook();
  const scope = scopes[0];
  const shown = shownValue(look, library, scope, field.key, star);
  const [live, setLive] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // A colour is tried while the picker is moved and saved once it has rested a moment.
  const pickColour = (c: string) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { timer.current = null; write(c); }, 350);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const write = (v: LookValue | undefined) => {
    endTry();
    if (store.lookPreview) store.lookPreview = null;
    if (scopes.length > 1) s.execute((w) => cmd.setStarsLook(w, s.spaceId, scopes.map((x) => (x as { id: string }).id), { [field.key]: v }));
    else s.execute((w) => cmd.setLook(w, s.spaceId, scope, { [field.key]: v }));
  };
  const tryIt = (v: LookValue) => {
    try {
      let next: MapLook = saved;
      for (const sc of scopes) next = withValues(next, sc, { [field.key]: v });
      // (D6012) Shown at once, coarsely where the look is Deep space; a newer value replaces one not yet drawn.
      tryLook(next);
    } catch { /* an unusable value is simply not tried */ }
  };
  const id = `look-${field.key}`;
  const v = shown.value;
  const from = shown.own ? (scope.level === 'map' ? 'Changed for this map. ' : 'Set here. ') : scope.level === 'map' ? '' : `${FROM_WORDS[shown.from]}. `;
  const title = `${field.hint}.${from ? `\n${from.trim()}` : ''}`;
  const reset = shown.own
    ? <button className="look-reset icon-only" title={scope.level === 'map' ? 'Reset: back to the theme’s value' : 'Reset: back to what it would be without this'} onClick={() => write(undefined)} data-testid={`${id}-reset`}><Icon name="reset" /></button>
    : <span className="look-reset none" />;
  let body: React.ReactNode;
  if (field.type === 'num') {
    const n = live ?? (typeof v === 'number' ? v : 0);
    const save = () => {
      if (live === null) return;
      const was = shownValue(saved, library, scope, field.key, star).value, now = live;
      setLive(null);
      if (now !== was) write(now); else { endTry(); if (store.lookPreview) store.set({ lookPreview: null }); }
    };
    body = (
      <>
        <input type="range" min={field.min} max={field.max} step={field.step} value={n}
          onChange={(e) => { const x = Number(e.target.value); setLive(x); tryIt(x); }} onPointerUp={save} onKeyUp={save} onBlur={save} data-testid={id} />
        <span className="look-value">{showValue(field, n)}</span>
      </>
    );
  } else if (field.type === 'bool') {
    body = <input type="checkbox" checked={v === true} onChange={(e) => write(e.target.checked)} data-testid={id} />;
  } else if (field.type === 'color') {
    const empty = v === '';
    body = (
      <>
        <input type="color" className={empty ? 'unset' : ''} value={empty ? '#888888' : String(v)} onChange={(e) => { const c = e.target.value; tryIt(c); pickColour(c); }} data-testid={id} />
        {/* (starmap-97) The swatch shows the colour: its code only in the tip. */}
        <span className="look-value" title={empty ? undefined : String(v)}>{empty ? 'By rule' : ''}</span>
      </>
    );
  } else if (field.type === 'font') {
    body = (
      <select value={String(v)} onChange={(e) => write(e.target.value)} style={{ fontFamily: fontCss(v) }} data-testid={id}>
        {FONTS.map((f) => <option key={f.id} value={f.id} style={{ fontFamily: f.css }}>{f.name}</option>)}
      </select>
    );
  } else {
    body = (
      <select value={String(v)} onChange={(e) => write(e.target.value)} data-testid={id}>
        {field.options!.map((o) => <option key={o[0]} value={o[0]}>{o[1]}</option>)}
      </select>
    );
  }
  return (
    <div className={`look-row ${field.type}${shown.own ? ' own' : ''}`} title={title} data-testid={`${id}-row`}>
      <span className="look-label">{shown.own && <span className="look-dot" />}{label ?? field.label}</span>
      {body}
      {reset}
    </div>
  );
}

/** The controls of some settings, under the headings they are declared with. Settings that do nothing at present (the colour of a nebula that is switched off) are left out. */
function Controls({ fields, scopes, star, more }: { fields: LookField[]; scopes: LookScope[]; star?: ItemFacts; more: boolean }) {
  const { look, library } = useLook();
  const get = (key: string) => shownValue(look, library, scopes[0], key, star).value;
  const own = ownValues(look, scopes[0]);
  const list = fields.filter((f) => (more || !f.more || own[f.key] !== undefined) && fieldInUse(f, get) && fieldOffered(f));
  const groups: string[] = [];
  for (const f of list) if (!groups.includes(f.group)) groups.push(f.group);
  return (
    <>
      {groups.map((g) => (
        <div key={g} className="look-group">
          <h4>{g}</h4>
          {list.filter((f) => f.group === g).map((f) => <Control key={f.key} field={f} scopes={scopes} star={star} />)}
        </div>
      ))}
    </>
  );
}

function MoreButton({ fields }: { fields: LookField[] }) {
  const s = useStore();
  const hidden = fields.filter((f) => f.more).length;
  if (!hidden) return null;
  return <button className="link" onClick={() => s.set({ styleMore: !s.styleMore })} data-testid="style-more">{s.styleMore ? 'Fewer settings' : `More settings (${hidden})`}</button>;
}

// ---------------------------------------------------------------- pictures of themes

/** The map as it stands, drawn with a theme: what choosing the theme would give. Drawn one after another, so the gallery opens at once. */
function ThemePicture({ theme }: { theme: Theme }) {
  const s = useStore();
  const ref = useRef<HTMLCanvasElement | null>(null);
  const revision = s.world!.revision;
  useEffect(() => {
    let alive = true;
    // (D6012) A theme in Deep space gets a true small picture of it (space-picture.ts); every other theme is drawn as ever.
    queuePicture(() => {
      const c = ref.current;
      if (!alive || !c) return;
      if (drawSmallPicture(c, { width: 480, height: 270, theme })) c.dataset.drawn = theme.id;
    });
    return () => { alive = false; };
  }, [theme, revision, s.spaceId, s.fontsLoaded]);
  return <canvas ref={ref} className="theme-picture" width={480} height={270} data-testid={`theme-picture-${theme.id}`} />;
}

function saveTextFile(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Every theme the map can use, each as a picture of this very map. */
export function ThemeGallery() {
  const { s, saved, library } = useLook();
  const themes = themeList(library);
  const changes = countOwn(saved, { level: 'map' });
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const close = () => s.set({ dialog: null });
  /**
   * (D6012) A theme chosen. A shipped look in Deep space is fitted to the map as it is put on it: the size of its
   * clouds is set once from the map's own size, and is the user's number from then on. A map that has the look
   * already keeps its number, and a theme of the user's own keeps the number it was saved with.
   */
  const choose = (t: Theme) => {
    if (saved.theme === t.id && !changes) return;
    const radius = starMapSettings(s.world!.get('map_space', s.spaceId))?.radiusLy ?? 50;
    const fitted = t.builtin && t.values['space.kind'] === 'deep' ? (saved.theme === t.id ? saved.set['dust.size'] ?? t.values['dust.size'] : cloudSizeFor(radius)) : undefined;
    s.execute((w) => {
      const a = cmd.applyTheme(w, s.spaceId, t.id);
      if (fitted === undefined || fitted === t.values['dust.size']) return a;
      // (Both as one step: one Undo takes the theme and its fitted cloud size back together.)
      const b = cmd.setLook(w, s.spaceId, { level: 'map' }, { 'dust.size': fitted });
      return { ...a, diffs: [...a.diffs, ...b.diffs] };
    });
  };
  const addFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const theme = readThemeFile(await file.text());
      const id = s.execute((w) => cmd.importTheme(w, s.spaceId, theme));
      if (id) s.result(`The theme "${findTheme(id, mapLook(store.world!.get('map_space', store.spaceId)), themeLibrary(store.world!)).name}" was added. Click it to use it.`);
    } catch (e) { s.toast((e as Error).message, 'error'); }
    if (fileRef.current) fileRef.current.value = '';
  };
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="modal gallery" data-testid="theme-gallery">
        <div className="modal-head"><h2>Themes</h2><button className="close icon-only" onClick={close} title="Close"><Icon name="close" /></button></div>
        <p className="muted">Each picture is this map, as it stands, drawn with that theme. Click one to use it. {changes > 0 ? <>The {changes === 1 ? 'one change' : `${changes} changes`} you made to the present theme {changes === 1 ? 'goes' : 'go'} with it (Undo brings {changes === 1 ? 'it' : 'them'} back); what you set for single stars, groups and powers stays.</> : <>What you set for single stars, groups and powers stays.</>}</p>
        {galleryGroups(themes).map((g) => (<Fragment key={g.id}>
        {g.title && <h3 className="theme-family" data-testid={`theme-family-${g.id}`}>{g.title}</h3>}
        <div className="theme-grid">
          {g.themes.map((t) => (
            <div key={t.id} className={`theme-card${saved.theme === t.id ? ' on' : ''}`} data-testid={`theme-${t.id}`}>
              <button className="theme-pick" onClick={() => choose(t)} title={`Use "${t.name}"`} data-testid={`theme-use-${t.id}`}>
                <ThemePicture theme={t} />
              </button>
              <div className="theme-name">
                {renaming === t.id
                  ? <TextField value={t.name} onCommit={(name) => { s.execute((w) => cmd.renameTheme(w, t.id, name)); setRenaming(null); }} focusKey={1} testId="theme-rename-box" />
                  : <b>{t.name}</b>}
                {saved.theme === t.id && <span className="tag">In use{changes ? ', changed' : ''}</span>}
                {!t.builtin && <span className="tag mine">Yours</span>}
              </div>
              <div className="muted theme-note">{t.note || ''}</div>
              <div className="theme-actions">
                <button className="link" onClick={() => saveTextFile(`${t.name.replace(/[^\w\- ]+/g, '').trim() || 'theme'}.${THEME_FILE_EXTENSION}`, themeFileText(t))} title="To use in another project, or to share" data-testid={`theme-file-${t.id}`}>Save to a file</button>
                {!t.builtin && <button className="link" onClick={() => setRenaming(t.id)} data-testid={`theme-rename-${t.id}`}>Rename</button>}
                {!t.builtin && <button className="link" onClick={() => s.execute((w) => cmd.deleteTheme(w, t.id))} data-testid={`theme-delete-${t.id}`}>Delete</button>}
              </div>
            </div>
          ))}
        </div>
        </Fragment>))}
        <div className="modal-actions">
          <input ref={fileRef} type="file" accept={`.${THEME_FILE_EXTENSION},.json`} style={{ display: 'none' }} onChange={(e) => addFile(e.target.files?.[0])} data-testid="theme-file-input" />
          <button onClick={() => fileRef.current?.click()} data-testid="theme-add-file">Add a theme from a file…</button>
          <button onClick={close} data-testid="theme-gallery-done">Done</button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the left side: theme and categories

/** The theme in use, with the ways to change it and to keep the present look as a theme of one's own. */
function ThemeCard() {
  const { s, saved, theme } = useLook();
  const changes = countOwn(saved, { level: 'map' });
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const save = () => {
    if (!name.trim()) return;
    const id = s.execute((w) => cmd.saveTheme(w, s.spaceId, name));
    if (id) { setNaming(false); setName(''); s.result('Saved. Every star map here can use it.'); }
  };
  const chips = ['background.colour', 'background.edge', 'grid.colour', 'names.colour', 'stars.markColour', 'lanes.colour'].map((k) => String(saved.set[k] ?? theme.values[k]));
  return (
    <section className="section theme-box" data-testid="theme-card">
      <div className="section-head"><span>Theme</span></div>
      <div className="world-options">
        <div className="theme-now">
          <div><b data-testid="theme-current">{theme.name}</b>{!theme.builtin && <span className="tag mine">Yours</span>}</div>
          <div className="chips">{chips.map((c, i) => <span key={i} className="swatch" style={{ background: c }} />)}</div>
        </div>
        <div className="muted small">{theme.note}</div>
        {changes > 0 && (
          <div className="small" data-testid="theme-changes">
            <span className="look-dot" /> {changes === 1 ? 'One setting changed' : `${changes} settings changed`} on this map ·{' '}
            <button className="link" onClick={() => s.execute((w) => cmd.applyTheme(w, s.spaceId, saved.theme))} title="Take back every change made to the theme on this map" data-testid="theme-reset"><Icon name="reset" size={12} /> Reset to the theme</button>
          </div>
        )}
        <div className="buttons">
          <button className="primary" onClick={() => s.set({ dialog: 'themes' })} data-testid="theme-change">Change theme…</button>
          <button onClick={() => { setNaming(!naming); setName(''); }} title="Keep this look as a theme for this project's star maps" data-testid="theme-save">Save as my theme…</button>
        </div>
        {naming && (
          <div className="row-form">
            <input autoFocus value={name} placeholder="A name for the theme" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setNaming(false); }} data-testid="theme-save-name" />
            <button className="primary" disabled={!name.trim()} onClick={save} data-testid="theme-save-ok">Save</button>
          </div>
        )}
      </div>
    </section>
  );
}

/** What has a look of its own on this map: stars, groups and powers, each a click away. */
function OwnLooks() {
  const { s, saved } = useLook();
  const scene = s.scene;
  const rows: Array<{ key: string; name: string; n: number; pick: () => void; scope: LookScope }> = [];
  for (const id of Object.keys(saved.groups)) { const g = scene.groupById.get(id); if (g) rows.push({ key: `g${id}`, name: `Group: ${g.name}`, n: countOwn(saved, { level: 'group', id }), pick: () => s.set({ selection: { kind: 'starGroup', id } }), scope: { level: 'group', id } }); }
  for (const id of Object.keys(saved.powers)) { const e = s.world!.get('entity', id); if (e) rows.push({ key: `p${id}`, name: e.name, n: countOwn(saved, { level: 'power', id }), pick: () => s.set({ selection: { kind: 'entity', id } }), scope: { level: 'power', id } }); }
  for (const id of Object.keys(saved.stars)) { const st = scene.byId.get(id); if (st) rows.push({ key: `s${id}`, name: st.name, n: countOwn(saved, { level: 'star', id }), pick: () => s.selectStars([id]), scope: { level: 'star', id } }); }
  const things = routeScene(s.world!, s.spaceId);
  const types = routeTypesOf(starMapSettings(s.world!.get('map_space', s.spaceId))?.routeTypes ?? []);
  for (const id of Object.keys(saved.routeKinds)) { if (types.some((t) => t.id === id) && countOwn(saved, { level: 'routeKind', id })) rows.push({ key: `k${id}`, name: `Every ${routeTypeName(types, id).toLowerCase()}`, n: countOwn(saved, { level: 'routeKind', id }), pick: () => s.set({ selection: null, styleCat: 'routes', styleRouteKind: id }), scope: { level: 'routeKind', id } }); }
  for (const id of Object.keys(saved.routes)) { const r = things.routeById.get(id); if (r) rows.push({ key: `r${id}`, name: `Route: ${routeTitle(r, scene.byId)}`, n: countOwn(saved, { level: 'route', id }), pick: () => s.set({ selection: { kind: 'route', id } }), scope: { level: 'route', id } }); }
  for (const id of Object.keys(saved.places)) { const p = things.placeById.get(id); if (p) rows.push({ key: `p${id}`, name: placeTitle(p), n: countOwn(saved, { level: 'place', id }), pick: () => s.set({ selection: { kind: 'place', id } }), scope: { level: 'place', id } }); }
  for (const id of Object.keys(saved.regions)) { const r = things.regionById.get(id); if (r) rows.push({ key: `e${id}`, name: regionTitle(r), n: countOwn(saved, { level: 'region', id }), pick: () => s.set({ selection: { kind: 'region', id } }), scope: { level: 'region', id } }); }
  return (
    <section className="section" data-testid="own-looks">
      <div className="section-head"><span>Looks of their own</span><span className="count">{rows.length || ''}</span></div>
      <div className="section-body">
        {rows.slice(0, 60).map((r) => (
          <div key={r.key} className="row" onClick={r.pick} data-testid="own-look-row">
            <span className="grow">{r.name}</span><span className="muted">{r.n}</span>
            <button className="small" title="Take its own look away" onClick={(e) => { e.stopPropagation(); s.execute((w) => cmd.clearLook(w, s.spaceId, [r.scope])); }}>Reset</button>
          </div>
        ))}
        {rows.length > 60 && <div className="muted pad">…and {rows.length - 60} more.</div>}
        {!rows.length && <div className="muted pad">None yet.</div>}
      </div>
    </section>
  );
}

/** The maps whose settings have been opened on the first page of Deep space in this sitting (after that the page last chosen stays). */
const firstPageShown = new Set<string>();

export function StyleLists() {
  const { s, saved, look, theme } = useLook();
  // (D6005) Deep space's categories are listed only while the look draws it.
  const shownGet = (key: string) => look.set[key] ?? theme.values[key];
  const deep = drawsDeepSpace(shownGet);
  // (D6012) A map in Deep space opens its settings on the look's first page, once: the moods and the short list.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || !deep) return;
    opened.current = true;
    if (!firstPageShown.has(s.spaceId) && store.styleCat === 'background') { firstPageShown.add(s.spaceId); s.set({ styleCat: SPACE_PAGE }); }
  }, [deep, s.spaceId]);
  const picked = !s.selection || !['stars', 'starGroup', 'entity', 'route', 'place', 'region'].includes(s.selection.kind);
  const changedIn = (cat: CategoryId) => FIELDS.filter((f) => f.cat === cat && (saved.set[f.key] !== undefined || saved.kinds.major[f.key] !== undefined || saved.kinds.capital[f.key] !== undefined
    || Object.values(saved.routeKinds).some((v) => v[f.key] !== undefined))).length;
  return (
    <aside className="left" data-testid="style-left">
      <ThemeCard />
      <section className="section">
        <div className="section-head"><span>Settings</span></div>
        <div className="section-body" data-testid="style-categories">
          {deep && <SpacePageRow picked={picked} />}
          {CATEGORIES.filter((c) => categoryShown(c.id, shownGet)).map((c) => {
            const n = changedIn(c.id);
            return (
              <div key={c.id} className={`row cat${picked && s.styleCat === c.id ? ' sel' : ''}`} onClick={() => s.set({ styleCat: c.id, selection: null })} title={c.note} data-testid={`style-cat-${c.id}`}>
                <span className="cat-icon"><Icon name={CAT_ICONS[c.id]} /></span>
                <span className="grow"><span className="cat-name">{c.name}</span><span className="cat-note">{c.note}</span></span>
                {n > 0 && <span className="look-dot" title={`${n} changed on this map`} />}
              </div>
            );
          })}
        </div>
      </section>
      <OwnLooks />
      <section className="section"><div className="world-options">
      </div></section>
    </aside>
  );
}

// ---------------------------------------------------------------- the right side

/** What each category shows before its settings: the switches the map already had, in their place. */
function CategoryHead({ cat }: { cat: CategoryId }) {
  const s = useStore();
  const space = s.world!.get('map_space', s.spaceId)!;
  const cfg = starMapSettings(space)!;
  const scene = s.scene;
  const opt = (patch: Parameters<typeof cmd.setStarMapOptions>[2], label?: string) => s.execute((w) => cmd.setStarMapOptions(w, space.id, patch, label));
  const b = s.borderSettings;
  const borders = (patch: Parameters<typeof cmd.setMapBorders>[2]) => s.execute((w) => cmd.setMapBorders(w, s.layerId, patch));
  if (cat === 'grid') return (
    <div className="look-group">
      <label className="check" title="Rings, squares or hexagons: choose under Kind"><input type="checkbox" data-testid="star-grid-toggle" checked={cfg.grid} onChange={(e) => opt({ grid: e.target.checked })} /> Show the grid</label>
      {/* (starmap-58) How far the map reaches is the map's own size, not a look: it is set in Stars, beside the map's other facts. */}
      <button className="link" onClick={() => { s.setStarMode('stars'); s.set({ selection: null }); }} data-testid="style-radius-link" title="How far the map reaches is set with the map's facts, in Stars">The map reaches {cfg.radiusLy} light-years: change it in Stars ›</button>
    </div>
  );
  if (cat === 'stars') return (
    <div className="look-group">
      <label title="Hide faint stars for a cleaner map; major stars and capitals always show">Stars shown<select data-testid="star-faintest" value={String(cfg.faintest)} onChange={(e) => opt({ faintest: e.target.value === 'null' ? null : Number(e.target.value) })}>
        {STAR_LIMITS.map((l) => <option key={String(l.value)} value={String(l.value)}>{l.name} ({shownStars(scene, { faintest: l.value }).length})</option>)}
      </select></label>
    </div>
  );
  if (cat === 'names') return (
    <div className="look-group">
      <label className="check"><input type="checkbox" data-testid="star-names-toggle" checked={cfg.names} onChange={(e) => opt({ names: e.target.checked })} /> Write the names of stars</label>
    </div>
  );
  if (cat === 'territory') return (
    <div className="look-group">
      <label className="check" title="Names of powers, sectors, zones and alliances"><input type="checkbox" checked={b.names} onChange={(e) => borders({ names: e.target.checked })} data-testid="look-names" /> Names on territories</label>
      <label className="check" title="In the holder's colour; a second, broken ring if occupied or disputed"><input type="checkbox" checked={b.rings} onChange={(e) => borders({ rings: e.target.checked })} data-testid="look-rings" /> Rings round held stars</label>
    </div>
  );
  if (cat === 'routes') return null;
  if (cat === 'places') return <p className="muted small">Places, text and regions are made in Stars mode, with the Place (P), Text (T) and Region (E) tools.</p>;
  if (cat === 'legend') return (
    <div className="look-group">
      <label title="Written in the title block. Empty: no title block.">Title<TextField value={cfg.title} allowEmpty onCommit={(title) => opt({ title }, 'Change the title on the map')} testId="legend-title-text" /></label>
      <label>Subtitle<TextField value={cfg.subtitle} allowEmpty onCommit={(subtitle) => opt({ subtitle }, 'Change the subtitle on the map')} testId="legend-subtitle-text" /></label>
    </div>
  );
  if (cat === 'depth') return (
    <div className="look-group">
      <label className="check" title="Writes each star's light-years above (↑) or below (↓) the map's plane">
        <input type="checkbox" data-testid="star-heights-toggle" checked={cfg.heights} onChange={(e) => opt({ heights: e.target.checked })} /> Heights after the names
      </label>
      <label className="check" title="A line from each star to its real height; dashed if below the plane">
        <input type="checkbox" data-testid="star-stalks-toggle" checked={cfg.stalks} onChange={(e) => opt({ stalks: e.target.checked })} /> Height stalks
      </label>
      <label title="Also the stars on stalks in 3D">Heights and stalks for<select data-testid="star-depth-for" value={cfg.depthFor} onChange={(e) => opt({ depthFor: e.target.value })}>
        {DEPTH_FOR.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        {scene.groups.map((g) => <option key={g.id} value={g.id}>Only “{g.name}” ({g.members.size})</option>)}
      </select></label>
      <h4>The slice of space</h4>
      <p className="muted small"><Help said text="A slice of space at a chosen height; Side view shows it from the side." label="About the slice" /></p>
      <label title="Show every star, or only the stars inside the slice: the others can be dimmed or left out altogether (their names and the routes to them go with them)">Stars outside the slice<select data-testid="star-slab" value={cfg.slab} onChange={(e) => opt({ slab: e.target.value as StarMapSettings['slab'] }, 'Change which stars the slice shows')}>
        <option value="off">Shown as ever</option>
        <option value="faint">Dimmed</option>
        <option value="hide">Left out</option>
      </select></label>
      <label className="check" title="Borders are normally worked out from every held star, wherever it lies in depth (the footprint). With this on, only held stars inside the slice claim space. Every held star keeps its ring in its holder’s colour.">
        <input type="checkbox" data-testid="star-slice-toggle" checked={cfg.slice} onChange={(e) => opt({ slice: e.target.checked }, e.target.checked ? 'Borders count only the stars in the slice' : 'Borders count every held star')} /> Borders count only the stars in the slice
      </label>
      {(cfg.slab !== 'off' || cfg.slice) && (
        <>
          <LayerSlider label="Height of the slice" hint="Where the middle of the slice lies: 0 is the map itself, above it is up, below it is down" value={cfg.slabHeight} min={-Math.max(10, cfg.radiusLy)} max={Math.max(10, cfg.radiusLy)} hardMin={-SLAB_MAX_HEIGHT} hardMax={SLAB_MAX_HEIGHT} step={0.5} onCommit={(n) => opt({ slabHeight: n }, 'Move the slice of space')} testId="star-slab-height" />
          <LayerSlider label="It reaches above and below" hint="How far the slice reaches above and below its height, in light-years" value={cfg.slabReach} min={SLAB_MIN_REACH} max={Math.max(20, cfg.radiusLy)} hardMin={SLAB_MIN_REACH} hardMax={SLAB_MAX_REACH} step={0.5} onCommit={(n) => opt({ slabReach: n }, 'Change how thick the slice is')} testId="star-slab-reach" />
          <p className="muted small" data-testid="star-slab-count">{scene.stars.filter((x) => x.visibility !== 2 && Math.abs(x.height - cfg.slabHeight) <= cfg.slabReach + 1e-9).length} of {scene.stars.filter((x) => x.visibility !== 2).length} stars lie in the layer. Turn on Side view on the map to see it from the side.</p>
        </>
      )}
    </div>
  );
  if (cat === 'motion') return <p className="muted small">For a sweeping front's bright line. Each change's effect is chosen in Territory mode.</p>;
  return null;
}

/**
 * A slider with its number beside it, for the layer's height and reach. The map follows as the slider moves; the whole
 * drag is saved as one step when it is let go (D483: a step of the borders costs some 40 ms with 300 stars, the slice on).
 */
function LayerSlider({ label, hint, value, min, max, hardMin, hardMax, step, onCommit, testId }: { label: string; hint: string; value: number; min: number; max: number; hardMin: number; hardMax: number; step: number; onCommit: (n: number) => void; testId: string }) {
  const [live, setLive] = useState<number | null>(null);
  const move = (n: number) => { setLive(n); if (n !== value) onCommit(n); };
  const save = () => setLive(null);
  return (
    <label title={hint}>{label} (light-years)
      <span className="row plain nowrap">
        <input type="range" min={min} max={max} step={step} value={Math.max(min, Math.min(max, live ?? value))} onChange={(e) => move(Number(e.target.value))} onPointerUp={save} onKeyUp={save} onBlur={save} data-testid={`${testId}-slider`} />
        <NumberField value={live ?? value} min={hardMin} max={hardMax} step={step} onCommit={onCommit} testId={testId} />
      </span>
    </label>
  );
}

/** Colours for the powers: palettes to deal out, and a warning where two powers look alike. */
function PowerColours() {
  const { s, theme } = useLook();
  const powers = powersOf(s.world!);
  const [pick, setPick] = useState(theme.palette && PALETTES.some((p) => p.id === theme.palette) ? theme.palette : PALETTES[0].id);
  const palette = PALETTES.find((p) => p.id === pick) ?? PALETTES[0];
  const scene = s.borders;
  // Neighbours matter most; with no borders worked out, every pair is checked.
  const shown = scene ? powers.filter((p) => scene.powerById.has(p.id)) : powers;
  const alike = alikePairs(shown.map((p) => ({ id: p.id, color: p.color }))).slice(0, 4);
  const name = (id: string) => s.world!.get('entity', id)?.name ?? '';
  return (
    <div className="look-group" data-testid="power-colours">
      <h4>Colours of the powers</h4>
      <div className="row-form">
        <select value={pick} onChange={(e) => setPick(e.target.value)} title={palette.note} data-testid="palette-pick">
          {PALETTES.map((p) => <option key={p.id} value={p.id}>{p.name}{theme.palette === p.id ? ' (suits this theme)' : ''}</option>)}
        </select>
        <button disabled={!powers.length} onClick={() => s.execute((w) => cmd.applyPalette(w, palette.id, powers.map((p) => p.id)))} title={!powers.length ? 'No powers yet: make one in Territory' : "Recolours every power from this palette, in list order, on every map. Undo reverts."} data-testid="palette-apply">Give to the powers</button>
      </div>
      <div className="chips">{paletteColours(palette, Math.max(powers.length, palette.colours.length)).slice(0, 14).map((c, i) => <span key={i} className="swatch" style={{ background: c }} />)}</div>
      <div className="muted small">{palette.note}.</div>
      {alike.map((p) => (
        <div key={`${p.a}|${p.b}`} className="look-warn" data-testid="alike-warning">
          <span className="swatch" style={{ background: s.world!.get('entity', p.a)?.color }} /><span className="swatch" style={{ background: s.world!.get('entity', p.b)?.color }} />
          {' '}<b>{name(p.a)}</b> and <b>{name(p.b)}</b> are hard to tell apart{p.sight === 'full' ? '' : ` for ${SIGHT_WORDS[p.sight]}`}.
        </div>
      ))}
    </div>
  );
}

function CategoryPanel() {
  const { s, saved } = useLook();
  const cat = CATEGORIES.find((c) => c.id === s.styleCat) ?? CATEGORIES[0];
  const tabs = cat.id === 'stars' || cat.id === 'names';
  const kind = tabs ? s.styleKind : 'all';
  const types = routeTypesOf(starMapSettings(s.world!.get('map_space', s.spaceId))?.routeTypes ?? []);
  const routeKind = cat.id === 'routes' && types.some((t) => t.id === s.styleRouteKind) ? s.styleRouteKind : null;
  const scope: LookScope = routeKind ? { level: 'routeKind', id: routeKind } : kind === 'all' ? { level: 'map' } : { level: 'kind', kind };
  const fields = scopeFields(scope).filter((f) => f.cat === cat.id);
  const own = countOwn(saved, scope);
  const kindName = routeKind ? routeTypeName(types, routeKind) : '';
  return (
    <div className="panel style-panel" data-testid="style-panel">
      <h3><span className="cat-icon"><Icon name={CAT_ICONS[cat.id]} /></span> {cat.name}</h3>
      <p className="muted small">{cat.note}.</p>
      {tabs && (
        <div className="seg fill" data-testid="style-kinds">
          {KIND_TABS.map((k) => <button key={k.id} className={kind === k.id ? 'on' : ''} title={k.hint} onClick={() => s.set({ styleKind: k.id })} data-testid={`style-kind-${k.id}`}>{k.name}</button>)}
        </div>
      )}
      {cat.id === 'routes' && (
        <label className="inline" title="Every route, or one kind of route on its own">Settings for
          <select value={routeKind ?? 'all'} onChange={(e) => s.set({ styleRouteKind: e.target.value })} data-testid="style-route-kind">
            <option value="all">Every route</option>
            {types.map((t) => <option key={t.id} value={t.id}>{t.name}{saved.routeKinds[t.id] && countOwn(saved, { level: 'routeKind', id: t.id }) ? ' •' : ''}</option>)}
          </select>
        </label>
      )}
      {routeKind ? <p className="muted small">What every {kindName.toLowerCase()} changes against the settings for every route. A single route’s own look wins over its kind.{own > 0 && <> · <button className="link" onClick={() => s.execute((w) => cmd.clearLook(w, s.spaceId, [scope]))} data-testid="style-route-kind-reset">Reset these {own}</button></>}</p>
        : kind === 'all' ? <CategoryHead cat={cat.id} /> : <p className="muted small">What {kind === 'capital' ? 'capitals' : 'major stars'} change against other stars. A star’s rank is set in Stars mode.{own > 0 && <> · <button className="link" onClick={() => s.execute((w) => cmd.clearLook(w, s.spaceId, [scope]))} data-testid="style-kind-reset">Reset these {own}</button></>}</p>}
      {kind === 'all' && cat.id === 'territory' && <PowerColours />}
      <Controls fields={fields} scopes={[scope]} more={s.styleMore} />
      <MoreButton fields={fields} />
      {kind === 'all' && (cat.id === 'stars' || cat.id === 'names') && <p className="muted small">To style a group, use “Style a group” above the map.</p>}
    </div>
  );
}

/** Copy and paste of a look between things of the same sort, and a reset. */
function ItemActions({ scopes, sort }: { scopes: LookScope[]; sort: LookSort }) {
  const { s, saved } = useLook();
  const own = ownValues(saved, scopes[0]);
  const n = Object.keys(own).length;
  const clip = s.lookClip?.sort === sort ? s.lookClip : null;
  return (
    <div className="buttons">
      {/* (starmap-115) A grey button says why. */}
      <button disabled={!n} title={n ? 'Copy what this one sets for itself' : 'Nothing is set here yet to copy'} onClick={() => { const clip = { sort, values: { ...own } }, rev = s.world?.revision; s.set({ lookClip: clip }); s.toast('Copied. Select another and choose Paste look.', 'info', undefined, { while: () => store.lookClip === clip && store.world?.revision === rev }); }} data-testid="look-copy">Copy look</button>
      <button disabled={!clip} onClick={() => clip && s.execute((w) => cmd.pasteLook(w, s.spaceId, clip.values, scopes))} title={clip ? undefined : 'Nothing copied yet: Copy look on another first'} data-testid="look-paste">Paste look</button>
      <button disabled={!scopes.some((sc) => countOwn(saved, sc))} onClick={() => s.execute((w) => cmd.clearLook(w, s.spaceId, scopes))} title={scopes.some((sc) => countOwn(saved, sc)) ? 'Take away everything set here' : 'Nothing is changed here yet'} data-testid="look-clear">Reset</button>
    </div>
  );
}

function StarsLookPanel({ stars }: { stars: Star[] }) {
  const { s } = useLook();
  const scene = s.scene;
  const first = stars[0];
  const groups = scene.groups.filter((g) => g.members.has(first.id)).map((g) => g.id);
  const scopes: LookScope[] = stars.map((x) => ({ level: 'star', id: x.id }));
  const fields = scopeFields(scopes[0]);
  return (
    <div className="panel style-panel" data-testid="star-look-panel">
      <h3>{stars.length === 1 ? `The look of ${first.name}` : `The look of ${stars.length} stars`}</h3>
      <div className="buttons back-top"><button className="link" onClick={() => s.set({ selection: null })} data-testid="style-back"><Icon name="arrow-left" size={12} /> Back to the map’s settings</button></div>
      <p className="muted small">{stars.length === 1 ? <Help text="Only this star; the rest comes from its groups, rank and the map." label="About this star's look" /> : `Whatever you change here is set for each of the ${stars.length} stars, as one step. The values shown are those of ${first.name}.`}</p>
      <ItemActions scopes={scopes} sort="star" />
      <Controls fields={fields} scopes={scopes} star={{ rank: first.rank, groups }} more={s.styleMore} />
      <MoreButton fields={fields} />
    </div>
  );
}

function GroupLookPanel({ id }: { id: string }) {
  const { s } = useLook();
  const g = s.scene.groupById.get(id)!;
  const scope: LookScope = { level: 'group', id };
  const fields = scopeFields(scope);
  const up = (patch: Parameters<typeof cmd.updateStarGroup>[2]) => s.execute((w) => cmd.updateStarGroup(w, id, patch));
  return (
    <div className="panel style-panel" data-testid="group-look-panel">
      <h3><span className="swatch big" style={{ background: g.color }} /> The look of “{g.name}”</h3>
      <div className="buttons back-top"><button className="link" onClick={() => s.set({ selection: null })} data-testid="style-back"><Icon name="arrow-left" size={12} /> Back to the map’s settings</button></div>
      <p className="muted small">What the {g.members.size} {g.members.size === 1 ? 'star' : 'stars'} of this group change. A group wins over a star’s rank; a single star’s own look wins over its groups.</p>
      <ItemActions scopes={[scope]} sort="star" />
      <div className="look-group">
        <h4>The group’s mark</h4>
        <label className="check"><input type="checkbox" checked={g.visible} onChange={(e) => up({ visible: e.target.checked })} /> Show on map</label>
        <label className="check"><input type="checkbox" checked={g.style.ring} onChange={(e) => up({ ring: e.target.checked })} /> Coloured ring</label>
        <div className="look-row color"><span className="look-label">Group colour</span><input type="color" value={g.color} onChange={(e) => up({ color: e.target.value })} /><span className="look-value">{g.color}</span><span className="look-reset none" /></div>
      </div>
      <Controls fields={fields} scopes={[scope]} more={s.styleMore} />
      <MoreButton fields={fields} />
    </div>
  );
}

function PowerLookPanel({ id }: { id: string }) {
  const { s, look } = useLook();
  const e = s.world!.get('entity', id)!;
  const scope: LookScope = { level: 'power', id };
  const fields = scopeFields(scope);
  const one = look.set['territory.colours'] ?? findTheme(look.theme, look, themeLibrary(s.world!)).values['territory.colours'];
  return (
    <div className="panel style-panel" data-testid="power-look-panel">
      <h3><span className="swatch big" style={{ background: e.color }} /> The look of {e.name}</h3>
      <div className="buttons back-top"><button className="link" onClick={() => s.set({ selection: null })} data-testid="style-back"><Icon name="arrow-left" size={12} /> Back to the map’s settings</button></div>
      <p className="muted small"><Help said text="Only this power, on this map; the rest follows the map's settings." label="About this power's look" /></p>
      <ItemActions scopes={[scope]} sort="power" />
      <div className="look-group">
        <h4>The power itself</h4>
        <div className="look-row color" title="Used on every map, not only this one">
          <span className="look-label">Its own colour</span>
          <input type="color" value={e.color} onChange={(ev) => s.execute((w) => cmd.updateEntity(w, id, { color: ev.target.value }))} data-testid="power-own-colour" />
          <span className="look-value">{e.color}</span><span className="look-reset none" />
        </div>
        {one === 'one' && <div className="muted small">This look colours all powers alike; use "Its colour in this look".</div>}
      </div>
      <Controls fields={fields} scopes={[scope]} more={s.styleMore} />
      <MoreButton fields={fields} />
    </div>
  );
}

/** One route, place or region: what it changes for itself. */
function ThingLookPanel({ thing }: { thing: { kind: 'route' | 'place' | 'region'; id: string } }) {
  const { s } = useLook();
  const scene = s.scene;
  const things = routeScene(s.world!, s.spaceId);
  const types = routeTypesOf(starMapSettings(s.world!.get('map_space', s.spaceId))?.routeTypes ?? []);
  const scope: LookScope = { level: thing.kind, id: thing.id };
  const route = thing.kind === 'route' ? things.routeById.get(thing.id)! : null;
  const place = thing.kind === 'place' ? things.placeById.get(thing.id)! : null;
  const region = thing.kind === 'region' ? things.regionById.get(thing.id)! : null;
  // (D6012) A region's own cloud in Deep space: only what means something for its kind (a rift does not glow).
  const fields = scopeFields(scope).filter((f) => !region || regionFieldFor(f.key, region.kind));
  const name = route ? routeTitle(route, scene.byId) : place ? placeTitle(place) : regionTitle(region!);
  const kindName = route ? routeTypeName(types, route.type).toLowerCase() : '';
  const note = route ? `What this one route changes for itself. Everything else it takes from its kind (${kindName}) and from the settings for every route.`
    : `What this one ${place ? (place.kind === 'text' ? 'piece of text' : 'place') : 'region'} changes for itself. Everything else it takes from the map’s settings (Places and regions).`;
  return (
    <div className="panel style-panel" data-testid="thing-look-panel">
      <h3>The look of {name}</h3>
      <div className="buttons back-top"><button className="link" onClick={() => s.set({ selection: null })} data-testid="style-back"><Icon name="arrow-left" size={12} /> Back to the map’s settings</button></div>
      <p className="muted small">{note}</p>
      <ItemActions scopes={[scope]} sort={thing.kind} />
      {route && <div className="buttons"><button className="link" onClick={() => s.set({ selection: null, styleCat: 'routes', styleRouteKind: route.type })} data-testid="style-route-kind-link">Style every {kindName} instead</button></div>}
      <Controls fields={fields} scopes={[scope]} star={route ? { type: route.type } : undefined} more={s.styleMore} />
      <MoreButton fields={fields} />
    </div>
  );
}

/** The page of settings chosen: a category's, or (D6012), while the look draws Deep space, its first page. */
function StylePage() {
  const { s, look, theme } = useLook();
  return s.styleCat === SPACE_PAGE && drawsDeepSpace((key) => look.set[key] ?? theme.values[key]) ? <SpacePanel /> : <CategoryPanel />;
}

export function StyleInspector() {
  const s = useStore();
  const sel = s.selection;
  const scene = s.scene;
  const stars = sel?.kind === 'stars' ? sel.ids.map((id) => scene.byId.get(id)).filter((x): x is Star => !!x) : [];
  const group = sel?.kind === 'starGroup' ? scene.groupById.get(sel.id) : undefined;
  const power = sel?.kind === 'entity' && isPower(s.world!.get('entity', sel.id)) ? sel.id : null;
  const things = routeScene(s.world!, s.spaceId);
  const thing = sel && (sel.kind === 'route' ? things.routeById.has(sel.id) : sel.kind === 'place' ? things.placeById.has(sel.id) : sel.kind === 'region' ? things.regionById.has(sel.id) : false) ? sel as { kind: 'route' | 'place' | 'region'; id: string } : null;
  return (
    <aside className="right" data-testid="style-inspector">
      {stars.length > 0 ? <StarsLookPanel stars={stars} /> : group ? <GroupLookPanel id={group.id} /> : power ? <PowerLookPanel id={power} /> : thing ? <ThingLookPanel key={thing.id} thing={thing} /> : <StylePage />}
    </aside>
  );
}

/** The strip above the map in Style mode: what is being styled, and the groups, a click away. */
export function StyleOptions() {
  const s = useStore();
  const scene = s.scene;
  const sel = s.selection;
  return (
    <div className="toolbar options" data-testid="tool-options">
      <span className="muted"><Help said text="How this map is drawn, here and in every shot and export." label="About the style" /></span>
      {scene.groups.length > 0 && (
        <label className="inline">Style a group
          <select value={sel?.kind === 'starGroup' ? sel.id : ''} onChange={(e) => s.set({ selection: e.target.value ? { kind: 'starGroup', id: e.target.value } : null })} data-testid="style-group-pick">
            <option value="">(none)</option>
            {scene.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}
