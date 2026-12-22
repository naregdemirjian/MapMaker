// Long jobs on the screen (D502; the rules are jobs.ts): the one quiet place at the right of the status bar (the
// newest job's name, how far, the time left and Stop; a click on its name opens its own panel, window or map), the
// notes a job leaves there when it ends while the user is elsewhere, the question before a Stop that would lose more
// than a minute of work or before a project is closed with jobs of it under way, and one progress bar for every job's
// own place: its empty part seen, Stop on the same line.
import { useEffect, useRef, useState } from 'react';
import { useJobs, stopJob, holdJob, dropNote, progressWords, secondsLeft, leftWords, type Job } from '../jobs.ts';
import { useEscapeCloses, useWindowKeys } from '../keys.ts';
import { Icon } from './Icon.tsx';

/** Drawn again every second while `on` (the time left moves on by itself). */
export function useTick(on: boolean, ms = 1000): number {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => setT((n) => n + 1), ms);
    return () => window.clearInterval(id);
  }, [on, ms]);
  return t;
}

/**
 * (longwork-8) One progress bar for every long job's own place: the track seen whole, the share done in blue, the
 * words ("Frame 170 of 1,801 · about 4 min left") and Stop on the same line.
 */
export function JobBar({ share, words, onStop, stopTitle, testId, stopTestId, busy }: {
  share: number | null; words: React.ReactNode; onStop?: () => void; stopTitle?: string; testId?: string; stopTestId?: string;
  /** While its share is not known, a moving stripe instead. */
  busy?: boolean;
}) {
  const pc = share == null ? null : Math.max(0, Math.min(100, share * 100));
  return (
    <div className="job-bar" data-testid={testId} data-share={share == null ? '' : share.toFixed(3)}>
      <span className={`job-track${pc == null && busy !== false ? ' busy' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pc == null ? undefined : Math.round(pc)}>
        <span style={{ width: `${pc ?? 0}%` }} />
      </span>
      <span className="job-words">{words}</span>
      {onStop && <button className="small job-stop" onClick={onStop} title={stopTitle ?? 'Stop it'} data-testid={stopTestId}>Stop</button>}
    </div>
  );
}

/** A job's bar from the job itself: its step, how far and the time left; Stop asks first when it would lose much. */
export function JobLine({ job, testId, stopTestId, stopTitle }: { job: Job; testId?: string; stopTestId?: string; stopTitle?: string }) {
  useTick(true);
  const t = performance.now();
  const left = leftWords(secondsLeft(job, t));
  const pc = job.share != null ? `${Math.floor(job.share * 100)} %` : '';
  return <JobBar share={job.share} testId={testId} stopTestId={stopTestId} stopTitle={stopTitle}
    words={[job.step, job.step ? left : [pc, left].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}
    onStop={job.stop ? () => void stopJob(job.id) : undefined} />;
}

/**
 * A job's Stop; (D911) for one that can be held, its Stop keeps what it has done, and once held, Resume and a × that
 * throws it away (asked first past a minute).
 */
export function JobStops({ j, prefix }: { j: Job; prefix: string }) {
  if (j.hold && j.paused) return <>
    <button className={`small primary ${prefix}-resume`} onClick={() => holdJob(j.id, false)} title={`Carry on with ${j.name.replace(/^./, (c) => c.toLowerCase())} from where it stopped`} data-testid={`${prefix}-resume`}>Resume</button>
    {j.stop && <button className={`icon-only toast-close ${prefix}-throw`} onClick={() => void stopJob(j.id)} aria-label={`Throw away ${j.name}`} title={`Throw away ${j.name.replace(/^./, (c) => c.toLowerCase())} (nothing of it is kept)`} data-testid={`${prefix}-throw`}><Icon name="close" size={12} /></button>}
  </>;
  if (j.hold) return <button className={`small ${prefix}-stop`} onClick={() => holdJob(j.id, true)} title={`Stop ${j.name.replace(/^./, (c) => c.toLowerCase())}: what is done is kept, and Resume carries on`} data-testid={`${prefix}-stop`}>Stop</button>;
  return j.stop ? <button className={`small ${prefix}-stop`} onClick={() => void stopJob(j.id)} title={`Stop ${j.name}`} data-testid={`${prefix}-stop`}>Stop</button> : null;
}

/** One job in the status bar's place, or in its list. */
function JobItem({ j, t }: { j: Job; t: number }) {
  return (
    <span className="jobs-item" data-testid="jobs-item" data-kind={j.kind}>
      <button className="link jobs-name" onClick={() => j.open?.()} disabled={!j.open} title={j.open ? `${j.name}: open it${j.step ? ` (${j.step})` : ''}` : j.name} data-testid="jobs-open">{j.name}</button>
      <span className="job-track mini" aria-hidden="true"><span style={{ width: `${Math.max(0, Math.min(100, (j.share ?? 0) * 100))}%` }} /></span>
      <span className="jobs-how" data-testid="jobs-how">{progressWords(j, t)}</span>
      <JobStops j={j} prefix="jobs" />
    </span>
  );
}

/**
 * (longwork-1, -2) The status bar's place for long jobs, at its right: the newest job under way (more in a list), and
 * the notes of jobs that ended while the user was elsewhere, each until clicked.
 */
export function JobsPlace({ corner = false }: { corner?: boolean }) {
  const { running, notes } = useJobs();
  const [list, setList] = useState(false);
  useTick(running.length > 0);
  const ref = useRef<HTMLSpanElement>(null);
  useEscapeCloses(() => setList(false), list);
  useEffect(() => {
    if (!list) return;
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setList(false); };
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [list]);
  if (!running.length && !notes.length) return null;
  const t = performance.now();
  const newest = running[running.length - 1];
  const note = notes[notes.length - 1];
  return (
    <span className={`jobs-place${corner ? ' corner' : ''}`} ref={ref} data-testid="jobs-place">
      {note && (
        <span className={`jobs-note ${note.how}`} data-testid="jobs-note" data-how={note.how}>
          <span className="jobs-note-mark" aria-hidden="true"><Icon name={note.how === 'done' ? 'check' : 'warning'} size={14} /></span>
          <span className="jobs-note-text">{note.text}</span>
          {note.action && <button className="link" onClick={() => { dropNote(note.id); note.action!.run(); }} data-testid="jobs-note-do">{note.action.label}</button>}
          <button className="toast-close icon-only" onClick={() => dropNote(note.id)} aria-label="Put this note away" title="Put this note away (it stays in the list of messages)" data-testid="jobs-note-close"><Icon name="close" size={12} /></button>
          {notes.length > 1 && <span className="muted"> +{notes.length - 1}</span>}
        </span>
      )}
      {newest && <JobItem j={newest} t={t} />}
      {running.length > 1 && <button className="small jobs-more" onClick={() => setList(!list)} aria-expanded={list} title="Every job under way" data-testid="jobs-more">+{running.length - 1}</button>}
      {list && running.length > 1 && (
        <span className="jobs-list" role="list" data-testid="jobs-list">
          {[...running].reverse().map((j) => <span role="listitem" key={j.id}><JobItem j={j} t={t} /></span>)}
        </span>
      )}
    </span>
  );
}

/** (longwork-9, continuity-6) The jobs' question: "Keep going" (or "Keep working") is the blue one, Enter's. */
export function JobQuestionWindow() {
  const { question: q } = useJobs();
  const keep = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (q) keep.current?.focus(); }, [q]);
  useEscapeCloses(() => q?.answer(false), !!q);
  useWindowKeys((e) => { if (q && e.key === 'Enter') { e.preventDefault(); q.answer(false); return true; } return false; }, !!q);
  if (!q) return null;
  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && q.answer(false)}>
      <div className="modal job-question" role="alertdialog" aria-label={q.title} data-testid="job-question">
        <div className="modal-head"><h2>{q.title}</h2><button className="close icon-only" onClick={() => q.answer(false)} aria-label="Close"><Icon name="close" /></button></div>
        <p data-testid="job-question-text">{q.text}</p>
        <div className="modal-actions">
          <button onClick={() => q.answer(true)} data-testid="job-question-go">{q.go}</button>
          <button className="primary" ref={keep} onClick={() => q.answer(false)} data-testid="job-question-keep">{q.keep}</button>
        </div>
      </div>
    </div>
  );
}
