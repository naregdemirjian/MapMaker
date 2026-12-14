// Re-centring and turning a star map (DECISIONS D481): any star at the middle, and the map's plane laid
// as it started (the flat of the galaxy), through stars the user picks, or turned and tipped freely.
// The dialog shows the result from above and edge-on before anything changes.
import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store.ts';
import { starMapSettings, STAR_MAP_MAX_RADIUS_LY } from '../../world-model/star-map.ts';
import {
  GALACTIC_AXES, IDENTITY, MAX_TILT_DEG, freeTurn, furthestFromPlane, isGalacticOrientation, layFlat, mul, planeNormalThrough, reframeTiltDeg,
  reframeTurnDeg, transpose, type Mat3, type Reframe, type Vec3,
} from '../../world-model/star-frame.ts';
import { centreName, type Star, type StarSeed } from '../../world-model/stars.ts';
import { FieldPreview } from './FieldPreview.tsx';
import * as cmd from '../../domain/commands.ts';

type CentreChoice = 'keep' | 'star';
type FacingChoice = 'keep' | 'galaxy' | 'plane' | 'free';

const NAMES_LISTED = 400;

/** The stars a centre can be picked from by name: capitals and major stars first, then the brightest. */
function centreNames(stars: Star[]): string[] {
  return [...stars].filter((x) => !x.numbered).sort((a, b) => b.rank - a.rank || a.absMag - b.absMag).slice(0, NAMES_LISTED).map((x) => x.name);
}

const numberOr = (text: string, fallback = 0): number => { const n = Number(text); return text.trim() && Number.isFinite(n) ? n : fallback; };

export function ReframeDialog() {
  const s = useStore();
  const world = s.world!;
  const space = world.get('map_space', s.spaceId);
  const cfg = starMapSettings(space);
  const scene = s.scene;
  const picked = useMemo(() => s.starIds.map((id) => scene.byId.get(id)).filter((x): x is Star => !!x), [s.starIds, scene]);
  const [centre, setCentre] = useState<CentreChoice>(picked.length === 1 ? 'star' : 'keep');
  const [starName, setStarName] = useState(picked.length === 1 ? picked[0].name : '');
  const [facing, setFacing] = useState<FacingChoice>(picked.length >= 3 ? 'plane' : 'keep');
  const [turn, setTurn] = useState('0');
  const [tipUp, setTipUp] = useState('0');
  const [tipRight, setTipRight] = useState('0');
  const [beyond, setBeyond] = useState<'grow' | 'trim'>('grow');
  const close = () => s.set({ dialog: null });
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  });
  const names = useMemo(() => centreNames(scene.stars), [scene]);
  const centreStar = useMemo(() => {
    if (centre !== 'star') return null;
    const t = starName.trim().toLowerCase();
    return scene.stars.find((x) => x.name.toLowerCase() === t) ?? scene.stars.find((x) => x.designation.toLowerCase() === t && t !== '') ?? null;
  }, [centre, starName, scene]);

  // The change asked for, worked out in the map's present light-years.
  const plan = useMemo((): { rf: Reframe | null; problem: string; note: string } => {
    if (!cfg) return { rf: null, problem: '', note: '' };
    if (centre === 'star' && !centreStar) return { rf: null, problem: starName.trim() ? `No star on this map is called “${starName.trim()}”.` : 'Type the name of the star to put at the centre, or pick it from the list.', note: '' };
    const c: Vec3 = centreStar ? [centreStar.x, centreStar.y, centreStar.height] : [0, 0, 0];
    let rotation: Mat3 = IDENTITY, note = '';
    if (facing === 'galaxy') rotation = mul(GALACTIC_AXES, transpose(cfg.frame.axes));
    if (facing === 'plane') {
      const points = picked.filter((x) => x.id !== centreStar?.id).map((x): Vec3 => [x.x - c[0], x.y - c[1], x.height - c[2]]);
      const normal = planeNormalThrough(points);
      if (!normal) return { rf: null, problem: picked.length < 2 ? 'Select at least two stars on the map first (Shift+drag, or Ctrl+click), then open this again; the plane is laid through them and the centre.' : 'The selected stars lie along one line through the centre, so they do not settle a plane. Select stars that spread out more.', note: '' };
      rotation = layFlat(normal);
      note = `The ${points.length.toLocaleString()} selected ${points.length === 1 ? 'star lies' : 'stars lie'} within ${furthestFromPlane(points, normal).toFixed(1)} light-years of the new plane.`;
    }
    if (facing === 'free') rotation = freeTurn(numberOr(turn), numberOr(tipUp), numberOr(tipRight));
    const rf: Reframe = { centre: c, rotation };
    if (reframeTiltDeg(rf) > MAX_TILT_DEG + 1e-6) return { rf: null, problem: `That tilts the map's plane by ${reframeTiltDeg(rf).toFixed(0)}°; ${MAX_TILT_DEG}° is the most, or what is drawn on the map would be squashed flat.`, note };
    return { rf, problem: '', note };
  }, [cfg, centre, centreStar, starName, facing, picked, turn, tipUp, tipRight]);

  const preview = useMemo(() => (plan.rf ? cmd.reframePreview(world, s.spaceId, plan.rf) : null), [plan.rf, world, s.spaceId]);
  const radius = cfg?.radiusLy ?? 0;
  const outside = preview ? preview.stars.filter((x) => Math.hypot(x.x, x.y) > radius + 1e-6).length : 0;
  const growTo = preview ? Math.ceil(Math.max(preview.reach, preview.flatReach) - 1e-6) : radius;
  const canGrow = growTo <= STAR_MAP_MAX_RADIUS_LY;
  const mode = outside && !canGrow ? 'trim' : beyond;
  const newRadius = mode === 'grow' ? Math.max(radius, growTo) : Math.max(radius, Math.ceil((preview?.flatReach ?? 0) - 1e-6));
  const nothing = !!plan.rf && centre === 'keep' && facing === 'keep';
  const seeds: StarSeed[] = useMemoSeeds(preview, scene, mode === 'trim' ? radius : Infinity);
  if (!cfg || !space) return null;
  const turnDeg = plan.rf ? reframeTurnDeg(plan.rf) : 0, tiltDeg = plan.rf ? reframeTiltDeg(plan.rf) : 0;
  const what = plan.rf && !nothing ? [
    centreStar ? `centred on ${centreStar.name}` : '',
    Math.abs(turnDeg) > 0.05 ? `turned ${Math.abs(turnDeg).toFixed(0)}° ${turnDeg > 0 ? 'anticlockwise' : 'clockwise'}` : '',
    tiltDeg > 0.05 ? `tilted ${tiltDeg.toFixed(0)}°` : '',
  ].filter((t) => t) : [];
  const whatText = what.length > 1 ? `${what.slice(0, -1).join(', ')} and ${what[what.length - 1]}` : what[0] ?? 'left as it is';

  const apply = () => {
    if (!plan.rf) return;
    const label = centreStar && facing === 'keep' ? `Put ${centreStar.name} at the centre of "${space.name}"` : centreStar ? `Re-centre and turn "${space.name}"` : `Turn "${space.name}"`;
    const tilt = s.camera.tilt;
    const out = s.execute((w) => cmd.reframeStarMap(w, s.spaceId, plan.rf!, { beyond: mode, label }));
    if (!out) return;
    s.goHome();
    if (tilt) s.setCamera({ ...s.camera, tilt });
    close();
    s.toast(out.removed ? `${out.removed.toLocaleString()} ${out.removed === 1 ? 'star' : 'stars'} beyond the edge ${out.removed === 1 ? 'was' : 'were'} deleted. Undo brings ${out.removed === 1 ? 'it' : 'them'} back.` : out.radiusLy !== radius ? `The map now reaches ${out.radiusLy} light-years.` : 'Done. Undo puts the map back as it was.');
  };

  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal wider" role="dialog" aria-label="Centre and direction" data-testid="reframe-dialog">
        <div className="modal-head"><h2>Centre and direction</h2><button className="close" onClick={close} aria-label="Close">×</button></div>
        <p className="muted">Put another star at the middle of “{space.name}”, or turn and tilt its plane. Stars keep their true distances from each other; routes, places, regions, borders, areas drawn by hand, war fronts and the cameras of shots move with them. Undo puts everything back.</p>
        <div className="generator">
          <div className="generator-form">
            <h4>Centre</h4>
            <label className="check"><input type="radio" name="reframe-centre" checked={centre === 'keep'} onChange={() => setCentre('keep')} data-testid="reframe-centre-keep" /> Keep it at {scene.centre ? centreName(scene) : 'the present centre'}</label>
            <label className="check"><input type="radio" name="reframe-centre" checked={centre === 'star'} onChange={() => setCentre('star')} data-testid="reframe-centre-star" /> Put this star at the centre:</label>
            {centre === 'star' && <input list="reframe-names" value={starName} onChange={(e) => setStarName(e.target.value)} placeholder="The name of a star on this map" autoFocus data-testid="reframe-star" />}
            <datalist id="reframe-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
            <h4>Direction</h4>
            <label className="check"><input type="radio" name="reframe-facing" checked={facing === 'keep'} onChange={() => setFacing('keep')} data-testid="reframe-keep" /> Keep the way it faces{isGalacticOrientation(cfg.frame) ? '' : ' (turned as it is now)'}</label>
            <label className="check" title="The way a new map starts: flat along the galaxy, with the galactic centre at the top"><input type="radio" name="reframe-facing" checked={facing === 'galaxy'} onChange={() => setFacing('galaxy')} data-testid="reframe-galaxy" /> Flat along the galaxy, its centre at the top{isGalacticOrientation(cfg.frame) ? ' (as now)' : ''}</label>
            <label className="check" title="A plane through the centre that runs as close as it can to the stars selected on the map"><input type="radio" name="reframe-facing" checked={facing === 'plane'} onChange={() => setFacing('plane')} data-testid="reframe-plane" /> Flat through the {picked.length > 1 ? `${picked.length.toLocaleString()} selected stars` : 'stars you select'}</label>
            <label className="check"><input type="radio" name="reframe-facing" checked={facing === 'free'} onChange={() => setFacing('free')} data-testid="reframe-free" /> Turn and tip it freely</label>
            {facing === 'free' && (
              <div className="three">
                <label title="Turn the map in its plane, anticlockwise as you see it">Turn (°)<input type="number" step={5} value={turn} onChange={(e) => setTurn(e.target.value)} data-testid="reframe-turn" /></label>
                <label title="Tip the top of the map towards you (negative: away)">Tip the top (°)<input type="number" step={5} min={-MAX_TILT_DEG} max={MAX_TILT_DEG} value={tipUp} onChange={(e) => setTipUp(e.target.value)} data-testid="reframe-tip-up" /></label>
                <label title="Tip the right side of the map towards you (negative: away)">Tip the right side (°)<input type="number" step={5} min={-MAX_TILT_DEG} max={MAX_TILT_DEG} value={tipRight} onChange={(e) => setTipRight(e.target.value)} data-testid="reframe-tip-right" /></label>
              </div>
            )}
            {plan.problem ? <p className="error" data-testid="reframe-summary">{plan.problem}</p> : (
              <p className="muted" data-testid="reframe-summary">
                {nothing ? 'Nothing to change yet: choose a new centre or a new direction.' : `The map will be ${whatText}.`}
                {plan.note ? ` ${plan.note}` : ''}
                {preview && !nothing ? ` The furthest star will be ${preview.reach.toFixed(1)} light-years from the centre; the map reaches ${radius}.` : ''}
              </p>
            )}
            {!plan.problem && !nothing && outside > 0 && <>
              <label className="check"><input type="radio" name="reframe-beyond" checked={mode === 'grow'} disabled={!canGrow} onChange={() => setBeyond('grow')} data-testid="reframe-grow" />
                {canGrow ? ` Make the map reach ${growTo} light-years, so every star stays` : ` The furthest star would be ${growTo} light-years out; a map reaches ${STAR_MAP_MAX_RADIUS_LY} at most`}</label>
              <label className="check"><input type="radio" name="reframe-beyond" checked={mode === 'trim'} onChange={() => setBeyond('trim')} data-testid="reframe-trim" /> Delete the {outside === 1 ? 'star' : `${outside.toLocaleString()} stars`} that would lie beyond the edge</label>
            </>}
          </div>
          <div className="generator-preview">
            <div className="muted small-note">From above</div>
            <FieldPreview seeds={seeds} radiusLy={newRadius} testId="reframe-top" />
            <div className="muted small-note">Edge-on, heights true to scale</div>
            <FieldPreview seeds={seeds} radiusLy={newRadius} side height={110} testId="reframe-side" />
          </div>
        </div>
        <div className="modal-actions">
          <button onClick={close}>Cancel</button>
          <button className="primary" disabled={!plan.rf || nothing} onClick={apply} data-testid="reframe-apply">{centreStar && facing === 'keep' ? `Put ${centreStar.name} at the centre` : 'Change the map'}</button>
        </div>
      </div>
    </div>
  );
}

/** The preview's stars as seeds for the pictures (with their colours and brightness), leaving out any beyond `limit`. */
function useMemoSeeds(preview: ReturnType<typeof cmd.reframePreview> | null, scene: { byId: Map<string, Star> }, limit: number): StarSeed[] {
  return useMemo(() => {
    if (!preview) return [];
    const out: StarSeed[] = [];
    for (const p of preview.stars) {
      if (Math.hypot(p.x, p.y) > limit + 1e-6) continue;
      const st = scene.byId.get(p.id);
      out.push({ x: p.x, y: p.y, z: p.z, cls: st?.cls, abs_mag: st?.absMag, rank: st?.rank });
    }
    return out;
  }, [preview, scene, limit]);
}
