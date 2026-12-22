// How the stars look (D130, D131, D132): presets to start from, each shown as a small picture of stars
// drawn as the map would draw them, a look made up by chance, and every part of the look to change: the
// stars, the sky, the lines and names, whether the map is seen in three dimensions or as a flat chart,
// and how realms are drawn. Docked at the side, so the map changes in view as the look does.
import { useEscapeCloses } from '../keys.ts';
import { useLayoutEffect, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { SKY_PRESETS, SKY_KINDS, DEFAULT_SKY, presetLook, randomLook, skyLookOf, type SkyLook, type StarColours, type StarShape, type ChartGrid, type NameFont, type RealmStyle } from '../../space/sky-look.ts';
import { SpaceRenderer, type Holding } from '../../space/space-renderer.ts';
import { makeSpaceView, spaceCamera } from '../../space/space-view.ts';
import type { StarCatalogue, Star } from '../../space/catalogue.ts';
import { seeded } from '../../presentation/looks.ts';
import { PHOTO_CREDIT } from '../../space/planet-photos.ts';
import { Slider } from './LabelStyles.tsx';
import { NumberField } from '../inputs.tsx';
import { GalaxyLookDialog } from './GalaxyLook.tsx';
import { Help, HelpNote } from './Help.tsx';
import { Icon } from './Icon.tsx';

/** A small patch of sky for the presets' pictures: stars of every kind, and two realms meeting. */
const SAMPLE = (() => {
  const rnd = seeded(31), stars: Star[] = [];
  const kinds = ['M5V', 'M2V', 'M4V', 'K7V', 'K5V', 'K1V', 'G2V', 'F5V', 'A1V', 'B8V'];
  const bright: Record<string, number> = { M: 11, K: 7, G: 4.8, F: 3.2, A: 1.4, B: -0.8 };
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2, r = 10 * Math.sqrt(rnd()), spect = kinds[Math.floor(rnd() * kinds.length)];
    stars.push({ id: i + 1, name: `S${i + 1}`, alt: '', x: r * Math.cos(a), y: r * Math.sin(a), z: (rnd() - 0.5) * 4, dist: r, absmag: bright[spect[0]] + (rnd() - 0.5) * 2, spect, system: 0 });
  }
  stars.push({ id: 0, name: 'Sun', alt: '', x: 0, y: 0, z: 0, dist: 0, absmag: 4.83, spect: 'G2V', system: 0 });
  const cat: StarCatalogue = { radiusLy: 10, stars, byId: new Map(stars.map((s) => [s.id, s])) };
  const holdings = new Map<number, Holding>();
  for (const s of stars) {
    if (s.x < -2.5 && s.y > -7) holdings.set(s.id, { owner: 'a', name: 'A', color: '#4f8cff' });
    else if (s.x > 2.5 && s.y < 7) holdings.set(s.id, { owner: 'b', name: 'B', color: '#ff6b5c' });
  }
  return { cat, holdings, wars: [['a', 'b']] as Array<[string, string]> };
})();

/** (space-58, D583) For a solar system: a small Sun, and planets on their orbits (no realms). */
const SOLAR_ORBITS = [1.6, 2.6, 3.8, 5.6, 7.6, 9.6];
const SOLAR_SAMPLE = (() => {
  const kinds = ['K5V', 'G8V', 'A1V', 'M2V', 'K1V', 'B8V'];
  const stars: Star[] = SOLAR_ORBITS.map((r, i) => {
    const a = 0.7 + i * 2.1;
    return { id: i + 1, name: `P${i + 1}`, alt: '', x: r * Math.cos(a), y: r * Math.sin(a), z: 0, dist: r, absmag: 9 - (i % 3), spect: kinds[i], system: 0 };
  });
  stars.push({ id: 0, name: 'Sun', alt: '', x: 0, y: 0, z: 0, dist: 0, absmag: 1.5, spect: 'G2V', system: 0 });
  return { radiusLy: 10, stars, byId: new Map(stars.map((s) => [s.id, s])) } as StarCatalogue;
})();

/** A look drawn small, on the sample patch of sky (or, `solar`, on a small solar system). */
function SkyPicture({ look, w, h, solar = false }: { look: SkyLook; w: number; h: number; solar?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const view = { ...makeSpaceView({ ...spaceCamera(), lat: 32, zoom: 0.3 }, w, h, SAMPLE.cat.radiusLy, look.chart), unit: 0.34 };
    if (solar) new SpaceRenderer().render(ctx, view, SOLAR_SAMPLE, {
      transparent: false, grid: true, dropLines: false, names: 'none', holdings: new Map(), realmNames: false, wars: [],
      look, rings: SOLAR_ORBITS.map((r) => ({ r, label: '' })), axisLabel: null,
    });
    else new SpaceRenderer().render(ctx, view, SAMPLE.cat, {
      transparent: false, grid: true, dropLines: true, names: 'none', holdings: SAMPLE.holdings, realmNames: false, wars: SAMPLE.wars,
      look, rings: [{ r: 5, label: '' }, { r: 10, label: '' }], axisLabel: null,
    });
  }, [look, w, h, solar]);
  return <canvas ref={ref} style={{ width: w, height: h }} />;
}

const COLOURINGS: Array<[StarColours, string]> = [['natural', 'Natural (by their light)'], ['vivid', 'Vivid'], ['pastel', 'Pastel'], ['mono', 'One colour'], ['temperature', 'By temperature (two colours)'], ['owner', 'By holder (realms\' colours)']];
const SHAPES: Array<[StarShape, string]> = [['disc', 'Disc'], ['soft', 'Soft blur'], ['dot', 'Small dot'], ['diamond', 'Diamond'], ['sparkle4', 'Four-pointed sparkle'], ['sparkle6', 'Six-pointed sparkle'], ['ring', 'Ring'], ['square', 'Square'], ['cross', 'Cross']];
const GRIDS: Array<[ChartGrid, string]> = [['rings', 'Rings'], ['squares', 'Squares'], ['hexes', 'Hexes (numbered sectors)'], ['none', 'None']];
const FONTS: Array<[NameFont, string]> = [['sans', 'Plain'], ['serif', 'Serif'], ['mono', 'Typewriter'], ['display', 'Rounded']];
const REALMS: Array<[RealmStyle, string]> = [['borders', 'Territories with borders'], ['glow', 'Soft glows round their stars'], ['none', 'Not drawn']];
const pct = (v: number) => `${Math.round(v * 100)}%`;

/** (D533, looks-16) `inPanel`: drawn in the Looks panel, by parts, instead of as a window over the map. */
export function SkyLookDialog({ inPanel, part }: { inPanel?: boolean; part?: string } = {}) {
  // (D7001) `part`: only that part of it, in the Looks panel.
  const has = (p: string) => !part || part === p;
  const s = useStore();
  const space = s.world?.get('map_space', s.spaceId);
  const settings = spaceSettingsOf(space);
  // (A galaxy map has a look of its own, D434; its stars' look only when its places are drawn as stars.)
  const [stars, setStars] = useState(false);
  const close = () => s.set({ dialog: null });
  // (space-75, D542) Escape closes it, as the app's other windows.
  useEscapeCloses(close, !inPanel);
  if (!space || !settings) return null;
  if (settings.catalogue === 'galaxy' && !stars) return <GalaxyLookDialog inPanel={inPanel} onStars={() => setStars(true)} />;
  const look = settings.look ?? DEFAULT_SKY;
  // (D498) How it is looked at here (the View button), which may differ from the map's own: both ways' choices are offered then.
  const seenChart = !!s.seenSpace(space)?.look?.chart;
  const solarHere = settings.catalogue === 'solar';
  const sideBySide = settings.catalogue === 'solar' && (s.seenSpace(space) ?? settings).layout === 'side-by-side';
  const save = (next: SkyLook, label?: string) => s.execute((w) => cmd.setSkyLook(w, space.id, next, label));
  const set = (patch: Partial<SkyLook>) => save({ ...look, ...patch });
  // (A preset of a look keeps the map flat or not as it is; a chart's preset makes it a chart.)
  const preset = (id: string) => { const p = presetLook(id); save({ ...p, chart: p.chart || look.chart }, `Stars: ${SKY_PRESETS.find((x) => x.id === id)?.name ?? id}`); };
  // (space-63, D545) "Back to …" only once something was changed since the look was picked.
  const base = SKY_PRESETS.some((p) => p.id === look.preset) ? presetLook(look.preset) : null;
  const changedFromPreset = !base ? look.preset !== 'natural' : (Object.keys(base) as Array<keyof SkyLook>).some((k) => k !== 'chart' && k !== 'preset' && JSON.stringify(base[k]) !== JSON.stringify(look[k]));
  const presetButton = (p: (typeof SKY_PRESETS)[number]) => (
    <button key={p.id} className={`sky-preset ${look.preset === p.id ? 'on' : ''}`} onClick={() => preset(p.id)} title={p.name} data-testid={`sky-preset-${p.id}`}>
      <SkyPicture look={skyLookOf({ ...presetLook(p.id), chart: !!p.look.chart })} w={112} h={64} solar={solarHere} />
      <span>{p.name.replace(/ \(.*\)$/, '').replace(/^Chart: (.)/, (_m, c: string) => c.toUpperCase())}</span>
    </button>
  );
  const colour = (label: string, key: 'tint' | 'cool' | 'hot' | 'outlineColour' | 'background' | 'nebulaA' | 'nebulaB' | 'grid' | 'names', title?: string) => (
    <label className="sky-row" title={title}>{label}<input type="color" value={look[key]} onChange={(e) => set({ [key]: e.target.value })} data-testid={`sky-${key}`} /></label>
  );
  const slider = (label: string, key: keyof SkyLook, min: number, max: number, step: number, format: (v: number) => string = pct, title?: string) => (
    <label className="sky-row" title={title}>{label}<Slider value={look[key] as number} def={typeof DEFAULT_SKY[key] === 'number' ? DEFAULT_SKY[key] as number : undefined} min={min} max={max} step={step} onCommit={(v) => set({ [key]: v })} format={format} testId={`sky-${key}`} /></label>
  );
  const choice = <T extends string>(label: string, key: keyof SkyLook, options: Array<[T, string]>, title?: string) => (
    <label className="sky-row" title={title}>{label}<select value={String(look[key])} onChange={(e) => set({ [key]: e.target.value })} data-testid={`sky-${key}`}>
      {options.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
    </select></label>
  );
  return (
    <div className={inPanel ? 'sky-look-panel' : 'modal-back see-through'}>
      <div className={inPanel ? 'sky-look in-panel' : 'modal sky-look'} role={inPanel ? undefined : 'dialog'} aria-label={solarHere ? 'How the solar system looks' : 'How the stars look'} data-testid={inPanel ? 'sky-look-panel' : 'sky-look-dialog'}>
        {!inPanel && <div className="modal-head"><h2>{solarHere ? 'How the solar system looks' : 'How the stars look'}</h2><button className="close icon-only" onClick={close} aria-label="Close"><Icon name="close" /></button></div>}
        {settings.catalogue === 'galaxy' && <div className="sky-actions"><button onClick={() => setStars(false)} data-testid="sky-to-galaxy"><Icon name="arrow-left" size={12} /> How the galaxy looks</button></div>}
        {!part && <HelpNote id="sky-look-intro" times={1}>Pick a look, then change any part of it. <Help text="Pick a look, then change any part; shots and exports draw it the same." /></HelpNote>}
        {/* (space-57, D541) The planets' look first: the choice that matters most on our solar system. */}
        {has('planets') && settings.catalogue === 'solar' && !settings.own && <>
          <h4 data-sky-part="planets">Planets</h4>
          <label className="check" title="Planets and the Moon as lit globes from real photos; Saturn with rings."><input type="checkbox" checked={look.photo} onChange={(e) => set({ photo: e.target.checked })} data-testid="sky-photo" /> As photographed</label>
          {look.photo && <p className="muted small-note" data-testid="sky-photo-credit">{PHOTO_CREDIT}</p>}
          <label className="check" title="The Sun as a blazing point with rays, not a disc."><input type="checkbox" checked={look.sunAsStar} onChange={(e) => set({ sunAsStar: e.target.checked })} data-testid="sky-sunAsStar" /> The Sun as a star</label>
        </>}
        {/* The looks by kind (D217): drawn for the story, illustrated charts, or as photographed. */}
        {has('ready') && <>
        {SKY_KINDS.map((k) => (
          <section key={k.id} className="sky-kind" data-testid={`sky-kind-${k.id}`}>
            <h4 title={k.hint}>{k.name}</h4>
            {k.id === 'chart' && <p className="muted small-note" data-testid="sky-charts-note">These also show the map as a flat chart.</p>}
            <div className="sky-presets">{SKY_PRESETS.filter((p) => p.kind === k.id).map(presetButton)}</div>
          </section>
        ))}
        <div className="sky-actions">
          <button onClick={() => save(randomLook(Math.random, look.chart), 'Stars: a look by chance')} data-testid="sky-surprise" title="A random look; press again for another.">Surprise me</button>
          {changedFromPreset && <button onClick={() => preset(SKY_PRESETS.some((p) => p.id === look.preset) ? look.preset : 'natural')} data-testid="sky-reset" title="Back to the look as its preset has it">Back to "{SKY_PRESETS.find((p) => p.id === look.preset)?.name.replace(/ \(.*\)$/, '') ?? 'Natural'}"</button>}
        </div>
        </>}

        {/* (space-59, D541) Side by side draws neither: hidden there, so nothing changes unseen. */}
        {has('seen') && sideBySide && part && <p className="muted small-text">Side by side has neither depth nor a chart.</p>}
        {has('seen') && !sideBySide && <>
        {/* (space-21, D545) The View button sees it in 3D or as a chart; the map's own way (for its shots and exports) is
            folded here, open when the two differ. */}
        <details data-sky-part="seen" className="sky-seen-more" open={!!part || seenChart !== !!look.chart} data-testid="sky-seen">
        <summary>The map's own way, for shots and exports: {look.chart ? 'a flat chart' : 'three dimensions'}</summary>
        <div className="seg sky-seen">
          {/* (D498) Here it is the map's own (its shots and exports too); View › Chart is only how you see it. What was chosen there is let go. */}
          <button className={!look.chart ? 'on' : ''} onClick={() => { s.forgetSpaceChart(space.id); set({ chart: false }); s.notify(); }} data-testid="sky-3d" title="Stars in their places in space, the view turning round them (for this map's shots and exports too)">In three dimensions</button>
          <button className={look.chart ? 'on' : ''} onClick={() => { s.forgetSpaceChart(space.id); set({ chart: true }); s.notify(); }} data-testid="sky-chart" title="Seen straight down: drag to move, right-drag to turn. (for this map's shots and exports too)">As a flat chart</button>
        </div>
        {seenChart !== !!look.chart && <p className="muted small-note" data-testid="sky-seen-note">You are looking at it {seenChart ? 'as a flat chart' : 'in three dimensions'} (the View button): that is only how you see it. The choice here is the map's own, for its shots and exports too.</p>}
        </details>
        {(look.chart || seenChart) && <>
          {choice('Grid', 'chartGrid', GRIDS, 'The chart\'s lines: rings round the middle, squares or numbered hexes')}
          {look.chartGrid !== 'rings' && look.chartGrid !== 'none' && (
            <label className="sky-row" title={solarHere ? 'Au between the lines (0: as the rings)' : 'Light-years between lines (0: automatic).'}>{solarHere ? 'Every (au)' : 'Every (light-years)'}<NumberField value={look.chartSpacing} def={DEFAULT_SKY.chartSpacing} min={0} max={1e6} step={1} onCommit={(v) => set({ chartSpacing: v })} testId="sky-chartSpacing" /></label>
          )}
          {choice('Heights above the plane', 'heights', [['numbers', solarHere ? 'As numbers (au)' : 'As numbers (light-years)'], ['symbols', 'As marks (filled: above)'], ['none', 'Not shown']], 'How far above or below the plane each star stands, beside it')}
        </>}
        {(!look.chart || !seenChart) && (
          <label className="check"><input type="checkbox" checked={look.dropLines} onChange={(e) => set({ dropLines: e.target.checked })} data-testid="sky-dropLines" /> Lines down to the plane</label>
        )}
        </>}

        {has('stars') && <>
        <h4 data-sky-part="stars">Stars</h4>
        {choice('Colours', 'colours', COLOURINGS)}
        {look.colours === 'mono' && colour('Colour', 'tint')}
        {look.colours === 'owner' && colour('Stars no one holds', 'tint')}
        {look.colours === 'temperature' && <>{colour('Coolest', 'cool')}{colour('Hottest', 'hot')}</>}
        {look.colours !== 'mono' && look.colours !== 'owner' && <>
          {slider('Tint', 'tintAmount', 0, 1, 0.05)}
          {look.tintAmount > 0 && colour('Tinted with', 'tint')}
        </>}
        {choice('Shape', 'shape', SHAPES)}
        {slider('Size', 'size', 0.3, 3, 0.05)}
        {slider('Brighter, larger', 'sizeByBrightness', 0, 1, 0.05, pct, 'How much larger the brighter stars are drawn (0: all alike)')}
        {slider('Glow', 'glow', 0, 4, 0.1, pct, 'How far each star\'s glow reaches')}
        {look.glow > 0 && slider('Glow strength', 'glowStrength', 0, 1, 0.05)}
        <label className="sky-row" title="Rays of light from the brighter stars, as telescopes see them">Spikes<select value={look.spikes} onChange={(e) => set({ spikes: Number(e.target.value) })} data-testid="sky-spikes">
          {[0, 2, 4, 6, 8].map((n) => <option key={n} value={n}>{n ? `${n} spikes` : 'None'}</option>)}
        </select></label>
        {look.spikes > 0 && <>
          {slider('Spike length', 'spikeLength', 0.2, 4, 0.1)}
          {slider('Spikes turned', 'spikeAngle', -90, 90, 5, (v) => `${v}°`)}
        </>}
        {slider('Halo', 'halo', 0, 1, 0.05, pct, 'A thin ring round the brighter stars')}
        {slider('Outline', 'outline', 0, 4, 0.1, pct, 'An edge round each star, as on a printed chart')}
        {look.outline > 0 && colour('Outline colour', 'outlineColour')}
        {slider('Twinkle (in shots)', 'twinkle', 0, 1, 0.05, pct, 'Stars flicker, each at its own pace, as a shot plays and in its exports')}
        </>}

        {has('sky') && <>
        <h4 data-sky-part="sky">Sky</h4>
        {colour('Background', 'background')}
        <label className="check sky-row-check"><input type="checkbox" checked={!!look.backgroundGlow} onChange={(e) => set({ backgroundGlow: e.target.checked ? '#1a1430' : null })} data-testid="sky-glow-middle" /> A glow toward the middle
          {look.backgroundGlow && <input type="color" value={look.backgroundGlow} onChange={(e) => set({ backgroundGlow: e.target.value })} data-testid="sky-backgroundGlow" />}</label>
        {slider('Nebulae', 'nebula', 0, 1, 0.05, pct, 'Soft clouds of colour across the sky (they turn with the view)')}
        {look.nebula > 0 && <>{colour('Nebula colour', 'nebulaA')}{colour('Second colour', 'nebulaB')}</>}
        {slider('Far stars', 'farStars', 0, 2, 0.1, pct, 'The faint stars far beyond the map')}
        </>}

        {has('lines') && <>
        <h4 data-sky-part="lines">Lines and names</h4>
        {colour('Lines', 'grid')}
        {slider('Lines\' strength', 'gridOpacity', 0, 1, 0.02)}
        {colour('Names', 'names')}
        {choice('Lettering', 'nameFont', FONTS)}
        </>}

        {has('realms') && <>
        <h4 data-sky-part="realms">Realms{look.realms === 'borders' && <> <Help text="Borders run between held stars, fronts where enemies meet; stars change hands gradually in shots." /></>}</h4>
        {choice('Drawn as', 'realms', REALMS, 'How the stars held by countries and factions are shown')}
        {look.realms !== 'none' && <>
          {slider('Fill', 'realmFill', 0, 1, 0.02)}
          {look.realms === 'borders' && slider('Border', 'realmBorder', 0, 8, 0.1, pct)}
          {look.realms === 'borders' && slider('Glow along the edges', 'realmGlow', 0, 2, 0.05, pct)}
        </>}
        </>}
        {!inPanel && <div className="modal-actions"><button onClick={close} data-testid="sky-close">Done</button></div>}
      </div>
    </div>
  );
}
