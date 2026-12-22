// Small parts of the Properties panel (D547): the name typed in place at the top, the colour square that picks a colour
// where it is, the ☰ with a thing's rarely used settings, and a note box as tall as its text.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { settled } from '../keep-typed.ts';
import { Icon } from '../components/Icon.tsx';

/**
 * (properties-27, mapstudio-104) The name at the top of the panel, typed in place: a click (or F2, or a double-click
 * on the thing) puts the cursor in it; Enter keeps the name, Escape brings the old one back, leaving the box keeps it.
 */
export function NameInPlace({ value, onRename, testId, focusKey = 0, title = 'Its name: click to change it (F2)' }: { value: string; onRename: (name: string) => void; testId: string; focusKey?: number; title?: string }) {
  const [name, setName] = useState(value);
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => { setName(value); }, [value]);
  useEffect(() => { if (focusKey) { box.current?.focus(); box.current?.select(); } }, [focusKey]);
  const keep = () => { if (settled(name) && name.trim() && name.trim() !== value) onRename(name.trim()); else if (!name.trim()) setName(value); };
  return (
    <input ref={box} className="name-in-place" value={name} title={title} aria-label="Name" size={Math.max(4, Math.min(40, name.length + 1))}
      onChange={(e) => setName(e.target.value)} onBlur={keep}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); keep(); e.currentTarget.blur(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setName(value); requestAnimationFrame(() => box.current?.blur()); }
      }} data-testid={testId} data-keep="" />
  );
}

/** (looks-20) The colour square beside a thing's name: one click picks its colour there (kept when the picker closes). */
export function ColourSquare({ color, onPick, testId }: { color: string; onPick: (c: string) => void; testId?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    const done = () => pick.current(el.value);
    el.addEventListener('change', done);
    return () => el.removeEventListener('change', done);
  }, []);
  const hex = /^#[0-9a-f]{6}$/i.test(color) ? color : '#888888';
  const [v, setV] = useState(hex);
  useEffect(() => setV(hex), [hex]);
  return (
    <label className="swatch big swatch-pick" style={{ background: v === hex ? color : v }} title="Its colour: click to change it">
      <input ref={input} type="color" value={v} onChange={(e) => setV(e.target.value)} data-testid={testId} />
    </label>
  );
}

/**
 * (properties-43) A small ☰ beside "Design…": a thing's rarely used settings (its type, locked, deleting), one click away.
 * Closed by a click elsewhere or Escape.
 */
export function MoreSettings({ children, testId = 'thing-more' }: { children: ReactNode; testId?: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', esc, true);
    return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', esc, true); };
  }, [open]);
  return (
    <span className="more-settings" ref={box}>
      <button className="small more-button icon-only" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)} title="More: its type, locking, deleting" data-testid={testId}><Icon name="menu" /></button>
      {open && <div className="more-pop" data-testid={`${testId}-pop`}>{children}</div>}
    </span>
  );
}

/** (properties-32) A note box one line high while empty, growing with its text. */
export function GrowText({ value, onChange, onBlur, placeholder, testId }: { value: string; onChange: (v: string) => void; onBlur: () => void; placeholder: string; testId?: string }) {
  const box = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(400, el.scrollHeight + 2)}px`;
  }, [value]);
  return <textarea ref={box} className="grow-text" rows={1} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} data-testid={testId} data-keep="" />;
}
