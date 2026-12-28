// The city lights of a planet of the user's own, set on the globe (Map Studio, D4034): the sheet beside it, and the hand over
// it. Three ways, all of them for one thing, where people live and how many: the user's own cities shine by themselves; a
// brush says it for whole stretches of land; a single town is set at a click. While the sheet is open the globe shows the
// planet's night (globe-state.ts setLighting). Nothing of it shows on the flat map.
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { useStore, store } from '../store.ts';
import { globeHand, goToLights, lightsHere, lightsSeenNow, seeLandByNight, setGlobe, setLighting, useGlobe, useLightsSeen } from '../globe-state.ts';
import { citiesOn, lightsAsTried, strokeBegins, strokeEnds, strokeGoes, tryLights } from '../globe-lights.ts';
import { BRUSH_KM, LIGHT_COLOUR, lightsOf, PLAIN_LIGHTS, setLights, withoutUnder, withPlace, type CityLights } from '../../domain/city-lights.ts';
import { DEFAULT_SETTINGS, lampLit } from '../../globe3d/settings.ts';
import { globePicture, type Picture } from '../plan/picture.ts';
import { Colour, Part, Range, useEscape } from './Globe.tsx';

// ---------------------------------------------------------------- what is in the hand
type Tool = 'brush' | 'town' | 'rub';
interface Hand { tool: Tool | null; /** The brush's radius (km). */ km: number; /** How many people it says (0 to 1). */ v: number; /** How many live in the next single town. */ people: number }
let hand: Hand = { tool: null, km: 250, v: 0.45, people: 500_000 };
const subs = new Set<() => void>(), hear = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const setHand = (patch: Partial<Hand>) => { hand = { ...hand, ...patch }; for (const f of subs) f(); };
export const useLightHand = (): Hand => useSyncExternalStore(hear, () => hand);
/** Over the globe while something is in the hand, in place of how to move round it. */
export const LIGHT_HELP = 'Right-drag to turn the globe · scroll to come closer · Esc puts the tool down';

/** The brush's sizes on its slider: each step a tenth wider than the last. */
const kmOf = (step: number) => { const r = BRUSH_KM[0] * 1.1 ** step; return Math.round(r / (r < 100 ? 5 : r < 500 ? 10 : 50)) * (r < 100 ? 5 : r < 500 ? 10 : 50); };
const STEPS = Math.round(Math.log(BRUSH_KM[1] / BRUSH_KM[0]) / Math.log(1.1)), stepOf = (km: number) => Math.max(0, Math.min(STEPS, Math.round(Math.log(km / BRUSH_KM[0]) / Math.log(1.1))));
const TOWNS = [1000, 2000, 5000, 10_000, 20_000, 50_000, 100_000, 200_000, 500_000, 1_000_000, 2_000_000, 5_000_000, 10_000_000, 20_000_000];
const townStep = (n: number) => TOWNS.reduce((best, x, i) => (Math.abs(Math.log(x / n)) < Math.abs(Math.log(TOWNS[best] / n)) ? i : best), 0);
const count = (n: number) => (n >= 1e6 ? `${n / 1e6} million` : n.toLocaleString('en-GB'));
const manyWords = (v: number) => (v <= 0.15 ? 'a few villages' : v <= 0.3 ? 'villages' : v <= 0.5 ? 'towns' : v <= 0.7 ? 'many towns' : v <= 0.85 ? 'cities' : 'city by city');
const roundWords = (v: number) => (v === 0 ? 'none' : v <= 0.25 ? 'few' : v <= 0.55 ? 'some' : v <= 0.8 ? 'many' : 'very many');

// ---------------------------------------------------------------- the sheet
export function GlobeLightsPanel() {
  // (On the way to it through its solar system: once it is there.)
  const s = useStore(), g = useGlobe(), h = useLightHand(), here = g.system?.flying ? null : lightsHere(), space = here && s.world?.get('map_space', here.map);
  useEffect(() => { setLighting(true); return () => { setHand({ tool: null }); setLighting(false); }; }, [here?.map]);
  const blank = !space || !(lightsOf(space).cities && citiesOn(space.id).length) && !lightsOf(space).people.length && !lightsOf(space).places.length;
  useEffect(() => { seeLandByNight(!!space && (h.tool !== null || blank)); }, [here?.map, h.tool !== null, blank]);
  if (!space) return <div className="panel globe-settings globe-lights"><div className="muted">The lights can be set once your planet is on the globe.</div></div>;
  const l = lightsAsTried(space), n = citiesOn(space.id).length, d = DEFAULT_SETTINGS, lamp = lampLit(g.settings.mapLook) && g.scope !== 'system';
  const now = (change: Partial<CityLights>, label: string) => s.execute((w) => setLights(w, space.id, change, label));
  const take = (tool: Tool) => setHand({ tool: h.tool === tool ? null : tool });
  const tool = (id: Tool, name: string, hint: string) => <button className={h.tool === id ? 'on' : ''} aria-pressed={h.tool === id} title={hint} onClick={() => take(id)} disabled={lamp} data-testid={`lights-${id}`}>{name}</button>;
  const size = <Range label="Size" value={stepOf(h.km)} def={stepOf(250)} min={0} max={STEPS} step={1} format={(v) => `${(2 * kmOf(v)).toLocaleString('en-GB')} km`} onChange={(v) => setHand({ km: kmOf(v) })} testId="lights-size" hint="How wide the brush is on the ground (keys [ and ])" />;
  return (
    <div className="panel globe-settings globe-lights" data-testid="globe-lights-panel">
      <div className="muted">They shine at night, on the globe alone: the map stays as it is.</div>
      {lamp && <div className="muted" data-testid="lights-lamp">Lit by a lamp the globe has no night. <button className="small" onClick={() => setGlobe({ mapLook: 'photo' })} data-testid="lights-photo">Show it as Photo</button></div>}
      <Part title="Your cities shine" check={{ value: l.cities, onChange: (v) => now({ cities: v }, v ? 'Light your cities' : 'Put out your cities'), testId: 'lights-cities', hint: 'Each city on this map, as bright as it is large, at the date History shows' }}>
        <div className="muted" data-testid="lights-count">{n ? <>{n === 1 ? 'One city' : `${n} cities`} on this map, each as bright as it is large. <button className="link" onClick={goToLights} title="Over the greatest of them, by night" data-testid="lights-go">Show {n === 1 ? 'it' : 'them'}</button></> : 'There are none on this map yet. Each city you place on it shines here by itself.'}</div>
        {n > 0 && <Range label="Towns around" value={l.around} def={PLAIN_LIGHTS.around} min={0} max={1} step={0.05} format={roundWords} onChange={(v) => tryLights(space.id, { around: v }, 'Change the towns around your cities')} testId="lights-around" hint="Smaller towns round your cities, and along the roads between them. None: your cities alone" />}
      </Part>
      <Part title="Add more">
        <div className="seg lights-tools" role="group" aria-label="Add lights with">
          {tool('brush', 'Brush', 'Paint where people live, and how many: towns and roads light up there')}
          {tool('town', 'One by one', 'A town or a city where you click')}
          {tool('rub', 'Rub out', 'What it goes over stays dark; your own cities stay lit')}
        </div>
        {h.tool === 'brush' && <>
          {size}
          <Range label="People" value={h.v} def={0.45} min={0.05} max={1} step={0.05} format={manyWords} onChange={(v) => setHand({ v })} testId="lights-people" hint="How many live there: from a few villages to city by city" />
          <div className="muted">Drag over the land. Lights come on where people would settle: by the coast, along rivers, on flat ground.</div>
        </>}
        {h.tool === 'town' && <>
          <Range label="People" value={townStep(h.people)} def={townStep(500_000)} min={0} max={TOWNS.length - 1} step={1} format={(v) => count(TOWNS[v])} onChange={(v) => setHand({ people: TOWNS[v] })} testId="lights-town-people" hint="How many live in it" />
          <div className="muted">Click where a town or a city shall shine. Click it again to give it another size.</div>
        </>}
        {h.tool === 'rub' && <>
          {size}
          <div className="muted">Drag over what shall stay dark. Your own cities stay lit.</div>
        </>}
        {!h.tool && <div className="muted">Paint where people live, or set each light by hand.</div>}
        {g.lights.waits && <div className="muted" data-testid="lights-wait">Finding where towns would stand on this land…</div>}
      </Part>
      <Part title="Light">
        <Range label="Brightness" value={g.settings.lights} def={d.lights} min={0} max={3} step={0.05} format={(v) => `× ${v.toFixed(2).replace(/\.?0+$/, '')}`} onChange={(v) => setGlobe({ lights: v })} testId="lights-bright" hint="How brightly all of them shine" />
        <Colour label="Colour" value={l.colour} def={LIGHT_COLOUR} onChange={(v) => tryLights(space.id, { colour: v }, 'Change the colour of the city lights')} testId="lights-colour" hint="The colour of the lights; the middles of the towns shine whiter" />
        <Range label="Land at night" value={l.land} def={PLAIN_LIGHTS.land} min={0} max={1} step={0.05} format={(v) => (v === 0 ? 'dark' : v <= 0.25 ? 'barely seen' : v <= 0.55 ? 'faint' : v <= 0.8 ? 'clear' : 'by a full moon')} onChange={(v) => tryLights(space.id, { land: v }, 'Change how the land is seen by night')} testId="lights-land" hint="How far the land round the lights is seen by night" />
      </Part>
      <button className="small" disabled={!l.people.length && !l.places.length} onClick={() => now({ people: [], places: [] }, 'Clear the lights you added')} title="Takes away what you painted, set and rubbed out; your cities stay. Undo brings it back" data-testid="lights-clear">Clear what I added</button>
    </div>
  );
}

// ---------------------------------------------------------------- the hand over the globe
const RAD = Math.PI / 180;
/** The place so many degrees from another, a way by the compass. */
function away(lon: number, lat: number, bearing: number, deg: number): [number, number] {
  const a = lat * RAD, d = deg * RAD, t = bearing * RAD, y = Math.asin(Math.sin(a) * Math.cos(d) + Math.cos(a) * Math.sin(d) * Math.cos(t));
  return [lon + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(a), Math.cos(d) - Math.sin(a) * Math.sin(y)) / RAD, y / RAD];
}
const pictureNow = (): Picture | null => { const g = lightsSeenNow(); return g && globePicture(g.at, g.W, g.H, g.k, g.at.key); };
/** How many dots apart a press and its release may be, to be a click; and how near to one a click is on a town (in dots). */
const STILL = 5, NEAR = 9;

export function GlobeLightsHand() {
  const h = useLightHand();
  return h.tool ? <InHand tool={h.tool} km={h.km} /> : null;
}
function InHand({ tool, km }: { tool: Tool; km: number }) {
  const ref = useRef<HTMLCanvasElement>(null), at = useRef<[number, number] | null>(null), map = lightsHere()?.map;
  useLightsSeen();
  useEscape(() => setHand({ tool: null }));
  // ([ and ]: a smaller or a larger brush, as the terrain's.)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.code !== 'BracketLeft' && e.code !== 'BracketRight')) return;
      e.preventDefault(); e.stopPropagation();
      const up = e.code === 'BracketRight' ? 1 : -1;
      setHand(tool === 'town' ? { people: TOWNS[Math.max(0, Math.min(TOWNS.length - 1, townStep(hand.people) + up))] } : { km: kmOf(Math.max(0, Math.min(STEPS, stepOf(hand.km) + 2 * up))) });
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [tool]);
  /** The brush as it lies on the ground under the pointer (a town: a small ring). */
  const draw = useRef(() => {});
  draw.current = () => {
    const c = ref.current, ctx = c?.getContext('2d'), pic = pictureNow(), k = Math.min(window.devicePixelRatio || 1, 2);
    if (!c || !ctx || !pic) return;
    const w = Math.round(pic.width * k), ht = Math.round(pic.height * k);
    if (c.width !== w || c.height !== ht) { c.width = w; c.height = ht; }
    ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, pic.width, pic.height);
    const p = at.current && pic.at(at.current[0], at.current[1]), planet = lightsHere();
    if (!p || !planet) return;
    ctx.beginPath();
    if (tool === 'town') ctx.arc(at.current![0], at.current![1], 7, 0, 2 * Math.PI);
    else {
      let on = false;
      for (let i = 0; i <= 96; i++) { const q = pic.on(away(p[0], p[1], i * 3.75, km / planet.km / RAD)); if (!q) on = false; else if (on) ctx.lineTo(q[0], q[1]); else { ctx.moveTo(q[0], q[1]); on = true; } }
    }
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)'; ctx.stroke();
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255, 214, 102, 0.9)'; ctx.setLineDash([5, 3]); ctx.stroke(); ctx.setLineDash([]);
  };
  useLayoutEffect(() => { draw.current(); });
  useEffect(() => {
    if (!map) return;
    let from: [number, number] | null = null;
    const place = (x: number, y: number) => pictureNow()?.at(x, y) ?? null;
    const go = (x: number, y: number) => { const p = place(x, y); if (p) strokeGoes(p[0], p[1]); };
    const end = () => strokeEnds((s) => store.execute((w) => {
      const l = lightsOf(w.get('map_space', map)), planet = lightsHere();
      return setLights(w, map, { people: [...l.people, s], ...(tool === 'rub' && planet ? { places: withoutUnder(l.places, s, planet.km) } : {}) }, tool === 'rub' ? 'Rub out city lights' : 'Paint city lights');
    }));
    globeHand({
      down: (x, y) => { from = [x, y]; at.current = from; if (tool !== 'town') { const planet = lightsHere(); if (planet && strokeBegins(map, planet.tell, hand.km, tool === 'rub' ? 0 : hand.v)) go(x, y); } draw.current(); },
      move: (x, y) => { at.current = [x, y]; if (from && tool !== 'town') go(x, y); draw.current(); },
      up: (x, y) => {
        const was = from;
        from = null;
        if (tool !== 'town') { end(); return; }
        const p = was && Math.hypot(x - was[0], y - was[1]) < STILL ? place(x, y) : null, side = place(x + NEAR, y), planet = lightsHere();
        if (!p || !planet) return;
        const near = Math.max(2, side ? Math.hypot((side[0] - p[0]) * Math.cos(p[1] * RAD), side[1] - p[1]) * RAD * planet.km : 0);
        store.execute((w) => setLights(w, map, { places: withPlace(lightsOf(w.get('map_space', map)).places, [p[0], p[1], hand.people], near, planet.km) }, 'Set a town’s lights'));
      },
      still: () => {},
      leaves: () => { at.current = null; draw.current(); },
      stops: () => { from = null; if (tool !== 'town') end(); },
      cursor: () => 'crosshair',
    });
    return () => { globeHand(null); if (from && tool !== 'town') end(); };
  }, [tool, map]);
  const pic = pictureNow();
  return <canvas ref={ref} className="globe-plan" style={{ left: 0, top: 0, width: pic?.width ?? 0, height: pic?.height ?? 0 }} data-testid="lights-hand" />;
}
