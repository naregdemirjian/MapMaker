// Pictures kept with notes (Stage 4: "rich notes and images"): for a country, faction, character or
// city, an area, line or point, or an event. Stored in the project's pictures folder (as fills are);
// shown as thumbnails, opened large with a click.
import { useState } from 'react';
import { useStore } from '../store.ts';
import { Api } from '../api.ts';
import * as cmd from '../../domain/commands.ts';
import { assetUrl } from '../../render-engine/assets.ts';
import { Icon } from './Icon.tsx';

export function PicturesSection({ holder }: { holder: cmd.PictureHolder }) {
  const s = useStore();
  const [big, setBig] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const list = cmd.picturesOf(s.world!, holder);
  const [over, setOver] = useState(false);
  const add = async (files: FileList | null) => {
    if (!files?.length || !s.projectId) return;
    setBusy(true);
    try {
      const added: string[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) { s.toast(`${file.name} is not a picture.`, 'error'); continue; }
        added.push((await Api.uploadAsset(s.projectId, file)).file);
      }
      if (added.length) s.execute((w) => cmd.setPictures(w, holder, [...cmd.picturesOf(w, holder), ...added]));
    } catch (e) {
      s.toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    // (D549, properties-59) Pictures can also be dropped here from the computer's folders.
    <div className={`pictures ${over ? 'drop-over' : ''}`} data-testid="pictures"
      onDragOver={(ev) => { if (ev.dataTransfer.types.includes('Files')) { ev.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={(ev) => { if (!ev.dataTransfer.files.length) return; ev.preventDefault(); setOver(false); void add(ev.dataTransfer.files); }}>
      {list.length > 0 && (
        <div className="picture-grid">
          {list.map((f, i) => (
            <div key={`${f}-${i}`} className="picture">
              <img src={assetUrl(f)} alt="" onClick={() => setBig(f)} data-testid="picture-thumb" />
              <button className="small danger icon-only" title="Remove this picture" onClick={() => s.execute((w) => cmd.setPictures(w, holder, list.filter((_, j) => j !== i)))}><Icon name="close" size={12} /></button>
            </div>
          ))}
        </div>
      )}
      <label className="file-button small">{busy ? 'Adding…' : 'Add pictures…'}<input type="file" accept="image/*" multiple onChange={(ev) => { void add(ev.target.files); ev.target.value = ''; }} data-testid="picture-upload" /></label> <span className="muted small-text">or drop them here</span>
      {big && (
        <div className="modal-back" onPointerDown={() => setBig(null)}>
          <img className="picture-large" src={assetUrl(big)} alt="" />
        </div>
      )}
    </div>
  );
}
