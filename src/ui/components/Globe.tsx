// The Globe view (D444; a view of the map open and no longer a studio, D439): the globe itself with its overlays
// (how it is shown, views to go to, where the camera is, the frame meter, the loading), its look, its time, and its
// speed and pictures. The globe is drawn by its own bundle (src/globe3d/), loaded the first time the view is chosen;
// these only set and show (globe-state.ts).
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_SETTINGS, MAP_LOOKS, GLOBE_WORLDS, CAMERAS, TRUE_STOPS, TRUE_MARKS, HEAT_GLOWS, heatGlowName, lightText, presetsFor, lampLit, CLOCK_RUNS, CLOCK_OUTSIDE, OUTSIDE, WORLD_LOOK_KEYS, SHOWN_KEYS, PLAIN_LOOK, type GlobeSettings, type Stats, type CameraKind } from '../../globe3d/settings.ts';
import { useStore, store, type MenuItem } from '../store.ts';
import { Help } from './Help.tsx';
import { GlobeShown } from './GlobeShown.tsx';
import { EmptySystem, GlobeWorlds, hereIn, RoughLand, seenIn, WorldPick, WorldSelect } from './GlobeWorlds.tsx';
import { eachRow, earthMap } from '../globe-system-state.ts';
import { useGlobe, cityLightsOpened, goToLights, lightsHere, filmYear, filmEclipse, askGround, forgetSpot, leaveGround, showRings, standAt, showGlobe, hideGlobe, globeForMap, globeOpensOver, globeFrame, retryGlobe, globePlanned, setGlobe, setGlobeTime, goToPreset, setMeter, runSpeedTest, saveGlobePicture, goToEclipse, seeEclipseFrom, forgetEclipse, plainWorld, lookOpened, keepLook, showLook, forgetLook, setGlobePath, makeFilm, stopFilm, type GlobeUi, useGlobeSeen, globeHand, globePoints, globeRendererAt, globeSeenNow, skyChoices, turnToWorld, flyToWorld, goToMeeting, seeMeetingFrom, forgetSky, earthsSystem, goToEarthsSystem } from '../globe-state.ts';
import { VIDEO_QUALITIES, type VideoFormat, type VideoQuality } from '../../export/video-codecs.ts';
import type { PathKind } from '../../globe3d/paths.ts';
import type { ReadyFilm } from '../../globe3d/system-films.ts';
import { timeWords } from '../../space/own-system.ts';
import type { Reach } from '../../globe3d/far.ts';
import { globeReach } from '../../domain/links.ts';
import { globeScope } from '../map-views.ts';
import { ResetButton } from '../shell/Reset.tsx';
import { PropGroup } from '../shell/Group.tsx';
import { QuietMenu, QuietViews, mapCalm } from './QuietMenu.tsx';
import { Icon } from './Icon.tsx';
import { countriesOf, mapHere, onGround } from '../plan/ground.ts';
import { usePlanPart } from '../plan/plan.ts';
import { useMapBox, useSides } from '../plan/turn.ts';
import { cursorNow, handDown, handLeaves, handMenu, handMove, handStops, handUp, planFrame } from '../plan/map-hand.ts';
import { globePicture } from '../plan/picture.ts';
import { useGuiding } from '../plan/guide.ts';
import { PlanOnMap } from '../plan/PlanOnMap.tsx';
import { ChangeOnMap } from './ChangeOnMap.tsx';
import { GlobeLightsHand, GlobeLightsPanel, LIGHT_HELP, useLightHand } from './GlobeLights.tsx';
import { hasGround } from '../globe-paint.ts';
import { BorderMoveBox, MovingStrip } from './BorderMoveBox.tsx';
import { bordersClickable, clickBorder, drawBorderMoves, eventChosen, hoverBorder, type Globe as BorderGlobe } from '../border-move-ui.ts';
import { useLitChange } from '../lit-change.ts';
import { PlanGuide } from '../plan/PlanGuide.tsx';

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
function whereText(alt: number, lon: number, lat: number, world: string, sys: GlobeUi['system']): string {
  const here = sys && hereIn(sys), from = here ? here.name : world === 'earth' ? 'the Earth' : world === 'invented' ? 'the planet' : world[0].toUpperCase() + world.slice(1);
  // (D1170) In a solar system of the user's own: from outside, or at a world without a map, how far it is. (D1185) Further out in light-years, from what the camera is about.
  if (sys && !here) {
    const about = sys.at < OUTSIDE ? `the middle of ${sys.out.find((m) => m.id === sys.at)?.name ?? 'the map'}` : sys.at === OUTSIDE ? `the middle of ${sys.name}` : sys.rows.flatMap((r) => [r, ...r.moons]).find((r) => r.id === sys.at)?.name ?? sys.name;
    return alt < 0.05 * LY ? `${fig(alt / 149597870.7)} au from ${about}` : `${alt < 0.95 * LY ? (alt / LY).toFixed(2) : fig(alt / LY)} light-years from ${about}`;
  }
  if (here && !here.worn && alt < 2e6) return `${km(alt)} km from ${from}`;
  if (alt < 2e6) return `${km(alt)} km up · over ${place(lon, lat)}`;
  if (alt < 1e9) return `${fig(alt / 1e6)} million km from ${from}`;
  if (alt < 0.05 * LY) return `${fig(alt / 1e9)} billion km from ${from}`;
  return `${alt < 0.95 * LY ? (alt / LY).toFixed(2) : fig(alt / LY)} light-years from ${from}`;
}

/** (D448) The camera's paths: each started from where the camera is; the one running clicked again, or the camera moved, stops it. */
const PATHS: Array<{ id: Exclude<PathKind, 'still'>; name: string; hint: string; earth?: boolean; far?: boolean }> = [
  { id: 'orbit', name: 'Round the world', hint: 'One turn in 48 seconds. Click again or move the camera to stop.' },
  { id: 'station', name: 'Ride a station’s orbit', hint: 'Flies a space station’s orbit, 420 km up; a drag looks around. Click again to stop.' },
  { id: 'shadow', name: 'Over the shadow', earth: true, hint: 'Follows the Moon’s shadow over the Earth. Go to an eclipse of the Sun first.' },
  { id: 'out', name: 'Out to the galaxy', far: true, hint: 'Flies out past the planets and stars to the Milky Way in 30 seconds.' },
];
/**
 * (D442) The way out by how far the map's links lead: its name, where it ends, and what would take it further.
 */
const OUT: Record<Exclude<Reach, 'moon'>, { name: string; scroll: string; hint: string }> = {
  solar: { name: 'Out to the solar system', scroll: 'out to the solar system', hint: 'Stops at the solar system; link its map to the nearby stars to go on.' },
  stars: { name: 'Out to the stars', scroll: 'out to the stars', hint: 'Stops at the nearby stars; link their map to the Milky Way to go on.' },
  galaxy: { name: 'Out to the galaxy', scroll: 'out to the galaxy', hint: 'Flies out past the planets and stars to the Milky Way in 30 seconds.' },
};

/** (D1185) The last of the user's own maps that the globe of a solar system goes out to, in the same words. */
const lastOut = (sys: ReturnType<typeof useGlobe>['system']) => { const l = sys?.out[sys.out.length - 1]; return l ? { id: l.id, name: `Out to ${l.name}`, scroll: `out to ${l.name}`, hint: '' } : null; };
/** (D1206) Whether there is still a way out to it; the map further out that the camera is at (null: it is nearer); and what a turn goes round. */
const furtherOut = (sys: ReturnType<typeof useGlobe>['system']) => !!sys && !!lastOut(sys) && seenIn(sys) !== lastOut(sys)!.id;
const outAt = (sys: ReturnType<typeof useGlobe>['system']) => (sys && !sys.flying && sys.out.find((m) => m.id === seenIn(sys))) || null;
const roundIt = (sys: ReturnType<typeof useGlobe>['system'], world: string) => (outAt(sys) ? `Round ${outAt(sys)!.name}` : wholeSeen(sys) ? 'Round the system' : sys && hereIn(sys)?.kind === 'star' ? 'Round the star' : world);

const SHEET_KEY = 'mapmaker.globeSheet', HELP_KEY = 'mapmaker.globeHelpSeen';
type Sheet = 'look' | 'films' | 'worlds' | 'lights';
/** The sheet left open beside the globe. (D1170) A solar system's own globe has its own: the list of its worlds, until it is closed there. */
const sheetKey = (system: boolean) => (system ? `${SHEET_KEY}.system` : SHEET_KEY);
/** (D1256) How the camera is moved: round what is selected, or free. */
const moveWords = (g: GlobeUi, further: string | null): string => {
  const others = !!g.system || g.sky.any, free = !!g.stats?.free;
  return [
    free ? 'Drag to look around, W A S D to fly' : g.system ? 'Drag to go round what is selected' : 'Drag to go round it', 'right-drag to move aside', 'middle-drag for forward and back', `scroll to come closer${further ? ` (or ${further})` : ''}`,
    others ? `double-click a world to select it${free ? '' : ', the empty sky to move freely'}` : free ? 'double-click the planet to go round it' : 'double-click the empty sky to move freely',
    ...(g.stats?.ground && !g.system ? ['click a place to stand there'] : []), 'Space runs the clock',
  ].join(' · ');
};
function keptSheet(system: boolean): Sheet | null {
  try { const v = localStorage.getItem(sheetKey(system)); return v === 'look' || v === 'films' || v === 'worlds' ? v : system && v === null ? 'worlds' : null; } catch { return system ? 'worlds' : null; }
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
  // (D666) In Plan the globe stays where and as large as it is in Work: its box is Work's with as much more on every side
  // as Plan's needs on any, so that the globe keeps its middle.
  const panel = useRef<HTMLDivElement>(null), plan = useSides().on, { w, h, room } = useMapBox(panel, 800, 600);
  const own: [number, number] | null = plan ? [w - room.left - room.right, h - room.top - room.bottom] : null;
  const across = Math.max(room.left, room.right), down = Math.max(room.top, room.bottom);
  useLayoutEffect(() => { globeFrame(own); }, [own?.[0], own?.[1], across, down]);
  const sys = g.system, whole = globeScope(s.world?.get('map_space', spaceId)) === 'system';
  const [sheets, setSheets] = useState<Partial<Record<'planet' | 'system', Sheet | null>>>({}), left = sheets[whole ? 'system' : 'planet'];
  // (The list of worlds only where there is a system.)
  const asked = left === undefined ? keptSheet(whole) : left;
  // (Map Studio, D4034) The city lights of a planet of the user's own that has ground: their sheet, and while something of it is in the hand the globe is painted on.
  const mine = s.world?.get('map_space', spaceId), canLight = !!lightsHere() || (g.scope === 'invented' && !!mine && hasGround(mine)), lit = useLightHand().tool !== null;
  const sheet = (asked === 'worlds' && !sys) || (asked === 'lights' && !canLight) ? null : asked;
  // (D1202) Its look asked for from elsewhere (Find, the panel of a solar system of the user's own).
  useEffect(() => { if (g.lookAsked) { setSheet('look'); lookOpened(); } }, [g.lookAsked, whole]);
  useEffect(() => { if (g.lights.asked) { setSheet('lights'); cityLightsOpened(); } }, [g.lights.asked, whole]);
  const setSheet = (v: Sheet | null) => { setSheets((x) => ({ ...x, [whole ? 'system' : 'planet']: v })); try { localStorage.setItem(sheetKey(whole), v ?? ''); } catch { /* storage may be unavailable */ } };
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
  const earth = g.settings.world === 'earth', solar = g.scope === 'solar' || whole;
  // (D1170) In a solar system of the user's own: the world the camera is at (or flies to), whether it wears its map, whether it is the one whose map is open.
  const here = sys && hereIn(sys), worn = !sys || !!here?.worn, away = !!sys && (sys.flying || sys.at !== sys.home || sys.level !== null);
  // (The Sun's and the Moon's shadows are seen in the looks the Sun lights: under the lamp there are none.)
  const sunlit = solar || !lampLit(g.settings.mapLook);
  // (D1185: a solar system of the user's own goes out to the last map of the user's own that it is linked to.)
  const far = (g.far && g.settings.world !== 'invented') || furtherOut(sys);
  const out = lastOut(sys) ?? OUT[g.reach === 'moon' ? 'galaxy' : g.reach];
  // (D495) On the Timeline the globe is a quiet preview: what is over it, and its clock, wait behind one faint ☰.
  const quiet = mapCalm(s.pageNow(), false, s.onStarMap).quiet;
  const moveHelp = lit ? LIGHT_HELP : st?.stands ? 'Drag to look around · scroll for a closer or a wider look · W A S D to walk, R back up · Space runs the clock' : moveWords(g, far ? out.scroll : null);
  const [helpFull] = useState(() => { try { const n = Number(localStorage.getItem(HELP_KEY)) || 0; localStorage.setItem(HELP_KEY, String(n + 1)); return n < 3; } catch { return true; } });
  const openAt = (e: React.MouseEvent<HTMLElement>, items: MenuItem[]) => { const r = e.currentTarget.getBoundingClientRect(); store.set({ menu: { x: r.left, y: r.bottom + 2, items } }); };
  const hud = <>
          <div className={`globe-hud globe-top-left ${canLight ? 'with-lights' : ''} ${canLight && sys ? 'with-worlds' : ''}`}>
            <div className="globe-presets" role="group" aria-label="What is shown">
              {sys && <WorldPick sys={sys} listed={sheet === 'worlds'} />}
              {g.scope === 'solar'
                ? <label className="globe-pick">Planet <select value={g.settings.world} onChange={(e) => setGlobe({ world: e.target.value as GlobeSettings['world'] })} data-testid="globe-world-quick" title="Which planet the globe shows">
                    {GLOBE_WORLDS.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select></label>
                : !whole && !away && <label className="globe-pick">Shown as <select value={g.settings.mapLook} onChange={(e) => setGlobe({ mapLook: e.target.value as GlobeSettings['mapLook'] })} data-testid="globe-look-quick" title={MAP_LOOKS.find((l) => l.id === g.settings.mapLook)?.hint}>
                    {MAP_LOOKS.map((l) => <option key={l.id} value={l.id} title={l.hint}>{lookName(l)}</option>)}
                  </select></label>}
              {/* (D547, planets-15) The places to go and the camera's paths in two small menus; the eclipses in words. */}
              {(!sys || here) && <button className="small globe-menu-button" disabled={!g.ready || !!sys?.flying} onClick={(e) => openAt(e, [
                ...(here && !worn ? [{ label: `The whole of ${here.name}`, run: () => flyToWorld(here.id), testId: 'globe-preset-photo' }] : presetsFor(g.settings.world, g.settings.world === 'invented' ? g.invented.name || 'your planet' : undefined, g.settings.world === 'invented' ? g.invented.air && g.settings.air : undefined)
                  // (D1204) Under a lamp there is no night, no Moon and no sunrise to go to.
                  .filter((p) => sunlit || !['night', 'moon', 'sun'].includes(p.id)).map((p): MenuItem => ({ label: p.name, run: () => goToPreset(p.id), testId: `globe-preset-${p.id}` }))),
                ...(canLight && !away ? [{ label: 'Night side', run: goToLights, testId: 'globe-preset-night' }] : []),
                // (D1204) Down on its ground, where it has any.
                ...(st?.ground ? [{ label: st.stands ? 'Stand somewhere else…' : 'Stand on the ground…', run: askGround, testId: 'globe-preset-ground' }] : []),
                ...(earth && sunlit ? ['divider' as const,
                  { label: 'Next eclipse of the Sun', run: () => void goToEclipse('solar', 1), testId: 'globe-eclipse-solar-next' },
                  { label: 'Previous eclipse of the Sun', run: () => void goToEclipse('solar', -1), testId: 'globe-eclipse-solar-prev' },
                  { label: 'Next eclipse of the Moon', run: () => void goToEclipse('lunar', 1), testId: 'globe-eclipse-lunar-next' },
                  { label: 'Previous eclipse of the Moon', run: () => void goToEclipse('lunar', -1), testId: 'globe-eclipse-lunar-prev' }] : []),
                // (D1187) The Earth of a map that is a planet of a solar system of the user's own: that system, seen at the Earth.
                ...(earth && earthsSystem() ? ['divider' as const, { label: `${earthsSystem()!.name}, your solar system`, run: goToEarthsSystem, testId: 'globe-own-system' }] : []),
                ...(here && !worn && !st?.stands ? [] : skyItems(sys)),
              ])} data-testid="globe-go-to" title="The places to see the planet from, and the eclipses">Go to <Icon name="down" size={12} /></button>}
              <button className={`small globe-menu-button ${g.path !== 'still' ? 'on' : ''}`} disabled={!g.ready || !!sys?.flying} onClick={(e) => openAt(e, PATHS.filter((p) => (earth || !p.earth) && (!p.earth || sunlit) && (!p.far || far) && (p.id !== 'station' || worn) && !(p.id === 'orbit' && st?.stands)).map((p): MenuItem => ({
                label: p.id === 'out' ? out.name : p.id === 'station' && !earth ? 'Ride a low orbit' : p.id === 'orbit' ? roundIt(sys, p.name) : p.name, checked: g.path === p.id, disabled: p.id === 'shadow' && g.eclipse?.kind !== 'solar', why: p.id === 'shadow' && g.eclipse?.kind !== 'solar' ? 'Go to an eclipse of the Sun first' : undefined,
                run: () => (p.id === 'out' && lastOut(sys) ? flyToWorld(lastOut(sys)!.id) : setGlobePath(g.path === p.id ? 'still' : p.id)), testId: `globe-path-${p.id}`,
              })))} data-testid="globe-camera" title="The camera's paths: each starts from where the camera is; chosen again, or the camera moved, it stops">Camera <Icon name="down" size={12} /></button>
            </div>
            {earth && sunlit && g.eclipse && <EclipseNote e={g.eclipse} />}
            {earth && sunlit && g.eclipseNone && <div className="globe-hint">{g.eclipseNone}</div>}
            {(g.sky.found || g.sky.says || g.sky.turned) && skyChoices().home && ((g.sky.found || g.sky.says) ? <MeetingNote sky={g.sky} /> : g.sky.turned && <div className="globe-hint globe-eclipse" style={{ width: 'fit-content' }} data-testid="globe-turned"><b>{g.sky.turned.name}</b> · {g.sky.turned.words}<CloseNote onClick={() => forgetSky()} testId="globe-turned-close" /></div>)}
            {/* (D1204) Standing on the ground (an eclipse seen from there has its own note). */}
            {st?.stands && !(earth && sunlit && g.eclipse) && !g.sky.found && <div className="globe-hint globe-eclipse" style={{ width: 'fit-content' }} data-testid="globe-standing">
              <span><b>On the ground of {here?.name ?? (earth ? 'the Earth' : g.settings.world === 'invented' ? g.invented.name || 'your planet' : GLOBE_WORLDS.find((w) => w.id === g.settings.world)?.name)}</b>{(!here || worn) && ` · ${place(st.lon, st.lat)}`}</span>
              <button className="small" onClick={leaveGround} title="Up again, to where you were (R)" data-testid="globe-leave-ground">Back up</button>
            </div>}
            {g.ground.asked && <GroundAsked />}
            {!solar && !away && g.settings.mapLook !== 'photo' && g.map.problem && <div className="globe-hint" data-testid="globe-map-problem">{g.map.problem}</div>}
            {g.settings.world === 'invented' && (g.invented.problem ?? g.invented.waiting) && <div className="globe-hint" data-testid="globe-invented-wait">{g.invented.problem ?? g.invented.waiting}</div>}
            {/* (D1007) A kind of world shown for the first time: the card prepares its drawing, a moment. */}
            {g.ready && st?.preparing && <div className="globe-hint" data-testid="globe-preparing">Preparing the picture…</div>}
            {/* (D1212) The globe is there before the map is drawn for it: said until the map lies on it. */}
            {g.ready && g.map.coming && !solar && !away && <div className="globe-hint" data-testid="globe-map-coming">Drawing your map…</div>}
            {g.ready && <RoughLand />}
            {/* (D548, planets-14) The help line on the first few visits; then behind a small ?. (Map Studio, D4034: always while a tool for the lights is in the hand, which moves the globe another way.) */}
            {helpFull || lit ? <div className="globe-hint plan-away">{moveHelp}</div> : <Help label="How to move round the globe" className="globe-help plan-away">{moveHelp}</Help>}
          </div>
          <div className="globe-hud globe-top-right">
            <div className="globe-presets globe-sheet-buttons plan-away">
              {sys && <button className={`small ${sheet === 'worlds' ? 'on' : ''}`} onClick={() => setSheet(sheet === 'worlds' ? null : 'worlds')} title={`The worlds of ${sys.name}: fly to any of them`} data-testid="globe-open-worlds">Worlds</button>}
              {canLight && <button className={`small ${sheet === 'lights' ? 'on' : ''}`} onClick={() => { if (sheet !== 'lights' && !lightsHere() && typeof sys?.home === 'number') flyToWorld(sys.home); setSheet(sheet === 'lights' ? null : 'lights'); }} title="Your planet at night: your cities shine by themselves; paint where else people live, or set each light by hand" data-testid="globe-open-lights">City lights</button>}
              <button className={`small ${sheet === 'look' ? 'on' : ''}`} onClick={() => setSheet(sheet === 'look' ? null : 'look')} title="Rings, colours of sea, land and sky, clouds, air; light, camera and names" data-testid="globe-open-look">Globe look…</button>
              <button className={`small ${sheet === 'films' ? 'on' : ''}`} onClick={() => setSheet(sheet === 'films' ? null : 'films')} title="Save pictures and films; drawing quality; speed test" data-testid="globe-open-films">Pictures and films</button>
              <GlobeShown />
            </div>
            {/* (D551, planets-64) Shown while the pointer is over the globe or it moves. */}
            {/* (D1191) Beside the help line of the first visits a long map's name goes on in a second line: the room kept free there is 260 dots wide. */}
            {st && g.ready && !st.stands && g.settings.whereabouts && <div className={`globe-where ${st.kind === 'quick' ? 'moving' : ''}`} style={sys && (helpFull || lit) ? { maxWidth: 240, textAlign: 'right', textWrap: 'balance' } : undefined} data-testid="globe-where">{whereText(st.altitude, st.lon, st.lat, g.settings.world, sys)}</div>}
          </div>
  </>;
  return (
    <div className="globe-view" data-testid="globe-view">
      <div className="globe-main">
        <div className="globe-panel" ref={panel} data-testid="globe-panel" data-ready={g.ready ? 'yes' : 'no'} data-kind={st?.kind ?? 'none'} data-drawn={st?.drawn ?? 0} data-world={g.settings.world}>
          <div className="globe-box" ref={box} style={own ? { left: room.left - across, top: room.top - down, right: 'auto', bottom: 'auto', width: own[0] + 2 * across, height: own[1] + 2 * down } : undefined} />
          {g.ready && <GlobePlan at={own ? { left: room.left - across, top: room.top - down } : { left: 0, top: 0 }} draws={!quiet} />}
          {g.ready && !quiet && <GlobeChange at={own ? { left: room.left - across, top: room.top - down } : { left: 0, top: 0 }} />}
          {g.ready && !quiet && !plan && sheet === 'lights' && <GlobeLightsHand />}
          {g.ready && !quiet && !plan && <><GlobeBorders /><BorderMoveBox /><MovingStrip />{g.ground.spot && <GlobeSpot spot={g.ground.spot} />}</>}
          {quiet ? <QuietMenu title="The globe's own choices: what is shown, the camera, its look, pictures and films, its clock"><QuietViews />{hud}<GlobeTimePanel /></QuietMenu> : hud}
          {/* (D505, planets-1) A quiet globe shows the globe alone: no frame meter over it. */}
          {g.meter && st && g.ready && !quiet && <Meter st={st} />}
          {g.progress && !g.error && (
            <div className="globe-loading" data-testid="globe-loading">
              <div>{g.progress.what}…</div>
              <div className="globe-bar"><div style={{ width: `${Math.round((100 * g.progress.done) / Math.max(1, g.progress.total))}%` }} /></div>
              <div className="muted">Loads once a visit; keep working meanwhile.</div>
            </div>
          )}
          {g.ready && !g.error && sys && !sys.rows.length && <EmptySystem sys={sys} />}
          {g.error && (
            <div className="globe-loading globe-error" data-testid="globe-error">
              <div>The globe cannot be shown.</div>
              <div className="muted">{g.error}</div>
              <button className="small" onClick={retryGlobe}>Try again</button>
            </div>
          )}
        </div>
        {sheet && (
          <aside className="globe-sheet plan-away" data-testid="globe-sheet">
            <div className="globe-sheet-head">
              <b className="cut">{sheet === 'worlds' ? sys?.name ?? 'Worlds' : sheet === 'look' ? 'Globe look' : sheet === 'lights' ? 'City lights' : 'Pictures and films'}</b>
              <button className="small icon-only" onClick={() => setSheet(null)} aria-label="Close" title="Close" data-testid="globe-sheet-close"><Icon name="close" size={12} /></button>
            </div>
            <div className="globe-sheet-body" key={sheet}>{sheet === 'worlds' ? <GlobeWorlds /> : sheet === 'look' ? <GlobeLookPanel /> : sheet === 'lights' ? <GlobeLightsPanel /> : <GlobeSpeedPanel />}</div>
          </aside>
        )}
      </div>
      {!quiet && <GlobeTimePanel />}
    </div>
  );
}

/** (D677) The change of land pointed at on History's timeline, on the globe too. */
function GlobeChange({ at }: { at: { left: number; top: number } }) {
  const lit = useLitChange(), seen = useGlobeSeen(!!lit), pic = lit && seen && globePicture(seen.at, seen.W, seen.H, seen.k, seen.at.key);
  return pic && <div className="globe-plan" style={{ ...at, width: pic.width, height: pic.height }}><ChangeOnMap pic={pic} w={pic.width} h={pic.height} /></div>;
}
/** (D9018) The globe with the project's map on it, as the pointer finds borders there (null: no map is on it). The same one for as long as the globe stands. */
let borderGlobe: BorderGlobe | null = null;
function borderGlobeNow(): BorderGlobe | null {
  const g = globeSeenNow();
  if (!g || !globeRendererAt(0, 0)) return null;
  if (borderGlobe?.key !== `${g.at.key}|${g.k}`) borderGlobe = { ...globePicture(g.at, g.W, g.H, g.k, `${g.at.key}|${g.k}`), drew: globeRendererAt };
  return borderGlobe;
}
/** (D9018) History's borders on the globe, as on the flat map: the one under the pointer lit, its box at a click, the changes of an event chosen outlined. */
function GlobeBorders() {
  const s = useStore(), on = bordersClickable(s), lit = on && (!!s.borderMove.hover || !!s.borderMove.box || !!eventChosen(s)), ref = useRef<HTMLCanvasElement>(null);
  // (Followed as the globe turns only while something is lit.)
  useGlobeSeen(lit);
  const pic = lit ? borderGlobeNow() : null;
  useEffect(() => {
    if (!on) return;
    globePoints({
      moves: (x, y) => { const g = borderGlobeNow(); return g && hoverBorder(g, [x, y]); },
      // (D1209: a click that meets no border, and closes no border's box, is the ground's, as on the other pages.)
      pressed: (e, x, y) => { const g = borderGlobeNow(), open = !!store.borderMove.box; return !!g && (clickBorder(g, [x, y], e) || open); },
      leaves: () => { if (store.borderMove.hover && !store.borderMove.box) store.set({ borderMove: { ...store.borderMove, hover: null } }); },
    });
    return () => globePoints(null);
  }, [on]);
  useLayoutEffect(() => {
    const c = ref.current, ctx = c?.getContext('2d'), k = Math.min(window.devicePixelRatio || 1, 2);
    if (!c || !ctx || !pic) return;
    const w = Math.round(pic.width * k), h = Math.round(pic.height * k);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, pic.width, pic.height);
    drawBorderMoves(ctx, pic);
  });
  return pic && <canvas ref={ref} className="globe-plan" style={{ left: 0, top: 0, width: pic.width, height: pic.height }} data-testid="globe-borders" />;
}
/** Esc, before anything else has it, for as long as the part is there. */
export const useEscape = (then: () => void) => useEffect(() => {
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); then(); } };
  window.addEventListener('keydown', key, true);
  return () => window.removeEventListener('keydown', key, true);
}, []);
/** (D1204) The place to stand at is asked for: the next click on the ground. */
function GroundAsked() {
  useEscape(forgetSpot);
  return <div className="globe-hint globe-eclipse" style={{ width: 'fit-content' }} data-testid="globe-ground-asked">Click the place to stand at<CloseNote onClick={forgetSpot} testId="globe-ground-cancel" /></div>;
}
/** (D1204) A place of the ground clicked: marked, and offered to stand at, until the camera moves, something else is pressed, or Esc. */
function GlobeSpot({ spot }: { spot: NonNullable<GlobeUi['ground']['spot']> }) {
  const box = useRef<HTMLDivElement>(null);
  useEscape(forgetSpot);
  useEffect(() => {
    const press = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) forgetSpot(); };
    window.addEventListener('pointerdown', press, true);
    return () => window.removeEventListener('pointerdown', press, true);
  }, []);
  return (
    <div ref={box} className="globe-spot" style={{ left: spot.x, top: spot.y }} data-testid="globe-spot">
      <button className="small" onClick={() => standAt(spot.lon, spot.lat)} title={`Down to the ground at ${place(spot.lon, spot.lat)}: the sky as it is there`} data-testid="globe-stand-here">Stand here</button>
    </div>
  );
}
/**
 * (D671) The plan on the globe: written and drawn on as on the flat map, the same places on both; faint while working,
 * where that is asked for. (D672) Borders are drawn on the flat map; the note's are seen here.
 */
function GlobePlan({ at, draws }: { at: { left: number; top: number }; draws: boolean }) {
  const plan = useSides().on, guide = useGuiding(), on = draws && (plan || guide), seen = useGlobeSeen(on), me = useRef(null);
  const pic = seen && globePicture(seen.at, seen.W, seen.H, seen.k, seen.at.key);
  useEffect(() => {
    if (!on || !plan) return;
    globeHand({ down: (x, y) => handDown([x, y]), move: (x, y) => handMove([x, y]), up: (x, y) => handUp([x, y]), still: (e, x, y) => handMenu(e, [x, y]), leaves: handLeaves, stops: handStops, cursor: cursorNow });
    return () => globeHand(null);
  }, [on, plan]);
  useLayoutEffect(() => { planFrame(on && plan && pic ? { pic, moves: 'turns' } : null, me); });
  useEffect(() => () => planFrame(null, me), []);
  const map = usePlanPart(mapHere), [, again] = useState(0), noted = on && plan ? countriesOf(map) : null;
  useEffect(() => onGround(() => again((n) => n + 1)), []);
  useEffect(() => { globePlanned(noted && { key: `plan-${noted.world.revision}`, world: noted.world, engine: noted.engine, plan: { layer: noted.map.layer, borders: noted.borders() } }); }, [noted]);
  useEffect(() => () => globePlanned(null), []);
  return pic && <div className="globe-plan" style={{ ...at, width: pic.width, height: pic.height }}><PlanOnMap pic={pic} w={pic.width} h={pic.height} /><PlanGuide pic={pic} w={pic.width} h={pic.height} /></div>;
}

/**
 * (planets-18) The looks' one set of names, over the globe and in its Look sheet alike ('Your map' for the map as drawn,
 * so it is not taken for the Map view).
 */
const lookName = (l: { id: GlobeSettings['mapLook']; name: string }) => (l.id === 'map' ? 'Your map' : l.name);

/** (D1137) In "Go to": the worlds in the sky, each turned to at a click, and the next and the last eclipse or passage (nothing where there are none). */
function skyItems(sys: GlobeUi['system']): MenuItem[] {
  const { list, home, asked } = skyChoices(), here = sys && hereIn(sys);
  // (D1204) Standing on a body without a map: the others of its system.
  if (here && !here.worn) return ['divider', { heading: 'Turn to' }, ...sys.rows.flatMap((r) => [r, ...r.moons]).filter((r) => r.id !== here.id).map((r): MenuItem => ({ label: r.name, indent: r.kind === 'moon', run: () => turnToWorld(r.id), testId: `globe-turn-${r.id}` }))];
  return !list.length ? [] : ['divider', { heading: 'Turn to' }, ...list.map((o): MenuItem => ({ label: o.name, indent: o.kind === 'moon' && o.around !== home?.id && o.around !== home?.around, run: () => turnToWorld(o.id), testId: `globe-turn-${o.id}` })),
    ...(asked.length ? ['divider' as const, { label: 'Next eclipse or passage', run: () => void goToMeeting(1, 'any'), testId: 'globe-meeting-next' }, { label: 'Previous eclipse or passage', run: () => void goToMeeting(-1, 'any'), testId: 'globe-meeting-prev' }] : [])];
}

/** The moment of an eclipse, to the nearest minute, in world time. */
function momentText(time: number): string {
  const d = new Date(Math.round(time / 60000) * 60000), pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
const CloseNote = ({ onClick, testId }: { onClick: () => void; testId: string }) => <button className="small icon-only" onClick={onClick} title="Close this note" aria-label="Close" data-testid={testId}><Icon name="close" size={12} /></button>;

/** (D1137) The eclipse or passage gone to: which, when, where it is best seen; which to look for, the next and the last; and from where to see it. */
function MeetingNote({ sky }: { sky: GlobeUi['sky'] }) {
  const f = sky.found, asked = skyChoices().asked, groups = [...new Set(asked.map((a) => a.group))];
  const where = f && (f.m.type === 'transit' || !('back' in f.m.pair) ? `overhead at ${place(f.lon, f.lat)}` : `greatest over ${place(f.lon, f.lat)}`);
  return (
    <div className="globe-hint globe-eclipse" style={{ display: 'grid', width: 'fit-content' }} data-testid="globe-meeting">
      <div>{sky.says ?? (f && <><b>{f.what}</b> · {momentText(f.m.time)} · {where}</>)}</div>
      <div className="globe-eclipse">
      <span className="globe-ecl-from">
        <select value={sky.asked} onChange={(e) => void goToMeeting(1, e.target.value)} title="Which eclipses and passages to look for" aria-label="Which eclipses and passages to look for" data-testid="globe-meeting-of">
          <option value="any">Any eclipse or passage</option>
          {groups.map((n) => <optgroup key={n} label={n}>{asked.filter((a) => a.group === n).map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}</optgroup>)}
        </select>
        <button className="small" onClick={() => void goToMeeting(-1)} title="The last one before this moment" data-testid="globe-meeting-back">Previous</button>
        <button className="small" onClick={() => void goToMeeting(1)} title="The next one after this moment" data-testid="globe-meeting-on">Next</button>
      </span>
      <span className="globe-ecl-from">
        {f && f.ways.length > 1 && <>
          <button className={`small ${f.from === 'space' ? 'on' : ''}`} onClick={() => seeMeetingFrom('space')} title="From space" data-testid="globe-meeting-space">From space</button>
          <button className={`small ${f.from === 'ground' ? 'on' : ''}`} onClick={() => seeMeetingFrom('ground')} title="From the ground where it is best seen" data-testid="globe-meeting-ground">From the ground</button>
        </>}
        <CloseNote onClick={() => forgetSky()} testId="globe-meeting-close" />
      </span>
      </div>
    </div>
  );
}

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
        <button className="small icon-only" onClick={forgetEclipse} title="Close this note" aria-label="Close" data-testid="globe-eclipse-close"><Icon name="close" size={12} /></button>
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
    <div className={`globe-hud globe-meter ${good ? 'good' : fair ? 'fair' : 'slow'}`} data-testid="globe-meter" title="Frames a second while moving (60 is the aim) and the slowest frame.">
      <span className="dot" />{parts.join(' · ')}{st.software && ' · no graphics card in use: slow'}
    </div>
  );
}

// ---------------------------------------------------------------- settings
/** A slider that changes the globe at once (it is drawn again as it moves). */
export function Range({ label, value, def, min, max, step, format, onChange, testId, hint }: {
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
export function Colour({ label, value, def, onChange, testId, hint, amount }: {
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
            <button className="small icon-only" title={`Forget ${l.name}`} aria-label={`Forget ${l.name}`} onClick={() => forgetLook(l.name)}><Icon name="close" size={12} /></button>
          </span>
        ))}
      </div>}
      <div className="globe-keep">
        <input type="text" placeholder="A name for this look" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') keep(); }} data-testid="globe-keep-name" />
        <button className="small" disabled={!name.trim()} onClick={keep} title="Keep this look by name, for any of your planets" data-testid="globe-keep">Keep</button>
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
/** (D1008) The place of a strength of the glow of hot ground on its slider (the nearest of HEAT_GLOWS). */
const heatStep = (v: number): number => HEAT_GLOWS.reduce((best, g, i) => (Math.abs(g - v) < Math.abs(HEAT_GLOWS[best] - v) ? i : best), 0);

/** (D1001) What each camera does, in a line under the choice. */
const CAMERA_LINES: Record<CameraKind, string> = {
  eye: 'The light as it truly is, to an eye used to it: dazzling close to a great star, a little dim far out. In the dark the eye opens.',
  true: 'One fixed setting, as a camera’s. Set for the Earth by day, a world close to a great star is burnt out white and one far out nearly black.',
  visible: 'Every world lit alike, as before: for reading the map.',
};

/** (D1203) A part of a world's look under a small heading of its own, (planets-110) with its tick on the heading where it can be off: what it holds shows while it is on. */
export function Part({ title, check, children }: { title: string; check?: { value: boolean; onChange: (v: boolean) => void; testId: string; hint: string }; children?: ReactNode }) {
  return (
    <div className="globe-part">
      {check ? <label className="globe-part-head" title={check.hint}><input type="checkbox" checked={check.value} onChange={(e) => check.onChange(e.target.checked)} data-testid={check.testId} />{title}</label>
        : <div className="globe-part-head">{title}</div>}
      {(!check || check.value) && children}
    </div>
  );
}
/** (D1203) What is seldom wanted, folded (what was opened stays so while the app is open). */
const unfolded = new Set<string>();
function More({ id, title = 'More', open, children }: { id: string; title?: string; open?: boolean; children: ReactNode }) {
  const [shown, setShown] = useState(open || unfolded.has(id));
  return (
    <details className="more-fold" open={shown} onToggle={(e) => { const on = e.currentTarget.open; setShown(on); if (on) unfolded.add(id); else unfolded.delete(id); }} data-testid={`globe-more-${id}`}>
      <summary>{title}</summary>
      {children}
    </details>
  );
}

/**
 * How the globe looks. (D1200) First what is the world's own, kept in the project with its map; then what is the eye's, kept on
 * this computer: (D1203) light and sky, the camera, the names.
 */
export function GlobeLookPanel() {
  const { settings: s, map, invented, looks, scope, stats, sky, system, wears } = useGlobe();
  const d = DEFAULT_SETTINGS;
  const set = (patch: Partial<GlobeSettings>) => setGlobe(patch);
  // (How the globe is shown is chosen over it, by map: D1013. The rest is reset here.)
  const plain = WORLD_LOOK_KEYS.every((k) => s[k] === PLAIN_LOOK[k]), atDefault = EYE_KEYS.every((k) => s[k] === d[k]);
  const onMap = s.mapLook !== 'photo';
  // (D1170) In a solar system of the user's own: the ground, the clouds, the rings and the air of a world that wears its map; the map laid on it only at the open one's.
  const here = system && hereIn(system), away = !!system && system.at !== system.home;
  const earth = s.world === 'earth' && (!system || !!here?.worn), own = s.world === 'invented' && (!system || !!here?.worn), bare = !!wears?.bare;
  const hasAir = own ? invented.air : system ? false : GLOBE_WORLDS.find((w) => w.id === s.world)?.air ?? true;
  // (D1001) The looks lit by a lamp (the map as drawn, the atlas, glass) have no star's light to set a camera for.
  const lamp = (earth || own) && !away && scope !== 'system' && lampLit(s.mapLook), light = stats ? lightText(stats.light, stats.suns) : '';
  const mapped = scope !== 'solar' && scope !== 'system' && !away && (earth || own), others = (sky.any || !!system) && !lamp;
  // (D1207) What a look under the lamp does not show is not offered in it: tried one by one, no dot of the picture changed.
  const glass = lamp && s.mapLook === 'glass';
  const name = own && !system ? invented.name : wears?.name ?? '';
  const kept = invented.problem ?? invented.waiting;
  return (
    <div className="panel globe-settings" data-testid="globe-look">
      {/* (D1200) The world shown: its own look. (D439) A planet map's globe is its own world; a solar system's the one the camera is at. */}
      {wears && (own || earth || bare || hasAir) && <PropGroup id="globe:world" title={earth && !system ? 'The Earth' : name}>
        <div className="muted" data-testid="globe-invented-note" title={own ? `${name}: its land as the map shows it${map.date ? ` on ${map.date}` : ''}` : undefined}>
          {own && kept ? kept : wears.shared && !plain ? `All your maps had this look. Change it here, and it is ${earth && !system ? 'this map' : name}’s own.`
            : bare ? `${name} has no map, so rings are all it can wear.` : `Kept with ${scope === 'solar' ? 'this map' : 'its map'}. Undo takes a change back.`}
        </div>
        {glass ? <div className="muted" data-testid="globe-lamp-note">Glass shows your map’s lines alone. Choose Photo or Map with “Shown as” over the globe to see this look.</div> : <>
        {(own || bare) && <Part title="Rings" check={{ value: s.rings, onChange: (v) => { set({ rings: v }); if (v) showRings(); }, testId: 'globe-rings', hint: 'Rings round its equator, as Saturn’s, with their shadows' }}>
          <Range label="Inner edge" value={s.ringInner} def={d.ringInner} min={1.05} max={3.5} step={0.05} format={times} onChange={(v) => set({ ringInner: v, ringOuter: Math.max(s.ringOuter, Math.min(4, v + 0.05)) })} testId="globe-ring-inner" hint="Where the rings begin, in the planet's radii from its centre" />
          <Range label="Outer edge" value={s.ringOuter} def={d.ringOuter} min={1.1} max={4} step={0.05} format={times} onChange={(v) => set({ ringOuter: v, ringInner: Math.min(s.ringInner, v - 0.05) })} testId="globe-ring-outer" hint="Where the rings end, in the planet's radii from its centre" />
          <Range label="Density" value={s.ringOpacity} def={d.ringOpacity} min={0} max={1} step={0.05} format={pct} onChange={(v) => set({ ringOpacity: v })} testId="globe-ring-density" hint="How much of the light behind the rings they hide" />
          <Colour label="Colour" value={s.ringColour} def={d.ringColour} onChange={(v) => set({ ringColour: v })} testId="globe-ring-colour" hint="The rings' colour (their bands as Saturn's)" />
        </Part>}
        {(own || earth) && <Part title="Ground">
          {own && !lamp && <Colour label="Sea" value={s.seaColour} def={d.seaColour} onChange={(v) => set({ seaColour: v })} testId="globe-sea-colour" hint="Tints the sea; its depths still show. 0 %: the sea as made."
            amount={{ value: s.seaStrength, def: d.seaStrength, onChange: (v) => set({ seaStrength: v }), testId: 'globe-sea-strength' }} />}
          {own && !lamp && <Colour label="Land" value={s.landColour} def={d.landColour} onChange={(v) => set({ landColour: v })} testId="globe-land-colour" hint="Tints the land; light, shade, snow and ice stay. 0 %: as made."
            amount={{ value: s.landStrength, def: d.landStrength, onChange: (v) => set({ landStrength: v }), testId: 'globe-land-strength' }} />}
          <Range label="Relief" value={s.relief} def={d.relief} min={0} max={3} step={0.05} format={times} onChange={(v) => set({ relief: v })} testId="globe-relief" hint={own ? 'The planet’s mountains lit and shaded from its own heights' : 'Mountains lit and shaded from the app’s own heights of the Earth'} />
          {earth && !lamp && <Range label="City lights" value={s.lights} def={d.lights} min={0} max={3} step={0.05} format={times} onChange={(v) => set({ lights: v })} testId="globe-lights" hint="The lights at night (NASA's Black Marble), coming on through dusk" />}
          {/* (D1008) Hot ground's own light: where the planet has ground hot enough, and its own star lights it. (Not "Glow": that is the lens's, under the camera.) */}
          {own && invented.hot && !lamp && <Range label="Heat glow" value={heatStep(s.heatGlow)} def={heatStep(d.heatGlow)} min={0} max={HEAT_GLOWS.length - 1} step={1} format={(v) => heatGlowName(HEAT_GLOWS[v] ?? 0)} onChange={(v) => set({ heatGlow: HEAT_GLOWS[v] ?? 0 })} testId="globe-heat" hint="Hot ground gives light of its own: dull red from about 550 °C in the dark, then orange, yellow, white. True: as bright as it truly is beside its star’s light. Higher: its light that many times stronger. Off: none, and the ground is lit by its star alone" />}
          {!lamp && <Check label="The Sun on the sea" value={s.sunOnSea} onChange={(v) => set({ sunOnSea: v })} testId="globe-glint" hint="The bright glint of the Sun on water, and the sheen of ice and snow under a low Sun" />}
        </Part>}
        {/* (D1060) The planet's own weather, where it has any (air and clouds asked for in the Planet Studio); the Earth's from a picture. */}
        {!lamp && (earth || (own && invented.clouds)) && <Part title="Clouds" check={{ value: s.clouds, onChange: (v) => set({ clouds: v }), testId: 'globe-clouds', hint: earth ? 'A picture of clouds over the ground' : "The planet's own weather, from its climate: storms where its storms run, clear skies over its deserts" }}>
          <Range label="Amount" value={s.cloudAmount} def={d.cloudAmount} min={0} max={1.5} step={0.05} format={pct} onChange={(v) => set({ cloudAmount: v })} testId="globe-cloud-amount" hint="How thick the clouds show: thinner or thicker than made" />
          <Check label="Clouds' shadows" value={s.cloudShadows} onChange={(v) => set({ cloudShadows: v })} testId="globe-cloud-shadows" hint="The clouds' shadows on the ground" />
        </Part>}
        {hasAir && !bare && <Part title="Air" check={{ value: s.air, onChange: (v) => set({ air: v }), testId: 'globe-air', hint: 'The blue edge, red sunsets and the band of twilight, from how air scatters light' }}>
          <Range label="Thickness" value={s.airThickness} def={d.airThickness} min={0.25} max={3} step={0.05} format={times} onChange={(v) => set({ airThickness: v })} testId="globe-air-thickness" hint="How deep the air looks: a wider blue edge, longer twilight" />
          <Range label="Haze" value={s.haze} def={d.haze} min={0} max={4} step={0.05} format={times} onChange={(v) => set({ haze: v })} testId="globe-haze" hint="Dust and droplets in the air: a paler, whiter edge" />
          {earth && !lamp && <Check label="Night glow" value={s.airglow} onChange={(v) => set({ airglow: v })} testId="globe-airglow" hint="The faint green line about 95 km up, seen over the night side's edge" />}
          {own && <Colour label="Sky" value={s.skyColour} def={d.skyColour} onChange={(v) => set({ skyColour: v })} testId="globe-sky-colour" hint="Colour of the sky and rim; sunsets get the opposite (red sky, blue sunsets)" />}
        </Part>}
        {lamp && <div className="muted" data-testid="globe-lamp-note">{earth ? 'Clouds, city lights and the shine of the sea' : invented.clouds ? 'Its colours and clouds' : 'Its colours'} show in Photo: choose it with “Shown as” over the globe.</div>}
        {own && <More id="looks" title="Keep this look for other planets" open={looks.length > 0}><KeptLooks looks={looks} /></More>}
        <button className="small" disabled={plain} onClick={plainWorld} title="Its rings, ground, clouds and air as they were made. Undo brings this look back" data-testid="globe-world-reset">Reset this look</button>
        </>}
      </PropGroup>}
      {/* (D1202) At a star, or the whole system in view: whose look it is to be is chosen here. */}
      {system && !wears && system.rows.some((r) => r.kind !== 'star' || r.moons.length > 0) && <PropGroup id="globe:world" title="Rings, colours, air">
        <div className="muted">Every world has its own. Fly to the one to change:</div>
        <WorldSelect sys={system} />
      </PropGroup>}
      <PropGroup id="globe:light" title="Light and sky">
        {/* (At a world. At a star, or with the whole system in view, it was the light at the star's own skin.) */}
        {light && !lamp && !(system && !wears) && <div className="globe-light-here" data-testid="globe-light-here">{light}</div>}
        <Range label="Stars" value={s.stars} def={d.stars} min={0} max={3} step={0.05} format={times} onChange={(v) => set({ stars: v })} testId="globe-stars" hint="The stars and the Milky Way (made in this app)" />
        {s.world === 'earth' && !away && !lamp && <Check label="The Moon" value={s.moon} onChange={(v) => set({ moon: v })} testId="globe-moon" hint="The Moon where it really is for the date, lit by the Sun" />}
        {others && !(system && away) && <Check label="Moons and other worlds" value={s.worlds} onChange={(v) => set({ worlds: v })} testId="globe-worlds-on" hint="The worlds of its system in the sky, where they are at that moment, with their shadows and their light" />}
        {own && !lamp && <Check label="The star’s grain and spots" value={s.starFace} onChange={(v) => set({ starFace: v })} testId="globe-star-face" hint="Your star’s spots, and on a great cool giant the grain of its boiling skin (which places is by lot, the same for a star always). They show where the camera is set for its face: through a long lens, or True brightness toward A star’s face. Off: its face plain, darker toward its edge" />}
      </PropGroup>
      <PropGroup id="globe:camera" title="Camera">
        {/* (D1001) Light in true amounts: the camera chosen, how bright it truly is there, and the star's glare. */}
        <div className="globe-marks" role="group" aria-label="How the camera takes the light">
          {CAMERAS.map((c) => <button key={c.id} className={`small ${!lamp && s.camera === c.id ? 'on' : ''}`} aria-pressed={!lamp && s.camera === c.id} disabled={lamp} title={c.hint} onClick={() => set({ camera: c.id })} data-testid={`globe-camera-${c.id}`}>{c.name}</button>)}
        </div>
        <div className="muted" data-testid="globe-camera-note">{lamp ? 'Shown as Map, Atlas or Glass, the globe is lit by a lamp. Choose Photo with “Shown as” over the globe for its star’s own light.' : CAMERA_LINES[s.camera]}</div>
        {!lamp && s.camera === 'true' && <>
          <Range label="Setting" value={s.trueStops} def={d.trueStops} min={TRUE_STOPS.min} max={TRUE_STOPS.max} step={0.5} format={stops} onChange={(v) => set({ trueStops: v })} testId="globe-true-stops" hint="The camera’s one setting, in stops from the setting for the Earth by day (each stop lets in twice the light)" />
          <div className="globe-marks" role="group" aria-label="Settings by name">
            {TRUE_MARKS.map((m) => <button key={m.id} className={`small ${s.trueStops === m.stops ? 'on' : ''}`} title={m.hint} onClick={() => set({ trueStops: m.stops })} data-testid={`globe-true-mark-${m.id}`}>{m.name}</button>)}
          </div>
        </>}
        <Range label="Exposure" value={s.exposure} def={d.exposure} min={-3} max={3} step={0.1} format={stops} onChange={(v) => set({ exposure: v })} testId="globe-exposure" hint="Brighter or darker, in stops (each doubles the light)" />
        <More id="camera">
          {!lamp && s.camera !== 'visible' && <Range label="Glare" value={s.glare} def={d.glare} min={0} max={3} step={0.05} format={times} onChange={(v) => set({ glare: v })} testId="globe-glare" hint="The star’s glare, as bright as the star truly is there: a burnt-out middle, a soft veil, thin streaks; a star that fills the sky spills its light over the picture. 0: none (such a star still glows at its edge)" />}
          <Range label="Glow" value={s.glow} def={d.glow} min={0} max={3} step={0.05} format={times} onChange={(v) => set({ glow: v })} testId="globe-glow" hint="The soft glow around bright things, as in a camera's lens" />
          <Range label="Grain" value={s.grain} def={d.grain} min={0} max={3} step={0.05} format={times} onChange={(v) => set({ grain: v })} testId="globe-grain" hint="A camera's fine speckle over the picture" />
          {!lamp && s.camera === 'eye' && <Check label="Stars and city lights as faint as they truly are" value={s.trueSky} onChange={(v) => set({ trueSky: v })} testId="globe-true-sky" hint="Off: the stars and the lights at night always show, as before. On: they show only when the eye has opened in the dark, as for an eye in space" />}
        </More>
      </PropGroup>
      {/* (D1257) Its names, borders and lines are switched in "What is shown", the small eye over the globe. */}
      {mapped && <PropGroup id="globe:names" title="Your map">
        {/* (D551, views-69) How the map lies on the globe is chosen with "Shown as" over it: here only its strength. */}
        {!onMap && <div className="muted">Choose how your map shows with “Shown as” over the globe.</div>}
        {mapped && onMap && <Range label="Map strength" value={s.mapStrength} def={d.mapStrength} min={0} max={2} step={0.05} format={times} onChange={(v) => set({ mapStrength: v })} testId="globe-map-strength" hint="How strongly your map shows" />}
        {mapped && onMap && <div className="muted" data-testid="globe-map-note">{map.problem ?? `Your map as on ${map.date}, the date History shows${map.drawing ? ' · drawing it…' : ''}`}</div>}
      </PropGroup>}
      <div className="globe-foot">
        <button className="small" disabled={atDefault} onClick={plainEye} title="Light and sky and the camera as at first; the look of your worlds stays" data-testid="globe-look-reset">Reset light and camera</button>
      </div>
    </div>
  );
}
/** What of the settings is the eye's, and set in the panel: neither a world's own look, nor chosen elsewhere (how the map is shown: D1013). */
const EYE_KEYS = (Object.keys(DEFAULT_SETTINGS) as Array<keyof GlobeSettings>).filter((k) => !(WORLD_LOOK_KEYS as readonly string[]).includes(k) && !['time', 'speed', 'quality', 'world', 'mapLook', 'sizes', 'orbitLines', 'names', 'worldNames', ...SHOWN_KEYS].includes(k));
const plainEye = () => setGlobe(Object.fromEntries(EYE_KEYS.map((k) => [k, DEFAULT_SETTINGS[k]])) as Partial<GlobeSettings>);

// ---------------------------------------------------------------- time
// (planets-16) The clock's speeds in words, as the film's clock names them.
const SPEEDS: Array<{ v: number; name: string }> = [
  { v: 1, name: 'Real time' },
  { v: 60, name: 'A minute a second' },
  { v: 600, name: 'Ten minutes a second' },
  { v: 3600, name: 'An hour a second' },
];
/** (D1171) And those that send the worlds of a system round, where the whole of it is seen. */
const SYSTEM_SPEEDS = [...SPEEDS, { v: 86400, name: 'A day a second' }, { v: CLOCK_OUTSIDE, name: 'Ten days a second' }];
/** Whether the globe shows the whole of a solar system, from outside (D1185: or a map further out). */
const wholeSeen = (sys: { at: number; flying: boolean } | null): boolean => !!sys && sys.at <= OUTSIDE && !sys.flying;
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

/** (D1252) The stars over the world shown, by name, the strongest first, and over which place each stands. */
const starsOver = (st: Stats) => (st.over ?? [{ name: '', lon: st.sunLon, lat: st.sunLat }]).map((x) => ({ ...x, name: x.name || 'the Sun' }));
/** (D1204) Where its stars stand to one on the ground: each that is up, how high and toward where (none is: the strongest). */
function sunsOver(st: Stats): string {
  const all = starsOver(st).map((x) => sunOver(st, x)), up = all.filter((x) => x.up >= -1);
  return (up.length ? up : all.slice(0, 1)).map((x) => x.words).join(' · ');
}
function sunOver({ lon, lat }: Stats, star: { name: string; lon: number; lat: number }): { up: number; words: string } {
  const R = Math.PI / 180, d = (star.lon - lon) * R, [a, b] = [lat * R, star.lat * R], sun = star.name, up = Math.asin(Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(d)) / R;
  const toward = Math.atan2(Math.sin(d) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d)) / R;
  const words = Math.abs(up) < 1 ? `${sun} on the horizon` : up < 0 ? `${sun} ${Math.round(-up)}° under the horizon` : up > 80 ? `${sun} overhead` : `${sun} ${Math.round(up)}° up in the ${['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round((toward + 360) / 45) % 8]}`;
  return { up, words };
}

/**
 * The globe's clock, "Sun and sky" (planets-17: its date is the Sun's and the sky's, not the map's). (planets-16) Small
 * until wanted: a clock button in the corner opens the row; while the clock runs the row stays. The speeds in one menu
 * beside ▶, named in words; the Sun and the Moon on hover. (planets-63) The date said once, the app's way, a click on it
 * changes it; (planets-62) on an invented planet only the time of day and where its Sun stands.
 */
export function GlobeTimePanel() {
  const { settings: s, stats, system } = useGlobe(), ball = !!system && !hereIn(system)?.worn, whole = wholeSeen(system);
  // (D1171: the speed picked, at a world and for the whole system.)
  const [picked, setPicked] = useState({ world: CLOCK_RUNS, whole: CLOCK_OUTSIDE });
  const pick = whole ? picked.whole : picked.world, setPick = (v: number) => setPicked({ ...picked, [whole ? 'whole' : 'world']: v });
  const [open, setOpen] = useState(false);
  // (D1204) On the ground the hour is what one changes: its row stands open there.
  const stands = !!stats?.stands;
  useEffect(() => { if (!stands) return; const was = open; setOpen(true); return () => setOpen(was); }, [stands]);
  const [dating, setDating] = useState(false);
  const d = new Date(s.time);
  const dayStart = Math.floor(s.time / DAY) * DAY;
  const minutes = Math.floor((s.time - dayStart) / 60000);
  const play = (v: number) => { setPick(v || pick); setGlobe({ speed: v }); };
  const isoDate = `${String(d.getUTCFullYear()).padStart(4, '0')}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const own = s.world === 'invented', stars = stats && !ball ? starsOver(stats) : [];
  const sky = stats && stars.length ? `${stars.map((x) => `${x.name.replace('the Sun', 'The Sun')} overhead at ${place(x.lon, x.lat)}`).join(' · ')}${!own && Number.isFinite(stats.moonDays) ? ` · ${moonText(stats.moonDays)}` : ''}` : '';
  if (!open && !s.speed) {
    return (
      <div className="globe-time globe-time-small" data-testid="globe-time">
        <button className="small" onClick={() => setOpen(true)} title={whole ? 'The globe\'s own clock: runs the worlds round their orbits; Space runs it.' : `Sun and sky: the globe's own clock (its day, time and the Sun's place); Space runs it.${sky ? ` ${sky}.` : ''}`} data-testid="globe-clock-open"><Icon name="clock" size={14} /> {whole ? 'Clock' : 'Sun and sky'}</button>
      </div>
    );
  }
  return (
    <div className="globe-time" data-testid="globe-time" title={sky}>
      {/* (D1171: where the whole of a system is seen, the clock of its orbits: an hour of the day means nothing there.) */}
      {whole ? <span className="globe-row-name" title="The globe's own clock: where the worlds stand on their orbits, apart from the map's date">Clock</span>
        : <span className="globe-row-name" title="The globe's own clock: the light of the Sun and the sky, apart from the map's date">Sun and sky</span>}
      <button className={`small ${s.speed ? 'on' : ''}`} onClick={() => play(s.speed ? 0 : pick)} title={s.speed ? 'Stop the clock (Space on the globe)' : 'Run the clock (Space on the globe)'} data-testid="globe-play"><Icon name={s.speed ? 'pause' : 'play'} size={12} /> {s.speed ? 'Stop the clock' : 'Run the clock'}</button>
      <select value={s.speed || pick} onChange={(e) => { const v = Number(e.target.value); setPick(v); if (s.speed) setGlobe({ speed: v }); }} title="How fast the clock runs" data-testid="globe-speed">
        {(whole ? SYSTEM_SPEEDS : SPEEDS).map((x) => <option key={x.v} value={x.v}>{x.name}</option>)}
      </select>
      {!own && (dating
        ? <input type="date" autoFocus value={isoDate} onBlur={() => setDating(false)} onChange={(e) => {
            const m = /^(\d{4,})-(\d{2})-(\d{2})$/.exec(e.target.value);
            if (m) setGlobeTime(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) + (s.time - dayStart));
          }} title="The day" data-testid="globe-day" />
        : <button className="small link" onClick={() => setDating(true)} title="The day: click to change it" data-testid="globe-date">{d.getUTCDate()} {MONTHS[d.getUTCMonth()]} {d.getUTCFullYear()}</button>)}
      {!whole && <><input className="globe-clock" type="range" min={0} max={1439} step={1} value={minutes} onChange={(e) => setGlobeTime(dayStart + Number(e.target.value) * 60000)} title={own ? 'The time of day (world time, the same all over the planet): drag to sweep day and night round it' : 'The time of day (world time, as at Greenwich): drag to sweep day and night round the Earth'} data-testid="globe-time-of-day" />
      <span className="globe-date" title={own ? 'World time: the globe’s clock, the same all over the planet. Morning and evening at a place go by its star.' : 'World time, as at Greenwich'}>{pad(d.getUTCHours())}:{pad(d.getUTCMinutes())} world time</span></>}
      {(own || stands) && stats && !ball && <span className="muted globe-sun">{stands ? sunsOver(stats) : stars[0] && <>{stars[0].name} over {place(stars[0].lon, stars[0].lat)}</>}</span>}
      <button className="small" onClick={() => setGlobeTime(Date.now())} title="The moment now" data-testid="globe-now">Now</button>
      {!s.speed && <button className="small icon-only" onClick={() => setOpen(false)} title="Fold the clock to its button" aria-label="Fold the clock" data-testid="globe-clock-close"><Icon name="close" size={12} /></button>}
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
/** (D1253) The worlds a film goes past until the user has ticked others: those with a map of their own, else all but the stars; four at most. */
function filmStops(all: ReturnType<typeof eachRow>): number[] {
  const worlds = all.filter((r) => r.kind !== 'star'), worn = worlds.filter((r) => r.worn), few = worn.length > 1 ? worn : worlds.length > 1 ? [...worn, ...worlds.filter((r) => !r.worn)] : all;
  const on = new Set(few.slice(0, 4).map((r) => r.id));
  return all.filter((r) => on.has(r.id)).map((r) => r.id);
}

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
  const [picked, setPath] = useState<PathKind | ReadyFilm>(g.path);
  // (D1171: null, the clock that goes with the path; and only the paths there are where the camera is.)
  const [chosen, setClock] = useState<number | null>(null), whole = wholeSeen(g.system), worn = !g.system || !!hereIn(g.system)?.worn;
  const [length, setSeconds] = useState<number | null>(null);
  const [size, setSize] = useState('hd');
  const [fps, setFps] = useState(30);
  const [format, setFormat] = useState<VideoFormat>('mp4');
  const [quality, setQuality] = useState<VideoQuality>('good');
  // (The path the camera is put on is the film's, until another is chosen here.)
  useEffect(() => { if (g.path !== 'still') { setPath(g.path); setClock(null); } }, [g.path]);
  const f = g.film;
  // (D1206: from the ground one stands on there is no way round the world.)
  const plain = FILM_PATHS.filter((p) => (!g.stats?.stands || p.id === 'still' || p.id === 'shadow') && (earth || !p.earth) && (!p.far || (g.far && g.settings.world !== 'invented') || furtherOut(g.system)) && (p.id !== 'station' || worn));
  // (D1253) The ready films of a solar system of the user's own, those that fit where the camera is (while one is made it goes from world to world: the choice stays).
  const sys = outAt(g.system) ? null : g.system, all = sys ? eachRow(sys.rows) : [], year = sys && !f.running ? filmYear() : null, fits = useRef<Array<{ id: ReadyFilm; name: string }>>([]), yearDays = useRef<string>('');
  if (!f.running) fits.current = [...(all.length > 1 ? [{ id: 'past' as const, name: 'Past its worlds' }] : []), ...(year ? [{ id: 'year' as const, name: 'A year, from outside' }] : []), ...(sys && filmEclipse() ? [{ id: 'eclipse' as const, name: 'An eclipse, from the ground' }] : [])];
  if (year) yearDays.current = `One year of ${year.name} (${timeWords(year.days)}) goes by, seen from over the orbits.`;
  const [ticked, setTicked] = useState<number[] | null>(null), stops = all.map((r) => r.id).filter((id) => (ticked ?? filmStops(all)).includes(id));
  const paths: Array<{ id: PathKind | ReadyFilm; name: string }> = [...plain, ...fits.current], path = paths.some((p) => p.id === picked) ? picked : 'still', ready = path === 'past' || path === 'year' || path === 'eclipse';
  // (A world has some eight seconds of a film past several.)
  const seconds = length ?? (path === 'past' ? LENGTHS.reduce((a, b) => (Math.abs(b - 8 * stops.length) < Math.abs(a - 8 * stops.length) ? b : a)) : 20);
  const noShadow = path === 'shadow' && g.eclipse?.kind !== 'solar';
  const choose = (p: PathKind | ReadyFilm) => { setPath(p); setClock(null); };
  const clocks = whole ? [...FILM_CLOCKS, SYSTEM_SPEEDS[SYSTEM_SPEEDS.length - 1]] : FILM_CLOCKS;
  // (D1206: at a map further out no clock moves anything.)
  const beyond = !!outAt(g.system), clock = beyond ? 0 : clocks.some((c) => c.v === chosen) ? chosen! : ready ? 0 : whole && path === 'still' ? CLOCK_OUTSIDE : FILM_CLOCK_FOR[path as PathKind];
  const left = f.running && f.done > 0 ? ((performance.now() - f.started) / f.done) * (f.total - f.done) : null;
  return (
    <Section title="A film">
      {paths.length > 1 && <label className="globe-row">
        <span className="globe-row-name">Camera</span>
        <select value={path} onChange={(e) => choose(e.target.value as PathKind | ReadyFilm)} disabled={f.running} data-testid="globe-film-path">
          {paths.map((p) => <option key={p.id} value={p.id}>{p.id === 'out' ? (lastOut(g.system) ?? OUT[g.reach === 'moon' ? 'galaxy' : g.reach]).name : p.id === 'orbit' ? roundIt(g.system, p.name) : p.name}</option>)}
        </select>
      </label>}
      {path === 'past' && <div className="globe-row" style={{ alignItems: 'start' }}>
        <span className="globe-row-name">Worlds</span>
        <span style={{ display: 'grid', gap: 4, maxHeight: 150, overflowY: 'auto' }} data-testid="globe-film-worlds">
          {all.map((r) => <label key={r.id} className="check"><input type="checkbox" checked={stops.includes(r.id)} disabled={f.running} onChange={(e) => setTicked(e.target.checked ? [...stops, r.id] : stops.filter((x) => x !== r.id))} /> {r.name}</label>)}
        </span>
      </div>}
      {!beyond && path !== 'year' && path !== 'eclipse' && <label className="globe-row">
        <span className="globe-row-name">The clock</span>
        <select value={clock} onChange={(e) => setClock(Number(e.target.value))} disabled={f.running} data-testid="globe-film-clock">
          {clocks.map((c) => <option key={c.v} value={c.v}>{c.name}</option>)}
        </select>
      </label>}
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
      <label className="globe-row" title="Frames a second: 24 as in a cinema, 60 the smoothest (and slowest to make)">
        <span className="globe-row-name">Smoothness</span>
        <select value={fps} onChange={(e) => setFps(Number(e.target.value))} disabled={f.running} data-testid="globe-film-fps">
          {[24, 30, 60].map((n) => <option key={n} value={n}>{n === 24 ? '24 frames a second, as a film' : n === 30 ? '30 frames a second' : '60 frames a second, smoothest'}</option>)}
        </select>
      </label>
      <label className="globe-row" title="MP4 (H.264) plays everywhere; WebM (VP9) is for the web">
        <span className="globe-row-name">File</span>
        <select value={format} onChange={(e) => setFormat(e.target.value as VideoFormat)} disabled={f.running} data-testid="globe-film-format">
          <option value="mp4">MP4: plays everywhere</option>
          <option value="webm">WebM: for the web</option>
        </select>
      </label>
      <label className="globe-row">
        <span className="globe-row-name">Film quality</span>
        <select value={quality} onChange={(e) => setQuality(e.target.value as VideoQuality)} disabled={f.running} data-testid="globe-film-quality">
          {VIDEO_QUALITIES.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
        </select>
      </label>
      {!f.running && <button className="primary" disabled={!g.ready || g.saving || noShadow || (path === 'past' && !stops.length)} data-testid="globe-film-make"
        title={noShadow ? 'Go to an eclipse of the Sun first' : 'Films from the camera and moment shown, at full quality; slower to make than watch.'}
        onClick={() => void makeFilm({ path, past: stops, seconds, fps, speed: clock, size: FILM_SIZES.find((x) => x.id === size)!.size, format, quality })}>Make the film</button>}
      {f.running && <div className="globe-film-progress" data-testid="globe-film-progress">
        <div className="globe-bar"><div style={{ width: `${Math.round((100 * f.done) / Math.max(1, f.total))}%` }} /></div>
        <span className="muted">{f.prep ?? `Frame ${f.done.toLocaleString('en-GB')} of ${f.total.toLocaleString('en-GB')}${left !== null ? ` · about ${timeLeft(left)} left` : ''}`}</span>
        <button className="small" onClick={stopFilm} data-testid="globe-film-stop">Stop</button>
      </div>}
      {f.note && !f.running && <div className="muted" data-testid="globe-film-note">{f.note}</div>}
      <div className="muted">{path === 'past' ? 'From where the camera is to each world ticked, one after the other' : path === 'year' ? yearDays.current.slice(0, -1) : path === 'eclipse' ? 'The next eclipse from the moment shown, from its beginning to its end, where it is seen best' : 'From the camera and the moment shown'}{path === 'shadow' && <> <Help text="Over the shadow, the moment shown is the film's middle." /></>}. Each frame is drawn at full quality, so a film takes longer to make than to watch.</div>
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
      ? 'No graphics card in use: these times are far slower than with a card.'
      : slowest < FRAME_MS
      ? `At the size shown here (${shown}), every view moves at 60 frames a second (the slowest takes ${slowest.toFixed(1)} ms of the 16.7 a frame may take).`
      : `At the size shown here (${shown}), the slowest view takes ${slowest.toFixed(1)} ms while moving (60 frames a second needs under 16.7): it is drawn a little smaller while it moves, so that it stays smooth, and sharp again when still.`)
    : null;
  const own = s.world === 'invented';
  // (D1210) What a solar system shows beside the world the camera is at: another's rings, the real Earth.
  const ringed = s.rings || !!g.stats?.ringed, earthIn = own && !!g.system && eachRow(g.system.rows).some((r) => r.worn && earthMap(r.map));
  return (
    <div className="globe-settings" data-testid="globe-speed">
      {/* (planets-112) A picture first, the common need; the film after it. */}
      <Section title="A picture">
        <label className="globe-row">
          <span className="globe-row-name">Size</span>
          <select value={pic} onChange={(e) => setPic(e.target.value)} data-testid="globe-picture-size">
            {PICTURES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <button className="primary" disabled={!g.ready || g.saving} data-testid="globe-picture" onClick={() => {
          const p = PICTURES.find((x) => x.id === pic)!;
          const box = document.querySelector('.globe-box') as HTMLElement | null;
          const r = box?.getBoundingClientRect();
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const size: [number, number] = p.size ?? [Math.round((r?.width ?? 1280) * dpr), Math.round((r?.height ?? 720) * dpr)];
          void saveGlobePicture(size[0], size[1]);
        }}>{g.saving ? 'Making the picture…' : 'Save a picture'}</button>
        <div className="muted" title="Four samples a pixel and the air followed closely">Drawn at full quality, finer than on the screen.</div>
      </Section>
      <FilmSection />
      {/* (D551, views-68) The technical parts folded under one closed line. */}
      <details className="globe-technical" data-testid="globe-technical"><summary>Technical</summary>
      <Section title="Drawing">
        <label className="globe-row">
          <span className="globe-row-name">On the screen</span>
          <select value={s.quality} onChange={(e) => setGlobe({ quality: e.target.value as GlobeSettings['quality'] })} data-testid="globe-quality">
            <option value="auto">Quick while moving, sharp when still</option>
            <option value="quick">Always quick</option>
            <option value="sharp">Always sharp</option>
          </select>
        </label>
        <Check label="Frame meter" value={g.meter} onChange={setMeter} testId="globe-meter-on" />
        {/* (planets-115) The graphics card's full name folded under Details. */}
        {g.stats && <details className="muted globe-card"><summary>Details</summary>Graphics: {g.stats.card || 'not named by the browser'}{g.stats.software && <> <Help text="(no graphics card in use: slow)" /></>}</details>}
      </Section>
      <Section title="Speed test">
        <div className="muted" title="Each view at the size shown here, at 1,920 × 1,080 and at 2,560 × 1,440, quick (as while moving) and sharp (as when still). 16.7 ms or less a frame is 60 frames a second.">Times how fast the globe is drawn on this computer, at three sizes. Takes about half a minute.</div>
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
        {/* (planets-116) An invented planet's credits name only what it shows: the stars, its own heights, rings. */}
        {own ? <div className="muted globe-credits" data-testid="globe-credits">
          The stars and the Milky Way: made in this app (no photograph and no star list).
          The planet: made in this app from its own history.{ringed ? ' The rings\' bands: Solar System Scope (CC BY 4.0), from NASA\'s pictures of Saturn.' : ''}
          {earthIn ? ' The real Earth: NASA Earth Observatory, Blue Marble: Next Generation; its lights at night: Black Marble 2016; its clouds: Solar System Scope (CC BY 4.0).' : ''}
        </div> : <div className="muted globe-credits" data-testid="globe-credits">
          The Earth by day: NASA Earth Observatory, Blue Marble: Next Generation. The lights at night: NASA Earth Observatory, Black Marble 2016.
          The clouds: Solar System Scope (CC BY 4.0). The Moon: NASA's Scientific Visualization Studio, from the Lunar Reconnaissance Orbiter.
          The Milky Way and the faint stars: made in this app. The bright stars' places and the dust clouds': Wikidata (public domain, CC0).
          The heights: the app's own (Help, Data sources).
          The other planets and Saturn's rings: Solar System Scope (CC BY 4.0), from NASA's pictures.
        </div>}
      </Section>
      </details>
    </div>
  );
}
