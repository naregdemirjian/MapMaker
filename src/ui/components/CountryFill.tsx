// How a country's territory is filled: its colour, a picture (a flag or your own), or a video.
import { RangeReset } from '../shell/Reset.tsx';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useStore, store } from '../store.ts';
import { Api } from '../api.ts';
import { IconPicture } from './CharacterIcons.tsx';
import { iconById } from '../../render-engine/icons.ts';
import * as cmd from '../../domain/commands.ts';
import { assetUrl } from '../../render-engine/assets.ts';
import { editLook, type LookChange } from '../look-edit.ts';
import { Row, Check, Num, ReadyRow } from './LookFields.tsx';
import { useEscapeCloses } from '../shell/DialogFrame.tsx';
import { Icon } from './Icon.tsx';

interface Flag { code: string; name: string }
let flagList: Promise<Flag[]> | null = null;
const loadFlags = () => (flagList ??= fetch('data/flags/index.json').then((r) => r.json() as Promise<Flag[]>));

/** A small sample of a country's fill, for lists. */
/** The distance slider (0 to 100) runs from 10 km to 20,000 km, evenly by orders of size. */
const kmToSlider = (km: number) => Math.round((Math.log10(Math.max(10, Math.min(20000, km))) - 1) / (Math.log10(20000) - 1) * 100);
const sliderToKm = (v: number) => { const km = 10 ** (1 + (v / 100) * (Math.log10(20000) - 1)); const step = km < 100 ? 5 : km < 1000 ? 25 : 250; return Math.round(km / step) * step; };

export function FillSwatch({ entity }: { entity: { color: string; style?: string } }) {
  const { fill, icon, side } = cmd.entityStyle(entity);
  // A character with an icon: the icon (D85), in the colour of the country it belongs to if it is a unit (D90).
  const def = iconById(icon?.set);
  const color = (side && store.world?.get('entity', side)?.color) || entity.color;
  if (def) return <span className="swatch-icon"><IconPicture icon={def} color={color} look={icon?.look} size={16} /></span>;
  if (side) return <span className="swatch round" style={{ background: color }} />;
  if (icon?.asset) return <span className="swatch picture" style={{ backgroundImage: `url("${assetUrl(icon.asset)}")` }} />;
  if (fill?.off) return <span className="swatch" style={{ background: entity.color }} />;
  if (fill?.kind === 'image' && fill.asset) return <span className="swatch picture" style={{ backgroundImage: `url("${assetUrl(fill.asset)}")` }} />;
  if (fill?.kind === 'video') return <span className="swatch video" style={{ background: entity.color }} title="Video"><Icon name="play" size={12} /></span>;
  return <span className="swatch" style={{ background: entity.color }} />;
}

function FlagPicker({ onPick, onClose, current }: { onPick: (code: string) => void; onClose: () => void; current?: string }) {
  const [flags, setFlags] = useState<Flag[] | null>(null);
  const [q, setQ] = useState('');
  useEffect(() => { loadFlags().then(setFlags, () => setFlags([])); }, []);
  const shown = (flags ?? []).filter((f) => !q.trim() || f.name.toLowerCase().includes(q.trim().toLowerCase()) || f.code === q.trim().toLowerCase());
  useEscapeCloses(onClose);
  return (
    // (D533, looks-103) Beside the map, which is not dimmed: a flag clicked shows on the country at once; Done closes.
    <div className="modal-back see-through at-left">
      <div className="modal flag-picker-side" role="dialog" aria-label="Choose a flag" data-testid="flag-picker">
        <div className="modal-head"><h2>Flags of today's nations</h2><button className="close icon-only" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
        <input autoFocus placeholder="Search, e.g. Japan" value={q} onChange={(e) => setQ(e.target.value)} data-testid="flag-search" />
        <div className="flag-grid">
          {!flags && <p className="muted">Loading…</p>}
          {shown.map((f) => (
            <button key={f.code} className={`flag ${current === `data/flags/${f.code}.svg` ? 'on' : ''}`} title={f.name} onClick={() => onPick(f.code)} data-testid={`flag-${f.code}`}>
              <img src={`data/flags/${f.code}.svg`} alt="" loading="lazy" /><span>{f.name}</span>
            </button>
          ))}
        </div>
        <div className="modal-actions"><button className="primary" onClick={onClose} data-testid="flag-done">Done</button></div>
      </div>
    </div>
  );
}

/** The pictures of the four ways to fill, small. */
const land = (inside: React.ReactNode) => <svg viewBox="0 0 84 40"><defs><clipPath id="lk-land"><path d="M12 13L34 6L72 10L66 31L38 35L15 29Z" /></clipPath></defs><g clipPath="url(#lk-land)">{inside}</g></svg>;
const KINDS = (color: string): Array<{ id: 'color' | 'flag' | 'image' | 'video'; name: string; picture: React.ReactNode }> => [
  { id: 'color', name: 'Colour', picture: land(<rect width="84" height="40" fill={color} />) },
  { id: 'flag', name: 'A flag', picture: land(<><rect width="84" height="16" fill="#c0392b" /><rect y="14" width="84" height="12" fill="#f4f1ea" /><rect y="25" width="84" height="15" fill="#2f5da8" /></>) },
  { id: 'image', name: 'A picture', picture: land(<><rect width="84" height="40" fill="#7fa9cf" /><circle cx="58" cy="15" r="4" fill="#f4e3a1" /><path d="M0 40L26 16L40 30L52 21L84 40Z" fill="#4c6b4a" /></>) },
  { id: 'video', name: 'A video', picture: land(<><rect width="84" height="40" fill="#3a4048" /><path d="M36 13L50 20.5L36 28Z" fill="#e0e0e0" /></>) },
];

/**
 * The editor of a fill: the colour, a flag, a picture or a video, and how it covers the land. `many`: of a group's
 * members, or of several countries; `change`: the change that keeps a fill (null: the colour).
 */
export function FillEditor({ fill, color, change, many, yours }: { yours?: ReactNode; fill: cmd.CountryFill | undefined; color: string; change: (next: cmd.CountryFill | null) => LookChange; many?: boolean }) {
  const s = useStore();
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const image = useRef<HTMLInputElement>(null), video = useRef<HTMLInputElement>(null);
  const save = (next: cmd.CountryFill | null) => editLook(change(next));
  const kind = !fill || fill.kind === 'color' ? 'color' : fill.kind === 'image' ? (fill.asset?.startsWith('data/flags/') ? 'flag' : 'image') : 'video';
  const upload = async (file: File | undefined, k: 'image' | 'video') => {
    if (!file) return;
    setBusy(true);
    try {
      const a = await Api.uploadAsset(s.projectId!, file);
      save({ ...(fill ?? {}), kind: k, asset: a.file, fit: fill?.fit ?? 'fill', off: undefined, ...(k === 'video' ? { play: fill?.play ?? 'loop', speed: fill?.speed ?? 1, start: fill?.start ?? 0 } : {}) });
    } catch (err) { s.toast((err as Error).message, 'error'); }
    setBusy(false);
  };
  const run = { flag: () => setPicking(true), image: () => image.current?.click(), video: () => video.current?.click() };
  const what = kind === 'video' ? 'video' : 'picture';
  return (
    <div className="lk-fields" data-testid="country-fill">
      <ReadyRow testId="fill" items={KINDS(color).map((k) => ({ id: k.id, name: k.name, picture: k.picture, on: k.id === kind, testId: k.id === 'flag' ? 'choose-flag' : undefined, ...(k.id === 'color' ? { edit: change(null) } : { run: run[k.id] }) }))} />
      {yours}
      <input ref={image} type="file" accept="image/*" hidden onChange={(ev) => { void upload(ev.target.files?.[0], 'image'); ev.target.value = ''; }} data-testid="fill-upload-picture" />
      <input ref={video} type="file" accept="video/*" hidden onChange={(ev) => { void upload(ev.target.files?.[0], 'video'); ev.target.value = ''; }} data-testid="fill-upload-video" />
      {busy && <p className="muted">Adding the file to the project…</p>}
      {fill?.asset && <Check set={['style', 'fill', 'off']} label={kind === 'flag' ? 'The flag' : `The ${what}`} words="Shown" on={!fill.off} onChange={(on) => save({ ...fill, off: on ? undefined : true })} testId="fill-shown" title={`Off: ${many ? 'their colours show' : 'its colour shows'}, and the ${what} is kept`} />}
      {fill && (fill.kind === 'image' || fill.kind === 'video') && <>
        <Row label="Covers" set={['style', 'fill', 'fit']}><select value={fill.fit === 'cover' && fill.asset?.startsWith('data/flags/') ? 'fill' : fill.fit ?? 'fill'} onChange={(ev) => save({ ...fill, fit: ev.target.value as cmd.CountryFill['fit'] })} title="How it covers the territory" data-testid="fill-fit">
          <option value="fill">All of it, stretched a little rather than cropped</option><option value="cover">All of it (cropped)</option><option value="contain">Fitted inside the territory</option><option value="stretch">Stretched over the territory</option><option value="tile">Repeated as a pattern</option>
        </select></Row>
        {fill.fit === 'tile' ? <Row label="Pattern size" set={['style', 'fill', 'tileSize']}><Num min={4} max={2000} step={1} top={400} value={fill.tileSize ?? 120} def={120} onCommit={(n) => save({ ...fill, tileSize: n })} testId="fill-tile" /></Row> : <>
          <Row label="Pieces" title="Land in several pieces" set={['style', 'fill', 'pieces']}><select value={fill.pieces ?? 'auto'} onChange={(ev) => save({ ...fill, pieces: ev.target.value as cmd.CountryFill['pieces'] })} data-testid="fill-pieces">
            <option value="auto">Automatic: pieces far from the rest get their own copy</option>
            <option value="whole">One picture over all of it</option>
            <option value="each">A copy for every separate piece</option>
            <option value="near">One picture, and a copy for pieces farther than…</option>
          </select></Row>
          {fill.pieces === 'near' && <Row label="Farther than" title="Pieces farther apart than this get their own copy" set={['style', 'fill', 'gapKm']}><input type="range" min={0} max={100} step={1} value={kmToSlider(fill.gapKm ?? 500)} onChange={(ev) => save({ ...fill, gapKm: sliderToKm(Number(ev.target.value)) })} data-testid="fill-gap" /><RangeReset def={kmToSlider(500)} value={kmToSlider(fill.gapKm ?? 500)} /><span className="muted">{(fill.gapKm ?? 500).toLocaleString()} km</span></Row>}
        </>}
        {fill.kind === 'video' && <>
          <Row label="Plays" title="In Presentation and exports from each shot's start; while drawing, its first frame shows." set={['style', 'fill', 'play']}><select value={fill.play ?? 'loop'} onChange={(ev) => save({ ...fill, play: ev.target.value as 'loop' | 'once' })} data-testid="fill-play">
            <option value="loop">Again and again</option><option value="once">Once, then hold the last frame</option>
          </select></Row>
          <Row label="Speed" set={['style', 'fill', 'speed']}><Num min={0.05} max={20} step={0.05} top={4} value={fill.speed ?? 1} def={1} onCommit={(n) => save({ ...fill, speed: n })} testId="fill-speed" /></Row>
          <Row label="Starts at (s)" set={['style', 'fill', 'start']}><Num min={0} max={3600} step={0.1} top={60} value={fill.start ?? 0} def={0} onCommit={(n) => save({ ...fill, start: n })} testId="fill-start" /></Row>
        </>}
        <p className="muted small-text">Where it cannot be shown yet, the colour is used.</p>
      </>}
      {picking && <FlagPicker current={fill?.asset} onClose={() => setPicking(false)} onPick={(code) => { save({ ...(fill?.kind === 'image' ? fill : {}), kind: 'image', asset: `data/flags/${code}.svg`, fit: fill?.kind === 'image' ? fill.fit ?? 'fill' : 'fill', off: undefined }); }} />}
    </div>
  );
}
