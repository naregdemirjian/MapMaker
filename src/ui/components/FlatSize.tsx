// (D8064) A flat map's size, in Properties, This map: its width and height as numbers, which side of the map stays put
// when one is typed, "Change the size", which puts handles on the map's frame (flat-size-tool.ts), what the land beyond
// the old edge is made as (D8068), and what lies outside a frame made smaller, with Trim (D8067).
import { useRef, useState } from 'react';
import { useStore } from '../store.ts';
import { flatOf, type FlatSettings } from '../../domain/flat.ts';
import { MOST_ACROSS, frameSized, outsideOf, outsideWords, trimFlat } from '../../domain/flat-size.ts';
import { NumberField } from '../inputs.tsx';
import { setSize, sizeAsk, sizeMaking, sizing, startSizing, stopSizing } from '../flat-size-tool.ts';

const SIDES = { '-1,1': 'the top left corner', '0,1': 'the top', '1,1': 'the top right corner', '-1,0': 'the left side', '0,0': 'the middle', '1,0': 'the right side', '-1,-1': 'the bottom left corner', '0,-1': 'the bottom', '1,-1': 'the bottom right corner' } as Record<string, string>;

export function FlatSize({ f, spaceId }: { f: FlatSettings; spaceId: string }) {
  const s = useStore();
  const [asked, setAsked] = useState<{ width: number; height: number } | null>(null), [, drawn] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), boxes = useRef<HTMLDivElement>(null), key = useRef({ at: 0, enter: false });
  const on = sizing(), u = f.unit, big = Math.max(f.width, f.height);
  // (flatcity-91) The size in the map's own unit, written beside the boxes, in km or miles once that large.
  const shown = u.id === 'm' && big >= 1000 ? { metres: 1000, short: 'km' } : u.id === 'ft' && big >= 1609.344 ? { metres: 1609.344, short: 'mi' } : { metres: u.metres, short: u.short };
  const most = Math.floor(MOST_ACROSS / shown.metres);
  // (A number dragged or stepped asks many times a second: the map is made that size once it rests. Two numbers typed
  // one after the other are one change: made at Enter, once the boxes are left, or once the typing rests.)
  const ask = (which: 'width' | 'height', metres: number) => {
    const size = { width: f.width, height: f.height, ...asked, [which]: metres };
    setAsked(size);
    clearTimeout(timer.current);
    const rest = () => {
      const el = document.activeElement;
      if (el instanceof HTMLInputElement && boxes.current?.contains(el) && !key.current.enter && Date.now() - key.current.at < 1200) { timer.current = setTimeout(rest, 100); return; }
      // (Enter is the end of it: the box lets go, and Ctrl+Z is the map's, not the number's.)
      if (key.current.enter && el instanceof HTMLInputElement && boxes.current?.contains(el)) el.blur();
      setAsked(null);
      const now = s.spaceId === spaceId ? flatOf(s.world?.get('map_space', spaceId)) : null;
      if (now) setSize(frameSized(now, size.width, size.height, sizeAsk.keep));
    };
    timer.current = setTimeout(rest, 250);
  };
  const size = (key: 'width' | 'height', label: string) => (
    <label>{label}<span className="with-unit"><NumberField min={0.01} max={most} value={Math.round((asked ?? f)[key] / shown.metres * 100) / 100} onCommit={(n) => { if (n > 0) ask(key, n * shown.metres); }} testId={`flat-${key}`} title={`At most ${most.toLocaleString('en')} ${shown.short}. What lies on the map stays where it is`} /> {shown.short}</span></label>
  );
  const out = s.world ? outsideWords(outsideOf(s.world, spaceId)) : '';
  return (
    <>
      <div className="flat-size" ref={boxes} onKeyDownCapture={(e) => { key.current = { at: Date.now(), enter: e.key === 'Enter' }; if (e.key === 'Escape' && sizing()) stopSizing(); }}>
        {size('width', 'Width')}
        {size('height', 'Height')}
        <span className="flat-keep" role="radiogroup" aria-label="What stays put when a size is typed" data-testid="flat-keep">
          {([1, 0, -1] as const).flatMap((y) => ([-1, 0, 1] as const).map((x) => {
            const now = sizeAsk.keep[0] === x && sizeAsk.keep[1] === y, name = SIDES[`${x},${y}`];
            return <button key={`${x},${y}`} type="button" role="radio" aria-checked={now} aria-label={name} className={now ? 'on' : ''} title={`When a size is typed, ${name} stays where it is`} onClick={() => { sizeAsk.keep = [x, y]; drawn((n) => n + 1); }} data-testid={`flat-keep-${x}-${y}`} />;
          }))}
        </span>
      </div>
      <button className={`small ${on ? 'on' : ''}`} onClick={() => (on ? stopSizing() : startSizing())} title={on ? 'Take the handles off the map (Esc)' : 'Handles at the sides and corners of the map: drag one to make the map larger or smaller there'} disabled={sizeMaking()} data-testid="flat-size-on-map">{sizeMaking() ? 'Making the new land…' : on ? 'Done' : 'Change the size'}</button>
      <p className="flat-outside"><span>New ground</span><span className="seg" role="radiogroup" aria-label="What the land past the old edge is, when the map grows" data-testid="flat-new-land">
        {([['same', 'More of the same land', 'When the map grows, its land goes on past the old edge. Rivers cut by the old edge are not carried on'], ['sea', 'Sea', 'When the map grows, the land at the old edge runs down to the sea']] as const).map(([id, name, title]) => <button key={id} type="button" role="radio" aria-checked={sizeAsk.land === id} className={`small ${sizeAsk.land === id ? 'on' : ''}`} title={title} onClick={() => { sizeAsk.land = id; drawn((n) => n + 1); }} data-testid={`flat-new-${id}`}>{name}</button>)}
      </span></p>
      {out && <p className="flat-outside" data-testid="flat-outside"><span>{out}</span><button className="small" onClick={() => s.execute((w) => trimFlat(w, spaceId))} title="Take out what lies wholly outside the map (what is locked stays). One step of Undo. Left alone, it is there again when the map grows" data-testid="flat-trim">Trim</button></p>}
    </>
  );
}
