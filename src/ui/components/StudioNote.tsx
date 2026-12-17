// The note after a studio is closed with work not used (D490; the Galaxy Studio plan, D488, section 2): "Your galaxy
// changes are kept, not on the map yet · Apply now · Back to the studio". Shown on closing, and again on the map whose
// draft is kept whenever it is in view, until put away (for this visit: the draft stays, and the studio goes on from it).
import { useStore, store } from '../store.ts';
import { spaceSettingsOf, simOf } from '../../world-model/world-settings.ts';
import { readDraft, applyGalaxy, applyPlanet, type StudioKind } from '../studio-drafts.ts';
import type { GalaxySettings } from '../../space/galaxy.ts';
import type { PlanetDefinition } from '../../planet/model/definition.ts';

export function StudioNote() {
  const s = useStore();
  if (s.dialog === 'galaxy-studio' || s.dialog === 'planet-studio' || !s.world) return null;
  let note = s.studioNote && readDraft(s.studioNote.kind, s.studioNote.target) ? s.studioNote : null;
  if (note && note.target !== 'new' && !s.world.get('map_space', note.target)) note = null;
  if (!note && s.spaceId) {
    const sp = s.world.get('map_space', s.spaceId);
    const kind: StudioKind | null = sp && spaceSettingsOf(sp)?.galaxy?.kind === 'invented' ? 'galaxy' : sp && simOf(sp) ? 'planet' : null;
    if (kind && readDraft(kind, s.spaceId) && !s.studioNoteHidden.includes(`${kind}:${s.spaceId}`)) note = { kind, target: s.spaceId };
  }
  if (!note) return null;
  const { kind, target } = note;
  const fresh = target === 'new', what = kind === 'galaxy' ? 'galaxy' : 'planet';
  const draft = readDraft<GalaxySettings | PlanetDefinition>(kind, target)!;
  const hide = () => store.set({ studioNote: null, studioNoteHidden: [...store.studioNoteHidden.filter((x) => x !== `${kind}:${target}`), `${kind}:${target}`] });
  const apply = () => {
    const ok = kind === 'galaxy' ? applyGalaxy(draft.work as GalaxySettings, draft.name, fresh ? null : target) : applyPlanet(draft.work as PlanetDefinition, draft.name, fresh ? null : target);
    if (ok) store.set({ studioNote: null });
  };
  const back = () => store.set({ dialog: kind === 'galaxy' ? 'galaxy-studio' : 'planet-studio', studioSpaceId: fresh ? null : target, studioName: draft.name, studioNote: null });
  return (
    <div className="studio-note" role="status" data-testid="studio-note" data-kind={kind}>
      <span data-testid="studio-note-text">{fresh ? `Your ${what} design is kept, not made into a map yet` : `Your ${what} changes are kept, not on the map yet`}</span>
      <button className="primary small" onClick={apply} data-testid="studio-note-apply">{fresh ? 'Use it for a new map' : 'Apply now'}</button>
      <button className="small" onClick={back} data-testid="studio-note-back">Back to the studio</button>
      <button className="close" onClick={hide} aria-label="Put this away" title="Put this away (your work stays kept: the studio goes on from it)" data-testid="studio-note-hide">×</button>
    </div>
  );
}
