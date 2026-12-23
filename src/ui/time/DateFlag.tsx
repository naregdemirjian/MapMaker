// The date viewed on a timeline's years, on the Timeline page and on History's (D659, D692): a white plate with the date
// over the white line that runs down through the rows. Out of the years shown it stands at that end, and a click brings it in.
import { Icon } from '../components/Icon.tsx';
import { nameWidth } from '../label-width.ts';

/** The plate on years `w` wide: the date's place, the plate from `a` to `b`, and whether the date lies before the years (-1), after them (1) or in them. */
export interface Flag { x: number; a: number; b: number; out: -1 | 0 | 1; says: string }
export function flagAt(at: number, w: number, says: string): Flag {
  const x = Math.round(at), text = nameWidth(says, 12, 600), out = x < -1 ? -1 : x > w + 1 ? 1 : 0, wide = text + (out ? 28 : 16);
  const a = out < 0 ? 4 : out > 0 ? w - 4 - wide : Math.max(2, Math.min(w - wide - 2, x - wide / 2));
  return { x, a, b: a + wide, out, says };
}
export function DateFlag({ flag: f, bring, testId }: { flag: Flag; bring: () => void; testId: string }) {
  return f.out ? <button className={`tl-flag out${f.out < 0 ? '' : ' later'}`} onClick={bring} title="The date viewed lies outside these years. Click: bring it into view" data-testid={testId}><Icon name={f.out < 0 ? 'left' : 'right'} size={12} />{f.says}</button>
    : <><i className="tl-point" style={{ left: f.x }} /><span className="tl-flag" style={{ left: f.a, width: f.b - f.a }} data-testid={testId}>{f.says}</span></>;
}
