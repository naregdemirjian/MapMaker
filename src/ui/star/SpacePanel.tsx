// (D6012) The first page of the look's settings while the map is drawn in Deep space: the moods, one click each,
// each shown as a small true picture of this map; then the short list, a few sliders a group. Everything else is
// on the pages Dust, Light, Lens and film (and Background, Stars), as every look's settings are.
// Also here: how a setting is tried by hand without the picture falling behind (`tryLook`).
import { useEffect, useRef } from 'react';
import { useStore, store } from '../store.ts';
import { mapLook, themeLibrary, findTheme, type MapLook } from '../../star-look/look.ts';
import { FIELD, fieldInUse, type CategoryId, type LookValue } from '../../star-look/fields.ts';
import { SPACE_SHORT, nextArrangement } from '../../star-look/space-fields.ts';
import { SPACE_MOODS, moodOf, moodPatch, moodValues, type SpaceMood } from '../../star-look/space-moods.ts';
import { setSpaceAdjusting, spaceAdjusting } from '../../render-engine/star-space.ts';
import * as cmd from '../../domain/commands.ts';
import { Icon } from '../components/Icon.tsx';
import { Control } from './Style.tsx';
import { queuePicture, drawSmallPicture } from './space-picture.ts';

/**
 * The page's place among the pages of settings. It is no category of settings (it lists none of its own), so it is
 * not in the list of categories: the store's "page shown" simply holds this word while it is open, and any page
 * chosen anywhere else replaces it.
 */
export const SPACE_PAGE = 'space' as unknown as CategoryId;

/** Whether a look draws Deep space (`get`: the look's value of a setting). */
export const drawsDeepSpace = (get: (key: string) => LookValue | undefined): boolean => get('space.kind') === 'deep';

// ---------------------------------------------------------------- trying a setting by hand

let waiting: MapLook | null = null, frame = 0, rest: ReturnType<typeof setTimeout> | undefined;
/** For the tests: how many looks were handed over to be tried, and how many of them were drawn. */
export const tryCount = { asked: 0, shown: 0 };
if (typeof window !== 'undefined') (window as unknown as { __spaceTry?: typeof tryCount }).__spaceTry = tryCount;

/**
 * A look tried by hand (a slider dragged, a colour picked): the map shows it at once, coarsely; a newer value
 * replaces one not yet drawn, so the picture never falls behind the hand; and when the hand rests a moment, the
 * fine picture follows.
 */
export function tryLook(next: MapLook): void {
  waiting = next; tryCount.asked++;
  setSpaceAdjusting(true);
  clearTimeout(rest);
  if (!frame) frame = requestAnimationFrame(() => {
    frame = 0;
    const now = waiting; waiting = null;
    if (now) { tryCount.shown++; store.set({ lookPreview: now }); }
    // The hand rests when nothing new came for a moment after the picture was shown (not after it was asked for:
    // on a slow card the drawing itself takes longer than that moment, and the fine picture would cut in between).
    requestAnimationFrame(() => { clearTimeout(rest); if (!waiting) rest = setTimeout(fine, 320); });
  });
}
function fine(): void {
  if (!spaceAdjusting() || waiting || frame) return;
  setSpaceAdjusting(false);
  // (The same look once more, as a new one: the map draws it finely.)
  if (store.lookPreview) store.set({ lookPreview: { ...store.lookPreview } });
}
/** The trying is over (the value is saved, or given up): whatever is drawn next is drawn finely. */
export function endTry(): void {
  if (frame) cancelAnimationFrame(frame);
  frame = 0; waiting = null;
  clearTimeout(rest);
  setSpaceAdjusting(false);
}

// ---------------------------------------------------------------- the moods

function MoodPicture({ mood }: { mood: SpaceMood }) {
  const s = useStore();
  const ref = useRef<HTMLCanvasElement | null>(null);
  const revision = s.world!.revision;
  useEffect(() => {
    let alive = true;
    queuePicture(() => {
      const c = ref.current;
      if (!alive || !c) return;
      if (drawSmallPicture(c, { width: 288, height: 162, over: moodValues(mood), whole: true })) c.dataset.drawn = mood.id;
    });
    return () => { alive = false; };
  }, [mood, revision, s.spaceId, s.fontsLoaded]);
  return <canvas ref={ref} className="mood-picture" width={288} height={162} data-testid={`mood-picture-${mood.id}`} />;
}

function Moods() {
  const s = useStore();
  const space = s.world!.get('map_space', s.spaceId)!;
  const saved = mapLook(space), theme = findTheme(saved.theme, saved, themeLibrary(s.world!));
  const now = moodOf((k) => saved.set[k] ?? theme.values[k]);
  const use = (m: SpaceMood) => {
    if (now === m) return;
    endTry();
    if (store.lookPreview) store.lookPreview = null;
    s.execute((w) => cmd.setLook(w, s.spaceId, { level: 'map' }, moodPatch(m, theme.values), `Use the mood “${m.name}”`));
  };
  return (
    <div className="look-group" data-testid="space-moods">
      <h4>Mood</h4>
      <div className="mood-grid">
        {SPACE_MOODS.map((m) => (
          <button key={m.id} className={`mood-card${now === m ? ' on' : ''}`} onClick={() => use(m)} title={`${m.note}. One step: Undo takes it back. Everything it sets can be adjusted afterwards`} data-testid={`mood-${m.id}`}>
            <MoodPicture mood={m} />
            <span className="mood-name">{m.name}</span>
          </button>
        ))}
      </div>
      {!now && <p className="muted small" data-testid="mood-own">Adjusted since: no mood is in use as it was given.</p>}
    </div>
  );
}

// ---------------------------------------------------------------- the page

/** The page's row in the list of pages (shown only while the look draws Deep space). */
export function SpacePageRow({ picked }: { picked: boolean }) {
  const s = useStore();
  return (
    <div className={`row cat${picked && s.styleCat === SPACE_PAGE ? ' sel' : ''}`} onClick={() => s.set({ styleCat: SPACE_PAGE, selection: null })} title="The moods, and the few settings that change the look most" data-testid="style-cat-space">
      <span className="cat-icon"><Icon name="stars" /></span>
      <span className="grow"><span className="cat-name">Deep space</span><span className="cat-note">Moods in one click, and the short list: dust, light, stars, far sky, lens</span></span>
    </div>
  );
}

const PAGES: Array<[CategoryId, string]> = [['dust', 'Dust'], ['light', 'Light'], ['lens', 'Lens and film'], ['background', 'Background (far sky, quality)'], ['stars', 'Stars']];

export function SpacePanel() {
  const s = useStore();
  const space = s.world!.get('map_space', s.spaceId)!;
  const saved = mapLook(space), look = s.lookPreview ?? saved, theme = findTheme(look.theme, look, themeLibrary(s.world!));
  const get = (k: string) => look.set[k] ?? theme.values[k];
  const scope = [{ level: 'map' as const }];
  return (
    <div className="panel style-panel" data-testid="space-panel">
      <h3><span className="cat-icon"><Icon name="stars" /></span> Deep space</h3>
      <p className="muted small">A mood sets the look in one click. The sliders under it change it most; every other setting is on the pages listed at the end.</p>
      <Moods />
      {SPACE_SHORT.map((g) => {
        const rows = g.keys.map(([key, label]) => ({ field: FIELD.get(key)!, label })).filter((r) => r.field && fieldInUse(r.field, get));
        if (!rows.length) return null;
        return (
          <div key={g.group} className="look-group" data-testid={`space-short-${g.group.split(' ')[0].toLowerCase()}`}>
            <h4>{g.group}</h4>
            {rows.map((r) => <Control key={r.field.key} field={r.field} scopes={scope} label={r.label} />)}
            {g.group === 'Dust' && (
              <div className="buttons">
                <button onClick={() => { endTry(); s.execute((w) => cmd.setLook(w, s.spaceId, { level: 'map' }, { 'dust.seed': nextArrangement(get('dust.seed')) }, 'Arrange the dust otherwise')); }} title="The same dust, as much and as large, lying elsewhere. Undo brings the last arrangement back" data-testid="space-arrange">Another arrangement</button>
                {/* (D6020) One click to a sky with only the clouds drawn by hand, and one back. */}
                {Number(get('dust.amount')) > 0
                  ? <button onClick={() => { endTry(); s.execute((w) => cmd.setLook(w, s.spaceId, { level: 'map' }, { 'dust.amount': 0 }, 'Leave only the clouds drawn by hand')); }} title="Takes the look’s own dust away. The far sky and the stars stay, and only the clouds you drew yourself are left: dust clouds, nebulae and rifts (the Region tool, E). Undo brings the dust back" data-testid="space-own-clouds">Only my own clouds</button>
                  : <button onClick={() => { endTry(); s.execute((w) => cmd.setLook(w, s.spaceId, { level: 'map' }, { 'dust.amount': Number(theme.values['dust.amount']) > 0 ? Number(theme.values['dust.amount']) : 1.2 }, 'Bring the look’s own dust back')); }} title="The look’s own dust lies over the map again, with the clouds you drew" data-testid="space-own-clouds">The look’s dust too</button>}
              </div>
            )}
          </div>
        );
      })}
      <div className="look-group" data-testid="space-pages">
        <h4>Every setting</h4>
        <p className="muted small">{PAGES.map(([id, name], i) => <span key={id}>{i > 0 && ' · '}<button className="link" onClick={() => s.set({ styleCat: id, selection: null, styleMore: true })} data-testid={`space-page-${id}`}>{name}</button></span>)}</p>
        <p className="muted small">A dust cloud, a nebula or a rift is set by itself by clicking it on the map; a star likewise.</p>
      </div>
    </div>
  );
}
