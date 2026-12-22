// A nuclear detonation on the Looks page's stage (D7007): alone on a plain background, again and again, in the look as
// it is set beside it; and one of the map played at its place. Drawn by the map's own renderer. What is on the stage is
// pressed: the sign, a wave, the fireball, the cloud, the ground, a ring light up under the pointer and open their part.
import { useEffect, useRef } from 'react';
import { useStore, store } from '../store.ts';
import { MapRenderer } from '../../render-engine/map-renderer.ts';
import { lonLatToScreen } from '../../render-engine/camera.ts';
import type { StrikeLook } from '../../domain/strike-look-commands.ts';
import { strikeOf } from '../../domain/strike-look-commands.ts';
import { stageClock } from '../stage-clock.ts';
import { strikeScene, type StrikeScene } from '../strike-samples.ts';
import { strikeHit } from '../strike-under.ts';
import { strikeGround, strikeLookedAt, strikePart, strikePlayed, strikeSettings, strikeShown, strikeSubject } from '../strike-stage.ts';
import { BACKGROUNDS, PALE_LAND } from '../stage-grounds.ts';
import { SampleStage, type Example, type Under } from './SampleStage.tsx';
import { MapLoop } from './LoopBar.tsx';
import { shownMapView } from './MapView.tsx';
import { frameStrike } from '../looks-stage.ts';

let drawer: MapRenderer | null = null;
const fields = new Set(['fields'] as const);

/** How many points a kilometre is on the map as it is viewed now. */
const mapPpk = (): number => { const [w] = store.mapSize, c = store.camera; return (0.96 * w * 2 ** c.zoom) / (40_030 * (c.projection === 'mercator' ? Math.max(0.1, Math.cos((c.lat * Math.PI) / 180)) : 1)); };

function strikeExample(): Example | null {
  const s = store, sub = strikeSubject(s), w = s.world;
  if (!sub || !w) return null;
  const look = strikeLookedAt.look ?? strikeShown(w, sub).look, thing = sub.strike ? strikeOf(w, sub.strike) : null, days = strikePart(s, look) === 'stays', { sample, kt, large } = strikeSettings;
  const event = thing?.eventId ? w.get('event', thing.eventId)?.name ?? '' : '', ppk = large ? 0 : mapPpk(), ground = strikeGround(look.appearance);
  const wish = { look, sample, kt, own: thing?.t ? { thing, event } : undefined, large, mapPpk: ppk, days };
  const sig = `${sub.strike ?? ''}|${thing ? `${w.serial}.${w.revision}` : `${sample}.${kt}`}|${large}|${ppk}|${days}|${ground}|${JSON.stringify(look)}`;
  const size = [s.mapSize[0] || 1600, s.mapSize[1] || 900], first = strikeScene(wish, size[0], size[1]);
  return {
    sig, name: `${sub.strike ?? sample}|${look.appearance}|${days}`, length: first.times.length, says: first.times.says, soft: true, background: ground === 'map' ? PALE_LAND : BACKGROUNDS.find((b) => b.id === ground)!.color,
    draw(ctx, W, H, at) {
      const sc = strikeScene(wish, W, H), { t, transitions } = sc.times.at(at);
      ctx.clearRect(0, 0, W, H);
      (drawer ??= new MapRenderer()).render(ctx, sc.view, sc.world, sc.engine, sc.spaceId, t, { passes: fields, layerIds: sc.world.all('layer').map((l) => l.id), transparent: true, basemap: null, transitions, mediaSeconds: at });
    },
    under: (x, y, W, H, at, sheet) => underStrike(strikeScene(wish, W, H), look, days, x, y, W, H, at, sheet),
  };
}

const press = (lookPart: string) => () => store.set({ lookPart });
/** What of a strike lies under a point at a moment of the loop, and that lit. */
function underStrike(sc: StrikeScene, look: StrikeLook, days: boolean, px: number, py: number, W: number, H: number, at: number, sheet: HTMLCanvasElement): Under | null {
  const found = strikeHit(sc, look, days, px, py, at, stageClock.playing ? 12 : 7);
  if (!found) return null;
  if (sheet.width !== W || sheet.height !== H) { sheet.width = W; sheet.height = H; }
  const c = sheet.getContext('2d')!;
  c.clearRect(0, 0, W, H);
  found.light(c);
  return { key: found.part, words: found.words, passes: found.passes, press: press(found.part) };
}

export function StrikeStage() {
  const s = useStore(), sub = strikeSubject(s), key = `${sub?.strike ?? ''}|${sub?.look ?? ''}|${s.spaceId}`;
  useEffect(() => { stageClock.play(true); stageClock.restart(); }, [key]);
  // (The seconds, or the days after: from the start of the one that is played now.)
  const days = !!sub && strikePart(s, strikeShown(s.world!, sub).look) === 'stays', was = useRef(days);
  useEffect(() => { if (was.current !== days) { was.current = days; stageClock.restart(); } }, [days]);
  return <SampleStage example={strikeExample} clock={stageClock} testId="strike-stage" />;
}

/** A strike of the map played at its place, again and again: the one chosen, or with nothing chosen the next one after the date viewed. */
export function StrikeOnMap() {
  const s = useStore(), id = strikePlayed(s), first = useRef(true);
  useEffect(() => {
    if (!id) return;
    if (first.current) stageClock.play(true);
    first.current = false;
    stageClock.restart();
    // (Out of the picture: brought into it.)
    const v = shownMapView()?.view, th = strikeOf(store.world!, id), q = v && th && lonLatToScreen(v, th.at[0], th.at[1]);
    if (v && (!q || q[0] < 40 || q[1] < 40 || q[0] > v.width - 40 || q[1] > v.height - 40)) frameStrike(id);
  }, [id]);
  return id ? <MapLoop clock={stageClock} /> : null;
}
