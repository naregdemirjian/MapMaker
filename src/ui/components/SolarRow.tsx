// The solar system side by side, as chosen (D192): the bodies' sizes (as before, all alike, true to each other or
// compressed), the spacing of the row (even, true to the distances from the Sun or compressed), whether bodies are kept
// off each other (D5000), and which moons.
import { useEffect, useState } from 'react';
import { useLive } from '../store.ts';
import { useEscapeCloses } from '../keys.ts';
import { ResetButton } from '../shell/Reset.tsx';
import { shownSpace } from './SpaceView.tsx';
import * as cmd from '../../domain/commands.ts';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { Help } from './Help.tsx';
import { BODIES, MOONS } from '../../space/solar.ts';
import { DEFAULT_SOLAR_ROW, ROW_SCALE, ROW_GAP, fitRowGap, fitRowScale, fittedRow, followRow, rowLimits, solarRow, solarRowOf, type SolarRow, type RowSizes, type RowSpacing } from '../../space/solar-row.ts';
import { DEFAULT_SKY } from '../../space/sky-look.ts';
import { ownFrame } from '../../space/space-view.ts';
import { Icon } from './Icon.tsx';

/** The page and map a window was opened on (to close it when they change). */
function useOpenedOn(page: string, spaceId: string): string {
  const [at] = useState(() => `${page}|${spaceId}`);
  return at;
}

export function SolarRowDialog() {
  const s = useLive();
  const space = s.world?.get('map_space', s.spaceId);
  const settings = spaceSettingsOf(space);
  const close = () => s.set({ dialog: null });
  // (space-75, -76, D542) Escape closes it; so does leaving Side by side, the map, or the page it was opened on.
  useEscapeCloses(close);
  const page = s.pageNow(), shown = !!space && s.seenSpace(space)?.layout === 'side-by-side' && !s.globeShown();
  const openedOn = useOpenedOn(page, s.spaceId);
  useEffect(() => { if (!shown || openedOn !== `${page}|${s.spaceId}`) close(); });
  if (!space || settings?.catalogue !== 'solar') return null;
  const look = settings.look ?? DEFAULT_SKY, kept = solarRowOf(settings.row ?? DEFAULT_SOLAR_ROW);
  // (Sizes told as shares of what fits, D5000; a row kept from before is told so too, as large as it is.)
  const row = fittedRow(kept, look);
  // The view as it is now: its size, and how large the map is seen in it.
  const view = shownSpace()?.view, frame = view ? ownFrame(view) : { w: 1600, h: 900 };
  const home = !s.camera.target && !s.camera.zoom && !s.camera.rotation;
  // (What is in the middle of the view stays there as the row changes round it; seen whole, it stays whole. `whole`: seen whole from now.)
  const set = (patch: Partial<SolarRow>, whole = false) => {
    const next: SolarRow = { ...row, ...patch };
    const camera = whole ? { ...s.camera, zoom: 0, rotation: 0, target: undefined } : followRow(s.camera, solarRow(s.time, kept, look), solarRow(s.time, next, look), frame.w, frame.h);
    s.execute((w) => cmd.setSolarRow(w, space.id, next));
    if (camera !== s.camera) s.setCamera(camera);
  };
  // Fitting the screen (D216, D5000): the whole row in view, its bodies as large as fit; or as large as they are seen now,
  // as far apart as that leaves room for.
  // (Seen whole, bodies and gaps twice as large are the same picture: the sizes fitted, the spacing reads 100 % again.)
  const fits = Math.floor(fitRowScale({ ...row, gap: 1 }, look) * 1000) / 1000, sizesFit = home && Math.abs(row.scale / row.gap - fits) < 0.0015;
  const fitSpacing = () => set({ gap: Math.round(fitRowGap(s.time, row, look, frame.w, frame.h, view?.scale ?? 0) * 1000) / 1000 }, true);
  // (The sliders end where a larger body, or a shorter gap, would only make the row longer.)
  const ends = rowLimits(row, look), log = Math.log10, log2 = Math.log2;
  const toggle = (id: number, on: boolean) => set({ moons: 'chosen', chosen: on ? [...row.chosen, id] : row.chosen.filter((x) => x !== id) });
  return (
    <div className="modal-back see-through">
      <div className="modal solar-row" role="dialog" aria-label="The solar system side by side" data-testid="solar-row-dialog">
        <div className="modal-head"><h2>Sizes and moons{'\u00a0'}<Help text="Only how the row is drawn; who holds what, and lanes, stay as they are." /></h2><button className="close icon-only" onClick={close} aria-label="Close"><Icon name="close" /></button></div>
        <button className={`small solar-row-apart ${row.apart ? 'on' : ''}`} aria-pressed={row.apart} onClick={() => set({ apart: !row.apart })} data-testid="solar-row-apart" title={row.apart ? 'On: no planet, moon or Sun covers another, at any size and spacing. Click to put each exactly at its place.' : 'Off: each stands exactly at its place, whatever it covers. Click to keep them all clear of each other.'}>No overlapping</button>
        <label>Sizes<select value={row.sizes} onChange={(e) => set({ sizes: e.target.value as RowSizes })} data-testid="solar-row-sizes">
          <option value="poster" title="True sizes, the Sun at the edge, the dwarf planets below">As a poster</option>
          <option value="styled">As drawn to read well</option>
          <option value="equal">All alike</option>
          <option value="true" title="Jupiter eleven Earths across; the Sun held smaller">True to each other</option>
          <option value="compressed" title="The small ones drawn larger">Compressed</option>
        </select></label>
        <label className="range-row"><span className="range-head">How large <b>{Math.round(row.scale * 100)}%</b></span>
          <input type="range" min={log(ROW_SCALE.min) * 100} max={Math.ceil(log(ends.scale) * 100)} step={1} value={Math.round(log(row.scale) * 100)} onChange={(e) => set({ scale: Math.round(Math.min(ends.scale, Math.pow(10, Number(e.target.value) / 100)) * 1000) / 1000 })} data-testid="solar-row-size" title="All bodies larger or smaller together." /><ResetButton def="100%" at={row.scale === 1} onReset={() => set({ scale: 1 })} testId="solar-row-size-reset" />
        </label>
        <button className="small fit-screen" disabled={sizesFit} onClick={() => set({ scale: fits, gap: 1 }, true)} data-testid="solar-row-size-fit" title={sizesFit ? 'They fit: the whole row is in view and no two bodies touch.' : 'The whole row in view, its bodies as large as fit without touching.'}>Fit the sizes</button>
        <label>Spacing<select value={row.spacing} onChange={(e) => set({ spacing: e.target.value as RowSpacing })} data-testid="solar-row-spacing">
          <option value="even">Even</option>
          <option value="true" title="The inner planets close together">True to the distances</option>
          <option value="compressed">Compressed distances</option>
        </select></label>
        <label className="range-row"><span className="range-head">How far apart <b>{Math.round(row.gap * 100)}%</b></span>
          <input type="range" min={Math.floor(log2(ends.gap) * 100)} max={log2(ROW_GAP.max) * 100} step={1} value={Math.round(log2(row.gap) * 100)} onChange={(e) => set({ gap: Math.round(Math.max(ends.gap, Math.pow(2, Number(e.target.value) / 100)) * 1000) / 1000 })} data-testid="solar-row-gap" title="Closer or further apart, keeping the Spacing choice." /><ResetButton def="100%" at={row.gap === 1} onReset={() => set({ gap: 1 })} testId="solar-row-gap-reset" />
        </label>
        <button className="small fit-screen" disabled={home} onClick={fitSpacing} data-testid="solar-row-gap-fit" title={home ? 'It fits: the row goes from one side of the screen to the other.' : 'The whole row across the screen, its bodies as large as you see them now if there is room.'}>Fit the spacing</button>
        <label>Moons<select value={row.moons} onChange={(e) => set({ moons: e.target.value as SolarRow['moons'] })} data-testid="solar-row-moons">
          <option value="all">All the large moons</option>
          <option value="none">None</option>
          <option value="chosen">These ones:</option>
        </select></label>
        {row.moons === 'chosen' && (
          <div className="solar-row-moons">
            {BODIES.filter((b) => MOONS.some((m) => m.planet === b.id)).map((b) => (
              <div key={b.id} className="solar-row-planet"><b>{b.name}</b>
                {MOONS.filter((m) => m.planet === b.id).map((m) => (
                  <label key={m.id} className="check"><input type="checkbox" checked={row.chosen.includes(m.id)} onChange={(e) => toggle(m.id, e.target.checked)} data-testid={`solar-row-moon-${m.name}`} /> {m.name}</label>
                ))}
              </div>
            ))}
          </div>
        )}
        <div className="modal-actions"><button onClick={close}>Done</button></div>
      </div>
    </div>
  );
}
