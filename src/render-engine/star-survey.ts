// (D6019) The Survey chart: an astronomer's chart of the stars themselves. Each star is a measured disc: its size
// read off its true brightness, its colour its class's, a thin darker rim; a small mark says how far it stands above
// or below the map's plane (in 3D the stalks say it, and the marks give way); the stars of one system are tied by a
// thin line. The key explains every mark; the title panel carries the map's own facts. The arithmetic is in
// star-look/survey-marks.ts (tested there); here it is drawn. Nothing is random and nothing reads a clock.
import type { View } from './camera.ts';
import { lightYearsPerPixel } from './camera.ts';
import type { Star } from '../world-model/stars.ts';
import type { Look, StarLook } from '../star-look/look.ts';
import { fontCss } from '../star-look/fields.ts';
import { rgba, mix } from '../star-look/colour.ts';
import { gregorian } from '../core-time/index.ts';
import {
  sizeCurve, sizedRadius, keyMagnitudes, classColour, rimColour, heightMark, thinningOf, magnitudeFigure, SURVEY_CLASSES, type SizeCurve, type Thinning,
} from '../star-look/survey-marks.ts';
import { place, drawSymbol, inSlab, showsDepth, leanOf, type Placed, type Box } from './stars.ts';
import type { StarsArgs, SolidArgs } from './star-templates.ts';
import type { FurnitureEnv, FurnitureStyle, KeyBlock, Piece } from './star-routes.ts';

const reader = (look: Look) => (key: string): unknown => look.get(key);

/** As every star drawing: discs grow a little as the map is zoomed in. */
const grow = (zoom: number): number => Math.max(0.8, Math.min(2, 1 + 0.12 * zoom));

const curves = new WeakMap<Look, SizeCurve>();
function curveOf(look: Look): SizeCurve {
  let c = curves.get(look);
  if (!c) curves.set(look, (c = sizeCurve(reader(look))));
  return c;
}

/** The radius of a star's disc (design pixels): by its true brightness, the look's general sizes and the star's own scale. Its standing changes nothing. */
export function surveyRadius(look: Look, sl: Pick<StarLook, 'scale'>, s: Pick<Star, 'absMag'>, zoom: number): number {
  return sizedRadius(curveOf(look), s.absMag, look.num('stars.contrast'), look.num('stars.size'), sl.scale) * grow(zoom);
}

/**
 * The colour of a star's disc: the star's own colour where it has one; else its class's (`survey.O` … `survey.other`),
 * or, where the look colours every star alike (`stars.colours`: one), that colour.
 */
export function surveyColour(look: Look, sl: Pick<StarLook, 'colour'>, s: Pick<Star, 'cls'>): string {
  return sl.colour || (look.str('stars.colours') === 'one' ? look.str('stars.colour') : classColour(reader(look), s.cls));
}

/** Design pixels to a light-year on this view. */
const pxPerLyOf = (view: View): number => 1 / lightYearsPerPixel(view) / view.unit;

/** Which stars the chart singles out at this zoom (see `thinningOf`): the look's `names.thinMost` and `names.thinNear`. */
export function surveyThinning(look: Look, view: View, stars: Star[]): Thinning {
  return thinningOf(stars, pxPerLyOf(view), look.num('names.thinMost') || 36, look.num('names.thinNear'));
}

/** The height marks' measures (design pixels; light-years for `least`). */
function markSettings(look: Look): { on: boolean; scale: number; most: number; least: number; foot: number } {
  return { on: look.on('survey.heights'), scale: look.num('survey.heightScale'), most: look.num('survey.heightMost'), least: look.num('survey.heightLeast'), foot: look.num('survey.foot') };
}

/**
 * The stars of the Survey chart. `stalks`: the height marks (on a map seen in 3D: the stalks) and the lines that tie
 * companions; `body`: the discs. A star's glow and light spikes mean nothing here. What a star's own settings mean:
 * its own colour is its disc's colour (the rim darkens with it), its own size scales its disc, a symbol chosen for
 * it is drawn round the disc as ever; its standing (capital, major star) changes neither size nor colour.
 */
export function drawSurveyStars(a: StarsArgs): void {
  if (a.part === 'glow') return;
  const { ctx, view, look, scene, cfg, marks } = a, u = view.unit;
  const placed = place(view, a.stars, scene, look);
  const zoom = view.camera.zoom, ink = look.str('survey.ink');
  const outside = (s: Star): boolean => cfg.slab === 'faint' && !inSlab(cfg, s.height);
  const dimmed = (s: Star): boolean => s.visibility === 1 || !!(marks?.known && !marks.known.has(s.id)) || outside(s);
  const plain = (s: Star): boolean => s.visibility === 0 && !dimmed(s);
  const radius = (p: Placed): number => surveyRadius(look, p.sl, p.s, zoom) * u * p.tone.scale * Math.sqrt(p.k);
  const rimShare = look.num('survey.rim');
  ctx.save();
  ctx.setLineDash([]);
  if (a.part === 'all' || a.part === 'stalks') {
    const lean = leanOf(view), pxPerLy = 1 / lightYearsPerPixel(view);
    const one = look.str('depth.stalks') === 'one' ? look.str('depth.stalkColour') : '';
    const alpha = look.num('depth.stalkOpacity'), w = Math.max(0.8, look.num('depth.stalkWidth') * u);
    const stalkInk = (p: Placed): string => one || rimColour(surveyColour(look, p.sl, p.s), ink, Math.max(0.35, rimShare));
    const m = markSettings(look);
    // Which stars carry a mark (flat) or a stalk (3D): the brightest and the nearest, more of them closer in, so that a crowded map reads.
    const shown = a.stars.filter((s) => s.visibility !== 2);
    const thin = surveyThinning(look, view, shown), marksFor = look.num('survey.marksFor'), stalksFor = look.num('survey.stalksFor');
    const carries = (s: Star, share: number): boolean => share <= 0 || s.rank > 0 || thin.has(s, share);
    // ---- The lines that tie the stars of one system, under everything else of the stars.
    const ties = look.num('survey.ties');
    if (ties > 0) {
      const systems = new Map<string, Placed[]>();
      for (const p of placed) {
        if (!p.s.system || p.s.visibility === 2) continue;
        const list = systems.get(p.s.system);
        if (list) list.push(p); else systems.set(p.s.system, [p]);
      }
      ctx.strokeStyle = rgba(ink, ties); ctx.lineWidth = Math.max(0.6, 0.9 * u);
      ctx.beginPath();
      for (const list of systems.values()) {
        if (list.length < 2) continue;
        // (Each companion to the brightest of its system.)
        const first = list.reduce((b, p) => (p.s.absMag < b.s.absMag || (p.s.absMag === b.s.absMag && p.s.id < b.s.id) ? p : b));
        for (const p of list) if (p !== first && Math.hypot(p.x - first.x, p.y - first.y) > 1.5 * u) { ctx.moveTo(first.x, first.y); ctx.lineTo(p.x, p.y); }
      }
      ctx.stroke();
    }
    // ---- Seen from above: a small mark from each disc, up for a star above the plane, down for one below. With the
    // map's own stalks switched on, the true-scale stalks of every look are drawn in their place.
    if (lean < 1 && cfg.stalks) {
      for (const p of placed) {
        const len = p.s.height * pxPerLy, r = radius(p);
        if (!plain(p.s) || !showsDepth(cfg, scene, p.s) || Math.abs(len) < r + 3 * u) continue;
        ctx.strokeStyle = rgba(stalkInk(p), alpha * (1 - lean)); ctx.lineWidth = w;
        ctx.setLineDash(len < 0 ? [3 * u, 3 * u] : []);
        ctx.beginPath(); ctx.moveTo(p.fx, p.fy); ctx.lineTo(p.fx, p.fy - len); ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(p.fx - 3.5 * u, p.fy - len); ctx.lineTo(p.fx + 3.5 * u, p.fy - len); ctx.stroke();
      }
    } else if (lean < 1 && m.on) {
      ctx.lineCap = 'butt';
      for (const p of placed) {
        if (!plain(p.s) || !showsDepth(cfg, scene, p.s) || !carries(p.s, marksFor)) continue;
        const mark = heightMark(p.s.height, m.scale, m.most, m.least);
        if (!mark.dir) continue;
        const r = radius(p), y0 = p.y - mark.dir * (r - 0.5 * u), y1 = y0 - mark.dir * mark.length * u * Math.sqrt(p.k);
        ctx.strokeStyle = rgba(stalkInk(p), alpha * (1 - lean) * p.tone.alpha); ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(p.x, y0); ctx.lineTo(p.x, y1);
        if (m.foot > 0) { ctx.moveTo(p.x - (m.foot / 2) * u, y1); ctx.lineTo(p.x + (m.foot / 2) * u, y1); }
        ctx.stroke();
      }
    }
    // ---- In 3D: the stalk from each star's place on the map to the star itself, for the stars singled out.
    if (lean > 0) {
      const rest = look.num('depth.restStalks'), feet = look.on('depth.feet');
      for (const p of placed) {
        const { s, x, y, fx, fy } = p;
        if (!plain(s) || (view.deep ? Math.hypot(x - fx, y - fy) : Math.abs(y - fy)) < 2 * u) continue;
        const chosen = showsDepth(cfg, scene, s) && carries(s, stalksFor), strength = alpha * lean * (chosen ? 1 : rest);
        if (strength <= 0.004) continue;
        const colour = stalkInk(p);
        ctx.strokeStyle = rgba(colour, strength); ctx.lineWidth = chosen ? w : Math.max(0.6 * u, w * 0.7);
        ctx.setLineDash(s.height < 0 ? [3 * u, 3 * u] : []);
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(x, y); ctx.stroke();
        ctx.setLineDash([]);
        if (feet && chosen) {
          const f = 2.6 * u;
          ctx.fillStyle = rgba(colour, Math.min(1, strength * 1.2));
          ctx.beginPath(); ctx.ellipse(fx, fy, f, Math.max(0.7 * u, f * (view.deep ? Math.abs(view.deep.toward[2]) : view.squash)), 0, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }
  if (a.part === 'all' || a.part === 'body') {
    const ground = look.str('background.colour'), mark = look.str('stars.markColour'), rimW = Math.max(0.5, look.num('survey.rimWidth') * u);
    const powers = look.get('territory.shown') !== false, rings = look.num('signs.rings'), held = Math.max(0.5, rings * u);
    // The largest first: a small disc is never buried under a large neighbour (nearer stars last, as ever).
    const order = placed.map((p) => ({ p, r: radius(p) })).sort((a, b) => a.p.k - b.p.k || b.r - a.r || (a.p.s.id < b.p.s.id ? -1 : 1));
    for (const { p, r } of order) {
      const { s, x, y, sl, tone } = p, colour = surveyColour(look, sl, s);
      if (s.visibility === 2) {
        ctx.strokeStyle = rgba(colour, 0.6); ctx.lineWidth = Math.max(1, u);
        ctx.setLineDash([2 * u, 2 * u]); ctx.beginPath(); ctx.arc(x, y, Math.max(r, 3 * u), 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        continue;
      }
      if (dimmed(s)) {
        ctx.fillStyle = rgba(colour, 0.45);
        ctx.beginPath(); ctx.arc(x, y, Math.max(1, r * 0.6), 0, Math.PI * 2); ctx.fill();
        continue;
      }
      ctx.globalAlpha = tone.alpha;
      let reach = r;
      if (sl.symbol !== 'dot') { ctx.save(); reach = drawSymbol(ctx, sl.symbol, x, y, r, u, sl.symbolColour || mark); ctx.restore(); }
      // A hair of the sheet's own colour round the disc parts it from a neighbour and from the lines under it.
      ctx.fillStyle = ground;
      ctx.beginPath(); ctx.arc(x, y, r + Math.max(0.6, 0.9 * u), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = colour;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      if (rimShare > 0) {
        const lw = Math.min(rimW, r * 0.6);
        ctx.strokeStyle = rimColour(colour, ink, rimShare); ctx.lineWidth = lw;
        ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r - lw / 2), 0, Math.PI * 2); ctx.stroke();
      }
      // Who holds it (only where the look draws the powers at all), and the rings of its groups.
      let ring = Math.max(reach, r) + 2.6 * u;
      const by = powers && rings > 0 ? marks?.rings.get(s.id) : undefined;
      if (by) {
        ctx.strokeStyle = by.color; ctx.lineWidth = held;
        ctx.beginPath(); ctx.arc(x, y, ring, 0, Math.PI * 2); ctx.stroke();
        ring += 2.6 * u;
        if (by.second) { ctx.strokeStyle = by.second; ctx.setLineDash(by.dotted ? [1.5 * u, 2.5 * u] : [3.5 * u, 2.5 * u]); ctx.beginPath(); ctx.arc(x, y, ring, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ring += 2.6 * u; }
      }
      for (const g of scene.groupsOf.get(s.id) ?? []) {
        if (!g.visible || !g.style.ring) continue;
        ctx.strokeStyle = g.color; ctx.lineWidth = Math.max(held, u);
        ctx.beginPath(); ctx.arc(x, y, ring, 0, Math.PI * 2); ctx.stroke();
        ring += 2.6 * u;
      }
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

/**
 * What a star's name keeps off in this drawing: every disc (but the star's own) and every height mark (the star's
 * own too: a name above a star does not stand on its mark).
 */
export function surveySolid(a: SolidArgs): Array<{ box: Box; star?: string }> {
  const { view, look, scene, cfg, placed } = a, u = view.unit, zoom = view.camera.zoom, lean = leanOf(view);
  const m = markSettings(look), out: Array<{ box: Box; star?: string }> = [];
  const thin = m.on && lean < 1 && !cfg.stalks ? surveyThinning(look, view, a.stars.filter((s) => s.visibility !== 2)) : null, marksFor = look.num('survey.marksFor');
  for (const p of placed) {
    const r = surveyRadius(look, p.sl, p.s, zoom) * u * p.tone.scale * Math.sqrt(p.k), tight = Math.max(1.2 * u, r * 0.9);
    out.push({ box: [p.x - tight, p.y - tight, p.x + tight, p.y + tight], star: p.s.id });
    if (!thin || p.s.visibility !== 0 || !showsDepth(cfg, scene, p.s) || !(marksFor <= 0 || p.s.rank > 0 || thin.has(p.s, marksFor))) continue;
    const mark = heightMark(p.s.height, m.scale, m.most, m.least);
    if (!mark.dir) continue;
    const y0 = p.y - mark.dir * r, y1 = y0 - mark.dir * mark.length * u * Math.sqrt(p.k), half = Math.max(1.5, m.foot / 2) * u;
    out.push({ box: [p.x - half, Math.min(y0, y1), p.x + half, Math.max(y0, y1)] });
  }
  return out;
}

// ---------------------------------------------------------------- the frame (`frame.kind`: survey)

/** The key's own blocks: the classes the map shows, the sizes by brightness, what the height marks say. */
function surveyBlocks(e: FurnitureEnv): KeyBlock[] {
  const { ctx, look, f, u, scale, font, ink, view } = e;
  if (look.kind('stars') !== 'survey' || !look.on('legend.signs')) return [];
  const out: KeyBlock[] = [], z = u * scale, size = 13.5 * z, zoom = view.camera.zoom;
  const small = `400 ${size.toFixed(1)}px ${font}`, figures = `400 ${(size * 0.94).toFixed(1)}px ${fontCss(look.get('grid.font'))}`;
  const paper = look.str('background.colour'), dark = look.str('survey.ink'), rimShare = look.num('survey.rim'), rimW = Math.max(0.5, look.num('survey.rimWidth') * z);
  const disc = (x: number, y: number, r: number, colour: string): void => {
    ctx.fillStyle = paper; ctx.beginPath(); ctx.arc(x, y, r + 0.8 * z, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    if (rimShare > 0) { const lw = Math.min(rimW, r * 0.6); ctx.strokeStyle = rimColour(colour, dark, rimShare); ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r - lw / 2), 0, Math.PI * 2); ctx.stroke(); }
  };
  const shown = (f.shown ?? []).filter((s) => s.visibility !== 2);
  // ---- Classes: each class the map shows at the moment, hottest first, its disc over its letter.
  const byType = look.str('stars.colours') !== 'one';
  const known = (cls: string): string => ((SURVEY_CLASSES as readonly string[]).includes(cls) ? cls : '?');
  const classes = byType ? SURVEY_CLASSES.filter((c) => shown.some((s) => known(s.cls) === c)) : [];
  const grey = mix(paper, ink, 0.32);
  if (look.on('survey.keyClass') && classes.length) {
    const step = 25 * z, r = 5.2 * z, h = r * 2 + size * 1.5 + 4 * z;
    out.push({
      heading: 'Class', w: classes.length * step, h, draw: (x, y) => {
        ctx.font = figures; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        classes.forEach((c, i) => {
          const cx = x + step * (i + 0.5) - step * 0.5 + r + 1 * z;
          disc(cx, y + r + 1 * z, r, classColour(reader(look), c));
          ctx.fillStyle = rgba(ink, 0.85); ctx.fillText(c === 'W' ? 'WD' : c, cx, y + r * 2 + 5 * z);
        });
      },
    });
  }
  // ---- Brightness: a row of discs at whole magnitudes, each drawn as a star of that brightness is on the map now.
  if (look.on('survey.keyBright')) {
    const mags = keyMagnitudes(curveOf(look)), radii = mags.map((m) => surveyRadius(look, { scale: 1 }, { absMag: m }, zoom) * u);
    const big = Math.max(...radii), step = Math.max(30 * z, big * 2 + 10 * z), h = big * 2 + size * 1.5 + 5 * z;
    out.push({
      heading: 'True brightness', note: 'absolute magnitude', w: mags.length * step, h, draw: (x, y) => {
        ctx.font = figures; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        mags.forEach((m, i) => {
          const cx = x + big + 1 * z + step * i;
          disc(cx, y + big + 1 * z, radii[i], grey);
          ctx.fillStyle = rgba(ink, 0.85); ctx.fillText(Number.isInteger(m) ? `${m < 0 ? '−' : ''}${Math.abs(m)}` : magnitudeFigure(m), cx, y + big * 2 + 6 * z);
        });
      },
    });
  }
  // ---- Heights: the mark upwards and the mark downwards (while the map is seen flat; in 3D the stalks say it).
  const marks = markSettings(look);
  if (look.on('survey.keyHeight') && marks.on && shown.some((s) => Math.abs(s.height) >= marks.least)) {
    const r = 3.4 * z, len = Math.min(marks.most, 13) * z, foot = (marks.foot / 2) * z, h = Math.max(size * 1.5, len + r * 2 + 4 * z);
    const one = look.str('depth.stalks') === 'one' ? look.str('depth.stalkColour') : rimColour(grey, dark, 0.5), lw = Math.max(0.8, look.num('depth.stalkWidth') * z);
    ctx.font = small;
    const words = ['above the plane (+)', 'below it (−)'], w0 = ctx.measureText(words[0]).width, w1 = ctx.measureText(words[1]).width, lead = r * 2 + 8 * z;
    out.push({
      heading: 'Height', w: lead + w0 + 18 * z + lead + w1, h, draw: (x, y) => {
        const sample = (sx: number, dir: 1 | -1, text: string): void => {
          const cy = dir > 0 ? y + h - r - 1 * z : y + r + 1 * z, y0 = cy - dir * r, y1 = y0 - dir * len;
          ctx.strokeStyle = rgba(one, look.num('depth.stalkOpacity')); ctx.lineWidth = lw; ctx.setLineDash([]);
          ctx.beginPath(); ctx.moveTo(sx + r, y0); ctx.lineTo(sx + r, y1);
          if (foot > 0) { ctx.moveTo(sx + r - foot, y1); ctx.lineTo(sx + r + foot, y1); }
          ctx.stroke();
          disc(sx + r, cy, r, grey);
          ctx.font = small; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink;
          ctx.fillText(text, sx + lead, y + h / 2);
        };
        sample(x, 1, words[0]);
        sample(x + lead + w0 + 18 * z, -1, words[1]);
      },
    });
  }
  return out;
}

/** The map's own true facts for the title panel: how many stars it shows, its radius, and (where it has dates and no date is written already) the date. */
export function surveyFacts(f: { starCount?: number; radiusLy?: number; date?: string }): string {
  const out: string[] = [];
  if (f.starCount !== undefined && f.starCount >= 0) out.push(`${f.starCount} star${f.starCount === 1 ? '' : 's'}`);
  if (f.radiusLy !== undefined && Number.isFinite(f.radiusLy) && f.radiusLy > 0) out.push(`radius ${Number(f.radiusLy.toFixed(1))} light-years`);
  if (f.date && f.date.trim()) out.push(f.date.trim());
  return out.join('  ·  ');
}

function surveyTitle(e: FurnitureEnv): Piece | null | undefined {
  const { ctx, look, f, u, pad, font, ink } = e;
  const upper = look.on('legend.titleUpper'), raw = f.title.trim(), sub = f.subtitle.trim();
  const dated = look.on('survey.date') && !!f.dated && !f.dateShown && !look.on('legend.date') && Number.isFinite(f.t.day);
  const facts = look.on('survey.facts') ? surveyFacts({ starCount: f.starCount, radiusLy: f.radiusLy, date: dated ? gregorian.format(f.t, 'day') : undefined }) : '';
  if (!raw && !facts) return null;
  const title = upper ? raw.toUpperCase() : raw;
  const ts = 34 * u * look.num('legend.titleSize'), ss = ts * 0.6, fs = Math.max(8 * u, ts * 0.56), gap = upper ? ts * 0.07 : 0;
  const tf = `700 ${ts.toFixed(1)}px ${fontCss(look.get('legend.titleFont'))}`, sf = `400 ${ss.toFixed(1)}px ${font}`, ff = `400 ${fs.toFixed(1)}px ${font}`;
  const spaced = 'letterSpacing' in ctx, set = (v: number): void => { if (spaced) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${v.toFixed(1)}px`; };
  ctx.font = tf; set(gap); const tw = title ? ctx.measureText(title).width - (spaced ? gap : 0) : 0; set(0);
  ctx.font = sf; const sw = sub ? ctx.measureText(sub).width : 0;
  ctx.font = ff; const fw = facts ? ctx.measureText(facts).width : 0;
  const padX = pad * 1.2, padY = pad * 1.05, th = title ? ts * 1.2 : 0, sh = sub ? ss * 1.45 : 0, fh = facts ? fs * 1.45 : 0;
  // (Room to spare: the screen measures words a little wider than an export does.)
  const w = padX * 2 + Math.max(tw, sw, fw) * 1.04 + 6 * u, h = padY * 2 + th + sh + fh;
  return {
    w, h, draw: (x, y) => {
      e.box(x, y, w, h);
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      let at = y + padY;
      if (title) { ctx.font = tf; ctx.fillStyle = look.str('legend.titleColour'); set(gap); ctx.fillText(title, x + padX, at); set(0); at += th; }
      if (sub) { ctx.font = sf; ctx.fillStyle = rgba(ink, 0.9); ctx.fillText(sub, x + padX, at); at += sh; }
      if (facts) { ctx.font = ff; ctx.fillStyle = rgba(ink, 0.62); ctx.fillText(facts, x + padX, at + fs * 0.1); }
    },
  };
}

/** The survey's furniture: plain panels with a thin line, the title with the map's own facts, the scale as a thin ticked bar, the key's own blocks. */
export const SURVEY_FURNITURE: FurnitureStyle = {
  box: (e, x, y, w, h) => {
    const { ctx, look, u } = e, alpha = look.num('legend.panelOpacity'), line = look.num('legend.panelLine');
    const a = Math.round(x) + 0.5, b = Math.round(y) + 0.5, c = Math.round(x + w) + 0.5, d = Math.round(y + h) + 0.5;
    ctx.save();
    ctx.setLineDash([]);
    if (alpha > 0) { ctx.fillStyle = rgba(look.str('legend.panel'), alpha); ctx.fillRect(a, b, c - a, d - b); }
    if (line > 0) { ctx.strokeStyle = rgba(e.ink, line); ctx.lineWidth = Math.max(0.8, 1.1 * u); ctx.strokeRect(a, b, c - a, d - b); }
    ctx.restore();
    return true;
  },
  title: surveyTitle,
  scale: (e: FurnitureEnv, ly: number, bar: number): Piece | undefined => {
    if (!e.look.on('survey.scaleBar')) return undefined;
    const { ctx, u, scale, pad, font, ink } = e, size = 12.5 * u * scale, text = `${ly} light-year${ly === 1 ? '' : 's'}`;
    ctx.font = `400 ${size.toFixed(1)}px ${font}`;
    const tw = ctx.measureText(text).width, tick = 6 * u * scale, w = Math.max(bar, tw) + pad * 1.6, h = tick + size * 1.5 + pad * 1.2;
    return {
      w, h, draw: (x, y) => {
        // (No panel: a thin bar on the sheet itself; its room is noted so that a shot's date keeps clear of it.)
        e.note(x, y, w, h);
        const bx = x + (w - bar) / 2, by = y + pad * 0.6 + tick, lw = Math.max(0.8, 1.1 * u * scale);
        ctx.strokeStyle = ink; ctx.lineCap = 'butt'; ctx.setLineDash([]); ctx.lineWidth = lw;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + bar, by);
        // A tick at each end and in the middle, shorter ones at the tenths where there is room.
        const tenths = bar / 10 >= 5 * u;
        for (let i = 0; i <= 10; i++) {
          if (i % 5 && !tenths) continue;
          const tx = bx + (bar * i) / 10, len = i % 10 === 0 ? tick : i === 5 ? tick * 0.75 : tick * 0.4;
          ctx.moveTo(tx, by); ctx.lineTo(tx, by - len);
        }
        ctx.stroke();
        ctx.font = `400 ${size.toFixed(1)}px ${font}`; ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillText(text, bx + bar / 2, by + 4 * u * scale);
      },
    };
  },
  blocks: surveyBlocks,
};
