// The saved views as rows (D682), in the Maps list under the maps: each with its picture, its date and its room. A click goes there.
import { useState } from 'react';
import { savedViews } from '../../domain/views.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { Icon } from '../components/Icon.tsx';
import { InlineName } from '../components/Presentation.tsx';
import { MapPicture, ROW_H, ROW_W } from '../map-pictures.tsx';
import { asRow } from '../rows.ts';
import { openView, pictureOfView, renameView, viewItems, viewSays } from '../saved-views.ts';
import { useStore } from '../store.ts';

export function ViewRows() {
  const s = useStore(), [editing, setEditing] = useState<string | null>(null);
  return <>{savedViews(s.world!).map((v) => (
    <div {...asRow} data-looks="" key={v.id} className="row map-row" data-testid={`view-row-${v.name}`} title={`${v.name}\n${viewSays(v)}\nClick: back there; double-click: rename; right-click for more`}
      onClick={() => { if (editing !== v.id) openView(v.id); }} onDoubleClick={() => setEditing(v.id)} onContextMenu={(e) => openMenu(e, viewItems(v.id), v.name)}>
      <MapPicture id={`view:${v.id}`} of={pictureOfView(v)} w={ROW_W} h={ROW_H} className="row-pic" />
      <span className="row-words">
        {editing === v.id ? <InlineName value={v.name} onDone={(n) => { setEditing(null); if (n !== null) renameView(v.id, n); }} /> : <span className="row-title map-row-name">{v.name}</span>}
        <span className="muted row-more-of"><span className="cut">{viewSays(v)}</span></span>
      </span>
      <button className="row-more icon-only" data-looks="no" onClick={(e) => { e.stopPropagation(); openMenu(e, viewItems(v.id), v.name); }} title="This view's menu: a shot of it, rename, save it anew, delete" aria-label={`Menu of ${v.name}`} data-testid={`view-more-${v.name}`}><Icon name="more" size={14} /></button>
    </div>
  ))}</>;
}
