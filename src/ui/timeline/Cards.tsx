// The cards of the Timeline page (D659, D685): an event with its name, its date, a little of what happens and the map at
// that date, where its row has the room. Elements of the page over the drawn rows; the mouse is the rows' own, but for
// the button that opens an event nothing is drawn in yet in History.
import { memo } from 'react';
import { fromStore } from '../../core-time/index.ts';
import { lastsSays, whenSays } from '../../domain/event-when.ts';
import { calendarNow } from '../calendar-now.ts';
import { Icon } from '../components/Icon.tsx';
import { MapPicture } from '../map-pictures.tsx';
import { cameraFor, eventsFrame, roundEvent } from '../page-facts.ts';
import { store } from '../store.ts';
import { beginsAt, CARDS, cardY, fits, type CardSize, type Row } from './rows.ts';
import { inSight, type RowsView } from './paint-rows.ts';
import type { Item } from './story.ts';

/** (Pixels.) The small pictures of the map. */
const PIC = { big: { w: 78, h: 58 }, small: { w: 54, h: 48 } } as const;
/** Cards are laid from a place near by, so that no place is ever too many pixels away for the browser. */
const NEAR = 4096;

/** The map once the event is over, round where it happened. */
function Picture({ id, size }: { id: string; size: CardSize }) {
  const round = roundEvent(id), { space, box } = eventsFrame(`event:${id}`, [id]), { w, h } = PIC[size];
  if (!round || !store.world!.get('map_space', space)) return null;
  return <MapPicture id={`event:${id}:card-${size}`} of={{ space, t: round.after, branch: store.branch, ...cameraFor(space, box, w, h), plain: { changed: id } }} w={w} h={h} />;
}

export interface CardFlags { drawn: boolean; /** Something of it can be seen on a map. */ pictured: boolean; chosen: boolean; faded: boolean; recorded: boolean; problem: boolean }

const Card = memo(function Card({ x, size, left, top, colour, parts, dx, f, pinned }: { x: Item; size: CardSize; left: number; top: number; colour: string; parts: readonly Item[]; dx: number; pinned: boolean; f: CardFlags; sig: string }) {
  const e = x.e, cal = calendarNow(), start = fromStore(e.start_day, e.start_ms), end = e.end_day === null ? null : fromStore(e.end_day, e.end_ms ?? 0), lasts = lastsSays(start, end), when = whenSays(start, end, cal, e.precision, size === 'small');
  const { w, h } = CARDS[size], text = e.description?.trim() ?? '', picture = f.pictured, draw = size === 'big' && !f.drawn;
  return (
    <div className={`tl-card ${size}${f.chosen ? ' sel' : ''}${f.faded ? ' faded' : ''}${f.recorded ? ' recording' : ''}${x.off ? ' off' : ''}${dx ? ' held' : ''}${pinned ? ' pinned' : ''}`} style={{ left, top, width: w, height: h, transform: dx ? `translateX(${dx}px)` : undefined }} data-event={e.id} data-testid={`tl-card-${x.name}`}>
      <i style={{ background: colour }} />
      <div className="tl-card-words">
        <div className="tl-card-name">{f.recorded && <Icon name="record" size={12} className="tl-card-rec" />}{x.key && <Icon name="star" size={12} className="tl-key" />}{f.problem && <span className="problem-mark">!</span>}{x.name}</div>
        <div className="tl-card-when"><span>{when}</span>{size === 'big' && lasts && <span>{`\u00a0· ${lasts}`}</span>}</div>
        {size === 'big' && (parts.length ? <div className="tl-card-parts">{parts.slice(0, parts.length > 2 ? 1 : 2).map((p) => <div key={p.id}>└ {p.name}</div>)}{parts.length > 2 && <div>└ {parts[1].name} and {parts.length - 2} more</div>}</div>
          : text && <div className="tl-card-text">{text}</div>)}
      </div>
      {picture ? <div className="tl-card-pic"><Picture id={e.id} size={size} />{size === 'small' && parts.length > 0 && <span>{parts.length} {parts.length === 1 ? 'part' : 'parts'}</span>}</div>
        : draw ? <button className="tl-card-draw plan-hide" tabIndex={-1} title="Draw it: opens it in History, ready to draw into" data-testid={`tl-draw-${x.name}`} onClick={() => store.drawInHistory(e.id)}><Icon name="edit" size={16} />Draw it</button> : null}
    </div>
  );
});

/** The cards in sight, those that began before the years in view at their left edge. `held`: what is moved, and by how much (pixels). */
export const Cards = memo(function Cards({ v, held, flags, sig }: { v: RowsView; held: ReadonlyMap<string, number> | null; flags: (x: Item) => CardFlags; /** Changes with whatever the cards show besides. */ sig: string }) {
  const rows = inSight(v).filter((r) => r.cards), base = Math.round(v.shift / NEAR) * NEAR;
  if (!rows.length) return null;
  const card = (r: Row, id: string, left: number, top: number, parts: readonly string[], pinned: boolean) => {
    const x = v.items.get(id), ch = v.chapters.get(r.id)!;
    return x && <Card key={`${r.id}|${id}`} x={x} size={r.look as CardSize} left={left} top={top} colour={v.colour(ch, x)} parts={partsOf(v.items, parts)} dx={held?.get(id) ?? 0} f={same(x, flags(x))} sig={sig} pinned={pinned} />;
  };
  return <>
    <div className="tl-cards" style={{ transform: `translate(${base - v.shift}px, ${-v.scroll}px)` }}>
      {rows.flatMap((r) => { const { w, h } = CARDS[r.look as CardSize]; return r.cards!.cards.filter((c) => !r.gone?.has(c.id) && fits(r, cardY(r, c.row), h) && beginsAt(r, c) - v.shift + w > -80 && c.a - v.shift < v.w + 80).map((c) => card(r, c.id, beginsAt(r, c) - base, r.y + cardY(r, c.row), c.parts, false)); })}
    </div>
    <div className="tl-cards" style={{ transform: `translateY(${-v.scroll}px)` }}>
      {rows.flatMap((r) => r.pins.filter((p) => p.card && fits(r, cardY(r, p.lane), CARDS[r.look as CardSize].h)).map((p) => card(r, p.id, 12, r.y + cardY(r, p.lane), NONE, true)))}
    </div>
  </>;
});
const NONE: readonly string[] = [], NO_PARTS: readonly Item[] = [];

// (The same list, and the same flags, while nothing of them changes: a card is drawn again only for what it shows.)
const kept = new WeakMap<object, readonly Item[]>();
function partsOf(items: ReadonlyMap<string, Item>, ids: readonly string[]): readonly Item[] {
  if (!ids.length) return NO_PARTS;
  const was = kept.get(ids), now = ids.map((id) => items.get(id)).filter((x): x is Item => !!x);
  if (was && was.length === now.length && was.every((x, i) => x === now[i])) return was;
  kept.set(ids, now);
  return now;
}
const flagged = new WeakMap<Item, CardFlags>();
function same(x: Item, f: CardFlags): CardFlags {
  const was = flagged.get(x);
  if (was && (Object.keys(f) as Array<keyof CardFlags>).every((k) => was[k] === f[k])) return was;
  flagged.set(x, f);
  return f;
}
