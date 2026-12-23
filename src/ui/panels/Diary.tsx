// The diary (D656, D680): what was made and changed, by day, in plain lines; a click goes there. On every thing's page, when it
// was made and last changed, with its own steps inside. Read out of the project's own steps (domain/diary.ts): nothing to keep up.
import { Fragment, useEffect, useMemo, useState } from 'react';
import { store, useStore } from '../store.ts';
import { clock, diaryDays, sayAgo, sayDay, sayLabels, sayTimes, WORK_NAMES, type DiaryLine, type Thing, type Work, type WorkKind } from '../../domain/diary.ts';
import { chapterWithin } from '../../domain/chapters.ts';
import { timesOf, workLog } from '../diary.ts';
import { kindWord } from './NamedParts.tsx';
import { nameOfThing, openThing } from '../things.ts';
import { openShot } from '../shot-actions.ts';
import { showOnMap } from '../go-there.ts';
import { asRow } from '../rows.ts';
import { PropGroup } from '../shell/Group.tsx';
import { Modal } from '../components/Dialogs.tsx';

/** What a thing is called now ('' : no longer there). */
function nameNow({ kind, id }: Thing): string {
  const w = store.world!;
  if (kind === 'period') return nameOfThing({ kind, id });
  if (kind === 'feature') { const f = w.get('feature', id); return f ? f.name || 'An area' : ''; }
  return w.get(kind === 'chapter' ? 'event_group' : kind === 'shot' ? 'sequence' : kind === 'map' ? 'map_space' : kind, id)?.name ?? '';
}
const MANY: Record<string, string> = { country: 'countries', city: 'cities', person: 'people' };
const wordOf = (t: Thing): string => (t.kind === 'map' ? 'map' : kindWord({ kind: t.kind, id: t.id }));

/** Where the work was done: its map, and the thing chosen on it at its own date. */
function goThere(t: Thing, line?: DiaryLine): void {
  const s = store, w = s.world!;
  if (t.kind === 'shot') { openShot(t.id); return; }
  if (s.mode === 'present') s.jumpTo('history');
  const maps = t.kind === 'map' ? [t] : line?.steps[line.steps.length - 1].touches.filter((x) => x.kind === 'map') ?? [];
  if (maps.length === 1 && maps[0].id !== s.spaceId && w.get('map_space', maps[0].id)) s.openMap(maps[0].id);
  if (t.kind === 'map') s.showMap();
  else if (t.kind === 'chapter' || t.kind === 'period') openThing({ kind: t.kind, id: t.id });
  else { showOnMap(t.kind, t.id); s.openPanel('properties'); }
}

const FEW = 4;
function Line({ line, self, went }: { line: DiaryLine; self?: Thing | null; went?: () => void }) {
  const w = store.world!, go = (t: Thing) => { goThere(t, line); went?.(); }, [whole, setWhole] = useState(false);
  const last = line.steps[line.steps.length - 1], at = <span className="diary-at muted">{clock(last.at)}</span>;
  if (line.began) return <div className="row diary-line" data-testid="diary-began">{at}<span className="diary-said">The project as it began <span className="muted">{line.steps.length} steps</span></span></div>;
  if (line.made) {
    const there = line.made.filter((t) => nameNow(t)), word = there.length && there.every((t) => wordOf(t) === wordOf(there[0])) ? MANY[wordOf(there[0])] ?? `${wordOf(there[0])}s` : 'things';
    const into = line.into ? w.get('event_group', line.into)?.name : undefined;
    if (there.length > 1) return (
      <div className="row diary-line" data-testid="diary-made">{at}<span className="diary-said">Made {there.length} {word}{into ? ` in “${into}” ` : ' '}<span className="muted">
        {there.slice(0, whole ? undefined : FEW).map((t, i) => <Fragment key={t.id}>{i > 0 && ', '}<button className="link" data-looks="" onClick={() => go(t)}>{nameNow(t)}</button></Fragment>)}
        {there.length > FEW && !whole && <>{' and '}<button className="link" data-looks="" title={there.slice(FEW).map(nameNow).join(', ')} onClick={() => setWhole(true)} data-testid="diary-made-more">{there.length - FEW} more</button></>}
      </span></span></div>
    );
  }
  const about = line.about ?? null, name = about ? nameNow(about) : '', own = !!about && about.kind === self?.kind && about.id === self.id, words = sayLabels(line.steps, name);
  if (!name || own) return <div className="row diary-line" title={words} data-testid="diary-line">{at}<span className="diary-said">{words}</span></div>;
  return (
    <div {...asRow} data-looks="" className="row diary-line" onClick={() => go(about!)} title={`${words}\nClick: go there`} data-testid="diary-line">
      {at}<span className="diary-said">{name} <span className="muted">{words}</span></span>
    </div>
  );
}

/** The days, the newest first; the older ones as they are asked for. */
export function DiaryDays({ of, self, work, first, went }: { of?: readonly Thing[] | null; self?: Thing | null; work?: Work | ''; first: number; went?: () => void }) {
  const log = workLog(), [most, setMost] = useState(first), now = Date.now();
  const days = useMemo(() => diaryDays(log, { work, of }), [log, log.version, work, of?.map((t) => t.id).join()]);
  useEffect(() => setMost(first), [work, first]);
  let left = most;
  const lines = days.reduce((n, d) => n + d.lines.length, 0);
  if (!lines) return <p className="muted" data-testid="diary-empty">{log.complete ? 'Nothing yet.' : 'Reading…'}</p>;
  return (
    <div className="diary">
      {days.map((d) => {
        const shown = d.lines.slice(0, Math.max(0, left));
        left -= d.lines.length;
        return shown.length ? <section key={d.key} data-testid="diary-day"><h4>{sayDay(d.at, now)}</h4>{shown.map((l) => <Line key={l.key} line={l} self={self} went={went} />)}</section> : null;
      })}
      {lines > most && <button className="small page-more" data-looks="" onClick={() => setMost(most + first * 3)} data-testid="diary-earlier">Earlier</button>}
      {lines <= most && !log.complete && <p className="muted">Reading what came before…</p>}
    </div>
  );
}

/** What belongs to a thing: a chapter's diary is also that of the chapters inside it and their events. */
function withIts(t: Thing): Thing[] {
  const w = store.world!;
  if (t.kind !== 'chapter' || !w.get('event_group', t.id)) return [t];
  const within = chapterWithin(w, t.id);
  return [...[...within].map((id): Thing => ({ kind: 'chapter', id })), ...w.rows('event_group_member').filter((m) => within.has(m.group_id)).map((m): Thing => ({ kind: 'event', id: m.event_id }))];
}

/** At the foot of a thing's page: when it was last changed; opened, its own steps by day. */
export function ItsDiary({ kind, id }: { kind: WorkKind; id: string }) {
  const s = useStore(), t = timesOf(kind, id), open = s.collapsed.includes('prop:thing:diary');
  if (!t) return null;
  const now = Date.now(), since = workLog().complete ? workLog().steps[0] : undefined, one = t.made?.seq === t.changed.seq;
  return (
    <PropGroup id="thing:diary" title="Diary" folded action={<span className="muted prop-said" title={sayTimes(t, now, since)} data-testid="its-times">{one ? 'made' : 'changed'} {sayAgo(t.changed.at, now)}</span>}>
      {open && <DiaryDays key={id} of={withIts({ kind, id })} self={{ kind, id }} first={12} />}
    </PropGroup>
  );
}

/** The whole project's diary, or that of one thing, in a window (File › Diary…). */
export function DiaryDialog() {
  const s = useStore(), of = s.diaryOf && nameNow(s.diaryOf) ? s.diaryOf : null, log = workLog(), [work, setWork] = useState<Work | ''>('');
  const has = useMemo(() => (Object.keys(WORK_NAMES) as Work[]).filter((k) => log.steps.some((x) => !x.undone && x.works.includes(k))), [log, log.version]);
  const close = () => s.set({ dialog: null, diaryOf: null });
  return (
    <Modal title={of ? `Diary of “${nameNow(of)}”` : 'Diary'} onClose={close} wide testId="diary">
      {of ? <p><button className="link" onClick={() => s.set({ diaryOf: null })} data-testid="diary-all">The whole project's diary</button></p>
        : has.length > 1 && <div className="seg diary-kinds" role="group" aria-label="What to show">
          {(['', ...has] as Array<Work | ''>).map((k) => <button key={k} className={`small ${work === k ? 'on' : ''}`} aria-pressed={work === k} onClick={() => setWork(k)} data-testid={`diary-kind-${k || 'all'}`}>{k ? WORK_NAMES[k] : 'Everything'}</button>)}
        </div>}
      <DiaryDays key={of?.id ?? ''} of={of && withIts(of)} self={of} work={of ? '' : work} first={60} went={close} />
    </Modal>
  );
}
