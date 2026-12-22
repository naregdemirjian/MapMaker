// The story line's design panel (D379): everything about how a story line looks, and what is placed on it, kept in
// one order: which story line; then three pages. Look: a theme, what is shown, then each part of the look in its
// section (lines, stops, names, cards, longer events, layout, collapsing, background), each field put back to the
// theme's with one click, and a box to find a setting by name. Chosen: the event, line or thing placed that is
// chosen, its own look. Added: the pictures, notes, words and lines placed, in a list.
import { characterJourneys } from '../../domain/story-journeys.ts';
import { Help } from '../components/Help.tsx';
import { useEffect, useRef, useState } from 'react';
import { useLive, store } from '../store.ts';
import { Api } from '../api.ts';
import { assetUrl } from '../../render-engine/assets.ts';
import * as cmd from '../../domain/commands.ts';
import { storiesOf, createStory, createStoryWith, DEFAULT_PAGE, withDirection, withWrap, renameStory, deleteStory, sectionsFromEras, type StoryItem, type StoryEnd, type StorySettings, type EventLook, type LineLook, type StorySection } from '../../domain/story.ts';
import { DateField } from '../inputs.tsx';
import { instant } from '../../core-time/index.ts';
import { calendarNow } from '../calendar-now.ts';
import { calendarDefOf } from '../../world-model/world-settings.ts';
import type { World } from '../../world-model/world.ts';
import { storyNow, storyIdOf, styleOf, changeStory, previewStory, setStyle, setItem, removeItems, chosenItem } from '../story-state.ts';
import { THEMES, STYLE_SECTIONS, FONTS, colour, type Field, type StoryStyle } from '../story-style.ts';
import { PicturesSection } from '../components/Pictures.tsx';
import { StoryIcon, STORY_ICONS, storyExport, addSection } from '../components/StoryLine.tsx';
import { openMenu } from '../components/ContextMenu.tsx';
import { holderOf } from '../shell/dock.ts';
import { RECIPES, readyRecipes, waitingRecipes } from '../../domain/story-recipes.ts';
import { TYPE_ICONS } from '../story-icons.ts';
import { PAGES, pageOf, pageLabel, pagePixels } from '../story-pages.ts';
import { eventTypes, eventsByType, typeColor } from '../../domain/event-types.ts';
import { newItem } from '../../domain/story.ts';
import { titleBox } from '../components/StoryDesignItems.tsx';
import { isPartLine, partLineName } from '../../domain/takes-part.ts';
import { Icon, Fold } from '../components/Icon.tsx';

// (D523, timeline-138) Sizes as plain numbers: 'px' is screen talk; other units (°, %) stay.
const fmt = (v: number, unit?: string) => `${Math.round(v * 100) / 100}${unit && unit !== 'px' ? unit : ''}`;

/** A slider that shows its value while dragged and saves once, when let go (one undo step). */
function Range({ value, min, max, step, unit, onPreview, onCommit, testId }: { value: number; min: number; max: number; step: number; unit?: string; onPreview: (v: number) => void; onCommit: (v: number) => void; testId?: string }) {
  const [v, setV] = useState(value);
  const pending = useRef(false);
  useEffect(() => setV(value), [value]);
  const done = () => { if (pending.current) { pending.current = false; onCommit(v); } };
  return (
    <>
      <input type="range" min={min} max={max} step={step} value={v} data-testid={testId}
        onChange={(e) => { const n = Number(e.target.value); pending.current = true; setV(n); onPreview(n); }} onPointerUp={done} onKeyUp={done} onBlur={done} />
      <span className="sd-val">{fmt(v, unit)}</span>
    </>
  );
}

/** A colour with its strength: shown as it is picked, saved when the picker closes. */
function Colour({ value, onPreview, onCommit, testId }: { value: string; onPreview: (v: string) => void; onCommit: (v: string) => void; testId?: string }) {
  const c = colour(value, '#888888'), rgb = c.slice(0, 7), alpha = c.length === 9 ? parseInt(c.slice(7), 16) / 255 : 1;
  const hex = (a: number) => (a >= 0.999 ? '' : Math.round(a * 255).toString(16).padStart(2, '0'));
  const ref = useRef<HTMLInputElement | null>(null), last = useRef({ rgb, alpha, commit: onCommit });
  last.current = { rgb, alpha, commit: onCommit };
  useEffect(() => {
    const el = ref.current!;
    const change = () => last.current.commit(`${el.value}${hex(last.current.alpha)}`);
    el.addEventListener('change', change);
    return () => el.removeEventListener('change', change);
  }, []);
  return (
    <span className="sd-colour sd-colour-pick">
      <input ref={ref} type="color" value={rgb} onChange={(e) => onPreview(`${e.target.value}${hex(alpha)}`)} data-testid={testId} />
      {/* (D522, storyline-52) The slider named; a colour seen through wholly says so. */}
      <span className="sd-colour-opacity" title="Opacity">
        <Range value={Math.round(alpha * 100) / 100} min={0} max={1} step={0.05} onPreview={(a) => onPreview(`${rgb}${hex(a)}`)} onCommit={(a) => onCommit(`${rgb}${hex(a)}`)} testId={testId ? `${testId}-strength` : undefined} />
      </span>
      {alpha === 0 && <span className="sd-none" data-testid={testId ? `${testId}-none` : undefined}>None</span>}
    </span>
  );
}

/** Words typed: shown as typed, saved when left. */
function Words({ value, onPreview, onCommit, rows = 1, testId, placeholder }: { value: string; onPreview?: (v: string) => void; onCommit: (v: string) => void; rows?: number; testId?: string; placeholder?: string }) {
  // (While typed in, what is shown may already be the words typed: they are saved against what was there before.)
  const [v, setV] = useState(value);
  const editing = useRef(false), before = useRef(value);
  useEffect(() => { if (!editing.current) { setV(value); before.current = value; } }, [value]);
  const done = () => {
    editing.current = false;
    if (v !== before.current) { before.current = v; onCommit(v); } else if (store.storyDraft) store.set({ storyDraft: null });
  };
  const props = { value: v, placeholder, 'data-testid': testId, onBlur: done, onFocus: () => { editing.current = true; before.current = value; }, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setV(e.target.value); onPreview?.(e.target.value); },
    onKeyDown: (e: React.KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Enter' && (rows === 1 || e.ctrlKey)) { e.preventDefault(); done(); } } };
  return rows > 1 ? <textarea rows={rows} {...props} /> : <input type="text" {...props} />;
}

/** A picture chosen from the computer, kept in the project; or taken away. */
function PictureField({ value, onCommit, testId }: { value: string; onCommit: (file: string) => void; testId?: string }) {
  const input = useRef<HTMLInputElement | null>(null);
  return (
    <span className="sd-colour">
      {value && <img src={assetUrl(value)} alt="" style={{ width: 34, height: 22, objectFit: 'cover', borderRadius: 3 }} />}
      <button className="small" onClick={() => input.current?.click()} data-testid={testId}>{value ? 'Change…' : 'Choose…'}</button>
      {value && <button className="small" onClick={() => onCommit('')}>Remove</button>}
      <input ref={input} type="file" accept="image/*" hidden onChange={async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file || !store.projectId) return;
        try { onCommit((await Api.uploadAsset(store.projectId, file)).file); } catch (err) { store.toast((err as Error).message, 'error'); }
      }} />
    </span>
  );
}

/** One row: its name, its control, and a way back to where it started. */
function Row({ label, changed, reset, tip, children }: { label: string; changed?: boolean; reset?: () => void; tip?: string; children: React.ReactNode }) {
  return (
    <label className={`sd-field ${changed ? 'changed' : ''}`} title={tip}>
      <span>{label}</span>
      <span className="sd-colour">{children}</span>
      {reset ? <button type="button" className="small icon-only" disabled={!changed} title="Back to the theme's" aria-label={`${label}: back to the theme's`} onClick={(e) => { e.preventDefault(); reset(); }} style={{ visibility: changed ? 'visible' : 'hidden' }}><Icon name="reset" size={12} /></button> : <span />}
    </label>
  );
}

/** A control for a field of any kind. */
function Control({ f, value, preview, commit, testId }: { f: Field; value: unknown; preview: (v: unknown) => void; commit: (v: unknown) => void; testId: string }) {
  if (f.type === 'range') return <Range value={Number(value)} min={f.min} max={f.max} step={f.step} unit={f.unit} onPreview={preview} onCommit={commit} testId={testId} />;
  if (f.type === 'color') return <Colour value={String(value)} onPreview={preview} onCommit={commit} testId={testId} />;
  if (f.type === 'toggle') return <input type="checkbox" checked={!!value} onChange={(e) => commit(e.target.checked)} data-testid={testId} />;
  if (f.type === 'picture') return <PictureField value={String(value ?? '')} onCommit={commit} testId={testId} />;
  return <select value={String(value)} onChange={(e) => commit(e.target.value)} data-testid={testId}>{f.options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>;
}

/** A small drawing of a theme. */
function ThemeSwatch({ st }: { st: StoryStyle }) {
  const c = st.lines.color, bg = st.canvas.background;
  return (
    <svg viewBox="0 0 80 38" preserveAspectRatio="none">
      <rect width="80" height="38" fill={bg} />
      <path d="M4,24 L76,24 M22,24 C30,24 30,12 38,12 L52,12 C60,12 60,24 68,24" fill="none" stroke={c} strokeWidth={Math.min(5, st.lines.width * 0.6)} strokeLinecap="round" />
      {[14, 45, 70].map((x, i) => <circle key={x} cx={x} cy={i === 1 ? 12 : 24} r={3} fill={st.stops.fill === 'solid' ? st.stops.color : st.stops.fill === 'own' ? st.stops.fillColor : bg} stroke={st.stops.colorBy === 'one' ? st.stops.color : c} strokeWidth={1.5} />)}
      <rect x="6" y="29" width="18" height="3" rx="1" fill={st.names.color} /><rect x="36" y="4" width="20" height="3" rx="1" fill={st.names.color} />
    </svg>
  );
}

const ITEM_NAMES: Record<StoryItem['kind'], string> = { picture: 'Picture', note: 'Note', text: 'Words', link: 'Drawn line', title: 'Title', key: 'Key' };
/** (D522, storyline-59) A picture by its caption or file, a line by its ends. */
const endName = (w: World, items: StoryItem[], e: StoryEnd): string =>
  'event' in e ? (w.get('event', e.event)?.name ?? 'an event') : 'item' in e ? (() => { const i = items.find((x) => x.id === e.item); return i && i.kind !== 'link' ? itemName(w, items, i) : 'a place'; })() : 'a place';
const itemName = (w: World, items: StoryItem[], i: StoryItem): string => (i.kind === 'picture' ? (i.caption || i.name || (i.reference ? 'Reference picture' : 'Picture')) : i.kind === 'note' ? (i.title || i.text || 'Note') : i.kind === 'text' ? i.text || 'Words' : i.kind === 'title' ? i.text || 'Title' : i.kind === 'key' ? i.heading || 'Key' : i.label || `${endName(w, items, i.from)} → ${endName(w, items, i.to)}`);

/** (D522, storyline-50) A button's menu opens under it, not over the buttons beside it. */
const below = (e: React.MouseEvent) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); return { clientX: r.left, clientY: r.bottom + 2, preventDefault: () => e.preventDefault() }; };

export function StoryDesignPanel() {
  const s = useLive();
  const world = s.world!;
  const id = storyIdOf(world);
  const settings = storyNow(world);
  const st = styleOf(settings);
  const all = storiesOf(world);
  const theme = THEMES.find((t) => t.id === settings.theme) ?? THEMES[0];
  // (D524, timeline-120) The sections open folded, but Themes (always shown above them).
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [find, setFind] = useState('');
  // (D623) "Sections…" from a section's menu on the story line opens their list.
  useEffect(() => { const show = () => setOpen((o) => ({ ...o, secList: true })); window.addEventListener('mapmaker:story-sections', show); return () => window.removeEventListener('mapmaker:story-sections', show); }, []);
  const tab = s.storyTab;
  const item = chosenItem(world);
  const lineChosen = s.storyItem?.startsWith('line:') ? s.storyItem.slice(5) : null;
  const event = s.selection?.kind === 'event' ? world.get('event', s.selection.id) : null;

  const story = (
    <div className="sd-top">
      <select value={id ?? ''} onChange={(e) => store.set({ storyId: e.target.value, storyDraft: null, storyItem: null })} title="Which story line to show" data-testid="sd-which">
        {all.length ? all.map((x) => <option key={x.id} value={x.id}>{x.name}</option>) : <option value="">Story line</option>}
      </select>
      <button className="small" title="New story line: same events; its own look, pictures and notes" onClick={async () => {
        const n = await store.askText('New story line', 'Name, e.g. "For the book"', '', 'Create');
        if (n) { const made = store.execute((w) => createStory(w, n)); if (made) store.set({ storyId: made, storyItem: null }); }
      }} data-testid="sd-new">New</button>
      {/* (D627) A story line that starts from a ready-made chart: it only sets the settings below. */}
      <button className="small" title="Start a story line from a ready-made chart" onClick={(e) => openMenu(below(e), [
        { heading: 'Start from a chart' },
        ...readyRecipes().map((r) => ({ label: `${r.name}: ${r.like}`, testId: `sd-chart-${r.id}`, run: () => {
          const cal = calendarNow();
          const eras = (calendarDefOf(world.get('map_space', store.spaceId))?.eras ?? []).map((x) => ({ name: x.name, startDay: cal.fromCivil({ year: x.start }).day }));
          // (D649) Characters placed on the maps: the Journeys chart draws their real journeys.
          const ctx = { eras, travellers: !!store.engine && characterJourneys(world, store.engine).length > 0 }, made = store.execute((w) => createStoryWith(w, r.name, r.make!(ctx)));
          if (made) { store.set({ storyId: made, storyItem: null, storyTab: 'look' }); const note = r.after?.(ctx); store.toast(`${r.name}: made${note ? `. ${note}` : ''}`, 'info'); }
        } })),
        'divider',
        { heading: 'Waiting for a later step' },
        ...waitingRecipes().map((r) => ({ label: r.name, disabled: true, why: r.waits, run: () => undefined })),
      ], 'Ready-made charts')} data-testid="sd-chart">From a chart…</button>
      <button className="small" title="Save as a picture (reference pictures left out), into the project's exports" onClick={(e) => {
        // (D577, storyline-47, -48, -51) The size of the picture said and chosen, the part in view or the whole, and
        // a drawing's words as pictures that look the same anywhere.
        const laid = store.storyLaid, dw = laid?.drawn?.w ?? laid?.width ?? 0, dh = laid?.drawn?.h ?? laid?.height ?? 0, whole = laid ? `${Math.round(dw + 56).toLocaleString('en')} × ${Math.round(dh + 56).toLocaleString('en')}` : '';
        const view = laid ? `${Math.round(laid.view.w).toLocaleString('en')} × ${Math.round(laid.view.h).toLocaleString('en')}` : '';
        openMenu(below(e), [
          { heading: 'The whole story line' },
          { label: `As a picture (PNG), as drawn${whole ? ` (about ${whole} pixels)` : ''}`, testId: 'sd-export-png', run: () => storyExport('png') },
          { label: 'As a picture 4,000 pixels wide', testId: 'sd-export-png-4000', run: () => storyExport('png', false, { width: 4000 }) },
          { label: 'As a picture 8,000 pixels wide', run: () => storyExport('png', false, { width: 8000 }) },
          { label: 'As a drawing, sharp at any size (SVG)', testId: 'sd-export-svg', run: () => storyExport('svg') },
          { label: 'As a drawing, its words as pictures (the same on any computer)', testId: 'sd-export-svg-shapes', run: () => storyExport('svg', false, { shapes: true }) },
          // (D627) On a page: the size, turned upright or not and the margin are set under Look, Saving.
          { heading: `On the page set under Look: ${pageLabel(pageOf(settings.page.size), settings.page.portrait)}, margin ${Math.round(settings.page.margin * 100)} %` },
          { label: 'As a picture (PNG) on the page', testId: 'sd-export-page-png', run: () => storyExport('png', false, { page: true }) },
          { label: 'As a drawing (SVG) on the page', testId: 'sd-export-page-svg', run: () => storyExport('svg', false, { page: true }) },
          { heading: `Only the part in view${view ? ` (${view})` : ''}` },
          { label: 'As a picture (PNG)', testId: 'sd-export-view-png', run: () => storyExport('png', false, { part: 'view' }) },
          { label: 'As a picture, twice as large', run: () => storyExport('png', false, { part: 'view', width: (laid?.view.w ?? 1000) * 2 }) },
          { label: 'As a drawing (SVG)', run: () => storyExport('svg', false, { part: 'view' }) },
          // (D518, storyline-6) Crowded events printed by name, not as "2 events" (the gathering on screen stays).
          { heading: 'Naming every event (none gathered)' },
          { label: 'As a picture (PNG), every event named', testId: 'sd-export-named-png', run: () => storyExport('png', true) },
          { label: 'As a drawing (SVG), every event named', run: () => storyExport('svg', true) },
        ]);
      }} data-testid="sd-export">Save as a picture…</button>
      <button className="small" title="More: copy, rename, delete" onClick={(e) => openMenu(below(e), [
        { label: 'Copy this story line…', run: async () => { const n = await store.askText('Copy the story line', 'Name of the copy', `${all.find((x) => x.id === id)?.name ?? 'Story line'} (copy)`, 'Copy'); if (n) { const made = store.execute((w) => createStory(w, n, id)); if (made) store.set({ storyId: made }); } } },
        ...(id ? [{ label: 'Rename…', run: async () => { const n = await store.askText('Rename the story line', 'New name', all.find((x) => x.id === id)?.name ?? '', 'Rename'); if (n) store.execute((w) => renameStory(w, id, n)); } },
          // (D524, timeline-119) Said, with Undo.
          { label: 'Delete this story line', run: () => { const name = all.find((x) => x.id === id)?.name ?? 'The story line'; store.execute((w) => deleteStory(w, id)); store.set({ storyId: null, storyItem: null }); store.result(`"${name}" deleted`, { label: 'Undo', run: () => store.undo() }); } }] : []),
      ])} data-testid="sd-more"><Icon name="more" /></button>
    </div>
  );

  const tabs = (
    <div className="sd-tabs" role="tablist">
      {([['look', 'Look'], ['chosen', item ? (item.kind === 'link' ? 'Drawn line' : ITEM_NAMES[item.kind]) : lineChosen ? (isPartLine(lineChosen) ? 'Line' : 'Group line') : event ? 'Event' : 'Chosen'], ['added', `Added${settings.items.length ? ` (${settings.items.length})` : ''}`]] as const).map(([k, n]) => (
        <button key={k} className={`small ${tab === k ? 'on' : ''}`} role="tab" aria-selected={tab === k} onClick={() => store.set({ storyTab: k })} data-testid={`sd-tab-${k}`}>{n}</button>
      ))}
    </div>
  );

  // ---- Look ----
  const fieldRow = (sec: keyof StoryStyle, f: Field) => {
    const own = settings.style[sec]?.[f.key], value = (st[sec] as Record<string, unknown>)[f.key];
    const changed = own !== undefined && own !== (theme.style[sec] as Record<string, unknown>)[f.key];
    const reset = () => changeStory((x) => { const rest = { ...(x.style[sec] ?? {}) }; delete rest[f.key]; return { ...x, style: { ...x.style, [sec]: rest } }; }, `${f.label}: back to the theme's`);
    return (
      <Row key={f.key} label={f.label} changed={changed} reset={reset} tip={f.tip}>
        <Control f={f} value={value} testId={`sd-${sec}-${f.key}`} preview={(v) => previewStory(setStyle(sec, f.key, v))} commit={(v) => changeStory(setStyle(sec, f.key, v), `Story line: ${f.label.toLowerCase()}`)} />
      </Row>
    );
  };
  const q = find.trim().toLowerCase();
  const hidden = Object.entries(settings.looks).filter(([, l]) => l.hidden).map(([k]) => k);
  const hiddenLines = Object.entries(settings.lineLooks).filter(([, l]) => l.hidden).map(([k]) => k);
  const look = (
    <>
      <div className="sd-themes">
        {THEMES.map((t) => (
          <button key={t.id} className={`sd-theme ${settings.theme === t.id ? 'on' : ''}`} title={`${t.name}: every part of the look as this theme has it (your own changes go; undo brings them back)`}
            onClick={() => { const own = Object.keys(settings.style).length > 0; changeStory((x) => ({ ...x, theme: t.id, style: {} }), `Story line theme: ${t.name}`); if (own) store.result('Your own changes to the look were replaced', { label: 'Undo', run: () => store.undo() }); }} data-testid={`sd-theme-${t.id}`}>
            <ThemeSwatch st={t.style} /><span>{t.name}</span>
          </button>
        ))}
      </div>
      <input type="search" className="sd-find" placeholder="Find a setting" value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => e.stopPropagation()} data-testid="sd-find" />
      {!q && (
        <section className="sd-sec">
          <header onClick={() => setOpen((o) => ({ ...o, shown: !o.shown }))}><span><Fold open={open.shown} /></span><b>What is shown <small>lines, spacing, hidden events</small></b></header>
          {open.shown && <div className="sd-fields">
            <Row label="A line for" tip="Each who takes part: a line for each country, character or name ticked in an event's Properties (Who takes part); an event with several is on each of their lines, joined. Each country: a line for each country of the map, from its first land to its last. Each character: a line for each character placed on the map, the lines meeting where they are at one place at one time, the place named. Each branch: the main timeline and each branch, a branch forking off dashed at its date"><select value={settings.lines} onChange={(e) => { const v = e.target.value as StorySettings['lines']; changeStory((x) => ({ ...x, lines: v, ...(v === 'takesPart' || v === 'characters' ? { meet: x.meet ?? true } : v === 'countries' || v === 'branches' ? { meet: false } : {}) }), v === 'one' ? 'One line for the whole story' : v === 'takesPart' ? 'A line for each who takes part' : v === 'countries' ? 'A line for each country' : v === 'characters' ? 'A line for each character' : v === 'branches' ? 'A line for each branch' : 'A line per chapter'); }} data-testid="sd-lines"><option value="one">The whole story</option><option value="groups">Each chapter</option><option value="takesPart">Each who takes part</option><option value="countries">Each country (from the map)</option><option value="characters">Each character (from the map)</option><option value="branches">Each branch (what-ifs)</option></select></Row>
            {settings.lines === 'countries' && <Row label="Countries" tip="Each country's line runs from its first land on the map to its last, bending off the one it broke away from and into the one it joined; an event is on the lines of the countries ticked as taking part and of those its changes name"><select value={settings.allCountries ? 'all' : 'events'} onChange={(e) => { const all = e.target.value === 'all'; changeStory((x) => { const { allCountries: _a, ...rest } = x; return all ? { ...rest, allCountries: true } : rest; }, all ? 'Every country on the story line' : 'Only countries with events'); }} data-testid="sd-countries"><option value="events">Those with events</option><option value="all">Every country of the time shown</option></select></Row>}
            {settings.lines !== 'one' && <Row label="Where lines share a stop" tip="They meet: the lines come together into one stop and part after it (lines that meet often are put side by side). They stay apart, bridged: each line has the stop, joined across"><select value={settings.meet ? 'meet' : 'bridge'} onChange={(e) => { const v = e.target.value === 'meet'; changeStory((x) => ({ ...x, meet: v }), v ? 'Story line: lines meet' : 'Story line: lines bridged'); }} data-testid="sd-meet"><option value="meet">They meet</option><option value="bridge">They stay apart, bridged</option></select></Row>}
            <Row label="Spacing" tip="True to time, long gaps squeezed: true distances, but a long quiet stretch given little room (and marked)"><select value={settings.ruler} onChange={(e) => changeStory((x) => ({ ...x, ruler: e.target.value as StorySettings['ruler'] }), 'Spacing of the story line')} data-testid="sd-ruler"><option value="even">Even, in order</option><option value="time">True to time</option><option value="squeezed">True to time, long gaps squeezed</option></select></Row>
            {/* (D636) Time across or down the page; a long line wrapped onto rows (down: columns), like text. */}
            <Row label="Time runs" tip="Downwards: time runs down the page, names left and right of the lines"><select value={settings.direction === 'down' ? 'down' : 'across'} onChange={(e) => { const d = e.target.value === 'down'; changeStory((x) => withDirection(x, d), d ? 'Story line downwards' : 'Story line across'); }} data-testid="sd-direction"><option value="across">Across</option><option value="down">Downwards</option></select></Row>
            <Row label="A long line" tip={`Wrapped: it goes on in the next ${settings.direction === 'down' ? 'column' : 'row'}, like text (saved on a page, as many as fill the page best)`}><select value={settings.wrap ? 'wrap' : 'one'} onChange={(e) => { const w = e.target.value === 'wrap'; changeStory((x) => withWrap(x, w), w ? 'Story line wrapped' : 'Story line in one long line'); }} data-testid="sd-wrap"><option value="one">Goes on (scroll to see it)</option><option value="wrap">{settings.direction === 'down' ? 'Wrapped onto columns' : 'Wrapped onto rows'}</option></select></Row>
            <Row label="Other versions of events" tip="Events kept as other versions in alternative timelines (not the one in use)"><select value={settings.variants} onChange={(e) => changeStory((x) => ({ ...x, variants: e.target.value as 'hide' | 'faint' }), 'Story line: other versions')} data-testid="sd-variants"><option value="hide">Left out</option><option value="faint">Shown faint</option></select></Row>
            {hidden.length > 0 && <Row label={`${hidden.length} ${hidden.length === 1 ? 'event' : 'events'} hidden`}><button className="small" onClick={() => changeStory((x) => ({ ...x, looks: Object.fromEntries(Object.entries(x.looks).map(([k, l]) => [k, { ...l, hidden: undefined }])) }), 'Show the hidden events')} data-testid="sd-unhide">Show them again</button></Row>}
            {/* (D522, storyline-64) Each hidden event by name, to show one again. */}
            {hidden.length > 0 && <div className="sd-hidden-list" data-testid="sd-hidden-list">{hidden.map((k) => (
              <div key={k} className="sd-row"><span>{world.get('event', k)?.name ?? 'An event'}</span><button className="small" onClick={() => changeStory((x) => ({ ...x, looks: { ...x.looks, [k]: { ...x.looks[k], hidden: undefined } } }), 'Show an event on the story line')}>Show</button></div>
            ))}</div>}
            {hiddenLines.length > 0 && <Row label={`${hiddenLines.length} ${hiddenLines.length === 1 ? 'line' : 'lines'} hidden`}><button className="small" onClick={() => changeStory((x) => ({ ...x, lineLooks: Object.fromEntries(Object.entries(x.lineLooks).map(([k, l]) => [k, { ...l, hidden: undefined }])) }), 'Show the hidden lines')}>Show them again</button></Row>}
          </div>}
        </section>
      )}
      {!q && (
        <section className="sd-sec" data-testid="sd-sec-list">
          <header onClick={() => setOpen((o) => ({ ...o, secList: !o.secList }))}><span><Fold open={open.secList} /></span><b>Sections{settings.sections.length ? ` (${settings.sections.length})` : ''} <small>ages, books: bands across all lines</small></b></header>
          {open.secList && <SectionList world={world} settings={settings} st={st} />}
        </section>
      )}
      {!q && (
        <section className="sd-sec" data-testid="sd-sec-icons">
          <header onClick={() => setOpen((o) => ({ ...o, icons: !o.icons }))}><span><Fold open={open.icons} /></span><b>Icons for types <small>a mark on the stops of each type of event</small></b></header>
          {open.icons && <div className="sd-fields">
            {(() => {
              const counts = eventsByType(world), list = eventTypes(world).filter((t) => (counts.get(t.id) ?? 0) > 0);
              if (!list.length) return <p className="sd-hint">No events yet: the types of the events on the story line are listed here.</p>;
              return list.map((t) => {
                const cur = settings.typeLooks[t.id]?.icon ?? '';
                return (
                  <Row key={t.id} label={t.name} changed={!!cur} reset={() => changeStory((x) => { const rest = { ...x.typeLooks }; delete rest[t.id]; return { ...x, typeLooks: rest }; }, `Icon of ${t.name}: none`)}>
                    <select value={cur} onChange={(e) => { const v = e.target.value; changeStory((x) => { const rest = { ...x.typeLooks }; if (v) rest[t.id] = { icon: v }; else delete rest[t.id]; return { ...x, typeLooks: rest }; }, `Icon of ${t.name}`); }} data-testid={`sd-icon-${t.id}`}>
                      <option value="">None</option>{TYPE_ICONS.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                    </select>
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ marginLeft: 6 }}>{cur && <path d={TYPE_ICONS.find((i) => i.id === cur)?.d} fill="none" stroke={typeColor(world, t.id) ?? '#8aa'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}</svg>
                  </Row>
                );
              });
            })()}
            <p className="sd-hint">The icon is drawn on each stop of that type (stops with an icon are a little larger), and in a key.</p>
          </div>}
        </section>
      )}
      {!q && (
        <section className="sd-sec" data-testid="sd-sec-page">
          <header onClick={() => setOpen((o) => ({ ...o, page: !o.page }))}><span><Fold open={open.page} /></span><b>Saving <small>the page for "On the page"</small></b></header>
          {open.page && <div className="sd-fields">
            {(() => {
              const pg = settings.page, set = (patch: Partial<typeof pg>, label: string) => changeStory((x) => ({ ...x, page: { ...x.page, ...patch } }), label);
              const px = pagePixels(pageOf(pg.size), pg.portrait);
              return <>
                <Row label="Page size"><select value={pg.size} onChange={(e) => set({ size: e.target.value }, 'Page size')} data-testid="sd-page-size">{PAGES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Row>
                <Row label="Turned upright"><input type="checkbox" checked={pg.portrait} disabled={pageOf(pg.size).w === pageOf(pg.size).h} onChange={(e) => set({ portrait: e.target.checked }, 'Page upright')} data-testid="sd-page-portrait" /></Row>
                <Row label="Margin" tip="A share of the page's shorter side, all round"><Range value={Math.round(pg.margin * 100)} min={0} max={25} step={1} unit="%" onPreview={() => undefined} onCommit={(v) => set({ margin: v / 100 }, 'Page margin')} testId="sd-page-margin" /></Row>
                <p className="sd-hint">A picture {px.w.toLocaleString('en')} × {px.h.toLocaleString('en')} pixels{pageOf(pg.size).unit === 'mm' ? ' (150 dots to the inch)' : ''}; a drawing opens at the page's size. Save with Save as a picture… , On the page.</p>
                {pg.size !== DEFAULT_PAGE.size || pg.portrait || pg.margin !== DEFAULT_PAGE.margin ? <div><button className="small" onClick={() => set({ ...DEFAULT_PAGE }, 'Page: back to A4')}>Back to A4</button></div> : null}
              </>;
            })()}
          </div>}
        </section>
      )}
      {STYLE_SECTIONS.map((sec) => {
        const fields = sec.fields.filter((f) => (!f.when || f.when(st)) && (!q || `${f.label} ${sec.name} ${sec.hint} ${f.tip ?? ''}`.toLowerCase().includes(q)));
        if (!fields.length) return null;
        const changed = Object.keys(settings.style[sec.id] ?? {}).some((k) => (settings.style[sec.id] as Record<string, unknown>)[k] !== (theme.style[sec.id] as Record<string, unknown>)[k]);
        const isOpen = !!q || open[sec.id];
        return (
          <section key={sec.id} className="sd-sec" data-testid={`sd-sec-${sec.id}`}>
            <header onClick={() => setOpen((o) => ({ ...o, [sec.id]: !o[sec.id] }))}>
              <span><Fold open={isOpen} /></span><b>{sec.name} <small>{sec.hint}</small></b>
              {changed && <span className="sd-changed" title="Changed from the theme" />}
              {changed && <button className="small" title={`${sec.name}: all back to the theme's`} onClick={(e) => { e.stopPropagation(); changeStory((x) => { const rest = { ...x.style }; delete rest[sec.id]; return { ...x, style: rest }; }, `${sec.name}: back to the theme's`); }}>Reset</button>}
            </header>
            {isOpen && <div className="sd-fields">{fields.map((f) => fieldRow(sec.id, f))}</div>}
          </section>
        );
      })}
    </>
  );

  // ---- Chosen ----
  // (A colour left empty follows the look: shown as the look's, and set back to it by ↺.)
  const itemField = (it: StoryItem, label: string, key: string, f: Field, look?: string) => (
    <Row key={key} label={label} changed={look !== undefined && !!(it as unknown as Record<string, unknown>)[key]} reset={look === undefined ? undefined : () => changeStory(setItem(it.id, { [key]: '' } as Partial<StoryItem>), `${ITEM_NAMES[it.kind]}: ${label.toLowerCase()} as the look's`)}>
      <Control f={f} value={(it as unknown as Record<string, unknown>)[key] || look} testId={`sd-item-${key}`} preview={(v) => previewStory(setItem(it.id, { [key]: v } as Partial<StoryItem>))} commit={(v) => changeStory(setItem(it.id, { [key]: v } as Partial<StoryItem>), `${ITEM_NAMES[it.kind]}: ${label.toLowerCase()}`)} />
    </Row>
  );
  // (D522, storyline-30) A picture's width and height change together, keeping its shape, as its corner does.
  const sizeField = (it: StoryItem & { kind: 'picture' }, label: string, key: 'w' | 'h') => {
    const both = (v: number) => (key === 'w' ? { w: v, h: Math.max(1, Math.round(v * it.h / Math.max(1, it.w))) } : { h: v, w: Math.max(1, Math.round(v * it.w / Math.max(1, it.h))) });
    return (
      <Row key={key} label={label}>
        <Control f={R(20, 2000, 1, 'px')} value={it[key]} testId={`sd-item-${key}`} preview={(v) => previewStory(setItem(it.id, both(Number(v)) as Partial<StoryItem>))} commit={(v) => changeStory(setItem(it.id, both(Number(v)) as Partial<StoryItem>), `Picture: ${label.toLowerCase()}`)} />
      </Row>
    );
  };
  const words = (it: StoryItem, label: string, key: string, rows = 1) => (
    <Row key={key} label={label}>
      <Words value={String((it as unknown as Record<string, unknown>)[key] ?? '')} rows={rows} testId={`sd-item-${key}`} onPreview={(v) => previewStory(setItem(it.id, { [key]: v } as Partial<StoryItem>))} onCommit={(v) => changeStory(setItem(it.id, { [key]: v } as Partial<StoryItem>), `${ITEM_NAMES[it.kind]}: ${label.toLowerCase()}`)} />
    </Row>
  );
  const R = (min: number, max: number, step: number, unit?: string): Field => ({ key: '', label: '', type: 'range', min, max, step, unit });
  const C: Field = { key: '', label: '', type: 'color' }, T: Field = { key: '', label: '', type: 'toggle' }, P: Field = { key: '', label: '', type: 'picture' };
  const O = (options: Array<[string, string]>): Field => ({ key: '', label: '', type: 'choice', options });
  const DASH = O([['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']]);
  const itemEditor = (it: StoryItem) => (
    <div className="sd-fields">
      {it.kind === 'picture' && <>
        {itemField(it, 'Picture', 'file', P)}
        {words(it, 'Caption', 'caption')}
        {itemField(it, 'Only for reference', 'reference', { ...T, tip: 'Faint, behind everything, never exported' })}
        {itemField(it, 'Opacity', 'opacity', R(0.05, 1, 0.05))}
        {sizeField(it, 'Width', 'w')}{sizeField(it, 'Height', 'h')}
        {itemField(it, 'Corner roundness', 'radius', R(0, 60, 1, 'px'))}{itemField(it, 'Border', 'border', C)}
      </>}
      {it.kind === 'note' && <>
        {words(it, 'Title', 'title')}{words(it, 'Text', 'text', 5)}
        {itemField(it, 'Picture', 'file', P)}
        {itemField(it, 'Width', 'w', R(80, 800, 1, 'px'))}{itemField(it, 'Text size', 'size', R(8, 32, 0.5, 'px'))}
        {itemField(it, 'Text colour', 'color', C, st.names.color)}{itemField(it, 'Background', 'fill', C, st.cards.fill)}{itemField(it, 'Border', 'border', C, st.cards.border)}
        {itemField(it, 'Corner roundness', 'radius', R(0, 30, 1, 'px'))}
      </>}
      {it.kind === 'text' && <>
        {words(it, 'Words', 'text', 3)}
        {itemField(it, 'Size', 'size', R(8, 120, 1, 'px'))}
        {itemField(it, 'Font', 'font', O(Object.entries(FONTS).map(([k, v]) => [k, v.name])))}
        {itemField(it, 'Colour', 'color', C, st.names.color)}{itemField(it, 'Bold', 'bold', T)}{itemField(it, 'Italic', 'italic', T)}
        {itemField(it, 'Lined up', 'align', O([['start', 'From the left'], ['middle', 'Centred'], ['end', 'To the right']]))}
      </>}
      {it.kind === 'title' && <>
        {words(it, 'Words', 'text', 2)}
        <p className="sd-hint">Left empty, it says the story line's name, and follows it.</p>
        {itemField(it, 'Years and number of events under it', 'sub', T)}
        {itemField(it, 'Size', 'size', R(10, 120, 1, 'px'))}
        {itemField(it, 'Font', 'font', O(Object.entries(FONTS).map(([k, v]) => [k, v.name])))}
        {itemField(it, 'Colour', 'color', C, st.names.color)}{itemField(it, 'Bold', 'bold', T)}{itemField(it, 'Italic', 'italic', T)}
        {itemField(it, 'Lined up', 'align', O([['start', 'From the left'], ['middle', 'Centred'], ['end', 'To the right']]))}
      </>}
      {it.kind === 'key' && <>
        {words(it, 'Heading', 'heading')}
        {itemField(it, 'The lines (each chapter)', 'lines', T)}{itemField(it, 'The types of events (colour, icon)', 'types', T)}
        {itemField(it, 'Text size', 'size', R(8, 32, 0.5, 'px'))}
        {itemField(it, 'Most in a column', 'rows', R(2, 30, 1))}
        <p className="sd-hint">Lines and types are listed by themselves, and follow the story line. More than the column holds start a new column.</p>
        {itemField(it, 'Text colour', 'color', C, st.names.color)}{itemField(it, 'Background', 'fill', C, st.cards.fill)}{itemField(it, 'Border', 'border', C, st.cards.border)}
        {itemField(it, 'Corner roundness', 'radius', R(0, 30, 1, 'px'))}
      </>}
      {it.kind === 'link' && <>
        {words(it, 'Words on it', 'label')}
        {itemField(it, 'Colour', 'color', C)}{itemField(it, 'Thickness', 'width', R(0.5, 16, 0.5, 'px'))}
        {itemField(it, 'Pattern', 'dash', DASH)}
        {itemField(it, 'Arrows', 'arrow', O([['none', 'None'], ['end', 'At its end'], ['both', 'At both ends']]))}
        {itemField(it, 'Bend', 'curve', R(-2, 2, 0.05))}
        <p className="sd-note">Drag its ends to join, its middle to bend.<Help text="Drag an end onto an event, picture or note; drag the middle to bend." /></p>
      </>}
      {it.kind !== 'link' && <Row label="Pinned to" tip="Pinned, it moves with its event wherever the story line puts it">
        {it.pin ? <span className="sd-pin"><span data-testid="sd-item-pinned">{(world.get('event', it.pin.event)?.name ?? 'An event no longer here')}</span>{' '}
          <button className="small" onClick={() => window.dispatchEvent(new CustomEvent('mapmaker:story-unpin', { detail: it.id }))} data-testid="sd-item-unpin">Unpin</button></span>
          : <button className="small" onClick={() => window.dispatchEvent(new CustomEvent('mapmaker:story-pin', { detail: it.id }))} data-testid="sd-item-pin">Pin to the nearest event</button>}
      </Row>}
      {it.kind !== 'link' && <Row label="Locked in place"><input type="checkbox" checked={!!it.locked} onChange={(e) => changeStory(setItem(it.id, { locked: e.target.checked } as Partial<StoryItem>), e.target.checked ? 'Lock in place' : 'Unlock')} data-testid="sd-item-locked" /></Row>}
      <div><button className="small danger" onClick={() => removeItems([it.id])} data-testid="sd-item-delete">Delete</button></div>
    </div>
  );
  const lineEditor = (line: string) => {
    const ll: LineLook = settings.lineLooks[line] ?? {};
    const set = (patch: Partial<LineLook>, label: string, preview = false) => (preview ? previewStory : (c: (x: StorySettings) => StorySettings) => changeStory(c, label))((x) => ({ ...x, lineLooks: { ...x.lineLooks, [line]: { ...(x.lineLooks[line] ?? {}), ...patch } } }));
    const name = line === '__story' ? 'The story line' : line === cmd.UNGROUPED ? 'Other events' : isPartLine(line) ? partLineName(world, line) ?? 'A line' : world.get('event_group', line)?.name ?? 'A line';
    return (
      <div className="sd-fields">
        <p className="sd-note"><b>{name}</b>: its own look on this story line (else the look's).</p>
        <Row label="Colour" changed={!!ll.color} reset={() => set({ color: undefined }, 'Line colour: the look\'s')}><Colour value={ll.color ?? st.lines.color} onPreview={(v) => set({ color: v }, '', true)} onCommit={(v) => set({ color: v }, 'Line colour')} testId="sd-line-color" /></Row>
        <Row label="Thickness" changed={ll.width !== undefined} reset={() => set({ width: undefined }, 'Line thickness: the look\'s')}><Range value={ll.width ?? st.lines.width} min={1} max={24} step={0.5} unit="px" onPreview={(v) => set({ width: v }, '', true)} onCommit={(v) => set({ width: v }, 'Line thickness')} /></Row>
        <Row label="Pattern" changed={!!ll.dash} reset={() => set({ dash: undefined }, 'Line pattern: the look\'s')}><select value={ll.dash ?? st.lines.dash} onChange={(e) => set({ dash: e.target.value as LineLook['dash'] }, 'Line pattern')}><option value="solid">Solid</option><option value="dashed">Dashed</option><option value="dotted">Dotted</option></select></Row>
        <Row label="Hidden"><input type="checkbox" checked={!!ll.hidden} onChange={(e) => set({ hidden: e.target.checked || undefined }, e.target.checked ? 'Hide a line' : 'Show a line')} /></Row>
      </div>
    );
  };
  const eventEditor = (ev: NonNullable<typeof event>) => {
    const l: EventLook = settings.looks[ev.id] ?? {};
    const set = (patch: Partial<EventLook>, label: string, preview = false) => {
      const c = (x: StorySettings) => { const next = { ...(x.looks[ev.id] ?? {}), ...patch } as Record<string, unknown>; for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === '') delete next[k]; return { ...x, looks: { ...x.looks, [ev.id]: next as EventLook } }; };
      if (preview) previewStory(c); else changeStory(c, label);
    };
    return (
      <div className="sd-fields">
        <p className="sd-note"><b>{ev.name}</b>: its own look on this story line. Left as they are, they follow the look.</p>
        <Row label="Name shown as" changed={!!l.name} reset={() => set({ name: undefined }, 'Event name: its own')}><Words value={l.name ?? ''} placeholder={ev.name} onCommit={(v) => set({ name: v || undefined }, 'Name on the story line')} testId="sd-ev-name" /></Row>
        <Row label="Name colour" changed={!!l.nameColor} reset={() => set({ nameColor: undefined }, 'Name colour: the look\'s')}><Colour value={l.nameColor ?? st.names.color} onPreview={(v) => set({ nameColor: v }, '', true)} onCommit={(v) => set({ nameColor: v }, 'Name colour')} /></Row>
        <Row label="Name goes"><select value={l.side ?? ''} onChange={(e) => set({ side: (e.target.value || undefined) as EventLook['side'] }, 'Where the name goes')} data-testid="sd-ev-side"><option value="">Where it fits</option><option value="above">Above</option><option value="below">Below</option></select></Row>
        <Row label="Card" tip="Its first picture and its description under its name"><select value={l.card ?? ''} onChange={(e) => set({ card: (e.target.value || undefined) as EventLook['card'] }, 'Card')} data-testid="sd-ev-card"><option value="">As the look says</option><option value="on">Shown</option><option value="off">Not shown</option></select></Row>
        <Row label="Quote" tip="Words said, on its card in italics (a quote makes it a card)" changed={!!l.quote} reset={() => set({ quote: undefined }, 'Quote: none')}><Words value={l.quote ?? ''} rows={3} placeholder="A line to quote" onCommit={(v) => set({ quote: v.trim() || undefined }, 'Quote on the card')} testId="sd-ev-quote" /></Row>
        <Row label="Stop shape" changed={!!l.shape} reset={() => set({ shape: undefined }, 'Stop shape: the look\'s')}><select value={l.shape ?? st.stops.shape} onChange={(e) => set({ shape: e.target.value }, 'Stop shape')}>{(STYLE_SECTIONS.find((x) => x.id === 'stops')!.fields[0] as Extract<Field, { type: 'choice' }>).options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></Row>
        <Row label="Stop size" changed={l.size !== undefined} reset={() => set({ size: undefined }, 'Stop size: the look\'s')}><Range value={l.size ?? st.stops.size} min={4} max={40} step={1} unit="px" onPreview={(v) => set({ size: v }, '', true)} onCommit={(v) => set({ size: v }, 'Stop size')} /></Row>
        <Row label="Stop colour" changed={!!l.color} reset={() => set({ color: undefined }, 'Stop colour: the look\'s')}><Colour value={l.color ?? st.stops.color} onPreview={(v) => set({ color: v }, '', true)} onCommit={(v) => set({ color: v }, 'Stop colour')} testId="sd-ev-color" /></Row>
        <Row label="Hidden here"><input type="checkbox" checked={!!l.hidden} onChange={(e) => set({ hidden: e.target.checked || undefined }, e.target.checked ? 'Hide an event on the story line' : 'Show an event on the story line')} data-testid="sd-ev-hidden" /></Row>
        <p className="sd-note" style={{ marginTop: 8 }}>Description and pictures</p>
        <Words value={ev.description ?? ''} rows={4} placeholder="What happened" onCommit={(v) => store.execute((w) => cmd.updateEvent(w, ev.id, { description: v }))} testId="sd-ev-description" />
        <PicturesSection holder={{ kind: 'event', id: ev.id }} />
      </div>
    );
  };
  const chosen = item ? itemEditor(item) : lineChosen ? lineEditor(lineChosen) : event ? eventEditor(event) : <p className="sd-note">Nothing chosen: click something on the story line.</p>;

  // ---- Added ----
  // (D519, storyline-25) Adding to the story line shows it first: with the Timeline on Tracks these did nothing.
  const onStory = (then: () => void) => {
    const g = holderOf(store.dockNow(), 'story-line');
    if (store.timelineView === 'story' && g?.active === 'story-line') { then(); return; }
    store.set({ timelineView: 'story' });
    store.openPanel('story-line');
    setTimeout(then, 120);
  };
  /** (D627) A title or a key, put in the top left of the story line as seen (the title above, the key under it). */
  const addDesign = (kind: 'title' | 'key') => onStory(() => {
    const laid = store.storyLaid;
    if (!laid?.tOf) return;
    // (The view's top moves as things are added above: the key goes under the title's own place, not a fixed distance from the top.)
    const title = storyNow(store.world!).items.find((i) => i.kind === 'title');
    const x = laid.ox + 110, y = kind === 'key' && title ? titleBox(title as Extract<StoryItem, { kind: 'title' }>, 0).y1 + 16 : laid.oy + 24;
    // (D636) Down the page or wrapped: at the view's top left as the screen shows it (the key under the title's height).
    const tb = title ? titleBox(title as Extract<StoryItem, { kind: 'title' }>, 0) : null;
    const at = (laid.down || (laid.rows ?? 1) > 1) && laid.place ? laid.place(110, 24 + (kind === 'key' && tb ? tb.y1 - tb.y0 + 16 : 0)) : { t: laid.tOf(x), y };
    const it = newItem(kind, at, { z: store.story.step });
    changeStory((x) => ({ ...x, items: [...x.items, it] }), kind === 'title' ? 'Add a title' : 'Add a key');
    store.set({ storyItem: it.id, storyTab: 'chosen', selection: null, multi: null });
  });
  const show = (it: StoryItem) => { store.set({ storyItem: it.id, selection: null, multi: null }); window.dispatchEvent(new CustomEvent('mapmaker:story-show', { detail: it })); };
  const added = (
    <>
      <div className="sd-add">
        <button className="small" onClick={() => onStory(() => document.querySelector<HTMLInputElement>('[data-testid="sl-add-picture"]')?.click())} data-testid="sd-add-picture"><StoryIcon d={STORY_ICONS.picture} /> Picture</button>
        <button className="small" onClick={() => onStory(() => document.querySelector<HTMLInputElement>('[data-testid="sl-add-reference"]')?.click())} title="Faint, behind everything, only for working: never exported"><StoryIcon d={STORY_ICONS.reference} /> Reference picture</button>
        <button className="small" onClick={() => onStory(() => store.set({ storyTool: 'note' }))} title="Then click on the story line where it goes"><StoryIcon d={STORY_ICONS.note} /> Note</button>
        <button className="small" onClick={() => onStory(() => store.set({ storyTool: 'text' }))} title="Then click on the story line where they go"><StoryIcon d={STORY_ICONS.text} /> Words</button>
        <button className="small" onClick={() => addDesign('title')} title="A heading that says the story line's name and years, and follows them" data-testid="sd-add-title"><StoryIcon d={STORY_ICONS.title} /> Title</button>
        <button className="small" onClick={() => addDesign('key')} title="A key of the lines and types of events, which follows them" data-testid="sd-add-key"><StoryIcon d={STORY_ICONS.key} /> Key</button>
        <button className="small" onClick={() => onStory(() => store.set({ storyTool: 'link' }))} title="Then drag from an event, a picture or a note to another"><StoryIcon d={STORY_ICONS.link} /> Line</button>
        <button className={`small ${s.storyRefs ? 'on' : ''}`} onClick={() => store.set({ storyRefs: !s.storyRefs })} aria-pressed={s.storyRefs}><StoryIcon d={STORY_ICONS.eye} /> Show reference pictures</button>
      </div>
      {!settings.items.length && <p className="sd-note">Nothing added yet. Use the buttons above to add a picture, a note, words or a line.</p>}
      <div className="sd-list">
        {[...settings.items].reverse().map((it) => (
          <div key={it.id} className={`sd-row ${s.storyItem === it.id ? 'on' : ''}`} onClick={() => show(it)} onDoubleClick={() => store.set({ storyTab: 'chosen' })} data-testid="sd-item-row">
            <StoryIcon d={STORY_ICONS[it.kind === 'picture' ? (it.reference ? 'reference' : 'picture') : it.kind]} size={14} />
            <span>{itemName(world, settings.items, it)}</span>
            {it.kind !== 'link' && <button className={`small ${it.locked ? 'on' : ''}`} title={it.locked ? 'Unlock' : 'Lock in place'} onClick={(e) => { e.stopPropagation(); changeStory(setItem(it.id, { locked: !it.locked } as Partial<StoryItem>), it.locked ? 'Unlock' : 'Lock in place'); }}><StoryIcon d={it.locked ? STORY_ICONS.lock : STORY_ICONS.unlock} size={13} /></button>}
            <button className="small icon-only" title="Delete" onClick={(e) => { e.stopPropagation(); removeItems([it.id]); }}><Icon name="close" size={12} /></button>
          </div>
        ))}
      </div>
    </>
  );

  return (
    <div className="story-design" data-testid="story-design">
      {story}
      {tabs}
      <div className="sd-body">{tab === 'look' ? look : tab === 'chosen' ? chosen : added}</div>
    </div>
  );
}

/**
 * (D623) The sections of a story line: each named, from an event (its dates followed) or from dates of its own (no
 * end: until the next begins), with a colour of its own if wanted; new ones from the date viewed, or the calendar's eras.
 */
function SectionList({ world, settings, st }: { world: World; settings: StorySettings; st: StoryStyle }) {
  const cal = calendarNow();
  const eras = (calendarDefOf(world.get('map_space', store.spaceId))?.eras ?? []).map((e) => ({ name: e.name, startDay: cal.fromCivil({ year: e.start }).day }));
  const fresh = sectionsFromEras(settings.sections, eras);
  const set = (id: string, patch: Partial<StorySection>, label: string) => changeStory((x) => ({ ...x, sections: x.sections.map((y) => {
    if (y.id !== id) return y;
    const next = { ...y, ...patch } as Record<string, unknown>;
    for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
    return next as unknown as StorySection;
  }) }), label);
  const sorted = [...settings.sections].sort((a, b) => (a.event ? world.get('event', a.event)?.start_day ?? 0 : a.start ?? 0) - (b.event ? world.get('event', b.event)?.start_day ?? 0 : b.start ?? 0));
  return (
    <div className="sd-fields" data-testid="sd-sections">
      {!sorted.length && <p className="sd-hint">A named stretch across all the lines: an age, a book. Right-click an event on the story line: <i>Make it a section</i> (it follows the event's dates); or right-click the line: <i>Start a section here</i>.</p>}
      {sorted.map((sec) => {
        const ev = sec.event ? world.get('event', sec.event) : null;
        return (
          <div key={sec.id} className="sd-section" data-testid="sd-section">
            <div className="sd-section-head"><Words value={sec.name} placeholder={ev?.name ?? 'A name'} testId="sd-section-name" onCommit={(v) => set(sec.id, { name: v.trim() }, 'Rename a section')} />
              <button className="small icon-only" title={sec.event ? 'Remove the section (its event is shown again)' : 'Remove the section'} aria-label="Remove the section" onClick={() => changeStory((x) => ({ ...x, sections: x.sections.filter((y) => y.id !== sec.id) }), 'Remove a section')} data-testid="sd-section-remove"><Icon name="close" size={12} /></button></div>
            {sec.event ? <Row label="Follows" tip="The section has the event's dates, and is drawn instead of it"><span className="sd-follows">{ev ? ev.name : 'An event no longer there'}</span></Row> : <>
              <Row label="From"><DateField value={sec.start !== undefined ? instant(sec.start) : null} onChange={(t) => t && set(sec.id, { start: t.day }, 'A section\'s start')} testId="sd-section-start" /></Row>
              <Row label="To" tip="Left empty: until the next section begins (or the story ends)"><DateField value={sec.end !== undefined ? instant(sec.end) : null} allowEmpty placeholder="Until the next" onChange={(t) => set(sec.id, { end: t ? t.day : undefined }, 'A section\'s end')} testId="sd-section-end" /></Row>
            </>}
            <Row label="Colour" changed={!!sec.color} reset={() => set(sec.id, { color: undefined }, 'A section\'s colour as the look\'s')}>
              <Colour value={sec.color ?? st.sections.fill} onPreview={(v) => previewStory((x) => ({ ...x, sections: x.sections.map((y) => (y.id === sec.id ? { ...y, color: v } : y)) }))} onCommit={(v) => set(sec.id, { color: v }, 'A section\'s colour')} />
            </Row>
          </div>
        );
      })}
      <div className="sd-row">
        <button className="small" title="A section from the date viewed on, until the next one begins" onClick={async () => { const n = await store.askText('A new section', 'Its name (an age, a book…)', '', 'Add'); if (n?.trim()) addSection({ name: n.trim(), start: store.time.day }, 'Add a section'); }} data-testid="sd-section-add">+ From the date viewed</button>
        <button className="small" disabled={!fresh.length} title={!eras.length ? 'The calendar of this map has no eras (a calendar of your own can have them)' : !fresh.length ? 'Its eras are sections already' : `A section for each era of the ${cal.name} calendar, each until the next`}
          onClick={() => changeStory((x) => ({ ...x, sections: [...x.sections, ...sectionsFromEras(x.sections, eras)] }), 'Sections from the calendar\'s eras')} data-testid="sd-section-eras">From the calendar's eras</button>
      </div>
    </div>
  );
}
