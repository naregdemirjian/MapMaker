// How a galaxy map looks (D434): the galaxy as photographed (its brightness, dust, young stars, glowing gas, bulge,
// single stars, far galaxies and glow), and the map drawn over it as an atlas of the galaxy: its lines, its places'
// symbols, its star systems and names, and its realms. Docked at the side, so the map changes in view as the look does.
import { useEscapeCloses } from '../keys.ts';
import { useLayoutEffect, useRef } from 'react';
import { useStore } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { DEFAULT_SKY, NAME_FONTS, type SkyLook, type NameFont, type RealmStyle } from '../../space/sky-look.ts';
import { APPEARANCE_PARTS, DEFAULT_APPEARANCE, appearanceOf, sameAppearance, currentRender, type GalaxyAppearance } from '../../space/galaxy-look.ts';
import { designOf } from '../../space/galaxy-map-designs.ts';
import { placeMark, ATLAS_COLOURS } from '../../space/galaxy-marks.ts';
import { MapBordersForm } from './GalaxyMapBorders.tsx';
import { MapLookForm } from './GalaxyMapLook.tsx';
import { MapSectorsForm } from './GalaxyMapSectors.tsx';
import { GalaxyMapTiles } from './GalaxyMapDesigns.tsx';
import { Slider } from './LabelStyles.tsx';
import { Help } from './Help.tsx';
import { Icon } from './Icon.tsx';

const pct = (v: number) => `${Math.round(v * 100)}%`;
const FONTS: Array<[NameFont, string]> = [['sans', 'Plain'], ['serif', 'Serif'], ['mono', 'Typewriter'], ['display', 'Rounded']];
const REALMS: Array<[RealmStyle, string]> = [['borders', 'Territories with borders'], ['glow', 'Soft glows round their systems'], ['none', 'Not drawn']];

/** The atlas's symbols, as the map draws them, with what each stands for. */
const LEGEND: Array<[string, string, string]> = [
  ['our star', 'Sun', 'Our star (the Sun)'], ['nebula', '', 'Nebula'], ['nebula', 'Ring Nebula', 'Planetary nebula'],
  ['star cluster', '', 'Star cluster'], ['globular cluster', '', 'Globular cluster'], ['supernova remnant', '', 'Supernova remains'],
  ['pulsar', '', 'Pulsar'], ['star', '', 'Star'], ['black hole', '', 'Black hole'], ['dwarf galaxy', '', 'Galaxy'], ['star system', '', 'Star system'],
];

function Legend({ background }: { background: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const W = 300, row = 19, H = Math.ceil(LEGEND.length / 2) * row + 6;
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = background; ctx.fillRect(0, 0, W, H);
    ctx.font = `11px ${NAME_FONTS.sans}`;
    ctx.textBaseline = 'middle';
    LEGEND.forEach(([kind, name, label], i) => {
      const x = 14 + (i % 2) * (W / 2), y = 12 + Math.floor(i / 2) * row;
      placeMark(ctx, kind, name, x, y, kind === 'star system' ? 2 : 5, ATLAS_COLOURS[kind] ?? '#ffffff', 1.1);
      ctx.fillStyle = '#dfe6f2';
      ctx.fillText(label, x + 14, y);
    });
  }, [background, H]);
  return <canvas ref={ref} className="galaxy-legend" style={{ width: W, height: H }} data-testid="galaxy-legend" />;
}

export function GalaxyLookDialog({ onStars, inPanel }: { onStars: () => void; inPanel?: boolean }) {
  const s = useStore();
  const space = s.world?.get('map_space', s.spaceId);
  const settings = spaceSettingsOf(space);
  // (space-75, D542; dialogs-13, D552) Escape closes it, as the app's other windows.
  useEscapeCloses(() => s.set({ dialog: null }), !inPanel);
  if (!space || !settings?.galaxy) return null;
  const g = settings.galaxy;
  const look = settings.look ?? DEFAULT_SKY;
  const app = appearanceOf(g.appearance);
  const render = currentRender(g);
  // (D3041) While its 2D map is seen: the map's design, and of the rest what that design shows (the galaxy as it looks, or nothing).
  const mapped = s.galaxyMap(space.id), shows = !mapped || !!designOf(look.galaxyMap?.design).own;
  const close = () => s.set({ dialog: null });
  const setApp = (patch: Partial<GalaxyAppearance>, label?: string) => s.execute((w) => cmd.setGalaxyAppearance(w, space.id, { ...app, ...patch }, label));
  const setLook = (patch: Partial<SkyLook>) => s.execute((w) => cmd.setSkyLook(w, space.id, { ...look, ...patch }, 'Change how the galaxy map is drawn'));
  const colour = (label: string, key: 'grid' | 'names' | 'background', title?: string) => (
    <label className="sky-row" title={title}>{label}<input type="color" value={look[key]} onChange={(e) => setLook({ [key]: e.target.value })} data-testid={`galaxy-look-${key}`} /></label>
  );
  const choice = <T extends string>(label: string, key: keyof SkyLook, options: Array<[T, string]>, title?: string) => (
    <label className="sky-row" title={title}>{label}<select value={String(look[key])} onChange={(e) => setLook({ [key]: e.target.value })} data-testid={`galaxy-look-${key}`}>
      {options.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
    </select></label>
  );
  const slider = (label: string, key: keyof SkyLook, min: number, max: number, step: number, format: (v: number) => string = pct, title?: string) => (
    <label className="sky-row" title={title}>{label}<Slider value={look[key] as number} def={typeof DEFAULT_SKY[key] === 'number' ? DEFAULT_SKY[key] as number : undefined} min={min} max={max} step={step} onCommit={(v) => setLook({ [key]: v })} format={format} testId={`galaxy-look-${key}`} /></label>
  );
  const stale = render && !sameAppearance(appearanceOf(render.appearance), app);
  return (
    <div className={inPanel ? 'sky-look-panel' : 'modal-back see-through'}>
      <div className={inPanel ? 'sky-look in-panel' : 'modal sky-look'} role={inPanel ? undefined : 'dialog'} aria-label="How the galaxy looks" data-testid={inPanel ? 'galaxy-look-panel' : 'galaxy-look-dialog'}>
        {!inPanel && <div className="modal-head"><h2>How the galaxy looks</h2><button className="close icon-only" onClick={close} aria-label="Close"><Icon name="close" /></button></div>}
        <p className="muted">The galaxy's look{'\u00a0'}<Help text="Changes show at once in 3D; a render keeps its look until rendered again." /></p>

        {mapped && <><h4>The map's design</h4><GalaxyMapTiles spaceId={space.id} />
        <h4>Its look</h4><MapLookForm spaceId={space.id} />
        <h4>Borders</h4><MapBordersForm spaceId={space.id} />
        <h4>Sectors</h4><MapSectorsForm spaceId={space.id} /></>}
        {shows && <><h4>The galaxy</h4>
        {APPEARANCE_PARTS.map((p) => (
          <label key={p.key} className="sky-row" title={p.key === 'core' ? `Bulge and bar: ${p.tip}` : p.tip}>{p.key === 'core' ? 'The bright middle' : p.label}
            <Slider value={app[p.key]} def={DEFAULT_APPEARANCE[p.key]} min={p.min} max={p.max} step={p.key === 'exposure' ? 0.05 : 0.05} onCommit={(v) => setApp({ [p.key]: v }, `Galaxy: ${p.label.toLowerCase()}`)} format={pct} testId={`galaxy-look-${p.key}`} />
          </label>
        ))}
        {!sameAppearance(app, DEFAULT_APPEARANCE) && <div className="sky-actions"><button onClick={() => setApp({ ...DEFAULT_APPEARANCE }, 'Galaxy look reset')} data-testid="galaxy-look-reset" title="Reset all the galaxy's sliders">As at first</button></div>}
        {stale && <p className="muted small-note" data-testid="galaxy-look-stale">The render is out of date: render again from the 3D view.</p>}</>}

        {!mapped && <><h4>The map</h4>
        {choice('Places drawn as', 'galaxyMarks', [['atlas', 'Symbols by kind'], ['stars', 'Stars']], 'Each kind its own symbol, or all as stars')}
        {look.galaxyMarks === 'atlas' && <Legend background={look.background} />}
        {look.galaxyMarks === 'stars' && <div className="sky-actions"><button onClick={onStars} data-testid="galaxy-look-stars" title="Their colours, shapes, glows and spikes">How the stars are drawn…</button></div>}
        {choice('Lines', 'galaxyGrid', [['atlas', 'Rings, and directions from the Sun'], ['rings', 'Rings round the middle'], ['none', 'None']], 'Rings round the middle every so many light-years; directions out from the Sun every 30° (galactic longitude: 0° toward the middle, the numbers round the rim)')}
        {choice('Star systems', 'galaxySystems', [['all', 'All'], ['held', 'Only those held'], ['none', 'None']], 'Which of the map\'s star systems are drawn (the one chosen always is)')}
        {look.galaxyGrid !== 'none' && <>{colour('Lines\' colour', 'grid')}{slider('Lines\' strength', 'gridOpacity', 0, 1, 0.02)}</>}
        {colour('Names', 'names')}
        {choice('Lettering', 'nameFont', FONTS)}
        {colour('Background', 'background', 'Background colour (a render keeps its own)')}

        <h4>Realms</h4>
        {choice('Drawn as', 'realms', REALMS, "How countries' and factions' systems are shown")}
        {look.realms !== 'none' && <>
          {slider('Fill', 'realmFill', 0, 1, 0.02)}
          {look.realms === 'borders' && slider('Border', 'realmBorder', 0, 8, 0.1, (v) => (v ? v.toFixed(1) : 'none'))}
          {look.realms === 'borders' && slider('Glow along the edges', 'realmGlow', 0, 2, 0.05, (v) => (v ? v.toFixed(2) : 'none'))}
        </>}</>}
        {!inPanel && <div className="modal-actions"><button onClick={close} data-testid="galaxy-look-close">Done</button></div>}
      </div>
    </div>
  );
}
