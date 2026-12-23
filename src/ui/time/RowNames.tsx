// The names at the left of the countries' rows on History's timeline (D656, D677), with how much land each holds at the date
// viewed; and over them which countries have a row, and in what order.
import { memo } from 'react';
import type { Instant } from '../../core-time/index.ts';
import { isSpaceMap } from '../../world-model/world-settings.ts';
import type { LandLedger } from '../../domain/land-ledger.ts';
import type { RowsOf } from '../../domain/land-rows.ts';
import { lookedEntity } from '../../domain/group-looks.ts';
import { isPinned } from '../../domain/pins.ts';
import { chapterNow } from '../chapter.ts';
import { entityMenu, openMenu } from '../components/ContextMenu.tsx';
import { FillSwatch } from '../components/CountryFill.tsx';
import { Icon } from '../components/Icon.tsx';
import { showOnMap } from '../go-there.ts';
import { landEnd } from '../panels/CastRows.tsx';
import { asRow } from '../rows.ts';
import { store, useStore } from '../store.ts';
import { HEAD, ROW } from './shape.ts';

const RowName = memo(function RowName({ id, name, top, width, size, hint, there, chosen, pinned }: { id: string; name: string; top: number; width: number; size: string; hint: string; there: boolean; chosen: boolean; pinned: boolean; looks: number }) {
  const w = store.world!, e = w.get('entity', id);
  return e ? (
    <div {...asRow} className={`ht-row${chosen ? ' sel' : ''}${there ? '' : ' no-land'}`} style={{ top, width }} data-testid={`ht-row-${name}`} title={`${name}${hint ? `: ${hint}` : ''}`}
      onClick={(ev) => store.pick('entity', id, ev, [])} onDoubleClick={() => showOnMap('entity', id)}
      onContextMenu={(ev) => { const cur = store.chosen('entity'), ids = cur.includes(id) ? cur : [id]; openMenu(ev, entityMenu(w, ids), ids.length === 1 ? name : `${ids.length} chosen`); }}>
      <FillSwatch entity={lookedEntity(w, e)} /><span className="row-name">{name}</span>{pinned && <Icon name="pin" size={12} />}<span className="muted land-size">{size}</span>
    </div>
  ) : null;
});

export function RowNames({ ids, first, last, width, land, t, chosen, looks }: { ids: string[]; first: number; last: number; width: number; land: LandLedger; t: Instant; chosen: string[]; pinned: number; looks: number }) {
  const w = store.world!;
  return <>{ids.slice(first, last).map((id, i) => {
    const at = landEnd(w, land, id, t, null);
    return <RowName key={id} id={id} name={store.engine?.nameAt(id, t) ?? w.get('entity', id)?.name ?? ''} top={(first + i) * ROW} width={width} size={at.dim ? '—' : at.side} hint={at.hint} there={!at.dim} chosen={chosen.includes(id)} pinned={isPinned(w, 'entity', id)} looks={looks} />;
  })}</>;
}

const SAYS = (one: string, many: string): Record<RowsOf, string> => ({ view: `${many} in view`, chosen: 'Chosen and pinned', changing: 'Those that change', all: `Every ${one}`, none: many });
/** In a narrow column, where the unit of the land beside it needs its room. */
const SHORT = (one: string, many: string): Record<RowsOf, string> => ({ view: many, chosen: 'Chosen', changing: 'Changing', all: `Every ${one}`, none: many }), NARROW = 180;
/** What holds land on the map in view. */
const holders = (): [string, string] => { const map = store.world?.get('map_space', store.spaceId); return map?.kind === 'plane' ? ['district', 'Districts'] : isSpaceMap(map) ? ['power', 'Powers'] : ['country', 'Countries']; };
/** Over the rows: whose they are, and the menu for others. */
export function RowsHead({ top, width, unit }: { top: number; width: number; unit: string }) {
  const s = useStore(), [one, many] = holders(), of = (rows: RowsOf, label: string) => ({ label, checked: s.timeRows === rows, testId: `ht-rows-${rows}`, run: () => store.set({ timeRows: rows }) });
  return (
    <div className={`ht-head plan-away${s.timeRows === 'none' ? ' bare' : ''}`} style={{ top, height: HEAD, width }}>
      <button onClick={(e) => openMenu(e, [
        { heading: 'Rows for' },
        of('view', `${many} on the map in view`), of('chosen', 'The chosen and the pinned'), of('changing', chapterNow() ? 'Those whose land changes in this chapter' : 'Those whose land changes'), of('all', `Every ${one}`), of('none', 'None'),
        { heading: 'In order of' },
        { label: 'How much their land changes', checked: s.timeRowsBy === 'change', disabled: s.timeRows === 'none', testId: 'ht-by-change', run: () => store.set({ timeRowsBy: 'change' }) },
        { label: 'Their names', checked: s.timeRowsBy === 'name', disabled: s.timeRows === 'none', testId: 'ht-by-name', run: () => store.set({ timeRowsBy: 'name' }) },
      ])} aria-haspopup="menu" title={`Which ${many.toLowerCase()} have a row, and in what order`} data-testid="ht-rows-of">{(width < NARROW ? SHORT : SAYS)(one, many)[s.timeRows]} <Icon name="down" size={12} /></button>
      {s.timeRows !== 'none' && <span className="muted">{unit}</span>}
    </div>
  );
}
