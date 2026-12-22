// The small bar under an example (D7003): play and pause, again and again, a slider through it that follows the hand,
// the time, the speed. For any example on the stage, and for an event's change played on the map.
import { useEffect, useSyncExternalStore } from 'react';
import { store } from '../store.ts';
import { SPEEDS, type StageClock } from '../stage-clock.ts';
import { Icon } from './Icon.tsx';
import { planning } from '../plan/turn.ts';

const SPEED_NAMES: Record<number, string> = { 0.25: '¼×', 0.5: '½×', 1: '1×', 2: '2×' };

export function LoopBar({ clock }: { clock: StageClock }) {
  useSyncExternalStore(clock.subscribe, () => `${clock.at}|${clock.length}|${clock.playing}|${clock.loop}|${clock.speed}|${clock.held}|${clock.ready}`);
  const { length, shown, playing } = clock;
  return (
    <div className="loop-bar plan-away" data-testid="loop-bar">
      {clock.ready < 1 && <span className="loop-ready" data-testid="loop-ready">Much to draw: smooth in a moment, {Math.floor(clock.ready * 100)} %</span>}
      <button className="primary icon-only" onClick={() => clock.play(!playing)} title={playing ? 'Pause' : 'Play'} aria-label={playing ? 'Pause' : 'Play'} data-testid="loop-play"><Icon name={playing ? 'pause' : 'play'} size={14} /></button>
      <button className={`small ${clock.loop ? 'on' : ''}`} onClick={() => clock.setLoop(!clock.loop)} aria-pressed={clock.loop} title="Again and again" data-testid="loop-loop"><Icon name="again" size={12} /> Loop</button>
      <input type="range" min={0} max={length} step={length / 1000} value={shown} aria-label="Through it" title="Drag through it"
        onPointerDown={() => clock.hold(true)} onPointerUp={() => clock.hold(false)} onPointerCancel={() => clock.hold(false)} onChange={(e) => { if (!clock.held) clock.play(false); clock.to(Number(e.target.value)); }} data-testid="loop-slider" />
      <span className="loop-time muted" data-testid="loop-time">{clock.says ? clock.says(shown) : `${shown.toFixed(1)} s of ${length.toFixed(1)}`}</span>
      <select value={clock.speed} onChange={(e) => clock.setSpeed(Number(e.target.value))} title="Its speed here (a film plays it at 1×)" aria-label="Speed" data-testid="loop-speed">{SPEEDS.map((n) => <option key={n} value={n}>{SPEED_NAMES[n]}</option>)}</select>
    </div>
  );
}

/** The bar over the map, which it runs: the map is drawn again as the time passes. */
export function MapLoop({ clock }: { clock: StageClock }) {
  useEffect(() => {
    // (D7007) A map slow to draw leaves the page time between two pictures, so that every press is heard.
    let raf = 0, before = performance.now(), told = 0, free = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const t = performance.now();
      if (told) { free = t - told > 40 ? t + Math.min(150, (t - told) / 2) : 0; told = 0; }
      const dt = Math.min(0.1, (now - before) / 1000);
      before = now;
      if (!document.hidden && !planning()) clock.tick(dt);
    };
    raf = requestAnimationFrame(frame);
    let was = clock.shown;
    const off = clock.subscribe(() => { if (clock.shown !== was && (performance.now() >= free || !clock.playing)) { was = clock.shown; told = performance.now(); store.notifyLive(); } });
    return () => { cancelAnimationFrame(raf); off(); store.notifyLive(); };
  }, [clock]);
  return <LoopBar clock={clock} />;
}
