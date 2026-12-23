// Find (D656, D681): one box for everything, in every room and on either side of the window (Ctrl+K, Ctrl+F). The best first,
// each with a small picture and the words it was found by; narrowed by when, what, who, where; a search kept as a list of the
// project's own; what the app finds loose. What is chosen is gone to on the map without leaving the room, and the bar at the
// top then goes on to the next of what was found.
import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { askSays, asks as isAsked, FIND_KINDS, KIND_WORDS, LOOSE_WORDS, narrows, plainAsk, removeList, saveList, savedLists, type Ask, type FindKind, type Found, type LooseKind } from '../../domain/find.ts';
import { asideNow, leaveAsIs, LOOSE_KINDS } from '../../domain/loose.ts';
import { newId } from '../../world-model/world.ts';
import { setStatus, statusStamp, type StatusKind } from '../../domain/status.ts';
import { chartItems } from '../charts/charts.ts';
import { viewItems } from '../saved-views.ts';
import { groupItems, openHere, openMenu, pinItem } from '../components/ContextMenu.tsx';
import { Icon } from '../components/Icon.tsx';
import { useInView } from '../in-view.ts';
import { keyWords, useWindowKeys } from '../keys.ts';
import { useLand } from '../land.ts';
import { useSides } from '../plan/turn.ts';
import { statusItem } from '../status.tsx';
import { store, useStore, type MenuItem } from '../store.ts';
import { extrasFor, readToday, skyWords, type Extra } from './extras.ts';
import { andBack, answersKey, choose, closeFind, endRun, findNow, goThere, lastSeen, looseNow, looseOpen, onlyItsPage, openFind, pageOf, recentAsks, sameAsk, stepRun, useFinding, useRun, whenRead, type Finding } from './find.ts';
import { Filters } from './Filters.tsx';
import { FoundSaid, NameLit, pictured } from './rows.tsx';

/** What was found under one heading. */
interface Group { key: string; text: string; as: FindKind | null; found: Found[]; extras: Extra[] }
type Row = { key: string; h: number } & ({ is: 'head'; g: Group } | { is: 'found'; f: Found } | { is: 'extra'; x: Extra } | { is: 'all'; g: Group });
const H = { head: 32, tall: 80, plain: 60, low: 44, all: 32 };
/** Of several kinds, so many of each at first. */
const FEW = 5;

const READY: Array<{ key: string; name: string; ask: Ask }> = [
  { key: 'undrawn', name: 'Still to draw', ask: { status: 'undrawn' } }, { key: 'check', name: 'To check', ask: { status: 'check' } }, { key: 'draft', name: 'Drafts', ask: { status: 'draft' } },
  { key: 'week', name: 'Changed this week', ask: { changed: 'week', sort: 'changed' } },
];

export function FindWindow() {
  const { work, plan } = useFinding();
  return store.world ? <>{work && <Window key={work.n} f={work} plan={false} />}{plan && <Window key={plan.n} f={plan} plan />}</> : null;
}

function Window({ f: { ask: first }, plan }: { f: Finding; plan: boolean }) {
  const s = useStore(), w = s.world!, [ask, setAsk] = useState<Ask>(first), asked = useDeferredValue(ask), words = asked.words?.trim() ?? '';
  const land = useLand(), view = useInView(ask.where === 'view'), [read, setRead] = useState(0), [hand, setHand] = useState(0), [name, setName] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null), box = useRef<HTMLDivElement>(null), close = () => closeFind(ask);
  useEffect(() => { input.current?.focus(); input.current?.select(); }, []);
  useEffect(() => { if (ask.words?.trim()) readToday(() => setRead((n) => n + 1)); }, [ask.words]);
  useWindowKeys((e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return true; }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[fk]$/i.test(e.key)) { e.preventDefault(); input.current?.focus(); input.current?.select(); return true; }
    return false;
  }, useSides().on === plan);
  /** What is asked changed: the first of what answers in hand, the keyboard back in the box. */
  const write = () => input.current?.focus({ preventScroll: true }), change = (a: Ask) => { setAsk(a); setHand(0); write(); };

  const key = `${answersKey(land, view)}|${read}`;
  const groupsOf = (a: Ask): Group[] => {
    if (!isAsked(a)) {
      const l = lastSeen(8);
      return [{ key: 'opened', text: 'Opened last', as: null, found: l.opened, extras: [] }, { key: 'changed', text: 'Changed last', as: null, found: l.changed, extras: [] }].filter((g) => g.found.length);
    }
    const found = findNow(a, land, view), by = new Map<FindKind, Found[]>(), beside = a.words?.trim() && !narrows(a) ? extrasFor(a.words) : { first: [], after: [] };
    for (const x of found) { const l = by.get(x.as); if (l) l.push(x); else by.set(x.as, [x]); }
    // (By the best of each, where words are looked for; else always in the same order.)
    const order = a.words?.trim() && !a.sort ? [...by.keys()] : FIND_KINDS.filter((k) => by.has(k)), more = (l: Extra[]): Group[] => { const m = new Map<string, Extra[]>(); for (const x of l) { const had = m.get(x.group); if (had) had.push(x); else m.set(x.group, [x]); } return [...m].map(([text, extras]) => ({ key: text, text, as: null, found: [], extras })); };
    return [...more(beside.first), ...order.map((as): Group => ({ key: as, text: KIND_WORDS[as].many, as, found: by.get(as)!, extras: [] })), ...more(beside.after)];
  };
  const rowsOf = (groups: Group[]): Row[] => groups.flatMap((g): Row[] => {
    const cut = !!g.as && groups.length > 1 && g.found.length > FEW + 1;
    return [{ is: 'head', key: `head:${g.key}`, h: H.head, g }, ...g.extras.map((x): Row => ({ is: 'extra', key: x.key, h: H.low, x })), ...(cut ? g.found.slice(0, FEW) : g.found).map((f): Row => ({ is: 'found', key: `${f.kind}:${f.id}`, h: pictured(f) ? H.tall : f.kind === 'relation' || f.kind === 'layer' ? H.low : H.plain, f })), ...(cut ? [{ is: 'all' as const, key: `all:${g.key}`, h: H.all, g }] : [])];
  });
  const at = useMemo(() => {
    const groups = groupsOf(asked), rows = rowsOf(groups), tops = [0], picks: number[] = [];
    rows.forEach((r, i) => { tops.push(tops[i] + r.h); if (r.is !== 'head') picks.push(i); });
    return { groups, rows, tops, picks, pics: rows.some((r) => r.h === H.tall), n: groups.reduce((n, g) => n + g.found.length + g.extras.length, 0) };
  }, [asked, key]);
  const { groups, rows, tops, picks, pics } = at, room = pics && <span className="find-pic none" />, inHand = Math.min(hand, picks.length - 1);

  // Only the lines in sight are drawn.
  const [win, setWin] = useState<[number, number]>([0, 14]), rowAt = (y: number) => { let lo = 0, hi = rows.length; while (lo < hi) { const m = (lo + hi) >> 1; if (tops[m + 1] <= y) lo = m + 1; else hi = m; } return lo; };
  const measure = () => { const el = box.current; if (!el) return; const a = Math.max(0, rowAt(el.scrollTop) - 4), b = Math.min(rows.length, rowAt(el.scrollTop + el.clientHeight) + 6); if (a !== win[0] || b !== win[1]) setWin([a, b]); }, again = useRef(measure);
  again.current = measure;
  useLayoutEffect(() => { if (box.current) box.current.scrollTop = 0; }, [asked]);
  useLayoutEffect(() => again.current(), [at]);
  useEffect(() => { const ro = new ResizeObserver(() => again.current()); ro.observe(box.current!); return () => ro.disconnect(); }, []);
  const take = (i: number) => {
    const n = Math.max(0, Math.min(picks.length - 1, i)), el = box.current, r = picks[n];
    setHand(n);
    if (!el || r === undefined) return;
    const top = n === 0 ? 0 : tops[r], foot = tops[r + 1];
    if (top < el.scrollTop) el.scrollTop = top; else if (foot > el.scrollTop + el.clientHeight) el.scrollTop = foot - el.clientHeight;
  };

  const lists = plan ? [] : savedLists(w), its = [...READY, ...lists].find((l) => sameAsk(l.ask, ask)), says = (a: Ask) => a.words?.trim() && !narrows(a) ? a.words.trim() : [...READY, ...lists].find((l) => sameAsk(l.ask, a))?.name ?? askSays(a, w, (t) => w.get('event_type', t)?.name ?? '?');
  const go = (r: Row | undefined, page = false, of = groups, a = asked) => {
    if (!r || r.is === 'head') return;
    if (r.is === 'all') { change({ ...a, kind: r.g.as! }); return; }
    if (r.is === 'extra') { closeFind(a); r.x.go(); return; }
    if (page) { if (!plan && pageOf(r.f)) { closeFind(a); onlyItsPage(r.f); } return; }
    closeFind(a);
    const list = of.flatMap((g) => g.found);
    if (isAsked(a)) choose(list.map(({ kind, id }) => ({ kind, id })), list.indexOf(r.f), plainAsk(a), says(a)); else { endRun(); andBack(() => goThere(r.f)); }
  };
  const keyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') take(inHand + 1);
    else if (e.key === 'ArrowUp') take(inHand - 1);
    else if (e.key === 'PageDown') take(inHand + 6);
    else if (e.key === 'PageUp') take(inHand - 6);
    else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      // (Typed so fast that what is shown still answers the words before: what answers these is chosen from.)
      if (ask !== asked) { const now = groupsOf(ask); go(rowsOf(now).find((r) => r.is !== 'head'), e.altKey, now, ask); } else go(rows[picks[inHand]], e.altKey);
    } else return;
    e.preventDefault();
  };
  const menu = (f: Found): MenuItem[] => {
    const said = f.kind !== 'relation' && f.kind !== 'layer' && f.kind !== 'chart' && f.kind !== 'view', row = rows.find((r) => r.is === 'found' && r.f === f), left = asked.loose && looseNow()[asked.loose].filter((l) => l.on === f.kind && l.id === f.id);
    return [
      { label: 'Go there', shortcut: 'Enter', testId: 'find-go', run: () => go(row) },
      ...(!plan && f.kind === 'view' ? viewItems(f.id).slice(1) : !plan && f.kind === 'chart' ? chartItems(f.id, false) : []),
      ...(!plan && pageOf(f) ? [{ label: 'Only its page', shortcut: 'Alt+Enter', testId: 'find-page', run: () => go(row, true) }] : []),
      ...(plan ? [] : [
        ...(said || f.kind === 'event' ? ['divider' as const] : []),
        ...(said ? [statusItem(f.kind as StatusKind, [f.id])] : []),
        ...(f.kind === 'event' && w.rows('event_group').length ? [{ label: 'Chapters…', testId: 'find-chapters', run: () => openHere(() => groupItems(store.world!, [f.id], true), 'Chapters') }] : []),
        ...(f.kind === 'entity' || f.kind === 'feature' ? [pinItem(w, f.kind, [f.id])] : []),
        ...(left && left.length ? [{ label: 'Leave it as it is', testId: 'find-leave', run: () => s.execute((wd) => leaveAsIs(wd, left.map((l) => l.key), true, `“${f.name}”`)) }] : []),
      ]),
    ];
  };

  // What the lists at the left count, once the window stands.
  const [counted, setCounted] = useState(false);
  useEffect(() => { const t = setTimeout(() => setCounted(true), 40); return () => clearTimeout(t); }, []);
  const counts = useMemo(() => {
    if (!counted || plan) return null;
    return { of: new Map([...READY, ...lists.map((l) => ({ key: l.id, ask: l.ask }))].map((l) => [l.key, l.ask.where === 'view' ? null : findNow(l.ask, land, null).length])), loose: new Map(LOOSE_KINDS.map((k) => [k, new Set(looseOpen(k).map((l) => l.id)).size])), aside: LOOSE_KINDS.filter((k) => looseNow()[k].length > looseOpen(k).length) };
  }, [counted, key]);
  const line = (k: string, label: string, a: Ask, n: number | null | undefined, more: { onContextMenu?: (e: React.MouseEvent) => void; testId?: string; title?: string } = {}) => (
    <div key={k} role="option" aria-selected={sameAsk(a, ask)} className={`row one-line${sameAsk(a, ask) ? ' sel' : ''}`} title={more.title ?? label} onClick={() => change(a)} onContextMenu={more.onContextMenu} data-testid={more.testId ?? `find-list-${label}`}><span className="row-name">{label}</span>{!!n && <span className="row-count muted">{n.toLocaleString()}</span>}</div>
  );
  const keepList = () => { const id = newId('list'), called = says(ask); s.execute((wd) => saveList(wd, { id, name: called.slice(0, 80), ask })); setName(id); };
  const recents = recentAsks(), loose = asked.loose, nothing = !at.n, sig = `${key}|${statusStamp(w)}`, wrong = !!ask.when?.trim() && !whenRead(ask.when);

  return (
    <div className={`modal-back find-back ${plan ? 'plan-only' : 'plan-away'}`} onPointerDown={(e) => e.target === e.currentTarget && close()}>
      {/* (The keyboard stays in the box: a press on anything here that is no box of its own leaves it there.) */}
      <div className="modal find" role="dialog" aria-label="Find" data-testid="find" onMouseDown={(e) => { if (!(e.target as HTMLElement).closest('input, .find-list')) e.preventDefault(); }}>
        <div className="find-head">
          <Icon name="search" size={16} />
          <input ref={input} value={ask.words ?? ''} placeholder={`Find anything: names, earlier names, texts, who takes part${skyWords()}`} aria-label="Search" onChange={(e) => { setAsk({ ...ask, words: e.target.value }); setHand(0); }} onKeyDown={keyDown} data-testid="search" />
          {ask.words && <button className="icon-only" aria-label="Clear the search" title="Clear" onClick={() => change({ ...ask, words: undefined })} data-testid="search-clear"><Icon name="close" size={14} /></button>}
          {!plan && isAsked(ask) && !its && <button className="small" onClick={keepList} title="Keeps what is asked now in the project: the list always shows what answers it then" data-testid="find-keep">Save as a list</button>}
          <button className="icon-only" onClick={close} aria-label="Close" title={keyWords('Close (Esc)')} data-testid="find-close"><Icon name="close" /></button>
        </div>
        <Filters ask={ask} change={change} back={write} land={land} answers={(without) => findNow({ ...ask, ...without }, land, view)} />
        <div className="find-body">
          <nav className="find-side" aria-label="Lists">
            {!plan && <>
              <h4>Lists</h4>
              {READY.map((l) => line(l.key, l.name, l.ask, counts?.of.get(l.key)))}
              {lists.map((l) => (name === l.id
                ? <input key={l.id} className="find-name-list" autoFocus defaultValue={l.name} aria-label="The list's name" onFocus={(e) => e.target.select()} data-testid="find-list-name"
                  onKeyDown={(e) => { if (e.key !== 'Enter' && e.key !== 'Escape') return; e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') e.currentTarget.value = l.name; e.currentTarget.blur(); }}
                  onBlur={(e) => { const v = e.target.value.trim(); setName(null); if (v && v !== l.name) s.execute((wd) => saveList(wd, { ...l, name: v })); input.current?.focus(); }} />
                : line(l.id, l.name, l.ask, counts?.of.get(l.id), { title: `${l.name}: ${askSays(l.ask, w, (t) => w.get('event_type', t)?.name ?? '?')}`, onContextMenu: (e) => openMenu(e, [
                  { label: 'Rename', testId: 'find-list-rename', run: () => setName(l.id) },
                  { label: 'Ask what is asked now', testId: 'find-list-change', disabled: !isAsked(ask) || sameAsk(l.ask, ask), run: () => s.execute((wd) => saveList(wd, { ...l, ask })) },
                  'divider', { label: 'Delete the list', danger: true, testId: 'find-list-delete', run: () => s.execute((wd) => removeList(wd, l.id)) },
                ], l.name) })))}
              <h4 title="What looks left over. Shown here only; each can be left as it is">Loose ends</h4>
              {counts && LOOSE_KINDS.filter((k) => counts.loose.get(k) || counts.aside.includes(k) || ask.loose === k).map((k) => line(k, LOOSE_WORDS[k].name, { loose: k }, counts.loose.get(k), { title: LOOSE_WORDS[k].says, testId: `find-loose-${k}` }))}
              {counts && !LOOSE_KINDS.some((k) => counts.loose.get(k) || counts.aside.includes(k)) && <div className="muted find-none">None.</div>}
            </>}
            {recents.length > 0 && <div data-testid="search-recent"><h4>Searched last</h4>{recents.map((a, i) => line(`r${i}`, says(a), a, null, { testId: 'search-recent-item' }))}</div>}
          </nav>
          <div className="find-main">
            {loose && <About kind={loose} found={groups.flatMap((g) => g.found)} />}
            <div className="found-rows" ref={box} onScroll={measure} role="listbox" aria-label="What was found" data-testid="search-results">
              <div style={{ height: tops[win[0]] ?? 0 }} />
              {rows.slice(win[0], win[1]).map((r, k) => {
                const i = win[0] + k, n = picks.indexOf(i), on = n === inHand, press = { onClick: (e: React.MouseEvent) => go(r, e.altKey), onPointerMove: () => { if (n !== hand) setHand(n); } };
                if (r.is === 'head') return (
                  <div key={r.key} className="find-group" style={{ height: r.h }}>{r.g.as && groups.length > 1 ? <button className="link" onClick={() => change({ ...ask, kind: r.g.as! })} title={`Only ${r.g.text.toLowerCase()}`}>{r.g.text}</button> : <span>{r.g.text}</span>}
                    {r.g.as && <span className="muted">{r.g.found.length.toLocaleString()}</span>}<span className="spacer" />
                    {!plan && r.g.found.length > 1 && r.g.as && canChoose(r.g.found[0]) && <button className="link" onClick={() => { closeFind(ask); chooseAll(r.g.found); }} title="Choose all of them, for what can be done to several at once" data-testid={`find-choose-${r.g.key}`}>Choose all {r.g.found.length.toLocaleString()}</button>}</div>
                );
                if (r.is === 'all') return <div key={r.key} role="option" aria-selected={on} className={`found-row find-all${on ? ' on' : ''}`} style={{ height: r.h }} {...press} data-testid="search-show-all">{room}All {r.g.found.length.toLocaleString()} {r.g.text.toLowerCase()}</div>;
                if (r.is === 'extra') return (
                  <div key={r.key} role="option" aria-selected={on} className={`found-row${on ? ' on' : ''}`} style={{ height: r.h }} {...press} data-testid="search-result">
                    {room}<span className="find-said"><span className="find-name"><b className="cut"><NameLit name={r.x.title} words={words} /></b></span><span className="muted find-line cut">{[r.x.what, r.x.context].filter(Boolean).join(' · ')}</span></span>
                  </div>
                );
                return (
                  <div key={r.key} role="option" aria-selected={on} className={`found-row${on ? ' on' : ''}`} style={{ height: r.h }} {...press} onContextMenu={(e) => { setHand(n); openMenu(e, menu(r.f), r.f.name); }} data-testid="search-result" data-kind={r.f.as}>
                    <FoundSaid sig={sig} f={r.f} words={words} pics={pics} ago={!!asked.changed || asked.sort === 'changed'} note={loose === 'colour' ? alike(r.f.id) : undefined} />
                    {!plan && <span className="find-tools">
                      {pageOf(r.f) && <button className="small" onClick={(e) => { e.stopPropagation(); go(r, true); }} title={keyWords('Only its page: the map stays where it is (Alt+Enter)')} data-testid="find-its-page">Its page</button>}
                      <button className="small icon-only" aria-label="More" title="More" onClick={(e) => { e.stopPropagation(); openMenu(e, menu(r.f), r.f.name); }} data-testid="find-more"><Icon name="more" size={14} /></button>
                    </span>}
                  </div>
                );
              })}
              <div style={{ height: tops[rows.length] - (tops[Math.min(win[1], rows.length)] ?? 0) }} />
              {nothing && isAsked(asked) && <div className="find-nothing muted" data-testid="find-nothing">
                {wrong ? `“${ask.when}” is not a date this calendar can read.` : loose ? 'Nothing left.' : words && !narrows(asked) ? 'Nothing found among the countries, places, people, events, chapters, shots, maps, notes and commands.' : asked.where === 'view' && !view ? 'Looking at the map…' : 'Nothing answers all of this.'}
                {!!words && narrows(asked) && <button className="link" onClick={() => change({ words: ask.words })} data-testid="find-wider">Look for “{words}” everywhere</button>}
              </div>}
              {nothing && !isAsked(asked) && <div className="find-nothing muted">Type a name, or a word of a text.</div>}
            </div>
          </div>
        </div>
        <div className="find-foot muted"><span>{keyWords(plan ? '↑↓ choose · Enter: go there' : '↑↓ choose · Enter: go there · Alt+Enter: only its page · F3 then goes on to the next')}</span><span className="spacer" />{isAsked(asked) && !nothing && <span data-testid="find-count">{at.n.toLocaleString()} found</span>}</div>
      </div>
    </div>
  );
}

/** Whether several of them can be chosen at once, for the pages of several things. */
const canChoose = (f: Found): boolean => f.kind === 'event' || f.kind === 'entity' || f.kind === 'feature';
function chooseAll(found: readonly Found[]): void {
  const kind = found[0].kind as 'event' | 'entity' | 'feature', ids = found.map((f) => f.id);
  store.set({ selection: { kind, id: ids[0] }, multi: { kind, ids }, ...(store.mode === 'present' ? {} : { mode: 'world' }) });
  store.openPanel('properties');
}
/** The others of one country's colour. */
function alike(id: string): string {
  const w = store.world!, of = looseOpen('colour').filter((l) => l.id === id).map((l) => w.get('entity', l.with!)?.name).filter(Boolean);
  return of.length ? `The same colour as ${of.join(', ')}` : '';
}

/** Over one kind of loose ends: what they are, and what can be done with all of them. */
function About({ kind, found }: { kind: LooseKind; found: readonly Found[] }) {
  const s = store, w = s.world!, all = looseNow()[kind], open = new Set(looseOpen(kind).map((l) => l.key)), left = all.filter((l) => !open.has(l.key)), whole = asideNow(w).has(kind), n = found.length;
  const names = (l: (typeof all)[number]) => [l.id, ...(l.with ? [l.with] : [])].map((id) => (l.on === 'event' ? w.get('event', id) : w.get('entity', id))?.name ?? '?').join(' and '), once = new Map(left.map((l) => [l.key, l]));
  return (
    <div className="find-about" data-testid="find-about">
      <span className="muted">{LOOSE_WORDS[kind].says}.</span>
      <span className="find-about-do">
        {kind === 'noland' && n > 0 && <button className="small" onClick={() => s.execute((wd) => setStatus(wd, 'event', found.map((f) => f.id), 'none'))} title="They no longer count as still to draw; undone with Undo" data-testid="find-mark-none">{n === 1 ? 'Mark it' : `Mark all ${n.toLocaleString()}`} “nothing to draw”</button>}
        {n > 0 && <button className="small" onClick={() => s.execute((wd) => leaveAsIs(wd, [kind], true, LOOSE_WORDS[kind].name.toLowerCase()))} title="This kind is not shown again, nor new ones of it, until you bring it back" data-testid="find-leave-all">Leave all as they are</button>}
        {whole ? <button className="small" onClick={() => s.execute((wd) => leaveAsIs(wd, [kind], false, LOOSE_WORDS[kind].name.toLowerCase()))} data-testid="find-bring-back">Bring them back</button>
          : once.size > 0 && <button className="small" onClick={(e) => openMenu(e, [{ heading: 'Bring back' }, ...[...once.values()].map((l): MenuItem => ({ label: names(l), run: () => s.execute((wd) => leaveAsIs(wd, [l.key], false, `“${names(l)}”`)) }))], 'Left as they are')} data-testid="find-left">{once.size.toLocaleString()} left as {once.size === 1 ? 'it is' : 'they are'}<Icon name="down" size={12} /></button>}
      </span>
    </div>
  );
}

/**
 * The box in the bar at the top: a click or a key opens the window; with something chosen out of what it found, what was
 * looked for and which of them this is, and on to the next.
 */
export function FindBox() {
  const run = useRun(), finding = useFinding(), open = finding[useSides().on ? 'plan' : 'work'];
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'F3' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); if (!stepRun(e.shiftKey ? -1 : 1)) openFind(); return; }
      if (!(e.ctrlKey || e.metaKey) || e.altKey || !/^[fk]$/i.test(e.key)) return;
      e.preventDefault();
      // (D523, shell-50) On the Timeline page and beside a chart Ctrl+F goes to their own Find (Ctrl+K still here).
      const own = e.key.toLowerCase() === 'f' ? document.querySelector<HTMLInputElement>('[data-testid="timeline-find"]') : null;
      if (own && store.atEvents()) { own.focus(); own.select(); return; }
      openFind();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const box = useRef<HTMLInputElement>(null);
  return (
    <div className={`search${run ? ' stepping' : ''}`} role="search">
      <Icon name="search" size={14} />
      <input ref={box} value={run?.says ?? ''} placeholder={keyWords('Find… (Ctrl+K)')} aria-label="Search" title={keyWords(run ? 'Back to all that was found' : 'Find anything: countries, places, people, events, chapters, shots, maps, texts, notes and commands (Ctrl+F or Ctrl+K)')} onFocus={() => { openFind(); box.current?.blur(); }} onChange={(e) => openFind({ words: e.target.value })} data-testid={open ? undefined : 'search'} />
      {run && <>
        <span className="search-at" data-testid="find-at">{(run.at + 1).toLocaleString()} of {run.list.length.toLocaleString()}</span>
        <button className="icon-only" aria-label="The one before" title={keyWords('The one before (Shift+F3)')} onClick={() => stepRun(-1)} data-testid="find-before"><Icon name="left" size={14} /></button>
        <button className="icon-only" aria-label="The next" title="The next (F3)" onClick={() => stepRun(1)} data-testid="find-next"><Icon name="right" size={14} /></button>
        <button className="icon-only" aria-label="Done with these" title="Done with these" onClick={endRun} data-testid="find-done"><Icon name="close" size={12} /></button>
      </>}
    </div>
  );
}
