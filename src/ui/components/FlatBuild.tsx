// The flat maps' workspace (D381, D390): the building tools in a column at the left of Map Studio (the steps in
// making order) with each step's options beside it, the look and Send to… along the top, the layers grouped by kind, and the properties of the map and of the thing chosen.
import { savePicture } from '../../domain/flat-pack.ts';
import { LenInput, LenField, UnitShort, useFieldUnit } from './LenInput.tsx';
import { sideAlong } from '../flat-views.ts';
import { useEffect, useRef, useState } from 'react';
import { useStore, store } from '../store.ts';
import { canPlace, placeOf } from '../../domain/map-place.ts';
import { linkOf } from '../../domain/links.ts';
import { Api } from '../api.ts';
import { indexOfMap, indexCsv } from '../../domain/flat-index.ts';
import { openEditIn, EDITABLE } from '../linked.ts';
import { BUILD_STEPS, MAKE_STEPS, HELP_STEPS, GROUPS, UNITS, CLOSE_VERSION, flatOf, thingsOf, thingCount, thingById, setFlat, seaIn, seaFrom, seaYearMoved, updateThing, removeThings, addLayer, changeLayer, deleteLayer, unitOf, formatLength, fieldUnit, toField, fromField, groundCellFor, KIND_GROUP, type BuildStep, type FlatGroup, type FlatSettings, type FlatUnit, type FlatLookId, type Thing } from '../../domain/flat.ts';
import { openEnd } from '../../domain/flat-carry.ts';
import { GROUND_BRUSHES, GROUND_RECIPES, applyRecipe, heightsFromPicture, heightsOf, contourIntervalOf, hasGroundTiles, groundYears, groundYearGone, waterMisfits, fitGroundToWater, FIT_ROUGH } from '../../domain/flat-ground.ts';
import { FIT_BRUSHES, FIT_ONLY, roughMetres } from '../../domain/flat-fit.ts';
import { roadClass, coverOf, buildingClass, nameKind, lineLength, ringArea, smoothRoad } from '../../domain/flat-things.ts';
import { overWater, meetsOf } from '../../domain/flat-kinds.ts';
import { symbolGroups, symbolName, symbolSvg } from '../../render-engine/flat-symbols.ts';
import { assetUrl, imageNow, animationNow } from '../../render-engine/assets.ts';
import { type FlatToolState, STEP_MAKERS, homeStep, groundBrushNow, groundFits, heightOf } from '../flat-tool-state.ts';
import { startRelief } from '../../domain/flat-starts.ts';
import { useKeptFold, CornerMenu, FoldLine } from './MakerFoot.tsx';
import { packedCounts } from '../../domain/flat-chunks.ts';
import { KindChooser, SaveAsKind, kindOptions } from './FlatKinds.tsx';
import { LevelsSection, ThingStanding, ThingLevel } from './FlatLevels.tsx';
import { MakeReal } from './FlatReal.tsx';
import { LayoutOptions } from './FlatLayout.tsx';
import { DivideOptions } from './FlatDivide.tsx';
import { StripOptions } from './FlatStrip.tsx';
import { FindOptions } from './FlatFind.tsx';
import { NamesFromList } from './FlatNames.tsx';
import { LookChooser, APP_LOOKS } from './FlatLooks.tsx';
import { SiteOptions } from './FlatSite.tsx';
import { SkylineOptions } from './FlatSkyline.tsx';
import { YearsOptions } from './FlatYears.tsx';
import { StampOptions, FlatManyProperties, saveAsStamp, TurnSize } from './FlatStamps.tsx';
import { myStamps } from '../../domain/flat-stamps.ts';
import { RepeatOptions } from './FlatRepeat.tsx';
import { ConnectOptions } from './FlatConnect.tsx';
import { FillOptions } from './FlatFill.tsx';
import { TownOptions } from './FlatTown.tsx';
import { GuideOptions, SymmetryNote } from './FlatGuides.tsx';
import { FlatLibraryDialog } from './FlatLibrary.tsx';
import { InlineDialog } from '../shell/DialogFrame.tsx';
import { enterRepeat, deleteFlat, pasteCopied, takeStep, STEP_KEYS, groundSeen, lastForm, shapeLast, keepShaped, carryWaterOn } from '../flat-tool.ts';
import { PropGroup } from '../shell/Group.tsx';
import { NumberField } from '../inputs.tsx';
import { FlatSize } from './FlatSize.tsx';
import { calendarOfSpace } from '../../world-model/world-settings.ts';
import type { World } from '../../world-model/world.ts';
import { visiblePanels, type DockLayout } from '../shell/dock.ts';
import { Help, HelpNote } from './Help.tsx';
import { Icon, Fold } from './Icon.tsx';

export const LOOKS = APP_LOOKS;

function useFlat(): { f: FlatSettings; spaceId: string } | null {
  const s = useStore();
  const sp = s.world?.get('map_space', s.spaceId);
  const f = flatOf(sp);
  return f ? { f, spaceId: s.spaceId } : null;
}

/** Whether a step has something on the map (its dot among the building tools). */
function stepDone(step: BuildStep, f: FlatSettings, spaceId: string): boolean {
  const w = store.world!;
  if (step === 'ground') return !!f.ground && hasGroundTiles(w, spaceId);
  if (step === 'sheet') return f.sheet.on;
  if (thingsOf(w, spaceId).some((t) => KIND_GROUP[t.kind] === step || (step === 'water' && (t.kind === 'river' || t.kind === 'lake')))) return true;
  // (What is kept by the square kilometre, D391: its sorts are counted in the squares' heads.)
  return Object.keys(packedCounts(w, spaceId).sorts).some((s) => { const k = s.split('/')[0] as keyof typeof KIND_GROUP; return KIND_GROUP[k] === step || (step === 'water' && (k === 'river' || k === 'lake')); });
}

/** How wide the building tools are at the left: the column of tools and, beside it, the chosen tool's choices. */
export const BUILD_TOOLS_W = 280;

/**
 * Whether the building tools stand at the left (D390): in Map Studio, on a flat map, with the Tools panel in view.
 * With that panel closed or behind another, they stay along the top as before, so that they are never out of reach.
 */
export function buildToolsLeft(s: { pageNow(): string; world: World | null; spaceId: string; dockNow(): DockLayout }): boolean {
  return s.pageNow() === 'map' && s.world?.get('map_space', s.spaceId)?.kind === 'plane' && visiblePanels(s.dockNow()).includes('tools');
}

// A picture for each step (drawn as the tools' icons are: 24 by 24, in lines).
const STEP_ICONS: Record<BuildStep, { __html: string }> = Object.fromEntries(Object.entries({
  ground: '<path d="M2 19l6-10 4 6 3-4 7 8z"/>',
  water: '<path d="M3 9c3-3 5 3 9 0s6 3 9 0M3 15c3-3 5 3 9 0s6 3 9 0"/>',
  land: '<path d="M12 21v-6M12 3l-6 8h4l-3 4h10l-3-4h4z"/>',
  roads: '<path d="M8 21L10 3M16 21L14 3M12 5v3M12 11v3M12 17v3"/>',
  buildings: '<path d="M4 21V8l7-4v17M11 10h9v11M3 21h18M14 14h3M14 17h3"/>',
  symbols: '<path d="M12 21s-6-6.5-6-11a6 6 0 0112 0c0 4.5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>',
  names: '<path d="M5 8V5h14v3M12 5v14M9 19h6"/>',
  pictures: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 16l5-5 4 4 3-2 6 5"/><circle cx="16" cy="9" r="1.3"/>',
  sheet: '<rect x="4" y="3" width="16" height="18"/><rect x="7" y="6" width="10" height="9"/><path d="M7 18h6"/>',
  layout: '<circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="9"/><path d="M12 12V3M12 12l8 4M12 12l-8 4"/>',
  fill: '<path d="M3 3h18v18H3zM3 12h18M12 3v18"/><path d="M5.500 5.500h4v4h-4zM14.500 14.500h4v4h-4z" fill="currentColor" stroke="none"/>',
  connect: '<circle cx="5" cy="18" r="2.2"/><circle cx="19" cy="6" r="2.2"/><path d="M7 17c4-1 2-8 6-9s3-1 4-1.500"/>',
  stamp: '<path d="M9 3h6l-1 8h4v5H6v-5h4zM5 20h14"/>',
  repeat: '<rect x="3" y="4" width="6" height="6"/><rect x="15" y="4" width="6" height="6"/><rect x="3" y="14" width="6" height="6"/><rect x="15" y="14" width="6" height="6"/><path d="M11 7h2M11 17h2"/>',
  find: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l6 6"/>',
  strip: '<path d="M3 7c5-3 9 3 18 0"/><path d="M3 12c5-3 9 3 18 0" stroke-width="1.2"/><path d="M3 17c5-3 9 3 18 0" stroke-width="1.2" stroke-dasharray="3 2"/>',
  site: '<path d="M4 5h16v14H4z"/><path d="M4 12c4-3 8 3 16 0" stroke-width="1.2"/><circle cx="9" cy="8.5" r="1.6"/><circle cx="15.5" cy="16" r="1.6"/>',
  skyline: '<path d="M3 20h18"/><path d="M5 20v-6h3v6M10 20V5h4v15M16 20v-9h3v9"/>',
  town: '<path d="M3 20c0-3 1.500-4 3-5s1-4 4-5 3-4 6-4 5 3 5 7-1 7-4 7z" stroke-dasharray="3 2"/><path d="M8.500 17v-3h2.500v3M13 17v-6h3v6"/>',
  years: '<circle cx="12" cy="12" r="2.5"/><circle cx="12" cy="12" r="6" stroke-width="1.3"/><circle cx="12" cy="12" r="9.5" stroke-width="1.1" stroke-dasharray="3 2"/>',
  divide: '<path d="M3 4h18v16H3z"/><path d="M3 12h18M8 4v8M13 4v8M17 12v8M10 12v8" stroke-width="1.2"/>',
  guides: '<circle cx="12" cy="12" r="6.5"/><path d="M12 2v20M2 12h20" stroke-dasharray="2.2 2.2"/>',
}).map(([id, html]) => [id, { __html: html }])) as Record<BuildStep, { __html: string }>;
const SELECT_ICON = { __html: '<path d="M6 3l12 10-6 1 4 7-3 1-3-7-4 4z"/>' };
const LIBRARY_ICON = { __html: '<path d="M4 4h3v12H4zM8.5 4h3v12h-3zM13.2 5.2l2.8-.8 2.6 11-2.8.8z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>' };
const StepIcon = ({ html }: { html: { __html: string } }) => <svg aria-hidden="true" width={17} height={17} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" strokeLinecap="round" dangerouslySetInnerHTML={html} />;

function useSteps() {
  const s = useStore();
  const here = useFlat();
  const go = takeStep;
  return { s, here, go };
}

/**
 * The building tools at the left (D390): a column of them, each with its picture and name and a dot where the map
 * has something of it, and beside the column the chosen tool's choices. Any tool can be taken at any time.
 */
const RARE_TOOLS: BuildStep[] = ['pictures', 'guides'];
/** (flatcity-11, D573) The makers with no step of their own (Stamp, Repeat, Years): the others are chosen inside their step. */
// (D619, flatcity-21) Repeat is a way of Copies (the stamp's button), not a button of its own.
const OWN_MAKERS = MAKE_STEPS.filter((st) => homeStep(st.id) === st.id && st.id !== 'repeat');
const isCopies = (step: BuildStep) => step === 'stamp' || step === 'repeat';
let lastCopies: BuildStep = 'stamp';
/** Copies taken in hand: the way last used; with things chosen and no stamp, again and again (it repeats what is chosen). */
function takeCopies(): void {
  const s = store, stamps = s.world ? myStamps(s.world).length > 0 : false, chosen = s.selection?.kind === 'flat' || s.flatMany.length > 0;
  takeStep(chosen && !stamps ? 'repeat' : lastCopies);
}
/** (D619) The two ways of Copies, at the top of its choices. */
function CopiesWays() {
  const s = useStore(), step = s.flatTool.step;
  const way = (id: BuildStep) => { lastCopies = id; takeStep(id); };
  return (
    <div className="step-ways" data-testid="copies-ways">
      <span className="seg">
        <button className={`small ${step === 'stamp' ? 'on' : ''}`} onClick={() => way('stamp')} title="A stamp you saved, placed where you click: each click places another" data-testid="copies-once">Once with each click</button>
        <button className={`small ${step === 'repeat' ? 'on' : ''}`} onClick={() => way('repeat')} title="A stamp, or the things you chose, placed again and again: along a line, in an area, round a ring" data-testid="copies-again">Again and again</button>
      </span>
    </div>
  );
}
export function BuildTools() {
  const { s, here, go } = useSteps();
  const [moreTools, setMoreTools] = useKeptFold('more-tools');
  const [lib, setLib] = useState(false);
  const [pins, setPinsNow] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('mapmaker.pinnedTools') ?? '[]') as string[]; } catch { return []; } });
  const setPins = (v: string[]) => { setPinsNow(v); try { localStorage.setItem('mapmaker.pinnedTools', JSON.stringify(v)); } catch { /* (not kept) */ } };
  if (!here) return null;
  const folded = (id: BuildStep) => RARE_TOOLS.includes(id) && !pins.includes(id) && !(s.tool === 'build' && s.flatTool.step === id) && !(id === 'guides' ? here.f.guides.length > 0 : stepDone(id, here.f, here.spaceId));
  const { f, spaceId } = here;
  return (
    <div className="build-tools" data-testid="tool-strip">
      <div className="build-col" role="toolbar" aria-label="Tools" aria-orientation="vertical" data-testid="build-bar">
        <button className={`build-step ${s.tool === 'select' ? 'on' : ''}`} aria-pressed={s.tool === 'select'} onClick={() => s.set({ tool: 'select' })} title="Select (V)&#10;Click a thing to choose it and change it at the right; drag a thing to move it, empty ground to move the map; wheel to zoom." data-testid="tool-select">
          <StepIcon html={SELECT_ICON} /><span className="build-name">Select</span>
        </button>
        {/* (flatcity-22) Choose by rule (was Find) chooses things, as Select does: beside it. */}
        {HELP_STEPS.filter((st) => st.id === 'find').map((st) => {
          const on = s.tool === 'build' && s.flatTool.step === st.id;
          return (
            <button key={st.id} className={`build-step ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => go(st.id)} title={`${st.name}\n${st.hint}`} data-testid={`build-${st.id}`}>
              <StepIcon html={STEP_ICONS[st.id]} /><span className="build-name">{st.name}</span>
            </button>
          );
        })}
        {/* (flatcity-57) The groups named by what differs: drawn by hand, or made for you from a few choices. */}
        <span className="build-title">By hand</span>
        {BUILD_STEPS.filter((st) => !folded(st.id)).map((st) => {
          // ((flatcity-11) A step is lit while one of its makers is in hand too.)
          const on = s.tool === 'build' && homeStep(s.flatTool.step) === st.id, done = stepDone(st.id, f, spaceId);
          return (
            <button key={st.id} className={`build-step ${on ? 'on' : ''} ${done ? 'done' : ''}`} aria-pressed={on} onClick={() => go(st.id)} title={`${st.name} (${STEP_KEYS[st.id]})${done ? ' (the map has some)' : ''}\n${st.hint}`} data-testid={`build-${st.id}`}>
              <StepIcon html={STEP_ICONS[st.id]} /><span className="build-name">{st.name}</span>{done && <i className="build-dot" data-testid={`build-done-${st.id}`} />}
            </button>
          );
        })}
        <span className="build-title">Made for you</span>
        {/* (D8069) Every maker at every size (before, those of a city folded away on a map over 50 km, flatcity-45). */}
        {OWN_MAKERS.map((st) => {
          const on = s.tool === 'build' && (s.flatTool.step === st.id || (st.id === 'stamp' && isCopies(s.flatTool.step)));
          // (flatcity-53) Copies is dim until a stamp exists or something is chosen (still open on a click).
          const stamps = s.world ? myStamps(s.world).length > 0 : false;
          const idle = (st.id === 'stamp' && !stamps && s.selection?.kind !== 'flat' && !s.flatMany.length) ? 'Choose something first, or save a stamp (Properties › Save as a stamp…)' : '';
          return (
            <button key={st.id} className={`build-step ${on ? 'on' : ''} ${idle ? 'idle' : ''}`} aria-pressed={on} onClick={() => (st.id === 'stamp' ? (isCopies(s.flatTool.step) && s.tool === 'build' ? undefined : takeCopies()) : go(st.id))} title={`${st.name}\n${idle || st.hint}`} data-testid={`build-${st.id}`}>
              <StepIcon html={STEP_ICONS[st.id]} /><span className="build-name">{st.name}</span>
            </button>
          );
        })}
        {/* (flatcity-125) The aids to drawing have a heading of their own. */}
        <span className="build-title">Aids</span>
        {HELP_STEPS.filter((st) => st.id !== 'find' && !folded(st.id)).map((st) => {
          const on = s.tool === 'build' && s.flatTool.step === st.id, done = f.guides.length > 0;
          return (
            <button key={st.id} className={`build-step ${on ? 'on' : ''} ${done ? 'done' : ''}`} aria-pressed={on} onClick={() => go(st.id)} title={`${st.name}${f.symmetry ? ' (symmetry is on)' : done ? ' (the map has some)' : ''}\n${st.hint}`} data-testid={`build-${st.id}`}>
              <StepIcon html={STEP_ICONS[st.id]} /><span className="build-name">{st.name}</span>{done && <i className={`build-dot ${f.symmetry ? 'sym' : ''}`} data-testid={`build-done-${st.id}`} />}
            </button>
          );
        })}
        {/* (flatcity-54) Tools used rarely (Pictures, Guides) wait under "More" at the foot, until the map has some, the
            tool is in hand, or it is pinned back into the list (📌, kept on this computer). */}
        {RARE_TOOLS.some((id) => folded(id) || pins.includes(id)) && <>
          <button className="build-step build-more" aria-expanded={moreTools} onClick={() => setMoreTools(!moreTools)} title="Tools used rarely: Pictures, Guides" data-testid="build-more-tools"><span className="build-name"><Fold open={moreTools} /> More</span></button>
          {moreTools && [...BUILD_STEPS, ...HELP_STEPS].filter((st) => RARE_TOOLS.includes(st.id)).map((st) => (
            <span key={st.id} className="build-pinrow">
              {folded(st.id) && <button className="build-step" onClick={() => go(st.id)} title={`${st.name}\n${st.hint}`} data-testid={`build-${st.id}`}><StepIcon html={STEP_ICONS[st.id]} /><span className="build-name">{st.name}</span></button>}
              {!folded(st.id) && <span className="build-name muted">{st.name}</span>}
              <button className={`icon-only small link build-pin ${pins.includes(st.id) ? 'on' : ''}`} onClick={() => setPins(pins.includes(st.id) ? pins.filter((x) => x !== st.id) : [...pins, st.id])} title={pins.includes(st.id) ? 'Unpin: back under More' : 'Pin it in the list of tools'} data-testid={`build-pin-${st.id}`}><Icon name="pin" /></button>
            </span>
          ))}
        </>}
        {/* (flatcity-126) The Library opens a window (↗); the dot beside a tool is explained in a line, not only on hover. */}
        <button className={`build-step build-library ${lib ? 'on' : ''}`} aria-pressed={lib} onClick={() => setLib(!lib)} title="Your library, beside the tools&#10;The kinds, stamps, layouts, templates, lists of names and looks of this project; a click on one draws with it." data-testid="tool-library">
          <StepIcon html={LIBRARY_ICON} /><span className="build-name">Library</span>
        </button>
        {(f.guides.length > 0 || BUILD_STEPS.some((st) => stepDone(st.id, f, spaceId))) && <span className="build-legend muted" data-testid="build-legend"><i className="build-dot" /> on the map</span>}
      </div>
      <div className="build-side" data-testid="build-side">
        {/* (flatcity-56) The Library opens beside the tools, not as a window over the map: browse and build at once. */}
        {lib ? <div className="flat-options side flat-library-side" data-testid="flat-library"><b className="flat-step-name">Library</b><button className="small link library-close icon-only" onClick={() => setLib(false)} aria-label="Close the library" title="Close the library"><Icon name="close" size={12} /></button>
          <InlineDialog.Provider value={true}><FlatLibraryDialog onClose={() => setLib(false)} /></InlineDialog.Provider></div>
        : s.tool === 'build' ? <FlatToolOptions side /> : (
          <div className="flat-options side"><b className="flat-step-name">Select</b><HelpNote id="tool-select" times={0}><span>Click a thing on the map to choose it: its settings are at the right. Drag a thing to move it; drag empty ground, or with the right button, to move the map; the wheel zooms.</span> <span data-testid="select-many-hint">Several: Shift+drag a box or Shift+click.{'\u00a0'}<Help text="Shift+drag a box or Shift+click several; then move, turn, copy, lock or stamp them together." /></span></HelpNote><SymmetryNote f={f} /></div>
        )}
      </div>
    </div>
  );
}

/** The building tools along the top, as before D390: shown only while the Tools panel is closed or out of view. */
export function BuildBar() {
  const { s, here, go } = useSteps();
  if (!here) return null;
  const { f, spaceId } = here;
  return (
    <div className="build-bar plan-away" data-testid="build-bar">
      {/* (flatcity-90) Select and the Library here too, while the Tools panel is closed. */}
      <button className={`build-step ${s.tool === 'select' ? 'on' : ''}`} onClick={() => s.set({ tool: 'select' })} title="Select (V)" data-testid="tool-select">Select</button>
      <span className="build-title">By hand</span>
      {BUILD_STEPS.map((st, i) => {
        const on = s.tool === 'build' && s.flatTool.step === st.id, done = stepDone(st.id, f, spaceId);
        return (
          <button key={st.id} className={`build-step ${on ? 'on' : ''} ${done ? 'done' : ''}`} onClick={() => go(st.id)} title={`${st.hint} (${STEP_KEYS[st.id]})`} data-testid={`build-${st.id}`}>
            <span className="build-num">{done ? <Icon name="check" size={12} /> : i + 1}</span>{st.name}
          </button>
        );
      })}
      <span className="build-title build-title-make">Made for you</span>
      {[...MAKE_STEPS.filter((st) => st.id !== 'repeat'), ...HELP_STEPS].map((st) => {
        const on = s.tool === 'build' && (s.flatTool.step === st.id || (st.id === 'stamp' && isCopies(s.flatTool.step)));
        return <button key={st.id} className={`build-step ${on ? 'on' : ''}`} onClick={() => (st.id === 'stamp' ? takeCopies() : go(st.id))} title={st.hint} data-testid={`build-${st.id}`}>{st.name}</button>;
      })}
      <button className="build-step" onClick={() => s.set({ dialog: 'flat-library' })} title="Your library: the kinds of this project in one place" data-testid="tool-library">Library</button>
    </div>
  );
}

/** Along the top, in the studios' bar (D390): the map's look, and sending it to other software. */
/** "Work in this year" (D422): what is drawn is built in the timeline's year, what is deleted is gone from it. */
// (flatcity-17, D584) Said as what it does, beside the date it takes its year from (Map Studio's time bar); in the top
// bar only where no time bar shows; and a badge on the map while it is on.
export function WorkYear() {
  const s = useStore();
  const sp = s.world?.get('map_space', s.spaceId);
  if (!sp || !flatOf(sp)) return null;
  const year = calendarOfSpace(sp).toCivil(s.time).year;
  return (
    <label className="check inline work-year plan-hide" title={`With this ticked, what you draw or make is built in the year the timeline shows (now ${year}); what you delete is gone from that year on and not erased (go back on the timeline and it stands again); a new fill replaces what stood in its place. Unticked, things have no years unless you type them`}>
      <input type="checkbox" checked={s.flatFromYear} onChange={(e) => s.set({ flatFromYear: e.target.checked })} data-testid="flat-from-year" /> New things start in {year}
    </label>
  );
}
/** (flatcity-17, D584) On the map while new things start in a year: which. */
export function WorkYearBadge() {
  const s = useStore();
  const sp = s.world?.get('map_space', s.spaceId);
  if (!s.flatFromYear || !sp || !flatOf(sp) || s.pageNow() !== 'map') return null;
  return <div className="work-year-badge" data-testid="work-year-badge" title="What you draw now is built in this year; what you delete is gone from it (untick it beside the date)">Building in {calendarOfSpace(sp).toCivil(s.time).year}</div>;
}

/**
 * (D498, flatcity-5) Close-up, Heights (with its hour) and Tilted are ways to see the map: they are in the View
 * button's menu now, on every page (shell/Shell.tsx, flat-views.ts), not here.
 */
export function FlatTop() {
  const s = useStore();
  const here = useFlat();
  if (!here || s.pageNow() !== 'map') return null;
  const { f, spaceId } = here;
  return (
    <span className="flat-top plan-hide">
      {/* (shell-46, D553) The Look and its colours are in Properties › This map (and the Looks page), not every minute's bar. */}
      {!visiblePanels(s.dockNow()).includes('timebar') && <WorkYear />}
    </span>
  );
}

const num = (v: string, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

/** The options of the step being worked on: beside the column of tools (`side`), or in the tool's options bar. */
export function FlatToolOptions({ side = false }: { side?: boolean }) {
  const s = useStore();
  const here = useFlat();
  if (!here) return null;
  const { f, spaceId } = here;
  const t = s.flatTool;
  const set = <K extends keyof FlatToolState>(k: K, patch: Partial<FlatToolState[K]>) => s.set({ flatTool: { ...t, [k]: { ...(t[k] as object), ...patch } } });
  const step = [...BUILD_STEPS, ...MAKE_STEPS, ...HELP_STEPS].find((x) => x.id === t.step)!;
  // (flatcity-11, D573) A maker is shown under the step it makes: the step's name, its ways at the top.
  const home = [...BUILD_STEPS].find((x) => x.id === homeStep(t.step)) ?? step;
  const n = s.flatDraft.length / 2;
  const drafting = n > 0 && <span className="muted" data-testid="flat-draft">{n} point{n === 1 ? '' : 's'} · Enter or double-click finishes, Backspace takes one back, Esc gives up</span>;
  return (
    <div className={side ? 'flat-options side' : 'toolbar sub flat-options'} data-testid="flat-options">
      <b className="flat-step-name">{home.name}</b>
      {STEP_MAKERS[home.id] && <StepWays home={home.id} />}
      {isCopies(t.step) && <CopiesWays />}
      {t.step === 'ground' && <GroundOptions f={f} spaceId={spaceId} />}
      {t.step === 'layout' && <LayoutOptions f={f} />}
      {t.step === 'fill' && <FillOptions f={f} />}
      {t.step === 'town' && <TownOptions f={f} />}
      {t.step === 'connect' && <ConnectOptions f={f} />}
      {t.step === 'stamp' && <StampOptions f={f} />}
      {t.step === 'repeat' && <RepeatOptions f={f} />}
      {t.step === 'strip' && <StripOptions f={f} />}
      {t.step === 'site' && <SiteOptions />}
      {t.step === 'skyline' && <SkylineOptions />}
      {t.step === 'years' && <YearsOptions />}
      {t.step === 'find' && <FindOptions f={f} spaceId={spaceId} />}
      {t.step === 'divide' && <DivideOptions f={f} />}
      {t.step === 'guides' && <GuideOptions f={f} spaceId={spaceId} />}
      {t.step !== 'guides' && <SymmetryNote f={f} />}
      {t.step === 'water' && <>
        <span className="seg">{([['river', 'River'], ['stream', 'Stream'], ['lake', 'Fill a hollow'], ['draw-lake', 'Draw a lake']] as const).map(([id, name]) => <button key={id} className={`small ${t.water.mode === id ? 'on' : ''}`} onClick={() => { set('water', { mode: id }); s.set({ flatDraft: [] }); }} data-testid={`water-${id}`}>{name}</button>)}</span>
        {(t.water.mode === 'river' || t.water.mode === 'stream') && <>
          <label className="inline">Its way <select value={t.water.follow} onChange={(e) => set('water', { follow: e.target.value as 'downhill' | 'line' })} data-testid="water-follow"><option value="downhill">Finds its way downhill</option><option value="line">Follows my line</option></select></label>
          {t.water.mode === 'river' && <><label className="inline" title="How wide it is at its source">Width at source <LenInput min={0.5} max={5000} value={t.water.source} onValue={(v) => set('water', { source: v })} /></label>
          <label className="inline" title="How wide it is at its mouth (it widens on the way)">At mouth <LenInput min={0.5} max={20000} value={t.water.mouth} onValue={(v) => set('water', { mouth: v })} testId="water-mouth" /></label></>}
          <label className="inline" title="How deep it cuts its valley into the ground (0: none; a river that finds its way still gets a bed where it would have to climb)">Valley depth <LenInput min={0} max={500} value={t.water.carve} onValue={(v) => set('water', { carve: v })} testId="water-carve" /></label>
          <span className="muted">{t.water.follow === 'downhill' ? 'Click where it rises; in a lake, it runs out of it.' : 'Drag it free hand from source to mouth, or click its points.'}</span>
        </>}
        {t.water.mode === 'lake' && <><label className="inline" title="How far the water rises above the place clicked">Rises <LenInput min={0.1} max={1000} step={0.5} value={t.water.rise} onValue={(v) => set('water', { rise: v })} testId="water-rise" /></label><span className="muted">Click in a hollow.</span></>}
        {t.water.mode === 'draw-lake' && <><label className="inline" title="A clicked lake's shore is rounded (a lake dragged free hand follows your hand)"><input type="checkbox" checked={t.water.curved !== false} onChange={(e) => set('water', { curved: e.target.checked })} data-testid="water-curved" /> Curved</label><span className="muted">Drag round the shore free hand, or click round it.</span></>}
        {drafting}
        <WaterFit spaceId={spaceId} />
      </>}
      {t.step === 'land' && <>
        <KindChooser block="area" value={t.land.cover} onChoose={(k) => set('land', { cover: k.id })} testId="land-cover" />
        <label className="inline" title="A clicked area's sides are rounded (an area dragged free hand follows your hand)"><input type="checkbox" checked={!!t.land.curved} onChange={(e) => set('land', { curved: e.target.checked })} data-testid="land-curved" /> Curved</label>
        <span className="muted">{n ? '' : <>Drag round the area free hand, or click round it.{'\u00a0'}<Help text="Click round an area; its trees and pattern keep off roads, houses and water." /></>}</span>{drafting}
      </>}
      {t.step === 'roads' && <>
        {t.roads.mode === 'grid'
          ? <KindChooser block="road" value={t.roads.gridCls ?? 'street'} onChoose={(k) => set('roads', { gridCls: k.id })} testId="road-grid-class" />
          : <KindChooser block="road" value={t.roads.cls} onChoose={(k) => set('roads', { cls: k.id, width: k.width })} testId="road-class" />}
        {t.roads.mode !== 'grid' && <label className="inline" title="The width of the next road drawn (its kind's own width is under Change…)">Width of the next road <span className="num-unit"><LenInput min={0.5} max={200} step={0.5} value={t.roads.width} onValue={(v) => set('roads', { width: v })} testId="road-width" /></span></label>}
        {t.roads.mode === 'grid' ? <>
          <label className="inline" title="How far apart the streets are">Every <LenInput min={10} max={5000} value={t.roads.spacing} onValue={(v) => set('roads', { spacing: v })} /></label>
          <label className="inline" title="How the grid is turned">Turned <input type="number" min={-90} max={90} value={t.roads.angle} onChange={(e) => set('roads', { angle: num(e.target.value, -90, 90, 0) })} />°</label>
          <span className="muted">Drag a rectangle: streets fill it.</span>
          {/* (flatcity-62) Three ways make grids: when to use this one. */}
          <span className="muted when-to-use" data-testid="when-grid">For a few even streets in a place you choose. The main roads of a whole town: Layout. Blocks with houses in them: Fill.</span>
        </> : <>
          {meetsOf(roadClass(t.roads.cls)) === 'join'
            ? <label className="check inline" title="Points clicked near a line join it. Hold Alt to draw freely."><input type="checkbox" checked={t.roads.join} onChange={(e) => set('roads', { join: e.target.checked })} /> Joins roads it meets</label>
            : <span className="muted" data-testid="road-meets">Passes {meetsOf(roadClass(t.roads.cls))} the lines it meets (its kind says so).</span>}
          {overWater(roadClass(t.roads.cls)) !== 'none' && <label className="check inline" title="Added wherever the line crosses water."><input type="checkbox" checked={t.roads.bridges} onChange={(e) => set('roads', { bridges: e.target.checked })} data-testid="road-bridges" /> {overWater(roadClass(t.roads.cls)) === 'tunnel' ? 'Tunnels under water' : 'Bridges over water'}</label>}
          <label className="check inline"><input type="checkbox" checked={t.roads.straight} onChange={(e) => set('roads', { straight: e.target.checked })} /> Straight</label>
          <label className="check inline" title="Your points are places to join: the road goes round steep ground, water and buildings between them, and you keep it or not (Connect, under More makers)"><input type="checkbox" checked={!!t.roads.findWay} onChange={(e) => set('roads', { findWay: e.target.checked })} data-testid="road-find-way" /> Find the way round hills</label>
          {drafting || <span className="muted">Click its points; double-click to finish. Hold Alt to draw free of all help; press I to pick up the kind under the mouse.</span>}
        </>}
      </>}
      {t.step === 'buildings' && <>
        {t.buildings.mode === 'block' && <span className="seg" data-testid="buildings-block-how">
          <button className={`small ${t.buildings.pick !== false ? 'on' : ''}`} onClick={() => { set('buildings', { pick: true }); s.set({ flatDraft: [] }); }} data-testid="buildings-block-pick" title="Click inside a block closed in by streets: houses along its edges">Click a block</button>
          <button className={`small ${t.buildings.pick === false ? 'on' : ''}`} onClick={() => set('buildings', { pick: false })} data-testid="buildings-block-draw" title="Click round any block by hand; Enter or a double-click finishes">Draw round it</button>
        </span>}
        <KindChooser block="building" value={t.buildings.cls} onChoose={(k) => set('buildings', { cls: k.id })} testId="building-class" />
        {t.buildings.mode === 'draw' ? null : <>
          <label className="inline" title="How wide each house's front is (varied a little)">House width <LenInput min={2} max={200} value={t.buildings.frontage} onValue={(v) => set('buildings', { frontage: v })} /></label>
          <label className="inline" title="How deep the houses are">Deep <LenInput min={2} max={200} value={t.buildings.depth} onValue={(v) => set('buildings', { depth: v })} /></label>
          <label className="inline" title="The gap between houses (0: a terrace)">Gaps <LenInput min={0} max={200} value={t.buildings.gap} onValue={(v) => set('buildings', { gap: v })} /></label>
        </>}
        <span className="muted">{t.buildings.mode === 'along' ? 'Click a road or street.' : t.buildings.mode === 'block' ? (t.buildings.pick !== false ? 'Click in a block of streets: houses along its edges, yards behind.' : 'Click round the block; Enter or a double-click finishes.') : <>Drag out a building, or click its corners.{'\u00a0'}<Help text="Drag: a building squared to the street. Or click corners for any shape; double-click ends." /></>}</span>{drafting}
      </>}
      {t.step === 'symbols' && <>
        <SymbolPicker value={t.symbols.sym} onChange={(sym) => { set('symbols', { sym }); rememberSymbol(sym); }} />
        <label className="inline" title="Its size on the ground (Auto: chosen for the map's size)">Size <LenInput min={0} max={100000} value={t.symbols.size} zeroBlank onBlank={() => set('symbols', { size: 0 })} placeholder="Auto" onValue={(v) => set('symbols', { size: v })} testId="symbol-size" /></label>
        <span className="muted">Click to place it.</span>
      </>}
      {t.step === 'names' && <>
        <KindChooser block="name" value={t.names.nk} onChoose={(k) => set('names', { nk: k.id })} testId="name-kind" />
        <label className="inline">Name <input value={t.names.text} placeholder="asked when you click" onChange={(e) => set('names', { text: e.target.value })} data-testid="name-text" /></label>
        <span className="muted">Click to place it.{'\u00a0'}<Help text="Click to place a name. Named roads and rivers carry theirs along them." /></span>
        <NamesFromList f={f} spaceId={spaceId} />
      </>}
      {t.step === 'pictures' && <PictureOptions />}
      {t.step === 'sheet' && <SheetOptions f={f} spaceId={spaceId} />}
    </div>
  );
}

/**
 * The sea's level, and its levels by year (D424): from a year of the user's on the sea stands at a number of theirs;
 * the map shows the shore of the year the timeline stands at. Working in a year, the Sea box sets that year's level.
 */
function SeaLevels({ g, spaceId }: { g: NonNullable<FlatSettings['ground']>; spaceId: string }) {
  const s = useStore();
  const sp = s.world?.get('map_space', spaceId);
  const now = sp ? calendarOfSpace(sp).toCivil(s.time).year : 0, working = s.flatFromYear;
  const shown = seaIn(g, now), seas = g.seas ?? [], fu = useFieldUnit();
  // (D619, mapstudio-115) One name and one table for the sea's levels over time, as on the Earth's maps ("Sea level over
  // time": a date or year, its level, ×; "Add a date"). Here a level holds from its year until the next (the Earth's
  // rises or falls steadily between its dates): said in the help.
  return <div className="sea-flat" data-testid="sea-flat">
    <div className="sea-flat-head">Sea level over time{'\u00a0'}<Help label="About sea level over time">Ground below the sea's level is sea. The first row is the level at first; from each year below on, the sea stands at that year's level until the next year. The map shows the shore of the year the timeline stands at.</Help></div>
    <table className="sea-level-table sea-keys">
      <thead><tr><th>From</th><th>Sea level ({fu.short})</th><th /></tr></thead>
      <tbody>
        <tr>
          <td title={working ? `Working in ${now}: the number you type is the sea's level from ${now} on; before, it stays as it was` : 'The level before any year below'}>{working ? `${now} (working in it)` : 'At first'}</td>
          <td><LenInput unit={false} step={1} min={-11000} max={9000} value={working ? shown : g.sea}
            onValue={(v) => s.execute((w) => (working ? seaFrom(w, spaceId, now, v) : setFlat(w, spaceId, { ground: { sea: v } }, 'Change the sea level')))} testId="ground-sea" /></td>
          <td />
        </tr>
        {seas.map((e) => (
          <tr key={e.year} className="sea-year" title={`From ${e.year} on the sea stands at this level, until the next year below`} data-testid={`sea-year-${e.year}`}>
            <td><input type="number" step={1} defaultValue={e.year} key={`y${e.year}`} aria-label="From the year" data-testid={`sea-year-year-${e.year}`}
              onBlur={(ev) => { const y = Math.round(Number(ev.target.value)); if (Number.isFinite(y) && ev.target.value.trim() && y !== e.year) s.execute((w) => seaYearMoved(w, spaceId, e.year, y)); else ev.target.value = String(e.year); }}
              onKeyDown={(ev) => { if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur(); }} /></td>
            <td><LenInput unit={false} step={1} min={-11000} max={9000} value={e.sea} onValue={(v) => s.execute((w) => seaFrom(w, spaceId, e.year, v))} testId={`sea-year-level-${e.year}`} /></td>
            <td><button className="link icon-only" onClick={() => s.execute((w) => seaFrom(w, spaceId, e.year, null))} title="Remove this year" aria-label="Remove this year" data-testid={`sea-year-remove-${e.year}`}><Icon name="close" size={12} /></button></td>
          </tr>
        ))}
      </tbody>
    </table>
    {!seas.some((e) => e.year === now) && <button className="small sea-add" onClick={() => s.execute((w) => seaFrom(w, spaceId, now, shown))} data-testid="sea-year-add"
      title={`A new row from ${now} (the year the timeline shows); its year can be changed in the row`}>Add a date</button>}
    {seas.length > 0 && shown !== g.sea && <span className="muted" data-testid="sea-year-now">The map shows {now}: the sea at {toField(shown, fu)} {fu.short}.</span>}
  </div>;
}

const areaText = (m2: number) => (m2 >= 1e6 ? `${(m2 / 1e6).toLocaleString('en', { maximumFractionDigits: 1 })} km²` : m2 >= 1e4 ? `${(m2 / 1e4).toLocaleString('en', { maximumFractionDigits: 1 })} ha` : `${Math.round(m2).toLocaleString('en')} m²`);
/** The years from which the ground changes (D426): each with what it changed, and a way to take it back. */
function GroundYears({ spaceId, now, from }: { spaceId: string; now: number; from: number | null }) {
  const s = useStore();
  const years = groundYears(s.world!, spaceId);
  const high = (v: number) => `${Math.round(Math.abs(v) * 10) / 10} m`;
  return <>
    {from !== null && <span className="muted" data-testid="ground-year-note">Working in {now}: what you raise, dig or make changes the ground from {now} on. Before {now} it stays as it was.</span>}
    {years.map((y) => (
      <span className="ground-year" key={y.year} data-testid={`ground-year-${y.year}`} title={`From ${y.year} on the ground is changed here: ${areaText(y.area)}${y.up > 0 ? `, raised by up to ${high(y.up)}` : ''}${y.down < 0 ? `, dug by up to ${high(y.down)}` : ''}. Move the timeline before ${y.year} to see it as it was`}>
        <span>Ground from {y.year}: {areaText(y.area)}{y.up > 0 ? `, up ${high(y.up)}` : ''}{y.down < 0 ? `, down ${high(y.down)}` : ''}</span>
        <button className="small icon-only" onClick={() => s.execute((w) => groundYearGone(w, spaceId, y.year))} title={`Take the ground's changes from ${y.year} away (later years keep their own)`} data-testid={`ground-year-remove-${y.year}`}><Icon name="close" size={12} /></button>
      </span>
    ))}
    {from === null && years.length > 0 && <span className="muted" data-testid="ground-year-all">A stroke changes all years alike.</span>}
  </>;
}

/** (D8011) The waters the ground no longer fits, and one press that settles them (the waters stay; the ground is fitted). */
function WaterFit({ spaceId }: { spaceId: string }) {
  const s = useStore();
  const waters = s.world ? thingsOf(s.world, spaceId).filter((x) => x.kind === 'lake' || x.kind === 'river') : [];
  const bad = s.world && waters.length ? waterMisfits(s.world, spaceId, waters) : [];
  if (!bad.length) return null;
  return <span className="names-row" data-testid="water-misfits"><span className="muted" title="A lake with ground standing above its water, or a river that would have to climb: marked on the map with a ring">{bad.length === 1 ? `1 ${bad[0].kind} no longer fits the ground.` : `${bad.length} waters no longer fit the ground.`}</span>
    <button className="small" onClick={() => s.execute((w) => fitGroundToWater(w, spaceId, waters, s.flatFromYear ? (s.renderer?.flatPainter.year ?? null) : null))} title="Levels the ground under each such lake and gives each such river a bed that never climbs. The waters themselves stay as you drew them. One Undo takes it back." data-testid="water-fit">Fit the ground</button></span>;
}

/**
 * (D8058, D8061, D8072) A brush that fits the land around: the height or depth, the roughness and the shape's lot. They are
 * the next stroke's, and form the last one again as long as the ground is as it left it (one step of Undo each).
 */
const FIT_HEIGHT: Partial<Record<FlatToolState['ground']['brush'], [string, string]>> = {
  sea: ['Depth', 'How deep the sea is along your stroke'], land: ['Height', 'How high the hills are'], ridge: ['Height', 'How high the crest stands over the land that was there'], hills: ['Height', 'How high the hills stand over the land that was there'],
  lake: ['Depth', 'How deep the lake is'],
  valley: ['Depth', 'How deep the valley lies under the land beside it, where that is high'], plain: ['Relief left', 'How high the hills left on the plain are'],
};
function FitNumbers({ f, gb, set }: { f: FlatSettings; gb: ReturnType<typeof groundBrushNow>; set: (patch: Partial<FlatToolState['ground']>) => void }) {
  const s = useStore();
  const t = s.flatTool.ground, [name, what] = FIT_HEIGHT[t.brush] ?? ['Height', ''], form = lastForm();
  const [held, setHeld] = useState<number | null>(null);
  const slider = useRef<HTMLInputElement>(null), moved = useRef(false), keep = useRef(() => {});
  const rough = held ?? form?.rough ?? t.rough ?? FIT_ROUGH, bend = roughMetres(rough, gb.radius);
  keep.current = () => { if (!moved.current) return; moved.current = false; set({ rough: Number(slider.current?.value ?? rough) }); setHeld(null); keepShaped(); };
  // (Kept when the slider is let go, wherever the pointer is by then, or left.)
  useEffect(() => { const el = slider.current!, done = () => keep.current(); el.addEventListener('change', done); return () => { el.removeEventListener('change', done); keepShaped(); }; }, []);
  return <>
    <label className="inline" title={`${what}; the last stroke is made again with it`}>{name} <LenField min={0.1} max={9000} value={form?.height ?? gb.strength} onCommit={(v) => { set({ strength: v, strengthFor: gb.key, strengthAt: gb.radius, strengthOf: heightOf(t) }); shapeLast({ height: v }); keepShaped(); }} testId="ground-strength" /> <UnitShort /></label>
    <label className="inline" title="How far the shape bends away from what you draw (0: as drawn). The last stroke is made again as you move it">Roughness <input ref={slider} type="range" min={0} max={1} step={0.05} value={rough} onChange={(e) => { const v = Number(e.target.value); moved.current = true; setHeld(v); shapeLast({ rough: v }); }} onPointerUp={() => keep.current()} onBlur={() => keep.current()} data-testid="ground-rough" /> <span className="muted" data-testid="ground-rough-size">{bend ? formatLength(bend, f.unit) : 'as drawn'}</span></label>
    <button className="small" disabled={!form} onClick={() => { const seed = 1 + Math.floor(Math.random() * 99999); set({ seed }); shapeLast({ seed }); keepShaped(); }} title={form ? 'Another shape for the last stroke, with the same numbers (one Undo takes it back)' : 'Paint first: this gives the last stroke another shape'} data-testid="ground-form-another">Another one</button>
  </>;
}
/** (D8058, D8072) Under More: whether the brush fits what it makes to the land around, or works plainly within its edge as before. */
function FitSwitch({ on, set }: { on: boolean; set: (patch: Partial<FlatToolState['ground']>) => void }) {
  const [more, setMore] = useKeptFold('ground-more');
  return <>
    <FoldLine open={more} onToggle={setMore} label="More" testId="ground-more" />
    {more && <label className="check inline" title="What you paint grows out of the land that is there. Off: the plain brush, up to its own edge"><input type="checkbox" checked={on} onChange={(e) => set({ fit: e.target.checked })} data-testid="ground-fit" /> Fit to the land around</label>}
  </>;
}

function GroundOptions({ f, spaceId }: { f: FlatSettings; spaceId: string }) {
  const s = useStore();
  const t = s.flatTool.ground;
  const set = (patch: Partial<FlatToolState['ground']>) => s.set({ flatTool: { ...s.flatTool, ground: { ...t, ...patch } } });
  const gb = groundBrushNow(t, f, groundSeen()), paints = t.brush === 'land' || t.brush === 'sea', fits = groundFits(t);
  if (!f.ground) return <><span className="muted">This map has no ground yet.</span><button className="small primary" onClick={() => s.execute((w) => setFlat(w, spaceId, { ground: {}, look: f.look === 'plain' ? 'topographic' : f.look }, 'Give the map its ground'))} data-testid="ground-on">Give it ground</button></>;
  const g = f.ground, fu = fieldUnit(f.unit), hm = (m: number) => `${Math.round(toField(m, fu))} ${fu.short}`;
  const hs = heightsOf(s.world!, spaceId);
  // (flatcity-79) Relief starts from the map's size (60 m on a city, some hundreds of metres on a region) until typed.
  const relief0 = startRelief(f.width, f.height);
  // (D619) On a map in another unit the first relief is a round number of it (200 ft, not 196.85).
  const relief = t.reliefSet ? t.relief : fu.metres === 1 ? relief0 : fromField(Math.round(toField(relief0, fu) / 10) * 10, fu);
  // (Working in a year, what is made or brushed changes the ground from that year on, D426.)
  const sp = s.world?.get('map_space', spaceId), now = sp ? calendarOfSpace(sp).toCivil(s.time).year : 0, from = s.flatFromYear ? now : null;
  const [pic, setPic] = useState<{ grey: Float32Array; w: number; h: number; url: string; low: number; high: number } | null>(null);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    try {
      const bmp = await createImageBitmap(file);
      const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
      const cx = c.getContext('2d')!; cx.drawImage(bmp, 0, 0);
      const d = cx.getImageData(0, 0, bmp.width, bmp.height).data, grey = new Float32Array(bmp.width * bmp.height);
      for (let i = 0; i < grey.length; i++) grey[i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255;
      // (flatcity-68) Its two heights asked in one small form beside the picture, not two windows in a row.
      setPic({ grey, w: bmp.width, h: bmp.height, url: c.toDataURL('image/png'), low: 0, high: relief });
    } catch (e) { s.toast(`That picture could not be read: ${(e as Error).message}`, 'error'); }
  };
  return <>
    <span className="seg">{([['make', 'Whole land'], ['brush', 'Brushes']] as const).map(([id, name]) => <button key={id} className={`small ${t.mode === id ? 'on' : ''}`} onClick={() => set({ mode: id })} data-testid={`ground-mode-${id}`}>{name}</button>)}</span>
    {t.mode === 'make' ? <>
      <label className="inline">Land <select value={t.recipe} onChange={(e) => set({ recipe: e.target.value as FlatToolState['ground']['recipe'] })} data-testid="ground-recipe" title={GROUND_RECIPES.find((r) => r.id === t.recipe)?.hint}>{GROUND_RECIPES.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
      <label className="inline" title="From the lowest ground to the highest">Relief <LenInput min={1} max={9000} value={relief} onValue={(v) => set({ relief: v, reliefSet: true })} testId="ground-relief" /></label>
      <label className="inline seed" title="The same variant makes the same ground">Variant <input type="number" min={1} value={t.seed} onChange={(e) => set({ seed: Math.max(1, Math.round(Number(e.target.value) || 1)) })} data-testid="ground-seed" /></label>
      {/* (flatcity-69) Another one: another variant, made at once (as Try another in the makers). */}
      <button className="small seed-again" onClick={() => { const seed = 1 + Math.floor(Math.random() * 99999); set({ seed }); s.execute((w) => applyRecipe(w, spaceId, t.recipe, seed, relief, from)); }} title="Another variant of this land, made at once (one Undo takes it back)" data-testid="ground-another">Another one</button>
      <button className="small primary" onClick={() => s.execute((w) => applyRecipe(w, spaceId, t.recipe, t.seed, relief, from))} data-testid="ground-make" title={from === null ? undefined : `Working in ${now}: the ground is made anew from ${now} on; before, it stays as it was`}>{from === null ? 'Make the ground' : `Make the ground from ${now}`}</button>
      <label className="file-button small" title="A height picture: dark low, light high (PNG, JPEG)">Height picture…<input type="file" accept="image/*" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} data-testid="ground-picture" /></label>
      {pic && <div className="height-picture" data-testid="ground-picture-form">
        <img src={pic.url} alt="The height picture" />
        <label className="inline">Black is <LenInput value={pic.low} onValue={(v) => setPic({ ...pic, low: v })} testId="ground-picture-low" /></label>
        <label className="inline">White is <LenInput value={pic.high} onValue={(v) => setPic({ ...pic, high: v })} testId="ground-picture-high" /></label>
        <span className="names-row"><button className="small primary" disabled={!Number.isFinite(pic.low) || !Number.isFinite(pic.high)} onClick={() => { s.execute((w) => heightsFromPicture(w, spaceId, pic.grey, pic.w, pic.h, pic.low, pic.high, from)); setPic(null); }} data-testid="ground-picture-use">Use it</button>
          <button className="small" onClick={() => setPic(null)}>Cancel</button></span>
      </div>}
    </> : <>
      <label className="inline">Brush <select value={t.brush} onChange={(e) => set({ brush: e.target.value as FlatToolState['ground']['brush'] })} data-testid="ground-brush" title={GROUND_BRUSHES.find((b) => b.id === t.brush)?.hint}>{GROUND_BRUSHES.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      {/* (D8005, D8063) Size and strength fit what is seen of the map until the user sets them. */}
      <label className="inline" title="How far the brush reaches from your stroke. Close in, a small brush makes shapes smaller than the ground&apos;s cells.">Size <LenInput min={1} max={1e6} value={gb.radius} onValue={(v) => set({ radius: v, sizedFor: gb.key, sizedAt: groundSeen()?.mpp, ...(gb.own ? { strengthAt: v } : {}) })} testId="ground-size" /></label>
      {fits && <FitNumbers f={f} gb={gb} set={set} />}
      {!fits && <label className="inline" title={t.brush === 'land' || t.brush === 'ridge' || t.brush === 'hills' ? 'How high the land is built' : t.brush === 'sea' ? 'How deep the sea is dug' : 'How much a stroke changes the height'}>{t.brush === 'land' || t.brush === 'ridge' || t.brush === 'hills' ? 'Height' : t.brush === 'sea' ? 'Depth' : 'Strength'} <LenInput min={0.1} max={9000} value={gb.strength} onValue={(v) => set({ strength: v, strengthFor: gb.key, strengthAt: gb.radius, strengthOf: heightOf(t) })} testId="ground-strength" /></label>}
      {paints && !fits && <label className="inline" title="Small bays and points along the edge of your stroke (0: exactly as drawn)">Roughness <input type="range" min={0} max={1} step={0.05} value={t.rough ?? 0.3} onChange={(e) => set({ rough: Number(e.target.value) })} data-testid="ground-rough" /></label>}
      {!fits && (t.brush === 'ridge' || t.brush === 'hills') && <label className="inline" title="Ridges and valleys of the software's own along your line (0: a plain smooth rise)">Detail <input type="range" min={0} max={1} step={0.05} value={t.detail ?? 0.7} onChange={(e) => set({ detail: Number(e.target.value) })} data-testid="ground-detail" /></label>}
      {!fits && (t.brush === 'ridge' || t.brush === 'hills') && <button className="small" onClick={() => set({ seed: 1 + Math.floor(Math.random() * 99999) })} title="Other ridges and valleys for the next stroke" data-testid="ground-brush-seed">Another shape</button>}
      {FIT_BRUSHES.includes(t.brush) && !FIT_ONLY.includes(t.brush) && <FitSwitch on={fits} set={set} />}
    </>}
    <SeaLevels g={g} spaceId={spaceId} />
    <GroundYears spaceId={spaceId} now={now} from={from} />
    {/* (D620) In the map's unit, as its lines are drawn and labelled: on a map in feet, every 10 ft (kept in metres). */}
    <label className="inline" title={`Contours every so many ${fu.metres === 1 ? 'metres' : fu.short} (Auto: chosen for the map's heights)`}>Contours<select value={g.interval} onChange={(e) => s.execute((w) => setFlat(w, spaceId, { ground: { interval: Number(e.target.value) } }, 'Change the contours'))} data-testid="ground-interval">
      <option value={0}>Auto{hs ? ` (${hm(contourIntervalOf({ interval: 0, sea: g.sea }, hs, fu.metres))})` : ''}</option>
      {(() => { const steps = [1, 2, 5, 10, 25, 50, 100, 250, 500].map((v) => fromField(v, fu)); return [...(g.interval > 0 && !steps.some((v) => Math.abs(v - g.interval) < 1e-9) ? [g.interval] : []), ...steps].map((v) => <option key={v} value={v}>every {toField(v, fu)} {fu.short}</option>); })()}
    </select></label>
    {/* (flatcity-37) The four switches are Layers › Ground's (Contours, Colours by height, Hill shading, Spot heights). */}
    {/* (flatcity-67) The ground's size in plain words. */}
    {hs && <span className="muted" data-testid="ground-range">{Math.round(hs.min) === Math.round(hs.max) ? `Flat, at ${hm(hs.min)}` : `${Math.round(toField(hs.min, fu))} to ${hm(hs.max)} high`} · ground detail every {fu.metres === 1 ? `${g.cell} m` : hm(g.cell)}</span>}
  </>;
}

function SymbolPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState('');
  const groups = symbolGroups().map((g) => ({ ...g, ids: g.ids.filter((id) => !find || symbolName(id).toLowerCase().includes(find.toLowerCase())) })).filter((g) => g.ids.length);
  return (
    <span className="symbol-picker">
      <button className="small" onClick={() => setOpen(!open)} data-testid="symbol-pick" title="Choose a symbol (about 220, free to use)">
        <img src={`data:image/svg+xml;utf8,${encodeURIComponent(symbolSvg(value, '#ddd'))}`} width={14} height={14} alt="" /> {symbolName(value)} <Icon name="down" size={12} />
      </button>
      {open && (
        <div className="popover symbol-grid" data-testid="symbol-grid">
          <input autoFocus type="search" placeholder="Find a symbol" value={find} onChange={(e) => setFind(e.target.value)} />
          {!find && recentSymbols().length > 0 && <div><div className="muted symbol-group">Used last</div><div className="symbol-cells" data-testid="symbol-recent">{recentSymbols().map((id) => (
            <button key={id} className={`symbol-cell ${id === value ? 'on' : ''}`} title={symbolName(id)} onClick={() => { onChange(id); setOpen(false); }}>
              <img src={`data:image/svg+xml;utf8,${encodeURIComponent(symbolSvg(id, '#e0e0e0'))}`} width={18} height={18} alt={symbolName(id)} />
            </button>))}</div></div>}
          {groups.map((g) => (
            <div key={g.name}><div className="muted symbol-group">{g.name}</div>
              <div className="symbol-cells">{g.ids.map((id) => (
                <button key={id} className={`symbol-cell ${id === value ? 'on' : ''}`} title={symbolName(id)} onClick={() => { onChange(id); setOpen(false); }} data-testid={`symbol-${id}`}>
                  <img src={`data:image/svg+xml;utf8,${encodeURIComponent(symbolSvg(id, '#e0e0e0'))}`} width={18} height={18} alt={symbolName(id)} />
                </button>
              ))}</div>
            </div>
          ))}
        </div>
      )}
    </span>
  );
}

/** (flatcity-113) The ways a picture is laid over the map, in plain words (the drawing programs' names in brackets). */
const BLENDS: Array<[string, string]> = [['source-over', 'Normal'], ['multiply', 'Darkens (Multiply)'], ['screen', 'Lightens (Screen)'], ['overlay', 'Stronger contrast (Overlay)'], ['soft-light', 'Soft contrast (Soft light)'], ['darken', 'Only the darker (Darken)'], ['lighten', 'Only the lighter (Lighten)']];
/** (flatcity-65) The symbols used last, kept on this computer, first in the picker. */
const RECENT_KEY = 'mapmaker.recentSymbols';
const recentSymbols = (): string[] => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as string[]; } catch { return []; } };
function rememberSymbol(id: string): void { try { localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...recentSymbols().filter((x) => x !== id)].slice(0, 8))); } catch { /* (not kept) */ } }
/** (flatcity-31) Houses round a block start from Fill's chosen template: its fronts and depth. */
/**
 * (flatcity-11, D573) The ways of a step at its top: its own (drawn by hand) and the makers that make what it makes, one
 * click each. A maker chosen here is the same tool it was in the list of makers.
 */
const STEP_OWN_WAYS: Partial<Record<BuildStep, Array<{ id: string; name: string; title?: string }>>> = {
  roads: [{ id: 'road', name: 'Draw' }, { id: 'grid', name: 'Street grid' }],
  buildings: [{ id: 'draw', name: 'Draw one' }, { id: 'along', name: 'Along a road' }, { id: 'block', name: 'Houses round a block', title: 'Houses along the edges of a block, yards behind (to fill a block with streets and buildings by a template: Fill)' }],
  land: [{ id: 'draw', name: 'Draw' }],
};
function StepWays({ home }: { home: BuildStep }) {
  const s = useStore(), t = s.flatTool, inHome = t.step === home;
  const modeOf = (): string => (home === 'roads' ? t.roads.mode : home === 'buildings' ? t.buildings.mode : 'draw');
  const own = (id: string) => {
    // (citybuild-27) Switching ways drops a half-drawn line's points.
    if (!inHome) takeStep(home);
    const ft = store.flatTool;
    if (home === 'roads') s.set({ flatTool: { ...ft, roads: { ...ft.roads, mode: id as 'road' | 'grid' } }, flatDraft: [] });
    else if (home === 'buildings') s.set({ flatTool: { ...ft, buildings: { ...ft.buildings, mode: id as 'draw' | 'block' | 'along', ...(id === 'block' ? fillNumbers(ft) : {}) } }, flatDraft: [] });
  };
  return (
    <div className="step-ways" data-testid={`step-ways-${home}`}>
      <span className="seg">{(STEP_OWN_WAYS[home] ?? []).map((w) => <button key={w.id} className={`small ${inHome && modeOf() === w.id ? 'on' : ''}`} title={w.title} onClick={() => own(w.id)} data-testid={`${home}-${w.id}`}>{w.name}</button>)}</span>
      <span className="muted step-ways-label">Made for you</span>
      <span className="seg step-makers" title="Made for you from a few choices: then yours to change">{(STEP_MAKERS[home] ?? []).map((id) => {
        const m = MAKE_STEPS.find((x) => x.id === id)!;
        return <button key={id} className={`small ${t.step === id ? 'on' : ''}`} onClick={() => takeStep(id)} title={m.hint} data-testid={`build-${id}`}>{m.name}</button>;
      })}</span>
    </div>
  );
}

function fillNumbers(ft: FlatToolState): Partial<FlatToolState['buildings']> {
  const r = ft.fill.recipe;
  return r.width > 0 && r.depth > 0 ? { frontage: r.width, depth: r.depth, gap: Math.max(0, r.gap) } : {};
}

function PictureOptions() {
  const s = useStore();
  const t = s.flatTool.pictures;
  const set = (patch: Partial<FlatToolState['pictures']>) => s.set({ flatTool: { ...s.flatTool, pictures: { ...t, ...patch } } });
  const [busy, setBusy] = useState(false);
  const upload = async (file: File | undefined) => {
    if (!file || !s.projectId) return;
    setBusy(true);
    // (Loaded at once, so that the picture placed next has its own shape and size.)
    try { const r = await Api.uploadAsset(s.projectId, file); set({ file: r.file }); imageNow(r.file); animationNow(r.file, 0); } catch (e) { s.toast((e as Error).message, 'error'); } finally { setBusy(false); }
  };
  return <>
    <span className="seg">{([['ground', 'On the ground'], ['screen', 'On the screen'], ['pin', 'Photo pin'], ['trace', 'Scan to trace']] as const).map(([id, name]) => <button key={id} className={`small ${t.mode === id ? 'on' : ''}`} onClick={() => set({ mode: id })} data-testid={`pictures-${id}`}>{name}</button>)}</span>
    <label className="file-button small">{busy ? 'Adding…' : t.file ? 'Another picture…' : 'Add a picture…'}<input type="file" accept="image/*,video/mp4,video/webm,video/quicktime" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} data-testid="flat-picture-upload" /></label>
    {t.file && <Thumb file={t.file} />}
    {t.mode !== 'pin' && <label className="inline">Opacity <input type="range" min={0} max={1} step={0.05} value={t.opacity} onChange={(e) => set({ opacity: Number(e.target.value) })} /> <span className="range-value">{Math.round(t.opacity * 100)} %</span></label>}
    {t.mode !== 'pin' && <label className="inline">Blend<select value={t.blend} onChange={(e) => set({ blend: e.target.value })}>{BLENDS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>}
    <span className="muted">{t.mode === 'trace' && t.file ? <>Click the map to place the scan.{'\u00a0'}<Help text="Then line it up: its properties › Line up by two points." /></> : t.file ? 'Click the map to place it.' : <Help text="Photos, pictures, GIF or WebP animations, videos." />}{t.file && /\.(gif|webp|mp4|webm|mov)$/i.test(t.file) ? ' It plays in shots and exports.' : ''}</span>
  </>;
}

/** A picture's or a video's small view (a video plays in it, muted). */
function Thumb({ file, big = false }: { file: string; big?: boolean }) {
  const cls = `flat-thumb${big ? ' big' : ''}`;
  return /\.(mp4|webm|mov)$/i.test(file) ? <video className={cls} src={assetUrl(file)} autoPlay loop muted playsInline /> : <img className={cls} src={assetUrl(file)} alt="" />;
}

/** (D637) The index of the map's named streets and places, saved as a CSV in the project's exports. */
async function saveIndexFile(spaceId: string): Promise<void> {
  const st = store, w = st.world;
  if (!w) return;
  const entries = indexOfMap(w, spaceId);
  if (!entries.length) { st.toast('Nothing on the map has a name yet: name a street or a place first.', 'refusal'); return; }
  const name = (w.get('map_space', spaceId)?.name || 'Map').replace(/[^\w\- ]+/g, ' ').trim() || 'Map';
  const pid = st.projectId;
  if (!pid) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([indexCsv(entries)], { type: 'text/csv' })); a.download = `${name} index.csv`; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 60000); st.result('The index handed to the browser to save.'); return; }
  try {
    const out = await Api.exportData(pid, `${name} index`, [{ name: `${name} index.csv`, text: indexCsv(entries) }]);
    st.result(`Saved the index of ${entries.length.toLocaleString('en')} names in the project's exports.`, { label: 'Show in folder', run: () => void Api.showFolder(pid, 'exports', out.dir) });
  } catch (e) { st.toast(`The index could not be saved: ${(e as Error).message}`, 'error'); }
}

function SheetOptions({ f, spaceId }: { f: FlatSettings; spaceId: string }) {
  const s = useStore();
  const sh = f.sheet;
  const set = (patch: Partial<FlatSettings['sheet']>, label: string) => s.execute((w) => setFlat(w, spaceId, { sheet: patch }, label));
  return <>
    <label className="check inline"><input type="checkbox" checked={sh.on} onChange={(e) => set({ on: e.target.checked }, e.target.checked ? 'Show the sheet' : 'Hide the sheet')} data-testid="sheet-on" /> Show the sheet</label>
    {/* (flatcity-114) Dimmed while the sheet is off (still yours to set); "Subtitle". */}
    <div className={`sheet-parts ${sh.on ? '' : 'off'}`} title={sh.on ? undefined : 'Shown once the sheet is on'} data-testid="sheet-parts">
      <label className="inline">Title <input value={sh.title} placeholder={s.world?.get('map_space', spaceId)?.name} onChange={(e) => set({ title: e.target.value }, 'Change the title')} data-testid="sheet-title" /></label>
      <label className="inline">Subtitle <input value={sh.subtitle} onChange={(e) => set({ subtitle: e.target.value }, 'Change the subtitle')} /></label>
      {([['frame', 'Frame'], ['legend', 'Legend'], ['scale', 'Scale bar'], ['north', 'North arrow'], ['grid', 'Grid']] as const).map(([k, name]) => (
        <label key={k} className="check inline"><input type="checkbox" checked={sh[k]} onChange={(e) => set({ [k]: e.target.checked }, `${e.target.checked ? 'Show' : 'Hide'} the ${name.toLowerCase()}`)} data-testid={`sheet-${k}`} /> {name}</label>
      ))}
      {/* (D637) The index of named streets and places, with their squares of the grid (which it shows too). */}
      <label className="check inline" title="A column at the right of the sheet: each named street and place with its square of the grid (B3, C2–C4). The grid letters and numbers show with it."><input type="checkbox" checked={sh.index} onChange={(e) => set({ index: e.target.checked }, `${e.target.checked ? 'Show' : 'Hide'} the index`)} data-testid="sheet-index" /> Index of streets and places</label>
      <button className="small" onClick={() => void saveIndexFile(spaceId)} title="The same index as a spreadsheet file (CSV): name, kind, grid reference, every square it touches" data-testid="sheet-index-csv">Save the index (CSV)</button>
      {/* (D643) The locator: the wider map small, with this map's place on it (a map linked on a planet or a flat map). */}
      {(() => {
        const w = s.world, sp = w?.get('map_space', spaceId), on = w && canPlace(w, sp) ? linkOf(w, sp)!.on : null, placed = !!(on && placeOf(w!, sp, s.engine, s.time));
        if (!on && !sh.locator) return null;
        return <label className="check inline" title={on ? (placed ? `A small map of ${on.name} at the top left, with this map's place on it` : `This map has no place on ${on.name} yet: place it there (Properties, Links to other maps)`) : 'Shown once this map is linked to a planet map or a wider flat map'}>
          <input type="checkbox" checked={sh.locator} disabled={!on} onChange={(e) => set({ locator: e.target.checked }, `${e.target.checked ? 'Show' : 'Hide'} the locator`)} data-testid="sheet-locator" /> Locator{on ? ` (${on.name})` : ''}</label>;
      })()}
    </div>
    {/* (flatcity-18) The map's layers to other software, from the sheet too. */}
    <button className="small" onClick={() => s.set({ dialog: 'flat-send' })} title="Photoshop, Illustrator, Inkscape, After Effects: the map's layers, by the same groups and names (also File › Export…)" data-testid="sheet-send">Export…</button>
    {/* (The flat maps' later step 2) And back: GeoJSON, DXF, SVG and PSD as the map's things. */}
    <button className="small" onClick={() => s.set({ dialog: 'flat-bring' })} title="GeoJSON, DXF, SVG and Photoshop files as roads, land, buildings, names and pictures; files sent from here come back in place (also File › Import…, or drop the files on the map)" data-testid="sheet-bring">Import…</button>
  </>;
}

// ------------------------------------------------------------------------------------------------ layers by kind

/** The layers of a flat map, grouped by kind (Names on top, the Sheet at the bottom): the names every export uses. */
export function FlatLayers() {
  const s = useStore();
  const here = useFlat();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  if (!here) return null;
  const { f, spaceId } = here;
  const things = thingsOf(s.world!, spaceId), packed = packedCounts(s.world!, spaceId);
  const count = (layer: string) => things.reduce((n, t) => n + (t.layer === layer ? 1 : 0), packed.layers[layer] ?? 0);
  const renameLayer = async (id: string, name: string) => { const n = await s.askText('Rename layer', 'Name of the layer', name, 'Rename'); if (n) s.execute((w) => changeLayer(w, spaceId, id, { name: n })); };
  const toggleGroup = (g: FlatGroup) => s.execute((w) => setFlat(w, spaceId, { hidden: f.hidden.includes(g) ? f.hidden.filter((x) => x !== g) : [...f.hidden, g] }, `${f.hidden.includes(g) ? 'Show' : 'Hide'} ${GROUPS.find((x) => x.id === g)!.name}`));
  return (
    <div className="flat-layers" data-testid="flat-layers">
      {/* (flatcity-101) Listed as drawn: the Sheet, on top of everything, first. */}
      {[...GROUPS.filter((g) => g.id === 'sheet'), ...GROUPS.filter((g) => g.id !== 'sheet')].map((g) => {
        const layers = f.layers.filter((l) => l.group === g.id), shown = !f.hidden.includes(g.id), isOpen = open[g.id] ?? (g.id === s.flatTool.step);
        const total = layers.reduce((n, l) => n + count(l.id), 0);
        const fixed = g.id === 'ground' || g.id === 'sheet';
        return (
          <div key={g.id} className="flat-group" data-testid={`flat-group-${g.id}`}>
            <div className="flat-group-head">
              <button className="link twisty" onClick={() => setOpen({ ...open, [g.id]: !isOpen })}><Fold open={isOpen} /></button>
              {/* (flatcity-88) The Sheet's tick is its real switch, "Show the sheet". */}
              {g.id === 'sheet'
                ? <input type="checkbox" checked={shown && f.sheet.on} onChange={(e) => s.execute((w) => setFlat(w, spaceId, { sheet: { on: e.target.checked }, ...(e.target.checked && !shown ? { hidden: f.hidden.filter((x) => x !== 'sheet') } : {}) }, e.target.checked ? 'Show the sheet' : 'Hide the sheet'))} title="Show the sheet (as in the Sheet tool)" data-testid={`flat-group-show-${g.id}`} />
                : <input type="checkbox" checked={shown} onChange={() => toggleGroup(g.id)} title="Show or hide the whole group" data-testid={`flat-group-show-${g.id}`} />}
              <span className="flat-group-name">{g.id === 'pictures' ? 'Pictures' : g.name}</span>
              <span className="muted">{g.id === 'ground' ? (f.ground ? '' : 'none') : g.id === 'sheet' ? (shown && f.sheet.on ? 'on' : 'off') : total.toLocaleString('en')}</span>
              {!fixed && <button className="small link icon-only" title={`A new layer in ${g.name}`} onClick={async () => { const n = await s.askText('New layer', `Name of the new layer in ${g.name}`, '', 'Create'); if (n) s.execute((w) => addLayer(w, spaceId, g.id, n)); }} data-testid={`flat-layer-add-${g.id}`}><Icon name="plus" /></button>}
            </div>
            {isOpen && g.id === 'ground' && f.ground && (
              <div className="flat-sublayers">
                {([['colours', 'Colours by height'], ['shading', 'Hill shading'], ['contours', 'Contours'], ['spots', 'Spot heights']] as const).map(([k, name]) => (
                  <label key={k} className="check flat-layer-row"><input type="checkbox" checked={f.ground![k]} onChange={(e) => s.execute((w) => setFlat(w, spaceId, { ground: { [k]: e.target.checked } }, `${e.target.checked ? 'Show' : 'Hide'} ${name.toLowerCase()}`))} /> {name}</label>
                ))}
              </div>
            )}
            {isOpen && !fixed && (
              <div className="flat-sublayers">
                {layers.map((l, i) => (
                  <div key={l.id} className="flat-layer-row" data-testid="flat-layer-row">
                    <input type="checkbox" checked={!l.hidden} onChange={(e) => s.execute((w) => changeLayer(w, spaceId, l.id, { hidden: !e.target.checked }))} title="Show or hide" />
                    {/* (flatcity-74, -75) A double-click renames (its tooltip says so), and so does the ✎ shown on hover. */}
                    <span className="flat-layer-name" onDoubleClick={() => void renameLayer(l.id, l.name)} title="Double-click to rename">{l.name}</span>
                    <span className="muted">{count(l.id).toLocaleString('en')}</span>
                    <button className="small link row-hover icon-only" onClick={() => void renameLayer(l.id, l.name)} title="Rename the layer" data-testid="flat-layer-rename"><Icon name="edit" size={12} /></button>
                    <button className={`icon-only small link row-hover ${l.locked ? 'on' : ''}`} onClick={() => s.execute((w) => changeLayer(w, spaceId, l.id, { locked: !l.locked }))} title={l.locked ? 'Locked: click to unlock' : 'Lock it (nothing on it can be chosen or drawn)'}><Icon name={l.locked ? 'lock' : 'unlock'} size={14} /></button>
                    <button className="small link row-hover icon-only" disabled={i === 0} onClick={() => s.execute((w) => changeLayer(w, spaceId, l.id, { move: -1 }))} title="Up"><Icon name="arrow-up" size={12} /></button>
                    <button className="small link row-hover icon-only" disabled={i === layers.length - 1} onClick={() => s.execute((w) => changeLayer(w, spaceId, l.id, { move: 1 }))} title="Down"><Icon name="arrow-down" size={12} /></button>
                    {layers.length > 1 && <button className="small link row-hover icon-only" onClick={() => { const n = count(l.id); s.execute((w) => deleteLayer(w, spaceId, l.id)); if (!flatOf(s.world?.get('map_space', spaceId))?.layers.some((x) => x.id === l.id)) s.toast(`The layer "${l.name}" is deleted${n ? `, with ${n === 1 ? 'the one thing' : `the ${n.toLocaleString('en')} things`} on it` : ''}.`, 'info', { label: 'Undo', run: () => s.undo() }); }} title="Delete the layer and what is on it (Undo brings it back)" data-testid="flat-layer-delete"><Icon name="close" size={12} /></button>}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
      <Help text="Grouped by kind; exports to Photoshop, Illustrator, Inkscape and After Effects keep these names." />
      <LevelsSection f={f} spaceId={spaceId} />
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ properties

/** A flat map's own settings: its size and unit (in Properties, with nothing chosen). */
export function FlatMapProperties() {
  const s = useStore();
  const here = useFlat();
  const [own, setOwn] = useState<{ name: string; metres: string } | null>(null);
  if (!here) return null;
  const { f, spaceId } = here;
  const u = f.unit;
  const things = { length: thingCount(s.world!, spaceId) };
  return (
    <div className="flat-map-props" data-testid="flat-map-props">
      <LookChooser spaceId={spaceId} />
      <label>Measured in<select value={u.id} onChange={(e) => { if (e.target.value === 'own') { setOwn({ name: '', metres: '' }); return; } s.execute((w) => setFlat(w, spaceId, { unit: UNITS.find((x) => x.id === e.target.value)! }, 'Change the unit')); }} data-testid="flat-unit">
        {UNITS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        <option value="own">{u.id === 'own' ? `${u.name} (${formatLength(u.metres, UNITS[0])})` : 'A unit of my own…'}</option>
      </select></label>
      {own && <OwnUnit value={own} onChange={setOwn} onDone={(unit) => { setOwn(null); if (unit) s.execute((w) => setFlat(w, spaceId, { unit }, `Measure in ${unit.name}`)); }} />}
      <FlatSize f={f} spaceId={spaceId} />
      <div className="muted" data-testid="flat-map-info">{f.ground ? `Ground detail: ${f.ground.cell} m · ` : ''}<span className="nowrap">{things.length ? `${things.length.toLocaleString('en')} ${things.length === 1 ? 'thing' : 'things'}` : 'nothing drawn yet'}</span></div>
    </div>
  );
}

function OwnUnit({ value, onChange, onDone }: { value: { name: string; metres: string }; onChange: (v: { name: string; metres: string }) => void; onDone: (u: FlatUnit | null) => void }) {
  const ok = value.name.trim() && Number(value.metres) > 0;
  return (
    <div className="own-unit" data-testid="own-unit">
      <div className="two">
        <label>Its name<input value={value.name} placeholder="e.g. league" onChange={(e) => onChange({ ...value, name: e.target.value })} data-testid="own-unit-name" /></label>
        <label>Metres in one<input type="number" min={0.001} value={value.metres} placeholder="e.g. 4800" onChange={(e) => onChange({ ...value, metres: e.target.value })} data-testid="own-unit-metres" /></label>
      </div>
      <button className="small primary" disabled={!ok} onClick={() => onDone(unitOf({ id: 'own', name: value.name, short: value.name, metres: Number(value.metres) }))} data-testid="own-unit-ok">Use it</button>
      <button className="small" onClick={() => onDone(null)}>Cancel</button>
    </div>
  );
}

/** The thing chosen on a flat map: what it is, its name, its layer, its kind's settings. */
/** The panel for many things of a flat map chosen together (D396). */
export function FlatManyPanel() {
  const here = useFlat();
  return here ? <FlatManyProperties f={here.f} spaceId={here.spaceId} /> : null;
}
export function FlatThingProperties({ id }: { id: string }) {
  const s = useStore();
  const here = useFlat();
  const t = thingById(s.world!, id);
  if (!here || !t) return <div className="muted pad">That is no longer on the map.</div>;
  const { f } = here, fu = fieldUnit(f.unit);
  const up = (patch: Record<string, unknown>, label: string) => s.execute((w) => updateThing(w, t.id, { props: patch }, label));
  const layers = f.layers.filter((l) => l.group === KIND_GROUP[t.kind]), locked = t.props.locked === true;
  const what = t.kind === 'road' ? roadClass(t.props.cls).name : t.kind === 'area' ? coverOf(t.props.cover).name : t.kind === 'building' ? buildingClass(t.props.cls).name : t.kind === 'name' ? nameKind(t.props.nk).name : t.kind === 'symbol' ? symbolName(String(t.props.sym)) : t.kind === 'picture' ? (t.props.pin ? 'Photo pin' : 'Picture') : t.kind === 'river' ? 'River' : 'Lake';
  const size = t.kind === 'road' ? formatLength(lineLength(smoothRoad(t)), f.unit) : t.kind === 'river' ? formatLength(lineLength(t.geom), f.unit) : t.kind === 'area' || t.kind === 'lake' || t.kind === 'building' ? `${Math.round(ringArea(t.geom)).toLocaleString('en')} m²` : '';
  return (
    <div className="flat-thing" data-testid="flat-thing">
      {/* (flatcity-129) A thing without a name: its kind once, not twice. */}
      <h3>{t.name || what} <span className="muted">{t.name ? `· ${what}` : ''}{size ? ` · ${size}` : ''}</span></h3>
      {f.symmetry && typeof t.props.twin === 'string' && t.props.twin.startsWith(`${f.symmetry.run}:`) && <p className="muted" data-testid="flat-thing-parts">Symmetry: edits here change every part.</p>}
      <label>Name<input value={t.name} onChange={(e) => s.execute((w) => updateThing(w, t.id, { name: e.target.value }, 'Rename'))} data-testid="flat-thing-name" data-keep="" placeholder={t.kind === 'road' || t.kind === 'river' ? 'shown along it' : ''} /></label>
      {layers.length > 1 && <label>Layer<select value={t.layer} onChange={(e) => s.execute((w) => updateThing(w, t.id, { layer: e.target.value }, 'Move to another layer'))}>{layers.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>}
      {t.kind === 'road' && <>
        <label>Kind<select value={roadClass(t.props.cls).id} onChange={(e) => up({ cls: e.target.value, width: undefined }, 'Change the road')} data-testid="flat-road-class">{kindOptions(s.world!, 'road', t.props.cls)}</select></label>
        <label>Width ({fu.short})<LenField min={0.5} step={0.5} def={roadClass(t.props.cls).width} value={Number(t.props.width ?? roadClass(t.props.cls).width)} onCommit={(n) => up({ width: num(String(n), 0.5, 500, 8) }, 'Change the width')} testId="flat-road-width" /></label>
        {overWater(roadClass(t.props.cls)) !== 'none' && <label className="check"><input type="checkbox" checked={t.props.bridges !== false} onChange={(e) => up({ bridges: e.target.checked }, 'Bridges')} /> {overWater(roadClass(t.props.cls)) === 'tunnel' ? 'Tunnels under water' : 'Bridges over water'}</label>}
        <label className="check"><input type="checkbox" checked={!!t.props.straight} onChange={(e) => up({ straight: e.target.checked }, 'Straight')} /> Straight</label>
        <label className="check"><input type="checkbox" checked={t.props.label !== false} onChange={(e) => up({ label: e.target.checked }, 'Name along it')} /> Its name along it</label>
      </>}
      {t.kind === 'river' && <div className="two">
        <label>At its source ({fu.short})<LenField min={0.5} def={2} value={Number(t.props.source ?? 2)} onCommit={(n) => up({ source: num(String(n), 0.5, 20000, 2) }, 'Change the river')} /></label>
        <label>At its mouth ({fu.short})<LenField min={0.5} def={12} value={Number(t.props.mouth ?? 12)} onCommit={(n) => up({ mouth: num(String(n), 0.5, 20000, 12) }, 'Change the river')} testId="flat-river-mouth" /></label>
      </div>}
      {(t.kind === 'river' || t.kind === 'lake') && t.props.locked !== true && <CarryOn t={t} />}
      {t.kind === 'area' && <>
        <label>Kind<select value={coverOf(t.props.cover).id} onChange={(e) => up({ cover: e.target.value }, 'Change the land')} data-testid="flat-area-cover">{kindOptions(s.world!, 'area', t.props.cover)}</select></label>
        <label>Spacing ({fu.short}){'\u00a0'}<Help text="How far apart its trees or pattern marks are." /><LenField min={1} def={coverOf(t.props.cover).spacing} value={Number(t.props.spacing ?? coverOf(t.props.cover).spacing)} onCommit={(n) => up({ spacing: num(String(n), 1, 10000, 10) }, 'Change the spacing')} /></label>
        {/* (D549, properties-114) "Seed" in plain words, with a Shuffle beside the number. */}
        <label title="Which of the many ways the trees or the pattern are laid out">Arrangement<span className="row-inline"><NumberField min={1} def={1} value={Number(t.props.seed ?? 1)} onCommit={(n) => up({ seed: Math.max(1, Math.round(n || 1)) }, 'Change the arrangement')} /><button type="button" className="small" onClick={() => up({ seed: Number(t.props.seed ?? 1) + 1 }, 'Shuffle the arrangement')} title="Another arrangement" data-testid="flat-shuffle">Shuffle</button></span></label>
      </>}
      {t.kind === 'building' && <>
        <label>Kind<select value={buildingClass(t.props.cls).id} onChange={(e) => up({ cls: e.target.value }, 'Change the building')}>{kindOptions(s.world!, 'building', t.props.cls)}</select></label>
        <label>Colour<input type="color" value={String(t.props.colour ?? buildingClass(t.props.cls).colour ?? '#8f7b69')} onChange={(e) => up({ colour: e.target.value }, 'Change the colour')} /></label>
      </>}
      {t.kind === 'symbol' && <>
        <label>Symbol</label><SymbolPicker value={String(t.props.sym ?? 'marker')} onChange={(sym) => up({ sym }, 'Change the symbol')} />
        <label title="Symbol: readable at any zoom. Crown or post: true size, hidden from far out.">Drawn as<select value={t.props.plan === 'crown' || t.props.plan === 'post' ? String(t.props.plan) : ''} onChange={(e) => up({ plan: e.target.value || undefined }, 'Change how it is drawn')} data-testid="flat-symbol-plan"><option value="">Its symbol</option><option value="crown">A tree's crown, true to size</option><option value="post">A post, true to size</option></select></label>
        <label>Size on the ground ({fu.short})<LenField min={0.1} def={30} value={Number(t.props.size ?? 30)} onCommit={(n) => up({ size: num(String(n), 0.1, 1e6, 30) }, 'Change the size')} testId="flat-symbol-size" /></label>
        <label>Turned (°)<NumberField def={0} value={Number(t.props.rot ?? 0)} onCommit={(n) => up({ rot: num(String(n), -360, 360, 0) }, 'Turn the symbol')} /></label>
        <label>Colour<input type="color" value={String(t.props.colour ?? '#2b2620')} onChange={(e) => up({ colour: e.target.value }, 'Change the colour')} /></label>
        <OwnPicture value={t.props.file ? String(t.props.file) : ''} onChange={(file) => up({ file: file || undefined }, file ? 'Give the symbol a picture of your own' : 'Back to the drawn symbol')} />
      </>}
      {t.kind === 'name' && <>
        <label>Kind<select value={nameKind(t.props.nk).id} onChange={(e) => up({ nk: e.target.value }, 'Change the name')}>{kindOptions(s.world!, 'name', t.props.nk)}</select></label>
        <label>Size on the ground ({fu.short})<LenField min={0.5} def={nameKind(t.props.nk).size} value={Number(t.props.size ?? nameKind(t.props.nk).size)} onCommit={(n) => up({ size: num(String(n), 0.5, 1e6, 30) }, 'Change the size')} testId="flat-name-size" /></label>
        <label>Turned (°)<NumberField def={0} value={Number(t.props.rot ?? 0)} onCommit={(n) => up({ rot: num(String(n), -360, 360, 0) }, 'Turn the name')} /></label>
        <label className="check"><input type="checkbox" checked={!!t.props.fixed} onChange={(e) => up({ fixed: e.target.checked }, e.target.checked ? 'Keep it where it is' : 'Let it move out of the way')} /> Stays where put</label>
      </>}
      {t.kind === 'picture' && <>
        {t.props.file ? <Thumb file={String(t.props.file)} big /> : null}
        {/* (D640) The picture opened in a program of one's own; saved there, the map takes it in. */}
        {t.props.file && EDITABLE.test(String(t.props.file)) ? <button className="small" onClick={() => openEditIn(t.id)} title="Open it in Photoshop, Krita, GIMP or another program; save it there and the map takes it in" data-testid="flat-picture-edit-in">Edit in…</button> : null}
        {/* (D646) Kept in the library: placed again from there, and carried in packs. */}
        {t.props.file ? <button className="small" onClick={() => void keepPicture(t)} title="Into your library: placed again from there, in any map, and carried in packs" data-testid="flat-picture-keep">Keep in the library…</button> : null}
        {!t.props.pin && <>
          {t.props.on !== 'screen' ? <div className="two">
            <label>Width ({fu.short})<LenField min={0.1} value={Math.round(Number(t.props.w ?? 100) * 10) / 10} onCommit={(n) => { const w = num(String(n), 0.1, 1e7, 100), k = w / Number(t.props.w ?? 100); up({ w, h: Number(t.props.h ?? 100) * k }, 'Resize the picture'); }} testId="flat-picture-width" /></label>
            <label>Turned (°)<NumberField def={0} value={Number(t.props.rot ?? 0)} onCommit={(n) => up({ rot: num(String(n), -360, 360, 0) }, 'Turn the picture')} /></label>
          </div> : <label>Width (share of the frame)<NumberField min={0.02} max={1} step={0.01} value={Number(t.props.w ?? 0.25)} onCommit={(n) => up({ w: num(String(n), 0.02, 1, 0.25) }, 'Resize the picture')} /></label>}
          <label>Opacity<input type="range" min={0} max={1} step={0.05} value={Number(t.props.opacity ?? 1)} onChange={(e) => up({ opacity: Number(e.target.value) }, 'Change the opacity')} data-testid="flat-picture-opacity" /></label>
          {t.props.on !== 'screen' && <>
            <button className="small" onClick={() => s.set({ flatLineup: s.flatLineup?.id === t.id ? null : { id: t.id, pts: [] } })} data-testid="flat-picture-lineup" title="Move, scale and turn it so that two of its points fall where they belong">{s.flatLineup?.id === t.id ? 'Stop lining up' : 'Line up by two points'}</button>
            {s.flatLineup?.id === t.id && <div className="muted small-hint" data-testid="flat-lineup-hint">{['Click a point on the picture (a crossroads, a church)…', '…then where it belongs on the map.', 'Now a second point on the picture, far from the first…', '…and where that belongs.'][Math.min(3, s.flatLineup.pts.length / 2)]} Esc gives up.</div>}
          </>}
        </>}
        {t.props.pin ? <label>Note<textarea value={String(t.props.note ?? '')} onChange={(e) => up({ note: e.target.value }, 'Change the note')} data-keep="" /></label> : null}
      </>}
      <ThingStanding thing={t} level={false} />
      {/* (flatcity-72) The rarer actions behind a ☰: its close-up made real, saved as a kind, its level. */}
      <CornerMenu testId="flat-thing-more" title="More: make its close-up real, save as a kind, its level">
        <MakeReal things={[t]} />
        <SaveAsKind thing={t} />
        <ThingLevel thing={t} />
      </CornerMenu>
      {/* (properties-115) Its actions in one group, small buttons in a row, as other Properties panels have. */}
      <PropGroup id="flat:actions" title="Arrange">
      <div className="buttons flat-thing-actions">
      {/* (flatcity-44) Repeat this…: the Repeat tool, with this thing as what is repeated. */}
      {!(t.kind === 'picture' && t.props.on === 'screen') && <button className="small" onClick={() => { enterRepeat(); store.set({ tool: 'build', flatTool: { ...store.flatTool, step: 'repeat' }, flatDraft: [], selection: null }); }} title="Place it again and again: along a line, in an area, round a ring (Copies, with this ready)" data-testid="flat-thing-repeat">Repeat this…</button>}
      {/* (flatcity-41, D584) The side view along a street or river, or across a building. */}
      {(t.kind === 'road' || t.kind === 'river' || t.kind === 'building') && <button className="small" onClick={() => sideAlong(t)} title={t.kind === 'building' ? 'Its buildings seen from the side, along a line across it' : 'Its buildings seen from the side, along it from end to end'} data-testid="flat-thing-side">Side view {t.kind === 'building' ? 'across it' : 'along it'}</button>}
      {/* (flatcity-28) A copy of one thing, beside it and chosen (Ctrl+C, Ctrl+V do the same). */}
      <button className="small" onClick={() => pasteCopied([t.id])} title="A copy beside it, chosen: drag it where it belongs (Ctrl+C, then Ctrl+V)" data-testid="flat-thing-copy">Copy</button>
      {!(t.kind === 'picture' && t.props.on === 'screen') && <button className="small" onClick={() => void saveAsStamp([t.id], t.name)} title="Place it again with Copies, anywhere, turned, at any size." data-testid="flat-thing-stamp">Save as a stamp…</button>}
      </div>
      {t.kind !== 'name' && t.kind !== 'symbol' && !(t.kind === 'picture' && t.props.on === 'screen') && t.geom.length >= 4 && <TurnSize ids={[t.id]} free={!locked} onDone={(now) => { if (now[0]) s.set({ selection: { kind: 'flat', id: now[0] } }); }} />}
      <label className="check" title="Can't be moved, reshaped or deleted, by hand or by any tool."><input type="checkbox" checked={locked} onChange={(e) => up({ locked: e.target.checked ? true : undefined }, e.target.checked ? 'Lock' : 'Unlock')} data-testid="flat-thing-locked" /> Locked</label>
      <div className="buttons"><button className="small danger" disabled={locked} onClick={() => { deleteFlat([t.id]); s.set({ selection: null }); }} data-testid="flat-thing-delete">Delete</button></div>
      </PropGroup>
      <div className="muted small-hint">{locked ? null : <>Drag to move; drag its points to reshape.{'\u00a0'}<Help text="Drag to move; drag points to reshape; Alt+click removes a point; Delete removes it." /></>}</div>
    </div>
  );
}

/**
 * (looks-52) A flat or city map's thing chosen on the Looks page: what sets its look (its kind, its width, its colour),
 * the same settings as in Properties; colours a kind takes from the map's look are one click away.
 */
export function FlatThingLooks({ id }: { id: string }) {
  const s = useStore();
  const here = useFlat();
  const t = thingById(s.world!, id);
  if (!here || !t) return <div className="muted pad">That is no longer on the map.</div>;
  const up = (patch: Record<string, unknown>, label: string) => s.execute((w) => updateThing(w, t.id, { props: patch }, label));
  const fu = fieldUnit(here.f.unit);
  return (
    <div className="flat-thing flat-thing-looks" data-testid="flat-thing-looks">
      <h3>{t.name || t.kind}</h3>
      {t.kind === 'road' && <>
        <label>Kind<select value={roadClass(t.props.cls).id} onChange={(e) => up({ cls: e.target.value, width: undefined }, 'Change the road')}>{kindOptions(s.world!, 'road', t.props.cls)}</select></label>
        <label>Width ({fu.short})<LenField min={0.5} step={0.5} def={roadClass(t.props.cls).width} value={Number(t.props.width ?? roadClass(t.props.cls).width)} onCommit={(n) => up({ width: num(String(n), 0.5, 500, 8) }, 'Change the width')} testId="flat-looks-road-width" /></label>
      </>}
      {t.kind === 'river' && <div className="two">
        <label>At its source ({fu.short})<LenField min={0.5} def={2} value={Number(t.props.source ?? 2)} onCommit={(n) => up({ source: num(String(n), 0.5, 20000, 2) }, 'Change the river')} /></label>
        <label>At its mouth ({fu.short})<LenField min={0.5} def={12} value={Number(t.props.mouth ?? 12)} onCommit={(n) => up({ mouth: num(String(n), 0.5, 20000, 12) }, 'Change the river')} /></label>
      </div>}
      {t.kind === 'area' && <label>Kind<select value={coverOf(t.props.cover).id} onChange={(e) => up({ cover: e.target.value }, 'Change the land')}>{kindOptions(s.world!, 'area', t.props.cover)}</select></label>}
      {t.kind === 'building' && <>
        <label>Kind<select value={buildingClass(t.props.cls).id} onChange={(e) => up({ cls: e.target.value }, 'Change the building')}>{kindOptions(s.world!, 'building', t.props.cls)}</select></label>
        <label>Colour<input type="color" value={String(t.props.colour ?? buildingClass(t.props.cls).colour ?? '#8f7b69')} onChange={(e) => up({ colour: e.target.value }, 'Change the colour')} data-testid="flat-looks-building-colour" /></label>
      </>}
      {t.kind === 'symbol' && <label>Colour<input type="color" value={String(t.props.colour ?? '#2b2620')} onChange={(e) => up({ colour: e.target.value }, 'Change the colour')} /></label>}
      <p className="muted small-hint">{t.kind === 'building' || t.kind === 'symbol' ? 'Its kind\'s other colours' : 'Its colours'} come from the map's look.</p>
      <button className="small" onClick={() => s.set({ dialog: 'flat-look' })} data-testid="flat-looks-map-look">The map's look…</button>
    </div>
  );
}

/** (D8075) Only where a river ends on the land, or an old edge of the map cut a lake: one click, and it goes on. */
function CarryOn({ t }: { t: Thing }) {
  const s = useStore();
  if (!openEnd(s.world!, s.spaceId, t)) return null;
  return <button className="small" onClick={() => carryWaterOn(t.id)} title={t.kind === 'river' ? 'It ends on the land. Let it run on downhill to the sea, a lake, a river or the map\'s edge' : 'An old edge of the map cut it. Give it an end in the land beyond'} data-testid="flat-carry-on">Carry it on</button>;
}

/** (D646) A picture kept in the library under a name (its size on the ground with it). */
async function keepPicture(t: { name: string; props: Record<string, unknown> }): Promise<void> {
  const name = await store.askText('Keep in the library', 'Name of the picture', t.name || 'Picture', 'Keep');
  if (!name?.trim()) return;
  const ground = t.props.on !== 'screen' && !t.props.pin;
  const id = store.execute((w) => savePicture(w, name, String(t.props.file), ground ? Number(t.props.w) || 0 : 0, ground ? Number(t.props.h) || 0 : 0));
  if (id) store.result(`Kept “${name.trim()}” in your library.`);
}

function OwnPicture({ value, onChange }: { value: string; onChange: (file: string) => void }) {
  const s = useStore();
  const upload = async (file: File | undefined) => { if (!file || !s.projectId) return; try { onChange((await Api.uploadAsset(s.projectId, file)).file); } catch (e) { s.toast((e as Error).message, 'error'); } };
  return <div className="own-picture">
    <label className="file-button small">{value ? 'Another picture…' : 'A picture of my own…'}<input type="file" accept="image/*" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} /></label>
    {value && <button className="small link" onClick={() => onChange('')}>Use the drawn symbol</button>}
  </div>;
}

// ------------------------------------------------------------------------------------------------ a new flat map

/** The gallery's settings of a new flat map: width and height in a unit, and whether it has ground. */
export function NewFlatForm({ value, onChange }: { value: { width: string; height: string; unit: string; ownName: string; ownMetres: string; ground: boolean }; onChange: (v: { width: string; height: string; unit: string; ownName: string; ownMetres: string; ground: boolean }) => void }) {
  const u = value.unit === 'own' ? null : UNITS.find((x) => x.id === value.unit) ?? UNITS[0];
  const short = u ? (u.id === 'm' ? 'km' : u.id === 'ft' ? 'mi' : u.short) : value.ownName || 'units';
  return (
    <div className="new-flat" data-testid="new-flat">
      {/* (start-72) The unit a small choice beside the width and height, not a row of its own. */}
      <div className="flat-size-row">
        <label>Width<input type="number" min={0.001} value={value.width} onChange={(e) => onChange({ ...value, width: e.target.value })} data-testid="new-map-width" /></label>
        <span className="flat-size-x">×</span>
        <label>Height<input type="number" min={0.001} value={value.height} onChange={(e) => onChange({ ...value, height: e.target.value })} data-testid="new-map-height" /></label>
        <label title={u ? `Measured in ${u.name.toLowerCase()}` : 'A unit of your own'}>Unit<select value={value.unit} onChange={(e) => onChange({ ...value, unit: e.target.value })} data-testid="new-map-unit">
          {UNITS.map((x) => <option key={x.id} value={x.id}>{x.id === 'm' ? 'km' : x.id === 'ft' ? 'mi (feet)' : x.short}</option>)}<option value="own">{value.unit === 'own' ? short : 'Own…'}</option>
        </select></label>
      </div>
      {value.unit === 'own' && <div className="two">
        <label>Its name<input value={value.ownName} placeholder="e.g. league" onChange={(e) => onChange({ ...value, ownName: e.target.value })} data-testid="new-map-own-name" /></label>
        <label>Metres in one<input type="number" min={0.001} value={value.ownMetres} placeholder="e.g. 4800" onChange={(e) => onChange({ ...value, ownMetres: e.target.value })} data-testid="new-map-own-metres" /></label>
      </div>}
      <label className="check"><input type="checkbox" checked={value.ground} onChange={(e) => onChange({ ...value, ground: e.target.checked })} data-testid="new-map-ground" /> Ground of its own{'\u00a0'}<Help text="Heights, contours and hill shading. Can be added later in the Ground tool." /></label>
      <p className="muted"><Help said label="About this map" text="Drawn like a topographic map; exports in layers to Photoshop, Illustrator, Inkscape, After Effects." /></p>
    </div>
  );
}
/**
 * (D8069) The sizes a flat map may begin at: one kind of map, seen from nearer or from farther. Any other size is typed,
 * and a map is made larger or smaller at any time (Properties › This map › Change the size).
 */
const FLAT_SIZES: Array<{ id: string; name: string; hint: string; km: [number, number] }> = [
  { id: 'village', name: 'Village', hint: 'A village, or one quarter of a city', km: [2, 1.4] },
  { id: 'town', name: 'Town', hint: 'A town and the land round it', km: [6, 4] },
  { id: 'city', name: 'City', hint: 'A city and its outskirts', km: [20, 14] },
  { id: 'region', name: 'Region', hint: 'A province or a country, with its towns', km: [500, 350] },
];
/** The sizes beside the gallery's Flat map card: a click takes that size (`value`: the form's, null while another map is chosen). */
export function NewFlatSizes({ value, onPick }: { value: { width: string; height: string; unit: string } | null; onPick: (v: { width: string; height: string; unit: string }) => void }) {
  return <div className="flat-sizes" role="radiogroup" aria-label="The size of a flat map to begin with">
    {FLAT_SIZES.map((z) => {
      const on = !!value && value.unit === 'm' && Number(value.width) === z.km[0] && Number(value.height) === z.km[1];
      return <label key={z.id} className={on ? 'on' : ''} title={`${z.hint}. Any other size can be typed, and a map made larger or smaller later`}>
        <input type="radio" name="flat-size" checked={on} onChange={() => onPick({ width: String(z.km[0]), height: String(z.km[1]), unit: 'm' })} data-testid={`new-map-${z.id}`} />
        <b>{z.name}</b><span className="muted">{z.km[0]} × {z.km[1]} km</span>
      </label>;
    })}
  </div>;
}
/** The size in metres and the unit of a new flat map from the gallery's form (null: not a size). */
export function newFlatSize(v: { width: string; height: string; unit: string; ownName: string; ownMetres: string }): { width: number; height: number; unit: FlatUnit } | null {
  const unit = v.unit === 'own' ? (v.ownName.trim() && Number(v.ownMetres) > 0 ? unitOf({ id: 'own', name: v.ownName, short: v.ownName, metres: Number(v.ownMetres) }) : null) : UNITS.find((x) => x.id === v.unit) ?? UNITS[0];
  if (!unit) return null;
  // (Kilometres for metres, miles for feet: the sizes of a map.)
  const per = unit.id === 'm' ? 1000 : unit.id === 'ft' ? 1609.344 : unit.metres;
  const w = Number(v.width) * per, h = Number(v.height) * per;
  return w > 0 && h > 0 ? { width: w, height: h, unit } : null;
}
void groundCellFor; void removeThings;
