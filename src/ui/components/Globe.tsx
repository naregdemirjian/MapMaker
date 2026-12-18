// The Globe view (D444; a view of the map open and no longer a studio, D439): the globe itself with its overlays
// (how it is shown, views to go to, where the camera is, the frame meter, the loading), its look, its time, and its
// speed and pictures. The globe is drawn by its own bundle (src/globe3d/), loaded the first time the view is chosen;
// these only set and show (globe-state.ts).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_SETTINGS, MAP_LOOKS, GLOBE_WORLDS, presetsFor, lampLit, type GlobeSettings, type Stats } from '../../globe3d/settings.ts';
import { useStore, store, type MenuItem } from '../store.ts';
import { Help } from './Help.tsx';
import { useGlobe, showGlobe, hideGlobe, globeForMap, globeOpensOver, retryGlobe, setGlobe, setGlobeTime, goToPreset, setMeter, runSpeedTest, saveGlobePicture, goToEclipse, seeEclipseFrom, forgetEclipse, keepLook, showLook, forgetLook, setGlobePath, makeFilm, stopFilm, type GlobeUi } from '../globe-state.ts';
import { VIDEO_QUALITIES, type VideoFormat, type VideoQuality } from '../../export/video-codecs.ts';
import type { PathKind } from '../../globe3d/paths.ts';
import type { Reach } from '../../globe3d/far.ts';
import { globeReach } from '../../domain/links.ts';
import { ResetButton } from '../shell/Reset.tsx';
import { QuietMenu, QuietViews, mapCalm } from './QuietMenu.tsx';

const FRAME_MS = 1000 / 60;

// (No side for 0° and 180°: "0° S" was shown for the Sun a little south of the equator.)
const deg = (v: number, pos: string, neg: string) => { const r = Math.round(Math.abs(v)); return r === 0 || r === 180 ? `${r}°` : `${r}° ${v >= 0 ? pos : neg}`; };
const place = (lon: number, lat: number) => `${deg(lat, 'N', 'S')}, ${deg(lon, 'E', 'W')}`;
const km = (v: number) => (v >= 100 ? Math.round(v).toLocaleString('en-GB') : v.toFixed(1));
/** A number with a sensible few figures (2.4, 24, 240, 2,400). */
const fig = (v: number) => (v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString('en-GB'));
const LY = 9.4607304725808e12;
/**
 * (D448) Where the camera is: near, its height and the place under it; far out (past the Moon), how far it is from the
 * world, in millions or billions of km, then light-years.
 */
function whereText(alt: number, lon: number, lat: number, world: string): string {
  const from = world === 'earth' ? 'the Earth' : world === 'invented' ? 'the planet' : world[0].toUpperCase() + world.slice(1);
  if (alt < 2e6) return `${km(alt)} km up · over ${place(lon, lat)}`;
  if (alt < 1e9) return `${fig(alt / 1e6)} million km from ${from}`;
  if (alt < 0.05 * LY) return `${fig(alt / 1e9)} billion km from ${from}`;
  return `${alt < 0.95 * LY ? (alt / LY).toFixed(2) : fig(alt / LY)} light-years from ${from}`;
}

/** (D448) The camera's paths: each started from where the camera is; the one running clicked again, or the camera moved, stops it. */
const PATHS: Array<{ id: Exclude<PathKind, 'still'>; name: string; hint: string; earth?: boolean; far?: boolean }> = [
  { id: 'orbit', name: 'Round the world', hint: 'The camera goes round the world, one turn in 48 seconds (click again, or move the camera, to stop)' },
  { id: 'station', name: 'Ride a station’s orbit', hint: 'The camera rides a space station’s orbit from the place under it: 420 km up, round in 93 minutes by the clock, looking the way the camera looked (from further, ahead to the horizon; right-drag looks around without stopping it; the clock runs at a minute a second if it was stopped)' },
  { id: 'shadow', name: 'Over the shadow', earth: true, hint: 'Over the Moon’s shadow, from 9,000 km, as it crosses the Earth by the clock (ten minutes a second if it was stopped): go to an eclipse of the Sun first' },
  { id: 'out', name: 'Out to the galaxy', far: true, hint: 'The camera goes out, ten times further every two seconds: past the Moon to the planets, the nearby stars and the whole Milky Way, half a minute away (scroll out to go there by hand)' },
];
/**
 * (D442) The way out by how far the map's links lead: its name, where it ends, and what would take it further.
 */
const OUT: Record<Exclude<Reach, 'moon'>, { name: string; scroll: string; hint: string }> = {
  solar: { name: 'Out to the solar system', scroll: 'out to the solar system', hint: 'The camera goes out, ten times further every two seconds: past the Moon to the whole solar system (scroll out to go there by hand). It stops there: link the solar system’s map to a map of the nearby stars to go on to the stars' },
  stars: { name: 'Out to the stars', scroll: 'out to the stars', hint: 'The camera goes out, ten times further every two seconds: past the Moon to the planets and the nearby stars (scroll out to go there by hand). It stops there: link the star map to a map of the Milky Way to go on to the galaxy' },
  galaxy: { name: 'Out to the galaxy', scroll: 'out to the galaxy', hint: 'The camera goes out, ten times further every two seconds: past the Moon to the planets, the nearby stars and the whole Milky Way, half a minute away (scroll out to go there by hand)' },
};

const SHEET_KEY = 'mapmaker.globeSheet', HELP_KEY = 'mapmaker.globeHelpSeen';
type Sheet = 'look' | 'films';
function keptSheet(): Sheet | null {
  try { const v = localStorage.getItem(SHEET_KEY); return v === 'look' || v === 'films' ? v : null; } catch { return null; }
}

/**
 * The Globe view (D439): the globe in the map's place, of the map open, with what belongs to it and comes and goes
 * with it: over it, how it is shown, the places to go, the camera's paths; beside it when asked for, its look, or its
 * pictures and films; under it, its clock.
 */
export function GlobePanel() {
  const g = useGlobe();
  const s = useStore(), spaceId = s.spaceId;
  // (D442) How far out this map's links lead: found again when a link is made or taken away.
  const reach = s.world ? globeReach(s.world, s.world.get('map_space', spaceId)) : 'moon';
  const box = useRef<HTMLDivElement>(null);
  const [sheet, setSheetNow] = useState<Sheet | null>(keptSheet);
  const setSheet = (v: Sheet | null) => { setSheetNow(v); try { localStorage.setItem(SHEET_KEY, v ?? ''); } catch { /* storage may be unavailable */ } };
  useEffect(() => {
    const el = box.current!;
    // (Just chosen: it opens over the place the flat map was looking at.)
    if (store.globeFresh) {
      store.globeFresh = false;
      const c = store.camera;
      if (c.projection !== 'flat' && Number.isFinite(c.lon) && Number.isFinite(c.lat)) globeOpensOver(c.lon, c.lat, c.zoom);
    }
    showGlobe(el);
    return () => hideGlobe(el);
  }, []);
  // (Another map opened under the view: the globe is that map's.)
  useEffect(() => { globeForMap(); }, [spaceId, reach]);
  const st = g.stats;
  const earth = g.settings.world === 'earth', solar = g.scope === 'solar';
  // (The Sun's and the Moon's shadows are seen in the looks the Sun lights: under the lamp there are none.)
  const sunlit = solar || !lampLit(g.settings.mapLook);
  const far = g.far && g.settings.world !== 'invented';
  const out = OUT[g.reach === 'moon' ? 'galaxy' : g.reach];
  // (D495) On the Timeline the globe is a quiet preview: what is over it, and its clock, wait behind one faint ☰.
  const quiet = mapCalm(s.pageNow(), false, s.onStarMap).quiet;
  const moveHelp = `Drag to turn · right-drag to look around · scroll to come closer${far ? ` (or ${out.scroll})` : ''} · W A S D to fly, R F up and down, Shift faster · Space runs the clock`;
  const [helpFull] = useState(() => { try { const n = Number(localStorage.getItem(HELP_KEY)) || 0; localStorage.setItem(HELP_KEY, String(n + 1)); return n < 3; } catch { return true; } });
  const openAt = (e: React.MouseEvent<HTMLElement>, items: MenuItem[]) => { const r = e.currentTarget.getBoundingClientRect(); store.set({ menu: { x: r.left, y: r.bottom + 2, items } }); };
  const hud = <>
          <div className="globe-hud globe-top-left">
            <div className="globe-presets" role="group" aria-label="What is shown">
              {solar
                ? <label className="globe-pick">Planet <select value={g.settings.world} onChange={(e) => setGlobe({ world: e.target.value as GlobeSettings['world'] })} data-testid="globe-world-quick" title="The planet of this solar system shown as a globe">
                    {GLOBE_WORLDS.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select></label>
                : <label className="globe-pick">Shown as <select value={g.settings.mapLook} onChange={(e) => setGlobe({ mapLook: e.target.value as GlobeSettings['mapLook'] })} data-testid="globe-look-quick" title={MAP_LOOKS.find((l) => l.id === g.settings.mapLook)?.hint}>
                    {MAP_LOOKS.map((l) => <option key={l.id} value={l.id} title={l.hint}>{LOOK_NAMES[l.id] ?? l.name}</option>)}
                  </select></label>}
              {/* (D547, planets-15) The places to go and the camera's paths in two small menus; the eclipses in words. */}
              <button className="small globe-menu-button" disabled={!g.ready} onClick={(e) => openAt(e, [
                ...presetsFor(g.settings.world, g.settings.world === 'invented' ? g.invented.name || 'your planet' : undefined, g.settings.world === 'invented' ? g.invented.air : undefined)
                  .map((p): MenuItem => ({ label: p.name, run: () => goToPreset(p.id), testId: `globe-preset-${p.id}` })),
                ...(earth && sunlit ? ['divider' as const,
                  { label: 'Next eclipse of the Sun', run: () => void goToEclipse('solar', 1), testId: 'globe-eclipse-solar-next' },
                  { label: 'Previous eclipse of the Sun', run: () => void goToEclipse('solar', -1), testId: 'globe-eclipse-solar-prev' },
                  { label: 'Next eclipse of the Moon', run: () => void goToEclipse('lunar', 1), testId: 'globe-eclipse-lunar-next' },
                  { label: 'Previous eclipse of the Moon', run: () => void goToEclipse('lunar', -1), testId: 'globe-eclipse-lunar-prev' }] : []),
              ])} data-testid="globe-go-to" title="The places to see the planet from, and the eclipses">Go to ▾</button>
              <button className={`small globe-menu-button ${g.path !== 'still' ? 'on' : ''}`} disabled={!g.ready} onClick={(e) => openAt(e, PATHS.filter((p) => (earth || !p.earth) && (!p.earth || sunlit) && (!p.far || far)).map((p): MenuItem => ({
                label: p.id === 'out' ? out.name : p.id === 'station' && !earth ? 'Ride a low orbit' : p.name, checked: g.path === p.id, disabled: p.id === 'shadow' && g.eclipse?.kind !== 'solar', why: p.id === 'shadow' && g.eclipse?.kind !== 'solar' ? 'Go to an eclipse of the Sun first' : undefined,
                run: () => setGlobePath(g.path === p.id ? 'still' : p.id), testId: `globe-path-${p.id}`,
              })))} data-testid="globe-camera" title="The camera's paths: each starts from where the camera is; chosen again, or the camera moved, it stops">Camera ▾</button>
            </div>
            {earth && sunlit && g.eclipse && <EclipseNote e={g.eclipse} />}
            {earth && sunlit && g.eclipseNone && <div className="globe-hint">{g.eclipseNone}</div>}
            {!solar && g.settings.mapLook !== 'photo' && g.map.problem && <div className="globe-hint" data-testid="globe-map-problem">{g.map.problem}</div>}
            {g.settings.world === 'invented' && (g.invented.problem ?? g.invented.waiting) && <div className="globe-hint" data-testid="globe-invented-wait">{g.invented.problem ?? g.invented.waiting}</div>}
            {/* (D548, planets-14) The help line on the first few visits; then behind a small ?. */}
            {helpFull ? <div className="globe-hint">{moveHelp}</div> : <Help label="How to move round the globe" className="globe-help">{moveHelp}</Help>}
          </div>
          <div className="globe-hud globe-top-right">
            <div className="globe-presets globe-sheet-buttons">
              <button className={`small ${sheet === 'look' ? 'on' : ''}`} onClick={() => setSheet(sheet === 'look' ? null : 'look')} title="How the globe looks: your map on it, clouds, city lights, relief, the air, the stars, the camera" data-testid="globe-open-look">Look</button>
              <button className={`small ${sheet === 'films' ? 'on' : ''}`} onClick={() => setSheet(sheet === 'films' ? null : 'films')} title="Pictures and films of the globe, how it is drawn, a test of its speed" data-testid="globe-open-films">Pictures and films</button>
            </div>
            {/* (D551, planets-64) Shown while the pointer is over the globe or it moves. */}
            {st && g.ready && <div className={`globe-where ${st.kind === 'quick' ? 'moving' : ''}`} data-testid="globe-where">{whereText(st.altitude, st.lon, st.lat, g.settings.world)}</div>}
          </div>
  </>;
  return (
    <div className="globe-view" data-testid="globe-view">
      <div className="globe-main">
        <div className="globe-panel" data-testid="globe-panel" data-ready={g.ready ? 'yes' : 'no'} data-kind={st?.kind ?? 'none'} data-drawn={st?.drawn ?? 0} data-world={g.settings.world}>
          <div className="globe-box" ref={box} />
          {quiet ? <QuietMenu title="The globe's own choices: what is shown, the camera, its look, pictures and films, its clock"><QuietViews />{hud}<GlobeTimePanel /></QuietMenu> : hud}
          {/* (D505, planets-1) A quiet globe shows the globe alone: no frame meter over it. */}
          {g.meter && st && g.ready && !quiet && <Meter st={st} />}
          {g.progress && !g.error && (
            <div className="globe-loading" data-testid="globe-loading">
              <div>{g.progress.what}…</div>
              <div className="globe-bar"><div style={{ width: `${Math.round((100 * g.progress.done) / Math.max(1, g.progress.total))}%` }} /></div>
              <div className="muted">The globe’s pictures (15 MB) are read once a visit; the app goes on meanwhile.</div>
            </div>
          )}
          {g.error && (
            <div className="globe-loading globe-error" data-testid="globe-error">
              <div>The globe cannot be shown.</div>
              <div className="muted">{g.error}</div>
              <button className="small" onClick={retryGlobe}>Try again</button>
            </div>
          )}
        </div>
        {sheet && (
          <aside className="globe-sheet" data-testid="globe-sheet">
            <div className="globe-sheet-head">
              <b>{sheet === 'look' ? 'Look' : 'Pictures and films'}</b>
              <button className="small" onClick={() => setSheet(null)} aria-label="Close" title="Close" data-testid="globe-sheet-close">×</button>
            </div>
            <div className="globe-sheet-body">{sheet === 'look' ? <GlobeLookPanel /> : <GlobeSpeedPanel />}</div>
          </aside>
        )}
      </div>
      {!quiet && <GlobeTimePanel />}
    </div>
  );
}

/** The looks as the quick choice over the globe names them. */
const LOOK_NAMES: Partial<Record<GlobeSettings['mapLook'], string>> = { photo: 'A photograph from space', map: 'Your map, as drawn', atlas: 'An atlas globe', tint: 'The photograph, tinted by your map', night: 'Night, your borders glowing', glass: 'A glass globe' };

const ECLIPSE_TYPES: Record<string, string> = { total: 'Total', annular: 'Ring-shaped', partial: 'Partial', penumbral: 'Faint (penumbral)' };

/** The eclipse gone to (D446): which, when, where it is greatest, and from where to see it. */
function EclipseNote({ e }: { e: NonNullable<GlobeUi['eclipse']> }) {
  const d = new Date(Math.round(e.time / 60000) * 60000);   // (to the nearest minute)
  const pad = (n: number) => String(n).padStart(2, '0');
  const what = `${ECLIPSE_TYPES[e.type]} eclipse of the ${e.kind === 'solar' ? 'Sun' : 'Moon'}`;
  const where = e.kind === 'solar' ? `greatest over ${place(e.lon, e.lat)}` : `the Moon overhead at ${place(e.lon, e.lat)}`;
  return (
    <div className="globe-hint globe-eclipse" data-testid="globe-eclipse">
      <b>{what}</b> · {d.getUTCDate()} {MONTHS[d.getUTCMonth()]} {d.getUTCFullYear()}, {pad(d.getUTCHours())}:{pad(d.getUTCMinutes())} UTC · {where}
      <span className="globe-ecl-from">
        <button className={`small ${e.from === 'space' ? 'on' : ''}`} onClick={() => void seeEclipseFrom('space')} title={e.kind === 'solar' ? 'The Moon’s shadow on the Earth, from above' : 'The Moon in the Earth’s shadow, from near it'} data-testid="globe-eclipse-space">From space</button>
        <button className={`small ${e.from === 'ground' ? 'on' : ''}`} onClick={() => void seeEclipseFrom('ground')} title={e.kind === 'solar' ? 'From the ground where it is greatest, looking at the Sun' : 'From the ground with the Moon overhead'} data-testid="globe-eclipse-ground">From the ground</button>
        <button className="small" onClick={forgetEclipse} title="Close this note" aria-label="Close" data-testid="globe-eclipse-close">×</button>
      </span>
    </div>
  );
}

/** The frame meter (P12): how fast the globe is drawn while it moves, and the slowest frame. */
function Meter({ st }: { st: Stats }) {
  const moving = st.fps !== null;
  const good = !moving || ((st.fps ?? 0) >= 57 && (st.longest ?? 0) < 2.2 * FRAME_MS);
  const fair = !moving || (st.fps ?? 0) >= 45;
  const parts: string[] = [];
  if (moving) {
    parts.push(`${st.fps} frames a second`, `slowest ${st.longest} ms`);
    if (st.scale < 0.995) parts.push(`drawn at ${Math.round(st.scale * 100)} % size`);
  } else parts.push(st.kind === 'sharp' ? 'Still: the sharp frame' : 'Still');
  if (st.gpuMs !== null) parts.push(`card ${st.gpuMs.toFixed(1)} ms a frame`);
  return (
    <div className={`globe-hud globe-meter ${good ? 'good' : fair ? 'fair' : 'slow'}`} data-testid="globe-meter" title="The frame meter: frames drawn a second while the globe moves (60 is the aim), the slowest of the last few, and the graphics card's own time for a frame where it keeps one. Nothing is drawn while nothing moves.">
      <span className="dot" />{parts.join(' · ')}{st.software && ' · no graphics card in use: drawn in software, slowly'}
    </div>
  );
}

// ---------------------------------------------------------------- settings
/** A slider that changes the globe at once (it is drawn again as it moves). */
function Range({ label, value, def, min, max, step, format, onChange, testId, hint }: {
  label: string; value: number; def: number; min: number; max: number; step: number; format: (v: number) => string;
  onChange: (v: number) => void; testId: string; hint?: string;
}) {
  return (
    <label className="globe-row" title={hint}>
      <span className="globe-row-name">{label}</span>
      <span className="slider">
        <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} data-testid={testId} />
        <span className="slider-value">{format(value)}</span>
        <ResetButton def={format(def)} at={value === def} onReset={() => onChange(def)} />
      </span>
    </label>
  );
}

function Check({ label, value, onChange, testId, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; testId: string; hint?: string }) {
  return (
    <label className="check globe-check" title={hint}>
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} data-testid={testId} />{label}
    </label>
  );
}

/** (D447) A colour chosen, and how strongly it is laid on where it has a strength (0: as made). */
function Colour({ label, value, def, onChange, testId, hint, amount }: {
  label: string; value: string; def: string; onChange: (v: string) => void; testId: string; hint?: string;
  amount?: { value: number; def: number; onChange: (v: number) => void; testId: string };
}) {
  return (
    <div className="globe-row" title={hint}>
      <span className="globe-row-name">{label}</span>
      <span className="slider">
        <input type="color" className="globe-colour" value={value} aria-label={label}
          onChange={(e) => { onChange(e.target.value); if (amount && amount.value === 0) amount.onChange(0.8); }} data-testid={testId} />
        {amount && <input type="range" min={0} max={1} step={0.05} value={amount.value} aria-label={`${label}: how strongly`} onChange={(e) => amount.onChange(Number(e.target.value))} data-testid={amount.testId} />}
        {amount && <span className="slider-value">{pct(amount.value)}</span>}
        {!amount && <span className="globe-colour-fill" />}
        <ResetButton def={amount ? 'as made' : def} at={amount ? amount.value === amount.def : value === def} onReset={() => (amount ? amount.onChange(amount.def) : onChange(def))} />
      </span>
    </div>
  );
}

/** (D447) The invented planet's looks kept by name: shown again, or let go; the look now kept. */
function KeptLooks({ looks }: { looks: GlobeUi['looks'] }) {
  const [name, setName] = useState('');
  const keep = () => { if (name.trim()) { keepLook(name); setName(''); } };
  return (
    <>
      {looks.length > 0 && <div className="globe-looks" role="group" aria-label="Looks kept">
        {looks.map((l) => (
          <span key={l.name} className="globe-kept">
            <button className="small" title={`Show ${l.name} again`} onClick={() => showLook(l.name)} data-testid={`globe-kept-${l.name}`}>{l.name}</button>
            <button className="small" title={`Forget ${l.name}`} aria-label={`Forget ${l.name}`} onClick={() => forgetLook(l.name)}>×</button>
          </span>
        ))}
      </div>}
      <div className="globe-keep">
        <input type="text" placeholder="A name for this look" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') keep(); }} data-testid="globe-keep-name" />
        <button className="small" disabled={!name.trim()} onClick={keep} title="Keep the colours, rings, air and camera settings now under this name, for any of your planets" data-testid="globe-keep">Keep</button>
      </div>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="section">
      <div className="section-head">{title}</div>
      <div className="section-body globe-section">{children}</div>
    </div>
  );
}

const pct = (v: number) => `${Math.round(v * 100)} %`;
const times = (v: number) => `× ${v.toFixed(2).replace(/\.?0+$/, '')}`;
const stops = (v: number) => (v === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}`);

/** How the globe looks. */
export function GlobeLookPanel() {
  const { settings: s, map, invented, looks, scope } = useGlobe();
  const d = DEFAULT_SETTINGS;
  const set = (patch: Partial<GlobeSettings>) => setGlobe(patch);
  const atDefault = (Object.keys(d) as Array<keyof GlobeSettings>).every((k) => k === 'time' || k === 'speed' || k === 'quality' || k === 'world' || s[k] === d[k]);
  const onMap = s.mapLook !== 'photo';
  const earth = s.world === 'earth', own = s.world === 'invented';
  const hasAir = own ? invented.air : GLOBE_WORLDS.find((w) => w.id === s.world)?.air ?? true;
  return (
    <div className="globe-settings" data-testid="globe-look">
      {/* (D439) A planet map's globe is its own world; a solar system's shows one of its planets, chosen here. */}
      {own && <Section title="Your planet">
        {/* (D551, views-69) The planet is chosen with “Planet” over the globe: no second row of them here. */}
        {own && <div className="muted" data-testid="globe-invented-note">{invented.problem ?? invented.waiting ?? `${invented.name}: its land as the map shows it${map.date ? ` on ${map.date}` : ''}.`}</div>}
      </Section>}
      {scope !== 'solar' && (earth || own) && <Section title="Your map">
        {/* (D551, views-69) How the map lies on the globe is chosen with "Shown as" over it: here only its strength and names. */}
        {!onMap && <div className="muted">Choose how your map shows with “Shown as” over the globe.</div>}
        {onMap && <Range label="Strength" value={s.mapStrength} def={d.mapStrength} min={0} max={2} step={0.05} format={times} onChange={(v) => set({ mapStrength: v })} testId="globe-map-strength" hint="How strongly your map shows" />}
        {onMap && <Check label="Names" value={s.names} onChange={(v) => set({ names: v })} testId="globe-names-on" hint="Your map's country and city names, upright over the globe, placed so that none overlap" />}
        {onMap && <div className="muted" data-testid="globe-map-note">{map.problem ?? `Your map as on ${map.date}, the date History shows${map.drawing ? ' · drawing it…' : ''}`}</div>}
      </Section>}
      {earth && <Section title="The Earth">
        <Check label="Clouds" value={s.clouds} onChange={(v) => set({ clouds: v })} testId="globe-clouds" hint="A picture of the clouds above the ground (Solar System Scope, from NASA's pictures)" />
        <Range label="Amount" value={s.cloudAmount} def={d.cloudAmount} min={0} max={1.5} step={0.05} format={pct} onChange={(v) => set({ cloudAmount: v })} testId="globe-cloud-amount" />
        <Check label="Clouds' shadows" value={s.cloudShadows} onChange={(v) => set({ cloudShadows: v })} testId="globe-cloud-shadows" hint="The clouds' shadows on the ground, moving with the Sun" />
        <Range label="City lights" value={s.lights} def={d.lights} min={0} max={3} step={0.05} format={times} onChange={(v) => set({ lights: v })} testId="globe-lights" hint="The lights at night (NASA's Black Marble), coming on through dusk" />
        <Range label="Relief" value={s.relief} def={d.relief} min={0} max={3} step={0.05} format={times} onChange={(v) => set({ relief: v })} testId="globe-relief" hint="Mountains lit and shaded from the app's own heights of the Earth" />
        <Check label="The Sun on the sea" value={s.sunOnSea} onChange={(v) => set({ sunOnSea: v })} testId="globe-glint" hint="The bright glint of the Sun on water; land does not shine" />
      </Section>}
      {own && <Section title="The ground">
        <Range label="Relief" value={s.relief} def={d.relief} min={0} max={3} step={0.05} format={times} onChange={(v) => set({ relief: v })} testId="globe-relief" hint="The planet's mountains lit and shaded from its own heights" />
        <Check label="The Sun on the sea" value={s.sunOnSea} onChange={(v) => set({ sunOnSea: v })} testId="globe-glint" hint="The bright glint of the Sun on water; land does not shine" />
        <Colour label="Sea" value={s.seaColour} def={d.seaColour} onChange={(v) => set({ seaColour: v })} testId="globe-sea-colour" hint="The sea in another colour, its depths still showing (the strength: none is the sea as made)"
          amount={{ value: s.seaStrength, def: d.seaStrength, onChange: (v) => set({ seaStrength: v }), testId: 'globe-sea-strength' }} />
        <Colour label="Land" value={s.landColour} def={d.landColour} onChange={(v) => set({ landColour: v })} testId="globe-land-colour" hint="The land in another colour, its light and shade still showing; snow and ice stay white (the strength: none is the land as made)"
          amount={{ value: s.landStrength, def: d.landStrength, onChange: (v) => set({ landStrength: v }), testId: 'globe-land-strength' }} />
      </Section>}
      {own && <Section title="Rings">
        <Check label="Rings" value={s.rings} onChange={(v) => set({ rings: v })} testId="globe-rings" hint="Rings round the planet's equator, their bands from Saturn's, casting their shadow on it and its shadow on them" />
        {s.rings && <>
          <Range label="Inner edge" value={s.ringInner} def={d.ringInner} min={1.05} max={3.5} step={0.05} format={times} onChange={(v) => set({ ringInner: v, ringOuter: Math.max(s.ringOuter, Math.min(4, v + 0.05)) })} testId="globe-ring-inner" hint="Where the rings begin, in the planet's radii from its centre" />
          <Range label="Outer edge" value={s.ringOuter} def={d.ringOuter} min={1.1} max={4} step={0.05} format={times} onChange={(v) => set({ ringOuter: v, ringInner: Math.min(s.ringInner, v - 0.05) })} testId="globe-ring-outer" hint="Where the rings end, in the planet's radii from its centre" />
          <Range label="Density" value={s.ringOpacity} def={d.ringOpacity} min={0} max={1} step={0.05} format={pct} onChange={(v) => set({ ringOpacity: v })} testId="globe-ring-density" hint="How much of the light behind the rings they hide" />
          <Colour label="Colour" value={s.ringColour} def={d.ringColour} onChange={(v) => set({ ringColour: v })} testId="globe-ring-colour" hint="The rings' colour (their bands as Saturn's)" />
        </>}
      </Section>}
      {hasAir && <Section title="The air">
        <Check label="Air" value={s.air} onChange={(v) => set({ air: v })} testId="globe-air" hint="The blue edge, red sunsets and the band of twilight, from how air scatters light" />
        <Range label="Thickness" value={s.airThickness} def={d.airThickness} min={0.25} max={3} step={0.05} format={times} onChange={(v) => set({ airThickness: v })} testId="globe-air-thickness" />
        <Range label="Haze" value={s.haze} def={d.haze} min={0} max={4} step={0.05} format={times} onChange={(v) => set({ haze: v })} testId="globe-haze" hint="Dust and droplets in the air: a paler, whiter edge" />
        {earth && <Check label="Glow of the upper air at night" value={s.airglow} onChange={(v) => set({ airglow: v })} testId="globe-airglow" hint="The faint green line about 95 km up, seen over the night side's edge" />}
        {own && <Colour label="Sky" value={s.skyColour} def={d.skyColour} onChange={(v) => set({ skyColour: v })} testId="globe-sky-colour" hint="The colour the air scatters, which is the sky's and the rim's; the sunsets are its opposite (blue for a red sky, as on Mars)" />}
      </Section>}
      <Section title="The sky">
        <Range label="Stars" value={s.stars} def={d.stars} min={0} max={3} step={0.05} format={times} onChange={(v) => set({ stars: v })} testId="globe-stars" hint="The stars and the Milky Way (NASA's star map, from ESA's Gaia)" />
        {earth && <Check label="The Moon" value={s.moon} onChange={(v) => set({ moon: v })} testId="globe-moon" hint="The Moon where it really is for the date, lit by the Sun" />}
      </Section>
      <Section title="The camera">
        <Range label="Exposure" value={s.exposure} def={d.exposure} min={-3} max={3} step={0.1} format={stops} onChange={(v) => set({ exposure: v })} testId="globe-exposure" hint="Brighter or darker, in stops (each doubles the light)" />
        <Range label="Glow" value={s.glow} def={d.glow} min={0} max={3} step={0.05} format={times} onChange={(v) => set({ glow: v })} testId="globe-glow" hint="The soft glow around bright things, as in a camera's lens" />
        <Range label="Grain" value={s.grain} def={d.grain} min={0} max={3} step={0.05} format={times} onChange={(v) => set({ grain: v })} testId="globe-grain" />
      </Section>
      {own && <Section title="Looks kept">
        <KeptLooks looks={looks} />
      </Section>}
      <div className="globe-foot">
        <button className="small" disabled={atDefault} onClick={() => set({ ...d, time: s.time, speed: s.speed, quality: s.quality, world: s.world })} data-testid="globe-look-reset">{own ? 'Back to the planet as made' : 'Back to the photo’s look'}</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- time
const SPEEDS: Array<{ v: number; name: string; hint: string }> = [
  { v: 1, name: '× 1', hint: 'Real time' },
  { v: 60, name: '× 60', hint: 'A minute a second' },
  { v: 600, name: '× 600', hint: 'Ten minutes a second' },
  { v: 3600, name: '× 3,600', hint: 'An hour a second: a day in 24 seconds' },
];
const DAY = 86400000;
/** The Moon's age in words (29.5 days from new to new). */
function moonText(days: number): string {
  const d = Math.round(days);
  if (d === 0 || d >= 30) return 'a new Moon';
  if (d === 15) return 'a full Moon';
  return `the Moon ${d === 1 ? 'a day' : `${d} days`} old`;
}
const pad = (n: number) => String(n).padStart(2, '0');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The date and time shown, and the clock. */
export function GlobeTimePanel() {
  const { settings: s, stats } = useGlobe();
  const [pick, setPick] = useState(60);
  const d = new Date(s.time);
  const dayStart = Math.floor(s.time / DAY) * DAY;
  const minutes = Math.floor((s.time - dayStart) / 60000);
  const play = (v: number) => { setPick(v || pick); setGlobe({ speed: v }); };
  const isoDate = `${String(d.getUTCFullYear()).padStart(4, '0')}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  return (
    <div className="globe-time" data-testid="globe-time">
      <button className={`small ${s.speed ? 'on' : ''}`} onClick={() => play(s.speed ? 0 : pick)} title={s.speed ? 'Stop the clock (Space on the globe)' : 'Run the clock (Space on the globe)'} data-testid="globe-play">{s.speed ? '❚❚ Stop the clock' : '▶ Run the clock'}</button>
      {SPEEDS.map((x) => <button key={x.v} className={`small ${s.speed === x.v ? 'on' : ''}`} title={x.hint} onClick={() => play(x.v)} data-testid={`globe-speed-${x.v}`}>{x.name}</button>)}
      <span className="globe-date" data-testid="globe-date">{d.getUTCDate()} {MONTHS[d.getUTCMonth()]} {d.getUTCFullYear()} · {pad(d.getUTCHours())}:{pad(d.getUTCMinutes())} world time</span>
      <input type="date" value={isoDate} onChange={(e) => {
        const m = /^(\d{4,})-(\d{2})-(\d{2})$/.exec(e.target.value);
        if (m) setGlobeTime(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) + (s.time - dayStart));
      }} title="The day (world time, as at Greenwich)" data-testid="globe-day" />
      <input className="globe-clock" type="range" min={0} max={1439} step={1} value={minutes} onChange={(e) => setGlobeTime(dayStart + Number(e.target.value) * 60000)} title="The time of day (world time, as at Greenwich): drag to sweep day and night round the Earth" data-testid="globe-time-of-day" />
      <button className="small" onClick={() => setGlobeTime(Date.now())} title="The moment now" data-testid="globe-now">Now</button>
      {stats && <span className="muted globe-sun">The Sun overhead at {place(stats.sunLon, stats.sunLat)}{Number.isFinite(stats.moonDays) ? ` · ${moonText(stats.moonDays)}` : ''}</span>}
    </div>
  );
}

// ---------------------------------------------------------------- speed and pictures
const PICTURES: Array<{ id: string; name: string; size: [number, number] | null }> = [
  { id: 'shown', name: 'As shown', size: null },
  { id: 'hd', name: '1,920 × 1,080', size: [1920, 1080] },
  { id: '4k', name: '3,840 × 2,160', size: [3840, 2160] },
];

// ---------------------------------------------------------------- films (D448)
const FILM_PATHS: Array<{ id: PathKind; name: string; earth?: boolean; far?: boolean }> = [
  { id: 'still', name: 'Still, where it is' },
  { id: 'orbit', name: 'Round the world' },
  { id: 'station', name: 'Along the station’s orbit' },
  { id: 'shadow', name: 'Over the Moon’s shadow', earth: true },
  { id: 'out', name: 'Out to the galaxy', far: true },
];
/** The clock in a film: the clock's seconds a second of film. */
const FILM_CLOCKS: Array<{ v: number; name: string }> = [
  { v: 0, name: 'Stopped' }, { v: 1, name: 'Real time' }, { v: 60, name: 'A minute a second' }, { v: 600, name: 'Ten minutes a second' },
  { v: 3600, name: 'An hour a second' }, { v: 86400, name: 'A day a second' },
];
/** The clock a path is filmed at unless another is chosen: the station's minute a second, the shadow's ten, a still camera's hour (a day's light sweeping round in 24 seconds). */
const FILM_CLOCK_FOR: Record<PathKind, number> = { still: 3600, orbit: 0, station: 60, shadow: 600, out: 0 };
const FILM_SIZES: Array<{ id: string; name: string; size: [number, number] }> = [
  { id: '720', name: '1,280 × 720', size: [1280, 720] },
  { id: 'hd', name: '1,920 × 1,080', size: [1920, 1080] },
  { id: '4k', name: '3,840 × 2,160', size: [3840, 2160] },
];
const LENGTHS = [5, 10, 20, 30, 60];

/** How long is left, in words. */
function timeLeft(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${Math.max(1, s)} seconds`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m} minute${m === 1 ? '' : 's'}` : `${(m / 60).toFixed(1)} hours`;
}

/** (D448) A film from the camera and the moment shown: along a path, the clock running, drawn frame by frame at full quality. */
function FilmSection() {
  const g = useGlobe();
  const earth = g.settings.world === 'earth';
  const [path, setPath] = useState<PathKind>(g.path);
  const [clock, setClock] = useState(FILM_CLOCK_FOR[g.path]);
  const [seconds, setSeconds] = useState(20);
  const [size, setSize] = useState('hd');
  const [fps, setFps] = useState(30);
  const [format, setFormat] = useState<VideoFormat>('mp4');
  const [quality, setQuality] = useState<VideoQuality>('good');
  // (The path the camera is put on is the film's, until another is chosen here.)
  useEffect(() => { if (g.path !== 'still') { setPath(g.path); setClock(FILM_CLOCK_FOR[g.path]); } }, [g.path]);
  const f = g.film;
  const noShadow = path === 'shadow' && g.eclipse?.kind !== 'solar';
  const choose = (p: PathKind) => { setPath(p); setClock(FILM_CLOCK_FOR[p]); };
  const left = f.running && f.done > 0 ? ((performance.now() - f.started) / f.done) * (f.total - f.done) : null;
  return (
    <Section title="A film">
      <label className="globe-row">
        <span className="globe-row-name">Camera</span>
        <select value={path} onChange={(e) => choose(e.target.value as PathKind)} disabled={f.running} data-testid="globe-film-path">
          {FILM_PATHS.filter((p) => (earth || !p.earth) && (!p.far || (g.far && g.settings.world !== 'invented'))).map((p) => <option key={p.id} value={p.id}>{p.id === 'out' ? OUT[g.reach === 'moon' ? 'galaxy' : g.reach].name : p.name}</option>)}
        </select>
      </label>
      <label className="globe-row">
        <span className="globe-row-name">The clock</span>
        <select value={clock} onChange={(e) => setClock(Number(e.target.value))} disabled={f.running} data-testid="globe-film-clock">
          {FILM_CLOCKS.map((c) => <option key={c.v} value={c.v}>{c.name}</option>)}
        </select>
      </label>
      <label className="globe-row">
        <span className="globe-row-name">Length</span>
        <select value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} disabled={f.running} data-testid="globe-film-length">
          {LENGTHS.map((n) => <option key={n} value={n}>{n} seconds</option>)}
        </select>
      </label>
      <label className="globe-row">
        <span className="globe-row-name">Size</span>
        <select value={size} onChange={(e) => setSize(e.target.value)} disabled={f.running} data-testid="globe-film-size">
          {FILM_SIZES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <label className="globe-row">
        <span className="globe-row-name">Frames a second</span>
        <select value={fps} onChange={(e) => setFps(Number(e.target.value))} disabled={f.running} data-testid="globe-film-fps">
          {[24, 30, 60].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <label className="globe-row">
        <span className="globe-row-name">File</span>
        <select value={format} onChange={(e) => setFormat(e.target.value as VideoFormat)} disabled={f.running} data-testid="globe-film-format">
          <option value="mp4">MP4 (H.264): plays everywhere</option>
          <option value="webm">WebM (VP9)</option>
        </select>
      </label>
      <label className="globe-row">
        <span className="globe-row-name">Quality</span>
        <select value={quality} onChange={(e) => setQuality(e.target.value as VideoQuality)} disabled={f.running} data-testid="globe-film-quality">
          {VIDEO_QUALITIES.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
        </select>
      </label>
      {!f.running && <button className="small" disabled={!g.ready || g.saving || noShadow} data-testid="globe-film-make"
        title={noShadow ? 'Go to an eclipse of the Sun first' : 'Draws the film frame by frame at full quality from the camera and the moment shown, then saves it'}
        onClick={() => void makeFilm({ path, seconds, fps, speed: clock, size: FILM_SIZES.find((x) => x.id === size)!.size, format, quality })}>Make the film</button>}
      {f.running && <div className="globe-film-progress" data-testid="globe-film-progress">
        <div className="globe-bar"><div style={{ width: `${Math.round((100 * f.done) / Math.max(1, f.total))}%` }} /></div>
        <span className="muted">{f.prep ?? `Frame ${f.done.toLocaleString('en-GB')} of ${f.total.toLocaleString('en-GB')}${left !== null ? ` · about ${timeLeft(left)} left` : ''}`}</span>
        <button className="small" onClick={stopFilm} data-testid="globe-film-stop">Stop</button>
      </div>}
      {f.note && !f.running && <div className="muted" data-testid="globe-film-note">{f.note}</div>}
      <div className="muted">From the camera and the moment shown{path === 'shadow' ? ' (the moment shown in the film’s middle)' : ''}. Each frame is drawn at full quality, so a film takes longer to make than to watch.</div>
    </Section>
  );
}

/** How the globe is drawn, the frame meter, the speed test and pictures saved. */
export function GlobeSpeedPanel() {
  const g = useGlobe();
  const s = g.settings;
  const [pic, setPic] = useState('hd');
  const rows = g.speed.rows;
  const at = (size: string) => rows.filter((r) => r.size === size);
  // (The first size is the globe's own, as shown here.)
  const shown = rows[0]?.size;
  const mine = shown ? at(shown) : [];
  const slowest = mine.length ? Math.max(...mine.map((r) => r.quickMs)) : 0;
  const verdict = !g.speed.running && mine.length
    ? (g.stats?.software
      ? 'No graphics card is in use here: the browser draws in software, far more slowly than any card, so these times do not tell how your computer would do with its card.'
      : slowest < FRAME_MS
      ? `At the size shown here (${shown}), every view moves at 60 frames a second (the slowest takes ${slowest.toFixed(1)} ms of the 16.7 a frame may take).`
      : `At the size shown here (${shown}), the slowest view takes ${slowest.toFixed(1)} ms while moving (60 frames a second needs under 16.7): it is drawn a little smaller while it moves, so that it stays smooth, and sharp again when still.`)
    : null;
  return (
    <div className="globe-settings" data-testid="globe-speed">
      <FilmSection />
      <Section title="A picture">
        <label className="globe-row">
          <span className="globe-row-name">Size</span>
          <select value={pic} onChange={(e) => setPic(e.target.value)} data-testid="globe-picture-size">
            {PICTURES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <button className="small" disabled={!g.ready || g.saving} data-testid="globe-picture" onClick={() => {
          const p = PICTURES.find((x) => x.id === pic)!;
          const box = document.querySelector('.globe-box') as HTMLElement | null;
          const r = box?.getBoundingClientRect();
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const size: [number, number] = p.size ?? [Math.round((r?.width ?? 1280) * dpr), Math.round((r?.height ?? 720) * dpr)];
          void saveGlobePicture(size[0], size[1]);
        }}>{g.saving ? 'Making the picture…' : 'Save a picture'}</button>
        <div className="muted">Drawn at full quality: four samples a pixel and the air followed closely.</div>
      </Section>
      {/* (D551, views-68) The technical parts folded under one closed line. */}
      <details className="globe-technical" data-testid="globe-technical"><summary>Technical</summary>
      <Section title="Drawing">
        <label className="globe-row">
          <span className="globe-row-name">Quality</span>
          <select value={s.quality} onChange={(e) => setGlobe({ quality: e.target.value as GlobeSettings['quality'] })} data-testid="globe-quality">
            <option value="auto">Quick while moving, sharp when still</option>
            <option value="quick">Always quick</option>
            <option value="sharp">Always sharp</option>
          </select>
        </label>
        <Check label="The frame meter on the globe" value={g.meter} onChange={setMeter} testId="globe-meter-on" />
        {g.stats && <div className="muted globe-card">Graphics: {g.stats.card || 'not named by the browser'}{g.stats.software ? ' (software: no graphics card in use)' : ''}</div>}
      </Section>
      <Section title="Speed test">
        <div className="muted">Draws each view at the size shown here, at full HD and at 2,560 × 1,440, quick (as while moving) and sharp (as when still), and times them. 16.7 ms or less a frame is 60 frames a second. Takes about half a minute.</div>
        <button className="small" disabled={!g.ready || g.speed.running} onClick={() => void runSpeedTest()} data-testid="globe-speed-test">{g.speed.running ? 'Testing…' : 'Test the speed'}</button>
        {rows.length > 0 && (
          <table className="globe-speed-table" data-testid="globe-speed-rows">
            <thead><tr><th>View</th><th>Size</th><th title="Milliseconds a frame while moving">Moving</th><th title="Milliseconds for the sharp frame drawn once still">Still</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className={r.quickMs < FRAME_MS ? 'good' : 'slow'}>
                  <td>{r.view}</td><td>{r.size}</td><td>{r.quickMs.toFixed(1)} ms</td><td>{r.sharpMs.toFixed(1)} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {verdict && <div className="globe-verdict" data-testid="globe-verdict">{verdict}</div>}
      </Section>
      <Section title="Credits">
        <div className="muted globe-credits" data-testid="globe-credits">
          The Earth by day: NASA Earth Observatory, Blue Marble: Next Generation. The lights at night: NASA Earth Observatory, Black Marble 2016.
          The clouds: Solar System Scope (CC BY 4.0). The Moon: NASA's Scientific Visualization Studio, from the Lunar Reconnaissance Orbiter.
          The stars: NASA/Goddard Space Flight Center Scientific Visualization Studio; Gaia DR2: ESA/Gaia/DPAC (for use that is not sold).
          The heights: the app's own (Help, Data sources).
          The other planets and Saturn's rings: Solar System Scope (CC BY 4.0), from NASA's pictures.
        </div>
      </Section>
      </details>
    </div>
  );
}
