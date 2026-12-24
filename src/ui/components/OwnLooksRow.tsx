// "My looks" (D13009): the looks of one's own of a kind of thing, in the row under its ready-made ones. A look is saved
// from the thing as it stands, with a name, and given again by a press (to this one, all, or those chosen, as the row
// above says). The looks are kept in the project by the Looks area's store (domain/own-looks.ts).
import type { ReactNode } from 'react';
import { useStore } from '../store.ts';
import { ownLooksOf, saveOwnLook, deleteOwnLook, type LookKind, type NamedLook, type Wearer } from '../../domain/own-looks.ts';

export function OwnLooksRow<V>({ kind, value, wearer, worn, usualName, what, onGive, picture }: {
  kind: LookKind<V>;
  /** The thing's look as it stands, to be saved (null: it has none that can be). */
  value: V | null;
  /** What wears the saved look from then on (a kind that keeps no marks: none). */
  wearer?: Wearer;
  /** The look of one's own the thing wears. */
  worn?: string | null;
  usualName: string; what: string;
  onGive: (look: NamedLook<V>) => void;
  picture: (look: NamedLook<V>) => ReactNode;
}) {
  const s = useStore(), w = s.world!, mine = ownLooksOf(w, kind);
  const save = async () => {
    if (!value) return;
    const name = (await s.askText('Save this look', 'Its name', usualName, 'Save'))?.trim();
    if (name) s.execute((wd) => saveOwnLook(wd, kind, name, value, wearer));
  };
  return (
    <div className="dlook-line dlook-mylooks" data-testid="own-looks">
      <span className="dlook-label">My looks</span>
      <div className="dlook-row">
        {mine.map((l) => (
          <span key={l.id} className="dlook-mine">
            <button className={`dlook-tile ${worn === l.id ? 'on' : ''}`} onClick={() => onGive(l)} title={`Your look "${l.name}". Press to give it to ${what}; one undo takes it back.`} aria-pressed={worn === l.id} data-testid="own-look">
              {picture(l)}
              <span className="dlook-mine-name">{l.name}</span>
            </button>
            <button className="dlook-mine-x" onClick={() => s.execute((wd) => deleteOwnLook(wd, l.id))} title={`Delete your look "${l.name}". What has it keeps how it looks. One undo brings it back.`} aria-label={`Delete the look ${l.name}`} data-testid="own-look-delete">×</button>
          </span>
        ))}
        <button className="small dlook-save" disabled={!value} onClick={save} title={value ? 'Keeps this look, as it stands, under a name of your own: it can be given to others with one press, on any map of the project' : 'Give it a look first: there is none here to save'} data-testid="own-look-save">Save this look…</button>
      </div>
    </div>
  );
}
