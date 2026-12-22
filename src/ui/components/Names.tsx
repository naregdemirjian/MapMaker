// Names over time: a country, city or character can be renamed from a date on (Constantinople
// becomes Istanbul in 1930). Labels on the map use the name in force at each date.
import { useStore, store } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { fromStore } from '../../core-time/index.ts';
import { parseJSON } from '../../temporal-engine/engine.ts';
import { placementMode } from './Characters.tsx';
import { fmt } from '../inputs.tsx';
import { isBaseEvent } from '../../world-model/schema.ts';
import { Icon } from './Icon.tsx';

/** (D549, properties-67) Asked for a new name from the date viewed on. */
export async function renameFromAsked(id: string): Promise<void> {
  const s = store, ent = s.world?.get('entity', id);
  if (!ent || !s.engine) return;
  const now = s.engine.nameAt(id, s.time);
  const name = await s.askText(`Rename from ${fmt(s.time)}`, `New name of ${now ?? ent.name} from ${fmt(s.time)} on`, now ?? ent.name, 'Rename');
  if (name) s.execute((wd) => cmd.renameFrom(wd, { entity: id, name, mode: placementMode() }));
}

export function NamesSection({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!, e = s.engine!;
  const ent = w.get('entity', id);
  if (!ent) return null;
  const renames = w.all('effect')
    .filter((f) => f.kind === 'rename' && parseJSON<{ entity?: string } | null>(f.intent, null)?.entity === id)
    .map((f) => ({ f, name: parseJSON<{ name: string }>(f.intent, { name: '' }).name, t: f.at_day === null ? null : fromStore(f.at_day, f.at_ms ?? 0), ev: w.get('event', f.event_id) }))
    .sort((a, b) => (a.t ? (b.t ? a.t.day - b.t.day || a.t.ms - b.t.ms : 1) : -1));
  const now = e.nameAt(id, s.time);
  const rename = () => void renameFromAsked(id);
  return (
    <div className="names-section">
      <h4>Names over time</h4>
      {now && now !== ent.name && <div className="stat" data-testid="name-now">On {fmt(s.time)}: called <b>{now}</b></div>}
      {/* (D549, properties-68) The sentence that explains the button comes first. */}
      {!renames.length && <p className="muted">Called {ent.name} throughout. Rename it from a date (the map shows each name in its time).</p>}
      {renames.map((r) => (
        <div key={r.f.id} className="effect" data-testid="rename-row">
          <div className="change-line"><span className="change-row"><span className="date">{r.t ? fmt(r.t) : 'From the beginning'}</span> · {r.name}{r.ev && !isBaseEvent(r.ev.id) ? <span className="muted"> · {r.ev.name}</span> : null}</span>
            {r.t && <button className="small" onClick={() => s.setTime(r.t!)}>Go to</button>}
            <button className="remove-x icon-only" onClick={() => s.execute((wd) => cmd.deleteEffect(wd, r.f.id))} title="Remove this name" aria-label="Remove this name"><Icon name="close" size={12} /></button>
          </div>
        </div>
      ))}
      {/* (D549, properties-37) A button starts with what it does. */}
      <button className="small" onClick={rename} data-testid="rename-from">Rename from {fmt(s.time)}…</button>
    </div>
  );
}
