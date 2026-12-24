// (D6015) A line of a star's own data, written under its name (`names.data`): its class, its brightness, its
// height above or below the map's plane. Nothing here is invented: every word comes from the star's own row, and a
// part the star does not have is left out. A part of its own, not tied to one template: any look can choose it.

import { mix } from './colour.ts';
import { magnitudeFigure, signedHeight } from './survey-marks.ts';

export interface StarFacts { cls: string; spectrum: string; absMag: number; height: number; rank: number; numbered: boolean }

export type DataFor = 'none' | 'capitals' | 'ranked' | 'named' | 'all' | 'bright';

/**
 * Whether a star gets the line, by the look's choice of which stars. (D6019) `bright`: capitals, major stars and
 * every star at least as bright as `limit` (an absolute magnitude: lower is brighter).
 */
export function dataShown(which: string, s: Pick<StarFacts, 'rank' | 'numbered'> & Partial<Pick<StarFacts, 'absMag'>>, limit = Infinity): boolean {
  switch (which) {
    case 'bright': return s.rank >= 1 || (s.absMag ?? Infinity) <= limit;
    case 'capitals': return s.rank === 2;
    case 'ranked': return s.rank >= 1;
    case 'named': return s.rank >= 1 || !s.numbered;
    case 'all': return true;
    default: return false;
  }
}

/** A star's class as its row has it: the full spectral type where it is known ("G2V"), else the class letter; '' for an unknown class. */
export function classText(s: Pick<StarFacts, 'cls' | 'spectrum'>): string {
  const full = (s.spectrum ?? '').trim();
  if (full) return full.length > 9 ? full.slice(0, 9) : full;
  return s.cls && s.cls !== '?' ? s.cls : '';
}

/** A star's true brightness (its absolute magnitude), to one decimal: "MAG 4.8"; '' where the row has none. */
export function brightnessText(absMag: number): string {
  if (!Number.isFinite(absMag)) return '';
  const v = Math.abs(absMag) < 0.05 ? 0 : absMag;
  return `MAG ${v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}`;
}

/** A star's height above (↑) or below (↓) the map's plane, in light-years: "↑12.3 LY"; "0 LY" in the plane. */
export function heightLine(height: number): string {
  if (!Number.isFinite(height)) return '';
  const v = Math.abs(height) < 0.05 ? 0 : height;
  return v === 0 ? '0 LY' : `${v > 0 ? '↑' : '↓'}${Math.abs(v).toFixed(1)} LY`;
}

export interface DataParts { cls: boolean; brightness: boolean; height: boolean; /** (D6019, `names.dataForm`) As bare figures: "G2V · 4.8 · +12.3 ly". */ figures?: boolean }

/** The line itself: the parts asked for that the star has, a middle dot between them; '' when there is none. */
export function starDataLine(s: Pick<StarFacts, 'cls' | 'spectrum' | 'absMag' | 'height'>, parts: DataParts): string {
  const out: string[] = [];
  if (parts.cls) out.push(classText(s));
  if (parts.brightness) out.push(parts.figures ? magnitudeFigure(s.absMag) : brightnessText(s.absMag));
  if (parts.height) out.push(parts.figures ? signedHeight(s.height) : heightLine(s.height));
  return out.filter(Boolean).join(' · ');
}

/**
 * (`names.holderTint`) The colour of a held star's name: the names' own colour with a share of its holder's colour
 * mixed in. 0, or a star nobody holds: the names' colour as it is.
 */
export function holderTinted(colour: string, holder: string | undefined | null, share: number): string {
  const t = Math.max(0, Math.min(1, share));
  return holder && t > 0 ? mix(colour, holder, t) : colour;
}

/**
 * The length written beside one leg of a route ("5.7 ly"): none for a leg whose length rounds to 0.0 (two stars
 * of one system), in every look.
 */
export function legLengthText(distance: number): string {
  if (!Number.isFinite(distance)) return '';
  const text = distance.toFixed(1);
  return text === '0.0' || text === '-0.0' ? '' : `${text} ly`;
}
